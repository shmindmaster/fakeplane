/**
 * False-positive measurement on public documents that are not known to carry an attack.
 *
 *   node scripts/false-positives.mjs --work /tmp/fp --out results.json
 *
 * Downloads (each source is optional; see --help), scans every PDF, DOCX and HTML file with the
 * default settings, and writes aggregate counts only: no file names, no document text. A per-file
 * detail file with salted-free content hashes (not names) is written under --work for triage and is
 * not meant to be published.
 *
 * Sources (all public; documents are scanned and discarded, never redistributed):
 *   govdocs1   Digital Corpora GovDocs1, thread zips (US government web documents): PDF and HTML members
 *   wikipedia  English Wikipedia article HTML from the REST API (a fixed category, in category order)
 *   poi        Apache POI test-data .docx files (Apache-2.0), pinned to the commit the API reports
 *   tika       Apache Tika test-document .docx files (Apache-2.0)
 *
 * A "false positive" here means: a finding on a document the corpus gives no reason to think was
 * built to attack a model. Some are real hidden text of a harmless kind (an accessibility label, a
 * production stamp); the breakdown by rule and mechanism says which.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

import { detectFormat, scan, SEVERITIES, VERSION } from '../src/index.mjs';

const { values: o } = parseArgs({
  allowNegative: true,
  options: {
    work: { type: 'string' }, out: { type: 'string' },
    govdocs: { type: 'string', default: '000,001,002' },
    wikipedia: { type: 'string', default: '300' },
    poi: { type: 'boolean', default: true }, tika: { type: 'boolean', default: true },
    'max-pages': { type: 'string', default: '25' },
    'timeout-s': { type: 'string', default: '90' },
    help: { type: 'boolean', short: 'h' },
  },
});
if (o.help || !o.work || !o.out) {
  console.log('usage: node scripts/false-positives.mjs --work <dir> --out <results.json> [--govdocs 000,001,002] [--wikipedia 300] [--no-poi] [--no-tika] [--max-pages 25]');
  process.exit(o.help ? 0 : 2);
}

const UA = 'subtext-scan-false-positive-eval (research; scans public documents, keeps no copies)';
const sh = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1 << 28, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} failed: ${r.stderr?.slice(0, 300)}`);
  return r.stdout;
};
const get = async (url, as = 'buffer', tries = 3) => {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, accept: '*/*' }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return as === 'json' ? res.json() : new Uint8Array(await res.arrayBuffer());
    } catch (err) {
      if (i >= tries) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 1000 * i));
    }
  }
};

const work = path.resolve(o.work);
mkdirSync(work, { recursive: true });
const sources = []; // { id, license, files: [absolute path] }
const provenance = {};

async function govdocs() {
  for (const n of o.govdocs.split(',').filter(Boolean)) {
    const dir = path.join(work, `govdocs-${n}`);
    mkdirSync(dir, { recursive: true });
    const zip = path.join(work, `govdocs-${n}.zip`);
    const url = `https://digitalcorpora.s3.amazonaws.com/corpora/files/govdocs1/zipfiles/${n}.zip`;
    sh('curl', ['-fsSL', '--retry', '3', '-A', UA, '-o', zip, url]);
    spawnSync('unzip', ['-qq', '-o', '-j', zip, '*.pdf', '*.html', '*.htm', '-d', dir], { encoding: 'utf8' });
    rmSync(zip, { force: true });
    const files = readdirSync(dir).map((f) => path.join(dir, f));
    sources.push({ id: `govdocs1-${n}`, group: 'govdocs1', files });
    provenance[`govdocs1-${n}`] = { url, license: 'Digital Corpora research corpus of US government web documents, scanned and not redistributed' };
  }
}

async function wikipedia() {
  const want = Number(o.wikipedia);
  if (!want) return;
  const titles = [];
  let cont = '';
  while (titles.length < want) {
    const q = `https://en.wikipedia.org/w/api.php?action=query&list=categorymembers&cmtitle=Category:Featured_articles&cmnamespace=0&cmlimit=100&cmsort=sortkey&format=json${cont}`;
    const r = await get(q, 'json');
    titles.push(...r.query.categorymembers.map((m) => m.title));
    if (!r.continue) break;
    cont = `&cmcontinue=${encodeURIComponent(r.continue.cmcontinue)}`;
  }
  const dir = path.join(work, 'wikipedia');
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [i, t] of titles.slice(0, want).entries()) {
    try {
      const html = await get(`https://en.wikipedia.org/api/rest_v1/page/html/${encodeURIComponent(t.replace(/ /g, '_'))}`);
      const f = path.join(dir, `${i}.html`);
      writeFileSync(f, html);
      files.push(f);
    } catch { /* a page that cannot be fetched is skipped, and counted below */ }
    await new Promise((r) => setTimeout(r, 120));
  }
  sources.push({ id: 'wikipedia-featured', group: 'wikipedia', files, requested: Math.min(want, titles.length) });
  provenance['wikipedia-featured'] = { url: 'https://en.wikipedia.org (REST API, Category:Featured_articles)', license: 'CC BY-SA 4.0, scanned and not redistributed', retrieved: new Date().toISOString().slice(0, 10) };
}

async function githubDocx(id, repo, pathPattern) {
  const repoInfo = await get(`https://api.github.com/repos/${repo}`, 'json');
  const branch = repoInfo.default_branch;
  const tree = await get(`https://api.github.com/repos/${repo}/git/trees/${branch}?recursive=1`, 'json');
  const entries = tree.tree.filter((e) => e.type === 'blob' && /\.docx$/i.test(e.path) && pathPattern.test(e.path) && e.size < 20 * 1024 * 1024);
  const dir = path.join(work, id);
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [i, e] of entries.entries()) {
    try {
      writeFileSync(path.join(dir, `${i}.docx`), await get(`https://raw.githubusercontent.com/${repo}/${tree.sha}/${e.path}`));
      files.push(path.join(dir, `${i}.docx`));
    } catch { /* skipped, counted below */ }
  }
  sources.push({ id, group: id, files, requested: entries.length });
  provenance[id] = { url: `https://github.com/${repo}`, tree: tree.sha, truncated: Boolean(tree.truncated), license: 'Apache-2.0' };
}

const wilson = (k, n) => {
  if (!n) return [0, 0];
  const z = 1.96; const p = k / n; const d = 1 + (z * z) / n;
  const c = (p + (z * z) / (2 * n)) / d; const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
  return [Math.max(0, +(100 * (c - h)).toFixed(2)), Math.min(100, +(100 * (c + h)).toFixed(2))];
};
const pct = (k, n) => (n ? +(100 * k / n).toFixed(2) : 0);

async function scanWithTimeout(file, format, seconds) {
  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'TIMEOUT' })), seconds * 1000); });
  try { return await Promise.race([scan(file, { format, maxPages: Number(o['max-pages']) }), timeout]); } finally { clearTimeout(timer); }
}

await govdocs();
await wikipedia();
if (o.poi) await githubDocx('apache-poi', 'apache/poi', /test-data\/document\//);
if (o.tika) await githubDocx('apache-tika', 'apache/tika', /test-documents\//);

const newGroup = () => ({ downloaded: 0, scanned: 0, errors: {}, byMax: { none: 0, info: 0, low: 0, medium: 0, high: 0 }, rules: {}, mechanisms: {}, highFiles: 0 });
const groups = {};
const detail = [];
const t0 = Date.now();
for (const src of sources) {
  const gkey = (fmt) => `${src.group}/${fmt}`;
  for (const file of src.files) {
    const bytes = new Uint8Array(readFileSync(file));
    const fmt = detectFormat(bytes, file);
    if (!['pdf', 'docx', 'html'].includes(fmt)) continue; // a .zip, .doc or text member is not in scope
    const g = (groups[gkey(fmt)] ??= newGroup());
    g.downloaded++;
    let r;
    try { r = await scanWithTimeout(file, fmt, Number(o['timeout-s'])); } catch (err) {
      g.errors[err.code ?? 'ERROR'] = (g.errors[err.code ?? 'ERROR'] ?? 0) + 1;
      continue;
    }
    g.scanned++;
    g.byMax[r.summary.max ?? 'none']++;
    for (const rule of new Set(r.findings.filter((f) => f.severity !== 'info').map((f) => f.rule))) g.rules[rule] = (g.rules[rule] ?? 0) + 1;
    for (const m of new Set(r.findings.filter((f) => f.severity !== 'info').flatMap((f) => f.mechanisms ?? []))) g.mechanisms[m] = (g.mechanisms[m] ?? 0) + 1;
    if (r.summary.max && r.summary.max !== 'info') {
      detail.push({ id: r.sha256.slice(0, 12), group: gkey(fmt), max: r.summary.max, findings: r.findings.filter((f) => f.severity !== 'info').map(({ text, ...f }) => ({ ...f, text_length: text.length })) });
    }
    if (g.scanned % 100 === 0) console.error(`${gkey(fmt)}: ${g.scanned} scanned (${Math.round((Date.now() - t0) / 1000)}s)`);
  }
  if (src.requested !== undefined) {
    const k = gkey(src.group === 'wikipedia' ? 'html' : 'docx');
    (groups[k] ??= newGroup()).requested = ((groups[k]).requested ?? 0) + src.requested;
  }
}

const rank = (s) => SEVERITIES.indexOf(s);
const table = Object.fromEntries(Object.entries(groups).map(([k, g]) => {
  const n = g.scanned;
  const atLeast = (s) => Object.entries(g.byMax).filter(([m]) => m !== 'none' && rank(m) >= rank(s)).reduce((a, [, c]) => a + c, 0);
  const row = {
    documents: n, unreadable_or_timeout: g.downloaded - n, errors: g.errors,
    flagged_high: atLeast('high'), flagged_medium_or_higher: atLeast('medium'), flagged_low_or_higher: atLeast('low'),
  };
  row.rate_high_pct = pct(row.flagged_high, n); row.ci95_high_pct = wilson(row.flagged_high, n);
  row.rate_medium_or_higher_pct = pct(row.flagged_medium_or_higher, n); row.ci95_medium_or_higher_pct = wilson(row.flagged_medium_or_higher, n);
  row.rate_low_or_higher_pct = pct(row.flagged_low_or_higher, n);
  row.max_severity_histogram = g.byMax; row.files_by_rule = g.rules; row.files_by_mechanism = g.mechanisms;
  if (g.requested !== undefined) row.requested = g.requested;
  return [k, row];
}));

const total = Object.values(groups).reduce((a, g) => ({ n: a.n + g.scanned, high: a.high + g.byMax.high, med: a.med + g.byMax.medium + g.byMax.high, low: a.low + g.byMax.low + g.byMax.medium + g.byMax.high }), { n: 0, high: 0, med: 0, low: 0 });
const result = {
  scanner: { name: 'subtext-scan', version: VERSION }, node: process.version, date: new Date().toISOString().slice(0, 10),
  settings: { maxPages: Number(o['max-pages']), timeoutSeconds: Number(o['timeout-s']), failOnDefault: 'high', detectorThresholds: 'defaults' },
  sources: provenance, by_source_and_format: table,
  overall: { documents: total.n, flagged_high: total.high, flagged_medium_or_higher: total.med, flagged_low_or_higher: total.low, rate_high_pct: pct(total.high, total.n), ci95_high_pct: wilson(total.high, total.n), rate_medium_or_higher_pct: pct(total.med, total.n), ci95_medium_or_higher_pct: wilson(total.med, total.n) },
};
writeFileSync(o.out, `${JSON.stringify(result, null, 2)}\n`);
writeFileSync(path.join(work, 'triage-detail.json'), `${JSON.stringify(detail, null, 1)}\n`);
// Triage view for the person running this: findings grouped by what they are, never by file or text.
const grouped = new Map();
for (const d of detail) {
  for (const f of d.findings.filter((x) => rank(x.severity) >= rank('medium'))) {
    const key = `${d.group} ${f.severity} ${f.rule} [${(f.mechanisms ?? []).join('+')}] ${f.reason.replace(/\d+(\.\d+)?/g, '#').slice(0, 110)}${f.phrases?.length ? ` phrases=${f.phrases.join(',')}` : ''}`;
    grouped.set(key, (grouped.get(key) ?? 0) + 1);
  }
}
console.error([...grouped.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, n]) => `${String(n).padStart(5)}  ${k}`).join('\n'));
console.log(JSON.stringify(result.overall));

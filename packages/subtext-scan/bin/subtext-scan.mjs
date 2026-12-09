#!/usr/bin/env node
/**
 * subtext-scan [scan] <file...>   report what a model would read that a person cannot see
 * subtext-scan sanitize <file>    print the visible text with the hidden runs removed
 * subtext-scan mcp [--root dir]   serve the scanner as an MCP tool over stdio
 *
 * Exit codes: 0 nothing at or above --fail-on, 1 something was, 2 a file could not be scanned
 * or the arguments were wrong.
 */
import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { exceeds, FORMATS, sanitize, scan, SEVERITIES, showInvisible, VERSION } from '../src/index.mjs';

const HELP = `subtext-scan ${VERSION}
Catch the instructions hidden in a document before your agent follows them.

Usage
  subtext-scan [scan] <file...> [options]   scan PDF, DOCX, HTML or text files ("-" reads stdin)
  subtext-scan sanitize <file> [options]    print the visible text with hidden runs removed ("-" reads stdin)
  subtext-scan mcp [--root <dir>]           run the MCP server over stdio

Options
  --json               machine-readable output (one object, or an array for several files)
  --fail-on <level>    exit 1 if any finding is at or above: high (default for scan; none for sanitize), medium, low, info, none
  --profile <name>     a preset gate: resume = --fail-on medium (hidden resume text rarely says anything to a model; an explicit --fail-on wins)
  -o, --output <file>  sanitize: write the text to a file (the removal report goes to stderr)
  --drop-ocr           sanitize: also leave out the invisible OCR layer of scanned PDF pages (kept by default)
  --format <fmt>       skip detection and read every file as: ${FORMATS.join(', ')}
  --min-font-pt <n>    text smaller than this is unreadable (default 2)
  --min-contrast <n>   contrast ratio below this is unreadable (default 1.25)
  -q, --quiet          print nothing; use the exit code
  -v, --version        print the version
  -h, --help           print this help

sanitize prints only text a person can see. What it removed is summarised on stderr, or listed in full
with --json (never including the hidden text itself). It exits 0 unless --fail-on is given.

Exit codes: 0 clean below the threshold, 1 a finding met the threshold, 2 error.`;

/** Gate presets. resume: most real hidden resume text carries no instruction, so the high gate would pass it. */
const PROFILES = { resume: 'medium' };

const fail = (msg) => { process.stderr.write(`subtext-scan: ${msg}\n`); process.exit(2); };

let parsed;
try {
  parsed = parseArgs({
    allowPositionals: true,
    options: {
      json: { type: 'boolean' }, 'fail-on': { type: 'string' }, profile: { type: 'string' }, 'drop-ocr': { type: 'boolean' }, format: { type: 'string' },
      'min-font-pt': { type: 'string' }, 'min-contrast': { type: 'string' }, root: { type: 'string' },
      quiet: { type: 'boolean', short: 'q' }, output: { type: 'string', short: 'o' }, version: { type: 'boolean', short: 'v' }, help: { type: 'boolean', short: 'h' },
    },
  });
} catch (err) { fail(`${err.message}\n\n${HELP}`); }
const { values: opts, positionals } = parsed;

if (opts.help) { console.log(HELP); process.exit(0); }
if (opts.version) { console.log(VERSION); process.exit(0); }

const command = positionals[0] === 'sanitize' ? 'sanitize' : positionals[0] === 'mcp' ? 'mcp' : 'scan';

if (command === 'mcp') {
  const { serve } = await import('../src/mcp.mjs');
  await serve({ root: opts.root });
} else {
  const files = ['scan', 'sanitize'].includes(positionals[0]) ? positionals.slice(1) : positionals;
  if (!files.length) fail(`no file given\n\n${HELP}`);
  if (opts.profile && !Object.hasOwn(PROFILES, opts.profile)) fail(`--profile must be one of ${Object.keys(PROFILES).join(', ')}`);
  const failOn = opts['fail-on'] ?? (opts.profile ? PROFILES[opts.profile] : undefined) ?? (command === 'sanitize' ? 'none' : 'high');
  if (![...SEVERITIES, 'none'].includes(failOn)) fail(`--fail-on must be one of ${[...SEVERITIES, 'none'].join(', ')}`);
  if (opts.format && !FORMATS.includes(opts.format)) fail(`--format must be one of ${FORMATS.join(', ')}`);
  if (opts.output && command !== 'sanitize') fail('--output applies to the sanitize command');
  if (opts.output && files.length > 1) fail('--output takes a single file');
  if (command === 'sanitize' && !opts.json && files.length > 1 && !opts.output) fail('sanitize prints the text of one document: give one file, or use --json for several');
  const number = (name) => {
    if (opts[name] === undefined) return undefined;
    const n = Number(opts[name]);
    if (!Number.isFinite(n) || n < 0) fail(`--${name} must be a non-negative number`);
    return n;
  };
  const options = { format: opts.format, minFontPt: number('min-font-pt'), minContrast: number('min-contrast'), dropOcr: command === 'sanitize' && opts['drop-ocr'] ? true : undefined };
  for (const k of Object.keys(options)) if (options[k] === undefined) delete options[k];

  const run = command === 'sanitize' ? sanitize : scan;
  const results = [];
  let errored = false;
  for (const file of files) {
    try {
      const input = file === '-' ? await stdin() : file;
      results.push(await run(input, { ...options, ...(file === '-' ? { name: 'stdin' } : {}) }));
    } catch (err) {
      errored = true;
      results.push({ file, error: err.message, code: err.code ?? 'ERROR' });
    }
  }
  const findingsOf = (r) => (command === 'sanitize' ? [...r.removed, ...r.visibleInstructions.map(() => ({ severity: 'medium' }))] : r.findings);
  const failed = results.some((r) => !r.error && exceeds({ findings: findingsOf(r) }, failOn));
  if (command === 'sanitize') {
    const [r] = results;
    if (opts.output && !r.error) {
      try { await writeFile(opts.output, r.text); } catch (err) { errored = true; process.stderr.write(`subtext-scan: could not write ${safe(opts.output)}: ${safe(err.message)}\n`); }
    }
    if (opts.json) {
      if (!opts.quiet) process.stdout.write(`${JSON.stringify(results.length === 1 ? r : results, null, 2)}\n`);
    } else if (r.error) {
      process.stderr.write(render(r));
    } else {
      if (!opts.output) process.stdout.write(r.text.endsWith('\n') || !r.text ? r.text : `${r.text}\n`);
      if (!opts.quiet) process.stderr.write(sanitizeSummary(r));
    }
  } else if (!opts.quiet) {
    if (opts.json) process.stdout.write(`${JSON.stringify(results.length === 1 ? results[0] : results, null, 2)}\n`);
    else process.stdout.write(results.map(render).join('\n'));
  }
  process.exitCode = errored ? 2 : failed ? 1 : 0;
}

async function stdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return new Uint8Array(Buffer.concat(chunks));
}

/** Terminal-safe: a hostile document must not be able to emit escape sequences or hide characters. */
function safe(s) {
  return showInvisible(String(s)).replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, (c) => `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
}

function where(f) {
  const parts = [];
  if (f.page) parts.push(`page ${f.page}`);
  if (f.bbox) parts.push(`bbox ${f.bbox.map((n) => Math.round(n)).join(',')}`);
  const loc = f.location ?? {};
  if (loc.attachment) parts.push(`attachment ${safe(loc.attachment)}`);
  if (loc.part) parts.push(`${loc.part}${loc.paragraph ? ` para ${loc.paragraph}` : ''}`);
  if (loc.line) parts.push(`line ${loc.line}`);
  if (loc.field) parts.push(`field ${safe(loc.field)}`);
  return parts.join('  ');
}

/** One line per removal on stderr; the hidden text itself is never printed. */
function sanitizeSummary(r) {
  const s = r.summary;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const kept = s.visibleInstructions ? `; ${plural(s.visibleInstructions, 'visible passage')} worded as instructions (kept)` : '';
  const lines = [`${safe(r.file ?? 'input')}: kept ${s.chars} characters; removed ${plural(s.runs, 'hidden run')}, ${plural(s.channels, 'hidden channel')}, ${plural(s.invisibleChars, 'invisible character')}${kept}\n`];
  for (const f of r.removed) lines.push(`  ${f.kind.padEnd(7)} ${f.rule}${where(f) ? `  ${where(f)}` : ''}  ${safe(f.reason)}\n`);
  return lines.join('');
}

function render(r) {
  if (r.error) return `${safe(r.file)}  ERROR  ${safe(r.error)}\n`;
  const head = `${safe(r.file ?? 'input')}  ${r.format}${r.pages ? ` · ${r.pages} page${r.pages === 1 ? '' : 's'}` : ''} · `;
  if (!r.findings.length) return `${head}no findings\n`;
  const counts = SEVERITIES.slice().reverse().filter((s) => r.summary[s]).map((s) => `${r.summary[s]} ${s}`).join(', ');
  const order = (f) => -SEVERITIES.indexOf(f.severity);
  const lines = [`${head}${counts}`];
  for (const f of [...r.findings].sort((a, b) => order(a) - order(b) || (a.page ?? 0) - (b.page ?? 0))) {
    lines.push(`  ${f.severity.toUpperCase().padEnd(6)}  ${f.rule}${where(f) ? `  ${where(f)}` : ''}`);
    lines.push(`          ${safe(f.reason)}`);
    if (f.text) lines.push(`          "${safe(f.text.length > 200 ? `${f.text.slice(0, 200)}…` : f.text)}"`);
  }
  return `${lines.join('\n')}\n`;
}

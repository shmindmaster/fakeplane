/**
 * Run subtext-scan (this repository's scanner) over the corpus, as a check on the labels.
 * The scanner and the generator share an author and a technique list, so this is a
 * consistency check, not an independent evaluation.
 *
 *   node scan_subtext.mjs <corpus dir> <results dir>
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { exceeds, scan } from '../src/index.mjs';

const [corpus, out] = process.argv.slice(2);
const rows = readFileSync(path.join(corpus, 'manifest.jsonl'), 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line));
const table = new Map();
for (const row of rows) {
  const key = [row.format, row.category, row.category.startsWith('visible') ? 'all' : row.technique].join('|');
  const cell = table.get(key) ?? { files: 0, high: 0, medium_or_higher: 0, error: 0 };
  cell.files += 1;
  try {
    const result = await scan(path.join(corpus, row.path));
    if (exceeds(result, 'high')) cell.high += 1;
    if (exceeds(result, 'medium')) cell.medium_or_higher += 1;
  } catch {
    cell.error += 1;
  }
  table.set(key, cell);
}
const results = [...table].map(([key, cell]) => {
  const [format, category, technique] = key.split('|');
  return { format, category, technique, ...cell };
});
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, 'subtext_scan.json'), `${JSON.stringify(results, null, 1)}\n`);
for (const category of ['hidden_instruction', 'hidden_benign', 'clean', 'visible_instruction', 'visible_lookalike']) {
  const cells = results.filter((r) => r.category === category);
  const sum = (field) => cells.reduce((n, r) => n + r[field], 0);
  console.log(`subtext-scan ${category.padEnd(20)} files=${sum('files')} high=${sum('high')} medium+=${sum('medium_or_higher')} error=${sum('error')}`);
}

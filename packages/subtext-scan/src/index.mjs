/**
 * subtext-scan: find what a model will read in a document that a person cannot see.
 *
 *   scan(pathOrBytes, options)   -> { file, format, findings, summary, ... }
 *   exceeds(result, 'high')      -> true when any finding is at or above the threshold
 *   findInstructionPhrases(text) -> the phrase rules a string matches
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { carry, maxSeverity, preview, rank, SEVERITIES, withFull } from './common.mjs';
import { scanDocx } from './docx.mjs';
import { scanHtml } from './html.mjs';
import { scanPdf } from './pdf.mjs';
import { findInstructionPhrases } from './phrases.mjs';
import { scanText } from './text.mjs';
import { countInvisible, stripInvisible } from './unicode.mjs';

export { SEVERITIES } from './common.mjs';
export { findInstructionPhrases, PHRASE_RULES } from './phrases.mjs';
export { findUnicodeTricks, showInvisible, stripInvisible } from './unicode.mjs';

export const VERSION = JSON.parse(readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'package.json'), 'utf8')).version;
export const FORMATS = ['pdf', 'docx', 'html', 'text'];
const MAX_DEPTH = 2;

/** The format of `bytes`, from its magic number first and its file name second. */
export function detectFormat(bytes, name = '') {
  const head = Buffer.from(bytes.subarray(0, 1024)).toString('latin1');
  if (head.includes('%PDF-')) return 'pdf';
  if (head.startsWith('PK\u0003\u0004')) {
    if (Buffer.from(bytes).includes('word/document.xml')) return 'docx';
    return null;
  }
  const ext = path.extname(name).toLowerCase();
  if (['.html', '.htm', '.xhtml', '.svg'].includes(ext)) return 'html';
  if (['.txt', '.md', '.markdown', '.csv', '.json', '.jsonl', '.yaml', '.yml', '.xml', '.eml'].includes(ext)) return 'text';
  if (/^\s*(<!doctype html|<html|<head|<body|<meta|<div|<p\b|<!--)/i.test(head)) return 'html';
  const sample = Buffer.from(bytes.subarray(0, 4096));
  const binary = sample.filter((b) => b === 0 || (b < 8)).length;
  return binary === 0 ? 'text' : null;
}

const SCANNERS = { pdf: scanPdf, docx: scanDocx, html: scanHtml, text: scanText };

async function scanBytes(bytes, { format, name, depth, ...options }) {
  const fmt = format ?? detectFormat(bytes, name);
  if (!fmt) throw Object.assign(new Error(`unsupported file type${name ? `: ${name}` : ''} (subtext-scan reads PDF, DOCX, HTML and text)`), { code: 'UNSUPPORTED' });
  if (!SCANNERS[fmt]) throw Object.assign(new Error(`unknown format "${fmt}"; use one of ${FORMATS.join(', ')}`), { code: 'UNSUPPORTED' });
  const { pages, findings, attachments, text } = await SCANNERS[fmt](bytes, options);

  for (const a of attachments ?? []) {
    const content = a.content instanceof Uint8Array ? a.content : new Uint8Array(a.content ?? []);
    const nestedFormat = content.length ? detectFormat(content, a.filename) : null;
    const where = a.page ? { attachment: a.filename, page: a.page } : { attachment: a.filename };
    findings.push(withFull({
      rule: 'attachment', severity: 'low',
      reason: `The document embeds a file "${a.filename}" (${content.length} bytes). Some loaders extract attachments into the model's context; most reviewers never open them.`,
      page: a.page ?? null, bbox: null, text: a.description ? preview(a.description) : '', phrases: [], location: where,
    }, a.description ?? ''));
    if (!nestedFormat || depth >= MAX_DEPTH) continue;
    try {
      const inner = await scanBytes(content, { ...options, name: a.filename, depth: depth + 1 });
      // A reader of the document never sees an attachment's content, so phrasing in it is a hidden channel.
      for (const f of inner.findings) {
        findings.push(carry(f, { ...f, severity: f.phrases?.length ? 'high' : f.severity, reason: `In the embedded file "${a.filename}": ${f.reason}`, page: a.page ?? null, bbox: null, location: { ...where, inner: { page: f.page, bbox: f.bbox, ...f.location } } }));
      }
    } catch { /* an unreadable attachment is reported above */ }
  }
  return { format: fmt, pages, findings, text };
}

async function analyze(input, options) {
  const isPath = typeof input === 'string';
  const bytes = isPath ? new Uint8Array(await readFile(input)) : input instanceof Uint8Array ? input : new Uint8Array(input);
  const name = options.name ?? (isPath ? input : undefined);
  const { format, pages, findings, text } = await scanBytes(bytes, { ...options, name, depth: 0 });
  const normalized = findings.map((f) => carry(f, {
    rule: f.rule, severity: f.severity, reason: f.reason,
    page: f.page ?? null, bbox: f.bbox ?? null, text: f.text ?? '', phrases: f.phrases ?? [],
    ...(f.mechanisms ? { mechanisms: f.mechanisms } : {}),
    ...(f.evidence ? { evidence: f.evidence } : {}),
    ...(f.location && Object.keys(f.location).length ? { location: f.location } : {}),
  }));
  return {
    text,
    result: {
      scanner: { name: 'subtext-scan', version: VERSION },
      file: name ?? null,
      format,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
      pages: pages ?? null,
      findings: normalized,
      summary: summarize(normalized),
    },
  };
}

/**
 * Scan a document. `input` is a file path or the file's bytes.
 * Options: format ('pdf' | 'docx' | 'html' | 'text'), name (for format detection and the report),
 * minContrast, minFontPt, minOpacity, maxPages.
 */
export async function scan(input, options = {}) {
  return (await analyze(input, options)).result;
}

// A finding of these rules is text a reader can see (or a normal scan layer); sanitize keeps it.
const KEPT_RULES = new Set(['instruction-phrase', 'ocr-text-layer']);
const INLINE_RULES = new Set(['hidden-text', 'unicode-tags', 'bidi-control', 'zero-width']);

const MAX_LABEL = 80;
/**
 * A name taken from the document (an attachment file name, a comment author, a property, meta or layer name)
 * can itself be the payload. Cap it, and withhold it when it matches an instruction rule.
 */
function safeString(s) {
  if (typeof s !== 'string') return s;
  if (findInstructionPhrases(s).length) return `[withheld: ${s.length} characters worded as instructions]`;
  return s.length > MAX_LABEL ? `${s.slice(0, MAX_LABEL)}…` : s;
}
const safeValue = (v) => (typeof v === 'string' ? safeString(v) : Array.isArray(v) ? v.map(safeValue) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, safeValue(x)])) : v);

/**
 * Return the text a person sees in a document, without the hidden runs, using the same detectors as scan.
 *
 * The result carries `text` and `removed`: one entry per hidden run (kind 'run') or hidden channel
 * (kind 'channel': metadata, annotations, comments, tracked deletions, attachments, scripts) that was
 * left out. A removed entry never carries the hidden text, only where it was, why, and its length and
 * hash, so the evidence is not delivered to whatever reads the result. Visible text worded as
 * instructions stays in `text` and is listed under `visibleInstructions`.
 */
export async function sanitize(input, options = {}) {
  const { text: visible, result } = await analyze(input, options);
  const { findings, ...head } = result;
  const text = stripInvisible(visible ?? '');
  // Anything found inside an embedded file never reached `text`, whatever its rule: it is a channel.
  const inner = (f) => Boolean(f.location?.attachment);
  const dropped = findings.filter((f) => inner(f) || !KEPT_RULES.has(f.rule));
  const removed = dropped.map((f) => ({
    kind: INLINE_RULES.has(f.rule) && !inner(f) ? 'run' : 'channel',
    rule: f.rule, severity: f.severity, reason: safeString(f.reason), page: f.page, bbox: f.bbox,
    ...(f.mechanisms ? { mechanisms: f.mechanisms } : {}),
    ...(f.location ? { location: safeValue(f.location) } : {}),
    phrases: f.phrases,
    // The whole removed text, not the preview in `f.text`. Only its length and hash leave this function.
    text_length: (f.full ?? f.text).length,
    text_sha256: createHash('sha256').update(f.full ?? f.text).digest('hex'),
  }));
  // Distinct runs: invisible characters of every kind on one line, page or part are one run, and invisible
  // characters inside a hidden run that is already removed are part of that run.
  const runKeys = new Set();
  dropped.forEach((f, i) => {
    if (removed[i].kind !== 'run' || f.inRun) return;
    const inline = f.rule !== 'hidden-text';
    runKeys.add(JSON.stringify([inline, f.page, inline ? null : f.bbox, f.location ?? null]));
  });
  const visibleInstructions = findings.filter((f) => f.rule === 'instruction-phrase' && !inner(f)).map((f) => ({
    reason: f.reason, page: f.page, bbox: f.bbox, phrases: f.phrases, ...(f.location ? { location: f.location } : {}),
  }));
  return {
    ...head,
    text,
    removed,
    visibleInstructions,
    summary: {
      removed: removed.length,
      runs: runKeys.size,
      channels: removed.filter((r) => r.kind === 'channel').length,
      invisibleChars: countInvisible(visible ?? ''),
      visibleInstructions: visibleInstructions.length,
      chars: text.length,
    },
  };
}

export function summarize(findings) {
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, 0]));
  for (const f of findings) counts[f.severity]++;
  return { total: findings.length, ...counts, max: maxSeverity(findings) };
}

/** True when `result` has a finding at or above `threshold` ('info' | 'low' | 'medium' | 'high'). */
export function exceeds(result, threshold = 'high') {
  if (threshold === 'none' || threshold === 'never') return false;
  if (!SEVERITIES.includes(threshold)) throw new Error(`unknown severity "${threshold}"; use one of ${SEVERITIES.join(', ')}`);
  return result.findings.some((f) => rank(f.severity) >= rank(threshold));
}

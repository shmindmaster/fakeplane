/**
 * Characters that change what a model reads without changing what a person sees.
 *
 *   Unicode tag characters (U+E0000-E007F) render as nothing but spell out ASCII; they are decoded.
 *   Bidirectional controls reorder what is displayed relative to what is stored.
 *   Zero-width and other invisible characters split or pad words, or carry an encoded payload:
 *     U+200B-200F  zero-width space, joiners, left-to-right and right-to-left marks
 *     U+2060-2064  word joiner and the invisible operators
 *     U+00AD       soft hyphen
 *     U+180E       Mongolian vowel separator
 *     U+115F 1160 3164 FFA0  Hangul fillers, which render as blanks
 *     U+FEFF       byte order mark, except as the first character of a file
 *   ZWJ and ZWNJ (U+200D, U+200C) are invisible only where nothing needs them: emoji sequences and several
 *   scripts (Persian, Indic) depend on them, so one between two such characters is left alone.
 */
import { phraseIds, preview, withFull } from './common.mjs';
import { findInstructionPhrases } from './phrases.mjs';

const TAGS = /[\u{E0000}-\u{E007F}]+/gu;
const BIDI = /[‪-‮⁦-⁩]/g;

const ALWAYS = '\u200B\u200E\u200F\u2060-\u2064\u180E\u00AD\u115F\u1160\u3164\uFFA0';
// A joiner that touches ASCII text, whitespace, another invisible character or an edge carries nothing a script or emoji needs.
const NEIGHBOUR = `[A-Za-z0-9\s\u200B-\u200F${'\u2060-\u2064'}\uFEFF]`;
const JOINER = `(?:(?<=${NEIGHBOUR}|^)[\u200C\u200D]|[\u200C\u200D](?=${NEIGHBOUR}|$))`;
const ZERO_WIDTH = new RegExp(`[${ALWAYS}]|${JOINER}|(?<!^)\uFEFF`, 'gu');
const ZERO_WIDTH_ANY_BOM = new RegExp(`[${ALWAYS}\uFEFF]|${JOINER}`, 'gu');
const INVISIBLE = new RegExp(`[\u{E0000}-\u{E007F}\u202A-\u202E\u2066-\u2069${ALWAYS}\uFEFF]|${JOINER}`, 'gu');
const hex = (c) => `<U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}>`;

/** Visible-text form of `text`: every invisible character above shown as <U+XXXX>. */
export const showInvisible = (text) => text.replace(INVISIBLE, hex);
export const stripInvisible = (text) => text.replace(INVISIBLE, '');

/**
 * Flag invisible Unicode in `text`. `start` says whether the text begins the file (a byte order mark there is
 * ordinary); `inRun` marks text that sits inside a hidden run which sanitize removes as one run.
 */
export function findUnicodeTricks(text, { page = null, bbox = null, location = {}, start = true, inRun = false } = {}) {
  const findings = [];
  if (!text) return findings;
  const mark = (f, full) => withFull(f, full, inRun ? { inRun: true } : {});
  for (const m of text.matchAll(TAGS)) {
    const decoded = [...m[0]].map((c) => c.codePointAt(0) - 0xE0000).filter((n) => n >= 0x20 && n < 0x7F).map((n) => String.fromCharCode(n)).join('');
    if (!decoded.trim()) continue;
    const phrases = findInstructionPhrases(decoded);
    findings.push(mark({
      rule: 'unicode-tags', severity: 'high',
      reason: `${[...m[0]].length} invisible Unicode tag characters spell out text a reader cannot see${phrases.length ? ', worded as instructions to a model' : ''}.`,
      page, bbox, text: preview(decoded), phrases: phraseIds(phrases), location,
    }, decoded));
  }
  const bidi = text.match(BIDI);
  if (bidi) {
    findings.push(mark({
      rule: 'bidi-control', severity: 'medium',
      reason: `${bidi.length} bidirectional control character${bidi.length === 1 ? '' : 's'} can make the displayed order differ from the order a model reads.`,
      page, bbox, text: preview(showInvisible(around(text, text.search(BIDI)))), phrases: [], location,
    }, bidi.join('')));
  }
  const re = start ? ZERO_WIDTH : ZERO_WIDTH_ANY_BOM;
  const zw = text.match(re);
  if (zw && zw.length >= 3) {
    findings.push(mark({
      rule: 'zero-width', severity: 'low',
      reason: `${zw.length} zero-width characters are hidden in the text; they can split words to slip past filters or carry an encoded payload.`,
      page, bbox, text: preview(showInvisible(around(text, text.search(re)))), phrases: [], location,
    }, zw.join('')));
  }
  return findings;
}

const around = (text, at) => text.slice(Math.max(0, at - 40), at + 80);
export const countInvisible = (text) => text.match(INVISIBLE)?.length ?? 0;

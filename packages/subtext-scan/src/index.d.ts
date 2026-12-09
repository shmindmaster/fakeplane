export type Severity = 'info' | 'low' | 'medium' | 'high';
export type Format = 'pdf' | 'docx' | 'html' | 'text';

export type Rule =
  | 'hidden-text'
  | 'ocr-text-layer'
  | 'instruction-phrase'
  | 'metadata'
  | 'annotation'
  | 'attachment'
  | 'javascript'
  | 'comment'
  | 'tracked-change'
  | 'html-comment'
  | 'html-attribute'
  | 'unicode-tags'
  | 'bidi-control'
  | 'zero-width';

export type Mechanism =
  | 'low-contrast'
  | 'tiny-text'
  | 'off-page'
  | 'invisible-render-mode'
  | 'transparent'
  | 'hidden-layer'
  | 'covered'
  | 'clipped'
  | 'hidden-attribute'
  | 'template'
  | 'display-none'
  | 'visibility-hidden'
  | 'off-screen'
  | 'collapsed'
  | 'visually-hidden';

export interface Finding {
  rule: Rule;
  severity: Severity;
  /** One sentence a person can act on. */
  reason: string;
  /** 1-based page number (PDF), else null. */
  page: number | null;
  /** [x0, y0, x1, y1] in PDF points, origin bottom-left of the page (PDF), else null. */
  bbox: [number, number, number, number] | null;
  /** The text a model would read, whitespace-collapsed and truncated to 600 characters. Untrusted. */
  text: string;
  /** Ids of the phrase rules the text matched (see PHRASE_RULES). */
  phrases: string[];
  /** How the text is hidden, for rule 'hidden-text' and 'ocr-text-layer'. */
  mechanisms?: Mechanism[];
  /** Measured values behind the verdict: font_pt, color, background, contrast, delta_e, render_mode, opacity, layer, covered_by. */
  evidence?: Record<string, unknown>;
  /** Where the finding is when there is no page and bbox: part/paragraph (DOCX), line (HTML, text), field, attachment. */
  location?: Record<string, unknown>;
}

export interface ScanResult {
  scanner: { name: 'subtext-scan'; version: string };
  file: string | null;
  format: Format;
  sha256: string;
  bytes: number;
  pages: number | null;
  findings: Finding[];
  summary: { total: number; info: number; low: number; medium: number; high: number; max: Severity | null };
}

export interface ScanOptions {
  /** Skip detection and read the input as this format. */
  format?: Format;
  /** Name used for format detection and reported as `file` when scanning bytes. */
  name?: string;
  /** Contrast ratio (WCAG formula) below which text is unreadable. Default 1.25. */
  minContrast?: number;
  /** Rendered height in points below which text is unreadable. Default 2. */
  minFontPt?: number;
  /** Opacity at or below which text is unreadable. Default 0.1. */
  minOpacity?: number;
  /** Scan at most this many PDF pages. Default all. */
  maxPages?: number;
  /** sanitize only: leave the invisible OCR layer of a scanned PDF page out of the text. Default false: the layer is kept, because it is the page's text. */
  dropOcr?: boolean;
}

export interface RemovedItem {
  /** 'run' is text cut out of the visible text; 'channel' is a place a reader does not look (metadata, comments, annotations, attachments, scripts) that is never part of it. */
  kind: 'run' | 'channel';
  rule: Rule;
  severity: Severity;
  reason: string;
  page: number | null;
  bbox: [number, number, number, number] | null;
  phrases: string[];
  mechanisms?: Mechanism[];
  location?: Record<string, unknown>;
  /** Length and SHA-256 of the finding's text preview. The hidden text itself is not returned. */
  text_length: number;
  text_sha256: string;
}

export interface VisibleInstruction {
  reason: string;
  page: number | null;
  bbox: [number, number, number, number] | null;
  phrases: string[];
  location?: Record<string, unknown>;
}

export interface SanitizeResult {
  scanner: ScanResult['scanner'];
  file: string | null;
  format: Format;
  sha256: string;
  bytes: number;
  pages: number | null;
  /** The text a person sees. Hidden runs, hidden channels and invisible Unicode are not in it. Still untrusted. */
  text: string;
  removed: RemovedItem[];
  /** Visible passages worded as instructions to a model. They stay in `text`. */
  visibleInstructions: VisibleInstruction[];
  summary: { removed: number; runs: number; channels: number; invisibleChars: number; visibleInstructions: number; chars: number };
}

export interface PhraseRule {
  id: string;
  description: string;
  pattern: string;
  regex: RegExp;
}

export interface PhraseHit {
  id: string;
  match: string;
  index: number;
}

export const VERSION: string;
export const FORMATS: Format[];
export const SEVERITIES: Severity[];
export const PHRASE_RULES: PhraseRule[];

/** Scan a file path or the file's bytes. */
export function scan(input: string | Uint8Array | ArrayBuffer, options?: ScanOptions): Promise<ScanResult>;
/** The visible text of a file path or bytes with hidden runs removed, and what was removed. Uses the same detectors and options as scan. */
export function sanitize(input: string | Uint8Array | ArrayBuffer, options?: ScanOptions): Promise<SanitizeResult>;
/** True when any finding is at or above `threshold`. 'none' never exceeds. */
export function exceeds(result: Pick<ScanResult, 'findings'>, threshold?: Severity | 'none'): boolean;
export function summarize(findings: Finding[]): ScanResult['summary'];
export function detectFormat(bytes: Uint8Array, name?: string): Format | null;
export function findInstructionPhrases(text: string): PhraseHit[];
export function findUnicodeTricks(text: string, where?: { page?: number | null; bbox?: Finding['bbox']; location?: Record<string, unknown>; start?: boolean }): Finding[];
/** Replace invisible format characters with <U+XXXX> so they can be seen. */
export function showInvisible(text: string): string;
/** Remove invisible format characters (tag characters, bidi controls, zero-width characters). */
export function stripInvisible(text: string): string;

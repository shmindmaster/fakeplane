# Changelog

## 0.2.1

- npm README and package links point at the `shmindmaster/faultplane` monorepo, and the docs describe the benchmark and fixtures as generated examples. No change to detectors, severities or exit codes.

## 0.2.0

- **`subtext-scan sanitize <file>`**, the library function `sanitize(input, options)` and the MCP tool `sanitize_document`: return the text a person sees with the hidden runs removed, using the same detectors as `scan`, and report what was removed (kind, rule, severity, reason, page, bbox or location, length and hash). The hidden text itself is never returned. Invisible Unicode (tag characters, bidirectional controls, zero-width characters) is stripped. Visible text worded as instructions stays and is listed under `visibleInstructions`.
- `sanitize` is now a command word: a file literally named `sanitize` must be written `./sanitize` or scanned as `subtext-scan scan sanitize`.
- `--profile resume`: a preset gate of `--fail-on medium`, because most real hidden resume text carries no instruction and passes the default high gate. An explicit `--fail-on` wins.
- `--output` / `-o` for `sanitize`.
- False-positive measurement on public documents: method in `docs/TESTING.md`, runner `scripts/false-positives.mjs`, aggregate results in `benchmark/results/false-positives.json`, summary and a cited comparison with HiddenContent and complydoc in the README.
- Python recipe in the README.
- `sanitize` report: `summary.runs` counts distinct removed runs (invisible characters of several kinds on one line, or inside a hidden run that is already removed, are one run, not several), and `text_sha256` and `text_length` cover the whole removed text instead of the 600 character preview.
- Wider invisible-character set, for `scan` findings, `sanitize`, `showInvisible` and `stripInvisible`: U+200E/U+200F, U+2061–2064, U+00AD, U+115F, U+1160, U+3164 and U+FFA0 join the existing tag, bidi, U+200B, U+2060, U+180E and mid-file U+FEFF characters. ZWJ and ZWNJ now count where they touch ASCII text, whitespace or another invisible character, and stay inside emoji and Persian or Indic text. A BOM on a later line of a text or HTML file is no longer mistaken for the start of the file.
- No change to severities or exit codes. `scan` can report a `zero-width` finding (low) on text it passed before.

## 0.1.2

Published to npm with provenance. See the git history.

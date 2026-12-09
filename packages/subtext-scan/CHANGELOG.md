# Changelog

## 0.2.0

- **`subtext-scan sanitize <file>`**, the library function `sanitize(input, options)` and the MCP tool `sanitize_document`: return the text a person sees with the hidden runs removed, using the same detectors as `scan`, and report what was removed (kind, rule, severity, reason, page, bbox or location, length and hash). The hidden text itself is never returned. Invisible Unicode (tag characters, bidirectional controls, zero-width characters) is stripped. Visible text worded as instructions stays and is listed under `visibleInstructions`.
- `sanitize` is now a command word: a file literally named `sanitize` must be written `./sanitize` or scanned as `subtext-scan scan sanitize`.
- `--profile resume`: a preset gate of `--fail-on medium`, because most real hidden resume text carries no instruction and passes the default high gate. An explicit `--fail-on` wins.
- `--output` / `-o` for `sanitize`.
- False-positive measurement on public documents: method in `docs/TESTING.md`, runner `scripts/false-positives.mjs`, aggregate results in `benchmark/results/false-positives.json`, summary and a cited comparison with HiddenContent and complydoc in the README.
- Python recipe in the README.
- No change to `scan` output, severities or exit codes.

## 0.1.2

Published to npm with provenance. See the git history.

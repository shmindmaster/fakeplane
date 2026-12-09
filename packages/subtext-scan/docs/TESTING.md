# Testing

```text
docker compose run --build --rm test
docker compose run --rm typecheck
```

`npm test` is `node --test` over `tests/`. The suite covers the public API,
the CLI, fixtures, MCP, and the phrase rules. `typecheck` is `tsc`.

CI (`.github/workflows/packages.yml` at the repository root) runs both on Ubuntu, plus `npm audit` for
production dependencies. The supplier-certificate fixture must exit 1.
`CONTRIBUTING.md`, `SECURITY.md`, `NOTICE`, `README.md`, and `docs/*.md`
must stay under the high gate. `docker compose run --rm fixtures` regenerates
`fixtures/` and CI fails if that changes the tree.

`npm run smoke:package` packs and installs the tarball inside the image.
CI runs it. Do not run it on the host.

## False-positive measurement

`scripts/false-positives.mjs` scans public documents with the default settings and writes aggregate counts
(no file names, no text) to `benchmark/results/false-positives.json`. It runs on a sandbox, not a laptop:

```text
node scripts/false-positives.mjs --work /tmp/fp --out results.json --govdocs 000,001,002,003,004 --wikipedia 500
```

Sources: five GovDocs1 thread zips from Digital Corpora (PDF and HTML members), Wikipedia featured-article
HTML from the REST API, and the `.docx` test files of Apache POI and Apache Tika (Apache-2.0, pinned to the tree
SHA recorded in the results). Every document is scanned and discarded. PDFs are read to 25 pages, each scan has
a 90 second limit, and files that cannot be read are counted separately. The rates are the share of readable
documents whose highest severity is high, or medium or higher, with a Wilson 95% interval. Wikipedia and GovDocs
change over time and Wikipedia rate-limits, so reruns will differ slightly; the results file records the date and
how many pages were fetched. A per-file triage file stays in `--work` and is not meant to be published.

### Rerun after the wider invisible-character set

The recorded 2,786-document result predates the wider invisible-character set (soft hyphen, Hangul fillers, LRM/RLM,
invisible operators, ZWJ/ZWNJ next to ASCII). The full rerun was stopped unfinished, so `false-positives.json` is
unchanged. The subset that did finish, GovDocs thread `000` plus 5 Wikipedia pages (572 documents, command above with
`--govdocs 000 --wikipedia 5`), gave 0 flagged at the default high gate (95% interval 0 to 0.67%) and 66 at medium or
higher. The new characters raise only `zero-width` findings, which are low, so the high gate cannot move.

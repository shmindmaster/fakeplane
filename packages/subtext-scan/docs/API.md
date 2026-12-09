# API

CLI:

```text
subtext-scan scan file.pdf
subtext-scan scan *.pdf *.docx --json
subtext-scan scan upload.pdf --fail-on medium
subtext-scan scan cv.pdf --profile resume
subtext-scan sanitize upload.pdf > clean.txt
subtext-scan sanitize upload.pdf --json
```

Stdin is `-`. `--json` prints one object per file. `-q` is quiet.
`--profile resume` is `--fail-on medium`; an explicit `--fail-on` wins.

`sanitize` prints the visible text on stdout (or to `-o file`) and a removal
summary on stderr. It exits 0 unless `--fail-on` is given (then the exit code
follows the removed items and visible instruction passages). `--json` prints
`{ text, removed, visibleInstructions, summary, ... }`; `removed` entries carry
kind, rule, severity, reason, page, bbox or location, `text_length` and
`text_sha256`, never the hidden text.

| Exit | Meaning |
| --- | --- |
| 0 | Nothing at or above `--fail-on` |
| 1 | At least one finding at or above `--fail-on` |
| 2 | Missing, encrypted, or unsupported file, or bad arguments |

Library:

```js
import { scan, exceeds, sanitize } from 'subtext-scan';

const result = await scan('upload.pdf');
if (exceeds(result, 'high')) quarantine(result.findings);

const { text, removed } = await sanitize('upload.pdf'); // visible text only
```

`scan(bytes, { name })` accepts a buffer. Each finding has `severity`,
`rule`, `page`, `bbox`, and `reason`.

MCP entry is `subtext-scan/mcp` (`src/mcp.mjs`). Tools: `scan_document`,
`scan_text`, `sanitize_document`. None returns hidden text unless
`include_text` is set on a scan tool.

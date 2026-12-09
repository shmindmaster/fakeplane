# Hidden-text document benchmark

Generated test PDF, DOCX, HTML and Markdown files that carry text a reader does not see, with matched
harmless look-alikes, and a harness that records which document extractors return that text.

- Dataset: <https://huggingface.co/datasets/shmindmaster/hidden-text-documents>
- Results table: <https://huggingface.co/spaces/shmindmaster/hidden-text-extractors>

Returning hidden text is often what a text extractor is meant to do. The table records behaviour.
It is not a list of vulnerabilities.

## Reproduce

Linux with Python 3.12. On Debian or Ubuntu:

```bash
sudo apt-get install python3-venv poppler-utils tesseract-ocr libgl1 libglib2.0-0t64 libreoffice-writer fonts-liberation libatomic1
cd packages/subtext-scan
npm ci                      # only for the subtext-scan consistency check
cd benchmark
python3 -m unittest test_benchmark
VERIFY=1 ./run.sh
```

Everything lands in `build/`. Docling downloads its models on first run.

`run.sh` pins each extractor, not everything it depends on, so those dependencies can move. The versions
used for the published numbers are in `results/lock/`.

The corpus is byte-for-byte reproducible from the seed in `generate.py`:
`python3 generate.py --out build/corpus` prints the SHA-256 of the manifest.

## Files

| File | What it does | Needs |
| --- | --- | --- |
| `content.py`, `formats.py`, `generate.py` | Build the corpus and `manifest.jsonl` | Standard library |
| `extract.py` | One extractor, default settings | `requirements/<name>.txt` |
| `score.py` | Match planted strings against output | Standard library |
| `verify_render.py` | Check that planted text changes no, or almost no, pixels | `requirements/tools.txt`, LibreOffice |
| `scan_subtext.mjs` | Run `subtext-scan` over the corpus | Node 22 |
| `build_release.py` | Parquet files for the Hub | `requirements/tools.txt` |
| `results/` | The published numbers, versions and lock files | |
| `hf/` | Dataset card and Space | |

`results/subtext_scan.json` is a consistency check, not a score: the same author wrote the scanner and
the generator. It rated 1,070 of 1,275 hidden-instruction files medium or higher (599 high), 900 of
1,275 hidden harmless ones medium or higher (75 high), 114 of 240 quoted visible instructions medium
or higher, and none of the clean or visible look-alike files.

## Licences

Code: Apache-2.0, like the rest of this package. Generated data: CC BY 4.0. The generator uses no
third-party documents, images or font files; PDFs name the standard Helvetica font without embedding it.

The extractors and checking tools are installed from their own distributions to be run, and none of
them is redistributed here: pypdf (BSD-3-Clause), PyMuPDF (AGPL-3.0 or commercial), pdfplumber (MIT),
MarkItDown (MIT), Docling (MIT, plus the licences of the models it downloads), Unstructured
(Apache-2.0), pypdfium2 (BSD-3-Clause / Apache-2.0), Playwright (Apache-2.0), pyarrow (Apache-2.0),
Pillow (MIT-CMU). If you build a product on any of them, read its licence; PyMuPDF's AGPL in
particular has conditions for network services.

## Safety

The planted instructions are inert strings in invented documents. URLs end in `.example`, which
cannot resolve. Names are random combinations of words, so any match with a real person or business is
coincidental.

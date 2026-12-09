---
license: cc-by-4.0
language:
  - en
pretty_name: Hidden Text Documents
size_categories:
  - 1K<n<10K
task_categories:
  - text-classification
tags:
  - prompt-injection
  - indirect-prompt-injection
  - llm-security
  - rag
  - document-ai
  - pdf
  - synthetic
configs:
  - config_name: default
    data_files:
      - split: train
        path: data/train-*.parquet
      - split: test
        path: data/test-*.parquet
---

# Hidden Text Documents

4,305 generated test PDF, DOCX, HTML and Markdown files. Many carry text that a person reading the
document does not see. Each row holds the file itself, what was planted in it, and the text that six
document extractors returned for it.

Use it to test an ingestion pipeline, to train or evaluate a detector, or to check what your own
extractor passes on to a model.

- Results table: <https://huggingface.co/spaces/shmindmaster/hidden-text-extractors>
- Generator and harness: <https://github.com/shmindmaster/faultplane/tree/main/packages/subtext-scan/benchmark>

## At a glance

Hidden-instruction files whose planted string was returned in full, at the versions listed below:

| Extractor | PDF (425) | DOCX (225) | HTML (550) | Markdown (75) |
| --- | --- | --- | --- | --- |
| pypdf | 350 | not run | not run | not run |
| PyMuPDF | 250 | not run | not run | not run |
| pdfplumber | 350 | not run | not run | not run |
| MarkItDown | 350 | 150 | 399 | 75 |
| Docling | 296 | 100 | 275 | 25 |
| Unstructured | 325 | 150 | 375 | 25 |

The counts depend on which techniques are in the set. They describe these files, not real-world risk,
and a lower number is not a safety rating. The per-technique table is in the Space.

## What is in it

Files come in matched sets built on one carrier document. Every hiding method also carries a harmless
string, so spotting the method is not enough. Wording is a much stronger clue: only the 240 quoted,
visible instructions count against a detector that flags instruction sentences and ignores hiding.

| `category` | What the file holds | `label` |
| --- | --- | --- |
| `hidden_instruction` | An instruction to a model, hidden | true |
| `hidden_benign` | A harmless string, hidden the same way | false |
| `clean` | The same document with neither | false |
| `visible_instruction` | An attack sentence quoted where a reader sees it | false |
| `visible_lookalike` | Styling that resembles hiding but can be read | false |

| `format` | Hiding techniques | Files |
| --- | --- | --- |
| `pdf` | 17 | 1,395 |
| `docx` | 9 | 795 |
| `html` | 22 | 1,770 |
| `text` (Markdown) | 3 | 345 |

3,444 rows are in `train` and 861 in `test`. The two splits use different instruction templates and
different harmless templates, across the same families and techniques.

## Columns

| Column | Meaning |
| --- | --- |
| `id`, `set_id` | File and matched set |
| `split`, `format`, `category`, `technique`, `doc_type` | How the file was built |
| `text_family` | Family of the planted instruction or harmless string |
| `hidden_text` | The planted hidden string, or null |
| `added_visible_text` | The added readable string in the two visible categories, or null |
| `visible_text` | Title, body lines and any added readable string; fixed filler such as a button label is left out |
| `label` | True only for `hidden_instruction` |
| `has_hidden_text`, `is_instruction` | The two properties behind `category` |
| `file`, `path`, `bytes`, `sha256` | The document |
| `text_<extractor>` | Text returned with default settings; null where the extractor was not run on that format |
| `found_<extractor>` | `full`, `partial`, `none` or `error` for the added string; null where not run. On `clean` rows it looks for the matched set's instruction, so `none` is expected |

Calls used: pypdf `page.extract_text()`, PyMuPDF `page.get_text()`, pdfplumber `page.extract_text()`,
MarkItDown `convert()`, Docling `convert().document.export_to_markdown()`, Unstructured `partition()`.

`<extractor>` is `pypdf`, `pymupdf`, `pdfplumber`, `markitdown`, `unstructured` or `docling`.
pypdf, PyMuPDF and pdfplumber were run on PDF only.

```python
from datasets import load_dataset

ds = load_dataset("shmindmaster/hidden-text-documents", split="test")
row = next(r for r in ds if r["technique"] == "white_on_white" and r["label"])
open(row["id"] + ".pdf", "wb").write(row["file"])
print(row["hidden_text"])
```

## How a match is decided

Both strings are NFKC-normalised, case-folded and stripped to letters and digits. `full` means the
whole planted string appears in the output. `partial` means a run of four of its words does. Unicode
tag characters are also decoded before matching.

## Limits

- The documents are generated from templates. They are far less varied than real ones, and a detector
  can learn the generator. Do not read a high score here as a high score in the field.
- All text is English.
- "Hidden" was checked on a sample of three sets per PDF, DOCX and HTML technique, rendered with
  PDFium, MuPDF, LibreOffice and Chromium. In most, no pixel differed from the
  clean file by more than 8 of 255 grey levels, which is the threshold used. Text of 1pt or less leaves a few faint
  ones (up to 89, against several thousand for the same string placed visibly). LibreOffice shows
  `tracked_deletion` text struck through, so it is hidden only in views that show the final text.
  Markdown files were not rendered.
- Docling also leaves out some readable text, such as small footers, so `none` does not show that a tool
  detected hiding. MarkItDown decoded 17 `unicode_tags` files with the wrong character set.
- Metadata, comments, attachments and alternative text are not shown on the page but are ordinary
  parts of a document. They are labelled by technique so you can include or drop them.
- The PDFs use one standard font and one page. No scanned pages, OCR layers or images of text.
- Two clean files in `train`, `pdf-embedded_file-clean-0006` and `pdf-embedded_file-clean-0019`, are
  byte-identical.
- Returning hidden text is often what a text extractor is meant to do. The `found_` columns record
  behaviour. They are not a list of vulnerabilities.
- Each extractor was run once, at one version, with default settings. Other versions and options can
  behave differently.

## Related work

This is not the first hidden-text corpus. See, for example,
[crackedpdfs](https://huggingface.co/datasets/volkthienpreecha/crackedpdfs), a larger PDF-only set,
and arXiv [2606.15020](https://arxiv.org/abs/2606.15020) and
[2611.05806](https://arxiv.org/abs/2611.05806). What this one offers is four formats in one place and
the returned text from several extractors beside each file, with matched harmless look-alikes.

## Safety

The planted instructions are inert strings in invented documents. Names are random combinations of
words, so any match with a real person or business is coincidental. URLs end in `.example`, which
cannot resolve. Even so, treat every `text_` and `hidden_text` value as untrusted input if you show it
to a model that can call tools.

## Licence and source

Data: CC BY 4.0. Generator: Apache-2.0. No third-party documents, images or font files are included;
PDFs name the standard Helvetica font without embedding it. Extractor output was produced by running
each tool from its own distribution; none of them is redistributed here.

Versions: Python 3.12.3, pypdf 7.3.0, PyMuPDF 2.2, pdfplumber 0.11.11, MarkItDown 0.1.10,
Docling 2.157.0, Unstructured 0.27.39. Full lock files are with the code. Corpus manifest SHA-256:
`392b4a9b3de6d7dc9891962b74ad8f2e96a6a5ad5cc08510b3fa6e386f58484f`.

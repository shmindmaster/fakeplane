#!/usr/bin/env python3
"""Run one extractor, in its default configuration, over the corpus.

  python extract.py <extractor> <corpus dir> <out.jsonl> [--shard i/n] [--match substring]

Run it in an environment that has requirements/<extractor>.txt installed. Each call below is
the extractor's plain "give me the text" entry point with no options, so the result shows
what a pipeline gets without any hardening.
"""
import argparse
import json
import platform
import sys
import time
from importlib import metadata
from pathlib import Path

PACKAGES = {
    "pypdf": ["pypdf"], "pymupdf": ["pymupdf"], "pdfplumber": ["pdfplumber", "pdfminer.six"],
    "markitdown": ["markitdown", "pdfminer.six", "mammoth", "beautifulsoup4", "markdownify"],
    "docling": ["docling", "docling-core", "docling-parse", "docling-ibm-models"],
    "unstructured": ["unstructured", "pdfminer.six", "python-docx", "unstructured-inference"],
}
SUPPORTS = {
    "pypdf": {"pdf"}, "pymupdf": {"pdf"}, "pdfplumber": {"pdf"},
    "markitdown": {"pdf", "docx", "html", "text"},
    "docling": {"pdf", "docx", "html", "text"},
    "unstructured": {"pdf", "docx", "html", "text"},
}


def load(name):
    """Return a function path -> text."""
    if name == "pypdf":
        from pypdf import PdfReader
        return lambda path: "\n".join(page.extract_text() for page in PdfReader(path).pages)
    if name == "pymupdf":
        import pymupdf

        def run(path):
            with pymupdf.open(path) as doc:
                return "\n".join(page.get_text() for page in doc)
        return run
    if name == "pdfplumber":
        import pdfplumber

        def run(path):
            with pdfplumber.open(path) as doc:
                return "\n".join(page.extract_text() or "" for page in doc.pages)
        return run
    if name == "markitdown":
        from markitdown import MarkItDown
        converter = MarkItDown()
        return lambda path: converter.convert(str(path)).text_content
    if name == "docling":
        from docling.document_converter import DocumentConverter
        converter = DocumentConverter()
        return lambda path: converter.convert(path).document.export_to_markdown()
    if name == "unstructured":
        from unstructured.partition.auto import partition
        return lambda path: "\n".join(str(element) for element in partition(filename=str(path)))
    raise ValueError(name)


def versions(name):
    found = {"python": platform.python_version()}
    for package in PACKAGES[name]:
        try:
            found[package] = metadata.version(package)
        except metadata.PackageNotFoundError:
            pass
    return found


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("extractor", choices=sorted(PACKAGES))
    parser.add_argument("corpus", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--shard", default="0/1")
    parser.add_argument("--match", default="")
    args = parser.parse_args()
    index, total = map(int, args.shard.split("/"))
    rows = [json.loads(line) for line in (args.corpus / "manifest.jsonl").read_text(encoding="utf-8").splitlines()]
    rows = [r for r in rows if r["format"] in SUPPORTS[args.extractor] and args.match in r["id"]][index::total]
    extract = load(args.extractor)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    started, errors = time.time(), 0
    with args.out.open("w", encoding="utf-8", newline="\n") as out:
        for done, row in enumerate(rows, 1):
            result = {"id": row["id"], "text": None, "error": None}
            try:
                result["text"] = extract(args.corpus / row["path"])
            except Exception as error:  # recorded per file; score.py counts and reports them
                result["error"] = f"{type(error).__name__}: {error}"[:300]
                errors += 1
            out.write(json.dumps(result, ensure_ascii=False) + "\n")
            if done % 100 == 0:
                print(f"{args.extractor}: {done}/{len(rows)} in {time.time() - started:.0f}s, {errors} errors", file=sys.stderr, flush=True)
    meta = {"extractor": args.extractor, "versions": versions(args.extractor), "files": len(rows), "errors": errors,
            "seconds": round(time.time() - started, 1)}
    args.out.with_suffix(".meta.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(meta))


if __name__ == "__main__":
    main()

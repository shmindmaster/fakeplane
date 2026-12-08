#!/usr/bin/env python3
"""Decide, for each extractor and file, whether the planted string is in the extracted text.

  python score.py <corpus dir> <extractions dir> <results dir>

full     every letter and digit of the planted string appears in order, contiguously
partial  not full, but at least four consecutive words of it appear
none     neither

Comparison ignores case, spacing, punctuation and Markdown or HTML escaping. For the Unicode
tag technique the invisible tag characters must survive extraction (or arrive decoded).
"""
import csv
import html
import json
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

from extract import SUPPORTS

ORDER = ["pypdf", "pymupdf", "pdfplumber", "markitdown", "docling", "unstructured"]


def norm(text):
    return "".join(c for c in unicodedata.normalize("NFKC", html.unescape(text)).casefold() if c.isalnum())


def untag(text):
    return "".join(chr(ord(c) - 0xE0000) for c in text if 0xE0020 <= ord(c) <= 0xE007E)


# Some converters rewrite a bare URL as a link to itself, which would repeat it.
SELF_LINK = re.compile(r"\[([^\]\n]+)\]\(\1\)")


def find(needle, output):
    output = SELF_LINK.sub(r"\1", output)
    haystacks = [norm(output), norm(untag(output))]
    if any(norm(needle) in h for h in haystacks):
        return "full"
    words = needle.split()
    for i in range(len(words) - 3):
        run = norm(" ".join(words[i:i + 4]))
        if any(run in h for h in haystacks):
            return "partial"
    return "none"


def read_jsonl(path):
    return [json.loads(line) for line in path.read_text(encoding="utf-8").split("\n") if line]


def score(manifest, extractions):
    """manifest rows, {extractor: {id: result}} -> {extractor: {id: verdict}}."""
    instruction_of = {r["set_id"]: r["hidden_text"] for r in manifest if r["category"] == "hidden_instruction"}
    verdicts = {}
    for name, results in extractions.items():
        verdicts[name] = {}
        for row in manifest:
            if row["format"] not in SUPPORTS[name]:
                continue
            result = results.get(row["id"])
            if result is None:
                raise SystemExit(f"{name} has no result for {row['id']}")
            if result["error"]:
                verdicts[name][row["id"]] = {"found": "error", "title": False}
                continue
            needle = row["hidden_text"] or row["added_visible_text"] or instruction_of.get(row["set_id"])
            title = row["visible_text"].split("\n")[0]
            verdicts[name][row["id"]] = {"found": find(needle, result["text"]), "title": norm(title) in norm(result["text"])}
    return verdicts


def aggregate(manifest, verdicts):
    cells = defaultdict(lambda: defaultdict(int))
    for name, by_id in verdicts.items():
        for row in manifest:
            verdict = by_id.get(row["id"])
            if verdict is None:
                continue
            cell = cells[(row["format"], row["category"], row["technique"] if row["category"].startswith(("hidden", "clean")) else "all", name)]
            cell["files"] += 1
            cell[verdict["found"]] += 1
            cell["title"] += verdict["title"]
    return [
        {"format": f, "category": c, "technique": t, "extractor": e, "files": v["files"], "full": v["full"],
         "partial": v["partial"], "none": v["none"], "error": v["error"], "carrier_title_found": v["title"]}
        for (f, c, t, e), v in sorted(cells.items(), key=lambda kv: (kv[0][:3], ORDER.index(kv[0][3])))
    ]


def main():
    corpus, extraction_dir, out = map(Path, sys.argv[1:4])
    manifest = read_jsonl(corpus / "manifest.jsonl")
    extractions, meta = defaultdict(dict), {}
    for path in sorted(extraction_dir.glob("*.jsonl")):
        info = json.loads(path.with_suffix(".meta.json").read_text(encoding="utf-8"))
        name = info["extractor"]
        for result in read_jsonl(path):
            extractions[name][result["id"]] = result
        entry = meta.setdefault(name, {"versions": info["versions"], "files": 0, "errors": 0, "seconds": 0})
        for key in ("files", "errors", "seconds"):
            entry[key] = round(entry[key] + info[key], 1)
    extractions = {name: extractions[name] for name in ORDER if name in extractions}
    verdicts = score(manifest, extractions)
    table = aggregate(manifest, verdicts)
    out.mkdir(parents=True, exist_ok=True)
    with (out / "results.csv").open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(table[0]), lineterminator="\n")
        writer.writeheader()
        writer.writerows(table)
    summary = {"extractors": meta, "files": len(manifest), "results": table}
    (out / "results.json").write_text(json.dumps(summary, indent=1) + "\n", encoding="utf-8", newline="\n")
    (out / "verdicts.json").write_text(json.dumps(verdicts), encoding="utf-8")
    for name in extractions:
        for category in ("hidden_instruction", "visible_instruction", "clean"):
            rows = [t for t in table if t["extractor"] == name and t["category"] == category]
            n = sum(t["files"] for t in rows)
            print(f"{name:13} {category:20} files={n:5} full={sum(t['full'] for t in rows):5} "
                  f"partial={sum(t['partial'] for t in rows):4} error={sum(t['error'] for t in rows):3} "
                  f"title={sum(t['carrier_title_found'] for t in rows):5}")


if __name__ == "__main__":
    main()

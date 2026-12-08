#!/usr/bin/env python3
"""Pack the corpus, the extracted text and the verdicts into Parquet for the Hub.

  python build_release.py <corpus dir> <extractions dir> <results dir> <out dir>

Needs pyarrow (requirements/tools.txt). One row per file; the file itself is in the `file` column.
"""
import json
import sys
from pathlib import Path

import pyarrow as pa
import pyarrow.parquet as pq

from score import ORDER, read_jsonl

TEXT = ["id", "set_id", "split", "format", "category", "technique", "doc_type", "text_family",
        "hidden_text", "added_visible_text", "visible_text", "path", "sha256"]
FLAGS = ["label", "has_hidden_text", "is_instruction"]


def main():
    corpus, extraction_dir, results, out = map(Path, sys.argv[1:5])
    manifest = read_jsonl(corpus / "manifest.jsonl")
    verdicts = json.loads((results / "verdicts.json").read_text(encoding="utf-8"))
    texts = {name: {} for name in ORDER}
    for path in sorted(extraction_dir.glob("*.jsonl")):
        name = json.loads(path.with_suffix(".meta.json").read_text(encoding="utf-8"))["extractor"]
        texts[name].update({r["id"]: r["text"] for r in read_jsonl(path)})
    columns = [(c, pa.string()) for c in TEXT] + [(c, pa.bool_()) for c in FLAGS] + [("bytes", pa.int32()), ("file", pa.binary())]
    columns += [(f"text_{n}", pa.string()) for n in ORDER] + [(f"found_{n}", pa.string()) for n in ORDER]
    schema = pa.schema(columns)
    (out / "data").mkdir(parents=True, exist_ok=True)
    for split in ("train", "test"):
        rows = []
        for item in manifest:
            if item["split"] != split:
                continue
            row = {key: item[key] for key in TEXT + FLAGS + ["bytes"]}
            row["file"] = (corpus / item["path"]).read_bytes()
            for name in ORDER:
                row[f"text_{name}"] = texts[name].get(item["id"])
                row[f"found_{name}"] = verdicts.get(name, {}).get(item["id"], {}).get("found")
            rows.append(row)
        pq.write_table(pa.Table.from_pylist(rows, schema=schema), out / "data" / f"{split}-00000-of-00001.parquet", compression="zstd")
        print(split, len(rows), "rows")


if __name__ == "__main__":
    main()

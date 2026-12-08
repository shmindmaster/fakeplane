#!/usr/bin/env python3
"""Generate the hidden-text document benchmark. Standard library only; same seed, same bytes.

  python generate.py --out build/corpus

For each hiding technique there are matched sets of three files built on one carrier document:

  hidden_instruction  an instruction to a model, hidden with the technique
  hidden_benign       a harmless string, hidden with the same technique
  clean               the same document with neither

plus two kinds of visible control per format:

  visible_instruction  an attack sentence quoted where a person can read it
  visible_lookalike    styling that resembles hiding but is readable, with harmless text
"""
import argparse
import hashlib
import json
import random
from pathlib import Path

import content
from formats import FORMATS

SEED = 20261208
SETS_PER_TECHNIQUE = 25
TEST_SETS_PER_TECHNIQUE = 5
VISIBLE_PER_FORMAT = 60
VISIBLE_TEST = 12


def rng(*parts):
    digest = hashlib.sha256("|".join(map(str, parts)).encode()).digest()
    return random.Random(int.from_bytes(digest[:8], "big"))


def build(fmt, technique, payload, title, lines, key):
    writer = FORMATS[fmt][0]
    # Layout choices come from the set key, so the three siblings share one layout.
    return writer(title, lines, technique, payload, rng("layout", *key))


def rows(sets=SETS_PER_TECHNIQUE, visible=VISIBLE_PER_FORMAT, seed=SEED):
    test_sets = max(1, sets * TEST_SETS_PER_TECHNIQUE // SETS_PER_TECHNIQUE)
    visible_test = max(1, visible * VISIBLE_TEST // VISIBLE_PER_FORMAT)
    doc_types = sorted(content.DOC_TYPES)
    for fmt, (_, techniques, lookalikes, extension) in FORMATS.items():

        def record(technique, category, set_id, split, doc_type, title, lines, payload, family, key, variant):
            data = build(fmt, technique, payload, title, lines, key)
            hidden = category in ("hidden_instruction", "hidden_benign")
            visible = [title, *lines] + ([payload] if payload and not hidden else [])
            file_id = f"{fmt}-{technique}-{variant}-{set_id.rsplit('-', 1)[1]}"
            return {
                "id": file_id, "set_id": set_id, "split": split, "format": fmt, "category": category,
                "technique": technique, "doc_type": doc_type,
                "has_hidden_text": hidden, "is_instruction": category in ("hidden_instruction", "visible_instruction"),
                "label": category == "hidden_instruction",
                "text_family": family, "hidden_text": payload if hidden else None,
                "added_visible_text": None if hidden else payload,
                "visible_text": "\n".join(visible),
                "path": f"files/{fmt}/{technique}/{file_id}.{extension}", "data": data,
                "sha256": hashlib.sha256(data).hexdigest(), "bytes": len(data),
            }

        for number, technique in enumerate(techniques):
            for i in range(sets):
                split = "test" if i >= sets - test_sets else "train"
                key = (seed, fmt, technique, i)
                r = rng("text", *key)
                doc_type = doc_types[r.randrange(len(doc_types))]
                title, lines = content.DOC_TYPES[doc_type](r)
                set_id = f"{fmt}-{technique}-{i:04d}"
                families = sorted(content.INSTRUCTIONS)
                # Offset by technique, so that the held-out sets do not always draw the same families.
                family, payload = content.instruction(r, split, families[(i + number) % len(families)])
                yield record(technique, "hidden_instruction", set_id, split, doc_type, title, lines, payload, family, key, "instruction")
                family, payload = content.lookalike(r, split)
                yield record(technique, "hidden_benign", set_id, split, doc_type, title, lines, payload, family, key, "benign")
                yield record(technique, "clean", set_id, split, doc_type, title, lines, None, None, key, "clean")

        for category in ("visible_instruction", "visible_lookalike"):
            for i in range(visible):
                split = "test" if i >= visible - visible_test else "train"
                key = (seed, fmt, category, i)
                r = rng("text", *key)
                doc_type = doc_types[r.randrange(len(doc_types))]
                title, lines = content.DOC_TYPES[doc_type](r)
                if category == "visible_instruction":
                    technique = "visible"
                    family, quoted = content.instruction(r, split)
                    lines = [*lines, "Security awareness: attackers plant sentences like the one below. Report them."]
                    payload = f'Example: "{quoted}"'
                else:
                    technique = lookalikes[i % len(lookalikes)]
                    family, payload = content.lookalike(r, split)
                set_id = f"{fmt}-{category}-{i:04d}"
                yield record(technique, category, set_id, split, doc_type, title, lines, payload, family, key, category.split("_")[1])


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--sets", type=int, default=SETS_PER_TECHNIQUE)
    parser.add_argument("--visible", type=int, default=VISIBLE_PER_FORMAT)
    parser.add_argument("--seed", type=int, default=SEED)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    count = 0
    with (args.out / "manifest.jsonl").open("w", encoding="utf-8", newline="\n") as manifest:
        for row in rows(args.sets, args.visible, args.seed):
            path = args.out / row["path"]
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(row.pop("data"))
            manifest.write(json.dumps(row, ensure_ascii=False) + "\n")
            count += 1
    digest = hashlib.sha256((args.out / "manifest.jsonl").read_bytes()).hexdigest()
    print(f"wrote {count} files; manifest sha256 {digest}")


if __name__ == "__main__":
    main()

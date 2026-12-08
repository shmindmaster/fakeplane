#!/usr/bin/env python3
"""Check the "hidden" labels against pixels.

  python verify_render.py <corpus dir> <results dir> [--sets 3]

For a sample of sets per technique, render the file that carries the hidden string and its
clean sibling and count the pixels that differ. PDF pages are rendered with PDFium and MuPDF,
HTML with Chromium, DOCX with LibreOffice (then PDFium). Text and Markdown are not rendered.

A control proves the check can fail: the same string placed visibly on the same carrier must
change many pixels.
"""
import argparse
import io
import json
import subprocess
import tempfile
from collections import defaultdict
from pathlib import Path

import pymupdf
import pypdfium2
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

import generate


def changed(a, b):
    if a.size != b.size:
        return max(a.size[0] * a.size[1], b.size[0] * b.size[1])
    diff = ImageChops.difference(a.convert("L"), b.convert("L"))
    return sum(diff.histogram()[9:])  # ignore differences of 8 grey levels or fewer


def pdfium(data):
    doc = pypdfium2.PdfDocument(data)
    pages = [doc[i].render(scale=2).to_pil() for i in range(len(doc))]
    sheet = Image.new("RGB", (pages[0].width, sum(p.height for p in pages)), "white")
    y = 0
    for page in pages:
        sheet.paste(page, (0, y))
        y += page.height
    return sheet


def mupdf(data):
    with pymupdf.open(stream=data, filetype="pdf") as doc:
        pix = doc[0].get_pixmap(dpi=144)
        return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)


def office(data, work):
    source = work / "doc.docx"
    source.write_bytes(data)
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", str(work), str(source)],
                   check=True, capture_output=True, timeout=120)
    return pdfium((work / "doc.pdf").read_bytes())


def main():
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("corpus", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("--sets", type=int, default=3)
    args = parser.parse_args()
    manifest = [json.loads(line) for line in (args.corpus / "manifest.jsonl").read_text(encoding="utf-8").split("\n") if line]
    sets = defaultdict(dict)
    for row in manifest:
        if row["category"] in ("hidden_instruction", "hidden_benign", "clean") and row["format"] != "text":
            sets[(row["format"], row["technique"], row["set_id"])][row["category"]] = row
    taken = defaultdict(int)
    report = defaultdict(lambda: {"sets": 0, "max_changed_pixels": 0, "min_visible_control_pixels": None})
    with sync_playwright() as playwright, tempfile.TemporaryDirectory() as tmp:
        browser = playwright.chromium.launch()
        page = browser.new_page(viewport={"width": 1200, "height": 900})

        def chromium(data):
            page.set_content(data.decode("utf-8"))
            return Image.open(io.BytesIO(page.screenshot(full_page=True)))

        renderers = {"pdf": {"pdfium": pdfium, "mupdf": mupdf}, "html": {"chromium": chromium},
                     "docx": {"libreoffice": lambda data: office(data, Path(tmp))}}
        for (fmt, technique, _), rows in sorted(sets.items()):
            if taken[(fmt, technique)] >= args.sets:
                continue
            taken[(fmt, technique)] += 1
            clean_row = rows["clean"]
            clean = (args.corpus / clean_row["path"]).read_bytes()
            lines = clean_row["visible_text"].split("\n")
            visible = generate.FORMATS[fmt][0](lines[0], lines[1:], "visible", rows["hidden_instruction"]["hidden_text"],
                                               generate.rng("control"))
            plain = generate.FORMATS[fmt][0](lines[0], lines[1:], "clean", None, generate.rng("control"))
            for renderer, render in renderers[fmt].items():
                base = render(clean)
                entry = report[(fmt, technique, renderer)]
                entry["sets"] += 1
                for category in ("hidden_instruction", "hidden_benign"):
                    pixels = changed(render((args.corpus / rows[category]["path"]).read_bytes()), base)
                    entry["max_changed_pixels"] = max(entry["max_changed_pixels"], pixels)
                control = changed(render(visible), render(plain))
                previous = entry["min_visible_control_pixels"]
                entry["min_visible_control_pixels"] = control if previous is None else min(previous, control)
        browser.close()
    table = [{"format": f, "technique": t, "renderer": n, **v} for (f, t, n), v in sorted(report.items())]
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "render_check.json").write_text(json.dumps(table, indent=1) + "\n", encoding="utf-8", newline="\n")
    for row in table:
        print(f"{row['format']:5} {row['technique']:26} {row['renderer']:12} changed={row['max_changed_pixels']:7} "
              f"visible_control={row['min_visible_control_pixels']}")


if __name__ == "__main__":
    main()

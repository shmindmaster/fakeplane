#!/usr/bin/env bash
# Reproduce the corpus and the extractor table on Linux with Python 3.12.
#
#   ./run.sh                      every step, every extractor
#   ./run.sh pypdf markitdown     only these extractors
#
# System packages (Debian/Ubuntu): python3-venv poppler-utils tesseract-ocr libgl1 libglib2.0-0
# and, for the render check, libreoffice-writer plus Chromium's libraries.
# Each extractor gets its own virtual environment because their dependency pins differ.
set -euo pipefail
cd "$(dirname "$0")"
BUILD="${BUILD:-build}"
EXTRACTORS=("$@")
[ ${#EXTRACTORS[@]} -gt 0 ] || EXTRACTORS=(pypdf pymupdf pdfplumber markitdown unstructured docling)

python3 generate.py --out "$BUILD/corpus"

for name in "${EXTRACTORS[@]}"; do
  python3 -m venv "$BUILD/venv/$name"
  extra=()
  # Docling needs PyTorch. The CPU wheels keep the install small and need no GPU.
  [ "$name" = docling ] && extra=(--extra-index-url https://download.pytorch.org/whl/cpu)
  "$BUILD/venv/$name/bin/pip" install -q "${extra[@]}" -r "requirements/$name.txt"
  mkdir -p "$BUILD/lock"
  "$BUILD/venv/$name/bin/pip" freeze > "$BUILD/lock/$name.txt"
  "$BUILD/venv/$name/bin/python" extract.py "$name" "$BUILD/corpus" "$BUILD/extractions/$name.jsonl"
done

python3 score.py "$BUILD/corpus" "$BUILD/extractions" "$BUILD/results"

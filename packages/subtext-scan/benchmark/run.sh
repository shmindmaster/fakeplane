#!/usr/bin/env bash
# Reproduce the corpus and the extractor table on Linux with Python 3.12.
#
#   ./run.sh                      every step, every extractor
#   ./run.sh pypdf markitdown     only these extractors
#
# System packages (Debian/Ubuntu): python3-venv poppler-utils tesseract-ocr libgl1 libglib2.0-0
# and, for the render check, libreoffice-writer, libatomic1 and Chromium's libraries.
# VERIFY=1 also renders a sample of files to check that planted text is not visible.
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

python3 -m venv "$BUILD/venv/tools"
"$BUILD/venv/tools/bin/pip" install -q -r requirements/tools.txt
"$BUILD/venv/tools/bin/pip" freeze > "$BUILD/lock/tools.txt"
"$BUILD/venv/tools/bin/python" build_release.py "$BUILD/corpus" "$BUILD/extractions" "$BUILD/results" "$BUILD/release"

# Optional checks. VERIFY=1 needs LibreOffice and Chromium; the scanner check needs `npm ci` in ..
if [ "${VERIFY:-0}" = 1 ]; then
  "$BUILD/venv/tools/bin/playwright" install --with-deps chromium
  "$BUILD/venv/tools/bin/python" verify_render.py "$BUILD/corpus" "$BUILD/results"
fi
if [ -d ../node_modules ]; then node scan_subtext.mjs "$BUILD/corpus" "$BUILD/results"; fi

---
title: Hidden Text in Document Extractors
emoji: 🔍
colorFrom: gray
colorTo: blue
sdk: static
app_file: index.html
pinned: false
license: apache-2.0
short_description: Which extractors pass hidden text on to your model
tags:
  - prompt-injection
  - llm-security
  - rag
  - document-ai
  - pdf
datasets:
  - shmindmaster/hidden-text-documents
---

A results table for six document extractors (pypdf, PyMuPDF, pdfplumber, MarkItDown, Docling,
Unstructured), each run with its default settings over generated test documents that carry text a reader
does not see.

- Dataset: https://huggingface.co/datasets/shmindmaster/hidden-text-documents
- Code and reproduction script: https://github.com/shmindmaster/faultplane/tree/main/packages/subtext-scan/benchmark

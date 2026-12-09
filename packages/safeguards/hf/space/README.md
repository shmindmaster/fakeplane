---
title: Prompt Safeguards Scorer
emoji: 🛡️
colorFrom: blue
colorTo: gray
sdk: static
app_file: index.html
pinned: false
license: apache-2.0
short_description: Score a system prompt against 23 agent safeguards
tags:
  - ai-safety
  - agents
  - system-prompts
  - guardrails
  - prompt-injection
  - llm-security
datasets:
  - shmindmaster/agent-prompt-safeguards-2026
---

# Prompt safeguards scorer

Paste an AI agent's system prompt and see which of 23 written safeguards it states. Your score is ranked against the 356 public prompts in [Agent Prompt Safeguards 2026](https://huggingface.co/datasets/shmindmaster/agent-prompt-safeguards-2026).

The scorer is [`prompt-safeguards` 1.1.0](https://pypi.org/project/prompt-safeguards/1.1.0/), pinned: this Space vendors that release's `prompt_safeguards/` package. Its rules are the same rule file that built the dataset (ruleset `prompt-safeguards@0.6.0`, `scoring/rules.py`). They are deterministic regular expressions with no model. The page runs that Python in your browser with [Pyodide](https://pyodide.org), so the score is byte-for-byte the study's, and your prompt never leaves the browser.

Source: [`packages/safeguards/hf/space`](https://github.com/shmindmaster/faultplane/tree/main/packages/safeguards/hf/space). The `prompt_safeguards/` folder here is the built wheel's contents, vendored at publish time. Use the same scorer in CI through the [CLI and GitHub Action](https://github.com/shmindmaster/faultplane/blob/main/packages/safeguards/SCORER.md).

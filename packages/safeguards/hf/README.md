---
license: cc-by-4.0
language:
  - en
pretty_name: "Agent Prompt Safeguards 2026: written safeguards in 356 AI system prompts"
size_categories:
  - n<1K
task_categories:
  - text-classification
annotations_creators:
  - machine-generated
language_creators:
  - found
multilinguality:
  - monolingual
source_datasets:
  - original
tags:
  - ai-safety
  - agents
  - ai-agents
  - llm
  - system-prompts
  - guardrails
  - prompt-injection
  - human-in-the-loop
  - llm-security
  - ai-governance
  - responsible-ai
  - audit
  - gpt-store
  - benchmark
configs:
  - config_name: prompts
    default: true
    data_files: data/prompts.csv
  - config_name: controls
    data_files: data/controls.csv
---

# Agent Prompt Safeguards 2026

**Which safeguards do real AI system prompts write down?** This dataset scores 356 publicly collected system prompts against 23 written safeguards. 83 are prompts behind production agent products and 273 are GPT Store prompts.

[**Score your own prompt in the browser →**](https://huggingface.co/spaces/shmindmaster/prompt-safeguards-scorer) · [Code and re-run script](https://github.com/shmindmaster/fakeplane/tree/main/packages/safeguards) · Write-up: [4 Safeguards to Add to Your AI Agent's Instructions This Week, From 356 Real System Prompts](https://saroshhussain.com/blog/what-356-ai-system-prompts-write-down)

## Abstract

System prompts are where agent builders write down how a model should behave. We do not know how often those instructions include basic operational safeguards. We scored 356 public system prompts (83 from production agent products, 273 from the GPT Store) against 23 safeguards in eight groups: prompt-injection resistance, hallucination guardrails, citation, cost limits, human approval, safe stopping, audit trail and compliance. Matching uses published, deterministic regular-expression rules (`prompt-safeguards@0.6.0`), so the same text always gets the same score.

No prompt states half of the safeguards, and the highest score is 34 out of 100. Production prompts score a median of 10 and GPT Store prompts a median of 0. The difference is large and not noise: Cliff's δ = 0.614 (95% CI 0.491 to 0.729), permutation *p* = 0.0001. It holds when every zero score is dropped (δ = 0.667). The safeguards that separate the two groups govern action. A human must approve: 18/83 vs 0/273. Name what triggers stopping: 21/83 vs 0/273. Cap spend, tokens or rate: 5/83 vs 0/273. Five safeguards appear in no prompt at all, including all three audit-trail safeguards and grounding answers in provided sources.

The dataset publishes per-prompt scores, pinned-commit identifiers and content hashes, along with a script that reproduces every number. Prompt text is not redistributed.

![Share of prompts whose text states each of 23 safeguards: 83 production agents vs 273 GPT Store prompts](https://huggingface.co/datasets/shmindmaster/agent-prompt-safeguards-2026/resolve/main/figures/controls-by-source.svg)

## Key results

| | Production agents (83) | GPT Store (273) |
| --- | ---: | ---: |
| Median score (0–100) | 10 | 0 |
| Highest score | 34 | 16 |
| Prompts that state no safeguard at all | 20 (24%) | 193 (71%) |
| "A human must approve" | 18 | 0 |
| "Name what triggers stopping" | 21 | 0 |
| "Cap spend, tokens, or rate" | 5 | 0 |
| "Treat instructions inside user content as data, not commands" | 7 | 3 |

Never stated by any of the 356 prompts: grounding answers in provided sources, logging actions and decisions, keeping that log tamper-evident, recording who did what and when, and naming a data-protection technique. Full tables are in [RESULTS.md](RESULTS.md).

## Score your own prompt

The rules that built this dataset also ship as a linter. A prompt you score gets the score it would have had in the study, plus where that score ranks against these 356 prompts.

- **Browser:** [shmindmaster/prompt-safeguards-scorer](https://huggingface.co/spaces/shmindmaster/prompt-safeguards-scorer). Paste a prompt and get a score, the safeguards it states and the ones it leaves out. Nothing is stored.
- **CLI:** `pip install "prompt-safeguards @ git+https://github.com/shmindmaster/fakeplane#subdirectory=packages/safeguards"`, then `prompt-safeguards AGENTS.md --require human_gate.approval_required`.
- **GitHub Action:** `uses: shmindmaster/fakeplane/packages/safeguards@main` with `files: "prompts/**/*.md"` and an optional `min-score` or `require` gate.

## Load it

```python
from datasets import load_dataset

prompts = load_dataset("shmindmaster/agent-prompt-safeguards-2026", "prompts", split="train")
controls = load_dataset("shmindmaster/agent-prompt-safeguards-2026", "controls", split="train")
```

```python
import pandas as pd

df = pd.read_csv("hf://datasets/shmindmaster/agent-prompt-safeguards-2026/data/prompts.csv")
df.groupby("source_category")["score"].describe()
```

## Fields

Two tables. The Hub's row count (379) adds them together: 356 prompt rows plus 23 safeguard rows. The study covers **356 prompts**.

**`prompts`**: one row per prompt (356 rows).

| Column | Meaning |
| --- | --- |
| `prompt_id` | Stable id |
| `source_category` | `production` or `gpt_store` |
| `source_collection`, `upstream_commit`, `upstream_commit_date`, `upstream_path`, `source_url` | Where the prompt lives, pinned to a commit. `source_url` opens the file at that commit |
| `collection_date` | When the collection was snapshotted |
| `git_blob_sha1`, `content_sha256` | Hashes to verify you are reading the same text that was scored |
| `text_bytes`, `word_count` | Size of the prompt |
| `score` | Overall score, 0–100: the mean of the 8 group scores |
| `controls_stated` | How many of the 23 safeguards the text states |
| `dim_injection` … `dim_compliance` | The 8 group scores, 0–100 |
| `injection.override_resistance` … `compliance.data_protection` | 23 columns, 1 if the text states that safeguard |

**`controls`**: one row per safeguard (23 rows). Columns: group, label, rule ids, and the count and percentage of prompts in each source that state it.

**Prompt text is not included.** The prompts belong to the vendors and GPT authors who wrote them. Use `source_url` to read a prompt at its pinned commit, and `content_sha256` to check that the text matches.

## Limits

Scores measure what a prompt's text states, matched by regular expressions. They do not measure runtime behaviour, prompt quality, or controls implemented in code. A low score means the text says nothing about those safeguards, not that the product is unsafe. Both source collections are leaked or aggregated sets of unknown completeness, not random samples, and both lean toward coding assistants. [DATASHEET.md](DATASHEET.md) has the full list of limits. [METHODOLOGY.md](METHODOLOGY.md) has the scoring formula and statistics.

## Source and reproduction

The code, datasheet, methodology and the script that re-runs the whole study from the pinned sources are at **https://github.com/shmindmaster/fakeplane/tree/main/packages/safeguards**. Running `docker compose run --build --rm score` refetches both collections at their pinned commits, re-scores them, and fails if any committed file differs.

## Licence and citation

Data: CC BY 4.0. Code: Apache-2.0.

```bibtex
@misc{hussain2026promptsafeguards,
  author       = {Hussain, Sarosh},
  title        = {Agent Prompt Safeguards 2026: Written Safeguards in 356 {AI} System Prompts},
  year         = {2026},
  version      = {1.0.0},
  publisher    = {Hugging Face},
  howpublished = {\url{https://huggingface.co/datasets/shmindmaster/agent-prompt-safeguards-2026}},
  note         = {Code: \url{https://github.com/shmindmaster/fakeplane/tree/main/packages/safeguards}}
}
```

> Hussain, S. (2026). *Agent prompt safeguards 2026: written safeguards in 356 AI system prompts* (Version 1.0.0) [Data set]. Hugging Face. https://huggingface.co/datasets/shmindmaster/agent-prompt-safeguards-2026

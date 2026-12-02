# Architecture

A dataset, one standard-library scorer, and a linter that reuses its rules. There is no web, mobile, or API service.

```text
pinned upstream commits
  -> git fetch into the cache volume
  -> read each prompt from its git blob
  -> 23 safeguards in scoring/rules.py
  -> data/prompts.csv, data/controls.csv, data/summary.json
  -> docs/RESULTS.md and figures/controls-by-source.svg
```

| Path | Owns |
| --- | --- |
| `scoring/rules.py` | Ruleset `prompt-safeguards@0.6.0`. Grouping is the scoring denominator |
| `scoring/score.py` | Fetch, score, statistics, leak scan, and the generated files |
| `prompt_safeguards/` | The `prompt-safeguards` CLI (`pyproject.toml`, [SCORER.md](../SCORER.md)). The wheel copies `scoring/rules.py` and `data/*.csv` in, so there is one rule file |
| `action.yml` | GitHub Action: installs the CLI into a venv on the runner and gates on `min-score` / `require` |
| `tests/test_dataset.py`, `tests/test_cli.py` | Offline consistency checks. No network |
| `data/` | Committed scores and summary. No prompt text |
| `figures/` | The committed chart |
| `docs/RESULTS.md` | Generated results page |
| `hf/README.md` | Hugging Face dataset card |
| `infra/docker/Dockerfile` | The only image. Python 3.12 plus git |

The cache of upstream checkouts is the Docker volume `safeguards-cache`, mounted at `/app/.cache`. It is not a directory in the checkout.

`score.py --check` fails when a generated file differs from a fresh run, and it writes nothing on a self-check failure.

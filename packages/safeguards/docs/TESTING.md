# Testing

Two checks, both in the image.

```text
docker compose run --build --rm test
docker compose run --build --rm score
```

`tests/test_dataset.py` is offline. It checks row counts (356, of which 83 production and 273 GPT Store), that each overall score is the mean of its dimension scores, and that the committed tables agree with `scoring/rules.py`. Run this on every change.

`tests/test_cli.py` is offline too. It checks that the `prompt-safeguards` linter gives generated sample prompts exactly the score, group scores and safeguard set that `scoring/score.py` gives them, and that its `--min-score` and `--require` gates set the exit code.

`scoring/score.py --check` is the reproduction. It needs network and git, refetches the pinned commits, and returns non-zero if a generated file drifted. CI (the `safeguards` job in the repository's `.github/workflows/packages.yml`) runs both on every push to `main` and every pull request that touches this package. It then runs `action.yml` on the runner against a generated sample prompt: a met gate must pass and an unmet gate must fail.

A self-check failure writes nothing. Fix the generator or the committed data before committing. Do not weaken a test to match a drift.

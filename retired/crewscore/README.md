# CrewScore is retired: use prompt-safeguards

CrewScore is no longer maintained. Its repository and website were removed. Published versions stay installable, with no further fixes or security updates.

Use [prompt-safeguards](https://github.com/shmindmaster/faultplane/tree/main/packages/safeguards). It scores a system prompt against the same 23 written safeguards, offline, with no model and no API key.

```text
pip install prompt-safeguards
prompt-safeguards AGENTS.md --require human_gate.approval_required,injection.override_resistance
```

In GitHub Actions, replace `shmindmaster/crewscore@v2` with:

```yaml
- uses: shmindmaster/faultplane/packages/safeguards@main
  with:
    files: "AGENTS.md prompts/**/*.md"
```

It is a smaller tool with its own command line: scoring, `--min-score` and `--require` gates, and text, JSON or Markdown output. CrewScore's SARIF export, profiles and eval export are not carried over.

The [study of 356 public system prompts](https://github.com/shmindmaster/faultplane/blob/main/packages/safeguards/docs/RESULTS.md) and its [dataset](https://huggingface.co/datasets/shmindmaster/agent-prompt-safeguards-2026) are still published.

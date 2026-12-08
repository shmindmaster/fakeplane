# Retired packages

| Package | Registry | Replacement | Notice |
| --- | --- | --- | --- |
| `crewscore` | PyPI | `prompt-safeguards` ([source](../packages/safeguards)) | [crewscore](crewscore/README.md) |
| `gitpin` | npm, MCP registry | none | [gitpin](gitpin/README.md) |

Their repositories were removed, so their published links stopped resolving. `build.py` takes the last published artifact, checks its SHA-256, keeps the code, and replaces the notice and links. It builds `crewscore` 0.6.15 and `gitpin` 0.6.5 and publishes nothing.

```text
python retired/build.py crewscore --out dist
python retired/build.py gitpin --out dist
```

CrewScore is published by pushing the tag `crewscore-v0.6.15`, after `prompt-safeguards` is on PyPI. GitPin is published by hand:

```text
npm publish ./dist/gitpin-0.6.5.tgz --access public
npm deprecate gitpin "GitPin is retired and unmaintained. No replacement."
mcp-publisher status --status deprecated --all-versions --message "GitPin is retired and unmaintained." io.github.shmindmaster/gitpin
```

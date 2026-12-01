# Deployment

This is a library, not a hosted service. There is no staging server and no
production container to promote.

```mermaid
flowchart LR
    PR[Pull request] --> CI["CI: Node and Python suites in Docker"]
    CI --> MAIN[main]
    MAIN -- "by hand" --> NPM["npm publish"]
    MAIN -- "by hand" --> PYPI["uv build, uv publish"]
```

Releases are published by hand from a clean clone of `main`, after the version
bump has merged. Registry credentials come from the environment and are never
committed.

- **npm.** In `packages/replyonce`: `npm ci`, then
  `npm publish --access public`. `prepublishOnly` runs typecheck, build, tests
  and smoke first. The Postgres and Redis tests run only when
  `REPLYONCE_PG_URL` and `REPLYONCE_REDIS_URL` are set, so rely on CI for them.
- **PyPI.** In `packages/replyonce/python`: `uv run pytest -q`, `uv build`,
  then `uv publish` with `UV_PUBLISH_TOKEN` set.
- The two packages are versioned separately. `CHANGELOG.md` says which
  package each entry is for.
- Do not push a `v*` tag: at the repository root it releases `fakeplane`.

Rollback of a published version is a new release. Rollback of `main` is
`git revert`.

# Deployment

This is a library, not a hosted service. There is no staging server and no
production container to promote.

```mermaid
flowchart LR
    PR[Pull request] --> CI["CI: Node and Python suites in Docker"]
    CI --> MAIN[main]
    MAIN -- "tag replyonce-v*" --> NPM["publish-npm-packages.yml: npm trusted publishing + provenance"]
    MAIN -- "tag replyonce-py-v*" --> PYPI["publish-pypi.yml: PyPI trusted publishing"]
```

Releases are published by GitHub Actions from a tag on `main`, after the version bump has
merged. Both registries use trusted publishing (GitHub Actions OIDC): no registry token is stored
anywhere, and npm releases carry a provenance attestation.

- **npm.** Bump `packages/replyonce/package.json`, merge, then push the tag
  `replyonce-v<version>`. `.github/workflows/publish-npm-packages.yml` runs typecheck, build, tests
  and smoke, then `npm publish --access public --provenance`. The Postgres and Redis tests run
  only when `REPLYONCE_PG_URL` and `REPLYONCE_REDIS_URL` are set, so rely on the Packages CI for
  them. A version already on npm is skipped when its contents are identical and fails the run when
  they differ.
- **PyPI.** Bump `packages/replyonce/python/pyproject.toml`, merge, then push the tag
  `replyonce-py-v<version>`. `.github/workflows/publish-pypi.yml` builds the distribution and
  publishes it through the `pypi` environment.
- **Trusted publisher settings** (entered once per registry, by the account owner). npm package
  `replyonce`: GitHub Actions, user `shmindmaster`, repository `faultplane`, workflow
  `publish-npm-packages.yml`, no environment. PyPI project `replyonce`: owner `shmindmaster`,
  repository `faultplane`, workflow `publish-pypi.yml`, environment `pypi`.
- The two packages are versioned independently in principle; `CHANGELOG.md` says which package
  each entry is for. Past releases are tagged `replyonce-v0.1.2` (npm) and `replyonce-py-v0.2.0`
  (PyPI).
- Do not push a `v*` tag: at the repository root it releases `faultplane`.

Rollback of a published version is a new release. Rollback of `main` is
`git revert`.

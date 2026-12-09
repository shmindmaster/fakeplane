# Deployment

A library and CLI. Not a hosted app.

npm package `subtext-scan`. `publishConfig.access` is public and provenance
is on. The package files are `bin/`, `src/`, `README.md`, `LICENSE`, and
`NOTICE`.

Releases are published by GitHub Actions from a tag on `main`, after the version bump has
merged: push `subtext-scan-v<version>`. `.github/workflows/publish-npm-packages.yml` runs
typecheck, tests and the packed-package smoke test, then
`npm publish --access public --provenance` through npm trusted publishing (GitHub Actions OIDC,
no stored token). A version already on npm is skipped when its contents are identical and fails
the run when they differ. Do not push a bare `v*` tag: at the repository root it releases
`faultplane`.

Trusted publisher settings on npmjs.com for `subtext-scan` (entered once by the account owner):
GitHub Actions, user `shmindmaster`, repository `faultplane`, workflow
`publish-npm-packages.yml`, no environment. Past releases are tagged `subtext-scan-v0.1.1` and
`subtext-scan-v0.1.2`.

Install the published package with `npm install subtext-scan`. Publish a new version for runtime changes. Documentation-only updates can ship with the next package release.

CI builds `infra/docker/Dockerfile` and runs the suite. There is no image
registry and no production environment. Rollback of `main` is `git revert`.

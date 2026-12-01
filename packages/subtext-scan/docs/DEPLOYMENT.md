# Deployment

A library and CLI. Not a hosted app.

npm package `subtext-scan`. `publishConfig.access` is public and provenance
is on. The package files are `bin/`, `src/`, `README.md`, `LICENSE`, and
`NOTICE`.

Releases are published by hand from a clean clone of `main`, in
`packages/subtext-scan`: `npm ci`, `npm test`, then
`npm publish --access public --provenance=false`. Provenance needs a supported
CI runner, so a manual publish turns it off. Do not push a `v*` tag: at the
repository root it releases `fakeplane`.

Install the published package with `npm install subtext-scan`. Publish a new version for runtime changes. Documentation-only updates can ship with the next package release.

CI builds `infra/docker/Dockerfile` and runs the suite. There is no image
registry and no production environment. Rollback of `main` is `git revert`.

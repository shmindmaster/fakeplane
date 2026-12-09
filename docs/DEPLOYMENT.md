# Deployment

A library, a CLI, and a GitHub Action. Not a hosted service.

- The public npm package is [`faultplane`](https://www.npmjs.com/package/faultplane). Run it with `npx -y faultplane`.
- A new version is published through `.github/workflows/release.yml` when a new
  `v*` tag matches the package version. npm versions are immutable. A documentation
  change on `main` does not require a tag or package release.
- To release: bump the version, merge, push the tag. Do not run `npm publish` by
  hand first. If the version is already on npm, the workflow passes without
  publishing when the packed contents are identical, and fails when they differ.
- The workflow signs in through npm trusted publishing. The package's trusted
  publisher on npmjs.com is GitHub Actions, user `shmindmaster`, repository
  `faultplane`, workflow `release.yml`, no environment, with direct `npm publish`
  allowed. A new trusted publisher expires unless it publishes within 2 days.
- Monorepo packages use prefixed tags and never the bare `v*` tag: `replyonce-v<version>` and
  `subtext-scan-v<version>` (`publish-npm-packages.yml`), `replyonce-py-v<version>` and
  `prompt-safeguards-v<version>` (`publish-pypi.yml`, PyPI trusted publishing, environment
  `pypi`). Past versions are tagged `v0.1.2`, `subtext-scan-v0.1.x`, `replyonce-v0.1.2`,
  `replyonce-py-v0.2.0`, `prompt-safeguards-v1.0.0` and `prompt-safeguards-v1.1.0`.
- `action.yml` is the action. It uses the checked-out package and Node on
  the runner.
- CI builds `infra/docker/Dockerfile` and runs the suite. There is no
  registry image and no production environment.

Rollback of `main` is `git revert`.

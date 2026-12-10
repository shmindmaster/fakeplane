# Governance

faultplane is maintainer-led. This is the shortest version of that, so nobody has
to guess how a decision gets made.

## Who decides

Sarosh Hussain ([@shmindmaster](https://github.com/shmindmaster)) is the sole
maintainer and decides scope, releases and merges.

## How decisions are made

- **Bug fixes and docs**: a pull request that passes CI and does not change
  behaviour. Review is the CI run plus a read of the diff.
- **Behaviour changes**: needs a written reason in the pull request: what
  breaks, what it costs an existing user, and why the new behaviour is worth it.
  Anything that changes a scenario file's meaning gets a CHANGELOG entry under
  `### Changed`.
- **New stand-in systems (Jira, Stripe, and so on)**: a proposal issue first. Each one is a
  state model and an idempotency story, not a route handler.
- **Anything that would make faultplane leave the machine** is out of scope by
  design; see [ROADMAP.md](./ROADMAP.md).

## Becoming a co-maintainer

Contributors who have landed several non-trivial changes and reviewed other
people's work are offered merge rights. When that happens, this file gains their
name and CODEOWNERS gains their handle in the same pull request.

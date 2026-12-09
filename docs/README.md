# Documentation

Start with the [README](../README.md) — what fakeplane is and a two-minute demo.
Everything below assumes you have run that once.

## Using it

- [scenarios.md](./scenarios.md) — how to write a scenario that fails on purpose
- [API.md](./API.md) — every scenario key, fault kind and assertion operator
- [INTEGRATIONS.md](./INTEGRATIONS.md) — pointing an agent, a tool loop or an MCP
  client at the stand-in backends
- [DATA.md](./DATA.md) — the seed format and what state each stand-in backend keeps

## Working on it

- [ARCHITECTURE.md](./ARCHITECTURE.md) — how a stand-in backend stores state; read before
  changing storage
- [DEVELOPMENT.md](./DEVELOPMENT.md) — the Node 22 container workflow
- [TESTING.md](./TESTING.md) — the test layout and what each layer covers
- [DEPLOYMENT.md](./DEPLOYMENT.md) — publishing and the GitHub Action
- [OPERATIONS.md](./OPERATIONS.md) — running it, ports and control endpoints

## Project

- [PRODUCT.md](./PRODUCT.md) — what it is for, and what it refuses to be
- [naming.md](./naming.md) — why "fakeplane"
- [SECURITY.md](./SECURITY.md) — reporting, and the threat model of a stand-in backend
- [../ROADMAP.md](../ROADMAP.md) · [../GOVERNANCE.md](../GOVERNANCE.md) ·
  [../CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) · [../CONTRIBUTING.md](../CONTRIBUTING.md)

## Conventions

Documents are upper-case for reference material that describes the system, and
lower-case for guides you read once while doing something. A new document gets an
entry here in the same pull request; a link that points nowhere is a failure the
repository standard check catches.

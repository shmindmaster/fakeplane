# Testing

```text
docker compose run --build --rm test
docker compose run --rm typecheck
docker compose run --build --rm python
```

Node tests live in `test/` and use Vitest. Every store suite runs against
memory, plus Postgres when `REPLYONCE_PG_URL` is set and Redis when
`REPLYONCE_REDIS_URL` is set, which compose does.

| File | Covers |
| --- | --- |
| `once.test.ts` | The ledger: replay, `NotApplied`, ambiguous, reconcile, resolve |
| `runs.test.ts` | Runs: supersede, exclusive leases, redelivery, the conversation fence |
| `race.test.ts` | Parallel workers, redelivery storms, concurrent runs on one scope |
| `demo.test.ts` | The chaos demo on every store: no duplicate, none unanswered. Same counts per seed is checked on the simulated-time memory demo only |
| `adapters.test.ts` | Tools, webhooks, BullMQ |
| `key.test.ts`, `migrate.test.ts` | Key hashing, concurrent `migrate()` |
| `cli.test.ts` | The built CLI. Skipped until `dist/` exists. |

Python tests live in `python/tests/` and use pytest. They cover the same
once, race, run, adapter, key, migration, and demo behaviour.

CI (`.github/workflows/packages.yml` at the repository root) runs those three
compose commands, then the build, the tests against the built CLI and the smoke
check, on Ubuntu for pushes to `main` and pull requests that touch the packages.
The image is the runtime under test. A change to store behaviour needs both
suites.

## Not in CI

These run by hand, not on pull requests:

| Check | How to run it |
| --- | --- |
| Examples | `docker compose run --rm test sh -c "npm run build && npx tsx examples/quickstart.ts"` (examples import the built `replyonce`), and the other files in `examples/` |
| Node and Python on one store | `scripts/interop.ts` phases 1 and 3 around `python/scripts/interop.py` |
| Node 18 and 20 | The package declares Node 18+. No job checks the built output there now. |

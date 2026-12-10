# Changelog

## 0.2.2 (2026-12-10)

- npm README matches the repository: the library example uses `FaultplaneServer`, and docs call the backends stand-in backends. The `fakeplane` keyword is dropped; the `fakeplane` command, environment variables, control path and config files keep working. No code change.

## 0.2.1 (2026-12-09)

- npm description and keywords updated for the faultplane name. No code change.

## 0.2.0 (2026-12-09)

fakeplane is now **faultplane**. Upgrade with `npm i faultplane`. Nothing you already run has to change.

- The npm package, the CLI, the GitHub repository (`shmindmaster/faultplane`) and the MCP registry entry (`io.github.shmindmaster/faultplane`) use the new name. The old repository URL redirects.
- Both `faultplane` and `fakeplane` commands are installed and run the same CLI.
- Agents get `FAULTPLANE_*` environment variables (URL, MCP_URL, ZENDESK_URL, SLACK_URL, LINEAR_URL, GENERIC_URL, SCENARIO, TURN_INDEX, DELIVERY_ID). Every one is also set under its `FAKEPLANE_*` name, and `faultplane report` reads `FAULTPLANE_URL` or `FAKEPLANE_URL`.
- The control API is served at `/_faultplane/*`. `/_fakeplane/*` keeps working.
- Config files are found as `faultplane.config.{yaml,yml,json}`, then `fakeplane.config.{yaml,yml,json}`. `faultplane init` leaves an existing `fakeplane.config.yaml` in place.
- Turn payloads and JSON reports carry the version as both `faultplane` and `fakeplane`. HTTP agents get both `X-Faultplane-Delivery-Id` and `X-Fakeplane-Delivery-Id`.
- `from-trace` labels native traces `faultplane`; a trace that declares `format: fakeplane` keeps that label.
- Internal server errors return `code: "faultplane_error"` with `legacy_code: "fakeplane_error"`.
- The GitHub Action runs `npx faultplane` when `version` is set; pinned `0.1.x` versions still install `fakeplane`. The JUnit default file name stays `fakeplane-junit.xml`.
- Library: `FaultplaneServer` and the `FaultplaneConfig` type are exported next to the existing `FakeServer` and `FakeplaneConfig` names.
- The final `fakeplane` npm release (0.2.1) depends on faultplane, keeps the `fakeplane` command working, and is deprecated in favour of faultplane.

## 0.1.2 (2026-12-08)

- Listed in the MCP registry as `io.github.shmindmaster/fakeplane` (`fakeplane mcp` over stdio). No behaviour change.
- The repository now ships pre-commit hooks for `subtext-scan` and `prompt-safeguards`.

## 0.1.1 (2026-10-25)

- The CLI honours `FORCE_COLOR`: PASS/FAIL badges and marks keep their colour when output is piped, recorded or in CI logs. `FORCE_COLOR=0` turns colour off; otherwise `NO_COLOR` turns it off and a terminal turns it on.

## 0.1.0 (2026-10-23)

First release.

- Stateful fakes: Zendesk-style tickets, Slack-style messages, Linear-style issues (GraphQL), and generic JSON collections, routes and tools.
- Served over HTTP (REST/GraphQL shapes of the real APIs) and MCP (Streamable HTTP and stdio), recording every call and side effect.
- Scenario files (YAML/JSON): seed state, scripted user turns, duplicate deliveries, faults (timeouts that commit, 429s, errors, partial failures, latency, dropped connections), idempotency keys.
- Assertions on effects, calls, state, PII, duplicates, agent output and custom scripts.
- `fakeplane run` with console, JUnit, JSON and Markdown reports; `--repeat` and pass rates.
- `fakeplane from-trace`: OTLP JSON, OpenAI and Anthropic transcripts to regression scenarios, with PII redaction.
- `fakeplane up`, `report`, `mcp`, `validate`, `demo`, `init`.
- GitHub Action that fails the job when a scenario fails.
- Examples: OpenAI tool calling, Anthropic tool use, MCP SDK client.

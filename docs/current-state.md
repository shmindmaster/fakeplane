# Current state

What works today, what is partial, and what is not built. Written so nobody has
to read the source to find out, and corrected whenever it drifts.

Last reviewed 2026-11-28.

## Works

- **Four stand-in backends**: Zendesk-style helpdesk, Slack, Linear and generic HTTP/JSON
  collections. All stateful: a write that lands stays visible to the next read.
- **Scenario runner**: seed, turns, faults, assertions, `--repeat`, JUnit and
  JSON reports. Exit code is the verdict.
- **Fault injection**: timeouts that commit or not, 429s, 5xx, duplicate
  webhooks; by operation name or MCP tool name.
- **Assertions on effects and state**, with PII redaction in failure output.
- **MCP server over the same state**, so an LLM tool-calling loop sees the tools
  it would see in production.
- **GitHub Action** wrapping the runner, with a JUnit output for the checks page.
- **Library use** from TypeScript, for teams that already have a harness.

## Partial

- The Linear backend covers issues and comments; projects and cycles are thin.
- The Slack backend covers messages, threads and reactions; files are not modelled.
- Failure output is good for one assertion; a long scenario failure needs the
  JSON report to read comfortably.

## Not built

- Systems beyond the four above. See [../ROADMAP.md](../ROADMAP.md) for the order
  and the trigger for each.
- Any hosted component. Running a backend is a local process; there is no service.

## Known limits

Documented in the README's [honest limits](../README.md#honest-limits) section:
a stand-in backend imitates the public shape of an API, not its every edge, and a scenario
only covers the failures someone thought to write.

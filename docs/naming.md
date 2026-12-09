# The name

`faultplane` is the layer of stand-in backends an agent runs against, named for
what it is used for: putting the agent through the faults production will throw
at it before a customer sees them. Every backend keeps real state and can inject
real failure modes on any operation:

- 429 rate limits, with or without a `Retry-After` hint
- timeouts, including timeouts where the write still committed
- partial writes and 5xx errors
- duplicate webhook deliveries that reuse the same delivery id

The "plane" half follows control plane and data plane: the layer the agent
operates in, separate from the real systems it would otherwise touch.

## What it is not called, and why

- **Not "replay".** The record/replay space is crowded and it solves a different
  problem: freezing responses. faultplane keeps state, which is the whole point.
- **Not "sandbox".** That implies an environment someone has to host. Nothing
  here leaves the machine.

## History

faultplane was previously published as `fakeplane` (npm, 0.1.x). It was renamed
on 2026-12-09 so the name says what the tool does: inject faults. The old command,
`FAKEPLANE_*` environment variables, the `/_fakeplane` control path and
`fakeplane.config.*` files keep working as aliases. The final `fakeplane` npm
release depends on faultplane and is deprecated in its favour.

## Availability

`faultplane` was free on npm, PyPI and GitHub on 2026-12-09, checked before the
rename.

## Trademarks

Zendesk, Slack and Linear are trademarks of their owners. faultplane is not
affiliated with or endorsed by any of them. It follows the public shape of their
APIs so agents can be tested against something that behaves like the real thing
without reaching it.

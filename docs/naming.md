# The name

`fakeplane` = a plane of fakes your agent operates in, the way a control plane is
the layer that operates the real thing. The backends are fake, and the product
says so in the name instead of hiding it behind "sandbox" or "stub".

## What it is not called, and why

- **Not "replay"** — the record/replay space is crowded and it solves a different
  problem: freezing responses. fakeplane keeps state, which is the whole point.
- **Not "mock"** — a mock is typically a hand-written stub per call. A fake here
  is a small stateful service with the public shape of the real one.
- **Not "sandbox"** — that implies an environment someone has to host. Nothing
  here leaves the machine.

## Availability

The name was free on npm, PyPI and GitHub on 2026-10-23, checked before the first
publication.

## Trademarks

Zendesk, Slack and Linear are trademarks of their owners. fakeplane is not
affiliated with or endorsed by any of them; it imitates the public shape of their
APIs so that agents can be tested against something that behaves like the real
thing without reaching it.

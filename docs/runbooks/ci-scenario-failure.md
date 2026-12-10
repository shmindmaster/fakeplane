# A scenario fails in CI

The exit code is 1 and a scenario that passed on the author's machine fails here.
Decide which of three things is wrong before changing anything.

## 1. Is it the agent?

Read the failure lines. faultplane reports the effect it found and the effect it
expected, with counts:

```text
✗ customer gets exactly one reply
  expected exactly 1 zendesk.ticket.reply effect(s), found 2
```

Two effects with one turn means the agent did the work twice, usually a retry
after a timeout that had already committed. That is the failure the scenario was
written for, and the fix belongs in the agent.

## 2. Is it the scenario?

- **Passes locally, fails in CI**: check `--repeat` and concurrency. A scenario
  that reads state set by another scenario is order-dependent.
- **Assertion counts look off by one**: the seed may create the row the
  assertion is counting. Assert on the delta, or seed an empty collection.
- **Only fails on a different Node minor**: record it; that is a bug in the
  stand-in backend, not the scenario.

## 3. Is it the stand-in backend?

A stand-in backend that lost state between calls, or returned a different shape than the real
API, is a faultplane bug. Reduce it to two curl calls against `faultplane up` and
open an issue with both.

## Do not

Do not relax the assertion to make CI green. If the count is wrong, the agent is
wrong; a scenario that has been weakened to pass is worse than no scenario,
because it now claims coverage it does not have.

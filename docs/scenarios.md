# Scenarios

A scenario is one YAML file that says what a stand-in backend starts with, what the customer
says, what breaks, and what the agent was allowed to do. `faultplane run` executes
it; the exit code is the verdict.

The complete key reference is [API.md](./API.md). This page is the shape and the
order to write one in.

## Shape

```yaml
name: refund reply times out after it was saved
seed:
  zendesk: { users: [...] }
  generic: { collections: { orders: [...], refunds: [] } }
turns:
  - ticket: 1
    from: jordan.rivera@example.com
    text: "I was charged twice for order ord_1001. Please refund the duplicate."
faults:
  - op: zendesk.ticket.update
    kind: timeout
    committed: true
assert:
  - name: customer gets exactly one reply
    effects: zendesk.ticket.reply
    where: { ticket_id: 1 }
    count: 1
```

Five keys do the work: `seed` sets state, `turns` drives the conversation,
`faults` injects the failure, `assert` decides pass or fail, and `agent` (from
the file or the config) names the thing under test.

## Writing one that means something

1. **Start from the incident.** The scenario is a regression test for a failure
   that already happened or that you can name. "Refund issued twice after a
   timeout" is a scenario; "test the agent" is not.
2. **Seed the minimum state.** One order, one user: enough that a wrong write is
   visible in a count. Keep every value generated, never real customer data.
3. **Write the assertions before the fault.** If you cannot say what the agent
   was allowed to do, the fault has nothing to test against.
4. **Then add the fault.** `committed: true` is the interesting case: the write
   landed and the agent only saw a 504, so a naive retry duplicates it.
5. **Run it against a deliberately naive agent first.** A scenario that only ever
   passes is not known to be able to fail.

## Assertions

`effects` counts what the agent did: one reply, one refund, zero PII-shaped
values in a Slack message. `where` narrows by field. `state` asserts on what the
backend holds afterwards. A scenario with no assertions fails rather than passing
silently; see [API.md](./API.md#assertions) for every operator.

## Running them

```bash
npx faultplane run scenarios --agent "node my-agent.mjs"
npx faultplane run scenarios --prefix refund- --repeat 3
```

`--repeat` matters for anything involving a retry: a single run can pass by luck.
In CI, the GitHub Action wraps the same command; see
[Block releases in CI](../README.md#block-releases-in-ci).

## Where they live

`scenarios/` by convention, one file per incident or behaviour. `demo/` holds the
three scenarios used by `npx faultplane demo`; they are ordinary scenarios and can
be run like any other.

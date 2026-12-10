# Roadmap

What is being worked on, and what is deliberately not. Nothing here is a
commitment or a date; an item moves up only when it has a concrete trigger named
below.

## Next

- **Adapters so other eval toolchains can depend on faultplane.** A provider for
  promptfoo, a solver for `inspect_ai`, and a documented way to use the stand-in backends
  from the Vercel AI SDK. Trigger: a request from someone already running one of
  those, so the adapter matches the shape they need instead of a guess.
- **A scenario gallery.** One small, real scenario per failure mode already
  claimed in the README (duplicate webhook, ambiguous timeout, 429 mid-write,
  PII leaking into a Slack message), so a new user can copy something that
  fails on purpose. Trigger: none needed; this is the entry point contributors
  need.
- **GitHub Action published on the Marketplace.** `action.yml` exists and is
  tested by CI. Trigger: the first external user asking how to run it in their
  pipeline.

## Later

- More systems than Zendesk, Slack, Linear and generic HTTP. Each one is real
  work: a state model, an idempotency story and webhooks. Candidates in order of
  how often they come up: Jira, Stripe, HubSpot, Notion.
- A state inspector UI over the recorded calls and effects. Useful for
  debugging a failing scenario; not needed to run one.
- Python client. Only if the adapters show real demand from Python eval stacks.

## Not planned

- Becoming a record/replay proxy. faultplane keeps state on purpose; freezing
  responses is the problem it exists to avoid.
- A hosted service. The value is that nothing leaves your machine.
- Assertion DSL beyond the current YAML scenarios. `assert` on effects, calls
  and state is enough until someone shows a case it cannot express.

## Proposing something

Open a feature request with the failure you are trying to catch. A roadmap item
with a real failure behind it moves; one without it does not.

# Development

Setup, the container workflow and the test layout are in [../DEVELOPMENT.md](../DEVELOPMENT.md)
and [../TESTING.md](../TESTING.md). This directory is for notes that only matter
while changing the code: how to add a stand-in backend, how the scenario parser is tested,
what must stay true when you touch storage.

Adding a stand-in backend, in order: seed shape, state model, HTTP routes, MCP tools, one
scenario that fails without it, and an entry in [../INTEGRATIONS.md](../INTEGRATIONS.md).

# infra

The root `AGENTS.md` applies.

`docker/Dockerfile` is the only image: Node 22, `npm ci` from the lockfile.
Dev and CI use it. There is no second runtime and no production service.

## Root contract

This file narrows the root `AGENTS.md`; the root file still applies. Repository-wide commands, safety rules and the definition of done live there.

# Plans

Work that spans more than one sitting gets a short plan here, written before the
first commit and deleted when it is finished. Git keeps the history; a plan is
not an archive.

## When a plan is worth writing

- The change touches more than one stand-in backend, or the scenario parser.
- A release depends on it.
- Someone else might pick it up mid-way.

A single pull request that fixes one thing does not need one. The issue or the PR
description is enough.

## Shape

```markdown
# <what is being changed>

Outcome: the state of the world when this is done.
Not doing: what is deliberately excluded, so scope does not creep.
Steps: ordered, each with how it is verified.
Risks: what breaks if this is wrong, and how that would be noticed.
```

Delete the file in the pull request that completes it.

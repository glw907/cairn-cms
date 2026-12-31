# An agent sets up a site by a plan it applies

## Status

Accepted.

## Context

A person answers setup's questions in a terminal. An agent has no terminal, and its owner must see what will be made
before anything is. The deleted tool's plan ended with the event a finished run ends with, and an agent read it so.

## Decision

Options: (1) one command whose flags carry every answer and which starts at once, the plainest; (2) a plan written to
a file, shown to the owner, and applied by a second command; (3) an agent that drives the screens through a terminal
emulator. We pick 2. `--dry-run` contacts nothing, `--plan` creates nothing, and `--apply` never asks a question.
Progress is JSON lines, and only `summary` ends a finished run. The same command continues a stopped one.

## Consequences

The plan and event schemas are public, so a change to a field is a change for every agent. A plan holds for one folder
and one engine version. To undo, delete the three flags; the person's command doesn't use them.

# Setup is a table of steps that read the disk

## Status

Accepted

## Context

Setup writes a site's files, installs its packages, and commits them, which takes a minute or more. Later steps open a browser and wait for
a person. A run can stop midway, and the next run has to know what is left.

## Decision

Options: (1) start over each time; (2) record each finished step in a file; (3) ask each step whether the folder already shows its result.
Later steps can't take the first, because a GitHub App is made once. In the second, the file can disagree with the folder. We pick 3.

A step has an id, a `run`, and a `done` that reads the disk. The ids, in order, are `write-files`, `install`, `manifest`, `write-config`,
and `commit`. `.cairn/setup.json` holds setup's inputs alone, never a secret, and only the runner writes it. The whole set of files goes
in as one commit.

## Consequences

A later change adds steps and keeps these ids. Each step costs one `done` to write and keep true. Undoing this touches one folder,
`src/lib/cli/setup/`. The proof is a test that stops a run after each step, and one that kills a run inside `install`.

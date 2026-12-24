# Setup is a table of steps that read the disk

## Status

Accepted

## Context

Setup writes a site's files, installs its packages, and commits the files. That takes a minute or more, and steps added later will open a
browser and wait for a person. A run can stop midway, and the next one has to know what is left.

## Decision

Options: (1) start over each time; (2) record each finished step in a file; (3) ask each step whether the folder already shows its result.
Starting over fails once setup makes a GitHub App, which is made once. A file of finished steps can disagree with the folder. We pick 3.

Setup is an ordered table. A step has an id, a `run`, and a `done` that reads the disk, and a run starts at the first step that isn't
done. The ids are `write-files`, `install`, `manifest`, `write-config`, and `commit`. `.cairn/setup.json` holds the inputs alone, never a
secret, and only the runner that walks the table writes it. The site's files go in as one commit.

## Consequences

A later change adds steps and keeps these ids. Each step costs one `done` to maintain. Undoing the table touches one folder,
`src/lib/cli/setup/`. The proof will be a test that stops a run after each step, and one that kills a run inside `install`.

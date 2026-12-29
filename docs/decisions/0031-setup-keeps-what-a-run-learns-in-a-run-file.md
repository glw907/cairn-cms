# Setup keeps what a run learns in `.cairn/run.json`

## Status

Accepted. Adds to record 0022.

## Context

Record 0022 saves a run's inputs once in `.cairn/setup.json` and refuses a changed value. A live run learns ids
as it goes: the Cloudflare account, the database, the app, the install, the deploy token. Some can't be looked up
again, and a stopped run needs them to continue.

## Decision

Options: (1) widen `setup.json`, the plainest, which breaks 0022's rule that a saved value never changes; (2) a
second file for what a run learns; (3) ask the providers for everything on each run. We pick 2. `.cairn/run.json`
holds answers, ids, and flags, and never a secret. One module reads and writes it, with a closed schema and an
atomic write. Each step's `done` still reads the provider or the folder first.

## Consequences

The docs explain two files in `.cairn/`. A lost run file costs the owner a manual cleanup of what setup can't
find by name. To undo, fold the fields into `setup.json` in one module. Task `live-state` tests a missing and a
damaged file.

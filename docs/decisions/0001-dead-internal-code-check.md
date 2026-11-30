# Dead internal code is caught by knip behind a shrinking baseline

## Status

Accepted

## Context

`check:self-use` reads published names only. `knip.jsonc` is a by-hand instrument that counts a test
as a caller. Nothing fails when an internal file or export loses its last production caller. A
2026-11-29 probe in production mode found 218.

## Decision

Options: (1) keep knip by hand, the plainest and today's state; (2) gate knip with path-wide ignores
for today's findings; (3) gate knip in production mode as `check:dead-code`, with each existing
finding as one named baseline entry in a list that only shrinks. We pick 3. A test is no caller. A
finding the audit rules a keep moves from the baseline to a `knip.jsonc` rule that states its reason.

## Consequences

Holding it costs one devDependency, a `knip.jsonc` that must list each new entry point, and about 2
seconds a run. Undoing it removes one registry row, one script, and one baseline file. A knip major
can change what it reports, so the baseline may need a prune after one. The `dead-code-check` task
shows it works: a planted unused export fails the check, and so does a stale baseline entry.

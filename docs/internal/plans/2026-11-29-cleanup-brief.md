# Cleanup and beautification: brainstorm input

Written on 2026-11-29 by the session that started the records-plan brainstorm, for the fresh session
that brainstorms the cleanup. It records findings and Geoff's words, and it binds nothing.

## Why this comes first

Geoff, asked whether the engine is clean enough to lock its choices into decision records: "I also
want to make sure there's no dead code or overegnieering before we lock things in place." Then: "We
can start a seperate cleanup and beautification effort before the continuing. I'm guessing clean
context would be preferred for that."

## What is already known

- The route's inventory (`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md`,
  "Reuse or rewrite, part by part") lists 32 upward imports, 169 plain throws, published names nobody
  uses, and a 2,924-line `src/lib/admin/EditPage.svelte` to split. Rounds `surface`, `layers`,
  `errors`, and `editor` (`route-rounds.md` lines 86 to 90) were planned to fix them. The cleanup
  brainstorm decides whether it absorbs those rounds or leaves them in place.
- That inventory came from reading, never from a tool. `check:self-use` flags unused public exports
  only. Nothing catches dead internal files or unused internal exports.
- Nothing has looked for over-engineering since 2026-11-17. `scripts/checks/registry.mjs` lists 45
  checks, and the catalog's archive and version-rise scripts are slated for deletion.
- `src/lib` holds about 68,000 lines of `.ts` and `.svelte`.
- A `npx -y knip@5` run was blocked by the auto mode classifier as fetching an unvetted package. The
  cleanup needs Geoff's permission for it, or a dead-code finder added through the dependency
  procedure.

## The records plan, paused

The records plan resumes after the cleanup. Its brainstorm had settled three things. Geoff named
the seam contract (the versioned surface sites build on, where a break becomes a major version at
1.0) as the requirement that carries the most value or risk. The plan screens and caps by
building-from-specs `references/planning-a-system.md`, with at most 10 records. The records cover
the route's approved target choices rather than today's built shape, and the ledger keeps its
decline and defer verdicts.

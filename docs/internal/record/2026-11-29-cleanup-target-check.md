# The 17 November target, re-measured

This is the target brief reader's report from the cleanup audit of 2026-11-29, unedited. The brief is in `docs/internal/plans/2026-11-29-cleanup-audit-criteria.md`, section "Target brief".

The four counts are what the target says. This checkout's code matches `main` at `d8195c9ff`; the only difference is the ledger. All four rounds still fit, with the caveats below.

**Counts**

| Claim | Today | Command | Round |
| --- | --- | --- | --- |
| Upward imports | 32 in 18 files, 13 folder pairs (23 from `content`) | `python3 -I ~/Projects/initiatives/theme-garden/research/2026-11-17-structure-round/scripts/order2.py <checkout> -v` | `layers` fits |
| Plain throws | 169: 64 in `sveltekit`, `auth`, `github`, `auth-crypto`, and 105 elsewhere | `grep -rn "throw new Error" src/lib --include=*.ts --include=*.svelte \| grep -v -E "\.test\.\|/tests/" \| wc -l`, then the same piped through `grep -cE '^src/lib/(sveltekit\|auth\|github\|auth-crypto)/'` | `errors` fits |
| Names nobody uses | Every "Today" count in the `surface-1` to `surface-4` acceptance still holds: 10/2/1/2, 2, 13; 0, 1/1, 2; 1, 3; 8, 3; 6/4/2, 6, 1; 15 lines in 8 files; 1, 6, 3, 1/1/2 | Each acceptance grep, run as written | `surface` fits |
| EditPage size | 2,924 lines | `wc -l src/lib/admin/EditPage.svelte` | `editor` fits |

The script's 32 is not exactly the target's measure:
- It counts `vite/internal.ts:83`, which is a path inside a string of generated code.
- It misses the `env.ts`/`email.ts` import.
- It counts `media/index.ts` importing `render`. The ledger keeps that one (media-1-10) because it treats a subpath entry like an entry file, but the target names only the root entry files.

**The ledger**

It holds 434 findings, tagged by round: 236 `delete`, 108 `none` (all `keep`), 30 `layers`, 24 `editor`, 19 `surface`, 17 `errors`, and 0 `stock`.

**Findings no round covers (43).** Each is tagged to a round, but none of that round's passes names the work.
- **`surface` (16):** admin-toolkit-1-05, render-1-08, cairn-cms-dev-1-09 to 1-12, content-1-22 and 1-23, delivery-1-09 and 1-10, media-1-08 and 1-09, sveltekit-4-10, content-2-12 to 2-14. Only the three dictionary findings (content-2-15, 2-16, admin-9-05) fit `surface-4`.
- **`layers` (5):** sveltekit-1-06, sveltekit-3-15, audit-1-85, small-folders-1-12, small-folders-1-13. sveltekit-3-15 is the shared preview and edit resolvers. The structure design's `guarded-3` held that work, and the route's `errors-2` dropped it.
- **`errors` (7):** sveltekit-1-08, cairn-cms-dev-1-07, admin-2-08, admin-5-04, and three bare `console` calls (admin-toolkit-1-09, vite-1-16, admin-7-04). No pass adds a no-console rule.
- **`editor` (15):** every finding outside `EditPage.svelte` and the tidy reset. That covers the `CairnMediaLibrary` and `CairnAdminShell` effects (admin-1-04 to 1-09), the forms without `use:enhance` (admin-1-01, 1-02, 6-05), and admin-2-06, 5-08, 7-05, 8-05, 8-06, 9-09.
- **Not filed:** the sveltekit#1 unit note names three more `Error` subclasses (`UnauditedActionError`, `TidySdkMissingError`, `TidyTruncatedError`). No finding or pass covers them; `errors-1` folds only the three in `nav/site-config.ts`.
- **Tagged to the wrong round (4):** sveltekit-3-16 is `errors-2`'s shared refusal page. sveltekit-1-07 and 3-14 are `errors-3`'s one media manifest reader. guidance-1-32 is `command-1`'s `parseArgs` rewrite.

**Code that `stock` replaces: none.** The audit left out the showcase and the templates, and `conceptEntryLoad` doesn't exist yet. The near miss is the vite site-facts set (vite-1-02, 1-04 to 1-06, 1-08, 1-09, 1-12, 1-14). That code goes in `command-2`, a round the key can't name, as the vite#1 unit note says.

**Planned work the ledger shows is not needed, or that conflicts with it**
- **`surface-3` triggers:** the built-in trigger in all eight components is tagged `delete`, in nine findings: admin-2-02 to 2-04, 4-02 to 4-04, 5-01, 6-03, 6-04. That half of the pass moves to the delete spec.
- **`surface-4`:** `delete` also retires the hand-mount factory, `createContentRoutes` and `ContentRoutes` (sveltekit-3-02 and 3-03).
- **`editor-2`:** admin-3-01 and admin-9-08 propose keying the `EditPage` mount in `CairnAdmin.svelte:92`. That retires the entry-key reset and its exempt list. The pass's item that adds five modules to the reset-coverage list would then be moot.
- **Conflicts that need a ruling from Geoff:**
  - The ledger keeps `ExpandableRow` (admin-toolkit-1-04, the reader's call overturned) because a packaged skill teaches it, but Geoff's ruling has `surface-3` remove it.
  - The ledger keeps `NavValidationError` (small-folders-1-09) because a skill teaches it, but `errors-1` folds it. Its grep finds 41 hits today.

The ledger is `/var/home/glw907/Projects/cairn-cms/.claude/worktrees/audit/docs/internal/record/2026-11-29-cleanup-ledger.jsonl`. The round key is defined in `docs/internal/plans/2026-11-29-cleanup-audit-criteria.md`, lines 82 to 85. I changed nothing.

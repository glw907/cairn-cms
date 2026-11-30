# What the engine audit found

The audit read all 29 units of `src/lib` and the dev package and changed no code. It made 434 findings. In 326 of them a proposed change survived a second agent's attempt to overturn it, and 236 of those are removals no caller would notice, so a delete spec comes next. The 17 November target's four claims still hold. Rulings 1 to 5 change the target and take a yes or no, and rulings 6 and 7 are questions. The evidence is in the [ledger](2026-11-29-cleanup-ledger.jsonl) and the [target check](2026-11-29-cleanup-target-check.md).

## Counts

| Round | Reshape | Retire | Keep |
| --- | --- | --- | --- |
| `delete` | 206 | 30 | |
| `surface` | 12 | 7 | |
| `layers` | 30 | | |
| `errors` | 17 | | |
| `editor` | 23 | 1 | |
| `stock` | 0 | 0 | |
| None | | | 108 |
| Total | 288 | 38 | 108 |

The 38 retires remove about 240 lines, nearly all in `delete`. The refuter upheld 300 proposals, narrowed 26, and overturned 4. The 218 baseline entries each have a finding: 111 reshape, 16 retire, 91 keep. Of the 326 changes, 40 are on a sign-in or data path and 16 change a published seam.

## The 17 November target

All four counts hold: 32 upward imports, 169 plain throws, the unused published names in `surface-1` to `surface-4`, and a 2,924-line `EditPage.svelte`. The `surface`, `layers`, `errors`, and `editor` rounds still fit. No finding falls in code `stock` replaces. The 32 is slightly off: the import script counts one path inside generated code and misses an `env.ts` import of `email.ts`.

## Proposed rulings

1. Move the 236 `delete` findings into a delete spec that runs before `surface`. It takes the built-in triggers from `surface-3` and `createContentRoutes` from `surface-4`.
2. Add 13 published names to `surface`, such as `buildExcerpt`, `defineRegistry`, and the dev package's three fakes, plus three internal renames in `content`. Each change to a published name is breaking and carries a `Consumers must:` line.
3. Add five findings to `layers`, among them the preview and edit resolvers that `errors-2` dropped. `NavLayout` and `PublishActionEntry` move down beside `CairnAdapter` and `CairnRuntime`, or they still point upward from `site`.
4. Add a rule against bare `console` calls to `errors`, and fold the three `Error` subclasses in `sveltekit`. Four findings tagged `layers` are work `errors-2`, `errors-3`, and `command-1` already plan.
5. Widen `editor` to 15 findings outside `EditPage.svelte`: the state-copying effects in `CairnMediaLibrary` and `CairnAdminShell`, and three forms that post a full page. Keying the `EditPage` mount retires the entry-key reset and the pass item that widens its coverage.
6. Should `surface-3` still remove `ExpandableRow` and edit the skill that teaches it? The ledger kept it for that skill, though your `surface-3` ruling removes it. A no keeps it. I recommend yes.
7. Should `errors-1` still fold `NavValidationError` and edit its skill? The ledger kept it for the same reason, and a no keeps it. I recommend yes.

No check enforces the naming rule, and 16 findings are renames. cairn.pub imports nothing from `/reproductions`, so the live-figures ruling reopens if it ships without live figures.

## Next specs

The delete spec comes first, with 236 findings. 27 are on a sign-in or data path. The one retire among them, `validateCsrfToken`, names a test that must move to `csrfTokenVerdict`. Then `surface`, `layers`, `errors`, and `editor` follow with these changes. The `vite` site-facts set belongs in `command-2`.

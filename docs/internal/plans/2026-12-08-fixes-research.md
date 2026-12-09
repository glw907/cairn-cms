# Round `fixes`: the evidence behind the spec

Measured on `main` at `239158acb` (pull request 339 merged), on 2026-12-08, in the main checkout.
The spec is `2026-12-08-fixes-spec.md`.

## 1. Live check of every in-scope item

Each command ran on `239158acb`. "Live" means the defect is in the code today and a done item fails
on it. Line numbers are today's, which differ from the backlog text where a later merge moved them.

### Milestone `surface`: all five landed in round `editor`, so none is built

| Item | Command | Output | Verdict |
| --- | --- | --- | --- |
| #293 | `git grep -n 'name="version"' -- src/lib/admin \| wc -l`; `git grep -n "Saving again replaces their change" -- src/lib docs/editors docs/admin skills \| wc -l` | 3; 0 (the two hits left are in the editor spec and research file) | Landed in #311. Archive. |
| #292 | `ls src/tests/unit/scoped-class-names.test.ts` | the file exists | Landed in #312. Archive. |
| #544 | `git grep -nwE "navMenu\|navMenuLabel" -- src/tests \| wc -l` | 0 | Landed in #312. Archive. |
| #545 | `git grep -n "titles the screen with the navLayout relabel" -- src/tests` | `src/tests/unit/nav-routes-load.test.ts:196` | Landed in #334. Archive. |
| #542 | `git grep -nE "Save navigation\|Navigation saved\|Navigation items" -- src/lib src/tests examples/showcase/e2e \| wc -l` | 0 | Landed in #334. Archive. |

The closeout of round `editor` (#339) archived ten items and missed these five.

### The editor findings, #652 to #689

| Item | Command | Output | Verdict |
| --- | --- | --- | --- |
| #652 | `grep -c "singular ?? " src/lib/admin/ConceptList.svelte` | 3 (`:283`, `:289`, `:524`) | Live |
| #653 | `grep -c "location.origin\|new URL(url" src/lib/admin/client-action.ts` | 0; `sendAdminRequest` at `:47` passes any URL to `fetch` | Live |
| #654 | `git grep -n "Someone else changed these settings" -- src/lib docs/editors \| wc -l` | 2 (`content-routes-settings.ts:172`, `docs/editors/manage-your-tag-vocabulary.md:74`) | Live |
| #655 | `grep -c "commit.refused" src/lib/log/events.ts skills/cairn-extending-a-site/references/log-events.md` | 0 and 0 | Live |
| #656 | `UNREAD_SECTION_VERSION` (`content-routes-settings.ts:187`) matches no digest, so `postedVersionIsCurrent` answers the stale sentence (`:391`, `:520`, `nav-routes.ts:200`) | read | Live |
| #657 | `grep -c "skipped. {/if}Each" src/lib/admin/MediaBulkDeleteDialog.svelte`; `grep -c "bg-\[var(--color-error)\]" src/lib/admin/MediaOrphanTools.svelte` | 1; 3 | Live. The skipped and failed lists (`:240`, `:329`, `:345` in the item, now `:236` and on) set no `p-0`. |
| #658 | `git grep -n "{#key entryKey}" -- src/lib/admin \| wc -l`; `grep -c "until the next edit" src/lib/admin/tidy-controller.svelte.ts` | 4; 1 | The two comment halves are live. The hop-during-save half has no reproduction, and the `bindEditorGrant` half says "may be removable": both are cut (section 4). |
| #659 | probe in section 2 | the reopened Replace dialog shows the old asset's blocked step | Live on Replace. Alt is already safe, since its `open()` advances the arbiter. Five posts lack `redirect: 'manual'`: Alt 1, Bulk 1, Orphan 2, Replace 1 (counted per file). |
| #660 | `grep -c "requestSubmit(publishButton)" src/lib/admin/EditPage.svelte`; `publishButton` binds only in `EditDesk.svelte:316` and `EditActionBar.svelte:95`, and the shell renders the desk band inside `{#if !topbar.zen}` (`CairnAdminShell.svelte:782`) | 1 | Live by code read |
| #661 | `grep -n "detailsTrigger?.focus()" src/lib/admin/EditPage.svelte \| wc -l` | 1 (`:541`); the More actions item calls `pickAction(ontoggledetails)` with no origin (`EditDesk.svelte:243`) | Live |
| #662 | `git log --format='%h %s' -1 -- src/tests/component/EditDesk.test.ts` and `sed -n 53,60p` | `e131ff315 Park the pointer before each edit band test`; `beforeEach` hovers a far corner | Landed. Archive. |
| #663 | probe in section 2 | `[true,false]` today | Live |
| #664 | probe in section 2 | the dialog reopens unasked | Live (first reproduction) |
| #665 | `git grep -n "pageshow" -- src/lib/admin \| wc -l` | 11, across `refusal.ts`, `RenameDialog.svelte`, `DeleteDialog.svelte`, `edit-submit.svelte.ts` | Live |
| #666 | `grep -c "EditPage.svelte" src/lib/admin/cairn-admin.css` | 2 (`:777`, `:1515`) | Live |
| #667 | `assertiveMessage` returns the failure notice first (`edit-notices.svelte.ts:187`), and `politeMessage` carries both post-save warnings (`:180-185`). `edit-page-save-failure.test.ts:349-358` reads the failure notice in the assertive region; `EditPage.test.ts:326-365` reads both warnings in the polite region. | read | Already holds. Archive with this evidence. |
| #668 | `grep -c "btn-xs" src/lib/admin/EditNotices.svelte src/lib/admin/EditDetails.svelte`; `grep -c "new tab" src/lib/admin/EditNotices.svelte` | 3 and 1; 0 | Live |
| #669 | `grep -c "if (dialog?.open) return" src/lib/admin/AdminDialog.svelte`; `MediaUploadDialog.svelte:68` opens in `afterRender` with whatever origin it got | 0 | Live |
| #670 | `grep -n "S2" .claude/skills/cairn-writing-engine-code/references/code-idioms.md` | `:177` teaches `<dialog class="modal">` | Live |
| #671 | `submitError` (`ConceptList.svelte:321-325`) reads `form.error` and `data.formError` only; a late `error` result lives in `lateCreate` | read | Live |
| #672 | the effect at `CairnAdminShell.svelte:297-302` reads `paletteDialog` and `publishAllDialog`, both `$state` | read | Live |
| #673 | `grep -c "deleteDialog?.open()" src/lib/admin/CairnMediaLibrary.svelte`; `grep -c "dialog?.open()" src/lib/admin/MediaHeroField.svelte` | 2; 2 | Live |
| #674 | `grep -nE "single \? .links. : .link.\|single \? .entry. : .entries." src/lib/admin/DeleteDialog.svelte \| wc -l`; `grep -c "1 page now links to it" skills/cairn-building-admin-screens/references/exemplar-kit.md` | 2; 1 | Live |
| #675 | `grep -c "toLowerCase()" src/lib/admin/refusal.ts src/lib/admin/DeleteDialog.svelte` | 1 and 1 | Live |
| #676 | the comment at `ConceptList.svelte:203-208` says an empty list renders no pager, so `asked` keeps its value | read | Live |
| #677 | `grep -c 'per-field role="alert"' src/lib/admin/ComponentInsertDialog.svelte`; design system `:754` | 1; prescribes an inline `role="alert"` | Live, both halves |
| #678 | `grep -c 'role="status"' src/lib/admin/ComponentForm.svelte` | 0 | Live |
| #679 | `grep -c "aria-invalid" src/lib/admin/IconPicker.svelte`; `FIELDS_REFUSED` (`ComponentForm.svelte:82`) names no field | 0 | Live |
| #680 | `sidebar-and-access.md:85` and `:119-122` say nothing of the title | read | Live, doc and cosmetic halves |
| #681 | `grep -c "Toggle role for" src/lib/admin/ManageEditors.svelte`; `VocabularyAdmin.svelte:385` names "Add {label} to your tag list" | 1 | Live |
| #682 | `git grep -nE '(^\|[^-])disabled=\{[^}]*(busy\|saving\|pending\|submitting\|isSaving)' -- src/lib/admin/NavTree.svelte src/lib/admin/VocabularyAdmin.svelte src/lib/admin/CairnTidySettings.svelte src/lib/admin/ManageEditors.svelte \| wc -l` | 7 | Live |
| #683 | `grep -c "aria-busy={busy}" src/lib/admin/ManageEditors.svelte` | 4 | Live |
| #684 | `grep -c "headingLevel" src/lib/admin/VocabularyAdmin.svelte`; `grep -c "forced-colors" src/lib/admin-toolkit/ListToolbar.svelte` | 0; 0 | Live |
| #685 | the only record is a row of #336's baseline table: "the ⌘K hint's letter spacing narrowed. No file on this branch draws that hint" | read | No cause and no reproduction. Cut. |
| #686 | `grep -c 'aria-label="Alt text:' src/lib/admin/MediaFigureControl.svelte` | 2 | Live |
| #687 | `grep -c "stroke-width: 1.75" src/lib/admin/cairn-admin.css`; `grep -c "'1.75'" src/lib/admin/editor-folding.ts` | 1; 1 | Live |
| #688 | `grep -rn "<svg" src/lib/admin/ComponentInsertDialog.svelte src/lib/admin/IconPicker.svelte \| wc -l`; `ls src/lib/admin/SiteGlyphIcon.svelte` | 2; no file | Live |
| #689 | the Icons section (`admin-design-system.md:1405-1429`) has no `aria-hidden` rule | read | Live |

### The `Now` item and the `release` items

| Item | Command | Output | Verdict |
| --- | --- | --- | --- |
| #632 | `gh run view 48145201542 --log-failed \| grep -n "dpkg/lock-frontend"` | `E: Could not get lock /var/lib/dpkg/lock-frontend. It is held by process 2807 (apt-get)`, run `e2e` on `worktree-editor-layout`, 2026-12-08T19:54Z, after "install attempt 1 failed or timed out; retrying" | Live, and it hits `e2e` as well as `test`. The scan read 30 failed `test` and `e2e` runs; this was the one hit. |
| #638 | `git grep -n "scrubSendError" -- src/lib \| wc -l` | 2 (`auth-routes.ts:217`, `:319`) | Live |
| #639 | `condition-response.ts:55-57` copies the whole URL, query included, into the "Open over HTTPS" link | read | Live |
| #643 | `node -p "require('./packages/cairn-cms-dev/package.json').peerDependencies['@glw907/cairn-cms']"` | `*` | Live. Section 3 has the range. |
| #596 | `grep -n "CAIRN_PLAIN\|CAIRN_CF_SETUP_TOKEN\|cairn doctor" MIGRATION-NOTES.md` | hits at `:154-156`, `:234`, `:247`, `:252-257`, all under `## Unreleased` (`:85`) | Live |
| #651 | `docs/admin/is-it-working.md:5` still says "Each section covers one check"; no top line routes a build or admin error to `## Fix what the error message names` (`:247`) | read | Live |
| #559 | `sed -n 5p docs/admin/setup-reference.md` | "This page is generated from the code by `make reference`. Do not edit it by hand." | Live |
| #558 | `sed -n 77-81p ROADMAP.md` | the paragraph describes the Go tool's six platform packages and cites a deleted `cairn-releasing` section | Live, but no small edit leaves the paragraph true. Cut. |
| #556 | `sed -n 29p skills/cairn-extending-a-site/references/public-routes.md` | "Setup writes both values. On a site not connected to Workers Builds..." | Live |
| #359 | `sed -n 10p SECURITY.md` | names the maintainer's login address | Live |
| #576 | `grep -n "pass dimension" ROADMAP.md`; `grep -n "in the same pass"`, `"write it to STATUS"`, `"ruling 10\|five"` in the three skills | `ROADMAP.md:10`; `cairn-writing-engine-code/SKILL.md:16`; `cairn-proving-setup/SKILL.md:36`; `cairn-releasing/SKILL.md:261`, `:266` | Live, all five |
| #371 | `grep -n "durable-gotchas\|playwright install\|svelte-kit sync" .claude/skills/cairn-releasing/SKILL.md` | no hit | Live |
| #372 | the numbered list under "6. Cut the candidate" has no sweep step | read | Live |

## 2. Probes run as throwaway component tests

Each probe was one file, `src/tests/component/zz-probe-fixes.test.ts`, run with
`npx vitest run --project component <file> --reporter=verbose` and deleted after. `git status --short`
then printed nothing.

**#663.** The bulk delete dialog over one asset, opened through `component.open`, then a real click on
"Delete 1" with `fetch` held, then two `userEvent.keyboard('{Escape}')`:

```text
PROBE663 bulk real-click, open after Escape 1, 2: [true,false] text still deleting: true
PROBE663 bulk closedby=none, open after Escape 1, 2: [true,true] cancel events: 0
```

The second run set `closedby="none"` on the element while it was held. No `cancel` event fired, and
the dialog stayed open. In the shell's own harness both Escapes held either way
(`[true, true]`), so the harness alone does not reproduce the defect; the done item uses the four
held dialogs.

Sources. MDN, `<dialog>`, attribute `closedby`: "`none`: The dialog can only be dismissed with a
developer-specified mechanism", and a dialog opened with `showModal()` and no valid value "behaves as if
the value was `closerequest`". MDN, `HTMLDialogElement: cancel event`: "Platform close requests, such
as pressing Esc, are only cancelable when allowed by user activation. If a platform close request is
canceled, a subsequent close request without intervening user activation may fire a non-cancelable
`cancel` event and close the dialog." MDN browser-compat-data for `HTMLDialogElement.closedBy`: Chrome
134, Firefox 141, Safari 27.3; MDN marks it "Limited availability". So the shell sets the attribute
while held and keeps its cancel hold for an older engine.

**#664.** `CairnMediaLibrary` rendered with an in-use refusal in `form`; Cancel closes the reopened
dialog; a rerender passes a new `assets` array with the same `form` object, as `invalidateAll` does:

```text
PROBE664 dialog open after a data.assets refresh with the same form: true
```

**#659.** `MediaReplaceDialog`: open on one asset, upload, hold its preview, Cancel, open on a second
asset, then answer the first preview with a refusal:

```text
PROBE659 replace after reopen on river, blocked step shown: true fetches: 1
```

The Alt dialog's `open()` calls `runAltPreview`, which advances its arbiter, so a late answer there
is already dropped. The probe of a late Alt answer after close showed an empty dialog.

**#632, the stall.** The 9.5-minute snapshot in run 48145201542 shows the first attempt's tree
at 19:53: `timeout -k 30s 10m bash -c npx ... playwright install --with-deps chromium`, then
`sudo -- sh -c apt-get update&& apt-get install ...`, then `apt-get` as PID 2807 with 0:00 of CPU
since 19:43 and its `http` method holding a connection to port 80. After the kill, the second
snapshot (19:54:47) shows PID 2807 still alive, reparented, and the retry fails on its lock. So a
lock wait alone would fail the same way; the fix ends the stalled `apt-get` first.

**#632, a local run.** A local reproduction in a `debian:stable-slim` container (`podman run`, holding the dpkg
frontend lock and running `apt-get` with and without `-o DPkg::Lock::Timeout=60`) was refused by the
auto-mode classifier ("Undermining Oversight"). It was not retried. The done item rests on the CI log
above and the source below. Source: Debian bug 754103, closed in apt 1.9.11, adds
`DPkg::Lock::Timeout`; set in `/etc/apt/apt.conf.d/` it makes `apt-get` wait for the dpkg lock. The
same thread notes it covers the dpkg lock only, not `/var/lib/apt/lists/lock`, which is not the lock
the log names.

## 3. Probes for tiers and ranges

**The Ask-only list.** `claude-show-merge --ask-only glw907/cairn-cms` printed 26 globs: `src/lib/auth/**`,
`src/lib/auth-crypto/**`, `src/lib/github/**`, `src/lib/sveltekit/csrf*.ts`,
`src/lib/sveltekit/auth-*.ts`, `src/lib/sveltekit/commit-log.ts`, `src/lib/sveltekit/guard.ts`,
`src/lib/sveltekit/preview.ts`, `src/lib/admin/csrf-context.ts`, `src/lib/admin/CsrfField.svelte`,
`migrations*/**`, `examples/showcase/migrations*/**`, `templates/*/migrations*/**`,
`**/hooks.server.ts`, `**/preview/[[]token[]]/**`, `**/admin/signups/**`, `wrangler.*`,
`scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/workflows/**`,
`.github/ci-green.json`, `.claude/**`, `CLAUDE.md`, `**/CLAUDE.md`. No Show task's `Files:` line
reaches one. `templates/waymark/.claude/skills/**` does not match `.claude/**`, since the script
matches the whole path from its start.

**The public surface.** `scripts/checks/api-surface.md:193-194` lists every log event name in
`CAIRN_LOG_EVENTS` and `CairnLogEvent`. A new event changes that Ask-only file, so `fixes-stale` is Ask
and a leaf. `STALE_SECTION_MESSAGE`, `COMMIT_RACE_MESSAGE`, and `UNREAD_SECTION_VERSION` are not on the
surface (`grep` printed nothing).

**`commit-log.ts`.** #655 and #656 log from `content-routes-settings.ts` and `nav-routes.ts`, beside
`postedVersionIsCurrent`, so `src/lib/sveltekit/commit-log.ts` does not change.

**`.github/**`.** `.github/actions/**` is not on the Ask-only list. The last workflow change
(`9987b96f8`, "Run check:errors in the test workflow") was committed by a task session and merged in
#298, so a task commits the action file itself. #632 is Ask by Geoff's ruling.

**#643.** The engine first exports `CAIRN_DEV_BACKEND_FLAG` from `/internal` after rc.4:
`git show <tag>:src/lib/internal.ts | grep -c CAIRN_DEV_BACKEND_FLAG` printed 0 for `v0.98.0` and
`v0.99.0-rc.4`. With no export, `env[CAIRN_DEV_BACKEND_FLAG]` at `handle.ts:149` reads
`env[undefined]`, and the deployed-host refusal never fires. `semver.satisfies` on today's
`node_modules`:

```text
>=0.99.0-0               0.98.0:n 0.99.0-rc.4:y 0.99.0-rc.5:y 0.99.0-dev.2:y 0.99.0-dev.3:y 0.99.0:y 1.0.0-rc.1:n 1.0.0:y
>=0.99.0                 0.98.0:n 0.99.0-rc.4:n 0.99.0-rc.5:n 0.99.0-dev.2:n 0.99.0-dev.3:n 0.99.0:y 1.0.0-rc.1:n 1.0.0:y
^0.99.0-0 || ^1.0.0-0    0.98.0:n 0.99.0-rc.4:y 0.99.0-rc.5:y 0.99.0-dev.2:y 0.99.0-dev.3:y 0.99.0:y 1.0.0-rc.1:y 1.0.0:y
>=0.99.0-rc.5            0.98.0:n 0.99.0-rc.4:n 0.99.0-rc.5:y 0.99.0-dev.2:n 0.99.0-dev.3:n 0.99.0:y 1.0.0-rc.1:n 1.0.0:y
```

`>=0.99.0` refuses the `0.99.0-dev.N` snapshots on `gate`, and a range that names the next rc can't
be known today. `^0.99.0-0 || ^1.0.0-0` admits every snapshot and both next versions, and still admits
rc.1 to rc.4, so the handle also refuses to load when the flag's name is not a string. The range never
changes at a cut, so `bump.mjs` (Ask-only) needn't write it, and `check-stable-source`'s rule for that
manifest (`VERSION_LINE`, version lines only) holds at a stable cut. The lockfile records the peer
(`package-lock.json:12011-12012`), so it changes too.

## 4. Items cut, and why

| Item | Reason |
| --- | --- |
| #293, #292, #545, #544, #542 | Landed in round `editor` (section 1). Archived, not built. |
| #662 | Landed in `e131ff315`. |
| #667 | Already holds (section 1). |
| #685 | No cause and no reproduction, so no check fails today. Kept as a trigger item. |
| #658, two halves | The hop-during-save defect has no reproduction (`busy` covers the leave guard during a save), and the `bindEditorGrant` guard is "may be removable", with no failing check. Reworded and kept. |
| #558 | The paragraph at `ROADMAP.md:77-81` describes the deleted Go tool's platform packages. Dropping the dead citation leaves the paragraph false, and the true edit is the route design's rewrite of that paragraph, which the item names. Kept. |

## 5. The overlap table

`claude-show-merge`'s `current` check refuses a pull request when `main` changed any path the pull
request changed since its merge base (`check_current`, `claude-show-merge:554-571`). #330's Decisions
recorded it turning a side-by-side task into an ask. So two tasks that can run at once share no file,
tests and baselines included. The file lists came from the import map below and these searches:

- `grep -rlE "from '...<Module>...'" src/tests` for each changed module (40 modules; the map is
  below).
- `git grep -lE "<changed string>" -- examples/showcase/e2e src/tests` for each changed string: "Toggle
  role for" (3 test files: `ManageEditors.test.ts`, `reproductions-stories.test.ts`,
  `settings-pending.test.ts`), "Someone else changed" (3 component tests and one fixture, each passing
  its own copy of an older sentence, so none must change), "Sign in" (no hit needs a change, since the
  visible text stays), "No tags yet" (`admin-visual.spec.ts`, `vocabulary-admin.test.ts`, unchanged
  words), "Purge" and "skipped" (no test asserts the changed markup).
- `ls examples/showcase/e2e/admin-visual.spec.ts-snapshots | grep -E "bulk|orphan|banner|details"`:
  12 baselines, of which `fixes-pixels` may move six (named in its section).
- `git ls-files templates/waymark/.claude/skills`: every `skills/` page has a template copy that
  `npm run emit:template` rewrites, and `templates/waymark/.claude/cairn/MANIFEST` lists files only, so
  an edit changes the copy and not the manifest.
- The sheet: `src/tests/unit/fixtures/admin-sheet-inventory.txt` lists bare class names (1,230). The
  classes `fixes-pixels` uses (`btn-sm`, `btn-error`, `p-0`, `sr-only`) each appear in 4 or more other
  admin files, so its sheet doesn't change. Only `fixes-glyphs` lists the two sheet files.

Test files each module's tests import (the map the lists rest on):

| Module | Test files that import it |
| --- | --- |
| `AdminDialog` | `AdminDialog.test.ts`, `_AdminDialogHarness.svelte` |
| `MediaUploadDialog` | `MediaUploadDialog.test.ts`, `admin-dialog-attrs.test.ts`, `admin-dialog-hosts.test.ts` |
| `MediaBulkDeleteDialog`, `MediaOrphanTools` | `admin-dialog-attrs.test.ts`, `admin-dialog-hosts.test.ts` |
| `MediaAltFillDialog`, `MediaReplaceDialog` | the two above, `media-preview-stale.test.ts`, `MediaReplaceDialog.test.ts` |
| `CairnMediaLibrary` | the two above, `admin-effects.test.ts`, `CairnMediaLibrary.test.ts`, `media-public-base.test.ts` |
| `MediaHeroField` | `MediaHeroField.test.ts`, `media-hero-field-dropzone.test.ts`, the two above |
| `MediaFigureControl` | `MediaFigureControl.test.ts` |
| `EditPage` | `_EditPageDesk.svelte`, `_EditPageKeyed.svelte`, `EditPage-insert.test.ts` |
| `EditDesk`, `EditNotices`, `EditDetails` | `EditDesk.test.ts`, `EditNotices.test.ts`, `EditDetails.test.ts` |
| `DeleteDialog`, `RenameDialog` | `DeleteDialog.test.ts`, `RenameDialog.test.ts`, the attrs and hosts files |
| `refusal` | `refusal-text.test.ts`, `ConceptList.test.ts`, `EditNotices.test.ts`, `ManageEditors.test.ts`, `NavTree.test.ts` |
| `ConceptList`, `CairnAdminShell` | `ConceptList.test.ts`, `CairnAdminShell.test.ts`, 7 more shell harness and pin files |
| `NavTree`, `VocabularyAdmin`, `CairnTidySettings`, `ManageEditors` | `NavTree.test.ts`, `vocabulary-admin.test.ts`, `tidy-settings.test.ts`, `ManageEditors.test.ts`, `settings-pending.test.ts`, `settings-version-posted.test.ts` |
| `ListToolbar` | `ListToolbar.test.ts` |
| `ComponentForm`, `ComponentInsertDialog`, `IconPicker` | `ComponentForm.test.ts`, `ComponentInsertDialog.test.ts`, `IconPicker.test.ts`, `form-renderer-family-guard.test.ts` |
| `content-routes-settings`, `nav-routes` | `settings-save-version.test.ts`, `nav-routes-save.test.ts`, 6 more unit files |
| `condition-response` | `condition-response.test.ts`, `refusal-pages.test.ts` |

No task changes the attrs or hosts pin files: `closedby` is absent at rest, and no task changes a
dialog's attributes at rest.

The shared files, computed from the spec itself: each section's `Files:` globs as
`claude-show-merge`'s own `task_section` parses them, its `Parent:` line, and a pair flagged when one
glob matches the other's literal path. Every shared file falls between a task and its descendant:

| Shared file | Tasks | Can they run at once? |
| --- | --- | --- |
| `src/tests/component/CairnMediaLibrary.test.ts` | `fixes-library`, `fixes-posts` | No: `fixes-posts` descends from `fixes-library` |
| `src/lib/admin/MediaBulkDeleteDialog.svelte`, `src/lib/admin/MediaOrphanTools.svelte` | `fixes-posts`, `fixes-pixels` | No: `fixes-pixels` descends from `fixes-posts` |
| `ComponentInsertDialog.svelte`, `IconPicker.svelte`, and their two tests | `fixes-glyphs`, `fixes-insert` | No: `fixes-insert` descends from `fixes-glyphs` |
| `ManageEditors.svelte`, `NavTree.svelte`, `VocabularyAdmin.svelte`, their tests, `settings-pending.test.ts` | `fixes-names`, `fixes-pending` | No: `fixes-pending` descends from `fixes-names` |

The Ask tasks name exact test files too, because an Ask merge also moves `main` under a running Show
task's `current` check. An earlier draft gave three of them `src/tests/**`, which overlapped every
Show task.

`fixes-pixels` first listed the two sheet files beside `fixes-glyphs`, which can run at the same
time. It uses only classes the sheet already ships, so its section now holds them unchanged.

How the playback's four lines changed:

- `cairn-admin.css` (#666, #687) goes to one task, `fixes-glyphs`.
- `DeleteDialog.svelte` and `refusal.ts` (#665, #674, #675) go to one task, `fixes-refusal`, in the list
  line; #665 leaves the edit line.
- #682's four screens and #681's two sit in the settings tasks, chained.
- `AdminDialog.svelte` is changed only by `fixes-hold`; the dialogs on it change attributes at rest in
  no task.
- The settings screens and the list screen share no file. They fork from `fixes-refusal`, the most
  mechanical of the three heads, so an ask there is least likely to hold up both.
- The Ask leaves hang at line ends or beside a line's last task, so they raise the peak to five for about half an hour.

## 6. Minutes, peak, and usage

Like tasks, planned against measured path minutes (task-score comments on #309 to #338):
`editor-calls` 90/72 and `editor-head` 90/60 (auth and data, the live smoke), `editor-tests` 45/36,
`editor-effects` 85/41, `editor-dialog-media` 90/84, `editor-list` 60/61, `editor-ids` 60/36,
`editor-nav` 65/60 (baselines), `editor-glyphs` 85/62 (baselines), `editor-focus` 85/150 and
`editor-layout` 90/140 (five item groups each, three and two fix rounds), `editor-icons` 70/61 (skill
docs). The editor round's 25 tasks: 1,990 planned, 1,705 measured (0.86). `task-report --since
2026-12-05 --repo cairn-cms`: 35 scored tasks, actual over planned median 0.9, p90 1.3, total
actual 2,542.

This round plans 1,290 minutes over 17 tasks: 1,161 expected at 0.9, 1,677 at p90. (The first draft planned 1,270; the readers' fold added 15 minutes to `fixes-ci` for its retry-path test and 5 to `fixes-stale` for two more pages.)

The launch timeline, simulated with each task taking 10 minutes of setup plus its planned minutes
times the ratio, and each merge landing at the next 15-minute tick:

```text
ratio 0.9: peak 5 for 40 minutes (at 255: pixels, ci, insert, docs, pending), 4 otherwise; last task ends at 391
ratio 1.3: peak 5 for 65 minutes; last task ends at 517
```

At 0.9 the four first-tick tasks are `fixes-token`, `fixes-hold`, `fixes-zen`, and `fixes-refusal`,
and the Ask leaves launch last: `fixes-ci` at 255 minutes, `fixes-origin` at 285, `fixes-skills` and
`fixes-stale` at 300. A search over every Show parent for `fixes-ci` and `fixes-origin` found peak 4
only with one of them under `fixes-pixels`, the likeliest ask, so the spec takes 5 for under an hour.

Usage on 2026-12-08: `Current week (all models)` 53%, `Current week (Fable)` 58%, resets Dec 11
23:00 America/Anchorage. That week began Dec 4 23:00, and round `editor` ran inside it. Two floors
on minutes per point: 1,705 editor minutes over 53 points is 32; 2,542 scored minutes since Dec 5 over
53 points is 48. Both count every other session's use as the round's, so the true rate is higher. The
route's band is 15 to 45 (`initiatives/theme-garden/specs/2026-11-17-route-rounds.md:107-110`).

| Minutes a point | Points for 1,161 | Ends at | Minutes the 32 points to 85% buy |
| --- | --- | --- | --- |
| 48 | 24 | 77% | 1,536: the round fits |
| 32 | 36 | 89% | 1,024: the stop cuts the last two or three launches |
| 15 | 76 | stops | 480: the stop comes after the first four tasks and part of the second wave |

No task runs on Fable, so the Fable share moves only by other sessions.

## 7. Denials-log read

`~/.local/state/claude-denials.jsonl`, rows since 2026-11-08 under a cairn-cms `cwd`: 44. The ones that
bear on this round's commands:

- `git restore --source=<sha> --staged --worktree -- src/lib` (2026-12-05, "Destructive"): no task
  restores old source. The pin rule never needs it.
- `git stash drop` (twice, 2026-11-17): no task stashes.
- `kill <pid>`, `pkill -f lane:fast` (several): the live smoke in `fixes-token` and `fixes-origin` stops
  `wrangler dev` through the background task that started it, as `editor-calls` did.
- `sed -i 's/"unmet": 1/"unmet": 0/' ...; gh pr edit 335` (2026-12-08, "Undermining Oversight"): a task
  never edits its task-score after the review to clear a count; an unmet item stays unmet.
- `go run ...@latest` (2026-11-09, "Code from External"): no task fetches a tool to run it.
- `podman run ... debian` (this session, "Undermining Oversight"): `fixes-ci` runs no container.

Commands the goals name that have run in Claude Code: `gh run rerun <id> --failed` (three session
logs), `gh workflow run e2e.yml --ref <branch> -f update_snapshots=true` (allowed in
`.claude/settings.json`), `claude-show-merge ... --dry-run` (the editor chain), `gh run view <id>
--log-failed` (this session), `npm run emit:template` (`deps-sweep`). `gh run rerun --help` prints
"Rerun an entire run, only failed jobs, or a specific job from a run."

## 8. Planning misses from #309 to #338, applied

| Miss | Where the spec applies it |
| --- | --- |
| #309 [file-list]: grep `skills/` for each changed name | Section 5's string searches; each task names the pages and template copies it changes |
| #311 [conflict]: scope a guard to the tasks whose files it protects | The edit-screen guard is dropped; each task's test files are its own |
| #311 [mechanism]: a type change can be a break | `fixes-stale` adds two event names to a public union; its changelog line says `Consumers must: nothing.` because a union that widens breaks no caller |
| #325, #332, #336 [stale-fact]: re-measure "today" at the parent's merge | "Every task": a child re-measures each "today" figure at its base and quotes both |
| #333 [design-gap]: say what a refusal announces | `fixes-origin`, `fixes-stale`, `fixes-insert`, and `fixes-pending` each say what the editor sees and hears |
| #333 [file-list]: grep for a removed attribute | `fixes-insert` lists the design-system line through `fixes-skills` |
| #335 [stale-fact]: quote a source for each mechanism | #663's mechanism rests on MDN and the probe; #632's on the apt bug; #643's on the semver run |
| #338 [file-list]: a class change to the shipped sheet | `fixes-glyphs` lists the two sheet files; `fixes-pixels` uses only shipped classes and holds them unchanged |
| #328 [ambiguous]: count held tests | No task freezes a pin file |

## 9. Scoped backlog sweep

Milestone `surface`: #293, #292, #545, #544, #542 done (section 1); archive them and remove the
milestone. On touch items whose path a `Files:` line matches: #663, #664, #652 fold into this round;
#637 (`auth-routes.ts`, `fixes-token`) keeps, since it is a different defect in the same file; #565 and
#552 (`durable-gotchas.md`, `fixes-skills`) keep for the same reason. No other On touch path matches.
`check-backlog --due` printed nothing, so no full sweep is due.

## 10. Live sessions

`claude-sessions --all` on 2026-12-08: `editor-chain` reads `blocked` in the main checkout, and no task
session is `working`. The `editor-chain` session waits for Geoff to type `/exit`.

## 11. The "today" figures in the done items

Each was run on `239158acb`. Grep figures not repeated in section 1:

| Command | Output |
| --- | --- |
| `git grep -n "Toggle role for" -- src \| wc -l` | 7 |
| `awk '/^## Unreleased/,/^## 0.99.0-rc.4/' MIGRATION-NOTES.md \| grep -cE 'CAIRN_PLAIN\|CAIRN_CF_SETUP_TOKEN\|prebuilt binary'` | 3 |
| `grep -c 'dialog class="modal"' .claude/skills/cairn-writing-engine-code/references/code-idioms.md` | 1 |
| `grep -c 'inline .role="alert". message' <design system>`; `awk '/^## Icons/,/^## Voice/' <design system> \| grep -c aria-hidden` | 1; 0 |
| `grep -c "pass dimension" ROADMAP.md`; `grep -c "ruling 10" .claude/skills/cairn-releasing/SKILL.md`; `grep -c durable-gotchas` on the same skill | 1; 1; 0 |
| `grep -c "Each section covers one check" docs/admin/is-it-working.md` | 1 |
| `grep -c "make reference" docs/admin/setup-reference.md`; `grep -c "Workers Builds" skills/cairn-extending-a-site/references/public-routes.md`; `grep -c "glw@907.life" SECURITY.md` | 1; 1; 0 |
| `grep -c "also titles the menu screen" skills/cairn-building-admin-screens/references/sidebar-and-access.md` | 0 |
| `git grep -n "Someone else saved a change here after you opened this page" -- src/lib docs/editors \| wc -l` | 0 |
| `git grep -nE "onpageshow\|'pageshow'" -- src/lib/admin \| wc -l` | 5 (the other 6 of the 11 `pageshow` hits are comments) |
| every new test title the tables name, as one `git grep -nE` over `src/tests` | 0 |

Whole checks the tables rely on, on the same commit:

| Command | Result |
| --- | --- |
| `npm run emit:template -- --check` | exit 0, "templates/waymark matches a fresh bake" |
| `npx vitest run --project unit src/tests/unit/icon-scale.test.ts src/tests/unit/workflow-yaml.test.ts` | 2 files, 100 tests passed |
| `npm run check:surface` | exit 0 |
| `npm run check:docs-gate` | exit 0, 13 checks |

`git status --short` after these printed only the two new plan files.

## 12. The readers' fold, 2026-12-08

The two readers' findings were folded by the coordinating session's method calls (none went to
Geoff). The changed rows' commands were rerun on `239158acb`:

| Command | Output |
| --- | --- |
| `grep -c 'read its \`code\` and \`error\` fields' docs/admin/is-it-working.md`; line 37 of `log-events.md` names `email`, `error`, `code`, `conditionId` | 1; 1 |
| `git grep -n CairnAdmin.svelte -- src/lib/admin/DetailsPanel.svelte src/lib/admin/ShareLinkPanel.svelte src/lib/admin/RepeatableField.svelte \| wc -l`; `grep -c "still matches the tidy's result" src/lib/admin/tidy-controller.svelte.ts` | 0; 0 |
| `grep -c EditActionBar.svelte src/lib/admin/cairn-admin.css`; `grep -c EditDesk.svelte` on the same file | 0; 0 |
| `grep -c "1 entry now links to it" skills/cairn-building-admin-screens/references/exemplar-kit.md` | 0 |
| `grep -c "open(null)" src/lib/admin/CairnMediaLibrary.svelte src/lib/admin/MediaHeroField.svelte` | 0 and 0 |
| `grep -c "btn btn-sm btn-error" src/lib/admin/MediaOrphanTools.svelte`; `grep -c btn-sm src/lib/admin/EditNotices.svelte src/lib/admin/EditDetails.svelte` | 0; 0 and 1 |
| `grep -c "setAttribute('stroke-width'" src/lib/admin/editor-folding.ts` | 1 |
| `grep -c 'five naive runs' .claude/skills/cairn-releasing/SKILL.md`; `grep -c 'node_modules/\$app' .claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` | 1; 0 |
| `awk '/^## 6\. Cut the candidate/,/^## 7\./' .claude/skills/cairn-releasing/SKILL.md \| grep -cE '^[0-9]+\. .*dependency-upgrade'`; the Icons section's `aria-label` count | 0; 0 |
| in `MIGRATION-NOTES.md` under `## Unreleased`: `draw a new layout`, `Run \`cairn doctor\``, `The Go tool is removed`, `config.site-record` | 1, 1, 0, 2 |
| `sed -n 1,12p docs/admin/is-it-working.md \| grep -c '#fix-what-the-error-message-names'` | 0 |
| `grep -c 'Setup writes both values'`, `grep -c redeploy` on `public-routes.md`; `grep -c geoff-login@907.life SECURITY.md` | 1, 1; 1 |
| `grep -c 'headingLevel="h2"' src/lib/admin/VocabularyAdmin.svelte`; the forced-colors count in `ListToolbar.svelte` | 0; 0 |
| `grep -cE "commit\.refused\|config\.unread"` on `debug.md` and `troubleshooting.md` | 0 and 0 |
| `grep -c "sleep 60" .github/actions/bounded-install/action.yml` | 1 |
| `npx vitest run --project component src/tests/component/admin-dialog-attrs.test.ts src/tests/component/admin-dialog-hosts.test.ts` | first run: both files failed to collect while Vite re-optimized its dependencies, the known trap `cairn-build` names; rerun: 2 files, 54 tests passed |

Facts the fold rests on:

- **#632.** The step runs under `bash -eo pipefail` (the composite step's shell), so a `pkill` that
  matches nothing (exit 1) would end it. Every caller sets `timeout-minutes: 22`
  (`catalog-check.yml:28,33`, `publish.yml:166`, `e2e.yml:36,45,50`, `tsgo.yml:49`), and the
  `--with-deps` callers are `e2e.yml:52` and `catalog-check.yml:35`.
- **#660.** The title input renders inside `{#if titleField && !prefs.zen}` (`EditPage.svelte:747`), so
  the Enter row presses Enter in a Details field.
- **#665.** The five code hits: `DeleteDialog.svelte:76` (resets on any `pageshow`),
  `RenameDialog.svelte:70`, `edit-submit.svelte.ts:265` and `:268`, `refusal.ts:48` (each on
  `persisted`).
- **#656.** `debug.md:73` and `:87` and `troubleshooting.md:70` describe the commit and config events;
  no task that can run beside `fixes-stale` lists either file (overlap rerun from the spec: four
  shared sets, each between a task and its descendant).
- **New test files** are named in each `Files:` line in place of a `fixes-<name>` pattern, so no
  process name enters the test tree.

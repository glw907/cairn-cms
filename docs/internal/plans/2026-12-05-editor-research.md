# Round `editor`: the evidence behind the spec

Read on 2026-12-05 in the main checkout at `d1b582498`. `origin/main` is `a3abdc8bf`, and
`git diff --stat d1b582498 origin/main` lists only `BACKLOG.md`, `BACKLOG-ARCHIVE.md`, and
`docs/STATUS.md` (the errors round's close), so every figure below holds there. Every command ran
once in Claude Code's shell, where `grep` is ugrep. PAGE below means
`src/lib/admin/EditPage.svelte`.

## Sources

- The route: `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Round 6:
  `editor`", its six acceptance items, "The editor split follows routing", and rule 4 under
  "What every pass holds".
- The structure design the route keeps (`2026-11-17-structure-round-design.md`): the rows and
  acceptance items of `guarded-4` and `editor-1` to `editor-3`, which the route renames
  `editor-1` to `editor-4`, and its read of the file in
  `research/2026-11-17-structure-round/editpage.md` and `admin-lib.md`.
- The audit: `docs/internal/record/2026-11-29-cleanup-ledger.jsonl` (24 rows tagged `editor`),
  `2026-11-29-cleanup-target-check.md`, and ruling `cleanup-audit-rulings` (accepted 2026-11-30).
- Geoff's rulings of 2026-12-05, as the spec's "Intent" and "Settled decisions" quote them.
- The model: `2026-12-04-errors-spec.md`, its research file, and pull requests 297 to 308.
- Accepted records 0001 and 0003 in `docs/decisions/`, read; 0002, the layer order, through
  `scripts/checks/layers.json`; and the milestone list in `BACKLOG.md`.

## What changed since 17 November

| Route figure | Today | Command |
| --- | --- | --- |
| `EditPage.svelte` 2,924 lines | 2,909 | `wc -l src/lib/admin/EditPage.svelte` |
| 242 tests pass | 242 | `npx vitest run --project component src/tests/component/EditPage.test.ts` printed `Tests  242 passed (242)` in 26 seconds; the file holds 228 `it(` lines |
| 8 files build the header | 8 | `grep -rl "X-Cairn-CSRF" src/lib/admin --include=*.ts --include=*.svelte \| grep -v '\.test\.'` |
| 0 uses of `postAdminAction`, `useMediaUrl` | 0, 0 | `grep -rn "postAdminAction" src/lib \| wc -l`; `grep -rl "useMediaUrl" src/lib/admin \| wc -l` |
| 18 files with `<dialog` | 18 files, 23 elements | `grep -rl '<dialog' src/lib/admin --include=*.svelte \| wc -l`; `grep -rnE '^\s*<dialog' …` prints 24 lines, one a comment in `RenameDialog.svelte:7` |
| 12 files read the CSRF context | 12 | `grep -rlE 'csrf-context\|CSRF_CONTEXT_KEY' src/lib --include=*.ts --include=*.svelte \| grep -v '\.test\.' \| wc -l` |
| 2 `fetch` calls outside the worker | 2 | `git grep -nE '\bfetch\(' -- src/lib/admin ':!*.test.ts' ':!src/lib/admin/spellcheck-worker.ts'`. The structure design's own grep prints 3 today, because it counts a doc comment at `refusal.ts:5` |
| 50 state declarations, 14 effects | 50, 13 | the reset-coverage test's pattern; `grep -cE '^\s*\$effect(\.pre)?\('` |

Round `surface` removed the `previewMint` prop and the built-in dialog triggers, so the file
lost 15 lines. `media-base-context.ts` moved to `src/lib/admin-toolkit`. Round `errors` added
`media-upload-outcome.ts`, which reads an upload response once for the four upload components.

## The admin's calls to the server

The header is built in eight files: `client-ingest.ts:221`, `tidy-controller.svelte.ts:158`,
`ShareLinkPanel.svelte:54`, `MediaBulkDeleteDialog.svelte:150`, `MediaOrphanTools.svelte:144`
and `:210`, `MediaAltFillDialog.svelte:106`, `MediaReplaceDialog.svelte:234`, and PAGE `:587`.
Each of the last seven passes `headers: { 'X-Cairn-CSRF': csrf?.() ?? '' }` to `postFormAction`
(`client-action.ts:29`). The upload path differs: `buildUploadRequest` writes the header from
`opts.csrf` and `sendUpload` (`client-ingest.ts:360`) holds the second `fetch`, because an
upload needs the raw `Response`.

What each call site sends today, which `editor-calls` holds line for line:

| Call site | Method | `Content-Type` | `redirect: 'manual'` |
| --- | --- | --- | --- |
| PAGE `:582` dictionary | POST | `text/plain` | yes |
| `tidy-controller.svelte.ts:153` | POST | `text/plain` | yes |
| `ShareLinkPanel.svelte:51` | POST | `text/plain` | yes |
| `MediaAltFillDialog.svelte:104` | POST | `text/plain` | no |
| `MediaReplaceDialog.svelte:232` | POST | `text/plain` | no |
| `MediaBulkDeleteDialog.svelte:148` | POST | none, a `FormData` body | no |
| `MediaOrphanTools.svelte:142`, `:208` | POST | none, a `FormData` body | no |
| `client-ingest.ts` `buildUploadRequest`, sent by `sendUpload` from four components | POST | `text/plain` | yes |

`git grep -c "method: 'POST'" -- src/lib/admin` prints 9 lines in 8 files,
`git grep -c "redirect: 'manual'," -- src/lib/admin` 4 in 4, and
`git grep -c "'Content-Type': 'text/plain'" -- src/lib/admin` 6 in 6. Every caller gets its
token today from a top-level `const csrf = getContext(...)`, so the item that holds
`useCsrfToken()` to a top-level statement matches the code as it is.

The context is read with `getContext(CSRF_CONTEXT_KEY)` in nine components and set in two
(`CairnAdminShell.svelte:80`, `ReproContext.svelte:245`). `getContext` runs only during a
component's init, so `postAdminAction` can't read the token when it is called. The plainest
shape that fits: `useCsrfToken()` returns the getter at init, and the two request functions
take it as an argument. The structure design's two items for `guarded-4` then hold: five files
name the context, and one `fetch` is left.

No file under `src/lib/sveltekit` needs to change. `csrf.ts:148` reads the header by its
lower-case name, a string literal on each side, and the client's name for it doesn't change.
The task stays `auth-data` by Geoff's ruling.

The media base is read in five files, and under `src/lib` only `ReproContext.svelte:244` sets
it, so a reader falls back to `DEFAULT_MEDIA_BASE` unless a test injects one. Four files build an address by hand
with `publicPath(`: `CairnMediaLibrary.svelte:596`, `MediaHeroField.svelte:139`, `:243`, and
`:342`, `editor-media.ts:94`, and `admin-toolkit/MediaPicker.svelte:250`. PAGE passes the base
to `manifestMediaResolver` (`:1442`), which builds no address itself. `MediaPicker` sits in
`admin-toolkit`, below `admin` in `scripts/checks/layers.json`, so `useMediaUrl()` must sit
there too. `src/tests/component/media-public-base.test.ts` injects a base and reads the
addresses each reader renders, which pins the behavior.

`.claude/skills/cairn-build/references/admin-smoke-test.md:202` quotes the old header line and
`:235` names `postFormAction`.

## The keyed mount

`CairnAdmin.svelte:88` mounts `EditPage` with no `{#key}`, though it keys `ConceptList` (`:83`)
and `NavTree`. PAGE wraps its template in `{#key entryKey}` (`:1871` to `:2845`) and resets 20
fields in an `$effect.pre` (`:1209` to `:1261`), with an exempt list of 30 names (`:1283` to
`:1288`). `tidy-controller.svelte.ts:66-92` and `figure-editor.svelte.ts:55-70` carry the same
reset. `src/tests/unit/edit-page-state-reset-coverage.test.ts` parses all three files in 10 cases.
`git grep -nE "RESET_BLOCK_START|RESET_EXEMPT|seededKey|getEntryKey" -- src/lib | wc -l`
prints 33.

A keyed mount rebuilds the component, so every field starts fresh and the three resets go. The
exempt names reset too: the element references are rebound, `device` and the preferences read
`localStorage` again, and `narrow` reads its media query again. The leave guard is safe, since
`beforeNavigate` (`:401`) fires on the outgoing instance. One behavior needs a replacement: the
tidy reset aborts a request in flight, so the controller must abort on destroy.

The tests that hop between entries call `screen.rerender` with a new id on a bare `EditPage`:
`EditPage.test.ts:2518`, `:2541`, `:2616`, `:2671`, `:2725`, `:2770`, `:2805`, and `:3661`, and
`edit-page-preview-share.test.ts:230` and `:241`. They move to a harness that keys the mount.
That contradicts the route's item 2 ("`git diff --stat … EditPage.test.ts` prints nothing") for
one task, so keying is its own task, ahead of the state moves, and the state and markup tasks
hold the item.

## The state modules

The script runs from line 32 to 1599, the markup from 1600 to 2846, and the style to 2909.
Clusters follow the structure design's letters, with today's lines. The names are the ones each
task's "moved" grep forbids in PAGE afterwards.

| Module | Names (first line today) | Lines that move |
| --- | --- | --- |
| `edit-dictionary.ts` | `pendingAdditions` 565, `commitPendingDictionary` 579, with `DICTIONARY_COMMIT_TIMEOUT_MS` 570 | 37 |
| `edit-preview.svelte.ts` | `mode` 528, `previewHtml`, `previewFailed`, `device` 537, `setDevice`, `activeDevice` 678, `previewDoc`, `resolveLink` 1425, `resolveMediaTargets`, `resolveMedia`, `resolveFragment`, `setMode` 1476, `previewArbiter` 1541, and the effects at 538 and 1542 | 113 |
| `edit-block.svelte.ts` | `caretComponent` 890, `editableDef` 914, `editable`, `editReason`, `editableArbiter` 939 and its effect 940, `editBlockReason`, `editBlockUnavailable`, `editBlock` 999 | 100 |
| `edit-notices.svelte.ts` | `fragmentIncludeCount` 875, `fragmentBlastRadiusLine`, `brokenLinks` 1106, `removedLinks`, `visibleBrokenLinks`, `removeBrokenLink`, `needsAlt`, `imageFields`, `heroRows`, `needsAltCount`, `renderNotices`, `deleteRefusedLinks`, `deleteRefusedByInclusion`, `formError` 1197, `redirectFlagList` 1295, `draftWarning`, `referenceWarning`, `referenceBody`, `referenceNotice`, `draftBody`, `flash`, `politeMessage`, `assertiveMessage`, `assertiveNonce`, `assertiveNonceMark`, `assertiveAnnouncement` 1384 | 205 |
| `edit-submit.svelte.ts` | `saving` 168, `publishing`, `failedInPlace`, `failureNotice`, `signInHref`, `resolveRedirect`, `onEditSubmit`, `onPublishClick`, `busy`, `leaving`, `discarding` 276, `bodyBaseline` 283, `bodyDirty`, `fieldsDirty`, `dirty`, `saveState`, `publishActionable`, `saveFormAction`, `publishFormAction`, `publishGuardReason`, `publishGuardName`, `onFormInput`, `markFieldsDirty`, `onFormInvalid` 340, `pointAtRefusedField` 364, with `beforeNavigate` 401 and half the effect at 416 | 268 |

The first three rows hold 23 names, the notices row 26, and the submit row 25; each "moved"
grep prints that count today. PAGE holds 50 `$state` declarations
(`grep -cE '=\s*\$state(\.raw)?[(<]'`) and 13 effects.

With the reset (94 lines, 1200 to 1293) and the three forwarders (10 lines), 827 lines leave
the script, and about 70 come back as the five factory calls. The line count each task must
reach, with its room:

| After | Leaves | Expected | Target in the goal |
| --- | --- | --- | --- |
| `editor-key` | the reset and the inner key, 96 | 2,813 | 2,850 or less |
| `editor-state-view` | 250 moved and 20 deleted, 40 back | 2,583 | 2,630 or less |
| `editor-state-notices` | 205 moved, 18 back | 2,396 | 2,450 or less |
| `editor-state-submit` | 268 moved, 15 back | 2,143 | under 2,200 |
| `editor-markup-chrome` | 448 moved, 65 back | 1,760 | 1,850 or less |
| `editor-markup-body` | 413 moved, 65 back | 1,412 | under 1,600 |

The reserve the spec names, `formatForKeydown` (1518) and the word count (1390 to 1412), is 46
more lines for the 2,200 target. `$state` declarations fall to 43, 41, and 33 over the three
state tasks, as 7, 2, and 8 move.

What stays, and why: `body` has four writers; a module can't hold a `bind:this` reference; the
keyboard effect reads every cluster; `setZen` (602) and the submit path (211) read `.cm-`
classes, and `scripts/checks/cm-internals-allowlist.json` names PAGE as the one admin component
that may; and `editor` loses reactivity when passed by value.

## The child components

| Child | Region (lines today) | Lines |
| --- | --- | --- |
| `EditDesk.svelte` | the `desk` snippet, 1601 to 1846 | 246 |
| `EditFooter.svelte` | the card footer, 2345 to 2462 | 118 |
| `EditActionBar.svelte` | the bottom bar 2563 to 2617 and the zen chip 2619 to 2647 | 84 |
| `EditNotices.svelte` | the live regions and banners 1872 to 1981, the status region and warnings 2002 to 2024 | 133 |
| `EditDetails.svelte` | the details slide-over, 2466 to 2561 | 96 |
| `EditInsertControls.svelte` | the toolbar snippets, 2096 to 2261, with the `more*` snippets 1983 to 2000 | 184 |

Each child's goal greps a string whose every hit in PAGE today lies in that child's region,
placed by `grep -n`: `text="More actions"` (`:1714`) for the desk, `{issueLabel}` (`:2380`) for
the footer, `cairn-zen-chip` (`:2627` and six style lines from `:2884`) for the action bar,
`aria-live="assertive"` (`:1873`) for the notices, `<ShareLinkPanel` (`:2535`) for the details,
and `moreToggle` (ten lines, `:1984` to `:2256`) for the insert controls. `aria-live=` has four
hits: `:1658` in the desk, `:2631` in the chip, and `:1872` and `:1873` in the notices, so it
reads 2 after the first markup task and 0 after the second. Four strings were tried and
dropped for a stray hit: `Publishing…` (a comment at `:304`), `{wordLabel}` (`:2259`, in the
insert controls), `cairn-feedback` (`:2856`, in the style block), and `<DetailsPanel` (`:828`,
a type).

861 lines move and about 130 come back as six call sites, a net 730. The table in "The state
modules" carries the count each task should reach. The scoped rules `.menu-divider` and `.cairn-zen-chip` (style block,
2847 to 2909) style elements that move, and a Svelte scoped rule doesn't cross a component, so
each moves with its element. "Baselines" says which states of this screen a baseline holds.

## The dialogs

Every element is `<dialog class="modal">`. 19 files name `showModal(`, one of them only in a
comment (`figure-editor.svelte.ts:35`), and 9 name `refocusDialogOrigin` or
`resolveDialogOrigin`. This table is what each dialog's pin in `admin-dialog-attrs.test.ts`
asserts. "Holds" means its `oncancel` handler calls `preventDefault` while a request runs.

| Task | File and line | Label | Role, `aria-modal` | `aria-describedby` | `data-testid` | Box classes after `modal-box` | Backdrop | Cancel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| shell | `ShortcutsDialog.svelte:25` | `cairn-shortcuts-title` | none | none | none | none | yes | default |
| shell | `MarkdownHelpDialog.svelte:23` | `cairn-markdown-help-title` | none | none | none | none | yes | default |
| shell | `WebLinkDialog.svelte:46` | `cairn-web-link-dialog-title` | none | none | none | none | yes | default |
| shell | `RenameDialog.svelte:71` | `cairn-rename-dialog-title` | none | none | none | none | yes | default |
| shell | `EntryPicker.svelte:108` | `{titleId}` | none | none | none | none | yes | default |
| shell | `DeleteDialog.svelte:82` | `cairn-delete-dialog-title` | `alertdialog`, `true` | `cairn-delete-dialog-desc` | none | none | no | default |
| edit | PAGE `:2688` figure | `cairn-figure-dialog-title` | none | none | none | `max-w-sm` | yes | default |
| edit | PAGE `:2753` tidy working | `cairn-tidy-working-title` | none | none | `tidy-working` | `flex flex-col items-center gap-3 text-center` | no | default, and close cancels the request |
| edit | PAGE `:2773` tidy no-op | `cairn-tidy-noop-title` | none | none | `tidy-noop` | the same | no | default |
| edit | PAGE `:2790` tidy message | `cairn-tidy-message-title` | none | none | `tidy-message` | `flex flex-col gap-3` | no | default |
| edit | PAGE `:2818` discard | `cairn-discard-dialog-title` | none | none | none | none | yes | default |
| edit | `TidyReview.svelte:282` | `cairn-tidy-title` | none | none | `tidy-review` | `flex max-h-[85vh] w-[54rem] max-w-full flex-col overflow-hidden p-0` | yes | prevented, then its own `cancel()` |
| edit | `ComponentInsertDialog.svelte:316` | `cairn-insert-dialog-title` | none | none | none | `flex max-h-[85vh] flex-col overflow-hidden`, and `max-w-3xl` in two panes | yes | steps back to the catalog at the configure step |
| media | `MediaAltFillDialog.svelte:171` | `cairn-ml-alt-title` | none | `cairn-ml-alt-sub` | `cairn-alt-dialog` | `max-w-xl` | no | runs its close |
| media | `MediaBulkDeleteDialog.svelte:166` | `cairn-ml-bulk-title` | `alertdialog`, `true` | `cairn-ml-bulk-desc` | `cairn-bulk-dialog` | `max-w-xl` | no | holds while deleting |
| media | `MediaHeroField.svelte:495` | `{titleId}` | none | none | none | `max-w-md` | yes | default |
| media | `MediaOrphanTools.svelte:226` | `cairn-ml-orphan-title` | none | `cairn-ml-orphan-desc` | `cairn-orphan-dialog` | `max-w-2xl` | no | holds while purging |
| media | `MediaReplaceDialog.svelte:333` | `cairn-ml-replace-title` | `alertdialog`, `true` | `cairn-ml-replace-sub` | `cairn-replace-dialog` | `max-w-xl` | no | holds while uploading |
| media | `MediaUploadDialog.svelte:209` | `cairn-ml-upload-title` | none | `cairn-ml-upload-sub` | `cairn-library-upload-dialog` | `max-w-md` | no | holds while uploading |
| media | `CairnMediaLibrary.svelte:1149` | `cairn-ml-delete-title` | `alertdialog`, `true` | `cairn-ml-delete-desc` | none | `max-w-lg` | no | runs its close |
| list | `CairnAdminShell.svelte:939` palette | `aria-label="Commands"` | none | none | none | `max-w-xl self-start mt-4 p-0 pt-1 sm:mt-[12vh]` | yes | default |
| list | `CairnAdminShell.svelte:1040` | `cairn-shell-publish-all-title` | none | none | none, `id="cairn-shell-publish-all"` | none | yes | default |
| list | `ConceptList.svelte:543` | `cairn-create-dialog-title` | none | none | none | none | yes | default, #298 |

The roles, labels, and test ids are read from each opening tag, the box classes and backdrops
from `grep -oE 'class="modal-box[^"]*"'` and `grep -c 'class="modal-backdrop"'` by file, and
the cancel column from the eight handlers. A builder confirms each row when it writes the pin,
since the pin must pass on FIRST. `MediaReplaceDialog.svelte` prints 2 for
`grep -c 'role="alertdialog"'`; the second is its header comment.

`MediaInsertPopover.svelte:317` and the shell's drawer carry `role="dialog"` on a `div` and are
not `<dialog>` elements; the route's item 5 counts only `<dialog`. Seven dialogs have no test
file of their own today (`ShortcutsDialog`, `MarkdownHelpDialog`, `WebLinkDialog`, `TidyReview`,
`MediaAltFillDialog`, `MediaBulkDeleteDialog`, `MediaOrphanTools`).

## The audit's 24 findings

| Finding | Reading today | Task |
| --- | --- | --- |
| `admin-3-01`, `admin-9-08` | the reset and its twins, above | `editor-key` |
| `admin-3-02` | PAGE `:2036`; nothing reads the field | `editor-state-view` |
| `admin-3-03` | PAGE `:785`, `:788`, `:792`, called only at `:808-811` | `editor-state-view` |
| `admin-3-04` | seven copies of the check path in PAGE; narrowed to the glyph | `editor-markup-chrome` |
| `admin-3-05` | PAGE `:496`, `:1689`, `:1840`, `:2613`; narrowed to one derived guard | `editor-state-submit` |
| `admin-3-06` | PAGE `:1580`, one caller at `:2070` | `editor-state-view` |
| `admin-3-07`, `admin-3-08` | PAGE `:1184`, `:777` | `editor-state-view` |
| `admin-8-05` | `markdown-directives.ts:183`, `markdown-format.ts:272` | `editor-media` |
| `admin-8-06` | `spellcheck-worker.ts:303-309` | `editor-media` |
| `admin-7-05` | `client-action.ts:66`, two callers | `editor-calls` |
| `admin-6-05`, `admin-1-01`, `admin-1-02` | `RenameDialog.svelte:79`, `CairnHistory.svelte:134`, `CairnAdminShell.svelte:1057`; a comment, as `DeleteDialog.svelte:121` | `editor-effects` |
| `admin-2-06` | `ConceptList.svelte:319-336`, PAGE `:1368-1383` | `editor-state-notices` |
| `admin-9-09` | `tidy-controller.svelte.ts:100-106`; no test names the chip | `editor-key` |
| `admin-5-08` | 17 inline glyph paths in five files | `editor-glyphs` |
| `admin-1-04` to `admin-1-06` | `CairnMediaLibrary.svelte`, 5 effects | `editor-effects` |
| `admin-1-07` | narrowed by the refuter; no test names the prune | kept, with a pin |
| `admin-1-08` | narrowed: nine readers of the raw index | `editor-effects` |
| `admin-1-09` | `ComponentForm.svelte:57`, `:209`; one binder | `editor-effects` |

## The backlog items

| Item | Reading today | Task |
| --- | --- | --- |
| #611 | `ConceptList.svelte:311`, `:381-385`; PAGE `:1352`, `:1906-1910`; no test holds `now link` | `editor-list` |
| #609 | `ConceptList.svelte:90`, `:202-204` | `editor-list` |
| #298 | `ConceptList.svelte:543` and its `onCreateClose` | `editor-dialog-list` |
| #297 | `NavTree.svelte:102`, `:205`; `VocabularyAdmin.svelte:112`, `:386`; `ManageEditors.svelte:152-206`; `FieldInput.svelte:27`, `:252`, `:413`; PAGE `:2074`; `CairnTidySettings.svelte:584`; `admin-toolkit/EmptyState.svelte:61` | `editor-focus`, `editor-layout` |
| #296 | `admin-toolkit/ListToolbar.svelte:509-524` | `editor-layout` |
| #295 | `VocabularyAdmin.svelte:182-190`; `CairnMediaLibrary.svelte:772`; the overflow button in the `desk` snippet | `editor-layout` |
| #294 | `CairnTidySettings.svelte:572` | `editor-layout` |
| #293 | `nav-routes.ts:167`, `content-routes-settings.ts:300` and `:422`; the conflict sentence at `:156`, `nav-routes.ts:183`, and `docs/editors/manage-your-tag-vocabulary.md:72`; fixtures of the three data types in `src/lib/reproductions/fixtures.ts` | `editor-head` |
| #292 | `HelpHome.svelte:411`, `:749` | `editor-tests` |
| #545 | `NavTree.svelte:138`, `nav-routes.ts:95`, `admin-nav.ts:131` | `editor-nav` |
| #544 | 21 lines: `git grep -nwE "navMenu\|navMenuLabel" -- src/tests` | `editor-tests` |
| #542 | `NavTree.svelte:43`, `:146`, `:174`, `:205`; 16 lines in all with the tests | `editor-nav` |
| #64 | 177 Lucide icons, 162 sized as a pair; 36 inline `<svg` in 10 files; strokes 1.75 (16), 2.2 (2), 2.4 (2), 2.5 (10), 3 (3) | `editor-glyphs`, `editor-icons` |
| #617 | `ShareLinkPanel.svelte:207`, `:211`, and four selectors | `editor-ids` |
| #634 | `ComponentForm.svelte:373`, `:412`, `:435`, `:440` | `editor-ids` |

Three probes sit behind these. A scratch script read the 615 class names in
`node_modules/daisyui/components/*.css` and every scoped `<style>` under `src/lib`, and printed
two collisions, both in `HelpHome.svelte`, so #292's test passes with two exemptions. The
history screen already carries the head it loaded with (`CairnHistory.svelte:137`,
`content-routes-entry-revert.ts:103-113`), the model for #293's hidden field. The default
branch's head moves on any publish, so #293 compares the section, which `setMenu`, `setTidy`,
and `setVocabulary` each write alone. The tidy load resolves its conventions over runtime
defaults (`content-routes-settings.ts:233`, `resolveTidyConventions`) from the committed block
it reads at `:240`, so a digest of the resolved value would change with a deploy; the digest
reads the committed block. The coordinator's two calls: a post with no `version` saves with no
stale check, because `createNavRoutes` and `NavRoutes` are public `@beta` and a site may post
its own form; and each digest reads the section as the file holds it. `EmptyState` is public (`api-surface.md:105`) and takes no
class, so a new prop would change the snapshot.

The icon sizes today, by `grep -rhoE '<[A-Z][A-Za-z]*Icon[^>]*class="[^"]*'`: 16px (73), 14px
(41), 12px (32), 20px (18), 24px (8), 32px (3), and 28px (1). `MediaHeroField.svelte` also draws
three glyphs at 11px. `grep -rhoE '<[A-Z][A-Za-z]*Icon\b'` counts 177 icon tags, and every Lucide
import is named `…Icon`. The line pattern for a size pair matches 162 of them; the other 15
are 14 written `size-N` and one whose class sits on a later line, which is why the scale test
parses tags. No tag sets `strokeWidth` today.

## File overlap

Two tasks may run together only when no file is in both rows.

| Task | Files it changes under `src/lib` |
| --- | --- |
| `editor-calls` | `client-action.ts`, `client-ingest.ts`, `tidy-controller.svelte.ts`, PAGE, `ShareLinkPanel`, the six media dialogs and popover |
| `editor-tests` | none |
| the three `editor-shots` tasks | none; all three edit `examples/showcase/e2e/admin-visual.spec.ts` |
| `editor-head` | `nav-routes.ts`, `content-routes-settings.ts`, `NavTree`, `CairnTidySettings`, `VocabularyAdmin` |
| `editor-media` | `admin-toolkit/media-url.ts`, `MediaPicker`, `CairnMediaLibrary`, `MarkdownEditor`, `MediaHeroField`, PAGE, four `.ts` files |
| `editor-key` | `CairnAdmin`, PAGE, `tidy-controller.svelte.ts`, `figure-editor.svelte.ts` |
| `editor-effects` | `CairnMediaLibrary`, `CairnAdminShell`, `ComponentForm`, `ComponentInsertDialog`, `CairnHistory`, `RenameDialog` |
| the three state tasks | PAGE, the five modules, `figure-editor.svelte.ts`, `ConceptList`, `reannounce.svelte.ts` |
| the two markup tasks | PAGE, the six children |
| the four dialog tasks | `AdminDialog` and the 18 files of the table |
| `editor-list` | `ConceptList`, `EditNotices`, `edit-notices.svelte.ts`, `refusal.ts` |
| `editor-ids` | `ShareLinkPanel`, `ComponentForm` |
| `editor-nav`, `editor-focus`, `editor-layout` | `NavTree`, `nav-routes.ts`, the settings screens, `FieldInput`, PAGE, `EditDesk`, `CairnMediaLibrary`, `ListToolbar` |
| `editor-glyphs`, `editor-icons` | every admin component |

So `editor-calls`, `editor-head`, `editor-shots-edit`, and `editor-tests` share nothing and have
no parent. The three shot tasks share one spec file and run one after another; `editor-key`
waits on the first and `editor-dialog-shell` on the last, so each move is made against a
baseline of the region it moves.
`editor-key` and `editor-effects` share nothing. The state, markup, and dialog tasks share PAGE
or `AdminDialog.svelte` and run one after another. `editor-dialog-shell` waits on
`editor-effects` for `RenameDialog`. After the dialogs, `editor-list` and `editor-ids` share
nothing with each other or with the `editor-nav` line. That line is serial for two reasons: it
shares `NavTree` and the settings screens, and two branches can't both rewrite one baseline
PNG. `editor-nav` waits on `editor-head` for `NavTree` and `nav-routes.ts`. The icon tasks wait
on everything.

## Baselines

`examples/showcase/e2e/admin-visual.spec.ts-snapshots` holds 134 files. The edit screen has 18:
8 of `admin-edit-page`, each at rest, and 10 of `admin-edit-zen` (five widths, two themes). Two families show a dialog, `admin-delete-dialog` and `admin-command-palette`, ten
files each. No baseline shows the overflow menu open, the details panel open, a banner, the
action bar below `sm` outside zen, or any of the other 21 dialogs. So a structural task could
move those regions wrongly and pass. The three `editor-shots` tasks add 34: 13 edit-screen
states and 21 dialogs.

`playwright.config.ts:19` sets `maxDiffPixels: 120` for the suite, and its comment says a green
run "is not evidence that a small-footprint defect class is absent" and that re-costing the
number is a roadmap item. Two drawer tests widen it to 1,000 (`admin-visual.spec.ts:321`,
`:339`). The new tests pass `maxDiffPixels: 0` on each call and leave the suite's number alone.
A 12px icon is 144 pixels and a 100px hairline is 100, so 120 could hide either. Each new shot
frames one element (the menu, the panel, the bar, the banner, or a dialog's `modal-box`), which
keeps the rest of the page out of a zero-tolerance frame: `editor-layout` moves the overflow
button, a tile badge, and the scroll cue, and none sits inside a framed element. Two later
tasks do reach inside one. `editor-glyphs` redraws icons in the dialogs, the menu, and the
advisory banner, and its goal lets those baselines move. `editor-list` changes the delete
refusal's words for one inbound link, so that shot shows two, whose words stay. Whether a shot
holds 0 on the runner isn't known, so each shot task ends on three commits whose `e2e` run
passes, the last two empty; that uses no command a session hasn't run. A baseline's file name
is its test's name and `-linux.png` (`admin-edit-page-1440-linux.png`), which the goals' `ls`
patterns fit.

Which of the 34 an e2e spec reaches today, by a grep of `examples/showcase/e2e/*.spec.ts` for
each state's words: the overflow menu, details, discard, the tidy dialogs, the five media
dialogs, the figure dialog, and the create dialog are reached. No spec reaches the delete
refusal, the broken-links list, the reference warning, the shortcuts and Markdown help
dialogs, the web link dialog, the edit screen's rename dialog, or the publish-all dialog. The
grep didn't settle the link picker, the hero picker, or the component insert dialog. `edit-save-failure.spec.ts:49` and
`:87` forge an action's answer with `page.route`, which reaches a banner the seed data can't.

`e2e.yml` regenerates on a manual dispatch with `update_snapshots` (`:9`, `:149-172`): it runs
`e2e/admin-visual.spec.ts` and `e2e/site-visual.spec.ts` by path with `--update-snapshots`,
commits the PNGs as `github-actions[bot]`, and pushes to the branch. So a new baseline must sit
in `admin-visual.spec.ts`, and the three shot tasks run one after another. `@playwright/test`
is `^1.65.1`, whose `--update-snapshots` with no mode rewrites only a snapshot that differs
(Playwright's command line reference).
`gh run list --workflow e2e.yml --event workflow_dispatch --limit 5` prints five runs on task
branches between 2026-11-02 and 2026-11-17, and
`git log --all --grep 'regenerate the admin-visual'` prints the bot's commits. On pull request
257 the bot's commit `63a30afa3` was followed 33 seconds later by three session commits, so the
head that merged was one the session pushed. A task does the same: it pushes a commit after
the bot's.

## Minutes and the wall clock

`task-report --since 2026-11-25 --repo cairn-cms`: over 31 scored tasks the planned path has a
median of 90 minutes and the actual 80, a ratio of 0.9 (p90 1.5). CI on a pull request takes a
median 46 minutes and a local gate 28.

A link is a task's minutes plus 22 for setup and the tick wait, as the errors research used.
The 25 tasks sum to 1,990 minutes. `editor-calls` and `editor-shots-edit` launch first, so the
first baseline dispatch is sent about 90 minutes in. `editor-calls` is ready at about 112
minutes. `editor-head` takes the next free slot and is ready at about 230, so one sitting at
four hours takes both merges; a merge of `editor-calls` alone at two hours starts the main
line sooner. `editor-tests` and the other two shot tasks fill the slots meanwhile and finish
hours before `editor-dialog-shell` needs them. From the merge of `editor-calls` the longest
path is 16 tasks, `editor-media` to `editor-icons`, and 1,662 minutes with its links: 28 hours
as planned and about 25 at the measured rate. Each shot task also waits on two more CI runs,
at the 46-minute median for a pull request.

`claude-sessions` on 2026-12-05 listed two interactive sessions, `dotfiles-dc` in `~/.dotfiles`
and this checkout's own. `gh pr list` printed no open pull request. The newest completed runs
of `test`, `e2e`, `design`, and `catalog-check` on `main` passed. The usage read was not run,
since it starts a session; the chain session reads it at the start.

## The denials log

`~/.local/state/claude-denials.jsonl` holds 196 rows. The cairn-cms rows since 2026-11-29 that
bear on a goal: `git restore --source=<sha> --staged --worktree -- src/lib`, refused in
`errors-readers` and `errors-admin` on 2026-12-05, so this spec uses no base run; a
`pkill -f "wrangler dev --port"`, so the smoke stops its Worker through the background task
that started it; and two `kill <pid>` lines. A bare `gh workflow run e2e.yml --ref <branch>`,
with no input, was refused twice on 2026-11-02. Dispatches ran on task branches at least five
times after that, as "Baselines" shows. The project's `.claude/settings.json` allows the
`publish.yml` dispatch by rule and has none for `e2e.yml`, so the spec asks for one.

## Tiers

`claude-show-merge --ask-only glw907/cairn-cms` lists, among others, `scripts/checks/**`,
`.claude/**`, `src/lib/admin/csrf-context.ts`, `src/lib/admin/CsrfField.svelte`, and
`src/lib/sveltekit/csrf*.ts`. The script matches the paths a pull request changed against that
list and against the task's `Files:` globs (`:486-505`), so a wide glob passes when no changed
path is Ask-only. The matcher is a bare `PurePosixPath.full_match` (`:218`), which reads no
braces: probed, `src/lib/admin/{CairnAdmin,EditPage}.svelte` doesn't match
`src/lib/admin/EditPage.svelte`, and `src/lib/admin/Edit*.svelte` does. So every `Files:` line
spells its paths out. Three of the 25 tasks change an Ask-only path: `editor-calls` (the smoke page), `editor-head` (the
snapshot), and `editor-icons` (the design system). The rest hold their new rules with tests
under `src/tests`, and leave `cm-internals-allowlist.json`, `dead-code-baseline.json`, and
`api-surface.md` alone. Record 0001 counts no test as a caller, so each new internal export
needs a caller in `src/lib`, or `check:dead-code` would ask for a baseline entry.

## The decision screen

Geoff named the seam contract as the requirement with the most value or risk
(`2026-11-29-cleanup-brief.md`). Three choices pass Zimmermann's tests, each because it cuts
across many files (test 5) and is the first of its kind here (test 6). Screened out: the icon
scale (the design system holds it, and a class rewrite undoes it), #293's section digest (three
actions), the names of the five modules and six children (private files), and the copy.

### 0004: the admin's scripts reach the server through one module

Status: Proposed. Context: eight files build the CSRF header by hand, nine components read the
token's context, and two files call `fetch`. Decision: options are (1) leave each caller to
build its request, held by review; (2) a wrapper every caller may skip; (3) one module,
`client-action.ts`, that holds the only `fetch` and the only header. We pick 3. A component reads the token with `useCsrfToken()` during init and passes it
to `postAdminAction` or `sendAdminRequest`. Consequences: a new scripted request can't forget
the header, and a change to it is one edit. Holding it costs one argument a call. Undoing it
means inlining the header again in each caller. `editor-calls` shows it works: the CSRF tests
pass unchanged and the live smoke passes.

### 0005: per-entry state resets by a keyed mount

Status: Proposed. Context: the edit screen survives a hop between entries, so it resets 20
fields by hand in an effect, two modules copy that reset, and a source-parsing test holds the
list. Decision: options are (1) keep the reset and add each new module to the test; (2) reset
in a `beforeNavigate` hook; (3) key the mount in `CairnAdmin.svelte`, as it keys the list and
the nav editor. We pick 3. A screen that holds per-entry state is mounted under `{#key}` on the
entry, and no module carries an entry-key reset. Consequences: a new field needs no reset and
no list entry. The cost is a full remount on a hop, which the inner `{#key}` already paid. A
request in flight must be aborted on destroy. Undoing it restores the effect and its test.
`editor-key` shows it works: the hop tests pass through a keyed harness.

### 0006: every modal is an `AdminDialog`

Status: Proposed. Context: 23 `<dialog class="modal">` elements in 18 files each wire
`showModal`, close, the backdrop, and focus return by hand. Decision: options are (1) leave
them and document the recipe, as today; (2) a shared action on the element; (3) one internal
component, `AdminDialog.svelte`, that owns the element. We pick 3. It stays off every published
path; a site that wants a dialog uses daisyUI's `modal`. It owns no header or body, so each
dialog keeps its DOM. Consequences: focus return and the close path change in one file. Holding
it costs a snippet boundary in each dialog. Undoing it inlines the element again.
`editor-dialog-shell` shows it works on six dialogs with two baseline families unchanged.

## The backlog sweep

Scoped to milestone `surface` and the On touch items whose path a task changes.
`check-backlog --due` printed nothing.

| Item | Verdict | Why |
| --- | --- | --- |
| The twelve of `surface` | fold | The table above names each task |
| #609, #617, #634 | fold | On touch `ConceptList.svelte`, `ShareLinkPanel.svelte`, `ComponentForm.svelte`, each edited here |
| #640 | keep | On touch `admin-visual.spec.ts`, which the three shot tasks add tests to. They leave the drawer test alone, since its cause is untraced, and each names a retry of it in its pull request |
| #633 | keep | On touch `media-library.spec.ts`, which no task edits |
| #620 | keep | On touch `admin-nav.ts`, which `editor-nav` reads and doesn't edit |
| #627 | keep | On touch `cairn-admin.ts`, which no task edits |
| #638, #639 | keep | Milestone `release`, out of scope by Geoff's ruling |
| #565, #552 | keep | `durable-gotchas.md`, which no task edits |

## What was not measured

- The whole component project. Only `EditPage.test.ts` ran.
- The regeneration dispatch from a task session started with today's launch line. The five
  earlier runs don't say which session sent them.
- Whether a bot commit starts pull request CI. The spec assumes it doesn't.
- The contrast of the overflow button. The 2.55:1 figure is #295's.
- Whether a new baseline holds `maxDiffPixels: 0` across runs, and whether the showcase can
  reach each of the 34 states without a forged answer.
- Each row of the dialog table against a mounted dialog. The rows are read from source.
- The weekly usage.
- A keyed mount's effect on the shell's topbar registration (PAGE `:146`). The cleanup
  unregisters and the new instance registers; `editor-key`'s component tests show it.

## Goal text and its length

Each goal is a fenced `text` block the tick copies byte for byte. The longest is `editor-calls`
at 3,506 characters, against the 4,000-character launch check. The spec's prose outside its
fenced blocks is about 6,440 words, under the 8,100 the guide allows 25 tasks.

The guards' commands ran over `a0e095cc0...HEAD`, the last three merges. The test guard's
skip grep printed 0 and its `--diff-filter=DR` list 0. Its per-file count,
`git grep -IcE '\b(it|test)\(' <base> HEAD -- src/tests examples/showcase/e2e | awk …`, run as
the spec writes it, printed nothing, and the same
form over `expect\(` for `EditPage.test.ts` and `edit-page-preview-share.test.ts` printed
nothing (463 and 2 today). It is one `git` call and one pipe, with no `git` inside a
substitution, which worktree isolation refuses. The pixel guard printed 0, and the edit-screen
guard's diff 2, since those merges changed two component tests.
`node scripts/checks/run.mjs --list` printed 47 checks.

Every "today" figure in a goal ran on 2026-12-05. Those not in a table above:

| Command | Today |
| --- | --- |
| `git grep -n "postFormAction" -- src/lib \| wc -l`; its call sites outside `client-action.ts` | 17; 8 |
| `grep -c "const EXACT" examples/showcase/e2e/admin-visual.spec.ts`; its `toHaveScreenshot` calls | 0; 36 |
| `editor-icons` item 2's pair pattern, either order | 162 |
| the old conflict sentence in tests | `NavTree.test.ts:105`, `tidy-settings.test.ts:224`, `vocabulary-admin.test.ts:207`, two lines each |
| the effects of `ConceptList.svelte` and `tidy-controller.svelte.ts`, comment lines removed | 2, 2 |
| `paletteActiveIndex` lines that are no declaration, assignment, or derivation | 11 of 16 |
| `git grep -n 'X-Cairn-CSRF' -- src/tests examples/showcase/e2e \| wc -l` | 18 |
| `git grep -nE "createRequestGuard\|RequestGuard" -- src/lib src/tests \| wc -l` | 9 |
| `grep -c "csrf?.() ?? ''"` and `grep -c postFormAction` on the smoke page | 1, 1 |
| `git grep -n "Saving again replaces their change"` over `src/lib`; with `docs/editors docs/admin skills`; over the tests | 2; 3; 6 |
| `git grep -c 'showModal(' -- src/lib/admin/figure-editor.svelte.ts` | 1, a comment |
| `git grep -c "head ?? undefined"` over the two route files | 2 and 1 |
| `grep -rlE 'MEDIA_BASE_CONTEXT_KEY' src/lib … \| wc -l` | 7 |
| `git grep -lE 'publicPath\(' -- src/lib/admin src/lib/admin-toolkit ':!*.test.ts'` | 4 files |
| the role-set grep; `grep -cE '\.then\(\|\.catch\('` on the worker | 2; 2 |
| `grep -c "{#key" src/lib/admin/CairnAdmin.svelte`; `grep -c "{#key entryKey}"` PAGE | 2; 3 |
| the effect count over `CairnMediaLibrary`, `CairnAdminShell`, `ComponentForm` | 5, 9, 3 |
| `grep -ciE 'full[- ]page'` over the three form files | 0 for each |
| the moved-names greps of the three state tasks | 7 and 16; 9; 8 and 1 |
| `grep -c 'disabled={busy \|\| (!dirty'` PAGE | 3 |
| `git grep -l '\.cm-' -- src/lib/admin \| wc -l` | 4 |
| `grep -c "cairn-zen-chip"`, `"Publishing…"`, `'aria-live='`, `"ShareLinkPanel"` PAGE | 7, 3, 4, 3 |
| `git grep -c 'M20 6 9 17l-5-5' --` PAGE | 7 |
| `git grep -l 'showModal(' -- src/lib/admin \| wc -l` | 19 |
| `git grep -c 'role="alertdialog"'` over the four files | 1, 1, 1, and 2 for `MediaReplaceDialog` |
| `git grep -n "could not be deleted\." -- src/lib/admin \| wc -l`; `"now link to it"` | 5; 2 |
| `git grep -n "cairn-preview-share-url" -- src/lib src/tests examples/showcase/e2e \| wc -l` | 6 |
| `grep -c 'role="alert"' src/lib/admin/ComponentForm.svelte` | 4 |
| the three NavTree strings over `src/lib src/tests examples/showcase/e2e` | 16 lines |
| `grep -c "Saving…"` over the four settings screens | 0 for each |
| `grep -c "background-attachment"`, `"flex: 0 0 2rem"` on `ListToolbar.svelte` | 0, 1 |
| `grep -rn "<svg" src/lib/admin src/lib/admin-toolkit --include=*.svelte \| wc -l` | 36 |
| the strokes that are not 1.75; the `rem` sizes in `MediaHeroField`; the off-scale icon pairs | 17; 7; 1 |
| `git grep -c 'M10.29 3.86\|M20 6 9 17l-5-5' -- src/lib/admin src/lib/admin-toolkit` | 5 files |
| `grep -c 'AdminDialog'`, `grep -c 'size-3.5'` on the design system | 0, 0 |

The test files a goal names exist today: `EditPage.test.ts`, `edit-page-preview-share.test.ts`,
`edit-page-save-failure.test.ts`, `CairnAdmin.test.ts`, `ConceptList.test.ts`,
`CairnAdminShell.test.ts`, `CairnMediaLibrary.test.ts`, `ComponentForm.test.ts`,
`ComponentInsertDialog.test.ts`, `DeleteDialog.test.ts`, `RenameDialog.test.ts`,
`EntryPicker.test.ts`, `LinkPicker.test.ts`, `FragmentPicker.test.ts`,
`MediaReplaceDialog.test.ts`, `MediaUploadDialog.test.ts`, `MediaHeroField.test.ts`,
`ShareLinkPanel.test.ts`, `ListToolbar.test.ts`, `media-public-base.test.ts`,
`nav-routes-save.test.ts`, `content-routes-settings.test.ts`,
`content-routes-vocabulary.test.ts`, `spellcheck-worker.test.ts`, `editor-boundary.test.ts`,
`csrf.test.ts`, and `auth-load-csrf.test.ts`. Each other file a goal names is new.

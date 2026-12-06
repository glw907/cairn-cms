# Round `editor` chain: hand-over, 2026-12-06

Disposable. Delete it when the chain ends and the findings below are filed. The spec is
`docs/internal/plans/2026-12-05-editor-spec.md`; this file holds only what the spec and `main` don't.

## State

Geoff paused the chain on 2026-12-06 so it can restart on current tooling. No task session is working, and the loop is
cancelled. Eleven of 25 tasks are merged, in this order, each at the merge commit `git log --merges` shows:
`editor-calls` (#309), `editor-shots-edit` (#310), `editor-head` (#311), `editor-tests` (#312), `editor-shots-dialogs`
(#313), `editor-media` (#315), `editor-effects` (#317), `editor-key` (#316), `editor-shots-media` (#314), and
`editor-state-view` (#318). Records 0004 and 0005 are accepted.

`editor-state-notices` is stopped, not merged. Draft pull request #319 on branch `worktree-editor-state-notices` holds
three commits (the notices module, a private row type, two comment fixes), all pushed. It has no gate run, no
`simplify`, no review, and no goal check. Its worktree is kept at `.claude/worktrees/editor-state-notices`. The tick
stops a `stopped` task's branch, so Geoff chooses: a send-back launch (`launching.md` "A send-back launch", which
reuses the branch), or removal of the worktree and branch and a fresh launch of the task.

## Restart

Run `claude-as chain` from the main checkout, then the launch checks, then arm
`/loop 15m Run one chain tick for docs/internal/plans/2026-12-05-editor-spec.md, by building-from-specs "Chains".`
Remaining order after `editor-state-notices`: `editor-state-submit`, `editor-markup-chrome`, `editor-markup-body`,
`editor-dialog-shell`, `editor-dialog-edit`, `editor-dialog-media`, `editor-dialog-list`, then `editor-list` and
`editor-ids` beside `editor-nav`, `editor-focus`, `editor-layout`, `editor-glyphs`, and Ask task `editor-icons`.

## What the run showed

- A Show task that takes the baseline rule ends with empty stability commits, so its reviewed commit never equals its
  head and `claude-show-merge` refuses it (#313, #314). Geoff merged both.
- A structural move passes the 400-line Show cap by a wide margin (#318 was 886 lines), so expect each split and markup
  task to come back as an ask.
- `editor-media` wrote a `CHANGELOG.md` entry and `editor-state-view` a `BACKLOG.md` item, both against the spec's
  departures. Both were accurate and merged.
- A session that has finished its report can stay `working` past its clause. The tick stops it at the clause; #314 ended
  this way with its work done.

## Findings to file in `BACKLOG.md` (numbers start at #653)

1. `sendAdminRequest` doesn't refuse a URL on another origin, so a future caller could send the CSRF token there (#309).
2. The Tags screen's stale-save sentence names no setting. `register-check` proposed "Someone else saved a change here
   after you opened this page. Reload to see it. Reloading clears your edits." (#311).
3. A stale settings refusal writes no log record. Add `commit.refused` with `reason: stale` and its row in the
   `cairn-extending-a-site` skill's `references/log-events.md` (#311).
4. A screen that couldn't read the config shows the stale sentence on every save. A separate message and event is new
   behavior (#311).
5. `MediaBulkDeleteDialog.svelte:187` reads "skipped.Each one" (Svelte trims the space before `{/if}`); `:240` sets no
   padding on the skipped list, so its row sits 40px in, as do the lists at `:329` and `:345`;
   `MediaOrphanTools.svelte:479` "Purge 0 files" looks enabled while disabled. The bulk-delete baseline records the first
   two, so the fixing task regenerates it (#314).
6. `DetailsPanel.svelte:13`, `ShareLinkPanel.svelte:9`, and `RepeatableField.svelte:12`, `:94` still cite `EditPage`'s
   `{#key entryKey}`; the `closeTidyReview` and `undoTidy` doc comments need the chip's caveat; a hop during a save runs
   the old instance's submit callback after destroy (`EditPage.svelte:404`); `bindEditorGrant`'s identity guard
   (`EditPage.svelte:686`) may be removable (#316).
7. The preview arbiter doesn't advance when a media dialog closes, so a preview in flight at close still lands (#309,
   predates it). Five posts lack `redirect: 'manual'`.
8. `editor-state-view` filed #652 (`ConceptList`'s singular-noun fallback); it needs no re-filing.
9. Spec lines to log for `writing-a-spec.md`: scope the edit-screen guard to the tasks whose files it protects; say
   whether a required field on an exported type is a break; name the build a live check runs on; grep `skills/` for each
   changed name when listing `Files:`.

# Round `editor` chain: hand-over, 2026-12-07

Disposable. Delete it when the chain ends and the items under "Still to file" are filed. The spec is
`docs/internal/plans/2026-12-05-editor-spec.md`; this file holds only what the spec and `main` don't.

## State

Geoff chose an overnight run on 2026-12-07, and the spec's amendment (#330) is merged. No task session is working, and
the loop waits for the restart. Seventeen of 25 tasks are merged, through `editor-dialog-media` (#328). Records
0004, 0005, and 0006 are accepted.

## Restart

Run `claude-as chain` from the main checkout, then the launch checks, then arm
`/loop 15m Run one chain tick for docs/internal/plans/2026-12-05-editor-spec.md, by building-from-specs "Chains".`

Eight tasks remain, one at a time, because three of them write `CHANGELOG.md`. `editor-dialog-list` launches first and
also builds #298. Then come `editor-list`, `editor-ids`, `editor-nav`, `editor-focus`, `editor-layout`, and
`editor-glyphs`, each of which merges on Show. Ask task `editor-icons` is last and waits for Geoff.

## What the run showed

- Every task from `editor-state-notices` on came back as an ask, mostly on the 400-line Show cap (547 to 1,672 lines).
  The chain stops at each one until Geoff merges, so an unattended run advances one level of the chain at most. Geoff
  chose `Exempt:` lines for test files on 2026-12-07, and #330 also turns each refusal cause below into a goal item
  that a command checks.
- Tasks also failed the `files` check by adding a `BACKLOG.md` item (#323, #325, #328). #328 changed an end-to-end spec
  outside its list.
- A product commit is not the only thing that stales a review: #323's backlog commit after the review failed the
  `review` check.
- An API outage left a task session `blocked` for about 18 hours (#323). The tick's resume step recovered it.
- Cron ticks queue while the machine is offline, about 50 in that outage. One tick answers them all.

## Open from the run

- #663: a second Escape closes a dialog held open during a request. It predates the move. Claude recommended its own
  small change; Geoff hasn't ruled.
- `.claude/skills/cairn-writing-engine-code/references/code-idioms.md` S2 still names the inline `<dialog>` recipe,
  where it should name `AdminDialog` (#326).

## Still to file

Spec lines to log for `writing-a-spec.md`: scope the edit-screen guard to the tasks whose files it protects; say
whether a required field on an exported type is a break; name the build a live check runs on; grep `skills/` for each
changed name when listing `Files:`. Each merged pull request's `## Planning misses` holds more.

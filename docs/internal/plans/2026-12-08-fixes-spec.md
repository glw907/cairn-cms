# Approve round `fixes`: build the editor round's findings and the release's security and doc fixes overnight

Status: approved 2026-12-08 (Geoff: "approved")

This spec builds round `fixes`: the findings round `editor` filed, #632, and the `release`
milestone's security, doc, and skill items. It closes milestone `surface`, whose five open items
all landed in round `editor` and are only archived here. Seventeen tasks run as one chain in four
lines of work, 1,290 planned minutes, about 1,160 at the measured 0.9. Four sessions run at once for
most of the night and five for under an hour. Twelve tasks are Show. You merge five Ask
pull requests, and nothing waits on any of them, so the chain never stops for you. Approval covers
the tasks and their tiers, the `Exempt:` lines, two departures, the closeout's changelog,
and the backlog edits.
`2026-12-08-fixes-research.md` holds the evidence, measured at `239158acb`.

## Intent

Your rulings of 2026-12-08: this is a findings round, built overnight as one chain, chosen over
round `stock` and the records plan. The scope is the playback you approved ("Nope. That all looks
good."). A held dialog ignores Escape until its request ends (#663, option 1). The usage ceiling
is 85 percent. Tasks write neither `CHANGELOG.md` nor `BACKLOG.md`. #654 to #656 take the wording
`register-check` proposed in #654, and an unreadable config gets its own sentence and log event.
#668 raises the edit screen's `btn-xs` controls to `btn-sm`.

Goals: each in-scope item is built, or is named under "Items not built" with its evidence.
Non-goals: #290, #168, #629, #368, milestones `setup design` and `theme rounds`, any On touch item
not named here, a version bump, and a publish.

The round fails, even with green checks, if a test is loosened or skipped to pass, if a request
the admin sends changes in a way its section doesn't name, or if a baseline moves that its
section doesn't name.

## Approaches

1. One serial chain: no file conflicts, about 25 hours.
2. Four lines side by side, split by screen, the pick (your playback). The research file's
   overlap table regroups three items so no two tasks that run at once share a file: #665 joins
   the list line, #666 the icon task, and the list and settings screens fork from one task.

## When it goes wrong

- A task reaches its time clause. Its draft says what's left, and its children don't launch.
- `test` or `e2e` fails with `Could not get lock /var/lib/dpkg/lock-frontend` before any test
  ran. That is #632, not the task's defect: the task reads the log, reruns once with
  `gh run rerun <id> --failed`, and names it in the pull request.
- A regenerated baseline outside `fixes-pixels`' list differs only in the ⌘K hint's spacing
  (#685). The task names it, quotes `standards:visual-verifier` on it, and keeps it.
- A Show task needs your answer before merge. It writes `## For Geoff`, which makes it an ask. A
  call goes under `## Decisions`, and a finding under `## Findings outside the task`.
- Usage reaches 85 percent. The tick launches nothing more, and running tasks finish. Expected
  spend is 24 to 36 points of the all-models weekly limit, from 53 percent today, and none of
  Fable's. At 48 minutes a point the round fits; at 32 the stop cuts the last two or three
  launches; at the route's low of 15 it comes after the first wave. The order puts the least
  valuable work last. The weekly reset is Dec 11 at 23:00.

## Mechanisms and assumptions

Tasks, reviews, the tick, and the tiers are documented in `building-from-specs`.

1. #663 sets `closedby="none"` on a held dialog. Documented (MDN: "can only be dismissed with a
   developer-specified mechanism") and probed: two Escapes during a bulk delete read
   `[true,false]` today and `[true,true]` with the attribute. MDN marks it limited availability,
   so the cancel hold stays for an older engine. This is the least proven assumption, so
   `fixes-hold` runs first in its line.
2. `current` refuses a pull request when `main` changed one of its paths, so tasks that run at
   once share no file (read at `claude-show-merge:554-571`).
3. #632's leftover `apt-get` was stalled in its download for ten minutes (run 48145201542's
   snapshot), so waiting alone would fail too. The fix ends it, then waits on
   `DPkg::Lock::Timeout`, documented in apt 1.9.11 (Debian bug 754103).
4. A new log event changes `scripts/checks/api-surface.md`, an Ask-only path, so `fixes-stale` is
   Ask.

## Departures

Approving this spec grants two departures, for this chain only. They override the lines in
`CLAUDE.md`, `cairn-build` "Close checklist", and `building-from-specs` that send a finding to
`BACKLOG.md` and a behavior change to `CHANGELOG.md` and `MIGRATION-NOTES.md`.

- A task writes nothing in `BACKLOG.md`. Each finding goes under `## Findings outside the task`.
- A task writes nothing in `CHANGELOG.md` or `MIGRATION-NOTES.md`, apart from `fixes-docs`' #596
  edit. Its pull request carries `## Changelog` with the entry it would write. No gate requires an
  entry per pull request: `check:docs-gate` holds no changelog check, and `check:consumers-must`
  reads only what is written. After the last merge, your session writes every entry in its
  closeout pull request, as #339 did for the backlog. A single closing task can't wait on four
  lines, and changelog anchors would make every pair of side-by-side tasks share a file.

Approval also accepts these `Exempt:` lines. Every Show task but `fixes-docs` exempts
`src/tests/**`, the use you accepted for round `editor` on 2026-12-07, wider than the generated
paths `Exempt:` is defined for. `fixes-refusal` and `fixes-docs` exempt the template copies
`npm run emit:template` writes, and `fixes-pixels` its baseline images.

## Every task

The tick launches each task with its fenced block, byte for byte, and launches parentless tasks
in section order. The gate is `cairn-build` "The gate", and the reviewers are `cairn-build`
"Review checklists by path". These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit. `<n>` is the pull request's number. A
  task with a parent re-measures each "today" figure at `<base>` and quotes both. In a table cell,
  `\|` is markdown's escape for `|`, so a command runs with `|`.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'`
  prints 0; `git diff --diff-filter=DR --name-only <base>...HEAD -- src/tests examples/showcase/e2e | wc -l`
  prints 0; no file's count of `it(` and `test(` falls; `node scripts/checks/run.mjs --list | wc -l`
  is no lower than at `<base>`; and `git diff -U0 <base>...HEAD -- src/tests examples/showcase/e2e | grep -E '^(\+\+\+ b/|-.*expect\()'`
  shows a removed `expect(` line only in a file the section's "Edits assertions in" names.
- **The revert rule**: a row that names a test for new or fixed behavior holds only when that test
  fails with the fix reverted by hand, and the pull request quotes that failing run. A test marked
  (pin) passes at `<base>` and after, and guards behavior the task keeps.
- **The pixel guard**, for every task but `fixes-pixels`:
  `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'` prints 0.
- A task changes only the paths its `Files:` line names, and a new test goes in a listed file.
- Copy an editor reads follows `cairn-following-admin-design` "Voice" and goes through
  `register-check`. A changed string is searched in `docs/editors`, `docs/admin`, and `skills`; a
  page that quotes it changes in the same pull request by `cairn-writing-docs`. A `skills/` edit
  runs `npm run emit:template`.
- No task adds a public export. Only `fixes-stale` changes `scripts/checks/api-surface.md`.
- The body carries `## Changelog`: the line or lines for `## Unreleased`, and a
  `Consumers must:` line where a consumer acts.

## Tasks

Stops: none. Five pull requests are Ask, and nothing waits on any of them: `fixes-token` first,
then `fixes-ci`, `fixes-origin`, `fixes-skills`, and `fixes-stale`, about in the order they come
ready.
The twelve Show tasks merge on the tick.

### Keep the sign-in token out of the send-failure log and the HTTPS refusal page, and fence the dev handle

Name: fixes-token
Tier: ask
Files: `src/lib/sveltekit/auth-routes.ts`, `src/lib/sveltekit/condition-response.ts`, `packages/cairn-cms-dev/package.json`, `packages/cairn-cms-dev/src/handle.ts`, `package-lock.json`, `src/tests/integration/auth-request.test.ts`, `src/tests/unit/condition-response.test.ts`, `src/tests/unit/refusal-pages.test.ts`, `src/tests/unit/dev-handle-flag.test.ts`
Parent: none
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`; `standards:web-auth-security-reviewer` reads
it, and the live admin smoke of `cairn-build` runs on port 8801. #638: `scrubSendError` goes. The
`auth.link.send_failed` record keeps its `error` field, which now carries only the error's name and
code, as `describeLimiterFailure` writes them, so `log-events.md:37` and `is-it-working.md:135` stay
true unedited.
#639: the "Open over HTTPS" link keeps the path and every parameter but `token`. An editor who
follows it from a confirm link lands on the confirm page with no token, whose submit sends them to
sign-in with the expired-link message. #643: the peer range becomes `^0.99.0-0 || ^1.0.0-0`, and
the handle refuses to load when the flag's name is not a non-empty string. #637 shares the file
and stays out. Edits assertions in: `auth-request.test.ts`, the redaction checks.

```text
Load `cairn-pass`. Build task fixes-token of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #638 | `git grep -n scrubSendError -- src/lib \| wc -l`; titles 'keeps a base64-encoded token out of the send-failure log', 'keeps a quoted-printable token out of the send-failure log', 'logs a send failure by its error name and code' grep to 1 under src/tests | 2; 0 | 0; 1 each |
| 2 | Docs stay true | `git diff --quiet <base>...HEAD -- skills/cairn-extending-a-site/references/log-events.md docs/admin/is-it-working.md` | - | exit 0 |
| 3 | #639 | titles 'leaves the sign-in token out of the HTTPS link', 'keeps the path and other parameters in the HTTPS link' | 0 | 1 each |
| 4 | #643 range | `node -p "require('./packages/cairn-cms-dev/package.json').peerDependencies['@glw907/cairn-cms']"` | `*` | `^0.99.0-0 \|\| ^1.0.0-0` |
| 5 | #643 fence | titles 'refuses to load when the engine names no dev flag', 'refuses to load when the dev flag name is empty' grep to 1 in src/tests/unit/dev-handle-flag.test.ts | 0 | 1 each |
| 6 | Smoke | the live admin smoke passes on port 8801; its transcript is in the pull request | - | pass |
| 7 | Guards | the test guard and the pixel guard | - | hold |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Ignore Escape while a held dialog's request runs, and keep the first origin

Name: fixes-hold
Tier: show
Files: `src/lib/admin/AdminDialog.svelte`, `src/lib/admin/MediaUploadDialog.svelte`, `src/tests/component/AdminDialog.test.ts`, `src/tests/component/_AdminDialogHarness.svelte`, `src/tests/component/MediaUploadDialog.test.ts`, `src/tests/component/admin-dialog-hold.test.ts`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. #663: while `holdOpen` is true the element carries
`closedby="none"`, and it carries no `closedby` otherwise, so every dialog's attributes at rest
are unchanged. The cancel hold stays. While held, Escape does nothing and the working state stays
in view; once the request ends, Escape closes as before. The `holdOpen` doc comment and its
`WATCH:` say so. #669: `open()` on an open dialog returns at once, and the page-wide drop passes
the element focused at the drop as the origin. Edits assertions in: none.

```text
Load `cairn-pass`. Build task fixes-hold of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #663 | titles 'ignores a second Escape while the bulk delete runs', 'ignores a second Escape while the orphan purge runs', 'ignores a second Escape while the replace uploads', 'ignores a second Escape while the upload runs' grep to 1 in src/tests/component/admin-dialog-hold.test.ts; each starts its request with a real click and sends two `userEvent` Escapes | `[true,false]` in the research probe; 0 | 1 each |
| 2 | #663 after | (pin) 'closes on Escape once the request ends' | 0 | 1 |
| 3 | Pins at rest | `git diff --quiet <base>...HEAD -- src/tests/component/admin-dialog-attrs.test.ts src/tests/component/admin-dialog-hosts.test.ts && npx vitest run --project component src/tests/component/admin-dialog-attrs.test.ts src/tests/component/admin-dialog-hosts.test.ts` | exit 0, 54 passed | exit 0 |
| 4 | #669 | titles 'keeps the first origin when an open dialog is opened again', 'returns focus to the control focused at the drop when focus moves before the dialog renders' | 0 | 1 each |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-hold --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Publish from the keyboard under zen, return focus from Details below sm, and fix stale comments

Name: fixes-zen
Tier: show
Files: `src/lib/admin/EditPage.svelte`, `src/lib/admin/EditDesk.svelte`, `src/lib/admin/DetailsPanel.svelte`, `src/lib/admin/ShareLinkPanel.svelte`, `src/lib/admin/RepeatableField.svelte`, `src/lib/admin/tidy-controller.svelte.ts`, `src/tests/component/EditDesk.test.ts`, `src/tests/component/edit-page-zen.test.ts`
Exempt: `src/tests/**`
Parent: none
Launch: Sonnet at medium

Minutes: 80, time clause 160. #660: the edit form holds two always-mounted hidden submit buttons: a
default Save first, so Enter still saves, then Publish with the publish `formaction`. The chord
submits through the hidden Publish when both visible ones are unmounted, and its guard stays. #661: `ontoggledetails` takes an origin, the More actions item passes its
trigger, and closing returns focus there. #658: the four `{#key entryKey}` comments name
`CairnAdmin.svelte`'s keyed mount, and the two tidy doc comments say the chip returns while the
body still matches the tidy's result. Edits assertions in: `EditDesk.test.ts`, where the Details
call now takes an origin.

```text
Load `cairn-pass`. Build task fixes-zen of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #660 | titles 'publishes from the keyboard under zen' (posts `?/publish`) and (pin) 'does nothing from the keyboard under zen when there is nothing to publish' grep to 1 under src/tests | 0 | 1 each |
| 2 | #660 Enter | title 'saves, never publishes, on Enter in a Details field under zen' (posts `?/save`) | 0 | 1 |
| 3 | #661 | title 'returns focus to More actions when Details closes below sm' | 0 | 1 |
| 4 | #658 | `git grep -n "{#key entryKey}" -- src/lib/admin \| wc -l`; `git grep -n CairnAdmin.svelte -- src/lib/admin/DetailsPanel.svelte src/lib/admin/ShareLinkPanel.svelte src/lib/admin/RepeatableField.svelte \| wc -l`; `grep -c "until the next edit" src/lib/admin/tidy-controller.svelte.ts`; `grep -c "still matches the tidy's result"` on the same file | 4; 0; 1; 0 | 0; 4; 0; 2 |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-zen --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Say the delete refusal in one place, keep an acronym's case, and share the page-restore reset

Name: fixes-refusal
Tier: show
Files: `src/lib/admin/refusal.ts`, `src/lib/admin/page-restore.ts`, `src/lib/admin/DeleteDialog.svelte`, `src/lib/admin/RenameDialog.svelte`, `src/lib/admin/edit-submit.svelte.ts`, `src/tests/unit/refusal-text.test.ts`, `src/tests/component/DeleteDialog.test.ts`, `src/tests/component/RenameDialog.test.ts`, `src/tests/unit/page-restore.test.ts`, `skills/cairn-building-admin-screens/references/exemplar-kit.md`, `skills/cairn-extending-a-site/references/content-model.md`, `templates/waymark/.claude/skills/cairn-building-admin-screens/references/exemplar-kit.md`, `templates/waymark/.claude/skills/cairn-extending-a-site/references/content-model.md`
Exempt: `src/tests/**`, `templates/waymark/.claude/skills/**`
Parent: none
Launch: Sonnet at medium

Minutes: 75, time clause 150. #674: `refusal.ts` builds every count phrase the admin shows for a
blocked delete, and `DeleteDialog.svelte` builds none; no word an editor reads changes. The
server's `Cannot delete` text is a developer contract and stays. `exemplar-kit.md` shows "1 entry
now links to it.", and `content-model.md:177` says "entries", as the server does. #675: the noun
keeps a word written in capitals. `deleteRefusalText` keeps its signature, so
`edit-notices.svelte.ts` doesn't change. #665: `page-restore.ts` exports one function that adds
and removes a `pageshow` listener and runs the caller's reset when the caller's condition holds.
The five hits move onto it: `DeleteDialog.svelte:76` on any `pageshow`, as today, and
`RenameDialog.svelte:70`, `edit-submit.svelte.ts:265` and `:268`, and `refusal.ts:48` on
`persisted`. Nothing an editor sees changes. Edits assertions in: none.

```text
Load `cairn-pass`. Build task fixes-refusal of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #674 | `grep -nE "single \? .links. : .link.\|single \? .entry. : .entries." src/lib/admin/DeleteDialog.svelte \| wc -l`; in exemplar-kit.md `grep -c "1 page now links to it"` and `grep -c "1 entry now links to it"`; `grep -c "N pages link to it" skills/cairn-extending-a-site/references/content-model.md` | 2; 1, 0; 1 | 0; 0, 1; 0 |
| 2 | Same words | (pin) 'shows a blocked delete in the same words for one link and for two'; `git diff <base>...HEAD -- src/tests/component/DeleteDialog.test.ts \| grep -c '^-[^-]'` | 0; - | 1; 0 |
| 3 | #675 | titles 'keeps an acronym such as FAQ in capitals in the refusal', 'asks to delete this FAQ in capitals' | 0 | 1 each |
| 4 | #665 | `git grep -nE "onpageshow\|'pageshow'" -- src/lib/admin ':!src/lib/admin/page-restore.ts' \| wc -l`; titles 'runs a reset only when its condition holds' and (pin) 'resets the delete dialog on any pageshow' | 5; 0 | 0; 1 each |
| 5 | Signature | `git diff --quiet <base>...HEAD -- src/lib/admin/edit-notices.svelte.ts` | - | exit 0 |
| 6 | Template | `npm run emit:template -- --check` | exit 0 | exit 0 |
| 7 | Guards | the test guard and the pixel guard | - | hold |
| 8 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 9 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 10 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 11 | CI | `gh pr checks <n>` | - | exit 0 |
| 12 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-refusal --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Stop a refused delete from reopening, and pass the opener to two media dialogs

Name: fixes-library
Tier: show
Files: `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/MediaHeroField.svelte`, `src/lib/admin/MediaFigureControl.svelte`, `src/tests/component/CairnMediaLibrary.test.ts`, `src/tests/component/MediaHeroField.test.ts`, `src/tests/component/MediaFigureControl.test.ts`
Exempt: `src/tests/**`
Parent: fixes-hold
Launch: Sonnet at medium

Minutes: 70, time clause 140. #664: the form-failure effect remembers the `form` it handled in a
plain variable and skips it, so a refresh never reopens a cancelled refusal. #673: the row and
slide-over Delete buttons and the hero picker pass the clicked button to `open`. #686: each alt
status span drops its `aria-label` and gains an `sr-only` "Alt text: " before its visible words.
Edits assertions in: none.

```text
Load `cairn-pass`. Build task fixes-library of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #664 | title 'keeps a cancelled delete refusal closed when the assets refresh' greps to 1 under src/tests | 0 | 1 |
| 2 | #673 | `grep -c "deleteDialog?.open()" src/lib/admin/CairnMediaLibrary.svelte`; `grep -c "dialog?.open()" src/lib/admin/MediaHeroField.svelte`; `grep -c "open(null)"` on both; titles 'returns focus to the row Delete button', 'returns focus to the slide-over Delete button', 'returns focus to the hero picker button', each clicking by script so the button holds no focus, as Safari leaves it | 2; 2; 0, 0; 0 | 0; 0; 0, 0; 1 each |
| 3 | #686 | `grep -c 'aria-label="Alt text:' src/lib/admin/MediaFigureControl.svelte`; title 'names the alt status with its visible words' | 2; 0 | 0; 1 |
| 4 | Guards | the test guard and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 6 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 7 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
| 9 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-library --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Drop a media preview that lands after its dialog closed, and post with a manual redirect

Name: fixes-posts
Tier: show
Files: `src/lib/admin/MediaAltFillDialog.svelte`, `src/lib/admin/MediaReplaceDialog.svelte`, `src/lib/admin/MediaBulkDeleteDialog.svelte`, `src/lib/admin/MediaOrphanTools.svelte`, `src/tests/component/media-preview-stale.test.ts`, `src/tests/component/MediaReplaceDialog.test.ts`, `src/tests/component/CairnMediaLibrary.test.ts`, `src/tests/component/media-expired-session.test.ts`
Exempt: `src/tests/**`
Parent: fixes-library
Launch: Sonnet at medium

Minutes: 60, time clause 120. #659: the Replace close path advances its arbiter. The Alt dialog already
drops a late answer, since its `open()` advances its arbiter, so its close path stays and its test
is a pin. The five media posts pass `redirect: 'manual'`, so an expired session no longer fetches
the sign-in page, and each dialog shows the failure it shows today, in the same words. Edits
assertions in: none.

```text
Load `cairn-pass`. Build task fixes-posts of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #659 | titles 'drops a replace preview that lands after the dialog closed and reopened' and (pin) 'drops an alt preview that lands after the dialog closed' grep to 1 under src/tests | 0 | 1 each |
| 2 | Redirect | `for f in MediaAltFillDialog MediaBulkDeleteDialog MediaOrphanTools MediaReplaceDialog; do grep -c "redirect: 'manual'" src/lib/admin/$f.svelte; done`; title 'sends each of the five media posts with a manual redirect', reading each post's `init.redirect` | 0 0 0 0; 0 | 1 1 2 1; 1 |
| 3 | Expired session | title 'fetches no sign-in page and shows the same failure for an expired session in each media dialog': one fetch per post, none to `/admin/login` | 0 | 1 |
| 4 | Guards | the test guard and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 6 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 7 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
| 9 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-posts --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Fix the bulk delete's rendering and the disabled Purge, and size the edit screen's small controls

Name: fixes-pixels
Tier: show
Files: `src/lib/admin/MediaBulkDeleteDialog.svelte`, `src/lib/admin/MediaOrphanTools.svelte`, `src/lib/admin/EditNotices.svelte`, `src/lib/admin/EditDetails.svelte`, `src/tests/component/EditNotices.test.ts`, `src/tests/component/EditDetails.test.ts`, `src/tests/component/media-dialog-render.test.ts`, `examples/showcase/e2e/admin-visual.spec.ts-snapshots/*.png`
Exempt: `src/tests/**`, `examples/showcase/e2e/admin-visual.spec.ts-snapshots/*.png`
Parent: fixes-posts
Launch: Opus at medium

Minutes: 85, time clause 170. #657: the bulk delete reads "skipped. Each one", its three lists
take `p-0`, and Purge becomes `btn btn-sm btn-error`, so daisyUI draws it disabled. #668: the four
`btn-xs` controls in `EditNotices.svelte` and `EditDetails.svelte` take `btn-sm`, and Sign in
gains an `sr-only` "(opens in a new tab)". Every class used ships already, so the sheet doesn't
change. Six baselines are expected to move, each `-linux.png`: `admin-dialog-bulk-delete`,
`admin-dialog-orphan`, `admin-edit-banner-advisory`, `admin-edit-banner-broken-links`,
`admin-edit-details-1440`, and `admin-edit-details-390`. Edits assertions in: none. Baselines
regenerate on CI by `gh workflow run e2e.yml --ref <branch> -f update_snapshots=true`,
then `git pull --ff-only` and one closing commit; the review runs after it.

```text
Load `cairn-pass`. Build task fixes-pixels of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit. SHOTS is examples/showcase/e2e/admin-visual.spec.ts-snapshots.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #657 | `grep -c "skipped. {/if}Each" src/lib/admin/MediaBulkDeleteDialog.svelte`; `grep -c "bg-\[var(--color-error)\]" src/lib/admin/MediaOrphanTools.svelte`; `grep -c "btn btn-sm btn-error"` on the same file; titles 'reads skipped and Each as two sentences', 'sets no padding on the skipped and failed lists', 'renders Purge disabled when nothing is chosen' (`disabled`, and its computed background is the compiled sheet's disabled `btn-sm`) | 1; 3; 0; 0 | 0; 0; 1; 1 each |
| 2 | #668 | `grep -c btn-xs src/lib/admin/EditNotices.svelte src/lib/admin/EditDetails.svelte`; `grep -c btn-sm` on the same files; title 'says that Sign in opens a new tab' | 3 and 1; 0 and 1; 0 | 0 and 0; 3 and 2; 1 |
| 3 | Baselines | `git diff --name-only <base>...HEAD -- SHOTS \| grep -vcE 'admin-dialog-(bulk-delete\|orphan)\|admin-edit-banner-(advisory\|broken-links)\|admin-edit-details-(1440\|390)'` prints 0, or each extra file differs only in the ⌘K hint by the verifier's verdict; each changed file is named in the pull request with `standards:visual-verifier`'s verdict | - | 0 |
| 4 | Sheet | `git diff --quiet <base>...HEAD -- scripts/build/admin-css.input.css src/tests/unit/fixtures/admin-sheet-inventory.txt` | - | exit 0 |
| 5 | Guards | the test guard | - | holds |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 9 | CI | `gh pr checks <n>` on a commit the session pushed | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-pixels --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Make the bounded install wait for the dpkg lock before its retry

Name: fixes-ci
Tier: ask
Files: `.github/actions/bounded-install/action.yml`, `src/tests/unit/bounded-install.test.ts`
Parent: fixes-posts
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. #632: the logged run's `apt-get` sat stalled
in its download for the whole attempt, under `sudo`, which the timeout's kill doesn't reach. For a
command that holds `--with-deps` only, the action writes `DPkg::Lock::Timeout "60";` to
`/etc/apt/apt.conf.d/` before attempt 1 and logs that it did. Before the retry it ends any
`apt-get` (`sudo pkill -x apt-get`, then `-KILL`) and runs `sudo dpkg --configure -a`, inside a
30-second bound, each tolerating no match or a failure under the step's `bash -eo pipefail`. The
wait before the retry drops from 60 seconds to 30, so the worst case stays inside the callers'
`timeout-minutes: 22`, and no workflow file changes. The comment cites run 48145201542 and the apt
option. No container runs: a local reproduction was refused on 2026-12-08. Edits assertions in:
none.

```text
Load `cairn-pass`. Build task fixes-ci of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #632 | in .github/actions/bounded-install/action.yml: `grep -cE "pkill.*apt-get"`; `grep -c "dpkg --configure -a"`; `grep -c "DPkg::Lock::Timeout"`; `grep -c "sleep 60"` | 0; 0; 0; 1 | 1 or more; 1 or more; 1 or more; 0 |
| 2 | Retry path | titles 'ends a lingering apt-get and retries a stalled playwright install', 'retries when pkill finds no apt-get and dpkg --configure fails', 'runs no apt cleanup for an npm install', 'writes the dpkg lock wait before the first attempt' grep to 1 in src/tests/unit/bounded-install.test.ts; each runs the action's `run` script under `bash -eo pipefail` with stub commands on `PATH` | 0 | 1 each |
| 3 | Budget | the action's comment sums the worst case under 22 minutes; `git diff --quiet <base>...HEAD -- .github/workflows` | - | exit 0 |
| 4 | Lint | `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts src/tests/unit/bounded-install.test.ts` | exit 0, no second file | exit 0 |
| 5 | Log | the `e2e` log on the pull request shows the lock-wait line before attempt 1 | - | shown |
| 6 | Guards | the test guard and the pixel guard | - | hold |
| 7 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Draw the site glyph once, and give the icon stroke one token

Name: fixes-glyphs
Tier: show
Files: `src/lib/admin/SiteGlyphIcon.svelte`, `src/lib/admin/ComponentInsertDialog.svelte`, `src/lib/admin/IconPicker.svelte`, `src/lib/admin/cairn-admin.css`, `src/lib/admin/editor-folding.ts`, `scripts/build/admin-css.input.css`, `src/tests/unit/icon-scale.test.ts`, `src/tests/unit/fixtures/admin-sheet-inventory.txt`, `src/tests/component/ComponentInsertDialog.test.ts`, `src/tests/component/IconPicker.test.ts`, `src/tests/component/SiteGlyphIcon.test.ts`, `src/tests/component/icon-stroke.test.ts`
Exempt: `src/tests/**`
Parent: fixes-zen
Launch: Sonnet at medium

Minutes: 70, time clause 140. #688: `SiteGlyphIcon.svelte` draws a site's glyph from its path at a
size on the scale, and both dialogs use it, so `icon-scale.test.ts` names two fewer inline SVGs.
#687: `cairn-admin.css` declares `--cairn-icon-stroke: 1.75` and the Lucide rule reads it. The
fold chevron carries the class that rule matches, so its stroke comes from CSS and no SVG
attribute names it. #666: the two comments name `EditActionBar.svelte`
and `EditDesk.svelte`. The token is a new public CSS property, so `## Changelog` names it. Edits assertions in:
`icon-scale.test.ts`, its list of named inline SVGs.

```text
Load `cairn-pass`. Build task fixes-glyphs of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #688 | `grep -rn "<svg" src/lib/admin/ComponentInsertDialog.svelte src/lib/admin/IconPicker.svelte \| wc -l`; `npx vitest run --project unit src/tests/unit/icon-scale.test.ts` | 2; exit 0 | 0; exit 0 |
| 2 | #687 | `grep -c "stroke-width: 1.75" src/lib/admin/cairn-admin.css`; `grep -c cairn-icon-stroke` on the same file; `grep -c "setAttribute('stroke-width'" src/lib/admin/editor-folding.ts`; title 'draws a Lucide icon and the fold chevron at the token stroke', reading each computed `stroke-width` as 1.75px | 1; 0; 1; 0 | 0; 2 or more; 0; 1 |
| 3 | #666 | in src/lib/admin/cairn-admin.css: `grep -c EditPage.svelte`; `grep -c EditActionBar.svelte`; `grep -c EditDesk.svelte` | 2; 0; 0 | 0; 1 or more; 1 or more |
| 4 | Guards | the test guard and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 6 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 7 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
| 9 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-glyphs --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Announce the insert form's required message, and name the refused fields

Name: fixes-insert
Tier: show
Files: `src/lib/admin/ComponentForm.svelte`, `src/lib/admin/ComponentInsertDialog.svelte`, `src/lib/admin/IconPicker.svelte`, `src/tests/component/ComponentForm.test.ts`, `src/tests/component/ComponentInsertDialog.test.ts`, `src/tests/component/IconPicker.test.ts`
Exempt: `src/tests/**`
Parent: fixes-glyphs
Launch: Opus at medium

Minutes: 85, time clause 170. #678: the form holds one polite status region, present and empty at
load, that carries each "is required" message as it appears; the form's one alert still covers a
refused submit. #679: a refused repeatable slot marks its empty item inputs invalid and ties them
to the message; `IconPicker`'s radiogroup takes `aria-invalid` when refused; the alert reads
"Check the fields that show an error:" and then the refused labels. #677: the
`ComponentInsertDialog` comment names the status region. Edits assertions in:
`ComponentForm.test.ts`, the alert's words.

```text
Load `cairn-pass`. Build task fixes-insert of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #678 | `grep -c 'role="status"' src/lib/admin/ComponentForm.svelte`; titles 'renders the status region empty at load', 'announces a required message as it appears' | 0; 0 | 1; 1 each |
| 2 | #679 | titles 'marks the empty items of a refused repeatable slot invalid', 'marks a refused icon field invalid', 'names the refused fields in the form alert' | 0 | 1 each |
| 3 | #677 | `grep -c 'per-field role="alert"' src/lib/admin/ComponentInsertDialog.svelte` | 1 | 0 |
| 4 | Words | `register-check` read the alert and the status text; the pull request quotes its verdict | - | quoted |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-insert --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Bring the engine skills up to date with the shell, the icons, and the release steps

Name: fixes-skills
Tier: ask
Files: `.claude/skills/cairn-writing-engine-code/references/code-idioms.md`, `.claude/skills/cairn-following-admin-design/references/admin-design-system.md`, `.claude/skills/cairn-writing-engine-code/SKILL.md`, `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`, `.claude/skills/cairn-proving-setup/SKILL.md`, `.claude/skills/cairn-releasing/SKILL.md`, `ROADMAP.md`
Parent: fixes-insert
Launch: Sonnet at medium

Minutes: 60, time clause 120. Build #670, #677's design-system half, #689, #576, #371, and #372 as
their items say. The design system's `holdOpen` line follows #663, its icon list #688, and its
stroke recipe #687, each only where `main` at `<base>` holds that change. #565 and #552 share
`durable-gotchas.md` and stay out.

```text
Load `cairn-pass`. Build task fixes-skills of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit. DS is .claude/skills/cairn-following-admin-design/references/admin-design-system.md.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #670 | `grep -c 'dialog class="modal"' .claude/skills/cairn-writing-engine-code/references/code-idioms.md` | 1 | 0 |
| 2 | #677, #689 | `grep -c 'inline .role="alert". message' DS`; `awk '/^## Icons/,/^## Voice/' DS \| grep -c aria-hidden`; the same with `aria-label` | 1; 0; 0 | 0; 1 or more; 1 or more |
| 3 | #576 | `grep -c "pass dimension" ROADMAP.md`; `grep -c "in the same pass" .claude/skills/cairn-writing-engine-code/SKILL.md`; `grep -c "write it to STATUS" .claude/skills/cairn-proving-setup/SKILL.md`; `grep -c "ruling 10"` and `grep -c "five naive runs"` on .claude/skills/cairn-releasing/SKILL.md | 1; 1; 1; 1; 1 | 0; 0; 0; 0; 0 |
| 4 | #371 | `grep -c durable-gotchas .claude/skills/cairn-releasing/SKILL.md`; `grep -c 'node_modules/\$app' .claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` | 0; 0 | 1 or more; 1 or more |
| 5 | #372 | `awk '/^## 6\. Cut the candidate/,/^## 7\./' .claude/skills/cairn-releasing/SKILL.md \| grep -cE '^[0-9]+\. .*dependency-upgrade'`; that step states when it is skipped | 0 | 1 |
| 6 | Follows code | each design-system line on `holdOpen`, the site glyph, and the stroke matches `main` at <base>; `standards:diff-reviewer` checked each | - | checked |
| 7 | Guards | the test guard and the pixel guard | - | hold |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Show a late create error, reset an emptied list's page, and keep the drawer open

Name: fixes-list
Tier: show
Files: `src/lib/admin/ConceptList.svelte`, `src/lib/admin/CairnAdminShell.svelte`, `src/tests/component/ConceptList.test.ts`, `src/tests/component/CairnAdminShell.test.ts`
Exempt: `src/tests/**`
Parent: fixes-refusal
Launch: Opus at medium

Minutes: 85, time clause 170. #652: the three `?? data.label` fallbacks go. #671: a create `error`
that lands after its dialog closed shows in the list's error banner and is announced. Between a
delete refusal and a late create message, the later arrival leads the banner and the
announcement, and the live region never repeats an older message. #676: a list that empties and
grows back opens on page 1, with no effect. #672: the pathname effect closes the drawer and both
dialogs under `untrack`, so a dialog ref that rebinds closes nothing. Edits assertions in:
`ConceptList.test.ts`, the late-create banner.

```text
Load `cairn-pass`. Build task fixes-list of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #652 | `grep -c "singular ?? " src/lib/admin/ConceptList.svelte` | 3 | 0 |
| 2 | #671 | titles 'shows a create error that lands after the dialog closed', 'leads with the later of a delete refusal and a late create message', 'does not announce an older late message again' grep to 1 under src/tests | 0 | 1 each |
| 3 | #676 | title 'opens the first page when an emptied list grows back'; effects in ConceptList.svelte, counted with comment lines removed, no more than at <base> | 0; 1 | 1; 1 or fewer |
| 4 | #672 | title 'keeps the mobile drawer open when the publish-all dialog mounts' | 0 | 1 |
| 5 | Guards | the test guard and the pixel guard | - | hold |
| 6 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 7 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 8 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 9 | CI | `gh pr checks <n>` | - | exit 0 |
| 10 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-list --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Fix the release's doc items

Name: fixes-docs
Tier: show
Files: `MIGRATION-NOTES.md`, `SECURITY.md`, `docs/admin/is-it-working.md`, `docs/admin/setup-reference.md`, `skills/cairn-extending-a-site/references/public-routes.md`, `skills/cairn-building-admin-screens/references/sidebar-and-access.md`, `templates/waymark/.claude/skills/cairn-extending-a-site/references/public-routes.md`, `templates/waymark/.claude/skills/cairn-building-admin-screens/references/sidebar-and-access.md`
Exempt: `templates/waymark/.claude/skills/**`
Parent: fixes-list
Launch: Opus at medium

Minutes: 75, time clause 150. Load `cairn-writing-docs`, and a fresh `docs-fact-checker` reads the
changed lines. Build #596, #651 (from the text in `76bd58eff`), #556, and #359 as their items
say. #596 keeps the site-record steps without the `cairn doctor` step and puts one note on the
removal where the Go paragraphs were. #559: drop line 5 of `setup-reference.md`, which names a
generator that no longer exists.
#680: add `register-check`'s sentence to `sidebar-and-access.md`.

```text
Load `cairn-pass`. Build task fixes-docs of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit. U is `awk '/^## Unreleased/,/^## 0.99.0-rc.4/' MIGRATION-NOTES.md`, piped into each grep.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #596 | U, then `grep -cE "CAIRN_PLAIN\|CAIRN_CF_SETUP_TOKEN\|prebuilt binary"`, `grep -c "draw a new layout"`, `grep -c 'Run `cairn doctor`'`, `grep -c "The Go tool is removed"`, `grep -c config.site-record` | 3; 1; 1; 0; 2 | 0; 0; 0; 1; 1 or more |
| 2 | #651 | `grep -c "Each section covers one check" docs/admin/is-it-working.md`; `sed -n 1,12p docs/admin/is-it-working.md \| grep -c '#fix-what-the-error-message-names'` | 1; 0 | 0; 1 |
| 3 | #559, #556 | `grep -c "make reference" docs/admin/setup-reference.md`; in public-routes.md `grep -c "Workers Builds"`, `grep -c "Setup writes both values"`, `grep -c redeploy`; the fact-checker confirms the bullet is split | 1; 1, 1, 1 | 0; 0, 0, 1 or more |
| 4 | #359 | `grep -c "geoff-login@907.life" SECURITY.md`; `grep -c "glw@907.life" SECURITY.md` | 1; 0 | 0; 1 |
| 5 | #680 | `grep -c "also titles the menu screen" skills/cairn-building-admin-screens/references/sidebar-and-access.md` | 0 | 1 |
| 6 | Docs | `npm run check:docs-gate` and `npm run emit:template -- --check`; the fact-checker's verdict is quoted | exit 0; exit 0 | exit 0 |
| 7 | Guards | the test guard and the pixel guard | - | hold |
| 8 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md \| wc -l` | - | 0 |
| 9 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 10 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 11 | CI | `gh pr checks <n>` | - | exit 0 |
| 12 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-docs --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Refuse a cross-origin URL in the admin's request helper

Name: fixes-origin
Tier: ask
Files: `src/lib/admin/client-action.ts`, `src/tests/unit/client-action.test.ts`
Parent: fixes-docs
Launch: Opus at medium

Minutes: 70, time clause 140. `standards:web-auth-security-reviewer` reads it, and the live admin
smoke runs on port 8802. #653: `sendAdminRequest` resolves the URL against the page and rejects,
sending nothing, when its origin differs. `postAdminAction` answers that as `{ ok: false }`, so a
caller shows its usual failure. Every caller passes a same-origin path today, so nothing an editor
sees changes.

```text
Load `cairn-pass`. Build task fixes-origin of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #653 | titles 'refuses a URL on another origin and sends nothing', 'sends a relative URL and a same-origin absolute URL', 'answers a refused origin as a miss' grep to 1 in src/tests/unit/client-action.test.ts | 0 | 1 each |
| 2 | Smoke | the live admin smoke passes on port 8802 with one media-library scan; its transcript is in the pull request | - | pass |
| 3 | Guards | the test guard and the pixel guard | - | hold |
| 4 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Give the Editors and Tags controls their visible names, and fix the Tags empty state

Name: fixes-names
Tier: show
Files: `src/lib/admin/ManageEditors.svelte`, `src/lib/admin/VocabularyAdmin.svelte`, `src/lib/admin/NavTree.svelte`, `src/lib/admin-toolkit/ListToolbar.svelte`, `src/tests/component/ManageEditors.test.ts`, `src/tests/component/vocabulary-admin.test.ts`, `src/tests/component/NavTree.test.ts`, `src/tests/component/ListToolbar.test.ts`, `src/tests/component/settings-pending.test.ts`, `src/tests/component/reproductions-stories.test.ts`
Exempt: `src/tests/**`
Parent: fixes-refusal
Launch: Sonnet at medium

Minutes: 80, time clause 160. #681: the names read "Make editor, Ada Lovelace" (or "Make owner,
..."), "Change role, Ada Lovelace", and "Add to list, <tag>". #683: a repeat Editors success is
announced again through `reannounce.svelte.ts`, and `aria-busy` sits on the pending button only.
#684: Tags passes `headingLevel="h2"` to `EmptyState`, and under `forced-colors: active` the
toolbar sets `forced-color-adjust: none` with `Canvas` and `CanvasText` for its fill and shadow.
#680: the list label adds "items" only when the label lacks it, and the saved message drops a
label's final period. Edits assertions in: `ManageEditors.test.ts`, `settings-pending.test.ts`,
`reproductions-stories.test.ts`, and `NavTree.test.ts`, for the names, `aria-busy`, and labels.

```text
Load `cairn-pass`. Build task fixes-names of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #681 | `git grep -n "Toggle role for" -- src \| wc -l`; titles 'names each Editors button with its visible text first', 'names Add to list with its visible text first' | 7; 0 | 0; 1 each |
| 2 | #683 | titles 'announces a second Editors success', 'marks only the pending Editors button busy' | 0 | 1 each |
| 3 | #684 | `grep -c 'headingLevel="h2"' src/lib/admin/VocabularyAdmin.svelte`; `awk '/forced-colors/,/}/' src/lib/admin-toolkit/ListToolbar.svelte \| grep -cE 'forced-color-adjust: none\|Canvas'` | 0; 0 | 1; 3 |
| 4 | #680 | titles 'says Menu items once for a label that ends in items', 'drops a final period from the saved message' | 0 | 1 each |
| 5 | Words | `register-check` read the four names; the pull request quotes its verdict | - | quoted |
| 6 | Guards | the test guard and the pixel guard | - | hold |
| 7 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 8 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 9 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 10 | CI | `gh pr checks <n>` | - | exit 0 |
| 11 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-names --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Keep focus on a pending save, and send one request

Name: fixes-pending
Tier: show
Files: `src/lib/admin/NavTree.svelte`, `src/lib/admin/VocabularyAdmin.svelte`, `src/lib/admin/CairnTidySettings.svelte`, `src/lib/admin/ManageEditors.svelte`, `src/tests/component/settings-pending.test.ts`, `src/tests/component/NavTree.test.ts`, `src/tests/component/vocabulary-admin.test.ts`, `src/tests/component/tidy-settings.test.ts`, `src/tests/component/ManageEditors.test.ts`
Exempt: `src/tests/**`
Parent: fixes-names
Launch: Opus at medium

Minutes: 80, time clause 160. #682: Save on Navigation, Tags, and Tidy settings, and the Editors
row and Add buttons, take `aria-disabled="true"` while pending in place of `disabled`, and keep
focus. Since `aria-disabled` blocks no click or Enter, each submit handler cancels a submit while
its request runs, so a second press sends nothing. Removing a row that isn't the last moves focus
to the row that took its place. The signed-in editor's row keeps native `disabled`. Edits assertions in:
`settings-pending.test.ts` and the four screen tests, where native `disabled` becomes
`aria-disabled`.

```text
Load `cairn-pass`. Build task fixes-pending of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #682 native | `git grep -nE '(^\|[^-])disabled=\{[^}]*(busy\|saving\|pending\|submitting\|isSaving)' -- src/lib/admin/NavTree.svelte src/lib/admin/VocabularyAdmin.svelte src/lib/admin/CairnTidySettings.svelte src/lib/admin/ManageEditors.svelte \| wc -l`; title 'leaves every pending button without a native disabled attribute', reading all five while pending | 7; 0 | 0; 1 |
| 2 | One request | titles 'Navigation: a second Save while pending sends nothing', 'Tags: a second Save while pending sends nothing', 'Tidy settings: a second Save while pending sends nothing', 'Editors: a second row action while pending sends nothing', 'Editors: a second Add while pending sends nothing'; each presses by click and by Enter and counts one request | 0 | 1 each |
| 3 | Focus | titles 'keeps focus on Save while it is pending', 'moves focus to the next row when a middle row is removed' | 0 | 1 each |
| 4 | Guards | the test guard and the pixel guard | - | hold |
| 5 | Files | `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md \| wc -l` | - | 0 |
| 6 | Review | the task-score's `reviewedSha` equals `git rev-parse HEAD` at ready | - | equal |
| 7 | Body | `gh pr view <n> --json body --jq .body \| grep -cE '^#+ *(For Geoff\|Before merge)'` | 1 on #328 | 0 |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
| 9 | Show, last | `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-08-fixes-spec.md --task fixes-pending --dry-run` | fail body, files, size on #328 | pass review, body, files, size, current |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Name the cause of a stale settings save, and log it

Name: fixes-stale
Tier: ask
Files: `src/lib/sveltekit/content-routes-settings.ts`, `src/lib/sveltekit/nav-routes.ts`, `src/lib/log/events.ts`, `scripts/checks/api-surface.md`, `skills/cairn-extending-a-site/references/log-events.md`, `templates/waymark/.claude/skills/cairn-extending-a-site/references/log-events.md`, `skills/cairn-extending-a-site/references/debug.md`, `templates/waymark/.claude/skills/cairn-extending-a-site/references/debug.md`, `docs/admin/troubleshooting.md`, `docs/editors/manage-your-tag-vocabulary.md`, `docs/editors/when-something-goes-wrong.md`, `src/tests/unit/settings-save-version.test.ts`, `src/tests/unit/nav-routes-save.test.ts`, `src/tests/unit/log-events-table.test.ts`, `src/tests/unit/settings-save-refused-log.test.ts`
Parent: fixes-pending
Launch: Opus at medium

Minutes: 90, time clause 180. A data path: `standards:web-auth-security-reviewer` reads it, and no
check or commit changes. #654: the stale sentence reads "Someone else saved a change here after
you opened this page. Reload to see it. Reloading clears your edits." #655: that refusal logs
`commit.refused` at warn with `reason: 'stale'` and the commit fields. #656: a post whose version
is `unread` gets a separate sentence, drafted through `register-check`, and logs `config.unread`.
Both events get rows in `log-events.md`, in `debug.md`'s table, and in `troubleshooting.md`'s
settings-save events. The three component tests that pass an older sentence as a fixture stay as
they are. Edits assertions in: `settings-save-version.test.ts` and `nav-routes-save.test.ts`, the
unread case.

```text
Load `cairn-pass`. Build task fixes-stale of docs/internal/plans/2026-12-08-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | #654 | `git grep -n "Someone else changed these settings" -- src/lib docs/editors \| wc -l`; `git grep -n "Someone else saved a change here after you opened this page" -- src/lib docs/editors \| wc -l` | 2; 0 | 0; 2 or more |
| 2 | #655, #656 | `grep -cE "commit\.refused\|config\.unread" src/lib/log/events.ts skills/cairn-extending-a-site/references/log-events.md`; titles 'logs a stale settings refusal as commit.refused', 'refuses a save from a screen that could not read the config in its own words', 'logs that refusal as config.unread' | 0 and 0; 0 | 2 and 2 or more; 1 each |
| 3 | Debug pages | `grep -cE "commit\.refused\|config\.unread" skills/cairn-extending-a-site/references/debug.md docs/admin/troubleshooting.md` | 0 and 0 | 2 or more and 2 or more |
| 4 | No check change | `git diff <base>...HEAD -- src/lib/sveltekit \| grep -cE '^[+-].*(postedVersionIsCurrent\|siteConfigSectionVersion\|backend\.commit)\('` | - | 0 |
| 5 | Fixtures | `git diff --quiet <base>...HEAD -- src/tests/component` | - | exit 0 |
| 6 | Surface | `npm run check:surface`, `npm run check:docs-gate`; register-check and a fresh `docs-fact-checker` verdict are quoted | exit 0; exit 0 | exit 0 |
| 7 | Guards | the test guard and the pixel guard | - | hold |
| 8 | CI | `gh pr checks <n>` | - | exit 0 |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

1. In the `editor-chain` session, which reads `blocked`, type `/exit`.
2. From the main checkout, start your chain session with `claude-as chain`. This spec and its
   research file are already on `main` with `Status: approved`. The session runs the launch checks
   and the usage read, then arms:

   ```text
   /loop 15m Run one chain tick for docs/internal/plans/2026-12-08-fixes-spec.md, by building-from-specs "Chains".
   ```

`fixes-token`, `fixes-hold`, `fixes-zen`, and `fixes-refusal` launch at the first tick. The last
task is ready about seven hours in at the measured rate, and nine at p90.

## Backlog edits and the closeout

The scoped sweep's verdicts, applied in your closeout pull request after the last merge:

- Archive #293, #292, #545, #544, and #542 (landed in round `editor`), #662 (landed in
  `e131ff315`), #667 (already holds, research section 1), and every item a merged task built.
- Remove the `surface` heading and its line in the milestone list.
- Keep #685 as a trigger: a baseline that fails at 768 on the ⌘K hint alone.
- Reword #658 to its two unbuilt halves. Keep #558, #637, #565, and #552.
- File each pull request's `## Findings outside the task`.
- Write each pull request's `## Changelog` under `## Unreleased`, and a `MIGRATION-NOTES.md` note
  for any `Consumers must:` line other than `nothing.`.

No full sweep is due.

## Items not built

#558: no small edit leaves the roadmap's Go-tool paragraph true. #685: no cause and no
reproduction. #658's hop-during-save and `bindEditorGrant` halves: no failing check. #667 and
#662 already hold, and the five `surface` items landed.

## Calls Claude made

- #643 is Ask, though its paths allow Show, because it changes the fence on the dev handle's
  owner-session bypass. It rides with #638 and #639 under one security review.
- #643's range is `^0.99.0-0 || ^1.0.0-0` with a load-time refusal, since no published engine
  exports the flag and `>=0.99.0` refuses the `gate` snapshots.
- #639 drops `token` from the link, so an editor requests a new link over HTTPS.
- #663 uses `closedby` plus the existing cancel hold, not a reopen on close. On Safari before
  27.3 the attribute is unknown, and a second Escape still closes a held dialog there.
- #656's event is named `config.unread`, beside `config.invalid` and `config.missing`.
- #674 leaves the server's `Cannot delete` text alone: sites read it, and `check:layers` bars
  `sveltekit` from importing `admin`.
- #681's names put the visible text first, for WCAG 2.5.3.
- #684's forced-colors rule keeps the shadow in system colors, with no new markup.
- The probes ran as one throwaway test file, deleted after.
- #656's sentence is drafted by its task through `register-check`, since your ruling quotes only
  #654's.
- #668's Sign in gains hidden text, not visible text, so the editors' page step stays true.
- #665's helper is a new `page-restore.ts`, and #680's cosmetic half joins `fixes-names`.
- #659's manual redirect keeps each dialog's failure words, so no editor-facing copy changes. The
  fix and its revert proof cover Replace; the Alt test is a pin.
- #632 cleans up apt only for a `--with-deps` install, tolerates a no-match `pkill` and a failed
  `dpkg --configure -a` under `bash -eo pipefail`, and takes its 30 seconds out of the retry
  wait, so the step stays inside `timeout-minutes: 22`. A stubbed shell test runs the retry path,
  since green CI never does.
- #660's hidden default Save goes first, so Enter under zen saves. Its row presses Enter in a
  Details field, because the title isn't mounted under zen (`EditPage.svelte:747`).
- #638's record keeps its `error` field name, so two pages stay true unedited.
- #665's helper takes each listener's condition, so the delete dialog's reset is unchanged.
- #656's events also get rows in `debug.md` and `troubleshooting.md`; no task beside it lists
  either.
- The revert rule and the "Edits assertions in" list hold every test row to a failing run.
- New tests go in named files, so no process name enters the test tree.
- No decision record: #663 sits inside record 0006, and the changelog move is process.
- The peak is five for 40 to 65 minutes, at the Ask leaves' launches. Every other placement of
  `fixes-ci` and `fixes-origin` held it longer or hung one off `fixes-pixels`, the likeliest ask.
- `fixes-refusal` heads the list and settings fork, since it is the most mechanical of the three.

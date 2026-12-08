# Approve round `editor`: the edit screen splits, every dialog shares one shell, and the admin's polish lands

Status: approved 2026-12-05 (Geoff: "approved")

This spec builds route round `editor` and closes backlog milestone `surface`. The admin's scripts
reach the server one way, `EditPage.svelte` drops from 2,909 lines to under 1,600 as five state
modules and six child components, and every dialog uses one shell. After that split the round
takes the admin's visible polish (Geoff, 2026-12-05), with the icon work last. It also folds the
24 `editor` findings of the cleanup audit and the `surface` items the errors spec left. Three
tasks come first that add 34 screenshot baselines, because today's baselines hold only the edit
screen at rest and 2 of the 23 dialogs. Twenty-five tasks run as one chain with short side
lanes, 1,990 planned minutes. You merge three pull requests at two sittings: `editor-calls` and
`editor-head` near the start, and `editor-icons` at the end. The other twenty-two are Show. The
approval covers the tasks and their tiers, three decision records, two departures, one allow
rule, the changelog anchors, and the backlog edits. `2026-12-05-editor-research.md` holds the
evidence, measured at `d1b582498`.

## Intent

The route's outcome: "The edit screen is five state modules, child components, and one dialog
shell, and the admin's client code reaches the server one way." Geoff's rulings of 2026-12-05:
the next spec is round `editor`, its four passes and their outcomes stand, and "the round takes
all the admin's visible polish items, as tasks after the structural split", with #64 last.

Goals: the route's six acceptance items hold; `EditPage.svelte` is under 2,200 lines after the
state tasks and under 1,600 after the markup tasks; the 24 audit findings and backlog items #611,
#298, #297, #296, #295, #294, #293, #292, #545, #544, #542, #64, #609, #617, and #634 are built
or ruled out by name under "Calls Claude made". Non-goals: #638 and #639 (milestone `release`),
the `CairnMediaLibrary` split (roadmap P5), anything round `stock` owns, a new public export, and
a version bump or publish.

The spec fails, even with green checks, if a structural task changes a visual baseline, if a test
is loosened, skipped, or deleted to let a move pass, if a request the admin sends changes its
method, address, or header, if a removed name keeps an alias, or if a polish task changes a
baseline its pull request doesn't name.

## Approaches

1. The route's four passes as four tasks: plainest, and each runs 190 to 310 minutes, past the
   90-minute limit.
2. One chain of 90-minute tasks, each on the one before: no conflicts, and about 40 hours end to
   end.
3. The chain with side lanes, the pick. The structural tasks stay serial because they share
   `EditPage.svelte` or `AdminDialog.svelte`. A task whose files the chain doesn't touch runs
   beside it. The research file's overlap table shows which.

## When it goes wrong

- A task reaches its time clause. Its draft says what is left, and its children don't launch.
- A structural task can't keep a baseline. It reverts the move that changed the pixel, lists it
  unmet, and never regenerates a baseline.
- The baseline regeneration is refused or fails. The task tries once more, then ends as a draft
  that names the dispatch as the step left, and your session sends it at the next sitting. A
  bare dispatch was refused on 2026-11-02, so the approval commit adds an allow rule.
- A new baseline can't hold `maxDiffPixels: 0` over three runs. The task lists the shot unmet
  with its diff, and you decide its tolerance.
- A line target is missed. The task lists the item unmet with the count it reached, and the
  chain stops there for you.
- A Show task has something only you can answer before it merges. It writes `## For Geoff`, which
  turns its pull request into an ask. A call it made goes under `## Decisions` with the option it
  passed over, a finding outside its goal goes under `## Findings outside the task`, and a record
  this spec accepts needs neither heading.
- You send a task back. Its children wait until the fix merges.

## Mechanisms and assumptions

The tasks, reviews, tick, and tiers are documented in `building-from-specs`. The state modules
copy the `createX(params)` shape of the three that exist. The keyed mount is Svelte's documented
`{#key}` block. The research file quotes a probe or a source for each.

1. A keyed mount resets what the entry-key reset does. `CairnAdmin.svelte` already keys
   `ConceptList` and `NavTree`. This is the least proven part, so `editor-key` runs before any
   state moves.
2. The line targets are reachable: the research file counts 827 script lines that move for
   2,200, and 730 markup lines for 1,600.
3. A scoped style rule doesn't reach a child component's elements, so a rule moves with the
   element it styles (Svelte docs, "Scoped styles").
4. The regeneration dispatch commits baselines to the task's branch
   (`.github/workflows/e2e.yml:149-172`), and it runs `admin-visual.spec.ts` by path, so every
   new baseline lives in that file. On pull request 257 the session pushed after the bot's
   commit, and that head merged.
5. `claude-show-merge` screens the paths a pull request changed, so a Show task stays off
   `scripts/checks/**` and `.claude/**` (read at `claude-show-merge:486-505`).
6. The suite's `maxDiffPixels: 120` hides a defect smaller than 120 pixels
   (`playwright.config.ts:19` says so). The new baselines set 0.

## Settled decisions

- The scope and the four pass outcomes are the route's round 6, with rule 4 of "What every pass
  holds": the structure design's items for `guarded-4` and `editor-1` to `editor-3` bind.
- Polish follows the split, and #64 runs last (Geoff, 2026-12-05, option 1).
- `editor` runs before `stock` (Geoff, 2026-12-05).
- Builds go straight to the target: no alias, no re-export stub, no old form beside the new
  (Geoff, `20261117-182509-a29435`).
- `editor-calls` is `auth-data`, Ask, built on Opus, with the security reviewer and the live
  smoke (Geoff, 2026-12-05).
- Baselines regenerate on CI, never locally.
- The approval commit adds the allow rule for the baseline dispatch (Geoff, 2026-12-05: "Yes").
- #293 removes the one-click overwrite: after a conflict the editor reloads and redoes the edit
  (Geoff, 2026-12-05: "Yes").
- #64 keeps six sizes, 12, 14, 16, 20, 24, and 32px (Geoff, 2026-12-05: "I'll go with our
  recommendations").
- The amendment of 2026-12-07 (Geoff, 2026-12-07, option 2 of three: "2"). Every Show task since
  #313 came back an ask. For the seven Show tasks left, test files leave the 400-line count: each
  section's `Exempt:` line names `src/tests/**` and the end-to-end files the task may change, a
  use wider than the generated or fixture paths `Exempt:` is defined for, which Geoff accepted
  for this run. The other refusal causes become goal items: a `BACKLOG.md` commit, a file outside
  the `Files:` list, a review older than the head, and a `## For Geoff` heading. The `Files:`
  lists gain the paths each goal forces, and the chain then runs unattended.

## Every task

Your chain session runs the tick. Every gate is `cairn-build` "The gate", the reviewers are
`cairn-build` "Review checklists by path", the review and the pull request follow
`building-from-specs`, and a goal also needs `gh pr checks` to exit 0. The tick launches each
task with its fenced `text` block, copied byte for byte, and launches parentless tasks in
section order. A task with two or three parents launches once each has merged. These rules bind
every task:

- `<base>` is the full SHA `HEAD` names before the task's first edit. The task prints it and
  reuses it, never the word `HEAD`. `<n>` is the task's pull request number.
- **The test guard** is four commands, and each prints nothing or 0.
  `git diff <base>...HEAD -- src/tests examples/showcase/e2e | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'`
  prints 0. `git diff --diff-filter=DR --name-only <base>...HEAD -- src/tests examples/showcase/e2e | wc -l`
  prints 0. No file's count of tests falls:
  `git grep -IcE '\b(it|test)\(' <base> HEAD -- src/tests examples/showcase/e2e | awk -F: -v b=<base> '{ if ($1==b) base[$2]=$3; else head[$2]=$3 } END { for (f in base) if (head[f]+0 < base[f]) print f }'`
  prints nothing. And `node scripts/checks/run.mjs --list | wc -l` is no lower than at `<base>`
  (today 47), so no check is lost.
- **The pixel guard** is a structural task's.
  `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'` prints
  0, and the pull request's `e2e` check passes with no visual test among its retried tests.
- **The edit-screen guard**: `git diff --diff-filter=MDR --name-only <base>...HEAD -- src/tests/component | wc -l`
  prints 0, and `npx vitest run --project component src/tests/component/EditPage.test.ts` exits
  0 with no test skipped (today `242 passed`).
- **A pin** is a test that passes before the change it protects and fails when that behavior
  breaks. It is the task's first commit, FIRST: `git diff --quiet <base> FIRST -- src/lib` exits
  0, and the fast lane passes on FIRST. A pin sits in a file the task doesn't touch again:
  `git diff --quiet FIRST HEAD -- <pin file>` exits 0. The pull request names, for each pin, the
  one-line break the task made by hand and quotes the failing run. No task restores old source
  into its worktree; that command was refused twice on 2026-12-05.
- **A record** is written before the code that builds on it, and
  `grep -c '^Accepted$' <its file>` prints 1.
- **The baseline rule** is a pixel-changing task's, and its steps run in this order. After its
  last product commit and `simplify`, it runs
  `gh workflow run e2e.yml --ref <its branch> -f update_snapshots=true`, waits for that run, runs
  `git pull --ff-only`, and pushes one more commit of its own (its changelog entry, or an empty
  commit when it has none), so pull request CI runs on a head that holds the baselines. Only
  then does the review run, on that head, and the task-score's `reviewedSha` names it. A CI
  rerun uses `gh run rerun <id> --failed`, never a new commit, and any commit after the review
  gets a fresh review before the pull request is marked ready. The pull
  request names each baseline file the run wrote beside the item that moved it, and quotes
  `standards:visual-verifier`'s verdict on each.
- **The anchor guard**: `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only
  `-<!-- entry: <task> -->`; `grep -c 'entry: <task> ' CHANGELOG.md` prints 0; and
  `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep -cE '^\+[^+].*[A-Za-z]'` prints 1 or more.
  Only `editor-head` writes `MIGRATION-NOTES.md`, the same way.
- The two `.cm-` reads stay in `EditPage.svelte`. A module that needs one takes a callback, so
  `scripts/checks/cm-internals-allowlist.json` doesn't change.
- A new module imports `EditorApi` with `import type`, as `editor-boundary.test.ts` requires.
- **Effects** are counted over a file with its comment lines removed:
  `grep -vE '^\s*(//|\*|/\*|<!--)' <file> | grep -cE '\$effect(\.pre|\.root)?\('`.
- No task adds a public export, and only `editor-head` changes
  `scripts/checks/api-surface.md`. A new internal export has a caller outside the tests, so
  `check:dead-code` needs no baseline entry (record 0001).
- A `Files:` line spells each path out, because the Show check's matcher reads no braces.
- Copy an editor reads follows `cairn-following-admin-design` "Voice" and goes through
  `register-check`. A changed string is searched in `docs/editors`, `docs/admin`, and `skills`,
  and a page that quotes it changes in the same pull request by `cairn-writing-docs` case A.
- A `test` job that fails with `Could not get lock /var/lib/dpkg/lock-frontend` is #632: the
  task reruns it once with `gh run rerun <id> --failed` and says so. A retried `e2e` test is
  named in the pull request (#640, #633).

## Tasks

Stops: one sitting left, as of 2026-12-07, when seventeen tasks have merged, `editor-calls` and
`editor-head` among them. `editor-icons` is Geoff's merge, which nothing waits on. The other seven
merge on Show, one at a time in this order: `editor-dialog-list`, `editor-list`, `editor-ids`,
`editor-nav`, `editor-focus`, `editor-layout`, `editor-glyphs`.

### Send every scripted admin request through `postAdminAction`

Name: editor-calls  
Tier: ask  
Files: `src/lib/admin/**`, `src/tests/**`, `docs/decisions/0004-admin-requests.md`, `.claude/skills/cairn-build/references/admin-smoke-test.md`  
Parent: none  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `auth-data`; `standards:web-auth-security-reviewer`
also reads it, and the live admin smoke of `cairn-build` "Close checklist" runs on port 8801,
stopped through the background task that started it. `client-action.ts` gains three functions.
`useCsrfToken()` reads the CSRF context once, during a component's init, and returns the
getter. `sendAdminRequest(csrf, url, init)` adds the `X-Cairn-CSRF` header, calling the getter
at send time, and holds the admin's one `fetch`. `postAdminAction(csrf, url, init)` calls it and
reads the action result, and `postFormAction` goes. Each of the eight call sites passes the
method, body, `Content-Type`, and `redirect` it passes today; the research file's table lists
them. `buildUploadRequest` stops writing the header, and `sendUpload` sends through
`sendAdminRequest`. No component but `CsrfField.svelte` reads the context itself. A comment that
names the header says "the CSRF header". `createRequestGuard` goes, and its two callers use
`arbitrateChecked` (`admin-7-05`). No file under `src/lib/sveltekit` changes.

```text
Load `cairn-pass`. Build task editor-calls of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. CA is src/lib/admin/client-action.ts.
1. The record rule holds for docs/decisions/0004-admin-requests.md (today no file).
2. Nine call sites: `git grep -nE "\b(postAdminAction|sendAdminRequest)(<[^>]*>)?\(" -- src/lib/admin ':!src/lib/admin/client-action.ts' ':!*.test.ts' | wc -l` prints 9, the eight posts and the upload (today 0); `git grep -n "postFormAction" -- src/lib | wc -l` prints 0 (today 17); `git grep -n "sendUpload(" -- 'src/lib/admin/*.svelte' | wc -l` prints 4 (today 4).
3. One header: `grep -rl "X-Cairn-CSRF" src/lib/admin --include=*.ts --include=*.svelte | grep -v '\.test\.'` prints CA alone (today 8 files).
4. One context reader: `grep -rlE 'csrf-context|CSRF_CONTEXT_KEY' src/lib --include=*.ts --include=*.svelte | grep -v '\.test\.' | sort` prints five files: src/lib/admin/CairnAdminShell.svelte, src/lib/admin/CsrfField.svelte, CA, src/lib/admin/csrf-context.ts, and src/lib/reproductions/ReproContext.svelte (today 12).
5. Read at init only: `git grep -nE "useCsrfToken\(\)" -- src/lib/admin ':!src/lib/admin/client-action.ts' | grep -vcE ":  const [A-Za-z]+ = useCsrfToken\(\);$"` prints 0, so each call is a top-level statement of a component's script.
6. One fetch: `git grep -nE '\bfetch\(' -- src/lib/admin ':!*.test.ts' ':!src/lib/admin/spellcheck-worker.ts' | wc -l` prints 1, in CA (today 2).
7. Each request is as it was: `git grep -c "method: 'POST'" -- src/lib/admin`, `git grep -c "redirect: 'manual'," -- src/lib/admin`, and `git grep -c "'Content-Type': 'text/plain'" -- src/lib/admin` each print the files and counts they print at <base> (today 9 lines in 8 files, 4 in 4, and 6 in 6).
8. No server change: `git diff --stat <base>...HEAD -- src/lib/sveltekit src/lib/auth src/lib/admin/csrf-context.ts src/lib/admin/CsrfField.svelte examples/showcase/e2e/csrf-origin.spec.ts src/tests/unit/csrf.test.ts src/tests/integration/auth-load-csrf.test.ts | wc -l` prints 0, and `git grep -n 'X-Cairn-CSRF' -- src/tests examples/showcase/e2e | wc -l` prints 18 or more (today 18).
9. The module is tested: each of these titles greps to 1 in src/tests/unit/client-action.test.ts (today no file): 'adds the CSRF header to every admin post', 'reads the token again on each call, so a rotated token is sent', 'passes on the method, body, content type, and redirect mode it was given', 'keeps the other headers a caller passes', 'answers a network failure as a miss', 'answers the expired-session redirect as sessionExpired', 'sends an upload through the same request'.
10. The guard: `git grep -nE "createRequestGuard|RequestGuard" -- src/lib src/tests | wc -l` prints 0 (today 9), and 'drops a stale preview answer' greps to 2 under src/tests/component, once for the alt dialog and once for the replace dialog (today 0).
11. The smoke page: `grep -c "csrf?.() ?? ''" .claude/skills/cairn-build/references/admin-smoke-test.md` prints 0 (today 1), and `grep -c postFormAction` on it prints 0 (today 1).
12. The test guard and the pixel guard hold.
13. The live admin smoke passes on port 8801, with one media-library scan sent from the page in it, and its transcript is in the pull request.
14. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Add baselines for the edit screen's menus, panel, banners, and action bar

Name: editor-shots-edit  
Tier: show  
Files: `examples/showcase/e2e/**`  
Parent: none  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. The baseline rule applies, and the run
writes new files only. `admin-visual.spec.ts` gains 13 tests in the light theme: the open overflow menu and the open
details panel at 1440 and 390, the action bar below `sm` outside zen at 390, and eight banners
at 1440. Each shot frames the region's own element, never the page, so later work elsewhere
on the screen doesn't move it. Each call is one line that passes `EXACT`, a constant the file
declares as `{ maxDiffPixels: 0 }`. The delete refusal shows two inbound links, whose words
#611 doesn't change. The banners are the saved
flash, the failure notice, the form error, the delete refusal, the broken-links list, a
needs-alt advisory, the draft warning, and the reference warning. A state the showcase's data
can't reach is reached by a stubbed action response, as `edit-save-failure.spec.ts` does. No
file under `src/lib` changes, and no existing test or baseline changes.

```text
Load `cairn-pass`. Build task editor-shots-edit of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. SHOTS is examples/showcase/e2e/admin-visual.spec.ts-snapshots.
1. Thirteen baselines: `ls SHOTS | grep -cE '^admin-edit-(overflow|details)-(1440|390)-|^admin-edit-actionbar-390-|^admin-edit-banner-(flash|failure|form-error|delete-refused|broken-links|advisory|draft-warning|reference-warning)-'` prints 13 (today 0).
2. Exact, and framed by element: `grep -c "const EXACT = { maxDiffPixels: 0 }" examples/showcase/e2e/admin-visual.spec.ts` prints 1 (today 0); over `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts`, `grep -E '^\+.*toHaveScreenshot\(' | grep -vc 'EXACT'` prints 0 and `grep -cE '^\+.*expect\(page\)\.toHaveScreenshot'` prints 0.
3. Only new files: `git diff --diff-filter=MDR --name-only <base>...HEAD -- SHOTS | wc -l` prints 0, `git diff --name-only <base>...HEAD | grep -vc '^examples/showcase/e2e/'` prints 0, and `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts | grep -c '^-[^-]'` prints 0.
4. Stable: the `e2e` check passes on three commits in a row at the end of the branch, the last two empty, and none of the 13 is among any run's retried tests.
5. `standards:visual-verifier` read the 13 images against the list above, and the pull request quotes its verdict.
6. The test guard holds.
7. `gh pr checks` exits 0, on a commit the session pushed.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Refuse a settings save made against an older copy

Name: editor-head  
Tier: ask  
Files: `src/lib/sveltekit/nav-routes.ts`, `src/lib/sveltekit/content-routes-settings.ts`, `src/lib/admin/NavTree.svelte`, `src/lib/admin/CairnTidySettings.svelte`, `src/lib/admin/VocabularyAdmin.svelte`, `src/lib/reproductions/fixtures.ts`, `src/tests/**`, `examples/showcase/e2e/refused-forms.spec.ts`, `docs/editors/**`, `scripts/checks/api-surface.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: none  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `ordinary` by path, and a data path, so
`standards:web-auth-security-reviewer` also reads it and the pull request carries
`## For Geoff`. Build #293. Each of the three loads returns `version`, the SHA-256 hex digest of
its section as the file holds it: the menu's committed tree, the raw committed `tidy` block, or
the committed vocabulary, and a fixed marker when the section is absent. The digest never reads
a resolved value, so a deploy that changes a runtime default refuses no open screen. The load
and the save compute it with one function from the same raw read. Each built-in form posts it
back as a hidden `version` field. A save recomputes it before the commit and answers 409 when
the two differ. A post with no `version`, or an empty one, saves with no stale check, so a site
that posts its own form keeps working. The fresh-head guard stays. A stale version reads
"Someone else changed these settings. Reload to see their change, which drops your edits." The
fresh-head conflict, which a second try now clears, reads "Another change was saved at the same
moment. Save again." `docs/editors/manage-your-tag-vocabulary.md:72` quotes the old sentence and
changes by `cairn-writing-docs` case A. The migration note says: the three data types gain
`version`; the built-in screens post it back; a site's own form may post the `version` its load
returned to get the same refusal, and one that posts none saves as before. It ends
`Consumers must: nothing.`

```text
Load `cairn-pass`. Build task editor-head of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The pins: FIRST adds src/tests/unit/settings-save-no-version.test.ts with 'saves a navigation post that carries no version', 'saves a tidy settings post that carries no version', and 'saves a tags post that carries no version', for the saves as they work today, and the pin rule holds for that file.
2. The refusal: each of these titles greps to 1 under src/tests (today 0): 'refuses a navigation save made against an older menu', 'refuses a tidy settings save made against an older tidy block', 'refuses a tag save made against an older vocabulary', 'commits nothing when the version is stale', 'saves a post whose version is empty'.
3. Only its own section: each of these titles greps to 1 under src/tests (today 0): 'saves a menu when the tidy block or the vocabulary changed', 'saves tidy settings when a menu or the vocabulary changed', 'saves tags when a menu or the tidy block changed', 'saves a menu when another menu in the file changed', 'saves tidy settings when a runtime default changed and the file did not'.
4. The forms send it: each of these titles greps to 1 under src/tests (today 0): 'posts the version the navigation load returned', 'posts the version the tidy settings load returned', 'posts the version the tags load returned'. Each reads the digest from the load, finds it non-empty, and finds the same value in the posted form.
5. The field: `git grep -n 'name="version"' -- src/lib/admin | wc -l` prints 3 (today 0), and `grep -c "version: string" scripts/checks/api-surface.md` prints 3 (today 0).
6. The words: `git grep -n "Saving again replaces their change" -- src/lib docs/editors docs/admin skills | wc -l` prints 0 (today 3); `git grep -n "Reload to see their change, which drops your edits." -- src/lib | wc -l` and `git grep -n "Another change was saved at the same moment. Save again." -- src/lib | wc -l` each print 1 or 2 (today 0); 'answers a commit that lost the race with the save-again sentence' greps to 1 under src/tests. `register-check` read the two sentences, a fresh `docs-fact-checker` read the changed docs lines, and the pull request quotes both.
7. The fresh-head guard stays: `git grep -c "head ?? undefined" -- src/lib/sveltekit/nav-routes.ts src/lib/sveltekit/content-routes-settings.ts` prints 2 for content-routes-settings.ts and 1 for nav-routes.ts (today the same).
8. The anchor guard holds for both files; `git diff <base>...HEAD -- CHANGELOG.md | grep -c '^+ *Consumers must: nothing\.'` prints 1; `npm run check:consumers-must` and `npm run check:docs-gate` exit 0.
9. The test guard and the pixel guard hold.
10. `npm run check:surface` exits 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Hold scoped class names off daisyUI's, and say `navMenus` in the tests

Name: editor-tests  
Tier: show  
Files: `src/tests/**`  
Parent: none  
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class: `ordinary`. Build #292 as a unit test, not a check
script or an audit rule. `src/tests/unit/scoped-class-names.test.ts` reads the class names
daisyUI's `components/*.css` files define and fails when a scoped `<style>` under `src/lib`
defines one. It carries two exemptions, each keyed by file and class: `HelpHome.svelte` with
`card`, and `HelpHome.svelte` with `kbd`, which render correctly today. Build #544: the test
names and comments that say `navMenu` say `navMenus`, and the `navMenuLabel` fixture option of
`CairnAdminShell.test.ts` becomes `navMenusLabel`. No file under `src/lib` changes.

```text
Load `cairn-pass`. Build task editor-tests of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The test: `npx vitest run --project unit src/tests/unit/scoped-class-names.test.ts` exits 0 (today no file), and each of these titles greps to 1 in it: 'reads at least 600 daisyUI class names', 'fails a scoped class that shares a daisyUI class name', 'passes a scoped class daisyUI does not define', 'passes the library with its named exemptions', 'does not exempt the same class in another file', 'fails an exemption nothing matches'.
2. Two exemptions: `grep -cE "HelpHome\.svelte" src/tests/unit/scoped-class-names.test.ts` prints 2 or less.
3. The names: `git grep -nwE "navMenu|navMenuLabel" -- src/tests | wc -l` prints 0 (today 21).
4. Only tests: `git diff --name-only <base>...HEAD | grep -vc '^src/tests/'` prints 0.
5. The test guard holds.
6. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Add baselines for the edit screen's twelve dialogs

Name: editor-shots-dialogs  
Tier: show  
Files: `examples/showcase/e2e/**`  
Parent: editor-shots-edit  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. The baseline rule applies, and the run
writes new files only. `admin-visual.spec.ts` gains one test for each dialog the edit screen
opens and no baseline holds: shortcuts, Markdown help, the web link dialog, rename, the link
picker, the figure dialog, the three tidy state dialogs, the tidy review, discard, and the
component insert dialog. Each frames the open dialog's `modal-box` at 1440 in the light theme and passes `EXACT`, as
`editor-shots-edit` set it. The tidy working dialog is held open by a stalled response.

```text
Load `cairn-pass`. Build task editor-shots-dialogs of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. SHOTS is examples/showcase/e2e/admin-visual.spec.ts-snapshots.
1. Twelve baselines: `ls SHOTS | grep -cE '^admin-dialog-(shortcuts|markdown-help|web-link|rename|link-picker|figure|tidy-working|tidy-noop|tidy-message|tidy-review|discard|component-insert)-'` prints 12 (today 0).
2. Exact, and framed by element: over `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts`, `grep -E '^\+.*toHaveScreenshot\(' | grep -vc 'EXACT'` prints 0 and `grep -cE '^\+.*expect\(page\)\.toHaveScreenshot'` prints 0.
3. Only new files: `git diff --diff-filter=MDR --name-only <base>...HEAD -- SHOTS | wc -l` prints 0, `git diff --name-only <base>...HEAD | grep -vc '^examples/showcase/e2e/'` prints 0, and `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts | grep -c '^-[^-]'` prints 0.
4. Stable: the `e2e` check passes on three commits in a row at the end of the branch, the last two empty, and none of the 12 is among any run's retried tests.
5. `standards:visual-verifier` read the 12 images against the list above, and the pull request quotes its verdict.
6. The test guard holds.
7. `gh pr checks` exits 0, on a commit the session pushed.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Add baselines for the media, publish, and create dialogs

Name: editor-shots-media  
Tier: show  
Files: `examples/showcase/e2e/**`  
Parent: editor-shots-dialogs  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `ordinary`. The baseline rule applies, and the run
writes new files only. Nine more dialogs get a baseline the same way: the alt fill, bulk
delete, orphan, replace, and upload dialogs, the library's delete dialog, the hero field's
picker, the shell's publish-all dialog, and the list's create dialog. With `admin-delete-dialog`
and `admin-command-palette`, which exist, all 23 dialogs then have one.

```text
Load `cairn-pass`. Build task editor-shots-media of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. SHOTS is examples/showcase/e2e/admin-visual.spec.ts-snapshots.
1. Nine baselines: `ls SHOTS | grep -cE '^admin-dialog-(alt-fill|bulk-delete|orphan|replace|upload|media-delete|hero-picker|publish-all|create)-'` prints 9 (today 0), and `ls SHOTS | grep -cE '^admin-dialog-'` prints 21.
2. Exact, and framed by element: over `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts`, `grep -E '^\+.*toHaveScreenshot\(' | grep -vc 'EXACT'` prints 0 and `grep -cE '^\+.*expect\(page\)\.toHaveScreenshot'` prints 0.
3. Only new files: `git diff --diff-filter=MDR --name-only <base>...HEAD -- SHOTS | wc -l` prints 0, `git diff --name-only <base>...HEAD | grep -vc '^examples/showcase/e2e/'` prints 0, and `git diff <base>...HEAD -- examples/showcase/e2e/admin-visual.spec.ts | grep -c '^-[^-]'` prints 0.
4. Stable: the `e2e` check passes on three commits in a row at the end of the branch, the last two empty, and none of the 9 is among any run's retried tests.
5. `standards:visual-verifier` read the 9 images against the list above, and the pull request quotes its verdict.
6. The test guard holds.
7. `gh pr checks` exits 0, on a commit the session pushed.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Read the media address through `useMediaUrl()`

Name: editor-media  
Tier: show  
Files: `src/lib/admin-toolkit/media-url.ts`, `src/lib/admin-toolkit/MediaPicker.svelte`, `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/MarkdownEditor.svelte`, `src/lib/admin/MediaHeroField.svelte`, `src/lib/admin/EditPage.svelte`, `src/lib/admin/editor-media.ts`, `src/lib/admin/markdown-directives.ts`, `src/lib/admin/markdown-format.ts`, `src/lib/admin/spellcheck-worker.ts`, `src/tests/**`  
Parent: editor-calls  
Launch: Sonnet at medium

Minutes: 55, time clause 110. Risk class: `ordinary`. `src/lib/admin-toolkit/media-url.ts`
exports `useMediaUrl()`, which reads the media-base context once and returns `base` and
`url(asset)`, the asset's public path. It sits in `admin-toolkit` because `MediaPicker` reads it
and `check:layers` puts that folder below `admin`. `media-base-context.ts` keeps the key. The
five readers call it: `MediaPicker`, `CairnMediaLibrary`, `MarkdownEditor`, `MediaHeroField`,
and `EditPage`. `editor-media.ts` takes the `url` function in place of the base string, and no
file but `media-url.ts` calls `publicPath`. Fold `admin-8-05`: `markdown-format.ts` exports its
`FIGURE_ROLES`, and `markdown-directives.ts` imports it. Fold `admin-8-06`: FIRST pins the
worker's order with the three tests of item 6, then its `.then().catch()` chain becomes an
`async` branch with `try` and `catch`.

```text
Load `cairn-pass`. Build task editor-media of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. One reader: `grep -rlE 'MEDIA_BASE_CONTEXT_KEY' src/lib --include=*.ts --include=*.svelte | grep -v '\.test\.' | sort` prints three files: src/lib/admin-toolkit/media-base-context.ts, src/lib/admin-toolkit/media-url.ts, and src/lib/reproductions/ReproContext.svelte (today 7).
2. In use: `git grep -nE "\buseMediaUrl\(\)" -- src/lib/admin src/lib/admin-toolkit ':!src/lib/admin-toolkit/media-url.ts' | wc -l` prints 5, one in each reader (today 0).
3. No address built by hand: `git grep -lE 'publicPath\(' -- src/lib/admin src/lib/admin-toolkit ':!*.test.ts'` prints src/lib/admin-toolkit/media-url.ts alone (today 4 files).
4. The injected base still reaches every reader: `git diff --stat <base>...HEAD -- src/tests/component/media-public-base.test.ts | wc -l` prints 0, and `npx vitest run --project component src/tests/component/media-public-base.test.ts` exits 0.
5. One role set: `git grep -nE "new Set(<string>)?\(\['center', 'wide', 'full'\]\)" -- src/lib/admin | wc -l` prints 1 (today 2).
6. The worker: FIRST adds to src/tests/unit/spellcheck-worker.test.ts 'calls load in the same turn the init message arrives', 'replays held words in the order they arrived', and 'reports a throw during the replay of held words through fail', and the pin rule holds. `grep -cE '\.then\(|\.catch\(' src/lib/admin/spellcheck-worker.ts` prints 0 (today 2).
7. `npm run check:layers` exits 0.
8. The test guard and the pixel guard hold.
9. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 110 minutes.
```

### Key the edit screen's mount, and retire the entry-key reset

Name: editor-key  
Tier: show  
Files: `src/lib/admin/CairnAdmin.svelte`, `src/lib/admin/EditPage.svelte`, `src/lib/admin/tidy-controller.svelte.ts`, `src/lib/admin/figure-editor.svelte.ts`, `src/tests/**`, `docs/decisions/0005-keyed-entry-mount.md`, `CHANGELOG.md`  
Parent: editor-media, editor-shots-edit  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. Build `admin-3-01` and `admin-9-08`.
`CairnAdmin.svelte` wraps its `EditPage` mount in
`{#key data.page.conceptId + '/' + data.page.id}`. `EditPage` then loses its inner
`{#key entryKey}`, its `$effect.pre` reset, `seededKey`, and both lists. `tidy-controller` and
`figure-editor` lose their resets and their `getEntryKey` parameter. A tidy request still in
flight is aborted when the screen is destroyed.
`src/tests/unit/edit-page-state-reset-coverage.test.ts` is deleted with the code it guards, the
one exception to the test guard. The tests that hop between entries stay in their files with
their titles and assertions, and mount through a new harness,
`src/tests/component/_EditPageKeyed.svelte`. Build `admin-9-09`: the pin of item 6 comes first,
then the Undo-tidy chip derives from the tidied text in place of the effect that cleared it, so
the chip comes back when the text returns to the tidied text.

```text
Load `cairn-pass`. Build task editor-key of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. The record rule holds for docs/decisions/0005-keyed-entry-mount.md (today no file).
2. Keyed: `grep -c "{#key data.page.conceptId + '/' + data.page.id}" src/lib/admin/CairnAdmin.svelte` prints 1 (today 0), and `grep -c "{#key entryKey}" PAGE` prints 0 (today 3).
3. No reset: `git grep -nE "RESET_BLOCK_START|RESET_EXEMPT|seededKey|getEntryKey" -- src/lib | wc -l` prints 0 (today 33), and `git diff --diff-filter=DR --name-only <base>...HEAD -- src/tests examples/showcase/e2e` prints src/tests/unit/edit-page-state-reset-coverage.test.ts alone.
4. The hop tests hold: `git diff <base>...HEAD -- src/tests/component | grep -cE "^-\s*(it|test)\("` prints 0; `git grep -cE 'expect\(' <base> HEAD -- src/tests/component/EditPage.test.ts src/tests/component/edit-page-preview-share.test.ts` prints, for each file, a count at HEAD no lower than at <base> (today 463 and 2); `git grep -l "_EditPageKeyed" -- src/tests/component | wc -l` prints 3 or more (today 0); `npx vitest run --project component src/tests/component/EditPage.test.ts src/tests/component/edit-page-preview-share.test.ts` exits 0 with EditPage.test.ts at 242 passed or more.
5. The mount: each of these titles greps to 1 in src/tests/component/CairnAdmin.test.ts (today 0): 'remounts the edit screen when the id changes', 'remounts the edit screen when the concept changes and the id stays', 'keeps the edit screen mounted when only its data changes'. 'aborts a tidy in flight when the screen is destroyed' greps to 1 under src/tests.
6. The chip: FIRST adds src/tests/component/edit-page-tidy-undo.test.ts with 'drops the Undo tidy chip when the text changes after a tidy', and the pin rule holds for that file. On the final commit 'shows the Undo tidy chip again when the text returns to the tidied text' greps to 1 in src/tests/component/edit-page-tidy-chip.test.ts, and `grep -c "appliedBody !== null && current !== appliedBody" src/lib/admin/tidy-controller.svelte.ts` prints 0 (today 1).
7. The line count: `wc -l < PAGE` prints 2850 or less (today 2909).
8. The anchor guard holds for CHANGELOG.md.
9. The test guard holds with the one named deletion, and the pixel guard holds.
10. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Replace the write-back effects outside the edit screen

Name: editor-effects  
Tier: show  
Files: `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/CairnAdminShell.svelte`, `src/lib/admin/ComponentForm.svelte`, `src/lib/admin/ComponentInsertDialog.svelte`, `src/lib/admin/CairnHistory.svelte`, `src/lib/admin/RenameDialog.svelte`, `src/tests/**`  
Parent: editor-media  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. FIRST adds the six pins of item 1. In
`CairnMediaLibrary`, `shown` becomes a writable `$derived.by` (`admin-1-04`), the alt, name, and
slug fields become writable `$derived` values (`admin-1-05`), and the roving tabindex reads a
clamped `$derived` index (`admin-1-06`). The selection prune stays an effect, because a derived
intersection would bring back a selection a filter hid; it gains a comment that says so
(`admin-1-07`). In `CairnAdminShell`, one clamped `$derived` index replaces the write-back, and
`paletteActiveIndex` is then only declared, assigned, and read by that derivation
(`admin-1-08`). In `ComponentForm`, `values` is seeded once at init and both mirror effects go
(`admin-1-09`). No effect moves to a `.svelte.ts` file. The forms in `CairnHistory`,
`RenameDialog`, and the shell's publish-all dialog keep their full-page post, and each gains a
comment that says why, as `DeleteDialog` has (`admin-1-01`, `admin-1-02`, `admin-6-05`).

```text
Load `cairn-pass`. Build task editor-effects of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The pins: FIRST adds src/tests/component/admin-effects.test.ts with these six titles (today no file), and the pin rule holds for that file: 'shows the first page again when the filter changes', 'reseeds the alt, name, and slug fields when another asset is selected', 'keeps the tile focus in range when the grid shrinks', 'drops a selected asset from the selection when a filter hides it', 'keeps aria-selected and the narration on a command in range when the results shrink', 'hands the host the working values of the insert form'.
2. The effects, counted as "Every task" says: src/lib/admin/CairnMediaLibrary.svelte prints 2 (today 5), src/lib/admin/CairnAdminShell.svelte prints 8 (today 9), and src/lib/admin/ComponentForm.svelte prints 1 (today 3).
3. None moved: `git diff --name-only <base>...HEAD -- src/lib | grep -c '\.svelte\.ts$'` prints 0, and `git grep -c '\$effect' -- src/lib/admin/ComponentInsertDialog.svelte` prints what it prints at <base>.
4. The raw index: `grep -nE "paletteActiveIndex" src/lib/admin/CairnAdminShell.svelte | grep -vcE "paletteActiveIndex (=|\+=|-=)|let paletteActiveIndex|\\\$derived"` prints 0 (today 11).
5. The posts: `grep -ciE 'full[- ]page' src/lib/admin/CairnHistory.svelte src/lib/admin/RenameDialog.svelte src/lib/admin/CairnAdminShell.svelte` prints 1 or more for each (today 0 for each), and `grep -c "use:enhance"` over the same three prints 0 for each (today 0).
6. The test guard and the pixel guard hold.
7. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Move the dictionary commit, the preview, and block editing into modules

Name: editor-state-view  
Tier: show  
Files: `src/lib/admin/EditPage.svelte`, `src/lib/admin/edit-*.ts`, `src/lib/admin/figure-editor.svelte.ts`, `src/lib/admin/tidy-controller.svelte.ts`, `src/tests/**`  
Parent: editor-key  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. Three modules in the `createX(params)`
shape of `figure-editor.svelte.ts`, each input a getter. `edit-dictionary.ts` holds the pending
words, the timeout, and `commitPendingDictionary`. `edit-preview.svelte.ts` holds `mode`,
`previewHtml`, `previewFailed`, `device` and its storage, `setMode`, `setDevice`, the preview
document, the four resolvers, and the debounced render with its arbiter. `edit-block.svelte.ts`
holds `caretComponent`, `editable`, `editReason`, the round-trip check with its arbiter, and
`editBlock`; `figure-editor` reads the caret through it. The research file's cluster table lists
the 23 names, and none is declared in the component again under any name. Five audit deletions
ride along: the hidden `new` input (`admin-3-02`), the three editor forwarders, written inline
in `editorApi` (`admin-3-03`), `str` (`admin-3-06`), and the two fallbacks no caller needs
(`admin-3-07`, `admin-3-08`).

```text
Load `cairn-pass`. Build task editor-state-view of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. Three modules: `git ls-files src/lib/admin/edit-dictionary.ts src/lib/admin/edit-preview.svelte.ts src/lib/admin/edit-block.svelte.ts | wc -l` prints 3 (today 0), and PAGE calls each factory once: `grep -cE "= create(DictionaryCommit|EditPreview|BlockEdit)\(" PAGE` prints 3.
2. Moved: `grep -cE '^\s*(let|const|function|async function)\s+(mode|previewHtml|previewFailed|device|setDevice|setMode|activeDevice|previewDoc|resolveLink|resolveMediaTargets|resolveMedia|resolveFragment|previewArbiter|caretComponent|editableDef|editable|editReason|editableArbiter|editBlockReason|editBlockUnavailable|editBlock|pendingAdditions|commitPendingDictionary)\b' PAGE` prints 0 (today 23); `grep -cE '=\s*\$state(\.raw)?[(<]' PAGE` prints 43 or less (today 50); the effects in PAGE, counted as "Every task" says, number 3 fewer than at <base>.
3. Deleted: `grep -c 'name="new"' PAGE` prints 0 (today 1); `grep -cE "function (caretCoords|focus|insertImageFn|str)\b" PAGE` prints 0 (today 4); `grep -cE "data\.singular \?\? data\.label|data\.tidy\?\.enabled" PAGE` prints 0 (today 2).
4. The plain module is tested: each of these titles greps to 1 in src/tests/unit/edit-dictionary.test.ts (today no file): 'posts the pending words once and clears them', 'stops waiting at the commit timeout', 'posts nothing when no word is pending'.
5. The line count: `wc -l < PAGE` prints 2630 or less (today 2909).
6. `npx vitest run --project unit src/tests/unit/editor-boundary.test.ts` exits 0, and `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
7. The edit-screen guard, the test guard, and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Move the notices into a module, and share the re-announce counter

Name: editor-state-notices  
Tier: show  
Files: `src/lib/admin/EditPage.svelte`, `src/lib/admin/ConceptList.svelte`, `src/lib/admin/edit-*.ts`, `src/lib/admin/reannounce.svelte.ts`, `src/tests/**`  
Parent: editor-state-view  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `ordinary`. `edit-notices.svelte.ts` holds the 26
names of the research file's notices row: the broken links and their removal, the needs-alt
rows, `renderNotices`, the delete-refusal values, `formError`, the redirect flags, `flash`, the
polite and assertive messages, and the fragment lines. It takes `revealDetails` and the
needs-alt row actions as callbacks. Fold `admin-2-06`: `reannounce.svelte.ts` holds the counter,
the zero-width mark, and the last-source guard, and `ConceptList` and the notices module call
it. `TidyReview`'s variant differs and stays.

```text
Load `cairn-pass`. Build task editor-state-notices of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. The modules: `git ls-files src/lib/admin/edit-notices.svelte.ts src/lib/admin/reannounce.svelte.ts | wc -l` prints 2 (today 0), and `grep -cE "= createEditNotices\(" PAGE` prints 1.
2. Moved: `grep -cE '^\s*(let|const|function)\s+(brokenLinks|removedLinks|visibleBrokenLinks|removeBrokenLink|needsAlt|imageFields|heroRows|needsAltCount|renderNotices|deleteRefusedLinks|deleteRefusedByInclusion|formError|redirectFlagList|draftWarning|referenceWarning|referenceBody|referenceNotice|draftBody|flash|politeMessage|assertiveMessage|assertiveNonce|assertiveNonceMark|assertiveAnnouncement|fragmentIncludeCount|fragmentBlastRadiusLine)\b' PAGE` prints 0 (today 26), and `grep -cE '=\s*\$state(\.raw)?[(<]' PAGE` prints 41 or less.
3. One counter, by behavior: each of these titles greps to 1 under src/tests (today 0): 'changes the announced text when the same message arrives from a new source', 'leaves the announced text alone on the re-render its own bump causes', 'announces nothing when there is no message'. `git grep -n "% 2 === 0 ? ''" -- src/lib/admin/ConceptList.svelte src/lib/admin/EditPage.svelte src/lib/admin/edit-notices.svelte.ts | wc -l` prints 0 (today 2).
4. Both screens still re-announce: `git diff --stat <base>...HEAD -- src/tests/component/ConceptList.test.ts src/tests/component/edit-page-save-failure.test.ts | wc -l` prints 0, and `npx vitest run --project component` over those two files exits 0.
5. The line count: `wc -l < PAGE` prints 2450 or less (today 2909).
6. `npx vitest run --project unit src/tests/unit/editor-boundary.test.ts` exits 0, and `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
7. The edit-screen guard, the test guard, and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Move the submit state and the leave guard into a module

Name: editor-state-submit  
Tier: show  
Files: `src/lib/admin/EditPage.svelte`, `src/lib/admin/edit-*.ts`, `src/tests/**`  
Parent: editor-state-notices  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `ordinary`. FIRST adds the pin of item 3. Then split
the window effect: its keyboard half stays in the component, and its `beforeunload` and
`pageshow` half moves. `edit-submit.svelte.ts` holds the 25 names of the research file's submit
row: the submit flags, `onEditSubmit`, `onPublishClick`, `busy`, the dirty derivations and form
actions, `onFormInvalid`, `pointAtRefusedField`, and the leave guard. It is built during the
component's init, so `beforeNavigate` registers. `body`, the element references, the keyboard
handling, zen mode, and `editor` stay in the component. One derived value replaces the three
copies of the Save guard (`admin-3-05`, as the refuter narrowed it). If the count is still at
2,200 or more, `formatForKeydown` and the word-count derivations, both pure, move to
`edit-text.ts`.

```text
Load `cairn-pass`. Build task editor-state-submit of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. Five modules: `git ls-files src/lib/admin/edit-dictionary.ts src/lib/admin/edit-preview.svelte.ts src/lib/admin/edit-block.svelte.ts src/lib/admin/edit-notices.svelte.ts src/lib/admin/edit-submit.svelte.ts | wc -l` prints 5 (today 0), and `grep -cE "= createEditSubmit\(" PAGE` prints 1.
2. Moved: `grep -cE '^\s*(let|const|function)\s+(saving|publishing|failedInPlace|failureNotice|signInHref|resolveRedirect|onEditSubmit|onPublishClick|busy|leaving|discarding|bodyBaseline|bodyDirty|fieldsDirty|dirty|saveState|publishActionable|saveFormAction|publishFormAction|publishGuardReason|publishGuardName|onFormInput|markFieldsDirty|onFormInvalid|pointAtRefusedField)\b' PAGE` prints 0 (today 25); `grep -c "beforeNavigate(" PAGE` prints 0 (today 1); `grep -cE '=\s*\$state(\.raw)?[(<]' PAGE` prints 33 or less.
3. One Save guard, by behavior: FIRST adds src/tests/component/edit-page-save-guard.test.ts with 'disables Save in the band and the bottom bar on a clean saved entry', 'enables both on a new entry', 'enables both once the text changes', and 'disables both while a save runs', and the pin rule holds. `grep -c 'disabled={busy || (!dirty' PAGE` prints 0 (today 3).
4. The line target: `wc -l < PAGE` prints under 2200 (today 2909).
5. The `.cm-` reads stay: `git grep -l '\.cm-' -- src/lib/admin | wc -l` prints 4 (today 4), and `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
6. `npx vitest run --project unit src/tests/unit/editor-boundary.test.ts` exits 0, and `npx vitest run --project component src/tests/component/edit-page-save-failure.test.ts` exits 0.
7. The edit-screen guard, the test guard, and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the band, the footer, and the action bar into child components

Name: editor-markup-chrome  
Tier: show  
Files: `src/lib/admin/Edit*.svelte`, `src/lib/admin/edit-*.ts`, `src/tests/**`  
Parent: editor-state-submit  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. Three children, each taking the state
modules as props. `EditDesk.svelte` holds what the `desk` snippet renders: the compact band,
the status, the Details and overflow controls, and the Save and Publish pair. `EditFooter.svelte`
holds the card footer. `EditActionBar.svelte` holds the bottom bar below `sm` and the zen chip.
The rendered DOM is the same element for element, and a scoped rule moves with the element it
styles. The footer's six copies of the check glyph become one snippet in `EditFooter.svelte`
(`admin-3-04`, as the refuter narrowed it). Each child gets one component test file.

```text
Load `cairn-pass`. Build task editor-markup-chrome of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. Three children: `git ls-files src/lib/admin/EditDesk.svelte src/lib/admin/EditFooter.svelte src/lib/admin/EditActionBar.svelte | wc -l` prints 3 (today 0), and `grep -cE "import (EditDesk|EditFooter|EditActionBar) from" PAGE` prints 3.
2. Each holds its region: `grep -c 'text="More actions"' src/lib/admin/EditDesk.svelte` prints 1, `grep -c '{issueLabel}' src/lib/admin/EditFooter.svelte` prints 1, and `grep -c 'cairn-zen-chip' src/lib/admin/EditActionBar.svelte` prints 1 or more. Over PAGE, `grep -c 'text="More actions"'`, `grep -c '{issueLabel}'`, and `grep -c 'cairn-zen-chip'` each print 0 (today 1, 1, and 7), and `grep -c 'aria-live='` prints 2 (today 4).
3. One glyph: `git grep -c 'M20 6 9 17l-5-5' -- src/lib/admin/EditPage.svelte src/lib/admin/EditFooter.svelte` prints `src/lib/admin/EditFooter.svelte:1` and `src/lib/admin/EditPage.svelte:1` (today `src/lib/admin/EditPage.svelte:7`).
4. Tested: `git ls-files src/tests/component/EditDesk.test.ts src/tests/component/EditFooter.test.ts src/tests/component/EditActionBar.test.ts | wc -l` prints 3 (today 0), and `npx vitest run --project component` over the three exits 0.
5. The line count: `wc -l < PAGE` prints 1850 or less (today 2909).
6. `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
7. The edit-screen guard, the test guard, and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Move the notices, the details panel, and the insert controls into child components

Name: editor-markup-body  
Tier: show  
Files: `src/lib/admin/Edit*.svelte`, `src/lib/admin/edit-*.ts`, `src/tests/**`  
Parent: editor-markup-chrome  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. `EditNotices.svelte` holds the two live
regions, the flash, the failure and refusal banners, and the advisory notices.
`EditDetails.svelte` holds the details slide-over, which stays inside the edit form.
`EditInsertControls.svelte` holds what the toolbar's `insertControls` and `moreExtra` snippets
render. The same DOM and style rules apply as in `editor-markup-chrome`. The headless dialogs
stay in the component until `editor-dialog-edit`.

```text
Load `cairn-pass`. Build task editor-markup-body of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. PAGE is src/lib/admin/EditPage.svelte.
1. Six children: `git ls-files src/lib/admin/EditDesk.svelte src/lib/admin/EditFooter.svelte src/lib/admin/EditActionBar.svelte src/lib/admin/EditNotices.svelte src/lib/admin/EditDetails.svelte src/lib/admin/EditInsertControls.svelte | wc -l` prints 6 (today 0).
2. Each holds its region: `grep -c 'aria-live="assertive"' src/lib/admin/EditNotices.svelte` prints 1, `grep -c '<ShareLinkPanel' src/lib/admin/EditDetails.svelte` prints 1, and `grep -c 'moreToggle' src/lib/admin/EditInsertControls.svelte` prints 2 or more. Over PAGE, `grep -c 'aria-live='`, `grep -c '<ShareLinkPanel'`, and `grep -c 'moreToggle'` each print 0 (today 4, 1, and 10).
3. The line target: `wc -l < PAGE` prints under 1600 (today 2909).
4. Tested: `git ls-files src/tests/component/EditNotices.test.ts src/tests/component/EditDetails.test.ts src/tests/component/EditInsertControls.test.ts | wc -l` prints 3 (today 0), and `npx vitest run --project component` over the three exits 0.
5. `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
6. The edit-screen guard, the test guard, and the pixel guard hold.
7. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Add `AdminDialog.svelte`, and move the six plain dialogs onto it

Name: editor-dialog-shell  
Tier: show  
Files: `src/lib/admin/AdminDialog.svelte`, `src/lib/admin/ShortcutsDialog.svelte`, `src/lib/admin/MarkdownHelpDialog.svelte`, `src/lib/admin/WebLinkDialog.svelte`, `src/lib/admin/RenameDialog.svelte`, `src/lib/admin/EntryPicker.svelte`, `src/lib/admin/DeleteDialog.svelte`, `src/lib/admin/dialog-origin.ts`, `src/tests/**`, `docs/decisions/0006-admin-dialog.md`  
Parent: editor-markup-body, editor-effects, editor-shots-media  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `ordinary`. `AdminDialog.svelte` is internal and
published nowhere. It owns the `<dialog class="modal">` element, `showModal`, `close`, the
return of focus to the control that opened it, and the `method="dialog"` backdrop. It exports
`open(origin)` and `close()`, passes every other attribute through to the element, marks the
element `data-cairn-dialog`, and takes the box as a snippet. It never pulls focus back when the
caller moved it on close. It is designed against all 23 dialogs in the research file's table
before the first conversion. Every dialog task works the same way. FIRST adds, to
`src/tests/component/admin-dialog-attrs.test.ts`, one pin for each dialog the task converts,
titled `'<name> keeps its dialog attributes'`. Each pin opens the dialog and asserts the row
the research file's table gives it: its role, `aria-labelledby` or `aria-label`,
`aria-describedby`, `aria-modal`, the `modal-box` class list, `data-testid`, whether it has a
backdrop, and whether cancel is refused while a request runs. Then the dialogs move, and
`admin-dialog-hosts.test.ts` finds the mark on each.

```text
Load `cairn-pass`. Build task editor-dialog-shell of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. HOSTS is src/tests/component/admin-dialog-hosts.test.ts, and ATTRS is src/tests/component/admin-dialog-attrs.test.ts.
1. The record rule holds for docs/decisions/0006-admin-dialog.md (today no file).
2. The pins: FIRST adds ATTRS with six tests, `grep -cE "keeps its dialog attributes'" ATTRS` prints 6 (today no file), and the pin rule holds for ATTRS.
3. The shell: `git ls-files src/lib/admin/AdminDialog.svelte | wc -l` prints 1 (today 0), and each of these titles greps to 1 in src/tests/component/AdminDialog.test.ts (today no file): 'opens as a modal and closes', 'returns focus to the control that opened it', 'leaves focus where the caller moved it on close', 'passes its other attributes to the dialog element', 'renders a backdrop only when asked', 'refuses cancel while the caller holds it open', 'keeps role alertdialog and aria-modal when a caller sets them'.
4. Six moved: `grep -rl '<dialog' src/lib/admin --include=*.svelte | wc -l` prints 13 (today 18), and none of ShortcutsDialog, MarkdownHelpDialog, WebLinkDialog, RenameDialog, EntryPicker, or DeleteDialog is among them.
5. Each opens in the shell: `grep -cE "in the admin dialog shell'" HOSTS` prints 6 (today no file), and `npx vitest run --project component HOSTS ATTRS` exits 0.
6. Focus after close: one test in HOSTS, titled for the dialog it uses, shows a dialog of these six that sends focus somewhere other than its opener today still does, and the pull request names it.
7. The existing dialog tests hold: `git diff --diff-filter=MDR --name-only <base>...HEAD -- src/tests/component | wc -l` prints 0, and `npx vitest run --project component src/tests/component/DeleteDialog.test.ts src/tests/component/RenameDialog.test.ts src/tests/component/EntryPicker.test.ts src/tests/component/LinkPicker.test.ts src/tests/component/FragmentPicker.test.ts` exits 0.
8. The test guard and the pixel guard hold.
9. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the edit screen's seven dialogs onto the shell

Name: editor-dialog-edit  
Tier: show  
Files: `src/lib/admin/AdminDialog.svelte`, `src/lib/admin/Edit*.svelte`, `src/lib/admin/TidyReview.svelte`, `src/lib/admin/ComponentInsertDialog.svelte`, `src/lib/admin/figure-editor.svelte.ts`, `src/lib/admin/tidy-controller.svelte.ts`, `src/tests/**`  
Parent: editor-dialog-shell  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. FIRST adds seven pins to ATTRS, as
`editor-dialog-shell` describes. Then the figure dialog, the three tidy state dialogs, and the
discard dialog in `EditPage.svelte` use `AdminDialog`, and so do `TidyReview` and
`ComponentInsertDialog`. The three effects that call `showModal` on the tidy dialogs become the
shell's `open`. The comment at `figure-editor.svelte.ts:35` that names `showModal` is reworded.
A conversion that needs something the shell lacks adds it to the shell with a test.

```text
Load `cairn-pass`. Build task editor-dialog-edit of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. HOSTS is src/tests/component/admin-dialog-hosts.test.ts, and ATTRS is src/tests/component/admin-dialog-attrs.test.ts.
1. The pins: FIRST adds seven tests to ATTRS, `grep -cE "keeps its dialog attributes'" ATTRS` prints 13, and the pin rule holds: `git diff FIRST HEAD -- ATTRS | wc -l` prints 0.
2. Seven moved: `grep -rl '<dialog' src/lib/admin --include=*.svelte | wc -l` prints 10 (today 18), and none of EditPage, TidyReview, or ComponentInsertDialog is among them.
3. Each opens in the shell: `grep -cE "in the admin dialog shell'" HOSTS` prints 13, and `npx vitest run --project component HOSTS ATTRS src/tests/component/AdminDialog.test.ts` exits 0.
4. The shell's tests keep their lines: `git diff <base>...HEAD -- src/tests/component/AdminDialog.test.ts HOSTS | grep -c '^-[^-]'` prints 0.
5. The line target still holds: `wc -l < src/lib/admin/EditPage.svelte` prints under 1600, and `git grep -c 'showModal(' -- src/lib/admin/figure-editor.svelte.ts` prints nothing (today 1).
6. The existing tests hold: `git diff --diff-filter=MDR --name-only <base>...HEAD -- src/tests/component | grep -vcE 'admin-dialog-(hosts|attrs)|AdminDialog\.test'` prints 0, and `npx vitest run --project component src/tests/component/EditPage.test.ts src/tests/component/ComponentInsertDialog.test.ts` exits 0.
7. The test guard and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Move the seven media dialogs onto the shell

Name: editor-dialog-media  
Tier: show  
Files: `src/lib/admin/AdminDialog.svelte`, `src/lib/admin/Media*.svelte`, `src/lib/admin/CairnMediaLibrary.svelte`, `src/tests/**`  
Parent: editor-dialog-edit  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `ordinary`. FIRST adds seven pins to ATTRS. Then the
seven dialogs in these files use `AdminDialog`. Four are `role="alertdialog"` with
`aria-modal`, none of the seven but the hero picker has a backdrop, and four refuse cancel while
a request runs: bulk delete, the orphan purge, replace, and upload. The pins hold each. `MediaInsertPopover` is a popover, not a `<dialog>`, and
stays as it is.

```text
Load `cairn-pass`. Build task editor-dialog-media of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. HOSTS is src/tests/component/admin-dialog-hosts.test.ts, and ATTRS is src/tests/component/admin-dialog-attrs.test.ts.
1. The pins: FIRST adds seven tests to ATTRS, `grep -cE "keeps its dialog attributes'" ATTRS` prints 20, and the pin rule holds: `git diff FIRST HEAD -- ATTRS | wc -l` prints 0.
2. Seven moved: `grep -rl '<dialog' src/lib/admin --include=*.svelte | sort` prints three files: src/lib/admin/AdminDialog.svelte, src/lib/admin/CairnAdminShell.svelte, and src/lib/admin/ConceptList.svelte (today 18).
3. Each opens in the shell: `grep -cE "in the admin dialog shell'" HOSTS` prints 20, and `npx vitest run --project component HOSTS ATTRS src/tests/component/AdminDialog.test.ts` exits 0.
4. Held open: each of these titles greps to 1 in ATTRS: 'the bulk delete dialog refuses cancel while it deletes', 'the orphan dialog refuses cancel while it purges', 'the replace dialog refuses cancel while it uploads', 'the upload dialog refuses cancel while it uploads'.
5. The shell's tests keep their lines: `git diff <base>...HEAD -- src/tests/component/AdminDialog.test.ts HOSTS | grep -c '^-[^-]'` prints 0.
6. The existing tests hold: `git diff --diff-filter=MDR --name-only <base>...HEAD -- src/tests/component | grep -vcE 'admin-dialog-(hosts|attrs)|AdminDialog\.test'` prints 0, and `npx vitest run --project component src/tests/component/CairnMediaLibrary.test.ts src/tests/component/MediaReplaceDialog.test.ts src/tests/component/MediaUploadDialog.test.ts src/tests/component/MediaHeroField.test.ts` exits 0.
7. The test guard and the pixel guard hold.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Move the last three dialogs onto the shell, and announce a refusal that lands after its dialog closed

Name: editor-dialog-list  
Tier: show  
Files: `src/lib/admin/AdminDialog.svelte`, `src/lib/admin/CairnAdminShell.svelte`, `src/lib/admin/ConceptList.svelte`, `src/lib/admin/dialog-origin.ts`, `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/MediaAltFillDialog.svelte`, `src/lib/admin/MediaBulkDeleteDialog.svelte`, `src/lib/admin/MediaOrphanTools.svelte`, `src/lib/admin/MediaReplaceDialog.svelte`, `src/lib/admin/MediaUploadDialog.svelte`, `src/tests/**`, `examples/showcase/e2e/refused-forms.spec.ts`, `examples/showcase/e2e/admin-visual.spec.ts`, `examples/showcase/e2e/container-fields.spec.ts`, `examples/showcase/e2e/editor-helpers.ts`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/refused-forms.spec.ts`, `examples/showcase/e2e/admin-visual.spec.ts`, `examples/showcase/e2e/container-fields.spec.ts`, `examples/showcase/e2e/editor-helpers.ts`  
Parent: editor-dialog-media  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. FIRST adds three pins to ATTRS. Then the
command palette and the publish-all dialog in `CairnAdminShell` and the create dialog in
`ConceptList` use `AdminDialog`. The palette keeps `aria-label="Commands"` and no title. A
comment in a converted file that wrote `<dialog` says "dialog element", so the route's grep
prints one file. Build #298: a create refusal, or an `error` result, that arrives after the
editor closed the dialog is written to the list's polite live region, in the words the dialog
would have shown.

```text
Load `cairn-pass`. Build task editor-dialog-list of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. HOSTS is src/tests/component/admin-dialog-hosts.test.ts, and ATTRS is src/tests/component/admin-dialog-attrs.test.ts.
1. The pins: FIRST adds three tests to ATTRS, `grep -cE "keeps its dialog attributes'" ATTRS` prints 23, and the pin rule holds: `git diff FIRST HEAD -- ATTRS | wc -l` prints 0.
2. One shell: `grep -rl '<dialog' src/lib/admin --include=*.svelte` prints src/lib/admin/AdminDialog.svelte alone (today 18 files).
3. Every dialog opens in it: `grep -cE "in the admin dialog shell'" HOSTS` prints 23, and `npx vitest run --project component HOSTS ATTRS src/tests/component/AdminDialog.test.ts` exits 0.
4. One opener: `git grep -l 'showModal(' -- src/lib/admin` prints src/lib/admin/AdminDialog.svelte alone (today 19 files), and `git grep -lE 'refocusDialogOrigin|resolveDialogOrigin' -- src/lib/admin ':!src/lib/admin/CairnMediaLibrary.svelte' | wc -l` prints 2 (today 7).
5. #298: each of these titles greps to 1 in src/tests/component/ConceptList.test.ts (today 0): 'announces a create refusal that lands after the dialog closed', 'announces a create error that lands after the dialog closed', 'shows a create refusal in the dialog while it is open'. Each of the first two closes the dialog, answers the request, and reads the words in the element that carries `aria-live="polite"`.
6. The palette and the list hold: `npx vitest run --project component src/tests/component/CairnAdminShell.test.ts src/tests/component/ConceptList.test.ts` exits 0, and `git diff <base>...HEAD -- src/tests/component | grep -cE "^-\s*(it|test)\("` prints 0.
7. The anchor guard holds for CHANGELOG.md.
8. The test guard and the pixel guard hold.
9. `gh pr checks` exits 0.
10. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
11. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
12. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
13. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-dialog-list --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Give the delete refusal one copy, and keep the list on the page it shows

Name: editor-list  
Tier: show  
Files: `src/lib/admin/ConceptList.svelte`, `src/lib/admin/EditNotices.svelte`, `src/lib/admin/refusal.ts`, `src/lib/admin/edit-notices.svelte.ts`, `src/tests/**`, `docs/editors/when-something-goes-wrong.md`, `CHANGELOG.md`  
Exempt: `src/tests/**`  
Parent: editor-dialog-list  
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class: `ordinary`. Build #611: one function in `refusal.ts`,
`deleteRefusalText`, builds the delete refusal, both arms, for the list and the edit screen,
each of which shows it as a banner and announces it. The link arm reads "1 entry now links to
it." for one and "2 entries now link to it." for more, and the banner for two links renders as
it does today, which its baseline holds. Build #609: when the list shrinks below
the page the editor asked for, the list keeps the page it shows, so a later grow doesn't jump
back. The page is written at the event that changes it, never in an effect.

```text
Load `cairn-pass`. Build task editor-list of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. One copy: `git grep -n "could not be deleted\." -- src/lib/admin | wc -l` prints 1, in src/lib/admin/refusal.ts (today 5), and `git grep -n "now link to it" -- src/lib/admin | wc -l` prints 1 (today 2).
2. The grammar: each of these titles greps to 1 in src/tests/unit/refusal-text.test.ts (today no file): 'says 1 entry now links to it for one inbound link', 'says 2 entries now link to it for two', 'says 1 entry includes it for one including entry', 'says 2 entries include it for two', 'names the noun in lower case'.
3. Both screens show and announce it: each of these titles greps to 1 under src/tests/component (today 0): 'shows the list its delete refusal with one inbound link as 1 entry now links to it', 'announces the list its delete refusal in the same words', 'shows the edit screen its delete refusal with one inbound link as 1 entry now links to it', 'announces the edit screen its delete refusal in the same words'.
4. #609: each of these titles greps to 1 in src/tests/component/ConceptList.test.ts (today 0): 'stays on the page it shows when the list shrinks and grows back', 'shows the last page when the list shrinks below the page asked for'. The effects in src/lib/admin/ConceptList.svelte, counted as "Every task" says, number no more than at <base> (today 2).
5. The words went through `register-check`, and the pull request quotes its verdict.
6. The anchor guard holds for CHANGELOG.md.
7. The test guard and the pixel guard hold.
8. `gh pr checks` exits 0.
9. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
10. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
11. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
12. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-list --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Give the share field an id of its own, and announce one message from the insert form

Name: editor-ids  
Tier: show  
Files: `src/lib/admin/ShareLinkPanel.svelte`, `src/lib/admin/ComponentForm.svelte`, `src/tests/**`, `examples/showcase/e2e/preview.spec.ts`, `examples/showcase/e2e/public-preview-tokens.spec.ts`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/preview.spec.ts`, `examples/showcase/e2e/public-preview-tokens.spec.ts`  
Parent: editor-list  
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class: `ordinary`. Build #617: `ShareLinkPanel` builds its
field's id from `$props.id()`, and the three selectors that use the fixed id find the field by
its label, "Preview link". Build #634: in `ComponentForm` the three per-field messages lose
`role="alert"` and stay tied to their field by `aria-describedby`, so the form's one alert is
the only thing a refused submit announces.

```text
Load `cairn-pass`. Build task editor-ids of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. No fixed id: `git grep -n "cairn-preview-share-url" -- src/lib src/tests examples/showcase/e2e | wc -l` prints 0 (today 6), and `grep -c '\$props.id()' src/lib/admin/ShareLinkPanel.svelte` prints 1 (today 0).
2. Two panels: each of these titles greps to 1 in src/tests/component/ShareLinkPanel.test.ts (today 0): 'gives two share panels on one page two field ids', 'labels each share field with its own label'.
3. One alert: `grep -c 'role="alert"' src/lib/admin/ComponentForm.svelte` prints 1 (today 4), and each of these titles greps to 1 in src/tests/component/ComponentForm.test.ts (today 0): 'announces one message when several fields are refused', 'ties each refused field to its message'.
4. The anchor guard holds for CHANGELOG.md.
5. The test guard and the pixel guard hold.
6. `gh pr checks` exits 0.
7. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
8. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
9. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
10. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-ids --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Name the menu on its own screen

Name: editor-nav  
Tier: show  
Files: `src/lib/admin/NavTree.svelte`, `src/lib/sveltekit/nav-routes.ts`, `src/lib/site/nav-layout.ts`, `src/tests/**`, `examples/showcase/e2e/**`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/*-helpers.ts`  
Parent: editor-ids, editor-head  
Launch: Opus at medium

Minutes: 65, time clause 130. Risk class: `ordinary`. The baseline rule applies. Build #545:
when a site declares one menu and relabels the `nav` screen in `navLayout`, `navLoad` returns
that relabel as `menu.label`, so the sidebar and the `<h1>` show one name. Build #542: the
screen's copy comes from `data.menu.label`. The saved message reads "`<label>` saved.", the
list's label reads "`<label>` items", and the button reads "Save changes", as Tags and Tidy
settings do. The save action doesn't change.

```text
Load `cairn-pass`. Build task editor-nav of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The copy: `git grep -nE "Save navigation|Navigation saved|Navigation items" -- src/lib src/tests examples/showcase/e2e | wc -l` prints 0 (today 16).
2. The title: each of these titles greps to 1 under src/tests (today 0): 'titles the screen with the navLayout relabel when one menu is declared', 'keeps each menu label when two menus are declared', 'names the menu in the saved message and the list label'.
3. The save is as it was: `git diff <base>...HEAD -- src/lib/sveltekit/nav-routes.ts | grep -cE '^[+-].*(backend\.commit|branchHead|version)'` prints 0.
4. The relabel's doc comment tells the new behavior (#545): `grep -c "Relabels the screen's sidebar link\. \*/" src/lib/site/nav-layout.ts` prints 0 (today 1). The comment on `label` says a relabel of the `nav` screen also titles that screen when the site declares one menu, and the review checks it against `navLoad`.
5. The words went through `register-check`, and the pull request quotes its verdict.
6. The baseline rule holds: every changed baseline is named in the pull request, and `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -- '-snapshots/' | grep -vc 'admin-zero-nav'` prints 0.
7. The anchor guard holds for CHANGELOG.md.
8. The test guard holds.
9. `gh pr checks` exits 0, on a commit the session pushed.
10. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
11. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
12. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
13. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-nav --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 130 minutes.
```

### Close the focus and announcement gaps on the settings screens

Name: editor-focus  
Tier: show  
Files: `src/lib/admin/NavTree.svelte`, `src/lib/admin/VocabularyAdmin.svelte`, `src/lib/admin/ManageEditors.svelte`, `src/lib/admin/FieldInput.svelte`, `src/lib/admin/CairnTidySettings.svelte`, `src/lib/admin/EditPage.svelte`, `src/tests/**`, `examples/showcase/e2e/**`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/*-helpers.ts`  
Parent: editor-nav  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. Build #297, apart from the empty state's
height, which `editor-layout` takes. Removing the last row on Navigation or Tags moves focus to
the screen's add control, with no change to `EmptyState`. A successful row action on Editors
keeps focus in the table. `warnLength` also runs when the field mounts and when a Tidy
suggestion writes its value. The edit screen's title input takes the `validator` class, so a
refused title shows as invalid. Five buttons read "Saving…" while pending, as the edit page's
Save does: Save on Navigation, Tags, and Tidy settings, and the Editors row and Add buttons. No
baseline changes, since each state shows only during or after an action.

```text
Load `cairn-pass`. Build task editor-focus of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. Focus: each of these titles greps to 1 under src/tests/component (today 0): 'moves focus to the add control when the last navigation row is removed', 'moves focus to the add control when the last tag is removed', 'keeps focus in the editors table after a row action succeeds'.
2. Length: each of these titles greps to 1 under src/tests/component (today 0): 'warns about a stored value that is already out of bounds', 'warns when a Tidy suggestion writes a value out of bounds', 'marks a refused title as invalid'.
3. Pending: each of these titles greps to 1 under src/tests/component (today 0): 'Navigation: Save reads Saving… while the save is pending', 'Tags: Save reads Saving… while the save is pending', 'Tidy settings: Save reads Saving… while the save is pending', 'Editors: the row button reads Saving… while its action is pending', 'Editors: Add editor reads Saving… while it is pending'. Each holds the request open and reads the button's text.
4. No toolkit change: `git diff --stat <base>...HEAD -- src/lib/admin-toolkit scripts/checks | wc -l` prints 0.
5. The words went through `register-check`, and the pull request quotes its verdict.
6. The anchor guard holds for CHANGELOG.md.
7. The test guard and the pixel guard hold.
8. `gh pr checks` exits 0.
9. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
10. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
11. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
12. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-focus --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Fix the narrow-width and spacing finds

Name: editor-layout  
Tier: show  
Files: `src/lib/admin/CairnTidySettings.svelte`, `src/lib/admin/VocabularyAdmin.svelte`, `src/lib/admin/CairnMediaLibrary.svelte`, `src/lib/admin/EditDesk.svelte`, `src/lib/admin-toolkit/ListToolbar.svelte`, `src/tests/**`, `examples/showcase/e2e/**`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/*-helpers.ts`  
Parent: editor-focus  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `ordinary`. The baseline rule applies. Build #294: at
320 a "Not yet available" row on Tidy settings stacks under its label. Build #296: the filter
row's scroll cue becomes a `background-attachment: local` scroll shadow on the container, so it
takes no width, fades to the surface it sits on, and shows at both ends. That also removes
#295's sliver at the clipped edge. Build the rest of #295: the reserved status line above "Add
a tag" takes no height while empty and stays in the DOM as a live region; the media tile's
badge reads `used 1`; a long tag doesn't break at its hyphen at 320; and the edit page's
overflow button, at rest, draws its glyph at 3:1 or better against the header band's background
in the light theme. Build #297's last part: the Tags screen caps the empty state's height from
its own wrapper, with no new `EmptyState` prop, so the seed section and Save stay in view.

```text
Load `cairn-pass`. Build task editor-layout of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit.
1. #294: 'stacks a Not yet available row under its label at 320' greps to 1 under src/tests/component (today 0).
2. #296: `grep -c "background-attachment" src/lib/admin-toolkit/ListToolbar.svelte` prints 1 or more (today 0); `grep -c "flex: 0 0 2rem" src/lib/admin-toolkit/ListToolbar.svelte` prints 0 (today 1); 'adds no width to a filter row that fits' greps to 1 in src/tests/component/ListToolbar.test.ts (today 0).
3. #295: each of these titles greps to 1 under src/tests/component (today 0): 'reserves no height for an empty tag status line', 'keeps the tag status line in the page as a live region', 'keeps a hyphenated tag on one line at 320', 'reads the usage badge as one phrase'.
4. Contrast, by a script: 'draws the overflow button at 3 to 1 or better against the band in the light theme' greps to 1 under src/tests/component (today 0). It reads the glyph's computed color and the band's computed background under the `cairn-admin` theme, with the button at rest, and computes the WCAG ratio. The pull request quotes the ratio (today 2.55:1 by #295).
5. The Tags screen: 'keeps Save in view on an empty Tags screen at 1440 by 900' greps to 1 under src/tests/component (today 0).
6. No new surface: `git diff --stat <base>...HEAD -- src/lib/admin-toolkit/EmptyState.svelte scripts/checks | wc -l` prints 0.
7. The baseline rule holds: every changed baseline is named in the pull request beside the item that moved it, and `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -- '-snapshots/' | grep -cE 'sign-in|confirm|auth-login|theme-kit|command-palette|admin-edit-banner'` prints 0.
8. The anchor guard holds for CHANGELOG.md.
9. The test guard holds.
10. `gh pr checks` exits 0, on a commit the session pushed.
11. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
12. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
13. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
14. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-layout --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Draw every admin icon as a Lucide glyph at a size on the scale

Name: editor-glyphs  
Tier: show  
Files: `src/lib/admin/*.svelte`, `src/lib/admin/admin-icons.ts`, `src/lib/admin/editor-folding.ts`, `src/lib/admin/cairn-favicon.ts`, `src/lib/admin-toolkit/MediaPicker.svelte`, `src/lib/admin-toolkit/CairnLogo.svelte`, `src/tests/**`, `examples/showcase/e2e/**`, `CHANGELOG.md`  
Exempt: `src/tests/**`, `examples/showcase/e2e/*.spec.ts`, `examples/showcase/e2e/*-helpers.ts`  
Parent: editor-layout, editor-list, editor-ids  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `ordinary`. The baseline rule applies. This is the
pixel half of #64, with `admin-5-08`. Each hand-drawn icon SVG under `src/lib/admin` and
`src/lib/admin-toolkit` becomes its Lucide component, drawn at the admin's 1.75px stroke with
no stroke of its own, as an attribute or a prop. What stays inline is art or data, not an icon:
the logo, the icon picker's site-supplied glyph, and any `HelpHome` drawing the task names with
its reason. Each icon lands on the scale: 12, 14, 16, 20, 24, or 32px. A size off it moves to
the nearest step, so 11px becomes 12 and 28px becomes 24.
`src/tests/unit/icon-scale.test.ts` holds it. It parses every component tag whose name ends in
`Icon`, across lines, reads a size written as `h-N w-N`, `w-N h-N`, or `size-N`, and fails on
an icon with no size or one off the scale. `CsrfField.svelte` holds no icon and doesn't change.

```text
Load `cairn-pass`. Build task editor-glyphs of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. DIRS is `src/lib/admin src/lib/admin-toolkit`.
1. Lucide: `grep -rn "<svg" DIRS --include=*.svelte | wc -l` prints 9 or fewer (today 36), and the pull request names each one left with its reason.
2. One stroke: `grep -rhoE 'stroke-width="[0-9.]+"' DIRS --include=*.svelte | grep -vc '"1.75"'` prints 0 (today 17), and `git grep -nE "strokeWidth=|stroke-width=\{" -- DIRS | wc -l` prints 0 (today 0).
3. The test: `npx vitest run --project unit src/tests/unit/icon-scale.test.ts` exits 0 (today no file), and each of these titles greps to 1 in it: 'reads an icon tag that spans several lines', 'reads a size written as a pair in either order or as size-N', 'fails an icon sized off the scale', 'fails an icon with no size', 'reads at least 177 icons in the admin and the toolkit', 'passes the admin and the toolkit'.
4. No odd sizes: `grep -rhoE '\b(h|w|size)-\[[0-9.]+rem\]' src/lib/admin/MediaHeroField.svelte | wc -l` prints 0 (today 7).
5. The checks and triangles: `git grep -c 'M10.29 3.86\|M20 6 9 17l-5-5' -- DIRS` prints nothing (today 5 files).
6. The baseline rule holds: every changed baseline is named in the pull request, and `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -- '-snapshots/' | grep -cE 'sign-in|confirm|auth-login'` prints 0.
7. The anchor guard holds for CHANGELOG.md.
8. The test guard holds.
9. `gh pr checks` exits 0, on a commit the session pushed.
10. No backlog commit: `git diff --name-only <base>...HEAD -- BACKLOG.md | wc -l` prints 0. Each finding goes under `## Findings outside the task`, as "Departures" says; that overrides `CLAUDE.md`'s `/standards:log-issue` line.
11. The review read the head: the task-score's `reviewedSha` equals `git rev-parse HEAD` when the pull request is marked ready. Any commit after the review, a baseline closing commit or a changelog commit included, gets a fresh review first.
12. No ask heading: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0 (on #328 today, 1). A call taken goes under `## Decisions`; only an answer Geoff must give before merge earns `## For Geoff`, and that makes the task an ask.
13. The Show check, run last: `claude-show-merge glw907/cairn-cms <n> --spec docs/internal/plans/2026-12-05-editor-spec.md --task editor-glyphs --dry-run` prints `pass review`, `pass body`, `pass files`, `pass size`, and `pass current` (for #328 today: fail body, files, and size).
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Write every icon size one way, and bring the design system up to date

Name: editor-icons  
Tier: ask  
Files: `src/lib/admin/**`, `src/lib/admin-toolkit/**`, `src/tests/unit/**`, `.claude/skills/cairn-following-admin-design/references/admin-design-system.md`  
Parent: editor-glyphs  
Launch: Sonnet at medium

Minutes: 70, time clause 140. Risk class: `ordinary`. This is the rest of #64, and it changes
no pixel. Every Lucide icon's size is written `size-N`, with N one of 3, 3.5, 4, 5, 6, or 8, in
place of the pair. `icon-scale.test.ts` then also fails on a size written as a pair and on an
inline `<svg` outside the list `editor-glyphs` named. The design system's "Icons" section gains
a table of six rows, one for each step, giving its class, its pixel size, and where the code
uses it. Its "Dialog" recipe names `AdminDialog.svelte` as the one shell, with what the shell
owns and what a caller passes. The stroke rule stays as it is.

```text
Load `cairn-pass`. Build task editor-icons of docs/internal/plans/2026-12-05-editor-spec.md under its "Every task" rules. Each item holds on the final commit. DOC is .claude/skills/cairn-following-admin-design/references/admin-design-system.md.
1. One form: each of these titles greps to 1 in src/tests/unit/icon-scale.test.ts (today no file): 'fails an icon sized with a height and width pair', 'fails an inline svg outside the named list', 'fails a named inline svg that is gone'. `npx vitest run --project unit src/tests/unit/icon-scale.test.ts` exits 0, and its earlier tests keep their lines: `git diff <base>...HEAD -- src/tests/unit/icon-scale.test.ts | grep -cE "^-\s*(it|test)\("` prints 0.
2. The line greps agree: `grep -rhoE '<[A-Z][A-Za-z]*Icon[^>]*class="[^"]*' src/lib/admin src/lib/admin-toolkit --include=*.svelte | grep -cE '\b[hw]-[0-9.]+ [hw]-[0-9.]+'` prints 0 (today 162).
3. The scale is written down: `grep -cE '^\| `size-(3|3\.5|4|5|6|8)` \| (12|14|16|20|24|32)px \|' DOC` prints 6 (today 0).
4. The dialog recipe: `grep -c 'a native `<dialog class="modal">` with a `modal-box`' DOC` prints 0 (today 1), and `grep -cE '^- \*\*Dialog:\*\* .*`AdminDialog\.svelte`' DOC` prints 1 (today 0). That bullet names `open(origin)`, `close()`, the focus return, and the backdrop, and `standards:diff-reviewer` checked it against the component.
5. No pixel moved: the pixel guard holds.
6. No export moved: `git diff --stat <base>...HEAD -- scripts/checks | wc -l` prints 0.
7. The test guard holds.
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

## Departures

Approving this spec grants two departures from `cairn-build`, for this chain only. Both held in
round `errors`.

- A task files nothing in `BACKLOG.md`, because sibling tasks would collide there and the Show
  check refuses the path. For this chain that overrides the lines in the repo `CLAUDE.md`,
  `cairn-build` "Close checklist", and `building-from-specs` that send a finding to the backlog through
  `/standards:log-issue`. A finding goes under `## Findings outside the task` in its pull
  request, and your session files them at a sitting.
- A task writes `CHANGELOG.md` only by replacing its own anchor, and a task with no anchor
  leaves the file alone.

The approval commit lands on `main` before the chain starts. It holds this spec and the
research file. It adds nine anchors at the end of `## Unreleased` in `CHANGELOG.md`, each
followed by a blank line: `<!-- entry: editor-<name> -->` for `head`, `key`, `dialog-list`,
`list`, `ids`, `nav`, `focus`, `layout`, and `glyphs`. It adds `<!-- entry: editor-head -->` at
the end of `## Unreleased` in `MIGRATION-NOTES.md`. It adds one allow rule to
`.claude/settings.json`, beside the `publish.yml` one, through `claude-infra`:
`Bash(gh workflow run e2e.yml --ref * -f update_snapshots=true)`. Six tasks send that dispatch:
the three `editor-shots` tasks, `editor-nav`, `editor-layout`, and `editor-glyphs`.

## Launch

You start the chain in your own session, from the main checkout, with `claude-as chain`, as
`building-from-specs` "Chains" says. That session runs the launch checks and the usage read
while you are there, then arms:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-05-editor-spec.md, by building-from-specs "Chains".
```

Your chain session counts as working, so two tasks run beside it. `editor-calls` and
`editor-shots-edit` launch first, so a refused baseline dispatch shows early. `editor-calls` is
ready about two hours in and `editor-head` about four; one sitting at four hours takes both. From that merge the
longest path is 16 tasks and about 1,665 planned minutes with the tick waits, 28 hours, or
about 25 at the measured 0.9. `docs/STATUS.md` carries the `/loop` line.

## Decision records

Approval accepts three, and the research file holds each in full.

- `editor-calls` writes `0004-admin-requests.md`: a script in the admin reaches the server only
  through `postAdminAction` or `sendAdminRequest`, which add the CSRF header, and a component
  reads the token only through `useCsrfToken()`.
- `editor-key` writes `0005-keyed-entry-mount.md`: a screen's per-entry state resets by a keyed
  mount, never by an effect that rewrites each field.
- `editor-dialog-shell` writes `0006-admin-dialog.md`: every modal in the admin is an
  `AdminDialog`, which stays internal.

## Backlog edits

The spec closes milestone `surface`. Your session lands these after the last merge. Archive
#611, #298, #297, #296, #295, #294, #293, #292, #545, #544, #542, #64, #609, #617, and #634.
Remove the `surface` heading and its line in the milestone list. #640 and #633 keep, each with
the retries this chain's pull requests name. #632, #638, and #639 keep. No full sweep is due.

## After the last merge

Your session runs five checks on `main`. `wc -l < src/lib/admin/EditPage.svelte` prints under
1600. `grep -rl '<dialog' src/lib/admin --include=*.svelte` prints
`src/lib/admin/AdminDialog.svelte` alone.
`grep -rl "X-Cairn-CSRF" src/lib/admin --include=*.ts --include=*.svelte | grep -v '\.test\.' | wc -l`
prints 1. `npx vitest run --project component src/tests/component/EditPage.test.ts` exits 0 at
242 passed or more. And
`git log --format=%an d1b582498..HEAD -- examples/showcase/e2e/admin-visual.spec.ts-snapshots | sort -u`
names `github-actions[bot]` alone.

## Calls Claude made

- Twenty-five tasks, not the route's four passes, so each fits 90 minutes.
- Three tasks add 34 baselines before the first structural move, one for each state the moves
  touch and no baseline holds. They are three because 34 flows don't fit 90 minutes, and serial
  because the regeneration reads one spec file.
- The new baselines set `maxDiffPixels: 0` and frame one element each, and each task proves
  them over three runs. The suite's 120 stays for the old ones; its config calls re-costing
  that a roadmap item.
- Every dialog task pins, per dialog, the attributes the research file's table lists, before it
  converts.
- The keyed mount is adopted (`admin-3-01`, `admin-9-08`). The route's item that adds each new
  module to the reset-coverage list is dropped with the test, as the target check foresaw.
- The 2026-12-07 re-screen keeps the seven unlaunched Show tasks Show: no path the amendment
  adds is Ask-only. Two approved globs already cover Ask-only files that no goal touches:
  `examples/showcase/e2e/**` covers the two `preview/[token]` route fixtures, and
  `src/lib/admin/*.svelte` covers `CsrfField.svelte`. A pull request that changed one would be
  an ask by the script's path check.
- `editor-dialog-list` lists the five media dialog files, `CairnMediaLibrary.svelte`, and
  `dialog-origin.ts`, because its item 4 counts the files that import the origin helpers, and
  four end-to-end files that find its three dialogs. `editor-list` lists the editors' page that
  quotes the refusal. `editor-glyphs` lists the two scripts that draw an SVG and the logo.
- `editor-dialog-list` item 4 leaves `CairnMediaLibrary.svelte` out of its count (amended
  2026-12-07). That file calls the origin helpers for its details slide-over, a panel and not a
  dialog, and it did so when the research file counted 9, so the count as approved could not
  reach 2.
- `editor-nav` lists `src/lib/site/nav-layout.ts`, whose doc comment on a `navLayout` relabel
  changes with #545.
- Twenty-two tasks are Show, since their files reach no Ask-only path. `editor-head` is Ask
  because it changes what a save refuses and the public snapshot. `editor-icons` is Ask because
  the design system sits under `.claude/**`, and the "Dialog" recipe waits for it.
- `stock-2`'s routing change will land in the split modules and `EditDesk.svelte`, not in one
  file. That is the cost of running `editor` first.
- `editor-calls` changes no file under `src/lib/sveltekit`. It keeps its `auth-data` class
  because it carries the CSRF header for every scripted request.
- `postAdminAction` takes the token getter as its first argument, because a plain function
  can't read a Svelte context when it is called. `useMediaUrl()` lives in `admin-toolkit`,
  which `check:layers` requires.
- The state modules number five, as the route says. `body`, the references, the keyboard
  handling, and zen mode stay in the component. Each state and markup task carries a line count.
- Six child components, named here. The edit screen's own dialogs move in `editor-dialog-edit`,
  not in the markup tasks.
- #293 compares a digest of the section, not the branch head, so another editor's publish
  doesn't refuse a settings save. It removes the one-click overwrite: after a conflict the
  editor reloads (Geoff's ruling, above). The head race keeps a second sentence, since a second try clears it.
- #293 accepts a save that posts no `version`, so a site's own form keeps working, and its
  `Consumers must:` line is `nothing.` (coordinator's call).
- #293's digest reads the section as the file holds it, the raw `tidy` block included, never a
  resolved value, so a changed runtime default refuses nothing (coordinator's call).
- The approval commit adds the allow rule for the baseline dispatch (Geoff's ruling, above). Without it the six tasks
  that write a baseline may each stop as a draft.
- #292 is a unit test with two exemptions keyed by file and class, not an audit rule a site
  would also run.
- #298 routes the late refusal to the polite region. Closing stays allowed during the request.
- `admin-1-07` is ruled out: the prune stays an effect, with a pin and a comment.
- `admin-1-01`, `admin-1-02`, and `admin-6-05` keep their full-page post and state why, as the
  errors round settled `admin-2-08`.
- `admin-9-09` is built with its caveat: the chip returns when the text matches again.
- #542's button reads "Save changes", the wording Tags and Tidy settings use.
- #297 moves focus to the add control, and caps the Tags empty state from the screen, so
  `EmptyState` gains no public prop.
- #64 keeps six sizes, 12 to 32px (Geoff's ruling, above), so only off-scale icons move. Survey's four sizes would move
  32 icons from 12px to 14. The scale test arrives with the glyphs and tightens with the
  rewrite.
- The polish tasks that change a baseline run one after another, since two branches can't both
  rewrite one PNG. From 2026-12-07 `editor-ids` waits on `editor-list` and `editor-nav` on
  `editor-ids`, so the last seven run one at a time. Each writes `CHANGELOG.md`, and
  `claude-show-merge`'s `current` check refuses a pull request when `main` changed one of its
  paths since its merge base, so a second sibling would come back an ask.
- Sonnet builds `editor-tests`, `editor-media`, `editor-ids`, and `editor-icons`, where the spec
  names each change. Opus builds the rest.
- No base run is used. `git restore --source` was refused in two errors tasks. A pin must fail
  under a named break instead.

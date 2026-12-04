# Approve round `errors`: a failure is sorted by who can fix it, and a check holds the sort

Status: approved (Geoff, 2026-12-04)

This spec sorts every failure `src/lib` raises. One an owner or a site developer can fix becomes a
`CairnError` with a registered condition and a remedy, and one that marks a mistake in engine code
stays a plain `Error` on a list of 31, under the route's cap of 55. A new check, `check:errors`,
holds the sort and a rule against bare `console` calls. The round also folds six error subclasses,
gives each duplicated function one copy, and builds #612, #323, #320, and #626. Twelve tasks run in
one night, two at a time beside your chain session, after the process-cleanup chain has merged.
Nothing merges overnight: you merge all twelve pull requests at one morning sitting. The approval
covers the tasks, the stack and its departures, eight new conditions, one decision record, and the
backlog edits. `2026-12-04-errors-research.md` holds the evidence, measured at `6b015d6d4` and
unchanged at `2bf35410f`.

## Intent

The typed-error rule Geoff approved in queue document `20261117-070713-d82261`: "A failure is
sorted by who can fix it." The route's outcome: "Every failure an owner or a site developer can fix
is a typed `CairnError` with a registered condition, and `check:errors` holds it. A throw that
marks a programmer's mistake stays a plain `Error` on a named list. Each duplicated function has
one copy."

Goals: `check:errors` passes with no pending file; the list holds 31 plain throws, each by file and
message with a reason; `CairnError` stays closed to site code; the 17 `errors` findings of the
audit, its rulings 4 and 7, and #612, #323, #320, and #626 are built. Non-goals: no version bump or
publish, no `editor` or `command` finding, and no change to a status code. A typed throw's message
keeps its words and gains its condition's remedy after them. A plain throw that stays gains a
`cairn: ` prefix and nothing else.

The spec fails, even with green checks, if a typed throw's message is reworded, if a status code or
an expected status in an integration test changes, if a test is loosened or deleted to let a
conversion pass, if a removed name keeps an alias, or if a log record gains a token or a session id.

## Approaches

1. One chain of the route's three passes, each after the last merges: plainest, and three sittings.
2. One check task, then one sweep of all 148 pending throws: no conflicts, but a task far past 90
   minutes.
3. A tree, the pick, because the overnight goal needs it. Two tasks run at a time, the sweeps
   touch separate files, and two stack on the reader task. The research file's overlap table shows
   which files two tasks share.

## When it goes wrong

- A parent's branch doesn't merge cleanly. The task runs `git merge --abort`, edits nothing, and
  ends, and the tick stops that branch.
- A task reaches its time clause. Its draft says what is left, and its children don't launch.
- A task finds a throw that must stay plain. It leaves the throw and its count in its pending
  file, and lists it under `## For Geoff`. Your session adds the list entry at the sitting. The
  cap leaves room for 24.
- You send a parent back. After its fix merges, each task stacked on it is sent back to merge
  `origin/main`, take a new `<base>`, and rerun the gate.

## Mechanisms and assumptions

The tasks, reviews, tick, and Ask tier are documented in `building-from-specs`. The stack is the
layers run's, assembled from documented `git merge` behavior. The check reads the TypeScript syntax
tree, as `check:layers` does. The research file quotes a probe for each.

1. A syntax-tree read tells a plain error from a typed one in every form: thrown, built then
   thrown, passed to `Promise.reject`, a built-in class, called without `new`, and in a component
   script. The scan script did, on a file per form. This is the least proven part: `errors-check`
   builds the real check, so it goes first.
2. No conversion changes a branch. Three catch sites compare a condition id, all
   `config.bindings-missing`, and no code reads a converted message.
3. A new condition needs a heading on `docs/admin/is-it-working.md`, or `check:readiness` fails
   (probed).
4. `git restore --source=<base> --staged --worktree -- src/lib` puts the old source under the new
   tests inside one worktree, and the same command with `HEAD` puts it back (rehearsed).

## Settled decisions

- The scope is the route's round `errors` with the audit's 17 findings, rulings 4 and 7 ("all
  yes", `engine-rulings.md` `cleanup-audit-rulings`), and #612 (Geoff, 2026-12-01).
- `CairnError` stays closed (structure design ruling 7). The event is renamed now (ruling 10).
- Builds go straight to the target: no alias, no re-export stub, no old form beside the new
  (Geoff, `20261117-182509-a29435`).
- Where code-idioms E1 conflicts with the typed-error rule, the rule wins, because a declaration
  mistake is one a site developer fixes. The conversion meets the E1 prefix findings on those
  throws, and a throw that stays plain takes the `cairn: ` prefix. A condition may cover a family
  of throws.
- No status code changes, and nothing merges overnight.

## Every task

Your chain session runs the tick. Every gate is `cairn-build` "The gate", every review and the
pull request follow `building-from-specs`, and a goal also needs `gh pr checks` to exit 0. The tick
launches each task with its fenced `text` block, copied byte for byte. These rules bind every task:

- `<base>` is the SHA `HEAD` names once the task's parents are merged in, or `origin/main`'s SHA
  with no parent. The task prints it before its first edit and reuses it, never the word `HEAD`.
  A task that merges `origin/main` after a send-back takes the SHA `HEAD` names after that merge
  as its new `<base>`, prints it, and uses it.
- `scan <args>` means `node docs/internal/plans/2026-12-04-errors-scan.mjs <args>`, run from the
  worktree root. The research file says what each mode prints.
- A typed throw keeps the message it has today, byte for byte, as its `message`. Only its class
  and its condition change, and the research file's sort table names the condition. The two
  exceptions are a remedy its condition now carries: `GITHUB_NEXT_STEP` and the manifest's
  regenerate sentence. No throw takes `config.bindings-missing`.
- A test file keeps its path and is edited in place.
- **The test guard** is three commands. `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails)\b|toThrow(Error)?\((CairnError|Error)?\)|toBeInstanceOf\()'`
  prints 0, so no added line skips a test or asserts only that something threw.
  `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0. And
  `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at `<base>`
  (today 6932).
- **A base run** shows a test passes on the code as it was. Run
  `git restore --source=<base> --staged --worktree -- src/lib`, then the test by its title, then
  `git restore --source=HEAD --staged --worktree -- src/lib`. The test exits 0, and afterwards
  `git status --short` prints nothing.
- **The list guard** is a sweep task's. `git ls-files scripts/checks/errors-pending/<task>.json | wc -l`
  prints 0. `git diff --stat <base>...HEAD -- scripts/checks/errors.json scripts/checks/check-errors.mjs scripts/checks/fixtures/errors | wc -l`
  prints 0. `npm run check:errors` exits 0. A sweep task changes nothing else of the check.
- **The status guard** is an `auth-data` task's. `scan status` prints `41 3 117 35 9`.
  `git diff -U0 <base>...HEAD -- src/tests/integration | grep -cE '^-[^-].*\b[345][0-9]{2}\b'`
  prints 0, or the pull request quotes each line it counts and says why it names no status.
- **The anchor guard**: `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only
  `-<!-- entry: <task> -->`, and the same over `MIGRATION-NOTES.md` where the task's `Files:` line
  names it. No other task writes either file.
- Words a person reads go through `register-check` for their reader: a condition and a checklist
  section for an owner, a message and a skill page for a site developer.
- A change to a packaged skill runs `npm run emit:template` bare.
- A task marked `auth-data` launches on Opus at medium, adds
  `standards:web-auth-security-reviewer`, writes the test for a converted throw no integration test
  reaches before it converts it, and runs the live admin smoke of `cairn-build` "Close checklist"
  on the port its section names, stopping the Worker through the background task that started it.
- A `test` job that fails with `Could not get lock /var/lib/dpkg/lock-frontend` is #632: the task
  reruns it once with `gh run rerun <id> --failed` and says so. Any other red is a real failure.

## Tasks

Stops: one sitting, after the run. Geoff's merges, in order: `errors-check`, `errors-conditions`,
`errors-readers`, `errors-mdast`, `errors-access`, `errors-classes`, `errors-github`,
`errors-refusals`, `errors-declare`, `errors-content`, `errors-tools`, and `errors-admin`. Under the
stack no task waits on a merge overnight.

### Add `check:errors` with today's plain throws listed

Name: errors-check  
Tier: ask  
Files: `scripts/checks/check-errors.mjs`, `scripts/checks/errors.json`, `scripts/checks/errors-pending/**`, `scripts/checks/fixtures/errors/**`, `scripts/checks/registry.mjs`, `scripts/checks/gate-table.json`, `src/tests/unit/**`, `package.json`, `.claude/skills/cairn-build/references/gate-tiers.md`, `docs/decisions/0003-*.md`  
Parent: none  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `runner`. Write record 0003 as `Accepted` first. The
check reads every script under `src/lib`, tests aside, and fails on: a plain error no list allows,
in each form assumption 1 names; a `CairnError` whose condition is no registered string; an error
class `errors.json` doesn't name; a `console` call outside its kept files; a kept throw whose
message lacks `cairn: ` or a command prefix, unless its entry carries `until`; a list entry or a
pending count nothing matches; and a kept list of more than 55. It copies the seed folder as
`scripts/checks/errors.json` and `scripts/checks/errors-pending/`, and the research file's "The
list and the pending files" gives the matching rule. The row takes group `full` and buckets
`engine` and `scripts`. `src/tests/unit/cairn-error-closed.test.ts` loads every path in the built
package's `exports`, wildcard paths included, and fails if any value is the `CairnError`
constructor under any name. Without `dist` it fails with the `npm run package` message, as
`delivery-dist-spawn.test.ts` does, and never skips. The pull request carries under
`## Before merge` the `test.yml` step, since `.github/**` is held. Your session runs it on the
branch, commits, and pushes: `sed -i '/^      - run: npm run check:layers$/a\      - run: npm run check:errors' .github/workflows/test.yml`,
checked by `grep -c 'run: npm run check:errors' .github/workflows/test.yml` printing 1.

```text
Load `cairn-pass`. Build task errors-check of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit.
1. Record: `ls docs/decisions/0003-*.md | wc -l` prints 1 (today 0).
2. The check passes: `npm run check:errors` exits 0 (today: Missing script).
3. The row: `node -e "import('./scripts/checks/registry.mjs').then(m=>{const r=m.CHECKS.find(c=>c.name==='check:errors');console.log(r?Object.keys(r.groups).join(',')+' '+r.buckets.join(','):'none')})"` prints `full engine,scripts` (today `none`), and `npx vitest run --project unit src/tests/unit/check-registry.test.ts src/tests/unit/check-form.test.ts` exits 0.
4. The seed: `diff -r docs/internal/plans/2026-12-04-errors-seed/pending scripts/checks/errors-pending` and `diff docs/internal/plans/2026-12-04-errors-seed/errors.json scripts/checks/errors.json` print nothing (today: No such file).
5. The cap: `node -e "const e=require('./scripts/checks/errors.json');console.log(e.plain.reduce((n,p)=>n+(p.count||1),0),e.classes.length,e.console.length)"` prints `31 4 6`, and `ls scripts/checks/errors-pending | wc -l` prints 8.
6. The tests: `npx vitest run --project unit src/tests/unit/check-errors.test.ts` exits 0, and each of these titles greps to 1 in it: 'fails a plain throw no list allows', 'fails an error built on one line and thrown on another', 'fails Promise.reject of a plain error', 'fails a built-in error class', 'fails an error called without new', 'fails a plain throw in a component script', 'fails a CairnError whose condition is not registered', 'fails a CairnError whose condition is not a string', 'fails an error class no list names', 'fails a console call outside the kept files', 'fails a kept throw with no cairn prefix', 'fails a list entry no throw matches', 'fails a pending count the file does not hold', 'fails a kept list of more than 55', 'passes with no pending folder', 'ignores a throw inside a string or a comment', 'names no source path in the check script'.
7. It fails on the real tree: `rm scripts/checks/errors-pending/errors-refusals.json; npm run check:errors` exits 1 and names src/lib/sveltekit/condition-response.ts. After `git restore scripts/checks/errors-pending/errors-refusals.json`, `sed -i 's/cairn: unreachable arm in/unreachable arm in/' src/lib/content/unreachable.ts; npm run check:errors` exits 1 and names src/lib/content/unreachable.ts. After `git restore src/lib/content/unreachable.ts`, `git status --short` prints nothing and `npm run check:errors` exits 0.
8. Closed: after `npm run package`, `npx vitest run --project unit src/tests/unit/cairn-error-closed.test.ts` exits 0 with none skipped; each of these titles greps to 1 in it (today no file): 'exports the CairnError constructor from no package path', 'flags a module that re-exports the built CairnError constructor'; `grep -c skipIf src/tests/unit/cairn-error-closed.test.ts` prints 0. The second test's fixture imports the constructor from `dist`, not from `src`.
9. The scan agrees: `scan summary` prints `plain 166 typed 10 unregistered 0 classes 10 console 31` (today the same).
10. The test guard holds.
11. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Register the eight conditions and give `CairnError` its `detail`

Name: errors-conditions  
Tier: ask  
Files: `src/lib/diagnostics/**`, `src/tests/unit/cairn-error.test.ts`, `src/tests/unit/conditions.test.ts`, `docs/admin/is-it-working.md`, `.claude/skills/cairn-writing-engine-code/references/code-idioms.md`  
Parent: none  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `ordinary`. The eight conditions are the research file's
"The conditions" table. `github.request-failed` takes `GITHUB_NEXT_STEP`'s text as its remedy and
anchors on `#install-the-github-app`, and `content.manifest-invalid` takes the manifest's
regenerate sentence. The other seven anchor on one new section of the checklist page, written by
`cairn-writing-docs` case A, whose heading names the remedy as the page's others do. The page
gains that section and one sentence, and nothing else: its `cairn doctor` wording waits for the
admin track's rebuild and goes under `## Findings outside the task`. A family remedy is one short
sentence that says where the fix is. `CairnError` gains `detail`, the message it was given or the
condition's title, with no remedy, and puts the remedy on its own line when the message has a line
break. Code-idioms E1, E2, E5, and E7 are rewritten to the rule: who can fix it decides the class,
a plain throw opens `cairn: ` and sits on the check's list, a GitHub failure is typed, and the
kept `console` files are the list's.

```text
Load `cairn-pass`. Build task errors-conditions of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The eight: `grep -cE "^  '(config\.declaration-invalid|content\.manifest-invalid|content\.entries-invalid|audit\.cannot-run|github\.request-failed|tidy\.sdk-missing|tidy\.reply-truncated|admin\.action-unaudited)': \{" src/lib/diagnostics/conditions.ts` prints 8 (today 0), and `grep -cE "^  '[a-z.-]+': \{" src/lib/diagnostics/conditions.ts` prints 32 (today 24).
2. `detail`: `grep -c "readonly detail: string" src/lib/diagnostics/error.ts` prints 1 (today 0), and each of these titles greps to 1 in src/tests/unit/cairn-error.test.ts (today 0): 'keeps the message without the remedy in detail', 'falls back to the condition title in detail', 'puts the remedy on its own line after a message of several lines'.
3. The existing text holds: `git diff <base>...HEAD -- src/tests/unit/cairn-error.test.ts | grep -c '^-[^-]'` prints 0, and `npx vitest run --project unit src/tests/unit/cairn-error.test.ts src/tests/unit/conditions.test.ts` exits 0.
4. The checklist: `npm run package && npm run check:readiness` exits 0, and `npm run check:docs-gate` exits 0 (today both exit 0). Over `git diff <base>...HEAD -- docs/admin/is-it-working.md`, `grep -c '^+## '` prints 1 and `grep -c '^-[^-]'` prints 1 or less. A fresh `docs-fact-checker` read the changed lines, and the pull request quotes its findings.
5. The idioms: in .claude/skills/cairn-writing-engine-code/references/code-idioms.md, `grep -c 'converge to this'` prints 0 (today 1), `grep -c SiteConfigError` prints 0 (today 1), `grep -c 'stay plain `Error` carrying the HTTP status'` prints 0 (today 1), and `grep -c 'check:errors'` prints 1 or more (today 0).
6. The words: the `register-check` skill ran on the eight conditions and the new checklist section, and the pull request quotes its verdict.
7. Nothing else moves: `scan summary` prints `plain 166 typed 10 unregistered 0 classes 10 console 31` (today the same).
8. The test guard holds.
9. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Give the media manifest, the log table, and the dev-flag rules one copy each

Name: errors-readers  
Tier: ask  
Files: `src/lib/sveltekit/**`, `src/lib/media/manifest.ts`, `src/lib/log/**`, `src/lib/audit/rules/static/log-event-grammar.ts`, `src/lib/{internal,dev-flag}.ts`, `packages/cairn-cms-dev/src/handle.ts`, `src/tests/**`, `skills/**`, `templates/waymark/**`, `scripts/checks/{api-surface.md,dead-code-baseline.json,check-surface-leaks.json}`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: none  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `auth-data`; smoke port 8801. One function in
`media/manifest.ts`, `readMediaManifest`, takes the raw file text and returns the manifest, and
the context's `parseMediaJson` and `preview.ts`'s `safeParseJson` go, after a preview test that
pins today's answer to a corrupt `media.json`. The context's `commitFailure` member goes, and its
16 callers import `commit-log.ts`. `CAIRN_LOG_EVENTS` moves into `log/events.ts`, the
`CairnLogEvent` type derives from it, and `events-list.ts` goes. `entry.prior_read_failed` becomes
`entry.save_prior_read_failed` (#323), with its `Consumers must:` line. `internal.ts` exports the
three dev-flag rules and the dev package imports them; its copy of `isBuilding` stays. Its two
`cairn-cms-dev: ` throws take `cairn: `.

```text
Load `cairn-pass`. Build task errors-readers of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit.
1. One reader: `git grep -nE "parseMediaJson|safeParseJson" -- src/lib ':!*.test.ts' | wc -l` prints 0 (today 18); `git grep -n "parseMediaManifest(" -- src/lib/sveltekit | wc -l` prints 0 (today 14); `git grep -n "export function readMediaManifest" -- src/lib` prints one line, in src/lib/media/manifest.ts (today none).
2. The pin: `grep -c 'degrades a corrupt media manifest in the preview' src/tests/integration/preview-load.test.ts` prints 1 (today 0), and a base run of `npx vitest run --project integration src/tests/integration/preview-load.test.ts -t 'degrades a corrupt media manifest in the preview'` exits 0.
3. No pass-through: `git grep -n "ctx\.commitFailure" -- src/lib | wc -l` prints 0 (today 16), and `grep -c commitFailure src/lib/sveltekit/content-routes-context.ts` prints 0 (today 3).
4. One table: `git ls-files src/lib/log/events-list.ts | wc -l` prints 0 (today 1); `grep -c "typeof CAIRN_LOG_EVENTS" src/lib/log/events.ts` prints 1 (today 0); `git grep -l "fails a log call whose event name is not in the table" -- src/tests | wc -l` prints 1 (today 0).
5. The name: `grep -rln "entry.prior_read_failed" src packages docs skills templates | grep -v -e test -e fixtures -e docs/internal | wc -l` prints 0 (today 5), and `grep -c "entry.save_prior_read_failed" skills/cairn-extending-a-site/references/log-events.md` prints 1 (today 0).
6. The dev package: `grep -cE 'Change them together|function isLocalHost|DEV_BACKEND_MESSAGE =' packages/cairn-cms-dev/src/handle.ts` prints 0 (today 3); `grep -c dev-flag src/lib/internal.ts` prints 1 (today 0); `grep -c "cairn-cms-dev: " packages/cairn-cms-dev/src/handle.ts` prints 0 (today 2); `npm run check:dev-package` exits 0.
7. The surface: `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base <base>` prints `removed: (none)` and `added: (none)`.
8. No error moved: `scan summary` prints `plain 166 typed 10 unregistered 0 classes 10 console 31` (today the same).
9. The anchor guard holds for both files, and `npm run check:consumers-must` exits 0.
10. The status guard and the test guard hold.
11. The live admin smoke passes on port 8801, and its transcript is in the pull request.
12. `npm run check:layers` and `npm run check:template` exit 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Parse Markdown through one `parseMdast`

Name: errors-mdast  
Tier: ask  
Files: `src/lib/content/{parse-mdast,includes,links,body-scan,media-refs}.ts`, `src/lib/admin/{markdown-format,tidy-validate}.ts`, `src/lib/media/rewrite.ts`, `src/lib/render/{component-grammar,resolve-include}.ts`, `src/tests/unit/**`, `scripts/checks/dead-code-baseline.json`  
Parent: none  
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class: `ordinary`. `content/parse-mdast.ts` exports
`parseMdast(markdown, options)`, whose `gfm` and `directives` options each default to off. Each of
the 14 parse sites in the research file's table calls it with the plugin set it uses today, as a
literal on the call's line with `gfm` before `directives`, so no tree changes:
`component-grammar.ts:112` stays without `gfm`. The render pipeline, the pasted-HTML converter, and
the stringifier keep their own processors.

```text
Load `cairn-pass`. Build task errors-mdast of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. CALLS is `git grep -hE "parseMdast\(" -- src/lib ':!src/lib/content/parse-mdast.ts' ':!*.test.ts'`.
1. One parser: `git grep -n "export function parseMdast" -- src/lib` prints one line, in src/lib/content/parse-mdast.ts (today none).
2. `git grep -l remarkParse -- src/lib ':!*.test.ts' | wc -l` prints 2, src/lib/content/parse-mdast.ts and src/lib/render/pipeline.ts (today 10).
3. `grep -rn 'unified()' src/lib --include=*.ts | grep -v '\.test\.' | wc -l` prints 4 (today 17), and `grep -rl "from 'unified'" src/lib --include=*.ts --include=*.svelte | grep -v '\.test\.' | wc -l` prints 4 (today 11).
4. Each site keeps its plugins: `CALLS | wc -l` prints 14 (today 0); `CALLS | grep -cF '{ gfm: true, directives: true }'` prints 6; `CALLS | grep -cF '{ gfm: true }'` prints 7; `CALLS | grep -cF '{ directives: true }'` prints 1; `grep -F 'parseMdast(' src/lib/render/component-grammar.ts | grep -cF '{ directives: true }'` prints 1; and the same pipe with `'{ gfm: true }'` prints 2 for src/lib/admin/tidy-validate.ts, 2 for src/lib/admin/markdown-format.ts, 2 for src/lib/content/links.ts, and 1 for src/lib/content/media-refs.ts.
5. Each plugin set parses: each of these titles greps to 1 in src/tests/unit/parse-mdast.test.ts (today no file): 'reads a table only with gfm on', 'reads a directive only with directives on', 'reads a directive without gfm'.
6. Nothing else moves: `git diff --stat <base>...HEAD -- src/lib/render/pipeline.ts src/lib/admin/paste-html-to-markdown.ts | wc -l` prints 0, and `scan summary` prints `plain 166 typed 10 unregistered 0 classes 10 console 31` (today the same).
7. The test guard holds, its count no lower than <base>'s plus 3.
8. `npm run check:layers` and `npm run check:dead-code` exit 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Type the declaration throws in `auth` and the guarded routes

Name: errors-access  
Tier: ask  
Files: `src/lib/auth/**`, `src/lib/auth-crypto/browser.ts`, `src/lib/sveltekit/{admin-nav,publish-actions,guard,preview}.ts`, `src/tests/**`, `scripts/checks/errors-pending/errors-access.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions, errors-readers  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `auth-data`; smoke port 8802. The first commit adds
`src/tests/unit/auth-declaration-words.test.ts`, which pins the words of one refusal from each of
`defineRoles`, `defineAccess`, `validateAccessRoles`, `buildCookieName`, the `navLayout` and
`access` validators, `publishActions`, and `identity.logoutUrl`. Then their 42 plain throws, and
the prerendered preview's, become `config.declaration-invalid`. `auth-crypto/browser.ts` stays
plain and takes `cairn: `, and `guard.ts:434` stays as it is. Fold #615: the comment at
`auth/access.ts:152` ends at "admits any editor-capability session".

```text
Load `cairn-pass`. Build task errors-access of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. FILES is `src/lib/auth/ src/lib/auth-crypto src/lib/sveltekit/admin-nav.ts src/lib/sveltekit/publish-actions.ts src/lib/sveltekit/guard.ts src/lib/sveltekit/preview.ts`.
1. All parents: `for p in check conditions readers; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Sorted: the last line of `scan plain FILES` is 2 (today 44), and `scan typed FILES | grep -c 'config\.declaration-invalid'` prints 42 (today 0).
3. The words hold: `scan words <base> FILES` prints one line, for src/lib/auth-crypto/browser.ts, and then `1` (today `0`), and `grep -c "'cairn: @glw907/cairn-cms/auth-crypto is server-only'" src/lib/auth-crypto/browser.ts` prints 1 (today 0).
4. Test before convert: `grep -c 'keeps the words of each declaration refusal' src/tests/unit/auth-declaration-words.test.ts` prints 1 (today no file), and a base run of `npx vitest run --project unit src/tests/unit/auth-declaration-words.test.ts` exits 0.
5. The condition is raised: `git grep -l "names config.declaration-invalid on a role, an access rule, and a nav layout" -- src/tests | wc -l` prints 1 (today 0).
6. #615: `grep -c navFilter src/lib/auth/access.ts` prints 0 (today 1).
7. The list guard holds for errors-access.
8. The anchor guard holds for both files.
9. The status guard and the test guard hold.
10. The live admin smoke passes on port 8802, and its transcript is in the pull request.
11. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Fold the six error subclasses into conditions

Name: errors-classes  
Tier: ask  
Files: `src/lib/nav/site-config.ts`, `src/lib/index.ts`, `src/lib/sveltekit/{admin-action,content-routes-context,content-routes-tidy,content-routes-settings,nav-routes,index}.ts`, `src/tests/**`, `skills/**`, `templates/waymark/**`, `.claude/skills/cairn-writing-docs/evals/site-cases/s01-custom-screen.json`, `scripts/checks/{api-surface.md,dead-code-baseline.json,check-self-use-allowlist.json}`, `scripts/checks/errors-pending/errors-classes.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions, errors-readers  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `auth-data`; smoke port 8803. The first commit adds the
three tests of item 5, which pin the words an editor reads today. Then `NavValidationError`,
`TidyConventionsError`, and `SiteConfigError` become `CairnError('config.site-config-invalid')`,
and `UnauditedActionError`, `TidySdkMissingError`, and `TidyTruncatedError` become
`admin.action-unaudited`, `tidy.sdk-missing`, and `tidy.reply-truncated`. Each catch site changes
as the research file's "The fold, catch site by catch site" gives it, reading `detail` where an
editor sees the text. The tests that assert a class are rewritten in place to assert the message
and `conditionId`. `public-routes.md` and `custom-screen.md` teach the `conditionId` a site
narrows on. Two `Consumers must:` lines cover `SiteConfigError` and `UnauditedActionError`.

```text
Load `cairn-pass`. Build task errors-classes of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. NAMES is `NavValidationError|TidyConventionsError|SiteConfigError|UnauditedActionError|TidySdkMissingError|TidyTruncatedError`.
1. All parents: `for p in check conditions readers; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Folded: `scan classes` prints four lines, for BranchExistsError, CommitConflictError, IngestError, and InstallationTokenError, then `4` (today ten lines, then `10`).
3. No name is left: `git grep -nE "NAMES" -- src/lib src/tests skills docs/admin docs/editors templates .claude/skills scripts/checks | wc -l` prints 0 (today 93).
4. The surface: `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base <base>` prints `removed: SiteConfigError UnauditedActionError` and `added: (none)` (today both `(none)`).
5. An editor reads the same words: these titles grep to 1 (today 0): 'answers a refused menu with the message alone' in src/tests/unit/nav-routes-save.test.ts, 'answers refused tidy settings with the message alone' in src/tests/unit/content-routes-settings.test.ts, and 'answers a refused vocabulary with the message alone' in src/tests/unit/content-routes-vocabulary.test.ts. A base run of `npx vitest run --project unit` over those three files with `-t 'with the message alone'` exits 0.
6. Each condition is raised: each of these titles greps to 1 under src/tests (today 0): 'names admin.action-unaudited when a handler skips the audit', 'names tidy.sdk-missing when the SDK is not installed', 'names tidy.reply-truncated at the output cap', 'names config.site-config-invalid on a config that does not parse'.
7. The list guard holds for errors-classes.
8. The anchor guard holds for both files; `git diff <base>...HEAD -- CHANGELOG.md | grep -c '^+ *Consumers must:'` prints 2; `npm run check:consumers-must` exits 0.
9. The status guard and the test guard hold.
10. The live admin smoke passes on port 8803, with one refused nav save in it, and its transcript is in the pull request.
11. `npm run check:template` exits 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Type the GitHub failures, and read the branch head one way

Name: errors-github  
Tier: ask  
Files: `src/lib/github/**`, `packages/cairn-cms-dev/src/branch-log.ts`, `src/tests/**`, `skills/**`, `templates/waymark/**`, `scripts/checks/errors-pending/errors-github.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `auth-data`; smoke port 8804. The first commit pins
`commitFiles` on a missing branch in `github-atomic-commit.test.ts`. The 14 transport throws become
`github.request-failed`. `GITHUB_NEXT_STEP` leaves each message, since the condition carries it,
so a message reads `<what> failed: <status>`, then a space and GitHub's body where it has one
today. The two key-parse throws in `signing.ts` become `github.app-unreachable`. Build #612:
`headCommitSha` goes, and `commitFiles` calls `branchHeadSha` and throws `GitHub ref <branch>
failed: 404` on `null`. The `commit.failed` record then reads as the research file's "GitHub
failures and #612" gives it: the 404 text with no body, and GitHub's body on another refused
status. `commitFiles: no changes to commit` takes `cairn: ` here and in the dev package's copy.
`log-events.md` says what the `error` field now holds.

```text
Load `cairn-pass`. Build task errors-github of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit.
1. All parents: `for p in check conditions; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Sorted: the last line of `scan plain src/lib/github` is 1 (today 17); the last line of `scan typed src/lib/github` is 0; `scan typed src/lib/github | grep -cvE 'github\.(app-unreachable|request-failed)$'` prints 1, the count line alone (today 1); `scan typed src/lib/github | grep -c 'github\.app-unreachable'` prints 3 (today 1); `scan typed src/lib/github | grep -c 'github\.request-failed'` prints 14 or 15 (today 0).
3. #612: `grep -c headCommitSha src/lib/github/repo.ts` prints 0 (today 3), and `git grep -n GITHUB_NEXT_STEP -- src/lib | wc -l` prints 0 (today 15).
4. Test before convert: `grep -c 'refuses a commit to a missing branch with the 404 text and no response body' src/tests/unit/github-atomic-commit.test.ts` prints 1 (today 0), and a base run of `npx vitest run --project unit src/tests/unit/github-atomic-commit.test.ts -t 'refuses a commit to a missing branch'` exits 0.
5. The record: each of these titles greps to 1 under src/tests (today 0): 'carries the response body of a refused ref read', 'names github.request-failed on a refused read', 'names github.app-unreachable on a key that does not parse', "keeps the request's token out of a failed request's message".
6. The words hold: `scan words <base> src/lib/github` prints two lines, `commitFiles: no changes to commit` and the removed `GitHub ref ${} failed: ${}` of src/lib/github/repo.ts, and then `2` (today 12 lines, then `12`); `git grep -c "cairn: commitFiles: no changes to commit" -- src/lib/github/repo.ts packages/cairn-cms-dev/src/branch-log.ts` prints 1 for each (today nothing).
7. The list guard holds for errors-github.
8. The anchor guard holds for both files.
9. The status guard and the test guard hold.
10. The live admin smoke passes on port 8804, and its transcript is in the pull request.
11. `npm run check:template` and `npm run check:dev-package` exit 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Serve the four refusals from one page, let the limiter's redirect through, and redact the token by value

Name: errors-refusals  
Tier: ask  
Files: `src/lib/sveltekit/{condition-response,refusal-page,csrf-required-page,https-required-page,identity-unresolved-page,identity-unknown-page,auth-routes}.ts`, `src/tests/**`, `.claude/skills/cairn-following-admin-design/references/admin-design-system.md`, `scripts/checks/errors-pending/errors-refusals.json`, `CHANGELOG.md`  
Parent: errors-check  
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class: `auth-data`; smoke port 8805. The first commit, FIRST,
adds `src/tests/unit/refusal-pages.test.ts`, which pins the HTML of the four refusals from today's
code in fixtures, through `renderConditionResponse`. Then one function in `refusal-page.ts` builds
all four, and the four page files go (`sveltekit-3-16`). The two existing page tests keep their
paths. Build #320: `signInRateLimited` rethrows a SvelteKit `redirect` or `error` its resolver
throws, as `createSectionAction` does, and still degrades to open on any other throw. Build #626:
`scrubSendError` also replaces the sign-in token's own value, raw and URL-encoded, wherever it
appears in the error text. `no runtime renderer for condition` takes `cairn: `.

```text
Load `cairn-pass`. Build task errors-refusals of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. FIRST is the commit that added src/tests/unit/refusal-pages.test.ts.
1. The parent: `git merge-base --is-ancestor origin/worktree-errors-check HEAD && echo checked` prints `checked`.
2. One page: `git ls-files src/lib/sveltekit/csrf-required-page.ts src/lib/sveltekit/https-required-page.ts src/lib/sveltekit/identity-unresolved-page.ts src/lib/sveltekit/identity-unknown-page.ts | wc -l` prints 0 (today 4), and `git ls-files src/lib/sveltekit/refusal-page.ts | wc -l` prints 1 (today 0).
3. The HTML holds: `git diff --quiet <base> FIRST -- src/lib` exits 0; `git diff --stat FIRST HEAD -- src/tests/unit/fixtures/refusal-pages | wc -l` prints 0; a base run of `npx vitest run --project unit src/tests/unit/refusal-pages.test.ts -t 'serves each refusal with the HTML it had'` exits 0; `grep -c 'renders each of the four refusals through the one page' src/tests/unit/refusal-pages.test.ts` prints 1 (today no file); `npx vitest run --project unit src/tests/unit/refusal-pages.test.ts src/tests/unit/csrf-required-page.test.ts src/tests/unit/https-required-page.test.ts src/tests/unit/condition-response.test.ts` exits 0.
4. #320: each of these titles greps to 1 under src/tests (today 0): 'lets a redirect thrown by the rate-limit resolver reach the response', 'lets an error thrown by the rate-limit resolver reach the response', 'still signs in when the rate-limit resolver throws anything else'.
5. #626: `grep -c 'logs no form of the token when a send error carries a URL-encoded link' src/tests/integration/auth-request.test.ts` prints 1 (today 0), and `npx vitest run --project integration src/tests/integration/auth-request.test.ts` exits 0. That test's transport error holds the link raw, URL-encoded, and outside a `token=` pair, and it asserts the record's `error` holds neither form of the token.
6. The prefix: `grep -c "cairn: no runtime renderer for condition" src/lib/sveltekit/condition-response.ts` prints 1 (today 0), and the last line of `scan plain src/lib/sveltekit/condition-response.ts` is 1 (today 1).
7. The list guard holds for errors-refusals.
8. The anchor guard holds for CHANGELOG.md, and `grep -c 'https-required-page' .claude/skills/cairn-following-admin-design/references/admin-design-system.md` prints 0 (today 1).
9. The status guard and the test guard hold.
10. The live admin smoke passes on port 8805, with the CSRF refusal page fetched in it, and its transcript is in the pull request.
11. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Type the declaration throws outside the guarded folders

Name: errors-declare  
Tier: ask  
Files: `src/lib/content/{concepts,fieldset,field-rules}.ts`, `src/lib/render/{registry,pipeline}.ts`, `src/lib/site/**`, `src/lib/media/config.ts`, `src/lib/delivery/{site-descriptors,sitemap}.ts`, `src/tests/**`, `scripts/checks/errors-pending/errors-declare.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions  
Launch: Sonnet at medium

Minutes: 75, time clause 150. Risk class: `ordinary`. Each of the 43 plain throws in the ten files
of `errors-declare.json` becomes `new CairnError('config.declaration-invalid', { message })` with
the message it has today, and `{ message, cause }` at `field-rules.ts:10`. Nothing else in those
files changes.

```text
Load `cairn-pass`. Build task errors-declare of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. FILES is `src/lib/content/concepts.ts src/lib/content/fieldset.ts src/lib/content/field-rules.ts src/lib/render/registry.ts src/lib/render/pipeline.ts src/lib/site src/lib/media/config.ts src/lib/delivery/site-descriptors.ts src/lib/delivery/sitemap.ts`.
1. All parents: `for p in check conditions; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Sorted: the last line of `scan plain FILES` is 0 (today 43), and `scan typed FILES | grep -c 'config\.declaration-invalid'` prints 43 (today 0).
3. The words hold: `scan words <base> FILES` prints `0` (today `0`).
4. Only these files: `git diff --name-only <base>...HEAD -- src/lib | wc -l` prints 10.
5. The condition is raised: `git grep -l "names config.declaration-invalid on a concept, a field, and a block" -- src/tests | wc -l` prints 1 (today 0).
6. The list guard holds for errors-declare.
7. The anchor guard holds for both files.
8. The test guard holds.
9. `npm run check:layers` exits 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Type the manifest and content throws

Name: errors-content  
Tier: ask  
Files: `src/lib/content/{manifest,url-policy}.ts`, `src/lib/delivery/site-resolver.ts`, `src/lib/media/resolver.ts`, `src/tests/**`, `scripts/checks/errors-pending/errors-content.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions  
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class: `ordinary`. The 19 plain throws in the four files take
the condition the research file's sort gives each line: eight `content.manifest-invalid`
(`manifest.ts:200` to `:267` and `:412`), nine `content.entries-invalid`, and two
`config.declaration-invalid` (`url-policy.ts:52`, `site-resolver.ts:255`). Each keeps its message,
apart from seven manifest throws: `REGEN` leaves six and the stale message loses its last line,
since `content.manifest-invalid` carries the regenerate sentence. Each keeps its final period.

```text
Load `cairn-pass`. Build task errors-content of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. FILES is `src/lib/content/manifest.ts src/lib/content/url-policy.ts src/lib/delivery/site-resolver.ts src/lib/media/resolver.ts`.
1. All parents: `for p in check conditions; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Sorted: the last line of `scan plain FILES` is 0 (today 19); over `scan typed FILES`, `grep -c 'content\.manifest-invalid'` prints 8, `grep -c 'content\.entries-invalid'` prints 9, and `grep -c 'config\.declaration-invalid'` prints 2 (today 0 for each), and its last line is 0.
3. The words hold: `scan words <base> FILES` prints `0` (today 7 lines, then `7`), and `grep -c REGEN src/lib/content/manifest.ts` prints 0 (today 7).
4. Only these files: `git diff --name-only <base>...HEAD -- src/lib | wc -l` prints 4.
5. Each condition is raised: each of these titles greps to 1 under src/tests (today 0): 'names content.manifest-invalid on a stale manifest', 'names content.entries-invalid on a dangling reference', 'puts the remedy on its own line after the list of invalid entries', 'says to regenerate the manifest once'.
6. The list guard holds for errors-content.
7. The anchor guard holds for both files.
8. The test guard holds.
9. `npm run check:layers` exits 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Type the audit tool's throws, and prefix the plain ones

Name: errors-tools  
Tier: ask  
Files: `src/lib/audit/{config,contrast,markup,peers,run}.ts`, `src/lib/vite/{internal,bin}.ts`, `src/lib/reproductions/**`, `src/lib/cloudflare/browser.ts`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`, `scripts/checks/errors-pending/errors-tools.json`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: errors-check, errors-conditions  
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class: `ordinary`. `standards:svelte-reviewer` also reads it,
for `ReproContext.svelte`. The 15 audit constructions outside the argument parser become
`audit.cannot-run`, the two built and passed on included (`peers.ts:46`, `markup.ts:795`). The
nine plain throws that stay take `cairn: `: the seven in `reproductions`, `cloudflare/browser.ts`,
and `conditions.ts:248`. `carryPublishStamps` (`vite/internal.ts:519`) returns its warning with its
result, and `applyManifest` carries it on the report: the plugin passes it to `this.warn`, and
`vite/bin.ts`, a kept console file, prints it (`vite-1-16`).

```text
Load `cairn-pass`. Build task errors-tools of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit. FILES is `src/lib/audit src/lib/reproductions src/lib/cloudflare src/lib/diagnostics`.
1. All parents: `for p in check conditions; do git merge-base --is-ancestor origin/worktree-errors-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. Sorted: the last line of `scan plain FILES` is 14 (today 29), and `scan typed src/lib/audit | grep -c 'audit\.cannot-run'` prints 15 (today 0).
3. The prefix: `scan plain src/lib/reproductions src/lib/cloudflare src/lib/diagnostics | grep -cP '\tcairn: '` prints 9 (today 0), and `scan words <base> src/lib/reproductions src/lib/cloudflare src/lib/diagnostics` prints nine lines and then `9` (today `0`).
4. The words hold: `scan words <base> src/lib/audit` prints `0` (today `0`).
5. No console call: the last line of `scan console src/lib/vite/internal.ts` is 0 (today 1); `grep -c 'hands its warning to the caller' src/tests/unit/vite-carry-publish-stamps.test.ts` prints 1 (today 0); `git diff --stat <base>...HEAD -- src/lib/vite/assemble.ts | wc -l` prints 0.
6. The condition is raised: `git grep -l "names audit.cannot-run on a missing config file" -- src/tests | wc -l` prints 1 (today 0).
7. The list guard holds for errors-tools.
8. The anchor guard holds for both files.
9. The test guard holds.
10. `npm run check:layers` exits 0, and `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Clear the admin's console call and its three audit rows

Name: errors-admin  
Tier: ask  
Files: `src/lib/admin-toolkit/Tooltip.svelte`, `src/lib/admin/{spellcheck-worker,chrome-guard,media-upload-outcome}.ts`, `src/lib/admin/{DeleteDialog,MediaInsertPopover,MediaHeroField,MediaReplaceDialog,MediaUploadDialog}.svelte`, `src/tests/**`, `scripts/checks/errors-pending/errors-admin.json`, `CHANGELOG.md`  
Parent: errors-check  
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class: `ordinary`. `standards:svelte-reviewer` also reads it.
`Tooltip.svelte` drops its development `console.warn` and still renders nothing for bare text
(`admin-toolkit-1-09`). `spellcheck-worker.ts:279` takes `cairn: `. `chrome-guard.ts` keeps its
console line and names `admin-mount.md` in the `cairn-building-admin-screens` skill in place of the
deleted `docs/admin-route-structure.md` (`admin-7-04`). `DeleteDialog.svelte` keeps its full-page
post and gains a comment that says why (`admin-2-08`). `media-upload-outcome.ts` gains one function
that reads an upload response, and the four upload components call it. Each component keeps its
own message and what it does with a refusal (`admin-5-04`).

```text
Load `cairn-pass`. Build task errors-admin of docs/internal/plans/2026-12-04-errors-spec.md under its "Every task" rules. Each item holds on the final commit.
1. The parent: `git merge-base --is-ancestor origin/worktree-errors-check HEAD && echo checked` prints `checked`.
2. No console call: the last line of `scan console src/lib/admin-toolkit` is 0 (today 1), and `grep -c 'renders nothing for bare text and writes nothing to the console' src/tests/component/Tooltip.test.ts` prints 1 (today 0).
3. The prefix: `grep -c 'cairn: spellcheck asset' src/lib/admin/spellcheck-worker.ts` prints 1 (today 0).
4. The path: `grep -c 'docs/admin-route-structure.md' src/lib/admin/chrome-guard.ts` prints 0 (today 1), and `grep -c 'admin-mount.md' src/lib/admin/chrome-guard.ts` prints 1 or more (today 0).
5. The post: `grep -ciE 'full[- ]page' src/lib/admin/DeleteDialog.svelte` prints 1 or more (today 0), and `grep -c enhance src/lib/admin/DeleteDialog.svelte` prints 0 (today 0).
6. One read: `git grep -n "uploadOutcome(deserialize" -- src/lib | wc -l` prints 1 (today 4), and `git grep -c opaqueredirect -- src/lib/admin/MediaHeroField.svelte src/lib/admin/MediaInsertPopover.svelte src/lib/admin/MediaReplaceDialog.svelte src/lib/admin/MediaUploadDialog.svelte` prints nothing (today 1 for each).
7. The copy holds: `git grep -c 'The upload could not be completed' -- src/lib/admin | sort` prints `src/lib/admin/MediaHeroField.svelte:2`, `src/lib/admin/MediaInsertPopover.svelte:1`, `src/lib/admin/MediaReplaceDialog.svelte:1`, and `src/lib/admin/MediaUploadDialog.svelte:1` (today the same four lines).
8. The list guard holds for errors-admin.
9. The anchor guard holds for CHANGELOG.md.
10. The test guard holds.
11. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

## The stack

Approving this spec grants these departures from `building-from-specs` and `cairn-build`, for this
chain only.

- A tick launches a child once each parent is ready by `chains.md` "A tick" step 3, without
  waiting for a merge.
- Before any edit, a child runs `git fetch origin`, then `git merge --no-edit
  origin/worktree-<parent>` for each parent in its `Parent:` order, as plain calls from its
  worktree root.
- Its gate range, `simplify`, and its reviewer read `<base>..HEAD`. Its pull request targets
  `main` and names, in its first paragraph, the pull requests it sits on.
- A task files nothing in `BACKLOG.md`. A finding goes under its pull request's findings headings,
  and your session files them after the sitting. This replaces `standards:log-issue` in a task and
  the "Findings" step of `cairn-build`'s close checklist.
- A task writes `CHANGELOG.md` or `MIGRATION-NOTES.md` only by replacing its own anchor. A task
  with no anchor in a file leaves that file alone, in place of the close checklist's "Changelog
  and version records" step.
- At the sitting the pull requests merge in the `Stops:` order, and one "Merge" may cover them.

The approval commit lands on `main` before the chain starts. It holds this spec, the research
file, the scan script, and the seed folder `2026-12-04-errors-seed/`. It adds nine anchors under
`## Unreleased` in `CHANGELOG.md`, after the `release-size` line, each followed by a blank line:
`<!-- entry: errors-<name> -->` for `readers`, `access`, `classes`, `github`, `refusals`,
`declare`, `content`, `tools`, and `admin`. It adds seven under `## Unreleased` in
`MIGRATION-NOTES.md`, one for each task that changes a class or a text a site developer catches:
`readers`, `access`, `classes`, `github`, `declare`, `content`, and `tools`. Each named task
replaces its anchor with its entry.

## Launch

You start the chain in your own session, from the main checkout, with `claude-as chain`, as
`building-from-specs` "Chains" says. That session runs the launch checks and the usage read while
you are there, then arms:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-04-errors-spec.md, by building-from-specs "Chains" and the spec's "The stack".
```

It starts after two things: the process-cleanup chain's last merge, and the weekly usage reset.
The research file read 80 percent used on 2026-12-04, resetting that day at 10:59 pm Anchorage
time. The ceiling is the default 85 percent.

Your chain session counts as working, so two tasks run beside it. On two slots the night is about
602 planned minutes, ten hours, or about 460 at the measured rate, seven and a half hours. A start
at 9 pm ends near 7 am as planned and near 4:40 am as measured. A third working session leaves one
slot, and the run no longer fits a night. `docs/STATUS.md` carries the `/loop` line.

## Decision record

`errors-check` writes `docs/decisions/0003-typed-errors.md`: a failure an owner or a site developer
can fix is a `CairnError` with a registered condition and a remedy; a mistake in engine code is a
plain `Error` whose message opens `cairn: `, on `check:errors`'s list of at most 55; a typed
error's text is its message and then its condition's remedy, with the message alone in `detail`;
and site code narrows on `conditionId`, never on the class. Approval accepts it.

## Backlog edits

The spec closes no milestone. Your session lands these after the last merge. Archive #612, #323,
#320, #626, and #615, and #625 as fixed at `2bf35410f`. The `surface` milestone's other twelve
items keep for round `editor`, #611 among them by Geoff's placement of 2026-12-01. #632, #620,
#603, #602, and #585 keep. No full sweep is due.

## After the last merge

Your session runs three checks on `main`: `npm run check:errors` exits 0;
`ls scripts/checks/errors-pending 2>/dev/null | wc -l` prints 0, or names only files whose throws
sit under a `## For Geoff`; and
`grep -rn "throw new Error" src/lib --include=*.ts --include=*.svelte | grep -v -E "\.test\.|/tests/" | wc -l`
prints 31 (today 164, and the route asks for 55 or fewer).

## Calls Claude made

- Twelve tasks, not the route's three, so each fits 90 minutes. No last task merges every branch:
  each sweep deletes its own pending file, so the list needs no shared key removed.
- Every task is Ask, `errors-mdast` included, since nothing merges overnight.
- One condition per remedy: eight new ones for 135 conversions and three folded classes.
- A typed throw keeps its message byte for byte, a `cairn: ` prefix included, so no skill page or
  test that quotes one changes. Its text gains the condition's remedy after it.
- `CairnError` gains `detail` so the settings and nav screens show an editor the words they show
  today.
- The registry already reaches the admin's browser bundle through `nav/site-config.ts`, so typing
  `render/registry.ts` and `content/concepts.ts`, which admin components import, adds only the
  eight entries' text. No check measures bundle size.
- GitHub transport failures are typed as `github.request-failed`, against code-idioms E5, because
  an owner can fix them and the structure design sorted them so. Kept plain they would still fit
  the cap. The `error` text of `commit.failed`, `publish.failed`, `github.unreachable`, and
  `config.invalid` changes as the research file shows, and `admin.action.failed` gains
  `conditionId`.
- #612 is built: the record gains GitHub's response body on a refused ref read other than a 404.
  The two probed bodies hold a message, a docs link, and a status, and no token or session id.
- #626 is folded into `errors-refusals`. Its placement is `on touch
  src/lib/sveltekit/auth-routes.ts`, that task edits the file, and the placement decides it.
- The twelve argument-parser and `cairn-manifest` throws stay plain with `"until": "command"`, as
  the route skips code round `command` replaces.
- The four kept classes stay classes: two are published and caught for a 409, one carries a status
  the health check reads, and one is browser code.
- `chrome-guard.ts` and `islands/index.ts` keep their console lines, on the kept list, as the
  audit's refuter ruled.
- `cairn-cms-dev-1-05` is not built: the dev package's copy of `isBuilding` has no home both
  packages can import without a new published name.
- A site narrows on `conditionId` in place of `SiteConfigError` and `UnauditedActionError`, with no
  new export.
- Five acceptance items of the structure design drop, and the research file says why for each.
  The largest: `parseMdast` leaves 4 `unified()` calls in 4 files, not 2 in 1.
- A base run restores `<base>`'s `src/lib` in the task's own worktree and never adds a scratch
  worktree, because worktree isolation refuses git that leaves the worktree.
- `errors-declare`, `errors-content`, and `errors-mdast` build on Sonnet, since the spec names each
  change and none touches a sign-in or data path.

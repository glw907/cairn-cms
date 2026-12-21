# Approve round `site-cmds`: list, take over, compare, give back, and update a site's pages

Status: proposed

This spec builds route round 10, `site-cmds`, as nine tasks under the 90-minute cap: 665 planned minutes,
seven Show and two Ask. A site gets `cairn pages`, `cairn take-over <page>`, `cairn changes <page>`,
`cairn give-back <page>`, and `cairn update`, with the hash index and saved copies under `.cairn-stock/`. It
closes no milestone: `setup design` stays open for rounds `access` and `setup`, and this round folds only #776.
Approval covers the tasks and their tiers, three records, the three questions as drafted, the departures, and
the backlog verdicts. `2026-12-20-site-cmds-research.md` holds the evidence, measured at
`380a6d4f7d18e38a4d3db22d07c28aab18d6b10d`.

## Questions for Geoff

Each takes its drafted option unless you say otherwise.

1. **Where does a taken-over page's source live?** The route says the route file becomes the page. That works
   for the home and archive pages only. The other four route files also hand their view the style sheets, the
   title pattern, or the preview banner, so the copy loses them. A probe that took over the layout this way
   built green and shipped a site with no theme styles (research 4.4). Drafted: the copy goes to
   `src/theme/<Page>.svelte`, and the route file stays a short cairn-written file that imports it. One copy serves both
   routes that draw an article, and `update` can still rewrite the route file. Passed over: the route-file
   form, which needs a rewrite of each copied view's code or a redesign of how a theme gets its style sheets.
2. **Advance "Merge."** Drafted: yes for `site-shells`, the one Ask task that touches no held file and no
   sign-in path, once it is ready with no `## For Geoff`. As before, it also covers a Show task whose diff
   passes 400 lines, which `claude-show-merge` turns into an ask. You gave this word for `command` ("1 yes, 2
   yes, 3 yes.", its Ruling 1) and for `cf` ("approve", its Question 3). `site-ci` edits a workflow, a held file, so it waits for
   your merge either way. Passed over: a sitting for `site-shells`, and one for each Show task past 400 lines.
3. **What does `cairn update` install when no version is named?** Drafted: the newest version on npm's
   `latest` tag, and `cairn update beta` or `cairn update 1.0.0-beta.3` names another. The release round settles
   which tag a beta carries. Passed over: following the tag the installed version came from, which needs a
   registry read the command doesn't otherwise make.

## Intent

"I'd like to continue the progress towards the cairn beta release with an 8-12 hour unattended run once
cf-chain is complete." "The chain can be longer if it's organized and productive." "The beta happens when we
have a tool ready to take on my first production site." The route's outcome for this round: "A site can list
its pages, take one over, see what changed, give it back, and update."

Goals: route items 1 to 9 (research section 2), and
the seams later rounds build on: `shellFor` with take-overs for `cairn add` (`features`), the index writer for
`cairn new` (`setup`), and one child-process helper for round `access` to fence.

Non-goals: `cairn new`, `cairn add`, credentials, any Cloudflare or GitHub call, the update-model guide
(`release-2`), a version bump, a publish.

The round fails, even green, if a test is loosened, if any command overwrites or deletes a file someone
edited, if a failed `update` leaves a changed file or another version installed, or if a help text was
recorded from the build's output.

## Approaches

1. The route's two passes, 404 and 334 design minutes, each past the cap.
2. The pick: the test harness first, since its two-version install is the least-proven point. Then the shell
   writer's take-over option and the index, the four page commands, and `update` in two steps: first install,
   check, and restore, then the file rewrites. The CI step is a leaf.

Research section 6 gives the options for each choice.

## When it goes wrong

- A task reaches its time clause: its draft says what is left, and its children wait.
- The harness can't install offline on CI: until `site-ci` merges, CI doesn't run the `site-copies` project,
  and each task runs it locally. `site-ci`'s pull request shows it on CI first.
- A local run fills `/tmp`: one copy is 752 MB.
  Every row runs with `TMPDIR=$HOME/.cache/cairn-tmp`.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches. At
  round `cf`'s 32 minutes a point, the round spends about 21 points and no Fable. It read 25 percent today.

## Mechanisms and assumptions

Research section 4 labels each. Three that more than one task rests on:

1. A test installs two packed versions with no published cairn, through a scoped test registry for
   `@glw907` and npm's cache for the rest (assembled, probed). It needs a warm cache, which CI's showcase install gives. The least-proven point, so
   `site-fixtures` goes first.
2. A running `cairn` keeps the old version's modules after `npm install` swaps the package, and only a child
   process reads the new one (assembled, probed). `update` reads the new tables through the published
   `./scaffold` entry in a child `node`.
3. A copy beside its route file builds, type-checks, and renders the same page after normalizing what any
   build changes (probed on the layout and the home page).

## Departures

- From route item 1, by Question 1: the copy lives in `src/theme/`, and the route file imports it. The target's
  `src/parts/` for a part becomes `src/theme/` too.
- From route item 1, "byte-identical": two builds of an unchanged site already differ in SvelteKit's version
  stamp (research 4.3). The row compares the HTML after research section 13's normalizer.
- From the target, "a site with no index gets one on the first command": only a command that writes files
  saves it, so `cairn pages` in the showcase leaves no untracked file for the equality test to refuse.
- From route item 9: a dropped route whose page imports a taken-over copy keeps every file of the route, so
  the type check still passes, and each is named.
- No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or `docs/STATUS.md`; the closeout does.
  No docs page describes these commands (research section 3), so none turns false, and no `check:docs-gate`
  leg reads a command name. Each command's contract is its `--help`, by record 0013; `release-2` writes the
  guide.

## Records

`site-index` writes `0018-the-stock-index-records-what-cairn-last-wrote.md`, `site-shells` writes
`0019-a-taken-over-view-lives-beside-its-shell.md`, and `update-install` writes
`0020-cairn-update-reads-the-new-version-through-the-published-scaffold-entry.md`, each `Accepted`, from
research section 7's drafts. `site-shells` adds `ShellOptions` to the ruling `scaffold-published-entry`.

## Every task

The tick launches each fenced block byte for byte. The gate is `cairn-build` "The gate", and the reviewers are
`cairn-build` "Review checklists by path". "Item N" is the route's "Round 10" "Acceptance", as research section
2 restates it. Research section 13 holds task detail. No task takes outside input. These rules bind every
task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today figure
  marked "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- A copy is research section 13's harness: the showcase's tracked files under `$TMPDIR`, installed from the
  test registry. Every local run sets `TMPDIR=$HOME/.cache/cairn-tmp` and leaves no copy behind.
- No committed test file is named `hooks.server.ts` or `CLAUDE.md`, or sits under `preview/[token]/`. Those
  match Ask-only globs, so a test writes such a tree at run time.
- A new failure in `src/lib/cli` is a `CairnError` under a `site.` condition anchored at
  `is-it-working.md#fix-what-the-error-message-names`, and the count in `conditions.test.ts` moves with it.
  A Show task adds no plain `Error` and no `console` call, since either needs a row in `errors.json`, an
  Ask-only file.
- Messages a person reads go through `register-check`. A new file under `src/lib` meets `check:errors`,
  `check:layers`, `check:idioms`, `check:comments`, `check:leaks`, and `check:dead-code`.
- A task quotes in its body research section 3's docs search for each command it adds.

Rows every table names by these words:

- **Guards**: research section 13's three guard counts each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Help `<cmd>`**: `node dist/cli/bin.js <cmd> --help` equals `src/tests/fixtures/cli-help/<cmd>.txt`, which
  equals research section 12's block by `diff`, and `root.txt` gains that command's line.
- **Copies**: `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies` exits 0 on the final commit, after
  `npm run package`, with every title in the file passing.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to
  `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0, and
  the body holds `## Changelog` and `## Findings outside the task`, each with a line.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `site-shells`, your merge, which `site-index` and every later task wait on, unless Question 2's advance
"Merge" holds; and `site-ci`, your merge, which nothing waits on. With the advance word, `site-ci` is the one
stop.

`site-fixtures` and `site-shells` launch at the first tick, and `site-ci` hangs off `site-fixtures`. Then
`site-index`, `take-over`, `give-back`, `changes`, `update-install`, and `update-files` run in turn.

### Build the two-version test harness

Name: site-fixtures
Tier: show
Files: `src/tests/**`, `vitest.config.ts`, `package.json`
Exempt: `src/tests/fixtures/**`
Parent: none
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Mechanism 1 and research 4.2's preload. The helpers and the five titles of
research section 13, the `site-copies` project in `vitest.config.ts`, excluded from `unit`, and the script
`test:site-copies`. A fixture's version carries a hash of its edits, since npm's cache serves a stale tarball
of the same name.

```text
Load `cairn-pass`. Build task site-fixtures of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Harness | the six titles of research section 13; Copies | no script | 1 each; Copies holds |
| 2 | Apart | `node -p "require('./package.json').scripts['test:site-copies']"`; `node -p "require('./package.json').scripts['test:node-projects']" \| grep -c site-copies`; `grep -c "src/tests/unit/site-copies.test.ts" vitest.config.ts` | `undefined`; 0; 0 | a `vitest run --project site-copies` line; 0; 2, its include and the `unit` exclude |
| 3 | Network | `node --import src/tests/fixtures/deny-network.mjs -e "fetch('https://registry.npmjs.org/').then(()=>console.log('reached'),e=>console.log(e.cause?.message))"`; the same without the preload | no preload file; `reached` | `network denied: socket`; `reached` |
| 4 | Clean | after row 1, `ls "$HOME/.cache/cairn-tmp" \| grep -c cairn-site-copy` | - | 0 |
| 5 | Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Teach the shell writer about take-overs

Name: site-shells
Tier: ask
Files: `src/lib/scaffold/**`, `examples/showcase/src/theme/theme.css`, `scripts/checks/api-surface.md`, `scripts/checks/check-self-use-allowlist.json`, `scripts/checks/errors.json`, `docs/decisions/0019-*.md`, `docs/internal/engine-rulings.md`, `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`; Ask for `scripts/checks/**`. Question 1 and record 0019.
`shellFor(route, record, options?)` and `siteFiles` take `takenOver`, by research section 13; the table of
views, parts, and the routes that draw each stays internal. The theme sheet's shell gains
`@source not "../../.cairn-stock";`. With no names, every other text is byte-equal to today's. The ruling
`scaffold-published-entry` names `ShellOptions`.

```text
Load `cairn-pass`. Build task site-shells of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Option | titles 'writes every shell as before when nothing is taken over', 'points each route that draws a taken-over view at #theme', 'passes a taken-over part to each view that takes it', 'siteFiles writes its shells with the names taken over', 'throws for a name the theme has no view or part for' (Revert proof) | 0 | 1 each |
| 2 | Table | title 'the parts table equals each theme view's parts prop' (Revert proof) | 0 | 1 |
| 3 | Equal | the showcase equality test; `grep -c 'cairn-stock' examples/showcase/src/theme/theme.css` | pass; 0 | pass; 1 |
| 4 | Surface | `grep -c 'ShellOptions' scripts/checks/api-surface.md`; `npm run check:surface && npm run check:tiers && npm run check:options && npm run check:self-use` | 0; green on `main` | 1 or more; exit 0 |
| 5 | Built | `npm run package`, then from `examples/showcase`: `node --input-type=module -e "const {shellFor}=await import('@glw907/cairn-cms/scaffold');console.log(shellFor('src/routes/(site)/+page.svelte',{theme:'waymark'},{takenOver:['Home']}).includes('#theme/Home.svelte'))"` | `false` | `true` |
| 6 | Record | `ls docs/decisions/0019-*.md \| wc -l`; `grep -c 'ShellOptions' docs/internal/engine-rulings.md`; `npm run check:rulings-format` | 0; 0; green on `main` | 1; 1; exit 0 |
| 7 | Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Run the copies on CI

Name: site-ci
Tier: ask
Files: `.github/workflows/test.yml`, `.claude/skills/cairn-build/SKILL.md`, `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`
Parent: site-fixtures
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `runner`; held file, so it is a leaf. The `test` job gains
`- run: npm run test:site-copies` right after the step that installs the showcase. `cairn-build` "The gate"
says to run the project with `TMPDIR` on disk, and the gotchas gain the tmpfs entry of research 4.8. Its
`## Before merge` quotes the workflow's diff; its check is `gh pr checks <n>` exiting 0.

```text
Load `cairn-pass`. Build task site-ci of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Step | `grep -n 'test:site-copies\|npm ci --prefix examples/showcase' .github/workflows/test.yml`; `npx vitest run src/tests/unit/workflow-yaml.test.ts` | the install alone; green on `main` | the step on the line after the install's step block; pass |
| 2 | Runs | the `test` job's `test:site-copies` step on `<n>`, its time and its count of passing tests quoted | no step | passes |
| 3 | Notes | `grep -c 'TMPDIR' .claude/skills/cairn-build/SKILL.md .claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` | 0 and 0 | 1 or more each |
| 4 | Review, CI | the named rows, and the body's `## Before merge` | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Keep the index, and list the pages

Name: site-index
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `schema/**`, `docs/decisions/0018-*.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: site-shells
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 6 and record 0018. `src/lib/cli/site/` gains the
index's reader, writer, and first-run builder, `cairn pages`, and the one guard every writing command calls before
it writes: a shell or generated file it would rewrite must match its index hash, or the command refuses with
`site.shell-edited` and writes nothing. The two schemas of dropped commands go, and
`cairn-pages` and `cairn-stock-index` join. #776 folds: the frame catches a command that fails to load.

```text
Load `cairn-pass`. Build task site-index of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `npm run package`, then from `examples/showcase`: `node ../../dist/cli/bin.js pages --json > <dir>/p.json; echo $?`, `p.json` validated with Ajv against `schema/cairn-pages.schema.json`, then its rows counted by kind and state with `node -p` | no command | `0`; valid; 31 shell and 12 generated files and 8 pages, each `stock` |
| 2 | Read only | after row 1, `git status --short examples/showcase \| wc -l` | 0 | 0 |
| 3 | Index | titles 'builds the first index from the installed siteFiles', 'reads a file whose hash differs as edited', 'hashes CRLF text as its LF form', 'refuses an index its schema rejects with site.index-unreadable', 'pages writes no index', 'the write guard refuses an edited shell with site.shell-edited' (Revert proof) | 0 | 1 each |
| 4 | Schemas | `ls schema \| grep -cE '^cairn-(adopt\|sites)-list'`; `ls schema \| grep -cE '^cairn-(pages\|stock-index)\.schema\.json$'`; `npm run check:package` | 2; 0; green on `main` | 0; 2; exit 0 |
| 5 | #776 | title 'a command that fails to load prints its message and no stack' (Revert proof); Help `pages` | 0; no file | 1; holds |
| 6 | Record | `ls docs/decisions/0018-*.md \| wc -l`; `npm run check:errors && npm run check:layers && npm run check:dead-code && npm run check:readiness` | 0; green on `main` | 1; exit 0 |
| 7 | Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Take over a page or a part

Name: take-over
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: site-index
Hold: site-fixtures
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 1. The copy comes from the installed package's
`src/lib/themes/<theme>/<Page>.svelte`, each relative import rewritten through the package's `exports` (research
section 13). The saved copy goes under `.cairn-stock/`, the index gains the page, and each affected shell is
rewritten by `shellFor` with the names taken over, after the write guard passes and only when no file
already sits at the copy's path.

```text
Load `cairn-pass`. Build task take-over of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | in a copy, after `npx --no-install cairn take-over Home`: `grep -cE "from '\.\.?/" src/theme/Home.svelte`; `grep -c '#theme/Home.svelte' 'src/routes/(site)/+page.svelte'`; the index's `takenOver.Home`; `cmp src/theme/Home.svelte .cairn-stock/src/theme/Home.svelte`; `npm run check`, `npm run check:cairn`, and `npm run build` exits; the home HTML against the build before, both through research section 13's normalizer, by `diff` | no command | 0; 1; the copy, `themes/waymark/Home.svelte`, the installed version, the saved path; equal; `0`, `0`, and `0`; no difference |
| 2 | Part | in a copy, after `npx --no-install cairn take-over EntryRow`: `grep -l '#theme/EntryRow.svelte' -r src/routes \| wc -l`; `npm run check` exit | no command | 4, the home, entry, archive, and preview page shells; `0` |
| 3 | Refusals | titles 'refuses a name cairn pages does not list with site.unknown-page', 'refuses a page already taken over with site.page-taken-over', 'refuses an import no export publishes with site.import-unpublished and writes nothing', 'refuses an edited shell and an occupied copy path with site.shell-edited and site.path-taken and writes nothing' (Revert proof) | 0 | 1 each |
| 4 | Listed | after row 1, `npx --no-install cairn pages --json` read with `node -p` | no command | `Home` reads `taken-over` with its copy, and `src/routes/(site)/+page.svelte` reads `taken-over` |
| 5 | Help `take-over`, Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Give a page back

Name: give-back
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: take-over
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 2. It compares the copy with its saved text, refuses
an edited copy unless `--force`, then, after the write guard passes, deletes both, drops the index entry, and
rewrites the affected shells.

```text
Load `cairn-pass`. Build task give-back of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 2 | in a copy that took over `Home` and committed: `npx --no-install cairn give-back Home; echo $?`; the route file against the built `shellFor(route, record)` by `cmp`; `ls src/theme/Home.svelte .cairn-stock/src/theme/Home.svelte 2>&1 \| grep -c 'No such'`; `git diff --stat HEAD~1 -- src/routes` | no command | `0`; equal; 2; no line, the route file as it was before the take-over |
| 2 | Edited | after a one-line edit to `src/theme/Home.svelte`: `give-back Home; echo $?` and `git status --short`; then `give-back Home --force; echo $?` | no command | `1` with `site.copy-edited` on stderr and only the edit listed; `0` and row 1's state |
| 3 | Part | title 'gives back a part and restores each shell that passed it' (Revert proof); title 'refuses a page not taken over with site.page-not-taken-over'; title 'refuses when a shell it would rewrite was edited, and writes nothing' | 0 | 1 each |
| 4 | Help `give-back`, Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Show what changed in a taken-over page

Name: changes
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: give-back
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 3. The installed page's source, rewritten as
take-over rewrites it, is diffed against the saved text with `git diff --no-index --no-color`, started through
`src/lib/cli/site/child.ts`, the one function in `src/lib` that starts a process.

```text
Load `cairn-pass`. Build task changes of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 3 | in a copy that took over `Home`, with a fixture installed whose `Home.svelte` changes `TAG_FILTER_MIN_ENTRIES = 12` to `10`: `node --import <repo>/src/tests/fixtures/deny-network.mjs node_modules/@glw907/cairn-cms/dist/cli/bin.js changes Home; echo $?`, then its lines through `grep -E '^[-+][^-+]'` | no command | `0`; exactly the `- … = 12;` and `+ … = 10;` lines |
| 2 | Unchanged | the same run before the fixture install | no command | `0`, and no `+` or `-` line |
| 3 | Refusal | title 'refuses a page not taken over with site.page-not-taken-over' (Revert proof); `git grep -l child_process -- src/lib` | 0; 0 | 1; `src/lib/cli/site/child.ts` alone |
| 4 | Help `changes`, Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Update a site: install, check, and restore on failure

Name: update-install
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `docs/decisions/0020-*.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: changes
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 4 and record 0020. `cairn update [<version>]` (by
Question 3) checks for a clean tree, installs the engine and the dev package at one version with
`--save-exact`, runs `npm run check` and the new version's `cairn doctor`, and on any failure restores every
file and the old install. It imports everything it runs before the install. Its help is research section
12's `update-install` blocks.

```text
Load `cairn-pass`. Build task update-install of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 | in a copy that took over `Home` and committed, `npx --no-install cairn update <v>` from the test registry, `<v>` the fixture without `home` on `ArticleView`: its exit and output; `git status --short`; the installed engine's version | no command | `1`, naming `Home`, `src/theme/Home.svelte`, and the type error; nothing; the copy's first version |
| 2 | Updated | the same with a fixture that breaks nothing: exit; both packages' specs in `package.json`; the index's `engine` | no command | `0`; the fixture's version, exact, twice; the fixture's version |
| 3 | Refusals | titles 'refuses a tree with uncommitted changes with site.tree-not-clean and installs nothing', 'restores when cairn doctor fails after the install', 'restores when the install fails' (Revert proof) | 0 | 1 each |
| 4 | Help `update`, Record | the named row; `ls docs/decisions/0020-*.md \| wc -l` | no file; 0 | holds; 1 |
| 5 | Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Update a site's shells and generated files

Name: update-files
Tier: show
Files: `src/lib/cli/**`, `src/lib/scaffold/generated.ts`, `src/lib/diagnostics/conditions.ts`, `examples/showcase/cairn-audit.config.json`, `examples/showcase/.github/workflows/deploy.yml`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: update-install
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Items 5, 7, 8, and 9, by mechanism 2: after the install, a
child `node` prints the new version's `siteFiles(record, { takenOver })`, and the command rewrites, writes,
deletes, or names each file by the index, before the checks. An edited generated file's report prints the
change as a diff of the old and new stock texts. The two generated texts Prettier rewrites become its fixed
points.

```text
Load `cairn-pass`. Build task update-files of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Items 5, 7, 8 | research section 13's first update fixture on a copy prepared as it says: exit; the robots shell, `vite.config.ts`, and `security.txt` against the fixture's texts; the sitemap shell, `check.yml`, and `humans.txt` against the commit before; the report's named paths; `cairn pages --json` for the robots shell before and after | no command | `0`; equal; unchanged; the three, with a diff for `check.yml`; `stock` and `stock` |
| 2 | Item 9 | the same fixture's dropped `feed.json` shell; the second fixture on a copy that took over `Archive` | no command | deleted and named; both archive shells and the copy kept and named, exit `0` |
| 3 | Child read | title 'reads the new version's table in a child, never the running one's' (Revert proof) | 0 | 1 |
| 4 | Formatter | title 'every shell and generated file is a fixed point of the site's Prettier' (Copies); the showcase equality test | `cairn-audit.config.json` and `deploy.yml` fail; pass | 0 fail; pass |
| 5 | Restore | a fixture version that changes the robots shell, adds a route, drops the `feed.json` route, and drops the `Home` view, run on an indexed copy and on a copy with no index: exit; `git status --short --untracked-files=all`; the installed version | no command | `1`, naming `Home`; empty; the first version, on both copies |
| 6 | Dropped view | on a copy that took over `Archive`, a fixture version with no `Archive.svelte`: exit; stderr; `git status --short` | no command | `1`; names `Archive`; empty |
| 7 | Help `update`, Copies, Guards, Review, Body, CI | the named rows, research section 12's `update-files` blocks | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## Launch

The round launches when your session, from a main checkout level with `origin/main`, runs the 11 rows of
research section 8 and each prints its "At launch" value:

- Rows 1 and 2: round `cf` has closed, with `cf-final` and `cf-guard` merged and no cf pull request open.
- Rows 3, 4, and 7: the built `./scaffold` entry, its tables, and the views' `parts` props are as measured.
- Rows 5, 6, 8, 9, and 10: nothing this round adds exists yet, and `cf-doctor`'s two checks have landed.
- Row 11: usage under 95 percent.

A row that differs holds the launch until you approve an amendment, which screens the tiers again and
rewrites `Stops:`. Then it opens the chain tab with the start prompt of `building-from-specs` "Chains", naming
a 95 percent ceiling:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-20-site-cmds-spec.md, by building-from-specs "Chains".
```

Question 2's advance word counts only when you type it in the chain's tab:

```text
Merge by Question 2 in docs/internal/plans/2026-12-20-site-cmds-spec.md.
```

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes each pull request's
`## Changelog` under `## Unreleased`, a `MIGRATION-NOTES.md` note for the five commands and the two removed
schemas (no seam breaks, so no `Consumers must:` line), each `## Findings outside the task` to `BACKLOG.md`,
and research section 11's verdicts: archive #776; reword #168 and #400; keep every other item it lists with a
fresh stamp. #770, #302, #605, and #635 are `cf-final`'s.

A full backlog sweep is due (`check-backlog --due` prints 13 lines); it runs in a separate session.

## Calls Claude made

- Nine tasks: two launch at the first tick, so `site-shells`' Ask merge comes at the first sitting, and the
  held file rides a leaf, so it never stops the chain.
- The heavy tests get a Vitest project outside every task's fast lane, since one copy is 752 MB.
- The hash is SHA-256 of the text with CRLF folded to LF; a formatter's rewrite reads as an edit, which is safe.
- `take-over` and `give-back` pass `update`'s write guard, so no command overwrites an edited file.
- The record check is the new version's `cairn doctor`, which must exit 0, as a site's CI requires.
- `changes` and `update` print diffs with `git diff --no-index`, which adds no dependency.
- A page is named by its file's stem: `Home`, `ArticleView`, `Archive`, `Layout`, `Error`, `EntryRow`,
  `SiteHeader`, `SiteFooter`.
- `update` leaves `scaffold.engine` in `cairn-site.json` alone: the record is the owner's file.
- The spec was written on Opus at high, and no builder, reviewer, or reader spends Fable.

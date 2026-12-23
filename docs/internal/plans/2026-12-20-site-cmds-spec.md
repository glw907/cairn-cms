# Approve round `site-cmds`: list, take over, compare, give back, and update a site's pages

Status: done 2026-12-23, approved 2026-12-20 (Geoff: "approved", with the three questions as drafted)

Amended 2026-12-20 (Geoff: "amend it so the first two launch now, and so that it continues when cf closes."):
`site-fixtures` and `site-shells` launch beside round `cf`, and `site-index` holds for `cf-final` and `cf-guard`.
No tier, file, or minute changes.

This spec builds route round 10, `site-cmds`, as ten tasks under the 90-minute cap: 725 planned minutes,
eight Show and two Ask. A site gets `cairn pages`, `cairn take-over <page>`, `cairn changes <page>`,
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
   `src/theme/<Page>.svelte`, and the route file stays a short cairn-written file that imports it. One copy
   serves both routes that draw an article, and `update` can still rewrite the route file. Passed over: the
   route-file form, which needs a rewrite of each copied view's code or a redesign of how a theme gets its
   style sheets.
2. **Advance "Merge."** Drafted: yes for `site-shells`, the one Ask task that touches no held file and no
   sign-in path, once it is ready with no `## For Geoff`. As before, it also covers a Show task whose diff
   passes 400 lines. You gave this word for `command` and `cf`. `site-ci` edits a held file, so it waits for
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

Goals: route items 1 to 9 (research section 2), and the seams later rounds build on: `shellFor` with
take-overs for `cairn add` (`features`), the index writer for `cairn new` (`setup`), and one child-process
helper for round `access` to fence.

Non-goals: `cairn new`, `cairn add`, credentials, any Cloudflare or GitHub call, the update-model guide
(`release-2`), a version bump, a publish.

The round fails, even green, if a test is loosened, if any command overwrites or deletes a file someone
edited, if a failed `update` leaves a changed file or another version installed, or if a help text was
recorded from the build's output.

## Approaches

1. The route's two passes, 404 and 334 design minutes, each past the cap.
2. The pick: the test harness first, as the least-proven point; the shell writer's option; `pages`; a page's
   take-over, then a part's; the other two page commands; `update` in two steps, install and restore, then
   the rewrites; the CI step last.

Research section 6 gives the options for each choice.

## When it goes wrong

- A task reaches its time clause: its draft says what is left, and its children wait.
- Until `site-ci` merges, CI doesn't run the `site-copies` project, and each task runs it locally.
- A local run fills `/tmp`: one copy is 752 MB. Every row runs with `TMPDIR=$HOME/.cache/cairn-tmp`.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches. At
  round `cf`'s 32 minutes a point, the round spends about 23 points and no Fable. It read 25 percent today.

## Mechanisms and assumptions

Research section 4 labels each. Three that more than one task rests on:

1. A test installs packed versions through a scoped test registry for `@glw907` and a warm npm cache for the
   rest (assembled, probed). The least-proven point, so `site-fixtures` goes first.
2. After `npm install` swaps the package, only a child process reads the new version (assembled, probed), so
   `update` reads the new tables through `./scaffold` in a child `node`.
3. A copy beside its route file renders the same page after normalizing (probed on the layout and home).

## Departures

- From route item 1, by Question 1: the copy lives in `src/theme/`, and the route file imports it. The target's
  `src/parts/` for a part becomes `src/theme/` too.
- From route item 1, "byte-identical": two builds of an unchanged site already differ in SvelteKit's version
  stamp (research 4.3). The row compares the HTML after research section 13's normalizer.
- From the target, "a site with no index gets one on the first command": only a command that writes files
  saves it, so `cairn pages` in the showcase leaves no untracked file for the equality test to refuse. And
  with no index, a shell or generated file that differs from the installed `siteFiles` text is edited, not the
  owner's: kept, named, and never overwritten.
- From route item 9: a dropped route whose page imports a taken-over copy keeps every file of the route, so
  the type check still passes, and each is named.
- No task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or `docs/STATUS.md`; the closeout does.
  One page turns false: `docs/admin/is-it-working.md` lists and counts the conditions a command raises (lines
  98 and 260), so the Docs row corrects it. No other page describes these commands (research section 3). Each
  command's contract is its `--help`, by record 0013; `release-2` writes the guide.

## Records

`site-index` writes `0018-the-stock-index-records-what-cairn-last-wrote.md`, `site-shells` writes
`0019-a-taken-over-view-lives-beside-its-shell.md`, and `update-install` writes
`0020-cairn-update-reads-the-new-version-through-the-published-scaffold-entry.md`, each `Accepted`, from
research section 7's drafts. `site-shells` adds `ShellOptions` to the ruling `scaffold-published-entry`.

## Every task

The tick launches each fenced block byte for byte. The gate is `cairn-build` "The gate", and the reviewers are
`cairn-build` "Review checklists by path". "Item N" is the route's "Round 10" "Acceptance", as research section
2 restates it. Research section 13 holds task detail, every fixture, and every condition. No task takes
outside input. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today figure
  marked "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- A copy is research section 13's harness: the showcase's tracked files under `$TMPDIR`, installed from the
  test registry. Every local run sets `TMPDIR=$HOME/.cache/cairn-tmp` and leaves no copy behind.
- A row that runs in a copy is a test in `src/tests/unit/site-copies.test.ts`, titled with the task's name and
  the row's claim, such as 'take-over: Item 1', and Copies runs it.
- No committed test file is named `hooks.server.ts` or `CLAUDE.md`, or sits under `preview/[token]/`. Those
  match Ask-only globs, so a test writes such a tree at run time.
- A new failure in `src/lib/cli` is a `CairnError` under a `site.` condition anchored at
  `is-it-working.md#fix-what-the-error-message-names`, and the count in `conditions.test.ts` moves with it.
  A Show task adds no plain `Error` and no `console` call, since either needs a row in `errors.json`, an
  Ask-only file.
- Messages a person reads go through `register-check`.

Rows every table names by these words:

- **Guards**: research section 13's three guard counts each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Help `<cmd>`**: `node dist/cli/bin.js <cmd> --help` equals `src/tests/fixtures/cli-help/<cmd>.txt`, which
  equals research section 12's block by `diff`, and `root.txt` gains that command's line.
- **Copies**: `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies` exits 0 on the final commit, after
  `npm run package`, with every title in the file passing.
- **Docs**: through `cairn-writing-docs`, each condition the task adds has its entry under "Fix what the error
  message names" in `docs/admin/is-it-working.md`, and lines 98 and 260 count that section's entries; `vale`
  on the page has no error, and the `docs-fact-checker` leaves no finding open on the changed lines.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to
  `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0, and
  the body holds `## Changelog` and `## Findings outside the task`, each with a line.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `site-shells`, your merge, which `site-index` and every later task wait on, unless Question 2's advance
"Merge" holds; then `site-ci`, your merge, last, which nothing waits on. With the advance word, `site-ci` is
the one stop, at the round's end. `site-index` also waits for round `cf` to close.

`site-fixtures` and `site-shells` launch at the first tick. Then `site-index`, `take-over`, `take-over-part`,
`give-back`, `changes`, `update-install`, `update-files`, and `site-ci` run in turn.

### Build the two-version test harness

Name: site-fixtures
Tier: show
Files: `src/tests/**`, `vitest.config.ts`, `package.json`
Exempt: `src/tests/fixtures/**`
Parent: none
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Mechanism 1 and research 4.2's preload. The helpers and
the seven titles of research section 13, the `site-copies` project in `vitest.config.ts`, excluded from
`unit`, and the script `test:site-copies`. A fixture's version carries a hash of its edits, since npm's cache
serves a stale tarball of the same name, and the never-installed fixture's version adds a part unique to the
run.

```text
Load `cairn-pass`. Build task site-fixtures of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Harness | the seven titles of research section 13; Copies | no script | 1 each; Copies holds |
| 2 | Apart | `node -p "require('./package.json').scripts['test:site-copies']"`; `node -p "require('./package.json').scripts['test:node-projects']" \| grep -c site-copies`; `grep -c "src/tests/unit/site-copies.test.ts" vitest.config.ts` | `undefined`; 0; 0 | a `vitest run --project site-copies` line; 0; 2, its include and the `unit` exclude |
| 3 | Network | `node --import src/tests/fixtures/deny-network.mjs -e "fetch('https://registry.npmjs.org/').then(()=>console.log('reached'),e=>console.log(e.cause?.message))"`; the same without the preload | no preload file; `reached` | `network denied: socket`; `reached` |
| 4 | Clean | `T=$(mktemp -d -p "$HOME/.cache/cairn-tmp") && npm run package && TMPDIR="$T" npm run test:site-copies; echo $?; ls -A "$T" \| wc -l; rmdir "$T"` | no script | `0`; 0, so no copy, pack, fixture, or registry folder is left, and 'puts every folder it makes under TMPDIR' passes |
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

### Read the index, and list the pages

Name: site-index
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `schema/**`, `docs/decisions/0018-*.md`, `docs/admin/is-it-working.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: site-shells
Hold: cf-final, cf-guard
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Item 6 and record 0018. `src/lib/cli/site/` gains the
index's reader, its in-memory first-run builder, and `cairn pages`. Two dropped schemas go, two join, and #776
folds.

```text
Load `cairn-pass`. Build task site-index of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 6 | `npm run package`, then from `examples/showcase`: `node ../../dist/cli/bin.js pages --json > "$TMPDIR/p.json"; echo $?`, `p.json` validated with Ajv against `schema/cairn-pages.schema.json`, then its rows counted by kind and state with `node -p` | no command | `0`; valid; 31 shell and 12 generated files and 8 pages, each `stock` |
| 2 | Read only | after row 1, `git status --short examples/showcase \| wc -l` | 0 | 0 |
| 3 | Index | titles 'builds the first index from the installed siteFiles', 'with no index, a shell that differs from the installed siteFiles text reads as edited', 'reads a file whose hash differs from its index entry as edited', 'hashes CRLF text as its LF form', 'refuses an index its schema rejects with site.index-unreadable', 'pages writes no index' (Revert proof) | 0 | 1 each |
| 4 | Schemas | `ls schema \| grep -cE '^cairn-(adopt\|sites)-list'`; `ls schema \| grep -cE '^cairn-(pages\|stock-index)\.schema\.json$'`; `npm run check:package` | 2; 0; green on `main` | 0; 2; exit 0 |
| 5 | #776 | title 'a command that fails to load prints its message and no stack' (Revert proof); Help `pages` | 0; no file | 1; holds |
| 6 | Record | `ls docs/decisions/0018-*.md \| wc -l`; `npm run check:errors && npm run check:layers && npm run check:dead-code && npm run check:readiness` | 0; green on `main` | 1; exit 0 |
| 7 | Docs, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Take over a page

Name: take-over
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `docs/admin/is-it-working.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: site-index
Hold: site-fixtures
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 1. This task adds the index writer and the write
guard every writing command calls: a shell or generated file it would rewrite must match its index hash, or
the command refuses with `site.shell-edited` and writes nothing. The copy comes from the installed package's
`src/lib/themes/<theme>/<Page>.svelte`, each relative import rewritten through the package's `exports`
(research section 13), and it refuses with `site.path-taken` when a file already sits at the copy's path. The
saved copy goes under `.cairn-stock/`, the index gains the page, and each affected shell is rewritten by
`shellFor` with the names taken over.

```text
Load `cairn-pass`. Build task take-over of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | in a copy, after `npx --no-install cairn take-over Home`: `grep -cE "from '\.\.?/" src/theme/Home.svelte`; `grep -c '#theme/Home.svelte' 'src/routes/(site)/+page.svelte'`; the index's `takenOver.Home`; `cmp src/theme/Home.svelte .cairn-stock/src/theme/Home.svelte`; `npm run check`, `npm run check:cairn`, and `npm run build` exits; the home HTML against the build before, both through research section 13's normalizer, by `diff` | no command | 0; 1; the copy, `themes/waymark/Home.svelte`, the installed version, the saved path; equal; `0`, `0`, and `0`; no difference |
| 2 | Layout | in a copy, after `take-over Layout`: `npm run build` exit; the home HTML against the build before, through the normalizer, by `diff`; its `rel="stylesheet"` count | no command | `0`; no difference; 6, the theme's and the site's sheets among them |
| 3 | Listed | after row 1, `npx --no-install cairn pages --json` read with `node -p`; the index's hash for `src/routes/(site)/+page.svelte` against `node -e` printing the SHA-256 of that file's text with CRLF folded to LF | no command | `Home` reads `taken-over` with its copy, and the route reads `taken-over`; equal |
| 4 | Refusals | titles 'refuses a name cairn pages does not list with site.unknown-page', 'refuses a page already taken over with site.page-taken-over', 'refuses an import no export publishes with site.import-unpublished and writes nothing', 'refuses an edited shell with site.shell-edited and writes nothing', 'refuses an occupied copy path with site.path-taken and writes nothing' (Revert proof) | 0 | 1 each |
| 5 | Help `take-over`, Copies, Docs, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Take over a part

Name: take-over-part
Tier: show
Files: `src/lib/cli/**`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: take-over
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. A part copies to `src/theme/<Part>.svelte` as a page does,
and each shell whose view takes it imports the copy and passes it in `parts`.

```text
Load `cairn-pass`. Build task take-over-part of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Part | in a copy, after `npx --no-install cairn take-over EntryRow`: `grep -l '#theme/EntryRow.svelte' -r src/routes \| wc -l`; `grep -l 'parts={{ EntryRow }}' -r src/routes \| wc -l`; `npm run check` and `npm run build` exits | no command | 4, the home, entry, archive, and preview page shells; 4, the same; `0` and `0` |
| 2 | Chrome | in a copy, after `take-over SiteHeader`: `grep -l 'parts={{ SiteHeader }}' -r src/routes \| wc -l`; the home HTML against the build before, through the normalizer | no command | 2, the layout and error shells; no difference |
| 3 | Both | title 'a page and a part taken over together wire the part into the page's shell' (Revert proof) | 0 | 1 |
| 4 | Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Give a page back

Name: give-back
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `docs/admin/is-it-working.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: take-over-part
Launch: Sonnet at medium

Minutes: 65, time clause 130. Risk class `ordinary`. Item 2. It compares the copy with its saved text, refuses
an edited copy unless `--force`, then, after the write guard passes, deletes both, drops the index entry, and
rewrites the affected shells.

```text
Load `cairn-pass`. Build task give-back of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 2 | in a copy that took over `Home` and committed: `npx --no-install cairn give-back Home; echo $?`; the route file against the built `shellFor(route, record)` by `cmp`; `ls src/theme/Home.svelte .cairn-stock/src/theme/Home.svelte 2>&1 \| grep -c 'No such'`; `git diff --stat HEAD~1 -- src/routes`; `cairn pages --json` read with `node -p`; the index's `takenOver` | no command | `0`; equal; 2; no line; `Home` and its route read `stock`; no `Home` key |
| 2 | Edited | after a one-line edit to `src/theme/Home.svelte`: `give-back Home; echo $?` and `git status --short`; then `give-back Home --force; echo $?` | no command | `1` with `site.copy-edited` on stderr and only the edit listed; `0` and row 1's state |
| 3 | Part | title 'gives back a part and restores each shell that passed it' (Revert proof); title 'give-back refuses a page not taken over with site.page-not-taken-over'; title 'give-back refuses when a shell it would rewrite was edited, and writes nothing' | 0 | 1 each |
| 4 | Help `give-back`, Copies, Docs, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 130 minutes.
```

### Show what changed in a taken-over page

Name: changes
Tier: show
Files: `src/lib/cli/**`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: give-back
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 3. The installed page's source, rewritten as
take-over rewrites it, is diffed against the saved text with `git diff --no-index --no-color`, started through
`src/lib/cli/site/child.ts`, the one function in `src/lib` that starts a process. The preload reaches the
command through `NODE_OPTIONS`, so any `node` child inherits it; the one child is `git`, which compares two
local files.

```text
Load `cairn-pass`. Build task changes of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 3 | in a copy that took over `Home`, its copy given the line `<!-- site edit -->`, with research section 13's fixture C1 installed: `NODE_OPTIONS="--import=<repo>/src/tests/fixtures/deny-network.mjs" node node_modules/@glw907/cairn-cms/dist/cli/bin.js changes Home; echo $?`, then its lines through `grep -E '^[-+][^-+]'` | no command | `0`; exactly the `- … = 12;` and `+ … = 10;` lines, and no `site edit` line |
| 2 | Unchanged | the same run, the copy edited the same way, before C1 is installed | no command | `0`, and no `+` or `-` line |
| 3 | Refusal | title 'changes refuses a page not taken over with site.page-not-taken-over' (Revert proof); `git grep -l child_process -- src/lib` | 0; 0 | 1; `src/lib/cli/site/child.ts` alone |
| 4 | Help `changes`, Copies, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Update a site: install, check, and restore on failure

Name: update-install
Tier: show
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `docs/decisions/0020-*.md`, `docs/admin/is-it-working.md`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: changes
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Item 4 and record 0020. `cairn update [<version>]` (by
Question 3) needs an empty `git status --porcelain`. One `npm install --save-exact` takes both packages at the
spec, failing with `site.update-versions-differ` when they resolve apart. It runs `npm run check` and the new
`cairn doctor`, records the new version as the index's `engine`, and imports all it runs before the install.
A failure restores `package.json`, the lockfile, and each path it wrote or deleted, then reinstalls; never
`git clean` or a whole-tree checkout. Help: research section 12. Rows 2 and 3 need `cf-doctor`'s checks, which
launch row 6 ensures.

```text
Load `cairn-pass`. Build task update-install of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4 | in a copy on research section 13's base fixture B0 that took over `Home` and committed, `npx --no-install cairn update <v>`, `<v>` fixture U0: its exit and output; `git status --short`; both installed packages' versions | no command | `1`, naming `Home`, `src/theme/Home.svelte`, and the type error; nothing; B0's version, twice |
| 2 | Updated | the same with fixture U-ok: exit; both packages' specs in `package.json`; the index's `engine` | no command; the copy's `cairn doctor` exit, measured at launch | `0`; U-ok's version, exact, twice; U-ok's version |
| 3 | Tags | `cairn update next` with the test registry's `next` tag on U-ok; `cairn update` with its `latest` tag on U-ok; a `latest` that points the two packages at different versions | no command | `0`; `0`; `1` with `site.update-versions-differ`, and both packages back at B0 |
| 4 | Ignored | a copy holding an ignored `.dev.vars` and an ignored `.env`, updated to U0 | no command | `1`; both files byte-equal to before; both packages at B0 |
| 5 | Refusals | titles 'refuses a tree with an untracked file with site.tree-not-clean and installs nothing', 'restores when cairn doctor fails after the install', 'restores when the install fails' (Revert proof); `git grep -l child_process -- src/lib` | 0; `src/lib/cli/site/child.ts` alone | 1 each; the same |
| 6 | Help `update`, Record | the named row; `ls docs/decisions/0020-*.md \| wc -l` | no file; 0 | holds; 1 |
| 7 | Copies, Docs, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Update a site's shells and generated files

Name: update-files
Tier: show
Files: `src/lib/cli/**`, `src/lib/scaffold/generated.ts`, `src/lib/diagnostics/conditions.ts`, `docs/admin/is-it-working.md`, `examples/showcase/cairn-audit.config.json`, `examples/showcase/.github/workflows/deploy.yml`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: update-install
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Items 5, 7, 8, and 9, by mechanism 2: after the install, a
child `node` checks that each taken-over view's module file exists in the new package, failing with
`site.view-dropped` when one doesn't, then prints the new version's `siteFiles(record, { takenOver })`. The
command rewrites, writes, deletes, or names each file by the index, before the checks, and its report lists
each path as it goes. An edited generated file's report prints the change as a diff of the old and new stock
texts. The two generated texts Prettier rewrites become its fixed points.

```text
Load `cairn-pass`. Build task update-files of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Items 5, 7, 8 | fixture U1 on a copy prepared as research section 13 says: exit; the robots shell, `vite.config.ts`, and `security.txt` against U1's texts; the sitemap shell, `check.yml`, and `humans.txt` against the commit before; the report's named paths; `cairn pages --json` for the robots shell before and after | no command | `0`; equal; unchanged; the sitemap shell, `check.yml` with its diff, and `humans.txt`; `stock` and `stock` |
| 2 | Item 9 | in row 1's run, U1's dropped `feed.json` shell; then fixture U2 on a copy that took over `Archive` | no command | deleted and named; exit `0`, both archive shells and the copy kept and named |
| 3 | Child read | title 'reads the new version's table in a child, never the running one's' (Revert proof); `git grep -l child_process -- src/lib` | 0; `src/lib/cli/site/child.ts` alone | 1; the same |
| 4 | Formatter | title 'every shell and generated file is a fixed point of the site's Prettier' (Copies); the showcase equality test | `cairn-audit.config.json` and `deploy.yml` fail; pass | 0 fail; pass |
| 5 | Restore | fixture U3 on an indexed copy (a take-over then a give-back of `Archive`, committed) and on a copy with no index: exit; the report's written and deleted paths before its failure; `git status --short --untracked-files=all`; both packages' versions | no command | `1`, naming the preview shell's type error; `security.txt` written and `feed.json` deleted, on both; empty; B0's, on both |
| 6 | Dropped view | fixture U4 on a copy that took over `Archive`: exit; stderr; `git status --short` | no command | `1`; `site.view-dropped` and `Archive`; empty |
| 7 | Help `update`, Copies, Docs, Guards, Review, Body, CI | the named rows, research section 12's `update-files` blocks | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Run the copies on CI

Name: site-ci
Tier: ask
Files: `.github/workflows/test.yml`, `.claude/skills/cairn-build/SKILL.md`, `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`
Parent: update-files
Launch: Sonnet at medium

Minutes: 45, time clause 90. Risk class `runner`; held file, so it is last. The `test` job gains
`- run: npm run test:site-copies` after the showcase's install, with a `timeout-minutes` of the step's. That cap and
the job's follow the file's rule, slowest run plus 12 minutes rounded up to 5, from the whole round's run.
`cairn-build` and the gotchas gain research 4.8's `TMPDIR` rule. `## Before merge` quotes the diff; its check
is `gh pr checks <n>` exiting 0.

```text
Load `cairn-pass`. Build task site-ci of docs/internal/plans/2026-12-20-site-cmds-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Step | `grep -n 'test:site-copies\|npm ci --prefix examples/showcase\|timeout-minutes' .github/workflows/test.yml`; `npx vitest run src/tests/unit/workflow-yaml.test.ts` | the install, and the job's cap of 25; green on `main` | the step after the install's block; the step's and the job's caps each equal to the rule's figure, the arithmetic quoted from the measured run; pass |
| 2 | Runs | the `test` job's `test:site-copies` step on `<n>`, its time and its count of passing tests quoted | no step | passes, within its cap |
| 3 | Notes | `grep -n 'TMPDIR=\$HOME/.cache/cairn-tmp npm run test:site-copies' .claude/skills/cairn-build/SKILL.md`; `grep -n 'inode' .claude/skills/cairn-writing-engine-code/references/durable-gotchas.md` | no line; no line | a line that says to run the project with `TMPDIR` on disk; an entry that names the tmpfs's inodes and `TMPDIR` |
| 4 | Review, CI | the named rows, and the body's `## Before merge` | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

## Launch

The round launches beside round `cf` when research section 8's rows 3 to 5, 7, 9, 10, and 11 print their
"At launch" values; they held at `380a6d4f7`. Rows 1, 2, 6, and 8 belong to `site-index`, whose `Hold:` names
round `cf`'s last two merges. A tick reads that `Hold:` by row 1's command. While `site-index` waits on it
alone, step 7 of "A tick" leaves the loop armed, so the chain continues when `cf` closes. A row that differs
holds the launch until you approve an amendment. Then it opens the chain tab with the start prompt of `building-from-specs` "Chains", naming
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

- `site-fixtures` and `site-shells` launch beside round `cf`; the rest wait for it to close.
- The heavy tests get a Vitest project outside every task's fast lane, since one copy is 752 MB.
- The hash is SHA-256 of the text with CRLF folded to LF; a formatter's rewrite reads as an edit, which is safe.
- The index writer and the write guard land with `take-over`, their first caller, and a part's take-over is a separate task.
- A clean tree is an empty `git status --porcelain`; the restore touches only what `update` changed.
- `update` installs both packages in one install at the given spec, and fails when they resolve apart.
- The child read fails with `site.view-dropped` when a taken-over view's file is gone from the new package.
- The record check is the new version's `cairn doctor`, which must exit 0, as a site's CI requires.
- `changes` and `update` print diffs with `git diff --no-index`, which adds no dependency.
- A page is named by its file's stem: `Home`, `ArticleView`, `Archive`, `Layout`, `Error`, `EntryRow`,
  `SiteHeader`, `SiteFooter`.
- `update` leaves `scaffold.engine` in `cairn-site.json` alone: the record is the owner's file.
- `site-ci` sizes its caps from the whole round's measured run.

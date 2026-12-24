# Approve round `setup-local`: cairn does the local part of setup

Initiative: theme-garden
Status: done 2026-12-24, approved 2026-12-23 (Geoff: "approved.", with the four questions as drafted)

cairn learns to do the part of setup that needs no Cloudflare or GitHub account: write the site, install it, and commit it, resuming
if it stops. New sites also get blog starter content and safer installs. The round is ten tasks and 590 planned minutes. Six merge
overnight without you. Three wait for you in the morning: the blog content, the generated workflows, and a lint rule. A short closing
task then merges without you too. Approval covers the tasks and their tiers, the merge terms, records 0022 to 0024, the calls at the end, and the
backlog and roadmap edits. `2026-12-23-setup-local-research.md` ("research") holds the evidence, measured at
`cd74ffcaca667b6f79a2f4c47985138610b67225`.

The point least proven before today holds: a site installed with every install script off builds, previews, and passes `cairn doctor`,
with no exception (research 5).

## Questions for Geoff

Each takes its drafted option unless you say otherwise.

1. **May the seven tasks under "Merge terms" merge without you, six tonight and the closing one after your merges?** Drafted: yes, by your
   answer to the design. The three that touch CI, the repo's checks, or the live catalog are left out. Passed over: you merge each one, and the round stops at its first.
2. **Will you merge the blog content yourself?** That merge publishes the starter set to the live catalog as
   version 1.0.0. A published version can't be replaced, so a fix ships as 1.0.1. Drafted: yes, you merge it. It runs near the end, and only the
   closing task waits for it. Passed over: covering it too, so that the set publishes overnight.
3. **May the chain start past one slow CI run?** The launch check refuses today: on `main`'s last push, the `theme-catalog` job took 35.4 of its
   40 minutes, 11 of them a slow npm install. The 13 runs before it took 14 to 29. Drafted: yes, by the waiver under "Launch". Passed over: a one-line
   pull request first, which you merge, that raises the cap to 50. It clears the check for good and delays the start by one CI run.
4. **May test files stay out of the 400-line limit on six tasks?** The merge script refuses a pull request over 400 changed lines, whatever the
   merge terms say. In round `site-cmds` six of ten tasks went over, and between a third and nearly all of those lines were tests. The setup tasks run one
   after another, so one refusal stops the rest until morning. Drafted: yes. Each covered build task carries `Exempt: src/tests/**`. That widens
   the exemption, which `writing-a-spec.md` keeps for generated and fixture files. Source files still count, and the reviewer still reads every
   test. Passed over: tests count, and the night likely ends early.

## Intent

"I'd like to continue the process towards the beta release of cairn with an 8-12 hour overnight run." "The beta happens when we have a
tool ready to take on my first production site." That site is 907.life, "since it's the least complex." You were offered the parts of
`cairn new` that need no account, events, or sign-in and account access, and chose the first: "1". Your standing rule is "build straight to
the target". For the content: "Starter text is in the house register, with a Contact page and an archive, standard across themes. A friendly
starter set and a separate conformance set."

Goals: the blog set; the five local steps with resume; installs with scripts off; no token in any child process; and the fixes for a new
site's first build, the stock index, npm on Windows, and `cairn give-back`.

Non-goals: `cairn new` in the command list, `--plan`, `--apply`, an event schema, any credential, any Cloudflare or GitHub call, a version
bump, or a publish of the package.

The round fails, even green, if setup overwrites a file it didn't write, if a token reaches a child or a file, if a test is loosened, or if a
theme or a baseline changes.

## Approaches

1. Setup as one function that starts over after a stop. It's the plainest, but a later step creates a GitHub App once and can't repeat it.
2. The whole of route round 14, provider steps included. It needs a sitting with you first.
3. The pick: the runner and its local steps now, with what the provider steps will produce as inputs. "Build straight to the target" needs it, since
   the next round adds steps and replaces nothing.

Research 8 has the options for each smaller choice.

## When it goes wrong

- Setup stops, is killed, or fails: running it again asks each step whether the folder already shows its result, and goes on from the first that doesn't.
- A step's program fails or can't start: setup names the step and prints the output.
- A pull request passes 400 changed lines outside its `Exempt:` paths: the merge script refuses it whatever the terms say, and it waits for you with its children.
- A task reaches its time clause: its draft says what is left, and its children wait.
- `theme-catalog` reaches its 40-minute cap: that pull request's check goes red, and the task waits for you to rerun the job.
- Usage reaches 95 percent of the week: running tasks finish, and nothing launches. It read 63 percent today. At 32 planned minutes a point the
  round spends about 19, and no Fable.
- `test:site-copies` runs on CI in 188 to 304 seconds. This round adds about four minutes, under its 20-minute cap (research 10).

## Mechanisms and assumptions

Research 4 labels each mechanism. Three assumptions carry more than one task:

1. Scripts-off installs are enough for every site cairn makes (documented flag, probed on three sites).
2. `install` is finished when both of npm's lockfiles hold every direct dependency (probed by killing nine installs). Folders prove nothing.
3. `manifest` runs before the Cloudflare config exists (probed). So round `setup` can put its provider steps anywhere before `write-config`.

npm on Windows is assembled from npm's own launcher and stays not proven there.

## Records

From research 8, each `Accepted`: `setup-files` writes `0022-setup-is-a-table-of-steps-that-read-the-disk.md`, `child-env` writes
`0023-no-child-process-inherits-a-cloudflare-or-github-token.md`, and `site-workflows` writes
`0024-a-made-site-installs-from-its-lockfile-with-scripts-off.md`.

## Merge terms

Geoff, 2026-12-23: "nothing missing, write the spec". That answered a design holding these words: "Approving the spec would also approve
merging its tasks in advance, except any that touch sign-in, CI or the repo's own checks. Those wait for you." No task covered here changes an
Ask-only path. `setup-files` does add one line to `knip.jsonc`, the dead-code check's list of entry points, as record 0001 asks of each new one.

Covers: `child-env`, `setup-files`, `setup-runner`, `setup-commit`, `setup-proof`, `give-back-dropped`, `setup-close`

## Every task

The tick launches each fenced block byte for byte. The gate and reviewers are `cairn-build`'s. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. `$T` is a new folder under `$HOME/.cache/cairn-tmp`, removed
  at the end. Set `TMPDIR` there only for a run that makes a site copy, since two gate legs fail with it.
- Keep a covered task's added plus deleted lines outside `src/tests/**` under 400. If it can't be, finish it whole, never drop a test, and say so in the body.
- A failure is a `CairnError` with a condition from research 9, anchored at `is-it-working.md#fix-what-the-error-message-names`. The count in
  `conditions.test.ts` moves with it. The page gets no `setup.` entries until `cairn new` ships.
- No task changes `/scaffold`'s types or a file under `scripts/checks/**`. None writes `BACKLOG.md` or `docs/STATUS.md`, and only `setup-close` writes
  `CHANGELOG.md` or `MIGRATION-NOTES.md`. Each body has a `## Changelog` line for it.
- No task takes outside input, uses a real account, or needs a secret.
- A message a person reads goes through `register-check`.

Rows every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Guards**: the three counts of `2026-12-20-site-cmds-research.md` section 13, "The guards", each print 0.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Copies**: `npm run package`, then `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies`, exits 0 on the final commit.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

Stops: `child-lint`, `site-workflows`, and `blog-set`, each your merge. Only `setup-close` waits on them.

`child-env` and `setup-files` launch at the first tick. The runner, the commit, and the proof follow in turn, with `child-lint` and
`give-back-dropped` beside them once `child-env` merges.

### Keep tokens from child processes, and start npm on Windows

Name: child-env
Tier: show
Files: `src/lib/cli/site/**`, `src/tests/**`, `docs/decisions/0023-*.md`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. `standards:web-auth-security-reviewer` also reads it. `runChild` drops the names of research 4
and takes an `env` of additions, applied after the drop. A function beside it starts npm: by name, or on Windows as `node` with `npm-cli.js`, from
`npm_execpath` when that names it, else from beside `node.exe`. `cairn update` uses it for all three npm calls and installs with scripts off.

```text
Load `cairn-pass`. Build task child-env of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Environment | in `src/tests/unit/cli-child.test.ts`, titles 'gives a child none of the Cloudflare or GitHub token names', 'matches a token name without case on Windows', 'gives a child the variables its caller adds' (Revert proof) | no file; a child sees all nine names set in research 4's probe | 1 each, and all pass |
| 2 | npm on Windows (#810) | title 'starts npm through node on Windows and by name elsewhere' in the same file (Revert proof); `grep -c "runChild('npm'" src/lib/cli/site/update.ts` | no file; 3 | 1, and it passes; 0. The body says "not proven on Windows" |
| 3 | Scripts off | title 'installs and restores with scripts off' in `src/tests/unit/cli-update.test.ts` (Revert proof); `grep -c 'ignore-scripts' src/lib/cli/site/update.ts` | 0; 0 | 1, and it passes; 1 or more |
| 4 | Record | `ls docs/decisions/0023-*.md \| wc -l` | 0 | 1 |
| 5 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Write a new site's files and its index

Name: setup-files
Tier: show
Files: `src/lib/cli/setup/**`, `src/lib/cli/site/stock-index.ts`, `src/lib/diagnostics/conditions.ts`, `scripts/build/write-site.mjs`, `knip.jsonc`, `src/tests/**`, `docs/decisions/0022-*.md`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Step `write-files` by research 9: what the folder may hold, whole-file writes, the site's name laid
over the set's, and the index last (#811). `write-site.mjs --new` calls it and keeps its path and options. Before the first edit, run row 2's command
into `$T/before`.

```text
Load `cairn-pass`. Build task setup-files of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The step | in `src/tests/unit/cli-setup.test.ts`, titles "writes every file, the site's name over the set's, and the index last", 'runs over what a launcher leaves', 'refuses a folder that holds anything else with setup.folder-not-empty and writes nothing', 'finishes a run that stopped between two files' (Revert proof) | no file | 1 each, and all pass |
| 2 | Same site | after `npm run package`, `node scripts/build/write-site.mjs $T/after --new`, then `diff -r $T/before $T/after` | 55 files | one line, `Only in …: .cairn-stock` |
| 3 | Index (#811) | `jq '.files \| length' $T/after/.cairn-stock/index.json` | no file | 43, the shells and generated files |
| 4 | Refusal kept | `--new` on a folder that holds one other file; its exit | 2 | 2, naming the file |
| 5 | Checks | `npm run check:dead-code && npm run check:layers && npm run check:errors && npm run check:readiness`; `git diff --name-only <base>...HEAD -- scripts/checks \| wc -l` | green on `main`; 0 | exit 0; 0 |
| 6 | Record | `ls docs/decisions/0022-*.md \| wc -l` | 0 | 1 |
| 7 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Run the steps, and resume a stopped run

Name: setup-runner
Tier: show
Files: `src/lib/cli/setup/**`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: setup-files
Hold: child-env
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. `runSetup`, the step table, `.cairn/setup.json`, and the steps `install` and `manifest`, by research 9.
The state holds inputs alone, under a closed schema, and each `done` reads the disk. The `manifest` step is #807's fix.

```text
Load `cairn-pass`. Build task setup-runner of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Resume | in `src/tests/unit/cli-setup.test.ts`, titles 'runs only the steps whose done reads false', 'stops between steps on an abort and resumes from the next', 'a second run of a finished setup changes nothing' (Revert proof) | 0 | 1 each, and all pass |
| 2 | State | titles 'saves the inputs and no other value', 'refuses a state file its schema rejects with setup.state-unreadable', 'takes a missing input later and refuses a changed one with setup.inputs-invalid' in the same file (Revert proof) | 0 | 1 each, and all pass |
| 3 | Steps | titles "a step whose child fails or can't start throws setup.step-failed and names the step", "install isn't finished until both lockfiles hold every direct dependency", 'manifest runs again when content is newer than the index' (Revert proof) | 0 | 1 each, and all pass |
| 4 | Hidden | `node dist/cli/bin.js --help \| grep -ciE 'setup\|^ +new '` | 0 | 0 |
| 5 | Checks | `npm run check:dead-code && npm run check:errors && npm run check:readiness` | green on `main` | exit 0 |
| 6 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Write the Cloudflare config, and commit the site

Name: setup-commit
Tier: show
Files: `src/lib/cli/setup/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: setup-runner
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Steps `write-config`, from the `CloudflareResources` input, and `commit`, by research 9: one commit, on the
record's branch, by the author given, of the paths setup wrote and nothing else.

```text
Load `cairn-pass`. Build task setup-commit of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Config | in `src/tests/unit/cli-setup.test.ts`, titles 'write-config adds the config and the two migrate scripts and keeps every other key', 'write-config stops with setup.inputs-invalid until the Cloudflare resources exist' (Revert proof) | 0 | 1 each, and all pass |
| 2 | Commit | titles "makes one commit on the record's branch by the author given", "commits a file that a person's global ignore file names", "leaves a file setup didn't write out of the commit", 'makes its own repository inside another one' (Revert proof) | 0 | 1 each, and all pass |
| 3 | Order | title 'the steps are write-files, install, manifest, write-config, and commit' | 0 | 1, and it passes |
| 4 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Prove setup on a real site

Name: setup-proof
Tier: show
Files: `src/tests/**`, `vitest.config.ts`, `src/lib/cli/setup/**`
Exempt: `src/tests/**`
Parent: setup-commit
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `ordinary`. A new file in the `site-copies` project, by research 9 "The proof", on an organization site with Pennant, whose
starter set exists today. `blog-set` adds the Survey blog. A fault it finds in setup is fixed here.

```text
Load `cairn-pass`. Build task setup-proof of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Resume | in `src/tests/unit/setup-copies.test.ts`, titles 'setup stops after each step in turn and resumes to a finished site', 'a run killed inside install resumes and finishes' (Copies) | no file | 1 each, and both pass |
| 2 | The site works | title 'a fresh clone installs with scripts off, then checks, builds, tests, and passes cairn doctor' (Copies), running `npm ci --ignore-scripts`, `npm run check`, `npm run check:cairn`, `npm run build`, `npm run test:unit`, and `npx --no-install cairn doctor` in a `git clone` | no file; by hand, each exits 0 (research 5) | 1, and it passes |
| 3 | No token | title 'no file of the site holds a token setup was started with' (Copies), with a planted `CLOUDFLARE_API_TOKEN` and `GH_TOKEN` | no file | 1, and it passes |
| 4 | In its project | `grep -c 'src/tests/unit/setup-copies.test.ts' vitest.config.ts` | 0 | 2, the project's include and the `unit` exclude |
| 5 | Time | the CI step `test:site-copies` on `<n>`, its seconds quoted | 188 to 304 on `main` | under 600 |
| 6 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Give back a page whose route is gone

Name: give-back-dropped
Tier: show
Files: `src/lib/cli/**`, `src/tests/**`, `docs/admin/is-it-working.md`
Exempt: `src/tests/**`
Parent: none
Hold: child-env
Launch: Opus at medium

Minutes: 45, time clause 90. Risk class `ordinary`. #809, by research 7. It stands apart from setup, so the night has work if a setup task waits. It's the first task to drop, which would also amend `setup-close`'s `Hold:`. When the copy goes,
`give-back` also deletes each dropped shell that imports it and the untouched dropped files in that route folder, and names them.

```text
Load `cairn-pass`. Build task give-back-dropped of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Dropped route | in `src/tests/unit/cli-take-over.test.ts`, title 'give-back deletes and names a dropped shell that imports the copy, and the untouched dropped files beside it' (Revert proof) | 0; by hand, the shell still imports the deleted copy and `npm run check` exits 1 | 1, and it passes |
| 2 | Edited | title 'give-back refuses an edited dropped shell with site.shell-edited and writes nothing' (Revert proof) | 0 | 1, and it passes |
| 3 | Words | `git grep -n 'give-back' -- docs/admin skills src/lib/cli/commands/give-back.ts src/lib/diagnostics`, each hit still true or fixed | - | quoted |
| 4 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### Allow child processes in one file

Name: child-lint
Tier: ask
Files: `eslint.config.js`, `src/tests/unit/cli-import-boundary.test.ts`
Parent: child-env
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`; Ask, since it changes one of the repo's checks. #812: a block for `src/lib/cli/**/*.ts`, less
`src/lib/cli/site/child.ts`, refuses both spellings of `child_process`, static and dynamic. The title 'allows all of them inside cli/' keeps its other
imports and loses those two.

```text
Load `cairn-pass`. Build task child-lint of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Refused | in `src/tests/unit/cli-import-boundary.test.ts`, titles 'refuses child_process in cli/ outside child.ts', 'allows child_process in child.ts' (Revert proof on the first) | 0 | 1 each, and the file passes |
| 2 | Clean tree | `npm run lint; echo $?` | `0` | `0` |
| 3 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### Install from the lockfile in a site's workflows

Name: site-workflows
Tier: ask
Files: `src/lib/scaffold/generated.ts`, `src/lib/scaffold/owner.ts`, `examples/showcase/.github/workflows/**`, `claude/snippets/check.yml`, `src/tests/**`, `docs/decisions/0024-*.md`
Parent: setup-commit
Launch: Opus at medium

Minutes: 50, time clause 100. Risk class `ordinary`; Ask, since it changes the CI every site gets. `standards:web-auth-security-reviewer` also reads it. #423: both workflows
run `npm ci --ignore-scripts`, and a new site's README says the same. The comment in `deploy.yml` states what this doesn't cover (research 5).

```text
Load `cairn-pass`. Build task site-workflows of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Install lines | `grep -c 'run: npm ci --ignore-scripts' src/lib/scaffold/generated.ts`; `git grep -n 'npm install' -- src/lib/scaffold claude/snippets examples/showcase/.github \| wc -l` | 0; 8 | 2; 0 |
| 2 | Tests | in `src/tests/unit/scaffold-site-files.test.ts`, title 'each generated workflow installs from the lockfile with scripts off' (Revert proof); `npx vitest run --project unit src/tests/unit/scaffold-showcase-equal.test.ts` | 0; passes | 1, and it passes; passes |
| 3 | Snippet | `diff claude/snippets/check.yml examples/showcase/.github/workflows/check.yml; echo $?` | `0` | `0` |
| 4 | Record | `ls docs/decisions/0024-*.md \| wc -l` | 0 | 1 |
| 5 | For your read | the body quotes `git diff <base>...HEAD -- examples/showcase/.github` in a `diff` fence | - | present |
| 6 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 100 minutes.
```

### Give a new blog its starter content

Name: blog-set
Tier: ask
Files: `sets/blog/**`, `scripts/catalog/**`, `scripts/lab/made-site.mjs`, `scripts/theme/**`, `docs/internal/theme-catalog.md`, `src/tests/**`
Parent: setup-proof
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`; Ask, by Question 2. Research 6 has the file list and the draft config. The seven posts and three pages move, with the
fragment and the image, and one copy remains. The posts carry no tags. #484: no post writes an `/admin` address as code. Change post bodies only, since the
home page prints titles and descriptions. A tool's site must show only the content it asked for, or Pennant's next demo gains these posts. A demo over a set
with no home page takes the theme's name. Load `cairn-writing-docs` for the editor voice. Every edit to the set belongs here: a later one needs a new version.

```text
Load `cairn-pass`. Build task blog-set of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Touch no Cloudflare account. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | One copy | `git ls-files scripts/catalog/demo-content \| wc -l`; `git ls-files sets/blog \| wc -l`; `git grep -n 'catalog/demo-content\b' -- scripts docs/internal/theme-catalog.md ':!*.test.mjs' \| wc -l` | 13; 0; 2 | 0; 14; 0 |
| 2 | Content | ``git grep -c '`/admin' -- sets/blog``; `grep -c vocabulary sets/blog/src/site/site.config.yaml`; `git grep -cE '^(tags\|topics):' -- sets/blog` | no folder; 3 lines in today's posts | no output; 0; no output |
| 3 | Demos | in `scripts/catalog/demo.test.mjs`, titles "a set with no home page takes the theme's name", "a set's demo shows that set's posts and pages alone" (Revert proof); `npm run test:catalog`; `npm run test:theme` | 0 and 0; green on `main` | 1 each; exit 0 each |
| 4 | A Survey blog | in `src/tests/unit/setup-copies.test.ts`, title 'setup makes a Survey blog that builds and passes cairn doctor' (Copies) | 0; by hand, it builds and passes (research 5) | 1, and it passes |
| 5 | Nothing else moves | `git diff --name-only <base>...HEAD -- src/lib/themes examples/showcase \| wc -l`; `npm run check:package`; `npm run check:leaks` | 0; green on `main` | 0; exit 0 each |
| 6 | Proving | the `catalog` check; `curl -s https://catalog-proving.cairn.pub/index.json \| jq -c '[.sets[]\|[.kind,.releases[0].version]]'` after it | `[["organization","1.0.0"]]` | passes; blog 1.0.0 and organization 1.0.0 |
| 7 | Before merge | the body's `## Before merge` says the merge publishes `sets/blog` 1.0.0 for good, quotes each post's changed lines, and gives the check after it: the same `jq` on `https://catalog.cairn.pub/index.json` | - | present |
| 8 | Gate, Guards, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Close the round's records

Name: setup-close
Tier: show
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/**`, `skills/**`
Parent: blog-set
Hold: child-lint, site-workflows, give-back-dropped
Launch: Sonnet at medium

Minutes: 40, time clause 80. Risk class `ordinary`. `cairn-build` "Close checklist" for the whole round, from each merged body's `## Changelog`. The migration note says to
commit `package-lock.json` before taking the new workflows. It needs no `Consumers must:` line, since no stable release wrote those files. Nothing says that
`cairn new` exists.

```text
Load `cairn-pass`. Build task setup-close of docs/internal/plans/2026-12-23-setup-local-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog | `CHANGELOG.md` under `## Unreleased` has one entry for each: scripts-off installs, tokens kept from children, npm on Windows, `give-back` after a dropped route, and the blog set | none | 5, quoted |
| 2 | Migration | `grep -c 'npm ci --ignore-scripts' MIGRATION-NOTES.md`; `npm run check:consumers-must` | 0; green on `main` | 1 or more; exit 0 |
| 3 | Pages | `git grep -nE 'npm install\|give-back\|lockfile' -- docs/admin docs/editors skills`, each hit still true or fixed; `npm run check:docs-gate` | green on `main` | quoted; exit 0 |
| 4 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 80 minutes.
```

## Launch

The chain starts tonight, once research 12's nine conditions hold, each with its command there. Condition 3 names an ended session, `survey-look`, whose worktree remains.
The session you talk to clears it first. Each tick reads `~/.local/state/claude-chains/shared-capacity.md` before it launches.

This spec waives glw907/cairn-cms at launch check 3.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-23-setup-local-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 95 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-23-setup-local-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

This round closes no milestone. It finishes #388, #423, #481, #484, #769, #807, #809, #810, #811, and #812. Research 11 gives the verdict for every other item, and
what #423 leaves. The closeout lands those, and three edits that move events, search, and the contact form behind the beta: a paragraph in `ROADMAP.md`, a fourth milestone
`after the beta` in `BACKLOG.md` that takes #573, and STATUS. Research 11 has the exact text. A full backlog sweep is due (`check-backlog --due`), in a separate session.

## Calls Claude made

- The blog content runs near the end, not first. Its merge waits for you, and the proof uses the organization site until then.
- A blog demo is named for its theme, so Survey's stops saying "Waymark". The set's sample description reads "Sample posts that show how to write and publish on this site."
- `cairn give-back` deletes the files of a route that a new version dropped, and names them. Until now `cairn update` kept them for the page's sake.
- Setup's commit skips the owner's Git hooks and signing, which could stop it or ask for a passphrase.
- Setup refuses a folder that holds anything but the files it writes and what a launcher leaves. It never merges into an existing project.
- The list of names kept from children also has three older Cloudflare names. A site whose `.npmrc` reads `GITHUB_TOKEN` can't install through cairn.
- `cairn.pub`'s page of error messages gets setup's entries when `cairn new` ships.
- Measuring Cloudflare's sign-in (`cf auth login`) waits for a sitting with you before the next round.

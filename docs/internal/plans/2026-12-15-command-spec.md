# Approve round `command`: one `cairn` bin, and a doctor that reads the site's real config

Status: proposed

This spec builds route round 9, `command`, re-cut into eleven tasks under the 90-minute cap: 835 planned
minutes, seven Ask and four Show. It closes nothing of milestone `setup design`, which stays open for rounds
`site-cmds` and `setup`; it takes #550 and #304 from it. It launches only once round `made-site` has closed, and it builds on what that round
leaves: the published `./scaffold` entry, `wranglerConfig`, the shell hook, and the showcase held equal to
`siteFiles`. With the advance "Merge" below, the chain runs to its closeout with no sitting. Approval covers the
tasks, their tiers, two records, four rulings, the departures, the closeout, and the backlog edits.
`2026-12-15-command-research.md` holds the evidence, measured at `889575e64`.

## Questions for Geoff

1. **Advance "Merge."** Your yes lets the chain merge `command-frame`, `command-facts`, `command-manifest`,
   `command-audit`, `command-guidance`, `command-doctor`, and `command-ids` once each is ready, with no
   `## For Geoff`, in chain order. None touches a held file or a sign-in path. You said "Yes on the advanced
   merge" (2026-12-12) and "Yes, extend the advange merge." (2026-12-13) for round `themes`, and "1. Yes." for
   `made-site`. It also covers a Show task whose diff passes 400 lines, which `claude-show-merge` turns into an
   ask. Passed over: each Ask task waits for a sitting, seven stops or more.
2. **The doctor stops fetching `robots.txt`.** The Go doctor's `ai.posture-effective` made one network request,
   and the route asks for local checks. The spec drops that check from `doctor`; a later `cairn health` probe can
   take it. Passed over: keep the request, which adds a task of about 60 minutes.
3. **A site's CI fails when `cairn doctor` warns.** #304 adds `npx --no-install cairn doctor` to a site's
   `check.yml`, and the spec lets any nonzero exit fail the job, as `npm run check:cairn` does. A fresh site
   passes every check. An `UNKNOWN` (exit 3), such as a Kit release that hides the options one check reads, fails
   the job too. Passed over: fail only on exit 2, or run it with `continue-on-error`, as the guidance step
   does.

## Intent

The route's outcome: "The package has one bin, `cairn`, with its frame and its first real command." Goals:
route items 1 to 5, folds #550 and #304, and the agent contract #407's ruling leaves as one page. Non-goals:
credentials, the keyring, provider calls, `health`, `logs`, `auth`, and the terminal view (round `access`); the
page commands and `update` (`site-cmds`); `cairn new` (`setup`); the docs rewrite and the flag and transcript
checks (`release-1`); a version bump; a publish.

The round fails, even green, if a test is loosened, if a page or skill still tells a reader to run a removed bin
or commit `site-facts.json`, if a help text was recorded from the build's output, or if `cairn doctor` passes on
a site missing a binding the record fixes.

## Approaches

1. The route's two passes, each past the cap, with `site-facts.json` deleted after the doctor that replaces it.
2. The pick: the frame first, then the facts file, which nothing reads since the Go doctor went, then one bin at a
   time, then the doctor's frame, then its checks in three Show tasks, then the derived check ids. One serial chain, with the
   lint rule beside it.

## When it goes wrong

- A task reaches its time clause: its draft says what's left, and its children wait.
- Kit drops the field `command-csrf` reads: that check reports `unknown` with a reason, and the doctor exits 3
  on the showcase. The task's pinned test fails first.
- A Show task passes 400 changed lines: `claude-show-merge` makes it an ask, which Question 1's advance
  "Merge" covers.
- The e2e job fails most often (28 reds in a week), and `admin-shell-sidebar.spec.ts:165` retried in eight
  `themes` pull requests.
- Usage reaches 95 percent of `Current week (all models)`: running tasks finish, and nothing launches. At round
  `stock`'s 32 minutes a point the round spends about 26 points. No Fable is spent.

## Mechanisms and assumptions

1. Kit's resolved options come from the `vite-plugin-sveltekit-setup` plugin's `api.options` (invented: in Kit's
   source, in no docs page; probed on Kit 3.4.1, research section 5). The least-proven assumption, so
   `command-doctor` pins it in the loader that reads it, before any check depends on it.
2. The doctor evaluates `cairn.config.ts` through the Vite the site installs (assembled from documented pieces; probed,
   2,156 ms on the showcase).
3. `node:util` `parseArgs` in strict mode throws on an unknown option (documented, Node `util.parseArgs`).
4. A packed install runs `cairn` from `node_modules/.bin` and reads `docs/admin` from the tarball (documented,
   npm `bin` and `files`; `npm pack --dry-run` lists the page).
5. ESLint's `lintText(code, { filePath })` applies the config the path matches (documented, ESLint Node.js API).

## Departures

- From the route, `site-facts.json` goes in `command-facts`, before the doctor, since nothing reads it.
- From the route, the doctor's frame and its checks take four tasks, and it runs seven checks (research section
  6): three fold into `config.site-record`, and
  `admin.mount-shape`, `auth.role-wiring`, and `ai.posture-effective` are dropped.
- From the route, this round takes none of #302: no doctor check reads Worker types.
- As in round `made-site`, no task writes `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, or
  `docs/STATUS.md`. Prose under `.claude/**` that names a bin waits for the closeout; an eval setup or case that a
  task breaks changes in that task.
- Pages that carry the banner "The `cairn` command is being rebuilt" keep their `cairn doctor` and `cairn new`
  text for `release-1`. A line anywhere that tells a reader to run a removed bin or commit `site-facts.json`
  changes in the task that removes it. No docs-gate check reads commands (research section 4), so each task meets
  `check:docs-gate` by its search row.

## Records

`command-frame` writes `0013-every-cairn-command-runs-through-one-frame.md`, and `command-doctor` writes
`0014-cairn-doctor-reads-a-site-through-the-config-it-builds-with.md`. Drafts are in research section 13.
`command-ids` adds the rulings `doctor-drop-admin-mount-shape`, `doctor-drop-auth-role-wiring`,
`doctor-drop-ai-posture-effective`, and `doctor-fold-site-record`.

## Every task

The tick launches each task with its fenced block, byte for byte. The gate is `cairn-build` "The gate", and the
reviewers are `cairn-build` "Review checklists by path". Where this spec departs from the route, the spec wins.
"Item N" is the route's "Round 9" "Acceptance". No task takes outside input. Research section 17 holds task
detail. These rules bind every task:

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. A Today figure marked
  "after `<task>`" is re-measured at `<base>`, and both figures are quoted.
- **The test guard**: `git diff <base>...HEAD -- src/tests examples/showcase/e2e examples/showcase/scripts scripts packages '.claude/skills/*/evals' | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'`
  prints 0. A doctor test names a skipped check's state as `'skip'`, a string, never a `skip:` key. A test that spawns `dist/cli/bin.js` lives in `src/tests/unit/cli-dist-spawn.test.ts`, in the
  `unit-dist-spawn` project, and fails when the build is missing. A task deletes a test only if research section
  16 names it or it covers deleted code, and a ported claim keeps its title's meaning.
- **The check guard**: `node scripts/checks/run.mjs --list` at `HEAD` names every check it named at `<base>`.
- **The pixel guard**: as round `made-site` words it (its spec, "Every task").
- **The help rule**: `node dist/cli/bin.js <command> --help` equals `src/tests/fixtures/cli-help/<command>.txt`,
  which equals the file research section 7's extraction command writes from its block, by `diff`. `root.txt`
  drops the lines of commands not yet built.
- **The retired-name rule**: a task that removes a bin or a file runs research section 3's search for it at
  `<base>` and lists each hit as changed or dismissed, and its body carries the `Consumers must:` line its
  `## Changelog` needs.
- **The engine-check rule**: a file new under `src/lib` meets `check:errors`, `check:layers`, `check:idioms`,
  `check:comments`, `check:leaks`, and `check:dead-code`. Messages a person reads go through `register-check`.
- An Ask task lists any path outside its `Files:` under `## Decisions`.

Rows every table names by these words:

- **Files**: `git diff --name-only <base>...HEAD -- BACKLOG.md CHANGELOG.md MIGRATION-NOTES.md docs/STATUS.md | wc -l`
  prints 0, and the body holds `## Changelog` and `## Findings outside the task`, each with a line.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.
- **Guards**: the test, check, and pixel guards hold.
- **Retired `<bin>` `<dir>`**: `git grep -nE "<bin>([^-.a-z/]|$)|dist/<dir>/bin\.js" -- . ':!.claude' ':!.github' ':!docs/internal' ':!docs/decisions' ':!ROADMAP.md' ':!*CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!BACKLOG*' ':!src/tests/unit/fixtures/gate-pages' | grep -v -e "virtual:cairn-manifest" -e "'cairn-manifest'" | wc -l`.
  Lockfiles count, so each task that changes `bin` runs `npm install` at the root and in `examples/showcase`.
  The second pattern finds a spawn by path, such as `scripts/theme/viewer/site.mjs:164`.
  The Vite plugin keeps its name, `'cairn-manifest'`. Workflow comments naming a bin are held lines, logged under
  `## Findings outside the task`.

## Tasks

Stops: none, with your advance "Merge". `command-frame` goes first. `command-boundary` (Show) and `command-facts`
wait on it and run side by side. `command-manifest`, `command-audit`, `command-guidance`, and `command-doctor`
follow `command-facts` in turn, then `command-site-record`, `command-csrf`, and `command-config-checks` (Show),
then `command-ids`. Without the advance "Merge", each of the seven Ask tasks waits for a sitting, and every later
task waits on it.

### Give the package one `cairn` frame

Name: command-frame
Tier: ask
Files: `src/lib/cli/**`, `package.json`, `package-lock.json`, `examples/showcase/package-lock.json`, `knip.jsonc`, `vitest.config.ts`, `scripts/checks/layers.json`, `scripts/checks/errors.json`, `docs/decisions/0013-every-cairn-command-runs-through-one-frame.md`, `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`; Ask for `scripts/checks/**`. The walking skeleton, by record
0013: `bin.ts`, `report/`, and `commands/help.ts`, with `cairn` added to `bin` beside the three bins its
siblings retire. `layers.json` gains `cli` after `audit`; `errors.json` gains one `console` row for `report/`;
`knip.jsonc` gains `src/lib/cli/bin.ts!`. Commands load through a literal table of `import()` calls, which
`check:layers`, knip, and `workers-env-reach.test.ts` follow. The pack proof follows research section 17.

```text
Load `cairn-pass`. Build task command-frame of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Bin | `node -e "console.log(Object.keys(require('./package.json').bin).join(' '))"`; `git grep -c "process.exit(" -- src/lib/cli \| wc -l` | `cairn-manifest cairn-audit cairn-guidance`; 0 | the same plus ` cairn`; 0 |
| 2 | Agent contract | the pack proof of research section 17: `npx cairn help agents \| head -1` in the installed folder; `npm ci --prefix examples/showcase && ls examples/showcase/node_modules/.bin/cairn` | no bin; fails | `# Set up a site with an agent`; the path |
| 3 | Item 5 | titles 'prints each command's help equal to its recorded file', 'fails when a fixture command's flag description changes', 'exits 2 with the root help on stderr for an unknown command' (revert proof); the help rule for `root.txt` | 0; no file | 1 each; equal |
| 4 | Checks | `npm run check:layers && npm run check:errors && npm run check:dead-code` | exit 0 | exit 0 |
| 5 | Record | `ls docs/decisions/0013-*.md \| wc -l` | 0 | 1 |
| 6 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Keep the command's imports out of every other folder

Name: command-boundary
Tier: show
Files: `eslint.config.js`, `src/tests/**`
Parent: command-frame
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 2: one `no-restricted-imports` entry covers every file
under `src/lib` outside `cli/` that the config already parses, refusing `cli/`, `node:http`, `http`,
`node:child_process`, `child_process`, and `@napi-rs/keyring`. The fixtures run through `lintText` (research
section 17).

```text
Load `cairn-pass`. Build task command-boundary of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 2 | `grep -c "no-restricted-imports" eslint.config.js`; titles 'refuses an import of cli/ from stock', 'refuses node:http from stock', 'refuses node:child_process from stock', 'refuses @napi-rs/keyring from stock', 'allows all four inside cli/' (revert proof) | 0; 0 | 1 or more; 1 each |
| 2 | Lint | `npm run lint` | exit 0 | exit 0 |
| 3 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Delete `site-facts.json`, its writer, and its build check

Name: command-facts
Tier: ask
Files: `src/lib/vite/**`, `scripts/checks/check-symbols-allowlist.mjs`, `scripts/checks/dead-code-baseline.json`, `scripts/theme/**`, `scripts/catalog/**`, `examples/showcase/src/content/.cairn/site-facts.json`, `examples/showcase/scaffold-exceptions.json`, `skills/**`, `docs/admin/site-record.md`, `.claude/skills/cairn-writing-docs/evals/site-cases/**`, `.claude/skills/cairn-build/references/admin-smoke-test.md`, `src/tests/**`
Parent: command-frame
Launch: Sonnet at medium

Minutes: 90, time clause 180. Risk class `runner`. Item 3. Every hit of research section 1's table goes: the
writer, the plugin's facts check, the summary clause, the three committed files and their exception entry, the
14 facts tests, and each step that commits the file. The manifest verify and the record check stay.

```text
Load `cairn-pass`. Build task command-facts of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 3 | research section 1's restated search | 25, re-measured after `made-site-delete` | 0 |
| 2 | Build | `npm --prefix examples/showcase run build`; from `examples/showcase`, `npx cairn-manifest \| grep -c site-facts` | exit 0; 1 | exit 0; 0 |
| 3 | Tools | `npm run test:theme && npm run test:catalog`; the showcase equality test of `made-site-equal` | exit 0; pass | exit 0; pass |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Make `cairn-manifest` the `manifest` command

Name: command-manifest
Tier: ask
Files: `src/lib/cli/**`, `src/lib/vite/**`, `src/lib/diagnostics/conditions.ts`, `src/lib/scaffold/**`, `package.json`, `package-lock.json`, `examples/showcase/package-lock.json`, `knip.jsonc`, `scripts/checks/errors.json`, `scripts/theme/**`, `examples/showcase/package.json`, `examples/showcase/scripts/**`, `packages/cairn-cms-dev/src/media-seed/assemble.ts`, `skills/**`, `docs/admin/**`, `docs/architecture.md`, `.claude/skills/cairn-writing-docs/evals/setups/**`, `.claude/skills/cairn-writing-docs/evals/site-cases/**`, `src/tests/**`
Parent: command-facts
Launch: Sonnet at medium

Minutes: 80, time clause 160. Risk class `ordinary`; Ask for `errors.json` and `.claude/**`. `commands/manifest.ts`
over `writeManifest`; `vite/bin.ts`, the parser in `assemble.ts`, its `errors.json` row and `console` row, the
`bin` key, and its `chmod` go; the two `vite/internal.ts` rows' reasons name `cairn manifest`. Every runner of
research section 3 calls `cairn manifest`, and `vite-bin.test.ts`'s
claims port (research section 16).

```text
Load `cairn-pass`. Build task command-manifest of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Retired | the Retired row for `cairn-manifest` `vite`; `npm run test:theme && npm run test:catalog` | 73, fewer after `made-site-delete`; exit 0 | 0; exit 0 |
| 2 | Command | from `examples/showcase`, `node ../../dist/cli/bin.js manifest; echo $?`; the help rule for `manifest.txt`; titles 'writes nothing on --help', 'exits 2 with the help on stderr for an unknown option', 'exits 1 naming the missing Vite config' (revert proof) | no command | a line opening `index.json:` with no `site-facts`, then `0`; equal; 1 each |
| 3 | Rows | `grep -c '"until": "command"' scripts/checks/errors.json`; `npm run check:errors` | 12; exit 0 | 11; exit 0 |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Make `cairn-audit` the `audit` command

Name: command-audit
Tier: ask
Files: `src/lib/cli/**`, `src/lib/audit/**`, `src/lib/admin/**`, `src/lib/admin-toolkit/ListToolbar.svelte`, `src/lib/public/cairn-public.css`, `src/lib/diagnostics/conditions.ts`, `src/types/culori.d.ts`, `src/lib/scaffold/**`, `package.json`, `package-lock.json`, `examples/showcase/package-lock.json`, `knip.jsonc`, `scripts/checks/**`, `scripts/build/admin-css.input.css`, `examples/showcase/package.json`, `claude/**`, `skills/**`, `docs/admin/**`, `docs/architecture.md`, `.claude/skills/cairn-writing-docs/evals/site-cases/**`, `src/tests/**`
Parent: command-manifest
Launch: Sonnet at medium

Minutes: 90, time clause 180. Risk class `runner`. `commands/audit.ts` over `runStatic`; `audit/bin.ts`, the
parser in `config.ts`, five `errors.json` rows, its `console` row, the `bin` key, and its `chmod` go.
`check-audit-pack.mjs` spawns the new bin, and comments that name the tool say `cairn audit`. The directive
`cairn-audit-disable-next-line` and the file `cairn-audit.config.json` keep their names.

```text
Load `cairn-pass`. Build task command-audit of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Retired | the Retired row for `cairn-audit` `audit`; `npm run test:theme && npm run test:catalog` | 113; exit 0 | 0; exit 0 |
| 2 | Command | `node scripts/checks/check-audit-pack.mjs`; `npm --prefix examples/showcase run check:cairn`; the help rule for `audit.txt`; the ported titles of research section 16 (revert proof) | exit 0; exit 0; no file; 0 | exit 0; exit 0; equal; 1 each |
| 3 | Rows | `grep -c '"until": "command"' scripts/checks/errors.json`; `npm run check:errors` | 11, after `command-manifest`; exit 0 | 6; exit 0 |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Make `cairn-guidance` the `guidance` command, and leave one bin

Name: command-guidance
Tier: ask
Files: `src/lib/cli/**`, `src/lib/guidance/**`, `src/lib/scaffold/**`, `examples/showcase/.github/workflows/check.yml`, `package.json`, `package-lock.json`, `examples/showcase/package-lock.json`, `knip.jsonc`, `scripts/checks/**`, `scripts/build/build-guidance-hashes.mjs`, `claude/**`, `skills/**`, `docs/architecture.md`, `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs`, `src/tests/**`
Parent: command-audit
Launch: Sonnet at medium

Minutes: 90, time clause 180. Risk class `runner`; Ask also for `claude/CLAUDE.md`. Item 1. `commands/guidance.ts`
over `installGuidance` and `runGuidanceCheck`; `guidance/bin.ts` goes, its file read moves with its row prefixed
`cairn: `, and four parser rows go. The generated `check.yml`, the showcase's copy, and `claude/snippets/check.yml`
run `npx --no-install cairn guidance check`.

```text
Load `cairn-pass`. Build task command-guidance of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 1 | `node -e "console.log(Object.keys(require('./package.json').bin).join(' '))"`; `grep -oE 'chmod \+x [^&]*' package.json`; `npm ci --prefix examples/showcase && ls examples/showcase/node_modules/.bin \| grep -c '^cairn'` | `cairn-guidance cairn`, after `command-audit`; -; 3, after `command-audit` | `cairn`; `chmod +x dist/cli/bin.js` and the dev package's bin; 2 (`cairn`, `cairn-media-seed`) |
| 2 | Retired | the Retired row for `cairn-guidance` `guidance`; `npm run test:theme && npm run test:catalog` | 47, fewer after `made-site-delete`; exit 0 | 0; exit 0 |
| 3 | Command | the help rule for `guidance.txt`; the ported titles of research section 16 (revert proof); the showcase equality test of `made-site-equal`; `packaging-guidance.test.ts` | no file; 0; pass; pass | equal; 1 each; pass; pass |
| 4 | Rows | `grep -c '"until": "command"' scripts/checks/errors.json`; `npm run check:errors` | 6, after `command-audit`; exit 0 | 2; exit 0 |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Run `cairn doctor`, its verdict, and its two reports

Name: command-doctor
Tier: ask
Files: `src/lib/cli/**`, `src/lib/vite/**`, `schema/cairn-doctor.schema.json`, `scripts/checks/errors.json`, `docs/decisions/0014-cairn-doctor-reads-a-site-through-the-config-it-builds-with.md`, `src/tests/**`
Parent: command-guidance
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`; Ask for `errors.json`. #550, by record 0014.
`commands/doctor.ts`, the check runner and its verdict, the text and JSON reports, and the site loader in
`src/lib/vite`, which also returns Kit's options by mechanism 1, pinned here. The loader's two failures become the doctor's
`unknown`, and their `errors.json` rows go. No check ships yet; the tests run fixture checks.

```text
Load `cairn-pass`. Build task command-doctor of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Report | from `examples/showcase`, `node ../../dist/cli/bin.js doctor --json > <dir>/d.json; echo $?`, then `d.json` validated with Ajv against `schema/cairn-doctor.schema.json` | no command | `3`; valid, verdict `UNKNOWN`, an empty `checks` array |
| 2 | Verdict | titles 'reads trustedOrigins from the installed Kit's setup plugin', 'returns no Kit options when the plugin has no api.options', 'ranks CRITICAL over UNKNOWN over WARNING over OK', 'writes a skip with its reason', 'exits 3 with an empty checks array in a folder that isn't a cairn site', 'reports unknown with the load error for a check that needs a Vite config that won't load', 'evaluates the adapter's media binding through the site's Vite' (revert proof) | 0 | 1 each |
| 3 | #550 | title 'refuses a failing check with no fix' (revert proof) | 0 | 1 |
| 4 | Rows | `grep -c '"until": "command"' scripts/checks/errors.json`; `npm run check:errors`; the help rule for `doctor.txt` | 2, after `command-guidance`; exit 0; no file | 0; exit 0; equal |
| 5 | Record | `ls docs/decisions/0014-*.md \| wc -l` | 0 | 1 |
| 6 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Check the site record against `wrangler.jsonc`

Name: command-site-record
Tier: show
Files: `src/lib/cli/doctor/**`, `src/lib/diagnostics/conditions.ts`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: command-doctor
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Item 4. `config.site-record` validates the record and
compares `wrangler.jsonc` with `wranglerConfig`'s output for it, called with placeholder resources: binding names
and kinds, `AUTH_DB`'s `migrations_dir`, and an address that is local or equals `deploy.publicOrigin`. It raises
the new condition `config.site-record-invalid` (research section 6). It compares only a record that validates,
and `deploy` is required (`schema/cairn-site-1.schema.json`), so `wranglerConfig` never meets a record without
it. The JSONC reader lands here.

```text
Load `cairn-pass`. Build task command-site-record of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Item 4, pass | command-doctor row 1 | `3`, after `command-doctor` | `0`; valid, verdict `OK`, `config.site-record` `pass` |
| 2 | Item 4, fail | the same in a copy of `examples/showcase` (its `node_modules` linked) with `EMAIL` removed from `wrangler.jsonc` | `3` | `2`; valid, `config.site-record` `fail`, `condition` `config.site-record-invalid`, a `fix.summary` |
| 3 | Edges | titles 'passes a local PUBLIC_ORIGIN', 'fails an address that differs from deploy.publicOrigin', 'passes a binding the record does not fix', 'fails a migrations_dir outside the package', 'fails a record that breaks its schema', 'fails a record with no deploy block without calling wranglerConfig' (revert proof) | 0 | 1 each |
| 4 | Condition | `npm run check:readiness` | exit 0 | exit 0 |
| 5 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Read SvelteKit's origin check and the referrer policy

Name: command-csrf
Tier: show
Files: `src/lib/cli/doctor/**`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: command-site-record
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. `config.csrf-trusted-origins` reads Kit's resolved `csrf.trustedOrigins`; `config.no-referrer-blanket` reads `src/hooks.server.ts` with comments
and strings masked, and `static/_headers`.

```text
Load `cairn-pass`. Build task command-csrf of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Kit | titles 'reports unknown with a reason when the loader returns no Kit options', 'fails on a * entry', 'fails on a null entry' (revert proof) | 0 | 1 each |
| 2 | Referrer | titles 'fails on an unscoped no-referrer header in the hook', 'fails on a /* block in static/_headers', 'passes the one-line hook shell' (revert proof) | 0 | 1 each |
| 3 | Showcase | command-doctor row 1, its checks read with `node -p` | `config.site-record` alone, after `command-site-record` | both new ids `pass`, exit `0` |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Check the media binding, the logs, the site config, and the installed peers

Name: command-config-checks
Tier: show
Files: `src/lib/cli/doctor/**`, `src/tests/**`
Exempt: `src/tests/fixtures/**`
Parent: command-csrf
Launch: Sonnet at medium

Minutes: 80, time clause 160. Risk class `ordinary`. `config.media-bucket` reads the evaluated
`cairn.media.bucketBinding`; `config.observability` reads `wrangler.jsonc`; `config.site-config` runs
`parseSiteConfig` on `src/site/site.config.yaml`; `config.dependency-floors` reads each installed peer against the
engine's caret ranges (research section 17).

```text
Load `cairn-pass`. Build task command-config-checks of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Checks | titles 'fails when the adapter's media binding is not in r2_buckets', 'fails when observability is off', 'fails on an invalid site.config.yaml', 'fails a peer below its floor', 'fails a peer outside its major', 'skips a range that is not a caret', 'reports unknown with no node_modules' (revert proof) | 0 | 1 each |
| 2 | Showcase | command-doctor row 1, its checks read with `node -p` | three ids | seven ids, each `pass`; exit `0` |
| 3 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Derive the check ids from the doctor, and run it in a site's CI

Name: command-ids
Tier: ask
Files: `scripts/checks/**`, `src/lib/cli/doctor/**`, `src/lib/scaffold/**`, `examples/showcase/.github/workflows/check.yml`, `claude/snippets/check.yml`, `docs/internal/engine-rulings.md`, `src/tests/**`
Parent: command-config-checks
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `runner`. `tool-check-ids.mjs` imports the doctor's ordered ids from
`dist`, `check:symbols` gains `build: true`, and the six ids research section 6 retires join
`RETIRED_TOOL_CHECK_IDS`. #304: the three `check.yml` copies run `npx --no-install cairn doctor` after
`check:cairn`. The four rulings land.

```text
Load `cairn-pass`. Build task command-ids of docs/internal/plans/2026-12-15-command-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Derived | `npm run package && node -e "import('./scripts/checks/tool-check-ids.mjs').then(m=>console.log(m.TOOL_CHECK_IDS.length, m.RETIRED_TOOL_CHECK_IDS.length))"`; title 'check:symbols fails on a page citing an id no check raises' (revert proof); `npm run check:docs-gate` | `13 10`; 0; exit 0 | `7 16`; 1; exit 0 |
| 2 | #304 | `grep -c "cairn doctor" examples/showcase/.github/workflows/check.yml claude/snippets/check.yml`; the showcase equality test; `packaging-guidance.test.ts` | 0 each; pass; pass | 1 each; pass; pass |
| 3 | Rulings | `grep -cE '^## doctor-(drop\|fold)-' docs/internal/engine-rulings.md`; `npm run check:rulings-format` | 3; exit 0 | 7; exit 0 |
| 4 | Guards, Files, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

## Launch

The round launches when your session, from a main checkout level with `origin/main`, runs the 14 rows of research
section 15 and every row prints its "At launch" value:

- Rows 1 to 3: round `made-site` has closed, its misses are traced, and records 0011 and 0012 exist. Today they
  print 0; 1 and 0; and 0.
- Rows 4 to 7: the `./scaffold` entry imports from the built package, and the pieces this round reads exist.
- Rows 8 to 14: every search, count, and "after" figure, re-measured.

Any difference holds the launch until you approve an amendment, which screens the tiers again and rewrites the
`Stops:` line. It then reads usage, arms the loop, and passes a ceiling of 95 percent:

```text
/loop 15m Run one chain tick for docs/internal/plans/2026-12-15-command-spec.md, by building-from-specs "Chains".
```

`command-frame` launches at the first tick.

## Backlog edits and the closeout

After the last merge your session opens one closeout pull request. It writes:

1. Each pull request's `## Changelog` under `## Unreleased`.
2. A `MIGRATION-NOTES.md` note for each `Consumers must:` line: the three bins, `site-facts.json`, and the
   generated `check.yml`.
3. Each `## Findings outside the task` to `BACKLOG.md`.
4. The `.claude/**` prose lines that name a retired bin (research section 3).
5. The backlog verdicts of research section 12: archive #550, #304 (done), and #274 (a duplicate of #549); reword
   #302, #560, #710, #720, #531, #356, #405, #408, #423, and #599; move #549 to `release`, and #389, #393, #437,
   #461 to #464, #402, #468 to #470, and #473 to `theme rounds`; place #630 on touch `eslint.config.js`.

A full backlog sweep is due (`check-backlog --due` prints 11 items); it runs in a separate session.

## Calls Claude made

- Eleven tasks in one serial chain, with `command-boundary` beside it; the frame proves a packed `cairn` first.
- Commands load through a literal table of `import()` calls, which the layer check, knip, and the reach test
  follow; a computed specifier would read as dead code.
- `site-facts.json` goes before the doctor, since its only reader left with the Go tool.
- One task per retired bin, each with the `Consumers must:` line for that bin.
- `config.bindings`, `config.public-origin`, and `config.migrations` fold into `config.site-record`, which raises
  one new condition. A local `PUBLIC_ORIGIN` passes. It calls `wranglerConfig` with placeholder resources and
  compares names and kinds, so `scaffold` gains no export.
- A folder with neither `cairn-site.json` nor a `package.json` naming the engine isn't a cairn site: no check
  runs, and the verdict is `UNKNOWN`. In a site whose Vite config won't load, the checks that read files alone
  still run, and the rest report `unknown` with the load error as the reason.
- `admin.mount-shape` and `auth.role-wiring` drop: `made-site` made the files they read into shells.
- The floors check reads installed packages, not lockfiles.
- `wrangler.jsonc` is read by a small JSONC reader, adding no dependency.
- A usage error exits 2, or 3 under `doctor`, whose schema gives 2 to CRITICAL.
- The doctor's help names no check id, so it holds still while checks arrive.
- `check.yml` calls `npx --no-install cairn`, so `npx` never fetches another package named `cairn`.
- The `.claude` eval cases and the smoke reference that name `site-facts.json` change in `command-facts`.

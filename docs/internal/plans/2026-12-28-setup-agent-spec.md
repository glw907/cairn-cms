# Approve round `setup-agent`: an agent can set up a cairn site for its owner

Initiative: cairn-setup
Status: done 2027-01-02, approved 2026-12-28 (Geoff: "yes", to the spec with the 30-day token that can create other tokens)
Merge rule: deviation
Next: docs/internal/plans/2026-12-30-site-features-spec.md

After this round, an owner can ask an agent for a cairn site. The agent asks a few questions and shows a plan, then builds the site while the owner approves pages in a browser. Today no agent can do it: setup needs a person at a terminal, and the guide for agents describes a tool that was deleted. The round is done when two agents, one with cairn's plugin and one without, each get a live site and a signed-in owner from the docs alone, and cleanup leaves nothing on the test accounts.

It is 26 tasks and 1,990 planned minutes, and it starts after `setup-live` closes. **24 tasks merge without you. Two wait, and you take both in one sitting:**

- **`gate-sweep`** changes the name patterns that decide what the cleanup script deletes from your Cloudflare and GitHub test accounts. A wrong pattern could delete a real site.
- **`publish-launcher`** changes the workflow that publishes to npm. In the same sitting only you can do these three things:
  - On npm, let that workflow publish `create-cairn-site`. The permission lapses unless a publish follows within two days, so the sitting comes last, just before the first one.
  - On Cloudflare, create a new token for the clean room, where the test agents run. The old one ended on 2026-12-09.
  - On `pavilion`, let the session install the clean room's user, which is missing. It may ask for your password.

You are needed once more only if no two agents have passed after fifteen runs. Then `prove-3` stays a draft, and you decide whether to spend more.

Approving this spec approves the tasks, two records, two rulings, the backlog verdicts, and the calls at the end. The evidence is in `2026-12-28-setup-agent-research.md` ("research"), measured at `4343a3a3a`.

## The question Geoff answered

1. **May the clean room hold a Cloudflare token that can create other tokens, for 30 days?** Setup now makes each site a deploy token, so it refuses a token without that right, and no agent run can finish without one. Your account's rule is that no standing token can manage tokens. An agent under test will hold this one. It reaches every Worker, database, and bucket in the account, as you accepted on 2026-11-09, and it could now also make a token that outlives it. The cleanup lists the account's tokens after each round and fails on one it can't name. Answered: yes, ending by itself after 30 days. Passed over: a separate Cloudflare account for tests, which is safer but needs its own domain and paid plan and a changed harness.

## Intent

"I'd like to organize the next round of cairn work, progressing towards the beta release." You chose that agents prove setup before you run it: "you should test and polish the agent-driven mode first, and I'll follow with the human testing."

**Goals.** An agent sets up a site with no terminal. `npm create cairn-site` works in an empty folder. The docs describe the tool that exists. Setup prints only links that open. A delete or rename never overwrites a change made at the same moment. `cairn health` and `cairn logs` are gone, since you chose not to build them.

**Not in this round.** The release round takes error messages, the other docs, the screen-reader check, moving npm's `latest`, any version bump, and 907.life. Pages on cairn.pub, macOS and Windows, and catching a change made since an editor opened a page are also out.

**It has failed if** an agent needs help the docs don't give, an owner sees something created that the plan didn't show, or a test leaves something behind.

## Approaches

1. **One command whose flags carry every answer, and it starts at once.** The plainest, and what most `npm create` tools do. The owner sees nothing before it is made.
2. **A plan first, then a second command that runs it.** The agent shows the owner the plan and gets a yes. Terraform works this way and recommends it for automation. **Picked.**
3. **An agent that types into the screens for people.** No new command, but every change to a screen's wording breaks it.

## How a run goes

1. The agent asks the owner for the site's name, kind, theme, address, email, and AI choice, and makes an empty folder.
2. `npm create cairn-site -- --plan` with those answers signs the owner in to Cloudflare, checks that the names are free, and writes `.cairn/plan.json`. Nothing is created.
3. The agent shows the owner the plan's summary, in the same words a person sees on setup's Review screen.
4. `npm create cairn-site -- --apply .cairn/plan.json` builds the site and prints one line of JSON for each step. It asks no question.
5. Setup opens GitHub's three pages in the owner's browser: make the repository, create the app, install it. Each wait is a line with the exact sentence for the agent to say, the link, and when it ends.
6. The site is live, and setup opens its admin in the owner's browser, signed in. The agent never sees that link.

If the run stops, the same command continues it. Research 3 to 8 holds each flag, file, event, and sentence.

## When it goes wrong

| What | What happens |
| --- | --- |
| An answer is missing | One error names every missing flag. Exit 2 |
| The owner doesn't approve | Cloudflare's code lasts about five minutes and is renewed twice. Each GitHub page waits 15 minutes. Then exit 1, and the same command continues |
| The agent's own time limit cuts setup off | The same command continues. The guide says to run it in the background |
| The plan was edited, or is for another folder or version | Refused before anything is contacted |
| npm's permission lapses | You repeat that one step |
| An agent run hangs | It is cut off after 60 minutes, or at its cutoff of up to 20 dollars at API prices, a unit the tool uses to stop one run and not a bill |
| A docs fix voids a passing run | Both runs repeat, inside the same fifteen |
| A run leaves something behind | Cleanup runs in each proving task, and the task isn't done until it lists nothing |

**The proving loop** is five tasks that alternate: prove, fix, prove, fix, prove. A round has at most five agent runs, so fifteen in all, and the script refuses more. Every docs and plugin edit planned here merges before the first run. A pass counts only as a pair, one run with the plugin and one without, on the same snapshot and the same docs. Once a pair exists, the tasks left in the loop add one line each and end.

**Spend.** The tasks should take about 62 percent of one week's limit, at the rate `setup-live` measured. What an agent run adds has never been measured, so each round records it. The chain launches nothing at 85 percent.

**Until the release round.** npm's `latest` still names an old launcher, so someone who follows the new docs before the beta gets the wrong tool. The test runs ask for the `gate` tag instead.

## What this rests on

| Assumption | Where it was read | Caught by |
| --- | --- | --- |
| Setup's answers, run file, names, sign-in, local page, and event type are as described | Merged code | Launch check 3 |
| Setup's flow, its twelve steps, and the `cairn new` command | `setup-live`'s spec only | Launch check 4 |
| `cairn new` is listed in help, and `setup-live`'s docs and path map have landed | Its spec only | Launch checks 5 to 7 |
| The agent sees no terminal, so setup must never prompt | clig.dev, community practice | The tests of `cli-dry-run` |
| npm lets an explicit tag move to a lower version number | Reasoned, never tested | `snapshot`, row 1 |
| The agent runs use a supplied Cloudflare token | The harness's code | Known gap: no run proves an agent's owner signing in to Cloudflare. Tests with stand-ins cover it, and your own testing will |

## Records

`agent-records` writes both as `Accepted`, from research 16: an agent sets up a site by a plan it applies, and the launcher installs the engine at its own version. It also amends the `beta-terms` ruling, so the scoped name stays and `latest` moves with `next`, and adds a ruling that neither `cairn health` nor `cairn logs` is built.

## Every task

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request. `$T` is a new folder under `$HOME/.cache/cairn-tmp`, removed at the end.
- Set the worktree up with the whole setup line in `cairn-build`, which also names the gate and the reviewers.
- Research is the design. Read your parents' merged code for exact signatures. Where the code and this spec differ, keep the claim, follow the code, and say so in the body.
- A "Today" of "read on the base" means the task records the number before its first edit. File lists are searched again on the base.
- A row that names titles holds when `grep -c` of each title prints 1 and `npx vitest run <file>` exits 0.
- Only `snapshot`, the proving tasks, and `close`'s cleanup check reach a provider. Every other test uses `setup-live`'s stand-ins, through the `endpoints` argument.
- "Never use the `glw907` account for tests, never touch the Cloudflare Workers and Pages GitHub App installation on `glw907-test`, and never defeat a bot or Turnstile challenge."
- "No secret in a file, a log, a plan file, or an event."
- A task changes `scripts/gate/**`, `scripts/checks/**`, or `.github/**` only where its `Files:` line names it, and never the clean room's own settings.
- No task writes `BACKLOG.md` or `docs/STATUS.md`. A gap left for later is a `File:` line in the body. Only `close` writes `CHANGELOG.md` and `MIGRATION-NOTES.md`, from each body's `## Changelog` line.
- Words a person reads go through `writing-voice`. Docs follow `cairn-writing-docs`.
- Run gates bare: no `timeout` in front, and no pipe to `tail` or `head`.

Rows every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Guards**: the three commands of research 22 each print 0, or the body explains each removed title as that section allows.
- **Revert proof**: each title so marked fails with its subject reverted, one quoted run for each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors` exits 0.
- **Copies**: `npm run package`, then `TMPDIR=$HOME/.cache/cairn-tmp npm run test:site-copies`, exits 0.
- **Surface**: `npm run check:surface` exits 0.
- **Credential**: the body quotes the accept of `standards:web-auth-security-reviewer`. A `fix` task needs it only when it changes an `auth-data` path.
- **Pages**: the body shows `git grep -n` over `docs/admin docs/editors skills` for each command, flag, and file it adds, and names the task that updates each hit.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

### Write down the decisions

Name: agent-records
Files: `docs/decisions/**`, `docs/internal/engine-rulings.md`
Parent: none
Launch: Sonnet at medium

Minutes: 30, time clause 60. Risk class `ordinary`. Research 16. The two records and the two rulings below, before the code that rests on them. The text is in research 16.

```text
Load `cairn-pass`. Build task agent-records of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Records | `ls docs/decisions \| grep -cE -- '-(an-agent-sets-up-a-site-by-a-plan\|the-launcher-installs-the-engine)'`; each file equals research 16 | 0 | 2, and the body says they are equal |
| 2 | Package name | `grep -c 'unscoped name' docs/internal/engine-rulings.md`; `grep -c 'moves with .next. when a beta passes' docs/internal/engine-rulings.md` | 1; 0 | 0; 1 |
| 3 | No health or logs | `grep -c '^## cli-health-logs-declined' docs/internal/engine-rulings.md`; `grep -c 'or a later .cairn health' docs/internal/engine-rulings.md` | 0; 1 | 1; 0 |
| 4 | Format | `npm run check:rulings-format` | not run | exits 0 |
| 5 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 60 minutes.
```

### A delete or rename stops when the site changed underneath it

Name: stale-writes
Files: `src/lib/sveltekit/content-routes-entry-destructive.ts`, `src/lib/github/repo.ts`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `auth-data`. Research 9. Today an editor's delete or rename can overwrite a change someone else published a moment before. After this it stops and says to reload. It catches a change made during that one request, never one made since the page loaded. The task also stops a refusal from naming drafts the editor isn't allowed to see (#896). Write the tests first and show them failing. Check every other write to `main` for the same gap, and file what you find.

```text
Load `cairn-pass`. Build task stale-writes of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Delete | in `src/tests/unit/content-routes-delete.test.ts`, titles 'keeps a commit that lands after the first read, and refuses the delete (Revert proof)', 'refuses a delete when the default branch has no head' | 0; 0 | 1 each, and the file passes |
| 2 | Rename | in `src/tests/unit/content-routes-rename.test.ts`, titles 'keeps a commit that lands after the first read, and refuses the rename (Revert proof)', 'refuses a rename when the default branch has no head' | 0; 0 | 1 each, and the file passes |
| 3 | Drafts | in `src/tests/unit/content-routes-rename.test.ts`, titles 'counts the drafts an editor cannot open and names none of them (Revert proof)' | 0 | 1, and the file passes |
| 4 | Head sent | `grep -c 'branchHead(' src/lib/sveltekit/content-routes-entry-destructive.ts` | 1 | 3 or more, and the body shows each read of `main` in both actions taking that commit id |
| 5 | Other writes | the body lists each `backend.commit(` under `src/lib/sveltekit` with the head it sends, or a `File:` line | 16 calls, 2 with none | every call listed |
| 6 | Credential, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Remove what is left of the health, logs, and auth commands

Name: docs-commands-gone
Files: `schema/cairn-{health,health-summary,logs,auth-check}.schema.json`, `docs/admin/**`, `skills/**`, `guidance-hashes.json`, `.claude/skills/cairn-writing-docs/references/docs-register.md`, `scripts/checks/check-symbols-allowlist.mjs`, `src/tests/**`
Parent: agent-records
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`. Research 10. The docs still teach `cairn health`, `cairn logs`, and `cairn auth`, which no longer exist. Delete the four schemas and the page `docs/admin/tripwire.md`, and send readers to `npx cf observability tail --worker <worker>`, `npx cairn doctor`, and the site's `/healthz`. Search again on your base, and account for each hit. The dev backend's own "tripwire" stays, as does `old-records.ts`. The allowlist under `scripts/checks/**` only loses names no code reads.

```text
Load `cairn-pass`. Build task docs-commands-gone of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Schemas | `ls schema \| grep -cE 'cairn-(health\|health-summary\|logs\|auth-check)\.schema'` | 4 | 0 |
| 2 | Page | `ls docs/admin/tripwire.md`; `git grep -lE 'tripwire\.md' -- docs/admin skills plugins README.md \| wc -l` | exists; 1 | no such file; 0 |
| 3 | Mentions | `git grep -nE 'cairn (health\|logs\|auth)\b' -- docs/admin docs/editors skills plugins README.md claude .claude/skills` | hits in 6 files | only `is-it-working.md`'s verb "cairn logs" |
| 4 | Read tokens | `git grep -lE 'CAIRN_(CF_READ_TOKEN\|GH_READ_TOKEN\|CF_ACCOUNT_ID)' -- docs/admin scripts \| wc -l` | 3 | 0; `src/lib/cli/site/child.ts` keeps its list, which hides such values from other programs |
| 5 | Replacement | `git grep -l 'observability tail' -- docs/admin skills \| wc -l` | 2 | 3 or more |
| 6 | Docs | `npm run check:docs`, `npm run check:symbols`, `npm run check:package` | not run | exit 0 |
| 7 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Correct what the report page says `cairn doctor` checks

Name: docs-doctor
Files: `docs/admin/is-it-working.md`, `src/tests/**`
Parent: docs-commands-gone
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Research 13. The page credits the doctor with checks it no longer runs (#805). It must list the six it does run, by the titles they print.

```text
Load `cairn-pass`. Build task docs-doctor of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Table | the body shows each doctor row of "Find a check by its title" beside its title in `src/lib/diagnostics/conditions.ts` | rows for dropped checks | each row has one of the six checks of `src/lib/cli/doctor/checks.ts`, and no other |
| 2 | Dropped | `grep -cE 'role-wiring\|Custom /admin mount' docs/admin/is-it-working.md` | 2 | 0 |
| 3 | Anchors | `npm run check:readiness`; `npm run check:docs` | not run | exit 0 |
| 4 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Flags carry the answers, and a dry run prints the plan

Name: cli-dry-run
Files: `src/lib/cli/**`, `schema/**`, `knip.jsonc`, `src/tests/**`
Exempt: `src/tests/**`
Parent: agent-records
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `auth-data`. Research 3, 4, 5, and 19. `cairn new --dry-run` with the answers as flags prints the whole plan as JSON and contacts nothing. A missing answer is one error that names every missing flag, never a question. This task writes the plan schema and the new event schema, which the next two tasks use.

```text
Load `cairn-pass`. Build task cli-dry-run of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Dry run | in `src/tests/unit/cli-new-dry-run.test.ts`, titles 'a dry run prints a plan that matches its schema, marked unchecked', 'a dry run opens no connection, looks up no name, and starts no program (Revert proof)', 'a plan names what deriveNames gives and lists the twelve steps in order' | no file | 1 each, and the file passes |
| 2 | Answers | in `src/tests/unit/cli-new-answers.test.ts`, titles 'one error names every missing answer and lists the choices of a fixed one (Revert proof)', 'an answer the screens refuse is refused with the same words', 'a theme option left out is the theme's first value', 'the three modes refuse each other, and --apply refuses an answer', 'an answer without a mode is refused' | no file | 1 each, and the file passes |
| 3 | Schemas | `ls schema/cairn-setup-plan.schema.json`; `grep -c '"planned"' schema/cairn-setup-event.schema.json`; `grep -cE 'approve-install-all\|reconsent-cloudflare\|suffixReason\|--resume' schema/cairn-setup-event.schema.json` | no file; 0; 3 | exists; 1 or more; 0 |
| 4 | By hand | `npm run package`, then in a new folder in `$T` the built `cairn new --dry-run` with every answer, piped to `node -e "JSON.parse(require('fs').readFileSync(0))"`; then with none; `echo $?` | `unknown command`, 2 | exits 0; exits 2 and names seven flags |
| 5 | Person | `npx vitest run src/tests/unit/cli-new.test.ts src/tests/unit/cli-frame.test.ts` | `setup-live` writes the first | exits 0; only 'takes no option and no positional' and the no-terminal title may change, each named in the body |
| 6 | Credential, Pages, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### `--plan` checks the answers and writes the plan file

Name: cli-plan
Files: `src/lib/cli/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: cli-dry-run
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `auth-data`. Research 4, 5, and 7. `--plan` signs the owner in to Cloudflare, checks the domain, the address, and the names, writes `.cairn/plan.json`, and creates nothing. Its last line is `planned`, so an agent can't take it for a finished site (#469).

```text
Load `cairn-pass`. Build task cli-plan of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Plan | in `src/tests/unit/cli-setup-plan.test.ts`, titles 'a plan reads and creates nothing on either provider (Revert proof)', 'the last event of a plan is planned, and no summary appears (Revert proof)', 'every line a plan prints matches the event schema', 'the Cloudflare wait carries the link, the code, and the time it ends', 'a supplied token opens no page and appears in no event and no file (Revert proof)', 'an account must be named when the sign-in sees two', 'a taken name or a domain the account lacks stops the plan and writes no file', 'a plan refuses a folder whose run has started' | no file | 1 each, and the file passes |
| 2 | One rule for a check | the body names, for each check the plan makes, the function the screens call | none | no check written twice |
| 3 | Credential, Pages, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### `--apply` runs the plan and continues a stopped run

Name: cli-apply
Files: `src/lib/cli/**`, `src/tests/**`
Exempt: `src/tests/**`
Parent: cli-plan
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`. Research 4, 5, 6, and 7. `--apply .cairn/plan.json` runs the same twelve steps as the screens, asks nothing, and prints an event for each step and each wait. The same command continues a run that stopped. The owner's first sign-in link opens in their browser and never reaches the agent.

```text
Load `cairn-pass`. Build task cli-apply of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Apply | in `src/tests/unit/cli-setup-apply.test.ts`, titles 'an applied plan runs the step table the plan lists, in order, and ends in summary', 'a run stopped at each of the twelve steps continues with the same command and creates nothing twice (Revert proof)', 'a plan that is unchecked, edited, from another folder, or from another engine is refused before any request (Revert proof)', 'answers that differ from the started run are refused, and the message names one', 'each wait names its page, its sentence, its link, and its end', 'a wait nobody answers ends in approval-timed-out and exit 1', 'no secret a provider returned appears in an event, on stderr, or in the plan (Revert proof)', 'the first sign-in link is opened and never printed (Revert proof)', 'every line matches the event schema' | no file | 1 each, and the file passes |
| 2 | One table | `git grep -nE 'runSteps\(' -- src/lib/cli` | 0 today; `setup-live` adds it | the screens and `--apply` call one function with one step table |
| 3 | Exit codes | `git grep -nE 'exitCode' -- src/lib/cli/commands/new.ts` | read on the base | the body shows 0, 1, 2, and 130, each with its test |
| 4 | Credential, Pages, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Setup and the doctor print only links that open

Name: cli-links
Files: `src/lib/cli/**`, `src/lib/diagnostics/conditions.ts`, `docs/admin/is-it-working.md`, `src/tests/**`
Parent: docs-doctor
Hold: cli-apply
Launch: Opus at medium

Minutes: 45, time clause 90. Risk class `ordinary`. Research 12. Every doctor failure prints a cairn.pub page that doesn't exist. Point it at the page on GitHub, and remove the theme link. Fix two condition titles on the way (#779).

```text
Load `cairn-pass`. Build task cli-links of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Dead links | `git grep -nE 'cairn\.pub/(themes\|docs\|start\|deploys)' -- src/lib \| wc -l` | 2 | 0 |
| 2 | Kept true | in `src/tests/unit/printed-links.test.ts`, titles 'every cairn.pub link the command prints is on the list of pages that exist (Revert proof)' | no file | 1, and it passes |
| 3 | They open | `curl -s -o "$T/<n>" -w '%{http_code}' <link>`, once for each `https://` link a person can see | `/themes` and `/docs/admin/` 404 | 200 or a redirect to a sign-in, each in the body |
| 4 | Titles | `grep -c 'Site-wide Referrer-Policy: no-referrer' src/lib/diagnostics/conditions.ts`; `npm run check:readiness` | 1; not run | 0; exits 0 |
| 5 | Checks, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 90 minutes.
```

### `npm create cairn-site` starts setup

Name: launcher
Files: `packages/create-cairn-site/**`, `package-lock.json`, `knip.jsonc`, `scripts/checks/**`, `src/tests/**`
Exempt: `package-lock.json`, `src/tests/**`
Parent: agent-records
Hold: cli-dry-run, docs-commands-gone
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Research 8. In an empty folder, `npx cairn new` downloads another person's package. The launcher is a small package we own that installs the engine at its own version and runs `cairn new` with whatever flags it got. A change under `scripts/checks/**` may only add this package to a check that covers the other two.

```text
Load `cairn-pass`. Build task launcher of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Launcher | in `src/tests/unit/create-cairn-site.test.ts`, titles 'it installs the engine at its own version and names no npm tag (Revert proof)', 'it uses the engine the folder already has', 'it passes every argument through and returns the engine's exit code', 'an argument with a space or a shell character reaches the engine unchanged (Revert proof)', 'npm's output goes to stderr' | no file | 1 each, and the file passes |
| 2 | Small | `wc -l < packages/create-cairn-site/index.js`; `node -e "console.log(Object.keys(require('./packages/create-cairn-site/package.json').dependencies\|\|{}).length)"` | no file | under 60; 0 |
| 3 | No tag | `grep -cE 'latest\|@next\|@gate' packages/create-cairn-site/index.js` | no file | 0 |
| 4 | End to end | with both packages packed in `$T`, the launcher runs `--dry-run` in a new folder | no file | prints the plan as JSON, exit 0, quoted in the body |
| 5 | Version | `node -p "require('./packages/create-cairn-site/package.json').version === require('./package.json').version"` | no file | `true`, and a check or test keeps it so |
| 6 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### The guide an agent follows

Name: docs-agent
Files: `docs/admin/set-up-with-an-agent.md`, `plugins/cairn/**`, `.claude-plugin/marketplace.json`, `src/tests/**`
Parent: cli-apply
Hold: launcher, docs-commands-gone
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 13. The page and the plugin's skill teach the deleted tool. Rewrite both to research 13's outline. `cairn help agents` prints the page, so it must work alone, in a terminal, for an agent that has read nothing else.

```text
Load `cairn-pass`. Build task docs-agent of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Old flags | `grep -cE -- '--(posture\|host\|zone\|site-theme\|resume\|color)\|cairn new status\|being rebuilt' docs/admin/set-up-with-an-agent.md plugins/cairn/skills/cairn-setting-up-a-site/SKILL.md` | 18; 4 | 0 in each |
| 2 | Commands run | each command on both pages with no provider, by the packed launcher | most fail | each exits as the page says, quoted in the body |
| 3 | Facts | for each flag, event, wait, and exit code in `--help` and the schema, `grep -c` on the page | read on the base | 1 or more each, and the page holds none the code lacks |
| 4 | Length | `wc -w` on both | 2833; 1440 | the page under 1,800; the skill under 900 |
| 5 | Linux | `grep -c 'tested on Linux only' docs/admin/set-up-with-an-agent.md` | 0 | 1 |
| 6 | Docs | `npm run check:docs`, `npm run check:vale`, `npm run check:symbols` | not run | exit 0 |
| 7 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Start with a site on your own computer

Name: docs-tutorial
Files: `docs/admin/create-your-site.md`, `docs/admin/before-you-start.md`, `skills/**`, `guidance-hashes.json`, `src/tests/**`
Parent: launcher
Hold: docs-commands-gone, cli-apply
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `ordinary`. Research 13. First prove that a reader can make, run, edit, and preview a site with no GitHub, Cloudflare, or mail account (#858). Then open the tutorial with that path and go live second. Add no flag. If only a copy of the example site does it, teach that and file the rest.

```text
Load `cairn-pass`. Build task docs-tutorial of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Local path | the commands of the page's first part, run in `$T` with an environment that holds only `PATH` and an empty `HOME` | never run | each works, quoted in the body, with one saved edit shown in the preview |
| 2 | Order | `grep -nE '^## ' docs/admin/create-your-site.md` | the live site first | the local part first |
| 3 | One command | `grep -cE 'npx cairn new' docs/admin/create-your-site.md docs/admin/before-you-start.md` | 0 today; `setup-live` adds them | 0, except where the folder already holds the engine |
| 4 | Linux | `grep -c 'tested on Linux only' docs/admin/create-your-site.md` | 0 | 1 |
| 5 | Docs | `npm run check:docs`, `npm run check:vale`, `npm run check:visuals` | not run | exit 0 |
| 6 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Read the front door as a stranger

Name: docs-front-door
Files: `README.md`, `docs/admin/README.md`, `docs/why-cairn.md`, `docs/admin/**`, `docs/assets/**`, `claude/CLAUDE.md`, `guidance-hashes.json`, `src/tests/**`
Parent: docs-agent
Hold: docs-tutorial, cli-links
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 13. Read from the README to a first deploy knowing nothing about the project, and list everything a page assumes (#863). Fix or file each one. Show a picture of the admin. Name `cairn doctor` and `cairn audit` as the first commands when something looks wrong (#897). Remove claims about the deleted launcher (#706).

```text
Load `cairn-pass`. Build task docs-front-door of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Log | the body lists each assumption with its page and `fixed` or a `File:` line | none | every entry settled |
| 2 | Picture | `grep -cE '!\[[^]]{15,}\]' README.md`; `standards:figure-verifier` | 0 | 1 or more; passes |
| 3 | First commands | `grep -c 'cairn doctor' claude/CLAUDE.md docs/admin/README.md` | 0 in the first | 1 or more in each; and `cairn audit` run from a scaffolded site exits 0, quoted |
| 4 | Old launcher | `grep -c 'generated from the code' docs/admin/README.md` | 1 | 0 |
| 5 | Docs | `npm run check:docs`, `npm run check:vale`, `npm run check:visuals`, `npm run check:package` | not run | exit 0 |
| 6 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Take down the "being rebuilt" notices

Name: docs-banners
Files: `README.md`, `CLAUDE.md`, `docs/**`, `plugins/**`, `.claude-plugin/**`, `skills/**`, `guidance-hashes.json`, `.claude/skills/**`, `examples/showcase/README.md`, `scripts/gate/README.md`, `scripts/checks/check-symbols-allowlist.mjs`, `src/tests/**`
Parent: docs-front-door
Hold: gate-limits, launcher
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `runner`. Research 11. Thirty-four files say setup is being rebuilt. By now it is built. Remove each notice, and correct whatever it was excusing. This is the last docs edit before the proving runs.

```text
Load `cairn-pass`. Build task docs-banners of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Notices | `git grep -l 'being rebuilt' -- ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!docs/internal/plans'` | 38 files | only the four checks of research 11 that mean something else |
| 2 | One command | `git grep -nE 'npx cairn new' -- README.md docs/admin docs/why-cairn.md plugins` | 0 today; `setup-live` adds them | each hit is in a folder that holds the engine, and the body says so |
| 3 | Excused | for each notice, the body names what it excused and what the page says now | none | every file listed |
| 4 | Docs | `npm run check:docs`, `npm run check:vale`, `npm run check:symbols`, `npm run check:package` | not run | exit 0 |
| 5 | Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### The grader reads the new setup

Name: gate-grade
Files: `scripts/gate/grade.mjs`, `scripts/gate/record.mjs`, `src/tests/**`
Exempt: `src/tests/**`
Parent: cli-apply
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`. Research 14. The grader looks for the deleted tool's records and approvals. It must read the site folder's run file and the event stream. It also learns `npm ci` (#833), says plainly when a scripted run can't measure a wait (#453), and refuses a malformed `--reason` (#456).

```text
Load `cairn-pass`. Build task gate-grade of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Records | `grep -c 'cairn/sites' scripts/gate/grade.mjs`; `grep -c 'run.json' scripts/gate/grade.mjs` | 2; 0 | 0; 1 or more |
| 2 | Approvals | `grep -c 'approve-install-all' scripts/gate/grade.mjs` | 1 | 0 |
| 3 | Grades | in `src/tests/unit/gate-grade.test.ts`, titles 'a deploy that installs with npm ci has its install phase (Revert proof)', 'a stream that ends in planned is not a finished run (Revert proof)', 'a secret or a sign-in link in the transcript or the events fails the run (Revert proof)', 'a scripted leg says it does not measure the HTTPS wait', '--reason refuses a flag as its value and refuses to stand without --end stall' | 0 each | 1 each, and the file passes |
| 4 | Samples | the event samples in the tests, against the schema | the old shape | each validates |
| 5 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### The stand-in owner follows the new pages

Name: gate-stand-in
Files: `scripts/gate/stand-in.mjs`, `scripts/gate/browser.mjs`, `scripts/gate/run-gate.sh`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class `runner`. Research 14. A scripted browser plays the owner. Teach it setup's own local page, the three GitHub steps on it, and the sign-in link, with `--headed` passed on by its caller (#356). It fills no challenge, and it stops when GitHub shows one. It clears the spent sign-in link from the room's log.

```text
Load `cairn-pass`. Build task gate-stand-in of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Pages | in `src/tests/unit/gate-stand-in.test.ts`, titles 'it makes the repository, creates the app, and installs it on that repository alone', 'an install page set to every repository is refused (Revert proof)', 'a challenge page stops the run and is never answered (Revert proof)', 'the sign-in link is opened once, and its query is cleared from the log (Revert proof)', 'a blocked port 53 is named as that' | 0 each | 1 each, and the file passes |
| 2 | Headed | `grep -c -- '--headed' scripts/gate/run-gate.sh`; a test that the stand-in's command line carries it | 0 passed to the stand-in | passed on |
| 3 | Old pages | `grep -c 'TAB_PAGES' scripts/gate/stand-in.mjs` | 2 | 0 |
| 4 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### The scripted run follows the new screens

Name: gate-scripted
Files: `scripts/gate/scripted.mjs`, `scripts/gate/gate.mjs`, `src/tests/**`
Exempt: `src/tests/**`
Parent: gate-stand-in
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Research 14. A script answers setup's own screens, as a person would. Rewrite its table of screens to the ones `setup-live` built, from the captures that round committed.

```text
Load `cairn-pass`. Build task gate-scripted of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Screens | in `src/tests/unit/gate-scripted.test.ts`, titles 'each screen it answers is one the step table can show (Revert proof)', 'it answers every screen from Welcome to the finished screen in order', 'a screen it does not know stops the run with that screen in the report' | 0 each | 1 each, and the file passes |
| 2 | Whole run | the script against the packed command with `setup-live`'s stand-in providers | fails at the first screen | reaches the finished screen, quoted in the body |
| 3 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Set the limits on agent runs

Name: gate-limits
Files: `scripts/gate/**`, `.claude/skills/cairn-proving-setup/**`, `.claude/skills/cairn-releasing/SKILL.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: gate-grade
Hold: gate-scripted
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `runner`. Research 14. Replace the $100 stop with limits by count: five agent runs in a round and fifteen in all. Each run keeps its own cutoff. Add the choice of plugin or no plugin, clear old run folders (#355), and end a run's own sessions with it (#435). Rewrite the proving skill to match the loop.

```text
Load `cairn-pass`. Build task gate-limits of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Money | `grep -cE '\$100\|100 - spend' scripts/gate/run-gate.sh scripts/gate/README.md .claude/skills/cairn-proving-setup/SKILL.md .claude/skills/cairn-releasing/SKILL.md` | 2; 1; 1; 1 | 0 in each |
| 2 | Limits | in `src/tests/unit/gate-run.test.ts`, titles 'a sixth agent run in a round is refused (Revert proof)', 'a sixteenth agent run is refused (Revert proof)', 'an agent run with no round is refused', '--plugin installs the plugin before the agent starts, and the ledger row says so', 'grading a run ends that run's sessions and no other (Revert proof)', 'a sweep removes run folders over 30 days old and keeps one a ledger row names' | 0 each | 1 each, and the file passes |
| 3 | Old tool | `git grep -nE 'cairn new status\|cairn-cairn-gate' -- scripts/gate .claude/skills ':!scripts/gate/sweep.mjs'` | 7 lines or more | 0 lines |
| 4 | Skill | `cairn-proving-setup` holds the clean pair, the limits, the loop, and the scripted leg after a harness change (#349) | none | each heading named in the body |
| 5 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Cleanup finds everything a run makes

Name: gate-sweep
Files: `scripts/gate/sweep.mjs`, `scripts/gate/run-gate.sh`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Hold: gate-limits
Wait: the four name patterns that decide what the cleanup deletes, quoted in the pull request. Taken in the one sitting with `publish-launcher`.
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `runner`. Research 14 and 19. The cleanup script deletes live things by matching their names, so a wrong pattern could delete a real site. It must learn the app's new name, the deploy token, and the mail subdomain with its records. That is why the names wait for Geoff.

```text
Load `cairn-pass`. Build task gate-sweep of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Names | in `src/tests/unit/gate-sweep.test.ts`, titles 'it takes a run's app, deploy token, mail subdomain, and mail records, and nothing else (Revert proof)', 'a real site's names, and a name one character off, are never taken (Revert proof)', 'an account token it cannot name fails the sweep (Revert proof)' | 0 each | 1 each, and the file passes |
| 2 | Scopes | in `src/tests/unit/gate-sweep.test.ts`, titles '--check-scopes asks for the right to manage account tokens' | 0 | 1, and the file passes |
| 3 | Shown | the body's `## Before merge` quotes the whole diff of `sweep.mjs`, the four patterns, and the names of every live site each was tried against | none | present, with no match |
| 4 | Unchanged elsewhere | `git diff --name-only <base>...HEAD -- scripts/gate` | - | the two named files at most |
| 5 | Gate, Guards, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### The release workflow publishes the launcher too

Name: publish-launcher
Files: `.github/workflows/publish.yml`, `scripts/release/**`, `src/tests/**`
Parent: docs-banners
Hold: launcher, stale-writes, cli-links, gate-limits
Wait: one sitting: your yes to the two diffs, npm's trusted publisher for `create-cairn-site`, a new Cloudflare token for the clean room, and the clean room's user on `pavilion`.
Launch: Opus at medium

Minutes: 70, time clause 140. Risk class `runner`. Research 8 and 15. Three packages now go out together at one version. This is the last task before the sitting, so everything else has merged when Geoff reads it. The body holds the sitting's sheet from research 15, with each field to type or check.

```text
Load `cairn-pass`. Build task publish-launcher of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Covered | `grep -c 'create-cairn-site' .github/workflows/publish.yml` | 0 | 6 or more: both manifest loops, the stamp, the pack, the publish job, and the promotion |
| 2 | Shape | the new job beside `publish-dev` | no job | the same permissions, environment, npm version, and flags; the engine publishes first |
| 3 | Lint | `npx vitest run src/tests/unit/workflow-yaml.test.ts`, which runs actionlint, and the workflow's pack steps run in `$T` with a snapshot version | not run | exits 0; three tarballs at one version, listed in the body |
| 4 | Shown | the body's `## Before merge` quotes the diff and the sheet | none | present |
| 5 | Gate, Guards, Review, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Publish the first snapshot and open the clean room

Name: snapshot
Files: `docs/internal/plans/2026-12-28-setup-agent-proof.md`
Parent: publish-launcher
Hold: gate-sweep
Publishes: `0.99.0-dev.<n>` of all three packages on the `gate` tag, and the clean room's probe, which makes and deletes test resources.
Launch: Opus at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Research 8, 14, and 15. This uses npm's new permission inside its two days. It publishes, checks that a stranger's folder gets the new launcher, and tests the clean room before any agent uses it.

```text
Load `cairn-pass`. Build task snapshot of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Published | `npm view <package>@<version> version` for the three packages, and `npm view create-cairn-site dist-tags` | no such version; `gate` 2.0.0-dev.9 | the version, three times; `gate` names it |
| 2 | Others still | `npm view @glw907/cairn-cms dist-tags` | latest 0.98.0; next 0.99.0-rc.4 | `latest` and `next` as they were at `<base>` |
| 3 | Starts | `npm_config_tag=gate npm create cairn-site -- --dry-run` with every answer, in a new folder in `$T` | the old launcher | the plan as JSON, exit 0 |
| 4 | Room | `scripts/gate/run-gate.sh sweep --check-scopes`; then `probe` | the token has ended; no such user | both pass, quoted |
| 5 | Clean | `scripts/gate/run-gate.sh sweep` | not run | lists nothing |
| 6 | Proof file | it opens with the snapshot, the room, and an empty table of runs | no file | present |
| 7 | Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Agents set up a site, first round

Name: prove-1
Files: `docs/internal/plans/2026-12-28-setup-agent-proof.md`
Parent: snapshot
Publishes: test sites, repositories, apps, and tokens on `gate.carin-test.org` and `glw907-test`, all deleted again.
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Research 14, "How the loop runs". A scripted run comes first, then an agent without the plugin and an agent with it. Each starts from the project's address and nothing else. The task records what stopped or slowed each one. It edits no docs and no code.

```text
Load `cairn-pass`. Build task prove-1 of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Runs | the proof file's table: each run's id, kind, plugin or not, snapshot, docs tree, grade, minutes, and first gap | no row | one scripted row and at least one agent row of each kind, five agent rows at most; or the line "A clean pair exists: <two ids>" |
| 2 | Grades | `scripts/gate/run-gate.sh grade <run dir>` for each | - | quoted, whatever it says |
| 3 | Gaps | each gap in the proof file with its evidence, and what would fix it | - | none left out |
| 4 | Cleanup | `scripts/gate/run-gate.sh sweep --apply`, then `sweep` | - | lists nothing |
| 5 | Usage | the weekly usage the chain read before and after | never measured | both in the proof file, or "not read" |
| 6 | Gate, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Fix what the first round found

Name: fix-1
Files: `README.md`, `docs/**`, `plugins/cairn/**`, `src/**`, `schema/**`, `packages/create-cairn-site/**`, `scripts/gate/**`, `skills/**`, `guidance-hashes.json`, `.claude/skills/cairn-proving-setup/**`
Exempt: `src/tests/**`
Parent: prove-1
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`. Research 14, "How the loop runs". Take each gap in the proof file. Fix it, with a test when it's code, or file it with the reason it can wait. Change `scripts/gate/**` only for a gap the proof file blames on the harness, never the names in `sweep.mjs`, and never to make a failed run pass. The next round publishes what this one merges. With a clean pair, add one line to the proof file and end.

```text
Load `cairn-pass`. Build task fix-1 of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Gaps | each gap of `prove-1` in the proof file | open | fixed with its commit, or a `File:` line |
| 2 | Tests | each code fix has a title (Revert proof) | - | listed, each quoted failing without the fix |
| 3 | Or nothing left | the proof file | - | "A clean pair exists: <two ids>", and no other change |
| 4 | Credential, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Second round

Name: prove-2
Files: `docs/internal/plans/2026-12-28-setup-agent-proof.md`
Parent: fix-1
Publishes: the next `0.99.0-dev.<n>` of all three packages on the `gate` tag, then test sites, repositories, apps, and tokens on `gate.carin-test.org` and `glw907-test`, all deleted again.
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Research 14, "How the loop runs". The same three runs, on a new snapshot the task publishes first, since `publish.yml` takes a snapshot only from `main`. With a clean pair already in the proof file, the task adds one line and ends.

```text
Load `cairn-pass`. Build task prove-2 of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Snapshot | `npm view <package>@<version> version` for the three packages | not published | the version, three times, built from the `main` that holds the fixes; or a clean pair exists |
| 2 | Runs | the proof file's table: each run's id, kind, plugin or not, snapshot, docs tree, grade, minutes, and first gap | from the task before | one scripted row and at least one agent row of each kind, five agent rows at most; or the line "A clean pair exists: <two ids>" |
| 3 | Grades | `scripts/gate/run-gate.sh grade <run dir>` for each | - | quoted, whatever it says |
| 4 | Gaps | each gap in the proof file with its evidence, and what would fix it | - | none left out |
| 5 | Cleanup | `scripts/gate/run-gate.sh sweep --apply`, then `sweep` | - | lists nothing |
| 6 | Usage | the weekly usage the chain read before and after | never measured | both in the proof file, or "not read" |
| 7 | Gate, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Fix what the second round found

Name: fix-2
Files: `README.md`, `docs/**`, `plugins/cairn/**`, `src/**`, `schema/**`, `packages/create-cairn-site/**`, `scripts/gate/**`, `skills/**`, `guidance-hashes.json`, `.claude/skills/cairn-proving-setup/**`
Exempt: `src/tests/**`
Parent: prove-2
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `auth-data`. Research 14, "How the loop runs". Take each gap in the proof file. Fix it, with a test when it's code, or file it with the reason it can wait. Change `scripts/gate/**` only for a gap the proof file blames on the harness, never the names in `sweep.mjs`, and never to make a failed run pass. The next round publishes what this one merges. With a clean pair, add one line to the proof file and end.

```text
Load `cairn-pass`. Build task fix-2 of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Gaps | each gap of `prove-2` in the proof file | open | fixed with its commit, or a `File:` line |
| 2 | Tests | each code fix has a title (Revert proof) | - | listed, each quoted failing without the fix |
| 3 | Or nothing left | the proof file | - | "A clean pair exists: <two ids>", and no other change |
| 4 | Credential, Checks, Copies, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Last round

Name: prove-3
Files: `docs/internal/plans/2026-12-28-setup-agent-proof.md`
Parent: fix-2
Publishes: the next `0.99.0-dev.<n>` of all three packages on the `gate` tag, then test sites, repositories, apps, and tokens on `gate.carin-test.org` and `glw907-test`, all deleted again.
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class `ordinary`. Research 14, "How the loop runs". The last five runs, on a new snapshot the task publishes first. With no clean pair at the end, the pull request stays a draft that says what failed, and Geoff decides whether to spend more.

```text
Load `cairn-pass`. Build task prove-3 of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Snapshot | `npm view <package>@<version> version` for the three packages | not published | the version, three times, built from the `main` that holds the fixes; or a clean pair exists |
| 2 | Runs | the proof file's table: each run's id, kind, plugin or not, snapshot, docs tree, grade, minutes, and first gap | from the task before | one scripted row and at least one agent row of each kind, five agent rows at most; or the line "A clean pair exists: <two ids>" |
| 3 | Grades | `scripts/gate/run-gate.sh grade <run dir>` for each | - | quoted, whatever it says |
| 4 | Gaps | each gap in the proof file with its evidence, and what would fix it | - | none left out |
| 5 | Clean pair | two agent rows that pass, one of each kind, on one snapshot and one docs tree | none | 2, or the pull request is a draft |
| 6 | Cleanup | `scripts/gate/run-gate.sh sweep --apply`, then `sweep` | - | lists nothing |
| 7 | Usage | the weekly usage the chain read before and after | never measured | both in the proof file, or "not read" |
| 8 | Gate, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Close the round

Name: close
Files: `CHANGELOG.md`, `MIGRATION-NOTES.md`, `docs/internal/**`, `.claude/skills/**`, `scripts/checks/api-surface.md`, `src/tests/**`
Parent: prove-3
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 20. `cairn-build`'s close checklist: the changelog, the migration notes, the skills, the rulings, and the smoke test of the admin that the change to deletes and renames calls for.

```text
Load `cairn-pass`. Build task close of docs/internal/plans/2026-12-28-setup-agent-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Changelog | each merged task's `## Changelog` line | none | in `CHANGELOG.md` under the unreleased heading, with no version heading added |
| 2 | Migration | `MIGRATION-NOTES.md` | none | the removed schemas and the event schema's changes |
| 3 | Admin smoke | `references/admin-smoke-test.md` of `cairn-build`, with one delete and one rename | - | passes, quoted |
| 4 | Skills | `git grep -nE 'cairn (health\|logs)\b\|cairn-cairn-gate\|\$100' -- .claude/skills skills` | 6 lines | 0 lines |
| 5 | Nothing left | `scripts/gate/run-gate.sh sweep` | - | lists nothing |
| 6 | Docs tree | `git diff --name-only <the clean pair's commit>...HEAD -- README.md docs/admin plugins/cairn` | - | empty, so the pair still counts |
| 7 | Surface, Gate, Guards, Review, Body, CI | the named rows | - | hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

## Launch

The chain starts by itself when `setup-live` closes, by that spec's `Next:` line (Geoff, 2026-12-29). Its checks, in research 18:

1. Each of the nine checks prints what it should. Check 4 reads the parts of `setup-live` this spec knows only from its spec. If one differs, the session corrects this spec before the start.
2. The newest completed run of each workflow on `main` passed.
3. The weekly usage reads under 85 percent. The sitting waits for a reading under 70, so the first publish can follow within npm's two days.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-28-setup-agent-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-28-setup-agent-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

The round finishes the milestone `setup design`: `setup-live` or this round closes every item under it. The items kept below sit under other headings and wait for their own trigger. The sweep covered that milestone, the initiative's items, and the items on files this round changes. The planning session read them itself, since you ruled out more reader calls.

- **Folded in, 18:** #854, #896, #833, #453, #456, #356, #435, #355, #349, #560, #469, #901, #706, #805, #858, #863, #897, and #779.
- **Dropped, 1:** #856, the unscoped package name, by your choice.
- **Reworded, 1:** #168, which mentions `cairn health`.
- **Kept:** #374, #841, #843, #904, #850, #851, #383, #457, #428, #549, #778, #784, #388, #855, #749, #902, #903, #793, and #852.

Research 20 gives each its reason and place. The closeout lands them, marks the agent part of route rounds `access` and `setup` done, and points `docs/STATUS.md` at the release round. A full backlog sweep is due (`check-backlog --due`), in a separate session.

## Calls Claude made

- The three modes are `--dry-run`, `--plan`, and `--apply`, with eight answer flags. The old tool's flag names are gone (research 3).
- The plan sits in the site's folder at `.cairn/plan.json` and holds for one folder and one engine version. An edited plan is refused, so the owner always approved what runs (research 4).
- A stopped run continues with the same command. There is no `--resume` and no list of runs (research 6).
- An event may carry the short code that Cloudflare's sign-in page asks for. It is made to be shown, and the secret half stays inside `cf`. No other code or link that signs someone in is ever printed (research 5 and 7).
- The docs name one command, `npm create cairn-site`. In an empty folder, `npx cairn new` fetches a stranger's package (research 8).
- The launcher takes its version from its own package file and uses the engine a folder already has (research 8).
- Doctor failures link to the docs on GitHub until cairn.pub has them, and the theme link goes (research 12).
- The deleted `cairn auth` command's schema and read tokens go with the health and logs leftovers (research 10).
- The notices that setup is being rebuilt come down in this round, though npm's `latest` moves only in the next one.
- Limits on agent runs are by count, enforced by the script: five in a round and fifteen in all (research 14).
- `prove-2` and `prove-3` publish their own snapshot, because the workflow publishes only what has merged.
- #896 rides with the delete and rename fix, since it is in the same file.

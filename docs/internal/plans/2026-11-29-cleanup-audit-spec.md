# Approve the cleanup's first part: current dependencies and an engine audit

Status: approved

This spec brings every dependency current, then audits the engine without changing its code. It ends
in a ledger that gives each part of `src/lib` and the dev package a verdict: keep it, reshape it, or
retire it. Deleting and restructuring get separate specs once the ledger exists. Approving this page
approves five tasks, four dependency calls, one decision record, and eight backlog edits. The
evidence is in `2026-11-29-cleanup-audit-research.md`, the audit's tests in
`2026-11-29-cleanup-audit-criteria.md`, and its two briefs in `2026-11-29-cleanup-audit-briefs.md`.

## Intent

Geoff, 2026-11-29: "make sure the the cairn engine is cleaned up with idiomatic sveltekit
architecture, no unnessary complexity and overengineering, clean and organized seams, and no dead
code", before decision records lock its choices. He asked for an effort organized "using researched
Anthropic recomendation and claude code community best practices" and picked the order audit,
delete, restructure, "making sure that all dependencies are up to date as part of the process."

Goals:

- Every dependency sits at its newest non-major version, and each major is taken or held on a
  recorded condition.
- A check fails when internal code loses its last production caller.
- One ledger holds a verdict for each finding, and a second agent, the refuter, has tried to
  overturn each proposed change.
- The route target design of 2026-11-17, which planned the restructure rounds, is tested against
  the ledger, and changes to it reach Geoff as rulings.

Non-goals: deleting or restructuring engine code, auditing the showcase or the templates, a
release, and the full backlog sweep.

The whole cleanup fails, even with green checks, if a rename leaves an alias, a test is loosened to
make a move pass, or a reviewer's finding adds a layer. This part also fails if a verdict rests on
evidence nobody can rerun.

## Approaches

1. Audit, delete, then restructure. Geoff picked it.
2. Build round `surface` now and audit beside it. This is the plainest, since the rounds are
   planned. A round would restructure code the audit later deletes.
3. One session audits and fixes each folder, in the shape of Anthropic's `/batch`. It is the
   fastest and the weakest on seams, which cross folders.

The readers are plain subagents. If you say "use a workflow", `audit` runs as one workflow of about
20 agents.

## Four dependency calls for you

| Major | Recommendation | Effect |
| --- | --- | --- |
| `@anthropic-ai/sdk` 1.x | Take | No engine code changes. A site on 1.x sends its key as `Authorization: Bearer`, which matters behind a gateway that reads `X-Api-Key`. The SDK's license moves from MIT to Apache 2.0. |
| `@sveltejs/adapter-cloudflare` 9 | Take | It drops Pages support and the `fallback` option, and the showcase uses neither. |
| `devalue` 6 | Hold | SvelteKit 3.4.1 still pins `^5.9.4`. |
| Node 26 floor | Hold for now | Node 26 became Active LTS, the condition STATUS set. You decide at the release sitting. |

A hold on either Take drops its task.

## When it goes wrong

- A bump that breaks the gate gets a traced fix inside the task's files. If the fix needs another
  file, or the bump moves a visual baseline, the package is held at its version with the failure in
  the sweep record. A task that holds more than 3 packages stops and lists them under
  `## For Geoff`.
- `check:dead-code` starts from a baseline of 218 known findings, and the list never grows.
- The audit reads three units first. It goes on when the refuter lets at least 70 percent of their
  proposed changes stand, whole or narrowed. Below that it revises the two briefs and rereads the
  three, once. A second miss ends in a draft pull request with both numbers.
- A reader whose lines fail the ledger checks is rerun once. After that its unit gets an `unread`
  line, and that goal item is unmet.
- Each finding gets one refuter and one round. A sign-in or data finding is never ruled `retire`
  unless the refuter names the test that covers the removal.
- If adapter 9 can't pass the showcase suite inside its time clause, the adapter stays at 8 with
  the unblocking condition recorded.

## Mechanisms

Read-only readers, the fresh refuter, the ledger as shared state, and a three-unit pilot are
documented. So is the production mode of knip, a dead-code finder. Running knip on every pull
request is community practice (Saleor). The shrinking baseline is assembled from knip's JSON
reporter after ESLint's bulk suppressions. The 70 percent bar, the 4,000-line unit, the 4 readers,
and the 3-package stop are invented. The research file quotes each source.

## Shared assumptions

1. A fresh reader on these criteria produces findings a refuter mostly upholds. It is the least
   proven, so `audit` tests it on three units first.
2. A 4,000-line unit fits a reader's context. The same step tests it.
3. knip's production findings are stable. Three runs gave the same 218 keys.
4. SDK 1.x needs no engine change, which `sdk-major`'s wire test proves.

## Files and commands

Four searches set the file lists, and the research file lists or dismisses every hit:
`@anthropic-ai/sdk` (15 files, 2 change), `adapter-cloudflare` (21, up to 10 change),
`check:self-use` as the nearest existing check (7, and a new check edits 5), and `knip` (4, all
change).

Each command in the tables has run once in Claude Code, and "Today" is what it printed. A guard row
passes today and must still pass. Ranges read `origin/main`, where a task's worktree starts. The
`npm outdated` rows read the live registry, so they are read on the final commit. The research
file's "The denials log" names three refused command forms and what runs instead.

## Tasks

Stops: `dead-code-check`, Geoff's merge, which `audit`, `sdk-major`, and `adapter-major` wait on;
then `adapter-major`, which nothing waits on; then `audit`, which nothing waits on.

Geoff starts the chain in his session on Sonnet at medium, and that session only launches and
merges. Each task's session starts on the model and effort its `Launch:` line names. Every gate is
`cairn-build` "The gate", every review brief follows `building-from-specs` "Gates and review" on
Opus at high with `standards:diff-reviewer`, and each goal ends when its items hold and
`gh pr checks` exits 0. A session refused an edit under `.claude/skills/` puts the new text in its
pull request under `## For Geoff`.

### Bring every dependency current

```text
Name: deps-sweep
Tier: show
Files: `package.json`, `package-lock.json`, `packages/*/package.json`, `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `examples/showcase/worker-configuration.d.ts`, `templates/waymark/package.json`, `templates/waymark/worker-configuration.d.ts`, `docs/internal/record/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`
Parent: none
Launch: Opus at medium
```

Minutes: 150, time clause 300.

Run `standards:dependency-upgrade` over the root, the dev package, and the showcase. Take every
minor and patch, and no major. Extend `docs/internal/record/2026-11-13-dependency-sweep.md` under
`## Sweep of 2026-11-29`. The template is generated from the showcase, so run
`npm run emit:template` after the showcase moves and commit what it writes.

One departure from that skill: rule no leverage item Take now. A leverage item is code the engine
hand-rolls that a dependency now provides. Record each under `### Leverage for the audit`, naming
the code, and file it.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| No root or workspace package is behind its range | `npm outdated --workspaces --include-workspace-root --json \| jq '[.. \| objects \| select(has("wanted")) \| select(.current != .wanted)] \| length'` | 26 | 0 |
| No showcase package is behind its range | `npm outdated --json \| jq '[.. \| objects \| select(has("wanted")) \| select(.current != .wanted)] \| length'`, in `examples/showcase` | 12 | 0 |
| The sweep record is extended | `grep -c '^## Sweep of 2026-11-29' docs/internal/record/2026-11-13-dependency-sweep.md` | 0 | 1 |
| The leverage list exists | `grep -c '^### Leverage for the audit' docs/internal/record/2026-11-13-dependency-sweep.md` | 0 | 1 |
| The template matches a fresh bake (guard) | `npm run check:template` | exit 0 | exit 0 |
| No source file changed (guard) | `git diff --stat origin/main...HEAD -- src scripts \| wc -l` | 0 | 0 |

### Gate dead internal code

```text
Name: dead-code-check
Tier: ask
Files: `package.json`, `package-lock.json`, `knip.jsonc`, `scripts/checks/**`, `src/tests/unit/**`, `.claude/skills/cairn-build/references/gate-tiers.md`, `docs/decisions/**`
Parent: deps-sweep
Launch: Opus at medium
```

Minutes: 90, time clause 180. Risk class: `runner`.

Write the decision record from the research file to
`docs/decisions/0001-dead-internal-code-check.md` with the status `Accepted`.

Add the newest knip 6 as a devDependency. Give `knip.jsonc` the production entries the research
file lists, each marked `!`, and keep its default mode working. Add
`scripts/checks/check-dead-code.mjs`. It runs knip in production mode over the root and dev-package
workspaces with the JSON reporter and flattens each finding to `<file>::<kind>::<name>`. The kind is
`files`, `exports`, or `types`, and an unused file's name is its path. The script compares the set
with `scripts/checks/dead-code-baseline.json`, a flat array of those strings. It fails on a finding
the baseline lacks or a baseline entry knip no longer reports. `--prune` removes stale entries, and
nothing adds one. Write the baseline from this task's checkout.

The `check:dead-code` registry row sets `build: false`, the buckets `engine` and `scripts`, and the
last place in `close` and `full`. Move `knip.jsonc` from the gate table's `noCheck` list to its
`engine` bucket, and update the tests and `gate-tiers.md` line 114 that pin it. The unit test covers
a planted unused export, a stale baseline entry, and a `--prune` that adds nothing.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| One record exists | `ls docs/decisions/*.md 2>/dev/null \| wc -l` | 0 | 1 |
| The record is accepted | `grep -c '^Accepted' docs/decisions/0001-dead-internal-code-check.md` | exit 2, no such file | 1 |
| knip is installed | `npm ls knip` | exit 1, `(empty)` | a `knip@6.` line |
| The check passes on the baselined tree | `npm run check:dead-code` | exit 1, `Missing script` | exit 0, last line `check:dead-code: OK` |
| The check's unit test passes | `npx vitest run src/tests/unit/check-dead-code.test.ts` | exit 1, "No test files found" | exit 0 |
| The baseline is a flat array of strings | `jq -e 'type=="array" and all(.[]; type=="string")' scripts/checks/dead-code-baseline.json` | exit 2, no such file | exit 0, `true` |
| The row has its buckets | `node --input-type=module -e "import { CHECKS } from './scripts/checks/registry.mjs'; console.log(JSON.stringify(CHECKS.find((c) => c.name === 'check:dead-code')?.buckets))"` | `undefined` | `["engine","scripts"]` |
| A change to `knip.jsonc` picks the check | `jq '.buckets.engine \| any(. == "knip.jsonc")' scripts/checks/gate-table.json` | `false` | `true` |
| `knip.jsonc` left the no-check list | `jq '.noCheck \| any(. == "knip.jsonc")' scripts/checks/gate-table.json` | `true` | `false` |
| The gate table and the registry agree (guard) | `npx vitest run src/tests/unit/gate-tier.test.ts src/tests/unit/check-registry.test.ts` | exit 0 | exit 0 |

### Audit the engine

```text
Name: audit
Tier: ask
Files: `docs/internal/record/**`, `docs/internal/plans/2026-11-29-cleanup-audit-briefs.md`
Parent: dead-code-check
Launch: Opus at high
```

Minutes: 270, time clause 540.

A unit is the set of files one reader takes, and
`python3 -I docs/internal/plans/2026-11-29-cleanup-units.py` lists them: 29 on today's tree. Read
each unit with the reader brief on Opus at high, 4 at a time, and hand each reader the sweep's
leverage list. Give each unit's findings to `engine-triage` with the refuter brief. Append the
lines to `docs/internal/record/2026-11-29-cleanup-ledger.jsonl`, with a finding line for every
baseline entry.

Start with `src/lib/audit#1`, `src/lib/sveltekit#1`, and `src/lib/admin-toolkit#1`, and write a
`pilot` line before any other unit. The session may revise the briefs file once, at that step,
and lists the change under `## Decisions`. After the last unit, run the target brief once on Opus
at high.

Write `docs/internal/record/2026-11-29-cleanup-audit.md` in at most 600 words, by the guide
`~/.claude/docs/voice/written-for-people.md`. `## Counts` gives findings by verdict and round, and
the lines a retire removes. `## The 17 November target` gives the four re-measured claims.
`## Proposed rulings` lists each change to the target for Geoff. `## Next specs` names the delete
spec and the rounds that still stand. The pull request repeats the counts and rulings under
`## For Geoff`.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| No unit is unread | `python3 -I docs/internal/plans/2026-11-29-cleanup-units.py --unread docs/internal/record/2026-11-29-cleanup-ledger.jsonl` | 29 | 0 |
| The three-unit step met its bar | ledger check 1 in the criteria file | exit 2, no such file | `true` |
| No finding lacks a required key | ledger check 2 | exit 2, no such file | 0 |
| No proposed change went unrefuted | ledger check 3 | exit 2, no such file | 0 |
| Every baseline entry has a finding | ledger check 4 | exit 2, no such file | 0 |
| The summary has its four sections | `grep -c '^## Counts$\|^## The 17 November target$\|^## Proposed rulings$\|^## Next specs$' docs/internal/record/2026-11-29-cleanup-audit.md` | exit 2, no such file | 4 |
| The criteria are unchanged (guard) | `git diff --stat origin/main...HEAD -- docs/internal/plans/2026-11-29-cleanup-audit-criteria.md \| wc -l` | 0 | 0 |
| No source file changed (guard) | `git diff --stat origin/main...HEAD -- src packages scripts \| wc -l` | 0 | 0 |

### Take the Anthropic SDK major

```text
Name: sdk-major
Tier: show
Files: `package.json`, `package-lock.json`, `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `src/tests/integration/tidy-sdk-wire.test.ts`, `src/tests/unit/peer-deps.test.ts`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, `docs/internal/record/**`
Parent: dead-code-check
Launch: Sonnet at medium
```

Minutes: 60, time clause 120.

Follow `standards:dependency-upgrade` for one approved major. Raise the devDependency to the newest
1.x and the peer range to `>=0.105.0 <2`. Write `src/tests/integration/tidy-sdk-wire.test.ts` first
and watch it fail on 0.132.1. The engine's default client is private, so the test builds the routes
with `createContentRoutes` and no `tidy.client`, as `content-routes-tidy.test.ts` does with one. It
stubs the global `fetch`, runs one tidy action, and asserts `anthropic-version: 2026-10-21`, an
`Authorization: Bearer` header, no sampling key in the body, and a canned reply parsed into the wire
shape. `MIGRATION-NOTES.md` carries the header and license changes. Close BACKLOG #335.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The SDK is on 1.x | `npm ls @anthropic-ai/sdk` | `@0.132.1` | an `@1.` line |
| The peer range admits 1.x | `jq -r '.peerDependencies["@anthropic-ai/sdk"]' package.json` | `>=0.105.0 <1` | `>=0.105.0 <2` |
| The wire is what 1.x sends | `npx vitest run src/tests/integration/tidy-sdk-wire.test.ts` | exit 1, "No test files found" | exit 0 |
| The upgrade notes name the header | `grep -c 'Authorization: Bearer' MIGRATION-NOTES.md` | 0 | 1 or more |
| The upgrade notes name the license | `grep -c 'Apache' MIGRATION-NOTES.md` | 0 | 1 or more |
| #335 is closed | `grep -c '\[ \] \*\*#335\*\*' BACKLOG.md` | 1 | 0 |
| The peer test follows the range (guard) | `npx vitest run src/tests/unit/peer-deps.test.ts` | exit 0 | exit 0 |
| No engine file changed (guard) | `git diff --stat origin/main...HEAD -- src/lib \| wc -l` | 0 | 0 |

### Take the Cloudflare adapter major

```text
Name: adapter-major
Tier: ask
Files: `examples/showcase/**`, `templates/waymark/**`, `src/lib/vite/**`, `src/tests/unit/**`, `skills/cairn-extending-a-site/references/debug.md`, `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `BACKLOG.md`, `docs/internal/record/**`
Parent: sdk-major
Launch: Opus at medium
```

Minutes: 120, time clause 240. A second reviewer,
`standards:cloudflare-workers-reviewer`, reads it. A change to either `wrangler.jsonc` makes the task
`auth-data`, which adds `standards:web-auth-security-reviewer` and the live admin smoke.

Follow `standards:dependency-upgrade` for one approved major in the showcase, then run
`npm run emit:template`. Read adapter 9's notes against three things: both `wrangler.jsonc` files,
which hard-code `main`; the `platformProxy` option `examples/showcase/vite.config.ts` passes; and
`NESTED_SERVER_STRIPPED` in `src/lib/vite/internal.ts`, which names the adapter's Vite plugin. That
set gains whatever adapter 9 calls the plugin and keeps the adapter 8 name, because the engine sets
no peer range on the adapter and a site may still run 8. Correct `debug.md` line 118 and the two
adapter 8 entries in `durable-gotchas.md` to what holds under 9, and check BACKLOG #328's claim
about the adapter's worker again. The two history comments in `.github/workflows/e2e.yml` stay.

| Claim | Command | Today | Holds at |
| --- | --- | --- | --- |
| The showcase is on adapter 9 | `npm ls @sveltejs/adapter-cloudflare`, in `examples/showcase` | `@8.0.2` | an `@9.` line |
| The template's range follows | `jq -r '.devDependencies["@sveltejs/adapter-cloudflare"]' templates/waymark/package.json` | `^8.0.2` | a `^9.` range |
| The debug page no longer names adapter 8 | ``grep -c 'adapter-cloudflare` 8' skills/cairn-extending-a-site/references/debug.md`` | 1 | 0 |
| The nested-server strip holds (guard) | `npx vitest run src/tests/unit/vite-strip-nested-server-plugins.test.ts src/tests/unit/vite-manifest-dev-server.test.ts` | exit 0, 31 tests | exit 0 |
| The template matches a fresh bake (guard) | `npm run check:template` | exit 0 | exit 0 |

## Decision record

One choice passes the screen: dead internal code is caught by knip behind a shrinking baseline.
Approving this spec accepts it, and `dead-code-check` writes the file. The research file gives the
reason each other choice is screened out.

## Backlog edits

Approving this spec approves these, landed in one commit that day: #332, #334, #310, #372, #572,
and #579 keep; #333 is reworded to say its condition has tripped and the hold is
Geoff's; #335 stays open for `sdk-major` to close. A full sweep is due, with 56 of 182 open items
unswept in 90 days, and this spec does not run it.

## Calls Claude made

- Scope is `src/lib` and the dev package, stylesheets included. `scripts/` gets the dead-code tool
  only.
- Dependencies go first, so the audit reads current code and gets the leverage list.
- No two tasks that edit a `package.json` run side by side.
- `sdk-major` writes no `Consumers must:` line, since a wider peer range asks nothing of a site.
- Opus runs every task but `sdk-major`, whose mechanism is fully specified.

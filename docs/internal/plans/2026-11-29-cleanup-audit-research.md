# Cleanup audit: research

The evidence behind `2026-11-29-cleanup-audit-spec.md`. Every probe ran on 2026-11-29 in the main
checkout at `43463f017`. The audit's tests and ledger are in `2026-11-29-cleanup-audit-criteria.md`,
and its reader and refuter briefs in `2026-11-29-cleanup-audit-briefs.md`.

## Probes

### The dead-code tool

The repo already carries `knip.jsonc`. Its header reads "An on-demand dead-code instrument, not a
gate. Run it by hand (`npx knip@6.23.0 --no-progress`)". Its entries are `scripts/**/*.mjs` and every
test file, so a test counts as a caller. `scripts/checks/gate-table.json:48` lists it under
`noCheck` (`[".gitattributes","knip.jsonc"]`), and `src/tests/unit/gate-tier.test.ts` pins that at
lines 111, 162, 163, and 299. `.claude/skills/cairn-build/references/gate-tiers.md:114` says the
same in prose. knip is in no `package.json`: `npm ls knip` exits 1 and prints `(empty)`.

Probe config: the repo's `knip.jsonc` with production entries added and marked `!`.

- Root entries added: `src/lib/index.ts!`,
  `src/lib/{sveltekit,admin,public,admin-toolkit,islands,delivery,media,reproductions,auth-crypto,cloudflare,vite}/index.ts!`,
  `src/lib/internal.ts!`, `src/lib/ambient.ts!`, `src/lib/reproductions/manifest.ts!`,
  `src/lib/{auth-crypto,cloudflare}/browser.ts!`, `src/lib/log/public.ts!`,
  `src/lib/{vite,audit,guidance}/bin.ts!`.
- Root project: `src/lib/**/*.{ts,svelte}!`, `src/tests/**/*.ts`, `scripts/**/*.mjs`.
- Dev package entries added: `src/index.ts!`, `src/media-seed/bin.ts!`. Project: `src/**/*.ts!`,
  `!src/**/*.test.ts!`.
- The showcase workspace is unchanged.

Command, run three times (twice on a standalone config, once on the merged one):

```sh
npx knip@6.49.0 --no-progress --production -c <config> --workspace . --workspace packages/cairn-cms-dev --reporter json
```

Each run exits 1 in about 2 seconds. Output: 54 rows, 1 unused file
(`packages/cairn-cms-dev/src/media-seed/index.ts`), 132 unused exports, 85 unused types, 0 dependency
findings: 218 findings. The first two runs are byte-identical. Flattened to
`<file>::<kind>::<name>`, the merged run gives the same 218 unique keys. The merged config in
default mode still runs (45 rows: 12 files, 17 exports, 25 types), so the by-hand use survives.

The JSON reporter's top key is `issues`, one row per file, with arrays `files`, `exports`, `types`,
and others. Each entry has `name`, `line`, `col`, `pos`. `knip --help` lists `--production`,
`--workspace`, `--reporter json`, `--no-progress`, and `-c`. knip has no baseline feature.

### Today's output for each done-item command

The spec's task tables carry each command with what it printed today. Every one ran in Claude Code on
2026-11-29. The four ledger checks and the unit script's `--unread` mode ran on a sample ledger built
to trip each: check 1 printed `false` below 70 percent and `true` at it, and checks 2 to 4 each
printed 1.

The main checkout's `node_modules` is stale against its lockfile, so a fresh worktree's two
`npm outdated` counts differ a little from 26 and 12. Both hold at 0.

`npm audit` at the root reports 4 moderate advisories (`@typescript-eslint/typescript-estree`,
`@typescript-eslint/utils`, `eslint-plugin-tsdoc`, `minimatch`). The one fix npm offers for all four
is `eslint-plugin-tsdoc@0.4.0`, a downgrade it marks as a major. The path is dev-only. BACKLOG #579
holds it.

### The units

`docs/internal/plans/2026-11-29-cleanup-units.py` holds the unit rule and prints the table: files
sorted by path within a folder, at most 4,000 lines a unit, a file over 2,000 lines alone, every
folder under 600 lines read together, test files left out. It reads `.ts`, `.svelte`, and `.css`
files, and gives 29 units over 72,633 lines. The table is in the criteria file. The largest single
file is `src/lib/admin/EditPage.svelte` at 2,924 lines.

### The 17 November target

`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-target.md` (420 lines): "Layers in
dependency order" at line 38; `check:layers` and `check:errors`, with "a named list of at most 55
plain throws", at line 349; 32 upward imports and 169 plain throws at line 395; "Reuse or rewrite,
part by part" at line 391. `2026-11-17-route-rounds.md` lines 84 to 91 list eight rounds with their
plan minutes: `tool-delete` 460 and `checks` 600, both merged, then `surface` 860, `layers` 740,
`errors` 860, `stock` 1,031, `editor` 980, and `themes` 758. That inventory came from reading, never
from a tool.

## Majors

| Package | Now | Newest | Finding |
| --- | --- | --- | --- |
| `@anthropic-ai/sdk` | 0.132.1 | 1.14.0 | No engine code change. See "The SDK major against the engine". |
| `devalue` | 5.x | 6.x | SvelteKit 3.4.1 pins `^5.9.4`; `svelte` 5.59.2 depends on `^6.0.4`. Hold until Kit admits 6. |
| `@sveltejs/adapter-cloudflare` | 8.0.2 | 9.0.1 | Adds the `worker` option, sets `main` itself while both `wrangler.jsonc` files hard-code it, removes `fallback` and Pages support, and depends on `@cloudflare/vite-plugin ^1.69.1`. |
| `typescript` | 6.x | 7.x | Held, #332, waits on `tsgo.yml`. |
| Node | 24 | 26 | Active LTS since 2026-10-28, so the STATUS condition has tripped. The hold is Geoff's, #333. |

The gate risk for adapter 9 is `src/lib/vite/internal.ts:179`:
`NESTED_SERVER_STRIPPED = new Set(['cairn-manifest', 'vite-plugin-sveltekit-adapter-cloudflare-virtual-workers-module'])`.
A renamed plugin would slip the strip. The engine sets no peer range on the adapter, so a site may
still run adapter 8 and the set keeps that name.

`docs/internal/record/2026-11-13-dependency-sweep.md` is "the first since the 0.99.0-rc.4 cut".
`## Unreleased` in `CHANGELOG.md` is still that block, so `standards:dependency-upgrade` step 2
extends the file in place.

## The SDK major against the engine

One file imports the SDK, `src/lib/sveltekit/content-routes-context.ts`: a dynamic import at line
159 inside the private `lazyAnthropicClient`,
`new Anthropic({ apiKey: opts.apiKey }) as unknown as AnthropicWireClient` at line 163, and
`models.list` at line 192. Line 396 falls back to it (`config.tidy?.client ?? lazyAnthropicClient`).
`src/lib/sveltekit/content-routes-tidy.ts` only calls `ctx.anthropicClient`. The engine sends no
sampling parameter, one `user` message with string content, and `apiKey` alone. It calls
`models.list` with `{ limit }` only, uses no Admin API and no tool runner, and reads replies through
a wire type it owns (lines 81 to 102). Nothing 1.x changed reaches that code.

For a site on 1.x the wire changes: `anthropic-version: 2026-10-21`, and the key travels as
`Authorization: Bearer` in place of `X-Api-Key`. The installed 0.132.1 sends
`anthropic-version: 2023-06-01` and `X-Api-Key` (`node_modules/@anthropic-ai/sdk/client.js`), so the
wire test fails before the bump. The SDK license moves from MIT to Apache 2.0.

Proof at no spend: the SDK documents a `fetch` option
(`node_modules/@anthropic-ai/sdk/client.d.ts:104-108`). A new
`src/tests/integration/tidy-sdk-wire.test.ts` builds the routes through `createContentRoutes` with
no `tidy.client`, the way `src/tests/integration/content-routes-tidy.test.ts` does with one, since
`lazyAnthropicClient` is private. It stubs the global `fetch`, runs one tidy action, and asserts the
version header, the bearer header, no sampling key in the body, and a canned reply parsed into the
wire shape.

## Sources and labels

| Mechanism | Label | Source |
| --- | --- | --- |
| Read-only readers, one per unit | documented | <https://code.claude.com/docs/en/sub-agents>: "For independent investigations, spawn multiple subagents to work simultaneously"; "Each subagent explores its area independently, then Claude synthesizes the findings." |
| A second fresh agent tries to refute each finding | documented | <https://code.claude.com/docs/en/best-practices>: "A fresh reviewer does help, because it hasn't seen your reasoning, which is a different thing from delegating." |
| A ledger file as the state a fresh session reads | documented | <https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents>: "The key insight here was finding a way for agents to quickly understand the state of work when starting with a fresh context window, which is accomplished with the claude-progress.txt file alongside the git history." |
| A pilot on three units before the full read | documented | best-practices: "Try it on three files first, see what goes wrong, fix the prompt, then run the rest." |
| Each done item is a command with a pass or fail | documented | best-practices: "If you give it something that comes back pass or fail, Claude can close that loop itself." <https://www.anthropic.com/engineering/building-c-compiler>: "it's important that the task verifier is nearly perfect, otherwise Claude will solve the wrong problem." |
| knip production mode | documented | <https://knip.dev/features/production-mode>: "Knip features a 'production mode' to focus only on the code that you ship."; "To tell Knip what is production code, add an exclamation mark behind each pattern! that represents production code" |
| A named baseline that only shrinks | assembled | knip has no baseline; its closest feature is `ignoreIssues` ("Ignore specific issue types for specific file patterns.", <https://knip.dev/reference/configuration>), which is path-wide. The baseline is built from knip's JSON reporter, by the house rule in `repo-files.md` "Rules a tool can check" and ESLint's bulk suppressions (<https://eslint.org/docs/latest/use/suppressions>): "While the rule will be enforced for new code, the existing violations will not be reported."; "There are suppressions left that do not occur anymore. Consider re-running the command with `--prune-suppressions`." |
| The dead-code tool on every pull request | community | <https://dev.to/saleor/cleaning-up-large-frontend-codebase-1ani>: "It's probably the best possible way to diagnose and maintain quality around dead code."; "I was using such tools on every PR to validate my changes and find new issues" |
| The dependency sweep | documented | `standards:dependency-upgrade` and <https://docs.npmjs.com/cli/v11/commands/npm-update> |
| The pilot's 70 percent bar | invented | No source. It is Claude's call, and each `pilot` line records the measured number. |
| The 4,000-line unit | invented | No source. The pilot is its test. |
| 4 readers at a time | invented | No source. It sits at the workstation's four-session launch check. |
| The stop at more than 3 held packages | invented | No source. |

The criteria's quoted sources (Fowler, Metz, the SvelteKit docs, the idiom charter) are in the
criteria file beside each test.

## The proposed decision record

The `dead-code-check` task writes this to `docs/decisions/0001-dead-internal-code-check.md` with the
status `Accepted`.

```markdown
# Dead internal code is caught by knip behind a shrinking baseline

## Status

Accepted

## Context

`check:self-use` reads published names only. `knip.jsonc` is a by-hand instrument that counts a test
as a caller. Nothing fails when an internal file or export loses its last production caller. A
2026-11-29 probe in production mode found 218.

## Decision

Options: (1) keep knip by hand, the plainest and today's state; (2) gate knip with path-wide ignores
for today's findings; (3) gate knip in production mode as `check:dead-code`, with each existing
finding as one named baseline entry in a list that only shrinks. We pick 3. A test is no caller. A
finding the audit rules a keep moves from the baseline to a `knip.jsonc` rule that states its reason.

## Consequences

Holding it costs one devDependency, a `knip.jsonc` that must list each new entry point, and about 2
seconds a run. Undoing it removes one registry row, one script, and one baseline file. A knip major
can change what it reports, so the baseline may need a prune after one. The `dead-code-check` task
shows it works: a planted unused export fails the check, and so does a stale baseline entry.
```

`docs/decisions/**` matches `[docs/**/*.md]` in `.vale.ini`, so the record is graded under the
Google styles and `npm run check:vale` reads it.

Screened out, by `planning-a-system.md` "The screen":

- The JSONL ledger and the criteria file are work artifacts, thrown away after the cleanup.
- The reader and refuter pattern is process and no part of the system.
- The SDK peer range is a version-range move, and the release record carries it.

`check:dead-code` duplicates no check. knip treats an entry file's exports as used, and
`check:self-use` reads those public names, so no task retires a first way.

## Backlog sweep, scoped

Eight items name a file or a subject the tasks touch.

| Item | Verdict | Reason |
| --- | --- | --- |
| #332 TypeScript 7 | keep | Still waits on `tsgo.yml`. |
| #333 Node 26 floor | reword | Its stated condition has tripped; the hold is now Geoff's decision. |
| #334 `devalue` 6 | keep | SvelteKit still pins `^5.9.4`. |
| #335 Anthropic SDK 1.x | fold | `sdk-major` closes it. It lives in lines that task rewrites, about 60 minutes. The fold stands only if Geoff approves the major, and the item stays open until then. |
| #310 `check-self-use.test.ts` fixture strings | keep | No task here rewrites that test. |
| #372 the sweep as a release-skill step | keep | This sweep runs outside a release, so the step is still missing. |
| #572 round `surface` | keep | Waits on the ledger. |
| #579 last four audit findings | keep | The fix is still a downgrade. |

Reworded text for #333: "Held at the release sitting (Geoff, 2026-11-02, and again 2026-11-07: 'Hold
Node 24 for now'). Node 26 entered Active LTS on 2026-10-28 (nodejs/Release `schedule.json`), and
`actions/setup-node` installs any version, so nothing technical blocks it. The hold is Geoff's
decision. When it lifts, these move together: the Node floor (`package.json:7`), `@types/node`
(`^24.19.2` in the root, showcase and template), every `node-version: 24` in the engine workflows,
and the site workflows (`scripts/build/setup-overlay/.github/workflows/deploy.yml:21` and its
`check.yml`, `templates/waymark/.github/workflows/check.yml:16`)."

Each keep gains ` *(swept 2026-11-29)*`. Of 182 open items, 56 carry no stamp from the last 90
days, so a full sweep is due. This spec does not run it.

## File-list searches

`grep -rlI "@anthropic-ai/sdk"` outside `node_modules` and lockfiles: 15 files.

- Change: `package.json` (lines 205, 213, 263), `src/tests/unit/peer-deps.test.ts` (the title at
  line 57 and the assertion at line 62).
- No change: the two importers. Dismissed: `src/tests/unit/server-only-deps.test.ts`,
  `src/tests/unit/dist-sveltekit-app-import-boundary.test.ts`,
  `src/tests/integration/content-routes-tidy.test.ts`, the two packaged-skill references and their
  template copies (they say `npm install @anthropic-ai/sdk` with no version), the `s12` eval case,
  `BACKLOG.md`, and two old sweep records.

`grep -rlI "adapter-cloudflare"`: 21 files.

- Change, up to 10: `examples/showcase/package.json`, `examples/showcase/package-lock.json`,
  `templates/waymark/package.json` (through the bake), `BACKLOG.md` (the task's record lines, and
  #328 if its claim about the adapter's worker no longer holds),
  `skills/cairn-extending-a-site/references/debug.md:118` with its generated template copy,
  `.claude/skills/cairn-writing-engine-code/references/durable-gotchas.md:233` and `:257`, and
  `src/lib/vite/internal.ts` with its two tests.
- Dismissed, 11: the two `vite.config.ts` imports, `.github/workflows/e2e.yml` and
  `.github/workflows/test.yml` (history comments), `docs/architecture.md:7`, `ROADMAP.md:650`,
  `CHANGELOG.md` (old entries; the task adds a new one), two fixtures, and two eval setups.
- Outside the search: both `wrangler.jsonc` files change if `main` must go.

`grep -rlI "check:self-use"`, the nearest existing check: 7 files. A new registry row follows it into
5 of them: `scripts/checks/registry.mjs`, `package.json`,
`src/tests/unit/fixtures/check-names-base.json`, `src/tests/unit/gate-tier.test.ts`, and
`gate-tiers.md`. `src/tests/unit/check-registry.test.ts` does not name the check, and it also
changes: line 30 pins the set of names and line 75 the rows the fast lane never picks.

`grep -rnI -i "knip"`: 4 files besides the plan files, listed under "The dead-code tool". All four
change.

`templates/waymark/package.json` differs from the showcase's ranges on the two cairn packages,
which the showcase reaches through `file:`, and on `@axe-core/playwright` and `@playwright/test`,
which the bake prunes. Nobody edits the template by hand: `npm run emit:template` bakes it from
`examples/showcase`, and `npm run check:template` is that command's `--check`.

## The denials log

`~/.local/state/claude-denials.jsonl`, 178 lines, read for 2026-10-30 to 2026-11-29. Nothing was
refused for `knip`, `npm ls`, `npm update`, `npm dedupe`, `npm outdated`, `npm audit`, or
`npm install`. Three refusals bear on the tasks, and each has a plain form that runs:

- The worktree setup line piped to `tail` (2026-11-14). Run it bare.
- A `vitest` line piped to `grep` and `head` (2026-11-13). Redirect to a file and read the file.
- `npm run check --prefix` (2026-11-12). Run it from the directory.

The brief records a refused `npx -y knip@5`. As a devDependency, knip runs from `node_modules` and
fetches nothing.

## Minutes

`task-report --repo cairn-cms`, 2026-10-31 to 2026-11-30, 41 tasks: actual path median 167 minutes,
p90 246; actual over planned 0.4; CI wait median 46.4, p90 166.5; local gates median 10.9; fix
rounds median 2. Like tasks: #263 planned 130, actual 36; #264 planned 240, actual 43; #265
planned 95, actual 100; #266, a one-package bump, 46 minutes from open to merge with no score.

## Live sessions

`claude agents --json` on 2026-11-29: `dubplate-49` idle, `harness-corpus` busy, `cairn-cms-92`
busy (this session). No other session works in cairn-cms.

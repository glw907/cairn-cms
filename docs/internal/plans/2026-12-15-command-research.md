# Round `command`: research

Evidence for `2026-12-15-command-spec.md`, measured on `main` at `889575e6423cffe446be7786bdc4bee034bd38d5` on
2026-12-15. Probes ran in a scratch worktree at that commit after `cairn-build`'s setup command (`npm ci && npm ci
--prefix examples/showcase && (cd examples/showcase && npx svelte-kit sync)`, exit 0) and `npm run package` (exit 0).
"Excludes" means the pathspec `-- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md'
':!MIGRATION-NOTES.md' ':!*package-lock.json' ':!src/tests/unit/fixtures/gate-pages'`. Round `made-site` is
approved and has not launched: its amendment is open as #393, and none of its eleven tasks has a pull request. A
figure a `made-site` task changes is marked "after `<task>`" and is re-measured at launch (spec, "Launch").

## 1. The route's acceptance items, re-measured

The route ("Round 9: `command`", `route-rounds.md` lines 794 to 828) measured at `79d326bed` on 2026-11-17.

| Item | Command | Route's today | At `889575e64` |
| --- | --- | --- | --- |
| 1 | `node -e "console.log(Object.keys(require('./package.json').bin).join(' '))"` | `cairn-manifest cairn-audit cairn-guidance` | the same |
| 2 | `grep -c "no-restricted-imports" eslint.config.js` | `0` | `0`; `git grep -nE "node:(http\|child_process)" -- src/lib` prints nothing, so no importer outside `cli/` exists to break the rule |
| 3 | route: `grep -rl "site-facts" src/lib scripts examples skills docs .claude \| wc -l` | 8 under the first three folders, 7 under the rest | 87 with the route's command, most of them copies under `.claude/worktrees/`. Restated below |
| 4 | `cairn doctor --json` on the showcase | no command | no command; `ls src/lib/cli` fails |
| 5 | a `--help` test against recorded files | none | none |

Item 3 restated. The route's `grep -rl` reads every worktree, and a content grep misses the committed
`site-facts.json` files and the camelCase names. The round's command is:

```sh
{ git grep -lE "site-facts|siteFacts|SiteFacts" -- src scripts examples skills docs claude .claude \
    ':!docs/internal' ':!docs/decisions' ':!src/tests/unit/fixtures/gate-pages'; \
  git ls-files | grep site-facts; } | sort -u | wc -l
```

It prints 25 at `889575e64`. Every hit, and the task that changes it:

| Hit | Change |
| --- | --- |
| `src/lib/vite/{internal,assemble,bin,index}.ts` | `command-facts` deletes the writer, the build check, the summary clause, and the adapter-facts machinery: `ADAPTER_FACTS_VIRTUAL_ID` and its resolved id, the plugin's `resolveId` and `load` arms for it, `adapterFactsSource`, `parseAdapterFacts`, `AdapterFacts`, and `buildSiteFactsFromVite`. Nothing else calls them, and `command-doctor`'s loader evaluates the one value it needs with a virtual module of the loader, through `evalVirtual` |
| `src/tests/unit/vite-site-facts.test.ts` (14 tests) | `command-facts` deletes it: it covers deleted code only |
| `src/tests/unit/{vite-site-record,vite-verify-references,vite-manifest-dev-server}.test.ts` | `command-facts` rewrites the calls (section 16) |
| `scripts/checks/check-symbols-allowlist.mjs:43`, and six `dead-code-baseline.json` rows: `buildSiteFactsFromVite`, `checkSiteFacts`, `formatSiteFacts`, `siteFactsAbsentWarning`, `AdapterFacts`, `SiteFactsCheck` (`:71-81`) | `command-facts` deletes each with its code |
| `scripts/theme/conformance/{manifest.mjs,README.md}`, `scripts/theme/conformance.test.mjs`, `scripts/theme/conformance/src/content/.cairn/site-facts.json` | `command-facts` |
| `examples/showcase/src/content/.cairn/site-facts.json` | `command-facts`, with its `scaffold-exceptions.json` entry after `made-site-equal` |
| `scripts/build/starter-overlay/src/content/.cairn/site-facts.json` | moves to `scripts/catalog/demo-content/` in `made-site-delete`; `command-facts` deletes it |
| `skills/cairn-building-admin-screens/references/sidebar-and-access.md`, `skills/cairn-extending-a-site/references/{adopt-cairn,content-model,debug,tidy-and-ai-posture}.md`, `docs/admin/site-record.md` | `command-facts` cuts each step that commits the file |
| `.claude/skills/cairn-writing-docs/evals/site-cases/{s02-sidebar-and-roles,s15-adopt-and-migrate}.json`, `.claude/skills/cairn-build/references/admin-smoke-test.md` | `command-facts` (the task is Ask already, so the closeout carries none of them) |

Dismissed: `ROADMAP.md:2047` (a past round's plan), and `src/tests/unit/fixtures/gate-pages/release-body-v0.99.0-rc.3.md`,
a recorded release body.

The brief's "Verify before designing" list:

- `schema/cairn-doctor.schema.json` exists. `fix` is optional on every check (`:33`); `reason` is required for
  `skip` and `unknown` (`:23-24`). #550 adds the same `if`/`then` for `fail`.
- The three bins, their parsers, and who runs them are in section 4.
- "Evaluated through Vite" is in section 5.
- `files` ships `docs/admin`, and `npm pack --dry-run --ignore-scripts` lists `docs/admin/set-up-with-an-agent.md`
  (16.6 kB), `dist/audit/bin.js`, `dist/guidance/bin.js`, and `dist/vite/bin.js`. The page is 209 lines and opens
  with the deletion's banner, "The `cairn` command is being rebuilt inside the `@glw907/cairn-cms` package, and the
  commands on this page don't run until it ships." `cairn help agents` prints the page as shipped, banner and all.
  #407 sits under `## Won't do` with Geoff's reason (2026-11-30): "the one-page-per-reader rule governs the
  rebuild's guide". So the command carries no second, compact guide, and `release-1` rewrites the page.

## 2. What round `made-site` leaves behind

None of this exists at `889575e64`. The spec builds on each piece, and the launch confirms it (section 15).

| `made-site` task | What it leaves that this round reads |
| --- | --- |
| `made-site-wrangler` | `src/lib/scaffold/wrangler.ts`: `wranglerConfig(record, resources)`, with `resources` `{ workerName; authDatabase: { name; id }; mediaBucket }`. It writes `AUTH_DB` with `migrations_dir` into the package, `MEDIA_BUCKET`, `send_email` `EMAIL`, `ASSETS`, `observability`, `upload_source_maps`, the compatibility date, and the address, as serialized JSON with no comments. A record with no `deploy` throws a plain `Error` |
| `made-site-files`, `made-site-firsts` | `siteFiles(record, options)` returns `{ path, kind, text }` or `{ path, kind, source }`, kind `owner`, `shell`, or `generated`, with texts as string constants under `src/lib/scaffold/`. The generated `.github/workflows/check.yml` comes from today's setup overlay, which runs `npx cairn-guidance check` (`scripts/build/setup-overlay/.github/workflows/check.yml:28`). The owner's first `package.json` is written once; whether its scripts name `cairn-manifest` or `cairn-audit` is read at launch (section 15, row 6). `files` gains `sets` |
| `made-site-hook` | `src/lib/stock/hooks.ts`; the showcase's `hooks.server.ts` becomes a one-line shell. `@glw907/cairn-cms-dev` becomes an optional peer |
| `made-site-migrations` | the showcase's `AUTH_DB` `migrations_dir` reads `node_modules/@glw907/cairn-cms/migrations`; `migrations/` is gone |
| `made-site-admin` | the admin route files are shells over `stock/admin.ts` |
| `made-site-equal` | a test holds the showcase equal to `siteFiles`, both ways, through `examples/showcase/scaffold-exceptions.json` (one file per entry, each with a reason). The showcase's `check.yml` equals the generated text byte for byte, and `worker-configuration.d.ts` is regenerated (#711) |
| `made-site-publish` | `exports["./scaffold"]` over `src/lib/scaffold/index.ts`, with `siteFiles`, `shellFor`, and `wranglerConfig`, each `@beta`; ruling `scaffold-published-entry` |
| `made-site-writer` | `scripts/build/write-site.mjs <dir>` with `--new` and `--check`; `write-shells.mjs` is gone |
| `made-site-tools` | the tool builders write sites with `write-site.mjs --new`; `record-build.test.mjs` runs on such a site |
| `made-site-delete` | `bake-template.mjs`, `emit-template.mjs`, `starter-content.mjs`, `starter-manifest.mjs`, both overlays, `.cairn-template.json`, and the `emit-template` script are gone. The starter overlay's 14 files, `src/content/.cairn/site-facts.json` among them, move to `scripts/catalog/demo-content/` |
| records | `0011-site-files-returns-every-file-with-its-kind.md` and `0012-the-packaged-request-hook-holds-the-dev-gate.md`, so this round's records are 0013 and 0014 |

#393 amends `made-site` from its launch read: `shell.ts` exports `shellPaths(record)`, not a route table. Nothing
here reads either. Round `made-site` has closed when its closeout pull request has merged.

## 3. Searches

All `git grep` with the excludes unless a row says otherwise. Counts at `889575e64`; the launch re-runs each.

| Search | Count | Hits that change, by task |
| --- | --- | --- |
| `cairn-manifest([^-.a-z/]\|$)`, less `virtual:cairn-manifest` | 31 files outside `.claude`, 6 in it | `command-manifest`: `package.json:36,201`, `src/lib/vite/{bin,assemble,internal,index}.ts`, `src/lib/diagnostics/conditions.ts:252`, `examples/showcase/package.json:18`, `scripts/theme/conformance/manifest.mjs:38`, `scripts/theme/viewer/site.mjs:164`, `packages/cairn-cms-dev/src/media-seed/assemble.ts:3`, `skills/cairn-extending-a-site/{SKILL.md,references/*}` (9 files), `skills/cairn-building-admin-screens/references/sidebar-and-access.md`, `docs/admin/{is-it-working,site-record}.md`, `docs/architecture.md`, the eval setups `s08-public-routes.mjs:92` and `s09-component-with-island.mjs:24`. `scripts/build/{bake-template,starter-manifest}.mjs` and the bake test go in `made-site-delete`; `examples/showcase/scripts/record-build.test.mjs:63` is re-read after `made-site-tools`. `.claude` prose (`admin-smoke-test.md`, `durable-gotchas.md:101`, the eval cases `s02`, `s15`): closeout |
| `cairn-audit([^-.a-z/]\|$)` | 84 files outside `.claude`, 7 in it | `command-audit`: the bin and parser, `package.json:36,202`, `examples/showcase/package.json:22` (`check:cairn`), `scripts/checks/check-audit-pack.mjs:135-136`, `src/lib/diagnostics/conditions.ts:266,268`, `src/lib/public/cairn-public.css:45`, `claude/snippets/check-cairn.json:7`, `claude/agents/cairn-extension-reviewer.md:34`, the skills (`audit-rules.md`, `audit.md`, three `SKILL.md`, `checking-a-theme.md`, `public-routes.md`, `preflight.md`, `debug.md`, `daisyui-first.md`), `docs/admin/is-it-working.md:268,270`, `docs/architecture.md:62-65`, and the comments that name the tool: `src/lib/audit/**` (40 files), `src/lib/admin/**` (6), `src/lib/admin-toolkit/ListToolbar.svelte`, `scripts/checks/{audit-gate,check-admin-css-classes,check-invisible-craft,check-public-scope}.mjs`, `scripts/build/admin-css.input.css`, `src/types/culori.d.ts`. The eval case `S10-public-theme.json:41` greps a session's commands for `cairn-audit`: `command-audit`. `.claude` prose: closeout. Kept: the directive `cairn-audit-disable-next-line` and the file `cairn-audit.config.json`, which the pattern skips |
| `cairn-guidance([^-.a-z/]\|$)` | 15 files outside `.claude`, 4 in it | `command-guidance`: the bin, `src/lib/guidance/{check,install}.ts` (remediation lines `check.ts:210-211`), `package.json:36,203`, `examples/showcase/.github/workflows/check.yml:25`, the generated `check.yml` text in `src/lib/scaffold/` (after `made-site-files`), `claude/CLAUDE.md:1,32`, `claude/snippets/check.yml:25`, `scripts/checks/{check-package-files,check-errors}.mjs`, `scripts/build/build-guidance-hashes.mjs:2`, `skills/cairn-extending-a-site/{SKILL.md,references/preflight.md}`, `docs/architecture.md`, and the eval runner `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs:89`. `.claude` prose (`docs-register.md`, `evals/README.md`, `cairn-releasing/SKILL.md`): closeout |
| `"until": "command"` in `scripts/checks/errors.json` | 12 | 5 in `audit/config.ts` (`command-audit`), 4 in `guidance/bin.ts` (`command-guidance`), 1 in `vite/assemble.ts` (`command-manifest`), 2 in `vite/internal.ts` (`command-doctor`). The `console` rows for the three bins (`:49-51`) go with each bin. `guidance/bin.ts`'s `refusing to read outside the project directory` row keeps its reason and moves with the code, prefixed `cairn: ` |
| `no-restricted-imports` in `eslint.config.js` | 0 | `command-boundary` |
| `node:http\|node:child_process` under `src/lib` | 0 | none |
| `TOOL_CHECK_IDS\|tool-check-ids` | 2 files (`tool-check-ids.mjs`, `check-symbols.mjs`) | `command-ids` |
| the banner, `git grep -lF 'The \`cairn\` command is being rebuilt' -- docs skills plugins claude` less `docs/internal` | 21 files | none: `release-1` removes it |
| `.github/workflows` lines naming a bin | `design.yml:4,47`, `test.yml:85` (comments) | none: held files, logged by `command-audit` as a finding outside the task |

The spec's Retired rows run these patterns over the whole tree less `.claude`, `.github`, and history, lockfiles
included, and drop two kinds of line: `virtual:cairn-manifest`, and the literal `'cairn-manifest'`, which is the
Vite plugin's name (`internal.ts:186,324`, `vite-manifest-dev-server.test.ts:71`) and keeps it. The plugin's
messages prefixed `cairn-manifest: ` change to `cairn: `, the prefix `check:errors` accepts. At `889575e64` the
rows, which also catch a name before a period and a spawn by path (`dist/<dir>/bin\.js`), and count the docs
eval setups and cases that run a bin, print 76 (`cairn-manifest`, `vite`), 119 (`cairn-audit`, `audit`), and 51
(`cairn-guidance`, `guidance`); each lockfile names all three bins. Workflow steps run checks by script, so no workflow edit is needed: `test.yml:87` runs
`scripts/checks/check-audit-pack.mjs`, which keeps its name and spawns the new bin.

## 4. The three bins today

| Bin | Source | Parser | Runners | Tests |
| --- | --- | --- | --- | --- |
| `cairn-manifest` (`dist/vite/bin.js`) | `src/lib/vite/bin.ts`, 39 lines: `writeManifest`, then `writeSiteFacts`, one summary line, exit 0, 1, or 2 | `parseArgs` and `USAGE` in `src/lib/vite/assemble.ts:6-34`, `--help` only | the showcase's `cairn:manifest` script, which `e2e/home-fixture.ts:171` runs; `record-build.test.mjs:63`; `scripts/theme/conformance/manifest.mjs:38` and `scripts/theme/viewer/site.mjs:164` spawn `dist/vite/bin.js` | `vite-bin.test.ts` (4, three `it.skipIf(!built)` spawns) |
| `cairn-audit` (`dist/audit/bin.js`) | `src/lib/audit/bin.ts`, 42 lines | `parseArgs` and `USAGE` in `src/lib/audit/config.ts:332-392`: `--config`, repeated `--rule`, `--fail-on error\|advisory`, `--help` | the showcase's `check:cairn`; `scripts/checks/check-audit-pack.mjs:135` (run by `test.yml:87`); `claude/snippets/check-cairn.json` | `audit/config.test.ts` (9 parser tests at `:289`, 2 spawns at `:352`), `audit/fail-on.test.ts` (9) |
| `cairn-guidance` (`dist/guidance/bin.js`) | `src/lib/guidance/bin.ts`, 161 lines, parser and output in one file | `parseArgs` and `USAGE` in the bin: `install [--dry-run]`, `check [--strict]` | `check.yml` in the showcase and the setup overlay (`continue-on-error: true`); `claude/snippets/check.yml`; the eval runner `site-fixture.mjs:89` | `guidance/bin.test.ts` (9, five `it.skipIf(!built)` spawns) |

The `package` script ends `chmod +x dist/vite/bin.js dist/audit/bin.js dist/guidance/bin.js`. `knip.jsonc:23` lists
`src/lib/{vite,audit,guidance}/bin.ts!` as entries. `src/tests/unit/workers-env-reach.test.ts:101` walks every `bin`
entry, so it follows the map. No docs-gate check reads a command or a flag: `check-symbols.mjs` skips a token
with no `/` or dot (`:226-231`, `:272-277`), and `check-snippets.mjs` reads only `ts` and `svelte` fences. A page
that still names `npx cairn-manifest` passes every gate, so the tasks repoint each one by search.

## 5. "Evaluated through Vite"

The engine already evaluates a site's config through the Vite the site installs. `loadCairnBuild(cwd)`
(`src/lib/vite/internal.ts:464`) loads the site's Vite config with `loadConfigFromFile`, finds the
`cairnManifest()` options, and resolves the Vite root. `evalVirtual(source, root)` (`:104`) starts a nested server
from that config with the `cairnManifest` plugin stripped, then imports a virtual module through the SSR module
runner, so the site's aliases and `import.meta.glob` resolve as the build's do. `buildSiteFactsFromVite`
(`:726`) uses it to read `mediaBucketBinding`, `roles`, and `aiPosture` off the site's `cairn` adapter.

| Mechanism | Label | Source or probe |
| --- | --- | --- |
| `loadConfigFromFile`, `createServer`, `createServerModuleRunner` | assembled from documented pieces | Vite's JavaScript API page; in use by `cairn-manifest` today |
| The doctor reads `cairn.media.bucketBinding` this way | probed | in the scratch showcase, `buildSiteFactsFromVite({ configModule: '/src/site/cairn.config.ts' }, root)` returned `{ "version": 1, "mediaBucketBinding": "MEDIA_BUCKET" }` in 2,156 ms; `npx cairn-manifest`, two evaluations, took 9.48 s and left both files unchanged |
| SvelteKit's resolved options from the site's config | invented: the `vite-plugin-sveltekit-setup` plugin's `api.options` appears in Kit's source (`@sveltejs/kit/src/exports/vite/index.js:290-291`, `api: { options: svelte_config }`) and in no Kit docs page or type | probed on Kit 3.4.1 and Vite 8.4.0: after `loadConfigFromFile` and awaiting the plugin array, `api.options.csrf` printed `{"trustedOrigins":[]}` for the showcase, whose Kit config lives inside `sveltekit({...})` in `vite.config.ts` with no `svelte.config.js` |
| A JSONC reader for `wrangler.jsonc` | invented, after the Go tool's `stripJsonc` (`tool/internal/doctor/wrangler.go` at `79d326bed`) | wrangler's config allows comments and trailing commas; the engine has no reader (`grep -ril jsonc src/lib` prints nothing), and only `strip-json-comments` sits in the root lockfile, as a dev tool's dependency |

The Kit read is the least-proven assumption: it rests on a field Kit doesn't document. `command-doctor` pins it with
a test on the installed Kit in the loader, and `command-csrf` reports `unknown` with a reason when the field is absent, so a Kit change costs one
check's verdict, never a crash.

## 6. The doctor's checks after `made-site`

The Go doctor ran 13 checks (`tool/internal/doctor/check.go:166-180` at `79d326bed`, 3,043 non-test lines). Its
exit mapping (`tool/internal/spine/exit.go:16-19,113-138`, `result.go:95-101`) is the schema's: 0 OK, 1 WARNING
(a warning-severity fail), 2 CRITICAL (a blocker fail), 3 UNKNOWN (a check could not observe its input with no
fail, or no check ran). A skip and a note are OK. The doctor never writes `held`.

| Check | Go lines | Premise once `made-site` closes | This round | Expected on the showcase |
| --- | --- | --- | --- | --- |
| `config.site-record` | 52 | The record is checked by the build; the route target gives the check a second job, comparing `wrangler.jsonc` with what the record fixes | kept, widened: the record validates (`readSiteRecord`, `src/lib/site/record.ts:77`), and `wrangler.jsonc` holds each binding a site must carry, by name and kind, `AUTH_DB`'s `migrations_dir` in the package, and an address that is local or equals `deploy.publicOrigin`. Fixed names, which engine code reads: `AUTH_DB` (D1; `src/lib/auth/store.ts`), `EMAIL` (`send_email`; `CairnPlatformBindings['EMAIL']`, `src/lib/mail/send.ts:24`), `ASSETS` (the assets binding). Named by the adapter: the R2 media binding, `cairn.media.bucketBinding` (`src/lib/site/types.ts:92`), read through the loader and required only when the adapter declares media. Kinds and `migrations_dir` come from `wranglerConfig`'s output for the record | pass: `MEDIA_BUCKET` is the adapter's name and is in `r2_buckets` (`wrangler.jsonc:54`); `APP_DB` is an owner's addition; `http://localhost:4173` is local |
| `config.bindings` | 47 | `EMAIL` and `AUTH_DB` are bindings `wranglerConfig` writes | folds into `config.site-record` | - |
| `config.public-origin` | 115 | The Go rule fails when the wrangler value differs from the record, and the showcase's do (`http://localhost:4173`, `https://showcase.test`) | folds into `config.site-record`, where a local address passes | - |
| `config.migrations` | 88 | It compared the site's copied files with the package's; after `made-site-migrations` the site applies the package's folder, so `migrations_dir` is the whole fact | folds into `config.site-record`; no file listing, so no `file:` symlink to refuse | - |
| `config.media-bucket` | 45 | read `site-facts.json`; the adapter's binding is now part of what `config.site-record` compares | folds into `config.site-record` | - |
| `config.observability` | 27 | holds | kept | pass (`wrangler.jsonc:6`) |
| `config.site-config` | 42 | The site config has one path, `src/site/site.config.yaml` (`DEFAULT_SITE_CONFIG_PATH`, `src/lib/site/compose.ts:20`) | kept, through the engine's `parseSiteConfig` (`src/lib/nav/site-config.ts:269`) | pass: the showcase builds with it |
| `config.dependency-floors` | 376 | The Go check parsed three lockfile formats | kept, reading the ranges from the `@glw907/cairn-cms/package.json` the site resolves and each installed peer's `package.json` under `node_modules`, optional peers skipped; `unknown` with no `node_modules` | pass: `@sveltejs/kit` ^3.4.1, `svelte` ^5.59.2, `@cloudflare/workers-types` 5.20261202.1 installed (`examples/showcase/package.json:38,42,53`) |
| `config.csrf-trusted-origins` | 255 | The Go check scanned `vite.config.*` text for a literal | kept, through Kit's resolved options (section 5) | pass: `trustedOrigins` is empty |
| `config.no-referrer-blanket` | 200 | Ruling note "doctor-retirement, retire-2b" keeps it (`engine-rulings.md:289`). It reads code, where no evaluated value exists | kept: `src/hooks.server.ts` with comments and strings masked, and `static/_headers` | pass: the hook is a one-line shell, and there is no `static/` |
| `admin.mount-shape` | 91 | After `made-site-admin` the admin route files are shells, which `siteFiles` and the equality test define; the check never failed | dropped | - |
| `auth.role-wiring` | 133 | It text-scanned the hook for `createAuthGuard(` naming `runtime`. After `made-site-hook` the hook is a shell over `createSiteHandle`, which passes the runtime itself | dropped | - |
| `ai.posture-effective` | 288 | It fetched `<origin>/robots.txt`, a network request, in a round whose doctor runs local checks only | dropped from `doctor`; Question 2 | - |

The verdict is the first that applies: CRITICAL, then UNKNOWN, then WARNING, then OK (`exit.go:38-43`). So the
doctor runs six checks, and `cairn doctor --json` on the showcase prints verdict `OK`, exit 0. With
`EMAIL` removed from a copy's `wrangler.jsonc`, `config.site-record` fails as a blocker: exit 2, CRITICAL, with
`condition` `config.site-record-invalid` and a `fix`.

`config.site-record` raises one new condition, `config.site-record-invalid`, anchored at the existing heading
`docs/admin/is-it-working.md#validate-the-site-record`, so `check:readiness` passes. Its detail names each
difference. The other kept checks raise the conditions they raise today. Seven ids leave the live list for
`RETIRED_TOOL_CHECK_IDS`, so a page citing one still resolves until `release-1` rewrites it.

The loader's two failures today are plain `Error`s on `until` rows (`errors.json:39-40`). An owner fixes both, by
running the command in the site's folder or adding `cairnManifest()` to the Vite config, and record 0003 says "A
failure an owner or a site developer can fix is a `CairnError` with a registered condition and a remedy." So the
smaller form `wranglerConfig` took, a kept plain-`Error` row, isn't open here: that form is for an engine mistake.
`command-doctor` adds `config.vite-config-missing` and `config.manifest-plugin-missing` to
`src/lib/diagnostics/conditions.ts`, each anchored at the existing heading
`is-it-working.md#fix-what-the-error-message-names`, as `content.manifest-invalid` is, so `check:readiness` passes
with no page edit. `cairn manifest` prints the condition's text and exits 1; the doctor reports each check that
needs the config as `unknown` with that text as its reason.

## 7. Help texts

Written from the route target's command table ("The `cairn` command") and each bin's `USAGE` today, for an owner or
an agent in a terminal (Google style, the developer docs register). Each block's info string names its recorded
file under `src/tests/fixtures/cli-help/`. Every text ends with one newline. A task's root text is the final text
below with the lines of commands not yet built removed.

```text cli-help/root.txt
Usage: cairn <command> [options]

Check and maintain a cairn site.

Commands:
  doctor [<dir>]      Check that a site's folder is set up correctly.
  audit               Check the site's code against cairn's design rules.
  guidance <action>   Install or check the Claude Code guidance cairn ships.
  manifest            Write the site's content manifest.
  help [<topic>]      Print help for a command, or for agents.

Options:
  -h, --help          Print this help.

An unknown command exits 2.
Run cairn <command> --help for a command's options.
Run cairn help agents for the guide an agent follows to set up a site.
```

```text cli-help/audit.txt
Usage: cairn audit [--config <path>] [--rule <rule-id>]... [--fail-on <tier>]

Check the site's code against cairn's design rules. Run it in the folder that
holds the site's package.json.

Options:
  --config <path>     Read the settings from this file.
                      Default: cairn-audit.config.json.
  --rule <rule-id>    Run only this rule. Repeat it to run several.
  --fail-on <tier>    Fail on findings at this tier or above: error or
                      advisory. Default: error.
  -h, --help          Print this help.

Exit codes:
  0  No finding at or above the --fail-on tier.
  1  At least one such finding.
  2  The audit couldn't run, for example on an unknown option or rule id, or
     a bad config.

To silence a finding, put this directive in a comment just before it:
  cairn-audit-disable-next-line <rule-id> -- <reason>
A directive with no reason, or one that silences no finding, is reported as
an error-tier finding.
```

```text cli-help/guidance.txt
Usage: cairn guidance install [--dry-run]
       cairn guidance check [--strict]

Install or check the guidance cairn ships for Claude Code: its skills, its
review agent, and its CLAUDE.md fragment. Run it in the folder that holds the
site's package.json.

Actions:
  install     Copy the guidance into .claude/. Before it replaces a file that
              differs from the shipped copy, it saves the existing file as
              <file>.orig, unless that .orig already exists. Copy any change
              you still need from each .orig, then delete it.
  check       Print one PASS or FIX line for each of seven checks: the
              installed guidance, the CLAUDE.md import line, the check:cairn
              script in package.json, cairn-audit.config.json,
              .github/workflows/check.yml, the Tailwind build's exclusion of
              .claude/, and leftover .orig files. Then print recommendations
              and a count.

Options:
  --dry-run   With install, change nothing and print the files it would
              write, remove, and keep.
  --strict    With check, exit 1 when a line reports FIX.
  -h, --help  Print this help.

Exit codes:
  0  The action finished. install writes only under .claude/, and it exits 0
     even when it refuses a path or a write fails, so read its stderr.
     Without --strict, check exits 0 even when a line reports FIX.
  1  With --strict, check found a FIX line, or the run failed.
  2  A missing or unknown action, an unknown option, or an option used with
     the wrong action, such as --strict with install.
```

```text cli-help/manifest.txt
Usage: cairn manifest

Write the site's content manifest, src/content/.cairn/index.json, from its
content files. Run it in the folder that holds the site's package.json.

It keeps each listed entry's first-publish date. An entry that fails
validation gets no row, so its date is lost. It prints one line on stdout with
the entry count and how many changed, and names the first invalid entry.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Written, or already current. An invalid draft doesn't change this.
  1  An invalid entry that isn't a draft, with the manifest still written, or
     a run that failed, for example with no Vite config.
  2  An unknown option.
```

```text cli-help/doctor.txt
Usage: cairn doctor [<dir>] [--json]

Check that a site's folder is set up correctly. It reads cairn-site.json,
wrangler.jsonc, src/site/site.config.yaml, src/hooks.server.ts,
static/_headers, the installed packages, and the Vite config the site builds
with. It needs no credential and makes no network request of its own.

Arguments:
  <dir>        The folder that holds the site's package.json.
               Default: the current folder.

Options:
  --json       Print the report as JSON that follows the package's
               schema/cairn-doctor.schema.json.
  -h, --help   Print this help.

Exit codes follow the report's verdict, the first that applies:
  2  CRITICAL: a check found a problem that stops the site or sign-in.
  3  UNKNOWN: a check couldn't read what it needs, the folder isn't a cairn
     site, or an option is unknown.
  1  WARNING: a check found a problem that blocks nobody yet.
  0  OK: every check passed or didn't apply.
```

A builder writes the five files from this section with:

```sh
mkdir -p <dir> && awk '/^```text cli-help\//{split($2,a,"/"); f=a[2]; next} /^```$/{f=""; next} f{print > ("<dir>/" f)}' docs/internal/plans/2026-12-15-command-research.md
diff -r <dir> src/tests/fixtures/cli-help
```

`cairn help` prints `root.txt`; `cairn help <command>` prints that command's text; `cairn help agents` prints the
agent contract (section 1). An unknown command prints `cairn: unknown command '<name>'` and `root.txt` to
stderr and exits 2.

The texts went through `register-check` twice on 2026-12-15 (four gates, Opus readers). Both passes returned
"fix", and this section applies every factual and register finding of both. Two findings are defects the texts
now state plainly, which `command-guidance` keeps and logs under `## Findings outside the task`: `install` exits 0
when it refuses a path or a write fails, so a CI step can't see either; and `install` saves an `.orig` for any file
that differs from the shipped copy, edited or not, so `check --strict` fails after an upgrade. The second pass also
found that `docs-register.md`'s Names table still lists the hyphenated bins; the closeout edits it.

## 8. Ask-only globs and tiers

`claude-show-merge --ask-only glw907/cairn-cms` (exit 0) prints the auth paths, `migrations*/**`,
`examples/showcase/migrations*/**`, `templates/*/migrations*/**`, `**/hooks.server.ts`,
`**/preview/[[]token[]]/**`, `**/admin/signups/**`, `wrangler.*`, `scripts/checks/**`, `scripts/gate/**`,
`scripts/release/**`, `.github/workflows/**`, `.github/ci-green.json`, `.claude/**`, `CLAUDE.md`, and
`**/CLAUDE.md`. The last glob matches `claude/CLAUDE.md`, the fragment the package ships, so `command-guidance` is
Ask on that file alone too.

| Task | Tier | Why |
| --- | --- | --- |
| `command-frame` | ask | `scripts/checks/layers.json`, `errors.json` |
| `command-boundary` | show | `eslint.config.js` and tests |
| `command-facts` | ask | `scripts/checks/**`, `.claude/**` |
| `command-manifest` | ask | `scripts/checks/errors.json`, the eval setups under `.claude/**` |
| `command-audit` | ask | `scripts/checks/**`, `.claude/**` |
| `command-guidance` | ask | `scripts/checks/**`, `claude/CLAUDE.md`, `.claude/**` |
| `command-doctor` | ask | `scripts/checks/errors.json` |
| `command-site-record` | show | `src/lib/cli/doctor/**`, a new condition in `src/lib/diagnostics/conditions.ts`, and tests |
| `command-csrf` | show | `src/lib/cli/doctor/**` and tests; a diff past 400 lines turns it into an ask |
| `command-config-checks` | show | the same |
| `command-ids` | ask | `scripts/checks/**` |

No task edits a held file (`.github/**`, `scripts/release/**`), and no task touches a sign-in or data path.

## 9. Like tasks, by `task-report` and the task-score comments

`task-report --since 2026-12-07 --repo cairn-cms`: 59 scored tasks, actual over planned median 0.9, p90 2.0; CI
a session sat through, median 32.5 minutes; top failing step `Run the e2e suite` (28). Round `themes` (#374 to
#391): 1,200 planned, 1,623 actual minutes across 17 tasks.

| Kind | Tasks (planned, actual) | Used for |
| --- | --- | --- |
| A new module and a new entry, tests first | `stock-frame` (90, 80), `themes-shell` (75, 45) | `command-frame` 75, `command-doctor` 90 |
| A small config change with tests | `themes-rise` (35, 63, CI 21) | `command-boundary` 60 |
| A pure module with tests, no importers | `stock-probe` (75, 44), `stock-plugin` (75, 62), `themes-gallery-index` (75, 66) | `command-site-record` 60, `command-csrf` 60, `command-config-checks` 70 |
| A deletion with readers | `stock-delete` (90, 98), `themes-tools` (90, 138) | `command-facts` 90 |
| A repoint across importers | `themes-root` (50, 99), `themes-readers` (60, 58), `stock-entry` (75, 125), `themes-preview` (60, 104) | `command-manifest` 80, `command-audit` 90, `command-guidance` 90 |
| Checks and a script, Ask | `themes-gallery-schema` (60, 125) | `command-ids` 60 |

The repoints ran 58 to 125 against a cap of 90, so each removal task sits at or near the cap and carries a
search row that names every importer. The doctor's checks split three ways to stay under 400 lines each, the
Show limit. Total: 825 minutes.

## 10. Planning misses traced

From `gh pr view <n> --json body` for #374 to #391 and #393. No `made-site` task pull request exists yet, so the
launch reads theirs (section 15, row 2).

- `[file-list]` #381: `knip.jsonc` for a module no entry reaches. `command-frame` lists it; the bin entry
  `src/lib/cli/bin.ts!` reaches every later command.
- `[file-list]` #376, #384, #385: second-order readers (a gate map, render tests, a reader script). Each removal
  task runs its section 3 search and lists `src/tests/**` and the scripts that spawn a bin.
- `[file-list]` #377: unit tests missed in a reader list. Section 16 lists the tests test by test.
- `[file-list]` #378: a file matched by name outside the search. Section 3's patterns skip the directive and the
  config name on purpose and say so.
- `[stale-fact]` #376, #377, #385: Today figures measured before an earlier task, and a script that doesn't exist.
  Every "after" figure is re-measured at `<base>`, and every script a row names was run here (section 14).
- `[mechanism]` #391: a deletion broke a path that worked only because of it. `command-facts` row 3 builds the
  showcase and runs the plugin after the build check goes.
- `[estimate]` #374: CI minutes inside a small task. `command-boundary` carries 60, its like task's measured figure.
- `[conflict]` #382: `check-backlog` against a task that bars `BACKLOG.md`. No task here moves a path a placement
  names, apart from `command-facts` and the `.claude` eval cases, whose items the closeout rewords (section 12).
- `[ambiguous]` #374: a flaky visual retry. The pixel guard keeps `made-site`'s rule. `admin-shell-sidebar.spec.ts:165`
  retried in eight themes pull requests; a retry there with no admin diff is a finding outside the task.

## 11. The day's start conditions

- `claude-sessions --all`, cairn-cms rows working: `themes-chain-2` (the main checkout). No `made-site` session runs.
- `check-backlog --due` printed 11 lines, from `#487` (31 days) to `#211`: a full sweep is due.
- Denials log (`~/.local/state/claude-denials.jsonl`), cairn-cms rows since 2026-11-15: 34. Kills and `pkill` of
  processes a session didn't start (8), `claude stop` from a task session (3), editing a pull request's `unmet`
  figure (2), a `podman run` (1), classifier outages (9). No task here starts a server or stops a process it
  didn't start; the doctor rows run the command in the task's shell.

Scope (`cairn-judging-scope`): the charter already holds the command, "an assumed part of the cairn system", whose
"contract lives in the command (`cairn help agents` and each command's `--help`)" (`what-cairn-is-and-is-not.md`).
No task adds an export, an actor, or a seam; `doctor` drops three checks and adds one condition.

## 12. Backlog verdicts

Scoped sweep: milestone `setup design` and the On touch items this round's files match, by a fresh read-only
reader at `889575e64`.

| Item | Verdict | Evidence |
| --- | --- | --- |
| #550 | fold into `command-doctor`: wrap the two rules in `allOf`, the second requiring `fix` when `state` is `fail`, with a fixture of a bare fail | `schema/cairn-doctor.schema.json:23-24,33` |
| #304 | fold into `command-ids`: the generated `check.yml`, the showcase's copy, and `claude/snippets/check.yml` (held byte-equal by `packaging-guidance.test.ts:116`) gain `npx --no-install cairn doctor` after `check:cairn`; `setup` proves it green on a site `cairn new` made | no step in `examples/showcase/.github/workflows/check.yml:21-26` |
| #302 | reword, keep for `setup`: this round takes none of it. No doctor check reads Worker types, and a made site has no types file until `cairn new` writes one, so a `wrangler types --check` precheck fails there. Cut the `emit-template.mjs:208` and #551 clauses | section 14; made-site research section 5 lists the types file as a showcase exception |
| #549 | keep, moved to milestone `release`, which the route folds it into (`route-rounds.md:1153`). This round fixes the ids and the report form the recording captures | `is-it-working.md:27-38` quotes a hand-copied report |
| #274 | duplicate of #549 | #274's text names #549 |
| #553 | keep for `setup`: no loopback enters this round | port 49152 appears only in docs |
| #560 | reword, keep for `setup`: "until `cairn new` ships", since a `cairn` bin without `new` exists after this round | `run-gate.sh:270`, `grade.mjs:427,581` |
| #551 | folded into `made-site-wrangler`; that closeout archives it | made-site spec |
| #725, #721 | done by round `made-site` | its spec and closeout |
| #710 | reword to `cairn guidance check --strict`, placed on touch the guidance command's test, which `command-guidance` writes; a whole-site fixture is new lines | `guidance/bin.test.ts:95-133` |
| #720 | reword its title to `cairn audit` and add `config.ts:37`; keep on touch | the round deletes only `config.ts:317-392` |
| #531, #356, #405, #408, #423, #599 | reword the stale cites (`theme-contrast.ts:375`; `stand-in.mjs:373`, `scripted.mjs:378`; `credentials.md:29`; drop the `MIGRATION-NOTES.md:144-146` clause; the deploy workflow's text now in `src/lib/scaffold`; the dead-code count after `command-facts`), keep | the sweep's reads |
| #389, #393, #437, #402 | keep, placement moved to milestone `theme rounds`, which holds round `access` (`BACKLOG.md:21-24`): #389 names the credential files' risk class, #393 the keyring probe, and #437 the provider clients' base address, all `access-1`'s; #402 is a screen's height, `access-3`'s | `route-rounds.md:1013` |
| #461, #462, #463, #464, #468, #469, #470, #473 | keep under `setup design` for round `setup`: each is how `cairn new` runs its flow (the done screen's revoke list, the domain chooser, the App's name, a full-screen installer, the countdown's runner event, the plan stream's end, the HTTPS wait, the App install's scope) | their texts |
| #630 | keep, placed on touch `eslint.config.js`: the boundary rule is its mechanism, and its pattern would be new lines | unplaced today |
| #624, #730, #564, #749, #649, #555, #575, #411, #565, #552, #168, #706, #453, #355, #349, #400, #397, #422, #424, #619, #301, #329, #732 | keep: the round's edits in their files miss their lines | the sweep's reads |

A full sweep is due (section 11).

## 13. Decision records, drafted

The screen (`planning-a-system.md`) passed two choices, each a shape every later command copies (test 5). Screened
out: the ESLint rule (the route target fixes it); `cairn manifest` keeping its output (mechanical); the dropped
doctor checks (rulings, below); the JSONC reader (one module, replaceable in an hour); reading installed peers over
lockfiles (one check).

### 0013: Every `cairn` command runs through one frame

- Status: Accepted.
- Context: the route adds about 11,500 lines of commands across five rounds, and each copies the first command's
  shape.
- Decision: options were (1) one file per command that parses and prints for itself, as the three bins do today;
  (2) one bin, `src/lib/cli/bin.ts`, that reads the command name, loads `commands/<name>.ts` through a literal
  table of `() => import('./commands/<name>.js')` entries, and hands it the rest of the arguments. A literal
  specifier keeps `check:layers`, knip, and `workers-env-reach.test.ts` able to follow each command, as all three
  read `import()` calls with a string argument (`check-layers.mjs:4`, `workers-env-reach.test.ts:30`); (3) a CLI framework. We pick 2, because `node:util`
  `parseArgs` covers the options and a framework is a dependency every site installs. Each command module exports
  its `parseArgs` options, its help text, and a `run` function that returns an outcome: an exit code and the lines
  for stdout and stderr, or a value printed as JSON. `report/` alone writes to the streams and sets
  `process.exitCode`, never `process.exit`, so a piped stdout flushes. `-h` and `--help` print the help on every command. A usage error (an unknown command or option) prints the parse
  message and the help to stderr and exits 2, or 3 under `doctor`, whose schema gives 2 to CRITICAL. No
  usage error throws, so `scripts/checks/errors.json` lists none. Each command declares the code a failed run
  exits with: 1 for `manifest` and `guidance` and 2 for `audit`, as their bins do today, and 3 for `doctor`. The
  frame catches a throw the command didn't handle, prints its message on stderr with no stack, and exits with that
  code. A failure the person can fix names a
  registered condition and its remedy (record 0003). A command's help text lives in its module, and a test holds
  it equal to a recorded file.
- Consequences: a new command is one file in `commands/`, and `help`, `--help`, the usage error, and the exit code
  come free. A command's import cost lands only when it runs, so `cairn help agents` loads no Vite. Undoing it
  means a parser per command again.

### 0014: `cairn doctor` reads a site through the config it builds with

- Status: Accepted.
- Context: the Go doctor read TypeScript by pattern and a committed `site-facts.json`, because Go couldn't evaluate
  the site's config. The TypeScript command can.
- Decision: options were (1) keep a committed facts file the build writes; (2) parse `cairn.config.ts` and
  `vite.config.ts` as text; (3) load the site's Vite config with the Vite the site installs and evaluate what the doctor
  needs. We pick 3. One function in `src/lib/vite` loads the config once and returns the root, the
  `cairnManifest()` options, the Kit options, and the adapter's media binding, evaluated by a virtual module of the loader
  through `evalVirtual`. Its two failures, no Vite config and no `cairnManifest()`, are `CairnError`s under
  `config.vite-config-missing` and `config.manifest-plugin-missing` (record 0003). Kit's
  options come from the `vite-plugin-sveltekit-setup` plugin's `api.options`, which Kit does not document; a check
  that needs them reports `unknown` with a reason when the field is absent. `wrangler.jsonc` is read with a small
  JSONC reader in `src/lib/cli/doctor/`. A folder with neither `cairn-site.json` nor a `package.json` naming the
  engine is not a cairn site: no check runs, and the verdict is `UNKNOWN`. In a site whose Vite config won't load,
  the checks that read files alone still run, and each check that needs the config reports `unknown` with the
  load error as its reason.
- Consequences: `site-facts.json` and its build check go, and no file can drift from the adapter. A doctor run costs
  about two seconds of Vite start. A Kit release that renames the field turns one check `unknown` until the module
  follows.

Rulings `command-ids` adds to `docs/internal/engine-rulings.md`, in the `doctor-drop-*` form (`retire, 2026-12-15,
command spec`): `doctor-drop-admin-mount-shape`, `doctor-drop-auth-role-wiring`, and
`doctor-drop-ai-posture-effective`, each reopening on a recorded incident the missing check would have caught; and
`doctor-fold-site-record` (`reshape`), for `config.bindings`, `config.public-origin`, `config.migrations`, and
`config.media-bucket`.

## 14. Today checks run in this worktree

| Task, row | Command | Output |
| --- | --- | --- |
| every task, check guard | `node scripts/checks/run.mjs --list \| wc -l` | 49 |
| item 1 | the `bin` probe | `cairn-manifest cairn-audit cairn-guidance` |
| item 2 | `grep -c "no-restricted-imports" eslint.config.js` | 0 |
| item 3 | the restated search | 25 |
| `"until"` rows | `grep -c '"until": "command"' scripts/checks/errors.json` | 12 |
| `command-facts` 3 | `npx cairn-manifest` in the scratch showcase | `index.json: 30 entries, 0 changed; site-facts.json unchanged`, exit 0, 9.48 s |
| `command-doctor` 2 (the Kit titles) | the Kit probe of section 5 | `{"trustedOrigins":[]}` |
| `command-doctor` 2 (the adapter title) | `buildSiteFactsFromVite` on the scratch showcase | `MEDIA_BUCKET`, 2,156 ms |
| `command-frame` 3 | `npm pack --dry-run --ignore-scripts \| grep set-up-with-an-agent` | `16.6kB docs/admin/set-up-with-an-agent.md` |
| #302 | from the scratch showcase, `npx wrangler types --check --include-runtime=false` | exit 1, "Types at worker-configuration.d.ts are out of date" |
| every removal task | section 3's searches; the spec's three Retired rows | section 3's counts; 76, 119, 51 |
| `command-guidance` 3, `command-ids` 2 | the step command of section 17 on the showcase's `check.yml` and `claude/snippets/check.yml` | `{"run":"npx cairn-guidance check","continue-on-error":true}` for both |
| `command-doctor` 3 | the schema probe of section 17 | `true` |
| `command-ids` 1 | the literal-id count in `tool-check-ids.mjs` | 13 |

## 15. The launch re-measure

The launch runs each row against `origin/main` after `git fetch`, from a checkout of it. "At launch" is what the spec
builds on; a different output holds the launch for an amendment. Today's outputs ran on 2026-12-15 at `889575e64`.

| # | Command | Today | At launch |
| --- | --- | --- | --- |
| 1 | `gh pr list --repo glw907/cairn-cms --state merged --head worktree-made-site-closeout --json number --jq length` | 0 | 1 (read the closeout's real head if it differs) |
| 2 | `gh pr list --repo glw907/cairn-cms --state open --search "head:worktree-made-site-" --json number --jq length`; the same with `--state closed --search "head:worktree-made-site- is:unmerged"`; then each merged `made-site` pull request's `## Planning misses` and `## Findings outside the task` | 1 (#393); 0; none | 0; 0; every `[file-list]` miss traced into a task's `Files:` or dismissed in the amendment |
| 3 | `git ls-tree --name-only origin/main docs/decisions/ \| grep -cE '/00(11\|12)-'`; the same for `/00(13\|14)-` | 0; 0 | 2; 0 |
| 4 | in a checkout after `npm ci && npm ci --prefix examples/showcase && npm run package`, from `examples/showcase`: `node --input-type=module -e "const m=await import('@glw907/cairn-cms/scaffold');const r=JSON.parse((await import('node:fs')).readFileSync('cairn-site.json','utf8'));const w=JSON.parse(m.wranglerConfig(r,{workerName:'doctor',authDatabase:{name:'doctor',id:'doctor'},mediaBucket:'doctor'}));console.log(typeof m.siteFiles,typeof m.shellFor,Object.keys(w).includes('d1_databases'))"` | fails, no entry | `function function true`. If `wranglerConfig` returns an object rather than text, or takes another `resources` shape, the amendment rewrites section 17's placeholder call |
| 5 | in that checkout, from `examples/showcase`: `node --input-type=module -e "const {siteFiles}=await import('@glw907/cairn-cms/scaffold');const r=JSON.parse((await import('node:fs')).readFileSync('cairn-site.json','utf8'));for(const f of siteFiles(r,{}))if(f.text&&/cairn-(manifest\|audit\|guidance)\b/.test(f.text))console.log(f.kind,f.path)"` | no entry | `generated .github/workflows/check.yml`, and any owner's `package.json`; each path printed is in the removal task's `Files:` (`src/lib/scaffold/**`) |
| 6 | `git ls-tree --name-only origin/main scripts/build/write-site.mjs examples/showcase/scaffold-exceptions.json \| wc -l`; `git ls-tree origin/main scripts/build/bake-template.mjs scripts/build/setup-overlay \| wc -l` | 0; 2 | 2; 0 |
| 7 | `git show origin/main:examples/showcase/src/hooks.server.ts \| wc -l`; `git show origin/main:examples/showcase/wrangler.jsonc \| grep -c 'node_modules/@glw907/cairn-cms/migrations'` | 49; 0 | 1; 1 |
| 8 | section 1's item 3 search at `origin/main` | 25 | each hit in `command-facts`' `Files:`; `scripts/catalog/demo-content/src/content/.cairn/site-facts.json` among them |
| 9 | each search of section 3 at `origin/main`, and the spec's three Retired rows | section 3's counts; 76, 119, 51 | each hit inside the named task's `Files:` or dismissed |
| 10 | `node scripts/checks/run.mjs --list \| wc -l` | 49 | the figure the check guards read |
| 11 | `git show origin/main:scripts/checks/errors.json \| grep -c '"until": "command"'` | 12 | 12 |
| 12 | `git show origin/main:package.json \| node -p "Object.keys(JSON.parse(require('fs').readFileSync(0)).bin).join(' ')"` | `cairn-manifest cairn-audit cairn-guidance` | the same |
| 13 | `git show origin/main:scripts/checks/layers.json \| grep -c '"cli"'`; `git show origin/main:knip.jsonc \| grep -c 'bin.ts'` | 0; 1 | 0; 1 |
| 14 | `git show origin/main:.claude/skills/cairn-writing-docs/evals/setups/site/s08-public-routes.mjs \| grep -c chassis` | 3 | 0, as `made-site-admin`'s fold of #725 leaves it; otherwise `command-manifest` repoints `s08:92` in a setup that can't run, and the amendment says so |

## 16. Tests the round changes, test by test

Each ported test keeps its claim under the title named here, and each file's count of `it(` and `test(` moves with
it. In-process titles test the command's `run`; spawn titles live in `src/tests/unit/cli-dist-spawn.test.ts`.

| From | Tests | Ported titles |
| --- | --- | --- |
| `vite-bin.test.ts` `parseArgs` | 4 | 'cairn manifest: reads no arguments', 'cairn manifest: prints its help on --help', 'cairn manifest: exits 2 with the help on an unknown option', 'cairn manifest: exits 2 on a positional argument' |
| `vite-bin.test.ts` spawns | 3 | 'cairn manifest --help exits 0 from the packed bin and writes no manifest', 'cairn manifest exits 2 from the packed bin on an unknown option', 'cairn manifest exits 1 with the error on stderr, never a stack, when no Vite config is found' |
| `audit/config.test.ts` `parseArgs` | 9 | 'cairn audit: reads a bare invocation as the static audit', 'cairn audit: reads --config with its path', 'cairn audit: exits 2 with the help on an unknown option', 'cairn audit: exits 2 when --config has no value', 'cairn audit: exits 2 on the removed --rendered flag and norms subcommand', 'cairn audit: prints its help and runs no audit on --help', 'cairn audit: reads a single --rule', 'cairn audit: reads --rule repeated, in the order given', 'cairn audit: exits 2 when --rule has no value' |
| `audit/fail-on.test.ts` `parseArgs --fail-on` | 4 | 'cairn audit: reads --fail-on advisory and error', 'cairn audit: leaves the failing tier at error on a bare call', 'cairn audit: exits 2 on an unknown --fail-on value', 'cairn audit: exits 2 when --fail-on has no value' |
| `audit/config.test.ts` spawns | 2 | 'cairn audit --help exits 0 from the packed bin and runs no audit', 'cairn audit exits 2 from the packed bin on an unknown option' |
| `guidance/bin.test.ts` `parseArgs` and `USAGE` | 9 | 'cairn guidance: reads install with no options', 'cairn guidance: reads check with no options', 'cairn guidance: reads check --strict', 'cairn guidance: exits 2 on install --strict, naming that it applies only to check', 'cairn guidance: exits 2 with the help on an unknown action', 'cairn guidance: exits 2 with no action', 'cairn guidance: exits 2 with the help on an unknown option', 'cairn guidance: treats --help anywhere as help, before it reads the action', 'cairn guidance: its help names both actions and --strict' |
| `guidance/bin.test.ts` spawns | 5 | 'cairn guidance --help exits 0 from the packed bin and runs no action', 'cairn guidance exits 2 from the packed bin on an unknown action', 'cairn guidance check reports a missing tree and exits 0 without --strict', 'cairn guidance check --strict exits 1 on a missing tree', 'cairn guidance install writes the tree, and a second install reports it unchanged' |

So `command-manifest` names seven titles, `command-audit` fifteen, and `command-guidance` fourteen. Unchanged:
`fail-on.test.ts`'s five `exitCodeFor` tests and `config.test.ts`'s `loadConfig` tests, whose imports follow the
code.

| Other file | What happens |
| --- | --- |
| `vite-site-facts.test.ts` (14) | `command-facts` deletes it: every claim is about the deleted file |
| `vite-site-record.test.ts`, `vite-verify-references.test.ts`, `vite-manifest-dev-server.test.ts` | `command-facts` drops the `writeSiteFacts` and `buildSiteFactsFromVite` calls and the facts assertions; `command-doctor` tests adapter evaluation through its loader |
| `skill-references-compile.test.ts:91` | `CLI_INVOCATION_PREFIXES` follows each rename |
| `workers-env-reach.test.ts:101` | follows the `bin` map; `cairn` must reach no `workers-env` |

The spawn file joins the `unit-dist-spawn` project (`vitest.config.ts`) and fails, not skips, when
`dist/cli/bin.js` is missing, as `workers-env-reach.test.ts:91-95` does. So no task adds an `it.skipIf` line.

## 17. Task notes the spec points at

- `command-frame`: the pack proof packs the engine with `npm pack`, installs the tarball in an empty folder with
  `npm install --ignore-scripts --legacy-peer-deps`, and runs `npx --no-install cairn help agents` there. A
  `file:` link resolves to the repo root, so only a packed install shows that `files` ships the page.
- `command-boundary`: the fixtures run through ESLint's `lintText(code, { filePath })` with paths under
  `src/lib/stock/`, `src/lib/auth/`, `src/lib/vite/`, and `src/lib/cli/`, so no fixture file sits in a linted
  folder. The keyring package is `@napi-rs/keyring`.
- `command-facts`: the plugin's `buildStart` keeps the manifest verify and the record check; only the facts check
  goes. `formatManifestSummary` loses its facts clause.
- `command-doctor`, the text report, in the form `docs/admin/is-it-working.md:23-61` quotes. Each line opens with
  `PASS`, `FAIL`, `SKIP`, `INFO`, or `UNCHECKED`, two spaces, then a title and its detail after a colon. The
  registry's titles name a failure, so each check module declares a pass title and a skip title, as the Go checks
  did (`PassTitle`, `SkipTitle`, `check.go:15-20`), and a failing line uses its condition's title. A failure adds
  the block `<title> failed.` with `Why:`, `Fix:`, and `Docs:` lines, the link
  `https://cairn.pub/docs/admin/<docsAnchor>`. The last line counts: `<n> passed, <n> failed, <n> skipped, <n> info,
  <n> unchecked`. JSON writes `INFO` as `pass` with a `note` and `UNCHECKED` as `unknown`. A folder that isn't a
  cairn site prints `<dir> is not a cairn site: it holds no cairn-site.json and no package.json that names
  @glw907/cairn-cms` on stderr. The terminal view is round `access`'s.
- `command-doctor`, the schema probe for #550, which prints `true` today:

  ```sh
  node --input-type=module -e "import Ajv from 'ajv/dist/2020.js';import {readFileSync} from 'node:fs';const v=new Ajv.default({strict:false}).compile(JSON.parse(readFileSync('schema/cairn-doctor.schema.json','utf8')));console.log(v({schemaVersion:1,kind:'doctor',verdict:'CRITICAL',exitCode:2,dir:'/x',checkedAt:'t',checks:[{checkId:'config.site-record',state:'fail'}]}))"
  ```

- `command-site-record`: `deploy` is required by `schema/cairn-site-1.schema.json`, so the check calls
  `wranglerConfig` only on a record that validates. The call is `wranglerConfig(record, { workerName: 'doctor',
  authDatabase: { name: 'doctor', id: 'doctor' }, mediaBucket: 'doctor' })`. It takes each binding's kind, the
  fixed names, and `AUTH_DB`'s `migrations_dir` from the output, puts the adapter's media binding name in place of
  `MEDIA_BUCKET` (or drops that binding when the adapter declares no media), and compares names, kinds, the
  `migrations_dir`, and the address, so placeholder values never meet a comparison.
- `command-config-checks`: the ranges come from `node_modules/@glw907/cairn-cms/package.json`, the copy the site
  resolves. In the showcase it is a `file:` link to the repo root, whose `package.json` is the engine's, so the
  link gives the right ranges. A caret range `^X.Y.Z` passes an installed `A.B.C` when `A` equals `X` (or, for `X`
  of 0, `B` equals `Y`) and `A.B.C` is at least `X.Y.Z`, compared part by part as integers. Any other range skips,
  and so does a prerelease version, as the Go check did. `semver` stays a dev dependency.
- `command-guidance` and `command-ids`, the step command, run with the two file paths:

  ```sh
  node --input-type=module -e "import {parse} from 'yaml';import {readFileSync} from 'node:fs';for(const f of process.argv.slice(1)){const s=parse(readFileSync(f,'utf8')).jobs.check.steps;const i=s.findIndex(x=>x.run==='npm run check:cairn');console.log(JSON.stringify(s[i+1]))}" examples/showcase/.github/workflows/check.yml claude/snippets/check.yml
  ```

  It prints the step after `npm run check:cairn` in each file, so a comment can't satisfy it. The generated
  `check.yml` is held equal to the showcase's by `made-site-equal`'s test.
- `command-ids`: `scripts/checks/tool-check-ids.mjs` imports `CHECK_IDS` from `dist/cli/doctor/checks.js`, which
  `command-doctor` writes, so `check:symbols` gains `build: true` in `registry.mjs`. `RETIRED_TOOL_CHECK_IDS` gains
  the seven ids of section 6.

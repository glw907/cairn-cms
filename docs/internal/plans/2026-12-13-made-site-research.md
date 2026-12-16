# Round `made-site`: research

Evidence for `2026-12-13-made-site-spec.md`, measured on `main` at `f21ce17805e52d6dfe77066f2796857fc6eac5cf`
on 2026-12-13, in the worktree `made-site-spec` after `npm ci && npm ci --prefix examples/showcase && (cd
examples/showcase && npx svelte-kit sync)` (exit 0). "Excludes" means the pathspec `-- . ':!docs/internal'
':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md'`. Round `themes` is building while this
is written: #374 to #378 have merged, `themes-record` is open as #379, and eleven tasks have not built. A figure a
themes task changes is marked "after `<task>`" and is re-measured at launch (spec, "Launch").

## 1. The route's acceptance items, re-measured

The route ("Round 8: `made-site`", `route-rounds.md` lines 733 to 792) measured at `79d326bed` on 2026-11-17.

| Item | Command | Route's today | At `f21ce1780` |
| --- | --- | --- | --- |
| 1 | `node -p "Object.keys(require('./package.json').exports).includes('./scaffold')"` | no entry | `false`; `ls src/lib/scaffold` fails (`themes-shell` creates it) |
| 2 | the equality test | none | none; `write-shells.mjs` does not exist (`themes-shell` writes it) |
| 3 | `wranglerConfig` | none | none; the 10 files `git grep -l PUBLIC_ORIGIN -- src/lib` prints read the value at run time, and none writes `wrangler.jsonc` |
| 4 | `ls scripts/build/bake-template.mjs scripts/build/emit-template.mjs \| wc -l`; `git grep -l "cairn-template:exclude" -- examples scripts \| wc -l` | both exist | 2; 12 (10 showcase files, `emit-template.mjs`, its test) |
| 5 | `git ls-files examples/showcase/src/chassis \| wc -l` | 28 | 2 (`cairn.server.ts`, `dev-gate.ts`, since #371) |
| 6 | `ls examples/showcase/migrations \| wc -l`; `ls migrations \| grep -c sql`; `npm pack --dry-run --ignore-scripts 2>&1 \| grep -c 'migrations/.*sql'` | 4 showcase files, `0002_audit.sql` missing | 4; 5; 5. `migrations` is already in `files` |

The brief's "Verify before designing" list:

- The request hook is `examples/showcase/src/hooks.server.ts` (49 lines): `createAuthGuard({ runtime })`, or under
  `__CAIRN_DEV_BUILD__ && devBackendOptIn()` a cached dynamic `import('@glw907/cairn-cms-dev')` that calls
  `devBackendHandle({ runtime, content: devBackendContent() })`. Two exclude pairs fence the content option.
- The admin mount is `src/chassis/cairn.server.ts` (46 lines): `createCairnAdmin({ runtime, tidyClient })`, with a
  dev-gated `tidyClient` stub that imports `createFakeAnthropic` dynamically. `routes/admin/+layout.server.ts`
  (`admin.shellLoad`) and `admin/[...path]/+page.server.ts` (`adminLoad`, `adminActions`) re-export it through
  `#chassis`. `admin/+layout.svelte` (23) mounts `CairnAdminShell` and imports `../../../.cairn/admin.css`;
  `admin/[...path]/+page.svelte` (23) mounts `CairnAdmin` with `#site/cairn.config.js`'s `rendering`;
  `admin/+error.svelte` (41) holds the admin's 403 and 404 copy over `EmptyState`.
- The dev gate is `src/chassis/dev-gate.ts` (69 lines): `devBackendOptIn()` reads `CAIRN_DEV_BACKEND === '1'` from
  `cloudflare:workers`' env or `process.env`; `devBackendContent()` (exclude-fenced) reads `CAIRN_DEV_CONTENT`. Its
  header explains the define must be named at each call site: "Exporting one shared `const devBackendEnabled` from
  here does NOT work."
- `@glw907/cairn-cms-dev` is `packages/cairn-cms-dev`, a workspace with a peer on `@glw907/cairn-cms` and a
  `file:../..` dev dependency on it. The engine's `package.json` names it nowhere. `src/lib/vite/internal.ts:254`
  puts both packages in `ssr.noExternal`.
- `check:chassis-boundary` checks only that no showcase file reaches into `src/chassis` past its two seams; it does
  not read the template build. `check:route-reexports` exempts `routes/admin/+layout.server.ts`
  (`check-route-reexports.mjs:16`); its header's claim that the hook is exempt is stale, since the walk never reaches
  `src/hooks.server.ts`.
- What reads the bake now: nothing runs `bake-template.mjs`'s CLI. Its exports reach `home-fixture.ts`,
  `record-build.test.mjs`, `starter-build.test.mjs`, and `theme-fixture*.mjs` (section 4).

## 2. What round `themes` leaves behind

Nothing below exists on `main` at `f21ce1780`. This round builds on each piece; the launch check confirms each.

| Themes task | What it leaves that this round reads |
| --- | --- |
| `themes-record` (#379, open) | `cairn-site.json` gains an optional `theme` key, read as `waymark`; the showcase's record names `waymark`; `virtual:site-config` exports it |
| `themes-shell` | `src/lib/scaffold/shell.ts` exports `shellFor(route, record)` over a table of shells and a per-theme view table; `scripts/build/write-shells.mjs <site> [--check]` writes each row from the site's record, importing from `dist`; `layers.json` gains `scaffold` above `themes`; record `0010-themes-reach-a-site-through-shells.md`. The route target's signature is `shellFor(route, record, taken)`; `taken` arrives with round 10 |
| `themes-waymark` | `src/lib/themes/waymark/**` (39 files); the showcase's `src/theme/` becomes tracked shells (record 0010's five: `theme.css`, `site.css`, `icons.ts`, `directives/renderers.ts`, `directives/islands/registry.ts`); every `theme:lay-in` call goes; `layTheme` writes the record's key and shells for a package theme |
| `themes-pennant` | `src/lib/themes/pennant/**`; top-level `themes/` gone; the Pennant e2e server builds its copy by the record's key and `write-shells.mjs` |
| `themes-chrome`, `themes-pages`, `themes-preview` | the layout, error, home, entry, archive, and preview page routes become `shellFor` rows; `git grep -h "#theme/components" -- examples/showcase/src` goes from 7 to 0. Themes leaves `hooks.server.ts`, `routes/admin/**`, and the sign-up page alone (`themes-shell` row 4) |
| `themes-gallery-*` | the catalog lists package themes; sets keep `release` and their archives "until round `made-site`" (themes spec, `themes-gallery-index`) |
| `themes-tools` | deletes `lay-in.mjs`, `theme-names.mjs`, `strip-lay-in.mjs` and their tests, the `app.html` markers, and the two lay-in entries of `test:emit`; `test:theme-fixture` loses `--theme-dir`; `design.yml`'s comment above `test:theme-fixture` still names "the emitted template" |

`stripLayIn` has three importers today (`bake-template.mjs:10`, `theme-fixture-copy.mjs:11`, `theme-fixture.mjs:54`);
after `themes-tools` none remains, so the bake loses that step.

The themes spec hands this round, by name: the request hook, `siteFiles`, a published `scaffold` entry, and
`sets/**` (Non-goals); the sign-up page stays a showcase route and `shellFor` stays internal until `scaffold` is
published (Departures); and the `.claude/**` lines it defers to its own closeout.

## 3. Searches

All `git grep -lE <pattern>` with the excludes. Counts at `f21ce1780`; the launch re-runs each.

| Search | Count | Hits that change, by task |
| --- | --- | --- |
| `devBackendOptIn\|devBackendContent` | 5 | `chassis/{cairn.server,dev-gate}.ts`, `hooks.server.ts`, `lib/fixtures/test-routes.server.ts` (hook); `skills/cairn-extending-a-site/references/adopt-cairn.md` (hook) |
| `#chassis/` | 18 | `hooks.server.ts`, `lib/fixtures/test-routes.server.ts`, `packages/cairn-cms-dev/README.md:25` (hook); `routes/admin/+layout.server.ts`, `admin/[...path]/+page.server.ts`, `examples/showcase/package.json` (the `#chassis/*` import), `scripts/checks/{check-chassis-boundary,check-route-reexports}.mjs`, `check-chassis-boundary.test.ts`, `skills/cairn-building-admin-screens/references/admin-mount.md`, the eval setups `s04`, `s12` (admin); `scripts/build/bake-template.mjs:170` and its test (admin deletes a bake test it breaks; the rest goes in delete). Dismissed: four frozen `e2e/fixtures/home-base-routes/*.fixture` files |
| `src/chassis` | 36 | `app.d.ts`, `skills/cairn-styling-public-pages/references/checking-a-theme.md` (hook); `vite.config.ts:13`, `capture-surfaces.mjs:18` (#725), the scan roots in `check-invisible-craft.mjs:57,70`, `check-leaks.mjs:206,481`, `gate-table.json:236`, `public-scope.config.json:3`, `template-radius-literals.test.ts:18` and the tests of those checks, `check-chassis-boundary.mjs`, `skills/cairn-building-admin-screens/references/{admin-mount,sidebar-and-access}.md`, `skills/cairn-extending-a-site/references/{adopt-cairn,tidy-and-ai-posture}.md`, the eval files `s08-public-routes.mjs`, `S08-public-routes.json`, `S10-public-theme.json`, `s12-tidy-and-posture.json` (admin); `bake-template.mjs:175` and its test (delete). Dismissed: `src/lib/audit/config.ts`, `src/tests/unit/audit/**` (5 files), `guidance/check.test.ts`, `scripts/theme/fixtures/waymark-theme-9a193ca.css`, which name an existing site's `src/chassis/tokens.css` as a fixture or default (#367's finding); `.claude` prose (`cairn-build/SKILL.md`, `gate-tiers.md`, `docs-register.md`, `durable-gotchas.md`), closeout |
| `CAIRN_DEV_BACKEND` launchers under workerd | 4 files | `playwright.config.ts:64,71,88` (the main, empty, and Pennant servers), `capture-surfaces.mjs:313`, `theme-fixture.mjs:165` and its template arm (hook: each passes `--var CAIRN_DEV_CONTENT:fixtures` where it relies on fixtures today; the empty server already passes `empty`). Pages that document the flag: `packages/cairn-cms-dev/README.md`, `adopt-cairn.md`, `checking-a-theme.md`, `log-events.md` (hook). `npm run dev` runs under Node, where unset now means the working tree |
| `chassis-boundary` | 10 | `test.yml:92`, `package.json:59`, `registry.mjs:103-109`, the check and its test, `check-form.test.ts` (a `SKIP` naming `made-site-3`), `check-idioms.mjs` and its test, `check-names-base.json` (a recorded base, dismissed), `setup-overlay/README.md` (admin, which deletes the check with the chassis) |
| `cairn-template:exclude` | 14 | 14 `exclude-start` lines in 10 showcase files: `app.d.ts` 1, `chassis/dev-gate.ts` 1, `hooks.server.ts` 2 (hook); `tsconfig.json` 1 (equal); `site/cairn.config.ts` 4, `site/site.config.yaml` 1, `vite.config.ts` 1, `vitest.config.ts` 1 (delete); `wrangler.jsonc` 1 (migrations); `README.md` 1 is prose. Plus `emit-template.mjs`, two tests, `ROADMAP.md` |
| `emit-template\|emitTemplate\|stripMarkedBlocks` | 19 | section 4 |
| `bake-template\|stripLayIn` | 12 | section 4 |
| `starter-overlay` | 9 | `catalog.yml:19,30` (delete, held), `demo.mjs:181`, `viewer/site.mjs:175`, `conformance.test.mjs:236`, `conformance/README.md`, `viewer-waymark.test.mjs:20`, `workflow-yaml.test.ts:655`, `registry.mjs`, `emit-template.mjs` (delete, which moves the content) |
| `setup-overlay` | 8 | `record-build.test.mjs:19`, `check-symbols.mjs:358-366` and its test, `plugin-manifests.test.mjs`, `workflow-yaml.test.ts:506-507` (tools); `scripts/gate/record.mjs:32` `RERUN_PATHS`, `gate-record.test.ts:143`, `.gitattributes:13` (delete) |
| `examples/showcase/migrations\|migrations_dir` | 11 | `wrangler.jsonc`, `.gitattributes` (migrations); `docs/admin/is-it-working.md`, `skills/cairn-extending-a-site/references/{admin-access,adopt-cairn,draft-preview,second-sign-in-group}.md` (migrations, each read for a site's own `migrations/` copy); three eval setups and `cairn-build/SKILL.md` (closeout) |
| `createAuthGuard(` in `skills docs/admin` | 4 | `admin-mount.md:119`, `custom-screen.md:168`, `adopt-cairn.md:89`, `cloudflare-access.md:113`: each tells a site to edit its hook, which becomes a shell (hook) |
| `write-shells\|shellFor` | 0 | unlanded; after `themes-preview`, re-measured at launch |

## 4. The template build and its readers

From the first subagent's report, spot-checked.

- `emit-template.mjs` (282 lines) copies the showcase, drops `.cairn-template.json`'s paths, rewrites the engine
  specs, strips marked blocks, lays the starter overlay over the content, and regenerates Worker types. Runners:
  `package.json:90`, `bake-template.mjs:9`, `theme-fixture.mjs:337` (the template arm, run by `design.yml:66`),
  `.claude/skills/cairn-writing-docs/evals/site-fixture.mjs:87`, `e2e/home-fixture.ts:7` (imported by
  `site-visual.spec.ts:13`), `record-build.test.mjs`, `starter-build.test.mjs`. `viewer/site.mjs:10` imports
  `stripMarkedBlocks` and reads `.cairn-template.json` (line 136) to turn the showcase into a demo site.
- `bake-template.mjs` (362) wraps the emit and writes a site README, a `scripts/dev.mjs` shim, and `.claude`
  guidance. No script, row, or workflow runs its CLI.
- `starter-content.mjs` (103) holds test helpers for the overlay; `starter-manifest.mjs` (40) is a manual
  regenerator. Neither has a runner.
- `setup-overlay/` holds `.mcp.json`, `.claude/settings.json`, `.github/workflows/{check,deploy}.yml`,
  `src/site/record.test.ts`, `README.md`: the files a fresh site gets. `src/lib` reads none of it.
- `starter-overlay/` holds the starter content: 3 pages, 1 fragment, 7 posts, `.cairn/{index,site-facts}.json`, one
  image. `demo.mjs:181` uses it as the catalog demo's content whenever a kind has no set.
- Registry rows: `test:emit` (`registry.mjs:337-344`) runs the five `scripts/build/*.test.mjs`, four theme tests,
  and the two docs-eval runner tests; `check:showcase-unit` runs `record-build`, `starter-build`, and
  `adapter-strip` through the showcase's marker-fenced `vitest.config.ts` include; `check:chassis-boundary`
  (`registry.mjs:103-109`). Workflow steps: `test.yml:83` (`test:emit`), `test.yml:92` (`check:chassis-boundary`),
  `test.yml:124` (showcase unit), `design.yml:66` (`test:theme-fixture`), `catalog.yml:19,30` (path filters).
- `run-site.test.mjs` tests the eval runner's argument parsing and logs; no registered test calls
  `buildSiteBase`, so the eval setups that patch chassis files fail only when someone runs the evals.
- The template arm of `test:theme-fixture` packs the engine and the dev package, emits a site, builds it under two
  themes, and serves it under `wrangler dev`. It is today's one proof that a site made outside the repo builds from
  the tarballs. `theme-fixture.mjs:350` regex-edits the emitted hook to `devBackendHandle({ runtime, content:
  'fixtures' })`, which breaks once the hook is a shell.

## 5. The showcase by kind, and the equality table

From the second subagent's report: 452 tracked files. Showcase's own 366 (327 under `e2e/`, 5 `scripts/`,
`README.md`, `playwright.config.ts`, `migrations-app/`, 17 test and demo route files, 12 `src/lib` files,
`.cairn-template.json`, `package-lock.json`); owner's 36 (30 content files, `src/site/{cairn.config.ts,
site.config.yaml, overrides.css, theme-options.css}`, `cairn-site.json`, `wrangler.jsonc`); shells 15 (14 route
files and `src/params.ts`); generated 18; ambiguous 17. There is no `svelte.config.js`.

Route files that are not shells today: `+layout.svelte`, `(site)/+layout.svelte`, `+error.svelte`, the entry,
archive, and preview pages (themes turns these into shells), and `admin/+layout.server.ts`, `admin/+layout.svelte`,
`admin/[...path]/+page.svelte`, `admin/+error.svelte`, plus `admin/[...path]/+page.server.ts`, a re-export from
`#chassis` (this round).

The spec drafts each generated or ambiguous file's place for `made-site-files`, `made-site-firsts`, and
`made-site-equal`:

| Path | Kind in `siteFiles` | In the showcase |
| --- | --- | --- |
| `src/app.html`, `src/admin.css`, `.gitignore`, `.prettierrc`, `.prettierignore`, `.gitattributes`, `cairn-audit.config.json`, `tsconfig.json` | generated (`made-site-files`) | byte-equal; `tsconfig.json`'s marked comment goes |
| `vite.config.ts` | generated | byte-equal: the text keeps `resolve.dedupe: ['@sveltejs/kit']`, harmless in a registry install and needed by a linked one (#716), and drops the showcase's explicit `server.fs.allow`, since Vite's default allows the workspace root, which `searchForWorkspaceRoot` finds at the repo root by its `workspaces` field (documented, Vite "server.fs.allow"; unprobed here); its marker pair goes |
| `src/app.d.ts` | generated | byte-equal once `made-site-hook` drops the fenced `CAIRN_DEV_CONTENT` member |
| `.github/workflows/check.yml`, `.github/workflows/deploy.yml` | generated, from the setup overlay | byte-equal: the showcase's `check.yml` gains `npm run test:unit` and loses its `push` trigger (3 hunks today); `deploy.yml` is added, inert under `examples/` |
| `src/hooks.server.ts`, `src/params.ts`, every route shell | shell | byte-equal |
| `package.json`, `vitest.config.ts`, `src/site/record.test.ts`, `cairn-site.json`, `src/site/{cairn.config.ts,site.config.yaml,overrides.css,theme-options.css}`, `wrangler.jsonc`, `README.md`, `.mcp.json`, `.claude/settings.json` | owner's, written once (`made-site-firsts`) | never compared. `package.json` departs from the route target's generated "`package.json` scripts": round 10's `update` merges scripts into the owner's file. `record.test.ts` is the owner's because the showcase's record names `https://showcase.test` and its `wrangler.jsonc` `http://localhost:4173` |
| `worker-configuration.d.ts`, `src/content/**`, `e2e/**`, `scripts/**`, `migrations-app/**`, the test and demo routes, `src/lib/**`, `playwright.config.ts`, `package-lock.json` | none | on the exceptions list, one file per entry |

The exceptions list is `examples/showcase/scaffold-exceptions.json`, which lists itself: an array of `{ "path",
"reason" }`, one file each, no folder and no pattern. No shell and no path `siteFiles` generates may appear on it.
The equality test, `write-site.mjs` (which skips each entry in write mode and in `--check`, and never overwrites a
listed path), and `check-stable-source.test.ts` (in place of `.cairn-template.json`'s excludes) import it.

## 6. Probes and reads behind the mechanisms

- **Today's fold.** `npm --prefix examples/showcase run build` (exit 0), then from `examples/showcase`
  `npx wrangler deploy --dry-run --outdir=<scratch>` (exit 0) and `grep -rlF --exclude='*.map' -f
  ../../scripts/checks/dev-fold-markers.txt <scratch> | wc -l`: `0`. The same commands are `e2e.yml:58-76`, with the
  flagged-build self-test at lines 122-131.
- **The define inside the package.** Unprobed. Vite documents `define` as statically replaced during build; the
  engine is in `ssr.noExternal` (`internal.ts:254`), so the site's build transforms `dist/stock/*.js`. Whether the
  fold drops a dynamic import named inside a package module is what `made-site-hook` proves first.
- **The dev package's types.** The engine builds before the dev package, whose declarations import
  `@glw907/cairn-cms/internal` from the engine's `dist`. A typed static reference from `src/lib` to the dev package
  is a build cycle. The hook task declares the members it calls as a local type and casts the dynamic import.
- **Content modes.** `devBackendHandle` throws on `content: 'repository'` (its default) under workerd
  (`handle.ts:103-106`). The showcase's e2e server runs under `wrangler dev` with `--var CAIRN_DEV_BACKEND:1`
  (`playwright.config.ts`) and relies on `devBackendContent()` returning `'fixtures'`; the empty-site server passes
  `--var CAIRN_DEV_CONTENT:empty` (line 71).
- **Migrations.** `diff examples/showcase/migrations/0000_auth.sql migrations/0000_auth.sql`: the package's copy
  adds ten trailing comment lines (lines 25 to 34) and no statement. `0001`, `0003`, `0004` are byte-equal. In a
  scratch site with wrangler 4.171.0, `wrangler d1 migrations apply AUTH_DB --local` from the showcase's four
  files applied four; repointing `migrations_dir` at a copy of the package's folder, `migrations list` printed only
  `0002_audit.sql`, and `apply` applied it alone, leaving `d1_migrations` with five names. A fresh scratch site whose
  `node_modules/@glw907/cairn-cms` links to the showcase's own `file:` symlink applied all five from
  `node_modules/@glw907/cairn-cms/migrations`. Wrangler tracks applied migrations by file name, so a database that
  applied the showcase's copies gains only the audit table. Nothing in the repo applies a migration remotely
  (`git grep -n "migrations apply" -- .github examples scripts`: only the setup overlay's `deploy.yml:29`, which a
  made site runs).
- **Record 0009.** Its option 2, a hook-written script, was passed over only because the hook wasn't packaged.
  With fixed names the script is already constant, so moving it into the hook would gain nothing. The option does
  not reopen.
- **A site that customizes its guard.** Four skill pages tell a site to edit `hooks.server.ts` (section 3). Once
  the hook is a shell, that site replaces the shell with its own file and keeps the dev gate through
  `createSiteHandle({ guard })`.

## 7. Ask-only globs

`claude-show-merge --ask-only glw907/cairn-cms` (exit 0) prints the list the themes research gives: the auth paths,
`migrations*/**`, `examples/showcase/migrations*/**`, `**/hooks.server.ts`, `**/preview/[[]token[]]/**`,
`**/admin/signups/**`, `wrangler.*`, `scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`,
`.github/workflows/**`, `.github/ci-green.json`, `.claude/**`, `CLAUDE.md`. The list lives in the workstation script
(`ASK_ONLY`, line 133). No glob covers `src/lib/stock/{hooks,admin}.ts` or `src/lib/sveltekit/dev-gate.ts`, so once
the hook, the admin mount, and the gate live there a later Show task could change them. The same gap holds in
`cairn-build`'s risk classes.

## 8. Like tasks, by `task-report` and the task-score comments

`task-report --since 2026-12-07 --repo cairn-cms`: 47 scored tasks, actual over planned median 0.8, p90 1.8;
median CI wait a session sat through 32.5 minutes; lock wait 468.8 minutes across 53 pull requests; top failing
step `Run the e2e suite` (20).

| Kind | Tasks (planned, actual) | Used for |
| --- | --- | --- |
| `auth-data` move with a live smoke | `stock-move-endpoints` (90, 280), `fixes-token` (90, 60), `fixes-origin` (70, 76), `fixes-stale` (90, 165) | `made-site-hook` 90, `made-site-admin` 90 |
| Small `auth-data` change, no new module | `fixes-hold` (75, 40), `fixes-ci` (60, 45) | `made-site-migrations` 60 |
| A pure module with tests, no importers | `stock-plugin` (75, 62), `stock-probe` (75, 44), `stock-route-prep` (60, 55), `themes-rise` (35, 63, CI 21) | `made-site-wrangler` 55 |
| A builder over many texts, tests first | `stock-frame` (90, 80), `stock-routing` (90, 65) | `made-site-files` 75, `made-site-firsts` 75 |
| A repoint across importers | `themes-root` (50, 99), `themes-readers` (60, 58), `themes-modes` (60, 87), `stock-entry` (75, 125) | `made-site-equal` 90, `made-site-writer` 80, `made-site-tools` 90 |
| A deletion with readers and a held file | `stock-delete` (90, 98) | `made-site-delete` 85 |
| New exports on the surface | `stock-frame` (90, 80) | `made-site-publish` 60 |

The repoints ran long when an importer was missed (`themes-root`, `stock-entry`); each task here names its
searches in section 3.

## 9. Planning misses traced

`gh pr view <n> --json body` for #359 to #371 and #374 to #379. `[file-list]` misses and where this spec answers:

- #361: deleting tests changed `test:emit`, a check-guard line. `made-site-admin` and `made-site-delete` name
  `test:emit` and `check:chassis-boundary` in their check-guard rows, and the hand-kept registry counts (#732).
- #366: `src/types/**` and the dev package's config. `made-site-hook`'s `Files:` names `packages/cairn-cms-dev/**`
  and `src/types/**`.
- #367, #368, #369: importers of moved files (`scripts/{theme,catalog,build,lab}/**`, e2e fixtures,
  `package-lock.json`). Each task's `Files:` comes from section 3; `made-site-hook` names `scripts/lab/**` for
  `theme-fixture.mjs:350`.
- PR #376: the gate's e2e map and the copy script. `made-site-writer` names `scripts/checks/**` (`gate-tier.mjs`) and
  `examples/showcase/e2e/**` (`pennant-copy.mjs`).
- #377: three unit tests missed in a reader list. Every task names `src/tests/**`.
- #378: an overlay outside `themes/` matched by name. `made-site-delete`'s row 3 searches the whole tree.

Other misses that bind here: PR #365 `[mechanism]`, a task launched beside a second dependency (the chain is serial
where a second dependency exists); #367 `[mechanism]`, moved code meets the engine checks (the engine-check rule);
#367 `[estimate]`, queued gates; #371 `[mechanism]`, a smoke needs a minted preview; #374 `[estimate]`, CI minutes
inside small tasks.

Findings that reach this round's files: #369 and #716, a linked engine needs Kit `dedupe`; #371, `check:route-reexports`
does not require `prerender = false` (#728), `/healthz` and the sign-up demo's validation (outside); PR #376,
`pennant-copy.mjs` imports `layTheme`; #377, `check-public-skill.mjs` reads `src/theme/` entries.

## 10. The day's start conditions

- `claude-sessions --all`, cairn-cms rows working: `themes-chain`, `themes-chain-2`, `themes-record` (worktree
  `themes-record`). Usage was not read: the brief bars launching a session, and `claude -p "/usage"` launches one.
- `check-backlog --due` printed nothing (exit 0), so no full sweep is due.
- Denials log (`~/.local/state/claude-denials.jsonl`), cairn-cms rows since 2026-11-13: 36, of which 16 kill or
  `pkill` another process (one `pkill -f "wrangler` from a smoke on 2026-11-30), 9 classifier outages, 7 edits of a
  pull request's `unmet` figure. The smoke tasks here stop the `wrangler dev` they started by its own process id.

## 11. Backlog verdicts

Scoped sweep: milestone `theme rounds` and the On touch items whose paths this round's files match, from the third
subagent's report, with the themes closeout's verdicts taken as applied.

| Item | Verdict | Evidence |
| --- | --- | --- |
| #551 | fold into `made-site-wrangler`: the address is written by serializing a value, with a quote and a backslash in the test | no writer of `PUBLIC_ORIGIN` exists in `src/lib` |
| #481 | fold in part into `made-site-firsts`: `siteFiles(record, { set })` lays a set's files as owner's files, proven on `sets/organization`; `files` gains `sets`. Keep the rest, reworded "write `sets/blog`", for `basics` | `sets/` holds `organization` only; `files` lacks `sets` |
| #388 | fold in part into `made-site-firsts`: the first-write `site.config.yaml` carries no tag vocabulary. The showcase's trail tags stay (an owner's file, never compared). Keep the rest, a vocabulary for the blog's starter posts, for `basics` | `site.config.yaml:28-38` lists the trail tags |
| #484 | keep, reworded to the starter posts' new path (`scripts/catalog/demo-content/`); `basics` rewrites the posts | `starter-overlay/.../2026-11-07-write-your-first-post.md:9`, `2026-11-03-invite-an-editor.md:14` |
| #728 | fold into `made-site-admin` | `check-route-reexports.mjs:19,56` allow page options and require none |
| #711 | fold into `made-site-equal`: regenerate `worker-configuration.d.ts` | its line 2 names the deleted `template-repo/.dev.vars.example` |
| #721 | fold into `made-site-equal`: drop the showcase's `ajv` | `examples/showcase/package.json:48` |
| #725 | fold into `made-site-admin` for `capture-surfaces.mjs:18` and the eval setups; the frozen fixtures stay | the file's comment |
| #709, #712 | drop at `made-site-delete`, with `emit-template.mjs` and `bake-template.mjs` | their placements |
| #716 | reword: cut "the site emit strips it", which goes with the emitter | `vite.config.ts:56-62` |
| #614 | done | `grep ownerOnly .../admin/signups/+page.server.ts`: no hit (`1aa822b1e`) |
| #647 | reword: three sites, not five | `grep -rn 'isRedirect(err) \|\| isHttpError' src/lib/sveltekit`: 3 |
| #560 | keep for round `setup`: `run-gate.sh:270`, `grade.mjs:427,581` drive `create-cairn-site`; this round edits only `scripts/gate/record.mjs:32` | its placement |
| #410 | already dropped at `themes-tools` by the themes spec | themes spec, "Backlog edits" |
| #480, #535, #586 | handled by the themes closeout | themes spec |
| #732 | keep, and named in two tasks' check guard | `registry.mjs` hand-kept counts |
| #574, #573, #412, #416, #708, #713, #644, #637, #642, #645, #627, #620, #603, #695, #704, #648, #628, #690, the stock, showcase, and checks items the sweep listed | keep: their lines are outside what this round rewrites | the sweep's reads |

## 12. Decision records, drafted

The screen (`planning-a-system.md`) over the spec's choices passed two; the rest are cheap to reverse or settled.
Screened out: `write-site.mjs` replacing `write-shells.mjs` (mechanical); the starter content's new folder (a later
`git mv`); `wranglerConfig`'s signature (the route fixes it); the showcase list's form (a test detail); record 0009
(section 6).

### 0011: `siteFiles` returns every file of a made site, each with its kind

- Status: Accepted.
- Context: the command, the showcase test, and the repo's tools must agree on what a made site holds.
- Decision: `siteFiles(record, options)` returns `{ path, kind, text }` for each text file and `{ path, kind,
  source }` for a file copied from the package (a set's files, read by the caller, mapped from `sets/<kind>/` to the
  site root). `kind` is `owner`, `shell`, or `generated`. Shells come from `shellFor`; generated texts are string
  constants under `src/lib/scaffold/`, so the function stays pure; owner's first-write texts include
  `wranglerConfig`'s output when `resources` are given. The showcase's exceptions live in
  `examples/showcase/scaffold-exceptions.json`, one file per entry with its reason, never a shell or a generated
  path; the equality test, `write-site.mjs`, and the stable-source test read it.
- Consequences: `cairn new`, `update`, and `doctor` read one table. A generated text changes in one place. The
  exceptions file is the one place the showcase may differ, so its length is the measure of drift. Undoing it after
  six months means rewriting every reader of the table.

### 0012: The packaged request hook holds the dev gate

- Status: Accepted.
- Context: a site's `hooks.server.ts` must be a shell, but the hook loads the dev backend behind a Vite define that
  folds only where it is named, and the dev package must stay out of every deployed Worker.
- Decision: options were (1) the site keeps a hook file with the dev branch; (2) `src/lib/stock/hooks.ts` exports
  `handle` and `createSiteHandle(config)`, which returns the dev handle when `__CAIRN_DEV_BUILD__ &&
  devBackendOptIn()` holds and otherwise `sequence(...config.before, createAuthGuard({ runtime, ...config.guard }))`,
  naming the define inside that function; (3) the dev package exports the whole hook. We pick 2. Option 1 fails the
  shell test; option 3 puts the production guard in a package a deployed site never installs. `SiteHandleConfig`
  takes `guard` (the guard's options less `runtime`) and `before` (site handles run ahead of it), so a site that
  customizes its guard never calls `createAuthGuard` itself.
- The runtime half, `devBackendOptIn` and the content-mode reader, lives in `src/lib/sveltekit/dev-gate.ts`, which
  `./sveltekit`'s index doesn't re-export and the `./stock/*` wildcard (record 0008) doesn't reach. Stock imports it
  by relative path; the showcase's test routes take it from `./internal`, which carries no tier and no surface
  snapshot (`internal.ts:1-4`). The content mode comes from `CAIRN_DEV_CONTENT` (`fixtures`, `empty`, or unset for
  `repository`); the flag uses `isDevBackendFlagSet`'s strict rule. The engine names `@glw907/cairn-cms-dev` as a
  peer that `peerDependenciesMeta` marks optional, and types the dynamic import with a local interface, since the
  dev package's declarations are built from the engine. The admin's dev tidy stub moves to `stock/admin.ts` under
  the same gate.
- Consequences: the hook shell is one line, and no site code names the dev package. The e2e workflow's dry-run grep
  and a tarball-installed site's grep hold the fold. Each `wrangler dev` launcher that wants fixtures passes the
  var. Undoing it means a hook file in every site again.

## 13. Today checks run in this worktree

| Task, row | Command | Output |
| --- | --- | --- |
| every task, check guard | `node scripts/checks/run.mjs --list \| wc -l` | 49; names `check:chassis-boundary`, `check:route-reexports`, `check:showcase-unit`, `test:emit` |
| `made-site-hook` 1 | the default build, dry run, and marker grep of section 6 | build 0, dry run 0, grep `0` |
| `made-site-hook` 2, `made-site-admin` 1 | `git grep -c "__CAIRN_DEV_BUILD__" -- examples/showcase/src \| wc -l` | 5 (`chassis/cairn.server.ts`, `chassis/dev-gate.ts`, `hooks.server.ts`, `lib/fixtures/test-routes.server.ts`, `lib/fixtures/test-routes.test.ts`) |
| `made-site-hook` 2 | `wc -l < examples/showcase/src/hooks.server.ts` | 49 |
| `made-site-admin` 1 | `git ls-files examples/showcase/src/chassis \| wc -l`; `node scripts/checks/check-chassis-boundary.mjs` | 2; `PASS (2 seams, 1 chassis roots, no reach-ins)` |
| `made-site-admin` 3 | `node scripts/checks/check-route-reexports.mjs` | `22 server route files, each re-exports only`, OK |
| `made-site-migrations` 1, 2 | section 6's two scratch applies; from `examples/showcase`, `npx wrangler d1 migrations apply AUTH_DB --local --persist-to <scratch>` | 4 then `0002_audit.sql` alone; 5 from the package path; the showcase applies its 4 |
| `made-site-delete` 3 | the row's `git grep -lE`, with `':!.claude'` | 41 |
| `made-site-delete` 1 | `grep -c defineAccess examples/showcase/src/site/cairn.config.ts`; `grep -c Styleguide examples/showcase/src/site/site.config.yaml` | 3; 1 |
| `made-site-wrangler` 2 | a hand-written config with `AUTH_DB`, `MEDIA_BUCKET`, `EMAIL`, `ASSETS`, `upload_source_maps`, and an address holding a quote and a backslash, then `wrangler types --config <scratch>/wrangler.jsonc <scratch>/env.d.ts` (wrangler 4.171.0) | exit 0, the five names in the output; a bucket named `m` exits 1 naming `bucket_name`, so the command validates the config |
| `made-site-tools` 1 | the row's `git grep -lE` | 8 (section 14, row 9) |
| `made-site-publish` 1 | the `exports` probe in section 1 | `false` |
| `made-site-delete` 1 | `ls scripts/build/{bake-template,emit-template,starter-content,starter-manifest}.mjs \| wc -l`; `git grep -h 'cairn-template:exclude-start' -- examples \| wc -l` | 4; 14 |
| `made-site-equal` 3 | `diff examples/showcase/.github/workflows/check.yml scripts/build/setup-overlay/.github/workflows/check.yml` | exit 1, 3 hunks |
| `made-site-files`, `made-site-equal` | `shellFor`, `write-shells.mjs` | can't run: `themes-shell` writes them |

## 14. The launch re-measure

The launch runs each row against `origin/main` after `git fetch`, from a checkout of it (`git worktree add`
or the main checkout level with it). "At launch" is what the spec builds on; a different output holds the launch
for an amendment. Today's outputs were run on 2026-12-13 at `f21ce1780`.

| # | Command | Today | At launch |
| --- | --- | --- | --- |
| 1 | `gh pr list --repo glw907/cairn-cms --state merged --head worktree-themes-closeout --json number --jq length` | 0 | 1 (the closeout's head, as `worktree-stock-closeout` was #372; read the themes closeout's real head if it differs) |
| 2 | `gh pr list --repo glw907/cairn-cms --state open --search "head:worktree-themes-" --json number --jq length`; `gh pr list --repo glw907/cairn-cms --state closed --search "head:worktree-themes- is:unmerged" --json number --jq length` | 1 (#379); 0 | 0; 0 |
| 3 | `git ls-tree -r --name-only origin/main -- src/lib/scaffold/shell.ts scripts/build/write-shells.mjs docs/decisions \| grep -cE 'shell.ts\|write-shells\|0010-'` | 0 | 3 |
| 4 | `git show origin/main:examples/showcase/cairn-site.json \| node -p "JSON.parse(require('fs').readFileSync(0)).theme"` | `undefined` | `waymark` |
| 5 | `git ls-tree origin/main themes scripts/build/strip-lay-in.mjs \| wc -l` | 2 | 0 |
| 6 | `git grep -h "#theme/components" origin/main -- examples/showcase/src \| wc -l` | 7 | 0 (after `themes-preview`) |
| 7 | `git ls-tree -r --name-only origin/main -- examples/showcase/src/chassis \| wc -l`; `git show origin/main:examples/showcase/src/hooks.server.ts \| wc -l` | 2; 49 | 2; 49 (themes leaves both) |
| 8 | `git grep -l "cairn-template:exclude" origin/main -- examples scripts \| wc -l` | 12 | 12, or fewer if a themes task dropped a marker from a file it rewrote; the spec's marker figures follow the new count |
| 9 | `git grep -lE "emit-template\|emitTemplate\|stripMarkedBlocks\|bake-template\|setup-overlay\|cairn-template\\.json" origin/main -- scripts/theme scripts/catalog scripts/lab scripts/checks/check-symbols.mjs examples/showcase/e2e examples/showcase/scripts .claude/skills/cairn-writing-docs/evals src/tests/unit/workflow-yaml.test.ts \| wc -l` | 8: `site-fixture.mjs`, `home-fixture.ts`, `record-build.test.mjs`, `starter-build.test.mjs`, `check-symbols.mjs`, `theme-fixture.mjs`, `viewer/site.mjs`, `workflow-yaml.test.ts` | 1 or more (`made-site-tools` row 1's Today) |
| 10 | `git grep -l "write-shells" origin/main -- . ':!docs/internal' ':!docs/decisions' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' \| wc -l` | 0 | 1 or more; each hit is in `made-site-writer`'s `Files:` |
| 11 | each search of section 3, `git grep -lE <pattern> origin/main` with the excludes | section 3's counts | each new hit sits inside the named task's `Files:` |
| 12 | `node scripts/checks/run.mjs --list \| wc -l` at `origin/main` | 49 | the figure the check guards read; still names `check:chassis-boundary`, `check:route-reexports`, `test:emit` |
| 13 | in that checkout after `npm ci && npm ci --prefix examples/showcase && npm run package`: `node scripts/build/write-shells.mjs examples/showcase --check; echo $?` | no script | `0` |
| 14 | `git ls-tree -d --name-only origin/main src/lib/themes/waymark src/lib/themes/pennant \| wc -l` | 0 | 2 |
| 15 | `git ls-tree -r --name-only origin/main -- examples/showcase/src/theme \| grep -cE 'src/theme/(theme\.css\|site\.css\|icons\.ts\|directives/renderers\.ts\|directives/islands/registry\.ts)$'` | 0 | 5 |
| 16 | `git ls-tree -r --name-only origin/main -- examples/showcase \| cut -d/ -f3 \| sort \| uniq -c` | section 5's census (e2e 327, src 98, scripts 5, migrations 4, migrations-app 1, .github 1, 16 root files) | the same, apart from `src/` gaining the tracked `src/theme/` shells and any path a themes pull request names in its body |
| 17 | in the checkout of row 13: `node --input-type=module -e "const m=await import('./dist/scaffold/shell.js');console.log(Object.entries(m).filter(([k,v])=>k!=='shellFor'&&v&&typeof v==='object').map(([k])=>k).join(' '))"` | no module | one or more names: an exported route table `siteFiles` can iterate. None holds the launch for an amendment |
| 18 | `git show origin/main:knip.jsonc \| grep -c "scaffold"`; `git show origin/main:scripts/checks/layers.json \| grep -c '"scaffold"'` | 0; 0 | 1 or more; 1. `made-site-wrangler` and `made-site-files` copy `themes-shell`'s knip entry form |

The launch read on 2026-12-15 at `889575e64`, from the main checkout level with `origin/main` and, for rows 13
and 17, a detached throwaway worktree:

- Rows 1 to 9, 12 to 16, and 18 hold: 1; 0 and 0; 3; `waymark`; 0; 0; 2 and 49; 12; 8; 49, naming all three
  checks; `0`; 2; 5; `src` 103 (98 plus the five shells), the rest unchanged; 2 and 1.
- Row 10 prints 8, and seven hits sit inside `made-site-writer`'s `Files:`. `src/lib/scaffold/shell.ts` names
  `write-shells` in its header comment and did not. The launch amendment adds it.
- Row 11: nine searches of section 3 print the same hit list at `f21ce1780` and at `889575e64`, file for file,
  and so does `createAuthGuard(` in `skills docs/admin`. `bake-template|stripLayIn` falls from 12 to 6, since
  `themes` deleted the lay-in. `write-shells|shellFor` prints 9: the eight of row 10 plus
  `scripts/checks/errors.json`, inside `made-site-writer`'s `Files:`. The workerd launchers that pass
  `--var CAIRN_DEV_BACKEND:1` are still `playwright.config.ts:64,71,89`, `capture-surfaces.mjs:313`, and
  `theme-fixture.mjs:162`, each inside `made-site-hook`'s `Files:`. The other launchers, `home-fixture.ts`,
  `design-probe.mjs`, the viewer's `headless.mjs` and `site.mjs`, and eval setup `s15`, pass no dev flag.
- Row 17 prints no name. `shell.ts` exports two functions, `shellFor` and `shellPaths(record)`, and no table.
  `shellPaths` lists every path `shellFor` writes, so the launch amendment has `made-site-files` iterate it.

## 15. Tests the round deletes, read test by test

Of `emit-template.test.ts`'s six claims about a made site, `made-site-firsts` ports four. The other two need shells
that later tasks add: "hooks that pass no content option" becomes `made-site-hook`'s title 'gives siteFiles a hook
shell that names only stock/hooks', and "the admin error page" becomes `made-site-admin`'s 'gives siteFiles the
admin error shell over CairnAdminError'.

| File | Tests | Where each claim goes |
| --- | --- | --- |
| `src/tests/unit/emit-template.test.ts` | 16 | "carries none of the forbidden fixture tokens", "AUTH_DB as its only D1 binding", "neither the Signups screen nor its migrations", and "no secrets declaration" become `siteFiles` tests in `made-site-firsts`; "hooks that pass no content option" goes to `made-site-hook` row 4 and "the admin error page" to `made-site-admin` row 4; the migrations count is `made-site-migrations` row 1; `isAlwaysSkippedPath` (4) tests deleted code |
| `examples/showcase/scripts/record-build.test.mjs` | 4 | the robots posture, deploy values, and bad-record failures move to a site `write-site.mjs --new` writes, in `made-site-tools`; "the overlay" test goes with the overlay |
| `examples/showcase/scripts/starter-build.test.mjs` | 1 | the prerender of a fresh site: `test:theme-fixture`'s template arm, rebuilt on `siteFiles` in `made-site-tools`, is the replacement proof |
| `scripts/build/plugin-manifests.test.mjs` | 3 | the vendor marketplaces and the Svelte server become `siteFiles` tests over `.claude/settings.json` and `.mcp.json` (`made-site-firsts`); the cairn marketplace and root readme tests stay, moved beside `emit-definitions.test.mjs` |
| `scripts/build/starter-overlay.test.mjs` | 9 | the image, directive, and route tests follow the content to `scripts/catalog/demo-content/` (`made-site-delete`); "an emitted template carries the overlay content" tests deleted code |
| `scripts/build/emit-template.test.mjs`, `bake-template.test.mjs` | 10, 22 | test deleted code |
| `src/tests/unit/check-stable-source.test.ts:236` | 1 read | it reads `.cairn-template.json`'s excludes to list the tarball's inputs from the showcase; `made-site-delete` reads `examples/showcase/scaffold-exceptions.json` in its place |

## 16. Other reads

- `knip.jsonc` counts only `!` entries in production mode, and a test is no caller (`check-dead-code.mjs:1-6`). An
  internal `src/lib/scaffold` module that only tests import reads as unused until `./scaffold` is published, and
  the baseline only shrinks. `made-site-wrangler` and `made-site-files` therefore list `knip.jsonc` and copy the
  entry form `themes-shell` gives `shell.ts`; section 14 row 18 confirms that form exists before launch.
- Record 0003 makes an owner-fixable failure a `CairnError` with a registered condition and a checklist entry in
  `docs/admin/is-it-working.md` (`check-readiness.mjs:26`), and an engine mistake a plain `Error` opening `cairn: `
  on `scripts/checks/errors.json` (35 of 55 used). `wranglerConfig` is called only by the command, with a record
  it just wrote, so a record with no `deploy` block is an engine mistake: one plain-error entry, the smaller task,
  under `scripts/checks/**`, which makes `made-site-wrangler` Ask.
- `claude-show-merge` matches globs with `PurePosixPath.full_match` (line 225), so `.github/workflows/**` and
  `wrangler.*` match only at the repo root. The showcase's nested `.github/workflows/check.yml` is not a held path.
- Scope (`cairn-judging-scope`): `createSiteHandle` and `CairnAdminError` sit inside cairn's core job, the editor
  and admin frame and the guard that mounts it. Each is the leanest form: one function that takes the developer's
  own guard, and one component that replaces 41 lines every site would copy. Neither adds an actor or a subsystem.
- The launch conditions 1 to 5 of section 14 all fail today, as expected: round `themes` hasn't closed.

## 17. Task notes the spec points at

- `made-site-wrangler`: `resources` is `{ workerName: string; authDatabase: { name: string; id: string };
  mediaBucket: string }`; the Worker name comes from `resources.workerName`, which `cairn new` creates. Binding
  names (`AUTH_DB`, `MEDIA_BUCKET`, `EMAIL`, `ASSETS`), `observability`, `upload_source_maps`, the assets block, and
  the compatibility date follow `examples/showcase/wrangler.jsonc`. The output is serialized JSON with no comments.
- `made-site-files` pins research section 5's generated rows by path and kind in one test, and every generated
  path there must be present.
- `made-site-hook`: launchers that pass `--var CAIRN_DEV_CONTENT:fixtures` are the main and Pennant servers in
  `playwright.config.ts`, `capture-surfaces.mjs:313`, and both arms of `theme-fixture.mjs` (section 3). The tarball
  leg packs the engine and the dev package with `npm pack`, writes a site with `node
  scripts/build/emit-template.mjs <dir> file:<engine.tgz> file:<dev.tgz> fold-probe` (the template arm's own
  command, `theme-fixture.mjs:337`), installs it, and runs the default build, the dry run, and the marker grep there.
- `made-site-hook`: the four pages row 5 measures are
  `skills/cairn-building-admin-screens/references/{admin-mount,custom-screen}.md` and
  `skills/cairn-extending-a-site/references/{adopt-cairn,cloudflare-access}.md`.
- `made-site-admin`: `examples/showcase/e2e/fixtures/home-base-routes/(site)/preview/[token]/+page.server.ts.fixture:9`
  imports `#chassis/cairn.server.js`, and `home-fixture.ts` copies it into the build `site-visual.spec.ts:228` and
  `:368` use, so the task repoints that import when it deletes `cairn.server.ts` (the coordinator's call). The five
  admin route files are `+layout.server.ts`, `+layout.svelte`, `+error.svelte`,
  `[...path]/+page.server.ts`, and `[...path]/+page.svelte`. `CairnAdminError`'s root carries
  `data-cairn-admin-error`, which row 5 greps in the 404 body.
- `made-site-publish` writes `src/lib/scaffold/index.ts`, the entry `./scaffold` points at. The worktree showcase
  runs `npm ci --prefix examples/showcase` before row 1, since a worktree showcase otherwise resolves the main
  checkout's engine (`durable-gotchas.md`).
- `made-site-tools`: the template arm logs `write-site --new`, both theme builds, and the two `npm pack` tarballs
  it installs.
- `made-site-delete`: the 14 demo-content files are `src/content/.cairn/{index,site-facts}.json`,
  `src/content/fragments/sample-content-note.md`, `src/content/pages/{about,author,contact}.md`, the seven
  `src/content/posts/2026-11-0[1-7]-*.md`, and `static/images/starter-cairn.svg`.

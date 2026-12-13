# Round `themes`: research

Evidence for `2026-12-12-themes-spec.md`, measured on `main` at `55c8ea0a6d5fb7a7b134f0555831a52c96669207`
on 2026-12-11. Each search gives its command, its count, and the hits that matter. "Excludes" means the
pathspec `-- . ':!docs/internal' ':!BACKLOG*' ':!CHANGELOG.md' ':!MIGRATION-NOTES.md' ':!themes'`.

## 1. The route's acceptance items, re-measured

The route ("Round 7: `themes`", lines 684 to 731) measured at `79d326bed` on 2026-11-17.

| Item | Command | Route's today | Today at `55c8ea0a6` |
| --- | --- | --- | --- |
| 1 | `ls -d themes`; `ls -d src/lib/themes/waymark src/lib/themes/pennant` | `themes` present, both missing | `themes` present; `src/lib/themes/waymark` present with 4 files (`ArticleView.svelte`, `EntryRow.svelte`, `Home.svelte`, `views.css`, from #370); `pennant` missing |
| 1 | `git ls-files themes \| wc -l` | not measured | 86: `waymark` 38, `pennant` 48 |
| 2 | `npm run check:view-imports` | no check | exists since #370, registry row `check:view-imports`; scans relative imports under `src/lib/themes` only, so it covers no part yet |
| 3 | `cmp` of `app.html` across two builds | not run | fails: the cookie regex is generated per theme, `(cairn-dark\|cairn)` for Waymark and `(pennant-dark\|pennant)` for Pennant (`examples/showcase/src/app.html:17`) |
| 4 | `ls examples/showcase/e2e \| grep -ci pennant` | no Pennant suite | 0. Waymark's suite: 51 files in `site-visual.spec.ts-snapshots` (home, article, archive2, error404, styleguide; 5 widths, 2 modes, one extra 1920) |
| 5 | `ls scripts/theme/lay-in.mjs scripts/theme/theme-names.mjs` | both present | both present (124 and 101 lines) |
| 6 | `node -e "...s.properties.theme?0:1"` | exit 1 | exit 1; properties are `kind`, `features`, `themeOptions`, `aiPosture`, `scaffold`, `deploy` |
| 7 | the catalog's pull-request run | - | `catalog.yml` publishes on a push to `main` touching `themes/**`, `scripts/catalog/**`, `scripts/theme/**` and others |
| 8 | `ls -d src/lib/scaffold` | missing | missing |

The brief's "Verify before designing" list:

- `src/lib/themes/waymark` holds the three views and `views.css`; `themes/waymark/components/{ArticleView,EntryRow}.svelte`
  are 23- and 12-line wrappers over them. Still to move: `SiteHeader`, `SiteFooter`, `admin-link.ts` and its test,
  `directives/`, `icons.ts`, `fonts/`, `modes/`, `tokens/`, `theme.css`, `site.css`, `cairn-theme.json`, `screenshots/`.
- `themes/` still holds `pennant` and `waymark`. `src/lib/scaffold` does not exist. Both theme scripts exist.

### Three facts the route did not know

1. Pennant has no home view. Since #370 the showcase's `(site)/+page.svelte` imports Waymark's packaged `Home.svelte`
   whatever theme is laid in, and that view imports Waymark's `ArticleView`. So a showcase or catalog demo built under
   Pennant draws Waymark's front page inside Pennant's chrome. Pennant's front page lives in its `ArticleView`'s `home`
   branch (`themes/pennant/components/ArticleView.svelte:7-13`). Pennant's manifest screenshots predate #370
   (`git log -- themes/pennant/screenshots`: last change `3da3768f3`).
2. Both `SiteHeader.svelte` files import `../theme-names.js` (`themes/waymark/components/SiteHeader.svelte:37`,
   `themes/pennant/components/SiteHeader.svelte:45`), a file `theme-names.mjs` writes into the site at lay-in.
3. `src/site/cairn.config.ts` imports the islands registry, icons, renderers, and both sheets through `#theme/`
   (lines 19 to 28), so a theme switch by the record alone needs those imports to follow the key.

## 2. Searches

All with `git grep -l` and the excludes, from the first subagent's report, re-run for counts.

| Search | Count | Hits that change |
| --- | --- | --- |
| `themes/(waymark\|pennant)` | 30 | `package.json:79` (`theme:lay-in`); `examples/showcase/e2e/home-fixture.ts:21,140`; `examples/showcase/scripts/{record-build,starter-build}.test.mjs`; `scripts/build/bake-template.test.mjs:276`; `scripts/catalog/{archive,card,demo,publish}.test.mjs`; `scripts/lab/{theme-fixture-copy,theme-fixture}.mjs`; `scripts/theme/{build-tokens,check,contract,screenshots,lay-in,theme-names}.test.mjs`; four `skills/cairn-styling-public-pages` references and `public-routes.md`; two `.claude` design references. Dismissed: `api-surface.md`, `check-surface-leaks.json`, `+page.svelte:3`, which name the `./themes/*` export path; `fast-lane.mjs:65`, a comment; `check-package-files.test.ts` and `gate-tier.test.ts`, path fixtures |
| `lay-in\|layIn\|mirrorTheme\|theme:lay-in` | 26 | root `package.json:77,79` (`prepare` runs the lay-in at every `npm ci`); showcase `package.json:13,16,21,27`; `scripts/build/{bake-template.mjs,bake-template.test.mjs,strip-lay-in.mjs}`; `scripts/catalog/archive.mjs:22,214`; `scripts/checks/fast-lane.mjs:16,67`; `scripts/checks/registry.mjs:340` (`test:emit` names both script tests); `scripts/lab/*`; `scripts/theme/check-rules.mjs:12,283`; `scripts/theme/viewer/{interactive,site}.mjs`; `src/tests/unit/{fast-lane,packaging-guidance}.test.ts`; four skill pages |
| `theme-names\|generateThemeNames\|THEME_NAMES_FILE\|cairn-theme-names` | 13 | `src/app.html`; `e2e/fixtures/home-golden/index.html`; `schema/cairn-theme-contract-1.json`; `scripts/catalog/archive{,.test}.mjs`; `registry.mjs:340`; the options fixture's `SiteHeader.svelte:37`; two skill pages |
| `#theme/\|src/theme/` | 72 | showcase: `package.json:9` (the alias), `.prettierignore:15-17`, `cairn.config.ts`, six route files, `vite.config.ts:15`, the frozen `e2e/fixtures/home-base-routes/**`. Checks that read the showcase's `src/theme/theme.css`: `check-audit-pack.mjs:43`, `check-invisible-craft.mjs:89-90`, `check-public-scope.mjs:45-46`, `check-public-skill.mjs:356-490`, `gate-table.json:233`. `src/lib/audit/config.ts` (default `themeRoots`), two audit rules, and ten audit tests. `scripts/lab/reskin-fixture.mjs`, `scripts/theme/check-rules.mjs:321`. Dismissed: `scripts/catalog/reference/index.html` (a URL hash) |
| `cairn-theme\.json` | 30 | code that hard-codes a root: `publish.mjs:255`, `version-rise.mjs:13,34`, `check.mjs:80,89-92`, `viewer/site.mjs:45,71`; `e2e/site-visual.spec.ts:371` reads the laid-in copy; the rest take a directory |
| `'themes'\|"themes"\|themes/\*\|/themes/` over `scripts .github package.json src skills docs/admin` | 27 | `catalog.yml:14,25` (path filters `themes/**`); the rest are export or `dist` paths, or `src/lib/themes` already |
| `cairn-dark\|pennant-dark\|colorModes` | 53 | the two manifests and token sheets; `build-tokens.mjs:108-342` and its test; `check-rules.mjs:181,286`; `check-render.mjs:42`; three showcase e2e specs (`theme-toggle`, `public-preview-tokens`, `public-theme-equivalence`); `app.html`; the golden fixture; `catalog/index.mjs:66`, `reference-check.mjs:304`; both schemas; fixture themes with other names (`opts`, `pebble`, `alder`) |

`.gitignore:34` ignores `/examples/showcase/src/theme/`, the lay-in's output.

## 3. The catalog and the held files

From the second subagent's report, spot-checked.

- `publish.mjs:255` lists `releaseDirs(path.join(root, 'themes'))`; `releaseDirs` returns `[]` for a missing directory
  (`publish.mjs:72`), so a theme that leaves `themes/` stops publishing and the run logs `catalog: nothing to publish`.
- `publish.mjs` publishes a theme only when its manifest version is absent from the bucket's `index.json`, and writes
  `themes/<id>/<version>.tgz`, the screenshots, and `card.webp` create-only.
- `archive.mjs` builds the tarball through `layIn(themeDir, scratch)` (line 295). Its only caller is `publish.mjs`.
- `version-rise.mjs` diffs `-- themes sets` (line 34), so a theme under `src/lib/themes` is outside the rule.
  Callers: `test.yml:129-133` (a step in job `test`), `package.json:101`, `registry.mjs:375-380`, `gate-tier.mjs:98`
  (comment), its test, three unit tests, `check-names-base.json:39,52`, and two skill pages.
- `demo.mjs:181` builds a demo through `composeSite` (`viewer/site.mjs:135`), which copies the showcase
  (`theme-fixture-copy.mjs:97` lays Waymark in) and lays the theme over the copy (`site.mjs:163`).
- `cairn-catalog-1` describes per-release `version`, `engine`, `url` (archive), `integrity`, `size`, `colorModes`;
  `cairn-theme-1` requires `version`, `engine`, `notes`, `contract`, `colorModes`.
- Sets stay as they are until round `made-site`, which owns `sets/**` (the coordinator's ruling). Sets use
  `buildSetArchive` (`archive.mjs:230`), which needs no lay-in, and the catalog schema's `release` def.
- `.github/workflows/e2e.yml`: job `e2e` has `timeout-minutes: 25` (line 18); the regenerate step runs
  `e2e/admin-visual.spec.ts e2e/site-visual.spec.ts --update-snapshots`, and the commit step stages those two
  snapshot folders. Playwright retries twice on CI (`playwright.config.ts:30`). `site-visual.spec.ts` holds six
  `toHaveScreenshot(` calls.
- Held files the change reaches: `catalog.yml` (path filters), `test.yml:129-133` (version-rise step). `catalog-check.yml`
  calls `reference-check.mjs --catalog` only (line 36) and changes only if its flags do. `design.yml` names no theme
  folder, archive, or version; its `test:reskin` (line 53) and `test:theme-fixture` (line 66) commands stay, and
  `themes-tools` rewrites the comment above the second (lines 61-65), which says the fixture stands "in place of
  Waymark's". `publish.yml:11,23,84,87` waits on the job names `theme-tests` and
  `theme-catalog`, which stay.

## 4. Ask-only globs

`claude-show-merge --ask-only glw907/cairn-cms` (exit 0) prints: `src/lib/auth/**`, `src/lib/auth-crypto/**`,
`src/lib/github/**`, `src/lib/sveltekit/{csrf*.ts,auth-*.ts,commit-log.ts,guard.ts,preview.ts}`,
`src/lib/admin/{csrf-context.ts,CsrfField.svelte}`, `migrations*/**`, `examples/showcase/migrations*/**`,
`templates/*/migrations*/**`, `**/hooks.server.ts`, `**/preview/[[]token[]]/**`, `**/admin/signups/**`, `wrangler.*`,
`scripts/checks/**`, `scripts/gate/**`, `scripts/release/**`, `.github/workflows/**`, `.github/ci-green.json`,
`.claude/**`, `CLAUDE.md`, `**/CLAUDE.md`.

Every move into `src/lib/themes` changes `scripts/checks/api-surface.md` (the `./themes/*` wildcard gives each module a
section, 3 today) and `check-surface-leaks.json`, so each move is Ask. `src/lib/site/record.ts`'s `SiteRecord` is not
on the surface (`grep -n SiteRecord scripts/checks/api-surface.md`: no hit), so the record task can be Show.

## 5. Like tasks, by `task-report` and the task-score comments

`task-report --since 2026-12-07 --repo cairn-cms`: 42 scored tasks, actual over planned median 0.8, p90 1.8. Median
CI wait a session sat through 32.7 minutes; lock wait behind other gates 381 minutes across 47 pull requests.

| Kind | Tasks (planned, actual) | Used for |
| --- | --- | --- |
| Moves into the package with many importers | `stock-theme` (90, 133), `stock-move-content` (90, 158), `stock-move-endpoints` (90, 280), `stock-entry` (75, 125); `stock-move-render` (90, 632) was two restarts and queued gates | the two theme moves and the two view tasks |
| A check or module with tests, no importers | `stock-plugin` (75, 62), `stock-probe` (75, 44), `stock-frame` (90, 80), `stock-routing` (90, 65) | `themes-record`, `themes-shell`, `themes-rise` |
| A rename or repoint across tests | `fixes-list` (85, 40), `fixes-names` (80, 55), `stock-route-prep` (60, 55), `editor-ids` (60, 36) | `themes-root`, `themes-modes`, `themes-readers` |
| A pure builder and its reader, tests first | `stock-plugin` (75, 62), `stock-route-prep` (60, 55) | `themes-gallery-index` (75), `themes-rise` (35) |
| Baselines regenerated on CI | `stock-address` (75, 85), `editor-shots-media` (80, 103), `editor-shots-dialogs` (85, 102) | `themes-shots` |

`themes-readers` repoints seven source reads and states a call for five entry reads, with no behavior
change, the size of `fixes-names` (55) or `stock-route-prep` (55); planned at 60. Taking it out of
`themes-waymark` leaves the move, the shells, the lay-in calls, and `layTheme`'s branch, against
`stock-theme`'s three views, wrappers, new check, and two version-rise merges.

The stock moves ran long on misses this spec names in advance: the importer lists (#367, #368, #369), the engine checks
moved code meets (#367), the version-rise collisions (#367, #370), and the Kit dedupe (#369). Each move here carries
about two thirds of `stock-theme`'s files.

## 6. Round `stock`'s record of what went wrong

`gh pr view <n> --json body` for #359 to #371, the `## Planning misses` and `## Findings outside the task` that reach
this round's files:

- `[file-list]` (#365): `stock-entry` needed `stock-frame`'s `stock/site.ts` but named only `stock-routing`. Here each
  task has one real parent and the chain is serial wherever a second dependency exists.
- `[file-list]` (#366, #367, #368, #369): `Files:` missed importers of moved files (`themes/pennant/**`,
  `scripts/{theme,catalog,build,lab}/**`, `package-lock.json`, showcase e2e fixtures). Here each move's `Files:` comes
  from section 2's searches.
- `[mechanism]` (#367): moved code meets `check:errors`, `check:self-use`, `check:idioms`, `check:leaks`, and the theme
  audit finds the engine sheet by its package specifier. `[mechanism]` (#368): stock data is untyped where a theme view
  is typed. `[mechanism]` (#369): a `file:` install needs Kit dedupe.
- `[estimate]` (#367): a gate queued behind another session's heavy lane.
- `[conflict]` (#361): `check-backlog` reads the frozen `BACKLOG.md`.
- Findings in this round's files: #367's question whether `stock/tokens.css` should import `prose.css` and
  `composition.css`; #367's audit `themeRoots` default naming `src/chassis/tokens.css`; #369's untyped `EntryData` props
  on theme views; #370's `reference-check.mjs` `read` lacking `cache-control: no-cache`; #371's script counts and
  `full` slots colliding across parallel branches, and `check-self-use` needing a row per renamed re-export.

## 7. Probes and reads behind the mechanisms

- daisyUI 5 lets a theme block take the name of a built-in theme (`@plugin "daisyui/theme" { name: "light"; }`), and
  `stock/tokens.css` turns the built-ins off (`@plugin "daisyui" { themes: false }`, line 58). Documented, daisyUI
  "Themes", "Customize a built-in theme". The admin uses separate wrapper names (`cairn-admin`, `cairn-admin-dark`), so
  the site's names never reach it (`CairnAdminShell.svelte:709`).
- `theme-names.mjs:7-9` explains why the regex names both themes: a stale cookie fails it and the page falls back to the
  system scheme. Fixed names keep that property; an any-name regex would lose it.
- The theme sheet carries `@source not "../../.claude"` and `@source "."` (`themes/waymark/theme.css:116-117`), both
  relative to the site's `src/theme/`. A packaged sheet can't name the site's `.claude`, so the site keeps a Tailwind
  entry in the site (#367's decision, `src/lib/stock/tokens.css:19-20`). Unprobed: the built CSS of a site whose entry
  imports the packaged theme sheet. `themes-waymark` probes it first, against the base build's asset hashes.
- Node is v26.15.0 in this checkout. Repo scripts import engine code from `dist`, as `viewer/site.mjs:165` runs
  `dist/vite/bin.js`.

## 8. The day's start conditions

- `claude-sessions --all`, cairn-cms rows: `stock-closeout` working (worktree `stock-closeout`, editing `CHANGELOG.md`,
  `MIGRATION-NOTES.md`, `BACKLOG.md`, `BACKLOG-ARCHIVE.md`); `stock-chain-2` done. Elsewhere: `intake-web-chain-overnight`
  and `uploader-sending` working in dubplate.
- `check-backlog --due` printed nothing (exit 0), so no full sweep is due.
- Denials log, cairn-cms rows since 2026-11-11 (`~/.local/state/claude-denials.jsonl`): killing another session's
  process (15), editing a pull request body to change `unmet` (7), the classifier unavailable (6), and single refusals
  for shared resources and a merge read. None matches a command a task here runs. The tasks run `gh workflow run e2e.yml
  -f update_snapshots=true` on their own branch, as `stock-address` did.
- Usage was not read: the brief barred launching sessions. The dispatching session reads `claude -p "/usage"` before
  approval.

## 9. Backlog verdicts

Scoped sweep: milestone `theme rounds` (`BACKLOG.md:126-160`) and the On touch items whose paths this round's files
match, read on `main` with the stock spec's closeout verdicts taken as applied.

| Item | Verdict | Evidence |
| --- | --- | --- |
| #535 | fold: `themes-chrome` gives each theme an `Error.svelte`, so Pennant can restyle its 404, and `themes-404` restyles it from published 404-page practice (Geoff, 2026-12-12: "You can just create the 404 restyle after a research round of what makes a good 404 page"); archived once `themes-404` lands | `examples/showcase/src/routes/+error.svelte:14-19` imports the theme's header, footer, and sheets; no 404 mockup under `theme-garden/research/pennant-mockups` |
| #410 | drop at `themes-tools`: no site holds `tokens.json` once no lay-in copies it | `lay-in.mjs` is the only writer of a site's `src/theme/tokens/` |
| #488 | drop at `themes-tools`, with `theme-names.mjs` | `theme-names.mjs:89-90` |
| #415 | drop at `themes-tools`, with `lay-in.mjs` | `BACKLOG.md:364-366` |
| #486 | stale: archived done (pennant pass 3) | `BACKLOG-ARCHIVE.md:1593-1595` |
| #539 | reword: placement `on touch src/lib/themes/pennant/home-split.ts`, naming `splitAtLastRule` at `src/lib/stock/home.ts:91`; its trigger, "the next Pennant release", ends with `themes-rise` | `BACKLOG.md:319-321` |
| #534 | reword: placement `on touch src/lib/themes/pennant/directives/islands/Banner.svelte`, with the static fallback now at `src/lib/stock/directives/vocabulary.ts`; same trigger reason | `BACKLOG.md:427-429` |
| #584 | reword: `on touch src/lib/themes/waymark/SiteHeader.svelte`. Still stands (`aria-current` at `themes/waymark/components/SiteHeader.svelte:111` matches `/`); the fix moves the active-state pixels, which a move may not | `BACKLOG.md:322-324` |
| #585 | keep: `src/lib/nav/site-config.ts` is outside this round | its placement |
| #586 | fold into `themes-pages`: a test of page two's Newer link (`archive/[page]/+page.svelte:48`) rides the move to `Archive.svelte` | no test names the link |
| #588 | reword: `on touch src/lib/themes/waymark/Archive.svelte`. Still stands (`+page.svelte:45-60` renders the `nav` whatever the page count); the fix changes markup a move keeps | the route file |
| #589 | reword: `on touch src/lib/stock/sitemap.ts`. Still stands: `/` is always listed (`sitemap.ts:9`), whatever `home`'s robots setting | outside this round |
| #591 | reword: `on touch src/lib/themes/waymark/EntryRow.svelte`. Still stands (`EntryRow.svelte:24`, a `div`); the fix moves the golden and the pixels | outside a move |
| #388 | keep: `examples/showcase/src/site/site.config.yaml:29-31` still lists `trail-reports` and `gear`; outside this round | the file |
| #531 | reword: `on touch src/lib/audit/config.ts`. Still stands (`DEFAULT_PUBLIC_STYLESHEETS`, line 55, names only `src/theme/theme.css`); `themes-readers` keeps that default | outside this round |
| #533 | keep: `examples/showcase/src/site/cairn.config.ts:97` lists only `description`; an owner's file this round doesn't touch | the file |
| #417 | reword: trigger "a theme author outside this repository asks to run the viewer". Once themes live in the package the catalog lists package themes only, so "an outside theme offered to the catalog" can't fire; Geoff's 2026-11-09 wish stands | `BACKLOG.md:367-369` |
| #480 | drop at `themes-gallery-schema`, which removes the manifest's `engine` range and the `engine-range` rule | `BACKLOG.md:149-151` |
| #412 | keep, reword to `src/lib/themes` paths | `build-tokens.mjs` stays |
| #416, #481, #484 | keep | outside this round's lines |
| #483 | reword to `scripts/catalog/demo.mjs` as it stands after `themes-gallery-publish` | `BACKLOG.md:349-351` |
| #573, #574 | keep | the `features` and `survey` specs |
| #546, #547, #548 | archived by the stock closeout | stock spec "Backlog edits" |
| Stock findings filed by the closeout that land here | fold #370's `cache-control` into `themes-gallery-publish`; keep the rest | section 6 |

## 10. Decision records, drafted

### 0009: Every theme names its color modes `light` and `dark`

- Status: Accepted.
- Context: `app.html` must be one file in every site, but its no-flash script names the theme's two daisyUI names,
  which `theme-names.mjs` writes per theme. The script runs before first paint and can import nothing.
- Decision: options were (1) fixed names `light` and `dark` in every theme, (2) the packaged request hook writes the
  script, (3) a regex that accepts any name. We pick 1. Option 2 waits on the hook, which moves in round `made-site`;
  option 3 pins a visitor with a stale cookie to the default block, which `theme-names.mjs:7-9` rules out.
- Consequences: `app.html` and the toggle's config are constants, and `theme-names.mjs` loses its job. A theme can't
  pick its daisyUI names. Undoing it means a generated `app.html` again.

### 0010: A site reaches its theme through shells that name the theme

- Status: Accepted.
- Context: a site must switch theme by its record's `theme` key and a rewrite of its shells, with no edit to an owner's
  file.
- Decision: route files that draw a page are shells that import a view from `@glw907/cairn-cms/themes/<id>/`.
  Everything else a site takes from its theme goes through one shell per path the site's files import through
  `#theme/*`: `theme.css` (the site's Tailwind entry, which imports the theme's packaged sheet and excludes the site's
  `.claude`), `site.css`, `icons.ts`, `directives/renderers.ts`, and `directives/islands/registry.ts`. `shellFor`
  writes all of them, and the `#theme/*` alias keeps pointing at `src/theme/`. The site's Tailwind entry is the one
  sheet entry: a packaged view imports no sheet, and the layout and error shells pass the `#theme/*.css?url` hrefs
  to their views as props. `shellFor` stays internal until round `made-site` publishes `scaffold`.
- Consequences: an owner's file names no theme and `cairn.config.ts` keeps its imports. The checks that read
  `src/theme/theme.css` keep that path, and `themes-readers` points each reader of the theme's tokens or
  manifest at the theme root first. The plainest option, a theme import in `cairn.config.ts`, fails the
  switch-by-key test. Undoing it means editing each site's config.

## 11. Today checks run in this worktree

Run on 2026-12-12 after `npm ci && npm ci --prefix examples/showcase && (cd examples/showcase && npx svelte-kit sync)`
(exit 0; `prepare` packaged the engine and laid Waymark in). Each line gives the task row, the command, and its output.

| Task, row | Command | Output |
| --- | --- | --- |
| `themes-chrome` 4 | `npm run check:view-imports` | `check-view-imports: OK`, exit 0 |
| `themes-waymark` 5 | `npm pack --dry-run --ignore-scripts 2>&1 \| grep -c 'screenshots/'` | 0; the tarball holds 977 files, 2.6 MB packed, 7.5 MB unpacked |
| `themes-rise` 3 | `npx vitest run --project unit src/tests/unit/workflow-yaml.test.ts` | 91 passed, exit 0 |
| `themes-rise` 2, check guard | `node scripts/checks/run.mjs --list \| wc -l` | 49 |
| every move, surface | `npm run check:surface` | exit 0 |
| `themes-readers` 1 | the row's `git grep` | 7 |
| `themes-shell` 1, `themes-waymark` 4 | `node scripts/build/write-shells.mjs` | can't run: the script is what `themes-shell` writes |
| `themes-pennant` 2 | two builds by `theme` key | can't run: the key and `write-shells.mjs` arrive in `themes-record` and `themes-shell` |
| `themes-modes` 1 | the row's `node -p` | `cairn,cairn-dark pennant,pennant-dark` |
| `themes-record` 1 | the row's `node -e`; `node -p "require('./examples/showcase/cairn-site.json').theme"` | exit 1; `undefined` |
| `themes-gallery-schema` 1 | the row's `node -p` | 4 |
| `themes-gallery-publish` 3 | the two `grep -c` lines | 0; 2 |
| `themes-tools` 1 | the row's `ls \| wc -l` | 3 |
| `themes-rise` 1 | `grep -c "themes" scripts/catalog/version-rise.mjs` | 3 (lines 2, 13, 34) |
| `themes-root` 1 | `git grep -nE "join\((ROOT\|root), 'themes'\)" -- scripts/theme scripts/lab \| wc -l` | 2: `check.mjs:80`, `viewer/site.mjs:45` (`publish.mjs:255` is outside, by mechanism 4) |
| `themes-chrome` 2, `themes-pages` 2 | `git grep -h "#theme/components" -- examples/showcase/src/routes \| wc -l` | 7: `+error.svelte` 2, `(site)/+layout.svelte` 2, `[...path]`, `archive`, and `preview` 1 each |
| `themes-gallery-schema` 2 | `git grep -hF engine-range -- scripts/theme \| wc -l` | 8 |
| `themes-gallery-publish` 1 | `git grep -c "buildThemeArchive" -- scripts \| wc -l`; `git grep -l "buildSetArchive" -- scripts/catalog/archive.mjs \| wc -l` | 4; 1 |
| the owner-file guard | its `git grep` | 0 |
| `themes-root` 2, `themes-waymark` 6, `themes-pennant` 4 | `npm run test:theme && npm run test:catalog && npm run check:theme -- --catalog` | 155 passed; 120 passed; `check:theme: pennant pass`, `waymark pass`, `OK`; all exit 0, in 19 minutes 38 seconds of wall time |
| `themes-modes` 2 | the row's lay-in and `cmp`, through `mktemp` | `differ: byte 998, line 17`, exit 1: `(cairn-dark\|cairn)` against `(pennant-dark\|pennant)`; `app.html` restored after, `git status` clean |
| `themes-readers` 2 | `npm run check:public-tokens && npm run test:reskin` (`test:theme` as above) | both exit 0, 14 seconds |
| `themes-waymark` 3 | `npm --prefix examples/showcase run build`, then the CSS assets under `.svelte-kit/output/client/_app/immutable/assets` | exit 0; 17 CSS assets. The `?url` sheets are `theme.DCdhbSTZ.css` (90,935 bytes, SHA-256 `3f870b96890ea025...`) and `site.DGTF1Xcq.css` (1,772 bytes, `87ee9921b7a7552b...`), with no `svelte-` class in either. The component chunks (`ArticleView`, `EntryRow`, `SiteFooter`) are named by path and hashed by Svelte's file-path class, so the row compares them after normalizing |
| `themes-tools` 3 | `npm run test:theme-fixture` | showcase arm 13 passed; template arm run; `theme-fixture: PASS`, exit 0, 2 minutes 9 seconds |

# Research for the `site-cmds` spec

Evidence for `2026-12-20-site-cmds-spec.md`, measured on 2026-12-20 at `origin/main`
`380a6d4f7d18e38a4d3db22d07c28aab18d6b10d`. The worktree ran `cairn-build`'s setup command first (`npm ci &&
npm ci --prefix examples/showcase && (cd examples/showcase && npx svelte-kit sync)`, exit 0), which also runs
`npm run package` through `prepare`. Probes ran in a copy of the showcase at
`~/.cache/cairn-tmp/site-cmds-probe/site`, outside the repository, removed after the spec was written.

## 1. Rulings and sources

- Geoff, 2026-12-20: "I'd like to continue the progress towards the cairn beta release with an 8-12 hour
  unattended run once cf-chain is complete." "The chain can be longer if it's organized and productive." "The
  beta happens when we have a tool ready to take on my first production site."
- Route rulings 1 to 9 (`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Rulings").
  Ruling 1 names `cairn pages`, `cairn take-over <page>`, `cairn changes <page>`, and `cairn give-back <page>`.
  Ruling 2 drops `cairn sites` and `cairn adopt`. Ruling 7: one round at a time.
- The target's update model (`2026-11-17-route-target.md`, "The update model"): the hash index, the pristine copy
  under `.cairn-stock/`, `changes` from that copy with no network, `give-back` refusing an edited copy unless
  `--force`, and `update` rewriting what nobody edited and naming what somebody did.
- Advance "Merge" precedents: "Yes on the advanced merge" (2026-12-12) and "Yes, extend the advange merge."
  (2026-12-13) for `themes`; "1. Yes." for `made-site`; "1 yes, 2 yes, 3 yes." for `command`, whose Ruling 1 is
  the advance word; and "approve" with the four questions as drafted for `cf`, whose Question 3 is the advance
  word.

## 2. The route's acceptance items, measured again

The route's "Today" lines were read at `79d326bed` on 2026-11-17. Each item is restated where the code
answers it, and the spec's rows carry the restated form.

| # | Route item, short | Measured 2026-12-20 | Restated |
| --- | --- | --- | --- |
| 1 | take-over of home: the route file holds the source, no relative import, builds, index names file, version, module; HTML byte-identical | No command. Probe 4.4: a hand take-over into the route file builds and type-checks. Two builds of the unchanged tree already differ (probe 4.3), so "byte-identical" can't hold. | Under Question 1's drafted option, `src/theme/Home.svelte` holds the source and the route file imports it. The HTML is equal after the normalizer of section 13 |
| 2 | give-back restores bytes equal to `shellFor`; refuses an edited copy; `--force` restores | No command | Unchanged, with "the route file equals `shellFor(route, record)` and the copy is gone" |
| 3 | `changes` diff after a stock view changes in a second version, no network, tested with network denied | No command. Node 24's `--permission` doesn't deny the network (probe 4.2) | The denial is the preload of mechanism M2 |
| 4 | `update` to a version where a stock part lost a prop a taken-over page passes: non-zero, names the page and error, `git status` clean, old version installed | No command. Probe 4.6 shows `svelte-check` naming the copy | Unchanged |
| 5 | `update` writes an added route's shell, leaves an occupied path alone and names it | No command | Unchanged |
| 6 | `pages --json` validates, lists every route `siteFiles` gives, each stock or taken over | No command. `siteFiles` gives 31 shells, 12 generated files, 12 owner's files for the showcase's record with no resources (section 3) | Unchanged: 31 shell rows and the 8 views and parts |
| 7 | `update` rewrites an untouched shell whose text changed; `pages` shows stock before and after; edited shell left alone and named | No command | Unchanged |
| 8 | `update` rewrites an untouched generated file; an edited one is named with the change to apply; test uses `vite.config.ts` and a workflow | Both are `generated`: `src/lib/scaffold/generated.ts` keys `vite.config.ts`, `.github/workflows/check.yml`, and `.github/workflows/deploy.yml` | Unchanged |
| 9 | `update` deletes a dropped route's untouched shell and names it; a taken-over page there is left alone and named | No command | Under the drafted option, a dropped route whose page shell imports a taken-over copy keeps every file of the route, and each is named with the copy |

## 3. Searches

| Search | Count | What it shows |
| --- | --- | --- |
| `ls src/lib/cli` | `bin.ts command.ts commands doctor frame.ts report root-help.ts` | no `site/` folder; the frame's table holds `doctor audit guidance manifest help` (`src/lib/cli/frame.ts:18-24`) |
| `git grep -l '\.cairn-stock' -- src scripts examples` | 0 | nothing names the folder |
| `git grep -n 'cairn-adopt-list\|cairn-sites-list' -- . ':!docs/internal/plans'` | 3 hits | the two files' own `$id` lines and `BACKLOG.md` #168. No reader. Verdict: both go in `site-index`, and #168's list is reworded |
| `git grep -n child_process -- src/lib` | 0 | no child process in `src/lib` today; `eslint.config.js:68` (`CLI_ONLY`) allows one only under `src/lib/cli/` |
| `grep -n 'parts?:' src/lib/themes/*/*.svelte` | 10 | every view of both themes takes `parts`: `Home`, `ArticleView`, and `Archive` take `EntryRow`; `Layout` and `Error` take `SiteHeader` and `SiteFooter` |
| `find src/lib/stock src/lib/themes -name '*.svelte'` | 19, all under `src/lib/themes` | no stock `.svelte` view; take-over copies theme views and parts only |
| `npm run check:view-imports` | `OK` | the check the target names exists: `scripts/checks/check-view-imports.mjs` holds every relative import in `src/lib/themes` to a published path |
| `git grep -n -iE 'take-over\|take over\|give-back\|cairn update\|cairn pages\|cairn changes\|update model' -- docs/admin docs/editors docs/why-cairn.md docs/architecture.md skills claude README.md` | 0 | no page describes the four commands or `update`, so none becomes false |
| `git grep -l "The \`cairn\` command is being rebuilt" -- docs skills claude` | 23 | the banner `release-1` removes |
| `grep -n 'shellFor\|SiteFilesOptions' scripts/checks/api-surface.md` | 2 | `:231` `shellFor: (route: string, record: Pick<SiteRecord, "theme">) => string`; `:235` `SiteFilesOptions: { resources?; set? }` |
| `grep -n 'toHaveLength' src/tests/unit/conditions.test.ts` | 1 | `:129` pins 34 conditions; `cf-seed` adds one, so 35 after it |
| `siteFiles` on the showcase's record, from the built `./scaffold` | 31 shell, 12 generated, 12 owner | generated: `src/app.html`, `src/app.d.ts`, `src/admin.css`, `vite.config.ts`, `tsconfig.json`, `.gitignore`, `.gitattributes`, `.prettierrc`, `.prettierignore`, `cairn-audit.config.json`, `.github/workflows/check.yml`, `.github/workflows/deploy.yml`. `cloudflare.config.ts` is an owner's file, written only with resources (`src/lib/scaffold/site-files.ts:85-88`) |
| `node --input-type=module -e "…import('@glw907/cairn-cms/scaffold')…"` from `examples/showcase` | `cloudflareConfig shellFor siteFiles` | the published entry's runtime exports, each `@beta` |

`scaffold-showcase-equal.test.ts` fails "on no list" for any showcase file that is neither a `siteFiles` path
nor an exceptions entry, and an exception can't name a folder. So `.cairn-stock/` is not a `siteFiles` row, the
showcase commits no index, and only the writing commands (`take-over`, `give-back`, `update`) persist one. The
read-only commands (`pages`, `changes`) build the first-run index in memory. The equality test is unchanged.

## 4. Mechanisms, each with its label and probe

### 4.1 M1: two packed versions, installed with no published cairn (assembled, probed)

Assembled from npm's documented pieces: `npm pack --ignore-scripts`, a scoped registry in an npmrc
(`@glw907:registry=`), `npm_config_userconfig`, `prefer-offline`, and the registry's packument shape.

1. Pack the built engine and the dev package: `npm pack --ignore-scripts --pack-destination <dir>`, 1.4 s.
2. A fixture version is the packed tarball extracted, a named file edited, `package.json`'s version set, and
   packed again, 1.2 s. The version carries a hash of the edits, `0.99.0-rc.4.fixture-2e679143`, because
   `scripts/lab/link-consumer.mjs:4-12` records that npm's cache serves a stale build of a same-named tarball.
   Edits probed: a view's source and its built copy (`src/lib/themes/waymark/Home.svelte` and
   `dist/themes/waymark/Home.svelte`), a declaration (`dist/themes/waymark/ArticleView.svelte.d.ts`), and the
   built tables (`dist/scaffold/shell.js` and `dist/scaffold/generated.js`).
3. A copy of the showcase's tracked files outside the repository, its engine and dev package pinned to the
   packed versions, installed offline with the showcase's lockfile: `npm install --offline`, exit 0, 7.4 s,
   752 MB. Without the lockfile it fails offline: `npm error code ENOTCACHED … magic-string-1.5.2.tgz`. So
   the install rests on a warm npm cache. In CI the test step runs after `npm ci --prefix examples/showcase`,
   which warms it.
4. A test registry for the `@glw907` scope only: a 30-line `node:http` server that serves a packument per
   package and the tarballs, from a folder of `.tgz` files. With
   `npm_config_userconfig=<npmrc>` holding `@glw907:registry=http://127.0.0.1:<port>/` and
   `prefer-offline=true`, a plain `npm install @glw907/cairn-cms@0.99.0-rc.4.fixture.2
   @glw907/cairn-cms-dev@0.99.0-rc.4.fixture.2` exits 0 in 1.1 s. The registry log shows three packument GETs,
   no tarball GET, and no other host: the fixture tarball was already in npm's cache from step 3's install by
   path. So the packuments are proven, and a tarball served by the registry is not. `site-fixtures`' second
   title proves it on a fixture never installed by path, whose version carries a part unique to the run so no
   warm cache can serve it. The registry also serves `dist-tags`, set per test, so `cairn update`, `cairn
   update next`, and a tag that points the two packages apart all run. With it, `cairn update <version>` runs
   in a test as on a site, with no test-only seam.
5. npm saved `^0.99.0-rc.4.fixture.2` for both. A made site pins the engine exactly
   (`src/lib/scaffold/owner.ts:441-461`), so `update` passes `--save-exact`. The dev package stayed in
   `devDependencies`.
6. Restore: `git checkout -- package.json package-lock.json && npm install --offline` returns the first
   version in 0.6 s, and `git status --short` prints nothing.

### 4.2 M2: the network denied for `changes` (invented, probed)

Node 26.15.1's `--permission` refuses `fetch` with `ERR_ACCESS_DENIED`, but CI runs Node 24
(`.github/workflows/test.yml:24`), where `node --permission --allow-fs-read='*' -e "fetch(…)"` printed
`net ok 200` on 24.21.0. `unshare -rn` works on this workstation and is unprobed on GitHub's runners. The pick
is a preload on the child's command line, `node --import <deny-network.mjs> dist/cli/bin.js changes <page>`,
which replaces `net.Socket.prototype.connect` and `dns.lookup` with functions that throw. On Node 24.21.0,
`fetch` under it prints `net err network denied: socket` and `https.get` throws, and the control without it
prints `control ok 200`. The spec's row holds the control.

### 4.3 The control: two builds of the unchanged site

Two `npm run build` runs of the unchanged copy, each's `.svelte-kit/output/prerendered/pages/index.html`
diffed: three lines differ, `__sveltekit_at2igk` against `__sveltekit_1anjdef` (twice) and `version:
"1797822078853"` against `version: "1797822090380"`. A build is 13.6 s.

### 4.4 M4: take-over beside the shell, and into the route file (probed)

The rewrite, by hand on the installed `src/lib/themes/waymark/Home.svelte`: `../../delivery/index.js` to
`@glw907/cairn-cms/delivery`, `../../public/index.js` to `@glw907/cairn-cms/public`, `../../stock/date.js`
and `../../stock/home.js` to `@glw907/cairn-cms/stock/date` and `/stock/home`, and `./ArticleView.svelte` and
`./EntryRow.svelte` to `@glw907/cairn-cms/themes/waymark/…`. Each target is the `exports` key whose target
matches the file's built path: `./stock/*` maps `./dist/stock/*.js`, `./themes/*` maps `./dist/themes/*`.

- Into the route file, home: `npm run build` exit 0, `npm run check` `0 ERRORS 0 WARNINGS`. The HTML differs
  from the control in the scoped class (`svelte-1py0ti0` against `svelte-1ewzqr7`), the asset and chunk names,
  and the two control lines. With section 13's normalizer, equal.
- Into the route file, layout: `npm run build` exit 0 with no type error, and the home page links five sheets
  against six: `theme`, `site`, and both `theme-options` links are gone, since the shell's `sheets` prop
  (`src/lib/scaffold/shell.ts:106-122`) is no longer passed. The entry shell's `titleTemplate`, the error
  shell's `sheets`, and the preview shell's `PreviewBanner` and `preview` flag are lost the same way.
- Beside the shell, layout: the copy at `src/theme/Layout.svelte`, the shell's import changed to
  `#theme/Layout.svelte` (the site's `package.json` maps `#theme/*` to `./src/theme/*`). Build exit 0, check
  `0 ERRORS`, and the HTML equal after the normalizer, which also covers the head marker (`<!--1syfqmv-->`
  against `<!--1n68tof-->`).

### 4.5 M3: the version handoff (probed)

A script in the copy imported `@glw907/cairn-cms/scaffold`, ran `npm install` of a fixture whose built
`shell.js` and `generated.js` were edited, then read the tables three ways:

```text
before, in-process: "export { robotsTxt as GET } from '@glw907/cairn-cms/stock/robots';"
install exit 0 installed 0.99.0-rc.4.fixture-2e679143
same specifier after: "export { robotsTxt as GET } from '@glw907/cairn-cms/stock/robots';" same module object: true
query-busted index: "export { robotsTxt as GET } from '@glw907/cairn-cms/stock/robots';" vite.config.ts new text: false
child process: "// fixture: changed robots shell" true
```

The old process keeps the old modules, and a query on the index URL still reaches the cached transitive
modules. Only a child process reads the new version. So `update` imports everything it runs before the
install, and reads the new version's table by running `node --input-type=module` in the site, which imports
the published `./scaffold` entry and prints `siteFiles(record, { takenOver })` as JSON. Labeled assembled:
Node's ESM cache and `child_process` are documented, and the pairing is this probe's.

### 4.6 M6: the type check names a taken-over copy (probed)

A fixture whose `ArticleView.svelte.d.ts` drops `home?: HomeData;`, installed under a site that took over
`Home` beside its shell. `npm run check` exits 1, 4.2 s:

```text
ERROR "src/theme/Home.svelte" 77:23 "Object literal may only specify known properties, and '\"home\"' does not exist in type 'Props'."
ERROR "src/routes/(site)/preview/[token]/+page.svelte" 11:21 "Object literal may only specify known properties, and '\"home\"' does not exist in type 'Props'."
```

The restore of 4.1 step 6 then reads `0.99.0-rc.4` installed and a clean tree.

### 4.7 Hashing and formatters (probed)

The site's `npm run format` glob (`src/**/*.{ts,js,svelte,css}`, `*.ts`, `*.js`) leaves every shell and
generated file unchanged: `npx prettier --check` over the 43 paths passes all but two. An editor's
format-on-save would rewrite those two:

```text
cairn-audit.config.json: "sheet": [ … ] on four lines becomes one line
.github/workflows/deploy.yml:18: CF_SEND_TELEMETRY: "false" becomes 'false'
```

The pick: hash the file's text after CRLF is folded to LF, with SHA-256, as `hashContent` in
`src/lib/guidance/install.ts:27` does for guidance. A formatter that changes a file makes it read as edited,
which is the safe direction: `update` names it and never overwrites it. `update-files` makes the two texts
Prettier's fixed points and adds a check that runs the site's Prettier over every shell and generated file in
the test copy. The root has no `prettier` (`node -p` on `devDependencies.prettier` prints `undefined`), so the
check runs in the copy, which has it.

### 4.8 Times and space (probed)

| Step | Time |
| --- | --- |
| `npm pack --ignore-scripts` | 1.4 s |
| A fixture repack | 1.2 s |
| First offline install of a copy | 7.4 s |
| Install of a second version, then the restore | 1.1 to 4.2 s, then 0.6 s |
| `npm run check` in the copy | 4.2 to 5.4 s |
| `npm run build` | 13.6 s |
| `npx --no-install cairn doctor` | 4.2 s, `4 passed` today; `cf-doctor` adds two checks |

A copy is 752 MB. The first copy, made under `/tmp`, exhausted the tmpfs's inodes ("1 free inodes") and
stopped the session's shell. The harness takes its root from `TMPDIR` and otherwise `os.tmpdir()`, keeps
one installed copy per test file, and removes it in `afterAll`. A local run sets
`TMPDIR=$HOME/.cache/cairn-tmp`, as `scripts/lab/theme-fixture.mjs:27-29` already asks. CI's `/tmp` is disk.

### 4.9 Where the heavy tests run

`test.yml` runs the node test projects at line 70 and installs the showcase at line 106. That order is
behind #417's `[mechanism]` miss. `gate-tiers.md` runs the node projects whole in every task's fast lane. A
752 MB install there would land on every later task's gate and on `/tmp`. The pick: a Vitest project, `site-copies`,
that `test:node-projects` and `npm test` don't name, holding `src/tests/unit/site-copies.test.ts`, which the
`unit` project excludes as it excludes the dist-spawn files (`vitest.config.ts:105-112`). `npm run
test:site-copies` runs it. A `test.yml` step after the showcase install runs it in CI; that step is a held file,
so it rides `site-ci`, a leaf nothing waits on. Until `site-ci` merges, each task's row runs the whole project
locally on its final commit. Passed over: the `unit-dist-spawn` project, for the lane cost; and a seam that
fakes the install, which proves less than npm.

## 5. What round `cf` leaves behind

| Task | Files this round reads | What it leaves |
| --- | --- | --- |
| `cf-switch` (#442, merged) | `src/lib/scaffold/**` | the tables of section 3; `wranglerConfig` gone; `./scaffold` exports `siteFiles`, `shellFor`, `cloudflareConfig` and the types `SiteFile`, `SiteFileKind`, `SiteFilesOptions`, `CloudflareResources`, each `@beta` (`src/lib/scaffold/index.ts`). `shellPaths` stays internal |
| `cf-seed` (#443, open) | `src/lib/vite/**`, `src/lib/diagnostics/conditions.ts` | `readCloudflareConfig` through `./internal`; one condition, so `conditions.test.ts` pins 35 |
| `cf-doctor` | `src/lib/cli/doctor/**`, `src/lib/cli/commands/doctor.ts` | `config.site-record` and `config.observability` in `CHECK_IDS`; the doctor's help no longer names Wrangler. `update`'s record check runs this doctor |
| `cf-signin` | `src/lib/vite/**` | the `.dev.vars` copy; nothing this round reads |
| `cf-evals`, `cf-docs-admin`, `cf-docs-skills` | `.claude/**`, `docs/admin/**`, `skills/**` | Wrangler-free pages; no page on these commands |
| `cf-catalog`, `cf-guard` | `scripts/catalog/**`, a workflow | nothing this round reads |
| `cf-final` | `package.json`, `package-lock.json`, `scripts/checks/**` | the root's `wrangler` gone; the backlog drops #770, #302, #635, #605 |

The frame and its commands are unchanged by every cf task but `cf-doctor`. Round `cf` has closed when
`cf-final` and `cf-guard` have merged.

## 6. The options for each choice

**Where a taken-over view lives (Question 1).** (a) Into the route file, as the target and route item 1 say:
works for `Home` and `Archive`, whose shells pass `{data}` alone, and silently breaks the other four (4.4).
Making it work means a Svelte source transform that splices the shell's wiring into the view, or moving
`sheets` and `titleTemplate` into the views, which record 0010 put in the shells because a packaged view can't
import the site's `#theme/*.css?url`. A view two routes draw (`ArticleView`) becomes two copies. (b) The pick:
beside the shell, under `src/theme/`, imported as `#theme/<Name>.svelte`, the form the target already gives a
named part (it named `src/parts/`; one folder serves both). The route file stays a shell that `update` can
rewrite, one copy serves every route that draws the view, and each view's doc comment already says a copy
"rewrites each [relative import] to `@glw907/cairn-cms/...` and nothing else."

**How the new version's table is read.** (a) In-process: returns the old tables (4.5). (b) The new bin runs
the rest of `update` under a flag: a hidden cross-version command. (c) The pick: a child `node` that imports
the published `./scaffold` entry and prints JSON. The cross-version contract is the published entry, which
has a surface snapshot.

**How a test gets a second version.** (a) Install tarballs by path: needs a test-only way to name a tarball in
`cairn update`. (b) Verdaccio: a new dependency. (c) The pick: the `@glw907` scoped test registry of 4.1.

**The diff `changes` and `update` print.** (a) A diff package: a runtime dependency every site installs. (b) A
line diff written in the module. (c) The pick: `git diff --no-index --no-color`, through the one child helper,
since `update` needs git already. A site is a git repository by setup.

**What is hashed.** (a) Raw bytes: a Windows checkout with `core.autocrlf` reads every file as edited. (b) The
pick: the text with CRLF folded to LF. (c) Text after Prettier: needs the site's formatter at run time.

**When the first index is written.** (a) On any command: `pages` in the showcase would leave an untracked
file. (b) The pick: by the writing commands; the read-only ones build it in memory.

**What `update` installs with no version named (Question 3).** (a) The pick: the `latest` tag. (b) The tag the
installed version carries, which needs a registry read the command doesn't otherwise make. ROADMAP's 2026-07-02
beta gate rules `1.0.0-beta.N` on a `beta` tag, and the release round sets the scheme.

**A shell or generated file that differs, with no index.** (a) The owner's, as the target says: `update` would
then never touch it again, though cairn wrote it. (b) The pick: edited, so it is kept, named, and never
overwritten, exactly as an edit after an index exists.

**What a clean tree is, and what the restore touches.** (a) `git stash` and `git clean`: they reach ignored
files such as `.dev.vars`. (b) The pick: `git status --porcelain` prints nothing, so untracked files count and
ignored ones don't; the restore puts back `package.json`, the lockfile, and the paths `update` wrote or deleted,
from the list it keeps as it writes, then reinstalls. No whole-tree checkout.

**A taken-over view the new version dropped.** (a) A published table of views: more surface. (b) A throw from
the new version's `shellFor`: a cross-version contract on an error. (c) The pick: the child checks that the
copy's `module` file exists in the new package, and fails with `site.view-dropped`.

**Installing a tag.** (a) Resolve the tag for the engine, then install the dev package at that version: two
installs. (b) The pick: one `npm install` of both packages at the given spec, then a check that both resolved to
one version, failing with `site.update-versions-differ` and restoring.

**Where the index writer and the write guard land.** In `take-over`, their first production caller, since
`check:dead-code` refuses an export nothing calls. Taking over a part is a separate task after it, to keep each
under the cap.

**The record check.** (a) `readSiteRecord` alone. (b) The pick: the new version's `cairn doctor`, which must exit
0 as the site's CI requires (command Ruling 3), and whose `config.site-record` reads the record against
`cloudflare.config.ts` after `cf-doctor`.

## 7. The screen, and the three records

The screen (`planning-a-system.md`) over this spec's choices. Passed: the index format and its bootstrap
(tests 5 and 6: `new`, `add`, `update`, `take-over`, and `give-back` keep it); where a taken-over view lives
(tests 1, 2, 5); `update`'s child read through `./scaffold` (tests 4, 5, 6: the first child process in
`src/lib`). Screened out: the scoped test registry (test-only, cheap to replace); `git diff --no-index`
(swappable behind one function); the `latest` default (one constant); the doctor as the record check (one
call).

`site-index` writes `0018-the-stock-index-records-what-cairn-last-wrote.md`, drafted:

> Context: a made site's shells and generated files are cairn's until someone edits one, and no marker in a
> file says so. Decision: `.cairn-stock/index.json` records, per path, the kind and the SHA-256 of the text
> cairn last wrote, with CRLF folded to LF; the engine version; and each taken-over view or part with its copy's
> path, its stock module, the version, and its pristine copy's path under `.cairn-stock/`. A file whose hash
> matches is untouched. With no index, a command builds one: each shell or generated file equal to the
> installed version's `siteFiles` text is stock, and each that differs is edited, so it is kept, named, and
> never overwritten. An owner's file is never indexed. Only a command that writes files writes the index. Options passed over: comparing with the installed `shellFor`, which reads a changed stock text as an
> edit; a marker comment, which needs three comment forms and is the file the person edits. Consequences:
> `new` and `add` write the index too; a formatter that rewrites a file makes it read as edited, so `update`
> names it and never overwrites it.

`site-shells` writes `0019-a-taken-over-view-lives-beside-its-shell.md`, drafted from section 6's first
choice: the copy under `src/theme/`, the shell repointed by `shellFor(route, record, { takenOver })`, and a
part passed through `parts={{ … }}`.

`update-install` writes `0020-cairn-update-reads-the-new-version-through-the-published-scaffold-entry.md`,
drafted from 4.5 and section 6's choices, with the order: an empty `git status --porcelain`, the old tables
read, one install of both packages with `--save-exact` and a check that they resolved to one version, the
child read with its check for dropped views, the writes, the type check and the new doctor, and on any failure
the restore of `package.json`, the lockfile, and each path `update` wrote or deleted, then a reinstall.

## 8. The day's start conditions

`claude-sessions` and `gh` on 2026-12-20: `cf-chain` runs round `cf`; `cf-switch` merged as #442; `cf-seed` is
open as #443. The launch rows, run by your session from a main checkout level with `origin/main`:

| # | Command | 2026-12-20 | At launch |
| --- | --- | --- | --- |
| 1 | `gh pr list --repo glw907/cairn-cms --state merged --search "head:worktree-cf-final" --json number --jq length`; the same for `cf-guard` | 0; 0 | 1; 1 |
| 2 | `gh pr list --repo glw907/cairn-cms --state open --search "head:worktree-cf-" --json number --jq length` | 1 (#443) | 0 |
| 3 | `npm run package`, then from `examples/showcase`: `node --input-type=module -e "const m=await import('@glw907/cairn-cms/scaffold');console.log(Object.keys(m).sort().join(' '), m.shellFor.length, typeof m.siteFiles)"` | `cloudflareConfig shellFor siteFiles 2 function` | the same |
| 4 | from `examples/showcase`: `node --input-type=module -e "const {siteFiles}=await import('@glw907/cairn-cms/scaffold');const r=JSON.parse((await import('node:fs')).readFileSync('cairn-site.json','utf8'));const f=siteFiles(r);console.log(['shell','generated','owner'].map(k=>f.filter(x=>x.kind===k).length).join(' '), f.filter(x=>x.kind==='generated').map(x=>x.path).filter(p=>p==='vite.config.ts'\|\|p.startsWith('.github/')).join(' '))"` | `31 12 12 vite.config.ts .github/workflows/check.yml .github/workflows/deploy.yml` | the same |
| 5 | `ls src/lib/cli/site 2>&1 \| head -1`; `git grep -l '\.cairn-stock' -- src scripts examples \| wc -l`; `grep -c "import('./commands/" src/lib/cli/frame.ts` | no such file; 0; 5 | the same |
| 6 | after row 3's build: `node --input-type=module -e "const c=await import('./dist/cli/doctor/checks.js');console.log(c.CHECK_IDS.join(' '))"` | `config.site-config config.dependency-floors config.csrf-trusted-origins config.no-referrer-blanket` | each of those four plus `config.site-record` and `config.observability`, by membership in any order |
| 7 | `grep -c 'parts?:' src/lib/themes/*/*.svelte \| awk -F: '{s+=$2} END {print s}'`; `npm run check:view-imports` | 10; `OK` | 10; `OK` |
| 8 | `ls docs/decisions \| tail -1`; `grep -o 'toHaveLength([0-9]*)' src/tests/unit/conditions.test.ts` | `0017-…`; `toHaveLength(34)` | `0017-…`; any count, recorded as `site-index`'s Today, since `cf-seed` and `cf-doctor` both edit `conditions.ts` |
| 9 | `ls schema/cairn-adopt-list.schema.json schema/cairn-sites-list.schema.json` | both | both |
| 10 | `node -p "require('./package.json').devDependencies.prettier"` | `undefined` | `undefined` |
| 11 | `claude -p "/usage" --model haiku < /dev/null` | 25% all models, 5% Fable, read 2026-12-20 | under 95 percent |

A row that differs holds the launch for an amendment, which screens the tiers again and rewrites `Stops:`.

Amended 2026-12-20: the chain launches beside round `cf`. Rows 3 to 5, 7, 9, 10, and 11 were measured again at
`380a6d4f7` before the launch and print the values above. Rows 1, 2, 6, and 8 hold for `site-index`.

## 9. Like tasks and minutes

`task-report --since 2026-12-14 --repo cairn-cms` gives aggregates only: 37 scored tasks, planned median 80,
actual median 75, p90 140, actual over planned median 1.0 and p90 2.0; CI wait median 39 minutes. The per-task
pairs from the `task-score` comments:

| Task | Planned | Actual | Like |
| --- | --- | --- | --- |
| `command-frame` | 75 | 85 | a new command and its frame rows: `site-index` |
| `command-audit` | 90 | 95 | a command over existing code: `take-over` |
| `command-doctor` | 90 | 62 | a command with a loader and two reports: `update-install` |
| `command-csrf` | 60 | 42 | two checks with tests: `take-over-part`, `give-back`, `changes` |
| `cf-writer` | 60 | 59 | a scaffold writer and surface rows: `site-shells` |
| `cf-serve` | 85 | 45 | a proof harness: `site-fixtures` |
| `cf-seed` | 75 | 94 | a reader with ported tests |
| `cf-admin-css` | 75 | 150 | three fix rounds on a build question |
| `cf-scaffold` | 90 | 99 | a cross-cutting change with its equality test: `update-files` |
| `cf-guard` | 50 | open | a workflow step with `## Before merge`: `site-ci` |

## 10. The tasks' commands against the denials log

`~/.local/state/claude-denials.jsonl` holds 28 rows under cairn-cms since 2026-11-20. Those that bear on
these tasks: `pkill -f` and bare `kill` were refused (2026-11-30, 2026-12-10), so a server a task starts by
hand stops with `claude-kill <pid>`; the test registry runs inside the test process and closes in `afterAll`.
`git restore --source=… --worktree -- src/lib` was refused (2026-12-05), so a task never restores the
worktree by hand; the command's restore runs inside a test copy. No `npm pack`, `npm install` in a temp
folder, or `vitest` row was refused.

## 11. Backlog verdicts

A read-only Sonnet sweep of milestone `setup design` and the On touch items the spec's files match, at
`380a6d4f7`. `check-backlog --due` prints 13 lines, so a full sweep is due.

| # | Verdict | Where it goes |
| --- | --- | --- |
| #792, #560, #462, #464, #453, #469, #470, #423, #796 | keep | milestone `setup design`, round `setup` |
| #553, #461, #463, #405, #468, #408, #473, #422, #424, #397 | keep | milestone `setup design`, round `access` |
| #355, #356, #349 | keep | on touch `scripts/gate/` |
| #770, #302, #605, #635 | drop, by round `cf` | `cf-final` lands them |
| #400 | reword | cut its second sentence: both headings exist at `docs/admin/before-you-start.md:40,56` |
| #168 | reword | the schema list becomes `cairn-auth-check`, `cairn-doctor`, `cairn-health`, `cairn-health-summary`, `cairn-logs`, `cairn-pages`, `cairn-setup-event`, `cairn-stock-index`, `cairn-theme-check`; cut "If the rebuilt command drops one…" |
| #776 | fold into `site-index` | `src/lib/cli/frame.ts:40` loads a command outside the `try`; the task adds five commands through that line |
| #784, #778, #775, #773, #710, #793, #756, #762, #745, #329, #752, #749, #581, #794, #795 | keep, placement unchanged | none fires on this round's lines |

None of `setup design` folds: each is `cairn new`'s, a credential's, or the gate harness's. The milestone stays
open for rounds `access` and `setup`.

## 12. Help texts

Written from the target's command table (`2026-11-17-route-target.md`, "The `cairn` command"), not from a
build. Each task's fixture equals its block. `update-install` records the first `update` root line and the first
`update.txt`, and `update-files` replaces both with the second, so the help never claims a rewrite the installed
command doesn't make. A shell is what `siteFiles` calls a `shell`: the 31 short files cairn writes, route files among them.

Root help, the five lines after `manifest`:

```text
  pages               List pages, parts, and cairn's files, and their state.
  take-over <page>    Copy a page or part into the site to edit it.
  changes <page>      Show what the installed cairn changed in a page or part.
  give-back <page>    Use the stock page or part again, deleting the copy.
  update [<version>]  Install a version of cairn.
```

`update-files` replaces the last line with:

```text
  update [<version>]  Install a version of cairn and update its files.
```

`pages.txt`:

```text
Usage: cairn pages [--json]

List the pages and parts the site's theme offers, and every shell and
generated file cairn writes. A page or part is marked stock or taken over. A
shell or generated file is marked stock, if it matches what cairn wrote,
taken over, edited, or missing. Run it in the folder that holds the site's
package.json. It writes no file.

Options:
  --json       Print the list as JSON that follows the package's
               schema/cairn-pages.schema.json.
  -h, --help   Print this help.

Exit codes:
  0  Listed.
  1  The run failed.
  2  An extra argument or an unknown option.
```

`take-over.txt`:

```text
Usage: cairn take-over <page>

Copy a page or part into the site so you can edit it. The copy goes to
src/theme/<page>.svelte, with its imports pointing at the package, and each
shell that uses the page or part imports the copy instead. It saves the stock
text under .cairn-stock/ and records the copy in .cairn-stock/index.json, for
the changes, give-back, and update commands to compare with. Commit
.cairn-stock/ with the copy. The update command never edits the copy. It
refuses, and writes nothing, when a shell it would rewrite was edited or a
file already sits at the copy's path. Run it in the folder that holds the
site's package.json.

Arguments:
  <page>       A page or part that cairn pages lists, such as Home or
               EntryRow, in the same case.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Taken over.
  1  The page is unknown or already taken over, a shell was edited, the
     copy's path is taken, or the run failed.
  2  No page named, an extra argument, or an unknown option.
```

`changes.txt`:

```text
Usage: cairn changes <page>

Show what the installed version of cairn changed in a page or part since the
site took it over. The diff runs from the stock text saved under .cairn-stock/
to the installed version's text. Your edits to the copy aren't part of it. It
reads only files in the site and makes no network request. Run it in the
folder that holds the site's package.json. It writes no file.

Arguments:
  <page>       A page or part the site took over, as cairn pages lists it.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Compared. No diff prints when the installed version didn't change the
     page.
  1  The page isn't taken over, or the run failed.
  2  No page named, an extra argument, or an unknown option.
```

`give-back.txt`:

```text
Usage: cairn give-back <page> [--force]

Delete the site's copy of a page or part and use the stock one. It deletes
the copy and the stock text saved under .cairn-stock/, and each shell that
imported the copy imports the stock page or part again. It refuses when the
copy was edited, which means any difference from the saved text, formatting
included. It also refuses, and writes nothing, when a shell it would rewrite
was edited. Run it in the folder that holds the site's package.json.

Arguments:
  <page>       A page or part the site took over, as cairn pages lists it.

Options:
  --force      Give the page back even though the copy was edited. The edits
               are deleted.
  -h, --help   Print this help.

Exit codes:
  0  Given back.
  1  The copy was edited and --force wasn't given, a shell was edited, the
     page isn't taken over, or the run failed.
  2  No page named, an extra argument, or an unknown option.
```

`update.txt`, as `update-install` records it:

```text
Usage: cairn update [<version>]

Install @glw907/cairn-cms and @glw907/cairn-cms-dev at one exact version. Run
it in the folder that holds the site's package.json, in a Git working tree
with no uncommitted change. After the install, it runs the site's type check
and cairn doctor, and a doctor warning counts as a failure. If anything fails,
it restores every file and the version it started with, and prints what
failed.

Arguments:
  <version>    The version or npm tag to install. Default: latest.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Updated.
  1  The tree had uncommitted changes, the install failed, a check failed or
     warned, or the run failed. No file is left changed.
  2  An extra argument or an unknown option.
```

`update.txt`, as `update-files` records it:

```text
Usage: cairn update [<version>]

Install @glw907/cairn-cms and @glw907/cairn-cms-dev at one exact version, and
update the files cairn wrote. Run it in the folder that holds the site's
package.json, in a Git working tree with no uncommitted change. For each shell
and generated file that still matches what cairn last wrote, it writes the new
version's text. It writes the shells the new version adds, and keeps and names
a file already at one of their paths. It deletes the shells of routes the new
version drops, and a dropped route that imports a taken-over copy keeps its
files, each named. A file that differs from what cairn last wrote is kept and
named, and for a generated file the report prints the change to make by hand.
After the install, it runs the site's type check and cairn doctor, and a
doctor warning counts as a failure. If anything fails, including a taken-over
page the new version no longer has, it restores every file and the version it
started with, and prints what failed.

Arguments:
  <version>    The version or npm tag to install. Default: latest.

Options:
  -h, --help   Print this help.

Exit codes:
  0  Updated.
  1  The tree had uncommitted changes, the install failed, a check failed or
     warned, or the run failed. No file is left changed.
  2  An extra argument or an unknown option.
```

## 13. Task notes the spec points at

**The index**, `.cairn-stock/index.json`, with its schema `schema/cairn-stock-index.schema.json`:

```json
{
  "engine": "0.99.0-rc.4",
  "files": { "src/routes/robots.txt/+server.ts": { "kind": "shell", "sha256": "…" } },
  "takenOver": {
    "Home": {
      "copy": "src/theme/Home.svelte",
      "module": "themes/waymark/Home.svelte",
      "engine": "0.99.0-rc.4",
      "pristine": ".cairn-stock/src/theme/Home.svelte"
    }
  }
}
```

A shell's hash is of the text `shellFor(route, record, { takenOver })` wrote with the index's names. The
theme's `src/theme/theme.css` shell gains `@source not "../../.cairn-stock";` beside its `.claude` line, so
Tailwind never scans a pristine copy.

**`pages --json`**, validated by `schema/cairn-pages.schema.json`: `{ engine, theme, pages: [{ name, kind:
"view" | "part", state: "stock" | "taken-over", routes: [path], copy? }], files: [{ path, kind: "shell" |
"generated", state: "stock" | "taken-over" | "edited" | "missing" }] }`. The names are the files' stems:
`Home`, `ArticleView`, `Archive`, `Layout`, `Error` (views) and `EntryRow`, `SiteHeader`, `SiteFooter`
(parts). `site-shells` holds the table of views, parts, and the routes that draw each, with a test that holds
the parts against each theme view's `parts` prop.

**`shellFor`'s option**: `shellFor(route, record, options?: ShellOptions)`, with `ShellOptions { takenOver?:
readonly string[] }`, and `SiteFilesOptions.takenOver` passing it through. A taken-over view's shell imports
`#theme/<Name>.svelte`. A taken-over part adds `import <Name> from '#theme/<Name>.svelte';` and `parts={{
<Name> }}` to each shell whose view takes it. With no names, every text is byte-equal to today's.

**The import rewrite.** For each relative specifier in the copied source: resolve it to `src/lib/<file>` in
the installed package, map it to `./dist/<file>` with `.ts` as `.js`, and take the `exports` key whose target
leaf matches, the wildcard filled. No match fails the take-over with a condition, which `check:view-imports`
keeps from happening on a released version.

**Conditions**, each a `CairnError` anchored at `is-it-working.md#fix-what-the-error-message-names`, by the
task that adds it. Each task moves the `conditions.test.ts` count and, through the Docs row, adds the entry and
corrects the page's two counts.

| Id | Task | Raised when |
| --- | --- | --- |
| `site.index-unreadable` | `site-index` | `.cairn-stock/index.json` fails its schema |
| `site.unknown-page` | `take-over` | a name `cairn pages` doesn't list |
| `site.page-taken-over` | `take-over` | the page is already taken over |
| `site.import-unpublished` | `take-over` | a relative import maps to no `exports` key |
| `site.shell-edited` | `take-over` (the write guard) | a shell or generated file to rewrite differs from its index hash |
| `site.path-taken` | `take-over` | a file already sits at the copy's path |
| `site.copy-edited` | `give-back` | the copy differs from its saved text and `--force` is absent |
| `site.page-not-taken-over` | `give-back` | `give-back` or `changes` names a page not taken over |
| `site.tree-not-clean` | `update-install` | `git status --porcelain` prints anything |
| `site.update-install-failed` | `update-install` | `npm install` exits non-zero |
| `site.update-versions-differ` | `update-install` | the two packages resolve to different versions |
| `site.update-check-failed` | `update-install` | `npm run check` or the new `cairn doctor` exits non-zero |
| `site.view-dropped` | `update-files` | a taken-over view's module file is gone from the new package |

**The child helper.** `changes` adds `src/lib/cli/site/child.ts`, the one function that starts a
process, so round `access` narrows `CLI_ONLY` to it and scrubs its environment (route round 13, item 2).

**The harness** (`site-fixtures`), helpers under `src/tests/unit/` whose names start with `_`, as
`_pack-manifest.ts`'s does: `_site-pack.ts` packs the engine and dev package once per run; `_site-fixture.ts`
makes a fixture version from named edits, its version suffixed with a hash of them; `_site-registry.ts` is the
scoped registry, started and closed by the test, serving packuments, tarballs, and `dist-tags` set per test;
`_site-copy.ts` copies the showcase's tracked files to a folder named `cairn-site-copy-<pid>` under `$TMPDIR`
(or `os.tmpdir()`), pins the two packages to the base fixture B0 from the registry, installs with the
showcase's lockfile and `prefer-offline`, commits, and removes the copy in `afterAll`. Every folder the harness
makes, the pack's and the registry's included, sits under `$TMPDIR` and goes in `afterAll`.
`src/tests/fixtures/deny-network.mjs` is M2's preload. `src/tests/unit/site-copies.test.ts` proves the harness
with seven titles: 'a copy installs the packed engine from the test registry', 'a fixture version never
installed by path is fetched as a tarball from the test registry', 'a fixture version installs over it and
restores', 'a fixture edit to the built shell table reaches a child read', 'a fetch under the network preload
throws', 'the copy type-checks and builds', and 'puts every folder it makes under TMPDIR'. Every later task
adds its titles to that file, one per row that runs in a copy.

**The normalizer** for route item 1, applied to both HTML files before `diff`:
`sed -E 's/svelte-[a-z0-9]+/svelte-H/g; s/<!--[a-z0-9]{6,8}-->/<!--H-->/g; s#(_app/immutable/[a-z]+/[A-Za-z0-9_.-]*\.)[A-Za-z0-9_-]{8}\.(js|css)#\1H.\2#g; s/__sveltekit_[a-z0-9]+/__sveltekit_H/g; s/version: "[0-9]+"/version: "V"/'`.

**The fixtures.** Each is the packed tarball with named edits, its version suffixed with a hash of them.

| Fixture | Edits | Used by |
| --- | --- | --- |
| B0 | none: the packed `HEAD` under a fixture version, so a restore can't be served the published `0.99.0-rc.4` | every copy's first install |
| H | none, its version also carrying a part unique to the run | `site-fixtures`' second title |
| C1 | `src/lib/themes/waymark/Home.svelte` and `dist/themes/waymark/Home.svelte`: `TAG_FILTER_MIN_ENTRIES = 12` becomes `10` | `changes` rows 1 and 2 |
| U0 | `dist/themes/waymark/ArticleView.svelte.d.ts` drops `home?: HomeData;` | `update-install` rows 1 and 4 |
| U-ok | `dist/scaffold/shell.js`: a comment line added to the robots shell | `update-install` rows 2 and 3, under `latest` and `next` |
| U-split | B0's dev package with U-ok's engine, served as one `latest` | `update-install` row 3's third case |
| U1 | `dist/scaffold/shell.js` adds `src/routes/humans.txt/+server.ts` and `src/routes/security.txt/+server.ts`, changes the robots shell, and drops the `feed.json` shell; `dist/scaffold/generated.js` changes `vite.config.ts` and `.github/workflows/check.yml` | `update-files` rows 1 and 2 |
| U2 | `dist/scaffold/shell.js` drops both archive shells | `update-files` row 2 |
| U3 | U1's edits and U0's | `update-files` row 5 |
| U4 | `src/lib/themes/waymark/Archive.svelte` and its `dist` files removed | `update-files` row 6 |

Before U1, the copy edits the sitemap shell and `check.yml`, occupies `src/routes/humans.txt/+server.ts`, and
commits. U2 and U4 run on a copy that took over `Archive`. U3 runs on a copy indexed by a take-over then a
give-back of `Archive`, committed, and on a fresh copy with no index; it fails at the type check, after the
writes, so its report lists `security.txt` written and `feed.json` deleted before the failure.

**The guards**, from the cf spec: the test guard
`git diff <base>...HEAD -- src/tests examples/showcase/e2e scripts packages | grep -cE '^\+.*(\.(skip|skipIf|runIf|todo|only|fails|fail|fixme)\b|\b(skip|todo):)'`
prints 0; `git diff <base>...HEAD -- src/tests | grep -cE '^-\s*(it|test)\('` prints 0, since no task deletes
a test; and `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c -- '-snapshots/'` prints 0.

**Fixture names.** No committed file is named `hooks.server.ts` or `CLAUDE.md` or sits under a
`preview/[token]/` folder: those match Ask-only globs (`claude-show-merge --ask-only glw907/cairn-cms`;
`PurePosixPath('src/tests/fixtures/x/src/hooks.server.ts').full_match('**/hooks.server.ts')` is `True`), so a
test builds such trees at run time.

## 14. Planning misses from rounds `command` and `cf`, traced

| Miss | Where it lands here |
| --- | --- |
| #436 `[file-list]`: a new public export needs `scripts/checks/check-self-use-allowlist.json` | `site-shells`' `Files:` |
| #417 `[mechanism]`: a probe on the showcase, which CI hasn't installed when unit tests run | the `site-copies` project, a copy installed per test file, and `site-ci`'s `test.yml` step after the showcase install (4.9) |
| #417 `[stale-fact]`: `conditions.test.ts` pins the count | each task with a condition carries `src/tests/**` and the count row |
| #418 `[file-list]`: help text and its fixture outside `Files:` | every command task lists `src/lib/cli/**` and `src/tests/**` |
| #416 `[file-list]`: `check-backlog` fails on an item naming a deleted file | no task deletes a file a backlog item names; the schema removals are named by #168, which names no path |
| #439 `[file-list]`: a deleted export forced edits elsewhere | none deleted; `shellFor` gains an optional argument |
| #442 `[file-list]`: closing an item needs `BACKLOG-ARCHIVE.md` | no task writes the backlog; your session's closeout does |
| #443 `[stale-fact]`, `[mechanism]`: a row's command not run | each row below was run today or is marked unrun with its reason |
| #432 `[stale-fact]`: a grep pattern that matched nothing | the normalizer and the preload were run on real output (4.2 to 4.4) |

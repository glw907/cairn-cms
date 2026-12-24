# Research for the `setup-local` spec

Evidence for `2026-12-23-setup-local-spec.md`, measured on 2026-12-23 at `origin/main`
`cd74ffcaca667b6f79a2f4c47985138610b67225`. Probes ran in a copy of the worktree under `~/.cache/cairn-tmp/`, with the
packed engine served by a scoped registry on a loopback port, as the site-copies harness serves it. The copies are
removed. Host: Linux, Node 26.15.1, npm 11.21.3. CI runs Node 24.

## 1. Rulings and sources

- Geoff's words of 2026-11-08, 2026-11-17, 2026-12-20, and 2026-12-23 are quoted in the spec's Intent.
- The route: `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, round 12 (`basics-3`) and round 14
  (`setup-1`). The target: `2026-11-17-route-target.md`, "The launcher" and "What a made site contains".
- The step list and the runner's shape: `~/.local/state/desk/handover/2026-11-17-cairn-command-design.md`, "One command from
  keystroke to provider call": "Each step is an object with an id, a `run(ctx)`, and a `done(ctx)` that a resume asks
  first. The runner is the only code that writes state."
- Records that bind the round: 0001 (a new entry point goes in `knip.jsonc` with its reason), 0003 (typed errors), 0011
  (`siteFiles` is the one table), 0015, 0018 ("When `cairn new` and `cairn add` land, they write the index too"), 0020.
- Ruling `scaffold-published-entry`: `/scaffold` is a published entry. No task changes its types.
- Scope (`cairn-judging-scope`): `cairn new` is on the 1.0 checklist, and no task here adds a public export.

## 2. The reader's findings, checked

| Finding | Result |
| --- | --- |
| `manifest` can run before `write-config` | True. With `cloudflare.config.ts` moved away, `npx --no-install cairn manifest` exits 0 and prints `index.json: 11 entries, 11 changed`. It writes no `.cloudflare/`. So the provider steps can sit anywhere before `write-config` |
| #807: the `manifest` step fixes a fresh build | True for both kinds. Without `src/content/.cairn/index.json`, `npm run build` exits 1 with `ENOENT: no such file or directory, open '/src/content/.cairn/index.json'`. After the step, a blog on Survey and an organization on Pennant both build |
| `publish.mjs` switches demos to the set | True (`scripts/catalog/publish.mjs:334-336`). Today the switched demo fails: `homeTitle` throws `ENOENT` on `sets/blog/src/content/pages/home.md` |
| A merge publishes `sets/blog/1.0.0.tgz`, create-only | True (`publish.mjs:362-364`). The live index lists `organization` 1.0.0 alone. A live demo rebuilds only when its theme's folder digest changes (`:283-285`), so the merge redeploys none |
| The reader's list of files to repoint | One wrong, one missing. `demo.test.mjs` needs new cases, and `docs/internal/theme-catalog.md` needs its step 4 rewritten. The rebuilt list is in section 6 |
| `check:dead-code` fails on an unreached runner | True. A planted `src/lib/cli/setup/run.ts` prints `new finding: … (nothing in production reaches it…)`. With one entry in `knip.jsonc`, it exits 0, as do `check:layers` and `check:errors` |
| No task needs a file under `scripts/checks/**` | True for every task's `Files:` line. The lint rule is in `eslint.config.js`, which isn't on the Ask-only list |
| An offline install without a lockfile fails, so the test seeds the showcase's | Seeding works, and it also pins the versions: after `npm install`, `svelte`, `@sveltejs/kit`, `vite`, and `cf` match the showcase's lockfile. An unseeded install took newer ones (`svelte` 5.63.0 against 5.59.2), which would let an upstream release turn CI red |
| npm skips `pre` scripts under the flag | True for `npm run --ignore-scripts`. A made site has one such script, `pretest:unit`. The flag goes on installs alone, so it still runs |

**Two findings the reader didn't have.**

1. Once `sets/blog` exists, every tool site mixes it into its own content. `write-site.mjs --new` reads the showcase's
   record, whose kind is `blog`, so it lays the blog set, and `writeMadeSite` then copies the requested content on top. A
   site made for the organization set held ten posts, seven of them the blog's, and `about.md` and `author.md`. Pennant's
   next live demo would have shown them. `writeMadeSite` must empty `src/content` and `static` first. With that change
   Pennant's demo holds the organization's pages alone.
2. `claude-show-merge` refuses a pull request over 400 changed lines, tests included, and merge terms don't lift that
   (`--terms` "passes an Ask task", and "Every other check still runs"). `update-install` (838 lines) and `update-files`
   (1,259) stopped there. So the tasks here are cut small.

## 3. Searches

| Search | Count | What it shows |
| --- | --- | --- |
| `git grep -n 'demo-content\|DEMO_CONTENT_DIR' -- ':!docs/internal' ':!CHANGELOG*' ':!BACKLOG*'` | 12 lines in 7 files | section 6 |
| `git ls-files scripts/catalog/demo-content \| wc -l` | 13 | 11 Markdown files, one image, and `src/content/.cairn/index.json` |
| ``git grep -c '`/admin' -- scripts/catalog/demo-content/src/content/posts`` | 3 lines in 2 files | #484 names two. The third is step 1 of "Invite an editor", `/admin/editors` |
| `git grep -l child_process -- src/lib` | 1 | `src/lib/cli/site/child.ts` |
| `grep -rn "runChild('npm'" src/lib/cli` | 3 | `update.ts:106`, `:125`, `:174` |
| `git grep -n 'npm install' -- src/lib/scaffold claude/snippets examples/showcase/.github` | 8 lines | `generated.ts:247`, `:286`, and the comment at `:290`; `owner.ts:505`, the README; `check.yml:19` in the snippet; the showcase's two workflows |
| `git grep -n 'writeMadeSite(' -- ':!docs'` | 6 | the definition, `theme-fixture-copy.mjs`, `theme-fixture.mjs`, `home-fixture.ts`, `record-build.test.mjs`, and the docs evals' `site-fixture.mjs`. Each keeps today's content through the default |
| `grep -n toHaveLength src/tests/unit/conditions.test.ts` | 1 | pins 49 conditions |
| `git grep -n 'cairn new' -- src/lib` in help texts | 0 | `cairn --help` lists no `new`, and `cairn help` prints nothing about setup |

`check:readiness` needs each condition's `docsAnchor` to name a real heading, not to have its own entry. So the
`setup.` conditions anchor at `is-it-working.md#fix-what-the-error-message-names`, and their entries on that page wait for
the round that ships `cairn new`. The page's own count, 23, counts its entries and stays true.

## 4. Mechanisms

| # | Mechanism | Label and source |
| --- | --- | --- |
| M1 | A lockfile, and `npm ci --ignore-scripts` | Documented. `npm ci`: "If dependencies in the package lock do not match those in package.json, npm ci will exit with an error" (<https://docs.npmjs.com/cli/v11/commands/npm-ci>). npm 12 blocks dependency install scripts by default (<https://github.blog/changelog/2026-06-09-upcoming-breaking-changes-for-npm-v12/>), so the flag moves with npm. Probed in section 5 |
| M2 | A deny-list on the child's environment, matched without case on Windows | Assembled. Node: "On Windows, environment variables are case-insensitive" (<https://nodejs.org/api/child_process.html>) |
| M3 | npm on Windows starts as `node <npm-cli.js>` | Assembled, not proven on Windows. `npm.cmd` itself runs `"%NODE_EXE%" "%NPM_CLI_JS%" %*`, with `npm-cli.js` under `node_modules\npm\bin` beside `node.exe`. Node says a `.cmd` file can't be launched without a shell, and calls the `shell` option "not recommended". Probed on Linux: under `npx` and `npm exec`, `npm_execpath` is the path of `npm-cli.js` |
| M4 | An ordered step table, each step with a `done` that reads the disk | The command design's shape (section 1). Probed for `install` (below) |
| M5 | `git add` by path, from a NUL-separated list, with `--literal-pathspecs` and `--force` | Documented flags, probed. A person's global ignore file that names `.claude/` or `.mcp.json` makes a plain `git add` exit 1; with `--force` it exits 0. A path holding `(site)` and `[page]` is added |
| M6 | The Survey blog and the Pennant organization site from one table | Probed: both pass every step of section 5 |

**What `install`'s `done` reads.** An install killed at 3.2 to 5.6 seconds leaves 251 folders, no lockfile, and no
`node_modules/.package-lock.json`. Over what a launcher leaves, an install killed at 1.0 to 2.8 seconds leaves both lockfiles in
place, each missing 13 of the direct dependencies. A finished one has them all. So the step is done when every
dependency and dev dependency of `package.json` has a row in both files. Folders prove nothing.

**Platform rows.** The lockfile holds 105 platform-specific rows whether it came from a clean folder, a launcher's install, or a
folder with `node_modules` and no lockfile, so a lockfile made on a Mac or on Windows installs on CI's Linux.

**Children today.** With the names set, a child started by `runChild` sees each of `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_KEY`,
`CLOUDFLARE_EMAIL`, `GITHUB_TOKEN`, `GH_TOKEN`, `GITHUB_APP_PRIVATE_KEY_B64`, `CAIRN_CF_READ_TOKEN`, `CAIRN_GH_READ_TOKEN`, and
`CAIRN_CF_SETUP_TOKEN`. The deny-list adds `CAIRN_CF_API_TOKEN`, which the repo names, and `CF_API_TOKEN`, `CF_API_KEY`, and
`CF_EMAIL`, older names found in the installed `cf` or `wrangler` packages.

## 5. The scripts-off probe

No exception is needed. Each column is one folder, installed from the test registry, `node_modules` deleted before `npm ci`.

| Step | Showcase copy | New blog, Survey | New organization site, Pennant |
| --- | --- | --- | --- |
| `npm install --ignore-scripts` | 0, 8.8 s | 0, 5.8 s | 0, 8.1 s |
| `npm ci --ignore-scripts` | 0, 11.2 s | 0, 3.1 s | 0, 8.2 s, in a fresh `git clone` |
| `cairn manifest` | committed | 0, 5.9 s | 0, 7.0 s |
| `npm run check` | 0, 7.0 s | 0, 3.4 s | 0, 5.3 s |
| `npm run check:cairn` | not run | 0, 1.1 s | 0, 1.1 s |
| `npm run build` | 0, 32.9 s | 0, 10.5 s | 0, 10.9 s |
| `cairn doctor` | 0, 6 passed | 0, 6 passed | 0 |
| `npm run test:unit` | not run | 0, 2 tests | 0 |
| Preview | `/` 200, `/admin` 303 | `/about` and a post 200, `/admin/login` 200 | not run |
| `npm run migrate`, local | not run | 0 | not run |

Five packages carry an install script: `@parcel/watcher`, `esbuild`, `fsevents` (optional), `spellchecker-wasm`, and
`workerd`. An install with scripts on changes only the launch files of `esbuild` and `workerd`. The spellchecker's dictionary
and wasm reach the built output either way. The blog rows used the draft set of section 6.

**What scripts-off doesn't cover.** A dependency's code still runs in `npm run check` and `npm run build`, and could replace the
`cf` that the later token steps start. The comment in `deploy.yml` must say so.

## 6. The blog set

**Files that change**, from the search in section 3 and a trial move:

| File | Change |
| --- | --- |
| `scripts/catalog/demo-content/**` to `sets/blog/**` | moved, without `src/content/.cairn/index.json`; `sets/organization` ships none, and every reader regenerates it. This closes #769 |
| `sets/blog/cairn-set.json`, `sets/blog/src/site/site.config.yaml` | new |
| `scripts/lab/made-site.mjs:15`, and `:148` | the constant, and the emptying of finding 1 |
| `scripts/catalog/demo.mjs:55-61`, `:173` | a set with no `home` page takes the theme's name as the demo's site name |
| `scripts/catalog/demo-content.test.mjs` | paths; its routes test reads the deleted index, and builds one with `scripts/theme/conformance/manifest.mjs` `buildManifest`, which ran on the draft set |
| `scripts/theme/viewer-waymark.test.mjs:20` | the same |
| `scripts/theme/conformance.test.mjs:236`, `scripts/theme/conformance/README.md:3` | paths |
| `scripts/theme/viewer/site.mjs` | none; it imports the constant |
| `scripts/catalog/demo.test.mjs` | two new cases |
| `docs/internal/theme-catalog.md:73-80` | step 4 still names `scripts/build/starter-overlay/`, which is gone |

In the trial, `test:catalog` had one failure of 139, the routes test above. `conformance.test.mjs`, five unit files that read
sets, `check:package`, `check:leaks`, and `check:definitions` passed. `test:theme` wasn't run.

**The draft config**, which built both demos and the site of section 5:

```yaml
siteName: My site
description: Sample posts that show how to write and publish on this site.
menus:
  primary:
    - label: Posts
      url: /
    - label: About
      url: /about
    - label: Contact
      url: /contact
  footer:
    - label: Posts
      url: /
    - label: Feed
      url: /feed.xml
tidy:
  enabled: true
  conventions:
    oxfordComma: always
    smartQuotes: true
```

It has no `vocabulary` key, by #388's ruling. The manifest copies the organization set's: `version` `1.0.0`, `engine`
`>=0.99.0-rc.5`, `notes` "First release.", `license` `CC0-1.0`, and one image row for `static/images/starter-cairn.svg`, drawn
for cairn.

**Demos.** Today both live blog demos are titled "Waymark", Survey's included, since each takes the showcase's config. With the
rule, the trial demos were titled "Survey" and "Waymark", each with the seven posts and three pages.

**No baseline and no theme version changes.** `site-visual`, `pennant-visual`, and `survey-visual` photograph the showcase's own
content. `home-golden` is a made site's home page, which prints titles and descriptions, so #484 may change post bodies
only. No file under `src/lib/themes` changes, so no digest does.

## 7. `cairn give-back` after a dropped route (#809)

Run on a site that took over `ArticleView` and `Archive`, with the installed shell table edited to drop a route:

- One of `ArticleView`'s two routes dropped, its shell kept by `update` as record 0020's rules say. `give-back ArticleView` exits 0
  and deletes the copy, and the kept `preview/[token]/+page.svelte` still imports it. `npm run check` then exits 1 with `Cannot
  find module '#theme/ArticleView.svelte'`.
- `Archive`'s only route dropped, with the page table left stale. `give-back Archive` exits 1 with `shellFor has no shell for …` and
  writes nothing. That state needs a version whose two tables disagree, so it isn't a case to build for.
- A version that drops the view itself never installs, since `update` fails and restores.

Options: refuse and name the shells; keep the copy; or finish what `update` put off. The pick is the last. `update` kept the
dropped files only because the page's shell used the copy, and it says so in its report. When the copy goes, that reason
goes, so give-back deletes each dropped shell that imports the copy and each untouched dropped file in the same route
folder, and names them. An edited one stops it with `site.shell-edited` before any write.

## 8. The choices, screened, and three records

| Choice | Options, the plainest first | Pick | Record |
| --- | --- | --- | --- |
| How a stopped setup resumes | start over; a list of finished steps in a file; each step reads the disk | the disk, since a file can disagree with it | 0022 |
| What a child inherits | everything, today's; an allow-list; a deny-list | the deny-list | 0023 |
| How a site's dependencies install | `npm install` with no lockfile, today's; `npm ci`; `npm ci` with scripts off | the last | 0024 |
| npm on Windows | `shell: true`; `cross-spawn`; `node` with `npm-cli.js` | the last: no argument meets a shell, and no new dependency | screened out: one function, cheap to undo |
| Where the runner lives | a hidden command; a script in `scripts/`; `src/lib/cli/setup/` behind a `knip.jsonc` entry | the last: `cairn new` calls it unchanged | screened out: follows the target |
| One commit or several | one per step; one | one, since nothing is pushed in between | in 0022 |

Each record is written as `Accepted` by the task named, in the four-heading form of the records before it.

**0022, `0022-setup-is-a-table-of-steps-that-read-the-disk.md`** (`setup-files`). Context: setup writes, installs, and commits over a
minute or more, and later steps will open a browser, so a run stops midway. Options: start over, which later steps can't, since a
GitHub App is made once; record each finished step in a file, which can disagree with the folder; ask each step whether the folder
already shows its result. We pick the third. A step has an id, a `run`, and a `done` that reads the disk. The ids, in order, are
`write-files`, `install`, `manifest`, `write-config`, and `commit`. `.cairn/setup.json` holds the inputs alone, never a secret, and
only the runner writes it. The set is one commit. Consequences: a later round adds steps and keeps these ids. Holding it costs one
`done` per step. Undoing it touches one folder. The proof stops a run after each step and kills one inside `install`.

**0023, `0023-no-child-process-inherits-a-cloudflare-or-github-token.md`** (`child-env`). Context: a command run in a shell that holds
a deploy token passes it to npm, and so to every dependency's code. Options: pass everything; pass a named few; drop a named few. An
allow-list breaks npm, proxy, and git settings that real machines and the test harness set. We drop a named list, matched without case
on Windows, and a caller can hand one child a value by name. Consequences: a new token name must join the list. A site whose `.npmrc`
reads `${GITHUB_TOKEN}` can't install through cairn. Every child starts in `child.ts`, which the lint rule enforces.

**0024, `0024-a-made-site-installs-from-its-lockfile-with-scripts-off.md`** (`site-workflows`). Context: the generated workflows run `npm
install` with no lockfile, so a new release of any dependency runs its install script, and that
script can replace the `cf` that later steps start with the deploy secret. Options: keep it; `npm
ci`; `npm ci --ignore-scripts`; the last with `allowScripts` exceptions. We pick the third. Every site cairn makes builds, previews,
and passes doctor that way, so no exception is needed. Consequences: the lockfile is committed. It is no `siteFiles` row, since npm
writes it. A dependency that needs its script must be allowed by the site's developer. A dependency's code still runs in the
check and the build.

## 9. Notes for the tasks

**Files.** `src/lib/cli/setup/index.ts` is the folder's one entry, named in `knip.jsonc` beside `src/lib/cli/bin.ts` with a comment: no
command reaches it until `cairn new` does, and `scripts/build/write-site.mjs` imports its built form. It exports `writeSiteFiles` and,
later, `runSetup`.

**`write-files`.** Inputs: the root, the record, and the site's name. It lists the record's kind's set from the installed package,
which is `setPaths` moved out of `write-site.mjs`.

- Before its first write it reads the folder. It accepts `package-lock.json`, `node_modules`, `.cairn`, a `package.json` whose one
  dependency is the engine, and any file that already equals what it would write. Anything else is `setup.folder-not-empty`, naming each
  path. A `.git` counts as anything else until `commit` makes one.
- It writes each file to `.cairn/` and renames it into place, so a stopped run leaves no half file.
- It sets `siteName` in `src/site/site.config.yaml` with `yaml`'s `parseDocument`, after the set's config is laid.
- It writes the stock index last, from `firstStockIndex` in `stock-index.ts`, which it exports. `done` is a valid index and every listed
  file present.

`write-site.mjs --new` calls it with the showcase's record and the record's repository name. Today it writes 55 files, and it exits 2 on
a folder that holds files.

**The runner.** `runSetup(root, options)` takes the inputs, an `AbortSignal` it checks between steps, and an `onStep(id, state)` callback,
with `state` one of `running`, `finished`, or `already done`. The callback serves the tests and a later screen, and is no event
schema. The inputs are the record, the site's name, the commit's author, and, once they exist, the `CloudflareResources`. The runner
saves them to `.cairn/setup.json` before the first step, under a closed Ajv schema (`additionalProperties: false` at every level it
owns). A later call may leave them out or add a missing one. One that differs from the saved value is `setup.inputs-invalid`.

| Condition | Task | Raised when |
| --- | --- | --- |
| `setup.folder-not-empty` | `setup-files` | the folder holds something setup didn't write |
| `setup.state-unreadable` | `setup-runner` | `.cairn/setup.json` isn't JSON or breaks its schema |
| `setup.inputs-invalid` | `setup-runner` | an input a step needs is missing, or differs from the saved one |
| `setup.step-failed` | `setup-runner` | a child exits non-zero or can't start. The message names the step and holds the child's output |

A condition's text ships in every site's Worker, so none names the dev package (planning miss of #460).

**`install`** runs `npm install --ignore-scripts --include=dev --no-audit --no-fund`. **`manifest`** runs the site's own `cairn manifest`
through `npm exec --no --`, the form `update` uses for doctor. It is done when the index exists and no file under `src/content` is
newer. **`write-config`** writes `cloudflare.config.ts` and copies the two `migrate` scripts from `siteFiles`' `package.json` into the
folder's, touching no other key. It is done when both name the database's id. **`commit`** runs `git init` on the record's
branch when the folder has no `.git` of its own, adds the `siteFiles` paths, the stock index, the manifest, and the lockfile by M5,
and commits with `-c user.name`, `-c user.email`, `--no-gpg-sign`, and `--no-verify`. It is done when the folder's own `HEAD` holds the
stock index.

**The proof.** A new file, `src/tests/unit/setup-copies.test.ts`, joins the `site-copies` project's `include` and the `unit` project's
`exclude` in `vitest.config.ts`, so CI's step runs it with no workflow change. It reuses `_site-pack.ts`, `_site-fixture.ts`, and
`_site-registry.ts`. The folder starts as a launcher leaves it: a one-dependency `package.json`, the showcase's lockfile, and an
installed engine. Each run is a child `node` that imports the installed package's `dist/cli/setup/index.js` by path. The clone replaces
the folder, so one site is on disk at a time. A kill goes to the child's process group, since npm outlives its parent.

## 10. Minutes, size, and CI time

From `gh pr view` and each `task-score`, planned against measured minutes, with lines added and deleted:

| Task here | Like tasks | Minutes |
| --- | --- | --- |
| `child-env` | `changes` 60/40, +293; `cf-signin` 60/110, +247 | 60 |
| `setup-files` | `site-shells` 60/102, +393; `take-over` 90/43, +771 | 75 |
| `setup-runner` | `give-back` 65/36, +371; `update-install` 90/50, +849 | 75 |
| `setup-commit` | `give-back` 65/36; `changes` 60/40 | 60 |
| `setup-proof` | `site-fixtures` 80/123, +711; its helpers exist now | 70 |
| `give-back-dropped` | `take-over-part` 60/32, +72 | 45 |
| `child-lint` | `cf-guard` 50/75, +44 | 30 |
| `site-workflows` | `site-ci` 45/49, +17; `cf-catalog` 80/41, +118 | 50 |
| `blog-set` | `cf-catalog` 80/41; `cf-docs-skills` 90/80 | 85 |
| `setup-close` | `survey-option-rule` 45/40 | 40 |

The total is 590. The median ratio of measured to planned over 156 tasks is 0.9, and the ninetieth percentile is 1.7.
`task-report --repo cairn-cms` puts the median CI wait on a pull request at 42 minutes.

**The size cap.** Changed lines in round `site-cmds`, from `gh api repos/glw907/cairn-cms/pulls/<n>/files`, on the pull requests over 400:

| Pull request | Total | Outside `src/tests/` | In `src/tests/` |
| --- | --- | --- | --- |
| #445 | 711 | 22 | 689 |
| #446 | 457 | 242 | 215 |
| #455 | 757 | 517 | 240 |
| #456 | 817 | 481 | 336 |
| #458 | 407 | 236 | 171 |
| #460 | 859 | 453 | 406 |
| #461 | 1,280 | 735 | 545 |

Fixture files are inside the last column, 18 to 68 lines each. #458 passed because its fixtures were exempt. With `src/tests/**` exempt, #445, #446,
and #458 pass and the other four still don't, so the source of each task here stays small too.

**The CI step.** On `main`'s last four runs `test:site-copies` took 188, 238, 304, and 234 seconds, under a 20-minute cap. The `test` job
took 12 to 18 minutes, under a cap of 30. The proof's steps take about 50 seconds a site here, so about two minutes on CI, twice
once `blog-set` adds its site. That puts the step near 9 minutes and the job near 22, which stays under the 24 that launch check 3
allows.

## 11. Backlog verdicts

The scoped sweep read the milestones `setup design` and `theme rounds`, and each On touch item whose path the files match.

| Item | Verdict | Why, and what is left |
| --- | --- | --- |
| #423 | fold, `child-env` and `site-workflows` | done. The closeout files what section 5 says scripts-off doesn't cover, for the round that writes the first deploy |
| #807 | fold, `setup-runner` | done: the `manifest` step, and the lockfile and manifest in the one commit |
| #809 | fold, `give-back-dropped` | done |
| #810 | fold, `child-env` | done, "not proven on Windows" |
| #811 | fold, `setup-files` | done |
| #812 | fold, `child-lint` | done |
| #388 | fold, `blog-set` | done: the set ships no tags |
| #481 | fold, `blog-set` | done |
| #484 | fold, `blog-set` | done, with the third line the search found |
| #769 | fold, `blog-set` | done: the set commits no index |
| #573 | reword | moves to a new milestone, `after the beta` |
| #316 | keep | the same Windows fault in the packaged Stop hook, which is no file of this round |
| #397 | keep | the push, and `GIT_*` in children, belong to round `setup` |
| #792, #808, #422, #424, #400, #405, #473, #560 | keep | they need the provider steps |
| #389 | keep | no credential file exists yet |
| #767 | keep | `site-workflows` edits other lines of `claude/snippets/check.yml` |
| #775, #630 | keep | other gaps in `eslint.config.js` |
| #802 | keep | `setup-proof` edits another part of `vitest.config.ts` |
| #813, #814, #815, #829 | keep | other faults in the site commands |
| #750 | keep | one pull request here runs the proving job |
| #742, #726, #797, #768, #778, #779, #784 | keep | on touch of files or lines no task changes |
| the rest of both milestones | keep | setup screens, sign-in, the harness, and theme work |

**The closeout's roadmap and backlog edits**, which approving the spec approves:

1. `ROADMAP.md`, "The pre-beta pass series and the release", gains this paragraph after its first: "**What comes before the beta, in
   order (Geoff, 2026-12-23).** The part of `cairn new` that needs no account is built. Next is a sitting with Geoff that measures
   Cloudflare's sign-in, then the rounds that hold a credential and create the Cloudflare and GitHub resources, then the release. Events,
   search, and the contact form come after the beta."
2. `BACKLOG.md`, `## Milestones`: item 2 drops `features` and `basics`, and a fourth item reads "`after the beta`: route rounds
   `features` (events) and `basics` (search and the contact form)." #573 moves under a new `### after the beta`.
3. `docs/STATUS.md`: the next action names the sitting, and round `features` leaves it.

## 12. Start conditions, read today

| # | Condition | Command | Today |
| --- | --- | --- | --- |
| 1 | The spec is approved and on `origin/main` | `git -C ~/Projects/cairn-cms show origin/main:docs/internal/plans/2026-12-23-setup-local-spec.md \| grep '^Status: approved'` | not yet |
| 2 | The main checkout is level and clean | `git -C ~/Projects/cairn-cms status -sb` | clean, on `main` |
| 3 | No other session works in the repo | `claude-worktree-busy ~/Projects/cairn-cms` | exits 1 for `81cea1b8`, the ended `survey-look` session, whose worktree remains. `claude-sessions` reads it `alive: false` |
| 4 | No open pull request | `gh pr list --repo glw907/cairn-cms --state open` | none |
| 5 | `main` is green | `gh run list --repo glw907/cairn-cms --workflow <w> --branch main --status completed --limit 1` | `test`, `e2e`, `design`, and `catalog` pass |
| 6 | Usage | `claude -p "/usage" --model haiku < /dev/null` | 63 percent of the week, 14 for Fable, resetting December 25 at 11 pm |
| 7 | Record numbers are free | `ls docs/decisions \| tail -1` | `0021-…` |
| 8 | The launch checks | `claude-task-launch --print` on `child-env`, with the spec's absolute path | see below |
| 9 | The condition count | `grep -n toHaveLength src/tests/unit/conditions.test.ts` | 49 |

**Launch check 3 fails today without a waiver**: `check 3: test.yml job theme-catalog took 35.4 of its 40 minutes in run 51458777645, over 80
percent`. That run is `main`'s last push. Its npm install took 651 seconds and `check:theme -- --catalog` 1,204, now over three themes. The 13 runs
before it took 14 to 29 minutes. The spec's Question 3 puts the waiver to Geoff. Raising the cap is a `.github/workflows/**` edit, so Ask.
With the waiver sentence in the spec, checks 3 to 6 pass and the script prints the launch line, exit 0. Nothing was launched.

`~/.local/state/claude-chains/shared-capacity.md` still governs slots: three task sessions at once across all chains.

## 13. Planning misses, traced

| Miss | Where it lands here |
| --- | --- |
| #459, #463, #469 `[conflict]`: `TMPDIR` under home breaks gate legs | only a run that makes a copy sets it |
| #467, #469 `[file-list]`: a new showcase file needs an exceptions row | no task adds one |
| #472 `[file-list]`: `gate-tier.test.ts` pins `test.yml`'s steps | `test.yml` doesn't change |
| #472 `[mechanism]`: an assertion that depends on the session | `setup-proof`'s row runs its file with the token names set and unset |
| #461 `[file-list]`: a record made false by a later task | 0020's order stands, and `child-env` changes only its flags |
| #460 `[design-gap]`: an interrupted run | record 0022 and the kill title |
| #458 `[mechanism]`: the frame never prints a condition's id | rows match the thrown `conditionId`, or a message that opens with the id |
| #456 `[ambiguous]`: a count of what | each count row names its unit |
| #455 `[file-list]`: `dead-code-baseline.json` | the `knip.jsonc` entry, and no baseline edit |
| #445 `[stale-fact]`: a row's command that didn't run | each command that can run today was run, and the rest name the file they wait for |

## 14. The denials log

`~/.local/state/claude-denials.jsonl` holds 10 refusals in cairn-cms worktrees since 2026-11-24: four with the classifier unavailable, two
edits of a `task-score` by `sed`, one `pkill`, one `git restore` over `src/lib`, one `claude stop`, and one test run. No task here uses
those forms. A test that kills a process kills the one it started.

# Round `layers` and the "Now" defects: the evidence behind the spec

Read on 2026-12-03 at `9d9322e0e`, where `main` and `origin/main` are level and CI on `main` is
green (the `test`, `e2e`, and `design` runs of 06:11Z). Every command ran once in Claude Code's
shell, where `grep` is ugrep.

## Sources

- The route: `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Round 3:
  `layers`", approved in queue document `20261117-210356-a03b21`. Its target:
  `2026-11-17-route-target.md`, "Layers in dependency order".
- The structure design the route keeps (`2026-11-17-structure-round-design.md`, `layers-1`,
  `layers-2`, `guarded-2`) and the four planner prompts in `theme-garden/plans/`. The spec takes
  their acceptance items and none of their process. Two items it carries from them: `content`
  declares the two-method reader `Backend` satisfies, and `CairnHead.test.ts` changes only its
  import.
- The audit: `docs/internal/record/2026-11-29-cleanup-audit.md`, its ledger (30 rows tagged
  `layers`), and `2026-11-29-cleanup-target-check.md`, which names ruling 3's five findings and
  the four tagged to the wrong round.
- Ruling `cleanup-audit-rulings` (accepted 2026-11-30): "`layers` gains five findings, with
  `NavLayout` and `PublishActionEntry` moving down beside `CairnAdapter` and `CairnRuntime`."
- The model: `2026-12-01-surface-spec.md` and its research file.

## What changed since 17 November

The route wrote `layers-1` "with nine listed exceptions", a count from a different exception rule.
Measured today under the target's order, with `email.ts`, `env.ts`, and `design` given interim rows,
32 file pairs point up (33 statements: `content/types.ts` names `nav/site-config.ts` twice). The
target-check's script still prints `32 upward imports in 18 files, 13 folder pairs` under the
structure design's order, run with an absolute path (a relative path drops every relative import).
`CairnPlatformBindings` already lives in `sveltekit/platform-bindings.ts`, so that half of the
route's `layers-3` row is done. `src/lib` holds no site-record type or validator today; the target
puts one in `site`, and with no caller it would fail `check:dead-code`.

## The 32 exceptions, by the task that clears them

Paths are relative to `src/lib`.

- `site` (17): `content/adapter.ts` to `render/registry.ts` and `sveltekit/admin-nav.ts`;
  `content/compose.ts` to `auth/access.ts`, `media/config.ts`, and `nav/site-config.ts`;
  `content/manifest.ts` to `render/resolve-include.ts`; `content/types.ts` to `auth/access.ts`,
  `auth/roles.ts`, `github/backend.ts`, `islands/types.ts`, `media/config.ts`,
  `nav/site-config.ts`, `render/glyph.ts`, `render/pipeline.ts`, `render/registry.ts`,
  `sveltekit/admin-nav.ts`, and `sveltekit/publish-actions.ts`.
- `content` (7): `content/cross-branch-index.ts`, `content/reference-index.ts`, and
  `content/tag-usage-index.ts` to `github/backend.ts`; `content/media-refs.ts` and
  `content/media-rewrite.ts` to `media/reference.ts`; `media/index.ts` to `render/resolve-media.ts`;
  `admin-toolkit/index.ts` to `admin/MediaPicker.svelte`.
- `admin` (5): `admin-toolkit/EmptyState.svelte` to `admin/CairnLogo.svelte`,
  `admin-toolkit/ListToolbar.svelte` to `admin/admin-icons.ts`,
  `admin-toolkit/ToolbarDisclosure.svelte` to `admin/after-render.ts`, `admin/VocabularyAdmin.svelte`
  to `index.ts`, and `sveltekit/content-routes-shell.ts` to `admin/markdown-reference.ts`.
- `mail` (3): `email.ts` to `auth/types.ts` and `env.ts`, and `env.ts` to `media/delivery-bucket.ts`.

Two of these no finding names. `ToolbarDisclosure`'s import of `after-render` is in no ledger row.
`media/index.ts` re-exporting `createMediaResolver` from `render` is ledger row `media-1-10`, kept
there because it treated a subpath barrel as an entry file; the target names only the root files as
entries. `vite/internal.ts:83`, which the old script counted, is a path inside a string.

## Where each ledger row goes

| Task | Rows |
| --- | --- |
| `layers-site` | `content-1-03`, `content-1-04`, `content-1-07`, `content-2-08`, `content-2-09`, `content-2-10` |
| `layers-content` | `content-1-05`, `content-1-06`, `content-2-11`, `content-1-08`, `content-1-09`, `admin-toolkit-1-03` |
| `layers-admin` | `admin-toolkit-1-01`, `admin-toolkit-1-02`, `sveltekit-3-13`, `admin-8-07`, `admin-6-06`, `audit-1-85` |
| `layers-mail` | `small-folders-1-04`, `small-folders-1-05`, `small-folders-1-11`, `auth-1-08` |
| `layers-shared` | `sveltekit-1-06`, `sveltekit-3-15`, `small-folders-1-12`, `small-folders-1-13` |
| Later rounds | `sveltekit-1-07`, `sveltekit-3-14` (`errors-3`, one media-manifest reader), `sveltekit-3-16` (`errors-2`, one refusal page), `guidance-1-32` (`command-1`, `parseArgs`) |

Ruling 3's five are `sveltekit-1-06`, `sveltekit-3-15`, `audit-1-85`, `small-folders-1-12`, and
`small-folders-1-13`. The barrels and the resolvers go last because their import edits cross every
other task's files: 56 files import a `diagnostics` or `log` barrel.

## Why the split holds under a plain merge

`git merge` in a scratch repository, git 2.56.1: two branches that changed lines 2 and 4 of a file
merged with exit 0; two that changed lines 2 and 3 conflicted with exit 1. So siblings must keep at
least one unchanged line between their edits. The shared files, with the import line each task
changes today:

| File | Tasks and lines |
| --- | --- |
| `admin/ComponentInsertDialog.svelte` | admin 57, site 60 |
| `sveltekit/content-routes-shell.ts` | admin 7, site 23 |
| `src/tests/unit/content-routes-help.test.ts` | admin 9, site 12 |
| `admin/CairnMediaLibrary.svelte` | admin 43, content 49 and 50 |
| `admin/MediaAltFillDialog.svelte` | admin 17, content 21 |
| `admin/MediaInsertPopover.svelte` | admin 26, content 30 |
| `index.ts` | content 97, mail 12, 13, and 24 (site edits land before both) |
| `sveltekit/preview.ts` | content 41, mail 18 (site's 31 to 33 and 45 land before both) |
| `dead-code-baseline.json` | admin 21 to 29, mail 48 and 49 (site's 43 lands before mail) |
| `layers.json` | one group each, separated by the groups' open and close lines; admin's `design` row is 20 rows from mail's two |
| `durable-gotchas.md` | admin 344, mail 52, 74, and 610 to 616 |

`content` and `site` could not run side by side: `EditPage.svelte` lines 81 and 82 (site) touch
line 83 (content). `MediaPicker` moved to `layers-content` because `CairnMediaLibrary.svelte`
line 50 touches content's line 49. The repo has no import-sorting tool (`eslint.config.js` and
`package.json` name none), so in-place import edits stay where they are.

## Probes

- `ts.preProcessFile(src, true, true)`, TypeScript 6.0.3, over a sample with a relative import, a
  package-name import, a `$lib` import, a re-export, an `export *`, an `import()` type, a dynamic
  `import()`, and an import inside a template string, printed the seven real specifiers and not the
  string's. Over `src/lib` with `.svelte` scripts extracted, it found the 32 pairs above.
- `SendEmail` from `@cloudflare/workers-types` 5.20261201.1, type-checked with the repo's `tsc`
  under `--strict --skipLibCheck`: today's `MagicLinkMessage` fails with `Property 'raw' is missing
  in type 'MagicLinkMessage' but required in type 'EmailMessage'` (exit 2). The shape without `cc`,
  `bcc`, and `attachments` passes (exit 0). `npm view` gives workers-types `latest` 5.20261201.1
  and wrangler 4.170.0, whose peer range is `^5.20261129.1`. The pins sit in `package.json`,
  `examples/showcase/package.json`, and the emitted `templates/waymark/package.json`.
- `git merge --no-edit two` ran in Claude Code today in a scratch repository and made a merge
  commit. No task session has run a non-fast-forward merge; the surface stack proved only
  `--ff-only`.
- `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base origin/main` printed
  `removed: (none)` and `added: (none)`.
- `npm run check:template`, `check:version-rise`, `check:dead-code`, and `check:prose` exit 0, and
  the unit files `component-grammar.test.ts` and `render-rehype-dispatch.test.ts` pass 35 tests.
  `npm run check:layers` fails with `Missing script`. `check:admin-prose` is no script name; the
  registry runs `check-admin-prose.mjs` as `check:prose`, which scans 50 components.
- `node scripts/checks/run.mjs --list` prints 45 checks, one per line.

## Searches

Each search ran over `src`, `packages`, `examples/showcase/src`, `skills`, `docs/admin`,
`docs/editors`, `templates/waymark/.claude`, `scripts`, `.claude/skills`, `ROADMAP.md`, and
`CONTRIBUTING.md`.

| Search | Lines | Files | What changes |
| --- | --- | --- | --- |
| `CairnAdapter`, `CairnRuntime`, `SiteRender` | 325 | 110 | 27 non-test files under `src/lib` and 72 tests repoint; `content/manifest.ts:346` drops its `Pick<CairnAdapter, 'content'>`; prose hits in `media/config.ts` and `render/pipeline.ts` stay |
| `content/adapter`, `content/compose` | 18 | 16 | `index.ts:47-50`, 13 tests, `dead-code-baseline.json:43`, one docs eval case |
| The nav-layout types and `PublishActionEntry` | 176 | 30 | `admin-nav.ts`, `publish-actions.ts`, `content/types.ts`, `content/adapter.ts`, their importers, `check-surface-leaks.json:133` |
| `manifestFragmentResolver` | 11 | 4 | `content/manifest.ts`, `EditPage.svelte:82`, `preview.ts:31`, `manifest.test.ts` |
| `github/backend.js` in `src/lib/content` | 4 | 4 | three readers; `types.ts` is site's |
| `media/reference`, `./reference.js` | 23 | 23 | 17 non-test importers in `admin`, `content`, `render`, `delivery`, `sveltekit`, `reproductions`, and `media/index.ts`; five tests |
| `media-rewrite` | 12 | 8 | `MediaAltFillDialog.svelte:21`, `content-routes-media-metadata.ts:14-15`, three tests, three notes in `check-surface-leaks.json` |
| `resolve-media`, `resolve-shared` | 16 | 16 | `index.ts:97`, `EditPage.svelte:83`, `public-routes.ts:18`, `media/index.ts:12`, `pipeline.ts:21`, `preview.ts:41`, six tests |
| `MediaPicker.svelte`, `media-base-context` | 16 | 13 | `admin-toolkit/index.ts`, six admin importers, `ReproContext.svelte:67`, four tests |
| `CairnLogo` | 12 | 7 | `EmptyState`, `CairnAdminShell`, `ConfirmPage`, `LoginPage`; two comments stay |
| `after-render` | 12 | 12 | `ToolbarDisclosure` and 11 admin components |
| `markdown-reference` | 9 | 9 | `content-routes-shell.ts:7`, `HelpHome`, `MarkdownHelpDialog`, `check-admin-prose.mjs:202` and `:298`, a test |
| `CairnHead` | 42 | 19 | `public/index.ts:8`, the moved file, `CairnHead.test.ts`; comments in `delivery/index.ts` |
| `grammar-tokens`, `lib/design` | 22 | 12 | two audit rules, `grammar-tokens.test.ts`, `gate-table.json:157`, `admin-design-system.md` |
| `audit/index` | 19 | 11 | `bin.ts`, seven scripts in `scripts/{build,checks,lab,theme}`, `check-public-skill.test.ts:297`, `durable-gotchas.md:344`, nine baseline lines |
| `CairnEnv` | 19 | 8 | `env.ts`, `email.ts`, `index.ts:13`, `ambient.ts:3`, `github/backend.ts:14,90,163`, two tests, the snapshot |
| `SendMagicLink` | 11 | 7 | `email.ts`, `index.ts:24`, `auth-routes.ts:25,43`, `adopt-cairn.md` and its copy, the snapshot |
| `EmailRecipient`, `EmailAttachment` | 17 | 6 | `auth/types.ts`, `email.ts`, `index.ts:12`, `email.test.ts`, two baseline lines, the snapshot |
| `email.js`, `env.js` imports | 27 | 23 | `platform-bindings.ts:8`, `auth-routes.ts:5,25`, `media-route.ts:11`, `content-routes-preview.ts:5`, `content-routes-shared.ts:20`, `editors-routes.ts:8`, `preview.ts:18`, tests |
| `send: async`, `send?:` in `src` | 14 | 6 | `auth-routes.ts:43`, `cairn-admin.ts:45`, five test files that pass a sink |
| `diagnostics/index`, `log/index` | 76 | 57 | 37 non-test files under `src/lib`, 19 tests, and `log/public.ts:2-3`. 56 import a barrel; `gate-tier.test.ts` only holds `log/index.ts` and `catalog/index.mjs` as strings, so the goal counts `from '…/index.js'` |
| `auth-error-codes` | 4 | 3 | `auth-routes.ts:28,116`, `ConfirmPage.test.ts:5`, `LoginPage.test.ts:5` |
| `include.read_failed` in `src/lib` | 4 | 4 | `preview.ts` and `content-routes-entry-read.ts` share one builder; the two log files stay |
| `as item (item.url)` | 8 | 8 | `SiteHeader` and `SiteFooter` in both themes, the template, and the `options-theme` fixture. `examples/showcase/src/theme` is laid in by `npm run theme:lay-in` and untracked |

The defect files: #616 is `ComponentForm.svelte:259` (`submit()` has no `try`) and the error spans
at `:334`, `:373`, and `:396`, with the two limits at `registry.ts:118-125` and
`components-and-islands.md:85-87`. #490 is `component-grammar.ts:258`. #537 is
`rehype-dispatch.ts:118`, which `JSON.stringify`s the props into `dataCairnProps`. #538's casts are
`themes/pennant/components/SiteHeader.svelte:55` and `ArticleView.svelte:137`; the showcase's
Waymark copy casts nothing. #561's banners are line 3 of both pages.

## Consumer impact

ecxc-ski's `src/tests/email-transport.test.ts` imports `CairnEnv` and `MagicLinkMessage` and
passes `bcc`. aksailingclub-org names `CairnEnv` and `SendMagicLink` in comments and one cast.
Sites are rebuilt after the release, so `layers-mail` covers both with `Consumers must:` lines and
migration notes, and edits no site.

## The denials log

`~/.local/state/claude-denials.jsonl`, 190 lines, 174 since 2026-11-03. The cairn-cms entries since
2026-11-29: a `pkill -f "wrangler dev --port"` (2026-11-30, refused), two `kill <pid>` of other
sessions' processes, a `claude stop` inside a piped compound line, a `cd` into a scratchpad, and
one classifier outage. No command in a goal table matches. The live smoke stops `wrangler dev`
through the background task that started it, and the tick's `claude stop <id>` stays a bare call.

## Minutes and the wall clock

`gh pr view` over the surface chain (#283 to #287) gives planned and measured path minutes of 120
and 68, 180 and 72, 180 and 63, 180 and 100, and 150 and 39. Ready times were 19:45, 19:58,
21:26, 22:44, and 00:12 UTC, so one stacked link ran 78 to 88 minutes from a parent ready to its
child ready, tick wait and setup included. `task-report` over 2026-11-25 to 2026-12-03 gives a
median actual-to-planned of 0.6 (p90 1.5), CI on a pull request a median of 45 minutes, and local
gates 24.

The critical path is `layers-check`, `layers-site`, `layers-mail`, and `layers-shared`, four
links. A link is the task's planned minutes plus about 22 for setup and the tick wait: 97, 112,
102 for `layers-content`, 92 for `layers-admin`, 112, and 112, and 82, 82, and 112 for the three
fixes. Chain order, which the tick launches in, is the order of the task sections.

With three task slots the run is the critical path: about 435 planned minutes, or about 340 at the
measured 85 minutes a link. The check runs with two fixes, then `layers-site`, `layers-admin`, and
the third fix, then `layers-mail` and `layers-content`, then `layers-shared`.

With one slot lost to another working session, two task slots run. The tick fills a free slot in
chain order with whatever can launch: check and `fix-insert-form` at 0; `fix-list-items` at 82;
`layers-site` at 97; `layers-admin` at 164; `layers-mail` at 209; `layers-content` at 256;
`fix-banners-props-nav` at 321; `layers-shared` at 358, done at 470. That is about 470 planned
minutes, or about 370 at the measured rate. A third working session leaves one slot, and the run
no longer fits a night.

On 2026-12-03 `claude agents --json | jq -r '.[] | select(.state=="working") | .name'` printed
`backlog-chain` (in `~/.dotfiles`) and `surface-chain` (in this checkout).

The `claude` shell function in `~/.bashrc` runs `env -u ANTHROPIC_API_KEY claude` (line 183);
`claude-as` does not drop the key. A session started with the key set can't read usage, so the
launch line carries `env -u ANTHROPIC_API_KEY` itself, as `surface-chain`'s did, whose ticks read
66 percent on 2026-12-02. The coordinator's probe,
`env -u ANTHROPIC_API_KEY claude -p "/usage" --model haiku < /dev/null`, printed
`Current week (all models): 72% used · resets Dec 4, 11pm (America/Anchorage)` and
`Current week (Fable): 41% used`. Geoff, 2026-12-03: "It can run now, and it's ok if it pushes
over 85%, since we're close to the reset period." The chain's ceiling is therefore 100 percent.

## Tiers

`claude-show-merge --ask-only glw907/cairn-cms` lists `scripts/checks/**`, `.claude/**`, the
sign-in paths, and `src/lib/sveltekit/preview.ts`, among others. Each layers task edits
`scripts/checks/layers.json`, so all six are Ask. The three fixes touch none of the list
(`PurePosixPath(...).full_match('.claude/**')` is false for `templates/waymark/.claude/...`), yet
they are Ask too. A fresh reader found that `claude-show-merge`'s `check_current` fails a Show pull
request touching a file `main` changed since its merge base, and all three edit `CHANGELOG.md`, so at
most one could merge overnight. Ask also keeps every merge at the morning sitting, and keeps a theme
merge, which `catalog.yml` publishes to the live catalog on a `themes/**` push to `main`, out of the
night.

## Checks in CI

`test.yml` names each check in a separate `npm run` step. `close-ci-coverage.test.ts` fails any
`close` row that no workflow step runs, so a `close` row added on a branch that can't edit
`.github/**` turns the branch's CI red. `check-registry.test.ts` fails a row missing from
`src/tests/unit/fixtures/check-names-base.json`'s `homes`, and `check-form.test.ts` counts the
scripts the rows run. So `check:layers` joins `full` with buckets `engine` and `scripts`, which the
fast lane picks on any `src/lib` change, and the `test.yml` step lands under `## Before merge`.
`GROUPS` is `close`, `docs-gate`, and `full` (`registry.mjs:384`). Today
`CHECKS.find(c => c.name === 'check:layers')` is undefined.

## Goal text and its length

A table cell escapes `|` as `\|`, and the escape survives a copy into a goal. Run both ways today:
`grep -cE "export (interface|type) (CairnAdapter|CairnRuntime|SiteRender)\b" src/lib/content/types.ts`
prints 3, and the same with `\|` prints 0 and exits 1, so an alternation turns into a search for a
literal pipe that any finished code passes. `git ls-files src/lib/env.ts src/lib/email.ts | wc -l`
prints 2; with `\|` git reads `|`, `wc`, and `-l` as arguments and exits 129. The spec therefore
gives each goal as a fenced `text` block the tick copies byte for byte.

Each block, counted with Python over the fenced text, against the 4,000-character `/goal` cap:
`layers-check` 2,351, `layers-site` 2,391, `layers-admin` 2,325, `layers-mail` 2,967,
`layers-content` 2,102, `layers-shared` 2,379, `fix-insert-form` 1,153, `fix-list-items` 885, and
`fix-banners-props-nav` 2,243. The spec's prose outside the blocks is 2,728 words, under the 3,300
the guide allows nine tasks.

## The import-only script

`layers-site` and `layers-content` edit import declarations in auth-data files, among them the
multi-line import at `preview.ts:28-33`, where line 31 is `  manifestFragmentResolver,`. A
line-based guard (`grep -vcE '^[+-]import '`) counts that line and prints 1 on correct work. This
script reads each changed line against the import declarations TypeScript finds in the old and new
file, and the approval commit saves it as `docs/internal/plans/2026-12-03-import-only.mjs`.

```js
// Counts the changed lines under the given paths that fall outside an import declaration, from
// <base> to HEAD, and prints each one. Usage: node import-only.mjs <base> <pathspec>...
import ts from 'typescript';
import { execFileSync } from 'node:child_process';

const [base, ...specs] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 });
const show = (rev, file) => {
  try {
    return git('show', `${rev}:${file}`);
  } catch {
    return null;
  }
};

// The 1-based line numbers inside an import declaration. A file that isn't TypeScript or
// JavaScript has none, so every changed line in it counts.
function importLines(text, file) {
  const lines = new Set();
  if (text === null || !/\.(ts|js|mjs)$/.test(file)) return lines;
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  for (const node of src.statements) {
    if (!ts.isImportDeclaration(node)) continue;
    const from = src.getLineAndCharacterOfPosition(node.getStart(src)).line + 1;
    const to = src.getLineAndCharacterOfPosition(node.getEnd()).line + 1;
    for (let n = from; n <= to; n++) lines.add(n);
  }
  return lines;
}

let outside = 0;
for (const file of git('diff', '--name-only', `${base}...HEAD`, '--', ...specs).split('\n').filter(Boolean)) {
  const before = importLines(show(base, file), file);
  const after = importLines(show('HEAD', file), file);
  const hunks = git('diff', '-U0', `${base}...HEAD`, '--', file).matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm);
  for (const [, a, b = '1', c, d = '1'] of hunks) {
    for (let n = +a; n < +a + +b; n++) if (!before.has(n)) (outside++, console.log(`${file}:-${n}`));
    for (let n = +c; n < +c + +d; n++) if (!after.has(n)) (outside++, console.log(`${file}:+${n}`));
  }
}
console.log(outside);
```

The probe, in a scratch clone of `9d9322e0e` with `node_modules` linked: one commit moved
`manifestFragmentResolver` out of the multi-line import and split line 45's `CairnRuntime` into
a new `site/types.js` import. The script printed `0`, and the line-based guard printed `1`. A
second commit changed `preview.ts:430` from `row.expiresAt <= Date.now()` to
`!(row.expiresAt > Date.now())`, and the script printed `src/lib/sveltekit/preview.ts:-430`,
`src/lib/sveltekit/preview.ts:+431`, and `2`.

## Today's output of the revised items

| Command | Today |
| --- | --- |
| `git grep -E '\b(it\|test)\(' HEAD -- src/tests \| wc -l` | 6904 |
| Content files that export or name `CairnAdapter`, `CairnRuntime`, `SiteRender`, `defineAdapter`, or `composeRuntime` on an `export` line | 6 (`adapter.ts:61`, `compose.ts:43`, `manifest.ts:346`, `types.ts:260`, `:269`, `:419`) |
| The same for the nav-layout types in `sveltekit`, less `index.ts`, anchored at `^export` | 8 (unanchored it is 9, with a comment at `content-routes-shell.ts:23`) |
| `^export (type )?\{` in `admin-nav.ts` and `publish-actions.ts` | 0 |
| Re-export lines in `src/lib/audit` | 8, all in `index.ts` |
| Re-export lines in `diagnostics` and `log`, less `log/public.ts` | 5 |
| `.send(` calls in `src/lib`, tests aside | 1, `email.ts:91` |
| `include.read_failed` in `src/lib`, less `log` | 2 files |
| The `validate` limit phrases in `registry.ts` and the two skill copies | 3, 2, 2 |
| Sections holding "being rebuilt" in `credentials.md` | `# Give cairn its credentials` (line 3). `cairn new status` runs at lines 46 and 60, and the health-check half starts at "Before you create the tokens" |
| `actions` members in the two `app.d.ts` files | 0, 0 |
| `{#each … (….url)}` keys in themes, the template, and the fixture | 8 |
| Theme versions | `1.2.0 1.0.0` |
| `check-admin-prose.test.ts` | exists, with no missing-module case |

## What a verifier's run changed

A verifier ran every goal command on `main` on 2026-12-03, and each fix below was rerun here.

- `check:public-scope` is no script. The registry runs that check as `check:public-tokens`.
- `layers-admin` must repoint `describe.skipIf` at `check-public-skill.test.ts:297`, which names
  `dist/audit/index.js`, so its skip guard leaves that file out and holds the file's `skipIf`
  count at 2. No other of the 32 skip lines under `src/tests` names a path a task moves.
- `layers-shared` deletes `src/tests/unit/diagnostics-barrel.test.ts`, one test of the barrel
  itself. `layers-mail` removes three type tests of the removed names at `email.test.ts:163`,
  `:194`, and `:210`. Both test-count guards allow exactly those.
- A rename under 50 percent similarity reads as a deletion in `git diff --diff-filter=D`, so every
  test file keeps its path and is edited in place.
- The theme rise breaks 25 literals: 21 in `scripts/catalog/publish.test.mjs`, two in
  `scripts/catalog/demo.test.mjs` (lines 83 and 86), and two in
  `examples/showcase/e2e/site-visual.spec.ts` (lines 359 and 364). All 25 name Waymark's current
  version. `node --test --test-force-exit scripts/catalog/publish.test.mjs` exits 0 today.
  `npm run test:catalog` exits 1 in the main checkout today, in the demo build
  (`You must specify the assets.directory key`). The cause is that checkout's stale showcase
  install: `examples/showcase/node_modules` holds `@sveltejs/adapter-cloudflare` 8.0.2, and
  `examples/showcase/package.json` asks for `^9.0.1`. A task's worktree runs
  `npm ci --prefix examples/showcase` and gets 9. The goal still names the publish test alone,
  which needs no build, and the fast lane and CI carry the demo test and the e2e spec. No other
  tracked file holds either theme's version: the remaining `1.2.0` hits are fixture versions and
  engine ranges. The two manifests' `notes`
  read "First release." and a line about the `home` page.
- `claude-show-merge` reads the status with `startswith("Status: approved")`, so the dated form
  passes.
- The import-only script, run from `docs/internal/plans/` in the scratch clone with the spec's
  quoted pathspecs against the commit before both probes, printed the two `preview.ts` lines and
  `2`. Run on `main` it prints `0`. `check:dead-code` and `check:comments` pass with the file in
  place.
- `wrangler types` writes `examples/showcase/worker-configuration.d.ts`, and the template mirrors
  it, so the wrangler bump may rewrite both.

## The decision screen

Geoff named the seam contract as the requirement with the most value or risk
(`2026-11-29-cleanup-brief.md`). One choice passes Zimmermann's tests: the import order and its
check cut across every folder (test 5) and are the first of their kind here (test 6), so
`layers-check` writes record 0002. The sender seam meets tests 1 and 2, and the route already
approved it; the records plan records it with the other seams. Screened out: the stack and the
anchors (one night's process), the exception groups and interim rows (gone by morning), the theme
patch versions (a product call Geoff made on 2026-12-03), and the reader type (written into 0002 as the
order's corollary).

## The backlog sweep

Scoped: the `surface` milestone's 15 items, the six "Now" items, and the On touch items whose path
a task changes. `check-backlog --due` printed nothing.

| Item | Verdict | Why |
| --- | --- | --- |
| #616, #490, #561, #537 | fold | Each has a task; each mechanism holds at the lines above |
| #538 | fold | Both halves land. Geoff, 2026-12-03: "it can include the theme half so long as that fits well in the spec" |
| #580 | fold into `layers-mail` | The probe shows the trim fixes the type error |
| #541 | fold into `fix-banners-props-nav` | Its trigger is the next Waymark or Pennant version, which that task raises; the comments sit at `themes/waymark/components/SiteHeader.svelte:14` and `SiteFooter.svelte:16`, `themes/pennant/components/SiteFooter.svelte:15`, and the fixture's two |
| #599 | reword | The `audit` barrel goes, so its nine baseline entries (`dead-code-baseline.json:21-29`) go stale and are removed, and nothing new appears |
| #539 | reword | Its trigger is "the next Pennant release". Pennant 1.0.1 is this run's release, so the trigger becomes the release after it, 1.0.2 |
| #611, #612, #323, #320 | keep | `ConceptList.svelte:385` still says "now link to it"; `repo.ts:157` holds `headCommitSha`; the event and the resolver are `errors` work |
| #298, #297, #296, #295, #294, #293, #292, #545, #544, #542, #64 | keep | Round `editor`. `ListToolbar.svelte:521`, `VocabularyAdmin`, and `NavTree.svelte:138` are touched only on import lines |
| #620 | keep | `validateEntry` (`admin-nav.ts:92`) stays where it is; the fix changes behavior |
| #603 | keep | `preview.ts:430` is outside the resolver lines `layers-shared` rewrites |
| #585 | keep | `site-config.ts` changes only its barrel import |
| #418 | keep | `pipeline.ts:11` is untouched; the fix changes output |
| #617 | keep | `ShareLinkPanel.svelte` changes only its `after-render` import |
| #565, #552 | keep | `durable-gotchas.md:356-358` and the two traps are outside the lines the tasks edit |
| #623 | keep | Its four notes are not the ones `layers-site` and `layers-content` repoint |
| #525 | keep | A visual fix at `SiteHeader.svelte:89` that moves baselines |

#604, #602, #615, and #609 name files no task changes. The route folded #538 into round `stock`;
Geoff's "Now" placement of 2026-11-30 and the brainstorm put it here.

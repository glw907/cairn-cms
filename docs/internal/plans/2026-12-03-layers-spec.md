# Approve round `layers` and the six live defects: one import order for `src/lib`, held by a check

Status: approved (Geoff, 2026-12-03)

This spec gives `src/lib` one import order, held by a new check, `check:layers`, with no
exceptions, and it fixes the six defects under `BACKLOG.md` "Now". Nine tasks run in one night.
Six build the order, four of them stacked on a parent's ready branch, and three fix the defects
beside them. Nothing merges overnight: you merge all nine pull requests at one morning sitting.
The approval covers the tasks, the stack, one decision record, and the backlog edits. Geoff,
2026-12-03, on the launch and the theme versions: "It can run now, and it's ok if it pushes over
85%, since we're close to the reset period. And it can include the theme half so long as that fits
well in the spec." `2026-12-03-layers-research.md` holds the evidence.

## Intent

Geoff, 2026-11-29: "I also want to make sure there's no dead code or overengineering before we
lock things in place." On 2026-12-03: "My goal is to have this next spec run overnight without
intervention." The route's outcome: "`check:layers` holds the dependency order in the target file,
with no exceptions."

Goals: `layers.json` holds the target's order and `check:layers` fails an upward import in any
form; the adapter and runtime live in `src/lib/site` and the one sender in `src/lib/mail`; the 26
ledger findings this round owns are built; the six "Now" defects are fixed, #580 inside the mail
task. Non-goals: no engine version bump or publish, no `errors` or `editor` finding, and no change
an editor or visitor sees beyond the three fixes.

The spec fails, even with green checks, if a move leaves an alias or a re-export stub, if a test is
loosened or deleted to let a move pass, if the exception list gains an entry, or if the API
snapshot changes in any task but `layers-mail`.

## Approaches

1. One chain, each child after its parent merges: plainest, and it takes five sittings.
2. One stack of nine: no conflicts, about 12 hours.
3. A tree, the pick, because the overnight goal needs it. Two children of the check run side by
   side, two more stack on the site task, and the last task merges three branches. The research
   file's overlap table shows siblings never edit lines within one line of each other.

## When it goes wrong

- A parent's branch doesn't merge cleanly. The task runs `git merge --abort`, edits nothing, and
  ends, and the tick stops that branch (`chains.md` step 6).
- A task reaches its time clause. Its draft says what is left, and its children don't launch.
- You send a parent back. After its fix merges, each task stacked on it is sent back to merge
  `origin/main`, rerun the gate, and repair what the fix changed.
- The newest workers-types breaks another type. `layers-mail` takes the newest pair that passes
  `npm run check` and names the newer one under `## For Geoff`.

## Mechanisms and assumptions

The tasks, reviews, tick, and Ask tier are documented in `building-from-specs`. The stack and the
changelog anchors are assembled from documented `git merge` behavior. The check reads imports with
`ts.preProcessFile`. The research file quotes a probe for each.

1. Two branches merge cleanly when their edits sit one unchanged line apart (probed). The least
   proven part: a session that reorders imports breaks the split, so imports are edited in place.
2. A task session can run `git merge --no-edit` on a parent's branch. It ran today in a scratch
   repository. `layers-shared` is the first task that makes a merge commit.
3. Without `cc`, `bcc`, and `attachments`, workers-types 5.20261201.1's `SendEmail` satisfies
   `EmailSender` (type-check probe).

## Every task

The `layers-chain` session runs the tick on Sonnet at medium. Every gate is `cairn-build` "The gate", every
review follows `building-from-specs` "Gates and review", and a goal also needs `gh pr checks` to
exit 0. The tasks read this repository and the npm registry. The tick launches each task with its
fenced `text` block, copied byte for byte, as the `/goal` condition. These rules bind every task:

- `<base>` is the SHA `HEAD` names once the task's parents are merged in, or `origin/main`'s SHA
  with no parent. The task prints that SHA before its first edit and reuses it, never the word
  `HEAD`.
- A test file keeps its path and is edited in place.
- An import is edited in place, a split adds its new line directly below, and no import is
  reordered.
- A move leaves no alias or stub. Its `dead-code-baseline.json` entries and its
  `check-surface-leaks.json` notes follow it.
- In `layers.json` a task deletes, by hand, only the entries of the group named for it and the rows
  it retires.
- Only a task named by an anchor writes `CHANGELOG.md`, and only `layers-mail` writes
  `MIGRATION-NOTES.md`. No task edits `BACKLOG.md`: findings go under `## Findings`, and your
  session files them after the sitting.
- A change to a packaged skill or the showcase runs `npm run emit:template` bare.
- The auth-path check is `node docs/internal/plans/2026-12-03-import-only.mjs <base> 'src/lib/auth/**'
  'src/lib/auth-crypto/**' 'src/lib/github/**' 'src/lib/sveltekit/auth-*.ts'
  'src/lib/sveltekit/csrf*.ts' src/lib/sveltekit/guard.ts src/lib/sveltekit/preview.ts
  src/lib/sveltekit/commit-log.ts`. It prints each changed line outside an import declaration and
  then their count.

## Tasks

Stops: one sitting, after the run. Geoff's merges, in order: `layers-check`, `layers-site`,
`layers-admin`, `layers-mail`, `layers-content`, `layers-shared`, `fix-insert-form`,
`fix-list-items`, and `fix-banners-props-nav`. Under the stack no task waits on a merge overnight.

### Add `check:layers` with today's upward imports listed

Name: layers-check  
Tier: ask  
Files: `scripts/checks/check-layers.mjs`, `scripts/checks/layers.json`, `scripts/checks/fixtures/layers/**`, `scripts/checks/registry.mjs`, `scripts/checks/gate-table.json`, `src/tests/unit/fixtures/check-names-base.json`, `src/tests/unit/**`, `package.json`, `.claude/skills/cairn-build/references/gate-tiers.md`, `docs/decisions/0002-*.md`  
Parent: none  
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class: `runner`. Write record 0002 as `Accepted` first.
`layers.json` keys run `exceptions`, `rows`, `entries`, one value per line. `exceptions` holds the
groups `site`, `content`, `admin`, and `mail`, each a list of `{ "from": …, "to": … }` pairs as the
research file lists them. A row may name a folder not yet made, and a missing `exceptions` key
means none. The check reads `.ts`, `.js`, and `.svelte` scripts, resolves relative, `$lib`, and
package-name imports, and fails, one line `upward import <from> -> <to>` each, on an unlisted upward
import, an import of an entry file, an exception no import needs, and a folder or root script with
no row. It ignores a package path that names no file under `src/lib`, such as `package.json`, and a
root file that is no script, such as `admin-sources.css`. The registry row takes group `full` and buckets `engine` and `scripts`, so the fast lane runs
it. The pull request carries under `## Before merge` the one `test.yml` step CI needs, since
`.github/**` is held. Your session runs it on the pull request's branch, commits, and pushes: `sed -i '/^      - run: npm run check:dead-code$/a\      - run: npm run check:layers' .github/workflows/test.yml`,
checked by `grep -c 'run: npm run check:layers' .github/workflows/test.yml` printing 1.

```text
Build task layers-check of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. Record: `ls docs/decisions/0002-*.md | wc -l` prints 1 (today 0).
2. The check passes: `npm run check:layers` exits 0 (today: Missing script).
3. The row: `node -e "import('./scripts/checks/registry.mjs').then(m=>{const r=m.CHECKS.find(c=>c.name==='check:layers');console.log(r?Object.keys(r.groups).join(',')+' '+r.buckets.join(','):'none')})"` prints `full engine,scripts` (today `none`), and `npx vitest run --project unit src/tests/unit/check-registry.test.ts src/tests/unit/check-form.test.ts` exits 0.
4. The order: `node -e "console.log(require('./scripts/checks/layers.json').rows.join(' '))"` prints `log escape.ts dev-flag.ts diagnostics mail email.ts env.ts content github nav auth islands media render site delivery cloudflare sveltekit admin-toolkit admin public vite guidance reproductions design audit`, and `node -e "console.log(Object.keys(require('./scripts/checks/layers.json')).join(' '))"` prints `exceptions rows entries` (today: no file).
5. One value per line: `grep -cE '^\s+"[a-z.-]+",?$' scripts/checks/layers.json` prints 30 (26 rows, 4 entries).
6. The list: `node -e "const l=require('./scripts/checks/layers.json');console.log(Object.entries(l.exceptions).map(([k,v])=>k+'='+v.length).join(' '))"` prints `site=17 content=7 admin=5 mail=3`.
7. The tests: `npx vitest run --project unit src/tests/unit/check-layers.test.ts` exits 0; `grep -c "toContain('upward import " src/tests/unit/check-layers.test.ts` prints 6 or more, one per form (relative, package name, `$lib`, `import()` type, re-export, `.svelte`); and each of these titles greps to 1: 'ignores an import path inside a string', 'fails a folder with no row', 'fails an exception no import needs', 'passes a file with no exceptions key', 'names no source path in the check script'.
8. No test weakened: `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0, and `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0.
9. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Move the adapter and the runtime into `site`

Name: layers-site  
Tier: ask  
Files: `src/lib/**`, `src/tests/**`, `scripts/checks/layers.json`, `scripts/checks/dead-code-baseline.json`, `scripts/checks/check-surface-leaks.json`, `.claude/skills/**`  
Parent: layers-check  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `runner`; its auth-data edits are imports only, so it
stays `ordinary` there. `standards:svelte-reviewer` also reads it. `SiteRender`, `CairnAdapter`,
`CairnRuntime`, `defineAdapter`, and `composeRuntime` move to `site`, with the nav-layout types
(`NavLayout` and its entries, `KeyedNavLayout`, `NavIcon`, `EngineScreenId`, and their two id lists)
and `PublishActionEntry`. Validators stay in `sveltekit`. `manifestFragmentResolver` moves to
`render`, and `verifyManifest` stops naming `CairnAdapter`.

```text
Build task layers-site of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. `site` declares them: `git grep -hoE "export (interface|type|function|const) (CairnAdapter|CairnRuntime|SiteRender|defineAdapter|composeRuntime|NavLayout|KeyedNavLayout|PublishActionEntry)\b" -- src/lib/site | sort -u | wc -l` prints 8 (today 0).
2. No old home keeps them: `git grep -nE "^export[^;]*\b(CairnAdapter|CairnRuntime|SiteRender|defineAdapter|composeRuntime)\b" -- src/lib/content | wc -l` prints 0 (today 6); `git grep -nE "^export[^;]*\b(NavLayout|NavLayoutEntry|NavLayoutSection|NavLayoutEngineRef|KeyedNavLayout|NavIcon|EngineScreenId|PublishActionEntry)\b" -- src/lib/sveltekit ':!src/lib/sveltekit/index.ts' | wc -l` prints 0 (today 8); `git grep -nE "^export (type )?\{" -- src/lib/sveltekit/admin-nav.ts src/lib/sveltekit/publish-actions.ts | wc -l` prints 0 (today 0); `git ls-files src/lib/content/adapter.ts src/lib/content/compose.ts | wc -l` prints 0 (today 2).
3. `git grep -l "export function manifestFragmentResolver" -- src/lib` prints one path under `src/lib/render/` (today `src/lib/content/manifest.ts`).
4. `node -e "console.log(require('./scripts/checks/layers.json').exceptions.site.length)"` prints 0 (today 17 after layers-check).
5. The auth-path check prints 0 as its last line (today 0).
6. No test weakened: `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0; `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0; `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at <base> (today 6904).
7. Nothing grows: `git diff --quiet <base> HEAD -- scripts/checks/check-layers.mjs src/tests/unit/check-layers.test.ts scripts/checks/fixtures/layers knip.jsonc scripts/checks/api-surface.md` exits 0; `git diff <base>...HEAD -- scripts/checks/layers.json | grep -c '^+[^+]'` prints 0; in `git diff <base>...HEAD -- scripts/checks/dead-code-baseline.json` the lines matching `^\+ ` are no more than those matching `^- `.
8. `npm run check:layers` and `npm run check:template` exit 0.
9. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Clear the admin side's upward imports

Name: layers-admin  
Tier: ask  
Files: `src/lib/{admin,admin-toolkit,audit,design,delivery,public,sveltekit}/**`, `src/tests/**`, `scripts/{build,checks,lab,theme}/**`, `.claude/skills/**`  
Parent: layers-check  
Launch: Sonnet at medium

Minutes: 70, time clause 140. Risk class: `runner`. `standards:svelte-reviewer` also reads it.
`CairnLogo.svelte` and `after-render.ts` move to `admin-toolkit`, and `ListToolbar` imports its two
glyphs from `@lucide/svelte/icons/*`. `markdown-reference.ts` moves to `sveltekit`, and
`check-admin-prose.mjs` reads it there and fails on a listed module that is missing.
`VocabularyAdmin` imports `VocabularyEntry` from `nav/site-config.ts`. `CairnHead.svelte` moves to
`public`, and `design/grammar-tokens.ts` to `audit` with its gate-table prefix. The `audit` barrel
goes, and `bin.ts` and seven scripts import its modules.

```text
Build task layers-admin of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. `ls -d src/lib/design` fails (today it prints the path).
2. `git ls-files src/lib/public/CairnHead.svelte src/lib/delivery/CairnHead.svelte` prints only the `public` path (today only the `delivery` path), and `git diff <base>...HEAD -- src/tests/component/CairnHead.test.ts | grep -cE '^[+-][^+-]'` prints 2.
3. `grep -c "from '../index.js'" src/lib/admin/VocabularyAdmin.svelte` prints 0 (today 1).
4. The barrel is gone: `git ls-files src/lib/audit/index.ts | wc -l` prints 0 (today 1); `git grep -nE "^export (type )?(\*|\{)" -- src/lib/audit | wc -l` prints 0 (today 8); `git grep -l "audit/index" -- scripts src .claude/skills | wc -l` prints 0 (today 11).
5. `grep -c 'fails when a listed copy module is missing' src/tests/unit/check-admin-prose.test.ts` prints 1 (today 0), and `npm run check:prose` and `npm run check:public-tokens` exit 0.
6. `node -e "const l=require('./scripts/checks/layers.json');console.log(l.exceptions.admin.length,l.rows.includes('design'))"` prints `0 false` (today `5 true` after layers-check).
7. No test weakened: `git diff <base>...HEAD -- src/tests ':!src/tests/unit/check-public-skill.test.ts' | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0; `grep -c skipIf src/tests/unit/check-public-skill.test.ts` prints 2, as at <base>; `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0; `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at <base> (today 6904).
8. Nothing grows: `git diff --quiet <base> HEAD -- scripts/checks/check-layers.mjs src/tests/unit/check-layers.test.ts scripts/checks/fixtures/layers knip.jsonc scripts/checks/api-surface.md` exits 0; `git diff <base>...HEAD -- scripts/checks/layers.json | grep -c '^+[^+]'` prints 0; in `git diff <base>...HEAD -- scripts/checks/dead-code-baseline.json` the lines matching `^\+ ` are no more than those matching `^- `.
9. `npm run check:layers` and `npm run check:template` exit 0.
10. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 140 minutes.
```

### Make `mail` the one sender, and lift the Cloudflare pins

Name: layers-mail  
Tier: ask  
Files: `src/lib/**`, `src/tests/**`, `package.json`, `package-lock.json`, `examples/showcase/package.json`, `examples/showcase/package-lock.json`, `examples/showcase/worker-configuration.d.ts`, `templates/waymark/**`, `skills/**`, `.claude/skills/**`, `scripts/checks/{layers.json,api-surface.md,dead-code-baseline.json,check-self-use-allowlist.json}`, `CHANGELOG.md`, `MIGRATION-NOTES.md`  
Parent: layers-site  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `auth-data`. `standards:web-auth-security-reviewer` and
`standards:cloudflare-workers-reviewer` also read it, and it runs the live admin smoke. Tests come
first. `mail` takes `EmailSender`, `MagicLinkMessage` without `cc`, `bcc`, and `attachments`, a send
through the binding it is passed, and the failure mapping; `buildMagicLinkMessage` moves to `auth`.
`CairnEnv` goes: `BackendProvider.connect` takes a shape naming `GITHUB_APP_PRIVATE_KEY_B64`, and
the three `require*` guards move to `sveltekit`. `auth.send`, `SendMagicLink`, `EmailRecipient`, and
`EmailAttachment` go, and tests fake the `EMAIL` binding. `email.test.ts` and `env.test.ts` are
edited in place, and the three type tests of the removed names go. Lift only `@cloudflare/workers-types` and
`wrangler`, in the root, showcase, and template manifests, by `standards:dependency-upgrade` read
for one package: it reads both packages' notes for the bumped range, writes no survey record, and
puts a finding under `## Findings`. Write the `Consumers must:` lines, the migration notes, the
gotcha, and `adopt-cairn.md`.

```text
Build task layers-mail of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. `git ls-files src/lib/env.ts src/lib/email.ts | wc -l` prints 0 (today 2).
2. One send: `git grep -n "\.send(" -- src/lib ':!*.test.ts'` prints one line, under `src/lib/mail/` (today `src/lib/email.ts:91`).
3. `git grep -lw CairnEnv -- src/lib ':!*.test.ts' | wc -l` prints 0 (today 5); `git grep -lE "SendMagicLink|EmailRecipient|EmailAttachment" -- src/lib ':!*.test.ts' | wc -l` prints 0 (today 4); `grep -cE "send\?:|'send'" src/lib/sveltekit/auth-routes.ts src/lib/sveltekit/cairn-admin.ts` prints 0 for each (today 1, 1); `git grep -nE '^\s+(cc|bcc|attachments)\?:' -- src/lib | wc -l` prints 0 (today 3).
4. `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base <base>` prints `removed: CairnEnv EmailAttachment EmailRecipient SendMagicLink` and `added: (none)` (today both `(none)`).
5. The pins: `node -p "const d=require('./package.json').devDependencies;d['@cloudflare/workers-types']+' '+d.wrangler"`, and the same for `examples/showcase/package.json`, print the newest pair, at least `5.20261201.1 4.170.0` (today `5.20261123.1 4.168.0`), and `npm run check` exits 0.
6. `node -e "const l=require('./scripts/checks/layers.json');console.log(l.exceptions.mail.length,l.rows.includes('email.ts')||l.rows.includes('env.ts'))"` prints `0 false` (today `3 true` after layers-check).
7. `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only `-<!-- entry: layers-mail -->`.
8. The live admin smoke of `cairn-build` "Close checklist" passes, its sign-in link read from wrangler's local `send_email` output, and its transcript is in the pull request.
9. No test weakened: `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0; `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0; `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at <base> less 3, the type tests in src/tests/unit/email.test.ts titled 'accepts cc/bcc as a bare address, a named address, or an array of either', 'accepts typed attachments', and 'widens the CairnEnv EMAIL binding to accept a MagicLinkMessage carrying every field'.
10. Nothing grows: `git diff --quiet <base> HEAD -- scripts/checks/check-layers.mjs src/tests/unit/check-layers.test.ts scripts/checks/fixtures/layers knip.jsonc` exits 0; `git diff <base>...HEAD -- scripts/checks/layers.json | grep -c '^+[^+]'` prints 0; in `git diff <base>...HEAD -- scripts/checks/dead-code-baseline.json` the lines matching `^\+ ` are no more than those matching `^- `.
11. `npm run check:layers` and `npm run check:template` exit 0.
12. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Clear `content`'s last upward imports

Name: layers-content  
Tier: ask  
Files: `src/lib/**`, `src/tests/**`, `scripts/checks/layers.json`, `scripts/checks/dead-code-baseline.json`, `scripts/checks/check-surface-leaks.json`, `.claude/skills/**`  
Parent: layers-site  
Launch: Opus at medium

Minutes: 80, time clause 160. Risk class: `runner`, `ordinary` on auth paths as in `layers-site`.
`standards:svelte-reviewer` also reads it. `content` declares a branch reader with `readFile` and
`listBranches`, which the three index builders take and `Backend` satisfies by shape.
`media/reference.ts` moves to `content/media-reference.ts`, `content/media-rewrite.ts` to
`media/rewrite.ts`, and `createMediaResolver`, `manifestMediaResolver`, and `MediaResolve` into
`media`; the remark plugin stays in `render`. `MediaPicker.svelte` and `media-base-context.ts`
move to `admin-toolkit`.

```text
Build task layers-content of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. `grep -c "github/backend" src/lib/content/cross-branch-index.ts src/lib/content/reference-index.ts src/lib/content/tag-usage-index.ts` prints 0 for each (today 1 for each).
2. `git ls-files src/lib/media/reference.ts src/lib/content/media-reference.ts src/lib/content/media-rewrite.ts src/lib/media/rewrite.ts` prints only `src/lib/content/media-reference.ts` and `src/lib/media/rewrite.ts` (today the other two).
3. `grep -c "from '\.\./render/" src/lib/media/index.ts` prints 0 (today 1), and `git grep -l "export function createMediaResolver" -- src/lib` prints one path under `src/lib/media/` (today `src/lib/render/resolve-media.ts`).
4. `git ls-files src/lib/admin/MediaPicker.svelte src/lib/admin/media-base-context.ts | wc -l` prints 0 (today 2).
5. `node -e "console.log(require('./scripts/checks/layers.json').exceptions.content.length)"` prints 0 (today 7 after layers-check).
6. The auth-path check prints 0 as its last line (today 0).
7. No test weakened: `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0; `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests | wc -l` prints 0; `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at <base>.
8. Nothing grows: `git diff --quiet <base> HEAD -- scripts/checks/check-layers.mjs src/tests/unit/check-layers.test.ts scripts/checks/fixtures/layers knip.jsonc scripts/checks/api-surface.md` exits 0; `git diff <base>...HEAD -- scripts/checks/layers.json | grep -c '^+[^+]'` prints 0; in `git diff <base>...HEAD -- scripts/checks/dead-code-baseline.json` the lines matching `^\+ ` are no more than those matching `^- `.
9. `npm run check:layers` and `npm run check:template` exit 0.
10. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 160 minutes.
```

### Retire the internal barrels and the duplicate resolvers, and drop the exceptions

Name: layers-shared  
Tier: ask  
Files: `src/lib/**`, `src/tests/**`, `packages/cairn-cms-dev/**`, `scripts/checks/{layers.json,dead-code-baseline.json}`, `.claude/skills/**`  
Parent: layers-mail, layers-content, layers-admin  
Launch: Opus at medium

Minutes: 90, time clause 180. Risk class: `auth-data`. `standards:web-auth-security-reviewer`
also reads it, and it runs the live admin smoke. The `diagnostics` and `log` barrels go, and their
56 importers name the modules, and the barrel's one test file goes. `NO_PENDING_REQUEST_ERROR` folds into `auth-routes.ts` and stays
published. The preview and the edit load build their render resolvers through one function, after a
failing preview test for the fragment path. The `exceptions` key leaves `layers.json`.

```text
Build task layers-shared of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. All parents: `for p in mail content admin; do git merge-base --is-ancestor origin/worktree-layers-$p HEAD || echo missing $p; done; echo checked` prints only `checked`.
2. `node -e "process.exit('exceptions' in require('./scripts/checks/layers.json') ? 1 : 0)"` exits 0 (today: no file).
3. The barrels are gone: `git ls-files src/lib/diagnostics/index.ts src/lib/log/index.ts | wc -l` prints 0 (today 2); `git grep -nE "^export (type )?(\*|\{)" -- src/lib/diagnostics src/lib/log ':!src/lib/log/public.ts' | wc -l` prints 0 (today 5); `git grep -lE "from '[^']*(diagnostics|log)/index\.js'" -- src packages | wc -l` prints 0 (today 56).
4. `git ls-files src/lib/sveltekit/auth-error-codes.ts | wc -l` prints 0 (today 1), and `grep -c NO_PENDING_REQUEST_ERROR scripts/checks/api-surface.md` prints 1 (today 1).
5. One builder: `git grep -l "include.read_failed" -- src/lib ':!src/lib/log' | wc -l` prints 1 (today 2), and `grep -c 'resolves a fragment include in the preview' src/tests/integration/preview-load.test.ts` prints 1 (today 0).
6. The live admin smoke of `cairn-build` "Close checklist" passes, and its transcript is in the pull request.
7. No test weakened: `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0; `git diff --diff-filter=D --name-only <base>...HEAD -- src/tests ':!src/tests/unit/diagnostics-barrel.test.ts' | wc -l` prints 0; `git grep -E '\b(it|test)\(' HEAD -- src/tests | wc -l` is no lower than the same at <base> less 1, the barrel's one test.
8. Nothing grows: `git diff --quiet <base> HEAD -- scripts/checks/check-layers.mjs src/tests/unit/check-layers.test.ts scripts/checks/fixtures/layers knip.jsonc scripts/checks/api-surface.md` exits 0; `git diff <base>...HEAD -- scripts/checks/layers.json | grep -c '^+[^+]'` prints 0; in `git diff <base>...HEAD -- scripts/checks/dead-code-baseline.json` the lines matching `^\+ ` are no more than those matching `^- `.
9. `npm run check:layers` and `npm run check:template` exit 0.
10. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

### Show a form message for a thrown or misplaced `validate` failure

Name: fix-insert-form  
Tier: ask  
Files: `src/lib/admin/ComponentForm.svelte`, `src/lib/render/registry.ts`, `src/tests/component/ComponentForm.test.ts`, `skills/cairn-extending-a-site/references/components-and-islands.md`, `templates/waymark/.claude/skills/cairn-extending-a-site/references/components-and-islands.md`, `CHANGELOG.md`  
Parent: none  
Launch: Opus at medium

Minutes: 60, time clause 120. `standards:svelte-reviewer` and `standards:daisyui-a11y-reviewer`
also read it. Build #616: a form-level `role="alert"` message for a thrown hook and for an error key
that matches no attribute or slot, copy per `cairn-following-admin-design`. A throw clears the
earlier field messages. The two documented limits go from `BlockDef.validate` and the skill page.

```text
Build task fix-insert-form of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. Each title greps to 1 in src/tests/component/ComponentForm.test.ts (today 0): 'shows a form message when validate throws', 'shows a form message for an error keyed to no field', 'clears earlier field messages when validate throws'.
2. `npx vitest run --project component src/tests/component/ComponentForm.test.ts` exits 0.
3. The limits are gone: `grep -cE 'no message|any other key|not caught|blocks the insert'` over `src/lib/render/registry.ts` and both `components-and-islands.md` copies prints 0 for each (today 3, 2, 2).
4. `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only `-<!-- entry: fix-insert-form -->`.
5. `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0, and `npm run check:template` exits 0.
6. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Keep a repeatable item's markdown byte-identical

Name: fix-list-items  
Tier: ask  
Files: `src/lib/render/component-grammar.ts`, `src/tests/unit/component-grammar.test.ts`, `CHANGELOG.md`  
Parent: none  
Launch: Opus at medium

Minutes: 60, time clause 120. Build #490: `readListItems` returns each item's source text, so an
item keeps its bytes, `&`, `*`, and brackets included.

```text
Build task fix-list-items of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. Each title, searched with `grep -cF`, counts 1 in src/tests/unit/component-grammar.test.ts (today 0): 'keeps an unedited list item byte-identical', 'keeps & * and brackets in a list item unchanged'.
2. `npx vitest run --project unit src/tests/unit/component-grammar.test.ts` exits 0 (today exit 0).
3. `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only `-<!-- entry: fix-list-items -->`.
4. `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0.
5. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

### Fix the two banners, the island props, and the page data type

Name: fix-banners-props-nav  
Tier: ask  
Files: `docs/admin/credentials.md`, `docs/admin/rotate-the-github-app-key.md`, `src/lib/render/rehype-dispatch.ts`, `src/lib/islands/**`, `src/tests/unit/render-rehype-dispatch.test.ts`, `examples/showcase/src/app.d.ts`, `templates/waymark/src/**`, `themes/waymark/**`, `themes/pennant/**`, `scripts/theme/fixtures/options-theme/components/**`, `scripts/catalog/publish.test.mjs`, `scripts/catalog/demo.test.mjs`, `examples/showcase/e2e/site-visual.spec.ts`, `CHANGELOG.md`  
Parent: none  
Launch: Opus at medium

Minutes: 90, time clause 180. `standards:svelte-reviewer` also reads it. Build #561 with
`cairn-writing-docs`: the rotate page loses its banner, and the credentials note, keeping the words
"being rebuilt", moves beside the steps that run `cairn`. Build #537: the props attribute carries no
raw `<` or `>`, and the island reads the original value. Build #538: `App.PageData` gains
`actions`, Pennant drops its two `actions` casts, and no nav list is keyed by `url`. Fold #541: the
five comments name `/admin/nav/<menuName>`. Waymark rises to 1.2.1 and Pennant to 1.0.1, each
manifest's `notes` is rewritten for its release, and the `1.2.0` literals in the two catalog tests
and `site-visual.spec.ts` follow the rise. Merging publishes both themes to the live catalog,
through `catalog.yml`.

```text
Build task fix-banners-props-nav of docs/internal/plans/2026-12-03-layers-spec.md under its "Every task" rules. Each item holds on the final commit.
1. `grep -c "being rebuilt" docs/admin/rotate-the-github-app-key.md` prints 0 (today 1).
2. `awk '/^#+ /{s=$0} /being rebuilt/{print s}' docs/admin/credentials.md` prints no `# ` title line, only `## ` headings of sections that run a `cairn` command (today `# Give cairn its credentials`).
3. `grep -c 'escapes < and > in serialized island props' src/tests/unit/render-rehype-dispatch.test.ts` prints 1 (today 0).
4. `grep -cE '^\s*actions\??:' examples/showcase/src/app.d.ts templates/waymark/src/app.d.ts` prints 1 for each (today 0, 0).
5. `npm run check:docs-gate` and `npm run check:template` exit 0, and `git diff --name-only <base>...HEAD -- examples/showcase/e2e | grep -c '\.png$'` prints 0.
6. `git diff -U0 <base>...HEAD -- CHANGELOG.md | grep '^-[^-]'` prints only `-<!-- entry: fix-banners-props-nav -->`, and `git diff <base>...HEAD -- src/tests | grep -cE '^\+.*\.(skip|skipIf|runIf|todo|only|fails)\b'` prints 0.
7. The themes: `grep -cE "as NavNode\[\]|as \{ actions" themes/pennant/components/SiteHeader.svelte themes/pennant/components/ArticleView.svelte` prints 0 for each (today 1, 1); `git grep -nE '\{#each [^}]* as [^}]*\([^)]*\.url[^)]*\)' -- themes templates/waymark/src scripts/theme/fixtures | wc -l` prints 0 (today 8); `git grep -nE "/admin/nav([^/]|$)" -- themes/waymark/components themes/pennant/components scripts/theme/fixtures/options-theme/components | wc -l` prints 0 (today 5); `node -p "require('./themes/waymark/cairn-theme.json').version+' '+require('./themes/pennant/cairn-theme.json').version"` prints `1.2.1 1.0.1` (today `1.2.0 1.0.0`); `npm run check:version-rise` and `node --test --test-force-exit scripts/catalog/publish.test.mjs` exit 0 (today both exit 0); `git grep -c '1\.2\.0' -- scripts/catalog/publish.test.mjs scripts/catalog/demo.test.mjs examples/showcase/e2e/site-visual.spec.ts` prints nothing (today 21, 2, 2).
8. `gh pr checks` exits 0.
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 180 minutes.
```

## The stack

Approving this spec grants one departure from `building-from-specs` "Chains", for this chain only.

- A tick launches a child once each parent is ready by `chains.md` "A tick" step 3, without
  waiting for a merge.
- Before any edit, a child runs `git fetch origin`, then `git merge --no-edit
  origin/worktree-<parent>` for each parent in its `Parent:` order, as plain calls from its
  worktree root. Git fast-forwards to the first parent and makes a merge commit for the others.
- Its gate range, `simplify`, and its reviewer read `<base>..HEAD`. Its pull request targets
  `main` and names, in its first paragraph, the pull requests it sits on.
- At the sitting the pull requests merge in the `Stops:` order, and one "Merge" may cover them.

The approval commit lands on `main` before the chain starts. It holds this spec, the research file,
the import-only script at `docs/internal/plans/2026-12-03-import-only.mjs`, and four anchors under `## Unreleased` in `CHANGELOG.md`, after the `release-size` line, each
followed by a blank line: `<!-- entry: fix-insert-form -->`, `<!-- entry: fix-list-items -->`,
`<!-- entry: fix-banners-props-nav -->`, and `<!-- entry: layers-mail -->`. Each named task
replaces its anchor with its entry, so the four entries merge cleanly in any order.

## Launch

The chain runs as a background session named `layers-chain`, on Sonnet at medium in auto mode, the
way `surface-chain` ran. Its launch line drops `ANTHROPIC_API_KEY`, as the `claude` shell function
does, so the tick's `/usage` read works. The usage ceiling for this chain is 100 percent, by Geoff's words above.
The launch line, run from the main checkout:

```bash
env -u ANTHROPIC_API_KEY claude --bg --name layers-chain --model sonnet --effort medium --permission-mode auto "/loop 15m Run one chain tick for docs/internal/plans/2026-12-03-layers-spec.md, by building-from-specs \"Chains\" and the spec's \"The stack\", with a usage ceiling of 100 percent."
```

Before it runs, `claude agents --json | jq -r '.[] | select(.state=="working") | .name'` prints at
most one name (today `backlog-chain` and `surface-chain`). With one other session working the run
keeps two task slots, not three, and takes about 470 planned minutes; with two, it doesn't start.
`docs/STATUS.md` carries the launch line.

## Decision record

`layers-check` writes `docs/decisions/0002-layer-order-check.md`: a folder under `src/lib` imports
only from rows above it in `layers.json`, `check:layers` holds that, and a lower layer that needs a
higher layer's type declares the narrow shape it reads. Approval accepts it. The sender seam waits
for the records plan, as the surface spec left the seams.

## Backlog edits

Your session lands these after the last merge. Archive #616, #490, #561, #537, #538, #580, and
#541. Reword #539: Pennant 1.0.1 is this run's release, so its trigger is the next Pennant release
after it, 1.0.2. Reword #599: the nine `audit/index.ts` baseline entries go stale with the barrel
and are removed, and nothing new appears. The `surface` milestone's 15 items and the On touch items
#620, #603, #585, #418, #617, #565, #552, #623, and #525 keep. No full sweep is due.

## Calls Claude made

- Six layers tasks, not the route's three, so each fits 90 minutes; serializing them would add about
  170 minutes.
- Every task is Ask. `claude-show-merge` fails a Show pull request whose files `main` changed since
  its base, and all three fixes edit `CHANGELOG.md`.
- `fix-banners-props-nav` stays one task at 90 minutes with the theme half in it. The rise adds 25
  version literals and two `notes` lines, all mechanical, and nothing is cut.
- `layers-shared` merges three parents, the one way to clear the list after work that ran side by
  side.
- Exceptions are grouped by the task that clears them, changelog entries replace anchors, and no
  task edits `BACKLOG.md`, so parallel edits never touch.
- `check:layers` joins the `full` group and the fast lane, not `close`, because the close coverage
  test fails a close row CI doesn't run, and CI's step waits on `## Before merge`.
- The site record's type and validation wait for their first reader, since today they would fail
  `check:dead-code`.
- The rows' order is a done item, not a unit test, because the target table lives outside the repo.
- `MediaPicker` moves in `layers-content`, because its import lines sit beside the token codec's.
- `media/index.ts`'s import of `render` and `ToolbarDisclosure`'s of `after-render`, which the
  route and the audit missed, clear by moving the resolver functions and `after-render.ts`.
- `layers-site` and `layers-content` stay `ordinary`, since the auth-path check holds their
  auth-data edits to import declarations.
- `CairnEnv` goes entirely, and `MagicLinkMessage` keeps its name in `mail`.
- `layers-mail` takes the two Cloudflare packages without a dependency survey; the bump only
  carries the type fix.
- Four `layers` findings stay with later rounds: `sveltekit-1-07` and `sveltekit-3-14` with
  `errors-3`, `sveltekit-3-16` with `errors-2`, and `guidance-1-32` with `command-1`.

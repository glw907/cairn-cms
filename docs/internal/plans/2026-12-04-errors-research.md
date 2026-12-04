# Round `errors`: the evidence behind the spec

Read on 2026-12-04 in the main checkout at `6b015d6d4`. `origin/main` is `2bf35410f`, and
`git diff --stat 6b015d6d4 origin/main` lists only `.github/workflows/catalog.yml` and
`publish.yml` (the #625 fix), so every figure below holds at `2bf35410f`. Every command ran once in
Claude Code's shell, where `grep` is ugrep. `scan` below means
`node docs/internal/plans/2026-12-04-errors-scan.mjs`.

## Sources

- The route: `~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, "Round 4:
  `errors`", approved in queue document `20261117-210356-a03b21`, with rule 4 under "What every
  pass holds".
- The structure design the route keeps (`2026-11-17-structure-round-design.md`): the rows and
  acceptance items of `errors-1`, `errors-2`, and `guarded-3`, and "What each merge publishes".
  Rulings 7 ("Keep it closed") and 10 ("Rename it now") are in its "Rulings" section, approved in
  `20261117-091516-5c3656`.
- The three planner prompts and the conductor prompt in `theme-garden/plans/`. The spec takes
  their rules for the work and none of their process.
- The typed-error rule: queue document `20261117-070713-d82261`, as the route states it.
- The audit: `docs/internal/record/2026-11-29-cleanup-audit.md`, its ledger (17 rows tagged
  `errors`), and `2026-11-29-cleanup-target-check.md`.
- Ruling `cleanup-audit-rulings` (accepted 2026-11-30): "`errors` gains a rule against bare
  `console` calls and folds the three `sveltekit` `Error` subclasses", and "`errors-1` still folds
  `NavValidationError` and edits its skill."
- The model: `2026-12-03-layers-spec.md`, its research file, and pull requests 288 to 296.
- The process the chain will run under:
  `~/Projects/initiatives/claude-config-alignment/specs/2026-12-03-process-cleanup-spec.md`, tasks
  `session-state`, `tick-text`, `launch-text`, and `merge-check`. This spec is written for
  `building-from-specs` as it stands once those four merge.

## What changed since 17 November

The Go tool is deleted, so `tool/internal/**`, `conditions.json`, `events.go`, `cairn doctor`, and
`check:tool-conditions` no longer exist. Conditions live in `src/lib/diagnostics/conditions.ts`
(24 entries: `grep -cE "^  '[a-z.-]+': \{" src/lib/diagnostics/conditions.ts`). `src/lib/site` and
`src/lib/mail` are new since the route. Round `layers` already built `sveltekit-3-15`, the shared
preview and edit resolvers.

| Route figure | Today | Command |
| --- | --- | --- |
| 169 plain throws | 164 | `grep -rn "throw new Error" src/lib --include=*.ts --include=*.svelte \| grep -v -E "\.test\.\|/tests/" \| wc -l` |
| 64 in the four folders | 62 | the same, piped through `grep -cE '^src/lib/(sveltekit\|auth\|github\|auth-crypto)/'` |
| 105 elsewhere | 102 | the difference |
| 53 throws that name a class | 58: 10 `CairnError` and 48 of ten other classes | `scan typed`, `scan classes` |
| 43, 3, 124, 35 status lines | `41 3 117 35 9` | `scan status`; the same five figures by `grep -rnF` and `grep -rnE "status: [45][0-9][0-9]"` over the four folders |
| 4 files naming `entry.prior_read_failed` | 4 | `grep -rln "entry.prior_read_failed" src packages docs skills \| grep -v test \| wc -l` |
| 465 `toThrow(` assertions | 463 | `grep -rn "toThrow(" src/tests \| wc -l` |
| 17 `unified()` calls in 11 files | 17 in 11 | `grep -rn 'unified()' src/lib --include=*.ts \| grep -v '\.test\.' \| wc -l`; `grep -rl "from 'unified'" …` |

## The scan and its probe

`docs/internal/plans/2026-12-04-errors-scan.mjs` reads the syntax tree of every `.ts`, `.js`, and
`.svelte` script under `src/lib`, test files aside. `scan summary` prints
`plain 166 typed 10 unregistered 0 classes 10 console 31`. The 166 plain constructions are the 164
thrown ones plus two built and passed on: `audit/peers.ts:46` returns one and `audit/markup.ts:795`
throws one a line later. A line-based grep misses both.

The probe ran in a scratch tree holding one file per form. `scan plain` printed six lines: a direct
throw, an error built on one line and thrown on the next, `Promise.reject(new Error(`,
`new TypeError(`, `Error(` called without `new`, and a throw inside a component's script. It
skipped a throw inside a comment, one inside a string, and a `.test.ts` file. `scan typed` printed
four constructions and counted three as unregistered: an id the registry lacks, an id held in a
variable, and a conditional with one unknown arm. `scan classes` named the one subclass, and
`scan console` the one `console.warn`. So a check built the same way can tell a plain throw from a
typed one, in each form route item 2 lists.

`scan words <base>` compares each plain message's whole text at `<base>`, every substitution as a
placeholder, against the messages in the same file now, one construction against one. It first
takes out of the old text the two remedies this round moves into a condition: `. ${GITHUB_NEXT_STEP}`
and the manifest's regenerate sentence. Probed in the scratch tree on a commit that typed five
throws: of two throws with the one message `${file}: ${why}`, one kept and one reworded, it printed
the reworded one; it matched a GitHub message whose next-step sentence had left; and it printed a
kept throw that had taken the `cairn: ` prefix. So it holds the nine audit messages that open with
a substitution, which a compare of opening text could not. On `main` `scan words HEAD` prints 19
lines: the 7 manifest and 12 GitHub messages that still hold a remedy their task moves. Over every
other folder it prints `0`.

A base run, rehearsed in the same scratch tree:
`git restore --source=<base> --staged --worktree -- src/lib` put the old source in place, a file
added since included in what it removed, and the same command with `HEAD` brought the new source
back with `git status --short` printing nothing. A task session can't run it against a second
worktree: `cairn-build` records that worktree isolation refuses git that leaves the worktree.

`scan status` prints the five status counts over the four folders and matches the greps above.

With the script, the seed folder, and both documents in place, `npm run check:dead-code`,
`check:comments`, `check:docs`, `check:vale`, and `check:readiness` each exit 0.

## The sort

"A failure is sorted by who can fix it." Each plain construction is typed when an owner or a site
developer can fix what it reports, and kept plain when it marks a mistake in engine code or sits in
code round `command` replaces. A kept throw's message opens `cairn: `, or a command's own prefix
such as `cairn-guidance: `.

Sorted, 135 constructions become typed and 31 stay plain, under the route's cap of 55. Eighteen of
the 31 already carry their prefix. The other 13 take it in the task named beside them.

| File | Lines | Sort | Task |
| --- | --- | --- | --- |
| `admin/spellcheck-worker.ts` | 279 | kept, after it takes the `cairn: ` prefix | `errors-admin` |
| `audit/config.ts` | 159, 284, 287 | typed: `audit.cannot-run` | `errors-tools` |
| `audit/config.ts` | 357, 366, 375, 378, 389 | kept |  |
| `audit/contrast.ts` | 198 | typed: `audit.cannot-run` | `errors-tools` |
| `audit/markup.ts` | 795 | typed: `audit.cannot-run` | `errors-tools` |
| `audit/peers.ts` | 46, 89, 93, 113 | typed: `audit.cannot-run` | `errors-tools` |
| `audit/run.ts` | 57, 121, 144, 168, 188, 212 | typed: `audit.cannot-run` | `errors-tools` |
| `auth-crypto/browser.ts` | 4 | kept, after it takes the `cairn: ` prefix | `errors-access` |
| `auth/access.ts` | 36, 39, 42, 45, 50, 53, 59, 79, 86, 90, 270 | typed: `config.declaration-invalid` | `errors-access` |
| `auth/crypto.ts` | 55, 60 | typed: `config.declaration-invalid` | `errors-access` |
| `auth/roles.ts` | 49, 54, 57, 60, 79, 83, 88, 91 | typed: `config.declaration-invalid` | `errors-access` |
| `cloudflare/browser.ts` | 4 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `content/concepts.ts` | 61, 133, 146, 160, 166, 169, 179, 202, 211, 227, 233 | typed: `config.declaration-invalid` | `errors-declare` |
| `content/field-rules.ts` | 10 | typed: `config.declaration-invalid` | `errors-declare` |
| `content/fieldset.ts` | 317, 325, 330, 347, 355, 360, 370, 372, 376, 382, 386, 417, 423, 426, 439 | typed: `config.declaration-invalid` | `errors-declare` |
| `content/ids.ts` | 74 | kept |  |
| `content/manifest.ts` | 200, 214, 218, 221, 241, 255, 267, 412 | typed: `content.manifest-invalid` | `errors-content` |
| `content/manifest.ts` | 430, 449, 458 | typed: `content.entries-invalid` | `errors-content` |
| `content/unreachable.ts` | 18 | kept |  |
| `content/url-policy.ts` | 44 | typed: `content.entries-invalid` | `errors-content` |
| `content/url-policy.ts` | 52 | typed: `config.declaration-invalid` | `errors-content` |
| `delivery/site-descriptors.ts` | 37, 46 | typed: `config.declaration-invalid` | `errors-declare` |
| `delivery/site-resolver.ts` | 102, 117, 233, 260 | typed: `content.entries-invalid` | `errors-content` |
| `delivery/site-resolver.ts` | 255 | typed: `config.declaration-invalid` | `errors-content` |
| `delivery/sitemap.ts` | 23 | typed: `config.declaration-invalid` | `errors-declare` |
| `diagnostics/conditions.ts` | 248 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `github/branches.ts` | 18, 39, 41, 52, 77 | typed: `github.request-failed` | `errors-github` |
| `github/repo.ts` | 53, 55, 76, 129, 161, 170, 212, 221, 232 | typed: `github.request-failed` | `errors-github` |
| `github/repo.ts` | 277 | kept, after it takes the `cairn: ` prefix | `errors-github` |
| `github/signing.ts` | 147, 156 | typed: `github.app-unreachable` | `errors-github` |
| `guidance/bin.ts` | 49, 55, 58, 61, 89 | kept |  |
| `media/config.ts` | 30 | typed: `config.declaration-invalid` | `errors-declare` |
| `media/naming.ts` | 110, 113 | kept |  |
| `media/resolver.ts` | 75 | typed: `content.entries-invalid` | `errors-content` |
| `render/pipeline.ts` | 127, 130 | typed: `config.declaration-invalid` | `errors-declare` |
| `render/registry.ts` | 222, 227, 300 | typed: `config.declaration-invalid` | `errors-declare` |
| `reproductions/ReproContext.svelte` | 314 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `reproductions/index.ts` | 128 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `reproductions/stories/media.ts` | 36, 102 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `reproductions/stories/publish.ts` | 51 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `reproductions/stories/support.ts` | 44, 50 | kept, after it takes the `cairn: ` prefix | `errors-tools` |
| `site/adapter.ts` | 17, 22, 34, 39, 44, 71 | typed: `config.declaration-invalid` | `errors-declare` |
| `site/compose.ts` | 44 | typed: `config.declaration-invalid` | `errors-declare` |
| `sveltekit/admin-nav.ts` | 44, 52, 112, 119, 122, 125, 128, 132, 135, 144, 147, 151, 155, 216, 223 | typed: `config.declaration-invalid` | `errors-access` |
| `sveltekit/condition-response.ts` | 72 | kept, after it takes the `cairn: ` prefix | `errors-refusals` |
| `sveltekit/guard.ts` | 143 | typed: `config.declaration-invalid` | `errors-access` |
| `sveltekit/guard.ts` | 434 | kept |  |
| `sveltekit/preview.ts` | 374 | typed: `config.declaration-invalid` | `errors-access` |
| `sveltekit/publish-actions.ts` | 36, 38, 41, 44 | typed: `config.declaration-invalid` | `errors-access` |
| `vite/assemble.ts` | 30 | kept |  |
| `vite/internal.ts` | 409, 413 | kept |  |

Counts by condition, from the table: `config.declaration-invalid` 87, `audit.cannot-run` 15,
`github.request-failed` 14, `content.entries-invalid` 9, `content.manifest-invalid` 8, and the
existing `github.app-unreachable` 2. Three lines in `errors-content`'s files take a condition other
than their file's: `content/url-policy.ts:52` and `delivery/site-resolver.ts:255` are
`config.declaration-invalid`, and `content/manifest.ts:430`, `:449`, and `:458` are
`content.entries-invalid`. `content/ids.ts:74` stays plain because the create action checks the
date at `content-routes-entry-read.ts:294` before it calls `composeDatedId`.

## The conditions

One condition per remedy, so a family of throws shares one and each throw keeps its own message.

| Id | Covers | Checklist anchor |
| --- | --- | --- |
| `config.declaration-invalid` | A declaration in the site's code breaks a rule: a concept, a field, a block, a role, an access rule, the admin nav, a publish action, or an argument to a published helper | the new section |
| `content.manifest-invalid` | The committed content manifest is stale, malformed, or of an unknown version; the fix is `npx cairn-manifest` | the new section |
| `content.entries-invalid` | An entry's front matter, link, reference, include, media reference, or permalink stops the build | the new section |
| `audit.cannot-run` | `cairn-audit` can't read its config file, its scope, a stylesheet, or a peer package | the new section |
| `github.request-failed` | GitHub answered a read or a commit with an error status, or cut a listing short. Its remedy is today's `GITHUB_NEXT_STEP` text (`src/lib/github/http.ts:12`) | `#install-the-github-app` |
| `tidy.sdk-missing` | `@anthropic-ai/sdk` isn't installed (`TidySdkMissingError`) | the new section |
| `tidy.reply-truncated` | A tidy reply stopped at the output cap (`TidyTruncatedError`) | the new section |
| `admin.action-unaudited` | A custom admin action returned without `ctx.audit` (`UnauditedActionError`) | the new section |

The registry goes from 24 entries to 32. `check:readiness` loads the registry from `dist` and
reads `docs/admin/is-it-working.md`. Probed today by calling its exported `checkReadiness` with
three scratch conditions: one with no `docsAnchor` printed `no docsAnchor; add a checklist section
or an allowlist entry with a reason`, one naming a heading the page lacks printed `matches no
heading`, and one naming `#validate-the-site-config` printed nothing. So the registry task also
adds one section to the checklist page, which seven of the eight anchor on.

`CairnError` builds its text as `<message>. <remedy>` (`src/lib/diagnostics/error.ts:13`). Three
things follow.

- Every typed throw's text gains its condition's remedy after the message it has today. A family
  remedy is therefore one short sentence that says where the fix is, since most messages already
  say what it is.
- Three typed messages hold a list over several lines: `content/manifest.ts:412` and `:430` and
  `delivery/site-resolver.ts:102`. The remedy would join the last list line, so the constructor
  puts it on a line of its own when the message has a line break.
- The three `site-config.ts` subclasses reset `this.message` to the bare message, because the
  settings and nav screens show it to an editor. With the classes gone, a catch site needs that
  text, so `CairnError` gains `detail`: the message it was given, or the condition's title, with no
  remedy.

A typed throw keeps its text byte for byte, a `cairn: ` prefix included, because the packaged
skills quote those messages (15 lines under `skills/` hold a `cairn: ` message) and 17 test
assertions match one. A stack then opens `CairnError: cairn: …`: a subclass that sets `name` after
`super()` printed `CairnError: x` as the first line of its stack under this machine's Node.

Two remedies sit inside messages today and move to their condition, so they print once:
`GITHUB_NEXT_STEP`, and the manifest's regenerate sentence, which is `REGEN` in six throws
(`manifest.ts:200`, `:214`, `:221`, `:241`, `:255`, `:267`; `grep -c REGEN src/lib/content/manifest.ts`
prints 7, with its declaration) and the last line of the stale message at
`:412`. Three messages read with a planned remedy, to see the join:

- `content manifest is stale: the committed file does not match the corpus.`, the diff, then on its
  own line `The manifest is generated: run npx cairn-manifest and commit the result, and don't edit
  it by hand.` The same three parts as today.
- `cairn: a concept declares at most one SEO image field, but found 2 (hero, card). Set seo: false
  on all but one. Correct it in the site's code, then build again.` The message's own fix, then
  where to make it.
- `cairn: 2 invalid frontmatter field(s):`, the two entry lines, then on its own line `Fix each
  entry the list names, or mark it draft: true, then build again.`

The remedy sentences here are drafts. `errors-conditions` writes the final words through
`register-check`.

## The classes

`scan classes` prints ten, with their construction counts.

| Class | Built | Sort |
| --- | --- | --- |
| `CommitConflictError`, `BranchExistsError` | 13, 1 | Kept. Published, and the engine catches each to answer 409 (code-idioms E5) |
| `InstallationTokenError` | 1 | Kept. `health.ts:82` reads its `status` to name the cause |
| `IngestError` | 8 | Kept. Browser code; it carries the failure kind the upload card shows (E7's exemplar) |
| `NavValidationError`, `TidyConventionsError`, `SiteConfigError` | 8, 3, 11 | Folded into `config.site-config-invalid`, which each already names |
| `UnauditedActionError`, `TidySdkMissingError`, `TidyTruncatedError` | 1, 1, 1 | Folded into the three conditions above (audit ruling 4) |

`scripts/checks/api-surface.md` publishes four of them: `BranchExistsError` (line 14),
`CommitConflictError` (21), `SiteConfigError` (84), and `UnauditedActionError` (293). The fold
removes the last two, so `errors-classes` writes two `Consumers must:` lines. `CairnError` is on no
published path (`grep -c CairnError scripts/checks/api-surface.md` prints 0), and `./internal`
exports none, so a site narrows on the error's `conditionId` property, as
`sveltekit/cairn-admin.ts:234` already does. No consumer site names a removed class or the renamed
event: `grep -rln` over the `src` of ecxc-ski, 907-life, aksailingclub-org, and cairn-pub printed
nothing.

### The fold, catch site by catch site

`git grep -nE "NavValidationError|TidyConventionsError|SiteConfigError|UnauditedActionError|TidySdkMissingError|TidyTruncatedError" -- src/lib skills docs/admin docs/editors templates .claude/skills scripts/checks | wc -l`
prints 71, in 17 files.

| Site | Today | After | Why nothing changes |
| --- | --- | --- | --- |
| `content-routes-settings.ts:176` | rethrows unless `SiteConfigError` | rethrows unless a `CairnError` whose id is `config.site-config-invalid` | The `try` holds only `parseSiteConfig`, which throws `SiteConfigError` at `site-config.ts:299`, `:303`, and `:309` and calls neither validator |
| `content-routes-settings.ts:290` | shows a `TidyConventionsError` message, else `Invalid tidy settings` | shows a `CairnError`'s `detail`, else the same words | The `try` holds only `JSON.parse` and `validateTidyConventions` |
| `content-routes-settings.ts:406` | shows any `Error`'s message, after a `SyntaxError` branch | shows a `CairnError`'s `detail`, then as today | `validateVocabulary` throws only `SiteConfigError` |
| `nav-routes.ts:157` | the same pattern | the same change | `validateNavTree` throws only `NavValidationError` |
| `content-routes-tidy.ts:197`, `:207` | `instanceof` the two tidy classes | the two condition ids | Only the default client builds either (`content-routes-context.ts:160`, `:184`) |
| `admin-action.ts:282` | throws `UnauditedActionError(500, …)` in development | throws the typed error | SvelteKit answers an unexpected throw with 500, so `status` goes |

The `config.invalid` record at `content-routes-settings.ts:180` and `nav-routes.ts:119` logs
`String(err)`, so its `error` text changes from `SiteConfigError: <message>` to
`CairnError: <message>. <remedy>`.

## Catch sites that narrow on a typed error

`grep -rn "instanceof CairnError\|\.conditionId" src/lib` finds three sites that compare an id, all
`config.bindings-missing`: `content-routes-shared.ts:115`, `media-route.ts:140`, and
`preview.ts:387`. No conversion uses that id. `cairn-admin.ts:234` copies any `conditionId` into
the `admin.action.failed` record, so a typed GitHub failure adds that field there.
`condition-response.ts:72` throws on an id with no page, and only the guard calls it with its five
ids. `grep -rnE "message\.(includes|startsWith|match)|\.test\(String\(err"` finds no code that
reads a GitHub or declaration message: its hits read D1 faults (`auth/store.ts:27`, `:370`,
`content-routes-shared.ts:90`) and the names `CommitConflictError`, `BranchExistsError`, and
`AbortError`. So no conversion changes a branch,
and the status counts are a second guard, not the only one.

## GitHub failures and #612

Code-idioms E5 keeps a GitHub transport failure plain. The approved rule sorts it as typed: an
owner can fix it, and `GITHUB_NEXT_STEP` is already an owner's remedy. The structure design's
`guarded-3` sorted all 64 guarded throws and kept one plain, in `auth-crypto`. Kept plain, the 14
would still fit the cap (45 of 55), so the cap doesn't force the call.

What the records carry. `logCommitFailed` (`sveltekit/commit-log.ts:41`) writes
`error: String(err)` into `commit.failed` and `publish.failed`, and three `github.unreachable`
sites do the same. Today that reads
`Error: GitHub tree create failed: 422. <next step> <GitHub's body>`. After, it reads
`CairnError: GitHub tree create failed: 422 <GitHub's body>. <next step>`: the same parts, the
remedy once and last.

#612. `headCommitSha` (`github/repo.ts:157`) and `branchHeadSha` (`github/branches.ts:10`) read the
same ref. They differ on two statuses.

| Status | `headCommitSha` today | `branchHeadSha` |
| --- | --- | --- |
| 404 | throws `GitHub ref <branch> failed: 404. <next step>`, body unread | drains the body and returns `null` |
| other non-OK | throws the same form, body unread | throws it with GitHub's body appended |

So after the swap `commitFiles` throws on `null` with the 404 text it has today and no body, and
the body arrives only on another refused status. Probed against the public repository on
2026-12-04: `curl -s https://api.github.com/repos/glw907/cairn-cms/git/ref/heads/no-such-branch-errors-probe`
answered 404 with `{"message": "Not Found", "documentation_url":
"https://docs.github.com/rest/git/refs#get-a-reference", "status": "404"}`, and the same read of
`main` with a made-up bearer value answered 401 with `{"message": "Bad credentials",
"documentation_url": "https://docs.github.com/rest", "status": "401"}`. Neither echoes a request
header. Nine throws already append the body today (`repo.ts:129`, `:212`, `:221`, `:232`, and the
five in `branches.ts`), so the record gains nothing of a new kind: no email beyond the `editor`
field it has, no token, and no session id. No test covers `headCommitSha`'s 404 or its message
(ledger row `github-1-11`), so the task pins both first.

`github/signing.ts:147` and `:156` throw while parsing the App's private key. That is the first
cause `github.app-unreachable` names ("The App key fails to parse"), so both take it.

## The duplicates

- **The media manifest.** `git grep -nE "parseMediaJson|safeParseJson" -- src/lib ':!*.test.ts' | wc -l`
  prints 18, and `git grep -n "parseMediaManifest(" -- src/lib/sveltekit | wc -l` prints 14. Each
  call is `parseMediaManifest(ctx.parseMediaJson(raw))`, or `safeParseJson` in `preview.ts:230`
  and `:289`. One function in `media/manifest.ts` takes the raw file text and returns the
  manifest, and the context member (`content-routes-context.ts:297`, `:373`, `:395`) and
  `safeParseJson` go. `vite/internal.ts:240` holds a third JSON read that differs and stays.
- **The pass-through.** `git grep -n "ctx\.commitFailure" -- src/lib | wc -l` prints 16, in five
  files; `nav-routes.ts:10` already imports `commitFailure` from `commit-log.ts` (`sveltekit-1-08`).
- **The log table.** `src/lib/log/events.ts` declares the `CairnLogEvent` union and
  `events-list.ts` repeats it as the `CAIRN_LOG_EVENTS` array. The array moves into `events.ts`,
  the type derives from it, and `events-list.ts` goes. `public.ts` and
  `audit/rules/static/log-event-grammar.ts` read the list.
- **#323.** `grep -rn "prior_read_failed"` finds the event at `log/events.ts:54`,
  `log/events-list.ts:48`, `content-routes-entry-write.ts:176`, two lines of
  `content-routes-entry-write.test.ts`, row 63 of `log-events.md` and its template copy,
  `api-surface.md:194-195`, and history (`CHANGELOG.md:463`, `:502`, and a release-body fixture),
  which stays.
- **The dev-flag rules.** `packages/cairn-cms-dev/src/handle.ts:35-61` copies
  `DEV_BACKEND_MESSAGE`, `devFlagSet`, and `isLocalHost` from `src/lib/dev-flag.ts`.
  `src/lib/internal.ts` exports none of them (`grep -c dev-flag src/lib/internal.ts` prints 0), and
  `dev-flag.ts` imports nothing, so the internal entry can carry them. The copy of `isBuilding`
  at `handle.ts:227-241` stays (ledger row `cairn-cms-dev-1-05`): the Node command in
  `vite/assemble.ts` loads `./internal`, where an `import('$app/env')` trips the K1 rule, and any
  other home is a new published name.
- **`parseMdast`.** Fourteen of the 17 `unified()` calls parse Markdown, with three plugin sets.

  | Plugins | Sites |
  | --- | --- |
  | `remarkParse`, `remarkGfm` | `admin/tidy-validate.ts:109`, `:125`; `admin/markdown-format.ts:218`, `:253`; `content/links.ts:58`, `:80`; `content/media-refs.ts:96` |
  | the same plus `remarkDirective` | `admin/markdown-format.ts:308`; `content/includes.ts:17`, `:67`; `content/body-scan.ts:50`; `media/rewrite.ts:90`; `render/resolve-include.ts:101` |
  | `remarkParse`, `remarkDirective` | `render/component-grammar.ts:112` |

  The other three are no parsers: the render pipeline (`render/pipeline.ts:180`), the pasted-HTML
  converter (`admin/paste-html-to-markdown.ts:152`), and the stringifier
  (`render/component-grammar.ts:100`). So one `parseMdast` in `content`, the lowest row among its
  callers, leaves 4 `unified()` calls in 4 files and `remarkParse` in 2 (today 10:
  `git grep -l remarkParse -- src/lib ':!*.test.ts' | wc -l`). The structure design's item asked
  for 2 calls and 1 file, which only moving the pipeline and the converter into the parser's file
  would meet.

## The registry in browser code

`nav/site-config.ts` imports `CairnError` today and an admin component imports it by value, so the
registry is already in the admin's browser bundle. Two more converted files are imported by value
from admin components: `render/registry.ts` (`CairnAdmin.svelte:30`, `ComponentForm.svelte:15`) and
`content/concepts.ts` (`EditPage.svelte:85`, `FragmentPicker.svelte:14`). The conversion adds no
module to that bundle, only the eight entries' text. `grep -n "size-limit\|bundlesize" package.json
scripts/checks/registry.mjs` prints nothing, so no check measures it.

## Console calls

`scan console` prints 31. Twenty-nine stay on the kept list, by file: the three commands' entry
files (`audit/bin.ts` 4, `guidance/bin.ts` 15, `vite/bin.ts` 4), the log sink (`log/create.ts` 3),
`admin/chrome-guard.ts` 1, and `islands/index.ts` 2. The last two are browser code whose console
line is its documented contract: the refuter narrowed `admin-7-04` on that ground, and what stands
there is the message's dead path, `docs/admin-route-structure.md`. Two go:
`admin-toolkit/Tooltip.svelte:143` and `vite/internal.ts:527`, where `carryPublishStamps` hands its
warning to the caller, since the plugin has `this.warn` and the command prints.

## The list and the pending files

`docs/internal/plans/2026-12-04-errors-seed/` holds what `errors-check` copies into
`scripts/checks/`, generated from the sort and checked against the scan (166 = 18 kept now + 148
pending).

- `errors.json`, written once: `plain` (30 entries covering 31 constructions, each a file, a
  fragment of the message, and a reason; twelve carry `"until": "command"`), `classes` (4), and
  `console` (6 files).
- `pending/errors-<task>.json`, one per sweep task: for each file, how many plain constructions
  wait there, plus the six classes and the two console files.

| Pending file | Plain | Other |
| --- | --- | --- |
| `errors-declare.json` | 43 in 10 files | |
| `errors-content.json` | 19 in 4 files | |
| `errors-tools.json` | 24 in 12 files | 1 console call |
| `errors-admin.json` | 1 | 1 console call |
| `errors-access.json` | 43 in 8 files | |
| `errors-classes.json` | 0 | 6 classes |
| `errors-github.json` | 17 in 3 files | |
| `errors-refusals.json` | 1 | |

A plain construction is kept when an entry names its file, the entry's fragment is in its message,
and the message opens `cairn: ` or a command prefix, or the entry carries `until`. Anything else is
pending, and the check fails unless the pending files allow exactly that many in that file. A count
is per file because line numbers move and nine messages open with a substitution. A task deletes its
own file, so siblings never edit one file, and when the last file goes the kept list is the whole
answer. One file per task is why no last task has to merge every branch to delete a shared key:
two deletions of neighbouring keys in one JSON file conflict, as the layers probe showed for
neighbouring lines.

## Where each finding goes

| Task | Ledger rows and items |
| --- | --- |
| `errors-readers` | `sveltekit-1-07`, `sveltekit-3-14`, `sveltekit-1-08`, `cairn-cms-dev-1-04`, `cairn-cms-dev-1-07`, #323, route item 7's log table |
| `errors-mdast` | route item 7's `parseMdast` |
| `errors-access` | `sveltekit-1-10`, `auth-1-09`, `auth-1-10`, `auth-1-11`, #615 |
| `errors-classes` | `small-folders-1-09` (audit ruling 7), audit ruling 4's three classes |
| `errors-github` | `github-1-11` (#612) |
| `errors-refusals` | `sveltekit-3-16`, #320 |
| `errors-content` | `content-1-16`, `content-1-17` |
| `errors-tools` | `vite-1-16`, `reproductions-1-06`, `reproductions-1-07` |
| `errors-admin` | `admin-toolkit-1-09`, `admin-7-04`, `admin-2-08`, `admin-5-04` |
| Not built | `cairn-cms-dev-1-05`, for the reason under "The duplicates" |

The seven E1 rows (`sveltekit-1-10`, `auth-1-09` to `-11`, `content-1-16`, `-17`, and
`cairn-cms-dev-1-07`) asked for a `cairn: ` prefix. The first six are met by the conversion. The
dev package can't build a `CairnError`, since `./internal` exports none, so its two throws at
`handle.ts:105` and `:110` take the prefix. The refuter's narrowed forms are the ones built:
`admin-2-08` keeps the full-page post and states why, and `admin-5-04` shares only the response
read (`git grep -n "uploadOutcome(deserialize" -- src/lib | wc -l` prints 4).

## The route's acceptance items

| Item | Where it is held |
| --- | --- |
| 1, `check:errors` exists and passes | `errors-check` |
| 2, 55 or fewer, every raising form, a fixture each | `errors-check`'s cap and tests; the sitting's one command |
| 3, a fixture fails on a plain throw and on an unregistered condition | `errors-check` |
| 4, the renamed event | `errors-readers` |
| 5, smoke, the resolver's redirect, status counts, one refusal page | every guarded task; `errors-refusals` |
| 6, no path exports the `CairnError` constructor | `errors-check` |
| 7, one reader, one `parseMdast`, the log table, the dev-flag rules | `errors-readers`, `errors-mdast` |

Dropped under rule 4, each because it names something deleted or a rule this spec changes:
`errors-1` item 5 (`check:tool-conditions`, deleted with the Go tool); the one message form
`cairn: <function>: <what>` of `errors-1` item 1 (the settled decision keeps each typed message's
text); `errors-2` item 1's counts of 2 and 1 (see `parseMdast`); `errors-2` item 4's count of 1 in
`sveltekit` (the one reader lives in `media`, so the count there is 0); and `guarded-3` item 3
(round `layers` met it). "`cairn doctor` can show it" in "What each merge publishes" names a
deleted command.

## Why the split holds under a plain merge

Siblings change no file in common, apart from these, where their lines sit more than one line
apart or they stack.

| File | Tasks |
| --- | --- |
| `sveltekit/content-routes-context.ts` | `errors-readers` (297, 373, 395), then `errors-classes` (122 to 184), stacked |
| `sveltekit/content-routes-settings.ts` | `errors-readers` (two `ctx.commitFailure` calls), then `errors-classes` (13, 17, 176, 290, 406), stacked |
| `sveltekit/preview.ts` | `errors-readers` (230, 289), then `errors-access` (374), stacked |
| `sveltekit/content-routes-entry-write.ts` | `errors-readers` alone (176 for #323, 255, and its `commitFailure` calls) |
| `scripts/checks/api-surface.md` | `errors-readers` (194, 195), then `errors-classes` (84, 293), stacked |
| `skills/…/log-events.md` and its template copy | `errors-readers` (63), `errors-github` (53, 57). `npm run emit:template` copies the file, and `templates/waymark/.claude/cairn/MANIFEST` lists paths with no digest, so the two edits merge as lines five apart |
| `diagnostics/conditions.ts` | `errors-conditions` (the entries), then `errors-tools` (248), stacked |
| `CHANGELOG.md` (nine anchors), `MIGRATION-NOTES.md` (seven) | one anchor a task, replaced by that task |
| `scripts/checks/errors-pending/` | one file each |

`errors-access` and `errors-classes` both stack on `errors-readers` and share no file:
`errors-access` has `auth/**`, `auth-crypto/browser.ts`, and `sveltekit/{admin-nav,publish-actions,guard,preview}.ts`;
`errors-classes` has `nav/site-config.ts`, `index.ts`, and
`sveltekit/{admin-action,content-routes-context,content-routes-tidy,content-routes-settings,nav-routes,index}.ts`.
`errors-declare` and `errors-content` split `content`, `delivery`, and `media` by file, with all of
`content/url-policy.ts` in `errors-content`. `errors-mdast` touches none of their files.
`errors-tools` alone edits `vite/internal.ts` and `vite/bin.ts`: `applyManifest`
(`vite/internal.ts:437`) is `carryPublishStamps`'s one caller, and `vite/assemble.ts` stays as it is.

## Minutes and the wall clock

`task-report --since 2026-11-25 --repo cairn-cms`: planned against actual path minutes have a
median ratio of 0.6 (p90 1.5) over 19 tasks, CI on a pull request a median of 43.5 minutes, a
local gate 25, and 413.5 minutes of lock wait behind other gates across 28 pull requests. The
layers tasks that wrote a score planned and took 75 and 69, 70 and 110, 90 and 68, 90 and 48, and
80 and 47.

A link is a task's minutes plus 22 for setup and the tick wait, as layers measured. The chain
session Geoff starts counts as working, so under "fewer than four" two tasks run beside it.
Simulated on two slots, with the tick filling a free slot in section order:

| Task | Minutes | Starts and is ready |
| --- | --- | --- |
| `errors-check` | 80 | 0 to 102 |
| `errors-conditions` | 80 | 0 to 102 |
| `errors-readers` | 90 | 102 to 214 |
| `errors-mdast` | 60 | 102 to 184 |
| `errors-access` | 85 | 214 to 321 |
| `errors-classes` | 90 | 286 to 398 |
| `errors-github` | 80 | 184 to 286 |
| `errors-refusals` | 85 | 321 to 428 |
| `errors-declare` | 75 | 398 to 495 |
| `errors-content` | 60 | 428 to 510 |
| `errors-tools` | 75 | 495 to 592 |
| `errors-admin` | 70 | 510 to 602 |

The tasks sum to 930 minutes and their links to 1,194, so two slots can't finish before 597. The
run takes about 602 planned minutes, or about 460 at the measured 0.7. The longest chain of
parents is `errors-readers` then `errors-classes`, 224 minutes with its two links.
`errors-conditions` is priced at 80 for its docs steps: `cairn-writing-docs` case A runs
`check:docs-gate` and a fresh `docs-fact-checker` over the changed lines. `errors-refusals` is 85
with #626, 15 minutes for one function and one test. On 2026-12-04
`claude agents --json | jq -r '.[] | select(.state=="working") | .name'` printed `gate-green` (in
`~/.dotfiles`); `claude-sessions` is not on this machine's path yet.

`env -u ANTHROPIC_API_KEY claude -p "/usage" --model haiku < /dev/null` printed
`Current week (all models): 80% used · resets Dec 4, 10:59pm (America/Anchorage)` and
`Current week (Fable): 50% used`. So the chain starts after that reset, under the default
85 percent ceiling.

## The denials log

`~/.local/state/claude-denials.jsonl` holds 192 rows, 171 since 2026-11-04. The cairn-cms rows
since 2026-11-29: a `pkill -f "wrangler dev --port"`, two `kill <pid>` of another session's
process, two `claude stop` calls inside a piped line, a `cd` into a scratchpad, and one classifier
outage. No command in a goal matches. The smoke stops its Worker through the background task that
started it, as the layers tasks did.

## Tiers and CI

`claude-show-merge --ask-only glw907/cairn-cms` lists `scripts/checks/**`, `.claude/**`,
`src/lib/auth/**`, `src/lib/github/**`, and `sveltekit/{guard,preview,auth-*,commit-log,csrf*}.ts`.
Eleven tasks touch one of them. `errors-mdast` touches none, and it is Ask too, because Geoff's
ruling for this round is that nothing merges overnight.

`check:layers` is the model for the new row: group `full`, buckets `engine` and `scripts`,
`build: false` (`scripts/checks/registry.mjs:295`). A `close` row would fail
`close-ci-coverage.test.ts` until a workflow step runs it, and `.github/**` is held, so the
`test.yml` step lands under `## Before merge`. `check:layers` sits at `test.yml:125`, and
`node scripts/checks/run.mjs --list` prints 46 checks.

## The decision screen

Geoff named the seam contract as the requirement with the most value or risk
(`2026-11-29-cleanup-brief.md`). One choice passes Zimmermann's tests: what a failure looks like,
and the check that holds it, cuts across every folder (test 5) and is the first of its kind here
(test 6). `errors-check` writes it as record 0003, with the message form and `detail` in it.
Screened out: the pending files and the stack (gone by morning), the grouping of the conditions
(a registry entry splits or merges without touching a throw's text), and the choice of `content`
for `parseMdast` (`check:layers` already decides it).

## The backlog sweep

Scoped to the items the round names and the On touch items whose path a task changes.
`check-backlog --due` printed nothing.

| Item | Verdict | Why |
| --- | --- | --- |
| #612, #323, #320 | fold | `errors-github`, `errors-readers`, and `errors-refusals` |
| #615 | fold into `errors-access` | A one-clause comment fix at `auth/access.ts:152`, in a file the task rewrites |
| #625 | done | Fixed on `main` at `2bf35410f` |
| #632 | keep | The rerun rule in "Every task" covers a night |
| #626 | fold into `errors-refusals` | Its placement is on touch `src/lib/sveltekit/auth-routes.ts`, and that task edits the file. `scrubSendError` (`auth-routes.ts:213`) redacts only a `token=` pair today; the caller holds the token from `:298` |
| #620, #603, #602, #585 | keep | Each changes behavior in a file a task edits only to change a throw's class |
| The `surface` milestone's other twelve (#611, #298, #297, #296, #295, #294, #293, #292, #545, #544, #542, #64) | keep | Round `editor`; Geoff placed #611 there on 2026-12-01 |

## What was not measured

- `workflow-yaml.test.ts` at `2bf35410f`. The checkout stayed at `6b015d6d4`, and `actionlint`
  is fetched by the test, so the #625 fix is the coordinator's report, not a run here.
- The `test`, `e2e`, and `design` runs on `2bf35410f` were in progress when read.
- `check:readiness` end to end with a new condition, which needs a build. The probe called its
  comparison function with the live page.
- `claude-sessions` and the launch checks of `launch-text`, which had not merged.
- A base run inside a task session's worktree. The restore was rehearsed in a scratch repository.

## Goal text and its length

Each goal is a fenced `text` block the tick copies byte for byte, since a table cell escapes `|`
and the escape survives a copy (the layers research file shows the two failures). The launch line
adds ``Load `building-from-specs` first.`` in front, 34 characters, so no block carries it. The
checks every task repeats are defined once in the spec's "Every task" and named in a goal: the
test guard, the list guard, the status guard, the anchor guard, and a base run. Each block,
counted by piping it to `wc -c`, against the 4,000-character launch check: `errors-check` 3,367,
`errors-conditions` 2,291, `errors-readers` 2,620, `errors-mdast` 2,118, `errors-access` 1,834,
`errors-classes` 2,439, `errors-github` 2,416, `errors-refusals` 2,811, `errors-declare` 1,413,
`errors-content` 1,657, `errors-tools` 1,686, and `errors-admin` 1,939. No block holds a tab. The
spec's prose outside its fenced blocks is 4,185 words, under the 4,200 the guide allows twelve
tasks.

The guards' patterns ran in this shell, where `grep` is ugrep. The test guard's pattern counted
six of six sample lines it should catch (`toThrow(CairnError)`, `toThrow(Error)`, `toThrowError()`,
a bare `toThrow()`, `toBeInstanceOf(`, and `it.skipIf(`) and none of `toThrow(/cairn: concept/)`,
`toThrow('exact words')`, or a `conditionId` assertion. The status guard's pattern counted a
removed `toBe(403)` line and not a removed line holding `12`. `grep -cF` counted each of
`errors-mdast`'s three option literals once in a three-line sample, and none matched another's
line. The dist test follows `delivery-dist-spawn.test.ts:46`, which fails with
`run "npm run package" first` when `dist` is missing.

Every "today" figure in a goal ran on 2026-12-04: the scan counts in "The sort", the greps under
"The duplicates" and "The classes", and these.

| Command | Today |
| --- | --- |
| `scan plain <errors-access's files>`, last line | 44 |
| `scan plain <errors-declare's files>`, last line | 43 |
| `scan plain <errors-content's files>`, last line | 19 |
| `scan plain src/lib/audit src/lib/reproductions src/lib/cloudflare src/lib/diagnostics`, last line | 29 |
| `scan plain src/lib/github`, last line | 17 |
| `scan plain src/lib/reproductions src/lib/cloudflare src/lib/diagnostics \| grep -cP '\tcairn: '` | 0 |
| `scan console src/lib/admin-toolkit`, `scan console src/lib/vite/internal.ts`, last lines | 1, 1 |
| `git grep -n GITHUB_NEXT_STEP -- src/lib \| wc -l`; `grep -c headCommitSha src/lib/github/repo.ts` | 15; 3 |
| `grep -c commitFailure src/lib/sveltekit/content-routes-context.ts` | 3 |
| `grep -rln "entry.prior_read_failed" src packages docs skills templates \| grep -v -e test -e fixtures -e docs/internal \| wc -l` | 5 |
| `grep -cE 'Change them together\|function isLocalHost\|DEV_BACKEND_MESSAGE =' packages/cairn-cms-dev/src/handle.ts` | 3 |
| `python3 -I docs/internal/plans/2026-12-01-surface-names.py --base HEAD` | `removed: (none)`, `added: (none)` |
| the four refusal page files, by `git ls-files … \| wc -l` | 4 |
| `grep -c 'https-required-page' …/admin-design-system.md` | 1 |
| `grep -c 'docs/admin-route-structure.md' src/lib/admin/chrome-guard.ts` | 1 |
| `git grep -c opaqueredirect --` the four upload components | 1 for each |
| `grep -ciE 'full[- ]page' src/lib/admin/DeleteDialog.svelte` | 0 |
| `grep -c navFilter src/lib/auth/access.ts` | 1 |
| the three old sentences in `code-idioms.md`; `grep -c 'check:errors'` there | 1, 1, 1; 0 |
| `git grep -E '\b(it\|test)\(' HEAD -- src/tests \| wc -l` | 6932 |
| `scan words HEAD <errors-content's files>`; `scan words HEAD src/lib/github`, last lines | 7; 12 |
| `scan words HEAD` over `errors-access`'s, `errors-declare`'s, and `errors-tools`'s files, last line | 0 |
| the six class names over `src/lib src/tests skills docs/admin docs/editors templates .claude/skills scripts/checks` | 93 lines |
| `git grep -c 'The upload could not be completed' -- src/lib/admin` | `MediaHeroField.svelte:2`, and 1 for each of the other three components |

The test files a goal names exist today: `Tooltip.test.ts`, `preview-load.test.ts`,
`vite-carry-publish-stamps.test.ts`, `condition-response.test.ts`, `content-routes-settings.test.ts`,
`content-routes-vocabulary.test.ts`, `nav-routes-save.test.ts`, `github-atomic-commit.test.ts`, and
`auth-request.test.ts`. `check-errors.test.ts`, `cairn-error-closed.test.ts`,
`refusal-pages.test.ts`, `auth-declaration-words.test.ts`, and `parse-mdast.test.ts` are new.

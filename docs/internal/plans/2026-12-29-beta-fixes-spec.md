# Approve round `beta-fixes`: eleven small bugs, fixed beside the setup work

Initiative: cairn-setup
Status: done 2027-01-02, approved 2026-12-30 (Geoff: "approved")
Merge rule: deviation

This round fixes eleven filed bugs in how a cairn site runs in development, signs people in, checks its health, and saves an entry. It is done when each fix has a test that failed before it. It runs in the gaps of the two setup rounds and gives way to them, so it doesn't slow the beta.

It is six tasks and 455 planned minutes. No task waits for you by plan. A pull request that hits a stop still does.

Approving this spec approves the tasks, one decision record, the backlog verdicts, the rule under "Launch", and the calls at the end. The evidence is in `2026-12-29-beta-fixes-research.md` ("research"), measured at `e6fc11c17`.

## Intent

"I'd like to continue to progress cairn towards its beta release. Is there any work that can be done overnight in paralell with the setup live work?" Then, to the list of fixes: "yes, push the line and write the fixes spec".

You ruled on 2026-11-17 that rounds run one at a time, with no second track. Your yes on 2026-12-29 reopens that for this round only.

**Goals**

- `vite dev` never serves a site's secrets.
- The sign-in page and the admin's headers and logs close three small gaps.
- Only a signed-in owner can make the health check call GitHub.
- A refused save keeps every field and takes the editor to the problem.
- An error page shows no raw server text, and a preview is read in the right language.

**Not in this round**

- Saving an existing, unedited entry without JavaScript. Save is disabled there today and stays so.
- The rewrite of every error message (#857), which waits for the release round.
- Roles on five alerts (#290). Nobody has shown that they are silent, and a role could make them read twice. They go with the screen reader walk.
- #754, #755, #602, #603, #604, #691, and #694, which you haven't approved and which sit in other files.
- A version bump or a release.

**It has failed if** a setup task waits for this round, a visitor can tell why the health check gave the plain answer, or a refused save still loses text.

## Approaches

1. **Wait for the release round.** The plainest. That round then carries eleven more fixes, and the overnight hours go unused.
2. **Commit each fix straight to `main`.** Four of the six tasks change sign-in or saving, which should get a fresh review and CI first.
3. **A small chain that yields to the setup rounds.** Picked. It costs one more rule for the chains to read.

## What changes for people

| Who | Today | After |
| --- | --- | --- |
| Someone running `vite dev` | `/.dev.vars` answers with the file | 403, as `.env` gets |
| A site with its own `outDir` | Its development secrets don't load | They load |
| An owner checking a rotated key | Any browser or `curl` gets the live check | The live check needs a browser signed in as an owner |
| A visitor to `/healthz?live=1` | GitHub is asked for a token | The plain answer, with no reason |
| An editor without JavaScript | A refused save drops the new title | Every field comes back, and Save works |
| An editor missing a required image | A round trip, then a message at the top | The save stops, and focus goes to the image's button |
| Anyone who meets a server error in the admin | Whatever text was thrown | "Try again, or go back to the dashboard." |

## When it goes wrong

| What | What happens |
| --- | --- |
| Vite or SvelteKit changes what the plugin reads | A test against the installed version fails, and the copy falls back to `.svelte-kit` |
| The database can't be read during a live health request | The plain answer, never an error |
| A site puts Cloudflare Access on `/admin` only | Its owner gets the plain answer. The rotation page gives the other check |
| A pull request meets a setup round's change | It takes `main` and is reviewed again, at most twice. A third time waits for you |
| The weekly usage reaches 85 percent | The chain launches nothing |

**Spend.** About 14 percent of one week's limit, at the rate `setup-live` measured. Such figures have run high.

## What this rests on

The least proven comes first.

| Assumption | Label | Checked by |
| --- | --- | --- |
| The guard can name the owner on `/healthz` through the code its admin paths use | Assembled, read but not run | `fix-healthz`, rows 1 to 3 |
| SvelteKit's plugin exposes `outDir` | Assembled, proven here | `fix-dev-secrets`, row 3 |
| An `invalid` event opens a closed row, so its button can take focus | Assembled, proven in Chromium | `fix-required-fields`, row 2 |
| `base-uri` leaves the preview's `<base target>` alone | Documented, proven in Chromium, not in Firefox | `fix-sign-in-edges`, row 4 |
| Vite's deny list covers every way it serves a file | Documented, proven over HTTP | `fix-dev-secrets`, row 1 |

## Record

`fix-healthz` writes one, as `Accepted`, from research 9: the guard says who is signed in on the health check, and refuses nothing there.

## Every task

- `<base>` is the full SHA of `HEAD` before the first edit, and `<n>` is the pull request.
- Set the worktree up with the setup line in `cairn-build`, which also names the gate and the reviewers.
- Research is the design. Where the code and this spec differ, keep the claim, follow the code, and say so in the body. Search the file lists again on the base.
- Write each marked test first and see it fail.
- A row that names titles holds when `grep -c` of each title prints 1 in its file and `npx vitest run <file>` exits 0. Every new title prints 0 today.
- Each task writes its own docs, its entry in `CHANGELOG.md` with a `Consumers must:` line, and its entry in `MIGRATION-NOTES.md`, both under `## Unreleased`. It also does its part of `cairn-build`'s close checklist.
- No task writes `BACKLOG.md`, `docs/STATUS.md`, or `guidance-hashes.json`, or bumps a version. A gap left for later is a `File:` line in the body.
- Words a person reads go through `writing-voice`. Docs follow `cairn-writing-docs`. Never print a real `.dev.vars`.
- Run gates bare.

Rows that every table names by these words:

- **Gate**: `cairn-pass` "Gates", on the final commit, prints `gate exit: 0`.
- **Revert proof**: each title marked * fails with its subject reverted, one quoted run each.
- **Checks**: `npm run check:dead-code && npm run check:layers && npm run check:errors && npm run check:surface && npm run check:docs && npm run check:consumers-must` exits 0, as it does today.
- **Notes**: `git diff --name-only <base> HEAD -- CHANGELOG.md MIGRATION-NOTES.md | wc -l` prints 2.
- **Credential**: the body quotes the accept of `standards:web-auth-security-reviewer` and the live admin smoke's result.
- **Review**: the body's `task-score` reads `"verdict":"accept"` with `reviewedSha` equal to `git rev-parse HEAD`.
- **Body**: `gh pr view <n> --json body --jq .body | grep -cE '^#+ *(For Geoff|Before merge)'` prints 0.
- **CI**: `gh pr checks <n>` exits 0.

## Tasks

### Keep secrets out of `vite dev`

Name: fix-dev-secrets
Files: `src/lib/vite/dev-vars.ts`, `src/lib/vite/internal.ts`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 1. Folds #800, #801, and #772. The plugin adds `.dev.vars` and `.dev.vars.*` to Vite's own deny list and copies the file under SvelteKit's `outDir`.

```text
Load `cairn-pass`. Build task fix-dev-secrets of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A real `vite dev` over the showcase with a made-up secret refuses the file | `curl` of `/.dev.vars`, `/.dev.vars?raw`, `/.svelte-kit/cloudflare/.dev.vars`, `/.dev.vars.local`, `/%2edev.vars`, `/@fs/<root>/.dev.vars`, and `/.env`, quoted in the body | 200 with the secret for all but `/.env`, which is 403 | 403 for all seven, and `/` is 200 |
| 2 | The list keeps Vite's defaults, or the site's own | `vite-manifest-dev-server.test.ts`: "denies .dev.vars beside every default the installed Vite denies" *, "adds .dev.vars to a deny list the site set" * | 0 | Titles hold |
| 3 | The copy follows `outDir` | `vite-dev-vars.test.ts`: "copies under the outDir the installed SvelteKit resolves" *, "removes the stray copy when outDir is not .svelte-kit" *, "falls back to .svelte-kit when SvelteKit exposes no outDir" | 0 | Titles hold |
| 4 | A build gets neither list | `vite-manifest-dev-server.test.ts`: "returns no fs.allow and no fs.deny for a build" | 0 | Title holds |
| 5 | Named rows | Gate, Revert proof, Checks, Notes, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Close three gaps at sign-in and in the admin's headers

Name: fix-sign-in-edges
Files: `src/lib/sveltekit/auth-routes.ts`, `src/lib/sveltekit/guard.ts`, `src/lib/sveltekit/admin-response.ts`, `docs/architecture.md`, `examples/showcase/e2e/golden-path.spec.ts`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `auth-data`. Research 2. Folds #637, #753, and #695. No outside input gains trust: the limiter's answer is the site's own code.

```text
Load `cairn-pass`. Build task fix-sign-in-edges of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A redirect or error from the limiter's own call reaches the browser | `auth-request.test.ts`: "lets a redirect thrown by the limiter call reach the response" *, "lets an error thrown by the limiter call reach the response" * | 0 | Titles hold |
| 2 | The log never holds a preview token | `guard-tripwire-worker-env.test.ts`: "masks the token of a preview path in the refusal log" * | 0 | Title holds |
| 3 | Admin responses carry the directive | `grep -c "base-uri 'none'" src/lib/sveltekit/admin-response.ts`, and the exact policy in `admin-response.test.ts` * and `auth-guard.test.ts` * | 0 | 1 or more, and both files pass |
| 4 | A link in the editor's preview behaves as it does today under the new policy. The end-to-end backend sends no policy, so the test adds it to the admin page's response and asserts that it arrived | `golden-path.spec.ts`: "a link inside the preview frame opens nothing under the admin policy" | 0 | Prints 1 and passes in CI, as does "a link inside the preview frame never navigates the admin away from the edits" |
| 5 | The docs name it | `grep -c 'base-uri' docs/architecture.md`; `grep -c 'one CSP directive' src/lib/sveltekit/admin-response.ts` | 0; 1 | 1; 0 |
| 6 | Named rows | Gate, Revert proof, Checks, Notes, Credential, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Keep the live health check for owners

Name: fix-healthz
Files: `src/lib/sveltekit/health.ts`, `src/lib/sveltekit/guard.ts`, `src/lib/stock/health.ts`, `docs/admin/rotate-the-github-app-key.md`, `skills/cairn-building-admin-screens/references/admin-mount.md`, `docs/decisions/**`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `auth-data`, though the repo's path map leaves out `health.ts`. Research 3 and 9. Folds #735. Trusted: only a session or identity the guard proved, on the roster with the owner capability. Never the query string or another header. It adds no export and no second session reader. It launches after `live-docs-credentials` merges, by the rule under "Launch".

```text
Load `cairn-pass`. Build task fix-healthz of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The guard names the editor on a live health request, for both kinds of sign-in | `auth-guard.test.ts`: "names the signed-in editor on a live health request" *; `auth-guard-identity.test.ts`: "names the identity editor on a live health request" * | 0 | Titles hold |
| 2 | It never refuses there, and clears a value it didn't set | `auth-guard.test.ts`: "clears a planted editor and passes a live health request through" *, "passes a live health request through when the database read throws" * | 0 | Titles hold, with no admin header and no log line |
| 3 | Only an owner causes a mint | `health-live-check.test.ts`: "answers a visitor and an editor exactly as the plain call, with no fetch" *, "answers a visitor plainly inside the minute after an owner's check" * | 0 | Titles hold |
| 4 | Both answers carry `nosniff` | `stock-health.test.ts`: "sends nosniff on both answers" * | 0 | Title holds |
| 5 | One reader, no new export | `grep -rn 'resolveSession(' src/lib \| wc -l`; `git diff <base> HEAD -- scripts/checks/api-surface.md \| wc -l` | 2; 0 | 2; 0 |
| 6 | The docs say who gets it | `grep -c 'signed in as an owner' docs/admin/rotate-the-github-app-key.md skills/cairn-building-admin-screens/references/admin-mount.md` | 0 in each | 1 or more in each. The page also covers a site behind Cloudflare Access |
| 7 | The record exists | `grep -rl 'says who is signed in on the health check' docs/decisions \| wc -l` | 0 | 1 |
| 8 | Named rows | Gate, Revert proof, Checks, Notes, Credential, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Keep every field when a save is refused

Name: fix-refused-save
Files: `src/lib/sveltekit/content-routes-entry-write.ts`, `src/lib/sveltekit/content-routes-shared.ts`, `src/lib/admin/EditPage.svelte`, `src/lib/admin/edit-submit.svelte.ts`, `scripts/checks/api-surface.md`, `docs/editors/when-something-goes-wrong.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: none
Launch: Opus at medium

Minutes: 85, time clause 170. Risk class `ordinary`. Research 4. Folds #882. The posted fields go back only to the browser that sent them, and what is committed still passes today's validation.

```text
Load `cairn-pass`. Build task fix-refused-save of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | Every refusal of a save or publish returns the fields | `content-routes-save.test.ts`: "returns the submitted fields with every refusal" *; `content-routes-publish.test.ts`: "returns the submitted fields when a publish is refused" * | 0 | Titles hold. The first covers each `saveRefusal` call |
| 2 | Several tags survive, and a posted file can't break the answer | `content-routes-vocabulary.test.ts`: "echoes every checked tag" *; `content-routes-save.test.ts`: "echoes an empty string for a file posted as text" * | 0 | Titles hold |
| 3 | The page shows them, keeps a cleared field empty, and enables Save | `EditPage.test.ts`: "shows the fields a refused save returned" *, "keeps a field the author cleared empty after a refusal" *, "enables Save after a refusal that returned fields" * | 0 | Titles hold |
| 4 | A missing default branch is a refusal in the editor, for save and publish, and it is logged | `content-routes-save.test.ts`: "refuses with the author's work when the default branch has no head" *; `grep -c 'throw error(500' src/lib/sveltekit/content-routes-entry-write.ts` | 0; 1 | Title holds; 0 |
| 5 | One optional `@beta` member | `git diff <base> HEAD -- scripts/checks/api-surface.md \| grep -c '^+[^+]'` | 0 | 1 |
| 6 | The editors' page lists the message | `grep -c "Your changes weren't saved" docs/editors/when-something-goes-wrong.md` | 0 | 1 |
| 7 | Named rows | Gate, Revert proof, Checks, Notes, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 170 minutes.
```

### Stop a save that misses a required image or reference

Name: fix-required-fields
Files: `src/lib/admin/MediaHeroField.svelte`, `src/lib/admin/ReferenceField.svelte`, `src/lib/admin/FieldInput.svelte`, `src/lib/admin/EditNotices.svelte`, `src/lib/admin/edit-submit.svelte.ts`, `docs/editors/when-something-goes-wrong.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: fix-refused-save
Launch: Opus at medium

Minutes: 75, time clause 150. Risk class `ordinary`. Research 5. Folds #883. Each field marks its own button when it is required and empty, and the submit handler stops at the first one. The server's check stays, so nothing in the browser is trusted.

```text
Load `cairn-pass`. Build task fix-required-fields of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | The save stops, and focus goes to the button | `edit-page-save-guard.test.ts`: "stops a save with an empty required image and focuses its button" *, "stops a save with an empty required reference and focuses its button" * | 0 | Titles hold, with no request sent and Save still enabled |
| 2 | A closed row opens first | Same file: "opens the closed row that holds the empty required image" * | 0 | Title holds |
| 3 | The reason is read once | Same file: "describes the button by the reason and leaves the live region empty" * | 0 | Title holds |
| 4 | A refusal from the server reaches the same button | `edit-page-save-failure.test.ts`: "focuses the image button a refusal names" * | 0 | Title holds |
| 5 | A filled or optional field stops nothing | `edit-page-save-guard.test.ts`: "sends the save when each required image and reference is filled" | 0 | Title holds |
| 6 | Named rows, and the accept of `standards:daisyui-a11y-reviewer` quoted | Gate, Revert proof, Checks, Notes, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 150 minutes.
```

### Tidy the error page and the preview's language

Name: fix-error-and-preview
Files: `src/lib/admin/CairnAdminError.svelte`, `src/lib/admin/preview-doc.ts`, `src/lib/admin/edit-preview.svelte.ts`, `src/lib/admin/ComponentInsertDialog.svelte`, `skills/cairn-building-admin-screens/references/admin-mount.md`, `skills/cairn-extending-a-site/references/admin-access.md`, `CHANGELOG.md`, `MIGRATION-NOTES.md`, `src/tests/**`
Exempt: `src/tests/**`
Parent: fix-refused-save
Launch: Sonnet at medium

Minutes: 60, time clause 120. Risk class `ordinary`. Research 6 and 7. Folds #760 and #884. Its parent keeps the one useful message this would hide.

```text
Load `cairn-pass`. Build task fix-error-and-preview of docs/internal/plans/2026-12-29-beta-fixes-spec.md under its "Every task" rules. Each row holds on the final commit.
| # | Claim | Command | Today | Holds |
| --- | --- | --- | --- | --- |
| 1 | A 5xx shows the fixed line, and a 4xx keeps its message | `CairnAdminError.test.ts`: "shows the fixed line for a 5xx, never the thrown message" *, "shows the thrown message for any other 4xx" | 0 | Titles hold |
| 2 | The preview declares the page's language | `preview-doc.test.ts`: "declares the language it is given, escaped" *, "writes no lang attribute for an empty language" | 0 | Titles hold |
| 3 | Both callers pass it | `grep -rn 'document.documentElement.lang' src/lib/admin \| wc -l` | 0 | 2 |
| 4 | The skills agree | `grep -c 'any other status shows the thrown message' skills/cairn-building-admin-screens/references/admin-mount.md`; `grep -c '5xx' skills/cairn-extending-a-site/references/admin-access.md` | 1; 0 | 0; 1 or more |
| 5 | Named rows | Gate, Revert proof, Checks, Notes, Review, Body, CI | | Hold |
The goal is met when each item holds or is listed unmet with its reason in the pull request, and the pull request is marked ready or is a draft that says what remains, or stop after 120 minutes.
```

## Launch

On approval, the launching session adds this text to `~/.local/state/claude-chains/shared-capacity.md`, which each chain reads before it launches. The closeout removes it.

```text
## The beta-fixes chain (Geoff, 2026-12-29, this round only)

It builds `2026-12-29-beta-fixes-spec.md` beside "live" (`2026-12-25-setup-live-spec.md`) and "agent"
(`2026-12-28-setup-agent-spec.md`), all in cairn-cms `docs/internal/plans/`. Read each from `origin/main`.

Paused means either of these:
- `live-unhide` has a session, a pull request, or a merge, and live's `Status:` doesn't start with `done`.
- `publish-launcher` has merged, and agent's `Status:` doesn't start with `done`.

Launch a beta-fixes task only when all of these are true:
1. The chain isn't paused.
2. No other beta-fixes task has a session or an open pull request.
3. No live or agent task is ready. A task is ready when its spec is approved, it has no session and no pull
   request, and its `Parent:` and every `Hold:` task have merged. Count agent tasks only once live is `done`.
4. For `fix-healthz`, `live-docs-credentials` has merged.

Merge a beta-fixes pull request only when the chain isn't paused and no open live or agent pull request changes a
file that it changes (`gh pr diff <n> --name-only`). A task that is running when a pause starts finishes, and its
pull request waits.
```

When `main` moves under a pull request here, in `docs/**`, `skills/**`, or any other file, its task session merges `main` into the branch, keeps both sides' facts, reruns the gate, and gets a new review. An open setup pull request never waits or changes for this round. A setup session that has no pull request yet may have to merge `main` once, if a merge here changed a file it is editing. No task here touches `guidance-hashes.json`, which is written at release time.

The checks before the first tick:

1. The text above is in `shared-capacity.md`.
2. The newest completed run of each workflow on `main` passed.
3. The weekly usage reads under 85 percent.

Start prompt:

```text
Start the chain for docs/internal/plans/2026-12-29-beta-fixes-spec.md by building-from-specs "Chains": run the launch checks and the usage read, under 85 percent of the weekly usage, then arm `/loop 15m Run one chain tick for docs/internal/plans/2026-12-29-beta-fixes-spec.md, by building-from-specs "Chains".`
```

## Backlog and the closeout

- **Folded in:** #800, #801, #772, #637, #753, #695, #735, #882, #883, #760, and #884.
- **Folded in as already fixed:** #690, by commit `1d3fe4bae` on 2026-12-16.

These stay open, with reasons in research 11: #290, #857, #754, #755, #602, #603, #604, #691, #694, #647, #642, #761, #762, #785, and #892. A full backlog sweep is due (`check-backlog --due`), in a separate session.

The closeout files three new findings (research 11). An entry's icon field is never saved. The `survey` and `waymark` themes print a raw server error. A required empty group or list is refused only by the server.

The closeout writes `docs/STATUS.md` and `BACKLOG.md`, which no chain may touch while another runs. If a setup round is still open when the last task merges, the chain puts the closeout's steps and its `claude-chain-closeout` command in the sitting note and ends its loop. The session that closes the last setup round runs them.

## Calls Claude made

Product:

- An owner checks a rotated key in a signed-in browser. `curl` no longer runs the live check.
- A site's own message on a 5xx under `/admin` is hidden too. None of your four sites has one.
- The preview takes the admin page's language, because one `app.html` serves the site and its admin. A site that sets a language for each route would get the admin's.
- `/healthz` still shows everyone the key's fingerprint and whether it works. Neither is a secret, and the rotation page compares them.

Method:

- Vite's own deny list blocks the file. The design had a request filter, which would have to know every form of URL that Vite accepts.
- The refused save and the required fields are two tasks, because one would run past 90 minutes.
- There is no closing task. Each task writes its own changelog and docs, which works because this chain runs one task at a time.
- A pull request here also waits for any open setup pull request that shares a file, so a merge here never sends an open one back.
- An agent-round task counts as ready only once `setup-live` is done. Without that, this chain would never start.
- The initiative is `cairn-setup`, which carries the beta's rounds, though these fixes aren't setup.

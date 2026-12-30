# Research for round `beta-fixes`

This file holds the design detail and the evidence behind `2026-12-29-beta-fixes-spec.md`. It was measured on 2026-12-29 at `e6fc11c17`, the tip of `origin/main`, with SvelteKit 3.4.1, Vite 8.4.0, and adapter-cloudflare 10.0.1. A line number is a pointer to look near, not a fact to rely on.

Each mechanism carries one label. **Documented** means the tool's own docs describe it. **Assembled** means that documented parts are combined in a way nobody documents. **Proven** adds that a probe here ran it.

## 1. `vite dev` serves `.dev.vars`

### What happens today

Three dev servers ran over `examples/showcase` with a made-up value in `.dev.vars`: the stock plugin, a middleware, and Vite's deny list. The table shows the HTTP status and whether the value came back.

| Request | Stock | Middleware | Deny list |
| --- | --- | --- | --- |
| `/.dev.vars`, with and without `?raw`, `?url`, `?t=1`, `?import&raw`, `?url&inline`, `?import&url&inline`, `?raw??`, `?html-proxy&raw`, `?worker&url` | 200, leaked | 403 | 403 |
| `/.svelte-kit/cloudflare/.dev.vars`, with and without `?raw` | 200, leaked | 403 | 403 |
| `/.dev.vars.local`, with and without `?raw` | 200, leaked | 403 | 403 |
| `/@fs/<root>/.dev.vars`, with and without `?raw` | 200, leaked | 403 | 403 |
| `/%2edev.vars` and `/%2Edev%2Evars?raw` | 200, leaked | 403 | 403 |
| `/.DEV.VARS`, `//.dev.vars`, `/@id/...`, a double-encoded path, `..%2f`, `%3Fraw`, `%00` | 404 | 404 | 404 |
| `/.dev.vars/` | 500, no leak | 500, no leak | 500, no leak |
| `/.env`, `/.env?raw`, `/@fs/<root>/.env?raw` | 403 | 403 | 403 |
| `/` | 200 | 200 | 200 |

The reach is the developer's own machine, unless they run `vite dev --host`.

### The fix: Vite's own deny list (documented, proven)

`server.fs.deny` is a documented Vite option. Vite checks the resolved file path against it on every path that serves a file, without regard to case and including dot files. The second reader was right that a list returned by a plugin replaces Vite's defaults, so the plugin returns the defaults too, read from the site's own Vite:

1. In the `config` hook in `src/lib/vite/internal.ts`, under `command === 'serve'`, the plugin returns `server.fs.deny` beside the `allow` it returns today.
2. When `config.server?.fs?.deny` is already set, it returns only `['.dev.vars', '.dev.vars.*']`. Vite concatenates the arrays, and the site had already replaced the defaults.
3. Otherwise it returns `[...defaults, '.dev.vars', '.dev.vars.*']`, where `defaults` is `(await vite.resolveConfig({ configFile: false }, 'serve')).server.fs.deny`. The `vite` module comes from `importSiteVite` or `importConsumerVite`, which the file already has.

The probe took 8 to 23 milliseconds, and it left a `NODE_ENV` that was already set alone. With none set, it set `development`, which `vite dev` sets anyway. On Vite 8.4.0 the defaults are `.env`, `.env.*`, `*.{crt,pem,key,p12,pfx,cer,der}`, `.npmrc`, `.yarnrc.yml`, and `**/.git/**`. The final list held all six and the two new ones.

**Why not the middleware.** It works, and it runs ahead of Vite's file serving. But it parses URLs, so each new form of URL that Vite learns is one more to match. The deny list judges the file, after Vite has resolved the URL.

**Limits.** `server.fs.strict: false` turns off the whole list, `.env` included. The list doesn't cover the public directory, so a `.dev.vars` that someone puts in `static/` is served, as it is when deployed.

### `outDir` (assembled, proven)

`copyRootDevVars` writes to `.svelte-kit/cloudflare`, but the adapter reads `<outDir>/cloudflare`. With `outDir: '.kit-probe'`, today's site logs `Using secrets defined in process.env`, so its secrets never load, and a stray copy of the file sits under `.svelte-kit`.

In `configResolved(config)`, this expression gives the absolute path:

```ts
config.plugins.find((p) => p.name === 'vite-plugin-sveltekit-setup')?.api?.options?.outDir
```

SvelteKit's own `extract_svelte_config` reads the same value (`src/core/config/index.js:126-128`). SvelteKit doesn't document it for others, so the plugin falls back to `.svelte-kit` when the value is missing, and a test pins the lookup against the installed SvelteKit. With the fix, the log read `Using secrets defined in .kit-probe/cloudflare/.dev.vars`. When `outDir` isn't `.svelte-kit`, the plugin also removes the stray copy.

### Files

| Hit | Action |
| --- | --- |
| `src/lib/vite/dev-vars.ts` | `ADAPTER_DIR` and `copyRootDevVars` take the output folder |
| `src/lib/vite/internal.ts` (`config`, `configResolved`, the doc comment near :326) | Change all three |
| `src/tests/unit/vite-dev-vars.test.ts` | Its `ResolvedHook` passes only `root`, so give it `plugins` |
| `src/tests/unit/vite-manifest-dev-server.test.ts:485-497` | The home of the `allow` test, and of the new `deny` tests |
| `src/tests/unit/vite-dev-build-define.test.ts` | Dismissed: it covers the build define |
| `MIGRATION-NOTES.md:334` | Dismissed: it is the note of a past release |
| `skills/**/debug.md`, `skills/**/tidy-and-ai-posture.md`, `dev-gate.ts`, `generated.ts`, `src/lib/cli/site/update.ts` | Dismissed: each names the root file, which doesn't move |

No page under `docs/admin` names the copy or the leak.

## 2. Sign-in edges

### #637, the limiter's redirect

`resolveRateLimit` catches a throw and returns it as `{ outcome: 'failed', error }`. `signInRateLimited` in `auth-routes.ts` rethrows a redirect or an HTTP error that its own `try` catches, but it logs one that comes back in `result.error`. The fix is one line on the `failed` arm, before the log: `if (isRedirect(result.error) || isHttpError(result.error)) throw result.error;`. It has to sit where the outer `catch` rethrows it, which that `catch` already does. `section-action.ts:333` is the precedent. The function's doc comment names only the resolver, and `describeLimiterFailure`'s says that a `redirect()` logs as `non-error throw`. Both change.

### #753, the preview token in a log

`guard.ts` logs `path: pathname` when a deployed site carries the dev-backend flag. That check runs on every path, so a visit to `/preview/<token>` writes a working preview link to the log. The dev package masks it (`packages/cairn-cms-dev/src/handle.ts:172`):

```ts
const logged = path.startsWith('/preview/') ? '/preview/*' : path;
```

The guard's other five `path: pathname` logs run under `/admin` only, so they stay.

### #695, `base-uri 'none'` (proven in Chromium)

The admin's policy becomes `frame-ancestors 'none'; base-uri 'none'`. The editor's preview is a `srcdoc` frame, so it inherits the policy, and its document carries `<base target="_blank">`. The probe loaded such a frame in headless Chromium 159 with and without the directive:

| Document | Without `base-uri` | With `base-uri 'none'` |
| --- | --- | --- |
| `<base target="_blank">`, link clicked in the sandboxed frame | No popup, no request, frame stays on `about:srcdoc` | The same |
| No `<base>`, link clicked (the control) | The frame navigates | The same |
| An injected `<base href="http://evil.example/">` | A relative link points at `evil.example` | The `href` is ignored |

So `target` survives, and only `href` is governed. Firefox wasn't probed. `golden-path.spec.ts:135` already clicks a link in the editor's preview, but the end-to-end site runs the dev backend, which sends no policy at all (`grep -rniE 'security.?policy' packages` finds nothing). A test there would pass whatever the guard sends. So the new test adds the two-directive policy to the admin document through `page.route`, asserts the header on the response, and then clicks. The unit and integration tests hold the exact string the guard sends.

A site whose `app.html` carries `<base href>` loses it on admin pages. `MIGRATION-NOTES.md` says so.

| Hit for the policy | Action |
| --- | --- |
| `src/lib/sveltekit/admin-response.ts:39`, doc comment :18 | Change |
| `src/tests/unit/admin-response.test.ts:10`, `src/tests/integration/auth-guard.test.ts:291` | Both assert the exact string, so change both |
| `docs/architecture.md:52` | Names "a `frame-ancestors` policy", so add `base-uri` |
| `src/lib/cli/setup/github/server.ts:86`, `media-route.ts:35`, `sniff.ts:8`, `preview.ts:209`, `media-delivery.test.ts`, `skills/**/media.md:100` | Dismissed: other responses with their own policy |

## 3. The health check's live request

### What it exposes

`loadHealth` mints an installation token for anyone who sends `?live=1`, at most once a minute for each isolate. GitHub counts those requests against limits that publishing shares.

### The mechanism (assembled from code that exists)

No existing helper tells a route outside `/admin` who is signed in. Only the guard does that, inline, in two branches: `identity.resolve` then `findEditor`, or the cookie then `resolveSession`. `grep -rn 'resolveSession(' src/lib` finds one caller. The leanest way that adds no export and no second reader has three parts:

1. **Move the two branches into one function inside `createAuthGuard`.** It returns the editor or the reason there is none, and it neither logs nor answers. The admin path keeps its logs, pages, redirect, and order exactly.
2. **Call it for one more request.** On `pathname === '/healthz'` with `?live=1`, the guard sets `event.locals.cairnEditor` when the function returns an editor, and deletes it otherwise. A throw or a missing `AUTH_DB` means no editor. It never refuses, redirects, logs, or sets an admin header there. The check sits after the dev-flag refusal and before the `isAdminPath` return.
3. **Test the capability in `runHealthChecks`.** The mint needs `event.locals.cairnEditor?.capability === 'owner'` as well as today's conditions.

Anyone else gets the plain payload byte for byte, with no `githubAppToken` and no reason. That includes a caller inside the 60 seconds after an owner's check.

`createAuthGuard`'s call shape doesn't change, so its `// WATCH:` comment holds. Its doc comment says that a path outside `/admin` passes through untouched, and that sentence changes.

| Passed over | Why |
| --- | --- |
| A public helper that resolves the editor | New public surface |
| A read of the cookie in `health.ts` | A second session reader, and it would miss a site's own `identity` |
| A new page under `/admin` | A route that every site would have to mount |
| Resolving the editor on every path | A database read for each public request |

### Who is trusted

Only a session or an identity that the guard proved, matched to a roster row whose role has the owner capability. The query string and the request's other headers are never trusted. The session cookie is `SameSite=Lax`, so an image or a frame on another site carries none. Someone who lures an owner to the address causes one mint a minute, whose answer they can't read.

### Gaps

- **Cloudflare Access.** The skill `cloudflare-access.md` has Access cover `/admin` only. On such a site `/healthz` carries no assertion, so even an owner gets the plain answer. The rotation page then uses the check it already has: open the admin, and look for `github.unreachable` with `scope: 'shell'`.
- **A health route at another address** gets the plain answer, unless it sits under `/admin`. `cairn new` always writes `/healthz` (`src/lib/scaffold/shell.ts:307`).
- **`vite dev`** gets the plain answer, because the dev package passes `/healthz` through. It has no key to test there.

### Files

| Hit for `live=1` | Action |
| --- | --- |
| `docs/admin/rotate-the-github-app-key.md:75,115,119` | The first becomes a visit in the browser where an owner is signed in. The other two keep the address |
| `skills/cairn-building-admin-screens/references/admin-mount.md:195` | Says who gets it |
| `src/lib/sveltekit/health.ts:4,32,191` | The file header, the member's comment, and `loadHealth`'s |
| `src/tests/unit/health-live-check.test.ts:55,385` | Its events need an owner |
| `CHANGELOG.md:617,626`, `MIGRATION-NOTES.md:378`, the `gate-pages` fixture | Dismissed: past releases |

`x-content-type-options: nosniff` goes in the header constant of `src/lib/stock/health.ts`, which both answers use. The guard has no part in it, by the ruling `admin-headers-scope`.

## 4. A refused save keeps every field

### Without JavaScript

`saveToBranch` in `content-routes-entry-write.ts` answers each refusal through `saveRefusal(message, body, field?)`. The page reloads with `form.body` but with `data.frontmatter` from the last commit.

**On the server.** Decode the submitted fields before the first refusal, which is the 503 in the prior-read `catch`, and pass them to every `saveRefusal`, `publishAction`'s two included. `ContentFormFailure` gains `frontmatter?: Record<string, unknown>`. Two traps:

- The final decode closes the tag field over a list that depends on the entry's prior version, which isn't read yet. The early decode closes the field over an empty list, `closeTaxonomyField(concept.fields, [])`, whenever the site has a vocabulary and `resolveTaxonomyField` finds the field. Otherwise only the first checked tag survives. The later decode stays the one that is enforced and committed.
- A crafted multipart post can send a file under a text field's name. The echo turns a value that isn't a string into an empty string, because a `File` can't be serialized.

**On the page.** `EditPage.svelte` holds one record, seeded once: `untrack(() => form?.frontmatter ?? data.frontmatter)`. The echo replaces the stored record whole. It is never spread over it, because a cleared field is absent from the echo and would come back. The title input, its length counter, and `EditDetails` read that record. The status chip in `EditDesk.svelte:84,139,149` and the preview's `edit-preview.svelte.ts:105` keep the stored one, because they describe what is saved.

**Counting as edited.** `fieldsDirty` in `edit-submit.svelte.ts` starts true when the first `form` carries the echo. Then `saveBlocked` is false and Save renders enabled. With JavaScript, a refusal arrives after the page is set up, so the seed doesn't run again and the fields on screen stay.

### The thrown 500

`if (mainHead === null) throw error(500, "Your changes weren't saved. ...")` sits just before `createBranch`, in the core that save and publish share. Nothing is committed by then on either path. With JavaScript, the editor shows its general notice, `That did not go through...`, and the worded message is lost. Without it, the page is replaced by the error page and the text is lost.

It becomes `fail(503, saveRefusal(...))` with the same words, as the unreadable-entry refusal beside it does. The throw logs nothing today, so the refusal also logs the existing `commit.failed` event at `error`, through `logCommitFailed`, with an `Error` that says the default branch has no head. No other refusal changes status. A GitHub failure in the commit itself still throws: it has no words of its own.

### Files

`grep -rln 'form?\.body' src/lib` finds `EditPage.svelte` and `edit-submit.svelte.ts`, and both change. `edit-notices.svelte.ts` reads only the error text and the link lists. The surface baseline is `scripts/checks/api-surface.md:404`. `src/tests/unit/content-form-failure-flattened.test.ts` pins the flat type, and an optional member leaves it passing.

`docs/editors/when-something-goes-wrong.md` "A save or publish is refused" lists the messages. It gains a row for this one.

## 5. A required image or reference

The browser can't validate a hidden input, so a required image or reference is refused only by the server, after a round trip, and focus lands on the banner. The reason names the field but nothing takes the author there.

### The mechanism (assembled, its riskiest step proven)

1. `MediaHeroField` and `ReferenceField` set `data-cairn-required` on their own button when the field is required and empty. Its value is the server's own sentence from `fieldset.ts`, `<Label> is required`. For the image that is the dropzone button, and for the reference the button that opens the picker. `FieldInput.svelte:389` passes `MediaHeroField` only a name and a label, so it also passes `required`.
2. `onEditSubmit` looks for the first such button inside the form, in document order, before it sets a flag or commits the dictionary. When there is one, it cancels the request.
3. It dispatches `new Event('invalid')` on the button. The collapsed row of a repeatable field listens with `oninvalidcapture` and opens itself. A probe in Chromium put a required image in a closed row: the button had no box and couldn't take focus, and after the event the row read `aria-expanded="true"` and the button had focus.
4. It shows the sentence in the error banner, `#cairn-edit-error`, opens the Details panel, points the button's `aria-describedby` at the banner, and focuses the button.

`pointAtRefusedField` gains the same last step for a refusal from the server that names one of these fields. `aria-invalid` isn't set, because ARIA doesn't support it on a button.

**Reading the reason once.** The banner's text also feeds an assertive live region. The refusal from this check must not go through that region as well as through `aria-describedby`. The test asserts that the region stays empty.

The browser's own validation runs first, so an empty title is still caught before this check.

**Why not `registerHeroField`.** It exists so that a missing-alt notice can focus an image's alt box. It holds images only, by name, in the order they mount. A marked button serves both fields and gives document order for free.

### Files

`grep -rn '<ReferenceField\|<MediaHeroField' src/lib` finds `FieldInput.svelte` alone, at :389, :403, and :405. The rest are the two fields, `edit-submit.svelte.ts`, and `EditNotices.svelte`, which draws the banner. `src/lib/reproductions/stories/media.ts:145` mounts the image field with a name and a label, and an optional `required` leaves it as it is.

## 6. The admin's error page

`CairnAdminError.svelte` shows `page.error?.message` for every status but 403 and 404. It gains one arm: a status of 500 or more shows `Try again, or go back to the dashboard.`, the fallback it already has. A 4xx keeps its message. The theme `pennant` already draws this line.

Every 5xx the engine can throw under `/admin`:

| Source | Message | Loss |
| --- | --- | --- |
| `content-routes-entry-write.ts:329` | `Your changes weren't saved. ...` | None, once `fix-refused-save` returns it |
| `preview.ts:380` | `This preview can't be opened right now. ...` | None: `/preview` isn't under `/admin` |
| `CairnError` and any other throw | SvelteKit shows `Internal Error` | None |
| `createAdminAction`'s `CairnError` | A developer's mistake, seen in the terminal | None |

**What a site can lose.** A site's own admin screen that throws `error(503, 'text')`, or a `handleError` that returns a message, has it hidden too. The four live sites and the showcase have neither. The skills say to return a `fail` for text that a person must read.

| Hit for the component | Action |
| --- | --- |
| `src/lib/admin/CairnAdminError.svelte` and its doc comment | Change |
| `src/tests/component/CairnAdminError.test.ts:43` | Asserts a thrown 500's text, so split it into a 4xx and a 5xx |
| `skills/cairn-building-admin-screens/references/admin-mount.md:74` | "any other status shows the thrown message" is no longer true |
| `skills/cairn-extending-a-site/references/admin-access.md:112`, "Refusal channels" | Add the line on `fail` |
| `shell.ts:336`, `scaffold-site-files.test.ts`, the shells fixture, `admin-barrel.test.ts`, `index.ts`, `api-surface.md:98`, the showcase's `+error.svelte` | Dismissed: they mount or export it |

## 7. The preview's language

`buildPreviewDoc` writes `<html data-cairn-preview>` with no `lang`, so a screen reader reads the preview in its own default voice. It gains a third argument, the language, escaped with the `escapeHtml` it already imports. An empty value writes no attribute. The two callers, `edit-preview.svelte.ts:59` and `ComponentInsertDialog.svelte:147`, pass `document.documentElement.lang`. Neither is reached on the server: `EditPage.svelte` draws the frame only in preview mode, which starts off, and the dialog builds its document in a timer.

The admin page's language is the site's language. One `app.html` serves both, and the showcase, the scaffold, and all four live sites write `<html lang="en">` there. A site that sets the language for each route would get the admin's.

`src/tests/unit/preview-doc.test.ts` makes 11 calls with two arguments. They stay valid when the third is optional.

## 8. Rulings read

`sign-in-rate-limit`, `admin-headers-scope`, `refusal-channels-per-call-site`, `convention-failure-suffix`, `dev-flag-strict-read`, `identity-seam-access-verifier`, `breaks-until-beta`, `surface-leak-rule`, and `mediaherofield-export`. None blocks a task. `admin-headers-scope` keeps the guard's headers off public routes, which section 3 respects.

## 9. The record

One choice passes the screen: it is the first time the guard reads a sign-in outside `/admin`. The deny list, the marked buttons, the error page, and the new optional member each cost little to undo, and none sets a pattern. `fix-healthz` writes the record in `docs/decisions/` under the next free number. The agent round adds two of its own, so read the number on the base.

```markdown
# The guard says who is signed in on the health check, and refuses nothing there

## Status

Accepted.

## Context

`/healthz?live=1` asks GitHub for a token, which spends limits that publishing shares. Only an owner should be
able to ask. The route sits outside `/admin`, where the guard doesn't run, and only the guard knows how a site
signs people in.

## Decision

Options: (1) a public helper that names the signed-in editor, the plainest for a route to use, which adds public
surface; (2) a second reader of the session inside the health check, which misses a site's own identity; (3) the
guard resolves the editor on this one request too, through the function its admin paths use. We pick 3. It sets or
clears `event.locals.cairnEditor` and does nothing else, so a visitor sees no difference.

## Consequences

The guard now reads a sign-in on one path outside `/admin`. A health route at another address gets
no live check. A second route that needs this is the moment to weigh option 1. To undo, delete the branch and the
capability test.
```

## 10. The launch rule

**The ruling it reopens.** `theme-garden/specs/2026-11-17-route-rounds.md:62` in the initiatives repo reads "Ruled: rounds run one at a time. No second track runs." Its reason was that two rounds can't share one main checkout. `shared-capacity.md` has since given two chains a way to share one, and Geoff's yes on 2026-12-29 covers this round only.

**Ready can't mean only "no session and no pull request".** The agent spec is approved, and four of its tasks have `Parent: none`, but its chain starts only when `setup-live` closes. Read literally, those four would be ready all through `setup-live`, and this chain would never launch. So an agent task counts only after `setup-live` reads `Status: done`.

**`live-close` stops being ready the moment it launches.** It writes `CHANGELOG.md` and `docs/**`, so the first pause runs from the launch of `live-unhide`, its parent, until the spec is done.

**A merge here can cost the setup rounds time.** `claude-show-merge` sends a pull request back when `main` changed a file it also changes, and the third time it waits for Geoff. So a pull request of this round merges only when no open pull request of the other two changes a file it changes. This round then takes the send-backs. One case is left: a setup session that has no pull request yet may have to merge `main` once.

**Where the files meet.** Every task here writes `CHANGELOG.md` and `MIGRATION-NOTES.md`, which `live-close` and the agent round's `close` write. The rotation page and `admin-mount.md` fall under the agent round's `docs/admin/**` and `skills/**`, and `docs/architecture.md` under `docs-banners`. `guidance-hashes.json` is built from release tags at release time by `scripts/build/build-guidance-hashes.mjs`, so no task here writes it.

**The closeout.** `claude-chain-closeout` writes the spec's status and `docs/STATUS.md`, and the steps after it write `BACKLOG.md`. `shared-capacity.md` bars both files while another chain runs, and `chains.md` "Closeout" step 4 puts such steps in the sitting note.

**The guard on commands.** The log of denied commands for December has 49 distinct entries, and none is a command that a task here runs.

## 11. The backlog sweep

The sweep read each item on a file that this round changes.

| Item | Verdict |
| --- | --- |
| #800, #801, #772 | Fold into `fix-dev-secrets`. #772 is one test on the same hook |
| #637, #753, #695 | Fold into `fix-sign-in-edges` |
| #735 | Fold into `fix-healthz`. The fingerprint and the key's state stay public by choice, because the rotation page compares them and neither is a secret |
| #882 | Fold into `fix-refused-save` |
| #883 | Fold into `fix-required-fields` |
| #760, #884 | Fold into `fix-error-and-preview` |
| #690 | Done already, by `1d3fe4bae` on 2026-12-16 |
| #290 | Keep. Nobody has shown that its five alerts are silent, and a role could make them read twice. It goes with the screen reader walk |
| #857 | Keep, for the release round |
| #754, #755, #602, #603, #604, #691, #694 | Keep. Not approved, and in other files |
| #647 | Keep. One helper for the rethrow touches two more files |
| #642, #761, #762, #785, #892 | Keep. Each is its own ask on a file this round touches |
| #599, #630, #658, #806, #807, #168, #891, #895 | Keep, for their own trigger |
| #805 | Keep here: `setup-agent` has it |

`check-backlog --due` lists 10 unplaced items that are 44 to 46 days old, so a full sweep is due.

### New findings

- **An entry's icon field is never saved.** `FieldInput.svelte:410` draws `IconPicker` with no named control. A probe rendered one with a stored value inside a form: it had 2 controls, and its `FormData` was empty. So a save drops the icon, and a required one can never be saved. It needs a site that ships an icon set and declares an `icon` field on an entry. None of the four live sites does: they use it in components only, which another form handles.
- **Two themes print a raw 5xx message.** `Error.svelte` in `survey` (:62) and `waymark` (:47) show `page.error.message`. A change under `src/lib/themes/**` publishes on merge, so it isn't part of this round.
- **A required empty group or list** is also refused only by the server.

## 12. Minutes

`task-report` over 265 pull requests gives a median of 75 planned and 60 actual minutes, and an actual time of 1.6 times the plan at the 90th percentile. Like tasks, as planned and actual:

| Like task | Planned | Actual | Used for |
| --- | --- | --- | --- |
| #447, the `.dev.vars` copy | 60 | 110 | `fix-dev-secrets` |
| #340, the sign-in token and dev handle | 90 | 60 | `fix-sign-in-edges` |
| #302, refusal pages and the limiter's redirect | 85 | 114 | `fix-sign-in-edges`, `fix-healthz` |
| #303, refusals of a bad auth setting | 85 | 150 | `fix-healthz` |
| #348, a form that names refused fields | 85 | 34 | `fix-refused-save`, `fix-required-fields` |
| #338 | 70 | 61 | `fix-error-and-preview` |

The settled design had one task for #882 and #883. Together they change nine source files over two mechanisms with little in common, which is more than 90 minutes, so they are two tasks.

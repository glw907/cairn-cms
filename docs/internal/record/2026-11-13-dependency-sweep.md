# Dependency sweep, 2026-11-13 (setup-tooling pass 3 candidate)

The sweep before the pass 3 candidate, the first since the 0.99.0-rc.4 cut (`2026-11-07-dependency-sweep.md`). Every minor and patch at every manifest is taken, and every major is held. The tailwindcss pin (#324) is lifted, because daisyUI 5.8.0 rewrote the `.join` rule that broke 4.3.4 and later.

The survey read GitHub releases, changelogs, the daisyUI changelog page, and npm tarballs for exactly each bumped range. `@cloudflare/workers-types` publishes no notes, and its row says so.

## Before and after (direct dependencies)

| Package | Before | After | Manifest |
|---|---|---|---|
| @cloudflare/vitest-plugin | 1.6.0 | 1.8.2 | root |
| @cloudflare/workers-types | 5.20261107.1 | 5.20261114.1 | root, showcase, waymark |
| @codemirror/lint | 6.9.7 | 6.9.8 | root (runtime) |
| @lucide/svelte | 1.70.0 | 1.72.0 | root (runtime) |
| @sveltejs/kit | 3.1.1 | 3.2.0 | root, showcase, waymark |
| daisyui | 5.7.50 | 5.8.0 | root, showcase, waymark |
| eslint | 10.14.0 | 10.15.0 | root |
| eslint-plugin-jsdoc | 65.4.5 | 65.4.6 | root |
| playwright, @playwright/test | 1.65.0 | 1.65.1 | root, showcase |
| postcss | 8.5.32 | 8.5.33 | root |
| prettier | 3.9.10 | 3.10.1 | showcase, waymark |
| tailwindcss, @tailwindcss/* | 4.3.3 (pinned) | 4.3.5 (pinned) | root, showcase, waymark |
| typescript-eslint | 8.72.1 | 8.72.2 | root |
| vite | 8.3.6 | 8.3.8 | root, showcase, waymark |
| wrangler | 4.158.0 | 4.162.0 | root, showcase, waymark |
| charm.land/lipgloss/v2 (Go) | v2.0.6 | v2.1.0 | `tool/` |
| golang.org/x/crypto, x/sys, x/term (Go) | v0.58.0, v0.49.0, v0.47.0 | v0.59.0, v0.50.0, v0.48.0 | `tool/` |
| `go` directive | 1.26.0 | 1.26.7 | `tool/` |
| spf13/pflag (Go) | v1.0.10 | v1.0.10 (held, #358) | `tool/` |

`packages/create-cairn-site` had nothing outdated, and `tool/tools/go.mod` had nothing outdated. `templates/waymark` has no lockfile, and its ranges mirror the showcase. `go mod tidy` raised the `go` directive to 1.26.7 because a bumped module requires it, so `tool/README.md` now names that floor. CI's `1.26.x` and `go-version-file` setups already satisfy it.

Against the pre-sweep lockfiles, the root changes 81 resolved versions, adds 17 entries, and drops 15; the showcase changes 83, adds 12, and drops 25. svelte didn't move. The render pipeline moved by patches only (`hast-util-to-mdast` 10.1.3, `mdast-util-to-hast` 13.2.2, `parse5` 8.1.1), and `rehype`, `unified`, and `micromark` didn't move. Elsewhere, rolldown went to 1.2.19, lightningcss deduped to 1.33.0, miniflare and workerd went to 20261113, and minimatch 11.0.8 now sits beside 10.2.6. The wasm-runtime packages (`@emnapi` 2.0.0-beta.2, `@napi-rs/wasm-runtime`, `@tybys/wasm-util`) came in through `@tailwindcss/oxide` 4.3.5. Indirect Go modules moved too: catppuccin v0.3.0, charmtone v0.1.1, `charmbracelet/x/exp/strings` v0.1.0 (from a pseudo-version), go-humanize v1.1.0, mango v0.2.0, mango-cobra v1.3.0, mango-pflag v0.2.0, x/sync v0.25.0, and x/text v0.44.0.

## Survey by package

| Package | Features to leverage | Practices to change | Gate risks |
|---|---|---|---|
| daisyui 5.7.50 to 5.8.0 | No new components. `--join-r` sets a join's radius from the main element (#4786), which `EditorToolbar.svelte:278` hand-rolls. The alert layout with no icon is fixed (#4785), which `ConceptList.svelte:382` overrides by hand. | `.join` children now sit under `:where(:scope>…)`. Forced-colors fixes land across btn, menu, tab, modal, and tooltip. A checked toggle's knob is `currentColor` even when disabled. | `npm run package`, the `.join-item` seam rule at `cairn-admin.css:669-678`, and the width-matrix baselines. |
| tailwindcss family 4.3.3 to 4.3.5 | None. | 4.3.4 changed how `@scope` is emitted (#20369). | `npm run package` and the showcase build, the #324 hold. |
| @cloudflare/vitest-plugin 1.6.0 to 1.8.2 | 1.6.1 fixes `vi.mock()` factories under Vitest 5.1 ("asyncLocalStorage.disable() is not implemented"), the bug behind the test-local no-op in `content-routes-tidy.test.ts`. | 1.7.0 and 1.8.0 run Containers for Durable Objects, which the repo doesn't use. | The `content-routes-tidy` truncation test with the no-op deleted. |
| @sveltejs/kit 3.1.1 to 3.2.0 | None the repo hand-rolls. | Peers unchanged (`typescript ^6`, `devalue ^5.9.4`). | Showcase e2e. |
| wrangler 4.158.0 to 4.162.0 | None. | Artifacts and Workflow defaults changed; no config here uses either. Miniflare needs Node 22.12 or later, below the repo's 24. | `wrangler deploy --dry-run` in the showcase. |
| vite 8.3.6 to 8.3.8 | None. | Rolldown 1.2.18. | Showcase build, and the dist `.svelte` TypeScript gotcha. |
| @lucide/svelte 1.70.0 to 1.72.0 | None. | 1.71.0 renamed the `circle-arrow-*` and `square-arrow-*` icons, which the repo doesn't import. | The 74 imported icons' path data is identical across the range. |
| eslint 10.15.0, typescript-eslint 8.72.2, eslint-plugin-jsdoc 65.4.6 | None. | Rule fixes (`no-shadow`, `no-invalid-this`, `no-deprecated`, `prefer-nullish-coalescing`). typescript-eslint still peers `typescript <6.1.0`. | Lint. |
| playwright 1.65.1, postcss 8.5.33, prettier 3.10.1, @codemirror/lint 6.9.8 | None. | Bug fixes only. Chromium goes to 159.0.8154.6. | Local `npx playwright install chromium`; CI baselines judge a pixel move. |
| @cloudflare/workers-types | Notes not readable. | None known. | `svelte-check`. |
| lipgloss v2.0.6 to v2.1.0 | `table.FitContent()`, for `internal/render/body_many.go:12`. | Dark detection uses CIELAB lightness, `RGBColor` is 16-bit, and `compat` honors `NO_COLOR`. | The render goldens and the newview screen tests. |
| x/crypto, x/sys, x/term, catppuccin, mango family | None. | mango-pflag v0.2.0 bumps pflag only to v1.0.10, so #358 is unaffected. | The Go gate. |

## Refactor decisions

| Capability | Code | Ruling |
|---|---|---|
| vitest-plugin 1.6.1's `vi.mock()` fix | The `AsyncLocalStorage.prototype.disable` no-op in `src/tests/integration/content-routes-tidy.test.ts` | Taken now. The no-op and its imports are gone, and 27 of 27 tests pass, the truncation test among them. |
| daisyUI 5.8.0's `.join` rewrite | The tailwindcss 4.3.3 pin (#324) | Taken now. The pin moves to 4.3.5 in the root, the showcase, and the template, and #324 is done. |
| daisyUI `--join-r` | `EditorToolbar.svelte:278` squares corners by hand | Not changed. The toolbar works and a swap could move its radii; the next admin pass that touches the toolbar weighs it. |
| daisyUI icon-less alert fix (#4785) | `ConceptList.svelte:382` overrides the narrow layout by hand | Not changed. The override still renders correctly, and a removal is a visible change for an admin pass to judge at 320 and 390. |
| lipgloss `table.FitContent()` | `tool/internal/render/body_many.go:12` | Not changed. The table renders correctly today, and no golden asks for it. |
| daisyUI disabled checked toggle | `src/tests/component/cairn-idiom-controls.test.ts` asserts stock | The test now expects the stock `currentColor` knob. cairn matches stock and adds no override. |

## Verification

- `npm run package` exits 0 with daisyUI 5.8.0 and tailwindcss 4.3.5 (admin stylesheet 622219 bytes), and the showcase `npm run build` exits 0.
- daisyUI 5.8.0 still sets only the leading-edge margin on `.join-item`, so the seam rule at `cairn-admin.css:669-678` still holds and is emitted.
- `reproductions-icon-drift.test.ts` passes, 2 of 2.
- `make -C tool check` exits 0. The render goldens and the newview screen tests pass with lipgloss 2.1.0, so nothing shifted. `GOTOOLCHAIN=go1.27.4 make -C tool vulncheck` finds no vulnerabilities.
- `npm run lane:fast -- --range c950a3f6e..HEAD` exits 0 (5719 unit and 1906 component tests). Its first run failed only the disabled-switch test above. `npm run check:close` exits 0.
- No visual baseline is declared as an intended move. The disabled checked switch is the one known visible change, so a CI baseline that moves anywhere else is a stop.

## Held majors

| Package | Current | Latest | Unblock trigger |
|---|---|---|---|
| typescript | 6.0.3 | 7.0.2 | `tsgo.yml` green, `@sveltejs/kit` admits `^7` (3.2.0 peers `^6`), and typescript-eslint admits `^7` (8.72.2 peers `<6.1.0`). Unchanged. |
| @types/node | 24.19.2 | 26.6.6 | Workers Builds makes Node 26 its default; then the Node floor, the CI pins, and the template's `check.yml` move with it (#333, Geoff's hold). |
| devalue | 5.9.4 | 6.0.3 | `@sveltejs/kit` (3.2.0 needs `^5.9.4`) and `svelte` (5.57.3 needs `^5.9.2`) admit `^6`. Unchanged. |
| @anthropic-ai/sdk | 0.132.1 | 1.8.0 | The 1.x notes confirm the fields at the `content-routes-context.ts` `messages.create` call, the peer widens to `<2`, and a test passes on 1.x. The 1.7.0 and 1.8.0 notes add Claude Tag and Admin API fields only. |
| spf13/pflag (Go) | v1.0.10 | v1.1.0 | `TestGeneratedPageCarriesEachFlagsOwnType` passes on v1.1.0, or the man-page form is ruled (#358). |

## Audit

`npm audit --omit=dev` reports 0 vulnerabilities at the root. The dev-only moderate findings (deepmerge through `@sveltejs/vite-plugin-svelte`, minimatch through `@eslint/config-array` and `typescript-estree`) need `--force` downgrades, so they wait as majors. The showcase reports 4 low findings.

## Tooling friction

- `npm update --save --ignore-scripts` again rewrote `packages/cairn-cms-dev` peers, restored by checkout (#327). It also reformatted the `test:emit` script line, reverted by hand.
- `npm update --save` moved root `wrangler` in the lockfile but not in `package.json`; the range was set to `^4.162.0` by hand.
- `make -C tool tidy-check` fails before the commit because it diffs `go.mod` and `go.sum` against git; it passes once they're committed.
- playwright 1.65.1 wants a new browser build, so a local checkout runs `npx playwright install chromium` after the bump.

## Sweep of 2026-11-29

This sweep is the `deps-sweep` task of the cleanup audit spec (`docs/internal/plans/2026-11-29-cleanup-audit-spec.md`). It takes every minor and patch at the root, `packages/cairn-cms-dev`, and the showcase, and holds every major. Three packages are held below their newest patch or minor, each at an exact pin with its cause traced. Before the sweep, `npm outdated` showed 26 rows behind their range at the root and 12 in the showcase. After it, both show 0.

The survey read the GitHub releases, the changelogs, and the npm tarballs for exactly each bumped range. `@cloudflare/workers-types` and `@types/node` publish no notes. The workers-types row rests on the bisect under "Held packages".

### Before and after

| Package | Before | After | Manifest |
|---|---|---|---|
| @axe-core/playwright | 4.14.0 | 4.14.1 | showcase |
| @cloudflare/vitest-plugin | 1.8.2 | 1.10.1 | root |
| @cloudflare/workers-types | 5.20261114.1 | 5.20261123.1 (pinned) | root, showcase, waymark |
| @codemirror/commands, lang-markdown, view | 6.11.1, 6.5.2, 6.43.15 | 6.11.2, 6.5.3, 6.44.2 | root (runtime) |
| @lezer/common | 1.5.5 | 1.5.7 | root (runtime) |
| @lucide/svelte | 1.72.0 | 1.84.0 | root (runtime) |
| @sveltejs/adapter-cloudflare | 8.0.2 | 8.0.4 | showcase, waymark |
| @sveltejs/kit | 3.2.0 | 3.4.1 | root, showcase, waymark |
| @sveltejs/package | 3.0.2 | 3.0.3 | root |
| @sveltejs/vite-plugin-svelte | 7.3.1 | 7.3.2 | root, showcase, waymark |
| @types/node | 24.19.2 | 24.19.4 | root, showcase, waymark |
| vitest, @vitest/browser, @vitest/browser-playwright | 5.1.0 | 5.1.2 | root, showcase |
| daisyui | 5.8.0 | 5.8.3 | root, showcase, waymark |
| eslint | 10.15.0 | 10.16.0 | root |
| eslint-plugin-jsdoc | 65.4.6 | 65.6.1 | root |
| mdast-util-directive | 3.2.0 | 3.2.1 | root (runtime) |
| postcss | 8.5.33 | 8.5.34 | root |
| prettier-plugin-svelte | 4.1.1 | 4.1.1 (pinned) | showcase, waymark |
| sharp | 0.35.5 | 0.35.6 | root |
| svelte | 5.57.3 | 5.59.2 | root, showcase, waymark |
| svelte-eslint-parser | 1.10.1 | 1.13.0 | root |
| vite | 8.3.8 | 8.4.0 | root, showcase, waymark |
| wrangler | 4.162.0 | 4.168.0 (pinned) | root, showcase, waymark |

`packages/cairn-cms-dev` had nothing outdated. `templates/waymark` has no lockfile, and `npm run emit:template` re-emitted its ranges from the showcase. The showcase `worker-configuration.d.ts` changed only its hash line.

Against the pre-sweep lockfiles, the root changes 121 resolved versions, adds 37 entries, and drops 1 (`blake3-wasm`). The showcase changes 57, adds 43, and drops 1. rolldown moved to 1.3.4, and workerd and miniflare to 20261123; the root also carries 20261127 copies for `@cloudflare/vitest-plugin`. svelte 5.59.2 brings `devalue` 6.0.4 as a nested copy, while kit and the repo stay on 5.9.4. wrangler 4.168.0 now pulls the `cloudflare` 5.2.0 SDK with its `node-fetch` tree and a nested `@types/node` 18. The showcase gains `@cloudflare/vite-plugin` 1.70.2 through adapter 8.0.4. The render pipeline moved by patches only (`hast-util-to-mdast` 10.1.4, `mdast-util-to-markdown` 2.2.5, `hast-util-raw` 9.2.1).

### Survey by package

| Package | Features to leverage | Practices to change | Gate risks |
|---|---|---|---|
| @cloudflare/vitest-plugin 1.10.1 | None (RealtimeKit bindings only). | 1.9.0 drops its own `wrangler` dependency; the root keeps one. | 1.9.1 `readD1Migrations()` throws on a missing directory (`vitest.config.ts:13`). The integration project. |
| @cloudflare/workers-types 5.20261123.1 | None. | 5.20261124.1 makes `EmailMessage.raw` required (see "Held packages"). | The generated-env type test in `npm run check`. |
| @codemirror/lang-markdown 6.5.3 | None. `pasteURLAsLink` does not replace the paste handler at `MarkdownEditor.svelte:862-883`, which ingests images and converts HTML. | `pasteURLAsLink` can wrap selected markup in link text. | The paste tests in `MarkdownEditor.test.ts`. |
| @codemirror/view 6.44.2 | `coveredMargins` (no call site). | `scrollMargins` deprecated (not used). | `scrollIntoView` at `MarkdownEditor.svelte:1135,1155`, typewriter scroll at `editor-modes.ts:98`. |
| @lezer/common, @codemirror/commands, @sveltejs/package, vite-plugin-svelte, postcss, sharp, mdast-util-directive | None. | None the repo meets. | None beyond the suites. |
| @lucide/svelte 1.84.0 | None. | Class merging dedupes tokens. | All 74 imported icons have identical path data in 1.72.0 and 1.84.0. |
| @sveltejs/kit 3.4.1 | None needed. | `adapter.emulate` deprecated (not used). | The origin check now covers `text/ping`, and `Vary: Accept` is always set. The text/plain uploads in `MediaReplaceDialog.svelte:247`, `MediaAltFillDialog.svelte:113`, and `client-ingest.ts:237`, and the showcase upload specs. |
| svelte 5.59.2 | Custom renderer API (no call site). | Its `devalue` range moved to `^6.0.4`. | Component tests. |
| @sveltejs/adapter-cloudflare 8.0.4 | `.wasm` imports (spellcheck loads its wasm by URL). | Applies the vite-plugin env config. | Showcase build and the `e2e.yml` `wrangler deploy --dry-run`. |
| vitest family 5.1.2 | None. | `vitest related` refuses `--changed` (the gate does not pass it). | Retry state reset (component `retry: 2`), global-setup error reporting. |
| daisyui 5.8.3 | None new. The two 5.8.0 items carry over. | None. | Fixes touch components the admin doesn't use. |
| eslint 10.16.0, eslint-plugin-jsdoc 65.6.1, svelte-eslint-parser 1.13.0 | jsdoc `publicOnly` on `require-description` (no call site; `check:comments` owns the check). | jsdoc reporting widens on `require-throws` and `require-returns*`. The parser stops reading `<script module>` exports as props. | `npm run check:comments` and lint over the 10 module scripts. |
| vite 8.4.0 | `server.fs.strict: 'extended'` (not set). | Empty CSS files are no longer emitted. | Showcase build output, `vitest.config.ts:192-194`. |
| wrangler 4.168.0 | `d1 migrations apply --force` (4.165.0), for `scripts/build/setup-overlay/.github/workflows/deploy.yml:29`. | A non-UTF-8 `.dev.vars` stops `wrangler dev`. | 4.163.0 refuses `wrangler deploy` over a `.cloudflare/output/v<N>/`; the `e2e.yml` dry run covers it. |
| @axe-core/playwright 4.14.1 | None. | None. | `styleguide.spec.ts`. |
| prettier-plugin-svelte 4.2.0 | None. | Element content moves onto its own lines. | Showcase `format:check` (see "Held packages"). |

### Leverage for the audit

Nothing in these ranges replaces hand-rolled code in the repo, so no item is ruled Take now, and no practice-to-change item asks for an edit inside this task's files. Each item below names its code and is filed for the audit.

| Capability | Code | Filed |
|---|---|---|
| wrangler 4.165.0 `d1 migrations apply --force` | `scripts/build/setup-overlay/.github/workflows/deploy.yml:29` runs the apply in CI with no flag | #582 |
| daisyUI `--join-r` (5.8.0) | `src/lib/admin/EditorToolbar.svelte:278` squares the tab corners by hand | #583 |
| daisyUI icon-less alert layout (5.8.0) | `src/lib/admin/ConceptList.svelte:382` overrides the narrow alert grid by hand | #583 |

eslint-plugin-jsdoc's `publicOnly` and CodeMirror's `pasteURLAsLink` were checked and have no hand-rolled counterpart, so neither is filed.

### Held packages

| Package | Held at | Newest | Cause | Unblock |
|---|---|---|---|---|
| @cloudflare/workers-types | 5.20261123.1 | 5.20261129.1 | From 5.20261124.1, `EmailMessage.raw` is required, so a `MagicLinkMessage` (`src/lib/email.ts:21`) no longer matches the first overload of `SendEmail.send`. The builder overload needs `name: string` on each address, and `EmailRecipient` (`src/lib/auth/types.ts:27`) makes it optional on `cc` and `bcc` (`email.ts:27-28`). `src/tests/types/generated-env-satisfies.ts:10` fails with TS1360. A bisect passed 5.20261114.1 and 5.20261123.1 and failed 5.20261124.1, 5.20261124.2, 5.20261127.1, and 5.20261129.1. The fix edits `src/lib`, outside this task. | #580 |
| wrangler | 4.168.0 | 4.169.1 | 4.169.x peers `@cloudflare/workers-types ^5.20261127.1`, which the hold above refuses, and `npm ls` marks the peer invalid. 4.168.0 peers `^5.20261123.1`. | #580 |
| prettier-plugin-svelte | 4.1.1 | 4.2.0 | 4.2.0 fails the showcase `format:check` on `src/routes/admin/theme-kit/+page.svelte`, `src/theme/components/SiteFooter.svelte`, and `SiteHeader.svelte`. It moves the content of an inline `<span>{siteName}</span>` onto its own lines, which can add rendered whitespace and move a baseline, and the files are outside this task. | #581 |

### Held majors

| Package | Current | Latest | Unblock trigger |
|---|---|---|---|
| typescript | 6.0.3 | 7.0.2 | `tsgo.yml` green, kit admits `^7` (3.4.1 peers `^6`), and typescript-eslint admits `^7` (8.74.0 peers `<6.1.0`). |
| @types/node | 24.19.4 | 26.6.11 | Workers Builds makes Node 26 its default; then the Node floor, the CI pins, and the template's `check.yml` move together (#333, Geoff's hold). |
| devalue | 5.9.4 | 6.0.4 | kit admits `^6` (3.4.1 needs `^5.9.4`). svelte 5.59.2 now needs `^6.0.4`, so svelte no longer blocks. The repo reads devalue on the deserialize side (`src/lib/admin/client-action.ts`), and devalue 6 breaks `uneval` replacers. |
| @anthropic-ai/sdk | 0.132.1 | 1.14.0 | Its own task in the cleanup audit spec. The 0.x line reached 0.137.0, which `^0.132.1` treats as breaking; the SDK task goes straight to 1.x. |
| @sveltejs/adapter-cloudflare | 8.0.4 | 9.0.1 | Taken by the adapter-major task; see "Adapter 9" below. |

### Verification

- `npm run check` exits 0 with workers-types 5.20261123.1, the generated-env type test included.
- `npm ls @cloudflare/workers-types wrangler` exits 0 at the root, and with `prettier-plugin-svelte` added in the showcase.
- The showcase `npm run format:check` exits 0 on prettier-plugin-svelte 4.1.1.
- `npm run emit:template` and `npm run check:template` exit 0.
- No visual baseline is declared as an intended move, so a baseline that moves in CI is a stop.
- The gate and CI results are in pull request 268.

### Audit

`npm audit --omit=dev` reports 0 vulnerabilities at the root. The 4 dev-only moderate findings are unchanged: minimatch through the `typescript-estree` that `eslint-plugin-tsdoc` pins, waiting on #579. The showcase went from 4 low findings to 0.

### Tooling friction

- `npm update --save` again rewrote the `packages/cairn-cms-dev` peers, restored by checkout (#327).
- `npm update --save` left the vitest family's ranges at `^5.1.0` while the lockfile moved to 5.1.2, so the ranges were set by hand.
- The first CI run, not the local work, caught the workers-types break. A lockfile-only sweep runs `npm run check` before its first push.
- Stopping a background `cairn-run-gate` call to move to a newer commit killed its detached run, and the wrapper counted each as a vanish. The third ended `gate exit: 1 (vanished 3 times)` with no leg failed. Let a stale run finish; a changed tree starts a new run on the next call.

### Adapter 9

The adapter-major task took `@sveltejs/adapter-cloudflare` 9.0.1 in the showcase, and `emit:template` carried it to Waymark. The showcase lockfile moved that one package, 8.0.4 to 9.0.1, since `@cloudflare/vite-plugin` and wrangler were already in the tree at the versions 9 asks for.

| Change in 9 | Where the repo met it | Ruling |
|---|---|---|
| The build fails on a `main` that names `.svelte-kit/cloudflare`. | `examples/showcase/wrangler.jsonc` set `main` and `assets.directory`. | Take now: both removed. The build writes them into `.svelte-kit/cloudflare/worker/wrangler.json`, and `.wrangler/deploy/config.json` points wrangler there. |
| Static files move to `.svelte-kit/cloudflare/client/`. | `scripts/catalog/demo.mjs` copied from `.svelte-kit/cloudflare`. | Take now: the copy reads `client/`. |
| The Worker deploys unbundled. | The `e2e.yml` budget step gzipped one `_worker.js`. | Take now: the step gzips a tar of the dry run's modules, within 0.1% of wrangler's figure (3,788,565 bytes). |
| `vite preview` works again. | The durable gotcha and `public-routes.md` said it could not serve the build. | Take now: both corrected. The `preview` script stays on `wrangler dev`. |
| workerd never settles a top-level `await import()` in the unbundled Worker. | The showcase's `hooks.server.ts` and `cairn.server.ts` imported the dev package at the top level, so every request to a flagged build under `wrangler dev` answered 500. | Take now: both import it on first use, and the hook caches the import promise. A consumer-visible step, in CHANGELOG and MIGRATION-NOTES. |
| `@cloudflare/vite-plugin` uploads source maps by default. | The e2e fold gate and a durable gotcha said maps never upload. | Take now: `wrangler.jsonc` sets `upload_source_maps: true`, and both statements are corrected. |
| The `worker` option, for an assets-only site. | Every cairn site runs a Worker. | No use. |
| Pages and `fallback` are removed. | Neither is used. | No change. |

The platform plugin keeps its 8.x name, `vite-plugin-sveltekit-adapter-cloudflare-virtual-workers-module`, so `NESTED_SERVER_STRIPPED` needed no new entry. A new showcase test, `scripts/adapter-strip.test.mjs`, runs the strip over the installed adapter's real plugins and fails when one that holds the platform proxy survives it. The worker in 9.0.1 still never calls the Cache API, so BACKLOG #328 holds.

The fix needed files outside the task's Files list: `.github/workflows/e2e.yml`, `scripts/catalog/demo.mjs` and its test, `packages/cairn-cms-dev/README.md`, two packaged skill references besides `debug.md`, and `src/tests/integration/tidy-sdk-wire.test.ts`, whose CI timeout the branch met. It also added a consumer step. The spec's "When it goes wrong" rule holds a package at its version in that case, so the adapter stays at 8 on `main` until Geoff widens the task's files. The branch carries the complete move to 9. Unblocking condition: Geoff approves the wider file set and the new consumer step on the task's pull request.

Verification: the showcase build, `wrangler dev` and `vite preview` smokes, repeated `/admin/login` requests under `vite dev`, the dev-fold negative and positive greps over the dry run, the strip tests, and the showcase e2e suite. The gate and CI results are in the task's pull request.

# Migration notes

How to move a site onto a newer `@glw907/cairn-cms` version, then a short record of what a consumer
must do to take each upgrade. `CHANGELOG.md` is the authoritative, gate-checked source: its
`Consumers must:` lines state the action a release asks, or state nothing. This file adds the
procedure and the operator-facing steps that a changelog line does not carry. The record starts with
the release that asks every site to rebuild.

## Upgrade cairn

Move your site onto a newer `@glw907/cairn-cms` version, and confirm nothing broke.

### Precondition

A `0.x` minor can break a documented seam, so an upgrade is never a blind bump. Each export's
TSDoc carries its stability tier: `@public` is the Extension API, `@scaffold` the Scaffold API, and
`@beta` an Unstable API with no promise across minors.

### Steps

1. **Bump the version range** in `package.json` and install:

   ```bash
   npm install @glw907/cairn-cms@latest
   ```

   or edit the version range by hand and run `npm install`. The package's `engines` and
   `peerDependencies` name the Node, SvelteKit, and Svelte targets this install checks against.

2. **Read every `Consumers must:` line your range crossed**, not just the version you landed on.
   `CHANGELOG.md` ships in the package (`node_modules/@glw907/cairn-cms/CHANGELOG.md`, or the
   repository itself) and carries the section for the release you install, stating what a
   consumer must do. The sections of earlier releases live in their git tags. A caret range admits only its minor, so a
   site more than one minor behind crosses several of these lists in one jump, and each applies in
   order. [The per-version notes](#per-version-notes) below carry the steps a changelog line
   leaves out.

3. **Make the changes each crossed `Consumers must:` line names.** Most are a rename, a type
   widening, or a config addition; a few are structural. Do them in the order the changelog states
   them when a version's list is ordered, since a later rename sometimes depends on an earlier
   one already compiling. If a version shipped a D1 migration, the deploy workflow's
   `npm run migrate:remote` applies it on the next push. Run `npm run migrate` first to apply it to
   your local database.

4. **Refresh the engine's guidance:**

   ```bash
   npx cairn guidance install
   ```

   Writes `.orig` beside any local edit the new version's guidance tree diverges from, so you keep
   what you changed. `npx cairn guidance --help` lists its commands.

5. **Run the doctor:**

   ```bash
   cairn doctor
   ```

   A clean run confirms your bindings and your site config still resolve the way the new version
   expects. It doesn't reach the GitHub App or the auth store; publish an edit and confirm a
   `cairn-cms[bot]` commit lands on `main` to prove those. `cairn doctor --help` says what each
   check verifies.

6. **Typecheck and test your site** before deploying. The doctor checks configuration; it does
   not typecheck your adapter or your custom routes against the new version's types.

### You know it worked when

`npm run check` (or your site's type-check script) passes, `cairn doctor` reports every check
passed or skipped, and the admin loads and saves an entry without a new error.

### If something goes wrong

A doctor failure names its condition and remedy. A type error after the bump usually traces
directly to a `Consumers must:` line you haven't applied yet; re-read the changelog section for the
version the error's import or field name last appeared in. For a runtime symptom that only shows
up after deploy, read the site's structured logs; the `cairn-extending-a-site` skill's debug
reference walks them.

## Per-version notes

Only the release in this file has notes here. The notes of earlier releases live in their git tags.

## Unreleased

`features` in `cairn-site.json` now accepts `search`, `contact`, and `tags`. An empty list stays valid, and you change nothing. The stock root layout's data gains `features`. If your `src/app.d.ts` is your own copy, add `features?: readonly string[]` to `App.PageData` before a component reads `page.data.features`. [Turn site features on or off](https://github.com/glw907/cairn-cms/blob/main/docs/admin/site-features.md) has the steps for changing the list.

The admin's error page no longer shows the thrown message for a status of 500 or more. It shows "Try again, or go back to the dashboard." A 4xx keeps its message. If an admin screen of your own throws a 5xx with text a person must read, such as `error(503, 'text')`, or your `handleError` returns one, return a `fail()` from the action instead. A `load` can't return one, so it returns the text as data for the page to render. A site test that looks for that text on the error page matches the fixed line now. The preview frames also carry the `lang` of your admin page, which comes from `app.html`, so a site that sets a language for each route gets the admin's. You change nothing for that.

The edit page now stops a save or publish when a required image or reference is empty, and moves focus to that field's button. You change nothing. An added row whose required image is still empty stops the save too, where the server used to drop a row with nothing filled in. A site test that posts an entry through the edit page with one of these fields empty no longer reaches the server. A field's `required` setting still decides the check, and the server still makes it on every save.

The package has one bin, `cairn`, and the three hyphenated bins are gone. Replace `cairn-manifest` with `cairn manifest`, `cairn-audit` with `cairn audit`, and `cairn-guidance` with `cairn guidance` in every script, `package.json` script, and CI step, so that `check:cairn` reads `npm run build:admin-css && cairn audit`. A `check.yml` step that ran `cairn-guidance check` becomes `npx --no-install cairn guidance check`. The plugin's messages that opened `cairn-manifest: ` open `cairn: `, so a test or log filter on the old prefix matches the new one. Run `npm install` after you upgrade so that the `cairn` bin links into `node_modules/.bin`, then run `npx cairn help` to see the commands.

The admin stylesheet now compiles inside your site's Vite build. In `src/routes/admin/+layout.svelte`, change `import '../../../.cairn/admin.css'` to `import '../../admin.css'`, and delete the `predev`, `prebuild`, `precheck`, and `dev:admin-css` scripts from `package.json`. Keep `build:admin-css` and `check:cairn`, since the audit reads a compiled sheet. The comment above `npm run check` in your `check.yml` no longer names a precheck, which is optional to match. A build that ran on an adapter that skips npm `prebuild` scripts now finds its sheet.

Nothing reads `site-facts.json` any more. Delete the committed copy from your site's `.cairn` content folder, and drop any step that regenerates it. The build still refuses an unknown key in `cairn-site.json` and a stale manifest, so a build that passed before still passes.

Add `npx --no-install cairn doctor` after `npm run check:cairn` in your `check.yml`. Any nonzero exit fails the job, and exit 3, UNKNOWN, fails it too: a Kit release that hides an option a check reads, or a run in a folder that isn't a cairn site, exits 3. The report's `--json` form now carries a `condition` and a `fix` on every failing check.

A save that can't read the entry's current file now logs its warning as `entry.save_prior_read_failed`. The CHANGELOG's Unreleased section names the old event. A log query, alert, or filter on the old name matches nothing after the upgrade. Change each one to the new name. Update a site test that matches the `cairn-cms-dev: ` prefix of a `devBackendHandle` setup error to match `cairn: `.

A refused role, access, nav, cookie, publish-action, or identity declaration now throws a `CairnError` with the condition `config.declaration-invalid`. Its message keeps its words and adds the remedy after them. Update a site test that asserts one of these messages in full to match its opening words, or to check `conditionId`.

`SiteConfigError` and `UnauditedActionError` are removed, and a condition id replaces each. A site that caught either narrows on the error's `conditionId`: `config.site-config-invalid` for a malformed site config, menu, vocabulary, or tidy settings, and `admin.action-unaudited` for a custom action that succeeded without calling `ctx.audit`. That error is thrown only in development. The error's `message` now ends with its condition's remedy, and `detail` carries the words alone, so a site that shows the text to an editor reads `detail`. A log query on the `config.invalid` record's `error` text matches `CairnError:` where it matched `SiteConfigError:`.

A GitHub failure is a `CairnError` with the condition `github.request-failed`, where it was a plain `Error`. A site that catches one can narrow on `conditionId` in place of the message. The remedy now follows GitHub's response body, so a log query that matched the text after `failed: <status>.` matches the body or the condition instead. A test that matched the empty change set's message `commitFiles: no changes to commit` exactly matches it with its new `cairn: ` prefix.

A refused concept, field, block, adapter, renderer, media, or nav menu declaration, or an oversized `buildSitemap` list, is a `CairnError` with the condition `config.declaration-invalid`, where it was a plain `Error`. The condition's remedy now follows the message, so a test that matched a whole message exactly matches its start instead. A site that catches one can narrow on `conditionId`.

A stale, wrong-shape, or unknown-version content manifest, and an entry, link, reference, include, media reference, or permalink failure is a `CairnError`, where it was a plain `Error`, so a site that catches one can narrow on `conditionId`: `content.manifest-invalid`, `content.entries-invalid`, or `config.declaration-invalid`. The condition's remedy now follows the message, so a test that matched a whole message exactly matches its start instead. A test or log query that matched `Regenerate it (npx cairn-manifest)` or `The manifest is generated` matches nothing after the upgrade. Match the condition instead.

A `cairn-audit` failure that stops the run is a `CairnError` with the condition `audit.cannot-run`, where it was a plain `Error`. A test or script that matched a whole message exactly now matches its start, because the condition's remedy follows the message. Gate on the exit code, which is still 2.

Unused component props and exports are removed. A list screen that rendered the removed `ExpandableRow` links each row to a detail route instead, or keeps a copy of the component in the site. Drop the removed `previewMint` prop from `EditPage` and `CairnAdmin`, the removed `formatExpiry` prop from `PreviewBanner`, and the removed `id` prop from `Tooltip`. The Share preview group now always renders, so a site that turned the removed `previewMint` prop off because it never applied `migrations/0003_preview.sql` applies that migration before it upgrades. A site that wants another expiry format renders its own banner from the `preview` data. Code that called the removed `defineRegistry` passes its blocks to `createRenderer` or to the adapter's `rendering.blocks`, and an annotation that named the removed `BlockRegistry` goes. Code that called the removed `buildExcerpt` reads the entry's `excerpt`, and shortens it in site code where it passed the removed `maxChars`. The `cairnManifest` Vite plugin builds the manifest where code called the removed `buildSiteManifest` or named the removed `SiteManifestBuild` or `ManifestProblem`. Code that called the removed `parseMediaToken` parses the token itself. A `media:` token is `media:<hash>` or `media:<slug>.<hash>`, split at its last dot, and the removed `formatMediaToken` made the same join in reverse. Tests that imported the removed `createDevBackend`, `createFakeAuthDb`, `createFakeAppDb`, `createFakeR2`, or a removed seed helper such as `seedMediaLibrary` from `@glw907/cairn-cms-dev` reach the fakes and their seed data through `devBackendHandle`.

The admin sidebar follows the access map alone. A `navLayout` site entry with the removed `roles` or `ownerOnly` member, or a section with the removed `roles` member, fails the type check. Replace each with an access-map rule for the link's `href`: an owner-only link is a rule of `['owner']`. A rule also makes `requireAccess` refuse the route, so give the route a rule you mean. `createCairnAdmin`'s removed `navFilter` option has no replacement; express what it dropped as access-map rules.

<!-- snippet-check-skip: one createCairnAdmin call, shown without the server module around it -->
```ts
export const admin = createCairnAdmin({ runtime, tidyClient });
```

The `createCairnAdmin` call takes `tidyClient` where it took the removed `tidy: { client }`, as above. The removed `timeoutMs` has no replacement: the tidy call's deadline is fixed at 30 seconds. Code that imported the removed `ContentRoutesConfig` type imports `CairnAdminConfig` instead. A component that passed the removed `spellcheckDictionary` prop to `MarkdownEditor` drops it. A `CairnRuntime` built by hand, without `composeRuntime`, sets `dictionaryPath` to `'src/content/.cairn/dictionary.txt'`. Code that typed a `handle` with the removed `HandleInput` export types it with SvelteKit's `Handle` instead. A plain-JavaScript config that still passes a `preview` key to `createCairnAdmin` drops it: the key no longer throws and has no effect. A `site.config.yaml` that carries an adapter key such as `backend` or `email` moves it to `cairn.config.ts`, since the parser now rejects it with the generic unknown-key message.

A concept's removed `refine` member is now `validate`, with the same arguments and return. A removed `behavior` member moves into that `validate`: where `behavior: { endDate: { validate: (value, siblings) => message } }` returned a message or `null`, the hook returns `{ endDate: message }` or `undefined`. A block definition's removed `behavior` moves into its own `validate(attributes)` the same way. A concept's hook that throws now fails the save with a server error and fails the build, and a block's hook that throws blocks the insert, where `behavior` logged a warning and saved the value unchecked. That warning's event is removed (the CHANGELOG names it), so drop any log query on it. Code that called `Fieldset.validate` with a third `owner` argument drops it, and code that named the removed `BehaviorTable` or `FieldBehavior` types types the hook inline.

The `nav` setting in the adapter's `editor` block is a list of menus, and each menu has its own admin screen at `/admin/nav/<menuName>`. `defineAdapter` throws at build for the old single object, so the site doesn't start until you wrap it. Before:

<!-- snippet-check-skip: the editor group of an adapter, shown without the rest of defineAdapter -->
```ts
editor: {
  nav: { menuName: 'primary', label: 'Navigation', maxDepth: 2 },
},
```

After, with a second menu:

<!-- snippet-check-skip: the editor group of an adapter, shown without the rest of defineAdapter -->
```ts
editor: {
  nav: [
    { menuName: 'primary', label: 'Navigation', maxDepth: 2 },
    { menuName: 'actions', label: 'Action links', maxDepth: 1 },
  ],
},
```

The sidebar shows one entry per menu, in list order. Bare `/admin/nav` answers 404, so move any link or bookmark to `/admin/nav/<menuName>`. A site entry in `navLayout` whose `href` is under `/admin/nav/` throws as a collision, because the engine owns those addresses, while a site entry at bare `/admin/nav` still passes validation and now links to a 404. A `{ screen: 'nav' }` entry places every declared menu, and with two or more menus it takes no `label`: `validateNavLayout` throws, and each menu's label lives in the `nav` list. A list repeats no `menuName` and holds at most 8 menus, and `defineAdapter` throws on either. Code that read `CairnRuntime.navMenu` reads `CairnRuntime.navMenus` instead, which is an empty list when the site declares no menu.

A page whose id is `home` can serve `/` on a site that takes the new template routes and Waymark 1.2.0. The engine's exports and the theme contract schema don't change, and a site that already exists is unaffected until it copies the routes. A site that wants the behavior copies `(site)/home.ts` and the changes to `(site)/+page.server.ts`, `(site)/+page.svelte`, `(site)/[...path]/+page.server.ts`, `(site)/[...path=md]/+server.ts`, `(site)/archive/[page]/`, `(site)/preview/[token]/`, and `sitemap.xml/+server.ts` from the template.

A theme author gets one new optional prop on `ArticleView`, `home`, typed `HomeData` and exported from the component's module script. It holds `posts`, `archiveUrl`, `before`, and `after`. A theme that doesn't declare it renders a home page as an ordinary page with no news list. Waymark renders the list from 1.2.0, and the contract file lists paths and tokens only, so it didn't change.

The template's `pages` concept gains a `description` and an `image` field, the same as a post's. A site that wants them on its pages adds both to its `pages` fieldset, and existing pages stay valid without them.

The template's root layout reads a `menus.actions` menu from `site.config.yaml` and returns it as `actions` when it holds a link. A site that wants a call-to-action menu adds `actions` to the `editor` block's `nav` list and writes it in `site.config.yaml`, and the admin then edits it at `/admin/nav/actions`. The template lists `actions` among the edited menus. A nav save rewrites `site.config.yaml` without its comments.

The chassis vocabulary's block list grows by one, a `cards` block, and a site that re-emits its chassis gets it. Contract 1 keeps its number, and a theme can style `.cards` further, though the chassis already lays it out and gives it a default look.

The `/delivery` entry point adds `buildICalendarResponse`, with its input types `ICalendar` and `ICalendarEvent`. A site opts in by adding a route that returns the response, and nothing that exists changes.

A new site's starter content is a standard set of pages and posts in place of the showcase's trail demo. This asks nothing of a site that already exists. A site you start after this lands replaces the sample content with its own, as [Make a scaffolded site yours](./skills/cairn-extending-a-site/references/make-it-yours.md) lists.

A site whose `.github/workflows/deploy.yml` came from an earlier template needs no change, because a workflow without `--force` keeps working while wrangler skips its confirmation prompt in CI. To match a new site, add the flag to the migrations step, so the line reads `npx wrangler d1 migrations apply AUTH_DB --remote --force`. The flag needs wrangler 4.165.0 or later.

The Go tool is removed. The Go `cairn` command and the platform packages its launcher installed are
gone, and `cairn new` is rebuilt inside this package. `create-cairn-site` is now a small script that
installs this package and runs `cairn new`. A site that the Go command or the earlier JavaScript wizard made keeps working, because
nothing in a site depends on either. The wizard's setup records, kept under the operator's state
directory, hold the GitHub App's secrets in plaintext on disk until `cairn new` or the operator removes them,
so delete a wizard record once its site is set up.

The package no longer ships `schema/cairn-health.schema.json`, or the `cairn-health-summary`, `cairn-logs`, and `cairn-auth-check` schemas beside it. They described the output of `cairn health`, `cairn logs`, and `cairn auth check`, commands of the removed Go tool. If a script or test reads one of the four from `node_modules/@glw907/cairn-cms/schema/`, remove that use.

The engine package also ships the Waymark site template and its theme catalog beside `dist`, for the
`cairn new` command. A site that already deploys is unaffected, and no
export, entry point, or migration changes.

A new site's template also carries a `.claude/settings.json` that offers the Svelte, Cloudflare, and
daisyUI Claude Code plugins, and a `.mcp.json` for the Svelte MCP server. A site that already exists
keeps its settings and is unaffected.

A site's adapter, site config, and site stylesheets move out of the theme directory. A site that
already exists makes these changes, in order:

1. Move `cairn.config.ts`, `site-config.ts`, and `site.config.yaml` from `src/theme/` to `src/site/`,
   and repoint every `#theme/cairn.config.js` and `#theme/site-config.js` import to `#site/...`. Keep
   `cairn.config.ts` importing the theme's pieces (its icons, its stylesheets, its island registry)
   through `#theme/*`.
2. Add `"#site/*": "./src/site/*"` to the `imports` in `package.json`, and set `configModule` in
   `vite.config.ts` to `/src/site/cairn.config.ts`.
3. Create `src/site/theme-options.css` and `src/site/overrides.css`, and link them after the theme's
   sheets: theme, site, theme-options, overrides, in that order. Link them in the layout, in the error
   page, and in the adapter's preview `stylesheets`.
4. Expect the engine to read only `src/site/site.config.yaml`. A site config left at the old path is
   not read, and the nav, settings, and vocabulary loads log a `config.missing` warning naming the path.
5. Move the directive pieces. The nine standard directives now live in the chassis, so the adapter
   builds `blocks` with `composeBlocks(icons, renderers)`, a block only your site has is added to that
   array, and the theme's old block module is gone. A theme's islands sit in
   `src/theme/directives/islands/`.
6. Swap an `uppercase` class on an eyebrow for the `eyebrow-case` utility, which reads
   `--cairn-eyebrow-case`. The code block's scroll cue is the `--cairn-scroll-cue` role.
7. If you seed a fake backend with `@glw907/cairn-cms-dev`, seed the site config at
   `src/site/site.config.yaml`.

Fonts are self-hosted from woff2 files in the theme, so a site can drop the three
`@fontsource-variable` devDependencies.

A theme is a directory with a contract, and the three house themes ship in the package. Waymark is
`src/lib/themes/waymark/`, Pennant is `src/lib/themes/pennant/`, and Survey is `src/lib/themes/survey/`. Each holds a manifest
(`cairn-theme.json`), its values as DTCG tokens in `tokens/`, the sheets `scripts/theme/build-tokens.mjs`
builds from them, and its views. In this repository, the showcase draws a theme through shells that `shellFor` writes into its
`src/theme/` and routes, choosing the theme from the `theme` key in `cairn-site.json`, which reads as
`waymark` when absent. A site that already exists keeps the `src/theme/` and routes it has, and nothing
reads its `src/theme/cairn-theme.json` or the contract data file (`schema/cairn-theme-contract-1.json`).
The notes below say what to change if a site adopts the package's themes.

A theme manifest carries `kinds` and no `version`, `engine`, `notes`, or `colorModes`, since a theme ships
inside the package. A theme you build or check from a cairn-cms clone fails the tokens build and the
theme check's `manifest-schema` rule while one of those four fields is present:

1. Delete `version`, `engine`, `notes`, and `colorModes` from `cairn-theme.json`.
2. Set `kinds` to one to five ids from `definitions/kinds.json`, the kind the theme was designed for
   first.
3. Run `npm run check:theme -- <themeDir>`. It has no `engine-range` rule, and the tokens build names the
   theme's two daisyUI blocks `light` and `dark` itself.

Consumers must: delete `version`, `engine`, `notes`, and `colorModes` from a theme manifest you build or check from a cairn-cms clone, and from a laid-in `src/theme/cairn-theme.json`, before running the theme check or the tokens build on it.

A theme may declare up to five kinds and the optional `menus` and `features`. A cairn-cms clone reads
the kinds from `definitions/kinds.json`. The schemas' kind and feature lists are generated from
`definitions/`, so edit that directory and run `node scripts/build/emit-definitions.mjs`. A site needs
nothing.

Waymark and Pennant both name their daisyUI color modes `light` and `dark`, where they were `cairn` and
`cairn-dark`, and `pennant` and `pennant-dark`. A site that adopts the package's toggle or themes renames the old names in
`tokens.css`, any `options/` sheets, `src/theme/cairn-theme.json`, `src/theme/theme-names.ts`, and the
cookie check in `src/app.html`. A returning visitor whose cookie holds an old name sees the system
scheme until they choose a mode again.

Consumers must: if a site adopts `colorModeToggle` or one of these themes, name its color modes `light` and `dark` in `tokens.css`, any `options/` sheets, `src/theme/cairn-theme.json`, `src/theme/theme-names.ts`, and the cookie check in `src/app.html`.

The views of both themes ship at `@glw907/cairn-cms/themes/waymark/` and
`@glw907/cairn-cms/themes/pennant/`: `Layout`, `Error`, `Home`, `ArticleView`, and `Archive`, each taking
the site's `sheets` and an optional `parts` prop. A site that moves its routes onto the
package's views imports them from the package in place of `#theme/components/`, and a custom header,
footer, or entry row goes in through `parts`. The package's layout draws its own header and footer, not
the site's `src/theme/components/`.
`HomeData` comes from `@glw907/cairn-cms/stock/home` and `ContentSummary` from
`@glw907/cairn-cms/delivery`, where a site took them from `#theme/components/ArticleView.svelte`.

Consumers must: if a site moves its routes onto the package's views, import `HomeData` from `@glw907/cairn-cms/stock/home` and `ContentSummary` from `@glw907/cairn-cms/delivery` where it took them from its own `#theme/components/ArticleView.svelte`.

Consumers must: if a site moves its routes onto the package's views, import `ArticleView` or `EntryRow` from `@glw907/cairn-cms/themes/<id>/` in place of `#theme/components/`, and supply a custom header or footer through a view's `parts` prop.

The theme lay-in is removed: `npm run theme:lay-in`, `scripts/theme/lay-in.mjs`, `scripts/theme/theme-names.mjs`,
and the `app.html` markers they rewrote. A theme outside the package is a stylesheet only. Nothing in a
site changes.

Consumers must: nothing.

A footnote link used to name an id the page lacked, and a prerender could fail with
`prerender_missing_id`. The fix needs nothing from the site. A site with its own rehype step that reads
the `href` of `a[data-footnote-ref]` or `a[data-footnote-backref]` should check that step: each `href`
now carries the sanitize step's `user-content-` prefix exactly once.

`cairn-audit` prints what it measured. `AuditReport` has a required `measured` list, so code that
builds an `AuditReport` by hand adds `measured: []`, and a custom rule may add a `measured` method to
list the files and theme blocks it read. The text report prints a `Measured:` block before its summary lines, or `measured
nothing` when no theme sheet was read.

A site that `cairn new` wrote before this release has no `cairn-site.json`, the record that the `config.site-record` check validates. To add it:

1. Create `cairn-site.json` at the site's root with the shape that [the site record page](https://github.com/glw907/cairn-cms/blob/main/docs/admin/site-record.md) lists: `kind`, `features`, `themeOptions`, `scaffold.engine`, and `deploy`, plus `aiPosture` if the site states one.
2. Fill the `deploy` values from the site's `cairn.config.ts` and `wrangler.jsonc`. `publicOrigin` is the site's address, `emailFrom` is the sign-in sender, and `github` holds the five values from the `createGithubApp` call.
3. Point `cairn.config.ts` at the record: import `../../cairn-site.json`, and read the origin, the sender, the GitHub values, and `aiPosture` from it in place of the literals.

The theme check's text output now ends with one `check:theme: OK` or `check:theme: FAIL` line. A usage error or a thrown error exits 1, where it exited 2, and the `--catalog` lines for a missing theme or manifest go to stderr. A valid `--json` run is unchanged. A script that tests for exit 2, or reads those catalog lines from stdout, should test for a non-zero exit and read stderr. A site needs nothing otherwise.

The magic link goes out through the Worker's `EMAIL` binding, and nothing replaces the removed `send` option. Delete `send` from `createAuthRoutes` and from the `auth` member of `createCairnAdmin`. A test that passed a sink fakes the binding instead: run the request action under an env whose `EMAIL` is an object with a `send(message)` method, and read each `MagicLinkMessage` it receives. A custom transport that the removed `send` carried becomes a binding-shaped object, `{ send(message) }`, set as `EMAIL` in that env.

Code that named the removed `CairnEnv` types the env with the site's generated `Env`, or with `CairnPlatformBindings` from `@glw907/cairn-cms/sveltekit`. Delete each use of the removed `SendMagicLink`, the removed `EmailRecipient`, and the removed `EmailAttachment`. A `MagicLinkMessage` the site builds drops `cc`, `bcc`, and `attachments`. A test that passed `bcc` to check a copy line has nothing to check, since the engine never set one. A custom `BackendProvider` types its `connect` parameter as `{ GITHUB_APP_PRIVATE_KEY_B64?: string }`.

Lift `@cloudflare/workers-types` to exactly `5.20261202.1` and `wrangler` to exactly `4.171.0`, then run `npm run check`. The `satisfies CairnPlatformBindings` line on the site's `Env` passes again, because the message now fits the `SendEmail` binding's builder overload. A site that pinned the two packages back for the last release lifts them now. wrangler 4.171.0 uploads source maps by default only when `observability` is on, so a site that wants them on every deploy sets `upload_source_maps` to `true` in `wrangler.jsonc`, as the template does.

The optional `@anthropic-ai/sdk` peer range is now `>=0.105.0 <2`, so tidy runs on SDK 1.x as well as 0.105 and later. The engine's code needed no change. Two things differ in the SDK itself. Version 1.x sends `anthropic-version: 2026-10-21` and authenticates with an `Authorization: Bearer` header, where 0.x sent `anthropic-version: 2023-06-01` and an `x-api-key` header. A site that routes tidy through its own gateway, or that filters outbound headers, must pass both. The package's license changed from MIT to Apache-2.0 at 1.0, so a site that audits its dependencies' licenses sees the new one. A site that stays on 0.x keeps working.

The template now builds on `@sveltejs/adapter-cloudflare` 9. A site can stay on 8, since the engine sets no range on the adapter. To take 9:

1. Raise the adapter's range in `package.json` to `^9.0.1`.
2. Remove `main` and `assets.directory` from `wrangler.jsonc`. Adapter 9 writes both into the Worker config it generates under `.svelte-kit/cloudflare/worker/`, and it fails the build on a `main` that names `.svelte-kit/cloudflare/_worker.js`.
3. Serve a built site with `npx wrangler dev`, which takes no path argument under adapter 9, or with `vite preview`. Both read the config the last build wrote, so rebuild after any `wrangler.jsonc` edit before you serve or deploy.
4. Move every top-level `await import()` into the function that uses it. The Worker deploys unbundled, and workerd never settles a top-level dynamic import, so a module that has one answers every request with `Top-level await in module is unsettled`. The template's `src/hooks.server.ts` and `src/chassis/cairn.server.ts` had one each, for the dev package; copy their new form, which imports it on the first request.
5. Repoint any script that reads the build. The static files are in `.svelte-kit/cloudflare/client/`, and the Worker deploys unbundled, so `wrangler deploy --dry-run` writes `index.js`, `server.js`, and a `server/` folder in place of one `_worker.js`.

Adapter 9 also uploads source maps with each deploy unless `wrangler.jsonc` sets `upload_source_maps` to `false`; the template sets it to `true` so the choice is written down. It removes Cloudflare Pages support and the `fallback` option. Set `assets.not_found_handling` in `wrangler.jsonc` in place of `fallback`.

The navigation, tidy settings, and tags loads each return a new `version` field on `NavData`, `SettingsData`, and `VocabularyData`. The built-in screens post it back, so a save made against an older copy of its section refuses with a 409 and commits nothing. A site that posts its own form to one of these saves can post the `version` its load returned, as a hidden `version` field, to get the same refusal. A form that posts none saves as before, and a retry after a lost commit race still replaces any change made in between. Code that builds one of these data objects by hand, such as a test fixture, adds `version`.

Consumers must: nothing.

`@glw907/cairn-cms-dev` now peers on `@glw907/cairn-cms` `^0.99.0-0 || ^1.0.0-0`, where the range was `*`, and `devBackendHandle` refuses to load when the engine names no dev-backend flag or names an empty one. A site that keeps the two packages at different versions gets a peer-dependency warning at install, or the refusal at start. Install matching versions of both.

Consumers must: install matching versions of `@glw907/cairn-cms` and `@glw907/cairn-cms-dev`.

A content kind can now set `routing: 'custom'` when a route in the site serves its pages, and `conceptEntryLoad` from `@glw907/cairn-cms/stock/concept-entry` is that route's loader. `RoutingRule` gains a required `siteServed` member, and each site resolver gains `siteServed(id)`. No site has to change.

Consumers must: nothing.

The edit screen shows an entry's full address, and `EditData` gains `address`, the entry's resolved permalink, or `null` for an entry with no address. Code that builds an `EditData` value by hand, such as a test fixture, adds `address`.

Consumers must: add `address` to each `EditData` value the site builds by hand.

A site's request hook now comes from the package, and so does the dev gate it held. Replace the body of `src/hooks.server.ts` with the one line `export { handle } from '@glw907/cairn-cms/stock/hooks';`. A site that runs its own handles ahead of the guard, or passes the guard options such as an identity gate, exports `const handle = createSiteHandle({ before, guard })`, importing `createSiteHandle` from `@glw907/cairn-cms/stock/hooks`, with its handles in `before` in the order they ran. Then delete `src/chassis/dev-gate.ts`, since nothing imports it. `@glw907/cairn-cms-dev` is now an optional peer, so keep it in `devDependencies` only.

The packaged gate reads an unset `CAIRN_DEV_CONTENT` as `repository`, where the site's own gate read it as `fixtures`, and the dev backend refuses `repository` under workerd. A `wrangler dev` run, or a script that starts one, that relied on the fixtures names them: pass `--var CAIRN_DEV_CONTENT:fixtures`.

Consumers must: replace the hook with either form, delete `src/chassis/dev-gate.ts`, and pass `--var CAIRN_DEV_CONTENT:fixtures` to a `wrangler dev` that relied on fixtures.

The admin mount now comes from the package. A site that mounts the built-in admin replaces five files under `src/routes/admin/` with the shells that `shellFor` from `@glw907/cairn-cms/scaffold` writes: `+layout.server.ts`, `+layout.svelte`, `+error.svelte`, `[...path]/+page.server.ts`, and `[...path]/+page.svelte`. The server files re-export `shellLoad`, `adminLoad`, and `adminActions` from `@glw907/cairn-cms/stock/admin`, and the error page renders `CairnAdminError`. A site's own routes beside them under `src/routes/admin/` stay as they are. A site that builds its own admin keeps its files.

Consumers must: replace the five files under `src/routes/admin/` (the two layout files, `+error.svelte`, and the catch-all's two files) with the shells `shellFor` writes, unless the site builds its own admin.

A site can apply the package's migrations in place of its own copies. Set `AUTH_DB`'s `migrations_dir` in `wrangler.jsonc` to `node_modules/@glw907/cairn-cms/migrations`, then delete the copies. Wrangler records an applied migration by its file name, so a database that applied copies under the package's names applies only the files it lacks. A copy the site renamed runs again under the package's name, so compare the names first. Keep the application database's migrations in their own directory. This asks nothing of a site that keeps its copies.

Consumers must: nothing.

A site is now a `cf` project. This is a rebuild of the site's Cloudflare files, done once:

1. Write `cloudflare.config.ts` from `cloudflareConfig(record, resources)` with your Worker's name, your `AUTH_DB` name and id, and your media bucket, then add each binding your site declared beyond those in `wrangler.jsonc`, such as an `APP_DB`, as a `bindings` entry. A secret your Worker needs is declared with `bindings.secret()`, and `cf deploy` refuses to deploy while a declared secret is unset, so set the GitHub key on the Worker before the first deploy. Delete `wrangler.jsonc`, `worker-configuration.d.ts`, and `.dev.vars.example`.
2. Take the generated `vite.config.ts`, `src/app.d.ts`, `.gitignore`, `.prettierignore`, and `.github/workflows/deploy.yml`, and the new `src/site/record.test.ts`, which reads `cloudflare.config.ts`.
3. In `package.json`, set `preview` to `vite preview`, delete `cf-typegen`, and add the two scripts, with your `AUTH_DB` id in place of `<id>`: `"migrate": "cf d1 migrations apply <id> --local --dir node_modules/@glw907/cairn-cms/migrations"` and `"migrate:remote": "cf d1 migrations apply <id> --dir node_modules/@glw907/cairn-cms/migrations"`. Move `@sveltejs/adapter-cloudflare` to `^10.0.1`, add `cf` at exactly `1.2.0`, remove `wrangler`, then run `npm install`.
4. Run `npm run check`, `npm run build`, and `npx cf deploy --prebuilt --dry-run`. The dry run ends `--dry-run: exiting now.` when the config and the build agree.

`npm run migrate` now reaches only your local database. A deploy migrates the live one with `npm run migrate:remote`, which prints its confirmation question and answers it itself when no terminal is attached, as in the workflow. The new config turns off preview and version addresses, so an old version is never served beside the live one, and it turns off the `workers.dev` address once your public origin is your own domain. To keep either on, set `previewUrls` or `workersDev` to `true` in `cloudflare.config.ts`.

`cairn-media-seed` now reads its bucket from `cloudflare.config.ts` and writes into `cf`'s local state under `.cloudflare/state`, so it runs once the site is a `cf` project. Objects seeded before the move sit in `.wrangler/state`, which nothing reads now: run the seeder again to fill the new state.

`vite dev` on adapter 10 now reads your site's root `.dev.vars`: the `cairnManifest()` plugin copies it to `.svelte-kit/cloudflare/.dev.vars` when the dev server starts. If you copied the file there by hand, stop, since the plugin's copy replaces yours and a start with no root file removes it. A declared secret you exported only in the shell stops reaching the dev Worker once a root `.dev.vars` exists, so add it to that file. A site test that matched the dev backend's workerd error by its `Under wrangler dev` words matches its opening `cairn: ` words instead.

Five commands now manage a site's pages and its version. `cairn pages` lists the pages and parts your theme offers and the files cairn wrote. `cairn take-over <page>` copies one into `src/theme/` for you to edit, `cairn changes <page>` shows what the installed version changed in it since, and `cairn give-back <page>` returns to the stock one. `cairn update [<version>]` installs a version, updates the files cairn wrote that nobody edited, checks the site, and restores it if a step fails. No existing site has to change. The commands record what cairn wrote in `.cairn-stock/`, so commit that folder. Until a command writes its index, cairn compares your files with the ones the installed version writes, and a shell that an earlier version wrote can read as edited. `cairn update` keeps an edited file and names it.

A new site's `check.yml` and `deploy.yml` now run `npm ci --ignore-scripts` in place of `npm install`. Commit `package-lock.json` before you take the new workflows. Copy them by hand: `cairn update` keeps a workflow that an earlier version wrote. The install fails when the lockfile is missing or doesn't match `package.json`. Neither the workflows nor `cairn update` runs a package's install script. If a dependency you added needs its script, run `npm rebuild <package>` after an update, and add that command after the install step in both workflows. A site stays on the versions its lockfile lists, so it gets a dependency's security fix only when you update that dependency.

The programs that the `cairn` CLI starts, such as npm and Git, don't receive the Cloudflare and GitHub tokens in your shell. If your `.npmrc` reads `GITHUB_TOKEN`, `cairn update` fails when an install needs that token. Have the file read a variable with a different name, and set that variable.

The package no longer ships the `cairn-adopt-list` and `cairn-sites-list` schemas, which no command used.

Survey is a third house theme, and no existing site changes. To move a site that already draws its pages through the package's shells onto Survey:

1. Set `theme` to `survey` in `cairn-site.json`, and rewrite each shell that names the old theme, under `src/theme/` and `src/routes/`, with `shellFor` from `@glw907/cairn-cms/scaffold`. Pass a page or part the site took over in `shellFor`'s `takenOver` option.
2. Remove the old theme's choices: its keys from `themeOptions`, and its option sheets from `src/site/theme-options.css`, which otherwise recolor Survey. Replace a color-mode sheet copied there from the old theme with Survey's, from `src/lib/themes/survey/modes/` in the package.
3. Choose Survey's options, if the defaults don't suit. Record the choice under `themeOptions`, such as `"map-detail": "trace"` or `"ink": "revision-purple"`, and copy that value's sheet, such as `src/lib/themes/survey/options/map-detail/trace.css` in the package, into `src/site/theme-options.css`. The record alone doesn't change the page. An empty file gives you the defaults.
4. Check `src/site/overrides.css`. The house themes share most token names, so a value set there for the old theme, such as `--color-primary`, still wins over Survey's. Remove each one you tuned for the old theme. A token or class that only the old theme defines has no effect.

Consumers must: nothing.

`cairn-media-seed` no longer passes your Cloudflare and GitHub tokens to `cf`. It withholds the same names that the `cairn` command does.

A `cairn take-over`, `changes`, `give-back`, `pages`, or `update` run now refuses a stock index that records the wrong path for a taken-over page. [Is it working?](https://github.com/glw907/cairn-cms/blob/main/docs/admin/is-it-working.md#fix-what-the-error-message-names) says how to restore the index.

Setup's terminal screens belong to `cairn new`, so their layout and color changes need nothing from your site.

`npm create cairn-site` sets up a new site, and nothing in an existing site changes for it. A site it makes pins `cf` `1.4.0`, the version the engine now installs as a runtime dependency and runs during setup. An existing site doesn't have to change its own `cf` pin.

`cairn new --plan` and `cairn new --apply` print one JSON event per line, and the package ships two schemas for them, `schema/cairn-setup-event.schema.json` and `schema/cairn-setup-plan.schema.json`. No earlier release carried either file. If a script of yours reads the event schema from a development snapshot, it changed in these ways, and `schemaVersion` is still `1`:

- A new `planned` event ends a `--plan` stream. It carries the plan file's `path` and a `review` list of labels and values.
- A waiting event's `waiting` can be `approve-create-repository`, and is never `approve-install-all` or `reconsent-cloudflare`.
- A waiting event can carry `link`, `until`, and, for `approve-cloudflare` alone, `code`.
- A summary event requires `admin`, the plain address of the site's admin, and `opened`, which says whether setup opened the sign-in link. It no longer has `suffixReason` or `zoneChosen`.
- No `--resume` stream exists. To continue a stopped setup, run `--apply` again.

If the retired JavaScript wizard left records in your state directory, the first screen of `cairn new` says how many, and setup deletes them when you continue. They hold the GitHub App's secrets in plaintext.

`vite dev` now answers 403 for `.dev.vars` and `.dev.vars.*`, where earlier versions served the file to anyone who could reach the dev server. By default only your own computer can. If you ran `vite dev --host` on a network you don't trust, replace the secrets in that file, the GitHub App's private key included. Vite's `server.fs.strict: false` turns off this refusal, as it does for `.env`, and a `.dev.vars` in `static/` is still served.

A site that sets SvelteKit's `outDir` now gets its `.dev.vars` values under `vite dev`. Remove any step you added to copy the file there yourself.

Admin pages now send `Content-Security-Policy: frame-ancestors 'none'; base-uri 'none'`, so the browser ignores the `href` of a `<base>` in your `src/app.html` under `/admin`. Your public pages keep it. If an admin screen of your own used relative links that needed that base, write them as root-relative links. A test that matches the old policy string needs the new one.

If the limiter that you return from `auth.rateLimit` throws a SvelteKit `redirect()` or `error()` from its `limit` call, the browser now gets that answer. Earlier versions logged the throw and let the sign-in request through.

If a deployed site ever ran with `CAIRN_DEV_BACKEND` set, its logs can hold working preview links. Each link stops working when it expires, or sooner if you revoke it.

`/healthz?live=1` now asks GitHub for a token only when the browser is signed in as an owner. A script or uptime monitor that called it gets the plain answer, with no `githubAppToken`, so point the monitor at `/healthz` and open the live check yourself in a signed-in browser. Outside `/admin`, the guard names the owner at that address alone, so move a health route mounted elsewhere to `/healthz` if you use the live check. The guard also calls your `identity` resolver there, if you wrote one. A gate that covers only `/admin` never sees that request, so the resolver must verify a signed credential and never trust a plain header. On a site behind Cloudflare Access, follow the publish steps in [Rotate the GitHub App key](https://github.com/glw907/cairn-cms/blob/main/docs/admin/rotate-the-github-app-key.md#verify-the-new-key) instead.

A refused save or publish now returns the submitted fields as `frontmatter` on `ContentFormFailure`, and the built-in edit screen shows them. A site that mounts the built-in admin changes nothing. A site with an edit screen of its own can read `form.frontmatter` in place of the stored record after a refusal. A missing default branch now answers an entry's first save or publish with a 503 refusal and a `commit.failed` record, where it threw a 500, so repoint any alert that watched for the 500.

A delete or a rename in the admin now refuses with a 409 when another change reaches the site's default branch while it runs. The editor reloads and tries again. A site that mounts the built-in admin changes nothing.

`vite dev` serves a site that installed this version from npm. You change nothing. A build between 0.99.0-rc.4 and this version, such as a snapshot, answered 500 on every page under `vite dev` with "only stock/site.ts may import it". Move a site on such a build to this version.

## 0.99.0-rc.4

This release has no upgrade path from an earlier version. Rebuild the site from `create-cairn-site`,
carry your content and theme across, and read [`CHANGELOG.md`](./CHANGELOG.md#0990-rc4) for every name
and behavior that changed. The steps below are the ones that fall on whoever deploys the rebuilt site.

- **Expect every editor to sign in again once.** Session ids are stored as a SHA-256 digest, so a
  session row written before the deploy no longer resolves. A script that inserts `session` rows by hand
  inserts the lowercase-hex SHA-256 of the id it gives the browser.
- **Bind a rate limiter for sign-in if you want one.** `createCairnAdmin`'s `auth.rateLimit` is a
  resolver that returns a Workers rate-limit binding, keyed `login:<CF-Connecting-IP>`. With none, sign-in
  requests are not limited.
- **Apply migrations by hand.** A rebuilt site carries `0000_auth.sql`, `0001_roles.sql`,
  `0003_preview.sql`, and `0004_login_nonce.sql`; run `npx wrangler d1 migrations apply AUTH_DB --remote`
  for a database that predates them. A Workers Builds deploy applies none.
- **Fix `radius-scale` and retired-button-patch findings before `cairn-audit` gates a deploy.** They
  were advisory and are now errors: use `rounded-selector`, `rounded-field`, or `rounded-box`, and
  `btn btn-neutral`, `btn btn-soft btn-primary`, or no `shadow-none`.
- **Grant the GitHub App Contents read and write,** and set `repo` to the repository's current name.
  `/healthz?live=1` reports a refusal as `token_request_refused`.
- **Set HSTS in the zone if you want a policy other than the admin's.** A Cloudflare zone's own
  Strict-Transport-Security setting overrides the admin's `max-age=63072000`.
- **Serve a built site with `wrangler dev .svelte-kit/cloudflare/_worker.js`,** not `vite preview`, and
  add your own caching if you relied on the old adapter's `caches.default`.
- **Replace the Stop hook command in `.claude/settings.json`** with the one in the
  `adopt-cairn.md` reference's "Agent tooling" section. The old command exits 1, which does not block.
- **A site e2e finds controls by their new names:** `Edit block`, `Insert a block`, and a media tile's
  checkbox as the input under the option. A handler keyed on a 409 from rename expects 503.
- **Regenerate the manifest if an image sits in an object or an array.** Manifest verification now reads
  a nested image, so a site that declares one runs `npx cairn-manifest` and commits the result, or the
  build fails with `content manifest is stale`. A site that calls `verifyManifest` directly passes its
  adapter as the third argument.
- **Run the `cairn` tool at `v2`.** Its Go module path is `github.com/glw907/cairn-cms/tool/v2`.
- **Move `daisyui` to `^5.8.0` before you move `tailwindcss` past `4.3.3`.** tailwindcss 4.3.4 and
  later compile daisyUI 5.7.50's `.join` rule to `@scope (:is(.join))`, which lightningcss rejects
  with "Invalid empty selector", so the site's build fails. daisyUI 5.8.0 rewrote the rule, and
  tailwindcss 4.3.5 builds it. A site from `create-cairn-site` now pins `tailwindcss` and every
  `@tailwindcss/*` package at exactly `4.3.5` with `daisyui` at `^5.8.0`. A site that stays on
  daisyUI 5.7.50 keeps the `4.3.3` pin.
- **A `--yes` run with no `--domain` now goes on to Workers Builds.** `create-cairn-site --yes` used to stop
  at the live site when it skipped the domain. It now continues into Workers Builds and, with no saved
  token, exits 1 at the token step where it exited 0 before. A script that passes no token should set
  `CAIRN_CF_API_TOKEN`, or stop the script at the live site. With a token, the run connects Workers
  Builds and parks at the first reconcile, which needs a sign-in trip that `--yes` never opens.
- **A site set up on an earlier release on workers.dev with no domain can connect Workers Builds.**
  Re-run `npx create-cairn-site --dir <dir>` and answer no to the domain to reach the Builds offer, or
  run `npx create-cairn-site --dir <dir> --connect` directly. A domain or email sign-in turned on
  afterward is committed to the repository and deployed by Builds.
- **Move a site connected to Workers Builds by an earlier candidate onto the narrow build token if
  you want.** The site keeps deploying unchanged without this. An earlier `create-cairn-site`
  registered the token you pasted for the Builds step, which reaches every account and zone you own,
  as the Workers Builds build token, under the name `cairn create-cairn-site build token`. New runs
  register a narrow token named `cairn-build` instead. To move the site:
  1. In Cloudflare's dashboard, create an API token with Workers Scripts, D1, and Workers R2
     Storage at edit, and no other permission. Name it `cairn-build`.
  2. Open the Worker, then **Settings**, **Builds**, and under **API token** select the new token.
  3. Delete the old `cairn create-cairn-site build token`, since it is the wide one.
  4. Push a commit and confirm the build deploys.

## 0.98.0

The notes for this version and earlier are in the tag, where the file was `docs/extend/migration-notes.md`:
https://github.com/glw907/cairn-cms/blob/v0.98.0/docs/extend/migration-notes.md

The detail of `## Unreleased` before it was consolidated sits in no tag. Read it at commit
`c074feff5d32ad790bbf1272c0c41dfacccc1258`:
https://github.com/glw907/cairn-cms/blob/c074feff5d32ad790bbf1272c0c41dfacccc1258/MIGRATION-NOTES.md

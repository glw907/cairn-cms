## Unreleased

<!-- release-size: minor -->

- **A site's `features` list takes three ids, and `cairn update` follows it.** `features` in `cairn-site.json` accepts `search`, `contact`, and `tags`, and a theme reads the list from `page.data.features`. No feature adds a route yet. `cairn update` writes the route files of the features that are on and deletes those of the features that are off. It keeps an edited file, a taken-over view, and any route of the site's own at the same address, and names each one. Its report and `cairn give-back`'s head a turned-off feature's files as unused by the site. A feature that is on with no route at its address fails the build. `/stock/site` exports `features`, and `LayoutData` carries it.

  Consumers must: nothing.

- **The admin's error page hides server text, and the preview declares its language.** A status of 500 or more on `CairnAdminError` shows "Try again, or go back to the dashboard." in place of the thrown message. A 4xx keeps its message. The page preview and the block preview now set the admin page's `lang` on their frame document, so a screen reader reads them in that language.

  Consumers must: where a person must read the text on an admin screen of your own, replace a thrown 5xx with a `fail()` from the action, or with data from the `load`.

- **A save stops at an empty required image or reference.** The edit page now checks these fields before it sends a save or publish. It shows the server's sentence, such as "Hero is required", opens Details and any closed row that holds the field, and moves focus to the field's button. A refusal from the server that names an image or a reference moves focus to the same button. The server still checks every save.

  Consumers must: nothing.

- **The package has one bin, `cairn`.** `cairn help` prints the root help, `cairn help <command>` prints a command's help, and `cairn help agents` prints `docs/admin/set-up-with-an-agent.md` from the installed package. An unknown command exits 2 with the root help on stderr. The commands that follow in this list are the old bins, now run through it.

  Consumers must: nothing.

- **The admin stylesheet compiles in the site's Vite build.** The admin layout imports `../../admin.css`, which the site's `@tailwindcss/vite` compiles, so a build, a dev server, and a type-check need no earlier step. The scaffold and the showcase drop the `predev`, `prebuild`, `precheck`, and `dev:admin-css` scripts. `build:admin-css` stays for `check:cairn`, whose audit reads a compiled sheet.

  Consumers must: change the import in `src/routes/admin/+layout.svelte` from `../../../.cairn/admin.css` to `../../admin.css`, and delete the `predev`, `prebuild`, `precheck`, and `dev:admin-css` scripts from `package.json`.

- **`cairn-manifest` is now `cairn manifest`.** The `cairn-manifest` bin is removed. Run `npx cairn manifest` where you ran `npx cairn-manifest`. The plugin's messages that opened `cairn-manifest: ` now open `cairn: `.

  Consumers must: replace `cairn-manifest` with `cairn manifest` in scripts and CI.

- **`cairn-audit` is now `cairn audit`.** The `cairn-audit` bin is removed, and the audit's flags, exit codes, and output are unchanged. The `cairn-audit-disable-next-line` directive and the `cairn-audit.config.json` file keep their names.

  Consumers must: replace `cairn-audit` with `cairn audit` in scripts and CI, so that `check:cairn` reads `npm run build:admin-css && cairn audit`.

- **`cairn-guidance` is now `cairn guidance`.** The `cairn-guidance` bin is removed. `cairn guidance install` and `cairn guidance check` do what the old bin's `install` and `check` did, and their remediation lines name the new command.

  Consumers must: run `npx cairn guidance install` and `npx cairn guidance check` where you ran `npx cairn-guidance install` and `npx cairn-guidance check`, and change a `check.yml` step that runs `cairn-guidance check` to `npx --no-install cairn guidance check`.

- **`site-facts.json` is gone.** Nothing reads `src/content/.cairn/site-facts.json` any more, so the plugin no longer writes it or checks it at build. The build still refuses an unknown key in `cairn-site.json` and a stale manifest.

  Consumers must: delete the committed `src/content/.cairn/site-facts.json`, and drop any step that regenerates it.

- **`cairn doctor` reads a site through the config it builds with.** `cairn doctor [<dir>] [--json]` exits 0 for OK, 1 for WARNING, 2 for CRITICAL, and 3 for UNKNOWN. It loads the site through the Vite the site installs, so it sees the same options the build does. Its first checks read SvelteKit's `csrf.trustedOrigins` (`config.csrf-trusted-origins`) and refuse a site-wide `Referrer-Policy: no-referrer` in the server hook or the root `_headers` (`config.no-referrer-blanket`). It also checks the site config (`config.site-config`) and each installed peer against the range the engine declares (`config.dependency-floors`). A failing check in the `--json` report now carries a `condition` and a `fix`. `cairn manifest` reports a missing Vite config or a missing `cairnManifest()` under `config.vite-config-missing` and `config.manifest-plugin-missing`, each with its remedy.

  Consumers must: nothing.

- **`cairn doctor` checks the site record and Workers Logs against `cloudflare.config.ts`.** `config.site-record` fails, as a blocker under `config.site-record-invalid`, when `cairn-site.json` is missing or breaks its schema, or when `cloudflare.config.ts` leaves out a binding setup writes or declares it with another kind. It also fails when `PUBLIC_ORIGIN` is neither a local address nor `deploy.publicOrigin`, and when the `migrate` or `migrate:remote` script applies the auth database's migrations from a folder outside the site. A media bucket the adapter renames is expected under the adapter's name, and a binding setup doesn't write passes. `config.observability` warns under `config.observability-off` when `observability.enabled` isn't `true`. Both read the config through Cloudflare's loader, and an unreadable config reports them as unknown.

  Consumers must: nothing.

- **A site's `check.yml` runs `cairn doctor`.** The generated `check.yml` and the showcase's copy gain `npx --no-install cairn doctor` after `npm run check:cairn`, and any nonzero exit fails the job, an `UNKNOWN` (exit 3) included.

  Consumers must: add `npx --no-install cairn doctor` after `npm run check:cairn` in your `check.yml`.

- **The `entry.prior_read_failed` log event is now `entry.save_prior_read_failed`.** The event is the warning a save logs when it can't read the entry's current file. The save still answers 503 and keeps the editor's text. `CAIRN_LOG_EVENTS` is now the single list of event names, and the `CairnLogEvent` type derives from it. Neither export from `/log` changes shape.

  Consumers must: rename `entry.prior_read_failed` to `entry.save_prior_read_failed` in any log query, alert, or event filter.

- **`@glw907/cairn-cms-dev`'s two setup errors open with `cairn: `.** `devBackendHandle` now opens two setup errors with `cairn: ` instead of `cairn-cms-dev: `: the unknown-content-mode error and the error for the default content mode under workerd. The rest of each message is unchanged. Its deployed-host refusal behaves as before and now shares the engine's flag name, flag rule, host list, and message.

  Consumers must: match `cairn: ` where a site test asserts the `cairn-cms-dev: ` prefix of either error.

- **A refused role, access, nav, cookie, publish-action, or identity declaration throws `CairnError` with `config.declaration-invalid`.** `defineRoles`, `defineAccess`, `buildCookieName`, the `navLayout`, `publishActions`, and access-map checks at composition, `createAuthGuard`'s `identity.logoutUrl` check, and `loadPreview` during a build now throw a `CairnError` whose `conditionId` is `config.declaration-invalid`. Each message keeps its words and gains the condition's remedy after them, and `detail` holds the words alone. The error is still an `Error`. The browser stub of `/auth-crypto` now opens its message with `cairn: `.

  Consumers must: match the opening words, or check `conditionId`, where a site test asserts the whole message of one of these refusals.

- **Six error classes fold into their conditions.** A malformed site config, menu, vocabulary, or tidy-settings payload now throws a `CairnError` whose `conditionId` is `config.site-config-invalid`, where it threw `SiteConfigError`, `NavValidationError`, or `TidyConventionsError`. Its `message` is the old message followed by the condition's remedy, and its `detail` is the old message alone. The menu, vocabulary, and tidy-settings screens show an editor `detail`, as before. A custom admin action that succeeds without calling `ctx.audit` throws a `CairnError` naming `admin.action-unaudited` in development, where it threw `UnauditedActionError`, and SvelteKit still answers 500. The default tidy client throws a `CairnError` with the condition `tidy.sdk-missing` or `tidy.reply-truncated` in place of two internal classes, and the editor sees the same refusals. The `config.invalid` record's `error` text now opens `CairnError:` and ends with the remedy. The root entry drops `SiteConfigError`, and `/sveltekit` drops `UnauditedActionError`.

  Consumers must: replace an `instanceof SiteConfigError` test, and its import from the root entry, with a check that the error's `conditionId` is `config.site-config-invalid`.

  Consumers must: replace an `instanceof UnauditedActionError` test, and its import from `/sveltekit`, with a check that the error's `conditionId` is `admin.action-unaudited`, and drop any read of its `status`.

- **A GitHub failure names the condition `github.request-failed`, and a save reads the branch head one way.** Each repository read or commit that GitHub refuses with an error status now throws a `CairnError` with that condition, where it threw a plain `Error`. Its message reads `GitHub <request> failed: <status>`, then GitHub's response body where it carried one before, and the remedy now comes once, last. A key that doesn't parse when the health check reads its fingerprint throws `github.app-unreachable` inside the engine, and the health check still reports the key usable without a fingerprint, as before. The installation-token request keeps its `InstallationTokenError`. A save reads the branch head through the same read as the rest of the engine, so a refused head read other than a 404 now carries GitHub's response body into the `commit.failed` record, and a save to a branch that doesn't exist reads `GitHub ref <branch> failed: 404` as before. The `admin.action.failed` record of a GitHub failure gains `conditionId`. An empty change set's message, in the engine and in the dev package, opens `cairn: `.

- **A rate-limit resolver's `redirect()` or `error()` now reaches the response.** A `rateLimit` resolver that throws a SvelteKit `redirect()` or `error()` now sends that answer to the browser, as a `createSectionAction` handler does. Any other throw still lets the request through and logs `auth.rate_limit_failed`. A site has nothing to do.

- **The sign-in token stays out of the send-failure log and the HTTPS refusal page.** The `auth.link.send_failed` record's `error` field now carries only the error's name, a fixed phrase, and a checked code, never the mail transport's message, so a transport that echoes a quoted-printable or base64 body can't leak a split token. Its `code` field is checked the same way. The "Open over HTTPS" link on the plain-HTTP refusal page keeps the path and every parameter but `token`. An editor who follows it from a confirm link lands on the confirm page with no token, and its submit sends them to sign-in with the expired-link message. A site has nothing to do.

- **A refused declaration names the condition `config.declaration-invalid`.** A concept, field, block, adapter, renderer, media, nav menu, or sitemap argument that cairn refuses now throws a `CairnError` with that condition, where it threw a plain `Error`. The message keeps its words, and the condition's remedy follows them: correct the declaration in the site's code, then build again.

- **Manifest and content failures name a condition.** A content manifest that is stale, has the wrong shape, or carries an unknown version now throws a `CairnError` with the condition `content.manifest-invalid`. An invalid entry, a dangling reference, link, include, or media reference, or a duplicate or undated permalink throws one with `content.entries-invalid`. An unknown permalink token, or an `::include` on a site with no `fragments` concept, throws one with `config.declaration-invalid`. Each was a plain `Error`. The condition's remedy follows the message, and the manifest messages no longer carry their own sentence about regenerating, since the remedy says it.

- **A `cairn-audit` run that can't finish names the condition `audit.cannot-run`.** Each failure that stops the audit now throws a `CairnError` with that condition, where it threw a plain `Error`: a config file that is missing or doesn't parse, a scope or stylesheet that doesn't exist, a scope that holds no files, a missing `daisyui` or `tailwindcss`, an unknown rule id, or a color or component the audit can't parse. The message keeps its words, and the condition's remedy follows them: fix what the message names, then run `cairn-audit` again. A bad flag keeps its plain error. The command still exits 2.

  Consumers must: match the start of a `cairn-audit` failure's message where a site test or script matched the whole message.

- **A dev start prints the publish-stamp warning through Vite.** When the committed manifest doesn't parse, the `cairnManifest` plugin now reports that its publish stamps weren't carried forward on Vite's warning channel, in place of a bare console line. `cairn-manifest` prints the same warning to stderr, as before. A site has nothing to do.

- **The engine's remaining plain errors in the reproduction stories, the `/cloudflare` browser stub, and the condition lookup open with `cairn: `.** The rest of each message is unchanged. A site has nothing to do.

- **The admin's chrome warning points at a page that exists.** The development console error for an admin mounted inside host chrome now names `skills/cairn-building-admin-screens/references/admin-mount.md` and its section "The root layout must be chrome-free", in place of the removed `docs/admin-route-structure.md`. `Tooltip` no longer warns in development when its trigger is bare text, and still renders no description for it. The four media upload surfaces read an upload's response through one function and keep their messages. A site has nothing to do.

- **The block insert form shows a message when a block's `validate` hook throws or names no field.** A throw used to leave the form with no message and the earlier field messages still on screen. The form now clears those messages and shows one alert above the submit button that asks the editor to contact the site's developer. A message the hook keys to a name that is neither an attribute nor a slot shows in the same alert, where before the form refused the insert and showed nothing. A site has nothing to do.

- **A repeatable item keeps its markdown on a guided edit.** Opening a component in the insert form and pressing Update no longer escapes a bare `&`, `*`, or bracket in a one-line list item, such as a `cards` or callout point. The item comes back with the bytes it was saved with, so an unedited block commits no diff.

- **Island props carry no raw angle bracket, and nav lists accept a repeated address.** The `data-cairn-props` attribute now writes each `<` and `>` in its JSON as `\u003c` and `\u003e`, and the island runtime's `JSON.parse` reads the original text back. A theme that splits rendered HTML with a scanner no longer meets a `>` inside the attribute. The starter's `App.PageData` declares `actions`, the site's `menus.actions` from the root layout, so a theme reads `page.data.actions` without a cast. Waymark 1.2.1 and Pennant 1.0.1 render a menu that lists one address twice, which threw before, and their nav comments name `/admin/nav/<menuName>`.

- **The magic link goes out through the `EMAIL` binding alone, and the Cloudflare pins lift.** `createAuthRoutes` and `createCairnAdmin` drop the `send` option, and the root entry drops `SendMagicLink`, `CairnEnv`, `EmailRecipient`, and `EmailAttachment`. `MagicLinkMessage` drops `cc`, `bcc`, and `attachments`, which the engine never set, so a site's generated `Env` satisfies `CairnPlatformBindings` again on the newest `@cloudflare/workers-types`. `BackendProvider.connect` takes any env that carries `GITHUB_APP_PRIVATE_KEY_B64`. A new site pins `@cloudflare/workers-types` at exactly `5.20261202.1` and `wrangler` at exactly `4.171.0`.

  Consumers must: drop the removed `send` option from `createAuthRoutes` and from `createCairnAdmin`'s `auth`, and fake the Worker's `EMAIL` binding in a test that passed a sink.

  Consumers must: replace each removed `CairnEnv` annotation with the site's generated `Env`, or with `CairnPlatformBindings` from `/sveltekit`, and drop each removed `SendMagicLink`, `EmailRecipient`, or `EmailAttachment` name.

  Consumers must: remove `cc`, `bcc`, and `attachments` from any `MagicLinkMessage` the site builds.

  Consumers must: lift `@cloudflare/workers-types` to `5.20261202.1` and `wrangler` to `4.171.0` where the site pinned them back.

- **Unused component props and exports are removed.** The admin toolkit's removed `ExpandableRow` has no toolkit replacement: a list row whose detail needs more than its cells links to a detail route instead. `EditPage` and `CairnAdmin` drop the removed `previewMint` prop, so the Share preview group always renders. `PreviewBanner` drops the removed `formatExpiry` prop and always shows the expiry as `YYYY-MM-DD HH:MM UTC`. `Tooltip` drops the removed `id` prop and names its bubble itself. The root entry no longer exports the removed `defineRegistry` or `BlockRegistry`, because `createRenderer` and `defineAdapter` build the registry from `blocks`. `/delivery` no longer exports the removed `buildExcerpt`, `buildSiteManifest`, `SiteManifestBuild`, or `ManifestProblem`. A content entry carries its `excerpt`, and the `cairnManifest` Vite plugin builds the manifest. The excerpt's removed `maxChars` option goes too, and the cut stays at 200 characters. `/media` no longer exports the removed `parseMediaToken` or `formatMediaToken`. The dev package's root no longer exports the removed `createDevBackend`, `createFakeAuthDb`, `createFakeAppDb`, `createFakeR2`, or its seed helpers. It keeps `devBackendHandle`, `lastRecordedCommit`, `committedFile`, and the tidy double. Three internal functions are renamed to the engine's verb idiom, and none of them was exported.

  Consumers must: replace each removed `ExpandableRow` with a link from the row to a detail route, or copy the component into the site.

  Consumers must: drop the removed `previewMint` prop from `EditPage` and `CairnAdmin`, and apply `migrations/0003_preview.sql` before upgrading where the site turned that removed prop off because it never applied the migration.

  Consumers must: drop the removed `formatExpiry` prop, and render the banner from `preview` in site markup where the site needs another expiry format.

  Consumers must: drop the removed `id` prop from each `Tooltip`.

  Consumers must: pass blocks to `createRenderer` or to the adapter's `rendering.blocks` where code called the removed `defineRegistry`, and drop each annotation that names the removed `BlockRegistry`.

  Consumers must: read an entry's `excerpt` where code called the removed `buildExcerpt`, and shorten it in site code where code passed the removed `maxChars`.

  Consumers must: let the `cairnManifest` Vite plugin build the manifest where code called the removed `buildSiteManifest` or named the removed `SiteManifestBuild` or `ManifestProblem`.

  Consumers must: parse a `media:` token in site code where code called the removed `parseMediaToken`, and write the token by hand where code called the removed `formatMediaToken`.

  Consumers must: reach the fake stores and their seed data through `devBackendHandle` where code imported the removed `createDevBackend`, `createFakeAuthDb`, `createFakeAppDb`, `createFakeR2`, or a removed seed helper such as `seedMediaLibrary`.

- **The access map alone narrows the admin sidebar.** The `roles` and `ownerOnly` members of a `navLayout` site entry and the `roles` member of a section are removed, and so is `createCairnAdmin`'s `navFilter` option. A site entry shows to the roles the access-map rule for its `href` admits and to an owner, an engine screen follows the rule for its id, and a section shows while any child shows. `hidden` on an engine reference stays, and `ownerOnly` on `createSectionAction` stays as the server gate it was.

  Consumers must: replace each removed `roles` or `ownerOnly` member in `navLayout` with an access-map rule for the entry's `href`, and move any removed `navFilter` logic into access-map rules.

- **`createCairnAdmin` takes `tidyClient`, and the tidy deadline is fixed at 30 seconds.** The `tidy` option, which held `client` and `timeoutMs`, is replaced by `tidyClient`, the same factory the removed `tidy.client` took. No option sets the deadline now. The site config's `tidy` block is unchanged.

  Consumers must: replace `tidy: { client }` with `tidyClient` in the `createCairnAdmin` call, and delete any removed `timeoutMs`.

- **One `validate` hook replaces `refine` and `behavior`.** A concept, a field set, and a block definition each take `validate`. A concept's hook gets the normalized front matter and the body, and a block's gets its attribute values. Each runs after every field check passes and returns an error message for each field it refuses, keyed by field name. A throw is not caught: a concept's hook throwing fails the save with a server error and commits nothing, and fails the build. The removed `behavior` member took a per-field `validate(value, siblings)` and logged a throw, then let the save through. The removed `BehaviorTable` and `FieldBehavior` types go with it, as do the removed `content.field_behavior_failed` log event and `Fieldset.behavior`. `Fieldset.validate` no longer takes an `owner` argument.

  Consumers must: rename the removed `refine` member to `validate` on each concept and field set.

  Consumers must: replace each removed `behavior` member with a `validate` hook that returns `{ [field]: message }` where the old validator returned a message.

  Consumers must: stop querying the removed `content.field_behavior_failed` log event, since a throwing hook now fails the save.

  Consumers must: drop the removed third `owner` argument from each direct `Fieldset.validate` call.

  Consumers must: type each hook inline where code named the removed `BehaviorTable` or `FieldBehavior` types.

- **The spellcheck dictionary settings are removed from the editor's props.** `EditData`'s removed `spellcheckDictionary` member and `MarkdownEditor`'s removed `spellcheckDictionary` prop named a word list the editor always loads from the asset the package ships. `CairnRuntime.dictionaryPath` is now required, and `composeRuntime` sets it, so a site that composes its runtime sees no change.

  Consumers must: drop any removed `spellcheckDictionary` prop, and set `dictionaryPath` on a `CairnRuntime` built without `composeRuntime`.

- **`/sveltekit` no longer exports `ContentRoutesConfig` or `HandleInput`.** Both types are removed from the public surface: `CairnAdminConfig` declares its members directly, and no public function took `HandleInput`. A site config key the engine does not read now fails with the same unknown-key message for every key; the removed special messages for the adapter keys (`backend`, `rendering`, `email`, `media`, and `editor`) and the old per-concept `content` block are gone, and so is `createCairnAdmin`'s removed check for a `preview` key.

  Consumers must: import `CairnAdminConfig` where code imported the removed `ContentRoutesConfig`.

  Consumers must: type a `handle` with SvelteKit's `Handle` where code imported the removed `HandleInput`.

- **The surface leak check follows a type alias's type arguments.** An instantiated alias such as `Omit<T, 'k'>` no longer hides `T` from `check:surface`. The 19 unexported `/sveltekit` types the walk now finds belong to the results and failures of the nine media actions that `CairnAdminRoutes` leaves out of its `Pick`. The walk reaches them only through that `Pick`'s type argument, and each stays unnamed. The public surface is unchanged, and a site has nothing to do.

- **The Go tool is removed.** The Go `cairn` command, its launcher, and the per-platform packages are gone from the repository, and `cairn new` is rebuilt inside the `@glw907/cairn-cms` package. The `create-cairn-site` name returns as a small script, described under `npm create cairn-site`.

- **A new site's deploy workflow applies its migrations with `--force`.** The `.github/workflows/deploy.yml` step that runs `npx wrangler d1 migrations apply AUTH_DB --remote` now passes `--force`, wrangler's flag for applying pending migrations without a confirmation prompt. A deploy no longer depends on wrangler skipping that prompt in CI. The flag needs wrangler 4.165.0 or later.

  Consumers must: nothing.

- **A site keeps its deploy facts in `cairn-site.json`, and the build checks it.** The record sits at the site's root and holds the kind, features, theme options, optional AI posture, the engine version, and the deploy values: public origin, sign-in sender, and the GitHub App's identity. `cairn.config.ts` imports it. The record's rules are `schema/cairn-site-1.schema.json`, and a site's build stops on a missing, unparseable, or rule-breaking record with one line that names the file and, for a broken rule, the field. A new page, `docs/admin/site-record.md`, lists every field.

- **`editor.nav` takes a list of menus, and the admin edits each one at `/admin/nav/<menuName>`.** Each listed menu gets its own sidebar entry, in list order, and saves under its own key in `site.config.yaml`, so saving one menu leaves the others alone. The save's commit message names the menu, and the tab title reads its label. Bare `/admin/nav` now answers 404, and so does a menu name the list doesn't declare. A `navLayout` entry `{ screen: 'nav' }` places every declared menu, and takes no `label` when the list holds two or more. `CairnRuntime.navMenu` becomes `navMenus`, a list that is empty when no menu is declared. `defineAdapter` throws at build for the old single-object form, for a repeated `menuName`, and for more than 8 menus. The showcase, and so the template, lists `primary` and the Pennant `actions` menu.

  Consumers must: change `editor.nav` in `cairn.config.ts` from one menu object to a list, `nav: [{ menuName: 'primary', label: 'Navigation' }]`, move any link to `/admin/nav` to `/admin/nav/<menuName>`, and read `CairnRuntime.navMenus` where code read `navMenu`.

- **A page with the id `home` becomes the site's home page, and Waymark 1.2.0 sets the newest posts into it.** The template's routes serve a published `home` page at `/`, redirect `/home` to `/` with a 308, and leave it out of the markdown twins and the sitemap. The archive then starts at page one, `/archive/1`, with the newest post, and the sitemap lists it. The editor places the news list with a rule line (`---`) in the page body: the list takes the place of the body's last top-level rule, or follows the body when there is none. Waymark renders a "Latest news" list of the newest three posts with dates and a link to the archive, and renders neither when there are no posts. The preview of the `home` page shows the list too. A site with no `home` page serves `/` and the archive as before. This is template and theme code, so the engine's exports don't change.

  Consumers must: nothing.

- **The template's pages gain `description` and `image` fields, and `site.config.yaml` shows an `actions` menu.** A page takes a description for its head summary and a hero image, as a post does. The root layout reads `menus.actions` and returns it as `actions` only when it holds a link, for a theme that renders call-to-action links such as a Join button. The template ships the menu commented out, so a new site shows no button until its developer writes one.

  Consumers must: nothing.

- **The chassis vocabulary gains a `cards` block.** A `cards` block lays out a few parallel items, such as programs or places, in a grid of two, three, or four columns. Four columns show two across where the page is too narrow to keep each card readable. Each item is one line of markdown: an optional leading image, a link or bold run that becomes the title, and text. The chassis lays out and styles the grid, so a theme owes no rule for it, and the editor's insert form takes one text field per card. A site that re-emits its chassis gets the block.

  Consumers must: nothing.

The theme catalog's demo now shows a small standard content set in place of the showcase's trail demo.
It carries a home page, About, an author page, a Contact page with a placeholder address, six short
how-to posts, and one post that shows every markdown element and each block once. Its one image ships
with the demo, so no page loads a picture from another host. The showcase keeps its own fixtures. The
set lives in `sets/blog/`.

- **`/delivery` adds `buildICalendarResponse`, a calendar feed visitors can subscribe to.** It takes
  plain events, each starting on a date or at a UTC instant, and returns a
  `text/calendar; charset=utf-8` response. An all-day event's end date is inclusive. The helper does no time zone
  math and writes no repeat rules, so a site that needs either keeps that in its own code.

  Consumers must: nothing.

- **The admin stylesheet builds on daisyUI 5.8.0 and tailwindcss 4.3.5, and a new site pins both.**
  daisyUI 5.8.0 rewrote its `.join` rule, so tailwindcss 4.3.5 compiles it, and the 4.3.3 pin the
  last release asked for is lifted. The scaffold pins `tailwindcss` and every `@tailwindcss/*`
  package at exactly `4.3.5` and takes `daisyui` `^5.8.3`, `@sveltejs/kit` `^3.4.1`, `svelte`
  `^5.59.2`, `vite` `^8.4.0`, `@sveltejs/adapter-cloudflare` `^8.0.4`, and `prettier` `^3.10.1`. It
  pins `@cloudflare/workers-types` at exactly `5.20261123.1`, `wrangler` at exactly `4.168.0`, and
  `prettier-plugin-svelte` at exactly `4.1.1`. A site on workers-types 5.20261124.1 or later fails
  the `satisfies CairnPlatformBindings` check on its `Env`; `MIGRATION-NOTES.md` has the cause. In
  the admin, a disabled switch that is on now shows its knob in the text color at
  daisyUI's disabled opacity, where it was transparent. The engine takes `@lucide/svelte`
  `^1.84.0`, `@codemirror/lint` `^6.9.8`, `@codemirror/view` `^6.44.2`, and
  `@codemirror/lang-markdown` `^6.5.3`, and its peer ranges don't move.

  Consumers must: pin `@cloudflare/workers-types` at `5.20261123.1` and `wrangler` at `4.168.0` if the site moved past them.

- **The release gate is rebuilt around three legs.** The rulings ledger records the verdict.

  Consumers must: nothing.

- **A theme manifest requires `kinds` and refuses `version`, `engine`, `notes`, and `colorModes`.**
  `schema/cairn-theme-1.schema.json` requires `kinds` (one to five ids from `definitions/kinds.json`) and
  allows `summary` (at most 300) and `repository`. A theme ships inside the package, so it has no version or engine range of
  its own, and its color modes are named `light` and `dark` by the tokens build, not by the manifest. The
  theme check has no `engine-range` rule. `--catalog` and the theme viewer list every directory under
  `src/lib/themes/`. A site's laid-in `src/theme/` is read by nothing that checks these fields.

  Consumers must: delete `version`, `engine`, `notes`, and `colorModes` from a theme manifest you build or check from a cairn-cms clone, and from a laid-in `src/theme/cairn-theme.json`, before running the theme check or the tokens build on it.

- **A theme may declare up to five kinds, `menus`, and `features`.** The kinds are listed in
  `definitions/kinds.json`, moved from `sets/kinds.json`, and the manifest allows the optional
  `menus` and `features`. `definitions/features.json` lists the features, none yet, and each kind
  carries `defaultFeatures`. `scripts/build/emit-definitions.mjs` generates the schemas' kind and
  feature lists, and `npm run check:definitions` fails when one differs.

  Consumers must: nothing.

- **The house themes publish to a hosted catalog as a gallery.** A `catalog` workflow publishes each
  theme the package ships (`src/lib/themes/`) whose folder digest differs from the `source` the bucket's
  `index.json` lists, with its images and a rebuilt demo, and writes no theme archive. A theme is one
  gallery entry with its demo, card, screenshots, kinds, options, fonts, and `source` digest, and no
  releases. `schema/cairn-catalog-1.schema.json` describes the index, and
  `schema/cairn-set-1.schema.json` a content set's manifest. Content sets keep their archives and
  releases, and the publish run reads an index in the old shape, dropping its theme entries and keeping
  its sets. CI fails a change under `sets/<kind>/` that doesn't raise the manifest's `version`; a theme
  change needs no version. The catalog reference check sends `cache-control: no-cache` and reads no
  theme versions.

  Consumers must: nothing.

- **The engine package now ships the Waymark site template and a theme catalog.** The tarball carries `template/waymark/` (the composed starter plus its deploy and check workflows) and `template/catalog.json`. Nothing in a site changes: the files sit beside `dist`, and no export or entry point moves.
- **A `cairn` Claude Code plugin and marketplace.** `.claude-plugin/marketplace.json` names the marketplace `cairn`, and `plugins/cairn` holds one skill, `cairn-setting-up-a-site`, that runs the plan and apply steps for an owner. A new site's `.claude/settings.json` offers the Svelte, Cloudflare, and daisyUI plugins, and its `.mcp.json` adds the Svelte MCP server. Both READMEs open with "Setting up with an agent".
- **The site's files move from `src/theme/` to `src/site/`.** `cairn.config.ts`, `site-config.ts`, and `site.config.yaml` now live in `src/site/`, reached by a `#site/*` subpath import, which leaves `src/theme/` to the theme alone. Two stylesheets join them, `src/site/theme-options.css` and `src/site/overrides.css`, linked after the theme's sheets in the layout, the error page, and the adapter's preview `stylesheets`. The engine's fixed site-config path (`DEFAULT_SITE_CONFIG_PATH`) is now `src/site/site.config.yaml`, and `@glw907/cairn-cms-dev`'s fake backend seeds the config at the new path.
- **A missing site config logs `config.missing`.** The nav, settings, and vocabulary loads each emit a `warn` record with `scope` and `path` when the file is absent, in place of failing without a trace. The `log-events` table lists it.
- **The directive vocabulary lives in the chassis.** The nine standard directives are in `src/chassis/directives/`, and the adapter builds its `blocks` with `composeBlocks(icons, renderers)`. A theme replaces a directive's `build` through `src/theme/directives/renderers.ts` and cannot add, drop, or rename one. `src/theme/markdown-blocks.ts` is gone, and a theme's islands moved to `src/theme/directives/islands/`.
- **The chassis gained two roles a theme can set.** `--cairn-eyebrow-case` (default `uppercase`) drives the new `eyebrow-case` utility, and `--cairn-scroll-cue` set to `none` turns off the code block's scroll gradient.
- **Fonts are self-hosted.** The theme carries its woff2 files, and the three `@fontsource-variable` devDependencies leave the showcase and the template.
- **A theme is a directory with a contract.** Waymark lives in `src/lib/themes/waymark/`. `cairn-theme.json` is the manifest, checked against `schema/cairn-theme-1.schema.json`, and `schema/cairn-theme-contract-1.json` lists the contract's required and allowed paths, the required token names, and the names only the chassis sets. The `cairn-styling-public-pages` skill's theme-directory page describes the contract.
- **Waymark's values are tokens.** `src/lib/themes/waymark/tokens/tokens.json` and `resolver.json` hold them as DTCG tokens, and `scripts/theme/build-tokens.mjs` writes `tokens/tokens.css`, `modes/light.css`, `modes/dark.css`, and any `options/` sheets from them. `theme.css` imports the built `tokens/tokens.css` where the two daisyUI blocks and the `@theme` scale used to sit.
- **`cairn-audit` prints what it measured.** `AuditReport` gains a `measured` list (`Measured`: rule id, file, and the daisyUI theme blocks read there), filled by `theme-contrast` and `theme-conformance` through an optional `StaticRule.measured` method. `formatReport` prints it, and prints `measured nothing` when no theme sheet was read, so a clean run over an empty scope no longer reads as a clean theme. A caller that builds an `AuditReport` by hand adds `measured: []`.
- **A theme check, a theme viewer, and a conformance set.** `npm run check:theme -- <themeDir>` runs thirteen rules over a theme directory (`manifest-schema`, `contract-version`, `tokens-schema`, `resolver-options`, `paths-required`, `paths-unlisted`, `tokens-stale`, `tokens-required`, `render`, `directive-styled`, `audit`, `fonts`, `external-host`) and prints one verdict, as text or as `--json` valid against `schema/cairn-theme-check.schema.json`. `--catalog` checks every catalog theme. The `test` job runs it on every pull request and on each push to `main`, after `npm run test:theme`, and a release waits on that job, so a failing catalog theme blocks the release. `npm run theme:view` renders the standard content and the conformance set (`scripts/theme/conformance/`: hostile cases and one page per markdown layer) under any theme, option, color mode, and width. It runs interactively behind a control page, or headless to PNGs and JSON, and needs no Cloudflare account. Waymark ships three catalog screenshots made with it. `build-tokens.mjs --check` also fails on an option sheet no option value builds.
- **Waymark and Pennant ship in the package, and a site draws a theme through shells.** Both house themes are folders under `src/lib/themes/`, published at `@glw907/cairn-cms/themes/waymark/` and `@glw907/cairn-cms/themes/pennant/` with their sheets, fonts, tokens, chrome, icons, and directives. The top-level `themes/` folder is gone. Each theme ships `Layout`, `Error`, `Home`, `ArticleView`, and `Archive` views, and Pennant's `Home` is its front page. A view takes the site's style sheet links as `sheets`, and an optional `parts` prop that swaps the theme's header, footer, or entry row for a component the site supplies. A site names its theme in `cairn-site.json`'s new optional `theme` key, which reads as `waymark` when absent, and a build fails with one line when the id names a theme the package doesn't ship. `virtual:site-config` exports `theme`. In this repository, the showcase's layout, error page, home, entry, archive, and preview routes, and its stock server routes, are shells that `shellFor` writes from that key, and `write-site.mjs --theme <id>` switches the showcase to another house theme. A site outside the repository keeps its own `src/theme/` and routes, and nothing changes for it until it moves onto the package's views. `stock/theme-toggle` exports `colorModeToggle` and `ColorMode`. Pennant's `hero.ts` exports `heroOf` and `HeroSource`, the image rule its article and front page share. `admin-sources.css` no longer scans `themes/` and names the two utilities it took from Waymark's home view, so every admin sheet is unchanged.

  Consumers must: if a site moves its routes onto the package's views, import `HomeData` from `@glw907/cairn-cms/stock/home` and `ContentSummary` from `@glw907/cairn-cms/delivery` where it took them from its own `#theme/components/ArticleView.svelte`.

  Consumers must: if a site moves its routes onto the package's views, import `ArticleView` or `EntryRow` from `@glw907/cairn-cms/themes/<id>/` in place of `#theme/components/`, and supply a custom header or footer through a view's `parts` prop, since the package's layout draws its own header and footer, not the site's `src/theme/components/`.

- **Pennant's 404 follows published page-not-found practice.** The page reads "Page not found", with advice to check a typed or pasted address and a button to the home page. It shows no status code or SvelteKit error wording. Waymark's error view is unchanged.

  Consumers must: nothing.

- **Every theme names its color modes `light` and `dark`.** Waymark and Pennant name their daisyUI color modes `light` and `dark`, where they were `cairn` and `cairn-dark`, and `pennant` and `pennant-dark`. The package's `colorModeToggle` and the showcase's `src/app.html` cookie check read the same two names. A returning visitor whose cookie holds an old name sees the system scheme until they choose a mode again.

  Consumers must: if a site adopts `colorModeToggle` or one of these themes, name its color modes `light` and `dark` in `tokens.css`, any `options/` sheets, `src/theme/cairn-theme.json`, `src/theme/theme-names.ts`, and the cookie check in `src/app.html`.

- **The theme lay-in is removed.** `scripts/theme/lay-in.mjs`, the color-mode names generator (`scripts/theme/theme-names.mjs`), `scripts/build/strip-lay-in.mjs`, and the `app.html` markers they rewrote are gone, with their tests. A theme outside the package is a stylesheet only. The theme viewer and the theme check's `render` rule run on the package's themes, and the viewer restarts its dev server on a theme pick.

  Consumers must: nothing.

- **A footnote's links match its ids.** A reference's `href` named an id the page lacked, which failed a prerender. `remark-rehype` now takes an empty `clobberPrefix` and a step after the sanitize step prefixes the footnote `href`s, so the reference and its backref find their targets. The sanitize schema's `clobber` list and prefix are unchanged.

Consumers must: move `cairn.config.ts`, `site-config.ts`, and `site.config.yaml` from `src/theme/` to `src/site/`, repoint their `#theme/...` imports to `#site/...`, add `"#site/*": "./src/site/*"` to the `imports` in `package.json`, set `configModule` in `vite.config.ts` to `/src/site/cairn.config.ts`, and keep `cairn.config.ts` importing the theme's pieces through `#theme/*`.

Consumers must: create `src/site/theme-options.css` and `src/site/overrides.css` and link them after the theme's sheets, in the order theme, site, theme-options, overrides, in the layout, the error page, and the adapter's preview `stylesheets`.

Consumers must: keep the site config at `src/site/site.config.yaml`, the only path the engine reads; a file left at `src/theme/site.config.yaml` is not read and logs `config.missing`.

Consumers must: replace an `uppercase` class on an eyebrow with the `eyebrow-case` utility and set the case through `--cairn-eyebrow-case`, and use `--cairn-scroll-cue` for the code block's scroll cue.

- **The theme check's text output ends with one verdict line.** After the per-theme lines, `check:theme: OK` or `check:theme: FAIL` closes the run. A usage error or a thrown error now exits 1, where it exited 2, and the `--catalog` problem lines for a missing theme or manifest go to stderr. A valid `--json` run is unchanged.

  Consumers must: nothing.

- **The optional `@anthropic-ai/sdk` peer admits 1.x.** The range is `>=0.105.0 <2`, and an integration test pins what SDK 1.x sends for one tidy action: `anthropic-version: 2026-10-21`, an `Authorization: Bearer` header, and no sampling field in the body. The engine's code is unchanged. SDK 1.x is Apache-2.0 licensed, where 0.x was MIT.

  Consumers must: nothing.

- **The template builds on `@sveltejs/adapter-cloudflare` 9.** Adapter 9 sets the Worker's entry itself and fails the build on a `wrangler.jsonc` `main` that names `.svelte-kit/cloudflare`, so the template's `wrangler.jsonc` drops `main` and `assets.directory`. A build writes the static files to `.svelte-kit/cloudflare/client/` and the unbundled Worker, with the Wrangler config it deploys under, to `.svelte-kit/cloudflare/worker/`. `wrangler dev` and `wrangler deploy` find that config through `.wrangler/deploy/config.json`, and `vite preview` serves a built site again. The Worker now deploys unbundled, and workerd never settles a top-level `await import()`, so the template's `hooks.server.ts` and `cairn.server.ts` load the dev package on first use. The engine's code is unchanged, and a site on adapter 8 keeps working.

  Consumers must: when taking adapter 9, remove `main` and any `assets.directory` that names `.svelte-kit/cloudflare` from `wrangler.jsonc`, and move every top-level `await import()` into the function that uses it. A site that keeps the template's top-level dev-package imports answers 500 on every request when `wrangler dev` serves a dev-backend build; `vite dev` runs in Node and is unaffected. Source maps now upload with each deploy, which the template's `wrangler.jsonc` states with `upload_source_maps`.

- **A settings save made against an older copy refuses.** `NavData`, `SettingsData`, and `VocabularyData` gain `version`, the SHA-256 hex digest of the section the screen edits as the committed site config holds it: one menu, the `tidy` block, or the vocabulary. A section the file lacks has a fixed marker in place of a digest. The built-in navigation, tidy settings, and tags screens post it back as a hidden `version` field, and a save whose `version` no longer matches answers 409 with "Someone else changed these settings. Reload to see their change, which drops your edits." and commits nothing. A change to another section, another menu, or a runtime default leaves a version current. A post with no `version`, or an empty one, saves with no check. The fresh-head guard stays, and a commit that loses that race now reads "Another change was saved at the same moment. Save again." Saving again no longer replaces someone else's change.

  Consumers must: nothing.

- **The admin's media surfaces read one delivery address.** The media picker, the media library, the hero field, the markdown editor, and the edit page now take the media delivery base from one internal reader, so a mount that injects a base reaches each of them the same way. The spellcheck worker starts loading its engine in the turn its init message arrives, and the figure role list lives in one place. A site has nothing to do.

  Consumers must: nothing.

- **The edit screen starts fresh on each entry.** `CairnAdmin` now mounts the edit screen under a key on the entry's concept and id, so a hop from one entry to another builds a new screen in place of resetting the old one field by field. A tidy request still running when the screen goes away is aborted. After a tidy, the **Undo tidy** button now comes back when an edit is undone and the text matches the tidied text again. A site that mounts `CairnAdmin` has nothing to do.

  Consumers must: nothing.

- **A create refusal that lands after its dialog closed is announced.** When an editor closes the **New** dialog before the create answers, a refusal or a failed request is now spoken in the list's polite live region, in the words the dialog would have shown. A refusal still shows in the page banner as before. The command palette, the publish-all dialog, and the create dialog now open through the admin's one dialog element, with the same labels, backdrop, and focus return. A site has nothing to do.

  Consumers must: nothing.

- **A delete refusal reads the same on both screens, and the list keeps its page.** When one entry links to an entry an editor tries to delete, the refusal now reads "1 entry now links to it." on the list and on the edit screen, and the link instruction is singular too. The live region now speaks the whole refusal, including the instruction, in the banner's words. The list also stays on the page it shows when a reload shortens it and then lengthens it again, so the editor is not moved back to a page they had left. A site has nothing to do.

  Consumers must: nothing.

- **The block insert form announces one message, and the preview link field's id is unique.** A refused submit now raises one alert above the submit button, where before each refused field raised another. When a field is refused, the alert says "Check the fields that show an error." Each field keeps its message as its description, so a screen reader reads it with the field and no longer announces it the moment it appears. The preview link field no longer has the fixed id `cairn-preview-share-url`.

  Consumers must: nothing.

- **The menu screen uses the menu's name.** When a site declares one menu and gives the `nav` screen a `label` in `navLayout`, the menu screen's title now uses that label, so the sidebar link and the title match. A site with two or more menus keeps each menu's label from `editor.nav`. The screen's own words now name its menu: a save shows "Primary nav saved." for a menu labeled "Primary nav", the list is labeled "Primary nav items", and the button reads **Save changes**, as on the tags and tidy settings screens. The save itself is unchanged. A site has nothing to do.

  Consumers must: nothing.

- **The settings screens keep focus and show a pending save.** Removing the last item on the menu screen moves focus to **Add item**, and removing the last tag moves it to the **Add a tag** field. When a role change or a removal on the editors screen succeeds, focus returns to the button that was selected. After a removal, focus moves to the row that takes the removed person's place. While a save runs, **Save changes** on the menu, tags, and tidy settings screens reads "Saving…". On the editors screen, **Add editor** and the row button that was selected read "Saving…" while their request runs. A site has nothing to do.

  Consumers must: nothing.

- **The edit screen checks a saved value's length when it opens.** A text field or title whose saved value is already too long or too short now blocks **Save** from the moment the screen opens, and shows its message when the editor tries to save. Before, the check ran only after the editor typed in the field. A title the server refuses now shows a red outline. A site has nothing to do.

  Consumers must: nothing.

- **The narrow layouts and small spacing fit.** Below the `sm` breakpoint, a list toolbar's segmented filter now shows its scroll cue as a shadow at each end that has more to scroll. The cue adds no width, so a filter row that fits no longer overflows, and it fades to the segments' own fill. The focus ring on a segment draws inside the segment at that width. On the tidy settings screen at 320 pixels, each "Not yet available" row puts its description under its name. On the tags screen, the empty status line above **Add a tag** takes no space, a hyphenated tag stays on one line, and with no tags the empty state is shorter, so the tags already on your entries and **Save changes** stay in view. A media tile's badge reads "used 1" as one phrase, and the edit screen's **More actions** button draws its three dots larger. The admin stylesheet no longer ships the `min-h-5` utility, since no built-in screen uses it now.

  Consumers must: if your own admin markup uses `min-h-5`, define that class in your own stylesheet.

- **Every admin icon is drawn the same way.** The icons the admin drew by hand are now Lucide glyphs at the admin's 1.75 stroke, so the checks, warning triangles, close buttons, search fields, toolbar buttons, and help page icons match the rest of the admin. Every icon is now 12, 14, 16, 20, 24, or 32 pixels: the alt-text status marks grow from 11 to 12 pixels, the figure dialog's marks from 13 to 14, the fold chevron from 11 to 12, and the media library's missing-image mark shrinks from 28 to 24. The logo, the stone stack on the help page, and a site's own block glyphs stay as drawn. The admin stylesheet no longer ships `h-[0.6875rem]`, `w-[0.6875rem]`, or `w-[3.25rem]`, since no built-in screen uses them now, and it ships `w-13` in their place.

  Consumers must: if your own admin markup uses `h-[0.6875rem]`, `w-[0.6875rem]`, or `w-[3.25rem]`, define that class in your own stylesheet.

- **`@glw907/cairn-cms-dev` peers on a matching engine and refuses to load against one that names no dev flag.** The package's peer range on `@glw907/cairn-cms` was `*`. It is now `^0.99.0-0 || ^1.0.0-0`, and `devBackendHandle` refuses to load when the engine names no dev-backend flag, or names an empty one. Before, an engine without the flag could leave its name undefined and turn the deployed-host refusal off.

  Consumers must: install matching versions of `@glw907/cairn-cms` and `@glw907/cairn-cms-dev`.

- **A media dialog ignores Escape while its request runs.** The bulk delete, orphan purge, replace, and upload dialogs now stay open through a second Escape until the request ends. Before, a second Escape closed the dialog and hid the work in progress. Once the request ends, Escape closes it as before. Dropping an image on the media library returns focus, when the upload dialog closes, to the control that had focus at the drop. A site has nothing to do.

  Consumers must: nothing.

- **The edit screen publishes from the keyboard under zen, and Details returns focus.** With the title and action bar hidden under zen, Ctrl+Shift+S now publishes and Enter in a Details field still saves. Closing Details from **More actions** below `sm` returns focus to **More actions**. A site has nothing to do.

  Consumers must: nothing.

- **A blocked delete reads the same wherever it shows, and keeps an acronym's case.** The words an editor reads for a delete the engine refuses now come from one place, so the list, the edit screen, and the dialog agree. A noun written in capitals, such as FAQ, stays in capitals in the refusal. The server's `Cannot delete` text is unchanged. A site has nothing to do.

  Consumers must: nothing.

- **The media library handles a refused delete once, and returns focus after its dialogs.** A cancelled delete refusal no longer reopens when the page refreshes the assets. The row and slide-over **Delete** buttons and the hero picker return focus to the button that opened them, in Safari too. A late preview answer no longer changes a Replace dialog that was closed and reopened, and a signed-out session in a media dialog no longer fetches the sign-in page. The alt status in the figure control names itself with its visible words, where it relied on an `aria-label` that screen readers ignore on a plain span. A site has nothing to do.

  Consumers must: nothing.

- **The bulk delete and the orphan scan render correctly, and the edit screen's small controls grow.** The bulk delete reads "skipped. Each one" with its space, and its lists sit flush. The orphan scan's **Purge** reads as disabled when no file is chosen. The notice actions and the details close button on the edit screen are `btn-sm`, and **Sign in** tells a screen reader that it opens a new tab. A site has nothing to do.

  Consumers must: nothing.

- **The admin has one icon stroke token, `--cairn-icon-stroke`.** The admin sheet declares it at 1.75. The Lucide icon rule and the editor's fold chevron read it, so a site that wants a heavier or lighter stroke sets the one property. Both insert dialogs now draw a site's glyph the same way. A site has nothing to do.

  Consumers must: nothing.

- **The component insert form announces what it refuses.** Each "is required" message now reaches a screen reader through a polite status region as it appears, and a refused submit's alert reads "Check the fields that show an error:" and then the refused labels. A refused repeatable slot marks its empty items invalid and ties them to the message, and a refused icon field marks its group invalid. A site has nothing to do.

  Consumers must: nothing.

- **The lists, the shell, and the settings screens fix six small defects.** A create error that lands after its dialog closed shows in the list's banner and is announced. The later of a delete refusal and a late create message leads the banner, and the live region never repeats an older one. A list that empties and grows back opens on its first page, and the mobile drawer stays open when the publish-all confirm mounts. On the editors and tags screens, the buttons are named by their visible text first ("Make editor, Ada Lovelace", "Add to list, <tag>"), a repeat editors success is announced again, and only the pending button reads busy. The tags empty state is a real heading, and the toolbar's scroll shadow holds in forced colors. A nav label that ends in "items" no longer reads "items items", and a final period is dropped from the saved message. A site has nothing to do.

  Consumers must: nothing.

- **A pending save on the settings screens keeps keyboard focus and sends one request.** On the menu, tags, and tidy settings screens and on the editors row and **Add** buttons, a pending save no longer drops focus, and a second press sends nothing. Removing a menu item or a tag that isn't the last moves focus to the item that took its place. A site has nothing to do.

  Consumers must: nothing.

- **A refused settings save says why, and logs it.** A save made after someone else's reads "Someone else saved a change here after you opened this page. Reload to see it. Reloading clears your edits." and logs `commit.refused` at `warn` with `reason: 'stale'`. A save from a screen whose load couldn't read the site config has its own sentence and logs `config.unread`. Both events have rows in the log table, `debug.md`, and the troubleshooting page. A site has nothing to do.

  Consumers must: nothing.

- **The admin's request helper refuses a URL on another origin.** `sendAdminRequest` resolves the URL against the document's base URL, as `fetch` does, and rejects without sending when its origin differs from the page's, so the CSRF token can't leave the site. `postAdminAction` answers a refused origin as a failed request. Every built-in caller passes a same-origin path, so nothing an editor sees changes.

  Consumers must: nothing.

- **The package publishes its stock modules under `./stock/*`.** A site's route and style files can import the engine's stock code by path, from `@glw907/cairn-cms/stock/`. `stock/site` exports the site's composed `runtime`, its content resolver `site`, and `siteMeta`, read through the `virtual:site-config` module that `cairnManifest()` serves. It also exports `render`, `media`, `config`, `aiPosture`, `hasIslands`, and `hasHomePage(site)`, which every stock loader that serves `/` or the addresses around it asks. `stock/site`'s `site` parses the content on its first call. The directive vocabulary, the render helpers, the theme toggle, and the base style sheets ship at `stock/directives/{vocabulary,compose,banner-expiry}`, `stock/{render,theme-toggle}`, and `stock/{tokens,prose,composition}.css`. The package ships `src/lib/stock` with declaration maps, so go-to-definition opens its source. `remark-smartypants` is now an engine dependency. A site's own `src/chassis/` copies keep working. A site that switches to the stock sheets replaces `@import "../chassis/tokens.css"` in its theme sheet with `@import "tailwindcss";` and then `@import "@glw907/cairn-cms/stock/tokens.css";`, and moves its `@source` lines into the theme sheet.

  Consumers must: nothing.

- **Stock loaders serve a site's public routes.** A site's route file re-exports one under SvelteKit's name. The home route is `stock/home`, and `stock/archive`, `stock/date`, and `stock/entry-data` sit beside it. The catch-all route, the markdown twins, the archive, the RSS and JSON feeds, the sitemap, `robots.txt`, and the root layout each have a loader at `@glw907/cairn-cms/stock/<name>`, with `stock/feed-items` for the feed items. The health check, media files, the draft preview, and the param matchers are at `stock/health`, `stock/media`, `stock/preview`, and `stock/params`. The showcase drops its own `cairn-site.json` check, since `cairnManifest()` runs it, and `npm run check:shipped-source` prerenders the showcase from the installed tarball.

  Consumers must: nothing.

- **Waymark's views ship in the package under `./themes/*`.** `Home.svelte`, `ArticleView.svelte`, and `EntryRow.svelte` are published at `@glw907/cairn-cms/themes/waymark/`, and a site's `(site)/+page.svelte` can render `Home` over the stock home loader's data. With a `home` page, the home page's `<title>` and `og:title` are the site's name, so the name no longer appears twice. Waymark 1.2.4 renders the package's views, and its `theme.css` imports `@glw907/cairn-cms/themes/waymark/views.css`. Waymark, and Pennant at 1.0.3, format dates through `stock/date`.

  Consumers must: nothing.

- **A content kind can take the routing value `'custom'`, and `conceptEntryLoad` serves its pages.** Set `routing: 'custom'` when a route in the site serves the kind's pages. Its entries keep their addresses: they resolve through `byPermalink`, appear in the sitemap and the link picker, work as `cairn:` link targets, and show in the menu editor's list of pages. The catch-all route leaves them out of `entries()` and `markdownEntries()`, `entryLoad` refuses their addresses with a `cairn:` line naming the route to add, and their markdown twin answers 404. The site's route calls `conceptEntryLoad(kind, event)` from `@glw907/cairn-cms/stock/concept-entry`, which returns the catch-all's entry data, answers 404 for a missing entry, and throws a `cairn:` line when the kind's routing isn't `'custom'`. `publicRoutesConfig` is exported from `stock/public-routes`. `RoutingRule` gains `siteServed`, and each site resolver gains `siteServed(id)`. No site has to change.

  Consumers must: nothing.

- **The edit screen shows an entry's full address.** The Details panel shows an address such as `/posts/my-post` where it showed a slash and the short name, and the Change address dialog names the full new address as the author types. `EditData` gains `address`, the entry's resolved permalink, or `null` for an entry with no address.

  Consumers must: add `address` to each `EditData` value the site builds by hand, such as a test fixture.

- **The menu picker offers each page at its real address.** A page of a kind that sets a permalink is now listed at that address, where the picker offered a slash and its id. A kind with the default `/:slug` pattern sees no change.

  Consumers must: nothing.

- **`cairnManifest()` checks `cairn-site.json` when a build starts.** A record that breaks its schema stops the build with one line naming the first field at fault, and a site with no record skips the check. The schema requires `deploy.publicOrigin` to be an `https` origin and `deploy.emailFrom` to be an email address. The plugin also serves `virtual:site-config` to `stock/site` alone, with each record key exported by name. `ajv` is now an engine dependency.

  Consumers must: nothing.

- **The npm package no longer carries a `template/` directory, and the template build is removed.** The generated Waymark starter tree and its `catalog.json` are gone from the repository and the package, and nothing in the engine read them. The build that made them is gone too: `emit-template`, `bake-template`, the setup and starter overlays, and `.cairn-template.json`. A made site comes from `siteFiles`, and in this repository `scripts/build/write-site.mjs` writes one from it, in place of `write-shells.mjs`. It writes the shells and generated files, adds the owner's files and the kind's starter set with `--new`, exits 1 on a difference with `--check`, and sets the theme with `--theme`. The catalog's demo content lives in `sets/blog/`.

  Consumers must: nothing.

- **`@glw907/cairn-cms/scaffold` says what a made site holds.** The new entry exports `siteFiles`, `shellFor`, and `wranglerConfig`, with the types `SiteFile`, `SiteFileKind`, `SiteFilesOptions`, and `WranglerResources`, all `@beta`. `siteFiles(record, options)` returns every file of a made site with its kind: the shells and generated files, the owner's files, the `wrangler.jsonc` when given the Cloudflare resources, and a kind's starter set as owner's entries. The package ships `sets/` for it. A new site's `site.config.yaml` starts with no tag vocabulary. The generated files include `src/params.ts` and the preview page's server route, and the generated `.gitignore` keeps `.dev.vars.example`. The generated `app.d.ts` no longer declares `CAIRN_DEV_BACKEND` on `Cloudflare.Env`, since the request hook that read it moved into the package.

  Consumers must: nothing.

- **A site's request hook comes from the package.** A site's `src/hooks.server.ts` is now `export { handle } from '@glw907/cairn-cms/stock/hooks';`. A site that runs its own handles ahead of the guard, or passes the guard options, exports `createSiteHandle({ before, guard })` from that module instead. Both forms hold the dev gate, which moved from a site's `src/chassis/dev-gate.ts` into the package, and a default build folds the dev branch out, so no deployable Worker carries the dev package. The packaged gate reads an unset `CAIRN_DEV_CONTENT` as `repository`, where the site's gate read it as `fixtures`. `@glw907/cairn-cms-dev` is now an optional peer, which a site installs only as a dev dependency.

  Consumers must: replace the hook with either form, delete `src/chassis/dev-gate.ts`, and pass `--var CAIRN_DEV_CONTENT:fixtures` to a `wrangler dev` that relied on fixtures.

- **The dev backend refuses a host that isn't local.** Its handle refuses a request addressed to a host that isn't local, and logs `guard.refused` with `reason: dev_backend_non_local` when the flag isn't in the Worker env. Before, `CAIRN_DEV_BACKEND=1 npm run dev --host` served an owner session to any client that reached the port.

  Consumers must: nothing.

- **The admin mount comes from the package.** `@glw907/cairn-cms/stock/admin` exports `shellLoad`, `adminLoad`, and `adminActions`, and `/admin` exports `CairnAdminError`. `shellFor` writes the five `/admin` route files that use them.

  Consumers must: replace the five files under `src/routes/admin/` (the two layout files, `+error.svelte`, and the catch-all's two files) with the shells `shellFor` writes, unless the site builds its own admin.

- **The example site applies the package's migrations.** The showcase applies `AUTH_DB`'s migrations from `node_modules/@glw907/cairn-cms/migrations`, and the setup pages and the doctor's remedies recommend it.

  Consumers must: nothing.

- **`cairnManifest` lets the dev server serve an engine linked from a checkout.** Under `vite dev`, the plugin adds the engine's root to `server.fs.allow`.

  Consumers must: nothing.

- **The packaged `claude/snippets/check.yml` runs `npm run test:unit` and no longer runs on `push`.**

  Consumers must: nothing.

- **The edit page hydrates without remounting the admin.** An admin dialog's backdrop is now a `<div class="modal-backdrop">` whose button closes the dialog, where it was daisyUI's `<form method="dialog">`. An entry picker inside the edit form nested a form the HTML parser drops, so hydration failed and the admin remounted after load, replacing the top band and dropping keyboard focus from the breadcrumb. A site test that selects `form.modal-backdrop` inside an admin dialog selects `.modal-backdrop` instead.

  Consumers must: nothing.

- **`test:catalog` runs under a 600-second bound, and each card test under a 60-second one.** A hung catalog test fails by name instead of holding CI to its 40-minute limit.

  Consumers must: nothing.

- **`@glw907/cairn-cms/scaffold` writes a first `cloudflare.config.ts`.** `cloudflareConfig(record, resources)` returns the text of a made site's Cloudflare config for the `cf` CLI, and `CloudflareResources` names what it takes: the Worker, the auth D1 database, the media bucket, and an optional account id, which the config carries when given. The config declares `PUBLIC_ORIGIN`, `AUTH_DB`, `MEDIA_BUCKET`, `EMAIL`, `ASSETS`, and the `GITHUB_APP_PRIVATE_KEY_B64` secret. It writes `ANTHROPIC_API_KEY` as a comment to uncomment once that secret is set, since `cf deploy` refuses a Worker whose declared secret is unset. Both are `@beta`.

  Consumers must: nothing.

- **A site is a `cf` project, and `wranglerConfig` is gone.** `siteFiles` writes `cloudflare.config.ts` through `cloudflareConfig` in place of `wrangler.jsonc`, and `/scaffold` drops `wranglerConfig` and `WranglerResources`. A made site builds with `@sveltejs/adapter-cloudflare` 10, serves its built Worker with `vite preview`, and deploys with `cf deploy --prebuilt`. Its `package.json` pins `cf` at `1.2.0` and drops `wrangler` and `cf-typegen`. Given the Cloudflare resources, it also gains two scripts: `migrate` applies the package's migrations to the local auth database, and `migrate:remote` applies them to the live one. The generated `vite.config.ts` passes `remoteBindings: false`, `src/app.d.ts` references `.cloudflare/types/index.d.ts`, `.gitignore` ignores `.cloudflare` and every `.env` file but `.env.example`, since `vite preview` reads a local secret from one, and the deploy workflow runs `npm run migrate:remote` and `npx cf deploy --prebuilt`. The written config turns off preview addresses, and turns off the `workers.dev` address when the record's origin is the site's own domain. `cloudflareConfig` and `siteFiles` refuse an auth database id that isn't a UUID, since the `migrate` scripts carry it unquoted. A site's `record.test.ts` reads `cloudflare.config.ts` and checks both scripts' database id.

  Consumers must: replace an import of `wranglerConfig` or `WranglerResources` from `@glw907/cairn-cms/scaffold` with `cloudflareConfig` and `CloudflareResources`.

  Consumers must: move the Worker's settings from `wrangler.jsonc` into a `cloudflare.config.ts` (the `cloudflareConfig` text plus any binding the site adds), take the generated `vite.config.ts`, `src/app.d.ts`, `.gitignore`, and `.prettierignore` and the new `src/site/record.test.ts`, and delete `wrangler.jsonc`, `worker-configuration.d.ts`, and `.dev.vars.example`.

  Consumers must: in `package.json`, set `preview` to `vite preview`, delete `cf-typegen`, add `migrate` and `migrate:remote` naming the `AUTH_DB` id, move `@sveltejs/adapter-cloudflare` to `^10.0.1`, add `cf` at exactly `1.2.0`, and remove `wrangler`.

  Consumers must: in `.github/workflows/deploy.yml`, replace the two Wrangler steps with `npm run migrate:remote` and `npx cf deploy --prebuilt`, each with `CLOUDFLARE_API_TOKEN` in its environment, and set `CF_SEND_TELEMETRY: "false"` on the job, as the generated file does.

- **`cairn-media-seed` reads `cloudflare.config.ts` and seeds media with `cf`.** Without `--bucket`, the seeder in `@glw907/cairn-cms-dev` takes its bucket from the one R2 binding in `cloudflare.config.ts`, read through the loader that comes with `cf`. It no longer reads `wrangler.jsonc` or `wrangler.toml`. It writes each object with `cf r2 objects put --local`, into the local state under `.cloudflare/state` that `cf` and `vite preview` share. When the config is missing, `cf` isn't installed, or the config fails to load, the seeder prints the reason under the new condition `config.cloudflare-config-unreadable` and exits 2, naming `--bucket`. An explicit `--bucket` reads no config.

  Consumers must: run `cairn-media-seed` again where media was seeded locally before the move, since nothing reads `.wrangler/state` now.

- **`vite dev` reads the site's root `.dev.vars`.** When Vite serves the site (`vite dev`, or a Vitest run that loads its Vite config) on `@sveltejs/adapter-cloudflare` 10 or later, the `cairnManifest()` plugin copies the root `.dev.vars` to `.svelte-kit/cloudflare/.dev.vars` before the server starts, since adapter 10's dev platform proxy reads local secrets only from there. A secret such as `GITHUB_APP_PRIVATE_KEY_B64` in the root file now reaches the dev Worker env. Once that file exists, a declared secret exported only in the shell no longer reaches the dev Worker env, the same rule `vite preview` follows. With no root file, or on an adapter before 10, the plugin copies nothing and removes an earlier copy: adapter 8 deploys `.svelte-kit/cloudflare` as static assets. A build and `vite preview` copy nothing, and the plugin logs nothing from the file. The dev backend's error for the working-tree content mode under workerd now names `vite preview` and a `CAIRN_DEV_CONTENT` secret declared in an e2e build alone, in place of `wrangler dev --var`.

  Consumers must: nothing.

- **The admin docs and the engine's messages name `cf`.** Each remedy that named a Wrangler command or `wrangler.jsonc` now names `cloudflare.config.ts`, a `bindings.*` declaration, `npm run migrate:remote`, or a `cf` command: the sending domain onboards with `cf email-sending subdomains create`, a missing migration lists with `cf d1 migrations list`, the condition `config.bindings-missing` is titled `Worker bindings are missing`, and `config.migrations-missing` is titled `Auth store migrations are missing from the migrate folder`. The tidy settings screen tells a developer to replace the `ANTHROPIC_API_KEY` secret from a file with `cf workers secrets bulk-edit --file`. The admin pages follow: the GitHub App key is pushed from a file with `cf workers secrets bulk-edit`, a Workers Builds deploy runs `npm run migrate:remote && npx cf deploy --prebuilt`, and live logs stream through `cf observability tail`.

  Consumers must: nothing.

- **The packaged skills and the dev package's README name `cf`.** The skills under `skills/` teach a site's Cloudflare setup through `cloudflare.config.ts` and `cf`, where they named `wrangler.jsonc` and Wrangler commands. A hand-built site declares its bindings under `worker.env`, creates its auth database with `cf d1 create`, migrates it through the `migrate` and `migrate:remote` scripts, seeds the first owner with `cf d1 query`, and passes the GitHub App key to its first `cf deploy --prebuilt` in a `--secrets-file`. An agent sets a secret from a file with `cf workers secrets bulk-edit --file`, never with the value on a command line. The README of `@glw907/cairn-cms-dev` runs the dev admin under `vite preview` by copying the showcase's end-to-end branch of `cloudflare.config.ts`, and finds the deployable bundle under `.cloudflare/output`. Run `npx cairn guidance install` to update a site's copy of the skills.

  Consumers must: nothing.

- **`cairn pages` lists what a site draws and what cairn wrote.** `cairn pages [--json]` lists the pages and parts the site's theme offers, each stock or taken over, and every shell and generated file, each stock, taken over, edited, or missing. It compares the files with the stock index, `.cairn-stock/index.json`. A site with no index is compared with the files the installed version writes. The JSON follows `schema/cairn-pages.schema.json`, and the index follows `schema/cairn-stock-index.schema.json`. An index that can't be read stops the command under the new condition `site.index-unreadable`. The `cairn-adopt-list` and `cairn-sites-list` schemas, which no command used, are gone from the package.

  Consumers must: nothing.

- **`shellFor` and `siteFiles` write the shells of a site that took pages over.** `shellFor` from `@glw907/cairn-cms/scaffold` takes an optional third argument, `ShellOptions`, whose `takenOver` names views and parts, and `siteFiles` takes the same `takenOver` option. A shell then imports each named view or part from `#theme/<Name>.svelte`. The theme sheet's shell leaves `.cairn-stock` out of Tailwind's scan.

  Consumers must: nothing.

- **`cairn take-over` copies a theme's page or part into the site.** `cairn take-over <page>` writes the copy to `src/theme/<page>.svelte`, points each shell that uses it at the copy, and saves the stock text under `.cairn-stock/`. It refuses, and writes nothing, when a shell it would rewrite was edited or a file already sits at the copy's path.

  Consumers must: nothing.

- **`cairn changes` shows what the installed version changed in a page the site took over.** `cairn changes <page>` prints the difference between the stock text saved at take-over and the installed version's text. Your own edits to the copy aren't in it. It writes no file.

  Consumers must: nothing.

- **`cairn give-back` uses the stock page or part again.** `cairn give-back <page> [--force]` points the shells back at the package, then deletes the site's copy and its saved stock text. It refuses when the copy was edited, unless you pass `--force`, which deletes the edits. The installed version might no longer write a route whose files import the copy. In that case, the command also deletes the files cairn wrote for that route, and lists them. If any of those files was edited, the command stops with `site.shell-edited` before it writes anything, even with `--force`.

  Consumers must: nothing.

- **`cairn update` moves a site to another version of cairn, and restores it on failure.** `cairn update [<version>]` starts from a clean Git working tree and installs `@glw907/cairn-cms` and `@glw907/cairn-cms-dev` at one exact version, `latest` by default. It rewrites each shell and generated file nobody edited, and adds and deletes shells with the new version. It names each file it keeps, with the change to make by hand for an edited generated file. Then it runs the site's type check and `cairn doctor`, where a warning counts as a failure. If a step fails, it puts back the site's files and the version it started with.

  Consumers must: nothing.

- **A site installs from its lockfile with install scripts off.** A new site's `check.yml` and `deploy.yml` run `npm ci --ignore-scripts`, and its README gives the same command. A run installs exactly what `package-lock.json` lists, runs no package's install script, and fails when that file is missing or doesn't match `package.json`. `cairn update` installs with `--ignore-scripts` too, and restores a failed update the same way. If a dependency you added needs its install script, run `npm rebuild <package>` after an update, and add that command after the install step in both workflows.

  Consumers must: nothing.

- **Programs that the `cairn` CLI starts get no Cloudflare or GitHub token.** A command such as `cairn update` starts npm, Git, and Node without these variables: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_API_KEY`, `CLOUDFLARE_EMAIL`, `CF_API_TOKEN`, `CF_API_KEY`, `CF_EMAIL`, `GITHUB_TOKEN`, `GH_TOKEN`, `GITHUB_APP_PRIVATE_KEY_B64`, `CAIRN_CF_API_TOKEN`, `CAIRN_CF_READ_TOKEN`, `CAIRN_CF_SETUP_TOKEN`, and `CAIRN_GH_READ_TOKEN`. They also start without any `GIT_` variable, and without the variables that point `cf` at another host, account, or sign-in. If your `.npmrc` reads one of these, such as `GITHUB_TOKEN`, an install that needs it fails under `cairn update`.

  Consumers must: nothing.

- **`cairn update` starts npm through `node` on Windows.** It runs npm's `npm-cli.js` script. The tests only imitate Windows, and this hasn't been tried on a Windows machine.

  Consumers must: nothing.

- **The package ships a blog starter set.** `sets/blog/` holds seven sample posts, the About, Author, and Contact pages, one fragment, and one image for a new blog to start from, under CC0-1.0. The hosted catalog publishes it as `blog` 1.0.0.

  Consumers must: nothing.

- **The package holds setup's local steps.** The steps write a new site's files into a folder that holds no other project, install its packages with scripts off, build its content manifest, write its Cloudflare config, and make its first commit.

  Consumers must: nothing.

- **Survey is the third house theme.** It is a reading theme for a blog, drawn from topographic quad sheets, and it ships at `@glw907/cairn-cms/themes/survey/` with the views and parts the other house themes have. A site names it as `"theme": "survey"` in `cairn-site.json`. On a site with no `home` page, the front page opens on the site's description, sets the newest post apart, and lists the archive's first page by year, with a tag filter once that list passes 12 posts. Survey has two options. `map-detail` is `survey-sheet` (the default, with map details throughout) or `trace` (contour lines in the header only), and `ink` is `water-blue` (the default) or `revision-purple`. Its fonts, Spectral, Karla, and Monaspace Neon, are served from the package, and all three cover basic Latin. Only Spectral covers Cyrillic, so Cyrillic in menus, captions, tables, and code falls back to a system face, as Vietnamese and extended Cyrillic do everywhere. `cairn new` offers Survey for a blog, and Waymark and Pennant are unchanged.

  Consumers must: nothing.

- **`cairn update` names the right restore command.** When an update fails and can't restore the site in full, the message now says to run `npm ci --ignore-scripts`.

  Consumers must: nothing.

- **A wrong index path is refused, and a failed `cairn take-over` leaves the site as it was.** A stock index that records the wrong path for a taken-over page stops the command under `site.index-unreadable`. A take-over that fails partway puts the site's files back, so you can run it again. It names any file it couldn't put back.

  Consumers must: nothing.

- **`cairn-media-seed` starts `cf` without your tokens.** It withholds the Cloudflare and GitHub token names that the `cairn` command withholds. On Windows it runs `npx` through Node, which hasn't been tried on a Windows machine.

  Consumers must: nothing.

- **The setup module lists what it offers.** It lists the kinds, themes, options, and sample colors, and the package ships `definitions/kinds.json`.

  Consumers must: nothing.

- **Setup's terminal screens follow your terminal's settings.** They read `CAIRN_THEME`, `COLORFGBG`, `NO_COLOR`, and `CAIRN_PLAIN=1`.

  Consumers must: nothing.

- **Setup answers the Escape key after 100 ms.** Its screens can also draw links and shaded spans that wrap.

  Consumers must: nothing.

- **Setup asks the terminal for its background color.** It picks the colors for a dark or a light background with no variable set. `CAIRN_THEME` overrides the terminal's answer, and the answer overrides `COLORFGBG`. Setup doesn't ask when color is off or the terminal has 16 colors or fewer.

  Consumers must: nothing.

- **Setup's screens use a violet that is legible as text.** They also style headings, help, links, keys, and commands. On a middle-tone background their text and marks use bold, italic, and underline with no color, and the theme sample keeps the theme's colors.

  Consumers must: nothing.

- **Setup's screens share one frame.** Each has a title row, a four-part stage line, and one style of key line, and the values of their settings start in the same column.

  Consumers must: nothing.

- **Setup's Welcome screen lists its stages and needs.** The screen for a window that is too small is a callout.

  Consumers must: nothing.

- **Escape goes back one question in setup's first stage.** Your answers are kept.

  Consumers must: nothing.

- **Setup's questions use the same screen layout.** A long list scrolls.

  Consumers must: nothing.

- **Setup's Review screen fits ten account rows.** While a setting is open, the screen counts the hidden rows where there's room.

  Consumers must: nothing.

- **Setup's progress screen shows the elapsed time.** A long list of steps folds, and a wait or a failure shows in a callout.

  Consumers must: nothing.

- **Setup's screens leave a blank line under the theme sample.** The line separates the sample from its note when the window has room.

  Consumers must: nothing.

- **Setup's wording is shorter and plainer.** The Cloudflare sign-in screen names the switch to turn on, **Account API Token Provisioning**, as Cloudflare's page does.

  Consumers must: nothing.

- **Lucide is held below 1.97.0.** `@lucide/svelte` 1.97.0 exports icon paths that point at missing files, so an admin build on a fresh install failed ([lucide#5545](https://github.com/lucide-icons/lucide/issues/5545)).

  Consumers must: nothing.

- **Setup failures have their own conditions.** The condition registry gains 16 `setup.*` ids, and `cairn new` raises them when it stops. A site has nothing to do.

- **`cairn new` asks for the Cloudflare sign-in, the account, and the domain.** Its screens cover the sign-in, the account, the domain, and the site's address, and the Review screen can change the sign-in email. A site has nothing to do.

- **`cairn new` shows how a run ended.** Its screens show the live site, what setup left in place, and where a stopped setup continues. A step that waits on you shows its link and the time left. A site has nothing to do.

- **`cairn new` runs the engine's own `cf` 1.4.0.** `cf` is now a runtime dependency of the engine, and a new site pins `cf` 1.4.0. Setup runs it with one Cloudflare credential. An existing site doesn't have to change its pin. A site has nothing to do.

- **`cairn new` keeps its progress and the GitHub App's key in private files.** Both live in the site's `.cairn/` folder, and setup won't commit the site when git could take the key. A site has nothing to do.

- **`cairn new` creates the site's GitHub App from a page on your computer.** It keeps only the App's ids and private key. A site has nothing to do.

- **`cairn new` finds the domain and creates what the site needs on Cloudflare.** It refuses an address or a name that is already in use, and creates the database, the bucket, and email sending once. A site has nothing to do.

- **`cairn new` signs in to Cloudflare through `cf`.** You can instead supply a token in `CAIRN_CF_SETUP_TOKEN`, which setup checks before it creates anything. A site has nothing to do.

- **`cairn new` builds and deploys the site from your computer.** It applies the database migrations and deploys the site with its GitHub App's key. A site has nothing to do.

- **`cairn new` checks which repositories the GitHub App covers.** It makes sure the install covers only the site's empty repository, repairs one that is too wide, and takes tokens for that repository alone. A site has nothing to do.

- **`cairn new` signs the owner in.** It writes the owner's one-time sign-in link and sends the first mail from the new site. A site has nothing to do.

- **A stopped `cairn new` explains itself.** It says what happened, what setup did, what is left in place and how to remove it, and what to do. A site has nothing to do.

- **`cairn new` stores the deploy token in GitHub.** The token is a sealed secret in the site's repository. A site has nothing to do.

- **`cairn new` pushes the site to GitHub.** It pushes without saving the token and reports how the first deploy went. Programs that `cairn` starts no longer inherit `GIT_` variables from your shell. A site has nothing to do.

- **`cairn new` prepares both accounts in one run.** The Cloudflare and GitHub steps continue where they stopped when you run the command again. A site has nothing to do.

- **`cairn new` takes a new site live.** Its later steps run from the first build through the GitHub Actions deploy to the owner's sign-in. A site has nothing to do.

- **`cairn new` runs from the first question to a live site.** A run that stopped continues from where it left off. A site has nothing to do.

- **`cairn new` sets up a real site from a terminal.** Without `--dry-run`, `--plan`, or `--apply`, it needs a terminal and refuses to run through a pipe. Over SSH, only `--dry-run` runs, and `--plan` when `CAIRN_CF_SETUP_TOKEN` is set. A site has nothing to do.

- **A failed setup lists what it left in place as bullets.** Commands and the sign-in link each stay in one piece. A site has nothing to do.

- **The setup pages teach `npm create cairn-site`.** The admin pages on setup, and the packaged skills, now describe the rebuilt command, with its options and exit codes. The agent setup guide and the `cairn-setting-up-a-site` skill teach it with `--plan` and `--apply`. The tutorial starts with a local example site that needs no accounts. The README shows the admin and says what setup needs. A site has nothing to do.

- **The admin docs say where setup keeps each credential.** They also say what the deploy token can do, and how to revoke or remove each credential. A site has nothing to do.

- **`cairn --help` lists `cairn new`.** The command sets up a new site and publishes it. A site has nothing to do.

- **`vite dev` refuses to serve a site's local secrets.** The dev server answered `/.dev.vars` with the file, and any computer on the network could read it under `vite dev --host`. `cairnManifest` now adds `.dev.vars` and `.dev.vars.*` to Vite's `server.fs.deny`, beside Vite's defaults or the list the site sets, so each request gets the 403 that `.env` gets.

  Consumers must: nothing.

- **Local secrets load in a site that sets its own `outDir`.** `cairnManifest` now copies the root `.dev.vars` under the `outDir` that SvelteKit resolved. Earlier versions always copied it under `.svelte-kit`, where the adapter didn't look. The plugin also deletes the copy that an earlier version left in `.svelte-kit`.

  Consumers must: nothing.

- **A rate limiter's own `redirect()` or `error()` now reaches the response.** When the `limit` call of the limiter that `auth.rateLimit` returns throws a SvelteKit `redirect()` or `error()`, sign-in now sends that answer to the browser. Earlier versions logged `auth.rate_limit_failed` and let the request through. Any other throw still does that.

  Consumers must: nothing.

- **The guard no longer logs a preview link's token.** A deployed site that carries `CAIRN_DEV_BACKEND` refuses every request, and its `guard.refused` record held the full path, so a visit to a preview link put a working token in the log. The record's `path` now reads `/preview/*` for those requests.

  Consumers must: nothing.

- **Admin responses now send `base-uri 'none'`.** The policy on every guarded admin page is now `frame-ancestors 'none'; base-uri 'none'`, so the browser ignores the `href` of any `<base>` element on an admin page. A public page's headers are still the site's.

  Consumers must: drop any reliance on a `<base href>` in `src/app.html` for admin pages, where the browser now ignores it.

- **The live health check runs only for an owner.** `/healthz?live=1` asked GitHub for a token for anyone who called it, and those requests count toward the limits that publishing shares. It now asks only when the browser is signed in as an owner, and everyone else gets the answer that `/healthz` gives. To tell, the guard sets `event.locals.cairnEditor` on that one request outside `/admin`, or clears it when nobody is signed in. On a site behind Cloudflare Access that covers only `/admin`, an owner gets the plain answer too. `/healthz` also sends `X-Content-Type-Options: nosniff` on every answer.

  Consumers must: open `/healthz?live=1` in a browser signed in as an owner in place of any `curl` or monitor that read `githubAppToken`.

  Consumers must: serve the health check at `/healthz` to use the live check, since a health route at another address outside `/admin` no longer runs it.

  Consumers must: verify a signed credential in an `identity` resolver of your own, since the guard now also calls it on `/healthz?live=1`, where a gate that covers only `/admin` lets a visitor send any header.

- **A refused save or publish keeps the fields the author typed.** Every refusal now returns the submitted fields beside the body, as the optional `frontmatter` member of `ContentFormFailure`. The edit screen shows them in place of the stored values and leaves a cleared field empty, and after a refusal that loads a full page it also turns **Save** on. Before this, such a refusal put the stored fields back. When the repository's default branch is missing, an entry's first save or publish now refuses in the editor with a 503 and logs `commit.failed`. Before this, it answered with a 500. One case still loses the edits: publishing an existing entry without JavaScript while that branch is missing, because the page that loads afterward can't find the entry.

  Consumers must: nothing.

- **Four schemas of removed commands are gone from the package.** `cairn-health`, `cairn-health-summary`, `cairn-logs`, and `cairn-auth-check` under `schema/` described the output of `cairn health`, `cairn logs`, and `cairn auth check`, which no longer exist.

  Consumers must: remove any script or test that reads one of the four from `node_modules/@glw907/cairn-cms/schema/`.

- **`npm create cairn-site` sets up a site from an empty folder.** It installs the engine at its own version, unless the folder already has one, and runs `cairn new` with the options you give it. Its package, `create-cairn-site`, is published with every release and test snapshot, at the engine's version.

  Consumers must: nothing.

- **`cairn new --dry-run` prints the plan for a site.** It takes the setup answers as options and prints the plan as JSON, without connecting to anything. `schema/cairn-setup-plan.schema.json` describes the plan.

  Consumers must: nothing.

- **`cairn new --plan` checks the setup answers with Cloudflare.** It creates nothing and writes the plan to `.cairn/plan.json`. With `--plan` and `--apply`, setup prints one JSON event per line, which `schema/cairn-setup-event.schema.json` describes.

  Consumers must: nothing.

- **`cairn new --apply` runs an approved plan to a live site.** It prints an event for each step and for each wait on the owner. It refuses a plan that was edited, or that came from another folder or another version of the engine.

  Consumers must: nothing.

- **Setup accepts a folder that holds only empty folders.** Claude Code can leave an empty `.claude` folder, and setup used to refuse it. Setup also tells the owner to confirm the sign-in, and says that npm's later error lines can be ignored.

  Consumers must: nothing.

- **`cairn doctor` links each failure to a page that opens.** The links go to the admin docs on GitHub. The titles of two failures are clearer: "A framework dependency isn't in the supported range" and "Site-wide no-referrer policy". Setup no longer names a theme gallery that doesn't exist.

  Consumers must: nothing.

- **The docs on finding a fault match `cairn doctor`.** [Is it working?](./docs/admin/is-it-working.md) lists the checks the command runs, by the titles it prints, and no longer describes removed checks as running. The admin guide and the packaged agent guidance name the first commands to run when something looks wrong.

  Consumers must: nothing.

- **A delete or rename stops when the site changed while it ran.** The editor sees "This entry changed since you opened it. Reload and try again." and nothing is written. Before this, the delete or rename could undo a change published at the same moment. A refusal over another editor's drafts also no longer names the drafts that the editor can't open, and gives their count instead.

  Consumers must: nothing.

- **`vite dev` serves a site that installed cairn from npm.** Vite copies cairn's server code into its dependency cache, and the plugin refused to give that copy the site's config, so every page answered 500. The plugin now accepts a module in the cache's `deps_ssr` folder. No released version has the fault, and builds never had it.

  Consumers must: nothing.

## 0.99.0-rc.4

Released 2026-11-07.

<!-- release-size: minor -->

This release is the rebuild. It breaks the public surface, the platform, the content model, the sign-in
store, and the scaffold together, so a site is not upgraded in place. Start a new site from
`create-cairn-site` and carry your content and theme across, reading the sections below for every name
and behavior that changed from `0.98.0`. The sections list each break in the order a rebuilder meets
it.

Consumers must: rebuild the site from `create-cairn-site`; this release has no upgrade path from an earlier version.

### What happens at deploy

- **Every editor signs in again once.** Session ids are now stored as a SHA-256 digest, so a session row
  written before this release holds a raw id that no longer resolves. Each editor requests a new
  sign-in link after the first deploy. A script that inserts `session` rows by hand must insert the
  lowercase-hex SHA-256 of the id it hands the browser. Deploy at a 100 percent cut-over: under a
  gradual deployment a session made by one version does not resolve on the other, so editors bounce
  between signed in and signed out until the rollout finishes. Rows left from before hold a raw id and
  never match again, and `DELETE FROM session WHERE length(id) != 64` clears them early.
- **Sign-in requests are rate limited.** `createCairnAdmin` takes `auth.rateLimit` (and
  `AuthRoutesConfig.rateLimit` on the lower-level routes): a resolver keyed `login:<CF-Connecting-IP>`
  that returns a Workers rate-limit binding. A limited request answers the same `throttled` outcome as
  a repeat request for one address. With no binding the limiter is open, and a binding that throws logs
  `auth.rate_limit_failed` and lets the request through. A limited request logs `auth.rate_limited`.
  The key is capped at 64 characters, and the failure record carries the error's name and a fixed
  message, never text the limiter supplied.
- **A successful sign-in from a browser that already holds a session replaces that browser's session
  row.** Before, the old row stayed until it expired.
- **The GitHub App needs Contents read and write.** The engine mints its installation token for one
  repository with Contents write only. Grant the App Contents read and write, and set `repo` to the
  repository's current name. A stale name followed GitHub's redirect before. It now reaches a validated
  body and the mint is refused, which `/healthz?live=1` reports as `token_request_refused`.
- **A Cloudflare zone's own HSTS setting overrides the admin's `Strict-Transport-Security:
  max-age=63072000`.** Sites on older engines were seen returning their zone's value, so set the policy
  you want in the zone. `includeSubDomains` is gone from `AuthGuardConfig`, so the engine pins no
  subdomains.
- **A built site is served with `wrangler dev .svelte-kit/cloudflare/_worker.js`.** `vite preview`
  cannot run adapter 8 output, and the adapter no longer caches worker responses in `caches.default`,
  so a site that relied on that caching adds a zone Cache Rule or a `Cache-Control` of its own.
- **`/healthz` answers 503 when `ok` is false.** A non-GitHub backend reads as healthy. The scaffold's
  route sends `cache-control: no-store` on both answers, and `/healthz?live=1` mints one installation
  token to confirm GitHub accepts the key. The passing signing check reports the key's `SHA256:`
  fingerprint.

### Platform

- **The engine runs on SvelteKit 3, `@sveltejs/adapter-cloudflare` 8, `svelte` 5.57.1 or later, and
  `wrangler` 4.118 or later.** A SvelteKit 2 site cannot run it. SvelteKit 3 no longer reads
  `svelte.config.js`, so the kit options move into `sveltekit({ ... })` in `vite.config`, and the
  scaffold writes that shape. Delete the whole `csrf` block, and never set `trustedOrigins: ['*']`:
  it turns off SvelteKit's Origin check on every route, `/admin` included, and `cairn doctor` fails it.
- **SvelteKit's origin check covers every route, and the guard's own non-admin Origin check is gone,**
  with the `auth.csrf-origin-mismatch` condition, the `config.csrf-disable-missing` condition, and
  `guard.refused`'s `origin` reason. A site that sets `Referrer-Policy: no-referrer` site-wide serves
  `strict-origin-when-cross-origin` or `strict-origin` instead, since its own forms otherwise fail the
  check. A server-to-server POST with no `Content-Type`, such as a webhook, now gets SvelteKit's 403, so
  the sender sets a content type.
- **Bindings come from `cloudflare:workers`, not `event.platform`.** Delete `App.Platform` from
  `app.d.ts`, run `wrangler types`, and type bindings from its `Env`. Code that read `event.platform`
  imports `env` and `waitUntil` from `cloudflare:workers`, a handle that wrote it wraps `resolve` in
  `withEnv`, and `createD1AuditSink` takes the module's `waitUntil`. `PlatformContext` and
  `CairnEvent`'s `platform` member and `Env` parameter are gone, so write `CairnEvent` with no type
  argument.
- **`Handle` imports from `@sveltejs/kit/hooks`, and `$lib` becomes `#lib`.** Add `"imports": { "#lib":
  "./src/lib", "#lib/*": "./src/lib/*" }` to `package.json`, and move any custom `kit.alias` to a
  subpath import the same way. A test that mocks `$app/environment` to put `loadPreview` in a build
  mocks `$app/env` instead.
- **A vitest run over code that imports the engine's server modules inlines the engine** with
  `test: { server: { deps: { inline: ['@glw907/cairn-cms'] } } }`, so a test's
  `vi.mock('cloudflare:workers')` reaches the engine's own import.
- **The `cairnManifest()` plugin owns `ssr.noExternal`,** so delete the engine's line from
  `vite.config.ts`. It also defines `__CAIRN_DEV_BUILD__`, which `@glw907/cairn-cms/ambient` declares,
  so a site's own `devBuildDefine` plugin goes. It takes no `content`, `manifestPath`, or
  `siteFactsPath` option: generated files live at `src/content/.cairn/`.
- **The `cairn` command-line tool is `v2`,** and its Go module path is
  `github.com/glw907/cairn-cms/tool/v2`. `cairn doctor` replaces the `config.csrf-disable` check with
  `config.csrf-trusted-origins`, adds `config.migrations-missing` (a warning for a site whose
  migrations directory lacks a migration the package ships), and fails a `createAuthGuard({ roles })`
  call that is no longer wired: pass `{ runtime }`. The `v1` doctor recommends `checkOrigin: false`,
  which is now a build error. `tool/CHANGELOG.md` carries the detail.

### Content model and fields

- **The `:::` unit is a block.** `defineComponent` is `defineBlock`, `ComponentDef` is `BlockDef`,
  `ComponentRegistry` is `BlockRegistry`, and `ComponentContext` is `BlockContext` (a root type; `/render`
  is gone). `createRenderer({ components: registry })` is `createRenderer({ blocks })` with the array,
  `rendering: { components: registry }` is `rendering: { blocks }`, and `defineRegistry({ components })`
  is `defineRegistry({ blocks })` where a site keeps a registry of its own. `rendering.blocks` is an
  array, not read through `.defs`, `.names`, or `.get`. A scaffolded site renames
  `src/theme/markdown-components.ts` to `src/theme/markdown-blocks.ts` and its `components` export to
  `blocks`. `attributeSchema` reads through `RegisteredBlock`, not `BlockDef`. Registry and adapter
  errors say `cairn: block "..."` where they said `cairn: component "..."`, so code that matches the
  text matches the new one. The admin's controls follow: `Insert a block`, `Search blocks`, `Back to
  blocks`, and an `Edit block` control whose name stays put when it is unavailable.
- **A concept declares a plain `fields` record,** with `refine` and `behavior` beside it. Replace
  `fields: defineFieldset({ ... })` with `fields: { ... }`, drop the `defineFieldset` import, and move
  `refine` and `behavior` onto the concept. Read a concept's `fields` as the record, pass `ConceptConfig`
  the record type, and drop any `FieldsetConfig` import. `defineFieldset` and `defineBlock` throw at
  declaration for `min` over `max`, a `length` outside `min` and `max`, or a date bound that is not a
  calendar date.
- **`fields.array` takes one bag.** `fields.array(item, { label })` is `fields.array({ item, label })`,
  and `label` is required. A field's `default` takes the type of its value, and an `image`, `object`, or
  `array` field takes none. `FieldBehavior.itemLabel` is gone: set `itemLabel` on the `array` field
  descriptor.
- **Field kinds and validation.** `fields.datetime`, `fields.email`, `DatetimeField`, and `EmailField` are
  gone: use `fields.text` with a `pattern` for an address, and `fields.date` plus a text field for a
  moment. A directive attribute that was `email` or `datetime` is `text`. A `date` field refuses a value
  with a time of day. A `boolean` field, and `draft` whether or not the concept declares it, refuse a
  value that is not `true`, `false`, or empty, so `featured: "true"` and `pinned: yes` fail the build
  and the entry leaves the manifest with a `content.entry_invalid` record. A `creatable` multiselect
  keeps a value outside `options`, so code that narrowed its value to the `options` union goes.
  `'~standard'` on `Fieldset`, and `StandardInput`, are gone.
- **Frontmatter parses as YAML 1.2.** `parseMarkdown` and `serializeMarkdown` run on `yaml`, and
  `gray-matter` and `js-yaml` leave the engine. A date reads as text in any key and never as a `Date`,
  so stop passing a `Date` to `validate`: pass the `YYYY-MM-DD` string. A `---yaml` fence, an unclosed
  block, `10:30`, `0755`, `0o755`, `1_000`, `0b11`, and a `<<` merge key read differently, so write what
  you mean. A first admin save rewrites a hand-written block into single-quoted scalars. A date field
  takes the date alone, with the day from the filename when it carries one. `serializeMarkdown` is a root
  export.
- **Read-side names.** `ContentSummary.fields` is `summaryFields`. `InboundLink` and `ResolvedReference`
  are `EntryRef`, and `.summary` is `.excerpt` on an `EntryRef` and a `ManifestEntry`, so run
  `npx cairn-manifest` and commit `src/content/.cairn/index.json`. `routing: 'dated'` replaces
  `routing: 'feed'`, and `RoutingRule.inFeeds` is gone.
- **The site is indexed by `createSiteResolver(adapter, files)`,** over one `/src/content/**/*.md`
  glob, replacing `createSiteIndexes(adapter, config, globs, opts)`. Read a concept through
  `site.concept('posts')` where you read `indexes.posts`, call `site.paths()` where you called
  `site.entries()`, and `site.concept(id).adjacent(entryId)` where you called `site.adjacent`. Drop any
  `SiteIndexes` or `SiteGlobs` import and the config argument to `buildSiteDescriptors` and
  `buildSiteManifest`. `buildSiteManifest` returns `{ manifest, problems }`, so read `.manifest`.
  `validate: false` is gone. The manifest build refuses a concept `dir` outside `src/content`, a markdown
  file under no concept's `dir`, a slash at either end of a `dir`, an entry file stem that is not
  lowercase letters, digits, and single hyphens, and a `cairn:` href that names no entry. It warns on an
  unknown block directive and on a frontmatter key a concept does not declare. `cairn-manifest` prints
  one summary line and exits 1 on an invalid non-draft entry.
- **`EntryData` is typed from the site resolver.** Narrow on `data.concept` before reading a field one
  concept declares in an `entryLoad` result, or annotate the config `PublicRoutesConfig<typeof site>`. A template that typed its
  article prop as untyped `EntryData` switches to `EntryData<typeof site>`, and reads `image` behind a
  `'image' in data.entry.frontmatter` guard.
- **Schema changes to config.** `defineAdapter` declares `navLayout` inline and checks two config keys at
  the type level: correct a `summaryFields` key that is not a field of its concept and a `navLayout`
  `screen` that is neither an engine screen id nor a `content` key. `spellcheck:` is gone from
  `site.config.yaml` and now fails with "unrecognized key". `TidyConventions` drops `fixes` (a `fixes:` key in
  `site.config.yaml` is ignored), and tidy defaults to `claude-sonnet-5-5`. `editor.nav.configPath` is gone, and the site config is always
  `src/theme/site.config.yaml`. A concept id may not be `login`,
  `auth`, `editors`, `help`, `media`, `vocabulary`, `nav`, or `settings`, and each `publishActions`
  entry takes a distinct `label`.

### Rendering, media, and delivery

- **`createRenderer` takes one object and returns one `render`.** Pass `{ blocks, resolveMedia }` and call
  `render({ body, ...opts })` where you called `renderMarkdown(md, opts)`, passing `renderDocument` the
  same input. Stop reading `remarkPlugins`
  and `rehypePlugins` off the renderer, rename `resolve` to `resolveLink` on `ResolveOptions` and
  `SiteRender`, and write `render: renderer.render` in the adapter's `rendering` group. `CairnAdmin`
  takes one `rendering` prop: pass `rendering={cairn.rendering}` and drop `render`, `registry`, and
  `icons`.
- **`RendererConfig` drops `sanitizeSchema`, `unsafeDisableSanitize`, and `anchorRel`.** One pipeline path
  remains, a `<script>` is removed from every render, and the `rel` on a `target="_blank"` anchor is
  always `noopener noreferrer`. `PreviewConfig` drops `bodyClass`. `FormatCivilDateOptions` drops
  `intlOptions`.
- **`AssetConfig` is `MediaConfig` and holds `bucketBinding` alone.** Delete `publicBase`, `urlForm`,
  `maxUploadBytes`, `allowedTypes`, and `transformations`. Retire a media route mounted at a
  `publicBase` other than `/media`, and any `srcset` or `sizes` use. Call
  `createMediaResolver(media, manifest, { strict })` in that order; a strict resolver throws a
  `cairn:`-prefixed error on a hash missing from the manifest. Drop any `normalizeAssets` call and
  `ResolvedAssetConfig` import. `createPublicRoutes` takes `resolveMedia` as a resolver or `null` and no
  `assetsEnabled`. Read `runtime.media` where you read `runtime.resolvedAssets`, stop reading
  `data.mediaBase`, and drop the `urlForm` argument from `publicPath`. `media.resolver_absent` is no
  longer logged. A browser upload accepts AVIF. `cairn-media-seed` moves to `@glw907/cairn-cms-dev`, a
  dev dependency at the engine's version.
- **`/delivery` helpers.** `rssResponse`, `jsonFeedResponse`, `sitemapResponse`, `robotsResponse`, and
  `markdownResponse` are `buildRssResponse`, `buildJsonFeedResponse`, `buildSitemapResponse`,
  `buildRobotsResponse`, and `buildMarkdownResponse`. `buildSitemapResponse` throws past 50,000 URLs and
  skips `noindex` entries. `/delivery/data` is gone, `/delivery` loads under plain Node, and `CairnHead`
  imports from `@glw907/cairn-cms/public` where it imported from `/delivery/head`.
- **`loadPreview` and `loadHealth` take the event and an options bag.** The preview route calls
  `loadPreview(event, { runtime, publicRoutes })` and the health route `loadHealth(event, { runtime })`.
  `loadPreview<S>` is generic over the site resolver (`PreviewData<S>`). Run `npm run check`, because
  `vite build` does not type-check and a stale call fails only at runtime.
- **`CairnRuntime` stops copying what the adapter holds.** Read `runtime.email` in place of
  `runtime.sender`, and `render`, `icons`, and `media` from the adapter in place of `runtime.render`,
  `runtime.icons`, and `runtime.assets`. `runtime.registry` is gone.
- **A preview link lives seven days.** `PreviewTokenConfig` and the `preview` option on
  `createCairnAdmin` are gone, and it throws on a leftover `preview` key.

### Public surface

- **Each public name imports from one subpath.** The 107 re-exports are gone. `/delivery`, `/sveltekit`,
  and `/media` no longer carry the root's content-model, adapter, and backend types, and the root no
  longer carries `MediaRef`, the `NavLayout` family, `PublishActionEntry`, or `IslandRegistry`.
  `check:surface` fails any name on two subpaths.
- **The per-route factories and the preview mint pair are gone.** `createContentRoutes`,
  `createAuthRoutes`, `createEditorRoutes`, `mintPreview`, `revokePreview`, `parseManifest`, and
  `buildNewlyPublished` leave the public surface, with the `ContentRoutes`, `AuthRoutes`, `EditorRoutes`,
  `EditorRoutesConfig`, `PreviewMintOutcome`, and `PreviewRevokeOutcome` types. Mount the admin through
  `createCairnAdmin`. A rename no longer reads as a new publish.
- **Hidden names.** `createNavRoutes`, `NavRoutes`, and `NavRoutesConfig` (`/sveltekit`),
  `FormatTimestampOptions` (`/admin-toolkit`), and `EntryDataOverrides` (`/delivery`) leave the public
  surface. None is known to be imported; use `Parameters<typeof formatTimestamp>[1]` for the options.
- **What a site never mounts or calls is gone.** `/admin` exports `CairnAdmin`, `CairnAdminShell`, and
  `CsrfField`, and drops `LoginPage`, `ConfirmPage`, `ConceptList`, `CairnMediaLibrary`,
  `CairnTidySettings`, `HelpHome`, `EditPage`, `CairnHistory`, `ManageEditors`, `MarkdownEditor`,
  `EditorApi`, `TidyApi`, `ImagePlaceholderApi`, `FormatKind`, `NavTree`, `DeleteDialog`, `RenameDialog`,
  `VocabularyAdmin`, and `WelcomeView`. `/delivery` drops `buildRssFeed`, `buildJsonFeed`,
  `buildSitemap`, `buildRobots`, `composeEntryData`, and `renderJsonLdScript`; the root drops
  `formatManifest`, `verifyManifest`, `verifyReferences`, and `resolveCapability`; `/admin-toolkit` drops
  `formatTimestamp`; `/sveltekit` drops `requireEditor`, `createAdminAction`, and `AdminActionOptions`.
  Use a response helper for a feed, sitemap, or robots builder, a literal capability for
  `resolveCapability`, `requireAccess` with a rule naming `editor` for `requireEditor`, and
  `createSectionAction` for `createAdminAction`, with an access-map rule for its target.
  `createSectionAction` checks the access map on every call.
- **`IdentityRefusal` is `IdentityFailure`,** in any `IdentityResolver` you write. `RequestOutcome` is
  `LoginRequestOutcome` and has no `sent` member, and `tokensMatch` is `compareTokens`.
  `createAuthRoutes` takes `{ runtime, send }`. `ContentFormFailure.error` is a required string, with
  `field?` naming the refused field, and a form prop that also carries a success result is
  `Partial<ContentFormFailure>`. `EditData` carries one `data.flash` (`'saved'`, `'renamed'`,
  `'published'`, `'discarded'`, or `null`) in place of `saved`, `renamed`, `publishedFlash`, and
  `discardedFlash`.
- **Actions.** `createSectionAction` takes no `resolveDb` for an action with no binding.
  `tidyAction` and `dictionaryAddAction` answer 404 on a route with no `concept` param, so mount them
  only where the engine's edit view does. `actions.mediaLibraryUpload` is typed on `CairnAdminRoutes`.
  A new `./internal` export backs the `cairnManifest` plugin and is not for sites.
- **Stability tags.** Every export carries `@public`, `@beta`, or `@scaffold` in its doc comment, and
  `check:tiers` and `check:options` hold them. `TidyClient` moves to the Extension tier.

### Access and roles

- **`roles` and `access` are declared once, on the adapter.** Pass `{ runtime }` to every
  `createAuthGuard`, `devBackendHandle`, and per-route `createEditorRoutes` call, where `runtime` is
  `composeRuntime({ adapter, siteConfig })` or the site's exported runtime, and remove `roles` and
  `access` from those calls: `AuthGuardConfig.roles` and `access`, `DevBackendConfig.roles` and
  `access`, and `EditorRoutesConfig.roles` are gone. Declare them as `defineAdapter({ roles, access })`,
  reconciling any map the hooks held first, since the adapter's now governs every reader. A scaffolded
  `src/access.ts` folds into the adapter and goes.
- **The guard's public paths are exactly `/admin/login` and `/admin/auth/confirm`.** A site route under
  `/admin/auth/` that anonymous visitors must reach moves outside `/admin`. The guard clears
  `locals.cairnEditor` on those two paths.
- **Access rules name only declared roles,** and a rule naming an undeclared role fails at server start.
  A `none`-capability role named in a rule reaches that route through `canReach`, `requireAccess`, and
  `createSectionAction`; review such a rule. `canReach` no longer throws on a prototype-named target,
  and such a name takes the any-editor floor.
- **The sign-in store is one store.** `/auth-channel` with its `migrations-channel` schema,
  `createChannelDb`, `CHANNEL_SCHEMA_SQL`, `originMatches`, and `isDeployedHost` are gone, as are the 13
  `auth.channel.*` log events, `auth.channel.delivery_inline` among them, and `src/lib/log.ts` in the
  scaffold: delete it from a site scaffolded earlier. `bootstrapOwner`, `insertOwnerIfEmpty`, the
  `editor.bootstrapped` event, and the `/auth-store` subpath are gone, so delete `auth.bootstrapOwner`
  and seed the owner row before deploy if the `editor` table may be empty (`create-cairn-site` seeds its
  own). `resolveOwnerLevelRoles` leaves the root barrel, so derive owner-capability roles from your own
  role vocabulary. `deleteEditor`, `setEditorRole`, `removeOwnerIfNotLast`, `demoteOwnerIfNotLast`, and `OwnerGuardOutcome` are gone.
  A site that manages its roster outside `/admin/editors` runs its own SQL on `AUTH_DB`: trim and
  lowercase the email before it matches or writes the `editor` table, count owners inside the one
  `DELETE` (`AND (role NOT IN (...) OR (SELECT COUNT(*) FROM editor WHERE role IN (...)) > 1)`), add
  `OR ? = 1` in an `UPDATE` so the last owner can move to another owner-level role, list every role
  with owner capability, delete the person's `session` and `magic_token` rows by `email` only when the
  `DELETE` changed a row, then delete from `preview_tokens` by `editor` in a statement of its own and
  ignore a "no such table" error.
- **`auth.branding` and `AuthBranding` are gone.** `CairnAdminConfig.auth` is `{ send?, rateLimit? }`. The
  site name and sender come from the adapter's `email` group and the site config, and the login and
  confirm pages show the site config's name. To send a different name or from address, change the built
  message in a custom `auth.send`; to send no reply address, remove `replyTo` from the `email` group.
- **A role write against a database without `0001_roles.sql` fails as `auth.store-roles-unmigrated`.**
  `create-cairn-site` carries `0000_auth.sql`, `0001_roles.sql`, `0003_preview.sql`, and
  `0004_login_nonce.sql`. A migration is applied by hand with `wrangler d1 migrations apply`, since a
  Workers Builds deploy applies none.

### Logs, health, and diagnostics

- **Log events added:** `auth.link.sent` (the default Cloudflare sender, with `email` and `messageId`),
  `auth.rate_limited`, `auth.rate_limit_failed`, `content.entry_invalid`, `content.field_undeclared`,
  `entry.delete_refused`, `entry.rename_refused`, `entry.reference_check_failed`,
  `entry.prior_read_failed`, `health.failed`, and `admin.attention_failed`. `auth.access.refused` carries
  a `reason` (`no_rule`, `shadowed`, or `role`), and `admin.action.failed` carries the thrown error's
  `conditionId`. `scope` is gone from `content.entry_invalid`, so a query that filtered `scope:manifest`
  drops it. `publish.address_collided` carries `heldByConcept` and `heldById`, and a missing Turnstile
  secret logs `missing_secret`, not `invalid_input`, from `verifyTurnstile`.
- **Diagnostic conditions removed:** `config.tidy-key-missing` and `admin.login-probe-failed`, along with the
  retired `config.csrf-disable-missing` and `auth.csrf-origin-mismatch`. The registry names 23 ids.
  `cairn doctor` PASS lines print a pass title, and `cairn doctor`'s role-wiring check no longer reads
  `createAuthGuard({ roles })` as wired.
- **A log record prints as one JSON line outside Workers.** A test that spies `console` and compares an
  object stubs a Workers user agent.
- **Errors name the next step.** A thrown GitHub error keeps its operation and adds a step after the
  status, so compare its prefix and not the whole string. Config errors for `navLayout`, `defineRoles`,
  the default-branch read, and a missing `fragments` concept do the same. A local 403 for a missing access
  rule reads `No access rule for <target>. Add it to the adapter's access map.`
- **`cairn-audit` is static-only.** `cairn-audit --rendered`, `cairn-audit norms`, the `rendered` config
  section (`rendered.pages`, `rendered.allowlist`), the norms manifest with `norms:generate` and
  `norms:check`, `CAIRN_AUDIT_COOKIES`, the `check:cairn:rendered` script, and the 17 browser rules (`border-contrast`,
  `chip-ground-collision`, `container-inset-asymmetry`, `field-edge-alignment`, `focus-renders`,
  `form-font-parity`, `interactive-contrast`, the browser `list-role` (the static one stays),
  `motion-reduced-delay`, `norms-bands`, `one-filled-action`, `panel-width`, `relational-spacing`,
  `screen-anatomy`, `touch-targets`, `viewport-overflow`, and `weight-budget`) are gone; remove Playwright if the audit was its only use. A new advisory rule, `public-route-prerender`,
  flags a public route that never chooses how it renders, and `--fail-on advisory` makes an advisory fail
  the run. A leftover `rendered` key in `cairn-audit.config.json` is ignored.
- **`radius-scale` and the three retired-patch arms of `stock-default-hazards` now fail `cairn-audit`.**
  They reported at advisory tier through `0.98.0`. A bare, fixed, or arbitrary `rounded-*` class, and
  `bg-neutral`, `bg-primary/10`, or `shadow-none` on a `btn`, are error-tier findings, so the default exit
  code is 1 until they are fixed. The rule messages no longer name a promotion version.

### Editor and admin behavior

- **The admin's words follow the ruled vocabulary.** An editor sees entry and entries, **Publish all**,
  **Change address**, **Unpublished changes**, **Restore as draft**, **Apply default alt to entries**,
  lead image, and **Upload image**. A test that quotes a renamed label changes. A settings conflict reads
  `Someone else changed these settings.`, a failed sign-in link reads `That sign-in link didn’t work` on
  both pages, and the sign-in email has a new layout with a **Sign in** button.
- **Saves keep the writing.** A refused settings form keeps what was typed, and a refused save points at
  its field. A failed save or publish applies in place and leaves the editor's text alone. A save always
  reads the prior file, so a stale or forged `new=1` cannot drop undeclared keys, and a failed prior read
  answers 503 and logs `entry.prior_read_failed`. A save keeps every collapsed repeatable row and every
  frontmatter key the fieldset does not declare. A rename onto a live entry's address, and a publish onto
  one, is refused. Rename answers 503, not 409, when it cannot verify references or includes, so a handler
  keyed on 409 expects 503. Every write to the default branch from an earlier snapshot is head-guarded,
  so publish can answer the calm conflict.
- **The admin's publish message no longer claims a rebuild is running.** After a publish it reads "Published. The live site shows this change once the site rebuilds.", because the admin cannot see a rebuild.
- **Controls.** A list row's delete confirms. The edit screen hides Tidy when no key is bound. Text fields
  warn about length through `setCustomValidity` and never cut a paste, so a test selecting `minlength` or
  `maxlength` selects `:invalid`. The media tile's checkbox is `aria-hidden` with `tabindex="-1"`, so a
  test finds the input under the option. Discard and Rename disable submit in flight. Help's
  getting-started list uses `.start-steps` and `.start-step`. The shipped admin stylesheet gains `mb-8`
  and `mt-0`, and `EmptyState` renders an `h1`.
- **The dev backend serves your own content,** and `seedContent` is gone: pass `content: 'fixtures'`
  when it runs under `wrangler dev`. `content: 'empty'` serves an empty site, selected in the showcase by
  `CAIRN_DEV_CONTENT`. `devBackendHandle` refuses a request to a deployed host. Dev start leaves
  `index.json` untouched when a published entry goes invalid, while `cairn-manifest` still writes.
- **Defensive fixes.** `scanBody` reads a raw-HTML `href` or `src` attribute by attribute,
  `repointMediaRef` and `fillAltForHash` handle a leading BOM, `slugify` strips accents, and
  `resolveReferences` skips a draft target, so a template that read a draft target from the resolved map
  guards for the absent key. Where-used, safe delete, replace, and manifest verification read an image
  nested in an object or array: regenerate with `npx cairn-manifest` and commit it, or a site declaring
  such an image fails its build. A site calling `verifyManifest` passes its adapter as the third
  argument.

### Security

- Every admin response carries `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: strict-origin`,
  and the shell's theme and sidebar cookies carry `Secure` over HTTPS.
- The admin guard screens the same requests SvelteKit 3's check does, so a same-site `fetch` to a
  site-authored `/admin` endpoint that posts no body or an untyped one sends `X-Cairn-CSRF`.
- The logout redirect re-checks `locals.cairnIdentity.logoutUrl`. A minted installation token is scoped
  to one repository and Contents write.

### Tooling, scaffold, and guidance

- **Skills and guidance.** The four packaged skills have new names and rebuilt references: run
  `npx cairn-guidance install`, which removes the old skill directories when their files are unedited and
  names any it keeps (`--dry-run` previews). Rewrite a project instruction of your own that names an old
  skill. The developer docs tracks under `docs/` are gone: read upgrade steps from
  `node_modules/@glw907/cairn-cms/MIGRATION-NOTES.md` and a JSON schema from
  `node_modules/@glw907/cairn-cms/schema/`. The packaged Stop hook exits 2 on a finding and ends on
  `stop_hook_active`, and it moved with the DaisyUI tooling text to the `adopt-cairn.md` reference's
  "Agent tooling" section, so replace the hook command in `.claude/settings.json`. `cairn-guidance
  check --strict` needs every FIX line fixed.
- **`create-cairn-site`.** The scaffold ships no `/styleguide` and no signups demo, provisions one
  database, and gains an admin error page, a `cf-typegen` script, a `CLAUDE.md` and `README.md` with
  aliases, commands, and a make-it-yours reference, and a home intro that reads `description` from
  `site.config.yaml`. The setup writes the site's real origin to every prerendered file, validates the
  origin before writing it, and restores it when a cutover fails. The closing block names
  `github.com/settings/installations`. The tool and the template build at `--logLevel warn`.
- **`create-cairn-site` and Workers Builds.**
  - **A site whose owner skips the domain is offered Workers Builds in the same run, and each closing block says whether a publish deploys.** `create-cairn-site` no longer stops at the live block when the domain is declined. Every closing block states whether a publish from the admin reaches the live site, and "This site is set up end to end." prints only once Workers Builds is connected. A successful build prints one line, and the full output prints only when the build fails.
  - **Connecting a domain or turning on email after Workers Builds commits the change and lets Builds deploy it.** On a site connected to Workers Builds, `create-cairn-site` no longer builds or deploys from your machine: the domain and email chapters commit `wrangler.jsonc` and `src/theme/cairn.config.ts` to the repository and watch the Builds deploy of that commit. A re-run at either Builds step asks the domain question again when no domain is connected.
  - **The email offer no longer ends at Workers Builds.** A site whose owner declined email sign-in is asked again on a later run, before or after Builds is connected.
  - **`--yes` no longer skips Workers Builds after an email decline.** An unattended run connects Builds whether or not it declined email.
  - **The setup tool refuses to commit over repository edits to its two config files.** Before a domain or email commit on a Builds site, it compares the repository's `wrangler.jsonc` and `src/theme/cairn.config.ts` with the checkout's, ignoring the values the tool writes, and stops with a `git pull` step when anything else differs.
  - **The Builds commit path checks first and waits for the deploy to start.** Before it commits a domain or email change, the setup tool reads the Builds API with your token, so a token without the Workers Builds permission stops at the token step instead of after the commit. It then waits up to two minutes for the push build to appear, reuses that build on a re-run instead of starting a second, drops its saved token when it parks for a sign-in, and strips control characters from a failed build's log tail before printing it. A read that fails mid-reconcile now stops the commit.
  - **The first deploy no longer replaces a Worker, database, or bucket that already carries the site's name.** Before it builds, `create-cairn-site` reads the chosen Cloudflare account for a Worker named for the site, a `-auth` D1 database, and a `-media` R2 bucket, and stops with `resource-names-taken` when any exists, naming each one and pointing to `--name`; a read that fails stops with `resource-names-check-failed`, a `wrangler.jsonc` that names other resources, or carries a `database_id`, a bucket `jurisdiction`, a `preview_` key on a database or bucket binding, or an `env` block, stops with `resource-names-mismatch`, and a resume of the site's interrupted first deploy accepts only the resources that deploy created. The check runs again just before the first deploy. `--sign-in` now seeds the saved Cloudflare account, and stops when the record has none.
  - **The email setup states what onboarding does to the domain's DMARC record.** `create-cairn-site` reads the zone's `_dmarc` record before it onboards Email Sending: with none, the prompt and the closing message say onboarding adds a domain-wide `p=reject` policy, and with one, they name its `p=` value and say onboarding leaves it unchanged. The closing message no longer claims the record stays after Email Sending is turned off.
  - **Workers Builds deploys with a narrow token of its own.** `create-cairn-site --connect` now asks for a second token with Workers Scripts, D1, and Workers R2 Storage at edit, registers it once per Cloudflare account as `cairn-build`, and reuses it for later sites. The setup token no longer becomes the build token. An unattended run reads `CAIRN_CF_BUILD_TOKEN`. `build-token-missing` stops it when neither a registration nor the variable exists, and `build-token-invalid` stops any run whose deploy token Cloudflare refuses.
- **Setup reports a site live when only this computer's resolver is behind.** When the authoritative nameservers serve the domain and a pinned HTTPS check finds the site, setup reports it live and prints one line that the resolver may take up to 30 minutes to see it.
- **A release candidate now publishes to the hidden `gate` dist-tag and reaches `next` only after it passes the release gate.** A candidate no longer moves `next` on its own: the gate run promotes it, and promotion also moves `create-cairn-site@latest` to the passed candidate until a stable supersedes it.
- **Publishing now runs only from a published GitHub release, with npm provenance.** The maintainers verify each publish with `scripts/release/verify.mjs`.
- **Breaking changes now require a minor version from these candidates on.** `check:version` refuses a patch that carries an actionable `Consumers must:` line.
- **`@glw907/cairn-cms-dev` publishes built output.** `scripts/checks/api-surface.md` ships in the package.

### Dependencies

- The engine takes every minor and patch through the 2026-11-07 sweep, and the peer ranges do not
  move. The scaffold takes `wrangler` `^4.158.0`, `@sveltejs/kit` `^3.1.1`, `svelte` `^5.57.3`, `vite`
  `^8.3.6`, and `daisyui` `^5.7.50`. It pins `tailwindcss` and every `@tailwindcss/*` package at
  exactly `4.3.3`, because tailwindcss 4.3.4 and 4.3.5 compile daisyUI's `.join` rule to a selector
  that lightningcss rejects, and the build fails. Wrangler 4.148 gains ambient `*.txt`, `*.html`,
  `*.sql`, `*.bin`, and `*.wasm` module declarations in a regenerated `worker-configuration.d.ts`. `gray-matter` and `js-yaml` leave the
  engine's dependencies.
- The engine and the scaffold take vitest 5. The engine's test tooling moves `vitest`,
  `@vitest/browser`, and `@vitest/browser-playwright` to `^5.1.0`, and the scaffold's `vitest` range
  is `^5.1.0`. `@vitest/browser` and `@vitest/browser-playwright` each peer on one exact `vitest`
  version, so a site that adds them installs the same version of all three.

## 0.98.0

The changelog from this version back lives in the tag:
https://github.com/glw907/cairn-cms/blob/v0.98.0/CHANGELOG.md

The detail of `## Unreleased` before it was consolidated sits in no tag. Read it at commit
`c074feff5d32ad790bbf1272c0c41dfacccc1258`:
https://github.com/glw907/cairn-cms/blob/c074feff5d32ad790bbf1272c0c41dfacccc1258/CHANGELOG.md

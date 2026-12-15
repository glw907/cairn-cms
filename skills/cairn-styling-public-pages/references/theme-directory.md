# What a theme directory holds

Contents: the two directories, the contract's paths, the manifest, a catalog release, the directive
seam, the contract data file, the tokens build, the lay-in, see also.

A site's files and its theme's files sit in separate directories. `src/site/` holds the site:
`cairn.config.ts`, `site-config.ts`, `site.config.yaml`, `theme-options.css`, and `overrides.css`,
reached by `#site`. `vite.config.ts` reads `src/site/cairn.config.ts` by path. `src/theme/` holds
the theme, reached by `#theme`.

Each house theme, Waymark and Pennant, lives in `src/lib/themes/<id>/` and ships at
`@glw907/cairn-cms/themes/<id>/`. A site that uses it names it in `cairn-site.json`'s `theme` key,
and its `src/theme/` holds shells: small files that import the theme's packaged files. The
showcase's `src/theme/` is that set of shells. `scripts/build/write-shells.mjs` writes them, and
`node scripts/build/write-shells.mjs <siteDir> --theme <id>` switches a site to another house theme.
To change a house theme, edit `src/lib/themes/<id>/` and run `npm run package`.

A theme outside the package, such as a test fixture, is a directory laid into a site's
`src/theme/`. A scaffolded site has no theme directory of its own, and its `src/theme/` is the
working copy.

## The contract's paths

Paths are relative to the theme directory. The contract requires these:

| Path | Holds |
|---|---|
| `cairn-theme.json` | The manifest. |
| `tokens/tokens.json` | The values, as tokens in the Design Tokens Community Group (DTCG) format. |
| `tokens/resolver.json` | The resolver that names the token groups, the color modes, and the options. |
| `tokens/tokens.css` | The built sheet: the two daisyUI blocks, the `@theme` scale, and the unlayered rules. |
| `theme.css` | The theme's entry sheet. It imports `tailwindcss`, then `@glw907/cairn-cms/stock/tokens.css`, then `fonts/fonts.css`, then `tokens/tokens.css`, and holds the rules written by hand. A packaged theme imports the stock sheet by relative path, `../../stock/tokens.css`, and also imports `./views.css`. A laid-in theme's sheet also carries the site's two `@source` lines: one that leaves `.claude/` out of the build, and one that names the theme folder, which a site may gitignore. A packaged theme's sheet imports its `views.css`, whose one `@source` line names the theme's folder. The site's `src/theme/theme.css` shell imports that sheet and carries the `@source` line that leaves `.claude/` out. |
| `modes/light.css`, `modes/dark.css` | The built sheets that pin the no-cookie color mode. |
| `site.css` | The theme's chrome rules. The site layout, the error page, and the editor preview link it with `theme.css`. |
| `components/SiteHeader.svelte`, `SiteFooter.svelte`, `ArticleView.svelte`, `EntryRow.svelte` | The four components the routes import. `SiteHeader` and `SiteFooter` read `page.data` (site name, resolved nav) and never import site config. |
| `directives/renderers.ts` | The directive seam, below. |
| `icons.ts` | The icon set the adapter and the directives use. |
| `fonts/fonts.css` | The `@font-face` rules for the theme's faces. |

A packaged theme keeps these four components at its folder's root, not under `components/`. Beside
them sit its views, one for each page a route renders: `Home.svelte` for the home route,
`ArticleView.svelte` for an entry page, `Archive.svelte` for an archive page at `/archive/[page]`, and
`Layout.svelte` and `Error.svelte` for the `(site)` layout and the root error page. The preview page
at `/preview/[token]` draws `ArticleView` with `preview` set, under the engine's preview banner. Each
of those routes is a shell that imports its view from the package. The theme check accepts this
layout for a packaged theme. A site on a house theme holds no component in `src/theme/`, since every
route imports its view from the package.

`Layout.svelte` and `Error.svelte` each take `sheets`, the stylesheet hrefs to link in cascade order,
and an optional `parts` prop that names a `SiteHeader` or `SiteFooter` component to draw in place of
the theme's. A part left out keeps the theme's. A view imports no sheet: the route passes the hrefs
its `?url` imports resolve, so the site's Tailwind entry stays the one sheet entry.

`Home.svelte`, `ArticleView.svelte`, and `Archive.svelte` each take an optional `parts` prop that
names an `EntryRow` component to render each listed entry in place of the theme's. `Home` takes
`data`, which the `load` function from `@glw907/cairn-cms/stock/home` returns. When the site has a
page whose id is `home`, the data is that page. Otherwise it is archive page one. `Archive` takes the
data `archivePageLoad` returns, from `@glw907/cairn-cms/stock/archive-page`.

The archive's numbering depends on the `home` page. When the site has one, the archive starts at
`/archive/1`, and page two's Newer link goes there. When it has none, `/` serves as archive page one,
and page two's Newer link goes to `/`.

`ArticleView` takes one optional prop, `home`, that marks the page as the site's home page. Its type,
`HomeData`, is exported from `@glw907/cairn-cms/stock/home` and holds `posts` (the entries
`EntryRow` renders, newest first), `archiveUrl`, and `before` and `after`, the two halves of the
rendered body. With `home`, the component renders `before`, a "Latest news" list of `posts` through
`EntryRow` with a link to `archiveUrl`, then `after`, and it advertises no markdown-twin link. An empty
`posts` renders neither the heading nor the link. Without `home` it renders the body whole. Pennant's
`ArticleView` departs from this: given `home`, it renders the theme's `Home` view over the same data.
A preview of the `home` page then matches `/`. A theme that doesn't declare `home` renders the home
page as an ordinary page with no list. The contract data file lists only paths and tokens, so the prop
does not appear in it.

The contract also allows these, and a theme needs one only when its files use it:

- `options/*/*.css`, the built sheets for each option value.
- `components/**` and `directives/**`, which cover the island registry and a component's helpers. The registry is `directives/islands/registry.ts`, a map from directive name to component. The adapter registers it, and the root layout imports it directly so the client never loads the adapter.
- `fonts/*.woff2`, the font files `fonts.css` names.
- `screenshots/**`, the catalog images the manifest names. The viewer's headless mode makes them, as [Checking a theme](checking-a-theme.md#the-viewer) shows, and the lay-in leaves them out of a site's copy.
- `**/*.test.ts`, the theme's tests, which lay in with it.

`theme-names.ts` is generated, not written by hand. A `.ts` or `.svelte` file in the theme imports a
stock helper by its published path, such as `@glw907/cairn-cms/stock/theme-toggle` for the theme
toggle. `theme.css` imports the stock sheet the same way, as `@glw907/cairn-cms/stock/tokens.css`.
Each house theme's header passes `colorModeToggle` from `@glw907/cairn-cms/stock/theme-toggle` to
the toggle functions and has no `theme-names.ts`. Any theme whose blocks are named `light` and
`dark` can do the same. A packaged theme imports the same helpers by relative path. When you copy
one of its views into a site, change those imports to the published paths.

## The manifest

`cairn-theme.json` names the theme and the contract it targets. `schema/cairn-theme-1.schema.json`
is its schema, and the tokens build validates the manifest against it.

| Field | Required | Holds |
|---|---|---|
| `id` | Yes | The directory name. |
| `name` | Yes | The theme's display name. |
| `description` | Yes | A summary of at most 60 characters. |
| `version`, `license`, `author` | Yes | The theme's release and attribution. |
| `engine` | Yes | The engine versions the theme works with, as `>=1.2.0` or `>=1.2.0 <2.0.0` and no other form. State the minimum. While the engine is a prerelease, `>=0.99.0-0` admits every prerelease of 0.99.0. |
| `kinds` | Yes | One to five kinds of site the theme suits, from `blog`, `portfolio`, `docs`, `landing`, and `organization`. The first is the kind it was designed for. |
| `notes` | Yes | One line, at most 200 characters, on what this version changed. |
| `contract` | Yes | The contract version, `1`. |
| `colorModes` | Yes | The daisyUI names of the two color-mode blocks. Every theme sets `light` and `dark`. |
| `options` | Yes | Zero to four choices an owner makes. |
| `menus` | No | The names of the menus the theme shows, as `site.config.yaml` keys them under `menus`. |
| `features` | No | The features whose views the theme styles. |
| `summary` | No | A few sentences, at most 300 characters, for the theme's catalog page. |
| `repository` | No | The URL of the theme's source. |
| `fonts` | No | Each face, with its license, source, and files. |
| `screenshots` | No | Each image, with its `path` and what it `shows`. A listed image that is missing fails the theme check's `paths-required` rule. |
| `derivedFrom` | No | The design system the theme was built from, as a `repository` and a `commit`. |

Each option has a `key`, a `label`, two to eight `values`, and a `default`. An option key is a
contract. The schema notes that a later update or switch matches options by key, so renaming or
removing one breaks a theme that already uses it.

`engine` is checked twice. The schema accepts only the two forms, and the theme check's
`engine-range` rule fails when the range doesn't admit the engine version in the repository's
`package.json`. `kinds` takes its ids from `definitions/kinds.json`, which also holds each kind's label and
description. `features` takes its ids from `definitions/features.json`, which lists none yet.

## A catalog release

The hosted catalog publishes the themes that `scripts/catalog/publish.mjs` finds under `themes/` in
the cairn-cms repository. The house themes now live in `src/lib/themes/`, so until the catalog
reads that folder, it publishes no theme release. A theme's
release is its manifest's `version`. When `main` holds a version the catalog does not list, the
`catalog` workflow publishes it: the archive, a card image, the screenshots, and the theme's demo
site. The release's catalog entry takes its `notes` and its other fields from the manifest. A new
theme's demo site needs a one-time setup by a cairn-cms maintainer.

A release path is written once and never replaced. A changed file reaches the catalog only under a
new `version`, and the `catalog` workflow on `main` skips a change that keeps the old one. A release
needs:

- At least one screenshot. The first is the card's source and must be exactly 3:2, such as 1440 by
  960. The card is a 720 by 480 WebP of at most 100 KB.
- An archive of at most 8 MiB. Under a `theme/` root it holds the files the lay-in puts in `src/theme/`,
  `theme-names.ts` included. It also holds `app-html-block.html`, the lines the lay-in writes between
  the markers in `src/app.html`.
- A passing theme check.

## The directive seam

The package owns the directive vocabulary: the standard directives in
`@glw907/cairn-cms/stock/directives/vocabulary` and their class names in the package's
`src/lib/stock/directives/classes.json`. It also owns `composeBlocks`, from
`@glw907/cairn-cms/stock/directives/compose`, a function the adapter calls as `composeBlocks(icons, renderers)`. A theme's `directives/renderers.ts` exports a
`renderers` map from a directive name to a `build` function, and each entry replaces how that
directive renders. A theme cannot add, drop, or rename a directive, so the fields and slots an editor
fills never depend on the theme. A renderer changes only the markup a directive produces. A key
outside the vocabulary throws at build time.
Waymark's map is empty, so every directive renders with the chassis markup.

## The contract data file

`schema/cairn-theme-contract-1.json` is the contract as data. Its `paths` block holds three lists:
`required`, `allowed`, and `generated`. The generated list holds `theme-names.ts`, which the lay-in
writes into the site's `src/theme/`.

Its `tokens` block holds two lists. `required` names the custom properties a theme's built sheets
declare in each color mode and each option value. They cover the faces, the type steps from
`--text-step--2` to `--text-step-5`, the spacing, leading, and tracking scales, the measures, the
colors, and the roles `--cairn-eyebrow-case`, `--cairn-scroll-cue`, `--cairn-shadow`, and the
`--cairn-cta-*` set. `chassisOnly` names the properties the engine, the chassis, or daisyUI supply,
each with its reason. A chassis or engine default never counts as the theme's definition.

## The tokens build

`node scripts/theme/build-tokens.mjs <themeDir>` validates the manifest. It then validates
`tokens/tokens.json` and `tokens/resolver.json` against the DTCG 2025.10 schema vendored in
`schema/dtcg/2025.10/`. It writes `tokens/tokens.css`, `modes/light.css`, `modes/dark.css`, and, when
the theme has options, `options/<key>/<value>.css`. The command
`node scripts/theme/build-tokens.mjs <themeDir> --check` writes nothing and exits 1 when a
built file is stale. The built files begin with a comment that says not to edit them.

The build ships in the cairn-cms repository, not in a scaffolded site. A scaffolded site edits
`src/theme/tokens/tokens.css` directly, and a site that does leaves `tokens/tokens.json` as the
theme's original source. In the repository, edit the theme's `tokens/tokens.json` and run the
tokens build. For a theme the package holds, then run `npm run package`. For any other theme, lay it
in with `node scripts/theme/roots.mjs <siteDir> <id>`. [Retheme by tokens](retheme-by-tokens.md)
shows where each token lands.

## The lay-in

`node scripts/theme/lay-in.mjs <themeDir> <siteDir>` replaces `<siteDir>/src/theme/` with the
theme directory minus `screenshots/`. It then writes `src/theme/theme-names.ts` from the manifest's
`colorModes`, and the cookie regex in `src/app.html` between its two marker comments. The refusals
include a theme directory with no `cairn-theme.json`, a site directory with no `package.json`, and a
theme directory that overlaps `<siteDir>/src/theme/`. The lay-in can also throw after it replaces
`src/theme/`, when `src/app.html` has no marker comment or a `colorModes` name is invalid. In the
cairn-cms repository, `node scripts/theme/roots.mjs <siteDir> <id>` sets a site's theme. For a theme
the package holds, it writes the `theme` key in `cairn-site.json` and the shells, which it reads
from the built package, so run `npm run package` first. For any other theme, it lays the theme in.

## See also

- [Retheme by tokens](retheme-by-tokens.md) covers where each token lands and how to change a brand.
- [Theme starter](theme-starter.md) holds a complete daisyUI block to start a theme from.
- [Checking a theme](checking-a-theme.md) covers the theme check, which tests a theme against this contract. It also covers the viewer and the audit rules the check runs.

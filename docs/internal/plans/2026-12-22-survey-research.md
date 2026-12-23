# Research for the `survey` spec

The evidence behind `2026-12-22-survey-spec.md`, measured on 2026-12-22 on pavilion at `origin/main`,
`142334062ddac916ceab8e3caa03d83754b0dd02`. A probe ran on a copy of the worktree outside the repository, under
`~/.cache/cairn-tmp`, with a throwaway `src/lib/themes/survey` made from Waymark's folder, Survey's colors, and the two
options. The copy is deleted. Section numbers are what the spec cites.

## 1. Rulings and where each binds

| Ruling | Source | Binds |
| --- | --- | --- |
| "One stop for you: merging a theme publishes its demo automatically. I'd build Survey on a branch and show you its pages beside the mockups. Nothing goes public until you approve." | Told to Geoff, 2026-12-22, before his go | No pull request holds the theme before `survey-look` merges |
| "No, you can write it up and start the chain. The goal is an uninterupted overnight run." | Geoff, 2026-12-22 | Show tasks to the look page, and no question |
| Mockup A for home; water blue and revision purple; the collar carries the site name and footer links only; no index rail | Geoff, 2026-11-09, the G3 design | The views and the `ink` option |
| "Trace drops the right things, though the difference is subtle at a glance." | The G3 design, "Decisions from the brainstorm" | The `map-detail` option |
| The description becomes the large headline, with no second line | The design he approved, 2026-12-22 | `Home.svelte` |
| Color modes are `light` and `dark` | Record 0009 | The tokens |
| A theme draws its own views, reached through shells | Records 0010 and 0019 | The folder's shape |

## 2. Searches

### 2.1 Every file that names Pennant

`git grep -il pennant origin/main | wc -l` prints 75. Of those, 12 are under `docs/internal/plans/` or
`docs/internal/record/`, which are history, and 17 are in `src/lib/themes/pennant/` itself. The other 46:

| File | Disposition |
| --- | --- |
| `src/lib/scaffold/shell.ts` | `survey-chrome`: `THEMES` (line 41) gains `survey` |
| `scripts/checks/api-surface.md` | Each scratch task that changes an export, by `npm run check:surface -- --update` |
| `scripts/checks/check-surface-leaks.json` | `survey-chrome`: two `ConceptEntryData` rows, for `ArticleView.svelte` and `Home.svelte` (section 5.6) |
| `scripts/checks/check-leaks.mjs` | `survey-chrome`: one `CLASS_EXCEPTIONS` row (section 5.6) |
| `scripts/checks/check-self-use-allowlist.json` | Dismissed unless a survey module exports a name nothing uses; `check:self-use` exited 0 on the probe |
| `scripts/checks/gate-table.json` | `survey-suite`: a `src/lib/themes/survey/` row that names `survey-visual.spec.ts`, and that spec in the `scaffold` row |
| `.github/workflows/e2e.yml` | `survey-suite`: the regenerate step's spec list and the commit step's folder list |
| `examples/showcase/playwright.config.ts` | `survey-suite`: a fourth server, on `E2E_PORT + 6` |
| `examples/showcase/e2e/pennant-visual.spec.ts` | `survey-suite`: the pattern for `survey-visual.spec.ts` |
| `examples/showcase/e2e/pennant-copy.mjs` | Dismissed: it copies the showcase and names no theme but in prose. The fourth server runs it |
| `examples/showcase/scaffold-exceptions.json` | Dismissed: with `survey-visual.spec.ts` added, `write-site.mjs examples/showcase --check` still exits 0 |
| `scripts/theme/check.test.mjs` | `survey-chrome`: Survey passes each rule but `render`, with eight fully measured states |
| `src/tests/unit/scaffold-shell.test.ts`, `scaffold-site-files.test.ts`, `write-site.test.ts`, `cli-take-over.test.ts` | `survey-suite`: each theme list gains `survey` |
| `src/tests/component/theme-chrome-parts.test.ts`, `theme-page-parts.test.ts` | `survey-suite`: Survey's views join each `VIEWS` list |
| `src/tests/unit/gate-tier.test.ts`, `check-leaks.test.ts` | `survey-suite`: one case each |
| `skills/cairn-styling-public-pages/references/theme-directory.md` | `survey-suite`: line 11 names the house themes |
| `CHANGELOG.md`, `MIGRATION-NOTES.md` | `survey-land` |
| `BACKLOG.md`, `BACKLOG-ARCHIVE.md`, `docs/STATUS.md` | The closeout |
| `src/tests/fixtures/scaffold/shells-without-take-overs.json` | Dismissed: it pins the shells as they stood before take-overs |
| `src/tests/unit/themes/pennant-*.test.ts` (3) | Dismissed: Pennant's own helpers. `survey-home` adds `survey-date.test.ts` beside them |
| `scripts/catalog/index.test.mjs`, `publish.test.mjs`, `fixtures/index/live-release-shaped.json` | Dismissed: an old index's shape and a scratch root. `npm run test:catalog` passed 139 of 139 with a third theme in the folder |
| `scripts/theme/viewer-headless.test.mjs`, `viewer-interactive.test.mjs`, `viewer-no-account.test.mjs` | Dismissed: each needs one theme with options, and Pennant is it |
| `scripts/lab/theme-fixture.mjs` | Dismissed: it proves a theme switch, and two packaged themes prove it |
| `scripts/theme/fixtures/options-theme/icons.ts`, `fixtures/pennant-home-before.json` | Dismissed: a comment, and Pennant's own fixture |
| `src/lib/scaffold/owner.ts`, `examples/showcase/src/site/cairn.config.ts` | Dismissed: a comment on Pennant's header button, true still |
| `src/lib/stock/prose.css`, `src/lib/themes/waymark/icons.ts`, `src/lib/admin/spellcheck-assets/dictionary-en-us.txt` | Dismissed: the English word |
| `docs/decisions/0009-fixed-color-mode-names.md`, `docs/internal/engine-rulings.md` | Dismissed: history |

### 2.2 Files the running chain changes

`git diff --name-only origin/main...origin/worktree-update-files` prints 20 paths, in `src/lib/cli/`,
`src/lib/scaffold/generated.ts`, `src/lib/diagnostics/conditions.ts`, `docs/admin/is-it-working.md`, two showcase files,
and five tests (`cli-update`, `conditions`, `site-copies`, two help fixtures). `site-ci`'s `Files:` line names `test.yml`, the
`cairn-build` skill, and the durable gotchas. No task here writes one of those, so no `Hold:` line is needed. #461 stands at 1,111 added
and 169 deleted lines, over the 400-line cap, so it will wait for Geoff in the morning, and `site-ci` waits behind it.

## 3. What went stale in the G3 design

The brief names five stale facts, and each checks out. Three more turned up:

- "Survey's hex colors become DTCG color objects": still right, and an untyped `"dashed"` or `"solid"` is refused. The
  DTCG schema reads the bare word as a stroke style, so the token needs `"$type": "strokeStyle"` (section 5.1).
- "The home and archive markup is cairn's": the theme now draws both, so nothing fights another sheet.
- #412 is wider than filed. The backlog item names the light value with no cookie. The probe also found that an explicit
  dark cookie loses, since `:root[data-theme="dark"]` outranks the option sheet's `[data-theme="dark"]`.

## 4. The mockups

### 4.1 The crops

Each reference is a rectangle of a committed 1440px render in `~/Projects/initiatives/theme-garden/reference/g3/renders/`.
The rectangles are the bounding boxes Playwright measured for the selector in the mockup file, whose page height equals the
render's in all four files. `magick identify` printed each size below on the crop.

| Reference | Mockup file and selector | Render | Rectangle |
| --- | --- | --- | --- |
| `home-light-1440` | `home.html`, the first `.wrap > .site` (A) | `home-1440.png` | `1400x1235+20+256` |
| `home-light-390` | `phone-archive-404.html`, `.phones > .phone:nth-child(1) .site` | `phone-archive-404-1440.png` | `390x846+20+256` |
| `post-light-1440` | `post.html`, `#light .site` | `post-1440.png` | `692x1550+20+256` |
| `post-dark-1440` | `post.html`, `#dark .site` | `post-1440.png` | `692x1550+728+256` |
| `post-light-390` | `phone-archive-404.html`, `.phones > .phone:nth-child(2) .site` | `phone-archive-404-1440.png` | `390x760+432+256` |
| `error404-dark-390` | `phone-archive-404.html`, `.phones > .phone:nth-child(3) .site` | `phone-archive-404-1440.png` | `390x760+844+256` |
| `archive2-light-1440` | `phone-archive-404.html`, `.desk2 > .site:nth-child(1)` | `phone-archive-404-1440.png` | `692x614+20+1155` |
| `error404-light-1440` | `phone-archive-404.html`, `.desk2 > .site:nth-child(2)` | `phone-archive-404-1440.png` | `692x614+728+1155` |
| `directives-light-1440` | `directives.html`, `#light .site` | `directives-1440.png` | `692x1877+20+233` |
| `directives-dark-1440` | `directives.html`, `#dark .site` | `directives-1440.png` | `692x1877+728+233` |
| `trace-light-1440` | `map-detail.html`, `.pair > .trace .site` | `map-detail-1440.png` | `692x1214+728+203` |

This makes them, run once here and printing nothing:

```bash
R=~/Projects/initiatives/theme-garden/reference/g3/renders; O=~/.local/state/cairn-survey/refs; mkdir -p "$O"
crop() { magick "$R/$2-1440.png" -crop "$3" +repage "$O/$1.png"; }
crop home-light-1440 home 1400x1235+20+256
crop home-light-390 phone-archive-404 390x846+20+256
crop post-light-1440 post 692x1550+20+256
crop post-dark-1440 post 692x1550+728+256
crop post-light-390 phone-archive-404 390x760+432+256
crop error404-dark-390 phone-archive-404 390x760+844+256
crop archive2-light-1440 phone-archive-404 692x614+20+1155
crop error404-light-1440 phone-archive-404 692x614+728+1155
crop directives-light-1440 directives 692x1877+20+233
crop directives-dark-1440 directives 692x1877+728+233
crop trace-light-1440 map-detail 692x1214+728+203
```

### 4.2 What in a crop is not the design

A grader is told these, word for word:

- The home crop's column is the design's. Every other desktop crop is a half-width panel whose column is capped at 40rem or
  36rem, so its line breaks and side margins say nothing. The column is `home`'s at every page.
- The home mockup's second line, "Woodpiles, weather, software...", was ruled out. The description is the headline alone.
- `Posts` is underlined on the post page in the mockup. No data names the menu item that owns posts, so it isn't there.
- Code sets in Courier in the crops, since the mockups never loaded Monaspace Neon. The theme's face is Monaspace Neon.
- The gray tags over each directive, and the outer 1px panel edge, belong to the mockup page.
- The entry count reads the page's rows, so it differs with the content.
- 768 and 2560 have no crop. They follow the same rules: one column, no overflow, and nothing larger than at 1440 but by the
  root font size's ultrawide clamp, which Survey keeps from Waymark's `site.css`.

### 4.3 The devices, by screen

The mockup's CSS is the source of every value: `survey-mock.css` for the shared parts, and each file's own `<style>`.
A builder reads the CSS for the number and the crop for the result.

- **Header.** Full-width band with a 1px `base-300` foot. Contour lines across the right of the band, an inline SVG stretched to the
  band (`viewBox="0 0 400 60"`, `preserveAspectRatio="none"`, 1px non-scaling strokes), at the contour opacity. The triangle, then the site
  name in Karla 700. The menu in Karla at `--text-step--1`, muted. The current item is ink, underlined 6px below in contour brown. The toggle is
  a 16px outline glyph. At 390 the row holds on one line up to three menu items, and wraps under the name past that.
- **Collar.** `base-200` under a 1px `base-300` edge, `--text-step--2`, muted: the site name on the left, the footer links on the right with a
  middle dot between them, underlined. At 390 the two stack. No tagline.
- **Home.** The headline in Spectral 500 at 2.6rem (2rem at 390), at most 18 characters wide. A dashed contour rule, `Latest`
  in Karla 600, the date, the title in Spectral 500 at 2rem, the excerpt in Spectral, and `Read the post →`. A dashed rule, `Archive` with
  the count at the right, each year in Spectral 500 contour brown over a full-strength dashed rule, and rows of date and title under
  a fainter dashed rule. No excerpt in a row. The pager puts the status and the links at the ends of one line.
- **Archive.** The same list with no lead, and `Archive` as the page's `h1` in the label's dress.
- **Post.** The hero and its Karla caption, the title at 2rem, the meta line, 17px Spectral at 1.65, the blockquote with a
  2px brown rule, brown list markers, inline code and a code block on `base-200`, a table with a solid head rule and dashed rows, a dashed `hr`,
  the notes, and `Related posts` as a label over a list marked with triangles.
- **404.** A short run of contour lines, the triangle, the number in Spectral 500 at 4.5rem (3.5rem at 390), the sentence in
  Spectral, muted, and a filled button.
- **Directives.** Section 5.3 says which need a renderer.
- **Trace.** The header keeps its contour lines. Every triangle goes, every dashed contour rule turns into a solid `base-300`
  hairline, and the year turns ink.

The content column is 632px inside the 42rem measure, since the mockup's 20px side padding sits inside it.

### 4.4 The shapes with no mockup

| Shape | Drafted |
| --- | --- |
| A site with a `home` page | `Home` hands it to `ArticleView`, as Waymark's does. The news list is a label over the archive's own rows, then `All news` as a link in the `Read the post` dress |
| The tag filter | A wrapping row of Karla buttons at `--text-step--1` with 1px `base-300` edges and the field radius, 44px tall. The pressed one is filled in the ink color |
| An empty description | The headline is the site's name |
| A description over 80 characters | The headline takes `--text-step-3` and the whole column, so a long sentence isn't nine lines tall |
| `cards` | 1px `base-300` edges, the box radius, no fill, the title in Spectral 500, the text in Karla |
| An error other than 404 | The same page with that status and the error's own message |

## 5. Mechanisms and probes

Each mechanism carries a label: **documented**, **repo** (already used here), **assembled** (documented pieces put together, probed), or
**unprobed**.

### 5.1 Trace through tokens (assembled, probed): the least-proven point

An option sheet holds custom properties and nothing else (`scripts/theme/build-tokens.mjs`, `optionCss`). So the two map details
are four tokens, which every mark and every rule in the theme reads:

| Token | `survey-sheet` | `trace` | DTCG form |
| --- | --- | --- | --- |
| `survey-mark-display` | `inline-block` | `none` | an untyped string |
| `survey-rule-style` | `dashed` | `solid` | `"$type": "strokeStyle"`; untyped, the schema refuses it |
| `survey-rule-ink` | `color-mix(in oklab, var(--survey-contour) 70%, transparent)` | `var(--color-base-300)` | an untyped string |
| `survey-year-ink` | `var(--color-secondary)` | `var(--color-base-content)` | an untyped string |

A mark is an element or a `::before` with `display: var(--survey-mark-display)`. A rule is
`var(--border) var(--survey-rule-style) var(--survey-rule-ink)`. The row rules' and the year rule's own strengths mix from the same tokens.

**On today's build it fails.** The four tokens are unlayered, so #412 hits them. A Chromium page compiled with Tailwind and daisyUI read
the tokens under three option pairs, four mode pins (none, light, dark, and light placed first), two system schemes, and three cookies.
It printed `53 of 72 states right`. The wrong ones were every no-cookie light page and every explicit dark one.

**With section 6's fix** the same script printed `72 of 72 states right`, and the build wrote Waymark, Pennant, and the options fixture
byte for byte as they are (`--check` exits 0 on each).

Then a built site showed it. The header triangle, the dashed rules, and the brown year were there under `survey-sheet` and gone under
`trace`, in light and in dark. The theme check passed on the throwaway theme: `audit` measured 33 pairs in each of the eight states with 0
unmeasured, and `render` took 6 minutes 15 seconds.

### 5.2 Both options together (assembled, probed)

`ink` sets `color-primary` and `color-primary-content` in both modes, and the CTA pair `cairn-cta-btn-bg` and `cairn-cta-btn-content`, which are
unlayered. The two options set disjoint tokens, so the order of their sheets doesn't matter. No packaged theme has two options today
(`waymark` has none, `pennant` one). The colors: water blue `#1c5a8c` on `#f1f7fc` and `#7fb5e4` on `#0b2236`, purple `#6a3d8a` on `#f7f2fb`
and `#c3a2e0` on `#1e1029`, each light then dark.

Put each option token's default in `color.light` and `color.dark`, never in `base`. `modeCss` writes no fallback for an option token that
lives only in `base`, so a site with a mode sheet and no option sheet would lose it.

### 5.3 The directives (assembled, probed)

`composeBlocks` lets a theme replace a directive's `build` by name (`src/lib/stock/directives/compose.ts`). `vocabulary` is exported from
`src/lib/stock/directives/vocabulary.ts`, so a renderer can call the stock `build` and rearrange what it returns. That keeps the URL check and the
class names. The probe's `renderers.ts` did this, passed `svelte-check` with 0 errors, and rendered.

| Directive | How it is reached |
| --- | --- |
| `callout` | Renderer: a tone's glyph goes in front of the title's children (`note` info, `tip` lightbulb, `warning` alert; an authored `icon` wins). Then CSS |
| `video` | Renderer: the platform moves from the link to the caption row, as `Plays from YouTube`. The contour lines are a CSS mask, a `data:` SVG painted in the contour color. `external-host` and `public-literals` both passed on it |
| `alert` | CSS alone: the head, the title, and the body's first paragraph go inline, and the icon hides. The heading stays an `h2` |
| `banner` | CSS alone: the triangle is `.banner-message::before`, so the fallback and the live island match |
| `pull-quote`, `cta`, `micro-cta`, `faq`, `icon`, `cards` | CSS alone |

A glyph is a filled path on a 256 box (`src/lib/render/glyph.ts`): "a stroke-only path ... renders invisible", in the admin's icon
picker above all. So an outline icon in Survey's `icons.ts` is a closed outline that reads when filled, never a bare stroke. Keep each
name Waymark's file has, since content names them, and add `info` and `lightbulb`.

### 5.4 The fonts (measured)

From `npm pack` of `@fontsource/spectral`, `@fontsource-variable/karla`, and `@fontsource/monaspace-neon`, each 5.3.1. Each `package.json` says
`OFL-1.1`, and each `LICENSE` is the SIL Open Font License 1.1. The limit is 409,600 bytes for a theme (`check-rules.mjs`,
`FONT_PAIRING_LIMIT`).

| Files | Bytes |
| --- | --- |
| Spectral 400, 400 italic, 500, and 600 in `latin` | 90,180 |
| The same four in `latin-ext` | 82,352 |
| The same four in `cyrillic` | 65,180 |
| Karla variable, normal and italic, `latin` and `latin-ext` | 96,280 |
| Monaspace Neon 400 `latin` | 44,476 |
| **Kept: 17 files** | **378,468** |
| Dropped: the four in `cyrillic-ext` (27,328) and in `vietnamese` (31,096) | 58,424 |

Everything together is 436,892 bytes, over the limit, as the G3 design said. The families are named `Spectral`, `Karla Variable`, and
`Monaspace Neon`.

### 5.5 Rendering and grading (assembled, probed)

Section 8's `frames.mjs` lays the mockups' own content under a theme and saves a PNG per page, width, mode, and option pair, through the
viewer's own functions. The
probe made the whole look set, 220 frames, with none overflowing: 200 in 346 seconds, over eight builds, then 20 of the shapes. It then built the page, which
printed `220 frames, 11 of 11 mockup crops paired, 231 images, 0 broken`. `look.mjs` builds the page, loads it, and fails on a broken image, a stray file, or an unpaired crop.

### 5.6 What a third theme folder breaks (probed)

With the throwaway folder in place and `survey` in `THEMES`:

- `npm run check:surface` failed on two unrecorded leaks, `ConceptEntryData` at `/themes/survey/ArticleView.svelte` and `/themes/survey/Home.svelte`.
  Two rows copied from Pennant's in `check-surface-leaks.json`, then `npm run check:surface -- --update`, turned it green.
- `npm run check:leaks` failed on `src/lib/themes/survey/cairn-theme.json`: `a repository outside cairn-cms: "glw907/"`, from `derivedFrom`. The
  repository is public, and the manifest schema has the field for this. A `CLASS_EXCEPTIONS` row for that one file, dropping `C1`, turned it green.
- Green with no edit: `check:tiers`, `check:options`, `check:self-use`, `check:layers`, `check:view-imports`, `check:errors`, `check:dead-code`,
  `check:comments`, `check:public-tokens`, `check:definitions`, `check:snippets`, `check:idioms`, `check:custom-surface`, `test:catalog` (139 pass, 131
  seconds), `test:theme` (127 pass, 1 skipped for want of history, 388 seconds), and the 388 unit tests of the files section 2.1 lists.

### 5.7 The fourth server and the baselines (repo, probed locally)

The probe added a fourth `webServer` entry in Pennant's shape on `E2E_PORT + 6` and a `survey-visual.spec.ts` made from Pennant's by name. With
`E2E_PORT=4500` all four servers came up, and `npx playwright test e2e/survey-visual.spec.ts --update-snapshots` printed `40 passed (2.0m)` and wrote 40
images. Those are a workstation's renders and were deleted: CI's are the canon.

The regenerate mode is **repo**: `gh workflow run e2e.yml --ref <branch> -f update_snapshots=true` is on this repository's allow list, and its last eight
dispatches succeeded. It runs the branch's own `e2e.yml`, and its bot commits to that branch. A push by that bot starts no run. The plain
dispatch, `gh workflow run e2e.yml --ref <branch>`, ran from Geoff's session on 2026-12-22 on `main` (run 51264339476). It is **unprobed** from a
task session. No allow rule names it. The denials log
holds no refusal of `gh workflow run` in 30 days.

### 5.8 The drift check (assembled, probed)

Section 9 holds the workflow. Its step, taken out with `yq` and run under `bash -e`, exited 0 on `79efb98` with
`Survey's tokens.json is unchanged since 79efb983cc81ac800b3c501b00c04df72bd69461`, and exited 1 on `5ab477f2`, the version before, with the diff.

### 5.9 Time on CI

Newest runs, in minutes: `e2e` 9.0 to 14.0 of 40, `test` 9.2 to 12.6 of 25, `theme-tests` 12.2 to 15.5 of 35, `theme-catalog` 16.5 to 17.0 of 40, and
`design` 5.1 to 7.4 of 20. `theme-catalog` spends 713 seconds on Waymark's two builds and Pennant's six, so 89 seconds a build. Survey
makes five (four option pairs in light, the default in dark), which is about 7.5 minutes more, for about 24.5 of 40. Launch check 3's line is 32. The
fourth e2e server and its 40 tests add about three minutes.

## 6. The #412 fix, as probed

`tokens.css` writes a token that some option sets at the lowest specificity that still works: light on `:where(:root)`, explicit dark on
`[data-theme="dark"]`. The system dark rule keeps its selector, which ties the option sheet's and comes earlier. The option sheets don't change.

```diff
-function tokensCss({ base, modes }) {
+function tokensCss({ base, modes, options }) {
+  const optioned = new Set(Object.values(options).flatMap((values) => Object.values(values).flatMap((g) => [...Object.keys(g.light), ...Object.keys(g.dark)])));
+  const only = (map, keep) => Object.fromEntries(Object.entries(map).filter(([name]) => optioned.has(name) === keep));
...
-  if (Object.keys(root).length) parts.push(`:root {\n${declarations(root, '  ')}\n}\n`);
+  const fixed = only(root, false);
+  const chosen = only(root, true);
+  if (Object.keys(fixed).length) parts.push(`:root {\n${declarations(fixed, '  ')}\n}\n`);
+  if (Object.keys(chosen).length) parts.push(`:where(:root) {\n${declarations(chosen, '  ')}\n}\n`);
...
-      `:root[data-theme="${COLOR_MODES.dark}"] {\n${declarations(loose.dark, '  ')}\n}\n`,
     );
+    const f = only(loose.dark, false);
+    const c = only(loose.dark, true);
+    if (Object.keys(f).length) parts.push(`:root[data-theme="${COLOR_MODES.dark}"] {\n${declarations(f, '  ')}\n}\n`);
+    if (Object.keys(c).length) parts.push(`[data-theme="${COLOR_MODES.dark}"] {\n${declarations(c, '  ')}\n}\n`);
```

Two things the task adds. `declaredByMode` (`scripts/theme/theme-contract.mjs`) reads `tokens.css`'s `:root` and `:root[data-theme="dark"]` rules by
name, so it must read the two new ones, or a required token that only one option value sets reads as missing under the others. And the options
fixture gains an option token that is unlayered in `tokens.css`, so the test fails on today's build: a token in a daisyUI block would pass
there and prove nothing.

## 7. The proof pull request, against each of `claude-show-merge`'s twelve checks

| Check | Why a proof pull request passes |
| --- | --- |
| `task-session` | The tick runs the script, never the task |
| `repo` | `glw907/cairn-cms` has an Ask-only list |
| `earlier-result` | A fresh number has no `ask` row |
| `spec` | One `Name:`, `Tier: show`, one `Files:` line; the spec is committed before the pull request opens. The script reads the spec from the main checkout, so the main checkout must hold it |
| `session` | The session carries the task's `Name:` and reads `done` or `blocked` |
| `pull-request` | Ready, on `main`, mergeable |
| `ci` | `test`, `e2e`, and `design` run on every pull request with no path filter, so a one-file pull request has checks to pass. `catalog` doesn't run on it |
| `review` | `verdict` accept, `openFindings` 0, `unmet` 0, and `reviewedSha` equal to the proof pull request's own head, which is why the proof commit comes first |
| `body` | The `From spec` line alone on its line, and no `## For Geoff` or `## Before merge` heading |
| `files` | The proof file alone, inside `Files:`, and off the Ask-only list |
| `size` | Each task adds at most 120 lines to the proof file, under the 400 |
| `current` | Nobody else writes the proof file, and its writers run one after another |

`survey-option-rule` changes no Ask-only path: `claude-show-merge --ask-only glw907/cairn-cms` lists `scripts/checks/**`, `scripts/gate/**`, and
`scripts/release/**`, and no other `scripts/` folder. Its prototype changes 14 lines of the build.

The other reads a tick makes: it finds the task's branch with `git branch --show-current` in the worktree, so a scratch task ends on its own branch, and
`claude-task-close` clears that branch and worktree and leaves `survey-scratch-<k>` on `origin`.

## 8. The two tools, outside the repository

They live in `~/.local/state/cairn-survey/`, with the crops and the renders, since they are scaffolding for one round and the images stay out of the
repository. `survey-chrome` makes the folder. This takes both scripts out of this file:

```bash
S=~/.local/state/cairn-survey; F=docs/internal/plans/2026-12-22-survey-research.md; mkdir -p "$S/refs" "$S/frames"
for n in frames look; do awk -v n="$n" '$0 == "```js file=" n ".mjs" {p=1; next} /^```$/ {p=0} p' "$F" > "$S/$n.mjs"; done
```

`frames.mjs` needs `npm run package` first, and nothing may run `package` in the same worktree while it works: a package run empties `dist`, and a
render that met one failed in the probe. The same holds for `check:theme`'s `render` rule and for `lane:fast`. Set
`TMPDIR=$HOME/.cache/cairn-tmp` for all of them, since `/tmp` is memory.

```js file=frames.mjs
// Renders Survey over the mockups' own content, one PNG per page, width, mode, and option pair.
// Usage: node frames.mjs --root <worktree> --out <dir> [--theme survey] [--set mock|home-page|tagged]
//   [--pages home,post,archive2,error404,directives] [--widths 390,1440] [--modes light,dark]
//   [--detail survey-sheet,trace] [--ink water-blue,revision-purple]
// The worktree needs its installs and `npm run package`. Nothing else may run `package` meanwhile.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: a } = parseArgs({ options: Object.fromEntries(['root', 'out', 'theme', 'set', 'pages', 'widths', 'modes', 'detail', 'ink'].map((k) => [k, { type: 'string' }])) });
const root = path.resolve(a.root);
const out = path.resolve(a.out);
const list = (value, fallback) => (value ?? fallback).split(',');
const load = (rel) => import(pathToFileURL(path.join(root, rel)).href);
const { composeSite, writeOptions, buildSite, startSite, resolveTheme, readManifest } = await load('scripts/theme/viewer/site.mjs');
const { chromium } = createRequire(path.join(root, 'package.json'))('playwright');

const set = a.set ?? 'mock';
const POSTS = [
  ['2026-11-02', 'First ice on Potter Marsh'], ['2026-10-04', 'Splitting wood before the first snow'],
  ['2026-09-21', 'Wiring the house phones to one phonebook'], ['2026-08-30', 'Sharpening the maul'],
  ['2026-07-03', 'Notes on a dry summer'], ['2025-10-12', 'Moving the garden beds uphill'],
  ['2025-09-06', 'Termination dust'], ['2025-06-21', 'The longest day, measured in cords'],
  ['2025-06-02', 'Greens under glass'], ['2025-05-11', 'The ditch holds'], ['2025-04-27', 'Mud, and more mud'],
  ['2025-04-06', 'A borrowed ladder'], ['2025-03-23', 'Counting the rounds'], ['2025-03-16', 'Boots by the door'],
  ['2025-03-09', 'Breakup, early'],
  ['2025-01-18', 'Forty below and the stove'], ['2024-12-21', 'The shortest day'],
  ['2024-10-30', 'Stacking the first cord'], ['2024-09-02', 'Moving in'],
];
const slug = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const id = ([date, title]) => `${date}-${slug(title)}`;
const LEAD = 'The boardwalk was empty at eight, and the marsh had gone quiet under a skin of ice thin enough to see the grass through.';
const POST_BODY = `The birch went down in August and spent September under a tarp. This week it dried enough to split, which means the [woodshed plan](cairn:pages/about) gets tested for real.[^1]

> Two cords should see us through to March.

## The rounds

Most rounds split clean on the first swing. The crotch pieces don't, and they go in their own pile:

- Straight rounds, split in quarters
- Knotted rounds, left whole for the stove's back corner
- Kindling from the offcuts

### Keeping count

The tally lives in \`woodpile.ts\`, naturally.

\`\`\`ts
// cords split so far
const tally = { cords: 1.5, species: "birch" };
\`\`\`

| Week | Cords | Moisture |
| --- | --- | --- |
| September 27 | 0.5 | 24% |
| October 4 | 1.0 | 19% |

---

[^1]: The plan assumed a dry September. It got one.
`;
const DIRECTIVES = `::::callout[Before you split]{tone="note"}
Let the rounds season at least six weeks under cover.

:::points
- Stack bark side up
- Leave a hand's width between rows
:::
::::

:::callout[Read the end grain]{tone="tip"}
Checks running toward the center mean the round is ready.
:::

:::callout[Frozen rounds]{tone="warning"}
A frozen round shatters. Split before the first hard freeze or wait for a thaw.
:::

:::alert[Updated.]{role="note"}
The moisture table now covers October.
:::

:::alert[Trail closed]{role="caution"}
past the second gate until the snow sets.
:::

:::icon{name="flag"}
:::

:::pull-quote[A cord is a promise you make to February.]{attribution="Ruth Barrow"}
:::

:::video{url="https://www.youtube.com/watch?v=YE7VzlLtp-4" title="Splitting a knotted round"}
:::

:::cta{label="Read the woodshed plan" url="https://cairn.pub" variant="primary"}
:::

:::cta{label="See last winter's tally" url="https://cairn.pub" variant="secondary"}
:::

:::micro-cta{label="Sharpening the maul" url="https://cairn.pub" note="the five-minute version"}
:::

:::faq{question="How much wood is a cord?"}
A stack four feet high, four feet deep, and eight feet long.
:::

:::faq{question="Birch or spruce?"}
Birch burns longer.
:::

:::banner{message="The woodlot opens for permit cutting on November 15." expires="2999-01-01"}
:::

## Cards, which no mockup draws

::::cards{columns="3"}
:::items
- [Woodlot map](https://cairn.pub) Where the permit area starts and ends.
- **Season** Late August to the first hard freeze.
- **Questions** Ask at the ranger station.
:::
::::
`;
const HERO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="1280" height="720"><rect width="320" height="180" fill="#eeede6"/><g fill="none" stroke="#a67c52" stroke-opacity=".55"><path d="M0 150c60-30 90-10 150-40s110-30 170-10"/><path d="M0 130c60-30 90-10 150-40s110-30 170-10"/><path d="M0 110c60-30 90-10 150-40s110-30 170-10"/><path d="M40 90c50-26 80-8 120-30s90-22 160-8"/><path d="M90 70c40-20 60-6 90-22s70-16 140-6"/></g></svg>';

const content = mkdtempSync(path.join(tmpdir(), 'cairn-survey-content-'));
const put = (rel, text) => { mkdirSync(path.dirname(path.join(content, rel)), { recursive: true }); writeFileSync(path.join(content, rel), text); };
const page = (front, body) => `---\n${Object.entries(front).map(([k, v]) => `${k}: ${typeof v === 'string' ? JSON.stringify(v) : `\n${v.map((x) => `  - ${x}`).join('\n')}`}`).join('\n')}\n---\n${body}`;
const TAGS = ['wood', 'weather', 'house'];
POSTS.forEach((post, i) => {
  const [date, title] = post;
  const front = { title, date, ...(i === 0 ? { description: LEAD } : {}), ...(set === 'tagged' ? { topics: [TAGS[i % 3]] } : {}) };
  if (i !== 1) return put(`src/content/posts/${id(post)}.md`, page(front, `${LEAD}\n`));
  const text = page({ ...front, author: 'geoff', related: [id(POSTS[3]), id(POSTS[7])] }, POST_BODY);
  put(`src/content/posts/${id(post)}.md`, text.replace('\nauthor:', '\nimage:\n  src: https://mock.invalid/woodpile.svg\n  alt: Contour lines standing in for a woodpile\n  caption: The woodpile on October 3, with the first cord stacked bark side up.\nauthor:'));
});
put('src/content/pages/about.md', page({ title: 'About' }, 'A house in the foothills.\n'));
put('src/content/pages/geoff.md', page({ title: 'Geoff' }, 'He splits the wood.\n'));
put('src/content/pages/directives.md', page({ title: 'Directives' }, DIRECTIVES));
if (set === 'home-page') put('src/content/pages/home.md', page({ title: 'A house in the foothills', description: 'Wood, weather, and software.' }, 'This is the house.\n\n---\n\nWrite to us any time.\n'));
const description = set === 'tagged' ? '' : 'description: Notes from a house in the Chugach foothills\n';
const vocabulary = set === 'tagged' ? `vocabulary:\n${TAGS.map((t) => `  - value: ${t}\n    label: ${t[0].toUpperCase()}${t.slice(1)}\n`).join('')}` : '';
const CONFIG = `siteName: 907.life\n${description}menus:\n  primary:\n    - label: Posts\n      url: /\n    - label: About\n      url: /about\n  footer:\n    - label: Feed\n      url: /feed.xml\n    - label: Admin\n      url: /admin\n${vocabulary}`;

const ROUTES = { home: '/', post: `/posts/${slug(POSTS[1][1])}`, archive2: '/archive/2', error404: '/no-such-page', directives: '/directives' };
const theme = resolveTheme(a.theme ?? 'survey');
const manifest = readManifest(theme.dir);
const has = (key) => manifest.options.some((option) => option.key === key);
mkdirSync(out, { recursive: true });
const site = composeSite({ root, themeDir: theme.dir, contentDirs: [content] });
const browser = await chromium.launch();
let bad = 0;
try {
  writeFileSync(path.join(site.dir, 'src/site/site.config.yaml'), CONFIG);
  for (const detail of has('map-detail') ? list(a.detail, 'survey-sheet') : ['none']) for (const ink of has('ink') ? list(a.ink, 'water-blue') : ['none']) for (const mode of list(a.modes, 'light')) {
    writeOptions(site.dir, theme.dir, { 'map-detail': detail, ink }, mode);
    buildSite(site.dir);
    const server = await startSite(site.dir, 'preview');
    try {
      for (const width of list(a.widths, '1440').map(Number)) {
        const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
        // A theme's article view draws a raw hero only from an https address, so the mock's is answered here.
        await context.route('https://mock.invalid/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: HERO }));
        for (const name of list(a.pages, 'home')) {
          const tab = await context.newPage();
          const response = await tab.goto(server.url + ROUTES[name], { waitUntil: 'load' });
          await tab.evaluate(() => document.fonts.ready);
          const over = await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
          const file = path.join(out, `${theme.id}-${set}-${name}-${detail}-${ink}-${mode}-${width}.png`);
          await tab.screenshot({ path: file, fullPage: true });
          const ok = response.status() === (name === 'error404' ? 404 : 200) && over <= 0;
          if (!ok) bad += 1;
          console.log(`${ok ? 'ok ' : 'BAD'} ${response.status()} overflow ${over} ${file}`);
          await tab.close();
        }
        await context.close();
      }
    } finally { await server.stop(); }
  }
} finally { await browser.close(); site.remove(); rmSync(content, { recursive: true, force: true }); }
console.log(`frames: ${bad} bad`);
process.exit(bad ? 1 : 0);
```

```js file=look.mjs
// Builds the look page from the crops, the frames, and the open findings, then loads it and counts.
// Usage: node look.mjs --root <worktree> --dir <folder that holds refs/, frames/, and findings.txt>
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: a } = parseArgs({ options: { root: { type: 'string' }, dir: { type: 'string' } } });
const dir = path.resolve(a.dir);
const esc = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const refs = readdirSync(path.join(dir, 'refs')).filter((name) => name.endsWith('.png')).sort();
const frames = readdirSync(path.join(dir, 'frames')).filter((name) => name.endsWith('.png')).sort();
const open = existsSync(path.join(dir, 'findings.txt')) ? readFileSync(path.join(dir, 'findings.txt'), 'utf8').split('\n').filter(Boolean) : [];
const DEFAULT = 'survey-sheet-water-blue';
/** The mockup crop a screen at a mode and width is judged against, or none. */
const refFor = (page, detail, mode, width) => {
  const screen = detail === 'trace' ? (page === 'home' ? 'trace' : undefined) : page;
  return refs.find((name) => name === `${screen}-${mode}-${width}.png`);
};
const shot = (src, label) => `<figure><figcaption>${esc(label)}</figcaption><a href="${src}"><img src="${src}" alt="${esc(label)}"></a></figure>`;
const FRAME = /^survey-(mock|home-page|tagged)-(home|post|archive2|error404|directives)-(survey-sheet|trace)-(water-blue|revision-purple)-(light|dark)-(\d+)\.png$/;
const parsed = frames.map((name) => ({ name, found: FRAME.exec(name) }));
const stray = parsed.filter((frame) => !frame.found).map((frame) => frame.name);
const groups = { 'Beside the mockups': [], 'Other widths and modes': [], 'Other option choices': [], 'Shapes no mockup draws': [] };
let paired = 0;
for (const { name, found } of parsed) {
  if (!found) continue;
  const [, set, page, detail, ink, mode, width] = found;
  const label = `${page}, ${mode}, ${width}px, ${detail}, ${ink}${set === 'mock' ? '' : `, ${set} content`}`;
  const ref = set === 'mock' && ink === 'water-blue' ? refFor(page, detail, mode, width) : undefined;
  if (ref) { paired += 1; groups['Beside the mockups'].push(`<div class="pair">${shot(`refs/${ref}`, `Mockup: ${label}`)}${shot(`frames/${name}`, `Survey: ${label}`)}</div>`); }
  else groups[set !== 'mock' ? 'Shapes no mockup draws' : `${detail}-${ink}` === DEFAULT ? 'Other widths and modes' : 'Other option choices'].push(shot(`frames/${name}`, label));
}
const body = Object.entries(groups).map(([title, items]) => `<section><h2>${title} (${items.length})</h2><div class="${title === 'Beside the mockups' ? 'pairs' : 'grid'}">${items.join('')}</div></section>`).join('');
const list = open.length ? `<ul>${open.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : '<p>None.</p>';
writeFileSync(path.join(dir, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><title>Survey beside its mockups</title><style>body{font:16px/1.5 system-ui;margin:2rem;background:#e9e9e6;color:#1d1f22}figure{margin:0}figcaption{font-size:.85rem;margin:.25rem 0}img{max-width:100%;border:1px solid #bbb;background:#fff}.pair{display:grid;grid-template-columns:1fr 1fr;gap:1rem;margin:0 0 2rem;align-items:start}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(20rem,1fr));gap:1rem;align-items:start}</style><h1>Survey beside its mockups</h1><h2>Open findings (${open.length})</h2>${list}${body}</html>`);
const { chromium } = createRequire(path.join(path.resolve(a.root), 'package.json'))('playwright');
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.goto(pathToFileURL(path.join(dir, 'index.html')).href, { waitUntil: 'load' });
const { images, broken } = await tab.evaluate(() => ({ images: document.images.length, broken: [...document.images].filter((img) => !img.naturalWidth).length }));
await browser.close();
console.log(`look: ${frames.length} frames, ${paired} of ${refs.length} mockup crops paired, ${images} images, ${broken} broken, ${stray.length} stray, ${open.length} open findings`);
process.exit(broken || stray.length || paired !== refs.length ? 1 : 0);
```

## 9. The drift workflow

`.github/workflows/survey-drift.yml`, whole. `.github/ci-green.json` lists it under `neverOnPullRequest`, after `publish.yml`, which
`workflow-yaml.test.ts` requires of every workflow.

```yaml
name: survey-drift

# Advisory: the Survey theme's tokens derive from the public design repository's `tokens.json` at the
# commit its manifest names. Each week this compares that commit's file with the one on `main`. A red
# run means the source changed after the theme was built, not that anything in this repository broke.
on:
  schedule:
    - cron: '0 18 * * 1' # Monday 18:00 UTC
  workflow_dispatch:

permissions:
  contents: read

jobs:
  drift:
    name: "survey drift (weekly; red means Survey's source tokens changed)"
    runs-on: ubuntu-latest
    timeout-minutes: 5
    steps:
      - uses: actions/checkout@v7
      - name: Compare the source tokens with the commit the theme was built from
        run: |
          commit=$(jq -er .derivedFrom.commit src/lib/themes/survey/cairn-theme.json)
          source=https://raw.githubusercontent.com/glw907/survey
          curl -sSfL "$source/$commit/tokens.json" -o "$RUNNER_TEMP/built-from.json"
          curl -sSfL "$source/main/tokens.json" -o "$RUNNER_TEMP/now.json"
          if ! diff -u "$RUNNER_TEMP/built-from.json" "$RUNNER_TEMP/now.json"; then
            echo "::error::Survey's tokens.json changed after $commit. Review the diff, then update the theme's tokens and derivedFrom."
            exit 1
          fi
          echo "Survey's tokens.json is unchanged since $commit"
```

## 10. The scratch rule

`<k>` is the task's number, 1 to 7. `P` is `docs/internal/plans/2026-12-22-survey-proof.md`. The tasks in order: `survey-chrome` 1, `survey-home` 2,
`survey-post` 3, `survey-directives` 4, `survey-suite` 5, `survey-grade` 6, `survey-baselines` 7.

1. In the task's own worktree, run `cairn-build`'s setup command. Then `git switch --no-track -c survey-scratch-<k> origin/main` for the first, and
   `git switch --no-track -c survey-scratch-<k> origin/survey-scratch-<k-1>` after it, then `git merge --no-edit origin/main`. When a lockfile moved,
   install again.
2. Build and commit there, and push with `git push -u origin survey-scratch-<k>`. **Open no pull request for it, not even a draft.** A pull
   request that holds the theme folder starts `catalog.yml`, which deploys to a public address. A push to the branch starts nothing: each
   workflow's `push` names `main` or `rebuild`.
3. Run the built-in `simplify` on what this step added, then the **Gate** row on the last commit, and push.
4. `git switch worktree-<task name>`. Append this task's section to `P` with `Scratch <k>: <full SHA>` on a line of its own, commit that one file, push, and open
   the pull request, a draft.
5. Only now dispatch one fresh `standards:diff-reviewer`. Its brief names the proof pull request's head, and the scratch commits
   `git log --first-parent --no-merges origin/survey-scratch-<k-1>..origin/survey-scratch-<k>` lists (`origin/main..` for the first). It
   returns one verdict for both.
6. On a fix: fix on the scratch branch, run the gate, push, correct the `Scratch <k>:` line, commit, and have the new head read once more.
7. End on `worktree-<task name>`. The tick reads the branch from the worktree.

Every commit on a scratch branch may touch `scripts/checks/**` and `.github/**`, since only `survey-land` merges them.

**The guards**, over `origin/main...origin/survey-scratch-<k>`, each printing 0:

- `git diff <range> -- src/tests examples/showcase/e2e scripts | grep -cE '^\+.*(\.(skip|skipIf|todo|only|fails|fixme)\b|\b(skip|todo):)'`
- `git diff <range> -- src/tests examples/showcase/e2e scripts | grep -cE '^-\s*(it|test)\('`
- `git diff --name-only <range> -- src/lib/themes/waymark src/lib/themes/pennant | wc -l`
- `git diff --name-only <range> -- examples/showcase/e2e | grep -- '-snapshots/' | grep -vc survey-visual`

**What stands in for CI.** `test.yml` and `design.yml` have no dispatch trigger, so these cover what they run:

| Workflow step | Covered by |
| --- | --- |
| `npm run check`, the unit project, the `check:*` steps, `test:emit`, the showcase checks | The Gate row, on every scratch task: `lane:fast` picked all of them for a theme-folder range |
| `theme-tests`: `test:theme` | The Gate row |
| `theme-catalog`: `check:theme -- --catalog`, `test:catalog` | The Gate row has `test:catalog`. `check:theme -- src/lib/themes/survey` runs whole in `survey-baselines`, and Waymark's and Pennant's folders don't change |
| The integration and component projects | `survey-suite`: `npm run test:node-projects` and `npm run test:component -- --no-file-parallelism` |
| `check:docs-gate`, `check:rulings-format` | `survey-suite` |
| `design.yml`: `test:reskin`, `test:theme-fixture`, the styleguide spec | `survey-baselines` runs the first two. The plain `e2e.yml` dispatch runs the styleguide spec with the rest |
| `e2e.yml` | `survey-baselines`: the regenerate dispatch, then a plain one |

`survey-land`'s pull request then runs all of it on CI.

## 11. Route acceptance, measured again

`~/Projects/initiatives/theme-garden/specs/2026-11-17-route-rounds.md`, round 15.

| Item | Today | Where it holds |
| --- | --- | --- |
| 1. The contract check passes on Survey | No folder. The command is now `npm run check:theme -- src/lib/themes/survey` | `survey-chrome` for every rule but `render`; `survey-baselines` for all of them |
| 2. A fresh verifier grades five screens, after it reports a structural difference on Waymark's home | The five files are still there, and section 4.1 names eleven crops of them. `inks.html` is still no screen | `survey-grade`. It records findings where the route asks for none, and Geoff judges at `survey-look` |
| 2, last line. A test finds both inks among the tokens | No test | `survey-chrome` |
| 3. The showcase builds under Survey by its `theme` key | `node scripts/build/write-site.mjs <copy> --theme survey` prints `the built package holds no theme "survey"` | `survey-suite`'s fourth server |
| 4. `theme-contrast` passes in both modes | The `audit` rule runs it under each option value. The probe read 33 pairs in each of eight states | `survey-chrome` |
| 5. `cairn new` lists Survey | There is no `cairn new` | Round `setup`, by Geoff's approval |

## 12. The screen, and one record

By `planning-a-system.md`. Screened out, one line each: the token names (internal, one build to change), a fourth server (a test's cost), the proof
file (deleted from use when the round ends), the long date (one helper), the tools outside the repository (disposable), the drift
workflow (advisory).

One passes, on tests 5 and 6. Map detail is the first option that isn't a color. Whether an option may change markup or only tokens is a shape every
later theme copies, and an option's key can't change once a site stores it. `survey-option-rule` writes it, `Accepted`, before any theme uses it.

### 0021, drafted

```markdown
# A theme option sets tokens and never markup

## Status

Accepted

## Context

Pennant's one option changes colors. Survey's `map-detail` option hides marks and turns dashed rules solid, the first option that isn't a
color. An option reaches a site as a stylesheet that `scripts/theme/build-tokens.mjs` writes and the site links after the theme's own.

## Decision

Options: (1) an option sets tokens alone, and the theme's views read them; (2) an option also passes a prop to the views; (3) two themes. We
pick 1, the plainest: it is what the build already does.

A mark an option hides reads a token as its `display`. A rule an option restyles reads tokens for its style and color. A token that an
option sets is written at the lowest specificity in `tokens.css`, so the option's sheet wins in every color mode and cookie state.

## Consequences

A site changes an option by swapping a stylesheet, with no rebuild of its shells. A hidden mark stays in the page, so it must be
decorative and hidden from assistive technology. An option can't reorder a page. Undoing this after a site stores an option means
teaching the shells to pass props. A test reads both options in every state.
```

## 13. Backlog verdicts

The scoped sweep: milestone `theme rounds`, and each On touch item whose path a task's files match. The closeout writes them.

| Item | Verdict | Why |
| --- | --- | --- |
| #412 | fold | `survey-option-rule`. The probe widened it to an explicit dark cookie |
| #574 | done | This spec is what it asks for |
| #798 | keep | Pennant's header. Prettier still rewrites it (`prettier --check` names that file). Survey's views pass from the start (`survey-suite`) |
| #532 | keep | The fix leaves the mode pin and the option sheet as they are, so a site's override still needs the repeated `:root` |
| #740, #588, #591, #525 | keep | Each names Waymark or Pennant. Survey avoids all four from the start (`survey-chrome`, `survey-home`) |
| #584 | keep | Waymark's header. Survey's current-item rule is a call below |
| #736 | keep | Waymark's error page |
| #610 | keep, fresh stamp | A third theme adds about 7.5 minutes to `theme-catalog` |
| #746 | keep | The local gate also skips no Survey test by name; add that to the item |
| #750 | keep | One pull request at a time holds the theme here |
| #797, #742, #747, #623 | keep | Their paths aren't touched |
| #388, #573, #484, #481, #416, #708, #745, #752, #389, #393, #437, #402 | keep | None is met |
| New, #809 | file | Waymark's home headline is the hard-coded "Notes, stacked one stone at a time." (`src/lib/themes/waymark/Home.svelte:85`) on every site. Placement: on touch `src/lib/themes/waymark/Home.svelte` |
| New, #810 | file | `modeCss` writes no fallback for an option token that lives only in `base` (section 5.2). Placement: on touch `scripts/theme/build-tokens.mjs` |

`check-backlog --due` prints items, so a full sweep is due. It runs apart from this round.

## 14. Minutes and usage

| Like task | Planned | Measured |
| --- | --- | --- |
| `cf`'s four scratch steps (#429, #432, #439, #441) | 85, 90, 90, 75 | 45, 56, 99, 62 |
| `themes`' view and suite tasks (#376, #384, #386, #388) | 85, 90, 90, 80 | 55, 108, 141, 64 |
| `themes`' two moves (#382, #383) | 90, 90 | 227, 140 |
| `site-cmds` so far (#445, #446, #455, #456, #457) | 80, 60, 85, 90, 60 | 123, 102, 126, 43, 32 |

A move edits every importer of a folder. These tasks add one, so the scratch steps and the suite tasks are the closer kin: 489 measured minutes against
595 planned, or 0.82. Fixed costs in each scratch task: setup 3 minutes, one gate run about 20 (the probe's `test:theme` took 6.5 and `test:catalog` 2.2 on this
machine, and a lane without them takes 8 to 9), and 10 to 14 minutes of the proof pull request's CI, which the review overlaps.

A tick adds up to 15 minutes between tasks. Ten hours is 600 minutes. The nine tasks to `survey-look` plan 600 minutes; at 0.82 they take about 490, and eight
gaps of 8 to 10 minutes add about 70. So one night reaches the look page at the recent pace, and stops one or two tasks short of it at the planned one. Every task before
it is Show, so the chain keeps going in the morning with nobody there.

Usage: the member-state chain's sitting note read 57 percent of the week for all models at 19:39 on 2026-12-22. At round `cf`'s 32 minutes a point the round
spends about 21 points, so it would end near 78 percent, under the 85 the default stops at. Fable is not used.

## 15. The tasks' commands against the denials log

`~/.local/state/claude-denials.jsonl`, the 30 days to 2026-12-22. What was refused, and what each task does instead:

- `pkill`, and a bare `kill` of a server: `frames.mjs`, the viewer, and Playwright stop their own servers. Anything left stops with `claude-kill <pid>`.
- `sed -i 's/"unmet": 1/"unmet": 0/'` on a pull request body: write the score once, from the review.
- `git restore --source` and `git reset --hard`: revert with a new commit.
- `gh pr merge` by a task: no task merges.

`git switch`, `git merge`, `git push -u origin <branch>`, `awk`, `magick`, and `gh run view` have no refusal in the log. A test or gate piped into `tail` or `head`
is refused by a hook, so each runs bare or into a file.

## 16. What ran today

The checks behind the spec's Today cells ran in this worktree at the measured commit. "Green on `main`" marks a suite that wasn't run here: the newest
`test`, `e2e`, and `design` runs on `main` passed. "No file", "no script", "no folder", and "no branch" mark what an earlier task makes. The goals of all ten tasks
hold 1,278 to 2,050 characters, and `claude-task-launch --print` passed checks 3 to 6 on the first and the ninth.

One trap: `npm run check:theme -- src/lib/themes/survey --rules fonts` prints `survey pass` with no such folder, since a rule skips what another
rule owns. So the spec's rows always name `manifest-schema` and `paths-required` too.

| Command | Printed |
| --- | --- |
| `npm run check:theme -- --catalog --rules tokens-stale` | `pennant pass`, `waymark pass`, `OK` |
| `ls src/lib/themes \| wc -l` | 2 |
| `grep -c "'survey'" src/lib/scaffold/shell.ts`; `grep -c survey .github/workflows/e2e.yml` | 0; 0 |
| `gh pr list --repo glw907/cairn-cms --head survey-scratch-1 --state all --json number --jq length` | 0 |
| `git ls-remote origin 'refs/heads/survey-scratch-*' \| wc -l` | 0 |
| `curl -s -o /dev/null -w '%{http_code}' https://demo-survey.cairn.pub/`; the same on `demo-pennant` | `000`; `200` |
| `gh repo view glw907/survey --json visibility --jq .visibility` | `PUBLIC` |
| `npx prettier --config .prettierrc --check '../../src/lib/themes/waymark/*.svelte'` in `examples/showcase`; the same on Pennant | passes; names `SiteHeader.svelte` |
| `gh auth status` | the token has the `workflow` scope, which a push of `e2e.yml` needs |

## 17. Landing

`survey-land` branches from `main` after the look is approved, merges the branch the proof file's last `Scratch` line names, and merges `origin/main`. Its
pull request is the first to hold the theme, so it is the first to run `catalog.yml`, which deploys Survey to the shared proving address.

Its `## Before merge` holds two things. First, `git diff <base>...HEAD -- .github` in a `diff` fence, since `.github/**` is a held path. Second, the four account
steps of `docs/internal/theme-catalog.md`, "Add a new theme's demo Worker and token scope", with `<id>` as `survey`. An interactive maintainer session does them with the
`ws-admin` credential, never a task. Their check is `curl -s -o /dev/null -w '%{http_code}' https://demo-survey.cairn.pub/`, which prints `000` today and must print
`200` before the merge.

The merge starts the real `catalog` run, which publishes Survey's images and its demo. After it, the demo's `cairn-theme-release` marker names
`survey@` and the folder's digest, and the closeout deletes the seven `survey-scratch-*` branches.

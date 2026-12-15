# Cairn public design system: Waymark (agent reference)

## Contents

- [Load-bearing rules (break these and the theme renders wrong)](#load-bearing-rules-break-these-and-the-theme-renders-wrong)
- [Tokens](#tokens)
- [Type](#type)
- [The ultrawide posture (locked)](#the-ultrawide-posture-locked)
- [The chrome (`SiteHeader.svelte`, `SiteFooter.svelte`)](#the-chrome-siteheadersvelte-sitefootersvelte)
- [The eyebrow (uppercase, letterspaced, `--tracking-eyebrow`)](#the-eyebrow-uppercase-letterspaced---tracking-eyebrow)
- [The reading surface (`prose.css`)](#the-reading-surface-prosecss)
- [The cairn theme: the opt-in identity layer](#the-cairn-theme-the-opt-in-identity-layer)
- [The component model (you own it)](#the-component-model-you-own-it)
- [The re-skin recipe (the committed N)](#the-re-skin-recipe-the-committed-n)
- [Accessibility](#accessibility)
- [Transferable rules from the admin design arc (2026-07-15)](#transferable-rules-from-the-admin-design-arc-2026-07-15)
- [Vertical alignment mechanics](#vertical-alignment-mechanics)
- [Pointers](#pointers)


Waymark is cairn's public reading template, neutral by default: a humanist sans display face over a
clean, hue-free paper. Read this before any work on the public theme:
`src/lib/themes/waymark/tokens/tokens.json` (the token values, built into `tokens/tokens.css`) and
`src/lib/themes/waymark/theme.css` (the re-skin recipe and the hand-written rules),
`src/lib/stock/prose.css` (the reading surface), the `(site)` chrome components in
`src/lib/themes/waymark/` (its `SiteHeader.svelte` and `SiteFooter.svelte`), and the `/styleguide` route. It is written for an
implementing agent, so it leads with the rules that are easy to break and not visible in the markup,
then the tokens, the type, the recipes, the component model, the cairn theme opt-in identity layer, and
the re-skin recipe.

The live demo is `/styleguide`. The exhaustive oklch values live in `tokens/tokens.json`, the single source; `tokens/tokens.css` is built from it. The
design criteria and the settled-design appendix (the chosen faces, the values, the layouts, the
carry-forwards) are in the design bar
([`https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/specs/2026-06-25-cairn-b2-design-bar.md`](https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/specs/2026-06-25-cairn-b2-design-bar.md)),
which predates the neutral default and records the earlier branded starting point that became the
cairn theme.

**Where cairn's own register lives (Geoff, 2026-09-13).** The admin and cairn.pub are cairn's
face, "the 'brand' such as it is", and share one set of recipes: the admin's Warm Stone tokens, the
Bricolage Grotesque display face (wordmark and page title only), IBM Plex Sans body text, and the
recipes in `admin-design-system.md`. The two do not share a voice. The admin's copy follows the
Voice section of that document, and cairn.pub's own prose follows the developer drafting brief in
`docs-register.md`. cairn.pub adopts the recipes as a public reading surface
(a wider measure, calmer density) and starts from the admin tokens, never a generated theme.
Waymark is the chassis every new site reskins, so it stays neutral: "not stock DaisyUI" means
craft (type scale, spacing, restraint), never a cairn identity a site would have to strip out.
A move that would brand Waymark, such as rotating its primary hue toward cairn's or adopting
the admin's type pairing, is out. Record: `https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/internal/record/2026-09-13-blueprint-design-spike.md`.

## Load-bearing rules (break these and the theme renders wrong)

- **`themes: false`, then two custom themes.** `theme.css` sets `@plugin "daisyui" { themes: false; }` to
  drop DaisyUI's built-in light/dark themes, which otherwise claim `:root` and override the palette (a
  real bug: a pure-white `base-100` instead of the theme's own paper, until `themes: false`). The
  `light` (default) and `dark` (`prefersdark`) themes are then defined via
  `@plugin "daisyui/theme"`. Every house theme names its two DaisyUI blocks `light` and `dark` (the admin differs:
  id `cairn-admin`, name "Warm Stone").
- **The token grammar matches the admin; only the palette differs.** The role names, the `-content`
  pairs, the on-surface `-ink` customs, the radius/size/border tokens, and the inline-doc convention are
  identical to `cairn-admin.css`. This is differentiator #4 (one design language across the admin and the
  public site). Hold the grammar; vary only the palette. The corner ladder's three VALUES also start
  identical to the admin's (ruling 2), a shared family default rather than only a shared name; a
  re-skin is still free to retune them (recipe step 7).
- **The on-surface inks are `--cairn-*-ink`, never `--color-*-ink`.** The status inks (the darker
  on-surface tones for the callout and alert titles and left rules, and the code highlighter's
  string/function/number colors) are `--cairn-{info,success,warning,error}-ink`. `prose.css` referencing
  the wrong prefix (`--color-*-ink`) was a GATE 2 blocker: a bare `var()` with no fallback fell back to
  body ink and `currentColor`, silently flattening the directive surface. The **token-resolution gate**
  (`check:public-tokens` and `test:reskin`) now fails the build on any `prose.css` or code-ramp
  `var(--token)` that no block defines, so this class of bug is a red gate.
- **The status ink seam (recipe step 6).** A status fill is too light to read as small text, so each
  status carries a fill (in the `@plugin` block) and a separate, darker on-surface ink of the same
  hue. The ink follows the fill: `cairn-public.css` derives it as `color-mix(in oklab,
  var(--color-<status>) 50%, var(--color-base-content))`, so retuning a fill retunes its ink in both
  schemes. A theme hand-tunes an ink only by overriding `--cairn-<status>-ink` in its daisyUI block,
  and only then does it retune the fill and the ink together, or the directive text and the code
  colors desync from the fills.
- **The CTA never reads `--color-neutral` directly.** `--color-neutral` inverts to a LIGHT value in dark
  mode, which turned the CTA into the brightest slab on the page (the GATE-1 bug). The CTA reads the
  `--cairn-cta-*` pair: light is the near-black house-ad with a paper button; dark is a recessed
  `base-200` panel with a `base-300` border and a solid `primary` button.
- **The highlighter emits classes, not inline styles.** The engine's build-time Shiki highlighter
  (`src/lib/render/highlight.ts`) emits `.cairn-tok-*` token CLASSES with no inline style, because cairn
  strips every inline style (the sink guard in `src/lib/render/sanitize-schema.ts`). The engine OWNS the
  `.cairn-tok-*` class contract, exactly like the `.cairn-place-*` figure contract; the site styles the
  classes from `--cairn-code-*` in `theme.css`. Recoloring the theme recolors code with no markup change.
- **The reading route ships no client highlighter.** The article route is server-rendered
  (`+page.server.ts`), so Shiki runs at build/prerender and in the Worker SSR, never in the reading
  route's client bundle. Shiki is a lazy chunk in the admin editor preview only (so the preview matches
  the public page), behind a dynamic `import('shiki')`.
- **`theme.css` is the one linked sheet, and it `@import`s `prose.css` and the fonts.** `theme.css` is
  linked by the `(site)` layout AND the editor preview config (`preview.stylesheets`) through a `?url`
  import, so the reader and the author see the same surface (preview parity). It `@import`s the Fontsource
  font CSS and `prose.css`, so one sheet carries the theme, the fonts, and the reading surface.
- **The fonts are self-hosted (Fontsource variable), registered as `"<Name> Variable"`.** The tokens name
  them exactly: `--font-display: 'Figtree Variable'`, `--font-body: 'Source Sans 3 Variable'`,
  `--font-mono: 'Source Code Pro Variable'`, with system fallbacks. They are the default first paint
  (CLS-safe, no third-party font origin).
- **Three prose gestures are opt-in, not default.** The cairn-glyph `hr`, the diamond `ul` bullet, and the
  margin-hanging pull-quote are scoped under `.prose[data-flourish]` in `prose.css`, never deleted. The
  neutral default renders a plain hairline, the standard list marker, and an in-column pull-quote. See
  [The cairn theme: the opt-in identity layer](#the-cairn-theme-the-opt-in-identity-layer).

## Tokens

The exhaustive oklch values are in `tokens/tokens.json`; this is the structure.

- **The DaisyUI role tokens** (the two `@plugin "daisyui/theme"` blocks): the `base-100/200/300` plus
  `base-content` ladder, a clean near-white to near-black progression with no hue tint; `primary` plus
  `primary-content` (the deep ink-blue accent); `secondary`, `accent`, `neutral` plus their `-content`;
  the `info/success/warning/error` fills plus `-content`; and the geometry (`--radius-selector:
  0.25rem`, `--radius-field: 0.375rem`, `--radius-box: 0.5rem`, the admin's own corner ladder by
  ruling 2, plus `--size-field/selector`, `--border`, `--depth: 0`, `--noise: 0`).
- **The cairn-authored customs.** The engine's `cairn-public.css` holds the roles: `--color-muted`, the
  `--cairn-{info,success,warning,error}-ink` set, `--color-card-border`, `--cairn-shadow` (the
  theme-adaptive elevation), the focus ring, `--flow-space`, and the code ramp (`--cairn-code-*`, each
  reading a role). The theme's own `:root` (with dark siblings under `@media (prefers-color-scheme:
  dark)`) holds the `--cairn-cta-*` pair and any override of an engine role; `tokens.css` holds the type
  scale (`--text-step--1`..`-5`, the leadings, the tracking), the measure (`--container-measure: 44rem`,
  about 66ch, and `--container-measure-wide`), the fluid space scale (`--spacing-*`), and
  `--font-weight-heading`.
- Light values sit on `:root`; the dark siblings sit under the same `prefers-color-scheme` query DaisyUI
  uses for `dark`, guarded by `:not([data-theme])`, so an explicit choice wins over the system
  scheme. The header's theme toggle (`SiteHeader.svelte`) sets `data-theme="dark"`/`"light"` on
  `<html>`, persisted to a `cairn-site-theme` cookie a no-flash inline script in `app.html` reads before
  first paint; the customs' `[data-theme='dark']` block duplicates the dark values unconditionally,
  the same shape DaisyUI's own compiled theme blocks use.

## Type

A committed editorial pairing: a humanist sans display face over a workhorse sans body, so the whole
surface reads as one clean sans-serif voice with no serif accent.

- **Figtree** (display): `h1`/`h2`/`h3`, the masthead, entry titles, pull-quotes, the brand wordmark, and
  stat numbers. Weight ~600.
- **Source Sans 3** (body and UI): body, lead, captions, nav, footer. `strong` at weight 650.
- **Source Code Pro** (mono): inline and fenced code.
- The scale is fluid `clamp()` on a ~1.24 ratio, body a comfortable 17px across its own vw range
  (its floor keeps the pre-existing mobile size; only its ceiling is anchored, see below), the
  heading-rhythm rule binding a heading to the text it introduces (large space above, tight below).
  The display steps (`--text-step-2` through `-5`, covering `h3` through `h1`/masthead) sit one step
  back from the ratio a display serif used: a sans face reads large at a lower size than a serif did
  at the same step. Every step's ceiling, including body, is anchored so it does not compound with
  the root clamp below: the root carries body the rest of the way to about 19px at ultrawide, while
  each step's floor stays at its original, pre-anchor size so the mobile end never shrinks.

### Type scale derivation

The whole scale is anchored so body (`--text-step-0`) tops out at 1.0625rem, 17px at the 16px root
`site.css`'s own root clamp floors at below 1440px. Below that anchor, `html`'s root `font-size` is
a separate fluid clamp (16px to 18px, active 1440 to ~2200px); a step expressed in rem multiplies
whatever the root currently is, so an unanchored step's own vw-driven ceiling riding a root that is
also growing overshoots, to about 21-22px body at desktop-and-up widths. Every step's ceiling is
rescaled by the same factor (0.871, the ratio from a 1.22rem step-0 ceiling to the 1.0625rem one),
which holds every step-to-step ratio and leaves exactly one fluid mechanism active per width range:
the root clamp alone supplies the 1440-to-2200px growth, landing body at about 17px at 1440px and
about 19px at 2560px.

The floor of each step, though, is the pre-rescale value, not the 0.871-scaled one; a uniform
rescale would also shrink the comfortable phone floor (body would read about 14.85px at 320px), and
the mobile end never had the desktop-overshoot problem the ceiling rescale fixes. Each middle term
is a standard Utopia fluid interpolation between that unscaled floor and the rescaled ceiling, over
the same 320-to-1240px viewport range the file's fluid space scale uses. For step-0 the floor
(1.06rem) and ceiling (1.0625rem) are only 0.0025rem apart, so it lands effectively constant at
1.06rem, which is correct: the visible growth from 17px to 19px above 1440px comes from the root
clamp, not from this step. Step--1 (caption, meta) is narrower still: its floor (0.84rem) is larger
than its own rescaled ceiling (0.80rem), because captions were already comfortably sized and never
had an overshoot to fix; a CSS `clamp()` whose minimum exceeds its maximum resolves to the minimum
unconditionally, so this step is deliberately pinned at 0.84rem below 1440px width and grows only
with the root clamp above it.

`--text-step--2` sits outside this rescale: the header's tracked eyebrow nav wants a size a notch
under the caption step, so it is its own small, mostly-flat clamp rather than a derived term in the
Utopia ladder.

## The ultrawide posture (locked)

Above ~1440px the root font-size scales smoothly via a `clamp()` on `html` (`site.css`) to ~112.5%
at ~2200px and holds flat past that cap; at or below 1440px it floors at exactly 1rem, so a laptop
or a standard desktop renders unchanged. Because the whole theme is rem-based, the reading measure
(`--container-measure: 44rem`) included, this one root value grows the entire surface
proportionally rather than the layout reflowing into a wider grid or new columns at the ultrawide
breakpoint. That keeps the measure discipline (the column widens by the same percentage as the type
that fills it, never past a comfortable line length) while a 2560px render fills meaningfully more
of the viewport than a layout pinned to its 1440px proportions.

## The chrome (`SiteHeader.svelte`, `SiteFooter.svelte`)

- A sticky header on a translucent `base-100` (`color-mix … 88%` plus `backdrop-filter`) with a
  `--color-card-border` hairline: the cairn brand mark (four stacked stones, in `primary`) plus the
  display-face wordmark on the left, the primary nav on the right (`--color-muted` to `base-content` on
  hover, `aria-current` to `primary` at weight 600). `html { scroll-padding-top: <header height> }` keeps
  a focused in-page anchor clear of the sticky band.
- The skip link is the first focusable element and targets `<main id="main" tabindex="-1">`. The
  `tabindex` is load-bearing: without it, Firefox and Safari move the position but not keyboard focus.
- The footer is on `base-200`, with the brand, a footer nav, and a fine-print line over a hairline.
- **The header and footer inner content caps at `--container-measure` (44rem), not
  `--container-measure-wide`.** A design review found the chrome centering independently at the wider
  measure while the article and home body center at the narrower one, so the two shared no edge. Both
  chrome components now cap at the same measure as `.site-main`, so their content's left (and right)
  edge lines up with the body copy at any viewport. The styleguide's own swatch-grid sections still
  widen to `--container-measure-wide` (a documented, separate exception for that page); its lead
  paragraph and notes, at the narrower measure, line up with the chrome above and below them.

## The eyebrow (uppercase, letterspaced, `--tracking-eyebrow`)

The micro-label device reads as a kicker over a heading. Dose it where it differentiates one section
from a sibling on the same page, not on every masthead: a lone section-opening heading (the home
masthead, the styleguide masthead) needs no kicker repeating what the heading already says, but the
home's "Latest" lead card over its "Archive" index gives the label something to differentiate, so it
earns its place there. The video-facade's platform name (`YouTube`/`Vimeo`) is the other live use: it
names which platform a link goes to, which is information the reader cannot get elsewhere on the card.

## The reading surface (`prose.css`)

Scoped to `.prose`, every element derived from the roles, the measure capped at `--container-measure`.
The elements: the `h1` title and `h2`/`h3` on the display face with the binding rhythm; the lead; an
accent-bordered blockquote and a pull-quote that sets in the display face, in-column by default; the
inline-code chip; the `pre.shiki` code block (colors from the `.cairn-tok-*` rules in `theme.css`); the
standard `ul` marker and a display-face-number `ol` marker; GFM task lists styling the real disabled
checkbox (the engine adds its `aria-label` through `rehypeTaskListA11y`); bordered, zebra tables; the
`hr` as a plain hairline; and figures on the `center`/`wide`/`full` contract. Every `.prose a` and future
interactive control gets the `:focus-visible` ring (2px `primary`, 2px offset, both read from
`cairn-public.css`'s `--cairn-focus-ring-outline`/`--cairn-focus-ring-offset`, the one source for the
whole site) plus a `base-100` halo so the ring reads against the tinted callout grounds. The directive
components (callout note/tip/warning,
alert) are styled under `.prose` so they beat DaisyUI's bundled `.alert`/`.card`, each tone reading its
`--cairn-*-ink`.

## The cairn theme: the opt-in identity layer

The cairn theme was the template's original branded identity: a display serif (Fraunces), a
warm-tinted paper, and three signature prose gestures. Geoff's 2026-07-04 ruling made Waymark neutral
by default, so a consumer site starts from a clean, opinion-free surface, and the cairn theme becomes
something a site opts into rather than something it has to opt out of. `cairn.pub`, the living demo of
making Waymark your own, is the intended home for the full cairn-theme restyle.

Two separate levers carry it, because they are two separate kinds of change:

- **The three prose gestures are a runtime hook.** The cairn-glyph `hr`, the diamond `ul` bullet, and the
  margin-hanging pull-quote each have a flourish rule already written in `prose.css`, scoped under
  `.prose[data-flourish]` and never deleted. A theme brings all three back at once by adding a
  `data-flourish` attribute to the `.prose` root; no CSS edit, no markup change beyond the one attribute.
- **The display face and the paper tint are a token edit.** Swapping `--font-display` back to a display
  serif and retuning the `--color-base-*` ladder toward a warm tint are ordinary re-skin edits in
  `theme.css` (see the re-skin recipe below), the same lever any re-skin uses. They are not gated by the
  `data-flourish` hook, because a font or a paper hue is a standing choice for a theme, not a per-page
  toggle.

A full cairn-theme restyle is therefore both: the token edit for the face and the paper, plus the
`data-flourish` attribute for the three gestures.

## The component model (you own it)

- **The directive registry** (`cairn.config.ts`): the callout (note/tip/warning), the alert, the icon, the
  video facade, the pull-quote, the CTA, the FAQ, and the banner island. Markdown-authored, the
  render-component pattern. A site extends the registry or adds directives.
- **The own-it components**: the chrome, the page compositions (Home, the article wrapper, the
  styleguide), and the token-styled DaisyUI primitives (button, card, badge, tabs, accordion, CTA, stat).
  Copy-in `.svelte` files the site owns and extends, with no version lock on the look.
- **The home composition**: the newest entry gets a lead treatment (a larger title, an excerpt, an
  explicit "Read the post" link) above a tightened archive index, rather than one flat chronological
  list. A tag-filter narrowing flattens back to a plain list of exactly what matched; the lead is a
  browsing-composition device, not part of the search result.
- **The ownership seam**: the site owns `prose.css` and the page-composition components; the engine owns
  the prose HTML structure (the rehype pipeline output) and the build-time highlighter. A developer
  restyles the reading surface without forking the engine; changing the emitted HTML shape is an engine
  concern.
- `/styleguide` is the single growing demo surface, and its reading-surface sample now exercises every
  registered directive, not a subset.

## The re-skin recipe (the committed N)

One directory (`src/lib/themes/waymark/`) holds the theme, and its token values are in `tokens/tokens.json`: edit a value there, then run `node scripts/theme/build-tokens.mjs src/lib/themes/waymark`, which writes `tokens/tokens.css`. The committed N is the brand-and-base headline (about fourteen
values, light and dark): rotate `--color-primary`'s hue (hold lightness and chroma for contrast-stable
recolor), and edit the `base-100/200/300` ladder and `base-content`. Optionally swap the two `--font`
tokens, retune the one type ratio, or the one space-scale step. A full status rebrand is more, because
each status carries a fill (the `@plugin` block) and an on-surface ink (the `--cairn-*-ink` layer, step
6), which follows the fill unless the theme overrides it. The prose reading surface is included at zero extra edits, because it reads the same roles. The CI
gates prove it: `check:public-tokens` (the audit's public scope: `public-literals`, `theme-conformance`,
`theme-contrast`) and `test:reskin` (the hue-rotated theme and the stripped-inks theme clear AA, the
prose is single-source).

## Accessibility

- The **dual-gamut contrast gate** is `cairn-audit`'s `theme-contrast` rule
  (`src/lib/audit/rules/static/theme-contrast.ts`), run over the showcase by `check:public-tokens`
  (`scripts/checks/check-public-scope.mjs`): every role/`-content` pair, `primary` on `base-100`, muted, and the
  on-surface inks on `base-100`, `base-200`, and their callout tints clear AA in both sRGB and P3 in every
  scheme. `theme-conformance` fails on a dangling `var()`. The **re-skin fixture**
  (`scripts/lab/reskin-fixture.mjs`) proves a hue rotation and Waymark with its hand-tuned inks stripped
  both hold AA, and that the prose has no second color source.
- A consistent `:focus-visible` language (2px `primary`, 2px offset) across the chrome, the reading
  surface, and the styleguide, with the `base-100` halo on tinted grounds. `scroll-padding-top` for the
  sticky header. The skip link plus `<main tabindex="-1">`.
- All motion is gated behind `prefers-reduced-motion`. The default fonts are the first paint, CLS-safe.

## Transferable rules from the admin design arc (2026-07-15)

The admin refinement arc ruled several grammars that are METHOD, not admin values, and Geoff
ratified the family direction: cairn's own artifacts (Waymark, the chassis, the admin) express one
design system — an editor moving between admin and a scaffolded site should feel one hand. These
rules apply here in the theme's own palette and faces; the admin's values (Warm Stone, the violet,
its component recipes) never cross over, with one named exception: the corner ladder and the
uncolored-outline hairline edge are shared family geometry and edge grammar, not admin values
(ruling 2, the 2026-09-26 theme identity design). The starter takes the admin's own three radius
tokens and the same hairline-outline mechanism, each keeping its own palette; see "The starter
template's design" in `admin-design-system.md`. The Waymark/chassis alignment pass in ROADMAP
executes the wider application; until it runs, these are the standard new theme work is held to:

- **The proximity spacing scale.** Vertical gaps come from one named 4/8px scale where the SIZE
  carries the structure: a small step (8px) hugs elements within a group, a medium step (12px)
  marks an element that belongs to its neighbor, larger steps (16/32/40px) separate zones and set
  the page's one loose element apart. Uniform gaps at every boundary read as strict but say
  nothing; the scale's steps should do grouping work borders would otherwise do. (Admin reference:
  the scale comment in `src/lib/admin/cairn-admin.css`.)
- **Tracking keys to optical size and weight, never element role.** Small semibold text closes its
  counters and takes a small positive tracking step; mid-size medium labels a smaller one; body
  and meta stay normal. Measure the real rendered size before assigning a band (the admin's
  buttons measured 12px/600 despite reading as "medium buttons").
- **The display-face keming audit.** Before shipping negative tracking on ANY display face at any
  size, check the rn/rm letter pairs ("Cairn" read "Caim" at bold+tight). Waymark's own display
  faces owe this audit at the alignment pass.
- **The accent budget.** Count the attention-demanding moments at rest per surface, not only the
  accent's intensity; reserve semantic hues (red destructive-confirm-only, amber
  needs-attention-only) and let weight and ink carry secondary emphasis.
- **The taste-fork method.** Design forks render as throwaway static-HTML compare pages carrying
  the REAL compiled styles and real markup, candidates annotated with measured values (the
  measured-ruler device), never adjectives; the owner picks from rendered evidence. Pattern:
  the arc's `design-candidates/` pages.

## Vertical alignment mechanics

The same doctrine as the admin's own (`.claude/skills/cairn-following-admin-design/references/admin-design-system.md`, "Vertical alignment
mechanics"), stated here in Waymark's register because it governs a public row the same way it
governs an admin one. These are chassis mechanics: how a row's declared alignment resolves in the
browser, never a constraint on a consumer's own `render`.

**The measured public corpus found ZERO rows above the 2px bar.** The 2026-08 cairn-wide inventory
rendered the `(site)` chrome, the representative article page, and `/styleguide` at all five
viewports in both themes and found nothing to fix. What follows is doctrine for the next theme
port, not a record of repairs: hold it while building a new chassis surface, the same way the
admin's own recipes hold it today. Because that measurement found nothing above the bar, no
numeric compensation test exists for the public surfaces; the trigger for writing one is the
first public row that fails a read, answered with a geometry test in the shape of the admin's
`vertical-alignment-recipes.test.ts`.

### The two-class diagnosis

Ask one question about a row before touching it: is this pair two runs of type, or is it something
else beside a run of type?

- **Two runs of type share a BASELINE.** A mixed-size pair that shares a baseline has centres that
  diverge by exactly the cap-height ratio, and that divergence is correct typography, not a defect.
  Levelling such a pair on centres is the bug.
- **Anything else beside a run of type shares an INK CENTRE.** An icon, a control, or a painted
  chip has no baseline worth sharing; what levels it is its visible content against the text's cap
  centre. The converse holds too: a pair the row deliberately centred has baselines that diverge by
  design, and levelling those baselines is equally a bug.

A padded chip is a BOX, not a run of type, so its padding-box centre is the reading. An icon beside
a text block pairs with that block's FIRST LINE, never the block, because the eye reads the icon
against the line it sits beside.

### Metric by pair class

| Pair | Metric | Read it off |
| --- | --- | --- |
| text beside text | alphabetic baseline | the element that renders the line, never its container |
| text beside text, in a row that declared a centre | cap centre | as above |
| icon beside text | ink centre against cap centre | SVG ink through the screen CTM, not the `<svg>` box |
| control beside text | border box centre against cap centre | the control's own border box |
| chip or badge beside text | padding-box centre against the line box | the painted box, not the type inside it |
| glyph inside a button or chip | cap centre against padding-box centre | the glyph and its own container |

### The four measurement traps

Reasoning about vertical alignment from source markup does not work. Horizontal alignment is
box-level, and CSS talks about boxes, so reasoning from source lands close to reality; vertical
alignment is ink-level, and the eye centres a glyph's visual mass while CSS centres its line box.
Four traps caught the tooling that measured this corpus, and they bind any future measurement of a
Waymark surface:

1. Pair an icon with a multi-line block's FIRST LINE, never the block.
2. Read type metrics off the element that renders the line, never a wrapping container.
3. Measure ink, not element boxes: `getBBox()` through the screen CTM for an SVG, `getClientRects()`
   on a `Range` for text. An element box is acceptable only for a control whose border box is the
   visual object.
4. A padded chip is a box, not a text run: scoring it text-beside-text and comparing baselines
   manufactures a delta equal to the cap-height ratio.

No doubt signal fires while authoring a row like this, because `items-center` reads as its own
confirmation, which is why the class survives review even when it is wrong. Compose the row, then
measure it, rather than trusting the read.

## Pointers

- The theme and the re-skin recipe: `src/lib/themes/waymark/theme.css`. The reading surface:
  `src/lib/stock/prose.css`. The chrome: `src/lib/themes/waymark/` (`SiteHeader.svelte`, `SiteFooter.svelte`).
- The live demo: `/styleguide`. The criteria and the settled design: the design bar
  ([`2026-06-25-cairn-b2-design-bar.md`](https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/specs/2026-06-25-cairn-b2-design-bar.md)).
- The gates: `scripts/checks/check-public-scope.mjs` (the audit's public-scope rules),
  `scripts/lab/reskin-fixture.mjs`, and the `design.yml` workflow. The engine highlighter: `src/lib/render/highlight.ts`.

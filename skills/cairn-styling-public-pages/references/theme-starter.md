# Theme starter

One complete daisyUI theme block. Every theme names its blocks `light` and `dark`, the names of two built-in daisyUI themes, so daisyUI fills any key a block leaves out with that built-in theme's value. Copy the block into `src/theme/tokens/tokens.css` once per scheme, set `name` to `dark` and change `default`, `prefersdark`, and `color-scheme` for the second scheme, and replace every value.

```css
@plugin "daisyui/theme" {
  name: "light";
  default: true;
  prefersdark: false;
  color-scheme: light;

  --color-base-100: oklch(98% 0 0);
  --color-base-200: oklch(95% 0 0);
  --color-base-300: oklch(90% 0 0);
  --color-base-content: oklch(25% 0 0);
  --color-primary: oklch(45% 0.1 250);
  --color-primary-content: oklch(99% 0.01 250);
  --color-secondary: oklch(50% 0.02 75);
  --color-secondary-content: oklch(99% 0.005 75);
  --color-accent: oklch(52% 0.07 235);
  --color-accent-content: oklch(99% 0.01 235);
  --color-neutral: oklch(27% 0.01 70);
  --color-neutral-content: oklch(97% 0.003 75);
  --color-info: oklch(55% 0.1 235);
  --color-info-content: oklch(99% 0.01 235);
  --color-success: oklch(54% 0.12 150);
  --color-success-content: oklch(99% 0.01 150);
  --color-warning: oklch(80% 0.13 78);
  --color-warning-content: oklch(28% 0.05 78);
  --color-error: oklch(58% 0.19 27);
  --color-error-content: oklch(99% 0.01 27);
  --radius-selector: 0.25rem;
  --radius-field: 0.375rem;
  --radius-box: 0.5rem;
  --size-selector: 0.25rem;
  --size-field: 0.25rem;
  --border: 1px;
  --depth: 0;
  --noise: 0;
}
```

`name` is the string `data-theme` selects and the cookie stores. `default: true` marks the first-visit scheme and `prefersdark: true` the block a dark system selects. `--color-base-300` is the divider and border color, not a background for text. `--depth` and `--noise` are `0` or `1`.

A hand-tuned ink, `--color-muted`, or `--cairn-<status>-ink` goes in this block too, and in the other scheme's block. [Retheme by tokens](retheme-by-tokens.md) ("Where a value goes") covers the keys that cannot go here.

A scaffolded site edits `src/theme/tokens/tokens.css` directly. The tokens build that regenerates that file from `tokens/tokens.json` ships in the cairn-cms repository, not in a scaffolded site, so a site that edits the CSS leaves `tokens.json` as the theme's original source. In the repository, edit the theme's `tokens/tokens.json` and run the tokens build. For a theme the package holds, then run `npm run package`. For any other theme, lay it in with `node scripts/theme/roots.mjs <siteDir> <id>`.

## The design scale

The stock `tokens.css` defaults every design-scale key inside `@theme`, so a key a theme omits still generates its named utility. The contract does not count that default as the theme's definition. A theme's built sheets declare each name in `tokens.required` in each color mode and each option value, and a chassis or engine default never fills that gap.

The required design-scale names are:

- The three faces, `--font-body`, `--font-display`, and `--font-mono`.
- The type steps `--text-step--2` through `--text-step-5`.
- The spacing steps `--spacing-3xs` through `--spacing-2xl`.
- The leadings `--leading-body`, `--leading-snug`, and `--leading-tight`, and the trackings `--tracking-eyebrow` and `--tracking-tight`.
- The two measures, `--container-measure` and `--container-measure-wide`.

Redeclare each in the theme's `@theme` block, after the `tokens.css` import. The required roles also include `--cairn-eyebrow-case`, `--cairn-scroll-cue`, `--cairn-shadow`, `--color-muted`, `--color-card-border`, the four `--cairn-<status>-ink` names, the five `--cairn-cta-*` keys, and `--cairn-caption-tracking`.

`--font-weight-heading` and `--cairn-heading-case` are defaulted and not required. `--cairn-heading-case` is a plain role in a lowest layer rather than a key in `@theme`, since `text-transform` has no Tailwind namespace. The chassis sets it to `none`. A theme overrides it in each daisyUI block, or in its `:root`, and leaves it out to keep headings as authored.

Both daisyUI blocks are the theme's to write, since the chassis declares none. Waymark's `SiteHeader.svelte` reads `text-step--2` for the tracked nav, and the chassis scale starts at `--text-step--1`, so the theme supplies that step.

## The theme's own classes

A class prefix names its owner. The stock composition primitives (`cairn-card`,
`cairn-band`, `cairn-section`, `cairn-hero`, and `cairn-sidebar-layout`) take `cairn-*`, and a theme
colors them through tokens without restyling their structure. A theme's own chrome and page classes
take `site-*`, as its custom properties do. A directive class with no prefix, such as `.callout` or
`.alert`, comes from the stock directive vocabulary, and a theme renames it through a renderer.

Tailwind's utilities sit in `@layer utilities`, and an unlayered rule beats any layered rule,
whatever its specificity or order. A theme's plain container class that sets `margin: 0 auto` also
sets the block margins to zero, so an `mt-*` or `mb-*` utility on the same element does nothing. Write
the single-axis longhand, `margin-inline: auto`, in any unlayered class that might share an element
with a spacing utility.

## See also

- [Retheme by tokens](retheme-by-tokens.md) covers where each token lands.
- [What a theme directory holds](theme-directory.md) covers the contract and the build.
- [Checking a theme](checking-a-theme.md) covers the theme check, the viewer that renders a theme under each option and width, and the audit rules.

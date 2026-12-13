// cairn-cms: the invisible-craft gate, graduated into the packaged cairn-audit engine's static
// rules: motion-band, gap-scale, and token-colors, joined by the admin-only motion-property,
// motion-vocabulary, and motion-hover-gate
// (src/lib/audit/rules/static/{motion-band,gap-scale,token-colors,motion-property,motion-vocabulary,motion-hover-gate}.ts).
// The regex substrate this gate used to carry (a hand-rolled comment stripper plus five
// duration/bracket/color patterns) is gone; svelte/compiler and the built-sheet resolver are the
// substrate now, exercised by the audit's fixture suite
// (src/tests/unit/audit/rules/{motion-band,gap-scale,token-colors,motion-property,motion-vocabulary,motion-hover-gate}.test.ts).
//
// The budget this gate used to read from scripts/invisible-craft-budget.json is gone too, its
// eleven entries each resolved one of three ways in the graduation's no-drift proof (see the
// graduation commit for the full accounting): a genuine false positive the new rules'
// scale/remit computation now recognizes as compliant, needing no suppression at all
// (MediaHeroField's `pl-[3.875rem]`, CairnAdminShell's `mt-[12vh]`, EditPage's safe-area
// `pb-[calc(0.5rem+env(safe-area-inset-bottom))]`); a site outside the graduated engine's audited
// scope (`preview-doc.ts`'s embedded iframe-srcdoc string, a `.ts` module rather than a `.svelte`
// component or a named CSS file); the showcase theme's ratified 650ms carousel crossfade,
// migrated to a co-located `cairn-audit-disable-next-line motion-band` directive at the site; or the showcase theme's achromatic
// `--color-base-*` ladder and `--cairn-shadow` color-mix blacks, resolved by naming `theme.css` in
// `paletteFiles` below, the same declared-palette-site exclusion `cairn-admin.css` already carries
// from `token-colors` (config.ts's `DEFAULT_PALETTE_CSS_FILES`).
//
// The scan scope is this gate's own, named here rather than inherited from the engine's consumer
// defaults, because a graduation may not shrink the ground the gate covered. The engine's default
// scope is a consumer site's admin surfaces; this gate also owns the showcase chassis, routes, and
// theme, which the pre-graduation gate walked and the default scope does not name. One root the old
// gate walked is deliberately absent: `.ts` modules with an embedded style string (outside the
// engine's CSS-family substrate). Every named root must exist, so a rename fails the gate rather
// than quietly narrowing it.
//
// The run hands `runStatic` every rule except the public-scope ones: this gate's scan roots are its
// own, so the public scope (and its empty-scope error) has no place in it, and leaving only those
// rules out keeps every suppression resolving against the same rule set as before.
//
// Wired as `npm run check:invisible-craft`.
import { existsSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { themeDir } from '../theme/roots.mjs';
import { scopeReport } from './audit-gate.mjs';
import { ROOT, runCheck } from './shared.mjs';

const RULE_IDS = [
  'gap-scale',
  'token-colors',
  'motion-band',
  'motion-property',
  'motion-vocabulary',
  'motion-hover-gate',
];
/** The directories this gate audits, every one of which must exist in the tree. */
export const SCAN_SCOPE = [
  'src/lib/admin',
  'src/lib/public',
  'src/lib/admin-toolkit',
  'src/lib/stock',
  'examples/showcase/src/chassis',
  'examples/showcase/src/routes',
  'examples/showcase/src/theme',
];
/**
 * The admin-only roots `motion-property`, `motion-vocabulary`, and `motion-hover-gate` resolve
 * over instead of `SCAN_SCOPE`: the engine's admin frame plus the one showcase route that is
 * shaped like a consumer's admin screen. `DEFAULT_ADMIN_SCOPE` (config.ts) names three roots,
 * `src/routes/admin` first; that root does not exist in this tree (the library carries no
 * `src/routes` at all), which is why this gate names its list rather than taking
 * `DEFAULT_ADMIN_SCOPE`. `src/lib/public` stays out of this list even though `SCAN_SCOPE` carries
 * it: it renders public markup, so an admin-only motion rule reading it would gate a site's
 * public design rather than its admin frame.
 * `examples/showcase/src/chassis`, `examples/showcase/src/theme`, and the showcase's public
 * routes stay out on purpose: they carry no admin markup, and an admin-only rule reading them
 * would gate a site's public design rather than its admin frame.
 */
export const ADMIN_SCOPE = [
  'src/lib/admin',
  'src/lib/admin-toolkit',
  'examples/showcase/src/routes/admin',
];
/**
 * Standalone CSS files this gate's CSS-family rules scan, beyond a component's scoped
 * `<style>` block. Waymark's palette declaration site is its folder's `theme.css` with the token sheet it
 * imports, `tokens/tokens.css`, built from the theme's tokens (the achromatic `--color-base-*`
 * ladder and the `--cairn-shadow` color-mix blacks are the point, not a hazard), so `main` also
 * passes both as declared palette sites (`static.paletteFiles`), which excludes them from
 * `token-colors` while every other CSS-family rule still scans them. `cairn-admin.css` lies under
 * `ADMIN_SCOPE`, so the three motion rules read it too; the theme sheets do not, so they do not,
 * while `gap-scale`, `token-colors`, and `motion-band` keep reading all three.
 */
export const CSS_FILES = [
  relative(ROOT, join(themeDir('waymark'), 'theme.css')),
  relative(ROOT, join(themeDir('waymark'), 'tokens/tokens.css')),
  'src/lib/admin/cairn-admin.css',
];

async function main() {
  try {
    const { DEFAULT_PALETTE_CSS_FILES, resolveConfig } = await import('../../dist/audit/config.js');
    const { exitCodeFor, formatReport } = await import('../../dist/audit/report.js');
    const { staticRules } = await import('../../dist/audit/rules/static/index.js');
    const { runStatic } = await import('../../dist/audit/run.js');
    const config = resolveConfig(
      ROOT,
      {
        static: {
          scope: SCAN_SCOPE,
          adminScope: ADMIN_SCOPE,
          cssFiles: CSS_FILES,
          paletteFiles: [...DEFAULT_PALETTE_CSS_FILES, ...CSS_FILES],
        },
      },
      (candidate) => existsSync(resolve(ROOT, candidate))
    );
    const report = scopeReport(runStatic(config, staticRules().filter((rule) => !rule.publicScope)), RULE_IDS);
    if (exitCodeFor(report) !== 0) return [formatReport(report)];
    console.log(formatReport(report));
    return [];
  } catch (err) {
    return [err instanceof Error ? err.message : String(err)];
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-invisible-craft', main);
}

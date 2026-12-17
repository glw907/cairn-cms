import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const libDir = fileURLToPath(new URL('../../lib', import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(libDir);

describe('engine isolation', () => {
  it('claims no SvelteKit routes (those are site code)', () => {
    const routeFiles = files.filter((f) => /[\\/]\+(page|layout|server|error)[.@]/.test(f));
    expect(routeFiles).toEqual([]);
  });

  it('imports only allowlisted stylesheets, so it injects no surprise global CSS', () => {
    const allow = [
      './cairn-admin.css',
      '../admin/cairn-admin.css',
      '@rodrigodagostino/svelte-sortable-list/styles.css',
    ];
    // The scaffold's modules hold the texts of a site's files as strings, so an import there runs in
    // the site, never in the engine.
    const scaffold = join(libDir, 'scaffold');
    const cssImports = files
      .filter((f) => (f.endsWith('.svelte') || f.endsWith('.ts')) && !f.startsWith(scaffold))
      .flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/(?<!@)import\s+['"]([^'"]+\.css)['"]/g)].map((m) => m[1]));
    for (const imp of cssImports) expect(allow, `unexpected CSS import ${imp}`).toContain(imp);
  });

  it('keeps the admin theme scoped to its data-theme', () => {
    const css = readFileSync(join(libDir, 'admin/cairn-admin.css'), 'utf8');
    // The CSS uses single-quoted attribute values; accept either quote style.
    expect(css).toMatch(/\[data-theme=['"]cairn-admin['"]\]/);
    // No bare global selectors that would reach a site's public pages.
    expect(css).not.toMatch(/(^|\})\s*(:root|html|body|\*)\s*\{/);
  });

  it('imports the admin stylesheet only from the admin and reproduction roots, so it loads only there', () => {
    // The compiled cairn-admin.css carries DaisyUI @keyframes and Tailwind @property rules that are
    // document-global by CSS spec. They cannot collide with a host's CSS because the sheet is
    // code-split to the routes that import it, and only these roots do, so it never loads on a host
    // page. Chrome isolation keeps host CSS off /admin from the other side. This pins that boundary;
    // importing the sheet anywhere else would leak the globals onto host pages. ReproContext.svelte
    // (src/lib/reproductions/) reaches the same file one directory up, so both relative specifiers
    // are matched.
    //
    // The reproduction root is the one importer that is not an admin route: a consumer reaches it
    // through @glw907/cairn-cms/reproductions and mounts it on an ordinary page, so the globals do
    // load there. That is the point of the root rather than a hole in the boundary. A mounted story
    // is a piece of the admin rendered outside it, and it needs the same sheet the admin does; the
    // page that mounts one is asking for exactly that, the way a docs page asks for a live editor.
    // The globals themselves are additive (named @keyframes and registered custom properties, no
    // element or :root selectors, which the scoping assertion above holds), so what they reach on a
    // host page is a name nothing else claims.
    const importers = files
      .filter((f) => f.endsWith('.svelte'))
      .filter((f) => /import\s+['"](?:\.\/|\.\.\/admin\/)cairn-admin\.css['"]/.test(readFileSync(f, 'utf8')))
      .map((f) => f.slice(f.lastIndexOf('/') + 1))
      .sort();
    expect(importers).toEqual(['CairnAdminShell.svelte', 'ConfirmPage.svelte', 'LoginPage.svelte', 'ReproContext.svelte']);
  });

  it('defines a dark Warm Stone palette under the dark theme root', () => {
    // The palette lives in the dark theme's daisyUI theme block, named for the dark root; the
    // plain root rule beside it carries cairn's own tokens and restates the color scheme.
    const css = readFileSync(join(libDir, 'admin/cairn-admin.css'), 'utf8');
    const dark = css.slice(css.indexOf('name: "cairn-admin-dark";'), css.indexOf("[data-theme='cairn-admin-dark'] {"));
    expect(css).toContain("[data-theme='cairn-admin-dark'] {");
    expect(dark).toContain('color-scheme: dark');
    for (const token of ['--color-base-100', '--color-base-content', '--color-primary', '--color-error']) {
      expect(dark, `dark theme missing ${token}`).toContain(token);
    }
  });
});

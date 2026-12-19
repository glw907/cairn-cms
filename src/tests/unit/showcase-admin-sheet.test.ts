// The admin sheet as the showcase's own Vite build emits it. The admin layout imports
// `src/admin.css`, which the site's `@tailwindcss/vite` compiles, so no step before the build writes
// a sheet. The Tailwind CLI compile of the same input is the reference the build must equal, and the
// layer order is the cascade the audit and the visual specs assume. CI installs the showcase after
// the engine's own unit run, so the suite installs it first when it is absent. The package build
// must exist: run `npm run package` before this test.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import postcss from 'postcss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ROOT = process.cwd();
const SHOWCASE = resolve(ROOT, 'examples/showcase');
const ASSETS = join(SHOWCASE, '.svelte-kit/output/client/_app/immutable/assets');
const CLI = join(SHOWCASE, 'node_modules/@tailwindcss/cli/dist/index.mjs');

/** The class names a sheet's selectors name, unescaped. */
function classesOf(css: string): Set<string> {
  const names = new Set<string>();
  postcss.parse(css).walkRules((rule) => {
    for (const match of rule.selector.matchAll(/\.((?:\\.|[\w-])+)/g)) names.add(match[1].replace(/\\(.)/g, '$1'));
  });
  return names;
}

/** The layer names a sheet declares at its top level, in order of first mention. */
function layerOrder(css: string): string[] {
  const seen: string[] = [];
  for (const node of postcss.parse(css).nodes) {
    if (node.type !== 'atrule' || node.name !== 'layer') continue;
    for (const name of node.params.split(',').map((part) => part.trim())) {
      if (name !== '' && !seen.includes(name)) seen.push(name);
    }
  }
  return seen;
}

describe('the showcase build', () => {
  let cli: Set<string>;
  let emitted: Map<string, string>;
  let scratch: string;
  /** The emitted sheets that hold every class the CLI sheet holds. */
  let found: string[];

  beforeAll(() => {
    if (!existsSync(join(ROOT, 'dist/admin'))) throw new Error('dist/admin is missing; run `npm run package` first.');
    if (!existsSync(CLI)) {
      // --ignore-scripts: the linked engine's prepare script would rebuild dist/ under the other tests.
      execFileSync('npm', ['ci', '--ignore-scripts', '--prefix', SHOWCASE], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
    }
    scratch = mkdtempSync(join(tmpdir(), 'cairn-admin-sheet-'));
    const out = join(scratch, 'admin.css');
    const node = (script: string, args: string[]) =>
      execFileSync(process.execPath, [join(SHOWCASE, 'node_modules', script), ...args], {
        cwd: SHOWCASE,
        stdio: ['ignore', 'ignore', 'inherit'],
      });
    node('@tailwindcss/cli/dist/index.mjs', ['-i', 'src/admin.css', '-o', out]);
    cli = classesOf(readFileSync(out, 'utf8'));
    node('vite/bin/vite.js', ['build', '--logLevel', 'error']);
    emitted = new Map(
      readdirSync(ASSETS)
        .filter((name) => name.endsWith('.css'))
        .map((name) => [name, readFileSync(join(ASSETS, name), 'utf8')]),
    );
    found = [...emitted]
      .filter(([, css]) => {
        const classes = classesOf(css);
        return [...cli].every((name) => classes.has(name));
      })
      .map(([name]) => name);
  }, 420_000);

  afterAll(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  it('the built admin sheet holds every class the CLI sheet holds', () => {
    expect(cli.size, 'the CLI compile found no class').toBeGreaterThan(400);
    expect(found, 'no emitted sheet holds the CLI sheet\'s classes').not.toHaveLength(0);
  });

  it('the built admin sheet opens with the layer order and is the only sheet that holds those classes', () => {
    expect(found, 'exactly one emitted sheet holds the admin classes').toHaveLength(1);
    const order = layerOrder(emitted.get(found[0])!).filter((name) => name !== 'properties');
    expect(order.slice(0, 4)).toEqual(['theme', 'base', 'components', 'utilities']);
  });
});

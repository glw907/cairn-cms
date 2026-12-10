// A throwaway package root that publishes `./stock/*`, for the gates that read the exports map and
// the built declarations. Each named file lands under `dist/stock`, so the wildcard expands to one
// subpath per declaration, as it does for the engine's own `dist`.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const made: string[] = [];

/**
 * Write a package root whose `exports` holds only `./stock/*`, with each declaration under
 * `dist/stock`, and return its path.
 */
export function stockPackage(declarations: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'stock-package-'));
  made.push(root);
  const exports = {
    './stock/*': { types: './dist/stock/*.d.ts', svelte: './dist/stock/*.js', default: './dist/stock/*.js' },
  };
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name: '@acme/lib', exports }));
  for (const [name, text] of Object.entries(declarations)) {
    const file = join(root, 'dist/stock', name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return root;
}

/** Remove every root {@link stockPackage} wrote. */
export function removeStockPackages(): void {
  for (const root of made.splice(0)) rmSync(root, { recursive: true, force: true });
}

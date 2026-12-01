import { describe, it, expect, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { repoRoot } from '../../../scripts/repo-root.mjs';

describe('repoRoot', () => {
  const made: string[] = [];
  const scratch = () => {
    const dir = mkdtempSync(join(tmpdir(), 'repo-root-'));
    made.push(dir);
    return dir;
  };
  afterEach(() => {
    for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it('walks past a nested package to the engine package at any depth', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: '@glw907/cairn-cms' }));
    const nested = join(dir, 'examples', 'site');
    mkdirSync(join(nested, 'scripts', 'a', 'b'), { recursive: true });
    writeFileSync(join(nested, 'package.json'), JSON.stringify({ name: 'site' }));
    expect(repoRoot(pathToFileURL(join(nested, 'scripts', 'a', 'b', 'tool.mjs')).href)).toBe(dir);
    expect(repoRoot(pathToFileURL(join(dir, 'tool.mjs')).href)).toBe(dir);
  });

  it('throws when no ancestor holds the engine package', () => {
    const dir = scratch();
    expect(() => repoRoot(pathToFileURL(join(dir, 'tool.mjs')).href)).toThrow(/no @glw907\/cairn-cms package\.json/);
  });

  it('finds this repository from a script three levels down', () => {
    const script = new URL('../../../scripts/theme/conformance/manifest.mjs', import.meta.url).href;
    expect(repoRoot(script)).toBe(resolve(import.meta.dirname, '../../..'));
  });
});

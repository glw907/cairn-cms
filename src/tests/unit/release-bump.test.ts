import { describe, it, expect, afterEach } from 'vitest';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { bump } from '../../../scripts/release/bump.mjs';
import { checkStableSource } from '../../../scripts/checks/check-stable-source.mjs';

const FIXTURE = resolve(__dirname, 'fixtures/release-bump/rc3');
const WRITTEN = [
  'CHANGELOG.md',
  'MIGRATION-NOTES.md',
  'package-lock.json',
  'package.json',
  'packages/cairn-cms-dev/package.json',
  'packages/create-cairn-site/package.json'
];

const roots: string[] = [];
afterEach(() => {
  for (const r of roots.splice(0)) rmSync(r, { recursive: true, force: true });
});

/** A copy of the rc3 fixture. */
function tree(): string {
  const root = mkdtempSync(join(tmpdir(), 'release-bump-'));
  roots.push(root);
  cpSync(FIXTURE, root, { recursive: true });
  return root;
}

function snapshot(root: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.name === '.git') continue;
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out[p.slice(root.length + 1)] = readFileSync(p, 'utf8');
    }
  };
  walk(root);
  return out;
}

interface Fake {
  dirty?: boolean;
}

/** A runner that answers the clean-tree check and records every command the bump runs. */
function runner(fake: Fake = {}) {
  const calls: string[] = [];
  const run = (cmd: string, args: string[]) => {
    const key = [cmd, ...args].join(' ');
    calls.push(key);
    if (key === 'git status --porcelain') return { status: 0, stdout: fake.dirty ? ' M package.json\n' : '' };
    return { status: 1, stdout: '' };
  };
  return { run, calls };
}

const DATE = '2026-11-04';

describe('bump', () => {
  it('changes exactly the six files and runs nothing past the clean-tree check', () => {
    const root = tree();
    const before = snapshot(root);
    const { run, calls } = runner();
    const result = bump(run, { root, version: '0.99.0-rc.4', date: DATE });
    expect(result.ok).toBe(true);
    expect(result.next).toMatch(/^Next: /);
    const after = snapshot(root);
    const changed = Object.keys(after).filter((p) => after[p] !== before[p]).sort();
    expect(changed).toEqual(WRITTEN);
    expect([...result.changed].sort()).toEqual(WRITTEN);
    expect(after['CHANGELOG.md']).toMatch(/^## 0\.99\.0-rc\.4\n\nReleased 2026-11-04\.\n\n<!-- release-size: minor -->/);
    expect(after['MIGRATION-NOTES.md']).toContain('## 0.99.0-rc.4');
    expect(after['MIGRATION-NOTES.md']).toContain('(./CHANGELOG.md#0990-rc4)');
    expect(after['MIGRATION-NOTES.md']).not.toContain('0990-rc3');
    const lock = JSON.parse(after['package-lock.json']);
    expect(lock.version).toBe('0.99.0-rc.4');
    expect(lock.packages['node_modules/other'].version).toBe('1.2.3');
    expect(calls).toEqual(['git status --porcelain']);
  });

  it('writes nothing on a second run', () => {
    const root = tree();
    bump(runner().run, { root, version: '0.99.0-rc.4', date: DATE });
    const once = snapshot(root);
    const result = bump(runner().run, { root, version: '0.99.0-rc.4', date: DATE });
    expect(result.ok).toBe(true);
    expect(result.changed).toEqual([]);
    expect(snapshot(root)).toEqual(once);
  });

  it('refuses a dirty tree and names git restore', () => {
    const root = tree();
    const before = snapshot(root);
    const result = bump(runner({ dirty: true }).run, { root, version: '0.99.0-rc.4', date: DATE });
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('git restore');
    expect(snapshot(root)).toEqual(before);
  });

  it('refuses a launcher manifest that is not at the current version, writing nothing', () => {
    const root = tree();
    writeFileSync(join(root, 'packages/create-cairn-site/package.json'), '{\n  "version": "0.98.0"\n}\n');
    const before = snapshot(root);
    const result = bump(runner().run, { root, version: '0.99.0-rc.4', date: DATE });
    expect(result.errors.join('\n')).toContain('packages/create-cairn-site/package.json is not at 0.99.0-rc.3');
    expect(snapshot(root)).toEqual(before);
  });

  it('refuses an Unreleased window above a heading on the same numeric core', () => {
    const root = tree();
    const path = join(root, 'CHANGELOG.md');
    writeFileSync(path, `## Unreleased\n\nNew work.\n\n${readFileSync(path, 'utf8')}`);
    const before = snapshot(root);
    const result = bump(runner().run, { root, version: '0.99.0-rc.4', date: DATE });
    expect(result.ok).toBe(false);
    expect(result.errors.join('\n')).toContain('Unreleased');
    expect(snapshot(root)).toEqual(before);
  });

  it('yields a stable cut that the stable-source gate accepts', () => {
    const root = tree();
    bump(runner().run, { root, version: '0.99.0-rc.4', date: DATE });
    const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'candidate');
    const bumped = bump(runner().run, { root, version: '0.99.0', date: '2026-11-05' });
    expect(bumped.ok).toBe(true);

    const raw = git('diff', '--raw', '--no-abbrev', 'HEAD');
    const result = checkStableSource((cmd, args) => {
      const key = [cmd, ...args].join(' ');
      if (key === 'git fetch origin main') return { status: 0, stdout: '' };
      if (key === 'git rev-parse HEAD' || key === 'git rev-parse origin/main') return { status: 0, stdout: 'abc' };
      if (cmd === 'npm') return { status: 0, stdout: '0.99.0-rc.4' };
      if (key.startsWith('git rev-parse -q --verify')) return { status: 0, stdout: '' };
      if (key.startsWith('git diff --raw')) return { status: 0, stdout: raw };
      if (key.startsWith('git diff --text')) return { status: 0, stdout: git('diff', '--text', 'HEAD', '--', args.at(-1)!) };
      return { status: 1, stdout: '' };
    });
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(readFileSync(join(root, 'CHANGELOG.md'), 'utf8')).toMatch(/^## 0\.99\.0\n\nReleased 2026-11-05\.\n/);
  });
});

import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkErrors, readPending } from '../../../scripts/checks/check-errors.mjs';

const ROOT = process.cwd();
const FIXTURE = resolve(ROOT, 'scripts/checks/fixtures/errors');
const CHECK = resolve(ROOT, 'scripts/checks/check-errors.mjs');

type List = Parameters<typeof checkErrors>[0]['list'];

const BASE: List = JSON.parse(readFileSync(join(FIXTURE, 'errors.json'), 'utf8'));

const made: string[] = [];

/** Copy the clean fixture tree to a temp directory, then write each extra file into it, by path from the root. */
function tree(extra: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'check-errors-'));
  made.push(dir);
  cpSync(join(FIXTURE, 'src'), join(dir, 'src'), { recursive: true });
  for (const [path, text] of Object.entries(extra)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  return dir;
}

const run = (extra: Record<string, string> = {}, list: List = BASE) => {
  const root = tree(extra);
  return checkErrors({ root, list, pending: readPending(join(root, 'errors-pending')) });
};

const pending = (name: string, body: object) => ({ [`errors-pending/${name}`]: JSON.stringify(body) });

afterEach(() => {
  for (const dir of made.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('check-errors', () => {
  it('passes with no pending folder', () => {
    expect(run()).toEqual([]);
  });

  it('fails a plain throw no list allows', () => {
    const problems = run({ 'src/lib/core/bad.ts': "export function f(): never {\n  throw new Error('cairn: oops');\n}\n" });
    expect(problems).toEqual([
      'src/lib/core/bad.ts:2: a plain error no list allows; type it with a CairnError, or list it with its reason',
    ]);
  });

  it('fails an error built on one line and thrown on another', () => {
    const problems = run({
      'src/lib/core/bad.ts': "export function f(): never {\n  const e = new Error('cairn: built');\n  throw e;\n}\n",
    });
    expect(problems).toEqual([expect.stringMatching(/^src\/lib\/core\/bad\.ts:2: a plain error no list allows/)]);
  });

  it('fails Promise.reject of a plain error', () => {
    const problems = run({ 'src/lib/core/bad.ts': "export const f = () => Promise.reject(new Error('cairn: rejected'));\n" });
    expect(problems).toEqual([expect.stringMatching(/^src\/lib\/core\/bad\.ts:1: a plain error no list allows/)]);
  });

  it('fails a built-in error class', () => {
    const problems = run({
      'src/lib/core/bad.ts': "export function f(): never {\n  throw new TypeError('cairn: not a string');\n}\n",
    });
    expect(problems).toEqual([expect.stringMatching(/^src\/lib\/core\/bad\.ts:2: a plain error no list allows/)]);
  });

  it('fails an error called without new', () => {
    const problems = run({ 'src/lib/core/bad.ts': "export function f(): never {\n  throw Error('cairn: bare call');\n}\n" });
    expect(problems).toEqual([expect.stringMatching(/^src\/lib\/core\/bad\.ts:2: a plain error no list allows/)]);
  });

  it('fails a plain throw in a component script', () => {
    const problems = run({
      'src/lib/core/Bad.svelte': "<!-- @component Bad. -->\n<script lang=\"ts\">\n  throw new Error('cairn: in a component');\n</script>\n\n<p>x</p>\n",
    });
    expect(problems).toEqual([expect.stringMatching(/^src\/lib\/core\/Bad\.svelte:3: a plain error no list allows/)]);
  });

  it('fails a CairnError whose condition is not registered', () => {
    const problems = run({
      'src/lib/core/bad.ts': "import { CairnError } from '../diagnostics/error.js';\nexport const e = new CairnError('demo.unknown');\n",
    });
    expect(problems).toEqual(['src/lib/core/bad.ts:2: a CairnError whose condition demo.unknown is not registered']);
  });

  it('fails a CairnError whose condition is not a string', () => {
    const problems = run({
      'src/lib/core/bad.ts':
        "import { CairnError } from '../diagnostics/error.js';\nconst id = 'demo.broken';\nexport const e = new CairnError(id);\nexport const g = new CairnError(id ? 'demo.broken' : 'demo.broken');\n",
    });
    expect(problems).toEqual(['src/lib/core/bad.ts:3: a CairnError whose condition is not a string']);
  });

  it('fails an error class no list names', () => {
    const problems = run({ 'src/lib/core/bad.ts': 'export class StrayError extends Error {}\n' });
    expect(problems).toEqual(['src/lib/core/bad.ts:1: an error class no list names: StrayError']);
    expect(run({ 'src/lib/core/bad.ts': 'export class StrayError extends Error {}\n' + "export const e = new StrayError('x');\n" }, {
      ...BASE,
      classes: [...BASE.classes, { name: 'StrayError', reason: 'Listed.' }],
    })).toEqual([]);
  });

  it('fails a console call outside the kept files', () => {
    const problems = run({ 'src/lib/core/bad.ts': "export const f = () => console.warn('loose');\n" });
    expect(problems).toEqual(['src/lib/core/bad.ts:1: a console call outside the kept files; log it through createLogger']);
  });

  it('fails a kept throw with no cairn prefix', () => {
    const list = { ...BASE, plain: [...BASE.plain, { file: 'src/lib/core/bad.ts', message: 'engine mistake', reason: 'Engine only.' }] };
    const problems = run({ 'src/lib/core/bad.ts': "export const f = () => {\n  throw new Error('engine mistake');\n};\n" }, list);
    expect(problems).toEqual(['src/lib/core/bad.ts:2: a kept throw whose message opens with no cairn: prefix']);
    const command = run({ 'src/lib/core/bad.ts': "export const f = () => {\n  throw new Error('cairn-tool: engine mistake');\n};\n" }, list);
    expect(command).toEqual([]);
    const until = { ...BASE, plain: [...BASE.plain, { ...list.plain[2], until: 'command' }] };
    expect(run({ 'src/lib/core/bad.ts': "export const f = () => {\n  throw new Error('engine mistake');\n};\n" }, until)).toEqual([]);
  });

  it('fails a list entry no throw matches', () => {
    const list = { ...BASE, plain: [...BASE.plain, { file: 'src/lib/core/read.ts', message: 'gone', reason: 'Removed.' }] };
    expect(run({}, list)).toEqual(['list entry no throw matches: src/lib/core/read.ts "gone" (0 of 1)']);
    const counted = { ...BASE, plain: [BASE.plain[0], { ...BASE.plain[1], count: 2 }] };
    expect(run({}, counted)).toEqual(['list entry no throw matches: src/lib/core/read.ts "unreachable value" (1 of 2)']);
  });

  it('fails a pending count the file does not hold', () => {
    const bad = "export const f = () => {\n  throw new Error('to type');\n};\n";
    expect(run({ 'src/lib/core/bad.ts': bad, ...pending('errors-x.json', { plain: { 'src/lib/core/bad.ts': 1 } }) })).toEqual([]);
    expect(run({ 'src/lib/core/bad.ts': bad, ...pending('errors-x.json', { plain: { 'src/lib/core/bad.ts': 2 } }) })).toEqual([
      'pending count the file does not hold: errors-x.json allows 2 plain errors in src/lib/core/bad.ts, which holds 1',
    ]);
    expect(run(pending('errors-x.json', { console: { 'src/lib/core/gone.ts': 1 } }))).toEqual([
      'pending count the file does not hold: errors-x.json allows 1 console calls in src/lib/core/gone.ts, which holds 0',
    ]);
    expect(run(pending('errors-x.json', { classes: ['GoneError'] }))).toEqual([
      'pending class the library does not hold: errors-x.json names GoneError',
    ]);
  });

  it('fails a kept list of more than 55', () => {
    const list = { ...BASE, plain: [BASE.plain[0], { ...BASE.plain[1], count: 55 }] };
    expect(run({}, list)).toContain('the kept list holds 56 plain errors, more than 55');
  });

  it('ignores a throw inside a string or a comment', () => {
    const text =
      "// throw new Error('in a comment');\n/* console.log('x'); new Error('y') */\nexport const s = \"throw new Error('in a string')\";\nexport const t = `new TypeError('in a template')`;\n";
    expect(run({ 'src/lib/core/quoted.ts': text })).toEqual([]);
  });

  it('skips a test file', () => {
    expect(run({ 'src/lib/core/read.test.ts': "throw new Error('a test');\n" })).toEqual([]);
  });

  it('names no source path in the check script', () => {
    const text = readFileSync(CHECK, 'utf8');
    expect(text).not.toMatch(/src\/lib\/[\w$]/);
    expect(text).not.toMatch(/['"`][\w$.-]+\/[\w.-]+\.(ts|js|svelte)['"`]/);
  });

  it('passes the repository, its pending files included', () => {
    const list = JSON.parse(readFileSync(resolve(ROOT, 'scripts/checks/errors.json'), 'utf8'));
    expect(checkErrors({ root: ROOT, list, pending: readPending(resolve(ROOT, 'scripts/checks/errors-pending')) })).toEqual([]);
  });
});

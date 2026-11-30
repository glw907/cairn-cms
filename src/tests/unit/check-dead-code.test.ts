import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  checkDeadCode,
  compareBaseline,
  findingKeys,
  parseArgs,
} from '../../../scripts/checks/check-dead-code.mjs';

describe('findingKeys', () => {
  it('flattens each finding to file, kind, and name, with an unused file named by its path', () => {
    const report = {
      issues: [
        { file: 'src/a.ts', files: [], exports: [{ name: 'b' }, { name: 'a' }], types: [{ name: 'T' }] },
        { file: 'src/orphan.ts', files: [{ name: 'src/orphan.ts' }], exports: [], types: [] },
        { file: 'src/d.ts', duplicates: [[{ name: 'x' }, { name: 'y' }]] },
      ],
    };
    expect(findingKeys(report)).toEqual([
      'src/a.ts::exports::a',
      'src/a.ts::exports::b',
      'src/a.ts::types::T',
      'src/d.ts::duplicates::x|y',
      'src/orphan.ts::files::src/orphan.ts',
    ]);
  });
});

describe('compareBaseline', () => {
  it('names the findings the baseline lacks and the entries knip dropped', () => {
    expect(compareBaseline(['a', 'b'], ['b', 'c'])).toEqual({ added: ['a'], stale: ['c'] });
  });
});

describe('parseArgs', () => {
  it('takes only --prune', () => {
    expect(parseArgs([])).toEqual({ prune: false });
    expect(parseArgs(['--prune'])).toEqual({ prune: true });
    expect(() => parseArgs(['--add'])).toThrow(/unknown argument/);
  });
});

// A real knip run over a planted project: `index.ts` is the one production entry, and it reaches
// `used` in `lib.ts` while `unused` has no caller.
describe('checkDeadCode on a planted project', () => {
  const UNUSED = 'src/lib.ts::exports::unused';
  let dir: string;
  let baselinePath: string;

  const run = (prune = false) => checkDeadCode({ cwd: dir, baselinePath, workspaces: ['.'], prune });
  const writeBaseline = (keys: string[]) => writeFileSync(baselinePath, `${JSON.stringify(keys, null, 2)}\n`);
  const readBaseline = () => JSON.parse(readFileSync(baselinePath, 'utf8')) as string[];

  // The planted project never changes, so it is built once; each test writes only its baseline.
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'check-dead-code-'));
    mkdirSync(join(dir, 'src'));
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'planted', type: 'module', private: true }));
    writeFileSync(
      join(dir, 'knip.json'),
      JSON.stringify({ entry: ['src/index.ts!'], project: ['src/**/*.ts!'] }),
    );
    writeFileSync(join(dir, 'src/index.ts'), "import { used } from './lib.js';\nexport const main = used;\n");
    writeFileSync(join(dir, 'src/lib.ts'), 'export const used = 1;\nexport const unused = 2;\n');
    baselinePath = join(dir, 'baseline.json');
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('fails on a planted unused export the baseline lacks', () => {
    writeBaseline([]);
    expect(run()).toEqual([expect.stringContaining(`new finding: ${UNUSED}`)]);
  });

  it('passes once the finding is in the baseline', () => {
    writeBaseline([UNUSED]);
    expect(run()).toEqual([]);
  });

  it('fails on a stale baseline entry knip no longer reports', () => {
    writeBaseline([UNUSED, 'src/gone.ts::exports::gone']);
    expect(run()).toEqual([expect.stringContaining('stale baseline entry: src/gone.ts::exports::gone')]);
  });

  it('prunes a stale entry and adds nothing, so a new finding still fails', () => {
    writeBaseline(['src/gone.ts::exports::gone']);
    expect(run(true)).toEqual([expect.stringContaining(`new finding: ${UNUSED}`)]);
    expect(readBaseline()).toEqual([]);
  });

  it('rejects a baseline that is not a flat array of strings', () => {
    writeFileSync(baselinePath, JSON.stringify({ keys: [] }));
    expect(run()).toEqual([expect.stringContaining('not a flat array of strings')]);
  });
});

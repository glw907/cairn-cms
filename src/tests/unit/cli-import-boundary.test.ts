import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

/** Lints `code` as though it sat at `filePath` and returns the messages that name the boundary. */
async function boundaryMessages(code: string, filePath: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages
    .filter((m) => m.ruleId === 'no-restricted-imports' || m.ruleId === 'no-restricted-syntax')
    .map((m) => m.message);
}

describe('the command boundary', () => {
  it('refuses ../cli/bin.js from stock', async () => {
    const msgs = await boundaryMessages(`import { run } from '../cli/bin.js';\nexport { run };\n`, 'src/lib/stock/x.ts');
    expect(msgs).toHaveLength(1);
  });

  it('refuses a dynamic import of ../cli/bin.js from stock', async () => {
    const msgs = await boundaryMessages(`export const load = () => import('../cli/bin.js');\n`, 'src/lib/stock/x.ts');
    expect(msgs).toHaveLength(1);
  });

  it('refuses node:http and http from auth', async () => {
    const code = `import a from 'node:http';\nimport b from 'http';\nexport { a, b };\n`;
    expect(await boundaryMessages(code, 'src/lib/auth/x.ts')).toHaveLength(2);
    const dynamic = `export const a = () => import('node:http');\nexport const b = () => import('http');\n`;
    expect(await boundaryMessages(dynamic, 'src/lib/auth/y.ts')).toHaveLength(2);
  });

  it('refuses node:child_process and child_process from vite', async () => {
    const code = `import a from 'node:child_process';\nimport b from 'child_process';\nexport { a, b };\n`;
    expect(await boundaryMessages(code, 'src/lib/vite/x.ts')).toHaveLength(2);
    const dynamic = `export const a = () => import('node:child_process');\n`;
    expect(await boundaryMessages(dynamic, 'src/lib/vite/y.ts')).toHaveLength(1);
  });

  it('refuses @napi-rs/keyring from stock', async () => {
    const code = `import { Entry } from '@napi-rs/keyring';\nexport { Entry };\n`;
    expect(await boundaryMessages(code, 'src/lib/stock/x.ts')).toHaveLength(1);
    const dynamic = `export const k = () => import('@napi-rs/keyring');\n`;
    expect(await boundaryMessages(dynamic, 'src/lib/stock/y.ts')).toHaveLength(1);
  });

  it('allows all of them inside cli/', async () => {
    const code = [
      `import a from 'node:http';`,
      `import b from 'http';`,
      `import e from '@napi-rs/keyring';`,
      `import f from './cli/bin.js';`,
      `export const g = () => import('../cli/bin.js');`,
      `export { a, b, e, f };`,
      '',
    ].join('\n');
    expect(await boundaryMessages(code, 'src/lib/cli/commands/x.ts')).toEqual([]);
  });

  const childProcess = [
    `import a from 'node:child_process';`,
    `import b from 'child_process';`,
    `export const c = () => import('node:child_process');`,
    `export const d = () => import('child_process');`,
    `export { a, b };`,
    '',
  ].join('\n');

  it('refuses child_process in cli/ outside child.ts', async () => {
    expect(await boundaryMessages(childProcess, 'src/lib/cli/commands/x.ts')).toHaveLength(4);
    // A neighbor of child.ts is held to the rule too.
    expect(await boundaryMessages(childProcess, 'src/lib/cli/site/x.ts')).toHaveLength(4);
  });

  it('allows child_process in child.ts', async () => {
    expect(await boundaryMessages(childProcess, 'src/lib/cli/site/child.ts')).toEqual([]);
  });
});

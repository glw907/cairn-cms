// cairn-cms: how setup hands an address to the browser without showing it to other users of the computer.
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createOpener } from '../../lib/cli/setup/browser.js';

const ADDRESS = 'https://www.example.com/admin/auth/confirm?token=not-a-real-link';

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'cairn-browser-'));
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

/** A program in place of the browser that does nothing, or fails. */
function fakeBrowser(exit = 0): string {
  const path = join(root, 'browser.cjs');
  writeFileSync(path, `#!${process.execPath}\nprocess.exit(${exit});\n`, { mode: 0o755 });
  return path;
}

function listPages(): string[] {
  const entries = readdirSync(root, { recursive: true, encoding: 'utf8' });
  return entries.filter((path) => path.endsWith('.html')).map((path) => join(root, path));
}

it('keeps the address out of the file, and gives it to one reader', async () => {
  const opener = createOpener(root, fakeBrowser());
  opener.open(ADDRESS);
  await vi.waitUntil(() => listPages().length === 1 && readFileSync(listPages()[0], 'utf8').endsWith('\n'), { timeout: 10_000 });
  const [page] = listPages();
  const html = readFileSync(page, 'utf8');
  expect(html).not.toContain('token');
  if (process.platform !== 'win32') expect(statSync(page).mode & 0o777).toBe(0o600);

  const target = /url=([^"]+)"/.exec(html)![1];
  const get = async (url: string): Promise<[number, string | null]> => {
    const { status, headers } = await fetch(url, { redirect: 'manual' });
    return [status, headers.get('location')];
  };
  // A program that guesses learns nothing and doesn't use the page up.
  expect(await get(new URL('/guess', target).href)).toEqual([404, null]);
  expect(await get(target)).toEqual([302, ADDRESS]);
  expect(await get(target)).toEqual([404, null]);
  await opener.close();
  expect(listPages()).toEqual([]);
});

it.each([
  ['is missing', () => join(root, 'no-browser')],
  ['fails', () => fakeBrowser(3)],
])('ends without a wait when the browser %s', async (_, getProgram) => {
  const opener = createOpener(root, getProgram());
  opener.open(ADDRESS);
  const startedAt = Date.now();
  await opener.close(20_000);
  expect(Date.now() - startedAt).toBeLessThan(15_000);
  expect(listPages()).toEqual([]);
});

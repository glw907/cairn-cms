// The archive builder: the same bytes from the same source on any machine, a tar that system tar
// reads, and the catalog's size and content limits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { cp, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { repoRoot } from '../repo-root.mjs';
import { buildSetArchive, MAX_ARCHIVE_BYTES, MAX_SET_IMAGE_BYTES } from './archive.mjs';

const ROOT = repoRoot(import.meta.url);
const FIXTURES = path.join(ROOT, 'scripts/catalog/fixtures/archive');

// The fixture set's archive digest. The builder writes ustar and stored-deflate gzip itself, so
// the bytes depend on no tar or zlib build, and CI and the workstation must both reach this value.
// It changes only when the fixture or the builder changes.
const FIXTURE_SET_INTEGRITY = 'sha512-PEl2S8J0RxOBKvL2BAwKvlMUTYo0XcP3e8BM0axqBgABShwffYwV7aUoF7oPuZ08Z8K9CsEOu8zyONshoRMIBw==';

/**
 * A scratch directory removed when the test ends.
 * @param {import('node:test').TestContext} t
 */
async function scratch(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'cairn-archive-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

/**
 * Writes the archive to a file and runs system tar over it with the given flags.
 * @param {import('node:test').TestContext} t
 * @param {Buffer} bytes
 * @param {string[]} args
 */
async function runTar(t, bytes, args) {
  const dir = await scratch(t);
  const file = path.join(dir, 'archive.tgz');
  await writeFile(file, bytes);
  const run = spawnSync('tar', [...args, file], { cwd: dir, encoding: 'utf8', env: { ...process.env, TZ: 'UTC' } });
  return { run, dir };
}

test('the fixture set archive hashes to the committed digest', () => {
  const archive = buildSetArchive(path.join(FIXTURES, 'set-blog'));
  assert.equal(archive.integrity, FIXTURE_SET_INTEGRITY);
  assert.equal(archive.size, archive.bytes.length);
});

test('a set archive entry is owned by 0 with mtime 0 and fixed modes', async (t) => {
  const archive = buildSetArchive(path.join(FIXTURES, 'set-blog'));
  const { run } = await runTar(t, archive.bytes, ['--numeric-owner', '-tvzf']);
  assert.equal(run.status, 0, run.stderr);
  for (const line of run.stdout.trim().split('\n')) {
    assert.match(line, /^(drwxr-xr-x|-rw-r--r--) 0\/0 /, line);
    assert.match(line, / 1970-01-01 /, line);
  }
  // The gzip header: deflate, no flags, mtime 0, and OS byte 255.
  assert.deepEqual([...archive.bytes.subarray(0, 10)], [0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0xff]);
});

test('a set archive is rooted at set/ and holds the set as it is', async (t) => {
  const archive = buildSetArchive(path.join(FIXTURES, 'set-blog'));
  const { run } = await runTar(t, archive.bytes, ['-tzf']);
  assert.equal(run.status, 0, run.stderr);
  const paths = run.stdout.trim().split('\n');
  for (const p of paths) assert.ok(p.startsWith('set/'), `${p} is outside set/`);
  for (const p of ['set/cairn-set.json', 'set/src/site/site.config.yaml', 'set/static/images/map.png']) {
    assert.ok(paths.includes(p), `${p} is missing`);
  }
  assert.equal(buildSetArchive(path.join(FIXTURES, 'set-blog')).integrity, archive.integrity);
  const sorted = [...paths].sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  assert.deepEqual(paths, sorted, 'entries are in bytewise path order');
});

test('every set in sets/ builds an archive', () => {
  const root = path.join(repoRoot(import.meta.url), 'sets');
  const kinds = readdirSync(root).filter((kind) => existsSync(path.join(root, kind, 'cairn-set.json')));
  assert.ok(kinds.includes('blog') && kinds.includes('organization'));
  for (const kind of kinds) assert.ok(buildSetArchive(path.join(root, kind)).bytes.length > 0, kind);
});

test('a set without the literal siteName: Waymark is refused', () => {
  assert.throws(() => buildSetArchive(path.join(FIXTURES, 'set-no-site-name')), /siteName: Waymark/);
});

test('a set image over 400 KB is refused with the limit', async (t) => {
  const dir = await scratch(t);
  await cp(path.join(FIXTURES, 'set-blog'), dir, { recursive: true });
  await writeFile(path.join(dir, 'static/images/big.webp'), Buffer.alloc(MAX_SET_IMAGE_BYTES + 1, 1));
  assert.throws(() => buildSetArchive(dir), /big\.webp.*400 KB/);
  await writeFile(path.join(dir, 'static/images/big.webp'), Buffer.alloc(MAX_SET_IMAGE_BYTES, 1));
  assert.doesNotThrow(() => buildSetArchive(dir));
});

test('an archive over 8 MiB is refused with the limit', async (t) => {
  const dir = await scratch(t);
  await cp(path.join(FIXTURES, 'set-blog'), dir, { recursive: true });
  await writeFile(path.join(dir, 'large.bin'), Buffer.alloc(MAX_ARCHIVE_BYTES, 7));
  assert.throws(() => buildSetArchive(dir), /8 MiB/);
});

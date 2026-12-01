import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  applyOverlay,
  composeTemplate,
  diffTrees,
  findTemplateViolations,
  OVERLAY_DIR,
  TEMPLATE_DIR,
} from './emit-template-dir.mjs';
import { walk } from '../walk-files.mjs';
import { repoRoot } from '../repo-root.mjs';

// Published specs, so a compose under test never depends on what the monorepo's versions
// happen to be.
const PUBLISHED_SPECS = { engineSpec: '^0.95.0', devSpec: '^0.95.0' };

/**
 * Make a scratch directory that is removed when the test that asked for it finishes.
 * @param {import('node:test').TestContext} t the running test's context
 * @returns {Promise<string>} the directory's absolute path
 */
async function tempDir(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'emit-template-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('the template lands outside the workspace glob, so it keeps its install', async () => {
  const rootPackageJson = path.join(repoRoot(import.meta.url), 'package.json');
  const rootPkg = JSON.parse(await readFile(rootPackageJson, 'utf8'));
  // Cloudflare treats the subdirectory as the root of the repo it creates and requires the app be
  // fully isolated within it. A `packages/*` member would be hoisted to the root lockfile instead.
  for (const glob of rootPkg.workspaces) {
    const prefix = glob.replace(/\*+$/, '');
    assert.ok(
      !TEMPLATE_DIR.startsWith(prefix),
      `${TEMPLATE_DIR} must not sit under the workspace glob ${glob}`,
    );
  }
});

test('applyOverlay replaces a baked file and appends the gitignore negation', async (t) => {
  const source = await tempDir(t);
  const overlay = await tempDir(t);
  await writeFile(path.join(source, 'README.md'), 'baked readme\n');
  await writeFile(path.join(source, '.gitignore'), '.dev.vars.*\n');
  await writeFile(path.join(overlay, 'README.md'), 'overlay readme\n');
  await writeFile(path.join(overlay, '.gitignore'), '!.dev.vars.example\n');

  await applyOverlay(source, overlay);

  assert.equal(await readFile(path.join(source, 'README.md'), 'utf8'), 'overlay readme\n');
  // The negation must land AFTER the ignore line it negates, or git ignores the file anyway.
  assert.equal(
    await readFile(path.join(source, '.gitignore'), 'utf8'),
    '.dev.vars.*\n!.dev.vars.example\n',
  );
});

test('a composed tree carries the overlay files the deploy flow reads', async (t) => {
  const composed = await composeTemplate(PUBLISHED_SPECS);
  t.after(() => rm(composed, { recursive: true, force: true }));

  // Cloudflare's deploy-buttons doc names .dev.vars.example as how a template declares the
  // secrets its flow prompts for, and the baked showcase has none; the overlay supplies it.
  const ignore = await readFile(path.join(composed, '.gitignore'), 'utf8');
  assert.match(ignore, /^!\.dev\.vars\.example$/m, 'the gitignore negation must survive the bake');
  await readFile(path.join(composed, '.dev.vars.example'), 'utf8');
  await readFile(path.join(composed, 'LICENSE'), 'utf8');

  const pkg = JSON.parse(await readFile(path.join(composed, 'package.json'), 'utf8'));
  assert.equal(pkg.dependencies['@glw907/cairn-cms'], PUBLISHED_SPECS.engineSpec);
});

test('a composed tree regenerates the Worker Env from its config and secret names', async (t) => {
  const composed = await composeTemplate(PUBLISHED_SPECS);
  t.after(() => rm(composed, { recursive: true, force: true }));

  // The composed file is generated from the composed tree, never copied from the showcase, whose
  // generated Env describes the showcase's own config.
  const env = await readFile(path.join(composed, 'worker-configuration.d.ts'), 'utf8');
  assert.match(env, /--env-file=\.dev\.vars\.example --include-runtime=false/);
  assert.match(env, /AUTH_DB: D1Database;/);
  // A secret wrangler.jsonc never lists, present only because the overlay's .dev.vars.example names it.
  assert.match(env, /GITHUB_APP_PRIVATE_KEY_B64: string;/);
  assert.doesNotMatch(env, /CAIRN_DEV_BACKEND/);
});

test('diffTrees reports a changed, a missing, and an extra file', async (t) => {
  const fresh = await tempDir(t);
  const committed = await tempDir(t);
  await writeFile(path.join(fresh, 'same.txt'), 'x\n');
  await writeFile(path.join(committed, 'same.txt'), 'x\n');
  await writeFile(path.join(fresh, 'changed.txt'), 'a\n');
  await writeFile(path.join(committed, 'changed.txt'), 'b\n');
  await mkdir(path.join(fresh, 'nested'), { recursive: true });
  await writeFile(path.join(fresh, 'nested', 'only-fresh.txt'), 'a\n');
  await writeFile(path.join(committed, 'stale.txt'), 'a\n');

  const differences = await diffTrees(fresh, committed);

  assert.deepEqual(differences, [
    'differs: changed.txt',
    `missing from the repo: ${path.join('nested', 'only-fresh.txt')}`,
    'not produced by the bake: stale.txt',
  ]);
});

test('diffTrees is empty for identical trees, so the gate can pass', async (t) => {
  const fresh = await tempDir(t);
  const committed = await tempDir(t);
  await writeFile(path.join(fresh, 'f.txt'), 'same\n');
  await writeFile(path.join(committed, 'f.txt'), 'same\n');

  assert.deepEqual(await diffTrees(fresh, committed), []);
});

test('the overlay directory holds only the repo-only files, not a second copy of the site', () => {
  const files = walk(OVERLAY_DIR, () => true)
    .map((file) => path.relative(OVERLAY_DIR, file))
    .sort();
  assert.deepEqual(files, ['.dev.vars.example', '.gitignore', 'LICENSE', 'README.md']);
});

/**
 * Write a file under a scratch tree, creating its directories.
 * @param {string} root the tree's root
 * @param {string} relativePath the file's path under root
 * @param {string} content the file's text
 * @returns {Promise<void>}
 */
async function put(root, relativePath, content) {
  const full = path.join(root, relativePath);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, content);
}

test('findTemplateViolations flags an internal path and a verdict citation under src', async (t) => {
  const root = await tempDir(t);
  await put(root, 'src/theme/a.css', '/* see docs/internal/notes.md */\n');
  await put(root, 'src/theme/b.css', '/* Verdict 7 (motion): a cross-fade */\n');
  await put(root, 'src/theme/clean.css', '/* a public reason, docs at https://cairn.pub */\n');

  const violations = await findTemplateViolations(root);

  assert.deepEqual(violations, [
    `${path.join('src', 'theme', 'a.css')}: cites docs/internal/`,
    `${path.join('src', 'theme', 'b.css')}: cites a Verdict number`,
  ]);
});

test('findTemplateViolations flags a citation in a root file', async (t) => {
  const root = await tempDir(t);
  await put(root, 'svelte.config.js', '// docs/internal/notes.md\n');

  assert.deepEqual(await findTemplateViolations(root), [
    'svelte.config.js: cites docs/internal/',
  ]);
});

test('findTemplateViolations skips the baked guidance under .claude', async (t) => {
  const root = await tempDir(t);
  await put(root, '.claude/skills/cairn-consulting-the-engine/SKILL.md', 'writes to docs/internal/consultations\n');
  await put(root, '.claude/notes.md', 'Verdict 3\n');

  assert.deepEqual(await findTemplateViolations(root), []);
});

test('findTemplateViolations leaves a word Verdict with no number alone', async (t) => {
  const root = await tempDir(t);
  await put(root, 'src/a.ts', '// the verdict is in; Verdict without a number is prose\n');

  assert.deepEqual(await findTemplateViolations(root), []);
});

test('findTemplateViolations flags a parent-relative path in the audit config', async (t) => {
  const root = await tempDir(t);
  await put(
    root,
    'cairn-audit.config.json',
    JSON.stringify({ sheet: ['.cairn/admin.css'], public: { scope: ['src/theme', '../../src/lib/public'] } }),
  );

  assert.deepEqual(await findTemplateViolations(root), [
    'cairn-audit.config.json: holds the parent-relative path ../../src/lib/public',
  ]);
});

test('findTemplateViolations passes a clean tree with a clean audit config', async (t) => {
  const root = await tempDir(t);
  await put(root, 'src/theme/a.css', '/* nothing to cite */\n');
  await put(root, 'cairn-audit.config.json', JSON.stringify({ sheet: ['.cairn/admin.css'] }));

  assert.deepEqual(await findTemplateViolations(root), []);
});

test('a composed tree carries its theme under src/theme, and git would track it', async (t) => {
  const tree = await composeTemplate(PUBLISHED_SPECS);
  t.after(() => rm(tree, { recursive: true, force: true }));
  execFileSync('git', ['init', '-q'], { cwd: tree });
  execFileSync('git', ['add', '-A'], { cwd: tree });
  const tracked = execFileSync('git', ['ls-files', 'src/theme'], { cwd: tree, encoding: 'utf8' }).split('\n');
  assert.ok(tracked.includes('src/theme/cairn-theme.json'), 'cairn-theme.json is not tracked');
  assert.ok(tracked.includes('src/theme/theme.css'), 'theme.css is not tracked');
});

test('no script in a composed tree names the lay-in, which exists only in cairn-cms', async (t) => {
  const tree = await composeTemplate(PUBLISHED_SPECS);
  t.after(() => rm(tree, { recursive: true, force: true }));
  const pkg = JSON.parse(await readFile(path.join(tree, 'package.json'), 'utf8'));
  for (const [name, command] of Object.entries(pkg.scripts)) {
    assert.ok(!command.includes('lay-in'), `script ${name} names the lay-in: ${command}`);
  }
});

test('the showcase tracks no file under src/theme, since the lay-in generates it', () => {
  const repo = repoRoot(import.meta.url);
  const tracked = execFileSync('git', ['ls-files', 'examples/showcase/src/theme'], { cwd: repo, encoding: 'utf8' });
  assert.equal(tracked.trim(), '');
});

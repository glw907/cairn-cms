// check-dev-package.mjs: the gate over the dev-package (packages/cairn-cms-dev, @glw907/cairn-cms-dev).
// The root check:* gates cover src/lib and the published package, but the dev-package sits in a
// separate workspace and no gate reaches it. This runs the checks that keep it honest:
//
//   (1) tsc --noEmit over its tsconfig (which extends the root and includes src/**/*.ts), so a type
//       error in the dev backend or a fake fails CI.
//   (2) eslint over packages/cairn-cms-dev/src, which the flat config (eslint.config.js) now covers
//       with the same TSDoc structure rules and the house/no-em-dash-in-comments ban as src/lib.
//   (3) the manifest fields the OIDC publish depends on, for the dev-package and the launcher
//       (packages/create-cairn-site).
//   (4) both packages' versions against the root package's, since the three publish as one version.
//   (5) every `exports` condition and `files` entry points into dist/ (or is README.md), so a
//       registry install never resolves a source path the tarball does not carry.
//
// Wired as `npm run check:dev-package`. Exits non-zero if any check fails.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROOT, runCheck } from './shared.mjs';
import { exportLeaves } from './export-patterns.mjs';
const TSCONFIG = 'packages/cairn-cms-dev/tsconfig.json';
const ESLINT_PATH = 'packages/cairn-cms-dev/src';
const MANIFEST = 'packages/cairn-cms-dev/package.json';
const LAUNCHER_MANIFEST = 'packages/create-cairn-site/package.json';
const EXPECTED_REPOSITORY_URL = 'git+https://github.com/glw907/cairn-cms.git';

/**
 * Check one manifest's `repository.url` against the engine repository's. npm validates a
 * provenance bundle against that field and rejects the publish with a 422 when the two disagree,
 * which is invisible to every other gate because nothing else reads the field.
 * @param {{ repository?: { url?: string } }} manifest the parsed package manifest
 * @param {string} path the manifest's repo-relative path, named in the error
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkRepository(manifest, path) {
  const url = manifest.repository?.url;
  if (url !== EXPECTED_REPOSITORY_URL) {
    return {
      ok: false,
      error: `${path}: repository.url is ${JSON.stringify(url)}, expected ${JSON.stringify(EXPECTED_REPOSITORY_URL)}.`
    };
  }
  return { ok: true };
}

/**
 * Check both workspace manifests for the fields their OIDC publishes depend on, namely the
 * repository URL. The 0.95.0 cut is why this exists: the dev backend's first publish was done by
 * hand, so the OIDC path had never run against this manifest, and the release published the
 * engine while this half failed.
 * @returns {boolean} true when every manifest carries a repository URL matching the engine's
 */
function checkManifest() {
  console.log('== package manifests (the fields provenance validation reads) ==');
  let ok = true;
  for (const path of [MANIFEST, LAUNCHER_MANIFEST]) {
    const result = checkRepository(JSON.parse(readFileSync(resolve(ROOT, path), 'utf8')), path);
    if (!result.ok) {
      console.log(result.error);
      console.log('An OIDC publish fails with a 422 when provenance and the manifest disagree.');
      ok = false;
    }
  }
  if (ok) console.log('repository.url matches the engine repository in both manifests');
  return ok;
}

/**
 * Compare the root package's version against a workspace package's. A cut that moves the engine and
 * leaves the dev-package behind is undetected until someone reads the tarball, and a launcher left
 * behind installs the old engine.
 * @param {string} rootVersion the version from the root package.json
 * @param {string} version the workspace package's version
 * @param {string} path the manifest's repo-relative path, named in the error
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function checkVersionMatch(rootVersion, version, path) {
  if (rootVersion !== version) {
    return {
      ok: false,
      error: `package.json version ${rootVersion} does not match ${path} version ${version}; align them`
    };
  }
  return { ok: true };
}

/**
 * Check that every `exports` condition target and every `files` entry of the manifest points into
 * dist/ (or is README.md). Vite resolves the `svelte` condition first, so a leftover source path
 * breaks every registry install while the monorepo symlink hides it.
 * @param {{ exports?: unknown, files?: string[] }} manifest the parsed dev-package manifest
 * @returns {{ ok: true } | { ok: false, errors: string[] }}
 */
export function checkDistOnly(manifest) {
  const errors = [];
  for (const target of exportLeaves(manifest.exports)) {
    if (!target.startsWith('./dist/')) errors.push(`exports target ${target} is outside dist/`);
  }
  for (const entry of manifest.files ?? []) {
    if (entry !== 'README.md' && entry !== 'dist' && !entry.startsWith('dist/')) {
      errors.push(`files entry ${entry} is outside dist/`);
    }
  }
  return errors.length === 0 ? { ok: true } : { ok: false, errors };
}

/**
 * Read the manifest and run {@link checkDistOnly} against it.
 * @returns {boolean} true when every exports target and files entry points into dist/
 */
function checkDist() {
  console.log('== dev-package ships dist/ only (exports and files) ==');
  const manifest = JSON.parse(readFileSync(resolve(ROOT, MANIFEST), 'utf8'));
  const result = checkDistOnly(manifest);
  if (!result.ok) {
    for (const error of result.errors) console.log(error);
    return false;
  }
  console.log('every exports target and files entry points into dist/');
  return true;
}

/**
 * Read each manifest and run {@link checkVersionMatch} against the root's.
 * @returns {boolean} true when every version matches
 */
function checkVersion() {
  console.log('== package versions (must match the root package.json) ==');
  const rootPkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8'));
  let ok = true;
  for (const path of [MANIFEST, LAUNCHER_MANIFEST]) {
    const { version } = JSON.parse(readFileSync(resolve(ROOT, path), 'utf8'));
    const result = checkVersionMatch(rootPkg.version, version, path);
    if (!result.ok) {
      console.log(result.error);
      ok = false;
    }
  }
  if (ok) console.log(`versions match (${rootPkg.version})`);
  return ok;
}

/**
 * Run a command in the repo root, streaming its output, and return whether it succeeded.
 * @param {string} label the human label echoed before the run
 * @param {string[]} args the npx argv (command and flags)
 * @returns {boolean} true when the command exits 0
 */
function run(label, args) {
  console.log(`== ${label} ==`);
  const result = spawnSync('npx', ['--no-install', ...args], { cwd: ROOT, stdio: 'inherit' });
  return result.status === 0;
}

/**
 * Run every check and return one problem per step that failed; each step has already printed its detail.
 * @returns {string[]}
 */
function main() {
  const steps = [
    ['tsc --noEmit', run('tsc --noEmit (dev-package types)', ['tsc', '--noEmit', '-p', TSCONFIG])],
    ['eslint', run('eslint (TSDoc structure + the em-dash ban on the dev-package)', ['eslint', ESLINT_PATH])],
    ['package manifest', checkManifest()],
    ['version match', checkVersion()],
    ['dist-only exports and files', checkDist()],
  ];
  return steps.filter(([, ok]) => !ok).map(([step]) => `${step} failed`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCheck('check-dev-package', main);
}

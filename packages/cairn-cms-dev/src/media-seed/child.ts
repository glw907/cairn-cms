// cairn-media-seed's one child process, npx. The `cairn` command starts its own children in
// src/lib/cli/site/child.ts, which this package can't import, so the withheld names are written out
// again here. src/tests/unit/media-seed-env.test.ts fails when the two lists differ.
import { execFileSync } from 'node:child_process';
import { basename, dirname, join } from 'node:path';

/**
 * The variables the child doesn't inherit: Cloudflare and GitHub tokens, keys, and account emails, then the
 * names that aim `cf` at another host, sign-in app, profile, account, or zone, then its Cloudflare Access credentials.
 */
const WITHHELD = [
  'CLOUDFLARE_API_TOKEN',
  'CLOUDFLARE_API_KEY',
  'CLOUDFLARE_EMAIL',
  'CF_API_TOKEN',
  'CF_API_KEY',
  'CF_EMAIL',
  'GITHUB_TOKEN',
  'GH_TOKEN',
  'GITHUB_APP_PRIVATE_KEY_B64',
  'CAIRN_CF_API_TOKEN',
  'CAIRN_CF_READ_TOKEN',
  'CAIRN_CF_SETUP_TOKEN',
  'CAIRN_GH_READ_TOKEN',
  'CLOUDFLARE_AUTH_USE_KEYRING',
  'CLOUDFLARE_AUTH_PROFILE',
  'CLOUDFLARE_API_BASE_URL',
  'CF_API_BASE_URL',
  'CLOUDFLARE_API_HEADERS',
  'CLOUDFLARE_ACCOUNT_ID',
  'CF_ACCOUNT_ID',
  'CLOUDFLARE_ZONE_ID',
  'WRANGLER_API_ENVIRONMENT',
  'WRANGLER_AUTH_DOMAIN',
  'WRANGLER_AUTH_URL',
  'WRANGLER_TOKEN_URL',
  'WRANGLER_REVOKE_URL',
  'CLOUDFLARE_CLIENT_ID',
  'CLOUDFLARE_COMPLIANCE_REGION',
  'CLOUDFLARE_ACCESS_CLIENT_ID',
  'CLOUDFLARE_ACCESS_CLIENT_SECRET',
  'WRANGLER_CF_AUTHORIZATION_TOKEN',
];

/** This process's environment without the {@link WITHHELD} names, or any that starts with `GIT_`, which aim git elsewhere. */
function buildChildEnv(): NodeJS.ProcessEnv {
  // Windows matches variable names without case, so `Github_Token` is the same variable there.
  const fold = (name: string): string => (process.platform === 'win32' ? name.toUpperCase() : name);
  const inherited = Object.entries<string | undefined>(process.env);
  return Object.fromEntries(inherited.filter(([name]) => !WITHHELD.includes(fold(name)) && !fold(name).startsWith('GIT_')));
}

/** npm's own npx script, which starts under Node where `npx.cmd` needs a shell. */
function findNpxScript(): string {
  // npm and npx both set `npm_execpath` to npm-cli.js, and npx-cli.js sits beside it. Another package
  // manager sets the variable to its own script, so only npm's is taken from it.
  const launcher = process.env.npm_execpath;
  const bin =
    launcher !== undefined && basename(launcher) === 'npm-cli.js'
      ? dirname(launcher)
      : join(dirname(process.execPath), 'node_modules', 'npm', 'bin');
  return join(bin, 'npx-cli.js');
}

/**
 * Runs npx to its end in `cwd`, without a shell. On Windows npx is `npx.cmd`, which Node can't start
 * without a shell, so npm's own npx script runs under this process's Node instead.
 * @param args - npx's arguments
 * @param cwd - the folder npx runs in
 * @returns what npx printed to its standard output
 * @throws Node's error, with the child's standard error in its message, when npx can't start or exits non-zero
 */
export function runNpx(args: readonly string[], cwd: string): Buffer {
  const [command, launch] = process.platform === 'win32' ? [process.execPath, [findNpxScript()]] : ['npx', []];
  return execFileSync(command, [...launch, ...args], { cwd, env: buildChildEnv(), stdio: 'pipe' });
}

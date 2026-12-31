// cairn-cms: a Cloudflare account for a whole run of setup, kept in `account.json` beside this process's
// scenarios. It works out what the account holds now, writes that as scenarios, and has `_fake-cf.mjs` answer
// the call. So a run that creates something finds it on the next call, and so does a second run.
//
// `orders.json` is what the test asks of this process, which only reads it. Its `hold` names the first words of a
// command. That command changes the account and then hangs, as one does when the owner stops setup before
// Cloudflare's answer arrives. Its `refusal` names one that is refused.
import { existsSync, mkdirSync, readFileSync, renameSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const HOST = 'tidewater.example.com';
const DATABASE = '01234567-89ab-4cde-8f01-23456789abcd';
const GROUPS = ['e086da7e2179491d91ee5f35b3ca210a', '09b2857d1c31407795e75e3fed8617a1'];
const { CAIRN_FAKE_CF_SCENARIOS: scenarios } = process.env;
const folder = dirname(scenarios);
const path = join(folder, 'account.json');
const before = readFileSync(path, 'utf8');
const account = JSON.parse(before);
const { hold, refusal } = JSON.parse(readFileSync(join(folder, 'orders.json'), 'utf8'));
const args = process.argv.slice(2);
const command = args.join(' ');
const fails = refusal && command.startsWith(refusal.words);

/** Replaces a file in one step, so that a reader never meets half of one. */
function replaceFile(file, text) {
  writeFileSync(`${file}.${process.pid}`, text);
  renameSync(`${file}.${process.pid}`, file);
}

const reply = (words, value) => ({ match: words.split(' '), stdout: JSON.stringify(value) });
const replies = [
  {
    match: ['auth', 'create'],
    stdout: '\n  https://dash.cloudflare.com/oauth2/device?user_code=ABCD-EFGH\n\n  ABCD-EFGH\n\nYou have 5 minutes to approve this request.\n',
  },
  reply(
    'auth whoami',
    account.isSignedIn || process.env.CLOUDFLARE_API_TOKEN
      ? {
          authenticated: true,
          email: 'marlow@example.com',
          accounts: account.accounts ?? [{ id: 'fedcba9876543210fedcba9876543210', name: 'Marlow' }],
          scopes: account.scopes ?? ['zone:read', 'account_api_tokens:create'],
          tokenValid: true,
        }
      : { authenticated: false },
  ),
  reply('auth list', account.isSignedIn ? [{ name: 'cairn-setup', boundDirectories: [] }] : []),
  { match: ['auth', 'delete'] },
  reply('zones list', account.zones),
  reply('dns records list', account.records ?? []),
  reply('accounts tokens verify', { id: 'supplied', status: 'active' }),
  reply('accounts tokens permission-groups list', GROUPS.map((id) => ({ id, is_selectable: true }))),
  reply('accounts tokens get', { policies: [{ effect: account.tokenEffect ?? 'allow', permission_groups: [{ id: 'x', name: 'Account API Tokens Write' }] }] }),
  reply('accounts tokens list', account.tokens.map(({ id, name }) => ({ id, name }))),
  reply('accounts tokens create', { id: `c0ffee${account.tokenCount}`, name: 'cairn-deploy-tidewater', value: account.tokenValue }),
  reply('accounts tokens delete', {}),
  reply('d1 list', account.databases.map((name) => ({ uuid: DATABASE, name }))),
  reply('d1 create', { uuid: DATABASE, name: 'tidewater-auth' }),
  reply('d1 migrations list', account.isMigrated ? [] : [{ Name: '0000_auth.sql' }]),
  reply('d1 migrations apply', [{ name: '0000_auth.sql', status: '✅' }]),
  {
    match: ['d1', 'query', DATABASE, '--sql', 'SELECT email FROM magic_token WHERE email = ? AND expires_at = ?'],
    stdout: JSON.stringify([{ results: account.hasSignInLink ? [{ email: 'marlow@example.com' }] : [], success: true, meta: {} }]),
  },
  reply('d1 query', [{ results: [], success: true, meta: {} }]),
  reply('r2 buckets list', { buckets: account.buckets.map((name) => ({ name, location: 'WNAM' })) }),
  reply('r2 buckets create', { name: 'tidewater-media' }),
  reply('email-sending subdomains list', account.senders.map((name) => ({ name, enabled: true }))),
  reply('email-sending subdomains create', { name: HOST, enabled: true }),
  reply('email-sending send', {}),
  reply('workers list', account.workers.map((name) => ({ id: name, name }))),
  { match: ['build'] },
  { match: ['deploy'] },
];
// A refused command still prints what it had printed by then, such as the code of a sign-in that expires.
if (fails) replies.unshift({ match: refusal.words.split(' '), stdout: refusal.stdout, stderr: refusal.stderr, exit: 1 });
replaceFile(scenarios, JSON.stringify(replies));

if (!fails) {
  if (command.startsWith('auth create')) account.isSignedIn = true;
  if (command.startsWith('auth delete')) account.isSignedIn = false;
  if (command.startsWith('d1 create')) account.databases.push('tidewater-auth');
  if (command.startsWith('d1 migrations apply')) account.isMigrated = true;
  if (command.includes('INSERT INTO magic_token')) account.hasSignInLink = true;
  if (command.startsWith('r2 buckets create')) account.buckets.push('tidewater-media');
  if (command.startsWith('email-sending subdomains create')) account.senders.push(HOST);
  if (command.startsWith('deploy') && !account.workers.includes('tidewater')) account.workers.push('tidewater');
  if (command.startsWith('accounts tokens create')) {
    account.tokens.push({ id: `c0ffee${account.tokenCount}`, name: 'cairn-deploy-tidewater' });
    account.tokenCount += 1;
  }
  if (command.startsWith('accounts tokens delete')) account.tokens = account.tokens.filter(({ id }) => !args.includes(id));
  const after = JSON.stringify(account);
  if (after !== before) replaceFile(path, after);
  if (command.startsWith('build')) {
    // What a real build ends with, newer than the commit it was made from.
    const result = '.cloudflare/output/v1/config.json';
    mkdirSync(dirname(result), { recursive: true });
    writeFileSync(result, '{}');
    const later = new Date(Date.now() + 60_000);
    utimesSync(result, later, later);
  }
}

await import('./_fake-cf.mjs');
if (hold && command.startsWith(hold)) {
  writeFileSync(join(folder, 'held'), command);
  // Setup ends this process when it stops. The test's folder goes away if it never does.
  const wait = setInterval(() => existsSync(folder) || clearInterval(wait), 50);
}

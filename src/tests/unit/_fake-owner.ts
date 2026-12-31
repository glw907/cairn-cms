// cairn-cms: everything a whole run of setup meets outside its own process, kept in one folder: a Cloudflare
// account, GitHub, npm, a browser, the site's address, and the owner at the terminal. Two worlds share nothing,
// so tests can run several at once.
import { execFileSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ReadStream, WriteStream } from 'node:tty';
import { fileURLToPath, pathToFileURL } from 'node:url';
import sodium from 'libsodium-wrappers';
import { vi } from 'vitest';
import { runLiveSetup, type LiveSetupOptions } from '../../lib/cli/setup/index.js';
import { MANIFEST_PATH } from '../../lib/cli/setup/manifest.js';
import type { RunFile } from '../../lib/cli/setup/run-file.js';
import { certify } from './_certify.js';
import { startFakeGithub, type FakeReply, type FakeRoutes } from './_fake-github.js';
import { CLEAR, CTRL_C, DOWN, ENTER, fakeTerminal, readSentences, sendKeys, DARK, type FakeTerminal } from './_fake-terminal.js';

export const HOST = 'tidewater.example.com';
export const ZONE = { id: '0123456789abcdef0123456789abcdef', name: 'example.com', status: 'active', account: { id: 'fedcba9876543210fedcba9876543210' } };
const ACCOUNT_PROGRAM = new URL('./_fake-account.mjs', import.meta.url).href;
/** What `cf auth create` prints before it waits for the owner. */
export const CODE_PROMPT = '\n  https://dash.cloudflare.com/oauth2/device?user_code=ABCD-EFGH\n\n  ABCD-EFGH\n\nYou have 5 minutes to approve this request.\n';
/** How long a test waits for the run to get somewhere. Several runs at once share the processor. */
const PATIENCE = { timeout: 60_000, interval: 10 };

/**
 * What the stand-ins hand out. None may show up where setup writes. No two share a run of eight characters, since
 * the scrubber takes out such runs and one secret it knows would then hide another it doesn't.
 */
export const SECRETS = {
  deployToken: 'lobster-canyon-violet-41',
  installationToken: 'harpoon-meadow-copper-72',
  clientSecret: 'walnut-glacier-amber-58',
  webhookSecret: 'pelican-orchard-indigo-36',
  suppliedToken: 'thimble-lagoon-scarlet-93',
  manifestCode: 'a180b1a3d263c81bc6441d7b990bae27d4c10679',
  pem: generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
  }).privateKey,
};

/** The Cloudflare account, as `_fake-account.mjs` keeps it. */
export interface Account {
  isSignedIn: boolean;
  /** The accounts the owner can open. More than one has setup ask which. */
  accounts: { id: string; name: string }[];
  /** The owner's email, which Cloudflare leaves out for some tokens. */
  email?: string;
  /** What the sign-in may do, in place of all setup needs. */
  scopes?: string[];
  /** The DNS records at the site's address, in place of none. */
  records?: { type: string; name: string }[];
  /** Whether a supplied token may create tokens, in place of `allow`. */
  tokenEffect?: 'allow' | 'deny';
  zones: unknown[];
  databases: string[];
  buckets: string[];
  senders: string[];
  workers: string[];
  tokens: { id: string; name: string }[];
  tokenCount: number;
  tokenValue: string;
  isMigrated: boolean;
  hasSignInLink: boolean;
}

/** What a test asks of the stand-in for `cf`. It is kept apart from the account, which `cf` rewrites as it runs. */
export interface Orders {
  /** The first words of a command that hangs after it did its work. */
  hold?: string;
  /** The first words of a command that Cloudflare refuses, and what it prints. */
  refusal?: { words: string; stdout?: string; stderr: string };
}

const certificates = new Map<string, ReturnType<typeof certify>>();

/** The certificate of a host, made once, since each one takes a new key. */
function certifyOnce(host: string): ReturnType<typeof certify> {
  const known = certificates.get(host) ?? certify(host);
  certificates.set(host, known);
  return known;
}

/** Writes a program that Node runs. */
function writeProgram(path: string, text: string): string {
  writeFileSync(path, `#!${process.execPath}\n${text}`, { mode: 0o755 });
  return path;
}

/**
 * Puts a program named `npm` first on `PATH`, and gives Git a home folder with no settings. The program leaves
 * what the real one does. It hangs while the folder above the site holds `hold-npm`.
 */
export function stubPrograms(bin: string): void {
  writeFileSync(join(bin, 'package.json'), '{"type":"commonjs"}');
  writeProgram(
    join(bin, 'npm'),
    `const fs = require('node:fs');
if (process.argv[2] === 'install') {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const names = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
  const packages = Object.fromEntries(names.map((name) => ['node_modules/' + name, {}]));
  fs.mkdirSync('node_modules', { recursive: true });
  for (const path of ['package-lock.json', 'node_modules/.package-lock.json']) fs.writeFileSync(path, JSON.stringify({ packages }));
  if (fs.existsSync('../hold-npm')) fs.writeFileSync('../held', 'npm install');
  const wait = setInterval(() => fs.existsSync('../hold-npm') || clearInterval(wait), 20);
} else {
  fs.mkdirSync('src/content/.cairn', { recursive: true });
  if (!fs.existsSync('${MANIFEST_PATH}')) fs.writeFileSync('${MANIFEST_PATH}', '{}');
}
`,
  );
  writeFileSync(join(bin, '.gitconfig'), '');
  vi.stubEnv('PATH', `${bin}:${process.env.PATH}`);
  vi.stubEnv('HOME', bin);
  vi.stubEnv('XDG_CONFIG_HOME', undefined);
}

/**
 * Makes a world with an empty folder for the site, and an owner nobody has asked anything yet. The site's address
 * and its domain are the usual ones unless a test names its own.
 */
export async function makeWorld({ host = HOST, zone = ZONE.name } = {}) {
  await sodium.ready;
  const pair = sodium.crypto_box_keypair();
  const folder = mkdtempSync(join(tmpdir(), 'cairn-flow-'));
  const certificate = certifyOnce(host);
  const root = join(folder, 'site');
  const hosted = join(folder, 'host/marlow/tidewater.git');
  mkdirSync(root);
  mkdirSync(hosted, { recursive: true });
  execFileSync('git', ['init', '--quiet', '--bare'], { cwd: hosted });

  const cf = join(folder, 'cf.mjs');
  const setEnv = `process.env.CAIRN_FAKE_CF_SCENARIOS = ${JSON.stringify(join(folder, 'scenarios.json'))};
process.env.CAIRN_FAKE_HOST = ${JSON.stringify(host)};
process.env.CAIRN_FAKE_CF_LOG = ${JSON.stringify(join(folder, 'calls.jsonl'))};`;
  writeFileSync(cf, `${setEnv}\nawait import(${JSON.stringify(ACCOUNT_PROGRAM)});\n`);
  writeFileSync(join(folder, 'calls.jsonl'), '');
  writeFileSync(join(folder, 'visits.jsonl'), '');
  // The browser keeps the arguments it got and the address they led to.
  const opener = writeProgram(
    join(folder, 'browser.mjs'),
    `import { appendFileSync, readFileSync } from 'node:fs';
const args = process.argv.slice(2);
const target = /url=([^"]+)"/.exec(readFileSync(args[0], 'utf8'))[1];
const reply = await fetch(target, { redirect: 'manual' });
appendFileSync(${JSON.stringify(join(folder, 'visits.jsonl'))}, JSON.stringify({ args, address: reply.headers.get('location') }) + '\\n');
`,
  );

  const accountPath = join(folder, 'account.json');
  const readAccount = (): Account => JSON.parse(readFileSync(accountPath, 'utf8')) as Account;
  const setAccount = (change: Partial<Account>): void => writeFileSync(accountPath, JSON.stringify({ ...readAccount(), ...change }));
  let orders: Orders = {};
  const setOrders = (change: Orders): void => {
    orders = { ...orders, ...change };
    // A command may be starting, so the file is replaced in one step.
    writeFileSync(join(folder, 'orders.next'), JSON.stringify(orders));
    renameSync(join(folder, 'orders.next'), join(folder, 'orders.json'));
  };
  setOrders({});
  const empty: Account = {
    isSignedIn: false,
    accounts: [{ id: ZONE.account.id, name: 'Marlow' }],
    email: 'marlow@example.com',
    zones: [{ ...ZONE, name: zone }],
    databases: [],
    buckets: [],
    senders: [],
    workers: [],
    tokens: [],
    tokenCount: 0,
    tokenValue: SECRETS.deployToken,
    isMigrated: false,
    hasSignInLink: false,
  };
  writeFileSync(accountPath, JSON.stringify(empty));

  let isClosed = false;
  const world = {
    isInstalled: false,
    /** Hangs a request to the site's address or for GitHub's runs of the workflow. */
    hold: undefined as 'site' | 'runs' | undefined,
    isHeld: false,
    conclusion: 'success',
  };
  /** Marks the run as held, and never answers. */
  const hang = (): Promise<FakeReply> => {
    world.isHeld = true;
    return new Promise(() => undefined);
  };
  const readHead = (): string => execFileSync('git', ['for-each-ref', '--format=%(objectname)'], { cwd: hosted, encoding: 'utf8' }).trim();
  const known: FakeRoutes = {
    'GET /dns-query': ({ path }) => ({ json: { Status: 0, Answer: path.includes('type=AAAA') ? [] : [{ name: host, type: 1, TTL: 300, data: '127.0.0.1' }] } }),
    [`POST /app-manifests/${SECRETS.manifestCode}/conversions`]: {
      status: 201,
      json: {
        id: 4521,
        slug: 'cairn-tidewater',
        client_id: 'Iv23liTidewater',
        owner: { id: 77, login: 'marlow' },
        pem: SECRETS.pem,
        client_secret: SECRETS.clientSecret,
        webhook_secret: SECRETS.webhookSecret,
      },
    },
    'GET /app/installations': () => ({ json: world.isInstalled ? [{ id: 31, account: { id: 77 }, repository_selection: 'selected' }] : [] }),
    'POST /app/installations/31/access_tokens': { status: 201, json: { token: SECRETS.installationToken } },
    'GET /installation/repositories': { json: { total_count: 1, repositories: [{ id: 900, name: 'tidewater', owner: { id: 77, login: 'marlow' } }] } },
    'GET /repos/marlow/tidewater/git/matching-refs/heads': () =>
      readHead() ? { json: [{ ref: 'refs/heads/main', object: { sha: readHead() } }] } : { status: 409, json: { message: 'Git Repository is empty.' } },
    'GET /repos/marlow/tidewater/actions/secrets/public-key': { json: { key_id: '568', key: Buffer.from(pair.publicKey).toString('base64') } },
    'PUT /repos/marlow/tidewater/actions/secrets/CLOUDFLARE_API_TOKEN': { status: 201 },
    'GET /repos/marlow/tidewater/actions/runs': () => {
      if (world.hold === 'runs') return hang();
      const head_sha = readHead();
      return { json: { workflow_runs: head_sha ? [{ id: 12, head_sha, status: 'completed', conclusion: world.conclusion }] : [] } };
    },
  };
  // The commit is made during the run, so its route is found by its shape.
  const routes = new Proxy(known, {
    get(target, key: string) {
      const sha = /^GET \/repos\/marlow\/tidewater\/compare\/(\w+)\.\.\.main$/.exec(key)?.[1];
      if (sha === undefined) return target[key];
      return sha === readHead() ? { json: { status: 'identical' } } : { status: 404, json: {} };
    },
  });
  const github = await startFakeGithub(routes);
  const site = createServer(certificate, (_, reply) => void (world.hold === 'site' ? hang() : reply.end()));
  await new Promise<void>((resolve) => site.listen(0, '127.0.0.1', resolve));

  const endpoints = {
    cf,
    opener,
    api: github.origin,
    web: github.origin,
    remoteBase: pathToFileURL(join(folder, 'host')).href,
    lookupUrl: `${github.origin}/dns-query`,
    testServer: { port: (site.address() as AddressInfo).port, ca: certificate.cert },
  };
  const readLines = (name: string): string[] => readFileSync(join(folder, name), 'utf8').split('\n').filter(Boolean);
  const listCalls = (): string[] => readLines('calls.jsonl').map((line) => (JSON.parse(line) as { args: string[] }).args.join(' '));
  const listVisits = (): { args: string[]; address: string }[] => readLines('visits.jsonl').map((line) => JSON.parse(line));

  /** Starts setup in the site's folder on a new terminal. */
  function start(options: Partial<LiveSetupOptions> = {}) {
    const fake = fakeTerminal({ env: DARK, rows: 60 });
    const streams = { input: fake.input as unknown as ReadStream, output: fake.output as unknown as WriteStream };
    const code = runLiveSetup({ root, streams, env: { ...DARK, HOME: folder }, endpoints, ...options });
    return { fake, code, ...makeOwner(fake) };
  }

  /** Does what the owner does on GitHub's pages, for each local page that opens from now on. */
  function approve({ create = true, install = true } = {}): () => Promise<void> {
    let isDone = false;
    let seen = listVisits().length;
    // A page setup serves is gone once the run stops, however far the owner got.
    const load = (url: string) => fetch(url, { redirect: 'manual' }).catch(() => undefined);
    const visit = async (address: string): Promise<void> => {
      const { origin } = new URL(address);
      const page = (await (await load(address))?.text()) ?? '';
      const state = /settings\/apps\/new\?state=([\w-]+)/.exec(page)?.[1];
      if (state !== undefined && !create) return;
      if (state !== undefined) await load(`${origin}/manifest?${new URLSearchParams({ code: SECRETS.manifestCode, state })}`);
      if (!install) return;
      // Setup saves the app before it waits for the owner to install it, and refuses a browser that is early.
      await vi.waitUntil(() => isDone || isClosed || github.requests.some(({ path }) => path.startsWith('/app/installations')), PATIENCE);
      if (isClosed) return;
      world.isInstalled = true;
      await vi.waitUntil(async () => {
        const reply = await load(`${origin}/installed?installation_id=31&setup_action=install`);
        return isClosed || reply === undefined || reply.status < 400;
      }, PATIENCE);
    };
    const watching = (async () => {
      while (!isDone && !isClosed) {
        const visits = listVisits();
        for (; seen < visits.length; seen += 1) {
          if (visits[seen].address.startsWith('http://127.0.0.1')) await visit(visits[seen].address);
        }
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    })();
    return async () => {
      isDone = true;
      await watching;
    };
  }

  return {
    ...{ folder, root, hosted, endpoints, github, world, readAccount, setAccount, setOrders, listCalls, listVisits, approve },
    start,
    readRun: (): RunFile => {
      const path = join(root, '.cairn/run.json');
      return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as RunFile) : {};
    },
    /** Waits until a stand-in hangs. */
    waitHeld: () => vi.waitUntil(() => world.isHeld || existsSync(join(folder, 'held')), PATIENCE),
    async close() {
      isClosed = true;
      await github.close();
      site.closeAllConnections();
      await new Promise((resolve) => site.close(resolve));
      // A program that a stop cut short can still be writing here.
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
    },
  };
}

export type World = Awaited<ReturnType<typeof makeWorld>>;

/** What the owner does at the terminal. */
function makeOwner(fake: FakeTerminal) {
  /** Waits for a screen by words that only it shows. */
  const see = (words: string | RegExp): Promise<unknown> =>
    vi.waitUntil(() => {
      const text = readSentences(fake);
      return typeof words === 'string' ? text.includes(words) : words.test(text);
    }, PATIENCE).catch(() => { throw new Error(`the owner never saw ${words}, but:\n${readSentences(fake)}`); });
  const press = (...keys: string[]): void => {
    for (const key of keys) fake.input.write(key);
  };
  /** Answers the questions about the site, taking what each one offers but the name. */
  const describe = async (): Promise<void> => {
    await see('Enter');
    press(ENTER);
    await see('Site name');
    await sendKeys(fake, ['Tidewater', ENTER]);
    // The kind, the theme, and the theme's options are lists that hold a choice.
    while (!readSentences(fake).includes('Choose whether AI companies')) await sendKeys(fake, [ENTER]);
    press(ENTER);
  };
  /** Answers every question up to Review. The browser signs in by itself, so only the address is left. */
  const answer = async (): Promise<void> => {
    await describe();
    await see('These domains are active');
    press(ENTER);
    await see('Enter the domain itself');
    await sendKeys(fake, [CLEAR, HOST, ENTER]);
  };
  /** Accepts Review, whose last row creates the site. */
  const accept = async (): Promise<void> => {
    await see('REVIEW THE SETTINGS');
    while (!/> Create the site/.test(readSentences(fake))) await sendKeys(fake, [DOWN]);
    press(ENTER);
  };
  /** Goes on with a run that was stopped. */
  const resume = async (): Promise<void> => {
    await see('CONTINUE SETTING UP');
    press(ENTER);
  };
  return { see, press, describe, answer, accept, resume, stop: () => press(CTRL_C) };
}

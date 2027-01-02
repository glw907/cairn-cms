// The stand-in: the person at the browser while `cairn new` runs. It tails the run's `urls.log` and
// opens what setup opens in the machine account's browser. Setup's page on this computer is followed
// by its links and buttons through the three GitHub steps: the repository, the app, and the install on
// that repository alone. The sign-in link is opened once, and its query is then cleared from the log.
// Every action writes one line to `stand-in.jsonl`. A challenge, and a page it can't read or clear in
// time, stops it through `failPage`.
import { appendFile, chmod, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyUrl, clearLoggedQuery, createRepository, failPage, handleUrl, isLoopback, readOpenedAddress, sleep as realSleep, stepGithubPage, tailUrlLog, visible } from './browser.mjs';
import { edgeAddress } from './resolve.mjs';
import { makeSession } from './gate.mjs';
import { LIVE_ORIGIN } from './grade.mjs';

/**
 * Whether the server behind setup's page has gone: a connection to its origin is refused.
 * @param {string} url the tab's address
 * @returns {Promise<boolean>}
 */
async function loopbackGone(url) {
  try {
    const response = await fetch(new URL(url).origin, { signal: AbortSignal.timeout(2000) });
    await response.body?.cancel();
    return false;
  } catch (error) {
    // A slow server is still there.
    return /** @type {Error} */ (error).name !== 'TimeoutError';
  }
}

/**
 * @typedef {object} FollowOptions
 * @property {import('./browser.mjs').Creds} creds the machine account
 * @property {string} evidenceDir where a failure's screenshot and controls file go
 * @property {(line: string) => void} log one line per event, never a value
 * @property {(kind: string, action: string) => Promise<void> | void} record writes one `stand-in.jsonl` line
 * @property {Set<string>} [created] the repositories made so far, shared by every tab of a run
 * @property {(ms: number) => Promise<void>} [sleep] the wait
 * @property {() => number} [now] the clock, epoch milliseconds
 * @property {number} [readPauseMs] the pause before a click, as a person reading (3000)
 * @property {number} [pageMs] how long one page may go unread or uncleared (2 minutes)
 * @property {number} [pollMs] the gap between looks at the page (250)
 * @property {number} [pauseMs] the pause after a page moves on, passed to the page helpers (500)
 * @property {number} [selectMs] how long GitHub's install page may take to show one repository selected
 * @property {(url: string) => Promise<boolean>} [tabGone] whether the server behind setup's page has gone
 */

/** @param {import('playwright').Page} page */
const repositoryLink = (page) => page.getByRole('link', { name: 'Create the repository', exact: true });
/** @param {import('playwright').Page} page */
const appButton = (page) => page.getByRole('button', { name: 'Create the GitHub App', exact: true });
/** @param {import('playwright').Page} page */
const installLink = (page) => page.getByRole('link', { name: 'Install the app', exact: true });

/**
 * What setup's page asks for, by its heading, its controls, and its closing sentence.
 * @param {import('playwright').Page} page
 * @returns {Promise<'app' | 'install' | 'installed' | 'refused' | 'unknown'>}
 */
async function readSetupPage(page) {
  const heading = await page.locator('h1').first().innerText({ timeout: 1000 }).catch(() => '');
  if (!/^\s*set up github for /i.test(heading)) return 'unknown';
  if (await visible(appButton(page))) return 'app';
  if (await visible(installLink(page))) return 'install';
  const text = await page.locator('main').first().innerText({ timeout: 1000 }).catch(() => '');
  if (/github is set up/i.test(text)) return 'installed';
  if (/didn.t come from the setup|to see what happened/i.test(text)) return 'refused';
  return 'unknown';
}

/**
 * The repository setup's page names. The page that only says to create it first names none.
 * @param {import('playwright').Page} page
 * @returns {Promise<string | null>}
 */
async function readRepository(page) {
  const names = await page.locator('main strong').allInnerTexts().catch(() => /** @type {string[]} */ ([]));
  return names.map((name) => name.trim()).find((name) => /^[\w.-]+$/.test(name)) ?? null;
}

/**
 * Follow setup's page through GitHub's three steps: create the repository in its new tab, create the
 * app, and install it on that repository alone. A page setup shows again is followed again.
 * @param {import('playwright').Page} page the tab
 * @param {FollowOptions} options
 * @returns {Promise<void>} when setup says GitHub is set up, or its server has gone
 * @throws through `failPage` on a challenge, on an install that would reach more than the one
 *  repository, and on a page that is not read or cleared in `pageMs`
 */
export async function followTab(page, options) {
  const {
    creds,
    evidenceDir,
    log,
    record,
    created = new Set(),
    sleep = realSleep,
    now = Date.now,
    readPauseMs = 3000,
    pageMs = 120_000,
    pollMs = 250,
    pauseMs = 500,
    selectMs,
    tabGone = loopbackGone,
  } = options;
  const stamp = (/** @type {string} */ kind) => ({ leg: 'stand-in', dir: evidenceDir, log, kind });
  const step = { creds, evidence: stamp('github'), pauseMs, selectMs };
  /** @type {string | null} */
  let repository = null;
  let key = '';
  let since = now();
  let clicked = false;
  for (;;) {
    const url = page.url();
    const parsed = new URL(url);
    const { hostname, host, pathname } = parsed;
    // Setup's server stops once it has accepted the install, so the way back can end on the browser's error page.
    if (url.startsWith('chrome-error:')) return;
    const onSetupPage = isLoopback(parsed);
    const asks = onSetupPage ? await readSetupPage(page) : 'unknown';
    const kind = hostname === 'github.com' ? 'github' : asks !== 'unknown' ? 'setup' : 'unknown';
    const here = `${asks}@${host}${pathname}`;
    if (here !== key) {
      key = here;
      since = now();
      clicked = false;
    }

    if (kind === 'github') {
      const action = await stepGithubPage(page, { ...step, repository });
      if (action) {
        await record('github', action);
        since = now();
        continue;
      }
    } else if (asks === 'installed') {
      await record('setup', 'installed');
      return;
    } else if (asks === 'refused') {
      await failPage(page, stamp('setup'), 'setup stopped at the GitHub step');
    } else if (kind === 'setup' && !clicked) {
      clicked = true;
      const named = await readRepository(page);
      repository = named ?? repository;
      if (!repository) await failPage(page, stamp('setup'), "setup's page names no repository");
      const name = /** @type {string} */ (repository);
      await sleep(readPauseMs);
      // A page that names no repository says GitHub has none yet, whatever was made before.
      if ((!named || !created.has(name)) && (await visible(repositoryLink(page)))) {
        await createRepository(page, repositoryLink(page), { ...step, repository: name, readPauseMs, pageMs });
        created.add(name);
        await record('github', 'create-repository');
        await sleep(readPauseMs);
      }
      await (asks === 'app' ? appButton(page) : installLink(page)).first().click();
      await page.waitForLoadState('load').catch(() => {});
      await record('setup', asks === 'app' ? 'click create the app' : 'click install the app');
      since = now();
      continue;
    }
    if (onSetupPage && (await tabGone(url))) return;

    if (now() - since > pageMs) {
      await failPage(page, stamp(kind), kind === 'unknown' ? undefined : `the ${kind} page did not clear in ${Math.round(pageMs / 1000)} seconds`);
    }
    await sleep(pollMs);
  }
}

/**
 * @typedef {object} SignInOptions
 * @property {(link: string) => Promise<unknown>} open opens the link and confirms the admin lands
 * @property {(error: unknown) => unknown} [onRetry] told the first name error, when the tries begin
 * @property {(ms: number) => Promise<void>} [sleep] the wait
 * @property {() => number} [now] the clock, epoch milliseconds
 * @property {number} [siteWaitMs] how long the browser may take to find the site's address (20 minutes)
 */

/**
 * Open the sign-in link, waiting while the browser can't find the site's address. The link has not
 * reached the site until the address is found, so a second try doesn't spend it. The browser is
 * launched with an address for the site, so a name error means that it had none.
 * @param {string} link
 * @param {SignInOptions} options
 * @returns {Promise<void>}
 * @throws when the address isn't found in time
 */
export async function openSignInLink(link, options) {
  const { open, onRetry, sleep = realSleep, now = Date.now, siteWaitMs = 20 * 60_000 } = options;
  const startedAt = now();
  let tries = 0;
  for (;;) {
    try {
      await open(link);
      return;
    } catch (error) {
      if (!/ERR_NAME_(NOT_RESOLVED|RESOLUTION_FAILED)/.test(String(error))) throw error;
      if (tries++ === 0) await onRetry?.(error);
    }
    if (now() - startedAt >= siteWaitMs) {
      throw new Error(`the browser can't find ${new URL(link).hostname}: it was launched with no Cloudflare address for it, and this network's DNS gives none`);
    }
    await sleep(5000);
  }
}

/**
 * @typedef {object} StandInOptions
 * @property {string} runDir the run directory, holding `urls.log`
 * @property {import('./browser.mjs').Launched} browser the machine account's browser
 * @property {import('./browser.mjs').Creds} creds the machine account
 * @property {string} siteOrigin the origin of the site the run sets up, the only one a sign-in link may name
 * @property {AbortSignal} [signal] ends the tail early
 * @property {(line: string) => void} [log] one line per event
 * @property {Partial<FollowOptions> & { controlWaitMs?: number }} [follow] replaces how setup's page is followed;
 *  `controlWaitMs` is how long the sign-in page may lack its button
 * @property {Partial<SignInOptions>} [signIn] replaces how the sign-in link is opened
 */

/**
 * Tail the run's URL log and handle each line until the owner is signed in. Setup's page is followed,
 * the sign-in link is opened once, and Cloudflare's sign-in is left alone. The room is not trusted to
 * choose any other address, so one in the log is refused and never opened.
 * @param {StandInOptions} options
 * @returns {Promise<void>} when the admin shows the owner signed in
 */
export async function runStandIn({ runDir, browser, creds, siteOrigin, signal, log = console.log, follow = {}, signIn = {} }) {
  await mkdir(runDir, { recursive: true, mode: 0o700 });
  const out = path.join(runDir, 'stand-in.jsonl');
  const urls = path.join(runDir, 'urls.log');
  // The room may run as another user, which can only append here. The stand-in owns the log, so it can clear a link in it.
  await appendFile(urls, '');
  await chmod(urls, 0o622);
  /** @param {string} line */
  const append = (line) => appendFile(out, `${line}\n`, { mode: 0o600 });
  /** @param {string} kind @param {string} action */
  const record = (kind, action) => append(JSON.stringify({ kind, action, at: new Date().toISOString() }));
  const created = new Set();
  let finish = () => {};
  /** @type {Promise<void>} */
  const ended = new Promise((resolve) => (finish = resolve));
  /** @type {unknown} */
  let failure = null;
  let signedIn = false;
  const open = (/** @type {string} */ link) =>
    handleUrl(link, { github: browser.github, admin: () => browser.github, creds, leg: 'stand-in', evidenceDir: runDir, log, page: { pauseMs: follow.pauseMs, controlWaitMs: follow.controlWaitMs } });
  const tail = tailUrlLog(urls, async (line) => {
    if (failure || signedIn) return;
    try {
      const url = await readOpenedAddress(line);
      if (url === null) {
        log('setup took back a page before it was opened');
        return;
      }
      const kind = classifyUrl(url);
      if (kind === 'manifest') {
        const page = await browser.github.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await followTab(page, { creds, evidenceDir: runDir, log, record, created, ...follow });
        await page.close().catch(() => {});
        return;
      }
      if (kind === 'signin') {
        try {
          if (new URL(url).origin !== siteOrigin) throw new Error(`the sign-in link is for ${new URL(url).origin}, not ${siteOrigin}, so it was not opened`);
          await openSignInLink(url, { open, onRetry: (error) => append(standInLine('retrying', error, new Date())), ...signIn });
        } finally {
          await clearLoggedQuery(urls, line);
        }
        signedIn = true;
        await record('admin', 'signed-in');
        finish();
        return;
      }
      if (kind !== 'skip') throw new Error(`setup never opens ${cutQueries(url)}, so it was not opened`);
      await open(url);
      await record(kind, 'handled');
    } catch (error) {
      failure = error;
      finish();
    }
  });
  signal?.addEventListener('abort', finish);
  await ended;
  await tail.stop();
  if (failure) throw failure;
}

/**
 * A message with every address's query cut. Playwright quotes the whole address in a navigation error,
 * and a sign-in link's query is its token.
 * @param {unknown} error
 * @returns {string}
 */
const cutQueries = (error) => (error instanceof Error ? error.message : String(error)).replace(/(https?:\/\/[^\s?"]+)\?[^\s"]*/g, '$1?[query removed]');

/**
 * A `stand-in.jsonl` line that carries an error's first line.
 * @param {'failed' | 'retrying'} action what the stand-in did about it
 * @param {unknown} error
 * @param {Date} at
 * @returns {string} one JSON line, without the newline
 */
const standInLine = (action, error, at) => JSON.stringify({ kind: 'stand-in', action, reason: cutQueries(error).split('\n')[0].slice(0, 400), at: at.toISOString() });

/**
 * The rule that tells the stand-in's browser where a site is, since this network's DNS can hide a live one.
 * @param {string} origin the site's origin
 * @param {() => Promise<string | undefined>} [edgeOf] finds a Cloudflare edge address
 * @returns {Promise<string[]>} one `MAP` rule, or none when no address was found
 */
export async function siteHostRules(origin, edgeOf = edgeAddress) {
  const edge = await edgeOf();
  return edge ? [`MAP ${new URL(origin).hostname} ${edge}`] : [];
}

/**
 * The `stand-in.jsonl` line for a stand-in that stopped. It carries the error's first line, since the
 * stand-in's terminal goes with its tmux session.
 * @param {unknown} error what the stand-in threw
 * @param {Date} at when it stopped
 * @returns {string} one JSON line, without the newline
 */
export function failureLine(error, at) {
  return standInLine('failed', error, at);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const runDir = process.argv[2];
  if (!runDir || runDir.startsWith('--')) {
    console.error('Usage: stand-in.mjs <run dir> [--headed] (run-gate.sh starts it)');
    process.exitCode = 2;
  } else {
    const hostRules = await siteHostRules(LIVE_ORIGIN);
    const session = makeSession(process.env, { headed: process.argv.includes('--headed'), hostRules });
    try {
      const browser = await session.getBrowser();
      await runStandIn({ runDir, browser, creds: session.creds, siteOrigin: LIVE_ORIGIN });
    } catch (error) {
      console.error(`stand-in failed: ${cutQueries(error)}`);
      // A line in stand-in.jsonl too, so whoever watches that file sees the stand-in stop.
      await appendFile(path.join(runDir, 'stand-in.jsonl'), `${failureLine(error, new Date())}\n`, { mode: 0o600 }).catch(() => {});
      process.exitCode = 1;
    } finally {
      await session.close();
    }
  }
}

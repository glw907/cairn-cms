// The gate's browser half: the pages a person would click while the CLI runs, and the admin publish.
// It tails the shim's URL log, classifies each URL before acting, and fails the leg at once on any
// page it does not recognise, with a screenshot and a controls file to teach it from. Pages are
// waited on by `load` plus a short pause, never `networkidle` (GitHub keeps live connections
// open), and a page showing a secret is never screenshotted.
import { chmod, mkdir, open, readFile, stat, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

/** What the admin says after a publish. */
export const PUBLISHED_ALERT = 'Published. The live site shows this change once the site rebuilds.';

/**
 * The install button's accessible name. GitHub's install page says "Install" and its permissions
 * page for a suggested installation says "Approve, Install, & Authorize" (seen 2026-11-10).
 */
export const INSTALL_BUTTON = /^(approve,\s*)?install/i;

/** @param {number} ms @returns {Promise<void>} */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Whether an address is a page on this computer. @param {URL} url */
export const isLoopback = (url) => url.protocol === 'http:' && url.hostname === '127.0.0.1';

/**
 * @typedef {'manifest' | 'install' | 'authorize' | 'signin' | 'skip' | 'unknown'} UrlKind
 */

/**
 * What a URL the CLI opened is, decided before any page is touched.
 * @param {string} url the URL the shim logged
 * @returns {UrlKind} the action to take
 */
export function classifyUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return 'unknown';
  }
  if (parsed.pathname.endsWith('/admin/auth/confirm') && parsed.searchParams.has('token')) return 'signin';
  if (parsed.hostname === 'dash.cloudflare.com') return 'skip';
  if (isLoopback(parsed)) return 'manifest';
  if (parsed.hostname === 'github.com') {
    if (/^\/apps\/[^/]+\/installations\/new/.test(parsed.pathname)) return 'install';
    if (parsed.pathname === '/login/oauth/authorize') return 'authorize';
  }
  return 'unknown';
}

/**
 * The address behind a line of the URL log. Setup hands the browser the path of a private file. The
 * file names a page setup serves once, and that page redirects to the address. The room is not
 * trusted, so nothing in the file is opened but a page on this computer.
 * @param {string} line the logged line, an address or the file's path
 * @returns {Promise<string | null>} the address, or null when setup has taken the page back
 * @throws when the file can't be read or doesn't name such a page
 */
export async function readOpenedAddress(line) {
  let address = line;
  if (/\/open-[0-9a-f]+\.html$/.test(line)) {
    const file = line.startsWith('file:') ? fileURLToPath(line) : line;
    let html;
    try {
      html = await readFile(file, 'utf8');
    } catch (error) {
      const code = /** @type {{ code?: string }} */ (error).code;
      if (code === 'ENOENT') return null;
      throw new Error(`the stand-in can't read the page setup opened (${code}): the room's open-url must log the address inside ${file}`);
    }
    const target = /url=(http:\/\/127\.0\.0\.1:\d+\/[\w-]+)"/.exec(html)?.[1];
    if (!target) throw new Error(`${file} names no page on this computer`);
    address = target;
  }
  if (!URL.canParse(address) || !isLoopback(new URL(address))) return address;
  const response = await fetch(address, { redirect: 'manual' }).catch(() => null);
  await response?.body?.cancel();
  if (!response || response.status === 404) return null;
  const location = response.headers.get('location');
  return location ? new URL(location, address).href : address;
}

/**
 * @typedef {object} Creds
 * @property {string} login the machine account's login
 * @property {string} password its password
 * @property {() => string} totp the current six-digit code
 */

/**
 * @typedef {object} PageOptions
 * @property {number} [pauseMs] the pause after a page's `load` (500)
 * @property {number} [controlWaitMs] how long a recognised page may lack its control before it is
 *  held instead (30 seconds)
 */

/**
 * @param {import('playwright').Page} page
 * @param {number} pauseMs
 */
async function settle(page, pauseMs) {
  await page.waitForLoadState('load').catch(() => {});
  await sleep(pauseMs);
}

/** @param {import('playwright').Locator} locator */
export const visible = (locator) => locator.first().isVisible().catch(() => false);

/** The sentence every one of the setup tool's loopback success pages ends with. */
const LOOPBACK_DONE = 'Return to the terminal.';

/** Raised on a page that asks for proof of a person. No gate script answers one. */
export class ChallengeError extends Error {}

/** The frames a challenge is drawn in. */
const CHALLENGE_FRAMES = ['octocaptcha', 'arkoselabs', 'funcaptcha', 'challenges.cloudflare.com', 'hcaptcha', 'recaptcha']
  .map((name) => `iframe[src*="${name}"]`)
  .join(', ');

/** The words a challenge page asks with. */
const CHALLENGE_WORDS =
  /\b(?:verify|confirm|prove)(?: that)? you(?:['\u2019]re| are) (?:a )?(?:human|not a robot|real person)|\bare you (?:a )?(?:human|robot)\b|\b(?:solve|complete) (?:the|this|a) (?:puzzle|captcha|challenge)\b/i;

/**
 * Whether the page shows a challenge that only a person may answer.
 * @param {import('playwright').Page} page
 * @returns {Promise<boolean>}
 */
export async function showsChallenge(page) {
  const frames = page.locator(CHALLENGE_FRAMES);
  const count = await frames.count().catch(() => 0);
  for (let index = 0; index < count; index++) if (await visible(frames.nth(index))) return true;
  return CHALLENGE_WORDS.test(await pageText(page));
}

/**
 * Handle GitHub's sign-in, two-factor, and sudo prompts when the page is one. A page on any other
 * site gets nothing typed into it, whatever fields it shows.
 * @param {import('playwright').Page} page the page
 * @param {Creds} creds the machine account
 * @param {number} pauseMs the pause after the page moves on
 * @returns {Promise<boolean>} true when the page was one of those prompts and was answered
 * @throws {ChallengeError} when the page shows a challenge, before anything is filled in
 */
export async function answerAccountPrompts(page, creds, pauseMs = 500) {
  if (!URL.canParse(page.url()) || new URL(page.url()).origin !== 'https://github.com') return false;
  if (await showsChallenge(page)) throw new ChallengeError(`a challenge page at ${where(page.url())}: only a person may answer it`);
  if (await visible(page.locator('#login_field'))) {
    await page.locator('#login_field').fill(creds.login);
    await page.locator('#password').fill(creds.password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await settle(page, pauseMs);
    return true;
  }
  if (await visible(page.locator('#app_totp'))) {
    await page.locator('#app_totp').fill(creds.totp());
    const verify = page.getByRole('button', { name: /^verify$/i });
    if (await visible(verify)) await verify.click();
    await settle(page, pauseMs);
    return true;
  }
  if (await visible(page.locator('#sudo_password'))) {
    await page.locator('#sudo_password').fill(creds.password);
    await page.getByRole('button', { name: /^confirm/i }).click();
    await settle(page, pauseMs);
    return true;
  }
  return false;
}

/**
 * Click `control` on the current page, answering sign-in prompts on the way.
 * @param {import('playwright').Page} page the page
 * @param {RegExp} control the button's accessible name
 * @param {Creds} creds the machine account
 * @param {PageOptions} [options]
 * @returns {Promise<boolean>} true when the control was clicked, false when the wait ran out
 */
export async function clickControl(page, control, creds, options = {}) {
  const { pauseMs = 500, controlWaitMs = 30_000 } = options;
  const deadline = Date.now() + controlWaitMs;
  for (;;) {
    const button = page.getByRole('button', { name: control });
    if (await visible(button)) {
      await button.first().click();
      await settle(page, pauseMs);
      return true;
    }
    if (await answerAccountPrompts(page, creds, pauseMs)) continue;
    if (Date.now() > deadline) return false;
    await sleep(250);
  }
}

/** Raised when a page is not one the gate knows how to move on from. */
export class UnrecognisedPageError extends Error {}

/**
 * `host + pathname` of a URL, never its query, which can carry a code or a token.
 * @param {string} url
 * @returns {string}
 */
function where(url) {
  try {
    const parsed = new URL(url);
    return `${parsed.host}${parsed.pathname}`;
  } catch {
    return 'an unparseable address';
  }
}

/**
 * @param {string} url
 * @returns {boolean} true when the address carries a sign-in token, an OAuth code, or the key to setup's page
 */
function carriesSecret(url) {
  try {
    const { searchParams } = new URL(url);
    return ['token', 'code', 'key'].some((name) => searchParams.has(name));
  } catch {
    return false;
  }
}

/**
 * @param {import('playwright').Page} page
 * @returns {Promise<string>} the page's visible text, whitespace collapsed
 */
async function pageText(page) {
  const text = await page.evaluate(() => document.body?.innerText ?? '').catch(() => '');
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * One `role<TAB>name` line per button and link, under a `host/path` header. No input value, no
 * link target, and no query string is read.
 * @param {import('playwright').Page} page
 * @returns {Promise<string>}
 */
async function controlsText(page) {
  const lines = await page
    .evaluate(() => {
      /** @type {string[]} */
      const found = [];
      for (const element of document.querySelectorAll('button, [role="button"], a[href]')) {
        const role = element.tagName === 'A' ? 'link' : 'button';
        const name = (element.getAttribute('aria-label') ?? /** @type {HTMLElement} */ (element).innerText ?? '').replace(/\s+/g, ' ').trim();
        found.push(`${role}\t${name}`);
      }
      return found;
    })
    .catch(() => /** @type {string[]} */ ([]));
  return `# ${where(page.url())}\n${lines.join('\n')}\n`;
}

/**
 * @typedef {object} Evidence
 * @property {string} leg the running leg
 * @property {string} dir where the files go (the run directory)
 * @property {string} kind what the page was meant to be
 * @property {(line: string) => void} log receives the file paths, never a value
 */

/**
 * Write the controls file for the page, for the reader who must teach the gate a new page.
 * @param {import('playwright').Page} page
 * @param {Evidence} evidence
 * @param {string} [tag] a word between the leg and the stamp, for a page that is not a failure
 * @returns {Promise<string>} the stamp the files share
 */
async function writeControls(page, evidence, tag) {
  await mkdir(evidence.dir, { recursive: true, mode: 0o700 });
  const stamp = `${evidence.leg}-${tag ? `${tag}-` : ''}${Date.now()}`;
  const file = path.join(evidence.dir, `${stamp}.controls.txt`);
  await writeFile(file, await controlsText(page), { mode: 0o600 });
  evidence.log(`controls ${file}`);
  return stamp;
}

/**
 * Fail the leg on a page the gate cannot move on from: write the screenshot (never of a sign-in
 * page or an address `carriesSecret` names) and the controls file, then throw. The message
 * names the page by host and path and quotes at most 200 characters of its text, since it can
 * land in a public release body.
 * @param {import('playwright').Page} page the page
 * @param {Evidence} evidence what the page was meant to be
 * @param {string} [reason] why the page is wrong; without one the page is simply unrecognised
 * @returns {Promise<never>}
 */
export async function failPage(page, evidence, reason) {
  const stamp = await writeControls(page, evidence);
  if (evidence.kind !== 'signin' && !carriesSecret(page.url())) {
    const shot = path.join(evidence.dir, `${stamp}.png`);
    await page.screenshot({ path: shot }).catch(() => {});
    evidence.log(`screenshot ${shot}`);
  }
  const text = (await pageText(page)).slice(0, 200);
  const at = `at ${where(page.url())}: ${JSON.stringify(text)}`;
  if (reason) throw new Error(`leg ${evidence.leg}: ${reason} ${at}`);
  throw new UnrecognisedPageError(`leg ${evidence.leg}: an unrecognised page (${evidence.kind}) ${at}`);
}

/**
 * @typedef {object} UrlHandlerOptions
 * @property {import('playwright').BrowserContext} github the machine account's context
 * @property {() => import('playwright').BrowserContext} admin the current install's admin context
 * @property {Creds} creds the machine account
 * @property {string} leg the running leg
 * @property {string} evidenceDir where a failure's screenshot and controls file, and each handled
 *  GitHub page's controls file, go
 * @property {(line: string) => void} log one line per event, never a value
 * @property {PageOptions} [page] the page waits
 */

/**
 * Wait for the page to be the setup tool's loopback success page, answering account prompts and
 * clicking `consent` once if GitHub shows it. Any other loopback page, or running out of time,
 * fails the leg.
 * @param {import('playwright').Page} page
 * @param {{ consent?: RegExp }} what the consent control to click once, when GitHub asks
 * @param {Creds} creds
 * @param {PageOptions} pageOptions
 * @param {Evidence} evidence
 * @returns {Promise<void>}
 */
async function reachLoopback(page, { consent }, creds, pageOptions, evidence) {
  const { pauseMs = 500, controlWaitMs = 30_000 } = pageOptions;
  const deadline = Date.now() + controlWaitMs;
  let clicked = false;
  for (;;) {
    let parsed;
    try {
      parsed = new URL(page.url());
    } catch {
      parsed = null;
    }
    if (parsed && isLoopback(parsed)) {
      if (parsed.pathname === '/callback' || parsed.pathname === '/manifest') {
        if ((await pageText(page)).endsWith(LOOPBACK_DONE)) return;
        await failPage(page, evidence, 'the setup tool answered the browser with an error page');
      }
    } else if (await answerAccountPrompts(page, creds, pauseMs)) {
      continue;
    } else if (consent && !clicked) {
      const button = page.getByRole('button', { name: consent });
      if (await visible(button)) {
        clicked = true;
        await button.first().click();
        await settle(page, pauseMs);
        continue;
      }
    }
    if (Date.now() > deadline) await failPage(page, evidence, "the setup tool's loopback page never came");
    await sleep(250);
  }
}

/**
 * On the install page, pick the machine account when the page asks which account to install on.
 * @param {import('playwright').Page} page
 * @param {Creds} creds
 * @param {number} pauseMs
 * @returns {Promise<boolean>} true when an account link was clicked
 */
async function chooseInstallAccount(page, creds, pauseMs) {
  const chooser = page.getByRole('link', { name: creds.login });
  if (!(await visible(page.getByRole('button', { name: INSTALL_BUTTON }))) && (await visible(chooser))) {
    await chooser.first().click();
    await settle(page, pauseMs);
    return true;
  }
  return false;
}

/**
 * `answerAccountPrompts`, with a challenge stopping the script through `failPage`.
 * @param {import('playwright').Page} page
 * @param {Creds} creds
 * @param {Evidence} evidence
 * @param {number} pauseMs
 * @returns {Promise<boolean>} true when the page was a prompt and was answered
 */
async function answerOrStop(page, creds, evidence, pauseMs) {
  try {
    return await answerAccountPrompts(page, creds, pauseMs);
  } catch (error) {
    if (!(error instanceof ChallengeError)) throw error;
    return failPage(page, evidence, 'GitHub shows a challenge that only a person may answer');
  }
}

/** Whether an address is GitHub's page for installing an app. */
const isInstallPage = (/** @type {string} */ url) => /^\/apps\/[^/]+\/installations\//.test(new URL(url).pathname);

/** @param {import('playwright').Page} page */
const onlySelected = (page) => page.getByRole('radio', { name: /only select repositories/i }).first();

/** @param {import('playwright').Page} page */
const isOnlySelected = (page) => onlySelected(page).isChecked({ timeout: 1000 }).catch(() => false);

/**
 * `text` as a pattern that matches only itself.
 * @param {string} text
 */
const literal = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * The repository's name where the install page shows it, with or without its owner.
 * @param {import('playwright').Page} page
 * @param {string} login the repository's owner
 * @param {string} repository
 */
const nameOnPage = (page, login, repository) => page.getByText(new RegExp(`^\\s*(${literal(login)}\\s*/\\s*)?${literal(repository)}\\s*$`));

/**
 * Whether the install page is set to `repository` and to nothing else. A name inside the open picker
 * is only on offer, so it doesn't count.
 * @param {import('playwright').Page} page
 * @param {string} login the repository's owner
 * @param {string} repository
 * @returns {Promise<boolean>}
 */
async function reachesOnly(page, login, repository) {
  if (!(await isOnlySelected(page))) return false;
  if (!(await visible(page.getByText(/^\s*selected 1 repository\b/i)))) return false;
  return nameOnPage(page, login, repository)
    .evaluateAll((names) =>
      names.some((name) => name.getClientRects().length > 0 && !name.closest('[role="option"], [role^="menuitem"], [role="listbox"], [role="menu"], [role="dialog"], details-menu')),
    )
    .catch(() => false);
}

/**
 * Set the install page to one repository, as far as the page allows.
 * @param {import('playwright').Page} page
 * @param {string} login the repository's owner
 * @param {string} repository
 * @param {number} selectMs how long the page may take to show each choice
 * @returns {Promise<boolean>} whether the page now reaches that repository alone
 */
async function selectOnly(page, login, repository, selectMs) {
  const taken = async () => {
    const deadline = Date.now() + selectMs;
    while (!(await reachesOnly(page, login, repository))) {
      if (Date.now() > deadline) return false;
      await sleep(100);
    }
    return true;
  };
  const picker = page.getByRole('button', { name: /select repositories/i });
  await onlySelected(page).check({ timeout: selectMs }).catch(() => {});
  if (!(await isOnlySelected(page))) return false;
  await picker.or(page.getByText(/^\s*selected 1 repository\b/i)).first().waitFor({ timeout: selectMs }).catch(() => {});
  if (await reachesOnly(page, login, repository)) return true;
  const name = nameOnPage(page, login, repository);
  const entry = page.locator('[role="option"], [role^="menuitem"], li, label, button').filter({ has: name }).last();
  // GitHub's picker can ignore a click on an entry's name and take one on the line below it.
  for (const target of [entry.locator('xpath=.//*[not(*)][normalize-space()]').last(), name.last()]) {
    if (!(await visible(picker))) return false;
    await picker.first().click({ timeout: selectMs }).catch(() => {});
    await page.getByPlaceholder(/search/i).last().fill(repository, { timeout: selectMs }).catch(() => {});
    await target.click({ timeout: selectMs }).catch(() => {});
    await page.keyboard.press('Escape');
    if (await taken()) return true;
  }
  return false;
}

/**
 * @typedef {object} GithubStepOptions
 * @property {Creds} creds the machine account
 * @property {string | null} repository the one repository the app may reach
 * @property {Evidence} evidence what the page was meant to be
 * @property {number} [pauseMs] the pause after the page moves on (500)
 * @property {number} [selectMs] how long the install page may take to show each choice (5 seconds)
 */

/**
 * Take one step on a GitHub page the setup tab reached: answer a sign-in, two-factor, or sudo
 * prompt, create the app, choose the install account, or install the app on one repository.
 * @param {import('playwright').Page} page the page
 * @param {GithubStepOptions} options
 * @returns {Promise<string | null>} the action taken, or null when the page offers nothing yet
 * @throws through `failPage`, with nothing clicked, on a challenge and on an install page that would
 *  reach more than the one repository
 */
export async function stepGithubPage(page, { creds, repository, evidence, pauseMs = 500, selectMs = 5000 }) {
  if (await answerOrStop(page, creds, evidence, pauseMs)) return 'account-prompt';
  if (isInstallPage(page.url())) {
    if (await chooseInstallAccount(page, creds, pauseMs)) return 'choose-account';
    const install = page.getByRole('button', { name: INSTALL_BUTTON });
    if (!(await visible(install))) return null;
    if (!repository || !(await selectOnly(page, creds.login, repository, selectMs))) {
      const why = !(await isOnlySelected(page)) ? 'the install page is set to every repository' : `the install page doesn't show ${repository ?? 'a known repository'} as the only one selected`;
      await failPage(page, evidence, `${why}, so nothing was installed`);
    }
    await writeControls(page, evidence, 'install');
    // A challenge can appear while the repository is chosen.
    if (await answerOrStop(page, creds, evidence, pauseMs)) return 'account-prompt';
    await install.first().click();
    // GitHub sends the browser back to setup's page, which can be gone by then.
    await page.waitForURL((url) => !url.pathname.includes('/installations/'), { timeout: 30_000 }).catch(() => {});
    await settle(page, pauseMs);
    return 'install';
  }
  const create = page.getByRole('button', { name: /^create github app\b/i });
  if (await visible(create)) {
    await create.first().click();
    await settle(page, pauseMs);
    return 'create-app';
  }
  return null;
}

/**
 * Create the empty repository on the page setup's link opens in a new tab. The link fills in the name
 * and makes the repository private.
 * @param {import('playwright').Page} page setup's page
 * @param {import('playwright').Locator} link its link to GitHub's form
 * @param {GithubStepOptions & { readPauseMs?: number, pageMs?: number }} options `readPauseMs` is the
 *  pause before the button, in which GitHub checks the name (3 seconds), and `pageMs` how long the
 *  whole step may take (2 minutes)
 * @returns {Promise<void>} when GitHub shows the new repository
 * @throws through `failPage` on a challenge, and when the repository never shows
 */
export async function createRepository(page, link, options) {
  const { creds, repository, evidence, pauseMs = 500, readPauseMs = 3000, pageMs = 120_000 } = options;
  const [tab] = await Promise.all([page.waitForEvent('popup', { timeout: 30_000 }), link.first().click()]);
  await settle(tab, pauseMs);
  const made = `/${creds.login}/${repository}`.toLowerCase();
  const deadline = Date.now() + pageMs;
  for (;;) {
    const { hostname, pathname } = new URL(tab.url());
    if (hostname === 'github.com') {
      if (pathname.toLowerCase() === made) break;
      if (await answerOrStop(tab, creds, evidence, pauseMs)) continue;
      const create = tab.getByRole('button', { name: /^create repository$/i }).first();
      if (await visible(create)) {
        await sleep(readPauseMs);
        // A challenge can appear while the page is read.
        if (await showsChallenge(tab)) continue;
        if (await create.isEnabled({ timeout: 1000 }).catch(() => false)) await create.click({ timeout: 5000 }).catch(() => {});
        await settle(tab, pauseMs);
      }
    }
    if (Date.now() > deadline) await failPage(tab, evidence, `the repository ${repository} was not created`);
    await sleep(250);
  }
  await tab.close();
}

/**
 * Whether a path is a signed-in admin screen: `/admin` itself or any screen under it, such as the
 * `/admin/posts` the admin redirects a signed-in editor to. The login and auth pages mean the
 * sign-in did not take.
 * @param {string} pathname
 * @returns {boolean}
 */
export function isSignedInAdminPath(pathname) {
  const path = pathname.replace(/\/$/, '');
  if (path !== '/admin' && !path.startsWith('/admin/')) return false;
  return path !== '/admin/login' && !path.startsWith('/admin/auth');
}

/**
 * After a sign-in confirm, the admin must land on a signed-in `/admin` screen.
 * @param {import('playwright').Page} page
 * @param {Evidence} evidence
 * @param {number} [waitMs]
 * @returns {Promise<void>}
 */
export async function requireAdmin(page, evidence, waitMs = 30_000) {
  const atAdmin = () => isSignedInAdminPath(new URL(page.url()).pathname);
  await page.waitForURL(atAdmin, { timeout: waitMs }).catch(() => {});
  if (!atAdmin()) await failPage(page, evidence, 'the sign-in did not land on /admin');
}

/**
 * Act on one URL the CLI opened. Every GitHub kind is done when the setup tool's loopback page
 * shows its success sentence; a sign-in is done when the admin lands on `/admin`. Anything else
 * fails at once through `failPage`.
 * @param {string} url the logged URL
 * @param {UrlHandlerOptions} options
 * @returns {Promise<UrlKind>} what the URL was classified as
 */
export async function handleUrl(url, options) {
  const { github, admin, creds, leg, evidenceDir, log, page: pageOptions = {} } = options;
  const kind = classifyUrl(url);
  // A sign-in link carries a token, so no log line names it; a code never reaches a log either.
  log(`url ${kind}${kind === 'signin' ? '' : ` ${carriesSecret(url) ? where(url) : url}`}`);
  if (kind === 'skip') return kind;
  const context = kind === 'signin' ? admin() : github;
  const page = await context.newPage();
  const evidence = { leg, dir: evidenceDir, log, kind };
  const pauseMs = pageOptions.pauseMs ?? 500;
  await page.goto(url, { waitUntil: 'load' }).catch(async (error) => {
    await page.close().catch(() => {});
    throw error;
  });
  await settle(page, pauseMs);
  if (kind === 'unknown') return failPage(page, evidence);
  if (kind === 'signin') {
    if (!(await clickControl(page, /^(sign in|confirm sign-in)$/i, creds, pageOptions))) await failPage(page, evidence, 'the sign-in page lacks its control');
    await requireAdmin(page, evidence, pageOptions.controlWaitMs);
  } else {
    await writeControls(page, evidence, kind);
    if (kind === 'manifest') {
      // The page submits itself; the button is for a script that did not run.
      const submit = page.getByRole('button', { name: /^create the github app$/i });
      if (await visible(submit)) await submit.first().click().catch(() => {});
      await settle(page, pauseMs);
      await clickControl(page, /^create github app\b/i, creds, pageOptions);
      await reachLoopback(page, {}, creds, pageOptions, evidence);
    } else if (kind === 'install') {
      await chooseInstallAccount(page, creds, pauseMs);
      await clickControl(page, INSTALL_BUTTON, creds, pageOptions);
      await reachLoopback(page, {}, creds, pageOptions, evidence);
    } else {
      await reachLoopback(page, { consent: /^authorize/i }, creds, pageOptions, evidence);
    }
  }
  await page.close().catch(() => {});
  return kind;
}

/**
 * Overwrite the query of a spent link wherever the log holds the link. The text keeps its length, so
 * a tail reading the same file stays at the right place.
 * @param {string} file the log
 * @param {string} link the link as it was logged
 * @returns {Promise<void>}
 */
export async function clearLoggedQuery(file, link) {
  const query = link.indexOf('?');
  if (query < 0) return;
  const secret = Buffer.byteLength(link.slice(query));
  const blank = Buffer.from('?cleared'.padEnd(secret).slice(0, secret));
  const text = await readFile(file);
  const handle = await open(file, 'r+');
  try {
    for (let at = text.indexOf(link); at >= 0; at = text.indexOf(link, at + 1)) {
      await handle.write(blank, 0, blank.length, at + Buffer.byteLength(link.slice(0, query)));
    }
  } finally {
    await handle.close();
  }
}

/**
 * Tail the shim's URL log, calling `onUrl` for each new line, one at a time.
 * @param {string} file the log
 * @param {(url: string) => Promise<void>} onUrl the handler
 * @param {{ from?: number, pollMs?: number }} [options] `from` is the byte offset to start at (0), so
 *  a tail begins at the log's current end; `pollMs` is the gap between looks (250)
 * @returns {{ stop: () => Promise<void> }} `stop` finishes the queued URLs, then ends the tail
 */
export function tailUrlLog(file, onUrl, { from = 0, pollMs = 250 } = {}) {
  let offset = from;
  let stopped = false;
  let buffer = '';
  const done = (async () => {
    for (;;) {
      if (existsSync(file)) {
        const size = (await stat(file)).size;
        if (size > offset) {
          const handle = await open(file, 'r');
          const chunk = Buffer.alloc(size - offset);
          await handle.read(chunk, 0, chunk.length, offset);
          await handle.close();
          offset = size;
          buffer += chunk.toString('utf8');
          const lines = buffer.split('\n');
          buffer = lines.pop() ?? '';
          for (const line of lines) if (line.trim()) await onUrl(line.trim());
          continue;
        }
      }
      if (stopped) return;
      await sleep(pollMs);
    }
  })();
  return {
    async stop() {
      stopped = true;
      await done;
    },
  };
}

/**
 * @typedef {object} Launched
 * @property {import('playwright').Browser} browser the browser
 * @property {import('playwright').BrowserContext} github the machine account's context
 * @property {() => Promise<import('playwright').BrowserContext>} newAdminContext a fresh context
 *  with no cookies, one per install
 * @property {() => Promise<void>} close saves the machine session and closes the browser
 */

/**
 * The environment a browser child gets: the display and session-bus names, the
 * XDG_* names, HOME, PATH, and LANG. The browser needs no secret (the page logic runs in Node), so
 * no token, password, or mailbox name is carried.
 * @param {NodeJS.ProcessEnv} [parentEnv] the environment to draw from
 * @returns {Record<string, string>} the child's environment
 */
export function childEnv(parentEnv = process.env) {
  const names = ['DISPLAY', 'WAYLAND_DISPLAY', 'XAUTHORITY', 'DBUS_SESSION_BUS_ADDRESS', 'HOME', 'PATH', 'LANG'];
  /** @type {Record<string, string>} */
  const env = {};
  for (const [name, value] of Object.entries(parentEnv)) {
    if (value !== undefined && (names.includes(name) || name.startsWith('XDG_'))) env[name] = value;
  }
  return env;
}

/**
 * Launch Chromium with the machine account's stored session. Tracing and video stay off.
 * @param {{ statePath: string, headless?: boolean, hostRules?: string[] }} options `hostRules` become
 *  Chromium's `--host-resolver-rules` (for example `MAP example.org 203.0.113.7`); `headless` is true unless the run was
 *  started with `--headed`
 * @returns {Promise<Launched>}
 */
export async function launchBrowser({ statePath, headless = true, hostRules = [] }) {
  const args = hostRules.length > 0 ? [`--host-resolver-rules=${hostRules.join(',')}`] : [];
  const browser = await chromium.launch({ headless, env: childEnv(), ...(args.length > 0 ? { args } : {}) });
  await mkdir(path.dirname(statePath), { recursive: true, mode: 0o700 });
  const github = await browser.newContext(existsSync(statePath) ? { storageState: statePath } : {});
  return {
    browser,
    github,
    newAdminContext: () => browser.newContext(),
    async close() {
      await github.storageState({ path: statePath });
      await chmod(statePath, 0o600);
      await browser.close();
    },
  };
}

/**
 * Sign the machine account in when its stored session is gone.
 * @param {import('playwright').BrowserContext} context the machine account's context
 * @param {Creds} creds the account
 * @param {{ base?: string, pauseMs?: number }} [options] `base` is GitHub's origin
 * @returns {Promise<void>}
 */
export async function ensureGithubSession(context, creds, { base = 'https://github.com', pauseMs = 500 } = {}) {
  const page = await context.newPage();
  await page.goto(`${base}/settings/profile`, { waitUntil: 'load' });
  await settle(page, pauseMs);
  for (let step = 0; step < 4; step++) {
    if (!(await answerAccountPrompts(page, creds, pauseMs))) break;
  }
  await page.close();
}

/**
 * The result of one admin publish.
 * @typedef {object} PublishResult
 * @property {string} alertText the alert the admin showed
 * @property {string} control a body line from before the edit
 * @property {string} marker the inserted marker
 * @property {string} entryPath the entry's public path
 */

/**
 * Open one existing entry, read a pre-edit body line, insert the marker, and publish.
 * @param {import('playwright').BrowserContext} context a context signed in to the install's admin
 * @param {{ origin: string, marker: string, adminPath?: string, pauseMs?: number, alertWaitMs?: number, editorWaitMs?: number }} options
 *  `adminPath` is the entry's admin address (the Waymark template's About page)
 * @returns {Promise<PublishResult>}
 */
export async function publishViaAdmin(context, { origin, marker, adminPath = '/admin/pages/about', pauseMs = 500, alertWaitMs = 60_000, editorWaitMs = 60_000 }) {
  const page = await context.newPage();
  await page.goto(`${origin}${adminPath}`, { waitUntil: 'load' });
  await settle(page, pauseMs);
  const editor = page.locator('.cm-content');
  try {
    await editor.waitFor({ state: 'visible', timeout: editorWaitMs });
  } catch {
    throw new Error(`The editor never appeared: ${where(page.url())} shows ${JSON.stringify((await pageText(page)).slice(0, 200))}.`);
  }
  const lines = await page.locator('.cm-line').allInnerTexts();
  const control = lines.map((line) => line.trim()).find((line) => line.length >= 12);
  if (!control) throw new Error(`The entry at ${adminPath} has no body line to use as a control.`);
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(`\n\n${marker}\n`);
  // Publish is enabled while the editor is dirty, so it needs no Save first; a Save would only
  // flash a message that also says "published".
  await page.waitForFunction((text) => /** @type {HTMLInputElement | null} */ (document.querySelector('input[name="body"]'))?.value.includes(text), marker, { timeout: alertWaitMs });
  const publish = page.locator('.navbar').getByRole('button', { name: 'Publish', exact: true });
  /** @type {string} */
  let alertText;
  try {
    await Promise.all([page.waitForURL(/[?&]published=1/, { timeout: alertWaitMs }), publish.click()]);
    const feedback = page.locator('.cairn-feedback').first();
    await feedback.waitFor({ state: 'visible', timeout: alertWaitMs });
    alertText = (await feedback.innerText()).trim();
  } catch {
    const alert = page.locator('.alert:visible').first();
    const shown = (await alert.innerText({ timeout: 1000 }).catch(() => '')).trim().slice(0, 200);
    if (!shown) throw new Error(`The publish at ${where(page.url())} neither redirected nor showed an alert.`);
    alertText = shown;
  }
  await page.close();
  return { alertText, control, marker, entryPath: adminPath.replace(/^\/admin\/pages\//, '/') };
}

/**
 * The engine's per-address send cooldown (`SEND_COOLDOWN_MS` in `src/lib/auth/crypto.ts`), plus a
 * margin for the mail server's clock.
 */
const SEND_COOLDOWN_MS = 60_000 + 5_000;

/**
 * Ask the install for a sign-in link, as a visitor with no session. A throttled answer means a link
 * went to the address inside the cooldown (setup sends one after its HTTPS wait), so the time
 * returned then is one cooldown before the submit, and a mail search from it finds that link.
 * @param {import('playwright').BrowserContext} context a fresh context
 * @param {{ origin: string, email: string, pauseMs?: number }} options
 * @returns {Promise<number>} the time to search the mailbox from, epoch milliseconds: just before the submit, or one cooldown earlier when throttled
 */
export async function requestSignInLink(context, { origin, email, pauseMs = 500 }) {
  const page = await context.newPage();
  await page.goto(`${origin}/admin/login`, { waitUntil: 'load' });
  await settle(page, pauseMs);
  await page.locator('input[type=email]').fill(email);
  const requestedAt = Date.now();
  await page.getByRole('button', { name: /^send sign-in link$/i }).click();
  await settle(page, pauseMs);
  const sent = page.getByRole('heading', { name: 'Check your email' });
  if (!(await sent.first().waitFor({ state: 'visible', timeout: 15_000 }).then(() => true, () => false))) {
    // Run 2611140447 met this: the stand-in's mail search ended seconds before setup's link arrived,
    // its own request was throttled, and the throw ended a run whose setup had passed.
    const throttled = page.getByRole('status').filter({ hasText: /requested a link recently/i });
    if (await visible(throttled)) {
      await page.close();
      return requestedAt - SEND_COOLDOWN_MS;
    }
    const shown = (await page.locator('.alert').first().innerText({ timeout: 1000 }).catch(() => '')) || (await pageText(page));
    throw new Error(`The sign-in link was not sent: ${where(page.url())} shows ${JSON.stringify(shown.replace(/\s+/g, ' ').trim().slice(0, 200))}.`);
  }
  await page.close();
  return requestedAt;
}

/**
 * Open a sign-in link in a context and confirm it, leaving that context signed in.
 * @param {import('playwright').BrowserContext} context the context to sign in
 * @param {string} url the sign-in URL
 * @param {number} [pauseMs]
 * @returns {Promise<void>}
 */
export async function confirmSignIn(context, url, pauseMs = 500) {
  const page = await context.newPage();
  await page.goto(url, { waitUntil: 'load' });
  await settle(page, pauseMs);
  await page.getByRole('button', { name: /^(sign in|confirm sign-in)$/i }).click();
  await settle(page, pauseMs);
  const atAdmin = () => isSignedInAdminPath(new URL(page.url()).pathname);
  await page.waitForURL(atAdmin, { timeout: 15_000 }).catch(() => {});
  if (!atAdmin()) throw new Error(`The sign-in did not land on /admin: ${where(page.url())} shows ${JSON.stringify((await pageText(page)).slice(0, 200))}.`);
  await page.close();
}

/**
 * Delete a GitHub App through its Advanced settings.
 * @param {import('playwright').BrowserContext} context the machine account's context
 * @param {string} slug the App's slug
 * @param {Creds} creds the account
 * @param {{ base?: string, pauseMs?: number }} [options]
 * @returns {Promise<'deleted' | 'absent'>} `absent` when the settings page is a 404
 */
export async function deleteGithubApp(context, slug, creds, { base = 'https://github.com', pauseMs = 500 } = {}) {
  const page = await context.newPage();
  const advanced = `${base}/settings/apps/${slug}/advanced`;
  /** @type {import('playwright').Response | null} */
  let response;
  try {
    response = await page.goto(advanced, { waitUntil: 'load' });
  } catch {
    // GitHub aborts the first navigation now and then (net::ERR_ABORTED); settle and try once more.
    await sleep(Math.max(pauseMs, 1000));
    await answerAccountPrompts(page, creds, pauseMs);
    response = await page.goto(advanced, { waitUntil: 'load' });
  }
  await settle(page, pauseMs);
  if (response?.status() === 404) {
    await page.close();
    return 'absent';
  }
  if (!(await clickControl(page, /^delete github app\b/i, creds, { pauseMs }))) throw new Error('The App settings page has no Delete GitHub App button.');
  // GitHub keeps the confirm button disabled until the App's name is typed into `verify`.
  const verify = page.locator('input[name="verify"]:visible').first();
  await verify.waitFor({ state: 'visible', timeout: 30_000 }).catch(() => {});
  if (await visible(verify)) await verify.fill(slug);
  if (!(await clickControl(page, /^i understand\b.*\bdelete\b.*github app/i, creds, { pauseMs }))) throw new Error('The delete confirmation did not appear.');
  await page.close();
  return 'deleted';
}

/**
 * List the machine account's GitHub Apps from its settings page, answering a sign-in or sudo prompt
 * on the way. The page staying on `/settings/apps` once the prompts are answered is the proof that
 * sudo passed.
 * @param {import('playwright').BrowserContext} context the machine account's context
 * @param {Creds} creds the account
 * @param {{ base?: string, pauseMs?: number }} [options] `base` is GitHub's origin
 * @returns {Promise<string[]>} each App's slug
 * @throws when the page is not the Apps list after the prompts
 */
export async function listGithubApps(context, creds, { base = 'https://github.com', pauseMs = 500 } = {}) {
  const page = await context.newPage();
  const atList = () => new URL(page.url()).pathname.replace(/\/$/, '') === '/settings/apps';
  try {
    await page.goto(`${base}/settings/apps`, { waitUntil: 'load' });
    await settle(page, pauseMs);
    for (let step = 0; step < 6; step++) {
      if (await answerAccountPrompts(page, creds, pauseMs)) continue;
      if (atList()) break;
      await page.goto(`${base}/settings/apps`, { waitUntil: 'load' });
      await settle(page, pauseMs);
    }
    if (!atList()) throw new Error(`The GitHub Apps page did not open: ${where(page.url())}.`);
    const hrefs = await page.locator('a[href^="/settings/apps/"]').evaluateAll((links) => links.map((link) => link.getAttribute('href') ?? ''));
    const slugs = hrefs.map((href) => /^\/settings\/apps\/([^/?#]+)/.exec(href)?.[1] ?? '').filter((slug) => slug && slug !== 'new');
    return [...new Set(slugs)];
  } finally {
    await page.close().catch(() => {});
  }
}

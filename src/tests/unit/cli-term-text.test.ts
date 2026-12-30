// The exact text of every screen of setup at 80 columns, with no color. The other tests of these screens check what
// they do, so a change of wording or layout fails here and is read here as the owner would see it.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { readKindChoices } from '../../lib/cli/setup/index.js';
import { listFinished } from '../../lib/cli/setup/left.js';
import { deriveNames } from '../../lib/cli/setup/names.js';
import type { RunFile } from '../../lib/cli/setup/run-file.js';
import { showChoose, showFinished, showReview, showSignIn, showSite, type Terminal } from '../../lib/cli/term/index.js';
import { makeWorld, stubPrograms } from './_fake-owner.js';
import { drive, ENTER, fakeTerminal, open, readPlainLines, TRUE_COLOR, type FakeTerminal } from './_fake-terminal.js';

const SITE_NAME = 'Field Notes';
const STUDIO = { id: '1', name: 'Example Studio' };
const DEVICE_LINK = 'https://dash.cloudflare.com/oauth2/device';

/** The screen as text. The spaces that end a line are dropped, since nobody sees them. */
const readScreen = (fake: FakeTerminal): string => joinLines(readPlainLines(fake));

const joinLines = (lines: readonly string[]): string => `${lines.map((line) => line.trimEnd()).join('\n')}\n`;

/** Shows a screen on a terminal of 80 columns and waits for its first drawing. */
async function start(show: (terminal: Terminal) => Promise<unknown>) {
  const fake = fakeTerminal({ env: TRUE_COLOR });
  const run = drive(fake, show(await open(fake)));
  await run.send('');
  return { ...run, read: () => readScreen(fake) };
}

describe('the screens before anything is created', () => {
  it('Welcome', async () => {
    const kinds = await readKindChoices();
    const run = await start((terminal) => showSite(terminal, { kinds }));
    expect(run.read()).toBe(`
  SET UP A NEW SITE
  ─────────────────── ────────────────── ────────────────── ──────────────────

  Setup has four stages:

  1. Site          Name the site and choose its look.
  2. Accounts      Sign in to Cloudflare and choose a domain.
  3. Review        Check every setting.
  4. Build         Approve three GitHub pages. Setup creates the site and runs
                   the first deploy.

  Have these ready:

  • A personal GitHub account.
  • A Cloudflare account with the Workers Paid plan.
  • An active domain on Cloudflare.

  Enter continue   Ctrl+C stop
`);
    await run.stop();
  });

  it('Welcome with records from an earlier version', async () => {
    const kinds = await readKindChoices();
    const oldRecords = { count: 2, folder: '~/.config/cairn/sites', remove: async () => {} };
    const run = await start((terminal) => showSite(terminal, { kinds, oldRecords }));
    expect(run.read()).toBe(`
  SET UP A NEW SITE
  ─────────────────── ────────────────── ────────────────── ──────────────────

  Setup has four stages:

  1. Site          Name the site and choose its look.
  2. Accounts      Sign in to Cloudflare and choose a domain.
  3. Review        Check every setting.
  4. Build         Approve three GitHub pages. Setup creates the site and runs
                   the first deploy.

  Have these ready:

  • A personal GitHub account.
  • A Cloudflare account with the Workers Paid plan.
  • An active domain on Cloudflare.

▌ Setup found 2 records from an earlier version of cairn in
▌ ~/.config/cairn/sites. They hold secrets. Setup deletes them when you
▌ continue.

  Enter continue   Ctrl+C stop
`);
    await run.stop();
  });

  /** Asks where the site will live. The domain itself is in use. */
  const startChoose = (accounts = [STUDIO]) =>
    start((terminal) =>
      showChoose(terminal, {
        accounts,
        listDomains: async () => ['example.com', 'example.net'],
        checkAddress: async ({ address, domain }) => (address === domain ? 'in-use' : 'free'),
      }),
    );

  it('account', async () => {
    const run = await startChoose([STUDIO, { id: '2', name: 'Sam Lee' }]);
    expect(run.read()).toBe(`
  CHOOSE A CLOUDFLARE ACCOUNT                                2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━──────────── ────────────────── ──────────────────

  Account

  Choose the account that holds your domain.

  > Example Studio
    Sam Lee

  Next: domain, address

  ↑↓ choose   Enter continue   Ctrl+C stop
`);
    await run.stop();
  });

  it('domain', async () => {
    const run = await startChoose();
    expect(run.read()).toBe(`
  CHOOSE A DOMAIN                                            2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━────── ────────────────── ──────────────────

  Account          Example Studio

  Domain

  These domains are active in Example Studio.

  > example.com
    example.net

  Next: address

  ↑↓ choose   Enter continue   Ctrl+C stop
`);
    await run.stop();
  });

  it('address, and an address in use', async () => {
    const run = await startChoose();
    await run.send(ENTER);
    expect(run.read()).toBe(`
  CHOOSE A DOMAIN                                            2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ────────────────── ──────────────────

  Account          Example Studio
  Domain           example.com

  Address

  Enter the domain itself or a name under it, such as www.example.com.

  > example.com

  Enter continue   Esc back   Ctrl+C stop
`);
    await run.send(ENTER, '');
    expect(run.read()).toBe(`
  CHOOSE A DOMAIN                                            2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ────────────────── ──────────────────

  Account          Example Studio
  Domain           example.com

  Address

  Enter the domain itself or a name under it, such as www.example.com.

  > example.com

▌ ■ example.com already has a DNS record. Setup won't replace it. Choose
▌   another address, or delete the record in Cloudflare.

  Enter continue   Esc back   Ctrl+C stop
`);
    await run.stop();
  });

  it('Review', async () => {
    const kinds = await readKindChoices();
    const answers = { name: SITE_NAME, kind: 'blog', theme: 'waymark', themeOptions: {}, aiPosture: 'decline' } as const;
    const accounts = { ...deriveNames(SITE_NAME), domain: 'example.com', address: 'www.example.com', email: 'sam@example.com', folder: '~/field-notes' };
    const run = await start((terminal) => showReview(terminal, { kinds, answers, accounts }));
    expect(run.read()).toBe(`
  REVIEW THE SETTINGS                                          3 of 4 · Review
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ──────────────────

  > Site name      Field Notes
    Kind of site   Blog
    Theme          Waymark
    AI crawlers    Block AI training

    Domain         example.com
    Address        www.example.com
    Sign-in email  sam@example.com
    Repository     field-notes
    Worker         field-notes
    Database       field-notes-auth
    Bucket         field-notes-media
    GitHub App     cairn-field-notes
    Folder         ~/field-notes
    Deploy token   All Workers and databases in this account

    Create the site  Nothing is created before this.

  ↑↓ choose   Enter change   Ctrl+C stop
`);
    await run.stop();
  });
});

describe('the sign-in', () => {
  beforeAll(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance', 'Date'] });
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  /** Shows the sign-in with a code that ends as told, and a check that finds no permission to create tokens. */
  const startSignIn = (outcome: Promise<'expired' | 'signed-in'>, check: () => Promise<undefined>) =>
    start((terminal) =>
      showSignIn(terminal, {
        start: async () => ({ link: DEVICE_LINK, code: 'WDJB-MJHT', deadline: new Date(Date.now() + 600_000), outcome }),
        check,
      }),
    );

  it('sign-in', async () => {
    const run = await startSignIn(new Promise(() => {}), async () => undefined);
    expect(run.read()).toBe(`
  SIGN IN TO CLOUDFLARE                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━──────────── ────────────────── ──────────────────

  Open this link in your browser and enter the code.

  https://dash.cloudflare.com/oauth2/device

  Code             WDJB-MJHT

  The code expires in 10:00.

▌ Before you approve on Cloudflare's page, turn on Account API Token
▌ Provisioning. It's off by default. Setup needs it to create the deploy
▌ token.

  Enter new code   Ctrl+C stop
`);
    await run.stop();
  });

  it('sign-in with an expired code', async () => {
    const run = await startSignIn(Promise.resolve('expired'), async () => undefined);
    expect(run.read()).toBe(`
  SIGN IN TO CLOUDFLARE                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━──────────── ────────────────── ──────────────────

▌ The code expired. Press Enter for a new one.

  Enter new code   Ctrl+C stop
`);
    await run.stop();
  });

  it('sign-in while the permissions are checked', async () => {
    const run = await startSignIn(Promise.resolve('signed-in'), () => new Promise(() => {}));
    expect(run.read()).toBe(`
  SIGN IN TO CLOUDFLARE                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━──────────── ────────────────── ──────────────────

  ⣾ Checking permissions.

  Ctrl+C stop
`);
    await run.stop();
  });

  it('sign-in without permission to create tokens', async () => {
    const run = await startSignIn(Promise.resolve('signed-in'), async () => undefined);
    expect(run.read()).toBe(`
  SIGN IN TO CLOUDFLARE                                      2 of 4 · Accounts
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━──────────── ────────────────── ──────────────────

▌ This sign-in can't create API tokens. Press Enter to sign in again. Before
▌ you approve, turn on Account API Token Provisioning.

  Enter new code   Ctrl+C stop
`);
    await run.stop();
  });
});

/** Every drawing of a terminal so far, as text, without what differs from run to run. */
const listDrawings = ({ writes }: FakeTerminal): string[] =>
  writes
    .filter((text) => text.includes('\x1b[J'))
    .map((text) => joinLines(stripVTControlCharacters(text.split('\x1b[J')[1]).trimEnd().split('\r\n')))
    .map((text) =>
      text
        .replace(/\d:\d\d$/m, 'm:ss')
        .replace(/127\.0\.0\.1:\d+\/\?key=[\w-]+/, '127.0.0.1:{port}/?key={key}')
        .replace(/token=[\w-]+/, 'token={token}'),
    );

/** Finds the last drawing that holds some words. */
function findDrawing(fake: FakeTerminal, words: string): string {
  const found = listDrawings(fake).findLast((text) => text.includes(words));
  if (found === undefined) throw new Error(`no drawing holds "${words}"`);
  return found;
}

/** One run of setup against the stand-ins, stopped at the install row, and the run that finishes it. */
describe('the screens of a run', () => {
  let bin: string;
  let close: () => Promise<void>;
  let first: FakeTerminal;
  let second: FakeTerminal;

  beforeAll(async () => {
    bin = mkdtempSync(join(tmpdir(), 'cairn-text-bin-'));
    stubPrograms(bin);
    const world = await makeWorld();
    close = world.close;
    const finish = world.approve({ install: false });
    const stopped = world.start();
    first = stopped.fake;
    await stopped.answer();
    await stopped.accept();
    await stopped.see('Waiting for you to install');
    stopped.stop();
    expect(await stopped.code).toBe(130);
    await finish();

    const finishSecond = world.approve();
    const finished = world.start();
    second = finished.fake;
    await finished.resume();
    expect(await finished.code).toBe(0);
    await finishSecond();
  }, 120_000);

  afterAll(async () => {
    await close();
    vi.unstubAllEnvs();
    rmSync(bin, { recursive: true, force: true });
  });

  it('Progress while the owner creates the app', () => {
    expect(findDrawing(first, 'Waiting for you in the browser')).toBe(`
  SETTING UP YOUR SITE                                   4 of 4 · Build · m:ss
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━────────────────

  ● Create the database, storage bucket, and email
  ◐ Create the repository and the GitHub App

▌ Waiting for you in the browser. If no page opened, go to
▌
▌ http://127.0.0.1:{port}/?key={key}

  ○ Install the app on the repository
  ○ Write the site files
  ○ Build the site
  ○ Set up the database tables
  ○ Deploy the site
  ○ Connect your address
  ○ Store the deploy token in GitHub
  ○ Push the site to GitHub
  ○ Create your sign-in
  ○ Finish

  Ctrl+C stop
`);
  });

  it('Progress', () => {
    expect(findDrawing(first, 'Waiting for you to install')).toBe(`
  SETTING UP YOUR SITE                                   4 of 4 · Build · m:ss
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━───────────────

  ● Create the database, storage bucket, and email
  ● Create the repository and the GitHub App
  ◐ Install the app on the repository

▌ Waiting for you to install the app on tidewater only.
▌
▌ http://127.0.0.1:{port}/?key={key}

  ○ Write the site files
  ○ Build the site
  ○ Set up the database tables
  ○ Deploy the site
  ○ Connect your address
  ○ Store the deploy token in GitHub
  ○ Push the site to GitHub
  ○ Create your sign-in
  ○ Finish

  Ctrl+C stop
`);
  });

  it('stopped', () => {
    expect(findDrawing(first, 'SETUP STOPPED')).toBe(`
  SETUP STOPPED                                          4 of 4 · Build · m:ss
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━───────────────

  Site name        Tidewater

  ● Create the database, storage bucket, and email
  ● Create the repository and the GitHub App
  ○ Install the app on the repository
    This step may not have finished.
  ○ Write the site files
  ○ Build the site
  ○ Set up the database tables
  ○ Deploy the site
  ○ Connect your address
  ○ Store the deploy token in GitHub
  ○ Push the site to GitHub
  ○ Create your sign-in
  ○ Finish

  What to Do

  Run npx cairn new in this folder to continue.

  What Setup Left in Place

  • Database tidewater-auth. It stores the list of people who can sign in. To
    remove it, open D1 SQL database in Cloudflare.
  • Storage bucket tidewater-media. It stores the site's media files. To
    remove it, open R2 object storage in Cloudflare, empty the bucket, then
    delete it.
  • Email sending for tidewater.example.com. It sends the site's sign-in
    links. To remove it, open tidewater.example.com under Email Sending in
    Cloudflare. In its settings, select Remove Domain. Then delete its _dmarc
    record from the domain's DNS records.
  • GitHub App cairn-tidewater. To remove it, go to
    github.com/settings/apps/cairn-tidewater.
  • The app's key is in .cairn/app-key.json. Setup needs it to continue. To
    abandon this site, delete the file and the app.
  • This computer is still signed in to Cloudflare. To sign out, run
    npx cf auth delete cairn-setup.
`);
  });

  it('resumed', () => {
    expect(findDrawing(second, 'Press Enter to continue')).toBe(`
  CONTINUE SETTING UP                                           4 of 4 · Build
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━───────────────

  Site name        Tidewater

  Setup stopped after 2 of 12 steps.
  Press Enter to continue from Install the app on the repository.

  Enter continue   Ctrl+C stop
`);
  });

  it('finished', () => {
    expect(findDrawing(second, 'YOUR SITE IS LIVE')).toBe(`
  YOUR SITE IS LIVE                                      4 of 4 · Build · m:ss
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━

  Site name        Tidewater
  Address          https://tidewater.example.com
  Sign in          The link works once, for 10 minutes. Setup opened it in
                   your browser.

  https://tidewater.example.com/admin/auth/confirm?token={token}

  What Setup Left in Place

  • Deploy token cairn-deploy-tidewater. It's stored in GitHub as the secret
    CLOUDFLARE_API_TOKEN. It can change every Worker and database in this
    Cloudflare account. To revoke it, delete it under API tokens in the
    Cloudflare account.
  • GitHub App cairn-tidewater, installed on marlow/tidewater. The site uses
    it to save your edits. To remove it, go to
    github.com/settings/apps/cairn-tidewater.
  • Setup deleted the app's key file and signed out of Cloudflare. The site
    keeps its own copy of the key.
`);
  });
});

it('finished, with everything that can need the owner', async () => {
  const run: RunFile = {
    attention: ['workflow-failed', 'workflow-slow', 'mail-refused', 'sign-out-failed', 'key-file-kept'],
    leftBehind: [{ kind: 'GitHub App', name: 'cairn-field-notes', link: 'https://github.com/settings/apps/cairn-field-notes' }],
  };
  const signInLink = 'https://www.example.com/admin/auth/confirm?token=sample';
  const listed = listFinished(run, { signInLink, workflowLink: 'https://github.com/example/field-notes/actions/runs/81', hasSignIn: true });
  const fake = fakeTerminal({ env: TRUE_COLOR });
  await showFinished(await open(fake), { siteName: SITE_NAME, address: 'https://www.example.com', signInLink, ...listed });
  expect(readScreen(fake)).toBe(`
  YOUR SITE IS LIVE                                             4 of 4 · Build
  ━━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━ ━━━━━━━━━━━━━━━━━━

  Site name        Field Notes
  Address          https://www.example.com
  Sign in          The link works once, for 10 minutes. Setup opened it in
                   your browser.

  https://www.example.com/admin/auth/confirm?token=sample

  Needs Attention

▌ GitHub's first deploy failed. The site is live from this computer's deploy.
▌ See
▌ https://github.com/example/field-notes/actions/runs/81
▌
▌ GitHub's first deploy is still running. See
▌ https://github.com/example/field-notes/actions/runs/81
▌
▌ Cloudflare didn't accept the first mail. Sign in with the link above.
▌
▌ Setup couldn't sign out of Cloudflare. Run npx cf auth delete cairn-setup.
▌
▌ Setup couldn't delete .cairn/app-key.json. Delete the file yourself.
▌
▌ GitHub App cairn-field-notes is no longer used. Remove it at
▌ https://github.com/settings/apps/cairn-field-notes
`);
});

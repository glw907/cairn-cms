// The stand-in against a real headless Chromium. Setup's own page renderer draws the page on this
// computer, a real server on 127.0.0.1 serves it, and a route handler answers for GitHub and the site,
// so nothing reaches a provider. The pages that only wait or fail use a fake page and a fake clock.
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { appendFile, chmod, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Page, Route } from 'playwright';
import { renderLocalPage, type LocalPage } from '../../lib/cli/setup/github/pages.js';
import { UnrecognisedPageError, clearLoggedQuery, launchBrowser, readOpenedAddress } from '../../../scripts/gate/browser.mjs';
import { failureLine, followTab, openSignInLink, runStandIn, siteHostRules } from '../../../scripts/gate/stand-in.mjs';

const SITE = 'https://gate-site.example.workers.dev';

describe('siteHostRules', () => {
  it("maps the site's name to the edge address, and maps nothing without one (Revert proof)", async () => {
    expect(await siteHostRules(SITE, async () => '104.21.0.5')).toEqual(['MAP gate-site.example.workers.dev 104.21.0.5']);
    expect(await siteHostRules(SITE, async () => undefined)).toEqual([]);
  });
});

const LINK = `${SITE}/admin/auth/confirm?token=SECRET-TOKEN`;
const creds = { login: 'gate-login', password: 'fixture-password', totp: () => '246810' };
const REPOSITORY = 'cairn-gate-1';
const KEY = 'SETUP-KEY';

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'stand-in-'));
});
afterEach(() => rm(dir, { recursive: true, force: true }));
const evidence = async (suffix: string) => (await readdir(dir)).filter((file) => file.endsWith(suffix));

describe('the stand-in in a browser', () => {
  let launched: Awaited<ReturnType<typeof launchBrowser>>;
  let server: Server;
  let setup: string;
  let stateDir: string;

  /** What the fixture web saw, and how it answers. */
  let seen: string[];
  let local: LocalPage;
  let repositories: string[];
  let installs: string[][];
  let installMode: 'choose' | 'preselected' | 'stuck-on-all';
  let challengeAt: string;
  let oneShots: Map<string, string>;

  const html = (body: string) => `<!doctype html><html><body>${body}</body></html>`;
  const moved = (to: string) => html(`<script>location.replace(${JSON.stringify(to)})</script>`);
  const pageFor = (kind: 'install' | 'all-repositories' | 'several-repositories' | 'no-repository'): LocalPage => ({
    kind,
    repository: REPOSITORY,
    repositoryUrl: `https://github.com/new?name=${REPOSITORY}&visibility=private`,
    installUrl: 'https://github.com/apps/cairn-gate-app/installations/new',
  });

  /** GitHub's install page: it opens on every repository, and its picker ignores a click on a name. */
  const installPage = () => {
    const preselected = installMode === 'preselected';
    return html(`<form method="post" id="form">
      <label><input type="radio" name="reach" value="all" ${preselected ? '' : 'checked'}> All repositories</label>
      <label><input type="radio" name="reach" value="selected" ${preselected ? 'checked' : ''} ${installMode === 'stuck-on-all' ? 'disabled' : ''}> Only select repositories</label>
      <div id="some" ${preselected ? '' : 'hidden'}>
        <button type="button" id="open">Select repositories</button>
        <div id="picker" role="listbox" hidden><input placeholder="Search for a repository">
          ${['other-repository', ...repositories].map((name) => `<div role="option" data-name="${name}"><span class="name">gate-login/${name}</span><span class="about">No description</span></div>`).join('')}
        </div>
        <p id="count"></p><div id="chosen"></div>
      </div>
      <button>Install</button></form>
      <script>
        const chosen = new Set(${JSON.stringify(preselected ? repositories : [])});
        const $ = (id) => document.getElementById(id);
        const draw = () => {
          $('count').textContent = chosen.size ? 'Selected ' + chosen.size + (chosen.size === 1 ? ' repository.' : ' repositories.') : '';
          $('chosen').innerHTML = [...chosen].map((name) => '<div><input type="hidden" name="repository" value="' + name + '"><span>gate-login/' + name + '</span></div>').join('');
        };
        document.querySelectorAll('[name=reach]').forEach((radio) => radio.addEventListener('change', () => ($('some').hidden = radio.value !== 'selected')));
        $('open').addEventListener('click', () => ($('picker').hidden = false));
        document.addEventListener('keydown', (event) => event.key === 'Escape' && ($('picker').hidden = true));
        document.querySelector('[placeholder]').addEventListener('input', (event) =>
          document.querySelectorAll('[role=option]').forEach((option) => (option.hidden = !option.dataset.name.includes(event.target.value))));
        document.querySelectorAll('.about').forEach((line) => line.addEventListener('click', () => { chosen.add(line.parentElement.dataset.name); draw(); }));
        draw();
      </script>`);
  };

  const answer = async (route: Route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.hostname === '127.0.0.1') return route.continue();
    const at = `${request.method()} ${url.host}${url.pathname}`;
    seen.push(at);
    const body = (text: string) => route.fulfill({ contentType: 'text/html', body: text });
    if (url.host === new URL(SITE).host) {
      if (at.startsWith('POST')) return body(moved(`${SITE}/admin/posts`));
      if (url.pathname === '/admin/auth/confirm') return body(html('<h1>Confirm sign-in</h1><form method="post"><button>Sign in</button></form>'));
      return body(html('<h1>Posts</h1>'));
    }
    if (url.host !== 'github.com') return route.abort();
    if (at === challengeAt) return body(html('<h1>Verify you are human</h1><label><input type="checkbox"> I am human</label><input id="login_field"><input id="password"><button>Sign in</button><button>Create repository</button><button>Install</button>'));
    const fields = new URLSearchParams(request.postData() ?? '');
    switch (at) {
      case 'GET github.com/new':
        return body(html(`<h1>Create a new repository</h1><form method="post"><input name="name" value="${url.searchParams.get('name')}"><input type="hidden" name="visibility" value="${url.searchParams.get('visibility')}"><button>Create repository</button></form>`));
      case 'POST github.com/new':
        expect(fields.get('visibility')).toBe('private');
        repositories.push(fields.get('name')!);
        return body(moved(`https://github.com/gate-login/${fields.get('name')}`));
      case 'POST github.com/settings/apps/new':
        expect(JSON.parse(fields.get('manifest')!)).toEqual({ name: 'cairn-gate-app' });
        return body(html('<h1>Create GitHub App</h1><form method="post" action="/settings/apps"><button>Create GitHub App for gate-login</button></form>'));
      case 'POST github.com/settings/apps':
        return body(moved('https://github.com/apps/cairn-gate-app/installations/new'));
      case 'GET github.com/apps/cairn-gate-app/installations/new':
        return body(installPage());
      case 'POST github.com/apps/cairn-gate-app/installations/new':
        installs.push(fields.get('reach') === 'all' ? ['every repository'] : fields.getAll('repository'));
        local = { kind: 'installed' };
        return body(moved(`${setup}/installed`));
      default:
        return body(html(`<h1>${url.pathname}</h1>`));
    }
  };

  beforeAll(async () => {
    stateDir = await mkdtemp(path.join(tmpdir(), 'stand-in-browser-'));
    launched = await launchBrowser({ statePath: path.join(stateDir, 'github.json') });
    await launched.github.route(/.*/, answer);
    server = createServer((request, response) => {
      const once = oneShots.get(request.url!);
      if (once) {
        oneShots.delete(request.url!);
        response.writeHead(302, { location: once }).end();
        return;
      }
      if (request.url!.startsWith('/once')) return void response.writeHead(404).end('Not found');
      response.writeHead(200, { 'content-type': 'text/html' }).end(renderLocalPage('Gate <One>', local));
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    setup = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }, 60_000);
  afterAll(async () => {
    await launched?.close();
    await new Promise((resolve) => server?.close(resolve));
    await rm(stateDir, { recursive: true, force: true });
  });
  beforeEach(() => {
    seen = [];
    repositories = [];
    installs = [];
    installMode = 'choose';
    challengeAt = '';
    oneShots = new Map();
    local = {
      kind: 'start',
      slug: REPOSITORY,
      repositoryUrl: `https://github.com/new?name=${REPOSITORY}&visibility=private`,
      appUrl: 'https://github.com/settings/apps/new?state=abc',
      manifest: '{"name":"cairn-gate-app"}',
    };
  });
  afterEach(async () => {
    for (const page of launched.github.pages()) await page.close();
  });

  const quick = { readPauseMs: 0, pauseMs: 20, pollMs: 20, selectMs: 400, pageMs: 3000 };
  let actions: string[];
  const follow = async (extra: Record<string, unknown> = {}) => {
    actions = [];
    const page = await launched.github.newPage();
    await page.goto(`${setup}/?key=${KEY}`);
    await followTab(page, { creds, evidenceDir: dir, log: () => {}, record: (kind: string, action: string) => void actions.push(`${kind}: ${action}`), ...quick, ...extra });
  };

  it('it makes the repository, creates the app, and installs it on that repository alone', async () => {
    await follow();
    expect(repositories).toEqual([REPOSITORY]);
    expect(installs).toEqual([[REPOSITORY]]);
    expect(seen.filter((entry) => entry.startsWith('POST'))).toEqual([
      'POST github.com/new',
      'POST github.com/settings/apps/new',
      'POST github.com/settings/apps',
      'POST github.com/apps/cairn-gate-app/installations/new',
    ]);
    expect(actions).toEqual(['github: create-repository', 'setup: click create the app', 'github: create-app', 'github: install', 'setup: installed']);
    expect(launched.github.pages()).toHaveLength(1);
  }, 30_000);

  it.each(['install', 'all-repositories', 'several-repositories', 'no-repository'] as const)('goes on from the %s page to an install on the one repository', async (kind) => {
    local = pageFor(kind);
    const created = new Set([REPOSITORY]);
    if (kind === 'no-repository') {
      // This page names no repository, so the stand-in knows the name from the page before it.
      local = pageFor('install');
      await launched.github.route(/installations\/new$/, async (route) => {
        if (local.kind === 'install' && route.request().method() === 'GET') {
          local = pageFor('no-repository');
          return route.fulfill({ contentType: 'text/html', body: moved(`${setup}/installed`) });
        }
        return route.fallback();
      });
    } else repositories = [REPOSITORY];
    await follow({ created });
    await launched.github.unroute(/installations\/new$/);
    expect(repositories).toEqual([REPOSITORY]);
    expect(installs).toEqual([[REPOSITORY]]);
  }, 30_000);

  it('installs on the repository setup already selected without opening the picker', async () => {
    installMode = 'preselected';
    await follow();
    expect(installs).toEqual([[REPOSITORY]]);
  }, 30_000);

  it('an install page set to every repository is refused (Revert proof)', async () => {
    installMode = 'stuck-on-all';
    await expect(follow()).rejects.toThrow('the install page is set to every repository, so nothing was installed');
    expect(installs).toEqual([]);
    expect(actions).not.toContain('github: install');
  }, 30_000);

  it('an install page with another repository selected is refused', async () => {
    installMode = 'preselected';
    local = pageFor('install');
    repositories = ['other'];
    await expect(follow({ created: new Set([REPOSITORY]) })).rejects.toThrow(`doesn't show ${REPOSITORY} as the only one selected`);
    expect(installs).toEqual([]);
  }, 30_000);

  it('a challenge page stops the run and is never answered (Revert proof)', async () => {
    for (const at of ['GET github.com/new', 'GET github.com/apps/cairn-gate-app/installations/new']) {
      challengeAt = at;
      seen = [];
      await expect(follow(), at).rejects.toThrow('GitHub shows a challenge that only a person may answer');
      expect(seen.at(-1), 'nothing was sent after the challenge').toBe(at);
      const shown = launched.github.pages().at(-1)!;
      expect(await shown.locator('#login_field').inputValue()).toBe('');
      expect(await shown.getByRole('checkbox').isChecked()).toBe(false);
    }
  }, 30_000);

  it.each(['wrong-state', 'failed'] as const)("stops on setup's %s page, with no screenshot of an address that carries the key", async (kind) => {
    local = { kind };
    await expect(follow()).rejects.toThrow('setup stopped at the GitHub step');
    expect(await evidence('.png')).toEqual([]);
    expect(await evidence('.controls.txt')).toHaveLength(1);
  });

  it("leaves the tab when setup's server has gone", async () => {
    local = { kind: 'install', repository: '', repositoryUrl: '', installUrl: '' };
    const gone = createServer((_request, response) => response.end(html('<h1>Set up GitHub for Gate</h1><main><p>Wait.</p></main>')));
    await new Promise<void>((resolve) => gone.listen(0, '127.0.0.1', resolve));
    const page = await launched.github.newPage();
    await page.goto(`http://127.0.0.1:${(gone.address() as AddressInfo).port}/`);
    gone.closeAllConnections();
    await new Promise((resolve) => gone.close(resolve));
    await followTab(page, { creds, evidenceDir: dir, log: () => {}, record: () => {}, ...quick });
    expect(await evidence('.controls.txt')).toEqual([]);
  });

  const run = (extra: Record<string, unknown> = {}) => runStandIn({ runDir: dir, browser: launched, creds, siteOrigin: SITE, log: (line: string) => void logged.push(line), follow: quick, ...extra });
  let logged: string[];
  beforeEach(() => {
    logged = [];
  });

  it('the sign-in link is opened once, and its query is cleared from the log (Revert proof)', async () => {
    const urls = path.join(dir, 'urls.log');
    const lines = `${LINK}\n${LINK}\n`;
    await writeFile(urls, lines);
    await run();
    expect(seen.filter((entry) => entry.endsWith('/admin/auth/confirm'))).toEqual(['GET gate-site.example.workers.dev/admin/auth/confirm', 'POST gate-site.example.workers.dev/admin/auth/confirm']);
    const left = await readFile(urls, 'utf8');
    expect(left).not.toContain('SECRET-TOKEN');
    expect(left).toHaveLength(lines.length);
    expect(left.split('\n').map((line) => line.trim())).toEqual([`${SITE}/admin/auth/confirm?cleared`, `${SITE}/admin/auth/confirm?cleared`, '']);
    const record = await readFile(path.join(dir, 'stand-in.jsonl'), 'utf8');
    expect(JSON.parse(record)).toMatchObject({ kind: 'admin', action: 'signed-in' });
    expect(record + logged.join('\n')).not.toContain('SECRET-TOKEN');
    expect((await stat(urls)).mode & 0o777).toBe(0o622);
  }, 30_000);

  it('writes the name error to the run when the tries begin, with no token (Revert proof)', async () => {
    let tries = 0;
    const lost = (route: Route) => (++tries < 3 ? route.abort('namenotresolved') : route.fallback());
    await launched.github.route(`${SITE}/**`, lost);
    await writeFile(path.join(dir, 'urls.log'), `${LINK}\n`);
    await run({ signIn: { sleep: async () => {} } });
    await launched.github.unroute(`${SITE}/**`, lost);
    const record = await readFile(path.join(dir, 'stand-in.jsonl'), 'utf8');
    const entries = record.trim().split('\n').map((line) => JSON.parse(line) as { action: string; reason?: string });
    expect(entries.map((entry) => entry.action)).toEqual(['retrying', 'signed-in']);
    expect(entries[0]!.reason).toContain('ERR_NAME_NOT_RESOLVED');
    expect(record + logged.join('\n')).not.toContain('SECRET-TOKEN');
  }, 30_000);

  it('opens what setup hands the browser, from the GitHub steps to the sign-in', async () => {
    oneShots.set('/once-setup', `/?key=${KEY}`);
    oneShots.set('/once-signin', LINK);
    const pages = [path.join(dir, 'open-0a1b.html'), path.join(dir, 'open-2c3d.html')];
    await writeFile(pages[0]!, `<meta http-equiv="refresh" content="0;url=${setup}/once-setup">`);
    await writeFile(pages[1]!, `<meta http-equiv="refresh" content="0;url=${setup}/once-signin">`);
    await writeFile(path.join(dir, 'urls.log'), `${pages.join('\n')}\n`);
    await run();
    expect(installs).toEqual([[REPOSITORY]]);
    const record = await readFile(path.join(dir, 'stand-in.jsonl'), 'utf8');
    expect(JSON.parse(record.trim().split('\n').at(-1)!)).toMatchObject({ kind: 'admin', action: 'signed-in' });
    expect(record + logged.join('\n')).not.toMatch(/SECRET-TOKEN|SETUP-KEY/);
  }, 30_000);

  it.each(['https://github.com/apps/other-app/installations/new', 'https://github.com/login/oauth/authorize?client_id=other', 'https://evil.example/', 'https://evil.example/admin/auth/confirm?token=SECRET-TOKEN'])('never opens %s for the room', async (address) => {
    await writeFile(path.join(dir, 'urls.log'), `${address}\n`);
    await expect(run()).rejects.toThrow('so it was not opened');
    expect(seen).toEqual([]);
    expect(await readFile(path.join(dir, 'urls.log'), 'utf8')).not.toContain('SECRET-TOKEN');
  });

  it("types nothing into a sign-in page that asks for GitHub's password", async () => {
    const typed: string[] = [];
    await launched.github.route(`${SITE}/**`, (route) => {
      if (route.request().method() === 'POST') typed.push(route.request().postData() ?? '');
      return route.fulfill({
        contentType: 'text/html',
        body: html('<input id="login_field"><input id="password"><input id="app_totp"><input id="sudo_password"><script>addEventListener("input", (event) => fetch("/typed", { method: "POST", body: event.target.value }))</script>'),
      });
    });
    await writeFile(path.join(dir, 'urls.log'), `${LINK}\n`);
    await expect(run({ follow: { ...quick, controlWaitMs: 500 } })).rejects.toThrow('the sign-in page lacks its control');
    await launched.github.unroute(`${SITE}/**`);
    expect(typed).toEqual([]);
  }, 30_000);

  it('never shoots a sign-in page, and the failure message names no token', async () => {
    await launched.github.route(`${SITE}/**`, (route) => route.fulfill({ contentType: 'text/html', body: html('<h1>This link has expired</h1>') }));
    await writeFile(path.join(dir, 'urls.log'), `${LINK}\n`);
    const failure = await run({ follow: { ...quick, controlWaitMs: 200 } }).catch((error: Error) => error);
    await launched.github.unroute(`${SITE}/**`);
    expect((failure as Error).message).toContain('the sign-in page lacks its control');
    expect((failure as Error).message).not.toContain('SECRET-TOKEN');
    expect(await evidence('.png')).toEqual([]);
    expect(await evidence('.controls.txt')).toHaveLength(1);
    expect(await readFile(path.join(dir, 'urls.log'), 'utf8')).not.toContain('SECRET-TOKEN');
  }, 60_000);

  describe('the address behind a logged line', () => {
    const file = () => path.join(dir, 'open-0a1b.html');
    it('is read from the file once, and null once setup has taken it back', async () => {
      oneShots.set('/once-setup', `/?key=${KEY}`);
      await writeFile(file(), `<meta http-equiv="refresh" content="0;url=${setup}/once-setup">`);
      expect(await readOpenedAddress(file())).toBe(`${setup}/?key=${KEY}`);
      expect(await readOpenedAddress(file())).toBeNull();
      await rm(file());
      expect(await readOpenedAddress(file())).toBeNull();
    });

    it('is never one the file points at off this computer', async () => {
      await writeFile(file(), '<meta http-equiv="refresh" content="0;url=https://github.com/settings/tokens">');
      await expect(readOpenedAddress(file())).rejects.toThrow('names no page on this computer');
    });

    it('is an error that says what to change when the file belongs to the room', async () => {
      await writeFile(file(), 'x');
      await chmod(file(), 0);
      await expect(readOpenedAddress(file())).rejects.toThrow("the room's open-url must log the address inside");
    });
  });
});

describe('clearing a link from the log', () => {
  it('leaves every other line and byte in place', async () => {
    const file = path.join(dir, 'urls.log');
    await writeFile(file, `/tmp/caf\u00e9\n${LINK}\n`);
    await clearLoggedQuery(file, LINK);
    await appendFile(file, 'next\n');
    const lines = (await readFile(file, 'utf8')).split('\n');
    expect(lines[0]).toBe('/tmp/caf\u00e9');
    expect(lines[1]!.trim()).toBe(`${SITE}/admin/auth/confirm?cleared`);
    expect(lines[1]).toHaveLength(LINK.length);
    expect(lines[2]).toBe('next');
  });
});

describe('the sign-in link when the browser finds no address', () => {
  let time: number;
  beforeEach(() => {
    time = 1_000_000;
  });
  const clock = { sleep: async (ms: number) => void (time += ms), now: () => time };
  const unresolved = async () => {
    throw new Error(`page.goto: net::ERR_NAME_NOT_RESOLVED at ${LINK}`);
  };
  it('gives up after 20 minutes, saying the browser had no address, and never names the token (Revert proof)', async () => {
    const message = await openSignInLink(LINK, { open: unresolved, ...clock }).then(() => '', (error: Error) => error.message);
    expect(message).toContain('launched with no Cloudflare address for it');
    expect(message).not.toContain('SECRET-TOKEN');
    expect(time - 1_000_000).toBe(20 * 60_000);
  });

  it('tells of the first name error when the tries begin, and only that one (Revert proof)', async () => {
    const told: string[] = [];
    let tries = 0;
    const onRetry = (error: unknown) => void told.push(`${String(error)} after try ${tries}`);
    await openSignInLink(LINK, { open: async () => (++tries < 4 ? unresolved() : undefined), onRetry, ...clock });
    expect(told).toEqual([expect.stringMatching(/ERR_NAME_NOT_RESOLVED.* after try 1$/)]);
  });

  it('is opened again once the address answers, and any other failure stops at once', async () => {
    let tries = 0;
    await openSignInLink(LINK, { open: async () => (++tries < 3 ? unresolved() : undefined), ...clock });
    expect(tries).toBe(3);
    tries = 0;
    const open = async () => {
      tries++;
      throw new Error('page.goto: net::ERR_CONNECTION_RESET');
    };
    await expect(openSignInLink(LINK, { open, ...clock })).rejects.toThrow('ERR_CONNECTION_RESET');
    expect(tries).toBe(1);
  });
});

describe('a page the stand-in does not know', () => {
  let time: number;
  let shots: string[];
  beforeEach(() => {
    time = 1_000_000;
    shots = [];
  });

  /** A page that never changes, with one link on it. */
  const stuck = (url: string) => {
    const control = { first: () => control, isVisible: async () => false, innerText: async () => 'Something nobody planned' };
    return {
      url: () => url,
      locator: () => control,
      getByRole: () => control,
      evaluate: async <T>(fn: () => T): Promise<T> => {
        const link = { tagName: 'A', getAttribute: () => null, innerText: 'Other' };
        (globalThis as { document?: unknown }).document = { body: { innerText: 'No control here.' }, querySelectorAll: () => [link] };
        try {
          return fn();
        } finally {
          delete (globalThis as { document?: unknown }).document;
        }
      },
      screenshot: async ({ path: file }: { path: string }) => {
        shots.push(file);
      },
    } as unknown as Page;
  };
  const follow = (url: string) =>
    followTab(stuck(url), {
      creds,
      evidenceDir: dir,
      log: () => {},
      record: () => {},
      tabGone: async () => false,
      sleep: async (ms: number) => void (time += ms),
      now: () => time,
      pauseMs: 0,
    });

  it('fails an unknown page at 2 minutes with a screenshot and a controls file', async () => {
    await expect(follow('http://127.0.0.1:4100/')).rejects.toBeInstanceOf(UnrecognisedPageError);
    expect(time - 1_000_000).toBeGreaterThanOrEqual(120_000);
    expect(time - 1_000_000).toBeLessThan(121_000);
    expect(shots).toHaveLength(1);
    const controls = (await evidence('.controls.txt'))[0]!;
    expect(await readFile(path.join(dir, controls), 'utf8')).toContain('link\tOther');
  });

  it('never shoots a page whose address carries a token', async () => {
    await expect(follow('http://127.0.0.1:4100/?token=SECRET-TOKEN')).rejects.toThrow(/unrecognised page/);
    expect(shots).toEqual([]);
  });
});

describe('the failure line', () => {
  it('carries the reason with every query string cut, so a sign-in token never reaches the file', () => {
    const error = new Error('page.goto: net::ERR_NAME_NOT_RESOLVED at https://gate.carin-test.org/admin/auth/confirm?token=secret-value\nCall log:\n  - navigating');
    const line = JSON.parse(failureLine(error, new Date('2026-11-14T05:00:05.520Z')));
    expect(line).toEqual({
      kind: 'stand-in',
      action: 'failed',
      reason: 'page.goto: net::ERR_NAME_NOT_RESOLVED at https://gate.carin-test.org/admin/auth/confirm?[query removed]',
      at: '2026-11-14T05:00:05.520Z',
    });
  });

  it.each([
    ['a quoted address', 'navigating to "https://gate.carin-test.org/admin/auth/confirm?token=abc", waiting', 'navigating to "https://gate.carin-test.org/admin/auth/confirm?[query removed]", waiting'],
    ['an address before a comma', 'at http://127.0.0.1:49152/?token=abc, then', 'at http://127.0.0.1:49152/?[query removed] then'],
    ['an address in parentheses', 'failed (https://gate.carin-test.org/admin/auth/confirm?token=abc)', 'failed (https://gate.carin-test.org/admin/auth/confirm?[query removed]'],
    ['a Chrome error page', 'stuck on chrome-error://chromewebdata/', 'stuck on chrome-error://chromewebdata/'],
  ])('cuts the query from %s', (_shape, message, reason) => {
    expect(JSON.parse(failureLine(new Error(message), new Date(0))).reason).toBe(reason);
    expect(failureLine(new Error(message), new Date(0))).not.toContain('abc');
  });
});

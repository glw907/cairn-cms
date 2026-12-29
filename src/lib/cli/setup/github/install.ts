// cairn-cms: the app's install on the site's repository. GitHub's page starts on "All repositories", and the
// browser comes back with an installation id that any program here could have made up. So setup never
// reads what the browser brings. It asks GitHub what is installed, signed as the app, and it asks on a
// timer too, because GitHub sends the browser to the port of the run that created the app. An install
// that reaches more than one empty repository is removed, and the page asks for it again.
import { CairnError } from '../../../diagnostics/error.js';
import { githubHeaders } from '../../../github/http.js';
import { appJwt } from '../../../github/signing.js';
import { createClient, type ProviderResponse } from '../http.js';
import { readAppKey } from '../key-file.js';
import { deriveNames } from '../names.js';
import { readRunFile, updateRunFile, type RunFile } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { buildInstallUrl, buildRepositoryUrl, isId, isName, type GithubApp, type GithubEndpoints } from './app.js';
import type { LocalPage } from './pages.js';
import { APPROVAL_MS, type LocalServer } from './server.js';

/** The pause between two checks while no browser comes back. */
const POLL_MS = 5_000;

/** How many installs setup removes before it stops. */
const MAX_REPAIRS = 3;

/** How long setup uses an installation token. GitHub ends one after 60 minutes, and a step can take a few. */
const TOKEN_MS = 50 * 60_000;

/** What a check may do on GitHub, which is only read. */
const READ_ONLY = { permissions: { contents: 'read', metadata: 'read' } };

/** What every call as the app needs. */
export interface InstallOptions {
  /** The site's folder, which holds the app's key. */
  readonly root: string;
  readonly siteName: string;
  readonly app: GithubApp;
  readonly endpoints: GithubEndpoints;
  /** Gets every credential before anything else sees it. */
  readonly scrubber: Scrubber;
  readonly signal?: AbortSignal;
}

/** The app's install and the one repository it reaches, as the run file keeps them. */
export type Install = Required<Pick<NonNullable<RunFile['github']>, 'installationId' | 'repositoryId' | 'repositoryName'>>;

/** What GitHub says about the app's install. One that doesn't fit comes with the page that asks for another. */
export type InstallCheck =
  | { readonly kind: 'none' }
  | ({ readonly kind: 'accepted' } & Install)
  | { readonly kind: 'unfit'; readonly installationId: number; readonly page: LocalPage };

interface Repository {
  readonly id: number;
  readonly name: string;
  readonly fullName: string;
}

/** Sends one request, with `body` as JSON. */
type Send = (method: string, path: string, body?: unknown) => Promise<ProviderResponse>;

/** Builds the error for an answer setup can't go on from. */
function refuse(request: string, { status }: ProviderResponse): CairnError {
  return new CairnError('setup.provider-refused', { message: `GitHub gave an answer setup can't use when it was asked to ${request} (HTTP status ${status})` });
}

/** Reads a field of an answer, which can be anything. */
function read(json: unknown, key: string): unknown {
  return (json as Record<string, unknown> | null | undefined)?.[key];
}

/** Makes the sender for one bearer credential. */
function sendWith({ endpoints, scrubber, signal }: InstallOptions, credential: string): Send {
  scrubber.add(credential);
  const request = createClient(endpoints.api, { scrub: scrubber.scrub, signal });
  return (method, path, body) => request(method, path, { headers: githubHeaders(credential), body });
}

/** Makes the sender that speaks as the app. Its signature lasts nine minutes, so each check signs again. */
async function sendAsApp(options: InstallOptions): Promise<Send> {
  const key = await readAppKey(options.root);
  if (key === undefined) {
    throw new CairnError('setup.step-failed', { message: `Setup has no key for the GitHub App ${options.app.appSlug}` });
  }
  const pem = Buffer.from(key, 'base64').toString();
  options.scrubber.add(pem);
  const jwt = await appJwt(String(options.app.appId), pem).catch(() => {
    // The signer's error comes from parsing the key, so it goes no further.
    throw new CairnError('setup.step-failed', { message: `Setup can't sign in with the saved key of the GitHub App ${options.app.appSlug}` });
  });
  return sendWith(options, jwt);
}

/** Takes an installation token, limited to what `limits` names. */
async function takeToken(options: InstallOptions, installationId: number, limits: object): Promise<string> {
  const asApp = await sendAsApp(options);
  const answer = await asApp('POST', `/app/installations/${installationId}/access_tokens`, limits);
  const token = read(answer.json, 'token');
  if (typeof token === 'string') options.scrubber.add(token);
  if (answer.status !== 201 || typeof token !== 'string' || token === '') throw refuse('give setup a token', answer);
  return token;
}

/** Takes a repository out of GitHub's answer. One that another account owns is refused. */
function parseRepository(json: unknown, { ownerId }: GithubApp, answer: ProviderResponse): Repository {
  const [id, name, owner] = [read(json, 'id'), read(json, 'name'), read(json, 'owner')];
  const login = read(owner, 'login');
  // The name becomes part of a path, where a name of dots would lead elsewhere.
  const named = typeof name === 'string' && /^[\w.-]+$/.test(name) && !/^\.+$/.test(name);
  if (!isId(id) || !named || !isName(login) || read(owner, 'id') !== ownerId) throw refuse('name the repository', answer);
  return { id, name, fullName: `${login}/${name}` };
}

/** Whether a repository has no branch. Any answer but a plain yes or no stops the run, since a no removes the install. */
async function isEmpty(asInstall: Send, fullName: string): Promise<boolean> {
  const answer = await asInstall('GET', `/repos/${fullName}/git/matching-refs/heads`);
  if (answer.status === 200 && Array.isArray(answer.json)) return answer.json.length === 0;
  if (answer.status === 409 && /repository is empty/i.test(String(read(answer.json, 'message')))) return true;
  throw refuse(`say whether ${fullName} is empty`, answer);
}

/** Finds the repository setup planned on. An install that doesn't reach it gets the same answer as a missing one. */
async function findPlanned({ app, siteName }: InstallOptions, asInstall: Send): Promise<Repository | undefined> {
  const fullName = `${app.ownerLogin}/${deriveNames(siteName).repository}`;
  const answer = await asInstall('GET', `/repos/${fullName}`);
  // GitHub redirects from the old name of a renamed repository, so the name is free.
  if (answer.status === 404 || answer.status === 301) return undefined;
  if (answer.status !== 200) throw refuse(`find ${fullName}`, answer);
  return parseRepository(answer.json, app, answer);
}

/** Builds a page that asks for the install. With a repository's id, GitHub opens with it already selected. */
function buildAsk(options: InstallOptions, kind: 'install' | 'all-repositories' | 'several-repositories' | 'no-repository', repositoryId?: number): LocalPage {
  const { app, endpoints, siteName } = options;
  const { repository } = deriveNames(siteName);
  const install = buildInstallUrl(endpoints.web, app.appSlug);
  const installUrl = repositoryId === undefined ? install : `${install}/permissions?suggested_target_id=${app.ownerId}&repository_ids[]=${repositoryId}`;
  return { kind, repository, repositoryUrl: buildRepositoryUrl(endpoints.web, repository), installUrl };
}

/** Builds the page for a repository that isn't empty. Its new-repository link has no name, since the planned one may be taken. */
function buildHasFiles({ app, endpoints }: InstallOptions, fullName: string): LocalPage {
  const repositoryUrl = `${endpoints.web}/new?visibility=private`;
  return { kind: 'has-files', repository: fullName, repositoryUrl, installUrl: buildInstallUrl(endpoints.web, app.appSlug) };
}

/**
 * Asks GitHub, signed as the app, whether the app is installed on one empty repository of its owner. It
 * changes nothing on GitHub. The repository an earlier check accepted may have files, since setup pushes
 * the site to it.
 * @param options - the app and how to reach GitHub
 * @param removed - installs already deleted, which GitHub's list can still show for a moment
 * @throws CairnError `setup.provider-refused` for an answer setup can't use, `setup.provider-unreachable`
 *  for none, `setup.step-failed` when the app's key can't sign, and `setup.install-refused` when the
 *  install is another account's
 */
export async function checkInstall(options: InstallOptions, removed: ReadonlySet<number> = new Set()): Promise<InstallCheck> {
  const { root, app } = options;
  const asApp = await sendAsApp(options);
  const answer = await asApp('GET', '/app/installations?per_page=100');
  if (answer.status !== 200 || !Array.isArray(answer.json)) throw refuse("list the app's installs", answer);
  const listed = answer.json.filter((install: unknown) => !removed.has(read(install, 'id') as number));
  if (listed.length === 0) return { kind: 'none' };
  // One account can hold one install of an app, and only the owner's account can install a private app.
  const [install] = listed;
  if (listed.length > 1 || read(read(install, 'account'), 'id') !== app.ownerId) {
    throw new CairnError('setup.install-refused', { message: `The GitHub App ${app.appSlug} is installed on an account other than ${app.ownerLogin}` });
  }
  const installationId = read(install, 'id');
  const selection = read(install, 'repository_selection');
  if (!isId(installationId) || (selection !== 'all' && selection !== 'selected')) throw refuse("list the app's installs", answer);

  const asInstall = sendWith(options, await takeToken(options, installationId, READ_ONLY));
  if (selection === 'selected') {
    const held = await asInstall('GET', '/installation/repositories?per_page=100');
    const repositories = read(held.json, 'repositories');
    if (held.status !== 200 || !Array.isArray(repositories)) throw refuse("list the install's repositories", held);
    if (repositories.length === 1) {
      const { id, name, fullName } = parseRepository(repositories[0], app, held);
      const { repositoryId } = (await readRunFile(root)).github ?? {};
      if (id === repositoryId || (await isEmpty(asInstall, fullName))) {
        return { kind: 'accepted', installationId, repositoryId: id, repositoryName: name };
      }
      return { kind: 'unfit', installationId, page: buildHasFiles(options, fullName) };
    }
  }
  // The planned repository's id is read now, because nothing can see a private one once the install is gone.
  const planned = await findPlanned(options, asInstall);
  if (planned === undefined) return { kind: 'unfit', installationId, page: buildAsk(options, 'no-repository') };
  if (!(await isEmpty(asInstall, planned.fullName))) return { kind: 'unfit', installationId, page: buildHasFiles(options, planned.fullName) };
  const kind = selection === 'all' ? 'all-repositories' : 'several-repositories';
  return { kind: 'unfit', installationId, page: buildAsk(options, kind, planned.id) };
}

/** Removes an install that doesn't fit. One the run file names stays, because the site may already run on it. */
async function removeInstall(options: InstallOptions, installationId: number): Promise<void> {
  const { root, app, endpoints } = options;
  const { github } = await readRunFile(root);
  if (github?.installationId === installationId) {
    const link = `${endpoints.web}/settings/installations/${installationId}`;
    const message = `The GitHub App ${app.appSlug} doesn't reach ${app.ownerLogin}/${github.repositoryName} alone anymore. Setup left the install in place, because your site may use it. Select only that repository at ${link}`;
    throw new CairnError('setup.install-refused', { message });
  }
  const asApp = await sendAsApp(options);
  const answer = await asApp('DELETE', `/app/installations/${installationId}`);
  // A 404 means that the owner removed it first.
  if (answer.status !== 204 && answer.status !== 404) throw refuse("remove the app's install", answer);
}

/** What the wait for the install needs besides the app. */
export interface InstallAppOptions extends InstallOptions {
  /** The local server, which this closes. */
  readonly server: LocalServer;
  /** Opens the page's address in the browser. It must not put it in a command, where other users can read it. */
  readonly open: (address: string) => void;
  /** Called with when the wait ends, in epoch milliseconds, each time the owner is asked to install the app. */
  readonly onWait: (until: number) => void;
  /** Called with a line for the owner when the app is on a repository of another name. */
  readonly onNotice: (line: string) => void;
  /** A clock in milliseconds. Only a test passes one. */
  readonly now?: () => number;
  /** The pause between two checks, in milliseconds. Only a test passes one. */
  readonly pollMs?: number;
}

/**
 * Waits until the owner has installed the app on one empty repository, and saves which. An install that
 * already fits returns at once. The local server is closed either way.
 * @returns the install, once it's in the run file
 * @throws CairnError `setup.approval-timed-out` when 15 minutes pass without an install,
 *  `setup.install-refused` after the third install setup removed or for one it must not remove, and what
 *  `checkInstall` does. The reason the run's signal gives comes through as it is
 */
export async function installApp(options: InstallAppOptions): Promise<Install> {
  const { root, siteName, app, server, open, onWait, onNotice, now = Date.now, pollMs = POLL_MS } = options;
  const { repository } = deriveNames(siteName);
  const removed = new Set<number>();
  let until: number | undefined;
  let answerBrowser: (() => Promise<void>) | undefined;

  const ask = (page: LocalPage) => {
    server.show(page);
    until = now() + APPROVAL_MS;
    onWait(until);
    // GitHub sends the browser back only to the run that created the app. In a later run, this shows the page.
    if (!server.sentOn) open(server.address);
  };
  const check = async (): Promise<InstallCheck> => {
    try {
      return await checkInstall(options, removed);
    } catch (err) {
      // One lost request in a 15-minute wait isn't worth stopping for, and the next check tries again.
      const lost = err instanceof CairnError && err.conditionId === 'setup.provider-unreachable';
      if (lost && until !== undefined && now() < until && !options.signal?.aborted) return { kind: 'none' };
      throw err;
    }
  };

  try {
    for (;;) {
      const found = await check();
      if (found.kind === 'accepted') {
        const { kind: _, ...install } = found;
        await updateRunFile(root, (run) => ({ ...run, github: { ...run.github, ...install } }));
        if (install.repositoryName !== repository) {
          onNotice(`Setup is using the repository ${app.ownerLogin}/${install.repositoryName}, the one you installed the app on.`);
        }
        server.show({ kind: 'installed' });
        // The timer can find the install just before the browser gets here, so the page stays up for it.
        if (server.sentOn) answerBrowser ??= await server.waitForReturn(pollMs);
        await answerBrowser?.();
        return install;
      }
      if (found.kind === 'unfit') {
        await removeInstall(options, found.installationId);
        removed.add(found.installationId);
        if (removed.size === MAX_REPAIRS) {
          throw new CairnError('setup.install-refused', { message: `Setup removed ${MAX_REPAIRS} installs of the GitHub App ${app.appSlug}, because none was on one empty repository` });
        }
        ask(found.page);
      } else if (until === undefined) {
        ask(buildAsk(options, 'install'));
      }
      if (until !== undefined && now() >= until) {
        throw new CairnError('setup.approval-timed-out', { message: `Nobody installed the GitHub App ${app.appSlug} within 15 minutes` });
      }
      await answerBrowser?.();
      answerBrowser = await server.waitForReturn(pollMs);
    }
  } catch (err) {
    server.show({ kind: 'failed' });
    await answerBrowser?.();
    throw err;
  } finally {
    await server.close();
  }
}

/**
 * Makes the source of the token that later steps push and store secrets with. The token reaches the one
 * repository, and it stays in memory.
 * @param options - the app and how to reach GitHub, with a clock that only a test passes
 * @param install - the accepted install
 * @returns a function that gives the token, and takes another from GitHub when the last one is 50 minutes old
 */
export function createInstallationToken(
  options: InstallOptions & { readonly now?: () => number },
  install: Install,
): () => Promise<string> {
  const { now = Date.now } = options;
  let last: { readonly token: string; readonly takenAt: number } | undefined;
  return async () => {
    if (last === undefined || now() - last.takenAt >= TOKEN_MS) {
      const takenAt = now();
      last = { token: await takeToken(options, install.installationId, { repository_ids: [install.repositoryId] }), takenAt };
    }
    return last.token;
  };
}

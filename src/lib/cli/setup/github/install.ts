// cairn-cms: the app's install on the site's repository. GitHub's page starts on "All repositories", and the
// browser comes back with an installation id that any program here could have made up. So setup never
// reads what the browser brings. It asks GitHub what is installed, signed as the app, and it asks on a
// timer too, because GitHub sends the browser to the port of the run that created the app. An install
// that reaches more than one empty repository is removed, and the page asks for it again.
import { CairnError } from '../../../diagnostics/error.js';
import { githubHeaders } from '../../../github/http.js';
import { appJwt } from '../../../github/signing.js';
import { createClient, type ProviderResponse } from '../http.js';
import { APP_KEY_PATH, readAppKey } from '../key-file.js';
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
  /** A clock in milliseconds. Only a test passes one. */
  readonly now?: () => number;
}

/** The app's install and the one repository it reaches, as the run file keeps them. */
export type Install = Required<Pick<NonNullable<RunFile['github']>, 'installationId' | 'repositoryId' | 'repositoryName'>>;

/** What GitHub says about the app's install. One that doesn't fit comes with the page that asks for another. */
type InstallCheck =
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
  return new CairnError('setup.provider-refused', { message: `Setup asked GitHub to ${request} and can't use the answer (HTTP status ${status})` });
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
  const { root, app, scrubber } = options;
  // A missing key fails to sign, as a damaged one does.
  const pem = Buffer.from((await readAppKey(root)) ?? '', 'base64').toString();
  scrubber.add(pem);
  const jwt = await appJwt(String(app.appId), pem).catch(() => {
    // The signer's error comes from parsing the key, so it goes no further.
    throw new CairnError('setup.step-failed', { message: `Setup can't sign in as the GitHub App ${app.appSlug} with the key in ${APP_KEY_PATH}. Delete that file if it's there` });
  });
  return sendWith(options, jwt);
}

/** Takes an installation token, limited to what `limits` names. */
async function takeToken(options: InstallOptions, installationId: number, limits: object): Promise<string> {
  const asApp = await sendAsApp(options);
  const answer = await asApp('POST', `/app/installations/${installationId}/access_tokens`, limits);
  const token = read(answer.json, 'token');
  if (answer.status !== 201 || typeof token !== 'string' || token === '') throw refuse('give it a token', answer);
  options.scrubber.add(token);
  return token;
}

/** Takes a repository out of GitHub's answer. One that another account owns is refused. */
function parseRepository(json: unknown, { ownerId }: GithubApp, answer: ProviderResponse): Repository {
  const [id, name, owner] = [read(json, 'id'), read(json, 'name'), read(json, 'owner')];
  const login = read(owner, 'login');
  // The name becomes part of a path, where a name of dots would lead elsewhere.
  const named = typeof name === 'string' && /^[\w.-]+$/.test(name) && !/^\.+$/.test(name);
  if (!isId(id) || !named || !isName(login) || read(owner, 'id') !== ownerId) throw refuse("identify the app's repository", answer);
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
function buildAsk(
  { app, endpoints, siteName }: InstallOptions,
  kind: 'install' | 'all-repositories' | 'several-repositories' | 'no-repository',
  repositoryId?: number,
): LocalPage {
  const { repository } = deriveNames(siteName);
  const install = buildInstallUrl(endpoints.web, app.appSlug);
  const installUrl = repositoryId === undefined ? install : `${install}/permissions?suggested_target_id=${app.ownerId}&repository_ids[]=${repositoryId}`;
  return { kind, repository, repositoryUrl: buildRepositoryUrl(endpoints.web, repository), installUrl };
}

/** Builds the page for a repository that isn't empty. Its new-repository link has no name, since the planned one may be taken. */
function buildHasFiles({ app, endpoints }: InstallOptions, fullName: string): LocalPage {
  return { kind: 'has-files', repository: fullName, repositoryUrl: buildRepositoryUrl(endpoints.web), installUrl: buildInstallUrl(endpoints.web, app.appSlug) };
}

/**
 * Asks GitHub, signed as the app, whether the app is installed on one empty repository of its owner. It
 * changes nothing on GitHub. The repository an earlier check accepted may have files, since setup pushes
 * the site to it. GitHub's list can still show the installs in `removed` for a moment.
 */
async function checkInstall(options: InstallOptions, removed: ReadonlySet<number>): Promise<InstallCheck> {
  const { root, app } = options;
  const asApp = await sendAsApp(options);
  const answer = await asApp('GET', '/app/installations?per_page=100');
  if (answer.status !== 200 || !Array.isArray(answer.json)) throw refuse("list the app's installs", answer);
  const listed = answer.json.filter((install: unknown) => !removed.has(read(install, 'id') as number));
  const accounts = listed.map((install) => read(read(install, 'account'), 'id'));
  if (!accounts.every(isId)) throw refuse("list the app's installs", answer);
  // Only the owner's account can install a private app, so the owner has made this one public.
  if (accounts.some((id) => id !== app.ownerId)) {
    const message = `The GitHub App ${app.appSlug} is installed on an account other than ${app.ownerLogin}. Setup left that install in place. Uninstall the app from the other account`;
    throw new CairnError('setup.step-failed', { message });
  }
  // An account holds one install of an app, so a second is one the owner removed that GitHub still lists.
  if (listed.length !== 1) return { kind: 'none' };
  const [install] = listed;
  const installationId = read(install, 'id');
  const selection = read(install, 'repository_selection');
  if (!isId(installationId) || (selection !== 'all' && selection !== 'selected')) throw refuse("list the app's installs", answer);

  const unfit = (page: LocalPage): InstallCheck => ({ kind: 'unfit', installationId, page });
  // A check only reads, so its token can do nothing else.
  const token = await takeToken(options, installationId, { permissions: { contents: 'read', metadata: 'read' } });
  const asInstall = sendWith(options, token);
  let only: Repository | undefined;
  if (selection === 'selected') {
    const held = await asInstall('GET', '/installation/repositories?per_page=100');
    const repositories = read(held.json, 'repositories');
    if (held.status !== 200 || !Array.isArray(repositories)) throw refuse("list the install's repositories", held);
    if (repositories.length === 1) only = parseRepository(repositories[0], app, held);
  }
  // The planned repository's id is read now, because nothing can see a private one once the install is gone.
  const target = only ?? (await findPlanned(options, asInstall));
  if (target === undefined) return unfit(buildAsk(options, 'no-repository'));
  const kept = only !== undefined && only.id === (await readRunFile(root)).github?.repositoryId;
  if (!kept && !(await isEmpty(asInstall, target.fullName))) return unfit(buildHasFiles(options, target.fullName));
  if (only !== undefined) return { kind: 'accepted', installationId, repositoryId: only.id, repositoryName: only.name };
  return unfit(buildAsk(options, selection === 'all' ? 'all-repositories' : 'several-repositories', target.id));
}

/**
 * Whether the app is still installed on the one repository the run file names, under that name. It changes
 * nothing on GitHub or in the folder.
 * @throws CairnError `setup.step-failed` when the app is on another account or its key can't sign,
 *  `setup.provider-refused` for an answer setup can't use, and `setup.provider-unreachable` for none
 */
export async function hasInstall(options: InstallOptions): Promise<boolean> {
  const { github } = await readRunFile(options.root);
  if (github?.installationId === undefined) return false;
  const found = await checkInstall(options, new Set());
  if (found.kind !== 'accepted' || found.installationId !== github.installationId) return false;
  return found.repositoryId === github.repositoryId && found.repositoryName === github.repositoryName;
}

/** Removes an install that doesn't fit. One the run file names stays, because the site may already run on it. */
async function removeInstall(options: InstallOptions, installationId: number): Promise<void> {
  const { root, app, endpoints } = options;
  const { github } = await readRunFile(root);
  if (github?.installationId === installationId) {
    const link = `${endpoints.web}/settings/installations/${installationId}`;
    const message = `The GitHub App ${app.appSlug} must reach only ${app.ownerLogin}/${github.repositoryName}, and its install on GitHub has changed. Setup left the install in place, because your site may use it. Select only that repository at ${link}`;
    throw new CairnError('setup.step-failed', { message });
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
  /** The pause between two checks, in milliseconds. Only a test passes one. */
  readonly pollMs?: number;
}

/**
 * Waits until the owner has installed the app on one empty repository, and saves which. An install that
 * already fits returns at once. The local server is closed either way.
 * @returns the install, once it's in the run file
 * @throws CairnError `setup.approval-timed-out` when 15 minutes pass without an install,
 *  `setup.install-refused` after the third install setup removed, `setup.step-failed` for one it must not
 *  remove or when the app's key can't sign, `setup.provider-refused` for an answer setup can't use, and
 *  `setup.provider-unreachable` for none. The reason the run's signal gives comes through as it is
 */
export async function installApp(options: InstallAppOptions): Promise<Install> {
  const { root, siteName, app, server, signal, open, onWait, onNotice, now = Date.now, pollMs = POLL_MS } = options;
  const { repository } = deriveNames(siteName);
  const removed = new Set<number>();
  let until: number | undefined;
  let answerBrowser: (() => Promise<unknown>) | undefined;

  const ask = (page: LocalPage) => {
    server.show(page);
    const end = now() + APPROVAL_MS;
    onWait(end);
    // GitHub sends the browser back only to the run that created the app. In a later run, this shows the page.
    if (!server.sentOn) open(server.address);
    return end;
  };
  // Each reply goes out once, so an answer already given is never waited for again.
  const reply = async () => {
    const answer = answerBrowser;
    answerBrowser = undefined;
    await answer?.();
  };
  // One lost request in a 15-minute wait isn't worth stopping for, and the next check tries again.
  const check = () =>
    checkInstall(options, removed).catch((err): InstallCheck => {
      if (until !== undefined && err instanceof CairnError && err.conditionId === 'setup.provider-unreachable') return { kind: 'none' };
      throw err;
    });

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
        await reply();
        return install;
      }
      if (found.kind === 'unfit') {
        await removeInstall(options, found.installationId);
        removed.add(found.installationId);
        if (removed.size === MAX_REPAIRS) {
          throw new CairnError('setup.install-refused', { message: `Setup removed ${MAX_REPAIRS} installs of the GitHub App ${app.appSlug}, because none was limited to one empty repository` });
        }
        until = ask(found.page);
      }
      until ??= ask(buildAsk(options, 'install'));
      if (now() >= until) {
        throw new CairnError('setup.approval-timed-out', { message: `The GitHub App ${app.appSlug} wasn't installed on an empty repository within 15 minutes` });
      }
      await reply();
      answerBrowser = await server.waitForReturn(pollMs);
    }
  } catch (err) {
    server.show({ kind: 'failed' });
    await reply();
    // A request the run's signal ended fails as an unreachable provider.
    throw signal?.aborted ? signal.reason : err;
  } finally {
    await server.close();
  }
}

/**
 * Makes the source of the token that later steps push and store secrets with. The token reaches the one
 * repository, and it stays in memory.
 * @param options - the app and how to reach GitHub
 * @param install - the accepted install
 * @returns a function that gives the token, and takes another from GitHub when the last one is 50 minutes old
 */
export function createInstallationToken(options: InstallOptions, install: Install): () => Promise<string> {
  const { now = Date.now } = options;
  let last: { readonly token: string; readonly takenAt: number } | undefined;
  return async () => {
    if (last === undefined || now() - last.takenAt >= TOKEN_MS) {
      last = { takenAt: now(), token: await takeToken(options, install.installationId, { repository_ids: [install.repositoryId] }) };
    }
    return last.token;
  };
}

// cairn-cms: the site's GitHub App, which the owner creates from a manifest. The owner approves the app
// on GitHub, and GitHub sends the browser back with a code that setup trades, once, for the app's ids and
// its private key. The ids are saved before the key: a run that stops between the two leaves a record of
// the app, and the next run can name the app to delete.
import { CairnError } from '../../../diagnostics/error.js';
import { githubHeaders } from '../../../github/http.js';
import { createClient, type ProviderResponse } from '../http.js';
import { deleteAppKey, readAppKey, writeAppKey } from '../key-file.js';
import { deriveNames } from '../names.js';
import { readRunFile, requireLearned, type RunFile, updateRunFile } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { INSTALLED_PATH, MANIFEST_PATH, type LocalServer } from './server.js';

/** How a private key starts, as GitHub sends one. */
const PEM = /^-----BEGIN [A-Z ]*PRIVATE KEY-----\n/;

/** The GitHub hosts setup calls and links to, each as an origin. */
export interface GithubEndpoints {
  readonly api: string;
  readonly web: string;
}

/** The app's ids, and the account that owns it. */
export type GithubApp = Required<Pick<NonNullable<RunFile['github']>, 'appId' | 'appSlug' | 'clientId' | 'ownerId' | 'ownerLogin'>>;

/** What the app is created from. */
export interface CreateAppOptions {
  /** The site's folder, which exists. */
  readonly root: string;
  readonly siteName: string;
  /** The site's origin, `https://` and its domain. */
  readonly siteOrigin: string;
  readonly endpoints: GithubEndpoints;
  /** The local server, which stays open for the install that follows. */
  readonly server: LocalServer;
  /** Gets every secret GitHub returns before anything else sees it. */
  readonly scrubber: Scrubber;
  /** Opens the page's address in the browser. It must not put it in a command, where other users can read it. */
  readonly open: (address: string) => void;
  readonly signal?: AbortSignal;
}

/**
 * Builds the manifest GitHub creates the app from. The owner can still change the name on GitHub. Exported for its tests.
 * @internal
 */
export function buildManifest(name: string, siteOrigin: string, serverOrigin: string) {
  return {
    name,
    url: siteOrigin,
    redirect_url: `${serverOrigin}${MANIFEST_PATH}`,
    setup_url: `${serverOrigin}${INSTALLED_PATH}`,
    // GitHub wants an address here even when the app gets no events.
    hook_attributes: { url: `${siteOrigin}/hook`, active: false },
    public: false,
    default_permissions: { contents: 'write', workflows: 'write', secrets: 'write', actions: 'read', metadata: 'read' },
    default_events: [],
  };
}

/** Builds who the site's first commit is by: the app's owner, under GitHub's private address for them. */
export function buildAuthor({ ownerId, ownerLogin }: GithubApp): { name: string; email: string } {
  return { name: ownerLogin, email: `${ownerId}+${ownerLogin}@users.noreply.github.com` };
}

/** Reads the app an earlier run created, if one did. Its key may be gone. */
export async function readApp(root: string): Promise<GithubApp | undefined> {
  const { appId, appSlug, clientId, ownerId, ownerLogin } = (await readRunFile(root)).github ?? {};
  if (appId === undefined || !appSlug || !clientId || ownerId === undefined || !ownerLogin) return undefined;
  return { appId, appSlug, clientId, ownerId, ownerLogin };
}

/**
 * Reads the app, for a step that can't run without one.
 * @throws CairnError `setup.state-unreadable` when the run file doesn't hold the whole app
 */
export async function requireApp(root: string): Promise<GithubApp> {
  return requireLearned(await readApp(root), 'complete GitHub App details');
}

/** Checks an id from GitHub's answer. */
export const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;

/** Checks a slug or a login from GitHub's answer, which becomes part of an address and of the commit's author. */
export const isName = (value: unknown): value is string => typeof value === 'string' && /^[\w-]+$/.test(value);

/** Builds the error for an answer setup can't go on from. */
export function refuse(request: string, { status }: ProviderResponse): CairnError {
  return new CairnError('setup.provider-refused', { message: `Setup asked GitHub to ${request} and can't use the answer (HTTP status ${status})` });
}

/** Builds the address of GitHub's page for a new private repository, with its name filled in when there is one. */
export function buildRepositoryUrl(webOrigin: string, repository?: string): string {
  return `${webOrigin}/new?${repository === undefined ? '' : `name=${encodeURIComponent(repository)}&`}visibility=private`;
}

/** Builds the address of GitHub's page that installs the app. */
export function buildInstallUrl(webOrigin: string, appSlug: string): string {
  return `${webOrigin}/apps/${appSlug}/installations/new`;
}

/**
 * Moves an app whose key is gone to what the owner has to remove, and returns the error that says where. The site's
 * Worker holds that app's key and its repository the deploy token, so both are to be done again for the next app.
 */
async function forgetApp(root: string, { appSlug }: GithubApp, webOrigin: string): Promise<CairnError> {
  const link = `${webOrigin}/settings/apps/${encodeURIComponent(appSlug)}/advanced`;
  await updateRunFile(root, ({ github: _, cloudflare, deployToken, ...run }) => ({
    ...run,
    ...(cloudflare && { cloudflare: { ...cloudflare, deployed: false } }),
    ...(deployToken && { deployToken: { ...deployToken, stored: false } }),
    leftBehind: [...(run.leftBehind ?? []), { kind: 'GitHub App', name: appSlug, link }],
  }));
  return new CairnError('setup.app-key-lost', { message: `Setup has no key for the GitHub App ${appSlug}. The app is at ${link}` });
}

/** Takes the app's ids out of GitHub's answer, or nothing when one is missing or malformed. */
function parseApp(json: unknown): GithubApp | undefined {
  const { id, slug, client_id: clientId, owner } = (json ?? {}) as Record<string, unknown>;
  const { id: ownerId, login } = (owner ?? {}) as Record<string, unknown>;
  if (!isId(id) || !isName(slug) || !isId(ownerId) || !isName(login)) return undefined;
  if (typeof clientId !== 'string' || !/^[\w.-]+$/.test(clientId)) return undefined;
  return { appId: id, appSlug: slug, clientId, ownerId, ownerLogin: login };
}

/** Adds where the owner deletes the app to an error from before its ids are saved, when only they can find it. */
function addRemoval(err: unknown, remove: string): CairnError {
  const known = err instanceof CairnError;
  const options = { message: `${known ? err.detail : (err as Error).message}. ${remove}`, cause: err };
  const unreachable = known && err.conditionId === 'setup.provider-unreachable';
  return unreachable ? new CairnError('setup.provider-unreachable', options) : new CairnError('setup.step-failed', options);
}

/** Adds the app to what the owner has to remove, until setup has its ids. A stop or a lost answer leaves it there. */
async function noteUnsavedApp({ root, siteName, endpoints }: CreateAppOptions): Promise<void> {
  const left = { kind: 'GitHub App', name: deriveNames(siteName).app, link: `${endpoints.web}/settings/apps` };
  await updateRunFile(root, (run) => ({ ...run, leftBehind: [...(run.leftBehind ?? []), left] }));
}

/** Trades GitHub's code for the app, and saves its ids and then its key. Nothing else is kept. */
async function convertCode(code: string, options: CreateAppOptions): Promise<{ app: GithubApp; next: string }> {
  const { root, endpoints, scrubber, signal } = options;
  const remove = `Delete the new app from the list at ${endpoints.web}/settings/apps`;
  const request = createClient(endpoints.api, { scrub: scrubber.scrub, signal });
  scrubber.add(code);
  await noteUnsavedApp(options).catch((err) => {
    throw addRemoval(err, remove);
  });
  const { status, json } = await request('POST', `/app-manifests/${code}/conversions`, { headers: githubHeaders() }).catch((err) => {
    throw addRemoval(err, remove);
  });
  const { pem, client_secret: clientSecret, webhook_secret: webhookSecret } = (json ?? {}) as Record<string, unknown>;
  for (const secret of [pem, clientSecret, webhookSecret]) if (typeof secret === 'string') scrubber.add(secret);

  const app = parseApp(json);
  if (status !== 201 || app === undefined || typeof pem !== 'string' || !PEM.test(pem)) {
    const problem = status === 201 ? "setup can't read GitHub's answer" : `GitHub didn't send the app's key (HTTP status ${status})`;
    throw new CairnError('setup.provider-refused', { message: `GitHub created the app, but ${problem}. ${remove}` });
  }
  await updateRunFile(root, ({ leftBehind = [], ...run }) => {
    const others = leftBehind.slice(0, -1);
    return { ...run, github: app, leftBehind: others.length > 0 ? others : undefined };
  }).catch((err) => {
    throw addRemoval(err, remove);
  });
  await writeAppKey(root, pem);
  return { app, next: buildInstallUrl(endpoints.web, app.appSlug) };
}

/**
 * Creates the site's GitHub App with the owner, unless an earlier run did. The browser ends on GitHub's
 * page that installs the app.
 * @returns the app, with its key saved
 * @throws CairnError `setup.key-file-refused` before the page opens when the key couldn't be saved,
 *  `setup.app-key-lost` when an earlier app's key is gone, `setup.approval-timed-out` as the server does, and
 *  `setup.provider-refused`, `setup.provider-unreachable`, or `setup.step-failed` when setup doesn't get the app
 */
export async function createApp(options: CreateAppOptions): Promise<GithubApp> {
  const { root, siteName, siteOrigin, endpoints, server, scrubber } = options;
  const { app: appName, repository, slug } = deriveNames(siteName);
  const existing = await readApp(root);
  if (existing !== undefined) {
    const key = await readAppKey(root);
    if (key === undefined) throw await forgetApp(root, existing, endpoints.web);
    scrubber.add(Buffer.from(key, 'base64').toString());
    return existing;
  }
  // GitHub gives the key once, so a trial write finds a folder or a disk that can't hold it beforehand.
  await writeAppKey(root, 'trial');
  await deleteAppKey(root);

  server.show({
    kind: 'start',
    slug,
    repositoryUrl: buildRepositoryUrl(endpoints.web, repository),
    appUrl: `${endpoints.web}/settings/apps/new?state=${server.state}`,
    manifest: JSON.stringify(buildManifest(appName, siteOrigin, server.origin)),
  });
  const created = server.waitForCode((code) => convertCode(code, options));
  options.open(server.address);
  return created;
}

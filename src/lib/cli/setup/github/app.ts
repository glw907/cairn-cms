// cairn-cms: the site's GitHub App, which the owner creates from a manifest. The owner approves the app
// on GitHub, and GitHub sends the browser back with a code that setup trades, once, for the app's ids and
// its private key. The ids are saved before the key: a run that stops between the two leaves a record of
// the app, and the next run can name the app to delete.
import { CairnError } from '../../../diagnostics/error.js';
import { createClient } from '../http.js';
import { deleteAppKey, readAppKey, writeAppKey } from '../key-file.js';
import { deriveNames } from '../names.js';
import { readRunFile, updateRunFile, type RunFile } from '../run-file.js';
import type { Scrubber } from '../scrub.js';
import { MANIFEST_PATH, type LocalServer } from './server.js';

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
  /** The site's origin, such as `https://example.org`. */
  readonly siteOrigin: string;
  readonly endpoints: GithubEndpoints;
  /** The local server, which stays open for the install that follows. */
  readonly server: LocalServer;
  /** Gets every secret GitHub returns before anything else sees it. */
  readonly scrubber: Scrubber;
  /** Opens the local page's address in the browser. */
  readonly open: (address: string) => void;
  readonly signal?: AbortSignal;
}

/**
 * Builds the manifest GitHub creates the app from.
 * @param name - the app's name, which the owner can change on GitHub
 * @param siteOrigin - where the site will be served, which GitHub shows as the app's homepage
 * @param serverOrigin - the local server's origin, where GitHub sends the browser back
 */
export function buildManifest(name: string, siteOrigin: string, serverOrigin: string) {
  return {
    name,
    url: siteOrigin,
    redirect_url: `${serverOrigin}${MANIFEST_PATH}`,
    setup_url: `${serverOrigin}/installed`,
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

/** The saved ids, or nothing when no run has created an app. */
async function readIds(root: string): Promise<GithubApp | undefined> {
  const { appId, appSlug, clientId, ownerId, ownerLogin } = (await readRunFile(root)).github ?? {};
  if (appId === undefined || !appSlug || !clientId || ownerId === undefined || !ownerLogin) return undefined;
  return { appId, appSlug, clientId, ownerId, ownerLogin };
}

/**
 * Reads the app an earlier run created. When its key is gone, the app can't be used, so this forgets the
 * ids and lists the app among what the owner has to remove.
 * @param root - the site's folder
 * @param webOrigin - the origin of GitHub's site
 * @returns the app, or nothing when there is none yet
 * @throws CairnError `setup.app-key-lost`, naming the page that deletes the app, when the key is gone
 */
export async function readApp(root: string, webOrigin: string): Promise<GithubApp | undefined> {
  const app = await readIds(root);
  if (app === undefined || (await readAppKey(root)) !== undefined) return app;
  const link = `${webOrigin}/settings/apps/${encodeURIComponent(app.appSlug)}/advanced`;
  await updateRunFile(root, ({ github: _, ...run }) => ({
    ...run,
    leftBehind: [...(run.leftBehind ?? []), { kind: 'GitHub App', name: app.appSlug, link }],
  }));
  throw new CairnError('setup.app-key-lost', { message: `Setup has no key for the GitHub App ${app.appSlug}. The app is at ${link}` });
}

/** Takes the app's ids out of GitHub's answer, or nothing when one is missing or malformed. */
function parseApp(json: unknown): GithubApp | undefined {
  const { id, slug, client_id: clientId, owner } = (json ?? {}) as Record<string, unknown>;
  const { id: ownerId, login } = (owner ?? {}) as Record<string, unknown>;
  const isId = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0;
  // These become parts of addresses and of the commit's author.
  const isName = (value: unknown): value is string => typeof value === 'string' && /^[\w-]+$/.test(value);
  if (!isId(id) || !isName(slug) || !isId(ownerId) || !isName(login)) return undefined;
  if (typeof clientId !== 'string' || !/^[\w.-]+$/.test(clientId)) return undefined;
  return { appId: id, appSlug: slug, clientId, ownerId, ownerLogin: login };
}

/** Trades GitHub's code for the app, and saves its ids and then its key. Nothing else is kept. */
async function convertCode(code: string, options: CreateAppOptions): Promise<GithubApp> {
  const { root, endpoints, scrubber, signal } = options;
  const request = createClient(endpoints.api, { scrub: scrubber.scrub, signal });
  scrubber.add(code);
  const { status, json } = await request('POST', `/app-manifests/${code}/conversions`);
  const { pem, client_secret: clientSecret, webhook_secret: webhookSecret } = (json ?? {}) as Record<string, unknown>;
  for (const secret of [pem, clientSecret, webhookSecret]) if (typeof secret === 'string') scrubber.add(secret);

  const refuse = (problem: string) =>
    new CairnError('setup.provider-refused', {
      message: `GitHub created the app, but ${problem}. Delete the app at ${endpoints.web}/settings/apps`,
    });
  if (status !== 201) throw refuse(`didn't give setup its key (HTTP status ${status})`);
  const app = parseApp(json);
  if (app === undefined) throw refuse("its answer doesn't hold the app's ids");
  await updateRunFile(root, (run) => ({ ...run, github: app }));
  if (typeof pem !== 'string' || !/^-----BEGIN [A-Z ]*PRIVATE KEY-----\n/.test(pem)) throw refuse("its answer doesn't hold a private key");
  await writeAppKey(root, pem);
  return app;
}

/**
 * Creates the site's GitHub App with the owner, unless an earlier run did. The browser ends on GitHub's
 * page that installs the app.
 * @returns the app, with its key saved
 * @throws CairnError `setup.key-file-refused` before the page opens when the key couldn't be saved,
 *  `setup.app-key-lost` as {@link readApp} does, `setup.approval-timed-out` as the server does, and
 *  `setup.provider-refused` or `setup.provider-unreachable` when GitHub doesn't give the app
 */
export async function createApp(options: CreateAppOptions): Promise<GithubApp> {
  const { root, siteName, siteOrigin, endpoints, server } = options;
  const names = deriveNames(siteName);
  const existing = await readApp(root, endpoints.web);
  if (existing !== undefined) return existing;
  // GitHub gives the key once, so a trial write finds a folder or a disk that can't hold it beforehand.
  await writeAppKey(root, 'trial');
  await deleteAppKey(root);

  server.show({
    kind: 'start',
    slug: names.slug,
    repositoryUrl: `${endpoints.web}/new?name=${encodeURIComponent(names.repository)}&visibility=private`,
    appUrl: `${endpoints.web}/settings/apps/new?state=${server.state}`,
    manifest: JSON.stringify(buildManifest(names.app, siteOrigin, server.origin)),
  });
  const created = server.waitForCode(async (code) => {
    const app = await convertCode(code, options);
    return { app, next: `${endpoints.web}/apps/${app.appSlug}/installations/new` };
  });
  options.open(`${server.origin}/`);
  return created;
}

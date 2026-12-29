// cairn-cms: what a run of setup leaves in place, as one line for each thing, with how to remove it. The
// lines come from the run file and two facts it doesn't hold, so no step keeps a list of what it made. A
// name stands between `**` and a command between backticks, which the stopped and finished screens draw.
import { PROFILE } from './cloudflare/run.js';
import { APP_KEY_PATH } from './key-file.js';
import { deriveNames } from './names.js';
import type { RunFile } from './run-file.js';

/** What a run can leave on this computer, which the run file doesn't say. */
export interface LocalState {
  /** Whether the app's key file is on disk. */
  readonly keyFileExists: boolean;
  /** Whether setup's sign-in to Cloudflare still works. False for a token the person supplied. */
  readonly signedIn: boolean;
}

/** The names a run gave what it created. Undefined when the file can't say, since a failure still needs its list. */
function readNames({ answers }: RunFile): Partial<ReturnType<typeof deriveNames>> {
  try {
    return deriveNames(answers?.siteName ?? '');
  } catch {
    return {};
  }
}

/** Starts a line with a thing's kind and, when it is known, its name. */
function label(kind: string, name: string | undefined): string {
  return name === undefined ? `**${kind}**` : `**${kind}** ${name}`;
}

/** The lines for what a run created in Cloudflare, except the deploy token. */
function listCloudflare(run: RunFile): string[] {
  const { databaseId, deployed = false } = run.cloudflare ?? {};
  const names = readNames(run);
  const address = run.answers?.address;
  const lines: string[] = [];
  if (databaseId !== undefined) {
    // The run file records neither the bucket nor email. Setup makes both right after the database and
    // before the app, so an app proves them, even one the run no longer uses, and so does a deploy.
    const proven = deployed || run.github !== undefined || run.leftBehind !== undefined;
    const doubt = (action: string) => (proven ? '' : ` Setup might have stopped before ${action}.`);
    lines.push(
      `${label('Database', names.database ?? databaseId)}. It stores the list of people who can sign in. To remove it, go to D1 SQL database in the Cloudflare account.`,
      `${label('Storage bucket', names.bucket)}.${doubt('creating it')} It stores the site's media files. To remove it, go to R2 object storage in the Cloudflare account, empty the bucket, and then delete it.`,
      `${label('Email sending', address && `for ${address}`)}.${doubt('turning it on')} The site sends its sign-in links through it. To remove it, open ${address ?? 'the site'} under Email Sending in the Cloudflare account and select Remove Domain in its settings. Then delete its _dmarc record from the domain's DNS records.`,
    );
  }
  // The run file records a deploy only once it succeeds, and one that fails can leave its Worker behind. The
  // deploy follows the install, which an app the run no longer uses may have had.
  if (deployed || run.github?.installationId !== undefined || run.leftBehind !== undefined) {
    const about = deployed ? `It serves ${address ?? 'the site'}.` : 'Setup might have stopped before creating it.';
    lines.push(`${label('Worker', names.worker)}. ${about} To remove it, go to Workers & Pages in the Cloudflare account.`);
  }
  return lines;
}

/** The line for the app and its install. */
function listApp({ github = {} }: RunFile): string[] {
  const { appSlug, installationId, ownerLogin, repositoryName } = github;
  if (appSlug === undefined) return [];
  const installed =
    installationId === undefined || ownerLogin === undefined || repositoryName === undefined
      ? ''
      : `, installed on ${ownerLogin}/${repositoryName}. The site saves your edits through it`;
  return [`${label('GitHub App', appSlug)}${installed}. To remove it, go to github.com/settings/apps/${appSlug}.`];
}

/** The line for the deploy token. */
function listDeployToken(run: RunFile): string[] {
  if (run.deployToken === undefined) return [];
  const place = run.deployToken.stored
    ? 'It is stored in GitHub as the secret CLOUDFLARE_API_TOKEN.'
    : "It isn't stored in GitHub yet.";
  return [
    `${label('Deploy token', readNames(run).deployToken)}. ${place} It can change every Worker and database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account.`,
  ];
}

/**
 * Lists what a run left in place, one line for each thing, in the order setup creates them.
 * @returns no line when the run created nothing and left nothing on this computer
 */
export function leftInPlace(run: RunFile, { keyFileExists, signedIn }: LocalState): string[] {
  const lines = [
    ...listCloudflare(run),
    ...listApp(run),
    ...listDeployToken(run),
    ...(run.leftBehind ?? []).map(({ kind, name, link }) => `${label(kind, name)} is no longer used. Remove it at ${link}.`),
  ];
  if (keyFileExists) {
    lines.push(
      `The app's key is in ${APP_KEY_PATH}. Setup needs it to continue. To abandon this site, delete the file and the app.`,
    );
  }
  if (signedIn) {
    lines.push(`This computer is still signed in to Cloudflare. To sign out, run \`npx cf auth delete ${PROFILE}\`.`);
  }
  return lines;
}

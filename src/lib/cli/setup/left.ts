// cairn-cms: what a run of setup leaves in place, as one line for each thing, with how to remove it. The
// lines come from the run file and two facts it doesn't hold, so no step keeps a list of what it made. A
// name stands between `**` and a command between backticks, which the stopped and finished screens draw.
import { PROFILE } from './cloudflare/run.js';
import { APP_KEY_PATH } from './key-file.js';
import { deriveNames } from './names.js';
import type { AttentionId, RunFile } from './run-file.js';
import type { DeployOutcome } from './steps-deploy.js';

/** What a run can leave on this computer, which the run file doesn't say. */
export interface LocalState {
  /** Whether the app's key file is on disk. */
  readonly keyFileExists: boolean;
  /** Whether setup's sign-in to Cloudflare still works. False for a token the person supplied. */
  readonly signedIn: boolean;
}

/** The names a site's name gives what setup creates, for a screen that has to be drawn even for a name that gives none. */
export function readNames(siteName = ''): ReturnType<typeof deriveNames> | undefined {
  try {
    return deriveNames(siteName);
  } catch {
    return undefined;
  }
}

/** What a line adds when the run was cut short while setup created the thing. */
const MAYBE_CREATED = ' Setup might have stopped before creating it.';

/** Starts a line with a thing's kind and, when it is known, its name. */
function label(kind: string, name: string | undefined): string {
  return name === undefined ? `**${kind}**` : `**${kind}** ${name}`;
}

/** The lines for what a run created in Cloudflare, except the deploy token. */
function listCloudflare(run: RunFile): string[] {
  const { databaseId, databaseStarted = false, deployed = false } = run.cloudflare ?? {};
  const names = readNames(run.answers?.siteName);
  const address = run.answers?.address;
  const lines: string[] = [];
  const describeDatabase = (doubt: string) =>
    `${label('Database', names?.database ?? databaseId)}.${doubt} It stores the list of people who can sign in. To remove it, go to D1 SQL database in the Cloudflare account.`;
  if (databaseId === undefined && databaseStarted) lines.push(describeDatabase(MAYBE_CREATED));
  if (databaseId !== undefined) {
    // The run file records neither the bucket nor email. Setup makes both right after the database and
    // before the app, so an app proves them, even one the run no longer uses, and so does a deploy.
    const proven = deployed || run.github !== undefined || run.leftBehind !== undefined;
    const doubt = (action: string) => (proven ? '' : ` Setup might have stopped before ${action}.`);
    lines.push(
      describeDatabase(''),
      `${label('Storage bucket', names?.bucket)}.${doubt('creating it')} It stores the site's media files. To remove it, go to R2 object storage in the Cloudflare account, empty the bucket, and then delete it.`,
      `${label('Email sending', address && `for ${address}`)}.${doubt('turning it on')} The site sends its sign-in links through it. To remove it, open ${address ?? 'the site'} under Email Sending in the Cloudflare account and select Remove Domain in its settings. Then delete its _dmarc record from the domain's DNS records.`,
    );
  }
  // The run file records a deploy only once it succeeds, and one that fails can leave its Worker behind. The
  // deploy follows the install, which an app the run no longer uses may have had.
  if (deployed || run.github?.installationId !== undefined || run.leftBehind !== undefined) {
    const about = deployed ? `It serves ${address ?? 'the site'}.` : 'Setup might have stopped before creating it.';
    lines.push(`${label('Worker', names?.worker)}. ${about} To remove it, go to Workers & Pages in the Cloudflare account.`);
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
  const { id, stored } = run.deployToken;
  const unstored = id === undefined ? MAYBE_CREATED.trim() : "It isn't stored in GitHub yet.";
  const place = stored ? 'It is stored in GitHub as the secret CLOUDFLARE_API_TOKEN.' : unstored;
  return [
    `${label('Deploy token', readNames(run.answers?.siteName)?.deployToken)}. ${place} It can change every Worker and database in this Cloudflare account. To revoke it, delete it under API tokens in the Cloudflare account.`,
  ];
}

/** What the finished screen says for each thing that needs the owner. The two about a deploy get its link. */
const ATTENTION_LINES: Readonly<Record<AttentionId, string>> = {
  'workflow-failed': "GitHub's first deploy failed. The site is live from this computer's deploy. See {link}.",
  'workflow-slow': "GitHub's first deploy is still running. See {link}.",
  'mail-refused': "Cloudflare didn't accept the first mail.",
  'sign-out-failed': `Setup couldn't sign out of Cloudflare. Run \`npx cf auth delete ${PROFILE}\`.`,
  'key-file-kept': `Setup couldn't delete ${APP_KEY_PATH}. Delete the file yourself.`,
};

/** What a finished run learned that the run file doesn't hold. */
interface FinishedFacts extends DeployOutcome {
  /** Whether the run signed in to Cloudflare itself. */
  readonly hasSignIn: boolean;
}

/**
 * Lists what a finished run left in place, and what still needs the owner.
 * @param run - what the run learned
 * @param facts - what the run file doesn't say
 */
export function listFinished(run: RunFile, facts: FinishedFacts) {
  const { workflowLink, hasSignIn, signInLink } = facts;
  const attention = run.attention ?? [];
  const isKeyGone = !attention.includes('key-file-kept');
  const cleaned = [
    ...(isKeyGone ? ["deleted the app's key file"] : []),
    ...(hasSignIn && !attention.includes('sign-out-failed') ? ['signed out of Cloudflare'] : []),
  ];
  const writeAttention = (id: AttentionId): string => {
    const line = ATTENTION_LINES[id].replace('{link}', workflowLink);
    return id === 'mail-refused' && signInLink !== undefined ? `${line} Sign in with the link above.` : line;
  };
  const copy = isKeyGone ? ' The site keeps its own copy of the key.' : '';
  return {
    left: [...listDeployToken(run), ...listApp(run), ...(cleaned.length > 0 ? [`Setup ${cleaned.join(' and ')}.${copy}`] : [])],
    attention: [...attention.map(writeAttention), ...listLeftBehind(run)],
  };
}

/** The lines for what a run made and no longer uses. */
function listLeftBehind({ leftBehind = [] }: RunFile): string[] {
  return leftBehind.map(({ kind, name, link }) => `${label(kind, name)} is no longer used. Remove it at ${link}.`);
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
    ...listLeftBehind(run),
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

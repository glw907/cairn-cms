// cairn-cms: the names setup gives what it creates, all derived from the site's name.
import { CairnError } from '../../diagnostics/error.js';

/** GitHub's limit on an app's name. */
const APP_NAME_LENGTH = 34;
const SLUG_LENGTH = 40;

/** Cuts a name to a length, without leaving a hyphen at its end. */
function cutName(name: string, length: number): string {
  return name.slice(0, length).replace(/-$/, '');
}

/**
 * Derives every name setup uses from the site's name.
 * @throws CairnError `setup.inputs-invalid` when the name holds no letter from a to z and no digit
 */
export function deriveNames(siteName: string) {
  // Every provider takes these characters.
  const words = siteName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '');
  const slug = cutName(words, SLUG_LENGTH);
  if (slug === '') {
    throw new CairnError('setup.inputs-invalid', {
      message: 'siteName needs at least one letter from a to z or one digit. Setup uses it to name the repository and everything else it creates',
    });
  }
  return {
    slug,
    repository: slug,
    worker: slug,
    database: `${slug}-auth`,
    bucket: `${slug}-media`,
    app: cutName(slug.startsWith('cairn-') ? slug : `cairn-${slug}`, APP_NAME_LENGTH),
    deployToken: `cairn-deploy-${slug}`,
  };
}

/** The branch setup commits and pushes the site to, and the one the site's workflow deploys. */
export const SITE_BRANCH = 'main';

/** Something the owner does in the browser, under the id the event schema gives it. */
export interface Approval<Id extends string = string> {
  readonly waiting: Id;
  readonly sentence: string;
}

/** What the owner approves at GitHub, as a plan lists it and a run asks for it. */
export function describeApprovals({ repository, app }: Pick<ReturnType<typeof deriveNames>, 'repository' | 'app'>) {
  return {
    createRepository: { waiting: 'approve-create-repository', sentence: `On the page that opens, make the empty repository ${repository}.` },
    createApp: { waiting: 'approve-create-app', sentence: `On the same page, create the GitHub app ${app}.` },
    installApp: { waiting: 'approve-install-repo', sentence: `Install the app on ${repository} only.` },
  } as const satisfies Record<string, Approval>;
}

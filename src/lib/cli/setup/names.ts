// cairn-cms: the names setup gives what it creates, all derived from the site's name.
import { CairnError } from '../../diagnostics/error.js';

/** GitHub's limit on an app's name. */
const APP_NAME_LENGTH = 34;
const SLUG_LENGTH = 40;

/** What setup calls each thing it creates. */
export interface SetupNames {
  /** The site's name in the characters every provider takes. The others are built from it. */
  readonly slug: string;
  readonly repository: string;
  readonly worker: string;
  readonly database: string;
  readonly bucket: string;
  readonly app: string;
  readonly deployToken: string;
}

/** Cuts a name to a length, without leaving a hyphen at its end. */
function cutName(name: string, length: number): string {
  return name.slice(0, length).replace(/-$/, '');
}

/**
 * Derives every name setup uses from the site's name.
 * @throws CairnError `setup.inputs-invalid` when the name holds no letter from a to z and no digit
 */
export function deriveNames(siteName: string): SetupNames {
  const words = siteName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, '');
  const slug = cutName(words, SLUG_LENGTH);
  if (slug === '') {
    throw new CairnError('setup.inputs-invalid', {
      message: 'siteName needs at least one letter from a to z or one digit, since setup names what it creates after the site',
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

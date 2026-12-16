// cairn-cms: what a made site holds, as one table. Every file cairn writes into a site has a kind: a
// shell is a route or theme file `shellFor` writes, a generated file is a fixed text every site
// shares, and an owner's file is written once and then belongs to the site. The setup command, the
// showcase's equality test, and the repo's writer read this table, so they agree on what a made site
// is. The module is pure: it reads no file and runs no command.
import type { SiteRecord } from '../site/record.js';
import { GENERATED_FILES } from './generated.js';
import { shellFor, shellPaths } from './shell.js';

/**
 * How cairn treats a file of a made site: `shell` and `generated` files are rewritten whenever the
 * package changes them, and an `owner` file is written once and never again.
 */
export type SiteFileKind = 'owner' | 'shell' | 'generated';

/** One file of a made site. */
export interface SiteFile {
  /** The file's path from the site's root, with forward slashes. */
  readonly path: string;
  /** How cairn treats the file once the site exists. */
  readonly kind: SiteFileKind;
  /** The file's whole text. */
  readonly text: string;
}

/**
 * Every file cairn writes for a site, each path once: the shells `shellPaths` lists for the record's
 * theme, then the generated files every site shares.
 * @param record - the site's record, whose `theme` key picks the shells' views and theme files
 * @returns the files, shells first, in a fixed order
 */
export function siteFiles(record: Pick<SiteRecord, 'theme'>): SiteFile[] {
  const shells = shellPaths(record).map(
    (path): SiteFile => ({ path, kind: 'shell', text: shellFor(path, record) }),
  );
  const generated = [...GENERATED_FILES].map(([path, text]): SiteFile => ({ path, kind: 'generated', text }));
  return [...shells, ...generated];
}

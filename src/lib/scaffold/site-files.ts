// cairn-cms: what a made site holds, as one table. Every file cairn writes into a site has a kind: a
// shell is a route or theme file `shellFor` writes, a generated file is a fixed text every site
// shares, and an owner's file is written once and then belongs to the site. The setup command, the
// showcase's equality test, and the repo's writer read this table, so they agree on what a made site
// is. The module is pure: it reads no file and runs no command.
import type { SiteRecord } from '../site/record.js';
import { cloudflareConfig, type CloudflareResources } from './cloudflare.js';
import { GENERATED_FILES } from './generated.js';
import { ownerTexts } from './owner.js';
import { shellFeature, shellFor, shellPaths, type ShellOptions } from './shell.js';

/**
 * How cairn treats a file of a made site: `shell` and `generated` files are rewritten whenever the
 * package changes them, and an `owner` file is written once and never again.
 * @beta
 */
export type SiteFileKind = 'owner' | 'shell' | 'generated';

/** What every file of a made site carries. */
interface SiteFileBase {
  /** The file's path from the site's root, with forward slashes. */
  readonly path: string;
}

/**
 * One file of a made site. cairn writes most files from a text; a starter set's file is copied
 * from the installed package instead, since a set holds images as well as text.
 * @beta
 */
export type SiteFile =
  | (SiteFileBase & {
      /** How cairn treats the file once the site exists. */
      readonly kind: SiteFileKind;
      /** The file's whole text. */
      readonly text: string;
      /** The feature a shell belongs to, for one only a site that turns the feature on has. */
      readonly feature?: string;
      readonly source?: never;
    })
  | (SiteFileBase & {
      /** A copied file is the owner's from the start. */
      readonly kind: 'owner';
      /** The file's path inside the installed package, under `sets/<kind>/`, which the caller copies. */
      readonly source: string;
      readonly text?: never;
      readonly feature?: never;
    });

/**
 * What a site is made with beyond its record.
 * @beta
 */
export interface SiteFilesOptions {
  /**
   * The Cloudflare resources the setup tool created. With them, the files include
   * `cloudflare.config.ts`, and `package.json` gains the `migrate` script that names the auth database.
   */
  readonly resources?: CloudflareResources;
  /**
   * The package paths of the record's kind's starter set, each under `sets/<kind>/`. Each lands at
   * the same path under the site's root, over the owner's file there, and the set's own
   * `cairn-set.json` stays in the package.
   */
  readonly set?: readonly string[];
  /**
   * The views and parts the site took over, each by its file's stem, which each shell is written
   * with as `shellFor` writes it. The copies themselves are the site's, so none is listed.
   */
  readonly takenOver?: ShellOptions['takenOver'];
}

/** The file that describes a starter set, which the set keeps and a site never holds. */
const SET_MANIFEST = 'cairn-set.json';

/**
 * Every file cairn writes for a site, each path once: the shells `shellPaths` lists for the
 * record's theme and features, the generated files every site shares, then the owner's files and the starter
 * set's files.
 * @param record - the site's record, whose `theme` and `features` pick the shells and whose `kind` names the set
 * @param options - the Cloudflare resources, the starter set, and the names taken over, when the site has them
 * @returns the files, shells first, in a fixed order
 * @beta
 */
export function siteFiles(record: SiteRecord, options: SiteFilesOptions = {}): SiteFile[] {
  const shells = shellPaths(record).map((path): SiteFile => {
    const feature = shellFeature(path);
    const text = shellFor(path, record, { takenOver: options.takenOver });
    return { path, kind: 'shell', text, ...(feature !== undefined && { feature }) };
  });
  const generated = [...GENERATED_FILES].map(([path, text]): SiteFile => ({ path, kind: 'generated', text }));
  const owner = new Map<string, SiteFile>(
    ownerTexts(record, options.resources).map(([path, text]) => [path, { path, kind: 'owner', text }]),
  );
  if (options.resources !== undefined) {
    const text = cloudflareConfig(record, options.resources);
    owner.set('cloudflare.config.ts', { path: 'cloudflare.config.ts', kind: 'owner', text });
  }
  const rewritten = new Set([...shells, ...generated].map((file) => file.path));
  const prefix = `sets/${record.kind}/`;
  for (const source of options.set ?? []) {
    if (!source.startsWith(prefix)) throw new Error(`cairn: siteFiles takes set files only under ${prefix}, not ${source}`);
    const path = source.slice(prefix.length);
    if (path === SET_MANIFEST) continue;
    if (rewritten.has(path)) throw new Error(`cairn: siteFiles would lay a set file over the rewritten ${path}`);
    owner.set(path, { path, kind: 'owner', source });
  }
  return [...shells, ...generated, ...owner.values()];
}

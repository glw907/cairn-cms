// cairn-cms: which route files of a site answer an address. Two route files can answer one address
// from different folders, since a `(group)` folder adds nothing to it, and SvelteKit refuses to
// build a site that holds both. `cairn update` looks here before it writes a feature's route, and
// the Vite plugin looks here for the route of each feature the site turns on.
import { readdir } from 'node:fs/promises';
import { join, posix, sep } from 'node:path';

const ROUTES = 'src/routes';

/** A file that makes SvelteKit answer an address, as a layout or an error page doesn't. */
const ROUTE_FILE = /^\+(page|server)(@[^.]*)?(\.server)?\.(svelte|svx|md|js|ts)$/;

/**
 * The address a route file answers, such as `/tags/[tag]` for `src/routes/(site)/tags/[tag]/+page.svelte`.
 * @param path - the file, from the site's root, under `src/routes/`
 */
export function routeAddress(path: string): string {
  const folders = posix.relative(ROUTES, posix.dirname(path)).split('/');
  return `/${folders.filter((folder) => folder !== '' && !/^\(.*\)$/.test(folder)).join('/')}`;
}

/** Whether a path, from the site's root, is a file that answers an address. */
export function isRouteFile(path: string): boolean {
  return path.startsWith(`${ROUTES}/`) && ROUTE_FILE.test(posix.basename(path));
}

/** An address with each parameter's name dropped, since SvelteKit tells two routes apart without it. */
function addressKey(address: string): string {
  return address.replace(/\[(\.\.\.)?[^\]=]+/g, '[$1');
}

/**
 * Every route file of a site.
 * @param root - the site's root folder
 * @returns the paths from the root, with forward slashes, sorted; none for a site with no `src/routes`
 */
export async function readRouteFiles(root: string): Promise<string[]> {
  let names: string[];
  try {
    names = await readdir(join(root, ROUTES), { recursive: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  return names.map((name) => `${ROUTES}/${name.split(sep).join('/')}`).filter(isRouteFile).sort();
}

/**
 * The files among `paths` that answer an address, whatever they call its parameters.
 * @param paths - route files, as {@link readRouteFiles} lists them
 * @param address - an address, as {@link routeAddress} writes it
 */
export function filesAtAddress(paths: readonly string[], address: string): string[] {
  return paths.filter((path) => addressKey(routeAddress(path)) === addressKey(address));
}

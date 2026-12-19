import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { writeMadeSite } from '../../../scripts/lab/made-site.mjs';

const showcase = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const COPY_PREFIX = 'cairn-home-copy-';

/** The directory under a copy where the Cloudflare adapter writes the static files the Worker serves. */
const OUTPUT_SUBDIR = path.join('.cloudflare', 'output', 'v1', 'workers', 'default', 'assets');

/** The frozen route files a base-routes copy lays over its emitted routes. */
export const BASE_ROUTES_DIR = path.join(showcase, 'e2e', 'fixtures', 'home-base-routes');

/** The golden `/` of a copy with no `home` page, normalized by {@link normalizeBuildNoise}. */
export const HOME_GOLDEN_FILE = path.join(showcase, 'e2e', 'fixtures', 'home-golden', 'index.html');

/** The title the helper writes into `home.md`. */
export const HOME_TITLE = 'Welcome to the fixture site';

/** A post the helper writes, newest first. */
export interface FixturePost {
  /** The file name stem, which the dated routing reads as the post's date and slug. */
  stem: string;
  title: string;
  date: string;
  draft: boolean;
}

/**
 * The posts a copy holds unless `posts` is `false`: four published and one draft, newest first.
 * The draft is the newest, so a list that leaked it would show it first.
 */
export const FIXTURE_POSTS: readonly FixturePost[] = [
  {
    stem: '2026-10-05-the-unfinished-draft',
    title: 'The unfinished draft',
    date: '2026-10-05',
    draft: true,
  },
  {
    stem: '2026-10-04-the-fourth-report',
    title: 'The fourth report',
    date: '2026-10-04',
    draft: false,
  },
  {
    stem: '2026-10-03-the-third-report',
    title: 'The third report',
    date: '2026-10-03',
    draft: false,
  },
  {
    stem: '2026-10-02-the-second-report',
    title: 'The second report',
    date: '2026-10-02',
    draft: false,
  },
  {
    stem: '2026-10-01-the-first-report',
    title: 'The first report',
    date: '2026-10-01',
    draft: false,
  },
];

/** What a copy holds beyond a made site's routes and its `contact` page. */
export interface HomeCopyOptions {
  /** The markdown body of `src/content/pages/home.md`; absent writes no `home` page. */
  home?: string;
  /** Whether to write {@link FIXTURE_POSTS}; true when omitted. */
  posts?: boolean;
  /** Whether to lay the frozen routes from {@link BASE_ROUTES_DIR} over the site's shells. */
  baseRoutes?: boolean;
}

/** Lists every file under `dir`, as paths relative to it. */
async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)));
}

function postFile(post: FixturePost): string {
  const lines = ['---', `title: ${post.title}`, `date: ${post.date}`];
  if (post.draft) lines.push('draft: true');
  lines.push('---', `This is ${post.title.toLowerCase()}, written for the home page fixture.`, '');
  return lines.join('\n');
}

// WATCH: the scaffold still writes a Wrangler config and adapter 9's options, which the showcase's
// adapter 10 refuses. Delete this step once the scaffold writes `cloudflare.config.ts`.
/**
 * Converts a made site written for Wrangler to the Cloudflare config the showcase's adapter reads:
 * the adapter's options in `vite.config.ts`, and a `cloudflare.config.ts` with the same Worker name,
 * date, origin, and bindings as the `wrangler.jsonc` it replaces.
 * @throws When the made site's `vite.config.ts` no longer holds adapter 9's options.
 */
async function convertToCf(root: string): Promise<void> {
  const vitePath = path.join(root, 'vite.config.ts');
  const vite = await readFile(vitePath, 'utf8');
  const old = 'adapter({ platformProxy: { remoteBindings: false } })';
  if (!vite.includes(old)) throw new Error(`no adapter 9 options in ${vitePath}`);
  await writeFile(vitePath, vite.replace(old, 'adapter({ remoteBindings: false })'));

  const wranglerPath = path.join(root, 'wrangler.jsonc');
  const wrangler = JSON.parse(
    (await readFile(wranglerPath, 'utf8')).replace(/^\s*\/\/.*$/gm, ''),
  ) as {
    name: string;
    compatibility_date: string;
    d1_databases: { database_name: string }[];
    r2_buckets: { bucket_name: string }[];
    vars: { PUBLIC_ORIGIN: string };
  };
  const config = `import { bindings, defineConfig } from 'cf/config';

export default defineConfig({
  worker: {
    name: ${JSON.stringify(wrangler.name)},
    compatibilityDate: ${JSON.stringify(wrangler.compatibility_date)},
    assets: { notFoundHandling: 'none' },
    env: {
      PUBLIC_ORIGIN: bindings.text(${JSON.stringify(wrangler.vars.PUBLIC_ORIGIN)}),
      AUTH_DB: bindings.d1({
        name: ${JSON.stringify(wrangler.d1_databases[0].database_name)},
        id: '00000000-0000-4000-8000-000000000000',
      }),
      MEDIA_BUCKET: bindings.r2({ name: ${JSON.stringify(wrangler.r2_buckets[0].bucket_name)} }),
      EMAIL: bindings.sendEmail({}),
      ASSETS: bindings.assets(),
    },
  },
});
`;
  await writeFile(path.join(root, 'cloudflare.config.ts'), config);
  await rm(wranglerPath);
}

/**
 * Builds a made site the way a new site gets it, with content the helper owns, and returns the
 * build's static files (the ones the Worker serves). Starts no server.
 * @remarks
 * The copy is what `write-site --new` writes from the built package's `siteFiles`, with the
 * showcase's record and so Waymark's shells, plus the starter content and the showcase's site
 * config, with the showcase's `node_modules` symlinked in. The starter posts and the `about` and
 * `author` pages are removed: they link to one another, and the crawl fails on a dangling link. The
 * `contact` page stays. Copies share that one `node_modules`, so build them one after another. The
 * build runs under `TZ=UTC` and without `VITE_CAIRN_E2E` so that a capture and a later test build
 * the same thing. The engine's `dist` must be built.
 * Pass the returned directory to {@link removeCopy} when done.
 */
export async function buildHomeCopy(options: HomeCopyOptions = {}): Promise<string> {
  const { home, posts = true, baseRoutes = false } = options;
  const root = await mkdtemp(path.join(tmpdir(), COPY_PREFIX));
  try {
    writeMadeSite({ site: root });
    await convertToCf(root);
    await symlink(path.join(showcase, 'node_modules'), path.join(root, 'node_modules'));

    const content = path.join(root, 'src', 'content');
    await rm(path.join(content, 'posts'), { recursive: true, force: true });
    await rm(path.join(content, 'pages', 'about.md'), { force: true });
    await rm(path.join(content, 'pages', 'author.md'), { force: true });
    if (posts) {
      await mkdir(path.join(content, 'posts'));
      for (const post of FIXTURE_POSTS) {
        await writeFile(path.join(content, 'posts', `${post.stem}.md`), postFile(post));
      }
    }
    if (home !== undefined) {
      await writeFile(
        path.join(content, 'pages', 'home.md'),
        ['---', `title: ${HOME_TITLE}`, '---', home, ''].join('\n'),
      );
    }
    if (baseRoutes) {
      for (const rel of await walk(BASE_ROUTES_DIR)) {
        if (!rel.endsWith('.fixture')) continue;
        await cp(
          path.join(BASE_ROUTES_DIR, rel),
          path.join(root, 'src', 'routes', rel.slice(0, -'.fixture'.length)),
        );
      }
    }

    const env: NodeJS.ProcessEnv = { ...process.env, TZ: 'UTC' };
    delete env.VITE_CAIRN_E2E;
    const run = promisify(execFile);
    for (const script of ['cairn:manifest', 'build']) {
      await run('npm', ['run', script], { cwd: root, env, maxBuffer: 64 * 1024 * 1024 });
    }
    return path.join(root, OUTPUT_SUBDIR);
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}

/** The copy's site root, given the output directory {@link buildHomeCopy} returned. */
export function copyRoot(output: string): string {
  return path.resolve(output, path.relative(OUTPUT_SUBDIR, '.'));
}

/**
 * Deletes the copy whose output directory {@link buildHomeCopy} returned.
 * @throws When `output` is not a copy's output directory, so a wrong path never deletes a tree.
 */
export async function removeCopy(output: string): Promise<void> {
  const root = copyRoot(output);
  if (
    !path.basename(root).startsWith(COPY_PREFIX) ||
    path.relative(root, output) !== OUTPUT_SUBDIR
  ) {
    throw new Error(`not a home copy output directory: ${output}`);
  }
  await rm(root, { recursive: true, force: true });
}

/**
 * Replaces what two builds of the same tree differ in, so that two such builds compare equal byte
 * for byte.
 * @remarks
 * Four things vary: the content hash in a name under `/_app/immutable/`, the app `version`
 * string, the per-build `__sveltekit_<id>` global, and the hash-named comments Svelte writes for
 * head hydration. Each becomes a placeholder rather than being dropped, so a file's base name
 * (`ArticleView.HASH.css`) and every tag that names a file stay in place. The
 * `rel="modulepreload"` link lines are dropped whole: they are hints for the bundler's chunk
 * graph, which moves whenever any module the build reaches changes (a theme component, say),
 * while the page itself does not. The plain block markers `<!--[-->`, `<!--[-1-->`, `<!--]-->`,
 * and `<!---->` are dropped too: they are invisible hydration anchors, and wrapping markup in a
 * new `{#if}` branch adds or moves a pair without changing what renders. The numbered branch
 * markers `<!--[0-->` and `<!--[1-->` stay, since they record which branch rendered. The
 * `svelte-<hash>` scoping class in a `class` attribute becomes `svelte-HASH`: Svelte derives it
 * from the component's file path, so it changes when a component moves into the package while
 * the markup, the styles, and the page stay the same.
 */
export function normalizeBuildNoise(html: string): string {
  return html
    .replace(/^[ \t]*<link [^>\n]*rel="modulepreload"[^>\n]*>\r?\n/gm, '')
    .replace(
      /(_app\/immutable\/[a-z]+\/)(?:([^/"'.\s]+)\.)?[A-Za-z0-9_-]{6,12}\.(js|css)/g,
      (_match, dir: string, name: string | undefined, ext: string) =>
        `${dir}${name ? `${name}.` : ''}HASH.${ext}`,
    )
    .replace(/version: "\d+"/g, 'version: "VERSION"')
    .replace(/__sveltekit_[a-z0-9]+/g, '__sveltekit_ID')
    .replace(/<!--[a-z0-9]{5,}-->/g, '<!--HASH-->')
    .replace(/<!--(?:\[|\[-1|\]|)-->/g, '')
    .replace(/class="[^"]*"/g, (attr) => attr.replace(/\bsvelte-[a-z0-9]+\b/g, 'svelte-HASH'));
}

// The viewer's interactive mode: `vite dev` on the scratch site, a control server beside it, and a
// watcher that rebuilds the package when the theme directory changes. An edit to a token source
// reruns the tokens build first, so the generated sheets follow.
import { execFile, spawnSync } from 'node:child_process';
import { watch } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { COLOR_MODES } from '../color-modes.mjs';
import { layThemeDir } from '../roots.mjs';
import { renderControl } from './control.mjs';
import { catalogThemes, chooseOptions, composeSite, freePort, listRoutes, readManifest, resolveTheme, settles, startSite, writeOptions } from './site.mjs';

/** The quiet time after a theme edit before it is copied across. */
const DEBOUNCE_MS = 150;

/**
 * How long a pick waits for the restarted site to settle. The wait matches the dev server's start
 * limit rather than a fast machine's start.
 */
const PICK_SETTLE_MS = 180_000;

/**
 * The JSON endpoints the control server answers, keyed `"<METHOD> <path>"`. Another module adds a
 * handler here, as the theme check's action does, with no change to the server below.
 * @typedef {Record<string, (context: ViewerContext, body: Record<string, string>) => unknown | Promise<unknown>>} EndpointRegistry
 */

/**
 * What a handler can read and change.
 * @typedef {object} ViewerContext
 * @property {string} root the repository root
 * @property {string} siteDir the scratch site
 * @property {import('./site.mjs').ThemeRef} theme the loaded theme
 * @property {Record<string, string>} options
 * @property {string} mode
 */

/**
 * Start interactive mode.
 * @param {object} request
 * @param {string} request.root the repository root
 * @param {string} [request.theme] a catalog id or a theme directory
 * @param {EndpointRegistry} [request.endpoints] extra JSON endpoints
 * @returns {Promise<{ controlUrl: string, siteUrl: string, stop: () => void }>}
 */
export async function startInteractive({ root, theme, endpoints = {} }) {
  const extra = resolveTheme(theme);
  const site = composeSite({ root, themeDir: extra.dir });

  /** @type {ViewerContext & { error?: string }} */
  const context = { root, siteDir: site.dir, theme: extra, options: {}, mode: 'light' };
  /** @type {import('node:fs').FSWatcher | undefined} */
  let watcher;
  /** @type {Set<string>} */
  let pending = new Set();
  /** @type {NodeJS.Timeout | undefined} */
  let timer;

  /** Write the options sheet for the current choices. */
  const writeSheet = () => writeOptions(site.dir, context.theme.dir, context.options, context.mode);

  /** Load a theme: write its shells unless the site already draws it, reset its options to the defaults, and watch its directory. */
  const load = (/** @type {import('./site.mjs').ThemeRef} */ ref, write = true) => {
    if (write) layThemeDir(site.dir, ref.dir);
    const manifest = readManifest(ref.dir);
    context.theme = ref;
    context.options = chooseOptions(manifest);
    context.mode = context.mode in COLOR_MODES ? context.mode : COLOR_MODES.light;
    writeSheet();
    // A sync still pending from the last theme would run against this one: it would rebuild the
    // package again while Vite reloads, and a pending token edit would rebuild this theme's tokens in place.
    watcher?.close();
    clearTimeout(timer);
    pending = new Set();
    watcher = watch(ref.dir, { recursive: true }, (_event, name) => {
      if (name) pending.add(name.split(path.sep).join('/'));
      clearTimeout(timer);
      timer = setTimeout(sync, DEBOUNCE_MS);
    });
  };

  /** Carry a batch of theme edits to the scratch site, rebuilding the tokens first when a source changed. */
  const sync = () => {
    const changed = [...pending];
    pending = new Set();
    context.error = undefined;
    const themeDir = context.theme.dir;
    if (changed.some((name) => name === 'tokens/tokens.json' || name === 'tokens/resolver.json')) {
      const built = spawnSync(process.execPath, [path.join(root, 'scripts/theme/build-tokens.mjs'), themeDir], { encoding: 'utf8' });
      if (built.status !== 0) {
        context.error = `The tokens build failed: ${built.stderr || built.stdout}`;
        return;
      }
    }
    // The theme reaches the site through its shells, which import the built package, so an edit
    // reaches the site through a rebuilt package.
    const packaged = spawnSync('npm', ['run', 'package'], { cwd: root, encoding: 'utf8' });
    if (packaged.status !== 0) {
      context.error = `The package build failed: ${packaged.stderr || packaged.stdout}`;
      return;
    }
    try {
      writeSheet();
    } catch (error) {
      context.error = error instanceof Error ? error.message : String(error);
    }
  };

  // The shells composeSite wrote already draw the theme, and Vite starts after the options sheet is
  // written, so the server never sees the initial files change under it.
  load(extra, false);
  let dev = await startSite(site.dir, 'dev', 'THEME_VIEWER_SITE_PORT');
  const sitePort = Number(new URL(dev.url).port);

  /** @returns {import('./control.mjs').ViewState} */
  const state = () => {
    const manifest = readManifest(context.theme.dir);
    const themes = catalogThemes();
    if (!themes.some((t) => t.id === context.theme.id)) themes.push(context.theme);
    return {
      themes: themes.map((t) => ({ id: t.id, name: t.name })),
      theme: { id: manifest.id, name: manifest.name, options: manifest.options ?? [], modes: Object.keys(COLOR_MODES) },
      options: context.options,
      mode: context.mode,
      routes: listRoutes(site.dir),
      siteUrl: dev.url,
      error: context.error,
    };
  };

  /** @type {EndpointRegistry} */
  const registry = {
    'GET /api/state': () => state(),
    // The theme check on the loaded theme. A `rules` field limits the run; the answer is the check's
    // `--json` document. It runs as a child process: the audit and render rules make showcase copies,
    // and a copy made in this process would delete the scratch site this viewer is serving. The check
    // exits 1 on a failing verdict, which is a valid answer.
    'POST /api/check': async (ctx, body) => {
      const args = [path.join(ctx.root, 'scripts/theme/check.mjs'), ctx.theme.dir, '--json'];
      if (body.rules) args.push('--rules', body.rules);
      const result = await new Promise((done) => {
        execFile(process.execPath, args, { maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => done({ error, stdout, stderr }));
      });
      try {
        return JSON.parse(result.stdout);
      } catch {
        throw new Error(`the check did not answer: ${result.stderr || result.error?.message || 'no output'}`);
      }
    },
    ...endpoints,
  };

  /** The form actions: each changes the loaded theme's choices, then the page reloads. */
  const actions = {
    '/api/theme': async (/** @type {Record<string, string>} */ body) => {
      const themes = catalogThemes();
      if (!themes.some((t) => t.id === extra.id)) themes.push(extra);
      const found = themes.find((t) => t.id === body.theme);
      if (!found) throw new Error(`no theme "${body.theme}"`);
      // A pick swaps every view the site draws. Reloaded in place, that graph can outlast Vite's
      // 60-second module fetch on a loaded machine, after which the site answers 500 for good, so
      // the pick writes the shells with the server stopped and starts a fresh one on the same port.
      await dev.stop();
      load(found);
      dev = await startSite(site.dir, 'dev', 'THEME_VIEWER_SITE_PORT', sitePort);
      // The page reloads only once the site has settled. A failure carries the dev server's output,
      // which names the error the site's own 500 page hides.
      const result = await settles(dev.url, PICK_SETTLE_MS);
      if (!result.settled) {
        throw new Error(
          `the site did not settle within ${PICK_SETTLE_MS / 1000}s after the theme's shells were written; its last answer was ` +
            `${result.last.status}: ${result.last.body.slice(0, 2000)}\nThe dev server's last output:\n${dev.output().slice(-4000)}`,
        );
      }
    },
    '/api/option': (/** @type {Record<string, string>} */ body) => {
      context.options = chooseOptions(readManifest(context.theme.dir), { ...context.options, [body.key]: body.value });
      writeSheet();
    },
    '/api/mode': (/** @type {Record<string, string>} */ body) => {
      if (!(body.mode in COLOR_MODES)) throw new Error(`no color mode "${body.mode}"`);
      context.mode = body.mode;
      writeSheet();
    },
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    try {
      const body = req.method === 'POST' ? Object.fromEntries(new URLSearchParams(await readBody(req))) : {};
      const handler = registry[`${req.method} ${url.pathname}`];
      if (handler) {
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify(await handler(context, body)));
      } else if (req.method === 'POST' && url.pathname in actions) {
        await actions[/** @type {keyof typeof actions} */ (url.pathname)](body);
        res.statusCode = 303;
        res.setHeader('location', `/?page=${encodeURIComponent(body.page ?? '/')}&width=${body.width ?? 1440}`);
        res.end();
      } else if (req.method === 'GET' && url.pathname === '/') {
        const width = Number(url.searchParams.get('width')) || 1440;
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.end(renderControl(state(), { page: url.searchParams.get('page') ?? '/', width }));
      } else {
        res.statusCode = 404;
        res.end('not found');
      }
    } catch (error) {
      res.statusCode = 500;
      res.end(error instanceof Error ? error.message : String(error));
    }
  });
  const port = await freePort('THEME_VIEWER_PORT');
  await new Promise((done) => server.listen(port, '127.0.0.1', () => done(undefined)));

  return {
    controlUrl: `http://127.0.0.1:${port}`,
    siteUrl: dev.url,
    stop: () => {
      watcher?.close();
      server.close();
      dev.stop();
      site.remove();
    },
  };
}

/**
 * Read a request's body as text.
 * @param {http.IncomingMessage} req
 * @returns {Promise<string>}
 */
async function readBody(req) {
  let text = '';
  for await (const chunk of req) text += chunk;
  return text;
}

// The admin nav-editing routes: the load and save for each declared menu, one route per menu at
// /admin/nav/<name>, which the admin catch-all calls. A factory closes
// over the composed runtime, mirroring createContentRoutesInternal, so the read and
// commit paths are unit-testable against a fetch double riding the event's locals.cairnBackend seam.
import { redirect, error, fail, type ActionFailure } from '@sveltejs/kit';
import { log } from '../log/emit.js';
import { parseSiteConfig, readMenu, validateNavTree, setMenu, type NavNode } from '../nav/site-config.js';
import { CairnError } from '../diagnostics/error.js';
import { resolvePermalink } from '../content/url-policy.js';
import { requireEditor, requireEngineAccess } from './guard.js';
import { commitFailure } from './commit-log.js';
import {
  COMMIT_RACE_MESSAGE,
  staleSectionRefusal,
  UNREAD_SECTION_VERSION,
  postedVersionIsCurrent,
  siteConfigSectionVersion,
} from './content-routes-settings.js';
import type { ContentFormFailure } from './content-routes-shared.js';
import type { CairnRuntime } from '../site/types.js';
import type { NavLayout } from '../site/nav-layout.js';
import type { Backend } from '../github/backend.js';
import type { CairnEvent } from './types.js';
import { env } from './workers-env.js';

/**
 * One page option for the URL picker datalist. Module-internal (its export was retired, a
 * sanctioned NavIcon-class leak); a consumer reads it structurally as
 * `NavData['pages'][number]`.
 */
interface NavPageOption {
  label: string;
  url: string;
}

/**
 * The nav editor's load data: the menu meta, the current tree, page options, and flags.
 * @public
 */
export interface NavData {
  menu: { name: string; label: string; maxDepth: number };
  tree: NavNode[];
  pages: NavPageOption[];
  /**
   * The committed menu's version, which the screen posts back as the hidden `version` field so a
   *  save made against an older menu refuses. A change to another menu or section leaves it as is.
   */
  version: string;
  saved: boolean;
}

/**
 * The bag `createNavRoutes` takes, so the factory shares one shape with every other route
 *  factory and a later member has a home beside `runtime`.
 * @beta
 */
export interface NavRoutesConfig {
  /** The composed runtime the nav routes close over: the site's menus, roles, and backend. */
  runtime: CairnRuntime;
}

/** The relabel a navLayout gives its `nav` reference, top-level or inside a section, or undefined. */
function navScreenRelabel(layout: NavLayout | undefined): string | undefined {
  for (const node of layout ?? []) {
    const refs = 'children' in node ? node.children : [node];
    for (const ref of refs) if ('screen' in ref && ref.screen === 'nav') return ref.label;
  }
  return undefined;
}

/**
 * Build the nav editor's load and save functions, closed over `config.runtime`.
 * @beta
 */
export function createNavRoutes(config: NavRoutesConfig): NavRoutes {
  const { runtime } = config;
  // A one-menu site's navLayout relabel names the sidebar link, so the screen takes the same name.
  // Validation refuses a relabel when two or more menus are declared.
  const relabel = runtime.navMenus.length === 1 ? navScreenRelabel(runtime.navLayout) : undefined;
  /**
   * Resolve the live content backend for one request: the dev double's `event.locals.cairnBackend`,
   *  else the production `runtime.backend.connect(env)`. A test rides the same `locals.cairnBackend`
   *  seam the dev double uses, so the read and commit paths run with no real token mint.
   */
  function resolveBackend(event: CairnEvent): Backend {
    return event.locals.cairnBackend ?? runtime.backend.connect(env);
  }

  /** List page-like concepts (routable, not dated) for the URL picker. Best-effort per concept. */
  async function pageOptions(backend: Backend): Promise<NavPageOption[]> {
    const pageConcepts = runtime.concepts.filter((c) => c.routing.routable && !c.routing.dated);
    const lists = await Promise.all(
      pageConcepts.map(async (c) => {
        try {
          const files = await backend.readEntries(c.dir, backend.defaultBranch);
          // An undated entry's slug is its id, so its permalink needs no date.
          return files.map((f): NavPageOption => ({ label: f.id, url: resolvePermalink(c, { id: f.id, slug: f.id }) }));
        } catch {
          return [];
        }
      }),
    );
    return lists.flat();
  }

  /**
   * Resolve the declared menu a request names. The caller runs this after the access check, so a
   *  role without `nav` gets 403 for every address, declared or not.
   */
  function findMenu(menuName: string) {
    const found = runtime.navMenus.find((m) => m.menuName === menuName);
    if (!found) throw error(404, 'Not found');
    return found;
  }

  /** Load one menu's editor. A missing or unparsable config degrades to an empty tree so it still opens. */
  async function navLoad(event: CairnEvent, menuName: string): Promise<NavData> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'nav');
    const navMenu = findMenu(menuName);
    const maxDepth = navMenu.maxDepth ?? 2;
    const menu = { name: navMenu.menuName, label: relabel ?? navMenu.label, maxDepth };

    const backend = resolveBackend(event);

    let tree: NavNode[] = [];
    let raw: string | null = null;
    let version = UNREAD_SECTION_VERSION;
    try {
      raw = await backend.readFile(runtime.siteConfigPath, backend.defaultBranch);
      // An absent file degrades to an empty tree like an unreadable one, but a site still on the
      // pre-src/site layout would otherwise lose its menu with no trace.
      if (raw === null) log.warn('config.missing', { scope: 'nav', path: runtime.siteConfigPath });
      version = await siteConfigSectionVersion(raw, { menu: navMenu.menuName });
    } catch {
      // An unreadable config degrades to an empty tree; a save refuses until the file exists and the
      // screen is reloaded, since the unread version matches nothing.
      raw = null;
    }
    if (raw !== null) {
      try {
        tree = readMenu(parseSiteConfig(raw), navMenu.menuName, maxDepth);
      } catch (err) {
        // A malformed config keeps the same degrade (the nav page failing closed would be worse
        // for the editor), but the swallow names the operator fault in the log.
        log.error('config.invalid', {
          scope: 'nav',
          conditionId: 'config.site-config-invalid',
          error: String(err),
        });
        tree = [];
      }
    }

    return {
      menu,
      tree,
      pages: await pageOptions(backend),
      version,
      saved: event.url.searchParams.get('saved') === '1',
    };
  }

  /**
   * Save one menu's tree: validate, then read-modify-commit that menu with the session editor as
   *  author. Refuses `fail(400)` on an invalid posted tree, and `fail(409)` when the posted `version`
   *  names an older copy of this menu or another commit moved the config's head during the save. The nav view shares the edit view's `save` action, so
   *  a refusal is a {@link ContentFormFailure}.
   */
  async function navSaveAction(event: CairnEvent, menuName: string): Promise<ActionFailure<ContentFormFailure>> {
    const editor = requireEditor(event);
    requireEngineAccess(runtime.access, editor, 'nav');
    const navMenu = findMenu(menuName);
    const maxDepth = navMenu.maxDepth ?? 2;

    const form = await event.request.formData();
    let tree: NavNode[];
    try {
      tree = validateNavTree(JSON.parse(String(form.get('tree') ?? '[]')), maxDepth);
    } catch (err) {
      // A SyntaxError from JSON.parse embeds a snippet of the posted string in its message
      // (V8's diagnostic), so it gets fixed, generic copy rather than reflecting posted-body
      // content into the alert. A validation refusal's `detail` is an engine-authored fixed string,
      // safe to surface directly, and the editor reads it without the developer-facing remedy.
      if (err instanceof SyntaxError) {
        return fail(400, { error: 'That navigation could not be read. Reload and try again.' } satisfies ContentFormFailure);
      }
      const message = err instanceof CairnError ? err.detail : 'Invalid navigation';
      return fail(400, { error: message } satisfies ContentFormFailure);
    }

    const backend = resolveBackend(event);
    // Read the head BEFORE the content, so this expectedHead is at-or-before the bytes the commit
    // merges. The nav write lands on the default branch and triggers a deploy, so it is fail-closed:
    // a concurrent commit to the config moves the head off this value and the commit throws a
    // conflict, answered below with the save-again copy rather than a silent last-writer-wins. A
    // change made to this menu since the screen loaded is the posted version's job.
    const head = await backend.branchHead(backend.defaultBranch);
    const raw = await backend.readFile(runtime.siteConfigPath, backend.defaultBranch);
    if (raw === null) throw error(404, 'Site config not found');
    const commitFields = { scope: 'nav' as const, id: 'site-config', editor: editor.email };
    if (!(await postedVersionIsCurrent(form, raw, { menu: navMenu.menuName }))) {
      return staleSectionRefusal(form, commitFields);
    }

    try {
      await backend.commit(
        backend.defaultBranch,
        [{ path: runtime.siteConfigPath, content: setMenu(raw, navMenu.menuName, tree) }],
        { name: editor.displayName, email: editor.email },
        `Update the ${navMenu.menuName} menu`,
        head ?? undefined,
      );
      log.info('commit.succeeded', commitFields);
    } catch (err) {
      return commitFailure(commitFields, err, { error: COMMIT_RACE_MESSAGE } satisfies ContentFormFailure);
    }

    throw redirect(303, `/admin/nav/${encodeURIComponent(navMenu.menuName)}?saved=1`);
  }

  return { navLoad, navSaveAction };
}

/**
 * What `createNavRoutes` returns: the nav editor's load and save functions, each taking the declared menu's name.
 * @beta
 */
export interface NavRoutes {
  navLoad: (event: CairnEvent, menuName: string) => Promise<NavData>;
  navSaveAction: (event: CairnEvent, menuName: string) => Promise<ActionFailure<ContentFormFailure>>;
}

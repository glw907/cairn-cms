// cairn-cms: the site layer's contract. A site implements `CairnAdapter` at
// `src/lib/cairn.config.ts`, declaring its backend repo, the content concepts it enables, its
// magic-link sender, and a design-accurate `render`; `composeRuntime` folds it into the
// `CairnRuntime` the engine serves from. The engine never hard-codes a concept, directory, or field;
// it reads them from the adapter.
import type { BlockDef } from '../render/registry.js';
import type { RenderInput } from '../render/pipeline.js';
import type { IconSet } from '../render/glyph.js';
import type { IslandRegistry } from '../islands/types.js';
import type { BackendProvider } from '../github/backend.js';
import type { RolesDeclaration } from '../auth/roles.js';
import type { AccessMap } from '../auth/access.js';
import type { ResolvedMediaConfig } from '../media/config.js';
import type { TidyConfig, VocabularyEntry } from '../nav/site-config.js';
import type {
  AiPosture,
  ConceptConfig,
  ConceptDescriptor,
  MediaConfig,
  NavMenuConfig,
  PreviewConfig,
  SenderConfig,
} from '../content/types.js';
import type { NavLayout } from './nav-layout.js';
import type { PublishActionEntry } from './publish-actions.js';

/**
 * The site's one renderer (design decision 4): the editor preview and every public page call it.
 *  Entry-aware so a custom renderer can vary output by concept or frontmatter; the default reads only
 *  `body` plus the resolvers. `resolveLink` rewrites cairn: links to live permalinks (the build passes a
 *  site-resolver-backed resolver, the preview a manifest-backed one); `resolveMedia` resolves media:
 *  references the same way. `resolveFragment` resolves an `::include` directive's fragment id to its
 *  raw markdown body, the same way; a site's render need not read it unless it wants to vary
 *  fragment resolution. `concept` and `frontmatter` carry the entry's context for an entry render and
 *  are absent for the standalone component-insert preview. The render must forward `resolveFragment`
 *  beside `resolveLink` and `resolveMedia`: one that drops it publishes each `::include` as literal text
 *  with no error.
 * @public
 */
export type SiteRender = (input: RenderInput) => Promise<string>;

/**
 * The single seam the engine consumes. A site implements this at `src/lib/cairn.config.ts`, in six
 * subsystem groups: the content concepts, the commit backend, the magic-link sender, the
 * render subsystem, the optional media stack, and the admin-experience knobs. The internal manifest
 * and dictionary paths are not here; `composeRuntime` defaults them by convention.
 * @public
 */
export interface CairnAdapter {
  /** The site's concepts, keyed by id. Posts and pages are the documented defaults; a site may add more. */
  content: Record<string, ConceptConfig>;
  /**
   * The site's role vocabulary, from `defineRoles({ ... })`. Absent, a site gets the implicit
   *  `{ owner: 'owner', editor: 'editor' }` pair with no behavior change. Maps the site's role
   *  names onto the engine's three capability levels; the guard and the editors routes read it
   *  through the composed runtime.
   */
  roles?: RolesDeclaration;
  /**
   * The site's declared access map, from `defineAccess({ ... })`. Absent, every engine screen and
   *  `requireAccess` call keeps today's any-editor-capability behavior. Re-validated at composition
   *  (`createContentRoutesContext`) against the site's real concepts and engine-route table, the same
   *  split the engine's internal nav-layout validation uses.
   */
  access?: AccessMap;
  /** The commit backend provider, from `createGithubApp({ ... })` (the GitHub App today). */
  backend: BackendProvider;
  /** The magic-link sender. */
  email: SenderConfig;
  /** The render subsystem: the one renderer, its directive vocabulary, and its icons. */
  rendering: {
    /**
     * The one renderer the editor preview and every public page call (design decision 4). `resolveLink`
     *  rewrites cairn: links to live permalinks; the build passes a site-resolver-backed one, the
     *  preview a manifest one. `resolveMedia` resolves media: references the same way.
     */
    render: SiteRender;
    /** The site's blocks, each from `defineBlock`; the insert palette and the manifest derive from them (seam 3). */
    blocks?: readonly BlockDef[];
    /** The site's glyph name to SVG path-data map, for the admin icon picker and the renderer. */
    icons?: IconSet;
    /**
     * The live Svelte components for hydrated directives, keyed by directive name.
     *  Every block whose {@link BlockDef.hydrate} is set needs an entry here, and every entry
     *  needs a matching `hydrate` block; `defineAdapter` checks both. The engine reads this
     *  registry for that check only: the site's root layout owns the gate that imports the island
     *  client runtime and the map it passes to `hydrateIslands`, and a name missing from that map
     *  mounts nothing, with no error.
     */
    islands?: IslandRegistry;
  };
  /** R2-backed media (seam 4): the bucket binding. Absent leaves media off. */
  media?: MediaConfig;
  /**
   * The site's stated stance toward AI training crawlers. Absent (the default) emits nothing: the
   *  engine states no posture the site did not declare. See {@link AiPosture} for what each value
   *  emits and why declining is a request, not enforcement.
   */
  aiPosture?: AiPosture;
  /** Admin-experience knobs: the preview frame, the nav menu, and the editor support contact. */
  editor?: {
    /**
     * The live site's content styling for the preview frame. The admin's chrome isolation keeps
     *  the site's CSS out of the admin document, so the preview frame links these instead.
     */
    preview?: PreviewConfig;
    /**
     * The menus in the site-config YAML the admin edits, each at `/admin/nav/<menuName>`, in
     *  sidebar order. At most 8, each with its own `menuName`.
     */
    nav?: NavMenuConfig[];
    /**
     * Optional contact a stuck editor is pointed to from the in-admin help (an email address, a URL,
     *  or a name and instruction). Unset, `composeRuntime` defaults it to cairn's hosted help
     *  (`https://cairn.pub/help`); an explicit value overrides that default and wins. An explicitly
     *  empty string (`''`) passes through untouched, since the default only covers the nullish case,
     *  and the Help home then renders no hand-off, the same self-serve state as an unset value would
     *  have been before the default existed.
     */
    supportContact?: string;
    /**
     * The whole sidebar, arranged as one ordered tree mixing the engine's screens with the
     *  site's entries (a concept id or a fixed utility-screen name as an engine reference, a
     *  developer's labeled `/admin/` link, or a one-level section of either). Absent leaves the
     *  sidebar to the default arrangement (today's built-in shape). `defineAdapter` keys each
     *  `screen` to the adapter's concepts and the engine's screens.
     */
    navLayout?: NavLayout;
    /**
     * Next-step links rendered on the publish-success moment (the `navLayout` site-entry grammar
     *  applied to after a publish): a plain-data `{label, href}` list, `href` a template string
     *  substituted with the published entry's concept and id, filterable to specific concepts. The
     *  engine validates each entry when it composes, so a blank field, a duplicate label, or an
     *  unknown concept fails at server start, and in `vite build` too, since SvelteKit's build
     *  analysis loads every route's server module. The links follow a single publish only: Publish
     *  all returns to the concept list, whose confirmation renders none. Absent renders the
     *  publish-success moment with no links.
     */
    publishActions?: PublishActionEntry[];
  };
}

/**
 * The composed runtime the engine serves from. The single aggregation point (`composeRuntime`)
 * folds the adapter into this shape.
 * @public
 */
export interface CairnRuntime {
  siteName: string;
  concepts: ConceptDescriptor[];
  /**
   * The site's declared role vocabulary, carried through from the adapter by `composeRuntime`.
   *  Absent, the guard and the editors routes resolve every session against the implicit
   *  owner/editor pair.
   */
  roles?: RolesDeclaration;
  /**
   * The site's declared access map, carried through from the adapter by `composeRuntime`. Absent,
   *  every engine screen and `requireAccess` call keeps today's any-editor-capability behavior.
   */
  access?: AccessMap;
  /** The commit backend provider, carried through from the adapter by `composeRuntime`. */
  backend: BackendProvider;
  /** The sender config passed through from the adapter; the magic-link email reads it. */
  email: SenderConfig;
  /** The support contact passed through from the adapter; the in-admin help reads it. Optional. */
  supportContact?: string;
  manifestPath: string;
  /** The repo-relative path to the committed media manifest, defaulted in composeRuntime. */
  mediaManifestPath: string;
  /**
   * The repo-relative path to the committed personal dictionary file (one word per line, sorted),
   *  set in composeRuntime under the same `.cairn/` content root the manifests use. The edit load
   *  reads it and threads its words onto EditData; the dictionaryAdd action reads, merges, and
   *  commits it.
   */
  dictionaryPath: string;
  /**
   * The adapter's media config resolved once at compose: `{ enabled: false }` for a no-media site,
   *  otherwise `{ enabled: true, bucketBinding }` for the upload, storage, delivery, and resolver paths.
   */
  media: ResolvedMediaConfig;
  /** The adapter's `editor.nav` menus in declared order, empty when it declares none. */
  navMenus: NavMenuConfig[];
  /**
   * The repo-relative path of the site-config YAML the nav editor, Settings, and Tags read and
   *  write, fixed at compose to the scaffold's `src/site/site.config.yaml`.
   */
  siteConfigPath: string;
  /**
   * The raw navLayout config, passed through from the adapter unvalidated (validation needs
   *  parseAdminPath, a sveltekit symbol, so it runs at admin construction, not here, checking
   *  screen ids and roles against the site's real concepts and vocabulary). Optional.
   */
  navLayout?: NavLayout;
  /**
   * The raw publish-actions config, passed through from the adapter unvalidated (validation runs
   *  at admin construction, the same as `navLayout`, since it checks each entry's `concepts` filter
   *  against the site's real concepts). Optional.
   */
  publishActions?: PublishActionEntry[];
  /** The live site's content styling for the preview frame; passed through from the adapter. */
  preview?: PreviewConfig;
  /**
   * The editor tidy (LLM copy-edit) settings, passed through from the site config. Optional on the
   *  runtime so a hand-built runtime need not set it; composeRuntime threads it from
   *  `siteConfig.tidy`. The tidy action reads `enabled` and `model` at call time, and builds its prompt
   *  from `conventions`. Absent (or `enabled` false) means tidy is off, and the action refuses with a
   *  fail(503) before any model call.
   */
  tidy?: TidyConfig;
  /**
   * The editor-owned tag vocabulary, validated and threaded from the site config's `vocabulary` key.
   *  Always present (empty when the config omits the key), so the taxonomy enforcement seam reads it
   *  the same deployed-snapshot way it reads {@link tidy}, with no per-request config read. Empty means
   *  the taxonomy field stays the open creatable multiselect: enforcement is opt-in.
   */
  vocabulary: VocabularyEntry[];
}

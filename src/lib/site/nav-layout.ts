// cairn-cms: the navLayout grammar a site declares on its adapter: the node shapes, the bundled icon
// names, and the engine's screen ids. Plain data and types only; `sveltekit/admin-nav.ts` validates
// a declared tree and resolves it for the shell.

/**
 * The bundled Lucide icon names a navLayout site entry, or a navLayout engine ref's {@link
 *  NavLayoutEngineRef.icon} override, may use. Aligns with ADMIN_NAV_ICONS (its `Record<NavIcon, ...>`
 *  type pins the two against drift): stays an allowlist rather than the whole Lucide catalog, so the
 *  bundle stays bounded.
 */
export const ADMIN_NAV_ICON_NAMES = [
  'anchor',
  'banknote',
  'bell',
  'calendar',
  'clipboard-list',
  'file-pen',
  'files',
  'graduation-cap',
  'image',
  'inbox',
  'key-round',
  'life-buoy',
  'list',
  'list-ordered',
  'mail',
  'megaphone',
  'menu',
  'package',
  'puzzle',
  'send',
  'settings',
  'shield-check',
  'table',
  'tags',
  'users',
  'users-round',
  'wrench',
] as const;

/**
 * One of the bundled custom-nav icon names. A name outside this list, on a site entry or an engine
 *  reference's `icon`, throws when `createCairnAdmin` validates the
 *  declared `navLayout`, not when the runtime composes.
 * @public
 */
export type NavIcon = (typeof ADMIN_NAV_ICON_NAMES)[number];

/**
 * A site's nav entry inside a navLayout tree: a labeled, iconed link to one of its `/admin/` routes.
 * @public
 */
export interface NavLayoutEntry {
  /** The link's text in the sidebar. */
  label: string;
  /** One of the bundled nav icon names. */
  icon: NavIcon;
  /**
   * The link's target, a site route under `/admin/` that no built-in view claims; a colliding href
   *  throws at validation, naming the built-in view.
   */
  href: string;
}

/** The engine's fixed admin screens, each a navLayout reference target beyond a concept id. */
export const ENGINE_SCREEN_IDS = ['media', 'vocabulary', 'nav', 'settings', 'editors', 'help'] as const;

/**
 * One of the engine's admin screens, or a site's concept id. The six literals autocomplete
 *  in an editor while a dynamic concept id, not knowable at the type level, stays assignable; the
 *  engine validates a declared layout against a site's declared concepts and screens at
 *  construction.
 * @public
 */
export type EngineScreenId = (typeof ENGINE_SCREEN_IDS)[number] | (string & {});

/**
 * A navLayout node that places one of the engine's screens: a concept's list/edit pair, or one
 *  of the fixed utility screens. `label` relabels the door without touching its engine-owned icon or
 *  href; `hidden: true` removes the door deliberately (the route itself stays live, since nav
 *  placement is never authorization); `icon` overrides the engine-owned glyph with one of the
 *  bundled allowlist names (the two dated concepts otherwise share one newspaper glyph), validated
 *  the same way a site entry's icon is.
 * @public
 */
export interface NavLayoutEngineRef {
  /**
   * The engine screen this node places: a concept id or one of the fixed utility screens. `'nav'`
   *  is valid only when the adapter configures a nav menu.
   */
  screen: EngineScreenId;
  /**
   * Relabels the screen's sidebar link. A relabel of the `nav` screen also titles that screen when
   *  the site declares one menu. With two or more menus, each link keeps its menu's label, and a
   *  `label` on the `nav` reference throws at validation.
   */
  label?: string;
  /** Removes the screen's sidebar link; the route stays live. */
  hidden?: boolean;
  /** Overrides the screen's engine-owned glyph with one of the bundled nav icon names. */
  icon?: NavIcon;
}

/**
 * One named group inside a navLayout tree, holding a mix of site entries and engine references (no
 *  nesting; grouping stays exactly one level deep). Each child is gated on its own, and a group
 *  whose children all resolve hidden disappears.
 * @public
 */
export interface NavLayoutSection {
  /** The group's heading in the sidebar. */
  label: string;
  /** The group's site entries and engine references, in display order, one level deep. */
  children: (NavLayoutEntry | NavLayoutEngineRef)[];
  /**
   * Whether this group starts collapsed for a visitor with no persisted nav-collapse cookie;
   *  absent (or false) renders open, today's behavior. Once any header is touched, the
   *  `cairn-admin-nav-collapsed` cookie carries the full collapsed set and wins entirely, so this
   *  declaration applies only until a visitor's first toggle.
   */
  collapsed?: boolean;
}

/**
 * A site's whole declared sidebar: engine references, its entries, and sections, in declaration order.
 *  Validated when `createCairnAdmin` builds: a bad icon, a colliding or
 *  duplicate href, or an unknown or repeated screen throws.
 *  An engine screen the tree never references still renders, in the trailing `fallback` group, so
 *  declaring one site entry is enough to add one link. Absent, the default arrangement resolves
 *  through the same resolver. Nav placement is never authorization: a hidden door's route stays
 *  live and gates itself.
 * @public
 */
export type NavLayout = (NavLayoutEntry | NavLayoutEngineRef | NavLayoutSection)[];

/**
 * The {@link NavLayout} tree with each `screen` keyed to the engine's six screens or `ConceptId`, the
 *  form `defineAdapter` checks a declared layout against, so a misspelled screen fails type-checking
 *  before `validateNavLayout` throws at server start. Entries and sections keep their
 *  {@link NavLayoutEntry} and {@link NavLayoutSection} shapes.
 * @public
 */
export type KeyedNavLayout<ConceptId extends string> = readonly (
  | NavLayoutEntry
  | (NavLayoutEngineRef & {
      /** The engine screen this node places: a declared concept id or one of the fixed utility screens. */
      screen: (typeof ENGINE_SCREEN_IDS)[number] | ConceptId;
    })
  | (Omit<NavLayoutSection, 'children'> & {
      /** The group's site entries and keyed engine references, in display order, one level deep. */
      children: readonly (
        | NavLayoutEntry
        | (NavLayoutEngineRef & {
            /** The engine screen this node places: a declared concept id or one of the fixed utility screens. */
            screen: (typeof ENGINE_SCREEN_IDS)[number] | ConceptId;
          })
      )[];
    })
)[];

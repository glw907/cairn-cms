// cairn-cms: the access map, the single per-site declaration that gates its admin screens and
// custom routes by role. A site declares it once, on the adapter; composeRuntime carries it onto
// the runtime, and the guard, the dev backend's handle, and the nav resolver all read that one
// declaration. defineAccess validates shape and role vocabulary at construction time; canReach is
// the one authority function every reader applies, so route enforcement and sidebar visibility
// can never drift apart. Concept-id existence and engine-route collision are not checked here:
// they need the real concept list and engine-route table, which only composition
// (createCairnAdmin) has, so that check lands with the composition task. hasAccessRule backs
// requireAccess's fail-closed contract: a target the map has no key for route-gates as a
// misconfiguration, distinct from canReach's unmapped-target reading used for nav visibility.
// buildRouteTarget is the shared default-target derivation both authorization call sites use,
// requireAccess (guard.ts) and createSectionAction (section-action.ts), so the load and action
// halves of one route's authorization story never disagree on what they are checking.
// validateAccessRoles is composeRuntime's check that every role a rule names is declared in the
// adapter's vocabulary, so a map can't outlive a role the site dropped.
import { DEFAULT_ROLES, type RolesDeclaration } from './roles.js';
import type { Editor } from './types.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * A site's whole access declaration: a target (an engine screen id, or an `/admin`-prefixed route
 * path) to the role names admitted to it. A target absent from the map keeps today's behavior (any
 * editor-capability session reaches it); see {@link canReach}.
 * @public
 */
export type AccessMap = Record<string, string[]>;

/** True when a key or target names a route path rather than a screen id. */
function isHrefKey(key: string): boolean {
  return key.startsWith('/');
}

/** Validate one map key's shape, throwing on anything that is neither a screen id nor a route. */
function validateKeyShape(key: string): void {
  if (isHrefKey(key)) {
    if (!key.startsWith('/admin')) {
      throw new CairnError('config.declaration-invalid', {
        message: `defineAccess: key '${key}' must be an /admin-prefixed path`,
      });
    }
    if (key === '/admin') {
      throw new CairnError('config.declaration-invalid', {
        message: "defineAccess: key '/admin' may not name the admin root itself",
      });
    }
    if (key.includes('?') || key.includes('#')) {
      throw new CairnError('config.declaration-invalid', {
        message: `defineAccess: key '${key}' may not carry a query or hash`,
      });
    }
    if (key.endsWith('/')) {
      throw new CairnError('config.declaration-invalid', {
        message: `defineAccess: key '${key}' may not carry a trailing slash`,
      });
    }
    return;
  }
  if (key.length === 0) {
    throw new CairnError('config.declaration-invalid', {
      message: 'defineAccess: a screen-id key must be non-empty',
    });
  }
  if (key.includes('/')) {
    throw new CairnError('config.declaration-invalid', {
      message: `defineAccess: key '${key}' is neither a screen id nor an /admin-prefixed path`,
    });
  }
  if (key.includes('(') || key.includes(')')) {
    // Closes off UNRESOLVED_ROUTE_TARGET's shape (below) at the first gate: a screen-id key
    // must never spell a parenthesized sentinel, so a site cannot accidentally (or deliberately)
    // grant a role the fail-closed target a null or all-groups route id resolves to.
    throw new CairnError('config.declaration-invalid', {
      message: `defineAccess: key '${key}' may not contain '(' or ')'`,
    });
  }
}

/**
 * Declare a site's access map. Validates at construction so a misdeclared map fails at build
 * rather than at runtime: an empty map, a role name outside the given vocabulary, an empty role
 * list (owner-only must be written explicitly as `['owner']`), and a key that is neither a
 * plausible screen id (non-empty, no `/`) nor a well-formed `/admin`-prefixed path (no query, hash,
 * trailing slash, or the bare `/admin` root) all throw an actionable `defineAccess:`-prefixed
 * error. `roles` may be `undefined`, resolving the map's role names against the same implicit
 * owner/editor vocabulary `resolveCapability`, `resolveRoleHome`, and `resolveOwnerLevelRoles` fall back
 * to for a site that declares none of its own. Concept-id existence and engine-route collision are
 * validated later, at composition, once the real concept list and engine-route table are
 * available.
 * @public
 */
export function defineAccess<const A extends AccessMap>(roles: RolesDeclaration | undefined, map: A): A {
  const keys = Object.keys(map);
  if (keys.length === 0) {
    throw new CairnError('config.declaration-invalid', {
      message: 'defineAccess: the map must declare at least one entry',
    });
  }
  const vocabulary = new Set(Object.keys(roles ?? DEFAULT_ROLES));
  for (const key of keys) {
    validateKeyShape(key);
    const admitted = map[key];
    if (!Array.isArray(admitted) || admitted.length === 0) {
      throw new CairnError('config.declaration-invalid', {
        message: `defineAccess: '${key}' must list at least one role (owner-only: ['owner'])`,
      });
    }
    for (const role of admitted) {
      if (!vocabulary.has(role)) {
        throw new CairnError('config.declaration-invalid', {
          message: `defineAccess: '${key}' names role '${role}', outside the given vocabulary`,
        });
      }
    }
  }
  return map;
}

/**
 * The map key that governs `target`, by deepest path-segment prefix (`undefined` when none matches
 * or the match is refused as ambiguous), and whether a refusal was the shadow rule, so a caller that
 * must tell "no rule" from "a rule the dynamic segment hides" can.
 *
 * A route id's dynamic segment (`[id]`, `[...rest]`) is a literal string, never a resolved value,
 * so it can never equal a deeper map key's literal next segment (`/admin/money/payroll` can
 * never prefix-match `/admin/money/[report]`, whatever report a request actually names). Falling
 * back to the shallower key in that case would silently make the deeper rule dead code: a site
 * that keys both `/admin/money` and `/admin/money/payroll`, meaning the second stricter than the
 * first, would see every request the dynamic segment serves resolve against the shallower,
 * more permissive rule instead, with no error and no signal that the deeper rule never applies.
 * So when the matched prefix's very next target segment is dynamic and the map holds any key
 * strictly deeper than that prefix, the match refuses outright (`undefined`) rather than falling
 * back: the site must declare an explicit `target` for a route this ambiguous, the same way
 * `SectionActionOptions.target`'s doc already asks for a route with a rest parameter.
 */
function resolveHrefMatch(access: AccessMap, target: string): { key: string | undefined; shadowed: boolean } {
  let best: string | undefined;
  for (const key of Object.keys(access)) {
    if (!isHrefKey(key)) continue;
    if (target === key || target.startsWith(`${key}/`)) {
      if (best === undefined || key.length > best.length) {
        best = key;
      }
    }
  }
  if (best !== undefined && best !== target) {
    const nextSegment = target.slice(best.length + 1).split('/', 1)[0];
    if (nextSegment?.startsWith('[')) {
      const shadowed = Object.keys(access).some(
        (key) => isHrefKey(key) && key !== best && key.startsWith(`${best}/`),
      );
      if (shadowed) return { key: undefined, shadowed: true };
    }
  }
  return { key: best, shadowed: false };
}

/**
 * The one authority function every enforcement and visibility point reads: `requireAccess`, the
 * engine route gates, and the nav resolver. `none` capability reaches a route path only when the
 * matched rule names its role explicitly: a screen id, an href no rule matches, and `editors`
 * stay refused for it, and the permissive no-rule reading below never applies to it. Owner
 * capability reaches every target, including the `editors` screen id and any target with no rule.
 * Every other capability's reach stops at `editors`, which stays owner-only no matter what
 * the map says (the roster screen's existing floor, restated here so the one authority function
 * covers it too). In practice a site cannot even declare a rule for `editors` and have it
 * silently ignored: composition-time validation (`validateAccessComposition`) admits only a
 * declared concept id or one of the fixed engine screens as a map key, and throws an actionable
 * error at server start on anything else. A screen-id target absent from the map admits any
 * editor-capability session; present, it admits only the named roles. An href target matches the
 * deepest path-segment-prefix key in the map (`/admin/money` covers `/admin/money/refunds` unless
 * the deeper key is separately mapped; `/admin/moneyx` never matches `/admin/money`); an href with
 * no matching key admits any editor-capability session. When the matched prefix's next segment is
 * a route id's dynamic parameter (`[id]`, `[...rest]`) and the map holds a key deeper than that prefix, the deeper key
 * can never be reached (a dynamic segment's literal text never equals a concrete key's), so
 * the match refuses rather than falling back to the shallower rule ({@link resolveHrefMatch}); here
 * that reads as an unmatched target, the same permissive admit as no rule at all, since this
 * function's unmatched-target floor is nav visibility, not enforcement. Fail-closed route
 * enforcement for an unmatched or ambiguous target is `requireAccess`'s job, via
 * {@link hasAccessRule}, not this function's.
 *
 * Nav placement is never authorization: hiding a screen or entry from the sidebar (a `navLayout`
 * node's `hidden: true`, an unmapped href) does not stop a signed-in editor reaching it by URL. Deny at
 * the route with `requireAccess`, which calls this function; the nav resolver reads the same
 * function for visibility, so the sidebar and the route agree.
 *
 * Posture: permissive by default. A target the map never names stays reachable, because this one
 * reading gates both an engine screen's route enforcement and that screen's nav visibility,
 * and every route relies on the zero-config any-editor floor an unmapped target admits.
 * @public
 */
export function canReach(access: AccessMap | undefined, editor: Editor, target: string): boolean {
  if (editor.capability === 'none') {
    if (!access || !isHrefKey(target)) return false;
    const key = resolveHrefMatch(access, target).key;
    return key !== undefined && access[key].includes(editor.role);
  }
  if (editor.capability === 'owner') {
    return true;
  }
  if (target === 'editors') {
    return false;
  }
  if (!access) {
    return true;
  }
  if (isHrefKey(target)) {
    const key = resolveHrefMatch(access, target).key;
    return key === undefined ? true : access[key].includes(editor.role);
  }
  const admitted = Object.hasOwn(access, target) ? access[target] : undefined;
  return admitted === undefined ? true : admitted.includes(editor.role);
}

/**
 * Whether the map carries any rule for `target`, exact match for a screen id, deepest-prefix match
 * for an href. Backs `requireAccess`'s fail-closed contract: a route that opts into the helper 403s
 * every session, owner included, when the map has no opinion on its path at all.
 * @public
 */
export function hasAccessRule(access: AccessMap | undefined, target: string): boolean {
  if (!access) {
    return false;
  }
  if (isHrefKey(target)) {
    return resolveHrefMatch(access, target).key !== undefined;
  }
  return Object.hasOwn(access, target);
}

/**
 * Why `target` has no rule: `'shadowed'` when a dynamic segment's deeper-key ambiguity refused the
 * match ({@link resolveHrefMatch}), `'no_rule'` otherwise. Meaningful when {@link hasAccessRule} is
 * false; it backs the `reason` field of every `auth.access.refused` record.
 */
export function resolveNoRuleReason(access: AccessMap | undefined, target: string): 'no_rule' | 'shadowed' {
  if (!access || !isHrefKey(target)) return 'no_rule';
  return resolveHrefMatch(access, target).shadowed ? 'shadowed' : 'no_rule';
}

// Guaranteed to equal no real route id or pathname (both always start with `/`), so a null
// `event.route.id` fails the authorization check closed instead of falling back to the
// attacker-chosen `url.pathname`: an access map never declares a rule for this key,
// so `hasAccessRule` always refuses it.
const UNRESOLVED_ROUTE_TARGET = '(unresolved route)';
// One whole route-group segment: a path segment that opens with `(` and closes with `)` right
// before the next separator or the end. Anchored on both boundaries so a segment that merely
// contains parentheses (`/(a)b`) is left alone.
const ROUTE_GROUP_SEGMENT = /\/\([^/]+\)(?=\/|$)/g;

/**
 * Derive the authorization target from a route id: SvelteKit's route-group segments stripped, so
 * the target matches the URL shape an access map is keyed by. A group is organizational only and
 * never appears in a URL, so `/admin/(app)/roster` and `/admin/roster` are the same door, while
 * `hasAccessRule`'s path-segment-prefix matching would refuse the group form against a map keyed
 * `/admin/roster` and fail-close every session, owner included. The group name comes from the
 * site's directory layout, never from the request, so stripping it reintroduces nothing
 * attacker-chosen; every surviving segment, a `[id]` parameter included, stays the compile-time
 * literal the route id carries. A null id, and an id that is nothing but groups, both resolve to
 * the fixed non-matching sentinel rather than the request path or an empty string.
 *
 * Shared by `createSectionAction` (section-action.ts) and `requireAccess` (guard.ts), the two
 * halves of one authorization story: both derive their default target this way,
 * never from `event.url.pathname`, so a load and its POST agree on what a session is allowed
 * to reach. It stays internal to the engine, never re-exported from a package subpath: a site
 * declares its target through `SectionActionOptions.target` or `requireAccess`'s
 * parameter, never by importing this helper directly.
 */
export function buildRouteTarget(routeId: string | null): string {
  if (routeId === null) return UNRESOLVED_ROUTE_TARGET;
  const stripped = routeId.replace(ROUTE_GROUP_SEGMENT, '');
  return stripped === '' ? UNRESOLVED_ROUTE_TARGET : stripped;
}

/**
 * Throw when any rule in `access` names a role `roles` does not declare (`undefined` reads the
 * implicit owner/editor pair). `composeRuntime` runs this on the adapter's `roles` and
 * `access`, so a runtime whose map names an undeclared role is never built. `defineAccess` checks
 * the same thing against whatever vocabulary its caller handed it, which need not be the adapter's,
 * and a map written as a plain object skips `defineAccess` entirely.
 *
 * This is what makes dropping a role from `defineRoles` revoke it. An undeclared role resolves to
 * `none` capability, and {@link canReach} admits a `none` session to an href rule naming its role,
 * so a leftover roster row would otherwise still reach that route.
 */
export function validateAccessRoles(access: AccessMap, roles: RolesDeclaration | undefined): void {
  const declared = roles ?? DEFAULT_ROLES;
  for (const [key, admitted] of Object.entries(access)) {
    for (const role of admitted) {
      if (!Object.hasOwn(declared, role)) {
        throw new CairnError('config.declaration-invalid', {
          message: `access: "${key}" names role "${role}", which the role vocabulary does not declare; declare "${role}" in defineRoles, or remove it from this rule`,
        });
      }
    }
  }
}

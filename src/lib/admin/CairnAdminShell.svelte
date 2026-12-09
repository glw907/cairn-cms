<!--
@component
The admin shell: a DaisyUI drawer-and-navbar that wraps every `/admin/**` route through the shared
`/admin/+layout.svelte`. It takes the shell payload and a `children` snippet. A public (login/auth)
payload renders the children bare with no chrome; an authed payload renders the data-driven nav
(concepts, custom entries, the owner-only manage-editors entry), the topbar, the command palette, and
the streamed publish-all count. The root sets `data-theme` to the resolved light or dark theme on a
bare wrapper (never a styled element), so the admin looks identical on every host; a `themeOverride`
prop lets a mounting context own that theme outright, which suppresses both the cookie and the OS
preference reads. It hands descendant forms a CSRF-token getter through context, so a bare
`<CsrfField />` works tokenless. The two global
actions (logout, publish-all) post to the absolute `/admin?/...` catch-all, so they resolve from any
route. Failure mode: a public payload that carried chrome fields would still render bare (the
discriminant, not the fields, gates the chrome).

Under a `themeOverride` the shell offers no theme toggle, in the top bar or in `EditPage`'s folded
overflow control, so nothing flips the theme the host owns. When the streamed pending set is
non-empty the top bar shows a "Publish all (N)" button; a null set (GitHub unreachable) hides it
rather than showing a stale count. A nav entry shows a count badge only for a positive
`data.attention` count for its `href`, capped at `99+`; a collapsed section's header shows the sum of
its visible children's counts from that same record. The count rides the link's accessible name, so
a screen reader announces it once.
@public
-->
<script lang="ts">
  import { afterRender } from '../admin-toolkit/after-render.js';
  import { onMount, setContext, untrack, type Component, type Snippet } from 'svelte';
  import { beforeNavigate } from '$app/navigation';
  import type { AdminShellData } from '../sveltekit/content-routes.js';
  import AdminDialog from './AdminDialog.svelte';
  import CsrfField from './CsrfField.svelte';
  import { CSRF_CONTEXT_KEY } from './csrf-context.js';
  import { provideTopbar, type TopbarHolder } from './topbar-context.js';
  import { MenuIcon, LogOutIcon, SunIcon, MoonIcon, ChevronRightIcon, SearchIcon } from './admin-icons.js';
  import CairnLogo from '../admin-toolkit/CairnLogo.svelte';
  import { adminCookie } from './admin-cookie.js';
  import { cairnFaviconHref } from './cairn-favicon.js';
  import { warnIfChromeWrapped } from './chrome-guard.js';
  import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
  import {
    ADMIN_NAV_ICONS,
    ADMIN_NAV_FALLBACK_ICON,
    ENGINE_NAV_ICONS,
    ENGINE_NAV_FALLBACK_ICON,
    ENGINE_CONCEPT_DATED_ICON,
  } from './admin-nav-icons.js';
  import type {
    ResolvedNavEntry,
    ResolvedEngineNavEntry,
    ResolvedLayoutChild,
    ResolvedLayoutSection,
    ResolvedLayoutNode,
  } from '../sveltekit/admin-nav.js';
  import './cairn-admin.css';

  interface Props {
    /** The shell payload: bare for a public path, the full authed chrome data otherwise. */
    data: AdminShellData;
    /** The page body. */
    children: Snippet;
    /** A theme a mounting context owns, which wins over this shell's resolution and suppresses
     *  both of its reads (the admin theme cookie and the OS `prefers-color-scheme` preference).
     *  Reactive: changing it re-renders the shell in the new theme, so a host that pictures the
     *  admin in both themes updates the prop instead of re-mounting. Absent (every real admin
     *  mount), the shell resolves its theme exactly as it always has. With it set, the shell
     *  renders no theme toggle. */
    themeOverride?: 'cairn-admin' | 'cairn-admin-dark';
  }

  let { data, children, themeOverride }: Props = $props();

  // The authed member, narrowed once for the script's logic below (the nav-collapse derived,
  // the theme seed). The authed-branch template still reads `data` directly in most places, since
  // its `{#if data.public}` guard already proves `data` is the authed shape there; `shell`
  // exists for script-side reads that run before that guard is in scope.
  const shell = $derived(data.public ? null : data);

  // Hand descendant forms a live getter for the CSRF token the shell load issued, so the field stays
  // correct even if the token ever rotates mid-session. A public payload has no token, so the getter
  // yields the empty string (no descendant form renders on the bare login/confirm pages anyway).
  setContext(CSRF_CONTEXT_KEY, () => (data.public ? '' : data.csrf));

  // Persist an admin preference for a year, path-scoped to /admin so the cookie never reaches the
  // host's pages.
  function writeAdminCookie(name: string, value: string) {
    document.cookie = adminCookie(name, value, location.protocol === 'https:');
  }

  // A nav entry: a labeled, icon-bearing link.
  interface NavItem {
    label: string;
    icon: Component;
    href: string;
  }

  // Resolve one custom-nav entry's bundled icon name through the allowlist map, falling back to a
  // list glyph for any unmapped name.
  function navItemOf(e: ResolvedNavEntry): NavItem {
    return { label: e.label, icon: ADMIN_NAV_ICONS[e.iconName] ?? ADMIN_NAV_FALLBACK_ICON, href: e.href };
  }

  // shell.nav mixes the engine's screens (carry `screen`) with the site's entries (carry
  // `iconName`); these two guards discriminate the resolved-layout shape.
  function isEngineChild(node: ResolvedLayoutChild): node is ResolvedEngineNavEntry {
    return 'screen' in node;
  }
  function isLayoutSection(node: ResolvedLayoutNode): node is ResolvedLayoutSection {
    return 'children' in node;
  }
  function layoutChildItem(node: ResolvedLayoutChild): NavItem {
    if (!isEngineChild(node)) return navItemOf(node);
    // A declared icon override (navLayout's `icon:` on an engine ref) wins over the engine's
    // glyph; absent, the engine's default (a fixed screen's icon, or the concept-kind glyph).
    if (node.iconName) {
      const overrideIcon = ADMIN_NAV_ICONS[node.iconName] ?? ADMIN_NAV_FALLBACK_ICON;
      return { label: node.label, icon: overrideIcon, href: node.href };
    }
    const icon = ENGINE_NAV_ICONS[node.screen] ?? (node.dated ? ENGINE_CONCEPT_DATED_ICON : ENGINE_NAV_FALLBACK_ICON);
    return { label: node.label, icon, href: node.href };
  }

  // One rendered group of the sidebar's scroll area: a named, collapsible section, or a batch of
  // top-level loose nodes (site entries or engine references placed outside any section) rendered
  // as a plain, header-less list between the sections around them. A section also carries the sum
  // of its visible children's attention counts, computed once here from the same `data.attention`
  // record the leaf pills read below, never a second data source.
  type NavGroup =
    | { kind: 'section'; label: string; items: NavItem[]; attentionSum: number }
    | { kind: 'loose'; items: NavItem[] };

  // The attention record for one visible nav href, or undefined when the site's `attention` dep
  // carried none for it (or configured no dep at all). Every href this reads is already filtered
  // to the visible nav and to a positive count server-side (content-routes-shell.ts); the
  // non-positive guard here is defense in depth, not the primary filter.
  function attentionFor(href: string): { count: number; label: string } | undefined {
    const entry = shell?.attention[href];
    return entry && entry.count > 0 ? entry : undefined;
  }

  // The pill's display text: capped at two digits so the badge never grows past "99+", while the
  // accessible name (built from the same record) still carries the exact count.
  function attentionDisplay(count: number): string {
    return count > 99 ? '99+' : String(count);
  }

  // shell.nav.items is the whole arranged, filtered scroll-area tree the resolver produced, in
  // declaration order: a declared navLayout as written, or, absent one, today's default arrangement
  // through the same resolver, which synthesizes no section at all: the concepts and the engine
  // screens arrive as loose top-level nodes rendered in a plain, header-less list. Consecutive loose
  // top-level nodes batch into one group so they render together, without opening a collapsible
  // section of their own.
  const navGroups: NavGroup[] = $derived.by(() => {
    if (!shell) return [];
    const groups: NavGroup[] = [];
    let loose: NavItem[] = [];
    for (const node of shell.nav.items) {
      if (isLayoutSection(node)) {
        if (loose.length > 0) {
          groups.push({ kind: 'loose', items: loose });
          loose = [];
        }
        const items = node.children.map(layoutChildItem);
        const attentionSum = items.reduce((sum, item) => sum + (attentionFor(item.href)?.count ?? 0), 0);
        groups.push({ kind: 'section', label: node.label, items, attentionSum });
      } else {
        loose.push(layoutChildItem(node));
      }
    }
    if (loose.length > 0) groups.push({ kind: 'loose', items: loose });
    return groups;
  });

  // The fallback foot band: the engine screens the arrangement never referenced (locked call 5),
  // rendered in the same slot and styling as today's standalone Help foot. Empty (no engine screen
  // omitted, or every one gated out by capability) renders nothing.
  const fallbackItems: NavItem[] = $derived(shell ? shell.nav.fallback.map(layoutChildItem) : []);

  // Up to two uppercase initials from the display name, falling back to '?' for an empty name.
  function initialsOf(displayName: string): string {
    const letters = displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase() ?? '')
      .join('');
    return letters || '?';
  }

  const initials = $derived(initialsOf(shell?.user.displayName ?? ''));

  function isActive(href: string): boolean {
    const pathname = shell?.pathname ?? '';
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  // Which nav groups are collapsed. With no persisted cookie (`data.collapsedNav === null`),
  // seeded from every section the site declared `collapsed: true` (a default a visitor has never
  // touched); once any header is touched, the cookie carries the full collapsed set and wins
  // entirely, even to reopen every declared-collapsed group, so an empty decoded set (a present
  // cookie, not an absent one) must still win over the declaration rather than falling back to
  // it. SSR-seeded from `data` either way, so a collapsed group renders collapsed with no client
  // flash, then owned by the toggle below, which mirrors each change back to the cookie.
  let collapsed = $state(
    new Set(
      untrack(() => {
        if (data.public) return [];
        if (data.collapsedNav !== null) return data.collapsedNav;
        return data.nav.items
          .filter(isLayoutSection)
          .filter((section) => section.collapsed)
          .map((section) => section.label);
      }),
    ),
  );

  function onToggleSection(label: string, open: boolean) {
    const next = new Set(collapsed);
    if (open) next.delete(label);
    else next.add(label);
    collapsed = next;
    const value = [...next].map((entry) => encodeURIComponent(entry)).join(',');
    writeAdminCookie('cairn-admin-nav-collapsed', value);
  }

  let drawerOpen = $state(false);

  // The drawer's nav region: the focus-in effect below (keyed on isDrawerOverlay) finds its
  // first focusable child here, and the close-side restore effect checks whether focus is still
  // inside it.
  let drawerNavEl = $state<HTMLElement>();

  // Where focus was before the overlay opened, so the close-side restore effect below (or an
  // overlay backdrop close while focus never left the drawer) can put it back. Captured by the
  // focus-in effect keyed on isDrawerOverlay, so every open method carries the same contract:
  // Ctrl+B, the hamburger label, and the checkbox itself.
  let drawerRestoreFocusEl: HTMLElement | null = null;

  // Whether the viewport currently sits at each route kind's persistent-sidebar breakpoint (lg for
  // an office route, xl for a desk route, per the context model), tracked live so the APG treatment
  // below can tell an overlay drawer from a persistent one after a resize, not just at mount.
  let matchesLg = $state(false);
  let matchesXl = $state(false);

  $effect(() => {
    if (!window.matchMedia) return;
    const lgQuery = window.matchMedia('(min-width: 1024px)');
    const xlQuery = window.matchMedia('(min-width: 1280px)');
    matchesLg = lgQuery.matches;
    matchesXl = xlQuery.matches;
    const onLgChange = () => (matchesLg = lgQuery.matches);
    const onXlChange = () => (matchesXl = xlQuery.matches);
    lgQuery.addEventListener('change', onLgChange);
    xlQuery.addEventListener('change', onXlChange);
    return () => {
      lgQuery.removeEventListener('change', onLgChange);
      xlQuery.removeEventListener('change', onXlChange);
    };
  });

  // True for an input, a textarea, a select, an element with isContentEditable, or an element
  // inside one. CodeMirror's editing surface is a contenteditable div, so this is what lets
  // Ctrl+K there open the Web link dialog (EditPage's card handler) rather than stacking the
  // command palette on top of it, even for a chord a handler forgot to stopPropagate.
  function isEditableTarget(target: EventTarget | null): boolean {
    if (!(target instanceof Element)) return false;
    if (target instanceof HTMLElement && target.isContentEditable) return true;
    return target.closest('input, textarea, select, [contenteditable="true"]') !== null;
  }

  function onKeydown(e: KeyboardEvent) {
    // Yields whenever a descendant already consumed the chord (defaultPrevented) or the event
    // originates inside an editable surface, so the shell never fires alongside a handler closer
    // to the focus, and never fires from an editable target that failed to prevent.
    if (e.defaultPrevented || isEditableTarget(e.target)) return;
    if (e.key.toLowerCase() === 'b' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      drawerOpen = !drawerOpen;
    }
    if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      openPalette();
    }
  }

  // Restores focus once the drawer closes, for whatever method opened it (the focus-in effect
  // below captures drawerRestoreFocusEl for every overlay open, not just the shortcut): only when
  // focus never left the drawer's nav in the meantime.
  $effect(() => {
    if (drawerOpen || !drawerRestoreFocusEl || !drawerNavEl?.contains(document.activeElement)) return;
    drawerRestoreFocusEl.focus();
    drawerRestoreFocusEl = null;
  });

  // Close the mobile drawer and the command palette whenever the active path changes (a nav click
  // navigated). Closing the palette here, after the navigation lands, avoids racing a synchronous
  // close() against a result link's navigation, which would cancel it. Only the path is tracked:
  // the closes run under `untrack`, so a dialog ref that rebinds (the publish-all confirm mounts
  // once its pending count resolves) closes nothing, an open drawer included.
  $effect(() => {
    shell?.pathname;
    untrack(() => {
      drawerOpen = false;
      paletteDialog?.close();
      publishAllDialog?.close();
    });
  });

  // Seed from the SSR'd theme once. The shell's live theme is owned by this state and the
  // toggle, so the initial read of data.theme is intentional and untracked to keep it out of any
  // reactive graph. The override below is a separate, deliberately tracked path, so this seed stays
  // exactly as untracked as it was: a data.theme change still never reaches the render.
  let ownTheme = $state<'cairn-admin' | 'cairn-admin-dark'>(
    untrack(() => (data.public ? 'cairn-admin' : data.theme)),
  );

  // What the root actually renders: a mounting context's override when it supplies one, this shell's
  // resolution otherwise. The derived is what makes the override reactive to a prop change.
  const theme = $derived(themeOverride ?? ownTheme);

  // First mount with no persisted choice follows the OS preference. A returning user's cookie was
  // already honored by the shell load (data.theme), so this only fires on a first-ever visit. An
  // override owns the theme outright, so neither source is consulted under one: a host that mounts
  // the admin on its page gets the theme it asked for, not the reader's OS preference.
  $effect(() => {
    if (themeOverride !== undefined) return;
    const hasCookie = document.cookie.split('; ').some((c) => c.startsWith('cairn-admin-theme='));
    if (!hasCookie && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      ownTheme = 'cairn-admin-dark';
    }
  });

  function toggleTheme() {
    ownTheme = ownTheme === 'cairn-admin' ? 'cairn-admin-dark' : 'cairn-admin';
    writeAdminCookie('cairn-admin-theme', ownTheme);
  }

  // Whether this shell offers the theme flip at all. Under an override the mounting context owns
  // the theme, so a toggle would write ownTheme and the cookie while the render stayed pinned: a
  // focusable control with an accessible name and no visible effect (WCAG 4.1.2), whose palette
  // label would go on announcing "Switch to dark mode" after activation. Every face of the control
  // gates on this, the topbar button and the palette command here and the narrow-width fold
  // EditPage renders from the mirrored toggle below.
  const offersThemeToggle = $derived(themeOverride === undefined);

  // The command palette: a quick jump-to over the admin's destinations plus a couple of actions, so
  // the topbar carries something productive. Opened by the topbar trigger or Cmd/Ctrl+K.
  interface Command {
    label: string;
    icon: Component;
    href?: string;
    external?: boolean;
    action?: () => void;
  }

  let paletteDialog = $state<ReturnType<typeof AdminDialog> | null>(null);
  let paletteList = $state<HTMLUListElement>();
  let paletteQuery = $state('');
  // The active option within paletteResults, or -1 for none active yet: the combobox pattern
  // MediaPicker also carries (aria-activedescendant on the input, a roving descendant rather than
  // a roving tabindex, so focus never leaves the input).
  let paletteActiveIndex = $state(-1);

  // A stable id base so the listbox and each option carry unique ids the combobox can point at.
  // $props.id() is Svelte's deterministic, hydration-stable id source, unlike a Math.random() base
  // that would mismatch across hydration.
  const paletteUid = $props.id();
  const paletteListboxId = `cairn-shell-palette-${paletteUid}-listbox`;

  /** The per-option id, used by aria-activedescendant and the active-row narration. */
  function paletteOptionId(i: number): string {
    return `cairn-shell-palette-${paletteUid}-opt-${i}`;
  }

  // The site-wide publish action. The trigger and its confirm render only while entries are pending;
  // the count streams as a deferred promise, so the topbar resolves it through an `{#await}` block
  // rather than a synchronous derived (a null resolution hides the action rather than lying).
  let publishAllDialog = $state<ReturnType<typeof AdminDialog> | null>(null);

  // Group the pending rows under their concept's nav label, in first-seen order. A ref whose concept
  // is not in the nav (an unconfigured key) falls back to the raw key. Each row keeps its id as the
  // key and carries the title the list shows. Called from the await block with the resolved list,
  // so the chrome never reads the promise synchronously.
  function groupPending(
    pending: { concept: string; id: string; title: string }[],
  ): { label: string; rows: { id: string; title: string }[] }[] {
    const groups = new Map<string, { id: string; title: string }[]>();
    for (const entry of pending) {
      const label = shell?.concepts.find((c) => c.id === entry.concept)?.label ?? entry.concept;
      groups.set(label, [...(groups.get(label) ?? []), { id: entry.id, title: entry.title }]);
    }
    return [...groups.entries()].map(([label, rows]) => ({ label, rows }));
  }

  // The bare data-theme wrapper is the admin root the dev chrome-guard measures from.
  let rootEl = $state<HTMLElement>();
  onMount(() => {
    if (rootEl) warnIfChromeWrapped(rootEl);
  });

  // Every visible item in the resolved layout, sections' children included (locked call 10), plus
  // the fallback foot group (so an unreferenced Help still surfaces here, the way it did as a
  // hard-coded palette entry before this layout became configurable): a section's label never
  // becomes a command, only its leaves do.
  const paletteNavItems: NavItem[] = $derived([
    ...navGroups.flatMap((group) => group.items),
    ...fallbackItems,
  ]);

  const paletteCommands = $derived<Command[]>([
    ...paletteNavItems.map((item) => ({ label: item.label, icon: item.icon, href: item.href })),
    { label: 'View the live site', icon: ExternalLinkIcon, href: '/', external: true },
    ...(offersThemeToggle
      ? [
          theme === 'cairn-admin'
            ? { label: 'Switch to dark mode', icon: MoonIcon, action: toggleTheme }
            : { label: 'Switch to light mode', icon: SunIcon, action: toggleTheme },
        ]
      : []),
  ]);
  const paletteResults = $derived(
    paletteCommands.filter((c) => c.label.toLowerCase().includes(paletteQuery.trim().toLowerCase())),
  );

  // The active row, held in range as paletteResults narrows: a filter that drops it moves the
  // active row to the last result left, or to none when nothing matches (MediaPicker's rule).
  // Everything below reads this clamped index, never the raw one the keys move.
  const paletteActive = $derived(Math.min(paletteActiveIndex, paletteResults.length - 1));

  const paletteActiveCmd = $derived(paletteActive >= 0 ? (paletteResults[paletteActive] ?? null) : null);
  const paletteActiveDescendant = $derived(paletteActiveCmd ? paletteOptionId(paletteActive) : undefined);
  // The active-row narration text, kept in its live region so it never clobbers the count.
  const paletteActiveNarration = $derived(
    paletteActiveCmd ? `${paletteActiveCmd.label}, ${paletteActive + 1} of ${paletteResults.length}` : '',
  );

  // The trigger passes itself as the origin focus returns to; the shortcut leaves it to the shell,
  // which takes the element focused when it opens.
  function openPalette(from?: HTMLElement) {
    if (paletteDialog?.isOpen()) return; // a second open would reset the query under the editor
    paletteQuery = '';
    paletteActiveIndex = -1;
    paletteDialog?.open(from);
  }
  // An action command (theme toggle). Link commands are real <a> elements that navigate on click, so
  // the Enter shortcut clicks the first result element and both paths share the one navigation.
  function runCommand(cmd: Command) {
    paletteDialog?.close();
    cmd.action?.();
  }
  // Enter activates the active option; with none active (arrived by typing alone) it keeps the
  // prior behavior of taking the first result, so a type-and-Enter user loses nothing.
  function submitPalette() {
    const options = paletteList?.querySelectorAll<HTMLElement>('a, button') ?? [];
    const target = paletteActive >= 0 ? options[paletteActive] : options[0];
    target?.click();
  }
  function onPaletteInputKeydown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (paletteResults.length === 0) return;
      paletteActiveIndex = Math.min(paletteActive + 1, paletteResults.length - 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (paletteResults.length === 0) return;
      paletteActiveIndex = Math.max(paletteActive - 1, 0);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      submitPalette();
    }
    // Escape is handled by the host dialog (its native cancel dismisses it); let it bubble.
  }
  // Arrowing can move the active option past the visible fold (the listbox scrolls, the input does
  // not), so the highlighted row needs to follow into view itself; 'nearest' avoids jumping the
  // whole dialog when the option is already visible.
  $effect(() => {
    if (paletteActive < 0) return;
    document.getElementById(paletteOptionId(paletteActive))?.scrollIntoView({ block: 'nearest' });
  });

  interface Crumb {
    label: string;
    href?: string;
  }

  // Flatten the resolved nav's site entries (section children included, engine doors skipped): a
  // custom route's crumb label below comes from its declared entry, never an engine screen.
  function flattenSiteEntries(nodes: ResolvedLayoutNode[]): ResolvedNavEntry[] {
    return nodes.flatMap((node) => {
      if (isLayoutSection(node)) return node.children.filter((c): c is ResolvedNavEntry => !isEngineChild(c));
      return isEngineChild(node) ? [] : [node];
    });
  }

  // Path-derived breadcrumbs: the concept label (from the nav) then the entry id segment. Only the
  // /admin/<concept>/<id> depth shows a trail; a bare concept list shows just the concept. A fourth
  // segment of 'history' is the entry's history screen, not the edit desk: the entry crumb then
  // links back to the desk (it is no longer the current page) and a final 'History' leaf names
  // where the trail actually ends, so pageTitle (the deepest crumb) reads "History" rather than
  // reusing the edit desk's title and trail.
  const crumbs = $derived.by<Crumb[]>(() => {
    const segs = (shell?.pathname ?? '').split('/').filter(Boolean); // ['admin', concept, id?, 'history'?]
    if (segs.length < 2 || segs[0] !== 'admin') return [];
    // A menu editor lives at /admin/nav/<menu>: one crumb, labeled by that menu's sidebar entry, so
    // the trail never links the bare /admin/nav (which 404s) and the tab title reads the menu's label.
    if (segs[1] === 'nav' && segs[2]) {
      const href = `/admin/nav/${segs[2]}`;
      const entry = paletteNavItems.find((item) => item.href === href);
      return [{ label: entry?.label ?? decodeURIComponent(segs[2]) }];
    }
    const conceptId = segs[1];
    const concept = shell?.concepts.find((c) => c.id === conceptId);
    // A custom screen carries no concept, so resolve its href to the developer's nav label too; the
    // raw segment is the fallback when neither a concept nor a custom entry claims it.
    const custom = shell && flattenSiteEntries(shell.nav.items).find((e) => e.href === `/admin/${conceptId}`);
    const out: Crumb[] = [
      { label: concept?.label ?? custom?.label ?? conceptId, href: `/admin/${conceptId}` },
    ];
    if (segs[2]) {
      const isHistory = segs[3] === 'history';
      out.push({
        label: decodeURIComponent(segs[2]),
        href: isHistory ? `/admin/${conceptId}/${segs[2]}` : undefined,
      });
      if (isHistory) out.push({ label: 'History' });
    }
    return out;
  });

  // The browser-tab title: the deepest breadcrumb (the active concept or entry), then the brand.
  const pageTitle = $derived(crumbs.length ? crumbs[crumbs.length - 1].label : 'Admin');

  // A desk route is an open document (/admin/<concept>/<id>): the third path segment is the entry.
  // The band has one job there, so the topbar drops the palette trigger and the site-wide Publish
  // button and renders the document's desk controls instead. The second segment must name a
  // real content concept, not merely sit three-deep: a developer's custom nav can route just as
  // deep (a section entry like /admin/team/events) without opening a document, and treating path
  // depth alone as the signal wrongly receded the persistent desktop sidebar on that navigation (it
  // fell back to the mobile-drawer's toggle-controlled visibility, which read as the sidebar
  // sliding away, since only a genuine desk route needs that recede).
  // Exactly three segments: the edit desk is /admin/<concept>/<id> and nothing else. A deeper
  // concept path (the /history view) is an office screen again, so it keeps office chrome.
  const isDeskRoute = $derived.by(() => {
    const segs = (shell?.pathname ?? '').split('/').filter(Boolean);
    return segs.length === 3 && segs[0] === 'admin' && (shell?.concepts.some((c) => c.id === segs[1]) ?? false);
  });

  // The topbar context portal: a reactive holder a descendant document fills with its desk snippet.
  // EditPage registers on mount and nulls it on teardown; the office routes leave it null.
  let topbar = $state<TopbarHolder>({ desk: null, zen: false });
  provideTopbar(topbar);

  // Whether zen has been entered at least once since this shell mounted OR since the most recent
  // navigation, whichever is more recent. Absent (false) at a page's first paint, so the chrome
  // regions' entrance fade below never plays on a plain load; true from the first `topbar.zen`
  // flip onward, so the fade plays only on the return trip out of zen. A SvelteKit client-side
  // navigation reuses this same mounted shell instance (the layout never remounts), so without the
  // reset below the flag would stay true for the rest of the SPA session once a reader used zen
  // anywhere: navigating list -> edit would then fade in the document title, footer strip, and
  // mobile action bar on an ordinary first mount of that document, which is not a return from zen.
  // `beforeNavigate` fires only on a genuine SvelteKit navigation, unlike an effect keyed on the
  // shell's `data` prop (which also re-fires on a same-route data refresh, and in this
  // component's test harness on every rerender regardless of route), so it is what clears the
  // flag unless zen is active right now, in which case a navigation that happens to land mid-zen
  // never clears it out from under an active session.
  let zenUsed = $state(false);
  $effect(() => {
    if (topbar.zen) zenUsed = true;
  });
  beforeNavigate(() => {
    if (!topbar.zen) zenUsed = false;
  });

  // Whether the frame's first paint has already happened, so the frame-offset transition
  // (cairn-admin.css) can be gated off it: `createEditorPreferences`-style localStorage-restored
  // state (here, zen's persisted flag reaching the shell through `topbar.zen`) flips inside an
  // effect AFTER the first render, so a reader who left zen on carries an SSR/first-paint frame at
  // its non-zen margin that then snaps to its zen margin the instant hydration's effects flush.
  // With the transition rule unconditional, that snap became a 224px animated slide during
  // hydration, which the spec's case table rules must snap instead (first paint is never
  // animated). One deferred animation frame after mount is enough separation from that first
  // paint for the browser to have already committed it, so a user-driven toggle after this point
  // is the only thing the transition ever plays for.
  let frameReady = $state(false);
  onMount(() => {
    const raf = requestAnimationFrame(() => {
      frameReady = true;
    });
    return () => cancelAnimationFrame(raf);
  });

  // Mirror the live theme and its toggle into the holder so a desk document's overflow menu
  // can fold the standalone theme toggle in below the width cutoff where this shell hides it (the
  // desk band collision fix, admin-papercuts pass): the direction reverses from desk/zen above,
  // the shell writes and EditPage reads through the same portal. toggleTheme is stable for the
  // component's life, so what the effect below writes is either that one function or nothing.
  // Nothing under an override: the holder's toggleTheme is documented as optional and EditPage's
  // fold renders only while it is present, so leaving it unset is how the third face of the theme
  // control disappears alongside the two this component renders itself.
  $effect(() => {
    topbar.theme = theme;
    topbar.toggleTheme = offersThemeToggle ? toggleTheme : undefined;
  });

  // Whether the drawer currently renders as the persistent sidebar rather than an overlay: the same
  // route-kind breakpoint its lg:/xl:drawer-open classes key off above, with zen forcing it
  // closed at every width (it recedes the sidebar regardless of route kind).
  const isPersistentSidebar = $derived(!topbar.zen && (isDeskRoute ? matchesXl : matchesLg));

  // The APG modal-dialog treatment, the focus trap, the inert background, role="dialog" plus
  // aria-modal, and Escape closing independently, applies only while the drawer is open AND acting
  // as an overlay: at the persistent breakpoint the sidebar sits beside the document rather than
  // over it, so none of the modal contract belongs there (the lg+/xl persistent modes are untouched).
  const isDrawerOverlay = $derived(drawerOpen && !isPersistentSidebar);

  // Moves focus into the drawer nav, and captures where focus was so the restore effect above can
  // put it back, for every way the overlay can open: Ctrl+B, the hamburger label, or the checkbox
  // itself. Keyed on isDrawerOverlay rather than drawerOpen, so a persistent (lg/xl) open, which is
  // not a modal, never receives this focus management, and re-runs only on the true/false edge
  // (isDrawerOverlay is a boolean $derived, so an unrelated dependency change with the same value
  // does not re-fire it).
  //
  // daisyUI's `.drawer-side` delays its visibility transition by 0.1s, so for a few frames after
  // the toggle checks, the nav is still `visibility: hidden` and a focus call on it is a silent
  // no-op. The focus attempt therefore repeats once per frame until it lands, for at most about a
  // second, and stops if the overlay closes first.
  $effect(() => {
    if (!isDrawerOverlay) return;
    drawerRestoreFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const MAX_FOCUS_ATTEMPTS = 60;
    let cancelled = false;
    let attempts = 0;
    function focusIn(): void {
      if (cancelled) return;
      const target = drawerNavEl?.querySelector<HTMLElement>('a[href], button:not([disabled]), input, [tabindex]');
      if (!target) return;
      target.focus();
      attempts += 1;
      if (document.activeElement !== target && attempts < MAX_FOCUS_ATTEMPTS) requestAnimationFrame(focusIn);
    }
    void afterRender(focusIn);
    return () => {
      cancelled = true;
    };
  });

  // Cycles Tab/Shift+Tab within the drawer's nav while it is an open overlay, so a keyboard user
  // can never tab out into the inert document behind it. Both directions redirect into the trap
  // when focus currently sits outside drawerNavEl (a defensive fallback for the moment before the
  // focus-in effect above lands); MediaInsertPopover's trap checks a narrower condition on its
  // Shift+Tab branch, focus sitting on the panel itself rather than anywhere outside it, and its
  // forward Tab branch carries no such fallback at all.
  function trapDrawerTab(e: KeyboardEvent) {
    if (!drawerNavEl) return;
    const focusables = drawerNavEl.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey) {
      if (active === first || !drawerNavEl.contains(active)) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last || !drawerNavEl.contains(active)) {
      e.preventDefault();
      first.focus();
    }
  }

  // A capture-phase listener so the drawer's Escape and Tab handling always runs ahead of any
  // other window keydown listener, most importantly EditPage's zen/details Escape handler, which
  // listens in the bubble phase. Stopping propagation here (capture) keeps the drawer's Escape and
  // every other Escape-driven affordance (zen, the details panel, a dialog) independent in both
  // directions: a dialog's Escape is the browser's native close-the-topmost-dialog default
  // action, which fires regardless of script-level propagation, so it is unaffected either way.
  function onDrawerOverlayKeydownCapture(e: KeyboardEvent) {
    if (!isDrawerOverlay) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      drawerOpen = false;
      return;
    }
    if (e.key === 'Tab') trapDrawerTab(e);
  }
</script>

<svelte:head>
  <title>{pageTitle} · {data.siteName}</title>
  <link rel="icon" href={cairnFaviconHref} />
  {#if !data.public}
    <!-- The authed views' referrer policy. A public payload renders LoginPage or ConfirmPage, which
         emit theirs, so exactly one lands in every admin document. -->
    <meta name="referrer" content="strict-origin" />
  {/if}
</svelte:head>

<svelte:window onkeydown={onKeydown} onkeydowncapture={onDrawerOverlayKeydownCapture} />

{#if data.public}
  {@render children()}
{:else}
<!-- data-theme sits on a bare wrapper, not on the drawer itself: every admin rule is scoped as a
     descendant of the theme root (`:where([data-theme]) .drawer`), so a class on the theme element
     itself never matches. Keeping the drawer and its base/utility classes one level in lets the
     scoped sheet style them. -->
<div data-theme={theme} bind:this={rootEl}>
  <!-- The persistent desktop sidebar persists at a route-kind-specific breakpoint: office routes at
       lg (1024px), desk routes at xl (1280px, the desk rider). A desk route recedes the
       sidebar behind the toggle through the lg-xl tablet band instead of dropping it outright, since
       the wider desk layout needs the room the office layout does not. This resolves at SSR from
       data.pathname (isDeskRoute), never in an effect, so the recede never flashes. The checkbox
       still governs the overlay at every width below each route's persist breakpoint, so the toggle
       (and Cmd/Ctrl+B) reopens the nav over the document on demand.
       Zen recedes the sidebar too, at every width regardless of route kind: it is an explicit,
       reversible editor choice, so the persistent breakpoint never overrides it. The checkbox-driven overlay
       still governs the whole sidebar under zen, so the toggle (and Cmd/Ctrl+B) never traps an
       editor away from the nav.
       At its persist breakpoint the sidebar is `position: fixed` (cairn-admin.css overrides daisyUI's
       `position: sticky` for `.lg:drawer-open` and its `.xl:drawer-open` companion; see the
       load-bearing rules there), not sticky: a host that omits Preflight (the embed-anywhere default
       this admin targets) leaves the UA's default body margin in place, and sticky computes its
       "before it sticks" travel from the sidebar's static offset in the document, so an unreset body
       margin gave the sidebar a few visible pixels of travel at the top and bottom of a page scroll.
       Fixed positioning is anchored to the viewport outright, the same mechanism the mobile overlay
       already uses, so it carries no such drift and needs no document-level change. -->
  <!-- The seam this closes: a host that omits Preflight leaves the UA's default 8px body margin in
       place, so this box's flowing top-left edge used to sit 8px inside the true viewport while
       the fixed sidebar above pinned flush to it, and the min-h-screen height plus the ambient 16px
       vertical margin added a permanent 16px of scroll past the true viewport bottom. The packaged
       admin sheet resets the real host body margin to zero itself (cairn-admin.css's build, guarded
       to fire only while an admin theme root is mounted), so this box needs no compensating margin
       of its own, and the fix holds regardless of whether the host's ambient body margin was 8px or
       already 0 (a host that runs Tailwind Preflight, say): no negative margin here can overshoot
       hard-coding a host default cairn does not get to assume. A host's unlayered author rule
       on body margin still wins over this base-layer reset, which is the host's explicit choice
       and needs no `!important` to hold. -->
  <div
    class="drawer min-h-screen bg-base-200 text-base-content"
    class:lg:drawer-open={!isDeskRoute && !topbar.zen}
    class:xl:drawer-open={isDeskRoute && !topbar.zen}
  >
    <!-- tabindex="-1" and aria-hidden pull this checkbox out of the tab order and the a11y tree: it
         is DaisyUI's drawer-state mechanism (the lg:/xl:drawer-open responsive open keys off
         it), not an affordance an editor should ever land keyboard focus on with no accessible
         name. The Open menu button and Ctrl/Cmd+B are the real triggers, both flipping
         drawerOpen directly; this checkbox mirrors that state for the responsive CSS, and
         the Close menu backdrop still toggles it by for=/id= click. -->
    <input
      id="cairn-shell-drawer"
      type="checkbox"
      class="drawer-toggle"
      tabindex="-1"
      aria-hidden="true"
      bind:checked={drawerOpen}
    />

    <!-- Inert while the drawer is open as an overlay, so the document behind it is unreachable to
         pointer, keyboard, and assistive tech (the APG modal-dialog contract). Never inert
         at the persistent breakpoint, where the sidebar sits beside the document, not over it. -->
    <!-- The frame-offset attribute below is the persistent-frame case of the motion language's
         one documented allowance: an element carrying it may transition the margin cairn-admin.css
         reads off it, the value the two margin toggles below choose. Its sibling boolean
         attribute names which direction that rule is in (present once the persistent frame's
         margin is restored, absent while zen has closed it): cairn-audit's class-join scan
         resolves every class token a component uses, including these two margin toggles, so
         keying the exit-vs-entrance split off them would rewrite what class-join finds for them
         everywhere, not just here; a plain, unclassed attribute stays outside that scan. -->
    <div
      class="drawer-content flex flex-col"
      class:lg:ml-56={!isDeskRoute && !topbar.zen}
      class:xl:ml-56={isDeskRoute && !topbar.zen}
      data-cairn-motion="frame-offset"
      data-cairn-frame-open={!topbar.zen || undefined}
      data-cairn-frame-ready={frameReady || undefined}
      data-cairn-zen-used={zenUsed || undefined}
      inert={isDrawerOverlay}
    >
      <!-- Zen (rung 4) drops the whole topbar element, not just its contents: a desk document
           registers zen through the topbar holder and the band slides away entirely. The desk's
           three clusters include shell-owned chrome (the drawer toggle, the breadcrumb), so
           emptying the band would leave that chrome behind; the band must be GONE. The manuscript
           and EditPage's floating zen chip carry on below. -->
      {#if !topbar.zen}
      <!-- The topbar is a flat, opaque continuation of the sidebar's brand band: same surface and the
           same hairline, no shadow, so the two form one clean header strip across the sidebar seam.
           The height is pinned to the brand band's h-16 (a content-driven navbar drifts with font
           metrics, and the two border-bottoms stop meeting at the seam). Below sm the sidebar is an
           overlay drawer, not a visible band to align against, so the alignment argument does not
           bind there: a desk route's band ruled down to 48px (max-sm:h-12/min-h-12), matching the
           phone-desk band. Office routes keep the full 64px band at every width. -->
      <!-- Chrome fade, the carve-out band: the band leaves but stays nearby, ready to reappear, so
           it fades at quick on the theme's standard curve (the admin root's
           default-transition-timing-function) rather than taking the exit curve's one-band
           reduction the offset itself takes. cairn-chrome-fade's rule (cairn-admin.css) keys the
           transition and its @starting-style entrance under the drawer content's
           data-cairn-zen-used marker, so the fade plays only on the way back out of zen, never on
           a page's first paint, when this band mounts for the first time with nothing to return
           from. The departure is instant, the same limitation that entry-only idiom already
           carries, since the band leaves the DOM outright rather than animating out of it. -->
      <div
        class="cairn-chrome-fade navbar bg-base-100 border-b border-[var(--cairn-card-border)] sticky top-0 z-30 h-16 min-h-16 gap-2 px-4 py-0 lg:px-8"
        class:max-sm:px-2={isDeskRoute}
        class:max-sm:h-12={isDeskRoute}
        class:max-sm:min-h-12={isDeskRoute}
      >
        <!-- The drawer toggle hides once the persistent sidebar stands in for it: at lg on the office
             routes, at xl on a desk route (which keeps the toggle visible through the lg-xl tablet
             band, where the desk sidebar is receded). -->
        <div class="flex-none" class:lg:hidden={!isDeskRoute} class:xl:hidden={isDeskRoute}>
          <!-- A real button, not the checkbox's for=/id= label: it flips drawerOpen directly
               on click, so the opener never routes through the checkbox. -->
          <button
            type="button"
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            aria-controls="cairn-shell-drawer-nav"
            class="btn btn-square btn-ghost"
            onclick={() => {
              drawerOpen = !drawerOpen;
            }}
          >
            <MenuIcon class="size-5" aria-hidden="true" />
          </button>
        </div>
        <!-- Context on the left: the breadcrumb trail inside an entry, the site name on a bare list.
             Hidden on small screens to leave room for the palette trigger. -->
        <div class="hidden min-w-0 max-w-[30%] flex-none sm:block">
          {#if crumbs.length > 1}
            <!-- Each crumb's label truncates to an ellipsis: the wrapping nav is block-level
                 (not the wrapper's inline content), so a text-overflow rule on the wrapper
                 alone never renders one (audit finding). min-w-0 lets the flex-laid label shrink
                 past its content size so truncate can take effect. -->
            <!-- ms-0 cancels only daisyUI's breadcrumb margin, not its list padding: daisyUI
                 5.7.28 pairs `.breadcrumbs { margin-inline-start: -.25rem }` with
                 `.breadcrumbs > ul { padding-inline-start: .25rem }`, and the margin alone was
                 what overflowed this wrapper's flex line by 4px and shrank every crumb into an
                 ellipsis with room to spare. The list's 4px padding stays: it is the room
                 the first crumb's keyboard focus ring needs, since `.breadcrumbs` scroll-clips
                 (overflow-x: auto) anything the ring would otherwise draw past the edge. The
                 first crumb sits 4px inside the band's left edge as a result, which is accepted. -->
            <nav aria-label="Breadcrumb" class="breadcrumbs ms-0 min-w-0 max-w-full p-0 type-body">
              <!-- role="list"/"listitem": the .breadcrumbs > ul > li descendant selector renders
                   every crumb at display: flex, which strips the implicit list role in
                   WebKit/VoiceOver. -->
              <ul class="min-w-0" role="list">
                {#each crumbs as crumb (crumb.href ?? crumb.label)}
                  <li class="min-w-0" role="listitem">
                    {#if crumb.href}
                      <a href={crumb.href} class="min-w-0"><span class="min-w-0 max-w-[9rem] truncate">{crumb.label}</span></a>
                    {:else}
                      <span class="min-w-0 max-w-[9rem] truncate" title={crumb.label}>{crumb.label}</span>
                    {/if}
                  </li>
                {/each}
              </ul>
            </nav>
          {:else}
            <span class="font-semibold">{data.siteName}</span>
          {/if}
        </div>
        {#if isDeskRoute}
          <!-- An open document takes the band: the registered desk snippet (the status and action
               clusters) fills the row to the right of the breadcrumb. The palette trigger and the
               site-wide Publish button stand down so the band has one job here. -->
          {@render topbar.desk?.()}
        {:else}
          <!-- The command-palette trigger fills the center: a quick jump-to over the admin, opened
               here or with Cmd/Ctrl+K. -->
          <div class="flex min-w-0 flex-1 justify-center">
            <button
              type="button"
              onclick={(e) => openPalette(e.currentTarget)}
              aria-haspopup="dialog"
              class="flex max-sm:w-auto w-full max-w-md items-center gap-2 rounded-field border border-[var(--cairn-card-border)] bg-base-200/70 px-3 py-1.5 type-body text-muted transition-colors hover:bg-base-200 hover:text-base-content"
            >
              <SearchIcon class="size-4 shrink-0" aria-hidden="true" />
              <!-- Below `sm` the trigger reads as the icon alone: the surrounding topbar's
                   width leaves too little room for the label, which truncated to an unreadable
                   "S." before this fix. `sr-only`, not `hidden`, keeps the label as the button's
                   accessible name (WCAG 4.1.2) at every width. -->
              <span class="truncate max-sm:sr-only">Search or jump to&hellip;</span>
              <!-- The keyboard shortcut hint is meaningless on a touch device (no ⌘K to press), so
                   it gates on pointer:fine, not only the sm width breakpoint: a touch tablet at or
                   above sm would otherwise still show it. -->
              <kbd class="ml-auto hidden rounded-field border border-[var(--cairn-card-border)] px-1.5 type-label font-medium sm:pointer-fine:inline">&#8984;K</kbd>
            </button>
          </div>
          {#await data.pendingEntries then pending}
            {#if pending && pending.length > 0}
              <div class="flex-none">
                <button type="button" class="btn btn-sm btn-soft btn-primary" aria-haspopup="dialog" aria-controls="cairn-shell-publish-all" onclick={(e) => publishAllDialog?.open(e.currentTarget)}>
                  Publish all ({pending.length})
                </button>
              </div>
            {/if}
          {/await}
        {/if}
        <!-- Below the sm cutoff a desk route folds this into EditPage's overflow menu instead
             of shrinking it in place (the desk band collision fix, audit finding 2): the office
             routes keep it visible at every width, since only the desk band runs out of room. -->
        {#if offersThemeToggle}
        <div class="flex-none" class:max-sm:hidden={isDeskRoute}>
          <button type="button" class="btn btn-square btn-ghost" aria-label="Toggle theme" onclick={toggleTheme}>
            {#if theme === 'cairn-admin'}<MoonIcon class="size-5" aria-hidden="true" />{:else}<SunIcon class="size-5" aria-hidden="true" />{/if}
          </button>
        </div>
        {/if}
      </div>
      {/if}

      <main class="flex-1 p-4 lg:px-10 lg:py-8">
        {#snippet ephemeralNotice()}
          {#if data.contentEphemeral}
            <div role="status" class="alert alert-info mx-auto mb-8 w-full max-w-3xl type-body">
              Edits are held in memory. They're discarded when the dev server stops.
            </div>
          {/if}
        {/snippet}
        {#if isDeskRoute}
          {@render ephemeralNotice()}
          {@render children()}
        {:else}
          <!-- Office screens (posts, media, editors, settings, help) share one content-width cap,
               so a wide viewport does not stretch the list rows into a dead band (audit finding 8).
               The desk manages its manuscript width (EditPage's max-w-[49rem]/[56rem]), so
               the cap applies only off the desk route. -->
          <div class="mx-auto w-full max-w-5xl">
            {@render ephemeralNotice()}
            {@render children()}
          </div>
        {/if}
      </main>

      <AdminDialog bind:this={paletteDialog} aria-label="Commands" backdrop>
        <!-- `pt-1` (4px) matches the page-wide `:focus-visible` ring's outward reach (a 2px
             outline at a 2px offset): with `p-0` otherwise flush, the search input's ring, focused
             on load, would clip against this scrolling box's top edge with no room above it. -->
        <div class="modal-box max-w-xl self-start mt-4 p-0 pt-1 sm:mt-[12vh]">
          <div class="flex items-center gap-2 border-b border-[var(--cairn-card-border)] px-4">
            <SearchIcon class="size-4 shrink-0 text-muted" aria-hidden="true" />
            <input
              bind:value={paletteQuery}
              type="text"
              role="combobox"
              aria-label="Search or jump to"
              placeholder="Search or jump to…"
              class="w-full bg-transparent py-3.5 type-body placeholder:text-muted"
              aria-expanded="true"
              aria-controls={paletteListboxId}
              aria-activedescendant={paletteActiveDescendant}
              autocomplete="off"
              spellcheck="false"
              onkeydown={onPaletteInputKeydown}
            />
          </div>
          <!-- The count region: polite, separate from the active-row narration so neither clobbers
               the other. -->
          <p class="sr-only" role="status" aria-live="polite">
            {paletteResults.length} {paletteResults.length === 1 ? 'result' : 'results'}
          </p>
          <!-- The active-row narration, its polite region. -->
          <p class="sr-only" aria-live="polite">{paletteActiveNarration}</p>

          <!-- The listbox always renders, even with no matches, so the combobox's aria-controls
               always resolves to a real element (WCAG 1.3.1, 4.1.2): an aria-controls pointing at a
               node that does not exist is a broken relationship. The no-match copy lives inside the
               listbox, announced through the count region above rather than as live text of its own,
               and carries role="presentation" (a listbox may own only option/group/presentational
               children). Each result row is a plain <li role="presentation"> wrapping the real <a>
               or <button>: role="option" lives on that inner element, not the <li>, because ARIA 1.2
               treats option as children-presentational, so a focusable descendant under it is
               invalid (axe's nested-interactive rule). tabindex="-1" keeps the option out of the tab
               order, since the combobox pattern moves the active option through
               aria-activedescendant rather than real DOM focus, while the href/onclick still fires
               normally on a real click. daisyUI's .menu :where(li) renders every item at
               display: flex, which strips the implicit listitem role in WebKit/VoiceOver; role="presentation" is explicit either
               way. -->
          <ul
            bind:this={paletteList}
            id={paletteListboxId}
            role="listbox"
            aria-label="Command results"
            class="menu max-h-[60vh] w-full gap-0.5 overflow-y-auto p-2"
          >
            {#if paletteResults.length === 0}
              <li role="presentation" class="px-4 py-6 text-center type-body text-muted">No matches for "{paletteQuery}".</li>
            {:else}
              <!-- The list is derived and stateless, so index keys are safe and href and label can both repeat. -->
              {#each paletteResults as cmd, i (i)}
                <li role="presentation">
                  {#if cmd.href}
<!-- An internal link navigates and the pathname effect closes the palette once the route lands,
                       so it carries no onclick (closing here would cancel the navigation). An external link
                       opens a new tab and leaves this page, so it closes the palette itself. -->
                    <a
                      id={paletteOptionId(i)}
                      role="option"
                      aria-selected={i === paletteActive}
                      tabindex="-1"
                      href={cmd.href}
                      target={cmd.external ? '_blank' : undefined}
                      rel={cmd.external ? 'noopener' : undefined}
                      class={i === paletteActive ? 'bg-base-content/[0.08]' : ''}
                      onclick={cmd.external ? () => paletteDialog?.close() : undefined}
                    >
                      <cmd.icon class="size-4 text-muted" aria-hidden="true" />
                      {cmd.label}
                      {#if cmd.external}<ExternalLinkIcon class="ml-auto size-3.5 opacity-50" aria-hidden="true" />{/if}
                    </a>
                  {:else}
                    <button
                      id={paletteOptionId(i)}
                      role="option"
                      aria-selected={i === paletteActive}
                      tabindex="-1"
                      type="button"
                      class={i === paletteActive ? 'bg-base-content/[0.08]' : ''}
                      onclick={() => runCommand(cmd)}
                    >
                      <cmd.icon class="size-4 text-muted" aria-hidden="true" />
                      {cmd.label}
                    </button>
                  {/if}
                </li>
              {/each}
            {/if}
          </ul>
        </div>
      </AdminDialog>

      {#await data.pendingEntries then pending}
        {#if pending && pending.length > 0}
          {@const groups = groupPending(pending)}
          <AdminDialog bind:this={publishAllDialog} id="cairn-shell-publish-all" aria-labelledby="cairn-shell-publish-all-title" backdrop>
            <div class="modal-box">
              <div class="mb-3 flex items-center justify-between">
                <h2 id="cairn-shell-publish-all-title" class="type-heading font-bold font-[family-name:var(--font-display)]">Publish the whole site?</h2>
                <button type="button" class="btn btn-ghost btn-sm" aria-label="Close" onclick={() => publishAllDialog?.close()}>✕</button>
              </div>
              <p class="type-body">Every entry below goes live in one step.</p>
              {#each groups as group, i (group.label)}
                <p id={`cairn-publish-group-${i}`} class="mt-3 type-label font-semibold uppercase tracking-[0.08em] text-muted">{group.label}</p>
                <ul class="mt-1 type-body" aria-labelledby={`cairn-publish-group-${i}`}>
                  {#each group.rows as row (row.id)}
                    <li>{row.title}</li>
                  {/each}
                </ul>
              {/each}
              <!-- The publishAll named action posts to the absolute /admin catch-all, so the shell's
                   confirm works from every /admin/** route, not just the office views. A full-page
                   post on purpose. Every outcome ends in a 303 to a list with a query flag the
                   list renders, and the posting /admin route never renders a form prop, so a
                   document load carries each answer with no client code. -->
              <form method="POST" action="/admin?/publishAll" class="mt-4 flex justify-end gap-2">
                <CsrfField token={data.csrf} />
                <button type="button" class="btn btn-sm" onclick={() => publishAllDialog?.close()}>Cancel</button>
                <button type="submit" class="btn btn-sm btn-primary">Publish all</button>
              </form>
            </div>
          </AdminDialog>
        {/if}
      {/await}
    </div>

    <div class="drawer-side">
      <!-- A click-to-dismiss backdrop, not a tab stop: it sits before the drawer's nav in
           DOM order, so a focusable button here would land a second toggle ahead of the drawer's
           contents in the tab order. The label's for=/id= click still closes the drawer through
           the checkbox above; the Ctrl/Cmd+B chord and Escape (onDrawerOverlayKeydownCapture)
           are the keyboard routes. -->
      <label for="cairn-shell-drawer" aria-label="Close menu" class="drawer-overlay"></label>
      <!-- role="dialog"/aria-modal only while the drawer is genuinely an overlay (the APG
           treatment): at the persistent breakpoint this is a plain nav landmark beside the document,
           never a modal, so the two attributes stay conditional rather than standing. -->
      <nav
        bind:this={drawerNavEl}
        id="cairn-shell-drawer-nav"
        class="bg-base-100 flex min-h-full w-56 flex-col border-r border-[var(--cairn-card-border)]"
        aria-label="Site content"
        role={isDrawerOverlay ? 'dialog' : undefined}
        aria-modal={isDrawerOverlay ? 'true' : undefined}
      >
        <!-- Brand band, the same height as the topbar. The mark sits in a filled "app-icon" tile, which
             anchors the corner as a deliberate brand object rather than a washed box. The logo and
             wordmark link to the admin home. -->
        <div class="flex h-16 flex-none items-center border-b border-[var(--cairn-card-border)] px-3">
          <a href="/admin" aria-label="Cairn admin home" class="flex items-center gap-2.5 rounded-field px-2 py-1.5 transition-colors hover:bg-base-content/[0.06]">
            <span class="flex h-8 w-8 items-center justify-center rounded-box bg-primary text-primary-content shadow-sm">
              <CairnLogo class="h-5 w-5" />
            </span>
            <!-- cairn-audit-disable-next-line type-scale -- the K4 keming fix raised the wordmark off text-xl because the rn pair merged and "Cairn" read "Caim"; the recipe is documented in .claude/skills/cairn-following-admin-design/references/admin-design-system.md. -->
            <span class="text-[1.375rem] font-semibold font-[family-name:var(--font-display)]">Cairn</span>
            <span class="cairn-chip-quiet rounded-selector px-1.5 py-px type-chip uppercase tracking-[0.12em]">CMS</span>
          </a>
        </div>

        {#snippet navItemList(items: NavItem[], extraClass: string = '')}
          <!-- role="list"/"listitem": daisyUI's .menu :where(li) renders every item at
               display: flex, which strips the implicit list role in WebKit/VoiceOver. -->
          <ul class={`menu menu-sm w-full gap-0.5 p-0 ${extraClass}`} role="list">
            {#each items as item, i (i)}
              {@const att = attentionFor(item.href)}
              <li role="listitem">
                <a
                  href={item.href}
                  class={isActive(item.href)
                    ? 'type-subtitle bg-primary/10 font-semibold text-primary tracking-small-medium'
                    : 'type-subtitle font-medium text-subtle tracking-small-medium'}
                  aria-current={isActive(item.href) ? 'page' : undefined}
                  aria-label={att ? `${item.label}, ${att.count} ${att.label}` : undefined}
                >
                  <item.icon class="size-4" aria-hidden="true" />
                  {item.label}
                  {#if att}
                    <!-- The pill carries no accessible text of its own (the count already joined the
                         link's aria-label above); it is decoration for a sighted user, capped at
                         two digits, and color-independent (the design charter's "color carries no
                         semantics on its own" rule). -->
                    <span
                      class="badge badge-xs border-transparent bg-base-content/10 text-base-content ml-auto"
                      aria-hidden="true"
                    >{attentionDisplay(att.count)}</span>
                  {/if}
                </a>
              </li>
            {/each}
          </ul>
        {/snippet}

        {#snippet navSection(label: string, items: NavItem[], attentionSum: number)}
          {@const sectionCollapsed = collapsed.has(label)}
          {@const showHeaderPill = attentionSum > 0 && sectionCollapsed}
          <details class="px-2" open={!sectionCollapsed} ontoggle={(e) => onToggleSection(label, e.currentTarget.open)}>
            <!-- The header carries the visible children's summed count only while the section is
                 closed, since an open <details> already carries each child's pill (the rollup
                 would double the story); it disappears the instant the section opens, per the
                 collapsed-header rollup contract. -->
            <summary
              class="group/sec flex cursor-pointer select-none items-center gap-2 rounded-field bg-base-content/[0.04] py-2 pl-3 pr-3 type-label font-semibold uppercase tracking-[0.08em] text-muted transition-colors hover:bg-base-content/[0.08] hover:text-base-content"
              aria-label={showHeaderPill ? `${label}, ${attentionSum} pending items` : undefined}
            >
              <span class="truncate">{label}</span>
              {#if showHeaderPill}
                <span
                  class="badge badge-xs border-transparent bg-base-content/10 text-base-content ml-auto"
                  aria-hidden="true"
                >{attentionDisplay(attentionSum)}</span>
              {/if}
              <ChevronRightIcon
                class={`cairn-caret size-3 shrink-0 opacity-50 transition-opacity group-hover/sec:opacity-90 ${showHeaderPill ? '' : 'ml-auto'}`}
                aria-hidden="true"
              />
            </summary>
            {@render navItemList(items, 'mt-1')}
          </details>
        {/snippet}

        <div class="flex-1 space-y-1 overflow-y-auto py-4">
          <!-- shell.nav.items is the whole arranged, filtered scroll area in declaration order: a
               section renders as its collapsible group (a site's declared navLayout
               section); the zero-config default synthesizes no section at all, so its concepts and
               engine screens arrive as loose top-level nodes. A loose node batches with its
               neighbors into a plain, header-less list rather than opening a group of its own. -->
          <!-- Index-keyed on purpose: a label-keyed each would crash on a duplicate; validateNavLayout
               rejects a duplicate section label for a validated site, but the resolver itself does
               not enforce that, so index keys never desync a group's open/closed state from its
               content regardless. This list is fully derived and stateless, and the collapsed-group
               open state derives from the label-keyed `collapsed` Set, not DOM identity. -->
          {#each navGroups as group, i (i)}
            {#if group.kind === 'section'}
              {@render navSection(group.label, group.items, group.attentionSum)}
            {:else}
              <div class="px-2">
                {@render navItemList(group.items)}
              </div>
            {/if}
          {/each}
        </div>

        <!-- The fallback foot: the engine screens the arrangement never referenced (an undeclared
             navLayout deliberately leaves Help unreferenced, reproducing today's standing Help
             foot), pinned below a hairline and styled as a peer of the nav items above it. Every
             engine screen here is already capability-gated by the resolver, so a none-capability
             session (which strips every engine screen) renders no foot band at all. -->
        {#if fallbackItems.length > 0}
        <div class="flex-none border-t border-[var(--cairn-card-border)] px-2 py-2" data-testid="cairn-nav-fallback">
          {@render navItemList(fallbackItems)}
        </div>
        {/if}

        <div class="flex-none border-t border-[var(--cairn-card-border)] px-5 py-4">
          <div class="flex items-center gap-3">
            <div class="avatar avatar-placeholder">
              <div class="bg-neutral text-neutral-content w-9 rounded-full">
                <span class="type-body">{initials}</span>
              </div>
            </div>
            <div class="min-w-0 flex-1">
              <div class="truncate type-body font-medium">{data.user.displayName}</div>
              <div class="truncate type-meta text-muted">{data.user.email}</div>
              <div class="type-label capitalize text-subtle">{data.user.role}</div>
            </div>
          </div>
          <!-- Logout posts to the absolute /admin catch-all, so the shell signs out from every
               /admin/** route, not just the office views. -->
          <form method="POST" action="/admin?/logout" class="mt-4">
            <CsrfField token={data.csrf} />
            <button type="submit" class="btn btn-ghost btn-sm btn-block justify-start">
              <LogOutIcon class="size-4" aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
      </nav>
    </div>
  </div>
</div>
{/if}

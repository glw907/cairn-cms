import { describe, it, expect, beforeEach, afterEach, beforeAll, afterAll, onTestFinished, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import { createRawSnippet, mount, unmount } from 'svelte';
import CairnAdminShell from '../../lib/admin/CairnAdminShell.svelte';
import { resolveNavLayout } from '../../lib/sveltekit/admin-nav.js';
import type { NavLayout } from '../../lib/site/nav-layout.js';
// CairnAdminShell joined to a descendant that fills the topbar holder, the way EditPage does.
import CairnAdminShellDeskHarness from './_CairnAdminShellDeskHarness.svelte';
// CairnAdminShell with a public payload wrapping LoginPage, the way the single mount renders login.
import CairnAdminShellPublicLoginHarness from './_CairnAdminShellPublicLoginHarness.svelte';
import { beforeNavigateCallbacks } from './_app-navigation.js';
import type { BeforeNavigate } from '$app/navigation';
// The compiled sheet carries the real .modal-box sizing and the utility layer (outline-hidden,
// :focus-visible) the palette-inset and focus tests below measure against.
import compiledAdminCss from '../../../dist/admin/cairn-admin.css?inline';

const child = createRawSnippet(() => ({ render: () => '<p>page body</p>' }));

// The authed shell payload. pendingEntries is a streamed promise now, so a default resolves to null
// (GitHub unreachable, so the publish-all action hides); the pending-count tests pass a resolved
// array override. A none-capability payload gets no concepts and no manage-editors capability, the
// same shape shellLoad itself produces (content-routes-shell.ts), so the harness accepts a
// pre-shaped none payload through the `capability` override rather than reconstructing that shape.
// `nav` is built through the same `resolveNavLayout` shellLoad calls for an undeclared navLayout, so
// a fixture always carries exactly the zero-config default arrangement production would produce.
function data(
  canManageEditors: boolean,
  navLabel: string | null = null,
  pathname = '/admin/posts',
  capability: 'owner' | 'editor' | 'none' = canManageEditors ? 'owner' : 'editor',
  attention: Record<string, { count: number; label: string }> = {},
) {
  const role = canManageEditors ? ('owner' as const) : ('editor' as const);
  const concepts = capability === 'none' ? [] : [{ id: 'posts', label: 'Posts' }, { id: 'pages', label: 'Pages' }];
  const editor = { displayName: 'Ed', email: 'ed@example.com', role, capability };
  return {
    public: false as const,
    siteName: 'Test Site',
    user: editor,
    concepts,
    nav: resolveNavLayout({ layout: undefined, concepts, navMenus: navLabel === null ? [] : [{ name: 'primary', label: navLabel }], editor }),
    pathname,
    theme: 'cairn-admin' as const,
    collapsedNav: null as string[] | null,
    csrf: 'test-csrf-token',
    pendingEntries: Promise.resolve(null) as Promise<{ concept: string; id: string; title: string }[] | null>,
    attention,
  };
}

/**
 * Reproduces the zero-config default arrangement (concepts, then the fixed engine screens) as an
 *  explicit declared navLayout, with the site's own custom nodes spliced in right after the
 *  concepts: a component-test-only stand-in for a site declaring both a custom nav entry and the
 *  built-in screens, since the resolver itself no longer folds a legacy config into its default
 *  synthesis. Production's real default-arrangement shape is covered directly in
 *  nav-layout-resolve.test.ts and content-routes-layout.test.ts.
 */
function flatLayoutWith(
  customNav: NavLayout,
  overrides: {
    concepts?: { id: string; label: string }[];
    navMenusLabel?: string | null;
  } = {},
): NavLayout {
  const concepts = overrides.concepts ?? [{ id: 'posts', label: 'Posts' }, { id: 'pages', label: 'Pages' }];
  const navMenusLabel = overrides.navMenusLabel ?? null;
  return [
    ...concepts.map((c) => ({ screen: c.id })),
    ...customNav,
    { screen: 'media' },
    { screen: 'vocabulary' },
    ...(navMenusLabel !== null ? [{ screen: 'nav' }] : []),
    { screen: 'settings' },
    { screen: 'editors' },
  ];
}

// A shell payload built from a declared navLayout tree, resolved the same way shellLoad resolves
// one for real (content-routes-shell.ts): the fixture always carries exactly what the resolver would
// produce for the given declaration, capability, and role.
function dataWithLayout(
  layout: NavLayout,
  overrides: {
    pathname?: string;
    capability?: 'owner' | 'editor' | 'none';
    role?: 'owner' | 'editor';
    navMenusLabel?: string | null;
    /** Several declared menus; wins over `navMenusLabel`. */
    navMenus?: { name: string; label: string }[];
    concepts?: { id: string; label: string }[];
    /**
     * Simulates the persisted `cairn-admin-nav-collapsed` cookie's decoded set: `null` (the
     *  default) means no cookie exists; an array, including an empty one, means the cookie
     *  exists and wins over any declared default.
     */
    collapsedNav?: string[] | null;
    /** Simulates the site's own `attention` dep output, already filtered and keyed by href. */
    attention?: Record<string, { count: number; label: string }>;
  } = {},
) {
  const capability = overrides.capability ?? 'owner';
  const role = overrides.role ?? (capability === 'owner' ? 'owner' : 'editor');
  const concepts = overrides.concepts ?? [{ id: 'posts', label: 'Posts' }, { id: 'pages', label: 'Pages' }];
  const navMenusLabel = overrides.navMenusLabel ?? null;
  const editor = { displayName: 'Ed', email: 'ed@example.com', role, capability };
  return {
    public: false as const,
    siteName: 'Test Site',
    user: editor,
    concepts: capability === 'none' ? [] : concepts,
    nav: resolveNavLayout({ layout, concepts, navMenus: overrides.navMenus ?? (navMenusLabel === null ? [] : [{ name: 'primary', label: navMenusLabel }]), editor }),
    pathname: overrides.pathname ?? '/admin/posts',
    theme: 'cairn-admin' as const,
    collapsedNav: overrides.collapsedNav ?? null,
    csrf: 'test-csrf-token',
    pendingEntries: Promise.resolve(null) as Promise<{ concept: string; id: string; title: string }[] | null>,
    attention: overrides.attention ?? {},
  };
}

describe('CairnAdminShell', () => {
  beforeEach(() => {
    // Clear any theme cookie a prior test wrote so the no-cookie OS-preference branch and the
    // toggle assertions stay deterministic across tests.
    document.cookie = 'cairn-admin-theme=; path=/admin; max-age=0';
  });

  it('never injects a style tag into the host document head', async () => {
    const styleCountBefore = document.head.querySelectorAll('style').length;
    await render(CairnAdminShell, { data: data(true), children: child });
    expect(document.head.querySelectorAll('style').length).toBe(styleCountBefore);
  });

  // The host body-margin reset lives in the compiled sheet's own build (cairn-admin.css's build,
  // not a compensating margin on the drawer root), so it has to be proven against a genuine host
  // body, at either starting margin: the real UA default (8px, nothing else on the page touches
  // it) and a host that already runs something like Tailwind Preflight and zeroes it itself. The
  // outer test document's own body is not a stand-in for either: the ambient test document does
  // not reproduce a UA-default body margin, so nothing this suite could inject into that body
  // would reliably expose a real 8px starting point. A bare iframe with no stylesheet but the one
  // under test gives each case a genuinely blank host instead, real UA default or real zeroed.
  describe('host body-margin reset', () => {
    let iframe: HTMLIFrameElement;

    beforeEach(() => {
      iframe = document.createElement('iframe');
      iframe.style.border = 'none';
      iframe.style.width = '1280px';
      iframe.style.height = '720px';
      document.body.appendChild(iframe);
    });

    afterEach(() => {
      iframe.remove();
    });

    /**
     * A bare iframe document (no stylesheet but the ones passed in `extraHeadCss`), with the
     * compiled admin sheet always last so it wins any tie against an equally-unlayered host rule.
     * @param extraHeadCss any host-authored CSS to install ahead of the compiled sheet (a
     *   Preflight-style reset, say); empty leaves the real UA default as the only starting point.
     * @returns the iframe's own document
     */
    function freshHostDocument(extraHeadCss: string): Document {
      const idoc = iframe.contentDocument!;
      idoc.open();
      idoc.write('<!doctype html><html><head></head><body></body></html>');
      idoc.close();
      if (extraHeadCss) {
        const hostStyle = idoc.createElement('style');
        hostStyle.textContent = extraHeadCss;
        idoc.head.appendChild(hostStyle);
      }
      const adminStyle = idoc.createElement('style');
      adminStyle.textContent = compiledAdminCss;
      idoc.head.appendChild(adminStyle);
      return idoc;
    }

    it('closes the seam on a host carrying the real UA default 8px body margin', () => {
      const idoc = freshHostDocument('');
      const app = mount(CairnAdminShell, { target: idoc.body, props: { data: data(true), children: child } });
      expect(idoc.defaultView!.getComputedStyle(idoc.body).marginLeft).toBe('0px');
      const rect = idoc.querySelector<HTMLElement>('.drawer')!.getBoundingClientRect();
      expect(rect.left).toBe(0);
      expect(rect.width).toBe(idoc.defaultView!.innerWidth);
      unmount(app);
    });

    it('closes the seam on a host that already zeroes body margin itself', () => {
      const idoc = freshHostDocument('body { margin: 0; }');
      const app = mount(CairnAdminShell, { target: idoc.body, props: { data: data(true), children: child } });
      expect(idoc.defaultView!.getComputedStyle(idoc.body).marginLeft).toBe('0px');
      const rect = idoc.querySelector<HTMLElement>('.drawer')!.getBoundingClientRect();
      expect(rect.left).toBe(0);
      expect(rect.width).toBe(idoc.defaultView!.innerWidth);
      unmount(app);
    });
  });

  it('applies the cairn-admin theme and renders the concept nav and child', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByText('page body')).toBeInTheDocument();
    // Scope to the sidebar nav: the topbar breadcrumb also renders a concept link at this depth.
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    await expect.element(sidebar.getByRole('link', { name: 'Posts' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Pages' })).toBeInTheDocument();
    expect(document.querySelector('[data-theme="cairn-admin"]')).not.toBeNull();
  });

  // The notice answers one risk: real writing that a dev-server restart drops. It renders only when
  // the shell payload carries the ephemeral-content member, in the admin voice, as a status alert.
  it('renders the in-memory edits notice only when the payload says the content is ephemeral', async () => {
    const screen = await render(CairnAdminShell, { data: { ...data(true), contentEphemeral: true as const }, children: child });
    const notice = screen.getByRole('status').filter({ hasText: "Edits are held in memory. They're discarded when the dev server stops." });
    await expect.element(notice).toBeVisible();
    expect(notice.element().classList.contains('alert')).toBe(true);
    await screen.unmount();

    const plain = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(plain.getByText('Edits are held in memory.')).not.toBeInTheDocument();
  });

  it('carries a CSRF field in every POST form', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const postForms = screen.container.querySelectorAll('form[method="POST"]');
    const csrfFields = screen.container.querySelectorAll('form[method="POST"] input[name="csrf"]');
    expect(postForms.length).toBeGreaterThan(0);
    expect(csrfFields.length).toBe(postForms.length);
  });

  it('shows the Cairn brand in the sidebar', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByText('Cairn', { exact: true })).toBeInTheDocument();
  });

  it('opens the command palette from the topbar trigger', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    await expect.element(screen.getByRole('combobox', { name: /search or jump to/i })).toBeInTheDocument();
    // A palette-only command confirms the dialog is open (a nav link like Posts also exists in the sidebar).
    await expect.element(screen.getByText('View the live site')).toBeInTheDocument();
  });

  it('gates the palette ⌘K hint on pointer:fine, not only the sm width (audit finding 10)', async () => {
    // A touch tablet at or above sm has no ⌘K to press, so the hint must not show there; the
    // width-only `sm:inline` a touch device at that width would still match, `pointer:fine` names
    // the actual capability instead of guessing it from viewport width.
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const kbd = screen.container.querySelector('kbd')!;
    expect(kbd.className).toContain('hidden');
    expect(kbd.className).toContain('sm:pointer-fine:inline');
    expect(kbd.className).not.toMatch(/(?<!pointer-fine:)\bsm:inline\b/);
  });

  it('closes the command palette once a navigation lands', async () => {
    // A destination command is a plain link that navigates; the palette closes itself from the
    // pathname effect after the route changes, rather than racing a close() against the link's own
    // navigation (which cancelled it). Re-rendering with a new pathname stands in for that nav.
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    expect(document.querySelector<HTMLDialogElement>('dialog.modal')?.open).toBe(true);
    await screen.rerender({ data: data(true, null, '/admin/pages'), children: child });
    expect(document.querySelector<HTMLDialogElement>('dialog.modal')?.open).toBe(false);
  });

  it('marks the palette trigger as opening a dialog', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const trigger = screen.getByRole('button', { name: /search or jump to/i }).element() as HTMLElement;
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('names the palette dialog distinctly from its search input', async () => {
    // The dialog and its input each need their own accessible name; before this fix both carried
    // the same "Search or jump to" string as the placeholder too, so a screen reader announced one
    // string three times.
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.modal')!;
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    const dialogLabel = dialog.getAttribute('aria-label');
    const inputLabel = input.getAttribute('aria-label');
    expect(dialogLabel).toBeTruthy();
    expect(inputLabel).toBeTruthy();
    expect(dialogLabel).not.toBe(inputLabel);
    expect(dialogLabel).not.toBe(input.getAttribute('placeholder'));
  });

  it('renders a site nav entry whose href duplicates a built-in command', async () => {
    // A site entry at '/' shares an href with the built-in View the live site command, so the
    // palette keys by index and both rows render.
    const layout = flatLayoutWith([{ label: 'Home', icon: 'inbox', href: '/' }]);
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.modal')!;
    const labels = Array.from(dialog.querySelectorAll('[role="option"]')).map((el) => el.textContent?.trim() ?? '');
    expect(labels.some((l) => l.includes('Home'))).toBe(true);
    expect(labels.some((l) => l.includes('View the live site'))).toBe(true);
  });

  it('exposes the palette input as a combobox pointed at its listbox', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-expanded')).not.toBeNull();
    const controlsId = input.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    // The controlled element must exist whether or not there are results (WCAG 1.3.1, 4.1.2).
    expect(document.getElementById(controlsId!)).not.toBeNull();
    expect(input.getAttribute('aria-activedescendant')).toBeDefined();
  });

  it('keeps the listbox mounted for a query with no matches, announcing the zero count', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    const controlsId = input.getAttribute('aria-controls')!;
    input.value = 'no such command exists anywhere';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await expect.poll(() => document.getElementById(controlsId)).not.toBeNull();
    const status = document.querySelector('dialog.modal [role="status"]')!;
    await expect.poll(() => status.textContent?.trim()).toBe('0 results');
    // The listbox stays visibly displayed even with no rows, so aria-expanded reports the popup's
    // display state rather than tracking the result count (it would otherwise contradict the DOM).
    expect(input.getAttribute('aria-expanded')).toBe('true');
    // The no-match row carries no role of its own: a listbox may own only option/group/presentation
    // children (axe aria-required-children).
    const noMatchRow = document.getElementById(controlsId)!.querySelector('li')!;
    expect(noMatchRow.getAttribute('role')).toBe('presentation');
  });

  it('carries role="option" on the row itself, not on a nested focusable child (no nested-interactive)', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.modal')!;
    const options = Array.from(dialog.querySelectorAll<HTMLElement>('[role="option"]'));
    expect(options.length).toBeGreaterThan(0);
    for (const option of options) {
      // The option is itself the real <a> or <button>, tabindex="-1" so arrow/Enter (not Tab) drive
      // it, and its wrapping <li> is role="presentation" so exactly one node in the tree is a widget.
      expect(['A', 'BUTTON']).toContain(option.tagName);
      expect(option.getAttribute('tabindex')).toBe('-1');
      expect(option.querySelector('a, button')).toBeNull();
      expect(option.parentElement?.tagName).toBe('LI');
      expect(option.parentElement?.getAttribute('role')).toBe('presentation');
    }
  });

  it('moves the active option on ArrowDown and activates it on Enter, not the first result', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const dialog = document.querySelector<HTMLDialogElement>('dialog.modal')!;
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    input.value = 'p';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await expect.poll(() => dialog.querySelectorAll('[role="option"]').length).toBeGreaterThan(1);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await expect
      .poll(() => dialog.querySelector('[role="option"][aria-selected="true"]'))
      .not.toBeNull();
    // role="option" lives on the real <a>/<button>, not the wrapping <li>.
    const options = Array.from(dialog.querySelectorAll<HTMLElement>('[role="option"]'));
    const activeOption = options.find((el) => el.getAttribute('aria-selected') === 'true')!;
    expect(activeOption).toBeTruthy();
    expect(activeOption).toBe(options[1]);
    expect(input.getAttribute('aria-activedescendant')).toBe(activeOption.id);
    // The active option carries a visible highlight class (mirroring MediaPicker's own active row),
    // so a sighted keyboard user sees which command Enter will run.
    expect(activeOption.className).toContain('bg-base-content/[0.08]');
    expect(options[0].className).not.toContain('bg-base-content/[0.08]');
    const activeLabel = activeOption.textContent?.trim();

    // A capturing listener that prevents the anchor's real navigation stands in for the pointer
    // path a real Enter would take on the active option's own element, proving submitPalette reads
    // the active index rather than the first DOM result.
    let activated = false;
    activeOption.addEventListener(
      'click',
      (e) => {
        e.preventDefault();
        activated = true;
      },
      { capture: true },
    );
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(activated).toBe(true);
    expect(activeLabel).not.toBe(options[0].textContent?.trim());
  });

  it('scrolls the active option into view as ArrowDown moves it (WCAG 2.4.11)', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    const input = screen.getByRole('combobox').element() as HTMLInputElement;
    const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => {});
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await expect.poll(() => scrollIntoView).toHaveBeenCalledWith({ block: 'nearest' });
    scrollIntoView.mockRestore();
  });

  it('renders the built-in engine entries as loose top-level links, not inside a section', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByRole('link', { name: /settings/i })).toBeInTheDocument();
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    expect(sidebar.querySelectorAll('details').length).toBe(0);
    const settingsLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Settings')!;
    expect(settingsLink.closest('details')).toBeNull();
  });

  it('shows the manage-editors link to an owner', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByRole('link', { name: /editors/i })).toBeInTheDocument();
  });

  it('hides the manage-editors link from an editor', async () => {
    const screen = await render(CairnAdminShell, { data: data(false), children: child });
    await expect.element(screen.getByRole('link', { name: /editors/i })).not.toBeInTheDocument();
  });

  it('hides every engine nav item from a none-capability session but keeps the site custom nav', async () => {
    // A none-capability session (the spec's none contract) still authenticates and reaches the
    // shell, but every engine screen (Library, Tags, the nav-menu editor, Settings, Help) 403s it,
    // so the sidebar carries only the site's own custom nav.
    const layout = flatLayoutWith([{ label: 'Roster', icon: 'inbox', href: '/admin/roster' }], {
      navMenusLabel: 'Primary nav',
    });
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { capability: 'none', pathname: '/admin/roster', navMenusLabel: 'Primary nav' }),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    await expect.element(sidebar.getByRole('link', { name: 'Roster' })).toBeInTheDocument();
    expect(sidebar.getByRole('link', { name: 'Library' }).query()).toBeNull();
    expect(sidebar.getByRole('link', { name: 'Tags' }).query()).toBeNull();
    expect(sidebar.getByRole('link', { name: 'Settings' }).query()).toBeNull();
    expect(sidebar.getByRole('link', { name: 'Primary nav' }).query()).toBeNull();
    expect(sidebar.getByRole('link', { name: 'Help' }).query()).toBeNull();
    expect(sidebar.getByRole('link', { name: 'Posts' }).query()).toBeNull();
  });

  it('renders every engine nav item for an editor-capability session (regression pin)', async () => {
    const screen = await render(CairnAdminShell, { data: data(false, 'Primary nav', '/admin/posts', 'editor'), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    await expect.element(sidebar.getByRole('link', { name: 'Posts' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Library' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Tags' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Primary nav' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Settings' })).toBeInTheDocument();
    await expect.element(sidebar.getByRole('link', { name: 'Help' })).toBeInTheDocument();
    expect(sidebar.getByRole('link', { name: /editors/i }).query()).toBeNull();
  });

  it('shows the navigation link when a nav menu is configured', async () => {
    const screen = await render(CairnAdminShell, { data: data(false, 'Primary nav'), children: child });
    await expect.element(screen.getByRole('link', { name: 'Primary nav' })).toBeInTheDocument();
  });

  it('labels the media-library nav entry Library, not Media', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByRole('link', { name: 'Library' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Media', exact: true }).query()).toBeNull();
  });

  it('shows the user identity and a sign-out control in the sidebar', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByText('ed@example.com')).toBeInTheDocument();
    await expect.element(screen.getByText('Ed', { exact: true })).toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: /sign out/i })).toBeInTheDocument();
  });

  it('shows the owner role in the user menu', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(screen.getByText(/owner/i)).toBeInTheDocument();
  });

  it('titles a menu editor by its menu label and marks only its own entry active', async () => {
    const navMenus = [
      { name: 'primary', label: 'Navigation' },
      { name: 'actions', label: 'Action links' },
    ];
    const layout = flatLayoutWith([], { navMenusLabel: 'Navigation' });
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { pathname: '/admin/nav/actions', navMenus }),
      children: child,
    });
    expect(document.title).toBe('Action links · Test Site');
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    const actionsLink = sidebar.getByRole('link', { name: 'Action links' });
    await expect.element(actionsLink).toHaveAttribute('href', '/admin/nav/actions');
    await expect.element(actionsLink).toHaveAttribute('aria-current', 'page');
    const primaryLink = sidebar.getByRole('link', { name: 'Navigation' });
    await expect.element(primaryLink).toHaveAttribute('href', '/admin/nav/primary');
    await expect.element(primaryLink).not.toHaveAttribute('aria-current');
    expect(screen.container.querySelector('nav[aria-label="Breadcrumb"]')).toBeNull();
  });

  it('derives breadcrumbs from the path inside an entry route', async () => {
    const screen = await render(CairnAdminShell, { data: data(true, null, '/admin/posts/2026-05-hello'), children: child });
    await expect.element(screen.getByRole('navigation', { name: /breadcrumb/i })).toBeInTheDocument();
    await expect.element(screen.getByText('2026-05-hello')).toBeInTheDocument();
  });

  it('links the entry crumb back to the desk and adds a History leaf on the history route', async () => {
    const screen = await render(CairnAdminShell, {
      data: data(true, null, '/admin/posts/2026-05-hello/history'),
      children: child,
    });
    const nav = screen.getByRole('navigation', { name: /breadcrumb/i });
    await expect.element(nav).toBeInTheDocument();
    const entryLink = nav.getByRole('link', { name: '2026-05-hello' });
    await expect.element(entryLink).toBeInTheDocument();
    await expect.element(entryLink).toHaveAttribute('href', '/admin/posts/2026-05-hello');
    const crumbList = screen.container.querySelector('nav[aria-label="Breadcrumb"] ul')!;
    // The final crumb names the current page (History) and carries no link, matching how every
    // other crumb trail leaves its own current page unlinked.
    const lastItem = crumbList.lastElementChild!;
    expect(lastItem.textContent?.trim()).toBe('History');
    expect(lastItem.querySelector('a')).toBeNull();
  });

  it('renders the registered desk snippet in the band on a desk route', async () => {
    // A descendant document fills the topbar holder; the shell renders it after the breadcrumb on
    // a desk route (/admin/<concept>/<id>). DeskChild stands in for EditPage's registration.
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    await expect.element(screen.getByTestId('desk-control')).toBeInTheDocument();
  });

  it('stands down the palette trigger and the site Publish button on a desk route', async () => {
    const pending = [{ concept: 'posts', id: '2026-05-hello', title: 'Hello' }];
    const screen = await render(CairnAdminShellDeskHarness, {
      data: { ...data(true, null, '/admin/posts/2026-05-hello'), pendingEntries: Promise.resolve(pending) },
    });
    // The band has one job on a desk route: no command-palette trigger, no site-wide Publish in
    // the topbar (the navbar). The publish-all confirm dialog still exists in the DOM, so scope the
    // check to the navbar rather than the whole container.
    await expect.element(screen.getByTestId('desk-control')).toBeInTheDocument();
    const navbar = screen.container.querySelector('.navbar')!;
    expect(navbar.textContent ?? '').not.toContain('Search or jump to');
    expect(navbar.textContent ?? '').not.toContain('Publish all');
  });

  it('keeps the palette trigger and band as is on a list route (the office is unchanged)', async () => {
    const screen = await render(CairnAdminShellDeskHarness, { data: data(true) });
    // On the office routes the desk snippet never renders, and the palette trigger stays.
    expect(screen.container.textContent ?? '').toContain('Search or jump to');
    expect(screen.container.querySelector('[data-testid="desk-control"]')).toBeNull();
  });

  // S3 Q15: below `sm` the search trigger's own label truncated to an unreadable "S." rather
  // than reading as the icon alone. The label moves to `sr-only` at that width instead of
  // `hidden`, so the trigger's accessible name (WCAG 4.1.2) is unchanged at every width.
  it('keeps the search trigger\'s accessible name once its label is visually hidden below sm', async () => {
    const screen = await render(CairnAdminShellDeskHarness, { data: data(true) });
    await expect
      .element(screen.getByRole('button', { name: 'Search or jump to…', exact: false }))
      .toBeInTheDocument();
  });

  it('toggles the theme on the admin root and persists it to a cookie', async () => {
    // The toggle scopes the cookie to path=/admin (production correctness), but the browser test
    // page is served at "/", so a path=/admin cookie is invisible to document.cookie here. Capture
    // the write through the cookie setter instead, which observes the exact string production sets.
    const writes: string[] = [];
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => 'cairn-admin-theme=cairn-admin', // seed: a light cookie exists, so the OS branch is skipped
      set: (value: string) => {
        writes.push(value);
      },
    });
    try {
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const root = () => screen.container.querySelector('[data-theme]');
      expect(root()?.getAttribute('data-theme')).toBe('cairn-admin');
      await screen.getByRole('button', { name: /dark mode|light mode|toggle theme/i }).click();
      expect(root()?.getAttribute('data-theme')).toBe('cairn-admin-dark');
      expect(writes.some((w) => w.includes('cairn-admin-theme=cairn-admin-dark'))).toBe(true);
      expect(writes.some((w) => w.includes('path=/admin'))).toBe(true);
    } finally {
      // The cookie accessor lives on the prototype; deleting the own override restores it.
      delete (document as { cookie?: unknown }).cookie;
    }
  });

  it('does not warn about host chrome on a clean mount', async () => {
    const errors: string[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => {
      errors.push(args.join(' '));
    });
    await render(CairnAdminShell, { data: data(true), children: child });
    await new Promise((resolve) => setTimeout(resolve, 0)); // let onMount run
    spy.mockRestore();
    expect(errors.join(' ')).not.toContain('rendering inside host chrome');
  });

  it('shows the publish-all trigger with the pending count', async () => {
    const pending = [
      { concept: 'posts', id: '2026-05-01-a', title: 'First post' },
      { concept: 'posts', id: '2026-05-02-b', title: 'Second post' },
      { concept: 'pages', id: 'about', title: 'About us' },
      { concept: 'widgets', id: 'w1', title: 'Widget one' },
    ];
    const screen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries: Promise.resolve(pending) }, children: child });
    await expect.element(screen.getByRole('button', { name: 'Publish all (4)' })).toBeInTheDocument();
  });

  it('confirms a publish-all with the pending titles grouped by concept label', async () => {
    const pending = [
      { concept: 'posts', id: '2026-05-01-a', title: 'First post' },
      { concept: 'posts', id: '2026-05-02-b', title: 'Second post' },
      { concept: 'pages', id: 'about', title: 'About us' },
      { concept: 'widgets', id: 'w1', title: 'Widget one' },
    ];
    const screen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries: Promise.resolve(pending) }, children: child });
    await screen.getByRole('button', { name: 'Publish all (4)' }).click();
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-shell-publish-all-title"]') as HTMLDialogElement;
    expect(dialog.open).toBe(true);
    const text = dialog.textContent ?? '';
    // Configured concepts resolve to their labels; an unknown key falls back to the raw key.
    expect(text).toContain('Posts');
    expect(text).toContain('Pages');
    expect(text).toContain('widgets');
    // Each row shows its title, not its id.
    expect(text).toContain('First post');
    expect(text).toContain('Second post');
    expect(text).toContain('About us');
    expect(text).toContain('Widget one');
    expect(text).not.toContain('2026-05-01-a');
    expect(text).not.toContain('about');
    // The confirm posts the named action to the absolute catch-all with the CSRF field.
    const form = dialog.querySelector('form[action="/admin?/publishAll"]');
    expect(form).not.toBeNull();
    expect(form!.querySelector('input[name="csrf"]')).not.toBeNull();
  });

  it('closes the publish-all dialog once a navigation lands', async () => {
    const pending = [{ concept: 'posts', id: '2026-05-01-a', title: 'First post' }];
    const screen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries: Promise.resolve(pending) }, children: child });
    await screen.getByRole('button', { name: 'Publish all (1)' }).click();
    const dialog = () =>
      screen.container.querySelector('dialog[aria-labelledby="cairn-shell-publish-all-title"]') as HTMLDialogElement;
    expect(dialog().open).toBe(true);
    await screen.rerender({ data: { ...data(true, null, '/admin/pages'), pendingEntries: Promise.resolve(pending) }, children: child });
    expect(dialog().open).toBe(false);
  });

  it('keeps the mobile drawer open when the publish-all dialog mounts', async () => {
    // The confirm mounts only once the streamed pending count resolves, which rebinds its dialog
    // ref. The pathname effect tracks only the path, so that rebind must not close a drawer the
    // editor opened in the meantime. Below lg the drawer is an overlay the effect would close.
    await page.viewport(768, 700);
    onTestFinished(() => page.viewport(1280, 720));
    let resolvePending!: (rows: { concept: string; id: string; title: string }[]) => void;
    const pendingEntries = new Promise<{ concept: string; id: string; title: string }[] | null>((resolve) => {
      resolvePending = resolve;
    });
    const screen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries }, children: child });
    const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    await expect.poll(() => toggle.checked).toBe(true);

    resolvePending([{ concept: 'posts', id: '2026-05-01-a', title: 'First post' }]);
    await expect
      .poll(() => screen.container.querySelector('dialog[aria-labelledby="cairn-shell-publish-all-title"]'))
      .not.toBeNull();
    await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
    expect(toggle.checked).toBe(true);
  });

  it('shows the publish-all trigger even when no concepts are configured', async () => {
    // The confirm posts the named ?/publishAll action to the current page, so a stray pending
    // ref with zero configured concepts no longer reads data.concepts[0].
    const screen = await render(CairnAdminShell, {
      data: { ...data(true), concepts: [], pendingEntries: Promise.resolve([{ concept: 'posts', id: 'a', title: 'Title of a' }]) },
      children: child,
    });
    await expect.element(screen.getByRole('button', { name: /publish all/i })).toBeInTheDocument();
    expect(screen.container.querySelector('form[action="/admin?/publishAll"]')).not.toBeNull();
  });

  it('associates each pending group list with its eyebrow label', async () => {
    const pending = [
      { concept: 'posts', id: '2026-05-01-a', title: 'First post' },
      { concept: 'pages', id: 'about', title: 'About us' },
    ];
    const screen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries: Promise.resolve(pending) }, children: child });
    await screen.getByRole('button', { name: 'Publish all (2)' }).click();
    const dialog = screen.container.querySelector('dialog[aria-labelledby="cairn-shell-publish-all-title"]')!;
    const lists = Array.from(dialog.querySelectorAll('ul[aria-labelledby]'));
    expect(lists.length).toBe(2);
    const labelTexts = lists.map(
      (ul) => dialog.querySelector(`#${ul.getAttribute('aria-labelledby')}`)?.textContent?.trim(),
    );
    expect(labelTexts).toEqual(['Posts', 'Pages']);
  });

  it('hides the publish-all trigger when nothing is pending', async () => {
    const nullScreen = await render(CairnAdminShell, { data: data(true), children: child });
    await expect.element(nullScreen.getByRole('button', { name: /publish all/i })).not.toBeInTheDocument();
    const emptyScreen = await render(CairnAdminShell, { data: { ...data(true), pendingEntries: Promise.resolve([]) }, children: child });
    await expect.element(emptyScreen.getByRole('button', { name: /publish all/i })).not.toBeInTheDocument();
  });

  it('recedes the nav drawer to the xl breakpoint on a desk route (SSR markup, no flash)', async () => {
    // A desk route no longer drops the persistent sidebar outright: it recedes it behind the
    // toggle through the lg-xl tablet band and persists it again at xl (the desk rider).
    // The class is conditional in the rendered markup (no effect flips it), so the chrome state
    // resolves at SSR and never flashes.
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    const drawer = screen.container.querySelector('.drawer')!;
    expect(drawer.classList.contains('lg:drawer-open')).toBe(false);
    expect(drawer.classList.contains('xl:drawer-open')).toBe(true);
  });

  it('keeps the persistent nav drawer at lg on a list (office) route, with no xl-only gate', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const drawer = screen.container.querySelector('.drawer')!;
    expect(drawer.classList.contains('lg:drawer-open')).toBe(true);
    expect(drawer.classList.contains('xl:drawer-open')).toBe(false);
  });

  it('treats the four-segment history route as an office route, not a desk', async () => {
    // Only the edit desk (/admin/<concept>/<id>, exactly three segments) gets desk chrome; a
    // deeper concept path like the history view keeps the office sidebar breakpoint.
    const screen = await render(CairnAdminShell, {
      data: data(true, null, '/admin/posts/2026-05-hello/history'),
      children: child,
    });
    const drawer = screen.container.querySelector('.drawer')!;
    expect(drawer.classList.contains('lg:drawer-open')).toBe(true);
    expect(drawer.classList.contains('xl:drawer-open')).toBe(false);
  });

  it('reserves room for the fixed persistent sidebar at the route kind\'s own breakpoint', async () => {
    // Regression guard for the production scroll-bleed report: the desktop sidebar is `position:
    // fixed` (cairn-admin.css), which needs `drawer-content` to reserve its own width instead of
    // relying on grid track sizing (an out-of-flow item contributes no track width). An office
    // route reserves it at lg; a desk route reserves it at xl instead (the desk rider).
    const listScreen = await render(CairnAdminShell, { data: data(true), children: child });
    const listContent = listScreen.container.querySelector('.drawer-content')!;
    expect(listContent.classList.contains('lg:ml-56')).toBe(true);
    expect(listContent.classList.contains('xl:ml-56')).toBe(false);

    const deskScreen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    const deskContent = deskScreen.container.querySelector('.drawer-content')!;
    expect(deskContent.classList.contains('lg:ml-56')).toBe(false);
    expect(deskContent.classList.contains('xl:ml-56')).toBe(true);
  });

  it('keeps the persistent nav drawer on a deep custom-nav route (path depth alone is not a desk route)', async () => {
    // /admin/team/events is a developer's own custom nav section entry, three path segments deep,
    // but it is not a document editor: the second segment names no content concept. Path depth
    // alone once misclassified this as a desk route and receded the persistent sidebar to the
    // toggle-controlled mobile overlay, which read as the sidebar sliding away on an ordinary
    // desktop nav click.
    const layout: NavLayout = [
      { label: 'Team', children: [{ label: 'Events', icon: 'calendar', href: '/admin/team/events' }] },
    ];
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { pathname: '/admin/team/events' }),
      children: child,
    });
    const drawer = screen.container.querySelector('.drawer')!;
    expect(drawer.classList.contains('lg:drawer-open')).toBe(true);
  });

  it('does not collapse or persist a nav-section collapse on a desktop navigation', async () => {
    // A pathname change alone must never touch the collapsed-section state or its cookie: that
    // state is owned solely by the section's own toggle. Regression guard for the drawer's
    // pathname effect, which resets other navigation-scoped UI (the palette, drawerOpen) but must
    // leave the persisted `collapsed` set alone. The flat default carries no section of its own, so
    // this fixture declares one navLayout section to exercise the toggle.
    document.cookie = 'cairn-admin-nav-collapsed=; path=/admin; max-age=0';
    const layout: NavLayout = [
      { label: 'Team', children: [{ label: 'Events', icon: 'calendar', href: '/admin/team/events' }] },
    ];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    await expect.element(screen.getByText('Team', { exact: true })).toBeInTheDocument();
    await screen.rerender({ data: dataWithLayout(layout, { pathname: '/admin/pages' }), children: child });
    const details = screen.container.querySelector('details')!;
    expect(details.open).toBe(true);
    expect(document.cookie).not.toContain('cairn-admin-nav-collapsed=');
  });

  it('shows the drawer toggle through the tablet band on a desk route, hiding only at xl', async () => {
    // A desk route recedes the sidebar behind the toggle through lg-xl (the desk rider), so the
    // toggle stays visible there and only hides once the sidebar persists again at xl. An office
    // route's persistent sidebar stands in for the toggle starting at lg.
    const deskScreen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    const deskToggleWrap = deskScreen.container.querySelector('[aria-label="Open menu"]')!.parentElement!;
    expect(deskToggleWrap.classList.contains('lg:hidden')).toBe(false);
    expect(deskToggleWrap.classList.contains('xl:hidden')).toBe(true);

    const listScreen = await render(CairnAdminShell, { data: data(true), children: child });
    const listToggleWrap = listScreen.container.querySelector('[aria-label="Open menu"]')!.parentElement!;
    expect(listToggleWrap.classList.contains('lg:hidden')).toBe(true);
    expect(listToggleWrap.classList.contains('xl:hidden')).toBe(false);
  });

  it('rules the topbar band to 48px below sm on a desk route, staying 64px at sm and up', async () => {
    // Below sm the sidebar is an overlay drawer, not a visible band to align the navbar against, so
    // the brand-band alignment argument (h-16/min-h-16) does not bind there: a desk route rules its
    // band down to max-sm:h-12/min-h-12, matching the C1 phone-desk band (EditPage's own
    // Details aside offset follows the same ruling).
    const deskScreen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    const deskNavbar = deskScreen.container.querySelector('.navbar')!;
    expect(deskNavbar.classList.contains('h-16')).toBe(true);
    expect(deskNavbar.classList.contains('min-h-16')).toBe(true);
    expect(deskNavbar.classList.contains('max-sm:h-12')).toBe(true);
    expect(deskNavbar.classList.contains('max-sm:min-h-12')).toBe(true);

    // An office route (a concept list) keeps the full 64px band at every width: only the desk band
    // runs out of room below sm.
    const listScreen = await render(CairnAdminShell, { data: data(true), children: child });
    const listNavbar = listScreen.container.querySelector('.navbar')!;
    expect(listNavbar.classList.contains('h-16')).toBe(true);
    expect(listNavbar.classList.contains('min-h-16')).toBe(true);
    expect(listNavbar.classList.contains('max-sm:h-12')).toBe(false);
    expect(listNavbar.classList.contains('max-sm:min-h-12')).toBe(false);
  });

  it('recedes the persistent sidebar under zen at every width, and restores it on exit', async () => {
    // Zen is an explicit, reversible editor choice (plan-locked call 1,
    // https://github.com/glw907/cairn-cms/blob/pre-agent-first/docs/plans/2026-07-15-admin-reorganization.md): the persistent sidebar joins the
    // topbar in stepping back so the manuscript takes the whole frame, at every width, not just the
    // desk route's tablet band. The overlay checkbox keeps reaching the nav under zen; only the
    // persistent breakpoint classes recede.
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
      zen: true,
    });
    const drawer = () => screen.container.querySelector('.drawer')!;
    const content = () => screen.container.querySelector('.drawer-content')!;
    expect(drawer().classList.contains('lg:drawer-open')).toBe(false);
    expect(drawer().classList.contains('xl:drawer-open')).toBe(false);
    expect(content().classList.contains('lg:ml-56')).toBe(false);
    expect(content().classList.contains('xl:ml-56')).toBe(false);

    await screen.rerender({ data: data(true, null, '/admin/posts/2026-05-hello'), zen: false });
    expect(drawer().classList.contains('xl:drawer-open')).toBe(true);
    expect(content().classList.contains('xl:ml-56')).toBe(true);
  });

  it('withholds data-cairn-frame-ready until one animation frame after mount, so the first paint never carries it', async () => {
    // The frame-offset transition (cairn-admin.css) is gated on this attribute so a restored
    // localStorage preference cannot animate the very frame that first paints it: absent
    // immediately after mount, present only once a frame has actually elapsed.
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
      zen: false,
    });
    const content = () => screen.container.querySelector('.drawer-content')!;
    expect(content().hasAttribute('data-cairn-frame-ready')).toBe(false);
    await expect.poll(() => content().hasAttribute('data-cairn-frame-ready')).toBe(true);
  });

  it('marks the drawer content zen-used only after zen first turns on, and keeps the mark after exiting', async () => {
    // The chrome regions' entrance fade (cairn-admin.css) keys off this attribute so it never
    // plays on a page's first paint, only on the return from zen; a page that never enters zen
    // should never carry it at all.
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
      zen: false,
    });
    const content = () => screen.container.querySelector('.drawer-content')!;
    expect(content().hasAttribute('data-cairn-zen-used')).toBe(false);

    await screen.rerender({ data: data(true, null, '/admin/posts/2026-05-hello'), zen: true });
    await expect.poll(() => content().hasAttribute('data-cairn-zen-used')).toBe(true);

    // Exiting zen leaves the mark in place, since the fade is for the return trip.
    await screen.rerender({ data: data(true, null, '/admin/posts/2026-05-hello'), zen: false });
    expect(content().hasAttribute('data-cairn-zen-used')).toBe(true);
  });

  it('clears the zen-used mark on a genuine navigation once zen is off, so a client-side nav to a new document carries no stale fade', async () => {
    // The shell is a shared layout: a SvelteKit client-side navigation (list -> edit) reuses this
    // same mounted instance rather than remounting it, so without a navigation-scoped reset the
    // mark set by an earlier document's zen session would carry into a document that never used
    // zen, fading in its chrome on an ordinary first mount. `beforeNavigate` is what SvelteKit
    // fires only on a genuine navigation, unlike an effect keyed off the shell's own `data` prop.
    const countBefore = beforeNavigateCallbacks.length;
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
      zen: false,
    });
    expect(beforeNavigateCallbacks.length).toBe(countBefore + 1);
    const guard = beforeNavigateCallbacks[beforeNavigateCallbacks.length - 1];
    const content = () => screen.container.querySelector('.drawer-content')!;
    const navigation = {} as unknown as BeforeNavigate;

    await screen.rerender({ data: data(true, null, '/admin/posts/2026-05-hello'), zen: true });
    await expect.poll(() => content().hasAttribute('data-cairn-zen-used')).toBe(true);

    // A navigation that lands while zen is still active never clears the mark out from under an
    // active session.
    guard(navigation);
    expect(content().hasAttribute('data-cairn-zen-used')).toBe(true);

    // Exiting zen, then navigating, clears it: the next document mounts with no inherited mark.
    await screen.rerender({ data: data(true, null, '/admin/posts/2026-05-hello'), zen: false });
    guard(navigation);
    await expect.poll(() => content().hasAttribute('data-cairn-zen-used')).toBe(false);
  });

  it('lays out the shell as nested drawer regions, not merely styled parts', async () => {
    // The visual proof of the shell confirms only "styled", not "laid out": a DaisyUI nested-scoping
    // bug once shipped a non-rendering (display:block) drawer whose classes were all present. This
    // guards the structure itself, the drawer regions present and correctly nested. data(true) is an
    // owner on the default /admin/posts list route (the persistent office shell). The first arg of
    // data(...) selects owner vs editor; the pathname stays /admin/posts, a list route.
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const drawer = screen.container.querySelector('.drawer')!;
    expect(drawer).not.toBeNull();
    // :scope > so a regression that flattens or detaches a region (the display:block failure mode)
    // fails, rather than matching a descendant anywhere in the subtree.
    const content = drawer.querySelector(':scope > .drawer-content');
    const side = drawer.querySelector(':scope > .drawer-side');
    expect(content).not.toBeNull();
    expect(side).not.toBeNull();
    // The topbar lives inside the content region, the sidebar nav inside the side region.
    expect(content!.querySelector('.navbar')).not.toBeNull();
    expect(side!.querySelector('nav[aria-label="Site content"]')).not.toBeNull();
  });

  it('toggles the drawer with Ctrl+B', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const toggle = () => screen.container.querySelector('#cairn-shell-drawer') as HTMLInputElement;
    const before = toggle().checked;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    await expect.poll(() => toggle().checked).toBe(!before);
  });

  it('exposes the drawer opener as a button whose aria-expanded mirrors the drawer state', async () => {
    // The opener is lg:hidden, so the compiled sheet removes it from the accessibility tree at the
    // suite's ambient 1280x720 (the persistent-sidebar breakpoint). This test drops below lg,
    // where a reader actually meets the opener, and restores the ambient default after.
    await page.viewport(768, 700);
    onTestFinished(() => page.viewport(1280, 720));
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const opener = screen.getByRole('button', { name: 'Open menu' });
    await expect.element(opener).toHaveAttribute('aria-expanded', 'false');
    const drawerNav = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"]')!;
    expect(drawerNav.id.length).toBeGreaterThan(0);
    await expect.element(opener).toHaveAttribute('aria-controls', drawerNav.id);
    await opener.click();
    await expect.element(opener).toHaveAttribute('aria-expanded', 'true');
  });

  it('moves focus into the drawer nav on Ctrl+B open, and restores it on Ctrl+B close', async () => {
    // The overlay drawer covers the editor at every width the shortcut opens it over; a shortcut
    // toggle that left focus behind on the obscured trigger would strand a keyboard user. Opening
    // moves focus to the first focusable element inside the drawer's own nav; closing returns it to
    // whatever was focused beforehand. The focus-trap effect is keyed on isDrawerOverlay, which is
    // false at the suite's ambient 1280x720 (the persistent-sidebar breakpoint), so this test drops
    // below lg itself and restores the ambient default after (the palette-inset block's pattern).
    await page.viewport(768, 700);
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const searchTrigger = (await screen.getByRole('button', { name: /search or jump to/i }).element()) as HTMLElement;
    searchTrigger.focus();
    expect(document.activeElement).toBe(searchTrigger);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    const brandLink = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"] a')!;
    await expect.poll(() => document.activeElement).toBe(brandLink);

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
    await expect.poll(() => document.activeElement).toBe(searchTrigger);
    await page.viewport(1280, 720);
  });

  // Task 8: the drawer's deferred APG modal-dialog treatment. It applies only while the drawer is
  // open AND rendering as an overlay (below the office route's lg breakpoint here), never at the
  // persistent-sidebar breakpoint, so every test below opens at a narrow viewport and the suite's
  // ambient 1280x720 default is restored once at the end (the same pattern the palette-inset block
  // uses).
  describe('drawer APG dialog treatment (Task 8)', () => {
    afterAll(async () => {
      await page.viewport(1280, 720);
    });

    it('gives the open overlay drawer role="dialog" and aria-modal="true", absent while closed', async () => {
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const nav = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"]')!;
      expect(nav.getAttribute('role')).toBeNull();
      expect(nav.getAttribute('aria-modal')).toBeNull();

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      await expect.poll(() => nav.getAttribute('role')).toBe('dialog');
      expect(nav.getAttribute('aria-modal')).toBe('true');
    });

    it('never applies the dialog role at the persistent-sidebar breakpoint, even with the checkbox checked', async () => {
      // The office route persists the sidebar at lg (1024px); 1280 clears it, so the checkbox can
      // still flip true (Ctrl+B always toggles it) while the drawer renders beside the document,
      // never over it.
      await page.viewport(1280, 720);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const nav = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"]')!;
      const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      await expect.poll(() => toggle.checked).toBe(true);
      expect(nav.getAttribute('role')).toBeNull();
      expect(nav.getAttribute('aria-modal')).toBeNull();
    });

    it('marks the document content inert while the overlay is open, interactive again once it closes', async () => {
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const content = screen.container.querySelector<HTMLElement>('.drawer-content')!;
      expect(content.inert).toBe(false);

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      await expect.poll(() => content.inert).toBe(true);

      const brandLink = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"] a')!;
      await expect.poll(() => document.activeElement).toBe(brandLink);
      brandLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await expect.poll(() => content.inert).toBe(false);
    });

    it('never marks the document content inert at the persistent-sidebar breakpoint', async () => {
      await page.viewport(1280, 720);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const content = screen.container.querySelector<HTMLElement>('.drawer-content')!;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
      await expect.poll(() => toggle.checked).toBe(true);
      expect(content.inert).toBe(false);
    });

    it('traps Tab within the drawer nav while it is an open overlay', async () => {
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      const nav = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"]')!;
      await expect.poll(() => nav.getAttribute('role')).toBe('dialog');

      const focusables = nav.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      await expect.poll(() => document.activeElement).toBe(first);

      // Forward Tab off the last focusable wraps to the first.
      last.focus();
      last.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      await expect.poll(() => document.activeElement).toBe(first);

      // Shift+Tab off the first focusable wraps to the last.
      first.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }),
      );
      await expect.poll(() => document.activeElement).toBe(last);
    });

    it('does not trap Tab at the persistent-sidebar breakpoint', async () => {
      await page.viewport(1280, 720);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
      await expect.poll(() => toggle.checked).toBe(true);

      const nav = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"]')!;
      const brandLink = nav.querySelector<HTMLElement>('a')!;
      brandLink.focus();
      brandLink.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }),
      );
      // No trap engaged: the default action is left alone, so nothing here redirects focus back
      // into the nav (the real browser would move focus to whatever precedes it in tab order).
      expect(document.activeElement).toBe(brandLink);
    });

    it('closes the overlay drawer on Escape without also triggering another window Escape handler', async () => {
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      await expect.poll(() => toggle.checked).toBe(true);
      const brandLink = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"] a')!;
      await expect.poll(() => document.activeElement).toBe(brandLink);

      // A stand-in for another window Escape handler (EditPage's zen/details listener, a dialog's
      // own listener): the drawer's capture-phase handler must claim the event first and stop it
      // from ever reaching a bubble-phase listener like this one.
      const otherEscapeHandler = vi.fn();
      window.addEventListener('keydown', otherEscapeHandler);
      try {
        brandLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await expect.poll(() => toggle.checked).toBe(false);
        expect(otherEscapeHandler).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener('keydown', otherEscapeHandler);
      }
    });

    it('restores focus on an Escape close, the same contract the Ctrl+B close keeps', async () => {
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const searchTrigger = (await screen.getByRole('button', { name: /search or jump to/i }).element()) as HTMLElement;
      searchTrigger.focus();

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true }));
      const brandLink = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"] a')!;
      await expect.poll(() => document.activeElement).toBe(brandLink);

      brandLink.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await expect.poll(() => document.activeElement).toBe(searchTrigger);
    });

    it('moves focus into the drawer nav on a pointer/checkbox open, not just Ctrl+B, and restores it on close', async () => {
      // Finding 1 (BLOCKING review fold): the focus-in move and drawerRestoreFocusEl capture used
      // to live only inside the Ctrl+B branch, so a pointer/hamburger open (the checkbox this test
      // toggles directly, with no keydown at all) set role="dialog"/aria-modal="true" while DOM
      // focus stayed outside the dialog, and no restore effect fired on close. The checkbox is what
      // the hamburger label and a touch tap actually flip, so toggling it here (not clicking the
      // label, since the checkbox is the real DaisyUI drawer-state input) proves the fix is keyed
      // on isDrawerOverlay rather than living in the keydown handler.
      await page.viewport(768, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      const searchTrigger = (await screen.getByRole('button', { name: /search or jump to/i }).element()) as HTMLElement;
      searchTrigger.focus();
      expect(document.activeElement).toBe(searchTrigger);

      const toggle = screen.container.querySelector<HTMLInputElement>('#cairn-shell-drawer')!;
      toggle.click();
      await expect.poll(() => toggle.checked).toBe(true);

      const brandLink = screen.container.querySelector<HTMLElement>('nav[aria-label="Site content"] a')!;
      await expect.poll(() => document.activeElement).toBe(brandLink);

      toggle.click();
      await expect.poll(() => toggle.checked).toBe(false);
      await expect.poll(() => document.activeElement).toBe(searchTrigger);
    });

    it('leaves Escape alone while the drawer is closed, so another window handler still sees it', async () => {
      await page.viewport(768, 700);
      await render(CairnAdminShell, { data: data(true), children: child });
      const otherEscapeHandler = vi.fn();
      window.addEventListener('keydown', otherEscapeHandler);
      try {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(otherEscapeHandler).toHaveBeenCalledTimes(1);
      } finally {
        window.removeEventListener('keydown', otherEscapeHandler);
      }
    });
  });

  it('posts the logout form to the absolute /admin?/logout catch-all', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const form = screen.container.querySelector('form[action="/admin?/logout"]');
    expect(form).not.toBeNull();
    expect(form!.querySelector('input[name="csrf"]')).not.toBeNull();
  });

  it('renders a custom navLayout entry as a sidebar link to its href', async () => {
    const layout = flatLayoutWith([{ label: 'Signups', icon: 'inbox', href: '/admin/signups' }]);
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    await expect.element(sidebar.getByRole('link', { name: 'Signups' })).toBeInTheDocument();
  });

  it('renders a custom navLayout section as the only collapsible group, beside the loose defaults', async () => {
    const layout = flatLayoutWith([
      { label: 'Team', children: [{ label: 'Events', icon: 'calendar', href: '/admin/team/events' }] },
    ]);
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    await expect.element(screen.getByText('Team')).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Events' })).toBeInTheDocument();
    // Team is the only collapsible group: the flat default's concepts and engine screens render as
    // loose links beside it, not folded into a second section.
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const details = sidebar.querySelectorAll('details');
    expect(details).toHaveLength(1);
    expect(details[0].querySelector('summary')?.textContent?.trim()).toBe('Team');
    const postsLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Posts')!;
    expect(postsLink.closest('details')).toBeNull();
  });

  it('renders without throwing when a navLayout section is literally named Core', async () => {
    // With no synthesized Core group, a site section literally named "Core" no longer collides with
    // anything (plan-locked call 3); this guard keeps the no-throw contract with its expected shape,
    // one declared section beside the loose defaults.
    const layout = flatLayoutWith([
      { label: 'Core', children: [{ label: 'Roster', icon: 'users', href: '/admin/roster' }] },
    ]);
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const details = sidebar.querySelectorAll('details');
    expect(details).toHaveLength(1);
    expect(details[0].querySelector('summary')?.textContent?.trim()).toBe('Core');
    expect(Array.from(details[0].querySelectorAll('a')).map((a) => a.textContent?.trim())).toEqual(['Roster']);
    // The default's loose engine entries sit beside the declared section, not inside it.
    const postsLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Posts')!;
    expect(postsLink.closest('details')).toBeNull();
  });

  it('omits an owner-only custom entry the payload has already role-filtered out', async () => {
    // The shell receives an already-role-filtered customNav (the server hides an owner-only entry
    // from a non-owner), so an editor payload simply carries no such entry and the link is absent.
    const screen = await render(CairnAdminShell, { data: data(false), children: child });
    expect(screen.container.querySelector('a[href="/admin/signups"]')).toBeNull();
  });

  it('emits exactly one strict-origin referrer meta in the head for an authed payload', async () => {
    await render(CairnAdminShell, { data: data(true), children: child });
    const metas = document.head.querySelectorAll('meta[name="referrer"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]).toHaveAttribute('content', 'strict-origin');
  });

  it('adds no referrer meta of its own for a public payload, so LoginPage inside it leaves exactly one', async () => {
    await render(CairnAdminShell, {
      data: { public: true as const, siteName: 'Test Site', theme: 'cairn-admin' as const },
      children: child,
    });
    expect(document.head.querySelectorAll('meta[name="referrer"]')).toHaveLength(0);
  });

  it('leaves exactly one strict-origin referrer meta when a public payload wraps LoginPage', async () => {
    await render(CairnAdminShellPublicLoginHarness);
    const metas = document.head.querySelectorAll('meta[name="referrer"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]).toHaveAttribute('content', 'strict-origin');
  });

  it('renders only the children bare for a public payload, with no chrome', async () => {
    const screen = await render(CairnAdminShell, {
      data: { public: true as const, siteName: 'Test Site', theme: 'cairn-admin' as const },
      children: child,
    });
    await expect.element(screen.getByText('page body')).toBeInTheDocument();
    // No sidebar nav, no drawer, no logout form: the login/confirm pages render with no chrome.
    expect(screen.container.querySelector('nav[aria-label="Site content"]')).toBeNull();
    expect(screen.container.querySelector('.drawer')).toBeNull();
    expect(screen.container.querySelector('form[action="/admin?/logout"]')).toBeNull();
  });

  it('renders the zero-config default arrangement flat: loose items in order, zero sections, Help alone in the foot', async () => {
    // The default synthesis (an undeclared navLayout) is flat: the concepts, then the engine
    // screens in order, all as loose top-level links with no wrapping section; Help is left
    // unreferenced, so it resolves into the fallback foot band. A declared layout that reproduces
    // that shape and splices in a site's own entry after the concepts keeps the same order.
    const layout = flatLayoutWith([{ label: 'Signups', icon: 'inbox', href: '/admin/signups' }], {
      navMenusLabel: 'Primary nav',
    });
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { navMenusLabel: 'Primary nav' }),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    // Scope to the items scroll area, below the brand band, which also renders a link.
    const items = sidebar.querySelector('.flex-1.space-y-1')!;
    expect(items.querySelectorAll('details').length).toBe(0); // no section wraps the default.
    const foot = sidebar.querySelector('[data-testid="cairn-nav-fallback"]');
    expect(foot).not.toBeNull();
    const looseLabels = Array.from(items.querySelectorAll('a')).map((a) => a.textContent?.trim());
    expect(looseLabels).toEqual([
      'Posts',
      'Pages',
      'Signups',
      'Library',
      'Tags',
      'Primary nav',
      'Settings',
      'Editors',
    ]);
    expect(Array.from(foot!.querySelectorAll('a')).map((a) => a.textContent?.trim())).toEqual(['Help']);
  });

  it('renders an arranged navLayout in declared order, with a relabel and a fallback foot', async () => {
    const layout: NavLayout = [
      { label: 'Content', children: [{ screen: 'posts' }, { screen: 'pages' }] },
      {
        label: 'Site',
        children: [
          { screen: 'media' },
          { screen: 'vocabulary' },
          { screen: 'settings', label: 'Site settings' },
          { screen: 'editors' },
        ],
      },
      // help is deliberately unreferenced: it falls back to the foot band.
    ];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const sections = Array.from(sidebar.querySelectorAll('details')).map((d) => ({
      label: d.querySelector('summary')!.textContent?.trim(),
      links: Array.from(d.querySelectorAll('a')).map((a) => a.textContent?.trim()),
    }));
    expect(sections).toEqual([
      { label: 'Content', links: ['Posts', 'Pages'] },
      { label: 'Site', links: ['Library', 'Tags', 'Site settings', 'Editors'] },
    ]);
    expect(sidebar.querySelector('summary')?.textContent).not.toContain('Settings');
    const foot = sidebar.querySelector('[data-testid="cairn-nav-fallback"]');
    expect(Array.from(foot!.querySelectorAll('a')).map((a) => a.textContent?.trim())).toEqual(['Help']);
  });

  it('renders an engine ref icon override in place of the engine-owned glyph', async () => {
    const layout: NavLayout = [{ screen: 'settings', icon: 'banknote' }];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    const settingsLink = sidebar.getByRole('link', { name: 'Settings' }).element() as HTMLElement;
    expect(settingsLink.querySelector('svg.lucide-banknote')).not.toBeNull();
    expect(settingsLink.querySelector('svg.lucide-settings')).toBeNull();
  });

  it('renders the engine-owned glyph when the ref declares no icon override', async () => {
    const layout: NavLayout = [{ screen: 'settings' }];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' });
    const settingsLink = sidebar.getByRole('link', { name: 'Settings' }).element() as HTMLElement;
    expect(settingsLink.querySelector('svg.lucide-settings')).not.toBeNull();
  });

  it('renders a section declared collapsed: true closed when no cookie exists', async () => {
    const layout: NavLayout = [
      { label: 'Content', children: [{ screen: 'posts' }, { screen: 'pages' }] },
      { label: 'Site', collapsed: true, children: [{ screen: 'settings' }] },
    ];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const details = Array.from(sidebar.querySelectorAll('details'));
    const content = details.find((d) => d.querySelector('summary')?.textContent?.trim() === 'Content')!;
    const site = details.find((d) => d.querySelector('summary')?.textContent?.trim() === 'Site')!;
    expect(content.open).toBe(true);
    expect(site.open).toBe(false);
  });

  it('lets a persisted cookie override the declared collapse default in both directions', async () => {
    const layout: NavLayout = [
      { label: 'Content', collapsed: true, children: [{ screen: 'posts' }, { screen: 'pages' }] },
      { label: 'Site', children: [{ screen: 'settings' }] },
    ];
    // The cookie reopens the declared-collapsed "Content" and closes the declared-open "Site":
    // its set wins entirely, regardless of what the declaration says either way.
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { collapsedNav: ['Site'] }),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const details = Array.from(sidebar.querySelectorAll('details'));
    const content = details.find((d) => d.querySelector('summary')?.textContent?.trim() === 'Content')!;
    const site = details.find((d) => d.querySelector('summary')?.textContent?.trim() === 'Site')!;
    expect(content.open).toBe(true);
    expect(site.open).toBe(false);
  });

  it('lets an empty persisted cookie reopen every declared-collapsed section (a present cookie, not an absent one)', async () => {
    // A visitor who reopens the only declared-collapsed section writes the cookie to the empty
    // string; the decoded set is empty, but the cookie itself exists, so it must still win over
    // the declared default rather than being mistaken for no cookie at all.
    const layout: NavLayout = [
      { label: 'Content', children: [{ screen: 'posts' }, { screen: 'pages' }] },
      { label: 'Site', collapsed: true, children: [{ screen: 'settings' }] },
    ];
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { collapsedNav: [] }),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    const details = Array.from(sidebar.querySelectorAll('details'));
    const site = details.find((d) => d.querySelector('summary')?.textContent?.trim() === 'Site')!;
    expect(site.open).toBe(true);
  });

  it('still persists a toggle away from a declared-open starting state to the cookie', async () => {
    // "Site" declares no collapse default (open, today's behavior); closing it from that starting
    // state must still write the cookie, exactly as it does for the flat default arrangement. The
    // cookie writer scopes to path=/admin (production correctness), invisible to document.cookie on
    // the test page's own "/" path, so the write is captured through the setter instead (the same
    // technique the theme-cookie test above uses).
    const writes: string[] = [];
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => '',
      set: (value: string) => {
        writes.push(value);
      },
    });
    try {
      const layout: NavLayout = [{ label: 'Site', children: [{ screen: 'settings' }] }];
      const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
      const details = screen.container.querySelector('details')!;
      expect(details.open).toBe(true);
      details.querySelector<HTMLElement>('summary')!.click();
      await expect.poll(() => writes.length > 0).toBe(true);
      expect(details.open).toBe(false);
      expect(writes.some((w) => w.includes('cairn-admin-nav-collapsed=Site'))).toBe(true);
    } finally {
      delete (document as { cookie?: unknown }).cookie;
    }
  });

  it('renders loose top-level nodes between sections, batched outside any collapsible group', async () => {
    const layout: NavLayout = [
      { screen: 'posts' },
      { label: 'Site', children: [{ screen: 'settings' }] },
      { label: 'Roster', icon: 'inbox', href: '/admin/roster' },
    ];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    await expect.element(screen.getByRole('link', { name: 'Posts' })).toBeInTheDocument();
    await expect.element(screen.getByRole('link', { name: 'Roster' })).toBeInTheDocument();
    // Neither loose node opens a collapsible group: only the one declared section does.
    expect(sidebar.querySelectorAll('details').length).toBe(1);
    const postsLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Posts')!;
    expect(postsLink.closest('details')).toBeNull();
    const rosterLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Roster')!;
    expect(rosterLink.closest('details')).toBeNull();
  });

  it('hides every engine door for a none-capability session, with no engine doors and no section chrome at all', async () => {
    // With no declared navLayout at all, every candidate for the flat default is an engine screen,
    // and every engine screen is stripped for a none-capability session: the sidebar renders no
    // loose links and no section at all, and the fallback foot stays empty too (Help is itself an
    // engine screen, gated the same way).
    const screen = await render(CairnAdminShell, {
      data: data(false, 'Primary nav', '/admin/posts', 'none'),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    // Scope to the items scroll area, below the brand band, which also renders a link.
    const items = sidebar.querySelector('.flex-1.space-y-1')!;
    expect(items.querySelectorAll('a').length).toBe(0);
    expect(items.querySelectorAll('details').length).toBe(0);
    expect(sidebar.querySelector('[data-testid="cairn-nav-fallback"]')).toBeNull();
  });

  it('keeps a site custom entry as a loose node for a none-capability session', async () => {
    // A site's own custom entry is not an engine screen, so it survives capability filtering and
    // still renders as a loose top-level link, even though every engine door beside it is gone.
    const layout = flatLayoutWith([{ label: 'Roster', icon: 'inbox', href: '/admin/roster' }], {
      navMenusLabel: 'Primary nav',
    });
    const screen = await render(CairnAdminShell, {
      data: dataWithLayout(layout, { capability: 'none', pathname: '/admin/roster', navMenusLabel: 'Primary nav' }),
      children: child,
    });
    const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
    expect(sidebar.querySelector('[data-testid="cairn-nav-fallback"]')).toBeNull();
    await expect.element(screen.getByRole('link', { name: 'Roster' })).toBeInTheDocument();
    const rosterLink = Array.from(sidebar.querySelectorAll('a')).find((a) => a.textContent?.trim() === 'Roster')!;
    expect(rosterLink.closest('details')).toBeNull();
  });

  it('lists a section child in the command palette', async () => {
    const layout: NavLayout = [
      { label: 'Content', children: [{ screen: 'posts' }] },
    ];
    const screen = await render(CairnAdminShell, { data: dataWithLayout(layout), children: child });
    await screen.getByRole('button', { name: /search or jump to/i }).click();
    // Posts is a section child, not a top-level loose node: before this task the palette derived
    // only from the Core section's own children, so a non-Core section's child was absent. Each
    // palette row carries role="option" (not the anchor's implicit "link"), since it is a listbox
    // option, not a standalone navigation link.
    await expect.element(screen.getByRole('dialog').getByRole('option', { name: 'Posts' })).toBeInTheDocument();
    // Help, left unreferenced, resolves to the fallback foot; the palette still surfaces it.
    await expect.element(screen.getByRole('dialog').getByRole('option', { name: 'Help' })).toBeInTheDocument();
  });

  // Task 3 (audit finding 8): office screens share one content-width cap, so a wide viewport never
  // stretches the list into a dead band. The desk manages its own manuscript width, so the cap
  // applies only off the desk route.
  it('caps the office content column at a readable, centered width', async () => {
    const screen = await render(CairnAdminShell, { data: data(true), children: child });
    const main = screen.container.querySelector('main')!;
    const capped = main.querySelector<HTMLElement>('.max-w-5xl');
    expect(capped).not.toBeNull();
    expect(capped!.className).toContain('mx-auto');
    // The page body renders inside the cap, not beside it.
    await expect.element(screen.getByText('page body')).toBeInTheDocument();
    expect(capped!.textContent).toContain('page body');
  });

  it('does not add the office content cap on a desk route, which caps its own manuscript', async () => {
    const screen = await render(CairnAdminShellDeskHarness, {
      data: data(true, null, '/admin/posts/2026-05-hello'),
    });
    const main = screen.container.querySelector('main')!;
    expect(main.querySelector('.max-w-5xl')).toBeNull();
  });

  // Task 8 (admin access/attention plan): the shell renders the site's own `deps.attention`
  // counts as a quiet pill on the matching nav link, and rolls a collapsed section's visible
  // children up into one pill on its header while it stays closed.
  describe('attention pills and collapsed-header sums', () => {
    it('renders a quiet count pill on the matching link, capped at 99+', async () => {
      const screen = await render(CairnAdminShell, {
        data: data(true, null, '/admin/posts', 'owner', {
          '/admin/posts': { count: 250, label: 'pending items' },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' });
      const postsLink = sidebar.getByRole('link', { name: 'Posts', exact: false }).element() as HTMLElement;
      const pill = postsLink.querySelector('[aria-hidden="true"].badge')!;
      expect(pill.textContent?.trim()).toBe('99+');
    });

    it('renders no pill when the href carries no attention entry', async () => {
      const screen = await render(CairnAdminShell, {
        data: data(true, null, '/admin/posts', 'owner', {
          '/admin/posts': { count: 3, label: 'pending items' },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' });
      const pagesLink = sidebar.getByRole('link', { name: 'Pages' }).element() as HTMLElement;
      expect(pagesLink.querySelector('.badge')).toBeNull();
    });

    it('never renders a pill for a zero count, even if a fixture carries one (defense in depth)', async () => {
      const screen = await render(CairnAdminShell, {
        data: data(true, null, '/admin/posts', 'owner', {
          '/admin/posts': { count: 0, label: 'pending items' },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' });
      const postsLink = sidebar.getByRole('link', { name: 'Posts' }).element() as HTMLElement;
      expect(postsLink.querySelector('.badge')).toBeNull();
    });

    it("joins the pending count into the link's accessible name", async () => {
      const screen = await render(CairnAdminShell, {
        data: data(true, null, '/admin/posts', 'owner', {
          '/admin/posts': { count: 3, label: 'pending requests' },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' });
      await expect
        .element(sidebar.getByRole('link', { name: 'Posts, 3 pending requests' }))
        .toBeInTheDocument();
    });

    it('sums only its own visible children while collapsed, ignoring an attention entry for an unrelated href', async () => {
      const layout: NavLayout = [
        { label: 'Content', collapsed: true, children: [{ screen: 'posts' }, { screen: 'pages' }] },
      ];
      const screen = await render(CairnAdminShell, {
        data: dataWithLayout(layout, {
          attention: {
            '/admin/posts': { count: 3, label: 'pending items' },
            '/admin/pages': { count: 4, label: 'pending items' },
            '/admin/settings': { count: 99, label: 'pending items' },
          },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
      const details = Array.from(sidebar.querySelectorAll('details'));
      const content = details.find((d) => d.querySelector('summary')?.textContent?.includes('Content'))!;
      expect(content.open).toBe(false);
      const headerPill = content.querySelector('summary .badge')!;
      expect(headerPill.textContent?.trim()).toBe('7');
    });

    it("joins the summed count into the collapsed header's accessible name, then removes it once the section opens, keeping the item pills", async () => {
      const layout: NavLayout = [
        { label: 'Content', collapsed: true, children: [{ screen: 'posts' }, { screen: 'pages' }] },
      ];
      const screen = await render(CairnAdminShell, {
        data: dataWithLayout(layout, {
          attention: {
            '/admin/posts': { count: 3, label: 'pending items' },
            '/admin/pages': { count: 4, label: 'pending items' },
          },
        }),
        children: child,
      });
      const sidebar = screen.getByRole('navigation', { name: 'Site content' }).element() as HTMLElement;
      const details = Array.from(sidebar.querySelectorAll('details'));
      const content = details.find((d) => d.querySelector('summary')?.textContent?.includes('Content'))!;
      const summary = content.querySelector('summary')!;
      expect(summary.getAttribute('aria-label')).toBe('Content, 7 pending items');
      summary.click();
      await expect.poll(() => content.open).toBe(true);
      // The badge and the aria-label are Svelte-derived from the reactive `collapsed` state (unlike
      // the native `open` property above, which the browser flips immediately on click), so they
      // clear on the next render pass rather than synchronously with the click.
      await expect.poll(() => content.querySelector('summary .badge')).toBe(null);
      await expect.poll(() => summary.getAttribute('aria-label')).toBe(null);
      const postsLink = Array.from(content.querySelectorAll('a')).find((a) => a.textContent?.includes('Posts'))!;
      const pagesLink = Array.from(content.querySelectorAll('a')).find((a) => a.textContent?.includes('Pages'))!;
      expect(postsLink.querySelector('.badge')?.textContent?.trim()).toBe('3');
      expect(pagesLink.querySelector('.badge')?.textContent?.trim()).toBe('4');
    });
  });

  // Task 4 (audit finding 8, palette slice): below `sm` the palette sat flush against the
  // viewport top (`self-start` with only `sm:mt-[12vh]`) and its input showed a bare UA focus
  // outline instead of the admin's one brand-violet :focus-visible ring (cairn-admin.css:348),
  // which a stray `outline-hidden` utility on the input was overriding. The compiled sheet
  // carries both the real .modal-box geometry and the utility-layer rules the fix depends on.
  describe('palette inset and focus treatment at 390 (audit finding 8, palette slice)', () => {
    let sheet: HTMLStyleElement;

    beforeAll(() => {
      document.documentElement.setAttribute('data-theme', 'cairn-admin');
      sheet = document.createElement('style');
      sheet.textContent = compiledAdminCss;
      document.head.appendChild(sheet);
    });

    afterAll(async () => {
      document.documentElement.removeAttribute('data-theme');
      sheet.remove();
      await page.viewport(1280, 720);
    });

    it('gives the palette a top inset below sm instead of sitting flush against the viewport', async () => {
      await page.viewport(390, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      await screen.getByRole('button', { name: /search or jump to/i }).click();
      const box = screen.container.ownerDocument.querySelector<HTMLElement>(
        'dialog[aria-label="Commands"] .modal-box',
      )!;
      // A modest margin off the top edge (mt-4, 1rem), not the near-zero gap the bare self-start
      // produced. Assert the computed style that PRODUCES the inset rather than the measured
      // boundingClientRect: the latter also carries the browser-runner's own layout contention, a
      // couple of px under full-suite load that flaked this assertion (it passes in isolation).
      expect(getComputedStyle(box).marginTop).toBe('16px');
    });

    it('gives the palette input the admin brand-violet focus ring, not a bare UA outline', async () => {
      await page.viewport(390, 700);
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      await screen.getByRole('button', { name: /search or jump to/i }).click();
      const input = screen.container.ownerDocument.querySelector<HTMLInputElement>(
        'dialog[aria-label="Commands"] input[aria-label="Search or jump to"]',
      )!;
      expect(input.className).not.toContain('outline-hidden');
      input.focus();
      const style = getComputedStyle(input);
      expect(style.outlineStyle).toBe('solid');
      expect(style.outlineWidth).toBe('2px');
      // The same custom property the admin's global :focus-visible ring reads, resolved to a
      // color rather than compared as a raw string (getComputedStyle normalizes oklch()).
      const primary = getComputedStyle(document.documentElement).getPropertyValue('--color-primary').trim();
      const probe = document.createElement('div');
      probe.style.color = primary;
      document.body.appendChild(probe);
      const resolvedPrimary = getComputedStyle(probe).color;
      probe.remove();
      expect(style.outlineColor).toBe(resolvedPrimary);
    });

    // S3 Q16: with the box otherwise flush (p-0), the search input's own :focus-visible ring (a
    // 2px outline at a 2px offset, cairn-admin.css's page-wide rule) had no room above it and
    // clipped against this scrolling box's own top edge. `pt-1` (4px) matches the ring's own
    // outward reach.
    it('gives the palette box top padding matching the focus ring\'s own outward reach', async () => {
      const screen = await render(CairnAdminShell, { data: data(true), children: child });
      await screen.getByRole('button', { name: /search or jump to/i }).click();
      const box = screen.container.ownerDocument.querySelector<HTMLElement>(
        'dialog[aria-label="Commands"] .modal-box',
      )!;
      expect(getComputedStyle(box).paddingTop).toBe('4px');
    });
  });
});

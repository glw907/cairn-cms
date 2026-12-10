// One adapter declares a kind under each routing value, and every reader of the routing record
// takes that one declaration: the site resolver, the catch-all's two prerender lists, the sitemap,
// the `cairn:` link resolver, the link picker's targets, the menu editor's list of pages, and the
// admin's address-or-name label. A reader that kept its own idea of which kinds have pages would
// disagree with the others here.
import { describe, it, expect } from 'vitest';
import { defineAdapter } from '../../lib/site/adapter.js';
import { composeRuntime } from '../../lib/site/compose.js';
import { createGithubApp } from '../../lib/index.js';
import { fields } from '../../lib/content/fields.js';
import { createSiteResolver, createLinkResolver } from '../../lib/delivery/site-resolver.js';
import { createPublicRoutes } from '../../lib/delivery/public-routes.js';
import { buildSitemapView } from '../../lib/delivery/views.js';
import { buildSiteManifest } from '../../lib/delivery/manifest.js';
import { readRenderTargets } from '../../lib/sveltekit/content-routes-entry-read.js';
import { invalidIdMessage } from '../../lib/sveltekit/content-routes-shared.js';
import { createNavRoutes } from '../../lib/sveltekit/nav-routes.js';
import { findConcept } from '../../lib/content/concepts.js';
import { testSiteConfig } from '../unit/_content-fixture.js';
import { testEvent } from '../helpers/test-event.js';
import type { Backend } from '../../lib/github/backend.js';

const title = { title: fields.text({ label: 'Title' }) };
const adapter = defineAdapter({
  content: {
    posts: { dir: 'src/content/posts', routing: 'dated', permalink: '/posts/:slug', fields: { ...title, date: fields.date({ label: 'Date' }) } },
    pages: { dir: 'src/content/pages', routing: 'page', permalink: '/:slug', fields: title },
    fragments: { dir: 'src/content/fragments', routing: 'embedded', fields: title },
    events: { dir: 'src/content/events', routing: 'custom', fields: title },
  },
  backend: createGithubApp({ owner: 'o', repo: 'r', branch: 'main', appId: '1', installationId: '2' }),
  email: { from: 'a@b.c' },
  rendering: { render: ({ body }) => Promise.resolve(body) },
  editor: { nav: [{ menuName: 'primary', label: 'Primary', maxDepth: 1 }] },
});

const files: Record<string, string> = {
  '/src/content/posts/2026-05-01-hello.md': '---\ntitle: Hello\ndate: 2026-05-01\n---\n\nPost.',
  '/src/content/pages/about.md': '---\ntitle: About\n---\n\nPage.',
  '/src/content/fragments/address.md': '---\ntitle: Address\n---\n\nFragment.',
  '/src/content/events/spring-regatta.md': '---\ntitle: Spring Regatta\n---\n\nEvent.',
};

/** A content store that lists each concept's files by directory and reads nothing else. */
function directoryBackend(): Backend {
  const refuse = (): never => {
    throw new Error('directoryBackend: unexpected call');
  };
  return {
    defaultBranch: 'main',
    readFile: async () => null,
    readEntries: async (dir) =>
      Object.keys(files)
        .filter((path) => path.startsWith(`/${dir}/`))
        .map((path) => {
          const name = path.slice(dir.length + 2);
          return { id: name.replace(/\.md$/, ''), name, path: path.slice(1) };
        }),
    branchHead: async () => refuse(),
    listBranches: async () => refuse(),
    commit: async () => refuse(),
    listCommits: async () => refuse(),
    createBranch: async () => refuse(),
    deleteBranch: async () => refuse(),
  };
}

describe('routing: one config, every reader', () => {
  it('drives every reader from one config with a kind under each routing value', async () => {
    const runtime = composeRuntime({ adapter, siteConfig: testSiteConfig });
    const site = createSiteResolver(adapter, files);

    // The resolver: every kind with an address resolves; only the catch-all's kinds are listed.
    expect(site.byPermalink('/posts/hello')?.id).toBe('2026-05-01-hello');
    expect(site.byPermalink('/about')?.id).toBe('about');
    expect(site.byPermalink('/fragments/address')).toBeUndefined();
    expect(site.byPermalink('/events/spring-regatta')?.id).toBe('spring-regatta');
    expect(['posts', 'pages', 'fragments', 'events'].map((id) => site.siteServed(id))).toEqual([false, false, false, true]);

    // The catch-all's two prerender lists.
    const routes = createPublicRoutes({ site, render: ({ body }) => Promise.resolve(body), origin: 'https://example.org', siteName: 'T', description: 'D.', resolveMedia: null });
    expect(routes.entries().map((e) => e.path).sort()).toEqual(['about', 'posts/hello']);
    expect(routes.markdownEntries().map((e) => e.path).sort()).toEqual(['about.md', 'posts/hello.md']);

    // The sitemap.
    expect(buildSitemapView(site, runtime.concepts, 'https://example.org').map((u) => u.loc).sort()).toEqual([
      'https://example.org/about',
      'https://example.org/events/spring-regatta',
      'https://example.org/posts/hello',
    ]);

    // The `cairn:` link resolver.
    const resolveLink = createLinkResolver(site);
    expect(resolveLink({ concept: 'events', id: 'spring-regatta' })).toBe('/events/spring-regatta');
    expect(() => resolveLink({ concept: 'fragments', id: 'address' })).toThrow(/cairn:fragments\/address/);

    // The link picker's targets, from the manifest the same config builds.
    const { manifest } = buildSiteManifest(adapter, files);
    const backend = directoryBackend();
    const { linkTargets } = await readRenderTargets(runtime, backend, manifest, 'posts');
    expect(linkTargets.map((t) => t.permalink).sort()).toEqual(['/about', '/events/spring-regatta', '/posts/hello']);

    // The menu editor's list of pages: every undated kind with an address, at its permalink.
    const nav = createNavRoutes({ runtime });
    const event = testEvent({
      url: 'https://example.org/admin/nav',
      locals: { cairnEditor: { email: 'o@t', displayName: 'O', role: 'owner', capability: 'owner' }, cairnBackend: backend },
    });
    const { pages } = await nav.navLoad(event, 'primary');
    expect(pages.map((p) => p.url).sort()).toEqual(['/about', '/events/spring-regatta']);

    // The admin's label: an entry with an address is named by it, an embedded one by its name.
    const label = (id: string) => invalidIdMessage(findConcept(runtime.concepts, id)!);
    expect(['posts', 'pages', 'fragments', 'events'].map(label)).toEqual([
      'Enter a valid address: lowercase letters, numbers, and hyphens.',
      'Enter a valid address: lowercase letters, numbers, and hyphens.',
      'Enter a valid name: lowercase letters, numbers, and hyphens.',
      'Enter a valid address: lowercase letters, numbers, and hyphens.',
    ]);
  });
});

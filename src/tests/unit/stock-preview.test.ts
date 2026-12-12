import { beforeEach, describe, expect, it, vi } from 'vitest';

// The loader's order is under test: the token check runs first, and the published news list is read
// only after it passes. The engine's preview check, the site, and the home builder are stood in for.
const preview = vi.hoisted(() => ({ loadPreview: vi.fn() }));
const siteStub = vi.hoisted(() => {
  const all = vi.fn(() => [{ id: 'published-post' }]);
  return { all, concept: vi.fn(() => ({ all })) };
});
vi.mock('../../lib/sveltekit/preview.js', () => preview);
vi.mock('../../lib/stock/site.js', () => ({ runtime: {}, site: siteStub }));
vi.mock('../../lib/stock/public-routes.js', () => ({ publicRoutesConfig: {} }));
vi.mock('../../lib/stock/entry-data.js', () => ({
  withReferences: (data: object) => ({ ...data, references: {} }),
}));
vi.mock('../../lib/stock/home.js', () => ({
  buildHomeData: (html: string, posts: unknown[]) => ({ html, posts }),
}));

const event = {} as Parameters<(typeof import('../../lib/stock/preview.js'))['previewPageLoad']>[0];

describe('stock preview loader', () => {
  beforeEach(() => {
    preview.loadPreview.mockReset();
    siteStub.concept.mockClear();
    siteStub.all.mockClear();
  });

  it('refuses a bad token before it reads any published content', async () => {
    const refusal = new Error('not found');
    preview.loadPreview.mockRejectedValue(refusal);
    const { previewPageLoad } = await import('../../lib/stock/preview.js');
    await expect(previewPageLoad(event)).rejects.toBe(refusal);
    expect(siteStub.concept).not.toHaveBeenCalled();
    expect(siteStub.all).not.toHaveBeenCalled();
  });

  it('adds the published news list to a home page draft once the token passes', async () => {
    preview.loadPreview.mockResolvedValue({
      concept: 'pages',
      entry: { id: 'home' },
      html: '<p>Draft.</p>',
    });
    const { previewPageLoad } = await import('../../lib/stock/preview.js');
    const data = await previewPageLoad(event);
    expect(siteStub.concept).toHaveBeenCalledWith('posts');
    expect(data.home).toEqual({ html: '<p>Draft.</p>', posts: [{ id: 'published-post' }] });
  });

  it('leaves any other draft without a news list', async () => {
    preview.loadPreview.mockResolvedValue({
      concept: 'posts',
      entry: { id: 'a-post' },
      html: '<p>Draft.</p>',
    });
    const { previewPageLoad } = await import('../../lib/stock/preview.js');
    const data = await previewPageLoad(event);
    expect(data.home).toBeUndefined();
    expect(siteStub.concept).not.toHaveBeenCalled();
  });
});

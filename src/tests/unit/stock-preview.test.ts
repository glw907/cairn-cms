import { beforeEach, describe, expect, it, vi } from 'vitest';
import { previewPageLoad } from '../../lib/stock/preview.js';

// The loader's order is under test: the token check runs first, and the published news list is read
// only after it passes. The engine's preview check, the site, and the home builder are stood in for.
const preview = vi.hoisted(() => ({ loadPreview: vi.fn() }));
const concept = vi.hoisted(() =>
  vi.fn(() => ({ all: () => [{ id: 'published-post' }] })),
);
vi.mock('../../lib/sveltekit/preview.js', () => preview);
vi.mock('../../lib/stock/site.js', () => ({ runtime: {}, site: { concept } }));
vi.mock('../../lib/stock/public-routes.js', () => ({ publicRoutesConfig: {} }));
vi.mock('../../lib/stock/entry-data.js', () => ({
  withReferences: (data: object) => ({ ...data, references: {} }),
}));
vi.mock('../../lib/stock/home.js', () => ({
  buildHomeData: (html: string, posts: unknown[]) => ({ html, posts }),
}));

const event = {} as Parameters<typeof previewPageLoad>[0];

describe('stock preview loader', () => {
  beforeEach(() => {
    preview.loadPreview.mockReset();
    concept.mockClear();
  });

  it('refuses a bad token before it reads any published content', async () => {
    const refusal = new Error('not found');
    preview.loadPreview.mockRejectedValue(refusal);
    await expect(previewPageLoad(event)).rejects.toBe(refusal);
    expect(concept).not.toHaveBeenCalled();
  });

  it('adds the published news list to a home page draft once the token passes', async () => {
    preview.loadPreview.mockResolvedValue({
      concept: 'pages',
      entry: { id: 'home' },
      html: '<p>Draft.</p>',
    });
    const data = await previewPageLoad(event);
    expect(concept).toHaveBeenCalledWith('posts');
    expect(data.home).toEqual({
      html: '<p>Draft.</p>',
      posts: [{ id: 'published-post' }],
    });
  });

  it('leaves any other draft without a news list', async () => {
    preview.loadPreview.mockResolvedValue({
      concept: 'posts',
      entry: { id: 'a-post' },
      html: '<p>Draft.</p>',
    });
    const data = await previewPageLoad(event);
    expect(data.home).toBeUndefined();
    expect(concept).not.toHaveBeenCalled();
  });
});

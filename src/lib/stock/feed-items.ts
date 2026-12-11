// cairn-cms: the pure half of the stock feed. It maps a site's posts into the delivery feed's
// `FeedItem` shape from the pieces it is handed, so a unit test drives it with no site. `feed.ts`
// binds it to the site that `stock/site.ts` reads.
import type { MediaResolve } from '../media/resolver.js';
import type { FeedItem } from '../delivery/feeds.js';
import {
  createFragmentResolver,
  createLinkResolver,
  type SiteResolver,
} from '../delivery/site-resolver.js';
import type { SiteRender } from '../site/types.js';
import { CairnError } from '../diagnostics/error.js';

/**
 * What the feed reads: the site, its origin, the render call, and the media resolver.
 * @beta
 */
export interface FeedSource {
  /** The site's content resolver, whose `posts` the feed lists. */
  site: SiteResolver;
  /** The site's public origin, which every link and image URL in a feed body is made absolute against. */
  origin: string;
  /** The adapter's render function, which turns each post's markdown body into html. */
  render: SiteRender;
  /** The site's media resolver, whose URLs the feed makes absolute. */
  resolveMedia: MediaResolve;
}

/**
 * Map a site's posts into feed items. A feed body leaves the site, so each link and each image
 * URL is absolute, and `::include` fragments render from the site's fragments.
 * @throws When the site declares no `posts` concept.
 * @beta
 */
export async function feedItemsFrom({
  site,
  origin,
  render,
  resolveMedia,
}: FeedSource): Promise<FeedItem[]> {
  const posts = site.concept('posts');
  if (!posts) {
    throw new CairnError('config.declaration-invalid', {
      message:
        "cairn: the feed lists the site's 'posts' concept, and the site has none. Declare a 'posts' concept in the adapter, or remove the feed.xml and feed.json routes.",
    });
  }
  const toPermalink = createLinkResolver(site);
  const resolve = (ref: Parameters<typeof toPermalink>[0]) => origin + toPermalink(ref);
  const resolveFragment = createFragmentResolver(site);
  const resolveAbsoluteMedia: MediaResolve = (ref) => {
    const url = resolveMedia(ref);
    return url === undefined ? undefined : new URL(url, origin).href;
  };
  return Promise.all(
    posts.all().map(async (p) => ({
      title: p.title,
      url: origin + p.permalink,
      date: p.date,
      summary: p.excerpt,
      contentHtml: await render({
        body: posts.byId(p.id)!.body,
        resolveLink: resolve,
        resolveMedia: resolveAbsoluteMedia,
        resolveFragment,
      }),
      tags: p.tags,
    })),
  );
}

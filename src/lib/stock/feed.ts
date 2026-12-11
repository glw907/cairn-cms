// cairn-cms: the site's RSS and JSON feeds. `feed.xml/+server.ts` re-exports `rssFeed` as `GET`, and
// `feed.json/+server.ts` re-exports `jsonFeed` as `GET`. Both read one list of items, so the two
// formats carry the same permalinks, excerpts, and rendered bodies.
import type { FeedItem } from '../delivery/feeds.js';
import { buildJsonFeedResponse, buildRssResponse } from '../delivery/responses.js';
import { feedItemsFrom } from './feed-items.js';
import { publicRoutesConfig } from './public-routes.js';
import { render, site, siteMeta } from './site.js';

/**
 * Build the site's feed items from its published posts, newest first.
 * @throws When the site declares no `posts` concept.
 * @beta
 */
export function buildFeedItems(): Promise<FeedItem[]> {
  return feedItemsFrom({
    site,
    origin: siteMeta.origin,
    render,
    resolveMedia: publicRoutesConfig.resolveMedia ?? (() => undefined),
  });
}

// The channel both feeds describe, at the feed's own address.
function channel(path: string) {
  return {
    title: siteMeta.title,
    description: siteMeta.description,
    siteUrl: siteMeta.origin,
    feedUrl: siteMeta.origin + path,
  };
}

/**
 * Answer `/feed.xml` with the site's RSS feed.
 * @beta
 */
export async function rssFeed(): Promise<Response> {
  return buildRssResponse(channel('/feed.xml'), await buildFeedItems());
}

/**
 * Answer `/feed.json` with the site's JSON Feed.
 * @beta
 */
export async function jsonFeed(): Promise<Response> {
  return buildJsonFeedResponse(channel('/feed.json'), await buildFeedItems());
}

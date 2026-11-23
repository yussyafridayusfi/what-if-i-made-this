import type { ConnectorInfo, UnsupportedSourceInfo } from '@insightly/shared';
import { appStoreConnector } from './appstore.js';
import { hackerNewsConnector } from './hackernews.js';
import { mastodonConnector } from './mastodon.js';
import { redditConnector } from './reddit.js';
import { stackExchangeConnector } from './stackexchange.js';
import { tmdbConnector } from './tmdb.js';
import type { SourceConnector, UnsupportedSource } from './types.js';
import { youtubeConnector } from './youtube.js';

/** Registered real-data connectors. Add new connectors here. */
export const CONNECTORS: SourceConnector[] = [
  tmdbConnector,
  youtubeConnector,
  redditConnector,
  appStoreConnector,
  hackerNewsConnector,
  mastodonConnector,
  stackExchangeConnector,
];

/**
 * Popular platforms we deliberately do not collect from. They are listed in a result's source
 * breakdown (status "unsupported") when relevant, so users know why they are missing.
 */
export const UNSUPPORTED_SOURCES: UnsupportedSource[] = [
  {
    id: 'tokopedia',
    name: 'Tokopedia',
    homepage: 'https://www.tokopedia.com',
    categories: ['product'],
    reason: 'No public review API; automated collection of product reviews is not permitted by its terms.',
  },
  {
    id: 'shopee',
    name: 'Shopee',
    homepage: 'https://shopee.co.id',
    categories: ['product'],
    reason: 'No public review API; its pages are protected against automated access.',
  },
  {
    id: 'amazon',
    name: 'Amazon',
    homepage: 'https://www.amazon.com',
    categories: ['product'],
    reason: 'Customer reviews are not available through Amazon’s public APIs, and scraping is prohibited by its Conditions of Use.',
  },
  {
    id: 'google-maps',
    name: 'Google Maps',
    homepage: 'https://maps.google.com',
    categories: ['place'],
    reason: 'Reviews require the Google Places API with a billing-enabled key; not implemented in this version.',
  },
  {
    id: 'tripadvisor',
    name: 'Tripadvisor',
    homepage: 'https://www.tripadvisor.com',
    categories: ['place'],
    reason: 'The Content API requires partner approval; not implemented in this version.',
  },
  {
    id: 'imdb',
    name: 'IMDb',
    homepage: 'https://www.imdb.com',
    categories: ['movie_tv'],
    reason: 'No public reviews API; IMDb data is only available under commercial license.',
  },
  {
    id: 'rotten-tomatoes',
    name: 'Rotten Tomatoes',
    homepage: 'https://www.rottentomatoes.com',
    categories: ['movie_tv'],
    reason: 'No public API for reviews or audience scores.',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    homepage: 'https://open.spotify.com',
    categories: ['music', 'podcast'],
    reason: 'The Spotify Web API does not provide user reviews or comments.',
  },
];

export function connectorInfo(c: SourceConnector): ConnectorInfo {
  return {
    id: c.id,
    name: c.name,
    homepage: c.homepage,
    accessMethod: c.accessMethod,
    contentTypes: c.contentTypes,
    configured: c.isConfigured(),
    requiredEnv: c.requiredEnv,
    description: c.description,
  };
}

export function unsupportedInfo(u: UnsupportedSource): UnsupportedSourceInfo {
  return { id: u.id, name: u.name, homepage: u.homepage, reason: u.reason };
}

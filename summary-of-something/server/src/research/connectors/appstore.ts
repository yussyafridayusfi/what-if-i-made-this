// Apple App Store customer reviews via Apple's public iTunes Search API and the
// customer-reviews RSS feed (no key). The feed is known to occasionally return no entries;
// we retry once and report "empty" honestly when that happens.

import { requestJson } from './http.js';
import { normalizeForMatch } from './text.js';
import type { ConnectorContext, ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface SearchResponse {
  results: { trackId: number; trackName: string; trackViewUrl: string; sellerName?: string }[];
}

interface Label {
  label: string;
}

interface FeedEntry {
  id?: Label;
  author?: { name?: Label };
  updated?: Label;
  'im:rating'?: Label;
  title?: Label;
  content?: Label;
}

interface FeedResponse {
  feed?: { entry?: FeedEntry | FeedEntry[] };
}

const APP_STRIP = /\b(app|apps|aplikasi|mobile|ios|iphone app)\b/gi;

function namesMatch(subject: string, trackName: string, strict: boolean): boolean {
  const s = normalizeForMatch(subject.replace(APP_STRIP, ''));
  const t = normalizeForMatch(trackName);
  if (!s) return false;
  // Without an explicit "app" in the question, only accept a near-exact name match.
  if (strict) return t === s || (s.length >= 4 && (t.startsWith(`${s} `) && t.split(' ').length <= s.split(' ').length + 2));
  return (
    t === s ||
    t.startsWith(`${s} `) ||
    t.startsWith(`${s}:`) ||
    t.includes(` ${s} `) ||
    (s.length >= 4 && t.startsWith(s)) ||
    (t.length >= 4 && s.startsWith(`${t} `))
  );
}

async function fetchFeed(country: string, appId: number, ctx: ConnectorContext): Promise<FeedEntry[]> {
  const variants = [
    `https://itunes.apple.com/${country}/rss/customerreviews/id=${appId}/sortBy=mostRecent/json`,
    `https://itunes.apple.com/${country}/rss/customerreviews/page=1/id=${appId}/sortBy=mostRecent/json`,
  ];
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const url of variants) {
      const data = await requestJson<FeedResponse>(url, { fetch: ctx.fetch, signal: ctx.signal });
      const raw = data.feed?.entry;
      const entries = (Array.isArray(raw) ? raw : raw ? [raw] : []).filter((e) => e['im:rating'] && e.content);
      if (entries.length > 0) return entries;
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, 800));
  }
  return [];
}

export const appStoreConnector: SourceConnector = {
  id: 'appstore',
  name: 'Apple App Store',
  homepage: 'https://apps.apple.com',
  kind: 'app store reviews',
  accessMethod: 'public_feed',
  contentTypes: ['review'],
  hasRatings: true,
  description: 'Recent customer reviews of a matching iOS app (US and Indonesia storefronts) via Apple’s public feeds.',
  requiredEnv: [],
  isConfigured: () => true,

  relevance(req: ResearchRequest): number {
    if (req.mentionsApp) return 0.9;
    // Many products and services are also apps; try a strict name match.
    if (req.category === 'product' || req.category === 'general') return 0.3;
    return 0;
  },

  async collect(req, subject, ctx): Promise<ConnectorResult> {
    const primary = req.questionLanguage === 'id' ? 'id' : 'us';
    const countries = primary === 'id' ? ['id', 'us'] : ['us', 'id'];
    const term = subject.replace(APP_STRIP, '').trim() || subject;

    const searchUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=${primary}&limit=5`;
    const search = await requestJson<SearchResponse>(searchUrl, { fetch: ctx.fetch, signal: ctx.signal });
    const app = search.results.find((r) => namesMatch(subject, r.trackName, !req.mentionsApp));
    if (!app) {
      return { records: [], queryUrl: searchUrl, note: `No App Store app closely matching “${term}” was found.` };
    }

    const records: ConnectorRecord[] = [];
    const seen = new Set<string>();
    for (const country of countries) {
      if (records.length >= ctx.limit) break;
      const entries = await fetchFeed(country, app.trackId, ctx);
      for (const e of entries) {
        const id = e.id?.label ?? null;
        if (id && seen.has(id)) continue;
        if (id) seen.add(id);
        const rating = Number(e['im:rating']?.label);
        records.push({
          externalId: id ? `appstore:${id}` : null,
          title: e.title?.label ?? null,
          content: (e.content?.label ?? '').trim(),
          contentType: 'review',
          author: e.author?.name?.label ?? null,
          rating: Number.isFinite(rating) ? rating : null,
          ratingScale: Number.isFinite(rating) ? 5 : null,
          publishedAt: e.updated?.label ? new Date(e.updated.label).toISOString() : null,
          // The feed has no per-review links; link to the app's reviews page in that storefront.
          url: app.trackViewUrl.replace(/apps\.apple\.com\/[a-z]{2}\//, `apps.apple.com/${country}/`).split('?')[0] + '?see-all=reviews',
        });
        if (records.length >= ctx.limit) break;
      }
    }

    return {
      records: records.filter((r) => r.content.length > 0),
      queryUrl: app.trackViewUrl.split('?')[0],
      note:
        records.length === 0
          ? `Found “${app.trackName}”, but Apple’s review feed returned no reviews (the feed is sometimes empty).`
          : undefined,
    };
  },
};

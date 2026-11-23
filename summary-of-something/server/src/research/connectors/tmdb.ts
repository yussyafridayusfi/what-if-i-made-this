// Movie and TV reviews from The Movie Database (TMDB) API. Requires TMDB_API_KEY
// (either a v3 API key or a v4 read access token).
// This product uses the TMDB API but is not endorsed or certified by TMDB.

import { config } from '../../config.js';
import { requestJson } from './http.js';
import type { ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface SearchResponse {
  results: { id: number; media_type: string; title?: string; name?: string }[];
}

interface ReviewsResponse {
  page: number;
  total_pages: number;
  results: {
    id: string;
    author: string;
    author_details?: { rating: number | null };
    content: string;
    created_at: string;
    url: string;
  }[];
}

function auth(url: string): { url: string; headers: Record<string, string> } {
  const key = config.tmdbApiKey;
  // v4 tokens are JWTs; v3 keys are 32 hex chars.
  if (key.startsWith('eyJ')) return { url, headers: { Authorization: `Bearer ${key}` } };
  return { url: `${url}${url.includes('?') ? '&' : '?'}api_key=${encodeURIComponent(key)}`, headers: {} };
}

export const tmdbConnector: SourceConnector = {
  id: 'tmdb',
  name: 'TMDB',
  homepage: 'https://www.themoviedb.org',
  kind: 'movie & TV reviews',
  accessMethod: 'official_api',
  contentTypes: ['review'],
  hasRatings: true,
  description: 'User reviews (with optional /10 ratings) for the best-matching movie or TV show, via the TMDB API.',
  requiredEnv: ['TMDB_API_KEY'],
  isConfigured: () => config.tmdbApiKey.length > 0,

  relevance(req: ResearchRequest): number {
    return req.category === 'movie_tv' ? 0.95 : 0;
  },

  async collect(req, subject, ctx): Promise<ConnectorResult> {
    const lang = req.questionLanguage === 'id' ? 'id-ID' : 'en-US';
    const search = auth(
      `https://api.themoviedb.org/3/search/multi?query=${encodeURIComponent(subject)}&include_adult=false&language=${lang}&page=1`,
    );
    const found = await requestJson<SearchResponse>(search.url, { fetch: ctx.fetch, signal: ctx.signal, headers: search.headers });
    const match = found.results.find((r) => r.media_type === 'movie' || r.media_type === 'tv');
    if (!match) return { records: [], queryUrl: null, note: `No movie or TV show matching “${subject}” on TMDB.` };

    const pageUrl = `https://www.themoviedb.org/${match.media_type}/${match.id}/reviews`;
    const records: ConnectorRecord[] = [];
    // Reviews are mostly English; TMDB filters by language, so request without one.
    for (let page = 1; page <= 3 && records.length < ctx.limit; page++) {
      const r = auth(`https://api.themoviedb.org/3/${match.media_type}/${match.id}/reviews?page=${page}`);
      const data = await requestJson<ReviewsResponse>(r.url, { fetch: ctx.fetch, signal: ctx.signal, headers: r.headers });
      for (const rev of data.results) {
        const rating = rev.author_details?.rating ?? null;
        records.push({
          externalId: `tmdb:${rev.id}`,
          title: match.title ?? match.name ?? null,
          content: rev.content.trim(),
          contentType: 'review',
          author: rev.author || null,
          rating,
          ratingScale: rating === null ? null : 10,
          publishedAt: rev.created_at,
          url: rev.url,
        });
        if (records.length >= ctx.limit) break;
      }
      if (page >= data.total_pages) break;
    }

    return {
      records,
      queryUrl: pageUrl,
      note: records.length === 0 ? `“${match.title ?? match.name}” has no user reviews on TMDB yet.` : undefined,
    };
  },
};

// Hacker News comments via the official Algolia search API (public, no key).
// https://hn.algolia.com/api

import { requestJson } from './http.js';
import { htmlToText, mentionsSubject } from './text.js';
import type { ConnectorContext, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface AlgoliaHit {
  objectID: string;
  author: string | null;
  comment_text: string | null;
  story_title: string | null;
  created_at: string | null;
}

interface AlgoliaResponse {
  hits: AlgoliaHit[];
}

const TECH_HINT =
  /\b(app|software|framework|language|library|api|ai|llm|gpt|laptop|phone|iphone|android|pixel|mac|windows|linux|cloud|startup|database|editor|browser|chip|gpu|cpu|programming|developer)\b/i;

export const hackerNewsConnector: SourceConnector = {
  id: 'hackernews',
  name: 'Hacker News',
  homepage: 'https://news.ycombinator.com',
  kind: 'tech discussion forum',
  accessMethod: 'official_api',
  contentTypes: ['comment'],
  hasRatings: false,
  description: 'Comments from Hacker News discussions (English, tech-focused) via the public Algolia search API.',
  requiredEnv: [],
  isConfigured: () => true,

  relevance(req: ResearchRequest): number {
    const tech = TECH_HINT.test(req.question);
    switch (req.category) {
      case 'product':
        return tech ? 0.7 : 0.4;
      case 'general':
        return tech ? 0.8 : 0.4;
      case 'youtube':
      case 'podcast':
      case 'movie_tv':
      case 'music':
        return 0.2;
      case 'place':
        return 0;
      default:
        return 0.3;
    }
  },

  async collect(_req, subject, ctx: ConnectorContext): Promise<ConnectorResult> {
    const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(subject)}&tags=comment&hitsPerPage=${Math.min(
      ctx.limit * 2,
      200,
    )}`;
    const data = await requestJson<AlgoliaResponse>(url, { fetch: ctx.fetch, signal: ctx.signal });

    const records = data.hits
      .filter((h) => h.comment_text)
      .map((h) => ({ hit: h, text: htmlToText(h.comment_text!) }))
      // Algolia matches loosely; keep comments that actually mention the subject.
      .filter(({ text }) => text.length >= 20 && mentionsSubject(text, subject))
      .slice(0, ctx.limit)
      .map(({ hit, text }) => ({
        externalId: `hn:${hit.objectID}`,
        title: hit.story_title,
        content: text,
        contentType: 'comment' as const,
        author: hit.author,
        rating: null,
        ratingScale: null,
        publishedAt: hit.created_at,
        url: `https://news.ycombinator.com/item?id=${hit.objectID}`,
      }));

    return {
      records,
      queryUrl: `https://hn.algolia.com/?query=${encodeURIComponent(subject)}&type=comment`,
      note: records.length === 0 ? 'No Hacker News comments mention this subject.' : undefined,
    };
  },
};

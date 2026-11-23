// Questions and answers from Stack Exchange sites via the official Stack Exchange API.
// Works without a key (about 300 requests/day per IP); STACKEXCHANGE_KEY raises the quota.
// Content is CC BY-SA: every record keeps its link back to the original post.

import { config } from '../../config.js';
import { requestJson } from './http.js';
import { htmlToText, mentionsSubject } from './text.js';
import type { ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface Excerpt {
  item_type: 'question' | 'answer';
  question_id: number;
  answer_id?: number;
  title: string;
  body?: string;
  excerpt: string;
  score: number;
  creation_date: number;
}

interface ExcerptResponse {
  items: Excerpt[];
  backoff?: number;
  quota_remaining?: number;
}

const TECH_HINT =
  /\b(software|framework|language|library|api|programming|developer|developers|code|coding|database|editor|ide|linux|windows|macos|android|ios|laptop|cloud|devops|compiler|rust|python|java|javascript|typescript|golang|kotlin|react|vue|docker|kubernetes)\b/i;

/** Pick the Stack Exchange site that fits the question best. */
function siteFor(req: ResearchRequest): { site: string; host: string } {
  if (/\b(android)\b/i.test(req.question)) return { site: 'android', host: 'android.stackexchange.com' };
  if (/\b(iphone|ipad|mac|macbook|macos|ios|apple)\b/i.test(req.question)) return { site: 'apple', host: 'apple.stackexchange.com' };
  if (req.category === 'product') return { site: 'superuser', host: 'superuser.com' };
  return { site: 'stackoverflow', host: 'stackoverflow.com' };
}

export const stackExchangeConnector: SourceConnector = {
  id: 'stackexchange',
  name: 'Stack Exchange',
  homepage: 'https://stackexchange.com',
  kind: 'Q&A answers',
  accessMethod: 'official_api',
  contentTypes: ['discussion', 'comment'],
  hasRatings: false,
  description:
    'Relevant questions and answers from Stack Overflow, Super User, Ask Different or Android Enthusiasts via the Stack Exchange API. No key needed for light use.',
  requiredEnv: [],
  isConfigured: () => true,

  relevance(req: ResearchRequest): number {
    const tech = TECH_HINT.test(req.question);
    if (req.category === 'general') return tech ? 0.6 : 0;
    if (req.category === 'product') return tech ? 0.45 : 0;
    return 0;
  },

  async collect(req, subject, ctx): Promise<ConnectorResult> {
    const { site, host } = siteFor(req);
    const key = config.stackExchangeKey ? `&key=${encodeURIComponent(config.stackExchangeKey)}` : '';
    const url =
      `https://api.stackexchange.com/2.3/search/excerpts?q=${encodeURIComponent(subject)}&site=${site}` +
      `&sort=relevance&order=desc&pagesize=${Math.min(100, ctx.limit * 2)}${key}`;
    const data = await requestJson<ExcerptResponse>(url, { fetch: ctx.fetch, signal: ctx.signal });

    const records: ConnectorRecord[] = [];
    for (const item of data.items) {
      const text = htmlToText(item.body ?? item.excerpt).trim();
      if (text.length < 30 || !mentionsSubject(`${item.title} ${text}`, subject)) continue;
      const isAnswer = item.item_type === 'answer' && item.answer_id;
      records.push({
        externalId: isAnswer ? `se:${site}:a${item.answer_id}` : `se:${site}:q${item.question_id}`,
        title: htmlToText(item.title),
        content: text.length > 2000 ? `${text.slice(0, 2000)}…` : text,
        contentType: isAnswer ? 'comment' : 'discussion',
        author: null,
        rating: null,
        ratingScale: null,
        publishedAt: new Date(item.creation_date * 1000).toISOString(),
        url: isAnswer ? `https://${host}/a/${item.answer_id}` : `https://${host}/q/${item.question_id}`,
        language: 'en',
      });
      if (records.length >= ctx.limit) break;
    }

    return {
      records,
      queryUrl: `https://${host}/search?q=${encodeURIComponent(subject)}`,
      note: records.length === 0 ? `No ${host} posts mention this subject.` : undefined,
    };
  },
};

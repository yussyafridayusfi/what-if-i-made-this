// Public Mastodon posts via hashtag timelines (no key). Full-text search on Mastodon requires
// login, so we read public hashtag timelines (e.g. #gojek, #pixel9) on configured instances.
// Posts from bots and news/feed accounts are skipped, and each account contributes at most
// a few posts, so one publisher can't dominate.

import { config } from '../../config.js';
import { HttpError, requestJson } from './http.js';
import { htmlToText, normalizeForMatch } from './text.js';
import type { ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface Status {
  id: string;
  created_at: string;
  language: string | null;
  url: string | null;
  uri: string;
  content: string;
  spoiler_text: string;
  sensitive: boolean;
  reblog: unknown | null;
  account: { acct: string; display_name: string; bot?: boolean; username: string };
}

const NEWS_ACCOUNT = /(news|today|daily|feed|rss|bot|headlines|times|post|press|media|wire|digest|alert)/i;
const MAX_PER_ACCOUNT = 2;
const PAGES = 3;

/** Hashtag candidates for a subject: "Pixel 9" → ["pixel9", "pixel"], "Gojek" → ["gojek"]. */
export function hashtagsFor(subject: string): string[] {
  const words = normalizeForMatch(subject)
    .split(' ')
    .filter((w) => w && !['the', 'a', 'an', 'app', 'aplikasi', 'latest', 'new', 'baru'].includes(w));
  const tags = new Set<string>();
  if (words.length) tags.add(words.join(''));
  // Only the full-name tag: single words like #queen or #pixel are too ambiguous to trust.
  return [...tags].filter((t) => /^[\p{L}\p{N}_]{2,50}$/u.test(t)).slice(0, 1);
}

function instances(): string[] {
  return config.mastodonInstances.length ? config.mastodonInstances : ['mastodon.social'];
}

export const mastodonConnector: SourceConnector = {
  id: 'mastodon',
  name: 'Mastodon',
  homepage: 'https://joinmastodon.org',
  kind: 'social posts',
  accessMethod: 'official_api',
  contentTypes: ['comment'],
  hasRatings: false,
  description: 'Public posts from hashtag timelines (e.g. #gojek) on open Mastodon servers, via the Mastodon API. No key needed.',
  requiredEnv: [],
  isConfigured: () => true,

  relevance(req: ResearchRequest): number {
    switch (req.category) {
      case 'movie_tv':
      case 'music':
        return 0.55;
      case 'product':
      case 'general':
        return 0.5;
      case 'podcast':
        return 0.4;
      case 'youtube':
      case 'place':
        return 0.3;
      default:
        return 0.3;
    }
  },

  async collect(_req, subject, ctx): Promise<ConnectorResult> {
    const tags = hashtagsFor(subject);
    if (tags.length === 0) return { records: [], queryUrl: null, note: 'Could not turn the subject into a hashtag.' };

    const records: ConnectorRecord[] = [];
    const perAccount = new Map<string, number>();
    let skippedNews = 0;
    let skippedLanguage = 0;
    let queryUrl: string | null = null;

    for (const host of instances()) {
      for (const tag of tags) {
        let maxId: string | null = null;
        queryUrl ??= `https://${host}/tags/${encodeURIComponent(tag)}`;
        for (let page = 0; page < PAGES && records.length < ctx.limit; page++) {
          const url: string = `https://${host}/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=40${maxId ? `&max_id=${maxId}` : ''}`;
          let statuses: Status[];
          try {
            statuses = await requestJson<Status[]>(url, { fetch: ctx.fetch, signal: ctx.signal });
          } catch (err) {
            // An unknown hashtag returns 404 on some servers: just try the next tag.
            if (err instanceof HttpError && err.status === 404) break;
            throw err;
          }
          if (statuses.length === 0) break;
          maxId = statuses[statuses.length - 1].id;

          for (const s of statuses) {
            if (s.reblog || s.sensitive) continue;
            // Mastodon tags each post's language; skip ones we can't analyze (e.g. Italian, Japanese).
            if (s.language && !['en', 'id'].includes(s.language.slice(0, 2))) {
              skippedLanguage++;
              continue;
            }
            const acct = s.account.acct;
            if (s.account.bot || NEWS_ACCOUNT.test(acct) || NEWS_ACCOUNT.test(s.account.display_name)) {
              skippedNews++;
              continue;
            }
            if ((perAccount.get(acct) ?? 0) >= MAX_PER_ACCOUNT) continue;
            const text = htmlToText(s.content);
            // Ignore posts that are only links and hashtags.
            const meaningful = text.replace(/https?:\/\/\S+/g, '').replace(/#[\p{L}\p{N}_]+/gu, '').trim();
            // Ignore promotional posts that open with a link.
            if (meaningful.length < 25 || /^https?:\/\//.test(text)) continue;
            perAccount.set(acct, (perAccount.get(acct) ?? 0) + 1);
            const code = s.language?.slice(0, 2);
            const lang = code === 'id' || code === 'en' ? code : undefined;
            records.push({
              externalId: `mastodon:${s.uri}`,
              title: null,
              content: text,
              contentType: 'comment',
              author: `@${acct}`,
              rating: null,
              ratingScale: null,
              publishedAt: s.created_at,
              url: s.url ?? s.uri,
              language: lang,
            });
            if (records.length >= ctx.limit) break;
          }
        }
        if (records.length >= ctx.limit) break;
      }
    }

    return {
      records,
      queryUrl,
      note:
        [
          records.length === 0 ? `No usable public posts under #${tags.join(' / #')}.` : '',
          skippedNews ? `${skippedNews} posts from news or bot accounts were skipped.` : '',
          skippedLanguage ? `${skippedLanguage} posts in other languages were skipped.` : '',
        ]
          .filter(Boolean)
          .join(' ') || undefined,
    };
  },
};

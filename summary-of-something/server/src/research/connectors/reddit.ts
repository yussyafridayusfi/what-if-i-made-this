// Reddit posts and comments via the official Reddit Data API, using application-only OAuth
// (client_credentials). Requires REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET and a descriptive
// REDDIT_USER_AGENT such as "windows:insightly:0.2 (by /u/yourname)".

import { config } from '../../config.js';
import { requestJson } from './http.js';
import { mentionsSubject } from './text.js';
import type { ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface TokenResponse {
  access_token: string;
  expires_in: number;
}

interface Listing<T> {
  data: { children: { kind: string; data: T }[] };
}

interface Post {
  id: string;
  title: string;
  selftext: string;
  author: string;
  permalink: string;
  created_utc: number;
  num_comments: number;
  subreddit: string;
}

interface Comment {
  id: string;
  body?: string;
  author?: string;
  permalink?: string;
  created_utc?: number;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getToken(fetchImpl: typeof fetch, signal: AbortSignal): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  const basic = Buffer.from(`${config.redditClientId}:${config.redditClientSecret}`).toString('base64');
  const data = await requestJson<TokenResponse>('https://www.reddit.com/api/v1/access_token', {
    fetch: fetchImpl,
    signal,
    method: 'POST',
    body: 'grant_type=client_credentials',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': config.redditUserAgent,
    },
  });
  cachedToken = { token: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

const REMOVED = /^\[(deleted|removed)\]$/i;
const POSTS_TO_READ = 4;

export const redditConnector: SourceConnector = {
  id: 'reddit',
  name: 'Reddit',
  homepage: 'https://www.reddit.com',
  kind: 'discussion forum',
  accessMethod: 'official_api',
  contentTypes: ['discussion', 'comment'],
  hasRatings: false,
  description: 'Relevant posts and their top comments from the past year, via the Reddit Data API (OAuth).',
  requiredEnv: ['REDDIT_CLIENT_ID', 'REDDIT_CLIENT_SECRET', 'REDDIT_USER_AGENT'],
  isConfigured: () => Boolean(config.redditClientId && config.redditClientSecret && config.redditUserAgent),

  relevance(req: ResearchRequest): number {
    switch (req.category) {
      case 'movie_tv':
      case 'music':
      case 'product':
      case 'general':
        return 0.75;
      case 'place':
      case 'podcast':
        return 0.6;
      default:
        return 0.5;
    }
  },

  async collect(_req, subject, ctx): Promise<ConnectorResult> {
    const token = await getToken(ctx.fetch, ctx.signal);
    const headers = { Authorization: `Bearer ${token}`, 'User-Agent': config.redditUserAgent };
    const q = encodeURIComponent(subject);
    const search = await requestJson<Listing<Post>>(
      `https://oauth.reddit.com/search?q=${q}&sort=relevance&t=year&type=link&limit=15&raw_json=1`,
      { fetch: ctx.fetch, signal: ctx.signal, headers },
    );

    const posts = search.data.children
      .map((c) => c.data)
      .filter((p) => mentionsSubject(`${p.title} ${p.selftext}`, subject))
      .sort((a, b) => b.num_comments - a.num_comments)
      .slice(0, POSTS_TO_READ);

    const records: ConnectorRecord[] = [];
    const perPost = Math.max(10, Math.ceil(ctx.limit / Math.max(1, posts.length)));

    for (const post of posts) {
      if (records.length >= ctx.limit) break;
      const postUrl = `https://www.reddit.com${post.permalink}`;
      if (post.selftext && !REMOVED.test(post.selftext.trim())) {
        records.push({
          externalId: `reddit:t3_${post.id}`,
          title: `r/${post.subreddit}: ${post.title}`,
          content: `${post.title}\n\n${post.selftext}`.trim(),
          contentType: 'discussion',
          author: post.author,
          rating: null,
          ratingScale: null,
          publishedAt: new Date(post.created_utc * 1000).toISOString(),
          url: postUrl,
        });
      }
      const thread = await requestJson<[Listing<Post>, Listing<Comment>]>(
        `https://oauth.reddit.com/comments/${post.id}?limit=${perPost}&depth=1&sort=top&raw_json=1`,
        { fetch: ctx.fetch, signal: ctx.signal, headers },
      );
      for (const child of thread[1]?.data.children ?? []) {
        if (child.kind !== 't1') continue;
        const c = child.data;
        const body = (c.body ?? '').trim();
        if (body.length < 15 || REMOVED.test(body)) continue;
        records.push({
          externalId: `reddit:t1_${c.id}`,
          title: `r/${post.subreddit}: ${post.title}`,
          content: body,
          contentType: 'comment',
          author: c.author && !REMOVED.test(c.author) ? c.author : null,
          rating: null,
          ratingScale: null,
          publishedAt: c.created_utc ? new Date(c.created_utc * 1000).toISOString() : null,
          url: c.permalink ? `https://www.reddit.com${c.permalink}` : postUrl,
        });
        if (records.length >= ctx.limit) break;
      }
    }

    return {
      records,
      queryUrl: `https://www.reddit.com/search/?q=${q}&t=year`,
      note: records.length === 0 ? 'No recent Reddit discussions mention this subject.' : undefined,
    };
  },
};

/** For tests. */
export function resetRedditToken(): void {
  cachedToken = null;
}

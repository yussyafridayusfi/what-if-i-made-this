// YouTube comments via the official YouTube Data API v3. Requires YOUTUBE_API_KEY.
// Quota: search.list costs 100 units, commentThreads.list 1 unit (default daily quota 10,000).

import { config } from '../../config.js';
import { HttpError, requestJson } from './http.js';
import type { ConnectorRecord, ConnectorResult, SourceConnector } from './types.js';
import type { ResearchRequest } from '../types.js';

interface SearchResponse {
  items: { id: { videoId?: string }; snippet: { title: string } }[];
}

interface CommentThreadsResponse {
  items: {
    id: string;
    snippet: {
      topLevelComment: {
        id: string;
        snippet: {
          textOriginal?: string;
          textDisplay: string;
          authorDisplayName: string;
          publishedAt: string;
        };
      };
    };
  }[];
}

const VIDEOS_PER_SUBJECT = 3;

const SUFFIX: Record<string, string> = {
  product: 'review',
  movie_tv: 'review',
  music: 'reaction',
  place: 'review',
  podcast: '',
  youtube: '',
  general: '',
};

export const youtubeConnector: SourceConnector = {
  id: 'youtube',
  name: 'YouTube',
  homepage: 'https://www.youtube.com',
  kind: 'video comments',
  accessMethod: 'official_api',
  contentTypes: ['comment'],
  hasRatings: false,
  description: 'Top-level comments on the most relevant videos, via the YouTube Data API v3.',
  requiredEnv: ['YOUTUBE_API_KEY'],
  isConfigured: () => config.youtubeApiKey.length > 0,

  relevance(req: ResearchRequest): number {
    if (req.youtubeVideoId || req.category === 'youtube') return 0.95;
    switch (req.category) {
      case 'product':
      case 'music':
      case 'movie_tv':
        return 0.75;
      case 'podcast':
        return 0.6;
      case 'place':
        return 0.45;
      default:
        return 0.5;
    }
  },

  async collect(req, subject, ctx): Promise<ConnectorResult> {
    const key = encodeURIComponent(config.youtubeApiKey);
    let videos: { id: string; title: string | null }[];
    let queryUrl: string;

    if (req.youtubeVideoId) {
      videos = [{ id: req.youtubeVideoId, title: null }];
      queryUrl = `https://www.youtube.com/watch?v=${req.youtubeVideoId}`;
    } else {
      const q = `${subject} ${SUFFIX[req.category] ?? ''}`.trim();
      const lang = req.questionLanguage;
      const searchUrl =
        `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=${VIDEOS_PER_SUBJECT}` +
        `&q=${encodeURIComponent(q)}&relevanceLanguage=${lang}${lang === 'id' ? '&regionCode=ID' : ''}&key=${key}`;
      const search = await requestJson<SearchResponse>(searchUrl, { fetch: ctx.fetch, signal: ctx.signal });
      videos = search.items.filter((i) => i.id.videoId).map((i) => ({ id: i.id.videoId!, title: i.snippet.title }));
      queryUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    }

    const perVideo = Math.max(10, Math.ceil(ctx.limit / Math.max(1, videos.length)));
    const records: ConnectorRecord[] = [];
    let disabled = 0;

    for (const video of videos) {
      if (records.length >= ctx.limit) break;
      const url =
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${video.id}` +
        `&maxResults=${Math.min(100, perVideo)}&order=relevance&textFormat=plainText&key=${key}`;
      try {
        const data = await requestJson<CommentThreadsResponse>(url, { fetch: ctx.fetch, signal: ctx.signal });
        for (const item of data.items) {
          const c = item.snippet.topLevelComment;
          const text = (c.snippet.textOriginal ?? c.snippet.textDisplay).trim();
          if (text.length < 5) continue;
          records.push({
            externalId: `youtube:${c.id}`,
            title: video.title,
            content: text,
            contentType: 'comment',
            author: c.snippet.authorDisplayName || null,
            rating: null,
            ratingScale: null,
            publishedAt: c.snippet.publishedAt,
            url: `https://www.youtube.com/watch?v=${video.id}&lc=${c.id}`,
          });
          if (records.length >= ctx.limit) break;
        }
      } catch (err) {
        // 403 commentsDisabled on a single video should not fail the whole source.
        if (err instanceof HttpError && err.status === 403 && /commentsDisabled/i.test(err.body ?? '')) {
          disabled++;
          continue;
        }
        throw err;
      }
    }

    return {
      records,
      queryUrl,
      note:
        records.length === 0
          ? videos.length === 0
            ? 'No matching YouTube videos found.'
            : `Found ${videos.length} videos but no comments${disabled ? ' (comments disabled)' : ''}.`
          : undefined,
    };
  },
};

import { beforeEach, describe, expect, it } from 'vitest';
import { config } from '../src/config.js';
import { aspectsFor, extractAspects } from '../src/research/analysis/aspects.js';
import { analyzeSentiment } from '../src/research/analysis/lexicon.js';
import { sentimentTrend } from '../src/research/aggregate.js';
import { appStoreConnector } from '../src/research/connectors/appstore.js';
import { hackerNewsConnector } from '../src/research/connectors/hackernews.js';
import { hashtagsFor, mastodonConnector } from '../src/research/connectors/mastodon.js';
import { stackExchangeConnector } from '../src/research/connectors/stackexchange.js';
import { publicUrl, redactUrl } from '../src/research/connectors/http.js';
import { redditConnector, resetRedditToken } from '../src/research/connectors/reddit.js';
import { htmlToText, mentionsSubject } from '../src/research/connectors/text.js';
import { tmdbConnector } from '../src/research/connectors/tmdb.js';
import type { SourceConnector } from '../src/research/connectors/types.js';
import { youtubeConnector } from '../src/research/connectors/youtube.js';
import { discoverAndCollect, rankConnectors } from '../src/research/discovery.js';
import { buildRequest, runPipeline } from '../src/research/pipeline.js';

// ---------------------------------------------------------------------------
// Helpers

type Route = [RegExp, unknown | ((url: string, init?: RequestInit) => unknown), number?];

/** A fetch stub that answers by URL pattern. Records every URL requested. */
function fakeFetch(routes: Route[]) {
  const calls: string[] = [];
  const impl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push(url);
    for (const [re, body, status] of routes) {
      if (re.test(url)) {
        const payload = typeof body === 'function' ? (body as (u: string, i?: RequestInit) => unknown)(url, init) : body;
        return new Response(JSON.stringify(payload), { status: status ?? 200, headers: { 'Content-Type': 'application/json' } });
      }
    }
    return new Response('{"error":"no route"}', { status: 404 });
  }) as typeof fetch;
  return { impl, calls };
}

const ctx = (fetchImpl: typeof fetch, limit = 50) => ({ limit, signal: new AbortController().signal, fetch: fetchImpl });

beforeEach(() => {
  config.youtubeApiKey = '';
  config.tmdbApiKey = '';
  config.redditClientId = '';
  config.redditClientSecret = '';
  config.redditUserAgent = '';
  resetRedditToken();
});

// ---------------------------------------------------------------------------

describe('lexicon sentiment (EN + ID)', () => {
  it.each([
    ['This phone is amazing, battery lasts all day', 'positive'],
    ['Terrible app, crashes every time I open it', 'negative'],
    ['It is not good at all', 'negative'],
    ['Not bad, actually', 'positive'],
    ['Aplikasinya bagus banget, mantap!', 'positive'],
    ['Pelayanannya lambat dan mengecewakan', 'negative'],
    ['Makanannya tidak enak', 'negative'],
    ['Gak jelek kok, lumayan', 'positive'],
    ['Kurang bagus', 'negative'],
    ['The design is great but the battery is terrible and I regret it, terrible', 'negative'],
    ['I bought it last week.', 'neutral'],
    ['Mantappp 😍', 'positive'],
  ])('%s → %s', (text, expected) => {
    expect(analyzeSentiment(text).sentiment).toBe(expected);
  });

  it('keeps scores within −1…1', () => {
    const r = analyzeSentiment('best best best amazing amazing perfect perfect love love');
    expect(r.score).toBeLessThanOrEqual(1);
    expect(r.score).toBeGreaterThan(0.9);
  });
});

describe('aspect extraction', () => {
  it('finds category and generic aspects in the answer language', () => {
    const aspects = aspectsFor('product', false);
    expect(extractAspects('Battery life is great but the price is too high', aspects, 'en')).toEqual(
      expect.arrayContaining(['Battery life', 'Price & value']),
    );
    expect(extractAspects('Baterainya awet, harganya mahal', aspectsFor('product', false), 'id')).toEqual(
      expect.arrayContaining(['Harga & nilai']),
    );
  });

  it('only adds app aspects when the question mentions an app', () => {
    expect(extractAspects('Login with OTP keeps failing', aspectsFor('general', false), 'en')).not.toContain('Login & account');
    expect(extractAspects('Login with OTP keeps failing', aspectsFor('general', true), 'en')).toContain('Login & account');
  });
});

describe('record language detection', () => {
  it.each([
    ['Sangat membantu, cuman yaa emg sekarang lebih berkurang promo2annya.', 'id'],
    ['sistemnya error, saya pesen batter hub sampe 2 jam', 'id'],
    ['bagus banget', 'id'],
    ['Bestttt', 'en'],
    ['The app keeps crashing after the latest update', 'en'],
  ])('%s → %s', async (text, expected) => {
    const { detectRecordLanguage } = await import('../src/research/categoryDetector.js');
    expect(detectRecordLanguage(text)).toBe(expected);
  });
});

describe('text helpers', () => {
  it('converts HN-style HTML to text', () => {
    expect(htmlToText('I like it.<p>But &quot;battery&quot; is bad &#x27;sometimes&#x27;')).toBe(`I like it.\nBut "battery" is bad 'sometimes'`);
  });
  it('checks subject mentions on word boundaries', () => {
    expect(mentionsSubject('The Pixel 9 camera is great', 'Pixel 9')).toBe(true);
    expect(mentionsSubject('Pixelated graphics', 'Pixel 9')).toBe(false);
    expect(mentionsSubject('The icon is 9 pixels wide, pixel art', 'Pixel 9')).toBe(false);
    expect(mentionsSubject('Loving my new #pixel9', 'Pixel 9')).toBe(true);
    expect(mentionsSubject('Queen of Tears was so good', 'Queen of Tears')).toBe(true);
    expect(mentionsSubject('The queen wept tears', 'Queen of Tears')).toBe(false);
  });
  it('detects mostly-Latin text', async () => {
    const { isMostlyLatin } = await import('../src/research/connectors/text.js');
    expect(isMostlyLatin('Great drama, loved it')).toBe(true);
    expect(isMostlyLatin('Bagus banget dramanya')).toBe(true);
    expect(isMostlyLatin('https://x.test 史上最も可愛いプロポーズ #QueenOfTears')).toBe(false);
  });
  it('removes credentials from URLs', () => {
    expect(redactUrl('https://x.test/a?q=1&key=SECRET')).toBe('https://x.test/a?q=1&key=REDACTED');
    expect(publicUrl('https://x.test/a?q=1&api_key=SECRET')).toBe('https://x.test/a?q=1');
  });
});

describe('request understanding', () => {
  it('detects apps, strips "app" from the subject, and parses "what do X think" questions', () => {
    const r = buildRequest('What do people think about the Gojek app?');
    expect(r.mentionsApp).toBe(true);
    expect(r.subjects).toEqual(['Gojek']);
    expect(buildRequest('What do developers think about Rust?').subjects).toEqual(['Rust']);
    expect(buildRequest('Apa pendapat orang tentang aplikasi Tokopedia?').subjects).toEqual(['Tokopedia']);
  });
  it('extracts YouTube video ids', () => {
    const r = buildRequest('What do people think of https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(r.youtubeVideoId).toBe('dQw4w9WgXcQ');
    expect(r.category).toBe('youtube');
  });
});

// ---------------------------------------------------------------------------
// Connectors with fixtures

describe('Hacker News connector', () => {
  it('parses Algolia hits and keeps only comments that mention the subject', async () => {
    const { impl, calls } = fakeFetch([
      [
        /hn\.algolia\.com/,
        {
          hits: [
            { objectID: '1', author: 'a', comment_text: 'Rust is <i>great</i> for systems work.', story_title: 'Rust 2.0', created_at: '2026-01-02T00:00:00Z' },
            { objectID: '2', author: 'b', comment_text: 'Unrelated comment about weather and things', story_title: 'x', created_at: '2026-01-03T00:00:00Z' },
            { objectID: '3', author: 'c', comment_text: null, story_title: 'y', created_at: null },
          ],
        },
      ],
    ]);
    const res = await hackerNewsConnector.collect(buildRequest('What do people think about Rust?'), 'Rust', ctx(impl));
    expect(calls[0]).toContain('tags=comment');
    expect(res.records).toHaveLength(1);
    expect(res.records[0]).toMatchObject({
      externalId: 'hn:1',
      content: 'Rust is great for systems work.',
      contentType: 'comment',
      url: 'https://news.ycombinator.com/item?id=1',
    });
  });
});

describe('App Store connector', () => {
  const search = { results: [{ trackId: 42, trackName: 'Gojek', trackViewUrl: 'https://apps.apple.com/us/app/gojek/id42?uo=4' }] };
  const feed = {
    feed: {
      entry: [
        { id: { label: '9' }, author: { name: { label: 'u1' } }, updated: { label: '2026-11-01T10:00:00-07:00' }, 'im:rating': { label: '5' }, title: { label: 'Mantap' }, content: { label: 'Aplikasinya bagus banget' } },
        { id: { label: '10' }, author: { name: { label: 'u2' } }, updated: { label: '2026-10-01T10:00:00-07:00' }, 'im:rating': { label: '1' }, title: { label: 'Bad' }, content: { label: 'Crashes all the time' } },
      ],
    },
  };

  it('finds the app and normalizes reviews with ratings', async () => {
    const { impl } = fakeFetch([
      [/itunes\.apple\.com\/search/, search],
      [/customerreviews/, feed],
    ]);
    const res = await appStoreConnector.collect(buildRequest('What do people think about the Gojek app?'), 'Gojek', ctx(impl, 10));
    expect(res.records.length).toBe(2); // de-duplicated across storefronts by review id
    expect(res.records[0]).toMatchObject({ externalId: 'appstore:9', rating: 5, ratingScale: 5, contentType: 'review', title: 'Mantap' });
    expect(res.records[0].url).toContain('apps.apple.com/');
    expect(res.queryUrl).toBe('https://apps.apple.com/us/app/gojek/id42');
  });

  it('reports an empty feed honestly', async () => {
    const { impl } = fakeFetch([
      [/itunes\.apple\.com\/search/, search],
      [/customerreviews/, { feed: {} }],
    ]);
    const res = await appStoreConnector.collect(buildRequest('Gojek app reviews'), 'Gojek', ctx(impl, 10));
    expect(res.records).toHaveLength(0);
    expect(res.note).toMatch(/returned no reviews/);
  }, 10000);

  it('rejects loose name matches when the question does not mention an app', async () => {
    const { impl } = fakeFetch([[/itunes\.apple\.com\/search/, { results: [{ trackId: 1, trackName: 'GO / Taxi app for Japan visit', trackViewUrl: 'https://apps.apple.com/us/app/x/id1' }] }]]);
    const res = await appStoreConnector.collect(buildRequest('Is Go a good language?'), 'Go', ctx(impl));
    expect(res.records).toHaveLength(0);
    expect(res.note).toMatch(/No App Store app/);
  });
});

describe('YouTube connector', () => {
  it('searches videos, reads comments, and skips videos with comments disabled', async () => {
    config.youtubeApiKey = 'TESTKEY';
    const { impl, calls } = fakeFetch([
      [/youtube\/v3\/search/, { items: [{ id: { videoId: 'vid1' }, snippet: { title: 'Review 1' } }, { id: { videoId: 'vid2' }, snippet: { title: 'Review 2' } }] }],
      [/commentThreads.*videoId=vid1/, { error: { errors: [{ reason: 'commentsDisabled' }] } }, 403],
      [
        /commentThreads.*videoId=vid2/,
        {
          items: [
            { id: 't1', snippet: { topLevelComment: { id: 'c1', snippet: { textOriginal: 'Great phone, love the camera', textDisplay: '', authorDisplayName: '@x', publishedAt: '2026-05-01T00:00:00Z' } } } },
          ],
        },
      ],
    ]);
    expect(youtubeConnector.isConfigured()).toBe(true);
    const res = await youtubeConnector.collect(buildRequest('What do people think about the Pixel 9?'), 'Pixel 9', ctx(impl));
    expect(res.records).toHaveLength(1);
    expect(res.records[0]).toMatchObject({ externalId: 'youtube:c1', url: 'https://www.youtube.com/watch?v=vid2&lc=c1', contentType: 'comment' });
    expect(res.queryUrl).not.toContain('TESTKEY');
    expect(calls.some((c) => c.includes('key=TESTKEY'))).toBe(true);
  });
});

describe('TMDB connector', () => {
  it('finds the title and maps reviews with /10 ratings (v3 key)', async () => {
    config.tmdbApiKey = 'abc123';
    const { impl, calls } = fakeFetch([
      [/search\/multi/, { results: [{ id: 7, media_type: 'tv', name: 'Queen of Tears' }] }],
      [
        /tv\/7\/reviews/,
        {
          page: 1,
          total_pages: 1,
          results: [{ id: 'r1', author: 'critic', author_details: { rating: 8 }, content: 'Beautiful drama.', created_at: '2024-05-01T00:00:00Z', url: 'https://www.themoviedb.org/review/r1' }],
        },
      ],
    ]);
    const res = await tmdbConnector.collect(buildRequest('Is Queen of Tears worth watching?'), 'Queen of Tears', ctx(impl));
    expect(res.records[0]).toMatchObject({ externalId: 'tmdb:r1', rating: 8, ratingScale: 10, url: 'https://www.themoviedb.org/review/r1' });
    expect(res.queryUrl).toBe('https://www.themoviedb.org/tv/7/reviews');
    expect(calls[0]).toContain('api_key=abc123');
  });
});

describe('Reddit connector', () => {
  it('gets an app-only token, then reads matching posts and comments', async () => {
    config.redditClientId = 'id';
    config.redditClientSecret = 'secret';
    config.redditUserAgent = 'test:insightly:0.2 (by /u/tester)';
    const { impl, calls } = fakeFetch([
      [/access_token/, { access_token: 'TOKEN', expires_in: 3600 }],
      [
        /oauth\.reddit\.com\/search/,
        {
          data: {
            children: [
              { kind: 't3', data: { id: 'p1', title: 'Pixel 9 after 3 months', selftext: 'Battery is fine.', author: 'op', permalink: '/r/pixel/comments/p1/x/', created_utc: 1735689600, num_comments: 10, subreddit: 'pixel' } },
              { kind: 't3', data: { id: 'p2', title: 'Unrelated post', selftext: '', author: 'z', permalink: '/r/x/comments/p2/y/', created_utc: 1735689600, num_comments: 99, subreddit: 'x' } },
            ],
          },
        },
      ],
      [
        /comments\/p1/,
        [
          { data: { children: [] } },
          {
            data: {
              children: [
                { kind: 't1', data: { id: 'c1', body: 'Camera is amazing on this phone', author: 'u1', permalink: '/r/pixel/comments/p1/x/c1/', created_utc: 1735689700 } },
                { kind: 't1', data: { id: 'c2', body: '[removed]', author: '[deleted]' } },
                { kind: 'more', data: { id: 'm' } },
              ],
            },
          },
        ],
      ],
    ]);
    const res = await redditConnector.collect(buildRequest('What do people think about the Pixel 9?'), 'Pixel 9', ctx(impl));
    expect(calls[0]).toContain('access_token');
    expect(res.records.map((r) => r.contentType)).toEqual(['discussion', 'comment']);
    expect(res.records[1]).toMatchObject({ externalId: 'reddit:t1_c1', url: 'https://www.reddit.com/r/pixel/comments/p1/x/c1/' });
  });
});

describe('Mastodon connector', () => {
  const status = (id: string, acct: string, content: string, extra: Record<string, unknown> = {}) => ({
    id,
    created_at: '2026-11-01T00:00:00Z',
    language: 'en',
    url: `https://mastodon.social/@${acct}/${id}`,
    uri: `https://mastodon.social/users/${acct}/statuses/${id}`,
    content,
    spoiler_text: '',
    sensitive: false,
    reblog: null,
    account: { acct, username: acct, display_name: acct, bot: false },
    ...extra,
  });

  it('builds hashtags from subjects', () => {
    expect(hashtagsFor('Pixel 9')).toEqual(['pixel9']);
    expect(hashtagsFor('Gojek')).toEqual(['gojek']);
    expect(hashtagsFor('Queen of Tears')).toEqual(['queenoftears']);
  });

  it('reads the hashtag timeline and skips bots, news accounts, reblogs and link-only posts', async () => {
    const { impl, calls } = fakeFetch([
      [
        /timelines\/tag\/pixel9\?limit=40$/,
        [
          status('1', 'alice', '<p>The Pixel 9 camera is honestly amazing, best phone I have owned. <a href="#">#pixel9</a></p>'),
          status('2', 'technews', '<p>Google launches Pixel 9 with new features https://example.com</p>'),
          status('3', 'robot', '<p>Automated post about the Pixel 9 and its many specs</p>', { account: { acct: 'robot', username: 'robot', display_name: 'R', bot: true } }),
          status('4', 'bob', '<p>#pixel9 https://example.com</p>'),
          status('5', 'carol', '<p>Battery life on my Pixel 9 is disappointing after the update</p>', { reblog: { id: 'x' } }),
          status('6', 'dina', '<p>Baterai Pixel 9 saya awet banget, puas sekali dengan hp ini</p>', { language: 'id' }),
          status('7', 'enzo', '<p>Il Pixel 9 di mio fratello è davvero ottimo per le foto</p>', { language: 'it' }),
        ],
      ],
      [/max_id=/, []],
    ]);
    const res = await mastodonConnector.collect(buildRequest('What do people think about the Pixel 9?'), 'Pixel 9', ctx(impl));
    expect(calls[0]).toContain('mastodon.social/api/v1/timelines/tag/pixel9');
    expect(res.records.map((r) => r.author)).toEqual(['@alice', '@dina']);
    expect(res.records[1].language).toBe('id');
    expect(res.records[0].url).toBe('https://mastodon.social/@alice/1');
    expect(res.note).toMatch(/2 posts from news or bot accounts were skipped/);
    expect(res.note).toMatch(/1 posts in other languages were skipped/);
  });
});

describe('Stack Exchange connector', () => {
  it('maps questions and answers with links back to the original posts', async () => {
    const { impl, calls } = fakeFetch([
      [
        /api\.stackexchange\.com\/2\.3\/search\/excerpts/,
        {
          items: [
            { item_type: 'answer', question_id: 10, answer_id: 11, title: 'Is Rust worth learning?', body: 'Rust is great for safety but the learning curve is steep.', excerpt: '', score: 5, creation_date: 1700000000 },
            { item_type: 'question', question_id: 12, title: 'Rust &amp; borrow checker', body: 'Why does the Rust borrow checker reject this code so often?', excerpt: '', score: 2, creation_date: 1700000100 },
            { item_type: 'answer', question_id: 13, answer_id: 14, title: 'Python tips', body: 'Use list comprehensions for this kind of thing in Python.', excerpt: '', score: 1, creation_date: 1700000200 },
          ],
          quota_remaining: 290,
        },
      ],
    ]);
    expect(stackExchangeConnector.relevance(buildRequest('What do developers think about Rust?'))).toBeGreaterThan(0.15);
    const res = await stackExchangeConnector.collect(buildRequest('What do developers think about Rust?'), 'Rust', ctx(impl));
    expect(calls[0]).toContain('site=stackoverflow');
    expect(res.records).toHaveLength(2);
    expect(res.records[0]).toMatchObject({ externalId: 'se:stackoverflow:a11', contentType: 'comment', url: 'https://stackoverflow.com/a/11' });
    expect(res.records[1]).toMatchObject({ contentType: 'discussion', title: 'Rust & borrow checker', url: 'https://stackoverflow.com/q/12' });
  });

  it('is not used for movie questions', () => {
    expect(stackExchangeConnector.relevance(buildRequest('Is Dune worth watching?'))).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Discovery + pipeline

function stubConnector(id: string, relevance: number, opts: Partial<SourceConnector> & { texts?: string[]; fail?: number } = {}): SourceConnector {
  return {
    id,
    name: id.toUpperCase(),
    homepage: `https://${id}.test`,
    kind: 'test',
    accessMethod: 'official_api',
    contentTypes: ['comment'],
    hasRatings: false,
    description: 'stub',
    requiredEnv: [],
    isConfigured: () => true,
    relevance: () => relevance,
    async collect(_req, subject) {
      if (opts.fail) {
        const { HttpError } = await import('../src/research/connectors/http.js');
        throw new HttpError('boom', opts.fail);
      }
      return {
        records: (opts.texts ?? []).map((t, i) => ({
          externalId: `${id}:${i}`,
          title: null,
          content: `${t} ${subject}`,
          contentType: 'comment' as const,
          author: null,
          rating: null,
          ratingScale: null,
          publishedAt: `2026-0${(i % 3) + 1}-15T00:00:00Z`,
          url: `https://${id}.test/${i}`,
        })),
        queryUrl: `https://${id}.test/search?key=SECRET`,
      };
    },
    ...opts,
  };
}

describe('discovery', () => {
  const request = buildRequest('What do people think about Widget?');

  it('ranks by relevance and drops irrelevant connectors', () => {
    const ranked = rankConnectors(request, [stubConnector('a', 0.3), stubConnector('b', 0.9), stubConnector('c', 0)]);
    expect(ranked.map((r) => r.connector.id)).toEqual(['b', 'a']);
  });

  it('records skipped, failed, unsupported and collected sources with reasons', async () => {
    const progress: string[] = [];
    const result = await discoverAndCollect(
      { ...request, category: 'product' },
      {
        connectors: [
          stubConnector('ok', 0.9, { texts: ['love the', 'hate the'] }),
          stubConnector('nokey', 0.8, { isConfigured: () => false, requiredEnv: ['NOKEY_API_KEY'] }),
          stubConnector('down', 0.7, { fail: 503 }),
          stubConnector('denied', 0.6, { fail: 403 }),
        ],
        onProgress: (d) => {
          progress.push(d.sources.map((s) => `${s.connectorId}:${s.state}`).join(','));
        },
      },
    );
    const byId = Object.fromEntries(result.sources.map((s) => [s.connectorId, s]));
    expect(byId.ok).toMatchObject({ status: 'collected', recordCount: 2 });
    expect(byId.ok.url).toBe('https://ok.test/search'); // key removed
    expect(byId.nokey).toMatchObject({ status: 'skipped' });
    expect(byId.nokey.statusReason).toContain('NOKEY_API_KEY');
    expect(byId.down.statusReason).toMatch(/server error/);
    expect(byId.denied.statusReason).toMatch(/Access denied/);
    expect(byId.amazon.status).toBe('unsupported');
    expect(byId.tokopedia.status).toBe('unsupported');
    expect(result.reviews).toHaveLength(2);
    expect(progress.at(-1)).toContain('ok:collected');
  });
});

describe('real-mode pipeline', () => {
  it('removes duplicates across sources, builds evidence, trend and methodology', async () => {
    const texts = ['Great battery and amazing camera on', 'Terrible battery, slow and disappointing', 'Love the camera, great price for', 'Bad price, overpriced and slow'];
    const out = await runPipeline(buildRequest('What do people think about the Widget phone?'), {
      dataMode: 'real',
      minRecords: 3,
      discovery: {
        connectors: [stubConnector('one', 0.9, { texts: [...texts, ...texts] }), stubConnector('two', 0.8, { texts })],
        unsupported: [],
      },
    });
    const r = out.result;
    expect(r.isSample).toBe(false);
    expect(r.sampleNotice).toBe('');
    expect(r.methodology.recordsCollected).toBe(12);
    expect(r.methodology.recordsAnalyzed).toBe(4);
    expect(r.duplicatesRemoved).toBe(8);
    expect(r.sentiment.positive + r.sentiment.neutral + r.sentiment.negative).toBe(4);
    expect(r.sentiment.positive).toBe(2);
    expect(r.sentiment.negative).toBe(2);
    expect(r.positiveTopics.map((t) => t.topic)).toEqual(expect.arrayContaining(['Battery life']));
    expect(r.evidence.length).toBeGreaterThan(0);
    expect(r.evidence[0].quotes[0].url).toMatch(/^https:\/\/one\.test\//);
    expect(r.trend.length).toBeGreaterThanOrEqual(2);
    // "two" returned records (all duplicates of "one"), so it counts as used but adds no analyzed records.
    expect(r.methodology.sourcesUsed).toEqual(['ONE', 'TWO']);
    expect(r.sources.map((s) => s.name)).toEqual(['ONE']);
    expect(r.answer.limitations.join(' ')).toMatch(/official APIs or public feeds/);
    expect(r.answer.directAnswer).toMatch(/public records from ONE/);
  });

  it('returns an insufficient-data answer instead of statistics when too little was found', async () => {
    const out = await runPipeline(buildRequest('Is Obscure Thing good?'), {
      dataMode: 'real',
      minRecords: 10,
      discovery: { connectors: [stubConnector('one', 0.9, { texts: ['nice'] }), stubConnector('down', 0.8, { fail: 500 })], unsupported: [] },
    });
    expect(out.result.insufficientData).toBe(true);
    expect(out.result.answer.verdict).toBe('Not enough public data');
    expect(out.result.answer.directAnswer).not.toMatch(/%/);
    expect(out.result.answer.observations.join(' ')).toMatch(/DOWN/);
  });
});

describe('trend', () => {
  it('needs at least two months of dated records', () => {
    const base = { sourceId: 's', subject: null, language: 'en' as const, rating: null, ratingScale: null, topics: [] };
    expect(sentimentTrend([{ ...base, sentiment: 'positive', publishedAt: '2026-01-05T00:00:00Z' }])).toEqual([]);
    const t = sentimentTrend([
      { ...base, sentiment: 'positive', publishedAt: '2026-01-05T00:00:00Z' },
      { ...base, sentiment: 'negative', publishedAt: '2026-02-05T00:00:00Z' },
      { ...base, sentiment: 'negative', publishedAt: null },
    ]);
    expect(t).toEqual([
      { month: '2026-01', positive: 1, neutral: 0, negative: 0, total: 1 },
      { month: '2026-02', positive: 0, neutral: 0, negative: 1, total: 1 },
    ]);
  });
});

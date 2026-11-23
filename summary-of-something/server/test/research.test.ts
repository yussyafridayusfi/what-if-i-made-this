import { describe, expect, it } from 'vitest';
import { aggregate, toPercent } from '../src/research/aggregate.js';
import { detectCategory, detectLanguage, extractSubjects } from '../src/research/categoryDetector.js';
import { MockSourceProvider } from '../src/research/mock/mockSourceProvider.js';
import { buildRequest, isPronounSubject, runPipeline } from '../src/research/pipeline.js';

describe('category detection', () => {
  it.each([
    ['Is Queen of Tears worth watching?', 'movie_tv'],
    ['What do people think about the latest iPhone?', 'product'],
    ['Compare public opinions about two restaurants.', 'place'],
    ['What are the most common complaints about this hotel?', 'place'],
    ['How do people react to this album?', 'music'],
    ['What are the recurring positive and negative opinions about this YouTube video?', 'youtube'],
    ['Is the Huberman podcast any good?', 'podcast'],
    ['Apakah drakor ini layak ditonton?', 'movie_tv'],
    ['What do people think about remote work?', 'general'],
  ])('%s → %s', (question, expected) => {
    expect(detectCategory(question)).toBe(expected);
  });
});

describe('language detection', () => {
  it('detects Indonesian and English', () => {
    expect(detectLanguage('Apa pendapat orang tentang laptop gaming murah?')).toBe('id');
    expect(detectLanguage('Is Queen of Tears worth watching?')).toBe('en');
  });
});

describe('subject extraction', () => {
  it('extracts a single subject', () => {
    expect(extractSubjects('Is Queen of Tears worth watching?')).toEqual({ subjects: ['Queen of Tears'], isComparison: false });
    expect(extractSubjects('What do people think about the latest iPhone?').subjects).toEqual(['Latest iPhone']);
    expect(extractSubjects('What are the most common complaints about this hotel?').subjects).toEqual(['Hotel']);
  });

  it('extracts comparisons', () => {
    expect(extractSubjects('Compare Kopi A and Kopi B').subjects).toEqual(['Kopi A', 'Kopi B']);
    expect(extractSubjects('Pixel 9 vs Galaxy S24?').subjects).toEqual(['Pixel 9', 'Galaxy S24']);
    expect(extractSubjects('Compare public opinions about two restaurants.').subjects).toEqual(['Restaurant A', 'Restaurant B']);
  });

  it('flags pronoun follow-ups', () => {
    expect(isPronounSubject(extractSubjects('What are the most common complaints about it?').subjects)).toBe(true);
  });
});

describe('percentages', () => {
  it('always sum to 100', () => {
    for (const counts of [
      { positive: 1, neutral: 1, negative: 1 },
      { positive: 67, neutral: 21, negative: 13 },
      { positive: 5, neutral: 0, negative: 0 },
    ]) {
      const p = toPercent(counts);
      expect(p.positive + p.neutral + p.negative).toBe(100);
    }
    expect(toPercent({ positive: 0, neutral: 0, negative: 0 })).toEqual({ positive: 0, neutral: 0, negative: 0 });
  });
});

describe('mock provider', () => {
  const fixedNow = new Date('2026-01-01T00:00:00Z');

  it('is deterministic for the same question', () => {
    const request = buildRequest('Is Queen of Tears worth watching?');
    const a = new MockSourceProvider({ now: fixedNow }).collectSync(request);
    const b = new MockSourceProvider({ now: fixedNow }).collectSync(request);
    expect(a).toEqual(b);
    expect(a.reviews.length).toBeGreaterThan(50);
  });

  it('marks everything as sample data with placeholder sources', () => {
    const { sources, reviews } = new MockSourceProvider().collectSync(buildRequest('What do people think about the latest iPhone?'));
    expect(sources.every((s) => s.isSample && s.name.startsWith('Sample') && s.url === null)).toBe(true);
    expect(reviews.every((r) => r.isSample && r.originalUrl === null)).toBe(true);
    expect(reviews.every((r) => r.author === null || r.author.startsWith('Sample user'))).toBe(true);
  });
});

describe('pipeline', () => {
  it('produces consistent aggregates and a labeled sample answer', async () => {
    const steps: string[] = [];
    const out = await runPipeline(buildRequest('Is Queen of Tears worth watching?'), {
      dataMode: 'sample',
      onStep: (s) => {
        steps.push(s.key);
      },
    });
    const r = out.result;
    expect(steps.at(-1)).toBe('done');
    expect(r.isSample).toBe(true);
    expect(r.sampleNotice).toMatch(/Sample data/);
    expect(r.totalReviews).toBe(out.reviews.length);
    expect(r.sentiment.positive + r.sentiment.neutral + r.sentiment.negative).toBe(r.totalReviews);
    expect(r.sentimentPercent.positive + r.sentimentPercent.neutral + r.sentimentPercent.negative).toBe(100);
    expect(r.sources.reduce((n, s) => n + s.count, 0)).toBe(r.totalReviews);
    expect(r.ratingDistribution.reduce((n, b) => n + b.count, 0)).toBe(out.reviews.filter((x) => x.rating !== null).length);
    expect(r.duplicatesRemoved).toBeGreaterThan(0);
    expect(new Set(out.reviews.map((x) => x.contentHash)).size).toBe(out.reviews.length);
    expect(r.answer.limitations[0]).toMatch(/SAMPLE DATA/);
  });

  it('answers Indonesian questions in Indonesian and builds comparison breakdowns', async () => {
    const id = await runPipeline(buildRequest('Bandingkan Kopi A dan Kopi B'), { dataMode: 'sample' });
    expect(id.result.answer.language).toBe('id');
    expect(id.result.subjectBreakdown.map((s) => s.subject)).toEqual(['Kopi A', 'Kopi B']);
    expect(id.result.answer.limitations[0]).toMatch(/DATA CONTOH/);
  });

  it('aggregate handles empty input', () => {
    const agg = aggregate([], [], ['X'], 0);
    expect(agg.totalReviews).toBe(0);
    expect(agg.averageRating).toBeNull();
    expect(agg.ratingDistribution).toEqual([]);
  });
});

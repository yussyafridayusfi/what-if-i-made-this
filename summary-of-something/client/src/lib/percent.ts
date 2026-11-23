import type { SentimentCounts } from '@insightly/shared';

/** Percentages summing to exactly 100 (largest remainder). Mirrors the server implementation. */
export function toPercent(counts: SentimentCounts): SentimentCounts {
  const keys: (keyof SentimentCounts)[] = ['positive', 'neutral', 'negative'];
  const total = keys.reduce((s, k) => s + counts[k], 0);
  if (!total) return { positive: 0, neutral: 0, negative: 0 };
  const raw = keys.map((k) => (counts[k] / total) * 100);
  const out = raw.map(Math.floor);
  let rem = 100 - out.reduce((a, b) => a + b, 0);
  raw
    .map((v, i) => ({ i, f: v - Math.floor(v) }))
    .sort((a, b) => b.f - a.f)
    .forEach(({ i }) => {
      if (rem-- > 0) out[i]++;
    });
  return { positive: out[0], neutral: out[1], negative: out[2] };
}

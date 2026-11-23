// Live smoke test without a database: runs discovery + the full pipeline for one question and
// prints what each source returned. Usage: npm run smoke -- "What do people think about the Gojek app?"

import { config } from '../config.js';
import { buildRequest, runPipeline } from '../research/pipeline.js';

async function main() {
  const question = process.argv.slice(2).join(' ').trim();
  if (!question) {
    console.error('Usage: npm run smoke -- "your question"');
    process.exit(1);
  }
  const request = buildRequest(question);
  console.log(`\nQuestion : ${question}`);
  console.log(`Category : ${request.category}   Subjects: ${request.subjects.join(' | ')}   Language: ${request.questionLanguage}`);
  console.log(`Data mode: ${config.dataMode}\n`);

  const started = Date.now();
  const { result, reviews } = await runPipeline(request);

  console.log('Sources:');
  for (const s of result.sourceStatuses) {
    const count = s.recordCount ? ` ${s.recordCount} records` : '';
    console.log(`  ${s.status.padEnd(11)} ${s.name.padEnd(18)}${count}${s.reason ? `  — ${s.reason}` : ''}`);
    if (s.queryUrl) console.log(`              ${s.queryUrl}`);
  }

  const m = result.methodology;
  console.log(`\nCollected ${m.recordsCollected}, analyzed ${m.recordsAnalyzed} (${m.duplicatesRemoved} duplicates removed), rated ${m.ratedRecords}`);
  if (m.dateRange) console.log(`Date range: ${m.dateRange.from.slice(0, 10)} → ${m.dateRange.to.slice(0, 10)}`);
  if (!result.insufficientData) {
    const p = result.sentimentPercent;
    console.log(`Sentiment: +${p.positive}%  ~${p.neutral}%  -${p.negative}%   avg rating: ${result.averageRating ?? '—'}`);
    console.log(`Positive topics: ${result.positiveTopics.map((t) => `${t.topic} (${t.count})`).join(', ') || '—'}`);
    console.log(`Negative topics: ${result.negativeTopics.map((t) => `${t.topic} (${t.count})`).join(', ') || '—'}`);
    console.log(`Languages: ${result.languages.map((l) => `${l.language} ${l.count}`).join(', ')}   Trend points: ${result.trend.length}`);
  }
  console.log(`\n${result.answer.verdict}: ${result.answer.directAnswer}`);

  console.log('\nExamples:');
  for (const r of reviews.slice(0, 5)) {
    console.log(`  [${r.sentiment}] (${r.language}, ${r.contentType}) ${r.content.replace(/\s+/g, ' ').slice(0, 140)}`);
    console.log(`      ${r.originalUrl ?? ''}`);
  }
  console.log(`\nDone in ${((Date.now() - started) / 1000).toFixed(1)} s`);
}

main().catch((err) => {
  console.error('Smoke test failed:', err);
  process.exit(1);
});

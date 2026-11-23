// Optional AI-written research answer using Claude (AI_PROVIDER=anthropic + ANTHROPIC_API_KEY).
// The model only rephrases the statistics and quotes we pass in; limitations always come from
// the pipeline, and any failure falls back to the template answer.
// NOTE: not verified end-to-end in this milestone (no API key was available during development).

import Anthropic from '@anthropic-ai/sdk';
import type { ResearchAnswer } from '@insightly/shared';
import { config } from '../../config.js';
import { buildTemplateAnswer } from '../report/templateReport.js';
import type { ReportContext, ReportGenerator } from '../types.js';

const ANSWER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'directAnswer', 'summary', 'positives', 'negatives', 'recurringTopics', 'observations'],
  properties: {
    verdict: { type: 'string' },
    directAnswer: { type: 'string' },
    summary: { type: 'string' },
    positives: { type: 'array', items: { type: 'string' } },
    negatives: { type: 'array', items: { type: 'string' } },
    recurringTopics: { type: 'array', items: { type: 'string' } },
    observations: { type: 'array', items: { type: 'string' } },
  },
} as const;

const SYSTEM = `You write short, neutral research summaries of public opinion for the Insightly app.
Use ONLY the statistics and quotes provided. Never invent numbers, sources, reviews or facts.
Mention record counts and source names when you state percentages. Distinguish star ratings from text sentiment.
If the data is thin or one-sided, say so plainly.`;

export class AnthropicReportGenerator implements ReportGenerator {
  readonly id = 'anthropic';
  private readonly client = new Anthropic({ apiKey: config.anthropicApiKey || undefined });

  async generate(ctx: ReportContext): Promise<ResearchAnswer> {
    const fallback = buildTemplateAnswer(ctx);
    if (ctx.insufficientData) return fallback;

    const { aggregates: agg, request } = ctx;
    const payload = {
      question: request.question,
      answerLanguage: request.answerLanguage === 'id' ? 'Indonesian' : 'English',
      subjects: agg.subjects,
      totalRecords: agg.totalReviews,
      sentimentPercent: agg.sentimentPercent,
      averageRating: agg.averageRating,
      ratingScale: agg.ratingScale,
      positiveTopics: agg.positiveTopics,
      negativeTopics: agg.negativeTopics,
      sources: agg.sources.map((s) => ({ name: s.name, records: s.count, sentiment: s.sentiment })),
      subjectBreakdown: agg.subjectBreakdown.map((s) => ({ subject: s.subject, records: s.totalReviews, sentimentPercent: s.sentimentPercent })),
      trend: agg.trend,
      quotes: ctx.evidence.flatMap((e) => e.quotes.map((q) => ({ topic: e.topic, polarity: e.polarity, source: q.sourceName, text: q.excerpt }))),
    };

    try {
      const response = await this.client.beta.messages.create({
        model: config.anthropicModel,
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER_SCHEMA } },
        system: SYSTEM,
        messages: [
          {
            role: 'user',
            content: `Write the research answer in ${payload.answerLanguage} as JSON.\n\n${JSON.stringify(payload)}`,
          },
        ],
      });
      if (response.stop_reason === 'refusal') return fallback;
      const text = response.content.find((b) => b.type === 'text');
      if (!text || text.type !== 'text') return fallback;
      const parsed = JSON.parse(text.text) as Omit<ResearchAnswer, 'language' | 'limitations'>;
      return { ...parsed, language: request.answerLanguage, limitations: ctx.limitations };
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) console.warn('[ai] Anthropic authentication failed; using template answer.');
      else if (err instanceof Anthropic.RateLimitError) console.warn('[ai] Anthropic rate limited; using template answer.');
      else if (err instanceof Anthropic.APIError) console.warn(`[ai] Anthropic API error ${err.status}; using template answer.`);
      else console.warn('[ai] AI summary failed; using template answer:', err instanceof Error ? err.message : err);
      return fallback;
    }
  }
}

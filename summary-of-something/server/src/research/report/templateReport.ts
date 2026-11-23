// Template-based research answer (EN / ID). It only restates statistics computed from the
// collected dataset; it never invents findings. Used when AI_PROVIDER=none and as the fallback
// when an AI provider fails.

import type { Category, Language, ResearchAnswer, TopicStat } from '@insightly/shared';
import type { ReportContext, ReportGenerator } from '../types.js';

const VERB: Record<Category, Record<Language, string>> = {
  movie_tv: { en: 'worth watching', id: 'layak ditonton' },
  music: { en: 'well received', id: 'diterima dengan baik' },
  product: { en: 'worth buying', id: 'layak dibeli' },
  place: { en: 'worth visiting', id: 'layak dikunjungi' },
  youtube: { en: 'well received', id: 'disambut baik' },
  podcast: { en: 'well received', id: 'diterima dengan baik' },
  general: { en: 'viewed favorably', id: 'dipandang positif' },
};

/** Full predicate for the positive direct answer, e.g. "looks worth watching". */
const PREDICATE: Record<Category, Record<Language, string>> = {
  movie_tv: { en: 'looks worth watching for most people', id: 'tampak layak ditonton bagi kebanyakan orang' },
  music: { en: 'seems well received by most listeners', id: 'tampak diterima dengan baik oleh kebanyakan pendengar' },
  product: { en: 'looks worth buying for most people', id: 'tampak layak dibeli bagi kebanyakan orang' },
  place: { en: 'looks worth visiting for most people', id: 'tampak layak dikunjungi bagi kebanyakan orang' },
  youtube: { en: 'seems well received by most viewers', id: 'tampak disambut baik oleh kebanyakan penonton' },
  podcast: { en: 'seems well received by most listeners', id: 'tampak diterima dengan baik oleh kebanyakan pendengar' },
  general: { en: 'is viewed favorably by most people', id: 'dipandang positif oleh kebanyakan orang' },
};

const LANGUAGE_NAMES: Record<Language, Record<Language, string>> = {
  en: { en: 'English', id: 'Indonesian' },
  id: { en: 'Inggris', id: 'Indonesia' },
};

export function sampleNotice(language: Language): string {
  return language === 'id'
    ? 'Data contoh — ulasan, sumber, dan angka ini dibuat secara sintetis untuk demonstrasi dan bukan temuan dunia nyata.'
    : 'Sample data — these reviews, sources and numbers are synthetic, generated for demonstration, and are not real-world findings.';
}

function verdict(positive: number, negative: number, lang: Language): string {
  const en =
    positive >= 65 ? 'Mostly positive' : positive >= 50 ? 'Leaning positive' : negative >= 45 ? 'Mostly negative' : negative > positive ? 'Leaning negative' : 'Mixed';
  if (lang === 'en') return en;
  return (
    {
      'Mostly positive': 'Sebagian besar positif',
      'Leaning positive': 'Cenderung positif',
      'Mostly negative': 'Sebagian besar negatif',
      'Leaning negative': 'Cenderung negatif',
      Mixed: 'Beragam',
    } as Record<string, string>
  )[en];
}

export function joinList(items: string[], lang: Language): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  const and = lang === 'id' ? 'dan' : 'and';
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

function topicLines(topics: TopicStat[], polarity: 'positive' | 'negative', lang: Language, unit: string): string[] {
  return topics.slice(0, 4).map((tp) =>
    lang === 'id'
      ? `${tp.topic} — disebut di ${tp.share}% ${unit} ${polarity === 'positive' ? 'positif' : 'negatif'} (${tp.count}).`
      : `${tp.topic} — mentioned in ${tp.share}% of ${polarity} ${unit} (${tp.count}).`,
  );
}

export class TemplateReportGenerator implements ReportGenerator {
  readonly id = 'template';

  async generate(ctx: ReportContext): Promise<ResearchAnswer> {
    return buildTemplateAnswer(ctx);
  }
}

export function buildTemplateAnswer(ctx: ReportContext): ResearchAnswer {
  const { request, aggregates: agg, isSample } = ctx;
  const lang = request.answerLanguage;
  const id = lang === 'id';
  const subjectText = joinList(agg.subjects, lang);
  const unit = isSample ? (id ? 'ulasan contoh' : 'sample reviews') : id ? 'catatan publik' : 'public records';
  const usedSources = ctx.sourceStatuses.filter((s) => s.status === 'collected').map((s) => s.name);

  // ---- Not enough data: say so, explain why, and give no percentages.
  if (ctx.insufficientData) {
    const problems = ctx.sourceStatuses
      .filter((s) => s.status !== 'collected' && s.status !== 'unsupported' && s.reason)
      .map((s) => `${s.name}: ${s.reason}`);
    return {
      language: lang,
      verdict: id ? 'Data publik tidak cukup' : 'Not enough public data',
      directAnswer:
        agg.totalReviews === 0
          ? id
            ? `Insightly tidak menemukan ${unit} tentang ${subjectText} di sumber yang bisa diakses, jadi opini publik belum bisa disimpulkan.`
            : `Insightly found no ${unit} about ${subjectText} in the sources it could access, so public opinion can't be judged.`
          : id
            ? `Insightly hanya menemukan ${agg.totalReviews} ${unit} tentang ${subjectText} dari sumber yang bisa diakses — terlalu sedikit untuk menyimpulkan opini publik.`
            : `Insightly found only ${agg.totalReviews} ${unit} about ${subjectText} in the sources it could access — too few to judge public opinion.`,
      summary: id
        ? 'Coba gunakan nama yang lebih spesifik (mis. nama lengkap produk, judul, atau aplikasi), atau aktifkan sumber tambahan di pengaturan server.'
        : 'Try a more specific name (full product, title or app name), or enable more sources in the server configuration.',
      positives: [],
      negatives: [],
      recurringTopics: [],
      observations: problems,
      limitations: ctx.limitations,
    };
  }

  const verb = VERB[request.category][lang];
  const pct = agg.sentimentPercent;
  const topPos = agg.positiveTopics.slice(0, 2).map((t) => t.topic.toLowerCase());
  const topNeg = agg.negativeTopics.slice(0, 2).map((t) => t.topic.toLowerCase());
  const basis = isSample ? (id ? 'data contoh ini' : 'this sample dataset') : id ? `${agg.totalReviews} ${unit} dari ${joinList(usedSources, lang)}` : `${agg.totalReviews} ${unit} from ${joinList(usedSources, lang)}`;

  let directAnswer: string;
  if (agg.subjectBreakdown.length >= 2) {
    const [a, b] = [...agg.subjectBreakdown].sort((x, y) => y.sentimentPercent.positive - x.sentimentPercent.positive);
    directAnswer = id
      ? `Berdasarkan ${basis}, ${a.subject} dinilai lebih positif dibanding ${b.subject} (${a.sentimentPercent.positive}% vs ${b.sentimentPercent.positive}% positif, dari ${a.totalReviews} dan ${b.totalReviews} catatan).`
      : `Based on ${basis}, ${a.subject} is discussed more favorably than ${b.subject} (${a.sentimentPercent.positive}% vs ${b.sentimentPercent.positive}% positive, from ${a.totalReviews} and ${b.totalReviews} records).`;
  } else if (pct.positive >= 50) {
    directAnswer = id
      ? `Berdasarkan ${basis}, ${subjectText} ${PREDICATE[request.category].id}: ${pct.positive}% bernada positif dan ${pct.negative}% negatif.`
      : `Based on ${basis}, ${subjectText} ${PREDICATE[request.category].en}: ${pct.positive}% of records are positive and ${pct.negative}% negative.`;
  } else if (pct.negative > pct.positive) {
    directAnswer = id
      ? `Berdasarkan ${basis}, opini tentang ${subjectText} cenderung negatif (${pct.negative}% negatif vs ${pct.positive}% positif), jadi belum tentu ${verb}.`
      : `Based on ${basis}, opinion on ${subjectText} leans negative (${pct.negative}% negative vs ${pct.positive}% positive), so it may not be ${verb} for everyone.`;
  } else {
    directAnswer = id
      ? `Berdasarkan ${basis}, opini tentang ${subjectText} beragam — ${pct.positive}% positif, ${pct.neutral}% netral, ${pct.negative}% negatif. Cocok atau tidaknya tergantung prioritas Anda.`
      : `Based on ${basis}, opinion on ${subjectText} is mixed — ${pct.positive}% positive, ${pct.neutral}% neutral, ${pct.negative}% negative. Whether it suits you depends on what matters to you.`;
  }

  const summary = id
    ? `Dari ${agg.totalReviews} ${unit} di ${usedSources.length} sumber, ${pct.positive}% positif, ${pct.neutral}% netral, dan ${pct.negative}% negatif.` +
      (topPos.length ? ` Pujian paling sering menyangkut ${joinList(topPos, lang)}.` : '') +
      (topNeg.length ? ` Keluhan paling sering menyangkut ${joinList(topNeg, lang)}.` : '') +
      (agg.averageRating !== null ? ` Rata-rata rating (hanya dari catatan yang memiliki rating) ${agg.averageRating}/${agg.ratingScale}.` : '')
    : `Across ${agg.totalReviews} ${unit} from ${usedSources.length} sources, ${pct.positive}% are positive, ${pct.neutral}% neutral and ${pct.negative}% negative.` +
      (topPos.length ? ` Praise most often concerns ${joinList(topPos, lang)}.` : '') +
      (topNeg.length ? ` Complaints most often concern ${joinList(topNeg, lang)}.` : '') +
      (agg.averageRating !== null ? ` The average rating (rated records only) is ${agg.averageRating}/${agg.ratingScale}.` : '');

  const observations: string[] = [];
  if (agg.languages.length > 1) {
    const parts = agg.languages.map((l) => `${LANGUAGE_NAMES[lang][l.language]} ${l.count}`);
    observations.push(id ? `Catatan tersedia dalam beberapa bahasa: ${parts.join(', ')}.` : `Records appear in multiple languages: ${parts.join(', ')}.`);
  }
  const negativeSource = [...agg.sources]
    .filter((s) => s.count >= 5)
    .sort((a, b) => b.sentiment.negative / b.count - a.sentiment.negative / a.count)[0];
  if (negativeSource && agg.sources.length > 1) {
    const share = Math.round((negativeSource.sentiment.negative / negativeSource.count) * 100);
    observations.push(
      id ? `${negativeSource.name} memiliki porsi catatan negatif tertinggi (${share}%).` : `${negativeSource.name} has the highest share of negative records (${share}%).`,
    );
  }
  if (agg.duplicatesRemoved > 0) {
    observations.push(
      id ? `${agg.duplicatesRemoved} catatan duplikat dihapus sebelum analisis.` : `${agg.duplicatesRemoved} duplicate records were removed before analysis.`,
    );
  }
  if (agg.trend.length >= 2) {
    const first = agg.trend[0];
    const last = agg.trend[agg.trend.length - 1];
    const firstPos = Math.round((first.positive / first.total) * 100);
    const lastPos = Math.round((last.positive / last.total) * 100);
    if (Math.abs(lastPos - firstPos) >= 15 && first.total >= 5 && last.total >= 5) {
      observations.push(
        id
          ? `Porsi positif berubah dari ${firstPos}% (${first.month}) menjadi ${lastPos}% (${last.month}).`
          : `The positive share moved from ${firstPos}% (${first.month}) to ${lastPos}% (${last.month}).`,
      );
    }
  }
  for (const sb of agg.subjectBreakdown) {
    const neg = sb.negativeTopics[0]?.topic;
    if (neg) observations.push(id ? `Keluhan utama untuk ${sb.subject}: ${neg.toLowerCase()}.` : `Top complaint for ${sb.subject}: ${neg.toLowerCase()}.`);
  }

  return {
    language: lang,
    verdict: verdict(pct.positive, pct.negative, lang),
    directAnswer,
    summary,
    positives: topicLines(agg.positiveTopics, 'positive', lang, unit),
    negatives: topicLines(agg.negativeTopics, 'negative', lang, unit),
    recurringTopics: agg.overallTopics.slice(0, 6).map((t) => `${t.topic} (${t.count})`),
    observations,
    limitations: ctx.limitations,
  };
}

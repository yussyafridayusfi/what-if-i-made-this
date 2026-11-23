import { ExternalLink, Eye, MessageCircle, Quote, ThumbsDown, ThumbsUp, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AnalysisResult, Evidence, TopicStat } from '@insightly/shared';

const T = {
  en: {
    heading: 'Research summary',
    summary: 'Overall public opinion',
    positives: 'Key positive findings',
    negatives: 'Key negative findings',
    topics: 'Recurring topics',
    observations: 'Observations',
    evidence: 'Example',
  },
  id: {
    heading: 'Ringkasan riset',
    summary: 'Opini publik secara umum',
    positives: 'Temuan positif utama',
    negatives: 'Temuan negatif utama',
    topics: 'Topik yang sering dibahas',
    observations: 'Pengamatan',
    evidence: 'Contoh',
  },
};

function EvidenceQuotes({ evidence, label }: { evidence: Evidence | undefined; label: string }) {
  if (!evidence) return null;
  const [first, ...more] = evidence.quotes;
  return (
    <div className="mt-1.5">
      <QuoteList quotes={[first]} label={label} />
      {more.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
            {more.length} more example{more.length > 1 ? 's' : ''}
          </summary>
          <div className="mt-1.5">
            <QuoteList quotes={more} label={label} />
          </div>
        </details>
      )}
    </div>
  );
}

function QuoteList({ quotes, label }: { quotes: Evidence['quotes']; label: string }) {
  return (
    <ul className="space-y-1.5">
      {quotes.map((q) => (
        <li key={q.contentHash} className="rounded-lg bg-black/[0.03] px-3 py-2 text-xs leading-relaxed dark:bg-white/5">
          <span className="sr-only">{label}: </span>
          <Quote size={11} className="mr-1 inline text-[var(--text-muted)]" aria-hidden="true" />
          <span lang={q.language}>{q.excerpt}</span>
          <span className="ml-1 whitespace-nowrap text-[var(--text-muted)]">
            —{' '}
            {q.url ? (
              <a href={q.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-0.5 hover:underline">
                {q.sourceName} <ExternalLink size={10} />
              </a>
            ) : (
              q.sourceName
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Findings({
  title,
  icon: Icon,
  tone,
  items,
  topics,
  evidence,
  evidenceLabel,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  items: string[];
  topics: TopicStat[];
  evidence: Evidence[];
  evidenceLabel: string;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Icon size={15} style={{ color: tone }} />
        {title}
      </h3>
      <ul className="space-y-3 text-sm leading-relaxed">
        {items.map((item, i) => (
          <li key={item}>
            <div className="flex gap-2">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
              <span>{item}</span>
            </div>
            {/* Findings are listed in the same order as the topics they describe. */}
            <div className="pl-3">
              <EvidenceQuotes evidence={evidence.find((e) => e.topic === topics[i]?.topic)} label={evidenceLabel} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function List({ title, icon: Icon, items }: { title: string; icon: LucideIcon; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        <Icon size={15} className="text-[var(--text-secondary)]" />
        {title}
      </h3>
      <ul className="space-y-1.5 text-sm leading-relaxed">
        {items.map((item) => (
          <li key={item} className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[var(--text-muted)]" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ResearchAnswer({ result, badge }: { result: AnalysisResult; badge?: ReactNode }) {
  const answer = result.answer;
  const t = T[answer.language];
  const positiveEvidence = result.evidence.filter((e) => e.polarity === 'positive');
  const negativeEvidence = result.evidence.filter((e) => e.polarity === 'negative');

  return (
    <article className="card space-y-5">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xs font-medium uppercase tracking-wide text-[var(--text-muted)]">{t.heading}</h2>
          {badge}
        </div>
        <p className="mt-2 text-xl font-semibold">{answer.verdict}</p>
        <p className="mt-2 text-[15px] leading-relaxed">{answer.directAnswer}</p>
      </header>

      <section>
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold">
          <MessageCircle size={15} className="text-[var(--text-secondary)]" /> {t.summary}
        </h3>
        <p className="muted text-sm leading-relaxed">{answer.summary}</p>
      </section>

      <Findings
        title={t.positives}
        icon={ThumbsUp}
        tone="var(--positive)"
        items={answer.positives}
        topics={result.positiveTopics}
        evidence={positiveEvidence}
        evidenceLabel={t.evidence}
      />
      <Findings
        title={t.negatives}
        icon={ThumbsDown}
        tone="var(--negative)"
        items={answer.negatives}
        topics={result.negativeTopics}
        evidence={negativeEvidence}
        evidenceLabel={t.evidence}
      />

      {answer.recurringTopics.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-semibold">{t.topics}</h3>
          <div className="flex flex-wrap gap-1.5">
            {answer.recurringTopics.map((topic) => (
              <span key={topic} className="chip muted">
                {topic}
              </span>
            ))}
          </div>
        </section>
      )}

      <List title={t.observations} icon={Eye} items={answer.observations} />
    </article>
  );
}

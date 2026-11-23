import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, SearchX } from 'lucide-react';
import type { Analysis } from '@insightly/shared';
import { api, ApiRequestError } from '../api/client';
import { CATEGORY_LABELS, formatDate } from '../lib/format';
import ResearchProgress from '../components/chat/ResearchProgress';
import ResearchAnswer from '../components/analysis/ResearchAnswer';
import SampleDataBanner, { SampleBadge } from '../components/analysis/SampleDataBanner';
import Overview from '../components/analysis/Overview';
import SentimentTrend from '../components/analysis/SentimentTrend';
import TopicList from '../components/analysis/TopicList';
import RatingDistribution from '../components/analysis/RatingDistribution';
import SourceTable from '../components/analysis/SourceTable';
import Methodology from '../components/analysis/Methodology';
import SubjectComparison from '../components/analysis/SubjectComparison';
import ReviewExplorer from '../components/analysis/ReviewExplorer';

export default function AnalysisPage() {
  const { analysisId = '' } = useParams();
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      try {
        const a = await api.getAnalysis(analysisId);
        if (cancelled) return;
        setAnalysis(a);
        if (a.status === 'queued' || a.status === 'processing') timer = setTimeout(load, 1000);
      } catch (e) {
        if (!cancelled) setError(e instanceof ApiRequestError && e.status === 404 ? 'Analysis not found.' : (e as Error).message);
      }
    };
    setAnalysis(null);
    setError(null);
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [analysisId]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-semibold">{error}</h1>
        <Link to="/history" className="btn-primary mt-6">
          Go to history
        </Link>
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="flex h-full items-center justify-center text-[var(--text-muted)]">
        <Loader2 className="animate-spin" />
      </div>
    );
  }

  const back = (
    <Link to={`/chat/${analysis.conversationId}`} className="btn-ghost -ml-3 px-3">
      <ArrowLeft size={16} /> Back to conversation
    </Link>
  );

  if (analysis.status !== 'completed' || !analysis.result) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
        {back}
        <h1 className="text-xl font-semibold">{analysis.question}</h1>
        {analysis.status === 'failed' ? (
          <div className="card text-sm text-red-600">Research failed: {analysis.error}</div>
        ) : (
          <ResearchProgress analysis={analysis} />
        )}
      </div>
    );
  }

  const r = analysis.result;
  const hasRatings = r.ratingDistribution.some((b) => b.count > 0);

  const header = (
    <div>
      {back}
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{analysis.question}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <span className="chip muted">{CATEGORY_LABELS[r.category]}</span>
        {r.subjects.map((s) => (
          <span key={s} className="chip muted">
            {s}
          </span>
        ))}
        {r.isSample && <SampleBadge />}
        <span className="text-[var(--text-muted)]">Researched {formatDate(analysis.completedAt, true)}</span>
      </div>
    </div>
  );

  // Not enough data: explain, show what was checked, and offer the few records found as evidence.
  if (r.insufficientData) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        {header}
        <div className="card flex gap-3">
          <SearchX size={22} className="mt-0.5 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
          <div>
            <h2 className="font-semibold">{r.answer.verdict}</h2>
            <p className="mt-1 text-sm leading-relaxed">{r.answer.directAnswer}</p>
            <p className="muted mt-2 text-sm">{r.answer.summary}</p>
          </div>
        </div>
        <SourceTable statuses={r.sourceStatuses} stats={r.sources} />
        <Methodology data={r.methodology} />
        {r.totalReviews > 0 && <ReviewExplorer analysisId={analysis.id} subjects={r.subjects} isSample={r.isSample} />}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      {header}
      {r.isSample && <SampleDataBanner notice={r.sampleNotice} />}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        {/* Research summary with evidence */}
        <div>
          <ResearchAnswer result={r} badge={r.isSample ? <SampleBadge /> : undefined} />
        </div>

        {/* Analytics */}
        <div className="min-w-0 space-y-5">
          <Overview result={r} />
          {r.subjectBreakdown.length > 1 && <SubjectComparison subjects={r.subjectBreakdown} />}
          {r.trend.length >= 2 && <SentimentTrend trend={r.trend} />}
          <div className="grid gap-5 md:grid-cols-2">
            <TopicList title="Common positive topics" topics={r.positiveTopics} color="var(--positive)" polarity="positive" emptyText="No recurring positive topics found." />
            <TopicList title="Common negative topics" topics={r.negativeTopics} color="var(--negative)" polarity="negative" emptyText="No recurring negative topics found." />
          </div>
          {hasRatings && <RatingDistribution buckets={r.ratingDistribution} average={r.averageRating} scale={r.ratingScale} />}
        </div>
      </div>

      <SourceTable statuses={r.sourceStatuses} stats={r.sources} />
      <ReviewExplorer analysisId={analysis.id} subjects={r.subjects} isSample={r.isSample} />
      <Methodology data={r.methodology} />
    </div>
  );
}

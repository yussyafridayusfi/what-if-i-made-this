import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import type { ConversationDetail } from '@insightly/shared';
import { api, ApiRequestError } from '../api/client';
import { useApp } from '../context/AppContext';
import ChatInput from '../components/chat/ChatInput';
import AnalysisMessageCard from '../components/chat/AnalysisMessageCard';

const POLL_MS = 1000;

export default function ChatPage() {
  const { conversationId = '' } = useParams();
  const { refreshHistory } = useApp();
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  const load = useCallback(async () => {
    try {
      const data = await api.getConversation(conversationId);
      setDetail(data);
      setError(null);
      return data;
    } catch (e) {
      if (e instanceof ApiRequestError && e.status === 404) setNotFound(true);
      else setError((e as Error).message);
      return null;
    }
  }, [conversationId]);

  useEffect(() => {
    setDetail(null);
    setNotFound(false);
    lastCount.current = 0;
    void load();
  }, [load]);

  const pending = detail?.analyses.some((a) => a.status === 'queued' || a.status === 'processing') ?? false;

  // Poll while any analysis is still running; refresh the sidebar when it finishes.
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(async () => {
      const data = await load();
      if (data && !data.analyses.some((a) => a.status === 'queued' || a.status === 'processing')) refreshHistory();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [pending, load, refreshHistory]);

  // Scroll to the bottom when new messages arrive.
  useEffect(() => {
    const count = detail?.messages.length ?? 0;
    if (count !== lastCount.current) {
      lastCount.current = count;
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [detail]);

  const send = async (message: string) => {
    setError(null);
    try {
      await api.sendMessage(conversationId, message);
      await load();
      refreshHistory();
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  const retry = async (id: string) => {
    await api.retryAnalysis(id).catch((e) => setError((e as Error).message));
    await load();
  };

  if (notFound) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-xl font-semibold">Conversation not found</h1>
        <p className="muted mt-2 text-sm">It may have been deleted.</p>
        <Link to="/" className="btn-primary mt-6">
          Start new research
        </Link>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex h-full items-center justify-center text-[var(--text-muted)]">
        {error ? <p className="text-sm text-red-600">{error}</p> : <Loader2 className="animate-spin" />}
      </div>
    );
  }

  const analysesById = new Map(detail.analyses.map((a) => [a.id, a]));

  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6">
          <h1 className="truncate text-lg font-semibold" title={detail.conversation.title}>
            {detail.conversation.title}
          </h1>
          {detail.messages.map((m) => {
            if (m.role === 'user') {
              const analysis = m.analysisId ? analysesById.get(m.analysisId) : undefined;
              return (
                <div key={m.id} className="flex flex-col gap-3">
                  <div className="ml-auto max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-md bg-brand-600 px-4 py-2.5 text-[15px] text-white">
                    {m.content}
                  </div>
                  {analysis && <AnalysisMessageCard analysis={analysis} onRetry={retry} />}
                </div>
              );
            }
            // Assistant messages tied to an analysis are shown by the analysis card above.
            if (m.analysisId) return null;
            return (
              <div key={m.id} className="card text-sm">
                {m.content}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </div>
      <div className="border-t border-black/5 bg-[var(--page)] px-4 py-3 dark:border-white/5">
        <div className="mx-auto max-w-3xl">
          {error && (
            <p role="alert" className="mb-2 text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <ChatInput onSubmit={send} placeholder="Ask a follow-up question…" />
          <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
            Findings come only from the public sources listed on each analysis. Sentiment is estimated automatically.
          </p>
        </div>
      </div>
    </div>
  );
}

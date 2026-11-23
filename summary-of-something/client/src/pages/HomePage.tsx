import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import ChatInput from '../components/chat/ChatInput';
import SuggestedPrompts from '../components/chat/SuggestedPrompts';
import Logo from '../components/Logo';

export default function HomePage() {
  const navigate = useNavigate();
  const { refreshHistory } = useApp();
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  const start = async (message: string) => {
    setError(null);
    try {
      const { conversation } = await api.createConversation(message);
      refreshHistory();
      navigate(`/chat/${conversation.id}`);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    }
  };

  return (
    <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-center px-4 py-10 sm:py-16">
      <div className="mb-8 text-center">
        <div className="mb-5 flex justify-center">
          <Logo size={44} withText={false} />
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">What do people really think?</h1>
        <p className="muted mx-auto mt-3 max-w-xl text-base">
          Ask about any product, app, movie, album, video or topic. Insightly finds public reviews and discussions from
          sources it is allowed to access, analyzes them, and shows you exactly where every finding came from.
        </p>
      </div>

      <ChatInput large autoFocus onSubmit={start} value={draft} onValueChange={setDraft} />
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-[var(--text-muted)]">
        <ShieldCheck size={13} className="shrink-0" />
        Uses official APIs and public feeds only — see Settings for which sources are enabled.
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-sm font-medium text-[var(--text-secondary)]">Try asking</h2>
        <SuggestedPrompts onPick={setDraft} />
      </div>
    </div>
  );
}

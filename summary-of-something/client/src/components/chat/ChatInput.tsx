import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Loader2 } from 'lucide-react';

interface Props {
  onSubmit: (message: string) => Promise<void> | void;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  large?: boolean;
  value?: string;
  onValueChange?: (value: string) => void;
}

export default function ChatInput({ onSubmit, disabled, placeholder, autoFocus, large, value, onValueChange }: Props) {
  const [internal, setInternal] = useState('');
  const [sending, setSending] = useState(false);
  const text = value ?? internal;
  const setText = onValueChange ?? setInternal;
  const ref = useRef<HTMLTextAreaElement>(null);

  // Auto-grow the textarea up to a max height.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [text]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const message = text.trim();
    if (message.length < 2 || sending || disabled) return;
    setSending(true);
    try {
      await onSubmit(message);
      setText('');
    } catch {
      // Keep the draft so the user can retry; the parent shows the error.
    } finally {
      setSending(false);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void submit();
    }
  };

  const busy = sending || disabled;

  return (
    <form
      onSubmit={submit}
      className={`flex items-end gap-2 rounded-3xl border border-black/10 bg-[var(--surface-1)] p-2 shadow-sm focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 dark:border-white/15 ${
        large ? 'pl-5' : 'pl-4'
      }`}
    >
      <label htmlFor="chat-input" className="sr-only">
        Ask about public opinions and reviews
      </label>
      <textarea
        id="chat-input"
        ref={ref}
        rows={large ? 2 : 1}
        value={text}
        autoFocus={autoFocus}
        maxLength={1000}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        placeholder={placeholder ?? 'Ask about any movie, product, place, album, video…'}
        className={`max-h-[220px] min-h-[24px] flex-1 resize-none bg-transparent py-2 outline-none placeholder:text-[var(--text-muted)] ${
          large ? 'text-base' : 'text-sm'
        }`}
      />
      <button
        type="submit"
        disabled={busy || text.trim().length < 2}
        aria-label="Send"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-black/15 dark:disabled:bg-white/15"
      >
        {sending ? <Loader2 size={18} className="animate-spin" /> : <ArrowUp size={18} />}
      </button>
    </form>
  );
}

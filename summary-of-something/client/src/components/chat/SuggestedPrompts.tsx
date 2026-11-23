import { Clapperboard, Code2, Disc3, Scale, ShoppingBag, Smartphone, type LucideIcon } from 'lucide-react';

const PROMPTS: { text: string; icon: LucideIcon }[] = [
  { text: 'What do people think about the Gojek app?', icon: Smartphone },
  { text: 'Is Dune: Part Two worth watching?', icon: Clapperboard },
  { text: 'What do developers think about Rust?', icon: Code2 },
  { text: 'Apa pendapat orang tentang aplikasi Tokopedia?', icon: ShoppingBag },
  { text: 'Compare opinions about the Pixel 9 and iPhone 16', icon: Scale },
  { text: 'How do people react to Billie Eilish’s new album?', icon: Disc3 },
];

export default function SuggestedPrompts({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {PROMPTS.map(({ text, icon: Icon }) => (
        <button
          key={text}
          type="button"
          onClick={() => onPick(text)}
          className="flex items-center gap-3 rounded-2xl border border-black/10 bg-[var(--surface-1)] px-4 py-3 text-left text-sm transition hover:border-brand-300 hover:bg-brand-50/50 dark:border-white/10 dark:hover:bg-white/5"
        >
          <Icon size={18} className="shrink-0 text-brand-600 dark:text-brand-300" />
          <span>{text}</span>
        </button>
      ))}
    </div>
  );
}

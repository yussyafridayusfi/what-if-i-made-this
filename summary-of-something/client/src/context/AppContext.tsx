import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppSettings } from '@insightly/shared';
import { api } from '../api/client';

interface AppContextValue {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  /** Increments whenever conversations change, so lists (sidebar, history) can refetch. */
  historyVersion: number;
  refreshHistory: () => void;
}

const DEFAULTS: AppSettings = { answerLanguage: 'auto', theme: 'system' };
const AppContext = createContext<AppContextValue | null>(null);

function applyTheme(theme: AppSettings['theme']) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const cached = localStorage.getItem('insightly.theme') as AppSettings['theme'] | null;
      return cached ? { ...DEFAULTS, theme: cached } : DEFAULTS;
    } catch {
      return DEFAULTS;
    }
  });
  const [historyVersion, setHistoryVersion] = useState(0);

  useEffect(() => {
    api.getSettings().then(setSettings).catch(() => undefined);
  }, []);

  useEffect(() => {
    applyTheme(settings.theme);
    try {
      localStorage.setItem('insightly.theme', settings.theme);
    } catch {
      /* storage unavailable */
    }
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('system');
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [settings.theme]);

  const updateSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    setSettings(await api.updateSettings(patch));
  }, []);

  const refreshHistory = useCallback(() => setHistoryVersion((v) => v + 1), []);

  const value = useMemo(
    () => ({ settings, updateSettings, historyVersion, refreshHistory }),
    [settings, updateSettings, historyVersion, refreshHistory],
  );
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

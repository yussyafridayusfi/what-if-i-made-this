import type { AppSettings } from '@insightly/shared';
import { z } from 'zod';
import { pool } from '../db/pool.js';

export const DEFAULT_SETTINGS: AppSettings = { answerLanguage: 'auto', theme: 'system' };

export const settingsSchema = z
  .object({
    answerLanguage: z.enum(['auto', 'en', 'id']),
    theme: z.enum(['system', 'light', 'dark']),
  })
  .partial()
  .strict();

export async function getSettings(): Promise<AppSettings> {
  const { rows } = await pool.query<{ key: string; value: unknown }>('SELECT key, value FROM settings');
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  const parsed = settingsSchema.safeParse(stored);
  return { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  for (const [key, value] of Object.entries(patch)) {
    await pool.query(
      `INSERT INTO settings (key, value, updated_at) VALUES ($1, $2, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [key, JSON.stringify(value)],
    );
  }
  return getSettings();
}

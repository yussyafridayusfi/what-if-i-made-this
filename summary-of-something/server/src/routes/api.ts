import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import type { HealthResponse, SourcesOverview } from '@insightly/shared';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import {
  addQuestion,
  createConversation,
  deleteConversation,
  getAnalysis,
  getConversationDetail,
  getReviews,
  listHistory,
  retryAnalysis,
} from '../services/analysisService.js';
import { getSettings, settingsSchema, updateSettings } from '../services/settingsService.js';
import { resetDemoData } from '../db/seed.js';
import { aiProviderLabel } from '../research/ai/provider.js';
import { CONNECTORS, connectorInfo, UNSUPPORTED_SOURCES, unsupportedInfo } from '../research/connectors/registry.js';

export const api = Router();

const asyncHandler =
  (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const uuid = z.string().uuid();
const questionBody = z.object({ message: z.string().trim().min(2, 'Please enter a question.').max(1000) });

function parseId(value: string): string {
  const parsed = uuid.safeParse(value);
  if (!parsed.success) throw Object.assign(new Error('Not found'), { status: 404 });
  return parsed.data;
}

api.get(
  '/health',
  asyncHandler(async (_req, res) => {
    let database = false;
    try {
      await pool.query('SELECT 1');
      database = true;
    } catch {
      database = false;
    }
    const body: HealthResponse = { ok: database, database, dataMode: config.dataMode };
    res.status(database ? 200 : 503).json(body);
  }),
);

api.post(
  '/conversations',
  asyncHandler(async (req, res) => {
    const { message } = questionBody.parse(req.body);
    res.status(201).json(await createConversation(message));
  }),
);

api.get(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    res.json(await getConversationDetail(parseId(req.params.id)));
  }),
);

api.post(
  '/conversations/:id/messages',
  asyncHandler(async (req, res) => {
    const { message } = questionBody.parse(req.body);
    res.status(201).json(await addQuestion(parseId(req.params.id), message));
  }),
);

api.delete(
  '/conversations/:id',
  asyncHandler(async (req, res) => {
    await deleteConversation(parseId(req.params.id));
    res.status(204).end();
  }),
);

api.get(
  '/analyses/:id',
  asyncHandler(async (req, res) => {
    res.json(await getAnalysis(parseId(req.params.id)));
  }),
);

api.post(
  '/analyses/:id/retry',
  asyncHandler(async (req, res) => {
    res.json(await retryAnalysis(parseId(req.params.id)));
  }),
);

const reviewQuery = z.object({
  sentiment: z.enum(['positive', 'neutral', 'negative']).optional(),
  language: z.enum(['en', 'id']).optional(),
  contentType: z.enum(['review', 'comment', 'discussion', 'rating']).optional(),
  source: z.string().uuid().optional(),
  subject: z.string().max(200).optional(),
  q: z.string().max(200).optional(),
  sort: z.enum(['newest', 'oldest', 'rating_high', 'rating_low']).optional(),
  page: z.coerce.number().int().min(1).optional(),
  pageSize: z.coerce.number().int().min(1).max(100).optional(),
});

api.get(
  '/analyses/:id/reviews',
  asyncHandler(async (req, res) => {
    // Treat empty query values ("?sentiment=") as absent.
    const raw = Object.fromEntries(Object.entries(req.query).filter(([, v]) => v !== ''));
    res.json(await getReviews(parseId(req.params.id), reviewQuery.parse(raw)));
  }),
);

api.get('/sources', (_req, res) => {
  const body: SourcesOverview = {
    dataMode: config.dataMode,
    connectors: CONNECTORS.map(connectorInfo),
    unsupported: UNSUPPORTED_SOURCES.map(unsupportedInfo),
    aiProvider: aiProviderLabel(),
  };
  res.json(body);
});

api.get(
  '/history',
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 200) : undefined;
    res.json(await listHistory(q));
  }),
);

api.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json(await getSettings());
  }),
);

api.put(
  '/settings',
  asyncHandler(async (req, res) => {
    res.json(await updateSettings(settingsSchema.parse(req.body)));
  }),
);

api.post(
  '/demo/reset',
  asyncHandler(async (_req, res) => {
    await resetDemoData();
    res.json({ ok: true });
  }),
);

api.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

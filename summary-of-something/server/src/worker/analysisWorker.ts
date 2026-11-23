// In-process background worker. Analyses are queued in PostgreSQL and claimed with
// FOR UPDATE SKIP LOCKED, so this loop could later move into a separate process (or
// several) without changing the API.

import type { AnswerLanguagePreference, Category, DataMode } from '@insightly/shared';
import { config } from '../config.js';
import { pool } from '../db/pool.js';
import { buildRequest, runPipeline } from '../research/pipeline.js';
import { markFailed, markProgress, markProgressDetail, persistResult } from '../services/analysisService.js';
import type { AnalysisRow } from '../services/mappers.js';

let timer: NodeJS.Timeout | null = null;
let busy = false;
let stopped = false;

async function claimNext(): Promise<AnalysisRow | null> {
  const { rows } = await pool.query<AnalysisRow>(
    `UPDATE analyses
        SET status = 'processing', started_at = now(), progress = 0, current_step = 'Starting', progress_detail = NULL
      WHERE id = (
        SELECT id FROM analyses WHERE status = 'queued' ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
      )
      RETURNING *`,
  );
  return rows[0] ?? null;
}

export async function processAnalysis(row: AnalysisRow, stepDelayMs = config.mockStepDelayMs): Promise<void> {
  try {
    // Use the category/subjects resolved at question time (they may come from earlier context).
    const request = buildRequest(row.question, row.answer_language as AnswerLanguagePreference, {
      category: row.category as Category,
      subjects: row.subjects,
    });
    const output = await runPipeline(request, {
      // Each analysis keeps the data mode it was created with (demo seeds are always sample).
      dataMode: row.data_mode as DataMode,
      stepDelayMs,
      onStep: (step, progress) => markProgress(row.id, Math.min(progress, 99), step.label),
      onSourceProgress: (detail) => markProgressDetail(row.id, detail),
    });
    await persistResult(row.id, row.conversation_id, output);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[worker] analysis ${row.id} failed:`, message);
    await markFailed(row.id, message).catch(() => undefined);
  }
}

async function tick(): Promise<void> {
  if (busy || stopped) return;
  busy = true;
  try {
    // Drain the queue, one analysis at a time.
    for (let row = await claimNext(); row && !stopped; row = await claimNext()) {
      await processAnalysis(row);
    }
  } catch (err) {
    console.error('[worker] tick error:', (err as Error).message);
  } finally {
    busy = false;
  }
}

export async function startWorker(): Promise<void> {
  // Anything left "processing" by a previous crash/restart goes back to the queue.
  const { rowCount } = await pool.query(
    `UPDATE analyses SET status = 'queued', progress = 0, current_step = 'Queued' WHERE status = 'processing'`,
  );
  if (rowCount) console.log(`[worker] requeued ${rowCount} interrupted analyses`);
  stopped = false;
  timer = setInterval(() => void tick(), config.workerPollIntervalMs);
  void tick();
  console.log(`[worker] started (poll ${config.workerPollIntervalMs} ms, step delay ${config.mockStepDelayMs} ms)`);
}

export function stopWorker(): void {
  stopped = true;
  if (timer) clearInterval(timer);
  timer = null;
}

// Optional demo conversations built from SAMPLE (synthetic, labeled) data, for UI development.
// Not seeded automatically: run `npm run db:seed:sample` or use Settings → "Load sample demos".

import { pool } from './pool.js';
import { createConversation, addQuestion } from '../services/analysisService.js';
import type { AnalysisRow } from '../services/mappers.js';
import { processAnalysis } from '../worker/analysisWorker.js';

const DEMO_CONVERSATIONS: string[][] = [
  ['Is Queen of Tears worth watching?', 'What are the most common complaints about it?'],
  ['Compare public opinions about two coffee shops'],
  ['Apa pendapat orang tentang laptop gaming murah?'],
];

async function processNow(analysisId: string): Promise<void> {
  const { rows } = await pool.query<AnalysisRow>(
    `UPDATE analyses SET status = 'processing', started_at = now() WHERE id = $1 AND status = 'queued' RETURNING *`,
    [analysisId],
  );
  // If a running worker already claimed it, it will finish it.
  if (rows[0]) await processAnalysis(rows[0], 0);
}

export async function seedDemoData(): Promise<number> {
  let count = 0;
  for (const [first, ...followUps] of DEMO_CONVERSATIONS) {
    const created = await createConversation(first, 'sample');
    await processNow(created.analysis.id);
    count++;
    for (const question of followUps) {
      const next = await addQuestion(created.conversation.id, question, 'sample');
      await processNow(next.analysis.id);
      count++;
    }
  }
  return count;
}

/** Remove every conversation (and, by cascade, analyses, reviews, messages) then re-seed demos. */
export async function resetDemoData(): Promise<void> {
  await pool.query('DELETE FROM conversations');
  await seedDemoData();
}

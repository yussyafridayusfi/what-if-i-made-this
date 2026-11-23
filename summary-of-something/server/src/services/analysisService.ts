import type {
  Analysis,
  DataMode,
  ProgressDetail,
  AnalysisSummary,
  AppSettings,
  Category,
  ConversationDetail,
  CreateConversationResponse,
  HistoryItem,
  ReviewPage,
} from '@insightly/shared';
import { config } from '../config.js';
import { pool, withTransaction, type Queryable } from '../db/pool.js';
import { buildRequest, isPronounSubject, type PipelineOutput } from '../research/pipeline.js';
import {
  mapAnalysis,
  mapAnalysisSummary,
  mapConversation,
  mapMessage,
  mapReview,
  type AnalysisRow,
  type ConversationRow,
  type MessageRow,
  type ReviewRow,
} from './mappers.js';
import { getSettings } from './settingsService.js';

export class NotFoundError extends Error {
  status = 404;
}

function titleFrom(question: string): string {
  const oneLine = question.replace(/\s+/g, ' ').trim();
  return oneLine.length > 80 ? `${oneLine.slice(0, 77)}…` : oneLine;
}

async function insertQuestion(
  db: Queryable,
  conversationId: string,
  question: string,
  settings: AppSettings,
  dataMode: DataMode,
): Promise<{ message: MessageRow; analysis: AnalysisRow }> {
  let request = buildRequest(question, settings.answerLanguage);
  if (isPronounSubject(request.subjects)) {
    // Follow-up like "What are the complaints about it?" → reuse the previous subject.
    const { rows: previous } = await db.query<Pick<AnalysisRow, 'category' | 'subjects'>>(
      'SELECT category, subjects FROM analyses WHERE conversation_id = $1 ORDER BY created_at DESC LIMIT 1',
      [conversationId],
    );
    if (previous[0]) {
      request = buildRequest(question, settings.answerLanguage, {
        category: previous[0].category as Category,
        subjects: previous[0].subjects,
      });
    }
  }
  const { rows: analysisRows } = await db.query<AnalysisRow>(
    `INSERT INTO analyses (conversation_id, question, category, subjects, data_mode, answer_language, current_step)
     VALUES ($1, $2, $3, $4, $5, $6, 'Queued')
     RETURNING *`,
    [conversationId, question, request.category, request.subjects, dataMode, settings.answerLanguage],
  );
  const analysis = analysisRows[0];
  const { rows: messageRows } = await db.query<MessageRow>(
    `INSERT INTO messages (conversation_id, role, content, analysis_id) VALUES ($1, 'user', $2, $3) RETURNING *`,
    [conversationId, question, analysis.id],
  );
  await db.query('UPDATE conversations SET updated_at = now() WHERE id = $1', [conversationId]);
  return { message: messageRows[0], analysis };
}

export async function createConversation(
  question: string,
  dataMode: DataMode = config.dataMode,
): Promise<CreateConversationResponse> {
  const settings = await getSettings();
  return withTransaction(async (client) => {
    const { rows } = await client.query<ConversationRow>(
      'INSERT INTO conversations (title) VALUES ($1) RETURNING *',
      [titleFrom(question)],
    );
    const conversation = rows[0];
    const { message, analysis } = await insertQuestion(client, conversation.id, question, settings, dataMode);
    return {
      conversation: mapConversation(conversation),
      message: mapMessage(message),
      analysis: mapAnalysisSummary(analysis),
    };
  });
}

export async function addQuestion(
  conversationId: string,
  question: string,
  dataMode: DataMode = config.dataMode,
): Promise<CreateConversationResponse> {
  const settings = await getSettings();
  return withTransaction(async (client) => {
    const { rows } = await client.query<ConversationRow>('SELECT * FROM conversations WHERE id = $1 FOR UPDATE', [conversationId]);
    if (rows.length === 0) throw new NotFoundError('Conversation not found');
    const { message, analysis } = await insertQuestion(client, conversationId, question, settings, dataMode);
    return {
      conversation: mapConversation(rows[0]),
      message: mapMessage(message),
      analysis: mapAnalysisSummary(analysis),
    };
  });
}

export async function getConversationDetail(id: string): Promise<ConversationDetail> {
  const { rows } = await pool.query<ConversationRow>('SELECT * FROM conversations WHERE id = $1', [id]);
  if (rows.length === 0) throw new NotFoundError('Conversation not found');
  const [messages, analyses] = await Promise.all([
    pool.query<MessageRow>('SELECT * FROM messages WHERE conversation_id = $1 ORDER BY created_at, id', [id]),
    pool.query<AnalysisRow>('SELECT * FROM analyses WHERE conversation_id = $1 ORDER BY created_at', [id]),
  ]);
  return {
    conversation: mapConversation(rows[0]),
    messages: messages.rows.map(mapMessage),
    analyses: analyses.rows.map(mapAnalysis),
  };
}

export async function getAnalysis(id: string): Promise<Analysis> {
  const { rows } = await pool.query<AnalysisRow>('SELECT * FROM analyses WHERE id = $1', [id]);
  if (rows.length === 0) throw new NotFoundError('Analysis not found');
  return mapAnalysis(rows[0]);
}

export async function retryAnalysis(id: string): Promise<AnalysisSummary> {
  const { rows } = await pool.query<AnalysisRow>(
    `UPDATE analyses
        SET status = 'queued', progress = 0, current_step = 'Queued', error = NULL, started_at = NULL, completed_at = NULL,
            progress_detail = NULL
      WHERE id = $1 AND status = 'failed'
      RETURNING *`,
    [id],
  );
  if (rows.length === 0) {
    await getAnalysis(id); // throws 404 if missing
    throw Object.assign(new Error('Only failed analyses can be retried'), { status: 409 });
  }
  return mapAnalysisSummary(rows[0]);
}

export interface ReviewQuery {
  sentiment?: string;
  language?: string;
  contentType?: string;
  source?: string;
  subject?: string;
  q?: string;
  sort?: 'newest' | 'oldest' | 'rating_high' | 'rating_low';
  page?: number;
  pageSize?: number;
}

const SORTS: Record<NonNullable<ReviewQuery['sort']>, string> = {
  newest: 'r.published_at DESC NULLS LAST, r.id',
  oldest: 'r.published_at ASC NULLS LAST, r.id',
  rating_high: 'r.rating DESC NULLS LAST, r.published_at DESC NULLS LAST, r.id',
  rating_low: 'r.rating ASC NULLS LAST, r.published_at DESC NULLS LAST, r.id',
};

export async function getReviews(analysisId: string, query: ReviewQuery): Promise<ReviewPage> {
  await getAnalysis(analysisId);
  const page = Math.max(1, query.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
  const where: string[] = ['r.analysis_id = $1'];
  const params: unknown[] = [analysisId];
  const add = (clause: string, value: unknown) => {
    params.push(value);
    where.push(clause.replace('?', `$${params.length}`));
  };
  if (query.sentiment) add('r.sentiment = ?', query.sentiment);
  if (query.language) add('r.language = ?', query.language);
  if (query.contentType) add('r.content_type = ?', query.contentType);
  if (query.source) add('r.source_id = ?', query.source);
  if (query.subject) add('r.subject = ?', query.subject);
  if (query.q) add('r.content ILIKE ?', `%${query.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const whereSql = where.join(' AND ');
  const order = SORTS[query.sort ?? 'newest'] ?? SORTS.newest;

  const [count, items, sources] = await Promise.all([
    pool.query<{ total: string }>(`SELECT count(*) AS total FROM reviews r WHERE ${whereSql}`, params),
    pool.query<ReviewRow>(
      `SELECT r.*, s.name AS source_name, s.kind AS source_kind
         FROM reviews r JOIN sources s ON s.id = r.source_id
        WHERE ${whereSql}
        ORDER BY ${order}
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      params,
    ),
    pool.query<{ id: string; name: string }>(
      'SELECT id, name FROM sources WHERE analysis_id = $1 AND record_count > 0 ORDER BY name',
      [analysisId],
    ),
  ]);

  return {
    items: items.rows.map(mapReview),
    total: Number(count.rows[0].total),
    page,
    pageSize,
    sources: sources.rows,
  };
}

export async function listHistory(search?: string): Promise<HistoryItem[]> {
  const params: unknown[] = [];
  let filter = '';
  if (search && search.trim()) {
    params.push(`%${search.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
    filter = `WHERE c.title ILIKE $1 OR EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id AND m.content ILIKE $1)`;
  }
  const { rows } = await pool.query<ConversationRow & { message_count: string; latest: AnalysisRow | null }>(
    `SELECT c.*,
            (SELECT count(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
            (SELECT to_jsonb(a) - 'result' FROM analyses a WHERE a.conversation_id = c.id ORDER BY a.created_at DESC LIMIT 1) AS latest
       FROM conversations c
       ${filter}
      ORDER BY c.updated_at DESC
      LIMIT 200`,
    params,
  );
  return rows.map((r) => ({
    conversation: mapConversation(r),
    messageCount: Number(r.message_count),
    latestAnalysis: r.latest ? mapAnalysisSummary({ ...r.latest, result: null }) : null,
  }));
}

export async function deleteConversation(id: string): Promise<void> {
  const { rowCount } = await pool.query('DELETE FROM conversations WHERE id = $1', [id]);
  if (!rowCount) throw new NotFoundError('Conversation not found');
}

// ---------------------------------------------------------------------------
// Worker-side persistence

export async function markProgress(id: string, progress: number, step: string): Promise<void> {
  await pool.query('UPDATE analyses SET progress = $2, current_step = $3 WHERE id = $1', [id, progress, step]);
}

export async function markProgressDetail(id: string, detail: ProgressDetail): Promise<void> {
  await pool.query('UPDATE analyses SET progress_detail = $2 WHERE id = $1', [id, JSON.stringify(detail)]);
}

export async function markFailed(id: string, message: string): Promise<void> {
  await pool.query(
    `UPDATE analyses SET status = 'failed', error = $2, current_step = 'Failed', completed_at = now() WHERE id = $1`,
    [id, message],
  );
}

const REVIEW_COLUMNS = [
  'analysis_id', 'source_id', 'subject', 'author', 'title', 'content', 'content_type', 'external_id', 'language',
  'sentiment', 'sentiment_score', 'rating', 'rating_scale', 'published_at', 'collected_at', 'original_url', 'topics',
  'content_hash', 'is_sample',
];

export async function persistResult(analysisId: string, conversationId: string, output: PipelineOutput): Promise<void> {
  await withTransaction(async (client) => {
    // Re-running (e.g. after a crash) replaces any partial data.
    await client.query('DELETE FROM sources WHERE analysis_id = $1', [analysisId]);

    for (const s of output.sources) {
      await client.query(
        `INSERT INTO sources (id, analysis_id, connector_id, name, kind, homepage, access_method, url, is_sample,
                              status, status_reason, record_count, collected_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          s.id, analysisId, s.connectorId, s.name, s.kind, s.homepage, s.accessMethod, s.url, s.isSample,
          s.status, s.statusReason, s.recordCount, s.collectedAt,
        ],
      );
    }

    const chunkSize = 200;
    for (let i = 0; i < output.reviews.length; i += chunkSize) {
      const chunk = output.reviews.slice(i, i + chunkSize);
      const params: unknown[] = [];
      const tuples = chunk.map((r) => {
        const values = [
          analysisId, r.sourceId, r.subject, r.author, r.title, r.content, r.contentType, r.externalId, r.language,
          r.sentiment, r.sentimentScore, r.rating, r.ratingScale, r.publishedAt, r.collectedAt, r.originalUrl, r.topics,
          r.contentHash, r.isSample,
        ];
        const placeholders = values.map((v) => {
          params.push(v);
          return `$${params.length}`;
        });
        return `(${placeholders.join(', ')})`;
      });
      await client.query(
        `INSERT INTO reviews (${REVIEW_COLUMNS.join(', ')}) VALUES ${tuples.join(', ')} ON CONFLICT (analysis_id, content_hash) DO NOTHING`,
        params,
      );
    }

    await client.query(
      `UPDATE analyses
          SET status = 'completed', progress = 100, current_step = 'Completed', result = $2, completed_at = now(), error = NULL
        WHERE id = $1`,
      [analysisId, JSON.stringify(output.result)],
    );

    const a = output.result.answer;
    const label = output.result.isSample ? (a.language === 'id' ? '[Data contoh] ' : '[Sample data] ') : '';
    // (Real results carry no label; their sources are listed on the analysis page.)
    await client.query(
      `INSERT INTO messages (conversation_id, role, content, analysis_id) VALUES ($1, 'assistant', $2, $3)`,
      [conversationId, `${label}${a.verdict}. ${a.directAnswer}`, analysisId],
    );
    await client.query('UPDATE conversations SET updated_at = now() WHERE id = $1', [conversationId]);
  });
}

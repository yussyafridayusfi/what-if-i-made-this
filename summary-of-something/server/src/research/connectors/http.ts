// Small HTTP helper for connectors: identifying User-Agent, timeouts via the caller's
// AbortSignal, a per-host minimum interval between requests, and key-free URLs for logs/storage.

import { config } from '../../config.js';

export class HttpError extends Error {
  constructor(
    message: string,
    public status: number,
    public body?: string,
  ) {
    super(message);
  }
}

const SECRET_PARAMS = /([?&](?:key|api_key|access_token|token|client_secret)=)[^&]*/gi;

/** Remove credentials from a URL before logging or storing it. */
export function redactUrl(url: string): string {
  return url.replace(SECRET_PARAMS, '$1REDACTED');
}

/** Remove credential query params entirely (for URLs shown to users). */
export function publicUrl(url: string): string {
  try {
    const u = new URL(url);
    for (const p of ['key', 'api_key', 'access_token', 'token', 'client_secret']) u.searchParams.delete(p);
    return u.toString();
  } catch {
    return redactUrl(url);
  }
}

const lastRequestAt = new Map<string, number>();
const MIN_INTERVAL_MS = 250;

async function throttle(url: string): Promise<void> {
  let host = 'unknown';
  try {
    host = new URL(url).host;
  } catch {
    /* ignore */
  }
  const now = Date.now();
  const wait = (lastRequestAt.get(host) ?? 0) + MIN_INTERVAL_MS - now;
  lastRequestAt.set(host, Math.max(now, now + wait));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

export interface RequestOptions {
  fetch: typeof fetch;
  signal: AbortSignal;
  headers?: Record<string, string>;
  method?: string;
  body?: string;
}

export async function requestJson<T>(url: string, options: RequestOptions): Promise<T> {
  await throttle(url);
  const res = await options.fetch(url, {
    method: options.method ?? 'GET',
    body: options.body,
    signal: options.signal,
    headers: { 'User-Agent': config.userAgent, Accept: 'application/json', ...(options.headers ?? {}) },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new HttpError(`HTTP ${res.status} from ${redactUrl(url)}`, res.status, text.slice(0, 500));
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new HttpError(`Invalid JSON from ${redactUrl(url)}`, res.status);
  }
}

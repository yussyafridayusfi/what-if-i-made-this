import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, api } from '../services/api.js';

const fetchMock = vi.fn();

function jsonResponse(status, payload, headers = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'content-type': 'application/json', ...headers }),
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  };
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

describe('api client', () => {
  it('unwraps the { data, meta } envelope on success', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: { authenticated: true }, meta: {} }));
    const result = await api.authStatus();
    expect(result).toEqual({ authenticated: true });
    const [, options] = fetchMock.mock.calls[0];
    expect(options.credentials).toBe('same-origin');
    expect(options.headers.Accept).toBe('application/json');
  });

  it('sends JSON bodies to mutation endpoints', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: { authenticated: true }, meta: {} }));
    await api.login('secret-token');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ token: 'secret-token' });
    expect(options.headers['Content-Type']).toBe('application/json');
  });

  it('throws an ApiError carrying the server code and message', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse(403, {
        error: { code: 'FORBIDDEN', message: 'Origin not allowed' },
        meta: { requestId: 'req-1' },
      }),
    );
    const error = await api.logout().catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.requestId).toBe('req-1');
  });

  it('announces unauthorized responses so the app can drop the session', async () => {
    const listener = vi.fn();
    window.addEventListener('gtc:unauthorized', listener);
    try {
      fetchMock.mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in again' }, meta: {} }),
      );
      await api.dashboard().catch(() => {});
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener('gtc:unauthorized', listener);
    }
  });

  it('does not dispatch unauthorized for failed login attempts', async () => {
    const listener = vi.fn();
    window.addEventListener('gtc:unauthorized', listener);
    try {
      fetchMock.mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'UNAUTHORIZED', message: 'Wrong token' }, meta: {} }),
      );
      await api.login('bad-token').catch(() => {});
      expect(listener).not.toHaveBeenCalled();
    } finally {
      window.removeEventListener('gtc:unauthorized', listener);
    }
  });

  it('maps a network failure to a helpful ApiError', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network down'));
    const error = await api.dashboard().catch((caught) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('NETWORK_ERROR');
  });

  it('returns null payloads without crashing on empty success envelopes', async () => {
    // A 200 response whose body has no `data` key passes straight through.
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { meta: {} }));
    const result = await api.authStatus();
    expect(result).toEqual({ meta: {} });
  });

  it('sends multi-part form data for uploads', async () => {
    const { batchPreview } = api;
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { data: { totalRows: 1 }, meta: {} }));
    const file = new File(['phone\n0812'], 'numbers.csv', { type: 'text/csv' });
    await batchPreview(file);
    const [, options] = fetchMock.mock.calls[0];
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.headers['Content-Type']).toBeUndefined();
  });
});

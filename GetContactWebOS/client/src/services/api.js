const API_BASE = '/api';

export class ApiError extends Error {
  constructor(message, { status, code, details, requestId } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code || 'REQUEST_FAILED';
    this.details = details || null;
    this.requestId = requestId || null;
  }
}

async function request(path, options = {}) {
  const { method = 'GET', body, formData, signal, headers = {} } = options;
  const requestHeaders = { Accept: 'application/json', ...headers };
  let payload;

  if (formData) {
    payload = formData;
  } else if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'same-origin',
      headers: requestHeaders,
      body: payload,
      signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('The local server could not be reached. Check that npm run dev is still running.', {
      code: 'NETWORK_ERROR',
      status: 0,
    });
  }

  const contentType = response.headers.get('content-type') || '';
  let data = null;
  if (contentType.includes('application/json')) {
    data = await response.json().catch(() => null);
  } else {
    data = await response.text().catch(() => null);
  }

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith('/auth/login')) {
      window.dispatchEvent(new CustomEvent('gtc:unauthorized'));
    }
    const error = data?.error;
    throw new ApiError(error?.message || `Request failed with HTTP ${response.status}.`, {
      status: response.status,
      code: error?.code,
      details: error?.details,
      requestId: data?.meta?.requestId,
    });
  }

  return data && Object.prototype.hasOwnProperty.call(data, 'data') ? data.data : data;
}

export const api = {
  authStatus: () => request('/auth/status'),
  login: (token) => request('/auth/login', { method: 'POST', body: { token } }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  health: () => request('/health'),
  dashboard: () => request('/dashboard'),
  settings: () => request('/settings'),

  accounts: () => request('/accounts'),
  addAccount: (payload) => request('/accounts', { method: 'POST', body: payload }),
  activateAccount: (name) => request(`/accounts/${encodeURIComponent(name)}/activate`, { method: 'POST' }),
  removeAccount: (name) => request(`/accounts/${encodeURIComponent(name)}`, { method: 'DELETE' }),

  lookupProfile: (payload, signal) => request('/lookup/profile', { method: 'POST', body: payload, signal }),
  lookupTags: (payload, signal) => request('/lookup/tags', { method: 'POST', body: payload, signal }),
  quota: ({ account, force = false } = {}) => {
    const params = new URLSearchParams();
    if (account) params.set('account', account);
    if (force) params.set('force', 'true');
    const query = params.toString();
    return request(`/quota${query ? `?${query}` : ''}`);
  },

  captchaStart: (payload = {}) => request('/captcha/start', { method: 'POST', body: payload }),
  captchaVerify: (payload) => request('/captcha/verify', { method: 'POST', body: payload }),

  batchPreview: (file) => {
    const formData = new FormData();
    formData.append('file', file);
    return request('/batch/preview', { method: 'POST', formData });
  },
  batchStart: ({ file, type, delayMs, confirmed, account }) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    formData.append('delayMs', String(delayMs));
    formData.append('confirmed', confirmed ? 'true' : 'false');
    if (account) formData.append('account', account);
    return request('/batch', { method: 'POST', formData });
  },
  batchJob: (id) => request(`/batch/${encodeURIComponent(id)}`),
  batchCancel: (id) => request(`/batch/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),

  history: () => request('/history'),
  historyEntry: (id) => request(`/history/${encodeURIComponent(id)}`),
  deleteHistory: (id) => request(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  clearHistory: () => request('/history?confirm=true', { method: 'DELETE' }),

  registrationStart: (payload) => request('/registration', { method: 'POST', body: payload }),
  registrationActive: () => request('/registration/active'),
  registrationGet: (id) => request(`/registration/${encodeURIComponent(id)}`),
  registrationConfirm: (id) => request(`/registration/${encodeURIComponent(id)}/confirm`, { method: 'POST' }),
  registrationCancel: (id) => request(`/registration/${encodeURIComponent(id)}/cancel`, { method: 'POST' }),
};

import { bridgeErrorToApiError } from './pythonBridge.js';

export class QuotaService {
  constructor({ python, ttlMs = 20000 }) {
    this.python = python;
    this.ttlMs = ttlMs;
    this.cache = new Map();
  }

  async get({ account, force = false } = {}) {
    const key = account || '__active__';
    const cached = this.cache.get(key);
    if (!force && cached && Date.now() - cached.at < this.ttlMs) {
      return cached.value;
    }
    try {
      const value = await this.python.quota({ account });
      this.cache.set(key, { at: Date.now(), value });
      return value;
    } catch (error) {
      throw bridgeErrorToApiError(error);
    }
  }

  invalidate() {
    this.cache.clear();
  }
}

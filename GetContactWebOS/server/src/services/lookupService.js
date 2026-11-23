import { bridgeErrorToApiError } from './pythonBridge.js';
import { maskPhone } from '../utils/phone.js';

export class LookupService {
  constructor({ python, history, quotaService }) {
    this.python = python;
    this.history = history;
    this.quotaService = quotaService;
  }

  async lookup({ phone, type = 'profile', account }) {
    const startedAt = new Date().toISOString();
    const operationType = type === 'tags' ? 'tags' : 'profile';
    try {
      const result = await this.python.lookup({ phone, type: operationType, account });
      const tagCount = result.tagCount ?? result.tags?.length ?? 0;
      let historyId = null;
      try {
        const summary = await this.history.create({
          type: operationType,
          status: 'success',
          startedAt,
          account: result.account || account || null,
          target: {
            phoneMasked: maskPhone(result.phone || phone),
            phone: result.phone || phone,
          },
          summary: {
            displayName: result.profile?.displayName || null,
            tagCount,
            hasData: Boolean(result.hasData),
          },
          result,
        });
        historyId = summary.id;
      } catch {
        // A local history write failure must not discard a successful lookup.
      }
      this.quotaService?.invalidate();
      return { ...result, historyId };
    } catch (error) {
      const apiError = bridgeErrorToApiError(error);
      try {
        await this.history.create({
          type: operationType,
          status: 'error',
          startedAt,
          account: account || null,
          target: {
            phoneMasked: maskPhone(phone),
            phone: null,
          },
          summary: { error: apiError.message },
          result: null,
        });
      } catch {
        // History is best-effort.
      }
      throw apiError;
    }
  }
}

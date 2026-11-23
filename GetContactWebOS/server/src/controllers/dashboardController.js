import { asyncHandler } from '../utils/asyncHandler.js';

export function createDashboardController({ accounts, quota, history, integration, config }) {
  return {
    get: asyncHandler(async (_req, res) => {
      let accountData = { accounts: [], active: null };
      let accountError = null;
      try {
        accountData = await accounts.list();
      } catch (error) {
        accountError = error.message;
      }

      let quotaData = null;
      let quotaError = null;
      if (accountData.active) {
        try {
          quotaData = await quota.get({ account: accountData.active });
        } catch (error) {
          quotaError = error.message;
        }
      }

      const [recent, integrationStatus] = await Promise.all([
        history.list({ limit: 8 }),
        integration.status(),
      ]);

      res.ok({
        accounts: {
          total: accountData.accounts.length,
          active: accountData.active,
          activeDetails: accountData.accounts.find((account) => account.active) || null,
          error: accountError,
        },
        quota: quotaData,
        quotaError,
        recent,
        integration: integrationStatus,
        limits: {
          batchRows: config.batch.maxRows,
          batchMinDelayMs: config.batch.minDelayMs,
        },
      });
    }),
  };
}

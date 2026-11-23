export function createSettingsController({ config }) {
  return {
    get: (_req, res) => {
      res.ok({
        version: '1.0.0',
        environment: config.env,
        batch: {
          maxRows: config.batch.maxRows,
          maxFileBytes: config.batch.maxFileBytes,
          minDelayMs: config.batch.minDelayMs,
          maxDelayMs: config.batch.maxDelayMs,
        },
        retentionDays: config.retentionDays,
        maxHistoryEntries: config.maxHistoryEntries,
        captchaMaxAttempts: config.captchaMaxAttempts,
        registrationTimeoutMs: config.registrationTimeoutMs,
        autoRetry: false,
        storage: 'local filesystem',
        disclaimer:
          'GetContact WebOS is an independent local interface for a research CLI. It is not affiliated with GetContact. Use only numbers and accounts you are authorized to access.',
      });
    },
  };
}

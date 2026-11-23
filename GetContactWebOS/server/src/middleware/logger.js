export function requestLogger(config) {
  return function logRequest(req, res, next) {
    if (config.isTest || config.logLevel === 'silent') return next();
    const startedAt = process.hrtime.bigint();
    res.on('finish', () => {
      const elapsedMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      // Deliberately log only method, route path, status, and timing. Never log
      // bodies, query strings, cookies, headers, phone numbers, or tokens.
      console.log(
        `${new Date().toISOString()} ${req.method} ${req.path} ${res.statusCode} ${elapsedMs.toFixed(1)}ms ${req.id}`,
      );
    });
    next();
  };
}

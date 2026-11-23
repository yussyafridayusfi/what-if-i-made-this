import { rateLimit } from 'express-rate-limit';
import { ApiError } from '../utils/ApiError.js';

function limiter(config, options) {
  return rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.isTest,
    handler: (_req, _res, next) => {
      next(ApiError.tooManyRequests(options.message));
    },
    ...options,
  });
}

export function createRateLimits(config) {
  return {
    login: limiter(config, {
      windowMs: 15 * 60 * 1000,
      limit: 10,
      message: 'Too many sign-in attempts. Wait a few minutes and try again.',
    }),
    global: limiter(config, {
      windowMs: 15 * 60 * 1000,
      limit: 3000,
      message: 'This local server is receiving too many requests. Slow down and try again.',
    }),
    operations: limiter(config, {
      windowMs: 60 * 1000,
      limit: 60,
      message: 'Too many lookup operations in one minute. Slow down to respect the upstream service.',
    }),
    captcha: limiter(config, {
      windowMs: 60 * 1000,
      limit: 20,
      message: 'Too many CAPTCHA actions. Wait before trying again.',
    }),
    registration: limiter(config, {
      windowMs: 60 * 60 * 1000,
      limit: 10,
      message: 'Too many registration attempts. Wait before starting another.',
    }),
  };
}

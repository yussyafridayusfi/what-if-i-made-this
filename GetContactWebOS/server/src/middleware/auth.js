import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';

function digest(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

export function tokensMatch(input, expected) {
  const inputDigest = digest(input);
  const expectedDigest = digest(expected);
  return crypto.timingSafeEqual(inputDigest, expectedDigest);
}

export function requireAuth(req, _res, next) {
  if (req.session?.authenticated === true) return next();
  next(ApiError.unauthorized('Sign in to use this local workspace.'));
}

export function requireSameOrigin(config) {
  return function originCheck(req, _res, next) {
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (!origin) return next();
    if (config.allowedOrigins.includes(origin) || config.isTest) return next();
    next(ApiError.forbidden('The request origin is not allowed by this local server.'));
  };
}

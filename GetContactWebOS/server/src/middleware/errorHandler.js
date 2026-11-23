import multer from 'multer';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';

function normalizeError(error) {
  if (error instanceof ApiError) return error;
  if (error instanceof ZodError) {
    return ApiError.badRequest(
      'VALIDATION_ERROR',
      'Some fields need attention.',
      error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    );
  }
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return ApiError.badRequest('FILE_TOO_LARGE', 'The uploaded file is too large.');
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return ApiError.badRequest('UNEXPECTED_FILE', 'Upload one CSV file in the "file" field.');
    }
    return ApiError.badRequest('UPLOAD_ERROR', 'The upload could not be processed.');
  }
  if (error?.type === 'entity.parse.failed') {
    return ApiError.badRequest('INVALID_JSON', 'The request body was not valid JSON.');
  }
  if (error?.type === 'entity.too.large') {
    return ApiError.badRequest('BODY_TOO_LARGE', 'The request body is too large.');
  }
  return new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`No API route matches ${req.method} ${req.path}.`));
}

export function errorHandler(config) {
  return function handleError(error, req, res, _next) {
    const normalized = normalizeError(error);
    if (normalized.statusCode >= 500 && !config.isTest) {
      // Only the error class and request id are logged. Messages and bodies may
      // contain personal data or service responses.
      console.error(
        `${new Date().toISOString()} ERROR ${normalized.code} ${req.method} ${req.path} ${req.id}`,
      );
    }
    if (res.headersSent) return;
    res.status(normalized.statusCode).json({
      error: {
        code: normalized.code,
        message: normalized.message,
        ...(normalized.details ? { details: normalized.details } : {}),
      },
      meta: { requestId: req.id || null },
    });
  };
}

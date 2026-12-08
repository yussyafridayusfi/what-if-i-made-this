export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

// Other users' records are reported as missing, never as forbidden, so ids can't be probed.
export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const unauthorized = (message = 'Please sign in') => new HttpError(401, message);
export const conflict = (message) => new HttpError(409, message);
export const badRequest = (message, details) => new HttpError(400, message, details);

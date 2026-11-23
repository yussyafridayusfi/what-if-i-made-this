import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { tokensMatch } from '../middleware/auth.js';
import { loginSchema } from '../validators/schemas.js';

export function createAuthController({ config }) {
  return {
    status: (req, res) => {
      res.ok({
        authenticated: req.session?.authenticated === true,
        loginAt: req.session?.loginAt || null,
      });
    },

    login: asyncHandler(async (req, res) => {
      const { token } = loginSchema.parse(req.body);
      if (!tokensMatch(token, config.accessToken)) {
        throw ApiError.unauthorized('That access token is not correct.');
      }
      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => (error ? reject(error) : resolve()));
      });
      req.session.authenticated = true;
      req.session.loginAt = new Date().toISOString();
      await new Promise((resolve, reject) => {
        req.session.save((error) => (error ? reject(error) : resolve()));
      });
      res.ok({ authenticated: true, loginAt: req.session.loginAt });
    }),

    logout: asyncHandler(async (req, res) => {
      await new Promise((resolve, reject) => {
        req.session.destroy((error) => (error ? reject(error) : resolve()));
      });
      res.clearCookie(config.sessionCookieName);
      res.ok({ authenticated: false });
    }),
  };
}

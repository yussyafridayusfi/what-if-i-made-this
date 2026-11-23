import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import session from 'express-session';
import helmet from 'helmet';
import multer from 'multer';
import { config as defaultConfig } from './config.js';
import { createServices } from './services/index.js';
import { createAuthController } from './controllers/authController.js';
import { createAccountController } from './controllers/accountController.js';
import { createLookupController } from './controllers/lookupController.js';
import { createQuotaController } from './controllers/quotaController.js';
import { createCaptchaController } from './controllers/captchaController.js';
import { createBatchController } from './controllers/batchController.js';
import { createHistoryController } from './controllers/historyController.js';
import { createRegistrationController } from './controllers/registrationController.js';
import { createDashboardController } from './controllers/dashboardController.js';
import { createSettingsController } from './controllers/settingsController.js';
import { createApiRouter } from './routes/index.js';
import { requireAuth, requireSameOrigin } from './middleware/auth.js';
import { responseHelpers } from './middleware/response.js';
import { requestId } from './middleware/requestId.js';
import { requestLogger } from './middleware/logger.js';
import { createRateLimits } from './middleware/rateLimits.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { ApiError } from './utils/ApiError.js';

function createUpload(config) {
  return multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.batch.maxFileBytes,
      files: 1,
      fields: 15,
      parts: 20,
    },
    fileFilter: (_req, file, callback) => {
      const extension = path.extname(file.originalname || '').toLowerCase();
      if (extension !== '.csv') {
        callback(ApiError.badRequest('INVALID_FILE_TYPE', 'Only .csv files are accepted.'));
        return;
      }
      callback(null, true);
    },
  });
}

export async function createApp(options = {}) {
  const config = options.config || defaultConfig;
  const services = createServices(config, options.services || {});
  if (services.history?.init) {
    await services.history.init();
  }

  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              imgSrc: ["'self'", 'data:'],
              connectSrc: ["'self'"],
              fontSrc: ["'self'"],
              objectSrc: ["'none'"],
              baseUri: ["'self'"],
              formAction: ["'self'"],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'no-referrer' },
    }),
  );
  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(requestId);
  app.use(requestLogger(config));
  app.use(responseHelpers);
  app.use(requireSameOrigin(config));
  app.use(express.json({ limit: '128kb', type: ['application/json'] }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  app.use(
    session({
      name: config.sessionCookieName,
      secret: config.sessionSecret,
      resave: false,
      saveUninitialized: false,
      store: new session.MemoryStore(),
      cookie: {
        httpOnly: true,
        sameSite: 'strict',
        secure: config.isProduction,
        maxAge: 8 * 60 * 60 * 1000,
        path: '/',
      },
    }),
  );

  const limits = createRateLimits(config);
  const controllers = {
    auth: createAuthController({ config }),
    accounts: createAccountController({ accounts: services.accounts, history: services.history }),
    lookup: createLookupController({ lookups: services.lookups }),
    quota: createQuotaController({ quota: services.quota }),
    captcha: createCaptchaController({ captcha: services.captcha }),
    batch: createBatchController({ batch: services.batch }),
    history: createHistoryController({ history: services.history }),
    registration: createRegistrationController({ registration: services.registration }),
    dashboard: createDashboardController({
      accounts: services.accounts,
      quota: services.quota,
      history: services.history,
      integration: services.integration,
      config,
    }),
    settings: createSettingsController({ config }),
  };

  const api = createApiRouter({
    controllers,
    limits,
    upload: createUpload(config),
    requireAuth,
  });
  app.use('/api', limits.global, api);
  app.use('/api', notFoundHandler);

  if (fs.existsSync(config.clientDist)) {
    app.use(express.static(config.clientDist, { index: false, maxAge: config.isProduction ? '1h' : 0 }));
    app.get('*', (req, res, next) => {
      if (req.method !== 'GET') return next();
      res.sendFile(path.join(config.clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler(config));

  app.locals.services = services;
  app.locals.config = config;
  return app;
}

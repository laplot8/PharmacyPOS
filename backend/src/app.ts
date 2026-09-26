import express, { Express, NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import mongoSanitize from 'express-mongo-sanitize';
import hpp from 'hpp';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';
import crypto from 'crypto';
import routes from './routes';
import { notFoundHandler, errorHandler } from './middleware/errorHandler';
import { env } from './config/env';
import { logger } from './config/logger';

export function createApp(): Express {
  const app = express();

  // Behind Render/any reverse proxy, trust the first hop so `req.ip` / X-Forwarded-For reflect the
  // real client — required for rate limiting and audit logging to key on the actual caller, not the
  // proxy's own address.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: env.isProd
        ? {
            directives: {
              defaultSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : false,
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );

  // Same-origin native app requests carry no Origin header and always pass; this only restricts
  // browser-based callers (e.g. a future admin web dashboard) to an explicit allowlist.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || env.corsOrigins.length === 0 || env.corsOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Strips any request key starting with `$` or containing `.` — blocks MongoDB operator injection
  // via query/body/params (e.g. `{"email": {"$ne": null}}` as a login payload).
  app.use(mongoSanitize({ replaceWith: '_' }));
  // Collapses duplicate query-string keys to the last value — blocks HTTP Parameter Pollution attacks
  // against validators that only check `typeof req.query.x === 'string'`.
  app.use(hpp());

  app.use((req: Request, _res: Response, next: NextFunction) => {
    req.id = (req.headers['x-request-id'] as string) || crypto.randomUUID();
    next();
  });

  if (env.nodeEnv !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => (req as Request).id,
        customLogLevel: (_req, res, err) => {
          if (err || res.statusCode >= 500) return 'error';
          if (res.statusCode >= 400) return 'warn';
          return 'info';
        },
      }),
    );
  }

  // Coarse global ceiling so no single client (or a misbehaving bug) can exhaust the process —
  // the per-route limiters in auth.routes.ts are the meaningful defense for sensitive endpoints,
  // this is just a backstop.
  app.use(
    rateLimit({
      windowMs: 60_000,
      max: env.globalRateLimitMax,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Too many requests. Please slow down.' },
    }),
  );

  app.use('/api/v1', routes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

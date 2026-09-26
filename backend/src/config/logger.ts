import pino from 'pino';
import { env } from './env';

/**
 * Structured logger. The redaction list is the important part: request bodies and headers routinely
 * carry passwords, OTP codes and bearer tokens, and anything that reaches a log file (or Render's
 * log stream) is effectively permanent and readable by anyone with dashboard access.
 */
export const logger = pino({
  level: env.logLevel,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'req.headers["x-api-key"]',
      'req.body.password',
      'req.body.newPassword',
      'req.body.currentPassword',
      'req.body.confirmPassword',
      'req.body.code',
      'req.body.otp',
      'req.body.refreshToken',
      'req.body.token',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.refreshToken',
      '*.accessToken',
      '*.codeHash',
      '*.apiKey',
      '*.secret',
    ],
    censor: '[REDACTED]',
  },
  transport: env.isProd
    ? undefined
    : {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
});

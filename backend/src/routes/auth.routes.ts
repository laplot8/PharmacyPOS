import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { validateBody } from '../utils/validate';
import { requireAuth } from '../middleware/auth.middleware';
import * as auth from '../controllers/auth.controller';
import * as security from '../controllers/security.controller';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

// Tighter than the general auth limiter — login is the highest-value brute-force target and also
// has its own per-account lockout (see auth.controller.ts), so this is IP-level defense-in-depth
// on top of that, not a replacement for it.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Math.min(env.authRateLimitMax, 10),
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many login attempts from this network. Please try again later.' },
});

router.post('/register', authLimiter, validateBody(auth.registerSchema), auth.register);
router.post('/login', loginLimiter, validateBody(auth.loginSchema), auth.login);
router.post('/refresh', validateBody(auth.refreshSchema), auth.refresh);
router.post('/logout', requireAuth(), validateBody(auth.logoutSchema), auth.logout);
router.get('/me', requireAuth(), auth.me);

router.post('/forgot-password', authLimiter, validateBody(auth.forgotPasswordSchema), auth.forgotPassword);
router.post('/verify-otp', authLimiter, validateBody(auth.verifyOtpSchema), auth.verifyPasswordResetOtp);
router.post('/reset-password', authLimiter, validateBody(auth.resetPasswordSchema), auth.resetPassword);
router.post('/change-password', requireAuth(), validateBody(auth.changePasswordSchema), auth.changePassword);

// Two-factor authentication (TOTP) — module 1's "optional 2FA".
router.post('/2fa/setup', requireAuth(), security.beginTwoFactorSetup);
router.post('/2fa/confirm', requireAuth(), validateBody(security.verifyTwoFactorSchema), security.confirmTwoFactorSetup);
router.post('/2fa/disable', requireAuth(), validateBody(security.verifyTwoFactorSchema), security.disableTwoFactor);

// Session management — "sign out other devices" UI in Settings → Security.
router.get('/sessions', requireAuth(), security.listMySessions);
router.post('/sessions/revoke-all', requireAuth(), security.revokeAllMySessions);

export default router;

import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { env } from '../config/env';
import { validateBody } from '../utils/validate';
import { requireAuth } from '../middleware/auth.middleware';
import * as auth from '../controllers/auth.controller';
import * as security from '../controllers/security.controller';

const router = Router();

// Own limiter per logical group — sharing a single instance across register/forgot-password/
// verify-otp/reset-password would mean exhausting one step's budget (e.g. scripted registrations)
// silently eats into an unrelated step's budget from the same IP, since express-rate-limit keys its
// counter store by IP regardless of which route hit it.
const registerLimiter = rateLimit({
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

// "Request an OTP" step — sending another code costs an email but isn't itself guessable, so it
// keeps the general auth budget.
const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.authRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again later.' },
});

// "Guess the OTP" step — verify-otp and reset-password both submit a 6-digit code for server-side
// comparison (see otp.service.ts). OtpToken already enforces OTP_MAX_ATTEMPTS per token, but this is
// IP-level defense-in-depth independent of the request-an-OTP budget above.
const otpVerifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.otpVerifyRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many verification attempts. Please try again later.' },
});

// Refresh has no per-account lockout of its own (it authenticates via possession of a refresh token,
// not a password) and its reuse-detection side effect (revoking a whole token family) can itself be
// abused as a DoS against a legitimate session if left unlimited.
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.refreshRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many token refresh attempts. Please try again later.' },
});

// Covers setup/confirm/disable together — confirm/disable both check a 6-digit TOTP code
// (1,000,000 combinations), brute-forceable within a validity window without a limiter.
const twoFactorLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: env.twoFaRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many two-factor attempts. Please try again later.' },
});

router.post('/register', registerLimiter, validateBody(auth.registerSchema), auth.register);
router.post('/login', loginLimiter, validateBody(auth.loginSchema), auth.login);
router.post('/refresh', refreshLimiter, validateBody(auth.refreshSchema), auth.refresh);
router.post('/logout', requireAuth({ requireTenant: false }), validateBody(auth.logoutSchema), auth.logout);
router.get('/me', requireAuth({ requireTenant: false }), auth.me);

router.post('/forgot-password', forgotPasswordLimiter, validateBody(auth.forgotPasswordSchema), auth.forgotPassword);
router.post('/verify-otp', otpVerifyLimiter, validateBody(auth.verifyOtpSchema), auth.verifyPasswordResetOtp);
router.post('/reset-password', otpVerifyLimiter, validateBody(auth.resetPasswordSchema), auth.resetPassword);
router.post('/change-password', requireAuth({ requireTenant: false }), validateBody(auth.changePasswordSchema), auth.changePassword);

// Two-factor authentication (TOTP) — module 1's "optional 2FA".
router.post('/2fa/setup', requireAuth({ requireTenant: false }), twoFactorLimiter, security.beginTwoFactorSetup);
router.post('/2fa/confirm', requireAuth({ requireTenant: false }), twoFactorLimiter, validateBody(security.verifyTwoFactorSchema), security.confirmTwoFactorSetup);
router.post('/2fa/disable', requireAuth({ requireTenant: false }), twoFactorLimiter, validateBody(security.verifyTwoFactorSchema), security.disableTwoFactor);

// Session management — "sign out other devices" UI in Settings → Security.
router.get('/sessions', requireAuth({ requireTenant: false }), security.listMySessions);
router.post('/sessions/revoke-all', requireAuth({ requireTenant: false }), security.revokeAllMySessions);

export default router;

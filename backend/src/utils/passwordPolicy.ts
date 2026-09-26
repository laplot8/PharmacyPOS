import { z } from 'zod';

/**
 * One password schema used by every entry point that sets a password (register, admin create-user,
 * reset-password, change-password) — see auth.controller.ts / user.controller.ts. NIST 800-63B-style:
 * length + composition, not "must rotate every 90 days" (that guidance is now considered counter-
 * productive — it pushes users toward predictable increments like `Password1` -> `Password2`).
 */
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters') // bcrypt silently truncates beyond this
  .refine((v) => /[a-z]/.test(v), 'Password must include a lowercase letter')
  .refine((v) => /[A-Z]/.test(v), 'Password must include an uppercase letter')
  .refine((v) => /[0-9]/.test(v), 'Password must include a number')
  .refine((v) => !/^(.)\1+$/.test(v), 'Password cannot be a single repeated character');

const COMMON_PASSWORDS = new Set([
  'password', 'password1', 'password123', '12345678', '123456789', 'qwerty123',
  'admin123', 'letmein1', 'welcome1', 'iloveyou', 'admin@123', 'pharmacy1',
]);

export const strongPasswordSchema = passwordSchema.refine(
  (v) => !COMMON_PASSWORDS.has(v.toLowerCase()),
  'This password is too common — choose something less guessable',
);

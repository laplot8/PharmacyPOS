import { apiRequest } from './client';
import { saveTokens, clearTokens, getRefreshToken } from './tokenStorage';
import { BackendUser, toAppUser } from './adapters';
import { AppUser } from '../types';

interface AuthResponse {
  user: BackendUser;
  accessToken: string;
  refreshToken: string;
}

export interface LoginResult {
  requiresTwoFactor: boolean;
  user?: AppUser;
}

/**
 * When the account has TOTP 2FA enabled, the backend responds `{requiresTwoFactor: true}` with no
 * tokens instead of erroring — the caller re-submits with `twoFactorCode` to complete the login.
 */
export async function login(email: string, password: string, twoFactorCode?: string): Promise<LoginResult> {
  const res = await apiRequest<AuthResponse | { requiresTwoFactor: true }>('/auth/login', {
    method: 'POST',
    body: { email, password, twoFactorCode },
    skipAuth: true,
  });

  if ('requiresTwoFactor' in res) return { requiresTwoFactor: true };

  await saveTokens(res.accessToken, res.refreshToken);
  return { requiresTwoFactor: false, user: toAppUser(res.user) };
}

export async function register(name: string, email: string, phone: string | undefined, password: string): Promise<AppUser> {
  const res = await apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: { name, email, phone, password }, skipAuth: true });
  await saveTokens(res.accessToken, res.refreshToken);
  return toAppUser(res.user);
}

export async function fetchMe(): Promise<AppUser> {
  const user = await apiRequest<BackendUser>('/auth/me');
  return toAppUser(user);
}

/** Revokes the current refresh token server-side (not just a local token wipe) before clearing storage. */
export async function logout(): Promise<void> {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: { refreshToken } });
    } catch {
      // Best-effort — even if the server call fails (offline, already-expired token), the local
      // wipe below still ends the session on this device.
    }
  }
  await clearTokens();
}

export async function forgotPassword(email: string): Promise<void> {
  await apiRequest('/auth/forgot-password', { method: 'POST', body: { email }, skipAuth: true });
}

/**
 * Backend issues a fresh one-time "reset ticket" code here (so the code the user typed can't be
 * replayed straight into reset-password) — the caller MUST use the returned `resetTicket`, not
 * the original `code`, as the `code` argument to `resetPassword()`. See backend/README.md
 * "OTP flow" for why there are two legs.
 */
export async function verifyResetOtp(email: string, code: string): Promise<string> {
  const res = await apiRequest<{ resetTicket: string }>('/auth/verify-otp', { method: 'POST', body: { email, code }, skipAuth: true });
  return res.resetTicket;
}

export async function resetPassword(email: string, code: string, newPassword: string): Promise<void> {
  await apiRequest('/auth/reset-password', { method: 'POST', body: { email, code, newPassword }, skipAuth: true });
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiRequest('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } });
}

// ---- Two-factor authentication ----------------------------------------------------------

export async function beginTwoFactorSetup(): Promise<{ secret: string; qrCodeDataUrl: string }> {
  return apiRequest('/auth/2fa/setup', { method: 'POST' });
}

export async function confirmTwoFactorSetup(code: string): Promise<void> {
  await apiRequest('/auth/2fa/confirm', { method: 'POST', body: { code } });
}

export async function disableTwoFactor(code: string): Promise<void> {
  await apiRequest('/auth/2fa/disable', { method: 'POST', body: { code } });
}

// ---- Session management ----------------------------------------------------------

export interface DeviceSession {
  _id: string;
  userAgent?: string;
  ip?: string;
  createdAt: string;
  expiresAt: string;
}

export async function listMySessions(): Promise<DeviceSession[]> {
  return apiRequest('/auth/sessions');
}

export async function revokeAllOtherSessions(): Promise<void> {
  await apiRequest('/auth/sessions/revoke-all', { method: 'POST' });
}

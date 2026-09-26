import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppUser } from '../types';
import * as authApi from '../api/auth.api';
import { updateMe } from '../api/users.api';
import { getPharmacySettings } from '../api/settings.api';
import { setCurrencySymbol } from '../utils/format';
import { getAccessToken } from '../api/tokenStorage';
import { registerSessionExpiredHandler } from '../api/client';
import { disarmBiometricLock } from './appLock';

// Fire-and-forget: loads the pharmacy's configured currency symbol once per authenticated session
// so `formatMoney` (used everywhere prices are shown) reflects Settings > Currency & Tax instead of
// its hardcoded default. Never blocks or fails the auth flow itself — a network hiccup here just
// means prices show the default symbol until the next successful load.
const loadCurrencySymbol = () => {
  getPharmacySettings()
    .then((settings) => setCurrencySymbol(settings.currencySymbol))
    .catch(() => undefined);
};

interface AuthContextValue {
  user: AppUser | null;
  /** True while the stored token is being validated on app start — render a splash/loader until this clears. */
  initializing: boolean;
  /** Resolves `{requiresTwoFactor: true}` (no user set yet) when the account has 2FA on — call again with `twoFactorCode`. */
  signIn: (email: string, password: string, twoFactorCode?: string) => Promise<{ requiresTwoFactor: boolean }>;
  signUp: (name: string, email: string, phone: string | undefined, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: { name?: string; phone?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  initializing: true,
  signIn: async () => ({ requiresTwoFactor: false }),
  signUp: async () => {},
  signOut: async () => {},
  updateProfile: async () => {},
});

/**
 * Real auth backed by the backend's `/auth/*` API, including refresh-token rotation (handled
 * transparently inside `api/client.ts`) and optional TOTP 2FA (`signIn`'s `requiresTwoFactor` leg).
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);
  const [initializing, setInitializing] = useState(true);

  const signOut = useCallback(async () => {
    await authApi.logout();
    await disarmBiometricLock();
    setUser(null);
  }, []);

  // Auto-login: on app start, if a token was persisted from a previous session, validate it
  // against /auth/me rather than trusting it blindly (it may have expired or the account may
  // have been deactivated since).
  useEffect(() => {
    (async () => {
      const token = await getAccessToken();
      if (!token) {
        setInitializing(false);
        return;
      }
      try {
        const me = await authApi.fetchMe();
        setUser(me);
        loadCurrencySymbol();
      } catch {
        await authApi.logout();
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  // Wired so the API client can force a sign-out if a refresh token turns out to be invalid/expired
  // mid-session (e.g. revoked, or the 30-day refresh window lapsed) — not just on app start.
  useEffect(() => {
    registerSessionExpiredHandler(() => setUser(null));
  }, []);

  const signIn = useCallback(async (email: string, password: string, twoFactorCode?: string) => {
    const result = await authApi.login(email, password, twoFactorCode);
    if (result.requiresTwoFactor) return { requiresTwoFactor: true };
    setUser(result.user ?? null);
    loadCurrencySymbol();
    return { requiresTwoFactor: false };
  }, []);

  const signUp = useCallback(async (name: string, email: string, phone: string | undefined, password: string) => {
    const newUser = await authApi.register(name, email, phone, password);
    setUser(newUser);
    loadCurrencySymbol();
  }, []);

  const updateProfile = useCallback(async (patch: { name?: string; phone?: string }) => {
    const updated = await updateMe(patch);
    setUser(updated);
  }, []);

  const value = useMemo(
    () => ({ user, initializing, signIn, signUp, signOut, updateProfile }),
    [user, initializing, signIn, signUp, signOut, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => useContext(AuthContext);

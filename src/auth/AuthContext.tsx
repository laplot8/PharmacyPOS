import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AppUser, UserRole } from '../types';
import { users as mockUsers } from '../data/org';

interface AuthContextValue {
  user: AppUser | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  /** Demo-only: preview the app as the other role without signing out. */
  switchRole: (role: UserRole) => void;
  updateProfile: (patch: { name?: string; phone?: string }) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  signIn: async () => {},
  signOut: () => {},
  switchRole: () => {},
  updateProfile: () => {},
});

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Week-1 mock auth: matches the entered email against the demo users list
 * (any password >= 4 chars). Unrecognized emails sign in as a demo Admin.
 * Week 2 replaces this with the real API.
 */
export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AppUser | null>(null);

  const signIn = useCallback(async (email: string, password: string) => {
    await wait(900);
    if (password.trim().length < 4) {
      throw new Error('Incorrect email or password');
    }
    const normalized = email.trim().toLowerCase();
    const found = mockUsers.find((u) => u.email.toLowerCase() === normalized);
    if (found) {
      if (found.status === 'inactive') {
        throw new Error('This account has been deactivated. Contact your administrator.');
      }
      found.lastLogin = new Date().toISOString();
      setUser({ ...found });
      return;
    }
    const namePart = normalized.split('@')[0]?.replace(/[._-]+/g, ' ') ?? 'Demo User';
    const name = namePart
      .split(' ')
      .filter(Boolean)
      .map((w) => w[0]?.toUpperCase() + w.slice(1))
      .join(' ');
    setUser({
      id: 'USR-DEMO',
      name: name || 'Demo User',
      email: normalized,
      phone: '',
      role: 'admin',
      status: 'active',
      lastLogin: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });
  }, []);

  const signOut = useCallback(() => setUser(null), []);

  const switchRole = useCallback((role: UserRole) => {
    setUser((prev) => (prev ? { ...prev, role } : prev));
  }, []);

  const updateProfile = useCallback((patch: { name?: string; phone?: string }) => {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }, []);

  const value = useMemo(
    () => ({ user, signIn, signOut, switchRole, updateProfile }),
    [user, signIn, signOut, switchRole, updateProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => useContext(AuthContext);

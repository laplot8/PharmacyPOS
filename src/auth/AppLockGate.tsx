import React, { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';
import { Icon } from '../components/Icon';
import { Button } from '../components/Button';
import { Logo } from '../components/Logo';
import { useAuth } from './AuthContext';
import { armBiometricLock, isBiometricLockAvailable, promptBiometricUnlock } from './appLock';

/** Re-prompt biometrics after the app has been backgrounded this long. */
const RELOCK_AFTER_MS = 60_000; // 1 minute
/** Beyond this, don't bother re-prompting — force a real sign-out instead (stale session hygiene). */
const FORCE_LOGOUT_AFTER_MS = 30 * 60_000; // 30 minutes

/**
 * Wraps the authenticated app tree. Arms the biometric lock once after a successful sign-in
 * (no-op if the device has neither biometrics nor a passcode enrolled — never blocks a user who
 * can't satisfy it). On resuming from background:
 *  - < 1 minute away: nothing happens (normal app-switching, e.g. answering a call).
 *  - 1–30 minutes away: the biometric/passcode prompt gates the UI before anything sensitive is shown.
 *  - > 30 minutes away: skips the prompt and signs the session out entirely.
 */
export const AppLockGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { themeColors: c } = useAppTheme();
  const { user, signOut } = useAuth();
  const [locked, setLocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [lockAvailable, setLockAvailable] = useState(false);
  const backgroundedAt = useRef<number | null>(null);
  const armedForUser = useRef<string | null>(null);
  // Whether this JS process has ever gated a user through this component. Stays false across a
  // cold start until the check below runs once — used to require an unlock immediately on first
  // mount too, not just on resume-from-background. Without this, a killed-and-relaunched app with
  // a still-valid persisted session (see AuthContext's token-restore-on-boot) would skip the lock
  // entirely, which defeats the point of an app-lock: a stolen/borrowed unlocked phone is exactly
  // the cold-start scenario, not just a brief app-switch.
  const hasGatedThisProcess = useRef(false);

  useEffect(() => {
    if (!user) {
      armedForUser.current = null;
      return;
    }
    if (armedForUser.current === user.id) return;
    (async () => {
      const available = await isBiometricLockAvailable();
      setLockAvailable(available);
      if (available) {
        await armBiometricLock();
        if (!hasGatedThisProcess.current) {
          setLocked(true);
        }
      }
      hasGatedThisProcess.current = true;
      armedForUser.current = user.id;
    })();
  }, [user]);

  useEffect(() => {
    const handle = (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        backgroundedAt.current = Date.now();
        return;
      }
      if (state === 'active' && backgroundedAt.current) {
        const elapsed = Date.now() - backgroundedAt.current;
        backgroundedAt.current = null;
        if (!user) return;
        if (elapsed >= FORCE_LOGOUT_AFTER_MS) {
          signOut();
          return;
        }
        if (elapsed >= RELOCK_AFTER_MS && lockAvailable) {
          setLocked(true);
        }
      }
    };
    const sub = AppState.addEventListener('change', handle);
    return () => sub.remove();
  }, [user, lockAvailable, signOut]);

  const attemptUnlock = async () => {
    setUnlocking(true);
    const ok = await promptBiometricUnlock();
    setUnlocking(false);
    if (ok) setLocked(false);
  };

  useEffect(() => {
    if (locked && !unlocking) attemptUnlock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  if (locked) {
    return (
      <View style={[styles.flex, { backgroundColor: c.primaryDark }]}>
        <View style={styles.center}>
          <Logo size={72} withCard />
          <Icon name="lock" size={28} color={c.textOnPrimary} />
          <Text style={[styles.title, { color: c.textOnPrimary }]}>App Locked</Text>
          <Text style={[styles.subtitle, { color: c.textOnPrimary }]}>Verify it's you to continue</Text>
          <View style={styles.buttonWrap}>
            <Button title={unlocking ? 'Verifying…' : 'Unlock'} onPress={attemptUnlock} loading={unlocking} />
          </View>
        </View>
      </View>
    );
  }

  return <>{children}</>;
};

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 32,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 8,
  },
  subtitle: {
    fontSize: 13.5,
    opacity: 0.85,
  },
  buttonWrap: {
    marginTop: 20,
    width: '100%',
  },
});

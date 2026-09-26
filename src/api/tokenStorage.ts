import * as Keychain from 'react-native-keychain';

/**
 * Auth tokens live in the OS Keychain/Keystore (`react-native-keychain`), not AsyncStorage — this
 * replaced an earlier AsyncStorage-based version once a native module became acceptable to add (see
 * MEMORY.md "Week 4 hardening" for why AsyncStorage was the deliberate Week-3 choice and what changed).
 * `WHEN_UNLOCKED_THIS_DEVICE_ONLY` means the value is encrypted at rest, only readable while the device
 * is unlocked, and never included in an iCloud/Google account backup or restored onto a different
 * device — exactly the "don't want this surviving a phone swap" property a session token needs.
 *
 * Deliberately NOT gated behind `ACCESS_CONTROL.BIOMETRY_ANY` here: that would force a fingerprint/Face
 * ID prompt on every single silent token read (including the background 401-triggered refresh in
 * `client.ts`), which would break API calls the moment the app isn't in the foreground. The biometric
 * gate lives one layer up instead — see `src/auth/AppLockGate.tsx` — as a separate "may this session be
 * used at all right now" check, independent of how the tokens themselves are stored.
 */
const SERVICE = 'com.pharmatechpos.auth';

const KEYS = {
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
} as const;

export async function saveTokens(accessToken: string, refreshToken: string): Promise<void> {
  await Keychain.setGenericPassword(KEYS.accessToken, accessToken, {
    service: `${SERVICE}.${KEYS.accessToken}`,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  await Keychain.setGenericPassword(KEYS.refreshToken, refreshToken, {
    service: `${SERVICE}.${KEYS.refreshToken}`,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function getAccessToken(): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({ service: `${SERVICE}.${KEYS.accessToken}` });
    return result ? result.password : null;
  } catch {
    return null;
  }
}

export async function getRefreshToken(): Promise<string | null> {
  try {
    const result = await Keychain.getGenericPassword({ service: `${SERVICE}.${KEYS.refreshToken}` });
    return result ? result.password : null;
  } catch {
    return null;
  }
}

export async function setAccessToken(token: string): Promise<void> {
  await Keychain.setGenericPassword(KEYS.accessToken, token, {
    service: `${SERVICE}.${KEYS.accessToken}`,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function clearTokens(): Promise<void> {
  await Keychain.resetGenericPassword({ service: `${SERVICE}.${KEYS.accessToken}` });
  await Keychain.resetGenericPassword({ service: `${SERVICE}.${KEYS.refreshToken}` });
}

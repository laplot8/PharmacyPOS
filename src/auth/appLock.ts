import * as Keychain from 'react-native-keychain';

/**
 * Biometric app-lock: a separate concern from token storage (see tokenStorage.ts's header comment
 * for why the tokens themselves aren't biometry-gated). This stores one throwaway secret behind
 * `ACCESS_CONTROL.BIOMETRY_ANY` purely as an unlock gate — successfully reading it means the OS
 * biometric prompt succeeded, which is all `AppLockGate` needs to know.
 */
const LOCK_SERVICE = 'com.pharmatechpos.applock';
const LOCK_MARKER = 'unlocked';

/** True if the device can satisfy `BIOMETRY_ANY_OR_DEVICE_PASSCODE` — biometrics enrolled OR a device passcode set. */
export async function isBiometricLockAvailable(): Promise<boolean> {
  try {
    const [biometryType, passcodeAvailable] = await Promise.all([
      Keychain.getSupportedBiometryType(),
      Keychain.isPasscodeAuthAvailable(),
    ]);
    return biometryType !== null || passcodeAvailable;
  } catch {
    return false;
  }
}

/** Called once after a successful sign-in so the gate has something to challenge against later. */
export async function armBiometricLock(): Promise<boolean> {
  const available = await isBiometricLockAvailable();
  if (!available) return false;
  try {
    await Keychain.setGenericPassword(LOCK_MARKER, LOCK_MARKER, {
      service: LOCK_SERVICE,
      accessControl: Keychain.ACCESS_CONTROL.BIOMETRY_ANY_OR_DEVICE_PASSCODE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return true;
  } catch {
    return false;
  }
}

export async function disarmBiometricLock(): Promise<void> {
  try {
    await Keychain.resetGenericPassword({ service: LOCK_SERVICE });
  } catch {
    // nothing to clean up
  }
}

/** Triggers the OS biometric prompt. Resolves true only on a genuine successful authentication. */
export async function promptBiometricUnlock(): Promise<boolean> {
  try {
    const result = await Keychain.getGenericPassword({
      service: LOCK_SERVICE,
      authenticationPrompt: {
        title: 'Unlock Pharmatech POS',
        subtitle: 'Verify it’s you to continue',
        cancel: 'Use PIN instead',
      },
    });
    return Boolean(result);
  } catch {
    return false;
  }
}

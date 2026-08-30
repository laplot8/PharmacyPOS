import { generateSecret, generate, verify, generateURI } from 'otplib';
import QRCode from 'qrcode';
import { env } from '../config/env';

export function generateTwoFactorSecret(): string {
  return generateSecret();
}

/** Used only by the smoke test / manual verification tooling — real logins always call `verifyTotp`. */
export async function generateTotp(secret: string): Promise<string> {
  return generate({ secret });
}

export async function verifyTotp(secret: string, token: string): Promise<boolean> {
  try {
    const result = await verify({ secret, token });
    return result.valid;
  } catch {
    return false;
  }
}

/** Data URL (PNG) of a QR code an authenticator app (Google/Microsoft Authenticator, Authy) can scan. */
export async function buildTotpQrCode(email: string, secret: string): Promise<string> {
  const otpauthUri = generateURI({ issuer: env.jwtIssuer, label: email, secret });
  return QRCode.toDataURL(otpauthUri);
}

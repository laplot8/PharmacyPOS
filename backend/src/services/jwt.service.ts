import jwt, { SignOptions } from 'jsonwebtoken';
import crypto from 'crypto';
import { Types } from 'mongoose';
import { env } from '../config/env';
import { Role } from '../models/Permission';
import { RefreshToken } from '../models/RefreshToken';
import { User } from '../models/User';
import { AppError } from '../utils/AppError';
import { logger } from '../config/logger';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  /** Bumped whenever every session for a user must die (password change, admin revoke). */
  tv?: number;
  /** Active organization ID context for tenant isolation. */
  orgId?: string;
}

interface RefreshTokenPayload {
  sub: string;
  jti: string;
  family: string;
}

const sha256 = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, env.jwtAccessSecret, {
    expiresIn: env.jwtAccessExpiresIn,
    issuer: env.jwtIssuer,
    audience: env.jwtAudience,
  } as SignOptions);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, env.jwtAccessSecret, {
    issuer: env.jwtIssuer,
    audience: env.jwtAudience,
  }) as AccessTokenPayload;
}

function parseDurationMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration.trim());
  if (!match) return 30 * 24 * 3600_000;
  const value = Number(match[1]);
  const unit = match[2];
  const factor = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3600_000 : 86_400_000;
  return value * factor;
}

/**
 * Issues a refresh token and records its hash. `family` carries across rotations so a whole
 * lineage can be revoked at once when reuse is detected.
 */
export async function issueRefreshToken(params: {
  userId: Types.ObjectId | string;
  family?: string;
  userAgent?: string;
  ip?: string;
}): Promise<string> {
  const jti = crypto.randomUUID();
  const family = params.family ?? crypto.randomUUID();
  const expiresAt = new Date(Date.now() + parseDurationMs(env.jwtRefreshExpiresIn));

  const token = jwt.sign({ sub: String(params.userId), jti, family } satisfies RefreshTokenPayload, env.jwtRefreshSecret, {
    expiresIn: env.jwtRefreshExpiresIn,
    issuer: env.jwtIssuer,
    audience: env.jwtAudience,
  } as SignOptions);

  await RefreshToken.create({
    userId: params.userId,
    tokenHash: sha256(token),
    jti,
    family,
    expiresAt,
    userAgent: params.userAgent,
    ip: params.ip,
  });

  return token;
}

/**
 * Validates a presented refresh token and rotates it. Returns the new token plus the user id.
 *
 * Reuse detection: if the presented token exists but is already revoked (i.e. it was rotated away
 * earlier), someone is replaying an old token — either an attacker who stole it, or the real client
 * after an attacker rotated. We can't distinguish, so the entire family is revoked and both parties
 * are forced to log in again. This is the standard OAuth 2.0 BCP recommendation for public clients
 * that can't keep a client secret, which a mobile app is.
 */
export async function rotateRefreshToken(params: {
  token: string;
  userAgent?: string;
  ip?: string;
}): Promise<{ userId: string; refreshToken: string }> {
  let payload: RefreshTokenPayload;
  try {
    payload = jwt.verify(params.token, env.jwtRefreshSecret, {
      issuer: env.jwtIssuer,
      audience: env.jwtAudience,
    }) as RefreshTokenPayload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const stored = await RefreshToken.findOne({ jti: payload.jti });
  if (!stored) throw new AppError('Invalid or expired refresh token', 401);

  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { family: stored.family, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date(), revokedReason: 'reuse_detected' } },
    );
    logger.warn(
      { userId: String(stored.userId), family: stored.family, ip: params.ip },
      'Refresh token reuse detected — revoked entire token family',
    );
    throw new AppError('Session security issue detected. Please sign in again.', 401);
  }

  if (stored.expiresAt.getTime() < Date.now()) {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  if (sha256(params.token) !== stored.tokenHash) {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const next = await issueRefreshToken({
    userId: stored.userId,
    family: stored.family,
    userAgent: params.userAgent,
    ip: params.ip,
  });

  const nextJti = (jwt.decode(next) as RefreshTokenPayload | null)?.jti;
  stored.revokedAt = new Date();
  stored.revokedReason = 'rotated';
  stored.replacedByJti = nextJti;
  await stored.save();

  return { userId: String(stored.userId), refreshToken: next };
}

export async function revokeRefreshToken(token: string, reason: RefreshTokenDocReason = 'logout'): Promise<void> {
  const stored = await RefreshToken.findOne({ tokenHash: sha256(token) });
  if (stored && !stored.revokedAt) {
    stored.revokedAt = new Date();
    stored.revokedReason = reason;
    await stored.save();
  }
}

type RefreshTokenDocReason = 'rotated' | 'reuse_detected' | 'logout' | 'password_changed' | 'admin_revoked';

/**
 * Kills every active session for a user — used on password change and admin deactivation.
 *
 * Revoking the refresh tokens alone only blocks *future* `/auth/refresh` calls — any access token
 * already issued stays valid until its own short expiry (default 15m). Bumping `tokenVersion` closes
 * that window: every access token embeds the `tv` it was signed with (see issueTokenPair/refresh),
 * and `requireAuth` rejects a token whose `tv` no longer matches the user's current tokenVersion, so
 * a stolen/compromised access token stops working on its very next request instead of waiting out
 * its natural expiry.
 */
export async function revokeAllUserTokens(
  userId: Types.ObjectId | string,
  reason: RefreshTokenDocReason,
): Promise<void> {
  await Promise.all([
    RefreshToken.updateMany(
      { userId, revokedAt: { $exists: false } },
      { $set: { revokedAt: new Date(), revokedReason: reason } },
    ),
    User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } }),
  ]);
}

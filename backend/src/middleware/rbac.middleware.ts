import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { PermissionKey, Role, RolePermission, DEFAULT_ROLE_PERMISSIONS } from '../models/Permission';

let cache: Partial<Record<Role, PermissionKey[]>> | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 60_000;

async function getRolePermissions(role: Role): Promise<PermissionKey[]> {
  if (!cache || Date.now() - cachedAt > CACHE_TTL_MS) {
    const rows = await RolePermission.find();
    cache = {};
    for (const row of rows) cache[row.role] = row.permissions as PermissionKey[];
    cachedAt = Date.now();
  }
  return cache[role] ?? DEFAULT_ROLE_PERMISSIONS[role];
}

/** Requires the authenticated user's role to carry ALL given permissions. */
export function requirePermission(...permissions: PermissionKey[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) return next(new AppError('Not authenticated', 401));
    if (req.user.isSuperAdmin) return next();

    const granted = await getRolePermissions(req.user.role);
    const missing = permissions.filter((p) => !granted.includes(p));
    if (missing.length > 0) return next(new AppError(`Missing permission(s): ${missing.join(', ')}`, 403));
    next();
  };
}

export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) return next(new AppError('Not authenticated', 401));
    if (req.user.isSuperAdmin || roles.includes(req.user.role)) return next();
    return next(new AppError('Insufficient role permissions for this operation', 403));
  };
}

export function invalidatePermissionCache(): void {
  cache = null;
}

import { RolePermission, DEFAULT_ROLE_PERMISSIONS, ALL_ROLES } from '../models/Permission';
import { User, hashPassword } from '../models/User';
import { env } from '../config/env';
import { logger } from '../config/logger';

/** Runs on every boot: ensures role→permission rows exist and there's at least one Admin account. */
export async function seedRbacAndBootstrapAdmin(): Promise<void> {
  for (const role of ALL_ROLES) {
    const exists = await RolePermission.findOne({ role });
    if (!exists) {
      await RolePermission.create({ role, permissions: DEFAULT_ROLE_PERMISSIONS[role] });
      logger.info({ role }, '[seed] created default permissions for role');
    }
  }

  const anyAdmin = await User.findOne({ role: 'admin' });
  if (!anyAdmin) {
    const passwordHash = await hashPassword(env.bootstrapAdminPassword);
    await User.create({
      name: env.bootstrapAdminName,
      email: env.bootstrapAdminEmail,
      passwordHash,
      role: 'admin',
      isActive: true,
      lastPasswordChangeAt: new Date(),
    });
    logger.warn({ email: env.bootstrapAdminEmail }, '[seed] bootstrap admin created — change the password after first login');
  }
}

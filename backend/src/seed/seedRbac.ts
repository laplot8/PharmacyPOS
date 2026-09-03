import { RolePermission, DEFAULT_ROLE_PERMISSIONS, ALL_ROLES } from '../models/Permission';
import { User, hashPassword } from '../models/User';
import { Organization } from '../models/Organization';
import { OrganizationMember } from '../models/OrganizationMember';
import { PharmacySettings } from '../models/Settings';
import { env } from '../config/env';
import { logger } from '../config/logger';

/** Runs on every boot: ensures role→permission rows exist and there's at least one Admin account with a workspace. */
export async function seedRbacAndBootstrapAdmin(): Promise<void> {
  for (const role of ALL_ROLES) {
    const exists = await RolePermission.findOne({ role });
    if (!exists) {
      await RolePermission.create({ role, permissions: DEFAULT_ROLE_PERMISSIONS[role] });
      logger.info({ role }, '[seed] created default permissions for role');
    }
  }

  let adminUser = await User.findOne({ role: 'admin' });
  if (!adminUser) {
    const passwordHash = await hashPassword(env.bootstrapAdminPassword);
    adminUser = await User.create({
      name: env.bootstrapAdminName,
      email: env.bootstrapAdminEmail,
      passwordHash,
      role: 'admin',
      isSuperAdmin: true,
      isActive: true,
      lastPasswordChangeAt: new Date(),
    });
    logger.warn({ email: env.bootstrapAdminEmail }, '[seed] bootstrap admin created — change the password after first login');
  } else if (!adminUser.isSuperAdmin) {
    adminUser.isSuperAdmin = true;
    await adminUser.save();
  }

  // Ensure default organization exists for bootstrap admin
  let defaultOrg = await Organization.findOne({ ownerId: adminUser._id });
  if (!defaultOrg) {
    defaultOrg = await Organization.create({
      name: 'Default Pharmacy',
      slug: 'default-pharmacy',
      ownerId: adminUser._id,
      plan: 'professional',
      subscriptionStatus: 'active',
    });
    await OrganizationMember.create({
      organizationId: defaultOrg._id,
      userId: adminUser._id,
      role: 'owner',
      status: 'active',
    });
    await PharmacySettings.create({
      organizationId: defaultOrg._id,
      pharmacyName: 'Default Pharmacy',
      currency: 'USD',
      currencySymbol: '$',
    });
  }

  if (!adminUser.defaultOrganizationId) {
    adminUser.defaultOrganizationId = defaultOrg._id;
    await adminUser.save();
  }
}

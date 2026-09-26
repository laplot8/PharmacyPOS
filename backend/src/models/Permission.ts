import { Schema, model } from 'mongoose';

export type Role = 'owner' | 'admin' | 'manager' | 'pharmacist' | 'cashier';

export const ALL_ROLES: Role[] = ['owner', 'admin', 'manager', 'pharmacist', 'cashier'];

/** Static catalog of every permission key the app understands. */
export const PERMISSION_KEYS = [
  'users.manage',
  'settings.manage',
  'medicines.manage',
  'catalog.manage',
  'inventory.manage',
  'inventory.view',
  'pos.sell',
  'sales.view',
  'sales.return',
  'purchases.manage',
  'suppliers.manage',
  'customers.manage',
  'prescriptions.manage',
  'prescriptions.verify',
  'reports.view',
  'notifications.manage',
  'audit.view',
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

interface RolePermissionDoc {
  role: Role;
  permissions: PermissionKey[];
}

const rolePermissionSchema = new Schema<RolePermissionDoc>(
  {
    role: { type: String, enum: ALL_ROLES, required: true, unique: true },
    permissions: [{ type: String, enum: PERMISSION_KEYS }],
  },
  { timestamps: true },
);

export const RolePermission = model<RolePermissionDoc>('RolePermission', rolePermissionSchema);

export const DEFAULT_ROLE_PERMISSIONS: Record<Role, PermissionKey[]> = {
  owner: [...PERMISSION_KEYS],
  admin: [...PERMISSION_KEYS],
  manager: [
    'medicines.manage',
    'catalog.manage',
    'inventory.manage',
    'inventory.view',
    'pos.sell',
    'sales.view',
    'sales.return',
    'purchases.manage',
    'suppliers.manage',
    'customers.manage',
    'prescriptions.manage',
    'prescriptions.verify',
    'reports.view',
  ],
  pharmacist: [
    'medicines.manage',
    'catalog.manage',
    'inventory.view',
    'pos.sell',
    'sales.view',
    'prescriptions.manage',
    'prescriptions.verify',
  ],
  cashier: ['pos.sell', 'sales.view', 'sales.return', 'inventory.view', 'customers.manage', 'prescriptions.manage'],
};

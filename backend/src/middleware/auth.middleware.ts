import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../services/jwt.service';
import { AppError } from '../utils/AppError';
import { User } from '../models/User';
import { Role } from '../models/Permission';
import { Organization, OrganizationDoc } from '../models/Organization';
import { OrganizationMember, OrganizationMemberDoc } from '../models/OrganizationMember';

export interface AuthedUser {
  id: string;
  role: Role;
  isSuperAdmin: boolean;
  organizationId?: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
      organization?: OrganizationDoc;
      orgMember?: OrganizationMemberDoc;
    }
  }
}

export interface AuthOptions {
  requireTenant?: boolean; // Default true
}

export function requireAuth(options: AuthOptions = { requireTenant: true }) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header?.startsWith('Bearer ')) throw new AppError('Not authenticated', 401);

      const token = header.slice('Bearer '.length);
      const payload = verifyAccessToken(token);

      const user = await User.findById(payload.sub);
      if (!user) throw new AppError('User no longer exists', 401);
      if (!user.isActive) throw new AppError('Account is deactivated', 403);

      if (typeof payload.tv === 'number' && payload.tv !== user.tokenVersion) {
        throw new AppError('Session expired. Please sign in again.', 401);
      }

      // Resolve tenant / organization ID
      const headerOrgId = (req.headers['x-organization-id'] as string) || (req.headers['x-tenant-id'] as string);
      const queryOrgId = req.query.organizationId as string | undefined;
      const resolvedOrgId = headerOrgId || queryOrgId || payload.orgId || user.defaultOrganizationId?.toString();

      let activeRole: Role = user.role;

      if (resolvedOrgId) {
        const org = await Organization.findById(resolvedOrgId);
        if (!org) {
          throw new AppError('Target organization does not exist', 404);
        }

        if (org.isSuspended && !user.isSuperAdmin) {
          throw new AppError(
            `Organization account is suspended. ${org.suspendedReason ? `Reason: ${org.suspendedReason}` : 'Please contact support.'}`,
            403,
          );
        }

        const member = await OrganizationMember.findOne({
          organizationId: org._id,
          userId: user._id,
          status: 'active',
        });

        if (!member && !user.isSuperAdmin) {
          throw new AppError('Access denied. You are not a member of this organization.', 403);
        }

        req.organization = org;
        if (member) {
          req.orgMember = member;
          activeRole = member.role;
        }

        req.user = {
          id: user._id.toString(),
          role: activeRole,
          isSuperAdmin: user.isSuperAdmin,
          organizationId: org._id.toString(),
          email: user.email,
        };
      } else {
        if (options.requireTenant !== false && !user.isSuperAdmin) {
          throw new AppError('Organization context is required. Please select or create an organization.', 400);
        }

        req.user = {
          id: user._id.toString(),
          role: user.role,
          isSuperAdmin: user.isSuperAdmin,
          email: user.email,
        };
      }

      next();
    } catch (err) {
      if (err instanceof AppError) {
        next(err);
      } else {
        next(new AppError('Not authenticated', 401));
      }
    }
  };
}

export function requireSuperAdmin() {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new AppError('Not authenticated', 401);
      }
      if (!req.user.isSuperAdmin) {
        throw new AppError('Forbidden: Platform administrative privileges required', 403);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}

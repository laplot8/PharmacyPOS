import { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { PlanFeatures } from '../config/plans';
import { assertFeatureAccess, assertQuotaAvailable } from '../services/entitlement.service';

export function requireFeature(feature: keyof PlanFeatures) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (req.user?.isSuperAdmin) return next();
      if (!req.user?.organizationId) {
        throw new AppError('Organization context required for feature check', 400);
      }
      await assertFeatureAccess(req.user.organizationId, feature);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireQuota(resource: 'users' | 'medicines' | 'sales_monthly') {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (req.user?.isSuperAdmin) return next();
      if (!req.user?.organizationId) {
        throw new AppError('Organization context required for quota check', 400);
      }
      await assertQuotaAvailable(req.user.organizationId, resource);
      next();
    } catch (err) {
      next(err);
    }
  };
}

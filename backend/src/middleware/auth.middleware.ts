import { NextFunction, Request, Response } from 'express';
import { verifyAccessToken } from '../services/jwt.service';
import { AppError } from '../utils/AppError';
import { User } from '../models/User';
import { Role } from '../models/Permission';

export interface AuthedUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthedUser;
    }
  }
}

export function requireAuth() {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const header = req.headers.authorization;
      if (!header?.startsWith('Bearer ')) throw new AppError('Not authenticated', 401);

      const token = header.slice('Bearer '.length);
      const payload = verifyAccessToken(token);

      const user = await User.findById(payload.sub);
      if (!user) throw new AppError('User no longer exists', 401);
      if (!user.isActive) throw new AppError('Account is deactivated', 403);

      req.user = { id: user._id.toString(), role: user.role };
      next();
    } catch {
      next(new AppError('Not authenticated', 401));
    }
  };
}

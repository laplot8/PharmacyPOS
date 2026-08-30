import { NextFunction, Request, Response } from 'express';
import { IdempotencyKey } from '../models/IdempotencyKey';
import { AppError } from '../utils/AppError';

/**
 * Optional `Idempotency-Key` header protection for POST endpoints where a duplicate request must
 * never duplicate the effect — the canonical example here is POS sale creation: a flaky connection
 * makes the client retry, or a cashier double-taps "Complete Sale", and without this the same cart
 * gets charged and stock-deducted twice. If the header is absent the request proceeds normally
 * (older/other clients aren't forced to send one); if present and already seen for this user+route,
 * the original response is replayed instead of re-running the handler.
 */
export function idempotent(routeName: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const key = req.headers['idempotency-key'] as string | undefined;
    if (!key) {
      next();
      return;
    }
    if (!req.user) {
      next(new AppError('Not authenticated', 401));
      return;
    }

    try {
      const record = await IdempotencyKey.create({ key, userId: req.user.id, route: routeName, status: 'processing' });
      const originalJson = res.json.bind(res);
      res.json = (body: unknown) => {
        IdempotencyKey.updateOne(
          { _id: record._id },
          { $set: { status: 'completed', responseStatus: res.statusCode, responseBody: body } },
        ).catch(() => undefined);
        return originalJson(body);
      };
      next();
    } catch (err) {
      // Duplicate key for this user+route — either still processing (race) or already completed.
      if (err && typeof err === 'object' && 'code' in err && (err as { code: number }).code === 11000) {
        const existing = await IdempotencyKey.findOne({ key, userId: req.user.id, route: routeName });
        if (existing?.status === 'completed') {
          res.status(existing.responseStatus ?? 200).json(existing.responseBody);
          return;
        }
        next(new AppError('This request is already being processed. Please wait.', 409));
        return;
      }
      next(err);
    }
  };
}

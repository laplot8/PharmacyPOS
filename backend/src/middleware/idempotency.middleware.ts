import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';
import { IdempotencyKey } from '../models/IdempotencyKey';
import { AppError } from '../utils/AppError';

const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9._:-]{8,160}$/;

function payloadHash(body: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(body ?? null)).digest('hex');
}

/**
 * Optional `Idempotency-Key` protection for financial POST endpoints. A retry with the same key,
 * user, tenant and route replays the original successful response instead of running the mutation
 * twice. Keys are tenant-scoped inside the persisted key string so an older database index on
 * `{ key, userId, route }` also remains safe after the SaaS multi-tenant conversion.
 *
 * Only successful 2xx responses are cached. Validation/business errors delete the temporary
 * processing record so a user can correct the request and submit again with the same screen-level
 * key. A different payload reusing a completed key is rejected rather than replaying unrelated data.
 */
export function idempotent(routeName: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const rawKey = req.headers['idempotency-key'] as string | undefined;
    if (!rawKey) {
      next();
      return;
    }
    if (!req.user) {
      next(new AppError('Not authenticated', 401));
      return;
    }
    if (!IDEMPOTENCY_KEY_RE.test(rawKey)) {
      next(new AppError('Invalid Idempotency-Key format', 400));
      return;
    }

    const organizationId = req.organization?._id?.toString() ?? req.user.organizationId;
    if (!organizationId) {
      next(new AppError('Organization context required', 400));
      return;
    }

    // Prefixing the raw client key with the tenant id makes the existing unique index tenant-safe
    // without requiring an unsafe production index migration.
    const key = `${organizationId}:${rawKey}`;
    const requestHash = payloadHash(req.body);

    try {
      const record = await IdempotencyKey.create({
        key,
        userId: req.user.id,
        route: routeName,
        requestHash,
        status: 'processing',
      });
      const originalJson = res.json.bind(res);
      res.json = ((body: unknown) => {
        const successful = res.statusCode >= 200 && res.statusCode < 300;
        const responseStatus = res.statusCode;
        const persistence = successful
          ? IdempotencyKey.updateOne(
              { _id: record._id },
              { $set: { status: 'completed', responseStatus, responseBody: body } },
            )
          : IdempotencyKey.deleteOne({ _id: record._id });

        // Persist the replay state before the response leaves the server. This closes the small
        // race where an immediate network retry could otherwise still see `processing`. If the
        // bookkeeping write itself fails, do not hide an already-completed business operation.
        void persistence
          .catch((err) => console.error('Failed to persist idempotency response state', err))
          .finally(() => originalJson(body));
        return res;
      }) as Response['json'];
      next();
    } catch (err) {
      // Duplicate key for this tenant+user+route — either still processing or already completed.
      if (err && typeof err === 'object' && 'code' in err && (err as { code: number }).code === 11000) {
        const existing = await IdempotencyKey.findOne({ key, userId: req.user.id, route: routeName });
        if (existing?.requestHash && existing.requestHash !== requestHash) {
          next(new AppError('This idempotency key was already used with a different request payload.', 409));
          return;
        }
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

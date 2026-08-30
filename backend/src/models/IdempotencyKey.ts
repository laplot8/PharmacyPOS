import { Schema, model, Types } from 'mongoose';

export interface IdempotencyKeyDoc {
  key: string;
  userId: Types.ObjectId;
  route: string;
  status: 'processing' | 'completed';
  responseStatus?: number;
  responseBody?: unknown;
}

const idempotencyKeySchema = new Schema<IdempotencyKeyDoc>(
  {
    key: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    route: { type: String, required: true },
    status: { type: String, enum: ['processing', 'completed'], default: 'processing' },
    responseStatus: { type: Number },
    responseBody: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

// Scoped per user+route so the same client-generated key can't collide across unrelated endpoints,
// and one user's retried request can never accidentally replay another user's cached response.
idempotencyKeySchema.index({ key: 1, userId: 1, route: 1 }, { unique: true });
idempotencyKeySchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 3600 });

export const IdempotencyKey = model<IdempotencyKeyDoc>('IdempotencyKey', idempotencyKeySchema);

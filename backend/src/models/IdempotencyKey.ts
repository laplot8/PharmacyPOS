import { Schema, model, Types } from 'mongoose';

export interface IdempotencyKeyDoc {
  key: string;
  userId: Types.ObjectId;
  route: string;
  requestHash?: string;
  status: 'processing' | 'completed';
  responseStatus?: number;
  responseBody?: unknown;
}

const idempotencyKeySchema = new Schema<IdempotencyKeyDoc>(
  {
    key: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    route: { type: String, required: true },
    requestHash: { type: String },
    status: { type: String, enum: ['processing', 'completed'], default: 'processing' },
    responseStatus: { type: Number },
    responseBody: { type: Schema.Types.Mixed },
  },
  { timestamps: true },
);

// `key` stores `<organizationId>:<raw-client-key>`. Keeping the existing key+user+route index
// therefore remains tenant-safe without requiring a destructive production index migration.
idempotencyKeySchema.index({ key: 1, userId: 1, route: 1 }, { unique: true });
idempotencyKeySchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 3600 });

export const IdempotencyKey = model<IdempotencyKeyDoc>('IdempotencyKey', idempotencyKeySchema);

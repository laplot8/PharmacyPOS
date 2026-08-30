import { Schema, model, Types } from 'mongoose';

export interface AuditLogDoc {
  userId?: Types.ObjectId;
  userName?: string;
  action: string; // e.g. "user.create", "sale.void", "settings.update"
  entityType?: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ip?: string;
}

const auditLogSchema = new Schema<AuditLogDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    userName: String,
    action: { type: String, required: true, index: true },
    entityType: String,
    entityId: String,
    details: Schema.Types.Mixed,
    ip: String,
  },
  { timestamps: true },
);

export const AuditLog = model<AuditLogDoc>('AuditLog', auditLogSchema);

export async function writeAudit(entry: AuditLogDoc): Promise<void> {
  await AuditLog.create(entry);
}

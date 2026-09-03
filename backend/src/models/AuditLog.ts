import { Schema, model, Types } from 'mongoose';

export interface AuditLogDoc {
  organizationId?: Types.ObjectId;
  userId?: Types.ObjectId;
  userName?: string;
  action: string; // e.g. "user.create", "sale.void", "settings.update", "org.create", "subscription.update"
  entityType?: string;
  entityId?: string;
  details?: Record<string, unknown>;
  ip?: string;
}

const auditLogSchema = new Schema<AuditLogDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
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

// Powers listAuditLogs' `{ organizationId, userId, createdAt range }` filters plus its createdAt sort.
auditLogSchema.index({ organizationId: 1, createdAt: -1 });
auditLogSchema.index({ organizationId: 1, userId: 1, createdAt: -1 });

export const AuditLog = model<AuditLogDoc>('AuditLog', auditLogSchema);

export async function writeAudit(entry: AuditLogDoc): Promise<void> {
  await AuditLog.create(entry);
}

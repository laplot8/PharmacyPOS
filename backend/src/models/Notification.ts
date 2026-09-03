import { Schema, model, Types } from 'mongoose';

export type NotificationType = 'low_stock' | 'expiry' | 'payment_due' | 'security' | 'general' | 'subscription';

export interface NotificationDoc {
  organizationId?: Types.ObjectId;
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  userId?: Types.ObjectId; // undefined = broadcast to all in org
  readAt?: Date;
}

const notificationSchema = new Schema<NotificationDoc>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', index: true },
    type: { type: String, enum: ['low_stock', 'expiry', 'payment_due', 'security', 'general', 'subscription'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedId: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    readAt: { type: Date },
  },
  { timestamps: true },
);

// Powers listMyNotifications' `{ organizationId, userId, readAt exists/not }` filter plus its createdAt sort.
notificationSchema.index({ organizationId: 1, userId: 1, readAt: 1, createdAt: -1 });

export const Notification = model<NotificationDoc>('Notification', notificationSchema);

import { Schema, model, Types } from 'mongoose';

export type NotificationType = 'low_stock' | 'expiry' | 'payment_due' | 'security' | 'general';

export interface NotificationDoc {
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  userId?: Types.ObjectId; // undefined = broadcast to all (e.g. Admins)
  readAt?: Date;
}

const notificationSchema = new Schema<NotificationDoc>(
  {
    type: { type: String, enum: ['low_stock', 'expiry', 'payment_due', 'security', 'general'], required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    relatedId: { type: String },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    readAt: { type: Date },
  },
  { timestamps: true },
);

export const Notification = model<NotificationDoc>('Notification', notificationSchema);

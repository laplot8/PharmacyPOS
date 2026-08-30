import { Types } from 'mongoose';
import { Notification, NotificationType } from '../models/Notification';
import { UserPreferences } from '../models/Settings';
import { User } from '../models/User';
import { sendPushToTokens } from './firebase.service';

const PREFERENCE_FIELD_BY_TYPE: Record<NotificationType, keyof import('../models/Settings').UserPreferencesDoc | null> = {
  low_stock: 'notifyLowStock',
  expiry: 'notifyExpiry',
  payment_due: 'notifyPaymentDue',
  security: 'notifySecurity',
  general: null, // always delivered — no opt-out category for it
};

/**
 * Creates the in-app notification row (always — this is the Notifications-center source of truth)
 * and, when Firebase is configured, also sends a real FCM push to whichever devices are eligible:
 * `userId` set = that one user (if they haven't muted this category and have push enabled);
 * `userId` omitted = broadcast to every Admin (matches the in-app "surfaced to every Admin" rule,
 * since these alerts — low stock, expiry — are operationally an Admin's concern, not a Cashier's).
 * Tokens FCM reports as dead (uninstalled app, expired registration) are pruned from the owning
 * user's `UserPreferences.fcmTokens` so they don't keep failing silently forever.
 */
export async function pushNotification(params: {
  type: NotificationType;
  title: string;
  message: string;
  relatedId?: string;
  userId?: Types.ObjectId | string;
}): Promise<void> {
  await Notification.create(params);

  const prefField = PREFERENCE_FIELD_BY_TYPE[params.type];

  const targetUserIds: string[] = params.userId
    ? [String(params.userId)]
    : (await User.find({ role: 'admin', isActive: true }).select('_id')).map((u) => String(u._id));

  if (targetUserIds.length === 0) return;

  const prefsFilter: Record<string, unknown> = { userId: { $in: targetUserIds }, pushEnabled: true };
  if (prefField) prefsFilter[prefField] = true;

  const prefs = await UserPreferences.find(prefsFilter);
  const allTokens = prefs.flatMap((p) => p.fcmTokens.map((t) => ({ token: t, userId: String(p.userId) })));
  if (allTokens.length === 0) return;

  const { invalidTokens } = await sendPushToTokens({
    tokens: allTokens.map((t) => t.token),
    title: params.title,
    body: params.message,
    data: { type: params.type, relatedId: params.relatedId ?? '' },
  });

  if (invalidTokens.length > 0) {
    await UserPreferences.updateMany({ fcmTokens: { $in: invalidTokens } }, { $pull: { fcmTokens: { $in: invalidTokens } } });
  }
}

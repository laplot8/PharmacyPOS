import { Request, Response } from 'express';
import { Notification } from '../models/Notification';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

/** Every user sees broadcast notifications (userId unset) plus any addressed to them. */
export const listMyNotifications = asyncHandler(async (req: Request, res: Response) => {
  const { unreadOnly } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { $or: [{ userId: req.user!.id }, { userId: { $exists: false } }] };
  if (unreadOnly === 'true') filter.readAt = { $exists: false };

  const items = await Notification.find(filter).sort({ createdAt: -1 }).limit(100);
  const unreadCount = await Notification.countDocuments({ ...filter, readAt: { $exists: false } });

  res.json({ success: true, data: items, meta: { unreadCount } });
});

export const markNotificationRead = asyncHandler(async (req: Request, res: Response) => {
  const item = await Notification.findByIdAndUpdate(req.params.id, { readAt: new Date() }, { new: true });
  if (!item) throw new AppError('Notification not found', 404);
  res.json({ success: true, data: item });
});

export const markAllNotificationsRead = asyncHandler(async (req: Request, res: Response) => {
  await Notification.updateMany(
    { $or: [{ userId: req.user!.id }, { userId: { $exists: false } }], readAt: { $exists: false } },
    { $set: { readAt: new Date() } },
  );
  res.json({ success: true, message: 'All notifications marked as read.' });
});

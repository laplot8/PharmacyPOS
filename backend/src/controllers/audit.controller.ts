import { Request, Response } from 'express';
import { AuditLog } from '../models/AuditLog';
import { asyncHandler } from '../utils/asyncHandler';

export const listAuditLogs = asyncHandler(async (req: Request, res: Response) => {
  const { userId, action, from, to, page = '1', limit = '30' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (userId) filter.userId = userId;
  if (action) filter.action = new RegExp(action, 'i');
  if (from || to) filter.createdAt = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to) }) };

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(200, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

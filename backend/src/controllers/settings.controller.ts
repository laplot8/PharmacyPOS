import { Request, Response } from 'express';
import { z } from 'zod';
import { PharmacySettings, UserPreferences } from '../models/Settings';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';

export const updatePharmacySettingsSchema = z.object({
  pharmacyName: z.string().min(1).max(120).optional(),
  address: z.string().max(300).optional(),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional(),
  logoUrl: z.string().url().optional(),
  currency: z.string().length(3).optional(),
  currencySymbol: z.string().max(6).optional(),
  taxPercent: z.number().min(0).max(100).optional(),
  taxInclusive: z.boolean().optional(),
  invoicePrefix: z.string().max(10).optional(),
  poPrefix: z.string().max(10).optional(),
  lowStockDefaultThreshold: z.number().min(0).optional(),
  expiryWarningDays: z.number().min(1).optional(),
  allowNegativeStock: z.boolean().optional(),
  fefoEnforced: z.boolean().optional(),
  receiptFooterNote: z.string().max(300).optional(),
});

export const updatePreferencesSchema = z.object({
  notifyLowStock: z.boolean().optional(),
  notifyExpiry: z.boolean().optional(),
  notifyPaymentDue: z.boolean().optional(),
  notifySecurity: z.boolean().optional(),
  pushEnabled: z.boolean().optional(),
});

async function getOrCreateSettings(orgId: any) {
  let doc = await PharmacySettings.findOne({ organizationId: orgId });
  if (!doc) doc = await PharmacySettings.create({ organizationId: orgId });
  return doc;
}

export const getPharmacySettings = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const doc = await getOrCreateSettings(orgId);
  res.json({ success: true, data: doc });
});

export const updatePharmacySettings = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const doc = await getOrCreateSettings(orgId);
  Object.assign(doc, req.body as z.infer<typeof updatePharmacySettingsSchema>);
  await doc.save();
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'settings.update', entityType: 'PharmacySettings' });
  res.json({ success: true, data: doc });
});

export const getMyPreferences = asyncHandler(async (req: Request, res: Response) => {
  let prefs = await UserPreferences.findOne({ userId: req.user!.id });
  if (!prefs) prefs = await UserPreferences.create({ userId: req.user!.id });
  res.json({ success: true, data: prefs });
});

export const updateMyPreferences = asyncHandler(async (req: Request, res: Response) => {
  let prefs = await UserPreferences.findOne({ userId: req.user!.id });
  if (!prefs) prefs = await UserPreferences.create({ userId: req.user!.id });
  Object.assign(prefs, req.body as z.infer<typeof updatePreferencesSchema>);
  await prefs.save();
  res.json({ success: true, data: prefs });
});

export const registerFcmToken = asyncHandler(async (req: Request, res: Response) => {
  const { token } = req.body as { token: string };
  let prefs = await UserPreferences.findOne({ userId: req.user!.id });
  if (!prefs) prefs = await UserPreferences.create({ userId: req.user!.id });
  if (!prefs.fcmTokens.includes(token)) {
    prefs.fcmTokens.push(token);
    await prefs.save();
  }
  res.json({ success: true, message: 'Device registered for push notifications.' });
});

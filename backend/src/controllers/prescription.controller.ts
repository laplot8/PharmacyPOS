import { Request, Response } from 'express';
import { z } from 'zod';
import { Prescription } from '../models/Prescription';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';

export const createPrescriptionSchema = z.object({
  customerId: z.string().length(24).optional(),
  patientName: z.string().min(1).max(150),
  doctorName: z.string().max(150).optional(),
  imageUrls: z.array(z.string().url()).default([]),
  notes: z.string().max(500).optional(),
});

export const rejectSchema = z.object({ reason: z.string().min(3).max(300) });

export const listPrescriptions = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { status, customerId, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (status) filter.status = status;
  if (customerId) filter.customerId = customerId;

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Prescription.find(filter)
      .populate('customerId', 'name phone')
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Prescription.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getPrescription = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const item = await Prescription.findOne({ _id: req.params.id, organizationId: orgId }).populate('customerId', 'name phone');
  if (!item) throw new AppError('Prescription not found', 404);
  res.json({ success: true, data: item });
});

export const createPrescription = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const item = await Prescription.create({ ...req.body, organizationId: orgId, createdBy: req.user!.id });
  res.status(201).json({ success: true, data: item });
});

export const verifyPrescription = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const item = await Prescription.findOne({ _id: req.params.id, organizationId: orgId });
  if (!item) throw new AppError('Prescription not found', 404);

  item.status = 'verified';
  item.verifiedBy = req.user!.id as any;
  item.verifiedAt = new Date();
  await item.save();
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'prescription.verify', entityType: 'Prescription', entityId: String(item._id) });

  res.json({ success: true, data: item });
});

export const rejectPrescription = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { reason } = req.body as z.infer<typeof rejectSchema>;
  const item = await Prescription.findOne({ _id: req.params.id, organizationId: orgId });
  if (!item) throw new AppError('Prescription not found', 404);

  item.status = 'rejected';
  item.rejectionReason = reason;
  item.verifiedBy = req.user!.id as any;
  item.verifiedAt = new Date();
  await item.save();
  await writeAudit({ organizationId: orgId, userId: req.user!.id as any, action: 'prescription.reject', entityType: 'Prescription', entityId: String(item._id) });

  res.json({ success: true, data: item });
});

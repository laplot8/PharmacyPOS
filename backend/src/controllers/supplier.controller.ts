import { Request, Response } from 'express';
import { z } from 'zod';
import { Supplier, SupplierPayment } from '../models/Supplier';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';
import { escapeRegex } from '../utils/validate';

export const supplierSchema = z.object({
  name: z.string().min(1).max(150),
  contactPerson: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional(),
  address: z.string().max(300).optional(),
});

export const supplierPaymentSchema = z.object({
  amount: z.number().positive(),
  method: z.enum(['cash', 'card', 'bank', 'wallet']),
  reference: z.string().max(80).optional(),
  notes: z.string().max(300).optional(),
});

export const listSuppliers = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { q, isActive } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (q) filter.name = new RegExp(escapeRegex(q), 'i');
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  const items = await Supplier.find(filter).sort({ name: 1 });
  res.json({ success: true, data: items });
});

export const getSupplier = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const supplier = await Supplier.findOne({ _id: req.params.id, organizationId: orgId });
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const supplier = await Supplier.create({ ...req.body, organizationId: orgId });
  res.status(201).json({ success: true, data: supplier });
});

export const updateSupplier = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const supplier = await Supplier.findOneAndUpdate({ _id: req.params.id, organizationId: orgId }, req.body, { new: true, runValidators: true });
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const setSupplierActive = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { isActive } = req.body as { isActive: boolean };
  const supplier = await Supplier.findOneAndUpdate({ _id: req.params.id, organizationId: orgId }, { isActive }, { new: true });
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const recordSupplierPayment = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const body = req.body as z.infer<typeof supplierPaymentSchema>;

  // Guard and decrement in one database operation so two concurrent payments cannot both
  // validate against the same stale balance and drive the supplier account negative.
  const supplier = await Supplier.findOneAndUpdate(
    { _id: req.params.id, organizationId: orgId, outstandingBalance: { $gte: body.amount } },
    { $inc: { outstandingBalance: -body.amount } },
    { new: true },
  );

  if (!supplier) {
    const existing = await Supplier.findOne({ _id: req.params.id, organizationId: orgId }).select('outstandingBalance');
    if (!existing) throw new AppError('Supplier not found', 404);
    throw new AppError(`Payment exceeds outstanding balance (${existing.outstandingBalance})`, 400);
  }

  let payment;
  try {
    payment = await SupplierPayment.create({
      ...body,
      organizationId: orgId,
      supplierId: supplier._id,
      recordedBy: req.user!.id,
    });
  } catch (err) {
    // A standalone MongoDB deployment cannot atomically span both documents. Restore the
    // supplier balance if the payment row cannot be persisted.
    await Supplier.updateOne(
      { _id: supplier._id, organizationId: orgId },
      { $inc: { outstandingBalance: body.amount } },
    ).catch(() => undefined);
    throw err;
  }

  await writeAudit({
    organizationId: orgId,
    userId: req.user!.id as any,
    action: 'supplier.payment',
    entityType: 'SupplierPayment',
    entityId: String(payment._id),
  }).catch((err) => console.error('Failed to write supplier payment audit log', err));

  res.status(201).json({ success: true, data: { payment, outstandingBalance: supplier.outstandingBalance } });
});

export const listSupplierPayments = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const payments = await SupplierPayment.find({ supplierId: req.params.id, organizationId: orgId }).populate('recordedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, data: payments });
});

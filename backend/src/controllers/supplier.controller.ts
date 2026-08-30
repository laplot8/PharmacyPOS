import { Request, Response } from 'express';
import { z } from 'zod';
import { Supplier, SupplierPayment } from '../models/Supplier';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { writeAudit } from '../models/AuditLog';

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
  const { q, isActive } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (q) filter.name = new RegExp(q, 'i');
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  const items = await Supplier.find(filter).sort({ name: 1 });
  res.json({ success: true, data: items });
});

export const getSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await Supplier.create(req.body);
  res.status(201).json({ success: true, data: supplier });
});

export const updateSupplier = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const setSupplierActive = asyncHandler(async (req: Request, res: Response) => {
  const { isActive } = req.body as { isActive: boolean };
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, { isActive }, { new: true });
  if (!supplier) throw new AppError('Supplier not found', 404);
  res.json({ success: true, data: supplier });
});

export const recordSupplierPayment = asyncHandler(async (req: Request, res: Response) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) throw new AppError('Supplier not found', 404);

  const body = req.body as z.infer<typeof supplierPaymentSchema>;
  if (body.amount > supplier.outstandingBalance) {
    throw new AppError(`Payment exceeds outstanding balance (${supplier.outstandingBalance})`, 400);
  }

  const payment = await SupplierPayment.create({ ...body, supplierId: supplier._id, recordedBy: req.user!.id });
  supplier.outstandingBalance -= body.amount;
  await supplier.save();

  await writeAudit({ userId: req.user!.id as any, action: 'supplier.payment', entityType: 'SupplierPayment', entityId: String(payment._id) });
  res.status(201).json({ success: true, data: { payment, outstandingBalance: supplier.outstandingBalance } });
});

export const listSupplierPayments = asyncHandler(async (req: Request, res: Response) => {
  const payments = await SupplierPayment.find({ supplierId: req.params.id }).populate('recordedBy', 'name').sort({ createdAt: -1 });
  res.json({ success: true, data: payments });
});

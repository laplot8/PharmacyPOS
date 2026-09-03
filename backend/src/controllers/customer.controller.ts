import { Request, Response } from 'express';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { Sale } from '../models/Sale';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';
import { escapeRegex } from '../utils/validate';

export const customerSchema = z.object({
  name: z.string().min(1).max(150),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional(),
  address: z.string().max(300).optional(),
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const { q, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = { organizationId: orgId };
  if (q) {
    const escaped = escapeRegex(q);
    filter.$or = [{ name: new RegExp(escaped, 'i') }, { phone: new RegExp(escaped, 'i') }];
  }

  const pageNum = Math.max(1, Number(page));
  const limitNum = Math.min(100, Math.max(1, Number(limit)));

  const [items, total] = await Promise.all([
    Customer.find(filter)
      .sort({ name: 1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum),
    Customer.countDocuments(filter),
  ]);
  res.json({ success: true, data: items, meta: { page: pageNum, limit: limitNum, total } });
});

export const getCustomer = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const customer = await Customer.findOne({ _id: req.params.id, organizationId: orgId });
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const customer = await Customer.create({ ...req.body, organizationId: orgId });
  res.status(201).json({ success: true, data: customer });
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const customer = await Customer.findOneAndUpdate({ _id: req.params.id, organizationId: orgId }, req.body, { new: true, runValidators: true });
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
});

export const getCustomerPurchaseHistory = asyncHandler(async (req: Request, res: Response) => {
  const orgId = req.organization?._id;
  if (!orgId) throw new AppError('Organization context required', 400);

  const customer = await Customer.findOne({ _id: req.params.id, organizationId: orgId });
  if (!customer) throw new AppError('Customer not found', 404);

  const sales = await Sale.find({ customerId: req.params.id, organizationId: orgId }).sort({ createdAt: -1 });
  const totalSpent = sales.reduce((sum, s) => sum + s.grandTotal, 0);

  res.json({ success: true, data: sales, meta: { totalOrders: sales.length, totalSpent, loyaltyPoints: customer.loyaltyPoints } });
});

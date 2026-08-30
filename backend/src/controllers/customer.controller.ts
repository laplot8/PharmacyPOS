import { Request, Response } from 'express';
import { z } from 'zod';
import { Customer } from '../models/Customer';
import { Sale } from '../models/Sale';
import { asyncHandler } from '../utils/asyncHandler';
import { AppError } from '../utils/AppError';

export const customerSchema = z.object({
  name: z.string().min(1).max(150),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional(),
  address: z.string().max(300).optional(),
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const { q, page = '1', limit = '20' } = req.query as Record<string, string>;
  const filter: Record<string, unknown> = {};
  if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { phone: new RegExp(q, 'i') }];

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
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await Customer.create(req.body);
  res.status(201).json({ success: true, data: customer });
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const customer = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!customer) throw new AppError('Customer not found', 404);
  res.json({ success: true, data: customer });
});

export const getCustomerPurchaseHistory = asyncHandler(async (req: Request, res: Response) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) throw new AppError('Customer not found', 404);

  const sales = await Sale.find({ customerId: req.params.id }).sort({ createdAt: -1 });
  const totalSpent = sales.reduce((sum, s) => sum + s.grandTotal, 0);

  res.json({ success: true, data: sales, meta: { totalOrders: sales.length, totalSpent, loyaltyPoints: customer.loyaltyPoints } });
});

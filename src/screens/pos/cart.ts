import { CartLine } from '../../types';

export const lineTotal = (l: CartLine): number => l.qty * l.unitPrice;

export interface CartTotals {
  subtotal: number;
  tax: number;
  total: number;
}

export const computeTotals = (lines: CartLine[], discount: number): CartTotals => {
  const subtotal = lines.reduce((s, l) => s + lineTotal(l), 0);
  const tax = lines.reduce((s, l) => s + (lineTotal(l) * l.taxRate) / 100, 0);
  const total = Math.max(0, subtotal - discount + tax);
  return { subtotal, tax, total };
};

export const cartUnitCount = (lines: CartLine[]): number =>
  lines.reduce((s, l) => s + l.qty, 0);

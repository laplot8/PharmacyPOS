import { computeTotals, lineTotal, cartUnitCount } from '../src/screens/pos/cart';
import { createIdempotencyKey } from '../src/api/client';
import { CartLine } from '../src/types';

describe('POS Cart Math & Financial Regression Tests', () => {
  const lineA: CartLine = {
    medicineId: 'med-1',
    name: 'Panadol',
    strength: '500mg',
    batchId: 'batch-1',
    batchNo: 'B-001',
    unitPrice: 10,
    taxRate: 5,
    maxQty: 20,
    qty: 3,
    requiresRx: false,
  };

  const lineB: CartLine = {
    medicineId: 'med-2',
    name: 'Amoxicillin',
    strength: '250mg',
    batchId: 'batch-2',
    batchNo: 'B-002',
    unitPrice: 20,
    taxRate: 10,
    maxQty: 10,
    qty: 2,
    requiresRx: true,
  };

  it('correctly calculates line total', () => {
    expect(lineTotal(lineA)).toBe(30);
    expect(lineTotal(lineB)).toBe(40);
  });

  it('correctly aggregates cart unit count', () => {
    expect(cartUnitCount([lineA, lineB])).toBe(5);
  });

  it('correctly computes totals without discount', () => {
    const totals = computeTotals([lineA, lineB], 0);
    // lineA: subtotal = 30, tax = 30 * 0.05 = 1.5
    // lineB: subtotal = 40, tax = 40 * 0.10 = 4.0
    // subtotal = 70, tax = 5.5, grandTotal = 75.5
    expect(totals.subtotal).toBe(70);
    expect(totals.tax).toBe(5.5);
    expect(totals.total).toBe(75.5);
  });

  it('correctly computes totals with valid discount', () => {
    const totals = computeTotals([lineA, lineB], 10);
    // subtotal = 70, discount = 10, tax = 5.5 -> total = 65.5
    expect(totals.subtotal).toBe(70);
    expect(totals.tax).toBe(5.5);
    expect(totals.total).toBe(65.5);
  });

  it('caps total at zero when discount exceeds total', () => {
    const totals = computeTotals([lineA], 500);
    expect(totals.total).toBe(0);
  });
});

describe('Idempotency Key Generation Tests', () => {
  it('generates valid RFC-compatible idempotency keys meeting length and format requirements', () => {
    const key1 = createIdempotencyKey('sale-checkout');
    const key2 = createIdempotencyKey('sale-checkout');
    expect(key1).not.toBe(key2);
    expect(key1.startsWith('sale-checkout:')).toBe(true);
    // IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9._:-]{8,160}$/
    const re = /^[A-Za-z0-9._:-]{8,160}$/;
    expect(re.test(key1)).toBe(true);
    expect(re.test(key2)).toBe(true);
  });

  it('sanitizes unsupported characters in scope', () => {
    const key = createIdempotencyKey('purchase return / test! @#');
    const re = /^[A-Za-z0-9._:-]{8,160}$/;
    expect(re.test(key)).toBe(true);
    expect(key.length).toBeGreaterThanOrEqual(8);
    expect(key.length).toBeLessThanOrEqual(160);
  });
});

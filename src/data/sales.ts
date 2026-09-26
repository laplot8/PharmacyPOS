import { PurchaseReturn, Sale, SaleReturn, SaleItem } from '../types';

const at = (offsetDays: number, hour: number, minute: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const item = (
  medicineId: string, name: string, strength: string, batchId: string, batchNo: string,
  qty: number, unitPrice: number, taxRate: number,
): SaleItem => ({ medicineId, name, strength, batchId, batchNo, qty, unitPrice, taxRate });

export const sales: Sale[] = [
  {
    id: 'SAL-352', invoiceNo: 'INV-2026-0352', at: at(0, 9, 42), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-003', customerName: 'Bilal Sheikh',
    items: [
      item('MED-001', 'Panadol Extra', '500mg/65mg', 'BAT-001', 'PE-2401', 10, 55, 0),
      item('MED-015', 'Disprin Regular', '300mg', 'BAT-018', 'DP-2408', 20, 30, 0),
      item('MED-010', 'Vitamin C 1000', '1000mg', 'BAT-013', 'VC-2422', 2, 290, 5),
    ],
    subtotal: 1730, discount: 0, tax: 29, total: 1759,
    payments: [{ method: 'cash', amount: 2000, change: 241 }], status: 'completed',
  },
  {
    id: 'SAL-351', invoiceNo: 'INV-2026-0351', at: at(0, 10, 15), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-006', customerName: 'Zainab Malik',
    items: [
      item('MED-006', 'Nexum 40', '40mg', 'BAT-008', 'NX-2420', 4, 350, 0),
      item('MED-007', 'Telfast 180', '180mg', 'BAT-010', 'TF-2431', 2, 420, 0),
    ],
    subtotal: 2240, discount: 100, tax: 0, total: 2140,
    payments: [{ method: 'card', amount: 2140, reference: '**** 4421' }], status: 'completed',
  },
  {
    id: 'SAL-350', invoiceNo: 'INV-2026-0350', at: at(1, 16, 30), cashierId: 'USR-003', cashierName: 'Bilal Ahmed',
    customerId: 'CUS-001', customerName: 'Ahmed Ali',
    items: [
      item('MED-009', 'Centrum Adults', '30 tabs', 'BAT-012', 'CT-2409', 1, 1950, 5),
      item('MED-002', 'Brufen 400', '400mg', 'BAT-003', 'BF-2318', 6, 75, 0),
    ],
    subtotal: 2400, discount: 0, tax: 97.5, total: 2497.5,
    payments: [
      { method: 'cash', amount: 1500 },
      { method: 'wallet', amount: 997.5, reference: 'JazzCash-2231' },
    ], status: 'completed',
  },
  {
    id: 'SAL-349', invoiceNo: 'INV-2026-0349', at: at(2, 12, 5), cashierId: 'USR-002', cashierName: 'Sara Khan',
    items: [
      item('MED-001', 'Panadol Extra', '500mg/65mg', 'BAT-001', 'PE-2401', 13, 55, 0),
      item('MED-014', 'Arinac Forte', '60mg/2.5mg', 'BAT-017', 'AR-2419', 10, 175, 0),
    ],
    subtotal: 2465, discount: 0, tax: 0, total: 2465,
    payments: [{ method: 'cash', amount: 2500, change: 35 }], status: 'completed',
  },
  {
    id: 'SAL-348', invoiceNo: 'INV-2026-0348', at: at(2, 18, 40), cashierId: 'USR-003', cashierName: 'Bilal Ahmed',
    customerId: 'CUS-004', customerName: 'Ayesha Khan',
    items: [item('MED-003', 'Augmentin 625', '625mg', 'BAT-004', 'AG-2410', 5, 585, 0)],
    subtotal: 2925, discount: 125, tax: 0, total: 2800,
    payments: [{ method: 'bank', amount: 2800, reference: 'IBFT-99120' }], status: 'completed',
  },
  {
    id: 'SAL-347', invoiceNo: 'INV-2026-0347', at: at(3, 11, 20), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-002', customerName: 'Fatima Noor',
    items: [
      item('MED-012', 'Betadine Ointment', '10%', 'BAT-015', 'BT-2405', 2, 330, 0),
      item('MED-001', 'Panadol Extra', '500mg/65mg', 'BAT-001', 'PE-2401', 8, 55, 0),
    ],
    subtotal: 1100, discount: 0, tax: 0, total: 1100,
    payments: [{ method: 'cash', amount: 1200, change: 100 }], status: 'completed',
  },
  {
    id: 'SAL-346', invoiceNo: 'INV-2026-0346', at: at(3, 15, 55), cashierId: 'USR-004', cashierName: 'Fatima Zahra',
    items: [item('MED-005', 'Flagyl 400', '400mg', 'BAT-007', 'FL-2415', 12, 140, 0)],
    subtotal: 1680, discount: 0, tax: 0, total: 1680,
    payments: [{ method: 'card', amount: 1680, reference: '**** 9032' }], status: 'completed',
  },
  {
    id: 'SAL-345', invoiceNo: 'INV-2026-0345', at: at(4, 10, 5), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-005', customerName: 'Usman Tariq',
    items: [
      item('MED-011', 'Concor 5', '5mg', 'BAT-014', 'CC-2411', 8, 510, 0),
      item('MED-001', 'Panadol Extra', '500mg/65mg', 'BAT-001', 'PE-2401', 15, 55, 0),
    ],
    subtotal: 4905, discount: 200, tax: 0, total: 4705,
    payments: [{ method: 'bank', amount: 4705, reference: 'TT-77201' }], status: 'partial-refund',
  },
  {
    id: 'SAL-344', invoiceNo: 'INV-2026-0344', at: at(4, 17, 25), cashierId: 'USR-003', cashierName: 'Bilal Ahmed',
    items: [
      item('MED-003', 'Augmentin 625', '625mg', 'BAT-004', 'AG-2410', 5, 585, 0),
      item('MED-008', 'Benadryl Syrup', '12.5mg/5ml', 'BAT-011', 'BD-2418', 3, 240, 0),
    ],
    subtotal: 3645, discount: 0, tax: 0, total: 3645,
    payments: [{ method: 'cash', amount: 4000, change: 355 }], status: 'completed',
  },
  {
    id: 'SAL-343', invoiceNo: 'INV-2026-0343', at: at(5, 13, 10), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-007', customerName: 'Hamza Iqbal',
    items: [
      item('MED-010', 'Vitamin C 1000', '1000mg', 'BAT-013', 'VC-2422', 5, 290, 5),
      item('MED-009', 'Centrum Adults', '30 tabs', 'BAT-012', 'CT-2409', 2, 1950, 5),
    ],
    subtotal: 5350, discount: 350, tax: 250, total: 5250,
    payments: [{ method: 'wallet', amount: 5250, reference: 'EasyPaisa-5510' }], status: 'completed',
  },
  {
    id: 'SAL-342', invoiceNo: 'INV-2026-0342', at: at(5, 19, 45), cashierId: 'USR-004', cashierName: 'Fatima Zahra',
    items: [item('MED-014', 'Arinac Forte', '60mg/2.5mg', 'BAT-017', 'AR-2419', 8, 175, 0)],
    subtotal: 1400, discount: 0, tax: 0, total: 1400,
    payments: [{ method: 'cash', amount: 1500, change: 100 }], status: 'completed',
  },
  {
    id: 'SAL-341', invoiceNo: 'INV-2026-0341', at: at(6, 14, 35), cashierId: 'USR-002', cashierName: 'Sara Khan',
    customerId: 'CUS-008', customerName: 'Sana Yousaf',
    items: [
      item('MED-001', 'Panadol Extra', '500mg/65mg', 'BAT-001', 'PE-2401', 12, 55, 0),
      item('MED-002', 'Brufen 400', '400mg', 'BAT-003', 'BF-2318', 10, 75, 0),
      item('MED-006', 'Nexum 40', '40mg', 'BAT-008', 'NX-2420', 6, 350, 0),
    ],
    subtotal: 3160, discount: 160, tax: 0, total: 3000,
    payments: [{ method: 'card', amount: 3000, reference: '**** 1187' }], status: 'completed',
  },
  {
    id: 'SAL-340', invoiceNo: 'INV-2026-0340', at: at(6, 11, 15), cashierId: 'USR-003', cashierName: 'Bilal Ahmed',
    items: [item('MED-015', 'Disprin Regular', '300mg', 'BAT-018', 'DP-2408', 30, 30, 0)],
    subtotal: 900, discount: 0, tax: 0, total: 900,
    payments: [{ method: 'cash', amount: 1000, change: 100 }], status: 'refunded',
  },
];

export const saleReturns: SaleReturn[] = [
  {
    id: 'RET-101', returnNo: 'RET-2026-0031', saleId: 'SAL-345', invoiceNo: 'INV-2026-0345',
    at: at(3, 16, 0), by: 'Ahmed Raza',
    items: [{ medicineId: 'MED-001', name: 'Panadol Extra', qty: 5, unitPrice: 55 }],
    amount: 275, reason: 'Wrong item purchased', restock: true, status: 'approved',
  },
  {
    id: 'RET-102', returnNo: 'RET-2026-0032', saleId: 'SAL-340', invoiceNo: 'INV-2026-0340',
    at: at(5, 12, 30), by: 'Ahmed Raza',
    items: [{ medicineId: 'MED-015', name: 'Disprin Regular', qty: 30, unitPrice: 30 }],
    amount: 900, reason: 'Customer returned full strip — adverse reaction', restock: false, status: 'approved',
  },
  {
    id: 'RET-103', returnNo: 'RET-2026-0033', saleId: 'SAL-347', invoiceNo: 'INV-2026-0347',
    at: at(1, 10, 45), by: 'Sara Khan',
    items: [{ medicineId: 'MED-012', name: 'Betadine Ointment', qty: 1, unitPrice: 330 }],
    amount: 330, reason: 'Seal opened before purchase', restock: false, status: 'pending',
  },
];

export const purchaseReturns: PurchaseReturn[] = [
  {
    id: 'PRET-101', returnNo: 'PRET-2026-0012', purchaseId: 'PUR-102', poNo: 'PO-2026-0145',
    supplierId: 'SUP-001', at: at(28, 14, 0), by: 'Ahmed Raza',
    items: [{ name: 'Panadol Extra', qty: 10, unitCost: 38 }],
    amount: 380, reason: 'Packaging damaged during delivery', status: 'approved',
  },
  {
    id: 'PRET-102', returnNo: 'PRET-2026-0013', purchaseId: 'PUR-104', poNo: 'PO-2026-0147',
    supplierId: 'SUP-003', at: at(22, 11, 30), by: 'Fatima Zahra',
    items: [{ name: 'Nexum 40', qty: 5, unitCost: 260 }],
    amount: 1300, reason: 'Near-expiry batch supplied', status: 'pending',
  },
];

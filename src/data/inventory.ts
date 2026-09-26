import { Batch, StockTransaction } from '../types';

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

const past = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  d.setHours(11, 0, 0, 0);
  return d.toISOString();
};

export const batches: Batch[] = [
  // Panadol Extra
  { id: 'BAT-001', medicineId: 'MED-001', batchNo: 'PE-2401', expiry: day(420), quantity: 240, purchasePrice: 38, receivedAt: past(60), supplierId: 'SUP-001' },
  { id: 'BAT-002', medicineId: 'MED-001', batchNo: 'PE-2402', expiry: day(24), quantity: 60, purchasePrice: 38, receivedAt: past(30), supplierId: 'SUP-001' },
  // Brufen
  { id: 'BAT-003', medicineId: 'MED-002', batchNo: 'BF-2318', expiry: day(300), quantity: 85, purchasePrice: 52, receivedAt: past(45), supplierId: 'SUP-002' },
  // Augmentin
  { id: 'BAT-004', medicineId: 'MED-003', batchNo: 'AG-2410', expiry: day(180), quantity: 40, purchasePrice: 440, receivedAt: past(20), supplierId: 'SUP-003' },
  { id: 'BAT-005', medicineId: 'MED-003', batchNo: 'AG-2388', expiry: day(9), quantity: 18, purchasePrice: 435, receivedAt: past(75), supplierId: 'SUP-003' },
  // Ciproxin
  { id: 'BAT-006', medicineId: 'MED-004', batchNo: 'CX-2277', expiry: day(-12), quantity: 22, purchasePrice: 180, receivedAt: past(120), supplierId: 'SUP-005' },
  // Flagyl
  { id: 'BAT-007', medicineId: 'MED-005', batchNo: 'FL-2415', expiry: day(260), quantity: 90, purchasePrice: 95, receivedAt: past(18), supplierId: 'SUP-003' },
  // Nexum
  { id: 'BAT-008', medicineId: 'MED-006', batchNo: 'NX-2420', expiry: day(340), quantity: 55, purchasePrice: 260, receivedAt: past(25), supplierId: 'SUP-003' },
  { id: 'BAT-009', medicineId: 'MED-006', batchNo: 'NX-2390', expiry: day(38), quantity: 14, purchasePrice: 255, receivedAt: past(70), supplierId: 'SUP-003' },
  // Telfast
  { id: 'BAT-010', medicineId: 'MED-007', batchNo: 'TF-2431', expiry: day(410), quantity: 42, purchasePrice: 310, receivedAt: past(15), supplierId: 'SUP-001' },
  // Benadryl
  { id: 'BAT-011', medicineId: 'MED-008', batchNo: 'BD-2418', expiry: day(220), quantity: 26, purchasePrice: 175, receivedAt: past(22), supplierId: 'SUP-004' },
  // Centrum
  { id: 'BAT-012', medicineId: 'MED-009', batchNo: 'CT-2409', expiry: day(540), quantity: 18, purchasePrice: 1450, receivedAt: past(28), supplierId: 'SUP-004' },
  // Vitamin C
  { id: 'BAT-013', medicineId: 'MED-010', batchNo: 'VC-2422', expiry: day(365), quantity: 70, purchasePrice: 210, receivedAt: past(16), supplierId: 'SUP-005' },
  // Concor
  { id: 'BAT-014', medicineId: 'MED-011', batchNo: 'CC-2411', expiry: day(290), quantity: 12, purchasePrice: 380, receivedAt: past(21), supplierId: 'SUP-002' },
  // Betadine
  { id: 'BAT-015', medicineId: 'MED-012', batchNo: 'BT-2405', expiry: day(480), quantity: 30, purchasePrice: 240, receivedAt: past(35), supplierId: 'SUP-004' },
  // Ventolin
  { id: 'BAT-016', medicineId: 'MED-013', batchNo: 'VT-2414', expiry: day(95), quantity: 6, purchasePrice: 520, receivedAt: past(40), supplierId: 'SUP-001' },
  // Arinac
  { id: 'BAT-017', medicineId: 'MED-014', batchNo: 'AR-2419', expiry: day(150), quantity: 110, purchasePrice: 120, receivedAt: past(12), supplierId: 'SUP-006' },
  // Disprin
  { id: 'BAT-018', medicineId: 'MED-015', batchNo: 'DP-2408', expiry: day(200), quantity: 45, purchasePrice: 18, receivedAt: past(50), supplierId: 'SUP-005' },
  // Tobradex
  { id: 'BAT-019', medicineId: 'MED-016', batchNo: 'TD-2402', expiry: day(26), quantity: 9, purchasePrice: 560, receivedAt: past(33), supplierId: 'SUP-004' },
  // expired batch for demo
  { id: 'BAT-020', medicineId: 'MED-007', batchNo: 'TF-2370', expiry: day(-30), quantity: 7, purchasePrice: 305, receivedAt: past(160), supplierId: 'SUP-001' },
];

export const stockTransactions: StockTransaction[] = [
  { id: 'TX-1001', medicineId: 'MED-001', batchId: 'BAT-001', type: 'purchase', qty: 300, ref: 'PO-2026-0140', by: 'Ahmed Raza', at: past(60) },
  { id: 'TX-1002', medicineId: 'MED-001', batchId: 'BAT-001', type: 'sale', qty: -35, ref: 'INV-2026-0338', by: 'Sara Khan', at: past(6) },
  { id: 'TX-1003', medicineId: 'MED-001', batchId: 'BAT-001', type: 'sale', qty: -12, ref: 'INV-2026-0341', by: 'Sara Khan', at: past(5) },
  { id: 'TX-1022', medicineId: 'MED-001', batchId: 'BAT-001', type: 'sale', qty: -13, ref: 'INV-2026-0349', by: 'Bilal Ahmed', at: past(3) },  { id: 'TX-1004', medicineId: 'MED-001', batchId: 'BAT-002', type: 'purchase', qty: 60, ref: 'PO-2026-0145', by: 'Ahmed Raza', at: past(30) },
  { id: 'TX-1005', medicineId: 'MED-003', batchId: 'BAT-004', type: 'purchase', qty: 40, ref: 'PO-2026-0146', by: 'Ahmed Raza', at: past(20) },
  { id: 'TX-1006', medicineId: 'MED-003', batchId: 'BAT-004', type: 'sale', qty: -5, ref: 'INV-2026-0344', by: 'Sara Khan', at: past(4) },
  { id: 'TX-1007', medicineId: 'MED-006', batchId: 'BAT-008', type: 'purchase', qty: 60, ref: 'PO-2026-0147', by: 'Ahmed Raza', at: past(25) },
  { id: 'TX-1008', medicineId: 'MED-014', batchId: 'BAT-017', type: 'purchase', qty: 130, ref: 'PO-2026-0148', by: 'Ahmed Raza', at: past(12) },
  { id: 'TX-1009', medicineId: 'MED-014', batchId: 'BAT-017', type: 'adjustment', qty: -20, reason: 'Damaged in storage', by: 'Ahmed Raza', at: past(10) },
  { id: 'TX-1010', medicineId: 'MED-015', batchId: 'BAT-018', type: 'sale', qty: -30, ref: 'INV-2026-0350', by: 'Sara Khan', at: past(2) },
  { id: 'TX-1023', medicineId: 'MED-015', batchId: 'BAT-018', type: 'adjustment', qty: -25, reason: 'Stock count correction', by: 'Ahmed Raza', at: past(1) },
  { id: 'TX-1011', medicineId: 'MED-007', batchId: 'BAT-020', type: 'disposal', qty: -3, reason: 'Expired — destroyed', by: 'Ahmed Raza', at: past(8) },
  { id: 'TX-1012', medicineId: 'MED-013', batchId: 'BAT-016', type: 'sale', qty: -2, ref: 'INV-2026-0352', by: 'Sara Khan', at: past(1) },
];

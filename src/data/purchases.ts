import { Purchase } from '../types';

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  d.setHours(11, 15, 0, 0);
  return d.toISOString();
};

export const purchases: Purchase[] = [
  {
    id: 'PUR-101', poNo: 'PO-2026-0140', supplierId: 'SUP-001', supplierName: 'Martin Dow Traders',
    at: day(60), status: 'received', createdBy: 'Ahmed Raza', receivedAt: day(58),
    items: [
      { medicineId: 'MED-001', name: 'Panadol Extra', batchNo: 'PE-2401', qty: 300, unitCost: 38, expiry: '2027-10-20', taxRate: 0 },
      { medicineId: 'MED-013', name: 'Ventolin Inhaler', batchNo: 'VT-2414', qty: 10, unitCost: 520, expiry: '2026-12-01', taxRate: 0 },
    ],
    subtotal: 16400, discount: 400, tax: 0, total: 16000,
  },
  {
    id: 'PUR-102', poNo: 'PO-2026-0145', supplierId: 'SUP-001', supplierName: 'Martin Dow Traders',
    at: day(30), status: 'received', createdBy: 'Ahmed Raza', receivedAt: day(30),
    items: [{ medicineId: 'MED-001', name: 'Panadol Extra', batchNo: 'PE-2402', qty: 60, unitCost: 38, expiry: '2026-09-21', taxRate: 0 }],
    subtotal: 2280, discount: 0, tax: 0, total: 2280,
  },
  {
    id: 'PUR-103', poNo: 'PO-2026-0146', supplierId: 'SUP-003', supplierName: 'Getz Pharma Supplies',
    at: day(20), status: 'received', createdBy: 'Ahmed Raza', receivedAt: day(20),
    items: [{ medicineId: 'MED-003', name: 'Augmentin 625', batchNo: 'AG-2410', qty: 40, unitCost: 440, expiry: '2027-02-24', taxRate: 0 }],
    subtotal: 17600, discount: 0, tax: 0, total: 17600,
  },
  {
    id: 'PUR-104', poNo: 'PO-2026-0147', supplierId: 'SUP-003', supplierName: 'Getz Pharma Supplies',
    at: day(25), status: 'received', createdBy: 'Fatima Zahra', receivedAt: day(25),
    items: [{ medicineId: 'MED-006', name: 'Nexum 40', batchNo: 'NX-2420', qty: 60, unitCost: 260, expiry: '2027-07-20', taxRate: 0 }],
    subtotal: 15600, discount: 600, tax: 0, total: 15000,
  },
  {
    id: 'PUR-105', poNo: 'PO-2026-0148', supplierId: 'SUP-006', supplierName: 'Searle Company Depot',
    at: day(12), status: 'received', createdBy: 'Ahmed Raza', receivedAt: day(12),
    items: [{ medicineId: 'MED-014', name: 'Arinac Forte', batchNo: 'AR-2419', qty: 130, unitCost: 120, expiry: '2027-01-15', taxRate: 0 }],
    subtotal: 15600, discount: 0, tax: 0, total: 15600,
  },
  {
    id: 'PUR-106', poNo: 'PO-2026-0149', supplierId: 'SUP-005', supplierName: 'Bayer HealthCare Direct',
    at: day(3), status: 'ordered', createdBy: 'Ahmed Raza',
    items: [
      { medicineId: 'MED-011', name: 'Concor 5', batchNo: 'CC-2425', qty: 40, unitCost: 380, expiry: '2027-08-01', taxRate: 0 },
      { medicineId: 'MED-004', name: 'Ciproxin 500', batchNo: 'CX-2320', qty: 30, unitCost: 180, expiry: '2027-03-10', taxRate: 0 },
    ],
    subtotal: 20600, discount: 0, tax: 0, total: 20600, notes: 'Replace expired Ciproxin stock.',
  },
  {
    id: 'PUR-107', poNo: 'PO-2026-0150', supplierId: 'SUP-004', supplierName: 'Global Meds Traders',
    at: day(1), status: 'draft', createdBy: 'Ahmed Raza',
    items: [{ medicineId: 'MED-016', name: 'Tobradex Eye Drops', batchNo: 'TD-2430', qty: 12, unitCost: 560, expiry: '2027-06-01', taxRate: 0 }],
    subtotal: 6720, discount: 0, tax: 0, total: 6720,
  },
];

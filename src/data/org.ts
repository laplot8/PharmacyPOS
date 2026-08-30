import { AppNotification, AuditEntry, LoginActivity, PharmacyInfo, User } from '../types';

const at = (offsetDays: number, hour: number, minute: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const minsAgo = (mins: number) => new Date(Date.now() - mins * 60000).toISOString();

export const users: User[] = [
  { id: 'USR-001', name: 'Ahmed Raza', email: 'admin@pharmatech.pk', phone: '0300-1112233', role: 'admin', status: 'active', lastLogin: minsAgo(35), createdAt: at(700, 9, 0) },
  { id: 'USR-002', name: 'Sara Khan', email: 'sara.khan@pharmatech.pk', phone: '0321-2223344', role: 'cashier', status: 'active', lastLogin: minsAgo(12), createdAt: at(365, 9, 0) },
  { id: 'USR-003', name: 'Bilal Ahmed', email: 'bilal.ahmed@pharmatech.pk', phone: '0333-3334455', role: 'cashier', status: 'active', lastLogin: at(1, 17, 50), createdAt: at(300, 9, 0) },
  { id: 'USR-004', name: 'Fatima Zahra', email: 'fatima.zahra@pharmatech.pk', phone: '0345-4445566', role: 'admin', status: 'active', lastLogin: at(2, 10, 5), createdAt: at(240, 9, 0) },
  { id: 'USR-005', name: 'Usman Tariq', email: 'usman.tariq@pharmatech.pk', phone: '0301-5556677', role: 'cashier', status: 'inactive', lastLogin: at(45, 18, 20), createdAt: at(180, 9, 0) },
];

export const loginActivities: Record<string, LoginActivity[]> = {
  'USR-001': [
    { id: 'LA-101', at: minsAgo(35), device: 'Samsung SM-A055F', ip: '39.51.211.10', result: 'success' },
    { id: 'LA-102', at: at(1, 9, 2), device: 'Samsung SM-A055F', ip: '39.51.211.10', result: 'success' },
    { id: 'LA-103', at: at(3, 20, 41), device: 'Unknown device', ip: '103.22.140.8', result: 'failed' },
    { id: 'LA-104', at: at(4, 8, 55), device: 'Samsung SM-A055F', ip: '39.51.211.10', result: 'success' },
  ],
  'USR-002': [
    { id: 'LA-201', at: minsAgo(12), device: 'Samsung SM-A055F', ip: '39.51.211.44', result: 'success' },
    { id: 'LA-202', at: at(1, 8, 58), device: 'Samsung SM-A055F', ip: '39.51.211.44', result: 'success' },
    { id: 'LA-203', at: at(2, 9, 1), device: 'Samsung SM-A055F', ip: '39.51.211.44', result: 'success' },
  ],
  'USR-003': [
    { id: 'LA-301', at: at(1, 17, 50), device: 'Infinix X6819', ip: '119.73.100.2', result: 'success' },
    { id: 'LA-302', at: at(2, 9, 10), device: 'Infinix X6819', ip: '119.73.100.2', result: 'success' },
  ],
  'USR-004': [
    { id: 'LA-401', at: at(2, 10, 5), device: 'iPhone 13', ip: '39.44.15.90', result: 'success' },
    { id: 'LA-402', at: at(5, 12, 32), device: 'iPhone 13', ip: '39.44.15.90', result: 'success' },
  ],
  'USR-005': [
    { id: 'LA-501', at: at(45, 18, 20), device: 'Oppo CPH2219', ip: '110.93.240.6', result: 'success' },
  ],
};

export const notifications: AppNotification[] = [
  { id: 'NTF-101', type: 'stock', title: 'Low stock alert', message: 'Ventolin Inhaler is below the minimum level (6 left, min 10).', at: minsAgo(18), read: false },
  { id: 'NTF-102', type: 'expiry', title: 'Batch expiring soon', message: 'Augmentin 625 batch AG-2388 expires in 9 days.', at: minsAgo(52), read: false },
  { id: 'NTF-103', type: 'sale', title: 'New sale completed', message: 'Invoice INV-2026-0351 — Rs 2,140.00 received via card.', at: minsAgo(95), read: false },
  { id: 'NTF-104', type: 'payment', title: 'Supplier payment due', message: 'Getz Pharma Supplies outstanding is Rs 152,300.00.', at: at(0, 9, 5), read: false },
  { id: 'NTF-105', type: 'security', title: 'New login detected', message: 'Sara Khan signed in from Samsung SM-A055F.', at: minsAgo(12), read: true },
  { id: 'NTF-106', type: 'expiry', title: 'Expired stock detected', message: 'Ciproxin 500 batch CX-2277 expired 12 days ago. Dispose required.', at: at(1, 10, 0), read: true },
  { id: 'NTF-107', type: 'stock', title: 'Low stock alert', message: 'Concor 5 is below the minimum level (12 left, min 15).', at: at(1, 12, 30), read: true },
  { id: 'NTF-108', type: 'system', title: 'Daily backup completed', message: 'Cloud backup finished at 3:00 AM — 128 MB uploaded.', at: at(1, 3, 0), read: true },
];

export const auditEntries: AuditEntry[] = [
  { id: 'AUD-101', action: 'Stock Adjustment', entity: 'Batch AR-2419', by: 'Ahmed Raza', at: at(1, 10, 15), details: 'Reduced by 20 — damaged in storage' },
  { id: 'AUD-102', action: 'Sale Completed', entity: 'INV-2026-0351', by: 'Sara Khan', at: at(0, 10, 15), details: 'Rs 2,140.00 via card' },
  { id: 'AUD-103', action: 'User Login', entity: 'Session', by: 'Sara Khan', at: minsAgo(12), details: 'Samsung SM-A055F' },
  { id: 'AUD-104', action: 'Purchase Received', entity: 'PO-2026-0148', by: 'Ahmed Raza', at: at(12, 11, 40), details: '130 units of Arinac Forte' },
  { id: 'AUD-105', action: 'Supplier Payment', entity: 'Global Meds Traders', by: 'Ahmed Raza', at: at(5, 14, 20), details: 'Rs 60,000.00 cash' },
  { id: 'AUD-106', action: 'Prescription Rejected', entity: 'RX-204', by: 'Ahmed Raza', at: at(3, 18, 5), details: 'Image unreadable' },
  { id: 'AUD-107', action: 'Medicine Updated', entity: 'Ventolin Inhaler', by: 'Fatima Zahra', at: at(6, 15, 45), details: 'Sale price changed Rs 680 → 690' },
  { id: 'AUD-108', action: 'Disposal', entity: 'Batch TF-2370', by: 'Ahmed Raza', at: at(8, 9, 30), details: '3 units destroyed — expired' },
];

export const pharmacyInfo: PharmacyInfo = {
  name: 'Pharmatech Pharmacy',
  phone: '042-35778900',
  email: 'care@pharmatech.pk',
  address: 'Shop 12, Main Boulevard, Gulberg III, Lahore',
  license: 'DRAP-LHR-2024-0891',
  footer: 'Thank you for your visit! Get well soon.',
};

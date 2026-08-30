import { Customer, Supplier, SupplierPayment } from '../types';

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};

export const suppliers: Supplier[] = [
  { id: 'SUP-001', name: 'Martin Dow Traders', contactPerson: 'Imran Sheikh', phone: '0301-2345671', email: 'sales@martindowdistributors.pk', address: 'Plot 14, Industrial Area, Karachi', outstanding: 84500, createdAt: day(700) },
  { id: 'SUP-002', name: 'Abbott Distribution', contactPerson: 'Nadia Aslam', phone: '0321-3456782', email: 'orders@abbott-dist.pk', address: '12-A, Ferozepur Road, Lahore', outstanding: 0, createdAt: day(650) },
  { id: 'SUP-003', name: 'Getz Pharma Supplies', contactPerson: 'Kashif Mehmood', phone: '0333-4567893', email: 'kashif@getzsupplies.pk', address: 'Sector 23, Korangi, Karachi', outstanding: 152300, createdAt: day(600) },
  { id: 'SUP-004', name: 'Global Meds Traders', contactPerson: 'Rashid Ali', phone: '0345-5678904', email: 'info@globalmeds.pk', address: 'Hall Road, Rawalpindi', outstanding: 0, createdAt: day(540) },
  { id: 'SUP-005', name: 'Bayer HealthCare Direct', contactPerson: 'Sobia Nawaz', phone: '0300-6789015', email: 'sofia.n@bayer-direct.pk', address: 'Blue Area, Islamabad', outstanding: 47200, createdAt: day(480) },
  { id: 'SUP-006', name: 'Searle Company Depot', contactPerson: 'Tariq Jameel', phone: '0311-7890126', email: 'depot@searle.pk', address: 'DHA Phase 5, Karachi', outstanding: 0, createdAt: day(420) },
];

export const supplierPayments: SupplierPayment[] = [
  { id: 'PAY-001', supplierId: 'SUP-001', amount: 50000, method: 'bank', reference: 'TT-88231', note: 'Partial settlement', at: day(20), by: 'Ahmed Raza' },
  { id: 'PAY-002', supplierId: 'SUP-003', amount: 100000, method: 'cash', note: 'Cash on delivery clearance', at: day(15), by: 'Ahmed Raza' },
  { id: 'PAY-003', supplierId: 'SUP-002', amount: 80000, method: 'bank', reference: 'IBFT-55102', at: day(30), by: 'Ahmed Raza' },
  { id: 'PAY-004', supplierId: 'SUP-005', amount: 25000, method: 'wallet', reference: 'Easypaisa-7782', at: day(9), by: 'Sara Khan' },
  { id: 'PAY-005', supplierId: 'SUP-004', amount: 60000, method: 'cash', note: 'Weekly clearing', at: day(5), by: 'Ahmed Raza' },
];

export const customers: Customer[] = [
  { id: 'CUS-001', name: 'Ahmed Ali', phone: '0300-1234567', email: 'ahmed.ali@gmail.com', address: 'Gulberg III, Lahore', loyaltyPoints: 320, createdAt: day(400) },
  { id: 'CUS-002', name: 'Fatima Noor', phone: '0321-2345678', email: 'fatima.noor@gmail.com', loyaltyPoints: 150, createdAt: day(320) },
  { id: 'CUS-003', name: 'Bilal Sheikh', phone: '0333-3456789', address: 'DHA Phase 4, Karachi', loyaltyPoints: 540, createdAt: day(280) },
  { id: 'CUS-004', name: 'Ayesha Khan', phone: '0345-4567890', email: 'ayesha.k@outlook.com', loyaltyPoints: 85, createdAt: day(200) },
  { id: 'CUS-005', name: 'Usman Tariq', phone: '0301-5678901', loyaltyPoints: 210, createdAt: day(150) },
  { id: 'CUS-006', name: 'Zainab Malik', phone: '0312-6789012', email: 'zainab.malik@gmail.com', address: 'F-10 Markaz, Islamabad', loyaltyPoints: 610, createdAt: day(120) },
  { id: 'CUS-007', name: 'Hamza Iqbal', phone: '0308-7890123', loyaltyPoints: 45, createdAt: day(60) },
  { id: 'CUS-008', name: 'Sana Yousaf', phone: '0334-8901234', email: 'sana.yousaf@gmail.com', loyaltyPoints: 275, createdAt: day(30) },
];

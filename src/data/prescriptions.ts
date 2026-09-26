import { Prescription } from '../types';

const at = (offsetDays: number, hour: number, minute: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offsetDays);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

export const prescriptions: Prescription[] = [
  {
    id: 'RX-201', patientName: 'Ahmed Ali', customerId: 'CUS-001', doctor: 'Dr. Kamran Siddiqui',
    date: at(2, 10, 30), source: 'upload', status: 'attached',
    items: [
      { name: 'Augmentin 625', dosage: '1 tab twice daily' },
      { name: 'Nexum 40', dosage: '1 capsule before breakfast' },
    ],
    images: ['rx-201-1.jpg'], notes: 'Attached to invoice INV-2026-0348.', linkedSaleId: 'SAL-348',
    reviewedBy: 'Ahmed Raza',
  },
  {
    id: 'RX-202', patientName: 'Zainab Malik', customerId: 'CUS-006', doctor: 'Dr. Sana Raheel',
    date: at(1, 15, 20), source: 'camera', status: 'verified',
    items: [
      { name: 'Concor 5', dosage: '1 tab daily' },
      { name: 'Panadol Extra', dosage: 'As needed for pain' },
    ],
    images: ['rx-202-1.jpg'], notes: 'Hypertension follow-up.', reviewedBy: 'Ahmed Raza',
  },
  {
    id: 'RX-203', patientName: 'Bilal Sheikh', customerId: 'CUS-003', doctor: 'Dr. Faisal Qureshi',
    date: at(0, 9, 5), source: 'camera', status: 'pending',
    items: [
      { name: 'Ciproxin 500', dosage: '1 tab twice daily' },
      { name: 'Flagyl 400', dosage: '1 tab three times daily' },
    ],
    images: ['rx-203-1.jpg', 'rx-203-2.jpg'],
  },
  {
    id: 'RX-204', patientName: 'Ayesha Khan', customerId: 'CUS-004', doctor: 'Dr. Nida Anwar',
    date: at(3, 17, 45), source: 'upload', status: 'rejected',
    items: [{ name: 'Ventolin Inhaler', dosage: '2 puffs when needed' }],
    images: ['rx-204-1.jpg'], notes: 'Image blurry — dose illegible.', rejectReason: 'Prescription image unreadable, ask customer for a clearer copy.',
    reviewedBy: 'Ahmed Raza',
  },
  {
    id: 'RX-205', patientName: 'Usman Tariq', customerId: 'CUS-005', doctor: 'Dr. Kamran Siddiqui',
    date: at(5, 12, 10), source: 'camera', status: 'verified',
    items: [
      { name: 'Telfast 180', dosage: '1 tab daily' },
      { name: 'Arinac Forte', dosage: '1 tab at night' },
    ],
    images: ['rx-205-1.jpg'], reviewedBy: 'Fatima Zahra',
  },
  {
    id: 'RX-206', patientName: 'Sana Yousaf', customerId: 'CUS-008', doctor: 'Dr. Hira Baig',
    date: at(6, 16, 5), source: 'upload', status: 'pending',
    items: [
      { name: 'Tobradex Eye Drops', dosage: '1 drop 4 times daily' },
    ],
    images: ['rx-206-1.jpg'],
  },
];

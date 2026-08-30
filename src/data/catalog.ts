import { Brand, Category, Manufacturer, Medicine } from '../types';

export const categories: Category[] = [
  { id: 'CAT-01', name: 'Analgesics', description: 'Pain relief & fever' },
  { id: 'CAT-02', name: 'Antibiotics', description: 'Bacterial infections' },
  { id: 'CAT-03', name: 'Antacids', description: 'Gastro & acidity' },
  { id: 'CAT-04', name: 'Antihistamines', description: 'Allergy relief' },
  { id: 'CAT-05', name: 'Vitamins & Supplements', description: 'Daily nutrition' },
  { id: 'CAT-06', name: 'Cardiovascular', description: 'Heart & blood pressure' },
  { id: 'CAT-07', name: 'Dermatology', description: 'Skin care' },
  { id: 'CAT-08', name: 'Respiratory', description: 'Cough, flu & asthma' },
  { id: 'CAT-09', name: 'Ophthalmic', description: 'Eye care' },
];

export const brands: Brand[] = [
  { id: 'BRD-01', name: 'Panadol', description: 'GSK consumer brand' },
  { id: 'BRD-02', name: 'Brufen', description: 'Abbott pain relief' },
  { id: 'BRD-03', name: 'Augmentin', description: 'GSK antibiotics' },
  { id: 'BRD-04', name: 'Nexum', description: 'Getz PPI range' },
  { id: 'BRD-05', name: 'Centrum', description: 'Pfizer vitamins' },
  { id: 'BRD-06', name: 'Ventolin', description: 'GSK respiratory' },
  { id: 'BRD-07', name: 'Betadine', description: 'Antiseptic range' },
  { id: 'BRD-08', name: 'Telfast', description: 'Antihistamines' },
];

export const manufacturers: Manufacturer[] = [
  { id: 'MFR-01', name: 'GlaxoSmithKline Pakistan', country: 'Pakistan' },
  { id: 'MFR-02', name: 'Abbott Laboratories', country: 'Pakistan' },
  { id: 'MFR-03', name: 'Getz Pharma', country: 'Pakistan' },
  { id: 'MFR-04', name: 'Pfizer Laboratories', country: 'USA' },
  { id: 'MFR-05', name: 'Sanofi-Aventis', country: 'France' },
  { id: 'MFR-06', name: 'Bayer HealthCare', country: 'Germany' },
  { id: 'MFR-07', name: 'Searle Company', country: 'Pakistan' },
  { id: 'MFR-08', name: 'Novartis Pharma', country: 'Switzerland' },
];

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() - offset);
  d.setHours(10, 30, 0, 0);
  return d.toISOString();
};

export const medicines: Medicine[] = [
  {
    id: 'MED-001', name: 'Panadol Extra', generic: 'Paracetamol + Caffeine', strength: '500mg/65mg',
    form: 'Tablet', categoryId: 'CAT-01', brandId: 'BRD-01', manufacturerId: 'MFR-01',
    barcode: '8964000101015', purchasePrice: 38, salePrice: 55, taxRate: 0,
    minStockLevel: 50, requiresRx: false, description: 'Fast relief from headache, toothache and fever.',
    createdAt: day(320),
  },
  {
    id: 'MED-002', name: 'Brufen 400', generic: 'Ibuprofen', strength: '400mg',
    form: 'Tablet', categoryId: 'CAT-01', brandId: 'BRD-02', manufacturerId: 'MFR-02',
    barcode: '8964000101022', purchasePrice: 52, salePrice: 75, taxRate: 0,
    minStockLevel: 40, requiresRx: false, description: 'Anti-inflammatory analgesic for pain and swelling.',
    createdAt: day(300),
  },
  {
    id: 'MED-003', name: 'Augmentin 625', generic: 'Amoxicillin + Clavulanic Acid', strength: '625mg',
    form: 'Tablet', categoryId: 'CAT-02', brandId: 'BRD-03', manufacturerId: 'MFR-01',
    barcode: '8964000101039', purchasePrice: 440, salePrice: 585, taxRate: 0,
    minStockLevel: 25, requiresRx: true, description: 'Broad spectrum antibiotic. Prescription required.',
    createdAt: day(280),
  },
  {
    id: 'MED-004', name: 'Ciproxin 500', generic: 'Ciprofloxacin', strength: '500mg',
    form: 'Tablet', categoryId: 'CAT-02', brandId: 'BRD-03', manufacturerId: 'MFR-06',
    barcode: '8964000101046', purchasePrice: 180, salePrice: 245, taxRate: 0,
    minStockLevel: 20, requiresRx: true, createdAt: day(260),
  },
  {
    id: 'MED-005', name: 'Flagyl 400', generic: 'Metronidazole', strength: '400mg',
    form: 'Tablet', categoryId: 'CAT-02', brandId: 'BRD-03', manufacturerId: 'MFR-05',
    barcode: '8964000101053', purchasePrice: 95, salePrice: 140, taxRate: 0,
    minStockLevel: 30, requiresRx: true, createdAt: day(240),
  },
  {
    id: 'MED-006', name: 'Nexum 40', generic: 'Esomeprazole', strength: '40mg',
    form: 'Capsule', categoryId: 'CAT-03', brandId: 'BRD-04', manufacturerId: 'MFR-03',
    barcode: '8964000101060', purchasePrice: 260, salePrice: 350, taxRate: 0,
    minStockLevel: 20, requiresRx: false, description: 'For acid reflux, GERD and stomach ulcers.',
    createdAt: day(220),
  },
  {
    id: 'MED-007', name: 'Telfast 180', generic: 'Fexofenadine', strength: '180mg',
    form: 'Tablet', categoryId: 'CAT-04', brandId: 'BRD-08', manufacturerId: 'MFR-05',
    barcode: '8964000101077', purchasePrice: 310, salePrice: 420, taxRate: 0,
    minStockLevel: 15, requiresRx: false, createdAt: day(200),
  },
  {
    id: 'MED-008', name: 'Benadryl Syrup', generic: 'Diphenhydramine', strength: '12.5mg/5ml',
    form: 'Syrup', categoryId: 'CAT-04', brandId: 'BRD-08', manufacturerId: 'MFR-04',
    barcode: '8964000101084', purchasePrice: 175, salePrice: 240, taxRate: 0,
    minStockLevel: 12, requiresRx: false, createdAt: day(190),
  },
  {
    id: 'MED-009', name: 'Centrum Adults', generic: 'Multivitamin & Minerals', strength: '30 tabs',
    form: 'Tablet', categoryId: 'CAT-05', brandId: 'BRD-05', manufacturerId: 'MFR-04',
    barcode: '8964000101091', purchasePrice: 1450, salePrice: 1950, taxRate: 5,
    minStockLevel: 10, requiresRx: false, createdAt: day(180),
  },
  {
    id: 'MED-010', name: 'Vitamin C 1000', generic: 'Ascorbic Acid', strength: '1000mg',
    form: 'Tablet', categoryId: 'CAT-05', brandId: 'BRD-05', manufacturerId: 'MFR-08',
    barcode: '8964000101107', purchasePrice: 210, salePrice: 290, taxRate: 5,
    minStockLevel: 25, requiresRx: false, createdAt: day(170),
  },
  {
    id: 'MED-011', name: 'Concor 5', generic: 'Bisoprolol Fumarate', strength: '5mg',
    form: 'Tablet', categoryId: 'CAT-06', brandId: 'BRD-02', manufacturerId: 'MFR-06',
    barcode: '8964000101114', purchasePrice: 380, salePrice: 510, taxRate: 0,
    minStockLevel: 15, requiresRx: true, createdAt: day(160),
  },
  {
    id: 'MED-012', name: 'Betadine Ointment', generic: 'Povidone-Iodine', strength: '10%',
    form: 'Ointment', categoryId: 'CAT-07', brandId: 'BRD-07', manufacturerId: 'MFR-01',
    barcode: '8964000101121', purchasePrice: 240, salePrice: 330, taxRate: 0,
    minStockLevel: 12, requiresRx: false, createdAt: day(150),
  },
  {
    id: 'MED-013', name: 'Ventolin Inhaler', generic: 'Salbutamol', strength: '100mcg',
    form: 'Inhaler', categoryId: 'CAT-08', brandId: 'BRD-06', manufacturerId: 'MFR-01',
    barcode: '8964000101138', purchasePrice: 520, salePrice: 690, taxRate: 0,
    minStockLevel: 10, requiresRx: true, description: 'Reliever inhaler for asthma and bronchospasm.',
    createdAt: day(140),
  },
  {
    id: 'MED-014', name: 'Arinac Forte', generic: 'Pseudoephedrine + Triprolidine', strength: '60mg/2.5mg',
    form: 'Tablet', categoryId: 'CAT-08', brandId: 'BRD-08', manufacturerId: 'MFR-07',
    barcode: '8964000101145', purchasePrice: 120, salePrice: 175, taxRate: 0,
    minStockLevel: 30, requiresRx: false, createdAt: day(130),
  },
  {
    id: 'MED-015', name: 'Disprin Regular', generic: 'Aspirin', strength: '300mg',
    form: 'Tablet', categoryId: 'CAT-01', brandId: 'BRD-02', manufacturerId: 'MFR-06',
    barcode: '8964000101152', purchasePrice: 18, salePrice: 30, taxRate: 0,
    minStockLevel: 60, requiresRx: false, createdAt: day(120),
  },
  {
    id: 'MED-016', name: 'Tobradex Eye Drops', generic: 'Tobramycin + Dexamethasone', strength: '0.3%/0.1%',
    form: 'Drops', categoryId: 'CAT-09', brandId: 'BRD-08', manufacturerId: 'MFR-08',
    barcode: '8964000101169', purchasePrice: 560, salePrice: 740, taxRate: 0,
    minStockLevel: 8, requiresRx: true, createdAt: day(110),
  },
];

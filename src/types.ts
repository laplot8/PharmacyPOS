export type UserRole = 'owner' | 'admin' | 'manager' | 'pharmacist' | 'cashier';

export interface AppUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  status: 'active' | 'inactive';
  lastLogin?: string;
  createdAt: string;
  twoFactorEnabled?: boolean;
}

/** Alias used across the data layer / user management module. */
export type User = AppUser;

export interface LoginActivity {
  id: string;
  at: string;
  device: string;
  ip: string;
  result: 'success' | 'failed';
}

export interface Category {
  id: string;
  name: string;
  description?: string;
}

export interface Brand {
  id: string;
  name: string;
  description?: string;
}

export interface Manufacturer {
  id: string;
  name: string;
  country?: string;
}

export type MedicineForm =
  | 'Tablet'
  | 'Capsule'
  | 'Syrup'
  | 'Injection'
  | 'Cream'
  | 'Drops'
  | 'Ointment'
  | 'Inhaler';

export interface Medicine {
  id: string;
  name: string;
  generic: string;
  strength: string;
  form: MedicineForm;
  categoryId: string;
  brandId: string;
  manufacturerId: string;
  barcode?: string;
  purchasePrice: number;
  salePrice: number;
  taxRate: number;
  minStockLevel: number;
  requiresRx: boolean;
  description?: string;
  createdAt: string;
}

export interface Batch {
  id: string;
  medicineId: string;
  batchNo: string;
  expiry: string; // ISO date
  quantity: number;
  purchasePrice: number;
  receivedAt: string;
  supplierId?: string;
}

export type StockTxType =
  | 'purchase'
  | 'sale'
  | 'adjustment'
  | 'sale-return'
  | 'purchase-return'
  | 'disposal';

export interface StockTransaction {
  id: string;
  medicineId: string;
  batchId: string;
  type: StockTxType;
  qty: number; // positive = in, negative = out
  reason?: string;
  ref?: string;
  by: string;
  at: string;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email?: string;
  address?: string;
  outstanding: number;
  createdAt: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  amount: number;
  method: 'cash' | 'bank' | 'wallet';
  reference?: string;
  note?: string;
  at: string;
  by: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
  loyaltyPoints: number;
  createdAt: string;
}

export interface PrescriptionItem {
  name: string;
  dosage?: string;
  confidence?: number; // 0..1 — AI detected
}

export type PrescriptionStatus = 'pending' | 'verified' | 'rejected' | 'attached';

export interface Prescription {
  id: string;
  patientName: string;
  customerId?: string;
  doctor: string;
  date: string;
  source: 'camera' | 'upload';
  status: PrescriptionStatus;
  items: PrescriptionItem[];
  notes?: string;
  images: string[];
  linkedSaleId?: string;
  reviewedBy?: string;
  rejectReason?: string;
}

export type PaymentMethod = 'cash' | 'card' | 'bank' | 'wallet';

export interface PaymentLine {
  method: PaymentMethod;
  amount: number;
  reference?: string;
  change?: number;
}

export interface SaleItem {
  medicineId: string;
  name: string;
  strength: string;
  batchId: string;
  batchNo: string;
  qty: number;
  unitPrice: number;
  taxRate: number;
  /** Original per-line discount persisted by the backend. */
  discount?: number;
  /** Original net line total before tax. */
  lineTotal?: number;
}

export type SaleStatus = 'completed' | 'refunded' | 'partial-refund';

export interface Sale {
  id: string;
  invoiceNo: string;
  at: string;
  cashierId: string;
  cashierName: string;
  customerId?: string;
  customerName?: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  payments: PaymentLine[];
  status: SaleStatus;
  prescriptionId?: string;
}

export interface SaleReturnItem {
  medicineId: string;
  batchId?: string;
  name: string;
  qty: number;
  unitPrice: number;
  refundAmount?: number;
  restock?: boolean;
}

export type ReturnStatus = 'pending' | 'approved' | 'rejected';

export interface SaleReturn {
  id: string;
  returnNo: string;
  saleId: string;
  invoiceNo: string;
  at: string;
  by: string;
  items: SaleReturnItem[];
  amount: number;
  reason: string;
  restock: boolean;
  status: ReturnStatus;
}

export interface PurchaseItem {
  medicineId: string;
  name: string;
  batchId?: string;
  batchNo: string;
  qty: number;
  unitCost: number;
  expiry: string;
  taxRate: number;
  discount?: number;
  lineTotal?: number;
}

export type PurchaseStatus = 'draft' | 'ordered' | 'received' | 'cancelled';

export interface Purchase {
  id: string;
  poNo: string;
  supplierId: string;
  supplierName: string;
  at: string;
  status: PurchaseStatus;
  items: PurchaseItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  createdBy: string;
  receivedAt?: string;
  notes?: string;
}

export interface PurchaseReturnItem {
  medicineId?: string;
  batchId?: string;
  name: string;
  qty: number;
  unitCost: number;
  refundAmount?: number;
}

export interface PurchaseReturn {
  id: string;
  returnNo: string;
  purchaseId: string;
  poNo: string;
  supplierId: string;
  at: string;
  by: string;
  items: PurchaseReturnItem[];
  amount: number;
  reason: string;
  status: ReturnStatus;
}

export type NotificationType = 'stock' | 'expiry' | 'payment' | 'sale' | 'security' | 'system';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  at: string;
  read: boolean;
}

export interface AuditEntry {
  id: string;
  action: string;
  entity: string;
  by: string;
  at: string;
  details?: string;
}

export interface ReportSeries {
  labels: string[];
  values: number[];
}

export interface ReportSegment {
  label: string;
  value: number;
  color: string;
}

export interface ReportDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  chart: 'line' | 'bar' | 'donut';
  series?: ReportSeries;
  segments?: ReportSegment[];
  barData?: { label: string; value: number }[];
  kpis: { label: string; value: string; sub?: string }[];
  table: { columns: string[]; rows: string[][] };
}

/** Cart item while building a sale in the POS. */
export interface CartLine {
  medicineId: string;
  name: string;
  strength: string;
  batchId: string;
  batchNo: string;
  unitPrice: number;
  taxRate: number;
  maxQty: number;
  qty: number;
  requiresRx: boolean;
}

export interface SaleDraft {
  customerId?: string;
  customerName?: string;
  prescriptionId?: string;
  discount: number;
  lines: CartLine[];
}

export interface PharmacyInfo {
  name: string;
  phone: string;
  email: string;
  address: string;
  license: string;
  footer: string;
}

export interface StockLevel {
  medicineId: string;
  quantity: number;
}

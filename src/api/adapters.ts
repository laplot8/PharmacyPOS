/**
 * Backend JSON -> the app's existing `src/types.ts` shapes (unchanged since Week 1). Keeping
 * every screen's rendering code on the same field names means Week 3 only touches how data is
 * *fetched*, not how it's *displayed* — see MEMORY.md "Week 3 Integration" for the reasoning.
 *
 * Known gaps (documented once here, not per-field): a few frontend fields have no backend
 * column yet (`Medicine.description`, `Manufacturer.country`) — they map to `undefined`/''.
 * Harmless for display; a value typed into those fields in a form won't persist until the
 * backend model grows the column.
 */
import {
  AppUser,
  Category,
  Brand,
  Manufacturer,
  Medicine,
  MedicineForm,
  Batch,
  StockTransaction,
  StockTxType,
  Supplier,
  SupplierPayment,
  Customer,
  Prescription,
  PrescriptionStatus,
  Sale,
  SaleItem,
  SaleStatus,
  PaymentLine,
  SaleReturn,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
  PurchaseReturn,
  AppNotification,
  NotificationType,
  AuditEntry,
  PharmacyInfo,
} from '../types';

type Ref = string | { _id: string; name?: string } | undefined | null;

/** Mongoose refs come back either as a raw id string or a populated `{_id, name}` object. */
export function idOf(ref: Ref): string {
  if (!ref) return '';
  return typeof ref === 'string' ? ref : ref._id;
}

export function nameOf(ref: Ref): string | undefined {
  if (!ref || typeof ref === 'string') return undefined;
  return ref.name;
}

// ---- Auth / Users ---------------------------------------------------------

export interface BackendUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'cashier';
  isActive?: boolean;
  avatarUrl?: string;
  lastLoginAt?: string;
  createdAt?: string;
  twoFactorEnabled?: boolean;
}

export function toAppUser(u: BackendUser): AppUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone ?? '',
    role: u.role,
    status: u.isActive === false ? 'inactive' : 'active',
    lastLogin: u.lastLoginAt,
    createdAt: u.createdAt ?? new Date().toISOString(),
    twoFactorEnabled: u.twoFactorEnabled,
  };
}

// ---- Catalog ----------------------------------------------------------

interface BackendNamedEntity {
  _id: string;
  name: string;
  description?: string;
  isActive?: boolean;
}

export function toCategory(x: BackendNamedEntity): Category {
  return { id: x._id, name: x.name, description: x.description };
}
export function toBrand(x: BackendNamedEntity): Brand {
  return { id: x._id, name: x.name, description: x.description };
}
export function toManufacturer(x: BackendNamedEntity): Manufacturer {
  return { id: x._id, name: x.name, country: undefined };
}

// ---- Medicine ----------------------------------------------------------

export interface BackendMedicine {
  _id: string;
  name: string;
  genericName?: string;
  strength?: string;
  form?: string;
  categoryId?: Ref;
  brandId?: Ref;
  manufacturerId?: Ref;
  barcode?: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  taxPercent: number;
  isPrescriptionRequired: boolean;
  lowStockThreshold: number;
  imageUrl?: string;
  isActive: boolean;
  createdAt?: string;
}

export function toMedicine(m: BackendMedicine): Medicine {
  return {
    id: m._id,
    name: m.name,
    generic: m.genericName ?? '',
    strength: m.strength ?? '',
    form: (m.form as MedicineForm) ?? 'Tablet',
    categoryId: idOf(m.categoryId),
    brandId: idOf(m.brandId),
    manufacturerId: idOf(m.manufacturerId),
    barcode: m.barcode,
    purchasePrice: m.purchasePrice,
    salePrice: m.salePrice,
    taxRate: m.taxPercent,
    minStockLevel: m.lowStockThreshold,
    requiresRx: m.isPrescriptionRequired,
    description: undefined,
    createdAt: m.createdAt ?? new Date().toISOString(),
  };
}

// ---- Batch / Inventory ----------------------------------------------------------

export interface BackendBatch {
  _id: string;
  medicineId: Ref;
  batchNumber: string;
  supplierId?: Ref;
  quantityAvailable: number;
  purchasePrice: number;
  expiryDate: string;
  status: 'active' | 'expired' | 'disposed' | 'depleted';
  createdAt?: string;
}

export function toBatch(b: BackendBatch): Batch {
  return {
    id: b._id,
    medicineId: idOf(b.medicineId),
    batchNo: b.batchNumber,
    expiry: b.expiryDate,
    quantity: b.quantityAvailable,
    purchasePrice: b.purchasePrice,
    receivedAt: b.createdAt ?? new Date().toISOString(),
    supplierId: b.supplierId ? idOf(b.supplierId) : undefined,
  };
}

const TX_TYPE_MAP: Record<string, StockTxType> = {
  purchase_in: 'purchase',
  sale_out: 'sale',
  sale_return_in: 'sale-return',
  purchase_return_out: 'purchase-return',
  adjustment_in: 'adjustment',
  adjustment_out: 'adjustment',
  disposal_out: 'disposal',
};
const OUTBOUND_TX_TYPES = new Set(['sale_out', 'purchase_return_out', 'adjustment_out', 'disposal_out']);

export interface BackendInventoryTransaction {
  _id: string;
  medicineId: Ref;
  batchId: Ref;
  type: string;
  quantity: number;
  reference?: string;
  reason?: string;
  userId?: Ref;
  createdAt: string;
}

export function toStockTransaction(t: BackendInventoryTransaction): StockTransaction {
  return {
    id: t._id,
    medicineId: idOf(t.medicineId),
    batchId: idOf(t.batchId),
    type: TX_TYPE_MAP[t.type] ?? 'adjustment',
    qty: OUTBOUND_TX_TYPES.has(t.type) ? -t.quantity : t.quantity,
    reason: t.reason,
    ref: t.reference,
    by: nameOf(t.userId) ?? idOf(t.userId),
    at: t.createdAt,
  };
}

// ---- Suppliers ----------------------------------------------------------

export interface BackendSupplier {
  _id: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  address?: string;
  outstandingBalance: number;
  createdAt?: string;
}

export function toSupplier(s: BackendSupplier): Supplier {
  return {
    id: s._id,
    name: s.name,
    contactPerson: s.contactPerson ?? '',
    phone: s.phone ?? '',
    email: s.email,
    address: s.address,
    outstanding: s.outstandingBalance,
    createdAt: s.createdAt ?? new Date().toISOString(),
  };
}

export interface BackendSupplierPayment {
  _id: string;
  supplierId: Ref;
  amount: number;
  method: 'cash' | 'card' | 'bank' | 'wallet';
  reference?: string;
  notes?: string;
  createdAt: string;
  recordedBy?: Ref;
}

export function toSupplierPayment(p: BackendSupplierPayment): SupplierPayment {
  return {
    id: p._id,
    supplierId: idOf(p.supplierId),
    amount: p.amount,
    method: p.method === 'card' ? 'bank' : p.method,
    reference: p.reference,
    note: p.notes,
    at: p.createdAt,
    by: nameOf(p.recordedBy) ?? idOf(p.recordedBy),
  };
}

// ---- Customers ----------------------------------------------------------

export interface BackendCustomer {
  _id: string;
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  loyaltyPoints: number;
  createdAt?: string;
}

export function toCustomer(c: BackendCustomer): Customer {
  return {
    id: c._id,
    name: c.name,
    phone: c.phone ?? '',
    email: c.email,
    address: c.address,
    loyaltyPoints: c.loyaltyPoints,
    createdAt: c.createdAt ?? new Date().toISOString(),
  };
}

// ---- Prescriptions ----------------------------------------------------------

export interface BackendPrescription {
  _id: string;
  customerId?: Ref;
  patientName: string;
  doctorName?: string;
  imageUrls: string[];
  notes?: string;
  status: PrescriptionStatus;
  verifiedBy?: Ref;
  rejectionReason?: string;
  linkedSaleId?: Ref;
  createdAt: string;
}

export function toPrescription(p: BackendPrescription): Prescription {
  return {
    id: p._id,
    patientName: p.patientName,
    customerId: p.customerId ? idOf(p.customerId) : undefined,
    doctor: p.doctorName ?? '',
    date: p.createdAt,
    source: 'upload',
    status: p.status,
    items: [],
    notes: p.notes,
    images: p.imageUrls,
    linkedSaleId: p.linkedSaleId ? idOf(p.linkedSaleId) : undefined,
    reviewedBy: p.verifiedBy ? nameOf(p.verifiedBy) ?? idOf(p.verifiedBy) : undefined,
    rejectReason: p.rejectionReason,
  };
}

// ---- Sales / POS ----------------------------------------------------------

export interface BackendSaleItem {
  medicineId: Ref;
  batchId: Ref;
  name: string;
  quantity: number;
  unitPrice: number;
  taxPercent: number;
  discount: number;
  lineTotal: number;
}

export interface BackendPaymentLine {
  method: 'cash' | 'card' | 'bank' | 'wallet';
  amount: number;
  reference?: string;
}

export interface BackendSale {
  _id: string;
  invoiceNo: string;
  cashierId: Ref;
  customerId?: Ref;
  prescriptionId?: Ref;
  items: BackendSaleItem[];
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  changeDue: number;
  payments: BackendPaymentLine[];
  status: 'completed' | 'partially_returned' | 'refunded' | 'voided';
  createdAt: string;
}

const SALE_STATUS_MAP: Record<BackendSale['status'], SaleStatus> = {
  completed: 'completed',
  partially_returned: 'partial-refund',
  refunded: 'refunded',
  voided: 'refunded',
};

export function toSale(s: BackendSale): Sale {
  const items: SaleItem[] = s.items.map((i) => ({
    medicineId: idOf(i.medicineId),
    name: i.name,
    strength: '',
    batchId: idOf(i.batchId),
    batchNo: '',
    qty: i.quantity,
    unitPrice: i.unitPrice,
    taxRate: i.taxPercent,
    discount: i.discount ?? 0,
    lineTotal: i.lineTotal ?? i.unitPrice * i.quantity,
  }));
  // changeDue belongs to the sale as a whole (it's always handed back in cash) — attach it to
  // just the first cash payment line so a UI summing `payments[].change` doesn't multiply it
  // once per line when a sale has more than one payment line (e.g. mixed cash + card).
  const firstCashIndex = s.payments.findIndex((p) => p.method === 'cash');
  const payments: PaymentLine[] = s.payments.map((p, i) => ({
    method: p.method,
    amount: p.amount,
    reference: p.reference,
    change: i === firstCashIndex ? s.changeDue : undefined,
  }));

  return {
    id: s._id,
    invoiceNo: s.invoiceNo,
    at: s.createdAt,
    cashierId: idOf(s.cashierId),
    cashierName: nameOf(s.cashierId) ?? '',
    customerId: s.customerId ? idOf(s.customerId) : undefined,
    customerName: nameOf(s.customerId),
    items,
    subtotal: s.subtotal,
    discount: s.discountTotal,
    tax: s.taxTotal,
    total: s.grandTotal,
    payments,
    status: SALE_STATUS_MAP[s.status],
    prescriptionId: s.prescriptionId ? idOf(s.prescriptionId) : undefined,
  };
}

export interface BackendSaleReturn {
  _id: string;
  returnNo: string;
  saleId: Ref;
  items: { medicineId: Ref; batchId: Ref; quantity: number; unitPrice: number; refundAmount: number; restock: boolean }[];
  totalRefund: number;
  reason: string;
  createdAt: string;
  processedBy?: Ref;
}

export function toSaleReturn(r: BackendSaleReturn, invoiceNo = ''): SaleReturn {
  return {
    id: r._id,
    returnNo: r.returnNo,
    saleId: idOf(r.saleId),
    invoiceNo,
    at: r.createdAt,
    by: nameOf(r.processedBy) ?? idOf(r.processedBy),
    items: r.items.map((i) => ({
      medicineId: idOf(i.medicineId),
      batchId: idOf(i.batchId),
      name: '',
      qty: i.quantity,
      unitPrice: i.unitPrice,
      refundAmount: i.refundAmount,
      restock: i.restock,
    })),
    amount: r.totalRefund,
    reason: r.reason,
    restock: r.items.every((i) => i.restock),
    status: 'approved',
  };
}

// ---- Purchases ----------------------------------------------------------

export interface BackendPurchaseItem {
  medicineId: Ref;
  batchId?: Ref;
  batchNumber: string;
  quantity: number;
  purchasePrice: number;
  expiryDate: string;
  discount: number;
  lineTotal: number;
}

export interface BackendPurchase {
  _id: string;
  poNumber: string;
  supplierId: Ref;
  items: BackendPurchaseItem[];
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  status: 'draft' | 'received' | 'cancelled';
  supplierInvoiceNo?: string;
  createdBy?: Ref;
  createdAt: string;
  receivedAt?: string;
}

const PURCHASE_STATUS_MAP: Record<BackendPurchase['status'], PurchaseStatus> = {
  draft: 'draft',
  received: 'received',
  cancelled: 'cancelled',
};

export function toPurchase(p: BackendPurchase): Purchase {
  const items: PurchaseItem[] = p.items.map((i) => ({
    medicineId: idOf(i.medicineId),
    name: nameOf(i.medicineId) ?? '',
    batchId: i.batchId ? idOf(i.batchId) : undefined,
    batchNo: i.batchNumber,
    qty: i.quantity,
    unitCost: i.purchasePrice,
    expiry: i.expiryDate,
    taxRate: 0,
    discount: i.discount ?? 0,
    lineTotal: i.lineTotal ?? i.purchasePrice * i.quantity,
  }));

  return {
    id: p._id,
    poNo: p.poNumber,
    supplierId: idOf(p.supplierId),
    supplierName: nameOf(p.supplierId) ?? '',
    at: p.createdAt,
    status: PURCHASE_STATUS_MAP[p.status],
    items,
    subtotal: p.subtotal,
    discount: p.discountTotal,
    tax: 0,
    total: p.grandTotal,
    createdBy: nameOf(p.createdBy) ?? idOf(p.createdBy),
    receivedAt: p.receivedAt,
    notes: p.supplierInvoiceNo ? `Supplier invoice: ${p.supplierInvoiceNo}` : undefined,
  };
}

export interface BackendPurchaseReturn {
  _id: string;
  returnNo: string;
  purchaseId: Ref;
  supplierId: Ref;
  items: { medicineId: Ref; batchId: Ref; quantity: number; purchasePrice: number; refundAmount: number }[];
  totalRefund: number;
  reason: string;
  createdAt: string;
  processedBy?: Ref;
}

export function toPurchaseReturn(r: BackendPurchaseReturn, poNo = ''): PurchaseReturn {
  return {
    id: r._id,
    returnNo: r.returnNo,
    purchaseId: idOf(r.purchaseId),
    poNo,
    supplierId: idOf(r.supplierId),
    at: r.createdAt,
    by: nameOf(r.processedBy) ?? idOf(r.processedBy),
    items: r.items.map((i) => ({
      medicineId: idOf(i.medicineId),
      batchId: idOf(i.batchId),
      name: nameOf(i.medicineId) ?? '',
      qty: i.quantity,
      unitCost: i.purchasePrice,
      refundAmount: i.refundAmount,
    })),
    amount: r.totalRefund,
    reason: r.reason,
    status: 'approved',
  };
}

// ---- Notifications / Audit / Settings ----------------------------------------------------------

const NOTIF_TYPE_MAP: Record<string, NotificationType> = {
  low_stock: 'stock',
  expiry: 'expiry',
  payment_due: 'payment',
  security: 'security',
  general: 'system',
};

export interface BackendNotification {
  _id: string;
  type: string;
  title: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export function toNotification(n: BackendNotification): AppNotification {
  return {
    id: n._id,
    type: NOTIF_TYPE_MAP[n.type] ?? 'system',
    title: n.title,
    message: n.message,
    at: n.createdAt,
    read: Boolean(n.readAt),
  };
}

export interface BackendAuditLog {
  _id: string;
  userId?: Ref;
  userName?: string;
  action: string;
  entityType?: string;
  createdAt: string;
  details?: Record<string, unknown>;
}

export function toAuditEntry(a: BackendAuditLog): AuditEntry {
  return {
    id: a._id,
    action: a.action,
    entity: a.entityType ?? '',
    by: nameOf(a.userId) ?? a.userName ?? idOf(a.userId),
    at: a.createdAt,
    details: a.details ? JSON.stringify(a.details) : undefined,
  };
}

export interface BackendPharmacySettings {
  pharmacyName: string;
  phone?: string;
  email?: string;
  address?: string;
  receiptFooterNote?: string;
}

export function toPharmacyInfo(s: BackendPharmacySettings, license = ''): PharmacyInfo {
  return {
    name: s.pharmacyName,
    phone: s.phone ?? '',
    email: s.email ?? '',
    address: s.address ?? '',
    license,
    footer: s.receiptFooterNote ?? '',
  };
}

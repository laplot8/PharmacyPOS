import { medicines, categories, brands, manufacturers } from './catalog';
import { batches, stockTransactions } from './inventory';
import { suppliers, supplierPayments, customers } from './parties';
import { purchases } from './purchases';
import { sales, saleReturns, purchaseReturns } from './sales';
import { prescriptions } from './prescriptions';
import { users, notifications, auditEntries, pharmacyInfo, loginActivities } from './org';
import {
  AppNotification, Batch, Brand, Category, Customer, Manufacturer, Medicine,
  Purchase, PurchaseItem, Sale, SaleDraft, SaleReturn, SaleReturnItem, StockTransaction,
  Supplier, SupplierPayment, User,
} from '../types';
import { genId } from '../utils/format';

export {
  medicines, categories, brands, manufacturers, batches, stockTransactions,
  suppliers, supplierPayments, customers, purchases, sales, saleReturns,
  purchaseReturns, prescriptions, users, notifications, auditEntries, pharmacyInfo,
  loginActivities,
};

const nowIso = () => new Date().toISOString();

const addNotification = (n: Omit<AppNotification, 'id' | 'at' | 'read'>) => {
  notifications.unshift({ id: genId('NTF'), at: nowIso(), read: false, ...n });
};

const addAudit = (action: string, entity: string, by: string, details?: string) => {
  auditEntries.unshift({ id: genId('AUD'), action, entity, by, at: nowIso(), details });
};

/* ---------- computed helpers ---------- */

export const stockOf = (medicineId: string): number =>
  batches.filter((b) => b.medicineId === medicineId).reduce((sum, b) => sum + b.quantity, 0);

export const allBatchesOf = (medicineId: string): Batch[] =>
  batches
    .filter((b) => b.medicineId === medicineId)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));

/** Sellable batches: in stock, not expired — FEFO order (first expiring first). */
export const sellableBatches = (medicineId: string): Batch[] => {
  const today = new Date().toISOString().slice(0, 10);
  return allBatchesOf(medicineId).filter((b) => b.quantity > 0 && b.expiry >= today);
};

export const medicineById = (id: string): Medicine | undefined =>
  medicines.find((m) => m.id === id);
export const categoryById = (id: string): Category | undefined =>
  categories.find((c) => c.id === id);
export const brandById = (id: string): Brand | undefined => brands.find((b) => b.id === id);
export const manufacturerById = (id: string): Manufacturer | undefined =>
  manufacturers.find((m) => m.id === id);
export const supplierById = (id: string): Supplier | undefined =>
  suppliers.find((s) => s.id === id);
export const customerById = (id: string): Customer | undefined =>
  customers.find((c) => c.id === id);
export const userById = (id: string): User | undefined => users.find((u) => u.id === id);
export const purchaseById = (id: string): Purchase | undefined =>
  purchases.find((p) => p.id === id);
export const saleById = (id: string): Sale | undefined => sales.find((s) => s.id === id);
export const batchById = (id: string): Batch | undefined => batches.find((b) => b.id === id);

export const lowStockMedicines = (): Medicine[] =>
  medicines.filter((m) => stockOf(m.id) <= m.minStockLevel);

export const isLowStock = (medicine: Medicine): boolean =>
  stockOf(medicine.id) <= medicine.minStockLevel;

export const expiredBatches = (): Batch[] => {
  const today = new Date().toISOString().slice(0, 10);
  return batches.filter((b) => b.expiry < today && b.quantity > 0);
};

export const expiringBatches = (withinDays: number): Batch[] => {
  const limit = new Date();
  limit.setDate(limit.getDate() + withinDays);
  const today = new Date().toISOString().slice(0, 10);
  const limitIso = limit.toISOString().slice(0, 10);
  return batches
    .filter((b) => b.expiry >= today && b.expiry <= limitIso && b.quantity > 0)
    .sort((a, b) => a.expiry.localeCompare(b.expiry));
};

export const unreadCount = (): number => notifications.filter((n) => !n.read).length;

export const transactionsForBatch = (batchId: string): StockTransaction[] =>
  stockTransactions
    .filter((t) => t.batchId === batchId)
    .sort((a, b) => b.at.localeCompare(a.at));

const maxNo = (list: string[], prefix: string): number => {
  let max = 0;
  list.forEach((v) => {
    const m = v.match(new RegExp(`^${prefix}-(\\d+)$`));
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return max;
};

export const nextInvoiceNo = (): string => {
  const n = maxNo(sales.map((s) => s.invoiceNo), 'INV-2026') + 1;
  return `INV-2026-${String(n).padStart(4, '0')}`;
};
export const nextPoNo = (): string => {
  const n = maxNo(purchases.map((p) => p.poNo), 'PO-2026') + 1;
  return `PO-2026-${String(n).padStart(4, '0')}`;
};
export const nextReturnNo = (): string => {
  const n = maxNo(saleReturns.map((r) => r.returnNo), 'RET-2026') + 1;
  return `RET-2026-${String(n).padStart(4, '0')}`;
};
export const nextPurchaseReturnNo = (): string => {
  const n = maxNo(purchaseReturns.map((r) => r.returnNo), 'PRET-2026') + 1;
  return `PRET-2026-${String(n).padStart(4, '0')}`;
};

/* ---------- mutations (demo session state) ---------- */

export const recordSale = (
  draft: SaleDraft,
  payments: Sale['payments'],
  cashier: { id: string; name: string },
): Sale => {
  const subtotal = draft.lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);
  const tax = draft.lines.reduce((s, l) => s + (l.qty * l.unitPrice * l.taxRate) / 100, 0);
  const total = subtotal - draft.discount + tax;

  const sale: Sale = {
    id: genId('SAL'),
    invoiceNo: nextInvoiceNo(),
    at: nowIso(),
    cashierId: cashier.id,
    cashierName: cashier.name,
    customerId: draft.customerId,
    customerName: draft.customerName,
    items: draft.lines.map((l) => ({
      medicineId: l.medicineId,
      name: l.name,
      strength: l.strength,
      batchId: l.batchId,
      batchNo: l.batchNo,
      qty: l.qty,
      unitPrice: l.unitPrice,
      taxRate: l.taxRate,
    })),
    subtotal,
    discount: draft.discount,
    tax,
    total,
    payments,
    status: 'completed',
    prescriptionId: draft.prescriptionId,
  };

  draft.lines.forEach((l) => {
    const batch = batchById(l.batchId);
    if (batch) {
      batch.quantity = Math.max(0, batch.quantity - l.qty);
      stockTransactions.unshift({
        id: genId('TX'), medicineId: l.medicineId, batchId: l.batchId,
        type: 'sale', qty: -l.qty, ref: sale.invoiceNo, by: cashier.name, at: nowIso(),
      });
    }
  });

  if (draft.prescriptionId) {
    const rx = prescriptions.find((p) => p.id === draft.prescriptionId);
    if (rx) {
      rx.status = 'attached';
      rx.linkedSaleId = sale.id;
    }
  }

  if (draft.customerId) {
    const customer = customerById(draft.customerId);
    if (customer) customer.loyaltyPoints += Math.floor(total / 1000) * 10;
  }

  addNotification({
    type: 'sale',
    title: 'New sale completed',
    message: `Invoice ${sale.invoiceNo} — Rs ${total.toFixed(2)} received.`,
  });
  addAudit('Sale Completed', sale.invoiceNo, cashier.name, `Rs ${total.toFixed(2)}`);

  sales.unshift(sale);
  return sale;
};

export const recordSaleReturn = (
  saleId: string,
  items: SaleReturnItem[],
  reason: string,
  restock: boolean,
  by: string,
): SaleReturn => {
  const sale = saleById(saleId);
  const ret: SaleReturn = {
    id: genId('RET'),
    returnNo: nextReturnNo(),
    saleId,
    invoiceNo: sale?.invoiceNo ?? saleId,
    at: nowIso(),
    by,
    items,
    amount: items.reduce((s, i) => s + i.qty * i.unitPrice, 0),
    reason,
    restock,
    status: 'approved',
  };
  if (restock) {
    items.forEach((i) => {
      const saleItem = sale?.items.find((si) => si.medicineId === i.medicineId);
      if (saleItem) {
        const batch = batchById(saleItem.batchId);
        if (batch) {
          batch.quantity += i.qty;
          stockTransactions.unshift({
            id: genId('TX'), medicineId: i.medicineId, batchId: batch.id,
            type: 'sale-return', qty: i.qty, ref: ret.returnNo, by, at: nowIso(),
          });
        }
      }
    });
  }
  if (sale) {
    const refundedAll = ret.amount >= sale.total;
    sale.status = refundedAll ? 'refunded' : 'partial-refund';
  }
  addAudit('Sale Return', ret.returnNo, by, `${ret.invoiceNo} — Rs ${ret.amount.toFixed(2)}`);
  saleReturns.unshift(ret);
  return ret;
};

export const createPurchase = (
  payload: {
    supplierId: string; items: PurchaseItem[]; discount: number; notes?: string;
    status: 'draft' | 'ordered' | 'received'; by: string;
  },
): Purchase => {
  const supplier = supplierById(payload.supplierId);
  const subtotal = payload.items.reduce((s, i) => s + i.qty * i.unitCost, 0);
  const tax = payload.items.reduce((s, i) => s + (i.qty * i.unitCost * i.taxRate) / 100, 0);
  const purchase: Purchase = {
    id: genId('PUR'),
    poNo: nextPoNo(),
    supplierId: payload.supplierId,
    supplierName: supplier?.name ?? payload.supplierId,
    at: nowIso(),
    status: payload.status,
    items: payload.items,
    subtotal,
    discount: payload.discount,
    tax,
    total: subtotal - payload.discount + tax,
    createdBy: payload.by,
    notes: payload.notes,
  };
  purchases.unshift(purchase);
  addAudit('Purchase Created', purchase.poNo, payload.by, `${purchase.items.length} items — Rs ${purchase.total.toFixed(2)}`);
  if (payload.status === 'received') applyReceipt(purchase, payload.by);
  return purchase;
};

const applyReceipt = (purchase: Purchase, by: string) => {
  purchase.status = 'received';
  purchase.receivedAt = nowIso();
  const supplier = supplierById(purchase.supplierId);
  if (supplier) supplier.outstanding += purchase.total;
  purchase.items.forEach((item) => {
    const batch: Batch = {
      id: genId('BAT'),
      medicineId: item.medicineId,
      batchNo: item.batchNo,
      expiry: item.expiry,
      quantity: item.qty,
      purchasePrice: item.unitCost,
      receivedAt: nowIso(),
      supplierId: purchase.supplierId,
    };
    batches.unshift(batch);
    stockTransactions.unshift({
      id: genId('TX'), medicineId: item.medicineId, batchId: batch.id,
      type: 'purchase', qty: item.qty, ref: purchase.poNo, by, at: nowIso(),
    });
  });
  addNotification({
    type: 'stock',
    title: 'Purchase received',
    message: `${purchase.poNo} — ${purchase.items.length} items added to stock.`,
  });
};

export const receivePurchase = (purchaseId: string, by: string): void => {
  const purchase = purchaseById(purchaseId);
  if (purchase && purchase.status !== 'received') {
    applyReceipt(purchase, by);
    addAudit('Purchase Received', purchase.poNo, by);
  }
};

export const cancelPurchase = (purchaseId: string, by: string): void => {
  const purchase = purchaseById(purchaseId);
  if (purchase && purchase.status !== 'received') {
    purchase.status = 'cancelled';
    addAudit('Purchase Cancelled', purchase.poNo, by);
  }
};

export const adjustStock = (
  batchId: string,
  delta: number,
  reason: string,
  by: string,
): void => {
  const batch = batchById(batchId);
  if (!batch) return;
  batch.quantity = Math.max(0, batch.quantity + delta);
  stockTransactions.unshift({
    id: genId('TX'), medicineId: batch.medicineId, batchId,
    type: 'adjustment', qty: delta, reason, by, at: nowIso(),
  });
  addAudit('Stock Adjustment', `Batch ${batch.batchNo}`, by, `${delta > 0 ? '+' : ''}${delta} — ${reason}`);
};

export const disposeBatchStock = (
  batchId: string,
  qty: number,
  reason: string,
  by: string,
): void => {
  const batch = batchById(batchId);
  if (!batch) return;
  const disposed = Math.min(qty, batch.quantity);
  batch.quantity -= disposed;
  stockTransactions.unshift({
    id: genId('TX'), medicineId: batch.medicineId, batchId,
    type: 'disposal', qty: -disposed, reason, by, at: nowIso(),
  });
  addAudit('Disposal', `Batch ${batch.batchNo}`, by, `${disposed} units — ${reason}`);
};

export const addSupplierPayment = (
  payload: Omit<SupplierPayment, 'id' | 'at'>,
): SupplierPayment => {
  const payment: SupplierPayment = { ...payload, id: genId('PAY'), at: nowIso() };
  supplierPayments.unshift(payment);
  const supplier = supplierById(payload.supplierId);
  if (supplier) supplier.outstanding = Math.max(0, supplier.outstanding - payload.amount);
  addAudit('Supplier Payment', supplier?.name ?? payload.supplierId, payload.by, `Rs ${payload.amount.toFixed(2)} ${payload.method}`);
  return payment;
};

export const upsertMedicine = (input: Partial<Medicine> & { id?: string }): Medicine => {
  if (input.id) {
    const idx = medicines.findIndex((m) => m.id === input.id);
    if (idx >= 0) {
      medicines[idx] = { ...medicines[idx], ...input } as Medicine;
      addAudit('Medicine Updated', medicines[idx].name, 'You');
      return medicines[idx];
    }
  }
  const created: Medicine = {
    id: genId('MED'),
    name: input.name ?? 'Unnamed medicine',
    generic: input.generic ?? '',
    strength: input.strength ?? '',
    form: input.form ?? 'Tablet',
    categoryId: input.categoryId ?? categories[0].id,
    brandId: input.brandId ?? brands[0].id,
    manufacturerId: input.manufacturerId ?? manufacturers[0].id,
    barcode: input.barcode ?? genId('BC').slice(-13),
    purchasePrice: input.purchasePrice ?? 0,
    salePrice: input.salePrice ?? 0,
    taxRate: input.taxRate ?? 0,
    minStockLevel: input.minStockLevel ?? 10,
    requiresRx: input.requiresRx ?? false,
    description: input.description,
    createdAt: nowIso(),
  };
  medicines.unshift(created);
  addAudit('Medicine Added', created.name, 'You');
  return created;
};

export const deleteMedicine = (id: string): void => {
  const idx = medicines.findIndex((m) => m.id === id);
  if (idx >= 0) {
    addAudit('Medicine Deleted', medicines[idx].name, 'You');
    medicines.splice(idx, 1);
  }
};

export const upsertCustomer = (input: Partial<Customer> & { id?: string }): Customer => {
  if (input.id) {
    const idx = customers.findIndex((c) => c.id === input.id);
    if (idx >= 0) {
      customers[idx] = { ...customers[idx], ...input } as Customer;
      return customers[idx];
    }
  }
  const created: Customer = {
    id: genId('CUS'),
    name: input.name ?? 'Unnamed',
    phone: input.phone ?? '',
    email: input.email,
    address: input.address,
    notes: input.notes,
    loyaltyPoints: 0,
    createdAt: nowIso(),
  };
  customers.unshift(created);
  return created;
};

export const upsertSupplier = (input: Partial<Supplier> & { id?: string }): Supplier => {
  if (input.id) {
    const idx = suppliers.findIndex((s) => s.id === input.id);
    if (idx >= 0) {
      suppliers[idx] = { ...suppliers[idx], ...input } as Supplier;
      return suppliers[idx];
    }
  }
  const created: Supplier = {
    id: genId('SUP'),
    name: input.name ?? 'Unnamed supplier',
    contactPerson: input.contactPerson ?? '',
    phone: input.phone ?? '',
    email: input.email,
    address: input.address,
    outstanding: 0,
    createdAt: nowIso(),
  };
  suppliers.unshift(created);
  return created;
};

export const upsertUser = (input: Partial<User> & { id?: string }): User => {
  if (input.id) {
    const idx = users.findIndex((u) => u.id === input.id);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...input } as User;
      return users[idx];
    }
  }
  const created: User = {
    id: genId('USR'),
    name: input.name ?? 'Unnamed',
    email: input.email ?? '',
    phone: input.phone ?? '',
    role: input.role ?? 'cashier',
    status: input.status ?? 'active',
    createdAt: nowIso(),
  };
  users.unshift(created);
  return created;
};

export const upsertCatalogItem = (
  kind: 'category' | 'brand' | 'manufacturer',
  input: { id?: string; name: string; description?: string },
): void => {
  if (kind === 'category') {
    const idx = categories.findIndex((c) => c.id === input.id);
    if (input.id && idx >= 0) categories[idx] = { ...categories[idx], name: input.name, description: input.description };
    else categories.push({ id: genId('CAT'), name: input.name, description: input.description });
  } else if (kind === 'brand') {
    const idx = brands.findIndex((b) => b.id === input.id);
    if (input.id && idx >= 0) brands[idx] = { ...brands[idx], name: input.name, description: input.description };
    else brands.push({ id: genId('BRD'), name: input.name, description: input.description });
  } else {
    const idx = manufacturers.findIndex((m) => m.id === input.id);
    if (input.id && idx >= 0) manufacturers[idx] = { ...manufacturers[idx], name: input.name, country: input.description };
    else manufacturers.push({ id: genId('MFR'), name: input.name, country: input.description });
  }
};

export const verifyPrescription = (
  id: string,
  decision: 'verified' | 'rejected',
  reviewer: string,
  reason?: string,
): void => {
  const rx = prescriptions.find((p) => p.id === id);
  if (!rx) return;
  rx.status = decision;
  rx.reviewedBy = reviewer;
  if (decision === 'rejected') rx.rejectReason = reason;
  addAudit(decision === 'verified' ? 'Prescription Verified' : 'Prescription Rejected', rx.id, reviewer, reason);
};

export const attachPrescriptionToSale = (prescriptionId: string, saleId: string): void => {
  const rx = prescriptions.find((p) => p.id === prescriptionId);
  if (rx) {
    rx.status = 'attached';
    rx.linkedSaleId = saleId;
  }
};

export const markNotificationRead = (id: string): void => {
  const n = notifications.find((x) => x.id === id);
  if (n) n.read = true;
};

export const markAllNotificationsRead = (): void => {
  notifications.forEach((n) => {
    n.read = true;
  });
};

export const pushNotification = (n: Omit<AppNotification, 'id' | 'at' | 'read'>): void => {
  addNotification(n);
};

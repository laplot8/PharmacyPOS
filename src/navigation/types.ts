/** Route param list for the whole main app stack (Week 1 — single native
 * stack; drawer roots + pushed screens registered flat). */
import { SaleDraft } from '../types';

export type MainStackParamList = {
  Dashboard: undefined;
  POS: undefined;
  /** `onScanned` is a runtime callback (not serialized/persisted anywhere in this app — see
   * BarcodeScannerScreen.tsx for why this is safe here), invoked with the decoded barcode string. */
  BarcodeScanner: { medicineId?: string; onScanned?: (code: string) => void } | undefined;
  Payment: { draft: SaleDraft };
  SaleConfirmation: { saleId: string };
  Receipt: { saleId: string };

  Medicines: undefined;
  MedicineDetail: { id: string };
  MedicineForm: { id?: string };
  Catalog: undefined;

  Inventory: undefined;
  Batches: undefined;
  BatchDetail: { id: string };
  InventoryTransactions: undefined;
  Expiry: undefined;
  LowStock: undefined;

  BarcodeManage: undefined;
  BarcodePrint: { medicineId?: string };
  BarcodeHistory: undefined;

  Purchases: undefined;
  NewPurchase: { fromLowStock?: boolean } | undefined;
  PurchaseDetail: { id: string };

  Suppliers: undefined;
  SupplierProfile: { id: string };
  SupplierForm: { id?: string };

  Customers: undefined;
  CustomerProfile: { id: string };

  Prescriptions: undefined;
  PrescriptionAdd: undefined;
  PrescriptionDetail: { id: string };
  AiReview: { prescriptionId: string };

  Sales: undefined;
  SaleDetail: { id: string };

  Returns: undefined;
  SaleReturn: { saleId?: string };
  PurchaseReturn: { purchaseId?: string };

  Users: undefined;
  UserForm: { id?: string };
  UserActivity: { id: string };

  Reports: undefined;
  ReportDetail: { reportId: string };

  Notifications: undefined;
  Settings: undefined;
  PharmacyProfile: undefined;
  CurrencyTax: undefined;
  PosSettings: undefined;
  InventorySettings: undefined;
  Security: undefined;
  MyProfile: undefined;
  Preferences: undefined;
  NotificationPrefs: undefined;
  ChangePassword: undefined;
  AuditLog: undefined;

  // SaaS Multi-Tenant & Billing routes
  OrganizationSelect: undefined;
  OnboardingWizard: undefined;
  OrganizationSettings: undefined;
  BillingSubscription: undefined;
  TeamMembers: undefined;
  SuperAdminDashboard: undefined;
};

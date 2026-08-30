import { apiRequest } from './client';

export type ReportRange = { from?: string; to?: string };

export const reportsApi = {
  sales: (range?: ReportRange) => apiRequest<{ _id: string; orders: number; revenue: number; tax: number; discount: number }[]>('/reports/sales', { query: range }),
  purchases: (range?: ReportRange) => apiRequest<{ _id: string; purchaseOrders: number; totalSpend: number }[]>('/reports/purchases', { query: range }),
  profit: (range?: ReportRange) => apiRequest<{ revenue: number; cost: number; grossProfit: number; marginPercent: number }>('/reports/profit', { query: range }),
  inventoryValuation: () => apiRequest<{ totalUnits: number; purchaseValue: number; saleValue: number; batchCount: number }>('/reports/inventory-valuation'),
  expiry: (days?: number) => apiRequest<any[]>('/reports/expiry', { query: { days } }),
  lowStock: () => apiRequest<{ medicineId: string; name: string; totalStock: number; threshold: number }[]>('/reports/low-stock'),
  suppliers: (range?: ReportRange) => apiRequest<{ supplierId: string; name: string; totalPurchases: number; totalSpend: number; outstandingBalance: number }[]>('/reports/suppliers', { query: range }),
  customers: (range?: ReportRange) => apiRequest<{ customerId: string; name: string; orders: number; totalSpent: number }[]>('/reports/customers', { query: range }),
  payments: (range?: ReportRange) => apiRequest<{ _id: string; total: number; count: number }[]>('/reports/payments', { query: range }),
  returns: (range?: ReportRange) =>
    apiRequest<{ saleReturns: { count: number; totalRefund: number }; purchaseReturns: { count: number; totalRefund: number } }>('/reports/returns', { query: range }),
  tax: (range?: ReportRange) => apiRequest<{ _id: string; taxCollected: number; taxableSales: number }[]>('/reports/tax', { query: range }),
  cashierPerformance: (range?: ReportRange) =>
    apiRequest<{ cashierId: string; name: string; orders: number; revenue: number; itemsSold: number }[]>('/reports/cashier-performance', { query: range }),
  topSelling: (range?: ReportRange & { limit?: number }) =>
    apiRequest<{ _id: string; name: string; quantitySold: number; revenue: number }[]>('/reports/top-selling', { query: range }),
};

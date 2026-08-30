import { reportsApi } from './reports.api';
import { ReportDef } from '../types';
import { formatMoney } from '../utils/format';

/** Static catalog (id/title/description/icon/chart) — the report *data* itself is always live. */
export interface ReportCatalogEntry {
  id: string;
  title: string;
  description: string;
  icon: string;
  chart: 'line' | 'bar' | 'donut';
}

export const REPORT_CATALOG: ReportCatalogEntry[] = [
  { id: 'sales-summary', title: 'Sales Summary', description: 'Daily sales performance and totals', icon: 'chart-line', chart: 'line' },
  { id: 'profit', title: 'Profit Report', description: 'Gross margin and estimated profit', icon: 'trending', chart: 'bar' },
  { id: 'sales-by-cashier', title: 'Sales by Cashier', description: 'Cashier performance comparison', icon: 'user', chart: 'donut' },
  { id: 'purchase-report', title: 'Purchase Report', description: 'Supplier purchases and spend', icon: 'truck', chart: 'bar' },
  { id: 'inventory-valuation', title: 'Inventory Valuation', description: 'Stock value at purchase cost', icon: 'inventory', chart: 'bar' },
  { id: 'expiry-report', title: 'Expiry Report', description: 'Expired and near-expiry stock', icon: 'clock', chart: 'bar' },
  { id: 'low-stock', title: 'Low Stock Report', description: 'Items at or below minimum level', icon: 'alert', chart: 'bar' },
  { id: 'supplier-report', title: 'Supplier Report', description: 'Outstanding balances and activity', icon: 'store', chart: 'donut' },
  { id: 'customer-report', title: 'Customer Report', description: 'Top customers by spend', icon: 'users', chart: 'bar' },
  { id: 'tax-report', title: 'Tax Report', description: 'Tax collected by period', icon: 'percent', chart: 'line' },
  { id: 'top-selling', title: 'Top Selling', description: 'Best-selling medicines', icon: 'trending', chart: 'bar' },
];

const PALETTE = ['#15803D', '#0369A1', '#F59E0B', '#8B5CF6', '#DC2626'];

function daysAgoIso(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

/** period -> `from` date sent to every report endpoint (all default to "now" for `to`). */
function fromForPeriod(period: string): string {
  if (period === 'today') return daysAgoIso(1);
  if (period === 'week') return daysAgoIso(7);
  if (period === 'month') return daysAgoIso(30);
  return daysAgoIso(365); // 'year'
}

/** Fetches the live report for `id` and shapes it into the generic ReportDef the detail screen renders. */
export async function buildReportDef(id: string, period: string): Promise<ReportDef | undefined> {
  const meta = REPORT_CATALOG.find((r) => r.id === id);
  if (!meta) return undefined;
  const from = fromForPeriod(period);
  const range = { from };

  switch (id) {
    case 'sales-summary': {
      const rows = await reportsApi.sales(range);
      const total = rows.reduce((s, r) => s + r.revenue, 0);
      const invoices = rows.reduce((s, r) => s + r.orders, 0);
      const today = rows.at(-1)?.revenue ?? 0;
      const yesterday = rows.at(-2)?.revenue ?? 0;
      return {
        ...meta,
        series: { labels: rows.map((r) => r._id.slice(5)), values: rows.map((r) => r.revenue) },
        kpis: [
          { label: 'Latest Day', value: formatMoney(today), sub: yesterday ? `${today >= yesterday ? '+' : ''}${Math.round(((today - yesterday) / yesterday) * 100)}% vs prior day` : undefined },
          { label: 'Total', value: formatMoney(total) },
          { label: 'Invoices', value: String(invoices) },
          { label: 'Avg. Sale', value: formatMoney(Math.round(total / Math.max(1, invoices))) },
        ],
        table: { columns: ['Date', 'Orders', 'Revenue'], rows: rows.map((r) => [r._id, String(r.orders), formatMoney(r.revenue)]) },
      };
    }
    case 'profit': {
      const p = await reportsApi.profit(range);
      return {
        ...meta,
        barData: [{ label: 'Revenue', value: Math.round(p.revenue) }, { label: 'Cost', value: Math.round(p.cost) }, { label: 'Profit', value: Math.round(p.grossProfit) }],
        kpis: [
          { label: 'Revenue', value: formatMoney(p.revenue) },
          { label: 'Gross Profit', value: formatMoney(p.grossProfit) },
          { label: 'Margin', value: `${p.marginPercent.toFixed(1)}%` },
        ],
        table: { columns: ['Metric', 'Value'], rows: [['Revenue', formatMoney(p.revenue)], ['Cost', formatMoney(p.cost)], ['Gross Profit', formatMoney(p.grossProfit)]] },
      };
    }
    case 'sales-by-cashier': {
      const rows = await reportsApi.cashierPerformance(range);
      return {
        ...meta,
        segments: rows.slice(0, 5).map((r, i) => ({ label: r.name, value: r.revenue, color: PALETTE[i % PALETTE.length] })),
        kpis: [{ label: 'Best Performer', value: rows[0]?.name ?? '—' }, { label: 'Cashiers', value: String(rows.length) }],
        table: { columns: ['Cashier', 'Orders', 'Sales'], rows: rows.map((r) => [r.name, String(r.orders), formatMoney(r.revenue)]) },
      };
    }
    case 'purchase-report': {
      const rows = await reportsApi.purchases(range);
      const total = rows.reduce((s, r) => s + r.totalSpend, 0);
      const orders = rows.reduce((s, r) => s + r.purchaseOrders, 0);
      return {
        ...meta,
        barData: rows.slice(-7).map((r) => ({ label: r._id.slice(5), value: Math.round(r.totalSpend) })),
        kpis: [{ label: 'Total Spend', value: formatMoney(total) }, { label: 'Orders', value: String(orders) }],
        table: { columns: ['Date', 'Orders', 'Spend'], rows: rows.map((r) => [r._id, String(r.purchaseOrders), formatMoney(r.totalSpend)]) },
      };
    }
    case 'inventory-valuation': {
      const v = await reportsApi.inventoryValuation();
      return {
        ...meta,
        barData: [{ label: 'Purchase Value', value: Math.round(v.purchaseValue) }, { label: 'Sale Value', value: Math.round(v.saleValue) }],
        kpis: [
          { label: 'Total Units', value: String(v.totalUnits) },
          { label: 'Purchase Value', value: formatMoney(v.purchaseValue) },
          { label: 'Batches', value: String(v.batchCount) },
        ],
        table: { columns: ['Metric', 'Value'], rows: [['Total Units', String(v.totalUnits)], ['Purchase Value', formatMoney(v.purchaseValue)], ['Sale Value', formatMoney(v.saleValue)]] },
      };
    }
    case 'expiry-report': {
      const rows = await reportsApi.expiry();
      return {
        ...meta,
        barData: [{ label: 'At risk batches', value: rows.length }],
        kpis: [{ label: 'Batches at risk', value: String(rows.length) }],
        table: {
          columns: ['Batch', 'Expiry', 'Qty'],
          rows: rows.slice(0, 15).map((r: { batchNumber: string; expiryDate: string; quantityAvailable: number }) => [r.batchNumber, r.expiryDate?.slice(0, 10), String(r.quantityAvailable)]),
        },
      };
    }
    case 'low-stock': {
      const rows = await reportsApi.lowStock();
      const reorderCost = rows.reduce((s, r) => s + Math.max(r.threshold * 2 - r.totalStock, 0), 0);
      return {
        ...meta,
        barData: rows.slice(0, 8).map((r) => ({ label: r.name.split(' ')[0], value: r.totalStock })),
        kpis: [{ label: 'Items Low', value: String(rows.length) }, { label: 'Reorder Units Needed', value: String(reorderCost) }],
        table: { columns: ['Medicine', 'In Stock', 'Threshold'], rows: rows.map((r) => [r.name, String(r.totalStock), String(r.threshold)]) },
      };
    }
    case 'supplier-report': {
      const rows = await reportsApi.suppliers(range);
      const totalPayable = rows.reduce((s, r) => s + r.outstandingBalance, 0);
      return {
        ...meta,
        segments: rows.slice(0, 5).map((r, i) => ({ label: r.name, value: r.outstandingBalance, color: PALETTE[i % PALETTE.length] })),
        kpis: [{ label: 'Total Payable', value: formatMoney(totalPayable) }],
        table: { columns: ['Supplier', 'Purchases', 'Outstanding'], rows: rows.map((r) => [r.name, String(r.totalPurchases), formatMoney(r.outstandingBalance)]) },
      };
    }
    case 'customer-report': {
      const rows = await reportsApi.customers(range);
      return {
        ...meta,
        barData: rows.slice(0, 8).map((r) => ({ label: r.name.split(' ')[0], value: r.totalSpent })),
        kpis: [{ label: 'Active Customers', value: String(rows.length) }],
        table: { columns: ['Customer', 'Orders', 'Spent'], rows: rows.map((r) => [r.name, String(r.orders), formatMoney(r.totalSpent)]) },
      };
    }
    case 'tax-report': {
      const rows = await reportsApi.tax(range);
      const total = rows.reduce((s, r) => s + r.taxCollected, 0);
      return {
        ...meta,
        series: { labels: rows.map((r) => r._id), values: rows.map((r) => Math.round(r.taxCollected)) },
        kpis: [{ label: 'Total Tax', value: formatMoney(total) }],
        table: { columns: ['Month', 'Taxable Sales', 'Tax'], rows: rows.map((r) => [r._id, formatMoney(r.taxableSales), formatMoney(r.taxCollected)]) },
      };
    }
    case 'top-selling': {
      const rows = await reportsApi.topSelling({ ...range, limit: 10 });
      return {
        ...meta,
        barData: rows.map((r) => ({ label: r.name.split(' ')[0], value: r.quantitySold })),
        kpis: [{ label: 'Units Sold', value: String(rows.reduce((s, r) => s + r.quantitySold, 0)) }],
        table: { columns: ['Medicine', 'Qty Sold', 'Revenue'], rows: rows.map((r) => [r.name, String(r.quantitySold), formatMoney(r.revenue)]) },
      };
    }
    default:
      return undefined;
  }
}

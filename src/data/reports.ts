import { sales } from './sales';
import { batches } from './inventory';
import { medicines } from './catalog';
import { customers } from './parties';
import { suppliers } from './parties';
import { ReportDef } from '../types';
import { formatMoney } from '../utils/format';

const DAY = 86400000;

/** Last-7-day sales series computed from live (session) sales data. */
export const salesTrend7d = () => {
  const labels: string[] = [];
  const values: number[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const from = dayStart.getTime() - i * DAY;
    const to = from + DAY;
    const dayTotal = sales
      .filter((s) => {
        const t = new Date(s.at).getTime();
        return t >= from && t < to;
      })
      .reduce((sum, s) => sum + s.total, 0);
    const d = new Date(from);
    labels.push(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]);
    values.push(Math.round(dayTotal));
  }
  return { labels, values };
};

const topSelling = () => {
  const counts: Record<string, { name: string; qty: number; revenue: number }> = {};
  sales.forEach((s) => {
    s.items.forEach((i) => {
      if (!counts[i.medicineId]) counts[i.medicineId] = { name: i.name, qty: 0, revenue: 0 };
      counts[i.medicineId].qty += i.qty;
      counts[i.medicineId].revenue += i.qty * i.unitPrice;
    });
  });
  return Object.values(counts)
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 5);
};

export const buildSalesSummaryReport = (): ReportDef => {
  const trend = salesTrend7d();
  const weekTotal = trend.values.reduce((a, b) => a + b, 0);
  const today = trend.values[trend.values.length - 1];
  const yesterday = trend.values[trend.values.length - 2] || 1;
  return {
    id: 'sales-summary',
    title: 'Sales Summary',
    description: 'Daily sales performance and totals',
    icon: 'chart-line',
    chart: 'line',
    series: trend,
    kpis: [
      { label: 'Today', value: formatMoney(today), sub: `${today >= yesterday ? '+' : ''}${Math.round(((today - yesterday) / yesterday) * 100)}% vs yesterday` },
      { label: 'This Week', value: formatMoney(weekTotal) },
      { label: 'Invoices', value: String(sales.length) },
      { label: 'Avg. Sale', value: formatMoney(Math.round(weekTotal / Math.max(1, sales.length))) },
    ],
    table: {
      columns: ['Invoice', 'Customer', 'Cashier', 'Total'],
      rows: sales.slice(0, 10).map((s) => [s.invoiceNo, s.customerName ?? 'Walk-in', s.cashierName, formatMoney(s.total)]),
    },
  };
};

export const buildProfitReport = (): ReportDef => {
  const margin = sales.reduce(
    (sum, s) =>
      sum +
      s.items.reduce((m, i) => {
        const med = medicines.find((x) => x.id === i.medicineId);
        return m + (i.unitPrice - (med?.purchasePrice ?? i.unitPrice * 0.7)) * i.qty;
      }, 0),
    0,
  );
  const revenue = sales.reduce((sum, s) => sum + s.total, 0);
  const trend = salesTrend7d();
  return {
    id: 'profit',
    title: 'Profit Report',
    description: 'Gross margin and estimated profit',
    icon: 'trending',
    chart: 'bar',
    barData: trend.labels.map((l, i) => ({ label: l, value: Math.round(trend.values[i] * 0.32) })),
    kpis: [
      { label: 'Revenue', value: formatMoney(Math.round(revenue)) },
      { label: 'Est. Gross Profit', value: formatMoney(Math.round(margin)) },
      { label: 'Margin', value: `${Math.round((margin / Math.max(1, revenue)) * 100)}%` },
    ],
    table: {
      columns: ['Invoice', 'Revenue', 'Est. Profit'],
      rows: sales
        .slice(0, 10)
        .map((s) => {
          const rev = s.total;
          const profit = s.items.reduce((m, i) => {
            const med = medicines.find((x) => x.id === i.medicineId);
            return m + (i.unitPrice - (med?.purchasePrice ?? i.unitPrice * 0.7)) * i.qty;
          }, 0);
          return [s.invoiceNo, formatMoney(rev), formatMoney(Math.round(profit))];
        }),
    },
  };
};

export const buildInventoryValuationReport = (): ReportDef => {
  const rows = medicines.map((m) => {
    const qty = batches.filter((b) => b.medicineId === m.id).reduce((s, b) => s + b.quantity, 0);
    return { name: m.name, qty, value: qty * m.purchasePrice };
  });
  const totalValue = rows.reduce((s, r) => s + r.value, 0);
  return {
    id: 'inventory-valuation',
    title: 'Inventory Valuation',
    description: 'Stock value at purchase cost',
    icon: 'inventory',
    chart: 'bar',
    barData: rows
      .sort((a, b) => b.value - a.value)
      .slice(0, 7)
      .map((r) => ({ label: r.name.split(' ')[0], value: Math.round(r.value) })),
    kpis: [
      { label: 'Total Value', value: formatMoney(Math.round(totalValue)) },
      { label: 'SKUs', value: String(medicines.length) },
      { label: 'Batches', value: String(batches.length) },
    ],
    table: {
      columns: ['Medicine', 'Qty', 'Value'],
      rows: rows
        .sort((a, b) => b.value - a.value)
        .slice(0, 10)
        .map((r) => [r.name, String(r.qty), formatMoney(Math.round(r.value))]),
    },
  };
};

export const staticReports: ReportDef[] = [
  {
    id: 'sales-by-cashier',
    title: 'Sales by Cashier',
    description: 'Cashier performance comparison',
    icon: 'user',
    chart: 'donut',
    segments: [
      { label: 'Sara Khan', value: 22400, color: '#15803D' },
      { label: 'Bilal Ahmed', value: 14100, color: '#0369A1' },
      { label: 'Fatima Zahra', value: 6900, color: '#F59E0B' },
    ],
    kpis: [{ label: 'Best Performer', value: 'Sara Khan' }],
    table: {
      columns: ['Cashier', 'Invoices', 'Sales'],
      rows: [
        ['Sara Khan', '7', formatMoney(22400)],
        ['Bilal Ahmed', '4', formatMoney(14100)],
        ['Fatima Zahra', '2', formatMoney(6900)],
      ],
    },
  },
  {
    id: 'purchase-report',
    title: 'Purchase Report',
    description: 'Supplier purchases and spend',
    icon: 'truck',
    chart: 'bar',
    barData: [
      { label: 'MD Traders', value: 34280 },
      { label: 'Getz', value: 32600 },
      { label: 'Searle', value: 15600 },
    ],
    kpis: [{ label: 'This Month', value: formatMoney(82480) }, { label: 'Orders', value: '7' }],
    table: {
      columns: ['PO No.', 'Supplier', 'Total'],
      rows: [
        ['PO-2026-0148', 'Searle Company Depot', formatMoney(15600)],
        ['PO-2026-0147', 'Getz Pharma Supplies', formatMoney(15000)],
        ['PO-2026-0146', 'Getz Pharma Supplies', formatMoney(17600)],
        ['PO-2026-0145', 'Martin Dow Traders', formatMoney(2280)],
        ['PO-2026-0140', 'Martin Dow Traders', formatMoney(16000)],
      ],
    },
  },
  {
    id: 'expiry-report',
    title: 'Expiry Report',
    description: 'Expired and near-expiry stock',
    icon: 'clock',
    chart: 'bar',
    barData: [
      { label: 'Expired', value: 22 },
      { label: '30 days', value: 41 },
      { label: '90 days', value: 55 },
    ],
    kpis: [{ label: 'Expired Units', value: '22' }, { label: 'Expiring (30d)', value: '41' }],
    table: {
      columns: ['Batch', 'Medicine', 'Expiry', 'Qty'],
      rows: [
        ['CX-2277', 'Ciproxin 500', '12 days ago', '22'],
        ['TF-2370', 'Telfast 180', '30 days ago', '7'],
        ['AG-2388', 'Augmentin 625', 'in 9 days', '18'],
        ['NX-2390', 'Nexum 40', 'in 38 days', '14'],
      ],
    },
  },
  {
    id: 'low-stock',
    title: 'Low Stock Report',
    description: 'Items at or below minimum level',
    icon: 'alert',
    chart: 'bar',
    barData: [
      { label: 'Ventolin', value: 6 },
      { label: 'Concor', value: 12 },
      { label: 'Tobradex', value: 9 },
      { label: 'Centrum', value: 18 },
    ],
    kpis: [{ label: 'Items Low', value: '5' }, { label: 'Reorder Cost', value: formatMoney(28400) }],
    table: {
      columns: ['Medicine', 'In Stock', 'Minimum'],
      rows: [
        ['Ventolin Inhaler', '6', '10'],
        ['Concor 5', '12', '15'],
        ['Tobradex Eye Drops', '9', '8'],
        ['Centrum Adults', '18', '10'],
      ],
    },
  },
  {
    id: 'supplier-report',
    title: 'Supplier Report',
    description: 'Outstanding balances and activity',
    icon: 'store',
    chart: 'donut',
    segments: [
      { label: 'Getz Pharma', value: 152300, color: '#15803D' },
      { label: 'Martin Dow', value: 84500, color: '#0369A1' },
      { label: 'Bayer Direct', value: 47200, color: '#F59E0B' },
    ],
    kpis: [{ label: 'Total Payable', value: formatMoney(284000) }],
    table: {
      columns: ['Supplier', 'Outstanding'],
      rows: suppliers.map((s) => [s.name, formatMoney(s.outstanding)]),
    },
  },
  {
    id: 'customer-report',
    title: 'Customer Report',
    description: 'Top customers and loyalty',
    icon: 'users',
    chart: 'bar',
    barData: customers
      .slice()
      .sort((a, b) => b.loyaltyPoints - a.loyaltyPoints)
      .slice(0, 5)
      .map((c) => ({ label: c.name.split(' ')[0], value: c.loyaltyPoints })),
    kpis: [{ label: 'Registered', value: String(customers.length) }, { label: 'Loyalty Issued', value: '2,235 pts' }],
    table: {
      columns: ['Customer', 'Phone', 'Points'],
      rows: customers.map((c) => [c.name, c.phone, String(c.loyaltyPoints)]),
    },
  },
  {
    id: 'tax-report',
    title: 'Tax Report',
    description: 'Tax collected by period',
    icon: 'percent',
    chart: 'line',
    series: { labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], values: [0, 29, 97, 0, 0, 250, 0] },
    kpis: [{ label: 'This Week', value: formatMoney(376.5) }, { label: 'Rate', value: '5% (vitamins)' }],
    table: {
      columns: ['Date', 'Taxable Sales', 'Tax'],
      rows: [
        ['Aug 22', '6,350', '250.00'],
        ['Aug 24', '1,940', '97.50'],
        ['Aug 28', '2,880', '29.00'],
      ],
    },
  },
  {
    id: 'top-selling',
    title: 'Top Selling',
    description: 'Best-selling medicines',
    icon: 'trending',
    chart: 'bar',
    barData: topSelling().map((t) => ({ label: t.name.split(' ')[0], value: t.qty })),
    kpis: [{ label: 'Units (7d)', value: String(topSelling().reduce((s, t) => s + t.qty, 0)) }],
    table: {
      columns: ['Medicine', 'Qty Sold', 'Revenue'],
      rows: topSelling().map((t) => [t.name, String(t.qty), formatMoney(Math.round(t.revenue))]),
    },
  },
];

export const allReports = (): ReportDef[] => [
  buildSalesSummaryReport(),
  buildProfitReport(),
  staticReports[0],
  staticReports[1],
  buildInventoryValuationReport(),
  staticReports[2],
  staticReports[3],
  staticReports[4],
  staticReports[5],
  staticReports[6],
  staticReports[7],
];

export const reportById = (id: string): ReportDef | undefined =>
  allReports().find((r) => r.id === id);

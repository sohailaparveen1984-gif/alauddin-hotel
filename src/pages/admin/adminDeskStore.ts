import type {
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminReview,
  CustomerTier,
  DiningMode,
  EnrichedCustomer,
  GalleryCategory,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ReviewStatus,
} from '../../types/restaurant';

export type {
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminReview,
  CustomerTier,
  DiningMode,
  EnrichedCustomer,
  GalleryCategory,
  OrderLineItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ReviewStatus,
};

export const DEFAULT_ADMIN_PREFERENCES: AdminDeskPreferences = {
  adminDisplayName: 'Alauddin Hotel Management',
  adminRoleTitle: 'General Manager · Admin Desk',
  notifyNewOrders: true,
  notifyNewReservations: true,
  notifyDailyDigest: true,
  notifyReviews: false,
  taxPercent: 5,
  onlineReservationsEnabled: true,
  conveyorAutoPlay: true,
  currencySymbol: '₹',
};

export function clearLegacyAdminDeskCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem('alauddin_admin_desk_v1');
  } catch {
    // ignore storage errors
  }
}

export interface DashboardMetrics {
  totalOrders: number;
  todayRevenue: number;
  pendingOrders: number;
  completedOrders: number;
  totalMenuItems: number;
  activeCustomers: number;
  weeklySales: Array<{ label: string; date: string; revenue: number; orders: number }>;
  revenueOverview: Array<{ label: string; revenue: number }>;
}

export function computeDashboardMetrics(
  orders: AdminOrder[],
  customers: AdminCustomer[],
  totalMenuItems: number,
  todayIso = new Date().toISOString().slice(0, 10)
): DashboardMetrics {
  const todayRevenue = orders
    .filter((o) => o.createdAt.slice(0, 10) === todayIso && o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.total, 0);

  const pendingOrders = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Preparing'
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'Completed').length;

  const activeCustomerIds = new Set(orders.map((o) => o.customerId));
  const activeCustomers = Math.max(customers.length, activeCustomerIds.size);

  // Build 7-day window ending at todayIso from actual order rows
  const base = new Date(`${todayIso}T12:00:00Z`);
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weeklySales: DashboardMetrics['weeklySales'] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(base);
    d.setUTCDate(d.getUTCDate() - offset);
    const iso = d.toISOString().slice(0, 10);
    const label = dayNames[d.getUTCDay()];
    const dayOrders = orders.filter((o) => o.createdAt.slice(0, 10) === iso);
    const revenue = dayOrders
      .filter((o) => o.status !== 'Cancelled')
      .reduce((acc, o) => acc + o.total, 0);
    weeklySales.push({ label, date: iso, revenue, orders: dayOrders.length });
  }

  // Real 6-month revenue overview computed strictly from recorded non-cancelled orders
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const curYear = base.getUTCFullYear();
  const curMonth = base.getUTCMonth();
  const revenueOverview: DashboardMetrics['revenueOverview'] = [];

  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(Date.UTC(curYear, curMonth - offset, 15));
    const ym = dt.toISOString().slice(0, 7);
    const label = monthNames[dt.getUTCMonth()];
    const revenue = orders
      .filter((o) => o.status !== 'Cancelled' && o.createdAt.slice(0, 7) === ym)
      .reduce((sum, o) => sum + o.total, 0);
    revenueOverview.push({ label, revenue });
  }

  return {
    totalOrders: orders.length,
    todayRevenue,
    pendingOrders,
    completedOrders,
    totalMenuItems,
    activeCustomers,
    weeklySales,
    revenueOverview,
  };
}

export function filterOrders(
  orders: AdminOrder[],
  filters: { search: string; status: string }
): AdminOrder[] {
  const q = filters.search.trim().toLowerCase();
  return orders
    .filter((order) => {
      if (filters.status !== 'all' && order.status !== filters.status) return false;
      if (q) {
        const hit =
          order.customerName.toLowerCase().includes(q) ||
          order.orderCode.toLowerCase().includes(q) ||
          order.customerPhone.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function aggregateCustomers(
  customers: AdminCustomer[],
  orders: AdminOrder[],
  filters: { search: string; tier: string }
): EnrichedCustomer[] {
  const q = filters.search.trim().toLowerCase();
  return customers
    .map((c) => {
      const custOrders = orders
        .filter((o) => o.customerId === c.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const totalSpent = custOrders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.total, 0);
      return {
        ...c,
        totalOrders: custOrders.length,
        totalSpent,
        lastOrderDate: custOrders[0]?.createdAt.slice(0, 10) || null,
        orders: custOrders,
      };
    })
    .filter((c) => {
      if (filters.tier !== 'all' && c.tier !== filters.tier) return false;
      if (q) {
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => b.totalSpent - a.totalSpent);
}

export interface SalesAnalyticsSummary {
  periodRevenue: number;
  orderCount: number;
  avgOrderValue: number;
  completedRate: number;
  customerGrowthPct: number | null;
  bestSellingDishes: Array<{ name: string; quantity: number; revenue: number }>;
  series: Array<{ label: string; revenue: number; orders: number }>;
  statusBreakdown: Array<{ status: OrderStatus; count: number }>;
}

export function computeSalesAnalytics(
  orders: AdminOrder[],
  period: 'daily' | 'weekly' | 'monthly',
  dateFrom?: string,
  dateTo?: string,
  todayIso = new Date().toISOString().slice(0, 10)
): SalesAnalyticsSummary {
  const filtered = orders.filter((o) => {
    const d = o.createdAt.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  });

  const nonCancelled = filtered.filter((o) => o.status !== 'Cancelled');
  const periodRevenue = nonCancelled.reduce((sum, o) => sum + o.total, 0);
  const orderCount = filtered.length;
  const avgOrderValue =
    nonCancelled.length > 0 ? Math.round(periodRevenue / nonCancelled.length) : 0;
  const completedCount = filtered.filter((o) => o.status === 'Completed').length;
  const completedRate = orderCount > 0 ? Math.round((completedCount / orderCount) * 100) : 0;

  // Real period-over-period unique customer growth (null if no prior-period baseline exists)
  const windowDays = period === 'monthly' ? 30 : period === 'weekly' ? 7 : 1;
  const anchor = new Date(`${(dateTo || todayIso)}T12:00:00Z`);
  const curStart = new Date(anchor);
  curStart.setUTCDate(curStart.getUTCDate() - (windowDays - 1));
  const prevEnd = new Date(curStart);
  prevEnd.setUTCDate(prevEnd.getUTCDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setUTCDate(prevStart.getUTCDate() - (windowDays - 1));

  const curStartIso = curStart.toISOString().slice(0, 10);
  const curEndIso = anchor.toISOString().slice(0, 10);
  const prevStartIso = prevStart.toISOString().slice(0, 10);
  const prevEndIso = prevEnd.toISOString().slice(0, 10);

  const curCustomers = new Set(
    orders
      .filter((o) => {
        const d = o.createdAt.slice(0, 10);
        return d >= curStartIso && d <= curEndIso;
      })
      .map((o) => o.customerId)
  ).size;
  const prevCustomers = new Set(
    orders
      .filter((o) => {
        const d = o.createdAt.slice(0, 10);
        return d >= prevStartIso && d <= prevEndIso;
      })
      .map((o) => o.customerId)
  ).size;

  const customerGrowthPct =
    prevCustomers > 0
      ? Math.round(((curCustomers - prevCustomers) / prevCustomers) * 100)
      : null;

  // Best-selling dishes aggregation
  const dishMap = new Map<string, { quantity: number; revenue: number }>();
  for (const order of nonCancelled) {
    for (const item of order.items) {
      const prev = dishMap.get(item.name) ?? { quantity: 0, revenue: 0 };
      dishMap.set(item.name, {
        quantity: prev.quantity + item.quantity,
        revenue: prev.revenue + item.quantity * item.unitPrice,
      });
    }
  }
  const bestSellingDishes = Array.from(dishMap.entries())
    .map(([name, stats]) => ({ name, ...stats }))
    .sort((a, b) => b.revenue - a.revenue);

  // Period series
  const seriesMap = new Map<string, { revenue: number; orders: number }>();
  for (const order of filtered) {
    const key =
      period === 'daily'
        ? order.createdAt.slice(5, 10)
        : period === 'weekly'
        ? `Wk ${order.createdAt.slice(0, 7)}`
        : order.createdAt.slice(0, 7);
    const prev = seriesMap.get(key) ?? { revenue: 0, orders: 0 };
    seriesMap.set(key, {
      revenue: prev.revenue + (order.status === 'Cancelled' ? 0 : order.total),
      orders: prev.orders + 1,
    });
  }
  const series = Array.from(seriesMap.entries())
    .map(([label, val]) => ({ label, ...val }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const statuses: OrderStatus[] = ['Pending', 'Confirmed', 'Preparing', 'Completed', 'Cancelled'];
  const statusBreakdown = statuses.map((status) => ({
    status,
    count: filtered.filter((o) => o.status === status).length,
  }));

  return {
    periodRevenue,
    orderCount,
    avgOrderValue,
    completedRate,
    customerGrowthPct,
    bestSellingDishes,
    series,
    statusBreakdown,
  };
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  // Protect against spreadsheet formula injection
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function buildOrdersCsvReport(orders: AdminOrder[]): string {
  const header = [
    'Order ID',
    'Date',
    'Customer Name',
    'Phone',
    'Dining Mode',
    'Items',
    'Total (INR)',
    'Payment Status',
    'Order Status',
  ];
  const rows = orders.map((o) => [
    o.orderCode,
    o.createdAt.slice(0, 16).replace('T', ' '),
    o.customerName,
    o.customerPhone,
    o.diningMode,
    o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
    o.total,
    o.paymentStatus,
    o.status,
  ]);
  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

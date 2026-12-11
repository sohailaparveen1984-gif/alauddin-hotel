import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateCustomers,
  buildOrdersCsvReport,
  computeDashboardMetrics,
  computeSalesAnalytics,
  filterOrders,
} from './adminDeskStore.ts';
import type { AdminCustomer, AdminOrder } from '../../types/restaurant.ts';

function makeFixture(): { orders: AdminOrder[]; customers: AdminCustomer[]; todayIso: string } {
  const todayIso = '2026-06-15';
  const customers: AdminCustomer[] = [
    {
      id: 'c1',
      name: 'Customer Alpha',
      phone: '+91 98111 00001',
      email: 'alpha@example.com',
      registeredAt: '2026-06-01',
      tier: 'Royal',
      notes: '',
    },
    {
      id: 'c2',
      name: 'Customer Beta',
      phone: '+91 98111 00002',
      email: 'beta@example.com',
      registeredAt: '2026-06-10',
      tier: 'Regular',
      notes: '',
    },
  ];
  const orders: AdminOrder[] = [
    {
      id: 'o1',
      orderCode: 'AH-10001',
      customerId: 'c1',
      customerName: 'Customer Alpha',
      customerPhone: '+91 98111 00001',
      customerEmail: 'alpha@example.com',
      diningMode: 'Dine-In',
      tableOrAddress: 'Table 04',
      items: [{ name: 'Chicken Biryani', quantity: 2, unitPrice: 890 }],
      subtotal: 1780,
      discountCode: null,
      discount: 0,
      tax: 89,
      total: 1869,
      status: 'Pending',
      paymentStatus: 'Pending',
      paymentMethod: 'UPI',
      createdAt: '2026-06-15T12:30:00.000Z',
    },
    {
      id: 'o2',
      orderCode: 'AH-10002',
      customerId: 'c1',
      customerName: 'Customer Alpha',
      customerPhone: '+91 98111 00001',
      customerEmail: 'alpha@example.com',
      diningMode: 'Takeaway',
      tableOrAddress: 'Counter Pickup',
      items: [{ name: 'Chicken Changezi', quantity: 1, unitPrice: 840 }],
      subtotal: 840,
      discountCode: null,
      discount: 0,
      tax: 42,
      total: 882,
      status: 'Completed',
      paymentStatus: 'Paid',
      paymentMethod: 'Card',
      createdAt: '2026-06-14T18:10:00.000Z',
    },
    {
      id: 'o3',
      orderCode: 'AH-10003',
      customerId: 'c2',
      customerName: 'Customer Beta',
      customerPhone: '+91 98111 00002',
      customerEmail: 'beta@example.com',
      diningMode: 'Delivery',
      tableOrAddress: 'Hathras',
      items: [{ name: 'Chicken Tikka', quantity: 1, unitPrice: 760 }],
      subtotal: 760,
      discountCode: null,
      discount: 0,
      tax: 38,
      total: 798,
      status: 'Cancelled',
      paymentStatus: 'Refunded',
      paymentMethod: 'Cash',
      createdAt: '2026-05-20T19:00:00.000Z',
    },
  ];
  return { orders, customers, todayIso };
}

test('computeDashboardMetrics returns authentic zeros when no orders or customers exist', () => {
  const metrics = computeDashboardMetrics([], [], 4, '2026-06-15');
  assert.equal(metrics.totalOrders, 0);
  assert.equal(metrics.todayRevenue, 0);
  assert.equal(metrics.pendingOrders, 0);
  assert.equal(metrics.completedOrders, 0);
  assert.equal(metrics.activeCustomers, 0);
  assert.equal(metrics.totalMenuItems, 4);
  assert.equal(metrics.revenueOverview.length, 6);
  for (const month of metrics.revenueOverview) {
    assert.equal(month.revenue, 0);
  }
  assert.equal(metrics.weeklySales.length, 7);
  for (const day of metrics.weeklySales) {
    assert.equal(day.revenue, 0);
    assert.equal(day.orders, 0);
  }
});

test('computeDashboardMetrics accurately aggregates real orders without synthetic baselines', () => {
  const { orders, customers, todayIso } = makeFixture();
  const metrics = computeDashboardMetrics(orders, customers, 4, todayIso);

  assert.equal(metrics.totalOrders, 3);
  assert.equal(metrics.todayRevenue, 1869);
  assert.equal(metrics.pendingOrders, 1);
  assert.equal(metrics.completedOrders, 1);
  assert.equal(metrics.activeCustomers, 2);

  // June total = 1869 + 882 = 2751; May had only a cancelled order -> 0
  const juneBar = metrics.revenueOverview[5];
  const mayBar = metrics.revenueOverview[4];
  assert.equal(juneBar.label, 'Jun');
  assert.equal(juneBar.revenue, 2751);
  assert.equal(mayBar.label, 'May');
  assert.equal(mayBar.revenue, 0);
});

test('filterOrders filters by status and customer name or order code', () => {
  const { orders } = makeFixture();
  const pendingOnly = filterOrders(orders, { search: '', status: 'Pending' });
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].orderCode, 'AH-10001');

  const searchHit = filterOrders(orders, { search: 'Beta', status: 'all' });
  assert.equal(searchHit.length, 1);
  assert.equal(searchHit[0].orderCode, 'AH-10003');
});

test('aggregateCustomers computes real per-customer totals excluding cancelled spend', () => {
  const { orders, customers } = makeFixture();
  const enriched = aggregateCustomers(customers, orders, { search: '', tier: 'all' });

  assert.equal(enriched.length, 2);
  assert.equal(enriched[0].id, 'c1');
  assert.equal(enriched[0].totalOrders, 2);
  assert.equal(enriched[0].totalSpent, 1869 + 882);
  assert.equal(enriched[1].totalOrders, 1);
  assert.equal(enriched[1].totalSpent, 0);
});

test('computeSalesAnalytics returns authentic metrics and null customerGrowthPct without baseline', () => {
  const emptySummary = computeSalesAnalytics([], 'daily', undefined, undefined, '2026-06-15');
  assert.equal(emptySummary.periodRevenue, 0);
  assert.equal(emptySummary.orderCount, 0);
  assert.equal(emptySummary.customerGrowthPct, null);
  assert.equal(emptySummary.bestSellingDishes.length, 0);

  const { orders, todayIso } = makeFixture();
  const summary = computeSalesAnalytics(orders, 'daily', undefined, undefined, todayIso);
  assert.equal(summary.orderCount, 3);
  assert.equal(summary.periodRevenue, 2751);
  assert.equal(summary.bestSellingDishes[0].name, 'Chicken Biryani');
});

test('buildOrdersCsvReport escapes formulas and quotes cells safely', () => {
  const { orders } = makeFixture();
  const dangerous = [
    {
      ...orders[0],
      customerName: '=CMD("calc")',
      tableOrAddress: 'A, "B"',
    },
  ];
  const csv = buildOrdersCsvReport(dangerous);
  assert.ok(csv.includes('"\'=CMD(""calc"")"'));
});

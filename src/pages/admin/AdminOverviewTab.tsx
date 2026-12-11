import React from 'react';
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  IndianRupee,
  ShoppingBag,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { AdminOverviewStats } from '../../types/restaurant';
import type { AdminOrder, DashboardMetrics } from './adminDeskStore';

interface AdminOverviewTabProps {
  stats: AdminOverviewStats | null;
  metrics: DashboardMetrics;
  recentOrders: AdminOrder[];
  loading: boolean;
  onNavigateTab: (
    tab: 'orders' | 'reservations' | 'menu' | 'customers' | 'reports'
  ) => void;
}

const ORDER_STATUS_BADGE: Record<AdminOrder['status'], string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  Preparing: 'bg-purple-50 text-purple-800 border-purple-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
};

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  stats,
  metrics,
  recentOrders,
  loading,
  onNavigateTab,
}) => {
  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-28 bg-white border border-stone-200 animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-white border border-stone-200 animate-pulse" />
      </div>
    );
  }

  const maxRevenue = Math.max(1, ...metrics.revenueOverview.map((r) => r.revenue));
  const maxWeeklyRev = Math.max(1, ...metrics.weeklySales.map((d) => d.revenue));

  const kpis = [
    {
      label: 'Total Orders',
      value: metrics.totalOrders.toLocaleString('en-IN'),
      sub: 'All channels',
      icon: <ShoppingBag className="w-4 h-4 text-[#641D26]" />,
      accent: 'text-stone-900',
    },
    {
      label: "Today's Revenue",
      value: `₹${metrics.todayRevenue.toLocaleString('en-IN')}`,
      sub: 'Live billing',
      icon: <IndianRupee className="w-4 h-4 text-emerald-700" />,
      accent: 'text-emerald-700',
    },
    {
      label: 'Pending Orders',
      value: metrics.pendingOrders.toLocaleString('en-IN'),
      sub: 'Active kitchen queue',
      icon: <Clock className="w-4 h-4 text-amber-700" />,
      accent: 'text-amber-700',
    },
    {
      label: 'Completed Orders',
      value: metrics.completedOrders.toLocaleString('en-IN'),
      sub: 'Settled & served',
      icon: <CheckCircle2 className="w-4 h-4 text-emerald-700" />,
      accent: 'text-stone-900',
    },
    {
      label: 'Total Menu Items',
      value: metrics.totalMenuItems.toLocaleString('en-IN'),
      sub: `${stats?.featuredMenuItems ?? 0} featured`,
      icon: <UtensilsCrossed className="w-4 h-4 text-[#641D26]" />,
      accent: 'text-[#641D26]',
    },
    {
      label: 'Active Customers',
      value: metrics.activeCustomers.toLocaleString('en-IN'),
      sub: 'Registered guests',
      icon: <Users className="w-4 h-4 text-[#B39455]" />,
      accent: 'text-stone-900',
    },
  ];

  return (
    <div className="space-y-6">
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-stone-200/90 p-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                {kpi.label}
              </span>
              <span className="p-1.5 bg-[#F8F7F4] border border-stone-200/70">
                {kpi.icon}
              </span>
            </div>
            <div className="mt-3">
              <p className={`text-2xl font-semibold tabular-nums ${kpi.accent}`}>
                {kpi.value}
              </p>
              <p className="text-[11px] text-stone-400 mt-0.5">{kpi.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row: Revenue Overview + Weekly Sales Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue Overview Chart */}
        <div className="lg:col-span-7 bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Revenue Overview
              </h2>
              <p className="text-xs text-stone-500">
                6-month culinary &amp; dining revenue progression
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#641D26] hover:underline cursor-pointer"
            >
              <span>Full reports</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-56 flex items-end justify-between gap-3 pt-6 border-b border-stone-200 pb-3">
            {metrics.revenueOverview.map((point, idx) => {
              const heightPct =
                point.revenue > 0 ? Math.max(8, Math.round((point.revenue / maxRevenue) * 100)) : 0;
              const isCurrent = idx === metrics.revenueOverview.length - 1;
              return (
                <div
                  key={point.label}
                  className="flex-1 flex flex-col items-center justify-end h-full group"
                >
                  <span className="text-[10px] font-mono text-stone-500 tabular-nums mb-1.5">
                    {point.revenue === 0
                      ? '₹0'
                      : point.revenue >= 1000
                      ? `₹${(point.revenue / 1000).toFixed(1)}k`
                      : `₹${point.revenue.toLocaleString('en-IN')}`}
                  </span>
                  <div className="w-full max-w-[44px] flex-1 flex items-end bg-stone-100/70">
                    <div
                      className={`w-full transition-all duration-300 ${
                        isCurrent
                          ? 'bg-[#641D26]'
                          : 'bg-[#B39455]/75 group-hover:bg-[#641D26]/85'
                      }`}
                      style={{ height: `${heightPct}%` }}
                      title={`${point.label}: ₹${point.revenue.toLocaleString('en-IN')}`}
                    />
                  </div>
                  <span className="mt-2 text-xs font-medium text-stone-600">
                    {point.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weekly Sales Statistics */}
        <div className="lg:col-span-5 bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-stone-900">
                Weekly Sales Statistics
              </h2>
              <p className="text-xs text-stone-500">Last 7 days order &amp; billing flow</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-medium text-[#641D26] hover:underline cursor-pointer"
            >
              Orders
            </button>
          </div>

          <div className="space-y-3">
            {metrics.weeklySales.map((day) => {
              const barPct =
                day.revenue > 0 ? Math.max(8, Math.round((day.revenue / maxWeeklyRev) * 100)) : 0;
              return (
                <div key={day.date} className="flex items-center gap-3 text-xs">
                  <span className="w-9 font-semibold text-stone-700 shrink-0">
                    {day.label}
                  </span>
                  <div className="flex-1 h-5 bg-stone-100 overflow-hidden">
                    <div
                      className="h-full bg-[#291B17] transition-all"
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <span className="w-16 text-right font-mono text-stone-800 tabular-nums shrink-0">
                    ₹{day.revenue.toLocaleString('en-IN')}
                  </span>
                  <span className="w-12 text-right text-[11px] text-stone-400 tabular-nums shrink-0">
                    {day.orders} ord
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Orders & Upcoming Reservations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-stone-900">Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-medium text-[#641D26] hover:underline cursor-pointer"
            >
              View all orders
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 uppercase tracking-wider">
                  <th className="py-2.5 pr-3 font-semibold">Order</th>
                  <th className="py-2.5 px-3 font-semibold">Customer</th>
                  <th className="py-2.5 px-3 font-semibold">Items</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {recentOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-stone-500">
                      No customer orders recorded yet.
                    </td>
                  </tr>
                ) : (
                  recentOrders.slice(0, 6).map((ord) => (
                    <tr key={ord.id} className="hover:bg-stone-50/70">
                      <td className="py-3 pr-3 font-mono font-semibold text-stone-900 whitespace-nowrap tabular-nums">
                        #{ord.orderCode}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-stone-900">{ord.customerName}</p>
                        <p className="text-[11px] text-stone-400">{ord.diningMode}</p>
                      </td>
                      <td className="py-3 px-3 text-stone-600 max-w-[200px] truncate">
                        {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-stone-900 tabular-nums whitespace-nowrap">
                        ₹{ord.total.toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-medium border ${ORDER_STATUS_BADGE[ord.status]}`}
                        >
                          {ord.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-stone-900">
              Recent Table Reservations
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('reservations')}
              className="text-xs font-medium text-[#641D26] hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          {!stats || stats.recentReservations.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center">
              No reservations received yet.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {stats.recentReservations.map((r) => (
                <div key={r.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-stone-900 truncate">{r.customer_name}</p>
                    <p className="text-[11px] text-stone-500 font-mono tabular-nums mt-0.5">
                      {r.confirmation_code} · {r.reservation_date} {r.reservation_time} ·{' '}
                      {r.guest_count} guests
                    </p>
                  </div>
                  <span
                    className={`text-[11px] font-semibold capitalize shrink-0 ${
                      r.status === 'confirmed'
                        ? 'text-emerald-700'
                        : r.status === 'pending'
                        ? 'text-amber-700'
                        : 'text-red-700'
                    }`}
                  >
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

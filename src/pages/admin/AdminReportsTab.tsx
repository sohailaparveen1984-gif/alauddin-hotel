import React, { useMemo, useState } from 'react';
import { Download, TrendingUp } from 'lucide-react';
import {
  buildOrdersCsvReport,
  computeSalesAnalytics,
  type AdminOrder,
} from './adminDeskStore';

interface AdminReportsTabProps {
  orders: AdminOrder[];
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const AdminReportsTab: React.FC<AdminReportsTabProps> = ({ orders, onNotify }) => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const summary = useMemo(
    () => computeSalesAnalytics(orders, period, dateFrom || undefined, dateTo || undefined),
    [orders, period, dateFrom, dateTo]
  );

  const maxSeriesRev = Math.max(1, ...summary.series.map((s) => s.revenue));
  const maxDishRev = Math.max(1, ...summary.bestSellingDishes.map((d) => d.revenue));

  const handleExportCsv = () => {
    const filteredOrders = orders.filter((o) => {
      const d = o.createdAt.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
    const csv = buildOrdersCsvReport(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alauddin-hotel-sales-${period}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify('Sales report exported as CSV.');
  };

  return (
    <div className="space-y-6">
      {/* Filter & Export Bar */}
      <div className="bg-white border border-stone-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex border border-stone-300 bg-[#F8F7F4]">
            {(['daily', 'weekly', 'monthly'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`px-3.5 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                  period === p ? 'bg-[#291B17] text-white' : 'text-stone-700 hover:bg-stone-200/60'
                }`}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-stone-500">From</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Report start date"
              className="px-2.5 py-1.5 border border-stone-300 tabular-nums"
            />
            <span className="text-stone-500">To</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Report end date"
              className="px-2.5 py-1.5 border border-stone-300 tabular-nums"
            />
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs text-[#641D26] underline cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer self-start lg:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV Report</span>
        </button>
      </div>

      {/* Analytics KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Period Revenue
          </p>
          <p className="mt-2 text-2xl font-semibold text-emerald-700 tabular-nums">
            ₹{summary.periodRevenue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Average Order Value
          </p>
          <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums">
            ₹{summary.avgOrderValue.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Order Completion Rate
          </p>
          <p className="mt-2 text-2xl font-semibold text-[#641D26] tabular-nums">
            {summary.completedRate}% ({summary.orderCount} orders)
          </p>
        </div>
        <div className="bg-white border border-stone-200 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Customer Growth
          </p>
          {summary.customerGrowthPct === null ? (
            <div className="mt-2">
              <p className="text-2xl font-semibold text-stone-900 tabular-nums">—</p>
              <p className="text-[11px] text-stone-400">Needs prior period orders</p>
            </div>
          ) : (
            <p className="mt-2 text-2xl font-semibold text-stone-900 tabular-nums inline-flex items-center gap-1.5">
              <span>
                {summary.customerGrowthPct >= 0
                  ? `+${summary.customerGrowthPct}%`
                  : `${summary.customerGrowthPct}%`}
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </p>
          )}
        </div>
      </div>

      {/* Charts: Best-Selling Dishes + Revenue Series */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-stone-200 p-6">
          <h2 className="text-base font-semibold text-stone-900 mb-1">
            Best-Selling Dishes
          </h2>
          <p className="text-xs text-stone-500 mb-5">
            Ranked by cumulative sales revenue across non-cancelled orders
          </p>
          {summary.bestSellingDishes.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center">
              No dish sales recorded for the selected period yet.
            </p>
          ) : (
            <div className="space-y-4">
              {summary.bestSellingDishes.map((dish, idx) => (
                <div key={dish.name} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-stone-900">
                      {idx + 1}. {dish.name}
                    </span>
                    <span className="font-mono text-stone-700 tabular-nums">
                      {dish.quantity} sold · ₹{dish.revenue.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="h-3 bg-stone-100 overflow-hidden">
                    <div
                      className="h-full bg-[#641D26]"
                      style={{
                        width: `${Math.max(10, Math.round((dish.revenue / maxDishRev) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white border border-stone-200 p-6 space-y-6">
          <div>
            <h2 className="text-base font-semibold text-stone-900 mb-1">
              Sales Breakdown ({period})
            </h2>
            <p className="text-xs text-stone-500 mb-4">
              Revenue &amp; volume grouped by {period} bucket
            </p>
            {summary.series.length === 0 ? (
              <p className="text-sm text-stone-500 py-6 text-center">
                No orders found for the selected date range.
              </p>
            ) : (
              <div className="space-y-3">
                {summary.series.map((row) => (
                  <div key={row.label} className="flex items-center gap-3 text-xs">
                    <span className="w-20 font-mono text-stone-600 tabular-nums shrink-0">
                      {row.label}
                    </span>
                    <div className="flex-1 h-5 bg-stone-100 overflow-hidden">
                      <div
                        className="h-full bg-[#B39455]"
                        style={{
                          width: `${
                            row.revenue > 0
                              ? Math.max(8, Math.round((row.revenue / maxSeriesRev) * 100))
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    <span className="w-20 text-right font-mono font-semibold text-stone-900 tabular-nums shrink-0">
                      ₹{row.revenue.toLocaleString('en-IN')}
                    </span>
                    <span className="w-12 text-right text-stone-500 tabular-nums shrink-0">
                      ({row.orders})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-stone-200">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-3">
              Order Status Distribution
            </h3>
            <div className="grid grid-cols-5 gap-2 text-center">
              {summary.statusBreakdown.map((s) => (
                <div key={s.status} className="border border-stone-200 bg-[#F8F7F4] p-2.5">
                  <p className="text-lg font-semibold font-mono text-stone-900 tabular-nums">
                    {s.count}
                  </p>
                  <p className="text-[11px] text-stone-500 truncate">{s.status}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

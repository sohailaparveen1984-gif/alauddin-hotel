import React, { useEffect, useMemo, useState } from 'react';
import { Eye, Plus, Search, Trash2, X } from 'lucide-react';
import {
  filterOrders,
  type AdminOrder,
  type DiningMode,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from './adminDeskStore';
import type { MenuItem } from '../../types/restaurant';

interface AdminOrdersTabProps {
  orders: AdminOrder[];
  menuItems: MenuItem[];
  taxPercent: number;
  onUpdateOrder: (
    orderId: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
  ) => Promise<void>;
  onCreateOrder: (order: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    diningMode: DiningMode;
    tableOrAddress: string;
    paymentMethod: PaymentMethod;
    couponCode?: string;
    items: Array<{ menuItemId: string; quantity: number }>;
  }) => Promise<void>;
  onDeleteOrder: (orderId: string) => Promise<void>;
}

const ALL_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Preparing',
  'Completed',
  'Cancelled',
];

const STATUS_STYLE: Record<OrderStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  Preparing: 'bg-purple-50 text-purple-800 border-purple-200',
  Completed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
};

const PAYMENT_STYLE: Record<PaymentStatus, string> = {
  Paid: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  Pending: 'text-amber-700 bg-amber-50 border-amber-200',
  Refunded: 'text-stone-600 bg-stone-100 border-stone-200',
};

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  orders,
  menuItems,
  taxPercent,
  onUpdateOrder,
  onCreateOrder,
  onDeleteOrder,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<AdminOrder | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminOrder | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Create order form state
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('+91 ');
  const [newCustomerEmail, setNewCustomerEmail] = useState('');
  const [newDiningMode, setNewDiningMode] = useState<DiningMode>('Dine-In');
  const [newTableOrAddress, setNewTableOrAddress] = useState('Table 01');
  const [newMenuItemId, setNewMenuItemId] = useState(menuItems[0]?.id || '');
  const [newQuantity, setNewQuantity] = useState(1);
  const [newPaymentMethod, setNewPaymentMethod] = useState<PaymentMethod>('UPI');
  const [newCouponCode, setNewCouponCode] = useState('');

  useEffect(() => {
    if (!newMenuItemId && menuItems[0]?.id) {
      setNewMenuItemId(menuItems[0].id);
    }
  }, [menuItems, newMenuItemId]);

  const filtered = useMemo(
    () => filterOrders(orders, { search, status: statusFilter }),
    [orders, search, statusFilter]
  );

  const activeOrder = selectedOrder
    ? orders.find((o) => o.id === selectedOrder.id) || null
    : null;

  const selectedMenuItem = menuItems.find((m) => m.id === newMenuItemId) || menuItems[0];
  const previewSubtotal = (selectedMenuItem?.price ?? 0) * newQuantity;
  const previewTax = Math.round((previewSubtotal * taxPercent) / 100);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMenuItem) return;
    setSaving(true);
    try {
      await onCreateOrder({
        customerName: newCustomerName.trim(),
        customerPhone: newCustomerPhone.trim(),
        customerEmail: newCustomerEmail.trim() || undefined,
        diningMode: newDiningMode,
        tableOrAddress: newTableOrAddress.trim(),
        paymentMethod: newPaymentMethod,
        couponCode: newCouponCode.trim().toUpperCase() || undefined,
        items: [{ menuItemId: selectedMenuItem.id, quantity: newQuantity }],
      });
      setCreateOpen(false);
      setNewCustomerName('');
      setNewCustomerPhone('+91 ');
      setNewCustomerEmail('');
      setNewCouponCode('');
      setNewQuantity(1);
    } catch {
      // Error surfaced via parent toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {/* Search + Filter Toolbar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer or order ID..."
                aria-label="Search orders"
                className="pl-9 pr-3 py-2 border border-stone-300 text-sm w-64 focus:outline-none focus:border-[#641D26]"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by order status"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Statuses</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            {(search || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setStatusFilter('all');
                }}
                className="text-xs text-[#641D26] underline cursor-pointer"
              >
                Clear filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-stone-500 tabular-nums">
              {filtered.length} order{filtered.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              disabled={menuItems.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Log Order</span>
            </button>
          </div>
        </div>

        {/* Orders Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase tracking-wider">
                <th className="py-3 pr-4 font-semibold">Order ID</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Mode / Location</th>
                <th className="py-3 px-4 font-semibold text-right">Total</th>
                <th className="py-3 px-4 font-semibold">Payment</th>
                <th className="py-3 px-4 font-semibold">Order Status</th>
                <th className="py-3 pl-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-stone-500">
                    {orders.length === 0
                      ? 'No orders have been placed yet. Customer and desk orders appear here in real time.'
                      : 'No orders match your current search or filter.'}
                  </td>
                </tr>
              ) : (
                filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-stone-50/80 align-middle">
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <p className="font-mono text-xs font-semibold text-stone-900 tabular-nums">
                        #{order.orderCode}
                      </p>
                      <p className="text-[11px] font-mono text-stone-400 tabular-nums">
                        {order.createdAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 min-w-[170px]">
                      <p className="font-medium text-stone-900">{order.customerName}</p>
                      <p className="text-xs font-mono text-stone-500 tabular-nums">
                        {order.customerPhone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-stone-600">
                      <p className="font-semibold text-stone-800">{order.diningMode}</p>
                      <p className="truncate max-w-[190px]">{order.tableOrAddress}</p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-stone-900 tabular-nums whitespace-nowrap">
                      ₹{order.total.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-medium border ${PAYMENT_STYLE[order.paymentStatus]}`}
                      >
                        {order.paymentStatus} · {order.paymentMethod}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <select
                        value={order.status}
                        aria-label={`Update status for ${order.orderCode}`}
                        onChange={(e) =>
                          void onUpdateOrder(order.id, { status: e.target.value as OrderStatus })
                        }
                        className={`px-2.5 py-1 text-xs font-semibold border cursor-pointer focus:outline-none ${STATUS_STYLE[order.status]}`}
                      >
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-stone-900">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          aria-label={`View order ${order.orderCode}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 text-xs font-medium text-stone-700 hover:border-[#641D26] hover:text-[#641D26] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(order)}
                          aria-label={`Delete order ${order.orderCode}`}
                          className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Details Modal */}
      {activeOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-details-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="bg-white border border-stone-200 w-full max-w-lg p-6 space-y-5 my-8 shadow-xl">
            <div className="flex items-start justify-between border-b border-stone-200 pb-4">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-wider text-stone-500">
                  Order Details
                </p>
                <h3
                  id="order-details-title"
                  className="font-serif text-2xl font-semibold text-stone-900"
                >
                  #{activeOrder.orderCode} — {activeOrder.customerName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-[#F8F7F4] border border-stone-200 p-4">
              <div>
                <p className="text-stone-500">Customer Contact</p>
                <p className="font-semibold text-stone-900 mt-0.5">{activeOrder.customerName}</p>
                <p className="font-mono text-stone-700">{activeOrder.customerPhone}</p>
                {activeOrder.customerEmail && (
                  <p className="text-stone-500 truncate">{activeOrder.customerEmail}</p>
                )}
              </div>
              <div>
                <p className="text-stone-500">Service &amp; Seating</p>
                <p className="font-semibold text-stone-900 mt-0.5">{activeOrder.diningMode}</p>
                <p className="text-stone-700">{activeOrder.tableOrAddress}</p>
                <p className="font-mono text-stone-400 mt-0.5">
                  {activeOrder.createdAt.slice(0, 16).replace('T', ' ')}
                </p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2">
                Dishes Ordered
              </p>
              <div className="divide-y divide-stone-100 border border-stone-200 px-3">
                {activeOrder.items.map((item, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="text-stone-900 font-medium">
                      {item.quantity} × {item.name}
                    </span>
                    <span className="font-mono text-stone-800 tabular-nums">
                      ₹{(item.quantity * item.unitPrice).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 space-y-1 text-xs text-stone-600">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">
                    ₹{activeOrder.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {activeOrder.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>
                      Discount{activeOrder.discountCode ? ` (${activeOrder.discountCode})` : ''}
                    </span>
                    <span className="font-mono tabular-nums">
                      -₹{activeOrder.discount.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>GST ({taxPercent}%)</span>
                  <span className="font-mono tabular-nums">
                    ₹{activeOrder.tax.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-stone-200 text-sm font-semibold text-stone-900">
                  <span>Total Payable</span>
                  <span className="font-mono tabular-nums">
                    ₹{activeOrder.total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-stone-200">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Order Status
                </label>
                <select
                  value={activeOrder.status}
                  onChange={(e) =>
                    void onUpdateOrder(activeOrder.id, { status: e.target.value as OrderStatus })
                  }
                  className="w-full px-3 py-2 border border-stone-300 text-xs font-semibold bg-white"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Payment Status
                </label>
                <select
                  value={activeOrder.paymentStatus}
                  onChange={(e) =>
                    void onUpdateOrder(activeOrder.id, {
                      paymentStatus: e.target.value as PaymentStatus,
                    })
                  }
                  className="w-full px-3 py-2 border border-stone-300 text-xs font-semibold bg-white"
                >
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                  <option value="Refunded">Refunded</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Log New Order Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-order-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-stone-200 w-full max-w-md p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 id="create-order-title" className="font-serif text-2xl font-semibold text-stone-900">
                Log Guest Order
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close new order modal"
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="space-y-3.5 text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={newCustomerPhone}
                    onChange={(e) => setNewCustomerPhone(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={newCustomerEmail}
                    onChange={(e) => setNewCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Dining Mode
                  </label>
                  <select
                    value={newDiningMode}
                    onChange={(e) => setNewDiningMode(e.target.value as DiningMode)}
                    className="w-full px-3 py-2 border border-stone-300 bg-white"
                  >
                    <option value="Dine-In">Dine-In</option>
                    <option value="Takeaway">Takeaway</option>
                    <option value="Delivery">Delivery</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Table / Address
                  </label>
                  <input
                    type="text"
                    required
                    value={newTableOrAddress}
                    onChange={(e) => setNewTableOrAddress(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Dish
                  </label>
                  <select
                    value={newMenuItemId}
                    onChange={(e) => setNewMenuItemId(e.target.value)}
                    className="w-full px-3 py-2 border border-stone-300 bg-white"
                  >
                    {menuItems.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (₹{m.price})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Qty
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={newQuantity}
                    onChange={(e) => setNewQuantity(Math.max(1, Number(e.target.value)))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={newPaymentMethod}
                    onChange={(e) => setNewPaymentMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-stone-300 bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Coupon Code
                  </label>
                  <input
                    type="text"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="Optional"
                    className="w-full px-3 py-2 border border-stone-300 font-mono uppercase"
                  />
                </div>
              </div>
              <div className="bg-[#F8F7F4] border border-stone-200 px-3 py-2 text-xs text-stone-600 flex justify-between">
                <span>Est. Subtotal + {taxPercent}% GST</span>
                <span className="font-mono font-semibold text-stone-900 tabular-nums">
                  ₹{(previewSubtotal + previewTax).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !selectedMenuItem}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Creating...' : 'Create Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-stone-900">Delete Order?</h3>
            <p className="text-sm text-stone-600">
              Permanently remove order <span className="font-mono font-semibold">#{confirmDelete.orderCode}</span>{' '}
              for {confirmDelete.customerName}?
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDelete.id;
                  setConfirmDelete(null);
                  void onDeleteOrder(id);
                }}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

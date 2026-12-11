import React, { useMemo, useState } from 'react';
import { History, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  aggregateCustomers,
  type AdminCustomer,
  type AdminOrder,
  type EnrichedCustomer,
} from './adminDeskStore';

interface AdminCustomersTabProps {
  customers: AdminCustomer[];
  orders: AdminOrder[];
  onAddCustomer: (customer: Omit<AdminCustomer, 'id' | 'registeredAt'>) => Promise<void>;
  onUpdateCustomer: (
    id: string,
    customer: Omit<AdminCustomer, 'id' | 'registeredAt'>
  ) => Promise<void>;
  onDeleteCustomer: (id: string) => Promise<void>;
}

export const AdminCustomersTab: React.FC<AdminCustomersTabProps> = ({
  customers,
  orders,
  onAddCustomer,
  onUpdateCustomer,
  onDeleteCustomer,
}) => {
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [historyCustomer, setHistoryCustomer] = useState<EnrichedCustomer | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCustomer | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminCustomer | null>(null);
  const [saving, setSaving] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+91 ');
  const [newEmail, setNewEmail] = useState('');
  const [newTier, setNewTier] = useState<AdminCustomer['tier']>('Regular');
  const [newNotes, setNewNotes] = useState('');

  const enriched = useMemo(
    () => aggregateCustomers(customers, orders, { search, tier: tierFilter }),
    [customers, orders, search, tierFilter]
  );

  const openCreate = () => {
    setEditing(null);
    setNewName('');
    setNewPhone('+91 ');
    setNewEmail('');
    setNewTier('Regular');
    setNewNotes('');
    setModalOpen(true);
  };

  const openEdit = (cust: AdminCustomer) => {
    setEditing(cust);
    setNewName(cust.name);
    setNewPhone(cust.phone);
    setNewEmail(cust.email);
    setNewTier(cust.tier);
    setNewNotes(cust.notes);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: newName.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim(),
        tier: newTier,
        notes: newNotes.trim(),
      };
      if (editing) {
        await onUpdateCustomer(editing.id, payload);
      } else {
        await onAddCustomer(payload);
      }
      setModalOpen(false);
    } catch {
      // surfaced via parent toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone, or email..."
                aria-label="Search customers"
                className="pl-9 pr-3 py-2 border border-stone-300 text-sm w-64 focus:outline-none focus:border-[#641D26]"
              />
            </div>

            <select
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value)}
              aria-label="Filter customers by tier"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Guests</option>
              <option value="Royal">Royal Tier</option>
              <option value="Gold">Gold Tier</option>
              <option value="Regular">Regular</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Customer</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase tracking-wider">
                <th className="py-3 pr-4 font-semibold">Customer Name</th>
                <th className="py-3 px-4 font-semibold">Contact Info</th>
                <th className="py-3 px-4 font-semibold text-right">Total Orders</th>
                <th className="py-3 px-4 font-semibold text-right">Total Spend</th>
                <th className="py-3 px-4 font-semibold">Registered</th>
                <th className="py-3 pl-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {enriched.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-stone-500">
                    {customers.length === 0
                      ? 'No customers registered yet. Guests are added automatically when they order or reserve, or can be added manually.'
                      : 'No customers match the current search.'}
                  </td>
                </tr>
              ) : (
                enriched.map((cust) => (
                  <tr key={cust.id} className="hover:bg-stone-50 align-middle">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-stone-900">{cust.name}</span>
                        <span
                          className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 border ${
                            cust.tier === 'Royal'
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : cust.tier === 'Gold'
                              ? 'border-stone-300 bg-stone-100 text-stone-700'
                              : 'border-stone-200 bg-white text-stone-500'
                          }`}
                        >
                          {cust.tier}
                        </span>
                      </div>
                      {cust.notes && (
                        <p className="text-xs text-stone-400 truncate max-w-xs mt-0.5">
                          {cust.notes}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <p className="font-mono text-stone-800 tabular-nums">{cust.phone}</p>
                      <p className="text-stone-500 truncate max-w-[200px]">
                        {cust.email || '—'}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-stone-900 tabular-nums">
                      {cust.totalOrders}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                      ₹{cust.totalSpent.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-stone-600 tabular-nums whitespace-nowrap">
                      {cust.registeredAt}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setHistoryCustomer(cust)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-stone-300 text-xs font-medium text-stone-700 hover:border-[#641D26] hover:text-[#641D26] cursor-pointer"
                        >
                          <History className="w-3.5 h-3.5" />
                          <span>History ({cust.totalOrders})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(cust)}
                          aria-label={`Edit ${cust.name}`}
                          className="p-1.5 text-stone-600 hover:text-[#641D26] cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(cust)}
                          aria-label={`Delete ${cust.name}`}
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

      {/* Customer Order History Modal */}
      {historyCustomer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHistoryCustomer(null);
          }}
        >
          <div className="bg-white border border-stone-200 max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-start justify-between border-b border-stone-200 pb-3">
              <div>
                <h3 className="font-serif text-2xl font-semibold text-stone-900">
                  {historyCustomer.name}
                </h3>
                <p className="text-xs text-stone-500 font-mono mt-0.5">
                  {historyCustomer.phone} · Registered {historyCustomer.registeredAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryCustomer(null)}
                aria-label="Close order history"
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {historyCustomer.orders.length === 0 ? (
              <p className="text-sm text-stone-500 py-8 text-center">
                No completed or active orders recorded for this guest yet.
              </p>
            ) : (
              <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
                {historyCustomer.orders.map((ord) => (
                  <div key={ord.id} className="py-3 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <p className="font-mono font-semibold text-stone-900">
                        #{ord.orderCode} · {ord.diningMode}
                      </p>
                      <p className="text-stone-600 mt-0.5">
                        {ord.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>
                      <p className="font-mono text-stone-400 mt-0.5">
                        {ord.createdAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono font-semibold text-stone-900 tabular-nums">
                        ₹{ord.total.toLocaleString('en-IN')}
                      </p>
                      <p className="text-[11px] font-medium text-stone-500 mt-0.5">
                        {ord.status}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Customer Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                {editing ? 'Edit Customer' : 'Add Customer'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close customer modal"
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="text"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Guest Tier
                </label>
                <select
                  value={newTier}
                  onChange={(e) => setNewTier(e.target.value as AdminCustomer['tier'])}
                  className="w-full px-3 py-2 border border-stone-300 bg-white"
                >
                  <option value="Regular">Regular</option>
                  <option value="Gold">Gold</option>
                  <option value="Royal">Royal</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Hospitality Notes
                </label>
                <textarea
                  rows={2}
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-stone-900">Delete Customer?</h3>
            <p className="text-sm text-stone-600">
              Remove <span className="font-semibold">{confirmDelete.name}</span> from guest records?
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
                  void onDeleteCustomer(id);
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

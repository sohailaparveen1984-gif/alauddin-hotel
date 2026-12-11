import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Tag, Trash2, X } from 'lucide-react';
import type { AdminOffer } from './adminDeskStore';

interface AdminOffersTabProps {
  offers: AdminOffer[];
  onSaveOffer: (
    offer: Omit<AdminOffer, 'id' | 'usageCount'>,
    existingId?: string
  ) => Promise<void>;
  onToggleOffer: (id: string) => Promise<void>;
  onDeleteOffer: (id: string) => Promise<void>;
}

export const AdminOffersTab: React.FC<AdminOffersTabProps> = ({
  offers,
  onSaveOffer,
  onToggleOffer,
  onDeleteOffer,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminOffer | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminOffer | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const nextMonth = new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10);

  const [form, setForm] = useState({
    title: '',
    code: '',
    description: '',
    discountPercent: 15,
    minOrder: 1000,
    startDate: today,
    endDate: nextMonth,
    isActive: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return offers.filter((off) => {
      if (statusFilter === 'active' && !off.isActive) return false;
      if (statusFilter === 'inactive' && off.isActive) return false;
      if (q) {
        return (
          off.title.toLowerCase().includes(q) ||
          off.code.toLowerCase().includes(q) ||
          off.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [offers, search, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      title: '',
      code: '',
      description: '',
      discountPercent: 15,
      minOrder: 1000,
      startDate: today,
      endDate: nextMonth,
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (off: AdminOffer) => {
    setEditing(off);
    setFormError(null);
    setForm({
      title: off.title,
      code: off.code,
      description: off.description,
      discountPercent: off.discountPercent,
      minOrder: off.minOrder,
      startDate: off.startDate,
      endDate: off.endDate,
      isActive: off.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.endDate < form.startDate) {
      setFormError('End date must be on or after the start date.');
      return;
    }
    if (form.discountPercent < 1 || form.discountPercent > 90) {
      setFormError('Discount percentage must be between 1% and 90%.');
      return;
    }
    setSaving(true);
    try {
      await onSaveOffer(
        {
          ...form,
          title: form.title.trim(),
          code: form.code.trim().toUpperCase(),
          description: form.description.trim(),
        },
        editing?.id
      );
      setModalOpen(false);
    } catch {
      // error surfaced via parent toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search offers or coupon code..."
              aria-label="Search promotional offers"
              className="px-3 py-2 border border-stone-300 text-sm w-64 focus:outline-none focus:border-[#641D26]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
              aria-label="Filter offers"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Offers</option>
              <option value="active">Active Only</option>
              <option value="inactive">Paused / Inactive</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Create Offer</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((offer) => (
            <div
              key={offer.id}
              className="border border-stone-200 p-5 bg-[#FBFBF9] flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#291B17] text-[#FFF8E9] font-mono text-xs font-semibold tracking-wider">
                    <Tag className="w-3 h-3 text-[#B39455]" />
                    <span>{offer.code}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleOffer(offer.id)}
                    className={`px-2 py-0.5 text-[11px] font-semibold border cursor-pointer ${
                      offer.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-stone-100 text-stone-500 border-stone-200'
                    }`}
                  >
                    {offer.isActive ? 'Active' : 'Paused'}
                  </button>
                </div>

                <div>
                  <h3 className="font-semibold text-base text-stone-900">{offer.title}</h3>
                  <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                    {offer.description}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 space-y-3">
                <div className="flex items-center justify-between text-xs text-stone-600">
                  <span className="font-semibold text-[#641D26] text-sm">
                    {offer.discountPercent}% OFF
                  </span>
                  <span className="font-mono tabular-nums">
                    Min ₹{offer.minOrder} · {offer.usageCount} uses
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono text-stone-500 tabular-nums">
                  <span>
                    {offer.startDate} → {offer.endDate}
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(offer)}
                      aria-label={`Edit offer ${offer.code}`}
                      className="p-1 text-stone-600 hover:text-[#641D26] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(offer)}
                      aria-label={`Delete offer ${offer.code}`}
                      className="p-1 text-stone-400 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-stone-500">
            {offers.length === 0
              ? 'No promotional offers created yet. Click "Create Offer" to launch a real coupon code.'
              : 'No promotional offers match your filter.'}
          </p>
        )}
      </div>

      {/* Add / Edit Offer Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-stone-200 max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                {editing ? `Edit ${editing.code}` : 'Create Promotional Offer'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Offer Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Coupon Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    placeholder="e.g. ROYAL15"
                    className="w-full px-3 py-2 border border-stone-300 font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Description *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Discount (%) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    required
                    value={form.discountPercent}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, discountPercent: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Min Order (₹) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={form.minOrder}
                    onChange={(e) => setForm((p) => ({ ...p, minOrder: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Valid From *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Valid Until *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                />
                <span>Offer Active Immediately</span>
              </label>

              <div className="flex justify-end gap-3 pt-3 border-t border-stone-200">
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
                  {saving ? 'Saving...' : editing ? 'Save Offer' : 'Create Offer'}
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
            <h3 className="font-serif text-2xl font-semibold text-stone-900">Delete Offer?</h3>
            <p className="text-sm text-stone-600">
              Remove coupon <span className="font-mono font-semibold">{confirmDelete.code}</span> (
              {confirmDelete.title})?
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
                  void onDeleteOffer(id);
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

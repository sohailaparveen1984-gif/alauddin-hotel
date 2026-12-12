import React, { useCallback, useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2, X, XCircle } from 'lucide-react';
import { api } from '../../lib/api';
import { useReservationRealtime } from '../../hooks/useReservationRealtime';
import type { Reservation, ReservationStatus } from '../../types/restaurant';

interface AdminReservationsTabProps {
  token: string;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onRefreshOverview: () => Promise<void>;
  onAuthExpired: () => void;
}

const STATUS_STYLES: Record<ReservationStatus, string> = {
  pending: 'text-amber-700',
  confirmed: 'text-emerald-700',
  rejected: 'text-red-700',
  cancelled: 'text-stone-500',
};

export const AdminReservationsTab: React.FC<AdminReservationsTabProps> = ({
  token,
  onNotify,
  onRefreshOverview,
  onAuthExpired,
}) => {
  const [items, setItems] = useState<Reservation[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState<Reservation | null>(null);

  // Edit reservation modal state
  const [editing, setEditing] = useState<Reservation | null>(null);
  const [editForm, setEditForm] = useState({
    customer_name: '',
    phone: '',
    email: '',
    reservation_date: '',
    reservation_time: '19:30',
    guest_count: 2,
    special_requests: '',
    status: 'pending' as ReservationStatus,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const loadReservations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getAdminReservations(token, {
        search,
        status: statusFilter,
        date: dateFilter,
        page,
        pageSize,
      });
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load reservations.';
      if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
        onAuthExpired();
      } else {
        onNotify(msg, 'error');
      }
    } finally {
      setLoading(false);
    }
  }, [token, search, statusFilter, dateFilter, page, onNotify, onAuthExpired]);

  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);

  useReservationRealtime({
    adminToken: token,
    onReservationCreated: useCallback(
      (created: Reservation) => {
        onNotify(`New reservation ${created.confirmation_code} from ${created.customer_name}.`);
        void loadReservations();
        void onRefreshOverview();
      },
      [loadReservations, onNotify, onRefreshOverview]
    ),
    onReservationUpdated: useCallback(
      (updated: Reservation) => {
        setItems((prev) => prev.map((row) => (row.id === updated.id ? updated : row)));
        void onRefreshOverview();
      },
      [onRefreshOverview]
    ),
    onReservationDeleted: useCallback(
      ({ id }) => {
        setItems((prev) => prev.filter((row) => row.id !== id));
        void loadReservations();
        void onRefreshOverview();
      },
      [loadReservations, onRefreshOverview]
    ),
  });

  const handleStatusChange = async (res: Reservation, nextStatus: ReservationStatus) => {
    try {
      await api.updateReservationStatus(token, res.id, nextStatus);
      onNotify(`Reservation ${res.confirmation_code} marked as ${nextStatus}.`);
      await Promise.all([loadReservations(), onRefreshOverview()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update reservation.';
      if (msg.toLowerCase().includes('session')) {
        onAuthExpired();
      } else {
        onNotify(msg, 'error');
      }
    }
  };

  const openEditModal = (res: Reservation) => {
    setEditing(res);
    setEditForm({
      customer_name: res.customer_name,
      phone: res.phone,
      email: res.email || '',
      reservation_date: res.reservation_date,
      reservation_time: res.reservation_time,
      guest_count: res.guest_count,
      special_requests: res.special_requests || '',
      status: res.status,
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSavingEdit(true);
    try {
      await api.updateReservation(token, editing.id, {
        ...editForm,
        email: editForm.email.trim() || null,
        special_requests: editForm.special_requests.trim() || null,
      });
      onNotify(`Updated reservation ${editing.confirmation_code}.`);
      setEditing(null);
      await Promise.all([loadReservations(), onRefreshOverview()]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update reservation.';
      if (msg.toLowerCase().includes('session')) {
        onAuthExpired();
      } else {
        onNotify(msg, 'error');
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await api.deleteReservation(token, confirmDelete.id);
      onNotify(`Reservation ${confirmDelete.confirmation_code} deleted.`);
      setConfirmDelete(null);
      await Promise.all([loadReservations(), onRefreshOverview()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete reservation.', 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="bg-white border border-stone-200 p-6 space-y-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Search & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search guest, code, or phone..."
            aria-label="Search reservations"
            className="px-3 py-2 border border-stone-300 text-sm w-64 focus:outline-none focus:border-[#641D26]"
          />

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => {
              setPage(1);
              setDateFilter(e.target.value);
            }}
            aria-label="Filter by reservation date"
            className="px-3 py-2 border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-[#641D26]"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            aria-label="Filter by reservation status"
            className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {(search || dateFilter || statusFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDateFilter('');
                setStatusFilter('all');
                setPage(1);
              }}
              className="text-xs text-[#641D26] underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        <p className="text-xs text-stone-500 font-mono tabular-nums">
          {total} reservation{total === 1 ? '' : 's'}
        </p>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase tracking-wider">
              <th className="py-3 pr-4 font-semibold">Code</th>
              <th className="py-3 px-4 font-semibold">Guest</th>
              <th className="py-3 px-4 font-semibold">Date &amp; Time</th>
              <th className="py-3 px-4 font-semibold text-right">Party</th>
              <th className="py-3 px-4 font-semibold">Special Requests</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 pl-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={7} className="py-4">
                    <div className="h-5 bg-stone-100 animate-pulse" />
                  </td>
                </tr>
              ))
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-stone-500">
                  No reservations found for the selected filters.
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="hover:bg-stone-50 align-top">
                  <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-stone-800 whitespace-nowrap tabular-nums">
                    {r.confirmation_code}
                  </td>
                  <td className="py-3.5 px-4 min-w-[180px]">
                    <p className="font-medium text-stone-900">{r.customer_name}</p>
                    <p className="text-xs text-stone-500 font-mono tabular-nums">{r.phone}</p>
                    {r.email && <p className="text-xs text-stone-500 truncate max-w-[180px]">{r.email}</p>}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-stone-800 whitespace-nowrap tabular-nums">
                    {r.reservation_date} · {r.reservation_time}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-medium text-stone-900 tabular-nums">
                    {r.guest_count}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-stone-600 max-w-xs">
                    {r.special_requests || <span className="text-stone-400">None</span>}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className={`text-xs font-semibold capitalize ${STATUS_STYLES[r.status]}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(r)}
                        title="Edit reservation"
                        aria-label={`Edit ${r.confirmation_code}`}
                        className="p-1.5 text-stone-600 hover:text-[#641D26] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {r.status !== 'confirmed' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r, 'confirmed')}
                          title="Confirm reservation"
                          aria-label={`Confirm ${r.confirmation_code}`}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      {r.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r, 'rejected')}
                          title="Reject reservation"
                          aria-label={`Reject ${r.confirmation_code}`}
                          className="p-1.5 text-amber-700 hover:bg-amber-50 cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                      {r.status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(r, 'cancelled')}
                          className="px-2 py-1 text-xs text-stone-600 hover:text-stone-900 underline cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(r)}
                        aria-label={`Delete ${r.confirmation_code}`}
                        className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-3 border-t border-stone-200 text-xs text-stone-600">
        <span className="font-mono tabular-nums">
          Page {page} of {totalPages}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-stone-300 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            aria-label="Next page"
            className="inline-flex items-center gap-1 px-3 py-1.5 border border-stone-300 disabled:opacity-40 cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Edit Reservation Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-reservation-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-stone-200 max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 id="edit-reservation-title" className="font-serif text-2xl font-semibold text-stone-900">
                Edit Reservation ({editing.confirmation_code})
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Guest Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.customer_name}
                    onChange={(e) => setEditForm((p) => ({ ...p, customer_name: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Phone *
                  </label>
                  <input
                    type="text"
                    required
                    value={editForm.phone}
                    onChange={(e) => setEditForm((p) => ({ ...p, phone: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editForm.reservation_date}
                    onChange={(e) => setEditForm((p) => ({ ...p, reservation_date: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Time *
                  </label>
                  <input
                    type="time"
                    required
                    value={editForm.reservation_time}
                    onChange={(e) => setEditForm((p) => ({ ...p, reservation_time: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Party Size *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={editForm.guest_count}
                    onChange={(e) => setEditForm((p) => ({ ...p, guest_count: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Guest Email
                  </label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm((p) => ({ ...p, email: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Status
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) =>
                      setEditForm((p) => ({ ...p, status: e.target.value as ReservationStatus }))
                    }
                    className="w-full px-3 py-2 border border-stone-300 bg-white"
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="rejected">Rejected</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Special Requests
                </label>
                <textarea
                  rows={2}
                  value={editForm.special_requests}
                  onChange={(e) => setEditForm((p) => ({ ...p, special_requests: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div className="flex justify-end gap-3 pt-3 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold uppercase tracking-wider disabled:opacity-60 cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Reservation'}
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
            <h3 className="font-serif text-2xl font-semibold text-stone-900">
              Delete Reservation?
            </h3>
            <p className="text-sm text-stone-600">
              Permanently remove booking{' '}
              <span className="font-mono font-semibold text-stone-900">
                {confirmDelete.confirmation_code}
              </span>{' '}
              for {confirmDelete.customer_name}?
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
                onClick={handleDelete}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold uppercase tracking-wider hover:bg-red-800 cursor-pointer"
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

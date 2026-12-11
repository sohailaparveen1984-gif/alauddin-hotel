import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { api } from '../../lib/api';
import type { MenuCategory, MenuItem } from '../../types/restaurant';

interface AdminCategoriesTabProps {
  token: string;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onAuthExpired: () => void;
}

const SUGGESTED_CATEGORIES = [
  'Biryani',
  'Chicken Specials',
  'Kebabs',
  'Vegetarian',
  'Desserts',
  'Beverages',
];

export const AdminCategoriesTab: React.FC<AdminCategoriesTabProps> = ({
  token,
  categories,
  menuItems,
  onRefresh,
  onNotify,
  onAuthExpired,
}) => {
  const [name, setName] = useState('');
  const [displayOrder, setDisplayOrder] = useState(categories.length + 1);
  const [saving, setSaving] = useState(false);

  const [editing, setEditing] = useState<MenuCategory | null>(null);
  const [editName, setEditName] = useState('');
  const [editOrder, setEditOrder] = useState(1);
  const [editActive, setEditActive] = useState(true);

  const [confirmDelete, setConfirmDelete] = useState<MenuCategory | null>(null);

  const itemCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of menuItems) {
      map.set(item.category_id, (map.get(item.category_id) ?? 0) + 1);
    }
    return map;
  }, [menuItems]);

  const handleApiError = (err: unknown, fallback: string) => {
    const msg = err instanceof Error ? err.message : fallback;
    if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
      onAuthExpired();
      return;
    }
    onNotify(msg, 'error');
  };

  const handleCreate = async (catNameToCreate: string) => {
    const trimmed = catNameToCreate.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      await api.createCategory(token, {
        name: trimmed,
        display_order: Number(displayOrder) || categories.length + 1,
        is_active: true,
      });
      setName('');
      setDisplayOrder(categories.length + 2);
      await onRefresh();
      onNotify(`Category "${trimmed}" created.`);
    } catch (err) {
      handleApiError(err, 'Unable to create category.');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (cat: MenuCategory) => {
    setEditing(cat);
    setEditName(cat.name);
    setEditOrder(cat.display_order);
    setEditActive(cat.is_active);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      await api.updateCategory(token, editing.id, {
        name: editName.trim(),
        display_order: Number(editOrder),
        is_active: editActive,
      });
      setEditing(null);
      await onRefresh();
      onNotify(`Category "${editName.trim()}" updated.`);
    } catch (err) {
      handleApiError(err, 'Unable to update category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (cat: MenuCategory) => {
    try {
      await api.updateCategory(token, cat.id, {
        name: cat.name,
        display_order: cat.display_order,
        is_active: !cat.is_active,
      });
      await onRefresh();
      onNotify(`Category "${cat.name}" ${!cat.is_active ? 'activated' : 'hidden'}.`);
    } catch (err) {
      handleApiError(err, 'Unable to update category.');
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    try {
      await api.deleteCategory(token, confirmDelete.id);
      onNotify(`Deleted category "${confirmDelete.name}".`);
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      handleApiError(err, 'Unable to delete category.');
    }
  };

  const existingNamesLower = new Set(categories.map((c) => c.name.toLowerCase()));

  return (
    <div className="space-y-6">
      {/* Create Category Panel */}
      <div className="bg-white border border-stone-200 p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div>
          <h2 className="text-base font-semibold text-stone-900">Create Category</h2>
          <p className="text-xs text-stone-500">
            Organize your culinary menu across signature categories shown to guests.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreate(name);
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[210px]">
            <label htmlFor="cat-create-name" className="block text-xs font-semibold text-stone-700 mb-1">
              Category Name *
            </label>
            <input
              id="cat-create-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Kebabs, Desserts, Beverages"
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div className="w-28">
            <label htmlFor="cat-create-order" className="block text-xs font-semibold text-stone-700 mb-1">
              Display Order
            </label>
            <input
              id="cat-create-order"
              type="number"
              min={0}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Number(e.target.value))}
              className="w-full px-3 py-2 border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Category</span>
          </button>
        </form>

        <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400 mr-1">
            Quick Add:
          </span>
          {SUGGESTED_CATEGORIES.map((preset) => {
            const exists = existingNamesLower.has(preset.toLowerCase());
            return (
              <button
                key={preset}
                type="button"
                disabled={exists || saving}
                onClick={() => void handleCreate(preset)}
                className={`px-2.5 py-1 text-xs border transition-colors ${
                  exists
                    ? 'border-stone-200 bg-stone-100 text-stone-400 cursor-default'
                    : 'border-stone-300 bg-[#F8F7F4] text-stone-700 hover:border-[#641D26] hover:text-[#641D26] cursor-pointer'
                }`}
              >
                {exists ? `✓ ${preset}` : `+ ${preset}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* Categories Table */}
      <div className="bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-stone-900">
            All Categories ({categories.length})
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase tracking-wider">
                <th className="py-3 pr-4 font-semibold">Order</th>
                <th className="py-3 px-4 font-semibold">Category Name</th>
                <th className="py-3 px-4 font-semibold text-right">Dishes Linked</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 pl-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {categories.map((cat) => (
                <tr key={cat.id} className="hover:bg-stone-50">
                  <td className="py-3.5 pr-4 font-mono text-xs text-stone-600 tabular-nums">
                    #{cat.display_order}
                  </td>
                  <td className="py-3.5 px-4 font-medium text-stone-900">{cat.name}</td>
                  <td className="py-3.5 px-4 text-right font-mono text-xs text-stone-700 tabular-nums">
                    {itemCounts.get(cat.id) ?? 0}
                  </td>
                  <td className="py-3.5 px-4">
                    <button
                      type="button"
                      onClick={() => void handleToggle(cat)}
                      className={`text-xs font-semibold underline cursor-pointer ${
                        cat.is_active ? 'text-emerald-700' : 'text-stone-400'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Hidden'}
                    </button>
                  </td>
                  <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit category ${cat.name}`}
                        className="p-1.5 text-stone-600 hover:text-[#641D26] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(cat)}
                        aria-label={`Delete category ${cat.name}`}
                        className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                Edit Category
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  min={0}
                  value={editOrder}
                  onChange={(e) => setEditOrder(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-stone-300 tabular-nums"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                />
                <span>Active on Public Menu</span>
              </label>
              <div className="flex justify-end gap-3 pt-2 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-stone-900">
              Delete Category?
            </h3>
            <p className="text-sm text-stone-600">
              Deleting <span className="font-semibold text-stone-900">{confirmDelete.name}</span>{' '}
              will also remove any dishes assigned to it. Continue?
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
                onClick={() => void handleDelete()}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold uppercase tracking-wider cursor-pointer"
              >
                Delete Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

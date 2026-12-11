import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../lib/api';
import { DishImage } from '../../components/DishImage';
import type { MenuCategory, MenuItem } from '../../types/restaurant';

interface AdminMenuTabProps {
  token: string;
  categories: MenuCategory[];
  items: MenuItem[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onAuthExpired: () => void;
}

export const AdminMenuTab: React.FC<AdminMenuTabProps> = ({
  token,
  categories,
  items,
  onRefresh,
  onNotify,
  onAuthExpired,
}) => {
  const [filterCat, setFilterCat] = useState('all');
  const [search, setSearch] = useState('');

  // Dish modal state
  const [editingDish, setEditingDish] = useState<MenuItem | null>(null);
  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [dishForm, setDishForm] = useState({
    category_id: categories[0]?.id || '',
    name: '',
    description: '',
    price: 750,
    image_url: '',
    is_available: true,
    is_featured: false,
    is_non_veg: true,
    display_order: 0,
  });
  const [uploading, setUploading] = useState(false);
  const [savingDish, setSavingDish] = useState(false);

  // Category modal state
  const [catName, setCatName] = useState('');
  const [catOrder, setCatOrder] = useState(categories.length + 1);
  const [savingCat, setSavingCat] = useState(false);

  // Confirm delete state
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'dish'; id: string; label: string }
    | { kind: 'category'; id: string; label: string }
    | null
  >(null);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterCat !== 'all' && item.category_id !== filterCat) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.description.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, filterCat, search]);

  const handleApiError = (err: unknown, fallback: string) => {
    const msg = err instanceof Error ? err.message : fallback;
    if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
      onAuthExpired();
      return;
    }
    onNotify(msg, 'error');
  };

  const openCreateDish = () => {
    setEditingDish(null);
    setDishForm({
      category_id: categories[0]?.id || '',
      name: '',
      description: '',
      price: 790,
      image_url: '',
      is_available: true,
      is_featured: false,
      is_non_veg: true,
      display_order: items.length + 1,
    });
    setDishModalOpen(true);
  };

  const openEditDish = (dish: MenuItem) => {
    setEditingDish(dish);
    setDishForm({
      category_id: dish.category_id,
      name: dish.name,
      description: dish.description,
      price: dish.price,
      image_url: dish.image_url,
      is_available: dish.is_available,
      is_featured: dish.is_featured,
      is_non_veg: dish.is_non_veg,
      display_order: dish.display_order,
    });
    setDishModalOpen(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { image_url } = await api.uploadMenuImage(token, file);
      setDishForm((prev) => ({ ...prev, image_url }));
      onNotify('Dish image uploaded securely.');
    } catch (err) {
      handleApiError(err, 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingDish(true);
    try {
      if (editingDish) {
        await api.updateMenuItem(token, editingDish.id, dishForm);
        onNotify(`Updated "${dishForm.name}".`);
      } else {
        await api.createMenuItem(token, dishForm);
        onNotify(`Added "${dishForm.name}" to the menu.`);
      }
      setDishModalOpen(false);
      await onRefresh();
    } catch (err) {
      handleApiError(err, 'Unable to save dish.');
    } finally {
      setSavingDish(false);
    }
  };

  const handleQuickToggle = async (
    dish: MenuItem,
    field: 'is_available' | 'is_featured'
  ) => {
    try {
      await api.updateMenuItem(token, dish.id, {
        category_id: dish.category_id,
        name: dish.name,
        description: dish.description,
        price: dish.price,
        image_url: dish.image_url,
        is_available: field === 'is_available' ? !dish.is_available : dish.is_available,
        is_featured: field === 'is_featured' ? !dish.is_featured : dish.is_featured,
        is_non_veg: dish.is_non_veg,
        display_order: dish.display_order,
      });
      await onRefresh();
      onNotify(`Updated "${dish.name}".`);
    } catch (err) {
      handleApiError(err, 'Unable to update dish.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await api.createCategory(token, {
        name: catName.trim(),
        display_order: Number(catOrder),
        is_active: true,
      });
      setCatName('');
      setCatOrder(categories.length + 2);
      await onRefresh();
      onNotify('Menu category created.');
    } catch (err) {
      handleApiError(err, 'Unable to create category.');
    } finally {
      setSavingCat(false);
    }
  };

  const handleToggleCategory = async (cat: MenuCategory) => {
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

  const executeConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.kind === 'dish') {
        await api.deleteMenuItem(token, confirmDelete.id);
        onNotify(`Deleted "${confirmDelete.label}".`);
      } else {
        await api.deleteCategory(token, confirmDelete.id);
        onNotify(`Deleted category "${confirmDelete.label}".`);
      }
      setConfirmDelete(null);
      await onRefresh();
    } catch (err) {
      handleApiError(err, 'Delete operation failed.');
    }
  };

  return (
    <div className="space-y-8">
      {/* Category Management Bar */}
      <div className="bg-white border border-stone-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-stone-900">Menu Categories</h2>
            <p className="text-xs text-stone-500">
              Create categories or toggle their visibility on the public menu.
            </p>
          </div>
          <form onSubmit={handleCreateCategory} className="flex items-center gap-2">
            <input
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category name..."
              aria-label="New category name"
              className="px-3 py-1.5 border border-stone-300 text-xs w-44 focus:outline-none focus:border-[#641D26]"
            />
            <input
              type="number"
              value={catOrder}
              onChange={(e) => setCatOrder(Number(e.target.value))}
              min={0}
              aria-label="Category display order"
              className="px-2 py-1.5 border border-stone-300 text-xs w-16 tabular-nums focus:outline-none focus:border-[#641D26]"
            />
            <button
              type="submit"
              disabled={savingCat}
              className="px-3 py-1.5 bg-stone-900 text-white text-xs font-medium hover:bg-[#641D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Add Category
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="flex items-center gap-2 border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs"
            >
              <span className={cat.is_active ? 'font-medium text-stone-900' : 'text-stone-400 line-through'}>
                {cat.display_order}. {cat.name}
              </span>
              <button
                type="button"
                onClick={() => handleToggleCategory(cat)}
                className="text-stone-600 hover:text-[#641D26] underline cursor-pointer"
              >
                {cat.is_active ? 'Hide' : 'Show'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete({ kind: 'category', id: cat.id, label: cat.name })}
                aria-label={`Delete category ${cat.name}`}
                className="text-stone-400 hover:text-red-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Dishes Toolbar */}
      <div className="bg-white border border-stone-200 p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes..."
              aria-label="Search menu dishes"
              className="px-3 py-2 border border-stone-300 text-sm w-60 focus:outline-none focus:border-[#641D26]"
            />
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              aria-label="Filter dishes by category"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={openCreateDish}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Dish</span>
          </button>
        </div>

        {/* Dishes Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-stone-200 text-xs text-stone-500 uppercase tracking-wider">
                <th className="py-3 pr-4 font-semibold">Dish</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold text-right">Price</th>
                <th className="py-3 px-4 font-semibold">Availability</th>
                <th className="py-3 px-4 font-semibold">Signature</th>
                <th className="py-3 pl-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredItems.map((dish) => (
                <tr key={dish.id} className="hover:bg-stone-50">
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-14 h-11 shrink-0 overflow-hidden border border-stone-200">
                        <DishImage src={dish.image_url} alt={dish.name} aspectClass="w-full h-full" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-stone-900 truncate">{dish.name}</p>
                        <p className="text-xs text-stone-500 truncate max-w-xs">
                          {dish.is_non_veg ? 'Non-Veg' : 'Veg'} · Order #{dish.display_order}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-stone-600 whitespace-nowrap">
                    {dish.category_name}
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-medium text-stone-900 tabular-nums whitespace-nowrap">
                    ₹{dish.price.toFixed(0)}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(dish, 'is_available')}
                      className={`text-xs font-semibold underline cursor-pointer ${
                        dish.is_available ? 'text-emerald-700' : 'text-stone-400'
                      }`}
                    >
                      {dish.is_available ? 'Available' : 'Unavailable'}
                    </button>
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleQuickToggle(dish, 'is_featured')}
                      className={`text-xs font-semibold underline cursor-pointer ${
                        dish.is_featured ? 'text-[#641D26]' : 'text-stone-400'
                      }`}
                    >
                      {dish.is_featured ? 'Featured' : 'Standard'}
                    </button>
                  </td>
                  <td className="py-3 pl-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditDish(dish)}
                        aria-label={`Edit ${dish.name}`}
                        className="p-1.5 text-stone-600 hover:text-[#641D26] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDelete({ kind: 'dish', id: dish.id, label: dish.name })
                        }
                        aria-label={`Delete ${dish.name}`}
                        className="p-1.5 text-stone-500 hover:text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredItems.length === 0 && (
            <p className="py-10 text-center text-sm text-stone-500">
              No menu items match the current filter.
            </p>
          )}
        </div>
      </div>

      {/* Add / Edit Dish Modal */}
      {dishModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dish-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-stone-200 w-full max-w-xl p-6 space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 id="dish-modal-title" className="font-serif text-2xl font-semibold text-stone-900">
                {editingDish ? `Edit ${editingDish.name}` : 'Add New Menu Dish'}
              </h3>
              <button
                type="button"
                onClick={() => setDishModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dish-name" className="block text-xs font-semibold text-stone-700 mb-1">
                    Dish Name *
                  </label>
                  <input
                    id="dish-name"
                    type="text"
                    required
                    value={dishForm.name}
                    onChange={(e) => setDishForm((p) => ({ ...p, name: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
                  />
                </div>
                <div>
                  <label htmlFor="dish-category" className="block text-xs font-semibold text-stone-700 mb-1">
                    Category *
                  </label>
                  <select
                    id="dish-category"
                    value={dishForm.category_id}
                    onChange={(e) => setDishForm((p) => ({ ...p, category_id: e.target.value }))}
                    className="w-full px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="dish-desc" className="block text-xs font-semibold text-stone-700 mb-1">
                  Description *
                </label>
                <textarea
                  id="dish-desc"
                  required
                  rows={3}
                  value={dishForm.description}
                  onChange={(e) => setDishForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="dish-price" className="block text-xs font-semibold text-stone-700 mb-1">
                    Price (₹) *
                  </label>
                  <input
                    id="dish-price"
                    type="number"
                    min={1}
                    step="1"
                    required
                    value={dishForm.price}
                    onChange={(e) => setDishForm((p) => ({ ...p, price: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-[#641D26]"
                  />
                </div>
                <div>
                  <label htmlFor="dish-order" className="block text-xs font-semibold text-stone-700 mb-1">
                    Display Order
                  </label>
                  <input
                    id="dish-order"
                    type="number"
                    min={0}
                    value={dishForm.display_order}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, display_order: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 border border-stone-300 text-sm tabular-nums focus:outline-none focus:border-[#641D26]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dish-image-url" className="block text-xs font-semibold text-stone-700 mb-1">
                  Dish Image (Upload JPEG/PNG/WebP max 5 MB or enter URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="dish-image-url"
                    type="text"
                    value={dishForm.image_url}
                    onChange={(e) => setDishForm((p) => ({ ...p, image_url: e.target.value }))}
                    placeholder="/uploads/... or https://..."
                    className="flex-1 px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-300 bg-stone-50 text-xs font-medium text-stone-800 hover:bg-stone-100 cursor-pointer whitespace-nowrap shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium text-stone-800">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dishForm.is_available}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, is_available: e.target.checked }))
                    }
                  />
                  <span>Available for Guests</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dishForm.is_featured}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, is_featured: e.target.checked }))
                    }
                  />
                  <span>Feature on Home Showcase</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={dishForm.is_non_veg}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, is_non_veg: e.target.checked }))
                    }
                  />
                  <span>Non-Vegetarian Dish</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-stone-200">
                <button
                  type="button"
                  onClick={() => setDishModalOpen(false)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingDish}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {savingDish ? 'Saving...' : editingDish ? 'Save Changes' : 'Create Dish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Destructive Actions */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-stone-900">
              Confirm Deletion
            </h3>
            <p className="text-sm text-stone-600 leading-relaxed">
              Are you sure you want to permanently delete{' '}
              <span className="font-semibold text-stone-900">{confirmDelete.label}</span>?
              {confirmDelete.kind === 'category'
                ? ' Dishes belonging to this category will also be removed.'
                : ' This action cannot be undone.'}
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 border border-stone-300 text-xs font-medium text-stone-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeConfirmDelete}
                className="px-4 py-2 bg-red-700 text-white text-xs font-semibold uppercase tracking-wider hover:bg-red-800 cursor-pointer"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

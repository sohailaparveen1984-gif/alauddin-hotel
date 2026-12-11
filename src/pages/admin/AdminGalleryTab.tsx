import React, { useMemo, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { api } from '../../lib/api';
import { DishImage } from '../../components/DishImage';
import type { AdminGalleryItem, GalleryCategory } from './adminDeskStore';

interface AdminGalleryTabProps {
  token: string;
  items: AdminGalleryItem[];
  onSaveItem: (
    item: Omit<AdminGalleryItem, 'id' | 'addedAt'>,
    existingId?: string
  ) => Promise<void>;
  onToggleVisibility: (id: string) => Promise<void>;
  onDeleteItem: (id: string) => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

const CATEGORIES: GalleryCategory[] = ['Signature Dishes', 'Dining Room', 'Kitchen Craft'];

export const AdminGalleryTab: React.FC<AdminGalleryTabProps> = ({
  token,
  items,
  onSaveItem,
  onToggleVisibility,
  onDeleteItem,
  onNotify,
}) => {
  const [catFilter, setCatFilter] = useState<'all' | GalleryCategory>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminGalleryItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<AdminGalleryItem | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    title: '',
    caption: '',
    category: 'Signature Dishes' as GalleryCategory,
    imageUrl: '',
    isVisible: true,
    isFeatured: false,
  });

  const filtered = useMemo(
    () =>
      items.filter((it) => (catFilter === 'all' ? true : it.category === catFilter)),
    [items, catFilter]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      caption: '',
      category: 'Signature Dishes',
      imageUrl: '',
      isVisible: true,
      isFeatured: false,
    });
    setModalOpen(true);
  };

  const openEdit = (item: AdminGalleryItem) => {
    setEditing(item);
    setForm({
      title: item.title,
      caption: item.caption,
      category: item.category,
      imageUrl: item.imageUrl,
      isVisible: item.isVisible,
      isFeatured: item.isFeatured,
    });
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { image_url } = await api.uploadMenuImage(token, file);
      setForm((p) => ({ ...p, imageUrl: image_url }));
      onNotify('Gallery photograph uploaded securely.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveItem(
        {
          ...form,
          title: form.title.trim(),
          caption: form.caption.trim(),
          imageUrl: form.imageUrl.trim(),
        },
        editing?.id
      );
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-[#291B17] text-white border-[#291B17]'
                  : 'bg-white text-stone-700 border-stone-300'
              }`}
            >
              All ({items.length})
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                  catFilter === cat
                    ? 'bg-[#291B17] text-white border-[#291B17]'
                    : 'bg-white text-stone-700 border-stone-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add Photo</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filtered.map((item) => (
            <div
              key={item.id}
              className={`border border-stone-200 bg-white overflow-hidden flex flex-col justify-between ${
                item.isVisible ? '' : 'opacity-65'
              }`}
            >
              <div>
                <div className="relative h-44 bg-stone-100 overflow-hidden border-b border-stone-200">
                  <DishImage
                    src={item.imageUrl}
                    alt={item.title}
                    aspectClass="w-full h-full"
                  />
                  {item.isFeatured && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 bg-[#291B17]/90 text-[#FFF8E9] text-[10px] font-semibold uppercase tracking-wider">
                      Featured
                    </span>
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#B39455]">
                    {item.category}
                  </p>
                  <h3 className="font-semibold text-sm text-stone-900">{item.title}</h3>
                  <p className="text-xs text-stone-500 line-clamp-2">{item.caption}</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-stone-100 bg-[#F8F7F4] flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => onToggleVisibility(item.id)}
                  className="inline-flex items-center gap-1 text-stone-700 hover:text-[#641D26] cursor-pointer"
                >
                  {item.isVisible ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Visible</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-stone-400" />
                      <span>Hidden</span>
                    </>
                  )}
                </button>
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`Edit ${item.title}`}
                    className="p-1 text-stone-600 hover:text-[#641D26] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(item)}
                    aria-label={`Delete ${item.title}`}
                    className="p-1 text-stone-400 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="py-10 text-center text-sm text-stone-500">
            {items.length === 0
              ? 'No gallery photographs uploaded yet. Click "Add Photo" to publish kitchen or dining room photography.'
              : 'No gallery items match the selected category.'}
          </p>
        )}
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="bg-white border border-stone-200 max-w-lg w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                {editing ? 'Edit Gallery Item' : 'Add Gallery Photograph'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Title *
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
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as GalleryCategory }))
                    }
                    className="w-full px-3 py-2 border border-stone-300 bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Caption *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.caption}
                  onChange={(e) => setForm((p) => ({ ...p, caption: e.target.value }))}
                  className="w-full px-3 py-2 border border-stone-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Image URL or Upload *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    value={form.imageUrl}
                    onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="/uploads/... or https://..."
                    className="flex-1 px-3 py-2 border border-stone-300"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-stone-300 bg-stone-50 text-xs font-medium cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploading ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-xs font-medium">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isVisible}
                    onChange={(e) => setForm((p) => ({ ...p, isVisible: e.target.checked }))}
                  />
                  <span>Visible in Gallery</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isFeatured}
                    onChange={(e) => setForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  />
                  <span>Mark Featured</span>
                </label>
              </div>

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
                  {saving ? 'Saving...' : 'Save Photo'}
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
              Delete Photograph?
            </h3>
            <p className="text-sm text-stone-600">
              Remove <span className="font-semibold">{confirmDelete.title}</span> from the gallery?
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
                  void onDeleteItem(id);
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

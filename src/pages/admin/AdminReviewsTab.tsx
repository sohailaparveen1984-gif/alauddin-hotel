import React, { useMemo, useState } from 'react';
import { MessageSquareReply, Star, Trash2, X } from 'lucide-react';
import type { AdminReview, ReviewStatus } from './adminDeskStore';

interface AdminReviewsTabProps {
  reviews: AdminReview[];
  onUpdateStatus: (id: string, status: ReviewStatus) => Promise<void>;
  onReplyReview: (id: string, reply: string) => Promise<void>;
  onDeleteReview: (id: string) => Promise<void>;
}

export const AdminReviewsTab: React.FC<AdminReviewsTabProps> = ({
  reviews,
  onUpdateStatus,
  onReplyReview,
  onDeleteReview,
}) => {
  const [search, setSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [replyingTo, setReplyingTo] = useState<AdminReview | null>(null);
  const [replyText, setReplyText] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<AdminReview | null>(null);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((rev) => {
      if (statusFilter !== 'all' && rev.status !== statusFilter) return false;
      if (ratingFilter !== 'all' && rev.rating !== Number(ratingFilter)) return false;
      if (q) {
        return (
          rev.customerName.toLowerCase().includes(q) ||
          rev.comment.toLowerCase().includes(q) ||
          rev.dishOrVisit.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [reviews, search, ratingFilter, statusFilter]);

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return '0.0';
    return (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1);
  }, [reviews]);

  const openReply = (rev: AdminReview) => {
    setReplyingTo(rev);
    setReplyText(rev.adminReply);
  };

  const submitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyingTo) return;
    setSaving(true);
    try {
      await onReplyReview(replyingTo.id, replyText.trim());
      setReplyingTo(null);
    } catch {
      // surfaced via parent toast
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-stone-200 p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guest or review..."
              aria-label="Search reviews"
              className="px-3 py-2 border border-stone-300 text-sm w-60 focus:outline-none focus:border-[#641D26]"
            />
            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              aria-label="Filter by star rating"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className="px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
            >
              <option value="all">All Statuses</option>
              <option value="Published">Published</option>
              <option value="Pending">Pending Review</option>
              <option value="Hidden">Hidden</option>
            </select>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <span className="px-3 py-1.5 bg-[#F8F7F4] border border-stone-200 font-semibold text-stone-800">
              Avg Rating: {avgRating} / 5.0
            </span>
            <span className="font-mono text-stone-500 tabular-nums">
              {filtered.length} review{filtered.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        <div className="space-y-4">
          {filtered.map((rev) => (
            <div key={rev.id} className="border border-stone-200 p-5 bg-[#FBFBF9] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <p className="font-semibold text-stone-900">{rev.customerName}</p>
                    <div className="flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating ? 'fill-amber-400 text-amber-500' : 'text-stone-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {rev.dishOrVisit} · <span className="font-mono">{rev.createdAt}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={rev.status}
                    aria-label={`Moderation status for ${rev.customerName}`}
                    onChange={(e) => onUpdateStatus(rev.id, e.target.value as ReviewStatus)}
                    className={`px-2.5 py-1 text-xs font-semibold border cursor-pointer ${
                      rev.status === 'Published'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : rev.status === 'Pending'
                        ? 'bg-amber-50 text-amber-700 border-amber-200'
                        : 'bg-stone-100 text-stone-600 border-stone-200'
                    }`}
                  >
                    <option value="Published">Published</option>
                    <option value="Pending">Pending</option>
                    <option value="Hidden">Hidden</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => openReply(rev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 border border-stone-300 bg-white text-xs font-medium text-stone-700 hover:border-[#641D26] hover:text-[#641D26] cursor-pointer"
                  >
                    <MessageSquareReply className="w-3.5 h-3.5" />
                    <span>{rev.adminReply ? 'Edit Reply' : 'Reply'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(rev)}
                    aria-label={`Delete review by ${rev.customerName}`}
                    className="p-1.5 text-stone-400 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm text-stone-700 leading-relaxed">{rev.comment}</p>

              {rev.adminReply && (
                <div className="bg-white border-l-2 border-[#641D26] px-4 py-2.5 text-xs text-stone-700">
                  <span className="font-semibold text-[#641D26]">Alauddin Hotel Response: </span>
                  {rev.adminReply}
                </div>
              )}
            </div>
          ))}

          {filtered.length === 0 && (
            <p className="py-10 text-center text-sm text-stone-500">
              {reviews.length === 0
                ? 'No guest reviews submitted yet. Reviews submitted on the Contact page appear here for moderation.'
                : 'No reviews match the selected filters.'}
            </p>
          )}
        </div>
      </div>

      {replyingTo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-stone-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h3 className="font-serif text-2xl font-semibold text-stone-900">
                Reply to {replyingTo.customerName}
              </h3>
              <button
                type="button"
                onClick={() => setReplyingTo(null)}
                className="p-1 text-stone-400 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={submitReply} className="space-y-4 text-sm">
              <textarea
                rows={4}
                required
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Write a warm hospitality response..."
                className="w-full px-3 py-2 border border-stone-300"
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="px-4 py-2 border border-stone-300 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#641D26] text-white text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Response'}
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
            <h3 className="font-serif text-2xl font-semibold text-stone-900">Delete Review?</h3>
            <p className="text-sm text-stone-600">
              Permanently remove the review submitted by{' '}
              <span className="font-semibold">{confirmDelete.customerName}</span>?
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
                  void onDeleteReview(id);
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

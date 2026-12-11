import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, User, X } from 'lucide-react';
import { api } from '../lib/api';
import type { AdminSession } from '../types/restaurant';

interface AdminDeskLoginModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (session: AdminSession) => void;
}

export const AdminDeskLoginModal: React.FC<AdminDeskLoginModalProps> = ({
  open,
  onClose,
  onAuthenticated,
}) => {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setError(null);
      setPassword('');
      setShowPassword(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session = await api.deskLogin(name, password);
      setName('');
      setPassword('');
      onAuthenticated(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to verify Admin Desk credentials.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="desk-login-heading"
      className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-stone-200 shadow-2xl overflow-hidden">
        <div className="bg-[#0B0B0B] px-6 py-5 flex items-center justify-between border-b border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-neutral-900 border border-neutral-700 flex items-center justify-center">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
            </div>
            <div>
              <h2
                id="desk-login-heading"
                className="font-serif italic text-xl font-bold tracking-[0.06em] admin-live-gradient-text"
              >
                Admin Desk Sign In
              </h2>
              <p className="text-[11px] text-neutral-400 tracking-wide">
                Alauddin Hotel Management Console
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login modal"
            className="p-1.5 text-neutral-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="desk-login-name"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="desk-login-name"
                type="text"
                required
                autoFocus
                autoComplete="username"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter registered desk name"
                className="w-full pl-9 pr-3 py-2.5 border border-stone-300 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#641D26]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="desk-login-password"
              className="block text-xs font-semibold text-stone-700 mb-1.5"
            >
              Admin Desk Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="desk-login-password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter admin desk password"
                className="w-full pl-9 pr-10 py-2.5 border border-stone-300 text-sm text-stone-900 bg-white focus:outline-none focus:border-[#641D26]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-stone-300 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-[#090909] border border-neutral-800 text-xs font-bold tracking-[0.16em] uppercase hover:bg-neutral-900 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span className="admin-live-gradient-text">
                {loading ? 'Verifying...' : 'Enter Admin Desk'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

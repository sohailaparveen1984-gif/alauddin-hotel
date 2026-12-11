import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck, User } from 'lucide-react';
import { api, type AuthStatusResponse } from '../../lib/api';
import type { AdminSession } from '../../types/restaurant';

interface AdminAuthScreenProps {
  authStatus: AuthStatusResponse;
  onAuthenticated: (session: AdminSession) => void;
  onBackHome: () => void;
  expiredNotice?: string | null;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({
  authStatus,
  onAuthenticated,
  onBackHome,
  expiredNotice,
}) => {
  const needsInitialSetup = !authStatus.envConfigured && !authStatus.hasClaimedAdmin;

  const [mode, setMode] = useState<'desk' | 'email' | 'setup' | 'recover'>(
    needsInitialSetup ? 'setup' : 'desk'
  );
  const [deskName, setDeskName] = useState('');
  const [email, setEmail] = useState('admin@alauddinhotel.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryKey, setRecoveryKey] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(expiredNotice || null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (mode === 'setup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        const session = await api.setupAdmin(email, password);
        onAuthenticated(session);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to initialize admin account.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (mode === 'recover') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setLoading(true);
      try {
        const res = await api.recoverAdminPassword(recoveryKey, password);
        setNotice(res.message);
        setPassword('');
        setConfirmPassword('');
        setRecoveryKey('');
        setMode('desk');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to reset password.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const session =
        mode === 'desk'
          ? await api.deskLogin(deskName, password)
          : await api.loginAdmin(email, password);
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1917] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md bg-white border border-stone-200 shadow-sm overflow-hidden">
        <div className="bg-[#090909] px-7 py-5 flex items-center justify-between border-b border-neutral-800">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-300 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Restaurant</span>
          </button>
          <span className="font-serif italic text-sm font-bold tracking-[0.12em] uppercase admin-live-gradient-text">
            Admin Desk
          </span>
        </div>

        <div className="p-7">
          <div className="mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 bg-[#641D26] text-[#FFF8E9] mb-4">
              {mode === 'setup' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : mode === 'recover' ? (
                <KeyRound className="w-5 h-5" />
              ) : (
                <Lock className="w-5 h-5" />
              )}
            </div>
            <h1 className="font-serif text-3xl font-semibold text-[#291B17]">
              {mode === 'setup'
                ? 'Initialize Admin Account'
                : mode === 'recover'
                ? 'Administrator Recovery'
                : 'Admin Desk Sign In'}
            </h1>
            <p className="text-sm text-stone-600 mt-1.5 leading-relaxed">
              {mode === 'setup'
                ? 'First-run setup: claim the administrator console with your email and a strong password (minimum 10 characters).'
                : mode === 'recover'
                ? 'Reset the administrator password using the server-configured ADMIN_RECOVERY_KEY secret.'
                : mode === 'desk'
                ? 'Enter your Name and Admin Desk Password to access orders, menu, reservations, and analytics.'
                : 'Sign in with your administrator email address and password.'}
            </p>
          </div>

          {notice && (
            <div className="mb-4 border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'desk' && (
              <div>
                <label
                  htmlFor="auth-desk-name"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-desk-name"
                    type="text"
                    required
                    value={deskName}
                    onChange={(e) => setDeskName(e.target.value)}
                    placeholder="Enter hotel / desk name"
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
                  />
                </div>
              </div>
            )}

            {(mode === 'email' || mode === 'setup') && (
              <div>
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Administrator Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
                />
              </div>
            )}

            {mode === 'recover' && (
              <div>
                <label
                  htmlFor="admin-recovery-key"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Server Recovery Key
                </label>
                <input
                  id="admin-recovery-key"
                  type="password"
                  required
                  value={recoveryKey}
                  onChange={(e) => setRecoveryKey(e.target.value)}
                  placeholder="Enter ADMIN_RECOVERY_KEY"
                  className="w-full px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-stone-700 mb-1"
              >
                {mode === 'desk'
                  ? 'Admin Desk Password'
                  : mode === 'email'
                  ? 'Password'
                  : 'New Password (min 10 chars)'}
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'desk' || mode === 'email' ? 1 : 10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    mode === 'desk'
                      ? 'Enter admin desk password'
                      : mode === 'email'
                      ? 'Enter password'
                      : 'Choose a strong password'
                  }
                  className="w-full pl-3 pr-10 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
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

            {(mode === 'setup' || mode === 'recover') && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-semibold text-stone-700 mb-1"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-300 text-sm bg-white focus:outline-none focus:border-[#641D26]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#090909] border border-neutral-800 text-xs font-bold tracking-[0.16em] uppercase hover:bg-neutral-900 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span className="admin-live-gradient-text">
                {loading
                  ? 'Verifying...'
                  : mode === 'setup'
                  ? 'Claim & Enter Dashboard'
                  : mode === 'recover'
                  ? 'Reset Password'
                  : 'Enter Admin Desk'}
              </span>
            </button>
          </form>

          {!needsInitialSetup && (
            <div className="mt-5 pt-4 border-t border-stone-200 flex items-center justify-between text-xs">
              {mode === 'desk' ? (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('email');
                  }}
                  className="text-stone-600 hover:text-[#641D26] underline cursor-pointer"
                >
                  Sign in with Email
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('desk');
                  }}
                  className="text-stone-600 hover:text-[#641D26] underline cursor-pointer"
                >
                  Sign in with Desk Name
                </button>
              )}

              {mode !== 'recover' && (
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setMode('recover');
                  }}
                  className="text-stone-500 hover:text-[#641D26] underline cursor-pointer"
                >
                  Recovery key
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { AdminActivityLog, RestaurantSettings } from '../../types/restaurant';
import type { AdminDeskPreferences } from './adminDeskStore';

interface AdminSettingsTabProps {
  token: string;
  adminEmail: string;
  settings: RestaurantSettings;
  preferences: AdminDeskPreferences;
  activityLogs: AdminActivityLog[];
  onSavePreferences: (next: AdminDeskPreferences) => Promise<void>;
  onGoToWebsiteContent: () => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onAuthExpired: () => void;
}

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  token,
  adminEmail,
  settings,
  preferences,
  activityLogs,
  onSavePreferences,
  onGoToWebsiteContent,
  onNotify,
  onAuthExpired,
}) => {
  const [prefForm, setPrefForm] = useState<AdminDeskPreferences>(preferences);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    setPrefForm(preferences);
  }, [preferences]);

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      await onSavePreferences(prefForm);
    } catch {
      // error surfaced via parent toast
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPw(true);
    try {
      await api.changeAdminPassword(token, currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      onNotify('Administrator password updated successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to update password.';
      if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
        onAuthExpired();
      } else {
        onNotify(msg, 'error');
      }
    } finally {
      setChangingPw(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Restaurant Profile Summary Card */}
      <div className="bg-white border border-stone-200 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            Restaurant Profile
          </p>
          <h2 className="font-serif text-2xl font-semibold text-stone-900 mt-0.5">
            {settings.restaurant_name}
          </h2>
          <p className="text-xs text-stone-600 mt-1">{settings.address}</p>
          <p className="text-xs font-mono text-stone-500 mt-0.5">
            {settings.phone} · {settings.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToWebsiteContent}
          className="px-4 py-2 border border-stone-300 text-xs font-semibold text-stone-800 hover:border-[#641D26] hover:text-[#641D26] transition-colors cursor-pointer self-start sm:self-center"
        >
          Edit Public Profile &amp; Copy
        </button>
      </div>

      {/* Admin Profile, Notifications & Website Toggles */}
      <form
        onSubmit={handleSavePreferences}
        className="grid grid-cols-1 lg:grid-cols-2 gap-6"
      >
        <div className="bg-white border border-stone-200 p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="text-base font-semibold text-stone-900">Admin Profile</h2>
          <div>
            <label htmlFor="pref-name" className="block text-xs font-semibold text-stone-700 mb-1">
              Display Name
            </label>
            <input
              id="pref-name"
              type="text"
              required
              value={prefForm.adminDisplayName}
              onChange={(e) =>
                setPrefForm((p) => ({ ...p, adminDisplayName: e.target.value }))
              }
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="pref-role" className="block text-xs font-semibold text-stone-700 mb-1">
              Role Title
            </label>
            <input
              id="pref-role"
              type="text"
              required
              value={prefForm.adminRoleTitle}
              onChange={(e) =>
                setPrefForm((p) => ({ ...p, adminRoleTitle: e.target.value }))
              }
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Account Email
            </label>
            <input
              type="email"
              disabled
              value={adminEmail}
              className="w-full px-3 py-2 border border-stone-200 bg-stone-50 text-sm text-stone-500"
            />
          </div>

          <div className="pt-2 border-t border-stone-100 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pref-tax" className="block text-xs font-semibold text-stone-700 mb-1">
                Default GST / Tax (%)
              </label>
              <input
                id="pref-tax"
                type="number"
                min={0}
                max={28}
                step="0.5"
                value={prefForm.taxPercent}
                onChange={(e) =>
                  setPrefForm((p) => ({ ...p, taxPercent: Number(e.target.value) }))
                }
                className="w-full px-3 py-2 border border-stone-300 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="pref-currency" className="block text-xs font-semibold text-stone-700 mb-1">
                Currency Symbol
              </label>
              <input
                id="pref-currency"
                type="text"
                maxLength={4}
                value={prefForm.currencySymbol}
                onChange={(e) =>
                  setPrefForm((p) => ({ ...p, currencySymbol: e.target.value }))
                }
                className="w-full px-3 py-2 border border-stone-300 text-sm"
              />
            </div>
          </div>
        </div>

        <div className="bg-white border border-stone-200 p-6 space-y-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] flex flex-col justify-between">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-stone-900">
              Notification &amp; Website Preferences
            </h2>
            <div className="space-y-3 text-sm text-stone-700">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Instant sound &amp; desk alert for new orders</span>
                <input
                  type="checkbox"
                  checked={prefForm.notifyNewOrders}
                  onChange={(e) =>
                    setPrefForm((p) => ({ ...p, notifyNewOrders: e.target.checked }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Notify on new table reservations</span>
                <input
                  type="checkbox"
                  checked={prefForm.notifyNewReservations}
                  onChange={(e) =>
                    setPrefForm((p) => ({ ...p, notifyNewReservations: e.target.checked }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Daily end-of-service revenue digest</span>
                <input
                  type="checkbox"
                  checked={prefForm.notifyDailyDigest}
                  onChange={(e) =>
                    setPrefForm((p) => ({ ...p, notifyDailyDigest: e.target.checked }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Alert when guest reviews are submitted</span>
                <input
                  type="checkbox"
                  checked={prefForm.notifyReviews}
                  onChange={(e) =>
                    setPrefForm((p) => ({ ...p, notifyReviews: e.target.checked }))
                  }
                />
              </label>
            </div>

            <div className="pt-3 border-t border-stone-100 space-y-3 text-sm text-stone-700">
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Accept online table reservations</span>
                <input
                  type="checkbox"
                  checked={prefForm.onlineReservationsEnabled}
                  onChange={(e) =>
                    setPrefForm((p) => ({
                      ...p,
                      onlineReservationsEnabled: e.target.checked,
                    }))
                  }
                />
              </label>
              <label className="flex items-center justify-between gap-3 cursor-pointer">
                <span>Auto-rotate conveyor belt dishes on menu</span>
                <input
                  type="checkbox"
                  checked={prefForm.conveyorAutoPlay}
                  onChange={(e) =>
                    setPrefForm((p) => ({ ...p, conveyorAutoPlay: e.target.checked }))
                  }
                />
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-200 flex justify-end">
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-5 py-2.5 bg-[#641D26] text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#291B17] transition-colors cursor-pointer disabled:opacity-50"
            >
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </form>

      {/* Password & Security Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleChangePassword}
          className="bg-white border border-stone-200 p-6 space-y-4 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
        >
          <h2 className="text-base font-semibold text-stone-900">
            Change Admin Desk Password
          </h2>
          <div>
            <label htmlFor="pw-current" className="block text-xs font-semibold text-stone-700 mb-1">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              required
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="block text-xs font-semibold text-stone-700 mb-1">
              New Password (min 10 characters)
            </label>
            <input
              id="pw-new"
              type="password"
              required
              minLength={10}
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <button
            type="submit"
            disabled={changingPw}
            className="px-5 py-2 bg-stone-900 text-white text-xs font-semibold tracking-[0.12em] uppercase hover:bg-[#641D26] transition-colors cursor-pointer"
          >
            {changingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>

        <div className="bg-white border border-stone-200 p-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <h2 className="text-base font-semibold text-stone-900 mb-3">
            Security &amp; Audit Log
          </h2>
          <div className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
            {activityLogs.length === 0 ? (
              <p className="text-xs text-stone-400 py-6 text-center">
                No recent security events recorded.
              </p>
            ) : (
              activityLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-stone-800">{log.action}</p>
                    <p className="text-stone-500">
                      {log.target_type} · {log.details || log.target_id}
                    </p>
                  </div>
                  <span className="font-mono text-stone-400 tabular-nums shrink-0">
                    {log.created_at.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

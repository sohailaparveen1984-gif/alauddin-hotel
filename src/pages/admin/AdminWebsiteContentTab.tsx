import React, { useState } from 'react';
import { api } from '../../lib/api';
import type { RestaurantSettings } from '../../types/restaurant';

interface AdminWebsiteContentTabProps {
  token: string;
  settings: RestaurantSettings;
  onSettingsUpdated: (updated: RestaurantSettings) => void;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
  onAuthExpired: () => void;
}

export const AdminWebsiteContentTab: React.FC<AdminWebsiteContentTabProps> = ({
  token,
  settings,
  onSettingsUpdated,
  onNotify,
  onAuthExpired,
}) => {
  const [form, setForm] = useState({
    restaurant_name: settings.restaurant_name,
    logo_url: settings.logo_url,
    address: settings.address,
    phone: settings.phone,
    whatsapp_number: settings.whatsapp_number,
    email: settings.email,
    opening_hours: settings.opening_hours,
    hero_heading: settings.hero_heading,
    hero_description: settings.hero_description,
    about_story: settings.about_story,
    social_links: { ...settings.social_links },
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings(token, form);
      onSettingsUpdated(updated);
      onNotify('Public website content updated successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save website content.';
      if (msg.toLowerCase().includes('session') || msg.toLowerCase().includes('authentication')) {
        onAuthExpired();
      } else {
        onNotify(msg, 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="bg-white border border-stone-200 p-6 space-y-6 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div>
        <h2 className="text-base font-semibold text-stone-900">
          Public Website Content &amp; Contact Details
        </h2>
        <p className="text-xs text-stone-500 mt-0.5">
          Update hero headings, story copy, Hathras address, opening hours, and social links displayed on the live website.
        </p>
      </div>

      {/* Hero & Brand Copy */}
      <div className="space-y-4 pt-2 border-t border-stone-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Homepage &amp; Story Copy
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="wc-name" className="block text-xs font-semibold text-stone-700 mb-1">
              Brand / Restaurant Name *
            </label>
            <input
              id="wc-name"
              type="text"
              required
              value={form.restaurant_name}
              onChange={(e) => setForm((p) => ({ ...p, restaurant_name: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-hero-head" className="block text-xs font-semibold text-stone-700 mb-1">
              Hero Heading *
            </label>
            <input
              id="wc-hero-head"
              type="text"
              required
              value={form.hero_heading}
              onChange={(e) => setForm((p) => ({ ...p, hero_heading: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="wc-hero-desc" className="block text-xs font-semibold text-stone-700 mb-1">
            Homepage Description *
          </label>
          <textarea
            id="wc-hero-desc"
            rows={2}
            required
            value={form.hero_description}
            onChange={(e) => setForm((p) => ({ ...p, hero_description: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
          />
        </div>

        <div>
          <label htmlFor="wc-about" className="block text-xs font-semibold text-stone-700 mb-1">
            About Us Heritage Story *
          </label>
          <textarea
            id="wc-about"
            rows={4}
            required
            value={form.about_story}
            onChange={(e) => setForm((p) => ({ ...p, about_story: e.target.value }))}
            className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
          />
        </div>
      </div>

      {/* Contact & Opening Hours */}
      <div className="space-y-4 pt-2 border-t border-stone-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Location, Hours &amp; Contact
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="wc-phone" className="block text-xs font-semibold text-stone-700 mb-1">
              Phone Number *
            </label>
            <input
              id="wc-phone"
              type="text"
              required
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-wa" className="block text-xs font-semibold text-stone-700 mb-1">
              WhatsApp Number *
            </label>
            <input
              id="wc-wa"
              type="text"
              required
              value={form.whatsapp_number}
              onChange={(e) => setForm((p) => ({ ...p, whatsapp_number: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-email" className="block text-xs font-semibold text-stone-700 mb-1">
              Concierge Email *
            </label>
            <input
              id="wc-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="wc-address" className="block text-xs font-semibold text-stone-700 mb-1">
              Restaurant Address *
            </label>
            <input
              id="wc-address"
              type="text"
              required
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-hours" className="block text-xs font-semibold text-stone-700 mb-1">
              Opening Hours *
            </label>
            <input
              id="wc-hours"
              type="text"
              required
              value={form.opening_hours}
              onChange={(e) => setForm((p) => ({ ...p, opening_hours: e.target.value }))}
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
        </div>
      </div>

      {/* Social Media Links */}
      <div className="space-y-4 pt-2 border-t border-stone-100">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
          Social Media Links
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label htmlFor="wc-ig" className="block text-xs font-semibold text-stone-700 mb-1">
              Instagram URL
            </label>
            <input
              id="wc-ig"
              type="url"
              value={form.social_links.instagram}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  social_links: { ...p.social_links, instagram: e.target.value },
                }))
              }
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-fb" className="block text-xs font-semibold text-stone-700 mb-1">
              Facebook URL
            </label>
            <input
              id="wc-fb"
              type="url"
              value={form.social_links.facebook}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  social_links: { ...p.social_links, facebook: e.target.value },
                }))
              }
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
          <div>
            <label htmlFor="wc-walink" className="block text-xs font-semibold text-stone-700 mb-1">
              WhatsApp URL
            </label>
            <input
              id="wc-walink"
              type="url"
              value={form.social_links.whatsapp}
              onChange={(e) =>
                setForm((p) => ({
                  ...p,
                  social_links: { ...p.social_links, whatsapp: e.target.value },
                }))
              }
              className="w-full px-3 py-2 border border-stone-300 text-sm focus:outline-none focus:border-[#641D26]"
            />
          </div>
        </div>
      </div>

      <div className="pt-3 border-t border-stone-200 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#641D26] text-white text-xs font-semibold tracking-[0.14em] uppercase hover:bg-[#291B17] transition-colors disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Publishing...' : 'Publish Website Content'}
        </button>
      </div>
    </form>
  );
};

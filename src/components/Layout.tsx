import React, { useState } from 'react';
import { Menu, Sparkles, X } from 'lucide-react';
import TechCursor from './ui/tech-curosr';
import { AdminDeskLoginModal } from './AdminDeskLoginModal';
import type { AdminSession, RestaurantSettings } from '../types/restaurant';

export type PublicRoute = '/' | '/menu' | '/about' | '/contact' | '/admin';

interface PublicLayoutProps {
  currentPath: PublicRoute;
  onNavigate: (path: PublicRoute) => void;
  onReplayIntro?: () => void;
  settings: RestaurantSettings | null;
  adminSession: AdminSession | null;
  onAdminAuthenticated: (session: AdminSession) => void;
  children: React.ReactNode;
}

const NAV_LINKS: { label: string; path: PublicRoute }[] = [
  { label: 'Home', path: '/' },
  { label: 'Menu', path: '/menu' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export const PublicLayout: React.FC<PublicLayoutProps> = ({
  currentPath,
  onNavigate,
  onReplayIntro,
  settings,
  adminSession,
  onAdminAuthenticated,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loginModalOpen, setLoginModalOpen] = useState(false);
  const brandName = settings?.restaurant_name || 'Alauddin Hotel';

  const go = (path: PublicRoute) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  const handleOpenAdminLogin = () => {
    setMobileOpen(false);
    if (adminSession) {
      go('/admin');
      return;
    }
    setLoginModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF8E9] text-[#291B17]">
      <TechCursor />
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-[#FFF8E9]/95 backdrop-blur-sm border-b border-[#291B17]/10">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 min-h-16 md:min-h-20 py-2 flex items-center justify-between gap-6">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              go('/');
            }}
            className="font-serif text-xl sm:text-2xl md:text-[26px] font-semibold tracking-[0.06em] uppercase text-[#291B17] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#641D26]"
          >
            {brandName}
          </a>

          {/* Zone 2: 4 Clean Single-Line Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-8 text-[13px] tracking-[0.14em] uppercase font-medium"
          >
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(link.path);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors focus-visible:outline-2 focus-visible:outline-[#641D26] ${
                    active
                      ? 'border-[#641D26] text-[#641D26]'
                      : 'border-transparent text-[#291B17]/75 hover:text-[#291B17] hover:border-[#B39455]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Reserve Table + Admin Desk Login Stacked Directly Below + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex flex-col items-stretch gap-1 shrink-0">
              <button
                type="button"
                onClick={() => go('/contact')}
                className="inline-flex items-center justify-center px-5 py-1.5 border border-[#291B17] text-[11px] font-semibold tracking-[0.18em] uppercase text-[#291B17] hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reserve a Table
              </button>
              <button
                type="button"
                onClick={handleOpenAdminLogin}
                data-testid="header-admin-login-btn"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-1 bg-[#050505] border border-neutral-800 hover:border-amber-400/70 shadow-sm transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sparkles className="w-3 h-3 text-amber-300 shrink-0" />
                <span className="font-serif italic font-bold text-[12px] tracking-[0.14em] uppercase admin-live-gradient-text">
                  {adminSession ? 'Open Admin Desk' : 'Admin Login'}
                </span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#291B17] hover:text-[#641D26] cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#291B17]/10 bg-[#FFF8E9] px-5 py-5 space-y-2.5">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(link.path);
                  }}
                  className={`block py-2 text-sm tracking-[0.15em] uppercase font-medium ${
                    active ? 'text-[#641D26]' : 'text-[#291B17]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <button
              type="button"
              onClick={() => go('/contact')}
              className="w-full mt-2 px-5 py-3 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase cursor-pointer"
            >
              Reserve a Table
            </button>
            <button
              type="button"
              onClick={handleOpenAdminLogin}
              data-testid="mobile-admin-login-btn"
              className="w-full px-5 py-2.5 bg-[#050505] border border-neutral-800 inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-serif italic font-bold text-sm tracking-[0.14em] uppercase admin-live-gradient-text">
                {adminSession ? 'Open Admin Desk' : 'Admin Login'}
              </span>
            </button>
          </div>
        )}
      </header>

      <AdminDeskLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onAuthenticated={(session) => {
          setLoginModalOpen(false);
          onAdminAuthenticated(session);
        }}
      />

      <main className="flex-1">{children}</main>

      {/* Luxury Quiet Editorial Footer */}
      <footer className="bg-[#291B17] text-[#F6EEDC] border-t border-[#B39455]/25">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-4">
            <p className="font-serif text-3xl tracking-[0.06em] uppercase text-[#FFF8E9]">
              {brandName}
            </p>
            <p className="text-sm leading-relaxed text-[#F6EEDC]/75 max-w-sm">
              {settings?.hero_description ||
                'Royal Mughlai fine dining dedicated to slow-cooked dum biryani, hand-pounded spices, and unhurried hospitality.'}
            </p>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs tracking-[0.18em] uppercase text-[#B39455] font-semibold">
              Explore
            </h3>
            <ul className="space-y-2 text-sm text-[#F6EEDC]/80">
              {NAV_LINKS.map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={(e) => {
                      e.preventDefault();
                      go(link.path);
                    }}
                    className="hover:text-[#FFF8E9] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    go('/admin');
                  }}
                  className="hover:text-[#FFF8E9] transition-colors text-[#B39455]"
                >
                  Staff &amp; Admin Portal
                </a>
              </li>
              {onReplayIntro && (
                <li>
                  <button
                    type="button"
                    onClick={onReplayIntro}
                    className="hover:text-[#FFF8E9] transition-colors text-[#F6EEDC]/70 cursor-pointer text-left"
                  >
                    Replay Opening Intro
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs tracking-[0.18em] uppercase text-[#B39455] font-semibold">
              Visit &amp; Reservations
            </h3>
            <p className="text-sm text-[#F6EEDC]/80 leading-relaxed">
              {settings?.address || 'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh'}
            </p>
            <p className="text-sm text-[#F6EEDC]/80">
              {settings?.opening_hours || 'Tue – Sun · 12:30 PM – 3:30 PM & 6:30 PM – 11:30 PM'}
            </p>
            <p className="text-sm text-[#FFF8E9] font-medium">
              {settings?.phone || '+91 11 4892 7100'}
            </p>
          </div>
        </div>

        <div className="border-t border-[#F6EEDC]/10">
          <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#F6EEDC]/60">
            <span>
              © {new Date().getFullYear()} {brandName}. All rights reserved.
            </span>
            <div className="flex items-center gap-5">
              {settings?.social_links?.instagram && (
                <a
                  href={settings.social_links.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FFF8E9] transition-colors"
                >
                  Instagram
                </a>
              )}
              {settings?.social_links?.facebook && (
                <a
                  href={settings.social_links.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FFF8E9] transition-colors"
                >
                  Facebook
                </a>
              )}
              {settings?.social_links?.whatsapp && (
                <a
                  href={settings.social_links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-[#FFF8E9] transition-colors"
                >
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

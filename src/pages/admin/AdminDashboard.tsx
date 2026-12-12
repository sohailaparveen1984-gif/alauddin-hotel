import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  ExternalLink,
  FolderKanban,
  Globe,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareQuote,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShoppingBag,
  Tag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api, type AuthStatusResponse } from '../../lib/api';
import { useReservationRealtime } from '../../hooks/useReservationRealtime';
import type {
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminOverviewStats,
  AdminReview,
  AdminSession,
  CustomerTier,
  DiningMode,
  MenuCategory,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  RestaurantSettings,
  ReviewStatus,
} from '../../types/restaurant';
import { AdminAuthScreen } from './AdminAuthScreen';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminMenuTab } from './AdminMenuTab';
import { AdminCategoriesTab } from './AdminCategoriesTab';
import { AdminCustomersTab } from './AdminCustomersTab';
import { AdminReservationsTab } from './AdminReservationsTab';
import { AdminOffersTab } from './AdminOffersTab';
import { AdminWebsiteContentTab } from './AdminWebsiteContentTab';
import { AdminGalleryTab } from './AdminGalleryTab';
import { AdminReviewsTab } from './AdminReviewsTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import {
  clearLegacyAdminDeskCache,
  computeDashboardMetrics,
  DEFAULT_ADMIN_PREFERENCES,
} from './adminDeskStore';

interface AdminDashboardProps {
  session: AdminSession | null;
  onSessionChange: (next: AdminSession | null) => void;
  settings: RestaurantSettings | null;
  onSettingsUpdated: (updated: RestaurantSettings) => void;
  onBackToSite: () => void;
}

export type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'menu'
  | 'categories'
  | 'customers'
  | 'reservations'
  | 'offers'
  | 'content'
  | 'gallery'
  | 'reviews'
  | 'reports'
  | 'settings';

function isAuthError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return msg.includes('session') || msg.includes('authentication') || msg.includes('401');
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  session,
  onSessionChange,
  settings,
  onSettingsUpdated,
  onBackToSite,
}) => {
  const [authStatus, setAuthStatus] = useState<AuthStatusResponse | null>(null);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [offers, setOffers] = useState<AdminOffer[]>([]);
  const [gallery, setGallery] = useState<AdminGalleryItem[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [preferences, setPreferences] = useState<AdminDeskPreferences>(DEFAULT_ADMIN_PREFERENCES);
  const [loadingData, setLoadingData] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    clearLegacyAdminDeskCache();
  }, []);

  const notify = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const handleAuthExpired = useCallback(() => {
    onSessionChange(null);
    setExpiredNotice('Your administrator session expired. Please sign in again.');
  }, [onSessionChange]);

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (isAuthError(err)) {
        handleAuthExpired();
        return;
      }
      notify(err instanceof Error ? err.message : fallback, 'error');
    },
    [handleAuthExpired, notify]
  );

  useEffect(() => {
    api
      .getAuthStatus()
      .then(setAuthStatus)
      .catch(() => {
        setAuthStatus({ envConfigured: false, hasClaimedAdmin: true, hasRecoveryKey: false });
      });
  }, [session]);

  useEffect(() => {
    if (!session) return;
    const msRemaining = session.expiresAt - Date.now();
    if (msRemaining <= 0) {
      handleAuthExpired();
      return;
    }
    const timer = setTimeout(() => {
      handleAuthExpired();
    }, msRemaining);
    return () => clearTimeout(timer);
  }, [session, handleAuthExpired]);

  const loadDashboardData = useCallback(async () => {
    if (!session) return;
    setLoadingData(true);
    try {
      const [
        ov,
        cats,
        items,
        ordersData,
        customersData,
        offersData,
        galleryData,
        reviewsData,
        prefsData,
      ] = await Promise.all([
        api.getAdminOverview(session.token),
        api.getAdminCategories(session.token),
        api.getAdminMenu(session.token),
        api.getAdminOrders(session.token),
        api.getAdminCustomers(session.token),
        api.getAdminOffers(session.token),
        api.getAdminGallery(session.token),
        api.getAdminReviews(session.token),
        api.getAdminPreferences(session.token),
      ]);
      setOverview(ov);
      setCategories(cats);
      setMenuItems(items);
      setOrders(ordersData);
      setCustomers(customersData);
      setOffers(offersData);
      setGallery(galleryData);
      setReviews(reviewsData);
      setPreferences(prefsData);
    } catch (err) {
      handleApiError(err, 'Unable to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, [session, handleApiError]);

  useEffect(() => {
    if (session) {
      void loadDashboardData();
    }
  }, [session, loadDashboardData]);

  const handleLogout = useCallback(() => {
    if (session?.token) {
      void api.logoutAdmin(session.token).catch(() => {});
    }
    onSessionChange(null);
  }, [session?.token, onSessionChange]);

  useReservationRealtime({
    adminToken: session?.token || null,
    onReservationCreated: useCallback(
      (created) => {
        if (activeTab !== 'reservations') {
          notify(`New table request ${created.confirmation_code} (${created.customer_name}).`);
          void loadDashboardData();
        }
      },
      [activeTab, loadDashboardData, notify]
    ),
  });

  const metrics = useMemo(
    () =>
      computeDashboardMetrics(
        orders,
        customers,
        menuItems.length || overview?.totalMenuItems || 0
      ),
    [orders, customers, menuItems.length, overview?.totalMenuItems]
  );

  if (!session) {
    if (!authStatus) {
      return (
        <div className="min-h-screen bg-[#F8F7F4] flex items-center justify-center text-sm text-stone-500">
          Verifying administrator access...
        </div>
      );
    }
    return (
      <AdminAuthScreen
        authStatus={authStatus}
        onAuthenticated={(s) => {
          setExpiredNotice(null);
          onSessionChange(s);
        }}
        onBackHome={onBackToSite}
        expiredNotice={expiredNotice}
      />
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'orders', label: 'Orders Management', icon: <ShoppingBag className="w-4 h-4 shrink-0" /> },
    { id: 'menu', label: 'Menu Management', icon: <UtensilsCrossed className="w-4 h-4 shrink-0" /> },
    { id: 'categories', label: 'Categories', icon: <FolderKanban className="w-4 h-4 shrink-0" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'reservations', label: 'Reservations', icon: <CalendarCheck className="w-4 h-4 shrink-0" /> },
    { id: 'offers', label: 'Offers & Discounts', icon: <Tag className="w-4 h-4 shrink-0" /> },
    { id: 'content', label: 'Website Content', icon: <Globe className="w-4 h-4 shrink-0" /> },
    { id: 'gallery', label: 'Gallery Management', icon: <Images className="w-4 h-4 shrink-0" /> },
    { id: 'reviews', label: 'Reviews & Feedback', icon: <MessageSquareQuote className="w-4 h-4 shrink-0" /> },
    { id: 'reports', label: 'Reports & Analytics', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4 shrink-0" /> },
  ];

  const tabTitle = navItems.find((n) => n.id === activeTab)?.label || 'Dashboard';

  // ---- Real API Mutation Handlers ----
  const handleCreateOrder = async (payload: {
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    diningMode: DiningMode;
    tableOrAddress: string;
    paymentMethod: PaymentMethod;
    couponCode?: string;
    items: Array<{ menuItemId: string; quantity: number }>;
  }) => {
    try {
      const created = await api.createAdminOrder(session.token, payload);
      setOrders((prev) => [created, ...prev]);
      const [custs, offs, ov] = await Promise.all([
        api.getAdminCustomers(session.token),
        api.getAdminOffers(session.token),
        api.getAdminOverview(session.token),
      ]);
      setCustomers(custs);
      setOffers(offs);
      setOverview(ov);
      notify(`Order #${created.orderCode} created.`);
    } catch (err) {
      handleApiError(err, 'Unable to create order.');
      throw err;
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
  ) => {
    try {
      const updated = await api.updateAdminOrder(session.token, orderId, patch);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      notify('Order updated.');
    } catch (err) {
      handleApiError(err, 'Unable to update order.');
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await api.deleteAdminOrder(session.token, orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      notify('Order deleted.');
    } catch (err) {
      handleApiError(err, 'Unable to delete order.');
    }
  };

  const handleAddCustomer = async (payload: {
    name: string;
    phone: string;
    email: string;
    tier: CustomerTier;
    notes: string;
  }) => {
    try {
      const created = await api.createAdminCustomer(session.token, payload);
      setCustomers((prev) => [created, ...prev]);
      notify(`Customer "${created.name}" added.`);
    } catch (err) {
      handleApiError(err, 'Unable to add customer.');
      throw err;
    }
  };

  const handleUpdateCustomer = async (
    id: string,
    payload: {
      name: string;
      phone: string;
      email: string;
      tier: CustomerTier;
      notes: string;
    }
  ) => {
    try {
      const updated = await api.updateAdminCustomer(session.token, id, payload);
      setCustomers((prev) => prev.map((c) => (c.id === id ? updated : c)));
      notify(`Customer "${updated.name}" updated.`);
    } catch (err) {
      handleApiError(err, 'Unable to update customer.');
      throw err;
    }
  };

  const handleDeleteCustomer = async (id: string) => {
    try {
      await api.deleteAdminCustomer(session.token, id);
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      notify('Customer removed.');
    } catch (err) {
      handleApiError(err, 'Unable to delete customer.');
    }
  };

  const handleSaveOffer = async (
    payload: Omit<AdminOffer, 'id' | 'usageCount'>,
    existingId?: string
  ) => {
    try {
      if (existingId) {
        const updated = await api.updateAdminOffer(session.token, existingId, payload);
        setOffers((prev) => prev.map((o) => (o.id === existingId ? updated : o)));
        notify(`Offer ${updated.code} updated.`);
      } else {
        const created = await api.createAdminOffer(session.token, payload);
        setOffers((prev) => [created, ...prev]);
        notify(`Offer ${created.code} created.`);
      }
    } catch (err) {
      handleApiError(err, 'Unable to save promotional offer.');
      throw err;
    }
  };

  const handleToggleOffer = async (id: string) => {
    const existing = offers.find((o) => o.id === id);
    if (!existing) return;
    try {
      const updated = await api.updateAdminOffer(session.token, id, {
        isActive: !existing.isActive,
      });
      setOffers((prev) => prev.map((o) => (o.id === id ? updated : o)));
      notify('Offer status updated.');
    } catch (err) {
      handleApiError(err, 'Unable to update offer.');
    }
  };

  const handleDeleteOffer = async (id: string) => {
    try {
      await api.deleteAdminOffer(session.token, id);
      setOffers((prev) => prev.filter((o) => o.id !== id));
      notify('Promotional offer removed.');
    } catch (err) {
      handleApiError(err, 'Unable to delete offer.');
    }
  };

  const handleSaveGalleryItem = async (
    payload: Omit<AdminGalleryItem, 'id' | 'addedAt'>,
    existingId?: string
  ) => {
    try {
      if (existingId) {
        const updated = await api.updateAdminGalleryItem(session.token, existingId, payload);
        setGallery((prev) => prev.map((g) => (g.id === existingId ? updated : g)));
        notify('Gallery photograph updated.');
      } else {
        const created = await api.createAdminGalleryItem(session.token, payload);
        setGallery((prev) => [created, ...prev]);
        notify('Photograph added to gallery.');
      }
    } catch (err) {
      handleApiError(err, 'Unable to save gallery item.');
      throw err;
    }
  };

  const handleToggleGalleryVisibility = async (id: string) => {
    const existing = gallery.find((g) => g.id === id);
    if (!existing) return;
    try {
      const updated = await api.updateAdminGalleryItem(session.token, id, {
        isVisible: !existing.isVisible,
      });
      setGallery((prev) => prev.map((g) => (g.id === id ? updated : g)));
      notify('Gallery visibility updated.');
    } catch (err) {
      handleApiError(err, 'Unable to update gallery visibility.');
    }
  };

  const handleDeleteGalleryItem = async (id: string) => {
    try {
      await api.deleteAdminGalleryItem(session.token, id);
      setGallery((prev) => prev.filter((g) => g.id !== id));
      notify('Gallery item deleted.');
    } catch (err) {
      handleApiError(err, 'Unable to delete gallery item.');
    }
  };

  const handleUpdateReviewStatus = async (id: string, status: ReviewStatus) => {
    try {
      const updated = await api.updateAdminReview(session.token, id, { status });
      setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
      notify(`Review marked as ${status}.`);
    } catch (err) {
      handleApiError(err, 'Unable to update review.');
    }
  };

  const handleReplyReview = async (id: string, adminReply: string) => {
    try {
      const updated = await api.updateAdminReview(session.token, id, { adminReply });
      setReviews((prev) => prev.map((r) => (r.id === id ? updated : r)));
      notify('Guest review response saved.');
    } catch (err) {
      handleApiError(err, 'Unable to save review response.');
      throw err;
    }
  };

  const handleDeleteReview = async (id: string) => {
    try {
      await api.deleteAdminReview(session.token, id);
      setReviews((prev) => prev.filter((r) => r.id !== id));
      notify('Review deleted.');
    } catch (err) {
      handleApiError(err, 'Unable to delete review.');
    }
  };

  const handleSavePreferences = async (nextPrefs: AdminDeskPreferences) => {
    try {
      const updated = await api.updateAdminPreferences(session.token, nextPrefs);
      setPreferences(updated);
      notify('Admin Desk preferences saved.');
    } catch (err) {
      handleApiError(err, 'Unable to save preferences.');
      throw err;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-[#1C1917] flex">
      {/* Collapsible Clean Light Sidebar (Desktop) */}
      <aside
        className={`hidden lg:flex shrink-0 bg-white border-r border-stone-200 flex-col justify-between transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        <div>
          <div className="h-16 px-4 border-b border-stone-200 flex items-center justify-between gap-2">
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="font-serif text-xl font-semibold tracking-[0.04em] uppercase text-[#291B17] truncate">
                  {settings?.restaurant_name || 'Alauddin Hotel'}
                </p>
                <p className="text-[11px] font-medium text-[#B39455] uppercase tracking-wider">
                  Admin Desk
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer shrink-0 mx-auto lg:mx-0"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>

          <nav aria-label="Admin Desk navigation" className="p-2.5 space-y-0.5">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center ${
                    sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
                  } py-2.5 text-xs font-medium transition-colors cursor-pointer border-l-2 ${
                    active
                      ? 'border-[#641D26] bg-[#FFF8E9] text-[#641D26] font-semibold'
                      : 'border-transparent text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                  }`}
                >
                  {item.icon}
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-2.5 border-t border-stone-200 space-y-1">
          {!sidebarCollapsed && (
            <div className="px-3 py-1.5 text-[11px] text-stone-400 truncate">
              {preferences.adminDisplayName}
            </div>
          )}
          <button
            type="button"
            title="View Public Website"
            onClick={onBackToSite}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
            } py-2 text-xs text-stone-600 hover:bg-stone-50 hover:text-stone-900 cursor-pointer`}
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Public Website</span>}
          </button>
          <button
            type="button"
            title="Logout"
            onClick={handleLogout}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-2' : 'gap-3 px-3'
            } py-2 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-white border-r border-stone-200 flex flex-col justify-between p-4 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-stone-200">
                <div>
                  <span className="font-serif text-lg font-semibold uppercase text-[#291B17]">
                    {settings?.restaurant_name || 'Alauddin Hotel'}
                  </span>
                  <p className="text-[10px] uppercase tracking-wider text-[#B39455]">Admin Desk</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="Close admin sidebar"
                  className="p-1.5 text-stone-500 hover:text-stone-900"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-3 space-y-0.5">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setSidebarOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-medium border-l-2 ${
                      activeTab === item.id
                        ? 'border-[#641D26] bg-[#FFF8E9] text-[#641D26] font-semibold'
                        : 'border-transparent text-stone-600'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </nav>
            </div>
            <div className="space-y-1.5 border-t border-stone-200 pt-3 mt-4">
              <button
                type="button"
                onClick={onBackToSite}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-stone-700"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Public Website</span>
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-red-700"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          </div>
          <div className="flex-1 bg-black/40" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-stone-200 px-4 md:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 text-stone-700 hover:text-stone-900 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-stone-500 truncate">
              <span className="hidden sm:inline">Admin Desk</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-stone-900 truncate">{tabTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onBackToSite}
              className="px-3.5 py-1.5 border border-stone-300 text-xs font-medium text-stone-700 hover:border-[#641D26] hover:text-[#641D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Public Site
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="px-3.5 py-1.5 bg-[#291B17] text-white text-xs font-medium hover:bg-[#641D26] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8 max-w-[1380px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className={`mb-6 px-4 py-3 border text-xs font-medium flex items-center justify-between ${
                toast.tone === 'error'
                  ? 'bg-red-50 border-red-300 text-red-800'
                  : 'bg-emerald-50 border-emerald-300 text-emerald-900'
              }`}
            >
              <span>{toast.message}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-4 underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'dashboard' && (
            <AdminOverviewTab
              stats={overview}
              metrics={metrics}
              recentOrders={orders}
              loading={loadingData}
              onNavigateTab={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'orders' && (
            <AdminOrdersTab
              orders={orders}
              menuItems={menuItems}
              taxPercent={preferences.taxPercent}
              onUpdateOrder={handleUpdateOrder}
              onCreateOrder={handleCreateOrder}
              onDeleteOrder={handleDeleteOrder}
            />
          )}

          {activeTab === 'menu' && (
            <AdminMenuTab
              token={session.token}
              categories={categories}
              items={menuItems}
              onRefresh={loadDashboardData}
              onNotify={notify}
              onAuthExpired={handleAuthExpired}
            />
          )}

          {activeTab === 'categories' && (
            <AdminCategoriesTab
              token={session.token}
              categories={categories}
              menuItems={menuItems}
              onRefresh={loadDashboardData}
              onNotify={notify}
              onAuthExpired={handleAuthExpired}
            />
          )}

          {activeTab === 'customers' && (
            <AdminCustomersTab
              customers={customers}
              orders={orders}
              onAddCustomer={handleAddCustomer}
              onUpdateCustomer={handleUpdateCustomer}
              onDeleteCustomer={handleDeleteCustomer}
            />
          )}

          {activeTab === 'reservations' && (
            <AdminReservationsTab
              token={session.token}
              onNotify={notify}
              onRefreshOverview={loadDashboardData}
              onAuthExpired={handleAuthExpired}
            />
          )}

          {activeTab === 'offers' && (
            <AdminOffersTab
              offers={offers}
              onSaveOffer={handleSaveOffer}
              onToggleOffer={handleToggleOffer}
              onDeleteOffer={handleDeleteOffer}
            />
          )}

          {activeTab === 'content' && settings && (
            <AdminWebsiteContentTab
              token={session.token}
              settings={settings}
              onSettingsUpdated={onSettingsUpdated}
              onNotify={notify}
              onAuthExpired={handleAuthExpired}
            />
          )}

          {activeTab === 'gallery' && (
            <AdminGalleryTab
              token={session.token}
              items={gallery}
              onSaveItem={handleSaveGalleryItem}
              onToggleVisibility={handleToggleGalleryVisibility}
              onDeleteItem={handleDeleteGalleryItem}
              onNotify={notify}
            />
          )}

          {activeTab === 'reviews' && (
            <AdminReviewsTab
              reviews={reviews}
              onUpdateStatus={handleUpdateReviewStatus}
              onReplyReview={handleReplyReview}
              onDeleteReview={handleDeleteReview}
            />
          )}

          {activeTab === 'reports' && (
            <AdminReportsTab orders={orders} onNotify={notify} />
          )}

          {activeTab === 'settings' && settings && (
            <AdminSettingsTab
              token={session.token}
              adminEmail={session.admin.email}
              settings={settings}
              preferences={preferences}
              activityLogs={overview?.recentActivity || []}
              onSavePreferences={handleSavePreferences}
              onGoToWebsiteContent={() => setActiveTab('content')}
              onNotify={notify}
              onAuthExpired={handleAuthExpired}
            />
          )}
        </main>
      </div>
    </div>
  );
};

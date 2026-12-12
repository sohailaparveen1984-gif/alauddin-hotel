import { ensureBackendMode, isJsonContentType, markStaticMode } from './backendMode';
import { netlifyFallbackApi } from './netlifyFallbackStore';
import type {
  AdminActivityLog,
  AdminCustomer,
  AdminDeskPreferences,
  AdminGalleryItem,
  AdminOffer,
  AdminOrder,
  AdminOverviewStats,
  AdminReview,
  AdminSession,
  CustomerTier,
  DateSlotAvailability,
  DiningMode,
  MenuCategory,
  MenuItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PublicBookingStatus,
  PublicSiteConfig,
  Reservation,
  ReservationStatus,
  RestaurantSettings,
  ReviewStatus,
} from '../types/restaurant';

export interface AuthStatusResponse {
  envConfigured: boolean;
  hasClaimedAdmin: boolean;
  hasRecoveryKey: boolean;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function callApi<T>(
  requestFn: () => Promise<Response>,
  fallbackFn: () => T | Promise<T>
): Promise<T> {
  const mode = await ensureBackendMode();
  if (mode === 'static') {
    return await fallbackFn();
  }

  let res: Response;
  try {
    res = await requestFn();
  } catch {
    markStaticMode();
    return await fallbackFn();
  }

  if (!isJsonContentType(res)) {
    markStaticMode();
    return await fallbackFn();
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    staticMode?: boolean;
  };

  if (data && data.staticMode === true) {
    markStaticMode();
    return await fallbackFn();
  }

  // Express always returns `{ error: string }` for legitimate application errors (400/401/404/409).
  // A bare 404/405/501 without `data.error` indicates a static CDN or missing API route.
  if (
    (res.status === 404 || res.status === 405 || res.status === 501) &&
    typeof data?.error !== 'string'
  ) {
    markStaticMode();
    return await fallbackFn();
  }

  if (!res.ok) {
    const msg =
      typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(msg);
  }

  return data as T;
}

export const api = {
  async getSettings(): Promise<RestaurantSettings> {
    return callApi(
      () => fetch('/api/settings'),
      () => netlifyFallbackApi.getSettings()
    );
  },

  async getPublicConfig(): Promise<PublicSiteConfig> {
    return callApi(
      () => fetch('/api/public-config'),
      () => netlifyFallbackApi.getPublicConfig()
    );
  },

  async getPublicMenu(categoryId?: string): Promise<{
    categories: MenuCategory[];
    items: MenuItem[];
  }> {
    const query = categoryId ? `?category=${encodeURIComponent(categoryId)}` : '';
    return callApi(
      () => fetch(`/api/menu${query}`),
      () => netlifyFallbackApi.getPublicMenu(categoryId)
    );
  },

  async getPublicGallery(): Promise<AdminGalleryItem[]> {
    return callApi(
      () => fetch('/api/gallery'),
      () => netlifyFallbackApi.getPublicGallery()
    );
  },

  async getPublicReviews(): Promise<AdminReview[]> {
    return callApi(
      () => fetch('/api/reviews'),
      () => netlifyFallbackApi.getPublicReviews()
    );
  },

  async submitReview(payload: {
    customer_name: string;
    rating: number;
    dish_or_visit: string;
    comment: string;
    website?: string;
  }): Promise<{ review: AdminReview }> {
    return callApi(
      () =>
        fetch('/api/reviews', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.submitReview(payload)
    );
  },

  async validateOfferCode(
    code: string,
    subtotal: number
  ): Promise<{
    valid: boolean;
    code: string;
    title: string;
    discountPercent: number;
    discountAmount: number;
  }> {
    return callApi(
      () =>
        fetch('/api/offers/validate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, subtotal }),
        }),
      () => netlifyFallbackApi.validateOfferCode(code, subtotal)
    );
  },

  async submitPublicOrder(payload: {
    customer_name: string;
    phone: string;
    email?: string;
    dining_mode: DiningMode;
    table_or_address: string;
    payment_method: PaymentMethod;
    coupon_code?: string;
    items: Array<{ menu_item_id: string; quantity: number }>;
    website?: string;
  }): Promise<{ order: AdminOrder }> {
    return callApi(
      () =>
        fetch('/api/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.submitPublicOrder(payload)
    );
  },

  async getReservationAvailability(date: string): Promise<DateSlotAvailability> {
    return callApi(
      () =>
        fetch(`/api/reservations/availability?date=${encodeURIComponent(date)}`, {
          cache: 'no-store',
        }),
      () => netlifyFallbackApi.getReservationAvailability(date)
    );
  },

  async checkBookingStatus(
    code: string,
    phone: string
  ): Promise<{ booking: PublicBookingStatus }> {
    const sp = new URLSearchParams({ code, phone });
    return callApi(
      () =>
        fetch(`/api/reservations/status?${sp.toString()}`, {
          cache: 'no-store',
        }),
      () => netlifyFallbackApi.checkBookingStatus(code, phone)
    );
  },

  async submitReservation(payload: {
    customer_name: string;
    phone: string;
    email?: string;
    reservation_date: string;
    reservation_time: string;
    guest_count: number;
    special_requests?: string;
    website?: string;
  }): Promise<{
    reservation: {
      id: string;
      confirmation_code: string;
      status: ReservationStatus;
      reservation_date: string;
      reservation_time: string;
      guest_count: number;
    };
    watchToken?: string;
  }> {
    return callApi(
      () =>
        fetch('/api/reservations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.submitReservation(payload)
    );
  },

  // Auth
  async getAuthStatus(): Promise<AuthStatusResponse> {
    return callApi(
      () => fetch('/api/auth/status'),
      () => netlifyFallbackApi.getAuthStatus()
    );
  },

  async setupAdmin(email: string, password: string): Promise<AdminSession> {
    return callApi(
      () =>
        fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }),
      () => netlifyFallbackApi.loginAdmin(email, password)
    );
  },

  async loginAdmin(email: string, password: string): Promise<AdminSession> {
    return callApi(
      () =>
        fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        }),
      () => netlifyFallbackApi.loginAdmin(email, password)
    );
  },

  async deskLogin(name: string, password: string): Promise<AdminSession> {
    return callApi(
      () =>
        fetch('/api/auth/desk-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, password }),
        }),
      () => netlifyFallbackApi.deskLogin(name, password)
    );
  },

  async recoverAdminPassword(
    recoveryKey: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    return callApi(
      () =>
        fetch('/api/auth/recover', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recoveryKey, newPassword }),
        }),
      () => {
        throw new Error(
          'Server recovery key is only available when connected to the Node server.'
        );
      }
    );
  },

  async changeAdminPassword(
    token: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify({ currentPassword, newPassword }),
        }),
      () => netlifyFallbackApi.changeAdminPassword(token, currentPassword, newPassword)
    );
  },

  async checkSession(
    token: string
  ): Promise<{ admin: AdminSession['admin']; expiresAt: number }> {
    return callApi(
      () =>
        fetch('/api/auth/me', {
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.checkSession(token)
    );
  },

  async logoutAdmin(token: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch('/api/auth/logout', {
          method: 'POST',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.logoutAdmin(token)
    );
  },

  // Admin Overview & Activity
  async getAdminOverview(token: string): Promise<AdminOverviewStats> {
    return callApi(
      () => fetch('/api/admin/overview', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminOverview(token)
    );
  },

  async getAdminActivity(token: string): Promise<AdminActivityLog[]> {
    return callApi(
      () => fetch('/api/admin/activity', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminActivity(token)
    );
  },

  // Admin Orders
  async getAdminOrders(token: string): Promise<AdminOrder[]> {
    return callApi(
      () => fetch('/api/admin/orders', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminOrders(token)
    );
  },

  async createAdminOrder(
    token: string,
    payload: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      diningMode: DiningMode;
      tableOrAddress: string;
      paymentMethod: PaymentMethod;
      couponCode?: string;
      items: Array<{ menuItemId: string; quantity: number }>;
    }
  ): Promise<AdminOrder> {
    return callApi(
      () =>
        fetch('/api/admin/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createAdminOrder(token, payload)
    );
  },

  async updateAdminOrder(
    token: string,
    id: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
  ): Promise<AdminOrder> {
    return callApi(
      () =>
        fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(patch),
        }),
      () => netlifyFallbackApi.updateAdminOrder(token, id, patch)
    );
  },

  async deleteAdminOrder(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteAdminOrder(token, id)
    );
  },

  // Admin Customers
  async getAdminCustomers(token: string): Promise<AdminCustomer[]> {
    return callApi(
      () => fetch('/api/admin/customers', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminCustomers(token)
    );
  },

  async createAdminCustomer(
    token: string,
    payload: {
      name: string;
      phone: string;
      email: string;
      tier: CustomerTier;
      notes: string;
    }
  ): Promise<AdminCustomer> {
    return callApi(
      () =>
        fetch('/api/admin/customers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createAdminCustomer(token, payload)
    );
  },

  async updateAdminCustomer(
    token: string,
    id: string,
    payload: {
      name: string;
      phone: string;
      email: string;
      tier: CustomerTier;
      notes: string;
    }
  ): Promise<AdminCustomer> {
    return callApi(
      () =>
        fetch(`/api/admin/customers/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateAdminCustomer(token, id, payload)
    );
  },

  async deleteAdminCustomer(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/customers/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteAdminCustomer(token, id)
    );
  },

  // Admin Offers
  async getAdminOffers(token: string): Promise<AdminOffer[]> {
    return callApi(
      () => fetch('/api/admin/offers', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminOffers(token)
    );
  },

  async createAdminOffer(
    token: string,
    payload: Omit<AdminOffer, 'id' | 'usageCount'>
  ): Promise<AdminOffer> {
    return callApi(
      () =>
        fetch('/api/admin/offers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createAdminOffer(token, payload)
    );
  },

  async updateAdminOffer(
    token: string,
    id: string,
    payload: Partial<Omit<AdminOffer, 'id' | 'usageCount'>>
  ): Promise<AdminOffer> {
    return callApi(
      () =>
        fetch(`/api/admin/offers/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateAdminOffer(token, id, payload)
    );
  },

  async deleteAdminOffer(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/offers/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteAdminOffer(token, id)
    );
  },

  // Admin Gallery
  async getAdminGallery(token: string): Promise<AdminGalleryItem[]> {
    return callApi(
      () => fetch('/api/admin/gallery', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminGallery(token)
    );
  },

  async createAdminGalleryItem(
    token: string,
    payload: Omit<AdminGalleryItem, 'id' | 'addedAt'>
  ): Promise<AdminGalleryItem> {
    return callApi(
      () =>
        fetch('/api/admin/gallery', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createAdminGalleryItem(token, payload)
    );
  },

  async updateAdminGalleryItem(
    token: string,
    id: string,
    payload: Partial<Omit<AdminGalleryItem, 'id' | 'addedAt'>>
  ): Promise<AdminGalleryItem> {
    return callApi(
      () =>
        fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateAdminGalleryItem(token, id, payload)
    );
  },

  async deleteAdminGalleryItem(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteAdminGalleryItem(token, id)
    );
  },

  // Admin Reviews
  async getAdminReviews(token: string): Promise<AdminReview[]> {
    return callApi(
      () => fetch('/api/admin/reviews', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminReviews(token)
    );
  },

  async updateAdminReview(
    token: string,
    id: string,
    patch: { status?: ReviewStatus; adminReply?: string }
  ): Promise<AdminReview> {
    return callApi(
      () =>
        fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(patch),
        }),
      () => netlifyFallbackApi.updateAdminReview(token, id, patch)
    );
  },

  async deleteAdminReview(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteAdminReview(token, id)
    );
  },

  // Admin Preferences
  async getAdminPreferences(token: string): Promise<AdminDeskPreferences> {
    return callApi(
      () => fetch('/api/admin/preferences', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminPreferences(token)
    );
  },

  async updateAdminPreferences(
    token: string,
    payload: AdminDeskPreferences
  ): Promise<AdminDeskPreferences> {
    return callApi(
      () =>
        fetch('/api/admin/preferences', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateAdminPreferences(token, payload)
    );
  },

  // Admin Categories & Menu
  async getAdminCategories(token: string): Promise<MenuCategory[]> {
    return callApi(
      () => fetch('/api/admin/categories', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminCategories(token)
    );
  },

  async createCategory(
    token: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): Promise<MenuCategory> {
    return callApi(
      () =>
        fetch('/api/admin/categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createCategory(token, payload)
    );
  },

  async updateCategory(
    token: string,
    id: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): Promise<MenuCategory> {
    return callApi(
      () =>
        fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateCategory(token, id, payload)
    );
  },

  async deleteCategory(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteCategory(token, id)
    );
  },

  async getAdminMenu(token: string): Promise<MenuItem[]> {
    return callApi(
      () => fetch('/api/admin/menu', { headers: authHeaders(token) }),
      () => netlifyFallbackApi.getAdminMenu(token)
    );
  },

  async createMenuItem(
    token: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): Promise<MenuItem> {
    return callApi(
      () =>
        fetch('/api/admin/menu', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.createMenuItem(token, payload)
    );
  },

  async updateMenuItem(
    token: string,
    id: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): Promise<MenuItem> {
    return callApi(
      () =>
        fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateMenuItem(token, id, payload)
    );
  },

  async deleteMenuItem(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteMenuItem(token, id)
    );
  },

  async uploadMenuImage(token: string, file: File): Promise<{ image_url: string }> {
    return callApi(
      () => {
        const form = new FormData();
        form.append('image', file);
        return fetch('/api/admin/upload', {
          method: 'POST',
          headers: authHeaders(token),
          body: form,
        });
      },
      () => netlifyFallbackApi.uploadMenuImage(token, file)
    );
  },

  // Admin Reservations
  async getAdminReservations(
    token: string,
    params: { search?: string; status?: string; date?: string; page: number; pageSize: number }
  ): Promise<{ items: Reservation[]; total: number; page: number; pageSize: number }> {
    const sp = new URLSearchParams({
      page: String(params.page),
      pageSize: String(params.pageSize),
    });
    if (params.search) sp.set('search', params.search);
    if (params.status && params.status !== 'all') sp.set('status', params.status);
    if (params.date) sp.set('date', params.date);

    return callApi(
      () =>
        fetch(`/api/admin/reservations?${sp.toString()}`, {
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.getAdminReservations(token, params)
    );
  },

  async updateReservationStatus(
    token: string,
    id: string,
    status: ReservationStatus
  ): Promise<{ id: string; status: ReservationStatus }> {
    return callApi(
      () =>
        fetch(`/api/admin/reservations/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify({ status }),
        }),
      () => netlifyFallbackApi.updateReservationStatus(token, id, status)
    );
  },

  async updateReservation(
    token: string,
    id: string,
    payload: {
      customer_name: string;
      phone: string;
      email: string | null;
      reservation_date: string;
      reservation_time: string;
      guest_count: number;
      special_requests: string | null;
      status: ReservationStatus;
    }
  ): Promise<Reservation> {
    return callApi(
      () =>
        fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateReservation(token, id, payload)
    );
  },

  async deleteReservation(token: string, id: string): Promise<{ ok: boolean }> {
    return callApi(
      () =>
        fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeaders(token),
        }),
      () => netlifyFallbackApi.deleteReservation(token, id)
    );
  },

  async updateSettings(
    token: string,
    payload: Omit<RestaurantSettings, 'id' | 'latitude' | 'longitude' | 'updated_at'>
  ): Promise<RestaurantSettings> {
    return callApi(
      () =>
        fetch('/api/admin/settings', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify(payload),
        }),
      () => netlifyFallbackApi.updateSettings(token, payload)
    );
  },
};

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

async function parseJson<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      typeof (data as { error?: string }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return data as T;
}

function authHeaders(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export const api = {
  async getSettings(): Promise<RestaurantSettings> {
    const res = await fetch('/api/settings');
    return parseJson<RestaurantSettings>(res);
  },

  async getPublicConfig(): Promise<PublicSiteConfig> {
    const res = await fetch('/api/public-config');
    return parseJson<PublicSiteConfig>(res);
  },

  async getPublicMenu(categoryId?: string): Promise<{
    categories: MenuCategory[];
    items: MenuItem[];
  }> {
    const query = categoryId ? `?category=${encodeURIComponent(categoryId)}` : '';
    const res = await fetch(`/api/menu${query}`);
    return parseJson(res);
  },

  async getPublicGallery(): Promise<AdminGalleryItem[]> {
    const res = await fetch('/api/gallery');
    return parseJson(res);
  },

  async getPublicReviews(): Promise<AdminReview[]> {
    const res = await fetch('/api/reviews');
    return parseJson(res);
  },

  async submitReview(payload: {
    customer_name: string;
    rating: number;
    dish_or_visit: string;
    comment: string;
    website?: string;
  }): Promise<{ review: AdminReview }> {
    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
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
    const res = await fetch('/api/offers/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, subtotal }),
    });
    return parseJson(res);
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
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async getReservationAvailability(date: string): Promise<DateSlotAvailability> {
    const res = await fetch(
      `/api/reservations/availability?date=${encodeURIComponent(date)}`,
      { cache: 'no-store' }
    );
    return parseJson<DateSlotAvailability>(res);
  },

  async checkBookingStatus(
    code: string,
    phone: string
  ): Promise<{ booking: PublicBookingStatus }> {
    const sp = new URLSearchParams({ code, phone });
    const res = await fetch(`/api/reservations/status?${sp.toString()}`, {
      cache: 'no-store',
    });
    return parseJson<{ booking: PublicBookingStatus }>(res);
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
    const res = await fetch('/api/reservations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  // Auth
  async getAuthStatus(): Promise<AuthStatusResponse> {
    const res = await fetch('/api/auth/status');
    return parseJson<AuthStatusResponse>(res);
  },

  async setupAdmin(email: string, password: string): Promise<AdminSession> {
    const res = await fetch('/api/auth/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return parseJson<AdminSession>(res);
  },

  async loginAdmin(email: string, password: string): Promise<AdminSession> {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    return parseJson<AdminSession>(res);
  },

  async deskLogin(name: string, password: string): Promise<AdminSession> {
    const res = await fetch('/api/auth/desk-login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, password }),
    });
    return parseJson<AdminSession>(res);
  },

  async recoverAdminPassword(
    recoveryKey: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    const res = await fetch('/api/auth/recover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recoveryKey, newPassword }),
    });
    return parseJson(res);
  },

  async changeAdminPassword(
    token: string,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean }> {
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    return parseJson(res);
  },

  async checkSession(token: string): Promise<{ admin: AdminSession['admin']; expiresAt: number }> {
    const res = await fetch('/api/auth/me', {
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  async logoutAdmin(token: string): Promise<{ ok: boolean }> {
    const res = await fetch('/api/auth/logout', {
      method: 'POST',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Overview & Activity
  async getAdminOverview(token: string): Promise<AdminOverviewStats> {
    const res = await fetch('/api/admin/overview', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async getAdminActivity(token: string): Promise<AdminActivityLog[]> {
    const res = await fetch('/api/admin/activity', { headers: authHeaders(token) });
    return parseJson(res);
  },

  // Admin Orders
  async getAdminOrders(token: string): Promise<AdminOrder[]> {
    const res = await fetch('/api/admin/orders', { headers: authHeaders(token) });
    return parseJson(res);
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
    const res = await fetch('/api/admin/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateAdminOrder(
    token: string,
    id: string,
    patch: { status?: OrderStatus; paymentStatus?: PaymentStatus }
  ): Promise<AdminOrder> {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(patch),
    });
    return parseJson(res);
  },

  async deleteAdminOrder(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Customers
  async getAdminCustomers(token: string): Promise<AdminCustomer[]> {
    const res = await fetch('/api/admin/customers', { headers: authHeaders(token) });
    return parseJson(res);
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
    const res = await fetch('/api/admin/customers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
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
    const res = await fetch(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteAdminCustomer(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/customers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Offers
  async getAdminOffers(token: string): Promise<AdminOffer[]> {
    const res = await fetch('/api/admin/offers', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async createAdminOffer(
    token: string,
    payload: Omit<AdminOffer, 'id' | 'usageCount'>
  ): Promise<AdminOffer> {
    const res = await fetch('/api/admin/offers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateAdminOffer(
    token: string,
    id: string,
    payload: Partial<Omit<AdminOffer, 'id' | 'usageCount'>>
  ): Promise<AdminOffer> {
    const res = await fetch(`/api/admin/offers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteAdminOffer(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/offers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Gallery
  async getAdminGallery(token: string): Promise<AdminGalleryItem[]> {
    const res = await fetch('/api/admin/gallery', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async createAdminGalleryItem(
    token: string,
    payload: Omit<AdminGalleryItem, 'id' | 'addedAt'>
  ): Promise<AdminGalleryItem> {
    const res = await fetch('/api/admin/gallery', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateAdminGalleryItem(
    token: string,
    id: string,
    payload: Partial<Omit<AdminGalleryItem, 'id' | 'addedAt'>>
  ): Promise<AdminGalleryItem> {
    const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteAdminGalleryItem(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/gallery/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Reviews
  async getAdminReviews(token: string): Promise<AdminReview[]> {
    const res = await fetch('/api/admin/reviews', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async updateAdminReview(
    token: string,
    id: string,
    patch: { status?: ReviewStatus; adminReply?: string }
  ): Promise<AdminReview> {
    const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(patch),
    });
    return parseJson(res);
  },

  async deleteAdminReview(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/reviews/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  // Admin Preferences
  async getAdminPreferences(token: string): Promise<AdminDeskPreferences> {
    const res = await fetch('/api/admin/preferences', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async updateAdminPreferences(
    token: string,
    payload: AdminDeskPreferences
  ): Promise<AdminDeskPreferences> {
    const res = await fetch('/api/admin/preferences', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  // Admin Categories & Menu
  async getAdminCategories(token: string): Promise<MenuCategory[]> {
    const res = await fetch('/api/admin/categories', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async createCategory(
    token: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): Promise<MenuCategory> {
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateCategory(
    token: string,
    id: string,
    payload: { name: string; display_order: number; is_active: boolean }
  ): Promise<MenuCategory> {
    const res = await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteCategory(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  async getAdminMenu(token: string): Promise<MenuItem[]> {
    const res = await fetch('/api/admin/menu', { headers: authHeaders(token) });
    return parseJson(res);
  },

  async createMenuItem(
    token: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): Promise<MenuItem> {
    const res = await fetch('/api/admin/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async updateMenuItem(
    token: string,
    id: string,
    payload: Omit<MenuItem, 'id' | 'category_name' | 'created_at' | 'updated_at'>
  ): Promise<MenuItem> {
    const res = await fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteMenuItem(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  async uploadMenuImage(token: string, file: File): Promise<{ image_url: string }> {
    const form = new FormData();
    form.append('image', file);
    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      headers: authHeaders(token),
      body: form,
    });
    return parseJson(res);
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

    const res = await fetch(`/api/admin/reservations?${sp.toString()}`, {
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  async updateReservationStatus(
    token: string,
    id: string,
    status: ReservationStatus
  ): Promise<{ id: string; status: ReservationStatus }> {
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ status }),
    });
    return parseJson(res);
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
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },

  async deleteReservation(token: string, id: string): Promise<{ ok: boolean }> {
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders(token),
    });
    return parseJson(res);
  },

  async updateSettings(
    token: string,
    payload: Omit<RestaurantSettings, 'id' | 'latitude' | 'longitude' | 'updated_at'>
  ): Promise<RestaurantSettings> {
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(payload),
    });
    return parseJson(res);
  },
};

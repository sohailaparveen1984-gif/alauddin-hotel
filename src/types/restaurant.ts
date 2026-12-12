export type UserRole = 'admin' | 'customer';

export type ReservationStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled';

export type OrderStatus = 'Pending' | 'Confirmed' | 'Preparing' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded';
export type DiningMode = 'Dine-In' | 'Takeaway' | 'Delivery';
export type PaymentMethod = 'UPI' | 'Card' | 'Cash';
export type CustomerTier = 'Regular' | 'Gold' | 'Royal';
export type GalleryCategory = 'Signature Dishes' | 'Dining Room' | 'Kitchen Craft';
export type ReviewStatus = 'Published' | 'Pending' | 'Hidden';

export interface MenuCategory {
  id: string;
  name: string;
  display_order: number;
  is_active: boolean;
}

export interface MenuItem {
  id: string;
  category_id: string;
  category_name?: string;
  name: string;
  description: string;
  price: number;
  image_url: string;
  is_available: boolean;
  is_featured: boolean;
  is_non_veg: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Reservation {
  id: string;
  confirmation_code: string;
  customer_name: string;
  phone: string;
  email: string | null;
  reservation_date: string;
  reservation_time: string;
  guest_count: number;
  special_requests: string | null;
  status: ReservationStatus;
  created_at: string;
}

export interface OrderLineItem {
  menuItemId?: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface AdminOrder {
  id: string;
  orderCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  diningMode: DiningMode;
  tableOrAddress: string;
  items: OrderLineItem[];
  subtotal: number;
  discountCode: string | null;
  discount: number;
  tax: number;
  total: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  phone: string;
  email: string;
  registeredAt: string;
  tier: CustomerTier;
  notes: string;
  reservationCount?: number;
}

export interface EnrichedCustomer extends AdminCustomer {
  totalOrders: number;
  totalSpent: number;
  lastOrderDate: string | null;
  orders: AdminOrder[];
}

export interface AdminOffer {
  id: string;
  title: string;
  code: string;
  description: string;
  discountPercent: number;
  minOrder: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  usageCount: number;
}

export interface AdminGalleryItem {
  id: string;
  title: string;
  caption: string;
  category: GalleryCategory;
  imageUrl: string;
  isVisible: boolean;
  isFeatured: boolean;
  addedAt: string;
}

export interface AdminReview {
  id: string;
  customerName: string;
  rating: number;
  dishOrVisit: string;
  comment: string;
  createdAt: string;
  status: ReviewStatus;
  adminReply: string;
}

export interface AdminDeskPreferences {
  adminDisplayName: string;
  adminRoleTitle: string;
  notifyNewOrders: boolean;
  notifyNewReservations: boolean;
  notifyDailyDigest: boolean;
  notifyReviews: boolean;
  taxPercent: number;
  onlineReservationsEnabled: boolean;
  conveyorAutoPlay: boolean;
  currencySymbol: string;
}

export interface PublicSiteConfig {
  taxPercent: number;
  onlineReservationsEnabled: boolean;
  conveyorAutoPlay: boolean;
  currencySymbol: string;
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  whatsapp: string;
}

export interface RestaurantSettings {
  id: string;
  restaurant_name: string;
  logo_url: string;
  address: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  opening_hours: string;
  hero_heading: string;
  hero_description: string;
  about_story: string;
  latitude: number;
  longitude: number;
  social_links: SocialLinks;
  updated_at: string;
}

export interface AdminActivityLog {
  id: string;
  admin_id: string;
  admin_email?: string;
  action: string;
  target_type: string;
  target_id: string;
  details?: string;
  created_at: string;
}

export interface AdminOverviewStats {
  totalReservations: number;
  pendingReservations: number;
  confirmedReservations: number;
  cancelledReservations: number;
  rejectedReservations: number;
  totalMenuItems: number;
  availableMenuItems: number;
  featuredMenuItems: number;
  recentReservations: Reservation[];
  recentActivity: AdminActivityLog[];
  reservationsByDay: { date: string; count: number }[];
  categoryBreakdown: { name: string; count: number }[];
}

export interface AdminSession {
  token: string;
  admin: {
    id: string;
    email: string;
    role: 'admin';
  };
  expiresAt: number;
}

export interface SlotAvailabilityItem {
  time: string;
  bookedSeats: number;
  remainingSeats: number;
  maxSeats: number;
  bookedTables: number;
  remainingTables: number;
  maxTables: number;
  isAvailable: boolean;
}

export interface DateSlotAvailability {
  date: string;
  slots: Record<string, SlotAvailabilityItem>;
  totalBookedSeats: number;
  totalRemainingSeats: number;
  updatedAt: string;
}

export interface PublicBookingStatus {
  confirmation_code: string;
  status: ReservationStatus;
  reservation_date: string;
  reservation_time: string;
  guest_count: number;
  watchToken?: string;
}

export type RealtimeServerMessage =
  | { type: 'connected'; serverTime: string }
  | { type: 'auth:ok' }
  | { type: 'auth:error'; error: string }
  | { type: 'slot:availability'; availability: DateSlotAvailability }
  | { type: 'booking:status'; booking: PublicBookingStatus }
  | { type: 'booking:deleted'; confirmation_code: string }
  | { type: 'reservation:created'; reservation: Reservation }
  | { type: 'reservation:updated'; reservation: Reservation }
  | { type: 'reservation:deleted'; id: string; confirmation_code: string; reservation_date: string };


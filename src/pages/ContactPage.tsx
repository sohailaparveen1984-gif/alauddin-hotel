import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Clock,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Search,
  Star,
} from 'lucide-react';
import { api } from '../lib/api';
import { RestaurantMap } from '../components/RestaurantMap';
import { useReservationRealtime } from '../hooks/useReservationRealtime';
import {
  canAccommodateParty,
  RESERVATION_TIME_SLOTS,
} from '../utils/reservationAvailability';
import type {
  DateSlotAvailability,
  MenuItem,
  PublicBookingStatus,
  PublicSiteConfig,
  ReservationStatus,
  RestaurantSettings,
} from '../types/restaurant';

interface ContactPageProps {
  settings: RestaurantSettings | null;
  publicConfig?: PublicSiteConfig | null;
  menuItems?: MenuItem[];
}

const BOOKING_STATUS_LABEL: Record<ReservationStatus, { label: string; style: string; hint: string }> = {
  pending: {
    label: 'Pending Confirmation',
    style: 'border-amber-600/35 bg-amber-50 text-amber-900',
    hint: 'Your booking request is at the Alauddin Hotel desk. Status updates here live as soon as our host confirms.',
  },
  confirmed: {
    label: 'Confirmed',
    style: 'border-emerald-700/35 bg-emerald-50 text-emerald-900',
    hint: 'Your table is confirmed! Please quote your reference code upon arrival at Alauddin Hotel.',
  },
  rejected: {
    label: 'Unavailable for Slot',
    style: 'border-red-700/35 bg-red-50 text-red-900',
    hint: 'Our desk could not accommodate this exact slot. Please select another seating time or call our concierge.',
  },
  cancelled: {
    label: 'Cancelled',
    style: 'border-stone-400 bg-stone-100 text-stone-700',
    hint: 'This reservation has been cancelled and the table seats have been released.',
  },
};

export const ContactPage: React.FC<ContactPageProps> = ({
  settings,
  publicConfig = null,
  menuItems = [],
}) => {
  const todayStr = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const reservationsOpen = publicConfig?.onlineReservationsEnabled ?? true;

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [reservationDate, setReservationDate] = useState(todayStr);
  const [reservationTime, setReservationTime] = useState<string>('19:30');
  const [guestCount, setGuestCount] = useState(2);
  const [specialRequests, setSpecialRequests] = useState('');
  const [websiteHoneypot, setWebsiteHoneypot] = useState('');

  const [availability, setAvailability] = useState<DateSlotAvailability | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    confirmation_code: string;
    status: ReservationStatus;
    reservation_date: string;
    reservation_time: string;
    guest_count: number;
    watchToken?: string;
  } | null>(null);

  // Check existing booking live status
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupCode, setLookupCode] = useState('');
  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  // Guest review submission state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revDish, setRevDish] = useState(menuItems[0]?.name || 'Chicken Biryani');
  const [revComment, setRevComment] = useState('');
  const [revWebsite, setRevWebsite] = useState('');
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revError, setRevError] = useState<string | null>(null);
  const [revSubmitted, setRevSubmitted] = useState(false);

  // Initial HTTP fetch whenever reservationDate changes
  useEffect(() => {
    let active = true;
    setLoadingAvailability(true);
    api
      .getReservationAvailability(reservationDate)
      .then((data) => {
        if (active) setAvailability(data);
      })
      .catch(() => {
        // Real-time socket or form validation will still guard submissions
      })
      .finally(() => {
        if (active) setLoadingAvailability(false);
      });
    return () => {
      active = false;
    };
  }, [reservationDate]);

  const watchBooking = useMemo(
    () =>
      confirmed?.confirmation_code && confirmed?.watchToken
        ? { code: confirmed.confirmation_code, watchToken: confirmed.watchToken }
        : null,
    [confirmed?.confirmation_code, confirmed?.watchToken]
  );

  const handleAvailabilityPush = useCallback(
    (next: DateSlotAvailability) => {
      if (next.date === reservationDate) {
        setAvailability(next);
      }
    },
    [reservationDate]
  );

  const handleBookingStatusPush = useCallback((booking: PublicBookingStatus) => {
    setConfirmed((prev) => {
      if (!prev || prev.confirmation_code !== booking.confirmation_code) return prev;
      return {
        ...prev,
        status: booking.status,
        reservation_date: booking.reservation_date,
        reservation_time: booking.reservation_time,
        guest_count: booking.guest_count,
      };
    });
  }, []);

  const handleBookingDeletedPush = useCallback((code: string) => {
    setConfirmed((prev) => {
      if (!prev || prev.confirmation_code !== code) return prev;
      return { ...prev, status: 'cancelled' };
    });
  }, []);

  useReservationRealtime({
    date: reservationDate,
    watchBooking,
    onAvailability: handleAvailabilityPush,
    onBookingStatus: handleBookingStatusPush,
    onBookingDeleted: handleBookingDeletedPush,
  });

  const selectedSlotInfo = availability?.slots?.[reservationTime];
  const slotCapacityCheck = canAccommodateParty(selectedSlotInfo, Number(guestCount) || 1);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await api.submitReservation({
        customer_name: customerName,
        phone,
        email: email.trim() || undefined,
        reservation_date: reservationDate,
        reservation_time: reservationTime,
        guest_count: Number(guestCount),
        special_requests: specialRequests.trim() || undefined,
        website: websiteHoneypot,
      });
      setConfirmed({
        ...res.reservation,
        watchToken: res.watchToken,
      });
      setCustomerName('');
      setPhone('');
      setEmail('');
      setSpecialRequests('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit reservation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLookupBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupBusy(true);
    try {
      const res = await api.checkBookingStatus(lookupCode, lookupPhone);
      setConfirmed(res.booking);
      setLookupOpen(false);
      setLookupCode('');
      setLookupPhone('');
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Unable to find booking.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevError(null);
    setRevSubmitting(true);
    try {
      await api.submitReview({
        customer_name: revName,
        rating: revRating,
        dish_or_visit: revDish,
        comment: revComment,
        website: revWebsite,
      });
      setRevSubmitted(true);
      setRevName('');
      setRevComment('');
    } catch (err) {
      setRevError(err instanceof Error ? err.message : 'Unable to submit your review.');
    } finally {
      setRevSubmitting(false);
    }
  };

  const whatsappDigits = (settings?.whatsapp_number || '+919811048927').replace(/[^\d]/g, '');

  return (
    <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-14 md:py-20">
      <div className="max-w-2xl mb-12">
        <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold mb-2">
          Reservations &amp; Location
        </p>
        <h1 className="font-serif text-4xl md:text-6xl font-semibold text-[#291B17] leading-[1.06]">
          Reserve Your Table
        </h1>
        <p className="mt-4 text-sm md:text-base text-[#291B17]/75 leading-relaxed">
          Book an intimate dining table with real-time seat availability or contact our concierge for private Mughlai feasts and bespoke handi pre-orders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        {/* Left: Reservation Form */}
        <div className="lg:col-span-6 border border-[#291B17]/15 bg-[#F6EEDC]/55 p-6 md:p-10">
          {!reservationsOpen ? (
            <div className="space-y-4 py-6">
              <p className="text-xs tracking-[0.2em] uppercase text-[#641D26] font-semibold">
                Reservations Paused Online
              </p>
              <h2 className="font-serif text-3xl font-semibold text-[#291B17]">
                Book Directly With Our Concierge
              </h2>
              <p className="text-sm text-[#291B17]/80 leading-relaxed">
                Online table requests are currently paused by management. Please call or message our dining concierge directly for same-day seating.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <a
                  href={`tel:${(settings?.phone || '+911148927100').replace(/\s+/g, '')}`}
                  className="px-5 py-2.5 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.16em] uppercase"
                >
                  Call {settings?.phone || '+91 11 4892 7100'}
                </a>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-5 py-2.5 border border-[#291B17] text-xs font-semibold tracking-[0.16em] uppercase text-[#291B17]"
                >
                  WhatsApp Concierge
                </a>
              </div>
            </div>
          ) : confirmed ? (
            <div data-testid="reservation-confirmation" className="space-y-6 py-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="inline-flex items-center justify-center w-12 h-12 bg-[#641D26] text-[#FFF8E9]">
                  <CalendarCheck className="w-6 h-6" />
                </div>
                <span
                  data-testid="live-booking-status"
                  className={`px-3.5 py-1.5 border text-xs font-semibold tracking-[0.12em] uppercase ${
                    BOOKING_STATUS_LABEL[confirmed.status].style
                  }`}
                >
                  {BOOKING_STATUS_LABEL[confirmed.status].label}
                </span>
              </div>

              <div className="space-y-2">
                <p className="text-xs tracking-[0.2em] uppercase text-[#641D26] font-semibold">
                  {confirmed.status === 'confirmed'
                    ? 'Table Confirmed'
                    : confirmed.status === 'rejected' || confirmed.status === 'cancelled'
                    ? 'Reservation Update'
                    : 'Reservation Request Received'}
                </p>
                <h2 className="font-serif text-3xl font-semibold text-[#291B17]">
                  {confirmed.status === 'confirmed'
                    ? 'Your Table Is Ready For You'
                    : 'We Look Forward to Welcoming You'}
                </h2>
                <p className="text-sm text-[#291B17]/80 leading-relaxed">
                  {BOOKING_STATUS_LABEL[confirmed.status].hint}
                </p>
              </div>

              <div className="border-y border-[#291B17]/15 py-4 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-xs text-[#291B17]/60 block">Reference Code</span>
                  <span className="font-mono font-semibold text-[#641D26] tabular-nums">
                    {confirmed.confirmation_code}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#291B17]/60 block">Party Size</span>
                  <span className="font-medium text-[#291B17] tabular-nums">
                    {confirmed.guest_count} Guests
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#291B17]/60 block">Date</span>
                  <span className="font-medium text-[#291B17] tabular-nums">
                    {confirmed.reservation_date}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-[#291B17]/60 block">Time</span>
                  <span className="font-medium text-[#291B17] tabular-nums">
                    {confirmed.reservation_time}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmed(null)}
                className="px-6 py-3 border border-[#291B17] text-xs font-semibold tracking-[0.18em] uppercase text-[#291B17] hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
              >
                Make Another Reservation
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="font-serif text-2xl font-semibold text-[#291B17]">
                  Table Booking Details
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setLookupError(null);
                    setLookupOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#641D26] underline underline-offset-4 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{lookupOpen ? 'Hide Status Check' : 'Check Existing Booking'}</span>
                </button>
              </div>

              {lookupOpen && (
                <div className="border border-[#291B17]/20 bg-[#FFF8E9] p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#291B17]">
                    Live Reservation Status Lookup
                  </p>
                  {lookupError && (
                    <p className="text-xs text-[#641D26] font-medium">{lookupError}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={lookupCode}
                      onChange={(e) => setLookupCode(e.target.value)}
                      placeholder="Ref code (e.g. AH-4821)"
                      aria-label="Booking reference code"
                      className="px-3 py-2 border border-[#291B17]/20 bg-white text-sm text-[#291B17] font-mono"
                    />
                    <input
                      type="tel"
                      value={lookupPhone}
                      onChange={(e) => setLookupPhone(e.target.value)}
                      placeholder="Phone or last 4 digits"
                      aria-label="Booking phone number"
                      className="px-3 py-2 border border-[#291B17]/20 bg-white text-sm text-[#291B17]"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={lookupBusy}
                    onClick={(e) => void handleLookupBooking(e)}
                    className="px-4 py-2 bg-[#291B17] text-[#FFF8E9] text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer disabled:opacity-60"
                  >
                    {lookupBusy ? 'Checking...' : 'Track Live Status'}
                  </button>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="border border-[#641D26] bg-[#641D26]/8 px-4 py-3 text-sm text-[#641D26]"
                >
                  {error}
                </div>
              )}

              {/* Honeypot field hidden from human users */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="res-website">Website</label>
                <input
                  id="res-website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label
                    htmlFor="res-name"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Full Name *
                  </label>
                  <input
                    id="res-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Ayesha Siddiqui"
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="res-phone"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Phone Number *
                  </label>
                  <input
                    id="res-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98110 48927"
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="res-email"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                >
                  Email Address (Optional)
                </label>
                <input
                  id="res-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label
                    htmlFor="res-date"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Date *
                  </label>
                  <input
                    id="res-date"
                    type="date"
                    required
                    min={todayStr}
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] tabular-nums focus:outline-none focus:border-[#641D26]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="res-time"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Time *
                  </label>
                  <select
                    id="res-time"
                    value={reservationTime}
                    onChange={(e) => setReservationTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] tabular-nums focus:outline-none focus:border-[#641D26]"
                  >
                    {RESERVATION_TIME_SLOTS.map((slot) => {
                      const info = availability?.slots?.[slot];
                      const capOk = canAccommodateParty(info, Number(guestCount) || 1).ok;
                      const suffix = info
                        ? info.isAvailable
                          ? ` (${info.remainingSeats} seats)`
                          : ' (Full)'
                        : '';
                      return (
                        <option key={slot} value={slot} disabled={!capOk}>
                          {slot}
                          {suffix}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="res-guests"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Guests *
                  </label>
                  <input
                    id="res-guests"
                    type="number"
                    min={1}
                    max={20}
                    required
                    value={guestCount}
                    onChange={(e) => setGuestCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] tabular-nums focus:outline-none focus:border-[#641D26]"
                  />
                </div>
              </div>

              {/* Real-time seat availability selector grid */}
              <div
                data-testid="live-slot-availability"
                className="border border-[#291B17]/15 bg-[#FFF8E9]/85 p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold uppercase tracking-[0.14em] text-[#291B17]">
                    Seating Availability · {reservationDate}
                  </span>
                  {loadingAvailability ? (
                    <span className="text-[#291B17]/55">Checking...</span>
                  ) : selectedSlotInfo ? (
                    <span
                      data-testid="selected-slot-seats"
                      className={`font-mono font-semibold tabular-nums ${
                        slotCapacityCheck.ok ? 'text-emerald-800' : 'text-[#641D26]'
                      }`}
                    >
                      {selectedSlotInfo.remainingSeats} / {selectedSlotInfo.maxSeats} seats open at {reservationTime}
                    </span>
                  ) : null}
                </div>

                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {RESERVATION_TIME_SLOTS.map((slot) => {
                    const info = availability?.slots?.[slot];
                    const capCheck = canAccommodateParty(info, Number(guestCount) || 1);
                    const selected = reservationTime === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={!capCheck.ok}
                        onClick={() => setReservationTime(slot)}
                        className={`px-2 py-1.5 border text-center transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          selected
                            ? 'bg-[#641D26] border-[#641D26] text-[#FFF8E9]'
                            : 'bg-white border-[#291B17]/15 text-[#291B17] hover:border-[#641D26]'
                        }`}
                      >
                        <span className="block font-mono text-xs font-semibold tabular-nums">
                          {slot}
                        </span>
                        <span
                          className={`block text-[10px] font-mono tabular-nums ${
                            selected ? 'text-[#FFF8E9]/85' : 'text-[#291B17]/60'
                          }`}
                        >
                          {info ? (info.isAvailable ? `${info.remainingSeats}s` : 'Full') : '...'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {!slotCapacityCheck.ok && slotCapacityCheck.reason && (
                  <p className="text-xs font-medium text-[#641D26]">{slotCapacityCheck.reason}</p>
                )}
              </div>

              <div>
                <label
                  htmlFor="res-requests"
                  className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                >
                  Special Requests (Optional)
                </label>
                <textarea
                  id="res-requests"
                  rows={3}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  placeholder="Dietary preferences, celebration notes, or dum handi pre-orders..."
                  className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !slotCapacityCheck.ok}
                className="w-full py-3.5 bg-[#641D26] text-[#FFF8E9] text-xs font-semibold tracking-[0.2em] uppercase hover:bg-[#291B17] transition-colors disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting Request...' : 'Request Table Reservation'}
              </button>
            </form>
          )}
        </div>

        {/* Right: Contact Info + Google Maps */}
        <div className="lg:col-span-6 space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-b border-[#291B17]/15 pb-8">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#641D26] font-semibold">
                <MapPin className="w-4 h-4" />
                <span>Address</span>
              </div>
              <p className="text-sm text-[#291B17]/85 leading-relaxed">
                {settings?.address ||
                  'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#641D26] font-semibold">
                <Clock className="w-4 h-4" />
                <span>Opening Hours</span>
              </div>
              <p className="text-sm text-[#291B17]/85 leading-relaxed">
                {settings?.opening_hours ||
                  'Tuesday – Sunday · 12:30 PM – 3:30 PM & 6:30 PM – 11:30 PM'}
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#641D26] font-semibold">
                <Phone className="w-4 h-4" />
                <span>Telephone</span>
              </div>
              <a
                href={`tel:${(settings?.phone || '+911148927100').replace(/\s+/g, '')}`}
                className="text-sm font-medium text-[#291B17] hover:text-[#641D26] transition-colors"
              >
                {settings?.phone || '+91 11 4892 7100'}
              </a>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs tracking-[0.16em] uppercase text-[#641D26] font-semibold">
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Concierge</span>
              </div>
              <a
                href={`https://wa.me/${whatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-sm font-medium text-[#291B17] hover:text-[#641D26] transition-colors underline underline-offset-4"
              >
                {settings?.whatsapp_number || '+91 98110 48927'}
              </a>
            </div>
          </div>

          <RestaurantMap
            restaurantName={settings?.restaurant_name || 'Alauddin Hotel'}
            address={
              settings?.address ||
              'SH 33, Nagla Emliya, Hathras-204101, Uttar Pradesh'
            }
            latitude={settings?.latitude ?? 27.595}
            longitude={settings?.longitude ?? 78.051}
          />
        </div>
      </div>

      {/* Guest Review Submission Section */}
      <section className="mt-16 pt-14 border-t border-[#291B17]/15">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs tracking-[0.22em] uppercase text-[#641D26] font-semibold">
              Guest Impressions
            </p>
            <h2 className="font-serif text-3xl md:text-4xl font-semibold text-[#291B17] leading-tight">
              Share Your Dining Experience
            </h2>
            <p className="text-sm text-[#291B17]/75 leading-relaxed">
              Your feedback goes directly to the Alauddin Hotel desk. Approved reviews are featured in our dining impressions on the home page.
            </p>
          </div>

          <div className="lg:col-span-7 border border-[#291B17]/15 bg-[#F6EEDC]/45 p-6 md:p-8">
            {revSubmitted ? (
              <div data-testid="review-confirmation" className="space-y-4 py-3">
                <div className="inline-flex items-center justify-center w-11 h-11 bg-[#641D26] text-[#FFF8E9]">
                  <MessageSquarePlus className="w-5 h-5" />
                </div>
                <h3 className="font-serif text-2xl font-semibold text-[#291B17]">
                  Submitted for Review
                </h3>
                <p className="text-sm text-[#291B17]/80">
                  Submitted for review. Thank you for dining with Alauddin Hotel.
                </p>
                <button
                  type="button"
                  onClick={() => setRevSubmitted(false)}
                  className="px-5 py-2.5 border border-[#291B17] text-xs font-semibold tracking-[0.16em] uppercase text-[#291B17] hover:bg-[#641D26] hover:text-[#FFF8E9] hover:border-[#641D26] transition-colors cursor-pointer"
                >
                  Write Another Review
                </button>
              </div>
            ) : (
              <form onSubmit={handleReviewSubmit} className="space-y-4" noValidate>
                {revError && (
                  <div
                    role="alert"
                    className="border border-[#641D26] bg-[#641D26]/10 px-4 py-2.5 text-sm text-[#641D26]"
                  >
                    {revError}
                  </div>
                )}

                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="rev-website">Website</label>
                  <input
                    id="rev-website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={revWebsite}
                    onChange={(e) => setRevWebsite(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="rev-name"
                      className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                    >
                      Your Name *
                    </label>
                    <input
                      id="rev-name"
                      type="text"
                      required
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      placeholder="e.g. Imran Khan"
                      className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="rev-dish"
                      className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                    >
                      Dish or Occasion *
                    </label>
                    <input
                      id="rev-dish"
                      type="text"
                      required
                      value={revDish}
                      onChange={(e) => setRevDish(e.target.value)}
                      placeholder="e.g. Chicken Biryani"
                      className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5">
                    Rating *
                  </span>
                  <div className="inline-flex items-center gap-1.5" role="group" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setRevRating(starVal)}
                        aria-label={`${starVal} star${starVal === 1 ? '' : 's'}`}
                        aria-pressed={revRating === starVal}
                        className="p-1.5 border border-[#291B17]/15 bg-[#FFF8E9] hover:border-[#641D26] cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            starVal <= revRating
                              ? 'fill-amber-500 text-amber-500'
                              : 'text-[#291B17]/25'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="ml-2 text-xs font-mono text-[#291B17]/70 tabular-nums">
                      {revRating} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="rev-comment"
                    className="block text-xs tracking-[0.14em] uppercase font-semibold text-[#291B17]/80 mb-1.5"
                  >
                    Your Impressions *
                  </label>
                  <textarea
                    id="rev-comment"
                    rows={3}
                    required
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Tell us about the flavours, aroma, and hospitality..."
                    className="w-full px-3.5 py-2.5 bg-[#FFF8E9] border border-[#291B17]/20 text-sm text-[#291B17] focus:outline-none focus:border-[#641D26]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={revSubmitting}
                  className="px-7 py-3 bg-[#141212] text-[#FFF8E9] text-xs font-semibold tracking-[0.18em] uppercase hover:bg-[#641D26] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {revSubmitting ? 'Submitting...' : 'Submit Guest Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

import type {
  DateSlotAvailability,
  ReservationStatus,
  SlotAvailabilityItem,
} from '../types/restaurant';

export const RESERVATION_TIME_SLOTS = [
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '18:30',
  '19:00',
  '19:30',
  '20:00',
  '20:30',
  '21:00',
  '21:30',
  '22:00',
] as const;

export const MAX_SEATS_PER_SLOT = 40;
export const MAX_TABLES_PER_SLOT = 10;

const ACTIVE_STATUSES = new Set<ReservationStatus>(['pending', 'confirmed']);

export interface SlotOccupancyRow {
  reservation_time: string;
  guest_count: number;
  status: ReservationStatus;
}

export function isActiveReservationStatus(status: ReservationStatus): boolean {
  return ACTIVE_STATUSES.has(status);
}

export function isValidReservationDateString(dateStr: string, now = new Date()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return false;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const maxFuture = new Date(today);
  maxFuture.setDate(maxFuture.getDate() + 180);
  return parsed >= today && parsed <= maxFuture;
}

export function computeDateSlotAvailability(
  date: string,
  rows: SlotOccupancyRow[],
  maxSeatsPerSlot = MAX_SEATS_PER_SLOT,
  maxTablesPerSlot = MAX_TABLES_PER_SLOT
): DateSlotAvailability {
  const byTime = new Map<string, { seats: number; tables: number }>();

  for (const time of RESERVATION_TIME_SLOTS) {
    byTime.set(time, { seats: 0, tables: 0 });
  }

  for (const row of rows) {
    if (!isActiveReservationStatus(row.status)) continue;
    const current = byTime.get(row.reservation_time) ?? { seats: 0, tables: 0 };
    current.seats += Math.max(0, Number(row.guest_count) || 0);
    current.tables += 1;
    byTime.set(row.reservation_time, current);
  }

  const slots: Record<string, SlotAvailabilityItem> = {};
  let totalBookedSeats = 0;
  let totalRemainingSeats = 0;

  const sortedTimes = Array.from(byTime.keys()).sort();
  for (const time of sortedTimes) {
    const usage = byTime.get(time) ?? { seats: 0, tables: 0 };
    const remainingSeats = Math.max(0, maxSeatsPerSlot - usage.seats);
    const remainingTables = Math.max(0, maxTablesPerSlot - usage.tables);
    const item: SlotAvailabilityItem = {
      time,
      bookedSeats: usage.seats,
      remainingSeats,
      maxSeats: maxSeatsPerSlot,
      bookedTables: usage.tables,
      remainingTables,
      maxTables: maxTablesPerSlot,
      isAvailable: remainingSeats > 0 && remainingTables > 0,
    };
    slots[time] = item;
    if (RESERVATION_TIME_SLOTS.includes(time as (typeof RESERVATION_TIME_SLOTS)[number])) {
      totalBookedSeats += usage.seats;
      totalRemainingSeats += remainingSeats;
    }
  }

  return {
    date,
    slots,
    totalBookedSeats,
    totalRemainingSeats,
    updatedAt: new Date().toISOString(),
  };
}

export function canAccommodateParty(
  slot: Pick<SlotAvailabilityItem, 'remainingSeats' | 'remainingTables'> | undefined,
  guestCount: number
): { ok: boolean; reason?: string } {
  if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 20) {
    return { ok: false, reason: 'Guest count must be between 1 and 20.' };
  }
  if (!slot) {
    return { ok: true };
  }
  if (slot.remainingTables <= 0 || slot.remainingSeats <= 0) {
    return {
      ok: false,
      reason: 'This dining time slot is completely full. Please choose another available time.',
    };
  }
  if (guestCount > slot.remainingSeats) {
    return {
      ok: false,
      reason: `Only ${slot.remainingSeats} seat${slot.remainingSeats === 1 ? '' : 's'} remain for this slot. Please reduce party size or choose another time.`,
    };
  }
  return { ok: true };
}

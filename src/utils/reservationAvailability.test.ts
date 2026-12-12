import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccommodateParty,
  computeDateSlotAvailability,
  isValidReservationDateString,
  MAX_SEATS_PER_SLOT,
  MAX_TABLES_PER_SLOT,
  RESERVATION_TIME_SLOTS,
} from './reservationAvailability';

test('computeDateSlotAvailability counts only pending and confirmed bookings', () => {
  const result = computeDateSlotAvailability('2026-12-20', [
    { reservation_time: '19:30', guest_count: 4, status: 'pending' },
    { reservation_time: '19:30', guest_count: 6, status: 'confirmed' },
    { reservation_time: '19:30', guest_count: 8, status: 'cancelled' },
    { reservation_time: '19:30', guest_count: 5, status: 'rejected' },
  ]);

  assert.equal(result.date, '2026-12-20');
  const slot1930 = result.slots['19:30'];
  assert.equal(slot1930.bookedSeats, 10);
  assert.equal(slot1930.remainingSeats, MAX_SEATS_PER_SLOT - 10);
  assert.equal(slot1930.bookedTables, 2);
  assert.equal(slot1930.remainingTables, MAX_TABLES_PER_SLOT - 2);
  assert.equal(slot1930.isAvailable, true);
  assert.equal(Object.keys(result.slots).length, RESERVATION_TIME_SLOTS.length);
});

test('canAccommodateParty blocks bookings exceeding remaining seats or tables', () => {
  const fullSlot = { remainingSeats: 0, remainingTables: 2 };
  assert.equal(canAccommodateParty(fullSlot, 2).ok, false);

  const partialSlot = { remainingSeats: 3, remainingTables: 1 };
  assert.equal(canAccommodateParty(partialSlot, 3).ok, true);
  assert.equal(canAccommodateParty(partialSlot, 4).ok, false);
  assert.match(canAccommodateParty(partialSlot, 4).reason || '', /Only 3 seats remain/);

  const noTablesSlot = { remainingSeats: 12, remainingTables: 0 };
  assert.equal(canAccommodateParty(noTablesSlot, 2).ok, false);
});

test('isValidReservationDateString enforces today through +180 days window', () => {
  const refNow = new Date('2026-12-12T10:00:00Z');
  assert.equal(isValidReservationDateString('2026-12-12', refNow), true);
  assert.equal(isValidReservationDateString('2026-12-11', refNow), false);
  assert.equal(isValidReservationDateString('2027-02-01', refNow), true);
  assert.equal(isValidReservationDateString('2028-01-01', refNow), false);
  assert.equal(isValidReservationDateString('invalid-date', refNow), false);
});

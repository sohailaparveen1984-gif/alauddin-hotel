import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { api } from './api';
import { ensureBackendMode, getBackendMode, setBackendMode } from './backendMode';
import {
  netlifyFallbackApi,
  resetNetlifyFallbackStoreForTests,
} from './netlifyFallbackStore';

function getFutureDateIso(daysAhead = 5): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

describe('backendMode detection', () => {
  beforeEach(() => {
    setBackendMode('unknown');
  });

  it('detects real Express backend when /api/health returns application/json { ok: true }', async () => {
    const fakeFetch = async () =>
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });

    const mode = await ensureBackendMode(fakeFetch as typeof fetch);
    assert.equal(mode, 'server');
    assert.equal(getBackendMode(), 'server');
  });

  it('switches to static mode when /api/health returns Netlify 404 marker', async () => {
    const fakeFetch = async () =>
      new Response(JSON.stringify({ staticMode: true }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      });

    const mode = await ensureBackendMode(fakeFetch as typeof fetch);
    assert.equal(mode, 'static');
    assert.equal(getBackendMode(), 'static');
  });

  it('switches to static mode when SPA fallback returns 200 text/html for /api/health', async () => {
    const fakeFetch = async () =>
      new Response('<!doctype html><html><body>SPA</body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });

    const mode = await ensureBackendMode(fakeFetch as typeof fetch);
    assert.equal(mode, 'static');
    assert.equal(getBackendMode(), 'static');
  });

  it('switches to static mode when /api/health throws a network error', async () => {
    const fakeFetch = async () => {
      throw new TypeError('Failed to fetch');
    };

    const mode = await ensureBackendMode(fakeFetch as typeof fetch);
    assert.equal(mode, 'static');
  });
});

describe('netlifyFallbackApi static deployment store', () => {
  beforeEach(() => {
    resetNetlifyFallbackStoreForTests();
  });

  it('provides settings, public config, and all 4 signature chicken dishes for the conveyor belt', () => {
    const settings = netlifyFallbackApi.getSettings();
    assert.equal(settings.restaurant_name, 'Alauddin Hotel');
    assert.match(settings.address, /Hathras/i);

    const cfg = netlifyFallbackApi.getPublicConfig();
    assert.equal(cfg.onlineReservationsEnabled, true);
    assert.equal(cfg.conveyorAutoPlay, true);

    const menu = netlifyFallbackApi.getPublicMenu();
    assert.equal(menu.categories.length, 4);
    assert.equal(menu.items.length, 4);
    assert.deepEqual(
      menu.items.map((item) => item.name),
      ['Chicken Biryani', 'Chicken Korma', 'Chicken Tikka', 'Chicken Changezi']
    );
  });

  it('authenticates Admin Desk credentials and manages password changes safely', () => {
    assert.throws(
      () => netlifyFallbackApi.deskLogin('wrong user', 'raza1234'),
      /Invalid Name or Admin Desk Password/i
    );
    assert.throws(
      () => netlifyFallbackApi.deskLogin('alauddin hotel', 'wrongpass'),
      /Invalid Name or Admin Desk Password/i
    );

    const session = netlifyFallbackApi.deskLogin('  Alauddin   Hotel ', 'raza1234');
    assert.ok(session.token.startsWith('static-admin-token-'));
    assert.equal(session.admin.role, 'admin');

    const checked = netlifyFallbackApi.checkSession(session.token);
    assert.equal(checked.admin.email, session.admin.email);

    netlifyFallbackApi.changeAdminPassword(session.token, 'raza1234', 'NewSecretPass99');
    assert.throws(() => netlifyFallbackApi.deskLogin('alauddin hotel', 'raza1234'));
    const session2 = netlifyFallbackApi.deskLogin('alauddin hotel', 'NewSecretPass99');
    assert.ok(session2.token);
  });

  it('creates reservations, enforces 40-seat slot capacity, and handles admin confirmation/deletion', () => {
    const date = getFutureDateIso(7);
    const created = netlifyFallbackApi.submitReservation({
      customer_name: 'Aarav Sharma',
      phone: '+91 98765 43210',
      email: 'aarav@example.com',
      reservation_date: date,
      reservation_time: '19:30',
      guest_count: 12,
      special_requests: 'Corner table near window',
    });

    assert.match(created.reservation.confirmation_code, /^AH-\d{4}$/);
    assert.equal(created.reservation.status, 'pending');

    const lookup = netlifyFallbackApi.checkBookingStatus(
      created.reservation.confirmation_code,
      '43210'
    );
    assert.equal(lookup.booking.guest_count, 12);
    assert.equal(lookup.booking.status, 'pending');

    const avail = netlifyFallbackApi.getReservationAvailability(date);
    assert.equal(avail.slots['19:30'].bookedSeats, 12);
    assert.equal(avail.slots['19:30'].remainingSeats, 28);

    // Filling remaining capacity beyond 40 fails cleanly
    netlifyFallbackApi.submitReservation({
      customer_name: 'Group Two',
      phone: '+91 98111 22231',
      reservation_date: date,
      reservation_time: '19:30',
      guest_count: 15,
    });
    assert.throws(
      () =>
        netlifyFallbackApi.submitReservation({
          customer_name: 'Group Three',
          phone: '+91 98111 22233',
          reservation_date: date,
          reservation_time: '19:30',
          guest_count: 15,
        }),
      /13 seat|remaining|fully booked/i
    );

    const admin = netlifyFallbackApi.deskLogin('alauddin hotel', 'raza1234');
    const updated = netlifyFallbackApi.updateReservationStatus(
      admin.token,
      created.reservation.id,
      'confirmed'
    );
    assert.equal(updated.status, 'confirmed');

    const lookupAfter = netlifyFallbackApi.checkBookingStatus(
      created.reservation.confirmation_code,
      '43210'
    );
    assert.equal(lookupAfter.booking.status, 'confirmed');

    netlifyFallbackApi.deleteReservation(admin.token, created.reservation.id);
    const availAfterDelete = netlifyFallbackApi.getReservationAvailability(date);
    assert.equal(availAfterDelete.slots['19:30'].bookedSeats, 15);
  });

  it('creates public orders with promo codes and tax calculation', () => {
    const admin = netlifyFallbackApi.deskLogin('alauddin hotel', 'raza1234');
    const today = new Date().toISOString().slice(0, 10);
    const future = getFutureDateIso(30);
    netlifyFallbackApi.createAdminOffer(admin.token, {
      title: 'Royal Feast',
      code: 'ROYAL20',
      description: 'Flat 20% off royal Mughlai orders',
      discountPercent: 20,
      minOrder: 500,
      startDate: today,
      endDate: future,
      isActive: true,
    });

    const { order } = netlifyFallbackApi.submitPublicOrder({
      customer_name: 'Zaid Khan',
      phone: '+91 99887 76655',
      dining_mode: 'Dine-In',
      table_or_address: 'Table 4',
      payment_method: 'UPI',
      coupon_code: 'ROYAL20',
      items: [{ menu_item_id: 'dish-chicken-biryani', quantity: 2 }],
    });

    assert.equal(order.subtotal, 1780);
    assert.equal(order.discountCode, 'ROYAL20');
    assert.equal(order.discount, 356);
    assert.ok(order.total > 1400);
  });
});

describe('api client 404 & Netlify fallback resilience', () => {
  beforeEach(() => {
    setBackendMode('unknown');
    resetNetlifyFallbackStoreForTests();
  });

  it('resolves full menu when /api/* returns HTTP 200 { staticMode: true } (Netlify redirect)', async () => {
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ staticMode: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    try {
      const menu = await api.getPublicMenu();
      assert.equal(getBackendMode(), 'static');
      assert.equal(menu.categories.length, 4);
      assert.equal(menu.items.length, 4);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('falls back cleanly on bare 404 JSON response without server error payload (never throws Request failed (404))', async () => {
    const origFetch = globalThis.fetch;
    setBackendMode('server');
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ message: 'Not found' }), {
        status: 404,
        headers: { 'content-type': 'application/json' },
      })) as typeof fetch;

    try {
      const menu = await api.getPublicMenu();
      assert.equal(getBackendMode(), 'static');
      assert.equal(menu.items.length, 4);
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('preserves real Express 404 business errors containing { error: string }', async () => {
    const origFetch = globalThis.fetch;
    setBackendMode('server');
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: 'No matching reservation found for that reference code and phone number.',
        }),
        {
          status: 404,
          headers: { 'content-type': 'application/json' },
        }
      )) as typeof fetch;

    try {
      await assert.rejects(
        () => api.checkBookingStatus('AH-9999', '1234'),
        /No matching reservation found/
      );
      assert.equal(getBackendMode(), 'server');
    } finally {
      globalThis.fetch = origFetch;
    }
  });
});


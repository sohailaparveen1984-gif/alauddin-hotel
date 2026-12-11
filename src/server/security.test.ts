import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  detectImageMagicMime,
  hashPassword,
  signSessionToken,
  SlidingWindowRateLimiter,
  verifyPassword,
  verifySessionToken,
} from './security';
import { createApp } from './app';

test('scrypt password hashing verifies matching password and rejects wrong one', () => {
  const hash = hashPassword('RoyalMughlai#2026');
  assert.equal(verifyPassword('RoyalMughlai#2026', hash), true);
  assert.equal(verifyPassword('WrongPasscode', hash), false);
});

test('HMAC session token rejects tampering and expiration', () => {
  const secret = 'test-secret-key-at-least-16-chars';
  const now = 1_700_000_000_000;
  const { token } = signSessionToken(
    { id: 'admin-1', email: 'admin@alauddinhotel.in', role: 'admin' },
    secret,
    now
  );

  const valid = verifySessionToken(token, secret, now + 1000);
  assert.equal(valid?.role, 'admin');

  const tampered = `${token.slice(0, -3)}xxx`;
  assert.equal(verifySessionToken(tampered, secret, now + 1000), null);

  const expired = verifySessionToken(token, secret, now + 3 * 60 * 60 * 1000);
  assert.equal(expired, null);
});

test('detectImageMagicMime validates actual JPEG/PNG/WebP headers and blocks SVG/HTML', () => {
  assert.equal(detectImageMagicMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
  assert.equal(detectImageMagicMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])), 'image/png');
  assert.equal(detectImageMagicMime(Buffer.from('<svg onload=alert(1)>')), null);
});

test('SlidingWindowRateLimiter enforces request ceiling', () => {
  const limiter = new SlidingWindowRateLimiter(2, 60_000);
  const now = 100_000;
  assert.equal(limiter.consume('ip1', now).allowed, true);
  assert.equal(limiter.consume('ip1', now + 10).allowed, true);
  assert.equal(limiter.consume('ip1', now + 20).allowed, false);
  assert.equal(limiter.consume('ip1', now + 61_000).allowed, true);
});

test('Security API penetration suite enforces authentication, authorization, and validation', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Unauthenticated visitor cannot read customer reservations
    const r1 = await fetch(`${baseUrl}/api/admin/reservations`);
    assert.equal(r1.status, 401);

    // 2. Unauthenticated visitor cannot modify menu prices
    const r2 = await fetch(`${baseUrl}/api/admin/menu/dish-chicken-biryani`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category_id: 'cat-chicken-biryani',
        name: 'Hacked Price',
        description: 'Free dish',
        price: 1,
      }),
    });
    assert.equal(r2.status, 401);

    // 3. Unauthenticated visitor cannot delete a reservation
    const r3 = await fetch(`${baseUrl}/api/admin/reservations/some-id`, {
      method: 'DELETE',
    });
    assert.equal(r3.status, 401);

    // 4. Unauthenticated visitor cannot upload files
    const r4 = await fetch(`${baseUrl}/api/admin/upload`, {
      method: 'POST',
    });
    assert.equal(r4.status, 401);

    // 5. Forged bearer token is rejected
    const r5 = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: 'Bearer forged.token' },
    });
    assert.equal(r5.status, 401);

    // 6. Public menu endpoint returns only the 4 curated dishes with pinned photos and no PII
    const r6 = await fetch(`${baseUrl}/api/menu`);
    assert.equal(r6.status, 200);
    const menuData = (await r6.json()) as {
      categories: Array<{ name: string }>;
      items: Array<{ name: string; image_url: string }>;
    };
    assert.equal(menuData.categories.length, 4);
    assert.equal(menuData.items.length, 4);
    const expectedImages: Record<string, string> = {
      'Chicken Biryani': '/assets/aistudio/image_d676ed30.webp',
      'Chicken Korma': '/assets/aistudio/image_10b450ca.webp',
      'Chicken Tikka': '/assets/aistudio/image_a6c50878.webp',
      'Chicken Changezi': '/assets/aistudio/image_550c91d2.webp',
    };
    for (const item of menuData.items) {
      assert.equal(item.image_url, expectedImages[item.name]);
    }

    // 7. Malicious / invalid reservation submission is rejected
    const r7 = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'A',
        phone: 'not-a-phone',
        reservation_date: '2019-01-01',
        reservation_time: '99:99',
        guest_count: 99,
      }),
    });
    assert.equal(r7.status, 400);

    // 8. Honeypot bot reservation submission is rejected
    const future = new Date();
    future.setDate(future.getDate() + 3);
    const r8 = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Bot Tester',
        phone: '+91 98111 22233',
        reservation_date: future.toISOString().slice(0, 10),
        reservation_time: '20:00',
        guest_count: 2,
        website: 'http://spam.example',
      }),
    });
    assert.equal(r8.status, 400);

    // 9. Security headers are present
    assert.equal(r6.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r6.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');

    // 10. Desk login endpoint validates credentials and returns Bearer token for admin endpoints
    process.env.ADMIN_DESK_NAME = 'alauddin hotel';
    process.env.ADMIN_DESK_PASSWORD = 'test-desk-secret-pass';
    try {
      const badLogin = await fetch(`${baseUrl}/api/auth/desk-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'wrong hotel', password: 'test-desk-secret-pass' }),
      });
      assert.equal(badLogin.status, 401);

      const goodLogin = await fetch(`${baseUrl}/api/auth/desk-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'Alauddin Hotel', password: 'test-desk-secret-pass' }),
      });
      assert.equal(goodLogin.status, 200);
      const session = (await goodLogin.json()) as { token: string; admin: { role: string } };
      assert.equal(session.admin.role, 'admin');
      assert.ok(session.token.includes('.'));

      const authedOverview = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      assert.equal(authedOverview.status, 200);

      const badEditRes = await fetch(`${baseUrl}/api/admin/reservations/non-existent`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ customer_name: 'Unauth' }),
      });
      assert.equal(badEditRes.status, 401);

      // 11. Unauthenticated requests to new Admin Desk endpoints return 401
      for (const path of [
        '/api/admin/orders',
        '/api/admin/customers',
        '/api/admin/offers',
        '/api/admin/gallery',
        '/api/admin/reviews',
        '/api/admin/preferences',
      ]) {
        const unauthRes = await fetch(`${baseUrl}${path}`);
        assert.equal(unauthRes.status, 401, `Expected 401 for unauthenticated GET ${path}`);
      }

      // 12. Authenticated Offer -> Public Order (server-authoritative total & coupon increment) -> Cleanup
      const today = new Date().toISOString().slice(0, 10);
      const nextWeek = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
      const code = `TEST${Date.now().toString().slice(-5)}`;
      const offerRes = await fetch(`${baseUrl}/api/admin/offers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          title: 'Security Test Offer',
          code,
          description: 'Automated server verification discount',
          discountPercent: 10,
          minOrder: 500,
          startDate: today,
          endDate: nextWeek,
          isActive: true,
        }),
      });
      assert.equal(offerRes.status, 201);
      const createdOffer = (await offerRes.json()) as { id: string; code: string };

      const badGallery = await fetch(`${baseUrl}/api/admin/gallery`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          title: 'Unsafe Link',
          caption: 'Should be rejected',
          category: 'Signature Dishes',
          imageUrl: 'javascript:alert(1)',
          isVisible: true,
          isFeatured: false,
        }),
      });
      assert.equal(badGallery.status, 400);

      const orderRes = await fetch(`${baseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: 'Test Guest',
          phone: '+91 98000 12345',
          dining_mode: 'Dine-In',
          table_or_address: 'Table 01',
          payment_method: 'UPI',
          coupon_code: code,
          items: [{ menu_item_id: 'dish-chicken-biryani', quantity: 2 }],
          total: 1, // Attempted client price tamper must be ignored by server
        }),
      });
      assert.equal(orderRes.status, 201);
      const orderPayload = (await orderRes.json()) as {
        order: { id: string; customerId: string; subtotal: number; discount: number; total: number };
      };
      assert.equal(orderPayload.order.subtotal, 1780);
      assert.equal(orderPayload.order.discount, 178);
      assert.ok(orderPayload.order.total > 1600);

      // Clean up test records so restaurant.sqlite remains clean of synthetic data
      await fetch(`${baseUrl}/api/admin/orders/${orderPayload.order.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
      await fetch(`${baseUrl}/api/admin/customers/${orderPayload.order.customerId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
      await fetch(`${baseUrl}/api/admin/offers/${createdOffer.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
    } finally {
      delete process.env.ADMIN_DESK_NAME;
      delete process.env.ADMIN_DESK_PASSWORD;
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

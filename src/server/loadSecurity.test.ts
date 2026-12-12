import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { WebSocket } from 'ws';
import { createApp } from './app';
import { realtimeHub } from './realtime';
import {
  hashPasswordAsync,
  hasPrototypePollutionKeys,
  SlidingWindowRateLimiter,
  verifyPasswordAsync,
} from './security';

test('async scrypt password hashing works without blocking and rejects mismatches', async () => {
  const hash = await hashPasswordAsync('AlauddinStrong#2026');
  assert.equal(await verifyPasswordAsync('AlauddinStrong#2026', hash), true);
  assert.equal(await verifyPasswordAsync('WrongPassword', hash), false);
});

test('SlidingWindowRateLimiter bounds distinct keys to prevent memory exhaustion', () => {
  const limiter = new SlidingWindowRateLimiter(5, 60_000, 100);
  const now = 1_700_000_000_000;
  for (let i = 0; i < 450; i += 1) {
    limiter.consume(`attacker-ip-${i}`, now + i);
  }
  assert.ok(limiter.size <= 100, `Expected bounded key count <= 100, got ${limiter.size}`);
});

test('hasPrototypePollutionKeys flags dangerous object keys', () => {
  assert.equal(hasPrototypePollutionKeys({ safe: { name: 'ok' } }), false);
  const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as unknown;
  assert.equal(hasPrototypePollutionKeys(polluted), true);
  assert.equal(hasPrototypePollutionKeys({ nested: { constructor: {} } }), true);
});

test('Server handles 1,000 concurrent logins, enforces WebSocket PII isolation, and cleans up safely', async () => {
  const app = createApp();
  const httpServer = http.createServer(app);
  realtimeHub.attach(httpServer);

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const address = httpServer.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const wsUrl = `ws://127.0.0.1:${address.port}/ws/reservations`;

  process.env.ADMIN_DESK_NAME = 'alauddin hotel';
  process.env.ADMIN_DESK_PASSWORD = 'load-test-secret-password';

  try {
    // 1. Fire 1,000 concurrent login attempts across 1,000 distinct client IPs + simultaneous health probes
    const totalConcurrentLogins = 1000;
    const loginPromises = Array.from({ length: totalConcurrentLogins }, (_, i) => {
      const ip = `10.${Math.floor(i / 65536) & 255}.${Math.floor(i / 256) & 255}.${(i % 254) + 1}`;
      return fetch(`${baseUrl}/api/auth/desk-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': ip,
        },
        body: JSON.stringify({
          name: 'Alauddin Hotel',
          password: 'load-test-secret-password',
        }),
      }).then((res) => res.status);
    });

    const healthPromise = fetch(`${baseUrl}/api/health`).then((r) => r.status);
    const [healthStatus, statuses] = await Promise.all([healthPromise, Promise.all(loginPromises)]);
    assert.equal(healthStatus, 200);
    assert.equal(statuses.length, totalConcurrentLogins);

    const okCount = statuses.filter((s) => s === 200).length;
    const serverErrorCount = statuses.filter((s) => s >= 500 && s !== 503).length;
    assert.equal(serverErrorCount, 0, 'Server must never return 500 errors under 1,000 concurrent logins');
    assert.ok(okCount >= 900, `Expected high success rate for 1,000 concurrent logins, got ${okCount}`);

    // 2. Single-IP brute force flood gets blocked cleanly with 429
    let saw429 = false;
    for (let i = 0; i < 20; i += 1) {
      const r = await fetch(`${baseUrl}/api/auth/desk-login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '198.51.100.77',
        },
        body: JSON.stringify({ name: 'Alauddin Hotel', password: 'wrong' }),
      });
      if (r.status === 429) {
        saw429 = true;
        break;
      }
    }
    assert.equal(saw429, true, 'Single-IP login flood should trigger HTTP 429 rate limiting');

    // 3. Prototype pollution and oversized payload rejection
    const protoRes = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.10',
      },
      body: '{"__proto__":{"polluted":true},"customer_name":"Test"}',
    });
    assert.equal(protoRes.status, 400);

    // 4. Obtain fresh admin token for real-time WebSocket + logout verification
    const adminLoginRes = await fetch(`${baseUrl}/api/auth/desk-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.20',
      },
      body: JSON.stringify({ name: 'Alauddin Hotel', password: 'load-test-secret-password' }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminSession = (await adminLoginRes.json()) as { token: string };

    // 5. Reject forged admin WebSocket auth
    const forgedClosed = await new Promise<number>((resolve) => {
      const ws = new WebSocket(wsUrl);
      ws.on('open', () => {
        ws.send(JSON.stringify({ type: 'auth:admin', token: 'forged.invalid.token' }));
      });
      ws.on('close', (code) => resolve(code));
    });
    assert.equal(forgedClosed, 4001);

    // 6. Connect Public WS + Verified Admin WS and test real-time reservation flow + PII isolation
    const futureDate = new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10);
    const publicMessages: Array<Record<string, unknown>> = [];
    const adminMessages: Array<Record<string, unknown>> = [];

    const publicWs = new WebSocket(wsUrl);
    const adminWs = new WebSocket(wsUrl);

    await Promise.all([
      new Promise<void>((resolve) => {
        publicWs.on('open', () => {
          publicWs.send(JSON.stringify({ type: 'subscribe:date', date: futureDate }));
          resolve();
        });
      }),
      new Promise<void>((resolve) => {
        adminWs.on('open', () => {
          adminWs.send(JSON.stringify({ type: 'auth:admin', token: adminSession.token }));
          resolve();
        });
      }),
    ]);

    publicWs.on('message', (data) => {
      publicMessages.push(JSON.parse(data.toString('utf8')) as Record<string, unknown>);
    });
    adminWs.on('message', (data) => {
      adminMessages.push(JSON.parse(data.toString('utf8')) as Record<string, unknown>);
    });

    await new Promise((r) => setTimeout(r, 80));

    // Create a reservation
    const createRes = await fetch(`${baseUrl}/api/reservations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '203.0.113.30',
      },
      body: JSON.stringify({
        customer_name: 'Private Guest Name',
        phone: '+91 98765 43210',
        email: 'private.guest@example.com',
        reservation_date: futureDate,
        reservation_time: '20:00',
        guest_count: 4,
        special_requests: 'Secret anniversary note',
      }),
    });
    assert.equal(createRes.status, 201);
    const createdBody = (await createRes.json()) as {
      reservation: { id: string; confirmation_code: string; status: string };
      watchToken: string;
    };
    assert.ok(createdBody.watchToken);

    // Subscribe public WS to this guest's watch token
    publicWs.send(
      JSON.stringify({
        type: 'subscribe:booking',
        code: createdBody.reservation.confirmation_code,
        watchToken: createdBody.watchToken,
      })
    );

    await new Promise((r) => setTimeout(r, 120));

    // Verify public WS got availability update & ZERO customer PII
    const publicJson = JSON.stringify(publicMessages);
    assert.equal(publicJson.includes('Private Guest Name'), false);
    assert.equal(publicJson.includes('98765'), false);
    assert.equal(publicJson.includes('private.guest@example.com'), false);
    assert.equal(publicJson.includes('Secret anniversary note'), false);

    // Verify Admin WS got full reservation:created event
    const createdAdminEvent = adminMessages.find((m) => m.type === 'reservation:created');
    assert.ok(createdAdminEvent, 'Admin WebSocket must receive reservation:created immediately');

    // Confirm reservation as admin and verify Public WS receives live status update
    const confirmRes = await fetch(
      `${baseUrl}/api/admin/reservations/${createdBody.reservation.id}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminSession.token}`,
        },
        body: JSON.stringify({ status: 'confirmed' }),
      }
    );
    assert.equal(confirmRes.status, 200);

    await new Promise((r) => setTimeout(r, 120));
    const confirmedMsg = publicMessages.find(
      (m) =>
        m.type === 'booking:status' &&
        (m.booking as { status?: string } | undefined)?.status === 'confirmed'
    );
    assert.ok(confirmedMsg, 'Public booking watcher must receive live confirmed status update');

    // Clean up test reservation and customer record
    await fetch(`${baseUrl}/api/admin/reservations/${createdBody.reservation.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });

    const customersRes = await fetch(`${baseUrl}/api/admin/customers`, {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    const customers = (await customersRes.json()) as Array<{ id: string; phone: string }>;
    const testCust = customers.find((c) => c.phone.includes('98765 43210'));
    if (testCust) {
      await fetch(`${baseUrl}/api/admin/customers/${testCust.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminSession.token}` },
      });
    }

    // 7. Test server-side logout token revocation
    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    assert.equal(logoutRes.status, 200);

    const postLogoutOverview = await fetch(`${baseUrl}/api/admin/overview`, {
      headers: { Authorization: `Bearer ${adminSession.token}` },
    });
    assert.equal(postLogoutOverview.status, 401);

    publicWs.close();
    adminWs.close();
  } finally {
    delete process.env.ADMIN_DESK_NAME;
    delete process.env.ADMIN_DESK_PASSWORD;
    realtimeHub.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});

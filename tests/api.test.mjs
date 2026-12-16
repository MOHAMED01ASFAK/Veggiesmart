import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

async function startTempServer(extraEnv = {}) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'azeez-api-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const port = 3200 + Math.floor(Math.random() * 500);
  const child = spawn(process.execPath, ['server/server.js'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      NODE_ENV: 'test',
      ADMIN_PIN: '5678',
      AUTH_MODE: 'open',
      JWT_SECRET: 'test-jwt-secret-key-at-least-16',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) break;
    } catch {
      await new Promise((r) => setTimeout(r, 150));
    }
  }

  return {
    base,
    dbPath,
    stop: async () => {
      if (!child.killed) {
        child.kill('SIGTERM');
      }
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, 1500);
        child.once('exit', () => {
          clearTimeout(timer);
          resolve();
        });
      });
      try {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        // ignore Windows temp file lock
      }
    },
  };
}

test('Open-mode order flow, spoofed phone ignored, owner phone gets customer only, x-admin-pin rejected, summary & cancel rules', async () => {
  const srv = await startTempServer();
  try {
    // 1. Auth config
    const cfg = await fetch(`${srv.base}/api/auth/config`).then((r) => r.json());
    assert.equal(cfg.mode, 'open');

    // 2. Register victim customer 9111222333
    const victimRes = await fetch(`${srv.base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Victim User',
        phone: '9111222333',
        area: 'Vadakarai',
        address: 'Victim Address 123',
      }),
    }).then((r) => r.json());
    assert.equal(victimRes.user.role, 'customer');

    // 3. Register owner phone 9025519125 -> gets ONLY customer session, 401 on /api/admin/*
    const ownerPhoneRes = await fetch(`${srv.base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Spoof Owner',
        phone: '9025519125',
        area: 'Thenkarai',
        address: 'Some Street 10',
      }),
    }).then((r) => r.json());
    assert.equal(ownerPhoneRes.user.role, 'customer');

    const custToAdmin = await fetch(`${srv.base}/api/admin/orders`, {
      headers: { Authorization: `Bearer ${ownerPhoneRes.token}` },
    });
    assert.equal(custToAdmin.status, 401);

    // 4. x-admin-pin header rejected
    const headerPinRes = await fetch(`${srv.base}/api/admin/orders`, {
      headers: { 'x-admin-pin': '5678' },
    });
    assert.equal(headerPinRes.status, 401);

    // 5. Place order as 9025519125 while spoofing body.phone = 9111222333 -> ignored, uses 9025519125
    const cat = await fetch(`${srv.base}/api/catalog`).then((r) => r.json());
    const veg = cat.vegetables[0];
    const validLocality = cat.settings.areas[0]?.name || 'Vadakarai (Periyakulam)';
    const orderRes = await fetch(`${srv.base}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerPhoneRes.token}`,
      },
      body: JSON.stringify({
        name: 'Real Buyer',
        phone: '9111222333',
        locality: validLocality,
        address: 'Real Buyer St 44',
        delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
        payment_method: 'COD',
        items: [{ product_id: veg.id, weight_grams: 1000, quantity: 2 }],
      }),
    });
    assert.equal(orderRes.status, 201);
    const created = await orderRes.json();
    assert.equal(created.order.phone, '9025519125');

    // Victim's profile must remain unchanged
    const victimMe = await fetch(`${srv.base}/api/auth/me`, {
      headers: { Authorization: `Bearer ${victimRes.token}` },
    }).then((r) => r.json());
    assert.equal(victimMe.user.name, 'Victim User');
    assert.equal(victimMe.user.address, 'Victim Address 123');

    // Open mode tracking blanks address and landmark
    const trackOpen = await fetch(`${srv.base}/api/orders/track/${created.order_number}`, {
      headers: { Authorization: `Bearer ${ownerPhoneRes.token}` },
    }).then((r) => r.json());
    assert.equal(trackOpen.orders[0].address, '');
    assert.equal(trackOpen.orders[0].landmark, '');

    // 6. Admin PIN login + summary + confirm + 409 cancel + PIN change
    const loginRes = await fetch(`${srv.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '5678' }),
    });
    assert.equal(loginRes.status, 200);
    const adminCookie = loginRes.headers.get('set-cookie').split(';')[0];

    const summary = await fetch(`${srv.base}/api/admin/orders/summary`, {
      headers: { Cookie: adminCookie },
    }).then((r) => r.json());
    assert.equal(summary.latest_id >= 1, true);
    assert.equal(summary.pending_count, 1);

    // Confirm order -> then customer cancel returns 409
    const confirmRes = await fetch(`${srv.base}/api/admin/orders/${created.order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ order_status: 'Confirmed' }),
    });
    assert.equal(confirmRes.status, 200);

    const cancelAfterConfirm = await fetch(
      `${srv.base}/api/orders/${created.order_number}/cancel`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerPhoneRes.token}` },
      }
    );
    assert.equal(cancelAfterConfirm.status, 409);

    // Place a second Pending order -> customer cancels successfully (200)
    const order2 = await fetch(`${srv.base}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${ownerPhoneRes.token}`,
      },
      body: JSON.stringify({
        name: 'Real Buyer',
        locality: validLocality,
        address: 'Real Buyer St 44',
        delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
        payment_method: 'COD',
        items: [{ product_id: veg.id, weight_grams: 1000, quantity: 2 }],
      }),
    }).then((r) => r.json());

    const cancelPending = await fetch(`${srv.base}/api/orders/${order2.order_number}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ownerPhoneRes.token}` },
    });
    assert.equal(cancelPending.status, 200);

    // Change PIN -> old PIN invalidated
    const pinChange = await fetch(`${srv.base}/api/admin/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ new_pin: '778899' }),
    });
    assert.equal(pinChange.status, 200);

    const oldPinLogin = await fetch(`${srv.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '5678' }),
    });
    assert.equal(oldPinLogin.status, 401);

    const newPinLogin = await fetch(`${srv.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '778899' }),
    });
    assert.equal(newPinLogin.status, 200);
  } finally {
    await srv.stop();
  }
});

test('Production mode rejects default PIN 1234 and admin login rate limits after 8 misses', async () => {
  const srv = await startTempServer({ NODE_ENV: 'production', ADMIN_PIN: '' });
  try {
    for (let i = 0; i < 8; i += 1) {
      const res = await fetch(`${srv.base}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin: '1234' }),
      });
      assert.equal(res.status, 401);
    }
    const ninth = await fetch(`${srv.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '1234' }),
    });
    assert.equal(ninth.status, 429);
  } finally {
    await srv.stop();
  }
});

test('SMS mode never leaks OTP and locks after 5 wrong attempts', async () => {
  const srv = await startTempServer({ AUTH_MODE: 'sms', SMS_PROVIDER: 'console' });
  try {
    const reqOtp = await fetch(`${srv.base}/api/auth/request-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9888777666' }),
    });
    assert.equal(reqOtp.status, 200);
    const otpBody = await reqOtp.json();
    assert.equal(otpBody.dev_otp, undefined);

    for (let i = 0; i < 4; i += 1) {
      const bad = await fetch(`${srv.base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9888777666', otp: '000000' }),
      });
      assert.equal(bad.status, 401);
    }
    const fifth = await fetch(`${srv.base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9888777666', otp: '000000' }),
    });
    assert.equal(fifth.status, 429);
  } finally {
    await srv.stop();
  }
});

test('SSE /api/events/orders auth (401/401/200), all /api/admin/* routes 401 for customer, unknown area 400, and AZM-/HV- tracking', async () => {
  const srv = await startTempServer();
  try {
    // Register customer
    const cust = await fetch(`${srv.base}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Cust',
        phone: '9333444555',
        area: 'Vadakarai (Periyakulam)',
        address: '10 Test Street',
      }),
    }).then((r) => r.json());

    // 1. SSE /api/events/orders: no cookie -> 401, customer token -> 401, owner cookie -> 200
    const sseNoAuth = await fetch(`${srv.base}/api/events/orders`);
    assert.equal(sseNoAuth.status, 401);

    const sseCust = await fetch(`${srv.base}/api/events/orders`, {
      headers: { Authorization: `Bearer ${cust.token}` },
    });
    assert.equal(sseCust.status, 401);

    const adminLogin = await fetch(`${srv.base}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: '5678' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.headers.get('set-cookie').split(';')[0];

    const sseCtrl = new AbortController();
    const sseOwner = await fetch(`${srv.base}/api/events/orders`, {
      headers: { Cookie: adminCookie },
      signal: sseCtrl.signal,
    });
    assert.equal(sseOwner.status, 200);
    assert.equal(sseOwner.headers.get('cache-control'), 'no-cache, no-transform');
    assert.equal(sseOwner.headers.get('x-accel-buffering'), 'no');
    sseCtrl.abort();

    // 2. Customer token gets 401 on EVERY /api/admin/* route
    const adminRoutes = [
      ['GET', '/api/admin/orders'],
      ['GET', '/api/admin/orders/summary'],
      ['PATCH', '/api/admin/orders/1'],
      ['PATCH', '/api/admin/orders/1/status'],
      ['GET', '/api/admin/vegetables'],
      ['POST', '/api/admin/vegetables'],
      ['PATCH', '/api/admin/products/1'],
      ['PUT', '/api/admin/products/1'],
      ['PATCH', '/api/admin/vegetables/bulk'],
      ['DELETE', '/api/admin/vegetables/1'],
      ['GET', '/api/admin/b2b-orders'],
      ['GET', '/api/admin/settings'],
      ['PUT', '/api/admin/settings'],
      ['GET', '/api/admin/push/key'],
      ['POST', '/api/admin/push/subscribe'],
      ['POST', '/api/admin/push/unsubscribe'],
      ['GET', '/api/admin/notifications'],
      ['POST', '/api/admin/notifications/test'],
    ];
    for (const [method, route] of adminRoutes) {
      const r = await fetch(`${srv.base}${route}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${cust.token}`,
        },
        body: method === 'GET' ? undefined : JSON.stringify({}),
      });
      assert.equal(r.status, 401, `Expected 401 for customer on ${method} ${route}`);
    }

    // 3. Unknown area rejected with 400 and exact error text
    const cat = await fetch(`${srv.base}/api/catalog`).then((r) => r.json());
    const veg = cat.vegetables[0];
    const badAreaRes = await fetch(`${srv.base}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust.token}`,
      },
      body: JSON.stringify({
        name: 'Test Cust',
        locality: 'Unknown Mars Colony',
        address: '10 Test Street',
        delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
        payment_method: 'COD',
        items: [{ product_id: veg.id, weight_grams: 1000, quantity: 2 }],
      }),
    });
    assert.equal(badAreaRes.status, 400);
    const badAreaBody = await badAreaRes.json();
    assert.equal(badAreaBody.error, 'Please select a valid Periyakulam delivery area.');

    // 4. Tracking works for AZM- and legacy HV- order numbers
    const validLocality = cat.settings.areas[0]?.name || 'Vadakarai (Periyakulam)';
    const okOrder = await fetch(`${srv.base}/api/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cust.token}`,
      },
      body: JSON.stringify({
        name: 'Test Cust',
        locality: validLocality,
        address: '10 Test Street',
        delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
        payment_method: 'COD',
        items: [{ product_id: veg.id, weight_grams: 1000, quantity: 2 }],
      }),
    }).then((r) => r.json());
    assert.ok(okOrder.order_number.startsWith('AZM-'));

    const trackAzm = await fetch(`${srv.base}/api/orders/track/${okOrder.order_number}`, {
      headers: { Authorization: `Bearer ${cust.token}` },
    }).then((r) => r.json());
    assert.equal(trackAzm.orders.length, 1);
    assert.equal(trackAzm.orders[0].order_number, okOrder.order_number);

    // Insert legacy HV-999 directly into temp DB and verify tracking works for HV- too
    const { DatabaseSync } = await import('node:sqlite');
    const tempDb = new DatabaseSync(srv.dbPath);
    tempDb
      .prepare(
        `INSERT INTO orders (order_number, customer_id, customer_name, phone, address, locality, delivery_slot, payment_method, subtotal, delivery_fee, total_amount)
         VALUES ('HV-999', 1, 'Test Cust', '9333444555', '10 Test Street', ?, 'Morning Fresh: 7:00 AM – 10:00 AM', 'COD', 100, 0, 100)`
      )
      .run(validLocality);
    tempDb.close();

    const trackHv = await fetch(`${srv.base}/api/orders/track/HV-999`, {
      headers: { Authorization: `Bearer ${cust.token}` },
    }).then((r) => r.json());
    assert.equal(trackHv.orders.length, 1);
    assert.equal(trackHv.orders[0].order_number, 'HV-999');
  } finally {
    await srv.stop();
  }
});

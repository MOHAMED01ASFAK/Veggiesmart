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

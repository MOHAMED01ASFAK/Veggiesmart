import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUTH_COOKIE_NAME,
  COOKIE_NAME,
  getCustomerFromRequest,
  getOwnerFromRequest,
  normalizePhone,
  rateLimit,
  requireOwner,
  signAdminToken,
  signCustomerToken,
  verifyPinValue,
} from './auth.js';
import db, { closeDb, getPublicSettings, runTransaction, setSetting } from './db.js';
import {
  dispatchOrderNotifications,
  getNotificationStatus,
  getVapidKeys,
  sendTestNotification,
} from './notify.js';
import { seedDatabase } from './seed.js';
import {
  broadcastCatalogEvent,
  broadcastOrderEvent,
  subscribeCatalog,
  subscribeOrders,
} from './services/realtime.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
for (const envFile of [path.join(__dirname, '.env'), path.resolve(__dirname, '../.env')]) {
  if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
    process.loadEnvFile(envFile);
  }
}
const PORT = Number(process.env.PORT || 3001);
const CLIENT_DIST = path.resolve(__dirname, '../client/dist');

const VALID_CATEGORIES = new Set([
  'Vegetables',
  'Fruits',
  'Greens / Keerai',
  'Exotic',
  'Flowers',
  'Grocery',
  'Dairy',
  'Daily Essentials',
  'Leafy Greens',
  'Root Vegetables',
  'Gourds & Beans',
  'Organic/Seasonal',
]);

const VALID_ORDER_STATUSES = new Set([
  'Pending',
  'Ordered',
  'Confirmed',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
]);

const VALID_PAYMENT_STATUSES = new Set(['Pending', 'Paid']);

const VALID_SLOTS = new Set([
  'Morning Fresh: 7:00 AM – 10:00 AM',
  'Midday Express: 11:00 AM – 2:00 PM',
  'Evening Mandi: 5:00 PM – 8:00 PM',
  'Morning 7 AM – 10 AM',
  'Evening 5 PM – 8 PM',
  'Morning 7:00 AM - 10:00 AM',
  'Evening 5:00 PM - 8:00 PM',
  'Morning 7–10 AM',
  'Evening 5–8 PM',
]);

// Ensure DB has initial 44 vegetables & settings on boot
seedDatabase({ force: false });

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (req.path.startsWith('/api')) {
    res.setHeader('Cache-Control', 'no-store');
  }
  next();
});
app.use(express.json({ limit: '512kb' }));
app.use(cookieParser());
const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : null;

app.use(
  cors({
    origin: allowedOrigins ? allowedOrigins : true,
    credentials: true,
  })
);

function generateNextOrderNumber() {
  const row = db
    .prepare("SELECT COALESCE(MAX(id), 0) AS max_id FROM orders")
    .get();
  return `AZM-${1001 + Number(row?.max_id || 0)}`;
}

function formatWeightLabel(grams) {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1)}kg`;
  }
  return `${grams}g`;
}

function formatWhatsAppOrderBill(order, storeName = 'Azeez Mart') {
  const itemLines = (order.items || [])
    .map(
      (it) =>
        `• ${it.product_name} (${formatWeightLabel(it.weight_grams)}) x ${it.quantity} = ₹${it.subtotal}`
    )
    .join('\n');
  return [
    `*${storeName} — New Order ${order.order_number}*`,
    `Customer: ${order.customer_name}`,
    `Phone: +91 ${order.phone}`,
    `Periyakulam Area: ${order.locality}`,
    `Address: ${order.address}${order.landmark ? ` (Near ${order.landmark})` : ''}`,
    `Delivery Slot: ${order.delivery_slot}`,
    '',
    '*Items:*',
    itemLines,
    '',
    `Subtotal: ₹${order.subtotal}`,
    `Delivery: ${order.delivery_fee === 0 ? 'FREE' : `₹${order.delivery_fee}`}`,
    `*Total (${order.payment_method}): ₹${order.total_amount}*`,
  ].join('\n');
}

async function sendWhatsAppCloudAlert(billText) {
  const token = process.env.WHATSAPP_TOKEN;
  const phoneId = process.env.WHATSAPP_PHONE_ID;
  const ownerWhatsapp = String(process.env.OWNER_WHATSAPP || '919025519125').replace(/\D/g, '');
  if (!token || !phoneId || !ownerWhatsapp) return;

  const target = ownerWhatsapp.length === 10 ? `91${ownerWhatsapp}` : ownerWhatsapp;
  try {
    await fetch(`https://graph.facebook.com/v21.0/${phoneId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: target,
        type: 'text',
        text: { body: billText },
      }),
    });
  } catch {
    // Never block order flow if WhatsApp Cloud API fails
  }
}

function attachOrderItems(orders) {
  if (!orders.length) return [];
  const stmt = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
  return orders.map((order) => ({
    ...order,
    items: stmt.all(order.id),
  }));
}

async function sendTelegramOrderAlert(order) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  try {
    const itemLines = (order.items || [])
      .map(
        (it) =>
          `• ${it.product_name} (${it.weight_grams >= 1000 ? `${it.weight_grams / 1000}kg` : `${it.weight_grams}g`}) x ${it.quantity} = ₹${it.subtotal}`
      )
      .join('\n');

    const text = [
      `🛒 *New Order: ${order.order_number}*`,
      `👤 ${order.customer_name} (${order.phone})`,
      `📍 ${order.address}${order.landmark ? `, ${order.landmark}` : ''}`,
      `🕒 ${order.delivery_slot}`,
      `💳 ${order.payment_method} (${order.payment_status})`,
      '',
      itemLines,
      '',
      `💰 *Total: ₹${order.total_amount}*`,
    ].join('\n');

    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: 'Markdown',
      }),
    });
  } catch {
    // Fail silently so order creation is never blocked
  }
}

// Health check
app.get('/api/health', (_req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({ status: 'ok', db: 'connected' });
  } catch {
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

function formatProductRow(row) {
  let packWeights = ['250g', '500g', '1kg'];
  if (row?.pack_weights) {
    try {
      const parsed = JSON.parse(row.pack_weights);
      if (Array.isArray(parsed) && parsed.length > 0) {
        packWeights = parsed;
      }
    } catch {
      // keep default
    }
  }
  return { ...row, pack_weights: packWeights };
}

function serializePackWeights(raw) {
  if (Array.isArray(raw) && raw.length > 0) {
    return JSON.stringify(raw.map((w) => String(w).trim()).filter(Boolean));
  }
  if (typeof raw === 'string' && raw.trim()) {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) return JSON.stringify(parts);
  }
  return JSON.stringify(['250g', '500g', '1kg']);
}

// Real-time Server-Sent Events (SSE)
app.get('/api/events/orders', requireOwner, subscribeOrders);
app.get('/api/events/catalog', subscribeCatalog);

// Public catalog + settings (customers only receive in-stock items)
app.get('/api/catalog', (req, res) => {
  const owner = getOwnerFromRequest(req);
  const showAll = req.query.include_oos === '1' && Boolean(owner);
  const rows = showAll
    ? db.prepare('SELECT * FROM vegetables ORDER BY sort_order ASC, id ASC').all()
    : db.prepare('SELECT * FROM vegetables WHERE in_stock = 1 ORDER BY sort_order ASC, id ASC').all();
  const tsRow = db
    .prepare('SELECT MAX(updated_at) AS last_updated_at FROM vegetables')
    .get();
  res.json({
    vegetables: rows.map(formatProductRow),
    last_updated_at: tsRow?.last_updated_at || null,
    settings: getPublicSettings(),
  });
});

function getAuthMode() {
  const raw = String(process.env.AUTH_MODE || 'open').trim().toLowerCase();
  return raw === 'sms' || raw === 'strict' ? 'sms' : 'open';
}

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  keyFn: (req) => req.ip,
  message: 'Too many login attempts. Please wait 15 minutes.',
});
const otpPhoneLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  keyFn: (req) => `phone:${normalizePhone(req.body?.phone)}`,
  message: 'Too many OTP requests for this number. Please try again in 10 minutes.',
});
const otpIpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 30,
  keyFn: (req) => `ip:${req.ip}`,
  message: 'Too many OTP requests from this IP. Please try again later.',
});
const authIpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  keyFn: (req) => `auth:${req.ip}`,
  message: 'Too many authentication attempts. Please wait 15 minutes.',
});
const orderPhoneLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 12,
  keyFn: (req) => `order:${getCustomerFromRequest(req)?.phone || req.ip}`,
  message: 'Order rate limit reached. Please try again later.',
});

app.get('/api/auth/config', (_req, res) => {
  res.json({ mode: getAuthMode() });
});

async function sendOtpSms(phone, code) {
  const provider = String(process.env.SMS_PROVIDER || '').trim().toLowerCase();
  if (provider === 'console') {
    console.log(`[OTP] +91 ${phone} -> ${code}`);
    return { ok: true };
  }
  if (provider === 'fast2sms') {
    const apiKey = String(process.env.FAST2SMS_API_KEY || '').trim();
    if (!apiKey) {
      return { ok: false, reason: 'FAST2SMS_API_KEY missing' };
    }
    const res = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: code,
        numbers: phone,
      }),
    });
    if (!res.ok) {
      return { ok: false, reason: `Fast2SMS HTTP ${res.status}` };
    }
    return { ok: true };
  }
  return { ok: false, reason: 'No SMS provider configured' };
}

// Mobile Number + OTP Authentication
app.post('/api/auth/request-otp', otpPhoneLimiter, otpIpLimiter, async (req, res) => {
  if (getAuthMode() === 'open') {
    return res.status(400).json({ error: 'OTP login is disabled in open mode.' });
  }
  const phone = normalizePhone(req.body?.phone);
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit +91 mobile number.' });
  }
  const code = String(crypto.randomInt(100000, 1000000));
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  db.prepare(`
    INSERT INTO otp_codes (phone, code, attempts, expires_at)
    VALUES (?, ?, 0, ?)
    ON CONFLICT(phone) DO UPDATE SET code = excluded.code, attempts = 0, expires_at = excluded.expires_at, created_at = datetime('now')
  `).run(phone, code, expiresAt);

  try {
    const smsResult = await sendOtpSms(phone, code);
    if (!smsResult.ok) {
      return res.status(503).json({
        error: 'SMS service is currently unavailable. Please call +91 9025519125 to place your order.',
      });
    }
    res.json({ ok: true, phone });
  } catch {
    res.status(503).json({
      error: 'SMS service is currently unavailable. Please call +91 9025519125 to place your order.',
    });
  }
});

function constantTimeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyOtpRecord(phone, code) {
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return { error: 'Please enter a valid 10-digit +91 mobile number.', status: 400 };
  }
  if (!/^\d{6}$/.test(code)) {
    return { error: 'Please enter the 6-digit OTP.', status: 400 };
  }
  const record = db.prepare('SELECT * FROM otp_codes WHERE phone = ?').get(phone);
  if (!record) {
    return { error: 'Invalid OTP. Please check and try again.', status: 401 };
  }
  if (Number(record.attempts || 0) >= 5) {
    return { error: 'Too many wrong OTP attempts. Please request a new OTP.', status: 429 };
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return { error: 'OTP has expired. Please request a new one.', status: 401 };
  }
  if (!constantTimeEqual(record.code, code)) {
    const nextAttempts = Number(record.attempts || 0) + 1;
    db.prepare('UPDATE otp_codes SET attempts = ? WHERE phone = ?').run(nextAttempts, phone);
    if (nextAttempts >= 5) {
      return { error: 'Too many wrong OTP attempts. Please request a new OTP.', status: 429 };
    }
    return { error: 'Invalid OTP. Please check and try again.', status: 401 };
  }
  db.prepare('DELETE FROM otp_codes WHERE phone = ?').run(phone);
  return { ok: true };
}

function issueCustomerSession(req, res, customer) {
  const token = signCustomerToken({ phone: customer.phone });
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: 90 * 24 * 60 * 60 * 1000,
  });
  return {
    token,
    user: {
      id: customer.id,
      name: customer.name || '',
      phone: customer.phone,
      area: customer.area || '',
      address: customer.address || '',
      role: 'customer',
    },
  };
}

app.post('/api/auth/register', authIpLimiter, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = normalizePhone(req.body?.phone);
  const code = String(req.body?.otp || '').trim();
  const area = String(req.body?.area || '').trim();
  const address = String(req.body?.address || '').trim();

  if (name.length < 2) {
    return res.status(400).json({ error: 'Please enter your full name.' });
  }
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit +91 mobile number.' });
  }
  if (address.length < 5) {
    return res.status(400).json({ error: 'Please enter your street or door address.' });
  }

  if (getAuthMode() === 'open') {
    db.prepare(`
      INSERT INTO customers (name, phone, area, address, role)
      VALUES (?, ?, ?, ?, 'customer')
      ON CONFLICT(phone) DO UPDATE SET
        name = excluded.name,
        area = excluded.area,
        address = excluded.address,
        role = 'customer'
    `).run(name, phone, area, address);
    const row = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
    const session = issueCustomerSession(req, res, {
      id: row.id,
      name,
      phone,
      area,
      address,
    });
    return res.status(200).json({ ok: true, ...session });
  }

  const otpCheck = verifyOtpRecord(phone, code);
  if (!otpCheck.ok) {
    return res.status(otpCheck.status).json({ error: otpCheck.error });
  }

  const existing = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
  if (existing) {
    return res.status(409).json({
      error: 'An account with this mobile number already exists. Please switch to Login.',
    });
  }

  const info = db
    .prepare(
      "INSERT INTO customers (name, phone, area, address, role) VALUES (?, ?, ?, ?, 'customer')"
    )
    .run(name, phone, area, address);
  const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
  const session = issueCustomerSession(req, res, created);
  res.status(201).json({ ok: true, ...session });
});

app.post('/api/auth/login', authIpLimiter, (req, res) => {
  if (getAuthMode() === 'open') {
    return res.status(400).json({ error: 'Use Continue to Store in open mode.' });
  }
  const phone = normalizePhone(req.body?.phone);
  const code = String(req.body?.otp || '').trim();
  const otpCheck = verifyOtpRecord(phone, code);
  if (!otpCheck.ok) {
    return res.status(otpCheck.status).json({ error: otpCheck.error });
  }

  const customer = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
  if (!customer) {
    return res.status(404).json({
      error: 'No account found for this mobile number. Please Create Account first.',
    });
  }

  const session = issueCustomerSession(req, res, customer);
  res.json({ ok: true, ...session });
});

app.get('/api/auth/me', (req, res) => {
  const authUser = getCustomerFromRequest(req);
  if (!authUser) return res.json({ authenticated: false, user: null });
  const customer = db.prepare('SELECT * FROM customers WHERE phone = ?').get(authUser.phone);
  res.json({
    authenticated: true,
    user: {
      phone: authUser.phone,
      role: 'customer',
      name: customer?.name || '',
      area: customer?.area || '',
      address: customer?.address || '',
    },
  });
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie(AUTH_COOKIE_NAME);
  res.json({ ok: true });
});

// Create customer order (Checkout)
app.post('/api/orders', orderPhoneLimiter, (req, res) => {
  try {
    const authUser = getCustomerFromRequest(req);
    if (!authUser) {
      return res.status(401).json({ error: 'Please create an account or log in to place an order.' });
    }
    const currentSettings = getPublicSettings();
    if (!currentSettings.store_open) {
      return res.status(400).json({ error: 'Store is currently closed for orders. Please check back later.' });
    }
    const body = req.body || {};
    const cleanName = String(body.name ?? body.customer_name ?? '').trim();
    const cleanPhone = authUser.phone; // Always use logged-in customer's phone
    const cleanAddress = String(body.address || '').trim();
    const cleanLandmark = String(body.landmark || '').trim();
    const cleanLocality = String(body.locality || '').trim();
    const cleanSlot = String(body.delivery_slot || '').trim();
    const rawPay = String(body.payment_method ?? body.payment_mode ?? 'COD').toUpperCase();
    const cleanPayment = rawPay === 'UPI' ? 'UPI' : 'COD';
    const items = body.items;

    const configuredAreas = Array.isArray(currentSettings.areas) ? currentSettings.areas : [];
    const allowedAreaNames = new Set(configuredAreas.map((a) => String(a.name || '').trim()));
    if (!cleanLocality || (allowedAreaNames.size > 0 && !allowedAreaNames.has(cleanLocality))) {
      return res.status(400).json({ error: 'Please select a valid Periyakulam delivery area.' });
    }

    const allowedSlots = new Set([
      ...VALID_SLOTS,
      ...(Array.isArray(currentSettings.delivery_slots) ? currentSettings.delivery_slots : []),
    ]);

    if (cleanName.length < 2) {
      return res.status(400).json({ error: 'Please enter your name.' });
    }
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return res.status(400).json({ error: 'Please enter a valid 10-digit Indian mobile number.' });
    }
    if (cleanAddress.length < 5) {
      return res.status(400).json({ error: 'Please enter your delivery address.' });
    }
    if (!cleanSlot || !allowedSlots.has(cleanSlot)) {
      return res.status(400).json({ error: 'Please select a valid delivery slot.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    if (items.length > 60) {
      return res.status(400).json({ error: 'Maximum 60 items allowed per order.' });
    }

    const settings = getPublicSettings();
    const area = (settings.areas || []).find((a) => a.name === cleanLocality);
    const minOrder = Number(area?.min_order ?? settings.min_order_amount ?? 50);
    const freeAbove = Number(area?.free_above ?? settings.free_delivery_threshold ?? 199);
    const baseFee = Number(area?.delivery_fee ?? settings.default_delivery_fee ?? 20);

    const getVeg = db.prepare('SELECT * FROM vegetables WHERE id = ?');
    const resolvedItems = [];
    let itemsSubtotal = 0;

    for (const entry of items) {
      const productId = Number(entry.product_id ?? entry.vegetable_id);
      const weightGrams = Number(entry.weight_grams);
      const qty = Math.max(1, Math.min(20, Math.floor(Number(entry.quantity || 1))));

      if (![250, 500, 1000, 2000].includes(weightGrams)) {
        return res.status(400).json({ error: 'Invalid weight selection.' });
      }

      const veg = getVeg.get(productId);
      if (!veg) {
        return res.status(400).json({ error: 'One or more products were not found.' });
      }
      if (!veg.in_stock) {
        return res.status(400).json({ error: `${veg.name} is currently out of stock.` });
      }

      const unitPrice = Math.round((veg.price_per_kg * weightGrams) / 1000);
      const lineSubtotal = unitPrice * qty;
      itemsSubtotal += lineSubtotal;

      resolvedItems.push({
        product_id: veg.id,
        product_name: veg.local_name ? `${veg.name} (${veg.local_name})` : veg.name,
        weight_grams: weightGrams,
        quantity: qty,
        unit_price: unitPrice,
        subtotal: lineSubtotal,
      });
    }

    if (itemsSubtotal < minOrder) {
      return res.status(400).json({
        error: `Minimum order for ${cleanLocality} is ₹${minOrder}.`,
      });
    }

    const deliveryFee = itemsSubtotal >= freeAbove ? 0 : baseFee;
    const totalAmount = itemsSubtotal + deliveryFee;

    const upsertCustomer = db.prepare(`
      INSERT INTO customers (name, phone, address, landmark)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(phone) DO UPDATE SET
        name = excluded.name,
        address = excluded.address,
        landmark = excluded.landmark
    `);
    const getCustomerByPhone = db.prepare('SELECT id FROM customers WHERE phone = ?');
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, customer_id, customer_name, phone, address, landmark, locality,
        delivery_slot, payment_method, payment_status, order_status,
        subtotal, delivery_fee, total_amount
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending', 'Pending', ?, ?, ?)
    `);
    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, weight_grams, quantity, unit_price, subtotal
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    let insertedOrderId;
    let orderNumber;

    runTransaction(() => {
      upsertCustomer.run(cleanName, cleanPhone, cleanAddress, cleanLandmark);
      const customerRow = getCustomerByPhone.get(cleanPhone);
      orderNumber = generateNextOrderNumber();

      const info = insertOrder.run(
        orderNumber,
        customerRow.id,
        cleanName,
        cleanPhone,
        cleanAddress,
        cleanLandmark,
        cleanLocality,
        cleanSlot,
        cleanPayment,
        itemsSubtotal,
        deliveryFee,
        totalAmount
      );
      insertedOrderId = Number(info.lastInsertRowid);

      for (const item of resolvedItems) {
        insertItem.run(
          insertedOrderId,
          item.product_id,
          item.product_name,
          item.weight_grams,
          item.quantity,
          item.unit_price,
          item.subtotal
        );
      }
    });

    const created = attachOrderItems([
      db.prepare('SELECT * FROM orders WHERE id = ?').get(insertedOrderId),
    ])[0];

    const billText = formatWhatsAppOrderBill(created, currentSettings.store_name || 'Azeez Mart');
    const rawOwnerWa = String(
      process.env.OWNER_WHATSAPP || currentSettings.owner_whatsapp || '919025519125'
    ).replace(/\D/g, '');
    const ownerTarget = rawOwnerWa.length === 10 ? `91${rawOwnerWa}` : rawOwnerWa;
    const ownerWhatsappUrl = `https://wa.me/${ownerTarget}?text=${encodeURIComponent(billText)}`;

    // Fire-and-forget parallel owner notifications (WhatsApp, Telegram, Web Push) and SSE
    dispatchOrderNotifications(created, currentSettings.store_name || 'Azeez Mart');
    broadcastOrderEvent('new_order', created);

    res.status(201).json({
      order_number: created.order_number,
      order: created,
      ownerWhatsappUrl,
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'Failed to place order. Please try again.' });
  }
});

// Customer cancel own Pending/Ordered order
app.post('/api/orders/:orderNumber/cancel', (req, res) => {
  const authUser = getCustomerFromRequest(req);
  if (!authUser) {
    return res.status(401).json({ error: 'Please log in to cancel your order.' });
  }
  const orderNumber = String(req.params.orderNumber || '').trim();
  const order = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)')
    .get(orderNumber);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  if (order.phone !== authUser.phone) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  if (order.order_status !== 'Pending' && order.order_status !== 'Ordered') {
    return res.status(409).json({
      error: `Cannot cancel order because it is already ${order.order_status}.`,
    });
  }

  db.prepare(
    "UPDATE orders SET order_status = 'Cancelled', updated_at = datetime('now') WHERE id = ?"
  ).run(order.id);
  const updated = attachOrderItems([
    db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id),
  ])[0];

  broadcastOrderEvent('order_updated', updated);
  broadcastCatalogEvent('order_status', {
    id: updated.id,
    order_number: updated.order_number,
    order_status: updated.order_status,
    payment_status: updated.payment_status,
  });
  const settings = getPublicSettings();
  dispatchOrderNotifications(updated, settings.store_name || 'Azeez Mart', { cancelled: true });

  res.json({ order: updated });
});

// Track orders by customer phone or order_number (scoped to authenticated user unless owner)
function queryScopedOrders(rawQuery, customer, owner) {
  const q = String(rawQuery || '').trim();
  const digits = q.replace(/\D/g, '');
  const isOwner = Boolean(owner);

  let rows = [];
  if (
    !q.toUpperCase().startsWith('HV-') &&
    !q.toUpperCase().startsWith('AZM-') &&
    digits.length >= 10
  ) {
    const normalizedPhone = digits.slice(-10);
    if (!isOwner && normalizedPhone !== customer?.phone) {
      return [];
    }
    rows = db
      .prepare('SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC, id DESC LIMIT 25')
      .all(normalizedPhone);
  } else if (isOwner) {
    rows = db
      .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?) ORDER BY id DESC')
      .all(q);
  } else {
    rows = db
      .prepare(
        'SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?) AND phone = ? ORDER BY id DESC'
      )
      .all(q, customer.phone);
  }

  const attached = attachOrderItems(rows);
  if (!isOwner && getAuthMode() === 'open') {
    return attached.map((o) => ({ ...o, address: '', landmark: '' }));
  }
  return attached;
}

app.get('/api/orders/track/:phone', (req, res) => {
  const customer = getCustomerFromRequest(req);
  const owner = getOwnerFromRequest(req);
  if (!customer && !owner) {
    return res.status(401).json({ error: 'Please log in to track your orders.' });
  }
  const orders = queryScopedOrders(req.params.phone, customer, owner);
  res.json({ orders });
});

// Track order query-param alias (?q=...)
app.get('/api/orders/track', (req, res) => {
  const customer = getCustomerFromRequest(req);
  const owner = getOwnerFromRequest(req);
  if (!customer && !owner) {
    return res.status(401).json({ error: 'Please log in to track your orders.' });
  }
  const q = String(req.query.q || '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Enter an Order Number or 10-digit mobile number.' });
  }
  const orders = queryScopedOrders(q, customer, owner);
  res.json({ orders });
});

// Admin Auth (PIN-only)
app.post('/api/admin/login', adminLoginLimiter, (req, res) => {
  const pin = String(req.body?.pin ?? req.body?.password ?? '').trim();
  if (!verifyPinValue(pin)) {
    return res.status(401).json({ error: 'Invalid Admin PIN.' });
  }
  const token = signAdminToken();
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: req.secure,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  });
  res.json({ ok: true });
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME);
  res.json({ ok: true });
});

app.get('/api/admin/me', (req, res) => {
  const owner = getOwnerFromRequest(req);
  if (!owner) return res.json({ authenticated: false });
  return res.json({ authenticated: true, role: 'owner' });
});

// Admin Orders Summary (IST today)
app.get('/api/admin/orders/summary', requireOwner, (_req, res) => {
  const latestRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS latest_id FROM orders').get();
  const pendingRow = db
    .prepare(
      "SELECT COUNT(*) AS pending_count FROM orders WHERE order_status IN ('Pending', 'Ordered')"
    )
    .get();
  const todayIst = db
    .prepare(
      `SELECT COUNT(*) AS today_orders, COALESCE(SUM(total_amount), 0) AS today_revenue
       FROM orders
       WHERE order_status != 'Cancelled'
         AND date(created_at, '+5 hours', '+30 minutes') = date('now', '+5 hours', '+30 minutes')`
    )
    .get();
  res.json({
    latest_id: Number(latestRow?.latest_id || 0),
    pending_count: Number(pendingRow?.pending_count || 0),
    today_orders: Number(todayIst?.today_orders || 0),
    today_revenue: Number(todayIst?.today_revenue || 0),
  });
});

// Admin Web Push & Notification Endpoints
app.get('/api/admin/push/key', requireOwner, (_req, res) => {
  const { publicKey } = getVapidKeys();
  res.json({ publicKey });
});

app.post('/api/admin/push/subscribe', requireOwner, (req, res) => {
  const sub = req.body?.subscription || req.body || {};
  const endpoint = String(sub.endpoint || '').trim();
  const p256dh = String(sub.keys?.p256dh || '').trim();
  const auth = String(sub.keys?.auth || '').trim();
  if (!endpoint || !p256dh || !auth) {
    return res.status(400).json({ error: 'Invalid push subscription payload.' });
  }
  db.prepare(`
    INSERT INTO push_subscriptions (endpoint, p256dh, auth)
    VALUES (?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth
  `).run(endpoint, p256dh, auth);
  res.json({ ok: true });
});

app.post('/api/admin/push/unsubscribe', requireOwner, (req, res) => {
  const endpoint = String(req.body?.endpoint || '').trim();
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
  }
  res.json({ ok: true });
});

app.get('/api/admin/notifications', requireOwner, (_req, res) => {
  res.json(getNotificationStatus());
});

app.post('/api/admin/notifications/test', requireOwner, async (_req, res) => {
  const settings = getPublicSettings();
  const results = await sendTestNotification(settings.store_name || 'Azeez Mart');
  res.json({ results });
});

// Admin Orders (joined with customer details & items, filterable by order_status & locality)
app.get('/api/admin/orders', requireOwner, (req, res) => {
  const status = String(req.query.order_status ?? req.query.status ?? '').trim();
  const locality = String(req.query.locality || '').trim();
  const conditions = [];
  const params = [];

  if (status && VALID_ORDER_STATUSES.has(status)) {
    conditions.push('o.order_status = ?');
    params.push(status);
  }
  if (locality) {
    conditions.push('o.locality = ?');
    params.push(locality);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const orders = db
    .prepare(`
      SELECT o.*, c.name AS customer_account_name, c.landmark AS customer_landmark
      FROM orders o
      LEFT JOIN customers c ON o.customer_id = c.id
      ${whereClause}
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT 150
    `)
    .all(...params);
  res.json({ orders: attachOrderItems(orders) });
});

function handleUpdateOrder(req, res) {
  const idOrNumber = String(req.params.id || '').trim();
  const body = req.body || {};
  const nextOrderStatus = body.order_status ?? body.status;
  const nextPaymentStatus = body.payment_status;

  if (nextOrderStatus !== undefined && !VALID_ORDER_STATUSES.has(String(nextOrderStatus))) {
    return res.status(400).json({ error: 'Invalid order_status.' });
  }
  if (nextPaymentStatus !== undefined && !VALID_PAYMENT_STATUSES.has(String(nextPaymentStatus))) {
    return res.status(400).json({ error: 'Invalid payment_status.' });
  }
  if (nextOrderStatus === undefined && nextPaymentStatus === undefined) {
    return res.status(400).json({ error: 'Provide order_status or payment_status to update.' });
  }

  const existing = /^\d+$/.test(idOrNumber)
    ? db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(idOrNumber))
    : db.prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)').get(idOrNumber);

  if (!existing) {
    return res.status(404).json({ error: 'Order not found.' });
  }

  const finalOrderStatus = nextOrderStatus !== undefined ? String(nextOrderStatus) : existing.order_status;
  const finalPaymentStatus =
    nextPaymentStatus !== undefined ? String(nextPaymentStatus) : existing.payment_status;

  db.prepare(`
    UPDATE orders
    SET order_status = ?, payment_status = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(finalOrderStatus, finalPaymentStatus, existing.id);

  const updated = attachOrderItems([
    db.prepare('SELECT * FROM orders WHERE id = ?').get(existing.id),
  ])[0];

  broadcastOrderEvent('order_updated', updated);
  broadcastCatalogEvent('order_status', {
    id: updated.id,
    order_number: updated.order_number,
    order_status: updated.order_status,
    payment_status: updated.payment_status,
  });

  res.json({ order: updated });
}

app.patch('/api/admin/orders/:id', requireOwner, handleUpdateOrder);
app.patch('/api/admin/orders/:id/status', requireOwner, handleUpdateOrder);

// Admin Products / Vegetables
function handleUpdateProduct(req, res) {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM vegetables WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const body = req.body || {};
  const rawPrice = body.price ?? body.price_per_kg;
  const nextName =
    body.name !== undefined && String(body.name).trim()
      ? String(body.name).trim()
      : existing.name;
  const nextLocalName =
    body.local_name !== undefined ? String(body.local_name).trim() : existing.local_name;
  const nextNameTa =
    body.name_ta !== undefined ? String(body.name_ta).trim() : existing.name_ta;
  const nextCategory =
    body.category !== undefined && VALID_CATEGORIES.has(body.category)
      ? body.category
      : existing.category;
  const nextPrice =
    rawPrice !== undefined ? Math.max(1, Math.round(Number(rawPrice))) : existing.price_per_kg;
  const nextInStock =
    body.in_stock !== undefined ? (body.in_stock ? 1 : 0) : existing.in_stock;
  const nextImageUrl =
    body.image_url !== undefined ? String(body.image_url).trim() : existing.image_url;
  const nextPackWeights =
    body.pack_weights !== undefined
      ? serializePackWeights(body.pack_weights)
      : existing.pack_weights || JSON.stringify(['250g', '500g', '1kg']);

  db.prepare(`
    UPDATE vegetables
    SET name = ?, local_name = ?, name_ta = ?, category = ?, price_per_kg = ?, in_stock = ?, image_url = ?, pack_weights = ?, updated_at = datetime('now')
    WHERE id = ?
  `).run(
    nextName,
    nextLocalName,
    nextNameTa,
    nextCategory,
    nextPrice,
    nextInStock,
    nextImageUrl,
    nextPackWeights,
    id
  );

  const product = formatProductRow(db.prepare('SELECT * FROM vegetables WHERE id = ?').get(id));
  broadcastCatalogEvent('catalog_update', { product_id: product.id });
  res.json({ product });
}

app.patch('/api/admin/products/:id', requireOwner, handleUpdateProduct);
app.put('/api/admin/products/:id', requireOwner, handleUpdateProduct);

app.get('/api/admin/vegetables', requireOwner, (_req, res) => {
  const vegetables = db
    .prepare('SELECT * FROM vegetables ORDER BY sort_order ASC, id ASC')
    .all()
    .map(formatProductRow);
  res.json({ vegetables });
});

app.post('/api/admin/vegetables', requireOwner, (req, res) => {
  const { name, local_name, name_ta, category, price_per_kg, in_stock, emoji, image_url, pack_weights } = req.body || {};
  const cleanName = String(name || '').trim();
  const cleanCategory = VALID_CATEGORIES.has(category) ? category : 'Daily Essentials';
  const price = Math.max(1, Math.round(Number(price_per_kg || 0)));

  if (!cleanName || !price) {
    return res.status(400).json({ error: 'Name and valid price per kg are required.' });
  }

  const maxSort = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM vegetables').get().m;
  const info = db
    .prepare(`
      INSERT INTO vegetables (name, local_name, name_ta, category, price_per_kg, in_stock, emoji, image_url, pack_weights, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      cleanName,
      String(local_name || '').trim(),
      String(name_ta || '').trim(),
      cleanCategory,
      price,
      in_stock === false || in_stock === 0 ? 0 : 1,
      String(emoji || '').trim(),
      String(image_url || '').trim(),
      serializePackWeights(pack_weights),
      maxSort + 1
    );

  const created = formatProductRow(
    db.prepare('SELECT * FROM vegetables WHERE id = ?').get(info.lastInsertRowid)
  );
  broadcastCatalogEvent('catalog_update', { product_id: created.id });
  res.status(201).json({ vegetable: created });
});

app.patch('/api/admin/vegetables/bulk', requireOwner, (req, res) => {
  const updates = req.body?.updates;
  if (!Array.isArray(updates) || updates.length === 0) {
    return res.status(400).json({ error: 'No updates provided.' });
  }
  const stmt = db.prepare(`
    UPDATE vegetables
    SET price_per_kg = ?, in_stock = ?, updated_at = datetime('now')
    WHERE id = ?
  `);
  runTransaction(() => {
    for (const row of updates) {
      const price = Math.max(1, Math.round(Number(row.price_per_kg)));
      const inStock = row.in_stock ? 1 : 0;
      stmt.run(price, inStock, Number(row.id));
    }
  });
  const vegetables = db
    .prepare('SELECT * FROM vegetables ORDER BY sort_order ASC, id ASC')
    .all()
    .map(formatProductRow);
  broadcastCatalogEvent('catalog_update', { bulk: true });
  res.json({ vegetables });
});

app.delete('/api/admin/vegetables/:id', requireOwner, (req, res) => {
  db.prepare('DELETE FROM vegetables WHERE id = ?').run(Number(req.params.id));
  broadcastCatalogEvent('catalog_update', { deleted_id: Number(req.params.id) });
  res.json({ ok: true });
});

// B2B Bulk Orders
app.post('/api/b2b/orders', (req, res) => {
  const { business_name, phone, locality, items, recurring_daily, notes } = req.body || {};
  const cleanBiz = String(business_name || '').trim();
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);
  const cleanLocality = String(locality || '').trim() || 'Periyakulam Town';

  if (cleanBiz.length < 2) {
    return res.status(400).json({ error: 'Please enter your hotel/business name.' });
  }
  if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Please add at least one bulk item.' });
  }

  const info = db
    .prepare(`
      INSERT INTO b2b_orders (business_name, phone, locality, items_json, recurring_daily, notes)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      cleanBiz,
      cleanPhone,
      cleanLocality,
      JSON.stringify(items),
      recurring_daily ? 1 : 0,
      String(notes || '').trim()
    );

  const created = db.prepare('SELECT * FROM b2b_orders WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ b2b_order: created });
});

app.get('/api/admin/b2b-orders', requireOwner, (_req, res) => {
  const rows = db.prepare('SELECT * FROM b2b_orders ORDER BY created_at DESC, id DESC LIMIT 100').all();
  res.json({
    b2b_orders: rows.map((r) => ({
      ...r,
      items: (() => {
        try {
          return JSON.parse(r.items_json || '[]');
        } catch {
          return [];
        }
      })(),
    })),
  });
});

// Admin Settings
app.get('/api/admin/settings', requireOwner, (_req, res) => {
  res.json({ settings: getPublicSettings() });
});

app.put('/api/admin/settings', requireOwner, (req, res) => {
  const {
    store_name,
    store_open,
    announcement_banner,
    delivery_slots,
    owner_whatsapp,
    upi_id,
    free_delivery_threshold,
    default_delivery_fee,
    min_order_amount,
    areas,
    new_pin,
  } = req.body || {};

  if (areas !== undefined && !Array.isArray(areas)) {
    return res.status(400).json({ error: 'Areas must be an array.' });
  }
  if (Array.isArray(areas)) {
    for (const area of areas) {
      if (!area || typeof area !== 'object' || !String(area.name || '').trim()) {
        return res.status(400).json({ error: 'Each area must have a valid name.' });
      }
    }
  }
  if (new_pin !== undefined && String(new_pin).trim() !== '') {
    const cleanNewPin = String(new_pin).trim();
    if (!/^\d{4,8}$/.test(cleanNewPin)) {
      return res.status(400).json({ error: 'New PIN must be 4 to 8 digits.' });
    }
    setSetting('admin_pin_hash', bcrypt.hashSync(cleanNewPin, 10));
  }

  if (store_name !== undefined) setSetting('store_name', String(store_name).trim() || 'Azeez Mart');
  if (store_open !== undefined) setSetting('store_open', Boolean(store_open));
  if (announcement_banner !== undefined) {
    setSetting('announcement_banner', String(announcement_banner).trim());
  }
  if (Array.isArray(delivery_slots)) {
    const cleanSlots = delivery_slots.map((s) => String(s).trim()).filter(Boolean);
    if (cleanSlots.length > 0) setSetting('delivery_slots', cleanSlots);
  }
  if (owner_whatsapp !== undefined) {
    const digits = String(owner_whatsapp).replace(/\D/g, '');
    setSetting('owner_whatsapp', digits.length === 10 ? `91${digits}` : digits);
  }
  if (upi_id !== undefined) setSetting('upi_id', String(upi_id).trim());
  if (free_delivery_threshold !== undefined) setSetting('free_delivery_threshold', Math.max(0, Number(free_delivery_threshold)));
  if (default_delivery_fee !== undefined) setSetting('default_delivery_fee', Math.max(0, Number(default_delivery_fee)));
  if (min_order_amount !== undefined) setSetting('min_order_amount', Math.max(0, Number(min_order_amount)));
  if (Array.isArray(areas)) setSetting('areas', areas);

  broadcastCatalogEvent('catalog_update', { settings_updated: true });
  res.json({ settings: getPublicSettings() });
});

// Serve static frontend in production
if (fs.existsSync(CLIENT_DIST)) {
  app.use(
    '/.well-known',
    express.static(path.join(CLIENT_DIST, '.well-known'), {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.json')) {
          res.setHeader('Content-Type', 'application/json');
        }
      },
    })
  );

  app.use(
    express.static(CLIENT_DIST, {
      maxAge: '7d',
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    })
  );

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

const server = app.listen(PORT, () => {
  if (process.env.NODE_ENV === 'production' && !String(process.env.ADMIN_PIN || '').trim()) {
    console.error('ERROR: ADMIN_PIN is not set in production. Set ADMIN_PIN in environment variables to enable owner login.');
  }
  console.log(`Azeez Mart server running on http://localhost:${PORT}`);
});

function gracefulShutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  server.close(() => {
    closeDb();
    process.exit(0);
  });
  setTimeout(() => {
    closeDb();
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'hometown.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export function runTransaction(fn) {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS vegetables (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    local_name TEXT DEFAULT '',
    name_ta TEXT DEFAULT '',
    category TEXT NOT NULL,
    price_per_kg INTEGER NOT NULL,
    in_stock INTEGER NOT NULL DEFAULT 1,
    emoji TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    area TEXT DEFAULT '',
    address TEXT NOT NULL,
    landmark TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'customer',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    customer_id INTEGER NOT NULL REFERENCES customers(id),
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    landmark TEXT DEFAULT '',
    locality TEXT DEFAULT '',
    delivery_slot TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'Pending',
    order_status TEXT NOT NULL DEFAULT 'Pending',
    subtotal INTEGER NOT NULL,
    delivery_fee INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER,
    product_name TEXT NOT NULL,
    weight_grams INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price INTEGER NOT NULL,
    subtotal INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS b2b_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    business_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    locality TEXT NOT NULL,
    items_json TEXT NOT NULL,
    recurring_daily INTEGER NOT NULL DEFAULT 0,
    notes TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS otp_codes (
    phone TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS notification_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel TEXT NOT NULL,
    recipient TEXT DEFAULT '',
    status TEXT NOT NULL,
    detail TEXT DEFAULT '',
    order_number TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS push_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh TEXT NOT NULL,
    auth TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
  CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);
  CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number);
  CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
`);

try {
  db.exec("ALTER TABLE vegetables ADD COLUMN in_stock INTEGER NOT NULL DEFAULT 1");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE vegetables ADD COLUMN image_url TEXT DEFAULT ''");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE vegetables ADD COLUMN name_ta TEXT DEFAULT ''");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE vegetables ADD COLUMN pack_weights TEXT DEFAULT '[\"250g\",\"500g\",\"1kg\"]'");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE customers ADD COLUMN area TEXT DEFAULT ''");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE customers ADD COLUMN role TEXT NOT NULL DEFAULT 'customer'");
} catch {
  // Column already exists
}

try {
  db.exec("ALTER TABLE otp_codes ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0");
} catch {
  // Column already exists
}

if (process.env.ADMIN_PIN_RESET === 'true') {
  db.exec("DELETE FROM settings WHERE key = 'admin_pin_hash'");
}

export function getSetting(key, fallback = null) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return row.value;
  }
}

export function setSetting(key, value) {
  const serialized = typeof value === 'string' ? value : JSON.stringify(value);
  db.prepare(`
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, serialized);
}

export function getPublicSettings() {
  return {
    store_name: getSetting('store_name', 'Azeez Mart'),
    store_open: Boolean(getSetting('store_open', true)),
    announcement_banner: getSetting(
      'announcement_banner',
      'Picked Fresh at 5 AM · Delivered in Your Slot'
    ),
    delivery_slots: getSetting('delivery_slots', [
      'Morning Fresh: 7:00 AM – 10:00 AM',
      'Midday Express: 11:00 AM – 2:00 PM',
      'Evening Mandi: 5:00 PM – 8:00 PM',
    ]),
    owner_whatsapp: String(
      process.env.OWNER_WHATSAPP || getSetting('owner_whatsapp', '919025519125')
    ),
    upi_id: String(getSetting('upi_id', 'azeezmart@upi')),
    free_delivery_threshold: Number(getSetting('free_delivery_threshold', 199)),
    default_delivery_fee: Number(getSetting('default_delivery_fee', 20)),
    min_order_amount: Number(getSetting('min_order_amount', 50)),
    areas: getSetting('areas', []),
  };
}

export function closeDb() {
  try {
    db.close();
  } catch {
    // Already closed
  }
}

export default db;

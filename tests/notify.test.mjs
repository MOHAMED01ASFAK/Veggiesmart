import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'azeez-notify-'));
process.env.DB_PATH = path.join(tmpDir, 'notify.db');

const { default: db, closeDb } = await import('../server/db.js');
const { dispatchOrderNotifications } = await import('../server/notify.js');

const sampleOrder = {
  order_number: 'AZM-2001',
  customer_name: 'Karthik_Raja *Test*',
  phone: '9025519125',
  locality: 'Vadakarai',
  address: '12 Main Rd',
  landmark: 'Bus Stand',
  delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
  payment_method: 'COD',
  delivery_fee: 0,
  total_amount: 240,
  items: [{ product_name: 'Country Tomato', weight_grams: 1000, quantity: 2, subtotal: 240 }],
};

test.after(() => {
  closeDb();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('CallMeBot WhatsApp and Telegram plain-text notifications', async () => {
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  process.env.WHATSAPP_PROVIDER = 'callmebot';
  process.env.CALLMEBOT_APIKEY = 'cb_key_123';
  process.env.OWNER_WHATSAPP = '919025519125';
  process.env.TELEGRAM_BOT_TOKEN = 'tg_tok_1';
  process.env.TELEGRAM_CHAT_ID = '123456';

  const res = await dispatchOrderNotifications(sampleOrder, 'Azeez Mart');
  assert.equal(res.whatsapp.status, 'sent');
  assert.equal(res.telegram.status, 'sent');

  const cbCall = calls.find((c) => c.url.includes('api.callmebot.com/whatsapp.php'));
  assert.ok(cbCall);
  assert.ok(cbCall.url.includes('phone=%2B919025519125'));
  assert.ok(cbCall.url.includes('apikey=cb_key_123'));

  const tgCall = calls.find((c) => c.url.includes('api.telegram.org/bottg_tok_1/sendMessage'));
  assert.ok(tgCall);
  const tgBody = JSON.parse(tgCall.opts.body);
  assert.equal(tgBody.parse_mode, undefined);
  assert.equal(tgBody.chat_id, '123456');
  assert.ok(tgBody.text.includes('AZM-2001'));
});

test('WhatsApp Cloud API text and template (no newlines) and failure logging', async () => {
  const calls = [];
  global.fetch = async (url, opts) => {
    calls.push({ url: String(url), opts });
    return new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 });
  };

  process.env.WHATSAPP_PROVIDER = 'cloud';
  process.env.WHATSAPP_CLOUD_TOKEN = 'meta_tok';
  process.env.WHATSAPP_PHONE_NUMBER_ID = '998877';
  process.env.WHATSAPP_TEMPLATE_NAME = '';
  delete process.env.TELEGRAM_BOT_TOKEN;

  const textRes = await dispatchOrderNotifications(sampleOrder, 'Azeez Mart');
  assert.equal(textRes.whatsapp.status, 'sent');
  const cloudTextBody = JSON.parse(calls[0].opts.body);
  assert.equal(cloudTextBody.type, 'text');

  // Template mode: 5 body params with no newlines
  calls.length = 0;
  process.env.WHATSAPP_TEMPLATE_NAME = 'new_order_alert';
  const orderWithNewlines = {
    ...sampleOrder,
    address: 'Line 1\nLine 2',
  };
  const tplRes = await dispatchOrderNotifications(orderWithNewlines, 'Azeez Mart');
  assert.equal(tplRes.whatsapp.status, 'sent');
  const tplBody = JSON.parse(calls[0].opts.body);
  assert.equal(tplBody.type, 'template');
  const params = tplBody.template.components[0].parameters;
  assert.equal(params.length, 5);
  for (const p of params) {
    assert.equal(/[\r\n]/.test(p.text), false);
  }

  // Failures logged and never thrown
  global.fetch = async () => new Response('Server Error', { status: 500 });
  const failRes = await dispatchOrderNotifications(sampleOrder, 'Azeez Mart');
  assert.equal(failRes.whatsapp.status, 'failed');
  const latestLog = db.prepare('SELECT * FROM notification_log ORDER BY id DESC LIMIT 1').get();
  assert.equal(latestLog.status, 'failed');
});

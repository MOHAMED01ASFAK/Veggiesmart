import webpush from 'web-push';
import db, { getPublicSettings, getSetting, setSetting } from './db.js';

function formatWeightLabel(grams) {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1)}kg`;
  }
  return `${grams}g`;
}

function normalizeWaNumber(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
}

export function getVapidKeys() {
  let keys = getSetting('vapid_keys');
  if (keys && typeof keys === 'object' && keys.publicKey && keys.privateKey) {
    return keys;
  }
  keys = webpush.generateVAPIDKeys();
  setSetting('vapid_keys', keys);
  return keys;
}

function logNotification({ channel, recipient = '', status, detail = '', orderNumber = '' }) {
  try {
    db.prepare(
      'INSERT INTO notification_log (channel, recipient, status, detail, order_number) VALUES (?, ?, ?, ?, ?)'
    ).run(channel, String(recipient), status, String(detail).slice(0, 500), String(orderNumber));
    db.exec(`
      DELETE FROM notification_log
      WHERE id NOT IN (SELECT id FROM notification_log ORDER BY id DESC LIMIT 200)
    `);
  } catch {
    // Logging must never break callers
  }
}

export function formatOrderNotificationText(order, storeName = 'Azeez Mart', { cancelled = false } = {}) {
  const header = cancelled
    ? `CANCELLED ORDER ${order.order_number} — ${storeName}`
    : `NEW ORDER ${order.order_number} — ${storeName}`;
  const itemLines = (order.items || [])
    .map(
      (it) =>
        `- ${it.product_name} (${formatWeightLabel(it.weight_grams)}) x ${it.quantity} = Rs.${it.subtotal}`
    )
    .join('\n');
  const addressFull = [order.locality, order.address, order.landmark ? `Near ${order.landmark}` : '']
    .filter(Boolean)
    .join(', ');

  return [
    header,
    `Customer: ${order.customer_name}`,
    `Phone: +91 ${order.phone}`,
    `Address: ${addressFull}`,
    `Slot: ${order.delivery_slot}`,
    `Payment: ${order.payment_method}`,
    '',
    'Items:',
    itemLines,
    '',
    `Delivery Fee: ${order.delivery_fee === 0 ? 'FREE' : `Rs.${order.delivery_fee}`}`,
    `Total: Rs.${order.total_amount}`,
  ].join('\n');
}

function stripNewlines(str) {
  return String(str || '').replace(/[\r\n]+/g, ', ').trim();
}

async function sendWhatsAppChannel(text, order, orderNumber) {
  const provider = String(process.env.WHATSAPP_PROVIDER || '').trim().toLowerCase();
  const recipient = normalizeWaNumber(getPublicSettings().owner_whatsapp || '919025519125');

  if (!provider) {
    return { status: 'not configured', detail: 'WHATSAPP_PROVIDER not set' };
  }

  if (provider === 'callmebot') {
    const apiKey = String(process.env.CALLMEBOT_APIKEY || '').trim();
    if (!apiKey || !recipient) {
      logNotification({
        channel: 'whatsapp',
        recipient,
        status: 'not configured',
        detail: 'Missing CALLMEBOT_APIKEY or recipient',
        orderNumber,
      });
      return { status: 'not configured', detail: 'Missing CALLMEBOT_APIKEY' };
    }
    const url = `https://api.callmebot.com/whatsapp.php?phone=%2B${encodeURIComponent(
      recipient
    )}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${body}`);
      }
      logNotification({ channel: 'whatsapp', recipient, status: 'sent', detail: 'CallMeBot OK', orderNumber });
      return { status: 'sent', detail: 'CallMeBot OK' };
    } catch (err) {
      logNotification({ channel: 'whatsapp', recipient, status: 'failed', detail: err.message, orderNumber });
      return { status: 'failed', detail: err.message };
    }
  }

  if (provider === 'cloud') {
    const token = String(process.env.WHATSAPP_CLOUD_TOKEN || process.env.WHATSAPP_TOKEN || '').trim();
    const phoneId = String(
      process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_ID || ''
    ).trim();
    const templateName = String(process.env.WHATSAPP_TEMPLATE_NAME || '').trim();

    if (!token || !phoneId || !recipient) {
      logNotification({
        channel: 'whatsapp',
        recipient,
        status: 'not configured',
        detail: 'Missing WHATSAPP_CLOUD_TOKEN or WHATSAPP_PHONE_NUMBER_ID',
        orderNumber,
      });
      return { status: 'not configured', detail: 'Missing Cloud API credentials' };
    }

    const endpoint = `https://graph.facebook.com/v21.0/${phoneId}/messages`;
    let payload;
    if (templateName && order) {
      const addressStr = stripNewlines(
        [order.locality, order.address, order.landmark ? `Near ${order.landmark}` : '']
          .filter(Boolean)
          .join(', ')
      );
      const itemsStr = stripNewlines(
        (order.items || [])
          .map((it) => `${it.product_name} (${formatWeightLabel(it.weight_grams)}) x${it.quantity}`)
          .join(', ')
      );
      payload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'template',
        template: {
          name: templateName,
          language: { code: 'en' },
          components: [
            {
              type: 'body',
              parameters: [
                { type: 'text', text: stripNewlines(order.order_number) },
                { type: 'text', text: stripNewlines(`${order.customer_name} (${order.phone})`) },
                { type: 'text', text: addressStr || 'Periyakulam' },
                { type: 'text', text: itemsStr || 'Fresh Vegetables' },
                { type: 'text', text: stripNewlines(`Rs.${order.total_amount}`) },
              ],
            },
          ],
        },
      };
    } else {
      payload = {
        messaging_product: 'whatsapp',
        to: recipient,
        type: 'text',
        text: { body: text },
      };
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} ${body}`);
      }
      logNotification({ channel: 'whatsapp', recipient, status: 'sent', detail: 'Cloud API OK', orderNumber });
      return { status: 'sent', detail: 'Cloud API OK' };
    } catch (err) {
      logNotification({ channel: 'whatsapp', recipient, status: 'failed', detail: err.message, orderNumber });
      return { status: 'failed', detail: err.message };
    }
  }

  return { status: 'not configured', detail: `Unknown WHATSAPP_PROVIDER: ${provider}` };
}

async function sendTelegramChannel(text, orderNumber) {
  const token = String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
  const chatId = String(process.env.TELEGRAM_CHAT_ID || '').trim();
  if (!token || !chatId) {
    return { status: 'not configured', detail: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID not set' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${body}`);
    }
    logNotification({ channel: 'telegram', recipient: chatId, status: 'sent', detail: 'Telegram OK', orderNumber });
    return { status: 'sent', detail: 'Telegram OK' };
  } catch (err) {
    logNotification({ channel: 'telegram', recipient: chatId, status: 'failed', detail: err.message, orderNumber });
    return { status: 'failed', detail: err.message };
  }
}

async function sendWebPushChannel({ title, body, url = '/admin', orderNumber = '' }) {
  const subs = db.prepare('SELECT * FROM push_subscriptions').all();
  if (!subs.length) {
    return { status: 'not configured', detail: 'No subscribed admin devices' };
  }

  const { publicKey, privateKey } = getVapidKeys();
  const subject = String(process.env.VAPID_SUBJECT || 'mailto:owner@azeezmart.in').trim();
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const payload = JSON.stringify({ title, body, url });
  let sentCount = 0;
  let lastErr = '';

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        sentCount += 1;
      } catch (err) {
        lastErr = err?.message || 'Push failed';
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          db.prepare('DELETE FROM push_subscriptions WHERE id = ?').run(sub.id);
        }
      }
    })
  );

  if (sentCount > 0) {
    logNotification({
      channel: 'push',
      recipient: `${sentCount} device(s)`,
      status: 'sent',
      detail: `Delivered to ${sentCount}/${subs.length}`,
      orderNumber,
    });
    return { status: 'sent', detail: `Delivered to ${sentCount}/${subs.length}` };
  }

  logNotification({
    channel: 'push',
    recipient: `${subs.length} device(s)`,
    status: 'failed',
    detail: lastErr || 'All push deliveries failed',
    orderNumber,
  });
  return { status: 'failed', detail: lastErr || 'All push deliveries failed' };
}

export async function dispatchOrderNotifications(order, storeName = 'Azeez Mart', opts = {}) {
  try {
    const text = formatOrderNotificationText(order, storeName, opts);
    const title = opts.cancelled
      ? `Order Cancelled: ${order.order_number}`
      : `New Order ${order.order_number} (Rs.${order.total_amount})`;
    const body = `${order.customer_name} • ${order.locality} • ${order.delivery_slot}`;

    const [wa, tg, push] = await Promise.allSettled([
      sendWhatsAppChannel(text, order, order.order_number),
      sendTelegramChannel(text, order.order_number),
      sendWebPushChannel({ title, body, url: '/admin', orderNumber: order.order_number }),
    ]);

    return {
      whatsapp: wa.status === 'fulfilled' ? wa.value : { status: 'failed', detail: wa.reason?.message || 'Error' },
      telegram: tg.status === 'fulfilled' ? tg.value : { status: 'failed', detail: tg.reason?.message || 'Error' },
      push: push.status === 'fulfilled' ? push.value : { status: 'failed', detail: push.reason?.message || 'Error' },
    };
  } catch {
    return {
      whatsapp: { status: 'failed', detail: 'Unexpected error' },
      telegram: { status: 'failed', detail: 'Unexpected error' },
      push: { status: 'failed', detail: 'Unexpected error' },
    };
  }
}

export async function sendTestNotification(storeName = 'Azeez Mart') {
  const sampleOrder = {
    order_number: 'TEST-0001',
    customer_name: 'Test Customer',
    phone: '9025519125',
    locality: 'Vadakarai',
    address: 'Main Market Road, Periyakulam',
    landmark: 'Bus Stand',
    delivery_slot: 'Morning Fresh: 7:00 AM – 10:00 AM',
    payment_method: 'COD',
    delivery_fee: 0,
    total_amount: 220,
    items: [{ product_name: 'Country Tomato', weight_grams: 1000, quantity: 2, subtotal: 220 }],
  };
  return dispatchOrderNotifications(sampleOrder, storeName);
}

export function getNotificationStatus() {
  const waProvider = String(process.env.WHATSAPP_PROVIDER || '').trim().toLowerCase();
  const waConfigured =
    (waProvider === 'callmebot' && Boolean(process.env.CALLMEBOT_APIKEY)) ||
    (waProvider === 'cloud' &&
      Boolean(process.env.WHATSAPP_CLOUD_TOKEN || process.env.WHATSAPP_TOKEN) &&
      Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID || process.env.WHATSAPP_PHONE_ID));
  const tgConfigured = Boolean(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);
  const pushSubs = db.prepare('SELECT COUNT(*) AS count FROM push_subscriptions').get().count;
  const recentLogs = db
    .prepare('SELECT * FROM notification_log ORDER BY id DESC LIMIT 25')
    .all();

  return {
    channels: {
      whatsapp: {
        configured: waConfigured,
        provider: waProvider || 'none',
        recipient: normalizeWaNumber(getPublicSettings().owner_whatsapp || '919025519125'),
      },
      telegram: {
        configured: tgConfigured,
      },
      push: {
        configured: pushSubs > 0,
        subscriptions: pushSubs,
      },
    },
    logs: recentLogs,
  };
}

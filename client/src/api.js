export const WEIGHT_OPTIONS = [
  { grams: 250, label: '250g' },
  { grams: 500, label: '500g' },
  { grams: 1000, label: '1kg' },
  { grams: 2000, label: '2kg' },
];

export const CATEGORIES = [
  'All',
  'Vegetables',
  'Fruits',
  'Greens / Keerai',
  'Exotic',
  'Flowers',
  'Daily Essentials',
  'Leafy Greens',
  'Root Vegetables',
  'Gourds & Beans',
];

export function calcWeightPrice(pricePerKg, grams) {
  return Math.round((Number(pricePerKg) * Number(grams)) / 1000);
}

export function formatWeight(grams) {
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${Number.isInteger(kg) ? kg : kg.toFixed(1)}kg`;
  }
  return `${grams}g`;
}

export function buildUpiLink({ upiId, storeName, amount, orderId }) {
  const params = new URLSearchParams({
    pa: upiId || 'azeezmart@upi',
    pn: storeName || 'Azeez Mart',
    am: String(amount),
    cu: 'INR',
    tn: `Order ${orderId}`,
  });
  return `upi://pay?${params.toString()}`;
}

export const PERIYAKULAM_ZONES = [
  'Vadakarai (Periyakulam)',
  'Thenkarai (Periyakulam)',
  'Lakshmipuram (Periyakulam)',
  'Kaikatti (Periyakulam)',
  'Tamaraikulam (Periyakulam)',
  'Endapuli (Periyakulam)',
  'Periyakulam Town',
  'Genguvarpatti',
  'Jeyamangalam',
  'Devadanapatti Road',
];

export const DELIVERY_SLOTS = [
  'Morning Fresh: 7:00 AM – 10:00 AM',
  'Midday Express: 11:00 AM – 2:00 PM',
  'Evening Mandi: 5:00 PM – 8:00 PM',
];

export function playOrderChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.18, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.38);
    });
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

export function buildCustomerStatusWhatsAppUrl(order) {
  const cleanPhone = String(order.phone || '').replace(/\D/g, '').slice(-10);
  let msg = '';
  if (order.order_status === 'Packed') {
    msg = `வணக்கம் ${order.customer_name}! Azeez Mart Periyakulam: உங்கள் ஆர்டர் ${order.order_number} (₹${order.total_amount}) பேக் செய்யப்பட்டுவிட்டது (Packed). விரைவில் டெலிவரி செய்யப்படும்.`;
  } else if (order.order_status === 'Out for Delivery' || order.order_status === 'Shipped') {
    msg = `வணக்கம் ${order.customer_name}! Azeez Mart Periyakulam: உங்கள் ஆர்டர் ${order.order_number} (₹${order.total_amount}) டெலிவரிக்கு புறப்பட்டுவிட்டது (Out for Delivery).`;
  } else {
    msg = `Hello ${order.customer_name}, Azeez Mart Periyakulam update for Order ${order.order_number} (₹${order.total_amount}): Status is now *${order.order_status}*.`;
  }
  return `https://wa.me/91${cleanPhone}?text=${encodeURIComponent(msg)}`;
}

export function getShopWhatsApp(settings) {
  const raw = String(
    import.meta.env.VITE_SHOP_WHATSAPP || settings?.owner_whatsapp || '919025519125'
  ).replace(/\D/g, '');
  return raw.length === 10 ? `91${raw}` : raw;
}

export function buildWhatsAppReceiptUrl({ ownerWhatsapp, storeName, order }) {
  const phone = String(
    import.meta.env.VITE_SHOP_WHATSAPP || ownerWhatsapp || '919025519125'
  ).replace(/\D/g, '');
  const target = phone.length === 10 ? `91${phone}` : phone;
  const orderNum = order.order_number || order.id;
  const lines = [
    `*${storeName} — Order Receipt*`,
    `Order No: *${orderNum}*`,
    `Name: ${order.customer_name}`,
    `Phone: ${order.phone}`,
    `Area: ${order.locality}`,
    `Address: ${order.address}${order.landmark ? ` (${order.landmark})` : ''}`,
    `Slot: ${order.delivery_slot}`,
    `Payment: ${order.payment_method || order.payment_mode}`,
    '',
    '*Items:*',
    ...(order.items || []).map(
      (it) =>
        `• ${it.product_name || it.vegetable_name} (${formatWeight(it.weight_grams)}) x ${it.quantity} = ₹${it.subtotal ?? it.line_total}`
    ),
    '',
    `Subtotal: ₹${order.subtotal}`,
    `Delivery: ${order.delivery_fee === 0 ? 'FREE' : `₹${order.delivery_fee}`}`,
    `*Total: ₹${order.total_amount ?? order.total}*`,
  ];
  return `https://wa.me/${target}?text=${encodeURIComponent(lines.join('\n'))}`;
}

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const AUTH_STORAGE_KEY = 'hv_auth';

export function getAuthSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.phone || !parsed?.role || !parsed?.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setAuthSession(session) {
  if (!session?.phone || !session?.role || !session?.token) return;
  const payload = {
    phone: session.phone,
    role: session.role,
    token: session.token,
    name: session.name || '',
    area: session.area || '',
    address: session.address || '',
  };
  localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload));
  localStorage.setItem('hv_customer_phone', session.phone);
  if (session.area) localStorage.setItem('hv_area', session.area);
  if (session.name || session.address || session.area) {
    try {
      const prev = JSON.parse(localStorage.getItem('hv_customer') || '{}');
      localStorage.setItem(
        'hv_customer',
        JSON.stringify({
          ...prev,
          name: session.name || prev.name || '',
          phone: session.phone,
          locality: session.area || prev.locality || '',
          address: session.address || prev.address || '',
        })
      );
    } catch {
      // ignore storage error
    }
  }
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_STORAGE_KEY);
}

export async function apiFetch(url, options = {}) {
  const targetUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const session = getAuthSession();
  const authHeaders = session?.token ? { Authorization: `Bearer ${session.token}` } : {};
  let res;
  try {
    res = await fetch(targetUrl, {
      credentials: 'include',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error(
      'Unable to connect to the server. Please check your internet connection or ensure the backend server is running.'
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

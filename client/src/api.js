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
    pa: upiId || 'apnamandi@upi',
    pn: storeName || 'Apna Mandi Fresh',
    am: String(amount),
    cu: 'INR',
    tn: `Order ${orderId}`,
  });
  return `upi://pay?${params.toString()}`;
}

export const PERIYAKULAM_ZONES = [
  'Vadakarai (Periyakulam)',
  'Thenkarai (Periyakulam)',
  'Kaikatti (Periyakulam)',
  'Endapuli (Periyakulam)',
  'Lakshmipuram (Periyakulam)',
  'Tamaraikulam (Periyakulam)',
  'Periyakulam Town',
];

export function getShopWhatsApp(settings) {
  const raw = String(
    import.meta.env.VITE_SHOP_WHATSAPP || settings?.owner_whatsapp || '919876543210'
  ).replace(/\D/g, '');
  return raw.length === 10 ? `91${raw}` : raw;
}

export function buildWhatsAppReceiptUrl({ ownerWhatsapp, storeName, order }) {
  const phone = String(
    import.meta.env.VITE_SHOP_WHATSAPP || ownerWhatsapp || '919876543210'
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

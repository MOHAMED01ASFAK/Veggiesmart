import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  apiFetch,
  buildCustomerStatusWhatsAppUrl,
  CATEGORIES,
  formatWeight,
  PERIYAKULAM_ZONES,
} from '../api';
import AdminAlerts from '../components/AdminAlerts';
import { PhoneIcon, RefreshIcon, SearchIcon } from '../components/Icons';
import VegImage from '../components/VegImage';
import {
  isAudioRunning,
  isMuted,
  playFourToneChime,
  setMuted as saveMuted,
  unlockAdminAudio,
} from '../lib/alerts';

function compressImageToWebp(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objUrl);
      const size = 300;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      for (const q of [0.78, 0.65, 0.5, 0.35]) {
        const dataUrl = canvas.toDataURL('image/webp', q);
        if (dataUrl.length <= 34000 || q === 0.35) {
          resolve(dataUrl);
          return;
        }
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Could not read image file'));
    };
    img.src = objUrl;
  });
}

const STATUS_BADGES = {
  Pending: 'bg-amber-100 text-amber-800',
  Ordered: 'bg-amber-100 text-amber-800',
  Confirmed: 'bg-sky-100 text-sky-800',
  Packed: 'bg-blue-100 text-blue-800',
  Shipped: 'bg-purple-100 text-purple-800',
  'Out for Delivery': 'bg-purple-100 text-purple-800',
  Delivered: 'bg-green-100 text-green-800',
  Cancelled: 'bg-red-100 text-red-800',
};

function formatOrderDateTime(raw) {
  if (!raw) return '';
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function printDeliverySlip(order) {
  const win = window.open('', '_blank', 'width=420,height=600');
  if (!win) return;
  const itemsHtml = (order.items || [])
    .map(
      (it) =>
        `<tr><td>${it.product_name} (${formatWeight(it.weight_grams)}) x ${it.quantity}</td><td style="text-align:right">Rs.${it.subtotal}</td></tr>`
    )
    .join('');
  win.document.write(`<!doctype html><html><head><title>Slip ${order.order_number}</title>
    <style>body{font-family:sans-serif;padding:16px;font-size:13px}h2{margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:10px 0}td{padding:4px 0;border-bottom:1px dashed #ccc}.total{font-weight:bold;font-size:15px}</style>
    </head><body>
    <h2>Azeez Mart — Delivery Slip</h2>
    <div>Order: <strong>${order.order_number}</strong> • ${order.delivery_slot}</div>
    <hr/>
    <div><strong>${order.customer_name}</strong> (+91 ${order.phone})</div>
    <div>${order.locality} — ${order.address}${order.landmark ? ` (Near ${order.landmark})` : ''}</div>
    <table>${itemsHtml}</table>
    <div class="total">Total (${order.payment_method} / ${order.payment_status}): Rs.${order.total_amount}</div>
    <script>window.onload=function(){window.print();}</script>
    </body></html>`);
  win.document.close();
}

export default function AdminDashboard({ onNavigate }) {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [pin, setPin] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [tab, setTab] = useState('orders'); // 'orders' | 'b2b' | 'rates' | 'alerts' | 'settings'
  const [orders, setOrders] = useState([]);
  const [b2bOrders, setB2bOrders] = useState([]);
  const [orderFilter, setOrderFilter] = useState('');
  const [routeFilter, setRouteFilter] = useState('');
  const [vegetables, setVegetables] = useState([]);
  const [rateSearch, setRateSearch] = useState('');
  const [editingVeg, setEditingVeg] = useState(null);
  const [dirtyRates, setDirtyRates] = useState(false);
  const [savingRates, setSavingRates] = useState(false);

  const [newVeg, setNewVeg] = useState({
    name: '',
    local_name: '',
    name_ta: '',
    category: 'Daily Essentials',
    price_per_kg: '',
    pack_weights: '250g, 500g, 1kg',
    in_stock: 1,
    image_url: '',
  });
  const [compressingPhoto, setCompressingPhoto] = useState(false);

  const [settings, setSettings] = useState(null);
  const [newPin, setNewPin] = useState('');
  const [toast, setToast] = useState('');
  const [summary, setSummary] = useState({
    latest_id: 0,
    pending_count: 0,
    today_orders: 0,
    today_revenue: 0,
  });
  const [newOrderBannerCount, setNewOrderBannerCount] = useState(0);
  const [muted, setMutedState] = useState(() => isMuted());
  const [audioRunning, setAudioRunning] = useState(() => isAudioRunning());
  const lastSeenIdRef = useRef(0);

  function handleUnauthorized() {
    setAuthenticated(false);
    setPin('');
    document.title = 'Azeez Mart Admin';
  }

  function handleToggleMute(nextMuted) {
    saveMuted(nextMuted);
    setMutedState(nextMuted);
  }

  function showToast(msg) {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  }

  async function loadAllData() {
    const params = new URLSearchParams();
    if (orderFilter) params.set('order_status', orderFilter);
    if (routeFilter) params.set('locality', routeFilter);
    const qs = params.toString() ? `?${params.toString()}` : '';
    try {
      const [ordRes, b2bRes, vegRes, setRes, sumRes] = await Promise.all([
        apiFetch(`/api/admin/orders${qs}`),
        apiFetch('/api/admin/b2b-orders').catch(() => ({ b2b_orders: [] })),
        apiFetch('/api/admin/vegetables'),
        apiFetch('/api/admin/settings'),
        apiFetch('/api/admin/orders/summary'),
      ]);
      setOrders(ordRes.orders || []);
      setB2bOrders(b2bRes.b2b_orders || []);
      setVegetables(vegRes.vegetables || []);
      setSettings(setRes.settings || null);
      if (sumRes) {
        setSummary(sumRes);
        if (!lastSeenIdRef.current) lastSeenIdRef.current = sumRes.latest_id || 0;
      }
      setDirtyRates(false);
    } catch (err) {
      if (err.message.includes('401') || err.message.toLowerCase().includes('authentication')) {
        handleUnauthorized();
      }
    }
  }

  useEffect(() => {
    apiFetch('/api/admin/me')
      .then((res) => {
        setAuthenticated(!!res.authenticated);
        if (res.authenticated) return loadAllData();
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (authenticated) {
      const params = new URLSearchParams();
      if (orderFilter) params.set('order_status', orderFilter);
      if (routeFilter) params.set('locality', routeFilter);
      const qs = params.toString() ? `?${params.toString()}` : '';
      apiFetch(`/api/admin/orders${qs}`)
        .then((res) => setOrders(res.orders || []))
        .catch(() => {});
    }
  }, [orderFilter, routeFilter, authenticated]);

  useEffect(() => {
    const onWinClick = async () => {
      const ok = await unlockAdminAudio();
      if (ok) setAudioRunning(true);
    };
    window.addEventListener('click', onWinClick);
    return () => window.removeEventListener('click', onWinClick);
  }, []);

  useEffect(() => {
    if (!authenticated) return;

    async function pollSummary() {
      try {
        const sum = await apiFetch('/api/admin/orders/summary');
        setSummary(sum);
        const pending = Number(sum.pending_count || 0);
        document.title =
          pending > 0 ? `(${pending}) New orders - Azeez Mart Admin` : 'Azeez Mart Admin';

        if (lastSeenIdRef.current > 0 && sum.latest_id > lastSeenIdRef.current) {
          const diff = sum.latest_id - lastSeenIdRef.current;
          lastSeenIdRef.current = sum.latest_id;
          setNewOrderBannerCount((c) => c + diff);
          playFourToneChime();

          const params = new URLSearchParams();
          if (orderFilter) params.set('order_status', orderFilter);
          if (routeFilter) params.set('locality', routeFilter);
          const qs = params.toString() ? `?${params.toString()}` : '';
          apiFetch(`/api/admin/orders${qs}`)
            .then((res) => setOrders(res.orders || []))
            .catch(() => {});

          if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification('New Azeez Mart Order!', {
                body: `${diff} new order(s) waiting in your dashboard.`,
                icon: '/icons/icon-192.png',
              });
            } catch {
              // ignore
            }
          }
        } else if (lastSeenIdRef.current === 0 && sum.latest_id > 0) {
          lastSeenIdRef.current = sum.latest_id;
        }
      } catch (err) {
        if (err.message.includes('401') || err.message.toLowerCase().includes('authentication')) {
          handleUnauthorized();
        }
      }
    }

    const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
    const es = new EventSource(`${base}/api/events/orders`, { withCredentials: true });

    es.addEventListener('new_order', (e) => {
      try {
        const order = JSON.parse(e.data);
        setOrders((prev) => {
          if (prev.some((o) => o.id === order.id)) return prev;
          return [order, ...prev];
        });
        if (order.id > lastSeenIdRef.current) {
          lastSeenIdRef.current = order.id;
          setNewOrderBannerCount((c) => c + 1);
          playFourToneChime();
          showToast(`New Order ${order.order_number} from ${order.customer_name} (₹${order.total_amount})`);
          if (document.hidden && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`New Azeez Mart Order ${order.order_number}`, {
                body: `${order.customer_name} (${order.locality}) • ₹${order.total_amount} (${order.payment_method})`,
                icon: '/icons/icon-192.png',
              });
            } catch {
              // ignore
            }
          }
        }
        pollSummary();
      } catch {
        // ignore malformed SSE payload
      }
    });

    es.addEventListener('order_updated', (e) => {
      try {
        const updated = JSON.parse(e.data);
        setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        pollSummary();
      } catch {
        // ignore malformed SSE payload
      }
    });

    const summaryInterval = setInterval(pollSummary, 8000);
    const onVis = () => {
      if (!document.hidden) pollSummary();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      es.close();
      clearInterval(summaryInterval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [authenticated, orderFilter, routeFilter]);

  useEffect(() => {
    if (!authenticated || muted || summary.pending_count <= 0) return;
    const repeatTimer = setInterval(() => {
      playFourToneChime();
    }, 10000);
    return () => clearInterval(repeatTimer);
  }, [authenticated, muted, summary.pending_count]);

  const filteredVegetables = useMemo(() => {
    const q = rateSearch.trim().toLowerCase();
    if (!q) return vegetables;
    return vegetables.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.local_name && v.local_name.toLowerCase().includes(q)) ||
        v.category.toLowerCase().includes(q)
    );
  }, [vegetables, rateSearch]);

  async function handleLogin(e) {
    if (e) e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    unlockAdminAudio().then((ok) => {
      if (ok) setAudioRunning(true);
    });
    try {
      await apiFetch('/api/admin/login', {
        method: 'POST',
        body: JSON.stringify({ pin }),
      });
      setAuthenticated(true);
      setPin('');
      await loadAllData();
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await apiFetch('/api/admin/logout', { method: 'POST' });
    handleUnauthorized();
  }

  async function updateOrder(orderId, patch) {
    try {
      const res = await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      showToast(
        `Order ${res.order.order_number} updated (${res.order.order_status} • ${res.order.payment_status})`
      );
    } catch (err) {
      showToast(err.message);
    }
  }

  function updateVegLocal(id, patch) {
    setVegetables((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
    setDirtyRates(true);
  }

  async function toggleStockInstant(veg) {
    const nextStock = veg.in_stock ? 0 : 1;
    try {
      const res = await apiFetch(`/api/admin/products/${veg.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ in_stock: nextStock }),
      });
      setVegetables((prev) => prev.map((v) => (v.id === veg.id ? res.product : v)));
      showToast(`${veg.name} marked ${nextStock ? 'In Stock' : 'Out of Stock'}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveEditedVeg(e) {
    e.preventDefault();
    if (!editingVeg) return;
    try {
      const res = await apiFetch(`/api/admin/products/${editingVeg.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editingVeg.name,
          local_name: editingVeg.local_name,
          name_ta: editingVeg.name_ta,
          category: editingVeg.category,
          price: Number(editingVeg.price_per_kg),
          image_url: editingVeg.image_url,
          pack_weights: editingVeg.pack_weights_text ?? editingVeg.pack_weights,
          in_stock: editingVeg.in_stock ? 1 : 0,
        }),
      });
      setVegetables((prev) => prev.map((v) => (v.id === editingVeg.id ? res.product : v)));
      setEditingVeg(null);
      showToast(`Updated ${res.product.name}`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveSinglePrice(veg) {
    try {
      const res = await apiFetch(`/api/admin/products/${veg.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ price: Number(veg.price_per_kg) }),
      });
      setVegetables((prev) => prev.map((v) => (v.id === veg.id ? res.product : v)));
      showToast(`${veg.name} updated to ₹${res.product.price_per_kg}/kg`);
    } catch (err) {
      showToast(err.message);
    }
  }

  async function saveBulkRates() {
    setSavingRates(true);
    try {
      const updates = vegetables.map((v) => ({
        id: v.id,
        price_per_kg: Number(v.price_per_kg),
        in_stock: v.in_stock ? 1 : 0,
      }));
      const res = await apiFetch('/api/admin/vegetables/bulk', {
        method: 'PATCH',
        body: JSON.stringify({ updates }),
      });
      setVegetables(res.vegetables || []);
      setDirtyRates(false);
      showToast('All mandi rates & stock updated!');
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingRates(false);
    }
  }

  async function handleAddVegetable(e) {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/vegetables', {
        method: 'POST',
        body: JSON.stringify({
          ...newVeg,
          price_per_kg: Number(newVeg.price_per_kg),
        }),
      });
      setVegetables((prev) => [...prev, res.vegetable]);
      setNewVeg({
        name: '',
        local_name: '',
        name_ta: '',
        category: 'Daily Essentials',
        price_per_kg: '',
        pack_weights: '250g, 500g, 1kg',
        in_stock: 1,
        image_url: '',
      });
      showToast('Added new vegetable!');
    } catch (err) {
      showToast(err.message);
    }
  }

  async function handleDeleteVeg(veg) {
    if (!window.confirm(`Delete "${veg.name}" from catalog?`)) return;
    await apiFetch(`/api/admin/vegetables/${veg.id}`, { method: 'DELETE' });
    setVegetables((prev) => prev.filter((v) => v.id !== veg.id));
    showToast('Removed vegetable');
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          new_pin: newPin.trim() || undefined,
        }),
      });
      setSettings(res.settings);
      setNewPin('');
      showToast('Store settings saved!');
    } catch (err) {
      showToast(err.message);
    }
  }

  if (!authChecked) {
    return <div class="p-8 text-center text-sm text-slate-500">Checking session...</div>;
  }

  if (!authenticated) {
    return (
      <div class="flex min-h-screen items-center justify-center bg-slate-100 p-4">
        <form
          onSubmit={handleLogin}
          class="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-md"
        >
          <div class="text-center">
            <h1 class="text-lg font-extrabold text-slate-900">Store Owner Login</h1>
            <p class="mt-1 text-xs text-slate-500">
              Enter your Admin PIN to manage orders &amp; mandi rates
            </p>
          </div>

          {loginError && (
            <div class="mt-3 flex items-center justify-between gap-2 rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
              <span>{loginError}</span>
              <button
                type="button"
                onClick={() => handleLogin()}
                class="shrink-0 rounded bg-red-100 px-2 py-1 font-bold text-red-800 hover:bg-red-200"
              >
                Retry
              </button>
            </div>
          )}

          <div class="mt-4">
            <label class="mb-1 block text-xs font-semibold text-slate-600">Admin PIN</label>
            <input
              type="password"
              required
              placeholder="Enter Admin PIN"
              value={pin}
              onInput={(e) => setPin(e.currentTarget.value)}
              class="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-center text-base tracking-widest focus:border-green-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loggingIn}
            class="mt-4 w-full rounded-xl bg-green-700 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {loggingIn ? 'Signing in...' : 'Unlock Dashboard'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/')}
            class="mt-3 w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            ← Back to Customer Store
          </button>
        </form>
      </div>
    );
  }

  return (
    <div class="min-h-screen bg-slate-50 pb-12">
      {/* Header */}
      <header class="sticky top-0 z-30 border-b border-slate-200 bg-green-800 text-white">
        <div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div class="flex items-center gap-2">
            <h1 class="text-base font-extrabold">Azeez Mart • Owner Dashboard</h1>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleToggleMute(!muted)}
              class={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                muted
                  ? 'bg-slate-700 text-slate-200'
                  : 'bg-amber-400 text-slate-900 hover:bg-amber-300'
              }`}
            >
              {muted ? '🔇 Muted' : '🔔 Sound ON'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-green-900 hover:bg-green-50"
            >
              Store View
            </button>
            <button
              type="button"
              onClick={handleLogout}
              class="rounded-lg bg-green-900/60 px-3 py-1 text-xs font-semibold hover:bg-green-900"
            >
              Logout
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div class="no-scrollbar mx-auto flex max-w-5xl gap-1 overflow-x-auto px-4 pb-2">
          {[
            { id: 'orders', label: `Orders (${orders.length})` },
            { id: 'b2b', label: `B2B Bulk (${b2bOrders.length})` },
            { id: 'rates', label: `Daily Rates & Stock (${vegetables.length})` },
            { id: 'alerts', label: 'Alerts' },
            { id: 'settings', label: 'Store Settings' },
          ].map((t) => (
            <button
              type="button"
              key={t.id}
              onClick={() => {
                setTab(t.id);
                if (t.id === 'orders') setNewOrderBannerCount(0);
              }}
              class={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                tab === t.id
                  ? 'bg-white text-green-900'
                  : 'text-green-100 hover:bg-green-700'
              }`}
            >
              <span>{t.label}</span>
              {t.id === 'orders' && summary.pending_count > 0 && (
                <span class="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900">
                  {summary.pending_count}
                </span>
              )}
            </button>
          ))}
        </div>
      </header>

      {toast && (
        <div class="fixed bottom-4 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      <main class="mx-auto max-w-5xl px-4 pt-4">
        {!audioRunning && !muted && (
          <button
            type="button"
            onClick={async () => {
              const ok = await unlockAdminAudio();
              setAudioRunning(ok);
              playFourToneChime();
            }}
            class="mb-3 w-full rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            🔔 Tap to turn ON the new-order sound
          </button>
        )}

        {newOrderBannerCount > 0 && (
          <button
            type="button"
            onClick={() => {
              setTab('orders');
              setOrderFilter('');
              setNewOrderBannerCount(0);
            }}
            class="mb-3 w-full rounded-xl bg-green-600 px-4 py-2.5 text-center text-xs font-extrabold text-white shadow hover:bg-green-700"
          >
            {newOrderBannerCount} new order(s) received, tap to view
          </button>
        )}

        {/* Stats Row */}
        <div class="mb-4 grid grid-cols-3 gap-2.5">
          <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p class="text-[11px] font-semibold uppercase text-slate-500">Waiting</p>
            <p class="mt-0.5 text-xl font-extrabold text-amber-600">{summary.pending_count}</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p class="text-[11px] font-semibold uppercase text-slate-500">Today&apos;s orders</p>
            <p class="mt-0.5 text-xl font-extrabold text-slate-900">{summary.today_orders}</p>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <p class="text-[11px] font-semibold uppercase text-slate-500">Today&apos;s sales</p>
            <p class="mt-0.5 text-xl font-extrabold text-green-700">₹{summary.today_revenue}</p>
          </div>
        </div>
        {/* LIVE ORDERS TAB */}
        {tab === 'orders' && (
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap gap-1.5">
                {['', 'Pending', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered', 'Cancelled'].map(
                  (st) => (
                    <button
                      type="button"
                      key={st || 'all'}
                      onClick={() => setOrderFilter(st)}
                      class={`rounded-full px-3 py-1 text-xs font-semibold ${
                        orderFilter === st
                          ? 'bg-green-700 text-white'
                          : 'border border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      {st || 'All'}
                    </button>
                  )
                )}
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by Periyakulam Route"
                  value={routeFilter}
                  onChange={(e) => setRouteFilter(e.currentTarget.value)}
                  class="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <option value="">All Routes</option>
                  {(settings?.areas?.length
                    ? settings.areas.map((a) => a.name)
                    : PERIYAKULAM_ZONES
                  ).map((zone) => (
                    <option key={zone} value={zone}>
                      {zone}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={loadAllData}
                  class="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <RefreshIcon className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>
            </div>

            {orders.length === 0 ? (
              <div class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                No orders found for this filter.
              </div>
            ) : (
              <div class="grid gap-3 md:grid-cols-2">
                {orders.map((order) => {
                  const isPending = order.order_status === 'Pending' || order.order_status === 'Ordered';
                  return (
                  <div
                    key={order.id}
                    class={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm ${
                      isPending ? 'border-amber-400 ring-2 ring-amber-400/60' : 'border-slate-200'
                    }`}
                  >
                    <div>
                      <div class="flex items-start justify-between gap-2">
                        <div>
                          <div class="flex items-center gap-1.5">
                            <p class="text-sm font-extrabold text-slate-900">{order.order_number}</p>
                            {isPending && (
                              <span class="rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-900">
                                NEW
                              </span>
                            )}
                          </div>
                          <p class="text-xs text-slate-500">
                            {order.delivery_slot} • {order.payment_method}
                          </p>
                          <p class="text-[11px] text-slate-400">
                            {formatOrderDateTime(order.created_at)}
                          </p>
                        </div>
                        <div class="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateOrder(order.id, {
                                payment_status:
                                  order.payment_status === 'Paid' ? 'Pending' : 'Paid',
                              })
                            }
                            class={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              order.payment_status === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {order.payment_status}
                          </button>
                          <span
                            class={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              STATUS_BADGES[order.order_status] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {order.order_status}
                          </span>
                        </div>
                      </div>

                      <div class="mt-3 rounded-xl bg-slate-50 p-2.5 text-xs">
                        <p class="font-bold text-slate-900">
                          {order.customer_name} • {order.phone}
                        </p>
                        <p class="mt-0.5 text-slate-600">
                          {order.locality} — {order.address}
                          {order.landmark ? ` (Near ${order.landmark})` : ''}
                        </p>
                      </div>

                      <ul class="mt-3 space-y-1 text-xs text-slate-700">
                        {(order.items || []).map((it) => (
                          <li key={it.id} class="flex justify-between">
                            <span>
                              {it.product_name} ({formatWeight(it.weight_grams)}) × {it.quantity}
                            </span>
                            <span class="font-semibold">₹{it.subtotal}</span>
                          </li>
                        ))}
                      </ul>
                      <div class="mt-2 flex justify-between border-t border-slate-100 pt-2 text-sm font-extrabold text-slate-900">
                        <span>Total</span>
                        <span>₹{order.total_amount}</span>
                      </div>
                    </div>

                    <div class="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <div class="flex gap-2">
                        <a
                          href={`tel:${order.phone}`}
                          class="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <PhoneIcon className="w-3.5 h-3.5" />
                          Call
                        </a>
                        <a
                          href={buildCustomerStatusWhatsAppUrl(order)}
                          target="_blank"
                          rel="noopener noreferrer"
                          class="flex flex-1 items-center justify-center rounded-lg bg-green-600 px-2 py-1.5 text-xs font-bold text-white hover:bg-green-700"
                        >
                          Notify Customer on WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => printDeliverySlip(order)}
                          class="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          Print delivery slip
                        </button>
                      </div>

                      <div class="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                        {[
                          { s: 'Confirmed', label: 'Confirm' },
                          { s: 'Packed', label: 'Packed' },
                          { s: 'Out for Delivery', label: 'Out for delivery' },
                          { s: 'Delivered', label: 'Delivered' },
                          { s: 'Cancelled', label: 'Cancel' },
                        ].map((btn) => (
                          <button
                            type="button"
                            key={btn.s}
                            disabled={order.order_status === btn.s}
                            onClick={() => updateOrder(order.id, { order_status: btn.s })}
                            class="rounded-lg border border-slate-200 px-1 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* B2B BULK ORDERS TAB */}
        {tab === 'b2b' && (
          <div class="space-y-3">
            <h2 class="text-base font-bold text-slate-900">B2B Wholesale &amp; Hotel Orders</h2>
            {b2bOrders.length === 0 ? (
              <div class="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                No B2B bulk orders yet.
              </div>
            ) : (
              <div class="grid gap-3 md:grid-cols-2">
                {b2bOrders.map((b) => (
                  <div key={b.id} class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div class="flex items-start justify-between">
                      <div>
                        <p class="text-sm font-extrabold text-slate-900">{b.business_name}</p>
                        <p class="text-xs text-slate-500">
                          {b.phone} • {b.locality}
                        </p>
                      </div>
                      {b.recurring_daily ? (
                        <span class="rounded-full bg-green-100 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                          Daily Morning
                        </span>
                      ) : (
                        <span class="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          One-time
                        </span>
                      )}
                    </div>
                    <ul class="mt-3 space-y-1 text-xs text-slate-700">
                      {(b.items || []).map((it, idx) => (
                        <li key={idx} class="flex justify-between">
                          <span>{it.name}</span>
                          <span class="font-bold">{it.pack}</span>
                        </li>
                      ))}
                    </ul>
                    {b.notes && <p class="mt-2 text-xs text-slate-500">Notes: {b.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* DAILY RATES & STOCK TAB */}
        {tab === 'rates' && (
          <div class="space-y-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="relative min-w-[220px] flex-1">
                <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  placeholder="Search vegetable or Tamil name..."
                  value={rateSearch}
                  onInput={(e) => setRateSearch(e.currentTarget.value)}
                  class="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-green-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={!dirtyRates || savingRates}
                onClick={saveBulkRates}
                class="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white shadow hover:bg-green-800 disabled:opacity-40"
              >
                {savingRates ? 'Saving...' : 'Save All Changes'}
              </button>
            </div>

            <div class="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th class="px-3 py-2.5">Vegetable</th>
                    <th class="px-3 py-2.5">Rate (₹/kg)</th>
                    <th class="px-3 py-2.5">Stock</th>
                    <th class="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  {filteredVegetables.map((v) => (
                    <tr key={v.id}>
                      <td class="px-3 py-2 font-semibold text-slate-900">
                        <div class="flex items-center gap-2.5">
                          <div class="h-9 w-9 shrink-0">
                            <VegImage src={v.image_url} alt={v.name} />
                          </div>
                          <div>
                            <p class="leading-tight">{v.name}</p>
                            {v.local_name && (
                              <p class="text-[11px] font-normal text-slate-500">{v.local_name}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td class="px-3 py-2">
                        <div class="flex items-center gap-1">
                          <input
                            type="number"
                            min="1"
                            value={v.price_per_kg}
                            onInput={(e) =>
                              updateVegLocal(v.id, { price_per_kg: e.currentTarget.value })
                            }
                            class="w-16 rounded-lg border border-slate-300 px-2 py-1 font-bold text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => saveSinglePrice(v)}
                            class="rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                          >
                            Save
                          </button>
                        </div>
                      </td>
                      <td class="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => toggleStockInstant(v)}
                          class={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            v.in_stock
                              ? 'bg-green-100 text-green-800'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {v.in_stock ? 'In Stock' : 'Out of Stock'}
                        </button>
                      </td>
                      <td class="px-3 py-2 text-right">
                        <div class="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditingVeg({
                                ...v,
                                pack_weights_text: Array.isArray(v.pack_weights)
                                  ? v.pack_weights.join(', ')
                                  : '250g, 500g, 1kg',
                              })
                            }
                            class="text-xs font-semibold text-green-700 hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVeg(v)}
                            class="text-xs font-semibold text-red-600 hover:underline"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Edit Product Modal */}
            {editingVeg && (
              <form
                onSubmit={saveEditedVeg}
                class="rounded-2xl border border-green-300 bg-green-50/70 p-4 shadow-sm"
              >
                <div class="flex items-center justify-between">
                  <h3 class="text-sm font-bold text-slate-900">Edit Product: {editingVeg.name}</h3>
                  <button
                    type="button"
                    onClick={() => setEditingVeg(null)}
                    class="text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>
                <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-4">
                  <input
                    type="text"
                    required
                    placeholder="Product Name"
                    value={editingVeg.name}
                    onInput={(e) => setEditingVeg({ ...editingVeg, name: e.currentTarget.value })}
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Local / Tamil Name"
                    value={editingVeg.local_name || ''}
                    onInput={(e) =>
                      setEditingVeg({ ...editingVeg, local_name: e.currentTarget.value })
                    }
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <select
                    value={editingVeg.category}
                    onChange={(e) =>
                      setEditingVeg({ ...editingVeg, category: e.currentTarget.value })
                    }
                    class="rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                  <div class="flex gap-2">
                    <input
                      type="number"
                      required
                      min="1"
                      value={editingVeg.price_per_kg}
                      onInput={(e) =>
                        setEditingVeg({ ...editingVeg, price_per_kg: e.currentTarget.value })
                      }
                      class="w-24 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      class="flex-1 rounded-lg bg-green-700 px-3 py-2 text-xs font-bold text-white hover:bg-green-800"
                    >
                      Update
                    </button>
                  </div>
                </div>
                <div class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Tamil Script (தக்காளி)"
                    value={editingVeg.name_ta || ''}
                    onInput={(e) =>
                      setEditingVeg({ ...editingVeg, name_ta: e.currentTarget.value })
                    }
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Pack weights (250g, 500g, 1kg)"
                    value={editingVeg.pack_weights_text || ''}
                    onInput={(e) =>
                      setEditingVeg({ ...editingVeg, pack_weights_text: e.currentTarget.value })
                    }
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Image URL"
                    value={editingVeg.image_url || ''}
                    onInput={(e) =>
                      setEditingVeg({ ...editingVeg, image_url: e.currentTarget.value })
                    }
                    class="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                  />
                </div>
              </form>
            )}

            {/* Quick Add Seasonal Vegetable */}
            <form
              onSubmit={handleAddVegetable}
              class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <h3 class="text-sm font-bold text-slate-900">+ Add New Vegetable</h3>
              <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder="Name (e.g. Chow Chow)"
                  value={newVeg.name}
                  onInput={(e) => setNewVeg({ ...newVeg, name: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Tamil Name (Seemaikkathirikkai)"
                  value={newVeg.local_name}
                  onInput={(e) => setNewVeg({ ...newVeg, local_name: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <select
                  value={newVeg.category}
                  onChange={(e) => setNewVeg({ ...newVeg, category: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2 py-2 text-xs"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  required
                  min="1"
                  placeholder="₹/kg (e.g. 50)"
                  value={newVeg.price_per_kg}
                  onInput={(e) => setNewVeg({ ...newVeg, price_per_kg: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Tamil Script (e.g. சௌ சௌ)"
                  value={newVeg.name_ta}
                  onInput={(e) => setNewVeg({ ...newVeg, name_ta: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Pack Weights (250g, 500g, 1kg)"
                  value={newVeg.pack_weights}
                  onInput={(e) => setNewVeg({ ...newVeg, pack_weights: e.currentTarget.value })}
                  class="rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <label class="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(newVeg.in_stock)}
                    onChange={(e) =>
                      setNewVeg({ ...newVeg, in_stock: e.currentTarget.checked ? 1 : 0 })
                    }
                  />
                  Available Today (In Stock)
                </label>
              </div>

              <div class="mt-2.5 flex flex-wrap items-center gap-2">
                <input
                  type="url"
                  placeholder="Paste image URL (or upload compressed photo)"
                  value={newVeg.image_url.startsWith('data:') ? '' : newVeg.image_url}
                  onInput={(e) => setNewVeg({ ...newVeg, image_url: e.currentTarget.value })}
                  class="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                />
                <label class="cursor-pointer rounded-lg border border-green-600 bg-green-50 px-3 py-2 text-xs font-bold text-green-700 hover:bg-green-100">
                  {compressingPhoto ? 'Compressing...' : 'Upload / Camera Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    class="hidden"
                    onChange={async (e) => {
                      const file = e.currentTarget.files?.[0];
                      if (!file) return;
                      setCompressingPhoto(true);
                      try {
                        const webpDataUrl = await compressImageToWebp(file);
                        setNewVeg((prev) => ({ ...prev, image_url: webpDataUrl }));
                        showToast('Photo compressed to 300x300 WebP (< 25 KB)');
                      } catch (err) {
                        showToast(err.message);
                      } finally {
                        setCompressingPhoto(false);
                      }
                    }}
                  />
                </label>
                {newVeg.image_url && (
                  <div class="h-9 w-9 shrink-0">
                    <VegImage src={newVeg.image_url} alt={newVeg.name || 'Preview'} />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={compressingPhoto}
                  class="rounded-lg bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-50"
                >
                  Add Vegetable
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ALERTS TAB */}
        {tab === 'alerts' && (
          <AdminAlerts
            muted={muted}
            onToggleMute={handleToggleMute}
            onUnauthorized={handleUnauthorized}
            showToast={showToast}
          />
        )}

        {/* STORE SETTINGS TAB */}
        {tab === 'settings' && settings && (
          <form
            onSubmit={handleSaveSettings}
            class="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h2 class="text-base font-bold text-slate-900">Store &amp; Delivery Settings</h2>
              <button
                type="button"
                onClick={() =>
                  setSettings({ ...settings, store_open: settings.store_open === false })
                }
                class={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
                  settings.store_open !== false
                    ? 'bg-green-100 text-green-800'
                    : 'bg-red-100 text-red-700'
                }`}
              >
                {settings.store_open !== false ? 'Store: OPEN' : 'Store: CLOSED'}
              </button>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Top Announcement Banner
                </label>
                <input
                  type="text"
                  value={settings.announcement_banner || ''}
                  onInput={(e) =>
                    setSettings({ ...settings, announcement_banner: e.currentTarget.value })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Minimum Order Amount (₹)
                </label>
                <input
                  type="number"
                  value={settings.min_order_amount ?? 50}
                  onInput={(e) =>
                    setSettings({ ...settings, min_order_amount: Number(e.currentTarget.value) })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Delivery Slots (comma-separated)
                </label>
                <input
                  type="text"
                  value={
                    Array.isArray(settings.delivery_slots)
                      ? settings.delivery_slots.join(', ')
                      : ''
                  }
                  onInput={(e) =>
                    setSettings({
                      ...settings,
                      delivery_slots: e.currentTarget.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">Store Name</label>
                <input
                  type="text"
                  value={settings.store_name}
                  onInput={(e) => setSettings({ ...settings, store_name: e.currentTarget.value })}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Owner WhatsApp (with 91)
                </label>
                <input
                  type="text"
                  value={settings.owner_whatsapp}
                  onInput={(e) =>
                    setSettings({ ...settings, owner_whatsapp: e.currentTarget.value })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">UPI ID</label>
                <input
                  type="text"
                  value={settings.upi_id}
                  onInput={(e) => setSettings({ ...settings, upi_id: e.currentTarget.value })}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Change Admin PIN (optional)
                </label>
                <input
                  type="password"
                  placeholder="Leave blank to keep current"
                  value={newPin}
                  onInput={(e) => setNewPin(e.currentTarget.value)}
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Free Delivery Above (₹)
                </label>
                <input
                  type="number"
                  value={settings.free_delivery_threshold}
                  onInput={(e) =>
                    setSettings({ ...settings, free_delivery_threshold: Number(e.currentTarget.value) })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label class="mb-1 block text-xs font-semibold text-slate-600">
                  Default Delivery Fee (₹)
                </label>
                <input
                  type="number"
                  value={settings.default_delivery_fee}
                  onInput={(e) =>
                    setSettings({ ...settings, default_delivery_fee: Number(e.currentTarget.value) })
                  }
                  class="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {/* Periyakulam Areas */}
            <div class="border-t border-slate-100 pt-3">
              <div class="flex items-center justify-between">
                <h3 class="text-sm font-bold text-slate-900">Periyakulam Areas / Pincodes Served</h3>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      areas: [
                        ...(settings.areas || []),
                        {
                          name: 'New Ward',
                          pincode: '302001',
                          delivery_fee: settings.default_delivery_fee,
                          free_above: settings.free_delivery_threshold,
                          min_order: 50,
                        },
                      ],
                    })
                  }
                  class="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  + Add Area
                </button>
              </div>

              <div class="mt-2 space-y-2">
                {(settings.areas || []).map((area, idx) => (
                  <div key={idx} class="grid grid-cols-12 gap-1.5 rounded-xl bg-slate-50 p-2">
                    <input
                      type="text"
                      placeholder="Locality"
                      value={area.name}
                      onInput={(e) => {
                        const next = [...settings.areas];
                        next[idx] = { ...area, name: e.currentTarget.value };
                        setSettings({ ...settings, areas: next });
                      }}
                      class="col-span-5 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Pincode"
                      value={area.pincode}
                      onInput={(e) => {
                        const next = [...settings.areas];
                        next[idx] = { ...area, pincode: e.currentTarget.value };
                        setSettings({ ...settings, areas: next });
                      }}
                      class="col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      title="Delivery Fee"
                      placeholder="Fee"
                      value={area.delivery_fee}
                      onInput={(e) => {
                        const next = [...settings.areas];
                        next[idx] = { ...area, delivery_fee: Number(e.currentTarget.value) };
                        setSettings({ ...settings, areas: next });
                      }}
                      class="col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      title="Free Above"
                      placeholder="Free >"
                      value={area.free_above}
                      onInput={(e) => {
                        const next = [...settings.areas];
                        next[idx] = { ...area, free_above: Number(e.currentTarget.value) };
                        setSettings({ ...settings, areas: next });
                      }}
                      class="col-span-2 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = settings.areas.filter((_, i) => i !== idx);
                        setSettings({ ...settings, areas: next });
                      }}
                      class="col-span-1 text-xs font-bold text-red-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              class="rounded-xl bg-green-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-800"
            >
              Save Settings
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

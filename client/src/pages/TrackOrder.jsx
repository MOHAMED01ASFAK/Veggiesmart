import { useEffect, useState } from 'preact/hooks';
import { apiFetch, formatWeight } from '../api';
import { RefreshIcon, SearchIcon } from '../components/Icons';

const STEPS = ['Ordered', 'Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];

function getStepIndex(status) {
  if (status === 'Delivered') return 4;
  if (status === 'Shipped' || status === 'Out for Delivery') return 3;
  if (status === 'Packed') return 2;
  if (status === 'Confirmed') return 1;
  return 0; // Pending or Ordered
}

function StatusStepper({ status }) {
  if (status === 'Cancelled') {
    return (
      <div class="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
        Order Cancelled
      </div>
    );
  }
  const activeIdx = getStepIndex(status);
  return (
    <div class="mt-3 grid grid-cols-5 gap-1">
      {STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <div key={step} class="text-center">
            <div
              class={`mx-auto mb-1 h-2 rounded-full ${
                done ? 'bg-green-600' : 'bg-slate-200'
              }`}
            />
            <span
              class={`block text-[9px] font-semibold leading-tight sm:text-[10px] ${
                done ? 'text-green-800' : 'text-slate-400'
              }`}
            >
              {step}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export default function TrackOrder({ onNavigate }) {
  const [query, setQuery] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('q')) return params.get('q');
    try {
      const saved = JSON.parse(localStorage.getItem('hv_customer') || '{}');
      return saved.phone || '';
    } catch {
      return '';
    }
  });
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');

  async function runSearch(qVal) {
    const clean = String(qVal || '').trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/orders/track/${encodeURIComponent(clean)}`);
      setOrders(data.orders || []);
      setSearched(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (query) {
      runSearch(query);
    }
  }, []);

  useEffect(() => {
    const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
    const es = new EventSource(`${base}/api/events/catalog`);
    es.addEventListener('order_status', (e) => {
      try {
        const update = JSON.parse(e.data);
        setOrders((prev) =>
          prev.map((o) =>
            o.id === update.id || o.order_number === update.order_number
              ? {
                  ...o,
                  order_status: update.order_status,
                  payment_status: update.payment_status ?? o.payment_status,
                }
              : o
          )
        );
      } catch {
        // ignore malformed SSE payload
      }
    });
    return () => es.close();
  }, []);

  useEffect(() => {
    if (!query) return;
    const hasActive = orders.some(
      (o) => o.order_status !== 'Delivered' && o.order_status !== 'Cancelled'
    );
    if (!hasActive) return;
    const timer = setInterval(() => {
      runSearch(query);
    }, 20000);
    return () => clearInterval(timer);
  }, [orders, query]);

  async function handleCancelOrder(orderNumber) {
    if (!window.confirm(`Cancel order ${orderNumber}?`)) return;
    try {
      const res = await apiFetch(`/api/orders/${encodeURIComponent(orderNumber)}/cancel`, {
        method: 'POST',
      });
      setOrders((prev) =>
        prev.map((o) => (o.order_number === orderNumber ? res.order : o))
      );
    } catch (err) {
      setError(err.message);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runSearch(query);
  }

  return (
    <div class="min-h-screen bg-slate-50">
      <header class="border-b border-slate-200 bg-green-700 text-white">
        <div class="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="rounded-lg bg-green-800/60 px-2.5 py-1 text-xs font-semibold hover:bg-green-800"
            >
              ← Store
            </button>
            <h1 class="text-base font-bold">My Orders & Live Tracking</h1>
          </div>
        </div>
      </header>

      <main class="mx-auto max-w-3xl px-4 py-6">
        <form onSubmit={handleSubmit} class="flex gap-2">
          <div class="relative flex-1">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Enter 10-digit Mobile or Order No. (e.g. AZM-1001)"
              value={query}
              onInput={(e) => setQuery(e.currentTarget.value)}
              class="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-green-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            class="rounded-xl bg-green-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {loading ? '...' : 'Track'}
          </button>
        </form>

        {error && (
          <div class="mt-4 flex items-center justify-between gap-2 rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => runSearch(query)}
              class="shrink-0 rounded-lg bg-red-100 px-2.5 py-1 font-bold text-red-800 hover:bg-red-200"
            >
              Retry
            </button>
          </div>
        )}

        {searched && orders.length === 0 && !loading && !error && (
          <div class="mt-8 rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p class="font-bold text-slate-800">No orders found for &ldquo;{query}&rdquo;</p>
            <p class="mt-1 text-xs text-slate-500">
              Double-check your 10-digit mobile number or Order Number, or place a new order from the store.
            </p>
          </div>
        )}

        <div class="mt-5 space-y-4">
          {orders.map((order) => (
            <div key={order.id} class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <p class="text-sm font-extrabold text-slate-900">{order.order_number}</p>
                  <p class="text-xs text-slate-500">
                    {order.delivery_slot} • {order.locality}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => runSearch(query)}
                  class="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <RefreshIcon className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>

              <StatusStepper status={order.order_status} />

              <div class="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <p class="font-semibold text-slate-800">
                  {order.customer_name} ({order.phone})
                </p>
                {(order.address || order.landmark) && (
                  <p class="mt-0.5">
                    {order.address}
                    {order.landmark ? ` • Near ${order.landmark}` : ''}
                  </p>
                )}

                <ul class="mt-3 space-y-1">
                  {(order.items || []).map((it) => (
                    <li key={it.id} class="flex justify-between">
                      <span>
                        {it.product_name} ({formatWeight(it.weight_grams)}) × {it.quantity}
                      </span>
                      <span class="font-semibold text-slate-800">₹{it.subtotal}</span>
                    </li>
                  ))}
                </ul>

                <div class="mt-2 flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900">
                  <span>
                    Total ({order.payment_method} • {order.payment_status})
                  </span>
                  <span>₹{order.total_amount}</span>
                </div>

                {(order.order_status === 'Pending' || order.order_status === 'Ordered') && (
                  <div class="mt-3 border-t border-slate-100 pt-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleCancelOrder(order.order_number)}
                      class="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
                    >
                      Cancel this order
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

import { useState } from 'preact/hooks';
import { apiFetch, formatWeight } from '../api';

export default function InlineTrackOrder({ defaultPhone, onNavigate }) {
  const [query, setQuery] = useState(defaultPhone || '');
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState('');

  async function handleTrack(e) {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    setSearched(true);
    try {
      const res = await apiFetch(`/api/orders/track?q=${encodeURIComponent(clean)}`);
      setOrders(res.orders || []);
    } catch (err) {
      setError(err.message);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }

  const latest = orders[0];

  return (
    <section id="track-order" class="mx-auto max-w-4xl px-4 py-8 sm:px-8">
      <div class="rounded-3xl border-2 border-emerald-100 bg-white p-6 shadow-card sm:p-8">
        <div class="mb-4 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <span class="mb-1 inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-azeez-green">
              🚚 Doorstep Dispatch Status
            </span>
            <h3 class="font-display text-2xl font-bold text-azeez-green">
              Track Your Azeez Mart Order
            </h3>
            <p class="text-xs text-gray-500 sm:text-sm">
              Enter your registered mobile number or Order ID (e.g.,{' '}
              <span class="font-mono font-bold text-azeez-purple">AZM-1001</span>) to view your live
              status.
            </p>
          </div>

          <form onSubmit={handleTrack} class="flex w-full gap-2 md:w-auto">
            <input
              type="text"
              required
              placeholder="Phone or AZM-1001..."
              value={query}
              onInput={(e) => setQuery(e.currentTarget.value)}
              class="w-full flex-1 rounded-full border border-emerald-200 px-4 py-2.5 text-sm focus:border-azeez-green focus:outline-none md:w-52"
            />
            <button
              type="submit"
              disabled={loading}
              class="whitespace-nowrap rounded-full bg-azeez-green px-5 py-2.5 font-display text-sm font-bold text-white transition hover:bg-emerald-800 disabled:opacity-50"
            >
              {loading ? '...' : 'Track'}
            </button>
          </form>
        </div>

        {error && (
          <p class="rounded-2xl bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
            {error}
          </p>
        )}

        {searched && !loading && !error && !latest && (
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs font-medium text-azeez-green">
            No matching orders found for your account.{' '}
            <button
              type="button"
              onClick={() => onNavigate('/track')}
              class="font-bold underline hover:text-emerald-700"
            >
              Open My Orders page →
            </button>
          </div>
        )}

        {latest && (
          <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm">
            <div class="flex flex-col justify-between gap-2 border-b border-emerald-200 pb-2 sm:flex-row sm:items-center">
              <div>
                <span class="font-mono text-xs font-bold text-azeez-purple">
                  #{latest.order_number}
                </span>
                <h4 class="font-display text-base font-bold text-azeez-green">
                  {latest.customer_name} ({latest.locality})
                </h4>
                <p class="text-xs text-gray-600">
                  Slot: <strong>{latest.delivery_slot}</strong>
                </p>
              </div>
              <span class="self-start rounded-full bg-azeez-gold px-3.5 py-1 font-display text-xs font-bold text-azeez-green shadow-sm sm:self-center">
                🚚 {latest.order_status}
              </span>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-gray-700">
              <span>
                Items:{' '}
                {(latest.items || [])
                  .map((i) => `${i.product_name} (${formatWeight(i.weight_grams)}) ×${i.quantity}`)
                  .join(', ')}
              </span>
              <span class="font-bold text-azeez-green">Total: ₹{latest.total_amount}</span>
            </div>
            {orders.length > 1 && (
              <div class="mt-2 border-t border-emerald-200/70 pt-2 text-right">
                <button
                  type="button"
                  onClick={() => onNavigate('/track')}
                  class="text-xs font-bold text-azeez-green underline hover:text-emerald-700"
                >
                  View all {orders.length} orders →
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

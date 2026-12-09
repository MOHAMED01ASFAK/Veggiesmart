import { useEffect, useState } from 'preact/hooks';
import { apiFetch, PERIYAKULAM_ZONES } from '../api';
import { CheckIcon } from '../components/Icons';

const PACK_SIZES = ['5kg', '10kg', '25kg'];

export default function B2BPortal({ onNavigate }) {
  const [vegetables, setVegetables] = useState([]);
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState(PERIYAKULAM_ZONES[0]);
  const [recurringDaily, setRecurringDaily] = useState(true);
  const [notes, setNotes] = useState('');
  const [selectedPacks, setSelectedPacks] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    apiFetch('/api/catalog')
      .then((res) => setVegetables((res.vegetables || []).slice(0, 15)))
      .catch(() => {});
  }, []);

  function setPack(vegId, pack) {
    setSelectedPacks((prev) => {
      if (prev[vegId] === pack) {
        const next = { ...prev };
        delete next[vegId];
        return next;
      }
      return { ...prev, [vegId]: pack };
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const items = Object.entries(selectedPacks).map(([id, pack]) => {
      const veg = vegetables.find((v) => v.id === Number(id));
      return { product_id: Number(id), name: veg?.name || 'Item', pack };
    });
    if (items.length === 0) {
      setError('Please select at least one bulk pack (5kg, 10kg, or 25kg).');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/b2b/orders', {
        method: 'POST',
        body: JSON.stringify({
          business_name: businessName,
          phone,
          locality,
          items,
          recurring_daily: recurringDaily,
          notes,
        }),
      });
      setSubmitted(res.b2b_order);
      setSelectedPacks({});
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div class="min-h-screen bg-slate-50 pb-12">
      <header class="border-b border-slate-200 bg-green-700 text-white">
        <div class="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="rounded-lg bg-green-800/60 px-2.5 py-1 text-xs font-semibold hover:bg-green-800"
            >
              ← Store
            </button>
            <h1 class="text-base font-bold">B2B Bulk &amp; Hotel Orders</h1>
          </div>
          <span class="text-xs text-green-100">Azeez Mart • Periyakulam</span>
        </div>
      </header>

      <main class="mx-auto max-w-4xl px-4 py-6">
        {submitted ? (
          <div class="rounded-2xl border border-green-200 bg-white p-6 text-center shadow-sm">
            <div class="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-green-600 text-white">
              <CheckIcon className="w-6 h-6" />
            </div>
            <h2 class="text-lg font-extrabold text-slate-900">Bulk Order Submitted!</h2>
            <p class="mt-1 text-xs text-slate-600">
              {submitted.business_name} ({submitted.phone}) • {submitted.locality}
            </p>
            <button
              type="button"
              onClick={() => setSubmitted(null)}
              class="mt-4 rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white"
            >
              Place Another Bulk Order
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} class="space-y-4">
            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="text-sm font-bold text-slate-900">
                Hotel / Mess Hall / Caterer Details
              </h2>
              {error && (
                <div class="mt-2 rounded-lg bg-red-50 p-2.5 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}
              <div class="mt-3 grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="Business / Hotel Name"
                  value={businessName}
                  onInput={(e) => setBusinessName(e.currentTarget.value)}
                  class="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="10-digit Mobile Number"
                  value={phone}
                  onInput={(e) => setPhone(e.currentTarget.value.replace(/\D/g, '').slice(0, 10))}
                  class="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <select
                  value={locality}
                  onChange={(e) => setLocality(e.currentTarget.value)}
                  class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PERIYAKULAM_ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>
              <label class="mt-3 flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={recurringDaily}
                  onChange={(e) => setRecurringDaily(e.currentTarget.checked)}
                />
                Recurring Daily Morning Delivery (6:30 AM)
              </label>
              <input
                type="text"
                placeholder="Special notes (optional)"
                value={notes}
                onInput={(e) => setNotes(e.currentTarget.value)}
                class="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div class="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 class="mb-3 text-sm font-bold text-slate-900">
                Select Bulk Packs (5kg / 10kg / 25kg)
              </h2>
              <div class="divide-y divide-slate-100">
                {vegetables.map((v) => (
                  <div key={v.id} class="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p class="text-sm font-bold text-slate-900">{v.name}</p>
                      <p class="text-xs text-slate-500">
                        {v.name_ta || v.local_name} • ₹{v.price_per_kg}/kg
                      </p>
                    </div>
                    <div class="flex gap-1.5">
                      {PACK_SIZES.map((pk) => (
                        <button
                          type="button"
                          key={pk}
                          onClick={() => setPack(v.id, pk)}
                          class={`rounded-lg border px-3 py-1 text-xs font-bold ${
                            selectedPacks[v.id] === pk
                              ? 'border-green-600 bg-green-600 text-white'
                              : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {pk}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              class="w-full rounded-xl bg-green-700 py-3 text-sm font-bold text-white shadow hover:bg-green-800 disabled:opacity-60"
            >
              {submitting
                ? 'Submitting Bulk Order...'
                : `Submit Bulk Order (${Object.keys(selectedPacks).length} items)`}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

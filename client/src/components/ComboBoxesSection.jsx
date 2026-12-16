import { calcWeightPrice } from '../api';
import { MARKETING_CONFIG } from '../config/marketing';

function resolveBoxItems(box, vegetables) {
  const matched = [];
  for (const spec of box.items) {
    const found = vegetables.find(
      (v) => v.in_stock && v.name.toLowerCase().includes(spec.match.toLowerCase())
    );
    if (found) {
      matched.push({
        veg: found,
        weight_grams: spec.weight_grams,
        quantity: spec.quantity || 1,
        line_total: calcWeightPrice(found.price_per_kg, spec.weight_grams) * (spec.quantity || 1),
      });
    }
  }
  const total = matched.reduce((sum, item) => sum + item.line_total, 0);
  return { matched, total };
}

export default function ComboBoxesSection({ vegetables, onAddComboItems, storeOpen = true }) {
  const boxes = MARKETING_CONFIG.comboBoxes;
  if (!boxes || boxes.length === 0) return null;

  return (
    <section id="boxes" class="mx-auto max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
      <div class="mx-auto mb-10 max-w-2xl text-center">
        <span class="mb-2 inline-block rounded-full bg-purple-100 px-4 py-1 text-xs font-bold uppercase tracking-wider text-azeez-purple">
          🎁 Quick Family Baskets
        </span>
        <h2 class="mb-2 font-display text-3xl font-bold text-azeez-green sm:text-4xl">
          Azeez Mart Harvest Combos
        </h2>
        <p class="text-sm text-gray-600 sm:text-base">
          One-tap curated baskets priced live from today&apos;s Periyakulam mandi rates.
        </p>
      </div>

      <div class="grid grid-cols-1 gap-6 md:grid-cols-3 md:gap-7">
        {boxes.map((box) => {
          const { matched, total } = resolveBoxItems(box, vegetables);
          const isFeatured = Boolean(box.featured);
          const canAdd = storeOpen && matched.length > 0;

          return (
            <div
              key={box.id}
              class={`relative flex flex-col justify-between rounded-3xl p-6 sm:p-7 transition ${
                isFeatured
                  ? 'transform border-4 border-azeez-gold bg-azeez-green text-white shadow-float md:-translate-y-3'
                  : 'border-2 border-emerald-100 bg-white shadow-card hover:-translate-y-1'
              }`}
            >
              {isFeatured && box.badge && (
                <div class="absolute -top-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-azeez-gold px-4 py-1 font-display text-xs font-bold uppercase tracking-wider text-azeez-purple shadow">
                  {box.badge}
                </div>
              )}

              <div>
                <div class={`mb-4 flex items-center justify-between ${isFeatured ? 'mt-2' : ''}`}>
                  <span class="text-4xl">{box.emoji}</span>
                  <span
                    class={`rounded-full px-3 py-1 text-xs font-bold ${
                      isFeatured
                        ? 'bg-white/15 text-azeez-gold'
                        : box.id === 'salad-detox'
                          ? 'bg-purple-100 text-azeez-purple'
                          : 'bg-emerald-100 text-azeez-green'
                    }`}
                  >
                    {box.audience}
                  </span>
                </div>

                <h3
                  class={`mb-1 font-display text-2xl font-bold ${
                    isFeatured ? 'text-white' : 'text-azeez-green'
                  }`}
                >
                  {box.title}
                </h3>
                <p
                  class={`mb-4 text-xs sm:text-sm ${
                    isFeatured ? 'text-emerald-200' : 'text-gray-500'
                  }`}
                >
                  {box.subtitle} • {matched.length} items in stock
                </p>

                <ul
                  class={`mb-6 space-y-2 text-xs sm:text-sm ${
                    isFeatured ? 'text-emerald-50' : 'text-gray-700'
                  }`}
                >
                  {box.highlights.map((line) => (
                    <li key={line}>✔ {line}</li>
                  ))}
                </ul>
              </div>

              <div
                class={`flex items-center justify-between border-t pt-4 ${
                  isFeatured ? 'border-white/15' : 'border-gray-100'
                }`}
              >
                <div>
                  <span
                    class={`block text-[11px] font-semibold ${
                      isFeatured ? 'text-emerald-200' : 'text-gray-400'
                    }`}
                  >
                    Live Mandi Total
                  </span>
                  <span
                    class={`font-display text-2xl font-bold sm:text-3xl ${
                      isFeatured ? 'text-azeez-gold' : 'text-azeez-green'
                    }`}
                  >
                    ₹{total}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!canAdd}
                  onClick={() => onAddComboItems(matched, box.title)}
                  class={`rounded-full px-5 py-2.5 font-display text-sm font-bold transition disabled:opacity-50 ${
                    isFeatured
                      ? 'bg-azeez-gold text-azeez-green shadow-md hover:bg-yellow-300'
                      : 'bg-azeez-green text-white hover:bg-emerald-800'
                  }`}
                >
                  + Add Box
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

import { calcWeightPrice, WEIGHT_OPTIONS } from '../api';
import { UI_TEXT } from '../i18n';
import { HeartIcon } from './Icons';
import VegImage from './VegImage';

export default function VegCard({
  veg,
  lang = 'en',
  selectedWeight,
  onSelectWeight,
  qtyInCart,
  onAdd,
  onUpdateQty,
  onQuickView,
  wishlisted = false,
  onToggleWishlist,
}) {
  const t = UI_TEXT[lang] || UI_TEXT.en;
  const unitPrice = calcWeightPrice(veg.price_per_kg, selectedWeight);
  const outOfStock = !veg.in_stock;
  const primaryTitle = lang === 'ta' && veg.name_ta ? veg.name_ta : veg.name;
  const secondaryTitle = lang === 'ta' ? veg.name : veg.local_name;

  return (
    <div
      class={`flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-sm transition ${
        outOfStock
          ? 'border-slate-200 opacity-70'
          : 'border-slate-200 hover:border-green-400 hover:shadow-md'
      }`}
    >
      <div class="min-w-0">
        <div class="relative bg-slate-100 p-2 pb-0">
          <button
            type="button"
            onClick={() => onQuickView && onQuickView(veg)}
            class="block w-full overflow-hidden rounded-lg text-left focus:outline-none"
          >
            <VegImage
              src={veg.image_url}
              alt={veg.name}
              category={veg.category}
              className="transition duration-300 hover:scale-[1.03]"
            />
          </button>

          {onToggleWishlist && (
            <button
              type="button"
              onClick={() => onToggleWishlist(veg.id)}
              aria-label={wishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
              class={`absolute left-3 top-3 rounded-full bg-white/95 p-1.5 shadow-sm transition ${
                wishlisted ? 'text-red-500' : 'text-slate-400 hover:text-red-500'
              }`}
            >
              <HeartIcon className="w-4 h-4" filled={wishlisted} />
            </button>
          )}

          <span class="absolute right-3 top-3 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-slate-800 shadow-sm">
            ₹{veg.price_per_kg}/kg
          </span>

          {outOfStock && (
            <div class="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/45">
              <span class="rounded-lg bg-white px-2.5 py-1 text-xs font-bold text-slate-800">
                {t.outOfStock}
              </span>
            </div>
          )}
        </div>

        <div class="px-3 pt-2.5">
          <button
            type="button"
            onClick={() => onQuickView && onQuickView(veg)}
            class="block w-full text-left focus:outline-none"
          >
            <h3 class="truncate text-sm font-bold leading-snug text-slate-900 hover:text-green-700">
              {primaryTitle}
            </h3>
            <p class="min-h-[1rem] truncate text-xs text-slate-500">
              {secondaryTitle || '\u00A0'}
            </p>
          </button>

          {/* Weight Selector */}
          <div class="mt-2 grid grid-cols-3 gap-1">
            {WEIGHT_OPTIONS.slice(0, 3).map((w) => (
              <button
                type="button"
                key={w.grams}
                disabled={outOfStock}
                onClick={() => onSelectWeight(veg.id, w.grams)}
                class={`rounded-md border px-1 py-1 text-[11px] font-semibold transition ${
                  selectedWeight === w.grams
                    ? 'border-green-600 bg-green-50 text-green-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div class="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2.5">
        <span class="text-base font-extrabold text-slate-900">₹{unitPrice}</span>

        {outOfStock ? (
          <span class="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-500">
            {t.unavailable}
          </span>
        ) : qtyInCart > 0 ? (
          <div class="flex items-center rounded-lg border border-green-600 bg-green-600 text-white">
            <button
              type="button"
              onClick={() => onUpdateQty(veg.id, selectedWeight, qtyInCart - 1)}
              class="px-2 py-1 text-sm font-bold"
              aria-label="Decrease quantity"
            >
              −
            </button>
            <span class="px-1.5 text-xs font-bold">{qtyInCart}</span>
            <button
              type="button"
              onClick={() => onUpdateQty(veg.id, selectedWeight, qtyInCart + 1)}
              class="px-2 py-1 text-sm font-bold"
              aria-label="Increase quantity"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onAdd(veg, selectedWeight)}
            class="rounded-lg border border-green-600 bg-green-50 px-3 py-1.5 text-xs font-bold text-green-700 transition hover:bg-green-600 hover:text-white"
          >
            {t.add}
          </button>
        )}
      </div>
    </div>
  );
}

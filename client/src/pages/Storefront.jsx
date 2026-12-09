import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  apiFetch,
  calcWeightPrice,
  CATEGORIES,
  getShopWhatsApp,
  WEIGHT_OPTIONS,
} from '../api';
import CartDrawer from '../components/CartDrawer';
import { AzeezLogo, CartIcon, CloseIcon, HeartIcon, PinIcon, SearchIcon, TruckIcon } from '../components/Icons';
import VegCard from '../components/VegCard';
import VegImage from '../components/VegImage';
import { CATEGORY_LABELS_TA, UI_TEXT } from '../i18n';

const QUICK_CHIPS = [
  { label: 'Tomato', labelTa: 'தக்காளி', query: 'Tomato' },
  { label: 'Onion', labelTa: 'வெங்காயம்', query: 'Onion' },
  { label: 'Potato', labelTa: 'உருளை', query: 'Potato' },
  { label: 'Carrot', labelTa: 'கேரட்', query: 'Carrot' },
  { label: 'Coriander', labelTa: 'கொத்தமல்லி', query: 'Coriander' },
  { label: 'Mushroom', labelTa: 'காளான்', query: 'Mushroom' },
];

function QuickViewModal({ veg, lang, selectedWeight, onSelectWeight, qtyInCart, onAdd, onUpdateQty, onClose }) {
  if (!veg) return null;
  const unitPrice = calcWeightPrice(veg.price_per_kg, selectedWeight);
  const outOfStock = !veg.in_stock;
  const primaryTitle = lang === 'ta' && veg.name_ta ? veg.name_ta : veg.name;
  const secondaryTitle = lang === 'ta' ? veg.name : veg.local_name;

  return (
    <div
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        class="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="relative bg-slate-100 p-3 pb-0">
          <VegImage src={veg.image_url} alt={veg.name} />
          <button
            type="button"
            onClick={onClose}
            class="absolute right-5 top-5 rounded-full bg-white/90 p-1.5 text-slate-700 shadow hover:bg-white"
            aria-label="Close quick view"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
          <span class="absolute left-5 top-5 rounded-full bg-green-700 px-2.5 py-0.5 text-xs font-bold text-white shadow">
            {lang === 'ta' ? CATEGORY_LABELS_TA[veg.category] || veg.category : veg.category}
          </span>
        </div>

        <div class="p-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <h2 class="text-lg font-extrabold text-slate-900">{primaryTitle}</h2>
              {secondaryTitle && <p class="text-sm text-slate-500">{secondaryTitle}</p>}
            </div>
            <span class="rounded-lg bg-green-50 px-2.5 py-1 text-xs font-bold text-green-800">
              ₹{veg.price_per_kg}/kg
            </span>
          </div>

          <p class="mt-3 text-xs font-semibold text-slate-600">Select Pack Size</p>
          <div class="mt-1.5 grid grid-cols-3 gap-1.5">
            {WEIGHT_OPTIONS.slice(0, 3).map((w) => (
              <button
                type="button"
                key={w.grams}
                disabled={outOfStock}
                onClick={() => onSelectWeight(veg.id, w.grams)}
                class={`rounded-lg border py-2 text-xs font-bold transition ${
                  selectedWeight === w.grams
                    ? 'border-green-600 bg-green-50 text-green-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <div class="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
            <div>
              <p class="text-[11px] text-slate-500">Pack Price</p>
              <p class="text-xl font-extrabold text-slate-900">₹{unitPrice}</p>
            </div>

            {outOfStock ? (
              <span class="rounded-xl bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-500">
                Out of Stock
              </span>
            ) : qtyInCart > 0 ? (
              <div class="flex items-center rounded-xl border border-green-600 bg-green-600 text-white">
                <button
                  type="button"
                  onClick={() => onUpdateQty(veg.id, selectedWeight, qtyInCart - 1)}
                  class="px-4 py-2 text-base font-bold"
                >
                  −
                </button>
                <span class="px-2 text-sm font-bold">{qtyInCart}</span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(veg.id, selectedWeight, qtyInCart + 1)}
                  class="px-4 py-2 text-base font-bold"
                >
                  +
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onAdd(veg, selectedWeight)}
                class="rounded-xl bg-green-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-green-800"
              >
                + Add to Basket
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Storefront({ onNavigate, auth, onLogout }) {
  const isOwner = auth?.role === 'owner';
  const [lang, setLang] = useState(() => localStorage.getItem('hv_lang') || 'en');
  const t = UI_TEXT[lang] || UI_TEXT.en;

  const [vegetables, setVegetables] = useState([]);
  const [settings, setSettings] = useState({
    store_name: 'Azeez Mart',
    free_delivery_threshold: 300,
    default_delivery_fee: 25,
    min_order_amount: 50,
    areas: [],
  });
  const [loading, setLoading] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  const [selectedAreaName, setSelectedAreaName] = useState(
    () => auth?.area || localStorage.getItem('hv_area') || ''
  );
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [weights, setWeights] = useState({});
  const [quickViewVeg, setQuickViewVeg] = useState(null);
  const [wishlistIds, setWishlistIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hv_wishlist') || '[]');
    } catch {
      return [];
    }
  });
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hv_cart') || '[]');
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    localStorage.setItem('hv_lang', lang);
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('hv_wishlist', JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem('hv_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    let mounted = true;
    apiFetch('/api/catalog')
      .then((data) => {
        if (!mounted) return;
        setVegetables(data.vegetables || []);
        if (data.settings) {
          setSettings(data.settings);
          localStorage.setItem('hv_catalog_cache', JSON.stringify(data));
          if (!selectedAreaName && data.settings.areas?.length) {
            setSelectedAreaName(data.settings.areas[0].name);
          }
        }
        setOfflineMode(false);
      })
      .catch(() => {
        if (!mounted) return;
        const cached = localStorage.getItem('hv_catalog_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          setVegetables(parsed.vegetables || []);
          if (parsed.settings) setSettings(parsed.settings);
          setOfflineMode(true);
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const selectedArea = useMemo(() => {
    const areas = settings.areas || [];
    return areas.find((a) => a.name === selectedAreaName) || areas[0] || null;
  }, [settings.areas, selectedAreaName]);

  useEffect(() => {
    if (selectedArea?.name) {
      localStorage.setItem('hv_area', selectedArea.name);
    }
  }, [selectedArea]);

  const filteredVegetables = useMemo(() => {
    const q = search.trim().toLowerCase();
    const vegCategories = new Set([
      'Vegetables',
      'Daily Essentials',
      'Leafy Greens',
      'Root Vegetables',
      'Gourds & Beans',
    ]);
    const greensCategories = new Set(['Greens / Keerai', 'Leafy Greens']);

    return vegetables.filter((v) => {
      if (!v.in_stock) return false;
      let catMatch = false;
      if (category === 'All') catMatch = true;
      else if (category === 'Vegetables') catMatch = vegCategories.has(v.category);
      else if (category === 'Greens / Keerai') catMatch = greensCategories.has(v.category);
      else catMatch = v.category === category;

      if (!catMatch) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        (v.local_name && v.local_name.toLowerCase().includes(q)) ||
        (v.name_ta && v.name_ta.includes(q))
      );
    });
  }, [vegetables, category, search]);

  const inStockVegetables = useMemo(() => vegetables.filter((v) => v.in_stock), [vegetables]);
  const freshPicks = useMemo(() => inStockVegetables.slice(0, 6), [inStockVegetables]);
  const bestSellers = useMemo(() => inStockVegetables.slice(6, 12), [inStockVegetables]);

  function getSelectedWeight(vegId) {
    return weights[vegId] || 500;
  }

  function handleSelectWeight(vegId, grams) {
    setWeights((prev) => ({ ...prev, [vegId]: grams }));
  }

  function toggleWishlist(id) {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAdd(veg, grams) {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.vegetable_id === veg.id && i.weight_grams === grams
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          vegetable_id: veg.id,
          name: veg.local_name ? `${veg.name} (${veg.local_name})` : veg.name,
          emoji: veg.emoji,
          image_url: veg.image_url || '',
          price_per_kg: veg.price_per_kg,
          weight_grams: grams,
          quantity: 1,
        },
      ];
    });
  }

  function handleUpdateQty(vegId, grams, newQty) {
    setCart((prev) => {
      if (newQty <= 0) {
        return prev.filter(
          (i) => !(i.vegetable_id === vegId && i.weight_grams === grams)
        );
      }
      return prev.map((i) =>
        i.vegetable_id === vegId && i.weight_grams === grams
          ? { ...i, quantity: newQty }
          : i
      );
    });
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce(
    (s, i) => s + calcWeightPrice(i.price_per_kg, i.weight_grams) * i.quantity,
    0
  );

  const freeAbove = Number(selectedArea?.free_above ?? settings.free_delivery_threshold ?? 300);
  const deliveryFee = Number(selectedArea?.delivery_fee ?? settings.default_delivery_fee ?? 25);
  const minOrder = Number(selectedArea?.min_order ?? settings.min_order_amount ?? 50);

  return (
    <div class="min-h-screen overflow-x-hidden pb-24">
      {/* Top Bar */}
      <header class="sticky top-0 z-30 border-b border-green-800/10 bg-green-700 text-white shadow-sm">
        <div class="mx-auto max-w-5xl px-3 py-2.5 sm:px-4">
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2.5">
              <AzeezLogo className="h-9 w-9 shrink-0 shadow-sm sm:h-10 sm:w-10" />
              <div class="min-w-0">
                <h1 class="truncate text-base font-extrabold tracking-tight sm:text-xl">
                  {settings.store_name || 'Azeez Mart'}
                </h1>
                <p class="truncate text-[11px] text-green-100">
                  {t.tagline} • {t.minOrder} ₹{minOrder}
                </p>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
                class="rounded-lg border border-green-500/50 bg-green-800/80 px-2 py-1 text-[11px] font-bold text-white hover:bg-green-900 sm:px-2.5 sm:py-1.5 sm:text-xs"
              >
                {lang === 'en' ? 'தமிழ்' : 'English'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/wishlist')}
                class="flex items-center gap-1 rounded-lg bg-green-800/60 px-2 py-1 text-[11px] font-semibold hover:bg-green-800 sm:px-2.5 sm:py-1.5 sm:text-xs"
                aria-label="Wishlist"
              >
                <HeartIcon className="w-3.5 h-3.5 text-red-200" filled={wishlistIds.length > 0} />
                <span class="hidden sm:inline">{t.wishlist}</span>
                {wishlistIds.length > 0 && (
                  <span class="rounded-full bg-white/20 px-1.5 text-[10px] font-bold">
                    {wishlistIds.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/track')}
                class="flex items-center gap-1 rounded-lg bg-green-800/60 px-2 py-1 text-[11px] font-semibold hover:bg-green-800 sm:px-2.5 sm:py-1.5 sm:text-xs"
              >
                <TruckIcon className="w-3.5 h-3.5" />
                <span class="hidden sm:inline">{t.myOrders}</span>
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  class="rounded-lg bg-amber-400 px-2 py-1 text-[11px] font-extrabold text-slate-900 hover:bg-amber-300 sm:px-2.5 sm:py-1.5 sm:text-xs"
                >
                  {t.owner}
                </button>
              )}
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  class="rounded-lg bg-green-800/40 px-2 py-1 text-[11px] font-semibold text-green-100 hover:bg-green-800 sm:px-2.5 sm:py-1.5 sm:text-xs"
                >
                  Logout
                </button>
              )}
            </div>
          </div>

          {/* Hometown Area / Pincode Checker */}
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-green-800/50 px-3 py-1.5 text-xs">
            <div class="flex min-w-0 flex-1 items-center gap-1.5">
              <PinIcon className="w-4 h-4 shrink-0 text-green-200" />
              <select
                aria-label="Select hometown locality"
                value={selectedArea?.name || ''}
                onChange={(e) => setSelectedAreaName(e.currentTarget.value)}
                class="w-full max-w-xs truncate bg-transparent font-semibold text-white focus:outline-none"
              >
                {(settings.areas || []).map((area) => (
                  <option key={area.name} value={area.name} class="text-slate-900">
                    {area.name} ({area.pincode})
                  </option>
                ))}
              </select>
            </div>
            <span class="shrink-0 rounded-md bg-green-900/60 px-2 py-0.5 text-[11px] font-medium text-green-100">
              {t.freeAbove} ₹{freeAbove} • ₹{deliveryFee} {t.below}
            </span>
          </div>
        </div>
      </header>

      {/* Search, Quick Chips & Category Tabs (flows cleanly without overlapping header) */}
      <div class="border-b border-slate-200 bg-slate-50">
        <div class="mx-auto max-w-5xl px-3 py-2.5 sm:px-4">
          <div class="relative">
            <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder={t.searchPlaceholder}
              value={search}
              onInput={(e) => setSearch(e.currentTarget.value)}
              class="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-green-600 focus:outline-none"
            />
          </div>

          {/* Quick-filter chips */}
          <div class="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto">
            {QUICK_CHIPS.map((chip) => (
              <button
                type="button"
                key={chip.query}
                onClick={() => setSearch(search === chip.query ? '' : chip.query)}
                class={`shrink-0 rounded-md px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  search.toLowerCase() === chip.query.toLowerCase()
                    ? 'bg-green-100 text-green-800 border border-green-400'
                    : 'bg-slate-200/70 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lang === 'ta' ? chip.labelTa : chip.label}
              </button>
            ))}
          </div>

          <div class="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setCategory(cat)}
                class={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  category === cat
                    ? 'bg-green-700 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                }`}
              >
                {lang === 'ta' ? CATEGORY_LABELS_TA[cat] || cat : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Catalog */}
      <main class="mx-auto max-w-5xl px-3 pt-4 sm:px-4">
        {/* Hero Banner */}
        <div class="mb-4 rounded-2xl bg-gradient-to-r from-green-700 to-emerald-600 px-4 py-3.5 text-white shadow-sm">
          <p class="text-sm font-extrabold sm:text-base">
            {settings.announcement_banner || t.heroTitle}
          </p>
          <p class="mt-0.5 text-xs text-green-100">{t.heroSub}</p>
        </div>

        {settings.store_open === false && (
          <div class="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            Store is currently closed for new orders. You can still browse today&apos;s rates and check My Orders.
          </div>
        )}

        {offlineMode && (
          <div class="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            You are viewing cached offline mandi rates. Reconnect to place an order.
          </div>
        )}

        {/* Shelves: horizontal scroll on mobile, clean aligned 6-col grid on desktop */}
        {!loading && category === 'All' && !search.trim() && (
          <div class="mb-6 space-y-5">
            <section>
              <h2 class="mb-2.5 text-sm font-extrabold text-slate-900">{t.todaysPicks}</h2>
              <div class="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-6 lg:overflow-visible">
                {freshPicks.map((veg) => {
                  const selW = getSelectedWeight(veg.id);
                  const existing = cart.find(
                    (i) => i.vegetable_id === veg.id && i.weight_grams === selW
                  );
                  return (
                    <div key={`pick-${veg.id}`} class="w-40 shrink-0 snap-start sm:w-44 lg:w-auto">
                      <VegCard
                        veg={veg}
                        lang={lang}
                        selectedWeight={selW}
                        onSelectWeight={handleSelectWeight}
                        qtyInCart={existing?.quantity || 0}
                        onAdd={handleAdd}
                        onUpdateQty={handleUpdateQty}
                        onQuickView={setQuickViewVeg}
                        wishlisted={wishlistIds.includes(veg.id)}
                        onToggleWishlist={toggleWishlist}
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section>
              <h2 class="mb-2.5 text-sm font-extrabold text-slate-900">{t.bestSellers}</h2>
              <div class="no-scrollbar flex snap-x gap-3 overflow-x-auto pb-1 lg:grid lg:grid-cols-6 lg:overflow-visible">
                {bestSellers.map((veg) => {
                  const selW = getSelectedWeight(veg.id);
                  const existing = cart.find(
                    (i) => i.vegetable_id === veg.id && i.weight_grams === selW
                  );
                  return (
                    <div key={`best-${veg.id}`} class="w-40 shrink-0 snap-start sm:w-44 lg:w-auto">
                      <VegCard
                        veg={veg}
                        lang={lang}
                        selectedWeight={selW}
                        onSelectWeight={handleSelectWeight}
                        qtyInCart={existing?.quantity || 0}
                        onAdd={handleAdd}
                        onUpdateQty={handleUpdateQty}
                        onQuickView={setQuickViewVeg}
                        wishlisted={wishlistIds.includes(veg.id)}
                        onToggleWishlist={toggleWishlist}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        <h2 class="mb-2.5 text-sm font-extrabold text-slate-900">
          {category === 'All' && !search.trim()
            ? t.allProducts
            : `${lang === 'ta' ? CATEGORY_LABELS_TA[category] || category : category} (${filteredVegetables.length})`}
        </h2>

        {loading ? (
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} class="h-60 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : filteredVegetables.length === 0 ? (
          <div class="py-16 text-center">
            <p class="font-semibold text-slate-700">No products found in this category</p>
            <p class="mt-1 text-xs text-slate-500">Try clearing your search or switching category.</p>
          </div>
        ) : (
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {filteredVegetables.map((veg) => {
              const selW = getSelectedWeight(veg.id);
              const existing = cart.find(
                (i) => i.vegetable_id === veg.id && i.weight_grams === selW
              );
              return (
                <VegCard
                  key={veg.id}
                  veg={veg}
                  lang={lang}
                  selectedWeight={selW}
                  onSelectWeight={handleSelectWeight}
                  qtyInCart={existing?.quantity || 0}
                  onAdd={handleAdd}
                  onUpdateQty={handleUpdateQty}
                  onQuickView={setQuickViewVeg}
                  wishlisted={wishlistIds.includes(veg.id)}
                  onToggleWishlist={toggleWishlist}
                />
              );
            })}
          </div>
        )}
      </main>

      {/* Storefront Footer with Legal & B2B Links */}
      <footer class="mx-auto mt-10 max-w-5xl border-t border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
        <p class="font-semibold text-slate-700">
          {settings.store_name || 'Azeez Mart'} • Periyakulam, Tamil Nadu
        </p>
        <div class="mt-2 flex flex-wrap justify-center gap-4">
          <button type="button" onClick={() => onNavigate('/b2b')} class="hover:text-green-700">
            B2B Bulk Orders
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/privacy-policy')}
            class="hover:text-green-700"
          >
            Privacy Policy
          </button>
          <button type="button" onClick={() => onNavigate('/terms')} class="hover:text-green-700">
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/data-deletion')}
            class="hover:text-green-700"
          >
            Data Deletion
          </button>
        </div>
      </footer>

      {/* Floating WhatsApp Order & Support Button */}
      <a
        href={`https://wa.me/${getShopWhatsApp(settings)}?text=${encodeURIComponent(
          `Hello ${settings.store_name || 'Azeez Mart'} (Periyakulam), I would like to place/enquire about a fresh vegetable order.`
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Order and Support"
        class={`fixed right-4 z-30 flex items-center gap-1.5 rounded-full bg-green-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg hover:bg-green-700 ${
          cartCount > 0 ? 'bottom-20' : 'bottom-4'
        }`}
      >
        <span>WhatsApp</span>
      </a>

      {/* Sticky Bottom Cart Bar */}
      {cartCount > 0 && (
        <div class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur-sm">
          <div class="mx-auto max-w-5xl">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              class="flex w-full items-center justify-between rounded-xl bg-green-700 px-4 py-3 text-white shadow-lg hover:bg-green-800"
            >
              <div class="flex items-center gap-2.5">
                <CartIcon />
                <span class="text-sm font-bold">
                  {cartCount} {cartCount === 1 ? 'item' : 'items'} • ₹{cartSubtotal}
                </span>
              </div>
              <span class="text-sm font-extrabold">{t.viewBasket} →</span>
            </button>
          </div>
        </div>
      )}

      <QuickViewModal
        veg={quickViewVeg}
        lang={lang}
        selectedWeight={quickViewVeg ? getSelectedWeight(quickViewVeg.id) : 500}
        onSelectWeight={handleSelectWeight}
        qtyInCart={
          quickViewVeg
            ? cart.find(
                (i) =>
                  i.vegetable_id === quickViewVeg.id &&
                  i.weight_grams === getSelectedWeight(quickViewVeg.id)
              )?.quantity || 0
            : 0
        }
        onAdd={handleAdd}
        onUpdateQty={handleUpdateQty}
        onClose={() => setQuickViewVeg(null)}
      />

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        selectedArea={selectedArea}
        settings={settings}
        auth={auth}
        defaultPhone={auth?.phone}
        storeOpen={settings.store_open !== false}
        onNavigate={onNavigate}
      />
    </div>
  );
}

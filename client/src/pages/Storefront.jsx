import { useEffect, useMemo, useState } from 'preact/hooks';
import {
  apiFetch,
  calcWeightPrice,
  CATEGORIES,
  getShopWhatsApp,
  WEIGHT_OPTIONS,
} from '../api';
import CartDrawer from '../components/CartDrawer';
import ComboBoxesSection from '../components/ComboBoxesSection';
import HeroSection from '../components/HeroSection';
import { AzeezLogo, CartIcon, CloseIcon, HeartIcon, PinIcon, SearchIcon, TruckIcon } from '../components/Icons';
import InlineTrackOrder from '../components/InlineTrackOrder';
import JourneySection from '../components/JourneySection';
import NavDrawer from '../components/NavDrawer';
import StoreFooter from '../components/StoreFooter';
import VegCard from '../components/VegCard';
import VegImage from '../components/VegImage';
import { MARKETING_CONFIG } from '../config/marketing';
import { CATEGORY_LABELS_TA, UI_TEXT } from '../i18n';

function formatMandiTimestamp(raw) {
  if (!raw) return 'Live Periyakulam Mandi Rates';
  const normalized = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return 'Live Periyakulam Mandi Rates';
  const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  return sameDay
    ? `Rates Updated Today at ${timeStr}`
    : `Rates Updated ${d.toLocaleDateString()} at ${timeStr}`;
}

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
  const [lastUpdatedAt, setLastUpdatedAt] = useState(null);
  const [navOpen, setNavOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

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
        if (data.last_updated_at) setLastUpdatedAt(data.last_updated_at);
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
          if (parsed.last_updated_at) setLastUpdatedAt(parsed.last_updated_at);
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

  useEffect(() => {
    const base = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
    const es = new EventSource(`${base}/api/events/catalog`);
    es.addEventListener('catalog_update', () => {
      apiFetch('/api/catalog')
        .then((data) => {
          setVegetables(data.vegetables || []);
          if (data.last_updated_at) setLastUpdatedAt(data.last_updated_at);
          if (data.settings) setSettings(data.settings);
        })
        .catch(() => {});
    });
    return () => es.close();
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

  function handleAddComboItems(matchedItems, boxTitle) {
    if (!matchedItems.length) return;
    setCart((prev) => {
      const next = [...prev];
      for (const entry of matchedItems) {
        const idx = next.findIndex(
          (item) =>
            item.vegetable_id === entry.veg.id && item.weight_grams === entry.weight_grams
        );
        if (idx >= 0) {
          next[idx] = { ...next[idx], quantity: next[idx].quantity + (entry.quantity || 1) };
        } else {
          next.push({
            vegetable_id: entry.veg.id,
            name: entry.veg.name,
            price_per_kg: entry.veg.price_per_kg,
            weight_grams: entry.weight_grams,
            quantity: entry.quantity || 1,
            image_url: entry.veg.image_url,
          });
        }
      }
      return next;
    });
    setToastMsg(`Added ${boxTitle} (${matchedItems.length} items) to basket!`);
    setTimeout(() => setToastMsg(''), 2800);
  }

  const freeAbove = Number(selectedArea?.free_above ?? settings.free_delivery_threshold ?? 300);
  const deliveryFee = Number(selectedArea?.delivery_fee ?? settings.default_delivery_fee ?? 25);
  const minOrder = Number(selectedArea?.min_order ?? settings.min_order_amount ?? 50);
  const whatsappUrl = `https://wa.me/${getShopWhatsApp(settings)}?text=${encodeURIComponent(
    `Hello ${settings.store_name || 'Azeez Mart'} (Periyakulam), I would like to place/enquire about a fresh vegetable order.`
  )}`;

  return (
    <div id="home" class="min-h-screen overflow-x-hidden bg-azeez-cream pb-24">
      {/* Sticky Header + Live Mandi Rates Strip */}
      <header class="sticky top-0 z-40 border-b border-white/10 bg-azeez-green/95 text-white shadow-sm backdrop-blur-md">
        <div class="flex flex-wrap items-center justify-center gap-2 border-b border-white/10 bg-emerald-950 px-3 py-1.5 text-center text-[11px] font-medium text-emerald-100 sm:text-xs">
          <span class="inline-flex items-center gap-1.5 font-bold text-azeez-gold">
            <span class="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            LIVE PERIYAKULAM MANDI RATES:
          </span>
          <span class="font-semibold text-white">{formatMandiTimestamp(lastUpdatedAt)}</span>
          {MARKETING_CONFIG.liveRateGuarantee && (
            <>
              <span class="hidden text-emerald-400 sm:inline">•</span>
              <span class="hidden text-emerald-200 sm:inline">
                {MARKETING_CONFIG.liveRateGuarantee}
              </span>
            </>
          )}
        </div>

        <div class="mx-auto max-w-6xl px-3 py-2.5 sm:px-6">
          <div class="flex items-center justify-between gap-2">
            <div class="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => setNavOpen(true)}
                aria-label="Open Navigation Menu"
                class="group -ml-1 flex items-center gap-2 rounded-xl p-2 text-white transition hover:bg-white/10"
              >
                <div class="flex w-5 flex-col gap-1">
                  <span class="h-0.5 w-full rounded-full bg-white transition group-hover:bg-azeez-gold" />
                  <span class="h-0.5 w-full rounded-full bg-white transition group-hover:bg-azeez-gold" />
                  <span class="h-0.5 w-4/5 rounded-full bg-white transition group-hover:w-full group-hover:bg-azeez-gold" />
                </div>
              </button>

              <AzeezLogo variant="green" className="h-9 w-9 shrink-0 shadow-sm sm:h-10 sm:w-10" />
              <div class="min-w-0">
                <h1 class="truncate font-display text-base font-bold tracking-tight sm:text-xl">
                  {settings.store_name || 'Azeez Mart'}
                </h1>
                <p class="truncate text-[11px] text-emerald-200">
                  {t.tagline} • {t.minOrder} ₹{minOrder}
                </p>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
                class="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-white/20 sm:px-3 sm:py-1.5 sm:text-xs"
              >
                {lang === 'en' ? 'தமிழ்' : 'English'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/wishlist')}
                class="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white/20 sm:px-3 sm:py-1.5 sm:text-xs"
                aria-label="Wishlist"
              >
                <HeartIcon className="h-3.5 w-3.5 text-red-300" filled={wishlistIds.length > 0} />
                <span class="hidden sm:inline">{t.wishlist}</span>
                {wishlistIds.length > 0 && (
                  <span class="rounded-full bg-azeez-gold px-1.5 text-[10px] font-extrabold text-azeez-green">
                    {wishlistIds.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/track')}
                class="hidden items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white/20 sm:flex sm:px-3 sm:py-1.5 sm:text-xs"
              >
                <TruckIcon className="h-3.5 w-3.5" />
                <span>{t.myOrders}</span>
              </button>
              {isOwner && (
                <button
                  type="button"
                  onClick={() => onNavigate('/admin')}
                  class="rounded-full bg-azeez-gold px-2.5 py-1 text-[11px] font-extrabold text-azeez-green transition hover:bg-yellow-300 sm:px-3 sm:py-1.5 sm:text-xs"
                >
                  {t.owner}
                </button>
              )}
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open Basket"
                class="flex items-center gap-1.5 rounded-full bg-azeez-gold px-3 py-1 font-display text-xs font-bold text-azeez-green shadow-sm transition hover:bg-yellow-300 sm:px-4 sm:py-1.5 sm:text-sm"
              >
                <span>🧺</span>
                <span class="hidden sm:inline">Basket</span>
                <span class="flex h-5 w-5 items-center justify-center rounded-full bg-azeez-green text-[11px] font-extrabold text-white">
                  {cartCount}
                </span>
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  class="hidden rounded-full bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 transition hover:bg-white/20 md:inline-block"
                >
                  Logout
                </button>
              )}
            </div>
          </div>

          {/* Hometown Area / Pincode Checker */}
          <div class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-950/60 px-3 py-1.5 text-xs">
            <div class="flex min-w-0 flex-1 items-center gap-1.5">
              <PinIcon className="h-4 w-4 shrink-0 text-azeez-gold" />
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
            <span class="shrink-0 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-100">
              {t.freeAbove} ₹{freeAbove} • ₹{deliveryFee} {t.below}
            </span>
          </div>
        </div>
      </header>

      {/* Hero Section with Mascot & Wavy Divider */}
      <HeroSection announcementBanner={settings.announcement_banner} heroSub={t.heroSub} />

      {/* Interactive Farm Journey Section */}
      <JourneySection />

      {/* Today's Fresh Harvest Section */}
      <section id="harvest" class="border-y border-emerald-100 bg-azeez-mint/60 py-10 sm:py-14">
        <div class="mx-auto max-w-6xl px-3 sm:px-6">
          <div class="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <span class="mb-2 inline-block rounded-full bg-azeez-gold/30 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-azeez-green">
                🚜 Picked Fresh Today
              </span>
              <h2 class="font-display text-3xl font-bold text-azeez-green sm:text-4xl">
                Today&apos;s Fresh Harvest
              </h2>
            </div>

            <div class="relative w-full md:w-72">
              <SearchIcon className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder={t.searchPlaceholder}
                value={search}
                onInput={(e) => setSearch(e.currentTarget.value)}
                class="w-full rounded-full border border-emerald-200 bg-white py-2.5 pl-10 pr-4 text-sm focus:border-azeez-green focus:outline-none"
              />
            </div>
          </div>

          {/* Quick-filter chips */}
          <div class="no-scrollbar mb-3 flex gap-1.5 overflow-x-auto">
            {QUICK_CHIPS.map((chip) => (
              <button
                type="button"
                key={chip.query}
                onClick={() => setSearch(search === chip.query ? '' : chip.query)}
                class={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  search.toLowerCase() === chip.query.toLowerCase()
                    ? 'border border-emerald-500 bg-emerald-100 text-azeez-green'
                    : 'bg-white/80 text-slate-700 hover:bg-white'
                }`}
              >
                {lang === 'ta' ? chip.labelTa : chip.label}
              </button>
            ))}
          </div>

          {/* Category Tabs */}
          <div class="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
            {CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setCategory(cat)}
                class={`shrink-0 rounded-full px-4 py-1.5 font-display text-xs font-semibold transition sm:text-sm ${
                  category === cat
                    ? 'bg-azeez-green text-white shadow-sm'
                    : 'border border-emerald-200 bg-white text-azeez-green hover:bg-emerald-50'
                }`}
              >
                {lang === 'ta' ? CATEGORY_LABELS_TA[cat] || cat : cat}
              </button>
            ))}
          </div>

          {settings.store_open === false && (
            <div class="mb-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              Store is currently closed for new orders. You can still browse today&apos;s rates and check My Orders.
            </div>
          )}

          {offlineMode && (
            <div class="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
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
        </div>
      </section>

      {/* Weekly Family Combos (Live Mandi Prices) */}
      <ComboBoxesSection
        vegetables={inStockVegetables}
        onAddComboItems={handleAddComboItems}
        storeOpen={settings.store_open !== false}
      />

      {/* Customer-Scoped Inline Order Tracker */}
      <InlineTrackOrder defaultPhone={auth?.phone} onNavigate={onNavigate} />

      {/* Storefront Footer with Wavy Divider */}
      <StoreFooter
        storeName={settings.store_name}
        whatsappUrl={whatsappUrl}
        onNavigate={onNavigate}
      />

      {toastMsg && (
        <div class="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full border-2 border-azeez-gold bg-azeez-green px-5 py-2.5 font-display text-xs font-semibold text-white shadow-xl sm:text-sm">
          ✅ {toastMsg}
        </div>
      )}

      <NavDrawer
        open={navOpen}
        onClose={() => setNavOpen(false)}
        onNavigate={onNavigate}
        storeName={settings.store_name}
        whatsappUrl={whatsappUrl}
        isOwner={isOwner}
        onLogout={onLogout}
        wishlistCount={wishlistIds.length}
      />

      {/* Floating WhatsApp Order & Support Button */}
      <a
        href={whatsappUrl}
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

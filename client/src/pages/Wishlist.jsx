import { useEffect, useMemo, useState } from 'preact/hooks';
import { apiFetch, calcWeightPrice } from '../api';
import CartDrawer from '../components/CartDrawer';
import { CartIcon, HeartIcon } from '../components/Icons';
import VegCard from '../components/VegCard';

export default function Wishlist({ onNavigate }) {
  const [vegetables, setVegetables] = useState([]);
  const [settings, setSettings] = useState({
    store_name: 'Apna Mandi Fresh',
    free_delivery_threshold: 199,
    default_delivery_fee: 20,
    min_order_amount: 50,
    areas: [],
  });
  const [loading, setLoading] = useState(true);
  const [weights, setWeights] = useState({});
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
    localStorage.setItem('hv_wishlist', JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem('hv_cart', JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    apiFetch('/api/catalog')
      .then((data) => {
        setVegetables(data.vegetables || []);
        if (data.settings) setSettings(data.settings);
      })
      .catch(() => {
        const cached = localStorage.getItem('hv_catalog_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          setVegetables(parsed.vegetables || []);
          if (parsed.settings) setSettings(parsed.settings);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const savedItems = useMemo(
    () => vegetables.filter((v) => wishlistIds.includes(v.id)),
    [vegetables, wishlistIds]
  );

  const selectedArea = useMemo(() => {
    const areaName = localStorage.getItem('hv_area') || '';
    const areas = settings.areas || [];
    return areas.find((a) => a.name === areaName) || areas[0] || null;
  }, [settings.areas]);

  function toggleWishlist(id) {
    setWishlistIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleAdd(veg, grams) {
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.vegetable_id === veg.id && i.weight_grams === grams);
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
        return prev.filter((i) => !(i.vegetable_id === vegId && i.weight_grams === grams));
      }
      return prev.map((i) =>
        i.vegetable_id === vegId && i.weight_grams === grams ? { ...i, quantity: newQty } : i
      );
    });
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce(
    (s, i) => s + calcWeightPrice(i.price_per_kg, i.weight_grams) * i.quantity,
    0
  );

  return (
    <div class="min-h-screen bg-slate-50 pb-24">
      <header class="border-b border-slate-200 bg-green-700 text-white">
        <div class="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div class="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="rounded-lg bg-green-800/60 px-2.5 py-1 text-xs font-semibold hover:bg-green-800"
            >
              ← Store
            </button>
            <h1 class="flex items-center gap-1.5 text-base font-bold">
              <HeartIcon className="w-4 h-4 text-red-200" filled />
              <span>My Wishlist ({savedItems.length})</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/track')}
            class="rounded-lg bg-green-800/60 px-2.5 py-1 text-xs font-semibold hover:bg-green-800"
          >
            My Orders
          </button>
        </div>
      </header>

      <main class="mx-auto max-w-5xl px-3 pt-4 sm:px-4">
        {loading ? (
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} class="h-60 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        ) : savedItems.length === 0 ? (
          <div class="mt-8 rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <div class="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-500">
              <HeartIcon className="w-6 h-6" />
            </div>
            <p class="font-bold text-slate-800">Your wishlist is empty</p>
            <p class="mt-1 text-xs text-slate-500">
              Tap the heart icon on any product in the store to save it here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              class="mt-4 rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800"
            >
              Browse Store
            </button>
          </div>
        ) : (
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {savedItems.map((veg) => {
              const selW = weights[veg.id] || 500;
              const existing = cart.find(
                (i) => i.vegetable_id === veg.id && i.weight_grams === selW
              );
              return (
                <VegCard
                  key={veg.id}
                  veg={veg}
                  selectedWeight={selW}
                  onSelectWeight={(id, g) => setWeights((prev) => ({ ...prev, [id]: g }))}
                  qtyInCart={existing?.quantity || 0}
                  onAdd={handleAdd}
                  onUpdateQty={handleUpdateQty}
                  wishlisted={true}
                  onToggleWishlist={toggleWishlist}
                />
              );
            })}
          </div>
        )}
      </main>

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
              <span class="text-sm font-extrabold">View Basket →</span>
            </button>
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        cart={cart}
        onUpdateQty={handleUpdateQty}
        onClearCart={() => setCart([])}
        selectedArea={selectedArea}
        settings={settings}
        onNavigate={onNavigate}
      />
    </div>
  );
}

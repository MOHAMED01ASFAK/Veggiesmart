import { AzeezLogo, CloseIcon } from './Icons';
import { MARKETING_CONFIG } from '../config/marketing';

export default function NavDrawer({
  open,
  onClose,
  onNavigate,
  storeName,
  whatsappUrl,
  isOwner,
  onLogout,
  wishlistCount = 0,
}) {
  if (!open) return null;

  function goToSection(hash) {
    onClose();
    const el = document.querySelector(hash);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div class="fixed inset-0 z-50 flex">
      <div
        onClick={onClose}
        class="fixed inset-0 bg-black/50 backdrop-blur-[1px] transition-opacity"
      />
      <aside class="relative z-10 flex h-full w-80 max-w-[85vw] flex-col justify-between rounded-r-3xl bg-azeez-green p-6 text-white shadow-2xl">
        <div class="overflow-y-auto pr-1">
          {/* Drawer Header */}
          <div class="flex items-center justify-between border-b border-white/15 pb-5">
            <div class="flex items-center gap-2.5">
              <AzeezLogo variant="green" className="h-10 w-10 shadow-md" />
              <div>
                <span class="block font-display text-lg font-bold leading-none tracking-wide text-white">
                  {storeName || 'AZEEZ MART'}
                </span>
                <span class="text-[11px] font-semibold uppercase tracking-widest text-azeez-gold">
                  Periyakulam Fresh
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              class="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav class="mt-5 space-y-1.5">
            <button
              type="button"
              onClick={() => goToSection('#home')}
              class="flex w-full items-center gap-3 rounded-2xl bg-white/10 px-4 py-2.5 text-left font-display text-sm font-semibold text-azeez-gold"
            >
              <span>🏡</span> Home
            </button>
            <button
              type="button"
              onClick={() => goToSection('#journey')}
              class="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span>🌱</span> Our Farm Journey
            </button>
            <button
              type="button"
              onClick={() => goToSection('#harvest')}
              class="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span>🥕</span> Today&apos;s Fresh Veggies
            </button>
            <button
              type="button"
              onClick={() => goToSection('#boxes')}
              class="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span>🧺</span> Weekly Family Boxes
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('/track');
              }}
              class="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span>🚚</span> My Orders &amp; Tracking
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('/wishlist');
              }}
              class="flex w-full items-center justify-between rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span class="flex items-center gap-3">
                <span>❤️</span> Wishlist
              </span>
              {wishlistCount > 0 && (
                <span class="rounded-full bg-azeez-gold px-2 py-0.5 text-[10px] font-extrabold text-azeez-green">
                  {wishlistCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onNavigate('/b2b');
              }}
              class="flex w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left font-display text-sm font-medium text-white/90 transition hover:bg-white/10 hover:text-white"
            >
              <span>🏨</span> B2B Bulk Orders
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('/admin');
                }}
                class="flex w-full items-center gap-3 rounded-2xl bg-azeez-gold/20 px-4 py-2.5 text-left font-display text-sm font-bold text-azeez-gold transition hover:bg-azeez-gold/30"
              >
                <span>🔐</span> Owner Dashboard
              </button>
            )}
          </nav>
        </div>

        {/* Drawer Footer Promo Card & Logout */}
        <div class="space-y-3 pt-4">
          <div class="rounded-2xl border border-emerald-700/50 bg-emerald-950/80 p-4">
            <p class="mb-1 text-xs font-bold uppercase tracking-wider text-azeez-gold">
              Periyakulam 5:00 AM Harvest
            </p>
            <p class="mb-3 text-xs leading-relaxed text-emerald-100">
              {MARKETING_CONFIG.drawerPromoText}
            </p>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              class="flex w-full items-center justify-center gap-2 rounded-xl bg-azeez-gold px-4 py-2.5 font-display text-sm font-bold text-azeez-green transition hover:brightness-105"
            >
              <span>💬</span> Chat with Azeez Mart
            </a>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              class="w-full rounded-xl border border-white/20 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-white/10"
            >
              Logout
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

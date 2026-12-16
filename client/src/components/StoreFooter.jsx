import { AzeezLogo } from './Icons';
import { MARKETING_CONFIG } from '../config/marketing';

export default function StoreFooter({ storeName, whatsappUrl, onNavigate }) {
  return (
    <footer id="contact" class="relative mt-10 bg-azeez-green pb-12 pt-20 text-white">
      {/* Top Wavy Divider */}
      <div class="pointer-events-none absolute left-0 top-0 w-full overflow-hidden leading-none">
        <svg
          viewBox="0 0 1440 80"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class="h-12 w-full sm:h-16"
          preserveAspectRatio="none"
        >
          <path
            d="M0,0 L1440,0 L1440,35 C1080,85 720,-10 360,50 C180,75 60,55 0,40 Z"
            fill="#FFFDF7"
          />
        </svg>
      </div>

      <div class="mx-auto max-w-7xl px-4 sm:px-8">
        <div class="grid grid-cols-1 gap-8 border-b border-white/15 pb-10 md:grid-cols-12">
          {/* Brand & Proprietor Info */}
          <div class="space-y-3 md:col-span-5">
            <div class="flex items-center gap-3">
              <AzeezLogo variant="green" className="h-11 w-11 shadow" />
              <div>
                <span class="block font-display text-2xl font-bold leading-none tracking-tight text-white">
                  {(storeName || 'AZEEZ MART').toUpperCase()}
                </span>
                <span class="text-xs font-medium text-emerald-200">
                  Periyakulam Fresh Vegetables (20+ years of trusted service)
                </span>
              </div>
            </div>
            <p class="max-w-sm text-sm leading-relaxed text-emerald-100">
              Store: Azeez Mart — Periyakulam Fresh Vegetables (20+ years of trusted service)
            </p>
            <p class="text-sm font-semibold text-azeez-gold">
              Proprietor: Mohamed Ashfag
            </p>
            <div class="flex flex-wrap items-center gap-2.5 pt-1">
              <a
                href="tel:+919025519125"
                class="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 font-display text-xs font-bold text-white transition hover:bg-white/20 sm:text-sm"
              >
                <span>📞</span> +91 9025519125
              </a>
              <a
                href={whatsappUrl || 'https://wa.me/919025519125'}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-2 rounded-full bg-azeez-gold px-5 py-2 font-display text-xs font-bold text-azeez-green transition hover:brightness-105 sm:text-sm"
              >
                <span>💬</span> WhatsApp Store
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div class="space-y-2.5 md:col-span-3">
            <h4 class="font-display text-lg font-bold text-azeez-gold">Explore</h4>
            <ul class="space-y-2 text-sm text-emerald-100">
              <li>
                <a href="#home" class="transition hover:text-white">
                  Home
                </a>
              </li>
              <li>
                <a href="#journey" class="transition hover:text-white">
                  Why Choose Azeez Mart
                </a>
              </li>
              <li>
                <a href="#harvest" class="transition hover:text-white">
                  Today&apos;s Fresh Veggies
                </a>
              </li>
              <li>
                <a href="#boxes" class="transition hover:text-white">
                  Weekly Family Boxes
                </a>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('/b2b')}
                  class="transition hover:text-white"
                >
                  B2B Bulk Orders
                </button>
              </li>
            </ul>
          </div>

          {/* Store Timings & Legal */}
          <div class="space-y-2 text-sm text-emerald-100 md:col-span-4">
            <h4 class="font-display text-lg font-bold text-azeez-gold">Store &amp; Delivery Info</h4>
            <p>📍 {MARKETING_CONFIG.storeLocation}</p>
            <p>⏰ {MARKETING_CONFIG.storeHours}</p>
            <p>🚚 Morning, Midday &amp; Evening Doorstep Slots</p>
            <div class="flex flex-wrap gap-3 pt-2 text-xs text-emerald-200">
              <button
                type="button"
                onClick={() => onNavigate('/privacy-policy')}
                class="underline hover:text-white"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/terms')}
                class="underline hover:text-white"
              >
                Terms of Service
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/data-deletion')}
                class="underline hover:text-white"
              >
                Data Deletion
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                class="underline hover:text-white"
              >
                Owner Login
              </button>
            </div>
          </div>
        </div>

        <div class="flex flex-col items-center justify-between gap-3 pt-6 text-xs text-emerald-200 sm:flex-row">
          <p>
            © 2026 {storeName || 'Azeez Mart'} • Proprietor: Mohamed Ashfag • Periyakulam, Theni.
          </p>
          <p>Grown with care • Delivered with love 🌱</p>
        </div>
      </div>
    </footer>
  );
}

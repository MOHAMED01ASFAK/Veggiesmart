import { MARKETING_CONFIG } from '../config/marketing';

export default function HeroSection({ announcementBanner, heroSub }) {
  return (
    <section class="relative overflow-hidden bg-gradient-to-b from-azeez-green via-azeez-emerald to-[#1B5E3A] pb-24 pt-6 text-white sm:pb-32 sm:pt-10">
      {/* Subtle Decorative Background Circles */}
      <div class="pointer-events-none absolute left-6 top-10 h-40 w-40 rounded-full bg-white/5 blur-2xl" />
      <div class="pointer-events-none absolute bottom-20 right-10 h-64 w-64 rounded-full bg-azeez-gold/10 blur-3xl" />

      <div class="relative z-10 mx-auto max-w-6xl px-4 sm:px-8">
        <div class="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-6">
          {/* Playful 3D-Style SVG Veggie Mascot */}
          <div class="order-1 flex justify-center lg:col-span-5">
            <div class="animate-float relative w-56 select-none sm:w-72 md:w-80">
              <div class="absolute inset-4 rounded-full bg-azeez-gold/25 blur-2xl" />
              <svg
                viewBox="0 0 360 360"
                class="relative z-10 h-auto w-full drop-shadow-2xl"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <defs>
                  <radialGradient id="bodyGrad" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stop-color="#86EFAC" />
                    <stop offset="55%" stop-color="#22C55E" />
                    <stop offset="100%" stop-color="#15803D" />
                  </radialGradient>
                  <radialGradient id="carrotGrad" cx="30%" cy="25%" r="70%">
                    <stop offset="0%" stop-color="#FDBA74" />
                    <stop offset="50%" stop-color="#F97316" />
                    <stop offset="100%" stop-color="#C2410C" />
                  </radialGradient>
                  <radialGradient id="tomatoGrad" cx="35%" cy="30%" r="65%">
                    <stop offset="0%" stop-color="#FCA5A5" />
                    <stop offset="50%" stop-color="#EF4444" />
                    <stop offset="100%" stop-color="#991B1B" />
                  </radialGradient>
                  <linearGradient id="hatGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#FDE047" />
                    <stop offset="100%" stop-color="#D97706" />
                  </linearGradient>
                </defs>

                <ellipse cx="180" cy="332" rx="95" ry="16" fill="rgba(0,0,0,0.28)" />
                <ellipse cx="145" cy="316" rx="22" ry="12" fill="#F59E0B" />
                <ellipse cx="215" cy="316" rx="22" ry="12" fill="#F59E0B" />

                <path
                  d="M180 75 C245 75 275 135 275 205 C275 275 235 312 180 312 C125 312 85 275 85 205 C85 135 115 75 180 75 Z"
                  fill="url(#bodyGrad)"
                />

                <ellipse cx="180" cy="86" rx="68" ry="16" fill="#B45309" />
                <path d="M135 84 C135 50 225 50 225 84 Z" fill="url(#hatGrad)" />
                <rect x="137" y="75" width="86" height="8" rx="4" fill="#7E22CE" />

                <circle cx="152" cy="126" r="10" fill="#14532D" />
                <circle cx="155" cy="123" r="3.5" fill="#FFFFFF" />
                <circle cx="208" cy="126" r="10" fill="#14532D" />
                <circle cx="211" cy="123" r="3.5" fill="#FFFFFF" />
                <ellipse cx="136" cy="142" rx="11" ry="6" fill="#F43F5E" opacity="0.45" />
                <ellipse cx="224" cy="142" rx="11" ry="6" fill="#F43F5E" opacity="0.45" />
                <path
                  d="M166 142 Q180 158 194 142"
                  stroke="#14532D"
                  stroke-width="5"
                  stroke-linecap="round"
                  fill="none"
                />

                <g transform="rotate(-14 145 220)">
                  <path
                    d="M135 155 C120 125 140 120 145 150 C150 118 170 122 155 155 Z"
                    fill="#16A34A"
                  />
                  <path
                    d="M122 155 Q145 145 168 155 L150 282 Q145 292 140 282 Z"
                    fill="url(#carrotGrad)"
                  />
                  <path
                    d="M132 180 Q145 184 156 180"
                    stroke="#9A3412"
                    stroke-width="3"
                    stroke-linecap="round"
                    fill="none"
                    opacity="0.5"
                  />
                  <path
                    d="M135 212 Q145 216 154 212"
                    stroke="#9A3412"
                    stroke-width="3"
                    stroke-linecap="round"
                    fill="none"
                    opacity="0.5"
                  />
                  <path
                    d="M139 244 Q145 247 151 244"
                    stroke="#9A3412"
                    stroke-width="3"
                    stroke-linecap="round"
                    fill="none"
                    opacity="0.5"
                  />
                </g>

                <g transform="translate(178, 175)">
                  <circle cx="45" cy="52" r="46" fill="url(#tomatoGrad)" />
                  <ellipse
                    cx="30"
                    cy="34"
                    rx="10"
                    ry="6"
                    transform="rotate(-25 30 34)"
                    fill="#FFFFFF"
                    opacity="0.45"
                  />
                  <path
                    d="M45 14 L32 4 L42 18 L26 22 L44 22 L45 34 L48 22 L64 22 L50 18 L58 4 Z"
                    fill="#15803D"
                  />
                </g>

                <path
                  d="M92 195 C88 235 125 252 155 242"
                  stroke="#16A34A"
                  stroke-width="24"
                  stroke-linecap="round"
                  fill="none"
                />
                <path
                  d="M92 195 C88 235 125 252 155 242"
                  stroke="#4ADE80"
                  stroke-width="14"
                  stroke-linecap="round"
                  fill="none"
                />
                <path
                  d="M268 195 C272 235 235 252 205 242"
                  stroke="#16A34A"
                  stroke-width="24"
                  stroke-linecap="round"
                  fill="none"
                />
                <path
                  d="M268 195 C272 235 235 252 205 242"
                  stroke="#4ADE80"
                  stroke-width="14"
                  stroke-linecap="round"
                  fill="none"
                />
              </svg>

              <div class="absolute -bottom-2 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-white bg-azeez-gold px-4 py-1.5 font-display text-xs font-bold text-azeez-green shadow-lg sm:text-sm">
                ✨ {MARKETING_CONFIG.mascotPill}
              </div>
            </div>
          </div>

          {/* Hero Copy & CTAs */}
          <div class="order-2 space-y-5 text-center lg:col-span-7 lg:text-left">
            <div class="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-4 py-1.5 text-xs font-bold tracking-wide text-azeez-gold backdrop-blur-[2px] sm:text-sm">
              <span>🌾</span> {MARKETING_CONFIG.heroBadge}
            </div>

            <h1 class="font-display text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">
              {announcementBanner || 'Farm-Fresh Veggies,'}{' '}
              <span class="block text-azeez-gold sm:inline">Straight to Your Kitchen!</span>
            </h1>

            <p class="mx-auto max-w-xl text-sm font-medium leading-relaxed text-emerald-100 sm:text-lg lg:mx-0">
              {heroSub ||
                'Every morning in Periyakulam, crisp vegetables are sourced from trusted local farms and delivered fresh in your chosen Morning or Evening slot.'}
            </p>

            <div class="flex flex-col items-center justify-center gap-3.5 pt-2 sm:flex-row lg:justify-start">
              <a
                href="#harvest"
                class="flex w-full items-center justify-center gap-2.5 rounded-full bg-azeez-gold px-8 py-3.5 font-display text-base font-bold text-azeez-green shadow-pill transition hover:bg-yellow-300 active:translate-y-0.5 sm:w-auto sm:text-lg"
              >
                <span>🥕</span> Shop Today&apos;s Harvest
              </a>
              <a
                href="#journey"
                class="flex w-full items-center justify-center gap-2 rounded-full border border-white/30 bg-white/15 px-7 py-3.5 font-display text-sm font-semibold text-white transition hover:bg-white/25 sm:w-auto sm:text-base"
              >
                <span>🌱</span> See Our Farm Journey
              </a>
            </div>

            {MARKETING_CONFIG.showTrustMetrics && MARKETING_CONFIG.trustMetrics.length > 0 && (
              <div class="mx-auto grid max-w-md grid-cols-3 gap-3 border-t border-white/15 pt-4 lg:mx-0">
                {MARKETING_CONFIG.trustMetrics.map((m) => (
                  <div key={m.label}>
                    <p class="font-display text-lg font-bold text-azeez-gold sm:text-2xl">
                      {m.value}
                    </p>
                    <p class="text-[11px] text-emerald-100 sm:text-xs">{m.label}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signature Wavy Curve Divider with Golden Accent */}
      <div class="pointer-events-none absolute bottom-0 left-0 w-full overflow-hidden leading-none">
        <svg
          viewBox="0 0 1440 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          class="h-14 w-full sm:h-24"
          preserveAspectRatio="none"
        >
          <path
            d="M0,45 C360,115 720,-15 1080,55 C1260,85 1380,65 1440,50 L1440,110 L0,110 Z"
            fill="#FACC15"
          />
          <path
            d="M0,55 C360,122 720,-5 1080,62 C1260,92 1380,72 1440,58 L1440,110 L0,110 Z"
            fill="#FFFDF7"
          />
        </svg>
      </div>
    </section>
  );
}

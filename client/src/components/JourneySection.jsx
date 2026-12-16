import { useState } from 'preact/hooks';
import { MARKETING_CONFIG } from '../config/marketing';

export default function JourneySection() {
  const steps = MARKETING_CONFIG.journeySteps;
  const [activeIndex, setActiveIndex] = useState(0);
  const current = steps[activeIndex] || steps[0];

  function selectJourneyStep(index) {
    setActiveIndex(index);
  }

  return (
    <section id="journey" class="mx-auto max-w-5xl px-4 py-12 sm:px-8 sm:py-16">
      {/* Golden Ribbon Banner */}
      <div class="mb-7 flex items-center justify-center gap-3 sm:gap-6">
        <div class="animate-wiggle select-none text-4xl sm:text-5xl" aria-hidden="true">
          🍅
        </div>
        <div class="ribbon-banner px-7 py-3.5 text-center sm:px-14 sm:py-4">
          <h2 class="font-display text-xl font-bold tracking-tight text-azeez-purple sm:text-3xl">
            {MARKETING_CONFIG.journeyHeadline}
          </h2>
        </div>
        <div
          class="animate-wiggle select-none text-4xl sm:text-5xl"
          style={{ animationDelay: '0.8s' }}
          aria-hidden="true"
        >
          🥕
        </div>
      </div>

      <p class="mx-auto mb-9 max-w-2xl text-center font-display text-base font-semibold leading-relaxed text-azeez-purple sm:text-xl">
        {MARKETING_CONFIG.journeyIntro}
      </p>

      {/* Numbered Pill Tabs */}
      <div class="mb-9 flex flex-wrap items-center justify-center gap-2.5 sm:gap-4" role="tablist">
        {steps.map((step, idx) => {
          const isActive = idx === activeIndex;
          return (
            <button
              type="button"
              key={step.tabLabel}
              onClick={() => selectJourneyStep(idx)}
              class={`flex items-center gap-2 rounded-full px-4 py-2 font-display text-xs font-bold tracking-wide transition-all duration-200 sm:px-5 sm:py-2.5 sm:text-sm ${
                isActive
                  ? 'scale-105 bg-azeez-gold text-azeez-purple shadow-md ring-2 ring-amber-400'
                  : 'border border-gray-200 bg-white text-gray-600 hover:border-azeez-gold'
              }`}
            >
              <span
                class={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                  isActive ? 'bg-amber-600 text-white' : 'bg-azeez-gold text-azeez-purple'
                }`}
              >
                {idx + 1}
              </span>
              <span>{step.tabLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Step Showcase Card */}
      <div class="rounded-3xl border-2 border-emerald-100 bg-white p-6 shadow-card transition-all duration-300 sm:p-10">
        <div class="grid grid-cols-1 items-center gap-8 md:grid-cols-12">
          <div class="flex flex-col items-center justify-center rounded-3xl border border-emerald-100/80 bg-gradient-to-br from-emerald-50 to-amber-50/70 p-8 text-center md:col-span-5">
            <div class="mb-3 text-7xl drop-shadow-md sm:text-8xl">{current.emoji}</div>
            <span class="inline-block rounded-full bg-azeez-green px-4 py-1 font-display text-xs font-bold uppercase tracking-wider text-azeez-gold">
              {current.badge}
            </span>
          </div>

          <div class="space-y-4 md:col-span-7">
            <h3 class="font-display text-2xl font-bold text-azeez-green sm:text-3xl">
              {current.title}
            </h3>
            <p class="text-sm leading-relaxed text-gray-600 sm:text-base">{current.desc}</p>
            <div class="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
              {current.bullets.map((b) => (
                <div
                  key={b}
                  class="flex items-center gap-2.5 rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-sm font-semibold text-azeez-green"
                >
                  <span class="font-bold text-emerald-600">✔</span> {b}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

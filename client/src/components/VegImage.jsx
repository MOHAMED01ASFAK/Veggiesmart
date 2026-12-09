import { useState } from 'preact/hooks';

const CATEGORY_COLORS = {
  'Leafy Greens': { bg: 'from-emerald-50 to-green-100', stroke: '#059669', fill: '#a7f3d0', text: 'text-emerald-800' },
  'Greens / Keerai': { bg: 'from-emerald-50 to-green-100', stroke: '#059669', fill: '#a7f3d0', text: 'text-emerald-800' },
  'Root Vegetables': { bg: 'from-amber-50 to-orange-100', stroke: '#d97706', fill: '#fde68a', text: 'text-amber-800' },
  'Gourds & Beans': { bg: 'from-lime-50 to-green-100', stroke: '#65a30d', fill: '#d9f99d', text: 'text-lime-800' },
  Fruits: { bg: 'from-rose-50 to-pink-100', stroke: '#e11d48', fill: '#fecdd3', text: 'text-rose-800' },
  Flowers: { bg: 'from-yellow-50 to-amber-100', stroke: '#ca8a04', fill: '#fef08a', text: 'text-yellow-800' },
};

function FallbackVegSvg({ label = '', category = '' }) {
  const initial = (label || 'V').trim().charAt(0).toUpperCase();
  const palette = CATEGORY_COLORS[category] || {
    bg: 'from-green-50 to-emerald-100',
    stroke: '#15803d',
    fill: '#bbf7d0',
    text: 'text-green-800',
  };

  return (
    <div class={`flex h-full w-full flex-col items-center justify-center rounded-lg bg-gradient-to-br ${palette.bg}`}>
      <svg class="h-10 w-10" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M24 8c-7 0-13 5.5-13 13.5C11 31 18 39 24 39s13-8 13-17.5C37 13.5 31 8 24 8z"
          fill={palette.fill}
          stroke={palette.stroke}
          stroke-width="2.2"
        />
        <path d="M24 8c1.5-3 4.5-4.5 7.5-4-1 3-3 5-7.5 4z" fill={palette.stroke} />
        <path d="M24 14v19" stroke={palette.stroke} stroke-width="1.8" stroke-linecap="round" />
      </svg>
      <span class={`mt-1 text-[10px] font-bold uppercase tracking-wider ${palette.text}`}>
        {initial}
      </span>
    </div>
  );
}

export default function VegImage({ src, alt, category = '', className = '' }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div class={`aspect-square w-full overflow-hidden rounded-lg ${className}`}>
        <FallbackVegSvg label={alt} category={category} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      class={`aspect-square w-full rounded-lg object-cover ${className}`}
    />
  );
}

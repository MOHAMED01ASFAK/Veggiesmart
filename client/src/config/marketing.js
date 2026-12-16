/**
 * Editable Marketing Claims & Showcase Config
 * ---------------------------------------------------------------------------
 * All unverified/promotional marketing claims, placeholder metrics, journey
 * copy, and combo box recipes live in this single file so you can edit or
 * clear any item without touching application logic.
 */

export const MARKETING_CONFIG = {
  // Placeholder tagline shown in the top live-rates bar (leave '' to hide)
  liveRateGuarantee: 'Direct Periyakulam Mandi Produce',

  // Hero badge & floating mascot pill
  heroBadge: 'DIRECT FROM PERIYAKULAM FARMS TO YOUR HOME',
  mascotPill: 'Fresh Morning Harvest',

  // Editable hero trust metrics (set showTrustMetrics: false to hide the row)
  showTrustMetrics: true,
  trustMetrics: [
    { value: 'Same-Day', label: 'Morning / Evening Slots' },
    { value: '40+', label: 'Daily Fresh Veggies' },
    { value: 'Periyakulam', label: 'Local Doorstep Delivery' },
  ],

  // Store contact / hours placeholders for Footer & NavDrawer
  storeLocation: 'Periyakulam Main Market Road, Theni District',
  storeHours: 'Store Hours: 6:00 AM – 10:00 PM (Daily)',
  drawerPromoText: 'Order before 8 PM for morning slot delivery in Periyakulam.',

  // "Why Choose Azeez Mart?" Farm Journey steps
  journeyHeadline: 'Why Choose Azeez Mart?',
  journeyIntro:
    "At Azeez Mart, every vegetable is a result of rich soil, clean water, and honest farming. Here's how our daily mandi harvest reaches your kitchen.",
  journeySteps: [
    {
      tabLabel: 'LOCAL FARMS',
      emoji: '🌱',
      badge: 'Step 01 • Farm Sourcing',
      title: 'Sourced Directly from Local Growers',
      desc: 'We partner with trusted Periyakulam and nearby hill-area growers so vegetables reach our shelves fresh without unnecessary middlemen.',
      bullets: ['Carefully Sorted Batches', 'Fresh Daily Arrivals'],
    },
    {
      tabLabel: '5 AM MANDI',
      emoji: '🌅',
      badge: 'Step 02 • Morning Selection',
      title: 'Hand-Picked at Dawn',
      desc: 'Produce is selected early each morning while naturally crisp and hydrated, then sorted by quality before opening for your daily orders.',
      bullets: ['Morning Crispness', 'Hand-Sorted Quality Grade'],
    },
    {
      tabLabel: 'TRANSPARENT RATES',
      emoji: '⚖️',
      badge: 'Step 03 • Fair Pricing',
      title: 'Live Daily Mandi Pricing',
      desc: 'Our rates reflect the actual morning mandi prices in Periyakulam—no hidden markups, with clear 250g, 500g, and 1kg pack options.',
      bullets: ['Daily Updated Rates', 'Exact Weight Packs'],
    },
    {
      tabLabel: 'DOORSTEP SLOTS',
      emoji: '🧺',
      badge: 'Step 04 • Doorstep Delivery',
      title: 'Delivered in Your Preferred Slot',
      desc: 'Choose Morning or Evening delivery across Periyakulam zones with Cash on Delivery and instant WhatsApp order confirmation.',
      bullets: ['Morning & Evening Slots', 'Cash on Delivery'],
    },
  ],

  // Weekly Family Boxes: each box maps to real catalog items (added at live DB prices!)
  comboBoxes: [
    {
      id: 'mini-kitchen',
      emoji: '🥗',
      audience: '1–2 People',
      title: 'Mini Kitchen Basket',
      subtitle: 'Essential daily cooking staples',
      featured: false,
      highlights: [
        '1 kg Country Tomato & 1 kg Onion',
        '500g Potato & 500g Carrot',
        'Fresh Coriander & Green Chilli',
      ],
      // Matched by substring against live /api/catalog items
      items: [
        { match: 'Tomato', weight_grams: 1000, quantity: 1 },
        { match: 'Onion', weight_grams: 1000, quantity: 1 },
        { match: 'Potato', weight_grams: 500, quantity: 1 },
        { match: 'Carrot', weight_grams: 500, quantity: 1 },
        { match: 'Coriander', weight_grams: 250, quantity: 1 },
        { match: 'Green Chilli', weight_grams: 250, quantity: 1 },
      ],
    },
    {
      id: 'mega-family',
      emoji: '🧺',
      audience: 'Family of 4',
      title: 'Azeez Mega Family Box',
      subtitle: 'Complete weekly vegetable basket',
      featured: true,
      badge: '⭐ Popular Family Choice',
      highlights: [
        'Daily Staples (Tomato, Onion, Potato)',
        'Ladies Finger, Brinjal, Beans & Carrot',
        'Curry Leaves, Coriander & Garlic',
      ],
      items: [
        { match: 'Tomato', weight_grams: 1000, quantity: 1 },
        { match: 'Onion', weight_grams: 1000, quantity: 1 },
        { match: 'Potato', weight_grams: 1000, quantity: 1 },
        { match: 'Ladies Finger', weight_grams: 500, quantity: 1 },
        { match: 'Brinjal', weight_grams: 500, quantity: 1 },
        { match: 'Beans', weight_grams: 500, quantity: 1 },
        { match: 'Carrot', weight_grams: 500, quantity: 1 },
        { match: 'Coriander', weight_grams: 250, quantity: 1 },
        { match: 'Curry Leaves', weight_grams: 250, quantity: 1 },
        { match: 'Garlic', weight_grams: 250, quantity: 1 },
      ],
    },
    {
      id: 'salad-detox',
      emoji: '🥑',
      audience: 'Health & Salad',
      title: 'Green & Salad Basket',
      subtitle: 'Crisp greens, broccoli & roots',
      featured: false,
      highlights: [
        'Fresh Broccoli & Cucumber',
        'Capsicum & Sweet Corn',
        'Carrot, Beetroot & Mint',
      ],
      items: [
        { match: 'Broccoli', weight_grams: 500, quantity: 1 },
        { match: 'Cucumber', weight_grams: 500, quantity: 1 },
        { match: 'Capsicum', weight_grams: 500, quantity: 1 },
        { match: 'Sweet Corn', weight_grams: 500, quantity: 1 },
        { match: 'Carrot', weight_grams: 500, quantity: 1 },
        { match: 'Mint', weight_grams: 250, quantity: 1 },
      ],
    },
  ],
};

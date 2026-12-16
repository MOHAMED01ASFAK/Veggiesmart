import bcrypt from 'bcryptjs';
import { pathToFileURL } from 'node:url';
import db, { getSetting, runTransaction, setSetting } from './db.js';

export const INITIAL_VEGETABLES = [
  // Daily Essentials
  { name: 'Tomato', local_name: 'Thakkali', name_ta: 'தக்காளி', category: 'Daily Essentials', price_per_kg: 38, emoji: '', image_url: '/images/veg/tomato-v2.webp', in_stock: 1, sort_order: 1 },
  { name: 'Onion', local_name: 'Vengayam', name_ta: 'வெங்காயம்', category: 'Daily Essentials', price_per_kg: 44, emoji: '', image_url: '/images/veg/onion-v2.webp', in_stock: 1, sort_order: 2 },
  { name: 'Bangalore Potato', local_name: 'Urulaikizhangu', name_ta: 'பெங்களூர் உருளைக்கிழங்கு', category: 'Daily Essentials', price_per_kg: 34, emoji: '', image_url: '/images/veg/bangalore-potato-v2.webp', in_stock: 1, sort_order: 3 },
  { name: 'Ooty Potato', local_name: 'Malai Urulaikizhangu', name_ta: 'ஊட்டி மலை உருளைக்கிழங்கு', category: 'Daily Essentials', price_per_kg: 46, emoji: '', image_url: '/images/veg/ooty-potato.webp', in_stock: 1, sort_order: 4 },
  { name: 'Cauliflower', local_name: 'Gobi', name_ta: 'காலிஃபிளவர்', category: 'Daily Essentials', price_per_kg: 48, emoji: '', image_url: '/images/veg/cauliflower-v2.webp', in_stock: 1, sort_order: 5 },
  { name: 'Green Chilli', local_name: 'Pachai Milagai', name_ta: 'பச்சை மிளகாய்', category: 'Daily Essentials', price_per_kg: 80, emoji: '', image_url: '/images/veg/green-chilli-v2.webp', in_stock: 1, sort_order: 6 },
  { name: 'Capsicum', local_name: 'Kudaimilagai', name_ta: 'குடைமிளகாய்', category: 'Daily Essentials', price_per_kg: 60, emoji: '', image_url: '/images/veg/capsicum.webp', in_stock: 1, sort_order: 7 },
  { name: 'Sweet Corn', local_name: 'Makka Cholam', name_ta: 'மக்காச்சோளம்', category: 'Daily Essentials', price_per_kg: 40, emoji: '', image_url: '/images/veg/sweet-corn.webp', in_stock: 1, sort_order: 8 },
  { name: 'Mushroom', local_name: 'Kaalan', name_ta: 'காளான்', category: 'Daily Essentials', price_per_kg: 160, emoji: '', image_url: '/images/veg/mushroom.webp', in_stock: 1, sort_order: 9 },

  // Gourds & Beans
  { name: 'Ladies Finger', local_name: 'Vendakkai', name_ta: 'வெண்டைக்காய்', category: 'Gourds & Beans', price_per_kg: 56, emoji: '', image_url: '/images/veg/ladies-finger-v2.webp', in_stock: 1, sort_order: 10 },
  { name: 'Brinjal', local_name: 'Kathirikkai', name_ta: 'கத்திரிக்காய்', category: 'Gourds & Beans', price_per_kg: 48, emoji: '', image_url: '/images/veg/brinjal.webp', in_stock: 1, sort_order: 11 },
  { name: 'Beans', local_name: 'French Beans', name_ta: 'பீன்ஸ்', category: 'Gourds & Beans', price_per_kg: 72, emoji: '', image_url: '/images/veg/french-beans-v2.webp', in_stock: 1, sort_order: 12 },
  { name: 'Green Beans', local_name: 'Pachai Beans', name_ta: 'பச்சை பீன்ஸ்', category: 'Gourds & Beans', price_per_kg: 70, emoji: '', image_url: '/images/veg/green-beans.webp', in_stock: 1, sort_order: 13 },
  { name: 'Murungai Beans', local_name: 'Sambar Beans', name_ta: 'முருங்கை பீன்ஸ்', category: 'Gourds & Beans', price_per_kg: 76, emoji: '', image_url: '/images/veg/murungai-beans.webp', in_stock: 1, sort_order: 14 },
  { name: 'Broad Beans', local_name: 'Avarakkai', name_ta: 'அவரைக்காய்', category: 'Gourds & Beans', price_per_kg: 68, emoji: '', image_url: '/images/veg/avarakkai.webp', in_stock: 1, sort_order: 15 },
  { name: 'Country Beans', local_name: 'Naattu Avarakkai', name_ta: 'நாட்டு அவரைக்காய்', category: 'Gourds & Beans', price_per_kg: 72, emoji: '', image_url: '/images/veg/naattu-avarakkai.webp', in_stock: 1, sort_order: 16 },
  { name: 'Butter Beans', local_name: 'Sivappu Butter Beans', name_ta: 'பட்டர் பீன்ஸ்', category: 'Gourds & Beans', price_per_kg: 95, emoji: '', image_url: '/images/veg/butter-beans.webp', in_stock: 1, sort_order: 17 },
  { name: 'Double Beans', local_name: 'Vellai Double Beans', name_ta: 'டபுள் பீன்ஸ்', category: 'Gourds & Beans', price_per_kg: 110, emoji: '', image_url: '/images/veg/double-beans.webp', in_stock: 1, sort_order: 18 },
  { name: 'Green Peas', local_name: 'Pattani', name_ta: 'பச்சை பட்டாணி', category: 'Gourds & Beans', price_per_kg: 90, emoji: '', image_url: '/images/veg/green-peas.webp', in_stock: 1, sort_order: 19 },
  { name: 'Drumstick', local_name: 'Murungakkai', name_ta: 'முருங்கைக்காய்', category: 'Gourds & Beans', price_per_kg: 90, emoji: '', image_url: '/images/veg/drumstick-v2.webp', in_stock: 1, sort_order: 20 },
  { name: 'Pumpkin', local_name: 'Parangikkai', name_ta: 'பரங்கிக்காய்', category: 'Gourds & Beans', price_per_kg: 40, emoji: '', image_url: '/images/veg/pumpkin.webp', in_stock: 1, sort_order: 21 },
  { name: 'Bitter Gourd', local_name: 'Pavakkai', name_ta: 'பாகற்காய்', category: 'Gourds & Beans', price_per_kg: 54, emoji: '', image_url: '/images/veg/bitter-gourd.webp', in_stock: 1, sort_order: 22 },
  { name: 'Snake Gourd', local_name: 'Pudalangai', name_ta: 'புடலங்காய்', category: 'Gourds & Beans', price_per_kg: 44, emoji: '', image_url: '/images/veg/snake-gourd.webp', in_stock: 1, sort_order: 23 },
  { name: 'Ridge Gourd', local_name: 'Peerkangai', name_ta: 'பீர்க்கங்காய்', category: 'Gourds & Beans', price_per_kg: 52, emoji: '', image_url: '/images/veg/peerkangai.webp', in_stock: 1, sort_order: 24 },
  { name: 'Bottle Gourd', local_name: 'Sorakkai', name_ta: 'சுரைக்காய்', category: 'Gourds & Beans', price_per_kg: 36, emoji: '', image_url: '/images/veg/bottle-gourd-v2.webp', in_stock: 1, sort_order: 25 },
  { name: 'Cucumber', local_name: 'Vellarikkai', name_ta: 'வெள்ளரிக்காய்', category: 'Gourds & Beans', price_per_kg: 36, emoji: '', image_url: '/images/veg/cucumber.webp', in_stock: 1, sort_order: 26 },

  // Root Vegetables
  { name: 'Ooty Carrot', local_name: 'Ooty Carrot', name_ta: 'ஊட்டி கேரட்', category: 'Root Vegetables', price_per_kg: 52, emoji: '', image_url: '/images/veg/ooty-carrot.webp', in_stock: 1, sort_order: 27 },
  { name: 'Kodaikanal Carrot', local_name: 'Kodaikanal Carrot', name_ta: 'கொடைக்கானல் கேரட்', category: 'Root Vegetables', price_per_kg: 60, emoji: '', image_url: '/images/veg/kodaikanal-carrot.webp', in_stock: 1, sort_order: 28 },
  { name: 'Radish', local_name: 'Mullangi', name_ta: 'முள்ளங்கி', category: 'Root Vegetables', price_per_kg: 36, emoji: '', image_url: '/images/veg/radish.webp', in_stock: 1, sort_order: 29 },
  { name: 'Turnip', local_name: 'Nookal', name_ta: 'நூக்கல்', category: 'Root Vegetables', price_per_kg: 48, emoji: '', image_url: '/images/veg/turnip.webp', in_stock: 1, sort_order: 30 },
  { name: 'Sweet Potato', local_name: 'Sakkaraivalli Kizhangu', name_ta: 'சர்க்கரைவள்ளிக் கிழங்கு', category: 'Root Vegetables', price_per_kg: 48, emoji: '', image_url: '/images/veg/sweet-potato.webp', in_stock: 1, sort_order: 31 },
  { name: 'Tapioca', local_name: 'Maravalli Kizhangu', name_ta: 'மரவள்ளிக் கிழங்கு', category: 'Root Vegetables', price_per_kg: 40, emoji: '', image_url: '/images/veg/tapioca.webp', in_stock: 1, sort_order: 32 },
  { name: 'Elephant Foot Yam', local_name: 'Senai Kizhangu', name_ta: 'சேனைக்கிழங்கு', category: 'Root Vegetables', price_per_kg: 60, emoji: '', image_url: '/images/veg/senai-kizhangu.webp', in_stock: 1, sort_order: 33 },
  { name: 'Chinese Potato', local_name: 'Siru Kizhangu', name_ta: 'சிறுகிழங்கு', category: 'Root Vegetables', price_per_kg: 90, emoji: '', image_url: '/images/veg/siru-kizhangu.webp', in_stock: 1, sort_order: 34 },
  { name: 'Colocasia', local_name: 'Seppankizhangu', name_ta: 'சேப்பங்கிழங்கு', category: 'Root Vegetables', price_per_kg: 65, emoji: '', image_url: '/images/veg/seppankizhangu.webp', in_stock: 1, sort_order: 35 },
  { name: 'Ginger', local_name: 'Inji', name_ta: 'இஞ்சி', category: 'Root Vegetables', price_per_kg: 140, emoji: '', image_url: '/images/veg/ginger.webp', in_stock: 1, sort_order: 36 },
  { name: 'Garlic', local_name: 'Poondu', name_ta: 'பூண்டு', category: 'Root Vegetables', price_per_kg: 180, emoji: '', image_url: '/images/veg/garlic.webp', in_stock: 1, sort_order: 37 },

  // Leafy Greens
  { name: 'Cabbage', local_name: 'Muttaikose', name_ta: 'முட்டைக்கோஸ்', category: 'Leafy Greens', price_per_kg: 36, emoji: '', image_url: '/images/veg/cabbage-v2.webp', in_stock: 1, sort_order: 38 },
  { name: 'Red Cabbage', local_name: 'Sivappu Muttaikose', name_ta: 'சிவப்பு முட்டைக்கோஸ்', category: 'Leafy Greens', price_per_kg: 72, emoji: '', image_url: '/images/veg/red-cabbage.webp', in_stock: 1, sort_order: 39 },
  { name: 'Broccoli', local_name: 'Broccoli', name_ta: 'புரோக்கோலி', category: 'Leafy Greens', price_per_kg: 120, emoji: '', image_url: '/images/veg/broccoli.webp', in_stock: 1, sort_order: 40 },
  { name: 'Banana Flower', local_name: 'Vazhaipoo', name_ta: 'வாழைப்பூ', category: 'Leafy Greens', price_per_kg: 45, emoji: '', image_url: '/images/veg/banana-flower.webp', in_stock: 1, sort_order: 41 },
  { name: 'Coriander Leaves', local_name: 'Kothamalli', name_ta: 'கொத்தமல்லி', category: 'Leafy Greens', price_per_kg: 80, emoji: '', image_url: '/images/veg/coriander-v2.webp', in_stock: 1, sort_order: 42 },
  { name: 'Curry Leaves', local_name: 'Karuveppilai', name_ta: 'கறிவேப்பிலை', category: 'Leafy Greens', price_per_kg: 100, emoji: '', image_url: '/images/veg/curry-leaves-v2.webp', in_stock: 1, sort_order: 43 },
  { name: 'Mint Leaves', local_name: 'Pudina', name_ta: 'புதினா', category: 'Leafy Greens', price_per_kg: 80, emoji: '', image_url: '/images/veg/mint-v2.webp', in_stock: 1, sort_order: 44 },
];

export const DEFAULT_AREAS = [
  { name: 'Vadakarai (Periyakulam)', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Thenkarai (Periyakulam)', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Kaikatti (Periyakulam)', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Endapuli (Periyakulam)', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Lakshmipuram (Periyakulam)', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Tamaraikulam (Periyakulam)', pincode: '625605', delivery_fee: 25, free_above: 300, min_order: 50 },
  { name: 'Periyakulam Town', pincode: '625601', delivery_fee: 25, free_above: 300, min_order: 50 },
];

export function seedDatabase({ force = false } = {}) {
  const existingCount = db.prepare('SELECT COUNT(*) AS count FROM vegetables').get().count;

  if (force || existingCount === 0) {
    if (force) {
      db.prepare('DELETE FROM vegetables').run();
    }
    const insertVeg = db.prepare(`
      INSERT INTO vegetables (name, local_name, name_ta, category, price_per_kg, in_stock, emoji, image_url, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    runTransaction(() => {
      for (const item of INITIAL_VEGETABLES) {
        insertVeg.run(
          item.name,
          item.local_name,
          item.name_ta || '',
          item.category,
          item.price_per_kg,
          item.in_stock,
          item.emoji,
          item.image_url || '',
          item.sort_order
        );
      }
    });
  }

  if (force || !getSetting('store_name')) {
    setSetting('store_name', 'Azeez Mart');
  }
  if (force || !getSetting('owner_whatsapp')) {
    setSetting('owner_whatsapp', process.env.OWNER_WHATSAPP || '919025519125');
  }
  if (force || !getSetting('upi_id')) {
    setSetting('upi_id', 'azeezmart@upi');
  }
  if (force || getSetting('free_delivery_threshold') === null) {
    setSetting('free_delivery_threshold', 300);
  }
  if (force || getSetting('default_delivery_fee') === null) {
    setSetting('default_delivery_fee', 25);
  }
  if (force || getSetting('min_order_amount') === null) {
    setSetting('min_order_amount', 50);
  }
  if (force || !getSetting('areas')) {
    setSetting('areas', DEFAULT_AREAS);
  }

  const adminPin = process.env.ADMIN_PIN || '1986';
  if (force || !getSetting('admin_pin_hash')) {
    const hash = bcrypt.hashSync(adminPin, 10);
    setSetting('admin_pin_hash', hash);
  }

  return {
    vegetablesCount: db.prepare('SELECT COUNT(*) AS count FROM vegetables').get().count,
    adminPinHint: adminPin,
  };
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  const result = seedDatabase({ force: process.argv.includes('--force') });
  console.log(`Seeded ${result.vegetablesCount} vegetables and default store settings.`);
  console.log(`Default Admin PIN: ${result.adminPinHint}`);
}

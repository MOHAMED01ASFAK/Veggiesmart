# Azeez Mart — Periyakulam Fresh Vegetables (PWA + TWA)

Full-stack hometown vegetable delivery web application for **Azeez Mart** (Periyakulam, Theni, Tamil Nadu) built with **Preact + Vite + Tailwind CSS**, **Express**, and **Node.js `node:sqlite`** (Node >= 22.5).

---

## Key Features
- **Customer Storefront (`/`):** Bilingual English / Tamil (`தமிழ்`) toggle, 44+ compressed `.webp` vegetable images, Periyakulam delivery area/pincode selector, `250g / 500g / 1kg / 2kg` weight selectors, Wishlist, Weekly Family Combos, and live catalog updates.
- **Customer Auth Modes (`AUTH_MODE`):**
  - `open` *(default)*: Instant Name + Phone + Area + Address onboarding (`Continue to Store`), no SMS required.
  - `sms`: 6-digit OTP via Fast2SMS (`SMS_PROVIDER=fast2sms`) or console (`SMS_PROVIDER=console`) with 5-attempt lockout.
- **Order Tracking (`/track`):** Customer-scoped live order tracking (`Ordered` → `Confirmed` → `Packed` → `Out for Delivery` → `Delivered`) with 20s auto-refresh and customer cancellation for `Pending` / `Ordered` orders.
- **PIN-Protected Owner Dashboard (`/admin`):**
  - PIN-only authentication (hash stored in SQLite `settings.admin_pin_hash`, `ADMIN_PIN` env, or dev fallback `1234` only when `NODE_ENV !== 'production'`).
  - Live polling (`/api/admin/orders/summary` every 8s) + SSE (`/api/events/orders`), 4-tone Web Audio bell chime, browser/phone push notifications (`web-push`), printable delivery slips, and 1-tap customer WhatsApp status updates.
  - Multi-channel owner alerts: **WhatsApp** (`callmebot` or Meta `cloud` API), **Telegram**, and **Web Push**.

---

## Local Development

```powershell
# 1. Install dependencies & build frontend
npm run build

# 2. Seed initial 44 vegetables & default Periyakulam areas
npm run seed

# 3. Start server (http://localhost:3001)
npm start
```

For hot-reload development, run `npm run dev:server` and `npm run dev:client` in separate terminals.

### Running Automated Tests
```powershell
node --test tests/api.test.mjs tests/notify.test.mjs
```

---

## Environment Variables (`server/.env`)
Copy `server/.env.example` to `server/.env` and configure:
- `NODE_ENV=production`
- `ADMIN_PIN` — Required in production (4–8 digits). Set `ADMIN_PIN_RESET=true` to clear a saved `admin_pin_hash` on boot.
- `AUTH_MODE` — `open` (default) or `sms` (`strict` is treated as `sms`).
- `SMS_PROVIDER` / `FAST2SMS_API_KEY` — Required when `AUTH_MODE=sms` (`fast2sms` or `console`).
- `OWNER_WHATSAPP` — Owner WhatsApp number with country code (default `919025519125`).
- `WHATSAPP_PROVIDER` — `callmebot` or `cloud`.
- `CALLMEBOT_APIKEY` — For CallMeBot WhatsApp alerts.
- `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME` — For Meta WhatsApp Cloud API.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — Optional plain-text Telegram order alerts.
- `VAPID_SUBJECT` — Contact mailto/URL for Web Push VAPID keys.
- `DB_PATH` — SQLite file path (e.g. `/var/data/azeez.db` on Render).

### CallMeBot Free WhatsApp Alert Setup
1. Save **`+34 644 51 95 23`** in your phone contacts.
2. From your owner WhatsApp (`+91 9025519125`), send this exact message to that number:
   `I allow callmebot to send me messages`
3. You will receive your `apikey` reply. Set `WHATSAPP_PROVIDER=callmebot` and `CALLMEBOT_APIKEY=<your_key>` in Render Environment Variables.

---

## Render Production Deployment
1. Push this repository to GitHub (never commit `server/.env`, `node_modules/`, or `server/data/*.db*`).
2. Create a **Blueprint** or **Web Service** on Render using `render.yaml` (`NODE_VERSION=22`, `plan: starter`, persistent disk mounted at `/var/data`, `DB_PATH=/var/data/azeez.db`).
   > **Warning:** Render's **Free** tier does not support persistent disks—any SQLite database stored on ephemeral disk is **lost on every server restart or redeploy**. Always use a persistent disk (`/var/data/azeez.db`) for live customer orders.
3. **iPhone / iPad Push Note:** On iOS Safari, Web Push notifications in `/admin` → **Alerts** work only after tapping **Share → Add to Home Screen** and opening Azeez Mart from the home screen icon.

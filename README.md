# Apna Mandi Fresh — Hometown Vegetable Delivery (PWA + TWA)

A lightweight, production-ready full-stack hometown vegetable delivery web app designed to load fast on 4G/mobile data and package into a Google Play Trusted Web Activity (TWA) Android `.aab` strictly under **5 MB**.

## Tech Stack
- **Frontend (`/client`):** Preact + Vite + Tailwind CSS (inline SVG icons + emojis, zero heavy UI libraries).
- **Backend (`/server`):** Node.js + Express + SQLite (`better-sqlite3`) with HTTP-only JWT cookie auth (`bcryptjs` + `jsonwebtoken`).
- **PWA & TWA Ready:** `manifest.json`, offline-capable `sw.js`, and `/.well-known/assetlinks.json`.

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm --prefix server install
   npm --prefix client install
   ```

2. **Seed the database** (15 common Indian vegetables, default localities, and default Admin PIN `admin123`):
   ```bash
   npm run seed
   ```

3. **Run backend & frontend in development:**
   - Terminal 1 (API server on `http://localhost:3001`):
     ```bash
     npm run dev:server
     ```
   - Terminal 2 (Vite dev server on `http://localhost:5173`):
     ```bash
     npm run dev:client
     ```

4. **Production build + size verification (< 5 MB check):**
   ```bash
   npm run build
   npm start
   ```
   The Express server serves both `/api/*` and the compiled `/client/dist` SPA on `http://localhost:3001`.

---

## Routes & Default Credentials
- **Customer Storefront:** `/`
- **Customer Order Tracking:** `/track`
- **Store Owner Admin Dashboard:** `/admin`
  - **Default Admin PIN:** `admin123` (override via `ADMIN_PIN` environment variable or change inside **Store Settings**).

---

## Free Cloud Deployment (Render / Railway)

### Option A: Deploy Full-Stack on Render (Free Tier)
1. Push this repository to GitHub.
2. In Render, create a **New Web Service** connected to your repo.
3. Set **Build Command:**
   ```bash
   npm --prefix server install && npm --prefix client install && npm run build
   ```
4. Set **Start Command:**
   ```bash
   npm start
   ```
5. Add Environment Variables:
   - `NODE_ENV=production`
   - `JWT_SECRET=<your-long-random-secret>`
   - `ADMIN_PIN=<your-chosen-pin>`
   - `COOKIE_SECURE=true` (Render serves HTTPS)
6. *(Optional for persistent SQLite across restarts)*: Attach a Render Persistent Disk mounted at `/opt/render/project/src/server/data` or set `DB_PATH` to your disk mount path.

---

## Packaging into an Android `.aab` (< 5 MB) for Google Play Store

Because a Trusted Web Activity (TWA) is a thin native Chrome wrapper around your hosted HTTPS PWA, the `.aab` itself is typically **1.5 MB – 3 MB** (well under 5 MB).

1. **Deploy your app to an HTTPS URL** (e.g., `https://apna-mandi.onrender.com`).
2. **Generate the TWA with PWABuilder:**
   - Open [pwabuilder.com](https://www.pwabuilder.com/), enter your live HTTPS URL, and click **Start**.
   - Click **Package for Stores** → **Android** → **Generate Package**.
   - Set your **Package ID** (e.g., `com.apnamandi.twa`), App Name, and choose **Generate signing key** (or upload your own keystore).
   - Download the zip containing the `.aab` file and `assetlinks.json`.
3. **Link Digital Asset Links (`assetlinks.json`):**
   - Copy the `sha256_cert_fingerprints` from PWABuilder (and later from **Google Play Console → Setup → App Integrity → App signing key certificate**) into `client/public/.well-known/assetlinks.json`.
   - Rebuild & redeploy so `https://<your-domain>/.well-known/assetlinks.json` serves your real SHA-256 fingerprint (this removes the browser URL bar inside the Android app).
4. **Upload to Google Play Console:**
   - Upload the generated `.aab` to Internal Testing or Production track in Google Play Console.

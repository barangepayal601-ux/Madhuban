# Madhuban Restaurant — Online Ordering & Owner Dashboard (Zero-Install HTML)

**Good Food. Good Mood.**

A complete, luxury dark-themed Indian restaurant ordering website built in **pure HTML, CSS, and JavaScript** — **no Next.js, no Node.js, and no `npm install` downloads required!**

## Project Structure

- `index.html` — Welcome hub with quick QR table links (`T01`–`T10`) and Owner Portal link
- `r/madhuban-restaurant/index.html` — **Customer Ordering Website** (supports `?table=T01` QR detection)
- `r/madhuban-restaurant/order.html` — **Order Confirmation & Live Status Tracker**
- `owner/login/index.html` — **Owner Login Portal**
- `owner/dashboard/index.html` — **Owner Dashboard** (Live Orders, Menu & Products, Tables & QR Codes, Sales Summary, Supabase Settings)
- `public/madhuban-logo.svg` — Madhuban Restaurant logo (replace this file anytime with your own SVG logo)
- `assets/images/` — 12 unique, high-resolution local Indian food photographs + widescreen hero banner
- `config.js` — Single file to paste your public `SUPABASE_URL` and `SUPABASE_ANON_KEY`
- `sql/madhuban-supabase-extras.sql` — Optional helper SQL to enable Realtime on `orders`, Storage bucket for dish uploads, and privacy-safe `get_order_status` RPC

## Open & Test Immediately (Zero Setup)

Just double-click `index.html` (or serve the folder with any static server like VS Code Live Server / Netlify Drop / Vercel).

When `config.js` has blank Supabase keys, the app automatically runs in **Interactive Local Demo Mode** (`localStorage` + `BroadcastChannel`):
- Open `r/madhuban-restaurant/index.html?table=T04` in one tab.
- Open `owner/login/index.html` → click **Enter Demo Dashboard** in a second tab.
- Place an order in the customer tab → it immediately rings and appears live in the Owner Dashboard!
- Accept / Preparing / Ready status changes update the customer's confirmation tracker in real time.
- Editing prices, toggling availability, or adding dishes updates the customer menu instantly.

## Connect Your Existing Supabase Project

1. Open `config.js` and paste **ONLY** your public credentials:
   ```js
   SUPABASE_URL: "https://your-project-id.supabase.co",
   SUPABASE_ANON_KEY: "your-public-anon-or-publishable-key",
   ```
   > **Security Reminder:** Never paste your `service_role` key into frontend files.
2. In your Supabase SQL Editor, run `sql/madhuban-supabase-extras.sql` once to turn on Realtime for `orders`, create the `product-images` upload bucket, and enable secure order status tracking.
3. Make sure your owner account exists in **Supabase Authentication** and has a matching row in `public.profiles` linked to the `madhuban-restaurant` `restaurant_id`.
4. Open `/owner/login/` and sign in with your Supabase email & password.

## Security Guarantees

- Customer order placement calls `public.place_order` RPC sending **only** `product_id` and `quantity` — never prices.
- Respects Row Level Security on every table (`restaurants`, `profiles`, `categories`, `products`, `dining_tables`, `orders`, `order_items`).
- Owner queries are scoped to the authenticated owner's `restaurant_id`.
- All dynamic HTML content is escaped to prevent XSS.

/**
 * Madhuban Restaurant — Configuration
 * ------------------------------------------------------------------
 * Paste ONLY your public Supabase Project URL and public anon/publishable key.
 * SECURITY WARNING: NEVER put your service_role key in frontend code!
 *
 * When SUPABASE_URL and SUPABASE_ANON_KEY are left blank, the website
 * automatically runs in Interactive Local Demo Mode (localStorage + BroadcastChannel)
 * so every button, cart, checkout, QR table, owner dashboard, and live order
 * notification works immediately with zero installs or setup.
 */
window.MADHUBAN_CONFIG = {
  // Example: "https://abcdefghijklmno.supabase.co"
  SUPABASE_URL: "https://cqqfqgasakmznicvtjjg.supabase.co/rest/v1/",

  // Example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." (anon / publishable key ONLY)
  SUPABASE_ANON_KEY: "sb_publishable_KlWy5Eti2POsJfYgaTfbPw_Mgpw59ji",

  // Must match public.restaurants.slug in your Supabase database
  RESTAURANT_SLUG: "madhuban-restaurant",

  // Restaurant brand metadata (fallback / header presentation)
  BRAND_NAME: "Madhuban Restaurant",
  TAGLINE: "Good Food. Good Mood.",
  CURRENCY_SYMBOL: "₹",
  DEFAULT_TABLE: "T01",

  // Optional Supabase Storage bucket for owner product image uploads
  STORAGE_BUCKET: "product-images",

  // Local path prefix relative to project root (works on file://, Live Server, Vercel, Netlify)
  DEMO_OWNER_HINT: {
    email: "owner@madhuban.demo",
    note: "Demo Mode is active because Supabase keys are not yet configured in config.js."
  }
};

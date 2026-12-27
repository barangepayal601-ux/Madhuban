/**
 * Madhuban Restaurant — Unified Data & Realtime Layer
 * ------------------------------------------------------------------
 * - Uses Supabase JS v2 when config.js contains valid SUPABASE_URL + SUPABASE_ANON_KEY.
 * - Uses the exact schema: restaurants, profiles, categories, products, dining_tables, orders, order_items.
 * - Uses the secure `place_order` RPC for customer order placement (never sends prices).
 * - Uses Supabase Realtime `postgres_changes` for live incoming orders.
 * - Respects Row Level Security (no service_role key anywhere).
 * - Gracefully falls back to Local Demo Mode (localStorage + BroadcastChannel)
 *   when Supabase keys are not yet configured, so the entire app works immediately!
 */
(function () {
  const LS_KEYS = {
    categories: "madhuban_demo_categories_v1",
    products: "madhuban_demo_products_v1",
    tables: "madhuban_demo_tables_v1",
    orders: "madhuban_demo_orders_v1",
    session: "madhuban_demo_owner_session_v1",
    configOverride: "madhuban_runtime_supabase_override_v1",
    orderReceipts: "madhuban_order_receipts_v1"
  };

  const CHANNEL_NAME = "madhuban_realtime_bus";
  let broadcast = null;
  try {
    if ("BroadcastChannel" in window) broadcast = new BroadcastChannel(CHANNEL_NAME);
  } catch (_) {
    broadcast = null;
  }

  function getRuntimeConfig() {
    const base = window.MADHUBAN_CONFIG || {};
    let override = {};
    try {
      const saved = localStorage.getItem(LS_KEYS.configOverride);
      if (saved) override = JSON.parse(saved) || {};
    } catch (_) {
      override = {};
    }
    return {
      ...base,
      SUPABASE_URL: (override.SUPABASE_URL || base.SUPABASE_URL || "").trim(),
      SUPABASE_ANON_KEY: (override.SUPABASE_ANON_KEY || base.SUPABASE_ANON_KEY || "").trim()
    };
  }

  function isSupabaseConfigured() {
    const cfg = getRuntimeConfig();
    return Boolean(
      cfg.SUPABASE_URL &&
      cfg.SUPABASE_ANON_KEY &&
      /^https:\/\/.+/i.test(cfg.SUPABASE_URL) &&
      cfg.SUPABASE_ANON_KEY.length > 20 &&
      typeof window.supabase !== "undefined" &&
      typeof window.supabase.createClient === "function"
    );
  }

  let sbClient = null;
  let sbClientKey = "";
  function getClient() {
    if (!isSupabaseConfigured()) return null;
    const cfg = getRuntimeConfig();
    const key = cfg.SUPABASE_URL + "|" + cfg.SUPABASE_ANON_KEY;
    if (!sbClient || sbClientKey !== key) {
      sbClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      sbClientKey = key;
    }
    return sbClient;
  }

  function getMode() {
    return isSupabaseConfigured() ? "supabase" : "demo";
  }

  function saveRuntimeSupabaseOverride(url, anonKey) {
    const cleanUrl = (url || "").trim();
    const cleanKey = (anonKey || "").trim();
    if (!cleanUrl && !cleanKey) {
      localStorage.removeItem(LS_KEYS.configOverride);
    } else {
      localStorage.setItem(
        LS_KEYS.configOverride,
        JSON.stringify({ SUPABASE_URL: cleanUrl, SUPABASE_ANON_KEY: cleanKey })
      );
    }
    sbClient = null;
    sbClientKey = "";
  }

  // ---------- Local Demo Storage Helpers ----------
  function ensureDemoSeeded() {
    const seed = window.MADHUBAN_SEED;
    if (!localStorage.getItem(LS_KEYS.categories)) {
      localStorage.setItem(LS_KEYS.categories, JSON.stringify(seed.CATEGORIES));
    }
    if (!localStorage.getItem(LS_KEYS.products)) {
      localStorage.setItem(LS_KEYS.products, JSON.stringify(seed.PRODUCTS));
    }
    if (!localStorage.getItem(LS_KEYS.tables)) {
      localStorage.setItem(LS_KEYS.tables, JSON.stringify(seed.TABLES));
    }
    if (!localStorage.getItem(LS_KEYS.orders)) {
      localStorage.setItem(LS_KEYS.orders, JSON.stringify(seed.DEMO_ORDERS));
    }
  }

  function readDemo(key) {
    ensureDemoSeeded();
    try {
      return JSON.parse(localStorage.getItem(key) || "[]");
    } catch (_) {
      return [];
    }
  }

  function writeDemo(key, data, eventType, payload) {
    localStorage.setItem(key, JSON.stringify(data));
    if (broadcast && eventType) {
      broadcast.postMessage({ type: eventType, payload, ts: Date.now() });
    }
  }

  function resetDemoData() {
    Object.values(LS_KEYS).forEach((k) => {
      if (k !== LS_KEYS.configOverride && k !== LS_KEYS.session) localStorage.removeItem(k);
    });
    ensureDemoSeeded();
    if (broadcast) broadcast.postMessage({ type: "demo_reset", ts: Date.now() });
  }

  // ---------- Order Receipt Snapshot (for secure customer confirmation page) ----------
  function saveOrderReceipt(receipt) {
    try {
      const map = JSON.parse(localStorage.getItem(LS_KEYS.orderReceipts) || "{}");
      map[receipt.id] = receipt;
      // Keep last 20 receipts
      const entries = Object.entries(map).slice(-20);
      localStorage.setItem(LS_KEYS.orderReceipts, JSON.stringify(Object.fromEntries(entries)));
    } catch (_) {
      // ignore storage errors
    }
  }

  function getOrderReceipt(orderId) {
    try {
      const map = JSON.parse(localStorage.getItem(LS_KEYS.orderReceipts) || "{}");
      return map[orderId] || null;
    } catch (_) {
      return null;
    }
  }

  // ---------- Public Customer Menu API ----------
  async function loadPublicMenu() {
    const cfg = getRuntimeConfig();
    const slug = cfg.RESTAURANT_SLUG || "madhuban-restaurant";

    if (getMode() === "supabase") {
      const sb = getClient();
      const { data: restaurant, error: rErr } = await sb
        .from("restaurants")
        .select("*")
        .eq("slug", slug)
        .eq("is_active", true)
        .single();
      if (rErr) throw rErr;

      const [catRes, prodRes, tblRes] = await Promise.all([
        sb.from("categories")
          .select("*")
          .eq("restaurant_id", restaurant.id)
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
        sb.from("products")
          .select("*")
          .eq("restaurant_id", restaurant.id)
          .eq("is_available", true)
          .order("name", { ascending: true }),
        sb.from("dining_tables")
          .select("*")
          .eq("restaurant_id", restaurant.id)
          .eq("is_active", true)
          .order("table_code", { ascending: true })
      ]);

      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (tblRes.error) throw tblRes.error;

      return {
        mode: "supabase",
        restaurant,
        categories: catRes.data || [],
        products: prodRes.data || [],
        tables: tblRes.data || []
      };
    }

    // Demo Mode
    const categories = readDemo(LS_KEYS.categories)
      .filter((c) => c.is_active)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    const products = readDemo(LS_KEYS.products).filter((p) => p.is_available);
    const tables = readDemo(LS_KEYS.tables)
      .filter((t) => t.is_active)
      .sort((a, b) => a.table_code.localeCompare(b.table_code));

    return {
      mode: "demo",
      restaurant: window.MADHUBAN_SEED.RESTAURANT,
      categories,
      products,
      tables
    };
  }

  /**
   * Secure Order Placement:
   * NEVER sends unit_price, subtotal, or total to the backend!
   * Only sends product_id and quantity to `public.place_order`.
   */
  async function placeOrder({ tableCode, customerName, customerPhone, orderType, notes, items }) {
    const cfg = getRuntimeConfig();
    const slug = cfg.RESTAURANT_SLUG || "madhuban-restaurant";
    const safeItems = items.map((it) => ({
      product_id: String(it.product_id),
      quantity: Number(it.quantity)
    }));

    const noteParts = [];
    if (orderType === "takeaway") noteParts.push("[TAKEAWAY]");
    if (customerPhone && customerPhone.trim()) noteParts.push("Phone: " + customerPhone.trim());
    if (notes && notes.trim()) noteParts.push(notes.trim());
    const combinedNotes = noteParts.join(" | ").slice(0, 500) || null;

    if (getMode() === "supabase") {
      const sb = getClient();
      const { data: orderId, error } = await sb.rpc("place_order", {
        p_restaurant_slug: slug,
        p_table_code: tableCode,
        p_customer_name: customerName.trim(),
        p_items: safeItems,
        p_notes: combinedNotes
      });
      if (error) throw error;

      const receipt = {
        id: orderId,
        restaurant_slug: slug,
        table_code: tableCode,
        customer_name: customerName.trim(),
        customer_phone: (customerPhone || "").trim(),
        order_type: orderType || "dine_in",
        notes: combinedNotes || "",
        status: "pending",
        created_at: new Date().toISOString(),
        items: items.map((it) => ({
          product_id: it.product_id,
          product_name: it.name,
          unit_price: Number(it.price),
          quantity: Number(it.quantity),
          subtotal: Number(it.price) * Number(it.quantity)
        })),
        total: items.reduce((sum, it) => sum + Number(it.price) * Number(it.quantity), 0),
        mode: "supabase"
      };
      saveOrderReceipt(receipt);
      return receipt;
    }

    // Demo Mode — replicate exact `place_order` server-side validation & pricing!
    const allProducts = readDemo(LS_KEYS.products);
    const allTables = readDemo(LS_KEYS.tables);
    const table = allTables.find((t) => t.table_code === tableCode && t.is_active);
    if (!table) throw new Error("Invalid or inactive restaurant table.");
    if (!customerName || !customerName.trim()) throw new Error("Please enter your name.");
    if (!safeItems.length) throw new Error("Your cart is empty.");

    let total = 0;
    const orderItems = safeItems.map((req) => {
      const prod = allProducts.find((p) => p.id === req.product_id && p.is_available);
      if (!prod) throw new Error("One or more items in your cart are no longer available.");
      if (req.quantity < 1 || req.quantity > 20) throw new Error("Quantity must be between 1 and 20.");
      const subtotal = Number(prod.price) * req.quantity;
      total += subtotal;
      return {
        id: window.MadhubanUI.uuid(),
        product_id: prod.id,
        product_name: prod.name,
        unit_price: Number(prod.price),
        quantity: req.quantity,
        subtotal
      };
    });

    const newOrder = {
      id: window.MadhubanUI.uuid(),
      restaurant_id: window.MADHUBAN_SEED.RESTAURANT.id,
      table_id: table.id,
      table_code: table.table_code,
      customer_name: customerName.trim(),
      customer_phone: (customerPhone || "").trim(),
      order_type: orderType || "dine_in",
      total,
      status: "pending",
      notes: combinedNotes || "",
      created_at: new Date().toISOString(),
      order_items: orderItems
    };

    const orders = readDemo(LS_KEYS.orders);
    orders.unshift(newOrder);
    writeDemo(LS_KEYS.orders, orders, "order_created", newOrder);

    const receipt = { ...newOrder, items: orderItems, mode: "demo" };
    saveOrderReceipt(receipt);
    return receipt;
  }

  async function getOrderForConfirmation(orderId) {
    if (getMode() === "supabase") {
      const receipt = getOrderReceipt(orderId);
      const sb = getClient();
      // Optional secure RPC if installed from sql/madhuban-supabase-extras.sql
      try {
        const { data, error } = await sb.rpc("get_order_status", { p_order_id: orderId });
        if (!error && data && data.length > 0) {
          return {
            ...(receipt || {}),
            ...data[0],
            items: (receipt && receipt.items) || data[0].items || [],
            mode: "supabase"
          };
        }
      } catch (_) {
        // Optional RPC not installed yet — gracefully return session receipt
      }
      if (receipt) return receipt;
      return null;
    }

    const orders = readDemo(LS_KEYS.orders);
    const found = orders.find((o) => o.id === orderId);
    if (found) return { ...found, items: found.order_items || [], mode: "demo" };
    return getOrderReceipt(orderId);
  }

  function subscribeOrderStatus(orderId, onStatusChange) {
    if (getMode() === "supabase") {
      // Poll optional get_order_status every 15s (RLS blocks anon SELECT on orders)
      const timer = setInterval(async () => {
        try {
          const updated = await getOrderForConfirmation(orderId);
          if (updated && updated.status) onStatusChange(updated);
        } catch (_) {
          // ignore
        }
      }, 15000);
      return () => clearInterval(timer);
    }

    const handler = (ev) => {
      if (ev.data && ev.data.type === "order_updated" && ev.data.payload?.id === orderId) {
        onStatusChange(ev.data.payload);
      }
    };
    const storageHandler = (ev) => {
      if (ev.key === LS_KEYS.orders) {
        const found = readDemo(LS_KEYS.orders).find((o) => o.id === orderId);
        if (found) onStatusChange(found);
      }
    };
    if (broadcast) broadcast.addEventListener("message", handler);
    window.addEventListener("storage", storageHandler);
    return () => {
      if (broadcast) broadcast.removeEventListener("message", handler);
      window.removeEventListener("storage", storageHandler);
    };
  }

  // ---------- Owner Authentication ----------
  async function ownerSignIn(email, password) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;

      const { data: profile, error: pErr } = await sb
        .from("profiles")
        .select("id, restaurant_id, role")
        .eq("id", data.user.id)
        .single();
      if (pErr || !profile) {
        await sb.auth.signOut();
        throw new Error("No restaurant owner profile is linked to this account. Add a row in public.profiles.");
      }
      return { user: data.user, profile, mode: "supabase" };
    }

    // Demo Mode Login
    const session = {
      user: { id: "demo-owner", email: email || "owner@madhuban.demo" },
      profile: { id: "demo-owner", restaurant_id: window.MADHUBAN_SEED.RESTAURANT.id, role: "owner" },
      mode: "demo"
    };
    sessionStorage.setItem(LS_KEYS.session, JSON.stringify(session));
    return session;
  }

  async function ownerGetSession() {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const { data: profile } = await sb
        .from("profiles")
        .select("id, restaurant_id, role")
        .eq("id", data.session.user.id)
        .single();
      if (!profile) return null;
      return { user: data.session.user, profile, mode: "supabase" };
    }

    try {
      const saved = sessionStorage.getItem(LS_KEYS.session);
      if (saved) return JSON.parse(saved);
    } catch (_) {
      return null;
    }
    return null;
  }

  async function ownerSignOut() {
    if (getMode() === "supabase") {
      const sb = getClient();
      await sb.auth.signOut();
      return;
    }
    sessionStorage.removeItem(LS_KEYS.session);
  }

  // ---------- Owner Dashboard Data API ----------
  async function ownerLoadAll(restaurantId) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const [restRes, catRes, prodRes, tblRes, ordRes] = await Promise.all([
        sb.from("restaurants").select("*").eq("id", restaurantId).single(),
        sb.from("categories").select("*").eq("restaurant_id", restaurantId).order("sort_order", { ascending: true }),
        sb.from("products").select("*").eq("restaurant_id", restaurantId).order("name", { ascending: true }),
        sb.from("dining_tables").select("*").eq("restaurant_id", restaurantId).order("table_code", { ascending: true }),
        sb.from("orders")
          .select("*, order_items(*), dining_tables(table_code)")
          .eq("restaurant_id", restaurantId)
          .order("created_at", { ascending: false })
          .limit(200)
      ]);
      if (restRes.error) throw restRes.error;
      if (catRes.error) throw catRes.error;
      if (prodRes.error) throw prodRes.error;
      if (tblRes.error) throw tblRes.error;
      if (ordRes.error) throw ordRes.error;

      const orders = (ordRes.data || []).map((o) => ({
        ...o,
        table_code: o.dining_tables?.table_code || "—"
      }));

      return {
        mode: "supabase",
        restaurant: restRes.data,
        categories: catRes.data || [],
        products: prodRes.data || [],
        tables: tblRes.data || [],
        orders
      };
    }

    return {
      mode: "demo",
      restaurant: window.MADHUBAN_SEED.RESTAURANT,
      categories: readDemo(LS_KEYS.categories).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
      products: readDemo(LS_KEYS.products),
      tables: readDemo(LS_KEYS.tables).sort((a, b) => a.table_code.localeCompare(b.table_code)),
      orders: readDemo(LS_KEYS.orders).sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    };
  }

  async function ownerUpdateOrderStatus(orderId, restaurantId, newStatus) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { data, error } = await sb
        .from("orders")
        .update({ status: newStatus })
        .eq("id", orderId)
        .eq("restaurant_id", restaurantId)
        .select("*, order_items(*), dining_tables(table_code)")
        .single();
      if (error) throw error;
      return { ...data, table_code: data.dining_tables?.table_code || "—" };
    }

    const orders = readDemo(LS_KEYS.orders);
    const idx = orders.findIndex((o) => o.id === orderId);
    if (idx === -1) throw new Error("Order not found.");
    orders[idx] = { ...orders[idx], status: newStatus };
    writeDemo(LS_KEYS.orders, orders, "order_updated", orders[idx]);
    return orders[idx];
  }

  async function ownerSaveProduct(restaurantId, product) {
    const payload = {
      restaurant_id: restaurantId,
      category_id: product.category_id || null,
      name: product.name.trim(),
      description: (product.description || "").trim(),
      image_url: (product.image_url || "").trim() || null,
      price: Number(product.price),
      is_veg: Boolean(product.is_veg),
      is_available: Boolean(product.is_available)
    };

    if (!payload.name) throw new Error("Product name is required.");
    if (!Number.isFinite(payload.price) || payload.price < 0) throw new Error("Enter a valid INR price.");

    if (getMode() === "supabase") {
      const sb = getClient();
      if (product.id) {
        const { data, error } = await sb
          .from("products")
          .update(payload)
          .eq("id", product.id)
          .eq("restaurant_id", restaurantId)
          .select()
          .single();
        if (error) throw error;
        return data;
      }
      const { data, error } = await sb.from("products").insert(payload).select().single();
      if (error) throw error;
      return data;
    }

    const list = readDemo(LS_KEYS.products);
    if (product.id) {
      const idx = list.findIndex((p) => p.id === product.id);
      if (idx === -1) throw new Error("Product not found.");
      list[idx] = { ...list[idx], ...payload };
      writeDemo(LS_KEYS.products, list, "menu_updated", list[idx]);
      return list[idx];
    }
    const created = { id: window.MadhubanUI.uuid(), created_at: new Date().toISOString(), ...payload };
    list.push(created);
    writeDemo(LS_KEYS.products, list, "menu_updated", created);
    return created;
  }

  async function ownerToggleProductAvailability(restaurantId, productId, isAvailable) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { data, error } = await sb
        .from("products")
        .update({ is_available: Boolean(isAvailable) })
        .eq("id", productId)
        .eq("restaurant_id", restaurantId)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const list = readDemo(LS_KEYS.products);
    const idx = list.findIndex((p) => p.id === productId);
    if (idx === -1) throw new Error("Product not found.");
    list[idx] = { ...list[idx], is_available: Boolean(isAvailable) };
    writeDemo(LS_KEYS.products, list, "menu_updated", list[idx]);
    return list[idx];
  }

  async function ownerDeleteProduct(restaurantId, productId) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { error } = await sb
        .from("products")
        .delete()
        .eq("id", productId)
        .eq("restaurant_id", restaurantId);
      if (error) throw error;
      return true;
    }

    const list = readDemo(LS_KEYS.products).filter((p) => p.id !== productId);
    writeDemo(LS_KEYS.products, list, "menu_updated", { deleted: productId });
    return true;
  }

  async function ownerUploadImage(file, restaurantId) {
    if (!file) throw new Error("Select an image file.");
    if (file.size > 5 * 1024 * 1024) throw new Error("Please select an image under 5 MB.");

    if (getMode() === "supabase") {
      const sb = getClient();
      const bucket = getRuntimeConfig().STORAGE_BUCKET || "product-images";
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const path = `${restaurantId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from(bucket).upload(path, file, {
        cacheControl: "3600",
        upsert: false
      });
      if (error) {
        throw new Error(`Storage upload failed (${error.message}). Run sql/madhuban-supabase-extras.sql to create the "${bucket}" bucket, or paste a direct image URL.`);
      }
      const { data } = sb.storage.from(bucket).getPublicUrl(path);
      return data.publicUrl;
    }

    // Demo mode — compress/convert to data URL for instant preview & persistence
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.readAsDataURL(file);
    });
  }

  async function ownerAddTable(restaurantId, tableCode) {
    const code = String(tableCode || "").trim().toUpperCase();
    if (!code || code.length > 16) throw new Error("Enter a short table code like T11 or VIP1.");

    if (getMode() === "supabase") {
      const sb = getClient();
      const { data, error } = await sb
        .from("dining_tables")
        .insert({ restaurant_id: restaurantId, table_code: code, is_active: true })
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const list = readDemo(LS_KEYS.tables);
    if (list.some((t) => t.table_code.toUpperCase() === code)) {
      throw new Error(`Table ${code} already exists.`);
    }
    const created = { id: window.MadhubanUI.uuid(), restaurant_id: restaurantId, table_code: code, is_active: true };
    list.push(created);
    writeDemo(LS_KEYS.tables, list, "tables_updated", created);
    return created;
  }

  async function ownerToggleTable(restaurantId, tableId, isActive) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { data, error } = await sb
        .from("dining_tables")
        .update({ is_active: Boolean(isActive) })
        .eq("id", tableId)
        .eq("restaurant_id", restaurantId)
        .select()
        .single();
      if (error) throw error;
      return data;
    }

    const list = readDemo(LS_KEYS.tables);
    const idx = list.findIndex((t) => t.id === tableId);
    if (idx === -1) throw new Error("Table not found.");
    list[idx] = { ...list[idx], is_active: Boolean(isActive) };
    writeDemo(LS_KEYS.tables, list, "tables_updated", list[idx]);
    return list[idx];
  }

  async function ownerDeleteTable(restaurantId, tableId) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const { error } = await sb
        .from("dining_tables")
        .delete()
        .eq("id", tableId)
        .eq("restaurant_id", restaurantId);
      if (error) throw error;
      return true;
    }

    const list = readDemo(LS_KEYS.tables).filter((t) => t.id !== tableId);
    writeDemo(LS_KEYS.tables, list, "tables_updated", { deleted: tableId });
    return true;
  }

  function ownerSubscribeOrders(restaurantId, { onInsert, onUpdate }) {
    if (getMode() === "supabase") {
      const sb = getClient();
      const channel = sb
        .channel(`madhuban-orders-${restaurantId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` },
          async (payload) => {
            try {
              const { data } = await sb
                .from("orders")
                .select("*, order_items(*), dining_tables(table_code)")
                .eq("id", payload.new.id)
                .single();
              if (data) onInsert({ ...data, table_code: data.dining_tables?.table_code || "—" });
            } catch (_) {
              onInsert({ ...payload.new, order_items: [], table_code: "—" });
            }
          }
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "orders", filter: `restaurant_id=eq.${restaurantId}` },
          async (payload) => {
            try {
              const { data } = await sb
                .from("orders")
                .select("*, order_items(*), dining_tables(table_code)")
                .eq("id", payload.new.id)
                .single();
              if (data) onUpdate({ ...data, table_code: data.dining_tables?.table_code || "—" });
            } catch (_) {
              onUpdate(payload.new);
            }
          }
        )
        .subscribe();

      return () => sb.removeChannel(channel);
    }

    const handler = (ev) => {
      if (!ev.data) return;
      if (ev.data.type === "order_created") onInsert(ev.data.payload);
      if (ev.data.type === "order_updated") onUpdate(ev.data.payload);
    };
    const storageHandler = (ev) => {
      if (ev.key === LS_KEYS.orders && ev.newValue) {
        try {
          const next = JSON.parse(ev.newValue);
          if (next[0]) onInsert(next[0]);
        } catch (_) {
          // ignore
        }
      }
    };
    if (broadcast) broadcast.addEventListener("message", handler);
    window.addEventListener("storage", storageHandler);
    return () => {
      if (broadcast) broadcast.removeEventListener("message", handler);
      window.removeEventListener("storage", storageHandler);
    };
  }

  window.MadhubanDB = {
    getRuntimeConfig,
    getMode,
    isSupabaseConfigured,
    saveRuntimeSupabaseOverride,
    resetDemoData,
    loadPublicMenu,
    placeOrder,
    getOrderForConfirmation,
    subscribeOrderStatus,
    ownerSignIn,
    ownerGetSession,
    ownerSignOut,
    ownerLoadAll,
    ownerUpdateOrderStatus,
    ownerSaveProduct,
    ownerToggleProductAvailability,
    ownerDeleteProduct,
    ownerUploadImage,
    ownerAddTable,
    ownerToggleTable,
    ownerDeleteTable,
    ownerSubscribeOrders
  };
})();

/**
 * Madhuban Restaurant — Customer Ordering Controller
 */
(function () {
  const ROOT = "../../";
  const CART_KEY = "madhuban_customer_cart_v1";
  const ui = window.MadhubanUI;
  const db = window.MadhubanDB;

  const state = {
    mode: "demo",
    restaurant: null,
    categories: [],
    products: [],
    tables: [],
    tableCode: "T01",
    selectedCategory: "all",
    dietFilter: "all", // all | veg | nonveg
    search: "",
    orderType: "dine_in", // dine_in | takeaway
    customerName: "",
    customerPhone: "",
    notes: "",
    cart: {} // productId -> quantity
  };

  // ---------- Persistence ----------
  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
      if (saved && typeof saved === "object") state.cart = saved;
    } catch (_) {
      state.cart = {};
    }
  }
  function saveCart() {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  }

  function detectTableFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get("table") || params.get("t") || "").trim().toUpperCase();
    if (raw) {
      state.tableCode = raw;
      try { sessionStorage.setItem("madhuban_table_code", raw); } catch (_) {}
      return;
    }
    try {
      const prev = sessionStorage.getItem("madhuban_table_code");
      if (prev) {
        state.tableCode = prev;
        return;
      }
    } catch (_) {}
    state.tableCode = (window.MADHUBAN_CONFIG && window.MADHUBAN_CONFIG.DEFAULT_TABLE) || "T01";
  }

  function validateTableCode() {
    if (!state.tables.length) return;
    const match = state.tables.find((t) => t.table_code.toUpperCase() === state.tableCode.toUpperCase());
    if (match) {
      state.tableCode = match.table_code;
    } else {
      state.tableCode = state.tables[0].table_code;
    }
    updateTableLabels();
  }

  function updateTableLabels() {
    const headerTbl = document.getElementById("header-table-code");
    const eyebrow = document.getElementById("hero-table-eyebrow");
    const drawerSub = document.getElementById("drawer-table-label");
    if (headerTbl) headerTbl.textContent = state.tableCode;
    if (eyebrow) eyebrow.textContent = `Dine-In Table Ordering · Table ${state.tableCode}`;
    if (drawerSub) {
      drawerSub.textContent = state.orderType === "takeaway"
        ? `Takeaway Pickup · Ref ${state.tableCode}`
        : `Dine-In · Table ${state.tableCode}`;
    }
  }

  // ---------- Cart Helpers ----------
  function getCartItemsDetailed() {
    return Object.entries(state.cart)
      .map(([productId, qty]) => {
        const prod = state.products.find((p) => p.id === productId);
        if (!prod || qty <= 0) return null;
        return { ...prod, product_id: prod.id, quantity: qty, lineTotal: Number(prod.price) * qty };
      })
      .filter(Boolean);
  }

  function setCartQty(productId, qty) {
    const clamped = Math.min(20, Math.max(0, Number(qty) || 0));
    if (clamped === 0) {
      delete state.cart[productId];
    } else {
      state.cart[productId] = clamped;
    }
    saveCart();
    updateCartSummaryUI();
    renderMenu();
    renderDrawerBody();
  }

  function updateCartSummaryUI() {
    const items = getCartItemsDetailed();
    const count = items.reduce((s, it) => s + it.quantity, 0);
    const total = items.reduce((s, it) => s + it.lineTotal, 0);

    document.getElementById("header-cart-count").textContent = count;
    document.getElementById("header-cart-total").textContent = ui.formatINR(total);
    document.getElementById("float-cart-label").textContent =
      `${count} ${count === 1 ? "item" : "items"} · ${ui.formatINR(total)}`;

    const bar = document.getElementById("floating-cart-bar");
    bar.classList.toggle("visible", count > 0);

    const footer = document.getElementById("drawer-footer");
    if (footer) {
      footer.style.display = items.length ? "block" : "none";
      document.getElementById("summary-subtotal").textContent = ui.formatINR(total);
      document.getElementById("summary-total").textContent = ui.formatINR(total);
    }
  }

  // ---------- Render Category Rail ----------
  function renderCategoryRail() {
    const rail = document.getElementById("category-rail");
    const visibleProducts = getFilteredProductsIgnoringCategory();
    const counts = {};
    visibleProducts.forEach((p) => {
      counts[p.category_id] = (counts[p.category_id] || 0) + 1;
    });

    const allActive = state.selectedCategory === "all" ? "active" : "";
    let html = `
      <button type="button" class="cat-pill ${allActive}" data-cat="all">
        ${ui.getCategoryIcon("all")}
        All Menu <span class="cat-count">(${visibleProducts.length})</span>
      </button>
    `;

    state.categories.forEach((cat) => {
      const c = counts[cat.id] || 0;
      const active = state.selectedCategory === cat.id ? "active" : "";
      html += `
        <button type="button" class="cat-pill ${active}" data-cat="${ui.esc(cat.id)}">
          ${ui.getCategoryIcon(cat.name)}
          ${ui.esc(cat.name)} <span class="cat-count">(${c})</span>
        </button>
      `;
    });

    rail.innerHTML = html;
    rail.querySelectorAll(".cat-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.selectedCategory = btn.dataset.cat;
        renderCategoryRail();
        renderMenu();
        const section = document.getElementById("menu-container");
        if (section) {
          const y = section.getBoundingClientRect().top + window.scrollY - 205;
          window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
        }
      });
    });
  }

  function getFilteredProductsIgnoringCategory() {
    const q = state.search.trim().toLowerCase();
    return state.products.filter((p) => {
      if (state.dietFilter === "veg" && !p.is_veg) return false;
      if (state.dietFilter === "nonveg" && p.is_veg) return false;
      if (q) {
        const hay = `${p.name} ${p.description || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  // ---------- Render Menu Sections & Cards ----------
  function renderMenu() {
    const container = document.getElementById("menu-container");
    const filtered = getFilteredProductsIgnoringCategory().filter((p) =>
      state.selectedCategory === "all" ? true : p.category_id === state.selectedCategory
    );

    if (!filtered.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>No dishes match your filter</h3>
          <p>Try switching to All Dishes or clearing your search query.</p>
          <button type="button" class="btn btn-outline btn-sm" id="reset-filters-btn" style="margin-top:10px;">Reset Filters</button>
        </div>
      `;
      document.getElementById("reset-filters-btn")?.addEventListener("click", () => {
        state.search = "";
        state.dietFilter = "all";
        state.selectedCategory = "all";
        document.getElementById("menu-search").value = "";
        document.querySelectorAll(".diet-btn").forEach((b) => b.classList.toggle("active", b.dataset.diet === "all"));
        renderCategoryRail();
        renderMenu();
      });
      return;
    }

    const catsToShow = state.selectedCategory === "all"
      ? state.categories
      : state.categories.filter((c) => c.id === state.selectedCategory);

    let html = "";
    catsToShow.forEach((cat) => {
      const items = filtered.filter((p) => p.category_id === cat.id);
      if (!items.length) return;
      html += `
        <section class="menu-section" id="cat-${ui.esc(cat.id)}">
          <div class="section-head">
            <h2>${ui.esc(cat.name)}</h2>
            <span class="section-count">${items.length} ${items.length === 1 ? "Dish" : "Dishes"}</span>
          </div>
          <div class="products-grid">
            ${items.map((p) => renderProductCard(p, cat.name)).join("")}
          </div>
        </section>
      `;
    });

    // Catch any uncategorized products
    const catIds = new Set(state.categories.map((c) => c.id));
    const uncategorized = filtered.filter((p) => !catIds.has(p.category_id));
    if (uncategorized.length) {
      html += `
        <section class="menu-section">
          <div class="section-head"><h2>Chef's Specials</h2><span class="section-count">${uncategorized.length} Dishes</span></div>
          <div class="products-grid">
            ${uncategorized.map((p) => renderProductCard(p, "Special")).join("")}
          </div>
        </section>
      `;
    }

    container.innerHTML = html;

    // Bind add / stepper handlers
    container.querySelectorAll("[data-add-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.addId;
        const prod = state.products.find((p) => p.id === id);
        setCartQty(id, (state.cart[id] || 0) + 1);
        if (prod) ui.showToast(`Added ${prod.name} to your table order`, "gold");
      });
    });
    container.querySelectorAll("[data-inc-id]").forEach((btn) => {
      btn.addEventListener("click", () => setCartQty(btn.dataset.incId, (state.cart[btn.dataset.incId] || 0) + 1));
    });
    container.querySelectorAll("[data-dec-id]").forEach((btn) => {
      btn.addEventListener("click", () => setCartQty(btn.dataset.decId, (state.cart[btn.dataset.decId] || 0) - 1));
    });
  }

  function renderProductCard(p, catName) {
    const qty = state.cart[p.id] || 0;
    const imgUrl = ui.resolveDishImage(p, ROOT);
    const controlHtml = qty > 0
      ? `
        <div class="qty-stepper" aria-label="Quantity for ${ui.esc(p.name)}">
          <button type="button" data-dec-id="${ui.esc(p.id)}" aria-label="Decrease quantity">−</button>
          <span>${qty}</span>
          <button type="button" data-inc-id="${ui.esc(p.id)}" aria-label="Increase quantity">+</button>
        </div>
      `
      : `
        <button type="button" class="add-btn" data-add-id="${ui.esc(p.id)}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><path d="M12 5v14M5 12h14"/></svg>
          Add
        </button>
      `;

    return `
      <article class="product-card">
        <div class="product-media">
          <img src="${ui.esc(imgUrl)}" alt="${ui.esc(p.name)}" loading="lazy" />
          <div class="product-badge-top">${ui.vegBadgeHtml(p.is_veg, true)}</div>
          <span class="product-cat-tag">${ui.esc(catName)}</span>
        </div>
        <div class="product-info">
          <h3 class="product-name">${ui.esc(p.name)}</h3>
          <p class="product-desc">${ui.esc(p.description || "Prepared fresh with authentic Indian spices.")}</p>
          <div class="product-footer">
            <span class="product-price">${ui.formatINR(p.price)}</span>
            ${controlHtml}
          </div>
        </div>
      </article>
    `;
  }

  // ---------- Cart Drawer ----------
  function openDrawer() {
    renderDrawerBody();
    document.getElementById("drawer-backdrop").classList.add("open");
    document.getElementById("cart-drawer").classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeDrawer() {
    document.getElementById("drawer-backdrop").classList.remove("open");
    document.getElementById("cart-drawer").classList.remove("open");
    document.body.style.overflow = "";
  }

  function renderDrawerBody() {
    const body = document.getElementById("drawer-body");
    const items = getCartItemsDetailed();
    updateTableLabels();

    if (!items.length) {
      body.innerHTML = `
        <div class="empty-state" style="margin-top:40px;">
          <h3>Your order is empty</h3>
          <p>Explore our starters, curries, biryanis, and breads to begin dining.</p>
          <button type="button" class="btn btn-gold btn-sm" id="drawer-browse-btn" style="margin-top:12px;">Browse Menu</button>
        </div>
      `;
      document.getElementById("drawer-browse-btn")?.addEventListener("click", closeDrawer);
      return;
    }

    const itemsHtml = items.map((it) => `
      <div class="cart-item">
        <img class="cart-item-img" src="${ui.esc(ui.resolveDishImage(it, ROOT))}" alt="${ui.esc(it.name)}" />
        <div>
          <div class="cart-item-title">${ui.vegBadgeHtml(it.is_veg, false)} ${ui.esc(it.name)}</div>
          <div class="cart-item-price">${ui.formatINR(it.price)} each</div>
        </div>
        <div class="cart-item-right">
          <span class="cart-line-total">${ui.formatINR(it.lineTotal)}</span>
          <div class="cart-qty-mini">
            <button type="button" data-cart-dec="${ui.esc(it.id)}" aria-label="Remove one">−</button>
            <span>${it.quantity}</span>
            <button type="button" data-cart-inc="${ui.esc(it.id)}" aria-label="Add one">+</button>
          </div>
        </div>
      </div>
    `).join("");

    const tableOptions = state.tables
      .map((t) => `<option value="${ui.esc(t.table_code)}" ${t.table_code === state.tableCode ? "selected" : ""}>Table ${ui.esc(t.table_code)}</option>`)
      .join("");

    body.innerHTML = `
      ${itemsHtml}
      <div style="text-align:right; margin-top:8px;">
        <button type="button" id="clear-cart-btn" style="background:none; border:none; color:var(--cream-subtle); font-size:0.78rem; cursor:pointer; text-decoration:underline;">Clear Cart</button>
      </div>

      <div class="checkout-block">
        <h4>Checkout Details</h4>

        <div class="order-type-toggle">
          <button type="button" class="order-type-btn ${state.orderType === "dine_in" ? "active" : ""}" data-type="dine_in">Dine-In (Table)</button>
          <button type="button" class="order-type-btn ${state.orderType === "takeaway" ? "active" : ""}" data-type="takeaway">Takeaway Pickup</button>
        </div>

        <div class="field">
          <label for="checkout-table">Table Number (QR Auto-Detected)</label>
          <select id="checkout-table" class="select">${tableOptions}</select>
        </div>

        <div class="field">
          <label for="checkout-name">Your Name *</label>
          <input type="text" id="checkout-name" class="input" maxlength="100" placeholder="Enter your full name" value="${ui.esc(state.customerName)}" required />
        </div>

        <div class="field">
          <label for="checkout-phone">Phone Number (Optional)</label>
          <input type="tel" id="checkout-phone" class="input" maxlength="15" placeholder="e.g. 9876543210" value="${ui.esc(state.customerPhone)}" />
        </div>

        <div class="field">
          <label for="checkout-notes">Special Instructions (Optional)</label>
          <textarea id="checkout-notes" class="textarea" maxlength="500" placeholder="Less spicy, extra mint chutney, no onion…">${ui.esc(state.notes)}</textarea>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-cart-inc]").forEach((b) =>
      b.addEventListener("click", () => setCartQty(b.dataset.cartInc, (state.cart[b.dataset.cartInc] || 0) + 1))
    );
    body.querySelectorAll("[data-cart-dec]").forEach((b) =>
      b.addEventListener("click", () => setCartQty(b.dataset.cartDec, (state.cart[b.dataset.cartDec] || 0) - 1))
    );
    document.getElementById("clear-cart-btn")?.addEventListener("click", () => {
      state.cart = {};
      saveCart();
      updateCartSummaryUI();
      renderMenu();
      renderDrawerBody();
    });
    body.querySelectorAll(".order-type-btn").forEach((b) => {
      b.addEventListener("click", () => {
        state.orderType = b.dataset.type;
        body.querySelectorAll(".order-type-btn").forEach((x) => x.classList.toggle("active", x === b));
        updateTableLabels();
      });
    });
    document.getElementById("checkout-table")?.addEventListener("change", (e) => {
      state.tableCode = e.target.value;
      updateTableLabels();
    });
    document.getElementById("checkout-name")?.addEventListener("input", (e) => { state.customerName = e.target.value; });
    document.getElementById("checkout-phone")?.addEventListener("input", (e) => { state.customerPhone = e.target.value; });
    document.getElementById("checkout-notes")?.addEventListener("input", (e) => { state.notes = e.target.value; });
  }

  // ---------- Place Order ----------
  async function handlePlaceOrder() {
    const items = getCartItemsDetailed();
    if (!items.length) {
      ui.showToast("Your cart is empty.", "error");
      return;
    }
    const nameInput = document.getElementById("checkout-name");
    const name = (state.customerName || nameInput?.value || "").trim();
    if (!name) {
      ui.showToast("Please enter your name before placing the order.", "error");
      nameInput?.focus();
      return;
    }

    const btn = document.getElementById("place-order-btn");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Confirming with Kitchen…";

    try {
      const receipt = await db.placeOrder({
        tableCode: state.tableCode,
        customerName: name,
        customerPhone: state.customerPhone,
        orderType: state.orderType,
        notes: state.notes,
        items
      });

      state.cart = {};
      saveCart();
      updateCartSummaryUI();
      window.location.href = `order.html?id=${encodeURIComponent(receipt.id)}`;
    } catch (err) {
      ui.showToast(err.message || "Could not place order. Please try again.", "error");
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  // ---------- Table Selector Modal ----------
  function openTableModal() {
    const grid = document.getElementById("table-modal-grid");
    grid.innerHTML = state.tables.map((t) => {
      const active = t.table_code === state.tableCode;
      return `<button type="button" class="btn ${active ? "btn-gold" : "btn-outline"} btn-sm" data-pick-table="${ui.esc(t.table_code)}">${ui.esc(t.table_code)}</button>`;
    }).join("");
    grid.querySelectorAll("[data-pick-table]").forEach((b) => {
      b.addEventListener("click", () => {
        state.tableCode = b.dataset.pickTable;
        try { sessionStorage.setItem("madhuban_table_code", state.tableCode); } catch (_) {}
        updateTableLabels();
        const url = new URL(window.location.href);
        url.searchParams.set("table", state.tableCode);
        window.history.replaceState({}, "", url.toString());
        document.getElementById("table-modal").classList.remove("open");
        ui.showToast(`Switched to Table ${state.tableCode}`, "gold");
      });
    });
    document.getElementById("table-modal").classList.add("open");
  }

  // ---------- Notice Bar ----------
  function renderModeNotice() {
    const notice = document.getElementById("mode-notice");
    if (state.mode === "demo") {
      notice.style.display = "flex";
      notice.innerHTML = `
        <span class="mode-chip demo"><span class="dot"></span>Demo Mode</span>
        <span>Orders sync live with the <a href="../../owner/dashboard/index.html" target="_blank" rel="noopener">Owner Dashboard</a> in this browser. Add your Supabase keys in <strong>config.js</strong> to go live.</span>
      `;
    } else {
      notice.style.display = "none";
    }
  }

  // ---------- Init ----------
  async function init() {
    document.getElementById("footer-year").textContent = new Date().getFullYear();
    detectTableFromUrl();
    loadCart();

    try {
      const data = await db.loadPublicMenu();
      state.mode = data.mode;
      state.restaurant = data.restaurant;
      state.categories = data.categories;
      state.products = data.products;
      state.tables = data.tables;

      if (data.restaurant?.name) {
        document.getElementById("header-brand-name").textContent = data.restaurant.name;
      }
      if (data.restaurant?.description) {
        document.getElementById("hero-description").textContent = data.restaurant.description;
      }

      validateTableCode();
      renderModeNotice();
      renderCategoryRail();
      renderMenu();
      updateCartSummaryUI();
    } catch (err) {
      document.getElementById("menu-container").innerHTML = `
        <div class="empty-state">
          <h3>Unable to load the menu</h3>
          <p>${ui.esc(err.message || "Please check your Supabase URL and anon key in config.js.")}</p>
          <a href="../../owner/dashboard/index.html" class="btn btn-outline btn-sm" style="margin-top:12px;">Open Settings</a>
        </div>
      `;
    }

    // Bind static events
    document.getElementById("open-cart-btn").addEventListener("click", openDrawer);
    document.getElementById("floating-cart-bar").addEventListener("click", openDrawer);
    document.getElementById("close-cart-btn").addEventListener("click", closeDrawer);
    document.getElementById("drawer-backdrop").addEventListener("click", closeDrawer);
    document.getElementById("place-order-btn").addEventListener("click", handlePlaceOrder);

    document.getElementById("table-selector-btn").addEventListener("click", openTableModal);
    document.getElementById("close-table-modal").addEventListener("click", () => {
      document.getElementById("table-modal").classList.remove("open");
    });
    document.getElementById("table-modal").addEventListener("click", (e) => {
      if (e.target.id === "table-modal") e.target.classList.remove("open");
    });

    document.getElementById("menu-search").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderCategoryRail();
      renderMenu();
    });

    document.querySelectorAll(".diet-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dietFilter = btn.dataset.diet;
        document.querySelectorAll(".diet-btn").forEach((b) => b.classList.toggle("active", b === btn));
        renderCategoryRail();
        renderMenu();
      });
    });

    document.getElementById("hero-explore-btn").addEventListener("click", () => {
      const target = document.querySelector(".menu-controls");
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });
    document.getElementById("hero-veg-btn").addEventListener("click", () => {
      state.dietFilter = "veg";
      document.querySelectorAll(".diet-btn").forEach((b) => b.classList.toggle("active", b.dataset.diet === "veg"));
      renderCategoryRail();
      renderMenu();
      const target = document.querySelector(".menu-controls");
      if (target) target.scrollIntoView({ behavior: "smooth" });
    });

    // Live menu updates in Demo Mode when owner toggles availability or edits price
    if (window.BroadcastChannel && state.mode === "demo") {
      const ch = new BroadcastChannel("madhuban_realtime_bus");
      ch.addEventListener("message", async (ev) => {
        if (ev.data && (ev.data.type === "menu_updated" || ev.data.type === "tables_updated" || ev.data.type === "demo_reset")) {
          const refreshed = await db.loadPublicMenu();
          state.products = refreshed.products;
          state.categories = refreshed.categories;
          state.tables = refreshed.tables;
          renderCategoryRail();
          renderMenu();
          updateCartSummaryUI();
        }
      });
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();

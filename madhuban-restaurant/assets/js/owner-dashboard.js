/**
 * Madhuban Restaurant — Owner Dashboard Controller
 */
(function () {
  const ROOT = "../../";
  const ui = window.MadhubanUI;
  const db = window.MadhubanDB;

  const state = {
    session: null,
    mode: "demo",
    restaurant: null,
    categories: [],
    products: [],
    tables: [],
    orders: [],
    orderStatusFilter: "all",
    productCatFilter: "all",
    soundEnabled: true,
    activeTab: "orders",
    unsubOrders: null
  };

  const TAB_TITLES = {
    orders: "Live Incoming Orders",
    products: "Menu & Product Management",
    tables: "Dining Tables & QR Codes",
    sales: "Sales Summary & Insights",
    settings: "Supabase & Security Settings"
  };

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    document.querySelectorAll(".dash-panel").forEach((p) => p.classList.toggle("active", p.id === `panel-${tab}`));
    document.getElementById("panel-title").textContent = TAB_TITLES[tab] || "Dashboard";
    if (tab === "tables") renderTables();
    if (tab === "sales") renderSales();
  }

  // ---------- KPI Calculations ----------
  function renderKPIs() {
    const validOrders = state.orders.filter((o) => o.status !== "cancelled");
    const revenue = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const pendingCount = state.orders.filter((o) => o.status === "pending").length;
    const activeCount = state.orders.filter((o) => ["pending", "accepted", "preparing", "ready"].includes(o.status)).length;
    const availableCount = state.products.filter((p) => p.is_available).length;
    const activeTables = state.tables.filter((t) => t.is_active).length;

    document.getElementById("kpi-revenue").textContent = ui.formatINR(revenue);
    document.getElementById("kpi-orders").textContent = validOrders.length;
    document.getElementById("kpi-active-sub").textContent = `${activeCount} active in kitchen`;
    document.getElementById("kpi-pending").textContent = pendingCount;
    document.getElementById("kpi-menu").textContent = `${availableCount}/${state.products.length}`;
    document.getElementById("kpi-tables-sub").textContent = `${activeTables} dining tables active`;

    const badge = document.getElementById("pending-badge");
    badge.style.display = pendingCount > 0 ? "inline-flex" : "none";
    badge.textContent = pendingCount;
  }

  // ---------- Live Orders Panel ----------
  function renderOrders() {
    const grid = document.getElementById("orders-grid");
    const filtered = state.orders.filter((o) =>
      state.orderStatusFilter === "all" ? true : o.status === state.orderStatusFilter
    );

    if (!filtered.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <h3>No orders in this view</h3>
          <p>When a guest scans a QR code and places an order, it will appear here in real time.</p>
          <a href="../../r/madhuban-restaurant/index.html?table=T01" target="_blank" rel="noopener" class="btn btn-gold btn-sm" style="margin-top:12px;">Place a Test Order ↗</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map((o) => {
      const items = o.order_items || [];
      const itemsHtml = items.length
        ? items.map((it) => `
            <li>
              <span><span class="oi-qty">${Number(it.quantity)}×</span>${ui.esc(it.product_name)}</span>
              <span style="color:var(--cream-muted);">${ui.formatINR(it.subtotal != null ? it.subtotal : Number(it.unit_price) * Number(it.quantity))}</span>
            </li>
          `).join("")
        : `<li style="color:var(--cream-subtle);">Item details loading…</li>`;

      const actionsHtml = getOrderActionButtons(o);
      return `
        <article class="order-card ${o.status === "pending" ? "is-pending" : ""}">
          <div class="order-card-head">
            <div>
              <div class="order-id-line">
                <span class="order-id">${ui.esc(ui.shortOrderId(o.id))}</span>
                <span class="order-table-tag">Table ${ui.esc(o.table_code || "—")}</span>
              </div>
              <div class="order-meta">
                ${ui.esc(o.customer_name || "Guest")}${o.customer_phone ? " · " + ui.esc(o.customer_phone) : ""} · ${ui.esc(ui.timeAgo(o.created_at))}
              </div>
            </div>
            ${ui.statusBadgeHtml(o.status)}
          </div>

          <ul class="order-items-list">${itemsHtml}</ul>

          ${o.notes ? `<div class="order-note">${ui.esc(o.notes)}</div>` : ""}

          <div class="order-card-foot">
            <span class="order-total">${ui.formatINR(o.total)}</span>
            <div class="order-actions">${actionsHtml}</div>
          </div>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-set-status]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const orderId = btn.dataset.orderId;
        const status = btn.dataset.setStatus;
        btn.disabled = true;
        try {
          const updated = await db.ownerUpdateOrderStatus(orderId, state.session.profile.restaurant_id, status);
          const idx = state.orders.findIndex((x) => x.id === orderId);
          if (idx !== -1) state.orders[idx] = { ...state.orders[idx], ...updated };
          renderKPIs();
          renderOrders();
          renderSales();
          ui.showToast(`Order ${ui.shortOrderId(orderId)} marked as ${status.toUpperCase()}`, "success");
        } catch (err) {
          ui.showToast(err.message || "Could not update order status.", "error");
          btn.disabled = false;
        }
      });
    });
  }

  function getOrderActionButtons(o) {
    const id = ui.esc(o.id);
    if (o.status === "pending") {
      return `
        <button type="button" class="btn btn-gold btn-sm" data-order-id="${id}" data-set-status="accepted">Accept</button>
        <button type="button" class="btn btn-danger btn-sm" data-order-id="${id}" data-set-status="cancelled">Reject</button>
      `;
    }
    if (o.status === "accepted") {
      return `
        <button type="button" class="btn btn-gold btn-sm" data-order-id="${id}" data-set-status="preparing">Start Preparing</button>
        <button type="button" class="btn btn-danger btn-sm" data-order-id="${id}" data-set-status="cancelled">Cancel</button>
      `;
    }
    if (o.status === "preparing") {
      return `
        <button type="button" class="btn btn-gold btn-sm" data-order-id="${id}" data-set-status="ready">Mark Ready</button>
      `;
    }
    if (o.status === "ready") {
      return `
        <button type="button" class="btn btn-outline btn-sm" data-order-id="${id}" data-set-status="completed">Mark Served / Done</button>
      `;
    }
    return `<span style="font-size:0.78rem; color:var(--cream-subtle);">${ui.esc(ui.formatDateTime(o.created_at))}</span>`;
  }

  // ---------- Products Management Panel ----------
  function renderProducts() {
    const filterBar = document.getElementById("product-cat-filters");
    filterBar.innerHTML = [
      `<button type="button" class="filter-pill ${state.productCatFilter === "all" ? "active" : ""}" data-pcat="all">All (${state.products.length})</button>`,
      ...state.categories.map((c) => {
        const cnt = state.products.filter((p) => p.category_id === c.id).length;
        return `<button type="button" class="filter-pill ${state.productCatFilter === c.id ? "active" : ""}" data-pcat="${ui.esc(c.id)}">${ui.esc(c.name)} (${cnt})</button>`;
      })
    ].join("");
    filterBar.querySelectorAll("[data-pcat]").forEach((b) => {
      b.addEventListener("click", () => {
        state.productCatFilter = b.dataset.pcat;
        renderProducts();
      });
    });

    const catMap = Object.fromEntries(state.categories.map((c) => [c.id, c.name]));
    const filtered = state.products.filter((p) =>
      state.productCatFilter === "all" ? true : p.category_id === state.productCatFilter
    );

    const tbody = document.getElementById("products-tbody");
    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:32px; color:var(--cream-muted);">No dishes in this category yet.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered.map((p) => `
      <tr>
        <td>
          <div class="prod-cell">
            <img class="prod-thumb" src="${ui.esc(ui.resolveDishImage(p, ROOT))}" alt="${ui.esc(p.name)}" />
            <div>
              <strong>${ui.esc(p.name)}</strong>
              <small>${ui.esc(p.description || "")}</small>
            </div>
          </div>
        </td>
        <td>${ui.esc(catMap[p.category_id] || "—")}</td>
        <td><div style="display:flex; align-items:center; gap:6px;">${ui.vegBadgeHtml(p.is_veg, true)}</div></td>
        <td>
          <input type="number" class="price-inline" value="${Number(p.price)}" min="0" step="1" data-price-id="${ui.esc(p.id)}" aria-label="Price for ${ui.esc(p.name)}" />
        </td>
        <td>
          <label class="switch" title="Toggle availability">
            <input type="checkbox" ${p.is_available ? "checked" : ""} data-avail-id="${ui.esc(p.id)}" />
            <span class="switch-slider"></span>
          </label>
        </td>
        <td style="text-align:right; white-space:nowrap;">
          <button type="button" class="btn btn-outline btn-sm" data-edit-prod="${ui.esc(p.id)}">Edit</button>
          <button type="button" class="btn btn-danger btn-sm" data-del-prod="${ui.esc(p.id)}" style="margin-left:6px;">Delete</button>
        </td>
      </tr>
    `).join("");

    // Inline price edit save on blur/change
    tbody.querySelectorAll("[data-price-id]").forEach((inp) => {
      inp.addEventListener("change", async () => {
        const id = inp.dataset.priceId;
        const prod = state.products.find((x) => x.id === id);
        if (!prod) return;
        const nextPrice = Number(inp.value);
        if (!Number.isFinite(nextPrice) || nextPrice < 0) {
          inp.value = prod.price;
          return ui.showToast("Enter a valid price.", "error");
        }
        try {
          const updated = await db.ownerSaveProduct(state.session.profile.restaurant_id, { ...prod, price: nextPrice });
          Object.assign(prod, updated);
          ui.showToast(`Updated ${prod.name} price to ${ui.formatINR(nextPrice)}`, "success");
        } catch (err) {
          inp.value = prod.price;
          ui.showToast(err.message || "Could not update price.", "error");
        }
      });
    });

    // Availability toggle
    tbody.querySelectorAll("[data-avail-id]").forEach((chk) => {
      chk.addEventListener("change", async () => {
        const id = chk.dataset.availId;
        const prod = state.products.find((x) => x.id === id);
        if (!prod) return;
        try {
          const updated = await db.ownerToggleProductAvailability(state.session.profile.restaurant_id, id, chk.checked);
          Object.assign(prod, updated);
          renderKPIs();
          ui.showToast(`${prod.name} is now ${chk.checked ? "Available" : "Sold Out"}`, "gold");
        } catch (err) {
          chk.checked = !chk.checked;
          ui.showToast(err.message || "Failed to update availability.", "error");
        }
      });
    });

    tbody.querySelectorAll("[data-edit-prod]").forEach((b) => {
      b.addEventListener("click", () => {
        const prod = state.products.find((x) => x.id === b.dataset.editProd);
        if (prod) openProductModal(prod);
      });
    });

    tbody.querySelectorAll("[data-del-prod]").forEach((b) => {
      b.addEventListener("click", async () => {
        const prod = state.products.find((x) => x.id === b.dataset.delProd);
        if (!prod || !confirm(`Remove "${prod.name}" from the menu?`)) return;
        try {
          await db.ownerDeleteProduct(state.session.profile.restaurant_id, prod.id);
          state.products = state.products.filter((x) => x.id !== prod.id);
          renderKPIs();
          renderProducts();
          ui.showToast(`Deleted ${prod.name}`, "success");
        } catch (err) {
          ui.showToast(err.message || "Could not delete dish.", "error");
        }
      });
    });
  }

  // ---------- Product Modal ----------
  function openProductModal(prod) {
    const catSelect = document.getElementById("prod-category");
    catSelect.innerHTML = state.categories
      .map((c) => `<option value="${ui.esc(c.id)}">${ui.esc(c.name)}</option>`)
      .join("");

    document.getElementById("product-modal-title").textContent = prod ? "Edit Dish" : "Add New Dish";
    document.getElementById("prod-id").value = prod ? prod.id : "";
    document.getElementById("prod-name").value = prod ? prod.name : "";
    document.getElementById("prod-price").value = prod ? Number(prod.price) : "";
    document.getElementById("prod-category").value = prod ? prod.category_id : (state.categories[0]?.id || "");
    document.getElementById("prod-diet").value = prod ? String(Boolean(prod.is_veg)) : "true";
    document.getElementById("prod-desc").value = prod ? (prod.description || "") : "";
    document.getElementById("prod-img-url").value = prod ? (prod.image_url || "") : "";
    document.getElementById("prod-available").checked = prod ? Boolean(prod.is_available) : true;
    document.getElementById("prod-img-file").value = "";

    updateImagePreview(prod ? ui.resolveDishImage(prod, ROOT) : "");
    document.getElementById("product-modal").classList.add("open");
  }

  function closeProductModal() {
    document.getElementById("product-modal").classList.remove("open");
  }

  function updateImagePreview(src) {
    const box = document.getElementById("prod-img-preview");
    if (src) {
      box.innerHTML = `<img src="${ui.esc(src)}" alt="Preview" />`;
    } else {
      box.textContent = "No image selected";
    }
  }

  // ---------- Tables & QR Codes Panel ----------
  function getTableOrderUrl(tableCode) {
    const loc = new URL("../../r/madhuban-restaurant/index.html", window.location.href);
    loc.searchParams.set("table", tableCode);
    return loc.toString();
  }

  function renderTables() {
    const grid = document.getElementById("tables-grid");
    grid.innerHTML = state.tables.map((t) => {
      const url = getTableOrderUrl(t.table_code);
      return `
        <article class="table-qr-card" style="${t.is_active ? "" : "opacity:0.55;"}">
          <div style="display:flex; width:100%; justify-content:space-between; align-items:center;">
            <h3>${ui.esc(t.table_code)}</h3>
            <label class="switch" title="Active table">
              <input type="checkbox" ${t.is_active ? "checked" : ""} data-tbl-toggle="${ui.esc(t.id)}" />
              <span class="switch-slider"></span>
            </label>
          </div>
          <div class="qr-frame" id="qr-${ui.esc(t.id)}"></div>
          <div style="font-size:0.74rem; color:var(--cream-subtle);">Scan to order · Madhuban</div>
          <div class="qr-actions">
            <a href="${ui.esc(url)}" target="_blank" rel="noopener" class="btn btn-gold btn-sm">Open</a>
            <button type="button" class="btn btn-outline btn-sm" data-copy-url="${ui.esc(url)}">Copy Link</button>
            <button type="button" class="btn btn-danger btn-sm" data-del-tbl="${ui.esc(t.id)}">×</button>
          </div>
        </article>
      `;
    }).join("");

    // Generate genuine QR codes using qrcodejs if available
    if (typeof window.QRCode !== "undefined") {
      state.tables.forEach((t) => {
        const el = document.getElementById(`qr-${t.id}`);
        if (el) {
          el.innerHTML = "";
          new window.QRCode(el, {
            text: getTableOrderUrl(t.table_code),
            width: 128,
            height: 128,
            colorDark: "#17120F",
            colorLight: "#FFFFFF",
            correctLevel: window.QRCode.CorrectLevel.M
          });
        }
      });
    } else {
      state.tables.forEach((t) => {
        const el = document.getElementById(`qr-${t.id}`);
        if (el) {
          el.innerHTML = `<div style="color:#17120F; font-size:0.72rem; font-weight:700; padding:8px;">QR library offline<br/>Use Open / Copy Link</div>`;
        }
      });
    }

    grid.querySelectorAll("[data-copy-url]").forEach((b) => {
      b.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(b.dataset.copyUrl);
          ui.showToast("Table QR link copied!", "success");
        } catch (_) {
          ui.showToast(b.dataset.copyUrl, "gold");
        }
      });
    });

    grid.querySelectorAll("[data-tbl-toggle]").forEach((chk) => {
      chk.addEventListener("change", async () => {
        const id = chk.dataset.tblToggle;
        try {
          const updated = await db.ownerToggleTable(state.session.profile.restaurant_id, id, chk.checked);
          const tbl = state.tables.find((x) => x.id === id);
          if (tbl) tbl.is_active = updated.is_active;
          renderKPIs();
          renderTables();
          ui.showToast(`Table ${updated.table_code} ${chk.checked ? "enabled" : "disabled"}`, "gold");
        } catch (err) {
          chk.checked = !chk.checked;
          ui.showToast(err.message || "Could not update table.", "error");
        }
      });
    });

    grid.querySelectorAll("[data-del-tbl]").forEach((b) => {
      b.addEventListener("click", async () => {
        const id = b.dataset.delTbl;
        const tbl = state.tables.find((x) => x.id === id);
        if (!tbl || !confirm(`Delete table ${tbl.table_code}?`)) return;
        try {
          await db.ownerDeleteTable(state.session.profile.restaurant_id, id);
          state.tables = state.tables.filter((x) => x.id !== id);
          renderKPIs();
          renderTables();
          ui.showToast(`Deleted table ${tbl.table_code}`, "success");
        } catch (err) {
          ui.showToast(err.message || "Could not delete table (it may have existing orders).", "error");
        }
      });
    });
  }

  // ---------- Sales Summary Panel ----------
  function renderSales() {
    const valid = state.orders.filter((o) => o.status !== "cancelled");

    // Top selling dishes
    const dishStats = {};
    valid.forEach((o) => {
      (o.order_items || []).forEach((it) => {
        const key = it.product_name || "Dish";
        if (!dishStats[key]) dishStats[key] = { qty: 0, rev: 0 };
        dishStats[key].qty += Number(it.quantity || 0);
        dishStats[key].rev += Number(it.subtotal != null ? it.subtotal : Number(it.unit_price) * Number(it.quantity));
      });
    });
    const topDishes = Object.entries(dishStats).sort((a, b) => b[1].rev - a[1].rev).slice(0, 7);
    const maxRev = Math.max(1, ...topDishes.map(([, v]) => v.rev));

    document.getElementById("top-dishes-chart").innerHTML = topDishes.length
      ? topDishes.map(([name, val]) => `
          <div class="bar-row">
            <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ui.esc(name)}</span>
            <div class="bar-track"><div class="bar-fill" style="width:${Math.round((val.rev / maxRev) * 100)}%;"></div></div>
            <strong style="color:var(--gold-bright);">${ui.formatINR(val.rev)} (${val.qty})</strong>
          </div>
        `).join("")
      : `<p style="color:var(--cream-muted);">No sales data yet.</p>`;

    // Status breakdown
    const statuses = ["pending", "accepted", "preparing", "ready", "completed", "cancelled"];
    const maxOrd = Math.max(1, state.orders.length);
    document.getElementById("status-breakdown-chart").innerHTML = statuses.map((st) => {
      const list = state.orders.filter((o) => o.status === st);
      const rev = list.reduce((s, o) => s + Number(o.total || 0), 0);
      return `
        <div class="bar-row">
          <span>${ui.statusBadgeHtml(st)}</span>
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((list.length / maxOrd) * 100)}%;"></div></div>
          <span>${list.length} · ${ui.formatINR(rev)}</span>
        </div>
      `;
    }).join("");
  }

  // ---------- Load All Data ----------
  async function loadDashboardData() {
    try {
      const data = await db.ownerLoadAll(state.session.profile.restaurant_id);
      state.mode = data.mode;
      state.restaurant = data.restaurant;
      state.categories = data.categories;
      state.products = data.products;
      state.tables = data.tables;
      state.orders = data.orders;

      document.getElementById("side-rest-name").textContent = (data.restaurant?.name || "Madhuban").replace(/ Restaurant$/i, "");
      const chip = document.getElementById("dash-mode-chip");
      if (state.mode === "supabase") {
        chip.className = "mode-chip live";
        chip.innerHTML = `<span class="dot"></span>Supabase Live`;
      } else {
        chip.className = "mode-chip demo";
        chip.innerHTML = `<span class="dot"></span>Demo Mode`;
      }

      renderKPIs();
      renderOrders();
      renderProducts();
      if (state.activeTab === "tables") renderTables();
      if (state.activeTab === "sales") renderSales();
    } catch (err) {
      ui.showToast(err.message || "Error loading dashboard data.", "error");
    }
  }

  function startRealtime() {
    if (state.unsubOrders) state.unsubOrders();
    state.unsubOrders = db.ownerSubscribeOrders(state.session.profile.restaurant_id, {
      onInsert: (newOrder) => {
        if (state.orders.some((o) => o.id === newOrder.id)) return;
        state.orders.unshift(newOrder);
        renderKPIs();
        renderOrders();
        renderSales();
        if (state.soundEnabled) ui.playOrderChime();
        ui.showToast(`New order ${ui.shortOrderId(newOrder.id)} from Table ${newOrder.table_code || ""}!`, "gold");
      },
      onUpdate: (updated) => {
        const idx = state.orders.findIndex((o) => o.id === updated.id);
        if (idx !== -1) state.orders[idx] = { ...state.orders[idx], ...updated };
        renderKPIs();
        renderOrders();
        renderSales();
      }
    });
  }

  // ---------- Init ----------
  async function init() {
    state.session = await db.ownerGetSession();
    if (!state.session) {
      window.location.href = "../login/index.html";
      return;
    }

    // Populate Supabase config inputs
    const cfg = db.getRuntimeConfig();
    document.getElementById("cfg-sb-url").value = cfg.SUPABASE_URL || "";
    document.getElementById("cfg-sb-key").value = cfg.SUPABASE_ANON_KEY || "";

    await loadDashboardData();
    startRealtime();

    // Navigation
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Order status filters
    document.querySelectorAll("#order-status-filters .filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.orderStatusFilter = btn.dataset.status;
        document.querySelectorAll("#order-status-filters .filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
        renderOrders();
      });
    });

    // Topbar actions
    document.getElementById("sound-toggle-btn").addEventListener("click", (e) => {
      state.soundEnabled = !state.soundEnabled;
      e.target.textContent = state.soundEnabled ? "🔔 Sound: ON" : "🔕 Sound: OFF";
      if (state.soundEnabled) ui.playOrderChime();
    });
    document.getElementById("refresh-btn").addEventListener("click", loadDashboardData);
    document.getElementById("quick-add-product-btn").addEventListener("click", () => openProductModal(null));
    document.getElementById("add-product-btn").addEventListener("click", () => openProductModal(null));

    document.getElementById("signout-btn").addEventListener("click", async () => {
      await db.ownerSignOut();
      window.location.href = "../login/index.html";
    });

    // Product modal bindings
    document.getElementById("close-product-modal").addEventListener("click", closeProductModal);
    document.getElementById("cancel-product-btn").addEventListener("click", closeProductModal);
    document.getElementById("product-modal").addEventListener("click", (e) => {
      if (e.target.id === "product-modal") closeProductModal();
    });
    document.getElementById("prod-img-url").addEventListener("input", (e) => {
      updateImagePreview(ui.resolveAssetPath(e.target.value.trim(), ROOT));
    });
    document.getElementById("prod-img-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        ui.showToast("Uploading image…", "gold");
        const uploadedUrl = await db.ownerUploadImage(file, state.session.profile.restaurant_id);
        document.getElementById("prod-img-url").value = uploadedUrl;
        updateImagePreview(ui.resolveAssetPath(uploadedUrl, ROOT));
        ui.showToast("Image ready!", "success");
      } catch (err) {
        ui.showToast(err.message || "Image upload failed.", "error");
      }
    });

    document.getElementById("product-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("save-product-btn");
      btn.disabled = true;
      try {
        const id = document.getElementById("prod-id").value || undefined;
        const saved = await db.ownerSaveProduct(state.session.profile.restaurant_id, {
          id,
          name: document.getElementById("prod-name").value,
          price: document.getElementById("prod-price").value,
          category_id: document.getElementById("prod-category").value,
          is_veg: document.getElementById("prod-diet").value === "true",
          description: document.getElementById("prod-desc").value,
          image_url: document.getElementById("prod-img-url").value,
          is_available: document.getElementById("prod-available").checked
        });
        if (id) {
          const idx = state.products.findIndex((x) => x.id === id);
          if (idx !== -1) state.products[idx] = saved;
        } else {
          state.products.unshift(saved);
        }
        closeProductModal();
        renderKPIs();
        renderProducts();
        ui.showToast(`Saved ${saved.name}`, "success");
      } catch (err) {
        ui.showToast(err.message || "Could not save dish.", "error");
      } finally {
        btn.disabled = false;
      }
    });

    // Add table form
    document.getElementById("add-table-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("new-table-code");
      try {
        const created = await db.ownerAddTable(state.session.profile.restaurant_id, input.value);
        state.tables.push(created);
        state.tables.sort((a, b) => a.table_code.localeCompare(b.table_code));
        input.value = "";
        renderKPIs();
        renderTables();
        ui.showToast(`Added Table ${created.table_code}`, "success");
      } catch (err) {
        ui.showToast(err.message || "Could not add table.", "error");
      }
    });

    // Supabase settings form
    document.getElementById("sb-config-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = document.getElementById("cfg-sb-url").value.trim();
      const key = document.getElementById("cfg-sb-key").value.trim();
      if (key && key.toLowerCase().includes("service_role")) {
        return ui.showToast("Security block: NEVER paste a service_role key into frontend code.", "error");
      }
      db.saveRuntimeSupabaseOverride(url, key);
      await db.ownerSignOut();
      ui.showToast("Configuration updated. Please sign in with your Supabase owner account.", "gold");
      setTimeout(() => { window.location.href = "../login/index.html"; }, 900);
    });

    document.getElementById("cfg-clear-btn").addEventListener("click", async () => {
      db.saveRuntimeSupabaseOverride("", "");
      await db.ownerSignOut();
      ui.showToast("Switched back to Demo Mode.", "gold");
      setTimeout(() => { window.location.href = "../login/index.html"; }, 700);
    });

    document.getElementById("reset-demo-btn").addEventListener("click", async () => {
      if (!confirm("Reset local demo menu, tables, and orders back to defaults?")) return;
      db.resetDemoData();
      await loadDashboardData();
      ui.showToast("Demo data restored.", "success");
    });

    window.addEventListener("beforeunload", () => {
      if (state.unsubOrders) state.unsubOrders();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();

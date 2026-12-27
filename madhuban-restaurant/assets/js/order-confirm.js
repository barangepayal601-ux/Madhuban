/**
 * Madhuban Restaurant — Order Confirmation & Live Status Controller
 */
(function () {
  const ui = window.MadhubanUI;
  const db = window.MadhubanDB;
  let unsubscribe = null;

  const STEPS = [
    { key: "pending", label: "Received" },
    { key: "accepted", label: "Accepted" },
    { key: "preparing", label: "Preparing" },
    { key: "ready", label: "Ready" },
    { key: "completed", label: "Served" }
  ];

  function renderOrder(order) {
    const container = document.getElementById("confirm-container");
    const status = order.status || "pending";
    const meta = ui.STATUS_META[status] || ui.STATUS_META.pending;
    const isCancelled = status === "cancelled";

    const trackerHtml = isCancelled
      ? `<div class="order-note" style="border-left-color:var(--nonveg); background:rgba(217,83,79,0.12); color:#FFC6C4; margin:20px 0;">
           This order was cancelled by the restaurant. Please speak with our staff if you have any questions.
         </div>`
      : `<div class="status-tracker" aria-label="Order Progress">
           ${STEPS.map((s, idx) => {
             const stepNum = idx + 1;
             const cls = stepNum < meta.step ? "done" : stepNum === meta.step ? "current" : "";
             return `
               <div class="tracker-step ${cls}">
                 <div class="tracker-dot">${stepNum < meta.step ? "✓" : stepNum}</div>
                 <span>${s.label}</span>
               </div>
             `;
           }).join("")}
         </div>`;

    const items = order.items || order.order_items || [];
    const rowsHtml = items.length
      ? items.map((it) => `
          <tr>
            <td>${ui.esc(it.product_name || it.name)}</td>
            <td style="text-align:center;">× ${Number(it.quantity)}</td>
            <td>${ui.formatINR(it.subtotal != null ? it.subtotal : Number(it.unit_price) * Number(it.quantity))}</td>
          </tr>
        `).join("")
      : `<tr><td colspan="3" style="color:var(--cream-muted);">Order items securely stored in restaurant system.</td></tr>`;

    const total = order.total != null
      ? order.total
      : items.reduce((s, it) => s + (it.subtotal != null ? Number(it.subtotal) : Number(it.unit_price) * Number(it.quantity)), 0);

    container.innerHTML = `
      <article class="confirm-card">
        <div class="confirm-head">
          <div class="confirm-check" style="${isCancelled ? "border-color:var(--nonveg); color:#F49D9A; background:rgba(217,83,79,0.14);" : ""}">
            ${isCancelled
              ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M18 6 6 18M6 6l12 12"/></svg>`
              : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`}
          </div>
          <h1>${isCancelled ? "Order Cancelled" : "Thank You! Order Confirmed"}</h1>
          <p>${isCancelled ? "We're sorry, this order could not be fulfilled." : "Our kitchen has received your order. Relax — delicious food is on the way."}</p>
          <div style="margin-top:14px;">${ui.statusBadgeHtml(status)}</div>
        </div>

        <div class="confirm-meta-grid">
          <div class="confirm-meta-box">
            <small>Order Number</small>
            <strong>${ui.esc(ui.shortOrderId(order.id))}</strong>
          </div>
          <div class="confirm-meta-box">
            <small>Table</small>
            <strong>${ui.esc(order.table_code || "Dine-In")}</strong>
          </div>
          <div class="confirm-meta-box">
            <small>Guest</small>
            <strong>${ui.esc(order.customer_name || "Guest")}</strong>
          </div>
          <div class="confirm-meta-box">
            <small>Placed At</small>
            <strong>${ui.esc(ui.formatDateTime(order.created_at))}</strong>
          </div>
        </div>

        ${trackerHtml}

        <h3 style="font-size:1.25rem; margin-bottom:6px;">Order Summary</h3>
        <table class="receipt-table">
          <thead>
            <tr>
              <th>Dish</th>
              <th style="text-align:center;">Qty</th>
              <th>Amount</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
            <tr class="receipt-total-row">
              <td colspan="2">Total</td>
              <td>${ui.formatINR(total)}</td>
            </tr>
          </tbody>
        </table>

        ${order.notes ? `<div class="order-note" style="margin-top:18px;"><strong>Instructions:</strong> ${ui.esc(order.notes)}</div>` : ""}

        <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap; margin-top:28px;">
          <a href="index.html?table=${encodeURIComponent(order.table_code || "T01")}" class="btn btn-gold">Order More Dishes</a>
          <button type="button" class="btn btn-outline" onclick="window.print()">Print Receipt</button>
        </div>

        <p style="text-align:center; font-size:0.75rem; color:var(--cream-subtle); margin-top:18px;">
          ${order.mode === "demo"
            ? "Live Demo Sync: update this order's status in the Owner Dashboard and watch this tracker update automatically."
            : "This page refreshes status securely when the optional get_order_status RPC is enabled."}
        </p>
      </article>
    `;
  }

  async function init() {
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("id");
    const container = document.getElementById("confirm-container");

    if (!orderId) {
      container.innerHTML = `
        <div class="confirm-card" style="text-align:center;">
          <h1>No Order Found</h1>
          <p style="color:var(--cream-muted);">Return to the Madhuban menu to place an order.</p>
          <a href="index.html" class="btn btn-gold" style="margin-top:16px;">Open Menu</a>
        </div>
      `;
      return;
    }

    const order = await db.getOrderForConfirmation(orderId);
    if (!order) {
      container.innerHTML = `
        <div class="confirm-card" style="text-align:center;">
          <h1>Order Received</h1>
          <p style="color:var(--cream-muted);">Order Reference: <strong style="color:var(--gold-bright);">${ui.esc(ui.shortOrderId(orderId))}</strong></p>
          <p style="font-size:0.86rem; color:var(--cream-subtle);">For customer privacy, past orders are protected by Row Level Security.</p>
          <a href="index.html" class="btn btn-gold" style="margin-top:16px;">Back to Menu</a>
        </div>
      `;
      return;
    }

    renderOrder(order);
    unsubscribe = db.subscribeOrderStatus(orderId, (updated) => {
      renderOrder({ ...order, ...updated, items: updated.order_items || updated.items || order.items });
    });

    window.addEventListener("beforeunload", () => {
      if (unsubscribe) unsubscribe();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();

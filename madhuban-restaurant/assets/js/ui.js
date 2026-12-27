/**
 * Madhuban Restaurant — Shared UI Utilities
 */
(function () {
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(value) {
    const num = Number(value) || 0;
    const sym = (window.MADHUBAN_CONFIG && window.MADHUBAN_CONFIG.CURRENCY_SYMBOL) || "₹";
    return sym + num.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function resolveAssetPath(path, rootPrefix) {
    if (!path) return "";
    if (/^(https?:|data:|blob:|\/)/i.test(path)) return path;
    return (rootPrefix || "") + path;
  }

  function resolveDishImage(product, rootPrefix) {
    const seed = window.MADHUBAN_SEED;
    const raw = (product?.image_url || "").trim();
    const key = (product?.name || "").trim().toLowerCase();
    const localMatch = seed && seed.LOCAL_DISH_IMAGES && seed.LOCAL_DISH_IMAGES[key];

    if (!raw) {
      return resolveAssetPath(localMatch || "assets/images/paneer-butter-masala.jpg", rootPrefix);
    }

    // If Supabase still holds the initial SQL seed URLs (which had duplicates), prefer our unique local photos
    const baseUrl = raw.split("?")[0];
    if (localMatch && seed && seed.DUPLICATED_SEED_URLS && seed.DUPLICATED_SEED_URLS.has(baseUrl)) {
      return resolveAssetPath(localMatch, rootPrefix);
    }

    return resolveAssetPath(raw, rootPrefix);
  }

  function vegBadgeHtml(isVeg, withLabel) {
    const cls = isVeg ? "diet-badge veg" : "diet-badge nonveg";
    const title = isVeg ? "Vegetarian" : "Non-Vegetarian";
    const label = withLabel ? `<span class="diet-label">${isVeg ? "Veg" : "Non-Veg"}</span>` : "";
    return `<span class="${cls}" title="${title}" aria-label="${title}"><span class="diet-dot"></span></span>${label}`;
  }

  const STATUS_META = {
    pending: { label: "Pending", step: 1, cls: "status-pending" },
    accepted: { label: "Accepted", step: 2, cls: "status-accepted" },
    preparing: { label: "Preparing", step: 3, cls: "status-preparing" },
    ready: { label: "Ready", step: 4, cls: "status-ready" },
    completed: { label: "Completed", step: 5, cls: "status-completed" },
    cancelled: { label: "Cancelled", step: 0, cls: "status-cancelled" }
  };

  function statusBadgeHtml(status) {
    const meta = STATUS_META[status] || STATUS_META.pending;
    return `<span class="status-pill ${meta.cls}">${esc(meta.label)}</span>`;
  }

  function timeAgo(iso) {
    const ts = new Date(iso).getTime();
    if (!Number.isFinite(ts)) return "";
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    return `${diffDay}d ago`;
  }

  function formatDateTime(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function shortOrderId(id) {
    const clean = String(id || "").replace(/-/g, "").toUpperCase();
    return "#" + clean.slice(-6);
  }

  let toastTimer = null;
  function showToast(message, type) {
    let wrap = document.getElementById("madhuban-toast-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.id = "madhuban-toast-wrap";
      wrap.className = "toast-wrap";
      document.body.appendChild(wrap);
    }
    const el = document.createElement("div");
    el.className = `toast ${type ? "toast-" + type : ""}`;
    el.textContent = message;
    wrap.appendChild(el);
    requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.remove(), 260);
    }, 3000);
    return toastTimer;
  }

  function playOrderChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const notes = [587.33, 880, 1174.66];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.value = freq;
        const start = ctx.currentTime + i * 0.14;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.38);
      });
    } catch (_) {
      // Ignore autoplay restriction errors gracefully
    }
  }

  function uuid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function getCategoryIcon(name) {
    const n = String(name || "").toLowerCase();
    if (n.includes("starter")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c2 2.5 3 4.5 3 6.5a3 3 0 1 1-6 0C9 7.5 10 5.5 12 3Z"/><path d="M5 17h14l-1.2 4H6.2L5 17Z"/><path d="M4 14h16"/></svg>`;
    if (n.includes("non veg") || n.includes("non-veg")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14a8 8 0 0 0 16 0H4Z"/><path d="M12 4v3"/><path d="M8 6v2"/><path d="M16 6v2"/><path d="M7 20h10"/></svg>`;
    if (n.includes("veg")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`;
    if (n.includes("rice") || n.includes("biryani")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16a8 8 0 0 1-16 0Z"/><path d="M7 12c0-2.5 2.2-4 5-4s5 1.5 5 4"/><path d="M9 5c.5-1 .5-1.5 0-2"/><path d="M15 5c.5-1 .5-1.5 0-2"/></svg>`;
    if (n.includes("bread") || n.includes("naan") || n.includes("roti")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="13" rx="9" ry="5.5"/><path d="M8 11.5h.01"/><path d="M12.5 13h.01"/><path d="M15.5 11.2h.01"/><path d="M10 15h.01"/></svg>`;
    if (n.includes("dessert") || n.includes("sweet")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><circle cx="7" cy="16" r="2.5"/><circle cx="17" cy="16" r="2.5"/><path d="M12 4v2"/></svg>`;
    if (n.includes("beverage") || n.includes("drink") || n.includes("lassi")) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5h10l-1.5 15h-7L7 5Z"/><path d="M7.6 10h8.8"/><path d="M14 5l2-3"/></svg>`;
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/></svg>`;
  }

  window.MadhubanUI = {
    esc,
    formatINR,
    resolveAssetPath,
    resolveDishImage,
    vegBadgeHtml,
    statusBadgeHtml,
    STATUS_META,
    timeAgo,
    formatDateTime,
    shortOrderId,
    showToast,
    playOrderChime,
    uuid,
    getCategoryIcon
  };
})();

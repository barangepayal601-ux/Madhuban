/**
 * Madhuban Restaurant — Owner Login Controller
 */
(function () {
  const db = window.MadhubanDB;

  async function init() {
    const mode = db.getMode();
    const banner = document.getElementById("login-mode-banner");
    const demoBtn = document.getElementById("demo-enter-btn");
    const emailEl = document.getElementById("login-email");
    const passEl = document.getElementById("login-password");
    const errEl = document.getElementById("login-error");
    const submitBtn = document.getElementById("login-submit-btn");

    // If already signed in, jump directly to dashboard
    const existing = await db.ownerGetSession();
    if (existing) {
      window.location.href = "../dashboard/index.html";
      return;
    }

    if (mode === "supabase") {
      banner.innerHTML = `
        <span class="mode-chip live" style="margin-bottom:6px;"><span class="dot"></span>Supabase Connected</span><br/>
        Sign in with your Supabase Auth owner account linked in <code>public.profiles</code>. Row Level Security ensures you only access your own restaurant data.
      `;
    } else {
      banner.innerHTML = `
        <span class="mode-chip demo" style="margin-bottom:6px;"><span class="dot"></span>Local Demo Mode</span><br/>
        Supabase keys are not configured in <code>config.js</code> yet. You can explore the full live dashboard right now in Demo Mode, or connect Supabase inside Settings.
      `;
      demoBtn.style.display = "inline-flex";
      emailEl.value = "owner@madhuban.demo";
      passEl.value = "demo1234";
    }

    function showError(msg) {
      errEl.textContent = msg;
      errEl.classList.add("show");
    }

    demoBtn.addEventListener("click", async () => {
      await db.ownerSignIn("owner@madhuban.demo", "demo");
      window.location.href = "../dashboard/index.html";
    });

    document.getElementById("owner-login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      errEl.classList.remove("show");
      const orig = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = "Signing in…";
      try {
        await db.ownerSignIn(emailEl.value.trim(), passEl.value);
        window.location.href = "../dashboard/index.html";
      } catch (err) {
        showError(err.message || "Invalid email or password.");
        submitBtn.disabled = false;
        submitBtn.textContent = orig;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();

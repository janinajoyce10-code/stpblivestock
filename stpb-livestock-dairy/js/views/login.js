/**
 * Split-Screen Enterprise Login & Customer Registration View — S.T.P.B Livestock & Dairy Farm
 * No auto-fillers: requires real email + password sign-in, plus Customer Sign Up.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { Icons, escapeHtml, toast } = STPB.UI;

  let authTab = "signin"; // 'signin' | 'signup'

  function renderLogin(container, onSuccess) {
    const admin = STPB.Config.ADMIN_PROFILE;

    container.innerHTML = `
      <div class="login-layout">
        <aside class="login-hero">
          <div class="brand-lockup">
            <span class="brand-mark">${Icons.logo}</span>
            <span class="brand-title">S.T.P.B Livestock &amp; Dairy Farm</span>
          </div>

          <div class="login-hero-body">
            <div class="hero-pill">
              <span class="hero-pill-dot"></span> ONE WORKSPACE. EVERY OPERATION.
            </div>
            <h1>Run every farm, POS &amp; cold-chain operation with clarity.</h1>
            <p>
              Breeding, slaughter, milking, cheese production, supplier restock, over-the-counter POS, and online customer orders—unified for S.T.P.B.
            </p>
            <ul class="hero-checks">
              <li>
                <span class="hero-check-icon">${Icons.check}</span>
                <span>FEFO batch &amp; expiration intelligence across chillers</span>
              </li>
              <li>
                <span class="hero-check-icon">${Icons.check}</span>
                <span>Over-the-Counter POS connected to breeding, slaughter &amp; dairy</span>
              </li>
              <li>
                <span class="hero-check-icon">${Icons.check}</span>
                <span>Online Customer Delivery &amp; Pick-Up Later storefront</span>
              </li>
            </ul>
          </div>

          <div class="login-hero-footer">
            ${Icons.shield}
            <span>Secure access · Supabase Auth ready · Audit trailed</span>
          </div>
        </aside>

        <main class="login-panel">
          <div class="login-card">
            <div class="login-card-brand">
              <img src="assets/images/stpb-logo.webp" alt="S.T.P.B Integrated Farms" />
            </div>
            <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr;margin-bottom:22px;" id="auth-mode-tabs">
              <button type="button" class="tab-btn ${authTab === "signin" ? "active" : ""}" data-atab="signin">Sign In</button>
              <button type="button" class="tab-btn ${authTab === "signup" ? "active" : ""}" data-atab="signup">Customer Sign Up</button>
            </div>

            ${
              authTab === "signin"
                ? `
              <h2>Welcome back</h2>
              <p class="subtitle">Sign in with your Staff, Cashier, Admin, or Customer credentials.</p>

              <form id="login-form" autocomplete="off">
                <div class="form-group">
                  <label class="form-label" for="login-workspace">Organization or workspace ID</label>
                  <input class="form-control mono" id="login-workspace" type="text" value="${escapeHtml(STPB.Config.ORG_SLUG)}" required />
                  <div class="form-hint">Identifies which S.T.P.B farm workspace/tenant database to load in Supabase.</div>
                </div>

                <div class="form-group">
                  <label class="form-label" for="login-email">Email address</label>
                  <input class="form-control" id="login-email" type="email" placeholder="name@stpb-farm.ph or customer email" required />
                </div>

                <div class="form-group">
                  <label class="form-label" for="login-password">Password</label>
                  <div class="input-with-action">
                    <input class="form-control" id="login-password" type="password" placeholder="Enter your password" required />
                    <button type="button" class="input-action-btn" id="toggle-pw-btn" title="Show or hide password">${Icons.eye}</button>
                  </div>
                </div>

                <div class="login-row">
                  <label class="checkbox-label">
                    <input type="checkbox" id="login-remember" checked />
                    <span>Remember me</span>
                  </label>
                  <a href="#" id="forgot-pw-link">Forgot password?</a>
                </div>

                <div id="auth-error-box" class="hidden" style="margin-bottom:14px;padding:10px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12.5px;line-height:1.45;"></div>

                <button type="submit" class="btn btn-primary btn-block" id="login-submit-btn">
                  Sign in to workspace
                </button>
              </form>
            `
                : `
              <h2>Create Customer Account</h2>
              <p class="subtitle">Sign up to place Online Delivery or Pick-Up Later orders.</p>

              <form id="signup-form" autocomplete="off">
                <div class="form-group">
                  <label class="form-label" for="reg-workspace">Workspace ID</label>
                  <input class="form-control mono" id="reg-workspace" type="text" value="${escapeHtml(STPB.Config.ORG_SLUG)}" required />
                </div>
                <div class="form-grid-2">
                  <div class="form-group">
                    <label class="form-label" for="reg-name">Full Name / Business *</label>
                    <input class="form-control" id="reg-name" type="text" placeholder="Juan Dela Cruz" required />
                  </div>
                  <div class="form-group">
                    <label class="form-label" for="reg-phone">Mobile Number *</label>
                    <input class="form-control" id="reg-phone" type="tel" placeholder="+63 917 000 0000" required />
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label" for="reg-address">Delivery Address *</label>
                  <input class="form-control" id="reg-address" type="text" placeholder="Street, Barangay, City" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="reg-email">Email Address *</label>
                  <input class="form-control" id="reg-email" type="email" placeholder="you@example.com" required />
                </div>
                <div class="form-group">
                  <label class="form-label" for="reg-password">Create Password * (min 6 chars)</label>
                  <input class="form-control" id="reg-password" type="password" minlength="6" placeholder="Create a secure password" required />
                </div>
                <div id="auth-error-box" class="hidden" style="margin-bottom:14px;padding:10px 12px;border-radius:8px;background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-size:12.5px;line-height:1.45;"></div>
                <button type="submit" class="btn btn-primary btn-block" id="signup-submit-btn">
                  Create Account &amp; Enter Store
                </button>
              </form>
            `
            }

            <div class="login-help">
              Having trouble? <a href="#" id="contact-admin-link">Contact your administrator</a>
              <div style="margin-top:6px;font-size:11.5px;color:var(--text-muted);">
                Auth mode: <strong class="mono">${STPB.Supabase.isLiveMode() ? "Live Supabase Auth" : "Local Workspace"}</strong>
              </div>
            </div>
          </div>

          <div class="login-legal">
            By signing in, you agree to S.T.P.B Farm Operations Policies &amp; Data Integrity Standards.
          </div>
        </main>
      </div>
    `;

    container.querySelectorAll("#auth-mode-tabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        authTab = btn.getAttribute("data-atab");
        renderLogin(container, onSuccess);
      });
    });

    container.querySelector("#contact-admin-link").addEventListener("click", (e) => {
      e.preventDefault();
      toast(`Contact Organization Admin ${admin.full_name} (${admin.email}).`, "info");
    });

    function showAuthError(msg) {
      const box = container.querySelector("#auth-error-box");
      if (box) {
        box.textContent = msg;
        box.classList.remove("hidden");
      }
      toast(msg, "error");
    }

    if (authTab === "signin") {
      const pwInput = container.querySelector("#login-password");
      container.querySelector("#toggle-pw-btn").addEventListener("click", () => {
        pwInput.type = pwInput.type === "password" ? "text" : "password";
      });
      container.querySelector("#forgot-pw-link").addEventListener("click", (e) => {
        e.preventDefault();
        toast(`Contact Admin ${admin.full_name} to reset staff/cashier credentials, or use Supabase Auth recovery in Live Mode.`, "info");
      });
      container.querySelector("#login-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#login-submit-btn");
        const errBox = container.querySelector("#auth-error-box");
        if (errBox) errBox.classList.add("hidden");
        btn.disabled = true;
        btn.textContent = "Verifying...";

        try {
          const res = await STPB.Repo.signIn({
            workspaceId: container.querySelector("#login-workspace").value,
            email: container.querySelector("#login-email").value,
            password: pwInput.value,
            remember: container.querySelector("#login-remember").checked,
          });

          if (res.ok) {
            toast(`Signed in as ${res.session.user.full_name} (${res.session.user.role}).`, "success");
            onSuccess();
          } else {
            const hint =
              STPB.Supabase.isLiveMode() && /invalid login credentials/i.test(res.message || "")
                ? " (In Live Supabase mode, make sure this user exists under Supabase Authentication -> Users with that password.)"
                : "";
            showAuthError((res.message || "Invalid credentials.") + hint);
            btn.disabled = false;
            btn.textContent = "Sign in to workspace";
          }
        } catch (err) {
          showAuthError(err && err.message ? err.message : "Sign-in request failed.");
          btn.disabled = false;
          btn.textContent = "Sign in to workspace";
        }
      });
    } else {
      container.querySelector("#signup-form").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = container.querySelector("#signup-submit-btn");
        const errBox = container.querySelector("#auth-error-box");
        if (errBox) errBox.classList.add("hidden");
        btn.disabled = true;
        btn.textContent = "Creating account...";

        try {
          const res = await STPB.Repo.registerCustomerAccount({
            workspaceId: container.querySelector("#reg-workspace").value,
            name: container.querySelector("#reg-name").value,
            phone: container.querySelector("#reg-phone").value,
            address: container.querySelector("#reg-address").value,
            email: container.querySelector("#reg-email").value,
            password: container.querySelector("#reg-password").value,
          });

          if (res.ok) {
            toast(`Welcome, ${res.session.user.full_name}! Your customer account is active.`, "success");
            onSuccess();
          } else {
            showAuthError(res.message || "Registration failed.");
            btn.disabled = false;
            btn.textContent = "Create Account & Enter Store";
          }
        } catch (err) {
          showAuthError(err && err.message ? err.message : "Registration failed.");
          btn.disabled = false;
          btn.textContent = "Create Account & Enter Store";
        }
      });
    }
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderLogin = renderLogin;
})(window);

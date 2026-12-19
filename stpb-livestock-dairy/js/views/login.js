/**
 * Login and customer registration view for S.T.P.B Livestock & Dairy Farm.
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
          <img
            class="login-hero-photo"
            src="https://upload.wikimedia.org/wikipedia/commons/f/fc/Farmer_working_in_the_field_with_their_tractor.jpg"
            alt="Farmer working in a field beside a tractor"
            fetchpriority="high"
          />
          <div class="brand-lockup">
            <span class="brand-mark">${Icons.logo}</span>
            <span class="brand-title">S.T.P.B Livestock &amp; Dairy Farm</span>
          </div>

          <div class="login-hero-body">
            <h1>Farm operations, in one place.</h1>
            <p>Manage livestock, dairy production, inventory, sales, and customer orders.</p>
            <ul class="hero-checks">
              <li><span class="hero-check-icon">${Icons.check}</span><span>Livestock and production records</span></li>
              <li><span class="hero-check-icon">${Icons.check}</span><span>Inventory, batches, and expiration tracking</span></li>
              <li><span class="hero-check-icon">${Icons.check}</span><span>Point-of-sale and customer orders</span></li>
            </ul>
          </div>

          <div class="login-hero-footer">
            <span class="login-secure-note">${Icons.shield} Authorized access for staff and customers</span>
            <a
              class="login-photo-credit"
              href="https://commons.wikimedia.org/wiki/File:Farmer_working_in_the_field_with_their_tractor.jpg"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Photo by Gillsaab1998, released under CC0 1.0"
            >Photo: Gillsaab1998 · CC0 1.0</a>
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
              <h2>Sign in</h2>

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
                  Sign in
                </button>
              </form>
            `
                : `
              <h2>Create customer account</h2>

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
              <div class="auth-mode">${STPB.Supabase.isLiveMode() ? "Connected to Supabase" : "Local workspace mode"}</div>
            </div>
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

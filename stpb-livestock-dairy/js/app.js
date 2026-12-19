/**
 * Main Application Shell & Role-Aware Router — S.T.P.B Livestock & Dairy Farm
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { Icons, escapeHtml, toast } = STPB.UI;

  let currentRoute = "dashboard";
  let routeParams = {};

  const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard", icon: "dashboard", section: "Main", roles: ["Organization Admin", "Farm Manager", "Cashier", "Veterinary Tech", "Cold-Chain Officer"] },
    { id: "pos", label: "POS Terminal (OTC)", icon: "pos", section: "Sales Channels", roles: ["Organization Admin", "Cashier"] },
    { id: "storefront", label: "Customer Store", icon: "storefront", section: "Sales Channels", roles: ["Organization Admin", "Customer"] },
    { id: "sales", label: "Sales & Orders", icon: "sales", section: "Sales Channels", roles: ["Organization Admin", "Cashier", "Farm Manager"] },
    { id: "products", label: "Products", icon: "products", section: "Farm & Cold Chain", roles: ["Organization Admin", "Farm Manager", "Cashier", "Cold-Chain Officer"] },
    { id: "production", label: "Breeding & Production", icon: "production", section: "Farm & Cold Chain", roles: ["Organization Admin", "Farm Manager", "Veterinary Tech"] },
    { id: "inventory", label: "Inventory & Expiration", icon: "inventory", section: "Farm & Cold Chain", roles: ["Organization Admin", "Farm Manager", "Cashier", "Cold-Chain Officer"] },
    { id: "suppliers", label: "Suppliers & Orders", icon: "suppliers", section: "Procurement", roles: ["Organization Admin", "Farm Manager"] },
    { id: "customers", label: "Customers", icon: "customers", section: "Operations", roles: ["Organization Admin", "Cashier", "Farm Manager"] },
    { id: "monitoring", label: "Monitoring", icon: "monitoring", section: "Operations", roles: ["Organization Admin", "Farm Manager", "Cold-Chain Officer", "Veterinary Tech"] },
    { id: "reports", label: "Reports", icon: "reports", section: "Admin", roles: ["Organization Admin", "Farm Manager"] },
    { id: "staff", label: "Staff & Cashiers", icon: "staff", section: "Admin", roles: ["Organization Admin"] },
    { id: "settings", label: "Settings", icon: "settings", section: "Admin", roles: ["Organization Admin"] },
  ];

  function getAllowedNav(role) {
    return NAV_ITEMS.filter((it) => !it.roles || it.roles.includes(role));
  }

  const NAV_STORAGE_PREFIX = "stpb_last_route_v1:";
  let activeNavigationIdentity = null;

  function navigationIdentity(session) {
    const user = session && session.user;
    if (!user) return null;
    const account = user.customer_id || user.id || user.email || user.full_name || "account";
    return [user.role || "unknown", account].join(":").toLowerCase();
  }

  function navigationStorageKey(session) {
    const identity = navigationIdentity(session);
    return identity ? NAV_STORAGE_PREFIX + encodeURIComponent(identity) : null;
  }

  function saveNavigation(session) {
    const key = navigationStorageKey(session);
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify({
        route: currentRoute,
        params: routeParams || {},
        updatedAt: new Date().toISOString()
      }));
    } catch (error) {
      console.warn("Unable to save the last visited module.", error);
    }
  }

  function restoreNavigation(session) {
    const identity = navigationIdentity(session);
    if (!identity) {
      activeNavigationIdentity = null;
      return;
    }
    if (identity === activeNavigationIdentity) return;
    activeNavigationIdentity = identity;

    let saved = null;
    const key = navigationStorageKey(session);
    try {
      saved = JSON.parse(localStorage.getItem(key) || "null");
    } catch {
      saved = null;
    }

    const user = session.user || {};
    if (user.role === "Customer") {
      const allowedViews = ["shop", "basket", "checkout", "orders"];
      currentRoute = saved?.route === "storefront" ? "storefront" : "storefront";
      const view = saved?.params?.storeView;
      routeParams = { storeView: allowedViews.includes(view) ? view : "shop" };
      return;
    }

    const allowedRoutes = getAllowedNav(user.role).map((item) => item.id);
    currentRoute = allowedRoutes.includes(saved?.route)
      ? saved.route
      : user.role === "Cashier" && allowedRoutes.includes("pos")
        ? "pos"
        : allowedRoutes.includes("dashboard") ? "dashboard" : (allowedRoutes[0] || "dashboard");
    routeParams = {};
  }

  function navigateTo(route, params = {}) {
    currentRoute = route;
    routeParams = params || {};
    saveNavigation(STPB.Repo.getSession());
    renderShell();
  }


  function showLegal(kind) {
    const data = {
      cookies: ["Cookie Policy", [["Storage used","STPB uses browser local storage for local workspace data and authentication session. Live authentication may use storage required to maintain a signed-in session."],["Essential storage","Essential storage supports sign-in, session continuity, and core application functions. Disabling it may prevent parts of the system from working."],["Optional technologies","The current application entry point does not declare analytics or advertising cookies. This must be reviewed if additional tracking or embedded services are introduced."],["Preferences","You may change your choice using Cookie Preferences in the footer. Clearing browser storage may reset your saved choice."]]],
      privacy: ["Privacy Policy", [["Information handled","Depending on your role, STPB may process account details, contact information, delivery addresses, orders, sales, staff records, and farm operations data."],["Purpose","Information supports account access, order processing, farm operations, recordkeeping, and authorized business workflows."],["Storage and providers","Local workspace data is stored in the browser. Live mode uses the configured Supabase services. Confirm hosting, retention, backups, and other processors before publication."],["Requests and contact","Insert the verified business privacy contact, registered address, and Data Protection Officer details if applicable before publication."],["Retention","The business must confirm its retention schedule and applicable data subject request procedures."]]],
      terms: ["Terms & Conditions", [["Accounts","Users must provide accurate account information, protect credentials, and use only the access assigned to their role."],["Products and availability","Product descriptions, prices, quantities, and availability may change as inventory changes. Confirm details at order time."],["Orders and fulfillment","Orders are subject to confirmation. Delivery and farm pickup arrangements, schedules, and fees must be confirmed by the business."],["Payments and refunds","The business must publish its approved payment, cancellation, refund, and dispute procedures before these terms become effective."],["Acceptable use","Users must not attempt unauthorized access, disrupt system operations, or misuse business or customer information."],["Business details","Add registered business identity, address, approved policies, contact details, and effective date before publication."]]]
    };
    const item = data[kind] || data.terms;
    const body = '<article class="legal-document"><p class="legal-draft">DRAFT — requires business and legal review</p><h1>'+item[0]+'</h1>'+item[1].map(function(section){return '<section><h2>'+section[0]+'</h2><p>'+section[1]+'</p></section>';}).join('')+'<p class="legal-note">Working draft only. Complete the business details and obtain appropriate review before publication.</p></article>';
    STPB.UI.openModal({title:item[0],bodyHtml:body,wide:true});
  }

  function mountUxPreferences() {
    if (!document.getElementById("stpb-cookie-banner") && !localStorage.getItem("stpb_cookie_choice_v1")) {
      const banner=document.createElement("section");
      banner.id="stpb-cookie-banner"; banner.className="cookie-banner"; banner.setAttribute("aria-label","Cookie preferences");
      banner.innerHTML='<div class="cookie-copy"><strong>Your privacy matters</strong><p>STPB uses essential browser storage for sign-in and core features. This notice does not enable optional tracking.</p><div class="cookie-links"><button data-legal="cookies">Cookie Policy</button><button data-legal="privacy">Privacy Policy</button></div></div><div class="cookie-actions"><button class="btn btn-primary btn-sm" data-choice="accepted">Accept</button><button class="btn btn-secondary btn-sm" data-choice="essential">Essential only</button><button class="cookie-preferences-link" data-preferences>Preferences</button></div>';
      document.body.appendChild(banner);
      banner.querySelectorAll("[data-choice]").forEach(function(button){button.addEventListener("click",function(){localStorage.setItem("stpb_cookie_choice_v1",JSON.stringify({choice:button.dataset.choice,updatedAt:new Date().toISOString()}));banner.remove();});});
      banner.querySelectorAll("[data-legal]").forEach(function(button){button.addEventListener("click",function(){showLegal(button.dataset.legal);});});
      banner.querySelector("[data-preferences]").addEventListener("click",function(){showLegal("cookies");});
    }
    document.querySelectorAll("[data-legal]").forEach(function(button){if(button.dataset.legalBound)return;button.dataset.legalBound="1";button.addEventListener("click",function(){showLegal(button.dataset.legal);});});
    document.querySelectorAll("[data-cookie-preferences]").forEach(function(button){if(button.dataset.preferenceBound)return;button.dataset.preferenceBound="1";button.addEventListener("click",function(){showLegal("cookies");});});
  }

  function renderCurrentView(contentEl) {
    const session = STPB.Repo.getSession();
    const ctx = {
      session,
      params: routeParams,
      navigate: (route, params = {}) => navigateTo(route, params),
      refreshShell: renderShell,
    };

    switch (currentRoute) {
      case "dashboard":
        STPB.Views.renderDashboard(contentEl, ctx);
        break;
      case "pos":
        STPB.Views.renderPos(contentEl, ctx);
        break;
      case "storefront":
        STPB.Views.renderStorefront(contentEl, ctx);
        break;
      case "products":
        STPB.Views.renderProducts(contentEl, ctx);
        break;
      case "production":
        STPB.Views.renderProduction(contentEl, ctx);
        break;
      case "inventory":
        STPB.Views.renderInventory(contentEl, ctx);
        break;
      case "suppliers":
        STPB.Views.renderSuppliers(contentEl, ctx);
        break;
      case "sales":
        STPB.Views.renderSales(contentEl, ctx);
        break;
      case "customers":
        STPB.Views.renderCustomers(contentEl, ctx);
        break;
      case "monitoring":
        STPB.Views.renderMonitoring(contentEl, ctx);
        break;
      case "reports":
        STPB.Views.renderReports(contentEl, ctx);
        break;
      case "staff":
        STPB.Views.renderStaff(contentEl, ctx);
        break;
      case "settings":
        STPB.Views.renderSettings(contentEl, ctx);
        break;
      default:
        STPB.Views.renderDashboard(contentEl, ctx);
    }
  }

  function renderCustomerShell(root, user) {
    root.innerHTML = `
      <div class="customer-app">
        <header class="customer-header">
          <a class="customer-brand" href="#" aria-label="S.T.P.B home">
            <span class="brand-mark">${Icons.logo}</span>
            <span class="brand-title">S.T.P.B Livestock<br/>&amp; Dairy Farm</span>
          </a>
          <nav class="customer-nav" aria-label="Store navigation">
            <button type="button" class="customer-nav-link ${(routeParams.storeView || "shop") === "shop" ? "active" : ""}" data-store-view="shop">Shop</button>
            <button type="button" class="customer-nav-link ${routeParams.storeView === "basket" || routeParams.storeView === "checkout" ? "active" : ""}" data-store-view="basket">Basket</button>
            <button type="button" class="customer-nav-link ${routeParams.storeView === "orders" ? "active" : ""}" data-store-view="orders">My Orders</button>
          </nav>
          <div class="customer-account">
            <span class="customer-account-name">${escapeHtml(user.full_name || "Customer")}</span>
            <button class="customer-account-btn" id="customer-account-btn" aria-label="Account menu">${escapeHtml((user.full_name || "C").slice(0,1).toUpperCase())}</button>
            <div class="dropdown-menu hidden" id="customer-account-menu">
              <div class="customer-account-summary"><strong>${escapeHtml(user.full_name || "Customer")}</strong><span>${escapeHtml(user.email || "")}</span></div>
              <button class="dropdown-item" id="customer-profile-btn">My profile &amp; account settings</button>
              <button class="dropdown-item" id="customer-orders-btn">My orders</button>
              <button class="dropdown-item" id="customer-signout-btn">Sign out</button>
            </div>
          </div>
        </header>
        <main class="customer-content" id="customer-content"></main>
        <footer class="universal-footer"><div class="footer-brand"><strong>S.T.P.B Livestock &amp; Dairy Farm</strong><span>Farm operations and fresh products</span></div><div class="footer-links"><button data-legal="cookies">Cookie Policy</button><button data-legal="privacy">Privacy Policy</button><button data-legal="terms">Terms &amp; Conditions</button><button data-cookie-preferences>Cookie Preferences</button></div><small>© 2026 S.T.P.B Livestock &amp; Dairy Farm</small></footer>
      </div>`;
    renderCurrentView(root.querySelector("#customer-content"));
    mountUxPreferences();
    root.querySelectorAll("[data-store-view]").forEach((button) => {
      button.addEventListener("click", () => {
        navigateTo("storefront", { storeView: button.getAttribute("data-store-view") });
      });
    });
    const accountMenu = root.querySelector("#customer-account-menu");
    root.querySelector("#customer-account-btn").addEventListener("click", (event) => {
      event.stopPropagation();
      accountMenu.classList.toggle("hidden");
    });
    root.querySelector("#customer-profile-btn").addEventListener("click", () => {
      accountMenu.classList.add("hidden");
      const current = STPB.Repo.getSession()?.user || user;
      STPB.UI.openModal({
        title: "My profile",
        wide: true,
        bodyHtml: `<form id="customer-profile-form" class="customer-profile-form">
          <p class="form-hint">Update the contact and delivery details associated with your customer account.</p>
          <div class="form-group"><label class="form-label">Business / account name *</label><input class="form-control" name="name" required value="${escapeHtml(current.business_name || current.full_name || "")}"></div>
          <div class="form-group"><label class="form-label">Contact person *</label><input class="form-control" name="contact_person" required value="${escapeHtml(current.full_name || "")}"></div>
          <div class="form-group"><label class="form-label">Email / login ID</label><input class="form-control" value="${escapeHtml(current.email || "")}" disabled><small class="form-hint">Login email changes are managed through the authentication provider, not this profile form.</small></div>
          <div class="form-group"><label class="form-label">Phone number *</label><input class="form-control" name="phone" required value="${escapeHtml(current.phone || "")}"></div>
          <div class="form-group"><label class="form-label">Delivery address</label><textarea class="form-control" name="address" rows="3">${escapeHtml(current.address || "")}</textarea></div>
          <div class="form-group"><label class="form-label">Password &amp; security</label><p class="form-hint">For security, password changes must use the verified sign-in recovery process. No password is stored or changed here.</p></div>
          <div class="form-actions"><button type="button" class="btn btn-secondary" id="customer-profile-cancel">Cancel</button><button type="submit" class="btn btn-primary">Save changes</button></div>
        </form>`,
        onMount: (modal) => {
          modal.querySelector("#customer-profile-cancel")?.addEventListener("click", () => STPB.UI.closeModal());
          modal.querySelector("#customer-profile-form")?.addEventListener("submit", async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const submit = form.querySelector('button[type="submit"]');
            const restore = STPB.UI.setButtonLoading(submit, "Saving...");
            const data = new FormData(form);
            try {
              const result = await STPB.Repo.updateCurrentCustomerProfile({
                name: data.get("name"), contact_person: data.get("contact_person"),
                phone: data.get("phone"), address: data.get("address")
              });
              if (!result.ok) { toast(result.message, "error"); return; }
              STPB.UI.closeModal();
              toast(result.synced === false ? "Profile updated locally. Cloud sync needs attention." : "Profile updated.", result.synced === false ? "info" : "success");
              renderShell();
            } catch (error) { toast(error.message || "Unable to save profile.", "error"); }
            finally { restore(); }
          });
        }
      });
    });
    root.querySelector("#customer-orders-btn").addEventListener("click", () => {
      navigateTo("storefront", { storeView: "orders" });
    });
    root.querySelector("#customer-signout-btn").addEventListener("click", async () => {
      await STPB.Repo.signOut();
      activeNavigationIdentity = null;
      currentRoute = "dashboard";
      routeParams = {};
      toast("Signed out.", "info");
      renderShell();
    });
    document.onclick = () => accountMenu.classList.add("hidden");
  }

  function renderShell() {
    const root = document.getElementById("app-root");
    const session = STPB.Repo.getSession();

    if (!session) {
      activeNavigationIdentity = null;
      STPB.Views.renderLogin(root, () => {
        const nextSess = STPB.Repo.getSession();
        activeNavigationIdentity = null;
        restoreNavigation(nextSess);
        renderShell();
      });
      return;
    }

    restoreNavigation(session);
    const db = STPB.Repo.getState();
    const alerts = STPB.Repo.getAlerts();
    const urgentCount = alerts.filter((a) => a.severity === "urgent").length;
    const expAlertCount = db.product_batches.filter((b) => b.status === "expired" || b.status === "expiring_soon").length;
    const isLive = STPB.Supabase.isLiveMode();
    const user = session.user || STPB.Config.ADMIN_PROFILE;
    if (user.role === "Customer") {
      renderCustomerShell(root, user);
      return;
    }
    const allowedNav = getAllowedNav(user.role);

    if (!allowedNav.some((n) => n.id === currentRoute)) {
      currentRoute = user.role === "Cashier" && allowedNav.some((n) => n.id === "pos")
        ? "pos" : (allowedNav[0]?.id || "dashboard");
      routeParams = {};
    }
    saveNavigation(session);

    let lastSection = "";
    const navHtml = allowedNav
      .map((item) => {
        let secHtml = "";
        if (item.section !== lastSection) {
          lastSection = item.section;
          secHtml = `<div class="nav-section-label">${escapeHtml(item.section)}</div>`;
        }
        const badge =
          item.id === "inventory" && expAlertCount > 0
            ? `<span class="nav-badge">${expAlertCount}</span>`
            : item.id === "monitoring" && urgentCount > 0
            ? `<span class="nav-badge">${urgentCount}</span>`
            : "";

        return `${secHtml}
          <button class="nav-item ${currentRoute === item.id ? "active" : ""}" data-route="${item.id}">
            ${Icons[item.icon] || ""}
            <span>${escapeHtml(item.label)}</span>
            ${badge}
          </button>`;
      })
      .join("");

    const avatarHtml = user.avatar_url
      ? `<img src="${escapeHtml(user.avatar_url)}" alt="${escapeHtml(user.full_name)}" />`
      : `<span class="profile-initials">${escapeHtml((user.full_name || "ST").slice(0, 2).toUpperCase())}</span>`;

    root.innerHTML = `
      <div class="app-shell">
        <aside class="sidebar" id="app-sidebar">
          <div class="sidebar-top">
            <div class="sidebar-brand">
              <span class="brand-mark">${Icons.logo}</span>
              <span class="brand-title">S.T.P.B Livestock<br/>&amp; Dairy Farm</span>
            </div>

            <div class="workspace-identity">
              <span class="workspace-indicator" aria-hidden="true"></span>
              <span>S.T.P.B Integrated Farms</span>
            </div>

            <nav class="nav-list">${navHtml}</nav>
          </div>

          <div class="sidebar-bottom">
            <div class="sidebar-version">
              <span>S.T.P.B Livestock &amp; Dairy</span>
            </div>
          </div>
        </aside>

        <div class="main-area">
          <header class="topbar">
            <div class="topbar-left">
              <button class="mobile-menu-btn" id="mobile-menu-btn" aria-label="Menu">${Icons.menu}</button>
              <div class="search-box">
                <span class="search-icon">${Icons.search}</span>
                <input type="text" id="global-search-input" placeholder="Search records..." autocomplete="off" />
                <span class="kbd">Ctrl+K</span>
                <div class="search-results-dropdown hidden" id="global-search-results"></div>
              </div>
            </div>

            <div class="topbar-right">
              <span class="mode-pill ${isLive ? "" : "local"}" title="Workspace Database Mode">
                <span class="dot"></span>
                ${isLive ? "Supabase Live" : "Local Storage"}
              </span>

              ${
                user.role !== "Customer"
                  ? `
                <div style="position:relative;">
                  <button class="icon-btn" id="notif-btn" title="Notifications">
                    ${Icons.bell}
                    ${alerts.length > 0 ? `<span class="notif-dot"></span>` : ""}
                  </button>
                  <div class="dropdown-menu hidden" id="notif-dropdown" style="width:310px;padding:10px;">
                    <div style="font-weight:700;font-size:13px;padding:4px 6px 8px;border-bottom:1px solid var(--border);">
                      Alerts (${alerts.length})
                    </div>
                    <div style="max-height:280px;overflow-y:auto;margin-top:6px;">
                      ${
                        alerts.length === 0
                          ? `<div style="padding:12px;color:var(--text-muted);font-size:12.5px;">No urgent alerts.</div>`
                          : alerts
                              .slice(0, 6)
                              .map(
                                (a) => `
                            <button class="dropdown-item notif-jump" data-jump="${a.nav}" style="flex-direction:column;align-items:flex-start;gap:2px;">
                              <strong style="font-size:12.5px;">${escapeHtml(a.title)}</strong>
                              <span style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(a.detail)}</span>
                            </button>
                          `
                              )
                              .join("")
                      }
                    </div>
                  </div>
                </div>
              `
                  : ""
              }

              <div style="position:relative;">
                <button class="profile-trigger" id="profile-btn">
                  ${avatarHtml}
                  <div class="profile-info">
                    <div class="name">${escapeHtml(user.full_name)}</div>
                    <div class="role">${escapeHtml(user.role)}</div>
                  </div>
                  <span style="color:var(--text-muted);display:inline-flex;">${Icons.chevronDown}</span>
                </button>

                <div class="dropdown-menu hidden" id="profile-dropdown">
                  <div style="padding:8px 11px;border-bottom:1px solid var(--border);margin-bottom:4px;">
                    <div style="font-weight:700;font-size:13px;">${escapeHtml(user.full_name)}</div>
                    <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(user.email)}</div>
                  </div>
                  ${user.role === "Organization Admin" ? `<button class="dropdown-item" id="menu-settings-btn">Settings &amp; Supabase</button>` : ""}
                  <button class="dropdown-item" id="menu-signout-btn" style="color:var(--red-600);">Sign out / Switch Role</button>
                </div>
              </div>
            </div>
          </header>

          <main class="page-content" id="page-content"></main>
        </div>
      </div>
    `;

    const contentEl = root.querySelector("#page-content");
    renderCurrentView(contentEl);

    root.querySelectorAll(".nav-item[data-route]").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigateTo(btn.getAttribute("data-route"));
      });
    });

    root.querySelector("#mobile-menu-btn").addEventListener("click", () => {
      root.querySelector("#app-sidebar").classList.toggle("open");
    });

    const profDrop = root.querySelector("#profile-dropdown");
    const notifDrop = root.querySelector("#notif-dropdown");

    root.querySelector("#profile-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (notifDrop) notifDrop.classList.add("hidden");
      profDrop.classList.toggle("hidden");
    });

    const notifBtn = root.querySelector("#notif-btn");
    if (notifBtn && notifDrop) {
      notifBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        profDrop.classList.add("hidden");
        notifDrop.classList.toggle("hidden");
      });
    }

    root.querySelectorAll(".notif-jump").forEach((b) => {
      b.addEventListener("click", () => {
        navigateTo(b.getAttribute("data-jump"));
      });
    });

    const settingsBtn = root.querySelector("#menu-settings-btn");
    if (settingsBtn) {
      settingsBtn.addEventListener("click", () => {
        navigateTo("settings");
      });
    }

    root.querySelector("#menu-signout-btn").addEventListener("click", async () => {
      await STPB.Repo.signOut();
      toast("Signed out of S.T.P.B workspace.", "info");
      renderShell();
    });

    const searchInput = root.querySelector("#global-search-input");
    const searchDrop = root.querySelector("#global-search-results");

    searchInput.addEventListener("input", () => {
      const q = searchInput.value.trim().toLowerCase();
      if (!q) {
        searchDrop.classList.add("hidden");
        return;
      }
      const hits = [];
      db.products
        .filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q))
        .slice(0, 4)
        .forEach((p) => hits.push({ label: p.name, sub: `Product · ${p.sku}`, route: user.role === "Customer" ? "storefront" : "products" }));
      if (user.role !== "Customer") {
        db.animal_batches
          .filter((a) => a.name.toLowerCase().includes(q) || a.batch_code.toLowerCase().includes(q))
          .slice(0, 3)
          .forEach((a) => hits.push({ label: a.name, sub: `Animal Batch · ${a.batch_code}`, route: "production" }));
        db.product_batches
          .filter((b) => b.batch_code.toLowerCase().includes(q))
          .slice(0, 3)
          .forEach((b) => hits.push({ label: b.batch_code, sub: `Lot · Exp ${b.expiration_date}`, route: "inventory" }));
        db.suppliers
          .filter((s) => s.name.toLowerCase().includes(q))
          .slice(0, 2)
          .forEach((s) => hits.push({ label: s.name, sub: `Supplier`, route: "suppliers" }));
      }

      if (!hits.length) {
        searchDrop.innerHTML = `<div style="padding:12px;color:var(--text-muted);font-size:12.5px;">No matches found.</div>`;
      } else {
        searchDrop.innerHTML = hits
          .map(
            (h) => `
          <div class="search-result-item" data-sroute="${h.route}">
            <strong>${escapeHtml(h.label)}</strong>
            <span style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(h.sub)}</span>
          </div>
        `
          )
          .join("");
        searchDrop.querySelectorAll(".search-result-item").forEach((el) => {
          el.addEventListener("click", () => {
            navigateTo(el.getAttribute("data-sroute"));
          });
        });
      }
      searchDrop.classList.remove("hidden");
    });

    searchInput.addEventListener("click", (e) => e.stopPropagation());
    searchDrop.addEventListener("click", (e) => e.stopPropagation());

    const footer=document.createElement("footer"); footer.className="universal-footer admin-universal-footer"; footer.innerHTML='<div class="footer-brand"><strong>S.T.P.B Livestock &amp; Dairy Farm</strong><span>Farm operations and fresh products</span></div><div class="footer-links"><button data-legal="cookies">Cookie Policy</button><button data-legal="privacy">Privacy Policy</button><button data-legal="terms">Terms &amp; Conditions</button><button data-cookie-preferences>Cookie Preferences</button></div><small>© 2026 S.T.P.B Livestock &amp; Dairy Farm</small>'; root.appendChild(footer); mountUxPreferences();

    document.onclick = () => {
      const pd = document.getElementById("profile-dropdown");
      const nd = document.getElementById("notif-dropdown");
      const sd = document.getElementById("global-search-results");
      if (pd) pd.classList.add("hidden");
      if (nd) nd.classList.add("hidden");
      if (sd) sd.classList.add("hidden");
    };
  }

  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      const inp = document.getElementById("global-search-input");
      if (inp) {
        e.preventDefault();
        inp.focus();
      }
    }
  });

  document.addEventListener("DOMContentLoaded", async () => {
    STPB.Repo.getState();
    renderShell();
    mountUxPreferences();
    if (STPB.Repo.getSession() && STPB.Supabase.isLiveMode()) {
      const r = await STPB.Repo.syncFromSupabase();
      if (r.ok) renderShell();
    }
  });
})(window);

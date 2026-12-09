/**
 * Executive Dashboard View — S.T.P.B Livestock & Dairy Farm (Geometric SVG Icons, Zero Emojis)
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { formatMoneyCompact, formatMoney, formatDateTime, getGreeting, escapeHtml, Icons } = STPB.UI;

  function renderDashboard(container, ctx) {
    const db = STPB.Repo.getState();
    const activeProducts = db.products.filter((p) => !p.is_archived);
    const alerts = STPB.Repo.getAlerts();
    const urgentCount = alerts.filter((a) => a.severity === "urgent").length;

    const totalRevenue = db.sales_orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const otcOrders = db.sales_orders.filter((o) => o.order_channel === "over_the_counter");
    const onlineOrders = db.sales_orders.filter((o) => o.order_channel === "online");

    let inventoryValue = 0;
    let totalUnits = 0;
    let healthyCount = 0;
    let lowCount = 0;
    let outCount = 0;

    activeProducts.forEach((p) => {
      const sum = STPB.Repo.getProductStockSummary(p.id);
      totalUnits += sum.sellableQty;
      inventoryValue += sum.sellableQty * Number(p.unit_price || 0);
      if (sum.sellableQty <= 0) outCount++;
      else if (sum.sellableQty <= Number(p.reorder_level || 10)) lowCount++;
      else healthyCount++;
    });

    const totalProdCount = Math.max(1, activeProducts.length);
    const healthyPct = Math.round((healthyCount / totalProdCount) * 100);
    const lowPct = Math.round((lowCount / totalProdCount) * 100);
    const outPct = Math.max(0, 100 - healthyPct - lowPct);

    const activeBatches = db.animal_batches.filter((a) => a.stage !== "harvested" && a.stage !== "archived");
    const totalHeads = activeBatches.reduce((s, a) => s + Number(a.headcount || 0), 0);
    const readyHarvest = activeBatches.filter((a) => a.stage === "ready_for_harvest").length;
    const milkDaily = activeBatches.filter((a) => a.species === "cattle_dairy").reduce((s, a) => s + Number(a.daily_yield_qty || 0), 0);
    const eggDaily = activeBatches.filter((a) => a.species === "poultry_layer").reduce((s, a) => s + Number(a.daily_yield_qty || 0), 0);

    const expiringBatches = db.product_batches.filter((b) => b.status === "expiring_soon").length;
    const expiredBatches = db.product_batches.filter((b) => b.status === "expired").length;
    const pendingPOs = db.purchase_orders.filter((p) => p.status !== "Received" && p.status !== "Cancelled").length;

    const dayLabels = [];
    const dayTotals = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      dayLabels.push(i === 0 ? "Today" : d.toLocaleDateString("en-US", { weekday: "short" }));
      const sum = db.sales_orders
        .filter((o) => (o.sold_at || "").slice(0, 10) === iso)
        .reduce((acc, o) => acc + Number(o.total_amount || 0), 0);
      dayTotals.push(sum);
    }
    const maxDay = Math.max(1, ...dayTotals);
    const userFirst = (ctx.session?.user?.full_name || "Janna P. Pa-iman").split(" ")[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">${escapeHtml(db.organization.name)}</div>
          <h1 class="page-title">${getGreeting()}, ${escapeHtml(userFirst)}</h1>
          <p class="page-subtitle">Unified overview of breeding, slaughter, dairy production, supplier restock, OTC POS &amp; online orders.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" id="dash-open-pos-btn">${Icons.pos} Open POS Terminal</button>
          <button class="btn btn-secondary" id="dash-add-product-btn">+ Add Product</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Revenue (7 days)</span>
            <span class="kpi-icon blue">${Icons.currency}</span>
          </div>
          <div class="kpi-value mono">${formatMoneyCompact(totalRevenue)}</div>
          <div class="kpi-meta up">${otcOrders.length} Counter POS · ${onlineOrders.length} Online orders</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Active Herd &amp; Flock</span>
            <span class="kpi-icon purple">${Icons.production}</span>
          </div>
          <div class="kpi-value mono">${totalHeads.toLocaleString()} <span style="font-size:13px;font-weight:500;color:var(--text-muted)">heads</span></div>
          <div class="kpi-meta up">${milkDaily}L milk/day · ${eggDaily} egg trays/day · ${readyHarvest} ready</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Sellable Inventory Value</span>
            <span class="kpi-icon green">${Icons.products}</span>
          </div>
          <div class="kpi-value mono">${formatMoneyCompact(inventoryValue)}</div>
          <div class="kpi-meta">${totalUnits.toLocaleString()} units · ${pendingPOs} open supplier POs</div>
        </div>

        <div class="kpi-card">
          <div class="kpi-top">
            <span class="kpi-label">Needs Attention</span>
            <span class="kpi-icon ${urgentCount ? "red" : "amber"}">${Icons.alert}</span>
          </div>
          <div class="kpi-value mono">${alerts.length}</div>
          <div class="kpi-meta ${urgentCount ? "danger" : "warn"}">${expiredBatches} expired · ${expiringBatches} expiring soon · ${urgentCount} urgent</div>
        </div>
      </div>

      <div class="dashboard-mid">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Sales performance</h3>
              <p class="card-subtitle">Combined Over-the-Counter POS &amp; Online Store revenue (7 days)</p>
            </div>
            <span class="badge badge-green mono">+${formatMoneyCompact(dayTotals[6] || 0)} today</span>
          </div>
          <div class="bar-chart">
            ${dayTotals
              .map((val, idx) => {
                const hPct = Math.max(8, Math.round((val / maxDay) * 100));
                return `
                  <div class="bar-col">
                    <span class="bar-tooltip">${val > 0 ? formatMoneyCompact(val) : "₱0"}</span>
                    <div class="bar-fill" style="height:${hPct}%" title="${dayLabels[idx]}: ${formatMoney(val)}"></div>
                    <span class="bar-label">${dayLabels[idx]}</span>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Inventory &amp; Expiration Health</h3>
              <p class="card-subtitle">Across ${db.cold_storage_zones.length} cold storage &amp; grading zones</p>
            </div>
            <a href="#inventory" data-nav="inventory" style="font-size:12.5px;font-weight:600;">View batches</a>
          </div>

          <div class="health-row">
            <div class="health-row-top">
              <span>Healthy stock</span>
              <span class="mono">${healthyCount} SKUs · ${healthyPct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill green" style="width:${healthyPct}%"></div></div>
          </div>

          <div class="health-row">
            <div class="health-row-top">
              <span>Low stock (below reorder)</span>
              <span class="mono">${lowCount} SKUs · ${lowPct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill amber" style="width:${lowPct}%"></div></div>
          </div>

          <div class="health-row">
            <div class="health-row-top">
              <span>Out of stock</span>
              <span class="mono">${outCount} SKUs · ${outPct}%</span>
            </div>
            <div class="progress-track"><div class="progress-fill red" style="width:${outPct}%"></div></div>
          </div>

          <hr style="border:none;border-top:1px solid var(--border);margin:18px 0 14px;" />
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;">
            <span style="color:var(--text-muted)">Breeding, slaughter &amp; dairy batches</span>
            <a href="#production" data-nav="production" style="font-weight:600;display:inline-flex;align-items:center;gap:4px;">${activeBatches.length} active lots ${Icons.arrowRight}</a>
          </div>
        </div>
      </div>

      <div class="dashboard-bot">
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Recent transactions</h3>
              <p class="card-subtitle">Over-the-Counter Cashier POS &amp; Online Customer Orders</p>
            </div>
            <a href="#sales" data-nav="sales" style="font-size:12.5px;font-weight:600;">View all</a>
          </div>
          <div>
            ${db.sales_orders
              .slice(0, 5)
              .map((o) => {
                const channelLabel =
                  o.order_channel === "over_the_counter"
                    ? `Counter POS · ${o.cashier_name}`
                    : o.fulfillment_type === "delivery"
                    ? "Online Delivery"
                    : "Online · Pick Up Later";
                return `
                  <div class="list-row">
                    <div>
                      <div style="font-weight:600;font-size:13.5px;"><span class="mono">${escapeHtml(o.invoice_number)}</span> · ${escapeHtml(o.customer_name)}</div>
                      <div style="font-size:12px;color:var(--text-muted);">${formatDateTime(o.sold_at)} · ${escapeHtml(channelLabel)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <strong class="mono" style="font-size:13.5px;">${formatMoney(o.total_amount)}</strong>
                      <span class="badge ${o.status === "Completed" ? "badge-green" : "badge-blue"}">${escapeHtml(o.status)}</span>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Alerts &amp; expiration watchlist</h3>
              <p class="card-subtitle">Prioritized meat, poultry, dairy &amp; herd actions</p>
            </div>
            <span class="badge ${urgentCount ? "badge-red" : "badge-amber"} mono">${urgentCount} urgent</span>
          </div>
          <div>
            ${
              alerts.length === 0
                ? `<p style="color:var(--text-muted);font-size:13px;">All cold storage batches, stock levels, and animal lots are healthy.</p>`
                : alerts
                    .slice(0, 4)
                    .map(
                      (a) => `
                  <div class="alert-tile" data-nav="${a.nav}">
                    <span class="badge ${a.severity === "urgent" ? "badge-red" : a.severity === "warning" ? "badge-amber" : "badge-blue"}">
                      ${a.severity === "urgent" ? "Urgent" : a.severity === "warning" ? "Soon" : "Info"}
                    </span>
                    <div style="min-width:0;">
                      <div style="font-weight:600;font-size:13px;">${escapeHtml(a.title)}</div>
                      <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.detail)}</div>
                    </div>
                  </div>
                `
                    )
                    .join("")
            }
          </div>
        </div>
      </div>

      <div class="quick-actions-bar">
        <span class="quick-actions-label">Quick Actions</span>
        <button class="btn btn-secondary btn-sm" data-nav="pos">Cashier POS Terminal</button>
        <button class="btn btn-secondary btn-sm" data-nav="storefront">Customer Online Store</button>
        <button class="btn btn-secondary btn-sm" data-nav="production">Log Slaughter / Milk / Cheese</button>
        <button class="btn btn-secondary btn-sm" data-nav="suppliers">Order from Suppliers</button>
      </div>
    `;

    container.querySelector("#dash-open-pos-btn").addEventListener("click", () => ctx.navigate("pos"));
    container.querySelector("#dash-add-product-btn").addEventListener("click", () => ctx.navigate("products", { openCreate: true }));
    container.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        ctx.navigate(el.getAttribute("data-nav"));
      });
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderDashboard = renderDashboard;
})(window);

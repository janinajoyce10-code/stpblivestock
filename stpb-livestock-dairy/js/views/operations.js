/**
 * Supporting Operational Views (v2 — Full CRUD Everywhere, Zero Emojis)
 * Sales & Orders (OTC vs Online Delivery/Pickup), Customers, Monitoring, Reports, Staff/Cashiers & Settings
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDateTime, openModal, closeModal, toast, downloadCsv, Icons } = STPB.UI;

  let salesChannelFilter = "all"; // all | over_the_counter | delivery | pickup_later

  // ==================== 1. SALES & ORDERS (FULL CRUD + CHANNEL MONITORING) ====================
  function renderSales(container, ctx) {
    const db = STPB.Repo.getState();

    const filtered = db.sales_orders.filter((o) => {
      if (salesChannelFilter === "all") return true;
      if (salesChannelFilter === "over_the_counter") return o.order_channel === "over_the_counter";
      if (salesChannelFilter === "delivery") return o.order_channel === "online" && o.fulfillment_type === "delivery";
      if (salesChannelFilter === "pickup_later") return o.order_channel === "online" && o.fulfillment_type === "pickup_later";
      return true;
    });

    const otcOrders = db.sales_orders.filter((o) => o.order_channel === "over_the_counter");
    const onlineDeliv = db.sales_orders.filter((o) => o.order_channel === "online" && o.fulfillment_type === "delivery");
    const onlinePickup = db.sales_orders.filter((o) => o.order_channel === "online" && o.fulfillment_type === "pickup_later");
    const totalSales = filtered.reduce((s, o) => s + Number(o.total_amount || 0), 0);

    // Cashier monitoring summary
    const cashierTotals = {};
    otcOrders.forEach((o) => {
      const name = o.cashier_name || "Counter Staff";
      if (!cashierTotals[name]) cashierTotals[name] = { count: 0, total: 0 };
      cashierTotals[name].count += 1;
      cashierTotals[name].total += Number(o.total_amount || 0);
    });

    function openEditOrderModal(order) {
      const ful = (db.order_fulfillments || []).find((f) => f.order_id === order.id);
      const isOnline = order.order_channel === "online";
      openModal({
        title: `Update Order — ${order.invoice_number}`,
        bodyHtml: `
          <form id="edit-order-form">
            <div style="margin-bottom:14px;padding:10px 12px;background:#f8fafc;border-radius:8px;font-size:12.5px;">
              <div><strong>Customer:</strong> ${escapeHtml(order.customer_name)}</div>
              <div><strong>Channel:</strong> ${order.order_channel === "over_the_counter" ? "Over-the-Counter POS" : order.fulfillment_type === "delivery" ? "Online Delivery" : "Online · Pick Up Later"}</div>
              ${order.delivery_address ? `<div><strong>Address:</strong> ${escapeHtml(order.delivery_address)}</div>` : ""}
              ${order.pickup_schedule ? `<div><strong>Pick-up Slot:</strong> ${escapeHtml(order.pickup_schedule)}</div>` : ""}
            </div>
            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Fulfillment / Order Status</label>
                <select class="form-control" name="status">
                  ${["Pending Verification", "Packing", "Ready for Pickup", "Out for Delivery", "Completed", "Cancelled"]
                    .map((st) => `<option value="${st}" ${order.status === st ? "selected" : ""}>${st}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Payment Status</label>
                <select class="form-control" name="payment_status">
                  ${["Paid", "Pending", "Partial"].map((ps) => `<option value="${ps}" ${order.payment_status === ps ? "selected" : ""}>${ps}</option>`).join("")}
                </select>
              </div>
            </div>
            ${
              isOnline
                ? `
              <div class="form-grid-2">
                <div class="form-group">
                  <label class="form-label">Driver / Cold-Dock Assignment</label>
                  <input class="form-control" name="driver_or_dock" value="${escapeHtml(ful ? ful.driver_or_dock : order.fulfillment_type === "pickup_later" ? "Cold Dock Counter #2" : "Cold-Van #1")}" />
                </div>
                <div class="form-group">
                  <label class="form-label">Dispatch / Handoff Stage</label>
                  <select class="form-control" name="dispatch_status">
                    ${["Scheduled", "Packing", "Dispatched", "Ready at Dock", "Delivered", "Picked Up", "Cancelled"]
                      .map((ds) => `<option value="${ds}" ${ful && ful.dispatch_status === ds ? "selected" : ""}>${ds}</option>`)
                      .join("")}
                  </select>
                </div>
              </div>
            `
                : ""
            }
            <div class="form-group" style="margin-bottom:0;"><label class="form-label">Dispatch / Counter Notes</label><input class="form-control" name="notes" value="${escapeHtml(order.notes || "")}" /></div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="edit-order-form" class="btn btn-primary">Save Order Update</button>`,
        onMount(modal) {
          modal.querySelector("#edit-order-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await STPB.Repo.updateSaleOrder(order.id, {
              status: fd.get("status"),
              payment_status: fd.get("payment_status"),
              notes: fd.get("notes"),
            });
            if (isOnline) {
              await STPB.Repo.saveOrderFulfillment(order.id, {
                driver_or_dock: fd.get("driver_or_dock"),
                dispatch_status: fd.get("dispatch_status"),
                notes: fd.get("notes"),
              });
            }
            closeModal();
            toast(`Updated ${order.invoice_number}.`, "success");
            renderSales(container, ctx);
          });
        },
      });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Sales · Cashier Monitoring · Online Fulfillment</div>
          <h1 class="page-title">Sales &amp; Orders Monitoring</h1>
          <p class="page-subtitle">Over-the-Counter POS is strictly counter orders; Online Delivery &amp; Pick-Up Later come from the Customer Portal.</p>
        </div>
        <div class="header-actions">
          ${STPB.Supabase.isLiveMode() ? `<button class="btn btn-secondary" id="sync-sales-btn">${Icons.database} Sync Live Orders</button>` : ""}
          <button class="btn btn-secondary" id="go-store-btn">${Icons.storefront} Online Customer Store</button>
          <button class="btn btn-primary" id="go-pos-btn">${Icons.pos} Open Cashier POS</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Over-the-Counter (Cashier)</span><span class="kpi-icon blue">${Icons.pos}</span></div><div class="kpi-value mono">${otcOrders.length}</div><div class="kpi-meta">${Object.keys(cashierTotals).length} active cashiers logged</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Online Delivery Orders</span><span class="kpi-icon purple">${Icons.suppliers}</span></div><div class="kpi-value mono">${onlineDeliv.length}</div><div class="kpi-meta">Online channel exclusive</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Online · Pick-Up Later</span><span class="kpi-icon amber">${Icons.bag}</span></div><div class="kpi-value mono">${onlinePickup.length}</div><div class="kpi-meta">Scheduled farm cold-dock pickup</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Filtered Sales Total</span><span class="kpi-icon green">${Icons.currency}</span></div><div class="kpi-value mono">${formatMoney(totalSales)}</div><div class="kpi-meta">${filtered.length} matching invoices</div></div>
      </div>

      <div class="toolbar">
        <div class="tabs" id="sales-channel-tabs">
          <button class="tab-btn ${salesChannelFilter === "all" ? "active" : ""}" data-ch="all">All Orders (${db.sales_orders.length})</button>
          <button class="tab-btn ${salesChannelFilter === "over_the_counter" ? "active" : ""}" data-ch="over_the_counter">Cashier OTC (${otcOrders.length})</button>
          <button class="tab-btn ${salesChannelFilter === "delivery" ? "active" : ""}" data-ch="delivery">Online Delivery (${onlineDeliv.length})</button>
          <button class="tab-btn ${salesChannelFilter === "pickup_later" ? "active" : ""}" data-ch="pickup_later">Online · Pick Up Later (${onlinePickup.length})</button>
        </div>
      </div>

      <div class="card" style="padding:0;overflow:hidden;margin-bottom:20px;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Invoice #</th><th>Channel &amp; Fulfillment</th><th>Customer &amp; Cashier</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${filtered
                .map((o) => {
                  const chBadge =
                    o.order_channel === "over_the_counter"
                      ? `<span class="badge badge-blue">Counter POS</span>`
                      : o.fulfillment_type === "delivery"
                      ? `<span class="badge badge-purple">Online Delivery</span>`
                      : `<span class="badge badge-amber">Pick Up Later</span>`;
                  const ful = o.order_channel === "online" ? (db.order_fulfillments || []).find((f) => f.order_id === o.id) : null;
                  return `
                    <tr>
                      <td class="mono"><strong>${escapeHtml(o.invoice_number)}</strong><div style="font-size:11px;color:var(--text-muted);">${formatDateTime(o.sold_at)}</div></td>
                      <td>
                        ${chBadge}
                        <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${escapeHtml(o.delivery_address || o.pickup_schedule || "Immediate counter")}</div>
                        ${ful ? `<div style="font-size:11px;color:var(--blue-700);margin-top:2px;">${escapeHtml(ful.dispatch_status)} · ${escapeHtml(ful.driver_or_dock)}</div>` : ""}
                      </td>
                      <td>
                        <strong>${escapeHtml(o.customer_name)}</strong>
                        <div style="font-size:11.5px;color:var(--text-muted);">Handled by: ${escapeHtml(o.cashier_name || "Staff")}</div>
                      </td>
                      <td style="font-size:12px;color:var(--text-secondary);">
                        ${(o.items || []).length ? o.items.map((i) => `${i.quantity}× ${escapeHtml(i.product_name)}`).join(", ") : "Standard order"}
                      </td>
                      <td class="mono"><strong>${formatMoney(o.total_amount)}</strong></td>
                      <td><span class="badge ${o.payment_status === "Paid" ? "badge-green" : "badge-amber"}">${escapeHtml(o.payment_status)}</span></td>
                      <td><span class="badge ${o.status === "Completed" ? "badge-green" : o.status === "Cancelled" ? "badge-red" : "badge-blue"}">${escapeHtml(o.status)}</span></td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button class="btn btn-secondary btn-sm" data-edit-ord="${o.id}">Update</button>
                          <button class="btn btn-danger btn-sm" data-del-ord="${o.id}">Void/Del</button>
                        </div>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Cashier OTC Shift Performance</h3><p class="card-subtitle">Over-the-counter volume per cashier</p></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Cashier / Staff</th><th>OTC Tickets</th><th>Total Collected</th></tr></thead>
            <tbody>
              ${Object.entries(cashierTotals)
                .map(([name, info]) => `<tr><td><strong>${escapeHtml(name)}</strong></td><td class="mono">${info.count}</td><td class="mono"><strong>${formatMoney(info.total)}</strong></td></tr>`)
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const syncSalesBtn = container.querySelector("#sync-sales-btn");
    if (syncSalesBtn) {
      syncSalesBtn.addEventListener("click", async () => {
        syncSalesBtn.disabled = true;
        const r = await STPB.Repo.syncFromSupabase();
        toast(r.message, r.ok ? "success" : "error");
        renderSales(container, ctx);
      });
    }
    container.querySelector("#go-pos-btn").addEventListener("click", () => ctx.navigate("pos"));
    container.querySelector("#go-store-btn").addEventListener("click", () => ctx.navigate("storefront"));

    container.querySelectorAll("#sales-channel-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        salesChannelFilter = b.getAttribute("data-ch");
        renderSales(container, ctx);
      });
    });
    container.querySelectorAll("[data-edit-ord]").forEach((b) => {
      b.addEventListener("click", () => {
        const ord = db.sales_orders.find((x) => x.id === b.getAttribute("data-edit-ord"));
        if (ord) openEditOrderModal(ord);
      });
    });
    container.querySelectorAll("[data-del-ord]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deleteSaleOrder(b.getAttribute("data-del-ord"), true);
        toast("Order voided & non-disposed batch stock restored.", "info");
        renderSales(container, ctx);
      });
    });
  }

  // ==================== 2. CUSTOMERS (FULL CRUD) ====================
  function renderCustomers(container, ctx) {
    const db = STPB.Repo.getState();

    function openCustomerModal(existing = null) {
      const c = existing || { name: "", customer_type: "Wholesale", contact_person: "", phone: "", email: "", address: "" };
      openModal({
        title: existing ? `Edit Customer — ${c.name}` : "Add Customer / Buyer",
        bodyHtml: `
          <form id="cust-form">
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Business / Buyer Name *</label><input class="form-control" name="name" value="${escapeHtml(c.name)}" required /></div>
              <div class="form-group"><label class="form-label">Type</label>
                <select class="form-control" name="customer_type">
                  ${["Wholesale", "Restaurant", "Supermarket", "Distributor", "Retail", "Online Buyer"].map((t) => `<option value="${t}" ${c.customer_type === t ? "selected" : ""}>${t}</option>`).join("")}
                </select>
              </div>
            </div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Contact Person</label><input class="form-control" name="contact_person" value="${escapeHtml(c.contact_person)}" /></div>
              <div class="form-group"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(c.phone)}" /></div>
            </div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Email</label><input class="form-control" type="email" name="email" value="${escapeHtml(c.email)}" /></div>
              <div class="form-group"><label class="form-label">Portal Password</label><input class="form-control" type="text" name="password" value="${escapeHtml(c.password || "Customer@2026")}" /></div>
            </div>
            <div class="form-group" style="margin-bottom:0;"><label class="form-label">Delivery Address</label><input class="form-control" name="address" value="${escapeHtml(c.address)}" /></div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="cust-form" class="btn btn-primary">${existing ? "Update Customer" : "Save Customer"}</button>`,
        onMount(modal) {
          modal.querySelector("#cust-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = { id: existing ? c.id : undefined };
            fd.forEach((v, k) => (payload[k] = v));
            await STPB.Repo.saveCustomer(payload);
            closeModal();
            toast(`Saved customer ${payload.name}.`, "success");
            renderCustomers(container, ctx);
          });
        },
      });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Accounts &amp; Buyers</div>
          <h1 class="page-title">Customers</h1>
          <p class="page-subtitle">Wholesale meat dealers, restaurants, supermarkets, dairy distributors &amp; online buyers.</p>
        </div>
        <div class="header-actions"><button class="btn btn-primary" id="btn-add-cust">+ Add Customer</button></div>
      </div>

      <div class="card" style="padding:0;overflow:hidden;">
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Customer</th><th>Type</th><th>Contact</th><th>Phone / Email</th><th>Address</th><th>Actions</th></tr></thead>
            <tbody>
              ${db.customers
                .map(
                  (c) => `
                <tr>
                  <td><strong>${escapeHtml(c.name)}</strong></td>
                  <td><span class="badge badge-blue">${escapeHtml(c.customer_type)}</span></td>
                  <td>${escapeHtml(c.contact_person || "—")}</td>
                  <td><div>${escapeHtml(c.phone)}</div><div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(c.email)}</div></td>
                  <td style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(c.address)}</td>
                  <td>
                    <div style="display:flex;gap:6px;">
                      <button class="btn btn-secondary btn-sm" data-edit-cust="${c.id}">Edit</button>
                      <button class="btn btn-danger btn-sm" data-del-cust="${c.id}">Delete</button>
                    </div>
                  </td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector("#btn-add-cust").addEventListener("click", () => openCustomerModal());
    container.querySelectorAll("[data-edit-cust]").forEach((b) => {
      b.addEventListener("click", () => {
        const cust = db.customers.find((x) => x.id === b.getAttribute("data-edit-cust"));
        if (cust) openCustomerModal(cust);
      });
    });
    container.querySelectorAll("[data-del-cust]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deleteCustomer(b.getAttribute("data-del-cust"));
        toast("Customer deleted.", "info");
        renderCustomers(container, ctx);
      });
    });
  }

  // ==================== 3. MONITORING (FULL CRUD COLD ZONES + ALERTS) ====================
  function renderMonitoring(container, ctx) {
    const db = STPB.Repo.getState();
    const alerts = STPB.Repo.getAlerts();

    function openZoneModal(existing = null) {
      const z = existing || { zone_name: "", target_temp_c: 2.0, current_temp_c: 2.0, humidity_pct: 80 };
      openModal({
        title: existing ? `Edit Zone — ${z.zone_name}` : "Add Cold Storage / Farm Zone",
        bodyHtml: `
          <form id="zone-form">
            <div class="form-group"><label class="form-label">Zone Name *</label><input class="form-control" name="zone_name" value="${escapeHtml(z.zone_name)}" required /></div>
            <div class="form-grid-3">
              <div class="form-group"><label class="form-label">Target Temp (°C)</label><input class="form-control mono" type="number" step="0.1" name="target_temp_c" value="${z.target_temp_c}" required /></div>
              <div class="form-group"><label class="form-label">Current Temp (°C)</label><input class="form-control mono" type="number" step="0.1" name="current_temp_c" value="${z.current_temp_c}" required /></div>
              <div class="form-group"><label class="form-label">Humidity (%)</label><input class="form-control mono" type="number" step="1" name="humidity_pct" value="${z.humidity_pct}" required /></div>
            </div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="zone-form" class="btn btn-primary">${existing ? "Update Zone" : "Add Zone"}</button>`,
        onMount(modal) {
          modal.querySelector("#zone-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            await STPB.Repo.saveColdZone({
              id: existing ? z.id : undefined,
              zone_name: fd.get("zone_name"),
              target_temp_c: fd.get("target_temp_c"),
              current_temp_c: fd.get("current_temp_c"),
              humidity_pct: fd.get("humidity_pct"),
            });
            closeModal();
            toast("Cold storage zone saved.", "success");
            renderMonitoring(container, ctx);
          });
        },
      });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Cold-Chain &amp; Biosecurity</div>
          <h1 class="page-title">Monitoring &amp; Alerts</h1>
          <p class="page-subtitle">Manage chiller temperatures for meat, poultry &amp; dairy plus prioritized operational alerts.</p>
        </div>
        <div class="header-actions"><button class="btn btn-primary" id="btn-add-zone">+ Add Cold Zone</button></div>
      </div>

      <div class="product-grid" style="margin-bottom:22px;">
        ${db.cold_storage_zones
          .map((z) => {
            const bClass = z.status === "optimal" ? "badge-green" : z.status === "warning" ? "badge-amber" : "badge-red";
            return `
              <div class="card">
                <div class="card-header">
                  <strong>${escapeHtml(z.zone_name)}</strong>
                  <span class="badge ${bClass}">${escapeHtml(z.status.toUpperCase())}</span>
                </div>
                <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px;">
                  <div class="mono" style="font-size:28px;font-weight:700;">${z.current_temp_c}°C</div>
                  <div class="mono" style="font-size:11.5px;color:var(--text-muted);">Target ${z.target_temp_c}°C · RH ${z.humidity_pct}%</div>
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  <input type="number" step="0.1" class="form-control mono temp-input" data-zone="${z.id}" value="${z.current_temp_c}" style="max-width:92px;" />
                  <button class="btn btn-secondary btn-sm update-temp-btn" data-zone="${z.id}">Log Temp</button>
                  <button class="btn btn-secondary btn-sm edit-zone-btn" data-zone="${z.id}">Edit</button>
                  <button class="btn btn-danger btn-sm del-zone-btn" data-zone="${z.id}">Delete</button>
                </div>
              </div>
            `;
          })
          .join("")}
      </div>

      <div class="card" style="margin-bottom:22px;">
        <div class="card-header">
          <div><h3 class="card-title">Cold-Chain Temperature &amp; Humidity History (${(db.cold_chain_logs || []).length})</h3><p class="card-subtitle">Audit log recorded every time a zone temperature is logged or calibrated</p></div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Timestamp</th><th>Cold Zone</th><th>Temp (°C)</th><th>Humidity</th><th>Status</th><th>Logged By</th><th>Notes</th></tr></thead>
            <tbody>
              ${(db.cold_chain_logs || [])
                .slice(0, 15)
                .map(
                  (cl) => `
                <tr>
                  <td style="font-size:12px;">${formatDateTime(cl.recorded_at)}</td>
                  <td><strong>${escapeHtml(cl.zone_name)}</strong></td>
                  <td class="mono"><strong>${cl.recorded_temp_c}°C</strong></td>
                  <td class="mono">${cl.humidity_pct}%</td>
                  <td><span class="badge ${cl.status === "optimal" ? "badge-green" : cl.status === "warning" ? "badge-amber" : "badge-red"}">${escapeHtml(cl.status.toUpperCase())}</span></td>
                  <td style="font-size:12px;">${escapeHtml(cl.recorded_by || "Staff")}</td>
                  <td style="font-size:12px;color:var(--text-muted);">${escapeHtml(cl.notes || "—")}</td>
                </tr>
              `
                )
                .join("") || `<tr><td colspan="7" style="text-align:center;padding:20px;color:var(--text-muted);">No temperature history logged yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div><h3 class="card-title">Active Operational Alerts (${alerts.length})</h3><p class="card-subtitle">Click any alert to jump directly to the module</p></div>
        </div>
        ${
          alerts.length === 0
            ? `<p style="color:var(--text-muted);">No active alerts.</p>`
            : alerts
                .map(
                  (a) => `
              <div class="alert-tile" data-jump="${a.nav}">
                <span class="badge ${a.severity === "urgent" ? "badge-red" : a.severity === "warning" ? "badge-amber" : "badge-blue"}">${a.severity.toUpperCase()}</span>
                <div><div style="font-weight:600;">${escapeHtml(a.title)}</div><div style="font-size:12px;color:var(--text-muted);">${escapeHtml(a.detail)}</div></div>
              </div>
            `
                )
                .join("")
        }
      </div>
    `;

    container.querySelector("#btn-add-zone").addEventListener("click", () => openZoneModal());
    container.querySelectorAll(".update-temp-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const zid = btn.getAttribute("data-zone");
        const val = container.querySelector(`.temp-input[data-zone="${zid}"]`).value;
        await STPB.Repo.updateColdZone(zid, val);
        toast("Updated cold-storage temperature reading.", "success");
        renderMonitoring(container, ctx);
      });
    });
    container.querySelectorAll(".edit-zone-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const z = db.cold_storage_zones.find((x) => x.id === btn.getAttribute("data-zone"));
        if (z) openZoneModal(z);
      });
    });
    container.querySelectorAll(".del-zone-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await STPB.Repo.deleteColdZone(btn.getAttribute("data-zone"));
        toast("Zone deleted.", "info");
        renderMonitoring(container, ctx);
      });
    });
    container.querySelectorAll("[data-jump]").forEach((el) => {
      el.addEventListener("click", () => ctx.navigate(el.getAttribute("data-jump")));
    });
  }

  // ==================== 4. REPORTS ====================
  function renderReports(container) {
    const db = STPB.Repo.getState();
    const catStockVal = { meat: 0, poultry: 0, dairy: 0 };

    db.products.filter((p) => !p.is_archived).forEach((p) => {
      const sum = STPB.Repo.getProductStockSummary(p.id);
      catStockVal[p.category] += sum.sellableQty * Number(p.unit_price || 0);
    });

    const otcTotal = db.sales_orders.filter((o) => o.order_channel === "over_the_counter").reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const onlineTotal = db.sales_orders.filter((o) => o.order_channel === "online").reduce((s, o) => s + Number(o.total_amount || 0), 0);
    const expiredBatches = db.product_batches.filter((b) => b.status === "expired" || b.status === "disposed");

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Analytics &amp; Exports</div>
          <h1 class="page-title">Farm, POS &amp; Expiration Reports</h1>
          <p class="page-subtitle">Export CSV ledgers for Products, Expiration Lots, Production &amp; Sales Channels.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" id="exp-products-csv">Export Products CSV</button>
          <button class="btn btn-secondary" id="exp-batches-csv">Export Expiration CSV</button>
          <button class="btn btn-secondary" id="exp-sales-csv">Export Sales CSV</button>
          <button class="btn btn-primary" id="exp-animals-csv">Export Production CSV</button>
        </div>
      </div>

      <div class="dashboard-mid">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:14px;">Inventory Value by Category</h3>
          ${["meat", "poultry", "dairy"]
            .map((cat) => {
              const total = catStockVal.meat + catStockVal.poultry + catStockVal.dairy || 1;
              const pct = Math.round((catStockVal[cat] / total) * 100);
              return `
                <div class="health-row">
                  <div class="health-row-top">
                    <span style="text-transform:capitalize;">${cat}</span>
                    <strong class="mono">${formatMoney(catStockVal[cat])} (${pct}%)</strong>
                  </div>
                  <div class="progress-track"><div class="progress-fill ${cat === "meat" ? "red" : cat === "poultry" ? "amber" : "blue"}" style="width:${pct}%"></div></div>
                </div>
              `;
            })
            .join("")}
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:14px;">Channel &amp; Expiration Summary</h3>
          <div class="list-row"><span>Over-the-Counter POS Revenue</span><strong class="mono">${formatMoney(otcTotal)}</strong></div>
          <div class="list-row"><span>Online Store Revenue (Delivery &amp; Pick Up)</span><strong class="mono">${formatMoney(onlineTotal)}</strong></div>
          <div class="list-row"><span>Expired / Disposed Lots</span><strong class="mono">${expiredBatches.length} batches</strong></div>
          <div class="list-row"><span>Supplier Purchase Orders</span><strong class="mono">${db.purchase_orders.length} POs</strong></div>
        </div>
      </div>
    `;

    container.querySelector("#exp-products-csv").addEventListener("click", () => {
      const rows = [["SKU", "Name", "Category", "Unit", "Selling Price", "Sellable Stock", "Archived"]];
      db.products.forEach((p) => {
        const s = STPB.Repo.getProductStockSummary(p.id);
        rows.push([p.sku, p.name, p.category, p.unit, p.unit_price, s.sellableQty, p.is_archived ? "Yes" : "No"]);
      });
      downloadCsv("stpb-products.csv", rows);
      toast("Downloaded stpb-products.csv", "success");
    });
    container.querySelector("#exp-batches-csv").addEventListener("click", () => {
      const rows = [["Batch Code", "Product", "Origin", "Produced", "Expiration", "Remaining Qty", "Status", "Zone"]];
      db.product_batches.forEach((b) => {
        const p = db.products.find((x) => x.id === b.product_id);
        rows.push([b.batch_code, p ? p.name : "", b.origin_label || "", b.production_date, b.expiration_date, b.remaining_qty, b.status, b.storage_zone]);
      });
      downloadCsv("stpb-expiration-batches.csv", rows);
      toast("Downloaded stpb-expiration-batches.csv", "success");
    });
    container.querySelector("#exp-sales-csv").addEventListener("click", () => {
      const rows = [["Invoice", "Channel", "Fulfillment", "Customer", "Cashier", "Total", "Payment", "Status"]];
      db.sales_orders.forEach((o) => {
        rows.push([o.invoice_number, o.order_channel, o.fulfillment_type, o.customer_name, o.cashier_name, o.total_amount, o.payment_status, o.status]);
      });
      downloadCsv("stpb-sales.csv", rows);
      toast("Downloaded stpb-sales.csv", "success");
    });
    container.querySelector("#exp-animals-csv").addEventListener("click", () => {
      const rows = [["Batch Code", "Name", "Species", "Stage", "Headcount", "Avg Weight (kg)", "Daily Yield", "Health"]];
      db.animal_batches.forEach((a) => {
        rows.push([a.batch_code, a.name, a.species, a.stage, a.headcount, a.avg_weight_kg, `${a.daily_yield_qty} ${a.daily_yield_unit}`, a.health_status]);
      });
      downloadCsv("stpb-animal-production.csv", rows);
      toast("Downloaded stpb-animal-production.csv", "success");
    });
  }

  // ==================== 5. STAFF & CASHIERS (FULL CRUD) ====================
  function renderStaff(container) {
    const db = STPB.Repo.getState();

    function openStaffModal(existing = null) {
      const s = existing || { full_name: "", role: "Cashier", email: "", phone: "", pos_pin: "2003", status: "active" };
      openModal({
        title: existing ? `Edit Staff / Cashier — ${s.full_name}` : "Add Farm Staff or POS Cashier",
        bodyHtml: `
          <form id="staff-form">
            <div class="form-group"><label class="form-label">Full Name *</label><input class="form-control" name="full_name" value="${escapeHtml(s.full_name)}" required /></div>
            <div class="form-grid-3">
              <div class="form-group"><label class="form-label">Role *</label>
                <select class="form-control" name="role">
                  ${["Cashier", "Organization Admin", "Farm Manager", "Veterinary Tech", "Cold-Chain Officer"]
                    .map((r) => `<option value="${r}" ${s.role === r ? "selected" : ""}>${r}</option>`)
                    .join("")}
                </select>
              </div>
              <div class="form-group"><label class="form-label">POS PIN</label><input class="form-control mono" name="pos_pin" value="${escapeHtml(s.pos_pin || "2000")}" maxlength="6" /></div>
              <div class="form-group"><label class="form-label">Account Status</label>
                <select class="form-control" name="status">
                  <option value="active" ${s.status === "active" ? "selected" : ""}>Active</option>
                  <option value="inactive" ${s.status === "inactive" ? "selected" : ""}>Inactive</option>
                </select>
              </div>
            </div>
            <div class="form-grid-3">
              <div class="form-group" style="margin-bottom:0;"><label class="form-label">Work Email *</label><input class="form-control" type="email" name="email" value="${escapeHtml(s.email)}" required /></div>
              <div class="form-group" style="margin-bottom:0;"><label class="form-label">Login Password *</label><input class="form-control" type="text" name="password" value="${escapeHtml(s.password || "Staff@2026")}" required /></div>
              <div class="form-group" style="margin-bottom:0;"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(s.phone || "")}" /></div>
            </div>
          </form>
        `,
        footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="staff-form" class="btn btn-primary">${existing ? "Update Member" : "Save Member"}</button>`,
        onMount(modal) {
          modal.querySelector("#staff-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            const payload = { id: existing ? s.id : undefined, avatar_url: existing ? s.avatar_url : "" };
            fd.forEach((v, k) => (payload[k] = v));
            await STPB.Repo.saveStaffMember(payload);
            closeModal();
            toast(existing ? `Updated ${payload.full_name}.` : `Added ${payload.full_name} to S.T.P.B team.`, "success");
            renderStaff(container);
          });
        },
      });
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Team · Cashiers · Access Control</div>
          <h1 class="page-title">Staff &amp; Cashiers</h1>
          <p class="page-subtitle">Manage Organization Admin, OTC POS Cashiers, Farm Managers, Cold-Chain Officers &amp; Veterinary Staff.</p>
        </div>
        <div class="header-actions"><button class="btn btn-primary" id="btn-invite-staff">+ Add Staff / Cashier</button></div>
      </div>

      <div class="product-grid">
        ${db.staff
          .map(
            (s) => `
          <div class="card" style="display:flex;flex-direction:column;gap:14px;">
            <div style="display:flex;align-items:center;gap:14px;">
              ${
                s.avatar_url
                  ? `<img src="${escapeHtml(s.avatar_url)}" alt="${escapeHtml(s.full_name)}" style="width:54px;height:54px;border-radius:50%;object-fit:cover;border:2px solid var(--blue-100);" />`
                  : `<div style="width:54px;height:54px;border-radius:50%;background:var(--blue-100);color:var(--blue-700);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:17px;">${escapeHtml(s.full_name.slice(0, 2).toUpperCase())}</div>`
              }
              <div style="min-width:0;flex:1;">
                <div style="font-weight:700;font-size:15px;">${escapeHtml(s.full_name)}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0;">
                  <span class="badge ${s.role === "Organization Admin" ? "badge-blue" : s.role === "Cashier" ? "badge-green" : "badge-gray"}">${escapeHtml(s.role)}</span>
                  <span class="badge ${s.status === "active" ? "badge-green" : "badge-red"}">${escapeHtml(s.status)}</span>
                </div>
                <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(s.email)}</div>
                <div class="mono" style="font-size:11.5px;color:var(--text-muted);">POS PIN: ${escapeHtml(s.pos_pin || "—")} · ${escapeHtml(s.phone || "")}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;border-top:1px solid #f1f5f9;padding-top:10px;">
              <button class="btn btn-secondary btn-sm" data-edit-st="${s.id}">Edit</button>
              ${s.id !== STPB.Config.ADMIN_PROFILE.id ? `<button class="btn btn-danger btn-sm" data-del-st="${s.id}">Delete</button>` : `<span class="badge badge-gray" style="margin-left:auto;">Primary Admin</span>`}
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;

    container.querySelector("#btn-invite-staff").addEventListener("click", () => openStaffModal());
    container.querySelectorAll("[data-edit-st]").forEach((b) => {
      b.addEventListener("click", () => {
        const st = db.staff.find((x) => x.id === b.getAttribute("data-edit-st"));
        if (st) openStaffModal(st);
      });
    });
    container.querySelectorAll("[data-del-st]").forEach((b) => {
      b.addEventListener("click", async () => {
        const res = await STPB.Repo.deleteStaffMember(b.getAttribute("data-del-st"));
        if (!res.ok) toast(res.message, "error");
        else {
          toast("Staff member deleted.", "info");
          renderStaff(container);
        }
      });
    });
  }

  // ==================== 6. SETTINGS & SUPABASE CONNECTOR ====================
  function renderSettings(container, ctx) {
    const db = STPB.Repo.getState();
    const cfg = STPB.Config.loadSupabaseConfig();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Workspace &amp; Database Integration</div>
          <h1 class="page-title">Settings &amp; Supabase Connector</h1>
          <p class="page-subtitle">Configure farm thresholds or connect your live Supabase PostgreSQL project &amp; Storage bucket anytime.</p>
        </div>
      </div>

      <div class="dashboard-bot">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:14px;">Supabase Live Database Integration</h3>
          <p style="font-size:13px;color:var(--text-secondary);margin-top:0;">
            Current Storage Engine: <strong>${cfg.mode === "supabase" ? "Live Supabase PostgreSQL" : "Local Browser Storage"}</strong>.
            Run <code>supabase/schema.sql</code> in your Supabase SQL Editor first, then enter your Project URL and Anon Key below.
          </p>

          <form id="supabase-cfg-form">
            <div class="form-group"><label class="form-label">Supabase Project URL</label><input class="form-control mono" name="url" id="sb-url" value="${escapeHtml(cfg.url)}" placeholder="https://your-project-ref.supabase.co" /></div>
            <div class="form-group"><label class="form-label">Supabase Anon Public Key</label><input class="form-control mono" name="anonKey" id="sb-key" value="${escapeHtml(cfg.anonKey)}" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." /></div>
            <div class="form-grid-2">
              <div class="form-group"><label class="form-label">Storage Bucket Name</label><input class="form-control mono" name="storageBucket" value="${escapeHtml(cfg.storageBucket)}" /></div>
              <div class="form-group"><label class="form-label">Data Mode</label>
                <select class="form-control" name="mode">
                  <option value="local" ${cfg.mode === "local" ? "selected" : ""}>Local Browser Storage</option>
                  <option value="supabase" ${cfg.mode === "supabase" ? "selected" : ""}>Live Supabase Sync</option>
                </select>
              </div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary" id="test-sb-btn">Test Connection</button>
              <button type="submit" class="btn btn-primary">Save Integration Settings</button>
              <button type="button" class="btn btn-secondary" id="push-sb-btn">Push Workspace to Supabase</button>
              <button type="button" class="btn btn-secondary" id="sync-sb-btn">Pull from Supabase</button>
            </div>
          </form>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:14px;">Farm &amp; Expiration Thresholds</h3>
          <form id="farm-settings-form">
            <div class="form-group"><label class="form-label">Organization Name</label><input class="form-control" name="farm_name" value="${escapeHtml(db.organization.name)}" /></div>
            <div class="form-group"><label class="form-label">Farm Location</label><input class="form-control" name="farm_location" value="${escapeHtml(db.organization.farm_location || "")}" /></div>
            <div class="form-group">
              <label class="form-label">Expiring-Soon Warning Window (Days)</label>
              <input class="form-control mono" type="number" min="1" max="30" name="expiry_warning_days" value="${db.organization.expiry_warning_days || 3}" />
              <div class="form-hint">Batches within this many days of expiration turn amber across Dashboard, Inventory &amp; POS.</div>
            </div>
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button type="submit" class="btn btn-primary">Save Farm Settings</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card" style="margin-top:20px;">
        <div class="card-header">
          <div>
            <h3 class="card-title">Normalized PostgreSQL Tables (v3 · Non-Destructive)</h3>
            <p class="card-subtitle">Run <code>supabase/upgrade_preserve_data.sql</code> on existing databases so zero existing data is lost.</p>
          </div>
          <span class="badge badge-green">19 Normalized Tables</span>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px;font-size:12.5px;">
          ${[
            ["organizations", 1],
            ["profiles", (db.staff || []).length],
            ["products", (db.products || []).length],
            ["product_batches", (db.product_batches || []).length],
            ["inventory_movements", (db.inventory_movements || []).length],
            ["animal_batches", (db.animal_batches || []).length],
            ["production_logs", (db.production_logs || []).length],
            ["breeding_records", (db.breeding_records || []).length],
            ["animal_health_records", (db.animal_health_records || []).length],
            ["suppliers", (db.suppliers || []).length],
            ["purchase_orders", (db.purchase_orders || []).length],
            ["purchase_order_items", (db.purchase_order_items || []).length],
            ["customers", (db.customers || []).length],
            ["sales_orders", (db.sales_orders || []).length],
            ["sales_order_items", (db.sales_orders || []).reduce((s, o) => s + (o.items ? o.items.length : 0), 0)],
            ["order_fulfillments", (db.order_fulfillments || []).length],
            ["cold_storage_zones", (db.cold_storage_zones || []).length],
            ["cold_chain_logs", (db.cold_chain_logs || []).length],
            ["pos_shifts", (db.pos_shifts || []).length],
          ]
            .map(([tbl, cnt]) => `<div class="list-row" style="padding:8px 10px;border:1px solid var(--border);border-radius:8px;"><span class="mono">${tbl}</span><strong>${cnt}</strong></div>`)
            .join("")}
        </div>
      </div>
    `;

    container.querySelector("#test-sb-btn").addEventListener("click", async () => {
      const url = container.querySelector("#sb-url").value;
      const key = container.querySelector("#sb-key").value;
      if (!url || !key) {
        toast("Enter both Supabase URL and Anon Key first.", "error");
        return;
      }
      const res = await STPB.Supabase.testConnection(url, key);
      toast(res.message, res.ok ? "success" : "error");
    });

    container.querySelector("#supabase-cfg-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      STPB.Config.saveSupabaseConfig({
        url: fd.get("url"),
        anonKey: fd.get("anonKey"),
        storageBucket: fd.get("storageBucket"),
        mode: fd.get("mode"),
      });
      toast("Saved Supabase configuration.", "success");
      ctx.refreshShell();
    });

    container.querySelector("#push-sb-btn").addEventListener("click", async () => {
      const res = await STPB.Repo.pushWorkspaceToSupabase();
      toast(res.message, res.ok ? "success" : "error");
    });

    container.querySelector("#sync-sb-btn").addEventListener("click", async () => {
      const res = await STPB.Repo.syncFromSupabase();
      toast(res.message, res.ok ? "success" : "error");
      if (res.ok) renderSettings(container, ctx);
    });

    container.querySelector("#farm-settings-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      await STPB.Repo.updateSettings({
        farm_name: fd.get("farm_name"),
        farm_location: fd.get("farm_location"),
        expiry_warning_days: fd.get("expiry_warning_days"),
      });
      toast("Farm settings updated.", "success");
      ctx.refreshShell();
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderSales = renderSales;
  STPB.Views.renderCustomers = renderCustomers;
  STPB.Views.renderMonitoring = renderMonitoring;
  STPB.Views.renderReports = renderReports;
  STPB.Views.renderStaff = renderStaff;
  STPB.Views.renderSettings = renderSettings;
})(window);

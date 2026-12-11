/**
 * Customer Online Order Storefront — Connected Live to Sales & FEFO Inventory
 * Supports Online Delivery (only accessible via Online Orders) AND Pick-Up Later.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDate, formatDateTime, toast, Icons } = STPB.UI;

  let storeCat = "all";
  let storeCart = [];
  let fulfillmentMode = "delivery"; // 'delivery' | 'pickup_later'

  function renderStorefront(container, ctx) {
    const db = STPB.Repo.getState();
    const products = db.products
      .filter((p) => !p.is_archived)
      .filter((p) => storeCat === "all" || p.category === storeCat)
      .sort((a, b) => {
        const qa = STPB.Repo.getProductStockSummary(a.id).sellableQty > 0 ? 1 : 0;
        const qb = STPB.Repo.getProductStockSummary(b.id).sellableQty > 0 ? 1 : 0;
        return qb - qa;
      });

    const cartItems = storeCart
      .map((c) => {
        const product = db.products.find((p) => p.id === c.product_id && !p.is_archived);
        if (!product) return null;
        const sum = STPB.Repo.getProductStockSummary(product.id);
        const unitPrice = sum.effectivePrice || Number(product.unit_price);
        return { product, sum, qty: c.qty, unitPrice };
      })
      .filter(Boolean);

    const subtotal = cartItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const deliveryFee = fulfillmentMode === "delivery" && cartItems.length > 0 ? 150 : 0;
    const grandTotal = subtotal + deliveryFee;
    const signedUser = ctx.session?.user;
    const isCustomerUser = signedUser?.role === "Customer";
    const onlineOrders = db.sales_orders
      .filter((o) => o.order_channel === "online" && (!isCustomerUser || o.customer_id === signedUser.customer_id || o.customer_name === signedUser.business_name || o.customer_name === signedUser.full_name))
      .slice(0, 6);
    const defaultPickup = `${STPB.Seed.isoDateOffset(0)} 15:00`;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Customer Online Storefront</div>
          <h1 class="page-title">Order Fresh Farm Products Online</h1>
          <p class="page-subtitle">Direct from S.T.P.B cold storage. Choose <strong>Online Delivery</strong> to your door or <strong>Pick Up Later</strong> at the farm store.</p>
        </div>
      </div>

      <div class="pos-layout" style="margin-bottom:26px;">
        <div>
          <div class="toolbar">
            <div class="tabs" id="store-cat-tabs">
              <button class="tab-btn ${storeCat === "all" ? "active" : ""}" data-cat="all">All Fresh Stock</button>
              <button class="tab-btn ${storeCat === "meat" ? "active" : ""}" data-cat="meat">Fresh Meat</button>
              <button class="tab-btn ${storeCat === "poultry" ? "active" : ""}" data-cat="poultry">Poultry &amp; Eggs</button>
              <button class="tab-btn ${storeCat === "dairy" ? "active" : ""}" data-cat="dairy">Milk &amp; Cheese</button>
            </div>
          </div>

          <div class="pos-catalog-grid">
            ${
              products.length === 0
                ? `
                  <div class="card" style="grid-column:1 / -1;text-align:center;padding:36px 20px;">
                    <h3 style="margin:0 0 8px;">No products loaded for this category yet</h3>
                    <p style="margin:0 0 16px;color:var(--text-muted);font-size:13.5px;">
                      If you connected Supabase, make sure <code>supabase/seed.sql</code> has been run and Customer RLS policies are active.
                    </p>
                    <button type="button" class="btn btn-primary btn-sm" id="store-sync-btn">Refresh Catalog from Database</button>
                  </div>
                `
                : products
                    .map((p) => {
                      const sum = STPB.Repo.getProductStockSummary(p.id);
                      const price = sum.effectivePrice || p.unit_price;
                      const inStock = sum.sellableQty > 0;
                      return `
                        <div class="pos-tile" style="${inStock ? "" : "opacity:0.72;"}">
                          <div class="pos-tile-img">
                            <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />
                            <span class="product-cat-pill">${escapeHtml(p.category)}</span>
                            <div class="product-expiry-pill">
                              ${
                                inStock
                                  ? `<span class="badge ${sum.expiringSoonQty > 0 ? "badge-amber" : "badge-green"}">Best by ${formatDate(sum.nextExpiry)}</span>`
                                  : `<span class="badge badge-red">Out of Stock</span>`
                              }
                            </div>
                          </div>
                          <div class="pos-tile-body">
                            <span class="origin-pill">${escapeHtml(sum.originLabel)}</span>
                            <div style="font-weight:700;font-size:13.5px;">${escapeHtml(p.name)}</div>
                            <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(p.description)}</div>
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:8px;">
                              <div>
                                <strong class="mono">${formatMoney(price)}</strong>
                                <span style="font-size:11px;color:var(--text-muted);">/${escapeHtml(p.unit)}</span>
                              </div>
                              ${
                                inStock
                                  ? `<button class="btn btn-primary btn-sm store-add-btn" data-pid="${p.id}">+ Cart</button>`
                                  : `<button class="btn btn-secondary btn-sm" disabled>Unavailable</button>`
                              }
                            </div>
                          </div>
                        </div>
                      `;
                    })
                    .join("")
            }
          </div>
        </div>

        <aside class="pos-cart-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <h3 style="margin:0;font-size:16px;display:flex;align-items:center;gap:8px;">${Icons.bag} Online Order Basket</h3>
            ${cartItems.length ? `<button class="btn btn-secondary btn-sm" id="store-clear-btn">Clear</button>` : ""}
          </div>

          <div style="margin-bottom:14px;">
            <label class="form-label">Fulfillment Method</label>
            <div class="tabs" style="width:100%;display:grid;grid-template-columns:1fr 1fr;" id="fulfillment-tabs">
              <button type="button" class="tab-btn ${fulfillmentMode === "delivery" ? "active" : ""}" data-fmode="delivery">Online Delivery</button>
              <button type="button" class="tab-btn ${fulfillmentMode === "pickup_later" ? "active" : ""}" data-fmode="pickup_later">Pick Up Later</button>
            </div>
          </div>

          <div style="max-height:220px;overflow-y:auto;margin-bottom:14px;">
            ${
              cartItems.length === 0
                ? `<div style="padding:24px 12px;text-align:center;color:var(--text-muted);border:1px dashed var(--border);border-radius:10px;">Your basket is empty. Add fresh farm cuts, eggs, or dairy items.</div>`
                : cartItems
                    .map(
                      (it) => `
                  <div class="cart-item-row">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:600;font-size:13px;">${escapeHtml(it.product.name)}</div>
                      <div class="mono" style="font-size:11.5px;color:var(--text-muted);">${formatMoney(it.unitPrice)} × ${it.qty} ${escapeHtml(it.product.unit)}</div>
                    </div>
                    <div class="qty-stepper">
                      <button type="button" class="st-dec" data-pid="${it.product.id}">-</button>
                      <input type="number" step="1" min="1" max="${it.sum.sellableQty}" value="${it.qty}" class="st-qty" data-pid="${it.product.id}" />
                      <button type="button" class="st-inc" data-pid="${it.product.id}">+</button>
                    </div>
                  </div>
                `
                    )
                    .join("")
            }
          </div>

          <form id="store-checkout-form">
            <div class="form-group">
              <label class="form-label">Customer / Business Name *</label>
              <input class="form-control" name="customer_name" value="${escapeHtml(isCustomerUser ? signedUser.business_name || signedUser.full_name : "")}" placeholder="Your name or business" required />
            </div>

            ${
              fulfillmentMode === "delivery"
                ? `
              <div class="form-group">
                <label class="form-label">Cold-Van Delivery Address *</label>
                <input class="form-control" name="delivery_address" value="${escapeHtml(isCustomerUser ? signedUser.address || "" : "")}" placeholder="Street, Barangay, City" required />
                <div class="form-hint">Insulated cold-chain delivery (₱150 flat fee).</div>
              </div>
            `
                : `
              <div class="form-group">
                <label class="form-label">Preferred Pick-Up Date &amp; Time *</label>
                <input class="form-control mono" name="pickup_schedule" value="${defaultPickup}" placeholder="YYYY-MM-DD HH:MM" required />
                <div class="form-hint">Pick up at S.T.P.B Cold Dock Counter #2 (No delivery fee).</div>
              </div>
            `
            }

            <div class="form-group">
              <label class="form-label">Payment Option</label>
              <select class="form-control" name="payment_method">
                <option value="GCash">GCash</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="${fulfillmentMode === "delivery" ? "Cash on Delivery" : "Pay Upon Pickup"}">
                  ${fulfillmentMode === "delivery" ? "Cash on Delivery" : "Pay Upon Pickup"}
                </option>
              </select>
            </div>

            <div style="background:#f8fafc;border-radius:10px;padding:12px;margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                <span>Subtotal</span><strong class="mono">${formatMoney(subtotal)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                <span>Cold-Van Delivery</span><strong class="mono">${formatMoney(deliveryFee)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;">
                <span>Order Total</span><span class="mono">${formatMoney(grandTotal)}</span>
              </div>
            </div>

            <button type="submit" class="btn btn-primary btn-block" ${cartItems.length === 0 ? "disabled" : ""}>
              ${fulfillmentMode === "delivery" ? "Place Online Delivery Order" : "Place Pick-Up Later Order"}
            </button>
          </form>
        </aside>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Recent Online Orders (Delivery &amp; Pick-Up Later)</h3>
            <p class="card-subtitle">Synced live with Sales &amp; Orders fulfillment queue</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Order #</th><th>Customer</th><th>Fulfillment</th><th>Destination / Schedule</th><th>Total</th><th>Status</th></tr></thead>
            <tbody>
              ${onlineOrders
                .map(
                  (o) => `
                <tr>
                  <td class="mono"><strong>${escapeHtml(o.invoice_number)}</strong></td>
                  <td>${escapeHtml(o.customer_name)}</td>
                  <td><span class="badge ${o.fulfillment_type === "delivery" ? "badge-purple" : "badge-blue"}">${o.fulfillment_type === "delivery" ? "Online Delivery" : "Pick Up Later"}</span></td>
                  <td style="font-size:12px;color:var(--text-secondary);">${escapeHtml(o.fulfillment_type === "delivery" ? o.delivery_address : o.pickup_schedule)}</td>
                  <td class="mono"><strong>${formatMoney(o.total_amount)}</strong></td>
                  <td><span class="badge ${o.status === "Completed" ? "badge-green" : "badge-amber"}">${escapeHtml(o.status)}</span></td>
                </tr>
              `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const rerender = () => renderStorefront(container, ctx);

    const syncBtn = container.querySelector("#store-sync-btn");
    if (syncBtn) {
      syncBtn.addEventListener("click", async () => {
        syncBtn.disabled = true;
        syncBtn.textContent = "Refreshing...";
        const res = await STPB.Repo.syncFromSupabase();
        toast(res.message, res.ok ? "success" : "error");
        rerender();
      });
    }

    container.querySelectorAll("#store-cat-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        storeCat = b.getAttribute("data-cat");
        rerender();
      });
    });

    container.querySelectorAll("#fulfillment-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        fulfillmentMode = b.getAttribute("data-fmode");
        rerender();
      });
    });

    container.querySelectorAll(".store-add-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const pid = b.getAttribute("data-pid");
        const sum = STPB.Repo.getProductStockSummary(pid);
        const existing = storeCart.find((x) => x.product_id === pid);
        if (existing) {
          if (existing.qty + 1 <= sum.sellableQty) existing.qty += 1;
        } else {
          storeCart.push({ product_id: pid, qty: 1 });
        }
        rerender();
      });
    });

    const clearBtn = container.querySelector("#store-clear-btn");
    if (clearBtn) clearBtn.addEventListener("click", () => { storeCart = []; rerender(); });

    container.querySelectorAll(".st-dec").forEach((b) => {
      b.addEventListener("click", () => {
        const item = storeCart.find((x) => x.product_id === b.getAttribute("data-pid"));
        if (!item) return;
        item.qty -= 1;
        if (item.qty <= 0) storeCart = storeCart.filter((x) => x.product_id !== item.product_id);
        rerender();
      });
    });

    container.querySelectorAll(".st-inc").forEach((b) => {
      b.addEventListener("click", () => {
        const pid = b.getAttribute("data-pid");
        const sum = STPB.Repo.getProductStockSummary(pid);
        const item = storeCart.find((x) => x.product_id === pid);
        if (item && item.qty + 1 <= sum.sellableQty) {
          item.qty += 1;
          rerender();
        }
      });
    });

    container.querySelector("#store-checkout-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!cartItems.length) return;
      const fd = new FormData(e.target);
      const pm = fd.get("payment_method");
      const isPaidNow = pm === "GCash" || pm === "Bank Transfer";

      const res = await STPB.Repo.createSaleOrder({
        customer_id: isCustomerUser ? signedUser.customer_id : null,
        customer_name: fd.get("customer_name"),
        items: cartItems.map((c) => ({ product_id: c.product.id, quantity: c.qty })),
        delivery_fee: deliveryFee,
        order_channel: "online",
        fulfillment_type: fulfillmentMode,
        delivery_address: fd.get("delivery_address") || "",
        pickup_schedule: fd.get("pickup_schedule") || "",
        payment_method: pm,
        payment_status: isPaidNow ? "Paid" : "Pending",
      });

      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      storeCart = [];
      if (res.syncError) {
        toast(`Order ${res.order.invoice_number} saved locally, but Supabase sync failed: ${res.syncError}`, "error");
      } else {
        toast(`Online order ${res.order.invoice_number} submitted & synced to Sales!`, "success");
      }
      rerender();
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderStorefront = renderStorefront;
})(window);

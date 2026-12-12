/**
 * Over-the-Counter POS Terminal — Strictly Counter / Walk-In Orders
 * Connected directly to Breeding/Slaughter/Milk/Cheese Inventory & FEFO Batches.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDate, formatDateTime, openModal, closeModal, toast, Icons } = STPB.UI;

  let posCat = "all";
  let posSearch = "";
  let cart = []; // [{ product_id, qty }]

  function getActiveCartItems(db) {
    return cart
      .map((c) => {
        const product = db.products.find((p) => p.id === c.product_id && !p.is_archived);
        if (!product) return null;
        const sum = STPB.Repo.getProductStockSummary(product.id);
        const unitPrice = sum.effectivePrice || Number(product.unit_price);
        return { product, sum, qty: c.qty, unitPrice };
      })
      .filter(Boolean);
  }

  function showReceiptModal(order) {
    openModal({
      title: `Counter Receipt — ${order.invoice_number}`,
      bodyHtml: `
        <div style="border:1px dashed var(--border-strong);border-radius:10px;padding:16px;background:#fafbfd;">
          <div style="text-align:center;margin-bottom:12px;">
            <img src="assets/images/stpb-logo.webp" alt="S.T.P.B Integrated Farms" style="width:48px;height:48px;object-fit:contain;border-radius:10px;background:#fafaf6;border:1px solid var(--border);padding:2px;margin:0 auto 6px;display:block;" />
            <strong style="font-size:15px;">S.T.P.B Livestock &amp; Dairy Farm</strong>
            <div style="font-size:11.5px;color:var(--text-muted);">OVER-THE-COUNTER POS RECEIPT</div>
            <div class="mono" style="font-size:12px;margin-top:4px;">${escapeHtml(order.invoice_number)} · ${formatDateTime(order.sold_at)}</div>
          </div>
          <div style="font-size:12.5px;margin-bottom:10px;">
            <div><strong>Cashier:</strong> ${escapeHtml(order.cashier_name)}</div>
            <div><strong>Customer:</strong> ${escapeHtml(order.customer_name)}</div>
            <div><strong>Channel:</strong> Over-the-Counter (Immediate)</div>
          </div>
          <table class="data-table" style="font-size:12.5px;">
            <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
            <tbody>
              ${(order.items || [])
                .map(
                  (it) => `<tr><td>${escapeHtml(it.product_name)}</td><td class="mono">${it.quantity}</td><td class="mono">${formatMoney(it.unit_price)}</td><td class="mono">${formatMoney(it.line_total)}</td></tr>`
                )
                .join("")}
            </tbody>
          </table>
          <div style="margin-top:12px;border-top:1px solid var(--border);padding-top:10px;font-size:13px;">
            <div style="display:flex;justify-content:space-between;"><span>Subtotal</span><span class="mono">${formatMoney(order.subtotal)}</span></div>
            <div style="display:flex;justify-content:space-between;"><span>Discount</span><span class="mono">-${formatMoney(order.discount)}</span></div>
            <div style="display:flex;justify-content:space-between;font-size:15px;font-weight:700;margin-top:4px;"><span>Total Paid (${escapeHtml(order.payment_method)})</span><span class="mono">${formatMoney(order.total_amount)}</span></div>
            <div style="display:flex;justify-content:space-between;color:var(--text-muted);font-size:12px;margin-top:4px;"><span>Tendered / Change</span><span class="mono">${formatMoney(order.amount_tendered)} / ${formatMoney(order.change_due)}</span></div>
          </div>
        </div>
      `,
      footerHtml: `<button type="button" class="btn btn-primary" onclick="STPB.UI.closeModal()">Done</button>`,
    });
  }

  function renderPos(container, ctx) {
    const db = STPB.Repo.getState();
    const user = ctx.session?.user || STPB.Config.ADMIN_PROFILE;
    const todayIso = STPB.Seed.isoDateOffset(0);

    const todayOtcOrders = db.sales_orders.filter(
      (o) => o.order_channel === "over_the_counter" && (o.sold_at || "").slice(0, 10) === todayIso
    );
    const shiftTotal = todayOtcOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);

    const products = db.products.filter((p) => !p.is_archived).filter((p) => {
      if (posCat !== "all" && p.category !== posCat) return false;
      if (posSearch.trim()) {
        const q = posSearch.toLowerCase();
        return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      }
      return true;
    });

    const cartItems = getActiveCartItems(db);
    const subtotal = cartItems.reduce((s, it) => s + it.qty * it.unitPrice, 0);
    const activeShift = STPB.Repo.getActivePosShift();

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Over-the-Counter POS · FEFO Traceable</div>
          <h1 class="page-title">Point of Sale Terminal</h1>
          <p class="page-subtitle">Strictly for over-the-counter orders. Shows live stock &amp; origin from Breeding, Slaughter, Milking, Cheese &amp; Suppliers.</p>
        </div>
        <div class="header-actions">
          <span class="badge badge-blue">Cashier: ${escapeHtml(user.full_name)}</span>
          <span class="badge badge-green mono">Today OTC: ${formatMoney(shiftTotal)} (${todayOtcOrders.length})</span>
          ${
            activeShift
              ? `<span class="badge badge-purple mono">${escapeHtml(activeShift.shift_code)} · Float ${formatMoney(activeShift.opening_cash)}</span>
                 <button type="button" class="btn btn-secondary btn-sm" id="pos-close-shift-btn">Close Shift</button>`
              : `<button type="button" class="btn btn-primary btn-sm" id="pos-open-shift-btn">Open POS Shift</button>`
          }
        </div>
      </div>

      <div class="pos-layout">
        <div>
          <div class="toolbar">
            <div class="tabs" id="pos-cat-tabs">
              <button class="tab-btn ${posCat === "all" ? "active" : ""}" data-cat="all">All Ready Stock</button>
              <button class="tab-btn ${posCat === "meat" ? "active" : ""}" data-cat="meat">Meat (Slaughter)</button>
              <button class="tab-btn ${posCat === "poultry" ? "active" : ""}" data-cat="poultry">Poultry &amp; Eggs</button>
              <button class="tab-btn ${posCat === "dairy" ? "active" : ""}" data-cat="dairy">Milk &amp; Cheese</button>
            </div>
            <input class="form-control" id="pos-search-inp" style="max-width:230px;" type="search" placeholder="Search SKU or product..." value="${escapeHtml(posSearch)}" />
          </div>

          <div class="pos-catalog-grid">
            ${products
              .map((p) => {
                const sum = STPB.Repo.getProductStockSummary(p.id);
                const price = sum.effectivePrice || p.unit_price;
                const avail = sum.sellableQty;
                const disabled = avail <= 0;
                return `
                  <div class="pos-tile" style="${disabled ? "opacity:0.55;" : ""}">
                    <div class="pos-tile-img">
                      <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />
                      <span class="product-cat-pill">${escapeHtml(p.category)}</span>
                      <div class="product-expiry-pill">
                        ${
                          avail <= 0
                            ? `<span class="badge badge-red">Out of stock</span>`
                            : sum.expiringSoonQty > 0
                            ? `<span class="badge badge-amber">Exp ${formatDate(sum.nextExpiry)}</span>`
                            : `<span class="badge badge-green mono">${avail} ${escapeHtml(p.unit)}</span>`
                        }
                      </div>
                    </div>
                    <div class="pos-tile-body">
                      <span class="origin-pill" title="Production Origin">${escapeHtml(sum.originLabel)}</span>
                      <div style="font-weight:700;font-size:13.5px;line-height:1.3;">${escapeHtml(p.name)}</div>
                      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding-top:6px;">
                        <div>
                          <strong class="mono" style="font-size:14px;">${formatMoney(price)}</strong>
                          <span style="font-size:11px;color:var(--text-muted);">/${escapeHtml(p.unit)}</span>
                        </div>
                        <button class="btn btn-primary btn-sm add-pos-btn" data-pid="${p.id}" ${disabled ? "disabled" : ""}>+ Add</button>
                      </div>
                    </div>
                  </div>
                `;
              })
              .join("")}
          </div>
        </div>

        <aside class="pos-cart-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
            <div>
              <h3 style="margin:0;font-size:16px;">Counter Checkout</h3>
              <div style="font-size:11.5px;color:var(--text-muted);">Channel: Over-the-Counter Only (No Delivery)</div>
            </div>
            ${cartItems.length ? `<button class="btn btn-secondary btn-sm" id="pos-clear-cart">Clear</button>` : ""}
          </div>

          <div id="pos-cart-lines" style="max-height:260px;overflow-y:auto;margin-bottom:14px;">
            ${
              cartItems.length === 0
                ? `<div style="padding:28px 12px;text-align:center;color:var(--text-muted);border:1px dashed var(--border);border-radius:10px;">Select products from the catalog to start an over-the-counter ticket.</div>`
                : cartItems
                    .map(
                      (it) => `
                  <div class="cart-item-row">
                    <div style="min-width:0;flex:1;">
                      <div style="font-weight:600;font-size:13px;">${escapeHtml(it.product.name)}</div>
                      <div class="mono" style="font-size:11.5px;color:var(--text-muted);">${formatMoney(it.unitPrice)} × ${it.qty} ${escapeHtml(it.product.unit)} (Max ${it.sum.sellableQty})</div>
                    </div>
                    <div class="qty-stepper">
                      <button type="button" class="pos-dec" data-pid="${it.product.id}">-</button>
                      <input type="number" step="0.5" min="0.5" max="${it.sum.sellableQty}" value="${it.qty}" class="pos-qty-val" data-pid="${it.product.id}" />
                      <button type="button" class="pos-inc" data-pid="${it.product.id}">+</button>
                    </div>
                  </div>
                `
                    )
                    .join("")
            }
          </div>

          <form id="pos-checkout-form">
            <div class="form-group">
              <label class="form-label">Counter Customer</label>
              <select class="form-control" name="customer_id">
                <option value="">Walk-in Counter Buyer</option>
                ${db.customers.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("")}
              </select>
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label">Payment Method</label>
                <select class="form-control" name="payment_method">
                  <option value="Cash">Cash</option>
                  <option value="GCash">GCash</option>
                  <option value="Card">Debit / Credit Card</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Discount (₱)</label>
                <input class="form-control mono" type="number" min="0" step="1" name="discount" id="pos-discount" value="0" />
              </div>
            </div>

            <div class="form-group">
              <label class="form-label">Amount Tendered (₱)</label>
              <input class="form-control mono" type="number" min="0" step="0.01" name="amount_tendered" id="pos-tendered" value="${subtotal.toFixed(2)}" />
            </div>

            <div style="background:#f8fafc;border-radius:10px;padding:12px;margin-bottom:14px;">
              <div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:4px;">
                <span>Subtotal</span><strong class="mono">${formatMoney(subtotal)}</strong>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:700;margin-bottom:4px;">
                <span>Total Due</span><span class="mono" id="pos-total-due">${formatMoney(subtotal)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;font-size:12.5px;color:var(--green-600);font-weight:600;">
                <span>Change Due</span><span class="mono" id="pos-change-due">₱0.00</span>
              </div>
            </div>

            <button type="submit" class="btn btn-primary btn-block" ${cartItems.length === 0 ? "disabled" : ""}>
              Complete Over-the-Counter Sale
            </button>
          </form>
        </aside>
      </div>
    `;

    const rerender = () => renderPos(container, ctx);

    const openShiftBtn = container.querySelector("#pos-open-shift-btn");
    if (openShiftBtn) {
      openShiftBtn.addEventListener("click", () => {
        openModal({
          title: "Open Cashier POS Shift",
          bodyHtml: `
            <form id="open-shift-form">
              <div class="form-group"><label class="form-label">Opening Cash Float (₱) *</label><input class="form-control mono" type="number" min="0" step="0.01" name="opening_cash" value="3000" required /></div>
              <div class="form-group" style="margin-bottom:0;"><label class="form-label">Shift Notes</label><input class="form-control" name="notes" placeholder="POS Counter #1 shift" /></div>
            </form>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="open-shift-form" class="btn btn-primary">Open Shift</button>`,
          onMount(modal) {
            modal.querySelector("#open-shift-form").addEventListener("submit", async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              await STPB.Repo.openPosShift({ opening_cash: fd.get("opening_cash"), notes: fd.get("notes") });
              closeModal();
              toast("POS Shift opened & recorded.", "success");
              rerender();
            });
          },
        });
      });
    }

    const closeShiftBtn = container.querySelector("#pos-close-shift-btn");
    if (closeShiftBtn && activeShift) {
      closeShiftBtn.addEventListener("click", () => {
        const expected = Number(activeShift.opening_cash || 0) + Number(activeShift.total_sales || 0);
        openModal({
          title: `Close Shift — ${activeShift.shift_code}`,
          bodyHtml: `
            <form id="close-shift-form">
              <div style="margin-bottom:12px;padding:10px 12px;background:#f8fafc;border-radius:8px;font-size:12.5px;">
                <div><strong>Opening Float:</strong> <span class="mono">${formatMoney(activeShift.opening_cash)}</span></div>
                <div><strong>Shift Sales (${activeShift.tickets_count} tickets):</strong> <span class="mono">${formatMoney(activeShift.total_sales)}</span></div>
                <div><strong>Expected Drawer Cash:</strong> <span class="mono">${formatMoney(expected)}</span></div>
              </div>
              <div class="form-group"><label class="form-label">Counted Closing Cash (₱) *</label><input class="form-control mono" type="number" min="0" step="0.01" name="closing_cash" value="${expected.toFixed(2)}" required /></div>
              <div class="form-group" style="margin-bottom:0;"><label class="form-label">Closing Notes</label><input class="form-control" name="notes" value="${escapeHtml(activeShift.notes || "")}" /></div>
            </form>
          `,
          footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="close-shift-form" class="btn btn-primary">Close Shift</button>`,
          onMount(modal) {
            modal.querySelector("#close-shift-form").addEventListener("submit", async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              await STPB.Repo.closePosShift(activeShift.id, { closing_cash: fd.get("closing_cash"), notes: fd.get("notes") });
              closeModal();
              toast(`Shift ${activeShift.shift_code} closed.`, "info");
              rerender();
            });
          },
        });
      });
    }

    container.querySelectorAll("#pos-cat-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        posCat = b.getAttribute("data-cat");
        rerender();
      });
    });

    container.querySelector("#pos-search-inp").addEventListener("input", (e) => {
      posSearch = e.target.value;
      rerender();
    });

    container.querySelectorAll(".add-pos-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const pid = b.getAttribute("data-pid");
        const sum = STPB.Repo.getProductStockSummary(pid);
        const existing = cart.find((x) => x.product_id === pid);
        if (existing) {
          if (existing.qty + 1 <= sum.sellableQty) existing.qty += 1;
          else toast("Reached max available non-expired stock.", "info");
        } else {
          cart.push({ product_id: pid, qty: Math.min(1, sum.sellableQty) });
        }
        rerender();
      });
    });

    const clearBtn = container.querySelector("#pos-clear-cart");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        cart = [];
        rerender();
      });
    }

    container.querySelectorAll(".pos-dec").forEach((b) => {
      b.addEventListener("click", () => {
        const pid = b.getAttribute("data-pid");
        const item = cart.find((x) => x.product_id === pid);
        if (!item) return;
        item.qty = Number((item.qty - 1).toFixed(2));
        if (item.qty <= 0) cart = cart.filter((x) => x.product_id !== pid);
        rerender();
      });
    });

    container.querySelectorAll(".pos-inc").forEach((b) => {
      b.addEventListener("click", () => {
        const pid = b.getAttribute("data-pid");
        const sum = STPB.Repo.getProductStockSummary(pid);
        const item = cart.find((x) => x.product_id === pid);
        if (item && item.qty + 1 <= sum.sellableQty) {
          item.qty = Number((item.qty + 1).toFixed(2));
          rerender();
        }
      });
    });

    container.querySelectorAll(".pos-qty-val").forEach((inp) => {
      inp.addEventListener("change", () => {
        const pid = inp.getAttribute("data-pid");
        const sum = STPB.Repo.getProductStockSummary(pid);
        const val = Math.max(0.5, Math.min(sum.sellableQty, Number(inp.value || 1)));
        const item = cart.find((x) => x.product_id === pid);
        if (item) item.qty = val;
        rerender();
      });
    });

    const discInp = container.querySelector("#pos-discount");
    const tendInp = container.querySelector("#pos-tendered");
    const totalEl = container.querySelector("#pos-total-due");
    const changeEl = container.querySelector("#pos-change-due");

    function updateTotals() {
      const disc = Number(discInp.value || 0);
      const due = Math.max(0, subtotal - disc);
      const tend = Number(tendInp.value || 0);
      const chg = Math.max(0, tend - due);
      totalEl.textContent = formatMoney(due);
      changeEl.textContent = formatMoney(chg);
    }
    discInp.addEventListener("input", () => {
      const due = Math.max(0, subtotal - Number(discInp.value || 0));
      tendInp.value = due.toFixed(2);
      updateTotals();
    });
    tendInp.addEventListener("input", updateTotals);

    container.querySelector("#pos-checkout-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!cartItems.length) return;
      const fd = new FormData(e.target);
      const res = await STPB.Repo.createSaleOrder({
        customer_id: fd.get("customer_id"),
        items: cartItems.map((c) => ({ product_id: c.product.id, quantity: c.qty })),
        discount: fd.get("discount"),
        payment_method: fd.get("payment_method"),
        amount_tendered: fd.get("amount_tendered"),
        order_channel: "over_the_counter",
        fulfillment_type: "counter_immediate",
        payment_status: "Paid",
      });

      if (!res.ok) {
        toast(res.message, "error");
        return;
      }
      cart = [];
      if (res.syncError) {
        toast(`Sale ${res.order.invoice_number} saved locally, but Supabase sync failed: ${res.syncError}`, "error");
      } else {
        toast(`OTC Sale ${res.order.invoice_number} completed! Stock deducted via FEFO.`, "success");
      }
      rerender();
      showReceiptModal(res.order);
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderPos = renderPos;
  STPB.Views.showReceiptModal = showReceiptModal;
})(window);

/**
 * Customer Storefront — customer-only shopping, basket, checkout and order history.
 * Uses the existing repository, stock summary and order creation services.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDate, toast } = STPB.UI;

  let storeCat = "all";
  let storeCart = [];
  let fulfillmentMode = "delivery";
  let searchTerm = "";
  let activeCustomerKey = null;
  let selectedProductId = null;

  function renderStorefront(container, ctx) {
    const db = STPB.Repo.getState();
    const signedUser = ctx.session?.user;
    const customerKey = signedUser?.customer_id || signedUser?.email || signedUser?.full_name || "customer";
    if (activeCustomerKey !== customerKey) { storeCart = []; activeCustomerKey = customerKey; }
    const view = ctx.params?.storeView || "shop";
    const categories = [
      { id: "all", label: "All products" },
      { id: "meat", label: "Fresh meat" },
      { id: "poultry", label: "Poultry & eggs" },
      { id: "dairy", label: "Milk & cheese" },
    ];
    const cartItems = storeCart.map((item) => {
      const product = db.products.find((p) => p.id === item.product_id && !p.is_archived);
      if (!product) return null;
      const sum = STPB.Repo.getProductStockSummary(product.id);
      return { product, sum, qty: item.qty, unitPrice: sum.effectivePrice || Number(product.unit_price) };
    }).filter(Boolean);
    const subtotal = cartItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const deliveryFee = fulfillmentMode === "delivery" && cartItems.length ? 150 : 0;
    const total = subtotal + deliveryFee;
    const customerName = signedUser?.business_name || signedUser?.full_name || "";
    const orders = db.sales_orders.filter((order) =>
      order.order_channel === "online" &&
      (signedUser?.customer_id ? order.customer_id === signedUser.customer_id : order.customer_name === customerName)
    ).sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

    const productList = db.products.filter((p) => !p.is_archived)
      .filter((p) => storeCat === "all" || p.category === storeCat)
      .filter((p) => !searchTerm || p.name.toLowerCase().includes(searchTerm.toLowerCase()) || (p.description || "").toLowerCase().includes(searchTerm.toLowerCase()))
      .sort((a, b) => {
        const stockA = STPB.Repo.getProductStockSummary(a.id).sellableQty > 0 ? 1 : 0;
        const stockB = STPB.Repo.getProductStockSummary(b.id).sellableQty > 0 ? 1 : 0;
        return stockB - stockA || a.name.localeCompare(b.name);
      });

    const pageHeader = (title, description = "") => `
      <div class="store-page-heading">
        <div><h1>${title}</h1>${description ? `<p>${description}</p>` : ""}</div>
        <div class="store-heading-count">${cartItems.reduce((n, item) => n + item.qty, 0)} items in basket</div>
      </div>`;

    const emptyBasket = `
      <div class="store-empty-state">
        <div class="store-empty-icon">🛒</div>
        <h2>Your basket is empty</h2>
        <p>Browse fresh farm products and add items to your basket.</p>
        <button class="btn btn-primary" type="button" data-go-shop>Browse products</button>
      </div>`;

    const basketRows = cartItems.map((item) => `
      <div class="store-basket-row">
        <div class="store-basket-product">
          <img src="${escapeHtml(item.product.image_url || "")}" alt="${escapeHtml(item.product.name)}" />
          <div><strong>${escapeHtml(item.product.name)}</strong><span>${formatMoney(item.unitPrice)} / ${escapeHtml(item.product.unit)}</span></div>
        </div>
        <div class="qty-stepper">
          <button type="button" class="store-qty-dec" data-pid="${item.product.id}" aria-label="Decrease quantity">−</button>
          <span>${item.qty}</span>
          <button type="button" class="store-qty-inc" data-pid="${item.product.id}" aria-label="Increase quantity" ${item.qty >= item.sum.sellableQty ? "disabled" : ""}>+</button>
        </div>
        <strong class="mono">${formatMoney(item.qty * item.unitPrice)}</strong>
        <button type="button" class="store-remove-item" data-pid="${item.product.id}">Remove</button>
      </div>`).join("");

    const summary = (showButton) => `
      <aside class="store-summary-card">
        <h2>Order summary</h2>
        <div class="store-summary-line"><span>Subtotal</span><strong>${formatMoney(subtotal)}</strong></div>
        <div class="store-summary-line"><span>Cold-van delivery</span><strong>${formatMoney(deliveryFee)}</strong></div>
        <div class="store-summary-total"><span>Total</span><strong>${formatMoney(total)}</strong></div>
        ${showButton ? '<button type="button" class="btn btn-primary btn-block" data-go-checkout>Continue to checkout</button>' : ""}
        <p class="store-summary-note">Delivery fee is ₱150. Farm pickup has no delivery fee.</p>
      </aside>`;

    if (view === "orders") {
      container.innerHTML = `
        ${pageHeader("My Orders", "Review your online orders and their latest status.")}
        ${orders.length ? `
          <div class="store-orders-list">
            ${orders.map((order) => `
              <article class="store-order-card">
                <div class="store-order-top"><div><span class="store-order-number">Order ${escapeHtml(order.invoice_number)}</span><span class="store-order-date">${order.created_at ? formatDate(order.created_at) : "Date unavailable"}</span></div><span class="badge ${order.status === "Completed" ? "badge-green" : "badge-amber"}">${escapeHtml(order.status || "Pending")}</span></div>
                <div class="store-order-details"><span>${order.fulfillment_type === "delivery" ? "Online delivery" : "Farm pickup"}</span><span>Payment: ${escapeHtml(order.payment_status || "Pending")}</span><strong>${formatMoney(order.total_amount)}</strong></div>
                <div class="store-order-destination">${escapeHtml(order.fulfillment_type === "delivery" ? order.delivery_address || "Delivery address not recorded" : order.pickup_schedule || "Pickup schedule not recorded")}</div>
              </article>`).join("")}
          </div>` : `
          <div class="store-empty-state"><div class="store-empty-icon">📦</div><h2>No online orders yet</h2><p>Your submitted orders will appear here.</p><button class="btn btn-primary" type="button" data-go-shop>Start shopping</button></div>`}
      `;
    } else if (view === "basket") {
      container.innerHTML = `
        ${pageHeader("Your Basket", "Check your selected products before checkout.")}
        ${cartItems.length ? `<div class="store-basket-layout"><section class="store-basket-card">${basketRows}<div class="store-basket-actions"><button type="button" class="btn btn-secondary" data-go-shop>Continue shopping</button><button type="button" class="btn btn-secondary" id="store-clear-btn">Clear basket</button></div></section>${summary(true)}</div>` : emptyBasket}
      `;
    } else if (view === "checkout") {
      container.innerHTML = `
        ${pageHeader("Checkout", "Choose how to receive your order and confirm payment details.")}
        ${cartItems.length ? `
          <div class="store-checkout-layout">
            <form class="store-checkout-card" id="store-checkout-form">
              <section class="store-checkout-section">
                <h2>1. Fulfillment method</h2>
                <div class="store-choice-grid">
                  <label class="store-choice ${fulfillmentMode === "delivery" ? "selected" : ""}"><input type="radio" name="fulfillment" value="delivery" ${fulfillmentMode === "delivery" ? "checked" : ""}/><span><strong>Online delivery</strong><small>Cold-van delivery · ₱150</small></span></label>
                  <label class="store-choice ${fulfillmentMode === "pickup_later" ? "selected" : ""}"><input type="radio" name="fulfillment" value="pickup_later" ${fulfillmentMode === "pickup_later" ? "checked" : ""}/><span><strong>Farm pickup</strong><small>Collect at the farm · No delivery fee</small></span></label>
                </div>
              </section>
              <section class="store-checkout-section">
                <h2>2. Customer details</h2>
                <div class="form-group"><label class="form-label">Customer / Business Name *</label><input class="form-control" name="customer_name" value="${escapeHtml(customerName)}" placeholder="Your name or business" required /></div>
                ${fulfillmentMode === "delivery"
                  ? `<div class="form-group"><label class="form-label">Delivery Address *</label><input class="form-control" name="delivery_address" value="${escapeHtml(signedUser?.address || "")}" placeholder="Street, Barangay, City" required/><div class="form-hint">Insulated cold-chain delivery.</div></div>`
                  : `<div class="form-group"><label class="form-label">Preferred Pick-Up Date &amp; Time *</label><input class="form-control" type="datetime-local" name="pickup_schedule" value="${STPB.Seed.isoDateOffset(0)}T15:00" required/><div class="form-hint">Pick up at S.T.P.B Cold Dock Counter #2.</div></div>`}
              </section>
              <section class="store-checkout-section">
                <h2>3. Payment</h2>
                <div class="form-group"><label class="form-label">Payment Option</label><select class="form-control" name="payment_method"><option value="GCash">GCash</option><option value="Bank Transfer">Bank Transfer</option><option value="${fulfillmentMode === "delivery" ? "Cash on Delivery" : "Pay Upon Pickup"}">${fulfillmentMode === "delivery" ? "Cash on Delivery" : "Pay Upon Pickup"}</option></select></div>
              </section>
              <div class="store-checkout-actions"><button type="button" class="btn btn-secondary" data-go-basket>Back to basket</button><button type="submit" class="btn btn-primary">Place order · ${formatMoney(total)}</button></div>
            </form>
            ${summary(false)}
          </div>` : emptyBasket}
      `;
    } else {
      container.innerHTML = `
        ${pageHeader("Fresh Farm Products", "Browse fresh meat, poultry, eggs, milk and cheese.")}
        <div class="store-catalog-tools">
          <label class="store-search"><span>⌕</span><input type="search" id="store-search" value="${escapeHtml(searchTerm)}" placeholder="Search products..." aria-label="Search products"/></label>
          <div class="store-category-tabs" id="store-cat-tabs">${categories.map((category) => `<button type="button" class="${storeCat === category.id ? "active" : ""}" data-cat="${category.id}">${category.label}</button>`).join("")}</div>
        </div>
        <div class="store-product-grid">
          ${productList.length ? productList.map((product) => {
            const stock = STPB.Repo.getProductStockSummary(product.id);
            const available = stock.sellableQty > 0;
            const price = stock.effectivePrice || product.unit_price;
            return `<article class="store-product-card" data-product-card="${product.id}">
              <button type="button" class="store-product-open" data-product-details="${product.id}" aria-label="View details for ${escapeHtml(product.name)}">
              <div class="store-product-image"><img src="${escapeHtml(product.image_url || "")}" alt="${escapeHtml(product.name)}"/>${!available ? '<span class="store-stock-label unavailable">Out of stock</span>' : '<span class="store-stock-label">Available</span>'}</div>
              <div class="store-product-info"><div class="store-product-meta"><span>${escapeHtml(product.category)}</span><span>${escapeHtml(stock.originLabel || "")}</span></div><h2>${escapeHtml(product.name)}</h2>${product.description ? `<p>${escapeHtml(product.description)}</p>` : ""}</button><div class="store-product-info"><div class="store-product-meta"><span>${escapeHtml(product.category)}</span><span>${escapeHtml(stock.originLabel || "")}</span></div><h2>${escapeHtml(product.name)}</h2>${product.description ? `<p>${escapeHtml(product.description)}</p>` : ""}<div class="store-product-bottom"><div><strong>${formatMoney(price)}</strong><small> / ${escapeHtml(product.unit)}</small></div><button type="button" class="btn btn-secondary btn-sm store-add-btn" data-pid="${product.id}" ${available ? "" : "disabled"}>Add to basket</button><button type="button" class="btn btn-primary btn-sm store-buy-btn" data-buy-pid="${product.id}" ${available ? "" : "disabled"}>Buy now</button></div></div>
            </article>`;
          }).join("") : '<div class="store-empty-results"><h2>No products found</h2><p>Try another search or category.</p></div>'}
        </div>`;
    }

    const rerender = (nextView = view) => {
      ctx.params.storeView = nextView;
      document.querySelectorAll(".customer-nav-link").forEach((link) => {
        const target = link.getAttribute("data-store-view");
        link.classList.toggle("active", target === nextView || (target === "basket" && nextView === "checkout"));
      });
      renderStorefront(container, ctx);
    };
    container.querySelectorAll("[data-go-shop]").forEach((button) => button.addEventListener("click", () => rerender("shop")));
    container.querySelectorAll("[data-go-basket]").forEach((button) => button.addEventListener("click", () => rerender("basket")));
    container.querySelectorAll("[data-go-checkout]").forEach((button) => button.addEventListener("click", () => rerender("checkout")));
    container.querySelectorAll("#store-cat-tabs [data-cat]").forEach((button) => button.addEventListener("click", () => { storeCat = button.dataset.cat; rerender("shop"); }));
    const search = container.querySelector("#store-search");
    if (search) search.addEventListener("input", () => { searchTerm = search.value; const cursor = search.selectionStart; rerender("shop"); const next = container.querySelector("#store-search"); next.focus(); next.setSelectionRange(cursor, cursor); });
    const openProductDetails = (pid) => {
      const product = db.products.find((item) => item.id === pid && !item.is_archived);
      if (!product) return;
      selectedProductId = pid;
      const stock = STPB.Repo.getProductStockSummary(pid);
      const price = stock.effectivePrice || Number(product.unit_price);
      const available = stock.sellableQty > 0;
      STPB.UI.openModal({
        title: product.name,
        wide: true,
        bodyHtml: `<div class="store-product-detail">
          <div class="store-product-detail-image"><img src="${escapeHtml(product.image_url || "")}" alt="${escapeHtml(product.name)}"></div>
          <div class="store-product-detail-info">
            <span class="store-detail-category">${escapeHtml(product.category || "Farm product")}</span>
            <h2>${escapeHtml(product.name)}</h2>
            <div class="store-detail-price">${formatMoney(price)} <small>/ ${escapeHtml(product.unit)}</small></div>
            <p>${escapeHtml(product.description || "Fresh product from S.T.P.B Livestock & Dairy Farm.")}</p>
            <div class="store-detail-facts"><span>Availability</span><strong class="${available ? "text-success" : "text-danger"}">${available ? "In stock" : "Out of stock"}</strong><span>Available quantity</span><strong>${stock.sellableQty} ${escapeHtml(product.unit)}</strong><span>Source</span><strong>${escapeHtml(stock.originLabel || "Farm inventory")}</strong>${stock.nextExpiry ? `<span>Next expiry</span><strong>${formatDate(stock.nextExpiry)}</strong>` : ""}</div>
            <label class="form-label" for="store-detail-qty">Quantity (${escapeHtml(product.unit)})</label>
            <input class="form-control" id="store-detail-qty" type="number" min="1" max="${Math.max(1,Math.floor(stock.sellableQty))}" step="1" value="1" ${available ? "" : "disabled"}>
            <div class="store-detail-actions"><button type="button" class="btn btn-secondary" id="store-detail-add" ${available ? "" : "disabled"}>Add to basket</button><button type="button" class="btn btn-primary" id="store-detail-buy" ${available ? "" : "disabled"}>Buy now</button></div>
          </div></div>`,
        onMount: (modal) => {
          const qtyInput = modal.querySelector("#store-detail-qty");
          const quantity = () => Math.max(1, Math.min(Math.floor(stock.sellableQty), Math.floor(Number(qtyInput.value) || 1)));
          modal.querySelector("#store-detail-add")?.addEventListener("click", () => {
            const qty = quantity();
            const existing = storeCart.find((item) => item.product_id === pid);
            if (existing) existing.qty = Math.min(stock.sellableQty, existing.qty + qty);
            else storeCart.push({ product_id: pid, qty });
            STPB.UI.closeModal(); toast("Added to basket.", "success"); rerender("shop");
          });
          modal.querySelector("#store-detail-buy")?.addEventListener("click", () => {
            const qty = quantity();
            storeCart = [{ product_id: pid, qty }];
            STPB.UI.closeModal(); rerender("checkout");
          });
        }
      });
    };
    container.querySelectorAll("[data-product-details]").forEach((button) => button.addEventListener("click", () => openProductDetails(button.dataset.productDetails)));
    container.querySelectorAll(".store-buy-btn").forEach((button) => button.addEventListener("click", () => {
      const pid = button.dataset.buyPid;
      const stock = STPB.Repo.getProductStockSummary(pid);
      if (stock.sellableQty < 1) return toast("This product is currently unavailable.", "error");
      storeCart = [{ product_id: pid, qty: 1 }];
      rerender("checkout");
    }));
    container.querySelectorAll(".store-add-btn").forEach((button) => button.addEventListener("click", () => {
      const pid = button.dataset.pid;
      const stock = STPB.Repo.getProductStockSummary(pid);
      const existing = storeCart.find((item) => item.product_id === pid);
      if (existing) { if (existing.qty < stock.sellableQty) existing.qty += 1; else toast("Available stock limit reached.", "info"); }
      else storeCart.push({ product_id: pid, qty: 1 });
      toast("Added to basket.", "success");
      rerender("shop");
    }));
    container.querySelectorAll(".store-qty-dec").forEach((button) => button.addEventListener("click", () => {
      const item = storeCart.find((entry) => entry.product_id === button.dataset.pid);
      if (item) { item.qty -= 1; if (item.qty < 1) storeCart = storeCart.filter((entry) => entry !== item); }
      rerender("basket");
    }));
    container.querySelectorAll(".store-qty-inc").forEach((button) => button.addEventListener("click", () => {
      const item = storeCart.find((entry) => entry.product_id === button.dataset.pid);
      const stock = STPB.Repo.getProductStockSummary(button.dataset.pid);
      if (item && item.qty < stock.sellableQty) item.qty += 1;
      rerender("basket");
    }));
    container.querySelectorAll(".store-remove-item").forEach((button) => button.addEventListener("click", () => {
      storeCart = storeCart.filter((entry) => entry.product_id !== button.dataset.pid);
      rerender("basket");
    }));
    const clearButton = container.querySelector("#store-clear-btn");
    if (clearButton) clearButton.addEventListener("click", () => { storeCart = []; rerender("basket"); });
    container.querySelectorAll('input[name="fulfillment"]').forEach((input) => input.addEventListener("change", () => { fulfillmentMode = input.value; rerender("checkout"); }));
    const checkout = container.querySelector("#store-checkout-form");
    if (checkout) checkout.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!cartItems.length) return;
      const form = new FormData(checkout);
      const paymentMethod = form.get("payment_method");
      const paidNow = paymentMethod === "GCash" || paymentMethod === "Bank Transfer";
      const result = await STPB.Repo.createSaleOrder({
        customer_id: signedUser?.customer_id || null,
        customer_name: form.get("customer_name"),
        items: cartItems.map((item) => ({ product_id: item.product.id, quantity: item.qty })),
        delivery_fee: deliveryFee,
        order_channel: "online",
        fulfillment_type: fulfillmentMode,
        delivery_address: form.get("delivery_address") || "",
        pickup_schedule: form.get("pickup_schedule") || "",
        payment_method: paymentMethod,
        payment_status: paidNow ? "Paid" : "Pending",
      });
      if (!result.ok) { toast(result.message, "error"); return; }
      storeCart = [];
      if (result.syncError) toast(`Order ${result.order.invoice_number} saved locally, but sync failed: ${result.syncError}`, "error");
      else toast(`Order ${result.order.invoice_number} submitted.`, "success");
      rerender("orders");
      ctx.refreshShell();
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderStorefront = renderStorefront;
})(window);

/**
 * Inventory & Product Expiration (Meat, Poultry, Dairy FEFO Batches) — Full CRUD
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatDate, formatDateTime, formatMoney, openModal, closeModal, toast, Icons } = STPB.UI;

  let invViewTab = "batches"; // batches | movements
  let statusFilter = "all";
  let catFilter = "all";

  function openAddBatchModal(onSaved) {
    const db = STPB.Repo.getState();
    const activeProducts = db.products.filter((p) => !p.is_archived);
    if (!activeProducts.length) {
      toast("Create an active product first.", "error");
      return;
    }
    const first = activeProducts[0];
    openModal({
      title: "Add New Perishable Batch / Lot",
      bodyHtml: `
        <form id="inv-add-batch-form">
          <div class="form-group">
            <label class="form-label">Product *</label>
            <select class="form-control" name="product_id" id="inv-prod-select" required>
              ${activeProducts.map((p) => `<option value="${p.id}" data-days="${p.default_shelf_life_days}">${escapeHtml(p.name)} (${escapeHtml(p.category.toUpperCase())})</option>`).join("")}
            </select>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Batch Code *</label><input class="form-control mono" name="batch_code" value="LOT-${Date.now().toString().slice(-4)}" required /></div>
            <div class="form-group"><label class="form-label">Initial Quantity *</label><input class="form-control mono" type="number" step="0.5" min="0.5" name="initial_qty" value="35" required /></div>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Production Date *</label><input class="form-control" type="date" name="production_date" value="${STPB.Seed.isoDateOffset(0)}" required /></div>
            <div class="form-group"><label class="form-label">Expiration Date *</label><input class="form-control" type="date" name="expiration_date" id="inv-exp-date" value="${STPB.Seed.isoDateOffset(first.default_shelf_life_days)}" required /></div>
          </div>
          <div class="form-group"><label class="form-label">Origin Source</label>
            <select class="form-control" name="origin_label">
              <option value="Slaughter &amp; Dressing">Slaughter &amp; Dressing</option>
              <option value="Dairy Milking Run">Dairy Milking Run</option>
              <option value="Cheese Room Batch">Cheese Room Batch</option>
              <option value="Layer Egg Collection">Layer Egg Collection</option>
              <option value="Supplier Delivery">Supplier Delivery</option>
            </select>
          </div>
          <div class="form-group" style="margin-bottom:0;"><label class="form-label">Notes</label><input class="form-control" name="notes" /></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="inv-add-batch-form" class="btn btn-primary">Add Batch</button>`,
      onMount(modal) {
        const sel = modal.querySelector("#inv-prod-select");
        const expEl = modal.querySelector("#inv-exp-date");
        sel.addEventListener("change", () => {
          const days = Number(sel.selectedOptions[0]?.getAttribute("data-days") || 7);
          expEl.value = STPB.Seed.isoDateOffset(days);
        });
        modal.querySelector("#inv-add-batch-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await STPB.Repo.addProductBatch({
            product_id: fd.get("product_id"),
            batch_code: fd.get("batch_code"),
            initial_qty: fd.get("initial_qty"),
            production_date: fd.get("production_date"),
            expiration_date: fd.get("expiration_date"),
            origin_label: fd.get("origin_label"),
            notes: fd.get("notes"),
          });
          closeModal();
          toast("New perishable batch added to FEFO queue.", "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function openEditBatchModal(batch, product, onSaved) {
    openModal({
      title: `Edit Batch — ${batch.batch_code}`,
      bodyHtml: `
        <form id="edit-batch-form">
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Batch Code</label><input class="form-control mono" name="batch_code" value="${escapeHtml(batch.batch_code)}" required /></div>
            <div class="form-group"><label class="form-label">Remaining Qty (${escapeHtml(product.unit)})</label><input class="form-control mono" type="number" step="0.5" min="0" name="remaining_qty" value="${batch.remaining_qty}" required /></div>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Expiration Date</label><input class="form-control" type="date" name="expiration_date" value="${batch.expiration_date}" required /></div>
            <div class="form-group"><label class="form-label">Storage Zone</label><input class="form-control" name="storage_zone" value="${escapeHtml(batch.storage_zone)}" required /></div>
          </div>
          <div class="form-group" style="margin-bottom:0;"><label class="form-label">Notes</label><input class="form-control" name="notes" value="${escapeHtml(batch.notes)}" /></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="edit-batch-form" class="btn btn-primary">Update Batch</button>`,
      onMount(modal) {
        modal.querySelector("#edit-batch-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await STPB.Repo.updateBatchAction(batch.id, "edit", {
            batch_code: fd.get("batch_code"),
            remaining_qty: fd.get("remaining_qty"),
            expiration_date: fd.get("expiration_date"),
            storage_zone: fd.get("storage_zone"),
            notes: fd.get("notes"),
          });
          closeModal();
          toast(`Updated batch ${batch.batch_code}.`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function openMarkdownModal(batch, product, onSaved) {
    const suggested = Math.round(Number(product.unit_price) * 0.8);
    openModal({
      title: `Markdown Expiring Batch — ${batch.batch_code}`,
      bodyHtml: `
        <p style="margin-top:0;color:var(--text-secondary);">
          Set a clearance price for <strong>${escapeHtml(product.name)}</strong> (${batch.remaining_qty} ${escapeHtml(product.unit)}, expires ${formatDate(batch.expiration_date)}).
        </p>
        <form id="markdown-form">
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Regular Price</label><input class="form-control mono" value="${formatMoney(product.unit_price)}" disabled /></div>
            <div class="form-group"><label class="form-label">Clearance Price (₱) *</label><input class="form-control mono" type="number" step="0.01" min="1" name="markdown_price" value="${batch.markdown_price || suggested}" required /></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="markdown-form" class="btn btn-primary">Apply Markdown</button>`,
      onMount(modal) {
        modal.querySelector("#markdown-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const val = new FormData(e.target).get("markdown_price");
          await STPB.Repo.updateBatchAction(batch.id, "markdown", { markdown_price: val });
          closeModal();
          toast(`Clearance price applied to ${batch.batch_code}.`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function renderInventory(container, ctx) {
    const db = STPB.Repo.getState();
    const batches = [...db.product_batches].sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));
    const enriched = batches.map((b) => ({ batch: b, product: db.products.find((p) => p.id === b.product_id) })).filter((item) => item.product);

    const freshCount = enriched.filter((x) => x.batch.status === "fresh").length;
    const expSoonCount = enriched.filter((x) => x.batch.status === "expiring_soon").length;
    const expiredCount = enriched.filter((x) => x.batch.status === "expired" || x.batch.status === "quarantined").length;

    const visible = enriched.filter(({ batch, product }) => {
      if (catFilter !== "all" && product.category !== catFilter) return false;
      if (statusFilter === "all") return true;
      if (statusFilter === "expired") return batch.status === "expired" || batch.status === "quarantined";
      if (statusFilter === "disposed") return batch.status === "disposed" || batch.status === "depleted";
      return batch.status === statusFilter;
    });

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">FEFO Cold-Chain &amp; Traceability</div>
          <h1 class="page-title">Inventory &amp; Product Expiration</h1>
          <p class="page-subtitle">Per-batch expiration tracking across Meat, Poultry, and Dairy with origin traceability to Slaughter, Milking, Cheese &amp; Suppliers.</p>
        </div>
        <div class="header-actions"><button class="btn btn-primary" id="btn-add-batch">+ Add Batch / Lot</button></div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Fresh Lots</span><span class="kpi-icon green">${Icons.check}</span></div><div class="kpi-value mono">${freshCount}</div><div class="kpi-meta up">Within safe cold-chain window</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Expiring Soon (&le;${db.organization.expiry_warning_days}d)</span><span class="kpi-icon amber">${Icons.inventory}</span></div><div class="kpi-value mono">${expSoonCount}</div><div class="kpi-meta warn">Prioritize dispatch or markdown</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Expired / Quarantined</span><span class="kpi-icon red">${Icons.alert}</span></div><div class="kpi-value mono">${expiredCount}</div><div class="kpi-meta danger">Blocked from POS &amp; Online Store</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Total Tracked Batches</span><span class="kpi-icon blue">${Icons.products}</span></div><div class="kpi-value mono">${enriched.length}</div><div class="kpi-meta">Meat, Poultry &amp; Dairy lots</div></div>
      </div>

      <div class="toolbar">
        <div class="tabs" id="inv-view-tabs">
          <button class="tab-btn ${invViewTab === "batches" ? "active" : ""}" data-vtab="batches">FEFO Batches (${enriched.length})</button>
          <button class="tab-btn ${invViewTab === "movements" ? "active" : ""}" data-vtab="movements">Stock Movement &amp; Spoilage Ledger (${(db.inventory_movements || []).length})</button>
        </div>
      </div>

      ${
        invViewTab === "movements"
          ? `
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Timestamp</th><th>Movement Type</th><th>Product</th><th>Qty Change</th><th>Reference</th><th>Reason / Source</th><th>Staff</th></tr></thead>
              <tbody>
                ${(db.inventory_movements || [])
                  .map((m) => {
                    const prod = db.products.find((p) => p.id === m.product_id);
                    const isPos = Number(m.qty_change) > 0;
                    const typeBadge = m.movement_type === "spoilage_dispose" ? "badge-red" : isPos ? "badge-green" : "badge-blue";
                    return `
                      <tr>
                        <td style="font-size:12px;">${formatDateTime(m.created_at)}</td>
                        <td><span class="badge ${typeBadge}">${escapeHtml(m.movement_type.replace(/_/g, " "))}</span></td>
                        <td><strong>${escapeHtml(prod ? prod.name : "Product")}</strong></td>
                        <td class="mono" style="font-weight:700;color:${isPos ? "var(--green-600)" : "var(--red-600)"};">${isPos ? "+" : ""}${m.qty_change} ${escapeHtml(prod ? prod.unit : "")}</td>
                        <td class="mono">${escapeHtml(m.reference_code || "—")}</td>
                        <td style="font-size:12.5px;color:var(--text-secondary);">${escapeHtml(m.reason || "—")}</td>
                        <td style="font-size:12px;">${escapeHtml(m.performed_by || "System")}</td>
                      </tr>
                    `;
                  })
                  .join("") || `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-muted);">No inventory movements recorded yet.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `
          : `
      <div class="toolbar">
        <div class="tabs" id="inv-status-tabs">
          <button class="tab-btn ${statusFilter === "all" ? "active" : ""}" data-st="all">All Lots (${enriched.length})</button>
          <button class="tab-btn ${statusFilter === "expiring_soon" ? "active" : ""}" data-st="expiring_soon">Expiring Soon (${expSoonCount})</button>
          <button class="tab-btn ${statusFilter === "expired" ? "active" : ""}" data-st="expired">Expired / Quarantined (${expiredCount})</button>
          <button class="tab-btn ${statusFilter === "fresh" ? "active" : ""}" data-st="fresh">Fresh (${freshCount})</button>
          <button class="tab-btn ${statusFilter === "disposed" ? "active" : ""}" data-st="disposed">Depleted / Disposed</button>
        </div>

        <div class="tabs" id="inv-cat-tabs">
          <button class="tab-btn ${catFilter === "all" ? "active" : ""}" data-cat="all">All Categories</button>
          <button class="tab-btn ${catFilter === "meat" ? "active" : ""}" data-cat="meat">Meat</button>
          <button class="tab-btn ${catFilter === "poultry" ? "active" : ""}" data-cat="poultry">Poultry</button>
          <button class="tab-btn ${catFilter === "dairy" ? "active" : ""}" data-cat="dairy">Dairy</button>
        </div>
      </div>

      <div class="card" style="padding:0;overflow:hidden;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Product &amp; Origin</th><th>Batch Code</th><th>Expiration</th><th>Remaining Qty</th><th>Effective Price</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${
                visible.length === 0
                  ? `<tr><td colspan="7" style="text-align:center;padding:28px;color:var(--text-muted);">No batches match this filter.</td></tr>`
                  : visible
                      .map(({ batch, product }) => {
                        const dLeft = STPB.Repo.daysUntil(batch.expiration_date);
                        const statusMap = {
                          fresh: `<span class="badge badge-green">Fresh (${dLeft}d)</span>`,
                          expiring_soon: `<span class="badge badge-amber">${dLeft === 0 ? "Today" : `${dLeft}d left`}</span>`,
                          expired: `<span class="badge badge-red">Expired (${Math.abs(dLeft)}d ago)</span>`,
                          quarantined: `<span class="badge badge-red">Quarantined</span>`,
                          depleted: `<span class="badge badge-gray">Depleted</span>`,
                          disposed: `<span class="badge badge-gray">Disposed</span>`,
                        };
                        const priceHtml = batch.markdown_price
                          ? `<span class="mono" style="color:var(--amber-600);font-weight:700;">${formatMoney(batch.markdown_price)}</span> <small class="mono" style="text-decoration:line-through;color:var(--text-muted);">${formatMoney(product.unit_price)}</small>`
                          : `<span class="mono">${formatMoney(product.unit_price)}</span>`;

                        return `
                          <tr>
                            <td>
                              <div style="display:flex;align-items:center;gap:10px;">
                                <img src="${escapeHtml(product.image_url)}" alt="" style="width:38px;height:38px;border-radius:8px;object-fit:cover;" />
                                <div>
                                  <div style="font-weight:700;">${escapeHtml(product.name)}</div>
                                  <div style="display:flex;gap:6px;align-items:center;margin-top:2px;">
                                    <span class="origin-pill">${escapeHtml(batch.origin_label || "Farm Production")}</span>
                                    <span style="font-size:11px;color:var(--text-muted);">${escapeHtml(batch.storage_zone)}</span>
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td class="mono"><strong>${escapeHtml(batch.batch_code)}</strong></td>
                            <td><strong>${formatDate(batch.expiration_date)}</strong><div style="font-size:11px;color:var(--text-muted);">Prod: ${formatDate(batch.production_date)}</div></td>
                            <td class="mono"><strong>${batch.remaining_qty}</strong> / ${batch.initial_qty} ${escapeHtml(product.unit)}</td>
                            <td>${priceHtml}</td>
                            <td>${statusMap[batch.status] || batch.status}</td>
                            <td>
                              <div style="display:flex;gap:6px;flex-wrap:wrap;">
                                <button class="btn btn-secondary btn-sm" data-edit-b="${batch.id}">Edit</button>
                                ${batch.status === "fresh" || batch.status === "expiring_soon" ? `<button class="btn btn-warning btn-sm" data-md="${batch.id}">Markdown</button>` : ""}
                                ${batch.status !== "disposed" && batch.status !== "depleted" ? `<button class="btn btn-danger btn-sm" data-dispose="${batch.id}">Dispose</button>` : `<button class="btn btn-danger btn-sm" data-del-b="${batch.id}">Delete</button>`}
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
              }
            </tbody>
          </table>
        </div>
      </div>`
      }
    `;

    const rerender = () => renderInventory(container, ctx);

    container.querySelector("#btn-add-batch").addEventListener("click", () => openAddBatchModal(rerender));
    container.querySelectorAll("#inv-view-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => { invViewTab = b.getAttribute("data-vtab"); rerender(); });
    });
    container.querySelectorAll("#inv-status-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => { statusFilter = b.getAttribute("data-st"); rerender(); });
    });
    container.querySelectorAll("#inv-cat-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => { catFilter = b.getAttribute("data-cat"); rerender(); });
    });
    container.querySelectorAll("[data-edit-b]").forEach((b) => {
      b.addEventListener("click", () => {
        const batch = db.product_batches.find((x) => x.id === b.getAttribute("data-edit-b"));
        const prod = batch && db.products.find((p) => p.id === batch.product_id);
        if (batch && prod) openEditBatchModal(batch, prod, rerender);
      });
    });
    container.querySelectorAll("[data-md]").forEach((b) => {
      b.addEventListener("click", () => {
        const batch = db.product_batches.find((x) => x.id === b.getAttribute("data-md"));
        const prod = batch && db.products.find((p) => p.id === batch.product_id);
        if (batch && prod) openMarkdownModal(batch, prod, rerender);
      });
    });
    container.querySelectorAll("[data-dispose]").forEach((b) => {
      b.addEventListener("click", async () => {
        const batch = db.product_batches.find((x) => x.id === b.getAttribute("data-dispose"));
        if (!batch) return;
        await STPB.Repo.updateBatchAction(batch.id, "dispose");
        toast(`Batch ${batch.batch_code} disposed.`, "info");
        rerender();
      });
    });
    container.querySelectorAll("[data-del-b]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deleteProductBatch(b.getAttribute("data-del-b"));
        toast("Batch deleted.", "info");
        rerender();
      });
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderInventory = renderInventory;
})(window);

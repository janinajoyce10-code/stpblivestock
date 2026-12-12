/**
 * Suppliers & Admin Purchase Orders — Full CRUD + Receive into FEFO Inventory
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDate, openModal, closeModal, toast, Icons } = STPB.UI;

  let activeTab = "orders"; // orders | suppliers

  function openSupplierModal(existing = null, onSaved) {
    const s = existing || {
      name: "",
      supplier_type: "Supplemental Meat & Poultry",
      contact_person: "",
      phone: "",
      email: "",
      address: "",
      lead_time_days: 2,
    };

    openModal({
      title: existing ? `Edit Supplier — ${s.name}` : "Add New Supplier",
      bodyHtml: `
        <form id="supplier-form">
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Supplier Name *</label><input class="form-control" name="name" value="${escapeHtml(s.name)}" required /></div>
            <div class="form-group"><label class="form-label">Category / Type</label>
              <select class="form-control" name="supplier_type">
                ${["Supplemental Meat & Poultry", "Feed & Breeder Stock", "Dairy Cultures & Packaging", "Veterinary & Biosecurity", "Cold-Chain Equipment"]
                  .map((t) => `<option value="${escapeHtml(t)}" ${s.supplier_type === t ? "selected" : ""}>${escapeHtml(t)}</option>`)
                  .join("")}
              </select>
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Contact Person</label><input class="form-control" name="contact_person" value="${escapeHtml(s.contact_person)}" /></div>
            <div class="form-group"><label class="form-label">Lead Time (Days)</label><input class="form-control" type="number" min="1" name="lead_time_days" value="${s.lead_time_days}" /></div>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${escapeHtml(s.phone)}" /></div>
            <div class="form-group"><label class="form-label">Email</label><input class="form-control" type="email" name="email" value="${escapeHtml(s.email)}" /></div>
          </div>
          <div class="form-group" style="margin-bottom:0;"><label class="form-label">Address</label><input class="form-control" name="address" value="${escapeHtml(s.address)}" /></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="supplier-form" class="btn btn-primary">${existing ? "Update Supplier" : "Save Supplier"}</button>`,
      onMount(modal) {
        modal.querySelector("#supplier-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = { id: existing ? s.id : undefined };
          fd.forEach((v, k) => (payload[k] = v));
          await STPB.Repo.saveSupplier(payload);
          closeModal();
          toast(existing ? "Supplier updated." : "Supplier added.", "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function openPurchaseOrderModal(existing = null, onSaved) {
    const db = STPB.Repo.getState();
    const po = existing || {
      po_number: `PO-2026-${String(42 + db.purchase_orders.length).padStart(3, "0")}`,
      supplier_id: db.suppliers[0]?.id || "",
      product_id: "",
      item_name: "",
      quantity: 25,
      unit: "kg",
      unit_cost: 250,
      expected_date: STPB.Seed.isoDateOffset(2),
      status: "Ordered",
      notes: "",
    };

    const activeProducts = db.products.filter((p) => !p.is_archived);
    const existingLines = existing ? STPB.Repo.getPurchaseOrderItems(po.id) : [];
    const lines = existingLines.length
      ? existingLines.map((l) => ({ ...l }))
      : [
          {
            product_id: po.product_id || "",
            item_name: po.item_name || "",
            quantity: po.quantity || 25,
            unit: po.unit || "kg",
            unit_cost: po.unit_cost || 250,
          },
        ];

    openModal({
      title: existing ? `Edit Purchase Order — ${po.po_number}` : "Order from Supplier (Multi-Item Purchase Order)",
      wide: true,
      bodyHtml: `
        <form id="po-form">
          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">PO Number *</label><input class="form-control mono" name="po_number" value="${escapeHtml(po.po_number)}" required /></div>
            <div class="form-group"><label class="form-label">Supplier *</label>
              <select class="form-control" name="supplier_id" required>
                ${db.suppliers.map((s) => `<option value="${s.id}" ${po.supplier_id === s.id ? "selected" : ""}>${escapeHtml(s.name)}</option>`).join("")}
              </select>
            </div>
            <div class="form-group"><label class="form-label">Status</label>
              <select class="form-control" name="status">
                ${["Draft", "Ordered", "In Transit", "Received", "Cancelled"].map((st) => `<option value="${st}" ${po.status === st ? "selected" : ""}>${st}</option>`).join("")}
              </select>
            </div>
          </div>

          <div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 10px;">
            <label class="form-label" style="margin:0;">Order Line Items (Saved to <code>purchase_order_items</code>)</label>
            <button type="button" class="btn btn-secondary btn-sm" id="po-add-line-btn">+ Add Item Row</button>
          </div>
          <div id="po-lines-container" style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;"></div>

          <div class="form-grid-2">
            <div class="form-group" style="margin-bottom:0;"><label class="form-label">Expected Delivery</label><input class="form-control" type="date" name="expected_date" value="${po.expected_date}" /></div>
            <div class="form-group" style="margin-bottom:0;"><label class="form-label">Delivery / Cold-Chain Notes</label><input class="form-control" name="notes" value="${escapeHtml(po.notes)}" /></div>
          </div>
        </form>
      `,
      footerHtml: `<div style="margin-right:auto;font-weight:700;" class="mono" id="po-total-preview">Total: ₱0.00</div><button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="po-form" class="btn btn-primary">${existing ? "Update PO" : "Submit Supplier Order"}</button>`,
      onMount(modal) {
        const linesWrap = modal.querySelector("#po-lines-container");
        const totalEl = modal.querySelector("#po-total-preview");

        function updatePoTotal() {
          const sum = lines.reduce((acc, l) => acc + Number(l.quantity || 0) * Number(l.unit_cost || 0), 0);
          totalEl.textContent = `Total (${lines.length} item${lines.length > 1 ? "s" : ""}): ${formatMoney(sum)}`;
        }

        function renderLineRows() {
          linesWrap.innerHTML = lines
            .map(
              (l, idx) => `
              <div class="po-line-row" data-idx="${idx}" style="display:grid;grid-template-columns:1.4fr 1.5fr 0.7fr 0.6fr 0.8fr auto;gap:8px;align-items:end;background:#f8fafc;padding:10px;border-radius:8px;border:1px solid var(--border);">
                <div>
                  <label class="form-label" style="font-size:11px;">Catalog Product</label>
                  <select class="form-control po-line-prod" data-idx="${idx}">
                    <option value="">-- Supply / Feed --</option>
                    ${activeProducts.map((p) => `<option value="${p.id}" data-name="${escapeHtml(p.name)}" data-unit="${escapeHtml(p.unit)}" data-cost="${p.cost_price}" ${l.product_id === p.id ? "selected" : ""}>${escapeHtml(p.name)}</option>`).join("")}
                  </select>
                </div>
                <div>
                  <label class="form-label" style="font-size:11px;">Item Description *</label>
                  <input class="form-control po-line-name" data-idx="${idx}" value="${escapeHtml(l.item_name)}" placeholder="Item name" required />
                </div>
                <div>
                  <label class="form-label" style="font-size:11px;">Qty *</label>
                  <input class="form-control mono po-line-qty" data-idx="${idx}" type="number" min="0.5" step="0.5" value="${l.quantity}" required />
                </div>
                <div>
                  <label class="form-label" style="font-size:11px;">Unit</label>
                  <input class="form-control po-line-unit" data-idx="${idx}" value="${escapeHtml(l.unit)}" required />
                </div>
                <div>
                  <label class="form-label" style="font-size:11px;">Unit Cost (₱)</label>
                  <input class="form-control mono po-line-cost" data-idx="${idx}" type="number" min="0" step="0.01" value="${l.unit_cost}" required />
                </div>
                <button type="button" class="btn btn-danger btn-sm po-del-line" data-idx="${idx}" ${lines.length === 1 ? "disabled" : ""}>&times;</button>
              </div>
            `
            )
            .join("");

          linesWrap.querySelectorAll(".po-line-prod").forEach((sel) => {
            sel.addEventListener("change", () => {
              const idx = Number(sel.getAttribute("data-idx"));
              const opt = sel.selectedOptions[0];
              lines[idx].product_id = sel.value;
              if (opt && opt.value) {
                lines[idx].item_name = opt.getAttribute("data-name");
                lines[idx].unit = opt.getAttribute("data-unit");
                lines[idx].unit_cost = Number(opt.getAttribute("data-cost") || 0);
                renderLineRows();
              }
            });
          });
          linesWrap.querySelectorAll(".po-line-name").forEach((inp) => {
            inp.addEventListener("input", () => { lines[Number(inp.getAttribute("data-idx"))].item_name = inp.value; });
          });
          linesWrap.querySelectorAll(".po-line-qty").forEach((inp) => {
            inp.addEventListener("input", () => { lines[Number(inp.getAttribute("data-idx"))].quantity = Number(inp.value || 0); updatePoTotal(); });
          });
          linesWrap.querySelectorAll(".po-line-unit").forEach((inp) => {
            inp.addEventListener("input", () => { lines[Number(inp.getAttribute("data-idx"))].unit = inp.value; });
          });
          linesWrap.querySelectorAll(".po-line-cost").forEach((inp) => {
            inp.addEventListener("input", () => { lines[Number(inp.getAttribute("data-idx"))].unit_cost = Number(inp.value || 0); updatePoTotal(); });
          });
          linesWrap.querySelectorAll(".po-del-line").forEach((btn) => {
            btn.addEventListener("click", () => {
              if (lines.length <= 1) return;
              lines.splice(Number(btn.getAttribute("data-idx")), 1);
              renderLineRows();
            });
          });
          updatePoTotal();
        }

        modal.querySelector("#po-add-line-btn").addEventListener("click", () => {
          lines.push({ product_id: "", item_name: "", quantity: 10, unit: "kg", unit_cost: 200 });
          renderLineRows();
        });

        renderLineRows();

        modal.querySelector("#po-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = { id: existing ? po.id : undefined, items: lines };
          fd.forEach((v, k) => (payload[k] = v));
          await STPB.Repo.savePurchaseOrder(payload);
          closeModal();
          toast(existing ? `Updated ${payload.po_number}` : `Placed supplier order ${payload.po_number} (${lines.length} line item${lines.length > 1 ? "s" : ""}).`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function renderSuppliers(container, ctx) {
    const db = STPB.Repo.getState();
    const openCount = db.purchase_orders.filter((p) => p.status !== "Received" && p.status !== "Cancelled").length;

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Procurement &amp; Restock</div>
          <h1 class="page-title">Suppliers &amp; Purchase Orders</h1>
          <p class="page-subtitle">Order meat/dairy restocks, animal feeds, packaging &amp; veterinary supplies from external partners.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-secondary" id="btn-add-supplier">+ Add Supplier</button>
          <button class="btn btn-primary" id="btn-new-po">+ Order from Supplier</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="tabs" id="sup-tabs">
          <button class="tab-btn ${activeTab === "orders" ? "active" : ""}" data-tab="orders">Purchase Orders (${db.purchase_orders.length} · ${openCount} open)</button>
          <button class="tab-btn ${activeTab === "suppliers" ? "active" : ""}" data-tab="suppliers">Suppliers Directory (${db.suppliers.length})</button>
        </div>
      </div>

      ${
        activeTab === "orders"
          ? `
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>PO Number</th><th>Supplier</th><th>Item</th><th>Qty &amp; Cost</th><th>Expected</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${db.purchase_orders
                  .map((po) => {
                    const bClass = po.status === "Received" ? "badge-green" : po.status === "Cancelled" ? "badge-red" : "badge-blue";
                    const poLines = STPB.Repo.getPurchaseOrderItems(po.id);
                    const itemsText = poLines.length > 1
                      ? `${poLines.map((l) => `${l.quantity} ${l.unit} ${l.item_name}`).join(" · ")}`
                      : po.item_name;
                    return `
                      <tr>
                        <td class="mono"><strong>${escapeHtml(po.po_number)}</strong></td>
                        <td><strong>${escapeHtml(po.supplier_name)}</strong></td>
                        <td>
                          <div>${escapeHtml(itemsText)}</div>
                          ${poLines.length > 1 ? `<span class="badge badge-purple" style="margin-top:4px;">${poLines.length} line items</span>` : ""}
                        </td>
                        <td class="mono">${po.quantity} ${escapeHtml(po.unit)} · <strong>${formatMoney(po.total_cost)}</strong></td>
                        <td>${formatDate(po.expected_date)}</td>
                        <td><span class="badge ${bClass}">${escapeHtml(po.status)}</span></td>
                        <td>
                          <div style="display:flex;gap:6px;flex-wrap:wrap;">
                            ${po.status !== "Received" && po.status !== "Cancelled" ? `<button class="btn btn-primary btn-sm" data-recv="${po.id}">Receive</button>` : ""}
                            <button class="btn btn-secondary btn-sm" data-edit-po="${po.id}">Edit</button>
                            <button class="btn btn-danger btn-sm" data-del-po="${po.id}">Delete</button>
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
      `
          : `
        <div class="card" style="padding:0;overflow:hidden;">
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Supplier Name</th><th>Type</th><th>Contact Person</th><th>Phone / Email</th><th>Lead Time</th><th>Actions</th></tr></thead>
              <tbody>
                ${db.suppliers
                  .map(
                    (s) => `
                  <tr>
                    <td><strong>${escapeHtml(s.name)}</strong><div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(s.address)}</div></td>
                    <td><span class="badge badge-gray">${escapeHtml(s.supplier_type)}</span></td>
                    <td>${escapeHtml(s.contact_person || "—")}</td>
                    <td><div>${escapeHtml(s.phone)}</div><div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(s.email)}</div></td>
                    <td class="mono">${s.lead_time_days}d</td>
                    <td>
                      <div style="display:flex;gap:6px;">
                        <button class="btn btn-secondary btn-sm" data-edit-sup="${s.id}">Edit</button>
                        <button class="btn btn-danger btn-sm" data-del-sup="${s.id}">Delete</button>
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
      `
      }
    `;

    const rerender = () => renderSuppliers(container, ctx);

    container.querySelectorAll("#sup-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        activeTab = b.getAttribute("data-tab");
        rerender();
      });
    });

    container.querySelector("#btn-add-supplier").addEventListener("click", () => openSupplierModal(null, rerender));
    container.querySelector("#btn-new-po").addEventListener("click", () => openPurchaseOrderModal(null, rerender));

    container.querySelectorAll("[data-edit-sup]").forEach((b) => {
      b.addEventListener("click", () => {
        const s = db.suppliers.find((x) => x.id === b.getAttribute("data-edit-sup"));
        if (s) openSupplierModal(s, rerender);
      });
    });
    container.querySelectorAll("[data-del-sup]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deleteSupplier(b.getAttribute("data-del-sup"));
        toast("Supplier deleted.", "info");
        rerender();
      });
    });

    container.querySelectorAll("[data-edit-po]").forEach((b) => {
      b.addEventListener("click", () => {
        const po = db.purchase_orders.find((x) => x.id === b.getAttribute("data-edit-po"));
        if (po) openPurchaseOrderModal(po, rerender);
      });
    });
    container.querySelectorAll("[data-recv]").forEach((b) => {
      b.addEventListener("click", async () => {
        const res = await STPB.Repo.receivePurchaseOrder(b.getAttribute("data-recv"));
        toast(
          res.createdBatch
            ? `PO received & added batch ${res.createdBatch.batch_code} to sellable inventory!`
            : "Purchase Order marked Received.",
          "success"
        );
        rerender();
      });
    });
    container.querySelectorAll("[data-del-po]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deletePurchaseOrder(b.getAttribute("data-del-po"));
        toast("Purchase Order deleted.", "info");
        rerender();
      });
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderSuppliers = renderSuppliers;
})(window);

/**
 * Products Catalog View — Meat, Poultry & Dairy CRUD + Archive + Photo/Camera Studio
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatMoney, formatDate, openModal, closeModal, toast, Icons } = STPB.UI;

  let currentFilter = "all"; // all | meat | poultry | dairy | archived
  let searchQuery = "";

  function categoryBadge(cat) {
    if (cat === "meat") return "Meat";
    if (cat === "poultry") return "Poultry";
    return "Dairy";
  }

  function renderStudioCardDataUrl(name, category) {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");

    const palettes = {
      meat: ["#7f1d1d", "#dc2626", "#fef2f2"],
      poultry: ["#78350f", "#d97706", "#fffbeb"],
      dairy: ["#1e3a8a", "#2563eb", "#eff6ff"],
    };
    const [dark, mid, light] = palettes[category] || palettes.dairy;

    const grad = ctx.createLinearGradient(0, 0, 600, 600);
    grad.addColorStop(0, light);
    grad.addColorStop(1, "#e2e8f0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 600, 600);

    // Subtle decorative circle
    ctx.fillStyle = mid + "22";
    ctx.beginPath();
    ctx.arc(300, 250, 180, 0, Math.PI * 2);
    ctx.fill();

    // Inner studio badge
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(70, 130, 460, 340, 28);
    ctx.fill();
    ctx.strokeStyle = mid + "44";
    ctx.lineWidth = 4;
    ctx.stroke();

    // Category pill
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.roundRect(215, 168, 170, 36, 18);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Inter, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText((category || "farm").toUpperCase(), 300, 192);

    // Product title wrapped
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 32px Inter, Segoe UI, sans-serif";
    const words = (name || "S.T.P.B Fresh Product").split(/\s+/);
    const lines = [];
    let line = "";
    words.forEach((w) => {
      if ((line + " " + w).trim().length > 18) {
        lines.push(line.trim());
        line = w;
      } else {
        line = (line + " " + w).trim();
      }
    });
    if (line) lines.push(line.trim());
    lines.slice(0, 3).forEach((l, i) => {
      ctx.fillText(l, 300, 270 + i * 42);
    });

    ctx.fillStyle = "#64748b";
    ctx.font = "600 16px Inter, Segoe UI, sans-serif";
    ctx.fillText("S.T.P.B LIVESTOCK & DAIRY FARM", 300, 425);

    return canvas.toDataURL("image/jpeg", 0.9);
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 720;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.86));
        };
        img.onerror = reject;
        img.src = reader.result;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  function openProductModal(existingProduct = null, onSaved) {
    const isEdit = !!existingProduct;
    const p = existingProduct || {
      sku: "",
      name: "",
      category: "meat",
      unit: "kg",
      unit_price: "",
      cost_price: "",
      default_shelf_life_days: 7,
      storage_zone: "Cold Room A (Chiller)",
      reorder_level: 20,
      image_url: STPB.Seed.SAMPLE_GALLERY[0].url,
      description: "",
    };

    let selectedImageUrl = p.image_url || STPB.Seed.SAMPLE_GALLERY[0].url;
    let cameraStream = null;
    let studioTab = "samples";

    function stopCamera() {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
        cameraStream = null;
      }
    }

    const defaultExp = STPB.Seed.isoDateOffset(Number(p.default_shelf_life_days || 7));

    openModal({
      title: isEdit ? `Edit Product — ${p.name}` : "Create New Product (Meat, Poultry & Dairy)",
      wide: true,
      onClose: stopCamera,
      bodyHtml: `
        <form id="product-crud-form">
          <div class="photo-studio">
            <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
              <strong style="font-size:13.5px;">Product Picture Studio</strong>
              <div class="tabs" id="photo-source-tabs">
                <button type="button" class="tab-btn active" data-ptab="samples">Sample Gallery &amp; Maker</button>
                <button type="button" class="tab-btn" data-ptab="upload">Upload File</button>
                <button type="button" class="tab-btn" data-ptab="camera">${Icons.camera} Take Photo</button>
              </div>
            </div>

            <div class="studio-layout">
              <div class="studio-preview" id="studio-preview-box">
                <img id="studio-preview-img" src="${escapeHtml(selectedImageUrl)}" alt="Preview" />
                <video id="studio-camera-video" class="hidden" autoplay playsinline muted></video>
              </div>

              <div id="photo-tab-samples">
                <div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">
                  Pick a studio sample photo or generate a custom labeled farm card:
                </div>
                <div class="sample-thumb-grid">
                  ${STPB.Seed.SAMPLE_GALLERY.map(
                    (item) => `
                    <button type="button" class="sample-thumb ${selectedImageUrl === item.url ? "selected" : ""}" data-sample-url="${escapeHtml(item.url)}">
                      <img src="${escapeHtml(item.url)}" alt="${escapeHtml(item.label)}" />
                      <span>${escapeHtml(item.label)}</span>
                    </button>
                  `
                  ).join("")}
                </div>
                <div style="margin-top:10px;">
                  <button type="button" class="btn btn-secondary btn-sm" id="generate-studio-card-btn">
                    ${Icons.sparkles} Make Custom Picture Card
                  </button>
                </div>
              </div>

              <div id="photo-tab-upload" class="hidden">
                <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px;">
                  Upload JPG, PNG, or WebP from your computer. Automatically compressed for Supabase Storage.
                </p>
                <input type="file" id="product-file-input" accept="image/*" class="form-control" />
              </div>

              <div id="photo-tab-camera" class="hidden">
                <p style="font-size:12.5px;color:var(--text-muted);margin:0 0 10px;" id="camera-status-text">
                  Use your device camera to snap a live picture of the cut, tray, or bottle.
                </p>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-primary btn-sm" id="start-camera-btn">Start Camera</button>
                  <button type="button" class="btn btn-secondary btn-sm hidden" id="capture-photo-btn">Capture Snapshot</button>
                </div>
              </div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Product Name *</label>
              <input class="form-control" name="name" value="${escapeHtml(p.name)}" placeholder="e.g., Fresh Beef Tenderloin" required />
            </div>
            <div class="form-group">
              <label class="form-label">SKU Code *</label>
              <input class="form-control" name="sku" value="${escapeHtml(p.sku)}" placeholder="e.g., MT-BEEF-009" required />
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Category *</label>
              <select class="form-control" name="category" id="prod-cat-select">
                <option value="meat" ${p.category === "meat" ? "selected" : ""}>Meat (Beef / Pork / Goat)</option>
                <option value="poultry" ${p.category === "poultry" ? "selected" : ""}>Poultry &amp; Eggs</option>
                <option value="dairy" ${p.category === "dairy" ? "selected" : ""}>Dairy</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Unit *</label>
              <select class="form-control" name="unit">
                ${["kg", "L", "trays", "packs", "pcs"].map((u) => `<option value="${u}" ${p.unit === u ? "selected" : ""}>${u}</option>`).join("")}
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Storage Zone</label>
              <select class="form-control" name="storage_zone">
                ${[
                  "Cold Room A (Chiller)",
                  "Poultry Chiller B",
                  "Dairy Cold Vault",
                  "Blast Freezer C",
                  "Egg Grading Room",
                ]
                  .map((z) => `<option value="${escapeHtml(z)}" ${p.storage_zone === z ? "selected" : ""}>${escapeHtml(z)}</option>`)
                  .join("")}
              </select>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Selling Price (₱) *</label>
              <input class="form-control" type="number" step="0.01" min="0" name="unit_price" value="${escapeHtml(p.unit_price)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Cost Price (₱)</label>
              <input class="form-control" type="number" step="0.01" min="0" name="cost_price" value="${escapeHtml(p.cost_price)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Default Shelf Life (Days)</label>
              <input class="form-control" type="number" min="1" name="default_shelf_life_days" id="prod-shelf-life" value="${escapeHtml(p.default_shelf_life_days)}" required />
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Low-Stock Reorder Level</label>
              <input class="form-control" type="number" min="0" name="reorder_level" value="${escapeHtml(p.reorder_level)}" />
            </div>
            <div class="form-group">
              <label class="form-label">Description</label>
              <input class="form-control" name="description" value="${escapeHtml(p.description)}" placeholder="Short quality/cut notes" />
            </div>
          </div>

          ${
            !isEdit
              ? `
            <div style="border-top:1px dashed var(--border-strong);padding-top:14px;margin-top:6px;">
              <strong style="font-size:13px;display:block;margin-bottom:10px;">Optional: Add Initial Batch &amp; Expiration Date</strong>
              <div class="form-grid-3">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Initial Stock Qty</label>
                  <input class="form-control" type="number" min="0" step="0.5" name="init_qty" placeholder="e.g., 40" />
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Batch Code</label>
                  <input class="form-control" name="init_batch_code" placeholder="Auto if blank" />
                </div>
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Expiration Date</label>
                  <input class="form-control" type="date" name="init_exp_date" id="init-exp-date" value="${defaultExp}" />
                </div>
              </div>
            </div>
          `
              : ""
          }
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="prod-cancel-btn">Cancel</button>
        <button type="submit" form="product-crud-form" class="btn btn-primary" id="prod-save-btn">
          ${isEdit ? "Update Product" : "Create Product"}
        </button>
      `,
      onMount(modal) {
        const imgEl = modal.querySelector("#studio-preview-img");
        const videoEl = modal.querySelector("#studio-camera-video");
        const camStatus = modal.querySelector("#camera-status-text");
        const captureBtn = modal.querySelector("#capture-photo-btn");

        function switchPhotoTab(tab) {
          studioTab = tab;
          modal.querySelectorAll("#photo-source-tabs .tab-btn").forEach((b) => {
            b.classList.toggle("active", b.getAttribute("data-ptab") === tab);
          });
          ["samples", "upload", "camera"].forEach((t) => {
            modal.querySelector(`#photo-tab-${t}`).classList.toggle("hidden", t !== tab);
          });
          if (tab !== "camera") {
            stopCamera();
            videoEl.classList.add("hidden");
            imgEl.classList.remove("hidden");
          }
        }

        modal.querySelectorAll("#photo-source-tabs .tab-btn").forEach((btn) => {
          btn.addEventListener("click", () => switchPhotoTab(btn.getAttribute("data-ptab")));
        });

        modal.querySelectorAll(".sample-thumb").forEach((thumb) => {
          thumb.addEventListener("click", () => {
            selectedImageUrl = thumb.getAttribute("data-sample-url");
            imgEl.src = selectedImageUrl;
            modal.querySelectorAll(".sample-thumb").forEach((t) => t.classList.remove("selected"));
            thumb.classList.add("selected");
          });
        });

        modal.querySelector("#generate-studio-card-btn").addEventListener("click", () => {
          const nameVal = modal.querySelector('[name="name"]').value.trim() || "S.T.P.B Fresh Cut";
          const catVal = modal.querySelector('[name="category"]').value;
          selectedImageUrl = renderStudioCardDataUrl(nameVal, catVal);
          imgEl.src = selectedImageUrl;
          modal.querySelectorAll(".sample-thumb").forEach((t) => t.classList.remove("selected"));
          toast("Generated custom studio product picture!", "success");
        });

        modal.querySelector("#product-file-input").addEventListener("change", async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            selectedImageUrl = await compressImageFile(file);
            imgEl.src = selectedImageUrl;
            toast("Image loaded & compressed ready for Supabase.", "success");
          } catch {
            toast("Could not read selected image.", "error");
          }
        });

        modal.querySelector("#start-camera-btn").addEventListener("click", async () => {
          if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            camStatus.textContent = "Camera API not available in this browser context. Try Upload File or Sample Studio.";
            return;
          }
          try {
            cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            videoEl.srcObject = cameraStream;
            imgEl.classList.add("hidden");
            videoEl.classList.remove("hidden");
            captureBtn.classList.remove("hidden");
            camStatus.textContent = "Camera live! Frame the product and click Capture Snapshot.";
          } catch (err) {
            camStatus.textContent = `Camera permission denied or no webcam found (${err.message}).`;
          }
        });

        captureBtn.addEventListener("click", () => {
          if (!videoEl.videoWidth) return;
          const canvas = document.createElement("canvas");
          canvas.width = 640;
          canvas.height = 640;
          const ctx = canvas.getContext("2d");
          const size = Math.min(videoEl.videoWidth, videoEl.videoHeight);
          const sx = (videoEl.videoWidth - size) / 2;
          const sy = (videoEl.videoHeight - size) / 2;
          ctx.drawImage(videoEl, sx, sy, size, size, 0, 0, 640, 640);
          selectedImageUrl = canvas.toDataURL("image/jpeg", 0.88);
          imgEl.src = selectedImageUrl;
          stopCamera();
          videoEl.classList.add("hidden");
          imgEl.classList.remove("hidden");
          captureBtn.classList.add("hidden");
          camStatus.textContent = "Snapshot captured!";
          toast("Product photo captured from camera!", "success");
        });

        if (!isEdit) {
          const shelfInput = modal.querySelector("#prod-shelf-life");
          const expInput = modal.querySelector("#init-exp-date");
          shelfInput.addEventListener("change", () => {
            expInput.value = STPB.Seed.isoDateOffset(Math.max(1, Number(shelfInput.value || 7)));
          });
        }

        modal.querySelector("#prod-cancel-btn").addEventListener("click", closeModal);

        modal.querySelector("#product-crud-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            id: isEdit ? p.id : undefined,
            sku: fd.get("sku"),
            name: fd.get("name"),
            category: fd.get("category"),
            unit: fd.get("unit"),
            storage_zone: fd.get("storage_zone"),
            unit_price: fd.get("unit_price"),
            cost_price: fd.get("cost_price"),
            default_shelf_life_days: fd.get("default_shelf_life_days"),
            reorder_level: fd.get("reorder_level"),
            description: fd.get("description"),
            image_url: selectedImageUrl,
            is_archived: isEdit ? p.is_archived : false,
          };

          const initQty = Number(fd.get("init_qty") || 0);
          const initialBatch =
            !isEdit && initQty > 0
              ? {
                  qty: initQty,
                  batch_code: fd.get("init_batch_code"),
                  production_date: STPB.Seed.isoDateOffset(0),
                  expiration_date: fd.get("init_exp_date"),
                }
              : null;

          await STPB.Repo.saveProduct(payload, initialBatch);
          stopCamera();
          closeModal();
          toast(isEdit ? `Updated ${payload.name}` : `Created ${payload.name}`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function openQuickBatchModal(product, onSaved) {
    const defaultExp = STPB.Seed.isoDateOffset(Number(product.default_shelf_life_days || 7));
    openModal({
      title: `Add Stock Batch — ${product.name}`,
      bodyHtml: `
        <form id="quick-batch-form">
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Batch / Lot Code</label>
              <input class="form-control" name="batch_code" value="LOT-${Date.now().toString().slice(-4)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Quantity (${escapeHtml(product.unit)}) *</label>
              <input class="form-control" type="number" step="0.5" min="0.5" name="initial_qty" value="25" required />
            </div>
          </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Production Date</label>
              <input class="form-control" type="date" name="production_date" value="${STPB.Seed.isoDateOffset(0)}" required />
            </div>
            <div class="form-group">
              <label class="form-label">Expiration Date *</label>
              <input class="form-control" type="date" name="expiration_date" value="${defaultExp}" required />
            </div>
          </div>
          <div class="form-group">
            <label class="form-label">Notes</label>
            <input class="form-control" name="notes" placeholder="e.g., Morning cold-room pack" />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button>
        <button type="submit" form="quick-batch-form" class="btn btn-primary">Save Batch</button>
      `,
      onMount(modal) {
        modal.querySelector("#quick-batch-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await STPB.Repo.addProductBatch({
            product_id: product.id,
            batch_code: fd.get("batch_code"),
            initial_qty: fd.get("initial_qty"),
            production_date: fd.get("production_date"),
            expiration_date: fd.get("expiration_date"),
            storage_zone: product.storage_zone,
            notes: fd.get("notes"),
          });
          closeModal();
          toast(`Added batch for ${product.name}`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function renderProducts(container, ctx) {
    const db = STPB.Repo.getState();
    const activeAll = db.products.filter((p) => !p.is_archived);
    const archivedAll = db.products.filter((p) => p.is_archived);

    const counts = {
      all: activeAll.length,
      meat: activeAll.filter((p) => p.category === "meat").length,
      poultry: activeAll.filter((p) => p.category === "poultry").length,
      dairy: activeAll.filter((p) => p.category === "dairy").length,
      archived: archivedAll.length,
    };

    let filtered = currentFilter === "archived" ? archivedAll : activeAll;
    if (["meat", "poultry", "dairy"].includes(currentFilter)) {
      filtered = filtered.filter((p) => p.category === currentFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.storage_zone.toLowerCase().includes(q)
      );
    }

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Catalog &amp; Perishables CRUD</div>
          <h1 class="page-title">Meat, Poultry &amp; Dairy Products</h1>
          <p class="page-subtitle">Create products with sample/camera pictures, update pricing, track earliest expiration, or safely archive records.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" id="btn-create-product">+ Create Product</button>
        </div>
      </div>

      <div class="toolbar">
        <div class="tabs" id="product-filter-tabs">
          <button class="tab-btn ${currentFilter === "all" ? "active" : ""}" data-filter="all">All Active (${counts.all})</button>
          <button class="tab-btn ${currentFilter === "meat" ? "active" : ""}" data-filter="meat">Meat (${counts.meat})</button>
          <button class="tab-btn ${currentFilter === "poultry" ? "active" : ""}" data-filter="poultry">Poultry (${counts.poultry})</button>
          <button class="tab-btn ${currentFilter === "dairy" ? "active" : ""}" data-filter="dairy">Dairy (${counts.dairy})</button>
          <button class="tab-btn ${currentFilter === "archived" ? "active" : ""}" data-filter="archived">Archived (${counts.archived})</button>
        </div>

        <div style="min-width:250px;">
          <input class="form-control" id="product-search-input" type="search" placeholder="Filter by SKU, product or zone..." value="${escapeHtml(searchQuery)}" />
        </div>
      </div>

      ${
        filtered.length === 0
          ? `<div class="card" style="text-align:center;padding:42px;">
               <h3 style="margin:0 0 6px;">No products match this view</h3>
               <p style="color:var(--text-muted);margin:0 0 16px;">Try switching category tabs or create a new Meat, Poultry, or Dairy product.</p>
               <button class="btn btn-primary" id="empty-create-btn">+ Create Product</button>
             </div>`
          : `<div class="product-grid">
              ${filtered
                .map((p) => {
                  const sum = STPB.Repo.getProductStockSummary(p.id);
                  const daysLeft = sum.nextExpiry ? STPB.Repo.daysUntil(sum.nextExpiry) : null;
                  let expBadge = `<span class="badge badge-gray">No stock</span>`;
                  if (sum.sellableQty > 0 && daysLeft !== null) {
                    if (daysLeft <= 3) expBadge = `<span class="badge badge-amber">Exp in ${daysLeft}d</span>`;
                    else expBadge = `<span class="badge badge-green">Fresh (${daysLeft}d)</span>`;
                  } else if (sum.expiredQty > 0) {
                    expBadge = `<span class="badge badge-red">Expired lot</span>`;
                  }

                  return `
                    <article class="product-card ${p.is_archived ? "archived" : ""}">
                      <div class="product-img-wrap">
                        <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" />
                        <span class="product-cat-pill">${categoryBadge(p.category)}</span>
                        <div class="product-expiry-pill">${expBadge}</div>
                      </div>
                      <div class="product-body">
                        <div class="product-sku">${escapeHtml(p.sku)} · ${escapeHtml(p.storage_zone)}</div>
                        <h3 class="product-name">${escapeHtml(p.name)}</h3>
                        <p class="product-desc">${escapeHtml(p.description || "No description provided.")}</p>

                        <div class="product-metrics">
                          <div>
                            <div class="m-label">Selling Price</div>
                            <div class="m-val">${formatMoney(p.unit_price)} / ${escapeHtml(p.unit)}</div>
                          </div>
                          <div>
                            <div class="m-label">Sellable Stock</div>
                            <div class="m-val" style="color:${sum.sellableQty <= p.reorder_level ? "var(--amber-600)" : "var(--text-main)"}">
                              ${sum.sellableQty} ${escapeHtml(p.unit)}
                            </div>
                          </div>
                          <div>
                            <div class="m-label">Next FEFO Expiry</div>
                            <div style="font-size:12px;font-weight:600;">${sum.nextExpiry ? formatDate(sum.nextExpiry) : "—"}</div>
                          </div>
                          <div>
                            <div class="m-label">Shelf Life</div>
                            <div style="font-size:12px;font-weight:600;">${p.default_shelf_life_days} days</div>
                          </div>
                        </div>

                        <div class="product-actions">
                          <button class="btn btn-secondary btn-sm" data-edit="${p.id}">Edit</button>
                          ${
                            !p.is_archived
                              ? `
                                <button class="btn btn-secondary btn-sm" data-addbatch="${p.id}">+ Batch</button>
                                <button class="btn btn-warning btn-sm" data-archive="${p.id}">Archive</button>
                              `
                              : `
                                <button class="btn btn-primary btn-sm" data-restore="${p.id}">Restore</button>
                                <button class="btn btn-danger btn-sm" data-delete="${p.id}">Delete</button>
                              `
                          }
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join("")}
            </div>`
      }
    `;

    const rerender = () => renderProducts(container, ctx);

    container.querySelector("#btn-create-product").addEventListener("click", () => {
      openProductModal(null, rerender);
    });
    const emptyBtn = container.querySelector("#empty-create-btn");
    if (emptyBtn) emptyBtn.addEventListener("click", () => openProductModal(null, rerender));

    container.querySelectorAll("#product-filter-tabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentFilter = btn.getAttribute("data-filter");
        rerender();
      });
    });

    container.querySelector("#product-search-input").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      rerender();
    });

    container.querySelectorAll("[data-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = db.products.find((x) => x.id === btn.getAttribute("data-edit"));
        if (prod) openProductModal(prod, rerender);
      });
    });

    container.querySelectorAll("[data-addbatch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const prod = db.products.find((x) => x.id === btn.getAttribute("data-addbatch"));
        if (prod) openQuickBatchModal(prod, rerender);
      });
    });

    container.querySelectorAll("[data-archive]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = db.products.find((x) => x.id === btn.getAttribute("data-archive"));
        if (!prod) return;
        await STPB.Repo.archiveProduct(prod.id, true);
        toast(`Archived "${prod.name}". Historical batches & sales preserved.`, "info");
        rerender();
      });
    });

    container.querySelectorAll("[data-restore]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = db.products.find((x) => x.id === btn.getAttribute("data-restore"));
        if (!prod) return;
        await STPB.Repo.archiveProduct(prod.id, false);
        toast(`Restored "${prod.name}" to active catalog.`, "success");
        rerender();
      });
    });

    container.querySelectorAll("[data-delete]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = db.products.find((x) => x.id === btn.getAttribute("data-delete"));
        if (!prod) return;
        const res = await STPB.Repo.permanentDeleteProduct(prod.id);
        if (!res.ok) {
          toast(res.message, "error");
        } else {
          toast(`Permanently deleted "${prod.name}".`, "success");
          rerender();
        }
      });
    });

    if (ctx && ctx.params && ctx.params.openCreate) {
      ctx.params.openCreate = false;
      openProductModal(null, rerender);
    }
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderProducts = renderProducts;
  STPB.Views.openProductModal = openProductModal;
})(window);

/**
 * Breeding, Slaughter, Milk & Cheese Production View — Full CRUD & Inventory Linking
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { escapeHtml, formatDate, openModal, closeModal, toast, Icons } = STPB.UI;

  let speciesFilter = "all";

  const SPECIES_LABELS = {
    cattle_dairy: "Dairy Cattle",
    cattle_beef: "Beef Cattle",
    swine: "Swine / Hogs",
    poultry_broiler: "Broiler Poultry",
    poultry_layer: "Layer Poultry",
    goat: "Goats",
  };

  const STAGE_META = {
    breeding: { label: "Breeding / Mating", badge: "badge-purple" },
    gestation_incubation: { label: "Gestation / Incubation", badge: "badge-blue" },
    growing: { label: "Growing / Finishing", badge: "badge-amber" },
    lactating_laying: { label: "Lactating / Laying", badge: "badge-green" },
    ready_for_harvest: { label: "Ready for Slaughter / Harvest", badge: "badge-red" },
    harvested: { label: "Processed / Harvested", badge: "badge-gray" },
    archived: { label: "Archived", badge: "badge-gray" },
  };

  function openAnimalBatchModal(existing = null, onSaved) {
    const isEdit = !!existing;
    const a = existing || {
      batch_code: `ANI-${Date.now().toString().slice(-4)}`,
      name: "",
      species: "cattle_dairy",
      breed: "",
      stage: "breeding",
      headcount: 20,
      mortality_count: 0,
      avg_weight_kg: 120,
      daily_yield_qty: 0,
      daily_yield_unit: "",
      enclosure: "Barn A",
      breeding_date: STPB.Seed.isoDateOffset(0),
      expected_event_date: STPB.Seed.isoDateOffset(90),
      sire_dam_info: "",
      health_status: "healthy",
      last_vaccinated_at: STPB.Seed.isoDateOffset(-14),
      notes: "",
    };

    openModal({
      title: isEdit ? `Edit Animal Batch — ${a.batch_code}` : "Create Breeding / Growing Animal Batch",
      wide: true,
      bodyHtml: `
        <form id="animal-batch-form">
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Batch / Herd Name *</label><input class="form-control" name="name" value="${escapeHtml(a.name)}" required /></div>
            <div class="form-group"><label class="form-label">Batch Code *</label><input class="form-control mono" name="batch_code" value="${escapeHtml(a.batch_code)}" required /></div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Species *</label>
              <select class="form-control" name="species">
                ${Object.entries(SPECIES_LABELS).map(([k, lbl]) => `<option value="${k}" ${a.species === k ? "selected" : ""}>${lbl}</option>`).join("")}
              </select>
            </div>
            <div class="form-group"><label class="form-label">Breed / Strain</label><input class="form-control" name="breed" value="${escapeHtml(a.breed)}" /></div>
            <div class="form-group">
              <label class="form-label">Lifecycle Stage *</label>
              <select class="form-control" name="stage">
                ${Object.entries(STAGE_META).map(([k, m]) => `<option value="${k}" ${a.stage === k ? "selected" : ""}>${m.label}</option>`).join("")}
              </select>
            </div>
          </div>

          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">Headcount *</label><input class="form-control mono" type="number" min="0" name="headcount" value="${a.headcount}" required /></div>
            <div class="form-group"><label class="form-label">Mortality Count</label><input class="form-control mono" type="number" min="0" name="mortality_count" value="${a.mortality_count}" /></div>
            <div class="form-group"><label class="form-label">Avg Weight (kg)</label><input class="form-control mono" type="number" step="0.01" min="0" name="avg_weight_kg" value="${a.avg_weight_kg}" /></div>
          </div>

          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">Barn / Pen / Coop</label><input class="form-control" name="enclosure" value="${escapeHtml(a.enclosure)}" required /></div>
            <div class="form-group"><label class="form-label">Breeding / Start Date</label><input class="form-control" type="date" name="breeding_date" value="${a.breeding_date || ""}" /></div>
            <div class="form-group"><label class="form-label">Expected Birth / Harvest</label><input class="form-control" type="date" name="expected_event_date" value="${a.expected_event_date || ""}" /></div>
          </div>

          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Health Status</label>
              <select class="form-control" name="health_status">
                <option value="healthy" ${a.health_status === "healthy" ? "selected" : ""}>Healthy</option>
                <option value="observation" ${a.health_status === "observation" ? "selected" : ""}>Observation</option>
                <option value="treatment" ${a.health_status === "treatment" ? "selected" : ""}>Under Treatment</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Daily Yield Qty</label><input class="form-control mono" type="number" step="0.1" min="0" name="daily_yield_qty" value="${a.daily_yield_qty}" /></div>
            <div class="form-group"><label class="form-label">Yield Unit (e.g. L/day)</label><input class="form-control" name="daily_yield_unit" value="${escapeHtml(a.daily_yield_unit)}" /></div>
          </div>

          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Sire / Dam / Hatchery Info</label><input class="form-control" name="sire_dam_info" value="${escapeHtml(a.sire_dam_info)}" /></div>
            <div class="form-group"><label class="form-label">Last Vaccination Date</label><input class="form-control" type="date" name="last_vaccinated_at" value="${a.last_vaccinated_at || ""}" /></div>
          </div>

          <div class="form-group" style="margin-bottom:0;"><label class="form-label">Notes</label><input class="form-control" name="notes" value="${escapeHtml(a.notes)}" /></div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="animal-batch-form" class="btn btn-primary">${isEdit ? "Update Batch" : "Save Batch"}</button>`,
      onMount(modal) {
        modal.querySelector("#animal-batch-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = { id: isEdit ? a.id : undefined };
          fd.forEach((v, k) => (payload[k] = v));
          await STPB.Repo.saveAnimalBatch(payload);
          closeModal();
          toast(isEdit ? `Updated ${payload.name}` : `Created ${payload.name}`, "success");
          if (onSaved) onSaved();
        });
      },
    });
  }

  function openLogProductionModal(animalBatch, existingLog = null, onSaved) {
    const db = STPB.Repo.getState();
    const activeProducts = db.products.filter((p) => !p.is_archived);
    const isEdit = !!existingLog;
    const defaultType = existingLog
      ? existingLog.log_type
      : animalBatch.species === "cattle_dairy"
      ? "milk_yield"
      : animalBatch.species === "poultry_layer"
      ? "egg_yield"
      : animalBatch.stage === "ready_for_harvest"
      ? "slaughter_harvest"
      : "weight_check";

    openModal({
      title: isEdit ? `Edit Production Log` : `Log Slaughter / Milk / Cheese / Yield — ${animalBatch.name}`,
      wide: true,
      bodyHtml: `
        <form id="prod-log-form">
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Production Operation *</label>
              <select class="form-control" name="log_type" id="log-type-select">
                <option value="slaughter_harvest" ${defaultType === "slaughter_harvest" ? "selected" : ""}>Slaughter &amp; Dressing (Meat/Poultry)</option>
                <option value="milk_yield" ${defaultType === "milk_yield" ? "selected" : ""}>Milking &amp; Bottling (Dairy Milk)</option>
                <option value="cheese_making" ${defaultType === "cheese_making" ? "selected" : ""}>Cheese &amp; Dairy Processing</option>
                <option value="egg_yield" ${defaultType === "egg_yield" ? "selected" : ""}>Egg Collection &amp; Grading</option>
                <option value="weight_check" ${defaultType === "weight_check" ? "selected" : ""}>Growth / Weight Check</option>
                <option value="feed_log" ${defaultType === "feed_log" ? "selected" : ""}>Feed Consumption</option>
                <option value="health_check" ${defaultType === "health_check" ? "selected" : ""}>Veterinary / Health Check</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Date</label><input class="form-control" type="date" name="log_date" value="${existingLog ? existingLog.log_date : STPB.Seed.isoDateOffset(0)}" required /></div>
            <div class="form-group"><label class="form-label">Feed Used (kg)</label><input class="form-control mono" type="number" step="0.5" min="0" name="feed_kg" value="${existingLog ? existingLog.feed_kg : 45}" /></div>
          </div>

          <div class="form-grid-3">
            <div class="form-group"><label class="form-label">Output Qty (for Stock / POS)</label><input class="form-control mono" type="number" step="0.5" min="0" name="quantity" value="${existingLog ? existingLog.quantity : animalBatch.daily_yield_qty || 50}" /></div>
            <div class="form-group"><label class="form-label">Unit</label><input class="form-control" name="unit" value="${existingLog ? escapeHtml(existingLog.unit) : animalBatch.species === "cattle_dairy" ? "L" : animalBatch.species === "poultry_layer" ? "trays" : "kg"}" /></div>
            <div class="form-group"><label class="form-label">Updated Avg Weight (kg)</label><input class="form-control mono" type="number" step="0.05" min="0" name="avg_weight_kg" value="${existingLog ? existingLog.avg_weight_kg || animalBatch.avg_weight_kg : animalBatch.avg_weight_kg}" /></div>
          </div>

          ${
            !isEdit
              ? `
            <div class="photo-studio" style="margin-bottom:14px;">
              <strong style="font-size:13px;display:block;margin-bottom:8px;">Send Yield Directly to POS &amp; Sellable Inventory (FEFO Batch)</strong>
              <div class="form-grid-3">
                <div class="form-group" style="margin-bottom:0;">
                  <label class="form-label">Target Sellable Product</label>
                  <select class="form-control" name="target_product_id" id="target-product-select">
                    <option value="">-- Log record only --</option>
                    ${activeProducts.map((p) => `<option value="${p.id}" data-days="${p.default_shelf_life_days}">${escapeHtml(p.name)} (${escapeHtml(p.unit)})</option>`).join("")}
                  </select>
                </div>
                <div class="form-group" style="margin-bottom:0;"><label class="form-label">New Batch Code</label><input class="form-control mono" name="output_batch_code" value="PRD-${Date.now().toString().slice(-4)}" /></div>
                <div class="form-group" style="margin-bottom:0;"><label class="form-label">Expiration Date</label><input class="form-control" type="date" name="output_expiration_date" id="output-exp-date" value="${STPB.Seed.isoDateOffset(7)}" /></div>
              </div>
            </div>
          `
              : ""
          }

          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Health Status Update</label>
              <select class="form-control" name="health_status">
                <option value="">Keep current (${escapeHtml(animalBatch.health_status)})</option>
                <option value="healthy">Healthy</option>
                <option value="observation">Observation</option>
                <option value="treatment">Under Treatment</option>
              </select>
            </div>
            <div class="form-group"><label class="form-label">Notes</label><input class="form-control" name="notes" value="${existingLog ? escapeHtml(existingLog.notes) : ""}" /></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" onclick="STPB.UI.closeModal()">Cancel</button><button type="submit" form="prod-log-form" class="btn btn-primary">${isEdit ? "Update Log" : "Save &amp; Update Stock"}</button>`,
      onMount(modal) {
        const targetSelect = modal.querySelector("#target-product-select");
        const expInput = modal.querySelector("#output-exp-date");
        if (targetSelect && expInput) {
          targetSelect.addEventListener("change", () => {
            const opt = targetSelect.selectedOptions[0];
            const days = Number(opt?.getAttribute("data-days") || 7);
            expInput.value = STPB.Seed.isoDateOffset(days);
          });
        }
        modal.querySelector("#prod-log-form").addEventListener("submit", async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const res = await STPB.Repo.logProductionEvent({
            id: isEdit ? existingLog.id : undefined,
            created_at: isEdit ? existingLog.created_at : undefined,
            animal_batch_id: animalBatch.id,
            log_type: fd.get("log_type"),
            log_date: fd.get("log_date"),
            feed_kg: fd.get("feed_kg"),
            quantity: fd.get("quantity"),
            unit: fd.get("unit"),
            avg_weight_kg: fd.get("avg_weight_kg"),
            target_product_id: fd.get("target_product_id"),
            output_batch_code: fd.get("output_batch_code"),
            output_expiration_date: fd.get("output_expiration_date"),
            health_status: fd.get("health_status"),
            notes: fd.get("notes"),
            mark_harvested: fd.get("log_type") === "slaughter_harvest",
          });
          closeModal();
          toast(
            res.createdBatch
              ? `Saved & released batch ${res.createdBatch.batch_code} to POS & Inventory!`
              : isEdit
              ? "Production log updated."
              : "Production log saved.",
            "success"
          );
          if (onSaved) onSaved();
        });
      },
    });
  }

  function renderProduction(container, ctx) {
    const db = STPB.Repo.getState();
    const batches = db.animal_batches;

    const filtered = batches.filter((a) => {
      if (speciesFilter === "all") return true;
      if (speciesFilter === "poultry") return a.species.startsWith("poultry");
      return a.species === speciesFilter;
    });

    const active = batches.filter((a) => a.stage !== "harvested" && a.stage !== "archived");
    const totalHeads = active.reduce((s, a) => s + Number(a.headcount || 0), 0);
    const breedingCount = active.filter((a) => a.stage === "breeding" || a.stage === "gestation_incubation").length;
    const readyCount = active.filter((a) => a.stage === "ready_for_harvest").length;
    const dailyMilk = active.filter((a) => a.species === "cattle_dairy").reduce((s, a) => s + Number(a.daily_yield_qty || 0), 0);
    const dailyEggs = active.filter((a) => a.species === "poultry_layer").reduce((s, a) => s + Number(a.daily_yield_qty || 0), 0);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="page-eyebrow">Breeding · Slaughter · Milking · Cheese</div>
          <h1 class="page-title">Breeding &amp; Animals Production</h1>
          <p class="page-subtitle">Determine what products are ready to sell in POS by logging slaughter cuts, daily milk, cheese batches, and egg grading.</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" id="btn-new-animal-batch">+ New Animal Batch</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Total Active Herd &amp; Flock</span><span class="kpi-icon purple">${Icons.production}</span></div>
          <div class="kpi-value mono">${totalHeads.toLocaleString()}</div>
          <div class="kpi-meta">${active.length} active production batches</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Breeding &amp; Gestation</span><span class="kpi-icon blue">${Icons.sparkles}</span></div>
          <div class="kpi-value mono">${breedingCount} lots</div>
          <div class="kpi-meta">Farrowing, calving &amp; incubation tracking</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Daily Milk &amp; Egg Yield</span><span class="kpi-icon green">${Icons.droplet}</span></div>
          <div class="kpi-value mono">${dailyMilk}L <span style="font-size:13px;color:var(--text-muted)">/ ${dailyEggs} trays</span></div>
          <div class="kpi-meta up">Feeds Dairy Bottling, Cheese &amp; Egg POS</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-top"><span class="kpi-label">Ready for Slaughter / Harvest</span><span class="kpi-icon ${readyCount ? "amber" : "green"}">${Icons.check}</span></div>
          <div class="kpi-value mono">${readyCount}</div>
          <div class="kpi-meta">${readyCount ? "Cleared for meat/poultry processing" : "All growers on schedule"}</div>
        </div>
      </div>

      <div class="toolbar">
        <div class="tabs" id="species-tabs">
          <button class="tab-btn ${speciesFilter === "all" ? "active" : ""}" data-sp="all">All Species (${batches.length})</button>
          <button class="tab-btn ${speciesFilter === "cattle_dairy" ? "active" : ""}" data-sp="cattle_dairy">Dairy Cattle</button>
          <button class="tab-btn ${speciesFilter === "cattle_beef" ? "active" : ""}" data-sp="cattle_beef">Beef Cattle</button>
          <button class="tab-btn ${speciesFilter === "swine" ? "active" : ""}" data-sp="swine">Swine</button>
          <button class="tab-btn ${speciesFilter === "poultry" ? "active" : ""}" data-sp="poultry">Poultry (Broiler &amp; Layer)</button>
          <button class="tab-btn ${speciesFilter === "goat" ? "active" : ""}" data-sp="goat">Goats</button>
        </div>
      </div>

      <div class="card" style="padding:0;overflow:hidden;margin-bottom:22px;">
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Batch &amp; Enclosure</th>
                <th>Species &amp; Breed</th>
                <th>Lifecycle Stage</th>
                <th>Heads / Avg Wt</th>
                <th>Yield / Milestone</th>
                <th>Health</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((a) => {
                  const st = STAGE_META[a.stage] || { label: a.stage, badge: "badge-gray" };
                  const healthBadge = a.health_status === "healthy" ? "badge-green" : a.health_status === "observation" ? "badge-amber" : "badge-red";
                  return `
                    <tr>
                      <td>
                        <div style="font-weight:700;">${escapeHtml(a.name)}</div>
                        <div class="mono" style="font-size:11px;color:var(--text-muted);">${escapeHtml(a.batch_code)} · ${escapeHtml(a.enclosure)}</div>
                      </td>
                      <td>
                        <div style="font-weight:600;">${escapeHtml(SPECIES_LABELS[a.species] || a.species)}</div>
                        <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(a.breed || "—")}</div>
                      </td>
                      <td><span class="badge ${st.badge}">${escapeHtml(st.label)}</span></td>
                      <td>
                        <strong class="mono">${a.headcount.toLocaleString()}</strong> heads
                        <div style="font-size:11.5px;color:var(--text-muted);">Avg ${a.avg_weight_kg} kg · Mort: ${a.mortality_count}</div>
                      </td>
                      <td>
                        ${
                          a.daily_yield_qty > 0
                            ? `<strong class="mono" style="color:var(--green-600);">${a.daily_yield_qty} ${escapeHtml(a.daily_yield_unit)}</strong>`
                            : `<span style="font-size:12px;">Target: ${formatDate(a.expected_event_date)}</span>`
                        }
                        <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(a.sire_dam_info || "")}</div>
                      </td>
                      <td><span class="badge ${healthBadge}">${escapeHtml(a.health_status)}</span></td>
                      <td>
                        <div style="display:flex;gap:6px;flex-wrap:wrap;">
                          <button class="btn btn-primary btn-sm" data-log="${a.id}">Process / Yield</button>
                          <button class="btn btn-secondary btn-sm" data-edit-ani="${a.id}">Edit</button>
                          <button class="btn btn-danger btn-sm" data-del-ani="${a.id}">Delete</button>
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
          <div>
            <h3 class="card-title">Production Logs (Slaughter, Milking, Cheese, Eggs &amp; Weight)</h3>
            <p class="card-subtitle">Full CRUD ledger feeding POS &amp; Inventory batches</p>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr><th>Date</th><th>Animal Batch</th><th>Operation</th><th>Output</th><th>Feed</th><th>Notes</th><th>Actions</th></tr>
            </thead>
            <tbody>
              ${db.production_logs
                .map((l) => {
                  const ab = db.animal_batches.find((x) => x.id === l.animal_batch_id);
                  return `
                    <tr>
                      <td>${formatDate(l.log_date)}</td>
                      <td><strong>${escapeHtml(ab ? ab.name : "Batch")}</strong></td>
                      <td><span class="badge badge-blue">${escapeHtml(l.log_type.replace(/_/g, " "))}</span></td>
                      <td class="mono"><strong>${l.quantity} ${escapeHtml(l.unit)}</strong></td>
                      <td class="mono">${l.feed_kg || 0} kg</td>
                      <td style="color:var(--text-secondary);">${escapeHtml(l.notes || "—")}</td>
                      <td>
                        <div style="display:flex;gap:6px;">
                          ${ab ? `<button class="btn btn-secondary btn-sm" data-edit-log="${l.id}">Edit</button>` : ""}
                          <button class="btn btn-danger btn-sm" data-del-log="${l.id}">Delete</button>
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
    `;

    const rerender = () => renderProduction(container, ctx);

    container.querySelector("#btn-new-animal-batch").addEventListener("click", () => openAnimalBatchModal(null, rerender));
    container.querySelectorAll("#species-tabs .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        speciesFilter = b.getAttribute("data-sp");
        rerender();
      });
    });
    container.querySelectorAll("[data-edit-ani]").forEach((b) => {
      b.addEventListener("click", () => {
        const ab = db.animal_batches.find((x) => x.id === b.getAttribute("data-edit-ani"));
        if (ab) openAnimalBatchModal(ab, rerender);
      });
    });
    container.querySelectorAll("[data-log]").forEach((b) => {
      b.addEventListener("click", () => {
        const ab = db.animal_batches.find((x) => x.id === b.getAttribute("data-log"));
        if (ab) openLogProductionModal(ab, null, rerender);
      });
    });
    container.querySelectorAll("[data-del-ani]").forEach((b) => {
      b.addEventListener("click", async () => {
        const ab = db.animal_batches.find((x) => x.id === b.getAttribute("data-del-ani"));
        if (!ab) return;
        await STPB.Repo.deleteAnimalBatch(ab.id);
        toast(`Deleted animal batch ${ab.batch_code}.`, "info");
        rerender();
      });
    });

    container.querySelectorAll("[data-edit-log]").forEach((b) => {
      b.addEventListener("click", () => {
        const log = db.production_logs.find((x) => x.id === b.getAttribute("data-edit-log"));
        const ab = log && db.animal_batches.find((x) => x.id === log.animal_batch_id);
        if (log && ab) openLogProductionModal(ab, log, rerender);
      });
    });
    container.querySelectorAll("[data-del-log]").forEach((b) => {
      b.addEventListener("click", async () => {
        await STPB.Repo.deleteProductionLog(b.getAttribute("data-del-log"));
        toast("Production log deleted.", "info");
        rerender();
      });
    });
  }

  STPB.Views = STPB.Views || {};
  STPB.Views.renderProduction = renderProduction;
})(window);

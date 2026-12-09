/**
 * S.T.P.B Livestock & Dairy Farm — Unified Data Repository (v2)
 * Full CRUD across Products, Batches, Animals, Production Logs, Suppliers,
 * Purchase Orders, Customers, Staff/Cashiers, Cold Zones, and OTC/Online Sales.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const DB_KEY = "stpb_farm_db_v2";
  const SESSION_KEY = "stpb_auth_session_v2";
/**
 * S.T.P.B Livestock & Dairy Farm — Unified Data Repository (v2)
 * Full CRUD across Products, Batches, Animals, Production Logs, Suppliers,
 * Purchase Orders, Customers, Staff/Cashiers, Cold Zones, and OTC/Online Sales.
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const DB_KEY = "stpb_farm_db_v2";
  const SESSION_KEY = "stpb_auth_session_v2";

  let state = null;
  const listeners = new Set();

  function uuid() {
    if (global.crypto && typeof global.crypto.randomUUID === "function") {
      return global.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 999;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  }

  function computeBatchStatus(batch, warningDays = 3) {
    if (batch.status === "disposed" || batch.status === "quarantined") return batch.status;
    if (Number(batch.remaining_qty) <= 0) return "depleted";
    const diff = daysUntil(batch.expiration_date);
    if (diff < 0) return "expired";
    if (diff <= warningDays) return "expiring_soon";
    return "fresh";
  }

  function refreshAllBatchStatuses() {
    if (!state) return;
    const warnDays = (state.organization && state.organization.expiry_warning_days) || 3;
    (state.product_batches || []).forEach((b) => {
      b.status = computeBatchStatus(b, warnDays);
    });
  }

  function ensureCollections(s) {
    s.suppliers = s.suppliers || [];
    s.purchase_orders = s.purchase_orders || [];
    s.staff = s.staff || [];
    s.customers = s.customers || [];
    s.sales_orders = s.sales_orders || [];
    s.cold_storage_zones = s.cold_storage_zones || [];
    s.production_logs = s.production_logs || [];
    s.animal_batches = s.animal_batches || [];
    s.product_batches = s.product_batches || [];
    s.products = s.products || [];

    // Backfill default passwords if an earlier localStorage snapshot lacks password fields
    const staffDefaults = {
      "janna.paiman@stpb-farm.ph": "StpbAdmin@2026",
      "clarisse.pos@stpb-farm.ph": "Cashier1@2026",
      "rafael.pos@stpb-farm.ph": "Cashier2@2026",
      "marco.v@stpb-farm.ph": "Manager@2026",
      "elena.santos@stpb-farm.ph": "VetTech@2026",
      "teresita.m@stpb-farm.ph": "ColdChain@2026",
    };
    s.staff.forEach((st) => {
      if (!st.password) {
        st.password = staffDefaults[(st.email || "").toLowerCase()] || "Staff@2026";
      }
    });
    const custDefaults = {
      "orders@harborbistro.ph": "Harbor@2026",
      "purchasing@greenleafmart.ph": "GreenLeaf@2026",
      "ramon@eastlinemeats.ph": "Eastline@2026",
      "supply@artisancreamery.ph": "Creamery@2026",
    };
    s.customers.forEach((c) => {
      if (!c.password) {
        c.password = custDefaults[(c.email || "").toLowerCase()] || "Customer@2026";
      }
    });
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        state = ensureCollections(JSON.parse(raw));
      } else {
        state = ensureCollections(STPB.Seed.createInitialDatabase());
        saveState(false);
      }
    } catch {
      state = ensureCollections(STPB.Seed.createInitialDatabase());
    }
    refreshAllBatchStatuses();
    return state;
  }

  function saveState(notify = true) {
    refreshAllBatchStatuses();
    localStorage.setItem(DB_KEY, JSON.stringify(state));
    if (notify) {
      listeners.forEach((fn) => {
        try {
          fn(state);
        } catch (e) {
          console.error(e);
        }
      });
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    if (!state) loadState();
    return state;
  }

  // ---- Auth Session (Supports Admin, Cashier, Staff, and Customer Portal) ----
  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  async function signIn({ workspaceId, email, password, remember }) {
    const cleanWorkspace = (workspaceId || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPass = password || "";

    if (!cleanWorkspace || !cleanEmail || !cleanPass) {
      return { ok: false, message: "Please enter Workspace ID, email, and password." };
    }

    const db = getState();
    const expectedSlug = (db.organization?.slug || STPB.Config.ORG_SLUG).toLowerCase();
    if (cleanWorkspace.toLowerCase() !== expectedSlug) {
      return { ok: false, message: `Unknown Workspace ID "${cleanWorkspace}". Use "${STPB.Config.ORG_SLUG}".` };
    }

    const client = STPB.Supabase.getClient();
    if (client) {
      const { data, error } = await client.auth.signInWithPassword({ email: cleanEmail, password: cleanPass });
      if (error) return { ok: false, message: error.message };

      // Pull latest profiles & customers from Supabase before assigning workspace role
      await syncFromSupabase();
      const liveDb = getState();
      const matchedStaff = (liveDb.staff || []).find((s) => (s.email || "").toLowerCase() === cleanEmail);
      if (matchedStaff && matchedStaff.status === "inactive") {
        await client.auth.signOut().catch(() => {});
        return { ok: false, message: "This staff account is inactive. Contact the Organization Admin." };
      }
      const matchedCust = (liveDb.customers || []).find((c) => (c.email || "").toLowerCase() === cleanEmail);
      const isDefaultAdmin = cleanEmail === STPB.Config.ADMIN_PROFILE.email.toLowerCase();
      const userObj = matchedStaff
        ? matchedStaff
        : matchedCust
        ? {
            id: matchedCust.id,
            full_name: matchedCust.contact_person || matchedCust.name,
            business_name: matchedCust.name,
            role: "Customer",
            email: matchedCust.email,
            phone: matchedCust.phone,
            address: matchedCust.address,
            customer_id: matchedCust.id,
            avatar_url: "",
          }
        : isDefaultAdmin
        ? { ...STPB.Config.ADMIN_PROFILE, id: data.user.id, email: data.user.email }
        : {
            id: data.user.id,
            full_name: data.user.email.split("@")[0],
            role: "Customer",
            email: data.user.email,
            address: "",
            avatar_url: "",
          };
      const session = {
        mode: "supabase",
        workspaceId: cleanWorkspace,
        user: userObj,
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    // Local Credential Check: 1) Staff / Admin / Cashiers, 2) Registered Customers
    const matchedStaff = (db.staff || []).find((s) => s.email.toLowerCase() === cleanEmail);
    if (matchedStaff) {
      if (matchedStaff.status === "inactive") {
        return { ok: false, message: "This staff account is inactive. Contact the Organization Admin." };
      }
      if ((matchedStaff.password || "") !== cleanPass) {
        return { ok: false, message: "Incorrect password for this staff account." };
      }
      const session = {
        mode: "local",
        workspaceId: cleanWorkspace,
        user: matchedStaff,
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    const matchedCust = (db.customers || []).find((c) => (c.email || "").toLowerCase() === cleanEmail);
    if (matchedCust) {
      if ((matchedCust.password || "") !== cleanPass) {
        return { ok: false, message: "Incorrect password for this customer account." };
      }
      const session = {
        mode: "local",
        workspaceId: cleanWorkspace,
        user: {
          id: matchedCust.id,
          full_name: matchedCust.contact_person || matchedCust.name,
          business_name: matchedCust.name,
          role: "Customer",
          email: matchedCust.email,
          phone: matchedCust.phone,
          address: matchedCust.address,
          customer_id: matchedCust.id,
          avatar_url: "",
        },
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    return { ok: false, message: "No account found with that email. Customers can register using the Customer Sign Up tab." };
  }

  async function registerCustomerAccount({ workspaceId, name, contact_person, phone, address, email, password }) {
    const cleanWorkspace = (workspaceId || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const db = getState();
    const expectedSlug = (db.organization?.slug || STPB.Config.ORG_SLUG).toLowerCase();

    if (cleanWorkspace.toLowerCase() !== expectedSlug) {
      return { ok: false, message: `Unknown Workspace ID "${cleanWorkspace}". Use "${STPB.Config.ORG_SLUG}".` };
    }
    if (!name || !cleanEmail || !password || password.length < 6) {
      return { ok: false, message: "Enter your name, valid email, and a password of at least 6 characters." };
    }
    const existsStaff = (db.staff || []).some((s) => s.email.toLowerCase() === cleanEmail);
    const existsCust = (db.customers || []).some((c) => (c.email || "").toLowerCase() === cleanEmail);
    if (existsStaff || existsCust) {
      return { ok: false, message: "An account with this email already exists. Please sign in instead." };
    }

    const client = STPB.Supabase.getClient();
    if (client) {
      const { data: signUpData, error } = await client.auth.signUp({ email: cleanEmail, password });
      if (error) return { ok: false, message: error.message };
      if (!signUpData || !signUpData.session) {
        return {
          ok: false,
          message:
            "Account created in Supabase Auth! Please confirm your email link before signing in (or turn OFF 'Confirm email' under Supabase Authentication -> Providers -> Email for instant sign-up).",
        };
      }
    }

    const customer = await saveCustomer({
      name: name.trim(),
      customer_type: "Online Buyer",
      contact_person: (contact_person || name).trim(),
      phone: (phone || "").trim(),
      email: cleanEmail,
      password,
      address: (address || "").trim(),
    });

    if (client) {
      await syncFromSupabase();
    }

    const session = {
      mode: client ? "supabase" : "local",
      workspaceId: cleanWorkspace,
      user: {
        id: customer.id,
        full_name: customer.contact_person || customer.name,
        business_name: customer.name,
        role: "Customer",
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        customer_id: customer.id,
        avatar_url: "",
      },
      remember: true,
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, session };
  }

  async function signOut() {
    const client = STPB.Supabase.getClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(SESSION_KEY);
  }

  async function syncFromSupabase() {
    const client = STPB.Supabase.getClient();
    if (!client) return { ok: false, message: "Supabase integration is not configured." };
    try {
      const [orgRes, profRes, prodRes, batchRes, aniRes, logRes, supRes, poRes, custRes, salesRes, zoneRes] = await Promise.all([
        client.from("organizations").select("*").eq("id", STPB.Config.ORG_ID).maybeSingle(),
        client.from("profiles").select("*").order("full_name", { ascending: true }),
        client.from("products").select("*").order("created_at", { ascending: false }),
        client.from("product_batches").select("*").order("expiration_date", { ascending: true }),
        client.from("animal_batches").select("*").order("created_at", { ascending: false }),
        client.from("production_logs").select("*").order("log_date", { ascending: false }),
        client.from("suppliers").select("*").order("name", { ascending: true }),
        client.from("purchase_orders").select("*").order("created_at", { ascending: false }),
        client.from("customers").select("*").order("name", { ascending: true }),
        client.from("sales_orders").select("*, items:sales_order_items(*)").order("sold_at", { ascending: false }),
        client.from("cold_storage_zones").select("*").order("zone_name", { ascending: true }),
      ]);
      const db = getState();
      if (!orgRes.error && orgRes.data) db.organization = { ...db.organization, ...orgRes.data };
      if (!profRes.error && profRes.data?.length) db.staff = profRes.data;
      if (!prodRes.error && prodRes.data) db.products = prodRes.data;
      if (!batchRes.error && batchRes.data) db.product_batches = batchRes.data;
      if (!aniRes.error && aniRes.data) db.animal_batches = aniRes.data;
      if (!logRes.error && logRes.data) db.production_logs = logRes.data;
      if (!supRes.error && supRes.data) db.suppliers = supRes.data;
      if (!poRes.error && poRes.data) db.purchase_orders = poRes.data;
      if (!custRes.error && custRes.data) db.customers = custRes.data;
      if (!salesRes.error && salesRes.data) db.sales_orders = salesRes.data;
      if (!zoneRes.error && zoneRes.data) db.cold_storage_zones = zoneRes.data;
      saveState(true);
      return { ok: true, message: "Synced live data from Supabase." };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  }

  /**
   * Pushes the current workspace catalog, animal batches, suppliers, customers,
   * cold zones, and profiles to a newly connected Supabase database.
   */
  async function pushWorkspaceToSupabase() {
    const client = STPB.Supabase.getClient();
    if (!client) return { ok: false, message: "Configure and enable Supabase Live mode first." };
    const db = getState();
    try {
      const orgPayload = {
        id: STPB.Config.ORG_ID,
        slug: db.organization.slug || STPB.Config.ORG_SLUG,
        name: db.organization.name || STPB.Config.ORG_NAME,
        currency: db.organization.currency || "PHP",
        expiry_warning_days: Number(db.organization.expiry_warning_days || 3),
        farm_location: db.organization.farm_location || "",
      };
      const rOrg = await client.from("organizations").upsert(orgPayload);
      if (rOrg.error) throw rOrg.error;

      const cleanStaff = db.staff.map(({ password: _p, ...rest }) => rest);
      if (cleanStaff.length) {
        const rProf = await client.from("profiles").upsert(cleanStaff);
        if (rProf.error) throw rProf.error;
      }
      if (db.products.length) {
        const rProd = await client.from("products").upsert(db.products);
        if (rProd.error) throw rProd.error;
      }
      if (db.animal_batches.length) {
        const rAni = await client.from("animal_batches").upsert(db.animal_batches);
        if (rAni.error) throw rAni.error;
      }
      if (db.suppliers.length) {
        const rSup = await client.from("suppliers").upsert(db.suppliers);
        if (rSup.error) throw rSup.error;
      }
      if (db.purchase_orders.length) {
        const rPo = await client.from("purchase_orders").upsert(db.purchase_orders);
        if (rPo.error) throw rPo.error;
      }
      if (db.product_batches.length) {
        const rBat = await client.from("product_batches").upsert(db.product_batches);
        if (rBat.error) throw rBat.error;
      }
      const cleanCust = db.customers.map(({ password: _p, ...rest }) => rest);
      if (cleanCust.length) {
        const rCust = await client.from("customers").upsert(cleanCust);
        if (rCust.error) throw rCust.error;
      }
      if (db.cold_storage_zones.length) {
        const rZone = await client.from("cold_storage_zones").upsert(db.cold_storage_zones);
        if (rZone.error) throw rZone.error;
      }
      if (db.production_logs.length) {
        const rLogs = await client.from("production_logs").upsert(db.production_logs);
        if (rLogs.error) throw rLogs.error;
      }
      if (db.sales_orders.length) {
        const orderRows = db.sales_orders.map(({ items: _it, ...row }) => row);
        const rOrders = await client.from("sales_orders").upsert(orderRows);
        if (rOrders.error) throw rOrders.error;
        const allItems = [];
        db.sales_orders.forEach((o) => {
          (o.items || []).forEach((it) => {
            allItems.push({
              id: it.id || uuid(),
              order_id: o.id,
              product_id: it.product_id,
              batch_id: it.batch_id || null,
              product_name: it.product_name,
              quantity: it.quantity,
              unit_price: it.unit_price,
              line_total: it.line_total,
            });
          });
        });
        if (allItems.length) {
          const rItems = await client.from("sales_order_items").upsert(allItems);
          if (rItems.error) throw rItems.error;
        }
      }
      return { ok: true, message: "All 12 workspace tables pushed to Supabase successfully!" };
    } catch (err) {
      return { ok: false, message: err.message || "Supabase sync error. Check RLS & schema.sql." };
    }
  }

  async function pushToSupabase(table, operation, payload, matchId) {
    const client = STPB.Supabase.getClient();
    if (!client) return { synced: false };
    try {
      let res;
      if (operation === "upsert") res = await client.from(table).upsert(payload).select();
      else if (operation === "update") res = await client.from(table).update(payload).eq("id", matchId).select();
      else if (operation === "delete") res = await client.from(table).delete().eq("id", matchId);
      if (res && res.error) return { synced: false, error: res.error.message };
      return { synced: true };
    } catch (err) {
      return { synced: false, error: err.message };
    }
  }

  // ---- Product & Batch Summary + Origin Traceability ----
  function getProductStockSummary(productId) {
    const db = getState();
    const batches = db.product_batches.filter((b) => b.product_id === productId);
    const activeBatches = batches.filter((b) => b.status === "fresh" || b.status === "expiring_soon");
    const sellableQty = activeBatches.reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const expiringSoonQty = batches
      .filter((b) => b.status === "expiring_soon")
      .reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const expiredQty = batches
      .filter((b) => b.status === "expired" || b.status === "quarantined")
      .reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const sortedSellable = [...activeBatches].sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));
    const nextBatch = sortedSellable.length ? sortedSellable[0] : null;
    return {
      sellableQty,
      expiringSoonQty,
      expiredQty,
      nextExpiry: nextBatch ? nextBatch.expiration_date : null,
      nextBatch,
      originLabel: nextBatch?.origin_label || (batches[0]?.origin_label || "Farm Inventory"),
      effectivePrice: nextBatch?.markdown_price ? Number(nextBatch.markdown_price) : null,
      batchCount: batches.length,
    };
  }

  function isProductReferenced(productId) {
    const db = getState();
    const hasBatch = db.product_batches.some((b) => b.product_id === productId);
    const hasSale = db.sales_orders.some((o) => (o.items || []).some((i) => i.product_id === productId));
    return { referenced: hasBatch || hasSale, hasBatch, hasSale };
  }

  async function saveProduct(input, initialBatch) {
    const db = getState();
    const now = new Date().toISOString();
    const isEdit = !!input.id;
    const productId = input.id || uuid();
    const uploaded = await STPB.Supabase.uploadProductImage(input.image_url, input.sku || input.name);

    const record = {
      id: productId,
      organization_id: STPB.Config.ORG_ID,
      sku: (input.sku || `SKU-${Date.now().toString().slice(-5)}`).trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category,
      unit: input.unit || "kg",
      unit_price: Number(input.unit_price || 0),
      cost_price: Number(input.cost_price || 0),
      default_shelf_life_days: Math.max(1, Number(input.default_shelf_life_days || 7)),
      storage_zone: input.storage_zone || "Cold Room A (Chiller)",
      reorder_level: Number(input.reorder_level || 15),
      image_url: uploaded.image_url || input.image_url || "assets/products/beef-ribeye.jpg",
      image_path: uploaded.image_path || input.image_path || "",
      description: (input.description || "").trim(),
      is_archived: !!input.is_archived,
      archived_at: input.is_archived ? input.archived_at || now : null,
      created_at: input.created_at || now,
      updated_at: now,
    };

    if (isEdit) {
      const idx = db.products.findIndex((p) => p.id === productId);
      if (idx >= 0) {
        record.created_at = db.products[idx].created_at;
        db.products[idx] = record;
      }
    } else {
      db.products.unshift(record);
    }

    await pushToSupabase("products", "upsert", record, productId);

    if (initialBatch && Number(initialBatch.qty) > 0) {
      await addProductBatch({
        product_id: productId,
        batch_code: initialBatch.batch_code,
        production_date: initialBatch.production_date,
        expiration_date: initialBatch.expiration_date,
        initial_qty: Number(initialBatch.qty),
        storage_zone: record.storage_zone,
        origin_type: initialBatch.origin_type || "farm_production",
        origin_label: initialBatch.origin_label || "Direct Catalog Batch",
        notes: initialBatch.notes || "Initial stock batch",
      });
    } else {
      saveState(true);
    }

    return record;
  }

  async function archiveProduct(productId, archive = true) {
    const db = getState();
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { ok: false, message: "Product not found." };
    const now = new Date().toISOString();
    product.is_archived = archive;
    product.archived_at = archive ? now : null;
    product.updated_at = now;
    saveState(true);
    await pushToSupabase("products", "update", { is_archived: product.is_archived, archived_at: product.archived_at, updated_at: now }, productId);
    return { ok: true, product };
  }

  async function permanentDeleteProduct(productId) {
    const db = getState();
    const ref = isProductReferenced(productId);
    if (ref.referenced) {
      return {
        ok: false,
        message: "Cannot permanently delete: linked Inventory Batches or Sales Orders exist (protected by Supabase FK). Archive it instead.",
      };
    }
    db.products = db.products.filter((p) => p.id !== productId);
    saveState(true);
    await pushToSupabase("products", "delete", null, productId);
    return { ok: true };
  }

  // ---- Product Batches CRUD ----
  async function addProductBatch(input) {
    const db = getState();
    const prod = db.products.find((p) => p.id === input.product_id);
    const prodDate = input.production_date || STPB.Seed.isoDateOffset(0);
    let expDate = input.expiration_date;
    if (!expDate && prod) {
      const d = new Date(prodDate + "T00:00:00");
      d.setDate(d.getDate() + Number(prod.default_shelf_life_days || 7));
      expDate = d.toISOString().slice(0, 10);
    }
    const qty = Number(input.initial_qty || 0);
    const batch = {
      id: uuid(),
      organization_id: STPB.Config.ORG_ID,
      product_id: input.product_id,
      source_animal_batch_id: input.source_animal_batch_id || null,
      source_po_id: input.source_po_id || null,
      origin_type: input.origin_type || "farm_production",
      origin_label: input.origin_label || "Farm Production",
      batch_code: (input.batch_code || `LOT-${Date.now().toString().slice(-5)}`).toUpperCase(),
      production_date: prodDate,
      expiration_date: expDate,
      initial_qty: qty,
      remaining_qty: qty,
      storage_zone: input.storage_zone || (prod ? prod.storage_zone : "Cold Room A (Chiller)"),
      markdown_price: input.markdown_price ? Number(input.markdown_price) : null,
      status: "fresh",
      notes: input.notes || "",
      created_at: new Date().toISOString(),
    };
    batch.status = computeBatchStatus(batch, db.organization.expiry_warning_days);
    db.product_batches.unshift(batch);
    saveState(true);
    await pushToSupabase("product_batches", "upsert", batch, batch.id);
    return batch;
  }

  async function updateBatchAction(batchId, action, payload = {}) {
    const db = getState();
    const batch = db.product_batches.find((b) => b.id === batchId);
    if (!batch) return null;
    if (action === "dispose") {
      batch.status = "disposed";
      batch.remaining_qty = 0;
      batch.notes = payload.notes || `Disposed on ${STPB.Seed.isoDateOffset(0)}`;
    } else if (action === "quarantine") {
      batch.status = "quarantined";
    } else if (action === "markdown") {
      batch.markdown_price = Number(payload.markdown_price || 0) || null;
    } else if (action === "edit") {
      if (payload.batch_code) batch.batch_code = payload.batch_code.trim().toUpperCase();
      if (payload.expiration_date) batch.expiration_date = payload.expiration_date;
      if (payload.storage_zone) batch.storage_zone = payload.storage_zone;
      if (payload.remaining_qty !== undefined) batch.remaining_qty = Math.max(0, Number(payload.remaining_qty));
      if (payload.notes !== undefined) batch.notes = payload.notes;
      batch.status = computeBatchStatus({ ...batch, status: "fresh" }, db.organization.expiry_warning_days);
    }
    saveState(true);
    await pushToSupabase("product_batches", "update", batch, batchId);
    return batch;
  }

  async function deleteProductBatch(batchId) {
    const db = getState();
    db.product_batches = db.product_batches.filter((b) => b.id !== batchId);
    saveState(true);
    await pushToSupabase("product_batches", "delete", null, batchId);
  }

  // ---- Breeding, Slaughter, Milk & Cheese Production CRUD ----
  async function saveAnimalBatch(input) {
    const db = getState();
    const now = new Date().toISOString();
    const isEdit = !!input.id;
    const id = input.id || uuid();
    const record = {
      id,
      organization_id: STPB.Config.ORG_ID,
      batch_code: (input.batch_code || `ANI-${Date.now().toString().slice(-4)}`).toUpperCase(),
      name: input.name.trim(),
      species: input.species,
      breed: (input.breed || "").trim(),
      stage: input.stage,
      headcount: Math.max(0, Number(input.headcount || 0)),
      mortality_count: Math.max(0, Number(input.mortality_count || 0)),
      avg_weight_kg: Number(input.avg_weight_kg || 0),
      daily_yield_qty: Number(input.daily_yield_qty || 0),
      daily_yield_unit: input.daily_yield_unit || "",
      enclosure: (input.enclosure || "Barn A").trim(),
      breeding_date: input.breeding_date || null,
      expected_event_date: input.expected_event_date || null,
      sire_dam_info: (input.sire_dam_info || "").trim(),
      health_status: input.health_status || "healthy",
      last_vaccinated_at: input.last_vaccinated_at || null,
      notes: (input.notes || "").trim(),
      created_at: input.created_at || now,
      updated_at: now,
    };

    if (isEdit) {
      const idx = db.animal_batches.findIndex((a) => a.id === id);
      if (idx >= 0) {
        record.created_at = db.animal_batches[idx].created_at;
        db.animal_batches[idx] = record;
      }
    } else {
      db.animal_batches.unshift(record);
    }
    saveState(true);
    await pushToSupabase("animal_batches", "upsert", record, id);
    return record;
  }

  async function deleteAnimalBatch(id) {
    const db = getState();
    db.animal_batches = db.animal_batches.filter((a) => a.id !== id);
    db.production_logs = db.production_logs.filter((l) => l.animal_batch_id !== id);
    saveState(true);
    await pushToSupabase("animal_batches", "delete", null, id);
  }

  async function logProductionEvent(input) {
    const db = getState();
    const isEdit = !!input.id;
    const logId = input.id || uuid();
    const log = {
      id: logId,
      organization_id: STPB.Config.ORG_ID,
      animal_batch_id: input.animal_batch_id,
      log_date: input.log_date || STPB.Seed.isoDateOffset(0),
      log_type: input.log_type,
      quantity: Number(input.quantity || 0),
      unit: input.unit || "",
      feed_kg: Number(input.feed_kg || 0),
      avg_weight_kg: input.avg_weight_kg ? Number(input.avg_weight_kg) : null,
      notes: (input.notes || "").trim(),
      recorded_by: getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name,
      created_at: input.created_at || new Date().toISOString(),
    };

    if (isEdit) {
      const idx = db.production_logs.findIndex((l) => l.id === logId);
      if (idx >= 0) db.production_logs[idx] = log;
    } else {
      db.production_logs.unshift(log);
    }

    const batch = db.animal_batches.find((a) => a.id === input.animal_batch_id);
    if (batch && !isEdit) {
      if (input.avg_weight_kg) batch.avg_weight_kg = Number(input.avg_weight_kg);
      if (input.log_type === "milk_yield" || input.log_type === "egg_yield") {
        batch.daily_yield_qty = Number(input.quantity || batch.daily_yield_qty);
        batch.daily_yield_unit = (input.unit || "units") + "/day";
      }
      if (input.log_type === "health_check" && input.health_status) {
        batch.health_status = input.health_status;
      }
      if (input.log_type === "slaughter_harvest") {
        if (input.mark_harvested) batch.stage = "harvested";
        if (input.harvest_heads && Number(input.harvest_heads) > 0) {
          batch.headcount = Math.max(0, batch.headcount - Number(input.harvest_heads));
        }
      }
      batch.updated_at = new Date().toISOString();
      await pushToSupabase("animal_batches", "update", batch, batch.id);
    }

    const originMap = {
      slaughter_harvest: ["slaughter_processing", `Slaughter · ${batch ? batch.batch_code : "Farm"}`],
      milk_yield: ["dairy_milking", `Milking · ${batch ? batch.batch_code : "Dairy"}`],
      cheese_making: ["cheese_production", `Cheese Room · ${batch ? batch.batch_code : "Dairy"}`],
      egg_yield: ["egg_collection", `Layer Coop · ${batch ? batch.batch_code : "Poultry"}`],
    };
    const [origin_type, origin_label] = originMap[input.log_type] || ["farm_production", `Production · ${batch ? batch.batch_code : "Farm"}`];

    let createdBatch = null;
    if (!isEdit && input.target_product_id && Number(input.quantity) > 0) {
      createdBatch = await addProductBatch({
        product_id: input.target_product_id,
        source_animal_batch_id: input.animal_batch_id,
        origin_type,
        origin_label,
        batch_code: input.output_batch_code,
        production_date: log.log_date,
        expiration_date: input.output_expiration_date,
        initial_qty: Number(input.quantity),
        notes: `${origin_label} — ${log.notes || "Converted to sellable inventory"}`,
      });
    } else {
      saveState(true);
    }

    await pushToSupabase("production_logs", "upsert", log, log.id);
    return { log, createdBatch };
  }

  async function deleteProductionLog(logId) {
    const db = getState();
    db.production_logs = db.production_logs.filter((l) => l.id !== logId);
    saveState(true);
    await pushToSupabase("production_logs", "delete", null, logId);
  }

  // ---- Suppliers & Admin Purchase Orders CRUD ----
  async function saveSupplier(input) {
    const db = getState();
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      name: input.name.trim(),
      supplier_type: (input.supplier_type || "Livestock & Feed").trim(),
      contact_person: (input.contact_person || "").trim(),
      phone: (input.phone || "").trim(),
      email: (input.email || "").trim(),
      address: (input.address || "").trim(),
      lead_time_days: Math.max(1, Number(input.lead_time_days || 2)),
      created_at: input.created_at || new Date().toISOString(),
    };
    const idx = db.suppliers.findIndex((s) => s.id === record.id);
    if (idx >= 0) db.suppliers[idx] = record;
    else db.suppliers.unshift(record);
    saveState(true);
    await pushToSupabase("suppliers", "upsert", record, record.id);
    return record;
  }

  async function deleteSupplier(id) {
    const db = getState();
    db.suppliers = db.suppliers.filter((s) => s.id !== id);
    saveState(true);
    await pushToSupabase("suppliers", "delete", null, id);
  }

  async function savePurchaseOrder(input) {
    const db = getState();
    const sup = db.suppliers.find((s) => s.id === input.supplier_id);
    const prod = input.product_id ? db.products.find((p) => p.id === input.product_id) : null;
    const qty = Math.max(1, Number(input.quantity || 1));
    const unitCost = Number(input.unit_cost || (prod ? prod.cost_price : 0));

    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      po_number: (input.po_number || `PO-2026-${String(42 + db.purchase_orders.length).padStart(3, "0")}`).toUpperCase(),
      supplier_id: sup ? sup.id : null,
      supplier_name: sup ? sup.name : input.supplier_name || "External Supplier",
      product_id: prod ? prod.id : null,
      item_name: prod ? prod.name : (input.item_name || "").trim(),
      quantity: qty,
      unit: prod ? prod.unit : input.unit || "units",
      unit_cost: unitCost,
      total_cost: Number((qty * unitCost).toFixed(2)),
      expected_date: input.expected_date || STPB.Seed.isoDateOffset(2),
      status: input.status || "Ordered",
      notes: (input.notes || "").trim(),
      ordered_by: getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name,
      created_at: input.created_at || new Date().toISOString(),
    };

    const idx = db.purchase_orders.findIndex((po) => po.id === record.id);
    if (idx >= 0) db.purchase_orders[idx] = record;
    else db.purchase_orders.unshift(record);
    saveState(true);
    await pushToSupabase("purchase_orders", "upsert", record, record.id);
    return record;
  }

  async function receivePurchaseOrder(poId, expirationDate) {
    const db = getState();
    const po = db.purchase_orders.find((p) => p.id === poId);
    if (!po) return { ok: false, message: "Purchase order not found." };
    po.status = "Received";

    let createdBatch = null;
    if (po.product_id) {
      const prod = db.products.find((p) => p.id === po.product_id);
      createdBatch = await addProductBatch({
        product_id: po.product_id,
        source_po_id: po.id,
        origin_type: "supplier_purchase",
        origin_label: `Supplier · ${po.po_number}`,
        batch_code: `SUP-${po.po_number.replace(/[^A-Z0-9]/g, "").slice(-6)}`,
        production_date: STPB.Seed.isoDateOffset(0),
        expiration_date: expirationDate || STPB.Seed.isoDateOffset(prod ? prod.default_shelf_life_days : 7),
        initial_qty: Number(po.quantity),
        notes: `Received from ${po.supplier_name} (${po.po_number})`,
      });
    } else {
      saveState(true);
    }
    await pushToSupabase("purchase_orders", "update", { status: "Received" }, poId);
    return { ok: true, po, createdBatch };
  }

  async function deletePurchaseOrder(poId) {
    const db = getState();
    db.purchase_orders = db.purchase_orders.filter((p) => p.id !== poId);
    saveState(true);
    await pushToSupabase("purchase_orders", "delete", null, poId);
  }

  // ---- Sales & FEFO Deduction (Strict Channel Rules: OTC Cashier vs Online Delivery/Pickup) ----
  async function createSaleOrder({
    customer_id,
    customer_name,
    items,
    discount = 0,
    delivery_fee = 0,
    order_channel = "over_the_counter",
    fulfillment_type = "counter_immediate",
    delivery_address = "",
    pickup_schedule = "",
    payment_method = "Cash",
    amount_tendered = 0,
    payment_status = "Paid",
    notes = "",
  }) {
    // Enforce channel boundary: OTC cashier is strictly counter_immediate; delivery is strictly online
    if (order_channel === "over_the_counter" && fulfillment_type !== "counter_immediate") {
      return { ok: false, message: "Over-the-counter POS only processes immediate counter orders. Deliveries must be placed as Online Orders." };
    }
    if (order_channel === "online" && fulfillment_type === "delivery" && !delivery_address.trim()) {
      return { ok: false, message: "Please enter a delivery address for Online Delivery orders." };
    }
    if (order_channel === "online" && fulfillment_type === "pickup_later" && !pickup_schedule.trim()) {
      return { ok: false, message: "Please select a Pick-Up Later date and time." };
    }

    const db = getState();
    const customer = customer_id ? db.customers.find((c) => c.id === customer_id) : null;
    const orderId = uuid();
    const lineItems = [];
    let subtotal = 0;

    // Validate full stock availability before mutating batches
    for (const reqItem of items) {
      const product = db.products.find((p) => p.id === reqItem.product_id);
      if (!product) continue;
      const needed = Number(reqItem.quantity);
      if (needed <= 0) continue;
      const sum = getProductStockSummary(product.id);
      if (sum.sellableQty < needed) {
        return {
          ok: false,
          message: `Insufficient non-expired stock for ${product.name}. Available: ${sum.sellableQty} ${product.unit}.`,
        };
      }
    }

    const touchedBatches = [];
    for (const reqItem of items) {
      const product = db.products.find((p) => p.id === reqItem.product_id);
      if (!product) continue;
      let needed = Number(reqItem.quantity);
      if (needed <= 0) continue;

      const sellable = db.product_batches
        .filter((b) => b.product_id === product.id && (b.status === "fresh" || b.status === "expiring_soon") && b.remaining_qty > 0)
        .sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));

      for (const batch of sellable) {
        if (needed <= 0) break;
        const take = Math.min(Number(batch.remaining_qty), needed);
        const price = batch.markdown_price ? Number(batch.markdown_price) : Number(product.unit_price);
        batch.remaining_qty = Number((Number(batch.remaining_qty) - take).toFixed(2));
        touchedBatches.push(batch);
        needed = Number((needed - take).toFixed(2));
        const lineTotal = Number((take * price).toFixed(2));
        subtotal += lineTotal;
        lineItems.push({
          id: uuid(),
          order_id: orderId,
          product_id: product.id,
          batch_id: batch.id,
          product_name: product.name,
          quantity: take,
          unit_price: price,
          line_total: lineTotal,
        });
      }
    }

    if (!lineItems.length) {
      return { ok: false, message: "Add at least one product item." };
    }

    const fee = order_channel === "online" && fulfillment_type === "delivery" ? Number(delivery_fee || 0) : 0;
    const totalAmount = Math.max(0, subtotal - Number(discount || 0) + fee);
    const tendered = Number(amount_tendered || totalAmount);
    const changeDue = order_channel === "over_the_counter" ? Math.max(0, tendered - totalAmount) : 0;

    const initialStatus =
      order_channel === "over_the_counter"
        ? "Completed"
        : fulfillment_type === "pickup_later"
        ? "Packing"
        : "Pending Verification";

    const currentUserName = getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name;
    const order = {
      id: orderId,
      organization_id: STPB.Config.ORG_ID,
      invoice_number: `INV-2026-${1049 + db.sales_orders.length}`,
      customer_id: customer ? customer.id : null,
      customer_name: customer ? customer.name : customer_name || (order_channel === "over_the_counter" ? "Walk-in Counter Buyer" : "Online Customer"),
      order_channel,
      fulfillment_type,
      delivery_address: fulfillment_type === "delivery" ? delivery_address.trim() : "",
      pickup_schedule: fulfillment_type === "pickup_later" ? pickup_schedule.trim() : "",
      delivery_fee: fee,
      payment_method,
      amount_tendered: tendered,
      change_due: Number(changeDue.toFixed(2)),
      subtotal,
      discount: Number(discount || 0),
      total_amount: totalAmount,
      payment_status,
      status: initialStatus,
      cashier_name: order_channel === "online" ? "Online Portal" : currentUserName,
      notes: notes.trim(),
      sold_at: new Date().toISOString(),
      items: lineItems,
    };

    db.sales_orders.unshift(order);
    saveState(true);

    // Push order, line items, and deducted FEFO batch quantities to Supabase
    const client = STPB.Supabase.getClient();
    if (client) {
      const { items: orderItems, ...orderRow } = order;
      await pushToSupabase("sales_orders", "upsert", orderRow, order.id);
      if (orderItems.length) {
        await client.from("sales_order_items").upsert(orderItems).catch(() => {});
      }
      for (const b of touchedBatches) {
        await pushToSupabase("product_batches", "update", { remaining_qty: b.remaining_qty, status: b.status }, b.id);
      }
    }
    return { ok: true, order };
  }

  async function updateSaleOrder(orderId, updates) {
    const db = getState();
    const order = db.sales_orders.find((o) => o.id === orderId);
    if (!order) return null;
    if (updates.status) order.status = updates.status;
    if (updates.payment_status) order.payment_status = updates.payment_status;
    if (updates.notes !== undefined) order.notes = updates.notes;
    saveState(true);
    await pushToSupabase("sales_orders", "update", { status: order.status, payment_status: order.payment_status, notes: order.notes }, orderId);
    return order;
  }

  async function deleteSaleOrder(orderId, restoreStock = true) {
    const db = getState();
    const order = db.sales_orders.find((o) => o.id === orderId);
    if (!order) return;
    const restoredBatches = [];
    if (restoreStock && order.items) {
      order.items.forEach((it) => {
        if (it.batch_id) {
          const b = db.product_batches.find((x) => x.id === it.batch_id);
          if (b && b.status !== "disposed") {
            b.remaining_qty = Number((Number(b.remaining_qty) + Number(it.quantity)).toFixed(2));
            restoredBatches.push(b);
          }
        }
      });
    }
    db.sales_orders = db.sales_orders.filter((o) => o.id !== orderId);
    saveState(true);
    for (const b of restoredBatches) {
      await pushToSupabase("product_batches", "update", { remaining_qty: b.remaining_qty, status: b.status }, b.id);
    }
    await pushToSupabase("sales_orders", "delete", null, orderId);
  }

  // ---- Customers CRUD ----
  async function saveCustomer(input) {
    const db = getState();
    const existing = input.id ? db.customers.find((c) => c.id === input.id) : null;
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      name: input.name.trim(),
      customer_type: input.customer_type || "Wholesale",
      contact_person: (input.contact_person || "").trim(),
      phone: (input.phone || "").trim(),
      email: (input.email || "").trim(),
      password: input.password !== undefined ? input.password : existing?.password || "Customer@2026",
      address: (input.address || "").trim(),
      created_at: input.created_at || new Date().toISOString(),
    };
    const idx = db.customers.findIndex((c) => c.id === record.id);
    if (idx >= 0) db.customers[idx] = record;
    else db.customers.unshift(record);
    saveState(true);
    const { password: _pw, ...dbRecord } = record;
    await pushToSupabase("customers", "upsert", dbRecord, record.id);
    return record;
  }

  async function deleteCustomer(id) {
    const db = getState();
    db.customers = db.customers.filter((c) => c.id !== id);
    saveState(true);
    await pushToSupabase("customers", "delete", null, id);
  }

  // ---- Staff & Cashiers CRUD ----
  async function saveStaffMember(input) {
    const db = getState();
    const existing = input.id ? db.staff.find((s) => s.id === input.id) : null;
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      full_name: input.full_name.trim(),
      role: input.role || "Cashier",
      email: input.email.trim(),
      password: input.password && input.password.trim() ? input.password.trim() : existing?.password || "Staff@2026",
      phone: (input.phone || "").trim(),
      pos_pin: (input.pos_pin || "2000").trim(),
      avatar_url: input.avatar_url || "",
      status: input.status || "active",
    };
    const idx = db.staff.findIndex((s) => s.id === record.id);
    if (idx >= 0) db.staff[idx] = record;
    else db.staff.push(record);
    saveState(true);
    const { password: _pw, ...dbRecord } = record;
    await pushToSupabase("profiles", "upsert", dbRecord, record.id);
    return record;
  }

  async function deleteStaffMember(id) {
    if (id === STPB.Config.ADMIN_PROFILE.id) {
      return { ok: false, message: "Primary Organization Admin account cannot be deleted." };
    }
    const db = getState();
    db.staff = db.staff.filter((s) => s.id !== id);
    saveState(true);
    await pushToSupabase("profiles", "delete", null, id);
    return { ok: true };
  }

  // ---- Cold Storage Zones CRUD ----
  async function saveColdZone(input) {
    const db = getState();
    const target = Number(input.target_temp_c ?? 2.0);
    const current = Number(input.current_temp_c ?? target);
    const delta = Math.abs(current - target);
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      zone_name: input.zone_name.trim(),
      target_temp_c: target,
      current_temp_c: current,
      humidity_pct: Number(input.humidity_pct ?? 80),
      status: delta > 2.5 ? "critical" : delta > 1.0 ? "warning" : "optimal",
      updated_at: new Date().toISOString(),
    };
    const idx = db.cold_storage_zones.findIndex((z) => z.id === record.id);
    if (idx >= 0) db.cold_storage_zones[idx] = record;
    else db.cold_storage_zones.push(record);
    saveState(true);
    await pushToSupabase("cold_storage_zones", "upsert", record, record.id);
    return record;
  }

  async function updateColdZone(zoneId, currentTemp, humidity) {
    const db = getState();
    const z = db.cold_storage_zones.find((item) => item.id === zoneId);
    if (!z) return;
    z.current_temp_c = Number(currentTemp);
    z.humidity_pct = Number(humidity ?? z.humidity_pct);
    const delta = Math.abs(z.current_temp_c - z.target_temp_c);
    z.status = delta > 2.5 ? "critical" : delta > 1.0 ? "warning" : "optimal";
    z.updated_at = new Date().toISOString();
    saveState(true);
    await pushToSupabase("cold_storage_zones", "update", { current_temp_c: z.current_temp_c, humidity_pct: z.humidity_pct, status: z.status, updated_at: z.updated_at }, zoneId);
  }

  async function deleteColdZone(zoneId) {
    const db = getState();
    db.cold_storage_zones = db.cold_storage_zones.filter((z) => z.id !== zoneId);
    saveState(true);
    await pushToSupabase("cold_storage_zones", "delete", null, zoneId);
  }

  async function updateSettings({ farm_name, farm_location, expiry_warning_days }) {
    const db = getState();
    if (farm_name) db.organization.name = farm_name.trim();
    if (farm_location) db.organization.farm_location = farm_location.trim();
    if (expiry_warning_days) db.organization.expiry_warning_days = Math.max(1, Number(expiry_warning_days));
    db.organization.updated_at = new Date().toISOString();
    saveState(true);
    await pushToSupabase(
      "organizations",
      "update",
      {
        name: db.organization.name,
        farm_location: db.organization.farm_location,
        expiry_warning_days: db.organization.expiry_warning_days,
        updated_at: db.organization.updated_at,
      },
      STPB.Config.ORG_ID
    );
  }

  function getAlerts() {
    const db = getState();
    const alerts = [];

    db.product_batches.forEach((b) => {
      const prod = db.products.find((p) => p.id === b.product_id);
      if (!prod || prod.is_archived) return;
      if (b.status === "expired") {
        alerts.push({
          severity: "urgent",
          type: "expired",
          title: `${prod.name} (${b.batch_code}) EXPIRED`,
          detail: `Expired ${Math.abs(daysUntil(b.expiration_date))}d ago · ${b.remaining_qty} ${prod.unit} in ${b.storage_zone}`,
          nav: "inventory",
        });
      } else if (b.status === "expiring_soon") {
        const d = daysUntil(b.expiration_date);
        alerts.push({
          severity: d <= 1 ? "urgent" : "warning",
          type: "expiring_soon",
          title: `${prod.name} (${b.batch_code})`,
          detail: `${d === 0 ? "Expires today" : `Expires in ${d} day${d > 1 ? "s" : ""}`} · ${b.remaining_qty} ${prod.unit}`,
          nav: "inventory",
        });
      }
    });

    db.products
      .filter((p) => !p.is_archived)
      .forEach((p) => {
        const sum = getProductStockSummary(p.id);
        if (sum.sellableQty <= 0) {
          alerts.push({
            severity: "urgent",
            type: "out_of_stock",
            title: `${p.name} — Out of sellable stock`,
            detail: `0 ${p.unit} available · Reorder at ${p.reorder_level} ${p.unit}`,
            nav: "suppliers",
          });
        } else if (sum.sellableQty <= p.reorder_level) {
          alerts.push({
            severity: "warning",
            type: "low_stock",
            title: `${p.name} — Low stock`,
            detail: `${sum.sellableQty} ${p.unit} left · ${p.storage_zone}`,
            nav: "suppliers",
          });
        }
      });

    db.animal_batches.forEach((a) => {
      if (a.health_status !== "healthy") {
        alerts.push({
          severity: a.health_status === "treatment" ? "urgent" : "warning",
          type: "animal_health",
          title: `${a.name} (${a.batch_code})`,
          detail: `Health: ${a.health_status} · ${a.enclosure}`,
          nav: "production",
        });
      }
      if (a.expected_event_date && daysUntil(a.expected_event_date) <= 10 && daysUntil(a.expected_event_date) >= 0 && a.stage !== "harvested") {
        alerts.push({
          severity: "info",
          type: "production_due",
          title: `${a.name} — Upcoming milestone`,
          detail: `${a.stage.replace(/_/g, " ")} event in ${daysUntil(a.expected_event_date)} days`,
          nav: "production",
        });
      }
    });

    db.cold_storage_zones.forEach((z) => {
      if (z.status !== "optimal") {
        alerts.push({
          severity: z.status === "critical" ? "urgent" : "warning",
          type: "cold_chain",
          title: `${z.zone_name} temp drift`,
          detail: `Current ${z.current_temp_c}°C (Target ${z.target_temp_c}°C)`,
          nav: "monitoring",
        });
      }
    });

    const rank = { urgent: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  }

  STPB.Repo = {
    getState,
    subscribe,
    getSession,
    signIn,
    registerCustomerAccount,
    signOut,
    syncFromSupabase,
    pushWorkspaceToSupabase,
    daysUntil,
    getProductStockSummary,
    isProductReferenced,
    saveProduct,
    archiveProduct,
    permanentDeleteProduct,
    addProductBatch,
    updateBatchAction,
    deleteProductBatch,
    saveAnimalBatch,
    deleteAnimalBatch,
    logProductionEvent,
    deleteProductionLog,
    saveSupplier,
    deleteSupplier,
    savePurchaseOrder,
    receivePurchaseOrder,
    deletePurchaseOrder,
    createSaleOrder,
    updateSaleOrder,
    deleteSaleOrder,
    saveCustomer,
    deleteCustomer,
    saveStaffMember,
    deleteStaffMember,
    saveColdZone,
    updateColdZone,
    deleteColdZone,
    updateSettings,
    getAlerts,
  };
})(window);

  let state = null;
  const listeners = new Set();

  function uuid() {
    if (global.crypto && typeof global.crypto.randomUUID === "function") {
      return global.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function daysUntil(dateStr) {
    if (!dateStr) return 999;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + "T00:00:00");
    return Math.round((target - today) / (1000 * 60 * 60 * 24));
  }

  function computeBatchStatus(batch, warningDays = 3) {
    if (batch.status === "disposed" || batch.status === "quarantined") return batch.status;
    if (Number(batch.remaining_qty) <= 0) return "depleted";
    const diff = daysUntil(batch.expiration_date);
    if (diff < 0) return "expired";
    if (diff <= warningDays) return "expiring_soon";
    return "fresh";
  }

  function refreshAllBatchStatuses() {
    if (!state) return;
    const warnDays = (state.organization && state.organization.expiry_warning_days) || 3;
    (state.product_batches || []).forEach((b) => {
      b.status = computeBatchStatus(b, warnDays);
    });
  }

  function ensureCollections(s) {
    s.suppliers = s.suppliers || [];
    s.purchase_orders = s.purchase_orders || [];
    s.staff = s.staff || [];
    s.customers = s.customers || [];
    s.sales_orders = s.sales_orders || [];
    s.cold_storage_zones = s.cold_storage_zones || [];
    s.production_logs = s.production_logs || [];
    s.animal_batches = s.animal_batches || [];
    s.product_batches = s.product_batches || [];
    s.products = s.products || [];

    // Backfill default passwords if an earlier localStorage snapshot lacks password fields
    const staffDefaults = {
      "janna.paiman@stpb-farm.ph": "StpbAdmin@2026",
      "clarisse.pos@stpb-farm.ph": "Cashier1@2026",
      "rafael.pos@stpb-farm.ph": "Cashier2@2026",
      "marco.v@stpb-farm.ph": "Manager@2026",
      "elena.santos@stpb-farm.ph": "VetTech@2026",
      "teresita.m@stpb-farm.ph": "ColdChain@2026",
    };
    s.staff.forEach((st) => {
      if (!st.password) {
        st.password = staffDefaults[(st.email || "").toLowerCase()] || "Staff@2026";
      }
    });
    const custDefaults = {
      "orders@harborbistro.ph": "Harbor@2026",
      "purchasing@greenleafmart.ph": "GreenLeaf@2026",
      "ramon@eastlinemeats.ph": "Eastline@2026",
      "supply@artisancreamery.ph": "Creamery@2026",
    };
    s.customers.forEach((c) => {
      if (!c.password) {
        c.password = custDefaults[(c.email || "").toLowerCase()] || "Customer@2026";
      }
    });
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        state = ensureCollections(JSON.parse(raw));
      } else {
        state = ensureCollections(STPB.Seed.createInitialDatabase());
        saveState(false);
      }
    } catch {
      state = ensureCollections(STPB.Seed.createInitialDatabase());
    }
    refreshAllBatchStatuses();
    return state;
  }

  function saveState(notify = true) {
    refreshAllBatchStatuses();
    localStorage.setItem(DB_KEY, JSON.stringify(state));
    if (notify) {
      listeners.forEach((fn) => {
        try {
          fn(state);
        } catch (e) {
          console.error(e);
        }
      });
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getState() {
    if (!state) loadState();
    return state;
  }

  // ---- Auth Session (Supports Admin, Cashier, Staff, and Customer Portal) ----
  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    } catch {
      return null;
    }
  }

  async function signIn({ workspaceId, email, password, remember }) {
    const cleanWorkspace = (workspaceId || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const cleanPass = password || "";

    if (!cleanWorkspace || !cleanEmail || !cleanPass) {
      return { ok: false, message: "Please enter Workspace ID, email, and password." };
    }

    const db = getState();
    const expectedSlug = (db.organization?.slug || STPB.Config.ORG_SLUG).toLowerCase();
    if (cleanWorkspace.toLowerCase() !== expectedSlug) {
      return { ok: false, message: `Unknown Workspace ID "${cleanWorkspace}". Use "${STPB.Config.ORG_SLUG}".` };
    }

    const client = STPB.Supabase.getClient();
    if (client) {
      const { data, error } = await client.auth.signInWithPassword({ email: cleanEmail, password: cleanPass });
      if (error) return { ok: false, message: error.message };

      // Pull latest profiles & customers from Supabase before assigning workspace role
      await syncFromSupabase();
      const liveDb = getState();
      const matchedStaff = (liveDb.staff || []).find((s) => (s.email || "").toLowerCase() === cleanEmail);
      if (matchedStaff && matchedStaff.status === "inactive") {
        await client.auth.signOut().catch(() => {});
        return { ok: false, message: "This staff account is inactive. Contact the Organization Admin." };
      }
      const matchedCust = (liveDb.customers || []).find((c) => (c.email || "").toLowerCase() === cleanEmail);
      const isDefaultAdmin = cleanEmail === STPB.Config.ADMIN_PROFILE.email.toLowerCase();
      const userObj = matchedStaff
        ? matchedStaff
        : matchedCust
        ? {
            id: matchedCust.id,
            full_name: matchedCust.contact_person || matchedCust.name,
            business_name: matchedCust.name,
            role: "Customer",
            email: matchedCust.email,
            phone: matchedCust.phone,
            address: matchedCust.address,
            customer_id: matchedCust.id,
            avatar_url: "",
          }
        : isDefaultAdmin
        ? { ...STPB.Config.ADMIN_PROFILE, id: data.user.id, email: data.user.email }
        : {
            id: data.user.id,
            full_name: data.user.email.split("@")[0],
            role: "Customer",
            email: data.user.email,
            address: "",
            avatar_url: "",
          };
      const session = {
        mode: "supabase",
        workspaceId: cleanWorkspace,
        user: userObj,
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    // Local Credential Check: 1) Staff / Admin / Cashiers, 2) Registered Customers
    const matchedStaff = (db.staff || []).find((s) => s.email.toLowerCase() === cleanEmail);
    if (matchedStaff) {
      if (matchedStaff.status === "inactive") {
        return { ok: false, message: "This staff account is inactive. Contact the Organization Admin." };
      }
      if ((matchedStaff.password || "") !== cleanPass) {
        return { ok: false, message: "Incorrect password for this staff account." };
      }
      const session = {
        mode: "local",
        workspaceId: cleanWorkspace,
        user: matchedStaff,
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    const matchedCust = (db.customers || []).find((c) => (c.email || "").toLowerCase() === cleanEmail);
    if (matchedCust) {
      if ((matchedCust.password || "") !== cleanPass) {
        return { ok: false, message: "Incorrect password for this customer account." };
      }
      const session = {
        mode: "local",
        workspaceId: cleanWorkspace,
        user: {
          id: matchedCust.id,
          full_name: matchedCust.contact_person || matchedCust.name,
          business_name: matchedCust.name,
          role: "Customer",
          email: matchedCust.email,
          phone: matchedCust.phone,
          address: matchedCust.address,
          customer_id: matchedCust.id,
          avatar_url: "",
        },
        remember: !!remember,
        signedInAt: new Date().toISOString(),
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      return { ok: true, session };
    }

    return { ok: false, message: "No account found with that email. Customers can register using the Customer Sign Up tab." };
  }

  async function registerCustomerAccount({ workspaceId, name, contact_person, phone, address, email, password }) {
    const cleanWorkspace = (workspaceId || "").trim();
    const cleanEmail = (email || "").trim().toLowerCase();
    const db = getState();
    const expectedSlug = (db.organization?.slug || STPB.Config.ORG_SLUG).toLowerCase();

    if (cleanWorkspace.toLowerCase() !== expectedSlug) {
      return { ok: false, message: `Unknown Workspace ID "${cleanWorkspace}". Use "${STPB.Config.ORG_SLUG}".` };
    }
    if (!name || !cleanEmail || !password || password.length < 6) {
      return { ok: false, message: "Enter your name, valid email, and a password of at least 6 characters." };
    }
    const existsStaff = (db.staff || []).some((s) => s.email.toLowerCase() === cleanEmail);
    const existsCust = (db.customers || []).some((c) => (c.email || "").toLowerCase() === cleanEmail);
    if (existsStaff || existsCust) {
      return { ok: false, message: "An account with this email already exists. Please sign in instead." };
    }

    const client = STPB.Supabase.getClient();
    if (client) {
      const { data: signUpData, error } = await client.auth.signUp({ email: cleanEmail, password });
      if (error) return { ok: false, message: error.message };
      if (!signUpData || !signUpData.session) {
        return {
          ok: false,
          message:
            "Account created in Supabase Auth! Please confirm your email link before signing in (or turn OFF 'Confirm email' under Supabase Authentication -> Providers -> Email for instant sign-up).",
        };
      }
    }

    const customer = await saveCustomer({
      name: name.trim(),
      customer_type: "Online Buyer",
      contact_person: (contact_person || name).trim(),
      phone: (phone || "").trim(),
      email: cleanEmail,
      password,
      address: (address || "").trim(),
    });

    const session = {
      mode: client ? "supabase" : "local",
      workspaceId: cleanWorkspace,
      user: {
        id: customer.id,
        full_name: customer.contact_person || customer.name,
        business_name: customer.name,
        role: "Customer",
        email: customer.email,
        phone: customer.phone,
        address: customer.address,
        customer_id: customer.id,
        avatar_url: "",
      },
      remember: true,
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return { ok: true, session };
  }

  async function signOut() {
    const client = STPB.Supabase.getClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    localStorage.removeItem(SESSION_KEY);
  }

  async function syncFromSupabase() {
    const client = STPB.Supabase.getClient();
    if (!client) return { ok: false, message: "Supabase integration is not configured." };
    try {
      const [orgRes, profRes, prodRes, batchRes, aniRes, logRes, supRes, poRes, custRes, salesRes, zoneRes] = await Promise.all([
        client.from("organizations").select("*").eq("id", STPB.Config.ORG_ID).maybeSingle(),
        client.from("profiles").select("*").order("full_name", { ascending: true }),
        client.from("products").select("*").order("created_at", { ascending: false }),
        client.from("product_batches").select("*").order("expiration_date", { ascending: true }),
        client.from("animal_batches").select("*").order("created_at", { ascending: false }),
        client.from("production_logs").select("*").order("log_date", { ascending: false }),
        client.from("suppliers").select("*").order("name", { ascending: true }),
        client.from("purchase_orders").select("*").order("created_at", { ascending: false }),
        client.from("customers").select("*").order("name", { ascending: true }),
        client.from("sales_orders").select("*, items:sales_order_items(*)").order("sold_at", { ascending: false }),
        client.from("cold_storage_zones").select("*").order("zone_name", { ascending: true }),
      ]);
      const db = getState();
      if (!orgRes.error && orgRes.data) db.organization = { ...db.organization, ...orgRes.data };
      if (!profRes.error && profRes.data?.length) db.staff = profRes.data;
      if (!prodRes.error && prodRes.data) db.products = prodRes.data;
      if (!batchRes.error && batchRes.data) db.product_batches = batchRes.data;
      if (!aniRes.error && aniRes.data) db.animal_batches = aniRes.data;
      if (!logRes.error && logRes.data) db.production_logs = logRes.data;
      if (!supRes.error && supRes.data) db.suppliers = supRes.data;
      if (!poRes.error && poRes.data) db.purchase_orders = poRes.data;
      if (!custRes.error && custRes.data) db.customers = custRes.data;
      if (!salesRes.error && salesRes.data) db.sales_orders = salesRes.data;
      if (!zoneRes.error && zoneRes.data) db.cold_storage_zones = zoneRes.data;
      saveState(true);
      return { ok: true, message: "Synced live data from Supabase." };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  }

  /**
   * Pushes the current workspace catalog, animal batches, suppliers, customers,
   * cold zones, and profiles to a newly connected Supabase database.
   */
  async function pushWorkspaceToSupabase() {
    const client = STPB.Supabase.getClient();
    if (!client) return { ok: false, message: "Configure and enable Supabase Live mode first." };
    const db = getState();
    try {
      const orgPayload = {
        id: STPB.Config.ORG_ID,
        slug: db.organization.slug || STPB.Config.ORG_SLUG,
        name: db.organization.name || STPB.Config.ORG_NAME,
        currency: db.organization.currency || "PHP",
        expiry_warning_days: Number(db.organization.expiry_warning_days || 3),
        farm_location: db.organization.farm_location || "",
      };
      const rOrg = await client.from("organizations").upsert(orgPayload);
      if (rOrg.error) throw rOrg.error;

      const cleanStaff = db.staff.map(({ password: _p, ...rest }) => rest);
      if (cleanStaff.length) {
        const rProf = await client.from("profiles").upsert(cleanStaff);
        if (rProf.error) throw rProf.error;
      }
      if (db.products.length) {
        const rProd = await client.from("products").upsert(db.products);
        if (rProd.error) throw rProd.error;
      }
      if (db.animal_batches.length) {
        const rAni = await client.from("animal_batches").upsert(db.animal_batches);
        if (rAni.error) throw rAni.error;
      }
      if (db.suppliers.length) {
        const rSup = await client.from("suppliers").upsert(db.suppliers);
        if (rSup.error) throw rSup.error;
      }
      if (db.purchase_orders.length) {
        const rPo = await client.from("purchase_orders").upsert(db.purchase_orders);
        if (rPo.error) throw rPo.error;
      }
      if (db.product_batches.length) {
        const rBat = await client.from("product_batches").upsert(db.product_batches);
        if (rBat.error) throw rBat.error;
      }
      const cleanCust = db.customers.map(({ password: _p, ...rest }) => rest);
      if (cleanCust.length) {
        const rCust = await client.from("customers").upsert(cleanCust);
        if (rCust.error) throw rCust.error;
      }
      if (db.cold_storage_zones.length) {
        const rZone = await client.from("cold_storage_zones").upsert(db.cold_storage_zones);
        if (rZone.error) throw rZone.error;
      }
      if (db.production_logs.length) {
        const rLogs = await client.from("production_logs").upsert(db.production_logs);
        if (rLogs.error) throw rLogs.error;
      }
      if (db.sales_orders.length) {
        const orderRows = db.sales_orders.map(({ items: _it, ...row }) => row);
        const rOrders = await client.from("sales_orders").upsert(orderRows);
        if (rOrders.error) throw rOrders.error;
        const allItems = [];
        db.sales_orders.forEach((o) => {
          (o.items || []).forEach((it) => {
            allItems.push({
              id: it.id || uuid(),
              order_id: o.id,
              product_id: it.product_id,
              batch_id: it.batch_id || null,
              product_name: it.product_name,
              quantity: it.quantity,
              unit_price: it.unit_price,
              line_total: it.line_total,
            });
          });
        });
        if (allItems.length) {
          const rItems = await client.from("sales_order_items").upsert(allItems);
          if (rItems.error) throw rItems.error;
        }
      }
      return { ok: true, message: "All 12 workspace tables pushed to Supabase successfully!" };
    } catch (err) {
      return { ok: false, message: err.message || "Supabase sync error. Check RLS & schema.sql." };
    }
  }

  async function pushToSupabase(table, operation, payload, matchId) {
    const client = STPB.Supabase.getClient();
    if (!client) return { synced: false };
    try {
      let res;
      if (operation === "upsert") res = await client.from(table).upsert(payload).select();
      else if (operation === "update") res = await client.from(table).update(payload).eq("id", matchId).select();
      else if (operation === "delete") res = await client.from(table).delete().eq("id", matchId);
      if (res && res.error) return { synced: false, error: res.error.message };
      return { synced: true };
    } catch (err) {
      return { synced: false, error: err.message };
    }
  }

  // ---- Product & Batch Summary + Origin Traceability ----
  function getProductStockSummary(productId) {
    const db = getState();
    const batches = db.product_batches.filter((b) => b.product_id === productId);
    const activeBatches = batches.filter((b) => b.status === "fresh" || b.status === "expiring_soon");
    const sellableQty = activeBatches.reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const expiringSoonQty = batches
      .filter((b) => b.status === "expiring_soon")
      .reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const expiredQty = batches
      .filter((b) => b.status === "expired" || b.status === "quarantined")
      .reduce((sum, b) => sum + Number(b.remaining_qty || 0), 0);
    const sortedSellable = [...activeBatches].sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));
    const nextBatch = sortedSellable.length ? sortedSellable[0] : null;
    return {
      sellableQty,
      expiringSoonQty,
      expiredQty,
      nextExpiry: nextBatch ? nextBatch.expiration_date : null,
      nextBatch,
      originLabel: nextBatch?.origin_label || (batches[0]?.origin_label || "Farm Inventory"),
      effectivePrice: nextBatch?.markdown_price ? Number(nextBatch.markdown_price) : null,
      batchCount: batches.length,
    };
  }

  function isProductReferenced(productId) {
    const db = getState();
    const hasBatch = db.product_batches.some((b) => b.product_id === productId);
    const hasSale = db.sales_orders.some((o) => (o.items || []).some((i) => i.product_id === productId));
    return { referenced: hasBatch || hasSale, hasBatch, hasSale };
  }

  async function saveProduct(input, initialBatch) {
    const db = getState();
    const now = new Date().toISOString();
    const isEdit = !!input.id;
    const productId = input.id || uuid();
    const uploaded = await STPB.Supabase.uploadProductImage(input.image_url, input.sku || input.name);

    const record = {
      id: productId,
      organization_id: STPB.Config.ORG_ID,
      sku: (input.sku || `SKU-${Date.now().toString().slice(-5)}`).trim().toUpperCase(),
      name: input.name.trim(),
      category: input.category,
      unit: input.unit || "kg",
      unit_price: Number(input.unit_price || 0),
      cost_price: Number(input.cost_price || 0),
      default_shelf_life_days: Math.max(1, Number(input.default_shelf_life_days || 7)),
      storage_zone: input.storage_zone || "Cold Room A (Chiller)",
      reorder_level: Number(input.reorder_level || 15),
      image_url: uploaded.image_url || input.image_url || "assets/products/beef-ribeye.jpg",
      image_path: uploaded.image_path || input.image_path || "",
      description: (input.description || "").trim(),
      is_archived: !!input.is_archived,
      archived_at: input.is_archived ? input.archived_at || now : null,
      created_at: input.created_at || now,
      updated_at: now,
    };

    if (isEdit) {
      const idx = db.products.findIndex((p) => p.id === productId);
      if (idx >= 0) {
        record.created_at = db.products[idx].created_at;
        db.products[idx] = record;
      }
    } else {
      db.products.unshift(record);
    }

    await pushToSupabase("products", "upsert", record, productId);

    if (initialBatch && Number(initialBatch.qty) > 0) {
      await addProductBatch({
        product_id: productId,
        batch_code: initialBatch.batch_code,
        production_date: initialBatch.production_date,
        expiration_date: initialBatch.expiration_date,
        initial_qty: Number(initialBatch.qty),
        storage_zone: record.storage_zone,
        origin_type: initialBatch.origin_type || "farm_production",
        origin_label: initialBatch.origin_label || "Direct Catalog Batch",
        notes: initialBatch.notes || "Initial stock batch",
      });
    } else {
      saveState(true);
    }

    return record;
  }

  async function archiveProduct(productId, archive = true) {
    const db = getState();
    const product = db.products.find((p) => p.id === productId);
    if (!product) return { ok: false, message: "Product not found." };
    const now = new Date().toISOString();
    product.is_archived = archive;
    product.archived_at = archive ? now : null;
    product.updated_at = now;
    saveState(true);
    await pushToSupabase("products", "update", { is_archived: product.is_archived, archived_at: product.archived_at, updated_at: now }, productId);
    return { ok: true, product };
  }

  async function permanentDeleteProduct(productId) {
    const db = getState();
    const ref = isProductReferenced(productId);
    if (ref.referenced) {
      return {
        ok: false,
        message: "Cannot permanently delete: linked Inventory Batches or Sales Orders exist (protected by Supabase FK). Archive it instead.",
      };
    }
    db.products = db.products.filter((p) => p.id !== productId);
    saveState(true);
    await pushToSupabase("products", "delete", null, productId);
    return { ok: true };
  }

  // ---- Product Batches CRUD ----
  async function addProductBatch(input) {
    const db = getState();
    const prod = db.products.find((p) => p.id === input.product_id);
    const prodDate = input.production_date || STPB.Seed.isoDateOffset(0);
    let expDate = input.expiration_date;
    if (!expDate && prod) {
      const d = new Date(prodDate + "T00:00:00");
      d.setDate(d.getDate() + Number(prod.default_shelf_life_days || 7));
      expDate = d.toISOString().slice(0, 10);
    }
    const qty = Number(input.initial_qty || 0);
    const batch = {
      id: uuid(),
      organization_id: STPB.Config.ORG_ID,
      product_id: input.product_id,
      source_animal_batch_id: input.source_animal_batch_id || null,
      source_po_id: input.source_po_id || null,
      origin_type: input.origin_type || "farm_production",
      origin_label: input.origin_label || "Farm Production",
      batch_code: (input.batch_code || `LOT-${Date.now().toString().slice(-5)}`).toUpperCase(),
      production_date: prodDate,
      expiration_date: expDate,
      initial_qty: qty,
      remaining_qty: qty,
      storage_zone: input.storage_zone || (prod ? prod.storage_zone : "Cold Room A (Chiller)"),
      markdown_price: input.markdown_price ? Number(input.markdown_price) : null,
      status: "fresh",
      notes: input.notes || "",
      created_at: new Date().toISOString(),
    };
    batch.status = computeBatchStatus(batch, db.organization.expiry_warning_days);
    db.product_batches.unshift(batch);
    saveState(true);
    await pushToSupabase("product_batches", "upsert", batch, batch.id);
    return batch;
  }

  async function updateBatchAction(batchId, action, payload = {}) {
    const db = getState();
    const batch = db.product_batches.find((b) => b.id === batchId);
    if (!batch) return null;
    if (action === "dispose") {
      batch.status = "disposed";
      batch.remaining_qty = 0;
      batch.notes = payload.notes || `Disposed on ${STPB.Seed.isoDateOffset(0)}`;
    } else if (action === "quarantine") {
      batch.status = "quarantined";
    } else if (action === "markdown") {
      batch.markdown_price = Number(payload.markdown_price || 0) || null;
    } else if (action === "edit") {
      if (payload.batch_code) batch.batch_code = payload.batch_code.trim().toUpperCase();
      if (payload.expiration_date) batch.expiration_date = payload.expiration_date;
      if (payload.storage_zone) batch.storage_zone = payload.storage_zone;
      if (payload.remaining_qty !== undefined) batch.remaining_qty = Math.max(0, Number(payload.remaining_qty));
      if (payload.notes !== undefined) batch.notes = payload.notes;
      batch.status = computeBatchStatus({ ...batch, status: "fresh" }, db.organization.expiry_warning_days);
    }
    saveState(true);
    await pushToSupabase("product_batches", "update", batch, batchId);
    return batch;
  }

  async function deleteProductBatch(batchId) {
    const db = getState();
    db.product_batches = db.product_batches.filter((b) => b.id !== batchId);
    saveState(true);
    await pushToSupabase("product_batches", "delete", null, batchId);
  }

  // ---- Breeding, Slaughter, Milk & Cheese Production CRUD ----
  async function saveAnimalBatch(input) {
    const db = getState();
    const now = new Date().toISOString();
    const isEdit = !!input.id;
    const id = input.id || uuid();
    const record = {
      id,
      organization_id: STPB.Config.ORG_ID,
      batch_code: (input.batch_code || `ANI-${Date.now().toString().slice(-4)}`).toUpperCase(),
      name: input.name.trim(),
      species: input.species,
      breed: (input.breed || "").trim(),
      stage: input.stage,
      headcount: Math.max(0, Number(input.headcount || 0)),
      mortality_count: Math.max(0, Number(input.mortality_count || 0)),
      avg_weight_kg: Number(input.avg_weight_kg || 0),
      daily_yield_qty: Number(input.daily_yield_qty || 0),
      daily_yield_unit: input.daily_yield_unit || "",
      enclosure: (input.enclosure || "Barn A").trim(),
      breeding_date: input.breeding_date || null,
      expected_event_date: input.expected_event_date || null,
      sire_dam_info: (input.sire_dam_info || "").trim(),
      health_status: input.health_status || "healthy",
      last_vaccinated_at: input.last_vaccinated_at || null,
      notes: (input.notes || "").trim(),
      created_at: input.created_at || now,
      updated_at: now,
    };

    if (isEdit) {
      const idx = db.animal_batches.findIndex((a) => a.id === id);
      if (idx >= 0) {
        record.created_at = db.animal_batches[idx].created_at;
        db.animal_batches[idx] = record;
      }
    } else {
      db.animal_batches.unshift(record);
    }
    saveState(true);
    await pushToSupabase("animal_batches", "upsert", record, id);
    return record;
  }

  async function deleteAnimalBatch(id) {
    const db = getState();
    db.animal_batches = db.animal_batches.filter((a) => a.id !== id);
    db.production_logs = db.production_logs.filter((l) => l.animal_batch_id !== id);
    saveState(true);
    await pushToSupabase("animal_batches", "delete", null, id);
  }

  async function logProductionEvent(input) {
    const db = getState();
    const isEdit = !!input.id;
    const logId = input.id || uuid();
    const log = {
      id: logId,
      organization_id: STPB.Config.ORG_ID,
      animal_batch_id: input.animal_batch_id,
      log_date: input.log_date || STPB.Seed.isoDateOffset(0),
      log_type: input.log_type,
      quantity: Number(input.quantity || 0),
      unit: input.unit || "",
      feed_kg: Number(input.feed_kg || 0),
      avg_weight_kg: input.avg_weight_kg ? Number(input.avg_weight_kg) : null,
      notes: (input.notes || "").trim(),
      recorded_by: getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name,
      created_at: input.created_at || new Date().toISOString(),
    };

    if (isEdit) {
      const idx = db.production_logs.findIndex((l) => l.id === logId);
      if (idx >= 0) db.production_logs[idx] = log;
    } else {
      db.production_logs.unshift(log);
    }

    const batch = db.animal_batches.find((a) => a.id === input.animal_batch_id);
    if (batch && !isEdit) {
      if (input.avg_weight_kg) batch.avg_weight_kg = Number(input.avg_weight_kg);
      if (input.log_type === "milk_yield" || input.log_type === "egg_yield") {
        batch.daily_yield_qty = Number(input.quantity || batch.daily_yield_qty);
        batch.daily_yield_unit = (input.unit || "units") + "/day";
      }
      if (input.log_type === "health_check" && input.health_status) {
        batch.health_status = input.health_status;
      }
      if (input.log_type === "slaughter_harvest") {
        if (input.mark_harvested) batch.stage = "harvested";
        if (input.harvest_heads && Number(input.harvest_heads) > 0) {
          batch.headcount = Math.max(0, batch.headcount - Number(input.harvest_heads));
        }
      }
      batch.updated_at = new Date().toISOString();
      await pushToSupabase("animal_batches", "update", batch, batch.id);
    }

    const originMap = {
      slaughter_harvest: ["slaughter_processing", `Slaughter · ${batch ? batch.batch_code : "Farm"}`],
      milk_yield: ["dairy_milking", `Milking · ${batch ? batch.batch_code : "Dairy"}`],
      cheese_making: ["cheese_production", `Cheese Room · ${batch ? batch.batch_code : "Dairy"}`],
      egg_yield: ["egg_collection", `Layer Coop · ${batch ? batch.batch_code : "Poultry"}`],
    };
    const [origin_type, origin_label] = originMap[input.log_type] || ["farm_production", `Production · ${batch ? batch.batch_code : "Farm"}`];

    let createdBatch = null;
    if (!isEdit && input.target_product_id && Number(input.quantity) > 0) {
      createdBatch = await addProductBatch({
        product_id: input.target_product_id,
        source_animal_batch_id: input.animal_batch_id,
        origin_type,
        origin_label,
        batch_code: input.output_batch_code,
        production_date: log.log_date,
        expiration_date: input.output_expiration_date,
        initial_qty: Number(input.quantity),
        notes: `${origin_label} — ${log.notes || "Converted to sellable inventory"}`,
      });
    } else {
      saveState(true);
    }

    await pushToSupabase("production_logs", "upsert", log, log.id);
    return { log, createdBatch };
  }

  async function deleteProductionLog(logId) {
    const db = getState();
    db.production_logs = db.production_logs.filter((l) => l.id !== logId);
    saveState(true);
    await pushToSupabase("production_logs", "delete", null, logId);
  }

  // ---- Suppliers & Admin Purchase Orders CRUD ----
  async function saveSupplier(input) {
    const db = getState();
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      name: input.name.trim(),
      supplier_type: (input.supplier_type || "Livestock & Feed").trim(),
      contact_person: (input.contact_person || "").trim(),
      phone: (input.phone || "").trim(),
      email: (input.email || "").trim(),
      address: (input.address || "").trim(),
      lead_time_days: Math.max(1, Number(input.lead_time_days || 2)),
      created_at: input.created_at || new Date().toISOString(),
    };
    const idx = db.suppliers.findIndex((s) => s.id === record.id);
    if (idx >= 0) db.suppliers[idx] = record;
    else db.suppliers.unshift(record);
    saveState(true);
    await pushToSupabase("suppliers", "upsert", record, record.id);
    return record;
  }

  async function deleteSupplier(id) {
    const db = getState();
    db.suppliers = db.suppliers.filter((s) => s.id !== id);
    saveState(true);
    await pushToSupabase("suppliers", "delete", null, id);
  }

  async function savePurchaseOrder(input) {
    const db = getState();
    const sup = db.suppliers.find((s) => s.id === input.supplier_id);
    const prod = input.product_id ? db.products.find((p) => p.id === input.product_id) : null;
    const qty = Math.max(1, Number(input.quantity || 1));
    const unitCost = Number(input.unit_cost || (prod ? prod.cost_price : 0));

    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      po_number: (input.po_number || `PO-2026-${String(42 + db.purchase_orders.length).padStart(3, "0")}`).toUpperCase(),
      supplier_id: sup ? sup.id : null,
      supplier_name: sup ? sup.name : input.supplier_name || "External Supplier",
      product_id: prod ? prod.id : null,
      item_name: prod ? prod.name : (input.item_name || "").trim(),
      quantity: qty,
      unit: prod ? prod.unit : input.unit || "units",
      unit_cost: unitCost,
      total_cost: Number((qty * unitCost).toFixed(2)),
      expected_date: input.expected_date || STPB.Seed.isoDateOffset(2),
      status: input.status || "Ordered",
      notes: (input.notes || "").trim(),
      ordered_by: getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name,
      created_at: input.created_at || new Date().toISOString(),
    };

    const idx = db.purchase_orders.findIndex((po) => po.id === record.id);
    if (idx >= 0) db.purchase_orders[idx] = record;
    else db.purchase_orders.unshift(record);
    saveState(true);
    await pushToSupabase("purchase_orders", "upsert", record, record.id);
    return record;
  }

  async function receivePurchaseOrder(poId, expirationDate) {
    const db = getState();
    const po = db.purchase_orders.find((p) => p.id === poId);
    if (!po) return { ok: false, message: "Purchase order not found." };
    po.status = "Received";

    let createdBatch = null;
    if (po.product_id) {
      const prod = db.products.find((p) => p.id === po.product_id);
      createdBatch = await addProductBatch({
        product_id: po.product_id,
        source_po_id: po.id,
        origin_type: "supplier_purchase",
        origin_label: `Supplier · ${po.po_number}`,
        batch_code: `SUP-${po.po_number.replace(/[^A-Z0-9]/g, "").slice(-6)}`,
        production_date: STPB.Seed.isoDateOffset(0),
        expiration_date: expirationDate || STPB.Seed.isoDateOffset(prod ? prod.default_shelf_life_days : 7),
        initial_qty: Number(po.quantity),
        notes: `Received from ${po.supplier_name} (${po.po_number})`,
      });
    } else {
      saveState(true);
    }
    await pushToSupabase("purchase_orders", "update", { status: "Received" }, poId);
    return { ok: true, po, createdBatch };
  }

  async function deletePurchaseOrder(poId) {
    const db = getState();
    db.purchase_orders = db.purchase_orders.filter((p) => p.id !== poId);
    saveState(true);
    await pushToSupabase("purchase_orders", "delete", null, poId);
  }

  // ---- Sales & FEFO Deduction (Strict Channel Rules: OTC Cashier vs Online Delivery/Pickup) ----
  async function createSaleOrder({
    customer_id,
    customer_name,
    items,
    discount = 0,
    delivery_fee = 0,
    order_channel = "over_the_counter",
    fulfillment_type = "counter_immediate",
    delivery_address = "",
    pickup_schedule = "",
    payment_method = "Cash",
    amount_tendered = 0,
    payment_status = "Paid",
    notes = "",
  }) {
    // Enforce channel boundary: OTC cashier is strictly counter_immediate; delivery is strictly online
    if (order_channel === "over_the_counter" && fulfillment_type !== "counter_immediate") {
      return { ok: false, message: "Over-the-counter POS only processes immediate counter orders. Deliveries must be placed as Online Orders." };
    }
    if (order_channel === "online" && fulfillment_type === "delivery" && !delivery_address.trim()) {
      return { ok: false, message: "Please enter a delivery address for Online Delivery orders." };
    }
    if (order_channel === "online" && fulfillment_type === "pickup_later" && !pickup_schedule.trim()) {
      return { ok: false, message: "Please select a Pick-Up Later date and time." };
    }

    const db = getState();
    const customer = customer_id ? db.customers.find((c) => c.id === customer_id) : null;
    const orderId = uuid();
    const lineItems = [];
    let subtotal = 0;

    // Validate full stock availability before mutating batches
    for (const reqItem of items) {
      const product = db.products.find((p) => p.id === reqItem.product_id);
      if (!product) continue;
      const needed = Number(reqItem.quantity);
      if (needed <= 0) continue;
      const sum = getProductStockSummary(product.id);
      if (sum.sellableQty < needed) {
        return {
          ok: false,
          message: `Insufficient non-expired stock for ${product.name}. Available: ${sum.sellableQty} ${product.unit}.`,
        };
      }
    }

    const touchedBatches = [];
    for (const reqItem of items) {
      const product = db.products.find((p) => p.id === reqItem.product_id);
      if (!product) continue;
      let needed = Number(reqItem.quantity);
      if (needed <= 0) continue;

      const sellable = db.product_batches
        .filter((b) => b.product_id === product.id && (b.status === "fresh" || b.status === "expiring_soon") && b.remaining_qty > 0)
        .sort((a, b) => a.expiration_date.localeCompare(b.expiration_date));

      for (const batch of sellable) {
        if (needed <= 0) break;
        const take = Math.min(Number(batch.remaining_qty), needed);
        const price = batch.markdown_price ? Number(batch.markdown_price) : Number(product.unit_price);
        batch.remaining_qty = Number((Number(batch.remaining_qty) - take).toFixed(2));
        touchedBatches.push(batch);
        needed = Number((needed - take).toFixed(2));
        const lineTotal = Number((take * price).toFixed(2));
        subtotal += lineTotal;
        lineItems.push({
          id: uuid(),
          order_id: orderId,
          product_id: product.id,
          batch_id: batch.id,
          product_name: product.name,
          quantity: take,
          unit_price: price,
          line_total: lineTotal,
        });
      }
    }

    if (!lineItems.length) {
      return { ok: false, message: "Add at least one product item." };
    }

    const fee = order_channel === "online" && fulfillment_type === "delivery" ? Number(delivery_fee || 0) : 0;
    const totalAmount = Math.max(0, subtotal - Number(discount || 0) + fee);
    const tendered = Number(amount_tendered || totalAmount);
    const changeDue = order_channel === "over_the_counter" ? Math.max(0, tendered - totalAmount) : 0;

    const initialStatus =
      order_channel === "over_the_counter"
        ? "Completed"
        : fulfillment_type === "pickup_later"
        ? "Packing"
        : "Pending Verification";

    const currentUserName = getSession()?.user?.full_name || STPB.Config.ADMIN_PROFILE.full_name;
    const order = {
      id: orderId,
      organization_id: STPB.Config.ORG_ID,
      invoice_number: `INV-2026-${1049 + db.sales_orders.length}`,
      customer_id: customer ? customer.id : null,
      customer_name: customer ? customer.name : customer_name || (order_channel === "over_the_counter" ? "Walk-in Counter Buyer" : "Online Customer"),
      order_channel,
      fulfillment_type,
      delivery_address: fulfillment_type === "delivery" ? delivery_address.trim() : "",
      pickup_schedule: fulfillment_type === "pickup_later" ? pickup_schedule.trim() : "",
      delivery_fee: fee,
      payment_method,
      amount_tendered: tendered,
      change_due: Number(changeDue.toFixed(2)),
      subtotal,
      discount: Number(discount || 0),
      total_amount: totalAmount,
      payment_status,
      status: initialStatus,
      cashier_name: order_channel === "online" ? "Online Portal" : currentUserName,
      notes: notes.trim(),
      sold_at: new Date().toISOString(),
      items: lineItems,
    };

    db.sales_orders.unshift(order);
    saveState(true);

    // Push order, line items, and deducted FEFO batch quantities to Supabase
    const client = STPB.Supabase.getClient();
    if (client) {
      const { items: orderItems, ...orderRow } = order;
      await pushToSupabase("sales_orders", "upsert", orderRow, order.id);
      if (orderItems.length) {
        await client.from("sales_order_items").upsert(orderItems).catch(() => {});
      }
      for (const b of touchedBatches) {
        await pushToSupabase("product_batches", "update", { remaining_qty: b.remaining_qty, status: b.status }, b.id);
      }
    }
    return { ok: true, order };
  }

  async function updateSaleOrder(orderId, updates) {
    const db = getState();
    const order = db.sales_orders.find((o) => o.id === orderId);
    if (!order) return null;
    if (updates.status) order.status = updates.status;
    if (updates.payment_status) order.payment_status = updates.payment_status;
    if (updates.notes !== undefined) order.notes = updates.notes;
    saveState(true);
    await pushToSupabase("sales_orders", "update", { status: order.status, payment_status: order.payment_status, notes: order.notes }, orderId);
    return order;
  }

  async function deleteSaleOrder(orderId, restoreStock = true) {
    const db = getState();
    const order = db.sales_orders.find((o) => o.id === orderId);
    if (!order) return;
    const restoredBatches = [];
    if (restoreStock && order.items) {
      order.items.forEach((it) => {
        if (it.batch_id) {
          const b = db.product_batches.find((x) => x.id === it.batch_id);
          if (b && b.status !== "disposed") {
            b.remaining_qty = Number((Number(b.remaining_qty) + Number(it.quantity)).toFixed(2));
            restoredBatches.push(b);
          }
        }
      });
    }
    db.sales_orders = db.sales_orders.filter((o) => o.id !== orderId);
    saveState(true);
    for (const b of restoredBatches) {
      await pushToSupabase("product_batches", "update", { remaining_qty: b.remaining_qty, status: b.status }, b.id);
    }
    await pushToSupabase("sales_orders", "delete", null, orderId);
  }

  // ---- Customers CRUD ----
  async function saveCustomer(input) {
    const db = getState();
    const existing = input.id ? db.customers.find((c) => c.id === input.id) : null;
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      name: input.name.trim(),
      customer_type: input.customer_type || "Wholesale",
      contact_person: (input.contact_person || "").trim(),
      phone: (input.phone || "").trim(),
      email: (input.email || "").trim(),
      password: input.password !== undefined ? input.password : existing?.password || "Customer@2026",
      address: (input.address || "").trim(),
      created_at: input.created_at || new Date().toISOString(),
    };
    const idx = db.customers.findIndex((c) => c.id === record.id);
    if (idx >= 0) db.customers[idx] = record;
    else db.customers.unshift(record);
    saveState(true);
    const { password: _pw, ...dbRecord } = record;
    await pushToSupabase("customers", "upsert", dbRecord, record.id);
    return record;
  }

  async function deleteCustomer(id) {
    const db = getState();
    db.customers = db.customers.filter((c) => c.id !== id);
    saveState(true);
    await pushToSupabase("customers", "delete", null, id);
  }

  // ---- Staff & Cashiers CRUD ----
  async function saveStaffMember(input) {
    const db = getState();
    const existing = input.id ? db.staff.find((s) => s.id === input.id) : null;
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      full_name: input.full_name.trim(),
      role: input.role || "Cashier",
      email: input.email.trim(),
      password: input.password && input.password.trim() ? input.password.trim() : existing?.password || "Staff@2026",
      phone: (input.phone || "").trim(),
      pos_pin: (input.pos_pin || "2000").trim(),
      avatar_url: input.avatar_url || "",
      status: input.status || "active",
    };
    const idx = db.staff.findIndex((s) => s.id === record.id);
    if (idx >= 0) db.staff[idx] = record;
    else db.staff.push(record);
    saveState(true);
    const { password: _pw, ...dbRecord } = record;
    await pushToSupabase("profiles", "upsert", dbRecord, record.id);
    return record;
  }

  async function deleteStaffMember(id) {
    if (id === STPB.Config.ADMIN_PROFILE.id) {
      return { ok: false, message: "Primary Organization Admin account cannot be deleted." };
    }
    const db = getState();
    db.staff = db.staff.filter((s) => s.id !== id);
    saveState(true);
    await pushToSupabase("profiles", "delete", null, id);
    return { ok: true };
  }

  // ---- Cold Storage Zones CRUD ----
  async function saveColdZone(input) {
    const db = getState();
    const target = Number(input.target_temp_c ?? 2.0);
    const current = Number(input.current_temp_c ?? target);
    const delta = Math.abs(current - target);
    const record = {
      id: input.id || uuid(),
      organization_id: STPB.Config.ORG_ID,
      zone_name: input.zone_name.trim(),
      target_temp_c: target,
      current_temp_c: current,
      humidity_pct: Number(input.humidity_pct ?? 80),
      status: delta > 2.5 ? "critical" : delta > 1.0 ? "warning" : "optimal",
      updated_at: new Date().toISOString(),
    };
    const idx = db.cold_storage_zones.findIndex((z) => z.id === record.id);
    if (idx >= 0) db.cold_storage_zones[idx] = record;
    else db.cold_storage_zones.push(record);
    saveState(true);
    await pushToSupabase("cold_storage_zones", "upsert", record, record.id);
    return record;
  }

  async function updateColdZone(zoneId, currentTemp, humidity) {
    const db = getState();
    const z = db.cold_storage_zones.find((item) => item.id === zoneId);
    if (!z) return;
    z.current_temp_c = Number(currentTemp);
    z.humidity_pct = Number(humidity ?? z.humidity_pct);
    const delta = Math.abs(z.current_temp_c - z.target_temp_c);
    z.status = delta > 2.5 ? "critical" : delta > 1.0 ? "warning" : "optimal";
    z.updated_at = new Date().toISOString();
    saveState(true);
    await pushToSupabase("cold_storage_zones", "update", { current_temp_c: z.current_temp_c, humidity_pct: z.humidity_pct, status: z.status, updated_at: z.updated_at }, zoneId);
  }

  async function deleteColdZone(zoneId) {
    const db = getState();
    db.cold_storage_zones = db.cold_storage_zones.filter((z) => z.id !== zoneId);
    saveState(true);
    await pushToSupabase("cold_storage_zones", "delete", null, zoneId);
  }

  async function updateSettings({ farm_name, farm_location, expiry_warning_days }) {
    const db = getState();
    if (farm_name) db.organization.name = farm_name.trim();
    if (farm_location) db.organization.farm_location = farm_location.trim();
    if (expiry_warning_days) db.organization.expiry_warning_days = Math.max(1, Number(expiry_warning_days));
    db.organization.updated_at = new Date().toISOString();
    saveState(true);
    await pushToSupabase(
      "organizations",
      "update",
      {
        name: db.organization.name,
        farm_location: db.organization.farm_location,
        expiry_warning_days: db.organization.expiry_warning_days,
        updated_at: db.organization.updated_at,
      },
      STPB.Config.ORG_ID
    );
  }

  function getAlerts() {
    const db = getState();
    const alerts = [];

    db.product_batches.forEach((b) => {
      const prod = db.products.find((p) => p.id === b.product_id);
      if (!prod || prod.is_archived) return;
      if (b.status === "expired") {
        alerts.push({
          severity: "urgent",
          type: "expired",
          title: `${prod.name} (${b.batch_code}) EXPIRED`,
          detail: `Expired ${Math.abs(daysUntil(b.expiration_date))}d ago · ${b.remaining_qty} ${prod.unit} in ${b.storage_zone}`,
          nav: "inventory",
        });
      } else if (b.status === "expiring_soon") {
        const d = daysUntil(b.expiration_date);
        alerts.push({
          severity: d <= 1 ? "urgent" : "warning",
          type: "expiring_soon",
          title: `${prod.name} (${b.batch_code})`,
          detail: `${d === 0 ? "Expires today" : `Expires in ${d} day${d > 1 ? "s" : ""}`} · ${b.remaining_qty} ${prod.unit}`,
          nav: "inventory",
        });
      }
    });

    db.products
      .filter((p) => !p.is_archived)
      .forEach((p) => {
        const sum = getProductStockSummary(p.id);
        if (sum.sellableQty <= 0) {
          alerts.push({
            severity: "urgent",
            type: "out_of_stock",
            title: `${p.name} — Out of sellable stock`,
            detail: `0 ${p.unit} available · Reorder at ${p.reorder_level} ${p.unit}`,
            nav: "suppliers",
          });
        } else if (sum.sellableQty <= p.reorder_level) {
          alerts.push({
            severity: "warning",
            type: "low_stock",
            title: `${p.name} — Low stock`,
            detail: `${sum.sellableQty} ${p.unit} left · ${p.storage_zone}`,
            nav: "suppliers",
          });
        }
      });

    db.animal_batches.forEach((a) => {
      if (a.health_status !== "healthy") {
        alerts.push({
          severity: a.health_status === "treatment" ? "urgent" : "warning",
          type: "animal_health",
          title: `${a.name} (${a.batch_code})`,
          detail: `Health: ${a.health_status} · ${a.enclosure}`,
          nav: "production",
        });
      }
      if (a.expected_event_date && daysUntil(a.expected_event_date) <= 10 && daysUntil(a.expected_event_date) >= 0 && a.stage !== "harvested") {
        alerts.push({
          severity: "info",
          type: "production_due",
          title: `${a.name} — Upcoming milestone`,
          detail: `${a.stage.replace(/_/g, " ")} event in ${daysUntil(a.expected_event_date)} days`,
          nav: "production",
        });
      }
    });

    db.cold_storage_zones.forEach((z) => {
      if (z.status !== "optimal") {
        alerts.push({
          severity: z.status === "critical" ? "urgent" : "warning",
          type: "cold_chain",
          title: `${z.zone_name} temp drift`,
          detail: `Current ${z.current_temp_c}°C (Target ${z.target_temp_c}°C)`,
          nav: "monitoring",
        });
      }
    });

    const rank = { urgent: 0, warning: 1, info: 2 };
    return alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);
  }

  STPB.Repo = {
    getState,
    subscribe,
    getSession,
    signIn,
    registerCustomerAccount,
    signOut,
    syncFromSupabase,
    pushWorkspaceToSupabase,
    daysUntil,
    getProductStockSummary,
    isProductReferenced,
    saveProduct,
    archiveProduct,
    permanentDeleteProduct,
    addProductBatch,
    updateBatchAction,
    deleteProductBatch,
    saveAnimalBatch,
    deleteAnimalBatch,
    logProductionEvent,
    deleteProductionLog,
    saveSupplier,
    deleteSupplier,
    savePurchaseOrder,
    receivePurchaseOrder,
    deletePurchaseOrder,
    createSaleOrder,
    updateSaleOrder,
    deleteSaleOrder,
    saveCustomer,
    deleteCustomer,
    saveStaffMember,
    deleteStaffMember,
    saveColdZone,
    updateColdZone,
    deleteColdZone,
    updateSettings,
    getAlerts,
  };
})(window);

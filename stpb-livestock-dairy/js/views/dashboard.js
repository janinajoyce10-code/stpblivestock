/**
 * Executive Dashboard View — S.T.P.B Livestock & Dairy Farm (Geometric SVG Icons, Zero Emojis)
 */
(function (global) {
  const STPB = (global.STPB = global.STPB || {});
  const { formatMoneyCompact, formatMoney, formatDateTime, getGreeting, escapeHtml, Icons } = STPB.UI;

  function mountAnalytics(container, orders) {
    const root = container.querySelector("#sales-analysis");
    const kpi = container.querySelector("#sales-kpi");
    const dateFmt = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Manila"});
    const iso = d => dateFmt.format(d);
    const today = iso(new Date());
    const shift = (day,n) => new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
    const money = cents => formatMoney(cents/100);
    const label = key => key==="online" ? "Online" : key==="over_the_counter" ? "Counter POS" : "Other";
    root.innerHTML = `
      <style>
      #sales-analysis{min-width:0}
      #sales-analysis .sa-form{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:14px 0}
      #sales-analysis label{display:grid;gap:5px;font-size:12px;font-weight:600;min-width:0;flex:1 1 126px}
      #sales-analysis :is(input,select){color:inherit;background:var(--bg-card);border:1px solid var(--border);border-radius:7px;font:inherit;padding:8px;width:100%;min-width:0}
      #sales-analysis .sa-chart{display:flex;gap:5px;overflow:auto;scrollbar-width:thin;padding:8px 0}
      #sales-analysis .sa-chart button{flex:1 0 56px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:5px;padding:6px 3px;border:0;background:transparent;font:inherit;font-size:11px;color:inherit;cursor:pointer;border-radius:6px;white-space:nowrap}
      #sales-analysis .sa-chart button:is(:hover,[aria-pressed=true]){background:#e2f3e8;color:#15402e}
      #sales-analysis .sa-chart i{display:block;background:#24734b;width:78%;border-radius:4px 4px 0 0}
      #sales-analysis .sa-detail{max-height:215px;overflow:auto;margin-top:8px}
      #sales-analysis table{width:100%;font-size:12px;white-space:nowrap}
      #sales-analysis :is(th,td){text-align:left;padding:6px}
      #sales-analysis .sa-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
      #sales-analysis label{gap:7px;font-size:13px}
      #sales-analysis :is(input,select){height:41px;border-radius:10px;padding:8px 10px;font-weight:500}
      #sales-analysis :is(input,select):focus-visible{outline:2px solid #298454;outline-offset:1px}
      #sales-analysis .sa-chart i{background:linear-gradient(#349367,#1b603d);transform-origin:bottom;max-width:134px}
      #sales-analysis .sa-chart button[aria-pressed=true] i{background:#12472e}
      #sales-analysis .sa-chart button{transition:background .16s ease}
      #filtered-transactions .list-row{flex-wrap:wrap}
      #sales-kpi .kpi-value{font-size:clamp(19px,1.65vw,28px);overflow-wrap:anywhere}
      @media(max-width:440px){#sales-analysis{padding:13px}#sales-analysis :is(input,select){padding:6px;font-size:12px}}
      @media(prefers-reduced-motion:no-preference){
        @keyframes salesRise{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:none}}
        @keyframes salesGrow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
        @keyframes healthFill{from{transform:scaleX(0)}to{transform:scaleX(1)}}
        .kpi-grid:has(#sales-kpi) .kpi-card{animation:salesRise .36s ease-out backwards}
        .kpi-grid:has(#sales-kpi) .kpi-card:nth-child(2){animation-delay:55ms}
        .kpi-grid:has(#sales-kpi) .kpi-card:nth-child(3){animation-delay:110ms}
        .kpi-grid:has(#sales-kpi) .kpi-card:nth-child(4){animation-delay:165ms}
        #sales-kpi .kpi-value,#filtered-transactions,#sales-analysis details[open] .sa-detail{animation:salesRise .28s ease-out}
        .dashboard-mid:has(#sales-analysis) .progress-fill{transform-origin:left;animation:healthFill .55s ease-out both}
        #sales-analysis .sa-chart i{animation:salesGrow .46s cubic-bezier(.2,.75,.25,1) var(--delay) backwards}
      }
      </style>
      <div class="card-header"><h3 class="card-title">Sales analysis</h3><button class="btn btn-secondary btn-sm" type="button" id="sa-reset">Reset</button></div>
      <form class="sa-form">
      <label>Channel<select name="channel"><option value="">All channels</option><option value="over_the_counter">Counter POS</option><option value="online">Online</option></select></label>
      <label>Group by<select name="grain"><option value="day">Day</option><option value="month" selected>Month</option><option value="year">Year</option></select></label>
      <label>From<input type="date" name="start"></label><label>Through<input type="date" name="end"></label>
      </form>
      <div id="sa-results" aria-live="polite"></div>
      <p class="card-subtitle">Completed orders by sale date · Manila time · Sales filters also apply to recent transactions. Inventory and herd counts are current.</p>`;
    const form = root.querySelector("form"), f = form.elements;
    const out = root.querySelector("#sa-results");
    const recent = container.querySelector("#filtered-transactions");
    function showRecent(list) {
      recent.innerHTML = list.map(x=>x.o)
      .slice(0, 5)
              .map((o) => {
                const channelLabel =
                  o.order_channel === "over_the_counter"
                    ? `Counter POS · ${o.cashier_name || "Counter"}`
                    : o.fulfillment_type === "delivery"
                    ? "Online Delivery"
                    : "Online · Pick Up Later";
                return `
                  <div class="list-row">
                    <div>
                      <div style="font-weight:600;font-size:13.5px;"><span class="mono">${escapeHtml(o.invoice_number)}</span> · ${escapeHtml(o.customer_name || "Walk-in")}</div>
                      <div style="font-size:12px;color:var(--text-muted);">${formatDateTime(o.sold_at)} · ${escapeHtml(channelLabel)}</div>
                    </div>
                    <div style="display:flex;align-items:center;gap:10px;">
                      <strong class="mono" style="font-size:13.5px;">${formatMoney(o.total_amount)}</strong>
                      <span class="badge ${o.status === "Completed" ? "badge-green" : "badge-blue"}">${escapeHtml(o.status)}</span>
                    </div>
                  </div>
                `;
              })
      .join("") || '<p class="card-subtitle">No matching transactions.</p>';
    }
    function message(msg) {
      out.textContent = msg;
      kpi.innerHTML = '<div class="kpi-label">Completed sales</div><div class="kpi-value">—</div><div class="kpi-meta">Check the date range</div>';
      showRecent([]);
    }
    function reset() {
      form.reset();
      f.start.value = shift(today,-89);
      f.end.value = today;
      render();
    }
    function render(){
      const a=f.start.value,b=f.end.value;
      const valid = d => /^\d{4}-\d{2}-\d{2}$/.test(d);
      if(!valid(a)||!valid(b)) return message("Enter both dates.");
      if(a>b) return message("From must be on or before Through.");
      const grain = f.grain.value;
      const key = d => d.slice(0, {day:10,month:7,year:4}[grain]);
      const caption = k => grain==="year" ? k : new Date(k+(grain==="month"?"-01":"")+"T00:00:00Z")
        .toLocaleDateString("en-US",{timeZone:"UTC",month:"short",...(grain==="day"?{day:"numeric"}:{year:"numeric"})});
      const buckets=new Map();
      const cursor = new Date(key(a) + ({day:"",month:"-01",year:"-01-01"}[grain]) + "T00:00:00Z");
      while(cursor.getTime()<=Date.parse(b)){
        buckets.set(key(cursor.toISOString()),0);
        if(buckets.size>366) return message("Choose a shorter range or a larger grouping.");
        if(grain==="year") cursor.setUTCFullYear(cursor.getUTCFullYear()+1);
        else if(grain==="month") cursor.setUTCMonth(cursor.getUTCMonth()+1);
        else cursor.setUTCDate(cursor.getUTCDate()+1);
      }
      const selected=[];
      let total=0;
      for(const o of orders){
        if(o.status!=="Completed" || (f.channel.value && o.order_channel!==f.channel.value)) continue;
        if(!Number.isFinite(Date.parse(o.sold_at)) || o.total_amount==null || !Number.isFinite(Number(o.total_amount))) continue;
        const d=iso(new Date(o.sold_at));
        if(d<a||d>b) continue;
        const cents=Math.round(Number(o.total_amount)*100);
        total+=cents;
        buckets.set(key(d),buckets.get(key(d))+cents);
        selected.push({d,cents,o});
      }
      selected.sort((x,y)=>Date.parse(y.o.sold_at)-Date.parse(x.o.sold_at));

      kpi.innerHTML=`<div class="kpi-top"><span class="kpi-label">Completed sales</span><span class="kpi-icon blue">${Icons.currency}</span></div><div class="kpi-value mono">${money(total)}</div><div class="kpi-meta">${selected.length} orders · ${a} – ${b}</div>`;
      showRecent(selected);
      if(!selected.length){out.textContent="No completed sales match these filters.";return;}
      const max=Math.max(1,...buckets.values());
      out.innerHTML=`<b>${selected.length} orders · ${money(total/selected.length)} average</b>
        <p class="card-subtitle">Select a bar to inspect its orders. Select again for the full period.</p>
        <div class="sa-chart">${Array.from(buckets,([k,n],index)=>`<button type="button" data-bucket="${k}" aria-pressed="false" title="${k} · ${money(n)}"><span>${money(n)}</span><i style="--delay:${Math.min(index,8)*32}ms;height:${Math.max(0,110*n/max)}px"></i>${caption(k)}</button>`).join("")}</div>
        <details><summary style="cursor:pointer"></summary><div class="sa-detail"></div></details>`;
      const details=out.querySelector("details");
      function show(k){
        const list=k?selected.filter(x=>key(x.d)===k):selected;
        details.querySelector("summary").textContent=(k?caption(k):"Selected dates")+" · "+list.length+" orders · "+money(list.reduce((s,x)=>s+x.cents,0));
        details.querySelector("div").innerHTML=`<table><thead><tr><th>Date</th><th>Invoice</th><th>Channel</th><th>Amount</th></tr></thead><tbody>${list.map(({d,cents,o})=>`<tr><td>${d}</td><td>${escapeHtml(String(o.invoice_number||"—"))}</td><td>${label(o.order_channel)}</td><td>${money(cents)}</td></tr>`).join("")}</tbody></table>`;
      }
      show("");
      const buttons=out.querySelectorAll("button");
      buttons.forEach(btn=>btn.onclick=()=>{
        const chosen=btn.getAttribute("aria-pressed")!=="true";
        buttons.forEach(b=>b.setAttribute("aria-pressed",String(chosen&&b===btn)));
        show(chosen?btn.dataset.bucket:"");details.open=true;
      });
    }
    form.onsubmit = e => e.preventDefault();
    form.oninput = render;
    root.querySelector("#sa-reset").onclick = reset;
    reset();
  }

  function renderDashboard(container, ctx) {
    const db = STPB.Repo.getState();
    const activeProducts = db.products.filter((p) => !p.is_archived);
    const alerts = STPB.Repo.getAlerts();
    const urgentCount = alerts.filter((a) => a.severity === "urgent").length;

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

    const userFirst = (ctx.session?.user?.full_name || "Janna P. Pa-iman").split(" ")[0];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1 class="page-title">${getGreeting()}, ${escapeHtml(userFirst)}</h1>
        </div>
        <div class="header-actions">
          <button class="btn btn-primary" id="dash-open-pos-btn">${Icons.pos} Open POS Terminal</button>
          <button class="btn btn-secondary" id="dash-add-product-btn">+ Add Product</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card" id="sales-kpi"></div>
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
        <div class="card" id="sales-analysis"></div>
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
              <p class="card-subtitle">Latest five completed orders matching the filters</p>
            </div>
            <a href="#sales" data-nav="sales" style="font-size:12.5px;font-weight:600;">All sales</a>
          </div>
          <div id="filtered-transactions"></div>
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

    mountAnalytics(container, db.sales_orders);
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

"use strict";

/* BLOODWORKS budget allocation v1 — "give every euro a job before spending it".
 *
 * Extends the rig assembly editor with category-level budget planning:
 *  - a BUDGET ALLOCATION planner (10 categories, numeric entry, live totals, stacked bar),
 *  - allocated vs planned vs actual per category, read from the existing rig cost ledger
 *    (rigSlotResolved / PN_BUDGET.rigModel): there is no second accounting system,
 *  - Manual and Suggested planning modes (suggestions are never applied without a click),
 *  - a financial read-out: forecast, profit and ROI, cash-only vs at cost vs economic (opportunity cost).
 *
 * Data: one record, one place. Everything lives on the rig as `rig.budgetPlan`, saved with the rig
 * through the normal SAVE and carried by the normal ledger sync (revision-checked push/pull).
 * Amounts are kept in canonical RSD exactly like `rig.budget`; `rig.budgetCurrency` only decides
 * how they are typed and shown, so switching currency never re-converts a stored value.
 * Allocating is planning only: it never posts a transaction, touches the treasury or changes inventory.
 */
(function installRigBudgetAllocationV1(){
  if (typeof ROUTES === "undefined" || globalThis.PN_RIG_ALLOC) return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  const B = globalThis.PN_BUDGET;
  if (!route || !B) return;

  const EPS = 0.5; // RSD
  const MAX_RSD = 1e9;

  const CATS = [
    {key:"CPU",           label:"CPU",              color:"#ff6b6b"},
    {key:"GPU",           label:"GPU",              color:"#a78bfa"},
    {key:"RAM",           label:"RAM",              color:"#5ac8f2"},
    {key:"MOBO",          label:"Motherboard",      color:"#f2c94c"},
    {key:"PSU",           label:"PSU",              color:"#3ecf7e"},
    {key:"CASE",          label:"Case",             color:"#9aa4b2"},
    {key:"COOLER",        label:"CPU cooler",       color:"#2dd4bf"},
    {key:"STORAGE",       label:"Primary storage",  color:"#fb923c"},
    {key:"STORAGE_EXTRA", label:"Additional storage", color:"#f472b6"}
  ];
  // Money not given to a part category is simply "Remaining budget" — there is no reserve category. Old plans that
  // stored alloc.RESERVE are read without it, so that amount shows as remaining.
  const CAT_KEYS = CATS.map(c => c.key);
  const catOfSlot = slot => slot === "STORAGE" ? "STORAGE" : /^STORAGE\d+$/.test(slot) ? "STORAGE_EXTRA" : slot;

  const PROFILES = {
    GAMING:      {label:"Gaming",          w:{GPU:32,CPU:16,MOBO:11,RAM:9,STORAGE:8,STORAGE_EXTRA:2,PSU:8,CASE:5,COOLER:3,RESERVE:6}},
    WORKSTATION: {label:"Workstation",     w:{CPU:28,RAM:15,MOBO:13,STORAGE:10,STORAGE_EXTRA:5,GPU:10,PSU:8,CASE:4,COOLER:4,RESERVE:3}},
    OFFICE:      {label:"Office",          w:{CPU:22,MOBO:14,RAM:14,STORAGE:14,STORAGE_EXTRA:3,GPU:0,PSU:10,CASE:10,COOLER:4,RESERVE:9}},
    GENERAL:     {label:"General purpose", w:{CPU:20,GPU:22,MOBO:12,RAM:11,STORAGE:10,STORAGE_EXTRA:2,PSU:8,CASE:6,COOLER:3,RESERVE:6}}
  };
  // Existing build purposes suggest a starting profile; the user can pick another at any time.
  const PURPOSE_PROFILE = {FLIP:"GENERAL", PERSONAL:"GAMING", FAMILY_GIFT:"GENERAL", CLIENT:"WORKSTATION", TEST_BENCH:"OFFICE"};

  const cur = rig => B.rigCurrency(rig);
  const toRsd = (v, c) => B.toRsd(v, c);
  const fromRsd = (v, c) => B.fromRsd(v, c);
  const show = (rsd, c) => money(fromRsd(rsd, c), c);
  const clean = n => Number.isFinite(Number(n)) && Number(n) > 0 ? Math.min(MAX_RSD, Number(n)) : 0;
  // Postage paid in this build (the envelope marker) comes off the budget once; it is not part of Paid or Left.
  const postageFor = (rig, key) => {
    const PG = globalThis.PN_RIG_POSTAGE;
    const st = PG && PG.catState ? PG.catState(rig, key) : null;
    // counted: postage this build adds on top of part costs. A Vault part's own postage is already in its cost.
    return st && st.on ? clean(st.counted != null ? st.counted : st.amount) : 0;
  };
  const postageTotal = rig => CAT_KEYS.reduce((sum, key) => sum + postageFor(rig, key), 0);

  function readPlan(rig){
    const raw = rig && rig.budgetPlan && typeof rig.budgetPlan === "object" ? rig.budgetPlan : null;
    const alloc = {}, planned = {};
    CAT_KEYS.forEach(k => {
      alloc[k] = clean(raw && raw.alloc && raw.alloc[k]);
      const p = clean(raw && raw.planned && raw.planned[k]);
      if (p) planned[k] = p;
    });
    const profile = raw && PROFILES[raw.profile] ? raw.profile : (PURPOSE_PROFILE[rig && rig.purpose] || "GENERAL");
    const inputCurrency = {};
    CAT_KEYS.forEach(k => { if (raw && raw.inputCurrency && (raw.inputCurrency[k] === "EUR" || raw.inputCurrency[k] === "RSD")) inputCurrency[k] = raw.inputCurrency[k]; });
    return {exists:!!raw, v:1, mode:raw && raw.mode === "SUGGESTED" ? "SUGGESTED" : "MANUAL", profile, alloc, planned, inputCurrency, updatedAt:raw && raw.updatedAt || null};
  }

  // Writes only to the rig the caller owns (the editor draft). Never creates a plan on a read.
  function writePlan(rig, mutate){
    const plan = readPlan(rig);
    mutate(plan);
    rig.budgetPlan = {v:1, mode:plan.mode, profile:plan.profile, alloc:plan.alloc, planned:plan.planned, inputCurrency:plan.inputCurrency, updatedAt:nowISO()};
    return rig.budgetPlan;
  }

  // ---------- model ----------
  function costs(rig){
    const out = {};
    CAT_KEYS.forEach(k => { out[k] = {actual:0, planned:0, market:0, parts:0}; });
    const seen = new Set();
    (typeof RIG_SLOTS !== "undefined" ? RIG_SLOTS : []).forEach(slotKey => {
      const slot = rig.slots && rig.slots[slotKey];
      if (!slot || (globalThis.PN_RIG_SCOPE && PN_RIG_SCOPE.isLocked(rig, slotKey))) return;
      const resolved = rigSlotResolved(slot, "RSD", slotKey);
      const cost = Math.max(0, Number(resolved && resolved.cost) || 0);
      const cat = out[catOfSlot(slotKey)];
      if (!cat) return;
      if (slot.kind === "INVENTORY"){
        const ids = typeof rigInventoryItemIds === "function" ? rigInventoryItemIds(slot) : [slot.inventoryItemId].filter(Boolean);
        if (ids.length && ids.every(id => seen.has(id))) return;
        ids.forEach(id => seen.add(id));
        cat.actual += cost;
        cat.market += Math.max(0, Number(resolved && resolved.originalPrice) || 0) || cost;
        cat.parts++;
      } else {
        cat.planned += cost;
        cat.parts++;
      }
    });
    return out;
  }

  function statusFor(def, a, c, x, label){
    if (def.key === "RESERVE") return {tone:a > EPS ? "reserve" : "none", text:a > EPS ? "Held in reserve" : ""};
    if (a <= EPS && c <= EPS) return {tone:"none", text:""};
    if (a <= EPS) return {tone:"over", text:label + " needs an allocation · " + "%C% assigned"};
    if (c <= EPS) return {tone:"unassigned", text:"Unassigned · %A% available"};
    if (c - a > EPS) return {tone:"over", text:label + " needs %O% more"};
    if (c >= a - EPS) return {tone:"near", text:"On allocation"};
    return {tone:c >= a * 0.8 ? "near" : "ok", text:"%L% under " + label + " allocation"};
  }

  function model(rig){
    rig = rig || {};
    const c = cur(rig), plan = readPlan(rig), bm = B.rigModel(rig), by = costs(rig);
    const limit = bm.limit;
    let allocated = 0, baseAllocated = 0, postage = 0, actual = 0, pending = 0;
    const SC = globalThis.PN_RIG_SCOPE, sunk = bm.mode === "NEW_CASH";
    const rows = CATS.map(def => {
      const k = def.key, locked = !!(SC && SC.catLocked(rig, k));
      const a = locked ? 0 : plan.alloc[k], x = locked ? 0 : by[k].actual, p = locked ? 0 : by[k].planned, shipping = locked ? 0 : postageFor(rig, k);
      const remembered = plan.planned[k] || 0;
      const plannedShown = p > 0 ? p : (x > 0 ? remembered : 0);
      const ownedOnly = sunk && x > EPS && p <= EPS;
      const commit = (sunk ? 0 : x) + p;
      const remaining = a - commit;
      const savings = x > 0 ? a - x : 0;
      // Paid and cost basis remain separate from the planner's allocated total.
      const isPaid = by[k].parts > 0 && commit > EPS;
      const paid = isPaid ? commit : 0;
      const left = isPaid ? a - commit : null;
      // build cost/ROI, not the allocation sum: bought rows at what they cost, rows with nothing bought at their allocation.
      // A bought row within 1 RSD of its allocation counts the allocation, so EUR rounding never shows a 1-cent gap between panels.
      const basis = ownedOnly ? shipping : (isPaid ? (Math.abs(a - commit) <= 1 ? a : commit) : a) + shipping;
      const s = ownedOnly ? {tone:"owned", text:"From your Vault · sunk cost, not new cash"} : statusFor(def, a, commit, x, def.label);
      const text = s.text.replace("%C%", show(commit, c)).replace("%A%", show(a, c)).replace("%O%", show(commit - a, c)).replace("%L%", show(Math.max(0, a - commit), c));
      allocated += a + shipping; baseAllocated += a; postage += shipping; actual += x; pending += p;
      return {key:k, label:def.label, color:def.color, allocated:a, planned:p, plannedShown, plannedWas:p <= 0 && x > 0 && remembered > 0,
        actual:x, market:by[k].market, parts:by[k].parts, reserve:by[k].reserve || 0, postage:shipping, commit, remaining, savings, tone:s.tone, text,
        isPaid, paid, left, basis, locked, ownedOnly,
        usedPct:a > 0 ? commit / a * 100 : (commit > 0 ? 100 : 0)};
    });
    const unallocated = limit - allocated;
    // Money left once everything is bought: the one figure the budget card and this planner both show.
    const forecastFree = limit - rows.reduce((t, r) => t + (r.locked ? 0 : r.basis), 0);
    const paidTotal = rows.reduce((t, r) => t + r.paid, 0);
    const saved = rows.reduce((t, r) => t + (r.left > EPS ? r.left : 0), 0);
    const overspent = rows.reduce((t, r) => t + (r.left < -EPS ? -r.left : 0), 0);
    const free = limit - allocated;   // every visible row allocation, including Vault categories, plus enabled postage
    const over = rows.filter(r => r.tone === "over");
    const unused = rows.filter(r => r.key !== "RESERVE" && r.allocated > EPS && r.commit > EPS && r.allocated - r.commit > EPS);

    // forecast: assigned categories at their cost, unassigned ones at what is allocated to them; reserve shown apart
    let forecastOwned = 0, forecastCash = 0, ownedMarket = 0, reserve = 0;
    rows.forEach(r => {
      if (r.key === "RESERVE"){ reserve = r.allocated; return; }
      if (r.actual + r.planned > EPS){ forecastOwned += r.actual; forecastCash += r.planned; ownedMarket += r.actual > 0 ? r.market : 0; }
      else forecastCash += r.allocated;
    });
    const sale = Number(rig.expectedSalePrice) > 0 ? Number(rig.expectedSalePrice) : 0;
    const view = cost => sale > 0 && cost > 0 ? {cost, profit:sale - cost, roi:(sale - cost) / cost * 100, margin:(sale - cost) / sale * 100} : {cost, profit:null, roi:null, margin:null};
    const intel = {
      sale, reserve,
      forecast:forecastOwned + forecastCash,
      cash:view(forecastCash),
      cost:view(forecastOwned + forecastCash),
      economic:view(forecastCash + ownedMarket),
      ownedCost:forecastOwned, ownedMarket:ownedMarket
    };
    return {
      currency:c, mode:plan.mode, profile:plan.profile, hasPlan:plan.exists, budgetMode:bm.mode,
      limit, valid:limit > 0, allocated, baseAllocated, postage, unallocated, overAllocated:limit > 0 && allocated - limit > EPS,
      paid:paidTotal, saved, overspent, free, forecastFree, overBudget:limit > 0 && free < -EPS,
      actual, pending, remaining:bm.available, usedPct:bm.usedPct, tone:bm.tone,
      rows, over, unused, intel
    };
  }

  // ---------- parsing / suggestions ----------
  function parseEntry(raw, currency){
    const text = String(raw == null ? "" : raw).trim();
    if (!text) return {ok:true, rsd:0};
    const euros = /(?:\bEUR\b|€)/i.test(text), dinars = /(?:\bRSD\b|\bdin(?:ara)?\b|дин\.?)/i.test(text);
    if (euros && dinars) return {ok:false, error:"Enter one currency: EUR or RSD."};
    const entryCurrency = euros ? "EUR" : dinars ? "RSD" : currency;
    const amount = text.replace(/\b(?:EUR|RSD|din(?:ara)?)\b|€|дин\.?/gi, "").trim();
    const r = B.parse(amount, entryCurrency);
    if (r.ok) return {ok:true, rsd:r.rsd, currency:entryCurrency};
    if (r.code === "ZERO") return {ok:true, rsd:0};
    const msg = {NONNUMERIC:"Enter a plain number, e.g. 105 or 12.500.", NEGATIVE:"An allocation can't be negative.", TOO_LARGE:"That amount is too large.", CURRENCY:"Choose EUR or RSD."};
    return {ok:false, error:msg[r.code] || msg.NONNUMERIC};
  }

  function suggest(rig, profileKey){
    const c = cur(rig), limit = B.isValid(rig && rig.budget) ? Number(rig.budget) : 0;
    const profile = PROFILES[profileKey] || PROFILES.GENERAL;
    const out = {};
    CAT_KEYS.forEach(k => { out[k] = 0; });
    if (!(limit > 0)) return out;
    const total = fromRsd(Math.max(0, limit - postageTotal(rig)), c), step = c === "EUR" ? 1 : 100;
    const SC = globalThis.PN_RIG_SCOPE, w = k => (SC && SC.catLocked(rig, k) ? 0 : (profile.w[k] || 0));   // client-owned categories are not part of the job
    const weight = CAT_KEYS.reduce((t, k) => t + w(k), 0) || 1;
    CAT_KEYS.forEach(k => {
      out[k] = Math.floor(total * w(k) / weight / step) * step;   // rounding leftover stays as remaining budget
    });
    CAT_KEYS.forEach(k => { out[k] = toRsd(out[k], c); });
    return out;
  }

  // ---------- view ----------
  const NO_BREAK = String.fromCharCode(160);
  const pct = v => (Math.round(v * 10) / 10).toLocaleString("en-US") + "%";
  function inputValue(rsd, c){
    if (!(rsd > 0)) return "";
    const v = fromRsd(rsd, c);
    return c === "EUR" ? v.toLocaleString("en-IE", {maximumFractionDigits:2}) : v.toLocaleString("en-US", {maximumFractionDigits:0}).replace(/,/g, ".");
  }
  // One entry currency for the whole panel; a single box can still take the other one by typing "600 RSD".
  const panelCur = rig => state.rigAllocCur === "EUR" || state.rigAllocCur === "RSD" ? state.rigAllocCur : cur(rig);
  const entryFor = (rig, key) => {
    const e = state.rigAllocEntry;
    return e && e.rig === rig && e.key === key ? e : null;
  };

  function statLine(label, value, sub, cls, live){
    return '<div class="pa-stat' + (cls ? " " + cls : "") + '"><span>' + label + '</span><b data-live="' + live + '">' + value + '</b>' + (sub ? '<small data-live="' + live + ':sub">' + sub + '</small>' : "") + '</div>';
  }

  function barHtml(m){
    const used = m.allocated;
    const scale = Math.max(m.limit, used, 1);
    const segs = m.rows.filter(r => r.allocated + r.postage > EPS).map(r =>
      '<i style="width:' + ((r.allocated + r.postage) / scale * 100).toFixed(3) + '%;background:' + r.color + '" title="' + escAttr(r.label + ": " + show(r.allocated, m.currency) + (r.postage ? " + " + show(r.postage, m.currency) + " postage" : "")) + '"></i>').join("");
    const free = m.valid && m.free > EPS ? '<i class="pa-free" style="width:' + (m.free / scale * 100).toFixed(3) + '%" title="' + escAttr("Not allocated: " + show(m.free, m.currency)) + '"></i>' : "";
    const tick = m.valid && (m.overAllocated || m.overBudget) ? '<b class="pa-limit" style="left:' + (m.limit / scale * 100).toFixed(3) + '%" title="Budget limit"></b>' : "";
    return segs + free + tick;
  }

  function flagsHtml(m){
    const f = [];
    if (!m.valid) f.push(["warn", "Set a build budget above to see how much is left to allocate."]);
    else if (m.overAllocated) f.push(["over", "The plan exceeds the total budget by " + show(m.allocated - m.limit, m.currency) + ". Reduce an allocation or raise the budget — nothing is changed for you."]);
    if (m.over.length) f.push(["warn", m.over.length + " categor" + (m.over.length === 1 ? "y needs" : "ies need") + " more allocation. " + (m.free > EPS ? show(m.free, m.currency) + " is not allocated yet. " : "Adjust the amounts below. ") + "You can still edit and save this plan."]);
    if (!f.length && m.valid && m.hasPlan && m.allocated > EPS && m.free > EPS) f.push(["info", show(m.free, m.currency) + " of the budget is not allocated yet."]);
    return f.map(x => '<li class="is-' + x[0] + '">' + escHtml(x[1]) + "</li>").join("");
  }

  function summaryText(m){
    if (!m.valid) return "Set a build budget to start planning";
    if (m.allocated <= EPS) return "Nothing allocated yet · " + show(m.limit, m.currency) + " to place";
    return show(m.allocated, m.currency) + " of " + show(m.limit, m.currency) + " allocated incl. postage" + (m.overAllocated ? " · over by " + show(m.allocated - m.limit, m.currency) : m.free > EPS ? " · " + show(m.free, m.currency) + " unallocated" : "");
  }

  function statsHtml(m){
    const c = m.currency;
    const ff = m.forecastFree, un = !m.valid ? "—" : ff < -EPS ? "−" + show(-ff, c) : show(Math.max(0, ff), c);
    return '<div class="pa-stats">'
      + statLine("Total build budget", m.valid ? show(m.limit, c) : "Not set", "", "", "s:limit")
      + statLine("Allocated incl. postage", show(m.allocated, c), (m.valid && m.limit > 0 ? pct(m.allocated / m.limit * 100) + " of budget" : "") + (m.postage ? " · " + show(m.postage, c) + " postage" : ""), "", "s:alloc")
      + statLine(ff < -EPS ? "Over budget" : "Budget left", un, (() => { const nb = m.rows.filter(r => !r.locked && r.allocated > EPS && r.actual + r.planned <= EPS); return nb.length ? "Parts at cost + " + nb.map(r => r.label + " " + show(r.allocated, c)).join(", ") + " still to buy" : "Budget minus what the parts cost"; })(), ff < -EPS ? "is-over" : m.valid ? "is-free" : "", "s:free")
      + "</div>";
  }

  function reconciliationHtml(m){
    const rows = m.rows.filter(r => !r.locked && (r.allocated > EPS || r.postage > EPS));
    const pieces = rows.map(r => '<div><span>' + escHtml(r.label) + '</span><b>' + show(r.allocated, m.currency) + '</b></div>'
      + (r.postage > EPS ? '<div class="pa-reconcile-post"><span>' + escHtml(r.label) + ' postage</span><b>' + show(r.postage, m.currency) + '</b></div>' : '')).join('');
    const check = rows.reduce((n, r) => n + r.allocated + r.postage, 0);
    return '<details class="pa-reconcile" data-live="reconcile"><summary>See how the allocated total adds up <b>' + show(m.allocated, m.currency) + '</b></summary>'
      + '<div class="pa-reconcile-list">' + (pieces || '<p>No allocations yet.</p>')
      + '<div class="pa-reconcile-total"><span>Total allocated</span><b>' + show(check, m.currency) + '</b></div>'
      + (Math.abs(check - m.allocated) > EPS ? '<p role="alert">Allocation total does not match the rows.</p>' : '') + '</div></details>';
  }

  function editImpactHtml(rig, m){
    const saved = rig && rig.id && Store.get("rigs", rig.id);
    const newCost = rigDerived(rig);
    if (!saved) {
      const bits = ['<span>Budget left <b>' + show(m.forecastFree, m.currency) + '</b></span>', '<span>Build cost <b>' + show(newCost.totalCost, m.currency) + '</b></span>'];
      if (Number(rig.expectedSalePrice) > 0) bits.push('<span>Expected profit <b>' + (newCost.profit < 0 ? '−' : '') + show(Math.abs(newCost.profit), m.currency) + '</b></span>');
      const perf = Number(newCost.hardware && newCost.hardware.performance);
      if (newCost.hardware && newCost.hardware.complete && Number.isFinite(perf)) bits.push('<span>Estimated performance <b>' + Math.round(perf) + '/100</b></span>');
      return '<div class="pa-edit-impact" data-live="impact"><b>Before first save</b>' + bits.join('') + '</div>';
    }
    const before = model(saved), oldCost = rigDerived(saved);
    const changes = [];
    const delta = (name, a, b) => {
      if (Math.abs(a - b) > EPS) changes.push('<span>' + name + ' <b>' + (b > a ? '+' : '−') + show(Math.abs(b - a), m.currency) + '</b></span>');
    };
    delta('Allocated', before.allocated, m.allocated);
    delta('Budget left', before.forecastFree, m.forecastFree);
    delta('Build cost', oldCost.totalCost, newCost.totalCost);
    if (Number(saved.expectedSalePrice) > 0 && Number(rig.expectedSalePrice) > 0) delta('Expected profit', oldCost.profit, newCost.profit);
    const oldPerf = Number(oldCost.hardware && oldCost.hardware.performance), newPerf = Number(newCost.hardware && newCost.hardware.performance);
    if (Number.isFinite(oldPerf) && Number.isFinite(newPerf) && oldPerf !== newPerf) changes.push('<span>Estimated performance <b>' + (newPerf > oldPerf ? '+' : '') + (newPerf - oldPerf).toFixed(0) + '</b></span>');
    return changes.length ? '<div class="pa-edit-impact" data-live="impact"><b>Changes since saved</b>' + changes.join('') + '</div>' : '<div data-live="impact"></div>';
  }

  function rowHtml(rig, m, r, plan){
    const c = m.currency, e = entryFor(rig, r.key), entryCurrency = plan.inputCurrency[r.key] || panelCur(rig);
    const val = e ? e.raw : inputValue(r.allocated, entryCurrency);
    const sug = plan.mode === "SUGGESTED" && m.valid ? suggest(rig, plan.profile)[r.key] : null;
    const PG = globalThis.PN_RIG_POSTAGE, ps = PG && PG.catState && r.key !== "RESERVE" ? PG.catState(rig, r.key) : null;
    const postBtn = ps ? '<button type="button" class="pa-post' + (ps.on ? ' is-on' : '') + '" data-rig-alloc-post="' + r.key + '" aria-pressed="' + (ps.on ? "true" : "false") + '"'
      + ' aria-label="' + escAttr('Postage for ' + r.label) + '" title="' + escAttr(ps.mode === "owned" ? (ps.on ? "Postage " + show(ps.amount, c) + " is in the Vault part's cost (Parts Vault) · click to remove" : "Add postage (" + show(PG.defaultRsd(), c) + ") to the Vault part · saved to Parts Vault") : ps.on ? "Postage " + show(ps.amount, c) + " is added to " + r.label + " · click to remove" : "Add postage (" + show(PG.defaultRsd(), c) + ") to " + r.label) + '">'
      + '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg></button>' : "";
    return '<div class="pa-row" data-alloc-row="' + r.key + '" data-live-attrs="row:' + r.key + '">'
      + '<div class="pa-name">' + (globalThis.PN_RIG_ICONS && PN_RIG_ICONS.svg(r.key) ? '<b class="pa-ico" style="color:' + r.color + '">' + PN_RIG_ICONS.svg(r.key, 16) + '</b>' : '<i style="background:' + r.color + '"></i>') + '<span>' + escHtml(r.label) + '</span></div>'
      + '<div class="pa-cell pa-in">' + postBtn + '<label class="pa-lab" for="pa-in-' + r.key + '">Allocated</label><div class="pa-entry"><input id="pa-in-' + r.key + '" type="text" inputmode="decimal" autocomplete="off" data-rig-alloc-input="' + r.key + '" aria-label="' + escAttr(r.label + " allocation in " + entryCurrency) + '" placeholder="0" value="' + escAttr(val) + '"' + (e && e.error ? ' aria-invalid="true" aria-describedby="pa-err-' + r.key + '"' : "") + '><span class="pa-unit" aria-hidden="true">' + entryCurrency + '</span></div>'
        + (e && e.error ? '<p class="pa-err" id="pa-err-' + r.key + '" role="alert">' + escHtml(e.error) + '</p>' : "")
        + (r.postage ? '<small class="pa-postage-add">+ ' + show(r.postage, c) + ' postage</small>' : '')
        + (sug != null && Math.abs(sug - r.allocated) > EPS ? '<button type="button" class="pa-use" data-rig-alloc-use="' + r.key + '" title="Use the suggested amount for this category only">Use ' + show(sug, c) + '</button>' : "") + '</div>'
      + '<div class="pa-paid" data-live="paid:' + r.key + '">' + (r.isPaid ? show(r.paid, c) : '<span class="pa-dash">—</span>') + '</div>'
      + leftHtml(r, c)
      + '</div>';
  }

  function leftHtml(r, c){
    if (r.left == null) return '<div class="pa-left" data-live="left:' + r.key + '"><span class="pa-dash">—</span></div>';
    const tone = r.left > EPS ? "is-under" : r.left < -EPS ? "is-overrun" : "is-even";
    const text = r.left > EPS ? "+" + show(r.left, c) : r.left < -EPS ? "−" + show(-r.left, c) : "On budget";
    const tip = r.left > EPS ? show(r.left, c) + " under the allocation, back in the remaining budget" : r.left < -EPS ? show(-r.left, c) + " over the allocation, taken from the remaining budget" : "Paid exactly what was allocated";
    const cover = r.left < -EPS ? '<button type="button" class="pa-cover" data-rig-alloc-cover="' + r.key + '" title="' + escAttr("Raise the " + r.label + " allocation by " + show(-r.left, c) + " so it covers what was paid") + '">Cover</button>' : "";
    return '<div class="pa-left ' + tone + '" data-live="left:' + r.key + '" title="' + escAttr(tip) + '">' + cover + text + '</div>';
  }
  function money3(v, c){ return v == null ? "—" : (v < 0 ? "−" : "") + show(Math.abs(v), c); }
  function intelHtml(m){
    const c = m.currency, i = m.intel;
    const col = (title, sub, v) => '<div class="pa-ic"><span>' + title + '</span><small>' + sub + '</small><dl><div><dt>Cost</dt><dd>' + show(v.cost, c) + '</dd></div><div><dt>Profit</dt><dd class="' + (v.profit == null ? "" : v.profit < 0 ? "neg" : "pos") + '">' + money3(v.profit, c) + '</dd></div><div><dt>ROI</dt><dd>' + (v.roi == null ? "—" : pct(v.roi)) + '</dd></div><div><dt>Margin</dt><dd>' + (v.margin == null ? "—" : pct(v.margin)) + '</dd></div></dl></div>';
    const unusedLine = m.unused.length ? m.unused.map(r => escHtml(r.label) + " " + show(r.allocated - r.commit, c)).join(" · ") : "None";
    const overLine = m.over.length ? m.over.map(r => escHtml(r.label) + " +" + show(Math.max(0, r.commit - r.allocated), c)).join(" · ") : "None";
    return '<div class="pa-intel-body"><div class="pa-ifacts">'
      + '<div><span>Forecast expenditure</span><b>' + show(i.forecast, c) + '</b><small>assigned parts at cost, the rest at their allocation</small></div>'
      + '<div><span>Projected resale</span><b>' + (i.sale > 0 ? show(i.sale, c) : "Not set") + '</b><small>' + (i.sale > 0 ? "expected sale price" : "set it under Pricing") + '</small></div>'
      + '<div><span>Over allocation</span><b>' + overLine + '</b><small>categories above their allocation</small></div>'
      + '<div><span>Unused allocation</span><b>' + unusedLine + '</b><small>flexibility left in assigned categories</small></div></div>'
      + '<div class="pa-icols">'
      + col("New cash only", "planned + unassigned plan; owned parts ignored", i.cash)
      + col("Total cost basis", "owned parts at acquisition cost", i.cost)
      + col("Economic cost", "owned parts at market value (opportunity cost)", i.economic)
      + '</div><p class="pa-note">New cash is what you still have to spend. Economic cost also counts what your owned parts could have sold for, so a profit that only looks good on new cash is called out.</p></div>';
  }

  function modeBar(rig, m, plan){
    const seg = (key, label) => '<button type="button" class="' + (plan.mode === key ? "is-on" : "") + '" data-rig-alloc-mode="' + key + '" aria-pressed="' + (plan.mode === key) + '">' + label + '</button>';
    const confirm = state.rigAllocConfirm;
    let actions = "";
    if (plan.mode === "SUGGESTED"){
      actions += '<label class="pa-prof"><span>Build profile</span><select data-rig-alloc-profile aria-label="Build profile for suggestions">' + Object.keys(PROFILES).map(k => '<option value="' + k + '"' + (plan.profile === k ? " selected" : "") + ">" + PROFILES[k].label + "</option>").join("") + '</select></label>';
      if (confirm === "apply") actions += '<span class="pa-confirm">Replace your current allocations with the suggestion? <button type="button" class="btn btn-sm btn-primary" data-rig-alloc-apply-confirm>Replace</button><button type="button" class="btn btn-sm" data-rig-alloc-cancel>Keep mine</button></span>';
      else actions += '<button type="button" class="btn btn-sm" data-rig-alloc-apply' + (m.valid ? "" : " disabled") + '>Apply suggestion</button>';
    }
    if (m.baseAllocated > EPS){
      if (confirm === "clear") actions += '<span class="pa-confirm">Clear every allocation? <button type="button" class="btn btn-sm btn-primary" data-rig-alloc-clear-confirm>Clear</button><button type="button" class="btn btn-sm" data-rig-alloc-cancel>Keep</button></span>';
      else if (!confirm) actions += '<button type="button" class="btn btn-sm" data-rig-alloc-clear>Clear all</button>';
    }
    const pc = panelCur(rig);
    actions += '<span class="pa-curs" role="group" aria-label="Amounts entered in"><span>Amounts in</span>' + ["EUR", "RSD"].map(k => '<button type="button" data-rig-alloc-panelcur="' + k + '" aria-pressed="' + (pc === k) + '"' + (pc === k ? ' class="is-on"' : "") + '>' + k + '</button>').join("") + '</span>';
    const help = plan.mode === "SUGGESTED"
      ? "Suggestions follow the build profile; nothing changes until you apply one."
      : "Planning only: no money moves and nothing is marked purchased.";
    return '<div class="pa-modebar"><div class="pa-seg" role="group" aria-label="Planning mode">' + seg("MANUAL", "Manual allocation") + seg("SUGGESTED", "Suggested allocation") + '</div>' + actions + '</div><p class="pa-help">' + help + '</p>';
  }

  function panelHtml(rig){
    const m = model(rig), plan = readPlan(rig);
    const open = foldState("alloc", m.hasPlan && m.allocated > EPS);
    return '<details class="pn-rig-alloc" data-rig-alloc data-rig-fold="alloc"' + (open ? " open" : "") + '>'
      + '<summary><b>Budget allocation</b><span data-live="sum">' + escHtml(summaryText(m)) + '</span><i aria-hidden="true"></i></summary>'
      + '<div class="pa-body">' + modeBar(rig, m, plan)
      + '<div data-live="stats">' + statsHtml(m) + '</div>'
      + editImpactHtml(rig, m)
      + reconciliationHtml(m)
      + '<div class="pa-bar" role="img" aria-label="' + escAttr("Budget distribution across categories") + '" data-live="bar">' + barHtml(m) + '</div>'
      + '<ul class="pa-flags" role="status" aria-live="polite" data-live="flags">' + (m.overAllocated ? '<li class="is-over">Allocations exceed the total budget by ' + show(m.allocated - m.limit, m.currency) + '.</li>' : '') + '</ul>'
      + '<div class="pa-rows"><div class="pa-head"><span>Category</span><span>Allocated</span><span>Paid</span><span>Left</span></div>'
      + m.rows.filter(r => !r.locked).map(r => rowHtml(rig, m, r, plan)).join("") + '<div class="pa-total"><span>Total</span><strong data-live="total">' + show(m.allocated, m.currency) + '</strong><strong class="pa-paid" data-live="total:paid">' + (m.paid > EPS ? show(m.paid, m.currency) : '<span class="pa-dash">—</span>') + '</strong><strong class="pa-left ' + (m.saved - m.overspent > EPS ? "is-under" : m.saved - m.overspent < -EPS ? "is-overrun" : "is-even") + '" data-live="total:left">' + (m.saved > EPS || m.overspent > EPS ? (m.saved - m.overspent >= 0 ? "+" : "−") + show(Math.abs(m.saved - m.overspent), m.currency) : '<span class="pa-dash">—</span>') + '</strong></div></div>'
      + (m.rows.some(r => r.locked) ? '<p class="pa-scope-note">Client-owned, not in this job: <b>' + escHtml(m.rows.filter(r => r.locked).map(r => r.label).join(", ")) + '</b>. They stay in Build Check and take nothing from the budget.</p>' : "")
      + '</div></details>';
  }

  function chipHtml(rig){
    const m = model(rig);
    return '<div class="pn-alloc-chip" data-rig-alloc-chip><div class="pc-head"><b>Budget allocation</b><button type="button" class="btn btn-sm" data-rig-alloc-open>Open planner</button></div>'
      + '<div class="pa-bar" aria-hidden="true" data-live="chip:bar">' + barHtml(m) + '</div>'
      + '<div class="pc-line" data-live="chip:line">' + escHtml(summaryText(m)) + '</div>'
      + '<div class="pc-warn" data-live="chip:warn">' + (m.overAllocated ? 'Allocations exceed the total budget' : '') + '</div></div>';
  }

  function foldState(key, fallback){
    const map = state.rigCompactPanels || (state.rigCompactPanels = {});
    return Object.prototype.hasOwnProperty.call(map, key) ? !!map[key] : !!fallback;
  }

  // The last planned price of a category is remembered once a vault part takes its place, so
  // "planned vs actual" still has both sides. It only ever lives on the rig draft being edited.
  function rememberPlanned(rig){
    if (!rig || !rig.budgetPlan) return;
    const by = costs(rig), plan = readPlan(rig);
    let changed = false;
    const next = Object.assign({}, plan.planned);
    CAT_KEYS.forEach(k => {
      const p = by[k].planned, x = by[k].actual;
      if (p > 0 && Math.abs((next[k] || 0) - p) > 1e-6){ next[k] = p; changed = true; }
      else if (p <= 0 && x <= 0 && next[k]){ delete next[k]; changed = true; }
    });
    if (changed) rig.budgetPlan = Object.assign({}, rig.budgetPlan, {planned:next});
  }

  // ---------- render hook ----------
  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    const rig = state.rigDraft;
    if (!rig || html.indexOf("data-rig-budget-rail") < 0) return html;
    try {
      rememberPlanned(rig);
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      const rail = tpl.content.querySelector("[data-rig-budget-rail]");
      if (!rail) return html;
      const side = rail.parentElement;
      const components = tpl.content.querySelector(".bw-ws-main > .panel");
      rail.insertAdjacentHTML("afterend", chipHtml(rig));
      if (components && side && side.classList.contains("bw-ws-side")) components.insertAdjacentHTML("afterend", panelHtml(rig));
      else side.querySelector("[data-rig-alloc-chip]").insertAdjacentHTML("afterend", panelHtml(rig));
      return tpl.innerHTML;
    } catch (_e) { return html; }
  };

  // Remember planned prices at save time too, so a plan keeps both sides even if the page never re-rendered in between.
  const BASE_SAVE = saveRigDraft;
  saveRigDraft = function(){
    try { rememberPlanned(state.rigDraft); } catch (_e) { /* planning aid only */ }
    return BASE_SAVE.apply(this, arguments);
  };

  // ---------- live patching (no re-render while typing) ----------
  function patchFrom(html, scopeSel){
    const holder = document.createElement("div");
    holder.innerHTML = html;
    const fresh = holder.firstElementChild;
    const old = document.querySelector(scopeSel);
    if (!fresh || !old) return;
    fresh.querySelectorAll("[data-live]").forEach(n => {
      const t = old.querySelector('[data-live="' + n.getAttribute("data-live") + '"]');
      if (!t) return;
      const wasOpen = t.tagName === "DETAILS" && t.open;
      if (t.innerHTML !== n.innerHTML) t.innerHTML = n.innerHTML;
      if (wasOpen) t.open = true;
      if (t.className !== n.className) t.className = n.className;
      const st = n.getAttribute("style") || "";
      if ((t.getAttribute("style") || "") !== st) t.setAttribute("style", st);
    });
    fresh.querySelectorAll("[data-live-attrs]").forEach(n => {
      const t = old.querySelector('[data-live-attrs="' + n.getAttribute("data-live-attrs") + '"]');
      if (!t) return;
      if (t.className !== n.className) t.className = n.className;
      const st = n.getAttribute("style") || "";
      if ((t.getAttribute("style") || "") !== st) t.setAttribute("style", st);
    });
  }
  function refreshLive(){
    const rig = state.rigDraft;
    if (!rig) return;
    patchFrom(panelHtml(rig), "[data-rig-alloc]");
    patchFrom(chipHtml(rig), "[data-rig-alloc-chip]");
    // Keep the BUILD BUDGET card in step (it reads the same Budget left), without touching its input while it has focus.
    const card = document.querySelector("[data-rig-budget-rail]");
    if (card && typeof globalThis.pnRigBudgetRailHtml === "function" && !card.contains(document.activeElement)){
      try {
        const h = document.createElement("div"); h.innerHTML = globalThis.pnRigBudgetRailHtml(rig);
        const fresh = h.firstElementChild, meter = card.querySelector(".pn-rig-budget-meter");
        if (fresh && meter){
          // Only the figures change; the input, its conversion line and the ledger fold stay as they are.
          card.className = fresh.className; card.setAttribute("data-budget-tone", fresh.getAttribute("data-budget-tone") || "");
          card.querySelectorAll(".pn-rig-budget-stat").forEach(n => n.remove());
          fresh.querySelectorAll(".pn-rig-budget-stat").forEach(n => meter.before(n.cloneNode(true)));
          [".pn-rig-budget-meter", ".pn-rig-budget-legend", ".pn-rig-budget-foot"].forEach(sel => { const o = card.querySelector(sel), f = fresh.querySelector(sel); if (o && f) o.replaceWith(f.cloneNode(true)); });
        }
      } catch (_e) { /* the card refreshes on the next render */ }
    }
  }

  // ---------- events ----------
  function rerender(){ if (typeof render === "function") render(); }

  // While a box holds an amount typed in the other currency, say what it comes to in the budget currency.
  function paintConv(inp, text){
    const host = inp.closest(".pa-in"), entry = inp.closest(".pa-entry");
    if (!host || !entry) return;
    let n = host.querySelector(".pa-conv");
    if (!text){ if (n) n.remove(); return; }
    if (!n){ n = document.createElement("small"); n.className = "pa-conv"; n.setAttribute("aria-live", "polite"); entry.insertAdjacentElement("afterend", n); }
    n.textContent = "= " + text + " · press Enter to lock it in";
  }

  document.addEventListener("input", ev => {
    const inp = ev.target && ev.target.closest && ev.target.closest("[data-rig-alloc-input]");
    const rig = state.rigDraft;
    if (!inp || !rig) return;
    const key = inp.getAttribute("data-rig-alloc-input");
    const keyCurrency = readPlan(rig).inputCurrency[key] || panelCur(rig);
    const res = parseEntry(inp.value, keyCurrency);
    if (res.ok){
      state.rigAllocEntry = null;
      writePlan(rig, p => { p.alloc[key] = res.rsd; if (res.currency && res.currency !== keyCurrency) p.inputCurrency[key] = res.currency; });
      const unit = inp.closest(".pa-entry").querySelector(".pa-unit");
      if (unit && res.currency) unit.textContent = res.currency;
      inp.removeAttribute("aria-invalid");
      const err = inp.closest(".pa-in").querySelector(".pa-err");
      if (err) err.remove();
      paintConv(inp, res.rsd > 0 && (res.currency || keyCurrency) !== cur(rig) ? show(res.rsd, cur(rig)) : "");
    } else {
      paintConv(inp, "");
      state.rigAllocEntry = {rig, key, raw:inp.value, error:res.error};
      inp.setAttribute("aria-invalid", "true");
      let err = inp.closest(".pa-in").querySelector(".pa-err");
      if (!err){ err = document.createElement("p"); err.className = "pa-err"; err.setAttribute("role", "alert"); inp.closest(".pa-entry").insertAdjacentElement("afterend", err); }
      err.textContent = res.error;
    }
    refreshLive();
  }, true);

  // Cover: the category's allocation grows by exactly its overspend (the remaining budget already counted it).
  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-rig-alloc-cover]") : null;
    const rig = state.rigDraft;
    if (!b || !rig) return;
    ev.preventDefault(); ev.stopPropagation();
    const key = b.getAttribute("data-rig-alloc-cover"), row = model(rig).rows.find(r => r.key === key);
    if (!row || !(row.left < -EPS)) return;
    state.rigAllocEntry = null;
    writePlan(rig, p => { p.alloc[key] = (Number(p.alloc[key]) || 0) + (-row.left); });
    rerender();
  }, true);

  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-rig-alloc-panelcur]") : null;
    const rig = state.rigDraft;
    if (!b || !rig) return;
    ev.preventDefault();
    const v = b.getAttribute("data-rig-alloc-panelcur");
    if (v !== "EUR" && v !== "RSD") return;
    state.rigAllocCur = v;
    state.rigAllocEntry = null;
    if (Object.keys(readPlan(rig).inputCurrency).length) writePlan(rig, p => { p.inputCurrency = {}; });
    rerender();
  }, true);

  document.addEventListener("change", ev => {
    const t = ev.target;
    const rig = state.rigDraft;
    if (!t || !t.closest || !rig) return;
    const inp = t.closest("[data-rig-alloc-input]");
    if (inp){
      const e = entryFor(rig, inp.getAttribute("data-rig-alloc-input"));
      if (!e){
        // Enter / leaving the box seals the amount: an entry typed in the other currency is converted and shown in the budget currency.
        const key = inp.getAttribute("data-rig-alloc-input"), home = panelCur(rig);
        if (readPlan(rig).inputCurrency[key] && readPlan(rig).inputCurrency[key] !== home){
          writePlan(rig, p => { delete p.inputCurrency[key]; });
          const unit = inp.closest(".pa-entry").querySelector(".pa-unit");
          if (unit) unit.textContent = home;
        }
        inp.value = inputValue(readPlan(rig).alloc[key], home);
        paintConv(inp, "");
        refreshLive();
      }
      return;
    }
    const entryCurrency = t.closest("[data-rig-alloc-currency]");
    if (entryCurrency){
      const key = entryCurrency.getAttribute("data-rig-alloc-currency");
      if (entryCurrency.value !== "EUR" && entryCurrency.value !== "RSD") return;
      state.rigAllocEntry = null;
      writePlan(rig, p => { p.inputCurrency[key] = entryCurrency.value; });
      rerender();
      return;
    }
    const prof = t.closest("[data-rig-alloc-profile]");
    if (prof){
      writePlan(rig, p => { if (PROFILES[prof.value]) p.profile = prof.value; });
      state.rigAllocConfirm = null;
      rerender();
    }
  }, true);

  document.addEventListener("click", ev => {
    const t = ev.target && ev.target.closest ? ev.target : null;
    const rig = state.rigDraft;
    if (!t || !rig) return;
    const mode = t.closest("[data-rig-alloc-mode]");
    if (mode){
      ev.preventDefault();
      writePlan(rig, p => { p.mode = mode.getAttribute("data-rig-alloc-mode") === "SUGGESTED" ? "SUGGESTED" : "MANUAL"; });
      state.rigAllocConfirm = null;
      rerender();
      return;
    }
    const use = t.closest("[data-rig-alloc-use]");
    if (use){
      ev.preventDefault();
      const key = use.getAttribute("data-rig-alloc-use");
      const sug = suggest(rig, readPlan(rig).profile);
      state.rigAllocEntry = null;
      writePlan(rig, p => { p.alloc[key] = sug[key] || 0; });
      rerender();
      return;
    }
    const apply = t.closest("[data-rig-alloc-apply]");
    if (apply){
      ev.preventDefault();
      if (apply.disabled) return;
      const plan = readPlan(rig), has = CAT_KEYS.some(k => plan.alloc[k] > EPS);
      if (has){ state.rigAllocConfirm = "apply"; rerender(); return; }
      applySuggestion(rig);
      return;
    }
    if (t.closest("[data-rig-alloc-apply-confirm]")){ ev.preventDefault(); applySuggestion(rig); return; }
    if (t.closest("[data-rig-alloc-clear]")){ ev.preventDefault(); state.rigAllocConfirm = "clear"; rerender(); return; }
    if (t.closest("[data-rig-alloc-clear-confirm]")){
      ev.preventDefault();
      state.rigAllocConfirm = null; state.rigAllocEntry = null;
      writePlan(rig, p => { CAT_KEYS.forEach(k => { p.alloc[k] = 0; }); });
      rerender();
      return;
    }
    if (t.closest("[data-rig-alloc-cancel]")){ ev.preventDefault(); state.rigAllocConfirm = null; rerender(); return; }
    if (t.closest("[data-rig-alloc-open]")){
      ev.preventDefault();
      const map = state.rigCompactPanels || (state.rigCompactPanels = {});
      map.alloc = true;
      const det = document.querySelector("[data-rig-alloc]");
      if (det){ det.open = true; try { det.scrollIntoView({block:"start", behavior:"smooth"}); } catch (_e) { /* cosmetic */ } }
    }
  }, true);

  function applySuggestion(rig){
    const sug = suggest(rig, readPlan(rig).profile);
    state.rigAllocConfirm = null; state.rigAllocEntry = null;
    writePlan(rig, p => { CAT_KEYS.forEach(k => { p.alloc[k] = sug[k] || 0; }); });
    rerender();
  }

  // Duplicating a rig keeps its plan (allocations, mode, profile), never the remembered planned prices.
  const BASE_DUP = Actions.duplicateRig;
  Actions.duplicateRig = function(id){
    const src = Store.get("rigs", id);
    const copy = BASE_DUP.apply(this, arguments);
    if (!copy || !src || !src.budgetPlan) return copy;
    const keep = {v:1, mode:src.budgetPlan.mode, profile:src.budgetPlan.profile, alloc:Object.assign({}, src.budgetPlan.alloc), planned:{}, inputCurrency:Object.assign({}, src.budgetPlan.inputCurrency), updatedAt:nowISO()};
    return Store.update("rigs", copy.id, {budgetPlan:keep}) || Object.assign(copy, {budgetPlan:keep});
  };

  // ---------- styles ----------
  const style = document.createElement("style");
  style.id = "pn-rig-budget-allocation-v1";
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
  style.textContent = `
    .pn-rig-alloc,.pn-alloc-chip{--pa-card:#181320;--pa-line:rgba(255,255,255,.075);--pa-line2:rgba(255,255,255,.12);--pa-text:#f4f0f8;--pa-mute:#9b92a6;--pa-dim:#c9c1d2;
      --pa-accent:#ff2349;--pa-ok:#3ecf7e;--pa-warn:#f2c94c;--pa-bad:#ff6b6b;font-family:${SANS};color:var(--pa-text)}
    .pn-rig-alloc *,.pn-alloc-chip *{font-family:${SANS};letter-spacing:0;text-transform:none;box-sizing:border-box}
    .pn-rig-alloc{margin-top:16px;border:1px solid var(--pa-line);border-radius:8px;background:var(--pa-card)}
    .pn-rig-alloc>summary{display:flex;align-items:center;gap:14px;padding:14px 20px;cursor:pointer;list-style:none}
    .pn-rig-alloc>summary::-webkit-details-marker{display:none}
    .pn-rig-alloc>summary b{font:600 15px/1.3 ${SANS};white-space:nowrap}
    .pn-rig-alloc>summary span{min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 13px/1.3 ${SANS};color:var(--pa-mute);font-variant-numeric:tabular-nums}
    .pn-rig-alloc>summary i,.pa-intel>summary::before{content:"";width:7px;height:7px;border-right:1.5px solid var(--pa-mute);border-bottom:1.5px solid var(--pa-mute);transform:rotate(-45deg);transition:transform .18s ease;flex:none}
    .pn-rig-alloc[open]>summary i{transform:rotate(45deg)}
    .pn-rig-alloc[open]>summary{border-bottom:1px solid var(--pa-line)}
    .pa-body{padding:16px 20px 20px}
    .pa-modebar{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
    .pa-seg{display:inline-flex;border:1px solid var(--pa-line2);border-radius:8px;overflow:hidden}
    .pa-seg button{height:34px;padding:0 14px;border:0;background:transparent;color:var(--pa-dim);font:500 13px/1 ${SANS};cursor:pointer;transition:background .15s ease,color .15s ease}
    .pa-seg button+button{border-left:1px solid var(--pa-line2)}
    .pa-seg button.is-on{background:rgba(255,35,73,.16);color:#fff}
    .pa-seg button:hover:not(.is-on){background:rgba(255,255,255,.05)}
    .pa-prof{display:inline-flex;align-items:center;gap:8px;font:400 13px/1 ${SANS};color:var(--pa-mute)}
    .pa-prof select,.pn-rig-alloc input{height:34px;padding:0 10px;border:1px solid var(--pa-line2);border-radius:6px;background:rgba(255,255,255,.035);color:var(--pa-text);font:400 14px/1 ${SANS};color-scheme:dark}
    .pa-prof select option{background:#181320;color:#f4f0f8}
    .pn-rig-alloc input{width:100%;font-variant-numeric:tabular-nums;text-align:right}
    .pa-entry{display:flex;align-items:center;gap:4px;min-width:0}
    .pa-entry input{flex:1 1 0;min-width:0;width:auto}
    .pa-entry select{flex:0 0 66px;width:66px;height:34px;padding:0 4px;border:1px solid var(--pa-line2);border-radius:6px;background:rgba(255,255,255,.035);color:var(--pa-text);font:500 11px/1 ${SANS};color-scheme:dark;cursor:pointer}
    .pa-conv{display:block;margin:3px 0 0;font:500 11.5px/1.3 ${SANS};color:#f2c94c;text-align:right;font-variant-numeric:tabular-nums}
    .pa-postage-add{display:block;margin:4px 0 0;font:500 11.5px/1.3 ${SANS};color:#ff9fb0;text-align:right;font-variant-numeric:tabular-nums}
    .pa-entry select option{background:#181320;color:#f4f0f8}
    .pn-rig-alloc input::placeholder{color:#6f6779}
    .pn-rig-alloc input:focus-visible,.pa-prof select:focus-visible,.pa-entry select:focus-visible,.pa-seg button:focus-visible,.pn-rig-alloc summary:focus-visible,.pa-use:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    .pn-rig-alloc input[aria-invalid=true]{border-color:var(--pa-bad)}
    .pa-confirm{display:inline-flex;align-items:center;flex-wrap:wrap;gap:8px;font:400 13px/1.3 ${SANS};color:var(--pa-dim)}
    .pa-help{margin:10px 0 0;font:400 13px/1.45 ${SANS};color:var(--pa-mute)}
    .pa-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin-top:16px;border:1px solid var(--pa-line);border-radius:8px}
    .pa-reconcile{margin:10px 0 0;border:1px solid var(--pa-line);border-radius:8px;background:rgba(255,255,255,.018);font:400 12px/1.4 ${SANS}}
    .pa-reconcile>summary{cursor:pointer;padding:9px 13px;color:var(--pa-dim)}
    .pa-reconcile>summary b{float:right;color:var(--pa-text);font-variant-numeric:tabular-nums}
    .pa-reconcile-list{padding:3px 13px 10px;border-top:1px solid var(--pa-line)}
    .pa-reconcile-list>div{display:flex;justify-content:space-between;gap:12px;padding:4px 0}
    .pa-reconcile-list b{font-variant-numeric:tabular-nums}
    .pa-reconcile-post{color:var(--pa-mute);padding-left:14px!important}
    .pa-reconcile-total{margin-top:5px;border-top:1px solid var(--pa-line2);font-weight:700}
    .pa-edit-impact:not(:empty){display:flex;flex-wrap:wrap;gap:5px 16px;margin-top:10px;padding:9px 12px;border:1px solid var(--pa-line);border-radius:8px;font:400 12px/1.4 ${SANS};color:var(--pa-dim)}
    .pa-edit-impact b{color:var(--pa-text)}
    .pa-stat{min-width:0;padding:12px 14px;border-right:1px solid var(--pa-line)}
    .pa-stat:last-child{border-right:0}
    .pa-stat>span{display:block;font:400 12.5px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-stat>b{display:block;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 17px/1.25 ${SANS};font-variant-numeric:tabular-nums}
    .pa-stat>small{display:block;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-stat.is-over>b{color:var(--pa-bad)}.pa-stat.is-ok>b,.pa-stat.is-free>b{color:var(--pa-ok)}.pa-stat.is-warn>b{color:var(--pa-warn)}
    .pa-bar{position:relative;display:flex;height:12px;margin-top:16px;border-radius:999px;background:rgba(255,255,255,.06);overflow:hidden}
    .pa-bar>i{display:block;height:100%;min-width:2px;border-right:2px solid var(--pa-card);transition:width .3s ease}
    .pa-bar>i.pa-free{background:repeating-linear-gradient(135deg,rgba(255,255,255,.2) 0 4px,rgba(255,255,255,.05) 4px 8px)}
    .pa-bar>b.pa-limit{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--pa-bad)}
    .pa-flags{margin:12px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
    .pa-flags:empty{display:none}
    .pa-flags li{padding:8px 12px;border:1px solid var(--pa-line2);border-radius:6px;font:400 13.5px/1.4 ${SANS};color:var(--pa-dim)}
    .pa-flags li.is-over{border-color:rgba(255,107,107,.5);background:rgba(255,107,107,.08);color:#ff9a9a}
    .pa-flags li.is-warn{border-color:rgba(242,201,76,.45);background:rgba(242,201,76,.07);color:#f2c94c}
    .pa-rows{margin-top:16px;border:1px solid var(--pa-line);border-radius:8px;overflow:hidden}
    .pa-head,.pa-row,.pa-total{display:grid;grid-template-columns:minmax(150px,1fr) minmax(190px,240px) minmax(84px,110px) minmax(84px,110px);gap:12px;align-items:center}
    .pa-head span:nth-child(n+3){text-align:right}
    .pa-paid,.pa-left{text-align:right;font:500 13px/1.3 ${SANS};font-variant-numeric:tabular-nums;color:var(--pa-text,#e8eaf2);white-space:nowrap}
    .pa-total .pa-paid,.pa-total .pa-left{font-weight:600;font-size:14px}
    .pa-left.is-under{color:#3ecf7e}.pa-left.is-overrun{color:#ff6b6b}.pa-left.is-even{color:var(--pa-mute)}
    .pa-dash{color:var(--pa-mute);opacity:.6}
    .pa-ico{display:inline-flex;align-items:center;flex:none;font-weight:inherit}
    .pa-cover{appearance:none;margin:0 8px 0 0;padding:2px 7px;border:1px solid rgba(255,255,255,.16);border-radius:5px;background:transparent;color:var(--pa-mute);font:500 11px/1.3 ${SANS};cursor:pointer;vertical-align:1px}
    .pa-cover:hover,.pa-cover:focus-visible{color:var(--pa-text);border-color:rgba(255,255,255,.32)}
    .pa-total>strong[data-live="total"]{text-align:right}
    .pa-head{padding:9px 16px;border-bottom:1px solid var(--pa-line);font:500 12.5px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-head span:last-child{text-align:right}
    .pa-row{padding:6px 16px;border-top:1px solid var(--pa-line);position:relative}
    .pa-row .pa-entry input{height:30px}
    .pa-row .pa-post{top:4px;width:28px;height:28px}
    .pa-row .pa-postage-add{margin-top:2px}
    .pa-head+.pa-row{border-top:0}
    .pa-row:hover{background:rgba(255,255,255,.02)}
    .pa-total{padding:14px 16px;border-top:1px solid var(--pa-line2);font:600 14px/1.3 ${SANS};color:var(--pa-text)}
    .pa-total strong{font:700 17px/1.2 ${SANS};font-variant-numeric:tabular-nums}
    .pa-name{display:flex;align-items:center;gap:10px;min-width:0;font:500 14px/1.3 ${SANS}}
    .pa-name i{width:10px;height:10px;border-radius:3px;flex:none}
    .pa-cell{min-width:0;text-align:right}
    .pa-cell b{display:block;font:500 14px/1.3 ${SANS};font-variant-numeric:tabular-nums;color:var(--pa-text)}
    .pa-cell b em{font-style:normal;font-weight:400;font-size:11.5px;color:var(--pa-mute)}
    .pa-cell b.pos{color:var(--pa-ok)}.pa-cell b.neg{color:var(--pa-bad)}
    .pa-cell small{display:block;font:400 12px/1.3 ${SANS};color:var(--pa-ok);font-variant-numeric:tabular-nums}
    .pa-cell small:empty{display:none}
    .pa-lab{display:none;font:400 12px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-in .pa-lab{display:none}
    .pa-in{position:relative}
    .pa-post{position:absolute;left:-40px;top:5px;width:30px;height:30px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.14);border-radius:8px;background:transparent;color:var(--pa-mute);cursor:pointer;transition:color .15s,border-color .15s,background .15s}
    .pa-post:hover:not(:disabled){color:var(--pa-text);border-color:rgba(255,255,255,.3)}
    .pa-curs{display:inline-flex;align-items:center;gap:0;margin-left:auto;font:500 12px/1 ${SANS};color:var(--pa-mute)}
    .pa-curs>span{margin-right:8px}
    .pa-curs button{appearance:none;margin:0;padding:6px 10px;border:1px solid rgba(255,255,255,.14);background:transparent;color:var(--pa-mute);font:600 11.5px/1 ${SANS};letter-spacing:.04em;cursor:pointer}
    .pa-curs button:first-of-type{border-radius:6px 0 0 6px}.pa-curs button:last-of-type{border-radius:0 6px 6px 0;border-left:0}
    .pa-curs button.is-on{background:rgba(255,255,255,.1);color:var(--pa-text)}
    .pa-curs button:focus-visible{outline:2px solid #7fb1ff;outline-offset:-2px}
    .pa-unit{flex:none;min-width:34px;text-align:left;color:var(--pa-mute);font:500 12px/1 ${SANS}}
    .pa-total>strong{font:600 14px/1.3 ${SANS}!important}
    .pa-post.is-on{color:#ff9fb0;border-color:#ff2349;background:rgba(255,35,73,.14)}
    .pa-post:disabled{cursor:default;opacity:.55}
    .pa-post:focus-visible{outline:2px solid #ff7f95;outline-offset:2px}
    .pa-use{display:block;margin:4px 0 0 auto;padding:0;border:0;background:none;font:500 12px/1.3 ${SANS};color:#ff7f95;cursor:pointer;font-variant-numeric:tabular-nums}
    .pa-use:hover{text-decoration:underline}
    .pa-err{margin:4px 0 0;font:400 12px/1.3 ${SANS};color:#ff9a9a;text-align:right}
    .pa-status{display:flex;flex-direction:column;gap:6px;min-width:0}
    .pa-pill{display:inline-block;width:fit-content;max-width:100%;padding:2px 10px;border:1px solid rgba(255,255,255,.12);border-radius:999px;font:500 12.5px/1.4 ${SANS};color:var(--pa-dim);white-space:normal}
    .pa-pill:empty{display:none}
    .pa-pill.is-ok{border-color:rgba(62,207,126,.4);background:rgba(62,207,126,.09);color:#3ecf7e}
    .pa-pill.is-near{border-color:rgba(242,201,76,.4);background:rgba(242,201,76,.09);color:#f2c94c}
    .pa-pill.is-over{border-color:rgba(242,201,76,.5);background:rgba(242,201,76,.09);color:#f2c94c}
    .pa-pill.is-unassigned{border-style:dashed;color:var(--pa-mute)}
    .pa-pill.is-reserve{color:var(--pa-dim)}
    .pa-meter{display:block;height:4px;border-radius:999px;background:rgba(255,255,255,.07);overflow:hidden}
    .pa-meter>i{display:block;height:100%;border-radius:999px;background:var(--pa-ok);transition:width .3s ease}
    .pa-row.is-near .pa-meter>i{background:var(--pa-warn)}.pa-row.is-over .pa-meter>i{background:var(--pa-warn)}.pa-row.is-none .pa-meter,.pa-row.is-reserve .pa-meter{opacity:.35}
    .pa-row.is-over{background:rgba(242,201,76,.025)}
    .pa-intel{margin-top:16px;border-top:1px solid var(--pa-line);padding-top:12px}
    .pa-intel>summary{display:flex;align-items:center;gap:10px;cursor:pointer;list-style:none}
    .pa-intel>summary::-webkit-details-marker{display:none}
    .pa-intel>summary::before{display:inline-block}
    .pa-intel[open]>summary::before{transform:rotate(45deg)}
    .pa-intel>summary b{font:600 14px/1.3 ${SANS}}
    .pa-intel>summary span{font:400 13px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-ifacts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-top:14px}
    .pa-ifacts>div{min-width:0}
    .pa-ifacts span{display:block;font:400 12.5px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-ifacts b{display:block;margin-top:2px;font:600 14px/1.35 ${SANS};font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    .pa-ifacts small{display:block;margin-top:2px;font:400 12px/1.35 ${SANS};color:var(--pa-mute)}
    .pa-icols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:16px}
    .pa-ic{padding:14px;border:1px solid var(--pa-line);border-radius:8px;background:rgba(255,255,255,.02)}
    .pa-ic>span{display:block;font:600 14px/1.3 ${SANS}}
    .pa-ic>small{display:block;margin:2px 0 8px;font:400 12px/1.35 ${SANS};color:var(--pa-mute)}
    .pa-ic dl{margin:0}
    .pa-ic dl>div{display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-top:1px solid var(--pa-line)}
    .pa-ic dt{font:400 13px/1.3 ${SANS};color:var(--pa-mute)}
    .pa-ic dd{margin:0;font:600 13.5px/1.3 ${SANS};font-variant-numeric:tabular-nums}
    .pa-ic dd.pos{color:var(--pa-ok)}.pa-ic dd.neg{color:var(--pa-bad)}
    .pa-note{margin:12px 0 0;font:400 12.5px/1.45 ${SANS};color:var(--pa-mute)}
    .pn-alloc-chip{margin-top:12px;padding:14px 16px;border:1px solid var(--pa-line);border-radius:8px;background:var(--pa-card)}
    .pn-alloc-chip .pc-head{display:flex;align-items:center;justify-content:space-between;gap:10px}
    .pn-alloc-chip .pc-head b{font:600 14px/1.3 ${SANS}}
    .pn-alloc-chip .btn,.pa-modebar .btn,.pa-confirm .btn{height:30px;padding:0 12px;border:1px solid var(--pa-line2);border-radius:6px;background:transparent;color:var(--pa-text);font:500 13px/1 ${SANS};text-transform:none;letter-spacing:0;clip-path:none;cursor:pointer}
    .pn-alloc-chip .btn:hover,.pa-modebar .btn:hover{background:rgba(255,255,255,.06)}
    .pa-confirm .btn-primary{background:var(--pa-accent);border-color:var(--pa-accent);color:#fff}
    .pn-alloc-chip .pa-bar{height:8px;margin-top:12px}
    .pn-alloc-chip .pc-line{margin-top:8px;font:400 13px/1.4 ${SANS};color:var(--pa-dim);font-variant-numeric:tabular-nums}
    .pn-alloc-chip .pc-warn{margin-top:4px;font:400 13px/1.4 ${SANS};color:#ff9a9a}
    .pn-alloc-chip .pc-warn:empty{display:none}
    @media (max-width:1280px){
      .pa-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
      .pa-stat:nth-child(3n){border-right:0}.pa-stat:nth-child(n+4){border-top:1px solid var(--pa-line)}
      .pa-ifacts{grid-template-columns:repeat(2,minmax(0,1fr))}
    }
    @media (max-width:1000px){
      .pa-head{display:none}
      .pa-row{grid-template-columns:minmax(0,1fr) minmax(190px,240px);row-gap:8px}
      .pa-lab{display:block}
      .pa-cell{text-align:left}.pa-in{text-align:right}
      .pa-icols{grid-template-columns:minmax(0,1fr)}
      .pa-total{grid-template-columns:minmax(0,1fr) minmax(190px,240px)}
      .pa-row>.pa-paid,.pa-total>.pa-paid{text-align:left}
      .pa-row>.pa-paid::before,.pa-total>.pa-paid::before{content:"Paid ";color:var(--pa-mute);font-weight:400}
      .pa-row>.pa-left::before,.pa-total>.pa-left::before{content:"Left ";color:var(--pa-mute);font-weight:400}
    }
    @media (max-width:620px){
      .pa-stats{grid-template-columns:1fr}
      .pa-stat:nth-child(n){border-right:0;border-top:1px solid var(--pa-line)}.pa-stat:first-child{border-top:0}
      .pa-row,.pa-total{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
      .pa-row>.pa-name,.pa-row .pa-in,.pa-total>span,.pa-total>strong[data-live="total"]{grid-column:1/-1}
      .pa-row .pa-in{text-align:left}
      .pa-post{position:static;flex:0 0 30px}
      .pa-in{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .pa-entry{flex:1 1 180px}
      .pa-ifacts{grid-template-columns:minmax(0,1fr)}
      .pn-rig-alloc>summary{flex-wrap:wrap}.pn-rig-alloc>summary span{flex-basis:100%;order:3;white-space:normal}
    }
    @media (prefers-reduced-motion:reduce){.pa-bar>i,.pa-meter>i,.pn-rig-alloc>summary i{transition:none}}
  `;
  document.head.appendChild(style);

  globalThis.PN_RIG_ALLOC = {__v1:true, CATS, PROFILES, model, readPlan, writePlan, suggest, parseEntry, catOfSlot, costs, rememberPlanned, panelHtml, chipHtml, EPS};
  globalThis.pnRigAllocationModel = model;
  console.info("[PROFITNODE] BLOODWORKS budget allocation active · every euro gets a job.");
})();

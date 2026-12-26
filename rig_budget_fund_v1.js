"use strict";

/*
  PROFITNODE RIG BUDGET v1 (global PN_RIG_FUND)

  The revolving capital set aside for buying parts, building rigs and selling them.
  It is an earmark on money WAR CHEST already holds: nothing here writes a treasury
  balance or flow, a sale or a profit figure.

  Nothing is posted twice because purchases and sales are never copied. The figure is derived:
    available = opening + capital entries
              + every completed sale routed to the budget
              + every treasury flow whose record is paid from the budget
              - what those same references were already worth at the opening (baseline)
  so an edit, a refund, a reversal or a deletion moves it by exactly the difference, and
  history from before the opening is never replayed.

  ledger.rigBudget = {
    entries:      [{id, kind: OPENING|ADD|WITHDRAW|ADJUST|CARRY, amountRsd (signed), at, note}]   append-only
                  CARRY (with growthRsd) is written when the budget is kept over a restored backup that had none
                  the OPENING row has the fixed id "opening" and baseline: [[ref, rsd, source]]
    reservations: [{id: "res:<rigId>", rigId, amountRsd, at, releasedAt, before: [itemId], log: [{id, at, kind, amountRsd}]}]
                  before = parts already bought when it was made; only later purchases use it up
  }
  The key is absent until the budget is started. Records carry fundingSource
  (RIG_BUDGET | PERSONAL | CLIENT | GOODWILL | ROAD_TO); inventory may carry budgetRigId (the reservation it uses).
*/
(function installRigBudgetFundV1(){
  if (typeof Actions === "undefined" || typeof Store === "undefined" || globalThis.PN_RIG_FUND) return;

  const FUND = "RIG_BUDGET";
  const ROAD = "ROAD_TO";  // ROAD TO's own budget: never War Chest, never RIG BUDGET (owner's hard rule, 2026-12-26)
  const SOURCES = [FUND, "PERSONAL", "CLIENT", "GOODWILL", ROAD];
  const LABEL = {RIG_BUDGET:"Rig budget", PERSONAL:"Personal funds", CLIENT:"Client funds", GOODWILL:"Goodwill funds", ROAD_TO:"ROAD TO budget"};
  const OPENING_ID = "opening";
  const EPS = 0.005;
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const r2 = v => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const rsd = (v, c) => r2(convert(num(v), String(c || "RSD").toUpperCase(), "RSD"));
  const source = v => SOURCES.includes(v) ? v : null;
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
  const esc = v => escHtml(v == null ? "" : v);
  const eur = v => money(r2(num(v) / PN_FX.EUR_RSD), "EUR");
  const din = v => money(Math.round(num(v)), "RSD");
  const fail = error => ({ok:false, error});
  const partName = i => ((i && i.manufacturer || "") + " " + (i && i.model || "")).trim() || "Part";
  const rigName = r => r ? String(r.family || "Rig") + (r.variantName && r.variantName !== "MAIN" ? " / " + r.variantName : "") : "Removed rig";

  /* ---------- records ---------- */
  function book(){ const b = Store.load().rigBudget; return b && typeof b === "object" && !Array.isArray(b) ? b : null; }
  const entries = () => { const b = book(); return b && Array.isArray(b.entries) ? b.entries.filter(Boolean) : []; };
  const reservations = () => { const b = book(); return b && Array.isArray(b.reservations) ? b.reservations.filter(Boolean) : []; };
  const opening = () => entries().find(e => e.id === OPENING_ID) || null;
  const isOpen = () => !!opening();
  function commit(change){
    const ledger = Store.load(), had = Object.prototype.hasOwnProperty.call(ledger, "rigBudget"), before = ledger.rigBudget;
    const b = JSON.parse(JSON.stringify(before || {entries:[], reservations:[]}));
    b.entries = b.entries || []; b.reservations = b.reservations || [];
    change(b);
    ledger.rigBudget = b;
    if (Store.persist() !== false) return true;
    if (had) ledger.rigBudget = before; else delete ledger.rigBudget;
    return false;
  }

  /* ---------- who paid ---------- */
  const itemSource = id => { const i = id && Store.get("inventory", id); return i ? source(i.fundingSource) : null; };
  function projectSource(p){
    if (!p) return null;
    return source(p.fundingSource) || (!p.purpose || p.purpose === "FLIP" ? FUND : "PERSONAL");
  }
  function rigSource(r){ return source(r && r.fundingSource) || FUND; }
  function saleSource(s){
    if (!s) return null;
    /* A single part ROAD TO paid for, or an old part whose sale the owner gave to ROAD TO. */
    if (saleTypeResolved(s) === "COMPONENT" && (itemSource(s.inventoryItemId) || source(s.fund)) === ROAD) return ROAD;
    if (source(s.fundingSource)) return s.fundingSource;
    if (saleDispositionResolved(s) === "GIFT") return null;
    const type = saleTypeResolved(s);
    if (type === "COMPONENT") return itemSource(s.inventoryItemId) || source(s.fund);
    if (type !== "RIG") return null;
    if (s.projectId) return projectSource(Store.get("projects", s.projectId) || s.projectSnapshot) || FUND;
    return rigSource(Store.get("rigs", s.rigId) || s.rigSnapshot);
  }
  function flowSource(f){
    const get = c => Store.get(c, f.refId);
    if (f.refType === "inventory"){ const i = get("inventory"); return i ? source(i.fundingSource) : source(f.fund); }
    if (f.refType === "repair"){ const r = get("repairs"); return r && Store.get("inventory", r.inventoryItemId) ? itemSource(r.inventoryItemId) : source(f.fund); }
    if (f.refType === "project") return projectSource(get("projects"));
    if (f.refType === "sale") return saleSource(get("sales"));
    if (f.refType === "mail"){
      const m = get("mail");
      if (!m) return null;
      if (m.linkedType === "inventory") return itemSource(m.linkedId);
      if (m.linkedType === "sale") return saleSource(Store.get("sales", m.linkedId));
      if (m.linkedType === "project") return projectSource(Store.get("projects", m.linkedId));
    }
    return null;
  }

  /* Who paid for a treasury flow when it was not this cash: the part, its postage, or a rig's parts at the sale.
     Repairs and outgoing parcels stay the shop's own cost. Used by applyTreasuryChange. */
  const OTHERS = ["CLIENT", "GOODWILL", ROAD];
  function paidByOthers(refType, refId, kind){
    let src = null;
    if (refType === "inventory") src = itemSource(refId);
    else if (refType === "mail" && kind === "SHIPPING_IN"){ const m = Store.get("mail", refId); src = m && m.linkedType === "inventory" ? itemSource(m.linkedId) : null; }
    else if (refType === "sale" && kind === "SALE") return saleSource(Store.get("sales", refId)) === ROAD ? ROAD : null;
    else if (refType === "mail" && kind === "SHIPPING_OUT"){ const m = Store.get("mail", refId); return m && m.linkedType === "sale" && saleSource(Store.get("sales", m.linkedId)) === ROAD ? ROAD : null; }
    else if (refType === "sale" && kind === "RIG_PARTS"){ const s = Store.get("sales", refId); src = s && s.rigId ? rigSource(Store.get("rigs", s.rigId) || s.rigSnapshot) : null; }
    return OTHERS.includes(src) ? src : null;
  }
  /* The payer of a part changed: War Chest gets the money back, or pays it, exactly once. */
  function settlePayer(itemId){
    const t = Store.load().treasury;
    let changed = false;
    ((t && t.flows) || []).slice().forEach(f => {
      const mail = f && f.refType === "mail" && f.kind === "SHIPPING_IN" && Store.get("mail", f.refId);
      const parcel = f && f.refType === "mail" && f.kind === "SHIPPING_OUT" && Store.get("mail", f.refId);
      const saleId = f && f.refType === "sale" && f.kind === "SALE" ? f.refId : parcel && parcel.linkedType === "sale" ? parcel.linkedId : null, sale = saleId && Store.get("sales", saleId);
      if (!f || !(f.refType === "inventory" && f.refId === itemId && f.kind !== "SALE" || mail && mail.linkedType === "inventory" && mail.linkedId === itemId || sale && sale.inventoryItemId === itemId)) return;
      if ((f.paidBy || null) === paidByOthers(f.refType, f.refId, f.kind)) return;
      applyTreasuryChange(t, f.refType, f.refId, f.kind, f.amount, f.currency);
      changed = true;
    });
    if (changed) Store.persist();
  }

  /* ---------- live references: one value per reference, read from the existing records ---------- */
  const FLOW_KINDS = {
    "inventory:ACQUISITION":"Part bought", "inventory:SHIPPING_IN":"Postage", "repair:REPAIR":"Repair",
    "project:PROJECT_ADDITIONAL":"Build costs", "sale:RIG_PARTS":"Parts and postage paid at sale",
    "mail:SHIPPING_IN":"Postage", "mail:SHIPPING_OUT":"Postage"
  };
  function flowName(f){
    if (f.refType === "inventory") return partName(Store.get("inventory", f.refId));
    if (f.refType === "repair"){ const r = Store.get("repairs", f.refId); return partName(r && Store.get("inventory", r.inventoryItemId)); }
    if (f.refType === "project") return (Store.get("projects", f.refId) || {}).name || "Project";
    if (f.refType === "sale") return (Store.get("sales", f.refId) || {}).itemName || "Rig";
    return (Store.get("mail", f.refId) || {}).description || "Shipment";
  }
  function liveRefs(){
    const out = new Map(), t = Store.load().treasury || {};
    const flowAt = new Map();
    (t.flows || []).forEach(f => {
      if (!f) return;
      if (f.refType === "sale" && f.kind === "SALE") flowAt.set(f.refId, f.createdAt);
      const what = FLOW_KINDS[f.refType + ":" + f.kind];
      if (!what) return;
      const repair = f.refType === "repair" ? Store.get("repairs", f.refId) : null;
      out.set(f.refType + ":" + f.refId + ":" + f.kind, {
        rsd:rsd(f.signedDelta, f.currency), src:flowSource(f), at:f.createdAt || "", what, name:flowName(f),
        itemId:f.refType === "inventory" ? f.refId : repair ? repair.inventoryItemId : null
      });
    });
    Store.all("sales").forEach(s => {
      if (!s || !saleIsCompleted(s)) return;
      out.set("sale:" + s.id + ":SALE", {
        rsd:rsd(s.buyerPrice, s.currency), src:saleSource(s), at:flowAt.get(s.id) || s.createdAt || "",
        what:s.bundle ? "Rig and extras sold" : saleTypeResolved(s) === "RIG" ? "Rig sold" : "Part sold", name:s.itemName || "Sale", itemId:null
      });
    });
    return out;
  }

  function movements(){
    const open = opening();
    if (!open) return [];
    const base = new Map((open.baseline || []).map(x => [x[0], {rsd:num(x[1]), src:x[2]}])), live = liveRefs(), out = [];
    live.forEach((x, ref) => {
      const b = base.get(ref);
      const amount = x.src === FUND ? x.rsd - (b ? b.rsd : 0) : b && b.src === FUND ? -b.rsd : 0;
      if (Math.abs(amount) < EPS) return;
      out.push({ref, amountRsd:r2(amount), at:x.at, what:b ? "Correction to earlier record" : x.what, name:x.name, itemId:x.itemId});
    });
    base.forEach((b, ref) => {
      if (b.src === FUND && !live.has(ref) && Math.abs(b.rsd) >= EPS) out.push({ref, amountRsd:r2(-b.rsd), at:"", what:"Earlier record reversed", name:"Counted in the opening balance", itemId:null});
    });
    return out;
  }

  /* ---------- reservations ---------- */
  function reservationOwner(itemId, active){
    const item = Store.get("inventory", itemId);
    if (!item) return null;
    const has = id => id && active.some(r => r.rigId === id);
    if (has(item.budgetRigId)) return item.budgetRigId;
    if (has(item.assignedRigId)) return item.assignedRigId;
    const hit = active.find(r => {
      const rig = Store.get("rigs", r.rigId);
      return rig && Object.values(rig.slots || {}).some(s => s && s.kind === "INVENTORY" && rigInventoryItemIds(s).includes(itemId));
    });
    return hit ? hit.rigId : null;
  }
  function reserved(moves){
    const active = reservations().filter(r => {
      const rig = !r.releasedAt && Store.get("rigs", r.rigId);
      return rig && rig.status !== "SOLD" && rigSource(rig) === FUND;
    });
    const spent = new Map();
    if (active.length) moves.forEach(m => {
      if (!m.itemId || m.amountRsd >= 0) return;
      const owner = reservationOwner(m.itemId, active), r = owner && active.find(x => x.rigId === owner);
      if (r && !(r.before || []).includes(m.itemId)) spent.set(owner, num(spent.get(owner)) - m.amountRsd);
    });
    return active.map(r => {
      const used = r2(spent.get(r.rigId));
      return {rigId:r.rigId, name:rigName(Store.get("rigs", r.rigId)), amountRsd:r2(r.amountRsd), spentRsd:used, remainingRsd:Math.max(0, r2(r.amountRsd - used))};
    });
  }

  /* ---------- the figures ---------- */
  /* What the shop paid outside this budget (before the opening, or from personal money) for the parts in a sale it was credited for.
     Without it, selling a rig built from earlier parts would show its whole price as growth. The balance is not affected. */
  function outsideCost(moves){
    const paid = new Map();
    moves.forEach(m => { if (m.itemId) paid.set(m.itemId, num(paid.get(m.itemId)) - m.amountRsd); });
    const base = new Set((opening().baseline || []).map(x => x[0])), postage = globalThis.PN_POSTAGE;
    let total = 0;
    moves.forEach(m => {
      if (!/^sale:.*:SALE$/.test(m.ref) || base.has(m.ref)) return;
      const s = Store.get("sales", m.ref.slice(5, -5));
      if (!s) return;
      const rig = s.rigId && (Store.get("rigs", s.rigId) || s.rigSnapshot), ids = new Set();
      if (s.inventoryItemId) ids.add(s.inventoryItemId);
      if (rig) Object.values(rig.slots || {}).forEach(x => { if (x && x.kind === "INVENTORY") rigInventoryItemIds(x).forEach(id => ids.add(id)); });
      ((s.bundle && s.bundle.extras) || []).forEach(x => { if (x && x.inventoryItemId) ids.add(x.inventoryItemId); });
      if (s.projectId) Store.all("inventory").forEach(i => { if (i && i.assignedProjectId === s.projectId) ids.add(i.id); });
      ids.forEach(id => {
        const i = Store.get("inventory", id);
        if (!i){
          if (id === s.inventoryItemId && !OTHERS.includes(s.fund)) total += Math.max(0, rsd(s.originalInvestment, s.currency) - num(paid.get(id)));
          return;
        }
        if (OTHERS.includes(source(i.fundingSource))) return;
        const p = postage && postage.of(i), sent = p && p.status === "CONFIRMED" ? rsd(p.amount, p.currency) : 0;
        const fixes = Store.all("repairs").reduce((n, r) => n + (r && r.inventoryItemId === id ? rsd(r.cost, r.currency) : 0), 0);
        total += Math.max(0, rsd(i.purchasePrice, i.currency) + sent + fixes - num(paid.get(id)));
      });
    });
    return r2(total);
  }
  const GONE = ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"];
  function model(){
    const open = opening();
    if (!open) return {open:false};
    const moves = movements(), list = entries();
    const sum = rows => rows.reduce((n, x) => n + num(x.amountRsd), 0);
    const available = r2(sum(list) + sum(moves));
    const holds = reserved(moves);
    const held = r2(holds.reduce((n, h) => n + h.remainingRsd, 0));
    const stock = r2(-sum(moves.filter(m => {
      const i = m.itemId && Store.get("inventory", m.itemId);
      return i && !GONE.includes(i.status);
    })));
    const capital = sum(list.filter(e => e.kind === "ADD" || e.kind === "WITHDRAW"));
    const carried = list.reduce((n, e) => n + (e.kind === "CARRY" ? num(e.amountRsd) - num(e.growthRsd) : 0), 0);
    const growth = r2(available + stock - num(open.amountRsd) - capital - carried - outsideCost(moves));
    return {open:true, openedAt:open.at, openingRsd:num(open.amountRsd), availableRsd:available, reservedRsd:held, freeRsd:r2(available - held),
      stockRsd:stock, growthRsd:growth, growthPct:num(open.amountRsd) > 0 ? growth / num(open.amountRsd) * 100 : 0, movements:moves, reservations:holds};
  }

  const ENTRY_TEXT = {OPENING:"Opening balance", ADD:"Money added", WITHDRAW:"Money taken out", ADJUST:"Correction", CARRY:"Kept when a backup was restored"};
  function history(){
    const rows = entries().map(e => ({ref:"entry:" + e.id, at:e.at || "", what:ENTRY_TEXT[e.kind] || "Entry", name:e.note || "", amountRsd:num(e.amountRsd)}));
    movements().forEach(m => {
      const item = m.ref.endsWith(":ACQUISITION") && Store.get("inventory", m.itemId);
      const back = item && Array.isArray(item.refunds) ? item.refunds.reduce((n, x) => n + num(x.amountRsd), 0) : 0;
      rows.push({ref:m.ref, at:m.at, what:m.what, name:m.name + (back > 0 ? " · " + eur(back) + " refunded" : ""), amountRsd:m.amountRsd});
    });
    reservations().forEach(r => (r.log || []).forEach(x => rows.push({
      ref:"res:" + x.id, at:x.at, what:x.kind === "RELEASE" ? "Reservation released" : "Reserved", name:rigName(Store.get("rigs", r.rigId)), amountRsd:0, heldRsd:num(x.amountRsd)
    })));
    return rows.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  /* ---------- actions ---------- */
  function start(amountRsd, note){
    const have = opening();
    if (have) return {ok:true, already:true, amountRsd:num(have.amountRsd)};
    const amount = r2(amountRsd);
    if (!(amount > 0)) return fail("Enter the opening amount.");
    const baseline = [];
    liveRefs().forEach((x, ref) => baseline.push([ref, x.rsd, x.src]));
    const ok = commit(b => b.entries.push({id:OPENING_ID, kind:"OPENING", amountRsd:amount, at:nowISO(), note:String(note || ""), baseline}));
    return ok ? {ok:true, amountRsd:amount} : fail("The rig budget could not be saved.");
  }

  function addEntry(kind, amountRsd, note, id){
    if (!isOpen()) return fail("Start the rig budget first.");
    if (!["ADD", "WITHDRAW", "ADJUST"].includes(kind)) return fail("Choose what to record.");
    if (id && entries().some(e => e.id === id)) return {ok:true, already:true};
    let amount = r2(amountRsd);
    if (kind === "ADJUST" ? Math.abs(amount) < EPS : !(amount > 0)) return fail("Enter an amount.");
    const text = String(note || "").trim();
    if (kind === "ADJUST" && !text) return fail("Say what the correction is for.");
    if (kind === "WITHDRAW"){
      const free = model().freeRsd;
      if (amount - free > EPS) return fail("Only " + eur(Math.max(0, free)) + " is free to take out.");
      amount = -amount;
    }
    return commit(b => b.entries.push({id:id || uid(), kind, amountRsd:amount, at:nowISO(), note:text})) ? {ok:true} : fail("The entry could not be saved.");
  }

  /* A refund lowers the part's own purchase price, so Treasury, cost basis and this budget all follow from one change. */
  function refund(itemId, amountRsd, note, id){
    const item = Store.get("inventory", itemId);
    if (!item) return fail("Choose the part that was refunded.");
    const list = Array.isArray(item.refunds) ? item.refunds : [];
    if (id && list.some(x => x.id === id)) return {ok:true, already:true};
    if (GONE.includes(item.status)) return fail("This part is already sold or gone. Record a correction instead.");
    if (!findTreasuryFlow(Store.load().treasury, "inventory", itemId, "ACQUISITION")) return fail("This part has no recorded payment to refund.");
    const amount = r2(amountRsd), paid = rsd(item.purchasePrice, item.currency);
    if (!(amount > 0)) return fail("Enter the refunded amount.");
    if (amount - paid > 0.5) return fail("Only " + eur(paid) + " was paid for this part.");
    const left = Math.max(0, r2(num(item.purchasePrice) - convert(amount, "RSD", item.currency || "RSD")));
    const res = Actions.updateInventory(itemId, {purchasePrice:left, refunds:[...list, {id:id || uid(), amountRsd:amount, at:nowISO(), note:String(note || "").trim()}]});
    if (!res || res.ok === false) return res || fail("The refund could not be saved.");
    Timeline.log("PURCHASE", partName(item) + " refunded", money(amount, "RSD") + (note ? " · " + note : ""), todayISO(), "inventory", itemId);
    return {ok:true};
  }

  /* What a build still has to pay for: priced planned parts with postage, plus allocations of categories with no part yet. */
  function needOf(rig){
    let need = num(PN_BUDGET.rigModel(rig).plannedCash);
    try {
      PN_RIG_ALLOC.model(rig).rows.forEach(r => { if (!r.locked && r.allocated > EPS && r.actual + r.planned <= EPS) need += r.allocated; });
    } catch (_e) {}
    return r2(need);
  }
  function checkBuild(rig){
    const m = model();
    if (!m.open) return null;
    const own = m.reservations.find(r => r.rigId === rig.id), held = own ? own.remainingRsd : 0;
    const need = needOf(rig), free = r2(m.freeRsd + held);
    return {needRsd:need, freeRsd:free, heldRsd:held, shortRsd:Math.max(0, r2(need - free))};
  }
  function reserve(rigId, remainingRsd){
    const m = model(), rig = Store.get("rigs", rigId);
    if (!m.open) return fail("Start the rig budget first.");
    if (!rig) return fail("Save the rig first.");
    if (rig.status === "SOLD") return fail("This rig is already sold.");
    if (rigSource(rig) !== FUND) return fail("This rig is not paid from the rig budget.");
    const amount = r2(remainingRsd), own = m.reservations.find(r => r.rigId === rigId);
    if (!(amount > 0)) return fail("There is nothing left to buy on this rig.");
    const free = r2(m.freeRsd + (own ? own.remainingRsd : 0));
    if (amount - free > EPS) return fail("Only " + eur(Math.max(0, free)) + " is free, and this needs " + eur(amount) + ".");
    if (own && Math.abs(own.remainingRsd - amount) < EPS) return {ok:true, already:true};
    const at = nowISO();
    return commit(b => {
      let r = b.reservations.find(x => x.rigId === rigId);
      if (!r) b.reservations.push(r = {id:"res:" + rigId, rigId, log:[]});
      if (!own){ r.at = at; r.before = [...new Set(m.movements.map(x => x.itemId).filter(Boolean))]; }
      r.amountRsd = r2(amount + (own ? own.spentRsd : 0));
      r.releasedAt = null;
      r.log = [...(r.log || []), {id:uid(), at, kind:"RESERVE", amountRsd:amount}];
    }) ? {ok:true} : fail("The reservation could not be saved.");
  }
  function release(rigId){
    const own = reservations().find(r => r.rigId === rigId && !r.releasedAt);
    if (!own) return {ok:true, already:true};
    const left = (model().reservations.find(r => r.rigId === rigId) || {remainingRsd:0}).remainingRsd, at = nowISO();
    return commit(b => {
      const r = b.reservations.find(x => x.rigId === rigId);
      r.releasedAt = at;
      r.log = [...(r.log || []), {id:uid(), at, kind:"RELEASE", amountRsd:left}];
    }) ? {ok:true} : fail("The reservation could not be released.");
  }

  /* ---------- purchases carry who paid ---------- */
  function tidy(data, before){
    ["fundingSource", "budgetRigId"].forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(data, k)) return;
      /* Once ROAD TO paid, the part never goes back to flip money. An old part was never bought here: only its sale is routed. */
      if (k === "fundingSource" && before && before[k] === ROAD && before.acquisitionKind !== "OWNED"){ delete data[k]; return; }
      const v = k === "fundingSource" ? source(data[k]) : data[k] || null;
      if (v || (before && before[k])) data[k] = v; else delete data[k];
    });
    const paidBy = Object.prototype.hasOwnProperty.call(data, "fundingSource") ? data.fundingSource : before && before.fundingSource;
    if (data.budgetRigId && paidBy !== FUND){ if (before && before.budgetRigId) data.budgetRigId = null; else delete data.budgetRigId; }
    return data;
  }
  const baseAdd = Actions.addInventory;
  Actions.addInventory = function(data){
    data = Object.assign({}, data);
    if (data.sourceDetail === "ROAD TO acquisition") data.fundingSource = ROAD;
    else if (isOpen() && !source(data.fundingSource) && data.acquisitionKind !== "OWNED" && !window.__pnPersonalVaultTransfer) data.fundingSource = FUND;
    return baseAdd.call(this, tidy(data));
  };
  const baseUpdate = Actions.updateInventory;
  Actions.updateInventory = function(id, data){
    const before = Store.get("inventory", id), was = before ? source(before.fundingSource) : null;
    const res = baseUpdate.call(this, id, before ? tidy(Object.assign({}, data), before) : data);
    if (before && res && res.ok !== false){
      const now = itemSource(id);
      if (now !== was) settlePayer(id);
      if (now !== was && isOpen()) Timeline.log("INVENTORY_STATUS", partName(before) + " paid from " + (LABEL[now] || "not set"), "Was " + (LABEL[was] || "not set"), todayISO(), "inventory", id);
    }
    return res;
  };
  /* A sold part can be deleted while its payment stays in Treasury: keep who paid on what is left behind. */
  const baseRemove = Actions.removeInventory;
  Actions.removeInventory = function(id){
    const paidBy = itemSource(id), ledger = Store.load();
    const repairs = new Set(Store.all("repairs").filter(r => r && r.inventoryItemId === id).map(r => r.id));
    const res = baseRemove.apply(this, arguments);
    if (!paidBy || Store.get("inventory", id)) return res;
    let changed = false;
    ((ledger.treasury && ledger.treasury.flows) || []).forEach(f => {
      if (f && ((f.refType === "inventory" && f.refId === id) || (f.refType === "repair" && repairs.has(f.refId)))){ f.fund = paidBy; changed = true; }
    });
    Store.all("sales").forEach(s => { if (s && s.inventoryItemId === id){ s.fund = paidBy; changed = true; } });
    if (changed) Store.persist();
    return res;
  };

  /* ---------- backup ---------- */
  const baseReplace = Store.replaceAll.bind(Store);
  Store.replaceAll = function(raw){
    baseReplace(raw);
    const b = raw && raw.rigBudget;
    if (b && typeof b === "object" && !Array.isArray(b)){ this._data.rigBudget = JSON.parse(JSON.stringify(b)); this.persist(); }
  };

  /* A backup from before the budget holds none. Kept over it, the budget goes on with the same balance and growth:
     what happened since the opening becomes one CARRY row, and the restored records become the new baseline. */
  const lacksBudget = raw => !(raw && raw.rigBudget && Array.isArray(raw.rigBudget.entries) && raw.rigBudget.entries.some(e => e && e.id === OPENING_ID));
  function restoreKeeping(restore){
    const m = model(), kept = JSON.parse(JSON.stringify(book()));
    const own = kept.entries.reduce((n, e) => n + (e.kind === "ADJUST" ? num(e.amountRsd) : e.kind === "CARRY" ? num(e.growthRsd) : 0), 0);
    const amount = r2(m.movements.reduce((n, x) => n + x.amountRsd, 0)), growth = r2(m.growthRsd - own);
    restore();
    const baseline = [];
    liveRefs().forEach((x, ref) => baseline.push([ref, x.rsd, x.src]));
    return commit(b => {
      b.entries = kept.entries;
      b.entries.find(e => e.id === OPENING_ID).baseline = baseline;
      if (Math.abs(amount) > EPS || Math.abs(growth) > EPS) b.entries.push({id:uid(), kind:"CARRY", amountRsd:amount, growthRsd:growth, at:nowISO(), note:""});
      b.reservations = (kept.reservations || []).map(r => {
        const live = m.reservations.find(x => x.rigId === r.rigId);
        return live && !r.releasedAt ? Object.assign(r, {amountRsd:live.remainingRsd, before:[]}) : r;
      });
    });
  }
  const baseImport = applyImport;
  applyImport = function(){
    const p = state.importPreview;
    if (!p || !isOpen() || !lacksBudget(p.raw) || p.dropRigBudget) return baseImport.apply(this, arguments);
    if (!restoreKeeping(() => baseImport.apply(this, arguments))) return setBackupNotice("err", "The backup was restored, but the rig budget could not be kept.");
    render();
  };
  const backupRoute = ROUTES.find(r => r.key === "backup");
  if (backupRoute){
    const baseBackup = backupRoute.render;
    backupRoute.render = function(){
      const html = baseBackup.apply(this, arguments), p = state.importPreview;
      if (!p || !isOpen() || !lacksBudget(p.raw)) return html;
      const mark = '<div style="display:flex;gap:8px;margin-top:6px"><button type="button" class="btn" data-import-cancel>';
      return html.replace(mark, () => '<label class="rf-keep"><input type="checkbox" data-fund-keep' + (p.dropRigBudget ? "" : " checked") + '><span><b>Keep my rig budget (' + eur(model().availableRsd) + ')</b><small>This backup has no rig budget. ' +
        (p.dropRigBudget ? "It will be removed." : "The balance stays as it is now.") + "</small></span></label>" + mark);
    };
  }
  document.addEventListener("change", e => {
    if (!e.target.matches || !e.target.matches("[data-fund-keep]") || !state.importPreview) return;
    state.importPreview.dropRigBudget = !e.target.checked;
    state.importArmed = false;
    render();
  });

  /* ---------- forms ---------- */
  const option = (v, text, now) => '<option value="' + escAttr(v) + '"' + (v === now ? " selected" : "") + ">" + esc(text) + "</option>";
  const field = (name, label, options) => '<label class="field half" data-rig-fund-field><span>' + label + '</span><select name="' + name + '">' + options + "</select></label>";
  const baseInventory = FORM_SCHEMAS.inventory;
  FORM_SCHEMAS.inventory = function(rec){
    const schema = baseInventory(rec);
    if (!isOpen()) return schema;
    const extra = [{key:"fundingSource", label:"Paid from", type:"select", options:SOURCES, pnFund:"source"}];
    if (model().reservations.length || rec && rec.budgetRigId) extra.push({key:"budgetRigId", label:"Uses reservation", type:"select", options:[], pnFund:"rig"});
    const at = schema.fields.findIndex(f => f.key === "currency");
    schema.fields.splice(at < 0 ? schema.fields.length : at + 1, 0, ...extra);
    return schema;
  };
  if (FORM_SCHEMAS.sale){
    const baseSale = FORM_SCHEMAS.sale;
    FORM_SCHEMAS.sale = function(rec){
      const schema = baseSale(rec);
      if (isOpen() && !(rec && rec.bundle)) schema.fields.push({key:"fundingSource", label:"Money goes to", type:"select", options:[FUND, "PERSONAL"], pnFund:"sale"});
      return schema;
    };
  }
  const baseField = renderFieldHtml;
  renderFieldHtml = function(f, rec){
    if (!f || !f.pnFund) return baseField.apply(this, arguments);
    if (f.pnFund === "sale"){
      if (rec && rec.id && saleSource(rec) === ROAD) return field(f.key, f.label, option(ROAD, LABEL[ROAD], ROAD));
      const now = !rec || !rec.id || saleSource(rec) === FUND ? FUND : "PERSONAL";
      return field(f.key, f.label, option(FUND, "Rig budget", now) + option("PERSONAL", "Not the rig budget", now));
    }
    if (f.pnFund === "rig"){
      const list = model().reservations.map(r => [r.rigId, r.name + " · " + eur(r.remainingRsd) + " left"]), now = rec && rec.budgetRigId || "";
      if (now && !list.some(x => x[0] === now)) list.push([now, rigName(Store.get("rigs", now))]);
      return field(f.key, f.label, option("", "None", now) + list.map(x => option(x[0], x[1], now)).join(""));
    }
    const now = rec && rec.id ? source(rec.fundingSource) || "" : source(rec && rec.fundingSource) || FUND;
    return field(f.key, f.label, (now ? "" : option("", "Not set", now)) + SOURCES.filter(s => now === ROAD ? s === ROAD : s !== ROAD || rec && rec.sourceDetail === "ROAD TO acquisition").map(s => option(s, LABEL[s], now)).join(""));
  };

  /* ---------- COMMAND card ---------- */
  const ui = {all:false, form:null, draft:{}, token:null, error:"", rigError:""};
  const day = at => at ? fmtDate(String(at).slice(0, 10)) : "";
  const signed = v => (v > EPS ? "+" : v < -EPS ? "−" : "") + eur(Math.abs(v));
  function rowHtml(x){
    const held = x.heldRsd != null;
    return '<li data-fund-row="' + escAttr(x.ref) + '"><span class="d">' + esc(day(x.at)) + '</span><span class="n"><b>' + esc(x.what) + "</b>" + (x.name ? "<small>" + esc(x.name) + "</small>" : "") +
      '</span><span class="a ' + (held ? "held" : x.amountRsd > 0 ? "pos" : "neg") + '">' + (held ? eur(x.heldRsd) : signed(x.amountRsd)) + "</span></li>";
  }
  function formHtml(){
    const d = ui.draft, kind = d.kind || "ADD";
    const parts = kind === "REFUND" ? Store.all("inventory").filter(i => i && i.fundingSource === FUND && !GONE.includes(i.status) && num(i.purchasePrice) > 0) : [];
    return '<form class="rf-form" data-fund-form>' +
      '<select name="kind" aria-label="What to record">' + [["ADD", "Add money"], ["WITHDRAW", "Take money out"], ["REFUND", "Refund for a part"], ["ADJUST", "Correction (+ or −)"]].map(x => option(x[0], x[1], kind)).join("") + "</select>" +
      (kind === "REFUND" ? '<select name="itemId" aria-label="Refunded part">' + option("", parts.length ? "Choose the part" : "No parts paid from the rig budget", d.itemId || "") + parts.map(i => option(i.id, partName(i) + " · " + money(i.purchasePrice, i.currency), d.itemId)).join("") + "</select>" : "") +
      '<input name="amount" type="number" step="0.01" placeholder="Amount" aria-label="Amount" value="' + escAttr(d.amount || "") + '">' +
      '<select name="currency" aria-label="Currency">' + option("EUR", "EUR", d.currency || "EUR") + option("RSD", "RSD", d.currency || "EUR") + "</select>" +
      '<input name="note" type="text" maxlength="120" placeholder="Note" aria-label="Note" value="' + escAttr(d.note || "") + '">' +
      '<button type="submit" class="btn btn-sm btn-primary">Record</button><button type="button" class="btn btn-sm" data-fund-act="cancel">Cancel</button></form>';
  }
  const errorHtml = () => ui.error ? '<p class="rf-error" role="alert">' + esc(ui.error) + "</p>" : "";
  const ICON = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 4.5 5 5"/><path d="m12 7 5-5 5 5-5 5"/><path d="M14 10 5.5 18.5a2.12 2.12 0 0 1-3-3L11 7"/></svg>';
  const HEAD = "<h2>" + ICON + "Rig budget</h2>";
  /* One number and one bar. Everything else is behind Details. */
  function barHtml(m){
    const parts = [["free", "Free to spend", m.freeRsd], ["reserved", "Reserved", m.reservedRsd], ["stock", "In parts", m.stockRsd]].filter(x => x[0] === "free" || x[2] > EPS);
    const total = parts.reduce((n, x) => n + Math.max(0, x[2]), 0) || 1;
    return '<div class="rf-split"><div class="rf-bar" aria-hidden="true">' + parts.map(x => '<i class="is-' + x[0] + '" style="flex:' + (Math.max(0, x[2]) / total).toFixed(4) + '"></i>').join("") + '</div><div class="rf-legend">' +
      parts.map(x => '<span class="is-' + x[0] + '" data-fund-stat="' + x[0] + '">' + x[1] + ' <b class="' + (x[2] < 0 ? "neg" : "") + '">' + eur(x[2]) + "</b></span>").join("") + "</div></div>";
  }
  function detailsHtml(m){
    const rows = history().filter(x => x.heldRsd == null);
    return '<div class="rf-more"><div class="rf-more-head"><span>Growth since the start <b class="' + (m.growthRsd > EPS ? "pos" : m.growthRsd < -EPS ? "neg" : "") + '" data-fund-stat="growth">' + signed(m.growthRsd) + "</b></span>" +
      (ui.form ? "" : '<button type="button" class="btn btn-sm" data-fund-act="form">Add or take out</button>') + "</div>" + (ui.form ? formHtml() : "") +
      '<ul class="rf-list">' + m.reservations.filter(r => r.remainingRsd > EPS).map(r => '<li><span class="d">Reserved</span><span class="n"><b>' + esc(r.name) + '</b></span><span class="a held">' + eur(r.remainingRsd) + '</span><button type="button" class="btn btn-sm" data-fund-release="' + escAttr(r.rigId) + '">Release</button></li>').join("") +
      rows.map(rowHtml).join("") + "</ul></div>";
  }
  function cardHtml(){
    const m = model();
    if (!m.open) return '<section class="rf-card" data-rig-fund="closed"><div class="rf-top"><div class="rf-main">' + HEAD + "<small>Money for parts and rigs. Enter what you have now.</small></div>" +
      '<form class="rf-form" data-fund-start><input name="amount" type="number" min="0" step="0.01" placeholder="Opening amount" aria-label="Opening amount" value="' + escAttr(ui.draft.amount || "") + '"><select name="currency" aria-label="Currency">' + option("RSD", "RSD", ui.draft.currency || "RSD") + option("EUR", "EUR", ui.draft.currency || "RSD") + '</select><button type="submit" class="btn btn-sm btn-primary">Start rig budget</button></form></div>' + errorHtml() + "</section>";
    return '<section class="rf-card" data-rig-fund="open" aria-label="Rig budget"><div class="rf-top"><div class="rf-main">' + HEAD +
      '<p><strong class="' + (m.availableRsd < 0 ? "neg" : "") + '" data-fund-available="' + m.availableRsd + '">' + eur(m.availableRsd) + "</strong><small>" + din(m.availableRsd) + "</small></p></div>" + barHtml(m) +
      '<button type="button" class="btn btn-sm" data-fund-act="all" aria-expanded="' + ui.all + '">' + (ui.all ? "Close" : "Details") + "</button></div>" + errorHtml() + (ui.all ? detailsHtml(m) : "") + "</section>";
  }

  /* ---------- Rig Assembly line, inside the build budget card ---------- */
  function railHtml(rig){
    if (!rig || !isOpen()) return "";
    const paidBy = rigSource(rig);
    const pick = '<select data-fund-rig-source aria-label="Paid from" title="Who pays for this build">' + SOURCES.map(s => option(s, LABEL[s], paidBy)).join("") + "</select>";
    const wrap = (cls, text, button) => '<div class="rf-rail' + cls + '" data-rig-fund-rail>' + pick + '<span role="status">' + esc(text) + "</span>" + (button || "") + (ui.rigError ? '<em role="alert">' + esc(ui.rigError) + "</em>" : "") + "</div>";
    if (paidBy !== FUND) return wrap("", "", "");
    const c = checkBuild(rig), free = eur(Math.max(0, r2(c.freeRsd - c.heldRsd)));
    if (c.shortRsd > EPS) return wrap(" is-short", "Short by " + eur(c.shortRsd));
    if (c.heldRsd > EPS && (c.heldRsd + EPS >= c.needRsd || !rig.id)) return wrap("", eur(c.heldRsd) + " reserved", '<button type="button" class="btn btn-sm" data-fund-release="' + escAttr(rig.id) + '">Release</button>');
    return wrap("", free + " free", c.needRsd > EPS ? '<button type="button" class="btn btn-sm" data-fund-reserve title="Set aside ' + eur(c.needRsd) + ' for this build">Reserve</button>' : "");
  }

  /* The same card on COMMAND and on top of the BLOODWORKS rig list: one budget, two places. */
  [["dashboard", /<div class="pn-command-hero/], ["rigbuild", /<div class="rl-(?:grid|empty)" data-rig-list-v2/]].forEach(([key, mark]) => {
    const route = ROUTES.find(r => r.key === key);
    if (!route) return;
    const prev = route.render;
    route.render = function(){ return String(prev.apply(this, arguments)).replace(mark, hit => cardHtml() + hit); };
  });

  const style = document.createElement("style");
  style.id = "pn-rig-budget-fund-v1";
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
  style.textContent = `
    .rf-card{position:relative;isolation:isolate;overflow:hidden;padding:20px 24px 20px 26px;border:1px solid rgba(255,35,73,.28);border-radius:14px;background:#181320;box-shadow:inset 3px 0 0 #ff2349,0 0 30px rgba(255,35,73,.07);color:#f4f0f8;font-family:${SANS}}
    .rf-card:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(75% 170% at 0 0,rgba(255,35,73,.20),transparent 60%),radial-gradient(45% 130% at 100% 100%,rgba(255,35,73,.09),transparent 60%)}
    .rf-card:has(+[data-rig-list-v2]){margin-bottom:16px}
    .rf-top{display:grid;grid-template-columns:auto minmax(260px,1fr) auto;align-items:center;gap:20px 48px}
    .rf-card h2{display:flex;align-items:center;gap:10px;margin:0;font:700 20px/1.1 Oswald,${SANS};letter-spacing:.06em;text-transform:uppercase;color:#ff5f79}
    .rf-card h2 svg{width:21px;height:21px;color:#ff2349;filter:drop-shadow(0 0 5px rgba(255,35,73,.55))}
    .rf-main p{display:flex;align-items:baseline;gap:14px;margin:10px 0 0}
    .rf-main strong{font:700 48px/1 Oswald,${SANS};letter-spacing:.01em;color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}
    .rf-main small{font-size:14px;color:#9b92a6;font-variant-numeric:tabular-nums;white-space:nowrap}
    [data-rig-fund=closed] .rf-top{grid-template-columns:minmax(0,1fr) auto}
    [data-rig-fund=closed] .rf-main small{display:block;margin-top:8px;white-space:normal}
    .rf-bar{display:flex;gap:3px;height:12px;border-radius:999px;overflow:hidden;background:rgba(0,0,0,.35)}
    .rf-bar i{display:block;min-width:0}
    .rf-bar .is-free{background:linear-gradient(90deg,#c3143a,#ff2349)}.rf-bar .is-reserved{background:#f2c94c}.rf-bar .is-stock{background:#6f6680}
    .rf-legend{display:flex;flex-wrap:wrap;gap:6px 28px;margin-top:12px;font-size:14px;color:#a79eb2}
    .rf-legend span:before{content:"";display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:#ff2349}
    .rf-legend .is-reserved:before{background:#f2c94c}.rf-legend .is-stock:before{background:#6f6680}
    .rf-legend b{margin-left:4px;color:#f4f0f8;font-weight:600;font-variant-numeric:tabular-nums}
    .rf-card .pos{color:#6fe09d}.rf-card .neg{color:#ff7d7d}.rf-card .held{color:#f2c94c}
    .rf-card .btn,.rf-rail .btn{min-height:36px;padding:6px 16px;border:1px solid rgba(255,255,255,.14);border-radius:8px;background:rgba(255,255,255,.035);color:#f4f0f8;font:600 13px/1.3 ${SANS};letter-spacing:0;text-transform:none;white-space:nowrap;clip-path:none;box-shadow:none}
    .rf-card .btn:hover,.rf-rail .btn:hover{border-color:#ff5f79;background:rgba(255,35,73,.10)}
    .rf-card .btn-primary,.rf-card .btn-primary:hover{border-color:#ff2349;background:#e11d3f;color:#fff}
    .rf-card .btn:focus-visible,.rf-rail .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    .rf-more{margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,.08)}
    .rf-more-head{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:36px;font-size:14px;color:#a79eb2}
    .rf-more-head b{margin-left:6px;font-weight:600;font-variant-numeric:tabular-nums}
    .rf-list{list-style:none;margin:10px 0 0;padding:0 16px;max-height:330px;overflow:auto;border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(0,0,0,.2)}
    .rf-list li{display:flex;align-items:center;gap:18px;min-height:46px;padding:6px 0;border-top:1px solid rgba(255,255,255,.06)}
    .rf-list li:first-child{border-top:0}
    .rf-list .d{flex:none;width:92px;font-size:13px;color:#8a8096}
    .rf-list .n{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 10px}
    .rf-list .n b{font-size:14px;font-weight:500}.rf-list .n small{font-size:13px;color:#9b92a6}
    .rf-list .a{flex:none;font-size:14.5px;font-weight:600;font-variant-numeric:tabular-nums}
    .rf-form{display:flex;flex-wrap:wrap;gap:8px}.rf-more .rf-form{margin-top:10px}
    .rf-form input,.rf-form select,.rf-rail select{min-height:36px;padding:6px 10px;border:1px solid rgba(255,255,255,.12);border-radius:8px;background:#221b2b;color:#f4f0f8;font:400 14px/1.3 ${SANS}}
    .rf-form input:focus,.rf-form select:focus,.rf-rail select:focus{border-color:#ff5f79;outline:0;box-shadow:0 0 0 3px rgba(255,35,73,.18)}
    .rf-form input[name=amount]{width:150px}.rf-form input[name=note]{flex:1;min-width:160px}
    .rf-card .rf-error{margin:12px 0 0;font-size:14px;color:#ff7d7d}
    .rf-keep{display:flex;align-items:center;gap:14px;margin:14px 0;padding:14px 16px;border:1px solid rgba(255,35,73,.35);border-radius:10px;background:rgba(255,35,73,.07);color:#f4f0f8;font:400 14px/1.45 ${SANS};cursor:pointer}
    .rf-keep input{flex:none;width:18px;height:18px;margin:0;accent-color:#ff2349}.rf-keep b{display:block;font-weight:600}.rf-keep small{color:#a79eb2;font-size:13px}
    .rf-rail{order:99;grid-column:1/-1;flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;margin-top:4px;padding-top:12px;border-top:1px solid rgba(255,255,255,.08);font:500 13.5px/1.4 ${SANS};color:#c9c1d2}
    .rf-rail{gap:8px 10px}.rf-rail select{width:122px;font-size:13.5px}.rf-rail .btn{padding-inline:12px}.rf-rail span{flex:1;white-space:nowrap}
    .rf-rail.is-short>span,.rf-rail em{color:#ff7d7d;font-style:normal}.rf-rail em{flex:1 1 100%}
    @media(max-width:900px){.rf-top,[data-rig-fund=closed] .rf-top{grid-template-columns:minmax(0,1fr) auto;gap:16px}.rf-split{grid-column:1/-1;grid-row:2}[data-rig-fund=closed] .rf-form{grid-column:1/-1}}
    @media(max-width:640px){.rf-card{padding:16px 14px 16px 18px}.rf-main strong{font-size:36px}.rf-main p{flex-wrap:wrap;gap:4px 10px}.rf-list{padding:0 10px}.rf-list li{gap:10px}.rf-list .d{width:78px}}`;
  document.head.appendChild(style);

  function capture(form){ const d = {}; Array.from(form.elements).forEach(el => { if (el.name) d[el.name] = el.value; }); ui.draft = Object.assign({}, ui.draft, d); return ui.draft; }
  const closeForm = () => { ui.form = null; ui.draft = {}; ui.token = null; ui.error = ""; };
  document.addEventListener("input", e => { const f = e.target.closest && e.target.closest("[data-fund-form],[data-fund-start]"); if (f) capture(f); });
  document.addEventListener("change", e => {
    if (!e.target.closest) return;
    const f = e.target.closest("[data-fund-form],[data-fund-start]");
    if (f){ capture(f); if (e.target.name === "kind"){ ui.error = ""; render(); } return; }
    if (e.target.matches("[data-fund-rig-source]") && state.rigDraft){ state.rigDraft.fundingSource = source(e.target.value) || FUND; ui.rigError = ""; render(); }
  });
  document.addEventListener("submit", e => {
    const f = e.target.closest && e.target.closest("[data-fund-form],[data-fund-start]");
    if (!f) return;
    e.preventDefault();
    const d = capture(f), amount = rsd(d.amount, d.currency || "EUR");
    const res = f.matches("[data-fund-start]") ? start(amount) : d.kind === "REFUND" ? refund(d.itemId, amount, d.note, ui.token) : addEntry(d.kind || "ADD", amount, d.note, ui.token);
    if (res.ok) closeForm(); else ui.error = res.error;
    render();
  });
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-fund-act],[data-fund-release],[data-fund-reserve]");
    if (!b) return;
    ui.error = ""; ui.rigError = "";
    const act = b.getAttribute("data-fund-act");
    if (act === "all") ui.all = !ui.all;
    else if (act === "form"){ if (ui.form) closeForm(); else { ui.form = true; ui.token = uid(); } }
    else if (act === "cancel") closeForm();
    else {
      let res;
      if (b.hasAttribute("data-fund-release")) res = release(b.getAttribute("data-fund-release"));
      else {
        const rig = state.rigDraft, saved = rig && rig.id && Store.get("rigs", rig.id);
        res = !saved ? fail("Save the rig first, then reserve.") : reserve(rig.id, needOf(rig));
      }
      if (!res.ok) ui.rigError = ui.error = res.error;
    }
    render();
  });

  globalThis.PN_RIG_FUND = Object.freeze({paidByOthers, FUND, SOURCES, LABEL, start, addEntry, refund, reserve, release, model, history, checkBuild, needOf, isOpen, projectSource, saleSource, itemSource, cardHtml, railHtml});
})();

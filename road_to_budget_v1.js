"use strict";
/* ROAD TO budget: one pot shared by the ROAD TO quests and by nothing else (owner's hard rule, 2026-12-26).
   War Chest and RIG BUDGET never pay into it, never pay for it and never show it.

   Data: one `roadTo` record, id "road-budget", status "BUDGET", so sync, merge and backup already cover it and every
   goal list ignores it. Its `history` is the money put in or moved by hand; it is absent until first used.
   Money on an open quest stays on the quest (`saved`). What a bought part cost and what an old part sold for are
   DERIVED from the Vault item and the sale, never posted, so a corrected price or a deleted record follows by itself.
     free  = pot entries - drawn by bought quests + sales the owner added
   Owner's rule (2026-12-27): only the owner puts money in or takes it out. A sale that belongs to ROAD TO waits
   until they add it (an entry with its `saleId`), and a purchase draws only when they picked the budget for it.
     total = free + money on open quests
   A quest's `paid` {limit, at} = its part comes out of the pot; `limit` caps it when the pot held less than the price
   (the rest was paid outside). `released` = the quest closed and its money went back to free. Quests closed before
   the pot have neither and count nowhere. */
(function installRoadToBudgetV1(){
  if (typeof RoadTo === "undefined" || typeof Store === "undefined" || globalThis.PN_ROAD_BUDGET) return;
  const ID = "road-budget", STATUS = "BUDGET", FREE = "FREE";
  const num = v => Number(v) || 0;
  const rsd = (v, c) => convert(num(v), String(c || "RSD").toUpperCase(), "RSD") || 0;
  const esc = v => escHtml(String(v == null ? "" : v)), attr = v => escAttr(String(v == null ? "" : v));
  const show = v => money(Math.round(v), "RSD");
  const fail = error => ({ok:false, error});
  const locked = () => Store._writeLocked ? "Changes cannot be saved while the ledger is locked." : "";
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
  const raw = id => id === ID ? null : Store.get("roadTo", id);
  const quests = () => (Store.all("roadTo") || []).filter(g => g && g.id !== ID);
  const pot = () => Store.get("roadTo", ID);
  /* Summed from the entries, so entries made on two devices both count after a merge. */
  const put = () => ((pot() || {}).history || []).reduce((n, h) => n + num(h.amount), 0);

  /* ---------- reading ---------- */
  function itemCost(it){
    const p = globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : it.postage || null, known = !it.costUnknown && it.purchasePrice != null;
    return {priceRsd:known ? rsd(it.purchasePrice, it.currency) : null, postageRsd:p ? rsd(p.amount, p.currency) : null, estimated:!!(p && p.status !== "CONFIRMED" && p.amount > 0)};
  }
  function cost(g){
    const id = g.op ? g.op.partId : g.purchase && g.purchase.inventoryId, it = id && Store.get("inventory", id);
    if (it){ const c = itemCost(it); return Math.round(num(c.priceRsd) + num(c.postageRsd)); }
    return g.op ? 0 : Math.round(g.purchase ? rsd(g.purchase.actualPrice, g.purchase.currency) : num(g.target));
  }
  const drawn = g => !g || !g.paid ? 0 : g.paid.limit == null ? cost(g) : Math.min(cost(g), num(g.paid.limit));
  const isOpen = g => g.released == null && !g.paid && (g.op ? g.op.stage !== "COMPLETED" && !g.op.archived : ["ACTIVE", "PAUSED"].includes(g.status));
  /* A single part sold for ROAD TO: the price, less the postage of its parcel. */
  function sales(){
    if (!globalThis.PN_RIG_FUND) return [];
    const flows = (Store.load().treasury || {}).flows || [];
    return Store.all("sales").filter(s => s && saleStateResolved(s) === "COMPLETED" && PN_RIG_FUND.paidByOthers("sale", s.id, "SALE") === "ROAD_TO").map(s => {
      const sent = flows.reduce((n, f) => { const m = f && f.refType === "mail" && f.kind === "SHIPPING_OUT" && Store.get("mail", f.refId); return n + (m && m.linkedType === "sale" && m.linkedId === s.id ? rsd(f.amount, f.currency) : 0); }, 0);
      return {id:s.id, name:s.itemName || "Part", at:s.saleDate || "", amountRsd:Math.round(rsd(s.buyerPrice, s.currency) - sent)};
    });
  }
  const answered = () => new Map(((pot() || {}).history || []).filter(h => h.saleId).map(h => [h.saleId, h.kind]));
  const waiting = () => { const a = answered(); return sales().filter(s => !a.has(s.id)); };
  function model(){
    const said = answered(), list = quests(), sold = sales().filter(s => said.get(s.id) === "SALE"), assigned = list.filter(isOpen).reduce((n, g) => n + num(g.saved), 0);
    const spent = list.reduce((n, g) => n + drawn(g), 0), income = sold.reduce((n, s) => n + s.amountRsd, 0);
    const free = put() - spent + income;
    return {freeRsd:free, assignedRsd:assigned, totalRsd:free + assigned, spentRsd:spent, soldRsd:income, sold};
  }
  const free = () => model().freeRsd;

  /* ---------- writing ---------- */
  function post(amount, kind, note, native){
    if (!amount && !(native && native.saleId)) return;
    const now = pot() || Store.insert("roadTo", {id:ID, name:"ROAD TO budget", category:"OTHER", target:0, saved:0, status:STATUS, refType:"budget", targetSlot:null, history:[]});
    Store.update("roadTo", ID, {saved:put() + amount, history:(now.history || []).concat(Object.assign({id:uid(), amount, nativeAmount:amount, currency:"RSD", at:todayISO(), kind, reason:String(note || "").trim().slice(0, 120)}, native || {}))});
  }
  function read(amount, currency){
    const n = Number(amount), v = n > 0 && Number.isFinite(n) ? roadToRsdAmount(n, currency) : 0;
    return v > 0 ? v : null;
  }
  const short = () => "Only " + show(Math.max(0, free())) + " is free.";
  function cash(amount, currency, note, out){
    if (locked()) return fail(locked());
    const v = read(amount, currency);
    if (v == null) return fail("Enter a positive amount.");
    if (out && v > free()) return fail(short());
    const s = out ? -1 : 1;
    post(s * v, out ? "OUT" : "ADD", note, {nativeAmount:s * Number(amount), currency:String(currency || "RSD").toUpperCase()});
    return {ok:true};
  }
  /* The owner's answer about a sale: into the budget, or left out of it. The amount follows the sale record. */
  function take(saleId, leave){
    if (locked()) return fail(locked());
    const s = sales().find(x => x.id === saleId), was = answered().get(saleId), kind = leave ? "LEFT" : "SALE";
    if (!s) return fail("This sale does not belong to ROAD TO.");
    if (was !== kind) post(0, kind, s.name, {saleId, nativeAmount:0});
    return {ok:true};
  }
  /* Closing a quest gives its money back to the pot, once. The quest keeps the figure as its record. */
  function release(id){
    const g = raw(id);
    if (!g || g.released != null) return;
    const v = num(g.saved);
    Store.update("roadTo", id, {released:v});
    post(v, "BACK", g.name);
  }
  /* Opening it again takes back what is still free. */
  function takeBack(id){
    const g = raw(id);
    if (!g || g.released == null) return;
    const had = num(g.released), v = Math.min(had, Math.max(0, free()));
    const patch = {released:null, saved:v};
    if (v < had) patch.history = (g.history || []).concat({id:uid(), amount:v - had, nativeAmount:v - had, currency:"RSD", at:todayISO(), reason:"Used elsewhere in ROAD TO"});
    Store.update("roadTo", id, patch);
    post(-v, "MOVE", g.name);
  }
  /* The part comes out of the pot, as far as the pot reaches. Safe to repeat: it settles again. */
  function pay(id){
    let g = raw(id);
    if (!g) return;
    if (g.released == null) release(id);
    g = raw(id);
    const has = Math.max(0, free() + drawn(g)), c = cost(g);
    Store.update("roadTo", id, {paid:{limit:c <= has ? null : has, at:g.paid && g.paid.at || todayISO()}});
  }
  function unpay(id){ const g = raw(id); if (g && g.paid){ Store.update("roadTo", id, {paid:null}); takeBack(id); } }

  const add = RoadTo.addFunds, remove = RoadTo.removeFunds;
  /* `side` = where the money comes from or goes to: FREE (the pot) or the owner's pocket. */
  const sideOf = side => side || roadToDomVal("[data-roadto-fund-from]") || "POCKET";
  const shut = id => { const g = raw(id); return !g ? "Goal not found." : g.paid ? "This quest is already paid for." : isOpen(g) ? locked() : "Open this quest again first."; };
  RoadTo.addFunds = function(id, amount, reason, currency, side){
    const no = shut(id), v = read(amount, currency), fromPot = sideOf(side) === FREE;
    if (no) return fail(no);
    if (fromPot && v != null && v > free()) return fail(short() + " Add money, or choose My pocket.");
    const res = add.call(RoadTo, id, amount, reason || (fromPot ? "From free money" : ""), currency);
    if (res.ok && fromPot) post(-v, "MOVE", raw(id).name);
    return res;
  };
  RoadTo.removeFunds = function(id, amount, reason, currency, side){
    const no = shut(id), v = read(amount, currency), toPot = sideOf(side) === FREE;
    if (no) return fail(no);
    const res = remove.call(RoadTo, id, amount, reason || (toPot ? "Back to free money" : ""), currency);
    if (res.ok && toPot) post(v, "BACK", raw(id).name);
    return res;
  };
  function move(from, to, amount){
    if (from === to) return fail("Choose two different places.");
    if (from === FREE) return RoadTo.addFunds(to, amount, "", "RSD", FREE);
    if (to === FREE) return RoadTo.removeFunds(from, amount, "", "RSD", FREE);
    const a = raw(from), b = raw(to), no = shut(from) || shut(to);
    if (no) return fail(no);
    const res = RoadTo.removeFunds(from, amount, "Moved to " + b.name, "RSD", "POCKET");
    return res.ok ? RoadTo.addFunds(to, amount, "Moved from " + a.name, "RSD", "POCKET") : res;
  }
  /* Normal quests; operation quests call release / takeBack / pay themselves. */
  const archive = RoadTo.archive, bought = RoadTo.markPurchased, complete = RoadTo.completePurchase;
  RoadTo.archive = function(id){ const res = archive.apply(RoadTo, arguments); release(id); return res; };
  RoadTo.markPurchased = function(id){ const res = bought.apply(RoadTo, arguments); release(id); return res; };
  RoadTo.completePurchase = function(id, input){
    const asked = document.querySelector("[data-roadto-purchase-pay]"), how = input && input.pay || asked && asked.value || "";
    if (asked && !how) return fail("Choose who paid.");
    const res = complete.apply(RoadTo, arguments);
    if (res && res.ok){ if (how === "BUDGET") pay(id); else release(id); RoadToUI.purchasePay = ""; }
    return res;
  };

  /* ---------- page ---------- */
  const ui = {form:null, draft:{}, error:"", log:false};
  const PAY = [["", "Choose"], ["BUDGET", "ROAD TO budget"], ["OUTSIDE", "Not from the budget"]];
  const option = (v, t, now) => '<option value="' + attr(v) + '"' + (String(now) === String(v) ? " selected" : "") + ">" + esc(t) + "</option>";
  const val = (k, d) => k in ui.draft ? ui.draft[k] : d;
  const label = (t, body) => "<label><span>" + t + "</span>" + body + "</label>";
  function formHtml(m){
    const amount = label("Amount", '<input name="amount" type="number" min="0" step="any" inputmode="decimal" value="' + attr(val("amount", "")) + '">');
    let body;
    if (ui.form === "cash") body = amount + label("Currency", '<select name="currency">' + ["RSD", "EUR"].map(c => option(c, c, val("currency", "RSD"))).join("") + "</select>") + label("Note", '<input name="note" maxlength="120" value="' + attr(val("note", "")) + '">') +
      '<div class="rb-acts"><button type="submit" class="btn btn-primary" value="add">Add money</button><button type="submit" class="btn" value="out">Take money out</button>';
    else {
      const open = quests().filter(isOpen), places = [[FREE, "Free money · " + show(m.freeRsd)], ...open.map(g => [g.id, g.name + " · " + show(num(g.saved))])];
      const first = m.freeRsd > 0 ? FREE : (open.find(g => num(g.saved) > 0) || {id:FREE}).id, from = val("from", first), to = val("to", from === FREE ? (open[0] || {}).id : FREE);
      body = label("From", '<select name="from">' + places.map(p => option(p[0], p[1], from)).join("") + "</select>") + label("To", '<select name="to">' + places.map(p => option(p[0], p[1], to)).join("") + "</select>") + label("Amount (RSD)", amount.replace(/^<label><span>Amount<\/span>|<\/label>$/g, "")) +
        '<div class="rb-acts"><button type="submit" class="btn btn-primary" value="move">Move</button>';
    }
    return '<form class="rb-form" data-road-budget-form>' + body + '<button type="button" class="btn" data-road-budget="close">Cancel</button></div>' + (ui.error ? '<p role="alert">' + esc(ui.error) + "</p>" : "") + "</form>";
  }
  const KIND = {ADD:"Money added", OUT:"Money taken out", MOVE:"Put on", BACK:"Back from"};
  function logHtml(m){
    const rows = ((pot() || {}).history || []).map((h, i) => ({at:h.at, i, hide:!!h.saleId, what:KIND[h.kind] || "Change", name:h.reason, v:h.amount}));
    quests().forEach(g => { const d = drawn(g); if (d) rows.push({at:g.paid.at, i:1e6, what:"Bought for", name:g.name, v:-d}); });
    m.sold.forEach(s => rows.push({at:s.at, i:1e6, what:"Sold", name:s.name, v:s.amountRsd}));
    rows.splice(0, rows.length, ...rows.filter(r => !r.hide));
    rows.sort((a, b) => String(b.at).localeCompare(String(a.at)) || b.i - a.i);
    return '<ul class="rb-log">' + (rows.slice(0, 30).map(r => "<li><span>" + esc(r.what) + (r.name ? " <b>" + esc(r.name) + "</b>" : "") + "</span><time>" + esc(r.at ? fmtDate(String(r.at).slice(0, 10)) : "") + '</time><em class="' + (r.v < 0 ? "out" : "in") + '">' + (r.v > 0 ? "+" : "−") + show(Math.abs(r.v)) + "</em></li>").join("") || "<li>Nothing yet.</li>") + "</ul>";
  }
  function cardHtml(){
    const m = model(), fig = (k, v, c) => '<div class="' + (c || "") + '"><span>' + k + "</span><b>" + show(v) + "</b></div>";
    const btn = (k, t, on) => '<button type="button" class="btn" data-road-budget="' + k + '" aria-expanded="' + !!on + '">' + t + "</button>";
    return '<section class="rt-own-budget" data-roadto-budget="' + m.totalRsd + '" data-roadto-free="' + m.freeRsd + '"><div class="rb-top">' + fig("ROAD TO budget", m.totalRsd, "total") + fig("In quests", m.assignedRsd) + fig(m.freeRsd < 0 ? "Short" : "Free", Math.abs(m.freeRsd), m.freeRsd < 0 ? "short" : "free") +
      '<div class="rb-btns">' + btn("cash", "Add or take out", ui.form === "cash") + btn("move", "Move money", ui.form === "move") + btn("log", "History", ui.log) + "</div></div>" + (ui.form ? formHtml(m) : "") + (ui.log ? logHtml(m) : "") + "</section>";
  }
  /* The quest page: which side the money is on, and who pays for the purchase. */
  function questPage(html){
    const f = free(), now = RoadToUI.fundFrom || (f > 0 ? FREE : "POCKET");
    return html.replace(/<div class="pn-rt-presets"/, m => '<label class="rt-from"><span>From or back to</span><select data-roadto-fund-from>' + option(FREE, "Free money · " + show(f), now) + option("POCKET", "My pocket", now) + "</select></label>" + m)
      .replace(/<button[^>]*data-roadto-purchase-save/, m => '<label class="rt-from"><span>Paid with</span><select data-roadto-purchase-pay>' + PAY.map(p => option(p[0], p[1], RoadToUI.purchasePay || "")).join("") + "</select></label>" + m);
  }
  const R = ".content.pn-rt-page";
  const style = document.createElement("style");
  style.id = "pn-road-to-budget-v1";
  style.textContent = `
    ${R} .rt-own-budget{padding:18px clamp(18px,1.6vw,30px);border:1px solid #49303a;border-radius:16px;background:#181320;color:#f4f0f8}
    ${R} .rb-top{display:flex;flex-wrap:wrap;align-items:center;gap:14px 44px}
    ${R} .rb-top>div>span{display:block;font-size:13.5px;color:#b5a9bd}
    ${R} .rb-top>div>b{display:block;margin-top:3px;font-size:22px!important;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    ${R} .rb-top .total b{color:#ffb16e}${R} .rb-top .free b{color:#79e4b1}${R} .rb-top .short :is(span,b){color:#ff7d7d}
    ${R} .rb-btns{display:flex;flex-wrap:wrap;gap:10px;margin-left:auto}
    ${R} .rt-own-budget .btn{min-height:38px;padding:0 16px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:9px!important;background:rgba(255,255,255,.04)!important;color:#f4f0f8!important;font-size:14px!important;font-weight:600!important;box-shadow:none!important;clip-path:none!important}
    ${R} .rt-own-budget .btn-primary{border-color:#ffc08d!important;background:#ffac69!important;color:#241612!important}${R} .rt-own-budget .btn:hover{border-color:#ffca96!important}
    ${R} .rb-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));align-items:end;gap:12px;margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,.09)}
    ${R} :is(.rb-form label,.rt-from){display:block;min-width:0}${R} :is(.rb-form label,.rt-from)>span{display:block;margin-bottom:5px;font-size:13px;color:#b5a9bd}
    ${R} :is(.rb-form,.rt-from) :is(input,select){width:100%}${R} label.rt-from{display:flex;align-items:center;gap:12px;max-width:460px;margin:14px 0}${R} label.rt-from>span{flex:none;margin:0}${R} label.rt-from>select{flex:1;min-width:0}
    ${R} .rb-acts{display:flex;flex-wrap:wrap;gap:10px}${R} .rb-form p{grid-column:1/-1;margin:0;font-size:14px;color:#ff7d7d}
    ${R} .rb-log{max-height:340px;margin:16px 0 0;padding:4px 0 0;overflow:auto;border-top:1px solid rgba(255,255,255,.09);list-style:none;font-size:14.5px}
    ${R} .rb-log li{display:flex;flex-wrap:wrap;gap:4px 18px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.055)}
    ${R} .rb-log span{flex:1;min-width:160px;color:#b5a9bd}${R} .rb-log b{font-weight:600;color:#f4f0f8}${R} .rb-log time{color:#9b92a6}
    ${R} .rb-log em{min-width:110px;text-align:right;font-style:normal;font-variant-numeric:tabular-nums}${R} .rb-log .in{color:#79e4b1}${R} .rb-log .out{color:#ff9d8a}
    @media(max-width:600px){${R} .rb-btns{margin-left:0}${R} .rb-top{gap:12px 26px}${R} .rb-top>div>b{font-size:18px!important}}`;
  document.head.appendChild(style);

  const FORM = "[data-road-budget-form]";
  const close = () => { ui.form = null; ui.draft = {}; ui.error = ""; };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-road-budget]");
    if (!b) return;
    e.preventDefault();
    const k = b.getAttribute("data-road-budget"), was = ui.form;
    if (b.dataset.sale){ take(b.dataset.sale, k === "leave"); return void render(); }
    if (k === "log") ui.log = !ui.log;
    else { close(); if (k !== "close" && (k !== was || b.dataset.to)) ui.form = k; }
    if (b.dataset.to) Object.assign(ui.draft, {from:FREE, to:b.dataset.to, amount:b.dataset.amount});
    render();
    const first = ui.form && k !== "log" && document.querySelector(FORM + ' [name="amount"]');
    if (first) first.focus({preventScroll:true});
  });
  const keep = e => {
    const t = e.target, f = t.closest && t.closest(FORM);
    if (f && t.name) ui.draft[t.name] = t.value;
    else if (t.matches && t.matches("[data-roadto-fund-from]")) RoadToUI.fundFrom = t.value;
    else if (t.matches && t.matches("[data-roadto-purchase-pay]")) RoadToUI.purchasePay = t.value;
  };
  document.addEventListener("input", keep);
  document.addEventListener("change", keep);
  document.addEventListener("submit", e => {
    const f = e.target.closest && e.target.closest(FORM);
    if (!f) return;
    e.preventDefault();
    Array.from(f.elements).forEach(x => { if (x.name) ui.draft[x.name] = x.value; });
    const d = ui.draft, what = e.submitter ? e.submitter.value : ui.form === "move" ? "move" : "add";
    const r = what === "move" ? move(d.from, d.to, d.amount) : cash(d.amount, d.currency, d.note, what === "out");
    if (r.ok) close(); else ui.error = r.error;
    render();
  });

  globalThis.PN_ROAD_BUDGET = Object.freeze({ID, PAY, model, free, sales, waiting, take, itemCost, cost, drawn, isOpen, cash, move, release, takeBack, pay, unpay, cardHtml, questPage});
})();

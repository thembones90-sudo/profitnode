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
   the pot have neither and count nowhere.

   Two currencies (owner, 2026-12-28): RSD and EUR are kept apart, in the pot and on every quest, and are only added
   up for the total, at PN_FX. An entry counts in the currency it was typed in (`nativeAmount`, `currency`); `amount`
   is its worth in RSD. Entries marked `cur` were made with two balances in view. Older ones could mix them (euro put
   in, dinars moved out), so those are evened out once, among themselves, and later entries never touch that.
   `paid.eur` = euro used for a purchase: null when each currency paid its own part, a number when one had to help
   the other, absent on purchases older than the two balances. */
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
  const CUR = ["RSD", "EUR"], code = c => String(c || "RSD").toUpperCase() === "EUR" ? "EUR" : "RSD";
  const cents = v => Math.round(num(v) * 100) / 100 || 0;
  const none = () => ({RSD:0, EUR:0}), plus = (a, b, k) => ({RSD:a.RSD + (k || 1) * b.RSD, EUR:cents(a.EUR + (k || 1) * b.EUR)});
  const worth = p => p.RSD + Math.round(rsd(p.EUR, "EUR")), tidy = p => ({RSD:Math.round(p.RSD) || 0, EUR:cents(p.EUR)});
  const above = p => ({RSD:Math.max(0, p.RSD), EUR:Math.max(0, p.EUR)});
  const say = (v, c) => money(c === "EUR" ? cents(v) : Math.round(v), c);
  const both = p => p.EUR ? (p.RSD ? say(p.RSD, "RSD") + " + " : "") + say(p.EUR, "EUR") : say(p.RSD, "RSD");
  /* One currency below zero is covered by the other, as far as that reaches. */
  function even(p){
    const one = rsd(1, "EUR");
    if (p.RSD < 0 && p.EUR > 0){ const x = Math.min(-p.RSD, p.EUR * one); return tidy({RSD:p.RSD + x, EUR:p.EUR - x / one}); }
    if (p.EUR < 0 && p.RSD > 0){ const x = Math.min(-p.EUR * one, p.RSD); return tidy({RSD:p.RSD - x, EUR:p.EUR + x / one}); }
    return tidy(p);
  }
  const partOf = h => code(h.currency) === "EUR" && Number.isFinite(Number(h.nativeAmount)) ? {RSD:0, EUR:num(h.nativeAmount)} : {RSD:num(h.cur ? h.nativeAmount : h.amount), EUR:0};
  const sum = list => list.reduce((n, h) => plus(n, partOf(h)), none());
  /* What an open quest holds in each currency; anything `saved` has beyond its entries is dinars. */
  function held(g){
    const h = g.history || [], old = sum(h.filter(x => !x.cur));
    old.RSD += num(g.saved) - h.reduce((n, x) => n + num(x.amount), 0);
    return plus(even(old), sum(h.filter(x => x.cur)));
  }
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
  /* The same cost in the currencies it was paid in. */
  function costParts(g){
    const id = g.op ? g.op.partId : g.purchase && g.purchase.inventoryId, it = id && Store.get("inventory", id), p = none();
    const put1 = (v, c) => { p[code(c)] += num(v); };
    if (it){ const post = globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : it.postage; if (!it.costUnknown && it.purchasePrice != null) put1(it.purchasePrice, it.currency); if (post) put1(post.amount, post.currency); }
    else if (!g.op){ if (g.purchase) put1(g.purchase.actualPrice, g.purchase.currency); else put1(g.target); }
    return tidy(p);
  }
  function drawnParts(g){
    const all = drawn(g), e = g && g.paid && g.paid.eur;
    if (!all) return none();
    if (e == null) return g.paid.limit == null ? costParts(g) : {RSD:Math.round(all), EUR:0};
    const eur = Math.min(num(e), cents(all / rsd(1, "EUR")));
    return tidy({RSD:all - rsd(eur, "EUR"), EUR:eur});
  }
  const drawn = g => !g || !g.paid ? 0 : g.paid.limit == null ? cost(g) : Math.min(cost(g), num(g.paid.limit));
  const isOpen = g => g.released == null && !g.paid && (g.op ? g.op.stage !== "COMPLETED" && !g.op.archived : ["ACTIVE", "PAUSED"].includes(g.status));
  /* A single part sold for ROAD TO: the price, less the postage of its parcel. */
  function sales(){
    if (!globalThis.PN_RIG_FUND) return [];
    const flows = (Store.load().treasury || {}).flows || [];
    return Store.all("sales").filter(s => s && saleStateResolved(s) === "COMPLETED" && PN_RIG_FUND.paidByOthers("sale", s.id, "SALE") === "ROAD_TO").map(s => {
      const sent = flows.reduce((n, f) => { const m = f && f.refType === "mail" && f.kind === "SHIPPING_OUT" && Store.get("mail", f.refId); return n + (m && m.linkedType === "sale" && m.linkedId === s.id ? rsd(f.amount, f.currency) : 0); }, 0);
      const parts = none(), c = code(s.currency);
      parts[c] = c === "EUR" ? cents(num(s.buyerPrice) - sent / rsd(1, "EUR")) : Math.round(num(s.buyerPrice) - sent);
      return {id:s.id, name:s.itemName || "Part", at:s.saleDate || "", amountRsd:Math.round(rsd(s.buyerPrice, s.currency) - sent), parts};
    });
  }
  const answered = () => new Map(((pot() || {}).history || []).filter(h => h.saleId).map(h => [h.saleId, h.kind]));
  const waiting = () => { const a = answered(); return sales().filter(s => !a.has(s.id)); };
  /* Free money in each currency, optionally as if quest `except` had not drawn anything. */
  function freeParts(except){
    const h = (pot() || {}).history || [], said = new Map(h.filter(x => x.saleId).map(x => [x.saleId, x]));
    let old = sum(h.filter(x => !x.cur)), now = sum(h.filter(x => x.cur));
    quests().forEach(g => { if (!g.paid || g.id === except) return; if (g.paid.eur === undefined) old = plus(old, drawnParts(g), -1); else now = plus(now, drawnParts(g), -1); });
    sales().forEach(s => { const x = said.get(s.id); if (x && x.kind === "SALE"){ if (x.cur) now = plus(now, s.parts); else old = plus(old, s.parts); } });
    return tidy(plus(even(old), now));
  }
  function model(){
    const said = answered(), list = quests(), sold = sales().filter(s => said.get(s.id) === "SALE"), inQuests = tidy(list.filter(isOpen).reduce((n, g) => plus(n, held(g)), none()));
    const spent = list.reduce((n, g) => n + drawn(g), 0), income = sold.reduce((n, s) => n + s.amountRsd, 0);
    const free = freeParts(), total = plus(free, inQuests);
    return {free, inQuests, total, freeRsd:worth(free), assignedRsd:worth(inQuests), totalRsd:worth(total), totalEur:cents(total.EUR + total.RSD / rsd(1, "EUR")), spentRsd:spent, soldRsd:income, sold};
  }
  const free = () => worth(freeParts());
  /* The amount and currency that would finish a quest from free money, or null. */
  function covers(leftRsd){
    const f = freeParts(), eur = Math.ceil(leftRsd / rsd(1, "EUR") * 100 - 1e-6) / 100;
    return f.RSD >= leftRsd ? {amount:leftRsd, currency:"RSD"} : f.EUR >= eur ? {amount:eur, currency:"EUR"} : null;
  }
  /* What a purchase for this quest could use, in words. */
  const available = g => both(above(plus(freeParts(), g && isOpen(g) ? held(g) : none())));

  /* ---------- writing ---------- */
  const entry = (native, currency, more) => Object.assign({id:uid(), amount:currency === "EUR" ? Math.round(rsd(native, "EUR")) : native, nativeAmount:native, currency, cur:true, at:todayISO(), t:Date.now()}, more);
  function post(native, currency, kind, note, more){
    if (!native && !(more && more.saleId)) return;
    const now = pot() || Store.insert("roadTo", {id:ID, name:"ROAD TO budget", category:"OTHER", target:0, saved:0, status:STATUS, refType:"budget", targetSlot:null, history:[]});
    const x = entry(native, currency, Object.assign({kind, reason:String(note || "").trim().slice(0, 120)}, more));
    Store.update("roadTo", ID, {saved:put() + x.amount, history:(now.history || []).concat(x)});
  }
  const postBoth = (p, k, kind, note) => CUR.forEach(c => post(k * p[c] || 0, c, kind, note));
  /* Changes what a quest holds: one entry for each currency that changes. */
  function hold(id, next, reason, more){
    const g = raw(id), was = held(g), rows = CUR.filter(c => Math.abs(next[c] - was[c]) > 0.004).map(c => entry(c === "EUR" ? cents(next[c] - was[c]) : next[c] - was[c], c, Object.assign({reason:String(reason || "").trim().slice(0, 160)}, more)));
    if (!rows.length) return;
    const saved = worth(next);
    /* Cents are rounded on the whole, so what is left never drifts from its entries. */
    rows[rows.length - 1].amount += saved - num(g.saved) - rows.reduce((n, x) => n + x.amount, 0);
    Store.update("roadTo", id, {saved, history:(g.history || []).concat(rows)});
  }
  function read(amount, currency){
    const n = Number(amount), v = n > 0 && Number.isFinite(n) ? code(currency) === "EUR" ? cents(n) : Math.round(n) : 0;
    return v > 0 ? v : null;
  }
  const short = c => "Only " + say(Math.max(0, freeParts()[c]), c) + " is free.";
  const lacks = (p, v, c) => v > p[c] + 0.004;
  function cash(amount, currency, note, out){
    if (locked()) return fail(locked());
    const v = read(amount, currency), c = code(currency);
    if (v == null) return fail("Enter a positive amount.");
    if (out && lacks(freeParts(), v, c)) return fail(short(c));
    post(out ? -v : v, c, out ? "OUT" : "ADD", note);
    return {ok:true};
  }
  /* The owner's answer about a sale: into the budget, or left out of it. The amount follows the sale record. */
  function take(saleId, leave){
    if (locked()) return fail(locked());
    const s = sales().find(x => x.id === saleId), was = answered().get(saleId), kind = leave ? "LEFT" : "SALE";
    if (!s) return fail("This sale does not belong to ROAD TO.");
    if (was !== kind) post(0, "RSD", kind, s.name, {saleId});
    return {ok:true};
  }
  /* Closing a quest gives its money back to the pot, once. The quest keeps the figure as its record. */
  function release(id){
    const g = raw(id);
    if (!g || g.released != null) return;
    const p = held(g);
    Store.update("roadTo", id, {released:num(g.saved), releasedBoth:true});
    postBoth(p, 1, "BACK", g.name);
  }
  /* Opening it again takes back what is still free, in the same currency it gave. */
  function takeBack(id){
    const g = raw(id);
    if (!g || g.released == null) return;
    const had = g.releasedBoth ? held(g) : {RSD:num(g.released), EUR:0}, f = above(freeParts());
    const next = {RSD:Math.min(had.RSD, f.RSD), EUR:Math.min(had.EUR, f.EUR)};
    postBoth(next, -1, "MOVE", g.name);
    hold(id, next, "Used elsewhere in ROAD TO");
    Store.update("roadTo", id, {released:null, releasedBoth:null});
  }
  /* The part comes out of the pot, as far as the pot reaches: each currency pays its own part first, then helps
     the other. Safe to repeat: it settles again. */
  function pay(id){
    let g = raw(id);
    if (!g) return;
    if (g.released == null) release(id);
    g = raw(id);
    const has = above(freeParts(id)), c = costParts(g), one = rsd(1, "EUR"), enough = cost(g) <= worth(has);
    let eur = null;
    if (!enough) eur = has.EUR;
    else if (c.RSD > has.RSD || c.EUR > has.EUR) eur = cents(Math.min(has.EUR, Math.min(c.EUR, has.EUR) + Math.max(0, c.RSD - has.RSD) / one));
    Store.update("roadTo", id, {paid:{limit:enough ? null : worth(has), eur, at:g.paid && g.paid.at || todayISO()}});
  }
  function unpay(id){ const g = raw(id); if (g && g.paid){ Store.update("roadTo", id, {paid:null}); takeBack(id); } }

  /* `side` = where the money comes from or goes to: FREE (the pot) or the owner's pocket. */
  const sideOf = side => side || roadToDomVal("[data-roadto-fund-from]") || "POCKET";
  const shut = id => { const g = raw(id); return !g ? "Goal not found." : g.paid ? "This quest is already paid for." : isOpen(g) ? locked() : "Open this quest again first."; };
  /* The owner's reason, beside the quest's name in the pot's own entry. */
  const why = reason => { const note = String(reason || "").trim().slice(0, 120); return note ? {note} : null; };
  RoadTo.addFunds = function(id, amount, reason, currency, side){
    const no = shut(id), v = read(amount, currency), c = code(currency), fromPot = sideOf(side) === FREE;
    if (no) return fail(no);
    if (v == null) return fail("Enter a positive amount.");
    if (fromPot && lacks(freeParts(), v, c)) return fail(short(c) + " Add money, or choose My pocket.");
    const p = none(); p[c] = v;
    hold(id, plus(held(raw(id)), p), reason || (fromPot ? "From free money" : ""), fromPot ? {pot:true} : null);
    if (fromPot) post(-v, c, "MOVE", raw(id).name, why(reason));
    return {ok:true};
  };
  RoadTo.removeFunds = function(id, amount, reason, currency, side){
    const no = shut(id), v = read(amount, currency), c = code(currency), toPot = sideOf(side) === FREE;
    if (no) return fail(no);
    if (v == null) return fail("Enter a positive amount.");
    const has = held(raw(id)), p = none(); p[c] = v;
    if (lacks(has, v, c)) return fail("Only " + say(Math.max(0, has[c]), c) + " is on this quest.");
    hold(id, plus(has, p, -1), reason || (toPot ? "Back to free money" : ""), toPot ? {pot:true} : null);
    if (toPot) post(v, c, "BACK", raw(id).name, why(reason));
    return {ok:true};
  };
  function move(from, to, amount, currency, reason){
    const c = code(currency), tail = String(reason || "").trim() ? " · " + String(reason).trim() : "";
    if (from === to) return fail("Choose two different places.");
    if (from === FREE) return RoadTo.addFunds(to, amount, reason, c, FREE);
    if (to === FREE) return RoadTo.removeFunds(from, amount, reason, c, FREE);
    const a = raw(from), b = raw(to), no = shut(from) || shut(to);
    if (no) return fail(no);
    const res = RoadTo.removeFunds(from, amount, "Moved to " + b.name + tail, c, "POCKET");
    return res.ok ? RoadTo.addFunds(to, amount, "Moved from " + a.name + tail, c, "POCKET") : res;
  }
  /* Under Secured: what the figure is made of, when euro is part of it. */
  roadToBalanceBreakdown = function(goal){
    const g = raw(goal.id) || goal, p = g.paid ? drawnParts(g) : held(g);
    return p.EUR ? '<small class="pn-roadto-breakdown">' + both(p) + "</small>" : "";
  };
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
    const currency = label("Currency", '<select name="currency">' + CUR.map(c => option(c, c, val("currency", "RSD"))).join("") + "</select>");
    const reason = label("Reason", '<input name="note" maxlength="120" placeholder="Why, or where it came from" value="' + attr(val("note", "")) + '">');
    let body;
    if (ui.form === "cash") body = amount + currency + reason +
      '<div class="rb-acts"><button type="submit" class="btn btn-primary" value="add">Add money</button><button type="submit" class="btn" value="out">Take money out</button>';
    else {
      const open = quests().filter(isOpen), places = [[FREE, "Free money · " + both(m.free)], ...open.map(g => [g.id, g.name + " · " + both(held(g))])];
      const first = m.freeRsd > 0 ? FREE : (open.find(g => num(g.saved) > 0) || {id:FREE}).id, from = val("from", first), to = val("to", from === FREE ? (open[0] || {}).id : FREE);
      body = label("From", '<select name="from">' + places.map(p => option(p[0], p[1], from)).join("") + "</select>") + label("To", '<select name="to">' + places.map(p => option(p[0], p[1], to)).join("") + "</select>") + amount + currency + reason +
        '<div class="rb-acts"><button type="submit" class="btn btn-primary" value="move">Move</button>';
    }
    return '<form class="rb-form" data-road-budget-form>' + body + '<button type="button" class="btn" data-road-budget="close">Cancel</button></div>' + (ui.error ? '<p role="alert">' + esc(ui.error) + "</p>" : "") + "</form>";
  }
  const KIND = {ADD:"Money added", OUT:"Money taken out", MOVE:"Put on", BACK:"Back from"};
  /* Every time money went in, out or across, with its reason: the pot's own entries and those made on a quest. */
  function logRows(m){
    const own = ((pot() || {}).history || []).map((h, i) => ({h, i})).filter(x => !x.h.saleId), left = own.filter(x => ["MOVE", "BACK"].includes(x.h.kind));
    const rows = own.map(({h, i}) => { const named = ["MOVE", "BACK"].includes(h.kind); return {at:h.at, t:h.t, i, what:KIND[h.kind] || "Change", name:named ? h.reason : "", note:named ? h.note : h.reason, p:partOf(h)}; });
    quests().forEach(g => {
      (g.history || []).forEach((h, i) => {
        const p = partOf(h), text = String(h.reason || "");
        if (h.pot || !worth(p) || /^(Moved from |Used elsewhere in ROAD TO)/.test(text)) return;
        if (!h.cur){ /* an earlier entry that the pot already shows */
          const k = left.findIndex(x => !x.h.cur && x.h.at === h.at && x.h.reason === g.name && num(x.h.amount) === -num(h.amount));
          if (k >= 0){ const r = rows[own.indexOf(left[k])]; if (!r.note && !/^(From|Back to) free money$/.test(text)) r.note = text; left.splice(k, 1); return; }
        }
        const moved = /^Moved to /.test(text);
        rows.push({at:h.at, t:h.t, i, what:moved ? "Moved from" : worth(p) > 0 ? "Added to" : "Taken from", name:g.name, note:moved ? text.replace(/^Moved /, "") : text, p, moved});
      });
      if (drawn(g)) rows.push({at:g.paid.at, t:9e15, i:0, what:"Bought for", name:g.name, p:plus(none(), drawnParts(g), -1)});
    });
    m.sold.forEach(s => rows.push({at:s.at, t:9e15, i:0, what:"Sold", name:s.name, p:s.parts}));
    return rows.sort((a, b) => String(b.at).localeCompare(String(a.at)) || num(b.t) - num(a.t) || b.i - a.i);
  }
  function logHtml(m){
    const rows = logRows(m).slice(0, 200).map(r => {
      const minus = worth(r.p) < 0, abs = both({RSD:Math.abs(r.p.RSD), EUR:Math.abs(r.p.EUR)});
      return "<li><span>" + esc(r.what) + (r.name ? " <b>" + esc(r.name) + "</b>" : "") + (r.note ? '<q>' + esc(r.note) + "</q>" : "") + "</span><time>" + esc(r.at ? fmtDate(String(r.at).slice(0, 10)) : "") + '</time><em class="' + (r.moved ? "" : minus ? "out" : "in") + '">' + (r.moved ? "" : minus ? "−" : "+") + abs + "</em></li>";
    }).join("");
    return '<ul class="rb-log">' + (rows || "<li>Nothing yet.</li>") + "</ul>";
  }
  function cardHtml(){
    const m = model(), sayFree = c => m.free[c] < 0 ? '<i class="short">' + say(-m.free[c], c) + " short</i>" : '<i class="free">' + say(m.free[c], c) + " free</i>";
    const fig = c => '<div data-road-cur="' + c + '"><span>' + (c === "EUR" ? "Euro" : "Dinars") + "</span><b>" + say(m.total[c], c) + "</b><small>" + (m.inQuests[c] ? say(m.inQuests[c], c) + " in quests · " : "") + sayFree(c) + "</small></div>";
    const btn = (k, t, on) => '<button type="button" class="btn" data-road-budget="' + k + '" aria-expanded="' + !!on + '">' + t + "</button>";
    return '<section class="rt-own-budget" data-roadto-budget="' + m.totalRsd + '" data-roadto-free="' + m.freeRsd + '"><div class="rb-top">' + '<div class="total" data-road-cur="BOTH"><span>ROAD TO budget, both together</span><b>' + say(m.totalRsd, "RSD") + "</b><b>" + say(m.totalEur, "EUR") + "</b><small>1 EUR = " + rsd(1, "EUR") + " RSD</small></div>" + fig("RSD") + fig("EUR") +
      '<div class="rb-btns">' + btn("cash", "Add or take out", ui.form === "cash") + btn("move", "Move money", ui.form === "move") + btn("log", "History", ui.log) + "</div></div>" + (ui.form ? formHtml(m) : "") + (ui.log ? logHtml(m) : "") + "</section>";
  }
  /* The quest page: which side the money is on, and who pays for the purchase. */
  function questPage(html){
    const f = free(), now = RoadToUI.fundFrom || (f > 0 ? FREE : "POCKET");
    return html.replace(/<div class="pn-rt-presets"/, m => '<label class="rt-from"><span>From or back to</span><select data-roadto-fund-from>' + option(FREE, "Free money · " + both(freeParts()), now) + option("POCKET", "My pocket", now) + "</select></label>" + m)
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
    ${R} .rb-top .total b{display:inline-block;margin-right:22px;color:#ffb16e}
    ${R} .rb-top small{display:block;margin-top:4px;font-size:13px;color:#9b92a6}${R} .rb-top i{font-style:normal}${R} .rb-top i.free{color:#79e4b1}${R} .rb-top i.short{color:#ff7d7d}
    ${R} .rb-btns{display:flex;flex-wrap:wrap;gap:10px;margin-left:auto}
    ${R} .rt-own-budget .btn{min-height:38px;padding:0 16px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:9px!important;background:rgba(255,255,255,.04)!important;color:#f4f0f8!important;font-size:14px!important;font-weight:600!important;box-shadow:none!important;clip-path:none!important}
    ${R} .rt-own-budget .btn-primary{border-color:#ffc08d!important;background:#ffac69!important;color:#241612!important}${R} .rt-own-budget .btn:hover{border-color:#ffca96!important}
    ${R} .rb-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));align-items:end;gap:12px;margin-top:16px;padding-top:16px;border-top:1px solid rgba(255,255,255,.09)}
    ${R} :is(.rb-form label,.rt-from){display:block;min-width:0}${R} :is(.rb-form label,.rt-from)>span{display:block;margin-bottom:5px;font-size:13px;color:#b5a9bd}
    ${R} :is(.rb-form,.rt-from) :is(input,select){width:100%}${R} label.rt-from{display:flex;align-items:center;gap:12px;max-width:460px;margin:14px 0}${R} label.rt-from>span{flex:none;margin:0}${R} label.rt-from>select{flex:1;min-width:0}
    ${R} .rb-acts{display:flex;flex-wrap:wrap;gap:10px}${R} .rb-form p{grid-column:1/-1;margin:0;font-size:14px;color:#ff7d7d}
    ${R} .rb-log{max-height:340px;margin:16px 0 0;padding:4px 14px 0 0;overflow:auto;border-top:1px solid rgba(255,255,255,.09);list-style:none;font-size:14.5px}
    ${R} .rb-log li{display:flex;flex-wrap:wrap;gap:4px 18px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.055)}
    ${R} .rb-log span{flex:1;min-width:160px;color:#b5a9bd}${R} .rb-log b{font-weight:600;color:#f4f0f8}${R} .rb-log time{color:#9b92a6}${R} .rb-log q{margin-left:14px;color:#ffcfa6;quotes:none}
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
    else { close(); if (k !== "close" && (k !== was || b.dataset.to)){ ui.form = k; ui.log = true; } }
    if (b.dataset.to) Object.assign(ui.draft, {from:FREE, to:b.dataset.to, amount:b.dataset.amount, currency:b.dataset.currency || "RSD"});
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
    const r = what === "move" ? move(d.from, d.to, d.amount, d.currency, d.note) : cash(d.amount, d.currency, d.note, what === "out");
    if (r.ok) close(); else ui.error = r.error;
    render();
  });

  globalThis.PN_ROAD_BUDGET = Object.freeze({ID, PAY, model, free, freeParts, held, drawnParts, covers, available, sales, waiting, take, itemCost, cost, drawn, isOpen, cash, move, release, takeBack, pay, unpay, cardHtml, logHtml:() => logHtml(model()), questPage});
})();

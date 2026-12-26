"use strict";
/* ROAD TO operations: a personal computer upgraded step by step, as a group of side quests.
   Each quest is one `roadTo` record with status "OPERATION" and an `op` object, so savings goals, MY RIG and
   the primary goal never pick it up, while sync, merge and backup already cover it.
   Money is never stored here. The new part is a Parts Vault record (`op.partId`) and its price and postage are
   read from it; money back is read from the sale of the old part (`op.retired.itemId`). Unknown stays unknown.
   Bought is not installed: only confirmInstall completes a quest and moves the old part, and only
   confirmTransfer marks an old part as handed to GOODWILL. GOODWILL records are never written from here.
   Operations come from a private file (New goal > Load an operation file). Never commit a real one. */
(function installRoadToOperationV1(){
  if (typeof ROUTES === "undefined" || typeof Store === "undefined" || typeof Actions === "undefined" || globalThis.PN_OPERATION) return;
  const route = ROUTES.find(r => r && r.key === "roadto");
  if (!route) return;

  const STATUS = "OPERATION", FORMAT = "profitnode-operation";
  const STAGES = ["PLANNED", "HUNTING", "ACQUIRED", "AWAITING_INSTALLATION", "COMPLETED"];
  const STAGE_LABEL = {PLANNED:"Planned", HUNTING:"Hunting", ACQUIRED:"Acquired, on its way", AWAITING_INSTALLATION:"Acquired, awaiting installation", COMPLETED:"Completed"};
  const OPEN = ["PLANNED", "HUNTING"], BOUGHT = ["ACQUIRED", "AWAITING_INSTALLATION"];
  const GONE = ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"];
  const DEST = {BLOODWORKS:"BLOODWORKS", GOODWILL:"GOODWILL"};
  const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
  const ui = {form:null, draft:{}, error:"", preview:null};

  const esc = v => escHtml(String(v == null ? "" : v)), attr = v => escAttr(String(v == null ? "" : v));
  const text = (v, n) => String(v == null ? "" : v).trim().slice(0, n || 120);
  const fail = error => ({ok:false, error});
  const rsd = (v, c) => convert(Number(v) || 0, c || "RSD", "RSD") || 0;
  const amount = v => { if (v == null || String(v).trim() === "") return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : NaN; };
  const cur = c => String(c || "RSD").toUpperCase() === "EUR" ? "EUR" : "RSD";
  const partName = i => ((i && i.manufacturer || "") + " " + (i && i.model || "")).trim() || "Part";
  const oldName = q => q.op.retired ? ((q.op.retired.manufacturer || "") + " " + (q.op.retired.model || "")).trim() : "";
  const locked = () => Store._writeLocked ? "Changes cannot be saved while the ledger is locked." : "";

  /* ---------- records ---------- */
  const all = () => (Store.all("roadTo") || []).filter(g => g && g.status === STATUS && g.op);
  const get = id => all().find(g => g.id === id) || null;
  const partOf = q => q.op.partId ? Store.get("inventory", q.op.partId) : null;
  const oldPartOf = q => q.op.retired && q.op.retired.itemId ? Store.get("inventory", q.op.retired.itemId) : null;
  const saveOp = (q, patch, top) => Store.update("roadTo", q.id, Object.assign({op:Object.assign({}, q.op, patch)}, top || {}));
  function groups(){
    const map = new Map();
    all().forEach(q => { if (!map.has(q.op.id)) map.set(q.op.id, []); map.get(q.op.id).push(q); });
    return [...map].map(([id, quests]) => ({id, quests:quests.sort((a, b) => (a.op.order || 0) - (b.op.order || 0))}));
  }

  /* ---------- money, always read from the records ---------- */
  function costOf(q){
    const it = partOf(q);
    if (!it) return null;
    const p = globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : it.postage || null;
    const known = !it.costUnknown && it.purchasePrice != null;
    return {priceRsd:known ? rsd(it.purchasePrice, it.currency) : null, postageRsd:p ? rsd(p.amount, p.currency) : null, estimated:!!(p && p.status !== "CONFIRMED" && p.amount > 0)};
  }
  function saleOf(q){
    const id = q.op.retired && q.op.retired.itemId;
    return id ? Store.all("sales").find(s => s && s.inventoryItemId === id && saleStateResolved(s) === "COMPLETED" && saleDispositionResolved(s) !== "GIFT") || null : null;
  }
  function totals(quests){
    const t = {spentRsd:0, recoveredRsd:0, bought:0, unknownPrice:0, pendingPostage:0, done:0, count:quests.length};
    quests.forEach(q => {
      if (q.op.stage === "COMPLETED") t.done++;
      const c = costOf(q), s = saleOf(q);
      if (c){
        t.bought++;
        if (c.priceRsd == null) t.unknownPrice++; else t.spentRsd += c.priceRsd;
        if (c.postageRsd == null) t.pendingPostage++; else t.spentRsd += c.postageRsd;
      } else if (q.op.partId) t.unknownPrice++;
      if (s) t.recoveredRsd += rsd(s.buyerPrice, s.currency);
    });
    t.netRsd = t.spentRsd - t.recoveredRsd;
    return t;
  }

  /* ---------- a part set aside for an operation is not shop stock ---------- */
  const holder = id => all().find(q => q.op.partId === id) || null;
  const heldBy = (id, name) => fail(name + " belongs to " + holder(id).op.name + ".");
  if (typeof Actions.partAvailability === "function"){
    const base = Actions.partAvailability;
    Actions.partAvailability = function(item, type){
      const res = base.apply(this, arguments);
      if (!res || !res.ok || !item) return res;
      if (holder(item.id)) return heldBy(item.id, partName(item));
      if (item.costUnknown && (type === "rig" || type === "project") && all().some(q => q.op.retired && q.op.retired.itemId === item.id))
        return fail("Enter what " + partName(item) + " cost in Parts Vault first, or confirm it was free.");
      return res;
    };
  }
  if (typeof Actions.markInventorySold === "function"){
    const baseSell = Actions.markInventorySold;
    Actions.markInventorySold = function(id){ return holder(id) ? heldBy(id, partName(Store.get("inventory", id))) : baseSell.apply(this, arguments); };
  }

  /* ---------- buying ---------- */
  const usable = i => !!i && !GONE.includes(i.status) && i.status !== "IN_BUILD" && i.status !== "IN_RIG" && Actions.partAvailability(i, "operation", null).ok;
  function candidates(category){ return Store.all("inventory").filter(i => i && i.category === category && usable(i)); }

  /* Links an owned Vault part, or records the purchase once. The record id is fixed per quest, so a repeat or a
     second device can never create another one. `payer` OUTSIDE = War Chest does not pay for it. */
  function securePart(questId, opName, category, data){
    if (data.itemId){
      const it = Store.get("inventory", data.itemId);
      if (!it) return fail("That part is no longer in Parts Vault.");
      if (it.category !== category) return fail("That part is in another category.");
      if (!usable(it)) return fail(partName(it) + " is already in use.");
      const patch = {status:"PERSONAL"};
      if (!it.fundingSource || it.fundingSource === "RIG_BUDGET") patch.fundingSource = "PERSONAL";
      const res = Actions.updateInventory(it.id, patch);
      return !res || res.ok === false ? res || fail("The part could not be saved.") : {ok:true, itemId:it.id};
    }
    const id = questId + "-part", have = Store.get("inventory", id);
    if (have) return GONE.includes(have.status) ? fail(partName(have) + " is already sold.") : {ok:true, itemId:id};
    const price = amount(data.price), post = amount(data.postage), model = text(data.model);
    if (!model) return fail("Enter the exact model.");
    if (!(price > 0)) return fail("Enter the price you paid.");
    if (Number.isNaN(post)) return fail("Enter the postage as a number, or leave it empty.");
    const c = cur(data.currency);
    const record = {
      id, category, manufacturer:text(data.manufacturer), model, acquisitionKind:"PURCHASED", purchasePrice:price, currency:c,
      fundingSource:data.payer === "OUTSIDE" ? "CLIENT" : "PERSONAL", estimatedMarketValue:price, purchaseDate:text(data.date, 10) || todayISO(),
      status:"PERSONAL", condition:"UNTESTED", source:"OTHER", sourceDetail:opName, notes:"Bought for " + opName
    };
    if (data.peripheralType) record.peripheralType = data.peripheralType;
    if (post != null) record.postage = {amount:post, currency:c, status:"CONFIRMED"};
    const made = Actions.addInventory(record);
    return made && made.id === id ? {ok:true, itemId:id} : fail("The part could not be saved.");
  }

  function acquire(id, data){
    const q = get(id);
    if (!q) return fail("Quest not found.");
    if (locked()) return fail(locked());
    if (partOf(q)) return fail("The new part is already recorded.");
    const res = securePart(q.id, q.op.name, q.category, Object.assign({peripheralType:q.op.peripheralType}, data));
    if (!res.ok) return res;
    const it = Store.get("inventory", res.itemId);
    saveOp(q, {partId:res.itemId, target:partName(it), stage:data.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION"});
    return {ok:true, itemId:res.itemId};
  }

  function edit(id, data){
    const q = get(id);
    if (!q) return fail("Quest not found.");
    if (locked()) return fail(locked());
    const it = partOf(q), patch = {}, item = {};
    if ("budget" in data){
      const b = amount(data.budget);
      if (Number.isNaN(b)) return fail("Enter the budget as a number, or leave it empty.");
      patch.budgetRsd = b > 0 ? Math.round(b) : null;
    }
    if ("target" in data && !it) patch.target = text(data.target);
    if (data.specs) patch.specs = (q.op.specs || []).map(s => s.id in data.specs ? Object.assign({}, s, {value:text(data.specs[s.id], 60)}) : s);
    if (data.stage && data.stage !== q.op.stage){
      if (!(it ? BOUGHT : OPEN).includes(data.stage) || q.op.stage === "COMPLETED") return fail(data.stage === "COMPLETED" ? "Confirm the installation to complete this quest." : "That status does not fit this quest yet.");
      patch.stage = data.stage;
    }
    if (it){
      const c = costOf(q), now = globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : null;
      if ("price" in data){
        const p = amount(data.price);
        if (!(p > 0)) return fail("Enter the price you paid.");
        if (p !== Number(it.purchasePrice)) item.purchasePrice = p;
      }
      if ("postage" in data){
        const p = amount(data.postage), was = c.postageRsd == null ? null : Number(now.amount);
        if (Number.isNaN(p)) return fail("Enter the postage as a number, or leave it empty.");
        if (p !== was || (p != null && c.estimated)){
          if (now && now.shipmentId) return fail("This part came in a shared parcel. Change its postage in Parts Vault.");
          item.postage = p == null ? null : {amount:p, currency:now ? now.currency : cur(it.currency), status:"CONFIRMED"};
        }
      }
      if (Object.keys(item).length){
        const res = Actions.updateInventory(it.id, item);
        if (!res || res.ok === false) return res || fail("The part could not be saved.");
      }
    }
    saveOp(q, patch);
    return {ok:true};
  }

  /* ---------- the physical swap ---------- */
  function confirmInstall(id, data){
    const q = get(id);
    data = data || {};
    if (!q) return fail("Quest not found.");
    if (locked()) return fail(locked());
    if (q.op.stage === "COMPLETED") return {ok:true, already:true};
    const it = partOf(q);
    if (!it) return fail("Record the new part first.");
    if (q.op.stage !== "AWAITING_INSTALLATION") return fail("Mark the new part as arrived first.");
    const old = q.op.retired, retired = old && Object.assign({}, old);
    if (old && old.to === "BLOODWORKS"){
      const cost = amount(data.oldCost), oldId = q.id + "-old";
      if (Number.isNaN(cost)) return fail("Enter the old part's cost as a number, or leave it empty.");
      if (!Store.get("inventory", oldId)){
        const made = Actions.addInventory({
          id:oldId, category:q.category, manufacturer:old.manufacturer || "", model:old.model || "", acquisitionKind:"OWNED",
          purchasePrice:cost, costUnknown:cost == null, currency:"RSD", fundingSource:"PERSONAL", estimatedMarketValue:0, purchaseDate:todayISO(),
          status:"IN_STORAGE", condition:data.condition === "WORKING" ? "WORKING" : "UNTESTED", source:"OTHER", sourceDetail:q.op.name, notes:"Taken out during " + q.op.name
        });
        if (!made || made.id !== oldId) return fail("The old part could not be saved.");
      }
      retired.itemId = oldId;
    }
    saveOp(q, {stage:"COMPLETED", installedAt:nowISO(), retired:retired || null});
    Timeline.log("INVENTORY_STATUS", partName(it) + " installed", q.op.name + " · " + q.name, todayISO(), "inventory", it.id);
    return {ok:true};
  }
  function undoInstall(id){
    const q = get(id);
    if (!q || q.op.stage !== "COMPLETED") return fail("This quest is not completed.");
    if (locked()) return fail(locked());
    const old = q.op.retired;
    if (old && old.transferredAt) return fail(oldName(q) + " was already handed to GOODWILL.");
    const item = oldPartOf(q);
    if (item){
      if (item.status !== "IN_STORAGE" || !Actions.partAvailability(item, "operation", null).ok || Store.all("sales").some(s => s && s.inventoryItemId === item.id))
        return fail(partName(item) + " is already in use or sold.");
      const res = Actions.removeInventory(item.id);
      if (res && res.ok === false) return res;
    }
    saveOp(q, {stage:"AWAITING_INSTALLATION", installedAt:null, retired:old ? Object.assign({}, old, {itemId:null}) : null});
    return {ok:true};
  }
  function confirmTransfer(id){
    const q = get(id), old = q && q.op.retired;
    if (!old || old.to !== "GOODWILL") return fail("Nothing here goes to GOODWILL.");
    if (locked()) return fail(locked());
    if (q.op.stage !== "COMPLETED") return fail("Install the new part first.");
    if (old.transferredAt) return {ok:true, already:true};
    saveOp(q, {retired:Object.assign({}, old, {transferredAt:nowISO()})});
    return {ok:true};
  }

  /* ---------- loading an operation file ---------- */
  function readFile(raw){
    if (!raw || raw.format !== FORMAT || !/^[a-z0-9-]{2,40}$/.test(raw.id || "") || !text(raw.name) || !Array.isArray(raw.quests) || !raw.quests.length || raw.quests.length > 12) return fail("This is not an operation file.");
    const quests = [];
    for (const [i, x] of raw.quests.entries()){
      if (!x || !text(x.name) || !ROAD_TO_CATEGORIES.includes(x.category)) return fail("Quest " + (i + 1) + " in this file is incomplete.");
      const old = x.retired, buy = x.acquired;
      if (old && (!DEST[old.to] || !text(old.model))) return fail("Quest " + (i + 1) + " has an unknown destination for the old part.");
      if (buy && (!text(buy.model) || !(amount(buy.price) > 0) || Number.isNaN(amount(buy.postage)))) return fail("Quest " + (i + 1) + " needs the model and price of the bought part.");
      quests.push({
        id:"op-" + raw.id + "-" + (i + 1), name:text(x.name, 60), category:x.category, buy:buy || null,
        op:{
          id:raw.id, name:text(raw.name, 60), subtitle:text(raw.subtitle, 80), order:i + 1, objective:text(x.objective, 80), icon:text(x.icon, 20) || x.category,
          peripheralType:text(x.peripheralType, 20) || null, current:text(x.current), target:text(x.target), budgetRsd:amount(x.budgetRsd) > 0 ? Math.round(amount(x.budgetRsd)) : null,
          specs:(Array.isArray(x.specs) ? x.specs : []).slice(0, 4).map((s, n) => ({id:"s" + (n + 1), label:text(s.label, 30), value:text(s.value, 60)})),
          stage:OPEN.includes(x.stage) ? x.stage : "PLANNED", partId:null, installedAt:null,
          retired:old ? {manufacturer:text(old.manufacturer), model:text(old.model), to:old.to, itemId:null, transferredAt:null} : null
        }
      });
    }
    return {ok:true, id:raw.id, name:text(raw.name, 60), quests};
  }
  /* Same model in the Vault: the number as its own word, and not a longer variant such as "5500 GT" or "5500X3D". */
  function matches(quest){
    const word = text(quest.buy.match || quest.buy.model).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("(^|[^a-z0-9])" + word + "(?![a-z0-9])(?!\\s*(gt|x3d|xt|x|g|ge|ti|super)\\b)", "i");
    const hits = Store.all("inventory").filter(i => i && i.category === quest.category && re.test(partName(i)));
    return {free:hits.filter(usable), busy:hits.filter(i => !usable(i))};
  }
  function plan(raw){
    const f = readFile(raw);
    if (!f.ok) return f;
    return Object.assign(f, {fresh:f.quests.filter(q => !Store.get("roadTo", q.id)).map(q => q.buy ? Object.assign(q, {found:matches(q)}) : q)});
  }
  /* choices[questId] = {itemId, payer}. Quests already in the ledger are left exactly as they are. */
  function load(raw, choices){
    const f = plan(raw);
    if (!f.ok) return f;
    if (locked()) return fail(locked());
    for (const q of f.fresh){
      const pick = (choices || {})[q.id] || {};
      if (q.buy){
        const res = securePart(q.id, q.op.name, q.category, {itemId:pick.itemId || null, payer:pick.payer, manufacturer:q.buy.manufacturer, model:q.buy.model, price:q.buy.price, currency:q.buy.currency, postage:q.buy.postage, date:q.buy.date, peripheralType:q.op.peripheralType});
        if (!res.ok) return res;
        q.op.partId = res.itemId;
        q.op.target = partName(Store.get("inventory", res.itemId));
        q.op.stage = q.buy.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION";
      }
      Store.insert("roadTo", {id:q.id, name:q.name, category:q.category, target:0, saved:0, status:STATUS, refType:"operation", targetSlot:null, history:[], op:q.op});
    }
    return {ok:true, added:f.fresh.length};
  }

  /* ---------- page ---------- */
  const svg = body => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + "</svg>";
  const ICON = {
    CPU:svg('<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 6V3m3 3V3m3 3V3M9 21v-3m3 3v-3m3 3v-3M6 9H3m3 3H3m3 3H3m18-6h-3m3 3h-3m3 3h-3"/>'),
    GPU:svg('<path d="M3 5v15M3 7h17a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H3"/><circle cx="9" cy="12" r="2.6"/><circle cx="16" cy="12" r="2.6"/><path d="M7 17v2h6v-2"/>'),
    MONITOR:svg('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4m-4 0h8"/>'),
    RAM:svg('<path d="M3 7h18v8H3zM6 15v3m4-3v3m4-3v3m4-3v3M7 10v2m5-2v2m5-2v2"/>'),
    OTHER:svg('<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"/>')
  };
  const icon = q => ICON[q.op.icon] || ICON[q.category] || ICON.OTHER;
  const rsdText = v => money(Math.round(v), "RSD");
  const unknown = t => '<em>' + t + "</em>";
  const field = (label, body, wide) => '<label' + (wide ? ' class="wide"' : "") + "><span>" + label + "</span>" + body + "</label>";
  const val = (k, d) => k in ui.draft ? ui.draft[k] : d == null ? "" : d;
  const input = (name, d, extra) => '<input name="' + name + '" value="' + attr(val(name, d)) + '" ' + (extra || "") + ">";
  const num = (name, d, ph) => input(name, d, 'type="number" min="0" step="any" inputmode="decimal" placeholder="' + (ph || "") + '"');
  const select = (name, d, opts) => '<select name="' + name + '">' + opts.map(o => '<option value="' + attr(o[0]) + '"' + (String(val(name, d)) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>";
  const PAYERS = [["PERSONAL", "War Chest"], ["OUTSIDE", "Not War Chest (already counted, or someone else paid)"]];
  const buttons = main => '<div class="op-acts"><button type="submit" class="btn btn-primary">' + main + '</button><button type="button" class="btn" data-op-act="cancel">Cancel</button></div>';

  function formHtml(q){
    const kind = ui.form.kind, it = partOf(q);
    let body = "";
    if (kind === "buy"){
      const own = candidates(q.category), fromVault = !!val("itemId", "");
      body = (own.length ? field("Part", select("itemId", "", [["", "New purchase"], ...own.map(i => [i.id, partName(i)])]), true) : "") +
        (fromVault ? "" : field("Exact model", input("model", q.op.target, 'maxlength="120"'), true) + field("Price paid", num("price")) + field("Currency", select("currency", "RSD", [["RSD", "RSD"], ["EUR", "EUR"]])) +
          field("Postage", num("postage", "", "Not known yet"), true) + field("Paid from", select("payer", "PERSONAL", PAYERS), true)) +
        field("Where is it?", select("arrived", "yes", [["yes", "I have it"], ["no", "On its way"]]), true) + buttons("Save");
    } else if (kind === "edit"){
      const p = it && globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : null, done = q.op.stage === "COMPLETED";
      body = (it ? field("Price paid (" + cur(it.currency) + ")", num("price", it.purchasePrice)) + field("Postage (" + (p ? p.currency : cur(it.currency)) + ")", num("postage", p ? p.amount : "", "Not known yet"))
                 : field("Exact model", input("target", q.op.target, 'maxlength="120" placeholder="Undecided"'), true)) +
        (q.op.specs || []).map(s => field(esc(s.label), input("spec:" + s.id, s.value, 'maxlength="60" placeholder="Undecided"'))).join("") +
        field("Budget (RSD)", num("budget", q.op.budgetRsd, "Undecided")) +
        (done ? "" : field("Status", select("stage", q.op.stage, (it ? BOUGHT : OPEN).map(s => [s, STAGE_LABEL[s]])))) + buttons("Save") +
        (done ? '<button type="button" class="op-undo" data-op-act="undo" data-op-id="' + attr(q.id) + '">Not installed after all? Undo</button>' : "");
    } else if (kind === "install"){
      const old = q.op.retired;
      body = "<p><b>" + esc(it ? partName(it) : q.op.target) + "</b> is installed and working." +
        (old ? " <b>" + esc(oldName(q)) + "</b> " + (old.to === "BLOODWORKS" ? "goes into Parts Vault." : "comes out and waits for GOODWILL.") : "") + "</p>" +
        (old && old.to === "BLOODWORKS" ? field("What it cost (RSD)", num("oldCost", "", "Unknown")) + field("Condition", select("condition", "WORKING", [["WORKING", "Working"], ["UNTESTED", "Untested"]])) : "") + buttons("Confirm");
    } else if (kind === "transfer") body = "<p><b>" + esc(oldName(q)) + "</b> has been handed to GOODWILL. Add it as a donation on the GOODWILL page yourself.</p>" + buttons("Confirm");
    return '<form class="op-form" data-op-form="' + kind + '" data-op-id="' + attr(q.id) + '">' + body + (ui.error ? '<p class="op-error" role="alert">' + esc(ui.error) + "</p>" : "") + "</form>";
  }

  function costHtml(q){
    const c = costOf(q);
    if (c){
      if (c.priceRsd == null) return unknown("Not known yet");
      return rsdText(c.priceRsd + (c.postageRsd || 0)) + (c.postageRsd == null ? unknown(" + postage pending") : c.postageRsd > 0 ? "<small> with postage" + (c.estimated ? " (estimate)" : "") + "</small>" : "");
    }
    return q.op.partId ? unknown("Part record missing") : null;
  }
  function oldHtml(q){
    const old = q.op.retired, done = q.op.stage === "COMPLETED", it = oldPartOf(q), sale = saleOf(q);
    if (old.to === "GOODWILL") return old.transferredAt ? "Handed to GOODWILL" : done ? "Waiting to go to GOODWILL" : "GOODWILL, after the swap";
    if (!done) return "BLOODWORKS, after the swap";
    if (sale) return "Sold for " + rsdText(rsd(sale.buyerPrice, sale.currency));
    if (!it) return "No longer in Parts Vault";
    const rig = it.assignedRigId && Store.get("rigs", it.assignedRigId);
    return rig ? "In " + esc(rig.variantName && rig.variantName !== "MAIN" ? rig.variantName : rig.family || rig.name || "a rig") : GONE.includes(it.status) ? "Sold" : "In Parts Vault";
  }
  function questHtml(q){
    const o = q.op, step = STAGES.indexOf(o.stage), it = partOf(q), cost = costHtml(q), open = ui.form && ui.form.id === q.id;
    const row = (k, v) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>";
    const main = !it && o.stage !== "COMPLETED" ? ["buy", "I bought it"] : o.stage === "ACQUIRED" ? ["arrived", "It arrived"] : o.stage === "AWAITING_INSTALLATION" ? ["install", o.retired ? "Confirm swap" : "Confirm installation"] :
      o.retired && o.retired.to === "GOODWILL" && !o.retired.transferredAt ? ["transfer", "Confirm transfer"] : null;
    return '<article class="op-quest is-' + o.stage.toLowerCase().replace(/_/g, "-") + '" data-op-quest="' + attr(q.id) + '"><header><i class="op-icon">' + icon(q) + '</i><div><span>Side quest ' + (ROMAN[o.order] || o.order) + "</span><h3>" + esc(q.name) + '</h3></div><b class="op-stage">' + STAGE_LABEL[o.stage] + "</b></header>" +
      '<div class="op-steps" role="img" aria-label="' + attr(STAGE_LABEL[o.stage]) + '">' + STAGES.map((_, i) => "<i" + (i <= step ? ' class="on"' : "") + "></i>").join("") + "</div>" +
      "<dl>" + (o.objective ? row("Goal", esc(o.objective)) : "") + (o.current ? row("Now", esc(o.current)) : "") + row(it ? "New" : "Target", o.target ? esc(o.target) : unknown("Undecided")) +
        (o.specs || []).map(s => row(esc(s.label), s.value ? esc(s.value) : unknown("Undecided"))).join("") +
        (cost ? row("Cost", cost) : row("Budget", o.budgetRsd ? rsdText(o.budgetRsd) : unknown("Undecided"))) + (o.retired ? row("Old part", oldHtml(q)) : "") + "</dl>" +
      (open ? formHtml(q) : '<div class="op-acts">' + (main ? '<button type="button" class="btn btn-primary" data-op-act="' + main[0] + '" data-op-id="' + attr(q.id) + '">' + main[1] + "</button>" : "") + '<button type="button" class="btn" data-op-act="edit" data-op-id="' + attr(q.id) + '">Edit</button></div>') + "</article>";
  }
  function groupHtml(g){
    const t = totals(g.quests), o = g.quests[0].op, partial = t.unknownPrice || t.pendingPostage;
    const fig = (k, v, c) => '<div class="' + (c || "") + '"><span>' + k + "</span><b>" + v + "</b></div>";
    const spent = t.bought && t.unknownPrice < t.bought ? rsdText(t.spentRsd) : t.unknownPrice ? "Unknown" : rsdText(0);
    return '<section class="op-card" data-operation="' + attr(g.id) + '" aria-label="' + attr(o.name) + '"><div class="op-head"><div class="op-title"><h2>' + esc(o.name) + "</h2>" + (o.subtitle ? "<p>" + esc(o.subtitle) + "</p>" : "") + "</div>" +
      '<div class="op-figs">' + fig("Completed", t.done + " of " + t.count) + fig("Spent", spent) + fig("Recovered", rsdText(t.recoveredRsd), t.recoveredRsd > 0 ? "good" : "") + fig("Net cost", t.bought && t.unknownPrice === t.bought ? "Unknown" : rsdText(t.netRsd)) + "</div></div>" +
      '<div class="op-progress" role="progressbar" aria-label="Quests completed" aria-valuemin="0" aria-valuemax="' + t.count + '" aria-valuenow="' + t.done + '"><i style="width:' + (t.done / t.count * 100).toFixed(1) + '%"></i></div>' +
      (partial ? '<p class="op-note">' + (t.unknownPrice ? "Some prices" : "Postage") + " not known yet, so the totals will change.</p>" : "") +
      '<div class="op-grid">' + g.quests.map(questHtml).join("") + "</div></section>";
  }
  function previewHtml(){
    const p = ui.preview, f = plan(p.raw);
    if (!f.ok) return '<section class="op-card" data-op-preview><p class="op-error" role="alert">' + esc(p.error || f.error) + '</p><div class="op-acts"><button type="button" class="btn" data-op-act="close-preview">Close</button></div></section>';
    const rows = f.fresh.map(q => {
      if (!q.buy) return "<li><b>" + esc(q.name) + "</b> · " + STAGE_LABEL[q.op.stage] + "</li>";
      const m = q.found, name = ((q.buy.manufacturer || "") + " " + q.buy.model).trim();
      return "<li><b>" + esc(q.name) + "</b> · " + STAGE_LABEL[q.buy.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION"] + '<div class="op-form">' +
        field(m.free.length ? "Already in Parts Vault" : "Not in Parts Vault yet", select("item:" + q.id, m.free.length ? m.free[0].id : "", [...m.free.map(i => [i.id, "Use " + partName(i) + " · " + (i.costUnknown ? "cost unknown" : money(i.purchasePrice, i.currency))]), ["", "Add " + name + " · " + money(Number(q.buy.price), cur(q.buy.currency))]]), true) +
        (val("item:" + q.id, m.free.length ? m.free[0].id : "") ? "" : field("Paid from", select("payer:" + q.id, "PERSONAL", PAYERS), true)) + "</div>" +
        (m.busy.length ? '<p class="op-note">Also in Parts Vault but in use or sold: ' + m.busy.map(i => esc(partName(i))).join(", ") + ".</p>" : "") + "</li>";
    }).join("");
    return '<section class="op-card" data-op-preview><form data-op-load><div class="op-head"><div class="op-title"><h2>' + esc(f.name) + "</h2><p>" + (f.fresh.length ? "Adds " + f.fresh.length + " side quests. A backup file is saved first." : "Already loaded. Nothing will change.") + "</p></div></div>" +
      (rows ? '<ul class="op-list">' + rows + "</ul>" : "") + (p.error ? '<p class="op-error" role="alert">' + esc(p.error) + "</p>" : "") +
      '<div class="op-acts">' + (f.fresh.length ? '<button type="submit" class="btn btn-primary">Back up and add</button>' : "") + '<button type="button" class="btn" data-op-act="close-preview">' + (f.fresh.length ? "Cancel" : "Close") + "</button></div></form></section>";
  }

  const ANCHORS = ['<div class="pn-rt-list-head"', '<div class="panel pn-rt-empty"', '<details class="pn-roadto-closed"'];
  const baseRender = route.render;
  route.render = function(){
    let html = String(baseRender.apply(this, arguments));
    if (typeof RoadToUI !== "undefined" && RoadToUI.focusId && roadToGoal(RoadToUI.focusId)) return html;
    html = html.replace("<h2>New hardware goal</h2>", m => m + '<button type="button" class="btn op-load" data-op-act="load">Load an operation file</button>');
    const cards = (ui.preview ? previewHtml() : "") + groups().map(groupHtml).join("");
    if (!cards) return html;
    const at = ANCHORS.map(a => html.indexOf(a)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    const cut = at === undefined ? html.lastIndexOf("</div>") : at;
    return html.slice(0, cut) + cards + html.slice(cut);
  };

  const C = ".content.pn-rt-page .op-card";
  const style = document.createElement("style");
  style.id = "pn-road-to-operation-v1";
  style.textContent = `
    ${C}{--op-acc:#ffad6f;padding:24px clamp(18px,1.6vw,30px) 26px;border:1px solid #49303a;border-radius:18px;background:radial-gradient(70% 130% at 0 0,rgba(255,150,90,.10),transparent 60%),#181320;color:#f4f0f8}
    ${C} :is(h2,h3,p,dl,dd,ul){margin:0;padding:0}
    ${C} .op-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:18px 40px}
    ${C} h2{font:700 28px/1.1 Oswald,sans-serif!important;letter-spacing:.04em!important;color:#fff8f3!important}
    ${C} .op-title p{margin-top:6px;font-size:14px;color:#b5a9bd}
    ${C} .op-figs{display:flex;flex-wrap:wrap;gap:14px 40px}
    ${C} .op-figs span{display:block;font-size:13px;color:#b5a9bd}
    ${C} .op-figs b{display:block;margin-top:3px;font-size:21px!important;font-weight:600;font-variant-numeric:tabular-nums;white-space:nowrap}
    ${C} .op-figs .good b{color:#79e4b1}
    ${C} .op-progress{height:7px;margin-top:20px;border-radius:999px;background:rgba(255,255,255,.07);overflow:hidden}
    ${C} .op-progress i{display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,#e87a44,#ffc27c)}
    ${C} .op-note{margin-top:10px;font-size:13px;color:#b5a9bd}
    ${C} .op-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:16px;margin-top:20px}
    ${C} .op-quest{--st:#9b92a6;display:flex;flex-direction:column;min-width:0;padding:20px;border:1px solid rgba(255,255,255,.09);border-radius:14px;background:#120e18}
    ${C} .op-quest.is-hunting{--st:#7fb7ff}${C} .op-quest.is-acquired{--st:#f2c94c}${C} .op-quest.is-awaiting-installation{--st:#ffac69}${C} .op-quest.is-completed{--st:#3ecf7e}
    ${C} .op-quest header{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px}
    ${C} .op-quest header>div{flex:1;min-width:120px}
    ${C} .op-icon{display:grid;place-items:center;flex:none;width:46px;height:46px;border:1px solid color-mix(in srgb,var(--st) 45%,transparent);border-radius:12px;background:color-mix(in srgb,var(--st) 12%,transparent);color:var(--st)}
    ${C} .op-icon svg{width:26px;height:26px}
    ${C} .op-quest header span{font-size:13px;color:#b5a9bd}
    ${C} h3{margin-top:2px;font-size:21px!important;font-weight:600;line-height:1.2;color:#fff8f3;overflow-wrap:anywhere}
    ${C} .op-stage{font-size:13.5px!important;font-weight:600;color:var(--st)}
    ${C} .op-steps{display:flex;gap:5px;margin:18px 0 8px}
    ${C} .op-steps i{flex:1;height:5px;border-radius:9px;background:rgba(255,255,255,.09)}${C} .op-steps i.on{background:var(--st)}
    ${C} dl>div{display:flex;gap:16px;padding:9px 0;border-top:1px solid rgba(255,255,255,.055);font-size:14.5px;line-height:1.4}
    ${C} dl>div:first-child{border-top:0}
    ${C} dt{flex:none;width:86px;color:#b5a9bd}${C} dd{flex:1;min-width:0;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
    ${C} dd small{font-size:13px;color:#b5a9bd}${C} em{font-style:normal;color:#9b92a6}
    ${C} .op-acts{display:flex;flex-wrap:wrap;gap:10px;margin-top:auto;padding-top:16px}
    ${C} .op-acts .btn{min-height:38px;padding:0 16px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:9px!important;background:rgba(255,255,255,.04)!important;color:#f4f0f8!important;font-size:14px!important;font-weight:600!important;box-shadow:none!important;clip-path:none!important}
    ${C} .op-acts .btn-primary{border-color:#ffc08d!important;background:#ffac69!important;color:#241612!important}
    ${C} .op-acts .btn:hover{border-color:#ffca96!important}
    ${C} .op-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px;padding-top:14px;border-top:1px solid rgba(255,255,255,.09)}
    ${C} .op-form>:is(.wide,p,.op-acts,.op-undo){grid-column:1/-1}${C} .op-form .op-acts{padding-top:4px}
    ${C} .op-form label{min-width:0}${C} .op-form label span{display:block;margin-bottom:5px;font-size:13px;color:#b5a9bd}
    ${C} .op-form :is(input,select){width:100%}${C} .op-form p{font-size:14.5px;line-height:1.5}
    ${C} .op-form .op-error,${C} .op-error{font-size:14px;color:#ff7d7d}
    ${C} .op-undo{justify-self:start;padding:4px 0;border:0;background:none;color:#b5a9bd;font-size:13px;text-decoration:underline;cursor:pointer}
    ${C} .op-list{display:grid;gap:14px;margin-top:18px;list-style:none;font-size:15px}${C} .op-list .op-form{max-width:640px}
    .content.pn-rt-page .op-load{margin:10px 20px 4px}
    @media(max-width:600px){${C}{padding:18px 14px}${C} .op-quest{padding:16px 14px}${C} .op-figs{gap:12px 26px}${C} .op-figs b{font-size:18px!important}}`;
  document.head.appendChild(style);

  /* ---------- behaviour ---------- */
  const close = () => { ui.form = null; ui.draft = {}; ui.error = ""; };
  const FORMS = "[data-op-form],[data-op-load]";
  const capture = f => { Array.from(f.elements).forEach(e => { if (e.name) ui.draft[e.name] = e.value; }); return ui.draft; };
  document.addEventListener("input", e => { const f = e.target.closest && e.target.closest(FORMS); if (f) capture(f); });
  document.addEventListener("change", e => {
    const f = e.target.closest && e.target.closest(FORMS);
    if (!f) return;
    capture(f);
    if (/^item/.test(e.target.name || "")) render();
  });
  const show = sel => { const el = document.querySelector(sel); if (el && el.scrollIntoView) el.scrollIntoView({block:"center"}); };
  function pickFile(){
    const i = document.createElement("input");
    i.type = "file"; i.accept = ".json,application/json"; i.setAttribute("data-op-file", ""); i.hidden = true;
    i.addEventListener("change", async () => {
      const file = i.files && i.files[0];
      i.remove();
      if (!file) return;
      close();
      try { ui.preview = {raw:JSON.parse(await file.text()), error:""}; } catch (_e) { ui.preview = {raw:null, error:"This file could not be read."}; }
      if (typeof RoadToUI !== "undefined") RoadToUI.newQuestOpen = false;
      render();
      show("[data-op-preview]");
    });
    document.body.appendChild(i);
    i.click();
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-op-act]");
    if (!b) return;
    e.preventDefault();
    const act = b.getAttribute("data-op-act"), id = b.getAttribute("data-op-id");
    if (act === "load") return pickFile();
    if (act === "close-preview"){ ui.preview = null; close(); }
    else if (act === "cancel") close();
    else if (act === "arrived"){ const r = edit(id, {stage:"AWAITING_INSTALLATION"}); if (!r.ok){ close(); ui.form = {id, kind:"edit"}; ui.error = r.error; } }
    else if (act === "undo"){ const r = undoInstall(id); if (r.ok) close(); else ui.error = r.error; }
    else { ui.preview = null; close(); ui.form = {id, kind:act}; }
    render();
  });
  document.addEventListener("submit", e => {
    const f = e.target.closest && e.target.closest(FORMS);
    if (!f) return;
    e.preventDefault();
    const d = capture(f), id = f.getAttribute("data-op-id");
    if (f.matches("[data-op-load]")){
      if (locked()) ui.preview.error = locked();
      else {
        exportBackup();
        const picks = {};
        Object.keys(d).forEach(k => { const m = k.match(/^(item|payer):(.+)$/); if (m) (picks[m[2]] = picks[m[2]] || {})[m[1] === "item" ? "itemId" : "payer"] = d[k]; });
        const r = load(ui.preview.raw, picks);
        if (r.ok){ ui.preview = null; close(); } else ui.preview.error = r.error;
      }
      render();
      return void show(ui.preview ? "[data-op-preview]" : "[data-operation]");
    }
    let r;
    const kind = f.getAttribute("data-op-form");
    if (kind === "buy") r = acquire(id, Object.assign({}, d, {arrived:d.arrived !== "no"}));
    else if (kind === "install") r = confirmInstall(id, d);
    else if (kind === "transfer") r = confirmTransfer(id);
    else {
      const specs = {}, data = {};
      Object.keys(d).forEach(k => { if (k.startsWith("spec:")) specs[k.slice(5)] = d[k]; else data[k] = d[k]; });
      r = edit(id, Object.assign(data, {specs}));
    }
    if (r.ok) close(); else ui.error = r.error;
    render();
  });

  const offer = (raw, error) => { close(); ui.preview = {raw, error:error || ""}; if (state.route === "roadto") render(); };
  globalThis.PN_OPERATION = Object.freeze({offer, STAGES, all, get, groups, totals, costOf, plan, load, acquire, edit, confirmInstall, undoInstall, confirmTransfer, groupHtml});
})();

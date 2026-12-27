"use strict";
/* ROAD TO operations: a personal computer upgraded step by step, as a group of side quests.
   Each quest is one `roadTo` record with status "OPERATION" and an `op` object, so savings goals, MY RIG and
   the primary goal never pick it up, while sync, merge and backup already cover it.
   Money is never stored here. The new part is a Parts Vault record (`op.partId`) and its price and postage are
   read from it; money back is read from the sale of the old part (`op.retired.itemId`). Unknown stays unknown.
   Bought is not installed: only confirmInstall completes a quest and moves the old part, and only
   confirmTransfer marks an old part as handed to GOODWILL. GOODWILL records are never written from here.
   Every quest opens in the normal ROAD TO goal page with the same options (owner, 2026-12-26): roadToGoal hands
   that page a view of the record with a normal status, and the page's own buttons write to the record. Secured is
   only what the owner added by hand, never the price of a bought part. No target price shows as Undecided, never 0.
   Every value on a quest can be clicked and changed where it stands.
   Finish quest (owner, 2026-12-26) is on every ROAD TO quest, normal goals too: it ends the quest, moves no money
   and can be reopened. A quest whose part is bought finishes through the install confirmation, so nothing is
   marked installed or moved by accident. New goal can place a quest inside an operation.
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
  const POT = globalThis.PN_ROAD_BUDGET;
  const ui = {into:"", form:null, draft:{}, error:"", preview:null};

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
    return it ? POT.itemCost(it) : null;
  }
  function saleOf(q){
    const id = q.op.retired && q.op.retired.itemId;
    return id ? Store.all("sales").find(s => s && s.inventoryItemId === id && saleStateResolved(s) === "COMPLETED" && saleDispositionResolved(s) !== "GIFT") || null : null;
  }
  function totals(quests){
    const t = {spentRsd:0, recoveredRsd:0, bought:0, unknownPrice:0, pendingPostage:0, done:0, count:0};
    quests.forEach(q => {
      if (q.op.stage === "COMPLETED") t.done++;
      if (q.op.stage === "COMPLETED" || !q.op.archived) t.count++;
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

  /* ---------- the same goal page as every other goal ---------- */
  const targetOf = q => Number(q.target) || Number(q.op.budgetRsd) || 0;
  const statusOf = q => q.op.stage === "COMPLETED" ? "PURCHASED" : q.op.archived ? "ARCHIVED" : q.op.paused ? "PAUSED" : "ACTIVE";
  /* A quest paid from the pot shows what the pot paid; otherwise only what the owner put on it. */
  const view = q => Object.assign({}, q, {status:statusOf(q), target:q.paid ? POT.cost(q) : targetOf(q), initialTarget:q.paid ? POT.cost(q) : q.initialTarget, saved:q.paid ? POT.drawn(q) : q.saved});
  const isOp = g => !!g && !!g.op && g.refType === "operation";
  const baseGoal = roadToGoal, baseChip = roadToStatusChip;
  roadToGoal = function(id){ const g = baseGoal(id); return isOp(g) ? view(g) : g; };
  roadToStatusChip = function(g){
    if (!isOp(g)) return g && g.finishedAt && g.status === "PURCHASED" && !g.purchase ? '<span class="chip chip-green">Finished</span>' : baseChip.apply(this, arguments);
    return '<span class="chip op-chip is-' + g.op.stage.toLowerCase().replace(/_/g, "-") + '">' + STAGE_LABEL[g.op.stage] + "</span>" + (g.status === "PAUSED" ? '<span class="chip">Paused</span>' : g.status === "ARCHIVED" ? '<span class="chip">Archived</span>' : "");
  };
  const basePrimary = RoadTo.primary;
  RoadTo.primary = function(){
    const q = all().find(x => x.primary && ["ACTIVE", "PAUSED"].includes(statusOf(x)));
    return q ? view(q) : basePrimary.apply(this, arguments);
  };
  const baseCreate = RoadTo.create;
  RoadTo.create = function(input){
    const g0 = ui.creating && ui.into && groups().find(x => x.id === ui.into);
    if (g0) return addQuest(g0, input || {});
    const held = all().find(x => x.primary), g = baseCreate.apply(this, arguments);
    return held && g && g.primary ? Store.update("roadTo", g.id, {primary:false}) : g;
  };
  [["togglePause", q => saveOp(q, {paused:!q.op.paused})], ["archive", q => { saveOp(q, {archived:true, paused:false}, {primary:false}); POT.release(q.id); }],
   ["markPurchased", () => fail("Record the purchase on the quest.")], ["completePurchase", () => fail("Record the purchase on the quest.")]].forEach(([k, own]) => {
    const base = RoadTo[k];
    RoadTo[k] = function(id){ const q = get(id); return q ? own(q) : base.apply(this, arguments); };
  });
  const baseSubmit = RoadTo.submitCreate;
  RoadTo.submitCreate = function(){
    ui.creating = true;
    try { const res = baseSubmit.apply(this, arguments); if (res && res.ok) ui.into = ""; return res; } finally { ui.creating = false; }
  };
  function addQuest(g, input){
    const first = g.quests[0].op, name = text(input.name, 60), order = g.quests.reduce((n, q) => Math.max(n, q.op.order || 0), 0) + 1;
    return Store.insert("roadTo", {
      id:"op-" + g.id + "-" + (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())), name, category:input.category || "OTHER", target:Math.round(Number(input.target) || 0), saved:0, status:STATUS, refType:"operation", targetSlot:null, history:[],
      op:{id:g.id, name:first.name, subtitle:first.subtitle, order, objective:"", icon:input.category || "OTHER", peripheralType:null, current:"", target:name, budgetRsd:null, specs:[], stage:"PLANNED", partId:null, installedAt:null, retired:null}
    });
  }
  /* Ends a quest without touching money or parts. `needs` = the bought part has to be confirmed as installed instead. */
  function finish(id){
    if (locked()) return fail(locked());
    const q = get(id), g = baseGoal(id);
    if (!g) return fail("Quest not found.");
    if (!q){
      if (!["ACTIVE", "PAUSED"].includes(g.status)) return {ok:true, already:true};
      Store.update("roadTo", id, {status:"PURCHASED", finishedAt:nowISO(), primary:false});
      POT.release(id);
      return {ok:true};
    }
    if (q.op.stage === "COMPLETED") return {ok:true, already:true};
    if (partOf(q)) return Object.assign(fail("Confirm the installation to finish this quest."), {needs:"install"});
    saveOp(q, {stage:"COMPLETED", finishedAt:nowISO(), before:q.op.stage, paused:false, archived:false}, {primary:false});
    POT.release(id);
    return {ok:true};
  }
  function reopen(id){
    if (locked()) return fail(locked());
    const g = baseGoal(id);
    if (get(id)) return undoInstall(id);
    if (!g || !g.finishedAt || g.status !== "PURCHASED") return fail("This quest was not finished.");
    Store.update("roadTo", id, {status:"ACTIVE", finishedAt:null});
    POT.takeBack(id);
    return {ok:true};
  }
  function restore(id){ const q = get(id); if (!q || !q.op.archived) return fail("This quest is not archived."); saveOp(q, {archived:false}); if (q.op.stage !== "COMPLETED" && !q.paid) POT.takeBack(id); return {ok:true}; }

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

  /* ROAD TO pays for its own parts: the money never comes from War Chest or RIG BUDGET (owner's hard rule, 2026-12-26).
     Links an owned Vault part, or records the purchase once. The record id is fixed per quest, so a repeat or a
     second device can never create another one. `keepPayer` links a part without touching past money. */
  function securePart(questId, opName, category, data){
    if (data.itemId){
      const it = Store.get("inventory", data.itemId);
      if (!it) return fail("That part is no longer in Parts Vault.");
      if (it.category !== category) return fail("That part is in another category.");
      if (!usable(it)) return fail(partName(it) + " is already in use.");
      const patch = {status:"PERSONAL"};
      if (!data.keepPayer) patch.fundingSource = "ROAD_TO";
      else if (!it.fundingSource || it.fundingSource === "RIG_BUDGET") patch.fundingSource = "PERSONAL";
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
      fundingSource:"ROAD_TO", estimatedMarketValue:price, purchaseDate:text(data.date, 10) || todayISO(),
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
    if (q.op.stage === "COMPLETED") return fail("Reopen this quest first.");
    if (partOf(q)) return fail("The new part is already recorded.");
    if (data.pay === "") return fail("Choose who paid.");
    const res = securePart(q.id, q.op.name, q.category, Object.assign({peripheralType:q.op.peripheralType}, data));
    if (!res.ok) return res;
    const it = Store.get("inventory", res.itemId);
    saveOp(q, {partId:res.itemId, target:partName(it), stage:data.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION"});
    if (data.pay === "BUDGET") POT.pay(id);
    return {ok:true, itemId:res.itemId};
  }

  /* Parts from before the rule may still be charged to War Chest; the owner can move them over, never back. */
  const payerOf = (q, it) => !["ROAD_TO", "CLIENT", "GOODWILL"].includes(it.fundingSource) ? "WAR_CHEST" : q.paid ? "BUDGET" : "OUTSIDE";
  const SALE_TO = [["", "Undecided"], ["ROAD_TO", "ROAD TO budget"], ["FLIPS", "Flips (War Chest)"]];
  const typeOf = q => q.op.peripheralType === "MONITOR" ? "MONITOR" : q.category;
  function rename(id, name){
    if (locked()) return fail(locked());
    if (!text(name, 60)) return fail("Give the quest a name.");
    if (!baseGoal(id)) return fail("Quest not found.");
    Store.update("roadTo", id, {name:text(name, 60)});
    return {ok:true};
  }
  function edit(id, data){
    const q = get(id);
    if (!q) return fail("Quest not found.");
    if (locked()) return fail(locked());
    const it = partOf(q), patch = {}, item = {}, top = {};
    let settle = "";
    if ("budget" in data){
      const b = amount(data.budget);
      if (Number.isNaN(b)) return fail("Enter the budget as a number, or leave it empty.");
      patch.budgetRsd = null;
      top.target = b > 0 ? Math.round(b) : 0;
    }
    if ("target" in data){
      const name = text(data.target);
      if (it && !name) return fail("Enter the exact model.");
      if (it && name !== partName(it)){
        const maker = text(it.manufacturer), keep = maker && name.toLowerCase().startsWith(maker.toLowerCase() + " ");
        item.manufacturer = keep ? maker : "";
        item.model = keep ? name.slice(maker.length).trim() : name;
      }
      patch.target = name;
    }
    if ("objective" in data) patch.objective = text(data.objective, 80);
    if ("type" in data && data.type !== typeOf(q)){
      if (it) return fail("The part is already bought, so its type stays.");
      if (data.type !== "MONITOR" && !ROAD_TO_CATEGORIES.includes(data.type)) return fail("Choose a type.");
      top.category = data.type === "MONITOR" ? "OTHER" : data.type;
      patch.icon = data.type;
      patch.peripheralType = data.type === "MONITOR" ? "MONITOR" : null;
    }
    if ("name" in data){
      if (!text(data.name, 60)) return fail("Give the quest a name.");
      top.name = text(data.name, 60);
    }
    if (q.op.stage !== "COMPLETED" && ("current" in data || "oldTo" in data)){
      const now = "current" in data ? text(data.current) : q.op.current, to = "oldTo" in data ? data.oldTo : q.op.retired && now ? q.op.retired.to : "";
      if (to && !DEST[to]) return fail("Choose where the old part goes.");
      if (to && !now) return fail("Enter the part being replaced.");
      patch.current = now;
      patch.retired = !to ? null : q.op.retired && now === q.op.current ? Object.assign({}, q.op.retired, {to}) : {manufacturer:"", model:now, to, itemId:null, transferredAt:null};
    }
    if (data.specs) patch.specs = (q.op.specs || []).map(s => s.id in data.specs ? Object.assign({}, s, {value:text(data.specs[s.id], 60)}) : s);
    if (data.labels){
      if (Object.values(data.labels).some(v => !text(v, 30))) return fail("Give this detail a name.");
      patch.specs = (patch.specs || q.op.specs || []).map(s => s.id in data.labels ? Object.assign({}, s, {label:text(data.labels[s.id], 30)}) : s);
    }
    if ("newLabel" in data){
      const have = patch.specs || q.op.specs || [];
      if (!text(data.newLabel, 30)) return fail("Give this detail a name.");
      if (have.length >= 8) return fail("A quest can have 8 details at most.");
      patch.specs = have.concat({id:"s" + (have.reduce((n, s) => Math.max(n, Number(String(s.id).slice(1)) || 0), 0) + 1), label:text(data.newLabel, 30), value:text(data.newValue, 60)});
    }
    if (data.dropSpec) patch.specs = (patch.specs || q.op.specs || []).filter(s => s.id !== data.dropSpec);
    if (data.stage && data.stage !== q.op.stage){
      if (!(it ? BOUGHT : OPEN).includes(data.stage) || q.op.stage === "COMPLETED") return fail(data.stage === "COMPLETED" ? "Confirm the installation to complete this quest." : "That status does not fit this quest yet.");
      patch.stage = data.stage;
    }
    if (it){
      const c = costOf(q), now = globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : null;
      if ("price" in data){
        const p = amount(data.price);
        if (!(p > 0) && !(p == null && it.costUnknown)) return fail("A bought part needs its price.");
        if (p != null && (it.costUnknown || p !== Number(it.purchasePrice))) Object.assign(item, {purchasePrice:p, costUnknown:false});
      }
      if ("payer" in data){
        const now = payerOf(q, it);
        if (!["BUDGET", "OUTSIDE"].includes(data.payer) && data.payer !== now) return fail("ROAD TO quests are never paid with flip money.");
        if (now === "WAR_CHEST" && data.payer !== now) item.fundingSource = "ROAD_TO";
        settle = data.payer;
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
    if ("saleTo" in data){
      if (!SALE_TO.some(x => x[0] === data.saleTo)) return fail("Choose where the money goes.");
      const old = oldPartOf(q);
      if (old){
        const res = Actions.updateInventory(old.id, {fundingSource:data.saleTo === "ROAD_TO" ? "ROAD_TO" : "PERSONAL"});
        if (!res || res.ok === false) return res || fail("The old part could not be saved.");
      }
      patch.saleTo = data.saleTo || null;
    }
    saveOp(q, patch, top);
    /* Choosing ROAD TO after the sale is the owner adding that money. Before the sale it only marks where it belongs. */
    if (data.saleTo === "ROAD_TO"){ const s = saleOf(get(id)); if (s) POT.take(s.id); }
    if (settle === "BUDGET") POT.pay(id); else if (settle === "OUTSIDE") POT.unpay(id);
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
    if (q.op.stage !== "AWAITING_INSTALLATION" && !data.arrived) return fail("Mark the new part as arrived first.");
    const old = q.op.retired, retired = old && Object.assign({}, old);
    if (old && old.to === "BLOODWORKS"){
      const cost = amount(data.oldCost), oldId = q.id + "-old";
      if (Number.isNaN(cost)) return fail("Enter the old part's cost as a number, or leave it empty.");
      if (!Store.get("inventory", oldId)){
        const made = Actions.addInventory({
          id:oldId, category:q.category, manufacturer:old.manufacturer || "", model:old.model || "", acquisitionKind:"OWNED",
          purchasePrice:cost, costUnknown:cost == null, currency:"RSD", fundingSource:q.op.saleTo === "ROAD_TO" ? "ROAD_TO" : "PERSONAL", estimatedMarketValue:0, purchaseDate:todayISO(),
          status:"IN_STORAGE", condition:data.condition === "WORKING" ? "WORKING" : "UNTESTED", source:"OTHER", sourceDetail:q.op.name, notes:"Taken out during " + q.op.name
        });
        if (!made || made.id !== oldId) return fail("The old part could not be saved.");
      }
      retired.itemId = oldId;
    }
    saveOp(q, {stage:"COMPLETED", installedAt:nowISO(), retired:retired || null, paused:false, archived:false}, {primary:false});
    if (!q.paid) POT.release(id);
    Timeline.log("INVENTORY_STATUS", partName(it) + " installed", q.op.name + " · " + q.name, todayISO(), "inventory", it.id);
    return {ok:true};
  }
  function undoInstall(id){
    const q = get(id);
    if (!q || q.op.stage !== "COMPLETED") return fail("This quest is not completed.");
    if (locked()) return fail(locked());
    if (!q.op.installedAt){ saveOp(q, {stage:OPEN.includes(q.op.before) ? q.op.before : "PLANNED", finishedAt:null, before:null}); POT.takeBack(id); return {ok:true}; }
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
    if (!q.paid) POT.takeBack(id);
    return {ok:true};
  }
  function confirmTransfer(id){
    const q = get(id), old = q && q.op.retired;
    if (!old || old.to !== "GOODWILL") return fail("Nothing here goes to GOODWILL.");
    if (locked()) return fail(locked());
    if (q.op.stage !== "COMPLETED" || !q.op.installedAt) return fail("Install the new part first.");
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
  /* choices[questId] = {itemId}. A linked part keeps its past money. Quests already in the ledger are left exactly as they are. */
  function load(raw, choices){
    const f = plan(raw);
    if (!f.ok) return f;
    if (locked()) return fail(locked());
    for (const q of f.fresh){
      const pick = (choices || {})[q.id] || {};
      if (q.buy){
        const res = securePart(q.id, q.op.name, q.category, {itemId:pick.itemId || null, keepPayer:true, manufacturer:q.buy.manufacturer, model:q.buy.model, price:q.buy.price, currency:q.buy.currency, postage:q.buy.postage, date:q.buy.date, peripheralType:q.op.peripheralType});
        if (!res.ok) return res;
        q.op.partId = res.itemId;
        q.op.target = partName(Store.get("inventory", res.itemId));
        q.op.stage = q.buy.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION";
      }
      Store.insert("roadTo", {id:q.id, name:q.name, category:q.category, target:q.op.budgetRsd || 0, saved:0, status:STATUS, refType:"operation", targetSlot:null, history:[], op:q.op});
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
  const DESTS = [["", "Nowhere"], ["BLOODWORKS", "BLOODWORKS"], ["GOODWILL", "GOODWILL"]];
  const payerField = (q, it) => {
    const now = payerOf(q, it), part = q.paid && q.paid.limit != null ? " · covers " + rsdText(POT.drawn(q)) : "";
    return field("Paid from", select("payer", now, [...(now === "WAR_CHEST" ? [["WAR_CHEST", "War Chest (recorded earlier)"]] : []), ["BUDGET", "ROAD TO budget" + part], POT.PAY[1]]), true);
  };
  const buttons = main => '<div class="op-acts"><button type="submit" class="btn btn-primary">' + main + '</button><button type="button" class="btn" data-op-act="cancel">Cancel</button></div>';

  const TYPES = [...ROAD_TO_CATEGORIES.filter(c => c !== "OTHER").map(c => [c, ROAD_TO_CAT_LABEL[c] || c]), ["MONITOR", "Monitor"], ["OTHER", "Other"]];
  /* Ready answers for the usual details; anything else can be typed. */
  function choices(q, s){
    const l = s.label.toLowerCase(), screen = typeOf(q) === "MONITOR";
    if (/resolution/.test(l)) return ["1920x1080", "2560x1440", "3440x1440", "3840x2160"];
    if (/refresh|hz/.test(l)) return ["60 Hz", "100 Hz", "144 Hz", "165 Hz", "240 Hz"];
    if (/panel/.test(l)) return ["IPS", "VA", "OLED", "TN"];
    if (/size|inch/.test(l) && screen) return ["24 inches", "27 inches", "32 inches", "34 inches"];
    if (/vram|memory/.test(l)) return ["8 GB", "12 GB", "16 GB", "32 GB"];
    return [];
  }
  /* One value, changed where it stands. `key` names the row. */
  function fieldForm(q, key){
    const it = partOf(q), s = key.startsWith("spec:") && (q.op.specs || []).find(x => "spec:" + x.id === key), p = it && globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : null;
    let body = "", more = "";
    if (s){
      body = field("Detail", input("label:" + s.id, s.label, 'maxlength="30"')) + field("Your choice", input(key, s.value, 'maxlength="60" placeholder="Undecided"')) +
        (choices(q, s).length ? '<div class="op-picks">' + choices(q, s).map(c => '<button type="button" class="btn' + (c === s.value ? " on" : "") + '" data-op-act="pick" data-op-id="' + attr(q.id) + '" data-op-key="' + attr(key) + '" data-op-value="' + attr(c) + '">' + esc(c) + "</button>").join("") + "</div>" : "");
      more = '<button type="button" class="btn" data-op-act="drop" data-op-id="' + attr(q.id) + '" data-op-key="' + attr(s.id) + '">Remove</button>';
    } else if (key === "new") body = field("Detail", input("newLabel", "", 'maxlength="30" placeholder="For example refresh rate"')) + field("Your choice", input("newValue", "", 'maxlength="60" placeholder="Undecided"'));
    else if (key === "cost") body = field("Price paid (" + cur(it.currency) + ")", num("price", it.costUnknown ? "" : it.purchasePrice, "Not known")) + field("Postage (" + (p ? p.currency : cur(it.currency)) + ")", num("postage", p ? p.amount : "", "Not known yet")) + payerField(q, it);
    else if (key === "budget") body = field("Target price (RSD)", num("budget", targetOf(q) || "", "Undecided"), true);
    else if (key === "saleTo") body = field("When " + esc(oldName(q)) + " sells, the money goes to", select("saleTo", q.op.saleTo || "", SALE_TO), true) + (saleOf(q) ? "" : "<p>Nothing is added by itself. Once it sells, ROAD TO asks you first.</p>");
    else if (key === "oldTo") body = field("Old part goes to", select("oldTo", q.op.retired ? q.op.retired.to : "", DESTS), true);
    else body = field({objective:"Goal", current:"In use now", target:"Exact model"}[key], input(key, key === "target" ? it ? partName(it) : q.op.target : q.op[key], 'maxlength="' + (key === "objective" ? 80 : 120) + '" placeholder="' + (key === "current" ? "Nothing" : "Undecided") + '"'), true);
    return '<form class="op-form op-field" data-op-form="field" data-op-id="' + attr(q.id) + '">' + body + (ui.error ? '<p class="op-error" role="alert">' + esc(ui.error) + "</p>" : "") + buttons("Save").replace("</div>", more + "</div>") + "</form>";
  }
  function formHtml(q){
    const kind = ui.form.kind, it = partOf(q);
    let body = "";
    if (kind === "field") return fieldForm(q, ui.form.key);
    if (kind === "buy"){
      const own = candidates(q.category), fromVault = !!val("itemId", "");
      body = (own.length ? field("Part", select("itemId", "", [["", "New purchase"], ...own.map(i => [i.id, partName(i)])]), true) : "") +
        (fromVault ? "" : field("Exact model", input("model", q.op.target, 'maxlength="120"'), true) + field("Price paid", num("price")) + field("Currency", select("currency", "RSD", [["RSD", "RSD"], ["EUR", "EUR"]])) +
          field("Postage", num("postage", "", "Not known yet"), true)) + field("Paid with", select("pay", "", POT.PAY), true) +
        "<p>" + (fromVault ? "ROAD TO takes this part over. Its cost goes back to War Chest or the rig budget, if they paid for it." : "War Chest and the rig budget stay as they are.") + " The ROAD TO budget has " + POT.available(q) + " for this. Anything above that counts as paid outside it." + "</p>" +
        field("Where is it?", select("arrived", "yes", [["yes", "I have it"], ["no", "On its way"]]), true) + buttons("Save");
    } else if (kind === "edit"){
      const p = it && globalThis.PN_POSTAGE ? PN_POSTAGE.of(it) : null, done = q.op.stage === "COMPLETED";
      body = field("Quest name", input("name", q.name, 'maxlength="60"'), true) + (it ? field("Price paid (" + cur(it.currency) + ")", num("price", it.purchasePrice)) + field("Postage (" + (p ? p.currency : cur(it.currency)) + ")", num("postage", p ? p.amount : "", "Not known yet")) + payerField(q, it)
                 : field("Type", select("type", typeOf(q), TYPES))) +
        field("Goal", input("objective", q.op.objective, 'maxlength="80"'), !!it) + field("Exact model", input("target", it ? partName(it) : q.op.target, 'maxlength="120" placeholder="Undecided"'), true) +
        (q.op.specs || []).map(s => field(esc(s.label), input("spec:" + s.id, s.value, 'maxlength="60" placeholder="Undecided"'))).join("") +
        field("Target price (RSD)", num("budget", targetOf(q) || "", "Undecided")) +
        (done ? "" : field("Replaces", input("current", q.op.current, 'maxlength="120" placeholder="Nothing"')) + field("Old part goes to", select("oldTo", q.op.retired ? q.op.retired.to : "", DESTS))) +
        (done ? "" : field("Status", select("stage", q.op.stage, (it ? BOUGHT : OPEN).map(s => [s, STAGE_LABEL[s]])))) + buttons("Save") +
        (done && q.op.installedAt ? '<button type="button" class="op-undo" data-op-act="undo" data-op-id="' + attr(q.id) + '">Not installed after all? Undo</button>' : "");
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
    if (done && !q.op.installedAt) return "Not moved";
    if (old.to === "GOODWILL") return old.transferredAt ? "Handed to GOODWILL" : done ? "Waiting to go to GOODWILL" : "GOODWILL, after the swap";
    if (!done) return "BLOODWORKS, after the swap";
    if (sale) return "Sold for " + rsdText(rsd(sale.buyerPrice, sale.currency));
    if (!it) return "No longer in Parts Vault";
    const rig = it.assignedRigId && Store.get("rigs", it.assignedRigId);
    return rig ? "In " + esc(rig.variantName && rig.variantName !== "MAIN" ? rig.variantName : rig.family || rig.name || "a rig") : GONE.includes(it.status) ? "Sold" : "In Parts Vault";
  }
  const COMPASS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#241924"/><path d="m16.8 7.2-3.1 6.5-6.5 3.1 3.1-6.5Z" fill="currentColor"/></svg>';
  const barHtml = v => PN_ROAD_TO_PREMIUM.milestone(v).replace(/(<b class="pn-rt-marker"[^>]*>)<svg[\s\S]*?<\/svg>/, (_, m) => m + COMPASS).replace(">START<", ">0%<").replace(">ACQUIRED<", ">100%<");
  const roman = o => "Side quest " + (ROMAN[o.order] || o.order);
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 20 1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z"/></svg>';
  const row = (k, v) => "<div><dt>" + k + "</dt><dd>" + v + "</dd></div>";
  const cls = q => "is-" + q.op.stage.toLowerCase().replace(/_/g, "-");
  const act = (q, m, extra) => '<button type="button" class="btn ' + (extra || "") + '" data-op-act="' + m[0] + '" data-op-id="' + attr(q.id) + '">' + m[1] + "</button>";
  function mainAct(q){
    const o = q.op;
    if (o.archived) return ["restore", "Restore"];
    if (o.stage !== "COMPLETED" && !partOf(q)) return ["buy", "I bought it"];
    if (o.stage === "ACQUIRED") return ["arrived", "It arrived"];
    if (o.stage === "AWAITING_INSTALLATION") return ["install", o.retired ? "Confirm swap" : "Confirm installation"];
    if (!o.installedAt) return ["undo", "Reopen quest"];
    return o.retired && o.retired.to === "GOODWILL" && !o.retired.transferredAt ? ["transfer", "Confirm transfer"] : null;
  }
  function factsHtml(q, full){
    const o = q.op, it = partOf(q), cost = costHtml(q), target = targetOf(q), done = o.stage === "COMPLETED";
    const line = (key, label, html) => ui.form && ui.form.kind === "field" && ui.form.id === q.id && ui.form.key === key ? '<div class="op-editing">' + fieldForm(q, key) + "</div>" :
      row(esc(label), '<button type="button" class="op-val" data-op-act="field" data-op-id="' + attr(q.id) + '" data-op-key="' + attr(key) + '" aria-label="Change ' + attr(label) + '"><span>' + (html || unknown("Undecided")) + "</span>" + (html ? PEN : "<u>Choose</u>") + "</button>");
    return "<dl>" + (o.objective || full ? line("objective", "Goal", esc(o.objective)) : "") + (done ? o.current ? row("Now", esc(o.current)) : "" : o.current || full ? line("current", "Now", o.current ? esc(o.current) : "Nothing") : "") +
      line("target", it ? "New" : "Target", esc(it ? partName(it) : o.target)) + (o.specs || []).map(s => line("spec:" + s.id, s.label, esc(s.value))).join("") +
      (it ? line("cost", "Cost", cost) : cost ? row("Cost", cost) : "") + (!it && !full ? line("budget", "Price", target ? rsdText(target) : "") : "") +
      (done ? o.retired ? row("Old part", oldHtml(q)) : "" : o.retired || full && o.current ? line("oldTo", "Old part", o.retired ? oldHtml(q) : "Goes nowhere") : "") +
      (o.retired && o.retired.to === "BLOODWORKS" && (!done || o.installedAt) && (full || saleOf(q) && !o.saleTo) ? line("saleTo", "Sale money", o.saleTo ? esc(SALE_TO.find(x => x[0] === o.saleTo)[1]) : "") : "") + "</dl>" +
      (!full || (o.specs || []).length >= 8 ? "" : ui.form && ui.form.kind === "field" && ui.form.id === q.id && ui.form.key === "new" ? fieldForm(q, "new") : '<button type="button" class="op-undo op-add" data-op-act="field" data-op-id="' + attr(q.id) + '" data-op-key="new">+ Add a detail</button>');
  }
  /* The closed card: the same bar and Open button as every other goal. */
  function questHtml(q){
    const o = q.op, v = view(q), main = mainAct(q);
    return '<article class="op-quest ' + cls(q) + '" data-op-quest="' + attr(q.id) + '" data-roadto-open-card="' + attr(q.id) + '"><header><i class="op-icon">' + icon(q) + "</i><div><span>" + roman(o) + "</span><h3>" + esc(q.name) + '</h3></div><b class="op-stage">' + (o.archived ? "Archived" : o.paused ? "Paused" : STAGE_LABEL[o.stage]) + "</b></header>" +
      factsHtml(q) + barHtml(v) + '<div class="pn-roadto-end"><b>' + roadToPct(v) + "%</b><span>" + (q.paid ? "Paid from the budget" : v.target ? money(roadToRemaining(v), "RSD") + " to go" : "No target price yet") + "</span>" +
      (main ? act(q, main) : "") + '<button type="button" class="btn" data-roadto-open="' + attr(q.id) + '" aria-label="Open ' + attr(q.name) + '">Open →</button></div></article>';
  }
  /* Inside the goal page: what is being replaced, and the steps only an operation has. */
  function panelHtml(q){
    const o = q.op, step = STAGES.indexOf(o.stage), open = ui.form && ui.form.id === q.id && !["field", "goal"].includes(ui.form.kind), main = mainAct(q);
    return '<section class="pn-rt-acquire op-panel ' + cls(q) + '" data-op-panel="' + attr(q.id) + '"><div class="pn-rt-section-head"><div><span>' + esc(o.name) + "</span><h3>" + STAGE_LABEL[o.stage] + '</h3></div></div><div class="op-steps" role="img" aria-label="' + attr(STAGE_LABEL[o.stage]) + '">' +
      STAGES.map((_, i) => "<i" + (i <= step ? ' class="on"' : "") + "></i>").join("") + "</div>" + factsHtml(q, true) +
      (open ? formHtml(q) : '<div class="op-acts">' + (main ? act(q, main, "btn-primary") : "") + act(q, ["edit", "Edit everything"]) + "</div>") + "</section>";
  }
  const finishHtml = id => '<button type="button" class="btn op-finish" data-op-act="finish" data-op-id="' + attr(id) + '">Finish quest</button>';
  const LAST_BUTTON = /<button[^>]*data-roadto-(?:purchase|install-go)(?:="")?>[^<]*<\/button>/;
  /* A normal goal gets Finish quest beside its own button, and Reopen once finished. */
  function goalHtml(html, g){
    if (g.finishedAt && g.status === "PURCHASED" && !g.purchase)
      return html.replace(/(<div class="pn-roadto-closednote">)[^<]*/, (_, m) => m + "Finished " + esc(fmtDate(String(g.finishedAt).slice(0, 10))) + '. <button type="button" class="btn btn-sm" data-op-act="undo" data-op-id="' + attr(g.id) + '">Reopen quest</button>');
    if (ui.form && ui.form.id === g.id && ui.form.kind === "rename")
      html = html.replace(/<section class="pn-rt-funding"/, m => '<section class="pn-rt-acquire op-panel"><form class="op-form" data-op-form="rename" data-op-id="' + attr(g.id) + '">' + field("Quest name", input("name", g.name, 'maxlength="60"'), true) + (ui.error ? '<p class="op-error" role="alert">' + esc(ui.error) + "</p>" : "") + buttons("Save") + "</form></section>" + m);
    return html.replace(/<button[^>]*data-roadto-archive/, m => '<button type="button" class="btn btn-sm" data-op-act="rename" data-op-id="' + attr(g.id) + '">Rename</button>' + m)
      .replace(LAST_BUTTON, m => '<div class="op-ends">' + finishHtml(g.id) + m + "</div>");
  }
  /* Target price and date are changed where they stand. Balance changes are Add funds and Remove funds, so the two
     fold-out panels that repeated all this are gone (owner, 2026-12-26). Nothing left to plan once it is paid. */
  function planHtml(html, g){
    html = html.replace(/<details class="pn-rt-(?:adjust|settings)[\s\S]*?<\/details>/g, "");
    if (g.paid) return html.replace(/<div class="pn-rt-intel"[^>]*>(?:<div>[\s\S]*?<\/div>)*<\/div>/, "");
    if (!POT.isOpen(g)) return html;
    const btn = (c, label, body) => '<button type="button" class="' + c + '" data-op-act="goal" data-op-id="' + attr(g.id) + '" aria-label="' + label + '">' + body + "</button>";
    html = html.replace(/(<span>target price<\/span><b>)([^<]*)/i, (_, m, v) => m + v + " " + (/undecided/i.test(v) ? btn("op-choose", "Choose a target price", "Choose") : btn("op-pen", "Change target price", PEN)))
      .replace(/(<span>target date<\/span><b>)[\s\S]*?(<\/b>)/i, (_, a, z) => a + (g.deadline ? esc(fmtDate(g.deadline)) + " " + btn("op-pen", "Change target date", PEN) : btn("pn-rt-setdate", "Set a target date", "Set a date")) + z);
    if (!(ui.form && ui.form.id === g.id && ui.form.kind === "goal")) return html;
    const form = '<section class="pn-rt-acquire op-panel op-plan"><form class="op-form" data-op-form="goal" data-op-id="' + attr(g.id) + '">' + field("Target price (RSD)", num("target", Number(g.op ? targetOf(g) : g.target) || "", "Undecided")) + field("Target date", input("deadline", g.deadline || "", 'type="date"')) +
      (ui.error ? '<p class="op-error" role="alert">' + esc(ui.error) + "</p>" : "") + buttons("Save") + "</form></section>";
    const at = ['<div class="rt-body">', '<section class="pn-rt-funding"', '<section class="pn-roadto-hist"'].map(k => html.indexOf(k)).find(i => i >= 0);
    return at === undefined ? html : html.slice(0, at) + form + html.slice(at);
  }
  function saveGoal(id, d){
    if (locked()) return fail(locked());
    const g = baseGoal(id), n = amount(d.target), date = text(d.deadline, 10);
    if (!g || !POT.isOpen(g)) return fail("Open this quest again first.");
    if (Number.isNaN(n)) return fail("Enter the price as a number, or leave it empty.");
    if (n > 0) return RoadTo.setStrategy(id, n, date);
    if (!g.op) return fail("Enter a target price.");
    if (date && isNaN(new Date(date + "T00:00:00"))) return fail("Enter a valid target date.");
    saveOp(g, {budgetRsd:null}, {target:0, deadline:date || null});
    return {ok:true};
  }
  /* One line on top of ROAD TO: the single most useful thing to do now. Paused quests never ask. */
  function nextStep(){
    const live = all().filter(q => statusOf(q) === "ACTIVE"), say = (text, button) => ({text, button});
    const openBtn = (g, t) => '<button type="button" class="btn" data-roadto-open="' + attr(g.id) + '">' + (t || "Open") + "</button>";
    const sold = POT.waiting()[0], ans = (k, t) => '<button type="button" class="btn" data-road-budget="' + k + '" data-sale="' + attr(sold.id) + '">' + t + "</button>";
    if (sold) return say("<b>" + esc(sold.name) + "</b> is sold: " + rsdText(sold.amountRsd) + ". Add it to the ROAD TO budget?", ans("take", "Add it") + ans("leave", "Leave it out"));
    let q = live.find(x => x.op.stage === "AWAITING_INSTALLATION" && partOf(x));
    if (q) return say("<b>" + esc(q.name) + "</b>: " + esc(partName(partOf(q))) + " is here, waiting " + (q.op.retired ? "for the swap." : "to be installed."), act(q, mainAct(q)));
    q = all().find(x => saleOf(x) && !x.op.saleTo && x.op.retired.to === "BLOODWORKS");
    if (q) return say("<b>" + esc(oldName(q)) + "</b> is sold. Choose where the money goes.", act(q, ["money", "Choose"]));
    q = all().find(x => { const m = mainAct(x); return m && m[0] === "transfer"; });
    if (q) return say("<b>" + esc(oldName(q)) + "</b> can go to GOODWILL.", act(q, mainAct(q)));
    const main = RoadTo.primary(), want = [...RoadTo.activeList().filter(g => g.status === "ACTIVE"), ...live.filter(x => !partOf(x)).map(view)].map(g => ({g, left:roadToRemaining(g)}));
    const first = want.filter(x => x.g.target > 0).sort((a, b) => (main && b.g.id === main.id) - (main && a.g.id === main.id) || a.left - b.left);
    const full = first.find(x => x.left === 0), reach = first.find(x => x.left > 0 && POT.covers(x.left)), way = reach && POT.covers(reach.left);
    if (full) return say("<b>" + esc(full.g.name) + "</b> is fully funded. You can buy it.", full.g.op ? act(full.g, ["buy", "I bought it"]) : openBtn(full.g));
    if (reach) return say("Your free money can finish <b>" + esc(reach.g.name) + "</b>: " + money(way.amount, way.currency) + ".", '<button type="button" class="btn" data-road-budget="move" data-to="' + attr(reach.g.id) + '" data-amount="' + way.amount + '" data-currency="' + way.currency + '">Move it</button>');
    if (first.length) return say("<b>" + esc(first[0].g.name) + "</b>: " + rsdText(first[0].left) + " to go.", openBtn(first[0].g));
    if (want.length) return say("<b>" + esc(want[0].g.name) + "</b> needs a target price.", act(want[0].g, ["goal", "Set it"]));
    q = live.find(x => x.op.stage === "ACQUIRED");
    return q ? say("<b>" + esc(q.name) + "</b>: " + esc(partName(partOf(q))) + " is on its way.", act(q, mainAct(q))) : null;
  }
  function nextHtml(){
    const n = nextStep();
    return n ? '<section class="rt-next" data-roadto-next><span>Next step</span><p>' + n.text + "</p>" + n.button + "</section>" : "";
  }
  function detailHtml(html, q){
    const o = q.op, main = mainAct(q), arrow = o.current || o.target ? '<p class="op-swap">' + [o.current, o.target || "undecided"].filter(Boolean).map(esc).join(" → ") + "</p>" : "";
    html = html.replace(/(<span class="pn-rt-kicker">)[^<]*/, (_, m) => m + esc(o.name) + "  /  " + roman(o)).replace(/<\/h2>/, m => m + arrow)
      .replace(LAST_BUTTON, () => '<div class="op-ends">' + finishHtml(q.id) + (main && main[0] !== "install" ? act(q, main, "btn-primary is-purchase") : "") + "</div>");
    if (q.paid) html = html.replace(/(<\/strong><span>)secured/i, "$1Paid from the budget").replace(/(<div class="saved"><span>)secured/i, "$1From the budget").replace(/(<span>)remaining(<\/span><b>)/i, "$1Paid outside it$2").replace(/(<span>)target price(<\/span><b>)/i, "$1Total cost$2")
      .replace(/<section class="pn-rt-funding"[\s\S]*?<\/section>/, '<section class="pn-rt-funding op-paid"><p>This quest is paid for. To change who paid, click its Cost.</p></section>');
    else if (!targetOf(q)) html = html.replace(/(<span>remaining<\/span><b>)0 RSD/gi, "$1Undecided").replace(/(<span>target price<\/span><b>)0 RSD/gi, (_, m) => m + "Undecided").replace(/(<span>est\. completion<\/span><b>)ready now/gi, "$1Undecided");
    const at = ['<div class="rt-controls">', '<section class="pn-rt-funding"', '<div class="pn-roadto-closednote"', '<section class="pn-roadto-hist"'].map(k => [html.indexOf(k), k]).find(x => x[0] >= 0);
    if (!at) return html;
    const cut = at[0] + (at[1].includes("rt-controls") ? at[1].length : 0);
    return html.slice(0, cut) + panelHtml(q) + html.slice(cut);
  }
  function groupHtml(g){
    const t = totals(g.quests), o = g.quests[0].op, partial = t.unknownPrice || t.pendingPostage;
    const fig = (k, v, c) => '<div class="' + (c || "") + '"><span>' + k + "</span><b>" + v + "</b></div>";
    const spent = t.bought && t.unknownPrice < t.bought ? rsdText(t.spentRsd) : t.unknownPrice ? "Unknown" : rsdText(0);
    return '<section class="op-card" data-operation="' + attr(g.id) + '" aria-label="' + attr(o.name) + '"><div class="op-head"><div class="op-title"><h2>' + esc(o.name) + "</h2>" + (o.subtitle ? "<p>" + esc(o.subtitle) + "</p>" : "") + "</div>" +
      '<div class="op-figs">' + fig("Completed", t.done + " of " + t.count) + fig("Parts cost", spent) + fig("Recovered", rsdText(t.recoveredRsd), t.recoveredRsd > 0 ? "good" : "") + fig("Net cost", t.bought && t.unknownPrice === t.bought ? "Unknown" : rsdText(t.netRsd)) + "</div></div>" +
      '<div class="op-progress" role="progressbar" aria-label="Quests completed" aria-valuemin="0" aria-valuemax="' + t.count + '" aria-valuenow="' + t.done + '"><i style="width:' + ((t.count ? t.done / t.count : 0) * 100).toFixed(1) + '%"></i></div>' +
      (partial ? '<p class="op-note">' + (t.unknownPrice ? "Some prices" : "Postage") + " not known yet, so the totals will change.</p>" : "") +
      '<div class="op-grid">' + g.quests.map(questHtml).join("") + '</div><div class="op-acts"><button type="button" class="btn" data-op-act="add" data-op-id="' + attr(g.id) + '">+ Add a quest</button></div></section>';
  }
  function previewHtml(){
    const p = ui.preview, f = plan(p.raw);
    if (!f.ok) return '<section class="op-card" data-op-preview><p class="op-error" role="alert">' + esc(p.error || f.error) + '</p><div class="op-acts"><button type="button" class="btn" data-op-act="close-preview">Close</button></div></section>';
    const rows = f.fresh.map(q => {
      if (!q.buy) return "<li><b>" + esc(q.name) + "</b> · " + STAGE_LABEL[q.op.stage] + "</li>";
      const m = q.found, name = ((q.buy.manufacturer || "") + " " + q.buy.model).trim();
      return "<li><b>" + esc(q.name) + "</b> · " + STAGE_LABEL[q.buy.arrived === false ? "ACQUIRED" : "AWAITING_INSTALLATION"] + '<div class="op-form">' +
        field(m.free.length ? "Already in Parts Vault" : "Not in Parts Vault yet", select("item:" + q.id, m.free.length ? m.free[0].id : "", [...m.free.map(i => [i.id, "Use " + partName(i) + " · " + (i.costUnknown ? "cost unknown" : money(i.purchasePrice, i.currency))]), ["", "Add " + name + " · " + money(Number(q.buy.price), cur(q.buy.currency))]]), true) +
        "</div>" +
        (m.busy.length ? '<p class="op-note">Also in Parts Vault but in use or sold: ' + m.busy.map(i => esc(partName(i))).join(", ") + ".</p>" : "") + "</li>";
    }).join("");
    return '<section class="op-card" data-op-preview><form data-op-load><div class="op-head"><div class="op-title"><h2>' + esc(f.name) + "</h2><p>" + (f.fresh.length ? "Adds " + f.fresh.length + " side quests. A backup file is saved first." : "Already loaded. Nothing will change.") + "</p></div></div>" +
      (rows ? '<ul class="op-list">' + rows + "</ul>" : "") + (p.error ? '<p class="op-error" role="alert">' + esc(p.error) + "</p>" : "") +
      '<div class="op-acts">' + (f.fresh.length ? '<button type="submit" class="btn btn-primary">Back up and add</button>' : "") + '<button type="button" class="btn" data-op-act="close-preview">' + (f.fresh.length ? "Cancel" : "Close") + "</button></div></form></section>";
  }

  const ANCHORS = ['<div class="pn-rt-list-head"', '<div class="panel pn-rt-empty"', '<details class="pn-roadto-closed"'];
  const baseRender = route.render;
  route.render = function(){
    /* Remove funds stands beside Add funds, on every quest. */
    return page(String(baseRender.apply(this, arguments))).replace(/<button[^>]*data-roadto-add(?:="")?>[^<]*<\/button>/, m => m + '<button type="button" class="btn op-less" data-roadto-remove>Remove funds</button>');
  };
  function page(html){
    const focus = RoadToUI.focusId;
    if (focus && baseGoal(focus)) return POT.questPage(planHtml(get(focus) ? detailHtml(html, get(focus)) : goalHtml(html, baseGoal(focus)), baseGoal(focus)));
    html = html.replace("<h2>New hardware goal</h2>", m => m + '<button type="button" class="btn op-load" data-op-act="load">Load an operation file</button>' +
      (groups().length ? '<label class="field op-into"><span>Part of</span><select data-op-into><option value="">On its own</option>' + groups().map(g => '<option value="' + attr(g.id) + '"' + (ui.into === g.id ? " selected" : "") + ">" + esc(g.quests[0].op.name) + "</option>").join("") + "</select></label>" : ""));
    html = html.replace(/<div class="content pn-rt-page"[^>]*>/, m => m + POT.cardHtml() + nextHtml());
    const cards = (ui.preview ? previewHtml() : "") + groups().map(groupHtml).join("");
    if (!cards) return html;
    const at = ANCHORS.map(a => html.indexOf(a)).filter(i => i >= 0).sort((a, b) => a - b)[0];
    const cut = at === undefined ? html.lastIndexOf("</div>") : at;
    return html.slice(0, cut) + cards + html.slice(cut);
  }

  const C = ".content.pn-rt-page :is(.op-card,.op-panel)";
  const style = document.createElement("style");
  style.id = "pn-road-to-operation-v1";
  style.textContent = `
    .content.pn-rt-page .op-card{padding:24px clamp(18px,1.6vw,30px) 26px;border:1px solid #49303a;border-radius:18px;background:radial-gradient(70% 130% at 0 0,rgba(255,150,90,.10),transparent 60%),#181320;color:#f4f0f8}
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
    ${C} .op-quest{display:flex;flex-direction:column;min-width:0;padding:20px;border:1px solid rgba(255,255,255,.09);border-radius:14px;background:#120e18;cursor:pointer;transition:border-color .18s ease,transform .18s ease}
    ${C} .op-quest:hover{border-color:var(--st);transform:translateY(-2px)}
    .content.pn-rt-page :is(.op-quest,.op-panel,.op-chip){--st:#9b92a6}
    .content.pn-rt-page :is(.op-quest,.op-panel,.op-chip).is-hunting{--st:#7fb7ff}.content.pn-rt-page :is(.op-quest,.op-panel,.op-chip).is-acquired{--st:#f2c94c}.content.pn-rt-page :is(.op-quest,.op-panel,.op-chip).is-awaiting-installation{--st:#ffac69}.content.pn-rt-page :is(.op-quest,.op-panel,.op-chip).is-completed{--st:#3ecf7e}
    ${C} .op-quest dl{margin-top:12px}
    ${C} .op-quest .pn-rt-route{margin-top:auto;padding:24px 12px 40px!important}
    ${C} .pn-roadto-end .btn{margin-left:0}${C} .pn-roadto-end span{margin-right:auto}
    .content.pn-rt-page .op-chip{border-color:color-mix(in srgb,var(--st) 45%,transparent)!important;color:var(--st)!important}
    .content.pn-rt-page .op-swap{margin:0 0 12px;font-size:16px;color:#ebd9cf}
    .content.pn-rt-page .pn-rt-dossier>.op-panel{margin:0 var(--inset) 18px!important}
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
    ${C} .op-val{display:flex;align-items:center;gap:10px;width:100%;margin:-5px -8px;padding:5px 8px;border:0;border-radius:7px;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}
    ${C} .op-val span{min-width:0;overflow-wrap:anywhere}${C} .op-val:is(:hover,:focus-visible){background:rgba(255,172,105,.10)}
    ${C} .op-val svg{flex:none;width:15px;height:15px;color:#8f8599}${C} .op-val:hover svg{color:#ffac69}
    .content.pn-rt-page :is(.op-val u,.op-choose){color:#ffac69;font-weight:600;text-decoration:none}
    .content.pn-rt-page .op-choose{margin-left:8px;padding:2px 10px;border:1px solid rgba(255,172,105,.45);border-radius:999px;background:none;font-size:14px;vertical-align:middle;cursor:pointer}
    ${C} .op-field{flex:1;margin:4px 0;padding:14px;border:1px solid rgba(255,172,105,.35);border-radius:10px;cursor:default}
    ${C} .op-picks{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}
    ${C} .op-picks .btn{min-height:36px;padding:0 14px!important;border:1px solid rgba(255,255,255,.16)!important;border-radius:999px!important;background:rgba(255,255,255,.05)!important;color:#f4f0f8!important;font-size:14px!important;box-shadow:none!important;clip-path:none!important}
    ${C} .op-picks .btn:is(.on,:hover){border-color:#ffac69!important;background:rgba(255,172,105,.16)!important}
    ${C} .op-add{margin-top:8px;color:#ffac69;font-size:14px;text-decoration:none}
    .content.pn-rt-page .pn-rt-funding .pn-rt-fund-form{grid-template-columns:minmax(100px,1fr) 84px minmax(110px,1.3fr) auto auto}
    .content.pn-rt-page .rt-next{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;padding:12px clamp(18px,1.6vw,30px);border:1px solid rgba(255,172,105,.32);border-radius:14px;background:rgba(255,172,105,.06);color:#ebd9cf}
    .content.pn-rt-page .rt-next>span{font-size:13.5px;color:#ffac69}.content.pn-rt-page .rt-next p{flex:1;min-width:200px;margin:0;font-size:15.5px;line-height:1.4}.content.pn-rt-page .rt-next b{font-size:15.5px!important;font-weight:600;color:#fff8f3}
    .content.pn-rt-page .rt-next .btn{min-height:36px;padding:0 16px!important;border:1px solid rgba(255,172,105,.5)!important;border-radius:9px!important;background:none!important;color:#ffc08d!important;font-size:14px!important;font-weight:600!important;box-shadow:none!important;clip-path:none!important}
    .content.pn-rt-page .rt-next .btn:hover{background:rgba(255,172,105,.14)!important}
    .content.pn-rt-page .op-pen{padding:4px;border:0;border-radius:6px;background:none;color:#8f8599;vertical-align:middle;cursor:pointer}.content.pn-rt-page .op-pen svg{display:block;width:16px;height:16px;margin:0!important;color:inherit!important}.content.pn-rt-page .op-pen:is(:hover,:focus-visible){color:#ffac69;background:rgba(255,172,105,.1)}
    .content.pn-rt-page .pn-rt-dossier>.op-plan{margin:18px var(--inset) 0!important}.content.pn-rt-page .op-plan .op-form{margin-top:0;padding-top:0;border-top:0}
    .content.pn-rt-page .op-paid p{margin:0;font-size:14.5px;color:#b5a9bd}
    .content.pn-rt-page .op-into{display:block;margin:12px 20px 4px;max-width:420px}
    .content.pn-rt-page .op-ends{display:flex;flex-wrap:wrap;gap:10px;margin-left:auto}
    .content.pn-rt-page .pn-roadto-closednote .btn{margin-left:12px}
    .content.pn-rt-page .op-load{margin:10px 20px 4px}
    @media(max-width:1400px){.content.pn-rt-page .pn-rt-funding .pn-rt-fund-form{grid-template-columns:minmax(0,1fr) 100px}.content.pn-rt-page .pn-rt-fund-form [data-roadto-reason]{grid-column:1/-1}.content.pn-rt-page .pn-rt-funding .pn-rt-fund-form button{grid-column:auto}}
    @media(max-width:600px){.content.pn-rt-page .op-card{padding:18px 14px}${C} .op-quest{padding:16px 14px}${C} .op-figs{gap:12px 26px}${C} .op-figs b{font-size:18px!important}}`;
  document.head.appendChild(style);

  /* ---------- behaviour ---------- */
  const close = () => { ui.form = null; ui.draft = {}; ui.error = ""; };
  const FORMS = "[data-op-form],[data-op-load]";
  const capture = f => { Array.from(f.elements).forEach(e => { if (e.name) ui.draft[e.name] = e.value; }); return ui.draft; };
  document.addEventListener("input", e => { const f = e.target.closest && e.target.closest(FORMS); if (f) capture(f); });
  document.addEventListener("change", e => {
    const f = e.target.closest && e.target.closest(FORMS);
    if (!f){ if (e.target.matches && e.target.matches("[data-op-into]")) ui.into = e.target.value; return; }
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
    if (!b){ if (e.target.closest && e.target.closest(".op-quest [data-op-form]")) e.stopPropagation(); return; }
    e.preventDefault();
    e.stopPropagation();
    const act = b.getAttribute("data-op-act"), id = b.getAttribute("data-op-id");
    if (act === "finish"){
      const needs = get(id) && partOf(get(id));
      if (!needs && b.dataset.armed !== "1"){ b.dataset.armed = "1"; b.textContent = "Yes, finish it"; return; }
      const r = finish(id);
      close();
      if (r.needs) ui.form = {id, kind:r.needs}; else RoadToUI.notice = r.ok ? {tone:"ok", text:"Quest finished."} : {tone:"err", text:r.error};
      render();
      if (ui.form) show("[data-op-form]");
      return;
    }
    if (act === "field"){
      close(); ui.preview = null; ui.form = {id, kind:"field", key:b.dataset.opKey};
      render();
      show("[data-op-form]");
      const first = document.querySelector('[data-op-form] :is([name^="spec:"],select)') || document.querySelector("[data-op-form] input");
      if (first) first.focus({preventScroll:true});
      return;
    }
    if (act === "money"){
      RoadToUI.focusId = id; close(); ui.form = {id, kind:"field", key:"saleTo"};
      render();
      return show("[data-op-form]");
    }
    if (act === "pick" || act === "drop"){
      if (act === "drop" && b.dataset.armed !== "1"){ b.dataset.armed = "1"; b.textContent = "Yes, remove it"; return; }
      const r = edit(id, act === "drop" ? {dropSpec:b.dataset.opKey} : {specs:{[b.dataset.opKey.slice(5)]:b.dataset.opValue}});
      if (r.ok) close(); else ui.error = r.error;
      return void render();
    }
    if (id && act !== "add" && RoadToUI.focusId !== id && act !== "arrived" && act !== "restore"){ RoadToUI.focusId = id; RoadToUI.notice = null; }
    if (act === "load") return pickFile();
    if (act === "add"){ close(); ui.into = id; RoadToUI.newQuestOpen = true; render(); return show("#rt-create"); }
    if (act === "close-preview"){ ui.preview = null; close(); }
    else if (act === "cancel") close();
    else if (act === "arrived"){ const r = edit(id, {stage:"AWAITING_INSTALLATION"}); if (!r.ok){ RoadToUI.focusId = id; close(); ui.form = {id, kind:"edit"}; ui.error = r.error; } }
    else if (act === "restore") restore(id);
    else if (act === "undo"){ const r = reopen(id); if (r.ok){ close(); RoadToUI.notice = null; } else { ui.error = r.error; if (!ui.form) RoadToUI.notice = {tone:"err", text:r.error}; } }
    else { ui.preview = null; close(); ui.form = {id, kind:act}; }
    render();
    if (ui.form) show("[data-op-form]");
  }, true);
  /* Leaving a quest page drops a half-filled operation form. */
  document.addEventListener("click", e => { if (ui.form && e.target.closest && e.target.closest("[data-roadto-back],[data-roadto-open],[data-roadto-open-card]") && !e.target.closest("[data-op-act]")) close(); }, true);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && ui.form && e.target.closest && e.target.closest("[data-op-form]")){ close(); render(); } });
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
        Object.keys(d).forEach(k => { const m = k.match(/^(item):(.+)$/); if (m) (picks[m[2]] = picks[m[2]] || {}).itemId = d[k]; });
        const r = load(ui.preview.raw, picks);
        if (r.ok){ ui.preview = null; close(); } else ui.preview.error = r.error;
      }
      render();
      return void show(ui.preview ? "[data-op-preview]" : "[data-operation]");
    }
    let r;
    const kind = f.getAttribute("data-op-form");
    if (kind === "buy") r = acquire(id, Object.assign({}, d, {arrived:d.arrived !== "no"}));
    else if (kind === "install") r = confirmInstall(id, Object.assign({}, d, {arrived:true}));
    else if (kind === "transfer") r = confirmTransfer(id);
    else if (kind === "rename") r = rename(id, d.name);
    else if (kind === "goal") r = saveGoal(id, d);
    else {
      const specs = {}, labels = {}, data = {};
      Object.keys(d).forEach(k => { if (k.startsWith("spec:")) specs[k.slice(5)] = d[k]; else if (k.startsWith("label:")) labels[k.slice(6)] = d[k]; else data[k] = d[k]; });
      r = edit(id, Object.assign(data, {specs, labels}));
    }
    if (r.ok) close(); else ui.error = r.error;
    render();
  });

  const offer = (raw, error) => { close(); ui.preview = {raw, error:error || ""}; if (state.route === "roadto") render(); };
  globalThis.PN_OPERATION = Object.freeze({offer, addQuest, STAGES, all, get, groups, totals, costOf, plan, load, acquire, edit, rename, confirmInstall, undoInstall, confirmTransfer, restore, finish, reopen, saveGoal, nextStep, groupHtml});
})();

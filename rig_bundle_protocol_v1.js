"use strict";

/*
  PROFITNODE BUNDLE PROTOCOL v1 - Peripherals & extras sold with a rig

  Data (all money canonical RSD, EUR is entry/display only through PN_FX):
  - rig.peripherals = [{id, type, inventoryItemId, salePrice|null}]
      type: MONITOR | KEYBOARD | MOUSE | HEADSET | SPEAKERS | OTHER.
      Every extra is a Parts Vault item, so it is sold once and never deleted by the rig.
      Named "peripherals" on purpose: the build rating reads rig.extras into its investment score.
  - rig.bundlePrice = optional price for PC + extras together (RSD) | null.
  - inventory.costUnknown = true: acquisition cost not known yet (distinct from a known 0).
  - inventory.peripheralType: what a Vault item is when it was created as an extra (category OTHER).

  Revenue is one figure: the bundle price when set, otherwise the rig's expected sale price plus the
  extras' own sale prices. Item prices under a bundle price are only its split, never added on top.
  Investment = rig parts + build postage + every known extra cost. Unknown costs are counted, never
  treated as zero, and make profit, ROI and margin provisional.

  Extras live outside rig.slots: performance, tier, Build Check, ratings, RADAR and the build budget
  allocation never see them. A sale freezes their cost on the rig and on the one sale record,
  marks each item SOLD once and credits Treasury once (one sale record). Deleting that sale in the
  Ledger restores the rig, its parts and its extras to their state before the sale.
*/
(function installBundleProtocolV1(){
  if (globalThis.PN_BUNDLE || typeof Actions === "undefined" || typeof Store === "undefined") return;

  const TYPES = ["MONITOR","KEYBOARD","MOUSE","HEADSET","SPEAKERS","OTHER"];
  const LABEL = {MONITOR:"Monitor", KEYBOARD:"Keyboard", MOUSE:"Mouse", HEADSET:"Headset", SPEAKERS:"Speakers", OTHER:"Other accessory"};
  const LABEL_SR = {MONITOR:"Monitor", KEYBOARD:"Tastatura", MOUSE:"Miš", HEADSET:"Slušalice", SPEAKERS:"Zvučnici", OTHER:"Dodatna oprema"};
  const TERMINAL = ["SOLD","SOLD_IN_TRANSIT","GIFTED","RETIRED"];
  const SELLABLE = ["ASSEMBLED","TESTING","READY","LISTED"];

  const esc = s => typeof escHtml === "function" ? escHtml(s) : String(s == null ? "" : s);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const r2 = v => Math.round(num(v) * 100) / 100;
  const amountOrNull = v => {
    if (v === null || v === undefined || v === "") return null;
    if(typeof v==="boolean" || !String(v).trim())return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  const uid = () => (typeof crypto !== "undefined" && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now() + Math.random());
  const toRsd = (v, cur) => convert(num(v), cur || "RSD", "RSD");
  const eurOf = rsd => money(rsdToEur(num(rsd)), "EUR");
  const typeOf = t => TYPES.includes(t) ? t : "OTHER";
  const rigName = r => ((r && r.family) || "Rig") + (r && r.variantName ? " / " + r.variantName : "");
  const itemLabel = it => it ? (((it.manufacturer || "") + " " + (it.model || "")).trim() || "Unnamed item") : "(deleted Vault item)";
  const saleActive = s => s && (typeof saleStateResolved !== "function" || ["PENDING","COMPLETED"].includes(saleStateResolved(s)));

  function guessType(it){
    if (!it) return "OTHER";
    if (TYPES.includes(it.peripheralType)) return it.peripheralType;
    const t = ((it.manufacturer || "") + " " + (it.model || "") + " " + (it.notes || "")).toLowerCase();
    if (/monitor|display|\b\d{2}(\.\d)?\s*("|inch|in\b|-inch)/.test(t)) return "MONITOR";
    if (/keyboard|tastatur/.test(t)) return "KEYBOARD";
    if (/\bmouse\b|\bmiš\b|\bmis\b/.test(t)) return "MOUSE";
    if (/headset|headphone|slušalic|slusalic/.test(t)) return "HEADSET";
    if (/speaker|zvučni|zvucni/.test(t)) return "SPEAKERS";
    return "OTHER";
  }

  /* ---------- reading ---------- */
  function entriesOf(rig){
    return rig && Array.isArray(rig.peripherals) ? rig.peripherals.filter(x => x && x.inventoryItemId) : [];
  }
  function isActive(rig){ return entriesOf(rig).length > 0; }

  // Cost of a Vault item in RSD, or null when the owner marked it unknown.
  function itemCost(it){
    if (!it || it.costUnknown || amountOrNull(it.purchasePrice)===null) return null;
    return r2(inventoryAcquisitionCost(it, "RSD"));
  }

  function rowOf(x){
    const frozen = x.sold && typeof x.sold === "object" ? x.sold : null;
    const it = Store.get("inventory", x.inventoryItemId);
    const attachedRsd=frozen?num(frozen.attachedRsd):it?r2(inventoryAcquisitionCost({...it,purchasePrice:0},"RSD")):0;
    const purchaseRsd=frozen?frozen.purchaseRsd:itemCost(it)==null?null:r2(toRsd(it.purchasePrice,it.currency));
    const cost = frozen ? amountOrNull(frozen.cost) : itemCost(it);
    return {
      id: x.id, type: typeOf(x.type), inventoryItemId: x.inventoryItemId, item: it,
      label: frozen ? frozen.label : itemLabel(it), missing: !frozen && !it,
      cost, attachedRsd, purchaseRsd, postage:frozen?num(frozen.postage):it?num(PN_POSTAGE.costIn(it,"RSD")):0, known: cost !== null, salePrice: amountOrNull(x.salePrice), frozen: !!frozen,
      status: it ? it.status : null
    };
  }

  function saleOf(rig){
    const id = rig && rig.bundleSale && rig.bundleSale.saleId;
    return id ? Store.get("sales", id) : null;
  }

  /* The one money model. `core` is the plain rigDerived result (parts + build postage). */
  function model(rig, core){
    rig = rig || {};
    core = core || baseRigDerived(rig);
    const rows = entriesOf(rig).map(rowOf);
    const sale = rig.status === "SOLD" ? saleOf(rig) : null;
    const fz = sale && sale.bundle ? sale.bundle : null;
    const extrasCost = fz ? r2(fz.extrasCost) : r2(rows.reduce((t, r) => t + (r.known ? r.cost : r.attachedRsd), 0));
    const unknownCount = fz ? num(fz.unknownCount) : rows.filter(r => !r.known).length;
    const coreCost = fz ? r2(fz.coreCost) : r2(core.totalCost);
    const postage = fz ? fz.postage : r2(num(core.postage)+[...new Set(coreIds(rig))].reduce((sum,id)=>sum+num(PN_POSTAGE.costIn(Store.get("inventory",id),"RSD")),0));
    const corePrice = fz ? num(fz.corePrice) : Math.max(0, num(rig.expectedSalePrice));
    const bundlePrice = fz ? amountOrNull(fz.bundlePrice) : amountOrNull(rig.bundlePrice);
    const priced = rows.filter(r => r.salePrice !== null);
    const itemPrices = r2(priced.reduce((t, r) => t + r.salePrice, 0));
    const useBundle = bundlePrice !== null && bundlePrice > 0;
    let revenue = useBundle ? bundlePrice : r2(corePrice + itemPrices);
    let totalCost = r2(coreCost + extrasCost);
    if (sale) {
      // The Ledger record is the one source after a sale (the owner may correct it there).
      revenue = r2(toRsd(sale.buyerPrice, sale.currency));
      totalCost = r2(toRsd(saleDerived(sale).totalCost, sale.currency));
    }
    const coreRevenue = fz ? fz.coreRevenue : useBundle ? (priced.length === rows.length ? r2(bundlePrice - itemPrices) : null) : corePrice;
    const profit = r2(revenue - totalCost);
    return {
      extraPostage:r2(rows.reduce((sum,r)=>sum+r.postage,0)), active: rows.length > 0, rows, extrasCost, unknownCount, costComplete: unknownCount === 0, provisional: unknownCount > 0,
      partsCost: fz ? r2(fz.partsCost) : r2(coreCost-postage), postage, coreCost, corePrice, bundlePrice, useBundle,
      itemPrices, pricedCount: priced.length, revenueSource: useBundle ? "BUNDLE" : "ITEMS", revenue, coreRevenue,
      totalCost, profit, roi: Calc.roi(profit, totalCost), margin: Calc.profitMargin(profit, revenue),
      sold: !!sale, saleId: sale ? sale.id : null
    };
  }

  /* ---------- money everywhere: rigDerived and the budget card ---------- */
  const baseRigDerived = rigDerived;
  rigDerived = function(rig){
    const d = baseRigDerived.apply(this, arguments);
    if (!isActive(rig)) return d;
    const m = model(rig, d);
    return Object.assign({}, d, {
      coreCost: m.coreCost, extrasCost: m.extrasCost, extrasUnknown: m.unknownCount, costComplete: m.costComplete,
      revenue: m.revenue, totalCost: m.totalCost, profit: m.profit, roi: m.roi, margin: m.margin, bundle: m
    });
  };
  rigDerived.__pnBundleV1 = true;

  // Budget card: committed spend and Available are hardware budget and stay untouched (RADAR and the
  // allocation planner read them). Only the resale read (break-even, profit, margin) adds the extras.
  if (globalThis.PN_BUDGET && typeof PN_BUDGET.rigModel === "function" && !PN_BUDGET.rigModel.__pnBundleV1){
    const baseModel = PN_BUDGET.rigModel;
    const withExtras = function(rig){
      const m = baseModel.apply(this, arguments);
      if (!m || m.kind !== "rig" || !isActive(rig)) return m;
      const b = model(rig);
      const out = Object.assign({}, m, {extras: {cost: b.extrasCost, unknownCount: b.unknownCount, revenue: b.revenue, source: b.revenueSource}});
      if (b.revenue > 0){
        const breakEven = b.totalCost, target = b.revenue;
        out.resale = Object.assign({}, m.resale || {}, {
          target, source: b.useBundle ? "BUNDLE PRICE" : "SALE PRICE + EXTRAS", breakEven,
          profitBasis: target - breakEven, marginPct: (target - breakEven) / target * 100,
          cashRecovery: target - num(m.plannedCash), provisional: b.provisional
        });
      }
      return out;
    };
    withExtras.__pnBundleV1 = true;
    PN_BUDGET.rigModel = withExtras;
    globalThis.pnRigBudgetModel = withExtras;
  }

  /* ---------- assignment ---------- */
  function myRigOwns(id){
    const r = Store.load().myRig;
    return !!(r && r.slots && Object.keys(r.slots).some(k => r.slots[k] && r.slots[k].vaultId === id));
  }
  function coreIds(rig){
    const ids = [];
    (typeof RIG_SLOTS !== "undefined" ? RIG_SLOTS : []).forEach(k => rigInventoryItemIds(rig && rig.slots && rig.slots[k]).forEach(id => ids.push(id)));
    return ids;
  }
  // The saved rig (other than `exceptRigId`) that carries this item as an extra and is not sold.
  function ownerOf(itemId, exceptRigId){
    return Store.all("rigs").find(r => r && r.id !== exceptRigId && r.status !== "SOLD" && entriesOf(r).some(x => x.inventoryItemId === itemId)) || null;
  }

  function reserved(id){
    return !!(Store.get("inventory",id)?.bundleSaleId || ownerOf(id,null) ||
      (state.rigDraft && state.rigDraft.status!=="SOLD" && entriesOf(state.rigDraft).some(x=>x.inventoryItemId===id)));
  }
  function validateDraft(rig){
    if(coreIds(rig).some(reserved))return {ok:false,error:"Remove the peripheral from its bundle before using it as hardware."};
    const seen=new Set();
    for(const x of entriesOf(rig)){
      if(seen.has(x.inventoryItemId)||x.sold)return {ok:false,error:"Duplicate or already sold peripheral."};
      seen.add(x.inventoryItemId);
      const check=availability({...rig,peripherals:[]},Store.get("inventory",x.inventoryItemId));
      if(!check.ok)return check;
    }
    return {ok:true};
  }
  function availability(rig, it){
    if (!it) return {ok:false, error:"Vault item not found."};
    const name = itemLabel(it);
    if (TERMINAL.includes(it.status)) return {ok:false, error:name + " is already " + it.status.replace(/_/g, " ").toLowerCase() + "."};
    if (it.bundleSaleId) return {ok:false, error:name + " was already sold in a bundle."};
    if (Store.all("sales").some(s => s && s.inventoryItemId === it.id && saleActive(s))) return {ok:false, error:name + " is linked to a pending or completed sale."};
    if(it.status!=="IN_STORAGE" || it.assignedRigId || Store.all("rigs").some(r=>r.status!=="SOLD"&&coreIds(r).includes(it.id)) ||
       Store.all("projects").some(p=>!["SOLD","GIFTED","ABANDONED"].includes(p.status)&&(projectPartIds(p).includes(it.id)||(p.componentIds||[]).includes(it.id))))
      return {ok:false,error:name+" is not free in storage."};
    if (myRigOwns(it.id)) return {ok:false, error:name + " is installed in MY RIG."};
    if (it.assignedProjectId) return {ok:false, error:name + " is reserved on a build project."};
    if (it.assignedRigId && it.assignedRigId !== (rig && rig.id)) return {ok:false, error:name + " is assembled in another rig."};
    if (coreIds(rig).includes(it.id) || (it.assignedRigId && it.assignedRigId === (rig && rig.id))) return {ok:false, error:name + " is already a component of this rig."};
    if (entriesOf(rig).some(x => x.inventoryItemId === it.id)) return {ok:false, error:name + " is already included with this rig."};
    const other = ownerOf(it.id, rig && rig.id);
    if (other) return {ok:false, error:name + " is already included with " + rigName(other) + "."};
    return {ok:true};
  }

  function canEdit(rig){ return !!rig && rig.status !== "SOLD"; }

  function assign(rig, itemId, type){
    if (!canEdit(rig)) return {ok:false, error:"A sold rig's extras are frozen."};
    const it = Store.get("inventory", itemId), a = availability(rig, it);
    if (!a.ok) return a;
    if(state.rigDraft && state.rigDraft!==rig && (!rig.id||rig.id!==state.rigDraft.id) && entriesOf(state.rigDraft).some(x=>x.inventoryItemId===itemId))return refuse("Remove this item from the current draft first.");
    const entry = {id: uid(), type: TYPES.includes(type) ? type : guessType(it), inventoryItemId: it.id, salePrice: null};
    rig.peripherals = entriesOf(rig).concat([entry]);
    return {ok:true, entry};
  }

  // Removing an extra only takes it off this rig; the Vault item stays exactly as it is.
  function remove(rig, entryId){
    if (!canEdit(rig)) return {ok:false, error:"A sold rig's extras are frozen."};
    const before = entriesOf(rig), next = before.filter(x => x.id !== entryId);
    if (next.length === before.length) return {ok:false, error:"Extra not found."};
    rig.peripherals = next;
    if(!next.length)rig.bundlePrice=null;
    return {ok:true};
  }

  function setEntry(rig, entryId, patch){
    if (!canEdit(rig)) return {ok:false, error:"A sold rig's extras are frozen."};
    if("salePrice" in patch && patch.salePrice!=null && patch.salePrice!=="" && amountOrNull(patch.salePrice)===null)return refuse("Enter a valid sale price.");
    let hit = false;
    rig.peripherals = entriesOf(rig).map(x => {
      if (x.id !== entryId) return x;
      hit = true;
      const n = Object.assign({}, x);
      if ("type" in patch) n.type = typeOf(patch.type);
      if ("salePrice" in patch) n.salePrice = amountOrNull(patch.salePrice);
      return n;
    });
    return hit ? {ok:true} : {ok:false, error:"Extra not found."};
  }

  function setBundlePrice(rig, rsd){
    if (!canEdit(rig)) return {ok:false, error:"A sold rig's bundle price is frozen."};
    const v = amountOrNull(rsd);
    if(rsd!=null&&rsd!==""&&v===null)return refuse("Enter a valid bundle price.");
    rig.bundlePrice = v && v > 0 ? r2(v) : null;
    return {ok:true};
  }

  // The owner's cost for a Vault item: null = unknown, a number (even 0) = known, written to the Vault record.
  const paidFromCash=it=>!!(it && (it.acquisitionKind==="PURCHASED" || findTreasuryFlow(Store.load().treasury,"inventory",it.id,"ACQUISITION")));
  function setItemCost(itemId, rsd){
    const it=Store.get("inventory",itemId);
    if(!it||it.bundleSaleId||TERMINAL.includes(it.status)||Store.all("sales").some(s=>s.inventoryItemId===itemId&&saleActive(s)))return {ok:false,error:"Use the sale record for sold items."};
    const cost=amountOrNull(rsd),cash=paidFromCash(it);
    if(cost===null && (cash||!(rsd==null||rsd==="")))return {ok:false,error:"Enter the purchase cost. Use zero only for a free item."};
    if(cash && !(cost>0))return {ok:false,error:"A cash purchase needs its paid amount."};
    const purchasePrice=cost===null?null:convert(cost,"RSD",it.currency||"RSD");
    const patch={purchasePrice,costUnknown:cost===null,acquisitionKind:cash?"PURCHASED":"OWNED"};
    const saved=cash?Actions.updateInventory(itemId,patch):Store.update("inventory",itemId,patch);
    return saved && saved.ok!==false?{ok:true}:{ok:false,error:"Could not update item."};
  }
  // A new Vault item through the normal Parts Vault workflow (Actions.addInventory: timeline + Treasury purchase flow).
  function create(rig, data){
    if (!canEdit(rig)) return {ok:false, error:"A sold rig's extras are frozen."};
    data = data || {};
    const name = String(data.name || "").trim();
    if (!name) return {ok:false, error:"Name the item, e.g. 24-inch monitor."};
    const type = typeOf(data.type);
    const cost = amountOrNull(data.costRsd);
    const acquisitionKind=data.acquisitionKind==="PURCHASED"?"PURCHASED":"OWNED";
    if((data.costRsd!=null && data.costRsd!=="" && cost===null)||(acquisitionKind==="PURCHASED"&&!(cost>0)))return {ok:false,error:"Enter the amount paid for this purchase."};
    const it = Actions.addInventory({
      category: "OTHER", peripheralType: type, manufacturer: "", model: name,
      acquisitionKind, purchasePrice: cost === null ? null : r2(cost), costUnknown: cost === null, currency: "RSD",
      estimatedMarketValue: 0, purchaseDate: todayISO(), status: "IN_STORAGE", condition: "WORKING",
      source: "OTHER", notes: LABEL[type] + " · added from Rig Assembly extras"
    });
    if (!it) return {ok:false, error:"The Vault item could not be created."};
    const res = assign(rig, it.id, type);
    return res.ok ? {ok:true, item: it, entry: res.entry} : res;
  }

  function candidates(rig){
    return Store.all("inventory")
      .filter(it => it && availability(rig, it).ok)
      .map(it => ({it, peripheral: it.category === "OTHER" || !!it.peripheralType}))
      .sort((a, b) => (b.peripheral - a.peripheral) || itemLabel(a.it).localeCompare(itemLabel(b.it)));
  }

  /* ---------- sale ---------- */
  function checkSale(rig){
    if (!rig) return {ok:false, error:"Rig not found."};
    if (!SELLABLE.includes(rig.status)) return {ok:false, error:"Only an assembled, testing, ready, or listed rig can be marked sold."};
    if (Store.all("sales").some(s => s && s.rigId === rig.id && String(s.saleState || "COMPLETED").toUpperCase() !== "CANCELLED"))
      return {ok:false, error:rigName(rig) + " already has a sale record."};
    const draft=validateDraft(rig);
    if(!draft.ok)return draft;
    const vault=validateRigVault(rig,true);
    if(!vault.ok)return vault;
    const seen = new Set();
    for (const k of RIG_SLOTS) {
      for (const id of rigInventoryItemIds(rig.slots && rig.slots[k])) {
        const it = Store.get("inventory", id);
        if (!it) return {ok:false, error:"A rig component no longer exists (" + k + ")."};
        if (TERMINAL.includes(it.status)) return {ok:false, error:itemLabel(it) + " is already retired and cannot be sold again."};
        if (Store.all("sales").some(s => s && s.inventoryItemId === id && String(s.saleState || "COMPLETED").toUpperCase() !== "CANCELLED")) return {ok:false, error:itemLabel(it) + " already has a sale record."};
        seen.add(id);
      }
    }
    for (const x of entriesOf(rig)) {
      const it = Store.get("inventory", x.inventoryItemId);
      if (!it) return {ok:false, error:"An included extra no longer exists in Parts Vault. Remove it first."};
      if (seen.has(it.id)) return {ok:false, error:itemLabel(it) + " is counted twice in this rig."};
      seen.add(it.id);
      if (TERMINAL.includes(it.status) || it.bundleSaleId) return {ok:false, error:itemLabel(it) + " is already sold and cannot be sold again."};
      if (Store.all("sales").some(s => s && s.inventoryItemId === it.id && saleActive(s))) return {ok:false, error:itemLabel(it) + " already has its own sale record."};
      const other = ownerOf(it.id, rig.id);
      if (other) return {ok:false, error:itemLabel(it) + " is also included with " + rigName(other) + "."};
      if (it.assignedProjectId) return {ok:false, error:itemLabel(it) + " is reserved on a build project."};
      if (it.assignedRigId && it.assignedRigId !== rig.id) return {ok:false, error:itemLabel(it) + " is assembled in another rig."};
      if (myRigOwns(it.id)) return {ok:false, error:itemLabel(it) + " is installed in MY RIG."};
    }
    return {ok:true};
  }

  function warning(rig){
    if(!isActive(rig))return "";
    const m=model(rig);
    if(!m.provisional)return "";
    const value=v=>r2(v).toFixed(2)+" RSD";
    return ["Confirm provisional sale · "+rigName(rig),"Total revenue  "+value(m.revenue),"Known investment  "+value(m.totalCost),
      "Unknown acquisition costs",...m.rows.filter(x=>!x.known).map(x=>"• "+x.label),
      "Provisional profit  "+value(m.profit),"",
      "Confirming marks the rig and included items sold. Treasury receives the sale once and pays "+value(PN_BUDGET.rigModel(rig).plannedCash)+" for new parts and postage.",
      "Profit, ROI and margin remain provisional until costs are corrected in the Ledger. Confirm only after payment and handover."].join("\n");
  }
  // The existing synchronous sale actions persist after each sub-step. Publish one complete
  // ledger to storage and the cloud queue, or restore the pre-operation state on failure.
  function commitBundle(run){
    const previous=Store.load(), persist=Store.persist;
    if(Store._writeLocked)return refuse("Ledger is locked.");
    Store._data=JSON.parse(JSON.stringify(previous));
    try{
      let result;
      Store.persist=()=>true;
      try {result=run();} finally {Store.persist=persist;}
      if(result?.ok===false){Store._data=previous;return result;}
      if(Store.persist()===false){
        Store._data=previous;
        return refuse("Bundle could not be saved. No changes were applied.");
      }
      return result;
    }catch(err){Store._data=previous;throw err;}
  }
  function sellBundle(rigId,confirmation){
    const rig = Store.get("rigs", rigId);
    const chk = checkSale(rig);
    if (!chk.ok) return chk;
    const m = model(rig);
    if (!(m.revenue > 0)) return {ok:false, error:"Set the bundle price or the sale price before selling a rig with extras."};
    if(m.useBundle&&m.itemPrices>m.revenue)return {ok:false,error:"Allocated prices exceed bundle revenue."};
    const message=warning(rig);
    if(message && confirmation!==message)return {ok:false,error:"Confirm the provisional sale first.",warning:message};
    const today = todayISO();
    const core = [];
    RIG_SLOTS.forEach(k => rigInventoryItemIds(rig.slots[k]).forEach(id => { const it = Store.get("inventory", id); if (it) core.push({inventoryItemId: id, priorStatus: it.status}); }));
    const extras = m.rows.map(r => ({
      postage:r.postage,purchaseRsd:r.purchaseRsd,attachedRsd:r.attachedRsd,entryId: r.id, inventoryItemId: r.inventoryItemId, type: r.type, label: r.label, cost: r.cost, costKnown: r.known, salePrice: r.salePrice,
      acquisitionKind:paidFromCash(r.item)?"PURCHASED":"OWNED", priorStatus: r.item.status, priorAssignedRigId: r.item.assignedRigId || null, priorAssignedProjectId: r.item.assignedProjectId || null
    }));
    const bundle = {
      v: 1, frozenAt: nowISO(), revenueSource: m.revenueSource, bundlePrice: m.useBundle ? m.bundlePrice : null,
      corePrice: m.corePrice, coreRevenue: m.coreRevenue, itemPrices: m.itemPrices,
      partsCost: m.partsCost, postage: m.postage, coreCost: m.coreCost, extrasCost: m.extrasCost,
      unknownCount: m.unknownCount, costComplete: m.costComplete, extras, core, priorRigStatus: rig.status
    };
    const result=baseMarkRigSold(rigId);
    if(!result?.ok)return result;
    const sale=Store.all("sales").find(s=>s.rigId===rigId&&saleActive(s));
    Store.update("sales",sale.id,{bundle,bundleAtSale:JSON.parse(JSON.stringify(bundle)),notes:"Bundle with "+extras.length+" included items."});
    extras.forEach(x => Store.update("inventory", x.inventoryItemId, {status: "SOLD", saleTransactionId: sale.id, bundleSaleId: sale.id, bundleRigId: rig.id}));
    const frozen = entriesOf(rig).map(x => {
      const s = extras.find(e => e.entryId === x.id) || {};
      return Object.assign({}, x, {sold: {label: s.label, cost: s.cost, postage:s.postage, attachedRsd:s.attachedRsd, purchaseRsd:s.purchaseRsd, costKnown: !!s.costKnown}});
    });
    Store.update("rigs",rig.id,{peripherals:frozen,bundleSale:{saleId:sale.id,revenue:m.revenue,coreCost:m.coreCost,extrasCost:m.extrasCost,unknownCount:m.unknownCount,at:today}});
    return {ok:true,saleId:sale.id,bundle:true};
  }

  const baseMarkRigSold = Actions.markRigSold.bind(Actions);
  Actions.markRigSold = function(rigId){
    const rig = Store.get("rigs", rigId);
    if (rig && isActive(rig)) return commitBundle(()=>sellBundle(rigId,arguments[1]));
    // Core-only rigs keep the original path, plus one guard against a second sale record.
    if (rig && Store.all("sales").some(s => s && s.rigId === rigId && String(s.saleState || "COMPLETED").toUpperCase() !== "CANCELLED"))
      return {ok:false, error:rigName(rig) + " already has a sale record."};
    return baseMarkRigSold.apply(this, arguments);
  };

  // Deleting a bundle sale in the Ledger undoes it: Treasury (inner wrappers) drops the one credit,
  // then the rig, its parts and its extras return to their state before the sale (only if still sold by it).
  const baseRemoveSale = Actions.removeSale.bind(Actions);
  Actions.removeSale = function(id){
    const sale = Store.get("sales", id);
    if(!sale?.bundle)return baseRemoveSale.apply(this,arguments);
    return commitBundle(()=>reverseBundle(sale));
  };
  function reverseBundle(sale){
    const b=sale.bundle;
    const result=baseRemoveSale(sale.id);
    if(result?.ok===false)return result;
    (b.extras || []).forEach(x => {
      const it = Store.get("inventory", x.inventoryItemId);
      if (!it || it.bundleSaleId !== sale.id) return;
      Store.update("inventory", it.id, {status: x.priorStatus || "IN_STORAGE", saleTransactionId: null, bundleSaleId: null, bundleRigId: null});
    });
    (b.core || []).forEach(c => {
      const it = Store.get("inventory", c.inventoryItemId);
      if (it && it.status === "SOLD") Store.update("inventory", it.id, {status: c.priorStatus || "IN_STORAGE"});
    });
    const rig = Store.get("rigs", sale.rigId);
    if (rig && rig.bundleSale && rig.bundleSale.saleId === sale.id) {
      Store.update("rigs", rig.id, {
        status: b.priorRigStatus || "ASSEMBLED", salePrice: null, saleDate: null, bundleSale: null,
        peripherals: entriesOf(rig).map(x => { const n = Object.assign({}, x); delete n.sold; return n; })
      });
      Timeline.log("RIG_STATUS", rigName(rig) + " sale reversed", "Bundle sale deleted; rig, parts and extras restored.", todayISO(), "rig", rig.id);
    }
    return result;
  };

  // A part sold inside a bundle, or included with an open rig, cannot get a second, separate sale.
  if (typeof Actions.markInventorySold === "function"){
    const baseSellItem = Actions.markInventorySold.bind(Actions);
    Actions.markInventorySold = function(id){
      const it = Store.get("inventory", id);
      if(it&&it.costUnknown)return {ok:false,error:"Record the acquisition cost or confirm zero before selling independently."};
      if (it && it.bundleSaleId) return {ok:false, error:itemLabel(it) + " was sold in a rig bundle. Edit that sale in the Ledger."};
      const owner = it && ownerOf(it.id, null);
      if (owner) return {ok:false, error:itemLabel(it) + " is included with " + rigName(owner) + ". Remove it from that rig's extras first."};
      if(reserved(id))return refuse("Remove this item from the open bundle first.");
      return baseSellItem.apply(this, arguments);
    };
  }

  // Projects, MY RIG and rig assembly cannot take an item another rig already includes as an extra.
  if (typeof Actions.partAvailability === "function"){
    const baseAvail = Actions.partAvailability;
    Actions.partAvailability = function(item){
      const res = baseAvail.apply(this, arguments);
      if (!res || !res.ok || !item) return res;
      const owner = ownerOf(item.id, null);
      return owner ? {ok:false, error:itemLabel(item) + " is included as an extra with " + rigName(owner) + "."} : res;
    };
  }

  const refuse=error=>({ok:false,error});
  const updateItem=Actions.updateInventory.bind(Actions);
  Actions.updateInventory=function(id,data){
    const item=Store.get("inventory",id);
    if (!item) return updateItem(id,data);
    const next={...item,...data};
    if(reserved(id) && ["status","assignedRigId","assignedProjectId","bundleSaleId","saleTransactionId"].some(k=>(next[k]||null)!==(item[k]||null)))
      return refuse("Remove the item from its bundle first.");
    if(item.bundleSaleId && (next.purchasePrice!==item.purchasePrice || next.currency!==item.currency || next.costUnknown!==item.costUnknown))
      return refuse("Correct this cost on the bundle sale in Ledger.");
    if(item.acquisitionKind && item.acquisitionKind!==next.acquisitionKind)return refuse("Acquisition type cannot be changed.");
    if(item.acquisitionKind==="PURCHASED" && !(next.purchasePrice>0))return refuse("A new purchase must have a paid amount.");
    if(item.costUnknown && data.costUnknown!==false && data.purchasePrice!=null)
      data={...data,purchasePrice:data.purchasePrice>0?data.purchasePrice:null,costUnknown:!(data.purchasePrice>0)};
    return updateItem(id,data);
  };
  function checkLink(data,id){
    if(data.inventoryItemId && (reserved(data.inventoryItemId)||Store.get("inventory",data.inventoryItemId)?.costUnknown))
      return refuse("Remove the item from its bundle and verify its cost before selling separately.");
    if(data.rigId && isActive(Store.get("rigs",data.rigId)) && !id)return refuse("Use Mark sold on the bundle.");
    if((data.inventoryItemId||data.rigId) && Store.all("sales").some(s=>s.id!==id&&saleActive(s)&&
       ((data.inventoryItemId&&s.inventoryItemId===data.inventoryItemId)||(data.rigId&&s.rigId===data.rigId))))
      return refuse("This item already has a sale.");
  }
  const addSale=Actions.addSale.bind(Actions),updateSale=Actions.updateSale.bind(Actions);
  Actions.addSale=data=>checkLink(data)||addSale(data);
  Actions.updateSale=function(id,data){
    const sale=Store.get("sales",id), next={...sale,...data};
    const problem=checkLink(next,id);
    if(problem)return problem;
    if(!sale?.bundle)return updateSale(id,data);
    if(next.rigId!==sale.rigId||next.inventoryItemId||next.projectId||next.currency!=="RSD"||
       next.saleState!=="COMPLETED"||next.saleType!=="RIG"||saleDispositionResolved(next)!=="SALE"||
       next.originalInvestment!==sale.originalInvestment||Number(next.additionalCosts||0)!==Number(sale.additionalCosts||0))
      return refuse("Use the bundle correction below for costs. Reverse the sale before changing its type or links.");
    if(!(next.buyerPrice>0)||next.buyerPrice<sale.bundle.itemPrices)return refuse("Revenue must cover the allocated prices.");
    const bundle={...sale.bundle};
    if(bundle.bundlePrice!=null)bundle.bundlePrice=next.buyerPrice;
    else bundle.corePrice=r2(next.buyerPrice-bundle.itemPrices);
    if(bundle.coreRevenue!=null)bundle.coreRevenue=r2(next.buyerPrice-bundle.itemPrices);
    return commitBundle(()=>revisePrice(id,next,bundle,sale));
  };
  function revisePrice(id,next,bundle,sale){
    const result=updateSale(id,{buyerPrice:next.buyerPrice,saleDate:next.saleDate,notes:next.notes,bundle});
    const rig=Store.get("rigs",sale.rigId);
    if(rig && result && result.ok!==false)Store.update("rigs",rig.id,{salePrice:next.buyerPrice,saleDate:next.saleDate,bundleSale:{...rig.bundleSale,revenue:next.buyerPrice}});
    return result;
  };

  // Corrections change historical basis only. Preserve the original receipt and append every adjustment.
  function correctCost(...args){return commitBundle(()=>applyCorrection(...args));}
  function applyCorrection(saleId,itemId,amount,note){
    const sale=Store.get("sales",saleId), b=sale?.bundle, x=b?.extras.find(row=>row.inventoryItemId===itemId);
    const rig=sale&&Store.get("rigs",sale.rigId), it=Store.get("inventory",itemId);
    if(!x||!it||it.status!=="SOLD"||it.bundleSaleId!==saleId||rig?.bundleSale?.saleId!==saleId||!saleIsCompleted(sale))
      return refuse("The bundle changed. Reopen its sale.");
    if(x.acquisitionKind!=="OWNED"||paidFromCash(it))return refuse("Reverse the sale before editing a cash purchase.");
    const reason=String(note||"").trim();
    if(!reason||amountOrNull(amount)===null)return refuse("Enter a non-negative historical cost and a reason.");
    const toRsd=r2(amount),fromRsd=x.purchaseRsd;
    if(fromRsd===toRsd)return refuse("Cost is unchanged.");
    const cost=r2(toRsd+x.attachedRsd);
    const extras=b.extras.map(row=>row===x?{...x,cost,purchaseRsd:toRsd,costKnown:true}:row);
    const extrasCost=r2(extras.reduce((n,row)=>n+(row.cost??row.attachedRsd),0)),unknownCount=extras.filter(row=>!row.costKnown).length;
    const bundle={...b,extras,extrasCost,unknownCount,costComplete:!unknownCount};
    const originalInvestment=r2(b.coreCost+extrasCost);
    const correction={id:uid(),at:nowISO(),inventoryItemId:itemId,fromRsd,toRsd,reason,priorInvestment:sale.originalInvestment,originalInvestment};
    Store.update("sales",saleId,{originalInvestment,bundle,bundleAdjustments:[...(sale.bundleAdjustments||[]),correction]});
    Store.update("inventory",itemId,{costUnknown:false,purchasePrice:convert(toRsd,"RSD",it.currency||"RSD"),acquisitionKind:"OWNED"});
    Store.update("rigs",rig.id,{bundleSale:{...rig.bundleSale,extrasCost,unknownCount},
      peripherals:entriesOf(rig).map(p=>p.inventoryItemId!==itemId?p:{...p,sold:{...p.sold,cost,purchaseRsd:toRsd,costKnown:true}})});
    Timeline.log("RIG_STATUS",rigName(rig)+" · historical cost corrected",x.label+" · "+(fromRsd??"Unknown")+" → "+toRsd+" RSD · "+reason,todayISO(),"rig",rig.id);
    return {ok:true};
  }
  function salePanel(sale){
    if(!sale?.bundle)return "";
    const b=sale.bundle,fmt=v=>v==null?"Unknown":r2(v)+" RSD";
    const post=r2(b.extras.reduce((sum,x)=>sum+num(x.postage),0)),d=saleDerived(sale);
    const partial=b.unknownCount>0;
    return '<section style="flex:1 0 100%;border-top:1px solid #514358;padding-top:14px" data-bundle-ledger><b>Peripherals &amp; extras</b>'+
      '<p class="hint">Core hardware '+fmt(b.partsCost)+' · Peripherals '+(partial&&post===b.extrasCost?"Unknown":fmt(b.extrasCost-post)+(partial?" + unknown":""))+' · Postage '+fmt(b.postage+post)+'</p>'+
      '<p><b>'+(partial?'Known investment ':'Total investment ')+fmt(d.totalCost)+'</b> · '+(partial?'Provisional profit ':'Profit ')+fmt(d.profit)+'</p>'+
      (partial?'<p style="color:var(--yellow)">Profit, ROI and margin remain provisional until all costs are known.</p>':'')+
      b.extras.map(x=>'<div style="padding:10px 0"><strong>'+esc(x.label)+'</strong> · '+fmt(x.cost)+' · '+(x.salePrice==null?'Included in bundle':'Allocated '+fmt(x.salePrice))+
        (x.acquisitionKind==="OWNED"?'<details data-adjust-item="'+esc(x.inventoryItemId)+'"><summary>Correct historical cost</summary><p class="hint">Purchase only, excluding postage and repairs. Zero means free. Treasury stays unchanged.</p>'+
         '<input aria-label="Original cost in RSD" data-adjust-cost type="number" min="0" step="0.01" placeholder="RSD" style="max-width:130px"> '+
         '<input data-adjust-reason aria-label="Reason for correction" placeholder="Reason for correction"> <button type="button" class="btn btn-sm" data-adjust-sale="'+esc(sale.id)+'">Record correction</button></details>':'')+'</div>').join("")+
      (sale.bundleAdjustments||[]).map(a=>'<p class="hint">'+esc(a.at.slice(0,10))+' · '+esc(b.extras.find(x=>x.inventoryItemId===a.inventoryItemId)?.label)+' · '+fmt(a.fromRsd)+' → '+fmt(a.toRsd)+' · '+esc(a.reason)+'</p>').join("")+'</section>';
  }

  /* ---------- Ledger, exports ---------- */
  if (typeof saleSourceResolved === "function" && !saleSourceResolved.__pnBundleV1){
    const baseSource = saleSourceResolved;
    saleSourceResolved = function(sale){
      const s = baseSource.apply(this, arguments);
      if (!sale || !sale.bundle) return s;
      return s + " · BUNDLE +" + (sale.bundle.extras || []).length + (sale.bundle.costComplete === false ? " · COST INCOMPLETE" : "");
    };
    saleSourceResolved.__pnBundleV1 = true;
  }
  if (typeof CSV_EXPORTS !== "undefined"){
    const sc = CSV_EXPORTS.sales && CSV_EXPORTS.sales.columns;
    if (Array.isArray(sc) && !sc.some(c => c.label === "Bundle Extras")){
      const at = Math.max(0, sc.findIndex(c => c.label === "Notes"));
      sc.splice(at, 0,
        {label: "Bundle Extras", get: s => s.bundle ? (s.bundle.extras || []).map(x => LABEL[typeOf(x.type)] + ": " + x.label).join("; ") : ""},
        {label: "Extras Cost (RSD)", get: s => s.bundle ? s.bundle.extrasCost : ""},
        {label: "Cost Status", get: s => s.bundle ? (s.bundle.costComplete ? "COMPLETE" : "PROVISIONAL (" + s.bundle.unknownCount + " unknown)") : ""});
    }
    const ic = CSV_EXPORTS.inventory && CSV_EXPORTS.inventory.columns;
    if (Array.isArray(ic) && !ic.some(c => c.label === "Peripheral Type")){
      const at = Math.max(0, ic.findIndex(c => c.label === "Notes"));
      ic.splice(at, 0,
        {label: "Peripheral Type", get: it => it.peripheralType || ""},
        {label: "Cost Known", get: it => it.costUnknown ? "NO" : "YES"});
    }
  }

  /* ---------- listing text (extras appended, the standard lines unchanged) ---------- */
  function listingBlock(rig, lang){
    const rows = entriesOf(rig).map(rowOf);
    if (!rows.length) return "";
    const sr = lang === "sr", L = sr ? LABEL_SR : LABEL, m = model(rig);
    const out = [sr ? "Uz računar:" : "Included extras:"];
    rows.forEach(r => out.push("- " + L[r.type] + ": " + r.label + (!m.useBundle && r.salePrice ? " (" + eurOf(r.salePrice) + ")" : "")));
    if (m.useBundle) { out.push(""); out.push((sr ? "Cena kompleta (računar + oprema): " : "Bundle price (PC + extras): ") + eurOf(m.bundlePrice)); }
    return out.join("\n");
  }
  function withListing(text, rig, lang){
    const block = listingBlock(rig, lang);
    if (!block || typeof text !== "string" || !text || text.indexOf(block.split("\n")[0]) > -1) return text;
    const head = block.split("\n\n")[0], tail = block.split("\n\n")[1] || "";
    const at = text.search(/\n\n(Price|Cena): /);
    let out = at >= 0 ? text.slice(0, at) + "\n\n" + head + text.slice(at) : text + "\n\n" + head;
    if (tail) out += "\n" + tail;
    return out;
  }
  let listingPending = false;
  if (typeof document !== "undefined" && document.addEventListener)
    document.addEventListener("click", e => { if (e.target && e.target.closest && e.target.closest("[data-bw-copy-listing]")) listingPending = true; }, true);
  if (typeof rigCopyText === "function" && !rigCopyText.__pnBundleV1){
    const baseCopy = rigCopyText;
    rigCopyText = function(text){
      if (listingPending) {
        listingPending = false;
        let lang = "en"; try { if (localStorage.getItem("pn_bw_listing_lang") === "sr") lang = "sr"; } catch (_e) {}
        text = withListing(text, state.rigDraft, lang);
      }
      return baseCopy.apply(this, [text].concat(Array.prototype.slice.call(arguments, 1)));
    };
    rigCopyText.__pnBundleV1 = true;
  }

  /* ---------- Rig Assembly panel (render is read-only) ---------- */
  const eurText = rsd => globalThis.PN_RIG_EUR ? PN_RIG_EUR.eurText(rsd) : String(r2(rsdToEur(rsd)));
  function readEntry(raw){
    const t = String(raw == null ? "" : raw).trim();
    if (!t) return {ok:true, rsd:null};
    if (globalThis.PN_RIG_EUR) { const r = PN_RIG_EUR.readEntry(t, "EUR"); return r.ok ? {ok:true, rsd:r.rsd} : {ok:false}; }
    const n = Number(t.replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? {ok:true, rsd:eurToRsd(n)} : {ok:false};
  }
  const typeSelect = (attr, val, id) => '<select ' + attr + '="' + esc(id) + '" aria-label="Extra type">' + TYPES.map(t => '<option value="' + t + '"' + (t === val ? " selected" : "") + ">" + LABEL[t] + "</option>").join("") + "</select>";
  const tone = v => v >= 0 ? "pos" : "neg";
  let uiOpen = false;

  function summaryHtml(rig, m){
    const cell = (k, v, sub, cls) => '<div class="pn-bx-cell' + (cls ? " " + cls : "") + '"><span>' + k + "</span><b>" + v + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</div>";
    const unknown = m.unknownCount ? m.unknownCount + " extra cost" + (m.unknownCount === 1 ? "" : "s") + " unknown" : "";
    const profitLabel = m.provisional ? "Provisional surplus" : (m.sold ? "Profit" : "Expected profit");
    const revSub = m.sold ? "From the Ledger sale" : m.useBundle ? "Bundle price, counted once" + (m.pricedCount ? " · item prices are its split" : "") : "Sale price" + (m.pricedCount ? " + " + m.pricedCount + " item price" + (m.pricedCount === 1 ? "" : "s") : "");
    return '<div class="pn-bx-sum" data-bundle-preview data-bundle-revenue="' + m.revenue + '" data-bundle-cost="' + m.totalCost + '" data-bundle-profit="' + m.profit + '" data-bundle-unknown="' + m.unknownCount + '">' +
      cell("Core hardware", rigMoneyTip(m.partsCost), "Postage " + eurOf(m.postage+m.extraPostage) + " · all items") +
      cell("Peripherals", m.unknownCount && m.extrasCost===m.extraPostage ? "Unknown" : rigMoneyTip(m.extrasCost-m.extraPostage), unknown || "All costs known", m.unknownCount ? "is-warn" : "") +
      cell(m.provisional?"Known investment":"Total investment", rigMoneyTip(m.totalCost), "Break-even · incl. postage") +
      cell("Revenue", rigMoneyTip(m.revenue), revSub) +
      cell(profitLabel, '<span class="' + tone(m.profit) + '">' + rigMoneyTip(m.profit) + "</span>", m.provisional ? "Excludes unknown costs" : "") +
      cell("ROI · margin", pct(m.roi) + " · " + pct(m.margin), m.provisional ? "Provisional" : "") +
      "</div>";
  }

  function panelHtml(rig){
    if (!rig || !rig.slots) return "";
    const m = model(rig), sold = rig.status === "SOLD";
    if (sold && !m.active) return "";
    const rows = m.rows.map(r => {
      const warn = r.missing ? "Vault item deleted · remove it" : (!r.frozen && r.item && (TERMINAL.includes(r.item.status) || r.item.bundleSaleId)) ? "Already sold · remove it" : "";
      const cost = sold
        ? '<span class="pn-bx-ro">' + (r.known ? rigMoneyTip(r.cost) : "Unknown") + "</span>"
        : '<input type="text" inputmode="decimal" class="rig-price-input" data-bundle-cost="' + esc(r.inventoryItemId) + '" value="' + (r.known ? esc(eurText(r.purchaseRsd)) : "") + '" placeholder="Unknown" aria-label="Cost of ' + esc(r.label) + ' in EUR, blank if unknown" title="Saves to Parts Vault. Leave blank when the cost is unknown; 0 means it cost nothing."' + (r.missing ? " disabled" : "") + ">";
      const price = sold
        ? '<span class="pn-bx-ro">' + (r.salePrice !== null ? rigMoneyTip(r.salePrice) : "—") + "</span>"
        : '<input type="text" inputmode="decimal" class="rig-price-input" data-bundle-price="' + esc(r.id) + '" value="' + (r.salePrice !== null ? esc(eurText(r.salePrice)) : "") + '" placeholder="Optional" aria-label="Sale price of ' + esc(r.label) + ' in EUR">';
      return '<div class="pn-bx-row" data-bundle-row="' + esc(r.id) + '" data-bundle-known="' + (r.known ? "1" : "0") + '">' +
        '<span class="pn-bx-type">' + (sold ? esc(LABEL[r.type]) : typeSelect("data-bundle-type", r.type, r.id)) + "</span>" +
        '<span class="pn-bx-name"><b>' + esc(r.label) + "</b>" + (r.known ? "" : '<em class="pn-bx-unknown">Cost unknown</em>') + (warn ? '<em class="pn-bx-warn">' + esc(warn) + "</em>" : "") + "</span>" +
        '<label class="pn-bx-money"><small>' + (paidFromCash(r.item)?"Paid · cash €":"Original cost €") + '</small>' + cost + "</label>" +
        '<label class="pn-bx-money"><small>Sale price €</small>' + price + "</label>" +
        (sold ? "" : '<button type="button" class="pn-bx-x" data-bundle-remove="' + esc(r.id) + '" title="Take off this rig. The item stays in Parts Vault." aria-label="Remove ' + esc(r.label) + ' from this rig">Remove</button>') +
        "</div>";
    }).join("");
    let add = "";
    if (!sold) {
      const opts = candidates(rig).map(c => '<option value="' + esc(c.it.id) + '">' + esc(itemLabel(c.it)) + (c.it.costUnknown ? " · cost unknown" : " · " + eurOf(itemCost(c.it))) + "</option>").join("");
      add = '<div class="pn-bx-add">' +
        '<div class="pn-bx-addrow"><span class="pn-bx-k">From Parts Vault</span>' +
          '<select data-bundle-pick aria-label="Vault item to include"><option value="">' + (opts ? "Choose an item…" : "No free Vault items") + "</option>" + opts + "</select>" +
          typeSelect("data-bundle-pick-type", "MONITOR", "") +
          '<button type="button" class="pn-bx-btn" data-bundle-add' + (opts ? "" : " disabled") + ">Include</button></div>" +
        '<div class="pn-bx-addrow"><span class="pn-bx-k">New Vault item</span>' +
          typeSelect("data-bundle-new-type", "MONITOR", "") +
          '<input type="text" data-bundle-new-name placeholder="e.g. 24-inch monitor" aria-label="New item name">' +
          '<select data-bundle-kind aria-label="Acquisition type"><option value="OWNED">Already owned</option><option value="PURCHASED">Buy from Treasury</option></select>' +
          '<input type="text" inputmode="decimal" class="rig-price-input" data-bundle-new-cost placeholder="Cost € · blank = unknown" aria-label="Cost in EUR, blank if unknown">' +
          '<button type="button" class="pn-bx-btn" data-bundle-create>Create and include</button></div>' +
        "</div>";
    }
    const bundle = m.active ? '<div class="pn-bx-bundle"><label><span>Bundle price €</span>' +
      (sold ? '<b>' + (m.bundlePrice ? rigMoneyTip(m.bundlePrice) : "—") + "</b>"
        : '<input type="text" inputmode="decimal" class="rig-price-input" data-bundle-bundleprice value="' + (m.bundlePrice ? esc(eurText(m.bundlePrice)) : "") + '" placeholder="Optional · PC + extras" aria-label="Bundle price for PC and extras in EUR">') +
      "</label><p>" + (m.useBundle ? "The bundle price is the one revenue figure; it replaces the PC price and item prices." : "Without a bundle price, revenue is the PC sale price plus any item prices.") + "</p></div>" : "";
    // Collapsed while empty so the editor still fits one screen; open as soon as the rig has extras.
    const open = m.active || uiOpen;
    const status = m.active ? m.rows.length + " included" + (m.unknownCount ? " · " + m.unknownCount + " cost unknown" : "") + (m.useBundle ? " · bundle " + eurOf(m.bundlePrice) : "") : "Optional · none";
    return '<details class="panel pn-bx" data-bundle-panel' + (sold ? ' data-bundle-sold="1"' : "") + (open ? " open" : "") + '>' +
      '<summary class="panel-head"><h2>Peripherals &amp; extras</h2><span class="pn-bx-status">' + esc(status) + '</span><span class="pn-bx-note">Sold with the rig · never part of performance, Build Check or ratings</span></summary>' +
      (rows ? '<div class="pn-bx-rows">' + rows + "</div>" : '<p class="pn-bx-empty">No extras. Add a monitor, keyboard, mouse, headset, speakers or other accessories to sell them with this rig.</p>') +
      add + bundle + (m.active ? (sold ? '<div class="pn-bx-k pn-bx-frozen">Frozen at sale · edit amounts in the Ledger</div>' : '<div class="pn-bx-k">Sale preview</div>') + summaryHtml(rig, m) : "") +
      "</details>";
  }

  const route = typeof ROUTES !== "undefined" ? ROUTES.find(r => r && r.key === "rigbuild") : null;
  if (route && !route.__pnBundleV1){
    route.__pnBundleV1 = true;
    const prevRender = route.render;
    route.render = function(){
      let html = String(prevRender.apply(this, arguments));
      const rig = state.rigDraft;
      if (!rig || !rig.slots || html.indexOf("rig-slot-row") < 0) return html;
      let panel = "";
      try { panel = panelHtml(rig); } catch (err) { console.error("[PROFITNODE bundle] panel skipped", err); return html; }
      if (!panel) return html;
      try {
        const tpl = document.createElement("template");
        tpl.innerHTML = html;
        const frag = tpl.content;
        const host = frag && frag.querySelector && (frag.querySelector(".bw-ws-main") || frag.querySelector('.pn-rig-cmd.content[data-rig-view="editor"]'));
        if (host) {
          const comp = host.querySelector(":scope>.panel");
          const box = document.createElement("div");
          box.innerHTML = panel;
          const node = box.firstElementChild || box.firstChild;
          if (node) {
            if (comp && comp.nextSibling) host.insertBefore(node, comp.nextSibling); else host.appendChild(node);
            return tpl.innerHTML;
          }
        }
      } catch (_e) {}
      const end = html.lastIndexOf("</div>");
      return end > -1 ? html.slice(0, end) + panel + html.slice(end) : html + panel;
    };
  }

  function rerender(){ if (typeof render === "function") render(); }
  function notice(res){ if (res && !res.ok && typeof setRigNotice === "function") setRigNotice("err", res.error); else rerender(); }
  if (typeof document !== "undefined" && document.addEventListener){
    document.addEventListener("click", ev => {
      const t = ev.target && ev.target.closest ? ev.target : null;
      if (!t) return;
      const rig = state.rigDraft;
      const adjust=t.closest("[data-adjust-sale]");
      if(adjust){
        ev.preventDefault();
        const box=adjust.closest("[data-adjust-item]"), amount=box.querySelector("[data-adjust-cost]").value,reason=box.querySelector("[data-adjust-reason]").value;
        if(amountOrNull(amount)===null||!reason.trim())return alert("Enter a cost and a reason.");
        if(!confirm("Record an acquisition cost of "+r2(amount)+" RSD? Profit will be recalculated. Cash stays unchanged. Unsaved form edits will be discarded."))return;
        const result=correctCost(adjust.dataset.adjustSale,box.dataset.adjustItem,amount,reason);
        if(!result.ok)return alert(result.error);
        if(state.modal)delete state.modal.live;
        return rerender();
      }
      const sum = t.closest(".pn-bx>summary");
      if (sum) { const d = sum.parentElement; uiOpen = !(d && d.open); return; }
      const rm = t.closest("[data-bundle-remove]");
      if (rm && rig) { ev.preventDefault(); return notice(remove(rig, rm.getAttribute("data-bundle-remove"))); }
      const add = t.closest("[data-bundle-add]");
      if (add && rig) {
        ev.preventDefault();
        const box = add.closest(".pn-bx-addrow"), sel = box && box.querySelector("[data-bundle-pick]"), ty = box && box.querySelector("[data-bundle-pick-type]");
        if (!sel || !sel.value) return notice({ok:false, error:"Choose a Vault item to include."});
        return notice(assign(rig, sel.value, ty ? ty.value : null));
      }
      const mk = t.closest("[data-bundle-create]");
      if (mk && rig) {
        ev.preventDefault();
        const box = mk.closest(".pn-bx-addrow");
        const name = box && box.querySelector("[data-bundle-new-name]"), ty = box && box.querySelector("[data-bundle-new-type]"), cost = box && box.querySelector("[data-bundle-new-cost]");
        const c = readEntry(cost ? cost.value : "");
        if(c.ok && c.rsd>0 && box.querySelector("[data-bundle-kind]").value==="PURCHASED" && !window.confirm("Record a new purchase and deduct "+r2(c.rsd)+" RSD from Treasury now?"))return;
        if (!c.ok) return notice({ok:false, error:"Cost must be a number, or blank when unknown."});
        return notice(create(rig, {name: name ? name.value : "", type: ty ? ty.value : "OTHER", acquisitionKind:box.querySelector("[data-bundle-kind]").value,costRsd: c.rsd}));
      }
    });
    document.addEventListener("change", ev => {
      const t = ev.target;
      if (!t || !t.getAttribute) return;
      const rig = state.rigDraft;
      if (!rig) return;
      if (t.hasAttribute("data-bundle-type")) { ev.stopPropagation(); return notice(setEntry(rig, t.getAttribute("data-bundle-type"), {type: t.value})); }
      const field = t.hasAttribute("data-bundle-cost") ? "cost" : t.hasAttribute("data-bundle-price") ? "price" : t.hasAttribute("data-bundle-bundleprice") ? "bundle" : null;
      if (!field) return;
      ev.stopPropagation();
      const r = readEntry(t.value);
      if (!r.ok) { t.setAttribute("aria-invalid", "true"); return; }
      t.removeAttribute("aria-invalid");
      if(field==="cost" && paidFromCash(Store.get("inventory",t.dataset.bundleCost)) && !window.confirm("Adjust the original Treasury purchase to "+r2(r.rsd)+" RSD?"))return rerender();
      if (field === "cost") return notice(setItemCost(t.getAttribute("data-bundle-cost"), r.rsd));
      if (field === "price") return notice(setEntry(rig, t.getAttribute("data-bundle-price"), {salePrice: r.rsd}));
      return notice(setBundlePrice(rig, r.rsd));
    }, true);
    document.addEventListener("keydown", ev => {
      const t = ev.target;
      if (t && t.matches && ev.key === "Enter" && t.matches("[data-bundle-cost],[data-bundle-price],[data-bundle-bundleprice]")) { ev.preventDefault(); t.blur(); }
    }, true);

    const S = ".pn-bx";
    const style = document.createElement("style");
    style.id = "pn-bundle-protocol-v1";
    style.textContent = `
      ${S}{margin-top:14px}
      ${S}>summary{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;cursor:pointer;list-style:none}
      ${S}>summary::-webkit-details-marker{display:none}
      ${S}>summary::before{content:"▸";color:#9b92a6;font-size:11px;transition:transform .15s}
      ${S}[open]>summary::before{transform:rotate(90deg)}
      ${S}>summary h2{margin:0}
      ${S} .pn-bx-status{font-size:12.5px;color:#e6dfea;font-variant-numeric:tabular-nums}
      ${S} .pn-bx-note{font-size:12px;color:#9b92a6;margin-left:auto}
      ${S} .pn-bx-rows{display:flex;flex-direction:column}
      ${S} .pn-bx-row{display:grid;grid-template-columns:150px minmax(0,1fr) 150px 150px auto;gap:10px 14px;align-items:center;padding:10px 16px;border-top:1px solid rgba(255,255,255,.06)}
      ${S} .pn-bx-name{display:flex;flex-direction:column;gap:3px;min-width:0}
      ${S} .pn-bx-name b{font-weight:600;overflow-wrap:anywhere}
      ${S} .pn-bx-unknown,${S} .pn-bx-warn{font-style:normal;font-size:11.5px}
      ${S} .pn-bx-unknown{color:#e0ae65}
      ${S} .pn-bx-warn{color:#ff7686}
      ${S} .pn-bx-money{display:flex;flex-direction:column;gap:3px;margin:0}
      ${S} .pn-bx-money small,${S} .pn-bx-k{font-size:11px;color:#9b92a6;letter-spacing:.04em}
      ${S} .pn-bx-money input{width:100%;box-sizing:border-box}
      ${S} .pn-bx-ro{font-variant-numeric:tabular-nums}
      ${S} .pn-bx-x{appearance:none;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:none;color:#c9c1d2;padding:5px 10px;font:500 12px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
      ${S} .pn-bx-x:hover,${S} .pn-bx-x:focus-visible{color:#fff;border-color:rgba(255,255,255,.3)}
      ${S} .pn-bx-empty{margin:0;padding:12px 16px;color:#9b92a6;font-size:13px}
      ${S} .pn-bx-add{display:flex;flex-direction:column;gap:8px;padding:12px 16px;border-top:1px solid rgba(255,255,255,.06)}
      ${S} .pn-bx-addrow{display:grid;grid-template-columns:115px 125px minmax(110px,1fr) 162px 175px 147px;gap:8px;align-items:center}
      ${S} .pn-bx-addrow:first-child{grid-template-columns:130px minmax(0,1fr) 160px 150px}
      ${S} .pn-bx-addrow>select,${S} .pn-bx-addrow>input,${S} .pn-bx-row select,${S} .pn-bx input{width:100%!important;min-width:0!important;box-sizing:border-box;font-family:'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;font-size:13px!important}
      ${S} .pn-bx-btn{appearance:none;height:34px;padding:0 12px;border:1px solid rgba(255,255,255,.18);border-radius:7px;background:#211a2b;color:#f4f0f8;font:600 12.5px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:0;cursor:pointer;white-space:nowrap}
      ${S} .pn-bx-btn:hover,${S} .pn-bx-btn:focus-visible{border-color:rgba(255,255,255,.34);background:#2b2134}
      ${S} .pn-bx-btn[disabled]{opacity:.45;cursor:default}
      ${S} .pn-bx-bundle{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;padding:12px 16px;border-top:1px solid rgba(255,255,255,.06)}
      ${S} .pn-bx-bundle label{display:flex;align-items:center;gap:10px;margin:0}
      ${S} .pn-bx-bundle label span{font-size:12px;color:#c9c1d2}
      ${S} .pn-bx-bundle input{width:170px!important}
      ${S} .pn-bx-bundle p{margin:0;font-size:12px;color:#9b92a6}
      ${S}>.pn-bx-k{padding:10px 16px 0}
      ${S} .pn-bx-sum{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;padding:8px 16px 16px}
      ${S} .pn-bx-cell{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border:1px solid #342b40;border-radius:10px;background:#181320;min-width:0}
      ${S} .pn-bx-cell>span{font-size:11px;color:#a99eb6;letter-spacing:.04em}
      ${S} .pn-bx-cell>b{font-size:16px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
      ${S} .pn-bx-cell>small{font-size:11px;color:#9b92a6}
      ${S} .pn-bx-cell.is-warn{border-color:rgba(224,174,101,.45)}
      ${S} .pos{color:#60e4b3}
      ${S} .neg{color:#ff7686}
      @media(max-width:1500px){${S} .pn-bx-sum{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:1550px){${S} .pn-bx-addrow,${S} .pn-bx-addrow:first-child{grid-template-columns:repeat(3,minmax(0,1fr))}}
      @media(max-width:1000px){${S} .pn-bx-row,${S} .pn-bx-addrow,${S} .pn-bx-addrow:first-child{grid-template-columns:1fr 1fr}${S} .pn-bx-sum{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    document.head.appendChild(style);
  }

  globalThis.PN_BUNDLE = Object.freeze({
    __v1: true, TYPES, LABEL, model, isActive, entriesOf, availability, assign, remove, setEntry, setBundlePrice,
    correctCost, salePanel, reserved, validateDraft, warning, setItemCost, create, candidates, checkSale, panelHtml, listingBlock, withListing, itemCost
  });
})();

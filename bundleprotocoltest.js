"use strict";
/* BUNDLE PROTOCOL v1: peripherals & extras sold with a rig. Synthetic data only. */
const env = require("./pn_test_env.js");
const vm = require("vm");
const sandbox = env.createSandbox();
env.loadAll(sandbox, __dirname);
env.fireDOMContentLoaded(sandbox);

const results = vm.runInContext(`(function(){
  Store.load();
  const out = [];
  const t = (name, ok) => out.push([name, !!ok]);
  const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.01;
  const B = PN_BUNDLE, E = PN_FX.EUR_RSD;
  const inv = o => Store.insert("inventory", Object.assign({category:"OTHER", manufacturer:"Test", model:"Part", purchasePrice:0, currency:"RSD", estimatedMarketValue:0, purchaseDate:"2026-12-01", status:"IN_STORAGE", condition:"WORKING", source:"OTHER"}, o));
  const saveDraft = d => { state.rigDraft = d; const id = saveRigDraft(); state.rigDraft = null; return id; };
  const pool = () => { const p = (Store.load().treasury.balances || []).find(b => b && b.sourceKey === "CASH_RSD"); return p ? Number(p.amount) || 0 : 0; };
  const saleFlows = id => (Store.load().treasury.flows || []).filter(f => f.refType === "sale" && f.refId === id);
  if (!Store.load().treasury) Store.load().treasury = {balances:[], flows:[], snapshots:[]};
  function coreRig(name, prices){
    const d = newRigDraft(name);
    const keys = Object.keys(prices);
    keys.forEach(k => { const it = inv({category:RIG_SLOT_CATEGORY[k], model:name + " " + k, purchasePrice:prices[k]}); d.slots[k] = {kind:"INVENTORY", inventoryItemId:it.id}; });
    return d;
  }

  t("bundle module is loaded after the availability rules and wraps the money model", !!B && Object.isFrozen(B) && rigDerived.__pnBundleV1 === true && PN_BUDGET.rigModel.__pnBundleV1 === true);
  t("manifest loads the module after audit_integrity_extension and route memory stays last", (function(){ const s = window.__PN_SCRIPTS.map(x => x.split("?")[0]); return s.indexOf("rig_bundle_protocol_v1.js") === s.indexOf("audit_integrity_extension.js") + 1 && s[s.length - 1] === "route_memory_v1.js"; })());

  /* ---- SYNTHETIC KIT style fixture: 41,465 RSD rig incl. postage, 24-inch monitor of unknown cost, bundle 55,000 ---- */
  const g = coreRig("SYNTHETIC KIT FIXTURE", {CPU:9000, GPU:18000, MOBO:6500, RAM:3500, PSU:2500, CASE:1377.5});
  g.slots.CPU={kind:"PLANNED",label:"SYNTHETIC KIT FIXTURE CPU",cost:9000,originalPrice:9000,currency:"RSD"};
  PN_RIG_POSTAGE.toggleCat(g, "CPU");
  const gd = rigDerived(g);
  t("fixture core: parts 40,877.50 + one €5 postage marker = 41,465 RSD", near(gd.partsCost, 40877.5) && near(gd.postage, 587.5) && near(gd.totalCost, 41465) && !gd.bundle);
  const hwBefore = JSON.stringify(rigHardwareProfile(g)), checkBefore = JSON.stringify(buildCheckModel(g)), ratingBefore = JSON.stringify(rigRatingModel(g));
  const allocBefore = JSON.stringify(PN_RIG_ALLOC.model(g)), budgetBefore = PN_BUDGET.rigModel(g);
  const treasuryBefore = JSON.stringify(Store.load().treasury);
  const made = B.create(g, {name:"24-inch test monitor", type:"MONITOR", costRsd:null});
  const mon = made.item;
  t("monitor is created as a categorized Vault item with an explicitly unknown cost", made.ok && mon.category === "OTHER" && mon.peripheralType === "MONITOR" && mon.costUnknown === true && mon.status === "IN_STORAGE" && B.itemCost(mon) === null);
  t("creating an unknown-cost item moves no money", JSON.stringify(Store.load().treasury.balances) === JSON.stringify(JSON.parse(treasuryBefore).balances));
  B.setBundlePrice(g, 55000);
  let m = B.model(g);
  t("fixture: revenue is the 55,000 bundle price, counted once", m.active && m.useBundle && near(m.revenue, 55000) && m.revenueSource === "BUNDLE");
  t("fixture: provisional surplus 13,535 RSD before the monitor cost", near(m.coreCost, 41465) && near(m.extrasCost, 0) && m.unknownCount === 1 && m.provisional && near(m.profit, 13535));
  const gd2 = rigDerived(g);
  t("rigDerived (rig detail, history, analytics) reads the same provisional figures", near(gd2.totalCost, 41465) && near(gd2.profit, 13535) && gd2.extrasUnknown === 1 && gd2.costComplete === false && near(gd2.margin, 13535 / 55000 * 100));
  const bm = PN_BUDGET.rigModel(g);
  t("build budget resale read: break-even 41,465, target 55,000, profit 13,535, flagged provisional", bm.resale && near(bm.resale.breakEven, 41465) && near(bm.resale.target, 55000) && near(bm.resale.profitBasis, 13535) && bm.resale.provisional === true);
  t("build budget committed spend and Available ignore extras", near(bm.committed, budgetBefore.committed) && near(bm.available, budgetBefore.available));
  t("extras never change performance, tier, Build Check or the build rating", JSON.stringify(rigHardwareProfile(g)) === hwBefore && JSON.stringify(buildCheckModel(g)) === checkBefore && JSON.stringify(rigRatingModel(g)) === ratingBefore);
  t("extras never change the allocation planner RADAR reads", JSON.stringify(PN_RIG_ALLOC.model(g)) === allocBefore);
  t("the fixture is never sold", g.status === "PLANNED" && !Store.all("sales").some(s => /SYNTHETIC KIT/.test(s.itemName)));

  /* ---- unknown vs zero vs paid ---- */
  B.setItemCost(mon.id, 0);
  m = B.model(g);
  t("a known zero cost is not unknown: same surplus, no longer provisional", Store.get("inventory", mon.id).costUnknown === false && m.unknownCount === 0 && !m.provisional && near(m.profit, 13535));
  B.setItemCost(mon.id, 30 * E);
  m = B.model(g);
  t("a paid €30 monitor lowers profit by 3,525 RSD and counts in total investment", near(m.extrasCost, 3525) && near(m.totalCost, 44990) && near(m.profit, 10010));
  B.setItemCost(mon.id, null);
  m = B.model(g);
  t("blank cost goes back to unknown, never to zero", Store.get("inventory", mon.id).costUnknown === true && m.unknownCount === 1 && near(m.extrasCost, 0) && near(m.profit, 13535));

  /* ---- item prices vs bundle price ---- */
  g.expectedSalePrice = 50000;
  g.peripherals = g.peripherals.map(x => Object.assign({}, x));
  B.setEntry(g, g.peripherals[0].id, {salePrice:5000});
  m = B.model(g);
  t("with a bundle price, item prices are its split and are not added on top", near(m.revenue, 55000) && near(m.coreRevenue, 50000) && m.pricedCount === 1);
  B.setBundlePrice(g, null);
  m = B.model(g);
  t("without a bundle price, revenue is the PC price plus item prices", !m.useBundle && near(m.revenue, 55000) && near(m.coreRevenue, 50000));
  B.setEntry(g, g.peripherals[0].id, {salePrice:null}); B.setBundlePrice(g, 55000); g.expectedSalePrice = 0;

  /* ---- listing text ---- */
  const std = "Desktop PC – CPU\\n\\nCPU: SYNTHETIC KIT FIXTURE CPU\\n\\nPrice: €400";
  const coreOnly = newRigDraft("NO EXTRAS");
  t("listing text of a rig without extras is unchanged", B.withListing(std, coreOnly, "en") === std);
  const lst = B.withListing(std, g, "en");
  t("listing adds the extras before the price and the bundle price after, standard lines kept", lst.indexOf("CPU: SYNTHETIC KIT FIXTURE CPU") > -1 && lst.indexOf("Included extras:\\n- Monitor: 24-inch test monitor\\n\\nPrice: €400") > -1 && /Bundle price \\(PC \\+ extras\\): €468\\.09$/.test(lst));
  t("listing in Serbian", /Uz računar:\\n- Monitor: 24-inch test monitor/.test(B.withListing(std.replace("Price", "Cena"), g, "sr")));

  /* ---- render: panel, preview, no writes ---- */
  (function(){
    const route = ROUTES.find(r => r.key === "rigbuild");
    state.route = "rigbuild"; state.rigDraft = g;
    let writes = 0; const persist = Store.persist; Store.persist = function(){ writes++; return persist.apply(this, arguments); };
    let html = ""; try { html = String(route.render()); route.render(); } finally { Store.persist = persist; }
    t("Rig Assembly shows the Peripherals & extras panel with a sale preview", html.indexOf("data-bundle-panel") > -1 && html.indexOf("Peripherals &amp; extras") > -1 && /data-bundle-preview data-bundle-revenue="55000" data-bundle-cost="41465" data-bundle-profit="13535" data-bundle-unknown="1"/.test(html) && html.indexOf("Provisional surplus") > -1);
    t("rendering the panel writes nothing", writes === 0);
    state.rigDraft = coreOnly;
    const html2 = String(route.render());
    t("a rig without extras still offers the optional section", html2.indexOf("data-bundle-panel") > -1 && html2.indexOf("data-bundle-preview") < 0);
    state.rigDraft = null;
  })();

  /* ---- double assignment ---- */
  const kb = inv({model:"Keyboard K1", purchasePrice:1200});
  const rigA = coreRig("BUNDLE A", {CPU:5000}), rigB = coreRig("BUNDLE B", {CPU:6000});
  t("a Vault item is included", B.assign(rigA, kb.id, null).ok && rigA.peripherals[0].type === "KEYBOARD");
  t("the same item cannot be included twice in one rig", !B.assign(rigA, kb.id, "KEYBOARD").ok);
  const idA = saveDraft(rigA), idB = saveDraft(rigB);
  const rA = JSON.parse(JSON.stringify(Store.get("rigs", idA))), rB = JSON.parse(JSON.stringify(Store.get("rigs", idB)));
  const blocked = B.assign(rB, kb.id, "KEYBOARD");
  t("another rig cannot include it", !blocked.ok && /BUNDLE A/.test(blocked.error));
  t("projects and MY RIG cannot take it either", !Actions.partAvailability(Store.get("inventory", kb.id), "project", "p1").ok);
  t("a core part of the rig cannot also be an extra", !B.assign(rA, rA.slots.CPU.inventoryItemId, "OTHER").ok);
  B.remove(rA, rA.peripherals[0].id); state.rigDraft = rA; saveRigDraft(); state.rigDraft = null;
  t("removing keeps the Vault item untouched", !!Store.get("inventory", kb.id) && Store.get("inventory", kb.id).status === "IN_STORAGE" && (Store.get("rigs", idA).peripherals || []).length === 0);
  t("after removal it can be reassigned", B.assign(rB, kb.id, "KEYBOARD").ok);
  state.rigDraft = rB; saveRigDraft(); state.rigDraft = null;

  /* ---- standalone sale of an included item is blocked; a free one sells normally ---- */
  const st = Actions.markInventorySold(kb.id, {salePrice:1500, saleCurrency:"RSD"});
  t("an item included with an open rig cannot be sold on its own", !st.ok && /BUNDLE B/.test(st.error) && Store.get("inventory", kb.id).status === "IN_STORAGE");
  const mouse = inv({model:"Mouse M1", purchasePrice:600});
  const ms = Actions.markInventorySold(mouse.id, {salePrice:900, saleCurrency:"RSD"});
  t("a free peripheral still sells standalone through the normal workflow", ms.ok && Store.get("inventory", mouse.id).status === "SOLD_IN_TRANSIT");
  t("a standalone-sold item cannot then be bundled", !B.assign(rA, mouse.id, "MOUSE").ok);

  /* ---- bundled sale ---- */
  const hs = inv({model:"Headset H1", costUnknown:true});
  const rB2 = JSON.parse(JSON.stringify(Store.get("rigs", idB)));
  B.assign(rB2, hs.id, "HEADSET"); B.setBundlePrice(rB2, 30000); rB2.expectedSalePrice = 25000;
  state.rigDraft = rB2; saveRigDraft(); state.rigDraft = null;
  Actions.assembleRig(idB);
  const cpuB = Store.get("rigs", idB).slots.CPU.inventoryItemId;
  const salesBefore = Store.all("sales").length, poolBefore = pool();
  const persist=Store.persist, priorData=JSON.stringify(Store.load());
  let commits=0;
  Store.persist=()=>{commits++;return false};
  const failedWrite=Actions.markRigSold(idB,B.warning(Store.get("rigs",idB)));
  Store.persist=persist;
  t("failed persistence rolls the complete bundle back after one write attempt",!failedWrite.ok&&commits===1&&JSON.stringify(Store.load())===priorData);
  const pending=Actions.markRigSold(idB);
  t("unknown costs require confirmation before posting anything",!pending.ok && /Provisional profit/.test(pending.warning)&&/Headset H1/.test(pending.warning)&&pool()===poolBefore&&Store.all("sales").length===salesBefore);
  const sold = Actions.markRigSold(idB,pending.warning);
  const sale = sold.ok ? Store.get("sales", sold.saleId) : null;
  t("bundle sale succeeds and creates one sale record", sold.ok && sold.bundle && Store.all("sales").length === salesBefore + 1);
  t("sale revenue is the bundle price in RSD; cost is rig + known extras", sale && sale.currency === "RSD" && near(sale.buyerPrice, 30000) && near(sale.originalInvestment, 6000 + 1200) && sale.saleType === "RIG" && sale.rigId === idB);
  t("sale freezes the extras' cost snapshot and flags the unknown one", sale && sale.bundle.extras.length === 2 && sale.bundle.unknownCount === 1 && sale.bundle.costComplete === false && near(sale.bundle.extrasCost, 1200) && near(sale.bundle.coreCost, 6000) && sale.bundle.extras.some(x => x.costKnown === false && x.cost === null));
  t("Treasury is credited exactly once with the bundle revenue", saleFlows(sale.id).length === 1 && near(pool() - poolBefore, 30000));
  const kbNow = Store.get("inventory", kb.id), hsNow = Store.get("inventory", hs.id);
  t("each included item is marked SOLD once, linked to the bundle sale", kbNow.status === "SOLD" && hsNow.status === "SOLD" && kbNow.bundleSaleId === sale.id && kbNow.saleTransactionId === sale.id && !kbNow.salePrice && Store.get("inventory", cpuB).status === "SOLD");
  const rigSold = Store.get("rigs", idB);
  t("the rig is SOLD with frozen extras", rigSold.status === "SOLD" && near(rigSold.salePrice, 30000) && rigSold.bundleSale.saleId === sale.id && rigSold.peripherals.every(x => x.sold));
  Actions.updateInventory(kb.id, {purchasePrice:99999});
  const dSold = rigDerived(rigSold);
  t("after the sale, later Vault edits never rewrite the frozen figures", near(dSold.totalCost, 7200) && near(dSold.profit, 22800) && near(B.model(rigSold).extrasCost, 1200));
  Actions.updateInventory(kb.id, {purchasePrice:1200});

  /* ---- duplicates ---- */
  const again = Actions.markRigSold(idB);
  t("selling the rig again is refused with no new record or credit", !again.ok && Store.all("sales").length === salesBefore + 1 && saleFlows(sale.id).length === 1 && near(pool() - poolBefore, 30000));
  const kbSell = Actions.markInventorySold(kb.id, {salePrice:1000, saleCurrency:"RSD"});
  t("an item sold in the bundle cannot get its own sale (would overwrite the bundle record)", !kbSell.ok && near(Store.get("sales", sale.id).buyerPrice, 30000) && !Store.get("sales", sale.id).inventoryItemId);
  t("a bundled-sold item cannot be included with another rig", !B.assign(JSON.parse(JSON.stringify(Store.get("rigs", idA))), kb.id, "KEYBOARD").ok);
  t("a sold rig's extras are frozen", !B.remove(rigSold, rigSold.peripherals[0].id).ok && !B.setBundlePrice(rigSold, 1).ok);
  t("Ledger marks the bundle and its incomplete cost", /BUNDLE \\+2 · COST INCOMPLETE/.test(renderSales()));
  const csv = toCSV(CSV_EXPORTS.sales.columns, [Store.get("sales", sale.id)]);
  t("sales CSV exports the extras, their cost and cost status", /Bundle Extras/.test(csv) && /Keyboard: Test Keyboard K1/.test(csv) && /PROVISIONAL \\(1 unknown\\)/.test(csv));
  t("inventory CSV exports the peripheral type and whether the cost is known", /Peripheral Type/.test(toCSV(CSV_EXPORTS.inventory.columns, [Store.get("inventory", mon.id)])) && /MONITOR/.test(toCSV(CSV_EXPORTS.inventory.columns, [Store.get("inventory", mon.id)])));
  const stats = dashboardStats("RSD");
  t("analytics count the bundle once as one rig sale", stats.pcsSold >= 1 && Store.all("sales").filter(s => s.rigId === idB).length === 1);

  const beforeEdit=JSON.parse(JSON.stringify(Store.load()));
  const profitBefore=saleSummary("RSD").profit, snapshot=JSON.stringify(sale.bundleAtSale), cashSnapshot=JSON.stringify(Store.load().treasury);
  t("manual sale and relink paths cannot double sell",Actions.addSale({inventoryItemId:kb.id}).ok===false&&Actions.addSale({rigId:idB}).ok===false&&Actions.updateSale(oldId(),{inventoryItemId:hs.id}).ok===false);
  function oldId(){return Store.all("sales").find(s=>s.inventoryItemId===mouse.id).id;}
  t("frozen item status, sale state and investment are protected",!Actions.updateInventory(kb.id,{status:"IN_STORAGE"}).ok&&!Actions.updateSale(sale.id,{saleState:"PENDING"}).ok&&!Actions.updateSale(sale.id,{originalInvestment:2}).ok);
  t("invalid corrections cannot change prior sales",!B.correctCost(sale.id,hs.id,-1,"typo").ok&&!B.correctCost(sale.id,hs.id,4,"").ok&&!B.correctCost(sale.id,mouse.id,50,"other").ok);
  t("historical acquisition is corrected",B.correctCost(sale.id,hs.id,1800,"receipt").ok);
  const corrected=Store.get("sales",sale.id),dc=saleDerived(corrected);
  t("profit, ROI, margin, ledger and rig agree",!dc.provisional&&dc.profit===21000&&near(dc.roi,Calc.roi(21000,9000))&&near(dc.margin,Calc.profitMargin(21000,30000))&&B.model(Store.get("rigs",idB)).totalCost===9000&&near(saleSummary("RSD").profit,profitBefore-1800));
  t("corrections are append-only and preserve original receipt",B.correctCost(sale.id,hs.id,1600,"second receipt").ok&&JSON.stringify(Store.get("sales",sale.id).bundleAtSale)===snapshot&&Store.get("sales",sale.id).bundleAdjustments.length===2&&Store.get("sales",sale.id).bundleAdjustments[1].fromRsd===1800);
  t("cost edits generate no Treasury activity",JSON.stringify(Store.load().treasury)===cashSnapshot&&Store.get("inventory",hs.id).purchasePrice===1600);
  const restored=migrateLedger(JSON.parse(JSON.stringify(Store.load()))).ledger, restoredSale=restored.sales.find(x=>x.id===sale.id);
  t("JSON migration retains adjustments, frozen record and profit",restoredSale.bundleAdjustments.length===2&&JSON.stringify(restoredSale.bundleAtSale)===snapshot&&saleDerived(restoredSale).profit===21200);
  const remote=JSON.parse(JSON.stringify(beforeEdit));remote.meta.displayCurrency="EUR";
  const reconciled=window.PN_LEDGER_MERGE.merge(beforeEdit,JSON.parse(JSON.stringify(Store.load())),remote);
  t("correction and independent settings edit sync together",!reconciled.blocked&&reconciled.ledger.sales.find(x=>x.id===sale.id).bundleAdjustments.length===2);
  Actions.updateSale(sale.id,{buyerPrice:32000});
  t("revised sale has one credit, original receipt and correct total",near(pool()-poolBefore,32000)&&saleFlows(sale.id).length===1&&B.model(Store.get("rigs",idB)).profit===23200&&JSON.stringify(Store.get("sales",sale.id).bundleAtSale)===snapshot);

  /* ---- reversal ---- */
  Actions.removeSale(sale.id);
  const rigBack = Store.get("rigs", idB);
  t("deleting the bundle sale removes its Treasury credit", saleFlows(sale.id).length === 0 && near(pool(), poolBefore));
  t("the rig returns to its prior status with live extras", rigBack.status === "ASSEMBLED" && rigBack.salePrice === null && !rigBack.bundleSale && rigBack.peripherals.length === 2 && rigBack.peripherals.every(x => !x.sold));
  t("parts and extras return to their prior status", Store.get("inventory", cpuB).status === "IN_RIG" && Store.get("inventory", kb.id).status === "IN_STORAGE" && !Store.get("inventory", kb.id).bundleSaleId && !Store.get("inventory", hs.id).saleTransactionId);
  const resold = Actions.markRigSold(idB,B.warning(Store.get("rigs",idB)));
  t("after reversal the rig can be sold again, once", resold.ok && Store.all("sales").filter(s => s.rigId === idB).length === 1 && saleFlows(resold.saleId).length === 1);

  /* ---- old data / core-only ---- */
  const legacy = coreRig("LEGACY CORE", {CPU:7000, GPU:12000}); legacy.expectedSalePrice = 25000; legacy.status = "LISTED";
  const idL = saveDraft(legacy);
  const ld = rigDerived(Store.get("rigs", idL));
  t("a rig without the new fields keeps the original money read", !ld.bundle && near(ld.totalCost, 19000) && near(ld.profit, 6000) && !B.isActive(Store.get("rigs", idL)));
  const lr = Actions.markRigSold(idL), ls = Store.all("sales").find(s => s.rigId === idL);
  t("a core-only sale keeps the original record shape (no bundle field)", lr.ok && ls && !ls.bundle && near(ls.buyerPrice, 25000) && near(ls.originalInvestment, 19000) && ls.saleSource === "RIG BUILD");
  const lr2 = Actions.markRigSold(idL);
  t("a core-only rig cannot be sold twice either", !lr2.ok && Store.all("sales").filter(s => s.rigId === idL).length === 1);
  const oldSale = Store.insert("sales", {itemName:"OLD RIG", saleDate:"2026-01-02", buyerPrice:40000, originalInvestment:31000, additionalCosts:0, currency:"RSD", notes:"SOLD FROM RIG BUILD"});
  t("old sales render and export unchanged", saleSourceResolved(oldSale) === "RIG BUILD" && toCSV(CSV_EXPORTS.sales.columns, [oldSale]).split("\\n")[1].indexOf("PROVISIONAL") < 0);

  /* ---- currency ---- */
  const eurRig = coreRig("EUR TAGGED", {CPU:10000}); eurRig.currency = "EUR"; eurRig.budgetCurrency = "EUR";
  const eurItem = inv({model:"Speakers S1", currency:"EUR", purchasePrice:20});
  B.assign(eurRig, eurItem.id, "SPEAKERS");
  B.setBundlePrice(eurRig, 150 * E);
  m = B.model(eurRig);
  t("an EUR-priced Vault extra counts in canonical RSD via PN_FX", near(m.extrasCost, 20 * E) && near(m.revenue, 17625) && near(m.totalCost, 10000 + 2350));
  if (globalThis.PN_RIG_EUR) {
    const r = PN_RIG_EUR.readEntry("150", "EUR"), r2 = PN_RIG_EUR.readEntry("17625 RSD", "EUR");
    t("bundle price entry reads EUR by default and RSD when typed", r.ok && near(r.rsd, 17625) && r2.ok && near(r2.rsd, 17625));
  }
  B.setItemCost(eurItem.id, 30 * E);
  t("entering a cost in the rig keeps the item's own currency in the Vault", Store.get("inventory", eurItem.id).currency === "EUR" && near(Store.get("inventory", eurItem.id).purchasePrice, 30));

  {
    const start=pool(), rig=newRigDraft("MIXED BASIS");
    rig.slots.CPU={kind:"PLANNED",label:"Test CPU",cost:9000,currency:"RSD"};
    PN_RIG_POSTAGE.toggleCat(rig,"CPU");
    const known=B.create(rig,{name:"Desk screen",costRsd:2000}).item;
    const zero=B.create(rig,{name:"Gift",costRsd:0}).item;
    const unknown=B.create(rig,{name:"Old headset"}).item;
    t("owned, free and missing costs never debit cash",pool()===start&&B.itemCost(known)===2000&&B.itemCost(zero)===0&&B.itemCost(unknown)===null&&unknown.purchasePrice==null);
    Actions.updateInventory(unknown.id,{purchasePrice:0,notes:"saved"});
    t("generic save never turns unknown into free",B.itemCost(Store.get("inventory",unknown.id))===null);
    t("zero must be explicit and is cash neutral",B.setItemCost(unknown.id,0).ok&&B.itemCost(Store.get("inventory",unknown.id))===0&&pool()===start);
    t("new purchases require a positive amount",!B.create(rig,{name:"empty",acquisitionKind:"PURCHASED"}).ok);
    const paid=B.create(rig,{name:"Cash mouse",acquisitionKind:"PURCHASED",costRsd:550}).item;
    t("new purchase debits once",near(start-pool(),550)&&B.setItemCost(paid.id,650).ok&&near(start-pool(),650));
    B.setBundlePrice(rig,20000);
    const id=saveDraft(rig);
    t("reserved inventory is unavailable",!Actions.updateInventory(paid.id,{status:"GIFTED"}).ok&&!Actions.addSale({inventoryItemId:paid.id}).ok);
    Actions.assembleRig(id);
    const sl=Actions.markRigSold(id),record=Store.get("sales",sl.saleId);
    t("bundle-only price, owned cost, new purchase, planned parts and postage settle once",sl.ok&&near(record.originalInvestment,12237.5)&&near(record.directPartsCost,9587.5)&&near(pool()-start,9762.5)&&saleFlows(record.id).length===2);
    t("cash purchases cannot be relabelled as historical corrections",!B.correctCost(sl.saleId,paid.id,80,"typo").ok);
    if(sl.ok)Actions.removeSale(sl.saleId);
    t("reversal undoes both sale flows and retains the separate purchase",near(start-pool(),650)&&!saleFlows(sl.saleId).length);
  }
  /* ---- cloud merge ---- */
  (function(){
    const merge = window.PN_LEDGER_MERGE && window.PN_LEDGER_MERGE.merge;
    if (!merge) { t("ledger merge is available", false); return; }
    const J = v => JSON.parse(JSON.stringify(v));
    const base = {meta:{schemaVersion:6}, rigs:[{id:"r1", family:"X", notes:"", slots:{}, updatedAt:"2026-12-01T10:00:00Z"}], inventory:[{id:"i1", model:"Monitor", status:"IN_STORAGE"}], sales:[]};
    const local = J(base), cloud = J(base);
    local.rigs[0].peripherals = [{id:"e1", type:"MONITOR", inventoryItemId:"i1", salePrice:null}]; local.rigs[0].bundlePrice = 55000;
    local.inventory[0].costUnknown = true;
    cloud.rigs[0].notes = "listed on KP";
    const r = merge(base, local, cloud);
    t("cloud merge keeps extras and bundle price from this device alongside a cloud edit", r.conflicts.length === 0 && r.ledger.rigs[0].peripherals.length === 1 && r.ledger.rigs[0].bundlePrice === 55000 && r.ledger.rigs[0].notes === "listed on KP" && r.ledger.inventory[0].costUnknown === true);
    const other=J(base);
    other.rigs.push({id:"r2",status:"PLANNED",peripherals:[{id:"e2",inventoryItemId:"i1"}]});
    t("two devices cannot reserve the same accessory",merge(base,local,other).blocked);
    const physical=J(base);
    physical.rigs[0].slots={CPU:{kind:"INVENTORY",inventoryItemId:"i1"}};
    t("pending hardware cannot merge over the same accessory",merge(base,local,physical).blocked);
    const l2 = J(base), c2 = J(base); l2.rigs[0].bundlePrice = 50000; c2.rigs[0].bundlePrice = 55000;
    const r2 = merge(base, l2, c2);
    t("a bundle price edited on both devices keeps the cloud value and is reported", r2.ledger.rigs[0].bundlePrice === 55000 && r2.conflicts.length === 1);
  })();

  /* ---- backup ---- */
  t("full JSON backup carries the extras", JSON.stringify(Store.load()).indexOf('"peripherals"') > -1 && JSON.stringify(Store.load()).indexOf('"bundlePrice"') > -1);
  return out;
})()`, sandbox);

let failed = 0;
for (const [name, ok] of results) {
  console.log((ok ? "PASS" : "FAIL") + "  " + name);
  if (!ok) failed++;
}
console.log(failed ? "\n" + failed + " FAILED of " + results.length : "\nALL PASSED (" + results.length + " assertions)");
if (failed) process.exitCode = 1;

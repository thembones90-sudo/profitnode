"use strict";
const env = require("./pn_test_env.js");
const vm = require("vm");

function boot(raw){
  const sb = env.createSandbox();
  if (raw) sb.localStorage.setItem("profitnode_ledger_v1", raw);
  env.loadAll(sb, __dirname);
  env.fireDOMContentLoaded(sb);
  return sb;
}
const sandbox = boot(null);

const results = vm.runInContext(`(function(){
  Store.load();
  const out = [];
  const t = (name, ok, extra) => out.push([name, !!ok, extra]);
  const P = PN_POSTAGE;
  const cash = () => (Store.load().treasury.balances.find(b => b.sourceKey === "CASH_RSD") || {amount:0}).amount;
  const flows = (id, kind) => Store.load().treasury.flows.filter(f => f.refType === "inventory" && f.refId === id && (!kind || f.kind === kind));
  const bump = () => { const L = Store.load(); const b = L.treasury.balances.find(x => x.sourceKey === "CASH_RSD"); if (b) b.amount = 100000; else treasuryFlowPool(L.treasury, "RSD").amount = 100000; Store.persist(); };
  const part = (model, price, extra) => Object.assign({category:"CPU", manufacturer:"AMD", model, purchaseDate:"2026-11-20", purchasePrice:price, currency:"RSD", estimatedMarketValue:price, source:"OTHER", condition:"WORKING", status:"IN_STORAGE", notes:""}, extra || {});

  t("postage module is loaded", !!P && P.__v1 && typeof pnPostageCost === "function");
  bump();
  const c0 = cash();

  // 1. postage disabled
  const a = Actions.addInventory(part("Ryzen 5 2600", 2500));
  t("1 postage disabled records 2,500 RSD, cost basis 2,500, no postage flow", cash() === c0 - 2500 && inventoryAcquisitionCost(a, "RSD") === 2500 && flows(a.id, "SHIPPING_IN").length === 0 && a.postage === undefined);

  // 2. estimated 585
  const b = Actions.addInventory(part("Ryzen 5 2600 B", 2500, {postage:{amount:585, currency:"RSD", status:"ESTIMATED"}}));
  const bd = P.breakdown(Store.get("inventory", b.id), "RSD");
  t("2 estimated 585 previews a 3,085 landed cost with the seller price kept separate", bd.landed === 3085 && bd.price === 2500 && bd.postage === 585 && Store.get("inventory", b.id).purchasePrice === 2500);
  t("2 an estimate deducts only the component price", cash() === c0 - 2500 - 2500 && flows(b.id, "SHIPPING_IN").length === 0 && flows(b.id, "ACQUISITION").length === 1);
  t("2 cost basis carries the estimate", inventoryAcquisitionCost(Store.get("inventory", b.id), "RSD") === 3085);

  // 4. changing an estimate never creates cash movement
  Actions.updateInventory(b.id, {postageEnabled:"on", postageAmount:700, postageCurrency:"RSD", postageStatus:"ESTIMATED", postageMethod:"COURIER", postageShipment:""});
  t("4 editing an estimate updates the preview without any transaction", P.breakdown(Store.get("inventory", b.id), "RSD").landed === 3200 && cash() === c0 - 5000 && flows(b.id, "SHIPPING_IN").length === 0 && Store.get("inventory", b.id).postage.method === "COURIER");

  // 3. confirm both
  Actions.updateInventory(b.id, {postageEnabled:"on", postageAmount:585, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"COURIER", postageShipment:""});
  const hw = flows(b.id, "ACQUISITION"), sh = flows(b.id, "SHIPPING_IN");
  t("3 confirming deducts exactly 3,085 in total, as two distinguishable flows", cash() === c0 - 2500 - 3085 && hw.length === 1 && sh.length === 1 && hw[0].amount === 2500 && sh[0].amount === 585);
  Actions.updateInventory(b.id, {notes:"changed", status:"IN_STORAGE"});
  t("3 unrelated edits never deduct again", cash() === c0 - 2500 - 3085 && flows(b.id).length === 2);
  Actions.updateInventory(b.id, {postageEnabled:"on", postageAmount:600, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"COURIER", postageShipment:""});
  t("12 correcting confirmed postage adjusts by the difference only", cash() === c0 - 2500 - 3100 && flows(b.id, "SHIPPING_IN")[0].amount === 600 && flows(b.id).length === 2);
  Actions.updateInventory(b.id, {postageEnabled:"on", postageAmount:600, postageCurrency:"RSD", postageStatus:"ESTIMATED", postageMethod:"COURIER", postageShipment:""});
  t("12 putting it back to estimated refunds the postage once", cash() === c0 - 5000 && flows(b.id, "SHIPPING_IN").length === 0);
  Actions.updateInventory(b.id, {postageEnabled:"on", postageAmount:600, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"", postageShipment:""});
  Actions.updateInventory(b.id, {postageEnabled:null, postageAmount:600, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"", postageShipment:""});
  t("12 switching postage off refunds it and leaves the component charge", cash() === c0 - 5000 && flows(b.id).length === 1 && Store.get("inventory", b.id).postage === null && inventoryAcquisitionCost(Store.get("inventory", b.id), "RSD") === 2500);

  // currency: EUR postage on an RSD part
  const e = Actions.addInventory(part("EUR postage", 2500, {postage:{amount:5, currency:"EUR", status:"CONFIRMED"}}));
  const eFlow = flows(e.id, "SHIPPING_IN")[0];
  t("EUR postage keeps its own currency; the cash deduction lands in the EUR pool", eFlow && eFlow.currency === "EUR" && eFlow.amount === 5 && Math.abs(inventoryAcquisitionCost(e, "RSD") - (2500 + 5 * 117.5)) < 0.001);

  // 5. shared shipment
  const c1 = cash();
  const cpu = Actions.addInventory(part("Ryzen 5 2600 S", 2500, {postage:{amount:600, currency:"RSD", status:"CONFIRMED", shipmentId:"SH-TEST"}}));
  t("5 first member of a shipment carries the whole parcel postage", Store.get("inventory", cpu.id).postage.amount === 600 && cash() === c1 - 2500 - 600);
  const mobo = Actions.addInventory(part("B450M", 5000, {category:"MOTHERBOARD", postage:{amount:600, currency:"RSD", status:"CONFIRMED", shipmentId:"SH-TEST"}}));
  const mem = P.members("SH-TEST"), share = i => Store.get("inventory", i).postage.amount;
  t("5 two parts shipped together split one 600 postage (200 + 400), never 1,200", share(cpu.id) + share(mobo.id) === 600 && share(cpu.id) === 200 && share(mobo.id) === 400 && mem.length === 2);
  t("5 cash was charged 7,500 + 600 once", cash() === c1 - 2500 - 5000 - 600);
  t("5 shipment summary matches the parcel", P.shipmentSummary("SH-TEST").allocated === 600 && P.shipmentSummary("SH-TEST").total === 600);
  Actions.updateInventory(mobo.id, {postageEnabled:"on", postageAmount:900, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"", postageShipment:"SH-TEST"});
  t("5 changing the parcel total re-splits it and the pool follows", share(cpu.id) + share(mobo.id) === 900 && cash() === c1 - 7500 - 900 && flows(cpu.id, "SHIPPING_IN")[0].amount === share(cpu.id));
  const odd = Actions.addInventory(part("Odd1", 3, {postage:{amount:100, currency:"RSD", status:"ESTIMATED", shipmentId:"SH-ODD"}}));
  Actions.addInventory(part("Odd2", 3, {postage:{amount:100, currency:"RSD", status:"ESTIMATED", shipmentId:"SH-ODD"}}));
  Actions.addInventory(part("Odd3", 3, {postage:{amount:100, currency:"RSD", status:"ESTIMATED", shipmentId:"SH-ODD"}}));
  t("5 an uneven split still sums to the exact parcel postage", P.shipmentSummary("SH-ODD").allocated === 100 && P.members("SH-ODD").map(i => i.postage.amount).sort().join() === "33,33,34");
  const eurShip = ["x","y","z"].map((m, k) => Actions.addInventory(part("EurS" + m, 10 + k, {postage:{amount:5, currency:"EUR", status:"ESTIMATED", shipmentId:"SH-EUR"}})));
  t("5 EUR cents split exactly (€5.00)", Math.abs(P.shipmentSummary("SH-EUR").allocated - 5) < 1e-9);

  // 10. legacy
  const legacy = Store.insert("inventory", part("Legacy", 4000));
  t("10 legacy items without postage stay valid and cost their price", P.of(legacy) === null && inventoryAcquisitionCost(legacy, "RSD") === 4000 && P.breakdown(legacy, "RSD").postage === 0);
  Actions.updateInventory(legacy.id, {notes:"x", postageEnabled:null, postageAmount:null, postageCurrency:"EUR", postageStatus:"ESTIMATED", postageMethod:"", postageShipment:""});
  t("10 saving a legacy item with postage off does not invent a postage record or a flow", !("postage" in Store.get("inventory", legacy.id)) || Store.get("inventory", legacy.id).postage == null);
  t("10 saving a legacy item never charges it", flows(legacy.id).length === 0);

  // 6/7. rigs
  const owned = Store.get("inventory", b.id);
  Actions.updateInventory(owned.id, {postageEnabled:"on", postageAmount:585, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"", postageShipment:""});
  const c2 = cash(), fc = Store.load().treasury.flows.length;
  const rig = newRigDraft("POSTAGE RIG");
  rig.budget = 20000; rig.budgetMode = "NEW_CASH"; rig.budgetRequired = true;
  rig.slots.CPU = {kind:"INVENTORY", inventoryItemId:owned.id};
  rig.slots.GPU = {kind:"PLANNED", label:"GPU planned", cost:5000, originalPrice:6000, postage:{amount:585, currency:"RSD", status:"ESTIMATED"}};
  state.rigDraft = rig;
  const rs = rigSlotResolved(rig.slots.CPU, "RSD", "CPU");
  t("6 assigning an owned part to a rig charges no postage again", cash() === c2 && Store.load().treasury.flows.length === fc);
  t("6 the rig slot carries the item's full landed cost, split into price and postage", rs.cost === 3085 && rs.priceOnly === 2500 && rs.postage === 585);
  const rs2 = rigSlotResolved(rig.slots.GPU, "RSD", "GPU");
  t("7 a planned slot's postage lands in its category cost", rs2.cost === 5585 && rs2.priceOnly === 5000 && rs2.postage === 585);
  const m = PN_BUDGET.rigModel(rig);
  t("7 NEW_CASH counts only the planned slot (with postage); owned basis is economic only", m.plannedCash === 5585 && m.ownedBasis === 3085 && m.totalBasis === 8670 && m.committed === 5585);
  const m2 = PN_BUDGET.rigModel(Object.assign({}, rig, {budgetMode:"TOTAL_COST"}));
  t("7 TOTAL_COST counts postage for owned and planned parts", m2.committed === 8670);
  const al = pnRigAllocationModel(rig);
  const cpuRow = al.rows.find(r => r.key === "CPU"), gpuRow = al.rows.find(r => r.key === "GPU");
  t("7 category allocation usage includes postage", gpuRow && gpuRow.planned === 5585 && cpuRow && cpuRow.actual === 3085, JSON.stringify([gpuRow && gpuRow.planned, cpuRow && cpuRow.actual]));
  const rd = rigDerived(Object.assign({}, rig, {expectedSalePrice:12000}));
  t("8 rig profit, ROI and margin use cost + postage", rd.totalCost === 8670 && rd.profit === 12000 - 8670 && Math.abs(rd.roi - Calc.roi(3330, 8670)) < 1e-9);

  // 8. sale
  const sold = Actions.addInventory(part("Sold Ryzen", 2500, {postage:{amount:585, currency:"RSD", status:"CONFIRMED"}}));
  const sale = Actions.addSale({itemName:"Sold Ryzen", inventoryItemId:sold.id, saleDate:"2026-11-25", buyerPrice:5000, originalInvestment:inventoryAcquisitionCost(Store.get("inventory", sold.id), "RSD"), additionalCosts:0, currency:"RSD", referenceStartDate:"2026-11-20", notes:""});
  const d = saleDerived(sale);
  t("8 a sale's cost, profit, ROI and margin include postage", d.totalCost === 3085 && d.profit === 5000 - 3085 && Math.abs(d.margin - Calc.profitMargin(1915, 5000)) < 1e-9);

  // 11. cancelled purchase
  const c3 = cash();
  const canc = Actions.addInventory(part("Cancelled", 1000, {postage:{amount:300, currency:"RSD", status:"CONFIRMED"}}));
  t("11 setup: both flows posted", cash() === c3 - 1300 && flows(canc.id).length === 2);
  Actions.removeInventory(canc.id);
  t("11 cancelling the purchase refunds price and postage, leaves no flow", cash() === c3 && flows(canc.id).length === 0);
  const cancEst = Actions.addInventory(part("CancelledEst", 1000, {postage:{amount:300, currency:"RSD", status:"ESTIMATED"}}));
  Actions.removeInventory(cancEst.id);
  t("11 a cancelled purchase with only an estimate creates no postage expense", cash() === c3 && flows(cancEst.id).length === 0);
  // removing one member of a shipment
  const before = share(cpu.id);
  Actions.removeInventory(mobo.id);
  t("11 removing one part of a shared parcel refunds only its share", P.shipmentSummary("SH-TEST").allocated === before && P.shipmentSummary("SH-TEST").total === before && flows(mobo.id).length === 0);

  // default postage
  t("default postage is €5 until configured", P.settings().amount === 5 && P.settings().currency === "EUR");
  P.setDefault(7.5, "EUR");
  t("default postage is configurable and persisted in the ledger", P.settings().amount === 7.5 && Store.load().meta.postageDefault.amount === 7.5);

  // multi-stick form input: same shipment id on every stick charges once
  const c4 = cash();
  const sid = P.newShipmentId();
  [0,1].forEach(i => Actions.addInventory(part("Stick" + i, 1000, {category:"RAM", postageEnabled:"on", postageAmount:600, postageCurrency:"RSD", postageStatus:"CONFIRMED", postageMethod:"", postageShipment:sid})));
  t("RAM sticks bought in one go share one parcel, charged once", P.shipmentSummary(sid).allocated === 600 && cash() === c4 - 2000 - 600 && flows(P.members(sid)[0].id, "SHIPPING_IN").length === 1);

  // BUILDS "PURCHASE + ASSIGN": postage rides on the inventory item it creates
  (function(){
    const proj = {id:"pj1", currency:"RSD", name:"T"};
    PBUI.acquisitionPrice = "2500"; PBUI.acquisitionSource = "OTHER"; PBUI.acquisitionMode = "PURCHASED";
    PBUI.acqPostage = {on:true, amount:"585", status:"CONFIRMED"};
    const hit = {item:{brand:"AMD", model:"Ryzen 5 3600"}, label:"Ryzen 5 3600", source:"CATALOG"};
    const data = pbaPurchasedInventoryData(proj, "cpu", hit);
    const c5 = cash();
    const it = Actions.addInventory(data);
    t("BUILDS purchase carries postage into the inventory item", data.postage && data.postage.amount === 585 && it && it.postage && it.postage.amount === 585);
    t("BUILDS confirmed postage deducts 3,085 once", cash() === c5 - 3085 && flows(it.id, "SHIPPING_IN").length === 1);
    const panel = pbaSelectedPanelHtml(proj, "cpu", hit);
    t("BUILDS panel shows the postage block with a live landed total", /data-pb-acq-postage-toggle/.test(panel) && /data-pb-acq-postage-amount/.test(panel) && /3.?085/.test(panel));
    PBUI.acquisitionMode = "PLANNED";
    t("BUILDS planned mode hides the postage block", !/data-pb-acq-postage/.test(pbaSelectedPanelHtml(proj, "cpu", hit)));
    pbaResetSelection();
    t("BUILDS reset clears the postage choice", !PBUI.acqPostage);
    const d2 = pbaPurchasedInventoryData(proj, "cpu", hit);
    t("BUILDS without postage adds none", !d2.postage);
  })();

  // postage envelope: a per-build marker that comes off the rig budget once and is never part of a part's cost
  (function(){
    const G = PN_RIG_POSTAGE, d = newRigDraft("RES");
    d.budget = 100000; d.budgetMode = "NEW_CASH";
    const base = PN_BUDGET.rigModel(d).committed;
    t("envelope: starts off", G.catState(d, "CPU").mode === "flag" && !G.catState(d, "CPU").on);
    G.toggleCat(d, "CPU");
    const dflt = G.defaultRsd();
    t("envelope: on takes the default postage off the budget, not into any part cost", G.reserveFor(d, "CPU") === dflt && PN_BUDGET.rigModel(d).committed === base + dflt && PN_RIG_ALLOC.costs(d).CPU.planned === 0);
    d.slots.CPU = {kind:"PLANNED", label:"Ryzen", cost:2500, originalPrice:0};
    G.migrateReserve(d);
    t("envelope: picking a part keeps one marker, counted once, outside the part's price", G.reserveFor(d, "CPU") === dflt && !d.slots.CPU.postage && PN_RIG_ALLOC.costs(d).CPU.planned === 2500 && PN_BUDGET.rigModel(d).committed === base + 2500 + dflt);
    G.toggleCat(d, "CPU");
    t("envelope: off gives the postage back", G.reserveFor(d, "CPU") === 0 && PN_BUDGET.rigModel(d).committed === base + 2500);
    G.toggleCat(d, "GPU"); G.toggleCat(d, "GPU");
    t("envelope: toggling twice leaves nothing behind", !d.postagePaid && G.reserveFor(d, "GPU") === 0);
    const legacy = newRigDraft("LEGACY"); legacy.slots.PSU = {kind:"PLANNED", label:"CX550", cost:4700, originalPrice:0, postage:{amount:587.5, currency:"RSD", status:"ESTIMATED"}};
    G.migrateReserve(legacy);
    t("envelope: postage saved on a planned part by an older version becomes the marker", !legacy.slots.PSU.postage && G.reserveFor(legacy, "PSU") === 587.5);
  })();

  return out;
})()`, sandbox);

// 9. persistence across a reload ("another device")
const raw = sandbox.localStorage.getItem("profitnode_ledger_v1");
const second = boot(raw);
const persist = vm.runInContext(`(function(){
  const L = Store.load();
  const item = L.inventory.find(i => i.model === "Ryzen 5 2600 B");
  const flows = L.treasury.flows.filter(f => f.refId === item.id);
  return {amount: item.postage && item.postage.amount, status: item.postage && item.postage.status, flows: flows.map(f => f.kind + ":" + f.amount).sort().join(), landed: PN_POSTAGE.breakdown(item, "RSD").landed, def: PN_POSTAGE.settings().amount, cash: L.treasury.balances.find(b => b.sourceKey === "CASH_RSD").amount};
})()`, second);
const firstCash = vm.runInContext(`Store.load().treasury.balances.find(b => b.sourceKey === "CASH_RSD").amount`, sandbox);
results.push(["9 reload keeps postage, status, flows, default and the pool unchanged", persist.amount === 585 && persist.status === "CONFIRMED" && persist.flows === "ACQUISITION:2500,SHIPPING_IN:585" && persist.landed === 3085 && persist.def === 7.5 && persist.cash === firstCash, JSON.stringify(persist)]);

let pass = 0, fail = 0;
results.forEach(([name, ok, extra]) => { console.log((ok ? "PASS" : "FAIL") + " - " + name + (ok ? "" : (extra ? "  :: " + extra : ""))); ok ? pass++ : fail++; });
console.log("\n" + pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);

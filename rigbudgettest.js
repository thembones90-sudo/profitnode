"use strict";
/* RIG BUDGET v1: the revolving capital for parts and rigs. Synthetic data only. */
const env = require("./pn_test_env.js");
const vm = require("vm");
const sandbox = env.createSandbox();
env.loadAll(sandbox, __dirname);
env.fireDOMContentLoaded(sandbox);

const results = vm.runInContext(`(function(){
  Store.load();
  const out = [];
  const t = (name, ok) => out.push([name, !!ok]);
  const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.011;
  const J = v => JSON.parse(JSON.stringify(v));
  const F = PN_RIG_FUND, E = PN_FX.EUR_RSD;
  const cash = () => (Store.load().treasury.balances || []).filter(b => /^CASH_/.test(b.sourceKey || "")).reduce((n, b) => n + convert(Number(b.amount) || 0, b.currency, "RSD"), 0);
  const avail = () => F.model().availableRsd;
  const buy = o => Actions.addInventory(Object.assign({category:"GPU", manufacturer:"Test", model:"Card", purchasePrice:10000, currency:"RSD", estimatedMarketValue:12000, purchaseDate:"2026-12-25", status:"IN_STORAGE", condition:"WORKING", source:"OTHER"}, o));
  const save = d => { state.rigDraft = d; const id = saveRigDraft(); state.rigDraft = null; return id; };
  const rig = (name, slots, extra) => { const d = Object.assign(newRigDraft(name), extra || {}); Object.assign(d.slots, slots); return save(d); };
  const vault = i => ({kind:"INVENTORY", inventoryItemId:i.id});
  const order = window.__PN_SCRIPTS.map(x => x.split("?")[0]);
  t("module loads after BUNDLE PROTOCOL", order.indexOf("rig_budget_fund_v1.js") === order.indexOf("rig_bundle_protocol_v1.js") + 1);

  /* ---- history from before the opening ---- */
  const oldPart = buy({model:"Old part", purchasePrice:41465});
  const oldRig = rig("OLD RIG", {GPU:vault(oldPart)}, {expectedSalePrice:49350, status:"ASSEMBLED"});
  bindRigParts(oldRig, new Set([oldPart.id]));
  Actions.markRigSold(oldRig);
  const oldSale = Store.all("sales").find(s => s.rigId === oldRig);
  const oldStock = buy({model:"Old stock", purchasePrice:7000});
  const legacySale = Store.insert("sales", {itemName:"Legacy rig", saleType:"RIG", saleState:"PENDING", saleDate:"2026-01-01", buyerPrice:20000, currency:"RSD", originalInvestment:1, additionalCosts:0});
  Store.load().sales.find(s => s.id === legacySale.id).saleState = "COMPLETED"; // completed, but never had a treasury flow
  t("nothing is tagged or stored before the start", !oldStock.fundingSource && !("rigBudget" in Store.load()) && !F.model().open);

  /* 1, 13, 16 */
  const treasury = JSON.stringify(Store.load().treasury), sales = JSON.stringify(Store.all("sales")), profit = JSON.stringify(dashboardStats("RSD"));
  t("a zero opening is refused", !F.start(0).ok);
  t("1. starts at 73,685 RSD", F.start(73685).ok && avail() === 73685);
  t("73,685 RSD shows as 627.11 EUR", F.cardHtml().includes("€627.11") && F.cardHtml().includes("73.685 RSD"));
  t("13. starting leaves Treasury, sales and profit untouched", JSON.stringify(Store.load().treasury) === treasury && JSON.stringify(Store.all("sales")) === sales && JSON.stringify(dashboardStats("RSD")) === profit);
  t("starting twice keeps the first amount", F.start(99999).already && avail() === 73685 && Store.load().rigBudget.entries.length === 1);
  t("16. earlier purchases and sales are not replayed", F.model().movements.length === 0);
  Actions.updateInventory(oldStock.id, {fundingSource:"RIG_BUDGET", notes:"x"});
  t("16. tagging an earlier purchase does not charge it", avail() === 73685);
  Actions.updateInventory(oldStock.id, {fundingSource:""});
  Actions.updateSale(oldSale.id, {saleState:"PENDING"});
  const pendingNow = avail();
  Actions.updateSale(oldSale.id, {saleState:"COMPLETED"});
  t("16. an earlier sale reopened and completed again is not credited twice", near(pendingNow, 73685 - 49350) && avail() === 73685);
  Actions.updateSale(legacySale.id, {notes:"edited"});
  t("16. editing an earlier sale that had no treasury flow credits nothing", avail() === 73685);

  /* 2, 3, 4 */
  let c0 = cash();
  const gpu = buy({model:"RX Test"});
  t("2-3. a 10,000 RSD part leaves 63,685 RSD, Treasury pays once", avail() === 63685 && near(c0 - cash(), 10000) && gpu.fundingSource === "RIG_BUDGET");
  t("a purchase becomes parts, not a loss", F.model().stockRsd === 10000 && F.model().growthRsd === 0);
  const r1 = rig("TEST RIG", {GPU:vault(gpu)}, {expectedSalePrice:30000, status:"ASSEMBLED"});
  bindRigParts(r1, new Set([gpu.id]));
  t("4. using the part in a rig deducts nothing", avail() === 63685 && Store.get("inventory", gpu.id).assignedRigId === r1);

  /* 5, 6 */
  c0 = cash();
  t("rig sells", Actions.markRigSold(r1).ok);
  t("5. the full sale revenue comes back, once", avail() === 93685 && near(cash() - c0, 30000));
  t("growth is the profit, not the revenue", F.model().growthRsd === 20000 && F.model().stockRsd === 0);
  t("a second sale of the rig is refused", Actions.markRigSold(r1).ok === false && avail() === 93685);
  const s1 = Store.all("sales").find(s => s.rigId === r1);
  Actions.updateSale(s1.id, {buyerPrice:28000});
  t("correcting the price moves the budget by the difference", avail() === 91685);
  Actions.removeSale(s1.id);
  t("6. reversing the sale restores the budget and Treasury", avail() === 63685 && near(cash(), c0));

  /* planned parts and postage paid at the sale */
  const rp = rig("PLANNED RIG", {CPU:{kind:"PLANNED", label:"CPU", cost:5000, originalPrice:5000, currency:"RSD"}}, {expectedSalePrice:9000, status:"ASSEMBLED"});
  const before = avail(), sold = Actions.markRigSold(rp);
  if (sold.ok){
    t("planned parts are paid once at the sale", near(avail() - before, 9000 - 5000) && near(cash() - c0, 4000));
    Actions.removeSale(Store.all("sales").find(s => s.rigId === rp).id);
  }
  t("planned-part sale path ran and reversed", sold.ok && avail() === before);

  /* postage */
  const posted = buy({model:"Posted", purchasePrice:1000, postageEnabled:true, postageAmount:500, postageCurrency:"RSD", postageStatus:"CONFIRMED"});
  t("confirmed postage is deducted once", avail() === 63685 - 1500);
  Actions.updateInventory(posted.id, {notes:"touch"});
  t("an unrelated edit deducts nothing", avail() === 63685 - 1500);
  Actions.removeInventory(posted.id);
  t("deleting a cancelled purchase returns part and postage", avail() === 63685);

  /* 7 */
  c0 = cash();
  t("7. a partial refund comes back once", F.refund(gpu.id, 2000, "faulty fan", "ref-1").ok && F.refund(gpu.id, 2000, "faulty fan", "ref-1").already && avail() === 65685 && near(cash() - c0, 2000));
  t("7. the refund lowers the part's cost and is kept on record", Store.get("inventory", gpu.id).purchasePrice === 8000 && Store.get("inventory", gpu.id).refunds.length === 1);
  t("a refund above the price is refused", !F.refund(gpu.id, 9000).ok && avail() === 65685);
  const eurPart = buy({model:"Euro part", purchasePrice:20, currency:"EUR"});
  t("a euro purchase uses PN_FX", near(avail(), 65685 - 20 * E));
  F.refund(eurPart.id, 5 * E, "", "ref-2");
  t("a euro refund is exact", near(avail(), 65685 - 15 * E) && near(Store.get("inventory", eurPart.id).purchasePrice, 15));
  Actions.removeInventory(eurPart.id);

  /* 8, 9 */
  const r2 = rig("NEXT RIG", {CPU:{kind:"PLANNED", label:"CPU", cost:12000, originalPrice:12000, currency:"RSD"}}, {});
  t("a planned rig is not reserved by itself", F.model().reservedRsd === 0);
  t("the build need is read from the rig", F.needOf(Store.get("rigs", r2)) === 12000);
  c0 = cash();
  t("8. reserving lowers free money only", F.reserve(r2, 12000).ok && F.model().freeRsd === 53685 && avail() === 65685 && cash() === c0);
  t("reserving the same again changes nothing", F.reserve(r2, 12000).already && F.model().reservedRsd === 12000);
  t("reserving more than is free is refused", !F.reserve(r2, 70000).ok);
  F.release(r2);
  t("8. releasing restores it", F.model().freeRsd === 65685 && F.release(r2).already);
  F.reserve(r2, 12000);
  const cpu = buy({category:"CPU", model:"Test CPU", purchasePrice:9000, budgetRigId:r2});
  let m = F.model();
  t("9. a reserved purchase is spent once", avail() === 56685 && m.reservedRsd === 3000 && m.freeRsd === 53685);
  F.release(r2); F.reserve(r2, 12000);
  const cpu2 = buy({category:"CPU", model:"Test CPU 2", purchasePrice:4000});
  const d2 = J(Store.get("rigs", r2)); d2.slots.CPU = vault(cpu2); save(d2);
  t("9. picking the bought part in the rig also uses the reservation", F.model().reservedRsd === 8000 && avail() === 52685);
  t("free money never exceeds available", F.model().freeRsd === 44685);
  Store.update("rigs", r2, {status:"SOLD"});
  t("a sold rig holds no reservation", F.model().reservedRsd === 0);
  Store.update("rigs", r2, {status:"PLANNED"});
  F.release(r2);
  t("the build check warns when a rig needs more than is free", F.checkBuild({id:"x", slots:{CPU:{kind:"PLANNED", label:"C", cost:60000, currency:"RSD"}}}).shortRsd === 60000 - F.model().freeRsd);
  t("Rig Assembly shows the shortfall", /Short by/.test(F.railHtml({id:"x", slots:{CPU:{kind:"PLANNED", label:"C", cost:60000, currency:"RSD"}}})));

  /* 10, 11 and other sources */
  let a0 = avail();
  buy({model:"For goodwill", fundingSource:"GOODWILL"});
  t("10. a GOODWILL purchase does not touch the budget", avail() === a0);
  const clientPart = buy({model:"For a client", fundingSource:"CLIENT"});
  t("11. a client-funded purchase does not touch the budget", avail() === a0);
  buy({model:"Own", fundingSource:"PERSONAL"});
  buy({model:"Quest", sourceDetail:"ROAD TO acquisition"});
  buy({model:"Had it", acquisitionKind:"OWNED"});
  t("personal, ROAD TO and already-owned parts do not touch the budget", avail() === a0);
  const rc = rig("CLIENT RIG", {GPU:vault(clientPart)}, {expectedSalePrice:15000, status:"ASSEMBLED", fundingSource:"CLIENT"});
  bindRigParts(rc, new Set([clientPart.id])); Actions.markRigSold(rc);
  t("a client-funded rig does not credit the budget", Store.get("rigs", rc).status === "SOLD" && avail() === a0);
  const moved = buy({model:"Wrong source", purchasePrice:3000}), events = Store.all("timeline").length;
  Actions.updateInventory(moved.id, {fundingSource:"PERSONAL"});
  t("changing who paid corrects the budget and is logged", avail() === a0 && Store.all("timeline").length === events + 1);
  t("personal project purchases stay personal", F.projectSource({purpose:"PERSONAL"}) === "PERSONAL" && F.projectSource({purpose:"FLIP"}) === "RIG_BUDGET");

  /* a part sold on its own, then deleted */
  a0 = avail();
  const single = buy({model:"Single", purchasePrice:2000});
  Actions.markInventorySold(single.id, {salePrice:2500, saleCurrency:"RSD", saleDate:"2026-12-25"});
  t("a budget part sold alone returns its price", avail() === a0 + 500);
  Store.remove("inventory", single.id) ; Store.insert("inventory", J(single));
  Store.update("inventory", single.id, {status:"SOLD"});
  Actions.removeInventory(single.id);
  t("deleting a sold part does not refund the purchase", !Store.get("inventory", single.id) && avail() === a0 + 500);

  /* 12 */
  const core = buy({model:"Bundle GPU", purchasePrice:6000});
  const bd = newRigDraft("BUNDLE RIG"); bd.slots.GPU = vault(core); bd.expectedSalePrice = 20000; bd.status = "ASSEMBLED";
  const extra = PN_BUNDLE.create(bd, {name:"Test keyboard", type:"KEYBOARD", costRsd:0});
  bd.bundlePrice = 25000;
  const rb = save(bd); bindRigParts(rb, new Set([core.id]));
  a0 = avail(); c0 = cash();
  const sb = Actions.markRigSold(rb, PN_BUNDLE.warning ? PN_BUNDLE.warning(Store.get("rigs", rb)) : undefined);
  t("12. a bundle credits its total once", extra.ok !== false && sb.ok && sb.bundle && near(avail() - a0, 25000) && near(cash() - c0, 25000));
  Actions.removeSale(sb.saleId);
  t("12. reversing the bundle takes it out once", near(avail(), a0) && near(cash(), c0));

  /* capital */
  c0 = JSON.stringify(Store.load().treasury); a0 = avail();
  const g0 = F.model().growthRsd;
  F.addEntry("ADD", 5000, "", "e1");
  t("17. the same entry is recorded once", F.addEntry("ADD", 5000, "", "e1").already && avail() === a0 + 5000);
  F.addEntry("WITHDRAW", 2000, "profit", "e2");
  t("adding and taking out move the budget, not Treasury or growth", avail() === a0 + 3000 && JSON.stringify(Store.load().treasury) === c0 && F.model().growthRsd === g0);
  t("taking out more than is free is refused", !F.addEntry("WITHDRAW", 9999999).ok);
  t("a correction needs a reason", !F.addEntry("ADJUST", -10).ok && F.addEntry("ADJUST", -10, "count").ok && avail() === a0 + 2990);
  t("the history adds up to the balance", near(F.history().reduce((n, x) => n + x.amountRsd, 0), avail()));

  /* 14 */
  const merge = window.PN_LEDGER_MERGE.merge, base = J(Store.load());
  base.rigBudget = undefined; delete base.rigBudget;
  const opened = (rows, at) => { const L = J(base); L.rigBudget = {entries:[{id:"opening", kind:"OPENING", amountRsd:73685, at, note:"", baseline:rows}], reservations:[]}; return L; };
  const both = merge(base, opened([["a", 1, null]], "2026-12-25T10:00:00Z"), opened([["b", 2, null]], "2026-12-25T09:00:00Z"));
  t("14. started on two devices: one opening, the cloud one", !both.blocked && both.ledger.rigBudget.entries.length === 1 && JSON.stringify(both.ledger.rigBudget.entries[0].baseline) === '[["b",2,null]]');
  const live = J(Store.load()), L = J(live), C = J(live);
  L.rigBudget.entries.push({id:"l1", kind:"ADD", amountRsd:100, at:"2026-12-25T11:00:00Z", note:""});
  C.rigBudget.entries.push({id:"c1", kind:"ADD", amountRsd:200, at:"2026-12-25T11:01:00Z", note:""});
  C.inventory.push(Object.assign(J(cpu), {id:"cloud-part"}));
  const mm = merge(live, L, C);
  t("14. entries from two devices are both kept", !mm.blocked && !mm.conflicts.length && mm.ledger.rigBudget.entries.length === live.rigBudget.entries.length + 2);
  const old = J(live); delete old.rigBudget;
  t("14. a device that never saw the budget cannot remove it", !!merge(old, old, live).ledger.rigBudget);

  /* 15 */
  a0 = avail();
  const backup = J(Store.load()), m0 = JSON.stringify(F.model());
  F.addEntry("ADD", 777, "after the backup");
  Store.replaceAll(backup);
  t("15. a backup restores the budget exactly", avail() === a0 && JSON.stringify(F.model()) === m0);
  t("15. starting again after a restore changes nothing", F.start(73685).already && avail() === a0);

  /* War Chest and money that is not the owner's */
  a0 = avail(); c0 = cash();
  const cp = buy({model:"Client GPU", fundingSource:"CLIENT", postageEnabled:true, postageAmount:500, postageCurrency:"RSD", postageStatus:"CONFIRMED"});
  const gp = buy({model:"Goodwill GPU", fundingSource:"GOODWILL"});
  t("War Chest pays nothing for client and GOODWILL parts or their postage", near(cash(), c0) && avail() === a0);
  const flows = id => Store.load().treasury.flows.filter(f => f.refId === id);
  t("the purchase keeps its record and says who paid", flows(cp.id).length === 2 && flows(cp.id).every(f => f.paidBy === "CLIENT" && f.signedDelta === 0) && flows(cp.id)[0].amount > 0);
  Actions.updateInventory(cp.id, {purchasePrice:11000});
  t("a price edit on a client part still takes nothing", near(cash(), c0));
  Actions.updateInventory(cp.id, {fundingSource:"RIG_BUDGET"});
  t("switching to the rig budget charges both once", near(c0 - cash(), 11500) && near(a0 - avail(), 11500) && flows(cp.id).every(f => !f.paidBy));
  Actions.updateInventory(cp.id, {notes:"touch"});
  t("an unrelated edit charges nothing more", near(c0 - cash(), 11500));
  Actions.updateInventory(cp.id, {fundingSource:"CLIENT"});
  t("switching back returns both exactly", near(cash(), c0) && avail() === a0);
  buy({model:"Own money", fundingSource:"PERSONAL", purchasePrice:700});
  t("personal money still leaves War Chest", near(c0 - cash(), 700));
  c0 = cash();
  Actions.removeInventory(gp.id);
  t("deleting a GOODWILL part returns nothing", near(cash(), c0));
  const crig = rig("CLIENT PLANNED", {CPU:{kind:"PLANNED", label:"CPU", cost:5000, originalPrice:5000, currency:"RSD"}}, {expectedSalePrice:9000, status:"ASSEMBLED", fundingSource:"CLIENT"});
  Actions.markRigSold(crig);
  t("a client rig's planned parts are not taken from War Chest at the sale", near(cash() - c0, 9000));
  Actions.removeSale(Store.all("sales").find(s => s.rigId === crig).id);
  t("undoing that sale restores War Chest", near(cash(), c0));
  const chk = J(Store.load()), chkL = J(chk); chkL.rigBudget.entries.push({id:"sync1", kind:"ADD", amountRsd:1, at:"2026-12-25T12:00:00Z", note:""});
  const pre = J(chk); pre.inventory = pre.inventory.filter(i => i.id !== cp.id); pre.treasury.flows = pre.treasury.flows.filter(f => f.refId !== cp.id);
  const synced = window.PN_LEDGER_MERGE.merge(pre, chk, J(pre));
  t("a client part syncs without being held for review", !synced.blocked && synced.ledger.inventory.some(i => i.id === cp.id));
  const bad = J(chk); bad.inventory.find(i => i.id === cp.id).fundingSource = "RIG_BUDGET";
  t("a zero charge on the owner's own purchase is still held", !!window.PN_LEDGER_MERGE.merge(pre, bad, J(pre)).blocked);

  /* growth with parts the budget did not pay for */
  const sellRig = (name, part, price) => { const id = rig(name, {GPU:vault(part)}, {expectedSalePrice:price, status:"ASSEMBLED"}); bindRigParts(id, new Set([part.id])); Actions.markRigSold(id); return Store.all("sales").find(s => s.rigId === id).id; };
  const growth = () => F.model().growthRsd;
  let g1 = growth(); a0 = avail();
  const so = sellRig("FROM OLD STOCK", oldStock, 12000);
  t("a rig from a part bought before the start grows by its profit only", near(growth() - g1, 12000 - 7000) && avail() - a0 === 12000);
  Actions.removeSale(so);
  t("undoing it restores the growth", near(growth(), g1) && avail() === a0);
  const mine = buy({model:"Personal GPU", fundingSource:"PERSONAL", purchasePrice:4000});
  g1 = growth(); const sp = sellRig("FROM PERSONAL", mine, 9000);
  t("a part from personal money counts at its cost too", near(growth() - g1, 5000));
  Actions.removeSale(sp);
  g1 = growth(); const sc = sellRig("WITH CLIENT PART", cp, 9000);
  t("a client-paid part costs the shop nothing", near(growth() - g1, 9000));
  Actions.removeSale(sc);
  const fresh = buy({model:"Budget GPU", purchasePrice:6000}); g1 = growth();
  const sf = sellRig("FROM BUDGET", fresh, 10000);
  t("a part the budget paid for is not subtracted twice", near(growth() - g1, 4000));
  Actions.removeSale(sf);

  /* a backup from before the budget */
  const full = J(Store.load()), ancient = J(full);
  delete ancient.rigBudget; ancient.inventory = ancient.inventory.filter(i => i.id !== fresh.id); ancient.treasury.flows = ancient.treasury.flows.filter(f => f.refId !== fresh.id);
  ancient.inventory.forEach(i => { delete i.fundingSource; });
  const load = (raw, drop) => { state.importPreview = {fileName:"old.json", raw:J(raw), counts:{inventory:1}, dropRigBudget:drop}; };
  F.reserve(r2, 3000);
  a0 = avail(); g1 = growth(); const h0 = F.model().reservedRsd;
  load(ancient);
  const backupHtml = () => ROUTES.find(r => r.key === "backup").render();
  t("the restore screen offers to keep the budget, ticked", /data-fund-keep checked/.test(backupHtml()) && /Keep my rig budget/.test(backupHtml()));
  applyImport();
  t("keeping it holds the balance, growth and reservation", avail() === a0 && near(growth(), g1) && F.model().reservedRsd === h0 && F.model().movements.length === 0);
  t("the restored records are the backup's", !Store.get("inventory", fresh.id) && Store.load().rigBudget.entries.filter(e => e.id === "opening").length === 1);
  t("the history still adds up", near(F.history().reduce((n, x) => n + x.amountRsd, 0), avail()));
  buy({model:"After restore", purchasePrice:1000});
  t("later purchases are deducted normally", avail() === a0 - 1000 && near(growth(), g1));
  load(ancient); applyImport();
  t("a second restore holds the balance again", avail() === a0 - 1000 && near(growth(), g1));
  load(full);
  t("a backup that has a budget is restored as it is", !/data-fund-keep/.test(backupHtml()) && (applyImport(), JSON.stringify(Store.load().rigBudget) === JSON.stringify(full.rigBudget)));
  load(ancient, true); applyImport();
  t("unticking it removes the budget", !F.model().open);
  Store.replaceAll(full);

  /* rendering writes nothing */
  let writes = 0; const persist = Store.persist; Store.persist = function(){ writes++; return persist.apply(this, arguments); };
  const html = ROUTES.find(r => r.key === "dashboard").render(); ROUTES.find(r => r.key === "dashboard").render();
  Store.persist = persist;
  t("COMMAND shows the card and rendering writes nothing", html.includes('data-rig-fund="open"') && writes === 0);
  const bw = ROUTES.find(r => r.key === "rigbuild"); state.rigDraft = null; state.rigFamilyView = null;
  const cards = h => h.split('data-rig-fund="open"').length - 1, listHtml = bw.render();
  t("BLOODWORKS shows the same card once, above the rigs", cards(listHtml) === 1 && listHtml.includes(F.cardHtml()) && html.includes(F.cardHtml()) && listHtml.indexOf("data-rig-fund=") < listHtml.indexOf("data-rig-list-v2"));
  state.rigDraft = newRigDraft("X"); t("the rig editor keeps its one line instead of the card", cards(bw.render()) === 0); state.rigDraft = null;
  const schema = FORM_SCHEMAS.inventory(null).fields.find(f => f.key === "fundingSource");
  t("the part form asks who paid, rig budget first", !!schema && /value="RIG_BUDGET" selected/.test(renderFieldHtml(schema, null)));
  t("an older part shows Not set, not the rig budget", /value="" selected/.test(renderFieldHtml(schema, Store.get("inventory", oldStock.id))));
  t("text from records is escaped", (F.addEntry("ADD", 1, "<img src=x>"), !F.cardHtml().includes("<img")));
  return out;
})()`, sandbox);

let failed = 0;
for (const [name, ok] of results) { console.log((ok ? "PASS" : "FAIL") + "  " + name); if (!ok) failed++; }
console.log(failed ? "\n" + failed + " FAILED of " + results.length : "\nALL PASSED (" + results.length + " assertions)");
if (failed) process.exitCode = 1;

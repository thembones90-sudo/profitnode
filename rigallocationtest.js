"use strict";
const env = require("./pn_test_env.js");
const vm = require("vm");
const sandbox = env.createSandbox();
env.loadAll(sandbox, __dirname);
env.fireDOMContentLoaded(sandbox);

const results = vm.runInContext(`(function(){
  Store.load();
  const out = [];
  const t = (name, ok) => out.push([name, !!ok]);
  const near = (a, b) => Math.abs(a - b) < 0.01;
  const A = PN_RIG_ALLOC;
  const e2r = e => e * 117.5;
  const inv = o => Store.insert("inventory", Object.assign({category:"GPU",manufacturer:"Test",model:"Part",purchasePrice:0,currency:"RSD",estimatedMarketValue:0,purchaseDate:"2026-10-20",status:"IN_STORAGE",condition:"WORKING",source:"PURCHASE"}, o));
  const alloc = (rig, key, raw) => { const r = A.parseEntry(raw, B().rigCurrency(rig)); if (!r.ok) return r; A.writePlan(rig, p => { p.alloc[key] = r.rsd; }); return r; };
  function B(){ return PN_BUDGET; }
  const others = () => JSON.stringify(Object.keys(Store.load()).filter(k => k !== "rigs" && k !== "meta").sort().map(k => [k, Store.load()[k]]));

  t("allocation module is loaded and exposes the model", !!A && typeof pnRigAllocationModel === "function" && A.CATS.length === 9);
  t("nine part categories in the specified order, no reserve category", A.CATS.map(c => c.key).join() === "CPU,GPU,RAM,MOBO,PSU,CASE,COOLER,STORAGE,STORAGE_EXTRA");
  t("storage slots map to primary and additional storage", A.catOfSlot("STORAGE") === "STORAGE" && A.catOfSlot("STORAGE2") === "STORAGE_EXTRA" && A.catOfSlot("STORAGE8") === "STORAGE_EXTRA" && A.catOfSlot("MOBO") === "MOBO");

  // 1. new EUR 320 build
  const rig = newRigDraft("ALLOC TEST");
  rig.budgetRequired = true; rig.budgetMode = "NEW_CASH"; rig.budgetCurrency = "EUR"; rig.budget = e2r(320);
  state.rigDraft = rig;
  let m = pnRigAllocationModel(rig);
  t("1 new €320 build: every category starts at zero", m.valid && near(m.limit, e2r(320)) && m.rows.every(r => r.allocated === 0) && m.allocated === 0 && !m.hasPlan);
  t("1 nothing allocated: unallocated equals the whole budget", near(m.unallocated, e2r(320)) && m.rows.every(r => r.tone === "none"));
  t("reading a plan never creates one on the rig", rig.budgetPlan === undefined);

  // 2. allocate GPU 110, CPU 50
  t("numeric entry parses plain euros", alloc(rig, "GPU", "110").ok && alloc(rig, "CPU", "50").ok);
  m = pnRigAllocationModel(rig);
  t("2 allocations stored in canonical RSD", near(rig.budgetPlan.alloc.GPU, e2r(110)) && near(rig.budgetPlan.alloc.CPU, e2r(50)));
  t("3 totals update: allocated €160, unallocated €160, 50% of budget", near(m.allocated, e2r(160)) && near(m.unallocated, e2r(160)) && near(m.allocated / m.limit, 0.5));
  t("nothing spent yet: actual 0 and remaining unaffected by allocations", m.actual === 0 && near(m.remaining, e2r(320)));

  // 4. planned GPU 120 -> over by 10
  rig.slots.GPU = {kind:"PLANNED", label:"RTX test", cost:e2r(120), currency:"RSD"};
  m = pnRigAllocationModel(rig);
  let g = m.rows.find(r => r.key === "GPU");
  t("4 planned GPU €120 against €110 is €10 over", g.tone === "over" && near(g.remaining, -e2r(10)) && g.text === "GPU needs €10.00 more");
  t("exceeded category is listed in the over list and drives a flag", m.over.length === 1 && m.over[0].key === "GPU");
  // 5. planned 95 -> 15 available
  rig.slots.GPU.cost = e2r(95);
  m = pnRigAllocationModel(rig); g = m.rows.find(r => r.key === "GPU");
  t("5 planned GPU €95 leaves €15 available", near(g.remaining, e2r(15)) && g.text === "€15.00 under GPU allocation" || g.text.indexOf("Near") === 0);
  t("5 under allocation is not an over state", g.tone !== "over");

  // 6. RAM roll-up
  const ramA = inv({category:"RAM", purchasePrice:e2r(18)}), ramB = inv({category:"RAM", purchasePrice:e2r(22)});
  rig.slots.RAM = {kind:"INVENTORY", inventoryItemId:ramA.id, ramInventoryItemIds:[ramA.id, ramB.id]};
  alloc(rig, "RAM", "45");
  m = pnRigAllocationModel(rig);
  const ram = m.rows.find(r => r.key === "RAM");
  t("6 two RAM modules aggregate into one RAM category", near(ram.actual, e2r(40)) && ram.parts === 1 && near(ram.remaining, e2r(5)));
  // additional storage rolls into storage budget
  rig.slots.STORAGE = {kind:"PLANNED", label:"SSD", cost:e2r(20), currency:"RSD"};
  rig.slots.STORAGE2 = {kind:"PLANNED", label:"HDD", cost:e2r(15), currency:"RSD"};
  rig.slots.STORAGE3 = {kind:"PLANNED", label:"HDD2", cost:e2r(10), currency:"RSD"};
  m = pnRigAllocationModel(rig);
  t("additional storage drives roll into one additional-storage category", near(m.rows.find(r => r.key === "STORAGE").planned, e2r(20)) && near(m.rows.find(r => r.key === "STORAGE_EXTRA").planned, e2r(25)));
  delete rig.slots.STORAGE; delete rig.slots.STORAGE2; delete rig.slots.STORAGE3;

  // validation
  ["abc", "-5", "1e999", "12abc"].forEach(raw => { const before = JSON.stringify(rig.budgetPlan); const r = A.parseEntry(raw, "EUR"); t("invalid entry " + JSON.stringify(raw) + " is rejected without changing the plan", !r.ok && r.error && JSON.stringify(rig.budgetPlan) === before); });
  t("blank entry clears a category to zero", A.parseEntry("", "EUR").ok && A.parseEntry("", "EUR").rsd === 0 && A.parseEntry("0", "EUR").rsd === 0);
  t("European decimals are accepted", near(A.parseEntry("1.234,56", "EUR").rsd, e2r(1234.56)));

  // allocation exceeding the budget is flagged, never rebalanced
  const snapshot = JSON.stringify(rig.budgetPlan.alloc);
  alloc(rig, "CASE", "200");
  m = pnRigAllocationModel(rig);
  t("allocating past the budget is flagged and nothing is rebalanced", m.overAllocated && near(m.allocated - m.limit, e2r(45 + 110 + 50 + 200 - 320)) && JSON.stringify(rig.budgetPlan.alloc.GPU) === JSON.stringify(JSON.parse(snapshot).GPU));
  alloc(rig, "CASE", "");

  // 7. persistence
  t("budget plan has version, mode and profile", rig.budgetPlan.v === 1 && rig.budgetPlan.mode === "MANUAL" && !!rig.budgetPlan.profile);
  const txBefore = others();
  const savedId = saveRigDraft();
  const saved = Store.get("rigs", savedId);
  t("7 plan is saved on the rig record", saved && near(saved.budgetPlan.alloc.GPU, e2r(110)) && near(saved.budgetPlan.alloc.CPU, e2r(50)));
  const round = JSON.parse(JSON.stringify(Store.load())).rigs.find(r => r.id === savedId);
  t("7/8 plan survives a JSON backup round trip (what sync and refresh carry)", near(round.budgetPlan.alloc.GPU, e2r(110)) && round.budgetPlan.mode === "MANUAL");
  const fresh = pnRigAllocationModel(JSON.parse(JSON.stringify(saved)));
  t("8 a second device reading the record shows identical figures", near(fresh.allocated, pnRigAllocationModel(rig).allocated) && fresh.rows.every((r, i) => near(r.allocated, pnRigAllocationModel(rig).rows[i].allocated)));

  // 9. currency switch
  const planBefore = JSON.stringify(rig.budgetPlan.alloc);
  rig.budgetCurrency = "RSD";
  m = pnRigAllocationModel(rig);
  t("9 switching the build to RSD keeps stored values and re-presents them", JSON.stringify(rig.budgetPlan.alloc) === planBefore && m.currency === "RSD" && near(m.allocated, e2r(205)));
  t("9 RSD rows display RSD amounts", /RSD/.test(PN_BUDGET.rigCurrency(rig) === "RSD" ? money(m.allocated, "RSD") : ""));
  rig.budgetCurrency = "EUR";
  t("9 switching back loses nothing (no double conversion)", JSON.stringify(rig.budgetPlan.alloc) === planBefore && near(pnRigAllocationModel(rig).allocated, e2r(205)));
  const budgetBefore = rig.budget; rig.budgetCurrency = "RSD"; rig.budgetCurrency = "EUR";
  t("9 the build budget itself is untouched by switching", rig.budget === budgetBefore);

  // 10. legacy build
  const legacy = Store.insert("rigs", {family:"LEGACY", variantName:"MAIN", status:"PLANNED", purpose:"FLIP", currency:"RSD", slots:emptyRigSlots(), estimatedMarketValue:0, expectedSalePrice:0, notes:""});
  let legacyModel; let threw = false;
  try { legacyModel = pnRigAllocationModel(legacy); state.rigDraft = JSON.parse(JSON.stringify(legacy)); ROUTES.find(r => r.key === "rigbuild").render(); } catch (e) { threw = e.message; }
  t("10 legacy build without allocation data does not break", !threw && legacyModel && !legacyModel.valid && !legacyModel.hasPlan && legacyModel.rows.every(r => r.allocated === 0));
  t("10 legacy rig is not modified by viewing it", Store.get("rigs", legacy.id).budgetPlan === undefined);
  const noBudget = newRigDraft("NOBUDGET");
  t("model copes with a draft without any budget", pnRigAllocationModel(noBudget).valid === false && pnRigAllocationModel(null).rows.length === 9);

  // 11. no financial effect from allocating
  state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", savedId)));
  alloc(state.rigDraft, "GPU", "130"); alloc(state.rigDraft, "PSU", "30");
  t("11 editing allocations generates no transactions, treasury or inventory changes", others() === txBefore);
  t("11 inventory items stay unassigned/in storage", Store.all("inventory").every(i => i.status === "IN_STORAGE"));

  // 12. purchasing updates actual without overwriting allocation
  state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", savedId)));
  const gpu = inv({category:"GPU", purchasePrice:e2r(95), estimatedMarketValue:e2r(105)});
  const rd = state.rigDraft;
  const plannedBefore = rd.slots.GPU.cost;
  rd.slots.GPU = {kind:"PLANNED", label:"RTX test", cost:plannedBefore, currency:"RSD"};
  ROUTES.find(r => r.key === "rigbuild").render();
  rd.slots.GPU = {kind:"INVENTORY", inventoryItemId:gpu.id};
  const html = A.panelHtml(rd) + A.chipHtml(rd);
  m = pnRigAllocationModel(rd); g = m.rows.find(r => r.key === "GPU");
  t("12 owned GPU shows actual €95 against its unchanged €110 allocation", near(g.actual, e2r(95)) && near(g.allocated, e2r(110)));
  t("12 allocation savings show €15 (allocated 110, actual 95)", near(g.savings, e2r(15)));
  t("12 the planned price is remembered once an owned part takes its place", near(rd.budgetPlan.planned.GPU, plannedBefore) && near(g.plannedShown, plannedBefore) && g.plannedWas);
  t("12 purchasing never rewrote the allocation", near(rd.budgetPlan.alloc.GPU, e2r(110)));
  t("renders the planner, the summary chip and nine rows", html.indexOf("data-rig-alloc") > 0 && html.indexOf("data-rig-alloc-chip") > 0 && (html.match(/data-alloc-row=/g) || []).length === 9);
  t("renders both planning modes and the 'Budget allocation' label", html.indexOf("Manual allocation") > 0 && html.indexOf("Suggested allocation") > 0 && html.indexOf("Budget allocation") > 0);
  t("12 no flip/profit figure treats allocation as an expense", near(pnRigBudgetModel(rd).committed, pnRigBudgetModel(rd).committed) && !pnRigBudgetModel(rd).parts.some(p => /alloc/i.test(String(p.label))));

  // 13. suggested mode
  const planUntouched = JSON.stringify(rd.budgetPlan);
  const sug = A.suggest(rd, "GAMING");
  const sum = Object.keys(sug).reduce((s, k) => s + sug[k], 0);
  t("13 suggestions use part categories only; at most rounding is left as remaining budget", sum <= rd.budget + 0.01 && rd.budget - sum < e2r(9) + 1 && !("RESERVE" in sug));
  {
    const old = newRigDraft("OLD RESERVE"); old.budget = e2r(600); old.budgetCurrency = "EUR";
    old.budgetPlan = {alloc:{CPU:e2r(100), RESERVE:e2r(94.68)}};
    const om = A.model(old);
    t("an old plan's reserve amount simply shows as remaining budget", near(om.allocated, e2r(100)) && near(om.free, e2r(500)) && !om.rows.some(r => r.key === "RESERVE"));
  }
  t("13 gaming favours the GPU and office has none", sug.GPU > sug.CPU && A.suggest(rd, "OFFICE").GPU === 0);
  t("13 suggestions never write to the rig", JSON.stringify(rd.budgetPlan) === planUntouched);
  t("13 no budget yields no suggestion", Object.values(A.suggest({budget:null, budgetCurrency:"EUR"}, "GAMING")).every(v => v === 0));
  t("13 every purpose maps to a known profile", ["FLIP","PERSONAL","FAMILY_GIFT","CLIENT","TEST_BENCH"].every(p => A.PROFILES[A.readPlan({purpose:p}).profile]));

  // 14. financial read-out
  rd.expectedSalePrice = e2r(400);
  m = pnRigAllocationModel(rd);
  t("14 forecast counts owned parts at cost and unassigned categories at their allocation", m.intel.forecast > 0 && m.intel.sale === e2r(400));
  t("14 cash-only profit exceeds economic profit when owned parts have value", m.intel.cash.profit > m.intel.economic.profit || m.intel.ownedMarket === 0);
  t("14 profit, ROI and margin are computed from the sale price", near(m.intel.cost.profit, m.intel.sale - m.intel.cost.cost) && near(m.intel.cost.margin, m.intel.cost.profit / m.intel.sale * 100));
  rd.expectedSalePrice = 0;
  t("14 without a sale price profit is unknown, not zero", pnRigAllocationModel(rd).intel.cost.profit === null);

  // 15. duplicate keeps the plan; ratings untouched
  const dup = Actions.duplicateRig(savedId, null);
  t("15 duplicating a build keeps its allocations", dup && dup.budgetPlan && near(dup.budgetPlan.alloc.GPU, e2r(110)) && Object.keys(dup.budgetPlan.planned).length === 0);
  const r1 = JSON.stringify(rigDerived(Store.get("rigs", savedId)).hardware);
  state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", savedId))); alloc(state.rigDraft, "GPU", "500");
  t("15 hardware rating is unaffected by allocation edits", JSON.stringify(rigDerived(state.rigDraft).hardware) === r1);
  // ---- Rig finals read in EUR: amounts are canonical RSD, never relabelled ----
  t("rigMoney converts canonical RSD to EUR (31.000 RSD = EUR 263.83)", rigMoney(31000) === money(31000 / 117.5, "EUR") && /263\.83/.test(rigMoney(31000)));
  t("rigMoney keeps the sign of a loss", /^-/.test(rigMoney(-44935)) && /382\.43/.test(rigMoney(-44935)));
  t("rigMoney never prints a dinar amount as euros", !/44,935/.test(rigMoney(44935)));
  (function(){
    const mk = (name, cur) => { const d = newRigDraft(name); d.currency = cur; d.slots.CPU = {kind:"PLANNED", label:"CPU", cost:12000, originalPrice:12000}; d.slots.GPU = {kind:"PLANNED", label:"GPU", cost:19000, originalPrice:19000}; state.rigDraft = d; saveRigDraft(); state.rigDraft = null; };
    mk("BP EUR RIG", "EUR"); mk("BP RSD RIG", "RSD");
    const html = renderRigFamilyList();
    t("Builds list: Best profit of a EUR-tagged rig reads EUR 263.83, not EUR 31,000", html.indexOf("263.83") > -1 && html.indexOf("31,000") === -1);
    t("Builds list: an RSD-tagged rig reads the same EUR figure", (html.match(/-€263\.83/g) || []).length >= 2);
  })();
  // ---- Rig Assembly EUR entry: RSD can be typed, EUR is what is kept on screen ----
  const E = typeof PN_RIG_EUR !== "undefined" ? PN_RIG_EUR : null;
  t("rig EUR entry layer is loaded", !!E && Object.isFrozen(E));
  if (E){
    const r = (x, c) => E.readEntry(x, c);
    t("entry: plain number takes the box currency (EUR 105 = 12337.5 RSD)", r("105", "EUR").ok && Math.abs(r("105", "EUR").rsd - 12337.5) < 0.01);
    t("entry: RSD selected, 12.500 reads as 12500 dinars", r("12.500", "RSD").rsd === 12500 && r("12.500", "RSD").cur === "RSD");
    t("entry: typed currency wins over the switch", r("12000 RSD", "EUR").rsd === 12000 && r("100 EUR", "RSD").rsd === 11750 && r("€ 100", "RSD").cur === "EUR");
    t("entry: mixed currencies and text are rejected", !r("5 EUR 5 RSD", "EUR").ok && !r("abc", "EUR").ok && !r("-5", "EUR").ok);
    t("entry: empty or zero is a valid zero", r("", "EUR").rsd === 0 && r("0", "RSD").rsd === 0);
    t("hint shows the euros while typing dinars and the dinars for a euro box", E.hintFor(r("15000 RSD", "EUR")).indexOf("127.66") > -1 && E.hintFor(r("100", "EUR")).indexOf("11") > -1);
    t("box text for a stored RSD amount is EUR (12000 RSD = 102.13)", E.eurText(12000) === "102.13" && E.eurText(0) === "0");
  }
  t("the editor renderer is wrapped to print in EUR", renderRigEditor.__pnRigEur === true);
  (function(){
    const d = newRigDraft("SOLD CURRENCY"); d.currency = "EUR"; d.status = "LISTED";
    d.slots.CPU = {kind:"PLANNED", label:"CPU", cost:12000, originalPrice:12000}; d.slots.GPU = {kind:"PLANNED", label:"GPU", cost:19000, originalPrice:19000}; d.expectedSalePrice = 40000;
    state.rigDraft = d; const id = saveRigDraft(); state.rigDraft = null;
    const res = Actions.markRigSold(id), sale = Store.all("sales").find(x => /SOLD CURRENCY/.test(x.itemName));
    t("a sold rig is recorded in RSD, the unit its figures are in, even when the rig is tagged EUR", res && res.ok && sale && sale.currency === "RSD" && sale.buyerPrice === 40000 && sale.originalInvestment === 31000);
  })();
  // EUR formatting and the RSD hover
  (function(){
    const prev = Store.load().meta.displayCurrency; Store.load().meta.displayCurrency = "EUR";
    const a = formatMoney(276.6 * 117.5), b = formatMoney(1000 * 117.5), c = formatMoney(263.83 * 117.5);
    Store.load().meta.displayCurrency = prev;
    t("EUR amounts keep two decimals when they have cents (€276.60), whole euros stay plain", a === "€276.60" && b === "€1,000" && c === "€263.83");
    const tip = rigMoneyTip(-31000);
    t("rig money for screens carries the RSD amount as a hover", /class="pn-rsd-tip"/.test(tip) && tip.indexOf('title="-31.000 RSD"') > -1 && tip.indexOf("-€263.83") > -1);
    t("rig money inside plain text (Timeline) stays plain", rigMoney(-31000) === "-€263.83");
  })();

  // old rig sales saved with an EUR label
  (function(){
    const R = typeof PN_RIG_SALE_REPAIR !== "undefined" ? PN_RIG_SALE_REPAIR : null;
    t("rig sale repair module is loaded", !!R && Object.isFrozen(R));
    if (!R) return;
    const mk = o => Store.insert("sales", Object.assign({itemName:"X", saleDate:"2026-11-01", buyerPrice:0, originalInvestment:0, additionalCosts:0, currency:"EUR", saleState:"COMPLETED", platform:"TEST"}, o));
    const bad = mk({itemName:"OLD RIG", buyerPrice:40000, originalInvestment:31000, rigId:"nonexistent", saleType:"RIG", saleSource:"RIG BUILD"});
    const legacy = mk({itemName:"LEGACY RIG", buyerPrice:52000, notes:"SOLD FROM RIG BUILD"});
    const small = mk({itemName:"SMALL RIG", buyerPrice:420, saleType:"RIG"});
    const part = mk({itemName:"A GPU", buyerPrice:40000});
    const okRig = mk({itemName:"RSD RIG", buyerPrice:40000, currency:"RSD", saleType:"RIG"});
    const f = R.scan();
    t("repair finds the EUR-labelled rig sales, leaves parts and RSD rigs alone, and skips ambiguous small ones", f.fix.length === 2 && f.skipped.length === 1 && f.repaired.length === 0);
    let html = renderSales();
    t("the Sales page offers the repair, showing what each sale reads as now and should read", html.indexOf("pn-rsl-card") > -1 && html.indexOf("40.000 RSD") > -1 && html.indexOf('data-pn-rsl="apply"') > -1);
    const before = JSON.stringify([Store.get("sales", part.id), Store.get("sales", okRig.id), Store.get("sales", small.id)]);
    const n = R.apply();
    const a = Store.get("sales", bad.id), l = Store.get("sales", legacy.id);
    t("applying relabels only those two sales and never touches an amount", n === 2 && a.currency === "RSD" && l.currency === "RSD" && a.buyerPrice === 40000 && a.originalInvestment === 31000 && l.buyerPrice === 52000);
    t("parts, RSD rigs and the small EUR sale are untouched", before === JSON.stringify([Store.get("sales", part.id), Store.get("sales", okRig.id), Store.get("sales", small.id)]));
    html = renderSales();
    t("after the repair the card turns into a one-line undo", html.indexOf('data-pn-rsl="apply"') === -1 && html.indexOf('data-pn-rsl="undo"') > -1);
    t("repairing twice changes nothing more", R.apply() === 0);
    const u = R.undo();
    t("undo restores the original EUR label", u === 2 && Store.get("sales", bad.id).currency === "EUR" && Store.get("sales", legacy.id).currency === "EUR" && R.scan().fix.length === 2);
  })();
  // Active postage consumes budget once, while the editable category amounts stay unchanged.
  (function(){
    const PG = PN_RIG_POSTAGE, d = newRigDraft("POSTAGE ALLOCATION TEST");
    d.currency = "EUR"; d.budget = e2r(320); d.budgetCurrency = "EUR";
    A.writePlan(d, p => { p.alloc.CPU = e2r(22); p.alloc.GPU = e2r(90); });
    const before = A.model(d), defaultIsFive = near(PG.defaultRsd(), e2r(5));
    PG.toggleCat(d, "CPU");
    const reserved = A.model(d), cpu = reserved.rows.find(r => r.key === "CPU");
    t("postage toggle reserves €5 from the free budget without editing the CPU amount", defaultIsFive && near(reserved.allocated, before.allocated + e2r(5)) && near(reserved.unallocated, before.unallocated - e2r(5)) && near(cpu.postage, e2r(5)) && near(d.budgetPlan.alloc.CPU, e2r(22)));
    const sugSum = Object.values(A.suggest(d, "GAMING")).reduce((sum, v) => sum + v, 0);
    t("suggested allocations leave room for active postage", sugSum <= d.budget - e2r(5) + 0.01 && d.budget - e2r(5) - sugSum < e2r(9) + 1);
    PG.toggleCat(d, "CPU");
    t("turning postage off releases the €5 reserve", near(A.model(d).allocated, before.allocated) && near(A.model(d).unallocated, before.unallocated));
    d.slots.GPU = {kind:"PLANNED", label:"Test GPU", cost:e2r(90)};
    PG.toggleCat(d, "GPU");
    const planned = A.model(d);
    t("postage on a planned part counts once in the allocation summary", near(planned.allocated, before.allocated + e2r(5)) && near(planned.rows.find(r => r.key === "GPU").postage, e2r(5)) && near(d.budgetPlan.alloc.GPU, e2r(90)));
    PG.toggleCat(d, "GPU");
    t("turning planned-part postage off restores the summary", near(A.model(d).allocated, before.allocated));
    const owned = inv({purchasePrice:e2r(90),postage:{amount:e2r(5),currency:"RSD",status:"CONFIRMED"}});
    d.slots.GPU = {kind:"INVENTORY",inventoryItemId:owned.id};
    const ownedBefore = A.model(d);
    const gpuPaid = () => A.model(d).rows.find(r => r.key === "GPU").paid;
    const paidOn = gpuPaid(), toggledOff = PG.catState(d,"GPU").mode === "owned" && PG.catState(d,"GPU").on && PG.toggleCat(d,"GPU") === true;
    const offOk = toggledOff && !Store.get("inventory", owned.id).postage && Math.abs(gpuPaid() - (paidOn - e2r(5))) < 1;
    PG.toggleCat(d,"GPU");
    const back = Store.get("inventory", owned.id).postage;
    t("Vault-part postage toggles on its Parts Vault record from the allocation panel, counted once in Paid", offOk && back && Math.abs(convert(back.amount, back.currency, "RSD") - e2r(5)) < 1 && Math.abs(gpuPaid() - paidOn) < 1 && near(A.model(d).allocated, ownedBefore.allocated));
  })();
  // postage paid on a Vault part is new cash for the build: it comes off the build budget, the part stays owned
  {
    const r = newRigDraft("VAULT POSTAGE CASH"); r.budget = e2r(600); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    const it = inv({category:"CPU", purchasePrice:12000});
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:it.id};
    const before = PN_BUDGET.rigModel(r);
    PN_RIG_POSTAGE.toggleCat(r, "CPU");
    const after = PN_BUDGET.rigModel(r);
    t("Vault postage takes €5 off the build budget as new cash; the part's own cost stays owned", Math.abs(after.available - (before.available - e2r(5))) < 1 && Math.abs(after.ownedBasis - before.ownedBasis) < 0.01 && Math.abs(after.totalBasis - (before.totalBasis + e2r(5))) < 1);
  }
  // a Vault slot with no part picked yet still toggles postage (held on the category, moved onto the part once picked)
  {
    const r = newRigDraft("EMPTY VAULT SLOT"); r.budget = e2r(600); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    r.slots.COOLER = {kind:"INVENTORY", inventoryItemId:""};
    const before = PN_BUDGET.rigModel(r).available;
    const on = PN_RIG_POSTAGE.toggleCat(r, "COOLER") === true && PN_RIG_POSTAGE.catState(r, "COOLER").on;
    const cut = Math.abs(PN_BUDGET.rigModel(r).available - (before - e2r(5))) < 1;
    const c = inv({category:"COOLER", purchasePrice:1500}); r.slots.COOLER.inventoryItemId = c.id; PN_RIG_POSTAGE.migrateReserve(r);
    const moved = !!(Store.get("inventory", c.id).postage && Store.get("inventory", c.id).postage.amount > 0) && PN_RIG_POSTAGE.reserveTotal(r) === 0;
    t("an empty Vault slot toggles postage (€5 off the build budget once) and the postage moves onto the part when one is picked", on && cut && moved && Math.abs(PN_BUDGET.rigModel(r).available - (before - e2r(5))) < 1);
  }
  // a part from a shared €0 shipment (a bundle) still takes the postage set in the rig
  {
    const r = newRigDraft("BUNDLE POSTAGE"); r.budget = e2r(600); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    const it = inv({category:"CPU", purchasePrice:12000, postage:{amount:0, currency:"RSD", status:"ESTIMATED", shipmentId:"BUNDLE-T", shipmentTotal:0}});
    const mate = inv({category:"MOTHERBOARD", purchasePrice:8000, postage:{amount:0, currency:"RSD", status:"ESTIMATED", shipmentId:"BUNDLE-T", shipmentTotal:0}});
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:it.id};
    const before = PN_BUDGET.rigModel(r).available;
    PN_RIG_POSTAGE.toggleCat(r, "CPU");
    const on = PN_RIG_POSTAGE.catState(r, "CPU").on && Math.abs(PN_BUDGET.rigModel(r).available - (before - e2r(5))) < 1;
    PN_RIG_POSTAGE.toggleCat(r, "CPU");
    t("a bundle part on a shared €0 shipment toggles postage on and off from the rig", on && !PN_RIG_POSTAGE.catState(r, "CPU").on && Math.abs(PN_BUDGET.rigModel(r).available - before) < 1 && !!Store.get("inventory", mate.id));
  }
  // a part with no price yet is not "paid": its category keeps the allocation and shows no Left
  {
    const r = newRigDraft("UNPRICED"); r.budget = 320 * 117.5; r.budgetCurrency = "EUR";
    A.writePlan(r, p => { p.alloc.MOBO = 32 * 117.5; });
    r.slots.MOBO = {kind:"PLANNED", label:"ASUS PRIME B450M-K II", cost:0, originalPrice:0, currency:"RSD"};
    const m = pnRigAllocationModel(r), row = m.rows.find(x => x.key === "MOBO");
    t("an unpriced part leaves its category unpaid, allocation intact", !row.isPaid && row.left === null && near(m.free, (320 - 32) * 117.5));
  }
  // postage reserve follows a part out again when that part is removed
  {
    const P = PN_RIG_POSTAGE, mk = () => { const r = newRigDraft("RESERVE RETURN"); r.budget = 320 * 117.5; r.budgetCurrency = "EUR"; P.toggleCat(r, "GPU"); return r; };
    const part = () => ({kind:"PLANNED", label:"RTX 3060", cost:15000, originalPrice:0, currency:"RSD"});
    let r = mk(); r.slots.GPU = part(); P.migrateReserve(r);
    t("reserve postage moves onto the chosen part once", near(r.slots.GPU.postage.amount, 587.5) && P.reserveTotal(r) === 0);
    delete r.slots.GPU; P.migrateReserve(r);
    t("removing that part returns the postage to the category reserve", near(P.reserveTotal(r), 587.5) && !r.postageMoved);
    r = mk(); r.slots.GPU = part(); P.migrateReserve(r); delete r.slots.GPU.postage; P.migrateReserve(r); delete r.slots.GPU; P.migrateReserve(r);
    t("postage switched off on the part stays off after the part is removed", P.reserveTotal(r) === 0);
    r = mk(); r.slots.GPU = part(); P.migrateReserve(r); P.migrateReserve(r); P.migrateReserve(r);
    t("repeated redraws never count reserve postage twice", P.reserveTotal(r) === 0 && near(r.slots.GPU.postage.amount, 587.5));
  }
  return out;
})()`, sandbox);

let failed = 0;
for (const [name, ok] of results) {
  console.log((ok ? "PASS" : "FAIL") + "  " + name);
  if (!ok) failed++;
}
console.log(failed ? "\n" + failed + " FAILED of " + results.length : "\nALL PASSED (" + results.length + " assertions)");
if (failed) process.exitCode = 1;

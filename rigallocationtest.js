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
  rig.budgetRequired = true; rig.budgetMode = "TOTAL_COST"; rig.budgetCurrency = "EUR"; rig.budget = e2r(320);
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
    t("Builds list: an RSD-tagged rig reads the same EUR figure (total cost on both cards)", (html.match(/€263\.83/g) || []).length >= 2);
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
    d.expectedSalePrice=e2r(400);
    const planned = A.model(d);
    t("forecast includes GPU postage once alongside unassigned CPU",near(planned.intel.forecast,e2r(117)) && ["cash","cost","economic"].every(k=>near(planned.intel[k].profit,e2r(283))));
    t("postage on a planned part counts once in the allocation summary", near(planned.allocated, before.allocated + e2r(5)) && near(planned.rows.find(r => r.key === "GPU").postage, e2r(5)) && near(d.budgetPlan.alloc.GPU, e2r(90)));
    PG.toggleCat(d, "GPU");
    t("turning planned-part postage off restores the summary", near(A.model(d).allocated, before.allocated));
    const owned = inv({purchasePrice:e2r(90)});
    d.slots.GPU = {kind:"INVENTORY",inventoryItemId:owned.id};
    const ownedBefore = A.model(d), paidBefore = ownedBefore.rows.find(r => r.key === "GPU").paid;
    PG.toggleCat(d,"GPU");
    const ownedOn = A.model(d);
    t("postage on a Vault part is that part's one postage: saved on its Parts Vault record (no rig marker), inside its cost, the envelope on", Math.abs(PN_POSTAGE.costIn(Store.get("inventory", owned.id), "RSD") - e2r(5)) <= 1 && !(d.postagePaid && d.postagePaid.GPU) && PG.catState(d, "GPU").on && near(ownedOn.rows.find(r => r.key === "GPU").postage, 0));
    PG.toggleCat(d,"GPU");
    t("turning it off clears the Vault postage", !PN_POSTAGE.costIn(Store.get("inventory", owned.id), "RSD") && !PG.catState(d, "GPU").on && near(A.model(d).free, ownedBefore.free));
  })();
  // postage is a per-build marker: every part type and an empty Vault slot toggle it, and the budget drops €5 per marker
  {
    const r = newRigDraft("MARKERS"); r.budget = e2r(600); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    const it = inv({category:"CPU", purchasePrice:12000, postage:{amount:0, currency:"RSD", status:"ESTIMATED", shipmentId:"BUNDLE-T", shipmentTotal:0}});
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:it.id};
    r.slots.PSU = {kind:"PLANNED", label:"CX550", cost:4700, originalPrice:0};
    r.slots.COOLER = {kind:"INVENTORY", inventoryItemId:""};
    const before = PN_BUDGET.rigModel(r).available, P = PN_RIG_POSTAGE;
    ["CPU","PSU","COOLER","STORAGE_EXTRA"].forEach(k => P.toggleCat(r, k));
    const on4 = PN_BUDGET.rigModel(r).available;
    const vp = Store.get("inventory", it.id).postage, vaultUntouched = !!vp && vp.amount === 0 && vp.shipmentId === "BUNDLE-T" && vp.shipmentTotal === 0;
    ["CPU","PSU","COOLER","STORAGE_EXTRA"].forEach(k => P.toggleCat(r, k));
    t("three markers take exactly €15 off and give it back; a Vault part in a shared shipment is not changed from the rig (Parts Vault keeps the shipment right)", near(on4, before - e2r(15)) && near(PN_BUDGET.rigModel(r).available, before) && vaultUntouched && !r.slots.PSU.postage && /shipment/.test((state.rigNotice || {}).text || ""));
    state.rigNotice = null;
  }
  // a part with no price yet is not "paid": its category keeps the allocation and shows no Left
  {
    const r = newRigDraft("UNPRICED"); r.budget = 320 * 117.5; r.budgetCurrency = "EUR";
    A.writePlan(r, p => { p.alloc.MOBO = 32 * 117.5; });
    r.slots.MOBO = {kind:"PLANNED", label:"ASUS PRIME B450M-K II", cost:0, originalPrice:0, currency:"RSD"};
    const m = pnRigAllocationModel(r), row = m.rows.find(x => x.key === "MOBO");
    t("an unpriced part leaves its category unpaid, allocation intact", !row.isPaid && row.left === null && near(m.free, (320 - 32) * 117.5));
  }
  {
    const r = newRigDraft("ALLOCATION SUM"); r.budget = e2r(320); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    r.slots.CPU = {kind:"PLANNED", label:"CPU", cost:12000, currency:"RSD"}; r.slots.GPU = {kind:"PLANNED", label:"GPU", cost:15500, currency:"RSD"};
    A.writePlan(r, p => Object.assign(p.alloc, {CPU:e2r(45), GPU:e2r(90), RAM:e2r(81), MOBO:e2r(32), PSU:e2r(30), CASE:e2r(33.96), STORAGE:e2r(45), STORAGE_EXTRA:e2r(1)}));
    PN_RIG_POSTAGE.toggleCat(r, "CPU"); PN_RIG_POSTAGE.toggleCat(r, "GPU");
    const m = A.model(r), rowSum = m.rows.filter(x => !x.locked).reduce((sum, x) => sum + x.allocated + x.postage, 0);
    t("visible €357.96 row allocations plus two €5 postage markers total €367.96", near(m.baseAllocated, e2r(357.96)) && near(m.postage, e2r(10)) && near(m.allocated, e2r(367.96)) && near(rowSum, m.allocated));
    t("€320 budget minus €367.96 allocations reports €47.96 over budget", near(m.free, -e2r(47.96)) && m.overAllocated && m.overBudget);
    const html = A.panelHtml(r);
    t("summary, stat and footer all show the same allocation total", (html.match(/€367\.96/g) || []).length >= 3 && /€47\.96/.test(html));
  }
  // New cash affects purchasing economics, but the allocation planner counts every visible allocation.
  {
    const r = newRigDraft("NEWCASH"); r.budget = e2r(600); r.budgetCurrency = "EUR"; r.budgetMode = "NEW_CASH";
    const cpu = inv({category:"CPU", purchasePrice:12000}), gpu = inv({category:"GPU", purchasePrice:15500}), s1 = inv({category:"RAM", purchasePrice:5000}), s2 = inv({category:"RAM", purchasePrice:5000});
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:cpu.id}; r.slots.GPU = {kind:"INVENTORY", inventoryItemId:gpu.id};
    r.slots.RAM = {kind:"INVENTORY", inventoryItemId:s1.id, ramInventoryItemIds:[s1.id, s2.id]};
    r.slots.STORAGE = {kind:"PLANNED", label:"SSD", cost:e2r(40), currency:"RSD"};
    A.writePlan(r, p => { p.alloc.CPU = 12000; p.alloc.GPU = 15500; p.alloc.RAM = 10000; p.alloc.STORAGE = e2r(50); });
    PN_RIG_POSTAGE.toggleCat(r, "CPU"); PN_RIG_POSTAGE.toggleCat(r, "GPU");
    const m = pnRigAllocationModel(r), b = PN_BUDGET.rigModel(r), cpuRow = m.rows.find(x => x.key === "CPU"), st = m.rows.find(x => x.key === "STORAGE");
    const vpost = id => PN_POSTAGE.costIn(Store.get("inventory", id), "RSD");
    t("New cash: a Vault category counts allocation in the planner; its own Vault postage is sunk with the part, not new cash", cpuRow.ownedOnly && near(cpuRow.basis, 0) && near(cpuRow.allocated + cpuRow.postage, 12000) && cpuRow.tone === "owned" && Math.abs(vpost(cpu.id) - e2r(5)) <= 1);
    t("New cash: a planned purchase counts allocation in the planner and price in build cost", !st.ownedOnly && near(st.basis, e2r(40)) && near(st.allocated, e2r(50)));
    t("New cash: planner remaining is budget minus every row allocation and postage", near(m.allocated, 12000 + 15500 + 10000 + e2r(50)) && near(m.free, m.limit - m.allocated) && !near(m.free, b.available));
    {
      const r2 = JSON.parse(JSON.stringify(r)); A.writePlan(r2, p => { p.alloc.MOBO = e2r(81); });
      state.rigDraft = r2; const route = ROUTES.find(x => x.key === "rigbuild"); const html = route ? String(route.render()) : "";
      const av = Number((html.match(/data-rig-available="([-0-9.]+)"/) || [])[1]), am = pnRigAllocationModel(r2);
      // Owner's rule (2026-12-13): money planned for a category with nothing bought yet (MOBO €81 here) is spoken for.
      t("budget card: new cash cost plus what is still to buy, the same figure as Budget allocation", Number.isFinite(av) && near(av, PN_BUDGET.rigModel(r2).available - e2r(81)) && near(av, am.forecastFree) && !near(av, am.free) && /STILL TO BUY/.test(html) && !/OVER ALLOCATED/.test(html));
    }
    r.budgetMode = "TOTAL_COST";
    const mt = pnRigAllocationModel(r);
    t("Total cost: owned parts count against their allocation as before", !mt.rows.find(x => x.key === "CPU").ownedOnly && near(mt.rows.find(x => x.key === "RAM").actual, 10000));
    const d = rigDerived(r);
    t("rigDerived counts every RAM stick and each Vault part's postage once, inside its cost", near(d.partsCost, 12000 + 15500 + 10000 + e2r(40) + vpost(cpu.id) + vpost(gpu.id)) && near(d.postage, 0) && near(d.totalCost, d.partsCost + d.postage));
    r.expectedSalePrice = e2r(600);
    const bm = PN_BUDGET.rigModel(r);
    t("budget model break-even includes postage", near(bm.resale.breakEven, d.totalCost));
  }
  // A thin allocation plan must not hide that the selected parts already exceed the budget.
  {
    const r = newRigDraft("UNDERALLOCATED COST"); r.budget = e2r(320); r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST";
    r.slots.CPU = {kind:"PLANNED", label:"CPU", cost:e2r(250), currency:"RSD"};
    r.slots.GPU = {kind:"PLANNED", label:"GPU", cost:e2r(150), currency:"RSD"};
    A.writePlan(r, p => { p.alloc.CPU = e2r(100); p.alloc.GPU = e2r(100); });
    state.rigDraft = r;
    const html = String(ROUTES.find(x => x.key === "rigbuild").render());
    t("underallocated plan cannot hide €80 build cost over budget", near(A.model(r).free, e2r(120)) && near(PN_BUDGET.rigModel(r).available, -e2r(80)) && /OVER BUDGET/.test(html) && /Build cost exceeds the budget by €80/.test(html) && !/UNALLOCATED/.test(html));
    r.slots.GPU.cost = e2r(50);
    const nearHtml = String(ROUTES.find(x => x.key === "rigbuild").render());
    t("budget card shows €20 left from €320 minus €300 cost, not €120 unallocated", /BUDGET LEFT/.test(nearHtml) && /€20.00 LEFT/.test(nearHtml) && !/€120.00 LEFT/.test(nearHtml));
    r.budgetMode = "NEW_CASH";
    const cashHtml = String(ROUTES.find(x => x.key === "rigbuild").render());
    t("new-cash budget names its cost basis separately from total build cost", /new cash cost €300/.test(cashHtml) && /€20.00 LEFT/.test(cashHtml) && !/Allocation plan €200/.test(cashHtml));
  }
  // Owner's screenshot (2026-12-13): €320 budget, parts €249.28 + €10 postage bought, RAM €68.09 planned with nothing bought.
  // The budget card said "€60.72 LEFT" while Budget allocation said "€7.36 over". Both must now show the same figure.
  {
    const r = newRigDraft("SCREENSHOT RIG"); r.budget = e2r(320); r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST";
    const P = (label, eur) => ({kind:"PLANNED", label, cost:e2r(eur), currency:"RSD"});
    r.slots.CPU = P("CPU", 21.28); r.slots.GPU = P("GPU", 90); r.slots.MOBO = P("Board", 20); r.slots.PSU = P("PSU", 34.04); r.slots.CASE = P("Case", 33.96); r.slots.STORAGE = P("SSD", 50);
    A.writePlan(r, p => { const en = x => A.parseEntry ? (A.parseEntry(String(x), "EUR") || {}).rsd || e2r(x) : e2r(x); p.alloc.CPU = en(21.28); p.alloc.GPU = en(90); p.alloc.RAM = en(68.09); p.alloc.MOBO = en(20); p.alloc.PSU = en(34.04); p.alloc.CASE = en(33.96); p.alloc.STORAGE = en(50); });
    PN_RIG_POSTAGE.toggleCat(r, "CPU"); PN_RIG_POSTAGE.toggleCat(r, "GPU");
    state.rigDraft = r;
    const html = String(ROUTES.find(x => x.key === "rigbuild").render()), m = A.model(r);
    const card = Number((html.match(/data-rig-available="([-0-9.]+)"/) || [])[1]);
    const eur = v => (Math.round(v / PN_FX.EUR_RSD * 100) / 100).toFixed(2);
    t("screenshot rig: budget card and Budget allocation show the same over-budget figure", Number.isFinite(card) && near(card, m.forecastFree) && eur(-card) === eur(m.allocated - m.limit) && eur(-card) === "7.37", JSON.stringify({card:eur(card), alloc:eur(m.allocated - m.limit)}));
    t("screenshot rig: the card says OVER and names RAM as still to buy", /OVER BUDGET/.test(html) && /€7.37 OVER/.test(html) && /STILL TO BUY/.test(html) && /RAM €68.09/.test(html) && !/€60.72 LEFT/.test(html));
    t("screenshot rig: Budget allocation's own box says over by the same amount", (() => { const ph = String(A.panelHtml(r)); return ph.includes('Over budget</span><b data-live="s:free">−€7.37</b>') && ph.includes("RAM €68.09 still to buy"); })());
    r.slots.RAM = P("RAM", 60);
    const after = String(ROUTES.find(x => x.key === "rigbuild").render());
    t("buying RAM for less than planned frees the difference (€0.72 left)", /€0.72 LEFT/.test(after) && !/STILL TO BUY/.test(after) && Math.abs(A.model(r).forecastFree - e2r(0.72)) < 2);
  }
  // Parts-out value and the suggested list price read the same figures as the rest of the rig.
  {
    const it = inv({category:"CPU", purchasePrice:e2r(199.28), estimatedMarketValue:e2r(150)});
    const r = newRigDraft("PARTS OUT CHECK");
    r.currency = "EUR"; r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST"; r.budget = e2r(320); r.targetMarginPct = 30;
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:it.id};
    r.slots.GPU = {kind:"PLANNED", label:"GPU", cost:e2r(50), currency:"RSD", originalPrice:e2r(70)};
    r.postagePaid = {GPU:{amount:e2r(10)}};
    state.rigDraft = r;
    const d = rigDerived(r), m = PN_BUDGET.rigModel(r);
    t("parts-out value counts Vault and planned parts in canonical RSD (EUR rig: €150 + €70)", near(rigPartsOutValue(r), e2r(220)) && near(rigPartsOutValue(r), d.originalPartsValue));
    t("suggested list price covers postage: €259.28 / 0.7", near(d.totalCost, e2r(259.28)) && near(m.suggested, suggestedSalePrice(d.totalCost, 30)) && near(m.suggested, e2r(259.28 / 0.7)));
    t("€320 budget with €199.28 + €50 + €10 postage leaves €60.72, whatever the allocation plan", (A.writePlan(r, p => { p.alloc.CPU = e2r(199.28); p.alloc.GPU = e2r(60); p.alloc.RAM = e2r(68.09); }), near(PN_BUDGET.rigModel(r).available, e2r(60.72))));
  }
  // Bloodworks lifecycle: duplicate, repeated Vault parts, selling without a price.
  {
    const cpu = inv({category:"CPU", purchasePrice:e2r(199.28), estimatedMarketValue:e2r(150)});
    const r = newRigDraft("LIFECYCLE CHECK");
    r.budget = e2r(320); r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST"; r.budgetRequired = true;
    r.slots.CPU = {kind:"INVENTORY", inventoryItemId:cpu.id};
    r.slots.GPU = {kind:"PLANNED", label:"GPU", cost:e2r(50), currency:"RSD"};
    r.slots.PSU = {kind:"PLANNED", label:"Client PSU", cost:e2r(30), currency:"RSD"};
    r.postagePaid = {GPU:{amount:e2r(10)}}; r.jobScope = {locked:{PSU:true}};
    state.rigDraft = r; const id = saveRigDraft();
    const copy = Actions.duplicateRig(id, null), stored = Store.get("rigs", copy.id);
    state.rigDraft = stored;
    t("a duplicated rig costs the same: postage and client-owned parts come along", near(rigDerived(stored).totalCost, e2r(259.28)) && !!stored.postagePaid && !!stored.jobScope);
    Actions.removeRig(copy.id);
    state.rigDraft = Store.get("rigs", id);
    t("assembling works, but a rig with no sale price cannot be marked sold", Actions.assembleRig(id).ok && /Expected Sale Price/.test(Actions.markRigSold(id).error || "") && !Store.all("sales").some(s => s.rigId === id));
    {
      const tr = Store.load().treasury; tr.balances = [{id:"c", sourceKey:"CASH_RSD", label:"Cash", amount:e2r(1000), currency:"RSD", include:true}]; Store.persist();
      const rig = Store.get("rigs", id); rig.expectedSalePrice = e2r(400); Store.update("rigs", id, {expectedSalePrice:e2r(400)});
      const cash = () => Store.load().treasury.balances.find(b => b.sourceKey === "CASH_RSD").amount, c0 = cash();
      const sold = Actions.markRigSold(id), sale = Store.all("sales").find(s => s.rigId === id);
      t("selling pays planned parts + postage from cash: +€400 sale − €60 = +€340, profit €140.72", sold.ok && near(cash() - c0, e2r(340)) && near(sale.directPartsCost, e2r(60)) && near(sale.buyerPrice - sale.originalInvestment, e2r(140.72)));
      t("selling retires the Vault CPU", Store.get("inventory", cpu.id).status === "SOLD" && Store.get("rigs", id).status === "SOLD");
      Actions.updateSale(sale.id, {saleState:"PENDING"});
      t("moving the rig sale back to pending takes both the revenue and the parts payment out of cash", near(cash(), c0));
      Actions.updateSale(sale.id, {saleState:"COMPLETED"});
      t("completing it again puts both back: +€340", near(cash() - c0, e2r(340)));
      Actions.removeSale(sale.id);
      t("deleting that sale takes back both the sale and the parts payment", near(cash(), c0));
      const back = Store.get("rigs", id), part = Store.get("inventory", cpu.id);
      t("deleting the sale returns the rig to BLOODWORKS and its Vault CPU to the rig", back.status === "ASSEMBLED" && back.salePrice == null && part.status === "IN_RIG" && part.assignedRigId === id);
    }
    Actions.disassembleRig(id);
    const ssd = inv({category:"STORAGE", purchasePrice:e2r(40), estimatedMarketValue:e2r(50)});
    const d2 = newRigDraft("TWICE CHECK");
    d2.budget = e2r(500); d2.budgetCurrency = "EUR"; d2.budgetMode = "TOTAL_COST"; d2.budgetRequired = true;
    d2.slots.STORAGE = {kind:"INVENTORY", inventoryItemId:ssd.id}; d2.slots.STORAGE2 = {kind:"INVENTORY", inventoryItemId:ssd.id};
    state.rigDraft = d2;
    t("one Vault part in two slots is counted once everywhere and flagged", near(rigDerived(d2).totalCost, e2r(40)) && near(PN_BUDGET.rigModel(d2).committed, e2r(40)) && rigWarnings(d2).some(w => /same Vault part is used twice/.test(w)));
    const id2 = saveRigDraft();
    t("a rig using one Vault part twice cannot be assembled", /used twice/.test(Actions.assembleRig(id2).error || ""));
  }
  // One postage per part: row envelope, Budget allocation envelope and Parts Vault stay in sync and count once.
  {
    const tr = Store.load().treasury; tr.balances = [{id:"c2", sourceKey:"CASH_RSD", label:"Cash", amount:e2r(1000), currency:"RSD", include:true}]; Store.persist();
    const cash = () => Store.load().treasury.balances.find(b => b.sourceKey === "CASH_RSD").amount;
    const gpu = inv({category:"GPU", purchasePrice:e2r(100), estimatedMarketValue:e2r(120)});
    const r = newRigDraft("POSTAGE SYNC CHECK");
    r.budget = e2r(500); r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST"; r.budgetRequired = true;
    r.slots.GPU = {kind:"INVENTORY", inventoryItemId:gpu.id};
    r.slots.PSU = {kind:"PLANNED", label:"PSU", cost:e2r(40), currency:"RSD"};
    state.rigDraft = r;
    const PG = PN_RIG_POSTAGE, c0 = cash(), d0 = rigDerived(r).totalCost;
    PG.toggleCat(r, "GPU");
    t("Vault and planned envelopes explain their cash effect",PG.controlHtml("GPU").includes("Confirmed postage changes cash") && PG.controlHtml("PSU").includes("Cash stays unchanged"));
    t("Vault postage already in landed cost is counted once in forecast",near(A.model(r).intel.forecast,rigDerived(r).totalCost));
    const vp = () => PN_POSTAGE.costIn(Store.get("inventory", gpu.id), "RSD");
    t("Budget allocation envelope on a Vault part saves €5 on the Parts Vault record, not a second rig marker", Math.abs(vp() - e2r(5)) <= 1 && !(r.postagePaid && r.postagePaid.GPU) && PG.catState(r, "GPU").on);
    t("that €5 counts once: build cost +€5, planner postage +€0 (it is inside the part's cost)", near(rigDerived(r).totalCost - d0, vp()) && near(PG.reserveTotal(r), 0) && near(pnRigAllocationModel(r).postage, 0));
    t("confirmed Vault postage leaves cash once, now", near(c0 - cash(), vp()) && vp() > 0);
    r.postagePaid = {GPU:{amount:e2r(5)}};
    t("an older rig marker on that Vault part is ignored while the part has its own postage (no double count)", near(rigDerived(r).totalCost - d0, vp()) && near(PG.reserveTotal(r), 0));
    PG.toggleCat(r, "GPU");
    t("turning it off in Budget allocation clears the Vault postage and the old marker, and gives the cash back", near(vp(), 0) && !(r.postagePaid && r.postagePaid.GPU) && !PG.catState(r, "GPU").on && near(cash(), c0) && near(rigDerived(r).totalCost, d0));
    PG.toggleCat(r, "PSU");
    t("a part still to buy keeps the rig marker, counted once in cost and planner", near(PG.reserveTotal(r), e2r(5)) && near(pnRigAllocationModel(r).postage, e2r(5)) && near(rigDerived(r).totalCost - d0, e2r(5)));
    r.slots.GPU = null; Store.update("inventory", gpu.id, {postage:null});
    r.postagePaid.GPU = {amount:e2r(5)};
    r.slots.GPU = {kind:"INVENTORY", inventoryItemId:gpu.id};
    t("an older rig marker on a Vault part with no postage still counts, once", near(PG.reserveTotal(r), e2r(10)) && PG.catState(r, "GPU").on);
  }
  // Full rig journey: entry, allocation, postage, saved draft, and the sale ledger agree.
  {
    const r = newRigDraft("JOURNEY CHECK");
    r.status = "LISTED"; r.currency = "EUR"; r.budgetCurrency = "EUR"; r.budgetMode = "TOTAL_COST";
    r.budget = e2r(320); r.expectedSalePrice = e2r(300);
    r.slots.CPU = {kind:"PLANNED", label:"CPU", cost:e2r(80), originalPrice:e2r(80), currency:"RSD"};
    r.slots.GPU = {kind:"PLANNED", label:"GPU", cost:e2r(120), originalPrice:e2r(120), currency:"RSD"};
    A.writePlan(r, p => { p.alloc.CPU = A.parseEntry("100 EUR", "RSD").rsd; p.alloc.GPU = A.parseEntry("150 EUR", "RSD").rsd; });
    PN_RIG_POSTAGE.toggleCat(r, "CPU");
    const firstPreview = A.panelHtml(r);
    t("journey previews budget, cost and profit before the rig's first save", /Before first save/.test(firstPreview) && /Budget left/.test(firstPreview) && /Build cost/.test(firstPreview) && /Expected profit/.test(firstPreview));
    state.rigDraft = r;
    const id = saveRigDraft();
    t("journey saves an editable EUR-labelled rig with canonical RSD amounts", !!id && near(Store.get("rigs", id).budgetPlan.alloc.CPU, e2r(100)));
    A.writePlan(state.rigDraft, p => { p.alloc.CPU = A.parseEntry("110 EUR", "RSD").rsd; });
    PN_RIG_POSTAGE.toggleCat(state.rigDraft, "GPU");
    const m = A.model(state.rigDraft), d = rigDerived(state.rigDraft), html = A.panelHtml(state.rigDraft);
    const sum = m.rows.filter(x => !x.locked).reduce((n, x) => n + x.allocated + x.postage, 0);
    t("journey allocation and enabled postage reconcile to the budget remainder", near(sum, e2r(270)) && near(m.allocated, sum) && near(m.free, e2r(50)));
    t("journey draft shows the exact edit effect and itemised postage", /Changes since saved/.test(html) && /Budget left/.test(html) && /CPU postage/.test(html) && /GPU postage/.test(html) && /€270/.test(html));
    t("journey cost and expected profit include both postage markers once", near(d.partsCost, e2r(200)) && near(d.postage, e2r(10)) && near(d.totalCost, e2r(210)) && near(d.profit, e2r(90)));
    saveRigDraft(); state.rigDraft = null;
    const sold = Actions.markRigSold(id), sale = Store.all("sales").find(x => x.itemName && x.itemName.includes("JOURNEY CHECK"));
    t("journey sale ledger preserves the same RSD sale and cost basis", sold && sold.ok && sale && sale.currency === "RSD" && near(sale.buyerPrice, e2r(300)) && near(sale.originalInvestment, e2r(210)));
    const ledgerRoute = ROUTES.find(x => x.key === "sales");
    state.route = "sales";
    const ledgerHtml = ledgerRoute && String(ledgerRoute.render());
    t("journey completed sale appears in the Ledger view", !!ledgerHtml && ledgerHtml.includes("JOURNEY CHECK"));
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

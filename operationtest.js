"use strict";
/* ROAD TO operations: personal upgrades as side quests. Synthetic data only. */
const env = require("./pn_test_env.js");
const vm = require("vm");
const sandbox = env.createSandbox();
env.loadAll(sandbox, __dirname);
env.fireDOMContentLoaded(sandbox);

const results = vm.runInContext(`(function(){
  Store.load();
  const out = [], t = (name, ok) => out.push([name, !!ok]);
  const J = v => JSON.parse(JSON.stringify(v)), near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.011;
  const O = PN_OPERATION, F = PN_RIG_FUND;
  const cash = () => (Store.load().treasury.balances || []).filter(b => /^CASH_/.test(b.sourceKey || "")).reduce((n, b) => n + convert(Number(b.amount) || 0, b.currency, "RSD"), 0);
  const count = c => Store.all(c).length;
  const buy = o => Actions.addInventory(Object.assign({category:"CPU", manufacturer:"AMD", model:"Test CPU", purchasePrice:5000, currency:"RSD", estimatedMarketValue:5000, purchaseDate:"2026-12-20", status:"IN_STORAGE", condition:"WORKING", source:"OTHER"}, o));
  const file = {format:"profitnode-operation", version:1, id:"testbed", name:"OPERATION TESTBED", subtitle:"Synthetic PC", quests:[
    {name:"First", category:"CPU", objective:"Processor upgrade", current:"Ryzen 5 3600X", target:"Ryzen 5 5500", acquired:{match:"5500", manufacturer:"AMD", model:"Ryzen 5 5500", price:7000, currency:"RSD", postage:null, arrived:true}, retired:{manufacturer:"AMD", model:"Ryzen 5 3600X", to:"BLOODWORKS"}},
    {name:"Second", category:"OTHER", icon:"MONITOR", peripheralType:"MONITOR", objective:"New monitor", specs:[{label:"Size", value:"27 inches"}, {label:"Resolution", value:""}], stage:"HUNTING"},
    {name:"Third", category:"GPU", current:"Radeon RX 580 4GB", stage:"PLANNED", retired:{manufacturer:"Sapphire", model:"Radeon RX 580 4GB", to:"GOODWILL"}}]};
  const [A, B, C] = ["op-testbed-1", "op-testbed-2", "op-testbed-3"];

  /* ---- before ---- */
  const goal = RoadTo.create({name:"Savings goal", category:"GPU", target:50000});
  RoadTo.addFunds(goal.id, 1000, "start", "RSD");
  F.start(73685);
  const goals = JSON.stringify(Store.all("roadTo")), html0 = ROUTES.find(r => r.key === "roadto").render();
  t("without an operation nothing is added to the page or ledger", !html0.includes("op-card") && !O.all().length);
  t("a wrong file is refused", !O.load({format:"x"}).ok && !O.load({...file, quests:[{name:"x", category:"NOPE"}]}).ok && JSON.stringify(Store.all("roadTo")) === goals);

  /* ---- finding the part ---- */
  const near1 = buy({model:"Ryzen 5 5500GT"}), near2 = buy({model:"Ryzen 5 5500 GT"}), near3 = buy({model:"Ryzen 7 5500X3D"});
  let q = O.plan(file).fresh[0];
  t("a longer variant is not taken for a 5500", q.found.free.length === 0 && q.found.busy.length === 0);
  const own = buy({model:"Ryzen 5 5500", purchasePrice:6500});
  t("an owned 5500 is found", O.plan(file).fresh[0].found.free.map(i => i.id).join() === own.id);
  const saved = J(Store.load()), rigMoney = F.model().availableRsd;

  /* ---- path one: the part is already in the Vault, bought from the rig budget ---- */
  let c0 = cash(), n0 = count("inventory");
  t("an owned part can be linked", O.load(file, {[A]:{itemId:own.id}}).ok);
  t("linking adds no second record and charges nothing", count("inventory") === n0 && near(cash(), c0) && O.get(A).op.partId === own.id);
  t("the rig budget gets the money back for a personal part", near(F.model().availableRsd, rigMoney + 6500));
  Store.replaceAll(saved);

  /* ---- path two: not in the Vault ---- */
  Actions.removeInventory(own.id);
  c0 = cash(); n0 = count("inventory");
  const fund = F.model().availableRsd, sales0 = JSON.stringify(Store.all("sales")), gw0 = JSON.stringify(["goodwillDonations", "goodwillRigs", "goodwillDonors", "goodwillCampaigns"].map(k => Store.all(k)));
  t("three quests load", O.load(file, {}).added === 3 && O.all().length === 3);
  const part = Store.get("inventory", A + "-part");
  t("the 5500 is registered once, paid by ROAD TO", count("inventory") === n0 + 1 && part.fundingSource === "ROAD_TO" && part.status === "PERSONAL" && part.purchasePrice === 7000);
  t("War Chest and the rig budget are untouched", near(c0, cash()) && near(F.model().availableRsd, fund));
  const twice = O.load(file, {});
  t("loading again changes nothing", twice.ok && twice.added === 0 && O.all().length === 3 && count("inventory") === n0 + 1 && near(c0, cash()));
  t("existing goals are unchanged", JSON.stringify(Store.all("roadTo").filter(g => g.status !== "OPERATION")) === goals && RoadTo.primary().id === goal.id && RoadTo.activeList().length === 1 && RoadTo.closedList().length === 0);
  t("statuses: awaiting, hunting, planned", O.get(A).op.stage === "AWAITING_INSTALLATION" && O.get(B).op.stage === "HUNTING" && O.get(C).op.stage === "PLANNED");
  let T = O.totals(O.groups()[0].quests), page = ROUTES.find(r => r.key === "roadto").render();
  t("unknown postage stays unknown, not zero", O.costOf(O.get(A)).postageRsd === null && T.pendingPostage === 1 && T.spentRsd === 7000 && page.includes("postage pending") && page.includes("totals will change"));
  t("acquired is not completed", T.done === 0 && page.includes("0 of 3") && page.includes("awaiting installation"));
  t("undecided values say so", (page.match(/Undecided/g) || []).length >= 4 && page.includes("27 inches"));
  t("no old part has moved", !Store.get("inventory", A + "-old") && !Store.all("inventory").some(i => /3600X|580/.test(i.model)) && page.includes("BLOODWORKS, after the swap") && page.includes("GOODWILL, after the swap"));
  t("the new part cannot go into a build or be sold", !Actions.partAvailability(part, "rig", "x").ok && !Actions.partAvailability(part, "project", "x").ok && !Actions.markInventorySold(part.id, {salePrice:9000}).ok);

  /* ---- postage and price ---- */
  t("postage can be zero, which is known", O.edit(A, {postage:"0"}).ok && O.costOf(O.get(A)).postageRsd === 0 && near(c0, cash()));
  t("confirmed postage counts once, outside War Chest", O.edit(A, {postage:"450"}).ok && O.edit(A, {postage:"450"}).ok && near(c0, cash()) && O.totals(O.all()).spentRsd === 7450 && O.totals(O.all()).pendingPostage === 0);
  t("a corrected price follows everywhere", O.edit(A, {price:"7200", postage:"450"}).ok && O.totals(O.all()).spentRsd === 7650 && O.edit(A, {price:"7000", postage:"450"}).ok && near(c0, cash()));
  t("the rig budget is still untouched", near(F.model().availableRsd, fund));
  t("bad numbers are refused", !O.edit(A, {price:"-1"}).ok && !O.edit(A, {postage:"abc"}).ok);
  t("completing by status is refused", !O.edit(A, {stage:"COMPLETED"}).ok && !O.edit(C, {stage:"ACQUIRED"}).ok);
  t("an install without a part is refused", !O.confirmInstall(C).ok && !O.confirmTransfer(C).ok);

  /* ---- the same goal page and options as any other goal ---- */
  const rt = ROUTES.find(r => r.key === "roadto"), open = id => { RoadToUI.focusId = id; const h = rt.render(); RoadToUI.focusId = null; return h; };
  let h = open(C), n9 = open(goal.id);
  t("an operation quest opens with every option a goal has", ["data-roadto-add", "data-roadto-preset", "data-roadto-remove>", 'data-op-act="goal"', "data-roadto-pause", "data-roadto-archive", "data-roadto-make-primary", "pn-roadto-hist"].every(k => h.includes(k) && (k === "data-roadto-make-primary" || n9.includes(k))) && h.includes('data-op-act="buy"'));
  t("no target price reads Undecided, not 0", !/(REMAINING|TARGET PRICE)<\\/span><b>0 RSD/i.test(h) && (h.match(/Undecided/g) || []).length >= 4);
  t("a bought quest claims no savings the owner did not enter", !/Paid<|100%<\\/strong>/i.test(open(A)) && />0%<\\/strong>/.test(open(A)) && O.get(A).saved === 0);
  t("funds can be removed as well as added, on every quest", [A, B, C, goal.id].every(id => /data-roadto-add/.test(open(id)) && /data-roadto-remove>/.test(open(id))));
  const war = cash();
  t("saving toward it works and moves no cash", RoadTo.setStrategy(C, 40000, "2027-06-01").ok && RoadTo.addFunds(C, 10000, "x", "RSD").ok && RoadTo.addFunds(C, 10, "y", "EUR").ok && RoadTo.removeFunds(C, 1000, "", "RSD").ok && O.get(C).saved === 9000 + Math.round(convert(10, "EUR", "RSD")) && O.get(C).history.length === 3 && near(cash(), war) && near(F.model().availableRsd, fund));
  RoadTo.togglePause(C);
  t("pause and resume keep the operation status", O.get(C).status === "OPERATION" && roadToGoal(C).status === "PAUSED" && (RoadTo.togglePause(C), roadToGoal(C).status === "ACTIVE"));
  t("it can be the primary goal, and give it back", RoadTo.setPrimary(C).ok && RoadTo.primary().id === C && rt.render().includes("data-roadto-open-card") && RoadTo.setPrimary(goal.id).ok && RoadTo.primary().id === goal.id);
  RoadTo.archive(C);
  t("archive and restore", roadToGoal(C).status === "ARCHIVED" && O.totals(O.all()).count === 2 && O.restore(C).ok && O.totals(O.all()).count === 3);

  /* ---- finish quest ---- */
  t("every open quest offers Finish quest", [A, B, C, goal.id].every(id => open(id).includes('data-op-act="finish"')));
  const g2 = RoadTo.create({name:"Another goal", category:"RAM", target:9000});
  t("a new normal goal has it too, and finishing ends it", open(g2.id).includes('data-op-act="finish"') && O.finish(g2.id).ok && RoadTo.closedList().some(x => x.id === g2.id) && !RoadTo.activeList().some(x => x.id === g2.id) && /Finished/.test(open(g2.id)) && near(cash(), war));
  t("a finished goal can be reopened", O.reopen(g2.id).ok && roadToGoal(g2.id).status === "ACTIVE");
  Store.remove("roadTo", g2.id);
  t("a quest with a bought part finishes only through the install", O.finish(A).needs === "install" && O.get(A).op.stage === "AWAITING_INSTALLATION" && !Store.get("inventory", A + "-old"));
  t("finishing without a new part leaves the old one alone", O.finish(C).ok && O.get(C).op.stage === "COMPLETED" && !O.confirmTransfer(C).ok && !O.acquire(C, {model:"x", price:"1"}).ok && open(C).includes("Not moved") && O.totals(O.all()).done === 1);
  t("and it reopens where it was", O.reopen(C).ok && O.get(C).op.stage === "PLANNED");

  /* ---- a new quest inside the operation ---- */
  const extra = PN_OPERATION.addQuest(O.groups()[0], {name:"RAM upgrade", category:"RAM", target:8000});
  t("a new quest can join the operation with everything", O.get(extra.id).op.order === 4 && O.totals(O.all()).count === 4 && ["data-roadto-add", 'data-op-act="finish"', 'data-op-act="buy"', "Side quest IV"].every(k => open(extra.id).includes(k)));
  t("what it replaces can be set later", O.edit(extra.id, {name:"More memory", current:"16GB DDR4", oldTo:"BLOODWORKS"}).ok && O.get(extra.id).op.retired.model === "16GB DDR4" && O.get(extra.id).name === "More memory" && !O.edit(extra.id, {current:"", oldTo:"GOODWILL"}).ok && !O.edit(extra.id, {name:""}).ok);
  Store.remove("roadTo", extra.id);

  /* ---- every value can be changed ---- */
  h = open(B);
  t("each value on the monitor opens for change", ["objective", "current", "target", "spec:s1", "spec:s2", "new"].every(k => h.includes('data-op-key="' + k + '"')));
  t("size and resolution change, and rename", O.edit(B, {specs:{s1:"32 inches", s2:"3840x2160"}, labels:{s1:"Screen size"}}).ok && O.get(B).op.specs[0].value === "32 inches" && O.get(B).op.specs[0].label === "Screen size" && O.edit(B, {specs:{s1:"27 inches", s2:""}, labels:{s1:"Size"}}).ok);
  t("a detail can be added and removed", O.edit(B, {newLabel:"Panel", newValue:"IPS"}).ok && O.get(B).op.specs[2].value === "IPS" && !O.edit(B, {newLabel:""}).ok && O.edit(B, {dropSpec:"s3"}).ok && O.get(B).op.specs.length === 2);
  t("goal and type change", O.edit(C, {objective:"Better card", type:"MONITOR"}).ok && O.get(C).category === "OTHER" && O.edit(C, {objective:"Graphics card upgrade", type:"GPU"}).ok && O.get(C).category === "GPU" && !O.edit(A, {type:"RAM"}).ok);
  const c9 = cash();
  t("a bought part keeps a price", !O.edit(A, {price:""}).ok && O.costOf(O.get(A)).priceRsd === 7000 && near(cash(), c9));

  /* ---- the ROAD TO budget is its own (hard rule) ---- */
  t("a quest can never be put on flip money", ["PERSONAL", "WAR_CHEST", "RIG_BUDGET", "ROAD_TO"].every(v => !O.edit(A, {payer:v}).ok) && (Actions.updateInventory(A + "-part", {fundingSource:"RIG_BUDGET"}), Store.get("inventory", A + "-part").fundingSource === "ROAD_TO") && near(cash(), c9) && near(F.model().availableRsd, fund));
  const early = buy({model:"Test shop RAM", category:"RAM", purchasePrice:4000}), g3 = O.addQuest(O.groups()[0], {name:"Shop part", category:"RAM", target:5000}), c8 = cash(), f8 = F.model().availableRsd;
  t("a shop part taken by ROAD TO gives the flip money back once", O.acquire(g3.id, {itemId:early.id}).ok && near(cash() - c8, 4000) && near(F.model().availableRsd - f8, 4000) && O.edit(g3.id, {payer:"OUTSIDE"}).ok && near(cash() - c8, 4000));
  Store.remove("roadTo", g3.id); Actions.removeInventory(early.id);
  t("deleting a ROAD TO part gives nothing to War Chest", near(cash() - c8, 4000));
  const old5 = buy({model:"Test old RAM", category:"RAM", purchasePrice:3000, fundingSource:"PERSONAL"}), g4 = O.addQuest(O.groups()[0], {name:"Earlier part", category:"RAM", target:5000});
  Store.update("roadTo", g4.id, {op:Object.assign({}, g4.op, {partId:old5.id, stage:"AWAITING_INSTALLATION"})});
  const c7 = cash();
  t("a part recorded earlier stays as it was until the owner moves it", O.edit(g4.id, {price:"3000", payer:"WAR_CHEST"}).ok && near(cash(), c7) && O.edit(g4.id, {payer:"BUDGET"}).ok && near(cash() - c7, 3000));
  Store.remove("roadTo", g4.id); Actions.removeInventory(old5.id);
  const g5 = RoadTo.create({name:"Brand Thing", category:"RAM", target:9000}), c6 = cash(), f6 = F.model().availableRsd, bought5 = RoadTo.completePurchase(g5.id, {price:9000, currency:"RSD", createVault:true});
  t("buying a normal quest's part charges no flip money", bought5.ok && Store.get("inventory", bought5.inventoryId).fundingSource === "ROAD_TO" && near(cash(), c6) && near(F.model().availableRsd, f6));
  Actions.removeInventory(bought5.inventoryId); Store.remove("roadTo", g5.id);
  /* ---- one shared pot ---- */
  const P = PN_ROAD_BUDGET, M = () => P.model(), w0 = cash(), r0 = F.model().availableRsd;
  const base = M();
  t("before it is used the pot is what the quests hold", base.freeRsd === 0 && base.totalRsd === [goal.id, A, B, C].reduce((x, id) => x + (Store.get("roadTo", id).saved || 0), 0));
  t("money goes in and out by hand", P.cash(20000, "RSD", "Pay").ok && P.cash(5000, "RSD", "", true).ok && M().freeRsd === 15000 && !P.cash(99999, "RSD", "", true).ok && !P.cash("", "RSD").ok);
  t("the pot is no quest", RoadTo.activeList().every(g => g.id !== P.ID) && RoadTo.closedList().every(g => g.id !== P.ID) && O.all().every(g => g.id !== P.ID));
  const cs = O.get(C).saved, tot = M().totalRsd;
  t("moving money changes no total", P.move("FREE", C, 6000).ok && O.get(C).saved === cs + 6000 && P.move(C, goal.id, 1000).ok && P.move(goal.id, "FREE", 1000).ok && M().totalRsd === tot && M().freeRsd === 10000 && !P.move("FREE", C, 10001).ok && !P.move(C, C, 5).ok);
  t("adding from the pocket raises the total, from free money it does not", RoadTo.addFunds(C, 500, "", "RSD").ok && M().totalRsd === tot + 500 && RoadTo.removeFunds(C, 500, "", "RSD").ok && RoadTo.addFunds(C, 500, "", "RSD", "FREE").ok && M().totalRsd === tot && RoadTo.removeFunds(C, 500, "", "RSD", "FREE").ok && M().freeRsd === 10000);
  const q1 = O.addQuest(O.groups()[0], {name:"Pot RAM", category:"RAM", target:9000});
  P.move("FREE", q1.id, 9000);
  t("a purchase takes the real cost and frees the rest", O.acquire(q1.id, {model:"Test 16GB", price:"7000", postage:"400", pay:"BUDGET"}).ok && M().freeRsd === 10000 - 7400 && M().totalRsd === tot - 7400 && P.drawn(O.get(q1.id)) === 7400);
  t("a corrected price follows", O.edit(q1.id, {price:"6000", postage:"400", payer:"BUDGET"}).ok && M().freeRsd === 10000 - 6400);
  t("it can be paid outside the budget instead, and back", O.edit(q1.id, {payer:"OUTSIDE"}).ok && M().totalRsd === tot && O.get(q1.id).saved === 9000 && O.edit(q1.id, {payer:"BUDGET"}).ok && M().totalRsd === tot - 6400);
  t("a paid quest shows the pot's money", roadToGoal(q1.id).saved === 6400 && roadToGoal(q1.id).target === 6400 && open(q1.id).includes("Paid from the budget") && !RoadTo.addFunds(q1.id, 5, "", "RSD").ok);
  t("a price above the pot counts as paid outside, never below zero", O.edit(q1.id, {price:"50000", postage:"0", payer:"BUDGET"}).ok && M().freeRsd === 0 && P.drawn(O.get(q1.id)) === 10000 && O.edit(q1.id, {price:"6000", postage:"400", payer:"BUDGET"}).ok && M().freeRsd === 3600);
  Store.remove("roadTo", q1.id); Actions.removeInventory(q1.id + "-part");
  t("a deleted quest leaves nothing behind", M().totalRsd === tot);
  const qa = RoadTo.create({name:"Brand Board", category:"MOTHERBOARD", target:8000});
  P.move("FREE", qa.id, 5000); RoadTo.archive(qa.id);
  t("archiving gives the money back once", M().freeRsd === 10000 && (RoadTo.archive(qa.id), M().freeRsd === 10000) && M().totalRsd === tot);
  const qb = RoadTo.create({name:"Brand Case", category:"CASE", target:8000});
  P.move("FREE", qb.id, 5000);
  t("finishing gives it back, reopening takes it again", O.finish(qb.id).ok && M().freeRsd === 10000 && O.reopen(qb.id).ok && Store.get("roadTo", qb.id).saved === 5000 && M().freeRsd === 5000);
  t("a normal quest's purchase comes out of the pot", RoadTo.completePurchase(qb.id, {price:4500, currency:"RSD", createVault:true, pay:"BUDGET"}).ok && M().freeRsd === 5500 && M().totalRsd === tot - 4500);
  const qc = RoadTo.create({name:"Brand Fan", category:"COOLING", target:1000});
  P.move("FREE", qc.id, 1000);
  t("or stays outside it", RoadTo.completePurchase(qc.id, {price:900, currency:"RSD", createVault:true}).ok && M().totalRsd === tot - 4500);
  t("a ROAD TO part sold on its own pays the pot, not War Chest", Actions.markInventorySold(Store.get("roadTo", qb.id).purchase.inventoryId, {salePrice:4000, saleCurrency:"RSD"}).ok && P.waiting().length === 1 && M().totalRsd === tot - 4500 && near(cash(), w0));
  { const w = P.waiting()[0], n = O.nextStep();
    t("the sale waits for the owner's click", /is sold/.test(n.text) && n.button.includes('data-road-budget="take"') && n.button.includes('data-road-budget="leave"'));
    t("leaving it out adds nothing", P.take(w.id, true).ok && !P.waiting().length && M().totalRsd === tot - 4500);
    t("adding it adds it once", P.take(w.id).ok && P.take(w.id).ok && M().totalRsd === tot - 500);
    const S = Store.get("sales", w.id), st = () => { const a = dashboardStats("RSD"), b = saleSummary("RSD"); return [a.totalRevenue, a.realizedProfit, b.revenue, b.profit, b.components, PNFinance.activeCapital("RSD")].map(Math.round).join(); };
    const without = st(); Store.update("sales", w.id, {saleState:"PENDING"});
    t("a ROAD TO sale is in no flip figure", saleIsRoadTo(S) && !saleIsFlip(S) && st() === without);
    Store.update("sales", w.id, {saleState:S.saleState || "COMPLETED"});
    t("the Ledger still lists it, marked", renderSales().includes("ROAD TO</span>") && P.model().totalRsd === tot - 500); }
  { const p = PN_ROAD_TO_PREMIUM.pace, at = todayISO(), h = (...x) => ({target:90000, saved:0, history:x.map(([amount, reason]) => ({amount, reason:reason || "", at}))});
    t("pace counts money that stayed", p(h([10000], [-10000], [10000])).monthly === 10000 && p(h([10000], [5000, "Moved from X"], [-3000, "Moved to Y"])).monthly === 10000 && p(h([5000, "Moved from X"])).monthly === 0); }
  t("a purchase with no answer about who paid is refused", !O.acquire(B, {model:"Zed", price:"5", pay:""}).ok && !O.get(B).op.partId);
  t("flip money never moved", near(cash(), w0) && near(F.model().availableRsd, r0));
  t("the page shows the pot, and no flip money", rt.render().includes('data-roadto-budget="' + M().totalRsd + '"') && !/fortress|war chest/i.test(open(goal.id)) && !/fortress/i.test(open(B)));
  P.cash(M().freeRsd, "RSD", "", true);
  t("the bought model can be corrected", O.edit(A, {target:"AMD Ryzen 5 5600"}).ok && Store.get("inventory", O.get(A).op.partId).model === "Ryzen 5 5600" && O.edit(A, {target:"AMD Ryzen 5 5500"}).ok && Store.get("inventory", O.get(A).op.partId).manufacturer === "AMD");
  t("a normal quest can be renamed", O.rename(goal.id, "New name").ok && Store.get("roadTo", goal.id).name === "New name" && O.rename(goal.id, goal.name).ok && !O.rename(goal.id, " ").ok);

  /* ---- the short page and the next step ---- */
  t("the page no longer repeats itself", [A, B, C, goal.id].every(id => !/pn-rt-adjust|pn-rt-settings/.test(open(id))));
  const g0 = J(Store.get("roadTo", goal.id)), c00 = J(O.get(C));
  t("price and date change on every quest", O.saveGoal(goal.id, {target:"61000", deadline:"2027-05-01"}).ok && Store.get("roadTo", goal.id).target === 61000 && Store.get("roadTo", goal.id).deadline === "2027-05-01" && O.saveGoal(C, {target:"", deadline:"2027-06-01"}).ok && O.get(C).target === 0 && O.get(C).deadline === "2027-06-01" && !O.saveGoal(goal.id, {target:"", deadline:""}).ok && !O.saveGoal(C, {target:"abc"}).ok);
  Store.update("roadTo", goal.id, {target:g0.target, deadline:g0.deadline || null}); Store.update("roadTo", C, {target:c00.target, deadline:c00.deadline || null});
  const keepAll = J(Store.load()), step = () => { const n = O.nextStep(); return n ? n.text.replace(/<[^>]*>/g, "") + "|" + n.button : ""; };
  t("a part waiting for its swap comes first", /waiting for the swap/.test(step()) && step().includes('data-op-act="install"') && rt.render().includes("data-roadto-next"));
  RoadTo.togglePause(A);
  t("a paused quest never asks", !/waiting for the swap/.test(step()));
  RoadTo.setPrimary(goal.id); PN_ROAD_BUDGET.cash(100, "RSD");
  t("then the main goal and what is left", step().startsWith(goal.name + ": ") && /to go\\./.test(step()));
  PN_ROAD_BUDGET.cash(roadToRemaining(Store.get("roadTo", goal.id)), "RSD");
  t("free money that is enough is offered", /free money can finish/.test(step()) && step().includes('data-amount="' + roadToRemaining(Store.get("roadTo", goal.id)) + '"'));
  PN_ROAD_BUDGET.move("FREE", goal.id, roadToRemaining(Store.get("roadTo", goal.id)));
  t("a funded quest can be bought", /fully funded/.test(step()));
  Store.replaceAll(keepAll);

  /* ---- dinars and euro are two balances (owner, 2026-12-28) ---- */
  { const keep2 = J(Store.load()), P = PN_ROAD_BUDGET, F2 = () => { const f = P.freeParts(); return f.RSD + "/" + f.EUR; }, H = id => { const h = P.held(Store.get("roadTo", id)); return h.RSD + "/" + h.EUR; };
    Store.load().roadTo = []; Store.persist();
    P.cash(10000, "RSD"); P.cash(100, "EUR");
    let m = P.model();
    t("RSD and EUR are kept apart, with the sum in both", F2() === "10000/100" && m.totalRsd === 21750 && m.totalEur === 185.11);
    t("taking out one never touches the other", !P.cash(11000, "RSD", "", true).ok && !P.cash(100.01, "EUR", "", true).ok && P.cash(20, "EUR", "", true).ok && F2() === "10000/80" && P.cash(20, "EUR").ok);
    const a = RoadTo.create({name:"Two A", category:"RAM", target:50000}).id, b = RoadTo.create({name:"Two B", category:"RAM", target:50000}).id;
    t("a quest keeps the currency it was given", P.move("FREE", a, 60, "EUR").ok && P.move("FREE", a, 4000, "RSD").ok && H(a) === "4000/60" && F2() === "6000/40" && Store.get("roadTo", a).saved === 11050 && P.model().totalRsd === 21750);
    t("and it moves on as the same currency", P.move(a, b, 10, "EUR").ok && H(b) === "0/10" && P.move(b, "FREE", 10, "EUR").ok && F2() === "6000/50" && !P.move(a, "FREE", 51, "EUR").ok && !P.move(b, "FREE", 1, "RSD").ok);
    t("the quest page names both", open(a).includes("4.000 RSD + €50.00"));
    RoadTo.archive(a);
    t("closing a quest returns each currency", F2() === "10000/100" && P.model().totalRsd === 21750);
    P.cash(70, "EUR", "", true); PN_ROAD_BUDGET.takeBack(a);
    t("opening it again takes back what is still free of each", H(a) === "4000/30" && F2() === "6000/0" && Store.get("roadTo", a).saved === 7525);
    Store.update("roadTo", a, {status:"ACTIVE"}); P.move(a, "FREE", 30, "EUR"); P.move(a, "FREE", 4000, "RSD"); P.cash(70, "EUR");
    t("an empty quest is exactly zero", H(a) === "0/0" && Store.get("roadTo", a).saved === 0 && F2() === "10000/100");
    [0.1, 0.1, 0.1, 33.33].forEach(x => P.move("FREE", a, x, "EUR")); P.move(a, "FREE", 33.63, "EUR");
    t("cents never leave a stray dinar", Store.get("roadTo", a).saved === 0 && H(a) === "0/0" && F2() === "10000/100");
    const mk = (price, currency) => { const g = RoadTo.create({name:"Two part " + price, category:"RAM", target:1000}); RoadTo.completePurchase(g.id, {price, currency, createVault:true, pay:"BUDGET"}); return g.id; };
    const e1 = mk(40, "EUR");
    t("a price in euro is paid in euro", F2() === "10000/60");
    Store.update("inventory", Store.get("roadTo", e1).purchase.inventoryId, {purchasePrice:50});
    t("a corrected price follows in its own currency", F2() === "10000/50");
    const e2 = mk(12350, "RSD");
    t("when dinars run out, euro covers the rest", F2() === "0/30" && P.model().freeRsd === 3525);
    P.cash(5000, "RSD");
    t("new dinars stay dinars after that", F2() === "5000/30");
    const e3 = mk(99999, "RSD");
    t("a price above both empties both and no more", F2() === "0/0" && P.drawn(Store.get("roadTo", e3)) === 8525);
    t("a budget with only euro can finish a quest", (P.cash(500, "EUR"), J(P.covers(50000)).currency === "EUR" && J(P.covers(50000)).amount === 425.54 && P.covers(60000) === null));
    const old = (amount, nativeAmount, currency, kind) => ({id:"x" + amount + currency, amount, nativeAmount, currency, at:todayISO(), kind, reason:""});
    Store.load().roadTo = [{id:"road-budget", status:"BUDGET", name:"x", saved:0, history:[old(11750, 100, "EUR", "ADD"), old(-4700, -4700, "RSD", "MOVE")]}, {id:"legacy", status:"ACTIVE", name:"Old", category:"RAM", target:9000, saved:5875, history:[old(4700, 4700, "RSD"), old(1175, 10, "EUR")]}]; Store.persist();
    const raw0 = JSON.stringify(Store.all("roadTo"));
    t("entries from before are split by what was typed, never below zero", F2() === "0/60" && H("legacy") === "4700/10" && P.model().totalRsd === 12925 && JSON.stringify(Store.all("roadTo")) === raw0);
    P.cash(3000, "RSD");
    t("and new money is not eaten by them", F2() === "3000/60");
    t("the page shows both balances and the sum", /data-road-cur="RSD"[\\s\\S]*7\\.700 RSD/.test(rt.render()) && /data-road-cur="EUR"[\\s\\S]*€70\\.00/.test(rt.render()) && /15\\.925 RSD<\\/b><b>€135\\.53/.test(rt.render()));
    { const oldName = "Old"; P.cash(500, "RSD", "Lunch money"); P.move("FREE", "legacy", 200, "RSD", "Black Friday"); RoadTo.addFunds("legacy", 5, "Birthday gift", "EUR", "POCKET"); RoadTo.removeFunds("legacy", 100, "Needed cash", "RSD", "POCKET"); RoadTo.removeFunds("legacy", 50, "Too much", "RSD", "FREE"); P.move("legacy", a2(), 10, "RSD", "Cheaper one");
      function a2(){ return RoadTo.create({name:"Other", category:"RAM", target:100}).id; }
      const L = P.logHtml().replace(/<[^>]*>/g, "|").replace(/[|]+/g, "|"), n = x => L.split(x).length - 1;
      t("the history lists every reason once, wherever it was typed", ["Lunch money", "Black Friday", "Birthday gift", "Needed cash", "Too much", "Cheaper one"].every(x => n(x) === 1) && L.includes("Put on |" + oldName + "|Black Friday") && L.includes("Added to |Old|Birthday gift") && L.includes("Taken from |Old|Needed cash") && L.includes("Back from |Old|Too much") && L.includes("Moved from |Old|to Other · Cheaper one"));
      t("the newest comes first", L.indexOf("Cheaper one") < L.indexOf("Too much") && L.indexOf("Too much") < L.indexOf("Lunch money"));
      t("a move with a reason is still no new saving", PN_ROAD_TO_PREMIUM.pace(Store.all("roadTo").find(g => g.name === "Other")).monthly === 0); }
    const e = (amount, reason, kind) => ({id:"y" + amount + (kind || ""), amount, nativeAmount:amount, currency:"RSD", at:"2026-12-27", reason, kind});
    Store.load().roadTo = [{id:"road-budget", status:"BUDGET", name:"x", saved:0, history:[e(1000, "Salary", "ADD"), e(-300, "Old", "MOVE")]}, {id:"legacy", status:"ACTIVE", name:"Old", category:"RAM", target:9000, saved:700, history:[e(400, "From a friend"), e(300, "Sale week")]}]; Store.persist();
    { const L = P.logHtml().replace(/<[^>]*>/g, "|").replace(/[|]+/g, "|"); t("reasons typed before this are back too, and nothing is listed twice", L.includes("Put on |Old|Sale week") && L.includes("Added to |Old|From a friend") && L.includes("Money added|Salary") && (P.logHtml().match(/<li>/g) || []).length === 3); }
    Store.replaceAll(keep2); }

  /* ---- the monitor hunt ---- */
  t("specs, budget and status can be edited", O.edit(B, {target:"Test Monitor 27Q", specs:{s2:"2560x1440"}, budget:"25000", stage:"PLANNED"}).ok && O.get(B).op.specs[1].value === "2560x1440" && O.get(B).target === 25000 && O.edit(B, {budget:""}).ok && O.get(B).target === 0);
  t("a purchase needs its price", !O.acquire(B, {model:"Test Monitor 27Q", price:""}).ok && !O.get(B).op.partId);
  const c1 = cash();
  t("a purchase in euro leaves War Chest alone too", O.acquire(B, {model:"Test Monitor 27Q", price:"100", currency:"EUR", postage:"5", arrived:false}).ok && near(cash(), c1) && O.get(B).op.stage === "ACQUIRED" && near(O.costOf(O.get(B)).priceRsd, convert(100, "EUR", "RSD")));
  t("a second purchase for the same quest is refused", !O.acquire(B, {model:"Other", price:"1"}).ok);
  t("it must arrive before it is installed", !O.confirmInstall(B).ok && O.edit(B, {stage:"AWAITING_INSTALLATION"}).ok && O.confirmInstall(B).ok && O.get(B).op.stage === "COMPLETED");

  /* ---- the swap ---- */
  const c2 = cash(), n2 = count("inventory");
  t("the swap is confirmed once", O.confirmInstall(A, {condition:"WORKING"}).ok && O.confirmInstall(A).already && count("inventory") === n2 + 1);
  const old = Store.get("inventory", A + "-old");
  t("the old CPU is in the Vault with an unknown cost", old.model === "Ryzen 5 3600X" && old.costUnknown === true && old.purchasePrice == null && old.status === "IN_STORAGE" && near(cash(), c2));
  t("an unsold old part is not money back", O.totals(O.all()).recoveredRsd === 0);
  t("with an unknown cost it cannot enter a build as free", !Actions.partAvailability(old, "rig", "x").ok);
  t("a mistaken swap can be undone", O.undoInstall(A).ok && !Store.get("inventory", old.id) && O.get(A).op.stage === "AWAITING_INSTALLATION" && near(cash(), c2));
  O.confirmInstall(A, {oldCost:"3000"});
  t("with a known cost it is free for a rig", Actions.partAvailability(Store.get("inventory", old.id), "rig", "x").ok);
  const spent = O.totals(O.all()).spentRsd, f2 = F.model().availableRsd;
  t("the old part sells", Actions.markInventorySold(old.id, {salePrice:6000, saleCurrency:"RSD"}).ok);
  { const before0 = J(Store.load()), P = PN_ROAD_BUDGET, w = cash(), f = P.model().freeRsd, g = F.model().availableRsd;
    t("the owner sends the sale money to ROAD TO, and War Chest gives it back once", O.edit(A, {saleTo:"ROAD_TO"}).ok && near(w - cash(), 6000) && P.model().freeRsd === f + 6000 && O.edit(A, {saleTo:"ROAD_TO"}).ok && near(w - cash(), 6000) && near(F.model().availableRsd, g));
    const mine = J(Store.load()), theirs = J(before0); theirs.meta.x = 1;
    t("two devices can merge it", !window.PN_LEDGER_MERGE.merge(before0, mine, theirs).blocked);
    t("or back to flips", O.edit(A, {saleTo:"FLIPS"}).ok && near(cash(), w) && P.model().freeRsd === f && !O.edit(A, {saleTo:"X"}).ok); }
  T = O.totals(O.all());
  t("money back is counted apart, and the net follows", T.recoveredRsd === 6000 && T.spentRsd === spent && near(T.netRsd, spent - 6000));
  t("the sale does not feed the rig budget", near(F.model().availableRsd, f2));
  t("a sold part blocks the undo", !O.undoInstall(A).ok);
  const sale = Store.all("sales").find(s => s.inventoryItemId === old.id);
  Actions.updateSale(sale.id, {saleState:"PENDING"});
  t("a pending sale is not money back", O.totals(O.all()).recoveredRsd === 0);
  Actions.updateSale(sale.id, {saleState:"COMPLETED"});

  /* ---- GOODWILL ---- */
  O.acquire(C, {model:"Test GPU", price:"20000", postage:"500"});
  t("the old GPU waits until the swap", !O.confirmTransfer(C).ok);
  O.confirmInstall(C);
  t("after the swap it still waits for its own confirmation", !O.get(C).op.retired.transferredAt && !Store.get("inventory", C + "-old") && O.groupHtml(O.groups()[0]).includes("Waiting to go to GOODWILL"));
  t("the transfer is confirmed separately", O.confirmTransfer(C).ok && !!O.get(C).op.retired.transferredAt && !O.undoInstall(C).ok);
  t("GOODWILL records are never written", JSON.stringify(["goodwillDonations", "goodwillRigs", "goodwillDonors", "goodwillCampaigns"].map(k => Store.all(k))) === gw0);
  t("all three are complete", O.totals(O.all()).done === 3 && near(F.model().availableRsd, fund));

  /* ---- storage ---- */
  const now = J(Store.load()), ops = JSON.stringify(O.all());
  t("sync finds no conflict in these records", (() => { const m = window.PN_LEDGER_MERGE.merge(saved, now, saved); return !m.blocked && !m.conflicts.length && m.ledger.roadTo.filter(g => g.status === "OPERATION").length === 3; })());
  const l = J(now), r = J(now);
  l.roadTo.find(g => g.id === B).op.budgetRsd = 111; r.roadTo.find(g => g.id === C).op.budgetRsd = 222;
  const mm = window.PN_LEDGER_MERGE.merge(now, l, r);
  t("edits on two devices are both kept", !mm.blocked && mm.ledger.roadTo.find(g => g.id === B).op.budgetRsd === 111 && mm.ledger.roadTo.find(g => g.id === C).op.budgetRsd === 222);
  Store.replaceAll(now);
  t("a backup restores the operation exactly", JSON.stringify(O.all()) === ops);
  t("the page has no stray values", !/undefined|NaN|null|\\[object/.test(O.groupHtml(O.groups()[0])));
  return out;
})()`, sandbox);

/* OPERATION FAYE adds itself, once, and only when that is safe. */
const more = vm.runInContext(`(async function(){
  const out = [], t = (name, ok) => out.push([name, !!ok]), R = PN_OPERATION_FAYE.run, O = PN_OPERATION;
  const blank = JSON.parse(JSON.stringify(Store.load()));
  blank.roadTo = blank.roadTo.filter(g => g.status !== "OPERATION"); blank.inventory = blank.inventory.filter(i => !/5500$|3600X/.test(i.model)); blank.sales = [];
  const fresh = extra => { Store.replaceAll(JSON.parse(JSON.stringify(blank))); (extra || []).forEach(d => Actions.addInventory(Object.assign({category:"CPU", manufacturer:"AMD", model:"Ryzen 5 5500", purchasePrice:6800, currency:"RSD", purchaseDate:"2026-12-20", status:"IN_STORAGE", condition:"WORKING", source:"OTHER"}, d))); };
  const cloud = o => { const c = Object.assign({user:{id:"u"}, phase:"SYNCED", revision:5, rows:[], error:null, pending:() => false, fingerprint:x => JSON.stringify(x), hook:null}, o);
    c.client = {from:n => ({insert:async r => { c.rows.push([n, r]); if (c.hook) c.hook(); return {error:c.error}; }})}; return c; };
  const mine = () => O.all().filter(q => q.op.id === "faye"), money = () => JSON.stringify(Store.load().treasury.balances) + PN_RIG_FUND.model().availableRsd;
  fresh();
  t("FAYE waits until the cloud ledger is synced", await R(cloud({phase:"SAVING"})) === "wait" && await R(cloud({user:null})) === "wait" && await R(cloud({pending:() => true})) === "wait" && !mine().length);
  let c = cloud({error:{code:"500"}});
  t("without a safety copy nothing is written", await R(c) === "wait" && !mine().length);
  c = cloud(); c.hook = () => Store.load().roadTo.push({id:"late", name:"late", status:"ACTIVE", target:1, saved:0, history:[]});
  t("a change during the copy postpones it", await R(c) === "wait" && !mine().length);
  fresh(); c = cloud(); let m = money(), n = Store.all("inventory").length;
  t("FAYE adds its three quests", await R(c) === "done" && mine().map(q => q.name + ":" + q.op.stage).join() === "New Blood:AWAITING_INSTALLATION,Horizon:HUNTING,Evolution:PLANNED");
  t("the safety copy is the ledger from before", c.rows.length === 1 && c.rows[0][0] === "profitnode_recovery" && c.rows[0][1].reason === "PRE_OPERATION_FAYE" && !c.rows[0][1].ledger.roadTo.some(g => g.op));
  t("one 5500, no money moved, nothing retired", Store.all("inventory").length === n + 1 && money() === m && !Store.all("inventory").some(i => /3600X|580/.test(i.model)));
  t("a second run or device adds nothing", await R(cloud()) === "done" && mine().length === 3 && Store.all("inventory").length === n + 1);
  fresh([{fundingSource:"PERSONAL"}]); n = Store.all("inventory").length; m = money();
  t("an owned 5500 is used instead of a new one", await R(cloud()) === "done" && Store.all("inventory").length === n && O.costOf(mine()[0]).priceRsd === 6800 && money() === m);
  fresh([{}, {}]); n = Store.all("inventory").length;
  t("with two 5500s the owner chooses", await R(cloud()) === "ask" && !mine().length && Store.all("inventory").length === n);
  fresh([{status:"IN_RIG"}]); n = Store.all("inventory").length;
  t("a 5500 in use is never doubled silently", await R(cloud()) === "ask" && !mine().length && Store.all("inventory").length === n);
  const small = JSON.parse(JSON.stringify(blank)); delete small.rigBudget; small.inventory = [];
  Store.replaceAll(small);
  t("someone else's new ledger never gets it", await R(cloud()) === "wait" && !mine().length);
  return out;
})()`, sandbox);

more.then(extra => {
  results.push(...extra);
  let failed = 0;
  for (const [name, ok] of results){ console.log((ok ? "PASS" : "FAIL") + " - " + name); if (!ok) failed++; }
  if (failed){ console.error("\n" + failed + " operation assertion(s) failed."); process.exitCode = 1; }
  else console.log("\nALL PASSED (" + results.length + " operation assertions)");
}).catch(e => { console.error("operationtest.js: " + (e && e.stack || e)); process.exitCode = 1; });

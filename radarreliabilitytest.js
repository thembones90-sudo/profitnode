"use strict";
/* BLOODWORKS RADAR: offers that keep a profit, a bounded ad history, and cloud sync that never loses or misreports an edit. */
const fs = require("fs");
const path = require("path");
const env = require("./pn_test_env.js");
const DIR = __dirname;
const J = f => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const out = [];
const t = (name, ok, detail) => out.push([name, !!ok, detail]);
const clone = o => JSON.parse(JSON.stringify(o));
const tick = () => new Promise(r => setImmediate(r));
const until = async f => { for (let i = 0; i < 400 && !f(); i++) await tick(); return !!f(); };

function boot(){
  const s = env.createSandbox();
  s.navigator = s.window.navigator = {userAgent: "test"};
  s.window.location = {origin: "https://profitnode.vercel.app"};
  s.hw = J("profitnode_hardware_ratings_v1.json"); s.gpu = J("profitnode_gpu_master_registry_v4.json"); s.boards = J("profitnode_motherboard_catalog_v1.json");
  env.loadAll(s, DIR);
  env.run(s, "HardwareCatalog.status='ready';HardwareCatalog.cpus=hw.cpus;HardwareCatalog.gpus=gpu.entries.map(g=>({...g,overall:g.score,pn_score:g.score}));HardwareCatalog.boards=boards.boards;");
  return s;
}
function fakeCloud(s, ledger){
  const c = {row: {ledger: clone(ledger), revision: 1}, patches: 0, gate: null, conflict: false};
  const res = d => ({ok: true, status: 200, text: async () => JSON.stringify(d)});
  s.fetch = s.window.fetch = async (url, o) => {
    if (!/\/rest\/v1\/profitnode_ledger\?id=eq\.radar&/.test(String(url))) throw new Error("unexpected request " + url);
    if (!o || o.method === "GET") return res([clone(c.row)]);
    const body = JSON.parse(o.body); c.patches++;
    if (c.gate) await c.gate;
    if (c.conflict) return res([]);
    c.row = {ledger: body.ledger, revision: body.revision};
    return res([clone(c.row)]);
  };
  env.run(s, "localStorage.setItem('sb-test-auth-token',JSON.stringify({access_token:'t',user:{id:'u'}}))");
  return c;
}

(async () => {
  const s = boot(), E = s.window.PN_RADAR_ENGINE, UI = s.window.PN_RADAR_UI;
  {
    const old = E.emptyHunt(), local = E.emptyHunt(), remote = E.emptyHunt();
    delete old.reviews;
    local.reviews["42"] = {signature: "42|100|GPU", photo: {status: "CLEAR", note: "model label visible", u: 10}, seller: {status: "CLEAR", note: "seller reply on this device", u: 12}, u: 12};
    remote.reviews["42"] = {signature: "42|100|GPU", photo: {status: "CONFLICT", note: "different model", u: 11}, u: 11};
    remote.reviews["43"] = {signature: "43|200|CPU", seller: {status: "UNCLEAR", note: "seller unsure", u: 5}, u: 5};
    const merged = E.mergeHunt(local, remote), upgraded = E.mergeHunt(old, local);
    t("review notes merge photo and seller edits separately across devices; older hunts remain compatible", merged.reviews["42"].photo.note === "different model" && merged.reviews["42"].seller.note === "seller reply on this device" && merged.reviews["43"].seller.note === "seller unsure" && upgraded.reviews["42"].photo.note === "model label visible");
  }
  const catalog = env.run(s, "HardwareCatalog");
  const ask = (title, price, settings, city) => E.sweep({text: title + "\n" + (city || "Novi Sad") + "\nOpis...\n" + price + "\n10\n2\npre 2 dana"}, {catalog, dealSettings: settings}).results[0];

  const CARDS = ["RX 570 8GB", "RX 5700 XT 8GB", "RX 6600 8GB", "RX 6700 XT 12GB", "RTX 3070 8GB", "GTX 1660 SUPER 6GB", "GTX 1060 6GB"];
  const SETTINGS = [undefined, {dealPct: 15}, {dealPct: 25}, {dealPct: 5}];
  const bad = [];let offers = 0;
  CARDS.forEach(c => SETTINGS.forEach(set => ["Novi Sad", "Beograd"].forEach(city => {
    const base = ask(c, "100 €", set, city), r = ask(c, Math.round(base.marketRsd / E.fx * 1.05) + " €", set, city);
    if (!r.offer) return; offers++;
    [r.offer.maxRsd, r.offer.attractiveRsd].forEach(p => { const sv = E.savingOf(Object.assign({}, r, {priceRsd: p})); if (!(sv >= r.marketRsd * E.dealPct(set) / 100 - 1 && sv >= E.DEAL_MIN_EUR * E.fx - 1)) bad.push([c, city, set, p, sv]); });
    if (r.offer.attractiveRsd > r.offer.maxRsd) bad.push([c, "attractive above max"]);
  })));
  t("every suggested offer is a good buy for a build: the target under the normal price, postage included", offers > 30 && !bad.length, offers + " offers, bad " + JSON.stringify(bad.slice(0, 4)));
  t("no offer is suggested when postage eats a cheap part", !ask("GT 730 2GB GDDR5", "12 €", undefined, "Beograd").offer);

  {
    const act = (title, price, extra, settings) => { const r = ask(title, price, settings); Object.assign(r, extra || {}); return E.decide(r, settings); };
    const clean = act("RX 6600 8GB", "140 €");
    t("a part well under the normal price with nothing to clear up says message now", clean.action === "MESSAGE" && clean.savingRsd >= 40 * E.fx, JSON.stringify(clean));
    t("the same deal with a risk says check first and names it", (() => { const r = ask("RX 6600 8GB", "140 €"); r.flags = r.flags.concat("POSSIBLY_SOLD"); const d = E.decide(r); return d.action === "CHECK" && d.checks[0] === "POSSIBLY_SOLD"; })());
    const offer = ask("RX 6600 8GB", "212 €"), od = E.decide(offer);
    t("a part the owner builds with, a realistic offer away from a good buy, says make an offer", od.action === "OFFER" && od.discount <= 0.2 && E.savingOf(Object.assign({}, offer, {priceRsd: od.offerRsd})) >= offer.marketRsd * 0.15 - 1, JSON.stringify(od));
    t("no offer is suggested when the seller says the price is firm", (() => { const r = Object.assign({}, offer, {flags: offer.flags.concat("PRICE_FIRM")}); const d = E.decide(r); return d.action === "SKIP" && d.firm; })());
    const other = ask("GTX 1060 6GB", "56 €", undefined, "Beograd");
    t("a fair price is worth an offer whether or not a build needs the part", E.decide(other).action === "OFFER" && !other.flags.includes("PREFERRED"));
    t("an open build never changes what RADAR says about a deal", ["GTX 1060 6GB", "GTX 660 Ti 2GB", "MSI B450 Tomahawk MAX", "Ryzen 3 3100 procesor"].every(x => ["15 €", "30 €", "56 €"].every(p => { const r = ask(x, p); return E.decide(r).action === E.decide(Object.assign({}, r, {fits: [{name: "GHOUL"}]})).action; })));
    t("a bargain no build needs is still a good deal", (() => { const r = ask("GTX 660 Ti 2GB", "18 €"); return E.savingOf(r) > 0 && /^(MESSAGE|CHECK)$/.test(E.decide(r).action); })());
    const comp = (x, c) => (ask(x, "30 €").components || []).find(k => k.cat === c) || {};
    t("drives sold by model name are recognised", comp("Samsung 970 EVO Plus 500GB", "STORAGE").type === "NVME" && comp("Samsung 870 EVO 1TB", "STORAGE").type === "SSD" && comp("WD Black SN770 1TB", "STORAGE").gb === 1000 && !comp("RTX A2000 6GB", "STORAGE").type);
    t("M.2 is a slot, not two drives, while a real pair still asks", !ask("M.2 NVMe 512GB Samsung PM981", "25 €").flags.includes("QTY_UNCLEAR") && ask("2x SSD Kingston 480GB", "40 €").flags.includes("QTY_UNCLEAR"));
    t("a known PSU series is valued by its quality, a stated rating wins", /* RM750x and CX550M fit several generations (Hardware DNA, 2026-12-13): named, generation left open */ comp("Corsair RM750x", "PSU").name === "Corsair RM750x 750W (generation not confirmed) PSU" && comp("Corsair CX550M napajanje", "PSU").name === "Corsair CX-M 550W (generation not confirmed) PSU" && comp("LC Power 500W napajanje", "PSU").name === "500W PSU" && ask("Corsair RM750x 750W napajanje", "50 €").marketRsd > ask("LC Power 750W napajanje", "50 €").marketRsd);
    t("drive and PSU prices are kept per size and quality", new Set([comp("Kingston NV2 1TB NVMe", "STORAGE").key, comp("Kingston NV2 500GB NVMe", "STORAGE").key, comp("Kingston NV2 2TB NVMe", "STORAGE").key]).size === 3 && comp("SSD 480GB", "STORAGE").key === comp("SSD 512GB", "STORAGE").key && comp("Corsair RM750x", "PSU").key !== comp("LC Power 750W napajanje", "PSU").key);
    const half = x => { const r = ask(x, "100 €"); return r.flags.includes("HALF_BUILD") && r.category === "BUNDLE"; };
    t("half configurations are recognised however they are written", ["Polukonfiguracija Ryzen 5 5600 B450 Tomahawk 16GB DDR4", "Polu konfiguracija Ryzen 5 3600 + B450 + 16GB DDR4", "Pola konfiguracije Ryzen 5 3600, MSI B450M, 16GB 3200", "Ryzen 5 5600 + B550 ploca komplet"].every(half) && !ask("Gaming racunar Ryzen 5 3600 B450 16GB RTX 2060 500GB SSD", "300 €").flags.includes("HALF_BUILD"));
    t("16GB 3200 in a half configuration counts as RAM and is asked about", comp("Pola konfiguracije Ryzen 5 3600, MSI B450M, 16GB 3200", "RAM").total !== 0 && act("Pola konfiguracije Ryzen 5 3600, MSI B450M, 16GB 3200", "100 €").checks.includes("RAM_GUESSED"));
    t("CPU, GPU, PSU, SSD, NVMe and half configurations are main items; RAM, boards and hard disks are not", ["Ryzen 5 5600 procesor", "RX 6600 8GB", "Corsair RM750x", "SSD 500GB", "Samsung 970 EVO 1TB", "Ryzen 5 5600 + B550 ploca komplet"].every(x => E.mainItem(ask(x, "50 €"))) && ["Kingston Fury 16GB (2x8GB) DDR4 3200", "MSI B450 Tomahawk MAX", "WD Blue 1TB HDD"].every(x => !E.mainItem(ask(x, "20 €"))));
    t("a main item ranks above a secondary part in the same group", (() => { const a = ask("Samsung 970 EVO Plus 500GB", "30 €"), b = ask("MSI B450 Tomahawk MAX", "35 €"); return act("Samsung 970 EVO Plus 500GB", "30 €").action === "MESSAGE" && E.decide(b).action === "MESSAGE" && E.savingOf(b) > E.savingOf(a) && E.compareActions(a, b) < 0; })());
    t("ads RADAR cannot grade need a look and junk is skipped", E.decide({grade: "UNRATED", flags: []}).action === "LOOK" && E.decide({grade: "JUNK", flags: [], marketRsd: 10000, priceRsd: 100}).action === "SKIP");
    t("the owner's own target changes the action", act("RX 6600 8GB", "165 €").action === "MESSAGE" && act("RX 6600 8GB", "165 €", null, {dealPct: 35}).action !== "MESSAGE");
    t("the bigger saving ranks first even when an open build needs the other part", (() => { const a = Object.assign(ask("RX 6600 8GB", "150 €"), {fits: [{name: "GHOUL"}]}), b = ask("RX 6700 XT 12GB", "150 €"); return E.savingOf(b) > E.savingOf(a) && E.compareActions(a, b) > 0; })());
    const S = E.priceStance;
    t("firm prices are read", ["Cena je fiksna", "cena fiksna, bez zamene", "130 € fiksno", "Bez cenkanja", "Poslednja cena 100e"].every(x => S(x) === "PRICE_FIRM"));
    t("negotiable prices are read, including a denied fixed price", ["Cena nije fiksna", "Moguć dogovor", "moguća manja korekcija cene", "cena po dogovoru"].every(x => S(x) === "PRICE_OPEN"));
    t("pickup arrangements and urgency say nothing about the price", ["Moguć dogovor oko preuzimanja", "HITNO! GeForce 310", "Ispravna kartica"].every(x => S(x) === null));
  }

  {
    const cat = (k, label, cost) => ({kind: "PLANNED", catalogType: k, label, cost: cost || 0, currency: "RSD"});
    const add = (family, status, slots, extra) => { s.__rig = Object.assign({family, variantName: "MAIN", status, slots: Object.assign(env.run(s, "emptyRigSlots()"), slots)}, extra || {}); env.run(s, "Store.insert('rigs', __rig)"); };
    add("NEEDS GPU", "BUILDING", {CPU: cat("CPU", "AMD Ryzen 5 5600", 10000), MOBO: cat("MOBO", "MSI B450 TOMAHAWK MAX", 5000)});
    add("CHOSEN GPU", "PLANNED", {GPU: cat("GPU", "AMD RX 6600 8GB"), CPU: cat("CPU", "AMD Ryzen 5 5600", 10000)});
    add("BOUGHT GPU", "BUILDING", {GPU: cat("GPU", "AMD RX 6600 8GB", 18000), CPU: cat("CPU", "AMD Ryzen 5 5600", 10000)});
    add("SOLD RIG", "SOLD", {CPU: cat("CPU", "AMD Ryzen 5 5600", 10000)});
    add("CORE RIG", "PLANNED", {GPU: cat("GPU", "AMD RX 6600 8GB", 18000), RAM: {kind: "PLANNED", label: "16GB DDR4", cost: 6000, currency: "RSD"}, PSU: cat("PSU", "Corsair CX650M", 4000), CASE: cat("CASE", "NZXT H510", 3000), COOLER: cat("COOLER", "Deepcool AK400", 2000), STORAGE: cat("STORAGE", "Kingston NV2 1TB", 5000)}, {expectedSalePrice: 80000});
    add("CLIENT GPU", "BUILDING", {CPU: cat("CPU", "AMD Ryzen 5 5600", 10000)}, {jobScope: {locked: {GPU: true}}});
    const before = env.run(s, "JSON.stringify(Store.load())"), ads = [["RX 6700 XT 12GB", "200 €"], ["RX 5700 XT 8GB", "110 €"], ["GTX 1060 6GB", "40 €"], ["Core i5-12400F procesor", "90 €"], ["Ryzen 5 3600 procesor", "50 €"], ["Kingston Fury 16GB (2x8GB) DDR4 3200", "60 €"], ["Kingston Fury 32GB (2x16GB) DDR5 6000", "100 €"], ["Polukonfiguracija Ryzen 5 5600 B450 Tomahawk 16GB DDR4", "130 €"], ["Samsung 970 EVO Plus 500GB", "30 €"], ["WD Blue 1TB HDD", "10 €"], ["Corsair RM750x 750W napajanje", "30 €"]];
    s.__html = ads.map((a, i) => '<div><a href="https://www.kupujemprodajem.com/kompjuteri-desktop/x/y/oglas/19900' + (1000 + i) + '">' + a[0] + "</a><div>Novi Sad</div><div>Ispravno</div><div>" + a[1] + "</div><div>danas</div></div>").join("\n");
    s.window.postMessage = () => {};
    s.window.PN_RADAR_GRAB.receive({source: s.window, origin: s.window.location.origin, data: {type: "PN_RADAR_GRAB", v: 1, id: "fits-1", payload: "<!--RADAR_SRC https://www.kupujemprodajem.com/x -->\n" + s.__html}});
    await until(() => UI.out && UI.out.results.length >= 10 && !UI.busy);
    const fits = i => { const r = UI.out.results.find(x => x.id === "19900" + (1000 + i)); return r ? r.fits.map(f => f.name).sort().join() : "missing"; };
    t("a strong card is offered to the build with no GPU and the one whose GPU is not bought", fits(0) === "CHOSEN GPU,NEEDS GPU", fits(0));
    t("bought, sold and client-owned slots never ask for a part", !/BOUGHT|SOLD|CLIENT/.test([0, 1, 2].map(fits).join()));
    t("a weak card fits no build", fits(2) === "", fits(2));
    t("memory must match the platform", /NEEDS GPU/.test(fits(5)) && fits(6) === "", fits(5) + " / " + fits(6));
    t("a half configuration goes only to builds that need both processor and board", fits(7) === "CORE RIG", fits(7));
    t("the build's spare RAM is not counted as money saved", (() => { const r = UI.out.results.find(x => x.id === "199001007"), f = r.fits[0], i = UI.fitImpact(r, f), v = c => r.valueParts.find(p => p.cat === c).rsd; return f.slots.join() === "CPU,MOBO" && Math.abs(i.from - (38000 + v("CPU") + v("MOBO"))) <= 2 && i.roiTo > i.roiFrom; })());
    t("SSDs and power supplies go to builds without one, hard disks do not", /NEEDS GPU/.test(fits(8)) && !/CORE RIG/.test(fits(8)) && fits(9) === "" && /NEEDS GPU/.test(fits(10)), [8, 9, 10].map(fits).join(" / "));
    t("a processor is not offered to builds that have one", !/NEEDS|CHOSEN|BOUGHT/.test(fits(3) + fits(4)), fits(3) + " / " + fits(4));
    t("matching ads to builds writes nothing to the ledger", env.run(s, "JSON.stringify(Store.load())") === before);
    {
      const full = {CPU: cat("CPU", "AMD Ryzen 5 5600", 10000), MOBO: cat("MOBO", "MSI B450 TOMAHAWK MAX", 5000), PSU: cat("PSU", "Corsair CX650M", 4000), CASE: cat("CASE", "NZXT H510", 3000), COOLER: cat("COOLER", "Deepcool AK400", 2000), STORAGE: cat("STORAGE", "Kingston NV2 1TB", 5000)};
      add("ROI RIG", "BUILDING", full, {expectedSalePrice: 70000, budgetPlan: {v: 1, alloc: {RAM: 6000}}, postagePaid: {CPU: {amount: 500}}});
      add("GAP RIG", "BUILDING", full, {expectedSalePrice: 70000});
      add("NO PRICE RIG", "BUILDING", full, {budgetPlan: {v: 1, alloc: {RAM: 6000}}});
      const snap = env.run(s, "JSON.stringify(Store.load())"), html = env.run(s, "ROUTES.find(r=>r.key==='radar').render()");
      const r = UI.out.results.find(x => x.id === "199001000"), by = n => r.fits.find(f => f.name === n), i = UI.fitImpact(r, by("ROI RIG")), pay = i.atOffer ? E.decide(r).offerRsd : r.priceRsd;
      t("build cost counts bought parts, the allocation for missing ones and build postage", i.from === 35500 + r.marketRsd && i.to === 35500 + pay + (r.postageRsd || 0), JSON.stringify(i));
      t("build ROI uses the app's formula on the whole build", Math.abs(i.roiTo - (70000 - i.to) / i.to * 100) < 1e-9 && i.roiTo > i.roiFrom);
      t("no ROI is claimed while a part has neither a price nor an allocation", UI.fitImpact(r, by("GAP RIG")).roiTo === null && UI.fitImpact(r, by("GAP RIG")).gaps.join() === "RAM", UI.fitImpact(r, by("GAP RIG")).gaps.join());
      t("no ROI is claimed without an expected sale price", UI.fitImpact(r, by("NO PRICE RIG")).roiTo === null && !UI.fitImpact(r, by("NO PRICE RIG")).gaps.length);
      t("the build whose ROI is known comes first", r.fits[0].name === "ROI RIG");
      t("showing the effect on builds writes nothing to the ledger", env.run(s, "JSON.stringify(Store.load())") === snap);
    }
  }

  {
    const grab = (id, body) => s.window.PN_RADAR_GRAB.receive({source: s.window, origin: s.window.location.origin, data: {type: "PN_RADAR_GRAB", v: 1, id, payload: "<!--RADAR_SRC https://www.kupujemprodajem.com/x -->\n" + body}});
    const page = () => env.run(s, "ROUTES.find(r=>r.key==='radar').render()"), n = UI.ads.length;
    t("a finished sweep leaves no raw page in the paste box and folds it away", n >= 10 && UI.input === "" && /data-rd-pane="paste" hidden/.test(page()));
    grab("empty-1", '<p>/oglas/1</p>');
    await until(() => !UI.busy && !s.window.PN_RADAR_GRAB.status().active && UI.status);
    t("a capture with no ads keeps the last sweep", UI.ads.length === n && !!UI.out && /last sweep is unchanged/.test(UI.status), UI.status);
    const set = UI.hunt().settings.v, on = () => (page().match(/data-rd-grade="\w+" aria-pressed="true"/g) || []).map(x => x.split('"')[1]).join();
    set.minGrade = "A"; const old = on(); set.minGrade = ""; set.hideGrades = {B: true}; const hid = on(); set.hideGrades = {};
    t("the grade chips show a saved minimum grade and hidden grades", old === "GOD,S,A" && hid === "GOD,S,A,UNRATED", old + " / " + hid);
    const html = page();
    t("rows stay simple: no build names or advice, only the deal", /class="num rd-profit/.test(html) && !/rd-impact|rd-act|Offer up to/.test(html));
    const a = UI.addHuntFor("One", "https://www.kupujemprodajem.com/one?x=1"), b = UI.addHuntFor("Two", "https://www.kupujemprodajem.com/two?x=1");
    t("two searches saved in the same moment are both kept", a.id !== b.id && UI.hunt().hunts[a.id].name === "One" && UI.hunt().hunts[b.id].name === "Two");
  }

  let local = E.emptyHunt(), id = 190000000, over = 0;
  for (let i = 0; i < 14; i++) {
    const rows = []; for (let j = 0; j < 300; j++) rows.push({id: String(++id), priceRsd: 10000, flags: [], grade: "B"});
    if (!i) local.watch["190000001"] = {id: "190000001", u: 1};
    const before = clone(local);
    local = E.trackSweep(local, rows, new Date(Date.UTC(2026, 10, 1 + i)).toISOString()).state;
    local = E.mergeHunt(local, before);
    if (Object.keys(local.seen).length > 2501) over++;
  }
  t("merging with the cloud copy keeps the ad history bounded", !over && Object.keys(local.seen).length >= 2500, Object.keys(local.seen).length);
  t("the bounded history keeps the newest ads and every watched ad", local.seen[String(id)] && local.seen["190000001"] && !local.seen["190000002"]);
  const a = clone(local), b = clone(local); b.seen["999"] = {first: "2026-10-01", last: "2026-12-01", price: 1};
  t("two devices merging in either order keep the same ads", Object.keys(E.mergeHunt(a, b).seen).sort().join() === Object.keys(E.mergeHunt(b, a).seen).sort().join());

  {
    const remote = E.emptyHunt(); remote.hunts.r1 = {id: "r1", name: "From the other device", url: "https://www.kupujemprodajem.com/a", u: 5};
    const c = fakeCloud(s, remote); let open; c.gate = new Promise(r => { open = r; });
    UI.addHuntFor("First", "https://www.kupujemprodajem.com/first?x=1");
    const running = UI.sync();
    await until(() => c.patches === 1);
    const during = env.run(s, "(()=>{const H=window.PN_RADAR_UI.hunt();H.hunts.mid={id:'mid',name:'Saved during upload',url:'https://www.kupujemprodajem.com/mid',u:Date.now()};H.prices['gpu:mid']={v:77,u:Date.now()};return true})()");
    open(); await running; c.gate = null;
    const H = UI.hunt();
    t("an edit made while a sync is uploading survives it", during && H.hunts.mid && H.prices["gpu:mid"] && H.prices["gpu:mid"].v === 77, Object.keys(H.hunts).join());
    t("the other device's records still arrive", !!H.hunts.r1);
    await UI.sync();
    t("the edit made during the upload reaches the cloud on the next sync", !!c.row.ledger.hunts.mid);
    const p = c.patches; await UI.sync();
    t("a sync with nothing new writes nothing", c.patches === p);
  }
  {
    const c = fakeCloud(s, E.emptyHunt()); c.conflict = true;
    await UI.sync();
    t("a sync that never got through is not reported as synced", c.patches === 3 && UI.cloud.state === "err", UI.cloud.state);
    c.conflict = false; await UI.sync();
    t("the next successful sync clears the problem", UI.cloud.state === "ok" && !!c.row.ledger.hunts.mid);
  }
  {
    const c = fakeCloud(s, E.emptyHunt()); let open; c.gate = new Promise(r => { open = r; });
    const timers = []; const real = s.setTimeout; s.setTimeout = s.window.setTimeout = (f, ms) => { timers.push([f, ms]); return timers.length; };
    const running = UI.sync(); await until(() => c.patches === 1);
    await UI.sync(); const queued = timers.length; open(); await running;
    t("a sync asked for while one is running is run afterwards, not dropped", timers.length > queued, timers.length + " after " + queued);
    s.setTimeout = s.window.setTimeout = real;
  }

  const failed = out.filter(r => !r[1]);
  out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0] + (!r[1] && r[2] != null ? "  (" + r[2] + ")" : "")));
  console.log("\nRADAR RELIABILITY: " + (out.length - failed.length) + "/" + out.length + " passed");
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

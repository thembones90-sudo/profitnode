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
  const catalog = env.run(s, "HardwareCatalog");
  const ask = (title, price, settings, city) => E.sweep({text: title + "\n" + (city || "Novi Sad") + "\nOpis...\n" + price + "\n10\n2\npre 2 dana"}, {catalog, profitSettings: settings}).results[0];

  const CARDS = ["RX 570 8GB", "RX 5700 XT 8GB", "RX 6600 8GB", "RX 6700 XT 12GB", "RTX 3070 8GB", "GTX 1660 SUPER 6GB", "GTX 1060 6GB"];
  const SETTINGS = [undefined, {resalePct: 90, costRsd: 500}, {resalePct: 80, costRsd: 1500}, {resalePct: 100, costRsd: 0}];
  const bad = [];let offers = 0;
  CARDS.forEach(c => SETTINGS.forEach(set => ["Novi Sad", "Beograd"].forEach(city => {
    const base = ask(c, "100 €", set, city), r = ask(c, Math.round(base.marketRsd / E.fx * 1.05) + " €", set, city);
    if (!r.offer) return; offers++;
    [r.offer.maxRsd, r.offer.attractiveRsd].forEach(p => { const pr = E.profitOf(Object.assign({}, r, {priceRsd: p}), set); if (!(pr >= E.PROFIT_FLOORS_EUR.A * E.fx - 1)) bad.push([c, city, set, p, pr]); });
    if (r.offer.attractiveRsd > r.offer.maxRsd) bad.push([c, "attractive above max"]);
  })));
  t("every suggested offer keeps at least the grade A profit floor after resale %, deal cost and postage", offers > 30 && !bad.length, offers + " offers, bad " + JSON.stringify(bad.slice(0, 4)));
  t("a listing is not called already attractive when asking leaves no profit", (() => { const r = ask("GTX 1060 6GB", "40 €", {resalePct: 70, costRsd: 1500}); return E.profitOf(r, {resalePct: 70, costRsd: 1500}) < 0 && !(r.offer && r.offer.alreadyAttractive); })());
  t("no offer is suggested when no price can leave the floor", !ask("GT 730 2GB GDDR5", "10 €", {resalePct: 60, costRsd: 3000}).offer);

  {
    const act = (title, price, extra, settings) => { const r = ask(title, price, settings); Object.assign(r, extra || {}); return E.decide(r, settings); };
    const clean = act("RX 6600 8GB", "110 €");
    t("profit at asking with nothing to clear up says message now", clean.action === "MESSAGE" && clean.profitRsd >= 15 * E.fx, JSON.stringify(clean));
    t("the same deal with a risk says check first and names it", (() => { const r = ask("RX 6600 8GB", "110 €"); r.flags = r.flags.concat("POSSIBLY_SOLD"); const d = E.decide(r); return d.action === "CHECK" && d.checks[0] === "POSSIBLY_SOLD"; })());
    const offer = ask("RX 6600 8GB", "170 €"), od = E.decide(offer);
    t("a price a realistic offer can fix says make an offer, at a price that keeps the floor", od.action === "OFFER" && od.discount <= 0.25 && E.profitOf(Object.assign({}, offer, {priceRsd: od.offerRsd})) >= 15 * E.fx - 1, JSON.stringify(od));
    t("no offer is suggested when the seller says the price is firm", (() => { const r = Object.assign({}, offer, {flags: offer.flags.concat("PRICE_FIRM")}); const d = E.decide(r); return d.action === "SKIP" && d.firm; })());
    t("a loss that only an unrealistic offer would fix is skipped", act("GTX 1060 6GB", "62 €").action === "SKIP");
    t("ads RADAR cannot grade need a look and junk is skipped", E.decide({grade: "UNRATED", flags: []}).action === "LOOK" && E.decide({grade: "JUNK", flags: [], marketRsd: 10000, priceRsd: 100}).action === "SKIP");
    t("the owner's profit settings change the action", act("RX 6600 8GB", "140 €").action === "MESSAGE" && act("RX 6600 8GB", "140 €", null, {resalePct: 75, costRsd: 1500}).action !== "MESSAGE");
    const S = E.priceStance;
    t("firm prices are read", ["Cena je fiksna", "cena fiksna, bez zamene", "130 € fiksno", "Bez cenkanja", "Poslednja cena 100e"].every(x => S(x) === "PRICE_FIRM"));
    t("negotiable prices are read, including a denied fixed price", ["Cena nije fiksna", "Moguć dogovor", "moguća manja korekcija cene", "cena po dogovoru"].every(x => S(x) === "PRICE_OPEN"));
    t("pickup arrangements and urgency say nothing about the price", ["Moguć dogovor oko preuzimanja", "HITNO! GeForce 310", "Ispravna kartica"].every(x => S(x) === null));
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

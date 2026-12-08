"use strict";
/* BLOODWORKS RADAR on real searches: every ad of the owner's graphics card, processor, power supply and drive searches (December 2026) must
   still be read, valued and sorted the way it was last approved. A new rule that changes any of them shows up here by name.
   If a change is right, look at each line, then run: node radarrealtest.js --approve
   radar_real_ads.json is test-only: ad numbers are made up, phone numbers, links and e-mail addresses are removed. */
const fs = require("fs");
const path = require("path");
const J = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), "utf8"));
const FILE = path.join(__dirname, "radar_real_ads.json");
const hardware = J("profitnode_hardware_ratings_v1.json"), gpuMaster = J("profitnode_gpu_master_registry_v4.json"), motherboards = J("profitnode_motherboard_catalog_v1.json");
const TIERS = ["POOR", "COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "ARTIFACT"];
const GM = [5, 10, 24, 44, 69, 94, 100], CM = [29, 44, 59, 74, 87, 96, 100];
const tn = (s, m) => TIERS[m.findIndex(x => s <= x)];
const catalog = {
  cpus: hardware.cpus.map(c => Object.assign({}, c, {pn_tier: tn(c.overall, CM)})),
  gpus: gpuMaster.entries.map(g => Object.assign({}, g, {overall: g.score, pn_score: g.score, pn_tier: tn(g.score, GM)})),
  boards: motherboards.boards,
  storage: J("profitnode_storage_catalog_v1.json").entries.concat(J("profitnode_nvme_registry_v1.json").models)
};
const E = require("./radar_engine_v1.js");
const data = J("radar_real_ads.json"), approve = process.argv.includes("--approve");

let total = 0;
const changed = [];
data.searches.forEach((s, si) => {
  const ads = s.ads.map((a, i) => { const id = String(190000000 + si * 1000 + i); return {id, url: "https://www.kupujemprodajem.com/kompjuteri-desktop/" + s.section + "/x/oglas/" + id, title: a.title, desc: a.desc, priceRaw: a.price, location: a.city, age: "danas"}; });
  const out = E.analyze(ads, {catalog, gpuRules: J("profitnode_gpu_aliases_v4.json"), now: data.now}), by = {};
  out.results.forEach(r => { by[r.id] = [E.decide(r).action, r.grade, r.hardwareName, r.marketRsd == null ? "no value" : Math.round(r.marketRsd / E.fx) + " €"].join(" | "); });
  out.excluded.forEach(r => { by[r.id] = "EXCLUDED | " + r.excluded; });
  s.ads.forEach((a, i) => {
    total++;
    const got = by[ads[i].id] || "MISSING";
    if (got !== a.want) changed.push(s.name + ": " + a.title + " (" + a.price + ")\n    was " + a.want + "\n    now " + got);
    if (approve) a.want = got;
  });
});
if (approve) {
  fs.writeFileSync(FILE, "{\"now\":" + JSON.stringify(data.now) + ",\"searches\":[\n" + data.searches.map(s => "{\"name\":" + JSON.stringify(s.name) + ",\"section\":" + JSON.stringify(s.section) + ",\"ads\":[\n" + s.ads.map(a => JSON.stringify(a)).join(",\n") + "\n]}").join(",\n") + "\n]}\n");
  console.log("Approved " + changed.length + " changes in " + total + " real ads.");
} else {
  changed.forEach(c => console.log("CHANGED " + c));
  const ok = !changed.length && total >= 340;
  console.log((ok ? "PASS" : "FAIL") + " RADAR real ads: " + (total - changed.length) + "/" + total + " as approved");
  process.exit(ok ? 0 : 1);
}

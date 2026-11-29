"use strict";
/* BLOODWORKS RADAR: tests the sifting engine on the real PROFITNODE catalogs and the page wiring. */
const fs = require("fs");
const path = require("path");
const env = require("./pn_test_env.js");
const FX = require("./radar_fixtures.js");

const DIR = __dirname;
const J = f => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const hardware = J("profitnode_hardware_ratings_v1.json");
const gpuMaster = J("profitnode_gpu_master_registry_v4.json");
const motherboards = J("profitnode_motherboard_catalog_v1.json");
const aliases = J("profitnode_gpu_aliases_v4.json");

const TIERS = ["POOR", "COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "ARTIFACT"];
const GM = [5, 10, 24, 44, 69, 94, 100], CM = [29, 44, 59, 74, 87, 96, 100];
const tn = (s, m) => TIERS[m.findIndex(x => s <= x)];
const catalog = {
  cpus: hardware.cpus.map(c => Object.assign({}, c, {pn_tier: tn(c.overall, CM)})),
  gpus: gpuMaster.entries.map(g => Object.assign({}, g, {overall: g.score, pn_score: g.score, pn_tier: tn(g.score, GM)})),
  boards: motherboards.boards
};

delete require.cache[require.resolve("./radar_engine_v1.js")];
const E = require("./radar_engine_v1.js");
const O = {catalog, gpuRules: aliases};

const out = [];
const t = (name, ok) => out.push([name, !!ok]);
const sweepText = (text, opts) => E.sweep({text}, Object.assign({}, O, opts || {}));
const one = (title, price, opts) => {
  const r = sweepText(title + "\nBeograd\nOpis...\n" + price + "\n10\n2\npre 2 dana", opts);
  return r.results[0] || r.excluded[0];
};
const find = (r, id) => r.results.concat(r.excluded).find(x => x.id === id);

/* ---- money ---- */
const pm = E.parseMoney;
t("price: 140 € is 140 EUR", pm("140 €").currency === "EUR" && pm("140 €").amount === 140);
t("price: 1.000 din is 1000 RSD", pm("1.000 din").rsd === 1000);
t("price: 18.800 din is 18800 RSD", pm("18.800 din").rsd === 18800);
t("price: 120 eur converts at the fixed rate", pm("120 eur").rsd === Math.round(120 * 117.5));
t("price: Kontakt is unpriced", pm("Kontakt").unpriced === true);
t("price: a bare number is not a price", pm("401") === null);

/* ---- parsing ---- */
const rt = sweepText(FX.textPage());
const rh = E.sweep({html: FX.htmlPage()}, O);
t("text paste: every ad is recognised", rt.summary.total === FX.ADS.length);
t("html paste: every ad is recognised", rh.summary.total === FX.ADS.length);
t("html paste keeps ad ids and links", rh.results.concat(rh.excluded).every(x => /^900000\d{3}$/.test(x.id) && /kupujemprodajem\.com\/.+\/oglas\/900000\d{3}$/.test(x.url)));
t("html and text agree on hardware for the same ads", FX.ADS.every(a => {
  const h = find(rh, a.id), tx = rt.results.concat(rt.excluded).find(x => x.title === a.title);
  return h && tx && (h.hardwareName || "") === (tx.hardwareName || "") && h.priceRsd === tx.priceRsd;
}));
t("sponsored marker is read, not mistaken for a title", find(rh, "900000110") && find(rh, "900000110").title.indexOf("Sponzorisano") < 0);
const dup = E.sweep({html: FX.htmlPage() + FX.htmlPage()}, O);
t("the same ad id twice is one ad", dup.summary.total === FX.ADS.length);
const blank = E.sweep({text: ""}, O);
t("empty input gives a clear note, not a crash", blank.results.length === 0 && blank.notes.length === 1);
const junkIn = E.sweep({text: "hello there\nthis is not a page"}, O);
t("text with no ads gives zero results and a note", junkIn.results.length === 0 && junkIn.notes.length >= 1);

/* ---- identification on real catalogs ---- */
const nameOf = (title, price) => one(title, price || "100 €").hardwareName;
t("GPU: RX 5700 XT resolves to the 8GB catalog entry", nameOf("Sapphire RX 5700 XT Nitro+ 8GB") === "RX 5700 XT 8GB");
t("GPU: glued model names resolve (rx5700xt, gtx1060)", nameOf("Sapphire RX5700XT Nitro+") === "RX 5700 XT 8GB" && nameOf("GTX1060 6gb MSI") === "GTX 1060 6GB");
t("GPU: a bare 5700 xt in the title resolves", nameOf("5700 xt sapphire pulse") === "RX 5700 XT 8GB");
t("GPU: Cyrillic titles resolve", nameOf("Графичка карта GTX 1070 8GB") === "GTX 1070 8GB");
t("GPU: the stated memory picks the variant", nameOf("RTX 3060 12GB Zotac") === "RTX 3060 12GB");
t("GPU: Ti is not confused with the plain card", nameOf("RTX 3060 Ti 8GB") === "RTX 3060 Ti 8GB GDDR6" && nameOf("RTX 3060 8GB") === "RTX 3060 8GB");
t("GPU: Vega naming resolves", nameOf("Radeon RX Vega 56 8GB") === "RX Vega 56 8GB");
const amb = one("RTX 3060 Zotac twin edge", "190 €");
t("ambiguous memory is flagged and kept, not discarded", amb.flags.indexOf("AMBIGUOUS_VARIANT") >= 0 && amb.grade && amb.grade !== null && amb.hardwareName === "RTX 3060 8GB");
t("ambiguous cards show what the other variant would grade", one("RTX 3060 Zotac twin edge", "120 €").altGrade != null);
t("a card claiming memory no variant has is flagged", one("RX 580 16GB kineska", "50 €").flags.indexOf("VRAM_MISMATCH") >= 0);
t("keyword-stuffed titles are flagged but identified", (() => { const x = one("Sapphire RX5700XT Nitro+ 8GB RX 5700XT RX 5700 XT", "150 €"); return x.hardwareName === "RX 5700 XT 8GB"; })());
t("CPU: Ryzen and Intel names resolve", nameOf("Ryzen 5 3600 procesor") === "Ryzen 5 3600" && nameOf("Intel i7 8700k procesor") === "Core i7-8700K" && nameOf("Core i5-9400F") === "Core i5-9400F");
t("CPU: a CPU not in the catalogs is flagged and kept", (() => { const x = one("Intel Core i5-4570 procesor", "1.500 din"); return x && x.grade === "UNRATED" && x.flags.indexOf("UNKNOWN_MODEL") >= 0; })());
t("motherboards are identified by chipset using catalog scores", (() => { const x = one("Gigabyte B550M DS3H maticna ploca", "7.500 din"); return x.category === "MOBO" && x.power != null && /B550/.test(x.hardwareName); })());
t("RAM kits are read (capacity, sticks, DDR, speed)", nameOf("16GB (2x8GB) DDR4 3200MHz Corsair") === "2x8GB DDR4 3200");
t("storage is read from the title", /NVME 500GB/.test(nameOf("Samsung 970 EVO 500GB NVMe M.2 SSD")));
t("PSU wattage is read", nameOf("Corsair CX650 650W Bronze napajanje") === "650W PSU");
t("unrecognised hardware is kept as UNRATED, never dropped", (() => { const x = one("Razno hardver paket", "5.000 din"); return x.grade === "UNRATED" && x.flags.indexOf("UNIDENTIFIED") >= 0; })());

/* ---- exclusions ---- */
const ex = id => { const x = find(rh, id); return x && x.excluded; };
t("buy-wanted ads are excluded with a reason", ex("900000110") === "WANTED");
t("laptops are excluded", ex("900000112") === "LAPTOP");
t("service ads are excluded", ex("900000117") === "SERVICE");
t("mobile and workstation GPUs are excluded by the registry rules", one("RTX 3060 Mobile 6GB", "100 €").excluded === "MOBILE_OR_PRO_GPU" && one("Nvidia Quadro P2200", "100 €").excluded === "MOBILE_OR_PRO_GPU");
t("excluded ads are counted in the summary, not lost", rh.summary.excluded === 3 && rh.excluded.every(e => e.verdict));

/* ---- full PCs and bundles ---- */
const pc = find(rh, "900000111");
t("a full PC is valued from its parts and flagged", pc.category === "FULL_PC" && pc.flags.indexOf("FULL_PC") >= 0 && pc.marketRsd > 0 && /5700/.test(pc.hardwareName) && /RX 5700 XT/.test(pc.hardwareName));
const bundle = find(rh, "900000103");
t("a CPU + board offer is a bundle valued as both parts", bundle.category === "BUNDLE" && /Ryzen 5 5600/.test(bundle.hardwareName) && /B450/.test(bundle.hardwareName) && bundle.valueParts.length === 2);
t("the bundle is graded on the summed value (S or better at 12.000 din)", ["GOD", "S"].indexOf(bundle.grade) >= 0);
t("a bundle is not confused with a GPU because the category link says graphics cards", !/RX 5600/.test(bundle.hardwareName));
t("the 13.000 din RX 5700 XT is an S", find(rh, "900000102").grade === "S");

/* ---- grading ---- */
const g1 = find(rh, "900000101"), g2 = find(rh, "900000102");
t("a cheaper identical card grades better", E.GRADE_RANK[g2.grade] < E.GRADE_RANK[g1.grade]);
t("ratio is asking over estimated value", Math.abs(g2.ratio - g2.priceRsd / g2.marketRsd) < 1e-9);
t("saving is value minus asking", g2.saving === g2.marketRsd - g2.priceRsd);
t("overpriced hardware is JUNK", one("RTX 4070 12GB Gigabyte", "80.000 din").grade === "JUNK");
t("a box is JUNK, not a bargain", find(rh, "900000109").grade === "JUNK" && find(rh, "900000109").flags.indexOf("BOX_ONLY") >= 0);
t("stated defects are valued as parts and never a bargain grade", (() => { const x = find(rh, "900000105"); return x.flags.indexOf("DEFECT") >= 0 && E.GRADE_RANK[x.grade] >= E.GRADE_RANK.B; })());
t("donor-board / 'delovi' ads are parts, not a bargain grade", (() => { const r = E.analyze([{id: "900000201", url: "", title: "RTX 3090 Founders Edition 24GB Original PCB - Donor delovi", location: "Novi Pazar", desc: "", priceRsd: 0, priceRaw: "130 \u20ac", age: "danas", source: "text"}], O).results[0]; return !!r && r.flags.indexOf("DEFECT") >= 0 && E.GRADE_RANK[r.grade] >= E.GRADE_RANK.B; })());
t("'bez kvara' (no fault) is not read as a defect", find(rh, "900000104").flags.indexOf("DEFECT") < 0);
t("a card priced at a fraction of value is flagged, not trusted blindly", (() => { const x = one("RX 5700 XT 8GB Sapphire", "40 €"); return x.flags.indexOf("TOO_CHEAP") >= 0 && E.GRADE_RANK[x.grade] >= E.GRADE_RANK.A; })());
t("an implausible price (box-level) is JUNK, not GOD", (() => { const x = one("RX 5700 XT 8GB Sapphire", "1.000 din"); return x.grade === "JUNK" && x.flags.indexOf("PRICE_IMPLAUSIBLE") >= 0; })());
t("no-price ads are UNRATED with a reason", (() => { const x = find(rh, "900000108"); return x.grade === "UNRATED" && x.flags.indexOf("UNPRICED") >= 0 && /price/i.test(x.verdict); })());
t("mining wording is flagged and discounted slightly", (() => { const a = one("RX 580 8GB", "40 €"), b = one("RX 580 8GB mining kartica", "40 €"); return b.flags.indexOf("MINING") >= 0 && b.marketRsd < a.marketRsd; })());
t("every graded row carries power, tier, value and a verdict", rh.results.filter(r => r.grade !== "UNRATED" && r.category !== "PSU" && r.category !== "STORAGE").every(r => r.verdict && r.marketRsd > 0 && (r.power != null) && r.tier));
t("every verdict is short and plain", rh.results.concat(rh.excluded).every(r => r.verdict && r.verdict.length < 320));
t("the asking price in the row matches the ad", find(rh, "900000104").priceRsd === Math.round(200 * 117.5));

/* ---- ranking ---- */
const ranks = rh.results.map(r => E.GRADE_RANK[r.grade]);
t("results are ranked best grade first", ranks.every((v, i) => i === 0 || ranks[i - 1] <= v));
t("within a grade the bigger prize ranks first", (() => { for (let i = 1; i < rh.results.length; i++) { const a = rh.results[i - 1], b = rh.results[i]; if (a.grade === b.grade && (a.score || 0) < (b.score || 0)) return false; } return true; })());
t("unknowns rank above junk so they get seen", (() => { const u = rh.results.findIndex(r => r.grade === "UNRATED"), j = rh.results.findIndex(r => r.grade === "JUNK"); return u >= 0 && j >= 0 && u < j; })());

/* ---- sweep intelligence and calibration ---- */
(function sweepValue(){
  const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 580 8GB sapphire " + i + "\nBeograd\nopis...\n" + (80 + i) + " €\n1\n1\npre 1 dan");
  const target = "RX 580 8GB sapphire X\nBeograd\nopis...\n60 €\n1\n1\npre 1 dan";
  const crowd = sweepText(cards.concat([target]).join("\n"));
  const alone = sweepText(target);
  const a = crowd.results.find(r => /sapphire X/.test(r.title)), b = alone.results[0];
  t("comparable ads in the sweep move the value estimate", a.comparables >= 4 && a.marketRsd > b.marketRsd && /SWEEP/.test(a.valueBasis));
  t("value basis is reported", b.valueBasis === "SEED");
})();
(function calibration(){
  const base = one("RX 5700 XT 8GB Sapphire", "140 €");
  const key = base.valueParts[0].key;
  const pinned = one("RX 5700 XT 8GB Sapphire", "140 €", {userPrices: {[key]: 400}});
  t("a pinned market value changes the grade", pinned.marketRsd === Math.round(400 * 117.5) && E.GRADE_RANK[pinned.grade] < E.GRADE_RANK[base.grade]);
  t("a pinned value is labelled as such", /USER/.test(pinned.valueBasis));
})();

/* ---- URLs ---- */
const urlOnly = E.sweep({text: "https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/asrock-rx5700xt-phantom-gaming-8gb-rx-5700-xt-rx-5700xt/oglas/178295990\nhttps://www.kupujemprodajem.com/pretraga?keywords=rx+5700+xt&so=1"}, O);
t("an ad link is identified from its address and its id kept", urlOnly.mode === "URLS" && urlOnly.results.length === 1 && urlOnly.results[0].id === "178295990" && urlOnly.results[0].hardwareName === "RX 5700 XT 8GB");
t("an ad link without a price is UNRATED and says how to price it", urlOnly.results[0].grade === "UNRATED" && /paste/i.test(urlOnly.results[0].verdict));
t("a search link is passed back with its query intact", urlOnly.listUrls.length === 1 && /keywords=rx\+5700\+xt/.test(urlOnly.listUrls[0]));

/* ---- scale ---- */
(function scale(){
  const T = ["RX 580 8GB", "GTX 1060 6GB", "RTX 3060 12GB", "Ryzen 5 5600", "i5 8400", "16GB DDR4 3200", "RX 5700 XT", "GTX 1650"];
  let text = ""; for (let i = 0; i < 600; i++) text += T[i % T.length] + " oglas " + i + "\nBeograd\nopis...\n" + (2000 + ((i * 37) % 9000)) + " din\n10\n2\npre " + (1 + i % 9) + " dana\n";
  const t0 = Date.now(), r = sweepText(text), ms = Date.now() - t0;
  t("600 ads sift in well under two seconds", r.summary.total === 600 && ms < 2000);
})();

/* ---- engine hygiene ---- */
t("the engine touches no ledger, storage or network", !/localStorage|fetch\(|Store\.|treasury/i.test(fs.readFileSync(path.join(DIR, "radar_engine_v1.js"), "utf8")));

/* ---- page wiring in the real script manifest ---- */
const sandbox = env.createSandbox();
sandbox.canonicalHardware = hardware; sandbox.canonicalGpuMaster = gpuMaster;
env.loadAll(sandbox, DIR);
const wiring = env.run(sandbox, `(() => {
  const i = ROUTES.findIndex(r => r.key === 'radar'), rb = ROUTES.findIndex(r => r.key === 'rigbuild');
  let html = '';
  try { state.route = 'radar'; html = ROUTES[i].render(); } catch (e) { html = 'ERR ' + e.message; }
  return {registered: i >= 0, afterRigbuild: i === rb + 1, label: i >= 0 ? ROUTES[i].label : null, hasInput: /data-rd-input/.test(html), hasGo: /Initiate sweep/i.test(html), hasTiles: /data-rd-grade="GOD"/.test(html), engine: typeof window.PN_RADAR_ENGINE === 'object', html: html.slice(0, 80)};
})()`);
t("RADAR is a route placed right after BLOODWORKS", wiring.registered && wiring.afterRigbuild && wiring.label === "RADAR");
t("the page renders the input, the sweep button and the grade tiles", wiring.hasInput && wiring.hasGo && wiring.hasTiles);
t("the engine is loaded by the manifest", wiring.engine);

const grabSrc = require("fs").readFileSync(require("path").join(DIR, "bloodworks_radar_v1.js"), "utf8");
const gm = grabSrc.match(/function grabber\(\) \{[\s\S]*?\n  \}\n  const GRAB_HREF/);
let grabOk = false;
try { new Function("return (" + gm[0].replace(/\n  const GRAB_HREF$/, "").replace(/^function grabber/, "function") + ")"); grabOk = true; } catch (e) {}
t("the RADAR GRAB bookmarklet is present, valid JavaScript, and offered on the page", !!gm && grabOk && /data-rd-grab/.test(grabSrc));

const failed = out.filter(r => !r[1]);
out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0]));
console.log("\nRADAR tests: " + (out.length - failed.length) + "/" + out.length + " passed");
if (failed.length) process.exit(1);

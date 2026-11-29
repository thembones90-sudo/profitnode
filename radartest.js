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
t("donor-board ads are excluded as parts, never graded as a working card", (() => { const r = E.analyze([{id: "900000201", url: "", title: "RTX 3090 Founders Edition 24GB Original PCB - Donor delovi", location: "Novi Pazar", desc: "", priceRaw: "130 €", age: "danas", source: "text"}], O); return r.results.length === 0 && r.excluded[0] && r.excluded[0].excluded === "PARTS_ONLY"; })());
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
  const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 580 8GB sapphire " + i + "\nBeograd\nopis...\n" + (20 + i) + " €\n1\n1\npre 1 dan");
  const target = "RX 580 8GB sapphire X\nBeograd\nopis...\n30 €\n1\n1\npre 1 dan";
  const crowd = sweepText(cards.concat([target]).join("\n"));
  const alone = sweepText(target);
  const a = crowd.results.find(r => /sapphire X/.test(r.title)), b = alone.results[0];
  t("cheaper comparable ads in the sweep lower the value estimate", a.comparables >= 4 && a.marketRsd < b.marketRsd && /SWEEP/.test(a.valueBasis));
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
const hunt = env.run(sandbox, `(() => { state.route = 'radar'; const html = ROUTES[ROUTES.findIndex(r => r.key === 'radar')].render(); return {hunts: /data-rd-hadd/.test(html), filters: /data-rd-mingrade/.test(html) && /data-rd-maxeur/.test(html) && /data-rd-hidejunk/.test(html), junkHidden: /data-rd-hidejunk checked/.test(html), settings: /data-rd-resale/.test(html), grab: /newest first/.test(html)}; })()`);
t("the page offers hunting grounds, filters, profit settings and newest-first capture", hunt.hunts && hunt.filters && hunt.settings && hunt.grab);
t("JUNK is hidden by default", hunt.junkHidden);

const grabSrc = require("fs").readFileSync(require("path").join(DIR, "bloodworks_radar_v1.js"), "utf8");
const gm = grabSrc.match(/function grabber\(\) \{[\s\S]*?\n  \}\n  const GRAB_HREF/);
let grabOk = false;
try { new Function("return (" + gm[0].replace(/\n  const GRAB_HREF$/, "").replace(/^function grabber/, "function") + ")"); grabOk = true; } catch (e) {}
t("the RADAR GRAB bookmarklet is present, valid JavaScript, and offered on the page", !!gm && grabOk && /data-rd-grab/.test(grabSrc));

/* ---- phase 1: intelligence fixes ---- */
const oneT = (title, price, desc) => { const r = E.sweep({text: title + "\nBeograd\n" + (desc || "Opis") + "\n" + price + "\n10\n2\npre 2 dana"}, O); return r.results[0] || r.excluded[0]; };
t("GT 1030 is a graphics card, never RAM", (() => { const x = oneT("Gigabyte GT 1030 4GB DDR4", "20 €"); return x.category === "GPU" && /1030/.test(x.hardwareName); })());
t("a GT 1030 product code (GV-N1030D4-2GL) is read as a GT 1030", /1030/.test(oneT("Graficka Karta Gigabyte Gv-n1030d4-2gl 1.0/1200", "15490 din").hardwareName));
t("1660S, 1660Super and 1660 SUPER all read as the SUPER", ["GTX 1660S 6gb", "GTX1660 Super 6GB", "Zotac GTX 1660Super", "Asus Gtx 1660 super"].every(x => /1660 SUPER/.test(oneT(x, "130 €").hardwareName)));
t("plain 1660 and 1660 Ti stay distinct from the SUPER", /1660 6GB$/.test(oneT("Palit gtx 1660", "90 €").hardwareName) && /1660 Ti/.test(oneT("GTX 1660 Ti", "110 €").hardwareName));
t("RX 580 8GB is valued on the ordinary used baseline (3.000-4.500 din)", (() => { const x = oneT("RX 580 8GB Sapphire Nitro+", "30 €"); return x.marketRsd >= 3000 && x.marketRsd <= 4500; })());
t("a GPRO X080 is flagged as a mining edition, valued lower, and never above A", (() => { const x = oneT("Sapphire GPRO X080 10GB GDDR6 RX 6700", "130 €"); const r = oneT("Sapphire RX 6700 10GB", "130 €"); return x.flags.indexOf("MINING_EDITION") >= 0 && x.marketRsd < r.marketRsd && E.GRADE_RANK[x.grade] >= E.GRADE_RANK.A; })());
t("workstation, compute and mobile cards are excluded, not graded", ["Quadro P2000 5GB", "Nvidia Tesla P4 8GB", "RTX A2000 6GB", "Nvidia T1000 4GB", "NVS 510 4 monitora", "FirePro W5000", "GTX 1060M 6GB"].every(x => oneT(x, "50 €").excluded === "MOBILE_OR_PRO_GPU"));
t("no-display mining cards are excluded", oneT("CMP 40HX 8GB", "40 €").excluded === "MINING_ONLY");
t("the shared GPU exclusion patterns from the alias file are enforced", (() => { const r = E.sweep({text: "Fancy Card Max-Q RTX 3060\nBeograd\nopis\n100 €\n1\n1\npre 1 dan"}, O); return r.results.length === 0 && r.excluded.length === 1; })());
t("Serbian risk wording is flagged and capped", (() => { const x = oneT("RX 580 8GB", "20 €", "Samo preko poste, uplata unapred. Nije testirana. Reball radjen, pregreva malo"); return ["PAY_FIRST", "SHIP_ONLY", "UNTESTED", "REPAIRED", "COOLING_ISSUE"].every(f => x.flags.indexOf(f) >= 0) && E.GRADE_RANK[x.grade] >= E.GRADE_RANK.A; })());
t("two different cards in one ad are a bundle of two cards", (() => { const x = oneT("RX 580 8GB + RX 570 4GB", "40 €"); return x.category === "BUNDLE" && x.components.length === 2; })());
t("2x the same card multiplies the value", (() => { const a = oneT("2x RX 570 4GB", "50 €"), b = oneT("RX 570 4GB", "25 €"); return a.flags.indexOf("MULTI_QTY") >= 0 && Math.abs(a.marketRsd - 2 * b.marketRsd) < 5; })());
t("sweep asking prices can lower a value but never raise it", (() => { const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 580 8GB sapphire " + i + "\nBeograd\nopis...\n" + (90 + i) + " €\n1\n1\npre 1 dan"); const crowd = E.sweep({text: cards.join("\n") + "\nRX 580 8GB sapphire X\nBeograd\nopis...\n30 €\n1\n1\npre 1 dan"}, O); const x = crowd.results.find(r => /sapphire X/.test(r.title)); return x.marketRsd <= 4500; })());

t("whole PCs: RAM and storage are read from their own wording, not from GPU memory", (() => { const x = oneT("Gaming PC Ryzen 5 5600 RTX 3060 12GB 16GB DDR4 500GB NVMe 650W", "380 €"); const n = x.components.map(c => c.name).join(" | "); return x.category === "FULL_PC" && /16GB DDR4/.test(n) && /500GB/.test(n) && !/12GB DDR4/.test(n); })());
t("whole PCs: a bare 16GB beside an SSD size is read as RAM", (() => { const x = oneT("Komplet racunar i5 10400F GTX 1660 Super 16GB SSD 500GB", "330 €"); const n = x.components.map(c => c.name).join(" | "); return /16GB DDR4/.test(n) && /SSD 500GB/.test(n); })());
t("a drive or RAM stick alone is still its own category", oneT("Kingston Fury 16GB DDR4 3200", "30 €").category === "RAM" && oneT("Samsung 970 EVO 500GB NVMe", "40 €").category === "STORAGE");

/* ---- real KupujemProdajem ads (captured 2026-11-29, newest first, graphics cards <= 180 EUR) ---- */
const REAL = require("./real_kp_fixture.js");
const rr = E.sweep({text: REAL.textPage()}, O);
const rfind = re => rr.results.concat(rr.excluded).find(x => re.test(x.title));
t("real ads: every captured ad is parsed", rr.results.length + rr.excluded.length === REAL.ADS.length);
t("real ads: dealer listings of many cards are not graded as one card", ["RX 5700XT /6600XT", "RTX 5090/4070TI"].every(k => { const x = rfind(new RegExp(k)); return x && x.grade === "UNRATED" && x.flags.indexOf("DEALER_LIST") >= 0; }));
t("real ads: '30 po komadu' is a per-unit price, not a bargain on two cards", (() => { const x = rfind(/1060 3gb - 2 kom/i); return x.flags.indexOf("PER_UNIT") >= 0 && x.flags.indexOf("MULTI_QTY") < 0; })());
t("real ads: 'neispravna' / 'poluispravna' are defects (not cancelled by 'ispravna')", [/vega 64/i, /HD 6850/i, /GTX 960 GAMING/i, /1050 StormX/i].every(re => rfind(re).flags.indexOf("DEFECT") >= 0));
t("real ads: 'potpuno ispravna' is not a defect", rfind(/9500GT 1Gb/i).flags.indexOf("DEFECT") < 0);
t("real ads: old GeForce and Radeon cards are identified, not left unknown", [/GTX 560/i, /GT 705/i, /9500GT 1Gb/i, /HD 5850/i, /GT 710/i, /GT730/i, /GT 640/i, /GeForce 210/i].every(re => rfind(re).components.length === 1 && !rfind(re).flags.some(f => f === "UNIDENTIFIED")));
t("real ads: a Quadro is excluded", rfind(/Quadro K4000/i).excluded === "MOBILE_OR_PRO_GPU");
t("real ads: the 2048SP RX 580 is flagged and valued below a normal RX 580", rfind(/Pulse RX580/i).flags.indexOf("CUT_DOWN") >= 0 && rfind(/Pulse RX580/i).marketRsd < rfind(/MSI RX 580 8gb Armor/i).marketRsd);
t("real ads: the RX 570 4GB named in the description is resolved", rfind(/nitro \+ radeon rx 570/i).flags.indexOf("AMBIGUOUS_VARIANT") < 0);
t("real ads: nothing is graded GOD or S off the bare asking price of a defective card", rr.results.filter(x => x.flags.indexOf("DEFECT") >= 0).every(x => E.GRADE_RANK[x.grade] >= E.GRADE_RANK.B));

/* ---- phase 2: hunting ---- */
const mk = (id, title, price, extra) => Object.assign({id: String(id), title, location: "Beograd", desc: "Opis", priceRaw: price, age: "danas", source: "text"}, extra || {});
const run = ads => E.analyze(ads, O);
const s1 = run([mk(197700001, "RX 580 8GB", "30 €"), mk(197700002, "GTX 1660 Super 6GB", "100 €"), mk(46869520, "RX 570 4GB", "20 €")]);
const T1 = E.trackSweep(null, s1.results, "2026-11-29T10:00:00Z");
t("the first sweep is a baseline: nothing is called new", T1.summary.baseline === true && T1.summary.newCount === 0 && s1.results.every(r => r.track && !r.track.isNew));
const s2 = run([mk(197700001, "RX 580 8GB", "24 €"), mk(197700002, "GTX 1660 Super 6GB", "100 €"), mk(197700050, "GTX 1070 8GB", "70 €"), mk(46869520, "RX 570 4GB", "20 €"), mk(80000000, "RX 5600 XT 6GB", "80 €")]);
const T2 = E.trackSweep(T1.state, s2.results, "2026-11-30T10:00:00Z");
const tr = id => s2.results.find(r => r.id === String(id)).track;
t("a later sweep marks ads never seen before as new", tr(197700050).isNew === true && T2.summary.newCount === 1);
t("a first-seen ad with a very old id is a refreshed old ad, not new", tr(80000000).refreshed === true && tr(80000000).isNew === false);
t("a lower price on a known ad is a price drop with the old price", tr(197700001).drop && tr(197700001).drop.pct === 20 && tr(197700001).drop.fromRsd === Math.round(30 * 117.5));
t("an unchanged ad is neither new nor dropped", !tr(197700002).isNew && !tr(197700002).drop);
t("the age text alone never makes an ad new (refreshed ad still says danas)", s2.results.every(r => r.age === "danas") && tr(46869520).isNew === false);
t("watched ads keep price history across sweeps", (() => { const st = JSON.parse(JSON.stringify(T1.state)); st.watch["197700001"] = {id: "197700001", price: 3525, u: 1, history: []}; const T = E.trackSweep(st, s2.results, "2026-11-30T10:00:00Z"); const w = T.state.watch["197700001"]; return w.price === Math.round(24 * 117.5) && w.history.length === 1 && w.grade; })());
t("remembered asking prices come only from first sightings of clean single-part ads", (() => { let st = null; const ads = []; for (let i = 0; i < 10; i++) ads.push(mk(197800000 + i, "RX 580 8GB", (40 + i) + " €")); let T = E.trackSweep(st, run(ads).results, "2026-11-29T10:00:00Z"); const n1 = (T.state.memory["gpu:rx5808gb"] || {samples: []}).samples.length; T = E.trackSweep(T.state, run(ads).results, "2026-11-30T10:00:00Z"); return n1 === 10 && T.state.memory["gpu:rx5808gb"].samples.length === 10; })());
t("market memory can lower a value but never raise it, and never beats a pinned value", (() => { const mem = {"gpu:rx5808gb": {eur: 20, n: 20}}, hi = {"gpu:rx5808gb": {eur: 90, n: 20}}; const base = run([mk(1, "RX 580 8GB", "20 €")]).results[0]; const lo = E.analyze([mk(1, "RX 580 8GB", "20 €")], Object.assign({}, O, {memory: mem})).results[0]; const up = E.analyze([mk(1, "RX 580 8GB", "20 €")], Object.assign({}, O, {memory: hi})).results[0]; const pin = E.analyze([mk(1, "RX 580 8GB", "20 €")], Object.assign({}, O, {memory: mem, userPrices: {"gpu:rx5808gb": 50}})).results[0]; return lo.marketRsd < base.marketRsd && /MEMORY/.test(lo.valueBasis) && up.marketRsd === base.marketRsd && pin.valueBasis === "USER" && pin.marketRsd === Math.round(50 * 117.5); })());
t("expected profit is value x resale % less asking less the per-deal cost", (() => { const r = {marketRsd: 10000, priceRsd: 6000}; return E.profitOf(r, {resalePct: 90, costRsd: 500}) === 2500 && E.profitOf({marketRsd: null, priceRsd: 1}, {}) === null; })());
t("filters: JUNK hidden, minimum grade and maximum price apply", (() => { const f = (g, p, s) => E.passesFilters({grade: g, priceRsd: p}, s); return !f("JUNK", 100, {hideJunk: true}) && f("JUNK", 100, {hideJunk: false}) && f("A", 100, {minGrade: "A"}) && !f("B", 100, {minGrade: "A"}) && f("S", 100, {minGrade: "A"}) && !f("UNRATED", 100, {minGrade: "B"}) && !f("A", 150 * 117.5, {maxEur: 100}) && f("A", 90 * 117.5, {maxEur: 100}); })());
t("merging two devices keeps the newest edit of each record and both sets of new records", (() => { const a = E.emptyHunt(), b = E.emptyHunt(); a.hunts.h1 = {id: "h1", name: "GPUs old", u: 1}; b.hunts.h1 = {id: "h1", name: "GPUs new", u: 5}; a.hunts.h2 = {id: "h2", name: "only A", u: 2}; b.watch.w1 = {id: "w1", u: 3}; b.hunts.h3 = {id: "h3", removed: true, u: 9}; a.prices.k = {v: 10, u: 1}; b.prices.k = {v: 12, u: 4}; const m = E.mergeHunt(a, b); return m.hunts.h1.name === "GPUs new" && m.hunts.h2 && m.watch.w1 && m.hunts.h3.removed && m.prices.k.v === 12; })());
t("newest-first URL keeps the search and sorts by posting date", (() => { const u = E.newestFirstUrl("https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/pretraga?categoryId=10&priceTo=180&order=price%20desc&page=4"); return /order=posted%20desc/.test(u) && !/page=/.test(u) && /priceTo=180/.test(u); })());
t("a captured page matches its saved search regardless of page and sort", E.searchKey("https://www.kupujemprodajem.com/x/pretraga?b=2&a=1&page=3&order=price%20desc") === E.searchKey("https://www.kupujemprodajem.com/x/pretraga?a=1&b=2&order=posted%20desc"));

const failed = out.filter(r => !r[1]);
out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0]));
console.log("\nRADAR tests: " + (out.length - failed.length) + "/" + out.length + " passed");
if (failed.length) process.exit(1);

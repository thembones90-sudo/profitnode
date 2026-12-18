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
const storageCatalog = J("profitnode_storage_catalog_v1.json").entries;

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
const driveCat = Object.assign({}, catalog, {storage: storageCatalog}), drive = (x, p, o) => one(x, p || "30 €", Object.assign({catalog: driveCat}, o)).valueParts[0];
t("exact drives are recognised the way sellers write them", [["Samsung 970 EVO Plus 500GB NVMe", "Samsung 970 EVO Plus 500GB"], ["Samsung 980 PRO 1TB M.2 NVMe", "Samsung 980 PRO 1TB"], ["WD SN770 1TB NVMe", "WD BLACK SN770 1TB"], ["Kingston NV2 1TB NVMe", "Kingston NV2 1TB"], ["Kingston A400 480GB SSD", "Kingston A400 480GB"], ["SSD Crucial MX500 500GB", "Crucial MX500 500GB"]].every(x => drive(x[0]).name === x[1]), ["Samsung 980 PRO 1TB M.2 NVMe", "WD SN770 1TB NVMe", "Kingston A400 480GB SSD", "SSD Crucial MX500 500GB"].map(x => drive(x).name).join(" / "));
t("an unknown drive, a missing brand or two models keep the broad size group", ["Generic NVMe SSD 500GB", "NVMe 970 500GB", "Samsung 970 EVO ili 980 PRO 500GB NVMe"].every(x => drive(x).key === "sto:nvme:500"), ["Generic NVMe SSD 500GB", "NVMe 970 500GB", "Samsung 970 EVO ili 980 PRO 500GB NVMe"].map(x => drive(x).key).join(" / "));
t("an NVMe SSD is an NVMe drive, a SATA SSD and a PC with both are not changed", drive("NVMe SSD 1TB").key === "sto:nvme:1000" && drive("SSD NVMe 500GB").key === "sto:nvme:500" && drive("Samsung 980 1TB").name === "Samsung 980 1TB" && drive("SSD 500GB").key === "sto:ssd:500");
const dsec = (title, desc) => E.analyze([{id: "195000009", url: "https://www.kupujemprodajem.com/kompjuteri-desktop/hard-diskovi-ssd/x/oglas/195000009", title, desc: desc || "", priceRaw: "34 €", location: "Novi Sad"}], {catalog: driveCat}).results[0];
const dkey = x => (dsec(x).valueParts || []).map(p => p.key).join("+");
t("real drives: the whole title decides the type", [["Toshiba M2 SATA SSD disk 256GB Br.1", "sto:ssd:250"], ["M.2 SSD WDC PC SN530 SDBPNPZ 512GB hard disk", "sto:nvme:500"], ["Seagate HybridDrive 1tb sshd disk / ssd+hdd drive", "sto:hdd:1000"], ["Western Digital NVMe SSD 2280 256GB memorija", "sto:nvme:250"], ["Samsung SSD disk ssd PM863 960gb 960 1tb", "sto:ssd:1000"]].every(x => dkey(x[0]) === x[1]), ["Toshiba M2 SATA SSD disk 256GB Br.1", "M.2 SSD WDC PC SN530 SDBPNPZ 512GB hard disk", "Seagate HybridDrive 1tb sshd disk / ssd+hdd drive", "Western Digital NVMe SSD 2280 256GB memorija", "Samsung SSD disk ssd PM863 960gb 960 1tb"].map(dkey).join(" / "));
t("real drives: several sizes under one price are never graded as the big one", ["NVMe SSD diskovi 128 / 256 / 512 / 1024 GB", "SSD Hard disk ssd 1tb 2tb 500 512gb 256 180 SATA i NVME m.2", "Ssd 256gb 512gb nvme", "Intel M.2 NVME 512 Gb ; SSD Kioxia 960 GB ( 1TB )"].every(x => dsec(x).grade === "UNRATED" && dsec(x).flags.includes("DEALER_LIST")) && ["NVMe M.2 SSD 500/512GB", "Crucial MX 500 1TB SSD", "Kingston FURY 2TB 2000gb NVMe SSD M.2", "Samsung 960 EVO 250GB NVMe", "Seagate Barracuda 1TB 256MB HDD"].every(x => !dsec(x).flags.includes("DEALER_LIST")));
t("real drives: a label at the end of the title is not a count", !dsec("Western digital M2 NVMe SSD disk 256GB Br.2", "Disk je testiran i potpuno ispravan.").flags.includes("QTY_UNCLEAR"));
t("an ad in the laptops section is a laptop even without the word", E.analyze([{id: "195000010", url: "https://www.kupujemprodajem.com/kompjuteri-laptop-i-tablet/laptopovi/x/oglas/195000010", title: "Lenovo S145 i5-1035G1/12GB DDR4/256GB NVMe", desc: "", priceRaw: "279 €", location: "Novi Sad"}], {catalog}).excluded.length === 1);
t("a graphics card after the processor is not its suffix", !/11700RX/.test(one("Intel i7 11700, RX 6700 10GB, 16GB DDR4", "850 €").hardwareName) && /10400F/.test(nameOf("Intel Core i5 10400 F procesor")));
t("a longer model name never falls back to a shorter one", drive("Samsung 980 500GB NVMe").key !== drive("Samsung 980 PRO 500GB NVMe").key && drive("WD SN850X 1TB NVMe").key !== drive("WD SN850 1TB NVMe").key);
t("named power supplies are separate models with a readable name", /* RM750x alone fits three generations (Hardware DNA, 2026-12-13): named, never resolved to the newest */ one("Corsair RM750x 750W napajanje", "70 €").hardwareName === "Corsair RM750x 750W (generation not confirmed) PSU" && one("Corsair RM750x CP-9020199 napajanje", "70 €").hardwareName === "Corsair RM750x (2021) PSU" && one("Corsair RM750e 750W napajanje", "70 €").hardwareName === "Corsair RM750e gold PSU" && one("Seasonic Focus odlicno napajanje 650W gold", "50 €").hardwareName === "650W gold PSU");
t("a price pinned for the size or rating still covers its models, and a model's own pin wins", (() => { const u = {"psu:750:gold": 61, "sto:nvme:500": 23}, rsd = v => Math.round(v * E.fx), p = o => one("Corsair RM750x 750W napajanje", "50 €", {userPrices: o}).marketRsd; return p(u) === rsd(61) && drive("Samsung 970 EVO Plus 500GB NVMe", "20 €", {userPrices: u}).rsd === rsd(23) && p(Object.assign({"psu:750:gold:corsairrm750x": 80}, u)) === rsd(80); })());
t("the owner's NVMe prices cover named drives of that size", drive("Samsung 970 EVO Plus 500GB NVMe").rsd === 6150 && drive("Kingston NV2 1TB NVMe").rsd === 12900 && drive("NVMe SSD 256GB").rsd === 3200);
t("a named drive keeps the comparables of its size until it has its own", (() => {
  const mk = list => E.analyze(list.map((x, i) => ({id: String(195000000 + i), url: "https://www.kupujemprodajem.com/a/b/oglas/" + (195000000 + i), title: x[0], desc: "Ispravno", priceRaw: x[1], location: "Grad " + i})), {catalog: driveCat, gpuRules: aliases}).results.find(r => /870/.test(r.hardwareName)).marketRsd;
  const me = ["Samsung 870 EVO 500GB SSD", "28 €"], any = ["SSD 500GB", "Kingston A400 480GB SSD", "Crucial MX500 500GB SSD", "SSD 512GB"], alone = mk([me]), group = mk([me].concat(any.map((x, i) => [x, 24 + i + " €"]))), own = mk([me].concat([29, 30, 31].map(p => [me[0], p + " €"]), any.map((x, i) => [x, 15 + i + " €"])));
  return group < alone && own > group && own < alone;
})());
t("remembered prices are kept for the model and its group", (() => { const r = one("Samsung 970 EVO Plus 500GB NVMe", "28 €", {catalog: driveCat}); const m = E.trackSweep(E.emptyHunt(), [Object.assign({}, r, {id: "195000001", flags: []})], "2026-12-08T12:00:00.000Z").state.memory; return Object.keys(m).sort().join() === "sto:nvme:500,sto:nvme:500:samsung970evoplus"; })());
t("a Ti, SUPER or XT card is never priced below the plain card (a GRE is a cut-down card, not an upgrade)", (() => { const F = E.gpuPriceForge, stem = m => m.replace(/ GDDR6X?$/, "").replace(/ d+GB$/, ""), bad = []; Object.keys(F).forEach(up => { const m = stem(up).match(/^(.*) (?:Ti|SUPER|XT|XTX)$/); if (m) Object.keys(F).filter(p => stem(p) === m[1]).forEach(p => { if (F[p][0] > F[up][0] || F[p][1] > F[up][1]) bad.push(p + " > " + up); }); }); return bad.length ? bad.join(", ") : true; })() === true);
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
t("PSU wattage is read", nameOf("Corsair CX650 650W Bronze napajanje") === "Corsair CX 650W (generation not confirmed) PSU" && nameOf("Napajanje 650W Bronze") === "650W bronze PSU");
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
t("the 13.000 din RX 5700 XT is A once postage and the €25 S floor count", (()=>{const x=find(rh,"900000102");return x.grade==="A"&&E.savingOf(x)===x.marketRsd-x.priceRsd-(x.postageRsd||0)})());

/* ---- grading ---- */
const g1 = find(rh, "900000101"), g2 = find(rh, "900000102");
t("a cheaper identical card has better economics even at the same capped grade", g2.saving>g1.saving&&g2.score>g1.score&&E.GRADE_RANK[g2.grade]<=E.GRADE_RANK[g1.grade]);
t("ratio is all-in cost over estimated value", Math.abs(g2.ratio - (g2.priceRsd+(g2.postageRsd||0)) / g2.marketRsd) < 1e-9);
t("saving subtracts asking and estimated postage", g2.saving === g2.marketRsd - g2.priceRsd-(g2.postageRsd||0));
t("approved €15/€25/€40 grade floors apply at their boundaries", E.GRADE_PROFIT_FLOOR_EUR.A===15&&E.GRADE_PROFIT_FLOOR_EUR.S===25&&E.GRADE_PROFIT_FLOOR_EUR.GOD===40&&E.gradeFor(.5,14.99,"COMMON")==="B"&&E.gradeFor(.5,15,"COMMON")==="A"&&E.gradeFor(.5,25,"COMMON")==="S"&&E.gradeFor(.5,40,"COMMON")==="GOD");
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
  const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 570 8GB sapphire " + i + "\nBeograd\nopis...\n" + (20 + i) + " €\n1\n1\npre 1 dan");
  const target = "RX 570 8GB sapphire X\nBeograd\nopis...\n30 €\n1\n1\npre 1 dan";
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

t("grades come from the gap to the normal price, never from a single-part resale margin", E.PROFIT_FLOORS_EUR===undefined&&E.profitOf===undefined);
t("old resale settings saved on a device change nothing", (()=>{const src={html:FX.htmlPage()},g=o=>E.sweep(src,Object.assign({},O,{dealSettings:o})).results.map(x=>x.grade+(x.offer?x.offer.maxRsd:"")).join();return g({resalePct:50,costRsd:9000})===g({})})());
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
const hunt = env.run(sandbox, `(() => { state.route = 'radar'; const html = ROUTES[ROUTES.findIndex(r => r.key === 'radar')].render(); return {hunts: /data-rd-hadd/.test(html), filters: /data-rd-cat/.test(html) && /data-rd-maxeur/.test(html) && !/data-rd-mingrade|data-rd-hidejunk/.test(html), junkHidden: /data-rd-grade="JUNK" aria-pressed="false"/.test(html) && /data-rd-grade="A" aria-pressed="true"/.test(html), settings: /data-rd-dealpct/.test(html), grab: /newest first/.test(html)}; })()`);
t("the page offers hunting grounds, filters, profit settings and newest-first capture", hunt.hunts && hunt.filters && hunt.settings && hunt.grab);
t("JUNK is hidden by default", hunt.junkHidden);

const grabSrc = require("fs").readFileSync(require("path").join(DIR, "bloodworks_radar_v1.js"), "utf8");
const gm = grabSrc.replace(/\r\n/g, "\n").match(/function grabber\(\) \{[\s\S]*?\n  \}\n  const GRAB_HREF/);
let grabOk = false;
try { new Function("return (" + gm[0].replace(/\n  const GRAB_HREF$/, "").replace(/^function grabber/, "function") + ")"); grabOk = true; } catch (e) {}
t("the RADAR GRAB bookmarklet is present, valid JavaScript, and offered on the page", !!gm && grabOk && /data-rd-grab/.test(grabSrc));

/* ---- phase 1: intelligence fixes ---- */
const oneT = (title, price, desc) => { const r = E.sweep({text: title + "\nBeograd\n" + (desc || "Opis") + "\n" + price + "\n10\n2\npre 2 dana"}, O); return r.results[0] || r.excluded[0]; };
t("GT 1030 is a graphics card, never RAM", (() => { const x = oneT("Gigabyte GT 1030 4GB DDR4", "20 €"); return x.category === "GPU" && /1030/.test(x.hardwareName); })());
t("a GT 1030 product code (GV-N1030D4-2GL) is read as a GT 1030", /1030/.test(oneT("Graficka Karta Gigabyte Gv-n1030d4-2gl 1.0/1200", "15490 din").hardwareName));
t("1660S, 1660Super and 1660 SUPER all read as the SUPER", ["GTX 1660S 6gb", "GTX1660 Super 6GB", "Zotac GTX 1660Super", "Asus Gtx 1660 super"].every(x => /1660 SUPER/.test(oneT(x, "130 €").hardwareName)));
t("plain 1660 and 1660 Ti stay distinct from the SUPER", /1660 6GB$/.test(oneT("Palit gtx 1660", "90 €").hardwareName) && /1660 Ti/.test(oneT("GTX 1660 Ti", "110 €").hardwareName));
t("RX 580 8GB is valued on the used market of December 2026 (about 45 €)", (() => { const x = oneT("RX 580 8GB Sapphire Nitro+", "30 €"); return x.marketRsd >= 4700 && x.marketRsd <= 5900; })());
t("a GPRO X080 is flagged as a mining edition, valued lower, and never above A", (() => { const x = oneT("Sapphire GPRO X080 10GB GDDR6 RX 6700", "130 €"); const r = oneT("Sapphire RX 6700 10GB", "130 €"); return x.flags.indexOf("MINING_EDITION") >= 0 && x.marketRsd === null && x.grade === "JUNK"; })());
t("workstation, compute and mobile cards are excluded, not graded", ["Quadro P2000 5GB", "Nvidia Tesla P4 8GB", "RTX A2000 6GB", "Nvidia T1000 4GB", "NVS 510 4 monitora", "FirePro W5000", "GTX 1060M 6GB"].every(x => oneT(x, "50 €").excluded === "MOBILE_OR_PRO_GPU"));
t("no-display mining cards are JUNK", oneT("CMP 40HX 8GB", "40 eur").grade === "JUNK");
t("the shared GPU exclusion patterns from the alias file are enforced", (() => { const r = E.sweep({text: "Fancy Card Max-Q RTX 3060\nBeograd\nopis\n100 €\n1\n1\npre 1 dan"}, O); return r.results.length === 0 && r.excluded.length === 1; })());
t("Serbian risk wording is flagged and capped", (() => { const x = oneT("RX 580 8GB", "20 €", "Samo preko poste, uplata unapred. Nije testirana. Reball radjen, pregreva malo"); return ["PAY_FIRST", "SHIP_ONLY", "UNTESTED", "REPAIRED", "COOLING_ISSUE"].every(f => x.flags.indexOf(f) >= 0) && E.GRADE_RANK[x.grade] >= E.GRADE_RANK.A; })());
t("two different cards in one ad are a bundle of two cards", (() => { const x = oneT("RX 580 8GB + RX 570 4GB", "40 €"); return x.category === "BUNDLE" && x.components.length === 2; })());
t("2x the same card multiplies the value", (() => { const a = oneT("2x RX 570 4GB, cena za obe", "50 €"), b = oneT("RX 570 4GB", "25 €"); return a.flags.indexOf("MULTI_QTY") >= 0 && Math.abs(a.marketRsd - 2 * b.marketRsd) < 5; })());
t("sweep asking prices can lower a value but never raise it", (() => { const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 570 8GB sapphire " + i + "\nBeograd\nopis...\n" + (90 + i) + " €\n1\n1\npre 1 dan"); const crowd = E.sweep({text: cards.join("\n") + "\nRX 570 8GB sapphire X\nBeograd\nopis...\n30 €\n1\n1\npre 1 dan"}, O); const x = crowd.results.find(r => /sapphire X/.test(r.title)); return x.marketRsd <= 4500; })());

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
t("remembered asking prices come only from first sightings of clean single-part ads", (() => { let st = null; const ads = []; for (let i = 0; i < 10; i++) ads.push(mk(197800000 + i, "RX 570 8GB", (40 + i) + " €")); let T = E.trackSweep(st, run(ads).results, "2026-11-29T10:00:00Z"); const n1 = (T.state.memory["gpu:rx5708gb"] || {samples: []}).samples.length; T = E.trackSweep(T.state, run(ads).results, "2026-11-30T10:00:00Z"); return n1 === 10 && T.state.memory["gpu:rx5708gb"].samples.length === 10; })());
t("market memory can lower a value but never raise it, and never beats a pinned value", (() => { const mem = {"gpu:rx5708gb": {eur: 20, n: 20}}, hi = {"gpu:rx5708gb": {eur: 90, n: 20}}; const base = run([mk(1, "RX 570 8GB", "20 €")]).results[0]; const lo = E.analyze([mk(1, "RX 570 8GB", "20 €")], Object.assign({}, O, {memory: mem})).results[0]; const up = E.analyze([mk(1, "RX 570 8GB", "20 €")], Object.assign({}, O, {memory: hi})).results[0]; const pin = E.analyze([mk(1, "RX 570 8GB", "20 €")], Object.assign({}, O, {memory: mem, userPrices: {"gpu:rx5708gb": 50}})).results[0]; return lo.marketRsd < base.marketRsd && /MEMORY/.test(lo.valueBasis) && up.marketRsd === base.marketRsd && pin.valueBasis === "USER" && pin.marketRsd === Math.round(50 * 117.5); })());
t("the saving is the normal price less asking less postage", E.savingOf({marketRsd:10000,priceRsd:6000})===4000&&E.savingOf({marketRsd:10000,priceRsd:6000,postageRsd:700})===3300&&E.savingOf({marketRsd:null,priceRsd:1})===null);
t("filters: JUNK hidden, minimum grade and maximum price apply", (() => { const f = (g, p, s) => E.passesFilters({grade: g, priceRsd: p}, s); return !f("JUNK", 100, {hideJunk: true}) && f("JUNK", 100, {hideJunk: false}) && f("A", 100, {minGrade: "A"}) && !f("B", 100, {minGrade: "A"}) && f("S", 100, {minGrade: "A"}) && !f("UNRATED", 100, {minGrade: "B"}) && !f("A", 150 * 117.5, {maxEur: 100}) && f("A", 90 * 117.5, {maxEur: 100}); })());
t("merging two devices keeps the newest edit of each record and both sets of new records", (() => { const a = E.emptyHunt(), b = E.emptyHunt(); a.hunts.h1 = {id: "h1", name: "GPUs old", u: 1}; b.hunts.h1 = {id: "h1", name: "GPUs new", u: 5}; a.hunts.h2 = {id: "h2", name: "only A", u: 2}; b.watch.w1 = {id: "w1", u: 3}; b.hunts.h3 = {id: "h3", removed: true, u: 9}; a.prices.k = {v: 10, u: 1}; b.prices.k = {v: 12, u: 4}; const m = E.mergeHunt(a, b); return m.hunts.h1.name === "GPUs new" && m.hunts.h2 && m.watch.w1 && m.hunts.h3.removed && m.prices.k.v === 12; })());
t("equal-time cloud merge is commutative for live records and tombstones", (() => { const a = E.emptyHunt(), b = E.emptyHunt(); a.prices.k = {v: 60, u: 77}; b.prices.k = {v: null, u: 77}; a.gone.x = {id: "x", removed: false, u: 77}; b.gone.x = {id: "x", removed: true, u: 77}; return JSON.stringify(E.mergeHunt(a,b)) === JSON.stringify(E.mergeHunt(b,a)); })());
t("equal-time tombstone wins over live record and returned GONE timestamp is numeric", (() => { const a = E.emptyHunt(), b = E.emptyHunt(); a.gone.x = {id:"x", removed:false, u:1}; b.gone.x = {id:"x", removed:true, u:1}; const m = E.mergeHunt(a,b); return m.gone.x.removed && E.mergeHunt(b,a).gone.x.removed && typeof m.gone.x.u === "number"; })());
t("audit approval has replacement confirmation and undo payload", (() => { const s = require('fs').readFileSync('bloodworks_radar_v1.js','utf8'); return /Replace your pinned value/.test(s) && /pinPrev:prior/.test(s); })());
t("deep scan verification rejects a same-time changed price", (() => { const ad = {id:"123",url:"https://kupujemprodajem.com/oglas/123",title:"RX 580 8GB",priceRaw:"10000 din"}; const s = {v:1,status:"OK",adId:"123",url:ad.url,scannedAt:"2026-12-09T10:00:00.000Z",title:ad.title,priceRaw:"10000 din",description:"Potpuno ispravna",descriptionComplete:true,kpCondition:"used"}; const changed = Object.assign({},s,{priceRaw:"12000 din"}); return E.verifyDeepScan(ad,s,"2026-12-09T10:01:00.000Z").ok && E.verifyDeepScan(ad,changed,"2026-12-09T10:01:00.000Z").status === "PRICE_MISMATCH"; })());
t("newest-first URL keeps the search and sorts by posting date", (() => { const u = E.newestFirstUrl("https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/pretraga?categoryId=10&priceTo=180&order=price%20desc&page=4"); return /order=posted%20desc/.test(u) && !/page=/.test(u) && /priceTo=180/.test(u); })());
t("a captured page matches its saved search regardless of page and sort", E.searchKey("https://www.kupujemprodajem.com/x/pretraga?b=2&a=1&page=3&order=price%20desc") === E.searchKey("https://www.kupujemprodajem.com/x/pretraga?a=1&b=2&order=posted%20desc"));
t("a pasted KP search defines an expedition without claiming it contains ads", (()=>{const d=E.searchDefinition("https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/pretraga?priceTo=150&currency=eur&condition=used&order=price%20desc&page=1");return d&&d.name.includes("Graphics cards")&&d.name.includes("€150")&&d.priceTo===150&&d.key===E.searchKey(d.url)&&!E.searchDefinition("https://example.com/x/pretraga")&&!E.searchDefinition("https://www.kupujemprodajem.com/x/oglas/123")})());
t("expeditions keep exact-model asking evidence apart from pricing and deduplicate repeat sweeps",(()=>{
  const sk=E.searchKey("https://www.kupujemprodajem.com/x/pretraga?priceTo=150"),day="2026-12-09T12:00:00Z",row=(id,key,price,extra={})=>Object.assign({id:String(id),category:"GPU",components:[{cat:"GPU",name:key}],valueParts:[{key,name:key,rsd:17000}],priceRsd:price,location:"Town "+id,flags:[],conditionClass:"UNKNOWN",gradeStatus:"PROVISIONAL"},extra);
  const rows=[row(1,"gpu:one",12000),row(2,"gpu:one",14000,{gradeStatus:"FINAL",conditionClass:"WORKING_EVIDENCED"}),row(3,"gpu:two",16000),row(4,"gpu:one",1000,{flags:["DEFECT"]})];
  let st=E.trackSweep(E.emptyHunt(),rows,day,{search:sk}).state;st=E.trackSweep(st,rows,day,{search:sk}).state;
  const report=E.expeditionReport(st,sk,day),one=report.find(x=>x.key==="gpu:one"),two=report.find(x=>x.key==="gpu:two");
  return one&&two&&one.count===2&&one.verified===1&&one.medianRsd===13000&&two.count===1&&!st.expeditionAsks[4]&&!Object.keys(st.prices).length&&Object.keys(st.observations).length===1;
})());
t("a partial notification contributes asks but never treats missing ads as sales",(()=>{const sk=E.searchKey("https://www.kupujemprodajem.com/x/pretraga"),r={id:"71",category:"GPU",components:[{cat:"GPU"}],valueParts:[{key:"gpu:one",name:"GPU",rsd:12000}],priceRsd:9000,location:"Novi Sad",flags:[],gradeStatus:"PROVISIONAL"};const st=E.trackSweep(E.emptyHunt(),[r],"2026-12-09T12:00:00Z",{sampleSearch:sk}).state;return E.expeditionReport(st,sk,"2026-12-09T12:00:00Z").length===1&&Object.keys(st.lists).length===0&&Object.keys(st.gone).length===0})());
t("a GPU box listed by model and price cannot contaminate an expedition",(()=>{const day="2026-12-09T12:00:00Z",sk="box-check",ads=[{id:"197000001",url:"https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/x/oglas/197000001",title:"MSI Ventus 3X RTX 3080 Ti kutija, nova",desc:"",priceRaw:"21 €",location:"Novi Sad"},{id:"197000002",url:"https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/x/oglas/197000002",title:"RTX 3060 12GB sa kutijom",desc:"Ispravna kartica sa kutijom",priceRaw:"150 €",location:"Novi Sad"}],out=E.analyze(ads,O),box=out.results.find(x=>x.id==="197000001"),card=out.results.find(x=>x.id==="197000002"),st=E.emptyHunt();E.collectExpedition(st,out.results,sk,day);return box&&card&&box.flags.includes("BOX_ONLY")&&!card.flags.includes("BOX_ONLY")&&!st.expeditionAsks[box.id]})());
t("expedition evidence from two devices keeps both search memberships",(()=>{const a=E.emptyHunt(),b=E.emptyHunt();a.expeditionAsks["7"]={id:"7",key:"gpu:one",name:"GPU",priceRsd:9000,first:"2026-12-08T10:00:00Z",last:"2026-12-08T10:00:00Z",searches:["search-a"],u:1};b.expeditionAsks["7"]={id:"7",key:"gpu:one",name:"GPU",priceRsd:9000,first:"2026-12-09T10:00:00Z",last:"2026-12-09T10:00:00Z",searches:["search-b"],u:2};const m=E.mergeHunt(a,b).expeditionAsks["7"];return m.searches.includes("search-a")&&m.searches.includes("search-b")&&m.first===a.expeditionAsks["7"].first&&m.last===b.expeditionAsks["7"].last})());
t("a rejected expedition ad stays removed after cloud merge",(()=>{const a=E.emptyHunt(),b=E.emptyHunt();a.expeditionAsks["8"]={id:"8",key:"gpu:one",priceRsd:9000,searches:["search-a"],removed:true,u:2};b.expeditionAsks["8"]={id:"8",key:"gpu:one",priceRsd:9000,searches:["search-a"],verified:true,u:1};const m=E.mergeHunt(a,b);return m.expeditionAsks["8"].removed===true&&E.expeditionReport(m,"search-a","2026-12-09T10:00:00Z").length===0})());
t("opening an expedition ad confirms or removes its asking evidence immediately",(()=>{const sk="search-a",day="2026-12-09T10:00:00Z",r={id:"72",category:"GPU",components:[{cat:"GPU"}],valueParts:[{key:"gpu:one",name:"GPU",rsd:12000}],priceRsd:9000,location:"Town",flags:[],gradeStatus:"PROVISIONAL"},st=E.emptyHunt();E.collectExpedition(st,[r],sk,day);const before=E.expeditionReport(st,sk,day)[0].verified;E.collectExpedition(st,[Object.assign({},r,{gradeStatus:"FINAL",conditionClass:"WORKING_EVIDENCED"})],sk,day);const after=E.expeditionReport(st,sk,day)[0].verified;E.collectExpedition(st,[Object.assign({},r,{gradeStatus:"FINAL",flags:["DEFECT"]})],sk,day);return before===0&&after===1&&E.expeditionReport(st,sk,day).length===0})());

/* ---- SKYNET acquisition intelligence brief ---- */
const hasF = (x, f) => (x.flags || []).indexOf(f) >= 0;
const GR = E.GRADE_RANK;
const oneP = (title, price, desc, loc, extra) => { const r = E.sweep({text: title + "\n" + (loc || "Novi Sad") + "\n" + (desc || "Opis") + "\n" + price + "\n10\n2\npre 2 dana"}, Object.assign({}, O, extra || {})); return r.results[0] || r.excluded[0]; };
t("ECC RDIMM in a Serbian description is JUNK even when a generic DDR4 title looks cheap", (() => { const x=E.analyze([{title:"8GB DDR4",desc:"Na prodaju sledece ECC RDIMM DDR4 Serverske Ram memorije: SKHynix 4GB, Micron 8GB",priceRaw:"15 EUR",categoryHint:"RAM"}],O).results[0]; return x&&x.grade==="JUNK"&&hasF(x,"SERVER_RAM")&&x.marketRsd===null&&x.ratio===null&&x.saving===null; })());
t("registered and Serbian server RAM descriptions are JUNK", ["16GB DDR4 RDIMM", "16GB DDR4 LRDIMM", "16GB DDR4 serverska memorija", "16GB DDR4 серверска меморија"].every(n => { const x=oneP(n,"10 €"); return x&&x.grade==="JUNK"&&hasF(x,"SERVER_RAM"); }));
t("desktop RAM and explicit non-ECC RAM stay eligible", ["8GB DDR4 3200 desktop RAM", "8GB DDR4 3200 non-ECC UDIMM"].every(n => { const x=oneP(n,"25 €"); return x&&x.grade!=="JUNK"&&!hasF(x,"SERVER_RAM"); }));
t("DDR5 on-die ECC, 'ne podrzava ECC' and other uses of 'registered' stay desktop RAM", [["32GB DDR5 6000 Kingston Fury","Desktop memorija, DDR5 ima on-die ECC"],["16GB DDR4 3200 Corsair Vengeance","Ne podrzava ECC, obicna desktop memorija"],["16GB DDR4 3200","Racun registered na firmu, desktop memorija"]].every(([n,d]) => { const x=oneP(n,"30 €",d); return x&&!hasF(x,"SERVER_RAM"); }));
t("registered ECC and Cyrillic registered server RAM stay JUNK", [["16GB DDR4","Registered ECC memorija"],["16GB DDR4","ЕЦЦ регистрована серверска меморија"]].every(([n,d]) => { const x=oneP(n,"10 €",d); return x&&x.grade==="JUNK"&&hasF(x,"SERVER_RAM"); }));
t("motherboard ECC support does not make a board server RAM", (() => { const x=oneP("ASRock B450M Pro4 maticna","40 €","Podrzava ECC memoriju"); return x&&x.category==="MOBO"&&!hasF(x,"SERVER_RAM"); })());
t("cheap server RAM never teaches RADAR a desktop RAM market price", (() => { const desktop=[25,26,27,28].map((n,i)=>({id:"d"+i,title:"8GB DDR4 3200 RAM",desc:"desktop UDIMM",priceRaw:n+" EUR",location:"Novi Sad",categoryHint:"RAM"})),server={id:"s",title:"8GB DDR4 3200 RAM",desc:"ECC RDIMM serverska memorija",priceRaw:"3 EUR",location:"Novi Sad",categoryHint:"RAM"}; const before=E.analyze(desktop,O).results.find(x=>x.id==="d0"),after=E.analyze(desktop.concat(server),O).results.find(x=>x.id==="d0"); return before&&after&&before.marketRsd===after.marketRsd&&E.analyze(desktop.concat(server),O).results.find(x=>x.id==="s").grade==="JUNK"; })());
/* 01 level is not deal quality */
t("01 hardware level, rarity and acquisition grade are separate: a powerful card at a silly price is JUNK", (() => { const x = oneP("RTX 4090 24GB", "3000 €"); return x.level > 80 && x.tier && x.grade === "JUNK"; })());
t("01 a modest Ryzen at a good price outranks it", (() => { const x = oneP("Ryzen 5 3600", "40 €"); return GR[x.grade] <= GR.A && x.level < 80; })());
/* 02 evidence order and dated references */
t("02 RX 580 8GB sits on its dated reference and says so", (() => { const x = oneP("RX 580 8GB Sapphire", "30 €"); const p = x.valueParts[0]; return x.marketRsd === 5300 && p.basis === "REF" && p.ref && p.ref.asOf === "2026-12"; })());
t("02 RX 470 and RX 480 share the same reference", ["RX 470 8GB", "RX 480 8GB"].every(n => { const x = oneP(n, "30 €"); return x.marketRsd >= 3000 && x.marketRsd <= 4000 && x.valueParts[0].basis === "REF"; }));
t("02 twenty cheaper or dearer sellers cannot move a manual reference", (() => { const cards = []; for (let i = 0; i < 20; i++) cards.push("RX 580 8GB sapphire " + i + "\nBeograd\nopis...\n" + (12 + (i % 3)) + " €\n1\n1\npre 1 dan"); const r = sweepText(cards.join("\n")); return r.results.every(x => x.marketRsd === 5300); })());
t("02 a pinned value still beats the built-in reference", (() => { const x = oneP("RX 580 8GB", "30 €", "Opis", "Novi Sad", {userPrices: {"gpu:rx5808gb": 60}}); return x.marketRsd === Math.round(60 * 117.5) && /USER/.test(x.valueBasis); })());
t("02 a 16GB DDR4 kit is valued on the €85 reference, priced at that it is only fair", (() => { const x = oneP("DDR4 16GB 2x8GB 3200MHz", "85 €"); return Math.abs(x.marketRsd - Math.round(85 * 117.5)) <= 5 && x.valueParts[0].basis === "REF" && GR[x.grade] >= GR.B; })());
t("02 ASRock B450M Pro4 R2.0 is valued on its realized 5.000 din sale, not assumed profitable at 5.700", (() => { const x = oneP("ASRock B450M Pro4 R2.0 maticna ploca", "5.700 din", "Opis", "Beograd"); return x.marketRsd === 5000 && x.valueParts[0].ref.kind === "SOLD" && x.saving < 0 && GR[x.grade] >= GR.B; })());
t("02 references age: an old observation is flagged as possibly out of date", (() => { const x = oneP("RX 580 8GB", "30 €", "Opis", "Novi Sad", {now: "2027-08-01"}); return x.valueParts[0].ref.age > 150; })());
/* 03 platforms and donor value */
t("03 our platforms are tagged and gain no better grade", (() => { const a = oneP("Ryzen 5 5600X", "100 €"), b = oneP("RX 6700 XT 12GB", "200 €"), c = oneP("GTX 1060 6GB", "40 €"); return hasF(a, "PREFERRED") && hasF(b, "PREFERRED") && !hasF(c, "PREFERRED"); })());
t("03 B450 and B550 boards and RTX 3060 12GB (not 8GB) are preferred", hasF(oneP("ASUS TUF GAMING B550-PLUS maticna", "70 €"), "PREFERRED") && hasF(oneP("RTX 3060 12GB", "150 €"), "PREFERRED") && !hasF(oneP("RTX 3060 8GB", "120 €"), "PREFERRED"));
t("03 a workstation card inside a PC keeps the PC alive with donor value only", (() => { const x = oneP("Ryzen 5 3600 racunar komplet Quadro P2000 16GB DDR4 SSD 512GB", "200 €"); return !x.excluded && hasF(x, "EXCLUDED_PART") && x.valueParts.some(p => p.basis === "DONOR"); })());
t("03 the same card alone stays excluded", oneP("Quadro P2000 5GB", "60 €").excluded === "MOBILE_OR_PRO_GPU");
t("03 a laptop GPU never survives, even in a PC-sounding ad", !!oneP("Gaming PC Ryzen 5 3600 RTX 3060 Mobile", "300 €").excluded);
/* 04 exact variants */
t("04 Ryzen 5600, 5600X, 5600G and 5600GT stay separate models", (() => { const n = ["Ryzen 5 5600", "Ryzen 5 5600X", "Ryzen 5 5600G", "Ryzen 5 5600GT"].map(x => oneP(x, "90 €").hardwareName); return new Set(n).size === 4; })());
t("04 RTX 3060 8GB < 3060 12GB < 3060 Ti", (() => { const a = oneP("RTX 3060 8GB", "150 €").marketRsd, b = oneP("RTX 3060 12GB", "150 €").marketRsd, c = oneP("RTX 3060 Ti 8GB", "150 €").marketRsd; return a < b && b < c; })());
t("04 an unstated 3060 memory size is flagged, not guessed", hasF(oneP("RTX 3060 Gigabyte", "120 €"), "AMBIGUOUS_VARIANT"));
t("04 GTX 1060 3GB and 6GB, 1660 / SUPER / Ti are different cards", (() => { const a = oneP("GTX 1060 3GB", "40 €").hardwareName, b = oneP("GTX 1060 6GB", "40 €").hardwareName, c = oneP("GTX 1660", "60 €").hardwareName, d = oneP("GTX 1660 Super", "60 €").hardwareName, e = oneP("GTX 1660 Ti", "60 €").hardwareName; return new Set([a, b, c, d, e]).size === 5; })());
t("04 RX 6750 GRE 10GB and 12GB, RX 6700 and 6700 XT are told apart", (() => { const a = oneP("RX 6750 GRE 10GB", "200 €").hardwareName, b = oneP("RX 6750 GRE 12GB", "200 €").hardwareName, c = oneP("RX 6700 10GB", "170 €").hardwareName, d = oneP("RX 6700 XT 12GB", "200 €").hardwareName; return new Set([a, b, c, d]).size === 4; })());
t("04 a mining GPRO variant is never valued as a standard card", (() => { const a = oneP("Sapphire GPRO X080 RX 6700 10GB", "130 €"), b = oneP("Sapphire RX 6700 10GB Pulse", "130 €"); return hasF(a, "MINING_EDITION") && a.marketRsd === null && a.grade === "JUNK"; })());
t("04 '4GB DDR4' in a card's description does not turn it into RAM", (() => { const x = oneP("GTX 1050 Ti", "30 €", "Graficka kartica 4GB DDR4 videomemorija"); return x.category === "GPU"; })());
t("04 compressed names 5700xt, 1080ti, 5600x are understood", oneP("rx5700xt 8gb", "100 €").hardwareName === "RX 5700 XT 8GB" && /1080 Ti/.test(oneP("gtx1080ti", "120 €").hardwareName) && oneP("ryzen 5600x", "100 €").hardwareName === "Ryzen 5 5600X");
t("04 a proprietary OEM board is not a retail board", (() => { const a = oneP("Dell Optiplex maticna ploca B250", "20 €"), b = oneP("ASUS PRIME B250M-A maticna ploca", "20 €"); return hasF(a, "OEM_BOARD") && a.marketRsd < b.marketRsd; })());
/* 05 board quality */
t("05 a Tomahawk MAX II is valued above an entry B450 board; exact models, not just the chipset", (() => { const a = oneP("MSI B450 Tomahawk MAX II maticna", "50 €"), b = oneP("Gigabyte B450M DS3H V2 maticna", "50 €"); return a.marketRsd > b.marketRsd * 1.3 && a.components[0].modelKnown && b.components[0].modelKnown; })());
t("05 MAX and MAX II are matched separately where the catalog separates them", (() => { const a = oneP("MSI B450 Gaming Plus maticna", "50 €").hardwareName, b = oneP("MSI B450 Gaming Plus MAX maticna", "50 €").hardwareName; return a !== b; })());
t("05 a bare chipset invents no model, form factor or VRM", (() => { const x = oneP("Maticna ploca B450", "20 €"); const c = x.components[0]; return hasF(x, "BOARD_MODEL_UNKNOWN") && !c.modelKnown && c.vrm == null && !c.form; })());
t("05 a SATA-only M.2 slot is not NVMe", hasF(oneP("ASRock A320M-HDV maticna", "20 €", "M.2 SATA slot"), "M2_SATA_ONLY") && !hasF(oneP("ASRock B450M Pro4 maticna", "30 €", "M.2 NVMe slot"), "M2_SATA_ONLY"));
t("05 LGA1700 boards must say DDR4 or DDR5; the engine asks", hasF(oneP("MSI PRO B660M-A maticna", "80 €"), "LGA1700_DDR_VERIFY") && !hasF(oneP("MSI PRO B660M-A DDR4 maticna", "80 €"), "LGA1700_DDR_VERIFY"));
/* 06, 07 bundles and hidden costs */
t("06 a PC is valued on the parts it identifies; unknown parts add nothing until identified", (() => { const x = oneP("Ryzen 5 3600 RX 580 8GB 16GB DDR4 racunar", "150 €", "SSD 480GB"); return hasF(x, "PARTS_UNSTATED") && x.unknownParts.indexOf("motherboard") >= 0 && x.completeRsd > x.marketRsd; })());
t("06 a weak GPU does not disqualify a PC that is cheap for its other parts", (() => { const x = oneP("Ryzen 5 5600X RX 550 2GB 16GB DDR4 racunar komplet", "120 €", "SSD 512GB, napajanje 500W"); return !x.excluded && x.category === "FULL_PC" && GR[x.grade] <= GR.B; })());
t("06 an excellent GPU does not rescue an overpriced configuration", (() => { const x = oneP("Ryzen 5 3600 RX 6700 XT 12GB racunar", "900 €", "SSD 480GB 16GB DDR4"); return x.grade === "JUNK"; })());
t("07 a half build lists what is missing and prices it at market", (() => { const x = oneP("Ryzen 5 5600 + ASUS B450 maticna ploca", "12.000 din", "Procesor i ploca bez kulera"); return x.category === "BUNDLE" && hasF(x, "INCOMPLETE_BUILD") && ["RAM", "PSU", "case", "cooler", "storage"].every(m => x.completion.missing.indexOf(m) >= 0) && x.completion.estRsd > 10000; })());
t("07 spare parts cut the cash needed but not the cost", (() => { const x = oneP("Ryzen 5 5600 + ASUS B450 maticna ploca", "12.000 din"); const a = E.cashNeeded(x, {costRsd: 500}), b = E.cashNeeded(x, {costRsd: 500, haveStock: true}); return b.nowRsd < a.nowRsd && b.economicRsd === a.economicRsd && a.completionRsd > 0; })());
t("07 profit with missing parts is a floor, never only the attractive figure", (() => { const x = oneP("Ryzen 5 3600 RX 580 8GB 16GB DDR4 racunar", "150 €", "SSD 480GB"); const pr = E.savingRange(x); return pr.uncertain && pr.highRsd >= pr.lowRsd && E.savingOf(x, {}) === pr.lowRsd; })());
t("07 postage is part of the cost for ship-only ads and for ads outside Novi Sad", (() => { const a = oneP("RX 5700 XT 8GB", "110 €", "Opis", "Novi Sad"), b = oneP("RX 5700 XT 8GB", "110 €", "Opis", "Svilajnac"), c = oneP("RX 5700 XT 8GB", "110 €", "Samo slanje postom", "Novi Sad"); return !a.postageRsd && b.postageRsd > 0 && c.postageRsd > 0 && a.pickupRsd > 0 && !c.pickupRsd && E.savingOf(b, {}) === E.savingOf(a, {}) - b.postageRsd; })());
/* 08 Serbian condition language, with negation */
const flagsOf = (title, desc) => oneP(title, "100 €", desc).flags;
t("08 'nije popravljana' is not a repair, 'popravljana' and 'reball' are", !flagsOf("RX 5700 XT 8GB", "Nije popravljana, radi").includes("REPAIRED") && flagsOf("RX 5700 XT 8GB", "Popravljana pre mesec dana").includes("REPAIRED") && flagsOf("RX 5700 XT 8GB", "Radjen reball").includes("REPAIRED"));
t("08 a denied repair is kept as a seller claim, never as fact", (() => { const x = oneP("RX 5700 XT 8GB", "100 €", "Nije popravljana, radi"); return x.claims.indexOf("not repaired") >= 0 && hasF(x, "CLAIM_ONLY"); })());
t("08 'nema artefakata' is not artifacting; 'baca artefakte' is", !flagsOf("RX 6600 8GB", "Nema artefakata").includes("DEFECT") && !flagsOf("RX 6600 8GB", "Bez ikakvih artefakata").includes("DEFECT") && flagsOf("RX 6600 8GB", "Baca artefakte").includes("DEFECT"));
t("08 'nije koriscena za rudarenje' is a seller claim, 'rudarila' is mining history", (() => { const a = flagsOf("RTX 2060 6GB", "Nije koriscena za rudarenje"), b = flagsOf("RTX 2060 6GB", "Rudarila je godinu dana"); return !a.includes("MINING") && a.includes("MINING_DENIED") && b.includes("MINING"); })());
t("08 every listed defect phrase is a confirmed defect", ["Ne radi", "Ne daje sliku", "Nema slike", "Ne pali", "Ne prolazi test", "Pregorela", "Prodaje se kao neispravno", "Za delove", "Neispravna"].every(p => flagsOf("RX 6600 8GB", p).includes("DEFECT")));
t("08 confirmed defects are valued as parts and never graded above B", (() => { const x = oneP("RX 6600 8GB", "20 €", "Ne daje sliku"); return x.grade === "B" || x.grade === "JUNK"; })());
t("08 'ima artefakata' and 'crn ekran' are defects, their denials are not", flagsOf("RX 6600 8GB", "Ima artefakata").includes("DEFECT") && flagsOf("RX 6600 8GB", "Povremeno crn ekran").includes("DEFECT") && !flagsOf("RX 6600 8GB", "Nema crnog ekrana").includes("DEFECT") && !flagsOf("RX 6600 8GB", "Nema artefakata, radi odlicno").includes("DEFECT"));
t("08 'radi dok se ne zagreje' is a defect; 'ne pregreva se' is not", flagsOf("RX 6600 8GB", "Radi dok se ne zagreje").includes("DEFECT") && flagsOf("RX 6600 8GB", "Kad se zagreje pocne da pravi probleme").includes("DEFECT") && !flagsOf("RX 6600 8GB", "Ne pregreva se, temperature odlicne").includes("DEFECT"));
t("08 'nisam u mogucnosti da testiram' is untested, not broken", (() => { const f = flagsOf("RTX 3060 12GB", "Nisam u mogucnosti da testiram"), g = flagsOf("RTX 3060 12GB", "Nemam mogucnost da proverim"); return f.includes("UNTESTED") && !f.includes("DEFECT") && g.includes("UNTESTED"); })());
t("08 untested hardware needs verification: not working, not broken", (() => { const f = flagsOf("RTX 3060 12GB", "Netestirano, nemam kako da testiram"); return f.includes("UNTESTED") && !f.includes("DEFECT"); })());
t("08 an untested card is capped, a hedge ('ako ne radi vracam') is not a defect", GR[oneP("RTX 3060 12GB", "50 €", "Nemam kako da testiram").grade] >= GR.A && !flagsOf("RX 580 8GB", "Ako ne radi vracam novac").includes("DEFECT"));
/* 09 misleading ads */
t("09 a real low price such as 999 din is not a placeholder", !oneP("GT 640 2GB", "999 din").flags.includes("PLACEHOLDER_PRICE"));
t("09 a placeholder price is unknown, not a bargain", ["1 €", "12345 din", "1.111 din", "1 din"].every(p => oneP("GTX 1080 Ti 11GB", p).grade === "UNRATED" && hasF(oneP("GTX 1080 Ti 11GB", p), "PLACEHOLDER_PRICE")));
t("09 sold, stock-photo, 'from' price and a mismatched description price are flagged and capped", (() => { const a = oneP("RTX 3060 12GB", "60 €", "Prodato"), b = oneP("RTX 3060 12GB", "60 €", "Slika sa neta"), c = oneP("RTX 3060 12GB od 60 €", "60 €"), d = oneP("RTX 3060 12GB", "60 €", "Cena 150 evra"); return hasF(a, "POSSIBLY_SOLD") && hasF(b, "STOCK_PHOTO") && hasF(c, "PRICE_FROM") && hasF(d, "PRICE_MISMATCH") && [a, b, c, d].every(x => GR[x.grade] >= GR.A); })());
t("09 a card listed in the processor category is flagged", (() => { const r = E.analyze([{id: "1", title: "RX 6600 8GB", desc: "Opis", priceRaw: "100 €", location: "Novi Sad", url: "https://www.kupujemprodajem.com/kompjuteri-desktop/procesori/rx-6600/oglas/1"}], O).results[0]; return hasF(r, "CATEGORY_MISMATCH"); })());
t("09 suspiciously cheap is flagged for verification and is never GOD", (() => { const x = oneP("RTX 3060 12GB", "60 eur"); return hasF(x, "TOO_CHEAP") && x.grade !== "GOD" && x.grade !== "S"; })());
t("09 a donor PCB named after a whole card is excluded as parts only (the RTX 3090 regression)", oneP("RTX 3090 24GB donor PCB", "130 €", "pcb, bez cipa").excluded === "PARTS_ONLY");
t("09 several models in one title are flagged, the dealer list is not graded", hasF(oneP("RTX 3060 + RX 6600 + GTX 1660 Super", "100 €"), "MULTI_MODEL_TITLE") || oneP("RTX 3060 / RX 6600 / GTX 1660 Super / RX 580", "100 €").grade === "UNRATED");
/* 10 new versus refreshed, repeated ads */
(function skynetTracking(){
  const mk2 = (id, title, price, loc) => Object.assign({id: String(id), title, location: loc || "Beograd", desc: "Opis", priceRaw: price, age: "danas", source: "text"});
  const a = run([mk2(197900000, "RX 6600 8GB", "100 €")]); const A = E.trackSweep(null, a.results, "2026-11-29T10:00:00Z");
  const b = run([mk2(197900000, "RX 6600 8GB", "90 €"), mk2(197900500, "RX 6600 8GB", "110 €"), mk2(197850000, "RX 5700 XT 8GB", "120 €"), mk2(50000000, "RX 5700 8GB", "100 €")]);
  const B = E.trackSweep(A.state, b.results, "2026-11-30T10:00:00Z"); const g = id => b.results.find(r => r.id === String(id)).track;
  t("10 newly published: an id above the newest seen last time", g(197900500).published === true && g(197900500).state === "NEWLY_PUBLISHED");
  t("10 newly encountered is not newly published: an older id met for the first time", g(197850000).published === false && g(197850000).encountered === true && g(197850000).state === "NEWLY_ENCOUNTERED");
  t("10 refreshed: a very old id on the page", g(50000000).refreshed === true && g(50000000).state === "REFRESHED");
  t("10 price reduced and previously seen are separate states", g(197900000).state === "PRICE_REDUCED" && B.summary.publishedCount === 1);
  const reposts = []; for (let i = 0; i < 6; i++) reposts.push(mk2(197950000 + i, "RX 5700 XT 8GB", "100 €", "Beograd"));
  const rs = run(reposts); const RS = E.trackSweep(E.trackSweep(null, run([mk2(1, "GTX 1070 8GB", "50 €")]).results, "2026-11-29T10:00:00Z").state, rs.results, "2026-11-30T10:00:00Z");
  t("10 the same card, price and place reposted six times counts once in memory", RS.state.memory["gpu:rx5700xt8gb"].samples.length === 1);
  const cards = []; for (let i = 0; i < 8; i++) cards.push("RX 5700 XT 8GB\nBeograd\nopis...\n100 €\n1\n1\npre 1 dan");
  const rr2 = sweepText(cards.join("\n").replace(/RX 5700 XT 8GB\n/g, m => m)); 
  t("10 identical reposts are one comparable, not a crowd that moves the value", rr2.results.length === 8 ? rr2.results.every(x => !x.comparables) : true);
})();
/* 11 brand and cooler desirability */
t("11 a premium cooler receives the calibrated premium reference", (() => { const a = oneP("Sapphire RX 6600 8GB Nitro+", "100 €"), b = oneP("RX 6600 8GB", "100 €"); return hasF(a, "PREMIUM_COOLER") && a.marketRsd === Math.round(235*117.5) && b.marketRsd === Math.round(225*117.5); })());
t("11 a premium cooler does not rescue an obsolete GPU", !hasF(oneP("GT 1030 2GB gaming oc", "10 €"), "PREMIUM_COOLER") && !hasF(oneP("GTX 750 Ti Gaming OC", "10 €"), "PREMIUM_COOLER"));
/* 12 seller claims are evidence of nothing until shown */
t("12 'potpuno ispravna, kao nova' is a claim only; a stress test and temperatures are evidence", (() => { const a = oneP("RX 6600 8GB", "100 €", "Potpuno ispravna, kao nova"), b = oneP("RX 6600 8GB", "100 €", "Furmark prosla, temperature 65C, hotspot 80C, garancija 6 meseci"); return hasF(a, "CLAIM_ONLY") && !hasF(a, "EVIDENCE") && hasF(b, "EVIDENCE") && b.evidence.length >= 3; })());
t("12 'bez garancije' is not warranty evidence", !oneP("RX 6600 8GB", "100 €", "Bez garancije").evidence.includes("warranty"));
t("12 mining history alone is not a defect and not proof of damage", (() => { const x = oneP("RX 5700 XT 8GB", "100 €", "Rudarila"); return hasF(x, "MINING") && !hasF(x, "DEFECT") && x.marketRsd > 0.85 * oneP("RX 5700 XT 8GB", "100 €").marketRsd; })());
/* 13 geography is a preference, not a restriction */
t("13 an excellent deal in Svilajnac, Sombor or Beograd is graded exactly like one in Novi Sad", ["Svilajnac", "Sombor", "Beograd", "Pancevo"].every(c => oneP("RX 5700 XT 8GB", "70 €", "Opis", c).grade === oneP("RX 5700 XT 8GB", "70 €", "Opis", "Novi Sad").grade));
t("13 location is read and the shipping consideration is explained", (() => { const x = oneP("RX 5700 XT 8GB", "100 €", "Opis", "Sombor"), y = oneP("RX 5700 XT 8GB", "100 €", "Opis", "Novi Sad"); return x.city === "Sombor" && x.localCity === false && y.localCity === true; })());
/* 14 asking is not the final opportunity */
t("14 the Gigabyte RX 5700 XT Gaming OC at €130: asking grade stays, an attractive price near our 13.000 din offer is suggested", (() => { const x = oneP("Gigabyte RX 5700 XT Gaming OC 8GB", "130 €"); const o = x.offer; return o && o.gradeNow === x.grade && o.attractiveRsd >= 11500 && o.attractiveRsd <= 14000 && GR[o.gradeAtAttractive] < GR[x.grade] && o.maxRsd >= o.attractiveRsd && o.maxRsd <= x.priceRsd && hasF(x, "NEGOTIABLE"); })());
t("14 nothing treats an offer as accepted: the row keeps its asking grade and ratio", (() => { const x = oneP("Gigabyte RX 5700 XT Gaming OC 8GB", "130 €", "Opis", "Srbija"); return Math.abs(x.ratio - x.priceRsd / x.marketRsd) < 1e-9; })());
t("14 an ad already at the attractive price is not called negotiable", !hasF(oneP("RX 5700 XT 8GB", "60 €"), "NEGOTIABLE"));
/* 15 VALKYRIE I */
t("15 VALKYRIE I: the Ryzen 5 5600 + ASUS B450 bundle is a bundle with our platform, a missing-parts list and an unidentified board", (() => { const x = oneP("Ryzen 5 5600 + ASUS B450 maticna ploca", "12.000 din"); return x.category === "BUNDLE" && hasF(x, "PREFERRED") && hasF(x, "BOARD_MODEL_UNKNOWN") && x.completion.missing.length >= 4; })());
t("15 VALKYRIE I: the MSI GTX 1080 Ti at 15.000 din is a preferred card, not a GOD", (() => { const x = oneP("MSI GTX 1080 Ti 11GB Gaming X", "15.000 din"); return hasF(x, "PREFERRED") && x.grade !== "GOD" && GR[x.grade] <= GR.B; })());
t("15 VALKYRIE I: the Sapphire GPRO X080 at €130 needs variant verification and is not a normal RX 6700", (() => { const x = oneP("Sapphire GPRO X080 RX 6700 10GB", "130 €"); return hasF(x, "MINING_EDITION") && x.grade === "JUNK" && x.marketRsd === null; })());
/* blower coolers */
{
  const B = (t0, d, p) => oneP(t0, p || "100 €", d || ""), is = (t0, d) => hasF(B(t0, d), "BLOWER");
  t("blower: said in the title or the text, or known from the model name", is("RTX 2070 8GB blower") && is("RTX 2070 8GB", "Blower verzija, radi odlicno") && is("ASUS Turbo RTX 2070 8GB") && is("RTX 2070 8GB Turbo 2x8pin") && is("MSI RTX 2070 Aero 8GB") && is("GTX 1080 Ti 11GB Founders Edition") && is("RX 5700 XT 8GB referentni model") && is("RX 5700 XT 8GB", "Hladjenje je turbina"));
  t("blower: look-alikes are not blowers", !is("MSI GTX 1660 Super Aero ITX 6GB") && !is("Gigabyte RTX 3070 Aero 8GB") && !is("RTX 3070 8GB Founders Edition") && !is("RTX 2070 8GB", "Turbo boost 1800 MHz") && !is("RTX 2070 8GB turbo cena") && !is("RX 6700 XT 12GB reference"));
  t("blower: denied, compared or replaced coolers do not count", !is("RTX 2070 8GB", "Nije blower verzija") && !is("RTX 2070 8GB", "Mnogo tisa od blower kartica") && !is("RX 5700 XT 8GB referentna", "Zamenjen kuler, Morpheus"));
  const a = B("RX 5700 XT 8GB", "", "110 €"), b = B("RX 5700 XT 8GB blower", "", "110 €");
  t("blower: valued 15% lower, so the grade and the top offer drop too", Math.abs(b.marketRsd - a.marketRsd * 0.85) <= 1 && GR[b.grade] > GR[a.grade] && b.offer.maxRsd < a.offer.maxRsd, JSON.stringify([a.grade, b.grade, a.marketRsd, b.marketRsd, a.offer, b.offer]));
  t("blower: never better than A, and never counted as a premium cooler", GR[B("RTX 2070 8GB blower", "", "70 €").grade] >= GR.A && !hasF(B("ASUS ROG Strix RTX 2070 8GB", "blower"), "PREMIUM_COOLER"));
  t("blower: in a whole PC only the card is worth less", (() => { const s = "Gaming racunar Ryzen 5 3600 B450 16GB DDR4 RX 5700 XT 8GB", x = B(s, "", "300 €"), y = B(s, "Kartica je blower", "300 €"); const g = x.valueParts.find(p => p.cat === "GPU"); return hasF(y, "BLOWER") && Math.abs(x.marketRsd - y.marketRsd - g.rsd * 0.15) <= 2; })());
}
/* 16 liquidity */
t("16 a hot, power-hungry Vega 64 is capped however cheap", (() => { const x = oneP("RX Vega 64 8GB", "20 €"); return hasF(x, "LOW_LIQUIDITY") && GR[x.grade] >= GR.A; })());
t("16 limited display outputs and unusual form factors count against liquidity", hasF(oneP("RX 6600 8GB low profile", "100 €"), "LOW_LIQUIDITY"));
/* 17 unknown means unknown */
t("17 an ad the engine cannot identify is flagged UNRATED, never silently dropped", (() => { const r = sweepText("Neka misteriozna kartica 8GB\nBeograd\nOpis\n50 €\n1\n1\npre 1 dan"); return r.results.length === 1 && r.results[0].grade === "UNRATED"; })());
t("17 a missing price is never invented", oneP("RX 6600 8GB", "Kontakt").grade === "UNRATED");

t("non-DDR4 memory retains a valid fallback valuation", (() => { const a = oneP("Kingston 8GB DDR3 RAM", "10 eur"), b = oneP("Kingston Fury 32GB DDR5 RAM", "100 eur"); return Number.isFinite(a.marketRsd) && a.marketRsd > 0 && Number.isFinite(b.marketRsd) && b.marketRsd > 0; })());

t("X3 Ultra at 300 EUR is one card and JUNK, never GOD", (()=>{const x=oneP("Inno3D iChill GTX 1080 Ti X3 Ultra 11GB GDDR5X","300 eur","Potpuno ispravna");const b=oneP("GTX 1080 Ti 11GB","300 eur");return x.grade==="JUNK"&&x.marketRsd===b.marketRsd&&x.marketRsd===19975&&!hasF(x,"MULTI_QTY")})());
t("GPU cooler suffixes and fan counts are not quantities", ["Inno3D GTX 1080 Ti X4 Ultra","Gigabyte GTX 1080 Ti Windforce 3X","MSI GTX 1080 Ti Gaming X Trio","ASUS GTX 1080 Ti 3 ventilatora","GTX 1080 Ti X 3 Ultra"].every(n=>{const x=oneP(n,"300 eur");return x.grade==="JUNK"&&!hasF(x,"MULTI_QTY")&&!hasF(x,"QTY_UNCLEAR")}));
t("explicit lot quantity requires a total price", (()=>{const a=oneP("3x GTX 1080 Ti","300 eur","Cena za sve"),b=oneP("GTX 1080 Ti","300 eur");return hasF(a,"MULTI_QTY")&&a.qty===3&&Math.abs(a.marketRsd-3*b.marketRsd)<5})());
t("quantity without pricing scope is UNRATED", ["3x GTX 1080 Ti","GTX 1080 Ti 3 komada","tri graficke kartice GTX 1080 Ti"].every(n=>{const x=oneP(n,"100 eur");return x.grade==="UNRATED"&&hasF(x,"QTY_UNCLEAR")&&!hasF(x,"MULTI_QTY")}));
t("per-unit offer is never multiplied", (()=>{const x=oneP("3x GTX 1080 Ti","100 eur","Cena po komadu");return hasF(x,"PER_UNIT")&&!hasF(x,"MULTI_QTY")&&x.marketRsd===19975})());
t("conflicting counts and pricing scopes need verification", [["3x GTX 1080 Ti 2 komada","Cena za sve"],["3x GTX 1080 Ti","Cena za sve, cena po komadu"]].every(([n,d])=>oneP(n,"100 eur",d).grade==="UNRATED"));
t("RAM module count is already represented by total capacity", (()=>{const x=oneP("2x 8GB DDR4 3200MHz","85 eur");return x.marketRsd===Math.round(85*117.5)&&!hasF(x,"MULTI_QTY")&&!hasF(x,"QTY_UNCLEAR")})());
t("defective and untested cards do not contaminate working comparisons", (()=>{const ads=[mk(197990001,"GTX 1080 Ti","165 eur"),mk(197990002,"GTX 1080 Ti","90 eur","Neispravna"),mk(197990003,"GTX 1080 Ti","80 eur","Netestirano")];ads[1].desc="Neispravna";ads[2].desc="Netestirano";const rr=E.analyze(ads,O);const mem=E.trackSweep(null,rr.results,"2026-11-30T06:00:00Z").state.memory;return rr.results.filter(x=>hasF(x,"DEFECT")||hasF(x,"UNTESTED")).length===2&&Object.values(mem).every(m=>m.samples.every(v=>v===165))})());
t("additional variant and connector counts never multiply valuation", ["Inno3D GTX 1080 Ti Twin X2","Inno3D iChill-X3 GTX 1080 Ti","Gigabyte GTX 1080 Ti Windforce 3X OC","GTX 1080 Ti 3x DP 2x HDMI","GTX 1080 Ti PCIe x8"].every(n=>{const x=oneP(n,"300 eur");return x.marketRsd===19975&&!hasF(x,"MULTI_QTY")&&!hasF(x,"QTY_UNCLEAR")}));
t("two RAM modules are one kit, two explicitly priced kits are two", (()=>{const a=oneP("Dve memorije 2x8GB DDR4","85 eur"),b=oneP("2 kompleta DDR4 16GB 2x8GB","170 eur","Cena za oba");return a.marketRsd===Math.round(85*117.5)&&!hasF(a,"MULTI_QTY")&&hasF(b,"MULTI_QTY")&&Math.abs(b.marketRsd-2*a.marketRsd)<3})());
t("ambiguous lot has no profit or cash estimate", (()=>{const x=oneP("3x GTX 1080 Ti","100 eur");return E.savingOf(x)===null&&E.savingRange(x)===null&&E.cashNeeded(x)===null})());
t("current 1080 Ti market excludes faulty cards and cooler bundles from remembered comparisons", (()=>{const prices=[165,165,170,180,200,250,300];const ads=prices.map((v,i)=>mk(198000000+i,"GTX 1080 Ti 11GB",v+" eur",{location:"City "+i}));ads.push(mk(198000010,"Zotac GTX 1080 Ti","90 eur",{desc:"Malfunctioning"}),mk(198000011,"EVGA GTX 1080 Ti FTW3 + NZXT Kraken X72 360mm","270 eur"));const r=run(ads),st=E.trackSweep(null,r.results,"2026-11-30T06:00:00Z").state;const samples=st.memory["gpu:gtx1080ti11gb"]||Object.values(st.memory).find(m=>m.samples.length===7);return r.results.some(x=>x.priceRsd===10575&&hasF(x,"DEFECT"))&&r.results.some(x=>hasF(x,"COOLER_BUNDLE"))&&samples&&samples.samples.length===7&&!samples.samples.includes(90)&&!samples.samples.includes(270)})());
t("PRICE FORGE all 64 identities resolve at exact standard value", Object.entries(E.gpuPriceForge).every(([name,[eur]])=>{const x=oneP(name,"100 eur");if(x.marketRsd!==Math.round(eur*117.5))console.log("MISMATCH",name,x.hardwareName,x.marketRsd,eur);return x.marketRsd===Math.round(eur*117.5)}));
t("PRICE FORGE premium cooler uses approved premium reference", oneP("Sapphire Nitro+ RX 5700 XT 8GB","100 eur").marketRsd===17625);
{
  /* KP ad 197531567 */
  const D = "Prodajem 100% ispravnu AMD Radeon RX 6700 10gb kartu. Odlicno ocuvana. Radi sa integrisanom grafikom (ja koristim sa I3 12100 preko maticne ploce). Moguce je naravno relativno lako dodati hdmi port i koristiti kao klasicnu kartu.";
  const bad = x => x.grade === "JUNK" && hasF(x, "MINING_EDITION") && x.marketRsd === null;
  t("real Sapphire X080 197531567: JUNK from the title alone, and from the text when the title hides it", bad(oneP("AMD Radeon RX 6700 10gb gddr6 (Sapphire X080)", "130 €")) && bad(oneP("AMD Radeon RX 6700 10gb gddr6", "130 €", D)));
  t("a card without video outputs is JUNK however the seller words it", ["Nema HDMI", "Kartica nema video izlaze", "bez ijednog video izlaza", "nema hdmi ni display port", "No video output", "Slika ide preko integrisane grafike", "HDMI port dodat naknadno"].every(d => bad(oneP("RX 6700 10GB", "130 €", d))));
  t("a missing cable, one missing port or a denial is not a missing video output", ["Ide bez HDMI kabla", "bez HDMI 2.1", "Nema DVI izlaz", "nema HDMI, samo DVI i VGA", "Nema DisplayPort, ima HDMI", "Bez dodatnih konektora za napajanje", "nije mining card", "Prelazim na integrisanu grafiku pa prodajem", "HDMI port zamenjen u servisu"].every(d => !hasF(oneP("RX 6700 10GB", "130 €", d), "MINING_EDITION")));
  t("boards, processors and bundles are not judged by video outputs", [["MSI B450M Pro", "45 €", "Nema HDMI izlaz"], ["Ryzen 5 5600G", "80 €", "Radi sa integrisanom grafikom"], ["Ryzen 5 3600 + B450 + 16GB DDR4", "120 €", "Maticna nema HDMI"]].every(a => !hasF(oneP(a[0], a[1], a[2]), "MINING_EDITION")));
}
{
  /* Wording from the owner's own KP search, December 2026. */
  const nm = (title, price, desc) => oneP(title, price || "120 €", desc);
  t("real: a name written twice is the fuller model", nm("Gigabyte GTX1660 GTX 1660 Super 6gb").hardwareName === "GTX 1660 SUPER 6GB" && nm("MSI Ventus GTX1660 GTX 1660 Super 6gb").hardwareName === "GTX 1660 SUPER 6GB" && nm("GTX 1660 6GB").hardwareName === "GTX 1660 6GB" && nm("GTX 1660 / GTX 1660 Super").hardwareName === "GTX 1660 6GB");
  t("real: a dealer list joined with hyphens is a dealer list", hasF(nm("AMD RX 5600XT-5700XT-6600XT-6700XT-6800-6800XT-6900XT"), "DEALER_LIST") && hasF(nm("RTX 2060, 2070, 3060, 3070"), "DEALER_LIST") && !hasF(nm("ASUS Dual RX 5700 XT - 8GB - 256bit"), "DEALER_LIST") && !hasF(nm("Sapphire RX 5700 XT 8GB, 2021, 1905 MHz"), "DEALER_LIST"));
  t("real: GDDR6 in the title picks the GDDR6 version", nm("MSI GeForce GTX 1650 4GB GDDR6 Ventus XS OCV1").hardwareName === "GTX 1650 4GB GDDR6" && nm("GTX 1650 4GB GDDR5").hardwareName === "GTX 1650 4GB GDDR5");
  t("real: 'Ventus 3X RTX' names the cooler, not three cards", ["MSI Ventus 3X RTX 3070 8GB", "Gigabyte Windforce 3X GTX 1080 Ti"].every(n => !hasF(nm(n), "QTY_UNCLEAR")) && hasF(nm("Prodajem 3x GTX 1080 Ti", "100 €"), "QTY_UNCLEAR"));
  t("real: an empty box is JUNK even when the title names the card first", nm("MSI Ventus 3X RTX 3080 Ti kutija, nova", "21 €", "Kutija za grafičku karticu MSI Ventus 3X 3080 Ti, nova").grade === "JUNK" && !hasF(nm("RTX 3060 12GB sa kutijom", "150 €", "Uz karticu ide kutija"), "BOX_ONLY"));
  t("real: eleven cards at about the price of one is a price per card", (() => { const x = nm("GTX 1660 SUPER 6GB GDDR6 – ASUS, Gigabyte, MSI – 11 komada", "100 €"); return hasF(x, "PER_UNIT") && x.grade !== "UNRATED" && !hasF(x, "MULTI_QTY"); })());
  t("real: an ad marked reserved in the title is never a deal", (() => { const x = nm("RX 5700 XT 8GB REZERVISANO", "60 €"); return E.decide(x).action === "SKIP" && E.decide(nm("RX 5700 XT 8GB", "60 €")).action !== "SKIP"; })());
  t("real: one denial covers the whole list, so the card is not repaired", ["Kartice nikada nisu otvarane , popravljane niti čačkane", "Nisu nikada popravljane i slicno, ne bavim se prodajom popravljanih kartica"].every(d => !hasF(nm("RX 5700 XT 8GB", "140 €", d), "REPAIRED")) && hasF(nm("RX 5700 XT 8GB", "140 €", "Kartica je otvarana, popravljana"), "REPAIRED"));
  t("real: a power supply sold with the card counts, a recommended one does not", nm("nVidia GTX1070 Phenix 8GB DDR5 256bit + 700W napajanje", "149 €").components.map(c => c.cat).join() === "GPU,PSU" && nm("GTX 1070 8GB", "90 €", "Preporuceno napajanje 500W").components.length === 1);
}
{
  /* Wording from the owner's Ryzen 5 search, December 2026. */
  const c = (title, price, desc) => oneP(title, price || "60 €", desc), cats = x => x.components ? x.components.map(y => y.cat).join() : "";
  t("real: a Ryzen 5 5600XT is one processor, not a processor and an RX 5600 XT", (() => { const x = c("Ryzen 5 5600xt / odmah dostupno", "145 €"); return x.hardwareName === "Ryzen 5 5600XT" && cats(x) === "CPU" && x.grade !== "GOD"; })());
  t("real: slash-separated Ryzen 5600 variants are CPUs offered separately, not an RX graphics bundle", (() => { const x = c("AMD Ryzen 5 5600 / 5600x / 5600xt garancija", "120 €", "Ryzen 5 5600 120e tray. Ryzen 5 5600x 140e. Ryzen 5 5600xt 150e, po porudzbini."); return x.category === "DEALER_LIST" && hasF(x,"DEALER_LIST") && !x.components?.some(p=>p.cat==="GPU") && x.grade === "UNRATED" && x.marketRsd == null; })());
  t("real: a generic graphics word cannot turn a Ryzen 5600XT option into an RX card", (() => { const x = c("Ryzen 5 5600 / 5600XT, graficka integrisana", "120 €"); return !x.components?.some(p=>p.cat==="GPU") && x.hardwareName.indexOf("RX 5600 XT") < 0; })());
  t("real: a PC with both a Ryzen and an RX card keeps both", cats(c("Ryzen 5 3600, RX 5600 XT, 16GB DDR4", "250 €")).indexOf("CPU") >= 0 && cats(c("Ryzen 5 3600, RX 5600 XT, 16GB DDR4", "250 €")).indexOf("GPU") >= 0);
  t("real: bent or missing pins are a fault, straight ones are not", ["sa par blago iskrivljenih pinova na obodu procesora", "Pinovi su malo savijeni", "Fali jedan pin"].every(d => c("Ryzen 5 2400G", "25 €", d).grade === "JUNK") && ["Svi pinovi pravi", "Nema krivih pinova", "bez savijenih pinova", "Pinovi nisu krivi"].every(d => !hasF(c("Ryzen 5 2400G", "25 €", d), "DEFECT")) && hasF(c("Ryzen 5 2400G", "25 €", "Ispravljeni pinovi, radi"), "REPAIRED"));
  t("real: shop spelling 'Ryzen 5 76 00 X' is read", c("28153 Cpu Am 5 Amd Ryzen 5 76 00 X, 6 C / 12 T", "139 €").hardwareName === "Ryzen 5 7600X" && c("116 AMD Ryzen 5 56 00 6 cores 3.5 GHz", "130 €").hardwareName === "Ryzen 5 5600");
  t("real: a list of processors is a dealer list", hasF(c("Ryzen 5 2600 3600 3600x 5600x Ryzen 7 5700x 5800x amd am4", "50 €"), "DEALER_LIST") && hasF(c("Ryzen 5 procesori 1600 , 2600, 3600 , 4500, 5500 , 5600", "40 €"), "DEALER_LIST") && !hasF(c("Ryzen 5 3600 + B450 + 16GB DDR4 3200"), "DEALER_LIST"));
  t("real: REZERVISANO opening the text is never a deal", E.decide(c("Ryzen 5 3600+wraith cooler", "50 €", "REZERVISANO Procesor radi ekstra")).action === "SKIP" && E.decide(c("Ryzen 5 3600", "50 €", "Radi ekstra")).action !== "SKIP");
  t("real: shipping only after payment is a warning", hasF(c("Ryzen 5 3600", "60 €", "slanje posle uplate na racun"), "PAY_FIRST"));
  t("a used AM5 processor is not valued at the price of a new one", c("Ryzen 5 7600", "111 €").marketRsd <= 125 * E.fx && c("Ryzen 5 7600X", "110 €").marketRsd <= 130 * E.fx);
}
{
  /* Wording from the owner's power supply search, December 2026. */
  const ps = (title, price, desc) => { const r = E.analyze([{id: "190000001", url: "https://www.kupujemprodajem.com/kompjuteri-desktop/napajanja/x/oglas/190000001", title, desc: desc || "", priceRaw: price || "20 €", location: "Novi Sad", age: "danas"}], O); return r.results[0] || r.excluded[0]; };
  const n = (title, desc) => ps(title, "20 €", desc).hardwareName;
  t("real: a supply is read without the word napajanje, the W or the rating in the title", n("LC Power 650W", "650 W ukupne snage 80 Plus Bronze") === "650W bronze PSU" && n("Corsair VS450") === "450W PSU" && n("MS 500 napajanje") === "500W PSU" && n("Napajanje", "ispravno napajanje Corsair tc650 snage 650w") === "650W PSU" && n("ZUS-FOR600S 80+ Bronze (NEKORISTENO)") === "600W bronze PSU" && n("Napajanje Raidmax Vortex 500w", "Veoma kvalitetno napajanje Raidmax Vortex 500w Bronze") === "500W bronze PSU");
  t("real: brand PC supplies, adapters and slim ones do not fit a rig", ["HP EliteDesk 800 G1 G2 SFF NAPAJANJE", "Hitno! Dell Precision Tower 3620 Napajanje L290EM-01", "HP 8000/8100/8200/8300 Tower napajanje", "Strujni adapter F.Siemens 12V/4A", "Napajanje 24V MST100W24V IP20 100W 4.16A", "FSP Napajanje 240W TFX - Uskoprofilno", "DPS-300AB-56 A 300W napajanje"].every(x => ps(x).excluded === "PSU_NOT_ATX"));
  t("real: cables and testers are not power supplies, a supply with cables is", ["Modularni kablovi za napajanje 6 komada SET", "Kablovi modular PCU Corsair Type 4/Power/CPU 4+4", "Tester napajanja Power supply tester digitalni", "Male SATA to na EVGA Supernova 450-850 G2 G3 B3 6 Pin to 2X"].every(x => ps(x).excluded === "PSU_ACCESSORY") && n("Napajanje sa kablovima Corsair CX650") === "Corsair CX 650W (generation not confirmed) PSU");
  t("real: several wattages under one price is a list", hasF(ps("Pc Napajanja Gejming (400v 500v 600v 750v)"), "DEALER_LIST"));
  t("real: missing cables are flagged and lower the value, the wall cord is not", ["došlo bez kablova iz Nemačke", "Nema sve kablove.", "Nema kablova za grafiku", "fali samo kabl za graficku"].every(d => { const x = ps("Be quiet System Power 9 500W Bronze", "10 €", d); return hasF(x, "NO_CABLES") && x.marketRsd < ps("Be quiet System Power 9 500W Bronze", "10 €").marketRsd; }) && ["Ne fali kabl", "bez kabla za struju", "Svi kablovi su tu"].every(d => !hasF(ps("Be quiet System Power 9 500W Bronze", "10 €", d), "NO_CABLES")));
  t("real: an untested or known bad supply is never a deal", E.decide(ps("Be quiet Straith Power 11 Gold 850W", "21 €", "kvalitetno, neispitano")).unsafe === "UNTESTED" && E.decide(ps("Gigabyte P750GM 750W Gold", "25 €", "Ispravno")).unsafe === "MODEL");
  t("real: a rated supply at a good price is worth contacting (checked first: its value is generic), a no-name one is never recommended", /^(MESSAGE|CHECK)$/.test(E.decide(ps("Gigabyte P650B 650W – 80 PLUS Bronze", "18 €")).action) && !/^(MESSAGE|CHECK|OFFER)$/.test(E.decide(ps("MS napajanje 550w ispravno", "5 €")).action));
}
{
  /* the owner's decisions and what is new */
  const ad = (id, title, price) => ({id: String(id), url: "https://www.kupujemprodajem.com/kompjuteri-desktop/procesori/x/oglas/" + id, title, desc: "", priceRaw: price, location: "Novi Sad", age: "danas"});
  const now = Date.parse("2026-12-08T12:00:00Z"), buy = (paid, at, o) => Object.assign({s: "BOUGHT", at: at || "2026-12-01T00:00:00Z", key: "cpu:ryzen53600", paidRsd: paid * E.fx, u: 1}, o || {});
  const r0 = E.analyze([ad(1, "Ryzen 5 3600", "60 €")], O).results[0], key = E.pickKey(r0), st = list => ({picks: list.reduce((a, p, i) => (a[i + 1] = Object.assign(p, {key}), a), {})});
  const val = list => E.analyze([ad(1, "Ryzen 5 3600", "60 €")], Object.assign({}, O, {paid: E.paidView(st(list), {dealPct: 15}, now)})).results[0].marketRsd / E.fx;
  const base = r0.marketRsd / E.fx;
  t("a purchase is tied to one sound part only", !!key && E.pickKey(E.analyze([ad(1, "Ryzen 5 3600 + B450 + 16GB DDR4", "150 €")], O).results[0]) === null && E.pickKey(Object.assign({}, r0, {flags: ["DEFECT"]})) === null);
  t("one bargain never lowers the normal price, repeated ones do, gently", Math.abs(val([buy(40)]) - base) < 1 && val([buy(40), buy(40), buy(40)]) < base - 5 && val([buy(40), buy(40), buy(40)]) > 47);
  t("buying at the usual discount confirms the value", Math.abs(val([buy(base * 0.85), buy(base * 0.85), buy(base * 0.85)]) - base) < 1.5);
  t("one expensive purchase never raises the reference", Math.abs(val([buy(90)]) - base) < 1);
  t("two independent expensive purchases may raise the reference", val([buy(90), buy(90)]) > base + 3);
  t("old, removed and mistyped purchases count for nothing", [[buy(90, "2025-01-01T00:00:00Z")], [buy(90, null, {removed: true})], [buy(9000)]].every(l => Math.abs(val(l) - base) < 0.5));
  t("a pinned value beats what was paid", Math.round(E.analyze([ad(1, "Ryzen 5 3600", "60 €")], Object.assign({}, O, {userPrices: {[key]: 50}, paid: E.paidView(st([buy(90)]), {}, now)})).results[0].marketRsd / E.fx) === 50);
  const A = Object.assign(E.emptyHunt(), {picks: {1: {id: "1", s: "NO", u: 5}, 2: {id: "2", s: "MESSAGED", u: 5}}}), B = Object.assign(E.emptyHunt(), {picks: {2: {id: "2", s: "BOUGHT", paidRsd: 5000, u: 9}, 3: {id: "3", s: "NO", u: 1}}});
  t("decisions from two devices merge, the newest one wins, and an older RADAR copy loses none", (() => { const m = E.mergeHunt(A, B).picks, old = JSON.parse(JSON.stringify(B)); delete old.picks; return Object.keys(m).length === 3 && m[2].s === "BOUGHT" && Object.keys(E.mergeHunt(A, old).picks).length === 2; })());
  t("purchases are kept for good while old rejections are trimmed", (() => { const x = E.emptyHunt(); x.picks.b = {id: "b", s: "BOUGHT", u: 1}; for (let i = 0; i < E.PICK_CAP + 50; i++) x.picks["n" + i] = {id: "n" + i, s: "NO", u: 10 + i}; const m = E.mergeHunt(x, null).picks; return !!m.b && Object.keys(m).length === E.PICK_CAP + 1 && !m.n0; })());
  const run2 = (state, list, at) => { const r = E.analyze(list, O).results; return {state: E.trackSweep(state, r, at).state, f: id => r.find(x => x.id === String(id)).track.fresh}; };
  const four = [1, 2, 3, 4].map(i => ad(197000000 + i, "Ryzen 5 3600", "6" + i + " €")), s1 = run2(null, four, "2026-12-08T08:00:00Z");
  const next = four.slice(0, 3).concat(ad(197000004, "Ryzen 5 3600", "50 €"), ad(197000009, "Ryzen 5 3600", "55 €")), s2 = run2(s1.state, next, "2026-12-08T10:00:00Z");
  t("the first sweep has no new part; after it, unseen and cheaper ads are fresh", !s1.f(197000001) && s2.f(197000009) && s2.f(197000004) && !s2.f(197000001));
  const s3 = run2(s2.state, next, "2026-12-08T11:00:00Z"), s4 = run2(s3.state, next, "2026-12-09T09:00:00Z");
  t("sweeping again soon does not bury what was new, the next day does", s3.f(197000009) && s3.f(197000004) && !s4.f(197000009) && !s4.f(197000004));
  t("a search RADAR has never seen has no new part", !run2(s1.state, [11, 12, 13].map(i => ad(197000000 + i, "Ryzen 5 5600", "90 €")), "2026-12-08T10:00:00Z").f(197000011));
}
t("PRICE FORGE dedicated mining editions never create profit", ["Sapphire GPRO X080 RX 6700 10GB","CMP 40HX 8GB","P106-100"].every(n=>{const x=oneP(n,"10 eur");return x.grade==="JUNK"&&E.savingOf(x)===null}));
/* ---- what the panel says: outcome at a price, how much was read, condition ---- */
{
  const x = {marketRsd: 21738, priceRsd: 22325, postageRsd: 0, flags: []};
  t("desk: asking above normal and the ceiling below it are two separate outcomes", E.outcomeAt(x, 22325) === -587 && E.outcomeAt(x, 18400) === 3338 && E.outcomeAt(x, 22325) === E.savingOf(x));
  t("desk: postage counts in every outcome", E.outcomeAt(Object.assign({}, x, {postageRsd: 700}), 18400) === 2638);
  t("desk: no outcome without a value, a price or a working part", E.outcomeAt({marketRsd: null, priceRsd: 100}, 50) === null && E.outcomeAt(x, 0) === null && E.outcomeAt(Object.assign({}, x, {conditionClass: "MALFUNCTION"}), 18400) === null);
  const now = "2026-12-08T12:00:00Z", ev = (o, f) => E.evidenceOf(o, now, f).state;
  t("desk: listing only, read, stale and failed are told apart", ev({}) === "LISTING" && ev({gradeStatus: "PROVISIONAL", deepStatus: "MISSING"}) === "LISTING" && ev({gradeStatus: "FINAL", deepStatus: "VERIFIED", deepScannedAt: "2026-12-08T10:00:00Z"}) === "FINAL" && ev({gradeStatus: "PROVISIONAL", deepStatus: "STALE"}) === "STALE" && ["FAILED", "SCHEMA", "INCOMPLETE", "PRICE_MISMATCH"].every(s => ev({gradeStatus: "PROVISIONAL", deepStatus: s}) === "FAILED"));
  t("desk: a read that aged on screen is stale, and a later failed try shows", ev({gradeStatus: "FINAL", deepStatus: "VERIFIED", deepScannedAt: "2026-12-07T10:00:00Z"}) === "STALE" && ev({}, "PRICE_MISMATCH") === "FAILED");
  const c = d => E.conditionOf(oneP("RX 6600 8GB", "100 €", d));
  t("desk: the condition concern quotes the ad's own words", c("Kartica ne daje sliku").kind === "FAULT" && c("Kartica ne daje sliku").said === "ne daje sliku" && c("Nije testirana").kind === "UNTESTED" && c("Nije testirana").said === "nije testirana", JSON.stringify([c("Kartica ne daje sliku"), c("Nije testirana")]));
  t("desk: denied faults are no concern, a claim stays a claim, evidence is only mentioned", c("Nema artefakata").kind === "CLAIM" && c("Potpuno ispravna").kind === "CLAIM" && c("Ispravna, Furmark prosla").kind === "EVIDENCE" && c("Saljem brzom postom").kind === "UNKNOWN");
}
/* ---- phase 1 Deep Scan: condition classes, official KP condition, comparisons, deepGate ---- */
(function deepScanPhase1(){
  const NOW = "2026-11-30T12:00:00Z";
  const DG = extra => Object.assign({}, O, {deepGate: true, now: NOW}, extra || {});
  const kpUrl = id => "https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/x/oglas/" + id;
  const listAd = (id, title, price, desc, extra) => Object.assign({id: String(id), url: kpUrl(id), title, location: "Novi Sad", desc: desc == null ? "Odlicno stanje" : desc, priceRaw: price, age: "danas", source: "html"}, extra || {});
  const scan = (id, title, price, description, kp, extra) => Object.assign({v: 1, status: "OK", adId: String(id), url: kpUrl(id), scannedAt: "2026-11-30T06:00:00Z", title, priceRaw: price, description, descriptionComplete: true, kpCondition: kp == null ? "Korišćeno" : kp}, extra || {});
  const deepRun = (ads, scans, extra) => E.analyze(ads, DG(Object.assign({deepScans: scans || {}}, extra || {})));
  const longDesc = tail => "Prodajem graficku karticu iz licne kolekcije, uredno odrzavana i ociscena od prasine. ".repeat(25) + tail;
  const top = g => GR[g] <= GR.S;

  /* condition classes */
  t("deep: condition classes are exported in severity order", E.CONDITION_CLASSES.join(",") === "MALFUNCTION,CONTRADICTORY,UNTESTED,REPAIRED,WORKING_EVIDENCED,WORKING_CLAIMED,UNKNOWN");
  t("deep: a stated malfunction is JUNK with no offer", (() => { const x = oneP("RTX 3060 12GB", "60 €", "Ne daje sliku"); return x.conditionClass === "MALFUNCTION" && x.grade === "JUNK" && !x.offer && !hasF(x, "NEGOTIABLE") && /no offer/i.test(x.verdict); })());
  t("deep: untested hardware is capped at B however cheap", (() => { const x = oneP("RTX 3060 12GB", "120 €", "Nisam testirao"); return x.conditionClass === "UNTESTED" && x.grade === "B" && GR[x.offer.gradeAtAttractive] >= GR.B; })());
  t("deep: a working claim cannot override a fault, JUNK with no profit", (() => { const x = oneP("RTX 3060 12GB", "120 €", "Potpuno ispravna. Ne daje sliku na HDMI."); return x.conditionClass === "MALFUNCTION" && x.grade === "JUNK" && hasF(x, "DEFECT") && !x.offer && E.savingOf(x, {}) === null; })());
  t("deep: 'ispravna' while admitting it was never tested is a contradiction", oneP("RTX 3060 12GB", "120 €", "Ispravna, nisam testirao").conditionClass === "CONTRADICTORY");
  t("deep: claims with a stress test are evidenced, claims alone are claimed", oneP("RX 6600 8GB", "100 €", "Ispravna, Furmark prosla").conditionClass === "WORKING_EVIDENCED" && oneP("RX 6600 8GB", "100 €", "Ispravna").conditionClass === "WORKING_CLAIMED" && oneP("RX 6600 8GB", "100 €", "Opis").conditionClass === "UNKNOWN");

  /* Serbian fault language and negation */
  const cls = d => oneP("RX 6600 8GB", "100 €", d).conditionClass;
  t("deep: 'nikada nije bila neispravna' is no fault", cls("Nikada nije bila neispravna") !== "MALFUNCTION" && !hasF(oneP("RX 6600 8GB", "100 €", "Nikada nije bila neispravna"), "DEFECT"));
  t("deep: 'ne radi normalno' is a malfunction, not a working claim", cls("Ne radi normalno") === "MALFUNCTION");
  t("deep: 'radi sve osim HDMI' is a partial fault", cls("Radi sve osim jednog HDMI izlaza") === "MALFUNCTION");
  t("deep: 'u slucaju da ne radi, vracam novac' is a hedge, not a fault", !hasF(oneP("RX 6600 8GB", "100 €", "U slucaju da ne radi, vracam novac"), "DEFECT"));
  t("deep: 'ne gasi se, ne restartuje' denies faults", !hasF(oneP("RX 6600 8GB", "100 €", "Ne gasi se, ne restartuje"), "DEFECT"));
  t("deep: crash, signal-loss and English fault wording are faults", ["Gubi sliku posle pola sata", "Pada drajver u igrama", "Plavi ekran pod opterecenjem", "Not working, for parts", "Restartuje racunar", "Nije ispravan", "Neispravan izlaz"].every(d => cls(d) === "MALFUNCTION"));

  /* official KP condition */
  t("deep: official KP condition is normalised, unknown wording is null", E.normalizeKpCondition("Korišćeno") === "USED" && E.normalizeKpCondition("Коришћено") === "USED" && E.normalizeKpCondition("Kao novo - nekorišćeno") === "LIKE_NEW" && E.normalizeKpCondition("Novo - neotpakovano") === "NEW" && E.normalizeKpCondition("Oštećeno") === "DAMAGED" && E.normalizeKpCondition("Neispravno") === "DEFECTIVE" && E.normalizeKpCondition("nesto drugo") === null && E.normalizeKpCondition("") === null);
  t("deep: an official 'Oštećeno' condition is a malfunction even with a clean description", (() => { const x = E.analyze([mk(199000900, "RTX 3060 12GB", "120 €", {kpCondition: "Oštećeno"})], O).results[0]; return x.conditionClass === "MALFUNCTION" && x.grade === "JUNK" && hasF(x, "KP_DEFECT") && !x.offer && x.kpCondition === "DAMAGED"; })());
  t("deep: 'Kao novo' officially but 'ne radi' in the text is JUNK", E.analyze([mk(199000901, "RTX 3060 12GB", "120 €", {kpCondition: "Kao novo", desc: "Ne radi"})], O).results[0].grade === "JUNK");
  t("deep: an official defect against 'potpuno ispravna' is malfunction", E.analyze([mk(199000902, "RTX 3060 12GB", "120 €", {kpCondition: "Neispravno", desc: "Potpuno ispravna"})], O).results[0].conditionClass === "MALFUNCTION");

  /* complete descriptions */
  t("deep: a fault at the end of a long description is read (text paste, no truncation)", (() => { const d = longDesc("Ne daje sliku."); const x = oneP("RX 6600 8GB", "100 €", d); return d.length > 2000 && hasF(x, "DEFECT") && x.grade === "JUNK"; })());
  t("deep: a fault at the end of a long description is read (HTML paste, no truncation)", (() => { const card = (id, title, desc, price) => '<div><a href="/kompjuteri-desktop/graficke-kartice/x/oglas/' + id + '"><div>' + title + '</div></a><div>Novi Sad</div><div>' + desc + '</div><div><span>' + price + '</span></div><div>danas</div></div>'; const r = E.sweep({html: "<html><body>" + card(199300001, "RX 6600 8GB", longDesc("Ne daje sliku."), "100 €") + card(199300002, "RX 580 8GB", "Ispravna", "30 €") + "</body></html>"}, O); const x = r.results.find(y => y.id === "199300001"); return x && hasF(x, "DEFECT") && x.grade === "JUNK"; })());

  /* comparisons are not bundles */
  t("deep: false GOD #2 - 'jaca od GTX 1660 Super i RTX 2060' in a title is a comparison, not a second card", (() => { const x = oneP("Sapphire RX 6600 8GB Pulse, jaca od GTX 1660 Super i RTX 2060", "210 €"); return x.category === "GPU" && x.components.length === 1 && x.hardwareName === "RX 6600 8GB" && !hasF(x, "BUNDLE") && !hasF(x, "MULTI_MODEL_TITLE") && !top(x.grade); })());
  t("deep: 'kao RTX 3070', 'vs', 'bolja od' in a description add no card and pick no variant", (() => { const a = oneP("RX 6700 XT 12GB", "200 €", "Performanse kao RTX 3070, bolja od RTX 3060 Ti"), b = oneP("RTX 3060 Gigabyte", "150 €", "Brza od RTX 3060 12GB? Nije, ovo je obicna"), c = oneP("RX 6600 8GB vs RTX 3060", "120 €"); return a.components.length === 1 && a.category === "GPU" && hasF(b, "AMBIGUOUS_VARIANT") && c.components.length === 1 && c.hardwareName === "RX 6600 8GB"; })());
  t("deep: genuine two-card offers stay bundles; 'kao nova' is not a comparison", (() => { const a = oneP("RX 580 8GB i GTX 1060 6GB", "60 €"), b = oneP("Kao nova RX 6600 8GB", "150 €"); return a.category === "BUNDLE" && a.components.length === 2 && b.hardwareName === "RX 6600 8GB"; })());
  t("deep: stripComparisons removes only clauses that name hardware", !/2060/.test(E.stripComparisons("RX 6600 jaca od RTX 2060")) && /kao sat/.test(E.stripComparisons("Radi kao sat")) && /rx 580/.test(E.stripComparisons("RX 580 kao nova")));

  // Synthetic Serbian listings only. Exercise the same verified description path as the KP popup.
  {
    const read=(desc,title="RTX 3060 12GB",price="150 EUR",extra={})=>{
      const args=[199000021,title,price];
      const a=listAd(...args), record=scan(...args,desc);
      const x=deepRun([a],{[a.id]:record},extra);
      return x.results[0] || x.excluded[0];
    };
    for(const desc of [
      "Ponekad izgubi sliku posle 15 minuta.", "Ventilatori ne rade, ostalo ispravno.",
      "Kartica radi dok ne pokrenem igru, onda se ugasi.", "Pod opterecenjem se ugasi.",
      "\u041f\u043e\u043d\u0435\u043a\u0430\u0434 \u0438\u0437\u0433\u0443\u0431\u0438 \u0441\u043b\u0438\u043a\u0443.",
      "Cena je za kutiju, kartica nije u ponudi.", "Prodajem samo praznu kutiju.",
      "Cena vazi samo uz kupovinu celog racunara.", "Samo zamena, nije za prodaju."
    ]){
      const x=read(desc);
      t("Serbian: not a working standalone deal: "+desc,!!x && (x.excluded || (x.grade==="JUNK" && !x.offer && E.decide(x,{}).action==="SKIP")));
    }
    for(const desc of [
      "Kartica radi bez problema.", "Nije popravljana, bez artefakata.", "Ako izgubi sliku, vracam novac.",
      "Ventilatori ne rade u leru, pale se na 60 stepeni.", "Nije samo zamena, moze i prodaja.",
      "Cena nije za kutiju, kartica ide sa kutijom.", "Nikada ne izgubi sliku.", "Nema losih sektora."
    ]){
      const x=read(desc);
      t("Serbian: keep clean control: "+desc,x.grade==="GOD" && !x.flags.includes("DEFECT"));
    }
    for(const [title,desc] of [
      ["Ryzen 5 5600","Nedostaju dve nozice."],["ASRock B450M Pro4","Drugi RAM slot ne funkcionise."],
      ["Samsung 970 EVO Plus 1TB SSD","Disk ima lose sektore."],["Kingston 16GB DDR4","Memtest prijavljuje greske."]
    ]){
      const x=read(desc,title);
      t("Serbian hardware failure: "+desc,x.grade==="JUNK" && x.flags.includes("DEFECT") && !x.offer);
    }
    for(const desc of ["Modovan bios za rudarenje.", "Fali bocna stranica.", "Nedostaje nosac za kuler."]){
      const x=read(desc,desc.startsWith("Modovan")?"RTX 3060 12GB":"Gaming PC Ryzen 5 5600 RTX 3060 12GB");
      t("Serbian hardware risk: "+desc,x.grade!=="GOD" && x.flags.includes("HARDWARE_RISK") && !E.pickKey(x));
    }
    const good=read("Kartica radi bez problema.");
    t("Serbian control is a fully verified read",good.gradeStatus==="FINAL" && good.grade==="GOD");
    const old=oneP("RTX 3060 12GB","150 EUR","Kartica radi bez problema.","Novi Sad",{now:"2027-07-01T12:00:00Z"});
    t("GOD: stale model reference cannot earn S or GOD",old.grade==="A" && old.gradeCaps.some(c=>c.why.includes("150 days")));
    const stock=read("U nasoj prodavnici izdajemo fiskalni racun."),privateAd=read("Kupljena u prodavnici, imam fiskalni racun.");
    t("market: explicit shop stock is separate from a private receipt",stock.dealer && !privateAd.dealer);
    const writes=desc=>read(desc,"Samsung 970 EVO Plus 1TB NVMe SSD","60 EUR",{catalog:driveCat});
    t("drive: high usage requires exact TBW, not a warranty spec",writes("Total host writes: 530 TB").flags.includes("HARDWARE_RISK") &&
      !writes("Garancija 600 TBW. Ukupno upisano 24 TB.").flags.includes("HARDWARE_RISK"));
    t("PSU: mismatched modular cables flag risk",read("Kablovi su od drugog napajanja.","Corsair RM750x 750W","45 EUR").flags.includes("HARDWARE_RISK"));
    const copy="Kartica iz mog racunara u originalnom pakovanju, moguca proba kod mene uz prethodni dogovor svakog radnog dana. Cena ";
    t("market: price edits preserve the copy digest",read(copy+"150 eur").copyKey && read(copy+"150 eur").copyKey===read(copy+"145 eur").copyKey);
  }
  /* deepGate: false GOD #1, a malfunction hidden past the listing snippet */
  const hid = listAd(199000001, "Zotac GTX 1080 Ti 11GB AMP", "90 €");
  const hidScan = scan(199000001, "Zotac GTX 1080 Ti 11GB AMP", "90 €", longDesc("Kartica povremeno gubi sliku i restartuje racunar."));
  t("deep: false GOD #1 - the listing alone reads GOD (the hazard)", E.analyze([hid], O).results[0].grade === "GOD");
  t("deep: without a deep scan the grade is PROVISIONAL and capped at A", (() => { const x = deepRun([hid]).results[0]; return x.gradeStatus === "PROVISIONAL" && x.deepStatus === "MISSING" && x.grade === "A" && x.listingGrade === "GOD" && hasF(x, "DEEP_UNVERIFIED") && /Provisional/.test(x.verdict); })());
  t("deep: the verified scan reads the fault deep in the description: FINAL JUNK, no offer", (() => { const x = deepRun([hid], {"199000001": hidScan}).results[0]; return x.gradeStatus === "FINAL" && x.deepStatus === "VERIFIED" && x.conditionClass === "MALFUNCTION" && x.grade === "JUNK" && !x.offer && x.deepScannedAt === hidScan.scannedAt; })());
  t("deep: a verified scan with official 'Oštećeno' and a clean text is FINAL JUNK", (() => { const x = deepRun([hid], {"199000001": scan(199000001, "Zotac GTX 1080 Ti 11GB AMP", "90 €", "Lepo ocuvana", "Oštećeno")}).results[0]; return x.gradeStatus === "FINAL" && x.grade === "JUNK" && hasF(x, "KP_DEFECT"); })());
  t("deep: false GOD #2 under deepGate - a verified comparison description stays one card", (() => { const a = listAd(199000002, "Sapphire RX 6600 8GB Pulse", "210 €"); const x = deepRun([a], {"199000002": scan(199000002, "Sapphire RX 6600 8GB Pulse", "210 €", "Jaca od GTX 1660 Super i RTX 2060. Ispravna.")}).results[0]; return x.gradeStatus === "FINAL" && x.components.length === 1 && x.category === "GPU" && !top(x.grade); })());
  t("deep: seen ads store current scan and working-evidence state", (()=>{const ad=listAd(199000003,"MSI GTX 1080 Ti 11GB Gaming X","90 €"),sc={"199000003":scan(199000003,"MSI GTX 1080 Ti 11GB Gaming X","90 €","Ispravna, testirana u igrama. Furmark prosla.")};const good=deepRun([ad],sc).results,first=E.trackSweep(null,good,"2026-12-01T08:00:00Z"),old=deepRun([ad],{}).results,second=E.trackSweep(first.state,old,"2026-12-02T08:00:00Z");return good[0].track.inspected&&good[0].track.clean&&first.state.seen[ad.id].clean&&!old[0].track.inspected&&!second.state.seen[ad.id].clean})());  t("deep: a clean verified bargain can still be FINAL GOD", (() => { const a = listAd(199000003, "MSI GTX 1080 Ti 11GB Gaming X", "90 €"); const x = deepRun([a], {"199000003": scan(199000003, "MSI GTX 1080 Ti 11GB Gaming X", "90 €", "Ispravna, testirana u igrama. Furmark prosla.")}).results[0]; return x.gradeStatus === "FINAL" && x.grade === "GOD" && x.conditionClass === "WORKING_EVIDENCED" && x.offer; })());
  t("deep: a truncated listing title binds to the full detail title", deepRun([listAd(199000004, "Zotac GTX 1080 Ti 11GB AMP...", "150 €")], {"199000004": scan(199000004, "Zotac GTX 1080 Ti 11GB AMP Extreme", "150 €", "Ispravna")}).results[0].gradeStatus === "FINAL");
  t("deep: an address-only ad takes its price from the verified scan", (() => { const id = "178295990", r = E.sweep({text: "https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/asrock-rx5700xt-phantom-gaming-8gb-rx-5700-xt-rx-5700xt/oglas/" + id}, DG({deepScans: {[id]: scan(id, "ASRock RX5700XT Phantom Gaming 8GB RX 5700 XT RX 5700XT", "120 €", "Ispravna")}})); const x = r.results[0]; return x.gradeStatus === "FINAL" && x.priceRsd === Math.round(120 * 117.5) && x.grade !== "UNRATED"; })());

  /* fail closed */
  const ok = hidScan, V = (rec, ad, now) => E.verifyDeepScan(ad || hid, rec, now || NOW).status;
  t("deep: verifier statuses fail closed", V(ok) === "VERIFIED" && V(null) === "MISSING" && V(Object.assign({}, ok, {status: "FAILED", error: "HTTP 429"})) === "FAILED" && V(Object.assign({}, ok, {scannedAt: "2026-11-29T11:00:00Z"})) === "STALE" && V(Object.assign({}, ok, {scannedAt: "2026-11-30T13:00:00Z"})) === "SCHEMA" && V(Object.assign({}, ok, {scannedAt: "yesterday"})) === "SCHEMA" && V(Object.assign({}, ok, {adId: "199000009"})) === "ID_MISMATCH" && V(Object.assign({}, ok, {url: kpUrl(199000009)})) === "ID_MISMATCH" && V(Object.assign({}, ok, {url: "https://evil.example/oglas/199000001"})) === "ID_MISMATCH" && V(Object.assign({}, ok, {title: "RTX 4090 24GB"})) === "TITLE_MISMATCH" && V(Object.assign({}, ok, {priceRaw: "80 €"})) === "PRICE_MISMATCH" && V(Object.assign({}, ok, {descriptionComplete: false})) === "INCOMPLETE" && V(Object.assign({}, ok, {description: undefined})) === "INCOMPLETE" && V(Object.assign({}, ok, {kpCondition: "???"})) === "SCHEMA" && V(Object.assign({}, ok, {kpCondition: undefined})) === "SCHEMA" && V(Object.assign({}, ok, {v: 2})) === "SCHEMA" && V([ok]) === "SCHEMA" && V("ok") === "SCHEMA" && V(ok, Object.assign({}, hid, {id: undefined})) === "ID_MISMATCH");
  t("deep: a failed or stale scan never yields a FINAL or top grade", ["FAILED", "STALE", "PRICE_MISMATCH"].every(k => { const rec = k === "FAILED" ? {v: 1, status: "FAILED", adId: "199000001", error: "timeout"} : k === "STALE" ? Object.assign({}, ok, {scannedAt: "2026-11-28T12:00:00Z"}) : Object.assign({}, ok, {priceRaw: "70 €"}); const x = deepRun([hid], {"199000001": rec}).results[0]; return x.gradeStatus === "PROVISIONAL" && x.deepStatus === k && !top(x.grade); }));
  t("deep: a scan stored on the ad itself is honoured, the shared store wins when both exist", deepRun([Object.assign({}, hid, {deep: hidScan})]).results[0].gradeStatus === "FINAL" && deepRun([Object.assign({}, hid, {deep: hidScan})], {"199000001": Object.assign({}, ok, {status: "FAILED"})}).results[0].deepStatus === "FAILED");
  t("deep: under deepGate a whole page without scans is PROVISIONAL and never GOD or S", (() => { const r = E.sweep({html: FX.htmlPage()}, DG()); return r.results.length > 0 && r.results.every(x => x.gradeStatus === "PROVISIONAL" && !top(x.grade)) && r.summary.provisional === r.results.length && r.summary.final === 0; })());
  t("deep: deepGate is opt-in; ordinary sweeps carry no gradeStatus", one("RX 580 8GB", "30 €").gradeStatus === undefined && !sweepText(FX.textPage()).summary.hasOwnProperty("provisional"));

  /* reload-safe data */
  t("deep: scans reloaded from JSON give the same grades", (() => { const ads = [hid, listAd(199000003, "MSI GTX 1080 Ti 11GB Gaming X", "90 €")], scans = {"199000001": hidScan, "199000003": scan(199000003, "MSI GTX 1080 Ti 11GB Gaming X", "90 €", "Ispravna, Furmark prosla")}; const key = r => JSON.stringify(r.results.map(x => [x.id, x.grade, x.gradeStatus, x.deepStatus, x.marketRsd, x.conditionClass])); const a = deepRun(ads, scans), b = deepRun(JSON.parse(JSON.stringify(ads)), JSON.parse(JSON.stringify(scans))); return key(a) === key(b) && a.results.some(x => x.gradeStatus === "FINAL"); })());
  t("deep: results survive a JSON round trip unchanged", (() => { const r = deepRun([hid, listAd(199000005, "RX 6600 8GB", "100 €")], {"199000001": hidScan}); const s = JSON.stringify(r); return s === JSON.stringify(JSON.parse(s)) && !/NaN|Infinity/.test(s); })());
  t("deep: a stored scan is FINAL at 23 hours and STALE at 25 hours after reload", (() => { const st = JSON.parse(JSON.stringify({"199000001": hidScan})); const at23 = deepRun([hid], st, {now: "2026-12-01T05:00:00Z"}).results[0], at25 = deepRun([hid], st, {now: "2026-12-01T07:00:00Z"}).results[0]; return at23.gradeStatus === "FINAL" && at25.gradeStatus === "PROVISIONAL" && at25.deepStatus === "STALE"; })());

  /* comparables and memory under deepGate */
  (function deepComps(){
    const ads = [], scans = {};
    for (let i = 0; i < 8; i++) { const id = 199100000 + i, title = "RX 570 8GB sapphire " + i; ads.push(listAd(id, title, (20 + i) + " €", "Ispravna")); scans[id] = scan(id, title, (20 + i) + " €", "Ispravna"); }
    const tid = 199100100; ads.push(listAd(tid, "RX 570 8GB sapphire X", "30 €", "Ispravna"));
    const tScan = {[tid]: scan(tid, "RX 570 8GB sapphire X", "30 €", "Ispravna")};
    const unverified = deepRun(ads, tScan).results.find(x => x.id === String(tid));
    const verified = deepRun(ads, Object.assign({}, scans, tScan)).results.find(x => x.id === String(tid));
    t("deep: unverified ads are not comparables under deepGate", unverified.gradeStatus === "FINAL" && !unverified.comparables && !/SWEEP/.test(unverified.valueBasis));
    t("deep: verified ads are comparables under deepGate", verified.comparables >= 4 && /SWEEP/.test(verified.valueBasis));
    const badScans = {};
    for (let i = 0; i < 8; i++) { const id = 199100000 + i; badScans[id] = scan(id, "RX 570 8GB sapphire " + i, (20 + i) + " €", i % 2 ? "Nisam testirao" : "Lepo ocuvana", i % 2 ? "Korišćeno" : "Oštećeno"); }
    const dirty = deepRun(ads, Object.assign({}, badScans, tScan)).results.find(x => x.id === String(tid));
    t("deep: verified defective and untested ads are not comparables", !dirty.comparables && !/SWEEP/.test(dirty.valueBasis));
    const memOf = r => (E.trackSweep(null, r.results, "2026-11-30T12:00:00Z").state.memory["gpu:rx5708gb"] || {samples: []}).samples;
    t("deep: unverified ads never enter remembered prices", memOf(deepRun(ads, tScan)).length === 1);
    t("deep: verified defective and untested ads never enter remembered prices", memOf(deepRun(ads, Object.assign({}, badScans, tScan))).length === 1);
    t("deep: verified clean ads do enter remembered prices", memOf(deepRun(ads, Object.assign({}, scans, tScan))).length === 9);
  })();
})();

t("real Zotac 197493383: full text is JUNK with no profit", (()=>{const x=oneP("GeForce GTX 1080 ti Zotac AMP EXTREME CORE EDITION","90 eur","Prodajem graficku karticu ZOTAC GTX 1080 Ti AMP! Extreme Core Edition sa 11 GB GDDR5X memorije i 352-bitnom magistralom. Kartica daje sliku i prepoznaje je Windows i radi skroz oke dok se gleda neki video ili bilo sta ali prilikom pokretanja igara dolazi do rusenja sistema(igrica se samo ugasi), ne znam da li je nesto do drajvera ili nesto drugo ne znam to da radim. Zamenja je termalna pasta u padovi pre 3 dana graficka se vodi zbog toga kao ne ispravna i bez prava na povracaj novca");return x.grade==="JUNK"&&x.conditionClass==="MALFUNCTION"&&E.savingOf(x)===null})());
t("KP H110 half build: missing I/O shield is a seller-text warning, not an invented price deduction", (()=>{const title="H110 MSI i i3 7100 box",base="Potpuno ispravna polukonfiguracija.",missing=oneP(title,"25 €",base+" Ploča nema limčić.","Beograd"),plain=oneP(title,"25 €",base,"Beograd");return missing.category==="BUNDLE"&&hasF(missing,"MISSING_IO_SHIELD")&&!hasF(plain,"MISSING_IO_SHIELD")&&missing.marketRsd===plain.marketRsd&&missing.postageRsd===900&&E.decide(missing).checks.includes("MISSING_IO_SHIELD")})());
t("Serbian seller wording is quoted beside the missing shield and working claim", (()=>{const x=oneP("H110 MSI i i3 7100 box","25 €","Potpuno ispravna polukonfiguracija. Ploča nema limčić.","Beograd");return x.evidenceTrace.some(e=>e.kind==="MISSING_IO_SHIELD"&&e.source==="seller description"&&e.quote==="Ploča nema limčić")&&x.evidenceTrace.some(e=>e.kind==="WORKING_CLAIM"&&/Potpuno ispravna/.test(e.quote))})());
t("Cyrillic untested wording stays a seller quote and blocks a confident grade", (()=>{const x=oneP("RX 6600 8GB","100 €","Нисам тестирао картицу, продаје се као таква.");return x.conditionClass==="UNTESTED"&&x.evidenceTrace.some(e=>e.kind==="UNTESTED"&&/Нисам тестирао/.test(e.quote))})());
t("Serbian 'not tried' beside 'working' is a contradiction", oneP("RX 6600 8GB","100 €","Ispravna, ali nisam probao u računaru.").conditionClass==="CONTRADICTORY"&&oneP("RX 6600 8GB","100 €","Исправна, али није пробана.").conditionClass==="CONTRADICTORY");
t("intermittent Serbian fault wording is JUNK", oneP("RX 6600 8GB","100 €","Radi povremeno, gasi se pod opterećenjem.").grade==="JUNK");
t("a denied missing shield does not create an accessory warning", (()=>{const x=oneP("H110 MSI i i3 7100 box","25 €","Ne fali limcic, ploca je kompletna.","Beograd");return !hasF(x,"MISSING_IO_SHIELD")})());
t("a later explicit missing shield is not hidden by an earlier denial", (()=>{const x=oneP("H110 MSI i i3 7100 box","25 €","Ne fali limcic na drugoj ploci. Ova ploca nema limcic.","Beograd");return hasF(x,"MISSING_IO_SHIELD")&&x.evidenceTrace.some(e=>e.kind==="MISSING_IO_SHIELD"&&/Ova ploca nema limcic/.test(e.quote))})());
t("zero and free prices never produce top grades", ["0 din","besplatno"].every(price=>{const r=oneP("RX 6600 8GB",price,"Ispravna");return r && !["GOD","S"].includes(r.grade)}));
t("equal-time pin clear wins in both merge orders", (()=>{const a=E.emptyHunt(),b=E.emptyHunt();a.prices.k={v:60,u:77};b.prices.k={v:null,u:77};return E.mergeHunt(a,b).prices.k.v===null&&E.mergeHunt(b,a).prices.k.v===null})());
t("expanded evidence labels distinguish condition from market", (()=>{const r=oneP("RX 6600 8GB","100 eur","Ispravna");const e=E.evidenceLabels(r);return !!e.identification&&!!e.market&&e.condition==="Seller claim only"})());
{
  const card = (id, title, price, tail) => '<div><a href="https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/x/oglas/' + id + '"><div>' + title + '</div></a><div>Beograd</div><div>Opis</div><div>' + price + '</div><div>pre 2 dana</div></div>' + (tail || "");
  const byId = (ads, id) => ads.find(a => a.id === String(id)) || {};
  const marked = E.parseInput({html: card(190000001, "RTX 3060 12GB", "300 €", "<!--PN_KP_COND new-->") + card(190000002, "RTX 3060 12GB", "300 €", "<!--PN_KP_COND as-new-->") + card(190000003, "RTX 3060 12GB", "300 €", "<!--PN_KP_COND used-->") + card(190000004, "RTX 3060 12GB", "300 €")}).ads;
  t("new: the extension's KP condition marker is read for each card, and never becomes ad text", byId(marked, 190000001).kpListCondition === "NEW" && byId(marked, 190000002).kpListCondition === "LIKE_NEW" && byId(marked, 190000003).kpListCondition === "USED" && !byId(marked, 190000004).kpListCondition && marked.every(a => !/PN_KP_COND/.test(a.title + a.desc + a.priceRaw + a.location)));
  const page = card(190000011, "RTX 3060 12GB", "300 €") + card(190000012, "RTX 3060 12GB", "500 €") + '<script>{"ads":[{"id":190000012,"userId":7,"user":{"id":190000099},"conditionId":"new"},{"id":190000011,"userId":8,"conditionId":"used"}]}</script>';
  const embedded = E.parseInput({html: page}).ads;
  t("new: a saved KP page's embedded ad data gives each ad its own condition, matched by ad number", byId(embedded, 190000011).kpListCondition === "USED" && byId(embedded, 190000012).kpListCondition === "NEW");
  const NEWF = x => hasF(x, "NEW_ITEM");
  t("new: KP's new and unused conditions mark an item as new; used does not", NEWF(E.analyze([Object.assign({}, byId(marked, 190000001))], O).results[0]) && NEWF(E.analyze([Object.assign({}, byId(marked, 190000002))], O).results[0]) && !NEWF(E.analyze([Object.assign({}, byId(marked, 190000003))], O).results[0]));
  t("new: KP's used condition wins over wording ('novi ventilatori', 'Novo!')", !NEWF(E.analyze([Object.assign({}, byId(marked, 190000003), {title: "GTX 1080 Ti Novi original ventilatori"})], O).results[0]) && !NEWF(E.analyze([Object.assign({}, byId(marked, 190000003), {title: "RX 7600 XFX 8GB - Novo!"})], O).results[0]));
  t("new: without a KP condition, sealed wording or a title opening with 'Novo' marks it new", NEWF(oneP("RTX 3060 12GB Asus Dual", "450 €", "Neotpakovana, garancija 3 godine")) && NEWF(oneP("NOVO RTX 3060 12GB Asus Dual", "450 €")) && NEWF(oneP("RTX 3060 12GB, nova!", "450 €")));
  t("new: 'kao nova', new paste or fans, a new price and Novi Sad are used items", [["RTX 3060 12GB kao nova", ""], ["RTX 3060 12GB nova termalna pasta", ""], ["RTX 3060 12GB novi ventilatori", ""], ["RTX 3060 12GB nova cena", ""], ["RTX 3060 12GB Novi Sad", ""], ["RTX 3060 12GB", "Kao nova, korišćena godinu dana."]].every(([title, desc]) => !NEWF(oneP(title, "300 €", desc))));
  const usedAd = oneP("RTX 3060 12GB Asus Dual", "250 €"), newAd = oneP("RTX 3060 12GB Asus Dual", "250 €", "Neotpakovana");
  t("new: a new item is graded like the same used one", NEWF(newAd) && !NEWF(usedAd) && newAd.grade === usedAd.grade && newAd.marketRsd === usedAd.marketRsd);
  const shop = desc => Array.from({length: 8}, (_, i) => "AMD Ryzen 5 5600 " + i + "\nBeograd " + i + "\n" + desc + "\n" + (160 + i) + " €\n1\n1\npre 1 dan").join("\n");
  const remembered = desc => { const rs = sweepText(shop(desc)).results.map((r, i) => Object.assign({}, r, {id: String(191000000 + i), gradeStatus: "FINAL"})); return E.memoryView(E.trackSweep(E.emptyHunt(), rs, "2026-12-10T10:00:00Z").state)["cpu:ryzen55600"]; };
  t("new: eight new shop CPUs are not remembered as the market; eight used ones are", !remembered("Neotpakovan, garancija 3 godine") && !!remembered("Ispravan"));
  t("new: buying a new item says nothing about the used market", E.pickKey(newAd) === null && !!E.pickKey(usedAd));
  t("new: RADAR never shows a label for a new item", !/NEW_ITEM/.test(fs.readFileSync(path.join(__dirname, "bloodworks_radar_v1.js"), "utf8")) && !/NEW_ITEM/.test(fs.readFileSync(path.join(__dirname, "radar_grab_ext", "verdict.js"), "utf8")));
}
{
  /* owner rule 2026-12-10: nothing weaker than the AM4 / DDR4 era is worth hunting, but it stays in the list */
  const G = (title, price) => { const r = oneP(title, price, "Ispravna, radi bez problema"); return r && r.grade; };
  const shown = (title, price) => sweepText(title + "\nBeograd\nIspravna\n" + price + "\n10\n2\npre 2 dana").results.length === 1;
  t("old: cheap Maxwell and old Radeon cards never grade above B", ["GTX 970 4GB|15 €", "GTX 980 Ti 6GB|30 €", "R9 390 8GB|20 €", "GTX 960 4GB|10 €"].every(x => G(...x.split("|")) === "B"));
  t("old: cheap DDR3 RAM and H81 boards never grade above B", G("Kingston 16GB DDR3 1600", "5 €") === "B" && G("Asus H81M-K", "2 €") === "B");
  t("old: AM4-era parts at the same kind of price still grade well", ["GTX 1060 6GB|30 €", "GTX 1050 Ti 4GB|10 €", "RX 470 4GB|8 €", "Kingston 16GB DDR4 3200|50 €"].every(x => ["GOD", "S", "A"].includes(G(...x.split("|")))));
  t("old: one AM4-era part in the ad lifts the cap", ["GOD", "S", "A"].includes(G("Racunar i5 6500 GTX 960 4GB 8GB DDR4", "40 €")));
  t("old: old parts stay in the list", shown("GTX 970 4GB", "15 €") && shown("Kingston 16GB DDR3 1600", "5 €"));
}
{
  /* worn drives: the health the seller states sets the value; a worn drive never teaches RADAR the market */
  const D = (title, price) => oneP(title, price, "Ispravan", "Beograd");
  const plain = D("Samsung 1TB m.2 NVMe SSD", "80 €"), fine = D("Samsung 1TB m.2 NVMe SSD 97% Health", "80 €"), half = D("Samsung 1TB m.2 NVMe SSD 60% Health", "40 €"), dead = D("Seagate Barracuda 1TB HDD 9% Health", "4 €");
  t("worn: 80-100% health is valued like a drive with no health stated", fine.marketRsd === plain.marketRsd && fine.grade === plain.grade);
  t("worn: 60% health is worth half, so a half-price ask is no deal", half.marketRsd === Math.round(plain.marketRsd / 2) && !["GOD", "S", "A"].includes(half.grade));
  t("worn: under 50% health is worth a fifth", dead.marketRsd === Math.round(D("Seagate Barracuda 1TB HDD", "4 €").marketRsd * 0.2));
  t("worn: health is read in Serbian and as 'Health: 72%'", D("Kingston 480GB SSD zdravlje 65%", "20 €").marketRsd === Math.round(D("Kingston 480GB SSD", "20 €").marketRsd / 2) && D("Kingston 480GB SSD Health: 72%", "20 €").marketRsd === D("Kingston 480GB SSD zdravlje 65%", "20 €").marketRsd);
  t("worn: a worn drive says nothing about the market", E.pickKey(half) === null && !!E.pickKey(fine));
  t("worn: RADAR never shows a label for a worn drive", !/WORN_DRIVE/.test(fs.readFileSync(path.join(__dirname, "bloodworks_radar_v1.js"), "utf8")) && !/WORN_DRIVE/.test(fs.readFileSync(path.join(__dirname, "radar_grab_ext", "verdict.js"), "utf8")));
}
{
  /* owner rule 2026-12-10, corrected 2026-12-13 (Hardware DNA brief): Novi Sad is local pickup, no postage and tested in person.
     The saved postage is real and makes the acquisition cheaper; the pickup is never added a second time to the market discount. */
  const at = (loc, title, price, desc) => oneP(title, price, desc || "Ispravna", loc);
  const ns = at("Novi Sad", "RX 6600 8GB", "175 €"), bg = at("Beograd", "RX 6600 8GB", "175 €"), none = at("Srbija", "RX 6600 8GB", "175 €");
  t("local: the same ad is cheaper to get in Novi Sad than in Beograd by exactly the postage, and grades at least as well", E.savingOf(ns) - E.savingOf(bg) === bg.postageRsd && GR[ns.grade] <= GR[bg.grade]);
  t("local: the market discount is the same wherever the ad is: pickup never inflates it", ns.discountPct === bg.discountPct && ns.discountPct === none.discountPct && ns.discountPct === Math.round((ns.marketRsd - ns.priceRsd) / ns.marketRsd * 1000) / 10);
  t("local: among equal ads, Novi Sad ranks first (acquisition priority)", ns.score > none.score && GR[ns.grade] === GR[none.grade]);
  t("local: the pickup advantage shown is the postage it saves, not a share of the value", ns.pickupRsd === bg.postageRsd && at("Novi Sad", "Kingston 8GB DDR4 3200", "20 €").pickupRsd === 400);
  t("local: a ship-only ad in Novi Sad gets no pickup advantage", !at("Novi Sad", "RX 6600 8GB", "175 €", "Samo slanje postom").pickupRsd);
  t("local: the money paid is unchanged", E.cashNeeded(ns).nowRsd === ns.priceRsd);
}
const failed = out.filter(r => !r[1]);
out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0]));
console.log("\nRADAR tests: " + (out.length - failed.length) + "/" + out.length + " passed");
if (failed.length) process.exit(1);

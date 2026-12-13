"use strict";
/* BLOODWORKS RADAR — Hardware DNA regression tests (owner brief, 2026-12-13).
   Exact models before headline specs, valuation confidence that limits the grade, a market discount that is never
   inflated by local pickup, and human corrections that are kept apart from market values. */
const fs = require("fs");
const path = require("path");
const DIR = __dirname;
const J = f => JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8"));
const hardware = J("profitnode_hardware_ratings_v1.json"), gpuMaster = J("profitnode_gpu_master_registry_v4.json"), motherboards = J("profitnode_motherboard_catalog_v1.json");
const TIERS = ["POOR", "COMMON", "UNCOMMON", "RARE", "EPIC", "LEGENDARY", "ARTIFACT"], GM = [5, 10, 24, 44, 69, 94, 100], CM = [29, 44, 59, 74, 87, 96, 100];
const tn = (s, m) => TIERS[m.findIndex(x => s <= x)];
const catalog = {
  cpus: hardware.cpus.map(c => Object.assign({}, c, {pn_tier: tn(c.overall, CM)})),
  gpus: gpuMaster.entries.map(g => Object.assign({}, g, {overall: g.score, pn_score: g.score, pn_tier: tn(g.score, GM)})),
  boards: motherboards.boards
};
const DNA = require("./radar_hwdna_v1.js");
const E = require("./radar_engine_v1.js");
const O = {catalog, gpuRules: J("profitnode_gpu_aliases_v4.json")};
const GR = E.GRADE_RANK;

const out = [];
const t = (name, ok, detail) => out.push([name, !!ok, ok ? "" : detail === undefined ? "" : JSON.stringify(detail)]);
let n = 0;
const ad = (title, price, opts) => {
  opts = opts || {};
  const id = String(199000000 + (++n));
  const r = E.analyze([{id, url: "https://www.kupujemprodajem.com/kompjuteri-desktop/" + (opts.section || "napajanja") + "/x/oglas/" + id, title, desc: opts.desc == null ? "Ispravno." : opts.desc, priceRaw: price, location: opts.city || "Beograd", age: "danas"}], O);
  return r.results[0] || r.excluded[0];
};
const psu = (title, price, opts) => ad(title, price, opts);
const dnaOf = r => (r.components || []).map(c => c.dna).find(Boolean) || null;
const capped = (r, re) => (r.gradeCaps || []).some(c => re.test(c.why));
const notAbove = (g, max) => GR[g] >= GR[max];

/* ---------- 1. the confirmed case: Antec EarthWatts EA-750, 2.800 din, Novi Sad ---------- */
const cases = J("radar_hwdna_cases.json").cases;
{
  const c = cases.find(x => x.id === "hwdna-001-antec-ea750");
  const r = psu(c.title, c.price, {city: c.location, desc: c.desc}), d = dnaOf(r);
  t("Antec: the exact model is identified, as a legacy design", d && d.model === c.expect.model && d.generation === c.expect.generation, d);
  t("Antec: grade is B at most (was A)", notAbove(r.grade, c.expect.gradeNotBetterThan), r.grade);
  t("Antec: the market discount compares asking with value only, no pickup credit", r.discountPct === Math.round((r.marketRsd - 2800) / r.marketRsd * 1000) / 10 && r.localRsd == null && r.saving === r.marketRsd - 2800, {d: r.discountPct, m: r.marketRsd, s: r.saving});
  t("Antec: local pickup is shown as the postage it saves, never added to the discount", r.pickupRsd === 700 && !r.postageRsd && r.acquisitionRsd === 2800);
  t("Antec: legacy recognition lowers the value below the generic 750W rule", r.marketRsd < c.before.valueRsd * 0.6, r.marketRsd);
  t("Antec: the most to pay rests on the model's value, not the asking price", !r.offer || (r.offer.maxRsd <= c.expect.maxRsdAtMost && r.offer.maxRsd < 2800), r.offer);
  t("Antec: what is not known is said (build date, modular cables, seller's claim)", c.expect.missingInfoMentions.every(w => (r.missingInfo || []).some(m => m.indexOf(w) >= 0)), r.missingInfo);
  t("Antec: the seller's 'ispravno' stays a claim, never verified", r.conditionClass !== "WORKING_EVIDENCED" && r.assessment.risk !== "LOW", r.conditionClass);
  t("Antec: within the owner's provisional range (estimate, used as a bound only)", r.marketRsd >= c.human.fairValueRsd * 0.8 && r.marketRsd <= c.human.fairValueRsd * 1.2, r.marketRsd);
  const cheap = psu(c.title, "1.200 din", {city: c.location, desc: c.desc});
  t("Antec at 1.200 din: still B at most, and the legacy limit is recorded", notAbove(cheap.grade, "B") && capped(cheap, /Legacy power supply/), {g: cheap.grade, caps: cheap.gradeCaps});
  t("Antec: not suitable for GOODWILL (legacy, unknown history), still fine for the Vault", r.assessment.purpose.goodwill === "NO" && /legacy/i.test(r.assessment.purpose.goodwillWhy));
}

/* ---------- 2. PSU identity, generations, aliases ---------- */
{
  const modern = psu("Corsair RM750x 750W Gold modularno napajanje", "5.000 din");
  t("modern reputable 750W (RM750x): exact model, MEDIUM confidence, can grade above B", modern.confidence === "MEDIUM" && GR[modern.grade] < GR.B, {g: modern.grade, c: modern.confidence});
  const generic = psu("Napajanje 750W", "1.200 din");
  t("unknown generic 750W: LOW confidence and never above B, with the reason", generic.confidence === "LOW" && notAbove(generic.grade, "B") && capped(generic, /Generic value only/), {g: generic.grade, caps: generic.gradeCaps});
  t("unknown generic 750W: says the exact model is not identified", (generic.missingInfo || []).some(m => /not identified/.test(m)));
  const legacyHx = psu("Corsair CMPSU-1000HX 1000W napajanje", "3.000 din");
  t("legacy premium 1000W (CMPSU-1000HX): identified as legacy, held at B", dnaOf(legacyHx) && dnaOf(legacyHx).generation === "LEGACY" && notAbove(legacyHx.grade, "B") && capped(legacyHx, /Legacy/), {d: dnaOf(legacyHx), g: legacyHx.grade});
  const hxCheap = psu("Corsair CMPSU-1000HX 1000W napajanje", "1.000 din");
  t("legacy 1000W at a price that alone grades better than B: held at B, and the verdict says why", GR[hxCheap.priceGrade] < GR.B && hxCheap.grade === "B" && /Legacy power supply/.test(hxCheap.verdict), {g: hxCheap.grade, p: hxCheap.priceGrade, v: hxCheap.verdict});
  const hx = psu("Corsair HX1000 1000W napajanje", "3.000 din");
  t("alias: plain 'HX1000' is not assumed to be the 2008 unit", !dnaOf(hx));
  const ea = psu("Antec EarthWatts EA-750 napajanje", "2.000 din"), green = psu("Antec EarthWatts EA-750 Green napajanje", "2.000 din"), gold = psu("Antec EarthWatts Gold Pro 750W napajanje", "2.000 din");
  t("same maker, family and wattage, three generations: three identities", dnaOf(ea).id === "antec-ea750" && dnaOf(green).id === "antec-ea750-green" && dnaOf(gold).id === "antec-ea750g-pro", [dnaOf(ea), dnaOf(green), dnaOf(gold)].map(x => x && x.id));
  t("...and three different values, newest highest", ea.marketRsd < green.marketRsd && green.marketRsd < gold.marketRsd, [ea.marketRsd, green.marketRsd, gold.marketRsd]);
  t("alias: 'EA-750G Pro' is the Gold Pro, not the legacy EA-750", dnaOf(psu("Antec EA-750G PRO napajanje", "3.000 din")).id === "antec-ea750g-pro");
  t("alias: another wattage of the family is not matched to the 750 W record", !dnaOf(psu("Antec EarthWatts EA-650 650W napajanje", "2.000 din")));
  t("unknown exact model ('Antec 750W'): generic value, LOW confidence", !dnaOf(psu("Antec 750W napajanje", "2.000 din")) && psu("Antec 750W napajanje", "2.000 din").confidence === "LOW");
}

/* ---------- 3. condition: missing cables, uncertain cables, faults, unverified claims ---------- */
{
  const noCab = psu("Corsair RM750x 750W Gold napajanje", "3.000 din", {desc: "Ispravno, bez modularnih kablova."});
  t("confirmed missing modular cables: grade B at most, with the reason", noCab.flags.includes("NO_CABLES") && notAbove(noCab.grade, "B") && capped(noCab, /cables are missing/), {g: noCab.grade, f: noCab.flags});
  const unsure = psu("Antec EarthWatts EA-750 napajanje", "1.500 din", {desc: "Ispravno."});
  t("uncertain cable completeness is listed as missing information, not treated as missing cables", !unsure.flags.includes("NO_CABLES") && (unsure.missingInfo || []).some(m => /modular cable/.test(m)));
  const smoke = psu("Corsair RM750x 750W napajanje", "2.000 din", {desc: "Radi, ali ponekad dimi i iskri."});
  t("confirmed electrical danger (smoke, sparks): JUNK, no offer", smoke.grade === "JUNK" && smoke.flags.includes("PSU_UNSAFE") && !smoke.offer, {g: smoke.grade, f: smoke.flags});
  const dead = psu("Corsair RM750x 750W napajanje ne radi", "1.000 din", {desc: "Ne radi, za delove."});
  t("stated fault: JUNK", dead.grade === "JUNK");
  const unknownCond = psu("Corsair RM750x 750W napajanje", "5.000 din", {desc: "Prodajem napajanje."});
  t("unknown condition is not a defect: graded on price, condition listed as not known", unknownCond.grade !== "JUNK" && (unknownCond.missingInfo || []).some(m => /Condition not stated|seller's claim/.test(m)), {g: unknownCond.grade, m: unknownCond.missingInfo});
  const claimed = psu("Corsair RM750x 750W napajanje ispravno testirano", "5.000 din", {desc: "Potpuno ispravno, testirano, radi savrseno."});
  t("seller's 'tested, working' does not raise the valuation confidence", claimed.confidence === unknownCond.confidence);
}

/* ---------- 4. P0 maths: local pickup and postage are each counted once ---------- */
{
  const ns = psu("Corsair RM750x 750W Gold napajanje", "5.000 din", {city: "Novi Sad"}), bg = psu("Corsair RM750x 750W Gold napajanje", "5.000 din", {city: "Beograd"});
  t("local vs postal: same market discount", ns.discountPct === bg.discountPct);
  t("local vs postal: acquisition differs by exactly the postage", bg.acquisitionRsd - ns.acquisitionRsd === bg.postageRsd && ns.acquisitionRsd === ns.priceRsd);
  t("local vs postal: the gap differs by exactly the postage (no extra credit)", ns.saving - bg.saving === bg.postageRsd);
  t("local vs postal: the most to pay differs by exactly the postage", !ns.offer || !bg.offer || E.goodPrice(ns) - E.goodPrice(bg) === bg.postageRsd);
  const gpuNs = ad("RX 6600 8GB", "150 €", {city: "Novi Sad", section: "graficke-kartice"}), gpuBg = ad("RX 6600 8GB", "150 €", {city: "Beograd", section: "graficke-kartice"});
  t("other categories (GPU): local pickup never inflates the discount either", gpuNs.discountPct === gpuBg.discountPct && gpuNs.saving - gpuBg.saving === gpuBg.postageRsd && gpuNs.localRsd == null);
  const cpuNs = ad("Ryzen 5 5600", "80 €", {city: "Novi Sad", section: "procesori"}), ramNs = ad("Kingston Fury 16GB DDR4 3200", "20 €", {city: "Novi Sad", section: "memorije"});
  t("other categories (CPU, RAM): discount = (value - asking) / value", [cpuNs, ramNs].every(r => r.discountPct === Math.round((r.marketRsd - r.priceRsd) / r.marketRsd * 1000) / 10), [cpuNs.discountPct, ramNs.discountPct]);
}

/* ---------- 5. confidence limits the grade; existing behaviour for well-known models ---------- */
{
  const huge = psu("Napajanje 1000W", "1.500 din");
  t("high apparent discount with LOW confidence: never S or GOD", huge.confidence === "LOW" && notAbove(huge.grade, "B") && GR[huge.priceGrade] < GR.B, {g: huge.grade, p: huge.priceGrade});
  const gpu = ad("RX 6600 8GB", "120 €", {section: "graficke-kartice"});
  t("a known GPU at a big discount still reaches S or GOD (exact model, reference value)", GR[gpu.grade] <= GR.S && gpu.confidence !== "LOW", {g: gpu.grade, c: gpu.confidence});
  const old = ad("RX 580 8GB", "45 €", {section: "graficke-kartice"}), modern = ad("RTX 4060 8GB", "45 €", {section: "graficke-kartice"});
  t("RX 580 8GB and RTX 4060 8GB are not valued alike because both have 8 GB", modern.marketRsd > old.marketRsd * 3, [old.marketRsd, modern.marketRsd]);
  const cpu = ad("Ryzen 5 5600", "60 €", {section: "procesori"});
  t("a known CPU keeps an exact-model confidence", cpu.confidence !== "LOW" && GR[cpu.grade] <= GR.A, {g: cpu.grade, c: cpu.confidence});
  const ram = ad("Kingston Fury 16GB DDR4 3200", "25 €", {section: "memorije"});
  t("DDR4 RAM valued from its kit reference is MEDIUM, not LOW", ram.confidence === "MEDIUM", ram.confidence);
  const board = ad("ASRock B450M Pro4 R2.0", "30 €", {section: "maticne-ploce"}), chip = ad("B450 maticna ploca", "20 €", {section: "maticne-ploce"});
  t("motherboard: a catalog board is valued with more confidence than a chipset-only ad", DNA.CONF_RANK[board.confidence] < DNA.CONF_RANK[chip.confidence] || chip.confidence === "LOW", [board.confidence, chip.confidence]);
  t("every graded ad carries six separate judgements", ["hardware", "price", "convenience", "confidence", "risk", "resale"].every(k => k in gpu.assessment));
}

/* ---------- 6. corrections: recorded, kept apart from market values ---------- */
{
  const r = psu("Antec EarthWatts EA-750 750W napajanje ispravno", "2.800 din", {city: "Novi Sad"});
  const est = E.correctionRecord(r, {valueRsd: 2500, grade: "B", maxRsd: 2000, reasons: "Legacy model, cables unconfirmed", evidence: "ESTIMATE"}, "2026-12-13T10:00:00Z");
  t("correction keeps the original assessment beside the corrected one", est.original.valueRsd === r.marketRsd && est.original.grade === r.grade && est.corrected.valueRsd === 2500 && est.corrected.grade === "B" && est.date === "2026-12-13");
  t("an estimate is marked unverified; the engine version is recorded", est.verified === false && /radar-engine-v1\/hwdna-v1/.test(est.engine));
  const sale = E.correctionRecord(r, {grade: "B", reasons: "Bought and resold", evidence: "SALE", purchaseRsd: 1800, resaleRsd: 2600}, "2026-12-20T10:00:00Z");
  t("a real purchase and resale give the realized profit and count as verified", sale.verified && sale.profitRsd === 800);
  const state = E.emptyHunt ? E.emptyHunt() : {corrections: {}};
  state.corrections = {[r.id]: est};
  const again = E.analyze([{id: r.id, url: r.url, title: r.title, desc: "Ispravno.", priceRaw: "2.800 din", location: "Novi Sad", age: "danas"}], Object.assign({}, O, {state}));
  t("a correction never changes the market value of the next sweep", again.results[0].marketRsd === r.marketRsd);
  const merged = E.mergeHunt({corrections: {a: Object.assign({}, est, {u: 1})}}, {corrections: {a: Object.assign({}, est, {u: 2, reasons: "newer"})}});
  t("corrections sync between devices, newest edit wins", merged.corrections.a.reasons === "newer");
  t("verified corrections come first as regression cases", E.correctionCases({corrections: {x: est, y: sale}})[0] === sale);
}

const failed = out.filter(r => !r[1]);
out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0] + (r[1] ? "" : "  " + r[2])));
console.log("\nRADAR HARDWARE DNA: " + (out.length - failed.length) + "/" + out.length + " passed");
if (failed.length) process.exit(1);

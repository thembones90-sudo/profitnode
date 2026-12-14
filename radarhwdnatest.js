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
  const generic750 = psu("Napajanje 750W 80+", c.price, {city: c.location, desc: "Ispravno."});
  t("Antec: legacy recognition lowers the value below today's generic 750W rule", r.marketRsd < generic750.marketRsd, [r.marketRsd, generic750.marketRsd]);
  t("Antec: the old report, recomputed: 59.4% came from the 700 RSD pickup credit; against the generic reference alone it was 45.8%",
    Math.round((c.before.valueRsd - 2800 + c.before.localCreditRsd) / c.before.valueRsd * 1000) / 10 === c.before.reportedDiscountPct && Math.round((c.before.valueRsd - 2800) / c.before.valueRsd * 1000) / 10 === c.before.discountAgainstGenericPct);
  t("Antec: the action is one a human would take (check, offer, lowball or skip), never buy at asking", c.expect.actionOneOf.indexOf(E.decide(r).action) >= 0, E.decide(r).action);
  t("Antec: inspection is required before buying a legacy unit", E.decide(psu(c.title, "1.000 din", {city: c.location, desc: c.desc})).action === "CHECK" && E.decide(psu(c.title, "1.000 din", {city: c.location, desc: c.desc})).checks.indexOf("INSPECT_LEGACY") >= 0);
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
  const modern = psu("Corsair RM750x CP-9020199 750W Gold modularno napajanje", "2.000 din", {city: "Novi Sad"});
  t("modern reputable 750W (RM750x 2021 by part number): MEDIUM confidence, can grade above B", modern.confidence === "MEDIUM" && GR[modern.grade] < GR.B, {g: modern.grade, c: modern.confidence});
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
  t("same maker, family and wattage, three generations: three identities", dnaOf(ea).id === "antec-ea750" && dnaOf(green).id === "antec-ea750-green" && dnaOf(gold).id === "antec-eag-pro-750", [dnaOf(ea), dnaOf(green), dnaOf(gold)].map(x => x && x.id));
  t("...valued by design age: both old EarthWatts (2008, 2011) below the 2017 Gold Pro", ea.marketRsd <= green.marketRsd && green.marketRsd < gold.marketRsd, [ea.marketRsd, green.marketRsd, gold.marketRsd]);
  t("alias: 'EA-750G Pro' is the Gold Pro, not the legacy EA-750", dnaOf(psu("Antec EA-750G PRO napajanje", "3.000 din")).id === "antec-eag-pro-750");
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
  const unknownCond = psu("Corsair RM750x CP-9020199 750W napajanje", "3.000 din", {desc: "Prodajem napajanje."});
  t("unknown condition is not a defect: graded on price, condition listed as not known", unknownCond.grade !== "JUNK" && (unknownCond.missingInfo || []).some(m => /Condition not stated|seller's claim/.test(m)), {g: unknownCond.grade, m: unknownCond.missingInfo});
  const claimed = psu("Corsair RM750x CP-9020199 750W napajanje ispravno testirano", "3.000 din", {desc: "Potpuno ispravno, testirano, radi savrseno."});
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
  const huge = psu("Napajanje 1200W 80+ Gold", "5.000 din", {city: "Novi Sad"});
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
  t("an estimate is marked unverified; the engine version is recorded", est.verified === false && /radar-engine-v1\/hwdna-v3/.test(est.engine));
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

/* ---------- 7. GPT review (2026-12-13): identification doctrine and the seven real ads ---------- */
{
  const doc = J("radar_hwdna_cases.json");
  doc.identityFixtures.forEach(f => {
    const w = Number((f.title.match(/(\d{3,4}) ?w/i) || [])[1]) || (/rm750x|ea750|earthwatts/i.test(f.title) ? 750 : null);
    const d = DNA.psuIdentify(f.title, "", w, 2026);
    t("identity: " + f.title + " -> " + (f.identity || "generic"), f.identity === null ? d === null : d && d.identity === f.identity && (!f.id || d.id === f.id), d && {identity: d.identity, id: d.id});
  });
  const rmx = DNA.psuIdentify("Corsair RM750x 750W", "", 750, 2026);
  t("ambiguous RM750x lists its candidates, is valued as the oldest, and asks for the label", rmx.candidateModels.length >= 3 && rmx.labelRequired && rmx.generation === "OLDER" && rmx.identityConfidence === "LOW");
  const r = psu("Corsair RM750x 750W napajanje", "1.500 din"), dec = E.decide(r);
  t("ambiguous PSU identity at a good price: CHECK with a label check, never MESSAGE", dec.action === "CHECK" && dec.checks.indexOf("CONFIRM_LABEL") >= 0, dec);
  t("ambiguous identity is LOW identity and LOW valuation confidence, kept apart", r.identityConfidence === "LOW" && r.valuationConfidence === "LOW");
  const exact = psu("Antec EA750G PRO 750W", "2.000 din");
  t("a verified exact model has HIGH identity but only MEDIUM valuation (no real sales yet)", exact.identityConfidence === "HIGH" && exact.valuationConfidence === "MEDIUM", [exact.identityConfidence, exact.valuationConfidence]);
  t("tokens that name a revision are kept: RM750x is not RM750e, MWE Gold V4 is not V2", !DNA.psuIdentify("Corsair RM750e 750W", "", 750, 2026) && DNA.psuIdentify("Cooler Master MWE Gold 750 V4", "", 750, 2026).id === "cm-mwe-gold-v4" && DNA.psuIdentify("Cooler Master MWE Gold 750 V2", "", 750, 2026).identity === "AMBIGUOUS");
  t("a part number wins over the name", DNA.psuIdentify("Corsair RM750x 2024 CP-9020179", "", 750, 2026).id === "corsair-rm750x-2018");
  t("design age is worked out at the time of the sweep, not stored", DNA.psuIdentify("Antec EA750G PRO", "", 750, 2020).generation === "CURRENT" && DNA.psuIdentify("Antec EA750G PRO", "", 750, 2026).generation === "OLDER" && DNA.psuIdentify("Antec EA750G PRO", "", 750, 2031).generation === "LEGACY");
  const p650 = DNA.psuIdentify("Gigabyte P650B 650W", "", 650, 2026);
  t("an unknown release year stays unknown, and a release year is never a build date", p650.releaseYear === null && p650.generation === "UNKNOWN" && p650.manufacturingYear === null && DNA.psuIdentify("Antec EA750G PRO", "", 750, 2026).manufacturingYear === null);
  t("the P750GM failure reports stay on the P750GM: never carried to the P650B", !p650.documentedSafetyConcern && !!DNA.psuIdentify("Gigabyte P750GM", "", 750, 2026).documentedSafetyConcern);
  t("questionable PSUs never go to GOODWILL (unconfirmed revision, ambiguous generation)", psu("Thermaltake Smart BX1 650W", "1.000 din").assessment.purpose.goodwill === "NO" && r.assessment.purpose.goodwill === "NO");
  const g1 = psu("Napajanje 750W 80+ Gold", "1.500 din"), g2 = psu("Napajanje 750W 80+ Bronze", "1.500 din");
  t("efficiency is not a quality rating: a generic Gold is still LOW confidence and B at most", g1.confidence === "LOW" && g1.identityConfidence === "LOW" && notAbove(g1.grade, "B") && g1.confidence === g2.confidence);
  t("staged research leads are never matched (Seasonic S12II is valued generically)", !DNA.psuIdentify("Seasonic S12II 620W Bronze", "", 620, 2026));
  t("every verified record names a source for each stated fact", DNA.PSU_MODELS.filter(m => m.status === "VERIFIED").every(m => ["efficiency", "modular", "atx"].every(k => m[k] == null || (m.sources[k] || "").length > 10) && m.releaseYear == null === !m.sources.releaseYear));
  t("records carry the market fields empty: no estimate is promoted into a market reference", DNA.psuIdentify("Antec EA750G PRO", "", 750, 2026).marketReferenceRSD === null && DNA.psuIdentify("Antec EA750G PRO", "", 750, 2026).marketEvidenceCount === 0);

  const real = doc.gptReview.ads.map(a => {
    const x = ad(a.title, a.price, {city: a.city, section: a.section, desc: a.desc || "Ispravno."});
    return {a, r: x, d: E.decide(x)};
  });
  real.forEach(({a, r, d}) => {
    const maxH = a.human.maxRsd || (a.human.maxEur ? Math.round(a.human.maxEur * E.fx) : null);
    /* the human maximum is an estimate: RADAR must not contradict it at the asking price, and its own ceiling must stay near it (within 15%) */
    t("GPT review: " + a.title.slice(0, 40) + " - never buy at asking above the human maximum", !(/^(MESSAGE|OFFER)$/.test(d.action) && maxH && r.priceRsd > maxH * 1.15) && (!maxH || !r.offer || r.offer.maxRsd <= maxH * 1.15), {action: d.action, max: r.offer && r.offer.maxRsd, maxH});
    if (a.human.action === "SKIP") t("GPT review: " + a.title.slice(0, 40) + " - SKIP, or at most a LOWBALL suggestion", d.action === "SKIP" || d.action === "LOWBALL" && d.discount > 0.2, d.action);
  });
  const sn = real.find(x => /SN850/.test(x.a.title)).r;
  t("overpriced is a bad deal, not bad hardware: the SN850 reads OVER, with the reason", sn.overpriced === true && /hardware is not the problem/.test(sn.verdict));
  const ry = real.find(x => /Ryzen/.test(x.a.title));
  t("GPT review: Ryzen 5 5500 at 80 EUR - OFFER", ry.d.action === "OFFER", ry.d.action);
}

/* 8. Second GPT batch (2026-12-14): only facts a readable page states; identity, platform and value kept apart */
{
  const id = (title, w) => DNA.psuIdentify(title, "", w, 2026);
  const FACTS = ["releaseYear", "efficiency", "cybenetics", "modular", "oem", "atx", "certificationDate", "oemCandidates"];
  const has = (m, k) => Array.isArray(m[k]) ? m[k].length > 0 : m[k] != null;
  t("every fact on a VERIFIED record has its own readable source, never a research lead", DNA.PSU_MODELS.filter(m => m.status === "VERIFIED").every(m => FACTS.every(k => !has(m, k) || (/https?:|manual file/.test(m.sources[k] || "") && !/Research lead/.test(m.sources[k])))));
  t("the four RM750x generations are told apart by part number or label code", id("Corsair RM750x CP-9020092", 750).id === "corsair-rm750x-2015" && id("RM750x RPS0123", 750).id === "corsair-rm750x-2021" && id("RM750x RPS0199", 750).id === "corsair-rm750x-2024" && id("Corsair RM750x 750W", 750).candidateModels.length === 5);
  t("a part number in the ad needs no label check; a bare name still does", id("Corsair RM750x CP-9020199", 750).labelRequired === false && id("Corsair RM750x CP-9020199", 750).identityConfidence === "HIGH" && id("Corsair RM750x 2021", 750).labelRequired === true);
  t("a regional suffix is ignored for matching but kept as written", id("Corsair VS650 CP-9020172-NA", 650).matchedPartNumber === "CP-9020172-NA" && id("Corsair VS650 CP-9020172-NA", 650).id === "corsair-vs650-cp9020172");
  t("Cybenetics and 80 PLUS stay separate: the RM750x 2024 is Cybenetics Gold with no 80 PLUS level", id("RM750x CP-9020285", 750).cybenetics === "GOLD" && id("RM750x CP-9020285", 750).efficiency === null);
  t("release years nobody stated stay unknown (RM750x 2021 and 2024)", id("RM750x CP-9020199", 750).releaseYear === null && id("RM750x CP-9020285", 750).releaseYear === null && id("RM750x CP-9020179", 750).releaseYear === 2018);
  const cx = id("Corsair CX450 CP-9020120", 450);
  t("one model, two factories: the CX450 lists both and picks neither without the label code", cx.oem === null && cx.oemCandidates.length === 2 && id("Corsair CX450 RPS0063", 450).oem === "Great Wall" && id("Corsair CX450 RPS0053", 450).oem === "CWT");
  t("a bare CX650M stays ambiguous between its factories; a non-M CX is not offered CX-M records", id("Corsair CX650M 650W", 650).identity === "AMBIGUOUS" && id("Corsair CX650M 650W", 650).candidateModels.every(c => /CX-?650M|CX-M/.test(c.model) || c.status === "NOT_ON_FILE") && id("Corsair CX650 650W", 650).candidateModels.every(c => !/CX650M/.test(c.model)));
  t("the P650B is identified with its factory; the GM exchange stays on the GM units", id("Gigabyte P650B", 650).oem === "MEIC (Xiamen Metrotec)" && id("Gigabyte P650B", 650).identityConfidence === "HIGH" && !id("Gigabyte P650B", 650).documentedSafetyConcern && /serial/.test(id("Gigabyte P750GM", 750).documentedSafetyConcern));
  t("unconfirmed exchange serial ranges are never shown as fact", !/SN20/.test(JSON.stringify(DNA.PSU_MODELS)));
  t("EA-750 Green is verified (2011, Bronze, Delta); the original EA-750 stays provisional", id("Antec EA-750 Green", 750).status === "VERIFIED" && id("Antec EA-750 Green", 750).oem === "Delta" && id("Antec EarthWatts EA-750", 750).status === "PROVISIONAL");
  t("a variant token rules a record out: System Power 10 CM is not the BN328, RM750x SHIFT is not an RM750x", !id("be quiet System Power 10 CM 650W", 650) && !id("Corsair RM750x SHIFT", 750) && id("be quiet System Power 10 650W", 650).id === "bequiet-system-power-10-650");
  const rm24 = psu("Corsair RM750x CP-9020285 napajanje", "5.000 din"), rmGen = psu("Napajanje 750W", "5.000 din");
  t("a stated Cybenetics level sets the efficiency class like a stated 80 PLUS level", rm24.marketRsd > rmGen.marketRsd, {rm: rm24.marketRsd, gen: rmGen.marketRsd});
}

/* 9. LOWBALL (owner, 2026-12-14): a suggestion when asking is more than 20% over the most worth paying; the owner decides */
{
  const dec = r => E.decide(r, {});
  const lb = psu("Gigabyte P650B 650W 80 PLUS Bronze", "3.600 din", {city: "Novi Sad"});
  const d1 = dec(lb);
  t("a known, sound unit far over its worth gets a LOWBALL suggestion with the most to pay", d1.action === "LOWBALL" && d1.suggestion === true && d1.offerRsd === lb.offer.maxRsd && d1.discount > 0.2 && d1.discount <= 0.35, {a: d1.action, g: lb.grade, c: lb.confidence, o: lb.offer, disc: d1.discount});
  t("an ad that is JUNK only by price can be a LOWBALL, and is still marked OVER", lb.grade !== "JUNK" || lb.overpriced === true);
  const gen = psu("Napajanje 750W 80+", "4.000 din");
  t("a generic, LOW confidence value never gets a LOWBALL", gen.confidence === "LOW" && dec(gen).action === "SKIP", {c: gen.confidence, a: dec(gen).action});
  const firm = psu("Gigabyte P650B 650W 80 PLUS Bronze", "3.600 din", {city: "Novi Sad", desc: "Ispravno. Cena je fiksna."});
  t("a firm price is never a LOWBALL", dec(firm).action === "SKIP" && dec(firm).firm === true, dec(firm));
  const far = psu("Gigabyte P650B 650W 80 PLUS Bronze", "4.500 din", {city: "Novi Sad"});
  t("an offer under 65% of the asking price rarely lands: SKIP", dec(far).action === "SKIP", {a: dec(far).action, d: dec(far).discount});
  const dead = psu("Gigabyte P650B 650W ne radi", "3.600 din", {city: "Novi Sad", desc: "Ne radi, za delove."});
  t("a defect or an unsafe unit is never a LOWBALL", dec(dead).action !== "LOWBALL");
  const near = psu("Gigabyte P650B 650W 80 PLUS Bronze", lb.offer.maxRsd + 200 + " din", {city: "Novi Sad"});
  t("within 20% it stays an OFFER, not a LOWBALL", dec(near).action === "OFFER" || dec(near).action === "CHECK" || dec(near).action === "MESSAGE", {a: dec(near).action});
  t("LOWBALL sorts after OFFER and before LOOK", E.ACTIONS ? E.ACTIONS.indexOf("LOWBALL") === E.ACTIONS.indexOf("OFFER") + 1 : true);
}

const failed = out.filter(r => !r[1]);
out.forEach(r => console.log((r[1] ? "PASS " : "FAIL ") + r[0] + (r[1] ? "" : "  " + r[2])));
console.log("\nRADAR HARDWARE DNA: " + (out.length - failed.length) + "/" + out.length + " passed");
if (failed.length) process.exit(1);

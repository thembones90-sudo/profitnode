"use strict";

/* BLOODWORKS RADAR — HARDWARE DNA v1. Pure data and rules: no DOM, no storage, no ledger.
 *
 * RADAR should know WHICH part an ad sells, not only its headline numbers. This layer:
 *  1. identifies exact power-supply models from a small, editable table (PSU_MODELS), generation included;
 *  2. gives every valued part a VALUATION CONFIDENCE (HIGH / MEDIUM / LOW / UNKNOWN) from how its value
 *     was found, and turns that into grade caps the engine applies with a stated reason;
 *  3. builds one uniform identity record (profile) for any component, from the catalogs RADAR already uses.
 *
 * Rules for the data: a field that is not known is null. Never guess a platform (OEM), a date or a
 * certification. Every record says where its facts come from. A model that cannot be told apart from
 * its other generations stays unresolved and is valued generically, with LOW confidence.
 */
(function installRadarHwDnaV1(root){
  const VERSION = "hwdna-v1";

  /* ---------- PSU models ----------
     match:   regex (on folded, lower-case ad text) that must hit
     notIf:   regex that rules the record out (another generation of the same family)
     generation: LEGACY (design about 12+ years old), OLDER (about 7-12), CURRENT
     valueFactor: share of the generic wattage value this model is worth used. LEGACY 0.5 and OLDER 0.75
                  come from the generation rule below, not from any one ad's price. */
  const GENERATION_FACTOR = {LEGACY: 0.5, OLDER: 0.75, CURRENT: 1};
  const PSU_MODELS = [
    {id:"antec-ea750", brand:"Antec", family:"EarthWatts", model:"Antec EarthWatts EA-750", watts:750,
     match:/\bantec\b.*\b(?:earth ?watts?\b.*?)?\bea ?-? ?750\b|\bearth ?watts?\b.*\bea ?-? ?750\b/,
     notIf:/\bea ?-? ?750 ?g\b|\bgreen\b|\bgold\b|\bpro\b|\bplatinum\b|\bplatina\b/,
     generation:"LEGACY", released:"about 2008-2009", efficiency:null, modular:"PARTIAL", oem:null,
     concerns:["A design from about 2008-2009: the build date and how it was used are unknown, so capacitors and fan may be worn.",
               "Its SATA and PCIe cables are modular: make sure all of them come with it."],
     source:"Owner review of KP ad 198019383, 2026-12-13 (generation and modular cables). Platform and certification not recorded."},
    {id:"antec-ea750-green", brand:"Antec", family:"EarthWatts", model:"Antec EarthWatts EA-750 Green", watts:750,
     match:/\b(?:antec|earth ?watts?)\b.*\bea ?-? ?750\b.*\bgreen\b|\b(?:antec|earth ?watts?)\b.*\bgreen\b.*\bea ?-? ?750\b/,
     notIf:/\bgold\b|\bpro\b/,
     generation:"OLDER", released:null, efficiency:null, modular:null, oem:null,
     concerns:["A later EarthWatts revision than the original EA-750. Build date unknown."],
     source:"Model name only. Release year, platform and certification not recorded."},
    {id:"antec-ea750g-pro", brand:"Antec", family:"EarthWatts Gold Pro", model:"Antec EarthWatts Gold Pro 750W", watts:750,
     match:/\b(?:antec|earth ?watts?)\b.*\b(?:ea ?-? ?750 ?g ?pro|gold ?pro ?750 ?w?|750 ?w? gold ?pro|ea ?-? ?750 ?g)\b|\bearth ?watts? gold pro\b.*\b750\b/,
     notIf:null,
     generation:"CURRENT", released:null, efficiency:"GOLD", modular:null, oem:null,
     concerns:[],
     source:"Model name (Gold in the name). Release year, platform and modularity not recorded."},
    /* Only the part number identifies the first HX1000: "HX1000" alone is also the later HX1000i and HX1000 Platinum. */
    {id:"corsair-cmpsu-1000hx", brand:"Corsair", family:"HX", model:"Corsair HX1000 (CMPSU-1000HX)", watts:1000,
     match:/\bcmpsu ?-? ?1000 ?hx\b/,
     notIf:null,
     generation:"LEGACY", released:"about 2008", efficiency:null, modular:"PARTIAL", oem:null,
     concerns:["A premium unit in its day, but about 2008: the build date and how it was used are unknown.",
               "Its modular cables must come with it: cables from another model can destroy the rig."],
     source:"Corsair part number CMPSU-1000HX (first HX1000 generation). Platform and certification not recorded."}
  ];

  function fold(s){
    let t = String(s == null ? "" : s).toLowerCase();
    try { t = t.normalize("NFD").replace(/[̀-ͯ]/g, ""); } catch (_e) {}
    return " " + t.replace(/đ/g, "dj").replace(/[|/\\,;:*()[\]{}"'`~!?<>=_]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  }

  /* The exact PSU model an ad names, or null. Title first: a description may compare it with other units. */
  function psuIdentify(title, desc){
    const tries = [fold(title), fold((title || "") + " " + (desc || ""))];
    for (const t of tries) {
      const hits = PSU_MODELS.filter(m => m.match.test(t) && !(m.notIf && m.notIf.test(t)));
      if (hits.length === 1) return hits[0];
      if (hits.length > 1) return null;   // two generations named: not resolved
    }
    return null;
  }
  function psuValueFactor(rec){ return rec ? (GENERATION_FACTOR[rec.generation] || 1) : 1; }

  /* ---------- valuation confidence ----------
     HIGH:    exact model and a dated reference, the owner's own price, or what the owner really paid
     MEDIUM:  exact model valued from the reference table or from comparable models, or a spec class with
              real comparable asking prices behind it
     LOW:     a generic rule from headline specs only (wattage, size, chipset alone, rough reference)
     UNKNOWN: nothing reliable to value it by */
  const LEVELS = ["HIGH", "MEDIUM", "LOW", "UNKNOWN"];
  const CONF_RANK = {HIGH:0, MEDIUM:1, LOW:2, UNKNOWN:3};
  function partConfidence(part, comp){
    const basis = String(part && part.basis || ""), c = comp || {};
    if (!part) return {level:"UNKNOWN", why:"No value found"};
    if (/USER/.test(basis)) return {level:"HIGH", why:"Your own price"};
    if (/PAID/.test(basis)) return {level:"HIGH", why:"Includes what you really paid"};
    if (/^REF/.test(basis)) {
      const ref = part.ref || {};
      if (ref.age != null && ref.age > 150) return {level:"MEDIUM", why:"Dated reference, may be stale"};
      if (/PRICE FORGE/.test(ref.note || "")) return {level:/moderate/.test(ref.note) ? "HIGH" : "MEDIUM", why:"PRICE FORGE estimate for this exact model"};
      if (part.cat === "RAM") return {level:"MEDIUM", why:"Reference for this kind of kit (generation and size)"};
      return {level:"HIGH", why:"Dated reference for this model"};
    }
    if (/^SEED/.test(basis)) return {level:"MEDIUM", why:"Reference table value for this exact model"};
    if (/^CURVE/.test(basis)) return {level:"MEDIUM", why:"Valued from comparable models by performance"};
    if (/^DONOR/.test(basis)) return {level:"LOW", why:"Donor value only"};
    if (/^RULE/.test(basis)) {
      const market = /SWEEP|MEMORY/.test(basis);
      if (part.cat === "MOBO" && c.modelKnown) return {level:"MEDIUM", why:"Exact board, valued against its chipset"};
      if (part.cat === "PSU" && c.dna) return {level:"MEDIUM", why:c.dna.model + " identified, valued by its wattage and generation"};
      if (part.cat === "PSU" && c.groupKey) return {level:"MEDIUM", why:"Exact model named, valued by its wattage and rating"};
      if (market) return {level:"MEDIUM", why:"Generic specs, checked against comparable asking prices"};
      return {level:"LOW", why:({PSU:"wattage only, model not identified", STORAGE:"size only, model not identified", MOBO:"chipset only, board not identified", RAM:"a per-GB rule", CASE:"a flat estimate", COOLER:"a flat estimate"})[part.cat] || "a generic rule"};
    }
    return {level:"UNKNOWN", why:"Unknown basis"};
  }
  /* The ad's confidence follows the parts that carry its value: if generic, LOW-confidence parts make up more
     than a third of the value, the whole estimate is LOW. One cheap unknown fan does not sink a GPU. */
  function adConfidence(parts, comps){
    if (!parts || !parts.length) return {level:"UNKNOWN", why:"Nothing could be valued", parts:[]};
    const rows = parts.map((p, i) => Object.assign({cat:p.cat, name:p.name, eur:Number(p.eur) || 0}, partConfidence(p, comps && comps[i])));
    const total = rows.reduce((t, r) => t + r.eur, 0) || 1;
    const share = lvl => rows.filter(r => CONF_RANK[r.level] >= CONF_RANK[lvl]).reduce((t, r) => t + r.eur, 0) / total;
    let level = "HIGH";
    if (share("UNKNOWN") > 1/3) level = "UNKNOWN";
    else if (share("LOW") > 1/3) level = "LOW";
    else if (share("MEDIUM") > 1/3) level = "MEDIUM";
    const lead = rows.slice().sort((a, b) => b.eur - a.eur)[0];
    return {level, why: lead ? lead.why : "", parts: rows};
  }
  /* Grade ceiling for a confidence level. A low-confidence estimate never makes an S or GOD by itself. */
  const CONF_CAP = {HIGH:null, MEDIUM:null, LOW:"B", UNKNOWN:"B"};

  /* ---------- uniform identity record ---------- */
  function profile(comp){
    if (!comp) return null;
    const e = comp.entry || {}, d = comp.dna || null;
    const base = {cat:comp.cat, name:comp.name, exact:false, generation:null, facts:[], unknown:[]};
    if (comp.cat === "PSU") {
      if (d) {
        Object.assign(base, {exact:true, model:d.model, family:d.family, generation:d.generation, released:d.released, source:d.source});
        if (comp.watts) base.facts.push(comp.watts + " W");
        if (d.efficiency) base.facts.push("80 PLUS " + d.efficiency.toLowerCase());
        if (d.modular) base.facts.push(d.modular === "PARTIAL" ? "modular cables" : d.modular.toLowerCase() + " modular");
        if (!d.released) base.unknown.push("release year");
        base.unknown.push("build date", "service history");
        if (!d.oem) base.unknown.push("platform (OEM)");
        if (d.modular) base.unknown.push("whether every modular cable is included");
      } else {
        base.facts.push((comp.watts || "?") + " W");
        base.unknown.push("exact model", "generation", "build date", "service history");
      }
      return base;
    }
    if (comp.cat === "GPU" && e.model) {
      Object.assign(base, {exact:!comp.ambiguous, model:e.model, family:e.family || e.architecture || null, generation:e.architecture || e.generation || null});
      if (e.vram_gb) base.facts.push(e.vram_gb + " GB VRAM");
      if (comp.tier) base.facts.push(comp.tier.toLowerCase() + " class");
      return base;
    }
    if (comp.cat === "CPU" && (e.model || comp.name)) {
      Object.assign(base, {exact:!!e.model, model:e.model || comp.name, family:e.family || null, generation:e.generation || e.architecture || null});
      if (e.socket) base.facts.push(e.socket);
      if (comp.tier) base.facts.push(comp.tier.toLowerCase() + " class");
      return base;
    }
    if (comp.cat === "MOBO") {
      Object.assign(base, {exact:!!comp.modelKnown, generation:comp.chipset ? String(comp.chipset).toUpperCase() : null});
      if (comp.chipset) base.facts.push(String(comp.chipset).toUpperCase() + " chipset");
      if (!comp.modelKnown) base.unknown.push("exact board model");
      return base;
    }
    if (comp.cat === "RAM") {
      Object.assign(base, {exact:false, generation:comp.ddr ? "DDR" + comp.ddr : null});
      if (comp.total) base.facts.push(comp.total + " GB");
      if (comp.speed) base.facts.push(comp.speed + " MT/s");
      return base;
    }
    if (comp.cat === "STORAGE") {
      Object.assign(base, {exact:!!comp.groupKey, generation:comp.type || null});
      if (comp.gb) base.facts.push(comp.gb >= 1000 ? comp.gb / 1000 + " TB" : comp.gb + " GB");
      base.unknown.push("drive health (SMART)");
      return base;
    }
    return base;
  }

  const api = Object.freeze({VERSION, PSU_MODELS, GENERATION_FACTOR, LEVELS, CONF_RANK, CONF_CAP, psuIdentify, psuValueFactor, partConfidence, adConfidence, profile, fold});
  root.PN_HWDNA = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

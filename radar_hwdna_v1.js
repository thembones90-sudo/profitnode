"use strict";

/* BLOODWORKS RADAR — HARDWARE DNA v2. Pure data and rules: no DOM, no storage, no ledger.
 *
 * RADAR should know WHICH part an ad sells, not only its headline numbers. This layer:
 *  1. identifies power-supply models in a fixed order: exact part number > exact model and revision >
 *     family > generic specification. A title that fits several generations is never resolved to the newest
 *     or best one: it stays AMBIGUOUS, is valued as its most conservative candidate and asks for the label;
 *  2. keeps IDENTITY confidence (do we know what it is) apart from VALUATION confidence (do we know what it is
 *     worth), and turns valuation confidence into grade caps the engine applies with a stated reason;
 *  3. works out design age from the release year at the time of the sweep. A release year is not a build
 *     date: a 2018 design may be built in 2021. An unknown release year stays unknown;
 *  4. builds one uniform identity record (profile) for any component.
 *
 * Data rules: a field that is not known is null. Never guess a platform (OEM), a date or a certification,
 * and never carry a platform's quality or a documented fault from one wattage or model to another.
 * Every record carries its sources per field and a status:
 *   VERIFIED     the key facts are stated on a page that was read (URL in sources)
 *   PROVISIONAL  owner or research leads not yet confirmed by a maker or review page. Used for identification,
 *                but identity confidence never goes above MEDIUM and Details says the facts are unconfirmed
 * Records still waiting for research are kept apart in radar_hwdna_staged.json and are never matched.
 * Market fields (marketEvidenceCount, marketReferenceRSD, marketReferenceDate) stay empty until real comparable
 * sales exist: an owner's estimate is never promoted into a market reference.
 */
(function installRadarHwDnaV2(root){
  const VERSION = "hwdna-v2";

  /* design age in years at the time of the sweep -> generation. Thresholds, not per-model opinions. */
  const AGE_LEGACY = 13, AGE_OLDER = 7;
  /* share of the generic wattage value a used unit of that generation is worth. The wattage table is calibrated on
     asks for used units of mixed, unknown age, so UNKNOWN is the baseline; only a known old design is marked down. */
  const GENERATION_FACTOR = {LEGACY: 0.75, OLDER: 0.9, CURRENT: 1, UNKNOWN: 1};
  const READ = "2026-12-13";
  const S = {
    antecEag: "https://www.antec.com/product/power/eag-pro750.php",
    antecDisc: "https://www.antec.com/product/discontinued",
    cmMwe650v2: "https://www.coolermaster.com/en-global/products/mwe-650-bronze-v2.html",
    cmMwe550v3: "https://www.coolermaster.com/en-global/products/mwe-bronze-550-v3-230v.html",
    cmMweGoldV4: "https://www.coolermaster.com/en-global/products/mwe-gold-v4.html",
    corsairAtx: "https://www.corsair.com/us/en/c/psu/atx-power-supply",
    corsairCx750: "https://www.corsair.com/us/en/p/psu/cp-9020279-na/ (CX750 product page)",
    owner: "Owner review of a KP ad (2026-12-13)",
    gpt: "Research lead from the owner's GPT review (2026-12-13), not yet confirmed by a maker or review page"
  };

  /* ---------- PSU models ----------
     match:   regex on folded, lower-case ad text for the exact model (and revision when the name carries it)
     notIf:   regex that rules the record out (another generation of the same family)
     partNumbers: maker part numbers; a hit on one is the strongest identification there is */
  const PSU_MODELS = [
    {id:"antec-ea750", brand:"Antec", family:"EarthWatts", model:"Antec EarthWatts EA-750", watts:[750], status:"PROVISIONAL",
     partNumbers:[], match:/\bea ?-? ?750\b/, notIf:/\bea ?-? ?750 ?g\b|\bgreen\b|\bgold\b|\bpro\b|\bplatinum\b|\bplatina\b/,
     releaseYear:2008, efficiency:null, modular:"PARTIAL", oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null,
     concerns:["A design from about 2008-2009: the build date and how it was used are unknown, so capacitors and fan may be worn.",
               "Its SATA and PCIe cables are modular: make sure all of them come with it."],
     sources:{releaseYear:S.owner + "; " + S.gpt + " (2008-2009)", modular:S.owner}},
    {id:"antec-ea750-green", brand:"Antec", family:"EarthWatts", model:"Antec EarthWatts EA-750 Green", watts:[750], status:"PROVISIONAL",
     partNumbers:[], match:/\bea ?-? ?750\b.*\bgreen\b|\bgreen\b.*\bea ?-? ?750\b/, notIf:/\bgold\b|\bpro\b/,
     releaseYear:2011, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null,
     concerns:["A later EarthWatts than the original EA-750, still an old design. Build date unknown."],
     sources:{releaseYear:S.gpt}},
    {id:"antec-eag-pro-750", brand:"Antec", family:"EarthWatts Gold Pro", model:"Antec EarthWatts Gold Pro 750W (EAG PRO 750W)", watts:[750], status:"VERIFIED",
     partNumbers:["EA750G PRO"], match:/\b(?:ea ?-? ?750 ?g(?: ?-? ?pro)?|eag ?-? ?pro ?-? ?750 ?w?|gold ?pro ?750 ?w?|750 ?w? gold ?pro)\b|\bearth ?watts? gold pro\b.*\b750\b/, notIf:null,
     releaseYear:2017, efficiency:"GOLD", modular:"SEMI", oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null,
     concerns:[],
     sources:{model:S.antecEag + " (EAG PRO 750W; also listed as discontinued at " + S.antecDisc + ")", efficiency:S.antecEag + " (80 PLUS Gold)", modular:S.antecEag + " (Semi-Modular)",
              releaseYear:"Antec manual file EA750G_PRO_Manual_EN_20171025 on " + S.antecEag + " (a file date, not a stated release date); matches " + S.gpt + " (2017-2018)"}},
    {id:"cm-mwe-650-bronze-v2", brand:"Cooler Master", family:"MWE Bronze", model:"Cooler Master MWE 650 Bronze V2", watts:[650], status:"VERIFIED",
     partNumbers:["MPE-6501-ACAAB"], match:/\bmwe\b.*\b650\b.*\bbronze\b.*\bv ?2\b|\bmwe\b.*\bbronze\b.*\b650\b.*\bv ?2\b|\bmwe\b.*\bbronze\b.*\bv ?2\b.*\b650\b/, notIf:/\bv ?[13]\b|\bgold\b/,
     releaseYear:null, efficiency:"BRONZE", modular:"NONE", oem:null, platformQuality:null, atx:"ATX12V 2.52",
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.cmMwe650v2, efficiency:S.cmMwe650v2, modular:S.cmMwe650v2, atx:S.cmMwe650v2}},
    {id:"cm-mwe-550-bronze-v3-230v", brand:"Cooler Master", family:"MWE Bronze", model:"Cooler Master MWE Bronze 550 V3 230V", watts:[550], status:"VERIFIED",
     partNumbers:["MPE-5501-ACABW-3B"], match:/\bmwe\b.*\bbronze\b.*\b550\b.*\bv ?3\b|\bmwe\b.*\b550\b.*\bbronze\b.*\bv ?3\b/, notIf:/\bv ?[12]\b|\bgold\b/,
     releaseYear:null, efficiency:"BRONZE", modular:"NONE", oem:null, platformQuality:null, atx:"ATX 3.1",
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null,
     concerns:["A 230 V-only design (200-240 V input)."],
     sources:{partNumbers:S.cmMwe550v3, efficiency:S.cmMwe550v3 + " (80 PLUS Bronze EU 230V)", modular:S.cmMwe550v3, atx:S.cmMwe550v3}},
    {id:"cm-mwe-gold-v4", brand:"Cooler Master", family:"MWE Gold", model:"Cooler Master MWE Gold V4", watts:[750, 850, 1000], status:"VERIFIED",
     partNumbers:["MPM-75F4-AFG", "MPM-85F4-AFG", "MPM-A0F4-AFG"], partWatts:{"MPM-75F4-AFG":750, "MPM-85F4-AFG":850, "MPM-A0F4-AFG":1000}, match:/\bmwe\b.*\bgold\b.*\bv ?4\b/, notIf:/\bv ?[123]\b/,
     releaseYear:null, efficiency:"GOLD", modular:"FULL", oem:null, platformQuality:null, atx:"ATX 3.1",
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.cmMweGoldV4, efficiency:S.cmMweGoldV4, modular:S.cmMweGoldV4 + " (fully modular)", atx:S.cmMweGoldV4}},
    /* the current CX only, by part number: older CX and CX-M generations share the names. Each page states its own facts:
       only the CX750 page was read, so the CX550 and CX650 carry their part numbers and nothing else. */
    {id:"corsair-cx750-current", brand:"Corsair", family:"CX", model:"Corsair CX750 (CP-9020279)", watts:[750], status:"VERIFIED",
     partNumbers:["CP-9020279"], match:null, notIf:null,
     releaseYear:null, efficiency:"BRONZE", modular:"NONE", oem:null, platformQuality:null, atx:"ATX12V 2.31",
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.corsairAtx, efficiency:S.corsairCx750 + " (80 PLUS Bronze)", modular:S.corsairCx750 + " (Modular: No)", atx:S.corsairCx750 + " (ATX12V v2.31)"}},
    {id:"corsair-cx-current", brand:"Corsair", family:"CX", model:"Corsair CX (current)", watts:[550, 650], status:"VERIFIED",
     partNumbers:["CP-9020277", "CP-9020278"], partWatts:{"CP-9020277":550, "CP-9020278":650}, match:null, notIf:null,
     releaseYear:null, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.corsairAtx}},
    {id:"corsair-rm750x-2018", brand:"Corsair", family:"RMx", model:"Corsair RM750x (2018)", watts:[750], status:"PROVISIONAL",
     partNumbers:["CP-9020179"], match:/\brm ?750 ?x\b.*\b2018\b|\b2018\b.*\brm ?750 ?x\b/, notIf:/\b20(?:21|24)\b/,
     releaseYear:2018, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:true, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.gpt, releaseYear:S.gpt}},
    {id:"corsair-rm750x-2021", brand:"Corsair", family:"RMx", model:"Corsair RM750x (2021)", watts:[750], status:"PROVISIONAL",
     partNumbers:["CP-9020199"], match:/\brm ?750 ?x\b.*\b2021\b|\b2021\b.*\brm ?750 ?x\b/, notIf:/\b20(?:18|24)\b/,
     releaseYear:2021, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:true, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.gpt, releaseYear:S.gpt + "; title of https://www.tomshardware.com/reviews/corsair-rm750x-2021-power-supply-review"}},
    {id:"corsair-rm750x-2024", brand:"Corsair", family:"RMx", model:"Corsair RM750x (2024)", watts:[750], status:"PROVISIONAL",
     partNumbers:["CP-9020285"], match:/\brm ?750 ?x\b.*\b2024\b|\b2024\b.*\brm ?750 ?x\b/, notIf:/\b20(?:18|21)\b/,
     releaseYear:2024, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:true, documentedSafetyConcern:null, concerns:[],
     sources:{partNumbers:S.gpt, releaseYear:S.gpt + "; title of https://www.tomshardware.com/pc-components/power-supplies/the-corsair-rm750x-2024-psu-review"}},
    /* Only the part number identifies the first HX1000: "HX1000" alone is also the later HX1000i and HX1000 Platinum. */
    {id:"corsair-cmpsu-1000hx", brand:"Corsair", family:"HX", model:"Corsair HX1000 (CMPSU-1000HX)", watts:[1000], status:"PROVISIONAL",
     partNumbers:["CMPSU-1000HX"], match:null, notIf:null,
     releaseYear:2008, efficiency:null, modular:"PARTIAL", oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null,
     concerns:["A premium unit in its day, but an old design: the build date and how it was used are unknown.",
               "Its modular cables must come with it: cables from another model can destroy the rig."],
     sources:{partNumbers:"Corsair part number in the ad", releaseYear:"Research lead, not confirmed by a maker page"}},
    {id:"gigabyte-p650b", brand:"Gigabyte", family:"P-series", model:"Gigabyte P650B", watts:[650], status:"PROVISIONAL",
     partNumbers:[], match:/\bp ?650 ?b\b/, notIf:null,
     releaseYear:null, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:false, labelRequired:false, documentedSafetyConcern:null, concerns:[],
     sources:{model:"Model name; maker page could not be read (2026-12-13)"}},
    /* The 2021 failure reports concern P750GM/P850GM only. Never apply them to another Gigabyte model. */
    {id:"gigabyte-p750gm", brand:"Gigabyte", family:"P-series GM", model:"Gigabyte P750GM", watts:[750], status:"PROVISIONAL",
     partNumbers:[], match:/\bp ?750 ?gm\b/, notIf:null,
     releaseYear:null, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:true, labelRequired:true,
     documentedSafetyConcern:"2021 reports of failing P750GM / P850GM units; which batches were affected is not confirmed here. Check the serial number on the label before buying.",
     concerns:[], sources:{documentedSafetyConcern:S.gpt + "; batch and serial details not read from a source"}},
    {id:"gigabyte-p850gm", brand:"Gigabyte", family:"P-series GM", model:"Gigabyte P850GM", watts:[850], status:"PROVISIONAL",
     partNumbers:[], match:/\bp ?850 ?gm\b/, notIf:null,
     releaseYear:null, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:true, labelRequired:true,
     documentedSafetyConcern:"2021 reports of failing P750GM / P850GM units; which batches were affected is not confirmed here. Check the serial number on the label before buying.",
     concerns:[], sources:{documentedSafetyConcern:S.gpt + "; batch and serial details not read from a source"}},
    {id:"thermaltake-smart-bx1-650", brand:"Thermaltake", family:"Smart BX1", model:"Thermaltake Smart BX1 650W", watts:[650], status:"PROVISIONAL",
     partNumbers:[], match:/\bsmart\b.*\bbx ?1\b/, notIf:null,
     releaseYear:null, efficiency:null, modular:null, oem:null, platformQuality:null, atx:null,
     revisionRequired:true, labelRequired:true, documentedSafetyConcern:null,
     concerns:["Sold in more than one revision (including a DC-to-DC one): the label tells which."],
     sources:{revisionRequired:S.gpt}}
  ];

  /* Families whose name alone does not tell the generation. A hit here and no exact record above = AMBIGUOUS. */
  const PSU_FAMILIES = [
    {id:"antec-earthwatts-750", name:"Antec EarthWatts", watts:[750], match:/\bearth ?watts?\b|\bantec\b.*\bea ?-?\b/,
     candidates:["antec-ea750", "antec-ea750-green", "antec-eag-pro-750"], others:[]},
    {id:"corsair-rm750x", name:"Corsair RM750x", watts:[750], match:/\brm ?750 ?x\b/,
     candidates:["corsair-rm750x-2018", "corsair-rm750x-2021", "corsair-rm750x-2024"], others:["the original RM750x (about 2015-2016, not on file)"]},
    {id:"corsair-cx", name:"Corsair CX", watts:[450, 550, 650, 750, 850], match:/\bcorsair\b.*\bcx ?(?:450|550|650|750|850) ?m?\b|\bcx ?(?:450|550|650|750|850) ?m\b/,
     candidates:["corsair-cx-current", "corsair-cx750-current"], others:["older CX and CX-M generations (green and grey label, not on file)"]},
    {id:"cm-mwe-bronze", name:"Cooler Master MWE Bronze", watts:[450, 500, 550, 600, 650, 700, 750], match:/\bmwe\b(?!.*\bgold\b)/,
     candidates:["cm-mwe-650-bronze-v2", "cm-mwe-550-bronze-v3-230v"], others:["other MWE Bronze versions (V1, V2 or V3, 230 V or full range, not on file)"]},
    {id:"cm-mwe-gold", name:"Cooler Master MWE Gold", watts:[550, 650, 750, 850, 1000, 1050, 1250], match:/\bmwe\b.*\bgold\b/,
     candidates:["cm-mwe-gold-v4"], others:["MWE Gold V1, V2 and V3 (several ATX 3.0 / 3.1 versions, not on file)"]}
  ];

  const BY_ID = {};
  PSU_MODELS.forEach(m => { BY_ID[m.id] = m; });

  function fold(s){
    let t = String(s == null ? "" : s).toLowerCase();
    try { t = t.normalize("NFD").replace(/[̀-ͯ]/g, ""); } catch (_e) {}
    return " " + t.replace(/đ/g, "dj").replace(/[|/\\,;:*()[\]{}"'`~!?<>=_]+/g, " ").replace(/\s+/g, " ").trim() + " ";
  }
  /* part numbers compared without spaces, dashes and dots: "CP 9020179", "cp-9020179" */
  const squash = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");

  function generationOf(releaseYear, nowYear){
    if (!releaseYear || !nowYear) return {generation:"UNKNOWN", designAge:null};
    const age = nowYear - releaseYear;
    return {generation: age >= AGE_LEGACY ? "LEGACY" : age >= AGE_OLDER ? "OLDER" : "CURRENT", designAge: age};
  }
  const fitsWatts = (m, w) => !w || m.watts.indexOf(w) >= 0;

  function view(m, nowYear, extra){
    const g = generationOf(m.releaseYear, nowYear);
    return Object.assign({
      id:m.id, brand:m.brand, family:m.family, model:m.model, name:m.model, status:m.status,
      releaseYear:m.releaseYear, released:m.releaseYear ? "released about " + m.releaseYear : null, manufacturingYear:null,
      generation:g.generation, designAge:g.designAge,
      efficiency:m.efficiency, modular:m.modular, oem:m.oem, platformQuality:m.platformQuality, atx:m.atx,
      revisionRequired:!!m.revisionRequired, labelRequired:!!(m.labelRequired || m.revisionRequired), documentedSafetyConcern:m.documentedSafetyConcern,
      concerns:(m.concerns || []).slice(), sources:Object.assign({}, m.sources), lastVerified:m.status === "VERIFIED" ? READ : null,
      marketEvidenceCount:0, marketReferenceRSD:null, marketReferenceDate:null, candidateModels:[]
    }, extra || {});
  }

  /* The PSU an ad names, as an identity record, or null for a generic specification.
     Priority: part number > exact model and revision > family. Title first: a description may compare it with other units. */
  function psuIdentify(title, desc, watts, nowYear){
    const year = nowYear || new Date().getUTCFullYear();
    const texts = [fold(title), fold((title || "") + " " + (desc || ""))];
    for (const t of texts) {
      const flat = squash(t);
      /* 1. part number */
      const byPn = [];
      PSU_MODELS.forEach(m => (m.partNumbers || []).forEach(pn => {
        if (flat.indexOf(squash(pn)) < 0) return;
        const w = m.partWatts ? m.partWatts[pn] : null;
        if (w && watts && w !== watts) return;
        if (byPn.indexOf(m) < 0) byPn.push(m);
      }));
      if (byPn.length === 1) {
        const m = byPn[0];
        return view(m, year, {matchedBy:"PART_NUMBER", identity:m.revisionRequired ? "REVISION_UNCERTAIN" : "EXACT",
          identityConfidence:m.status === "VERIFIED" && !m.revisionRequired ? "HIGH" : "MEDIUM"});
      }
      if (byPn.length > 1) return ambiguous(byPn.map(m => m.id), [], byPn.map(m => m.model).join(" / "), year, "PART_NUMBER");
      /* 2. exact model (and revision when the name carries it) */
      const hits = PSU_MODELS.filter(m => m.match && m.match.test(t) && !(m.notIf && m.notIf.test(t)) && fitsWatts(m, watts));
      if (hits.length === 1) {
        const m = hits[0];
        return view(m, year, {matchedBy:"MODEL", identity:m.revisionRequired ? "REVISION_UNCERTAIN" : "EXACT",
          identityConfidence:m.status === "VERIFIED" && !m.revisionRequired && !m.labelRequired ? "HIGH" : "MEDIUM"});
      }
      if (hits.length > 1) return ambiguous(hits.map(m => m.id), [], hits.map(m => m.model).join(" / "), year, "MODEL");
      /* 3. family only */
      const fam = PSU_FAMILIES.find(f => f.match.test(t) && (!watts || f.watts.indexOf(watts) >= 0));
      if (fam) {
        const cands = fam.candidates.filter(id => BY_ID[id] && fitsWatts(BY_ID[id], watts));
        return ambiguous(cands, fam.others, fam.name + (watts ? " " + watts + "W" : ""), year, "FAMILY");
      }
    }
    return null;
  }
  /* Several generations fit. Value it as the most conservative one and ask for the label: never pick the newest. */
  function ambiguous(ids, others, name, year, how){
    const cands = ids.map(id => view(BY_ID[id], year));
    const facs = cands.map(c => GENERATION_FACTOR[c.generation]).concat(others.length || !cands.length ? [GENERATION_FACTOR.UNKNOWN] : []);
    const factor = Math.min.apply(null, facs);
    const low = cands.slice().sort((a, b) => GENERATION_FACTOR[a.generation] - GENERATION_FACTOR[b.generation])[0] || null;
    const gen = low && GENERATION_FACTOR[low.generation] <= factor ? low.generation : "UNKNOWN";
    const names = cands.map(c => c.model).concat(others);
    return {id:"ambiguous:" + ids.join("+"), brand:cands[0] ? cands[0].brand : null, family:name, model:name + " (generation not confirmed)", name:name + " (generation not confirmed)",
      status:"AMBIGUOUS", matchedBy:how, identity:"AMBIGUOUS", identityConfidence:"LOW",
      releaseYear:null, released:null, manufacturingYear:null, generation:gen, designAge:null, valueFactor:factor,
      efficiency:null, modular:cands.some(c => c.modular && c.modular !== "NONE") ? "UNKNOWN" : null, oem:null, platformQuality:null, atx:null,
      revisionRequired:true, labelRequired:true,
      documentedSafetyConcern:cands.map(c => c.documentedSafetyConcern).filter(Boolean)[0] || null,
      concerns:["The title fits more than one generation: " + names.join(", ") + ". Valued as the oldest of them until the label confirms which."],
      sources:{}, lastVerified:null, marketEvidenceCount:0, marketReferenceRSD:null, marketReferenceDate:null,
      candidateModels:cands.map(c => ({id:c.id, model:c.model, releaseYear:c.releaseYear, generation:c.generation, status:c.status})).concat(others.map(o => ({id:null, model:o, releaseYear:null, generation:"UNKNOWN", status:"NOT_ON_FILE"})))};
  }
  function psuValueFactor(rec){
    if (!rec) return 1;
    if (rec.valueFactor != null) return rec.valueFactor;
    return GENERATION_FACTOR[rec.generation] || GENERATION_FACTOR.UNKNOWN;
  }

  /* ---------- valuation confidence ----------
     HIGH:    exact model and a dated reference, the owner's own price, or what the owner really paid
     MEDIUM:  exact model valued from the reference table or from comparable models, or a spec class with
              real comparable asking prices behind it
     LOW:     a generic rule from headline specs only (wattage, size, chipset alone, rough reference),
              or a family whose generation is not confirmed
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
      if (part.cat === "PSU" && c.dna && c.dna.identity === "AMBIGUOUS") return {level:"LOW", why:c.dna.family + " named, but not which generation"};
      if (part.cat === "PSU" && c.dna) return {level:"MEDIUM", why:c.dna.model + " identified, valued by its wattage and design age"};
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

  /* ---------- identity confidence: do we know WHAT it is (not what it is worth) ---------- */
  function componentIdentity(c){
    if (!c) return "UNKNOWN";
    if (c.cat === "PSU") return c.dna ? c.dna.identityConfidence : c.groupKey ? "MEDIUM" : "LOW";
    if (c.unidentified) return "UNKNOWN";
    if (c.ambiguous || c.vramMismatch) return "LOW";
    if (c.cat === "GPU" || c.cat === "CPU") return c.score != null ? "HIGH" : "LOW";
    if (c.cat === "MOBO") return c.modelKnown ? "HIGH" : "LOW";
    if (c.cat === "STORAGE") return c.groupKey ? "HIGH" : "LOW";
    if (c.cat === "RAM") return c.ddr && c.total ? "MEDIUM" : "LOW";
    return "LOW";
  }

  /* ---------- uniform identity record ---------- */
  function profile(comp){
    if (!comp) return null;
    const e = comp.entry || {}, d = comp.dna || null;
    const base = {cat:comp.cat, name:comp.name, exact:false, generation:null, facts:[], unknown:[]};
    if (comp.cat === "PSU") {
      if (d) {
        Object.assign(base, {exact:d.identity === "EXACT", model:d.model, family:d.family, generation:d.generation, released:d.released, sources:d.sources});
        if (comp.watts) base.facts.push(comp.watts + " W");
        if (d.efficiency) base.facts.push("80 PLUS " + d.efficiency.toLowerCase());
        if (d.modular) base.facts.push(d.modular === "PARTIAL" ? "modular cables" : d.modular.toLowerCase() + " modular");
        if (!d.releaseYear) base.unknown.push("release year");
        base.unknown.push("build date", "service history");
        if (!d.oem) base.unknown.push("platform (OEM)");
        if (d.modular && d.modular !== "NONE") base.unknown.push("whether every modular cable is included");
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

  const api = Object.freeze({VERSION, PSU_MODELS, PSU_FAMILIES, GENERATION_FACTOR, AGE_LEGACY, AGE_OLDER, LEVELS, CONF_RANK, CONF_CAP,
    psuIdentify, psuValueFactor, generationOf, partConfidence, adConfidence, componentIdentity, profile, fold});
  root.PN_HWDNA = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);

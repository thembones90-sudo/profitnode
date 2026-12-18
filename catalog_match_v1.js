"use strict";

/*
  PROFITNODE — catalog matching for listing-style part names v1

  catalogFind() only recognises a part when the catalog's model appears as an exact phrase, so the way
  parts are actually named on KupujemProdajem ("ASUS Dual GTX 1660 Super EVO OC 6GB", "MSI RTX 3060
  Ventus 2X 12G OC", "Western Digital WD Blue WD5000AAKX 500GB SATA HDD") came back unrated.

  When the exact lookup finds nothing, this fallback matches on words instead:
    - every word of the catalog model must appear in the name (any order, extra words allowed);
    - a size typed in the name (6GB, 12G, 1TB) must agree with the entry's size;
    - GPU tier words in the name (Ti, Super, XT, XTX, GRE) must be in the entry too, so a 1660 Super never
      lands on a plain 1660;
    - a model number, or a size the name states, must match, so generic words alone never match;
    - the GPU policy still applies: laptop/pro variants never match, and a name the policy calls ambiguous
      (e.g. "RTX 3060" with no memory size) stays unmatched;
    - if two entries fit equally well, nothing is picked.
  A unique part number (below) wins first, then the exact lookup; RAM keeps its own configuration flow.

  PSUs: some brands fold the wattage into the model name ("MSI MAG A650BN" is the catalog's series
  "MAG A-BN" at 650 W, "MAG A750GL PCIE5" is "MAG A-GL PCIE5" at 750 W). A name like that is matched
  when the brand, the series letters around the number and the wattage all agree, and only if exactly
  one catalog entry fits.

  Part numbers: an entry may list its manufacturer part numbers (part_number, part_numbers,
  oem_part_numbers). A label word that is one of them ("GP-GSTFS31120GNTD", "MPW-5001-ACABN1-EU",
  "ST500LT012-1DG142": the part number plus a "-" or "/" label suffix) names that entry, before any
  name matching, but only when exactly one entry in the slot claims it. Part numbers shorter than six
  characters, or without both letters and digits, are ignored so a word like "B600" never counts.
*/
(function installCatalogMatchV1(){
  if (typeof catalogFind !== "function" || typeof catalogEntriesForSlot !== "function" || globalThis.PN_CATALOG_MATCH) return;
  const baseFind = catalogFind;
  const GPU_SUFFIX = new Set(["TI", "SUPER", "XT", "XTX", "GRE"]);
  const VENDOR = new Set(["NVIDIA", "AMD", "INTEL", "GEFORCE", "RADEON"]);
  const SIZE = /^\d+(?:GB|TB)$/;

  function words(text){
    const raw = pnNorm(text).split(" ").filter(Boolean), out = [];
    for (let i = 0; i < raw.length; i++){
      let t = raw[i];
      if (/^\d+$/.test(t) && (raw[i + 1] === "GB" || raw[i + 1] === "TB" || raw[i + 1] === "G")) { t = t + (raw[i + 1] === "G" ? "GB" : raw[i + 1]); i++; }
      else if (/^\d+G$/.test(t)) t = t + "B";
      out.push(t);
    }
    return out;
  }

  const modelWords = new WeakMap();
  function entryWords(entry, slot){
    let w = modelWords.get(entry);
    if (!w){
      w = words(entry.model || entry.series || "").filter(t => slot !== "GPU" || !VENDOR.has(t));
      modelWords.set(entry, w);
    }
    return w;
  }

  const memo = new Map();
  let memoSig = "";
  function fuzzy(slot, label){
    if (slot === "RAM" || !label) return null;
    const list = catalogEntriesForSlot(slot) || [];
    const sig = slot + ":" + list.length;
    if (memoSig !== HardwareCatalog.status + "|" + (HardwareCatalog.gpus || []).length + "|" + (HardwareCatalog.storage || []).length) { memo.clear(); memoSig = HardwareCatalog.status + "|" + (HardwareCatalog.gpus || []).length + "|" + (HardwareCatalog.storage || []).length; }
    const key = sig + "|" + label;
    if (memo.has(key)) return memo.get(key);
    const result = compute(slot, label, list);
    memo.set(key, result);
    return result;
  }

  function compute(slot, label, list){
    const policy = globalThis.PN_GPU_ALIAS_POLICY;
    if (slot === "GPU" && policy && policy.isExcluded(label)) return null;
    const have = new Set(words(label));
    const sizes = Array.from(have).filter(t => SIZE.test(t));
    let best = [], bestScore = 0;
    list.forEach(entry => {
      if (!entry || entry.availability_status === "DOCUMENTED_UNRELEASED") return;
      const w = entryWords(entry, slot);
      const core = w.filter(t => !SIZE.test(t)), size = w.filter(t => SIZE.test(t));
      if (!core.length || !core.every(t => have.has(t))) return;
      if (size.length && sizes.length && !size.every(t => have.has(t))) return;
      // something distinctive must match: a model number, or a size the name states
      if (!core.some(t => /\d/.test(t)) && !(size.length && sizes.length)) return;
      if (slot === "GPU") for (const t of have) if (GPU_SUFFIX.has(t) && !core.includes(t)) return;
      const score = core.length * 2 + (size.length && sizes.length ? 1 : 0);
      if (score > bestScore) { bestScore = score; best = [entry]; }
      else if (score === bestScore) best.push(entry);
    });
    if (best.length !== 1) return null;
    const hit = best[0];
    // a name the GPU policy marks ambiguous needs its memory size before it may match
    if (slot === "GPU" && policy && !sizes.length && policy.isAmbiguous(entryWords(hit, slot).filter(t => !SIZE.test(t)).join(" "))) return null;
    return hit;
  }

  const compact = t => pnNorm(t).replace(/ /g, "");
  function psuFolded(label){
    const n = pnNorm(label), m = n.match(/(?:^| )([A-Z]{1,3})(\d{3,4})([A-Z]{1,4})(?= |$)/);
    if (!m) return null;
    const watts = Number(m[2]), at = m.index + (m[0][0] === " " ? 1 : 0);
    const before = n.slice(0, at).trim(), after = n.slice(at + m[0].trim().length).replace(/(?:^| )\d{3,4} ?W(?= |$)/g, " ").trim();
    const hits = (catalogEntriesForSlot("PSU") || []).filter(e => {
      if (!e || Number(e.wattage_w) !== watts) return false;
      const brand = pnNorm(e.brand);
      if (!brand || !(before === brand || before.startsWith(brand + " "))) return false;
      const series = before.slice(brand.length).trim() + " " + m[1] + m[3] + " " + after;
      return compact(series) === compact(e.series || "");
    });
    return hits.length === 1 ? hits[0] : null;
  }

  const PART_FIELDS = ["part_number", "part_numbers", "oem_part_numbers"];
  const partIndexes = new WeakMap();
  function partIndex(list){
    const cached = partIndexes.get(list);
    if (cached && cached.n === list.length) return cached.idx;
    const idx = new Map();
    list.forEach(entry => {
      if (!entry || entry.availability_status === "DOCUMENTED_UNRELEASED") return;
      const own = new Set();
      PART_FIELDS.forEach(f => [].concat(entry[f] || []).forEach(p => {
        const k = String(p || "").trim().toUpperCase();
        if (k.length >= 6 && /[A-Z]/.test(k) && /\d/.test(k) && !/\s/.test(k)) own.add(k);
      }));
      own.forEach(k => { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(entry); });
    });
    partIndexes.set(list, {n: list.length, idx});
    return idx;
  }
  function byPartNumber(slot, label){
    const list = catalogEntriesForSlot(slot);
    if (!Array.isArray(list) || !list.length) return null;
    const idx = partIndex(list);
    if (!idx.size) return null;
    const hits = new Set();
    String(label || "").toUpperCase().split(/[\s,;()\[\]]+/).filter(Boolean).forEach(tok => {
      const keys = [tok];
      for (let i = 0; i < tok.length; i++) if (tok[i] === "-" || tok[i] === "/") keys.push(tok.slice(0, i));
      keys.forEach(k => (idx.get(k) || []).forEach(e => hits.add(e)));
    });
    return hits.size === 1 ? hits.values().next().value : null;
  }

  catalogFind = function catalogFindListingNames(slot, label){
    let byPart = null;
    try { byPart = byPartNumber(slot, label); } catch (_e) { byPart = null; }
    if (byPart) return byPart;
    const exact = baseFind.apply(this, arguments);
    if (exact) return exact;
    try { return (slot === "PSU" && psuFolded(label)) || fuzzy(slot, label); } catch (_e) { return null; }
  };
  globalThis.PN_CATALOG_MATCH = Object.freeze({__v1: true, words, fuzzy: (slot, label) => fuzzy(slot, label), psuFolded, byPartNumber});
})();

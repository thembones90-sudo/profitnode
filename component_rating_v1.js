"use strict";

/*
  PROFITNODE — component ratings for PSU, case and cooler v1

  CPU, GPU, motherboard, RAM and storage already carry a Performance /100 score from their catalogs.
  This module gives the other three categories the same score and the same seven tiers, so every
  component row can show one line in one format (drawn by rigComponentRatingHtml in app_core.js):

    PSU     the catalog's own quality score (0-100; PN Top-10 entries use their 0-10 rating x10)
    Case    computed from the case capabilities (method below)
    Cooler  computed from the cooler capabilities (method below)

  Scores are computed from data, never typed in, so every catalog entry, generic profile and manual
  profile is rated by the same rules. A profile without enough data stays Unrated.

  COOLER  (C1-C5 stays as the separate cooling-capability class; it is not an input here)
    55%  Thermal capacity   design + rated TDP class (60/40), and where the catalog carries the model's
                            own capability score (qualityScore, per-model evidence such as heatpipes and
                            copper base) it takes 40%: 40% model score + 35% design + 25% TDP class
           design: AIO by radiator size (120 45 · 240 74 · 280 82 · 360 90 · 420 94 · custom loop 98);
                   air coolers by heatsink height (45 mm 14 … 170 mm 68, interpolated)
                   + build type (low profile +8, 120 mm tower +2, large single tower +10, dual tower +20)
           TDP class: LIGHT 25 · STANDARD 50 · STRONG 75 · EXTREME 95
    20%  Acoustics          QUIET 90 · NORMAL 60 · LOUD 25
    10%  Construction       fans 1 → 55 · 2 → 75 · 3+ → 85; stock coolers capped at 45
    15%  Compatibility      50% current-socket coverage (AM4, AM5, LGA115x, LGA1200, LGA1700)
                            25% RAM clearance (towers: yes 90 · unknown 70 · no 55; others 100)
                            25% height (air coolers over 160 mm lose 4 points per mm)
    Tiers use the cooler thresholds already in rig_enclosure_extension.js.

  CASE
    35%  Airflow            POOR 20 · FAIR 45 · GOOD 70 · EXCELLENT 92
    20%  Cooling support    70% largest radiator (120 40 … 420 100) + 30% included fans (4+ = 100)
    25%  Clearance          GPU length, CPU-cooler height and largest board size, averaged
    15%  Build quality      BASIC 45 · SOLID 65 · GOOD 80 · PREMIUM 95
     5%  Expandability      fan positions (2 → 20 … 10 → 100)

  Missing single fields count as neutral 50; a case with no airflow, build quality or GPU length, or a
  cooler with no design data, stays Unrated.
*/
(function installComponentRatingV1(){
  if (globalThis.PN_COMPONENT_RATING || typeof catalogPerformance !== "function") return;

  const STD = [{max:29},{max:44},{max:59},{max:74},{max:87},{max:96},{max:100}];
  const coolerThresholds = () => (typeof COOLER_TIER_THRESHOLDS !== "undefined" ? COOLER_TIER_THRESHOLDS : STD);
  const up = v => String(v == null ? "" : v).trim().toUpperCase();
  const num = v => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const clamp100 = v => Math.max(0, Math.min(100, v));
  function interp(x, pts){
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++){
      if (x <= pts[i][0]){ const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
    }
    return pts[pts.length - 1][1];
  }
  const radMm = v => { const n = parseInt(String(v == null ? "" : v).replace(/\D/g, ""), 10); return Number.isFinite(n) ? n : 0; };

  /* ---------- PSU ---------- */
  function psuScore(entry){
    if (!entry) return null;
    if (entry.pn_top10 && num(entry.pn_rating_10) != null) return clamp100(Math.round(num(entry.pn_rating_10) * 10));
    const q = num(entry.quality_score);
    return q == null ? null : clamp100(Math.round(q));
  }

  /* ---------- cooler ---------- */
  const SOCKETS = ["AM4", "AM5", "LGA115X", "LGA1200", "LGA1700"];
  const TDP = {LIGHT:25, STANDARD:50, STRONG:75, EXTREME:95};
  const NOISE = {QUIET:90, NORMAL:60, LOUD:25};
  const AIO_RAD = {120:45, 240:74, 280:82, 360:90, 420:94};
  const HEIGHT = [[45,14],[55,20],[70,28],[96,40],[130,50],[155,60],[170,68]];
  const TOWER_BONUS = {LOW_PROFILE:8, TOWER_92:0, TOWER_120:2, LARGE_SINGLE_TOWER:10, DUAL_TOWER:20};

  function coolerSubtype(caps, subtype){
    const s = up(subtype || (caps && caps.coolerSubtype));
    if (s) return s;
    const t = up(caps && caps.type), rad = radMm(caps && caps.radiator);
    if (t === "AIO") return rad ? "AIO_" + rad : "AIO";
    if (t === "STOCK") return "STOCK_OEM";
    if (t === "DUAL TOWER") return "DUAL_TOWER";
    if (t === "LOW PROFILE") return "LOW_PROFILE";
    if (t === "SINGLE TOWER" || t === "AIR") return "TOWER_120";
    return "";
  }
  function coolerBreakdown(caps, subtype, modelScore){
    if (!caps) return null;
    const sub = coolerSubtype(caps, subtype), stock = /^STOCK/.test(sub), aio = /^AIO|CUSTOM_LOOP/.test(sub);
    const h = num(caps.heightMm);
    let design = null;
    if (sub === "CUSTOM_LOOP") design = 98;
    else if (aio){ const r = radMm(caps.radiator); design = AIO_RAD[r] != null ? AIO_RAD[r] : (r ? interp(r, [[120,45],[240,74],[280,82],[360,90],[420,94]]) : null); }
    else if (h != null) design = interp(h, HEIGHT) + (TOWER_BONUS[sub] || 0);
    if (design == null) return null;
    const tdp = TDP[up(caps.tdpClass)];
    const ms = num(modelScore);
    const base = tdp == null ? design : 0.6 * design + 0.4 * tdp;
    const thermal = ms == null ? base : 0.4 * ms + (tdp == null ? 0.6 * design : 0.35 * design + 0.25 * tdp);
    const noise = NOISE[up(caps.noiseClass)];
    const acoustics = noise == null ? 50 : noise;
    const fans = num(caps.fanCount);
    let construction = fans == null ? 50 : fans >= 3 ? 85 : fans === 2 ? 75 : 55;
    if (stock) construction = Math.min(construction, 45);
    const sockets = Array.isArray(caps.sockets) ? caps.sockets.map(up) : [];
    const socketScore = sockets.length ? 100 * SOCKETS.filter(s => sockets.includes(s)).length / SOCKETS.length : 50;
    const tower = !aio && !stock && sub !== "LOW_PROFILE";
    const ram = tower ? ({YES:90, NO:55}[up(caps.ramClearance)] || 70) : 100;
    const height = !aio && h != null && h > 160 ? clamp100(100 - (h - 160) * 4) : 100;
    const compatibility = 0.5 * socketScore + 0.25 * ram + 0.25 * height;
    const score = clamp100(Math.round(0.55 * thermal + 0.20 * acoustics + 0.10 * construction + 0.15 * compatibility));
    return {score, thermal: Math.round(thermal), acoustics, construction, compatibility: Math.round(compatibility), subtype: sub};
  }
  const coolerScore = (caps, subtype, modelScore) => { const b = coolerBreakdown(caps, subtype, modelScore); return b ? b.score : null; };

  /* ---------- case ---------- */
  const AIRFLOW = {POOR:20, FAIR:45, GOOD:70, EXCELLENT:92};
  const BUILD = {BASIC:45, SOLID:65, GOOD:80, PREMIUM:95};
  const FORM = {EATX:100, ATX:85, MATX:60, ITX:45};
  function caseBreakdown(caps){
    if (!caps) return null;
    const air = AIRFLOW[up(caps.airflow)], build = BUILD[up(caps.buildQuality)], gpu = num(caps.maxGpuLengthMm);
    if (air == null && build == null && gpu == null) return null;
    const rads = caps.radiator ? ["front", "top", "rear"].map(p => radMm(caps.radiator[p])) : [];
    const maxRad = rads.length ? Math.max.apply(null, rads) : null;
    const radScore = maxRad == null ? 50 : maxRad ? interp(maxRad, [[120,40],[140,50],[240,70],[280,80],[360,92],[420,100]]) : 15;
    const fans = num(caps.includedFans);
    const cooling = 0.7 * radScore + 0.3 * (fans == null ? 50 : Math.min(fans, 4) * 25);
    const gpuScore = gpu == null ? 50 : interp(gpu, [[180,10],[260,35],[300,55],[330,70],[360,85],[400,100]]);
    const ch = num(caps.maxCoolerHeightMm);
    const coolerScoreH = ch == null ? 50 : interp(ch, [[60,10],[130,40],[155,65],[165,80],[180,100]]);
    const ff = Array.isArray(caps.formFactors) ? caps.formFactors.map(up) : [];
    const formScore = ff.length ? Math.max.apply(null, ff.map(f => FORM[f] || 0)) : 50;
    const clearance = (gpuScore + coolerScoreH + formScore) / 3;
    const pos = num(caps.maxFanPositions);
    const expand = pos == null ? 50 : interp(pos, [[2,20],[5,55],[7,75],[9,95],[10,100]]);
    const score = clamp100(Math.round(0.35 * (air == null ? 50 : air) + 0.20 * cooling + 0.25 * clearance + 0.15 * (build == null ? 50 : build) + 0.05 * expand));
    return {score, airflow: air == null ? 50 : air, cooling: Math.round(cooling), clearance: Math.round(clearance), build: build == null ? 50 : build, expandability: Math.round(expand)};
  }
  const caseScore = caps => { const b = caseBreakdown(caps); return b ? b.score : null; };

  /* ---------- hooks into the catalog functions ---------- */
  function scoreFor(slotKey, entry){
    if (!entry) return null;
    if (slotKey === "PSU") return psuScore(entry);
    if (!entry.caps && num(entry.pn_score != null ? entry.pn_score : entry.overall) != null && (slotKey === "CASE" || slotKey === "COOLER")) return clamp100(Math.round(num(entry.pn_score != null ? entry.pn_score : entry.overall)));
    if (slotKey === "CASE") return caseScore(entry.caps || entry);
    if (slotKey === "COOLER") return coolerScore(entry.caps || entry, entry.coolerSubtype, entry.qualityScore);
    return undefined;
  }
  const basePerformance = catalogPerformance;
  catalogPerformance = function(slotKey, entry){
    const s = scoreFor(slotKey, entry);
    return s === undefined ? basePerformance(slotKey, entry) : s;
  };
  const baseTier = catalogTier;
  catalogTier = function(slotKey, entry){
    if (slotKey !== "PSU" && slotKey !== "CASE" && slotKey !== "COOLER") return baseTier(slotKey, entry);
    const s = scoreFor(slotKey, entry);
    if (s == null) return null;
    return tierFromScore(s, slotKey === "COOLER" ? coolerThresholds() : STD);
  };

  /* Case and cooler slots can also be described by a generic profile or by capabilities typed by
     hand. Those are rated from the same capabilities. */
  const SLOT_OF = {MOTHERBOARD:"MOBO", COOLING:"COOLER"};
  const baseResolved = rigSlotResolved;
  rigSlotResolved = function(slot, a, b){
    let key = b || (a !== "RSD" && a !== "EUR" ? a : null);
    if (!key && slot && slot.kind === "INVENTORY" && typeof Store !== "undefined"){
      const id = slot.inventoryItemId || (typeof rigInventoryItemIds === "function" ? rigInventoryItemIds(slot)[0] : null);
      const it = id && Store.get("inventory", id);
      if (it && it.category === "COOLING"){ key = "COOLER"; b = key; }
    }
    const r = baseResolved.call(this, slot, a, b);
    key = SLOT_OF[key] || key;
    if (!r || r.pn || r.missing || (key !== "CASE" && key !== "COOLER")) return r;
    try {
      let entry = r.catalogEntry || null;
      if (!entry && slot && slot.catalogKey){
        const list = key === "CASE" ? HardwareCatalog.cases : HardwareCatalog.coolers;
        entry = (list || []).find(e => catalogKey(key, e) === slot.catalogKey) || null;
      }
      if (entry){
        const pn = rigPnFor(key, entry);
        return Object.assign({}, r, {catalogEntry: entry, pn});
      }
      let caps = null, subtype = null;
      if (slot && slot.genericId){
        const preset = key === "CASE"
          ? (typeof caseGenericById === "function" ? caseGenericById(slot.genericId) : null)
          : (typeof coolerGenericById === "function" ? coolerGenericById(slot.genericId) : null);
        if (preset){ caps = preset.caps; subtype = preset.coolerSubtype; }
        if (preset && key === "COOLER"){
          const twin = (HardwareCatalog.coolers || []).find(e => e.brand === "GENERIC" && e.coolerSubtype === preset.coolerSubtype);
          if (twin) return Object.assign({}, r, {ratedFromCaps: true, pn: rigPnFor("COOLER", twin)});
        }
      }
      if (!caps && slot && slot.caps && slot.source !== "CATALOG") caps = slot.caps;
      if (!caps) return r;
      const s = key === "CASE" ? caseScore(caps) : coolerScore(caps, subtype || slot.coolerSubtype);
      if (s == null) return Object.assign({}, r, {ratedFromCaps: true});
      const t = tierFromScore(s, key === "COOLER" ? coolerThresholds() : STD);
      return Object.assign({}, r, {ratedFromCaps: true, pn: {type: key, data: null, performance: s, tierIndex: t, tier: pnTier(t)}});
    } catch (_e) { return r; }
  };

  globalThis.PN_COMPONENT_RATING = Object.freeze({psuScore, coolerScore, coolerBreakdown, caseScore, caseBreakdown});
})();

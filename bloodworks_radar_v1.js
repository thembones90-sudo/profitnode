"use strict";

/* BLOODWORKS RADAR page v1 — one input, one button, a ranked list.
 *
 * Paste a KP ad link, a KP search link, or a whole copied KP results page. RADAR parses it, identifies the
 * hardware against the PROFITNODE catalogs, values it, grades it GOD / S / A / B / JUNK and ranks it.
 * Sifting only: no ledger, treasury or inventory access. The only things stored are the last sweep's
 * parsed ads and any market-price calibration, both in this browser's localStorage.
 */
(function installBloodworksRadarV1(){
  if (typeof ROUTES === "undefined" || typeof document === "undefined") return;
  if (ROUTES.some(r => r && r.key === "radar")) return;
  const E = window.PN_RADAR_ENGINE;
  if (!E) return;

  const LS_LAST = "profitnode_radar_last_v1";
  const LS_PRICES = "profitnode_radar_prices_v1";
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
  const MONO = "'IBM Plex Mono',ui-monospace,Consolas,monospace";
  const GRADES = ["GOD", "S", "A", "B", "UNRATED", "JUNK"];
  const GRADE_LABEL = {GOD: "GOD", S: "S", A: "A", B: "B", UNRATED: "?", JUNK: "JUNK"};
  const GRADE_NOTE = {GOD: "Exceptional", S: "Strong", A: "Good", B: "Normal price", UNRATED: "Needs a look", JUNK: "Overpriced / junk"};
  const HW_LABEL = {GOD: "GOD", S: "S", A: "A", B: "B", C: "C"}, HW_NOTE = {GOD: "Best hardware", S: "High-end hardware", A: "Strong hardware", B: "Mid-range hardware", C: "Entry-level hardware"};
  const hwBadge = r => { const t = E.qualityTier ? E.qualityTier(r) : "OTHER"; return HW_LABEL[t] ? '<span class="rd-hw h-' + t + '" title="Hardware tier ' + HW_LABEL[t] + ": " + HW_NOTE[t] + ', from the catalog rating of this model. The big letter is the deal.">HW ' + HW_LABEL[t] + "</span>" : ""; };
  const FLAG_LABEL = {
    DEFECT: "defect", MINING: "mining", SWAP: "swap", FULL_PC: "full pc", BUNDLE: "bundle", HALF_BUILD: "half configuration", AMBIGUOUS_VARIANT: "variant unclear",
    UNKNOWN_MODEL: "model not in catalog", UNIDENTIFIED: "not recognised", UNPRICED: "no price", TOO_CHEAP: "too cheap?", PRICE_IMPLAUSIBLE: "price not credible",
    VRAM_MISMATCH: "memory mismatch", MULTI_MODEL_TITLE: "several models", BOX_ONLY: "box only", PRICE_IN_TEXT: "price from text", VARIANT_APPROX: "close variant",
    PARTIAL_VALUE: "partly valued", RAM_UNKNOWN: "ram not stated", STORAGE_UNKNOWN: "storage not stated", FREE: "free",
  SERVER_RAM: "ECC server RAM", MINING_EDITION: "mining card, no video output", PAY_FIRST: "pay first", SHIP_ONLY: "shipping only", NO_CABLES: "cables missing", RISKY_PSU: "known bad model", PSU_UNSAFE: "unsafe power supply", UNTESTED: "untested", REPAIRED: "repaired", COOLING_ISSUE: "cooling issue", MULTI_QTY: "several units", QTY_UNCLEAR: "verify lot price", COOLER_BUNDLE: "cooler included", RAM_GUESSED: "ram guessed", DEALER_LIST: "dealer list", CUT_DOWN: "cut-down variant", PER_UNIT: "price per unit",
    MINING_DENIED: "mining denied (claim)", POSSIBLY_SOLD: "maybe sold", STOCK_PHOTO: "stock photo?", EVIDENCE: "evidence shown", CLAIM_ONLY: "seller claim only", PRICE_FROM: "starting price?",
    PLACEHOLDER_PRICE: "placeholder price", PRICE_MISMATCH: "price differs in text", PRICE_PARTIAL: "price may be partial", CATEGORY_MISMATCH: "wrong category?", PREFERRED: "our platform",
    LOW_LIQUIDITY: "hard to sell in a rig", PREMIUM_COOLER: "premium cooler", BASIC_COOLER: "basic cooler", BLOWER: "blower cooler", NEGOTIABLE: "negotiate", INCOMPLETE_BUILD: "incomplete build", PARTS_UNSTATED: "parts not stated",
    BOARD_MODEL_UNKNOWN: "board model unknown", BOARD_MODEL_UNCLEAR: "board model unclear", MISSING_IO_SHIELD: "I/O shield missing", OEM_BOARD: "OEM board", LGA1700_DDR_VERIFY: "check DDR4/DDR5", DDR5_PLATFORM: "DDR5 platform", M2_SATA_ONLY: "M.2 SATA only", EXCLUDED_PART: "excluded part inside",
    DEEP_UNVERIFIED: "full text not read", PRICE_FIRM: "price is firm", PRICE_OPEN: "open to offers"
  };
  const WARN_FLAGS = new Set(["SERVER_RAM","BLOWER", "NO_CABLES", "PSU_UNSAFE", "MISSING_IO_SHIELD", "RISKY_PSU", "QTY_UNCLEAR", "DEFECT", "TOO_CHEAP", "PRICE_IMPLAUSIBLE", "VRAM_MISMATCH", "BOX_ONLY", "MINING_EDITION", "PAY_FIRST", "SHIP_ONLY", "UNTESTED", "REPAIRED", "COOLING_ISSUE", "POSSIBLY_SOLD", "STOCK_PHOTO", "PLACEHOLDER_PRICE", "PRICE_MISMATCH", "PRICE_PARTIAL", "PRICE_FROM", "CATEGORY_MISMATCH", "OEM_BOARD", "LOW_LIQUIDITY", "INCOMPLETE_BUILD", "MINING", "DEEP_UNVERIFIED", "AMBIGUOUS_VARIANT", "MULTI_MODEL_TITLE", "PRICE_FIRM"]);
  const BAD_FLAGS = new Set(["SERVER_RAM","DEFECT", "RISKY_PSU", "MINING_EDITION", "PAY_FIRST"]);
  /* Already said by the action, the evidence tags or the table itself, or true of nearly every ad: kept in the details, not on the row. */
  const QUIET_FLAGS = new Set(["CLAIM_ONLY", "EVIDENCE", "NEGOTIABLE", "SWAP", "PRICE_IN_TEXT", "UNPRICED", "UNIDENTIFIED", "BASIC_COOLER", "RAM_UNKNOWN", "STORAGE_UNKNOWN", "PARTS_UNSTATED", "VARIANT_APPROX", "MINING_DENIED", "DEEP_UNVERIFIED"]);
  const COLS = 8;
  const CATS = [["ALL", "All hardware"], ["MAIN", "Main items"], ["HALF", "Half configurations"], ["GPU", "Graphics cards"], ["CPU", "Processors"], ["MOBO", "Motherboards"], ["RAM", "Memory"], ["STORAGE", "Storage"], ["PSU", "Power supplies"], ["BUNDLE", "Bundles"], ["FULL_PC", "Full PCs"], ["OTHER", "Other / unknown"]];

  const UI = {
    input: "", html: "", busy: false, status: "", statusTone: "", notes: [],
    ads: [], mode: "", at: "", out: null, gpuRules: null,
    panel: null,
    cat: "ALL", q: "", showExcluded: false, calOpen: false, auditOpen: false,
    sort: {key: "rank", dir: 1}, prices: {}
  };

  function ls(key, fallback){ try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (_e) { return fallback; } }
  function lsSet(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (_e) { return false; } }
  UI.prices = ls(LS_PRICES, {}) || {};
  UI.tracks = {}; UI.open = {}; UI.groups = {}; UI.view = {watchOnly: false, freshOnly: false}; UI.sweepNote = ""; UI.cloud = {state: "idle", msg: "", at: ""};
  /* The last sweep carries full ad texts (megabytes), so it lives in IndexedDB and leaves localStorage to the ledger. */
  let idbPromise = null, lastTouched = false;
  function idb(){
    if (typeof indexedDB === "undefined") return Promise.resolve(null);
    if (!idbPromise) idbPromise = new Promise(res => { try { const rq = indexedDB.open("profitnode_radar", 1); rq.onupgradeneeded = () => rq.result.createObjectStore("kv"); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); rq.onblocked = () => res(null); } catch (_e) { res(null); } });
    return idbPromise;
  }
  async function idbPut(key, val){
    const db = await idb(); if (!db) return false;
    return new Promise(res => { try { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(val, key); tx.oncomplete = () => res(true); tx.onerror = tx.onabort = () => res(false); } catch (_e) { res(false); } });
  }
  async function idbGet(key){
    const db = await idb(); if (!db) return null;
    return new Promise(res => { try { const rq = db.transaction("kv").objectStore("kv").get(key); rq.onsuccess = () => res(rq.result || null); rq.onerror = () => res(null); } catch (_e) { res(null); } });
  }
  let lastWrite = Promise.resolve();
  function saveLast(val){
    lastTouched = true;
    lastWrite = lastWrite.then(() => idbPut("last", val)).then(ok => { if (ok) { try { localStorage.removeItem(LS_LAST); } catch (_e) {} } else lsSet(LS_LAST, val); });
    return lastWrite;
  }
  function applySaved(saved){ UI.ads = saved.ads; UI.mode = saved.mode || ""; UI.at = saved.at || ""; UI.notes = saved.notes || []; UI.tracks = saved.tracks || {}; UI.sweepNote = saved.sweepNote || ""; if (typeof pnRefreshRadarNav === "function") pnRefreshRadarNav(); }
  const saved = ls(LS_LAST, null);
  if (saved && Array.isArray(saved.ads)) applySaved(saved);

  /* Hunting memory: saved searches, watchlist, what has been seen, remembered asks, pinned values and filters.
     Lives in this browser and, when signed in to the PROFITNODE cloud, syncs to its own row (never the ledger). */
  const LS_HUNT = "profitnode_radar_hunt_v1";
  let H = ls(LS_HUNT, null);
  H = H && H.v === 1 ? Object.assign(E.emptyHunt(), H) : E.emptyHunt();
  ["hunts", "watch", "seen", "memory", "prices", "picks", "reviews", "observations", "expeditionAsks", "realized", "corrections"].forEach(k => { if (!H[k] || typeof H[k] !== "object") H[k] = {}; });
  if (!H.settings || !H.settings.v) H.settings = E.emptyHunt().settings;
  H.settings.v = Object.assign({hideJunk: true, maxEur: null, minGrade: "", dealPct: E.DEAL_PCT, haveStock: false}, H.settings.v);
  Object.keys(UI.prices).forEach(k => { if (!H.prices[k]) H.prices[k] = {v: UI.prices[k], u: 1}; });
  function pricesFromHunt(){ UI.prices = {}; Object.keys(H.prices).forEach(k => { const p = H.prices[k]; if (p && p.v != null) UI.prices[k] = p.v; }); }
  pricesFromHunt();
  const SET = () => H.settings.v;
  let cloudTimer = null;
  function saveHunt(){ lsSet(LS_HUNT, H); lsSet(LS_PRICES, UI.prices); scheduleCloud(); }
  function touchSettings(){ H.settings.u = Date.now(); saveHunt(); }
  function scheduleCloud(){ if (cloudTimer) clearTimeout(cloudTimer); cloudTimer = setTimeout(() => { cloudTimer = null; cloudSync(); }, 2500); }
  const nowMs = () => Date.now();
  function ago(iso){
    const t = Date.parse(iso); if (!t) return "never";
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 2) return "just now"; if (m < 90) return m + " min ago";
    const h = Math.round(m / 60); if (h < 36) return h + " h ago";
    return Math.round(h / 24) + " days ago";
  }

  const style = document.createElement("style");
  style.id = "pn-bloodworks-radar-v1";
  style.textContent = `
    .content[data-bw-radar]{--rd-bg:#100c16;--rd-card:#181320;--rd-field:rgba(255,255,255,.04);--rd-line:rgba(255,255,255,.08);--rd-line2:rgba(255,255,255,.14);
      --rd-text:#f4f0f8;--rd-mute:#aca3b8;--rd-bad:#ff7d8c;--rd-key:#e9e3f0;--rd-dim:#c9c1d2;--rd-red:#ff2349;--rd-red2:#b3142f;--rd-amber:#f2c94c;--rd-ok:#3ecf7e;
      padding:0 clamp(16px,2.2vw,32px) 40px!important;max-width:none!important;min-height:calc(100vh - 82px);background:var(--rd-bg)!important;color:var(--rd-text);font-family:${SANS}}
    .content[data-bw-radar]>*{max-width:1760px;margin-left:auto!important;margin-right:auto!important}
    .topbar:has(+ .content[data-bw-radar]){display:flex!important;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 20px;min-height:0!important;padding:9px max(clamp(16px,2.2vw,32px),calc((100% - 1770px) / 2))!important;background:#120e18!important;border-bottom:1px solid var(--rd-line,rgba(255,255,255,.08))!important;box-shadow:none!important}
    .topbar:has(+ .content[data-bw-radar]):before,.topbar:has(+ .content[data-bw-radar]):after{content:none!important;display:none!important}
    .topbar:has(+ .content[data-bw-radar]) h1{margin:0!important;font:600 21px/1.15 ${SANS}!important;letter-spacing:.02em!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    .topbar:has(+ .content[data-bw-radar]) h1:before{content:none!important;display:none!important}
    .topbar:has(+ .content[data-bw-radar]) .sub{margin:3px 0 0!important;font:400 13px/1.35 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#b4abc0!important}
    .topbar:has(+ .content[data-bw-radar]) .topbar-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    .rd-status.is-bad{color:#ff8a98}
    .rd-status.is-warn{color:#f2c14e}
    .rd-status.is-ok{color:#3ecf7e}
    .rd-cloud{margin-right:6px;font:400 12px/1.4 ${SANS};color:#9b92a6}
    .rd-cloud.is-bad{color:#ff8a98}
    .topbar .rd-open{display:inline-flex;align-items:center;gap:8px;min-height:34px;padding:0 13px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:8px!important;background:transparent!important;color:#c9c1d2!important;font:500 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    .topbar .rd-open:hover{border-color:rgba(255,255,255,.3)!important;color:#fff!important}
    .topbar .rd-open[aria-expanded="true"]{border-color:rgba(255,255,255,.5)!important;background:rgba(255,255,255,.08)!important;color:#fff!important}
    .topbar .rd-open em{font-style:normal;font-variant-numeric:tabular-nums;color:#9b92a6}

    [data-bw-radar] .rd-input{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 16px;align-items:stretch;padding:16px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card);margin-top:12px!important}
    [data-bw-radar] [hidden]{display:none!important}
    [data-bw-radar] .rd-input textarea{grid-column:1;width:100%;min-height:78px;max-height:260px;resize:vertical;box-sizing:border-box;padding:12px 14px!important;border:1px solid var(--rd-line2)!important;border-radius:8px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;
      font:400 13px/1.45 ${MONO}!important;letter-spacing:0!important;text-transform:none!important;color-scheme:dark;outline:none}
    [data-bw-radar] .rd-input textarea:focus{border-color:rgba(255,255,255,.5)!important}
    [data-bw-radar] .rd-input textarea::placeholder{color:#7d7589}
    [data-bw-radar] .rd-side{grid-column:2;display:flex;flex-direction:column;gap:10px;justify-content:flex-start;min-width:190px}
    [data-bw-radar] .rd-go{min-height:46px;padding:0 22px!important;border:0!important;border-radius:8px!important;background:var(--rd-key)!important;color:#17121f!important;font:600 14px/1 ${SANS}!important;letter-spacing:.08em!important;text-transform:uppercase;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    [data-bw-radar] .rd-go:hover{background:#fff!important}
    [data-bw-radar] .rd-go[disabled]{opacity:.55;cursor:progress}
    [data-bw-radar] .rd-ghost{min-height:34px;padding:0 14px!important;border:1px solid var(--rd-line2)!important;border-radius:8px!important;background:transparent!important;color:var(--rd-dim)!important;font:500 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    [data-bw-radar] .rd-ghost:hover{border-color:rgba(255,255,255,.5)!important;color:#fff!important}
    [data-bw-radar] .rd-hint{grid-column:1/-1;margin:0;font:400 12.5px/1.5 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-grablink{display:inline-block;padding:2px 10px;border-radius:6px;border:1px solid var(--rd-line2);color:#fff;background:rgba(255,255,255,.08);font-weight:600;text-decoration:none;cursor:grab}
    [data-bw-radar] .rd-hint b{color:var(--rd-dim);font-weight:500}
    [data-bw-radar] .rd-notes{margin:10px 0 0;padding:0;list-style:none;font:400 12.5px/1.5 ${SANS};color:var(--rd-amber)}

    [data-bw-radar] .rd-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 0;background:var(--rd-bg)}
    [data-bw-radar] .rd-tiles{display:flex;flex-wrap:wrap;gap:6px}
    [data-bw-radar] .rd-tile{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 11px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-card)!important;text-align:left;cursor:pointer;clip-path:none!important;box-shadow:none!important;letter-spacing:0!important;text-transform:none!important;font:600 13px/1 ${SANS}!important;color:var(--g,#8a8a8a)!important}
    [data-bw-radar] .rd-tile:hover{border-color:rgba(255,255,255,.3)!important}
    [data-bw-radar] .rd-tile b{font:500 13px/1 ${SANS};font-variant-numeric:tabular-nums;color:var(--rd-text)}
    [data-bw-radar] .rd-tile[aria-pressed="false"]{border-style:dashed!important;background:transparent!important;color:var(--rd-mute)!important}
    [data-bw-radar] .rd-tile[aria-pressed="false"] b{color:var(--rd-mute)}
    [data-bw-radar] .rd-tile[aria-pressed="false"] span{text-decoration:line-through}
    [data-bw-radar] .rd-tile.g-GOD{--g:#ffe814}
    [data-bw-radar] .rd-tile.g-S{--g:#b565ff}
    [data-bw-radar] .rd-tile.g-A{--g:#4da3ff}
    [data-bw-radar] .rd-tile.g-B{--g:#5cf04a}
    [data-bw-radar] .rd-tile.g-UNRATED{--g:#f2c94c}

    [data-bw-radar] .rd-controls{display:flex;flex:1 1 auto;flex-wrap:wrap;align-items:center;gap:8px 14px;min-width:0}
    [data-bw-radar] .rd-controls input[type=text],[data-bw-radar] .rd-controls select{min-height:34px!important;padding:0 12px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background-color:var(--rd-field)!important;font:400 13.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--rd-text)!important;color-scheme:dark}
    [data-bw-radar] .rd-controls input[type=text]{flex:1 1 150px;min-width:130px;max-width:260px}
    [data-bw-radar] .rd-controls select{flex:0 0 auto!important;width:auto!important;min-width:130px;max-width:190px}
    [data-bw-radar] .rd-controls label{display:inline-flex;align-items:center;gap:8px;min-height:0!important;font:400 13px/1.2 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--rd-dim)!important;cursor:pointer}
    [data-bw-radar] .rd-controls label input{min-height:0!important;width:auto!important;margin:0}
    [data-bw-radar] .rd-count{margin-left:auto;white-space:nowrap;font:400 12.5px/1.2 ${SANS};color:var(--rd-mute)}

    /* Quiet rows: one name, one thing to do, at most two notes, three figures. No boxes around text; colour only where it decides something. */
    [data-bw-radar] .rd-tablewrap{overflow-x:auto;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card)}
    [data-bw-radar] table.rd-table{width:100%;min-width:1060px;table-layout:fixed;border-collapse:collapse;font:400 14px/1.4 ${SANS}}
    [data-bw-radar] .rd-table col.c-grade{width:78px}
    [data-bw-radar] .rd-table col.c-part{width:44%}
    [data-bw-radar] .rd-table col.c-num{width:100px}
    [data-bw-radar] .rd-table col.c-save{width:170px}
    [data-bw-radar] .rd-table col.c-power{width:76px}
    [data-bw-radar] .rd-table col.c-end{width:108px}
    [data-bw-radar] .rd-split col.c-end{width:84px!important}
    [data-bw-radar] .rd-table th{z-index:2;padding:8px 12px;box-shadow:inset 0 -1px 0 var(--rd-line);background:var(--rd-card);text-align:left;font:500 12.5px/1.2 ${SANS};letter-spacing:0;text-transform:none;color:var(--rd-mute);white-space:nowrap;position:sticky;top:0}
    [data-bw-radar] .rd-table th[data-rd-sort]{cursor:pointer;user-select:none}
    [data-bw-radar] .rd-table th[data-rd-sort]:hover,[data-bw-radar] .rd-table th.is-sorted{color:#fff}
    [data-bw-radar] .rd-table td{padding:7px 12px;border:0;border-top:1px solid rgba(255,255,255,.045);vertical-align:middle}
    [data-bw-radar] .rd-table th:first-child,[data-bw-radar] .rd-row>td:first-child{padding-left:18px}
    [data-bw-radar] .rd-row{cursor:pointer}
    [data-bw-radar] .rd-row:hover>td{background:rgba(255,255,255,.03)}
    [data-bw-radar] .rd-table td.num,[data-bw-radar] .rd-table th.num{text-align:right;white-space:nowrap}
    [data-bw-radar] .rd-table td.num{font-family:${SANS}!important;font-variant-numeric:tabular-nums;color:var(--rd-mute)}
    [data-bw-radar] .rd-table td.rd-ask{font-weight:600;color:var(--rd-text)}
    [data-bw-radar] .rd-table td.rd-profit.is-pos{font-weight:600;color:var(--rd-ok)}
    [data-bw-radar] .rd-row.w-SKIP .rd-name,[data-bw-radar] .rd-row.w-SKIP td.rd-ask,[data-bw-radar] .rd-row.w-SKIP td.rd-profit{font-weight:400;color:var(--rd-dim)}
    [data-bw-radar] .rd-row.is-junk{opacity:.55}
    [data-bw-radar] .rd-row.is-junk:hover{opacity:.9}
    [data-bw-radar] .rd-stamp{display:inline-flex;align-items:center;justify-content:center;min-width:42px;height:26px;padding:0 8px;border-radius:5px;font:700 13px/1 ${SANS};letter-spacing:.02em;box-sizing:border-box}
    [data-bw-radar] .rd-stamp.g-GOD{background:#ffe814;color:#1a1500}
    [data-bw-radar] .rd-stamp.g-S{background:#a335ee;color:#fff}
    [data-bw-radar] .rd-stamp.g-A{color:#6fb3ff;background:rgba(0,112,221,.18)}
    [data-bw-radar] .rd-stamp.g-B{color:#7fd877;background:rgba(60,200,60,.1)}
    [data-bw-radar] .rd-stamp.g-UNRATED{color:var(--rd-mute);background:rgba(255,255,255,.05)}
    [data-bw-radar] .rd-hw{display:inline-flex;align-items:center;flex:none;margin-left:10px;padding:1px 6px;border:1px solid currentColor;border-radius:4px;font:600 10px/1.5 ${MONO};letter-spacing:.06em;opacity:.85;vertical-align:middle}
    [data-bw-radar] .rd-hw.h-GOD{color:#ffd84a}[data-bw-radar] .rd-hw.h-S{color:#c58aff}[data-bw-radar] .rd-hw.h-A{color:#6fb3ff}[data-bw-radar] .rd-hw.h-B{color:#7fd877}[data-bw-radar] .rd-hw.h-C{color:#a9a1b6}
    [data-bw-radar] .rd-sidehead h2 .rd-hw{font-size:11px}
    [data-bw-radar] .rd-namewrap{display:flex;align-items:baseline;min-width:0;max-width:100%;grid-column:1/-1}
    [data-bw-radar] .rd-stamp.g-JUNK{color:#8a8a8a;background:rgba(157,157,157,.07)}
    [data-bw-radar] .rd-name{display:block;flex:0 1 auto;min-width:0;max-width:100%;overflow-wrap:anywhere;white-space:normal;font:600 15px/1.35 ${SANS};color:var(--rd-text);text-decoration:none}
    [data-bw-radar] a.rd-name:hover{text-decoration:underline;text-decoration-color:rgba(255,255,255,.4);text-underline-offset:3px}
    [data-bw-radar] .rd-where{display:block;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;color:var(--rd-mute)}
    [data-bw-radar] .rd-tag{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px;line-height:1.45;color:var(--rd-mute)}
    [data-bw-radar] .rd-tag.is-risk{color:#dcbc72}
    [data-bw-radar] .rd-tag.is-bad{color:var(--rd-bad)}
    [data-bw-radar] .rd-tag.is-good{color:#86cfa6}
    [data-bw-radar] .rd-pow{font-variant-numeric:tabular-nums;color:var(--t,var(--rd-mute))}
    [data-bw-radar] .rd-end{display:flex;align-items:center;justify-content:flex-end;gap:2px}
    [data-bw-radar] .rd-caret{flex:none;width:26px;height:26px;padding:0;border:0;background:none;color:var(--rd-mute);font:400 13px/1 ${SANS};cursor:pointer;transition:transform .12s ease}
    [data-bw-radar] .rd-row:hover .rd-caret{color:#fff}
    [data-bw-radar] .rd-caret.is-open{transform:rotate(90deg)}
    [data-bw-radar] .rd-line{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:baseline;gap:2px 12px;min-width:0}
    [data-bw-radar] .rd-save{display:flex;align-items:center;justify-content:flex-end;gap:10px}
    [data-bw-radar] .rd-save .rd-bar1{margin-right:auto}
    [data-bw-radar] .rd-bar1{display:inline-block;width:44px;height:4px;flex:none;border-radius:2px;background:rgba(255,255,255,.07);vertical-align:middle;overflow:hidden}
    [data-bw-radar] .rd-bar1 i{display:block;height:100%;border-radius:2px;background:var(--rd-ok)}
    [data-bw-radar] .rd-group td{padding:0!important;background:rgba(255,255,255,.022)}
    [data-bw-radar] .rd-group td>div{display:flex;flex-wrap:wrap}
    [data-bw-radar] .rd-group small{margin-left:6px;font:400 13px/1.3 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-group button{display:flex;align-items:baseline;gap:9px;width:auto;padding:9px 18px!important;border:0!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;text-align:left;text-transform:none!important;letter-spacing:0!important;color:var(--rd-mute)!important;cursor:pointer}
    [data-bw-radar] .rd-group button:hover{background:rgba(255,255,255,.025)!important}
    [data-bw-radar] .rd-group button[aria-expanded="true"]{flex:1 1 auto}
    [data-bw-radar] .rd-group b{font:600 15px/1.3 ${SANS}}
    [data-bw-radar] .rd-group em{font:400 14px/1.3 ${SANS};font-style:normal;font-variant-numeric:tabular-nums;color:var(--rd-mute)}
    [data-bw-radar] .rd-group i{font-style:normal;font-size:12px;transition:transform .12s ease}
    [data-bw-radar] .rd-group button[aria-expanded="true"] i{transform:rotate(90deg)}
    [data-bw-radar] .rd-empty{padding:42px 20px;text-align:center;color:var(--rd-mute);font:400 14px/1.6 ${SANS}}
    [data-bw-radar] .rd-empty b{display:block;margin-bottom:6px;color:var(--rd-dim);font:600 15px/1.3 ${SANS}}

    [data-bw-radar] details.rd-cal{margin-top:12px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card)}
    [data-bw-radar] details.rd-cal>summary{padding:10px 16px;cursor:pointer;font:600 13px/1.3 ${SANS};color:var(--rd-dim);list-style:none}
    [data-bw-radar] details.rd-cal>summary::-webkit-details-marker{display:none}
    [data-bw-radar] .rd-calbody{padding:0 16px 16px}
    [data-bw-radar] .rd-calbody p{margin:0 0 10px;font:400 12.5px/1.5 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-calgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px 16px}
    [data-bw-radar] .rd-calrow{display:flex;align-items:center;gap:10px;font:400 13px/1.3 ${SANS}}
    [data-bw-radar] .rd-calrow span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--rd-dim)}
    [data-bw-radar] .rd-calrow small{color:var(--rd-mute);font-size:11.5px;white-space:nowrap}
    [data-bw-radar] .rd-calrow input{width:76px!important;min-height:32px!important;padding:0 8px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;font:400 13px/1 ${SANS}!important;text-align:right;letter-spacing:0!important;color-scheme:dark}
    [data-bw-radar] .rd-calrow input.is-set{border-color:rgba(255,255,255,.5)!important}
    [data-bw-radar] .rd-excl{margin-top:14px;padding:12px 16px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card);font:400 12.5px/1.6 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-excl b{color:var(--rd-dim);font-weight:500}

    [data-bw-radar] .rd-controls input[type=number]{width:82px;min-height:34px!important;padding:0 10px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background-color:var(--rd-field)!important;font:400 13.5px/1 ${SANS}!important;color:var(--rd-text)!important;color-scheme:dark;letter-spacing:0!important}
    [data-bw-radar] .rd-star{width:30px;height:26px;min-height:0!important;padding:0!important;border:0!important;background:transparent!important;color:#8d849a!important;font:400 18px/1 ${SANS}!important;cursor:pointer;clip-path:none!important;box-shadow:none!important;border-radius:6px!important}
    [data-bw-radar] .rd-star:hover{color:#fff!important}
    [data-bw-radar] .rd-no{font-size:13px!important}
    [data-bw-radar] .rd-picks{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:6px 0 8px}
    [data-bw-radar] .rd-said{flex:1 1 200px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--rd-dim)}
    [data-bw-radar] .rd-why td .rd-src{font-weight:400}
    [data-bw-radar] [data-rd-cal]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start;margin-top:10px!important}
    [data-bw-radar] [data-rd-cal] details.rd-cal{margin:0}
    [data-bw-radar] [data-rd-cal] details.rd-cal[open]{grid-column:1/-1}
    [data-bw-radar] .rd-auditrow{display:grid;grid-template-columns:minmax(140px,1fr) minmax(160px,1fr) minmax(200px,1.5fr) minmax(160px,1fr);gap:8px 16px;align-items:center;padding:12px 0;border-bottom:1px solid var(--rd-line);font-size:13px}
    [data-bw-radar] .rd-auditrow>span:nth-of-type(3){color:var(--rd-dim)}
    [data-bw-radar] .rd-auditrow>button{justify-self:start}
    [data-bw-radar] .rd-auditentry{display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:14px 0}
    [data-bw-radar] .rd-auditentry input,[data-bw-radar] .rd-auditentry select{max-width:180px;min-height:34px;padding:4px 8px;background:var(--rd-field);color:var(--rd-text);border:1px solid var(--rd-line2);border-radius:6px;color-scheme:dark}
    [data-bw-radar] .rd-auditentry [data-rd-sale-note]{max-width:220px}
    [data-bw-radar] .rd-fix{margin-top:10px}[data-bw-radar] .rd-fix>summary{cursor:pointer;color:var(--rd-muted,#9b92a6)}[data-bw-radar] .rd-fix .rd-auditentry input{max-width:150px}[data-bw-radar] .rd-fix [data-rd-fix-reasons]{max-width:320px!important}
    [data-bw-radar] .rd-auditrecord{display:flex;gap:12px;justify-content:space-between;align-items:center;padding:6px 0;border-top:1px solid var(--rd-line);font-size:13px}
    @media(max-width:900px){[data-bw-radar] .rd-auditrow{grid-template-columns:1fr 1fr}}
    [data-bw-radar] .rd-mini.is-on{border-color:var(--rd-ok)!important;color:var(--rd-ok)!important}
    [data-bw-radar] .rd-paid{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;color:var(--rd-mute)}
    [data-bw-radar] .rd-paid input{width:92px!important;min-height:30px!important;padding:0 8px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;font:400 13.5px/1 ${SANS}!important;text-align:right;letter-spacing:0!important;color-scheme:dark}
    .rd-status .rd-undo{margin-left:6px;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;min-height:0!important;color:#fff!important;font:inherit!important;letter-spacing:0!important;text-transform:none!important;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
    [data-bw-radar] .rd-star.is-on{color:var(--rd-amber)!important}
    [data-bw-radar] span.rd-name[data-rd-expand]{cursor:pointer}
    [data-bw-radar] .rd-detail td{padding:4px 12px 12px!important;cursor:auto;background:rgba(255,255,255,.02)}
    [data-bw-radar] .rd-why{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 32px;padding:12px 16px;border:1px solid var(--rd-line);border-radius:8px;background:var(--rd-card);font:400 13.5px/1.5 ${SANS};color:var(--rd-dim)}
    [data-bw-radar] .rd-detail .rd-why{position:sticky;left:12px;box-sizing:border-box;width:100%;max-width:calc(100vw - 60px)}
    [data-bw-radar] .rd-why h4{margin:0 0 4px;font:600 13.5px/1.3 ${SANS};letter-spacing:0;text-transform:none;color:var(--rd-text)}
    [data-bw-radar] .rd-why p{margin:0 0 6px}
    [data-bw-radar] .rd-why table+p{margin-top:6px}
    [data-bw-radar] .rd-why p b{color:var(--rd-text);font-weight:600}
    [data-bw-radar] .rd-why table{width:100%;border-collapse:collapse}
    [data-bw-radar] .rd-why td{padding:3px 0!important;border:0!important;background:none!important;vertical-align:top;font-size:13.5px}
    [data-bw-radar] .rd-why>div{min-width:0}
    [data-bw-radar] .rd-buy>div+div,[data-bw-radar] .rd-detail .rd-buy{margin-top:12px}
    [data-bw-radar] .rd-detail .rd-kp{padding:8px 13px;border-radius:6px}
    [data-bw-radar] .rd-read{color:var(--rd-ok)}
    [data-bw-radar] .rd-why td:first-child,[data-bw-radar] .rd-why .rd-src{white-space:normal!important;overflow-wrap:anywhere}
    [data-bw-radar] .rd-why table{min-width:0!important}
    [data-bw-radar] .rd-why td:last-child{padding-left:14px!important;text-align:right;white-space:nowrap}
    [data-bw-radar] .rd-why .rd-src{color:var(--rd-mute);font-size:12.5px;display:block}
    [data-bw-radar] section.rd-panel{margin-top:12px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card)}
    [data-bw-radar] .rd-panel h3{margin:0;padding:12px 16px 6px;font:600 13px/1.3 ${SANS};letter-spacing:0;text-transform:none;color:var(--rd-dim)}
    [data-bw-radar] .rd-panel h3 small{margin-left:8px;font:400 12px/1.3 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-panelbody{padding:0 16px 14px}
    [data-bw-radar] .rd-hrow{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--rd-line);font:400 13px/1.35 ${SANS}}
    [data-bw-radar] .rd-hrow:first-child{border-top:0}
    [data-bw-radar] .rd-hrow .rd-hname{flex:1 1 auto;min-width:0;color:var(--rd-text);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    [data-bw-radar] .rd-hrow .rd-hmeta{color:var(--rd-mute);font-size:12px;white-space:nowrap}
    [data-bw-radar] .rd-hrow a{color:var(--rd-text);text-decoration:none;font-weight:500;white-space:nowrap}
    [data-bw-radar] .rd-hrow a:hover{color:#fff;text-decoration:underline}
    [data-bw-radar] .rd-expedition{margin:0 0 8px 0;border-top:1px solid var(--rd-line);color:var(--rd-mute);font:400 12px/1.4 ${SANS}}
    [data-bw-radar] .rd-expedition summary{padding:8px 0;cursor:pointer;list-style:none;color:var(--rd-dim)}
    [data-bw-radar] .rd-expedition summary::-webkit-details-marker{display:none}
    [data-bw-radar] .rd-expedition summary:before{content:'▸';display:inline-block;margin-right:7px;color:var(--rd-amber)}
    [data-bw-radar] .rd-expedition[open] summary:before{content:'▾'}
    [data-bw-radar] .rd-expedition p{margin:3px 0 9px;color:var(--rd-mute)}
    [data-bw-radar] .rd-expedition li{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;padding:5px 0;border-top:1px solid var(--rd-line)}
    [data-bw-radar] .rd-expedition ul{list-style:none;padding:0;margin:0 0 8px}
    [data-bw-radar] .rd-expedition li b{color:var(--rd-text);font-weight:500}
    [data-bw-radar] .rd-mini{min-height:28px;padding:0 10px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:transparent!important;color:var(--rd-dim)!important;font:500 12px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    [data-bw-radar] .rd-mini:hover{border-color:rgba(255,255,255,.5)!important;color:#fff!important}
    [data-bw-radar] .rd-controls .rd-clear{min-height:34px;padding:0 14px!important;white-space:nowrap}
    [data-bw-radar] .rd-hadd{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
    [data-bw-radar] .rd-hadd input{min-height:34px!important;padding:0 10px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;font:400 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color-scheme:dark}
    [data-bw-radar] .rd-hadd input[data-rd-hname]{flex:0 1 200px}
    [data-bw-radar] .rd-hadd input[data-rd-hurl]{flex:1 1 320px}
    [data-bw-radar] .rd-setrow{display:flex;flex-wrap:wrap;gap:12px 22px;align-items:center}
    [data-bw-radar] .rd-setrow label{display:inline-flex;align-items:center;gap:8px;font:400 13px/1.2 ${SANS};color:var(--rd-dim);text-transform:none;letter-spacing:0}
    [data-bw-radar] .rd-setrow input{width:84px;min-height:32px!important;padding:0 8px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;font:400 13px/1 ${SANS}!important;text-align:right;color-scheme:dark}
    /* one line per ad. The whole model name stays visible: the place is shortened first and only a very long name wraps. */
    @media (min-width:1440px){
      [data-bw-radar] .rd-line{display:flex;align-items:baseline;gap:12px}
      [data-bw-radar] .rd-line .rd-namewrap{flex:0 1 auto;min-width:46%;max-width:80%}
      [data-bw-radar] .rd-line .rd-where{flex:1 1 0;min-width:0;margin:0}
      .content[data-bw-radar]{scrollbar-gutter:stable}
      .topbar:has(+ .content[data-bw-radar]){padding-top:7px!important;padding-bottom:7px!important;border-right:10px solid transparent!important;background-clip:border-box!important}
      .topbar:has(+ .content[data-bw-radar])>div:first-child{display:flex;align-items:baseline;gap:16px;min-width:0}
      .topbar:has(+ .content[data-bw-radar]) .sub{min-width:0;margin:0!important}
    }
    /* list on the left, the chosen ad on the right */
    [data-bw-radar] .rd-split{display:grid;grid-template-columns:minmax(0,1fr) 500px;gap:14px;align-items:start}
    [data-bw-radar] .rd-split .rd-caret{display:none}
    [data-bw-radar] .rd-split .rd-table{min-width:0}
    [data-bw-radar] .rd-split .rd-row{scroll-margin:90px 0 12px}
    [data-bw-radar] .rd-split .rd-row.is-sel>td{background:rgba(255,255,255,.07)}
    [data-bw-radar] .rd-split .rd-row.is-sel>td:first-child{box-shadow:inset 3px 0 0 var(--rd-key)}
    [data-bw-radar] .rd-sidebox{position:sticky;top:50px;box-sizing:border-box;max-height:calc(100vh - 112px);overflow:auto;padding:18px 20px 14px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card);font:400 14px/1.5 ${SANS};color:var(--rd-dim)}
    [data-bw-radar] .rd-sidehead{display:flex;align-items:flex-start;gap:14px}
    [data-bw-radar] .rd-sidehead>div{flex:1 1 auto;min-width:0}
    [data-bw-radar] .rd-sidehead .rd-stamp{min-width:46px;height:34px;margin-top:1px;font-size:16px}
    [data-bw-radar] .rd-sidebox h2{margin:0;font:600 21px/1.25 ${SANS};letter-spacing:0;text-transform:none;color:var(--rd-text)}
    [data-bw-radar] .rd-sidehead p{margin:2px 0 0;color:var(--rd-mute)}
    [data-bw-radar] .rd-kp{flex:none;padding:9px 14px;border-radius:7px;background:var(--rd-key);color:#17121f;font:600 13.5px/1.2 ${SANS};text-decoration:none}
    [data-bw-radar] .rd-kp:hover{background:#fff}
    [data-bw-radar] .rd-quote{margin:10px 0 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--rd-mute)}
    [data-bw-radar] .rd-group .t-GOD b{color:#ffe814}
    [data-bw-radar] .rd-group .t-S b{color:#c58aff}
    [data-bw-radar] .rd-group .t-A b{color:#6fb3ff}
    [data-bw-radar] .rd-group .t-B b{color:#7fd877}
    [data-bw-radar] .rd-group .t-UNRATED b,[data-bw-radar] .rd-group .t-JUNK b,[data-bw-radar] .rd-group .t-WAITING b{font-weight:500;color:var(--rd-dim)}
    [data-bw-radar] .rd-table td.rd-profit{color:var(--rd-dim)}
    [data-bw-radar] .rd-profit:not(.is-pos) .rd-bar1 i{background:#7d748a}
    [data-bw-radar] .rd-deal{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:16px 0 0;color:var(--rd-dim)}
    [data-bw-radar] .rd-deal b{font:600 25px/1.2 ${SANS};color:var(--rd-text)}
    [data-bw-radar] .rd-deal.is-pos b{color:var(--rd-ok)}
    [data-bw-radar] .rd-figures{display:flex;gap:30px;margin-top:12px}
    [data-bw-radar] .rd-figures em{display:block;font-style:normal;color:var(--rd-mute)}
    [data-bw-radar] .rd-figures strong{display:block;font:600 18px/1.3 ${SANS};font-variant-numeric:tabular-nums;white-space:nowrap;color:var(--rd-text)}
    [data-bw-radar] .rd-facts{margin-top:12px}
    [data-bw-radar] .rd-facts summary{cursor:pointer;font:500 13.5px/1.4 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-facts summary:hover{color:#fff}
    [data-bw-radar] .rd-detail .rd-facts .rd-why{margin-top:8px}
    [data-bw-radar] .rd-morecols{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:12px;align-items:start}
    [data-bw-radar] .rd-setup input[type=number]{width:80px!important;min-height:32px!important;padding:0 8px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;color-scheme:dark}
    [data-bw-radar] .rd-ev{display:inline-flex;align-items:center;gap:7px;margin-top:2px;color:var(--rd-dim)}
    [data-bw-radar] .rd-ev:before{content:"";flex:none;box-sizing:border-box;width:9px;height:9px;border:2px solid currentColor;border-radius:50%}
    [data-bw-radar] .rd-ev.is-FINAL:before{border-color:var(--rd-ok);background:var(--rd-ok)}
    [data-bw-radar] .rd-ev.is-STALE,[data-bw-radar] .rd-ev.is-FAILED,[data-bw-radar] .rd-again{color:var(--rd-amber)}
    [data-bw-radar] .rd-cond{margin:10px 0 0!important;color:var(--rd-dim)}
    [data-bw-radar] .rd-cond b{font-weight:600;color:var(--rd-text)}
    [data-bw-radar] .rd-cond.is-risk b{color:var(--rd-amber)!important}
    [data-bw-radar] .rd-cond.is-bad b{color:var(--rd-bad)!important}
    [data-bw-radar] .rd-sidebox .rd-src{margin:2px 0 0;font-size:13px;color:var(--rd-mute)}
    [data-bw-radar] .rd-sidebox .rd-said,[data-bw-radar] .rd-sidebox .rd-picks .rd-kp{display:none}
    [data-bw-radar] .rd-sidebox .rd-picks{justify-content:space-between;gap:8px;margin-top:10px;padding:12px 0;border-top:1px solid var(--rd-line);border-bottom:1px solid var(--rd-line)}
    [data-bw-radar] .rd-sidebox .rd-mini{min-height:32px}
    [data-bw-radar] .rd-sidebox .rd-paid{gap:6px}
    [data-bw-radar] .rd-sidebox .rd-paid input{width:78px!important;min-height:32px!important}
    [data-bw-radar] .rd-sidebox .rd-why{display:block;padding:0;border:0;background:none;font-size:14px}
    [data-bw-radar] .rd-sidebox .rd-why>div{margin-top:14px}
    [data-bw-radar] .rd-setup{grid-column:1/-1;order:-1;display:flex;flex-wrap:wrap;align-items:center;gap:8px 32px;padding:4px 2px}
    [data-bw-radar] .rd-setup label{display:inline-flex;align-items:center;gap:8px;min-height:0!important;font:400 13.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--rd-dim)!important;cursor:pointer}
    [data-bw-radar] .rd-setup label input{width:auto!important;min-height:0!important;margin:0}
    [data-bw-radar] .rd-keys{margin:0;font-size:13.5px;color:var(--rd-dim)}
    [data-bw-radar] .rd-keys kbd{display:inline-block;margin:0 3px 0 8px;padding:1px 6px;border:1px solid var(--rd-line2);border-radius:4px;background:none;font:500 11.5px/1.4 ${SANS};color:var(--rd-dim)}
    [data-bw-radar] .rd-keys kbd:first-child{margin-left:0}
    [data-bw-radar] .rd-keys kbd+kbd{margin-left:0}
    /* RADAR's visual layer: restrained depth around the data, with the grade still doing the talking. */
    .content[data-bw-radar]{
      --rd-bg:#100c16;--rd-card:#1b1523;--rd-field:rgba(255,255,255,.045);
      --rd-line:rgba(212,193,233,.105);--rd-line2:rgba(212,193,233,.19);
      background:radial-gradient(ellipse 760px 420px at 6% -120px,rgba(124,48,113,.16),transparent 75%),
        radial-gradient(ellipse 640px 380px at 100% 160px,rgba(70,40,110,.12),transparent 80%),var(--rd-bg)!important;
    }
    .topbar:has(+ .content[data-bw-radar]){
      background:linear-gradient(100deg,#1b1123 0%,#130e1a 60%,#100c16 100%)!important;
      border-bottom:1px solid rgba(203,168,224,.18)!important;
      box-shadow:0 8px 28px rgba(0,0,0,.15)!important;
    }
    .topbar:has(+ .content[data-bw-radar]) h1{
      font:600 25px/1.05 'Oswald',${SANS}!important;letter-spacing:.085em!important;
      text-transform:uppercase!important;
    }
    .topbar .rd-open,.content[data-bw-radar] .rd-mini,.content[data-bw-radar] .rd-ghost{
      transition:background-color .16s ease,border-color .16s ease,color .16s ease;
    }
    [data-bw-radar] .rd-input,[data-bw-radar] section.rd-panel,[data-bw-radar] details.rd-cal{
      border-color:var(--rd-line2);border-radius:14px;
      background:linear-gradient(145deg,rgba(46,32,57,.86),rgba(25,19,34,.98) 60%);
      box-shadow:0 12px 30px rgba(0,0,0,.13),inset 0 1px rgba(255,255,255,.035);
    }
    [data-bw-radar] .rd-bar{
      gap:10px 18px;padding:12px 0;
      background:linear-gradient(180deg,var(--rd-bg) 76%,rgba(16,12,22,.94));
    }
    [data-bw-radar] .rd-tile{
      border-radius:8px!important;background:linear-gradient(180deg,#292033,#1d1726)!important;
      box-shadow:inset 0 1px rgba(255,255,255,.045)!important;
      transition:background-color .15s ease,border-color .15s ease;
    }
    [data-bw-radar] .rd-tile:hover{border-color:var(--g)!important}
    [data-bw-radar] .rd-tile[aria-pressed="false"]{box-shadow:none!important}
    [data-bw-radar] .rd-controls input[type=text],[data-bw-radar] .rd-controls select{
      border-radius:8px!important;background-color:#211a2b!important;
    }
    [data-bw-radar] .rd-controls input[type=text]:focus-visible,[data-bw-radar] .rd-controls select:focus-visible,
    [data-bw-radar] button:focus-visible,[data-bw-radar] a:focus-visible{
      outline:2px solid #c59bdd!important;outline-offset:2px;
    }
    [data-bw-radar] .rd-tablewrap{
      border-color:var(--rd-line2);border-radius:14px;
      background:linear-gradient(180deg,#211a2b,#1a1522 150px);
      box-shadow:0 18px 42px rgba(0,0,0,.19),inset 0 1px rgba(255,255,255,.04);
    }
    [data-bw-radar] .rd-table th{
      padding-top:11px;padding-bottom:11px;background:#241c2e;
      box-shadow:inset 0 -1px rgba(219,189,239,.16);
      color:#bcb0ca;font-size:12px;letter-spacing:.035em;
    }
    [data-bw-radar] .rd-table td{border-top-color:rgba(233,218,245,.075)}
    [data-bw-radar] .rd-row:hover>td{background:rgba(170,118,215,.085)}
    [data-bw-radar] .rd-split .rd-row.is-sel>td{background:rgba(160,110,205,.13)}
    [data-bw-radar] .rd-split .rd-row.is-sel>td:first-child{box-shadow:inset 3px 0 #d7a6ff}
    [data-bw-radar] .rd-group td{background:#2a2135}
    [data-bw-radar] .rd-group button{padding-top:11px!important;padding-bottom:11px!important}
    [data-bw-radar] .rd-group b{letter-spacing:.015em}
    [data-bw-radar] .rd-stamp{border:1px solid rgba(255,255,255,.09);box-shadow:inset 0 1px rgba(255,255,255,.08)}
    [data-bw-radar] .rd-stamp.g-GOD{border-color:#ffe814}
    [data-bw-radar] .rd-stamp.g-S{border-color:rgba(210,140,255,.48)}
    [data-bw-radar] .rd-sidebox{
      border-color:rgba(211,172,239,.24);border-radius:14px;
      background:radial-gradient(ellipse 480px 270px at 110% -30px,rgba(123,70,161,.2),transparent 78%),
        linear-gradient(150deg,#291e34,#1b1523 55%);
      box-shadow:0 20px 50px rgba(0,0,0,.26),inset 0 1px rgba(255,255,255,.055);
    }
    [data-bw-radar] .rd-sidebox h2{letter-spacing:-.015em}
    [data-bw-radar] .rd-deal{padding:14px 0 0;border-top:1px solid var(--rd-line2)}
    [data-bw-radar] .rd-deal b{font-variant-numeric:tabular-nums;letter-spacing:-.03em}
    [data-bw-radar] .rd-figures{padding-bottom:14px;border-bottom:1px solid var(--rd-line2)}
    [data-bw-radar] .rd-kp{transition:background-color .15s ease}
    @media (prefers-reduced-motion:reduce){
      [data-bw-radar] .rd-tile,.topbar .rd-open,[data-bw-radar] .rd-mini,[data-bw-radar] .rd-ghost,[data-bw-radar] .rd-kp{transition:none!important}
    }
    @media (min-width:1760px) and (max-width:2499px){
      [data-bw-radar] .rd-split .rd-table td,[data-bw-radar] .rd-split .rd-table th{padding-left:9px;padding-right:9px}
    }
    /* one-line filter bar and column names stay in view while the list scrolls */
    @media (min-width:981px){.topbar:has(+ .content[data-bw-radar]){flex-wrap:nowrap}.topbar:has(+ .content[data-bw-radar]) .topbar-actions{flex:none;flex-wrap:nowrap}}
    @media (min-width:1440px){[data-bw-radar] .rd-tablewrap{overflow:clip}}
    @media (min-width:1760px){
      [data-bw-radar] .rd-bar{position:sticky;top:0;z-index:5;flex-wrap:nowrap;height:58px;box-sizing:border-box}
      [data-bw-radar] .rd-tiles,[data-bw-radar] .rd-controls{flex-wrap:nowrap}
      [data-bw-radar] .rd-controls label{white-space:nowrap}
      [data-bw-radar] .rd-table th{top:58px}
    }
    /* the owner's 27" 4K screen (about 2560 wide at 150%): larger text and more air, not more text. Capped so the eye does not cross the whole screen. */
    @media (min-width:2500px){
      .content[data-bw-radar]>*{max-width:2200px}
      [data-bw-radar] .rd-split{grid-template-columns:minmax(0,1fr) 560px;gap:18px}
      [data-bw-radar] .rd-table col.c-num{width:124px}
      [data-bw-radar] .rd-table col.c-save{width:210px}
      [data-bw-radar] .rd-deal b{font-size:30px}
      [data-bw-radar] .rd-figures strong{font-size:21px}
      [data-bw-radar] .rd-facts summary{font-size:15px}
      [data-bw-radar] .rd-sidebox{padding:22px 26px 16px;font-size:15.5px}
      [data-bw-radar] .rd-sidebox h2{font-size:25px}
      [data-bw-radar] .rd-kp{font-size:15px}
      [data-bw-radar] .rd-keys,[data-bw-radar] .rd-setup label{font-size:14.5px!important}
      [data-bw-radar] .rd-sidebox .rd-paid input{width:92px!important}
      [data-bw-radar] .rd-sidebox .rd-why,[data-bw-radar] .rd-sidebox .rd-why td{font-size:15px}
      .topbar:has(+ .content[data-bw-radar]){padding:7px max(32px,calc((100% - 2210px) / 2))!important}
      .topbar:has(+ .content[data-bw-radar]) .sub,.topbar .rd-open{font-size:14.5px!important}
      [data-bw-radar] .rd-tile,[data-bw-radar] .rd-tile b,[data-bw-radar] .rd-controls label,[data-bw-radar] .rd-controls input,[data-bw-radar] .rd-controls select,[data-bw-radar] .rd-controls .rd-mini{font-size:14.5px!important}
      [data-bw-radar] .rd-count,[data-bw-radar] .rd-hint,[data-bw-radar] .rd-notes,[data-bw-radar] .rd-calbody p,[data-bw-radar] .rd-excl{font-size:14px}
      [data-bw-radar] .rd-hrow,[data-bw-radar] .rd-calrow,[data-bw-radar] .rd-setrow label,[data-bw-radar] .rd-panel h3,[data-bw-radar] details.rd-cal>summary{font-size:14.5px}
      [data-bw-radar] table.rd-table{font-size:16px}
      [data-bw-radar] .rd-table th{font-size:13.5px}
      [data-bw-radar] .rd-table td{padding-top:8px;padding-bottom:8px}
      [data-bw-radar] .rd-bar1{width:56px;height:5px}
      [data-bw-radar] .rd-picks .rd-mini,[data-bw-radar] .rd-paid,[data-bw-radar] .rd-paid input{font-size:14.5px!important}
      [data-bw-radar] .rd-name{font-size:17px}
      [data-bw-radar] .rd-where,[data-bw-radar] .rd-impact,[data-bw-radar] .rd-tag{font-size:15px}
      [data-bw-radar] .rd-group b{font-size:16.5px}
      [data-bw-radar] .rd-group em{font-size:15px}
      [data-bw-radar] .rd-group small{font-size:15px}
      [data-bw-radar] .rd-why,[data-bw-radar] .rd-why td{font-size:14.5px}
      [data-bw-radar] .rd-why h4{font-size:15px}
      [data-bw-radar] .rd-why .rd-src,[data-bw-radar] .rd-sidebox .rd-src{font-size:14px}
    }
    @media (max-width:1759px){.topbar:has(+ .content[data-bw-radar]) .rd-status{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}}
    @media (max-width:1300px){[data-bw-radar] .rd-why{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media (max-width:980px){
      [data-bw-radar] .rd-input{grid-template-columns:1fr}
      [data-bw-radar] .rd-why{grid-template-columns:1fr}
      [data-bw-radar] .rd-side{grid-column:1;flex-direction:row;align-items:center;min-width:0}
    }
  `;
  document.head.appendChild(style);

  function esc2(s){ return typeof escHtml === "function" ? escHtml(s) : String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
  function money(rsd){ if (rsd == null || isNaN(rsd)) return "—"; return typeof formatMoney === "function" ? formatMoney(rsd) : E.fmtRsd(rsd); }
  function catalogReady(){ return typeof HardwareCatalog !== "undefined" && HardwareCatalog.status === "ready" && HardwareCatalog.gpus && HardwareCatalog.gpus.length > 0; }
  function tierClass(t){ return t ? "pn-tier-" + String(t).toLowerCase() : ""; }

  function group(r){
    if (r.category === "FULL_PC" || r.category === "BUNDLE") return r.category;
    return ["GPU", "CPU", "MOBO", "RAM", "STORAGE", "PSU"].indexOf(r.category) >= 0 ? r.category : "OTHER";
  }
  /* Main items: CPU, GPU, PSU, SSD / NVMe and half configurations. */
  function inCat(r){
    if (UI.cat === "MAIN") return E.mainItem(r);
    if (UI.cat === "HALF") return (r.flags || []).indexOf("HALF_BUILD") >= 0;
    return UI.cat === "ALL" || group(r) === UI.cat;
  }
  function sortVal(r, key){
    switch (key) {
      case "grade": return E.GRADE_RANK[r.grade];
      case "name": return String(r.hardwareName || r.title).toLowerCase();
      case "price": return r.priceRsd == null ? Infinity : r.priceRsd;
      case "value": return r.marketRsd == null ? -Infinity : r.marketRsd;
      case "delta": return r.ratio == null ? Infinity : r.ratio;
      case "power": return r.power == null ? -1 : r.power;
      case "saving": { const d = dealOf(r); return d ? d.share : -Infinity; }
      default: return null;
    }
  }
  /* The grade chips are the only grade filter. Hidden grades are a saved setting; an older "minimum grade" still counts until a chip is used. */
  function gradeOn(g){
    const c = SET();
    if (g === "JUNK") return !c.hideJunk && !c.minGrade;
    return !(c.hideGrades || {})[g] && E.passesFilters({grade: g}, {minGrade: c.minGrade});
  }
  function toggleGrade(g){
    const c = SET(), on = {}; GRADES.forEach(k => { on[k] = gradeOn(k); }); on[g] = !on[g];
    c.minGrade = ""; c.hideJunk = !on.JUNK; c.hideGrades = {};
    GRADES.forEach(k => { if (k !== "JUNK" && !on[k]) c.hideGrades[k] = true; });
    touchSettings();
  }
  function filtersOn(){ const c = SET(); return UI.cat !== "ALL" || !!UI.q.trim() || UI.view.freshOnly || UI.view.watchOnly || (c.maxEur != null && c.maxEur !== "") || GRADES.some(g => g !== "JUNK" && !gradeOn(g)); }
  function resetFilters(){ const c = SET(); UI.cat = "ALL"; UI.q = ""; UI.view.freshOnly = UI.view.watchOnly = false; c.maxEur = null; c.minGrade = ""; c.hideGrades = {}; touchSettings(); }
  /* Rows and decisions are worked out once per paint. */
  let shown = null, decisions = new Map();
  function freshPaint(){ shown = null; decisions = new Map(); }
  function decided(r){ let d = decisions.get(r); if (!d) decisions.set(r, d = E.decide(r, SET())); return d; }
  function visibleRows(){ return shown || (shown = pickRows()); }
  /* The owner's decision about an ad. Bought and "not for me" leave the list; messaged ads wait in their own group. */
  function pickOf(id){ const p = id && H.picks[id]; return p && !p.removed ? p : null; }
  function liveResults(){ return UI.out ? UI.out.results.filter(r => { const p = pickOf(r.id); return !p || p.s === "MESSAGED"; }) : []; }
  /* The list is split by grade, best first. Messaged ads wait in their own folded group. */
  const GROUPS = GRADES.concat("WAITING");
  const GROUP_LABEL = {GOD: "GOD", S: "S", A: "A", B: "B", UNRATED: "Not graded", JUNK: "JUNK", WAITING: "Messaged"};
  function groupOf(r){ return pickOf(r.id) ? "WAITING" : r.grade; }
  /* How good the deal is: share of the normal price, postage included. Green only when it is a good buy for a build. */
  const gone = r => !!(decided(r).sold || decided(r).unsafe);
  function dealOf(r){
    const v = E.savingOf(r);
    if (v == null) return null;
    /* the words show the market discount (asking against the normal price); the sort uses what it costs to get it */
    const pct = r.discountPct != null ? Math.abs(Math.round(r.discountPct)) : Math.round(Math.abs(v) / r.marketRsd * 100), below = r.discountPct != null ? r.discountPct > 0 : v > 0;
    return {share: v / r.marketRsd, pct, good: !gone(r) && r.priceRsd <= E.goodPrice(r, SET()), text: pct === 0 ? "normal price" : pct + "% " + (below ? "below" : "above")};
  }
  function byDeal(a, b){
    const x = dealOf(a), y = dealOf(b);
    return GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)) || gone(a) - gone(b) || (y ? y.share : -9) - (x ? x.share : -9);
  }
  function pickRows(){
    if (!UI.out) return [];
    const q = UI.q.trim().toLowerCase();
    const cfg = SET();
    let rows = liveResults().filter(r => gradeOn(r.grade) && E.passesFilters(r, cfg) && inCat(r));
    if (UI.view.watchOnly) rows = rows.filter(r => r.id && H.watch[r.id] && !H.watch[r.id].removed);
    if (UI.view.freshOnly) rows = rows.filter(r => r.track && (r.track.isNew || r.track.drop));
    if (q) rows = rows.filter(r => (String(r.hardwareName) + " " + r.title + " " + r.location).toLowerCase().indexOf(q) >= 0);
    /* A KP verdict can reveal its own ad once without changing the owner's saved filters. */
    if (UI.spotlightId) {
      const target = liveResults().find(r => String(r.id) === String(UI.spotlightId));
      if (target && !rows.includes(target)) rows.push(target);
    }
    if (UI.sort.key === "rank") rows = rows.slice().sort(byDeal);
    else {
      const k = UI.sort.key, d = UI.sort.dir;
      rows = rows.slice().sort((a, b) => { const x = sortVal(a, k), y = sortVal(b, k); return (x < y ? -1 : x > y ? 1 : 0) * d; });
    }
    return rows;
  }
  const BASIS_NAME = {USER: "pinned by you", REF: "dated reference", SEED: "reference price", CURVE: "power-score curve", RULE: "rule of thumb", DONOR: "donor value only"};
  function basisText(b){
    const parts = String(b || "").split("+"), base = BASIS_NAME[parts[0]] || parts[0].toLowerCase();
    const extra = parts.slice(1).map(x => x === "SWEEP" ? "lowered by this sweep's asking prices" : x === "MEMORY" ? "lowered by remembered asking prices" : x === "PAID" ? "moved towards what you paid" : x.toLowerCase());
    return [base].concat(extra).join(", ");
  }
  const FLAG_WHY = {
    SERVER_RAM: "The ad offers ECC/registered server memory. It is not suitable for the desktop rigs we build, so RADAR marks it JUNK regardless of asking price.",
    DEFECT: "The ad states a fault, so the value is cut to about a third (parts value) and the grade cannot beat B.",
    TOO_CHEAP: "Asking is under 35% of value. Real bargains exist, but this is also how scams and wrong listings look. Verify before trusting; grade capped at A.",
    PRICE_IMPLAUSIBLE: "Asking is under 12% of value. Treated as a box, accessory or typo.",
    AMBIGUOUS_VARIANT: "The ad does not say which memory size or variant. The cheaper one is assumed; the other grade is shown under the stamp.",
    VRAM_MISMATCH: "The memory size in the ad does not match any real version of this card.",
    MINING_EDITION: "A mining card, or the ad says it has no video outputs. It cannot drive a monitor by itself, so it is always JUNK, whatever the price.",
    MINING: "Mining is mentioned. Value is reduced a little.",
    CUT_DOWN: "A cut-down variant (2048SP). Valued at 85% of a normal one.",
    PAY_FIRST: "The seller asks for payment first. Grade capped at A.", SHIP_ONLY: "Shipping only, no chance to check it in person. Grade capped at A.",
    UNTESTED: "The seller did not test it. Grade capped at A.", REPAIRED: "Repaired or reflowed, so it may fail again. Grade capped at A.",
    NO_CABLES: "Some or all cables are missing, and cables from another model can destroy the rig. Valued lower, grade B at most.",
    PSU_UNSAFE: "The ad describes smoke, sparks, swollen capacitors or shocks. Never put it in a rig.", RISKY_PSU: "Gigabyte P750GM and P850GM units were known to fail violently and were exchanged in 2021.",
    COOLING_ISSUE: "A cooling problem is mentioned. Grade capped at A.",
    COOLER_BUNDLE: "GPU and additional cooling equipment are offered together; excluded from standalone GPU market comparisons.",
    QTY_UNCLEAR: "Quantity or price scope is unclear. The single-item reference is not multiplied.",
    MULTI_QTY: "Reads as several units; the value is multiplied and the asking price is treated as the total.",
    PER_UNIT: "Several units are for sale and the price is per unit.",
    DEALER_LIST: "A dealer listing many models. The price is probably the cheapest, so it is not graded.",
    RAM_GUESSED: "RAM size was not tied to DDR wording; a likely figure was assumed.",
    RAM_UNKNOWN: "RAM is not stated, so it is left out of the value.", STORAGE_UNKNOWN: "Storage is not stated, so it is left out of the value.",
    PARTIAL_VALUE: "Part of the offer could not be valued.", UNKNOWN_MODEL: "A part is not in the catalogs, so only the rest is valued.",
    FULL_PC: "A full PC is valued from the parts the ad actually identifies. Parts it does not state add nothing until they are identified.", BUNDLE: "Several parts are valued and added together.",
    MINING_DENIED: "The seller says it was not used for mining. That is their word, not verified.",
    POSSIBLY_SOLD: "The text mentions sold or reserved. Confirm it is still available. Grade capped at A.",
    STOCK_PHOTO: "The text suggests the photos are not of the real item. Ask for real photos. Grade capped at A.",
    EVIDENCE: "The seller mentions something checkable (a stress test, temperatures, warranty, a receipt or testing in person). Still ask to see it.",
    CLAIM_ONLY: "The seller says it works or is like new, with nothing to check it. A claim is a signal, not proof.",
    PRICE_FROM: "The price reads as a starting price, usually the cheapest item of several. Grade capped at A.",
    PLACEHOLDER_PRICE: "Not a real asking price (one dinar, 1.111, 12345 and the like). Not graded: ask the seller.",
    PRICE_MISMATCH: "The description names a different price from the listing. Check which one is real. Grade capped at A.",
    PRICE_PARTIAL: "The text suggests the price covers one part, not the whole configuration. Grade capped at A.",
    CATEGORY_MISMATCH: "The ad sits in a different category than the hardware it describes. Check what is really for sale. Grade capped at A.",
    PREFERRED: "On our list of platforms to hunt. Gets a small ranking edge among equal grades, never a better grade.",
    LOW_LIQUIDITY: "Good on paper, but it can make a finished rig harder to sell. Grade capped at A.",
    PREMIUM_COOLER: "A cooler design buyers prefer when price and condition match. Not valued extra: a nice cooler does not make an old card a bargain.",
    BLOWER: "One small fan pushes the heat out of the case, so it runs hotter and louder. Valued 15% lower, and the grade cannot beat A.",
    BASIC_COOLER: "A basic or reference cooler: usually louder and less liked by buyers.",
    NEGOTIABLE: "Not exceptional at asking, but worth an offer. The suggested prices below are ideas only; no offer is assumed accepted.",
    INCOMPLETE_BUILD: "Not a finished PC. The parts still needed are listed below with a market cost.",
    PARTS_UNSTATED: "The ad does not name the motherboard, power supply, case or cooler. They add nothing to the value until identified.",
    BOARD_MODEL_UNKNOWN: "Only the chipset is known, so the board is valued as an average one. No VRM, DIMM count or M.2 type is assumed.",
    BOARD_MODEL_UNCLEAR: "Several catalog boards fit the wording; the lower-rated one is used.",
    MISSING_IO_SHIELD: "The seller says the rear I/O shield is missing. Its replacement cost is unknown, so no amount was deducted from the reference. Check the photos and availability before buying.",
    OEM_BOARD: "A proprietary maker board (Dell, HP, Lenovo and similar). Fits only its own case and power supply; valued at 40% of a retail board. Grade capped at A.",
    LGA1700_DDR_VERIFY: "LGA1700 boards come as DDR4 or DDR5. The ad does not say which; our platform is DDR4.",
    DDR5_PLATFORM: "A DDR5 platform. Not one of our DDR4 hunting platforms.",
    M2_SATA_ONLY: "The M.2 slot is described as SATA. A SATA-only M.2 slot is not NVMe.",
    EXCLUDED_PART: "Contains a workstation or mining card. Those are excluded from our rigs, so it gets donor value only, but the rest of the PC still counts."
  };
  const capital = x => x.charAt(0).toUpperCase() + x.slice(1);
  /* One short note a row: the worst risk, else what changed. */
  function noteHtml(r){
    const t = r.track || {}, p = pickOf(r.id), warn = r.flags.filter(f => WARN_FLAGS.has(f) && FLAG_LABEL[f] && !QUIET_FLAGS.has(f)), bad = warn.find(f => BAD_FLAGS.has(f)) || (decided(r).unsafe && warn.find(f => f === "UNTESTED"));
    const n = p ? ["", "Messaged " + ago(p.at), ""] : decided(r).sold ? ["is-risk", "Reserved or sold", ""] : bad ? ["is-bad", capital(FLAG_LABEL[bad]), FLAG_WHY[bad]] : warn.length ? ["is-risk", capital(FLAG_LABEL[warn[0]]), FLAG_WHY[warn[0]]] :
      t.drop ? ["is-good", "↓ " + t.drop.pct + "% price drop", "Was " + money(t.drop.fromRsd)] : t.published ? ["is-good", "New", ""] : null;
    return n ? '<span class="rd-tag ' + n[0] + '" title="' + esc2(n[2] || n[1]) + '">' + esc2(n[1]) + "</span>" : "";
  }
  const roiPct = v => (Math.round(v * 10) / 10 + "%").replace("-", "−");
  function impactHtml(r){
    const rows = (r.fits || []).map(f => {
      const i = fitImpact(r, f); if (!i) return "";
      const note = [f.chosen ? "instead of " + f.chosen + ", not bought yet" : "still needs " + f.slots.map(slotName).join(", ")];
      let tip = "";
      if (i.gaps.length) { note.push("ROI needs a price for " + (i.gaps.length > 2 ? i.gaps.length + " more parts" : i.gaps.join(" and "))); tip = "Not counted: " + i.gaps.join(", ") + ". Add a price or a budget allocation to see ROI"; }
      else if (!i.sale) note.push("set an expected sale price to see ROI");
      else note.push("sells for " + money(i.sale));
      return "<tr><td>" + esc2(f.name) + '<span class="rd-src" title="' + esc2(tip) + '">' + esc2(note.join(" · ")) + "</span></td><td>" + esc2(money(i.from)) + " → " + esc2(money(i.to)) + (i.roiTo != null ? '<span class="rd-src">ROI ' + roiPct(i.roiFrom) + " → " + roiPct(i.roiTo) + "</span>" : "") + "</td></tr>";
    }).join("");
    if (!rows) return "";
    const offer = decided(r).action === "OFFER";
    return "<h4>Your builds</h4><table data-rd-impact>" + rows + '</table><p class="rd-src">Build cost: part at normal price → ' + (offer ? "at your offer" : "at asking") + (r.postageRsd ? ", with postage" : "") + "</p>";
  }
  /* The currency is named once, in the column heading. */
  const figure = rsd => money(rsd).replace(/\s*(RSD|€)\s*/g, "");
  const unit = () => /€/.test(money(1000)) ? "€" : "RSD";
  function dealCell(r){
    const d = dealOf(r);
    if (!d) return '<td class="num">—</td>';
    const range = E.savingRange(r), v = E.savingOf(r);
    /* a full bar is half price */
    const bar = d.share >= 0.02 ? '<i class="rd-bar1" aria-hidden="true"><i style="width:' + Math.round(Math.min(1, d.share * 2) * 100) + '%"></i></i>' : "";
    return '<td class="num rd-profit' + (d.good ? " is-pos" : "") + '" title="' + esc2(money(Math.abs(v)) + (v < 0 ? " above" : " below") + " normal" + (r.postageRsd ? ", postage included" : "") + (range && range.uncertain ? ". Counts only the parts the ad identifies" : "")) + '"><div class="rd-save">' + bar + "<span>" + d.text + "</span></div></td>";
  }
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function refLine(ref){
    if (!ref) return "";
    const m = String(ref.asOf || "").match(/^(\d{4})-(\d{2})/);
    const when = m ? MONTHS[Number(m[2]) - 1] + " " + m[1] : "";
    const stale = ref.age != null && ref.age > 150 ? " (about " + Math.round(ref.age / 30) + " months old, may be out of date)" : "";
    return (ref.kind === "SOLD" ? "your realized sale" : "your reference price") + (when ? ", " + when : "") + stale;
  }
  function p2(label, body){ return "<p><b>" + esc2(label) + "</b> " + body + "</p>"; }
  /* How sure RADAR is (Hardware DNA): what it identified, how it valued it, what it does not know and what holds the grade down. */
  const CONF_WORD = {HIGH:"High", MEDIUM:"Medium", LOW:"Low", UNKNOWN:"Unknown"};
  /* Too expensive is a bad deal, not bad hardware: such rows read OVER, broken or fake ones JUNK. */
  function stampLabel(r){ return r.overpriced ? "OVER" : GRADE_LABEL[r.grade]; }
  function stampNote(r){ return r.overpriced ? "Overpriced: the hardware is not the problem, the price is" : GRADE_NOTE[r.grade]; }
  function sureHtml(r){
    const v = r.valuation;
    if (!v && r.discountPct == null) return "";
    const dna = (r.components || []).map(c => c.dna).find(Boolean);
    const out = [];
    const ID_WORD = {HIGH: "sure", MEDIUM: "fairly sure", LOW: "not sure", UNKNOWN: "does not know"};
    if (r.identityConfidence) out.push(p2("What it is.", "RADAR is " + esc2(ID_WORD[r.identityConfidence] || r.identityConfidence) + " which model this is" + (dna && dna.identity === "AMBIGUOUS" ? ": the title fits " + esc2(dna.candidateModels.map(x => x.model).join(", ")) + ". Valued as the oldest until the label says which." : dna && dna.labelRequired ? ": the revision only shows on the label." : ".")));
    if (dna && dna.documentedSafetyConcern) out.push(p2("Known concern.", esc2(dna.documentedSafetyConcern)));
    if (dna && dna.identity !== "AMBIGUOUS") out.push(p2("Identified.", esc2(dna.model) + (dna.generation ? ", " + esc2({LEGACY:"legacy design", OLDER:"older generation", CURRENT:"current generation"}[dna.generation] || dna.generation) : "") + (dna.released ? " (" + esc2(dna.released) + ")" : "") + "."));
    if (v) out.push(p2("Confidence " + (CONF_WORD[v.confidence] || v.confidence).toLowerCase() + ".", esc2(v.why || "") + (v.confidence === "LOW" ? ". A generic estimate never grades above B." : ".")));
    if (r.discountPct != null) out.push(p2("Market discount.", esc2(Math.abs(Math.round(r.discountPct)) + "% " + (r.discountPct >= 0 ? "under" : "over") + " the normal price") + (r.postageRsd ? ". Costs " + esc2(money(r.acquisitionRsd)) + " with postage." : r.pickupRsd ? ". Local pickup saves about " + esc2(money(r.pickupRsd)) + " postage; not added to the discount." : ".")));
    const caps = (r.gradeCaps || []).filter(c => c.max === r.grade && r.grade !== "JUNK");
    if (caps.length) out.push(p2("Grade held at " + esc2(GRADE_LABEL[r.grade] || r.grade) + ".", esc2(caps.map(c => c.why).join(" "))));
    if ((r.missingInfo || []).length) out.push(p2("Not known.", esc2(r.missingInfo.join("; ")) + "."));
    const pu = r.assessment && r.assessment.purpose;
    if (pu && pu.goodwill === "NO" && pu.goodwillWhy) out.push(p2("Not for GOODWILL.", esc2(pu.goodwillWhy)));
    return out.length ? "<h4>How sure RADAR is</h4>" + out.join("") : "";
  }
  function adFacts(r){
    const cfg = SET();
    const range = E.savingRange(r);
    const partSum = (r.valueParts || []).reduce((a, p) => a + p.rsd, 0);
    const adj = r.marketRsd != null && (r.valueParts || []).length && Math.abs(r.marketRsd - partSum) > 50 ? "<tr><td>Adjusted for condition and risk<span class=\"rd-src\">stated fault, blower cooler, mining edition, cut-down variant, mining history or several units</span></td><td>" + (r.marketRsd - partSum < 0 ? "−" : "+") + money(Math.abs(r.marketRsd - partSum)).replace(/^[−-]/, "") + "</td></tr>" : "";
    const parts = (r.valueParts || []).map(p => "<tr><td>" + esc2(p.name) + '<span class="rd-src"' + (p.ref && p.ref.note ? ' title="' + esc2(p.ref.note) + '"' : "") + ">" + esc2(p.ref ? [refLine(p.ref)].concat(basisText(p.basis).split(", ").slice(1)).join(", ") : basisText(p.basis)) + "</span></td><td>" + money(p.rsd) + "</td></tr>").join("") + adj;
    const pct = r.ratio == null ? null : Math.round(r.ratio * 100);
    const cash = E.cashNeeded(r, cfg);
    const skipFlag = new Set(["NEGOTIABLE", "INCOMPLETE_BUILD", "CLAIM_ONLY", "EVIDENCE", "PREFERRED", "BUNDLE"]);
    const flagLines = (r.flags || []).filter(f => FLAG_WHY[f] && !skipFlag.has(f)).map(f => "<p><b>" + esc2((FLAG_LABEL[f] || f).replace(/^./, c => c.toUpperCase())) + ".</b> " + esc2(FLAG_WHY[f]) + (f === "LOW_LIQUIDITY" && r.liquidity ? " (" + esc2(r.liquidity) + ")" : "") + "</p>").join("");
    const signals = (r.evidenceTrace || []).filter(x => x.kind !== "MODEL").map(x => "<p><b>" + esc2(x.source) + ".</b> “" + esc2(x.quote) + "”</p>").join("");
    const seen = r.id && H.seen[r.id] ? H.seen[r.id] : null;
    const hist = r.id && H.watch[r.id] && H.watch[r.id].history && H.watch[r.id].history.length ? "<p><b>Price history.</b> " + H.watch[r.id].history.map(h => money(h[1]) + " (" + ago(h[0]) + ")").join(" → ") + "</p>" : "";
    const board = (r.components || []).filter(c => c.cat === "MOBO").map(c => c.modelKnown ? p2("Board.", esc2(c.name) + " is in the catalog" + (c.form ? " (" + esc2(c.form) + ")" : "") + (c.vrm != null ? ", power-delivery rating " + c.vrm : "") + ". Check the ad for RAM slots and NVMe.") : "").join("");
    const noOffer = r.noOffer ? p2("No offer worth making.", "It would take less than half of its value.") : "";
    const where = r.city ? p2("Location.", esc2(r.city) + (r.localCity ? ", local pickup: no postage and you test it in person." : ", so count on postage or a trip.")) : "";
    const tr = r.track || {};
    const also = (r.flags || []).filter(f => FLAG_LABEL[f] && !FLAG_WHY[f] && !QUIET_FLAGS.has(f)).map(f => FLAG_LABEL[f]);
    const track = (tr.refreshed ? "<p><b>Old ad, refreshed.</b> Its ad number is old, so it is not newly published.</p>" : "") + (tr.drop ? p2("Price drop.", "Was " + esc2(money(tr.drop.fromRsd)) + ".") : "") + (tr.rise ? p2("Price went up.", "Was " + esc2(money(tr.rise.fromRsd)) + ".") : "") + (also.length ? p2("Also noted.", esc2(also.join(", ")) + ".") : "");
    const grade = "<h4>About this ad</h4>" + (pct == null ? "<p>" + esc2(r.verdict) + "</p>" : p2("Grade " + GRADE_LABEL[r.grade] + ".", "Asking" + (r.postageRsd ? " plus estimated postage" : "") + " is " + pct + "% of the normal price.") + "") +
      (r.altGrade && r.altGrade !== r.grade ? "<p><b>If it is the " + esc2(r.altName) + ":</b> grade " + esc2(GRADE_LABEL[r.altGrade]) + ".</p>" : "") + (signals ? "<h4>Listing words</h4>" + signals : "") + flagLines + track + (seen ? '<p class="rd-src">First seen ' + esc2(ago(seen.first)) + "</p>" : "");
    const unk = (r.unknownParts || []).length ? p2("Not stated.", esc2(r.unknownParts.join(", ")) + ". These add nothing to the value until the ad identifies them." + (r.completeRsd ? " If they do come with it the value would be about " + esc2(money(r.completeRsd)) + (r.completeGrade ? " (grade " + esc2(GRADE_LABEL[r.completeGrade]) + ")" : "") + ". That is not assumed." : "")) : "";
    const comp = r.completion && r.completion.missing && r.completion.missing.length ? p2("To finish a build.", "Missing " + esc2(r.completion.missing.join(", ")) + ": about " + esc2(money(r.completion.estRsd)) + " at market" + ((r.completion.unpriced || []).length ? " plus " + esc2(r.completion.unpriced.join(", ")) + " (not priced here)" : "") + ". " + (cash ? (cfg.haveStock ? "You said you hold spare parts, so the cash needed now is about " + esc2(money(cash.nowRsd)) + "; those parts are still worth " + esc2(money(cash.completionRsd)) + " at market, so the real cost is " + esc2(money(cash.economicRsd)) + "." : "Buying them takes the total outlay to about " + esc2(money(cash.economicRsd)) + ".") : "")) : "";
    const value = "<h4>Where the normal price comes from</h4><table data-rd-price-table>" + (parts || "<tr><td>Not valued</td><td>—</td></tr>") + "</table>" +
      sureHtml(r) +
      (r.comparables ? '<p class="rd-src">Compared with ' + r.comparables + " similar ad" + (r.comparables === 1 ? "" : "s") + " in this sweep</p>" : "") + (range && range.highRsd !== range.lowRsd ? p2("Possible gap.", esc2(money(range.lowRsd)) + " to " + esc2(money(range.highRsd)) + ". The upper end depends on parts the ad has not identified; the grade uses the known parts only.") : "") + noOffer + unk;
    const tips = where + comp + board +
      ((r.preferred || []).length ? p2("On your hunting list.", esc2(r.preferred.join(", ")) + ".") : "") +
      hist;
    const buy = [impactHtml(r), tips ? "<h4>Buying it</h4>" + tips : ""].filter(Boolean).map(x => "<div>" + x + "</div>").join("");
    return {value, buy, grade};
  }
  const evidence = r => E.evidenceOf(r, null, r.id && UI.readFail[r.id]);
  function evidenceText(ev){
    if (ev.state === "FINAL") return "Full ad read";
    if (ev.state === "LISTING") return "Full ad not read yet";
    if (ev.state === "STALE") return "Read over 24 h ago, open it again";
    return ev.status === "PRICE_MISMATCH" ? "Price changed, sweep again" : "Full ad could not be read";
  }
  function evidenceHtml(r){ const ev = evidence(r); return '<span class="rd-ev is-' + ev.state + '" data-rd-ev="' + ev.state + '">' + esc2(evidenceText(ev)) + "</span>"; }
  /* [tone, what is known, what to do about it]. The seller's words are quoted, never confirmed. */
  function conditionText(r){
    if (r.riskReason && !(r.flags || []).some(f=>["DEFECT","PSU_UNSAFE","SERVER_RAM"].includes(f))) return ["is-risk", r.riskReason, ""];
    const c = E.conditionOf(r), said = c.said ? " The ad says “" + c.said + "”." : c.note ? " The ad mentions " + c.note + "." : "";
    switch (c.kind) {
      case "FAULT": return ["is-bad", "Stated fault.", (said || (c.kp ? " KP lists it as damaged or faulty." : "")) + " Not a working part."];
      case "NO_VIDEO": return ["is-bad", "No video output.", " A mining card cannot drive a monitor by itself."];
      case "UNSAFE": return ["is-bad", "Known dangerous model.", " These units were known to fail violently."];
      case "CONFLICT": return ["is-risk", "The ad contradicts itself.", said + " It also says it works. Ask which is true."];
      case "UNTESTED": return decided(r).unsafe ? ["is-bad", "Not tested.", said] : ["is-risk", "Not tested.", said + " See it running before you pay."];
      case "REPAIRED": return ["is-risk", "Repaired before.", said + " Ask what was done."];
      case "COOLING": return ["is-risk", "Cooling problem mentioned.", " Ask about noise and temperatures."];
      case "CABLES": return ["is-risk", "Cables missing.", " Ask which ones. Cables from another model can destroy the rig."];
      case "MINING": return ["is-risk", "Mining mentioned.", said + " Ask how long it ran."];
      default: return null;   /* a seller's claim is not proof, so it is not repeated here */
    }
  }
  /* LOWBALL is a suggestion, never advice to buy: the owner makes the call (2026-12-14). One quiet line, no button. */
  const lowballText = dec => dec && dec.action === "LOWBALL" ? "Lowball suggestion: offer up to " + money(dec.offerRsd) + " (" + Math.round(dec.discount * 100) + "% under asking) if you want it. Your call." : "";
  const lowballHtml = dec => lowballText(dec) ? '<p class="rd-src" data-rd-lowball>' + esc2(lowballText(dec)) + "</p>" : "";
  function dealHtml(r){
    const d = dealOf(r), cond = conditionText(r), decision = decided(r), o = r.grade === "UNRATED" || gone(r) ? null : r.offer;
    const fig = (label, rsd) => "<div><em>" + label + "</em><strong>" + (rsd == null ? "—" : esc2(money(rsd))) + "</strong></div>";
    const line = d ? '<p class="rd-deal' + (d.good ? " is-pos" : "") + '" data-rd-deal><b>' + d.text + (d.pct ? " normal" : "") + "</b>" + (r.postageRsd ? "<span>with " + esc2(money(r.postageRsd)) + " postage</span>" : "") + "</p>" : '<p class="rd-deal" data-rd-deal><span>' + esc2(r.verdict || "") + "</span></p>";
    const warning = decision.sold ? '<p class="rd-cond is-risk" data-rd-cond><b>Reserved or sold.</b></p>' : cond ? '<p class="rd-cond ' + cond[0] + '" data-rd-cond><b>' + esc2(cond[1]) + "</b>" + esc2(cond[2]) + "</p>" : "";
    return line + '<div class="rd-figures">' + fig("Asking", r.priceRsd) + fig("Normal", r.marketRsd) + (o ? fig("Most to pay", o.maxRsd) : "") + "</div>" + lowballHtml(decision) + warning;
  }
  function moreHtml(r){
    const f = adFacts(r), ev=E.evidenceLabels(r);
    const labels="<h4>Evidence</h4><p>Identification: "+esc2(ev.identification)+"</p><p>Condition: "+esc2(ev.condition)+"</p><p>Market: "+esc2(ev.market)+"</p>";
    return '<details class="rd-facts" data-rd-facts' + (UI.factsOpen ? " open" : "") + '><summary>Details</summary><div class="rd-why"><div>' + labels + f.value + "</div>" + (f.buy ? '<div class="rd-buy">' + f.buy + "</div>" : "") + "<div>" + f.grade + fixHtml(r) + "</div></div></details>";
  }
  /* The owner's correction of this assessment. Kept for review and regression tests; it never changes a market value. */
  function fixHtml(r){
    if (!r.id) return "";
    const c = H.corrections[r.id] && !H.corrections[r.id].removed ? H.corrections[r.id] : null;
    const sel = (name, opts, cur) => '<select data-rd-fix-' + name + ' aria-label="' + name + '">' + opts.map(o => '<option value="' + esc2(o[0]) + '"' + (o[0] === cur ? " selected" : "") + ">" + esc2(o[1]) + "</option>").join("") + "</select>";
    const inp = (name, label, v) => '<input type="number" min="0" step="100" data-rd-fix-' + name + ' placeholder="' + esc2(label) + '" aria-label="' + esc2(label) + '" value="' + (v == null ? "" : esc2(String(v))) + '">';
    const saved = c ? '<p class="rd-src">Your correction (' + esc2(c.date) + ", " + esc2(c.evidence === "ESTIMATE" ? "your estimate" : c.evidence === "PURCHASE" ? "real purchase" : "real sale") + "): " + esc2([c.corrected.valueRsd ? "value " + money(c.corrected.valueRsd) : "", c.corrected.grade ? "grade " + (GRADE_LABEL[c.corrected.grade] || c.corrected.grade) : "", c.corrected.maxRsd ? "most to pay " + money(c.corrected.maxRsd) : "", c.profitRsd != null ? "profit " + money(c.profitRsd) : ""].filter(Boolean).join(", ")) + '. <button type="button" class="rd-mini" data-rd-fix-remove="' + esc2(r.id) + '">Remove</button></p>' : "";
    const cc = c ? c.corrected : {};
    return '<details class="rd-fix" data-rd-fix="' + esc2(r.id) + '"' + (UI.fixOpen === r.id ? " open" : "") + '><summary>Correct this assessment</summary>' + saved + '<div class="rd-auditentry">' +
      inp("value", "Value (din)", cc.valueRsd) + sel("grade", [["", "Grade"]].concat(["GOD","S","A","B","JUNK"].map(g => [g, GRADE_LABEL[g] || g])), cc.grade || "") + inp("max", "Most to pay (din)", cc.maxRsd) +
      '<input type="text" maxlength="300" data-rd-fix-reasons placeholder="Why (e.g. legacy model, cables unknown)" aria-label="Reasons" value="' + esc2(c ? c.reasons : "") + '">' +
      sel("evidence", [["ESTIMATE", "My estimate"], ["PURCHASE", "I bought it"], ["SALE", "I sold it"]], c ? c.evidence : "ESTIMATE") +
      inp("buy", "Bought for (din)", c && c.purchaseRsd) + inp("sell", "Sold for (din)", c && c.resaleRsd) +
      '<button type="button" class="rd-mini" data-rd-fix-save="' + esc2(r.id) + '">Save correction</button></div></details>';
  }
  function whyHtml(r){ return '<tr class="rd-detail"><td colspan="' + COLS + '">' + pickBar(r) + evidenceHtml(r) + dealHtml(r) + moreHtml(r) + "</td></tr>"; }
  /* Wide screens keep the chosen ad open beside the list, so nothing moves while going through the ads. */
  const wide = typeof window.matchMedia === "function" ? window.matchMedia("(min-width:1760px)") : null;
  const split = () => !!(wide && wide.matches);
  let drawn = [];
  UI.readFail = {};
  function sideHtml(){
    const r = UI.sel && visibleRows().find(x => String(rowKey(x)) === String(UI.sel));
    if (!r) return '<div class="rd-empty">Choose an ad to see it here.</div>';
    return '<div class="rd-sidehead"><span class="rd-stamp g-' + r.grade + '" title="' + esc2(stampNote(r)) + '">' + esc2(stampLabel(r)) + "</span><div><h2>" + esc2(r.hardwareName) + hwBadge(r) + "</h2>" + evidenceHtml(r) + "</div>" + kpLink(r) + "</div>" +
      '<p class="rd-quote" title="' + esc2(r.title) + '">' + esc2([r.location, r.age].filter(Boolean).join(" · ")) + (r.title && r.title !== r.hardwareName ? " · “" + esc2(r.title) + "”" : "") + "</p>" +
      dealHtml(r) + pickBar(r) + moreHtml(r);
  }
  const kpLink = r => r.url ? '<a class="rd-kp" href="' + esc2(r.url) + '" target="_blank" rel="noopener noreferrer">Open on KP</a>' : "";
  function choose(key, scroll){
    UI.sel = key;
    const m = mount(); if (!m) return;
    m.querySelectorAll("tr.rd-row").forEach(tr => { const on = tr.getAttribute("data-key") === String(key); tr.classList.toggle("is-sel", on); if (on && scroll) tr.scrollIntoView({block: "nearest"}); });
    const s = m.querySelector("[data-rd-side]"); if (s) { s.innerHTML = sideHtml(); s.scrollTop = 0; }
  }
  /* the ad after this one, so a decision leads straight to the next ad */
  function neighbour(key){ const i = drawn.indexOf(String(key)); return i < 0 ? null : drawn[i + 1] || drawn[i - 1] || null; }
  /* Amounts are kept in RSD and typed in the currency on screen, unless the owner writes another one. */
  function paidField(rsd){ return rsd == null ? "" : String(unit() === "€" ? Math.round(rsd / E.fx * 100) / 100 : Math.round(rsd)); }
  function readPaid(text){
    const s = String(text || "").toLowerCase(), eur = /€|eur/.test(s) || (unit() === "€" && !/din|rsd/.test(s));
    const n = Number(s.replace(/[^\d.,]/g, "").replace(/[.,](?=\d{3}(?!\d))/g, "").replace(",", "."));
    return n > 0 && isFinite(n) ? Math.round(eur ? n * E.fx : n) : null;
  }
  function pickBar(r){
    if (!r.id) return "";
    const p = pickOf(r.id), id = ' data-id="' + esc2(r.id) + '"';
    return '<div class="rd-picks"><span class="rd-said" title="' + esc2(r.title) + '">“' + esc2(r.title) + '”</span>' + kpLink(r) + '<button type="button" title="Shortcut: M" class="rd-mini' + (p ? " is-on" : "") + '" data-rd-pick="MESSAGED"' + id + ' aria-pressed="' + !!p + '">' + (p ? "Messaged ✓" : "I messaged them") + '</button><span class="rd-paid"><button type="button" class="rd-mini" data-rd-pick="BOUGHT"' + id + '>Bought it for</button><input type="text" inputmode="decimal" data-rd-paid' + id + ' value="' + esc2(paidField(r.priceRsd)) + '" aria-label="Price you paid">' + unit() + '</span><button type="button" title="Shortcut: X" class="rd-mini" data-rd-pick="NO"' + id + ">Not for me</button></div>";
  }
  function rowKey(r){ return r.id || r.title; }
  function rowHtml(r){
    const ev = evidence(r);
    const where = (ev.state === "FINAL" ? '<span class="rd-read" title="RADAR read the full ad">✓</span> ' : ev.state === "LISTING" ? "" : '<span class="rd-again" title="' + esc2(evidenceText(ev)) + '">' + (ev.status === "PRICE_MISMATCH" ? "Price changed" : "Read again") + "</span> · ") + [r.location, r.age].filter(Boolean).map(esc2).join(" · ");
    const other = r.altGrade && r.altGrade !== r.grade ? ". If it is the " + r.altName + ": " + GRADE_LABEL[r.altGrade] : r.listingGrade && r.listingGrade !== r.grade ? ". The listing alone reads " + GRADE_LABEL[r.listingGrade] + ": open the ad, and if the full text holds up it gets that grade" : "";
    const caret = '<button type="button" class="rd-caret' + (UI.open[rowKey(r)] ? " is-open" : "") + '" data-rd-expand="' + esc2(rowKey(r)) + '" aria-expanded="' + (UI.open[rowKey(r)] ? "true" : "false") + '" title="Details" aria-label="Details">\u25B8</button>';
    const nameEl = r.url
      ? '<a class="rd-name" href="' + esc2(r.url) + '" target="_blank" rel="noopener noreferrer" title="' + esc2(r.title) + ' (opens on KupujemProdajem)">' + esc2(r.hardwareName) + "</a>"
      : '<span class="rd-name" data-rd-expand="' + esc2(rowKey(r)) + '" title="' + esc2(r.title) + '">' + esc2(r.hardwareName) + "</span>";
    const priceTxt = r.priceRsd == null ? (r.flags.indexOf("UNPRICED") >= 0 ? "no price" : "—") : figure(r.priceRsd);
    const basis = r.valueBasis ? ' title="Value basis: ' + esc2(r.valueBasis) + (r.comparables ? ", " + r.comparables + " comparable ads in this sweep" : "") + '"' : "";
    const key = rowKey(r), open = !!UI.open[key];
    const w = r.id && H.watch[r.id] && !H.watch[r.id].removed;
    const star = r.id ? '<button type="button" class="rd-star' + (w ? " is-on" : "") + '" data-rd-watch="' + esc2(r.id) + '" title="' + (w ? "Remove from watchlist" : "Add to watchlist") + '" aria-pressed="' + (w ? "true" : "false") + '">' + (w ? "★" : "☆") + "</button>" : "";
    const no = r.id ? '<button type="button" class="rd-star rd-no" data-rd-pick="NO" data-id="' + esc2(r.id) + '" title="Not for me: hide this ad for good" aria-label="Not for me">✕</button>' : "";
    drawn.push(String(key));
    return '<tr data-key="' + esc2(key) + '" class="rd-row' + (gone(r) ? " w-SKIP" : "") + (r.grade === "JUNK" ? " is-junk" : "") + (split() && String(UI.sel) === String(key) ? " is-sel" : "") + '">' +
      '<td><span class="rd-stamp g-' + r.grade + '" title="' + esc2(stampNote(r) + ". " + evidenceText(ev) + other) + '">' + esc2(stampLabel(r)) + "</span></td>" +
      '<td><div class="rd-line"><span class="rd-namewrap">' + nameEl + hwBadge(r) + "</span>" + (where ? '<span class="rd-where">' + where + "</span>" : "") + "</div></td>" +
      "<td>" + noteHtml(r) + "</td>" +
      '<td class="num rd-ask">' + priceTxt + "</td>" +
      '<td class="num"' + basis + ">" + figure(r.marketRsd) + "</td>" +
      dealCell(r) +
      '<td class="num c-power"><span class="rd-pow ' + tierClass(r.tier) + '"' + (r.tier ? ' title="' + esc2(r.tier) + '"' : "") + ">" + (r.power == null ? "—" : r.power) + "</span></td>" +
      '<td><div class="rd-end">' + star + no + caret + "</div></td></tr>" + (open && !split() ? whyHtml(r) : "");
  }
  function th(key, label, cls){
    const on = UI.sort.key === key;
    return '<th' + (key ? ' data-rd-sort="' + key + '"' : "") + ' class="' + (cls || "") + (on ? " is-sorted" : "") + '">' + label + (on ? (UI.sort.dir > 0 ? " ▲" : " ▼") : "") + "</th>";
  }

  /* GOD, S and A are open. The rest is folded unless it is all there is, or the owner is searching. */
  function groupOpen(a, first){ return UI.groups[a] != null ? UI.groups[a] : /^(GOD|S|A)$/.test(a) || first || !!UI.q.trim() || UI.view.watchOnly; }
  function groupsHtml(rows){
    const by = {}; rows.forEach(r => { const a = groupOf(r); (by[a] = by[a] || []).push(r); });
    const have = GROUPS.filter(a => by[a]);
    const button = (a, open) => '<button type="button" class="t-' + a + '" data-rd-group="' + a + '" aria-expanded="' + open + '"><i aria-hidden="true">\u25B8</i><b>' + GROUP_LABEL[a] + "</b>" + (GRADE_NOTE[a] && a !== "UNRATED" && a !== "JUNK" ? "<small>" + GRADE_NOTE[a] + "</small>" : "") + "<em>" + by[a].length + "</em></button>";
    const strip = html => '<tr class="rd-group"><td colspan="' + COLS + '"><div>' + html + "</div></td></tr>";
    let out = "", folded = "";
    have.forEach(a => {
      if (!groupOpen(a, a === have[0])) { folded += button(a, false); return; }
      if (folded) { out += "<tbody>" + strip(folded) + "</tbody>"; folded = ""; }
      out += "<tbody>" + strip(button(a, true)) + by[a].map(rowHtml).join("") + "</tbody>";
    });
    return out + (folded ? "<tbody>" + strip(folded) + "</tbody>" : "");
  }
  function tableHtml(){
    if (!UI.out) {
      if (UI.restoreState === "loading") return '<div class="rd-tablewrap"><div class="rd-empty"><b>Loading saved sweep…</b>RADAR is restoring your last results.</div></div>';
      if (UI.restoreState === "error") return '<div class="rd-tablewrap"><div class="rd-empty"><b>Could not restore results</b>Refresh RADAR or run a new sweep with RADAR GRAB.</div></div>';
      return '<div class="rd-tablewrap"><div class="rd-empty"><b>No sweep yet</b>Open a search on KupujemProdajem and press RADAR GRAB, or paste a copied results page above.</div></div>';
    }
    const rows = visibleRows(), side = split() && rows.length > 0;
    drawn = [];
    const cols = "<colgroup>" + ["grade", "part", "note", "num", "num", "save", "power", "end"].map(c => '<col class="c-' + c + '">').join("") + "</colgroup>", u = " " + unit();
    const head = cols + "<thead><tr>" + th("grade", "Grade") + th("name", "Part") + "<th></th>" + th("price", "Asking" + u, "num") + th("value", "Normal", "num") + th("saving", "Deal", "num") + th("power", "Power", "num c-power") + "<th></th></tr></thead>";
    const draw = () => rows.length ? (UI.sort.key === "rank" ? groupsHtml(rows) : "<tbody>" + rows.map(rowHtml).join("") + "</tbody>") : '<tbody><tr><td colspan="' + COLS + '"><div class="rd-empty"><b>Nothing matches</b>Every ad in this sweep is hidden by the filters above.</div></td></tr></tbody>';
    let body = draw();
    /* the chosen ad left the list, or nothing was chosen yet */
    if (side && !rows.some(r => String(rowKey(r)) === String(UI.sel))) { UI.sel = drawn[0] || null; drawn = []; body = draw(); }
    let ex = "";
    if (UI.showExcluded && UI.out.excluded.length) {
      ex = '<div class="rd-excl"><b>Excluded (' + UI.out.excluded.length + ")</b><br>" + UI.out.excluded.slice(0, 80).map(e => esc2(e.title) + " — " + esc2(e.verdict)).join("<br>") + "</div>";
    }
    const table = '<div class="rd-tablewrap"><table class="rd-table">' + head + body + "</table></div>";
    return (side ? '<div class="rd-split">' + table + '<aside class="rd-sidebox" data-rd-side aria-label="Chosen ad">' + sideHtml() + "</aside></div>" : table) + ex;
  }
  function tilesHtml(){
    const by = {}; liveResults().forEach(r => { by[r.grade] = (by[r.grade] || 0) + 1; });
    return GRADES.map(g => {
      const on = gradeOn(g);
      return '<button type="button" class="rd-tile g-' + g + '" data-rd-grade="' + g + '" aria-pressed="' + on + '" title="' + esc2(GRADE_NOTE[g] + ". Click to " + (on ? "hide" : "show")) + '"><span>' + esc2(GRADE_LABEL[g]) + "</span><b>" + (by[g] || 0) + "</b></button>";
    }).join("");
  }
  function countText(){
    if (!UI.out) return "";
    const n = visibleRows().length, total = liveResults().length;
    return n + " of " + total + " shown";
  }
  function controlsHtml(){
    return '<select data-rd-cat aria-label="Category">' + CATS.map(c => '<option value="' + c[0] + '"' + (UI.cat === c[0] ? " selected" : "") + ">" + c[1] + "</option>").join("") + "</select>" +
      '<input type="text" data-rd-q placeholder="Filter by name or city" value="' + esc2(UI.q) + '" autocomplete="off">' +
      '<button type="button" class="rd-mini" data-rd-reset' + (filtersOn() ? "" : " hidden") + '>Reset filters</button><span class="rd-count" data-rd-count>' + countText() + "</span>" + (UI.out ? '<button type="button" class="rd-mini rd-clear" data-rd-clear title="Remove this sweep from the page. Watchlist, decisions, saved searches and prices stay.">Clear ads</button>' : "");
  }
  function calHtml(){
    if (!UI.out) return settingsHtml();
    const seen = {}, items = [];
    UI.out.results.forEach(r => {
      if (r.category === "FULL_PC" || r.category === "BUNDLE") return;
      (r.valueParts || []).forEach(p => {
        if (!p.key) return;
        const e = seen[p.key] || (seen[p.key] = {key: p.key, name: p.name, n: 0, eur: p.rsd / E.fx, basis: p.basis});
        e.n++;
      });
    });
    Object.keys(seen).forEach(k => items.push(seen[k]));
    items.sort((a, b) => b.n - a.n);
    const rows = items.slice(0, 48).map(it => {
      const set = UI.prices[it.key] != null;
      return '<div class="rd-calrow"><span title="' + esc2(it.name) + '">' + esc2(it.name) + "</span><small>" + it.n + "× · " + esc2(basisText(it.basis)) + '</small><input type="number" min="0" step="1" data-rd-price="' + esc2(it.key) + '" class="' + (set ? "is-set" : "") + '" value="' + (set ? UI.prices[it.key] : "") + '" placeholder="' + Math.round(it.eur) + '" aria-label="Value in euros for ' + esc2(it.name) + '"></div>';
    }).join("");
    return auditHtml() + '<details class="rd-cal"' + (UI.calOpen ? " open" : "") + '><summary>Calibrate market values (' + items.length + ' models in this sweep)</summary><div class="rd-calbody"><p>Value is a reference price in euros for a normal used unit. Asking prices in a sweep, and prices RADAR remembers, can only lower it, never raise it, because asking is not what cards sell for. Type a figure to pin a model: a pinned value always wins. Clear the field to go back to the reference. Pinned values sync to your other devices when you are signed in.</p><div class="rd-calgrid">' + rows + "</div></div></details>" + settingsHtml();
  }
  function auditHtml(){
    const rows = E.marketAudit(H, UI.out.results, new Date().toISOString()), alerts = rows.filter(r => r.source);
    const findings = alerts.map(r => '<div class="rd-auditrow"><strong>' + esc2(r.name) + '</strong><span>Reference ' + esc2(money(r.referenceRsd)) + ' · ' + (r.driftPct > 0 ? '+' : '') + r.driftPct + '% drift</span><span>Asking, not sold: ' + r.asks + ' independent ads on ' + r.askDays + ' days (' + esc2((r.askFirst||'').slice(0,10)) + ' to ' + esc2((r.askLast||'').slice(0,10)) + ') · ' + esc2(money(r.askLowRsd)) + '–' + esc2(money(r.askHighRsd)) + '</span><span>Confirmed sales: ' + r.sold + (r.sold ? ' · median ' + esc2(money(r.soldMedianRsd)) + ' (' + esc2(r.soldFirst) + ' to ' + esc2(r.soldLast) + ')' : '') + '</span><span>Probably sold: ' + (r.gone || 0) + (r.gone ? ' ads left your searches · median ' + esc2(money(r.goneMedianRsd)) + ' (' + esc2(money(r.goneLowRsd)) + '–' + esc2(money(r.goneHighRsd)) + ')' : '') + '</span><span>Evidence used: ' + (r.source === 'SOLD' ? 'confirmed sale' : r.source === 'GONE' ? 'ads that left your searches, at their last price' : 'asking only, provisional') + ' · observed in the last ' + (r.source === 'SOLD' ? '90' : r.source === 'GONE' ? '60' : '14') + ' days</span><button type="button" class="rd-mini" data-rd-audit-approve="' + esc2(r.key) + '">Approve ' + esc2(money(r.candidateRsd)) + ' reference</button></div>').join('');
    const sales = Object.values(H.realized).filter(s => s && !s.removed && s.priceRsd > 0 && s.referenceRsdAtEntry > 0);
    const errors = sales.map(s => Math.abs(s.priceRsd / s.referenceRsdAtEntry - 1));
    const accuracy = errors.length ? '<p>Completed-sale forecast check: ' + errors.length + ' recorded · mean absolute difference ' + Math.round(errors.reduce((a,b) => a+b, 0) / errors.length * 100) + '% from the reference at entry. This measures reference accuracy, not buying discounts.</p>' : '<p>No completed sales recorded yet. RADAR cannot judge sale-price accuracy from asking prices.</p>';
    const buys = pickList().filter(p => p.s === 'BOUGHT' && p.paidRsd > 0 && p.marketRsd > 0);
    const ceilings = buys.filter(p => p.offerMaxRsd > 0), over = ceilings.filter(p => p.paidRsd > p.offerMaxRsd).length;
    const buying = buys.length ? '<p>Purchases with a saved forecast: ' + buys.length + ' · paid ' + esc2(money(buys.reduce((n,p) => n+p.paidRsd,0))) + ' against ' + esc2(money(buys.reduce((n,p) => n+p.marketRsd,0))) + ' in reference value' + (ceilings.length ? ' · ' + over + ' of ' + ceilings.length + ' exceeded RADAR’s suggested maximum at the time' : '') + '. These are selected buys, not a sale-price forecast sample.</p>' : '';
    const options = rows.filter(r => r.key).map(r => '<option value="' + esc2(r.key) + '">' + esc2(r.name) + '</option>').join('');
    const records = Object.values(H.realized).filter(s => s && !s.removed).sort((a,b) => String(b.date).localeCompare(String(a.date))).slice(0,20).map(s => '<div class="rd-auditrecord"><span>' + esc2(s.name || s.key) + ' · confirmed ' + esc2(money(s.priceRsd)) + ' · ' + esc2(s.date) + ' · ' + esc2(s.note) + '</span><button type="button" class="rd-mini" data-rd-sale-remove="' + esc2(s.id) + '">Remove</button></div>').join('');
    return '<details class="rd-cal rd-audit" data-rd-audit' + (UI.auditOpen ? ' open' : '') + '><summary>Market reference audit' + (alerts.length ? ' · ' + alerts.length + ' may be stale' : ' · no sustained drift') + '</summary><div class="rd-calbody"><p>Price-filtered searches and identified dealer stock are excluded from the asking median. After 5 distinct ads across 3 days, asks from the last week carry double weight. Three ads that left your searches (missing in two sweeps in a row while the ads listed after them stayed) count as probably sold at their last price. Two recorded completed sales count most. All require at least 15% change. Nothing changes a reference until you approve it.</p>' + (findings || '<p>No reference change suggested from the current sweep.</p>') + accuracy + buying + '<div class="rd-auditentry"><strong>Record a completed sale</strong><select data-rd-sale-key aria-label="Component model">' + options + '</select><input type="number" min="0.01" step="0.01" data-rd-sale-amount placeholder="Amount" aria-label="Sale amount"><select data-rd-sale-currency aria-label="Currency"><option>RSD</option><option>EUR</option></select><input type="date" data-rd-sale-date value="' + new Date().toISOString().slice(0,10) + '" aria-label="Sale date"><input type="text" data-rd-sale-note maxlength="160" placeholder="Evidence / source" aria-label="Evidence or source"><button type="button" class="rd-mini" data-rd-sale-add>Record sale</button></div><p>Only record a completed standalone sale you can verify. An ad that left a search is only probably sold, so it is never recorded here. These records stay in private RADAR memory and do not change the financial ledger.</p>' + records + '</div></details>';
  }
  function settingsHtml(){
    const c = SET(), ex = UI.out ? UI.out.excluded.length : 0;
    return '<div class="rd-setup"><label>Max € <input type="number" min="0" step="1" data-rd-maxeur value="' + (c.maxEur == null || c.maxEur === "" ? "" : esc2(c.maxEur)) + '"></label><label><input type="checkbox" data-rd-fresh' + (UI.view.freshOnly ? " checked" : "") + '> Only new or cheaper</label><label><input type="checkbox" data-rd-watchonly' + (UI.view.watchOnly ? " checked" : "") + '> Only watched</label><p class="rd-keys"><kbd>↑</kbd><kbd>↓</kbd> next ad <kbd>Enter</kbd> open on KP <kbd>M</kbd> messaged <kbd>X</kbd> not for me</p>' + (ex ? '<label><input type="checkbox" data-rd-excl' + (UI.showExcluded ? " checked" : "") + "> Show " + ex + " excluded ads under the list</label>" : "") + '</div><details class="rd-cal" data-rd-profitset' + (UI.setOpen ? " open" : "") + '><summary>What counts as a good deal, and how ads are graded</summary><div class="rd-calbody"><p>You buy parts to build rigs, so RADAR compares each ad with the normal used price. The bigger the gap, the cheaper your build and the higher its ROI.</p><div class="rd-setrow"><label>At least <input type="number" min="1" max="60" step="1" data-rd-dealpct value="' + esc2(E.dealPct(c)) + '"> % under the normal price</label><label><input type="checkbox" data-rd-stock' + (c.haveStock ? " checked" : "") + '> I hold spare parts (cooler, RAM, storage, PSU, case)</label></div><p>Spare parts cut the cash you need to finish a half build, but they are not free: their market worth still counts as cost. Postage is added for ads that ship only or sit outside Novi Sad.</p><p>Grades compare asking plus estimated postage with the normal price: GOD up to 60%, S up to 75%, A up to 90%, B up to 112%, JUNK above that. Small savings are capped (under €15 is B at best, under €25 A, under €40 S), and so is a POOR-tier part unless the saving is large. Power and tier describe the hardware, not the deal. Hardware on your hunting list ranks first among equals but never gets a better grade.</p><p>Normal prices come from your own sales first, then your manual and pinned values, what you paid, similar ads, and estimates last. In “Your builds”, parts you have not bought count at their budget allocation.</p></div></details>';
  }
  function huntList(){ return Object.keys(H.hunts).map(k => H.hunts[k]).filter(h => !h.removed).sort((a, b) => String(a.name).localeCompare(String(b.name))); }
  function watchList(){ return Object.keys(H.watch).map(k => H.watch[k]).filter(w => !w.removed).sort((a, b) => String(b.added).localeCompare(String(a.added))); }
  function huntsHtml(){
    const rows = huntList().map(h => {
      const d=E.searchDefinition(h.url),report=E.expeditionReport(H,E.searchKey(h.url),new Date().toISOString()),count=report.reduce((n,x)=>n+x.count,0),verified=report.reduce((n,x)=>n+x.verified,0);
      const findings=report.slice(0,8).map(x=>'<li><b>'+esc2(x.name)+'</b><span>'+x.count+' asking '+(x.count===1?'ad':'ads')+' · median '+esc2(money(x.medianRsd))+' · '+esc2(money(x.lowRsd))+(x.lowRsd!==x.highRsd?'–'+esc2(money(x.highRsd)):'')+' · '+x.verified+' clean full-text</span></li>').join('');
      const detail='<details class="rd-expedition"><summary>'+(count?report.length+' exact models · '+count+' asking ads · '+verified+' clean full-text':'No price evidence yet')+'</summary><p>Asking prices from this search in the last 30 days. Listing-only ads are provisional; they never change a reference. Open an ad yourself to check its full text.</p>'+(d&&d.priceTo?'<p>Search ceiling '+esc2((d.currency==='rsd'?'RSD ':'€')+d.priceTo)+' limits the observed range. Prices above it are absent.</p>':'')+(findings?'<ul>'+findings+'</ul>':'<p>Open this search on KP and use RADAR GRAB to collect its listings.</p>')+(report.length>8?'<p>Showing 8 of '+report.length+' models.</p>':'')+'</details>';
      return '<div class="rd-hrow"><span class="rd-hname" title="' + esc2(h.url) + '">' + esc2(h.name) + '</span><span class="rd-hmeta">' + (h.lastSweep ? "swept " + esc2(ago(h.lastSweep)) + " · " + (h.lastCount || 0) + " ads" : "not swept yet") + '</span><a href="' + esc2(E.newestFirstUrl(h.url)) + '" target="_blank" rel="noopener noreferrer" title="Opens this search newest first">Open on KP</a><button type="button" class="rd-mini" data-rd-hdel="' + esc2(h.id) + '">Remove</button></div>'+detail;
    }).join("");
    return '<section class="rd-panel"><h3>Hunting grounds</h3><div class="rd-panelbody">' + (rows || '<p class="rd-hint" style="margin:0 0 4px">Paste a KP search link in RADAR or save one here. Open it on KP and press RADAR GRAB.</p>') +
      '<div class="rd-hadd"><input type="text" data-rd-hname placeholder="Name, e.g. GPUs under €180" maxlength="60"><input type="text" data-rd-hurl placeholder="Paste the KP search link" autocomplete="off"><button type="button" class="rd-mini" data-rd-hadd>Save search</button></div></div></section>';
  }
  function watchHtml(){
    const list = watchList();
    const rows = list.map(w => {
      const chg = w.addPrice && w.price ? Math.round((w.price / w.addPrice - 1) * 100) : 0;
      const lost = H.lastSweep && w.lastSeen && w.lastSeen < H.lastSweep;
      return '<div class="rd-hrow"><span class="rd-stamp g-' + esc2(w.grade || "B") + '" style="min-width:44px;height:26px">' + esc2(GRADE_LABEL[w.grade] || "—") + '</span><span class="rd-hname" title="' + esc2(w.title) + '">' + esc2(w.hw || w.title) + '</span><span class="rd-hmeta">' + esc2(money(w.price)) + (chg ? " · " + (chg < 0 ? "↓ " : "↑ ") + Math.abs(chg) + "% since added" : "") + (lost ? " · not in the latest sweep" : "") + '</span>' + (w.url ? '<a href="' + esc2(w.url) + '" target="_blank" rel="noopener noreferrer">Open ad</a>' : "") + '<button type="button" class="rd-mini" data-rd-watch="' + esc2(w.id) + '">Remove</button></div>';
    }).join("");
    return '<section class="rd-panel"><h3>Watchlist<small>price and grade refresh on every sweep that includes the ad</small></h3><div class="rd-panelbody">' + (rows || '<p class="rd-hint">Press the star on an ad to follow its price here.</p>') + "</div></section>";
  }
  function pickList(){ return Object.keys(H.picks).map(k => H.picks[k]).filter(p => p && !p.removed).sort((a, b) => String(b.at).localeCompare(String(a.at))); }
  /* Where each purchase went (Parts Vault, a build, a sale), matched read-only by radar_outcomes_v1.js. */
  function outcomeLinks(){
    const O = globalThis.PN_RADAR_OUTCOMES;
    if (!O || typeof Store === "undefined") return {};
    try { return O.link(H.picks, Store.load(), typeof convert === "function" ? convert : null); } catch (_e) { return {}; }
  }
  function outcomeText(o){
    if (!o) return "";
    const saved = o.savedRsd > 0 ? "saved " + money(o.savedRsd) + " · " : "";
    const made = v => v == null ? "" : (v >= 0 ? " made " : " lost ") + money(Math.abs(v));
    const where = o.stage === "NOT_FOUND" ? "not in Parts Vault yet" : o.stage === "IN_VAULT" ? "in Parts Vault" : o.stage === "IN_BUILD" ? "in " + o.where : o.stage === "GIFTED" ? "gifted"
      : o.inRig ? "sold in " + o.where + " ·" + made(o.profitRsd).replace(" made", " the build made").replace(" lost", " the build lost") : "sold" + (o.profitRsd == null ? "" : " ·" + made(o.profitRsd));
    return saved + where;
  }
  function trackRecord(links){
    const O = globalThis.PN_RADAR_OUTCOMES;if (!O) return "";
    const t = O.totals(links);if (!t.bought) return "";
    const rows = O.record(H.picks, links).filter(g => g.bought >= 2);
    const head = "Bought through RADAR: " + t.bought + (t.savedRsd > 0 ? " · saved " + money(t.savedRsd) + " at purchase" : "") + (t.inBuild ? " · " + t.inBuild + " in builds" : "") + (t.sold ? " · " + t.sold + " sold" : "");
    const grades = rows.map(g => (GRADE_LABEL[g.grade] || g.grade) + ": " + g.bought + " bought" + (g.avgSavedRsd != null ? ", " + money(g.avgSavedRsd) + " saved each" : "") + (g.sold ? ", sold builds made " + money(g.avgProfitRsd) + " on average" : "")).join(" · ");
    return '<p class="rd-hint rd-record" style="padding:0 16px 12px">' + esc2(head) + (grades ? "<br>" + esc2(grades) : "") + "</p>";
  }
  function picksHtml(){
    const all = pickList(), by = s => all.filter(p => p.s === s), links = by("BOUGHT").length ? outcomeLinks() : {};
    const line = p => '<div class="rd-hrow"><span class="rd-hname" title="' + esc2(p.title) + '">' + esc2(p.hw || p.title) + '</span><span class="rd-hmeta">' + (p.askRsd ? "asked " + esc2(money(p.askRsd)) + " · " : "") + esc2(ago(p.at)) + "</span>" +
      (p.s === "BOUGHT" ? '<span class="rd-paid">paid <input type="text" inputmode="decimal" data-rd-paidfix="' + esc2(p.id) + '" value="' + esc2(paidField(p.paidRsd)) + '" aria-label="Price you paid">' + unit() + "</span>" + (links[p.id] ? '<span class="rd-hmeta rd-outcome">' + esc2(outcomeText(links[p.id])) + "</span>" : "") : "") +
      (p.s==="BOUGHT"?'<button type="button" class="rd-mini" data-flip-open="review" data-pick="'+esc2(p.id)+'">Vault</button>':"") +
      (p.url ? '<a href="' + esc2(p.url) + '" target="_blank" rel="noopener noreferrer">Open ad</a>' : "") + '<button type="button" class="rd-mini" data-rd-unpick="' + esc2(p.id) + '">' + (p.s === "NO" ? "Show again" : "Remove") + "</button></div>";
    const part = (s, label, max) => { const l = by(s); return l.length ? "<h3>" + label + "<small>" + l.length + (l.length > max ? ", latest " + max + " shown" : "") + '</small></h3><div class="rd-panelbody">' + l.slice(0, max).map(line).join("") + "</div>" : ""; };
    const cut = by("BOUGHT").filter(p => p.askRsd > 0 && p.paidRsd > 0).map(p => 1 - p.paidRsd / p.askRsd), avg = cut.length >= 3 ? Math.round(cut.reduce((a, b) => a + b, 0) / cut.length * 100) : null;
    /* LOWBALL against what happened: purchases that had a suggestion, and how many closed at or under it. Display only. */
    const lb = by("BOUGHT").filter(p => p.offerMaxRsd > 0 && p.paidRsd > 0 && p.askRsd > p.offerMaxRsd), lbHit = lb.filter(p => p.paidRsd <= p.offerMaxRsd).length;
    const lbText = lb.length >= 3 ? " Lowball suggestions: you paid at or under the suggestion in " + lbHit + " of " + lb.length + " buys." : "";
    return '<section class="rd-panel">' + (all.length ? part("MESSAGED", "Waiting for a reply", 50) + part("BOUGHT", "Bought", 100) + trackRecord(links) + (avg == null && !lbText ? "" : '<p class="rd-hint" style="padding:0 16px 12px">' + (avg == null ? "" : "You paid " + Math.abs(avg) + "% " + (avg >= 0 ? "less" : "more") + " than asked on average.") + esc2(lbText) + "</p>") + part("NO", "Not for me", 30) : '<h3>My decisions</h3><div class="rd-panelbody"><p class="rd-hint">Open an ad’s row to mark it as messaged or bought, or press ✕ to hide it for good. What you pay teaches RADAR your real prices. It never changes your ledger.</p></div>') + "</section>";
  }
  function cloudText(){
    const c = UI.cloud;
    return c.state === "ok" ? "Synced" : c.state === "err" ? "Sync problem: " + c.msg : c.state === "out" ? "This device only" : c.state === "busy" ? "Syncing…" : "";
  }

  /* RADAR GRAB: a bookmarklet that runs ON the KP page (same origin, so it can read it and
     the following result pages) and copies the ads, with links, ready to paste into RADAR. */
  function grabber() {
    var ID = /\/oglas\/(\d+)/;
    function cards(doc) {
      var seen = {}, out = [];
      doc.querySelectorAll('a[href*="/oglas/"]').forEach(function (a) {
        var m = (a.getAttribute("href") || "").match(ID);
        if (!m || seen[m[1]]) return;
        seen[m[1]] = 1;
        var el = a;
        while (el.parentElement && el.parentElement !== doc.body) {
          var par = el.parentElement, ids = {}, n = 0;
          par.querySelectorAll('a[href*="/oglas/"]').forEach(function (x) {
            var k = (x.getAttribute("href") || "").match(ID);
            if (k && !ids[k[1]]) { ids[k[1]] = 1; n++; }
          });
          if (n > 1) break;
          el = par;
        }
        var c = el.cloneNode(true);
        c.querySelectorAll("img,svg,picture,script,style,noscript,video,iframe").forEach(function (x) { x.remove(); });
        c.querySelectorAll("a[href]").forEach(function (x) {
          try { x.setAttribute("href", new URL(x.getAttribute("href"), location.href).href); } catch (e) {}
        });
        c.querySelectorAll("*").forEach(function (x) {
          Array.prototype.slice.call(x.attributes).forEach(function (at) { if (at.name !== "href") x.removeAttribute(at.name); });
        });
        out.push(c.outerHTML);
      });
      return out;
    }
    function toast(msg, bad) {
      var d = document.createElement("div");
      d.setAttribute("style", "position:fixed;z-index:2147483647;top:16px;right:16px;max-width:360px;padding:14px 18px;border-radius:10px;font:600 15px/1.4 system-ui,sans-serif;color:#fff;background:" + (bad ? "#7a1030" : "#d4153f") + ";box-shadow:0 8px 30px rgba(0,0,0,.45)");
      d.textContent = msg; document.body.appendChild(d);
      setTimeout(function () { d.remove(); }, 6000);
    }
    function copy(text) {
      return (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(text) : Promise.reject()).catch(function () {
        var t = document.createElement("textarea");
        t.value = text; t.setAttribute("style", "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0");
        document.body.appendChild(t); t.select();
        var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
        t.remove(); if (!ok) throw new Error("clipboard blocked");
      });
    }
    var raw = prompt("RADAR GRAB - how many result pages (1-10)? Add n to read them newest first, for example 3n.", "1");
    if (raw === null) return;
    var pages = Math.min(10, Math.max(1, parseInt(raw, 10) || 1));
    var newest = /n\s*$/i.test(String(raw).trim());
    var u = new URL(location.href), start = parseInt(u.searchParams.get("page"), 10) || 1, i = 1;
    var srcUrl = location.href;
    var all = [], seenIds = {};
    if (newest) { u.searchParams.set("order", "posted desc"); start = 1; i = 0; } else { all = cards(document); }
    function step() {
      if (i >= pages) return Promise.resolve();
      u.searchParams.set("page", String(start + i)); i++;
      toast("RADAR GRAB: reading page " + (start + i - 1) + " of " + (start + pages - 1) + "...");
      return fetch(u.href, {credentials: "same-origin"}).then(function (r) { return r.text(); }).then(function (h) {
        var more = cards(new DOMParser().parseFromString(h, "text/html"));
        if (!more.length) { i = pages; return; }
        all = all.concat(more);
        return new Promise(function (ok) { setTimeout(ok, 500); }).then(step);
      });
    }
    return step().then(function () {
      var uniq = [];
      all.forEach(function (h) { var m = h.match(ID); var k = m ? m[1] : h; if (!seenIds[k]) { seenIds[k] = 1; uniq.push(h); } });
      if (!uniq.length) { toast("RADAR GRAB: no ads found on this page. Open a KP results page first.", true); return; }
      return copy("<!--RADAR_SRC " + srcUrl.replace(/--/g, "-") + " -->\n" + uniq.join("\n")).then(function () {
        toast("RADAR GRAB: " + uniq.length + " ads copied" + (newest ? " (newest first)" : "") + ". Switch to RADAR and paste.");
      });
    }).catch(function (e) { toast("RADAR GRAB failed: " + (e && e.message ? e.message : "unknown"), true); });
  }
  const GRAB_HREF = "javascript:" + encodeURIComponent("(" + grabber.toString() + ")();void 0");
  function inputHtml(){
    return '<section class="rd-input">' +
      '<textarea data-rd-input spellcheck="false" placeholder="Paste a whole copied KP results page, or a KP ad link">' + esc2(UI.input) + "</textarea>" +
      '<div class="rd-side"><button type="button" class="rd-go" data-rd-go' + (UI.busy ? " disabled" : "") + ">" + (UI.busy ? "Sweeping…" : "Initiate sweep") + '</button></div>' +
      '<p class="rd-hint">On a KP results page press Ctrl+A, then Ctrl+C, and paste here. A link alone identifies an ad but cannot price it. No extension in this browser? Drag <a class="rd-grablink" data-rd-grab href="' + GRAB_HREF.replace(/"/g, "&quot;") + '" title="Drag this to your bookmarks bar">RADAR GRAB</a> to the bookmarks bar, click it on a results page (3n reads three pages, newest first), then paste.</p></section>';
  }
  function notesHtml(){ return UI.notes.length ? '<ul class="rd-notes">' + UI.notes.map(n => "<li>" + esc2(n) + "</li>").join("") + "</ul>" : ""; }
  /* One line about the sweep on screen; a message takes its place while there is one. */
  function summaryText(){
    if (!UI.out) return "Finds KP ads that make your builds cheaper";
    const n = liveResults().filter(r => r.track && r.track.fresh && /^(GOD|S|A)$/.test(groupOf(r))).length;
    /* Since last time: what changed on ads the owner follows, from this browser's own sweeps only. */
    const watched = Object.keys(H.watch).filter(id => H.watch[id] && !H.watch[id].removed);
    const cheaper = liveResults().filter(r => r.id && r.track && r.track.drop && watched.includes(String(r.id))).length;
    /* Gone = RADAR's own sold check fired in the latest sweep (missing twice from the same search), not just absent from it. */
    const gone = H.gone || {}, lost = watched.filter(id => gone[id] && !gone[id].removed && H.lastSweep && gone[id].at === H.lastSweep).length;
    const more = [cheaper ? cheaper + " watched ad" + (cheaper === 1 ? " is" : "s are") + " cheaper" : "", lost ? lost + " watched ad" + (lost === 1 ? " has" : "s have") + " probably sold" : ""].filter(Boolean);
    return UI.out.summary.total + " ads, swept " + ago(UI.at) + (n ? ". " + n + " good " + (n === 1 ? "one is" : "ones are") + " new or cheaper" : "") + (more.length ? (n ? " · " : ". ") + more.join(" · ") : "");
  }
  const PANELS = [["paste", "Paste ads"], ["more", "More"]];
  const panelOpen = k => UI.panel == null ? k === "paste" && !UI.out : UI.panel === k;
  function panelLabel(k, label){ return label; }
  function cloudCls(){ return "rd-cloud" + (UI.cloud.state === "err" ? " is-bad" : ""); }
  function cloudTip(){ return UI.cloud.state === "out" ? "Sign in to the PROFITNODE cloud to share searches, watchlist and prices across devices" : UI.cloud.at ? "Searches, watchlist and prices synced " + ago(UI.cloud.at) : ""; }
  function openPanel(k){ UI.panel = k; paintOpen(); }
  function pageHtml(){
    freshPaint();
    const status = '<span class="rd-status ' + UI.statusTone + '" data-rd-status role="status">' + statusHtml() + "</span>";
    const actions = '<span class="' + cloudCls() + '" data-rd-cloud title="' + esc2(cloudTip()) + '">' + esc2(cloudText()) + "</span>" + PANELS.map(p => '<button type="button" class="rd-open" data-rd-panel="' + p[0] + '" aria-expanded="' + panelOpen(p[0]) + '">' + panelLabel(p[0], p[1]) + "</button>").join("");
    const head = typeof pageHeader === "function" ? pageHeader("RADAR", status, actions) : '<div class="topbar"><div><h1>RADAR</h1><div class="sub">' + status + "</div></div><div>" + actions + "</div></div>";
    const hid = k => panelOpen(k) ? "" : " hidden";
    return head + '<div class="content" data-bw-radar><div data-rd-pane="paste"' + hid("paste") + ">" + inputHtml() + '</div><div data-rd-pane="more"' + hid("more") + '><div class="rd-morecols"><div data-rd-hunts-wrap>' + huntsHtml() + "</div><div data-rd-watch-wrap>" + watchHtml() + "</div><div data-rd-picks-wrap>" + picksHtml() + "</div></div><div data-rd-cal>" + calHtml() + "</div></div><div data-rd-notes>" + notesHtml() + '</div><div class="rd-bar"><div class="rd-tiles" data-rd-tiles>' + tilesHtml() + '</div><div class="rd-controls" data-rd-controls>' + controlsHtml() + '</div></div><div data-rd-results>' + tableHtml() + "</div></div>";
  }

  function statusHtml(){ return esc2(UI.status || summaryText()) +
      (UI.status && UI.undo?.id && pickOf(UI.undo.id)?.s==="BOUGHT" ? ' <button type="button" class="rd-undo" data-flip-open="review" data-pick="'+esc2(UI.undo.id)+'">Review purchase</button>' : "") + (UI.status && UI.undo ? ' <button type="button" class="rd-undo" data-rd-undo>Undo</button>' : ""); }
  function mount(){ return document.querySelector(".content[data-bw-radar]"); }
  function paintStatus(){
    const m = mount(); if (!m) return;
    const s = document.querySelector("[data-rd-status]"); if (s) { s.innerHTML = statusHtml(); s.className = "rd-status " + UI.statusTone; }
    const go = m.querySelector("[data-rd-go]"); if (go) { go.disabled = UI.busy; go.textContent = UI.busy ? "Sweeping…" : "Initiate sweep"; }
  }
  function paintResults(opts){
    freshPaint();
    const m = mount(); if (!m) return;
    const t = m.querySelector("[data-rd-tiles]"); if (t) t.innerHTML = tilesHtml();
    const r = m.querySelector("[data-rd-results]");
    if (r) {
      /* a repaint (another device synced, an ad was read) must not eat a price being typed */
      const f = document.activeElement, typing = f && typeof f.matches === "function" && f.matches("[data-rd-paid]") ? {id: f.getAttribute("data-id"), v: f.value} : null;
      r.innerHTML = tableHtml();
      const back = typing && Array.from(r.querySelectorAll("[data-rd-paid]")).find(x => x.getAttribute("data-id") === typing.id);
      if (back) { back.value = typing.v; back.focus({preventScroll: true}); }
    }
    if (!opts || !opts.keepControls) { const c = m.querySelector("[data-rd-controls]"); if (c) c.innerHTML = controlsHtml(); }
    else { const n = m.querySelector("[data-rd-count]"); if (n) n.textContent = countText(); const z = m.querySelector("[data-rd-reset]"); if (z) z.hidden = !filtersOn(); }
    paintStatus(); paintOpen();
    if (!opts || !opts.keepCal) { const c = m.querySelector("[data-rd-cal]"); if (c) c.innerHTML = calHtml(); }
    if (!opts || !opts.keepPanels) paintPanels();
  }
  function paintOpen(){
    const m = mount(); if (!m) return;
    PANELS.forEach(p => {
      const b = document.querySelector('[data-rd-panel="' + p[0] + '"]'), d = m.querySelector('[data-rd-pane="' + p[0] + '"]');
      if (b) { b.setAttribute("aria-expanded", String(panelOpen(p[0]))); b.innerHTML = panelLabel(p[0], p[1]); }
      if (d) d.hidden = !panelOpen(p[0]);
    });
  }
  function paintPanels(){
    const m = mount(); if (!m) return;
    paintOpen();
    const h = m.querySelector("[data-rd-hunts-wrap]"); if (h) { const f = h.querySelector("[data-rd-hname]"), u = h.querySelector("[data-rd-hurl]"); const keep = f && u && (document.activeElement === f || document.activeElement === u) ? {n: f.value, u: u.value, a: document.activeElement === f ? "n" : "u"} : null; h.innerHTML = huntsHtml(); if (keep) { const f2 = h.querySelector("[data-rd-hname]"), u2 = h.querySelector("[data-rd-hurl]"); f2.value = keep.n; u2.value = keep.u; (keep.a === "n" ? f2 : u2).focus(); } }
    const w = m.querySelector("[data-rd-watch-wrap]"); if (w) w.innerHTML = watchHtml();
    const k = m.querySelector("[data-rd-picks-wrap]"); if (k) k.innerHTML = picksHtml();
  }
  function paintCloud(){
    const m = mount(); if (!m) return;
    const c = document.querySelector("[data-rd-cloud]"); if (!c) return;
    c.textContent = cloudText(); c.className = cloudCls(); c.title = cloudTip();
  }
  function paintInputNotes(){
    const m = mount(); if (!m) return;
    const n = m.querySelector("[data-rd-notes]"); if (n) n.innerHTML = notesHtml();
  }
  let statusTimer = null;
  function setStatus(msg, tone, undo){
    UI.undo = undo || null;
    if (statusTimer) { clearTimeout(statusTimer); statusTimer = null; }
    UI.status = msg; UI.statusTone = tone || ""; paintStatus();
    /* a message that arrives while the owner is on another tab stays until they are back */
    const fade = () => { statusTimer = setTimeout(() => { statusTimer = null; if (UI.status !== msg) return; if (document.hidden) fade(); else setStatus(""); }, 15000); };
    if (msg && tone === "is-ok") fade();
  }

  /* Open builds that still need a part: an empty slot, or a chosen part with no price yet (not bought). Reads the ledger, never writes it. */
  const OPEN_RIG = new Set(["PLANNED", "BUILDING"]);
  const slotName = k => ({MOBO: "board", STORAGE: "drive"})[k] || k;
  function buildNeeds(){
    const out = [];
    let rigs = []; try { rigs = Store.all("rigs") || []; } catch (_e) {}
    rigs.forEach(rig => {
      if (!rig || !rig.slots || !OPEN_RIG.has(rig.status) || !Object.keys(rig.slots).some(k => rig.slots[k])) return;
      const locked = (rig.jobScope && rig.jobScope.locked) || {};
      const read = k => { try { return rigSlotResolved(rig.slots[k], k); } catch (_e) { return null; } };
      const name = [rig.family, rig.variantName && rig.variantName !== "MAIN" ? rig.variantName : ""].filter(Boolean).join(" ") || "Untitled rig";
      const platform = ["MOBO", "CPU"].map(k => { const x = read(k), d = x && x.pn && x.pn.data; return d ? String(d.socket || d.platform || "").toUpperCase() : ""; }).find(Boolean) || "";
      const open = {};
      ["CPU", "GPU", "MOBO", "RAM", "PSU", "STORAGE"].forEach(k => {
        const sl = rig.slots[k];
        if (locked[k] || (sl && !(sl.kind === "PLANNED" && !(Number(sl.cost) > 0)))) return;
        const x = sl ? read(k) : null, perf = x && x.pn ? Number(x.pn.performance) : NaN;
        open[k] = {chosen: sl ? sl.label || "" : "", score: isFinite(perf) ? perf : null};
      });
      if (Object.keys(open).length) out.push({rig, name, platform, open});
    });
    return out;
  }
  const sizeOf = text => { const m = String(text || "").match(/(\d+(?:[.,]\d+)?)\s?(TB|GB)/i); return m ? Number(m[1].replace(",", ".")) * (/t/i.test(m[2]) ? 1000 : 1) : 0; };
  function trialFails(n, comps){
    const trial = Object.assign({}, n.rig, {slots: Object.assign({}, n.rig.slots)});
    comps.forEach(c => { trial.slots[c.cat] = c.model ? {kind: "PLANNED", catalogType: c.cat, label: ((c.brand || "") + " " + c.model).trim(), cost: 0, currency: "RSD"} : null; });
    return rigFails(trial) > rigFails(n.rig);
  }
  /* Which of the build's open slots this ad fills, or null. */
  function slotsFilled(r, n){
    const comps = r.components || [], preferred = r.flags.indexOf("PREFERRED") >= 0;
    const strong = c => { const o = n.open[c.cat]; return o.score == null ? preferred : Number(c.score) >= o.score * 0.97; };
    if (r.flags.indexOf("HALF_BUILD") >= 0) {
      /* a half configuration brings its own processor and board, so the build must still need both */
      const cpu = comps.find(c => c.cat === "CPU"), board = comps.find(c => c.cat === "MOBO"), ram = comps.find(c => c.cat === "RAM");
      if (!cpu || !board || !n.open.CPU || !n.open.MOBO || !strong(cpu) || (n.open.MOBO.score != null && board.score != null && !strong(board))) return null;
      /* memory the build already has must suit the new board; without a known platform that cannot be told */
      if (!n.open.RAM && !(board.modelKnown || /^[abx][3-5]\d0/i.test(board.chipset || ""))) return null;
      if (trialFails(n, [cpu, board])) return null;
      const extra = comps.filter(c => (c.cat === "PSU" && n.open.PSU && c.watts >= 500) || (c.cat === "STORAGE" && n.open.STORAGE && c.type !== "HDD" && c.gb >= Math.max(200, sizeOf(n.open.STORAGE.chosen) * 0.9)));
      return ["CPU", "MOBO"].concat(ram && n.open.RAM ? ["RAM"] : [], extra.map(c => c.cat));
    }
    const c = comps.length === 1 ? comps[0] : null;
    if (!c || !n.open[c.cat]) return null;
    const ok = c.cat === "RAM" ? !!c.ddr && (n.open.RAM.score == null || strong(c)) && (n.platform === "AM4" ? c.ddr === 4 : n.platform === "AM5" ? c.ddr === 5 : false)
      : c.cat === "PSU" ? Number(c.watts) >= 500
      : c.cat === "STORAGE" ? c.type !== "HDD" && c.gb >= Math.max(200, sizeOf(n.open.STORAGE.chosen) * 0.9) && !(c.type === "SSD" && /nvme|m\.2/i.test(n.open.STORAGE.chosen))
      : !!c.model && strong(c) && !trialFails(n, [c]);
    return ok ? [c.cat] : null;
  }
  /* What the whole build costs without these slots: parts at their cost, parts not bought at their budget allocation, plus the
     postage marked in the build. Anything with neither is a gap, and then no ROI is claimed. Amounts are RSD. */
  function buildCostWithout(rig, slots){
    const A = globalThis.PN_RIG_ALLOC, m = A.model(rig);
    let rest = 0; const gaps = [];
    const coolerFree = () => { try { return collectBuildCheckFindings(rig).some(f => f && /MISSING_COOLER$/.test(f.id) && /^(PASS|INFO)$/.test(f.status)); } catch (_e) { return false; } };
    m.rows.forEach(row => {
      if (slots.indexOf(row.key) >= 0 || row.locked) return;
      rest += row.basis;
      const mine = RIG_SLOTS.filter(k => A.catOfSlot(k) === row.key && rig.slots[k] && !(globalThis.PN_RIG_SCOPE && PN_RIG_SCOPE.isLocked(rig, k)));
      const unpriced = mine.some(k => rig.slots[k].kind !== "INVENTORY" && !(Number(rig.slots[k].cost) > 0));
      const empty = !mine.length && row.key !== "STORAGE_EXTRA" && !(row.key === "COOLER" && coolerFree());
      if ((empty || unpriced) && (row.isPaid || !(row.allocated > 0))) gaps.push(row.label);
    });
    return {rest, gaps, sale: Number(rig.expectedSalePrice) > 0 ? Number(rig.expectedSalePrice) : 0};
  }
  /* The build at the normal price of this part against this ad: at the suggested offer when that is the advice, else at asking. */
  function fitImpact(r, f){
    if (!f.build || !(r.marketRsd > 0) || E.savingOf(r) == null) return null;
    const d = E.decide(r, SET()), atOffer = d.action === "OFFER";
    /* only the parts this build still needs count as money saved; spare RAM in a half configuration does not */
    const parts = r.valueParts || [], all = parts.reduce((s, x) => s + x.rsd, 0), used = parts.filter(x => f.slots.indexOf(x.cat) >= 0).reduce((s, x) => s + x.rsd, 0);
    const from = f.build.rest + r.marketRsd * (parts.length > 1 && all > 0 ? used / all : 1), to = f.build.rest + (atOffer ? d.offerRsd : r.priceRsd) + (r.postageRsd || 0);
    const roi = cost => f.build.sale > 0 && !f.build.gaps.length ? Calc.roi(f.build.sale - cost, cost) : null;
    return {atOffer, from, to, roiFrom: roi(from), roiTo: roi(to), gaps: f.build.gaps, sale: f.build.sale};
  }
  const rigFails = rig => { try { return (buildCheckModel(rig).counts || {}).FAIL || 0; } catch (_e) { return 99; } };
  function markFits(results){
    const needs = buildNeeds(), memo = {}, costs = {};
    const known = f => f.build && f.build.sale > 0 && !f.build.gaps.length ? 0 : 1;
    results.forEach(r => {
      r.fits = [];
      if (!needs.length || r.grade === "JUNK" || r.grade === "UNRATED") return;
      const sig = (r.components || []).map(x => (x.key || x.name) + "/" + x.score + "/" + x.gb).join("+") + (r.flags.indexOf("PREFERRED") >= 0 ? "|p" : "") + (r.flags.indexOf("HALF_BUILD") >= 0 ? "|h" : "");
      needs.forEach((n, i) => {
        const k = i + "|" + sig;
        if (memo[k] === undefined) memo[k] = slotsFilled(r, n);
        const slots = memo[k]; if (!slots) return;
        const ck = i + "|" + slots.join();
        if (costs[ck] === undefined) { try { costs[ck] = buildCostWithout(n.rig, slots); } catch (_e) { costs[ck] = null; } }
        r.fits.push({name: n.name, slots, chosen: slots.map(s => n.open[s].chosen).filter(Boolean).join(" + "), build: costs[ck]});
      });
      /* builds whose ROI can be worked out come first: the row has room for one */
      r.fits.sort((x, y) => known(x) - known(y));
    });
  }
  function analyzeNow(){
    UI.out = E.analyze(UI.ads, {deepGate: true, userPrices: UI.prices, gpuRules: UI.gpuRules, memory: E.memoryView(H), paid: E.paidView(H, SET()), dealSettings: SET()});
    markFits(UI.out.results);
    UI.out.results.forEach(r => { r.track = (r.id && UI.tracks[r.id]) || null; });
  }
  function persist(){
    const ads = UI.ads.slice(0, 900).map(a => ({id: a.id, url: a.url, title: a.title, location: a.location, desc: String(a.desc || ""), limited: !!a.limited, deep: a.deep, priceRaw: a.priceRaw, age: a.age, sponsored: a.sponsored, priceInline: a.priceInline, urlOnly: a.urlOnly, categoryHint: a.categoryHint, duplicates: a.duplicates}));
    saveLast({ads, mode: UI.mode, at: UI.at, notes: UI.notes, tracks: UI.tracks, sweepNote: UI.sweepNote});
    if (typeof pnRefreshRadarNav === "function") pnRefreshRadarNav();
  }
  async function ensureRules(){
    if (UI.gpuRules || typeof fetch !== "function") return;
    try { const res = await fetch("profitnode_gpu_aliases_v4.json"); if (res.ok) UI.gpuRules = await res.json(); } catch (_e) {}
  }
  async function waitCatalog(){
    for (let i = 0; i < 40 && !catalogReady(); i++) await new Promise(r => setTimeout(r, 150));
    return catalogReady();
  }
  async function fetchPage(url){
    if (typeof fetch !== "function") throw new Error("fetch unavailable");
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), 9000) : null;
    try {
      const res = await fetch(url, {mode: "cors", credentials: "omit", signal: ctl ? ctl.signal : undefined});
      if (!res.ok) throw new Error("HTTP " + res.status);
      return await res.text();
    } finally { if (timer) clearTimeout(timer); }
  }


  /* ---------- cross-device sync: its own row in the existing PROFITNODE cloud table, never the ledger row ---------- */
  const CLOUD_URL = "https://emnroovdtopxfzwoyhhp.supabase.co", CLOUD_KEY = "sb_publishable__tkOfCLkhpkz4BtvSXNQTg_FAmNF3CO", CLOUD_ROW = "radar";
  function stable(o){ return JSON.stringify(o, (k, v) => v && typeof v === "object" && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => (a[x] = v[x], a), {}) : v); }
  function cloudAuth(){
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (/^sb-[a-z0-9]+-auth-token$/i.test(k)) {
          const o = JSON.parse(localStorage.getItem(k) || "null"), sess = o && (o.access_token ? o : o.currentSession);
          if (sess && sess.access_token && sess.user && sess.user.id) return {token: sess.access_token, uid: sess.user.id};
        }
      }
    } catch (_e) {}
    return null;
  }
  async function rest(method, path, auth, body, extra){
    const res = await fetch(CLOUD_URL + "/rest/v1/" + path, {method, headers: Object.assign({apikey: CLOUD_KEY, Authorization: "Bearer " + auth.token, "Content-Type": "application/json"}, extra || {}), body: body ? JSON.stringify(body) : undefined});
    const txt = await res.text(); let data = null; try { data = txt ? JSON.parse(txt) : null; } catch (_e) {}
    if (!res.ok) { const e = new Error((data && data.message) || ("HTTP " + res.status)); e.status = res.status; e.code = data && data.code; throw e; }
    return data;
  }
  async function cloudSync(){
    if (typeof fetch !== "function") return;
    if (UI.cloud.busy) { UI.cloud.again = true; return; }
    const auth = cloudAuth();
    if (!auth) { UI.cloud.state = "out"; paintCloud(); return; }
    UI.cloud.busy = true; UI.cloud.state = "busy"; paintCloud();
    const dev = String(navigator.userAgent || "").slice(0, 120);
    let done = false;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const rows = await rest("GET", "profitnode_ledger?id=eq." + CLOUD_ROW + "&owner_id=eq." + encodeURIComponent(auth.uid) + "&select=ledger,revision", auth);
        const row = rows && rows[0], now = new Date().toISOString();
        if (!row) {
          try { await rest("POST", "profitnode_ledger", auth, {id: CLOUD_ROW, owner_id: auth.uid, ledger: H, revision: 1, source_device: dev, updated_at: now}, {Prefer: "return=minimal"}); done = true; break; }
          catch (e) { if (e.code === "23505" || e.status === 409) continue; throw e; }
        }
        const merged = E.mergeHunt(H, row.ledger && row.ledger.v === 1 ? row.ledger : null);
        const remoteDiffers = stable(merged) !== stable(row.ledger), localDiffers = stable(merged) !== stable(H);
        if (remoteDiffers) {
          const upd = await rest("PATCH", "profitnode_ledger?id=eq." + CLOUD_ROW + "&owner_id=eq." + encodeURIComponent(auth.uid) + "&revision=eq." + Number(row.revision), auth, {ledger: merged, revision: Number(row.revision) + 1, source_device: dev, updated_at: now}, {Prefer: "return=representation"});
          if (!upd || !upd.length) continue;
        }
        /* H may have changed while the upload was running, so merge into it instead of replacing it */
        if (localDiffers) { H = E.mergeHunt(H, merged); lsSet(LS_HUNT, H); pricesFromHunt(); lsSet(LS_PRICES, UI.prices); afterRemoteMerge(); }
        done = true; break;
      }
      if (!done) throw new Error("another device kept saving at the same time. RADAR will retry.");
      UI.cloud.state = "ok"; UI.cloud.at = new Date().toISOString(); UI.cloud.msg = "";
    } catch (e) { UI.cloud.state = "err"; UI.cloud.msg = String(e && e.message || "unknown").slice(0, 80); UI.cloud.retry = e && e.status ? 0 : (UI.cloud.retry || 0) + 1; }
    finally {
      UI.cloud.busy = false; paintCloud();
      if (UI.cloud.state === "ok") UI.cloud.retry = 0;
      if (UI.cloud.again) { UI.cloud.again = false; scheduleCloud(); }
      else if (UI.cloud.state === "err" && UI.cloud.retry > 0 && UI.cloud.retry <= 3) scheduleCloud();
    }
  }
  function afterRemoteMerge(){
    if (UI.ads.length && catalogReady()) { try { analyzeNow(); } catch (_e) {} }
    if (mount()) paintResults({keepControls: false});
  }

  function emptyInput(){ UI.input = ""; UI.html = ""; const m = mount(), ta = m && m.querySelector("[data-rd-input]"); if (ta) ta.value = ""; }
  async function runSweep(deepScans){
    if (UI.busy) return {ok: false, count: 0, error: "BUSY"};
    if (!String(UI.input).trim() && !UI.html) { setStatus("Paste a KP results page first.", "is-warn"); return {ok: false, count: 0, error: "NO_ADS"}; }
    const lastNotes = UI.notes;
    UI.busy = true; UI.notes = []; paintInputNotes(); setStatus("Reading the input…");
    try {
      const pasted=E.parseInput({text:UI.input,html:UI.html});
      if(pasted.mode==="URLS"&&pasted.listUrls.length>0&&pasted.ads.length===0){
        const definitions=pasted.listUrls.map(E.searchDefinition);
        if(definitions.every(Boolean)){
          const saved=definitions.map(d=>UI.addHuntFor(d.name,d.url)),newCount=saved.filter(x=>!x.existed).length;
          emptyInput();UI.panel="more";paintPanels();
          setStatus(definitions.length===1?(saved[0].existed?"Already saved: ":"Expedition saved: ")+definitions[0].name+". Open it on KP and press RADAR GRAB; the link alone contains no ads.":newCount+" expeditions saved, "+(definitions.length-newCount)+" already present. Open them on KP and press RADAR GRAB; links alone contain no ads.","is-ok");
          return {ok:true,count:0,expedition:true};
        }
      }
      await ensureRules();
      if (!(await waitCatalog())) { setStatus("The hardware catalogs have not loaded yet. Try again in a moment.", "is-bad"); return {ok: false, count: 0, error: "CATALOG_NOT_READY"}; }
      let parsed = pasted;
      if (parsed.mode === "URLS") {
        const fetched = [];
        let blocked = false;
        for (const u of parsed.listUrls.concat(parsed.ads.map(a => a.url))) {
          setStatus("Fetching " + u.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60) + "…");
          try { const html = await fetchPage(u); fetched.push(html); } catch (_e) { blocked = true; }
        }
        if (fetched.length) {
          const p2 = E.parseInput({html: fetched.join("\n")});
          if (p2.ads.length) parsed = p2;
        }
        if (blocked && !(fetched.length && parsed.mode !== "URLS")) {
          parsed.notes = (parsed.notes || []).concat([parsed.listUrls.length
            ? "KP does not let the browser read a search link directly. Open it, press Ctrl+A and Ctrl+C on the results page, and paste that here."
            : "KP does not let the browser read an ad link directly. The ad is identified from its link only; paste the page text to price it."]);
        }
      }
      if(deepScans)for(const a of parsed.ads){if(a.id&&Object.prototype.hasOwnProperty.call(deepScans,String(a.id)))a.deep=deepScans[String(a.id)];}
      if (!parsed.ads.length) {
        UI.notes = UI.out ? lastNotes : []; paintInputNotes();
        const link = parsed.mode === "URLS" && parsed.listUrls && parsed.listUrls.length;
        setStatus((link ? "A search link cannot be read from here. Use RADAR GRAB on that page, or copy the page and paste it." : "No advertisements recognised. Copy the whole KP results page (Ctrl+A, Ctrl+C) and paste it.") + (UI.out ? " Your last sweep is unchanged." : ""), parsed.mode === "URLS" ? "is-warn" : "is-bad");
        return {ok: false, count: 0, error: "NO_ADS"};
      }
      const src = (String(UI.input).match(/<!--RADAR_SRC (\S+) -->/) || [])[1] || "";
      if (E.limitedSearch(src)) parsed.ads.forEach(a=>{a.limited=true;});
      UI.ads = parsed.ads; UI.mode = parsed.mode; UI.notes = parsed.notes || []; UI.at = new Date().toISOString();
      UI.cat = "ALL"; UI.q = ""; UI.sort = {key: "rank", dir: 1};
      analyzeNow();
      {
        const nowIso = new Date().toISOString();
        const T = E.trackSweep(H, UI.out.results, nowIso, src ? {search: E.searchKey(src)} : null);
        H = T.state; UI.tracks = {}; UI.readFail = {};
        UI.out.results.forEach(r => { if (r.id && r.track) UI.tracks[r.id] = r.track; });
        if (src) { const key = E.searchKey(src); Object.keys(H.hunts).forEach(k => { const h = H.hunts[k]; if (!h.removed && E.searchKey(h.url) === key) { h.lastSweep = nowIso; h.lastCount = UI.out.results.length; h.u = Date.now(); } }); }
        const sm = T.summary;
        UI.sweepNote = sm.baseline ? " First sweep saved as the baseline; the next one will show what is new." : " " + sm.newCount + " new to RADAR" + (sm.newCount ? " (" + (sm.publishedCount || 0) + " published since last time)" : "") + ", " + sm.dropCount + " price drop" + (sm.dropCount === 1 ? "" : "s") + (sm.refreshedCount ? ", " + sm.refreshedCount + " old ad" + (sm.refreshedCount === 1 ? "" : "s") + " refreshed" : "") + ".";
        saveHunt();
      }
      persist();
      const s = UI.out.summary;
      emptyInput(); UI.panel = null;
      freshPaint(); setStatus("");
      paintResults(); paintInputNotes();
      return {ok: true, count: s.total, error: ""};
    } catch (err) {
      console.warn("RADAR sweep failed", err);
      setStatus("The sweep failed: " + (err && err.message ? err.message : "unknown error"), "is-bad");
      return {ok: false, count: 0, error: "SWEEP_FAILED"};
    } finally { UI.busy = false; paintStatus(); if (GRAB.queue.length && !GRAB.active) setTimeout(pumpGrab, 0); }
  }

  /* RADAR GRAB receiver: the PROFITNODE extension hands over the exact bookmarklet string in this same window.
     Only same-window messages from this exact origin are read; a grab is ACKed only after a real sweep succeeds. */
  const GRAB = {TYPE: "PN_RADAR_GRAB", ADD: "PN_RADAR_ADD", ACK: "PN_RADAR_GRAB_ACK", V: 1, MAX: 4000000, QMAX: 4, DONE_MAX: 50, WAIT_MAX: 225, WAIT_MS: 400,
    queue: [], active: "", timer: null, waits: 0, done: {}};
  const LS_GRAB = "profitnode_radar_grab_done_v1";
  GRAB.done = (() => { const d = ls(LS_GRAB, {}); return d && typeof d === "object" && !Array.isArray(d) ? d : {}; })();
  const GRAB_ID = /^(?!__proto__$|constructor$|prototype$)[A-Za-z0-9._:-]{1,128}$/;
  const GRAB_SRC = /^<!--RADAR_SRC https:\/\/www\.kupujemprodajem\.com\/\S* -->\n/;
  const GRAB_BANNED_TAG = /<\s*(script|style|iframe|object|embed|img|svg|picture|video|noscript|link|meta|base|form)\b/i;
  function winOrigin(){ try { return window.location && window.location.origin ? String(window.location.origin) : ""; } catch (_e) { return ""; } }
  function grabSanitized(payload){
    if (GRAB_BANNED_TAG.test(payload)) return false;
    const tags = payload.slice(payload.indexOf("\n") + 1).match(/<[a-z][a-z0-9-]*(\s[^>]*)?>/gi) || [];
    return tags.every(tag => { const at = tag.replace(/^<[a-z][a-z0-9-]*/i, "").replace(/>$/, "").replace(/\shref="[^"]*"/gi, "").trim(); return at === "" || at === "/"; });
  }
  /* Ads from a KP saved-search notification join the last sweep. Filters, the open page and typed text stay as they are. */
  async function addAds(q){
    UI.busy = true;
    try {
      await ensureRules();
      /* a tab that just opened may not have read the last sweep back yet */
      if (!UI.ads.length && !lastTouched) { const v = await idbGet("last"); if (v && Array.isArray(v.ads)) applySaved(v); }
      const ads = E.parseInput({text: q.payload, html: ""}).ads.filter(a => a.id);
      if (!ads.length) return {ok: false, count: 0, error: "NO_ADS"};
      ads.forEach(a => { if (q.deepScans && Object.prototype.hasOwnProperty.call(q.deepScans, String(a.id))) a.deep = q.deepScans[String(a.id)]; });
      const got = new Set(ads.map(a => String(a.id))), known = H.seen || {}, unseen = new Set(Array.from(got).filter(id => !known[id])), first = !UI.ads.length, now = new Date().toISOString();
      const src=(String(q.payload).match(/<!--RADAR_SRC (\S+) -->/)||[])[1]||"";
      if (E.limitedSearch(src)) ads.forEach(a=>{a.limited=true;});
      UI.ads = ads.concat(UI.ads.filter(a => !got.has(String(a.id)))).slice(0, 900);
      if (first) { UI.mode = "HTML"; UI.at = now; }
      analyzeNow();
      const batch = UI.out.results.filter(r => got.has(String(r.id))), was = {sweeps: H.sweeps, lastSweep: H.lastSweep};
      H = E.trackSweep(H, batch, now, src?{sampleSearch:E.searchKey(src)}:null).state;
      /* one search is not a sweep: watched ads outside it are not missing */
      H.sweeps = was.sweeps; H.lastSweep = was.lastSweep;
      batch.forEach(r => {
        if (unseen.has(String(r.id))) { Object.assign(r.track, {isNew: true, published: true, fresh: true}); H.seen[r.id].f = now; }
        UI.tracks[r.id] = r.track; delete UI.readFail[r.id];
      });
      saveHunt(); persist();
      paintResults({keepCal: true, keepPanels: true});
      const isNew = batch.filter(r => unseen.has(String(r.id))), good = batch.filter(r => r.grade !== "JUNK" && !pickOf(r.id) && (unseen.has(String(r.id)) || r.track.drop) && (dealOf(r) || {}).good).sort((a, b) => dealOf(b).share - dealOf(a).share);
      const head = (isNew.length ? isNew.length + " new" : "Nothing new") + (good.length ? ", " + good.length + " good deal" + (good.length === 1 ? "" : "s") : "");
      setStatus("From your KP notification: " + head.charAt(0).toLowerCase() + head.slice(1) + ".", "is-ok");
      return {ok: true, count: batch.length, error: "", say: {tone: good.length ? "MESSAGE" : "SKIP", head, todo: good.length ? good.slice(0, 3).map(r => r.hardwareName + dealWords(dealOf(r))).join("\n") : isNew.length ? "No good deals among them" : "", part: isNew.length || good.length ? "Added to RADAR" : ""}};
    } catch (err) {
      console.warn("RADAR could not add the ads", err);
      return {ok: false, count: 0, error: "ADD_FAILED"};
    } finally { UI.busy = false; paintStatus(); }
  }
  function grabValidate(data){
    if (!data || typeof data !== "object" || data.type !== GRAB.TYPE) return null;
    if (typeof data.id !== "string" || !GRAB_ID.test(data.id)) return null;
    if (data.v !== GRAB.V) return {id: data.id, error: "BAD_VERSION"};
    const p = data.payload;
    if (typeof p !== "string" || !p) return {id: data.id, error: "BAD_PAYLOAD"};
    if (p.length > GRAB.MAX) return {id: data.id, error: "TOO_LARGE"};
    if (!GRAB_SRC.test(p)) return {id: data.id, error: "BAD_PAYLOAD"};
    if (!grabSanitized(p)) return {id: data.id, error: "UNSANITIZED"};
    if (!/\/oglas\/\d+/.test(p)) return {id: data.id, error: "NO_ADS"};
    const scans=data.deepScans;
    if(scans!=null&&(typeof scans!=="object"||Array.isArray(scans)||Object.keys(scans).length>900||JSON.stringify(scans).length>2200000))return {id:data.id,error:"BAD_DEEP_SCANS"};
    return {id: data.id, payload: p, deepScans:scans||null};
  }
  function grabAck(id, ok, count, error, say){
    const origin = winOrigin();
    if (!origin || typeof window.postMessage !== "function") return;
    try { window.postMessage({type: GRAB.ACK, v: GRAB.V, id, ok: !!ok, count: ok ? Number(count) || 0 : 0, error: ok ? "" : String(error || "FAILED"), say: say || null}, origin); } catch (_e) {}
  }
  function grabPhase(){
    try { const de = document.documentElement; const p = de && typeof de.getAttribute === "function" ? de.getAttribute("data-pn-cloud") : null; return p ? String(p).toLowerCase() : ""; } catch (_e) { return ""; }
  }
  function grabRemember(id, count){
    GRAB.done[id] = {count, at: new Date().toISOString()};
    const keys = Object.keys(GRAB.done).sort((a, b) => String(GRAB.done[a].at).localeCompare(String(GRAB.done[b].at)));
    while (keys.length > GRAB.DONE_MAX) delete GRAB.done[keys.shift()];
    lsSet(LS_GRAB, GRAB.done);
  }
  /* What the extension shows on the KP page itself. Plain text only. */
  const dealWords = d => d ? ", " + d.text + (d.pct ? " normal" : "") : "";
  function verdictOf(id){
    const r = UI.out && UI.out.results.find(x => String(x.id) === String(id));
    if (!r) return {tone: "SKIP", head: "Skip", todo: "RADAR does not grade this kind of ad", part: ""};
    if ((r.flags || []).includes("SERVER_RAM")) return {grade: "JUNK", tone: "CHECK", head: "WARNING · JUNK", part: r.hardwareName,
      evidence: "Read: listing title and full seller description. Photos not analyzed.", caveat: FLAG_WHY.SERVER_RAM,
      todo: "Skip this server RAM for desktop builds."};
    const d = dealOf(r), cond = conditionText(r), decision = decided(r), o = gone(r) ? null : r.offer;
    const post = r.postageRsd || 0, total = r.priceRsd == null ? null : r.priceRsd + post;
    const gap = E.savingOf(r), parts = (r.valueParts || []).map(p => p.name + " " + money(p.rsd) + " (" + basisText(p.basis).split(",")[0] + ")");
    const partSum = (r.valueParts || []).reduce((n,p) => n + p.rsd, 0);
    const caveats = [];
    const signals = (r.evidenceTrace || []).filter(x => x.kind !== "MODEL" && x.kind !== "KP_CONDITION").slice(0,2).map(x => "“" + x.quote + "” (" + x.source + ")").join("; ");
    if ((r.claims || []).length) caveats.push("Working condition is the seller's claim");
    if ((r.flags || []).includes("BOARD_MODEL_UNKNOWN")) caveats.push("exact board model unconfirmed from text");
    if ((r.flags || []).includes("MISSING_IO_SHIELD")) caveats.push("seller reports no I/O shield; no cost deducted");
    const pickup = !!r.localCity && !(r.flags || []).includes("SHIP_ONLY");
    const cost = total == null ? "" : "Cost: " + money(r.priceRsd) + " asking" + (post ? " + " + money(post) + " estimated postage" : pickup ? " + no postage (local pickup)" : " + no postage estimate") + " = " + money(total);
    const reference = r.marketRsd == null ? "" : "Reference: " + money(r.marketRsd) + (parts.length ? " from " + parts.join(" + ") + (Math.abs(r.marketRsd - partSum) > 50 ? " (adjusted)" : "") : "");
    const math = gap == null ? "" : "Gap: " + money(r.marketRsd) + " − " + money(total) + " = " + money(gap) + (r.discountPct != null ? " (asking " + Math.abs(Math.round(r.discountPct)) + "% " + (r.discountPct >= 0 ? "below" : "above") + " market)" : "");
    const v = r.valuation, capNow = (r.gradeCaps || []).filter(c => c.max === r.grade && r.grade !== "JUNK").map(c => c.why);
    if (v && v.confidence !== "HIGH") caveats.push((CONF_WORD[v.confidence] || v.confidence) + " confidence value: " + (v.why || "").replace(/\.$/, ""));
    if (capNow.length) caveats.push(capNow[0].replace(/\.$/, ""));
    return {grade: r.grade, tone: cond || gone(r) || (r.flags || []).includes("MISSING_IO_SHIELD") ? "CHECK" : d && d.good ? "MESSAGE" : "SKIP",
      head: r.grade === "UNRATED" ? "Not graded" : "Grade " + GRADE_LABEL[r.grade] + dealWords(d),
      part: r.hardwareName, local: pickup ? "Local pickup in " + (r.city || "Novi Sad") + ": no postage, test it before you pay." : "", cost, reference, math,
      evidence: "Read: listing title, seller description and KP condition. Photos not analyzed.", signals: signals ? "Seller words: " + signals : "",
      caveat: caveats.length ? caveats.join("; ") + "." : "",
      todo: decision.sold ? "Reserved or sold." : cond ? cond[1] + cond[2] : lowballText(decision) || (!d ? r.verdict || "" : o ? "Most to pay " + money(o.maxRsd) : "")};
  }
  /* One ad the owner opened on KP: bind its full text to the ad in this sweep and regrade. */
  function adReceive(data){
    if (typeof data.id !== "string" || !GRAB_ID.test(data.id)) return false;
    const scan = data.scan;
    if (data.v !== GRAB.V || !scan || typeof scan !== "object" || Array.isArray(scan) || JSON.stringify(scan).length > 120000) { grabAck(data.id, false, 0, "BAD_SCAN"); return true; }
    if (grabPhase() === "signed_out") { grabAck(data.id, false, 0, "SIGNED_OUT"); return true; }
    /* still loading or sweeping: no answer, so the extension asks again in a moment */
    if (UI.busy || !catalogReady() || grabPhase() === "booting") return true;
    const ad = UI.ads.find(a => a.id && String(a.id) === String(scan.adId));
    if (!ad) { grabAck(data.id, false, 0, "NOT_IN_SWEEP"); return true; }
    if (ad.deep && ad.deep.scannedAt === scan.scannedAt) {
      const prior = JSON.stringify(ad.deep), incoming = JSON.stringify(scan);
      if (prior === incoming && typeof E.verifyDeepScan === "function") {
        const checked = E.verifyDeepScan(ad, scan);
        if (checked && checked.ok !== false) { grabAck(data.id, true, 1, "", verdictOf(scan.adId)); return true; }
      }
    }
    const check = E.verifyDeepScan(ad, scan);
    if (!check.ok) { UI.readFail[ad.id] = check.status; paintResults({keepControls: true, keepCal: true, keepPanels: true}); setStatus("Opened ad not used: " + check.reason, "is-warn"); grabAck(data.id, false, 0, check.status, {tone: "LOOK", head: "Not updated", todo: check.status === "PRICE_MISMATCH" ? "The price changed since your sweep. Sweep again to grade it." : check.reason, part: ""}); return true; }
    ad.deep = scan; delete UI.readFail[ad.id]; if (!(document.activeElement && typeof document.activeElement.matches === "function" && document.activeElement.matches("[data-rd-paid]"))) UI.sel = String(scan.adId); analyzeNow(); persist(); paintResults({keepCal: true, keepPanels: true});
    const r = UI.out.results.find(x => String(x.id) === String(scan.adId));
    const oldAsk=H.expeditionAsks&&H.expeditionAsks[ad.id];
    const now=new Date().toISOString(), before=H.observations[ad.id];
    E.observeAsk(H,r||{id:ad.id,gradeStatus:"FINAL"},now,ad.limited);
    if(oldAsk)for(const sk of oldAsk.searches||[])E.collectExpedition(H,r?[r]:[Object.assign({},oldAsk,{flags:["UNIDENTIFIED"]})],sk,now);
    if(oldAsk||before!==H.observations[ad.id]){saveHunt();paintPanels();}
    setStatus("Full text read: " + (r ? r.hardwareName + ", grade " + GRADE_LABEL[r.grade] + dealWords(dealOf(r)) + "." : ad.title + " is now excluded."), "is-ok");
    grabAck(data.id, true, 1, "", verdictOf(scan.adId));
    return true;
  }
  function grabReceive(ev){
    if (!ev || ev.source !== window) return false;
    const origin = winOrigin();
    if (!origin || ev.origin !== origin) return false;
    if (ev.data && ev.data.type === "PN_RADAR_AD") return adReceive(ev.data);
    const add = !!ev.data && ev.data.type === GRAB.ADD, m = grabValidate(add ? Object.assign({}, ev.data, {type: GRAB.TYPE}) : ev.data);
    if (!m) return false;
    if (m.error) { grabAck(m.id, false, 0, m.error); return true; }
    const done = Object.prototype.hasOwnProperty.call(GRAB.done, m.id) ? GRAB.done[m.id] : null;
    if (done) { grabAck(m.id, true, done.count, ""); return true; }
    if (GRAB.active === m.id || GRAB.queue.some(q => q.id === m.id)) return true;
    if (GRAB.queue.length >= GRAB.QMAX) { grabAck(m.id, false, 0, "QUEUE_FULL"); return true; }
    GRAB.queue.push({id: m.id, payload: m.payload, deepScans: m.deepScans, add});
    if (!UI.busy && !add) setStatus("RADAR GRAB received. Preparing the sweep…");
    pumpGrab();
    return true;
  }
  function grabRetryLater(){
    if (GRAB.timer) return;
    GRAB.timer = setTimeout(() => { GRAB.timer = null; pumpGrab(); }, GRAB.WAIT_MS);
  }
  async function pumpGrab(){
    if (GRAB.active || !GRAB.queue.length) return;
    const phase = grabPhase();
    if (phase === "signed_out") { const q = GRAB.queue.shift(); GRAB.waits = 0; grabAck(q.id, false, 0, "SIGNED_OUT"); setStatus("RADAR GRAB arrived, but PROFITNODE is signed out. Sign in and grab again.", "is-warn"); return pumpGrab(); }
    if (UI.busy || phase === "booting" || !catalogReady()) {
      if (++GRAB.waits > GRAB.WAIT_MAX) { const q = GRAB.queue.shift(); GRAB.waits = 0; grabAck(q.id, false, 0, UI.busy ? "BUSY" : "NOT_READY"); return pumpGrab(); }
      return grabRetryLater();
    }
    GRAB.waits = 0;
    const q = GRAB.queue.shift();
    GRAB.active = q.id;
    let res = {ok: false, count: 0, error: "SWEEP_FAILED"};
    try {
      if (q.add) res = await addAds(q);
      else {
      UI.input = q.payload; UI.html = "";
      if (typeof state !== "undefined" && state && state.route !== "radar") { state.route = "radar"; if (typeof render === "function") { try { render(); } catch (_e) {} } }
      res = await runSweep(q.deepScans);
      if (res && res.ok && !(UI.out && UI.out.summary && UI.out.summary.total === res.count)) res = {ok: false, count: 0, error: "SWEEP_FAILED", diagnostic: "RESULT_COUNT_MISMATCH", say: {tone: "LOOK", head: "Sweep failed", todo: "Result count mismatch. Try a fresh owner-initiated capture."}};
      }
    } catch (e) { const diagnostic = String(e && e.code || e && e.name || "ERROR").replace(/[^A-Z0-9_:-]/gi, "").slice(0,40) || "ERROR"; res = {ok: false, count: 0, error: "SWEEP_FAILED", diagnostic, say: {tone: "LOOK", head: "Sweep failed", todo: "Capture failed (" + diagnostic + "). Retry only by starting a new owner-initiated capture."}}; }
    finally { GRAB.active = ""; if (UI.input === q.payload) emptyInput(); }
    if (res.ok) grabRemember(q.id, res.count);
    grabAck(q.id, res.ok, res.count, res.error, res.say);
    if (GRAB.queue.length) pumpGrab();
  }
  if (typeof window.addEventListener === "function") window.addEventListener("message", grabReceive);
  window.PN_RADAR_GRAB = Object.freeze({
    TYPE: GRAB.TYPE, ACK: GRAB.ACK, V: GRAB.V, MAX: GRAB.MAX,
    receive: grabReceive, validate: grabValidate, pump: pumpGrab,
    status: () => ({active: GRAB.active, queued: GRAB.queue.map(q => q.id), done: Object.keys(GRAB.done), waits: GRAB.waits})
  });

  /* Saves the owner's decision in RADAR's own memory. Never touches the ledger. */
  function putPick(id, rec){
    const old = H.picks[id];
    H.picks[id] = Object.assign({}, rec, {id, u: Math.max(Date.now(), (old && Number(old.u) || 0) + 1)});
    saveHunt();
    if (UI.ads.length && catalogReady() && [old, rec].some(p => p && p.s === "BOUGHT")) analyzeNow();
    paintResults();
  }
  function setPick(id, s, paidText){
    const r = UI.out && UI.out.results.find(x => String(x.id) === String(id)), old = pickOf(id);
    if (!r) return false;
    if (s === "MESSAGED" && old && old.s === s) { putPick(id, {removed: true}); setStatus(""); return true; }
    const paidRsd = s === "BOUGHT" ? readPaid(paidText) : null;
    if (s === "BOUGHT" && !paidRsd) { setStatus("Type what you paid first.", "is-warn"); return false; }
    if (String(UI.sel) === String(id)) UI.sel = neighbour(id);
    putPick(id, {s, at: new Date().toISOString(), hw: r.hardwareName, title: r.title, category:r.category, bundle:(r.flags||[]).includes("HALF_BUILD"), seller:typeof r.seller==="string"?r.seller:"", brand:r.components?.[0]?.brand||"", url: r.url || "", askRsd: r.priceRsd || 0, paidRsd, key: E.pickKey(r), marketRsd: s === "BOUGHT" ? r.marketRsd || 0 : 0, grade: s === "BOUGHT" ? r.grade || "" : "", postageRsd: s === "BOUGHT" ? r.postageRsd || 0 : 0, offerMaxRsd: s === "BOUGHT" && r.offer ? r.offer.maxRsd || 0 : 0});
    setStatus(r.hardwareName + (s === "NO" ? " hidden." : s === "BOUGHT" ? " saved as bought for " + money(paidRsd) + ". Review in Acquisitions." : " moved to Waiting for a reply."), "is-ok", {id, prev: old || {removed: true}});
    return true;
  }
  UI.setPick = setPick;
  function toggleWatch(id){
    if (!id) return;
    const cur = H.watch[id], now = new Date().toISOString();
    if (cur && !cur.removed) { cur.removed = true; cur.u = Date.now(); }
    else {
      const r = UI.out && UI.out.results.find(x => x.id === id);
      const old = cur || {};
      if (!r && !old.id) return;
      H.watch[id] = r ? {id, title: r.title, hw: r.hardwareName, url: r.url, price: r.priceRsd || 0, addPrice: r.priceRsd || 0, market: r.marketRsd || 0, grade: r.grade, added: now, lastSeen: now, history: [[now, r.priceRsd || 0]], u: Date.now()} : Object.assign({}, old, {removed: false, u: Date.now()});
    }
    saveHunt(); paintResults({keepCal: true});
  }
  function newHuntId(){ let n = Date.now(); while (H.hunts["h" + n.toString(36)]) n++; return "h" + n.toString(36); }
  function addHunt(m){
    const n = m.querySelector("[data-rd-hname]"), u = m.querySelector("[data-rd-hurl]");
    const name = (n && n.value || "").trim(), url = (u && u.value || "").trim();
    const d=E.searchDefinition(url);
    if (!d) { setStatus("Paste a KP search link ending in /pretraga.", "is-warn"); return; }
    const saved=UI.addHuntFor(name||d.name,d.url);
    UI.panel = "more"; if (n) n.value = ""; if (u) u.value = ""; paintPanels(); setStatus((saved.existed?"Already saved. ":"Saved. ")+"Open it from Hunting grounds and press RADAR GRAB.", "is-ok");
  }
  function refocus(sel){ const m = mount(), e = m && m.querySelector(sel); if (e && e.focus) e.focus({preventScroll: true}); }
  /* Opens or closes one ad's details in place, so nothing else is redrawn. */
  function toggleRow(tr){
    if (tr && split()) { choose(tr.getAttribute("data-key")); return; }
    const caret = tr && tr.querySelector(".rd-caret"); if (!caret) return;
    const k = caret.getAttribute("data-rd-expand"), next = tr.nextElementSibling, open = !(next && next.classList.contains("rd-detail"));
    UI.open[k] = open;
    if (!open) next.remove();
    else { const r = visibleRows().find(x => rowKey(x) === k); if (r) tr.insertAdjacentHTML("afterend", whyHtml(r)); }
    caret.classList.toggle("is-open", open); caret.setAttribute("aria-expanded", String(open));
  }
  document.addEventListener("click", ev => {
    const t = ev.target;
    if (!t || typeof t.closest !== "function") return;
    const pb = t.closest("[data-rd-panel]");
    if (pb) { const k = pb.getAttribute("data-rd-panel"); openPanel(panelOpen(k) ? "" : k); if (!UI.busy && /is-(bad|warn)/.test(UI.statusTone)) setStatus(""); return; }
    if (t.closest("[data-rd-undo]")) { const u = UI.undo; if (u) { if (u.pinKey) { H.prices[u.pinKey] = {v:u.pinPrev ? u.pinPrev.v : null,u:Math.max(Date.now(),Number(H.prices[u.pinKey]&&H.prices[u.pinKey].u||0)+1)}; pricesFromHunt(); saveHunt(); analyzeNow(); paintResults({keepControls:true,keepCal:true,keepPanels:true}); } else { UI.sel = String(u.id); putPick(u.id, u.prev); } UI.undo = null; setStatus(""); } return; }
    const m = t.closest(".content[data-bw-radar]"); if (!m) return;
    const approve = t.closest('[data-rd-audit-approve]');
    if (approve) {
      const key = approve.getAttribute('data-rd-audit-approve'), row = UI.out && E.marketAudit(H, UI.out.results, new Date().toISOString()).find(x => x.key === key);
      if (!row || !row.source || !(row.candidateRsd > 0)) return;
      if (row.source === 'GONE') return;
      const prior = H.prices[key] ? Object.assign({}, H.prices[key]) : null;
      if (prior && typeof confirm === "function" && !confirm("Replace your pinned value for this model? The current pin will be preserved for Undo.")) return;
      H.prices[key] = {v: Math.round(row.candidateRsd / E.fx * 100) / 100, u: Date.now()};
      pricesFromHunt(); saveHunt(); UI.auditOpen = true; analyzeNow(); paintResults({keepControls:true,keepPanels:true});
      setStatus('Approved new reference for ' + row.name + ': ' + money(row.candidateRsd) + '.', 'is-ok', {pinKey:key, pinPrev:prior}); return;
    }
    const fixSave = t.closest('[data-rd-fix-save]');
    if (fixSave) {
      const id = fixSave.getAttribute('data-rd-fix-save'), box = fixSave.closest('[data-rd-fix]'), r = UI.out && UI.out.results.find(x => x.id === id);
      if (!r || !box) return;
      const val = k => (box.querySelector('[data-rd-fix-' + k + ']') || {}).value || "";
      const rec = E.correctionRecord(r, {valueRsd: val("value"), grade: val("grade"), maxRsd: val("max"), reasons: val("reasons"), evidence: val("evidence"), purchaseRsd: val("buy"), resaleRsd: val("sell")}, new Date().toISOString());
      if (!rec.corrected.valueRsd && !rec.corrected.grade && !rec.corrected.maxRsd) { setStatus('Enter a corrected value, grade or most to pay.', 'is-warn'); return; }
      if (!rec.reasons) { setStatus('Say why, so the correction can be reviewed later.', 'is-warn'); return; }
      if (rec.evidence === 'SALE' && !rec.resaleRsd) { setStatus('Enter what it sold for.', 'is-warn'); return; }
      if (rec.evidence === 'PURCHASE' && !rec.purchaseRsd) { setStatus('Enter what you paid.', 'is-warn'); return; }
      H.corrections[id] = rec; UI.fixOpen = id; saveHunt(); paintResults({keepControls:true,keepPanels:true});
      setStatus('Correction saved. It does not change any market value.', 'is-ok'); return;
    }
    const fixRemove = t.closest('[data-rd-fix-remove]');
    if (fixRemove) { const rec = H.corrections[fixRemove.getAttribute('data-rd-fix-remove')]; if (rec) { rec.removed = true; rec.u = Date.now(); UI.fixOpen = fixRemove.getAttribute('data-rd-fix-remove'); saveHunt(); paintResults({keepControls:true,keepPanels:true}); setStatus('Correction removed.', 'is-ok'); } return; }
    if (t.closest('[data-rd-sale-add]')) {
      const box = t.closest('[data-rd-audit]'), key = box.querySelector('[data-rd-sale-key]').value, amount = Number(box.querySelector('[data-rd-sale-amount]').value), currency = box.querySelector('[data-rd-sale-currency]').value, date = box.querySelector('[data-rd-sale-date]').value, note = box.querySelector('[data-rd-sale-note]').value.trim();
      const row = UI.out && E.marketAudit(H, UI.out.results, new Date().toISOString()).find(x => x.key === key);
      if (!row || !isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Date.parse(date) > Date.now() || !note) { setStatus('Choose a model, positive sale amount, past date and evidence note.', 'is-warn'); return; }
      const id = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2,6), priceRsd = Math.round(amount * (currency === 'EUR' ? E.fx : 1));
      H.realized[id] = {id,key,name:row.name,priceRsd,date,note:note.slice(0,160),source:'CONFIRMED_SALE',referenceRsdAtEntry:row.referenceRsd,u:Date.now()};
      saveHunt(); UI.auditOpen = true; paintResults({keepControls:true,keepPanels:true}); setStatus('Completed sale recorded for the reference audit.', 'is-ok'); return;
    }
    const removeSale = t.closest('[data-rd-sale-remove]');
    if (removeSale) { const rec = H.realized[removeSale.getAttribute('data-rd-sale-remove')]; if (rec) { rec.removed = true; rec.u = Date.now(); saveHunt(); UI.auditOpen = true; paintResults({keepControls:true,keepPanels:true}); setStatus('Sale evidence removed.', 'is-ok'); } return; }
    const pk = t.closest("[data-rd-pick]");
    if (pk) { ev.preventDefault(); const f = pk.parentElement.querySelector("[data-rd-paid]"); setPick(pk.getAttribute("data-id"), pk.getAttribute("data-rd-pick"), f && f.value); return; }
    const up = t.closest("[data-rd-unpick]");
    if (up) { const id = up.getAttribute("data-rd-unpick"), prev = pickOf(id); if (prev) { putPick(id, {removed: true}); setStatus((prev.hw || prev.title) + " removed from your decisions.", "is-ok", {id, prev}); } return; }
    if (t.closest("[data-rd-reset]")) { resetFilters(); paintResults({keepPanels: true}); return; }
    if (t.closest("[data-rd-go]")) { ev.preventDefault(); runSweep(); return; }
    if (t.closest("[data-rd-clear]")) {
      UI.input = ""; UI.html = ""; UI.out = null; UI.ads = []; UI.notes = []; UI.status = ""; UI.statusTone = ""; UI.sweepNote = ""; UI.panel = null; saveLast({ads: []});
      const ta = m.querySelector("[data-rd-input]"); if (ta) ta.value = "";
      paintResults(); paintInputNotes(); paintStatus(); return;
    }
    const g = t.closest("[data-rd-grade]");
    if (g) {
      const k = g.getAttribute("data-rd-grade");
      toggleGrade(k); paintResults({keepCal: true, keepPanels: true}); refocus('[data-rd-grade="' + k + '"]'); return;
    }
    const gr = t.closest("[data-rd-group]");
    if (gr) { const a = gr.getAttribute("data-rd-group"); UI.groups[a] = gr.getAttribute("aria-expanded") !== "true"; paintResults({keepControls: true, keepCal: true, keepPanels: true}); refocus('[data-rd-group="' + a + '"]'); return; }
    const ex = t.closest("[data-rd-expand]");
    if (ex) { toggleRow(ex.closest("tr.rd-row")); return; }
    const wt = t.closest("[data-rd-watch]");
    if (wt) { ev.preventDefault(); const id = wt.getAttribute("data-rd-watch"); toggleWatch(id); refocus('.rd-star[data-rd-watch="' + id + '"]'); return; }
    const row = t.closest("tr.rd-row");
    if (row && split() && t.closest("a")) choose(row.getAttribute("data-key"));
    if (row && !t.closest("a,button,input") && !String(window.getSelection ? window.getSelection() : "")) { toggleRow(row); return; }
    if (t.closest("[data-rd-hadd]")) { ev.preventDefault(); addHunt(m); return; }
    const hd = t.closest("[data-rd-hdel]");
    if (hd) { const h = H.hunts[hd.getAttribute("data-rd-hdel")]; if (h) { h.removed = true; h.u = Date.now(); saveHunt(); paintPanels(); } return; }
    const s = t.closest("[data-rd-sort]");
    if (s) {
      const k = s.getAttribute("data-rd-sort");
      const first = k === "name" || k === "price" || k === "delta" || k === "grade" ? 1 : -1;
      if (UI.sort.key === k) UI.sort = UI.sort.dir === first ? {key: k, dir: -first} : {key: "rank", dir: 1}; else UI.sort = {key: k, dir: (k === "name" || k === "price" || k === "delta" || k === "grade") ? 1 : -1};
      paintResults({keepControls: true, keepCal: true, keepPanels: true}); return;
    }
    const sum = t.closest("details.rd-cal > summary,details.rd-facts > summary");
    if (sum) { const d = sum.parentElement; if (d.hasAttribute("data-rd-facts")) UI.factsOpen = !d.open; else if (d.hasAttribute("data-rd-profitset")) UI.setOpen = !d.open; else if (d.hasAttribute("data-rd-audit")) UI.auditOpen = !d.open; else UI.calOpen = !d.open; }
  });
  document.addEventListener("input", ev => {
    const t = ev.target;
    if (!t || typeof t.matches !== "function") return;
    if (t.matches("[data-rd-input]")) { UI.input = t.value; if (!ev.inputType || ev.inputType !== "insertFromPaste") { if (!t.value) UI.html = ""; } return; }
    if (t.matches("[data-rd-q]")) { UI.q = t.value; paintResults({keepControls: true, keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-maxeur]")) { const v = t.value.trim(); SET().maxEur = v === "" || !isFinite(Number(v)) ? null : Number(v); touchSettings(); paintResults({keepControls: true, keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-dealpct]")) { const v = Number(t.value); if (isFinite(v) && v >= 1 && v <= 60) { SET().dealPct = v; touchSettings(); if (UI.out) analyzeNow(); paintResults({keepControls: true, keepCal: true, keepPanels: true}); } return; }
  });
  document.addEventListener("change", ev => {
    const t = ev.target;
    if (!t || typeof t.matches !== "function") return;
    if (t.matches("[data-rd-paidfix]")) {
      const p = pickOf(t.getAttribute("data-rd-paidfix")), v = readPaid(t.value);
      if (p && v) { putPick(p.id, Object.assign({}, p, {paidRsd: v})); setStatus("Saved: " + (p.hw || p.title) + " bought for " + money(v) + ".", "is-ok"); }
      else if (p) { t.value = paidField(p.paidRsd); setStatus("That is not a price, so the old one stays.", "is-warn"); }
      return;
    }
    if (t.matches("[data-rd-stock]")) { SET().haveStock = !!t.checked; touchSettings(); paintResults({keepControls: true, keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-cat]")) { UI.cat = t.value; paintResults({keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-fresh]")) { UI.view.freshOnly = t.checked; paintResults({keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-watchonly]")) { UI.view.watchOnly = t.checked; paintResults({keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-excl]")) { UI.showExcluded = t.checked; paintResults({keepCal: true, keepPanels: true}); return; }
    if (t.matches("[data-rd-price]")) {
      const key = t.getAttribute("data-rd-price"), v = t.value.trim();
      const prior = H.prices[key] && H.prices[key].v != null ? H.prices[key].v : null;
      const next = v === "" || !isFinite(Number(v)) || Number(v) < 0 ? null : Number(v);
      if (prior != null && next != null && prior !== next && typeof confirm === "function" && !confirm("Replace your pinned value for this model? The current pin will be preserved for Undo.")) {
        t.value = prior; return;
      }
      if (prior != null && prior !== next) UI.undo = {pinKey:key, pinPrev:Object.assign({}, H.prices[key])};
      if (next == null) H.prices[key] = {v: null, u: Date.now()}; else H.prices[key] = {v: next, u: Date.now()};
      pricesFromHunt(); saveHunt(); UI.calOpen = true;
      analyzeNow(); paintResults({keepControls: true, keepCal: true, keepPanels: true});
      t.classList.toggle("is-set", UI.prices[key] != null);
      if (UI.undo && UI.undo.pinKey === key) setStatus("Pinned value replaced. Undo is available.", "is-ok", UI.undo);
    }
  });
  if (wide && typeof wide.addEventListener === "function") wide.addEventListener("change", () => { if (mount()) paintResults({keepCal: true, keepPanels: true}); });
  document.addEventListener("keydown", ev => {
    const t = ev.target, m = mount();
    const free = t && typeof t.closest === "function" && (t === document.body || (m && m.contains(t))) && !t.closest("input,select,textarea,summary,[contenteditable]");
    if (m && split() && UI.out && UI.sel && free && !ev.ctrlKey && !ev.altKey && !ev.metaKey && !ev.defaultPrevented) {
      const i = drawn.indexOf(String(UI.sel)), k = ev.key.toLowerCase();
      if (k === "arrowdown" || k === "arrowup") { const n = drawn[i + (k === "arrowdown" ? 1 : -1)]; ev.preventDefault(); if (n) choose(n, true); return; }
      if (!ev.repeat && (k === "x" || k === "m")) { ev.preventDefault(); if (k === "x" || !pickOf(UI.sel)) setPick(UI.sel, k === "x" ? "NO" : "MESSAGED"); return; }
      if (k === "enter" && !t.closest("a,button")) { const a = m.querySelector("[data-rd-side] .rd-kp"); if (a) { ev.preventDefault(); a.click(); } return; }
    }
    if (ev.key === "Enter" && t && typeof t.matches === "function" && t.matches("[data-rd-paid]")) { ev.preventDefault(); setPick(t.getAttribute("data-id"), "BOUGHT", t.value); }
  });
  document.addEventListener("paste", ev => {
    const t = ev.target;
    if (!t || typeof t.matches !== "function" || !t.matches("[data-rd-input]")) return;
    let html = "";
    try { html = ev.clipboardData ? ev.clipboardData.getData("text/html") : ""; } catch (_e) {}
    UI.html = /\/oglas\/\d+/.test(html) ? html : "";
    setTimeout(() => {
      UI.input = t.value;
      const n = (UI.html.match(/\/oglas\/(\d+)/g) || []).length;
      setStatus(UI.html ? "Pasted a page with " + new Set(UI.html.match(/\/oglas\/\d+/g)).size + " ad links. Press Initiate sweep." : "Pasted " + t.value.length.toLocaleString("en-US") + " characters. Press Initiate sweep.");
      void n;
    }, 0);
  });

  const route = {key: "radar", label: "RADAR", nix: "04", render: function(){ if (!UI.syncedOnce) { UI.syncedOnce = true; setTimeout(cloudSync, 1200); } if (UI.ads.length && !UI.out && catalogReady()) { try { analyzeNow(); } catch (_e) {} } else if (UI.out) { try { markFits(UI.out.results); } catch (_e) {} } return pageHtml(); }};
  const idx = ROUTES.findIndex(r => r.key === "rigbuild");
  ROUTES.splice(idx >= 0 ? idx + 1 : ROUTES.length, 0, route);
  if (typeof NAV_ICON !== "undefined") NAV_ICON.radar = "assets/nav/radar.svg";
  window.PN_RADAR_UI = UI; UI.grabHref = GRAB_HREF; UI.hunt = () => H; UI.sync = cloudSync; UI.toggleWatch = toggleWatch;
  UI.openFromVerdict = async function(adId){
    const id = /^\d{6,12}$/.test(String(adId || "")) ? String(adId) : "";
    state.route = "radar";
    if (!UI.out && !UI.ads.length) {
      UI.restoreState = "loading"; render();
      try {
        await lastWrite;
        if (!UI.ads.length) {
          const v = await idbGet("last") || ls(LS_LAST, null);
          if (v && Array.isArray(v.ads)) applySaved(v);
        }
      } catch (_e) { UI.restoreState = "error"; render(); return {ok: false, reason: "restore_failed"}; }
    }
    if (UI.ads.length && !UI.out) {
      if (!(await waitCatalog())) { UI.restoreState = "error"; render(); return {ok: false, reason: "catalog_unavailable"}; }
      try { analyzeNow(); } catch (_e) { UI.restoreState = "error"; render(); return {ok: false, reason: "analysis_failed"}; }
    }
    UI.restoreState = "";
    const target = id && liveResults().find(r => String(r.id) === id);
    UI.spotlightId = target ? id : "";
    if (target) { UI.groups[groupOf(target)] = true; UI.sel = rowKey(target); UI.open[rowKey(target)] = true; }
    UI.status = id && !target ? "This ad is not in the saved sweep. Run RADAR GRAB again to add it." : "";
    UI.statusTone = "";
    render();
    UI.spotlightId = "";
    if (target) requestAnimationFrame(() => {
      const row = Array.from(document.querySelectorAll('[data-rd-results] .rd-row')).find(el => el.getAttribute('data-key') === id);
      if (row) row.scrollIntoView({block: "center"});
    });
    return {ok: true, selected: !!target, hasSweep: !!UI.out};
  };
  UI.fitImpact = fitImpact;
  UI.addHuntFor = function(name, url){
    const u = E.newestFirstUrl(url), key = E.searchKey(u);
    const ex = Object.keys(H.hunts).map(k => H.hunts[k]).find(h => h && !h.removed && E.searchKey(h.url) === key);
    UI.panel = "more";
    if (ex) return {ok: true, existed: true, id: ex.id};
    const id = newHuntId();
    H.hunts[id] = {id, name: String(name || "").trim() || "Hunting ground", url: u, created: new Date().toISOString(), u: Date.now()};
    saveHunt();
    return {ok: true, existed: false, id};
  };
  UI.say = (msg, tone) => setStatus(msg, tone);
  if (typeof document.addEventListener === "function") document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && mount()) scheduleCloud(); });

  function restoreView(){
    const tryRestore = (n) => {
      if (catalogReady()) { try { analyzeNow(); if (typeof state !== "undefined" && state.route === "radar" && typeof render === "function") render(); } catch (_e) {} }
      else if (n > 0) setTimeout(() => tryRestore(n - 1), 400);
    };
    tryRestore(30);
  }
  if (UI.ads.length) { restoreView(); saveLast(saved); }
  else idbGet("last").then(v => { if (!lastTouched && !UI.busy && v && Array.isArray(v.ads) && v.ads.length) { applySaved(v); restoreView(); } });
})();

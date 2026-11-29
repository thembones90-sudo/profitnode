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
  const GRADE_NOTE = {GOD: "Exceptional", S: "Strong", A: "Good", B: "Fair", UNRATED: "Needs a look", JUNK: "Overpriced / junk"};
  const FLAG_LABEL = {
    DEFECT: "defect", MINING: "mining", SWAP: "swap", FULL_PC: "full pc", BUNDLE: "bundle", AMBIGUOUS_VARIANT: "variant unclear",
    UNKNOWN_MODEL: "model not in catalog", UNIDENTIFIED: "not recognised", UNPRICED: "no price", TOO_CHEAP: "too cheap?", PRICE_IMPLAUSIBLE: "price not credible",
    VRAM_MISMATCH: "memory mismatch", MULTI_MODEL_TITLE: "several models", BOX_ONLY: "box only", PRICE_IN_TEXT: "price from text", VARIANT_APPROX: "close variant",
    PARTIAL_VALUE: "partly valued", RAM_UNKNOWN: "ram not stated", STORAGE_UNKNOWN: "storage not stated", FREE: "free",
    MINING_EDITION: "mining edition", PAY_FIRST: "pay first", SHIP_ONLY: "shipping only", UNTESTED: "untested", REPAIRED: "repaired", COOLING_ISSUE: "cooling issue", MULTI_QTY: "several units", RAM_GUESSED: "ram guessed", DEALER_LIST: "dealer list", CUT_DOWN: "cut-down variant", PER_UNIT: "price per unit"
  };
  const WARN_FLAGS = new Set(["DEFECT", "TOO_CHEAP", "PRICE_IMPLAUSIBLE", "VRAM_MISMATCH", "BOX_ONLY", "MINING_EDITION", "PAY_FIRST", "SHIP_ONLY", "UNTESTED", "REPAIRED", "COOLING_ISSUE"]);
  const CATS = [["ALL", "All hardware"], ["GPU", "Graphics cards"], ["CPU", "Processors"], ["MOBO", "Motherboards"], ["RAM", "Memory"], ["STORAGE", "Storage"], ["PSU", "Power supplies"], ["BUNDLE", "Bundles"], ["FULL_PC", "Full PCs"], ["OTHER", "Other / unknown"]];

  const UI = {
    input: "", html: "", busy: false, status: "", statusTone: "", notes: [],
    ads: [], mode: "", at: "", out: null, gpuRules: null,
    show: {GOD: true, S: true, A: true, B: true, UNRATED: true, JUNK: true},
    cat: "ALL", q: "", showExcluded: false, calOpen: false,
    sort: {key: "rank", dir: 1}, prices: {}
  };

  function ls(key, fallback){ try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (_e) { return fallback; } }
  function lsSet(key, val){ try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (_e) { return false; } }
  UI.prices = ls(LS_PRICES, {}) || {};
  const saved = ls(LS_LAST, null);
  if (saved && Array.isArray(saved.ads)) { UI.ads = saved.ads; UI.mode = saved.mode || ""; UI.at = saved.at || ""; UI.notes = saved.notes || []; }

  const style = document.createElement("style");
  style.id = "pn-bloodworks-radar-v1";
  style.textContent = `
    .content[data-bw-radar]{--rd-bg:#100c16;--rd-card:#181320;--rd-field:rgba(255,255,255,.04);--rd-line:rgba(255,255,255,.08);--rd-line2:rgba(255,255,255,.14);
      --rd-text:#f4f0f8;--rd-mute:#9b92a6;--rd-dim:#c9c1d2;--rd-red:#ff2349;--rd-red2:#b3142f;--rd-amber:#f2c94c;--rd-ok:#3ecf7e;
      padding:20px clamp(16px,2.2vw,32px) 56px!important;max-width:none!important;min-height:calc(100vh - 82px);background:var(--rd-bg)!important;color:var(--rd-text);font-family:${SANS}}
    .content[data-bw-radar]>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important}
    .topbar:has(+ .content[data-bw-radar]){display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;background:#120e18!important;border-bottom:1px solid var(--rd-line,rgba(255,255,255,.08))!important;box-shadow:none!important}
    .topbar:has(+ .content[data-bw-radar]):before,.topbar:has(+ .content[data-bw-radar]):after{content:none!important;display:none!important}
    .topbar:has(+ .content[data-bw-radar]) h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:.02em!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    .topbar:has(+ .content[data-bw-radar]) h1:before{content:none!important;display:none!important}
    .topbar:has(+ .content[data-bw-radar]) .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}

    [data-bw-radar] .rd-input{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 16px;align-items:stretch;padding:16px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card);margin-bottom:16px!important}
    [data-bw-radar] .rd-input textarea{grid-column:1;width:100%;min-height:92px;max-height:260px;resize:vertical;box-sizing:border-box;padding:12px 14px!important;border:1px solid var(--rd-line2)!important;border-radius:8px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;
      font:400 13px/1.45 ${MONO}!important;letter-spacing:0!important;text-transform:none!important;color-scheme:dark;outline:none}
    [data-bw-radar] .rd-input textarea:focus{border-color:var(--rd-red)!important}
    [data-bw-radar] .rd-input textarea::placeholder{color:#7d7589}
    [data-bw-radar] .rd-side{grid-column:2;display:flex;flex-direction:column;gap:10px;justify-content:flex-start;min-width:190px}
    [data-bw-radar] .rd-go{min-height:46px;padding:0 22px!important;border:0!important;border-radius:8px!important;background:var(--rd-red)!important;color:#fff!important;font:600 14px/1 ${SANS}!important;letter-spacing:.08em!important;text-transform:uppercase;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    [data-bw-radar] .rd-go:hover{background:#ff3d5e!important}
    [data-bw-radar] .rd-go[disabled]{opacity:.55;cursor:progress}
    [data-bw-radar] .rd-ghost{min-height:34px;padding:0 14px!important;border:1px solid var(--rd-line2)!important;border-radius:8px!important;background:transparent!important;color:var(--rd-dim)!important;font:500 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;cursor:pointer;clip-path:none!important;box-shadow:none!important}
    [data-bw-radar] .rd-ghost:hover{border-color:var(--rd-red)!important;color:#fff!important}
    [data-bw-radar] .rd-hint{grid-column:1/-1;margin:0;font:400 12.5px/1.5 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-grablink{display:inline-block;padding:2px 10px;border-radius:6px;border:1px solid var(--rd-red,#ff2a52);color:#fff;background:rgba(255,42,82,.16);font-weight:600;text-decoration:none;cursor:grab}
    [data-bw-radar] .rd-hint b{color:var(--rd-dim);font-weight:500}
    [data-bw-radar] .rd-status{grid-column:1/-1;min-height:18px;margin:0;font:500 13px/1.4 ${SANS};color:var(--rd-dim)}
    [data-bw-radar] .rd-status.is-bad{color:#ff8a98}
    [data-bw-radar] .rd-status.is-warn{color:#f2c14e}
    [data-bw-radar] .rd-status.is-ok{color:var(--rd-ok)}
    [data-bw-radar] .rd-notes{grid-column:1/-1;margin:0;padding:0;list-style:none;font:400 12.5px/1.5 ${SANS};color:var(--rd-amber)}

    [data-bw-radar] .rd-tiles{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:10px;margin-bottom:14px!important}
    [data-bw-radar] .rd-tile{display:flex;flex-direction:column;gap:4px;padding:12px 14px!important;border:1px solid var(--rd-line)!important;border-radius:8px!important;background:var(--rd-card)!important;color:var(--rd-text)!important;text-align:left;cursor:pointer;clip-path:none!important;box-shadow:none!important;font-family:${SANS}!important;letter-spacing:0!important;text-transform:none!important}
    [data-bw-radar] .rd-tile[aria-pressed="false"]{opacity:.45}
    [data-bw-radar] .rd-tile b{font:600 24px/1.1 ${SANS};font-variant-numeric:tabular-nums}
    [data-bw-radar] .rd-tile span{font:500 12px/1.3 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-tile.g-GOD b{color:var(--rd-red)}
    [data-bw-radar] .rd-tile.g-S b{color:#ff6b84}
    [data-bw-radar] .rd-tile.g-A b{color:#ffb2bd}
    [data-bw-radar] .rd-tile.g-UNRATED b{color:var(--rd-amber)}
    [data-bw-radar] .rd-tile.g-JUNK b{color:#7d7589}

    [data-bw-radar] .rd-controls{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;margin-bottom:12px!important}
    [data-bw-radar] .rd-controls input[type=text],[data-bw-radar] .rd-controls select{min-height:36px!important;padding:0 12px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background-color:var(--rd-field)!important;font:400 13.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--rd-text)!important;color-scheme:dark}
    [data-bw-radar] .rd-controls input[type=text]{flex:1 1 220px;max-width:320px}
    [data-bw-radar] .rd-controls label{display:inline-flex;align-items:center;gap:8px;min-height:0!important;font:400 13px/1.2 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--rd-dim)!important;cursor:pointer}
    [data-bw-radar] .rd-controls label input{min-height:0!important;width:auto!important;margin:0}
    [data-bw-radar] .rd-count{margin-left:auto;font:400 12.5px/1.2 ${SANS};color:var(--rd-mute)}

    [data-bw-radar] .rd-tablewrap{overflow-x:auto;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card)}
    [data-bw-radar] table.rd-table{width:100%;min-width:1180px;border-collapse:collapse;font:400 13.5px/1.4 ${SANS}}
    [data-bw-radar] .rd-table th{padding:11px 12px;border-bottom:1px solid var(--rd-line2);background:#150f1c;text-align:left;font:600 11.5px/1.2 ${SANS};letter-spacing:.06em;text-transform:uppercase;color:var(--rd-mute);white-space:nowrap;position:sticky;top:0}
    [data-bw-radar] .rd-table th[data-rd-sort]{cursor:pointer;user-select:none}
    [data-bw-radar] .rd-table th[data-rd-sort]:hover{color:#fff}
    [data-bw-radar] .rd-table th.is-sorted{color:#fff}
    [data-bw-radar] .rd-table td{padding:11px 12px;border-bottom:1px solid var(--rd-line);vertical-align:top}
    [data-bw-radar] .rd-table tr:last-child td{border-bottom:0}
    [data-bw-radar] .rd-table td.num,[data-bw-radar] .rd-table th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
    [data-bw-radar] .rd-row.is-hot{background:rgba(255,35,73,.07)}
    [data-bw-radar] .rd-row.is-junk{opacity:.5}
    [data-bw-radar] .rd-row.is-junk:hover{opacity:.85}
    [data-bw-radar] .rd-stamp{display:inline-flex;align-items:center;justify-content:center;min-width:52px;height:30px;padding:0 10px;border-radius:4px;font:700 13px/1 ${SANS};letter-spacing:.06em;border:1px solid transparent;box-sizing:border-box}
    [data-bw-radar] .rd-stamp.g-GOD{background:var(--rd-red);color:#fff}
    [data-bw-radar] .rd-stamp.g-S{background:var(--rd-red2);color:#fff}
    [data-bw-radar] .rd-stamp.g-A{border-color:#ff6b84;color:#ff8a9b}
    [data-bw-radar] .rd-stamp.g-B{border-color:rgba(255,255,255,.22);color:var(--rd-dim)}
    [data-bw-radar] .rd-stamp.g-UNRATED{border:1px dashed var(--rd-amber);color:var(--rd-amber)}
    [data-bw-radar] .rd-stamp.g-JUNK{border-color:rgba(255,255,255,.12);color:#7d7589;background:rgba(255,255,255,.03)}
    [data-bw-radar] .rd-alt{display:block;margin-top:4px;font:500 11px/1.2 ${SANS};color:var(--rd-mute);white-space:nowrap}
    [data-bw-radar] .rd-name{display:block;font:600 14px/1.3 ${SANS};color:var(--rd-text)}
    [data-bw-radar] .rd-orig{display:block;margin-top:2px;font:400 12px/1.35 ${SANS};color:var(--rd-mute);max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    [data-bw-radar] .rd-flags{display:flex;flex-wrap:wrap;gap:4px;margin-top:6px}
    [data-bw-radar] .rd-flag{padding:2px 7px;border:1px solid var(--rd-line2);border-radius:999px;font:500 11px/1.3 ${SANS};color:var(--rd-dim);white-space:nowrap}
    [data-bw-radar] .rd-flag.is-warn{border-color:rgba(255,107,132,.5);color:#ff8a9b}
    [data-bw-radar] .rd-delta.is-good{color:var(--rd-ok)}
    [data-bw-radar] .rd-delta.is-bad{color:#ff8a98}
    [data-bw-radar] .rd-tier{display:inline-block;padding:2px 8px;border:1px solid color-mix(in srgb,var(--t,#9b92a6) 55%,transparent);border-radius:4px;font:600 11px/1.4 ${SANS};letter-spacing:.05em;color:var(--t,#c9c1d2)}
    [data-bw-radar] .rd-verdict{min-width:300px;max-width:420px;color:var(--rd-dim);font:400 12.5px/1.45 ${SANS}}
    [data-bw-radar] .rd-open{color:#ff8a9b;text-decoration:none;font:500 13px/1 ${SANS};white-space:nowrap}
    [data-bw-radar] .rd-open:hover{color:#fff;text-decoration:underline}
    [data-bw-radar] .rd-empty{padding:42px 20px;text-align:center;color:var(--rd-mute);font:400 14px/1.6 ${SANS}}
    [data-bw-radar] .rd-empty b{display:block;margin-bottom:6px;color:var(--rd-dim);font:600 15px/1.3 ${SANS}}

    [data-bw-radar] details.rd-cal{margin-top:16px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card)}
    [data-bw-radar] details.rd-cal>summary{padding:13px 16px;cursor:pointer;font:600 13px/1.3 ${SANS};color:var(--rd-dim);list-style:none}
    [data-bw-radar] details.rd-cal>summary::-webkit-details-marker{display:none}
    [data-bw-radar] .rd-calbody{padding:0 16px 16px}
    [data-bw-radar] .rd-calbody p{margin:0 0 10px;font:400 12.5px/1.5 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-calgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:8px 16px}
    [data-bw-radar] .rd-calrow{display:flex;align-items:center;gap:10px;font:400 13px/1.3 ${SANS}}
    [data-bw-radar] .rd-calrow span{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--rd-dim)}
    [data-bw-radar] .rd-calrow small{color:var(--rd-mute);font-size:11.5px;white-space:nowrap}
    [data-bw-radar] .rd-calrow input{width:76px!important;min-height:32px!important;padding:0 8px!important;border:1px solid var(--rd-line2)!important;border-radius:6px!important;background:var(--rd-field)!important;color:var(--rd-text)!important;font:400 13px/1 ${SANS}!important;text-align:right;letter-spacing:0!important;color-scheme:dark}
    [data-bw-radar] .rd-calrow input.is-set{border-color:var(--rd-red)!important}
    [data-bw-radar] .rd-excl{margin-top:14px;padding:12px 16px;border:1px solid var(--rd-line);border-radius:10px;background:var(--rd-card);font:400 12.5px/1.6 ${SANS};color:var(--rd-mute)}
    [data-bw-radar] .rd-excl b{color:var(--rd-dim);font-weight:500}

    @media (max-width:980px){
      [data-bw-radar] .rd-input{grid-template-columns:1fr}
      [data-bw-radar] .rd-side{grid-column:1;flex-direction:row;align-items:center;min-width:0}
      [data-bw-radar] .rd-tiles{grid-template-columns:repeat(3,minmax(0,1fr))}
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
  function sortVal(r, key){
    switch (key) {
      case "grade": return E.GRADE_RANK[r.grade];
      case "name": return String(r.hardwareName || r.title).toLowerCase();
      case "price": return r.priceRsd == null ? Infinity : r.priceRsd;
      case "value": return r.marketRsd == null ? -Infinity : r.marketRsd;
      case "delta": return r.ratio == null ? Infinity : r.ratio;
      case "power": return r.power == null ? -1 : r.power;
      default: return null;
    }
  }
  function visibleRows(){
    if (!UI.out) return [];
    const q = UI.q.trim().toLowerCase();
    let rows = UI.out.results.filter(r => UI.show[r.grade] && (UI.cat === "ALL" || group(r) === UI.cat));
    if (q) rows = rows.filter(r => (String(r.hardwareName) + " " + r.title + " " + r.location).toLowerCase().indexOf(q) >= 0);
    if (UI.sort.key !== "rank") {
      const k = UI.sort.key, d = UI.sort.dir;
      rows = rows.slice().sort((a, b) => { const x = sortVal(a, k), y = sortVal(b, k); return (x < y ? -1 : x > y ? 1 : 0) * d; });
    }
    return rows;
  }

  function rowHtml(r){
    const hot = r.grade === "GOD" || r.grade === "S";
    const flags = r.flags.filter(f => FLAG_LABEL[f]).map(f => '<span class="rd-flag' + (WARN_FLAGS.has(f) ? " is-warn" : "") + '">' + esc2(FLAG_LABEL[f]) + "</span>").join("");
    const delta = r.ratio == null ? "—" : (r.ratio <= 1 ? "−" : "+") + Math.round(Math.abs(1 - r.ratio) * 100) + "%";
    const dCls = r.ratio == null ? "" : r.ratio <= 0.9 ? "is-good" : r.ratio > 1.12 ? "is-bad" : "";
    const alt = r.altGrade && r.altGrade !== r.grade ? '<span class="rd-alt">if ' + esc2(r.altName) + ": " + esc2(GRADE_LABEL[r.altGrade]) + "</span>" : "";
    const tier = r.tier ? '<span class="rd-tier ' + tierClass(r.tier) + '">' + esc2(r.tier) + "</span>" : "—";
    const link = r.url ? '<a class="rd-open" href="' + esc2(r.url) + '" target="_blank" rel="noopener noreferrer">Open ad</a>' : "—";
    const priceTxt = r.priceRsd == null ? (r.flags.indexOf("UNPRICED") >= 0 ? "no price" : "—") : money(r.priceRsd);
    const basis = r.valueBasis ? ' title="Value basis: ' + esc2(r.valueBasis) + (r.comparables ? ", " + r.comparables + " comparable ads in this sweep" : "") + '"' : "";
    return '<tr class="rd-row' + (hot ? " is-hot" : "") + (r.grade === "JUNK" ? " is-junk" : "") + '">' +
      '<td><span class="rd-stamp g-' + r.grade + '" title="' + esc2(GRADE_NOTE[r.grade]) + '">' + esc2(GRADE_LABEL[r.grade]) + "</span>" + alt + "</td>" +
      '<td><span class="rd-name">' + esc2(r.hardwareName) + '</span><span class="rd-orig" title="' + esc2(r.title) + '">' + esc2(r.title) + (r.location ? " · " + esc2(r.location) : "") + (r.age ? " · " + esc2(r.age) : "") + "</span>" + (flags ? '<div class="rd-flags">' + flags + "</div>" : "") + "</td>" +
      '<td class="num">' + priceTxt + "</td>" +
      '<td class="num"' + basis + ">" + money(r.marketRsd) + "</td>" +
      '<td class="num rd-delta ' + dCls + '">' + delta + "</td>" +
      '<td class="num">' + (r.power == null ? "—" : r.power) + "</td>" +
      "<td>" + tier + "</td>" +
      '<td class="rd-verdict">' + esc2(r.verdict) + "</td>" +
      "<td>" + link + "</td></tr>";
  }
  function th(key, label, cls){
    const on = UI.sort.key === key;
    return '<th' + (key ? ' data-rd-sort="' + key + '"' : "") + ' class="' + (cls || "") + (on ? " is-sorted" : "") + '">' + label + (on ? (UI.sort.dir > 0 ? " ▲" : " ▼") : "") + "</th>";
  }

  function tableHtml(){
    if (!UI.out) {
      return '<div class="rd-tablewrap"><div class="rd-empty"><b>No sweep yet</b>Paste a KP ad link, a KP search link, or a whole copied results page above, then press Initiate sweep.</div></div>';
    }
    const rows = visibleRows();
    const head = "<thead><tr>" + th("grade", "Grade") + th("name", "Hardware") + th("price", "Asking", "num") + th("value", "Est. value", "num") + th("delta", "vs value", "num") + th("power", "Power", "num") + "<th>Tier</th><th>Verdict</th><th></th></tr></thead>";
    const body = rows.length ? "<tbody>" + rows.map(rowHtml).join("") + "</tbody>" : '<tbody><tr><td colspan="9"><div class="rd-empty"><b>Nothing matches</b>Adjust the grade tiles, category or search.</div></td></tr></tbody>';
    let ex = "";
    if (UI.showExcluded && UI.out.excluded.length) {
      ex = '<div class="rd-excl"><b>Excluded (' + UI.out.excluded.length + ")</b><br>" + UI.out.excluded.slice(0, 80).map(e => esc2(e.title) + " — " + esc2(e.verdict)).join("<br>") + "</div>";
    }
    return '<div class="rd-tablewrap"><table class="rd-table">' + head + body + "</table></div>" + ex;
  }
  function tilesHtml(){
    const by = UI.out ? UI.out.summary.byGrade : {};
    return GRADES.map(g => '<button type="button" class="rd-tile g-' + g + '" data-rd-grade="' + g + '" aria-pressed="' + (UI.show[g] ? "true" : "false") + '"><b>' + (by[g] || 0) + "</b><span>" + esc2(g === "UNRATED" ? "? Needs a look" : g === "JUNK" ? "JUNK" : g + " · " + GRADE_NOTE[g].toLowerCase()) + "</span></button>").join("");
  }
  function controlsHtml(){
    const n = UI.out ? visibleRows().length : 0, total = UI.out ? UI.out.results.length : 0;
    const ex = UI.out ? UI.out.excluded.length : 0;
    return '<select data-rd-cat aria-label="Category">' + CATS.map(c => '<option value="' + c[0] + '"' + (UI.cat === c[0] ? " selected" : "") + ">" + c[1] + "</option>").join("") + "</select>" +
      '<input type="text" data-rd-q placeholder="Filter by name or city" value="' + esc2(UI.q) + '" autocomplete="off">' +
      (ex ? '<label><input type="checkbox" data-rd-excl' + (UI.showExcluded ? " checked" : "") + "> Show " + ex + " excluded</label>" : "") +
      '<span class="rd-count" data-rd-count>' + (UI.out ? n + " of " + total + " shown" : "") + "</span>";
  }
  function calHtml(){
    if (!UI.out) return "";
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
      return '<div class="rd-calrow"><span title="' + esc2(it.name) + '">' + esc2(it.name) + "</span><small>" + it.n + "× · " + esc2(it.basis.replace(/\+SWEEP/, "+sweep").toLowerCase()) + '</small><input type="number" min="0" step="1" data-rd-price="' + esc2(it.key) + '" class="' + (set ? "is-set" : "") + '" value="' + (set ? UI.prices[it.key] : "") + '" placeholder="' + Math.round(it.eur) + '" aria-label="Value in euros for ' + esc2(it.name) + '"></div>';
    }).join("");
    return '<details class="rd-cal"' + (UI.calOpen ? " open" : "") + '><summary>Calibrate market values (' + items.length + ' models in this sweep)</summary><div class="rd-calbody"><p>Value is a reference price in euros for a normal used unit, blended with this sweep\'s own comparable asking prices. Type a figure to pin a model; clear the field to go back to the reference. Pinned values stay in this browser.</p><div class="rd-calgrid">' + rows + "</div></div></details>";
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
    var raw = prompt("RADAR GRAB - how many result pages to capture, starting with this one? (1-10)", "1");
    if (raw === null) return;
    var pages = Math.min(10, Math.max(1, parseInt(raw, 10) || 1));
    var all = cards(document), seenIds = {};
    var u = new URL(location.href), start = parseInt(u.searchParams.get("page"), 10) || 1, i = 1;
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
      return copy(uniq.join("\n")).then(function () {
        toast("RADAR GRAB: " + uniq.length + " ads copied. Switch to RADAR and paste.");
      });
    }).catch(function (e) { toast("RADAR GRAB failed: " + (e && e.message ? e.message : "unknown"), true); });
  }
  const GRAB_HREF = "javascript:" + encodeURIComponent("(" + grabber.toString() + ")();void 0");
  function inputHtml(){
    const notes = UI.notes.length ? '<ul class="rd-notes">' + UI.notes.map(n => "<li>" + esc2(n) + "</li>").join("") + "</ul>" : "";
    return '<section class="rd-input">' +
      '<textarea data-rd-input spellcheck="false" placeholder="Paste a KP ad link, a KP search link, or a whole copied KP results page">' + esc2(UI.input) + "</textarea>" +
      '<div class="rd-side"><button type="button" class="rd-go" data-rd-go' + (UI.busy ? " disabled" : "") + ">" + (UI.busy ? "Sweeping…" : "Initiate sweep") + '</button><button type="button" class="rd-ghost" data-rd-clear>Clear</button></div>' +
      '<p class="rd-hint"><b>Best input:</b> open a KP results page, press Ctrl+A then Ctrl+C, and paste here. Copying from the page keeps every ad link. Links alone cannot be read by the browser, so they identify the ad but cannot price it.</p>' +
      '<p class="rd-hint rd-grab"><b>One-click capture:</b> drag <a class="rd-grablink" data-rd-grab href="' + GRAB_HREF.replace(/"/g, "&quot;") + '" title="Drag this to your bookmarks bar">RADAR GRAB</a> to your bookmarks bar. On any KP results page, click it, choose how many pages, then paste here. It reads several pages in one go.</p>' +
      '<p class="rd-status ' + UI.statusTone + '" data-rd-status role="status">' + esc2(UI.status) + "</p>" + notes + "</section>";
  }
  function pageHtml(){
    const head = typeof pageHeader === "function" ? pageHeader("RADAR", "Sift Kupujemprodajem · identify · value · grade · rank") : '<div class="topbar"><div><h1>RADAR</h1></div></div>';
    return head + '<div class="content" data-bw-radar>' + inputHtml() + '<div class="rd-tiles" data-rd-tiles>' + tilesHtml() + '</div><div class="rd-controls" data-rd-controls>' + controlsHtml() + '</div><div data-rd-results>' + tableHtml() + '</div><div data-rd-cal>' + calHtml() + "</div></div>";
  }

  function mount(){ return document.querySelector(".content[data-bw-radar]"); }
  function paintStatus(){
    const m = mount(); if (!m) return;
    const s = m.querySelector("[data-rd-status]"); if (s) { s.textContent = UI.status; s.className = "rd-status " + UI.statusTone; }
    const go = m.querySelector("[data-rd-go]"); if (go) { go.disabled = UI.busy; go.textContent = UI.busy ? "Sweeping…" : "Initiate sweep"; }
  }
  function paintResults(opts){
    const m = mount(); if (!m) return;
    const t = m.querySelector("[data-rd-tiles]"); if (t) t.innerHTML = tilesHtml();
    const r = m.querySelector("[data-rd-results]"); if (r) r.innerHTML = tableHtml();
    if (!opts || !opts.keepControls) { const c = m.querySelector("[data-rd-controls]"); if (c) c.innerHTML = controlsHtml(); }
    else { const n = m.querySelector("[data-rd-count]"); if (n) n.textContent = UI.out ? visibleRows().length + " of " + UI.out.results.length + " shown" : ""; }
    if (!opts || !opts.keepCal) { const c = m.querySelector("[data-rd-cal]"); if (c) c.innerHTML = calHtml(); }
  }
  function paintInputNotes(){
    const m = mount(); if (!m) return;
    const sec = m.querySelector(".rd-input"); if (!sec) return;
    let ul = sec.querySelector(".rd-notes");
    if (!UI.notes.length) { if (ul) ul.remove(); return; }
    if (!ul) { ul = document.createElement("ul"); ul.className = "rd-notes"; sec.appendChild(ul); }
    ul.innerHTML = UI.notes.map(n => "<li>" + esc2(n) + "</li>").join("");
  }
  function setStatus(msg, tone){ UI.status = msg; UI.statusTone = tone || ""; paintStatus(); }

  function analyzeNow(){
    UI.out = E.analyze(UI.ads, {userPrices: UI.prices, gpuRules: UI.gpuRules});
  }
  function persist(){
    const ads = UI.ads.slice(0, 900).map(a => ({id: a.id, url: a.url, title: a.title, location: a.location, desc: String(a.desc || "").slice(0, 300), priceRaw: a.priceRaw, age: a.age, sponsored: a.sponsored, priceInline: a.priceInline, urlOnly: a.urlOnly, categoryHint: a.categoryHint, duplicates: a.duplicates}));
    lsSet(LS_LAST, {ads, mode: UI.mode, at: UI.at, notes: UI.notes});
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

  async function runSweep(){
    if (UI.busy) return;
    UI.busy = true; UI.notes = []; paintInputNotes(); setStatus("Reading the input…");
    try {
      await ensureRules();
      if (!(await waitCatalog())) { setStatus("The hardware catalogs have not loaded yet. Try again in a moment.", "is-bad"); return; }
      let parsed = E.parseInput({text: UI.input, html: UI.html});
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
      UI.ads = parsed.ads; UI.mode = parsed.mode; UI.notes = parsed.notes || []; UI.at = new Date().toISOString();
      if (!UI.ads.length) { UI.out = null; paintResults(); paintInputNotes(); setStatus(parsed.mode === "URLS" && parsed.listUrls && parsed.listUrls.length ? "A search link cannot be read from here. Use RADAR GRAB on that page, or copy the page and paste it." : "No advertisements recognised.", parsed.mode === "URLS" ? "is-warn" : "is-bad"); persist(); return; }
      UI.show = {GOD: true, S: true, A: true, B: true, UNRATED: true, JUNK: true};
      UI.cat = "ALL"; UI.q = ""; UI.sort = {key: "rank", dir: 1};
      analyzeNow(); persist();
      const s = UI.out.summary;
      setStatus("Sifted " + s.total + " ads: " + s.byGrade.GOD + " GOD, " + s.byGrade.S + " S, " + s.byGrade.A + " A, " + s.byGrade.B + " B, " + s.byGrade.JUNK + " junk" + (s.excluded ? ", " + s.excluded + " excluded" : "") + (s.flagged ? ", " + s.flagged + " flagged" : "") + ".", "is-ok");
      paintResults(); paintInputNotes();
    } catch (err) {
      console.warn("RADAR sweep failed", err);
      setStatus("The sweep failed: " + (err && err.message ? err.message : "unknown error"), "is-bad");
    } finally { UI.busy = false; paintStatus(); }
  }

  document.addEventListener("click", ev => {
    const t = ev.target;
    if (!t || typeof t.closest !== "function") return;
    const m = t.closest(".content[data-bw-radar]"); if (!m) return;
    if (t.closest("[data-rd-go]")) { ev.preventDefault(); runSweep(); return; }
    if (t.closest("[data-rd-clear]")) {
      UI.input = ""; UI.html = ""; UI.out = null; UI.ads = []; UI.notes = []; UI.status = ""; lsSet(LS_LAST, {ads: []});
      const ta = m.querySelector("[data-rd-input]"); if (ta) ta.value = "";
      paintResults(); paintInputNotes(); paintStatus(); return;
    }
    const g = t.closest("[data-rd-grade]");
    if (g) { const k = g.getAttribute("data-rd-grade"); UI.show[k] = !UI.show[k]; paintResults({keepCal: true}); return; }
    const s = t.closest("[data-rd-sort]");
    if (s) {
      const k = s.getAttribute("data-rd-sort");
      if (UI.sort.key === k) UI.sort.dir = -UI.sort.dir; else UI.sort = {key: k, dir: (k === "name" || k === "price" || k === "delta" || k === "grade") ? 1 : -1};
      paintResults({keepControls: true, keepCal: true}); return;
    }
    const sum = t.closest("details.rd-cal > summary");
    if (sum) UI.calOpen = !sum.parentElement.open;
  });
  document.addEventListener("input", ev => {
    const t = ev.target;
    if (!t || typeof t.matches !== "function") return;
    if (t.matches("[data-rd-input]")) { UI.input = t.value; if (!ev.inputType || ev.inputType !== "insertFromPaste") { if (!t.value) UI.html = ""; } return; }
    if (t.matches("[data-rd-q]")) { UI.q = t.value; paintResults({keepControls: true, keepCal: true}); }
  });
  document.addEventListener("change", ev => {
    const t = ev.target;
    if (!t || typeof t.matches !== "function") return;
    if (t.matches("[data-rd-cat]")) { UI.cat = t.value; paintResults({keepCal: true}); return; }
    if (t.matches("[data-rd-excl]")) { UI.showExcluded = t.checked; paintResults({keepCal: true}); return; }
    if (t.matches("[data-rd-price]")) {
      const key = t.getAttribute("data-rd-price"), v = t.value.trim();
      if (v === "" || !isFinite(Number(v)) || Number(v) < 0) delete UI.prices[key]; else UI.prices[key] = Number(v);
      lsSet(LS_PRICES, UI.prices); UI.calOpen = true;
      analyzeNow(); paintResults({keepControls: true, keepCal: true});
      t.classList.toggle("is-set", UI.prices[key] != null);
    }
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

  const route = {key: "radar", label: "RADAR", nix: "04", render: function(){ if (UI.ads.length && !UI.out && catalogReady()) { try { analyzeNow(); } catch (_e) {} } return pageHtml(); }};
  const idx = ROUTES.findIndex(r => r.key === "rigbuild");
  ROUTES.splice(idx >= 0 ? idx + 1 : ROUTES.length, 0, route);
  if (typeof NAV_ICON !== "undefined") NAV_ICON.radar = "assets/nav/radar.svg";
  window.PN_RADAR_UI = UI; UI.grabHref = GRAB_HREF;

  if (UI.ads.length) {
    const tryRestore = (n) => {
      if (catalogReady()) { try { analyzeNow(); if (typeof state !== "undefined" && state.route === "radar" && typeof render === "function") render(); } catch (_e) {} }
      else if (n > 0) setTimeout(() => tryRestore(n - 1), 400);
    };
    tryRestore(30);
  }
})();

"use strict";

/* PARTS VAULT workspace v1 — the inventory page in the same calm style as the
 * BLOODWORKS assembly workspace (bloodworks_workspace_v1.js / _lists_v1.js).
 *
 * Final layer for the "inventory" route. Display only: no data, handler, filter
 * or hook changes. It
 *  - drops the circuit-board ground, chamfers, monospace and letter-spaced capitals,
 *  - lays the aging summary out as five quiet tiles with a status dot,
 *  - sets labels, headers, pills and filter options in sentence case (part names stay as written),
 *  - tints "days held" by the same age bands the aging tiles use.
 */
(function installPartsVaultWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "inventory");
  if (!route || route.__pnPartsVaultWorkspaceV1) return;

  const V = '.content[data-bw-pv]';
  const TOP = '.topbar:has(+ .content[data-bw-pv])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const style = document.createElement("style");
  style.id = "pn-parts-vault-workspace-v1";
  style.textContent = `
    ${V}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-orange:#ff9a4d;--ws-bad:#ff6b6b;--ws-info:#5ac8f2;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${V}>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}

    /* ---------- aging summary ---------- */
    ${V} .pn-section-kicker{margin:0 0 10px!important;padding:0!important;border:0!important;background:none!important;font:600 13px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-dim)!important}
    ${V} .pn-section-kicker:before,${V} .pn-section-kicker:after{content:none!important;display:none!important}
    ${V} .pn-aging-strip{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px!important;margin:0 auto 18px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}
    ${V} .pn-aging-strip .pn-intel-cell{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;padding:14px 16px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;clip-path:none!important;box-shadow:none!important}
    ${V} .pn-aging-strip .pn-intel-cell:before,${V} .pn-aging-strip .pn-intel-cell:after{content:none!important;display:none!important}
    ${V} .pn-aging-strip .pn-intel-cell span{display:flex;align-items:center;gap:8px;font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${V} .pn-aging-strip .pn-intel-cell span:before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.22)}
    ${V} .pn-aging-strip .pn-age-fresh span:before{background:var(--ws-ok)}
    ${V} .pn-aging-strip .pn-age-watch span:before{background:var(--ws-warn)}
    ${V} .pn-aging-strip .pn-age-stale span:before{background:var(--ws-orange)}
    ${V} .pn-aging-strip .pn-age-dead span:before{background:var(--ws-bad)}
    ${V} .pn-aging-strip .pn-intel-cell b{font:600 24px/1.1 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${V} .pn-aging-strip .pn-intel-cell b.pn-money-neg{color:var(--ws-bad)!important}

    /* ---------- toolbar ---------- */
    ${V} .search-bar{display:flex!important;flex-wrap:wrap;align-items:center;gap:10px!important;margin:0 auto 14px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important}
    ${V} .search-bar input[type=text],${V} .search-bar select{min-height:38px;padding:0 12px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background-color:var(--ws-field)!important;box-shadow:none!important;
      font:400 14px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-text)!important;color-scheme:dark}
    ${V} .search-bar input[type=text]{flex:1 1 260px;max-width:340px}
    ${V} .search-bar input::placeholder{color:#7d7589}
    ${V} .search-bar input:focus-visible,${V} .search-bar select:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${V} .search-bar select option{background:#1b1623;color:#f4f0f8;text-transform:none}
    ${V} .pn-inventory-counts{display:flex!important;align-items:center;gap:6px!important;margin-left:8px}
    ${V} .search-bar .search-bar-cta{min-height:38px!important;padding:0 18px!important;border:1px solid #ff2349!important;border-radius:6px!important;background:#e11d3f!important;box-shadow:none!important;clip-path:none!important;
      font:600 13px/1 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:#fff!important}
    ${V} .search-bar .search-bar-cta:hover{background:#f12a4c!important;border-color:#ff5f79!important}

    /* ---------- card + table ---------- */
    ${V} .panel{position:relative;overflow:hidden;clip-path:none!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important}
    ${V} .panel:before,${V} .panel:after{content:none!important;display:none!important}
    ${V} .table-scroll{overflow-x:auto}
    ${V} table{width:100%;border-collapse:collapse!important;border-spacing:0!important;background:none!important;font-family:${SANS}}
    ${V} thead th{padding:11px 14px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important;
      font:500 12px/1.3 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important;white-space:nowrap}
    ${V} thead th.num,${V} tbody td.num{text-align:right}
    ${V} tbody tr{background:none!important;transition:background-color .15s ease}
    ${V} tbody td{padding:12px 14px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:transparent!important;vertical-align:middle;
      font:400 14px/1.4 ${SANS}!important;letter-spacing:0!important;color:var(--ws-dim);box-shadow:none!important}
    ${V} tbody td.num,${V} tbody td.mono{font-family:${SANS}!important;font-weight:500!important;font-size:13.5px!important;font-variant-numeric:tabular-nums;letter-spacing:0!important}
    ${V} tbody td.mono{color:var(--ws-dim)}
    ${V} tbody td.num{white-space:nowrap}
    ${V} tbody td.num[style*="--green"]{color:var(--ws-ok)!important}
    ${V} tbody td.num[style*="--red"]{color:var(--ws-bad)!important}
    ${V} tbody td.num[style*="--amber"]{color:var(--ws-mute)!important}
    ${V} tbody td.num[data-bw-age="watch"]{color:var(--ws-warn)!important}
    ${V} tbody td.num[data-bw-age="stale"]{color:var(--ws-orange)!important}
    ${V} tbody td.num[data-bw-age="dead"]{color:var(--ws-bad)!important}
    ${V} tbody tr.clickable:hover{background:rgba(255,255,255,.03)!important;cursor:pointer}
    ${V} tbody .kind-tag{display:block;margin-top:2px;padding:0!important;border:0!important;background:none!important;font:400 12px/1.4 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${V} .pn-part-name{font-family:${SANS}!important;font-weight:600!important;font-size:14px!important;letter-spacing:0!important;text-shadow:none!important;filter:saturate(.9)}

    /* group header rows */
    ${V} tbody.pn-inv-group tr.pn-inv-group-head td{padding:9px 14px!important;border-top:1px solid var(--ws-line)!important;border-bottom:1px solid var(--ws-line)!important;background:rgba(255,255,255,.035)!important}
    ${V} tbody.pn-inv-group:first-of-type tr.pn-inv-group-head td{border-top-color:transparent!important}
    ${V} .pn-inv-group-head-inner{display:flex;align-items:center;gap:10px;min-width:0}
    ${V} .pn-inv-group-toggle{display:inline-grid;place-items:center;width:26px;height:26px;padding:0!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:transparent!important;
      clip-path:none!important;box-shadow:none!important;font:400 12px/1 ${SANS}!important;color:var(--ws-dim)!important;cursor:pointer}
    ${V} .pn-inv-group-toggle:hover{background:rgba(255,255,255,.06)!important;color:var(--ws-text)!important}
    ${V} .pn-inv-group-count{font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${V} .pn-inv-group-val{margin-left:auto;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:2px 14px;font:500 12.5px/1.4 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;font-variant-numeric:tabular-nums;color:var(--ws-dim)!important}
    ${V} .pn-inv-group-sub{font:400 12.5px/1.4 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}

    /* ---------- pills ---------- */
    ${V} .chip{display:inline-flex;align-items:center;gap:5px;padding:2px 9px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;
      clip-path:none!important;box-shadow:none!important;color:var(--ws-dim)!important;font:500 11.5px/1.5 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;white-space:nowrap;text-shadow:none!important}
    ${V} .chip b{font:600 11.5px ${SANS}!important;color:var(--ws-text)!important;font-variant-numeric:tabular-nums}
    ${V} .chip-green,${V} .chip-green-outline{border-color:rgba(62,207,126,.35)!important;background:rgba(62,207,126,.09)!important;color:#58d890!important}
    ${V} .chip-red,${V} .chip-red-outline{border-color:rgba(255,107,107,.4)!important;background:rgba(255,107,107,.09)!important;color:#ff8585!important}
    ${V} .chip-amber,${V} .chip-amber-outline{border-color:rgba(242,201,76,.35)!important;background:rgba(242,201,76,.08)!important;color:#f2c94c!important}
    ${V} .chip-blue,${V} .chip-blue-outline{border-color:rgba(90,200,242,.35)!important;background:rgba(90,200,242,.09)!important;color:#7fd6f6!important}
    ${V} .chip-muted{color:var(--ws-dim)!important}
    ${V} .pn-cat-chip{min-width:0;padding:2px 10px!important;font-weight:600!important;filter:saturate(.8) brightness(.97);
      border-color:color-mix(in srgb,currentColor 38%,transparent)!important;background:color-mix(in srgb,currentColor 11%,transparent)!important}

    ${V} .btn{font-family:${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;clip-path:none!important;border-radius:6px!important}
    ${V} .btn-sm{min-height:28px;padding:0 10px!important;border:1px solid transparent!important;background:transparent!important;box-shadow:none!important;font-size:12.5px!important;font-weight:500!important;color:var(--ws-mute)!important}
    ${V} .btn-sm:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.14)!important;color:var(--ws-text)!important}
    ${V} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    ${V} .empty-row td,${V} .hint{color:var(--ws-mute)!important;font:400 14px/1.5 ${SANS}!important;text-align:center}

    @media (max-width:1100px){${V} .pn-aging-strip{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media (max-width:760px){${V}{padding-inline:12px!important}${V} .pn-aging-strip{grid-template-columns:repeat(2,minmax(0,1fr))}${V} .search-bar input[type=text]{max-width:none;flex-basis:100%}${V} .search-bar .search-bar-cta{width:100%}${V} .pn-inventory-counts{margin-left:0}}
    @media (prefers-reduced-motion:reduce){${V} *{transition:none!important}}
  `;
  try {
    if (typeof CATEGORY_META !== "undefined") {
      style.textContent += Object.keys(CATEGORY_META).map(k => {
        const c = CATEGORY_META[k] && CATEGORY_META[k][0];
        return /^#[0-9a-f]{3,8}$/i.test(c || "") ? V + " .chip.pn-cat-chip.pn-cat-" + String(k).replace(/[^A-Za-z0-9_-]/g, "") + "{color:" + c + "!important}" : "";
      }).join("\n");
    }
  } catch (_e) {}
  document.head.appendChild(style);

  // ---- sentence case (only for labels that are shouting or Title Case; user-typed names are not touched)
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "HDD", "NVME", "RGB", "RSD", "EUR", "USD", "PC", "ATX", "OEM"]);
  function sentence(text){
    const m = String(text).match(/^(\s*[^A-Za-z0-9]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return text;
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    if (!alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.]*$/.test(w) || /^[0-9]/.test(w))) return text;
    let first = true;
    const res = words.map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      if (KEEP.has(w.toUpperCase().replace(/[^A-Z]/g, ""))) { first = false; return w.toUpperCase(); }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  function retitleText(el){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType === 3 && n.nodeValue.trim()) { const s = sentence(n.nodeValue); if (s !== n.nodeValue) n.nodeValue = s; }
    });
  }

  function restyle(html){
    if (html.indexOf('data-filter="inventory.q"') < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const frag = tpl.content;
    const root = frag.querySelector(".content");
    if (!root) return html;
    root.setAttribute("data-bw-pv", "1");
    const top = frag.querySelector(".topbar");
    if (top) top.setAttribute("data-bw-pv-top", "1");

    if (top) top.querySelectorAll(".sub").forEach(retitleText);
    root.querySelectorAll(".pn-section-kicker, .pn-intel-cell span, thead th, .chip, .btn, .pn-cat-chip, .pn-inv-group-count, .pn-inv-group-val, .pn-inv-group-sub, select option").forEach(retitleText);

    // Source column: first text of the cell is the source label ("OTHER"), the rest is the user's own note.
    const heads = Array.from(root.querySelectorAll("thead th")).map(t => t.textContent.trim().toLowerCase());
    const srcIdx = heads.indexOf("source");
    if (srcIdx >= 0) root.querySelectorAll("tbody tr.clickable").forEach(tr => { retitleText(tr.children[srcIdx]); });

    // Days held: same age bands as the aging tiles.
    const heldIdx = heads.indexOf("held");
    if (heldIdx >= 0) root.querySelectorAll("tbody tr.clickable").forEach(tr => {
      const td = tr.children[heldIdx]; const d = td && parseInt(td.textContent, 10);
      if (!isFinite(d)) return;
      td.setAttribute("data-bw-age", d > 90 ? "dead" : d > 60 ? "stale" : d > 30 ? "watch" : "fresh");
    });
    return tpl.innerHTML;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return restyle(html); } catch (_e) { return html; }
  };
  route.__pnPartsVaultWorkspaceV1 = true;
})();

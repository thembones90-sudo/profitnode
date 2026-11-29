"use strict";

/* BLOODWORKS workspace lists v1 — the projects list (ALL RIGS) and a rig's variant archive,
 * brought to the same look as the assembly workspace (bloodworks_workspace_v1.js).
 *
 * Final layer. Display only: it never changes data, handlers or hooks. It
 *  - restyles the two views with the workspace's small token set (solid ground, soft cards, sans type),
 *  - sets labels, headers, buttons and chips in sentence case instead of letter-spaced capitals,
 *  - turns the "Saved." notice into a quiet one-line status,
 *  - shows only the slots that hold something in the compare table, and marks rows that differ.
 * User-typed names (rig, variant and part names) are left exactly as written.
 */
(function installBloodworksWorkspaceListsV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route || route.__pnBloodworksWorkspaceListsV1) return;

  const L = '.pn-rig-cmd.content[data-bw-wl][data-rig-view]';
  const TOP = ':is(.pn-rig-cmd-top[data-rig-view="list"],.pn-rig-cmd-top[data-rig-view="family"])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const style = document.createElement("style");
  style.id = "pn-bloodworks-workspace-lists-v1";
  style.textContent = `
    ${L}{
      --ws-card:#181320;--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-accent-hi:#ff5f79;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff5252;--ws-info:#5ac8f2;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${L}>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} .pn-bw-crumb{display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}
    ${TOP} .topbar-actions{gap:8px!important}
    ${TOP} .topbar-actions .btn{min-height:36px!important;padding:0 16px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:6px!important;background:transparent!important;box-shadow:none!important;
      font:500 13px/1 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:#e9e3ef!important;clip-path:none!important;transform:none!important;transition:background .15s,border-color .15s}
    ${TOP} .topbar-actions .btn:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important}
    ${TOP} .topbar-actions .btn-primary{border-color:#ff2349!important;background:#e11d3f!important;color:#fff!important;font-weight:600!important}
    ${TOP} .topbar-actions .btn-primary:hover{background:#f12a4c!important;border-color:#ff5f79!important}
    ${TOP} .topbar-actions .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    /* ---------- cards ---------- */
    ${L} .panel{position:relative;overflow:hidden;clip-path:none!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important}
    ${L} .panel:before,${L} .panel:after{content:none!important;display:none!important}
    ${L} .panel-head{display:flex;align-items:center;min-height:0!important;padding:14px 18px!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important}
    ${L} .panel-head h2{margin:0!important;font:600 15px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${L} .panel-head h2:before{content:none!important;display:none!important}
    ${L} .panel-body{padding:0!important;background:transparent!important}
    ${L} .table-scroll{overflow-x:auto}

    /* ---------- tables ---------- */
    ${L} table{width:100%;border-collapse:collapse!important;border-spacing:0!important;background:none!important;font-family:${SANS}}
    ${L} thead th{padding:11px 16px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important;
      font:500 12px/1.3 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important;white-space:nowrap}
    ${L} thead th.num,${L} tbody td.num{text-align:right}
    ${L} tbody tr{background:none!important;transition:background-color .15s ease}
    ${L} tbody td{padding:14px 16px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:transparent!important;vertical-align:middle;
      font:400 14px/1.35 ${SANS}!important;color:var(--ws-text);box-shadow:none!important}
    ${L} tbody tr:first-child td{border-top-color:transparent!important}
    ${L} tbody td:first-child{border-left:0!important}
    ${L} tbody td b{font:600 15px/1.25 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;color:var(--ws-text)}
    ${L} tbody td.num,${L} tbody td.mono{font-family:${SANS}!important;font-weight:500!important;font-size:14px!important;font-variant-numeric:tabular-nums;letter-spacing:0!important}
    ${L} tbody td.mono{color:var(--ws-dim)}
    ${L} tbody td.num[style*="--green"]{color:var(--ws-ok)!important}
    ${L} tbody tr.clickable:hover,${L} tbody tr.pn-variant-row:hover{background:rgba(255,255,255,.03)!important;cursor:pointer}
    ${L} tbody tr.pn-variant-row td:first-child{box-shadow:inset 3px 0 0 transparent!important}
    ${L} tbody tr.pn-variant-row.is-active td:first-child{box-shadow:inset 3px 0 0 var(--ws-info)!important}
    ${L} tbody tr.pn-variant-row.is-recommended td:first-child{box-shadow:inset 3px 0 0 var(--ws-ok)!important}
    ${L} .empty-row td{padding:36px 16px!important;text-align:center;color:var(--ws-mute)!important;font-size:14px!important}
    ${L} input[type=checkbox]{width:16px;height:16px;accent-color:#e11d3f;cursor:pointer}
    ${L} .row-actions{text-align:right;white-space:nowrap}
    ${L} .row-actions .btn+.btn{margin-left:6px}

    /* ---------- pills ---------- */
    ${L} .pn-rank-chip,${L} .pn-var-read,${L} .chip{display:inline-flex;align-items:center;padding:2px 9px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;
      background:rgba(255,255,255,.035)!important;clip-path:none!important;color:var(--ws-dim)!important;font:500 11.5px/1.5 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;white-space:nowrap}
    ${L} .pn-rank-chip.is-active{border-color:rgba(90,200,242,.35)!important;background:rgba(90,200,242,.09)!important;color:#7fd6f6!important}
    ${L} .pn-rank-chip.is-margin,${L} .pn-rank-chip.is-cheapest{border-color:rgba(62,207,126,.35)!important;background:rgba(62,207,126,.09)!important;color:#58d890!important}
    ${L} .pn-rank-chip.is-fastest{border-color:rgba(178,132,255,.35)!important;background:rgba(178,132,255,.09)!important;color:#c5a6ff!important}
    ${L} .pn-var-read.is-ready{border-color:rgba(62,207,126,.35)!important;background:rgba(62,207,126,.09)!important;color:#58d890!important}
    ${L} .pn-var-read.is-review,${L} .pn-var-read.is-verify{border-color:rgba(242,201,76,.35)!important;background:rgba(242,201,76,.08)!important;color:#f2c94c!important}
    ${L} .pn-var-read.is-hold{border-color:rgba(255,82,82,.4)!important;background:rgba(255,82,82,.09)!important;color:#ff7b7b!important}
    ${L} .pn-var-read.is-closed{color:var(--ws-mute)!important}
    ${L} .pn-variant-badges{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
    ${L} td .chip+.pn-var-read,${L} td .chip+.chip{margin-left:6px}

    /* ---------- recommendation banner ---------- */
    ${L} .pn-family-rec{position:relative;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-bottom:16px!important;padding:13px 18px 13px 40px!important;
      border:1px solid var(--ws-line)!important;border-radius:8px!important;clip-path:none!important;background:var(--ws-card)!important;box-shadow:none!important;font:400 13.5px/1.45 ${SANS}!important;color:var(--ws-mute)}
    ${L} .pn-family-rec:before{content:"";position:absolute;left:18px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--ws-warn)}
    ${L} .pn-family-rec.is-ready:before{background:var(--ws-ok)}
    ${L} .pn-family-rec.is-ready,${L} .pn-family-rec.is-none{border-left-width:1px!important}
    ${L} .pn-family-rec-label{font:600 13.5px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${L} .pn-family-rec b{font:600 14px/1.3 ${SANS}!important;letter-spacing:0!important;color:var(--ws-text)}
    ${L} .pn-family-rec>span.mono,${L} .pn-family-rec-mini{font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${L} .pn-family-rec .pn-rec-chip{margin-left:auto;padding:2px 10px;border:1px solid rgba(62,207,126,.35);border-radius:999px;background:rgba(62,207,126,.09);color:#58d890;font:500 11.5px/1.5 ${SANS};letter-spacing:.01em}
    ${L} .pn-rec-dot{color:var(--ws-ok)}

    /* ---------- notice ---------- */
    ${L} .bw-notice{display:flex;align-items:center;gap:10px;margin-bottom:12px!important;padding:10px 16px;border:1px solid var(--ws-line);border-radius:8px;background:var(--ws-card);font:400 13.5px/1.4 ${SANS};color:var(--ws-dim)}
    ${L} .bw-notice:before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--ws-ok)}
    ${L} .bw-notice[data-tone="err"]{border-color:rgba(255,82,82,.35);color:#ffb3b3}
    ${L} .bw-notice[data-tone="err"]:before{background:var(--ws-bad)}

    /* ---------- compare ---------- */
    ${L} .pn-variant-col{min-width:150px}
    ${L} thead th.pn-variant-col{color:var(--ws-text)!important;font-weight:600!important;font-size:13px!important}
    ${L} tbody td.pn-variant-col.is-recommended,${L} thead th.pn-variant-col.is-recommended{box-shadow:none!important}
    ${L} tr.bw-diff td{background:rgba(242,201,76,.045)!important}
    ${L} tr.bw-diff td:first-child{box-shadow:inset 3px 0 0 rgba(242,201,76,.55)!important}
    ${L} .rig-empty-slot{color:#6d6578!important;font:400 14px ${SANS}!important;letter-spacing:0!important;text-transform:none!important}
    ${L} .rig-empty-slot{display:inline;padding:0!important;border:0!important;background:none!important;border-radius:0!important;min-height:0!important;box-shadow:none!important}
    ${L} .rig-empty-slot:before,${L} .rig-empty-slot:after{content:none!important}
    ${L} .bw-cmp-note{display:flex;flex-wrap:wrap;gap:6px 18px;padding:11px 18px;border-top:1px solid var(--ws-line);font:400 12.5px/1.4 ${SANS};color:var(--ws-mute)}
    ${L} .bw-cmp-note i{display:inline-block;width:9px;height:9px;margin-right:6px;border-radius:2px;background:rgba(242,201,76,.55);vertical-align:-1px}
    ${L} .panel-body>.hint{margin:0!important;padding:16px 18px!important;font:400 13.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important;letter-spacing:0!important}
    ${L} .hbar-track{position:relative;height:6px!important;background:#0c0911!important;border:0!important;border-radius:3px;overflow:hidden}
    ${L} .hbar-zero{background:rgba(255,255,255,.2)}
    ${L} .hbar-fill{box-shadow:none!important}

    /* ---------- how it works ---------- */
    ${L} .pn-rig-how{margin-top:16px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;clip-path:none!important;box-shadow:none!important;overflow:hidden}
    ${L} .pn-rig-how>summary{padding:13px 18px!important;border:0!important;background:transparent!important;cursor:pointer;font:500 13.5px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-dim)!important}
    ${L} .pn-rig-how>summary:hover{color:var(--ws-text)!important}
    ${L} .pn-rig-how[open]>summary{border-bottom:1px solid var(--ws-line)!important}
    ${L} .info-note{clip-path:none!important;margin:0;padding:14px 18px!important;border:0!important;border-radius:0!important;background:transparent!important;font:400 13.5px/1.65 ${SANS}!important;color:var(--ws-mute)!important;max-width:78ch}
    ${L} .info-note b{font:600 13.5px ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}

    ${L} .btn{font-family:${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;clip-path:none!important;border-radius:6px!important}
    ${L} .btn-sm{min-height:30px;padding:0 12px!important;border:1px solid rgba(255,255,255,.14)!important;background:transparent!important;box-shadow:none!important;font-size:12.5px!important;font-weight:500!important;color:#e9e3ef!important}
    ${L} .btn-sm:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important}
    ${L} .btn-sm.btn-ghost{border-color:transparent!important;color:var(--ws-mute)!important}
    ${L} .btn-sm.btn-ghost:hover{color:var(--ws-text)!important;background:rgba(255,255,255,.05)!important}
    ${L} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    @media (max-width:1000px){${L} tbody td{padding:12px 12px!important}${L} thead th{padding:10px 12px!important}}
    @media (max-width:760px){${L}{padding-inline:12px!important}${L} .pn-family-rec .pn-rec-chip{margin-left:0}}
    @media (prefers-reduced-motion:reduce){${L} *{transition:none!important}}
  `;
  document.head.appendChild(style);

  // ---- text helpers
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "NVME", "RGB", "RSD", "EUR", "USD"]);
  function sentence(text){
    const m = String(text).match(/^(\s*[^A-Za-z0-9]*)(.*?)(\s*)$/s);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return text;
    // Only retitle labels that are shouting (all caps) or Title Case; leave mixed/sentence text alone.
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    const titled = alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.]*$/.test(w) || /^[0-9]/.test(w));
    if (!titled) return text;
    const out = words.map((w, i) => KEEP.has(w.toUpperCase()) ? w.toUpperCase() : w.toLowerCase());
    let first = true;
    const res = out.map(w => { if (first && /[a-z]/i.test(w) && !KEEP.has(w.toUpperCase())) { first = false; return w.charAt(0).toUpperCase() + w.slice(1); } if (/[a-z]/i.test(w)) first = false; return w; }).join("");
    return lead + res + tail;
  }
  function retitle(el){
    if (!el || el.children.length) return;
    const t = el.textContent;
    if (!t.trim()) return;
    const s = sentence(t);
    if (s !== t) el.textContent = s;
  }

  function restyle(html){
    const m = html.match(/data-rig-view="(list|family)"/);
    if (!m) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content.querySelector('.pn-rig-cmd[data-rig-view="' + m[1] + '"]');
    if (!root) return html;
    root.setAttribute("data-bw-wl", "1");
    const scope = tpl.content;

    // Labels, headers, buttons, pills: sentence case. Rig / variant / part names stay as typed.
    scope.querySelectorAll('.pn-rig-cmd-top .btn, .pn-rig-cmd-top .sub').forEach(retitle);
    root.querySelectorAll('thead th, .btn, .chip, .pn-rank-chip, .pn-var-read, .pn-family-rec-label, .pn-rec-chip, summary, .panel-head h2, .info-note b').forEach(retitle);

    // "Saved." and friends: a quiet one-line status instead of a monospace colour block.
    root.querySelectorAll(':scope > div[style*="--green-wash"], :scope > div[style*="--red-wash"]').forEach(n => {
      const ok = /--green-wash/.test(n.getAttribute("style") || "");
      n.removeAttribute("style");
      n.className = "bw-notice";
      n.setAttribute("data-tone", ok ? "ok" : "err");
      n.setAttribute("role", ok ? "status" : "alert");
    });

    // Compare: only slots that hold something in at least one variant; rows that differ are marked.
    root.querySelectorAll("table").forEach(tb => {
      if (!tb.querySelector("th.pn-variant-col")) return;
      let hidden = 0, differing = 0;
      tb.querySelectorAll("tbody tr").forEach(tr => {
        const cells = Array.from(tr.querySelectorAll("td.pn-variant-col"));
        if (!cells.length) return;
        const empties = cells.filter(td => td.querySelector(".rig-empty-slot"));
        const labelCell = tr.querySelector("td:first-child");
        if (labelCell && labelCell.classList.contains("mono")) { labelCell.classList.remove("mono"); retitle(labelCell); }
        const diff = cells.some(td => /--amber/.test(td.getAttribute("style") || ""));
        cells.forEach(td => { td.setAttribute("style", (td.getAttribute("style") || "").replace(/color:\s*var\(--amber\);?/g, "")); });
        if (empties.length === cells.length) { tr.hidden = true; hidden++; return; }
        empties.forEach(td => { const e = td.querySelector(".rig-empty-slot"); e.textContent = "—"; });
        if (diff) { tr.classList.add("bw-diff"); differing++; }
      });
      const wrap = tb.closest(".table-scroll") || tb;
      if (hidden || differing) {
        const note = document.createElement("div");
        note.className = "bw-cmp-note";
        note.innerHTML = (differing ? '<span><i></i>Highlighted rows differ between variants</span>' : "") + (hidden ? "<span>" + hidden + " empty slot" + (hidden === 1 ? "" : "s") + " not shown</span>" : "");
        wrap.insertAdjacentElement("afterend", note);
      }
    });

    return tpl.innerHTML;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return restyle(html); } catch (_e) { return html; }
  };
  route.__pnBloodworksWorkspaceListsV1 = true;
})();

/* Success notices ("Saved.") are confirmations, not state: show for a few seconds, fade, then clear.
   Errors stay until dismissed. The notice is removed in place; nothing re-renders, so typing is never interrupted. */
(function installRigNoticeAutoDismiss(){
  if (typeof renderRigNotice !== "function" || renderRigNotice.__pnAutoDismiss) return;
  const SHOW_MS = 3000, FADE_MS = 400;
  const base = renderRigNotice;
  renderRigNotice = function(){
    const n = typeof state !== "undefined" ? state.rigNotice : null;
    if (n && n.tone === "ok" && !n.__pnTimer){
      Object.defineProperty(n, "__pnTimer", {value: setTimeout(function(){
        if (state.rigNotice !== n) return;
        state.rigNotice = null;
        document.querySelectorAll(".pn-rig-notice, .bw-notice[data-tone='ok']").forEach(function(el){
          el.style.transition = "opacity " + FADE_MS + "ms ease";
          el.style.opacity = "0";
          setTimeout(function(){ if (el.parentNode) el.parentNode.removeChild(el); }, FADE_MS);
        });
      }, SHOW_MS), enumerable: false});
    }
    return base.apply(this, arguments);
  };
  renderRigNotice.__pnAutoDismiss = true;
})();

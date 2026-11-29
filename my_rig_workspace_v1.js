"use strict";

/* MY RIG workspace v1 — the personal-machine page in the same calm style as BLOODWORKS,
 * PARTS VAULT, COMMAND, WAR CHEST and ROAD TO.
 *
 * Final layer for the "myrig" route. Display only: no data, handlers or hooks change
 * (every data-myrig-* attribute stays exactly as rendered). It
 *  - puts the page on a solid dark ground (the circuit-board photo stays as a faint hint),
 *  - sets labels, pills and buttons in sentence case (model names, specs and your own notes keep their wording),
 *  - turns the loud rarity boxes into quiet pills and lets the card's left edge carry the rarity colour,
 *  - keeps the rig hero in view while the part columns scroll, with a larger, uncluttered radar,
 *  - gives each folded section a live status line (verdict, quests, upgrades, notes),
 *  - adds a gentle entrance when the page opens (skipped for reduced motion).
 */
(function installMyRigWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "myrig");
  if (!route || route.__pnMyRigWorkspaceV1) return;
  route.__pnMyRigWorkspaceV1 = true;

  const R = '.content[data-bw-mr]';
  const TOP = '.topbar:has(+ .content[data-bw-mr])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  // ---------- sentence-case helpers (only fully-capitalised words are touched) ----------
  const KEEP = new Set(["CPU","GPU","RAM","PSU","SSD","HDD","RGB","USB","PC","AIO","RAID","PCIE","ECC","OS","BIOS","XMP","EXPO","AMD","NVIDIA","INTEL","RTX","GTX","RX","DDR4","DDR5","NVME","SATA","ATX","AM4","AM5","LGA","FPS","TDP","LED","DPI","HZ","MS","TB","GB","MB","OK","ID"]);
  const PROPER = {BLOODWORKS:"Bloodworks", PROFITNODE:"ProfitNode", NVME:"NVMe", PCIE:"PCIe"};
  function sentence(text){
    const s = String(text == null ? "" : text);
    if (!/[A-Z]{3,}/.test(s)) return s;
    let first = true;
    return s.replace(/[A-Za-z0-9][A-Za-z0-9'’]*/g, w => {
      const up = w.toUpperCase();
      let out;
      if (w !== up || w.length < 2) out = w;                       // mixed-case words are left alone
      else if (PROPER[up]) out = PROPER[up];
      else if (KEEP.has(up) || /\d/.test(w)) out = w;
      else out = w.toLowerCase();
      if (first && /^[a-z]/.test(out)) out = out.charAt(0).toUpperCase() + out.slice(1);
      first = false;
      return out;
    });
  }
  function retitle(el){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) n.nodeValue = sentence(n.nodeValue);
      else if (n.nodeType === 1 && !/^(svg|input|select|textarea)$/i.test(n.nodeName)) retitle(n);
    });
  }
  const LABEL_SEL = [
    ".panel-head h2", ".pn-myrig-counter span", ".pn-myrig-counter em", ".pn-myrig-slot-label", ".pn-myrig-slot-tier", ".pn-myrig-slot-empty",
    ".pn-myrig-edit-hint", ".pn-myrig-stack-sum", ".pn-myrig-eyebrow", ".pn-myrig-tierlabel", ".pn-myrig-badges .chip", ".pn-myrig-radar-heading",
    ".pn-myrig-meta-item", ".pn-myrig-cleanup-group-label span", ".pn-myrig-acc-titles b", ".pn-myrig-acc-titles em", ".pn-myrig-acc-toolbar .btn",
    ".pn-myrig-hist-change span", ".pn-myrig-hist-old", ".pn-myrig-compat-verdict .chip", ".pn-myrig-hero .chip", ".pn-myrig-hero .btn",
    ".pn-myrig-plan .btn", ".hint", "label", ".pn-myrig-edit .field>span", ".pn-myrig-edit .btn:not([data-myrig-catalog-pick])", ".pn-myrig-edit .panel-head h2",
    ".pn-myrig-fgrid>div:not(.myrig-catalog-results)", ".pn-myrig-form .btn", ".pn-myrig-notice", ".pn-myrig-health-row .chip", ".pn-myrig-plan .chip"
  ].join(",");

  const TIER_RE = /pn-tier-(poor|common|uncommon|rare|epic|legendary|artifact)/;

  function statusFor(acc, key){
    const q = s => acc.querySelectorAll(s).length;
    if (key === "compat"){
      const verdict = acc.querySelector(".pn-myrig-compat-verdict");
      const note = acc.querySelector(".pn-myrig-compat-note");
      const chip = acc.querySelector(".pn-myrig-compat-verdict .chip");
      const raw = chip ? sentence(chip.textContent.replace(/^[^:]*:\s*/, "")) : "";
      const word = raw.charAt(0).toUpperCase() + raw.slice(1);
      const rest = note ? sentence(note.textContent.trim().replace(/\.\s*·/g, " ·").replace(/\.$/, "")) : "";
      const tone = verdict && verdict.classList.contains("is-pass") ? "ok" : verdict ? "warn" : "none";
      return {tone, text:[word, rest].filter(Boolean).join(" · ") || "Run the Bloodworks build check"};
    }
    if (key === "plans"){ const n = q(".pn-myrig-plan"); return {tone:n ? "info" : "none", text:n ? n + (n === 1 ? " quest aimed at this rig" : " quests aimed at this rig") : "No quests aimed at this rig yet"}; }
    if (key === "history"){
      const n = q(".pn-myrig-hist-row"), last = acc.querySelector(".pn-myrig-hist-date");
      return {tone:n ? "info" : "none", text:n ? n + (n === 1 ? " upgrade" : " upgrades") + " on record" + (last ? " · latest " + last.textContent.trim() : "") : "Nothing logged yet"};
    }
    if (key === "health"){ const n = q(".pn-myrig-health-row"); return {tone:n ? "info" : "none", text:n ? n + (n === 1 ? " note" : " notes") + " on record" : "No notes yet"}; }
    return null;
  }

  const prevRender = route.render;
  let entering = false;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      const root = tpl.content.querySelector(".content");
      if (!root) return html;
      root.setAttribute("data-bw-mr", "1");
      if (entering) root.setAttribute("data-mr-enter", "1");
      tpl.content.querySelectorAll(LABEL_SEL).forEach(retitle);
      // static option and group labels (e.g. "MOUSE — MANUAL / CUSTOM"): only when the whole label is capitalised, so vault part names stay as they are
      tpl.content.querySelectorAll(".pn-myrig-edit option").forEach(o => { const t = o.textContent; if (t === t.toUpperCase() && /[A-Z]{3}/.test(t)) o.textContent = sentence(t); });
      tpl.content.querySelectorAll(".pn-myrig-edit optgroup").forEach(g => { g.setAttribute("label", sentence(g.getAttribute("label"))); });
      tpl.content.querySelectorAll(".pn-myrig-slot").forEach(slot => {
        const m = (slot.innerHTML.match(TIER_RE) || [])[1];
        if (m) slot.setAttribute("data-tier", m);
        if (slot.classList.contains("is-empty")) slot.setAttribute("aria-label", "Add " + (slot.getAttribute("title") || "").replace(/^Add\s+/i, ""));
      });
      const hero = tpl.content.querySelector(".pn-myrig-hero");
      if (hero){ const m = (hero.className.match(TIER_RE) || [])[1]; if (m) hero.setAttribute("data-tier", m); }
      tpl.content.querySelectorAll(".pn-myrig-acc").forEach(acc => {
        const key = acc.getAttribute("data-myrig-acc");
        const st = statusFor(acc, key);
        const em = acc.querySelector(".pn-myrig-acc-titles em");
        if (st && em){ em.textContent = st.text; acc.setAttribute("data-status", st.tone); }
      });
      return tpl.innerHTML;
    } catch (_e) { return html; }
  };

  // The entrance plays only when the page is opened, not on every re-render (opening a fold, editing a part).
  if (typeof render === "function" && !render.__pnMyRigMotion){
    const baseRender = render;
    let prevRoute = null;
    render = function(){
      entering = state.route === "myrig" && prevRoute !== "myrig";
      const out = baseRender.apply(this, arguments);
      prevRoute = state.route;
      if (entering){
        setTimeout(() => { const el = document.querySelector(R); if (el) el.removeAttribute("data-mr-enter"); }, 1500);
        entering = false;
      }
      return out;
    };
    render.__pnMyRigMotion = true;
  }

  const style = document.createElement("style");
  style.id = "pn-my-rig-workspace-v1";
  style.textContent = `
    ${R}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;--ws-accent:#ff2349;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);
      background:rgba(16,12,22,.95)!important;color:var(--ws-text);font-family:${SANS}}
    ${R}>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important;box-sizing:border-box}
    ${R}>.pn-myrig-acc{margin-top:12px!important}
    ${R} *{font-family:${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;text-shadow:none!important}
    ${R} svg text{font-family:${SANS}!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before,${TOP} h1:after{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}

    /* ---------- loadout card ---------- */
    ${R}>.panel{border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;filter:none!important;overflow:visible!important}
    ${R}>.panel>.panel-head{display:flex!important;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px!important;border-bottom:1px solid var(--ws-line)!important;background:none!important}
    ${R}>.panel>.panel-head h2{margin:0!important;font:600 15px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-myrig-counter{display:inline-flex;align-items:center;gap:8px;font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-myrig-counter b{font-weight:600;font-size:13px!important;color:var(--ws-text)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-myrig-counter span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-counter em{font-style:normal!important;padding:1px 10px!important;border:1px solid rgba(62,207,126,.4);border-radius:999px;background:rgba(62,207,126,.09);color:var(--ws-ok)!important;font-weight:500;font-size:12px}
    ${R}>.panel>.panel-body{padding:16px 20px 20px!important;background:none!important;overflow:visible!important}
    ${R} .pn-myrig-screen{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(320px,1.2fr) minmax(0,1fr)!important;gap:16px!important;align-items:start}
    ${R} .pn-myrig-col{display:flex;flex-direction:column;gap:12px;min-width:0}
    ${R} .pn-myrig-col-center{position:sticky;top:16px;align-self:start}

    /* ---------- part cards ---------- */
    ${R} .pn-myrig-slot{--t:rgba(255,255,255,.14);--myrig-acc:#7c8494;position:relative;display:flex;flex-direction:column;gap:2px;width:100%;min-height:0!important;margin:0!important;
      padding:14px 16px 14px 18px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.028)!important;
      box-shadow:inset 3px 0 0 var(--t)!important;clip-path:none!important;filter:none!important;text-align:left;cursor:pointer;color:var(--ws-text);
      transition:border-color .18s ease,background .18s ease,transform .18s ease}
    ${R} .pn-myrig-slot:hover{border-color:var(--ws-line-2)!important;background:rgba(255,255,255,.05)!important;transform:translateY(-1px)}
    ${R} .pn-myrig-slot:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    ${R} .pn-myrig-slot[data-tier=poor]{--t:#9d9d9d}${R} .pn-myrig-slot[data-tier=common]{--t:#c9c1d2}${R} .pn-myrig-slot[data-tier=uncommon]{--t:#3ecf7e}
    ${R} .pn-myrig-slot[data-tier=rare]{--t:#4a90ff}${R} .pn-myrig-slot[data-tier=epic]{--t:#b25cff}${R} .pn-myrig-slot[data-tier=legendary]{--t:#ff9f43}${R} .pn-myrig-slot[data-tier=artifact]{--t:#e6cc80}
    ${R} .pn-myrig-slot-top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:22px}
    ${R} .pn-myrig-slot-label{display:inline-flex;align-items:center;gap:8px;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-myrig-slot-label:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--myrig-acc);flex:none}
    ${R} .pn-myrig-slot-model{margin-top:2px;font:600 15px/1.35 ${SANS}!important;color:var(--ws-text)!important;overflow-wrap:anywhere}
    ${R} .pn-myrig-slot-spec{margin-top:2px;font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-slot-meta{position:absolute;right:14px;bottom:10px;opacity:0;transition:opacity .15s ease}
    ${R} .pn-myrig-slot:hover .pn-myrig-slot-meta,${R} .pn-myrig-slot:focus-visible .pn-myrig-slot-meta{opacity:1}
    ${R} .pn-myrig-edit-hint{font:500 12px/1 ${SANS}!important;color:#ff7f95!important;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-myrig-stack{margin-top:10px;padding-top:8px;border-top:1px solid var(--ws-line);display:flex;flex-direction:column;gap:3px}
    ${R} .pn-myrig-stack-row{display:flex;justify-content:space-between;gap:10px;font:400 12.5px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-myrig-stack-row b{font-weight:500;color:var(--ws-ok)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-myrig-stack-sum{margin-top:2px;font:500 12.5px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-slot.is-empty{flex-direction:row;align-items:center;justify-content:space-between;gap:12px;border-style:dashed!important;background:transparent!important;box-shadow:none!important;min-height:64px!important}
    ${R} .pn-myrig-slot.is-empty .pn-myrig-slot-empty{flex:1;font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-plus{font:400 20px/1 ${SANS}!important;color:#ff7f95!important}
    ${R} .pn-myrig-cleanup-group-label span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;letter-spacing:0!important}
    ${R} .pn-myrig-cleanup-group-label{display:flex;align-items:center;gap:10px;margin:10px 0 0!important;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-cleanup-group-label:after{content:"";flex:1;height:1px;background:var(--ws-line)}
    ${R} .pn-myrig-cleanup-group-label:before{content:none!important}

    /* ---------- pills ---------- */
    ${R} .chip{display:inline-flex;align-items:center;width:fit-content;padding:1px 10px!important;border:1px solid color-mix(in srgb,currentColor 38%,transparent)!important;border-radius:999px!important;
      background:color-mix(in srgb,currentColor 9%,transparent)!important;font:500 12px/1.5 ${SANS}!important;clip-path:none!important;box-shadow:none!important;cursor:default}
    ${R} .pn-tier-poor{color:#9d9d9d!important}${R} .pn-tier-common{color:#c9c1d2!important}${R} .pn-tier-uncommon{color:#3ecf7e!important}
    ${R} .pn-tier-rare{color:#4a90ff!important}${R} .pn-tier-epic{color:#b25cff!important}${R} .pn-tier-legendary{color:#ff9f43!important}${R} .pn-tier-artifact{color:#e6cc80!important}
    ${R} .chip-green,${R} .chip-green-outline{color:var(--ws-ok)!important}${R} .chip-amber-outline,${R} .chip-amber{color:var(--ws-warn)!important}
    ${R} .chip-red,${R} .chip-red-outline{color:var(--ws-bad)!important}

    /* ---------- hero ---------- */
    ${R} .pn-myrig-hero{position:relative;overflow:hidden!important;padding:20px 22px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:linear-gradient(160deg,color-mix(in srgb,var(--t,#7c8494) 9%,#181320),#181320 60%)!important;box-shadow:none!important;clip-path:none!important}
    ${R} .pn-myrig-hero[data-tier=poor]{--t:#9d9d9d}${R} .pn-myrig-hero[data-tier=common]{--t:#c9c1d2}${R} .pn-myrig-hero[data-tier=uncommon]{--t:#3ecf7e}
    ${R} .pn-myrig-hero[data-tier=rare]{--t:#4a90ff}${R} .pn-myrig-hero[data-tier=epic]{--t:#b25cff}${R} .pn-myrig-hero[data-tier=legendary]{--t:#ff9f43}${R} .pn-myrig-hero[data-tier=artifact]{--t:#e6cc80}
    ${R} .pn-myrig-hero-mesh:before,${R} .pn-myrig-hero:before,${R} .pn-myrig-hero:after{content:none!important;display:none!important}
    ${R} .pn-myrig-silhouette{right:18px!important;top:18px!important;bottom:auto!important;width:56px!important;height:80px!important;opacity:.10!important;color:var(--t,#9b92a6)!important}
    ${R} .pn-myrig-hero-main{position:relative;z-index:1}
    ${R} .pn-myrig-hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
    ${R} .pn-myrig-hero-top>.chip{margin-right:62px}
    ${R} .pn-myrig-eyebrow{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-name{margin:2px 0 0!important;font:600 30px/1.15 ${SANS}!important;color:var(--ws-text)!important;overflow-wrap:anywhere}
    ${R} .pn-myrig-sub{margin-top:2px;font:400 14px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-myrig-tierline{display:flex;align-items:center;gap:10px;margin-top:16px;padding-top:14px;border-top:1px solid var(--ws-line)}
    ${R} .pn-myrig-tierlabel{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-badges{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    ${R} .pn-myrig-summary{margin-top:14px;display:flex;flex-direction:column;gap:2px}
    ${R} .pn-myrig-summary-primary{font:600 14.5px/1.4 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-myrig-summary-secondary{font:400 13.5px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-myrig-meta{display:flex;gap:14px;margin-top:6px}
    ${R} .pn-myrig-meta-item{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-radar-wrap{max-width:none!important;margin:16px auto 0!important;gap:6px;width:100%}
    ${R} .pn-myrig-radar-heading{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-radar{width:min(100%,250px)!important;height:auto!important;aspect-ratio:1;overflow:visible!important}
    ${R} .pn-myrig-radar-ring,${R} .pn-myrig-radar-spoke{stroke:rgba(255,255,255,.1)!important}
    ${R} .pn-myrig-radar-fill{fill:var(--t,#9b92a6)!important;fill-opacity:.2!important;stroke:var(--t,#9b92a6)!important;stroke-width:1.6!important}
    ${R} .pn-myrig-radar-label{fill:var(--ws-mute)!important;font:500 8.5px ${SANS}!important}
    ${R} .pn-myrig-hero .btn,${R} .pn-myrig-hero-actions .btn{margin-top:14px}

    /* ---------- folded sections ---------- */
    ${R} .pn-myrig-acc{border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:hidden;margin-bottom:0!important}
    ${R} .pn-myrig-acc-head{display:flex!important;align-items:center;gap:14px;width:100%;padding:14px 20px!important;border:0!important;background:none!important;color:var(--ws-text)!important;text-align:left;cursor:pointer;
      transition:background .15s ease}
    ${R} .pn-myrig-acc-head:hover{background:rgba(255,255,255,.03)!important}
    ${R} .pn-myrig-acc-head:focus-visible{outline:2px solid #ff5f79;outline-offset:-2px}
    ${R} .pn-myrig-acc-titles{display:flex!important;flex-wrap:wrap;align-items:baseline;gap:4px 14px;flex:1;min-width:0}
    ${R} .pn-myrig-acc-titles b{font:600 14.5px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-myrig-acc-titles em{display:inline-flex;align-items:center;gap:8px;font:400 13px/1.3 ${SANS}!important;font-style:normal!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-acc[data-status=ok] .pn-myrig-acc-titles em{color:var(--ws-ok)!important}
    ${R} .pn-myrig-acc[data-status=warn] .pn-myrig-acc-titles em{color:var(--ws-warn)!important}
    ${R} .pn-myrig-acc-titles em:before{content:"";width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.8;flex:none}
    ${R} .pn-myrig-acc[data-status=none] .pn-myrig-acc-titles em:before{opacity:.35}
    ${R} .pn-myrig-acc-caret{font-size:0!important;width:7px;height:7px;border-right:1.5px solid var(--ws-mute);border-bottom:1.5px solid var(--ws-mute);transform:rotate(-45deg);transition:transform .18s ease;flex:none;margin-right:4px}
    ${R} .pn-myrig-acc.is-open .pn-myrig-acc-caret,${R} .pn-myrig-acc-head[aria-expanded=true] .pn-myrig-acc-caret{transform:rotate(45deg)}
    ${R} .pn-myrig-acc-body{padding:4px 20px 18px!important;border-top:1px solid var(--ws-line);background:none!important}
    ${R} .pn-myrig-acc-toolbar{display:flex;gap:8px;margin:12px 0}
    ${R} .hint{font:400 13.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-myrig-compat-verdict{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:12px;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-myrig-compat-note{font:400 13.5px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-myrig-hist-row,${R} .pn-myrig-health-row,${R} .pn-myrig-plan{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;padding:11px 2px;border-top:1px solid var(--ws-line);background:none!important}
    ${R} .pn-myrig-hist-date,${R} .pn-myrig-health-date{font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-myrig-hist-change{font:400 13.5px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-myrig-hist-change b,${R} .pn-myrig-health-label,${R} .pn-myrig-plan-name{font:600 14px/1.4 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-myrig-hist-old,${R} .pn-myrig-hist-meta,${R} .pn-myrig-plan-meta{font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-plan-main{flex:1;min-width:200px}
    ${R} .pn-myrig-health-row b{font:600 14px/1.4 ${SANS}!important;color:var(--ws-ok)!important;font-variant-numeric:tabular-nums}

    /* ---------- edit forms ---------- */
    ${R} .pn-myrig-edit{border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.02)!important;box-shadow:none!important;clip-path:none!important;margin-top:16px!important}
    ${R} .pn-myrig-edit>.panel-head{padding:12px 16px!important;border-bottom:1px solid var(--ws-line)!important;background:none!important}
    ${R} .pn-myrig-edit>.panel-head h2{margin:0!important;font:600 14.5px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-myrig-edit>.panel-body{padding:14px 16px 16px!important;background:none!important}
    ${R} .pn-myrig-edit .field>span{display:block;margin-bottom:4px;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-edit .field input,${R} .pn-myrig-edit .field select{width:100%}
    ${R} .myrig-catalog-results{border:1px solid var(--ws-line)!important;background:rgba(255,255,255,.02)!important}
    ${R} .myrig-catalog-results .btn{height:auto;min-height:32px;border:0!important;border-radius:4px!important;font-weight:400!important}
    ${R} .myrig-catalog-results .btn:hover{background:rgba(255,255,255,.07)!important}

    /* ---------- buttons and form fields ---------- */
    ${R} .btn{height:32px;padding:0 14px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:transparent!important;color:var(--ws-text)!important;
      font:500 13px/1 ${SANS}!important;clip-path:none!important;box-shadow:none!important;cursor:pointer;transition:background .15s ease,border-color .15s ease}
    ${R} .btn:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.22)!important}
    ${R} .btn-primary{background:var(--ws-accent)!important;border-color:var(--ws-accent)!important;color:#fff!important}
    ${R} .btn-primary:hover{background:#ff3d5f!important}
    ${R} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    ${R} input,${R} select,${R} textarea{min-height:34px;padding:6px 10px;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:var(--ws-field)!important;color:var(--ws-text)!important;
      font:400 14px/1.3 ${SANS}!important;box-shadow:none!important;color-scheme:dark}
    ${R} input:focus-visible,${R} select:focus-visible,${R} textarea:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${R} select option{background-color:#1b1623!important;color:#f4eff7!important}
    ${R} label{font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-myrig-form,${R} [data-myrig-form]{border-color:var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.02)!important;box-shadow:none!important;clip-path:none!important}

    /* ---------- motion (page open only) ---------- */
    @keyframes mrRise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    @keyframes mrRadar{from{opacity:0;transform:scale(.2)}to{opacity:1;transform:scale(1)}}
    @keyframes mrFade{from{opacity:0}to{opacity:1}}
    ${R}[data-mr-enter] .pn-myrig-col-left>*,${R}[data-mr-enter] .pn-myrig-col-right>*{animation:mrRise .45s cubic-bezier(.2,.7,.2,1) both}
    ${R}[data-mr-enter] .pn-myrig-col-left>:nth-child(2),${R}[data-mr-enter] .pn-myrig-col-right>:nth-child(2){animation-delay:.05s}
    ${R}[data-mr-enter] .pn-myrig-col-left>:nth-child(3),${R}[data-mr-enter] .pn-myrig-col-right>:nth-child(3){animation-delay:.1s}
    ${R}[data-mr-enter] .pn-myrig-col-left>:nth-child(4),${R}[data-mr-enter] .pn-myrig-col-right>:nth-child(4){animation-delay:.15s}
    ${R}[data-mr-enter] .pn-myrig-col-left>:nth-child(n+5),${R}[data-mr-enter] .pn-myrig-col-right>:nth-child(n+5){animation-delay:.2s}
    ${R}[data-mr-enter] .pn-myrig-hero{animation:mrFade .5s ease both}
    ${R}[data-mr-enter] .pn-myrig-radar-fill{transform-box:view-box;transform-origin:90px 90px;animation:mrRadar .9s .25s cubic-bezier(.2,.8,.2,1) both}
    ${R}[data-mr-enter] .pn-myrig-acc{animation:mrRise .45s .25s cubic-bezier(.2,.7,.2,1) both}

    /* ---------- responsive ---------- */
    @media (max-width:1180px){
      ${R} .pn-myrig-screen{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}
      ${R} .pn-myrig-col-center{grid-column:1/-1;grid-row:1;position:static}
    }
    @media (max-width:720px){
      ${R}{padding:14px 12px 40px!important}
      ${R} .pn-myrig-screen{grid-template-columns:minmax(0,1fr)!important}
      ${R}>.panel>.panel-body{padding:12px!important}
      ${R}>.panel>.panel-head{padding:12px 14px!important;flex-wrap:wrap}
      ${R} .pn-myrig-acc-head{padding:12px 14px!important}
      ${R} .pn-myrig-acc-body{padding:4px 14px 14px!important}
    }
    @media (prefers-reduced-motion:reduce){
      ${R}[data-mr-enter] *{animation:none!important}
      ${R} .pn-myrig-slot,${R} .btn,${R} .pn-myrig-acc-caret{transition:none!important}
    }
  `;
  document.head.appendChild(style);

  globalThis.PN_MY_RIG_WS = {__v1:true, sentence};
  console.info("[PROFITNODE] MY RIG workspace layer active.");
})();

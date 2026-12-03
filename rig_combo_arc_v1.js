"use strict";

/*
  PROFITNODE — Rig Assembly CPU/GPU combo arc v1

  When both the CPU and the GPU row hold a rated part, a small lightning arc joins the two component icons
  in the left column. Its strength reads the same tier gap the rig profile already uses
  (rigHardwareProfile: two or more tiers apart = severe imbalance):
    great  — same tier, or the CPU one tier above the GPU: full arc with a white core. When the pair is new
             (opened or just locked) it flashes mint green for about a second, then settles into the
             CPU-to-GPU colours.
    okay   — the GPU one tier above the CPU: a thin solid arc.
    weak   — two or more tiers apart: a broken, dim arc; the half on the weaker part's side is the dimmer one.
  Colours come from the two icons themselves, so the arc always matches the rows. Unrated or missing parts
  get no arc. Reduced motion: no draw-in, no flash, no flicker. Nothing here reads or writes data beyond
  looking up the two slots.
*/
(function installRigComboArcV1(){
  if (globalThis.PN_RIG_ARC) return;
  const MINT = "#5effc0", FLASH_MS = 1150, DRAW_MS = 380;

  function tierOfSlot(rig, key){
    if (!rig || !rig.slots || typeof rigSlotResolved !== "function") return null;
    let r = null;
    try { r = rigSlotResolved(rig.slots[key], key); } catch (_e) { return null; }
    const pn = r && r.pn, t = pn && Number(pn.tierIndex);
    if (!pn || !Number.isFinite(t) || !pn.tier || pn.tier === "UNRATED") return null;
    return {tier: t, label: String(r.label || (pn.data && (pn.data.model || pn.data.series)) || "")};
  }

  /* diff = CPU tier − GPU tier. Returns null when either part is missing or unrated. */
  function combo(rig){
    const c = tierOfSlot(rig, "CPU"), g = tierOfSlot(rig, "GPU");
    if (!c || !g) return null;
    const diff = c.tier - g.tier;
    const level = Math.abs(diff) >= 2 ? "weak" : (diff === 0 || diff === 1) ? "great" : "okay";
    const weaker = diff < 0 ? "CPU" : diff > 0 ? "GPU" : null;
    return {level, diff, weaker, key: c.label + "|" + g.label};
  }

  /* One bolt, top to bottom, zig-zagging around x = 0. Deterministic so re-renders don't jitter. */
  function boltPoints(h){
    const n = Math.max(4, Math.min(8, Math.round(h / 18))), pts = [[0, 0]];
    for (let i = 1; i < n; i++) pts.push([(i % 2 ? 1 : -1) * (i === 1 || i === n - 1 ? 3.5 : 5.5), Math.round(h * i / n * 10) / 10]);
    pts.push([0, h]);
    return pts;
  }
  const pl = pts => pts.map(p => p[0] + "," + p[1]).join(" ");

  function arcSvg(c, h, cpuColor, gpuColor){
    const pts = boltPoints(h), mid = Math.floor(pts.length / 2);
    const top = pts.slice(0, mid + 1), bottom = pts.slice(mid);
    const line = (p, color, w, extra) => '<polyline points="' + pl(p) + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (extra || "") + "/>";
    let body = "";
    if (c.level === "weak") {
      const dimTop = c.weaker === "CPU" ? .4 : .75, dimBottom = c.weaker === "GPU" ? .4 : .75;
      body = '<g class="pn-arc-weak">' +
        line(top, cpuColor, 1.8, ' stroke-dasharray="4 6" opacity="' + dimTop + '"') +
        line(bottom, gpuColor, 1.8, ' stroke-dasharray="3 7" opacity="' + dimBottom + '"') + "</g>";
    } else if (c.level === "okay") {
      body = line(top, cpuColor, 2) + line(bottom, gpuColor, 2);
    } else {
      const s1 = pts[1], s2 = pts[pts.length - 2];
      body = '<g class="pn-arc-base">' +
        line(top, cpuColor, 4.5, ' opacity=".55"') + line(bottom, gpuColor, 4.5, ' opacity=".55"') +
        line(pts, "#fff", 1.25, ' class="pn-arc-core"') +
        line([s1, [s1[0] + 7, s1[1] + 4]], cpuColor, 1.2) + line([s2, [s2[0] - 7, s2[1] - 4]], gpuColor, 1.2) + "</g>" +
        '<g class="pn-arc-flash">' + line(pts, MINT, 6, ' opacity=".7"') + line(pts, "#fff", 1.6) +
        line([s1, [s1[0] + 9, s1[1] + 3]], MINT, 1.6) + line([s2, [s2[0] - 9, s2[1] - 3]], MINT, 1.6) + "</g>";
    }
    return '<svg class="pn-combo-arc" data-arc-level="' + c.level + '" width="24" height="' + h + '" viewBox="-12 0 24 ' + h + '" overflow="visible" aria-hidden="true" focusable="false"><g class="pn-arc-draw">' + body + "</g></svg>";
  }

  globalThis.PN_RIG_ARC = Object.freeze({__v1: true, combo, boltPoints});

  if (typeof document === "undefined" || !document.head || typeof MutationObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;

  const S = '.pn-rig-cmd.content[data-rig-view="editor"]';
  const style = document.createElement("style");
  style.id = "pn-rig-combo-arc-v1";
  style.textContent = `
    ${S} .pn-combo-arc-host{position:absolute;inset:0;pointer-events:none;z-index:0;overflow:visible}
    ${S} .pn-combo-arc{position:absolute;display:block;pointer-events:none;overflow:visible}
    ${S} .pn-combo-arc .pn-arc-flash{opacity:0}
    ${S} .pn-combo-arc.is-new .pn-arc-draw{animation:pn-arc-draw ${DRAW_MS}ms cubic-bezier(.2,.8,.2,1) both}
    ${S} .pn-combo-arc.is-flash .pn-arc-flash{animation:pn-arc-flash ${FLASH_MS}ms ease-out both}
    ${S} .pn-combo-arc.is-flash .pn-arc-base{animation:pn-arc-settle ${FLASH_MS}ms ease-out both}
    ${S} .pn-combo-arc[data-arc-level=great] .pn-arc-core{animation:pn-arc-hum 4.6s ease-in-out infinite}
    ${S} .pn-combo-arc .pn-arc-weak{animation:pn-arc-sputter 3.8s steps(1,end) infinite}
    @keyframes pn-arc-draw{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
    @keyframes pn-arc-flash{0%{opacity:0}10%{opacity:1}38%{opacity:1}100%{opacity:0}}
    @keyframes pn-arc-settle{0%,30%{opacity:.15}100%{opacity:1}}
    @keyframes pn-arc-hum{0%,100%{opacity:.75}50%{opacity:1}}
    @keyframes pn-arc-sputter{0%,100%,40%,60%{opacity:1}46%{opacity:.2}50%{opacity:.85}54%{opacity:.3}}
    @media (prefers-reduced-motion:reduce){${S} .pn-combo-arc *{animation:none!important;clip-path:none!important}${S} .pn-combo-arc .pn-arc-flash{opacity:0!important}}
  `;
  document.head.appendChild(style);

  const seen = new Map();
  let flash = null, queued = false;

  function draw(){
    queued = false;
    const root = document.querySelector(S);
    const cpuIco = root && root.querySelector('.rig-slot-label [data-ico="CPU"]');
    const gpuIco = root && root.querySelector('.rig-slot-label [data-ico="GPU"]');
    const panel = cpuIco && cpuIco.closest(".panel");
    const old = root ? root.querySelectorAll(".pn-combo-arc-host") : [];
    const rig = typeof state !== "undefined" ? state.rigDraft : null;
    const c = cpuIco && gpuIco && panel && panel.contains(gpuIco) ? combo(rig) : null;
    if (!c) { old.forEach(n => n.remove()); return; }

    const pr = panel.getBoundingClientRect(), a = cpuIco.getBoundingClientRect(), b = gpuIco.getBoundingClientRect();
    const x = (a.left + a.width / 2) - pr.left, y1 = a.bottom - pr.top + 6, y2 = b.top - pr.top - 6, h = Math.round(y2 - y1);
    if (!(h > 20) || Math.abs((b.left + b.width / 2) - (a.left + a.width / 2)) > 4) { old.forEach(n => n.remove()); return; }

    const rigId = (rig && rig.id) || "draft", now = Date.now(), sig = c.level + "|" + c.key + "|" + Math.round(x) + "|" + Math.round(y1) + "|" + h;
    const host = old[0];
    if (host && host.getAttribute("data-sig") === sig && panel.contains(host)) return;
    old.forEach(n => n.remove());

    const isNew = seen.get(rigId) !== c.key;
    if (isNew) { seen.set(rigId, c.key); flash = c.level === "great" ? {rigId, key: c.key, t: now} : null; }
    const cs = getComputedStyle(cpuIco).color, gs = getComputedStyle(gpuIco).color;

    const wrap = document.createElement("div");
    wrap.className = "pn-combo-arc-host";
    wrap.setAttribute("data-sig", sig);
    wrap.innerHTML = arcSvg(c, h, cs, gs);
    const svg = wrap.firstChild;
    svg.style.left = (x - 12) + "px";
    svg.style.top = y1 + "px";
    const title = c.level === "great" ? "CPU and GPU are well matched" : c.level === "okay" ? "CPU and GPU: minor imbalance (GPU one tier ahead)" : (c.weaker === "CPU" ? "CPU" : "GPU") + " is holding this pair back (" + Math.abs(c.diff) + " tiers apart)";
    svg.setAttribute("data-arc-title", title);
    if (isNew) svg.classList.add("is-new");
    const age = flash && flash.rigId === rigId && flash.key === c.key ? now - flash.t : Infinity;
    if (age < FLASH_MS) {
      svg.classList.add("is-flash");
      svg.querySelectorAll(".pn-arc-flash,.pn-arc-base").forEach(g => { g.style.animationDelay = (-age) + "ms"; });
    }
    if (getComputedStyle(panel).position === "static") panel.style.position = "relative";
    panel.appendChild(wrap);
  }

  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.target && m.target.closest && m.target.closest(".pn-combo-arc-host")) continue;
      schedule(); return;
    }
  }).observe(document.documentElement, {childList: true, subtree: true});
  if (typeof addEventListener === "function") addEventListener("resize", schedule);
  schedule();
})();

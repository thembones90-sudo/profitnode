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
  The bolt is alive: its jagged path is redrawn every 45-230 ms (faster for a better pair), brightness and
  forks flicker, and a power surge thickens it every second or few. Weak arcs keep failing to connect.
  Colours come from the two icons themselves, so the arc always matches the rows. Unrated or missing parts
  get no arc. Reduced motion: one calm static bolt, no draw-in, no flash, no flicker. Nothing here reads or writes data beyond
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

  /* One bolt, top to bottom, zig-zagging around x = 0. rnd = 0.5 gives the calm reference shape (static
     fallback for reduced motion); the live loop passes Math.random so the path changes every frame. */
  function boltPoints(h, amp, rnd){
    const r = rnd || (() => .5), a = amp || 5.5;
    const n = Math.max(4, Math.min(9, Math.round(h / 16))), pts = [[0, 0]];
    for (let i = 1; i < n; i++) {
      const edge = i === 1 || i === n - 1 ? .6 : 1;
      const x = (i % 2 ? 1 : -1) * a * edge * (.45 + r() * .9) + (r() - .5) * a * .5;
      const y = h * i / n + (r() - .5) * (h / n) * .5;
      pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
    }
    pts.push([0, h]);
    return pts;
  }
  const pl = pts => pts.map(p => p[0] + "," + p[1]).join(" ");
  const line = (p, color, w, op) => '<polyline points="' + pl(p) + '" fill="none" stroke="' + color + '" stroke-width="' + (Math.round(w * 100) / 100) + '" stroke-linecap="round" stroke-linejoin="round"' + (op == null ? "" : ' opacity="' + (Math.round(op * 100) / 100) + '"') + "/>";

  const TUNE = {
    great: {amp: 6.5, tick: [45, 85],   surgeEvery: [1300, 2400], surgeFor: 220},
    okay:  {amp: 4.5, tick: [90, 160],  surgeEvery: [2600, 4600], surgeFor: 160},
    weak:  {amp: 5,   tick: [110, 230], surgeEvery: [2200, 4800], surgeFor: 90}
  };

  /* One frame of the bolt. rnd = random source, surge = 0..1 strength of a power surge. */
  function boltFrame(c, h, cpuColor, gpuColor, rnd, surge){
    const r = rnd || (() => .5), s = surge || 0, t = TUNE[c.level];
    const pts = boltPoints(h, t.amp * (1 + s * .35), r), mid = Math.floor(pts.length / 2);
    const top = pts.slice(0, mid + 1), bottom = pts.slice(mid);
    const colorAt = i => i < mid ? cpuColor : gpuColor;
    const fork = (i, len, w, op) => {
      const p = pts[i], dir = p[0] >= 0 ? 1 : -1, l = len * (.7 + r() * .6);
      const q = [Math.round((p[0] + dir * l) * 10) / 10, Math.round((p[1] + (r() - .3) * l * .8) * 10) / 10];
      const tip = r() < .5 ? [[q[0] + dir * l * .4, q[1] + l * .3]] : [];
      return line([p, q].concat(tip), colorAt(i), w, op);
    };
    let out = "";
    if (c.level === "great") {
      out += line(top, cpuColor, 3.4 + r() * 2 + s * 3.5, .3 + r() * .3 + s * .4) + line(bottom, gpuColor, 3.4 + r() * 2 + s * 3.5, .3 + r() * .3 + s * .4);
      out += line(pts, "#fff", 1 + r() * .5 + s * .9, .65 + r() * .35);
      const forks = (r() < .7 ? 1 : 0) + (r() < .35 ? 1 : 0) + (s > .3 ? 2 : 0);
      for (let k = 0; k < forks; k++) out += fork(1 + Math.floor(r() * (pts.length - 2)), 6 + s * 5, 1 + s * .6, .55 + r() * .45);
    } else if (c.level === "okay") {
      out += line(top, cpuColor, 1.5 + r() * .8 + s * 1.6, .55 + r() * .4) + line(bottom, gpuColor, 1.5 + r() * .8 + s * 1.6, .55 + r() * .4);
      if (s > .3) out += line(pts, "#fff", .9, .7);
      if (r() < .18 + s * .6) out += fork(1 + Math.floor(r() * (pts.length - 2)), 5, 1, .6);
    } else {
      const dim = i => (c.weaker === "CPU" ? i < mid : i >= mid) ? .4 : .78;
      for (let i = 0; i < pts.length - 1; i++) {
        if (s < .5 && r() < .42) continue;
        out += line([pts[i], pts[i + 1]], colorAt(i), 1.5 + r() * .5, dim(i) * (.45 + r() * .55) * (s > .5 ? .8 : 1));
      }
    }
    return out;
  }

  function arcSvg(c, h, cpuColor, gpuColor){
    const calm = boltPoints(h, TUNE[c.level].amp);
    const flash = c.level === "great" ? '<g class="pn-arc-flash">' + line(calm, MINT, 6.5, .7) + line(calm, "#fff", 1.7) + "</g>" : "";
    return '<svg class="pn-combo-arc" data-arc-level="' + c.level + '" width="24" height="' + h + '" viewBox="-12 0 24 ' + h + '" overflow="visible" aria-hidden="true" focusable="false"><g class="pn-arc-draw"><g class="pn-arc-live">' + boltFrame(c, h, cpuColor, gpuColor) + "</g>" + flash + "</g></svg>";
  }

  globalThis.PN_RIG_ARC = Object.freeze({__v1: true, combo, boltPoints, boltFrame});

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
    ${S} .pn-combo-arc.is-flash .pn-arc-live{animation:pn-arc-settle ${FLASH_MS}ms ease-out both}
    @keyframes pn-arc-draw{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
    @keyframes pn-arc-flash{0%{opacity:0}10%{opacity:1}38%{opacity:1}100%{opacity:0}}
    @keyframes pn-arc-settle{0%,30%{opacity:.15}100%{opacity:1}}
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
      svg.querySelectorAll(".pn-arc-flash,.pn-arc-live").forEach(g => { g.style.animationDelay = (-age) + "ms"; });
    }
    if (getComputedStyle(panel).position === "static") panel.style.position = "relative";
    panel.appendChild(wrap);
    animate(svg, c, h, cs, gs);
  }

  /* The live bolt: a new jagged path every few dozen milliseconds, flickering brightness and forks, and a
     power surge every second or two. One loop for the one arc on screen; it stops when the arc goes away. */
  const reduced = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  let live = null;
  const between = (a) => a[0] + Math.random() * (a[1] - a[0]);
  function animate(svg, c, h, cs, gs){
    const t = TUNE[c.level], now = performance.now();
    const running = live && live.raf;
    live = {svg, c, h, cs, gs, g: svg.querySelector(".pn-arc-live"), next: 0, surgeAt: now + between(t.surgeEvery) * .5, surgeEnd: 0, raf: running ? live.raf : 0};
    if (!running) live.raf = requestAnimationFrame(tick);
  }
  function tick(now){
    const L = live;
    if (!L || !L.svg.isConnected) { if (L) L.raf = 0; return; }
    L.raf = requestAnimationFrame(tick);
    if (reduced && reduced.matches) return;
    if (now < L.next) return;
    const t = TUNE[L.c.level];
    if (now >= L.surgeAt) { L.surgeEnd = now + t.surgeFor; L.surgeAt = now + between(t.surgeEvery); }
    const surge = now < L.surgeEnd ? 1 - Math.abs((L.surgeEnd - now) / t.surgeFor * 2 - 1) * .6 : 0;
    L.g.innerHTML = boltFrame(L.c, L.h, L.cs, L.gs, Math.random, surge);
    L.next = now + (surge ? between(t.tick) * .6 : between(t.tick));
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

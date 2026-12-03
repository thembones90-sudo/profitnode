"use strict";

/*
  PROFITNODE — Rig Assembly component chain lightning (file keeps its v1 name; behaviour is v3)

  Every populated component row links to the populated row right below it with a live lightning arc
  (CPU-GPU, GPU-RAM, RAM-Motherboard ... Cooler-Storage). When all eight core components are present the
  rig is complete: a chain lightning strike runs down the whole column, link by link, and repeats every
  few seconds while the rig stays complete. Non CPU-GPU links: Build Check conflict on either row = weak
  (dimmer on the conflicting side), review = okay, else the tier gap (0-1 great, 2 okay, 3+ weak).
  The CPU-GPU link keeps its own bottleneck rule:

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
      const weakTop = c.weaker === "CPU" || c.weaker === "top", weakAny = !!c.weaker, dim = i => !weakAny ? .6 : (weakTop ? i < mid : i >= mid) ? .4 : .78;
      for (let i = 0; i < pts.length - 1; i++) {
        if (s < .5 && r() < .42) continue;
        out += line([pts[i], pts[i + 1]], colorAt(i), 1.5 + r() * .5, dim(i) * (.45 + r() * .55) * (s > .5 ? .8 : 1));
      }
    }
    if (s > 1) {
      const glow = (s - 1) / .4;
      out += line(pts, MINT, 3 + glow * 3, .35 + glow * .4) + line(pts, "#fff", 1.2 + glow * .6, .9);
    }
    return out;
  }

  function arcSvg(c, h, cpuColor, gpuColor){
    const calm = boltPoints(h, TUNE[c.level].amp);
    const flash = c.level === "great" ? '<g class="pn-arc-flash">' + line(calm, MINT, 6.5, .7) + line(calm, "#fff", 1.7) + "</g>" : "";
    return '<svg class="pn-combo-arc" data-arc-level="' + c.level + '" width="24" height="' + h + '" viewBox="-12 0 24 ' + h + '" overflow="visible" aria-hidden="true" focusable="false"><g class="pn-arc-draw"><g class="pn-arc-live">' + boltFrame(c, h, cpuColor, gpuColor) + "</g>" + flash + "</g></svg>";
  }

  globalThis.PN_RIG_ARC = Object.freeze({__v1: true, combo, boltPoints, boltFrame, linkCombo: (a, b) => linkCombo(a, b)});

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

  /* ---------- the chain: every populated row links to the populated row right below it ---------- */
  const TIERS = ["poor","common","uncommon","rare","epic","legendary","artifact"];
  const NAMES = {CPU:"CPU",GPU:"GPU",RAM:"RAM",MOBO:"Motherboard",PSU:"PSU",CASE:"Case",COOLER:"Cooler",STORAGE:"Storage"};
  function rowInfo(row){
    const ico = row.querySelector('.rig-slot-label [data-ico]');
    const mode = row.querySelector("select[data-rig-slot-mode]");
    if (!ico || !mode || row.classList.contains("pn-row-empty") || mode.value === "EMPTY") return null;
    const slot = mode.getAttribute("data-rig-slot-mode"), rig = typeof state !== "undefined" ? state.rigDraft : null;
    const sd = rig && rig.slots ? rig.slots[slot] : null;
    if (!sd || sd.kind === "EMPTY") return null;
    const tierEl = row.querySelector(".pn-ctag-rating .pn-ctag-tier, .rig-component-tier");
    const m = tierEl && String(tierEl.className).match(/\bpn-tier-(poor|common|uncommon|rare|epic|legendary|artifact)\b/);
    const flag = row.querySelector(".pn-bc-flag.is-fail") ? "FAIL" : row.querySelector(".pn-bc-flag.is-warn") ? "WARN" : null;
    const id = sd.label || sd.inventoryItemId || (sd.inventoryItemIds || []).join(",") || (sd.sticks ? JSON.stringify(sd.sticks) : "") || "";
    return {row, ico, slot, type: ico.getAttribute("data-ico"), tier: m ? TIERS.indexOf(m[1]) : null, flag, id: String(id)};
  }
  /* Strength of the link between two neighbouring rows (a above b). */
  function linkCombo(a, b){
    const key = a.slot + ":" + a.id + "|" + b.slot + ":" + b.id;
    if (a.type === "CPU" && b.type === "GPU") {
      const c = combo(typeof state !== "undefined" ? state.rigDraft : null);
      if (c) return Object.assign({}, c, {key, title: c.level === "great" ? "CPU and GPU are well matched" : c.level === "okay" ? "CPU and GPU: minor imbalance (GPU one tier ahead)" : c.weaker + " is holding this pair back (" + Math.abs(c.diff) + " tiers apart)"});
    }
    const na = NAMES[a.type] || a.type, nb = NAMES[b.type] || b.type;
    if (a.flag === "FAIL" || b.flag === "FAIL") {
      const w = a.flag === "FAIL" && b.flag !== "FAIL" ? "top" : b.flag === "FAIL" && a.flag !== "FAIL" ? "bottom" : null;
      return {level: "weak", weaker: w, key, title: "Build Check conflict on " + (w === "top" ? na : w === "bottom" ? nb : na + " and " + nb)};
    }
    if (a.flag === "WARN" || b.flag === "WARN") return {level: "okay", weaker: null, key, title: "Build Check wants a review on " + (a.flag ? na : nb)};
    if (a.tier == null || b.tier == null) return {level: "okay", weaker: null, key, title: (a.tier == null ? na : nb) + " has no rating yet"};
    const gap = Math.abs(a.tier - b.tier), w = a.tier < b.tier ? "top" : a.tier > b.tier ? "bottom" : null;
    const level = gap <= 1 ? "great" : gap === 2 ? "okay" : "weak";
    return {level, weaker: level === "weak" ? w : null, key, title: level === "great" ? na + " and " + nb + " are evenly matched" : (w === "top" ? na : nb) + " trails by " + gap + " tiers"};
  }

  const CORE = ["CPU", "GPU", "RAM", "MOBO", "PSU", "CASE", "COOLER", "STORAGE"];
  const CHAIN_STEP = 95, CHAIN_FOR = 300, CHAIN_EVERY = [4800, 7600];
  const chain = {on: false, at: 0}, chainSeen = new Map();
  const seen = new Map(), flashes = new Map();
  let queued = false;

  function draw(){
    queued = false;
    const root = document.querySelector(S);
    const old = root ? Array.from(root.querySelectorAll(".pn-combo-arc-host")) : [];
    const rows = root ? Array.from(root.querySelectorAll(".rig-slot-row")) : [];
    const panel = rows.length ? rows[0].closest(".panel") : null;
    if (!panel) { old.forEach(n => n.remove()); return; }
    const rig = typeof state !== "undefined" ? state.rigDraft : null, rigId = (rig && rig.id) || "draft";
    const infos = rows.map(rowInfo), pr = panel.getBoundingClientRect(), links = [];
    for (let i = 0; i + 1 < infos.length; i++) {
      const a = infos[i], b = infos[i + 1];
      if (!a || !b || !panel.contains(b.row)) continue;
      const ra = a.ico.getBoundingClientRect(), rb = b.ico.getBoundingClientRect();
      if (!ra.width || !rb.width || Math.abs((rb.left + rb.width / 2) - (ra.left + ra.width / 2)) > 4) continue;
      const x = (ra.left + ra.width / 2) - pr.left, y1 = ra.bottom - pr.top + 6, h = Math.round(rb.top - pr.top - 6 - y1);
      if (!(h > 20)) continue;
      const c = linkCombo(a, b);
      links.push({c, a, b, x, y1, h, sig: c.level + "|" + c.key + "|" + Math.round(x) + "|" + Math.round(y1) + "|" + h});
    }
    const present = new Set(infos.filter(Boolean).map(x => x.slot));
    const complete = CORE.every(k => present.has(k)) && links.length >= CORE.length - 1;
    const sig = (complete ? "C~" : "") + links.map(l => l.sig).join("~");
    const host = old[0];
    if (host && old.length === 1 && host.getAttribute("data-sig") === sig && panel.contains(host)) return;
    old.forEach(n => n.remove());
    stopAll();
    if (!links.length) return;

    const wrap = document.createElement("div");
    wrap.className = "pn-combo-arc-host";
    wrap.setAttribute("data-sig", sig);
    if (complete) wrap.setAttribute("data-rig-complete", "");
    const now = Date.now(), lives = [];
    links.forEach(l => {
      const c = l.c, lk = rigId + "#" + l.a.slot + ">" + l.b.slot;
      const isNew = seen.get(lk) !== c.key;
      if (isNew) { seen.set(lk, c.key); if (c.level === "great") flashes.set(lk, {key: c.key, t: now}); else flashes.delete(lk); }
      const cs = getComputedStyle(l.a.ico).color, gs = getComputedStyle(l.b.ico).color;
      const box = document.createElement("div");
      box.innerHTML = arcSvg(c, l.h, cs, gs);
      const svg = box.firstChild;
      svg.style.left = (l.x - 12) + "px";
      svg.style.top = l.y1 + "px";
      svg.setAttribute("data-arc-link", l.a.slot + "-" + l.b.slot);
      svg.setAttribute("data-arc-title", c.title || "");
      if (isNew) svg.classList.add("is-new");
      const f = flashes.get(lk), age = f && f.key === c.key ? now - f.t : Infinity;
      if (age < FLASH_MS) {
        svg.classList.add("is-flash");
        svg.querySelectorAll(".pn-arc-flash,.pn-arc-live").forEach(g => { g.style.animationDelay = (-age) + "ms"; });
      }
      wrap.appendChild(svg);
      lives.push({svg, c, h: l.h, cs, gs});
    });
    if (getComputedStyle(panel).position === "static") panel.style.position = "relative";
    panel.appendChild(wrap);
    lives.forEach(L => animate(L));
    const ckey = infos.filter(Boolean).map(x => x.slot + ":" + x.id).join("|");
    if (!complete) { chain.on = false; chainSeen.delete(rigId); }
    else {
      chain.on = true;
      if (chainSeen.get(rigId) !== ckey) { chainSeen.set(rigId, ckey); chain.at = performance.now() + 250; }
      else if (!(chain.at > 0)) chain.at = performance.now() + between(CHAIN_EVERY);
    }
  }

  /* The live bolts: each gets a new jagged path every few dozen milliseconds, flickering brightness and
     forks, and its own power surge every second or few. One shared loop; it stops when the arcs go away. */
  const reduced = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  let lives = [], raf = 0;
  const between = (a) => a[0] + Math.random() * (a[1] - a[0]);
  function stopAll(){ lives = []; }
  function animate(o){
    const t = TUNE[o.c.level], now = performance.now();
    lives.push(Object.assign(o, {g: o.svg.querySelector(".pn-arc-live"), next: now + Math.random() * 80, surgeAt: now + between(t.surgeEvery) * Math.random(), surgeEnd: 0}));
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function tick(now){
    lives = lives.filter(L => L.svg.isConnected);
    if (!lives.length) { raf = 0; return; }
    raf = requestAnimationFrame(tick);
    if (reduced && reduced.matches) return;
    if (chain.on && chain.at && now >= chain.at) {
      lives.forEach((L, i) => { L.chainStart = now + i * CHAIN_STEP; });
      chain.at = now + lives.length * CHAIN_STEP + between(CHAIN_EVERY);
    }
    for (const L of lives) {
      const inChain = chain.on && L.chainStart != null && now >= L.chainStart && now < L.chainStart + CHAIN_FOR;
      if (now < L.next && !(inChain && !L.chainHit)) continue;
      const t = TUNE[L.c.level];
      if (now >= L.surgeAt) { L.surgeEnd = now + t.surgeFor; L.surgeAt = now + between(t.surgeEvery); }
      let surge = now < L.surgeEnd ? 1 - Math.abs((L.surgeEnd - now) / t.surgeFor * 2 - 1) * .6 : 0;
      if (inChain) { L.chainHit = true; surge = 1 + .4 * (1 - (now - L.chainStart) / CHAIN_FOR); }
      else if (L.chainHit && now >= L.chainStart + CHAIN_FOR) L.chainHit = false;
      L.g.innerHTML = boltFrame(L.c, L.h, L.cs, L.gs, Math.random, surge);
      L.next = now + (inChain ? 40 : surge ? between(t.tick) * .6 : between(t.tick));
    }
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

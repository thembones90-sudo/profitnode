"use strict";

/*
  PROFITNODE — Rig Assembly component chain lightning (file keeps its v1 name; behaviour is v5)

  Links: every populated component row joins the populated row right below it with a lightning link, drawn
  in the two components' own colours (CPU-GPU, GPU-RAM ... Cooler-Storage). An empty row breaks the chain.
  Strength:
    CPU-GPU   the rig profile's bottleneck rule (rigHardwareProfile): same tier or CPU one ahead = great,
              GPU one ahead = okay, two or more tiers apart = weak (dimmer on the weaker part's side).
    others    the tier gap: 0-1 great, 2 okay, 3+ weak (dimmer on the lower part's side).
    unknown   either part has no rating: a neutral grey filament, no judgement.
  Build Check conflicts belong to the part, not to its links: the part's icon flickers red, and a chain
  strike reaching it breaks there for a moment before going on.
  Motion, calm by default:
    rest      a thin filament that shimmers slowly; it re-settles into a new shape after every surge.
    surge     now and then (more often for stronger links) the link crackles for a moment.
    hover     a two-line note in the empty left column says why the link is strong, fair or weak (and any
              Build Check flag on its parts), and the link crackles.
    complete  with all eight core components present, a chain strike runs CPU -> Storage at one steady speed
              (a long link takes longer than a short one): each icon and row lights as the energy passes
              through it, weak links and conflicting parts make it stall before forcing through, and the
              "8 of 8 configured" counter takes the final hit. The first strike for a finished build is the
              big one; it then repeats, quieter, every 7-11 s.
  Paused while the tab is hidden or the panel is off screen. Reduced motion: still filaments only.
  Nothing here reads or writes data beyond looking up the slots.
*/
(function installRigComboArcV1(){
  if (globalThis.PN_RIG_ARC) return;
  const MINT = "#5effc0", FLASH_MS = 1150, DRAW_MS = 420;

  /* ---------- strength ---------- */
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
  const NAMES = {CPU: "CPU", GPU: "GPU", RAM: "RAM", MOBO: "Motherboard", PSU: "PSU", CASE: "Case", COOLER: "Cooler", STORAGE: "Storage"};
  /* a, b: {type, slot, id, tier (0-6 or null), flag ("FAIL" | "WARN" | null)}; a is the upper row. */
  function linkCombo(a, b, rig){
    const key = a.slot + ":" + a.id + "|" + b.slot + ":" + b.id;
    const na = NAMES[a.type] || a.type, nb = NAMES[b.type] || b.type;
    if (a.type === "CPU" && b.type === "GPU" && a.tier != null && b.tier != null) {
      const c = combo(rig);
      if (c) return {level: c.level, weaker: c.weaker === "CPU" ? "top" : c.weaker === "GPU" ? "bottom" : null, key,
        title: c.level === "great" ? "Well matched" : c.level === "okay" ? "GPU one tier ahead" : (c.weaker === "CPU" ? "CPU " + Math.abs(c.diff) + " tiers behind GPU" : "GPU " + Math.abs(c.diff) + " tiers behind CPU")};
    }
    if (a.tier == null || b.tier == null) return {level: "unknown", weaker: null, key, title: (a.tier == null && b.tier == null ? na + " and " + nb + " have" : (a.tier == null ? na : nb) + " has") + " no rating"};
    const gap = Math.abs(a.tier - b.tier), w = a.tier < b.tier ? "top" : a.tier > b.tier ? "bottom" : null;
    const level = gap <= 1 ? "great" : gap === 2 ? "okay" : "weak";
    return {level, weaker: level === "weak" ? w : null, key,
      title: level === "great" ? "Evenly matched" : (w === "top" ? na + " " + gap + " tiers behind " + nb : nb + " " + gap + " tiers behind " + na)};
  }

  /* ---------- drawing ---------- */
  /* One bolt, top to bottom, zig-zagging around x = 0. rnd = random source (calm reference shape without). */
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
  const line = (p, color, w, op, extra) => '<polyline points="' + pl(p) + '" fill="none" stroke="' + color + '" stroke-width="' + (Math.round(w * 100) / 100) + '" stroke-linecap="round" stroke-linejoin="round"' + (op == null ? "" : ' opacity="' + (Math.round(Math.max(0, Math.min(1, op)) * 100) / 100) + '"') + (extra || "") + "/>";
  const GREY = "#8d8699";
  /* The part of a bolt the strike has reached so far (0..1 of its height), cut cleanly at that height. */
  function reachOf(pts, f){
    if (!(f < 1)) return pts;
    const y = pts[pts.length - 1][1] * Math.max(0, f), out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      if (p[1] <= y) { out.push(p); continue; }
      const k = (y - q[1]) / ((p[1] - q[1]) || 1);
      out.push([Math.round((q[0] + (p[0] - q[0]) * k) * 10) / 10, Math.round(y * 10) / 10]);
      break;
    }
    return out;
  }
  const halves = pts => { const mid = Math.floor(pts.length / 2); return [pts.slice(0, mid + 1), pts.slice(mid), mid]; };

  const TUNE = {
    great:   {amp: 6.5, tick: [38, 70],  surgeEvery: [3600, 6400],  surgeFor: 420, speed: .95},
    okay:    {amp: 4.5, tick: [55, 105], surgeEvery: [6500, 11000], surgeFor: 320, speed: .75},
    weak:    {amp: 5,   tick: [60, 130], surgeEvery: [5200, 9500],  surgeFor: 280, speed: .7, stall: 460},
    unknown: {amp: 3.5, tick: [70, 140], surgeEvery: [9000, 15000], surgeFor: 260, speed: .75}
  };

  /* The resting filament: thin, in both colours, a faint white core when the link is strong. */
  function restFrame(c, pts, cpuColor, gpuColor){
    const [top, bottom] = halves(pts);
    if (c.level === "great") return line(top, cpuColor, 1.3, .6) + line(bottom, gpuColor, 1.3, .6) + line(pts, "#fff", .6, .32);
    if (c.level === "okay") return line(top, cpuColor, 1.1, .42) + line(bottom, gpuColor, 1.1, .42);
    if (c.level === "unknown") return line(pts, GREY, 1, .34);
    const wt = c.weaker === "top", wb = c.weaker === "bottom";
    return line(top, cpuColor, 1, wt ? .2 : .36, ' stroke-dasharray="2 5"') + line(bottom, gpuColor, 1, wb ? .2 : .36, ' stroke-dasharray="2 5"');
  }

  /* One crackling frame. surge 0..1 = a link's own surge; above 1 = the chain strike (mint, every link
     connects); stall = a weak link straining before it connects. */
  function boltFrame(c, h, cpuColor, gpuColor, rnd, surge, stall, reach){
    const r = rnd || (() => .5), s = surge || 0, t = TUNE[c.level];
    if (c.level === "unknown" && s <= 1) { cpuColor = GREY; gpuColor = GREY; }
    const pts = reachOf(boltPoints(h, t.amp * (1 + Math.min(s, 1.4) * .3), r), reach == null ? 1 : reach);
    if (pts.length < 2) return "";
    const [top, bottom, mid] = halves(pts);
    const colorAt = i => i < mid ? cpuColor : gpuColor;
    const fork = (i, len, w, op) => {
      const p = pts[i], dir = p[0] >= 0 ? 1 : -1, l = len * (.7 + r() * .6);
      const q = [Math.round((p[0] + dir * l) * 10) / 10, Math.round((p[1] + (r() - .3) * l * .8) * 10) / 10];
      const tip = r() < .5 ? [[Math.round((q[0] + dir * l * .4) * 10) / 10, Math.round((q[1] + l * .3) * 10) / 10]] : [];
      return line([p, q].concat(tip), colorAt(i), w, op);
    };
    const inner = () => 1 + Math.floor(r() * (pts.length - 2));
    let out = "";
    if (stall || (c.level === "weak" && s <= 1)) {
      const wt = c.weaker === "top", wb = c.weaker === "bottom", strain = stall ? 1 : s;
      const dim = i => (i < mid ? (wt ? .45 : .8) : (wb ? .45 : .8));
      for (let i = 0; i < pts.length - 1; i++) {
        if (r() < (stall ? .5 : .42)) continue;
        out += line([pts[i], pts[i + 1]], colorAt(i), 1.4 + r() * .6 + strain * .4, dim(i) * (.4 + r() * .6));
      }
      if (stall && r() < .6) out += fork(inner(), 5, 1, .7);
      return out;
    }
    const k = Math.min(s, 1);
    if (c.level === "great" || s > 1) {
      out += line(top, cpuColor, 2.6 + r() * 1.6 + k * 3, .25 + r() * .25 + k * .35) + line(bottom, gpuColor, 2.6 + r() * 1.6 + k * 3, .25 + r() * .25 + k * .35);
      out += line(pts, "#fff", .9 + r() * .4 + k * .8, .6 + r() * .4);
      const forks = (r() < .6 ? 1 : 0) + (k > .5 ? 1 : 0) + (s > 1 ? 1 : 0);
      for (let f = 0; f < forks; f++) out += fork(inner(), 5 + k * 5, .9 + k * .5, .5 + r() * .5);
    } else {
      out += line(top, cpuColor, 1.4 + r() * .6 + k * 1.4, .5 + r() * .4) + line(bottom, gpuColor, 1.4 + r() * .6 + k * 1.4, .5 + r() * .4);
      if (k > .4) out += line(pts, "#fff", .8, .65);
      if (r() < .15 + k * .5) out += fork(inner(), 5, 1, .6);
    }
    if (s > 1) {
      const g = Math.min(1, (s - 1) / .4);
      out += line(pts, MINT, 2.4 + g * 3.6, .28 + g * .42) + line(pts, "#fff", 1.1 + g * .7, .95);
    }
    return out;
  }

  function arcSvg(c, h, cpuColor, gpuColor, restPts){
    const calm = boltPoints(h, TUNE[c.level].amp);
    const flash = c.level === "great" ? '<g class="pn-arc-flash">' + line(calm, MINT, 6.5, .7) + line(calm, "#fff", 1.7) + "</g>" : "";
    return '<svg class="pn-combo-arc" data-arc-level="' + c.level + '" width="24" height="' + h + '" viewBox="-12 0 24 ' + h + '" overflow="visible" aria-hidden="true" focusable="false"><g class="pn-arc-draw"><g class="pn-arc-live is-rest">' + restFrame(c, restPts || calm, cpuColor, gpuColor) + "</g>" + flash + '</g><rect class="pn-arc-hit" x="-11" y="-2" width="22" height="' + (h + 4) + '" fill="transparent"/></svg>';
  }

  globalThis.PN_RIG_ARC = Object.freeze({__v4: true, combo, linkCombo, boltPoints, boltFrame, restFrame});

  if (typeof document === "undefined" || !document.head || typeof MutationObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;

  /* ---------- styles ---------- */
  const S = '.pn-rig-cmd.content[data-rig-view="editor"]';
  const style = document.createElement("style");
  style.id = "pn-rig-combo-arc-v1";
  style.textContent = `
    ${S} .pn-combo-arc-host{position:absolute;inset:0;pointer-events:none;z-index:1;overflow:visible}
    ${S} .pn-combo-arc{position:absolute;display:block;pointer-events:none;overflow:visible}
    ${S} .pn-combo-arc .pn-arc-hit{pointer-events:all;cursor:help}
    ${S} .pn-combo-arc .pn-arc-flash{opacity:0}
    ${S} .pn-combo-arc .pn-arc-live.is-rest{animation:pn-arc-shimmer 4.4s ease-in-out infinite;animation-delay:var(--arc-delay,0s)}
    ${S} .pn-combo-arc.is-new .pn-arc-draw{animation:pn-arc-draw ${DRAW_MS}ms cubic-bezier(.2,.8,.2,1) both}
    ${S} .pn-combo-arc.is-flash .pn-arc-flash{animation:pn-arc-flash ${FLASH_MS}ms ease-out both}
    ${S} .pn-combo-arc.is-flash .pn-arc-live{animation:pn-arc-settle ${FLASH_MS}ms ease-out both}
    @keyframes pn-arc-draw{from{clip-path:inset(0 0 100% 0)}to{clip-path:inset(0 0 0 0)}}
    @keyframes pn-arc-flash{0%{opacity:0}10%{opacity:1}38%{opacity:1}100%{opacity:0}}
    @keyframes pn-arc-settle{0%,30%{opacity:.15}100%{opacity:1}}
    @keyframes pn-arc-shimmer{0%,100%{opacity:.72}50%{opacity:1}}
    ${S} .rig-slot-row.pn-tier-card::before{transition:filter .7s ease}
    ${S} .rig-slot-row.pn-arc-charged::before{filter:brightness(2.4) saturate(1.25);transition:filter .08s ease}
    ${S} .rig-slot-row .rig-slot-label .pn-slot-name{transition:text-shadow .7s ease}
    ${S} .rig-slot-row.pn-arc-charged .rig-slot-label .pn-slot-name{text-shadow:0 0 10px color-mix(in srgb,currentColor 55%,transparent);transition:text-shadow .08s ease}
    ${S} .pn-ico.pn-arc-charged{animation:pn-ico-charge .62s cubic-bezier(.2,.8,.2,1) both!important}
    @keyframes pn-ico-charge{0%{transform:scale(1);filter:none}22%{transform:scale(1.24);filter:drop-shadow(0 0 5px currentColor) brightness(1.5)}100%{transform:scale(1);filter:none}}
    ${S} .pn-bw-bay-count.pn-arc-payoff{animation:pn-arc-payoff 1.5s ease-out both}
    ${S} .pn-bw-bay-count.pn-arc-payoff.is-big{animation-duration:2.2s}
    @keyframes pn-arc-payoff{0%{color:inherit;text-shadow:none}12%{color:${MINT};text-shadow:0 0 12px color-mix(in srgb,${MINT} 55%,transparent)}100%{color:inherit;text-shadow:none}}
    ${S} .pn-bw-bay-count.pn-arc-payoff b{color:inherit!important}
    ${S} .pn-arc-tip{position:absolute;z-index:5;box-sizing:border-box;pointer-events:none;display:flex;flex-direction:column;gap:2px;padding:7px 10px;border:1px solid rgba(255,255,255,.08);border-radius:8px;
      background:#1a1722;box-shadow:0 10px 28px rgba(0,0,0,.45);white-space:normal;overflow-wrap:break-word;font:400 12px/1.35 'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:#c9c1d2;
      opacity:0;transform:translateX(-4px);transition:opacity .14s ease,transform .14s ease}
    ${S} .pn-arc-tip.is-on{opacity:1;transform:none}
    ${S} .pn-arc-tip b{font-weight:600;letter-spacing:.01em}
    ${S} .pn-arc-tip div{display:flex;flex-direction:column;gap:2px}${S} .pn-arc-tip span{color:#b3abbd}${S} .pn-arc-tip em{font-style:normal;color:#ff8a80}
    ${S} .pn-ico.pn-arc-fault{color:#ff6b6b!important;animation:pn-ico-fault 3.2s steps(1,end) infinite!important}
    @keyframes pn-ico-fault{0%,100%,40%,58%{opacity:1}44%{opacity:.25}48%{opacity:.9}52%{opacity:.3}}
    ${S} .pn-ico.pn-arc-fault.pn-arc-charged{animation:pn-ico-fault-hit .7s steps(1,end) both!important}
    @keyframes pn-ico-fault-hit{0%,30%,60%{opacity:1;filter:drop-shadow(0 0 5px #ff6b6b)}15%,45%,75%{opacity:.2}100%{opacity:1;filter:none}}
    ${S} .rig-slot-row.pn-arc-fault-hit::before{filter:brightness(1.6) hue-rotate(-25deg)}
    ${S} .pn-arc-tip[data-level=unknown] b{color:#9b92a6}
    ${S} .pn-arc-tip[data-level=great] b{color:${MINT}}${S} .pn-arc-tip[data-level=okay] b{color:#e8e2ef}${S} .pn-arc-tip[data-level=weak] b{color:#ff8a80}
    @media (prefers-reduced-motion:reduce){${S} .pn-combo-arc *{animation:none!important;clip-path:none!important}${S} .pn-combo-arc .pn-arc-flash{opacity:0!important}
      ${S} .pn-ico.pn-arc-charged,${S} .pn-ico.pn-arc-fault,${S} .pn-bw-bay-count.pn-arc-payoff{animation:none!important}${S} .rig-slot-row.pn-arc-charged::before{filter:none}${S} .rig-slot-row.pn-arc-charged .pn-slot-name{text-shadow:none}}
  `;
  document.head.appendChild(style);

  /* ---------- reading the rows ---------- */
  const TIERS = ["poor", "common", "uncommon", "rare", "epic", "legendary", "artifact"];
  const CORE = ["CPU", "GPU", "RAM", "MOBO", "PSU", "CASE", "COOLER", "STORAGE"];
  const LEVEL_WORD = {great: "Strong link", okay: "Fair link", weak: "Weak link", unknown: "No rating"};
  const rigNow = () => typeof state !== "undefined" ? state.rigDraft : null;
  function rowInfo(row){
    const ico = row.querySelector(".rig-slot-label [data-ico]");
    const mode = row.querySelector("select[data-rig-slot-mode]");
    if (!ico || !mode || row.classList.contains("pn-row-empty") || mode.value === "EMPTY") return null;
    const slot = mode.getAttribute("data-rig-slot-mode"), rig = rigNow();
    const sd = rig && rig.slots ? rig.slots[slot] : null;
    if (!sd || sd.kind === "EMPTY") return null;
    const tierEl = row.querySelector(".pn-ctag-rating .pn-ctag-tier, .rig-component-tier");
    const m = tierEl && String(tierEl.className).match(/\bpn-tier-(poor|common|uncommon|rare|epic|legendary|artifact)\b/);
    const flag = row.querySelector(".pn-bc-flag.is-fail") ? "FAIL" : row.querySelector(".pn-bc-flag.is-warn") ? "WARN" : null;
    const id = sd.label || sd.inventoryItemId || (sd.inventoryItemIds || []).join(",") || (sd.sticks ? JSON.stringify(sd.sticks) : "") || "";
    const lab = row.querySelector(".rig-slot-label");
    return {row, ico, slot, type: ico.getAttribute("data-ico"), tier: m ? TIERS.indexOf(m[1]) : null, flag, id: String(id), color: getComputedStyle(lab || ico).color};
  }

  /* ---------- state ---------- */
  const reduced = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
  const quiet = () => !!(reduced && reduced.matches);
  const between = a => a[0] + Math.random() * (a[1] - a[0]);
  const seen = new Map(), flashes = new Map(), chainSeen = new Map();
  const chain = {on: false, at: 0, run: null, big: false};
  let lives = [], ends = [], raf = 0, queued = false, visible = true, io = null, host = null, tip = null, countEl = null;

  function charge(el, cls){
    if (!el || quiet()) return;
    el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), cls === "pn-arc-payoff" ? 2300 : 720);
  }
  /* Energy reaches component k (0 = top row of the chain). */
  function hitNode(k){
    const n = ends[k];
    if (!n || !n.row.isConnected) return;
    charge(n.ico, "pn-arc-charged");
    charge(n.row, n.flag === "FAIL" ? "pn-arc-fault-hit" : "pn-arc-charged");
  }

  /* ---------- building the links ---------- */
  function draw(){
    queued = false;
    const root = document.querySelector(S);
    const old = root ? Array.from(root.querySelectorAll(".pn-combo-arc-host")) : [];
    const rows = root ? Array.from(root.querySelectorAll(".rig-slot-row")) : [];
    const panel = rows.length ? rows[0].closest(".panel") : null;
    if (!panel) { old.forEach(n => n.remove()); lives = []; chain.on = false; return; }
    const rig = rigNow(), rigId = (rig && rig.id) || "draft";
    const infos = rows.map(rowInfo), pr = panel.getBoundingClientRect(), links = [];
    for (let i = 0; i + 1 < infos.length; i++) {
      const a = infos[i], b = infos[i + 1];
      if (!a || !b || !panel.contains(b.row)) continue;
      const ra = a.ico.getBoundingClientRect(), rb = b.ico.getBoundingClientRect();
      if (!ra.width || !rb.width || Math.abs((rb.left + rb.width / 2) - (ra.left + ra.width / 2)) > 4) continue;
      const x = (ra.left + ra.width / 2) - pr.left, y1 = ra.bottom - pr.top + 6, h = Math.round(rb.top - pr.top - 6 - y1);
      if (!(h > 20)) continue;
      const c = linkCombo(a, b, rig);
      links.push({c, a, b, x, y1, h, sig: c.level + "|" + c.key + "|" + Math.round(x) + "|" + Math.round(y1) + "|" + h});
    }
    infos.forEach(x => { if (x) x.ico.classList.toggle("pn-arc-fault", x.flag === "FAIL"); });
    const present = new Set(infos.filter(Boolean).map(x => x.slot));
    const complete = CORE.every(k => present.has(k)) && links.length >= CORE.length - 1 && links.every((l, i) => i === 0 || links[i - 1].b === l.a);
    const sig = (complete ? "C~" : "") + links.map(l => l.sig).join("~");
    if (old.length === 1 && old[0].getAttribute("data-sig") === sig && panel.contains(old[0])) { countEl = panel.querySelector(".pn-bw-bay-count"); return; }
    old.forEach(n => n.remove());
    lives = []; ends = []; tip = null;
    if (!links.length) { chain.on = false; return; }

    const wrap = document.createElement("div");
    wrap.className = "pn-combo-arc-host";
    wrap.setAttribute("data-sig", sig);
    if (complete) wrap.setAttribute("data-rig-complete", "");
    const now = Date.now(), pnow = performance.now();
    links.forEach((l, idx) => {
      const c = l.c, lk = rigId + "#" + l.a.slot + ">" + l.b.slot;
      const isNew = seen.get(lk) !== c.key;
      if (isNew) { seen.set(lk, c.key); if (c.level === "great") flashes.set(lk, {key: c.key, t: now}); else flashes.delete(lk); }
      const cs = l.a.color, gs = l.b.color;
      const rest = boltPoints(l.h, TUNE[c.level].amp * .55, Math.random);
      const box = document.createElement("div");
      box.innerHTML = arcSvg(c, l.h, cs, gs, rest);
      const svg = box.firstChild;
      svg.style.left = (l.x - 12) + "px";
      svg.style.top = l.y1 + "px";
      svg.style.setProperty("--arc-delay", (-idx * .63) + "s");
      svg.setAttribute("data-arc-link", l.a.slot + "-" + l.b.slot);
      svg.setAttribute("data-arc-title", c.title || "");
      if (isNew) svg.classList.add("is-new");
      const f = flashes.get(lk), age = f && f.key === c.key ? now - f.t : Infinity;
      if (age < FLASH_MS) {
        svg.classList.add("is-flash");
        svg.querySelectorAll(".pn-arc-flash,.pn-arc-live").forEach(g => { g.style.animationDelay = (-age) + "ms"; });
      }
      wrap.appendChild(svg);
      const t = TUNE[c.level];
      const L = {idx, svg, g: svg.querySelector(".pn-arc-live"), c, h: l.h, cs, gs, rest, x: l.x, y1: l.y1, mode: "rest", next: 0,
        surgeAt: pnow + between(t.surgeEvery) * (.6 + Math.random() * .8), surgeEnd: 0};
      lives.push(L);
      ends[idx] = l.a; ends[idx + 1] = l.b;
      const hit = svg.querySelector(".pn-arc-hit");
      hit.addEventListener("pointerenter", () => showTip(L));
      hit.addEventListener("pointerleave", hideTip);
    });
    if (getComputedStyle(panel).position === "static") panel.style.position = "relative";
    panel.appendChild(wrap);
    host = wrap;
    countEl = panel.querySelector(".pn-bw-bay-count");
    if (io) io.disconnect();
    if (typeof IntersectionObserver === "function") { io = new IntersectionObserver(es => { visible = es.some(e => e.isIntersecting); if (visible) wake(); }); io.observe(panel); }

    const ckey = infos.filter(Boolean).map(x => x.slot + ":" + x.id).join("|");
    if (!complete) { chain.on = false; chain.run = null; chainSeen.delete(rigId); }
    else {
      chain.on = true;
      if (chainSeen.get(rigId) !== ckey) { chainSeen.set(rigId, ckey); chain.at = pnow + 320; chain.big = true; chain.run = null; }
      else if (!(chain.at > 0) && !chain.run) chain.at = pnow + between([7000, 11000]);
    }
    wake();
  }

  /* ---------- hover ---------- */
  function showTip(L){
    if (!host) return;
    if (!tip) { tip = document.createElement("div"); tip.className = "pn-arc-tip"; host.appendChild(tip); }
    tip.setAttribute("data-level", L.c.level);
    tip.innerHTML = "<b></b><div></div>";
    tip.firstChild.textContent = LEVEL_WORD[L.c.level];
    tip.lastChild.textContent = L.c.title || "";
    const panel = host.parentNode, pr = panel.getBoundingClientRect(), top = ends[L.idx], bot = ends[L.idx + 1];
    const src = top && top.row.querySelector("select[data-rig-slot-mode]"), sr = src && src.getBoundingClientRect();
    const left = L.x + 14, stop = sr && sr.width ? sr.left - pr.left - 8 : L.x + 190;
    const notes = [top, bot].filter(n => n && n.flag).map(n => (n.flag === "FAIL" ? "Conflict on " : "Review ") + (NAMES[n.type] || n.type));
    tip.lastChild.innerHTML = "";
    [L.c.title || ""].concat(notes).forEach((t, i) => { const d = document.createElement(i ? "em" : "span"); d.textContent = t; tip.lastChild.appendChild(d); });
    tip.style.left = left + "px";
    tip.style.maxWidth = Math.max(120, stop - left) + "px";
    tip.style.top = Math.max(L.y1 - 4, L.y1 + L.h / 2 - 22) + "px";
    requestAnimationFrame(() => tip && tip.classList.add("is-on"));
    if (!quiet()) { L.surgeAt = performance.now(); wake(); }
  }
  function hideTip(){ if (tip) tip.classList.remove("is-on"); }

  /* ---------- the chain strike ---------- */
  function startChain(now){
    const big = chain.big, run = {big, phases: [], hits: [], payoffAt: 0};
    let t = now;
    run.hits.push({at: t, k: 0});
    lives.forEach((L, i) => {
      const tn = TUNE[L.c.level], top = ends[i];
      const stall = L.c.level === "weak" ? tn.stall : top && top.flag === "FAIL" ? 620 : 0;
      const travel = Math.max(60, L.h / (tn.speed * (big ? .85 : 1)));
      run.phases[i] = {stallFrom: t, strikeFrom: t + stall, travel, strikeTo: t + stall + travel + 220};
      run.hits.push({at: t + stall + travel, k: i + 1});
      t = t + stall + travel;
    });
    const last = run.phases[run.phases.length - 1];
    run.payoffAt = last ? last.strikeTo - 40 : t;
    run.endAt = run.payoffAt + 60;
    chain.run = run; chain.big = false;
    chain.at = 0;
  }

  /* ---------- the loop ---------- */
  function wake(){ if (!raf && lives.length) raf = requestAnimationFrame(tick); }
  function tick(now){
    raf = 0;
    lives = lives.filter(L => L.svg.isConnected);
    if (!lives.length) return;
    if (quiet()) return;
    if ((typeof document.hidden === "boolean" && document.hidden) || !visible) return;
    raf = requestAnimationFrame(tick);

    if (chain.on && !chain.run && chain.at && now >= chain.at) startChain(now);
    const run = chain.run;
    if (run) {
      run.hits = run.hits.filter(hp => { if (now >= hp.at) { hitNode(hp.k); return false; } return true; });
      if (run.payoffAt && now >= run.payoffAt) {
        if (countEl && countEl.isConnected) { countEl.classList.toggle("is-big", run.big); charge(countEl, "pn-arc-payoff"); }
        run.payoffAt = 0;
      }
      if (now >= run.endAt && !run.hits.length && lives.every((L, i) => !run.phases[i] || now >= run.phases[i].strikeTo)) {
        chain.run = null;
        if (chain.on) chain.at = now + between([7000, 11000]);
      }
    }

    for (const L of lives) {
      const t = TUNE[L.c.level], ph = run && run.phases[L.idx];
      let mode = "rest", s = 0;
      if (ph && now >= ph.stallFrom && now < ph.strikeTo) {
        if (now < ph.strikeFrom) mode = "stall";
        else { mode = "strike"; s = 1 + (run.big ? .4 : .18) * Math.max(0, 1 - (now - ph.strikeFrom - ph.travel) / 220); L.reach = Math.min(1, (now - ph.strikeFrom) / ph.travel); }
      } else {
        if (now >= L.surgeAt && !L.surgeEnd) { L.surgeEnd = now + t.surgeFor; }
        if (L.surgeEnd && now < L.surgeEnd) { mode = "surge"; s = 1 - Math.abs((L.surgeEnd - now) / t.surgeFor * 2 - 1) * .55; }
        else if (L.surgeEnd) { L.surgeEnd = 0; L.surgeAt = now + between(t.surgeEvery); L.rest = boltPoints(L.h, t.amp * .55, Math.random); }
      }
      if (mode === "rest") {
        if (L.mode !== "rest") { L.g.innerHTML = restFrame(L.c, L.rest, L.cs, L.gs); L.g.classList.add("is-rest"); L.mode = "rest"; }
        continue;
      }
      if (L.mode === mode && now < L.next) continue;
      if (L.mode === "rest") L.g.classList.remove("is-rest");
      L.mode = mode;
      const reach = mode === "strike" ? L.reach : 1;
      L.g.innerHTML = (mode === "strike" && reach < 1 ? restFrame(L.c, L.rest, L.cs, L.gs) : "") + boltFrame(L.c, L.h, L.cs, L.gs, Math.random, s, mode === "stall", reach);
      L.next = now + (mode === "strike" ? (reach < 1 ? 16 : 34) : mode === "stall" ? 46 : between(t.tick));
    }
  }

  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.target && m.target.closest && m.target.closest(".pn-combo-arc-host")) continue;
      if (m.type === "attributes") continue;
      schedule(); return;
    }
  }).observe(document.documentElement, {childList: true, subtree: true});
  if (typeof addEventListener === "function") {
    addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", wake);
  }
  if (reduced && reduced.addEventListener) reduced.addEventListener("change", () => { lives.forEach(L => { L.mode = ""; }); wake(); schedule(); });
  schedule();
})();

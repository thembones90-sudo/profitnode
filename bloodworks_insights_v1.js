"use strict";

/*
  PROFITNODE — Bloodworks insights v1 (Rig Assembly editor)

  Five additions to the rig editor. Every rule applies to every rig, never to one named build.
    Next upgrade   For the current CPU / GPU / motherboard, finds the swap that adds the most rig performance per
                   euro: every rated GPU, and every rated CPU that fits the board's socket, priced with RADAR's own
                   Serbian asking-price estimates (price forge, then seeds). Net cost subtracts the resale estimate
                   of the part it replaces. Only swaps that keep Build Check free of new conflicts are offered. A
                   better part already in the Parts Vault (In storage) comes first, with "Use it". "Hunt on RADAR"
                   saves a newest-first KupujemProdajem search for that part as a RADAR hunting ground.
    Power          Estimated peak draw: GPU board power from the GPU/PSU requirements catalog, CPU from its class,
                   plus board, memory, drives and fans, against the PSU's wattage.
    Bench test     A pre-sale checklist saved on the rig (rig.benchTest): boots, BIOS, stress test with minutes and
                   peak temperatures, memory test, storage health, fans and ports, each with the date it was done.
                   "Copy listing text" adds a "tested before sale" line in the chosen language.
    Sale history   Pricing shows what your sold rigs and builds of the same gear tier went for (range, typical price,
                   days from start to sale) with "Use this price".
    Build clock    The header says how long the build has been running and how much is in owned parts; a build that
                   is not complete and has had no new part for 14 days says so.
  Page order and polish (v2): the three advice folds sit in their own card right under Components; the
  budget planner shows in the main column only while it is open (the side card's "Open planner" is the one
  entry point); rig performance and gear tier leave Pricing (Build rating already shows them); all-caps
  summaries, the Build health state and editor notices read in sentence case (acronyms and the rig's own
  name kept as typed).
*/
(function installBloodworksInsightsV1(){
  if (typeof ROUTES === "undefined" || globalThis.PN_BW_INSIGHTS) return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route) return;

  const esc = s => typeof escHtml === "function" ? escHtml(s) : String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const FX = () => (globalThis.PN_FX && PN_FX.EUR_RSD) || 117.5;
  const eur = rsd => (Number(rsd) || 0) / FX();
  const eurTxt = v => { const r = Math.round(v); return "€" + r.toLocaleString("en-IE"); };
  const dayMs = 864e5;
  const isoDay = d => { const t = Date.parse(String(d || "").slice(0, 10)); return isFinite(t) ? t : null; };
  const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  const fmtDate = t => { const d = new Date(t); return d.getUTCDate() + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][d.getUTCMonth()]; };
  const resolved = (rig, k) => { try { return rigSlotResolved(rig.slots[k], k); } catch (_e) { return null; } };
  const entryOf = (rig, k) => { const r = resolved(rig, k); return r && r.pn ? r.pn.data : null; };
  const label = e => ((e.brand || "") + " " + (e.model || e.series || "")).trim();

  /* ---------- prices (RADAR estimates, EUR) ---------- */
  function priceOf(cat, e){
    const R = globalThis.PN_RADAR_ENGINE;
    if (!R || !e) return null;
    const m = String(e.model || "");
    if (cat === "GPU") {
      const f = R.gpuPriceForge && R.gpuPriceForge[m];
      if (f) return {eur: Number(f[0]), basis: "price forge"};
      const s = R.seeds && R.seeds.gpu && R.seeds.gpu[m];
      return s != null ? {eur: Number(s), basis: "RADAR seed"} : null;
    }
    const s = R.seeds && R.seeds.cpu && R.seeds.cpu[m];
    return s != null ? {eur: Number(s), basis: "RADAR seed"} : null;
  }

  /* ---------- next upgrade ---------- */
  const failCount = rig => { try { return (buildCheckModel(rig).counts || {}).FAIL || 0; } catch (_e) { return 99; } };
  const profile = rig => { try { return rigHardwareProfile(rig); } catch (_e) { return null; } };
  function swapped(rig, k, slot){ const r = Object.assign({}, rig, {slots: Object.assign({}, rig.slots)}); r.slots[k] = slot; return r; }
  const planned = (k, e) => ({kind: "PLANNED", catalogType: k, label: label(e), cost: 0, currency: "RSD"});
  let upCache = {key: "", val: null};

  function upgradeModel(rig){
    const base = profile(rig);
    if (!base || !base.complete) return {state: "incomplete"};
    const partOf = sl => sl ? [sl.kind, sl.catalogType || "", sl.label || "", sl.inventoryItemId || "", (sl.inventoryItemIds || []).join(","), sl.ram ? JSON.stringify(sl.ram) : ""] : null;
    const key = JSON.stringify(["CPU", "GPU", "MOBO", "PSU", "RAM", "STORAGE", "CASE", "COOLER"].map(k => partOf(rig.slots[k]))) + "|" + Store.all("inventory").length + "|" + ((globalThis.HardwareCatalog || {}).status || "");
    if (upCache.key === key) return upCache.val;
    const fails0 = failCount(rig), board = entryOf(rig, "MOBO"), socket = board && board.socket;
    const out = {state: "ok", base, vault: [], picks: [], excluded: 0};
    const consider = (k, e, slot, src) => {
      const trial = swapped(rig, k, slot), p = profile(trial);
      if (!p || !p.complete) return null;
      const gain = p.performance - base.performance;
      if (!(gain >= 5)) return null;
      return {k, e, slot, trial, p, gain, tierUp: p.tierIndex - base.tierIndex, src};
    };
    /* the Parts Vault first: parts already owned and sitting in storage cost no new cash */
    Store.all("inventory").filter(it => it.status === "IN_STORAGE" && !globalThis.PN_BUNDLE?.reserved(it.id) && (it.category === "GPU" || it.category === "CPU")).forEach(it => {
      const k = it.category, cur = rig.slots[k];
      if (cur && cur.inventoryItemId === it.id) return;
      const c = consider(k, null, {kind: "INVENTORY", inventoryItemId: it.id}, "vault");
      if (!c) return;
      if (failCount(c.trial) > fails0) { out.excluded++; return; }
      c.item = it; c.name = ((it.manufacturer || "") + " " + (it.model || "")).trim();
      out.vault.push(c);
    });
    out.vault.sort((a, b) => b.gain - a.gain);
    /* the market: every rated part with a RADAR price */
    const list = [];
    [["GPU", (HardwareCatalog.gpus || [])], ["CPU", (HardwareCatalog.cpus || []).filter(c => !socket || !c.platform || String(c.platform).toUpperCase() === String(socket).toUpperCase())]].forEach(([k, entries]) => {
      const now = entryOf(rig, k), nowPrice = priceOf(k, now);
      entries.forEach(e => {
        if (!e || e.availability_status === "DOCUMENTED_UNRELEASED" || e === now) return;
        if (now && !(Number(e.overall) > Number(now.overall))) return;
        const price = priceOf(k, e);
        if (!price || !(price.eur > 0)) return;
        const c = consider(k, e, planned(k, e), "market");
        if (!c) return;
        const r = resolved(c.trial, k);
        if (!r || !r.pn || r.pn.data !== e) return;
        c.price = price; c.resale = nowPrice; c.net = Math.max(5, price.eur - (nowPrice ? nowPrice.eur : 0));
        c.value = c.gain / c.net;
        list.push(c);
      });
    });
    list.sort((a, b) => b.value - a.value);
    for (const c of list) {
      if (out.picks.length >= 3) break;
      if (out.picks.some(p => p.k === c.k && p.e.model === c.e.model)) continue;
      if (failCount(c.trial) > fails0) { out.excluded++; continue; }
      out.picks.push(c);
    }
    /* one bigger step if none of the value picks moves the rig up a tier */
    if (!out.picks.some(p => p.tierUp > 0)) {
      const jump = list.filter(c => c.tierUp > 0).sort((a, b) => a.net - b.net).find(c => failCount(c.trial) <= fails0);
      if (jump) { jump.isJump = true; out.picks.push(jump); }
    }
    upCache = {key, val: out};
    return out;
  }

  const NAME = {CPU: "CPU", GPU: "GPU"};
  const tierName = i => (globalThis.PN_GEAR_TIERS && PN_GEAR_TIERS[i]) || "";
  const tierWord = i => { const t = tierName(i); return t ? t.charAt(0) + t.slice(1).toLowerCase() : ""; };
  function huntUrl(e){ return "https://www.kupujemprodajem.com/pretraga?keywords=" + encodeURIComponent(String(e.model || "").replace(/\s*\d+\s*GB\b/i, "").trim().toLowerCase()) + "&order=posted%20desc"; }

  function upgradeHtml(rig){
    const m = upgradeModel(rig);
    if (m.state !== "ok") return {status: "Needs a rated CPU, GPU and motherboard", body: '<p class="bwi-note">Pick a rated CPU, GPU and motherboard to see the best next upgrade.</p>'};
    const b = m.base, rows = [];
    const gap = Number(b.cpu.tierIndex) - Number(b.gpu.tierIndex);
    const balance = Math.abs(gap) >= 2 ? (gap > 0 ? "GPU is " + gap + " tiers behind CPU" : "CPU is " + (-gap) + " tiers behind GPU")
      : "CPU and GPU are within one hardware tier";
    const balanceHtml = '<p class="bwi-balance"><b>Build balance</b> · ' + balance + (b.warnings && b.warnings.length ? ' · ' + esc(b.warnings[0]) : '') + '</p>';
    m.vault.slice(0, 2).forEach(c => {
      rows.push('<div class="bwi-up is-vault"><div class="bwi-up-main"><span class="bwi-up-k">' + NAME[c.k] + '</span><b>' + esc(c.name) + '</b><span class="bwi-tag is-vault">In your Parts Vault</span></div>' +
        '<div class="bwi-up-facts"><span>Estimated +' + Math.round(c.gain) + ' rating</span>' + (c.tierUp > 0 ? '<span class="bwi-up-tier">' + tierWord(b.tierIndex) + ' → ' + tierWord(c.p.tierIndex) + '</span>' : "") + '<span>€0 new cash · owned cost stays in build cost</span><span>No new Build Check failure</span></div>' +
        '<div class="bwi-up-act"><button type="button" class="bwi-btn is-primary" data-rig-slot-quickfill="' + c.k + ":" + esc(c.item.id) + '">Use it</button></div></div>');
    });
    m.picks.forEach(c => {
      rows.push('<div class="bwi-up"><div class="bwi-up-main"><span class="bwi-up-k">' + NAME[c.k] + '</span><b>' + esc(label(c.e)) + '</b>' + (c.isJump ? '<span class="bwi-tag">Next tier</span>' : "") + '</div>' +
        '<div class="bwi-up-facts"><span>Estimated +' + Math.round(c.gain) + ' rating</span>' + (c.tierUp > 0 ? '<span class="bwi-up-tier">' + tierWord(b.tierIndex) + ' → ' + tierWord(c.p.tierIndex) + '</span>' : "") +
        '<span>~' + eurTxt(c.price.eur) + ' asking estimate' + (c.resale ? ' · ~' + eurTxt(c.net) + ' net if yours sells at its estimate' : "") + '</span><span>No new Build Check failure</span></div>' +
        '<div class="bwi-up-act"><button type="button" class="bwi-btn" data-bwi-hunt="' + esc(c.k + "|" + c.e.model) + '" data-bwi-hunt-url="' + esc(huntUrl(c.e)) + '" data-bwi-hunt-name="' + esc(label(c.e)) + '">Hunt on RADAR</button></div></div>');
    });
    const first = m.vault[0] || m.picks[0];
    const status = !first ? "No worthwhile swap found"
      : first.src === "vault" ? "In vault: " + esc(first.name) + " · +" + Math.round(first.gain)
      : NAME[first.k] + " → " + esc(String(first.e.model).replace(/\s*\d+\s*GB\b/i, "")) + " · +" + Math.round(first.gain) + " · ~" + eurTxt(first.resale ? first.net : first.price.eur) + (first.resale ? " net" : "");
    const body = rows.length
      ? balanceHtml + rows.join("") + '<p class="bwi-note">Rating gains are estimates, not benchmarks. Ranked by estimated gain per euro. Prices are RADAR\'s Serbian asking-price estimates; net assumes your old part sells at its estimate. Check the actual model, price and PSU before buying. ' + (m.excluded ? m.excluded + " stronger option" + (m.excluded > 1 ? "s were" : " was") + " left out because Build Check would add a conflict (often the PSU)." : "Shown options add no Build Check failure.") + '</p>'
      : balanceHtml + '<p class="bwi-note">Nothing priced gives at least +5 estimated rating without a new Build Check conflict.</p>';
    return {status, body};
  }

  /* ---------- power ---------- */
  function cpuWatts(e, name){
    const m = String((e && e.model) || name || "");
    if (/threadripper/i.test(m)) return 280;
    if (/x3d/i.test(m)) return 120;
    if (/\bFX[- ]?\d/i.test(m)) return 125;
    if (/ryzen\s*9/i.test(m)) return /\d{4}X\b/i.test(m) ? 160 : 110;
    if (/ryzen\s*7/i.test(m)) return /\d{4}X\b/i.test(m) ? 130 : 90;
    if (/ryzen/i.test(m)) return 88;
    if (/i9[- ]/i.test(m)) return /K[FS]?\b/i.test(m) ? 220 : 130;
    if (/i7[- ]/i.test(m)) return /K[FS]?\b/i.test(m) ? 180 : 110;
    if (/i[35][- ]/i.test(m)) return /\d{3,5}T\b/i.test(m) ? 35 : /K[FS]?\b/i.test(m) ? 150 : 85;
    return 90;
  }
  function powerModel(rig){
    const g = resolved(rig, "GPU"), c = resolved(rig, "CPU"), p = resolved(rig, "PSU");
    if (!g || !c) return null;
    let req = null; try { req = typeof gpuPsuRequirement === "function" ? gpuPsuRequirement(g) : null; } catch (_e) {}
    const gpuW = req && Number(req.board_power_w) || null;
    const cpuW = cpuWatts(c.pn && c.pn.data, c.label);
    let rest = 35 + 10;
    const ram = rig.slots.RAM, mods = ram && ram.ram && Number(ram.ram.moduleCount) || 2;
    rest += 4 * mods;
    Object.keys(rig.slots).filter(k => /^STORAGE/.test(k) && rig.slots[k] && rig.slots[k].kind !== "EMPTY").forEach(k => { const t = String((rig.slots[k].label || "")).toUpperCase(); rest += /HDD|\bRPM\b/.test(t) ? 8 : 6; });
    let psuW = null; try { psuW = typeof psuResolvedWattage === "function" ? psuResolvedWattage(p) : null; } catch (_e) {}
    const total = gpuW ? Math.round((gpuW + cpuW + rest) / 5) * 5 : null;
    return {gpuW, cpuW, rest, total, psuW, load: total && psuW ? total / psuW : null, gpuName: g.label, cpuName: c.label};
  }
  function powerHtml(rig){
    const m = powerModel(rig);
    if (!m) return {status: "Needs a CPU and GPU", body: '<p class="bwi-note">Add a CPU and a GPU to estimate the power draw.</p>'};
    if (!m.total) return {status: "GPU power unknown", body: '<p class="bwi-note">This GPU is not in the GPU/PSU requirements catalog, so its draw can\'t be estimated.</p>'};
    const pct = m.load != null ? Math.round(m.load * 100) : null;
    const verdict = pct == null ? "No PSU wattage" : pct > 95 ? "Over the PSU's rating" : pct > 80 ? "Tight" : pct > 60 ? "Comfortable" : "Plenty of headroom";
    const tone = pct == null ? "" : pct > 95 ? "bad" : pct > 80 ? "warn" : "ok";
    const bar = pct == null ? "" : '<div class="bwi-meter" data-tone="' + tone + '"><i style="width:' + Math.min(100, pct) + '%"></i></div>';
    const body = '<div class="bwi-power"><div class="bwi-power-head"><b>~' + m.total + ' W</b><span>' + (m.psuW ? "of " + m.psuW + " W · " + pct + "% load" : "no PSU wattage") + '</span><em data-tone="' + tone + '">' + verdict + '</em></div>' + bar +
      '<div class="bwi-power-rows"><span>GPU</span><b>' + Math.round(m.gpuW) + ' W</b><span>CPU</span><b>~' + m.cpuW + ' W</b><span>Board, memory, drives, fans</span><b>~' + m.rest + ' W</b></div>' +
      '<p class="bwi-note">Gaming peak estimate. GPU is the board power from the GPU/PSU requirements catalog; CPU comes from its class. Under 80% load leaves room for spikes and PSU ageing.</p></div>';
    return {status: "~" + m.total + " W" + (pct != null ? " · " + pct + "% of " + m.psuW + " W · " + verdict : ""), body};
  }

  /* ---------- bench test ---------- */
  const BENCH = [
    {k: "post", t: "Boots to the OS", sr: "uredno se pali i podiže sistem", en: "boots cleanly"},
    {k: "bios", t: "BIOS updated", sr: "BIOS ažuriran", en: "BIOS updated"},
    {k: "stress", t: "Stress test", stress: true},
    {k: "mem", t: "Memory test clean", sr: "test memorije bez grešaka", en: "memory test clean"},
    {k: "disk", t: "Storage health good (SMART)", sr: "disk ispravan (SMART)", en: "storage health good"},
    {k: "ports", t: "Fans, USB and audio ports work", sr: "ventilatori, USB i audio portovi provereni", en: "fans, USB and audio ports checked"}
  ];
  const benchOf = rig => (rig && rig.benchTest && typeof rig.benchTest === "object") ? rig.benchTest : {};
  const done = (b, it) => { const v = b[it.k]; return !!(v && (it.stress ? Number(v.minutes) > 0 : v.ok)); };
  function benchHtml(rig){
    const b = benchOf(rig), n = BENCH.filter(it => done(b, it)).length;
    const dates = BENCH.map(it => b[it.k] && done(b, it) ? isoDay(b[it.k].at) : null).filter(Boolean);
    const last = dates.length ? Math.max.apply(null, dates) : null;
    const status = n === 0 ? "Not tested · 0 of " + BENCH.length : n === BENCH.length ? "Tested " + fmtDate(last) + " · all " + BENCH.length + " checks" : n + " of " + BENCH.length + " checks · last " + fmtDate(last);
    const rows = BENCH.map(it => {
      const v = b[it.k] || {}, ok = done(b, it), when = ok && v.at ? '<em>' + fmtDate(isoDay(v.at)) + '</em>' : "";
      if (it.stress) return '<div class="bwi-bench-row is-stress' + (ok ? " is-done" : "") + '"><span class="bwi-check" aria-hidden="true"></span><span class="bwi-bench-t">Stress test</span>' +
        '<label><input type="number" min="0" step="5" inputmode="numeric" data-bwi-bench="stress.minutes" value="' + (Number(v.minutes) > 0 ? Number(v.minutes) : "") + '" placeholder="min"><span>min</span></label>' +
        '<label><span>CPU max</span><input type="number" min="0" max="120" inputmode="numeric" data-bwi-bench="stress.cpuMax" value="' + (Number(v.cpuMax) > 0 ? Number(v.cpuMax) : "") + '" placeholder="°C"></label>' +
        '<label><span>GPU max</span><input type="number" min="0" max="120" inputmode="numeric" data-bwi-bench="stress.gpuMax" value="' + (Number(v.gpuMax) > 0 ? Number(v.gpuMax) : "") + '" placeholder="°C"></label>' + when + '</div>';
      return '<label class="bwi-bench-row' + (ok ? " is-done" : "") + '"><input type="checkbox" class="bwi-sr" data-bwi-bench="' + it.k + '.ok"' + (ok ? " checked" : "") + '><span class="bwi-check" aria-hidden="true"></span><span class="bwi-bench-t">' + it.t + '</span>' + when + '</label>';
    }).join("");
    return {status, body: '<div class="bwi-bench">' + rows + '</div><p class="bwi-note">Saved with the rig. Copy listing text adds what was tested, in the listing language.</p>'};
  }
  function benchLine(rig, lang){
    const b = benchOf(rig), sr = lang === "sr", parts = [];
    BENCH.forEach(it => {
      if (!done(b, it)) return;
      if (it.stress) {
        const v = b.stress, t = [];
        if (Number(v.cpuMax) > 0) t.push("CPU " + (sr ? "maks. " : "max ") + Math.round(v.cpuMax) + "°C");
        if (Number(v.gpuMax) > 0) t.push("GPU " + (sr ? "maks. " : "max ") + Math.round(v.gpuMax) + "°C");
        parts.push(Math.round(v.minutes) + " min " + (sr ? "stres test" : "stress test") + (t.length ? " (" + t.join(", ") + ")" : ""));
      } else parts.push(sr ? it.sr : it.en);
    });
    if (!parts.length) return "";
    return (sr ? "Testiran pre prodaje: " : "Tested before sale: ") + parts.join(", ") + ".";
  }
  function setBench(path, value){
    const rig = state.rigDraft;
    if (!rig) return;
    const [k, f] = path.split(".");
    const b = rig.benchTest && typeof rig.benchTest === "object" ? rig.benchTest : (rig.benchTest = {});
    const cur = Object.assign({}, b[k] || {});
    if (f === "ok") cur.ok = !!value; else { const n = Number(value); cur[f] = isFinite(n) && n > 0 ? n : null; }
    const it = BENCH.find(x => x.k === k), isDone = it.stress ? Number(cur.minutes) > 0 : cur.ok;
    cur.at = isDone ? (cur.at || new Date().toISOString().slice(0, 10)) : null;
    b[k] = cur;
  }

  /* ---------- sale history ---------- */
  function soldRecords(currentId){
    const out = [];
    const days = (a, b) => { const x = isoDay(a), y = isoDay(b); return x != null && y != null && y >= x ? Math.round((y - x) / dayMs) : null; };
    const sales = Store.all("sales");
    Store.all("rigs").forEach(r => {
      if (!r || r.id === currentId || r.status !== "SOLD") return;
      const rec = sales.find(s => s && s.rigId === r.id && Number(s.buyerPrice) > 0);
      if (!rec && r.bundleSale) return;
      let rsd = rec ? (rec.bundle ? Number(rec.bundle.coreRevenue) : Number(rec.buyerPrice)) : Number(r.salePrice);
      if (!(rsd > 0)) return;
      if (rec) { try { rsd = convert(rsd, rec.currency || "RSD", "RSD"); } catch (_e) {} }
      const p = profile(r);
      if (p && p.complete) out.push({name: (r.family || "Rig") + (r.variantName && r.variantName !== "MAIN" ? " / " + r.variantName : ""), tier: p.tierIndex, rsd, days: days((rec && rec.referenceStartDate) || r.createdAt || r.assembledAt, (rec && rec.saleDate) || r.saleDate)});
    });
    Store.all("projects").forEach(pr => {
      if (!pr || !pr.slots) return;
      const sale = sales.find(s => s.projectId === pr.id && Number(s.buyerPrice) > 0);
      if (!sale) return;
      const slots = {};
      Object.keys(pr.slots).forEach(k => {
        const s = pr.slots[k];
        if (!s) return;
        slots[k] = s.kind ? s : s.inventoryItemId ? {kind: "INVENTORY", inventoryItemId: s.inventoryItemId} : s.label ? {kind: "PLANNED", catalogType: k, label: s.label} : null;
      });
      const p = profile({slots});
      if (!p || !p.complete) return;
      let rsd = Number(sale.buyerPrice);
      try { rsd = convert(rsd, sale.currency || "RSD", "RSD"); } catch (_e) {}
      out.push({name: pr.name || "Build", tier: p.tierIndex, rsd, days: days(sale.referenceStartDate || pr.createdAt, sale.saleDate)});
    });
    return out;
  }
  function historyHtml(rig){
    const p = profile(rig);
    if (!p || !p.complete) return "";
    const all = soldRecords(rig.id);
    let same = all.filter(r => r.tier === p.tierIndex), scope = "same";
    if (!same.length) { same = all.filter(r => Math.abs(r.tier - p.tierIndex) === 1); scope = "near"; }
    if (!same.length) return '<div class="bwi-hist is-empty"><span class="bwi-hist-k">From your sales</span><p>No sold ' + tierWord(p.tierIndex) + ' rigs to compare yet.</p></div>';
    const prices = same.map(r => r.rsd).sort((a, b) => a - b), mid = prices[Math.floor((prices.length - 1) / 2)] + (prices.length % 2 ? 0 : (prices[prices.length / 2] - prices[(prices.length - 1) >> 1]) / 2);
    const dd = same.map(r => r.days).filter(d => d != null), avgDays = dd.length ? Math.round(dd.reduce((a, b) => a + b, 0) / dd.length) : null;
    const use = Math.round(eur(mid) / 5) * 5, useRsd = Math.round(use * FX());
    const range = prices.length > 1 ? eurTxt(eur(prices[0])) + "–" + eurTxt(eur(prices[prices.length - 1])) : eurTxt(eur(prices[0]));
    const who = scope === "same" ? "Your " + tierWord(p.tierIndex) + " rigs sold for" : "Closest: your " + same.map(r => tierWord(r.tier)).filter((t, i, a) => a.indexOf(t) === i).join(" / ") + " rigs sold for";
    const names = same.map(r => r.name).slice(0, 4).join(", ") + (same.length > 4 ? "…" : "");
    return '<div class="bwi-hist"><span class="bwi-hist-k">From your sales</span><p>' + who + ' <b>' + range + '</b>' + (avgDays != null ? ' · about ' + avgDays + ' day' + (avgDays === 1 ? "" : "s") + ' from start to sale' : "") + '</p>' +
      '<div class="bwi-hist-foot"><small title="' + esc(names) + '">' + same.length + ' sale' + (same.length === 1 ? "" : "s") + ' · typical ' + eurTxt(eur(mid)) + '</small><button type="button" class="bwi-btn" data-bw-apply-sale="' + useRsd + '">Use ' + eurTxt(use) + '</button></div></div>';
  }

  /* ---------- build clock ---------- */
  const CORE = ["CPU", "GPU", "RAM", "MOBO", "PSU", "CASE", "COOLER", "STORAGE"];
  function nextAction(rig){
    const check = buildCheckModel(rig);
    const failed = (check.findings || []).find(f => f.status === "FAIL");
    if (failed) return {title:"Resolve build conflict", detail:failed.label + (failed.detail ? " · " + failed.detail : "")};
    const required = [["CPU","CPU"],["MOBO","motherboard"],["RAM","memory"],["PSU","power supply"],["STORAGE","storage"]];
    const missing = required.find(([k]) => !(rig.slots && rig.slots[k] && rig.slots[k].kind !== "EMPTY") && !(globalThis.PN_RIG_SCOPE && PN_RIG_SCOPE.isLocked(rig, k)));
    if (missing) return {title:"Choose " + missing[1], detail:"This part is still missing from the rig."};
    const unverified = (check.findings || []).find(f => f.status === "UNVERIFIED" || f.status === "WARN");
    if (unverified) return {title:"Verify " + unverified.label.toLowerCase(), detail:unverified.detail || "Check this before assembly."};
    const nextTest = BENCH.find(it => !done(benchOf(rig), it));
    if (nextTest) return {title:"Test: " + nextTest.t, detail:"The bench checklist records this on the rig."};
    if (!(Number(rig.expectedSalePrice) > 0)) return {title:"Set a sale target", detail:"Add an expected sale price to see the commercial result."};
    return {title:"Ready to review", detail:"Parts, Build Check, tests and sale target are recorded."};
  }
  function nextActionHtml(rig){
    const a = nextAction(rig);
    return '<div class="bwi-next" aria-label="Next rig action"><span>Next action</span><b>' + esc(a.title) + '</b><small>' + esc(a.detail) + '</small></div>';
  }
  function clockHtml(rig){
    if (!rig || rig.status === "SOLD") return "";
    const owned = [];
    Object.keys(rig.slots || {}).forEach(k => { try { rigInventoryItemIds(rig.slots[k]).forEach(id => { const it = Store.get("inventory", id); if (it) owned.push(it); }); } catch (_e) {} });
    const starts = owned.map(it => isoDay(it.purchaseDate)).concat([isoDay(rig.createdAt)]).filter(v => v != null);
    if (!starts.length) return "";
    const start = Math.min.apply(null, starts), day = Math.max(1, Math.floor((today() - start) / dayMs) + 1);
    let basis = 0; try { basis = globalThis.PN_BUDGET ? Number(PN_BUDGET.rigModel(rig).ownedBasis) || 0 : 0; } catch (_e) {}
    const complete = CORE.every(k => rig.slots[k] && rig.slots[k].kind && rig.slots[k].kind !== "EMPTY");
    const lastPart = owned.map(it => isoDay(it.purchaseDate)).filter(v => v != null);
    const quiet = lastPart.length ? Math.floor((today() - Math.max.apply(null, lastPart)) / dayMs) : Math.floor((today() - start) / dayMs);
    const stall = !complete && rig.status !== "ASSEMBLED" && quiet >= 14;
    return '<span class="bwi-clock' + (stall ? " is-stall" : "") + '" title="Counted from the first owned part or the day the rig was saved">Day ' + day + (basis > 0 ? ' · ' + eurTxt(eur(basis)) + ' in owned parts' : "") + (stall ? ' · no new part in ' + quiet + ' days' : "") + '</span>';
  }


  function coreSelected(slot){
    if (!slot || slot.kind==="EMPTY") return false;
    return slot.kind==="INVENTORY" ? !!slot.inventoryItemId : !!String(slot.label || "").trim();
  }

  function buildAnchor(rig){
    const names = [];
    for (const k of ["CPU","GPU"]){
      const slot = rig?.slots?.[k];
      if (!coreSelected(slot)) continue;
      const part = rigSlotResolved(slot.kind==="PLANNED" ? {...slot,catalogType:k} : slot,"RSD",k);
      if (!part?.pn || (part.item && part.item.category!==k)) return "";
      names.push(part.label);
    }
    return names.join(" + ");
  }

  // Transient choices live outside the ledger. Only an explicit Use edits one draft slot.
  const pickerState = new WeakMap();
  const partNames = {CPU:"CPU", GPU:"GPU", MOBO:"Motherboard", RAM:"RAM", PSU:"PSU", CASE:"Case", COOLER:"Cooler", STORAGE:"Primary storage"};
  function partOpen(rig,k){
    const s = rig.slots[k], scope = globalThis.PN_RIG_SCOPE;
    if (scope?.isLocked(rig,k) || (k==="RAM" && scope?.ramOwned(rig))) return false;
    if (!s || s.kind==="EMPTY") return true;
    if (s.kind==="INVENTORY") return !rigInventoryItemIds(s).length;
    return s.kind==="PLANNED" && !coreSelected(s) && !s.cost && !s.originalPrice && !s.ram;
  }
  function rated(rig,k){
    const s = rig.slots[k];
    if (!coreSelected(s)) return null;
    return rigSlotResolved(s.kind==="PLANNED" ? {...s,catalogType:k} : s,"RSD",k)?.pn;
  }
  function memoryFor(socket,board){
    if (socket==="AM5" || socket==="LGA1851") return "DDR5";
    if (socket==="LGA1700") return board ? (/\b(D4|DDR4)\b/i.test(board.model) ? "DDR4" : "DDR5") : "";
    if (["AM4","LGA1200","LGA1151"].includes(socket)) return "DDR4";
    return "";
  }
  function partOptions(rig,k,target){
    const h = HardwareCatalog, cpu=rated(rig,"CPU")?.data, board=rated(rig,"MOBO")?.data;
    const socket = cpu?.platform || board?.socket;
    const ramType = rig.slots.RAM?.ram?.technology || resolved(rig,"RAM")?.pn?.data?.technology;
    const generation = memoryFor(socket,board);
    const pool = {CPU:h.cpus,GPU:h.gpus,MOBO:h.boards,RAM:h.ramFamilies,PSU:h.psus,CASE:h.cases,COOLER:h.coolers,STORAGE:h.storage}[k];
    const gpu = resolved(rig,"GPU");
    const req = k==="PSU" && gpu && gpuPsuRequirement(gpu);
    const watts = Math.max(Number(req?.reference_minimum_psu_w)||0,Number(req?.pn_suggested_psu_min_w)||0,
      [450,450,550,650,750,850,1000][target] || 650);
    const candidates=[];
    for (const e of pool || []){
      if (!e.brand || !e.model || e.availability_status==="DOCUMENTED_UNRELEASED" || /generic|unknown/i.test(label(e))) continue;
      let hint="", bonus=0, ram;
      switch (k){
        case "CPU":
          if ((socket && e.platform!==socket) || (!socket && !memoryFor(e.platform,board) && e.platform!=="LGA1700")) continue;
          if (ramType && memoryFor(e.platform,board) && ramType!==memoryFor(e.platform,board)) continue;
          hint=e.platform;
          if (/^(Ryzen 5 5600|Core i5-12400F|Ryzen 5 3600|Ryzen 5 7600|Ryzen 7 7800X3D)$/i.test(e.model)) bonus=10;
          break;
        case "GPU":
          if (!/^(RTX|GTX|RX|Arc )/i.test(e.model) || /mobile|laptop|blower/i.test(e.model)) continue;
          hint=e.vram_gb ? e.vram_gb+" GB VRAM" : "";
          if (/^(RTX 3060 12GB|RX 6600 XT |RX 6700 XT |RTX 4060 |RX 6650 XT |RTX 3060 Ti )/i.test(e.model)) bonus=10;
          break;
        case "MOBO":
          if (!socket || e.socket!==socket || (ramType && memoryFor(socket,e) && memoryFor(socket,e)!==ramType)) continue;
          if (socket==="AM4" && /Ryzen [3579] [12]\d{3}/i.test(cpu?.model) && /B550|A520/i.test(e.chipset)) continue;
          hint=[socket,e.form_factor,"Check BIOS"].filter(Boolean).join(" / ");
          if (/^B(550|650|760|560|365)$/i.test(e.chipset)) bonus=8;
          if (/TOMAHAWK|BAZOOKA|PRO4|TUF GAMING/i.test(e.model)) bonus+=2;
          break;
        case "RAM": {
          if (!generation || e.technology!==generation || !/Vengeance|Fury Beast|Ripjaws|Vulcan|Flare X|Trident Z/i.test(e.model) || /ECC|RDIMM|SO.?DIMM/i.test(e.model)) continue;
          const d5=generation==="DDR5", per=d5 || target>=4 ? 16 : 8;
          ram={technology:generation,moduleCount:2,perModuleCapacity:per,totalCapacity:2*per,speed:d5?5600:3200,casLatency:d5?36:16,matchedKit:true};
          hint="2 x "+per+" GB "+generation+"-"+ram.speed+" CL"+ram.casLatency;
          if (/Fury Beast|LPX|Ripjaws V$/i.test(e.model)) bonus=8;
          break;
        }
        case "PSU":
          if (!e.brand || !["APPROVED","ACCEPTABLE"].includes(e.safety_status) || !/80\s*(PLUS|\+)/i.test(e.efficiency_cert) ||
              e.wattage_w<watts || e.wattage_w>watts+200 || e.form_factor!=="ATX" || e.model.includes("/")) continue;
          hint=e.efficiency_cert+(gpu && req ? " / Check connectors" : " / Estimate until GPU verified");
          bonus=10-(e.wattage_w-watts)/25;
          if (/MWE Bronze V2|System Power 10|Focus GX|RMx /i.test(e.model)) bonus+=4;
          if (/variant|depending/i.test(e.efficiency_cert)) continue;
          break;
        case "STORAGE":
          if (e.drive_type!=="NVMe SSD" || e.capacity_gb<480 || e.capacity_gb>2048) continue;
          hint="NVMe SSD / Verify M.2 slot";
          bonus=Math.abs(e.capacity_gb-(target>=3?1000:500))<50?8:0;
          break;
        case "CASE":
          if (!e.caps?.formFactors?.includes("ATX")) continue;
          hint="ATX / GPU up to "+e.caps.maxGpuLengthMm+" mm";
          if (/GOOD|EXCELLENT/.test(e.caps.airflow)) bonus=5;
          break;
        case "COOLER":
          if (!socket || !e.caps?.sockets?.includes(socket==="LGA1151"?"LGA115X":socket) || e.caps.radiator || !e.caps.heightMm) continue;
          hint=socket+" / "+e.caps.heightMm+" mm";
          if (/AK400|Pure Rock 2|Hyper 212 Black/i.test(e.model)) bonus=5;
          break;
      }
      const tier = ram ? ramRating(ram)?.tierIndex : catalogTier(k,e);
      if (!Number.isInteger(tier)) continue;
      const distance=Math.abs(target-tier);
      if (distance>1 && ["CPU","GPU","MOBO"].includes(k)) continue;
      const slot={...planned(k,e),currency:rig.currency || "RSD",originalPrice:0,catalogKey:catalogKey(k,e)};
      if (e.model.toLowerCase().startsWith(e.brand.toLowerCase()+" ")) slot.label=e.model;
      if (ram) slot.ram=ram;
      candidates.push({slot,hint,tier,score:distance*100-bonus});
    }
    candidates.sort((a,b)=>a.score-b.score || a.slot.label.localeCompare(b.slot.label));
    const options=[], seen=new Set();
    const existingWarnings=new Set(buildCheckModel(rig).findings.filter(f=>f.status==="WARN").map(f=>f.id));
    for (const c of candidates.slice(0,40)){
      const name=c.slot.label.replace(/ (?:RGB|WIFI)(?: II)?$/i,"");
      if (seen.has(name)) continue;
      const trial=swapped(rig,k,c.slot);
      const match=resolved(trial,k);
      if (!match?.pn || match.pn.tierIndex!==c.tier) continue;
      const check=buildCheckModel(trial);
      if (check.counts.FAIL || check.findings.some(f=>f.status==="WARN" && !existingWarnings.has(f.id))) continue;
      if (k==="PSU" && !check.findings.some(f=>f.id==="PSU_SAFETY" && f.status==="PASS")) continue;
      seen.add(name);
      options.push(c);
      if (options.length===6) break;
    }
    return options;
  }

  function pickerFor(rig){
    const anchor=buildAnchor(rig);
    if (!anchor) return null;
    const key=JSON.stringify([anchor,rig.slots,rig.jobScope]);
    const old=pickerState.get(rig);
    if (old?.key===key) return old;
    const target=(rated(rig,"CPU") || rated(rig,"GPU")).tierIndex;
    const rows={};
    for (const k of Object.keys(partNames)){
      if (!partOpen(rig,k)) continue;
      const options=partOptions(rig,k,target);
      const prior=old?.rows[k], previous=prior?.options[prior.index]?.slot.label;
      const index=Math.max(0,options.findIndex(x=>x.slot.label===previous));
      rows[k]={options,index,skipped:prior?.skipped};
    }
    const picker={key,anchor,rows};
    pickerState.set(rig,picker);
    return picker;
  }
  function pickerRow(k,row){
    const x=row.options[row.index], count=row.options.length;
    const button=(action,title,content)=>'<button type="button" class="bwi-btn" data-pick="'+action+'" aria-label="'+title+' '+partNames[k]+'">'+content+'</button>';
    let detail="",actions="";
    if (row.skipped){
      detail="Skipped";
      actions=button("restore","Show","Show again");
    } else if (!x){
      detail=k==="MOBO" || k==="COOLER" ? "Choose a compatible CPU first" : k==="RAM" ? "Choose a motherboard to match the memory" : "No verified match";
    } else {
      detail='<b>'+esc(x.slot.label)+'</b><small><span class="pn-tier-text '+pnTierClass(pnTier(x.tier))+'">'+esc(pnTier(x.tier))+'</span>'+(x.hint?" &middot; "+esc(x.hint):"")+'</small>';
      if (count>1) actions=button("prev","Previous","&#8249;")+'<span>'+(row.index+1)+' / '+count+'</span>'+button("next","Next","&#8250;");
      actions+=button("skip","Skip","Skip")+button("use","Use","Use");
    }
    return '<div class="bwi-choice" data-part="'+k+'"><strong>'+partNames[k]+'</strong><div aria-live="polite">'+detail+'</div><div class="bwi-controls">'+actions+'</div></div>';
  }
  function pickerHtml(rig){
    const picker=pickerFor(rig);
    if (!picker) return {status:"Select a CPU or GPU first",body:"Choose a recognized CPU or GPU from the Vault or catalog."};
    const rows=Object.entries(picker.rows).map(([k,row])=>pickerRow(k,row)).join("");
    return {status:"Based on "+esc(picker.anchor),body:rows ?
      '<div class="bwi-options">'+rows+'</div><p class="bwi-note">Use adds one planned part. Enter your own price. Check fit and BIOS in Build Check.</p>' :
      '<p class="bwi-note">All primary slots are filled or locked.</p>'};
  }
  if (typeof document!=="undefined" && document.addEventListener) document.addEventListener("click",e=>{
    const btn=e.target.closest?.("[data-pick]"), el=btn?.closest(".bwi-choice");
    if (!el || state.route!=="rigbuild") return;
    const rig=state.rigDraft, k=el.dataset.part, action=btn.dataset.pick;
    const old=pickerState.get(rig), picker=pickerFor(rig), row=picker?.rows[k];
    if (old!==picker || !row || !partOpen(rig,k)) return render();
    if (action==="use"){
      const option=row.options[row.index];
      if (!option || row.skipped || buildCheckModel(swapped(rig,k,option.slot)).counts.FAIL) return;
      rig.slots[k]=JSON.parse(JSON.stringify(option.slot));
      state.rigCompactPanels={...state.rigCompactPanels,suggest:true};
      const top=el.closest("[data-rig-fold]").getBoundingClientRect().top;
      render();
      const panel=document.querySelector('[data-rig-fold="suggest"]');
      const scroller=panel?.closest(".content");
      if (scroller) scroller.scrollTop+=panel.getBoundingClientRect().top-top;
      return;
    }
    if (action==="next" || action==="prev") row.index=(row.index+(action==="next"?1:-1)+row.options.length)%row.options.length;
    else row.skipped=action==="skip";
    const parent=el.parentElement;
    el.outerHTML=pickerRow(k,row);
    parent.querySelector('[data-part="'+k+'"] [data-pick="'+(action==="skip"?"restore":action==="restore"?"skip":action)+'"]')?.focus({preventScroll:true});
  });
  /* ---------- placing everything ---------- */
  const fold = (key, title, x) => {
    const map = state.rigCompactPanels || {}, open = map[key] ?? (key==="suggest" && !!buildAnchor(state.rigDraft) && ["CPU","GPU"].filter(k=>coreSelected(state.rigDraft.slots[k])).length===1);
    return '<details class="pn-rig-fold pn-rig-fold-' + key + ' bwi-fold" data-rig-fold="' + key + '"' + (open ? " open" : "") + '><summary><b>' + title + '</b><span>' + x.status + '</span><i>' + (open ? "COLLAPSE" : "EXPAND") + '</i></summary><div class="bwi-body">' + x.body + '</div></details>';
  };
  function decorate(html){
    const rig = state.rigDraft;
    if (!rig || html.indexOf("bw-health") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content.querySelector('.pn-rig-cmd.content[data-rig-view="editor"]');
    if (!root) return html;
    const panel = root.querySelector(".bw-ws-main>.panel") || root.querySelector(".bw-health");
    if (panel && !root.querySelector(".bwi-next")) panel.insertAdjacentHTML("beforebegin", nextActionHtml(rig));
    if (panel && !root.querySelector(".bw-advice")) {
      let add = "";
      if (["PLANNED","BUILDING"].includes(rig.status)) add += fold("suggest","Suggested build",pickerHtml(rig));
      try { add += fold("upgrade", "Next upgrade", upgradeHtml(rig)); } catch (e) { if (typeof console !== "undefined") console.error("next upgrade skipped:", e); }
      try { add += fold("power", "Power", powerHtml(rig)); } catch (_e) {}
      try { add += fold("bench", "Bench test", benchHtml(rig)); } catch (_e) {}
      panel.insertAdjacentHTML("afterend", '<section class="bw-health bw-advice" aria-label="Advice">' + add + "</section>");
    }
    calm(root, tpl.content, rig);
    const pricing = root.querySelector(".pn-rig-results-primary");
    if (pricing && !pricing.querySelector(".bwi-hist")) {
      let h = ""; try { h = historyHtml(rig); } catch (_e) {}
      if (h) {
        const sale = pricing.querySelector('[data-rig-field="expectedSalePrice"]');
        let anchor = sale; while (anchor && anchor.parentElement && anchor.parentElement !== pricing) anchor = anchor.parentElement;
        if (anchor && anchor.parentElement === pricing) anchor.insertAdjacentHTML("afterend", h); else pricing.insertAdjacentHTML("afterbegin", h);
      }
    }
    const top = tpl.content.querySelector('.pn-rig-cmd-top[data-rig-view="editor"]') || document.querySelector('.pn-rig-cmd-top[data-rig-view="editor"]');
    const sub = top && top.querySelector(".sub");
    if (sub && tpl.content.contains(sub) && !sub.querySelector(".bwi-clock")) { const c = clockHtml(rig); if (c) sub.insertAdjacentHTML("beforeend", c); }
    return tpl.innerHTML;
  }
  /* ---------- sentence case for shouted text ---------- */
  const KEEP = {CPU:"CPU",GPU:"GPU",RAM:"RAM",PSU:"PSU",SSD:"SSD",HDD:"HDD",NVME:"NVMe",ATX:"ATX",MATX:"mATX",ITX:"ITX",EATX:"E-ATX",RGB:"RGB",EUR:"EUR",RSD:"RSD",SR:"SR",EN:"EN",USB:"USB",BIOS:"BIOS",PC:"PC",KP:"KP",RADAR:"RADAR",PROFITNODE:"PROFITNODE",OK:"OK",ROI:"ROI",AMD:"AMD",SMART:"SMART",WIFI:"WiFi",BLOODWORKS:"Bloodworks",VAULT:"Vault"};
  function sentence(txt, keep, midSeg){
    if (!/[A-Z]/.test(txt) || /[a-z]/.test(txt)) return txt;
    return txt.split(/( · |\. )/).map((seg, i) => {
      if (i % 2) return seg;
      if (keep.some(k => k && seg.trim() === k)) return seg;
      return seg.replace(/[A-Za-z][A-Za-z0-9'-]*/g, (w, at) => {
        let out = /\d/.test(w) ? w : KEEP[w.toUpperCase()] || w.toLowerCase();
        if (!(i === 0 && midSeg) && !seg.slice(0, at).trim() && !KEEP[w.toUpperCase()] && !/\d/.test(w)) out = out.charAt(0).toUpperCase() + out.slice(1);
        return out;
      });
    }).join("");
  }
  function calmText(el, keep){
    if (!el) return;
    let before = "";
    const walk = n => { if (n.nodeType === 3) { const mid = !!before.trim() && !/(·|\.)\s*$/.test(before); before += n.textContent; n.textContent = sentence(n.textContent, keep, mid); } else if (n.nodeType === 1 && !n.matches("input,select,textarea,.pn-bw-sim")) Array.from(n.childNodes).forEach(walk); };
    walk(el);
  }
  function calm(root, frag, rig){
    const keep = [rig.family, rig.variantName, rig.family && rig.family.toUpperCase()].filter(Boolean).map(x => String(x).trim());
    root.querySelectorAll(".pn-rig-fold>summary>span").forEach(sp => calmText(sp, keep));
    root.querySelectorAll(".pn-shop-read>b").forEach(b => calmText(b, keep));
    frag.querySelectorAll(".pn-rig-notice").forEach(n => calmText(n, keep));
    const pricing = root.querySelector(".pn-rig-results-primary");
    if (pricing) ["profitnode-rig-performance", "profitnode-gear-tier"].forEach(k => { const el = pricing.querySelector('[data-bw-kpi="' + k + '"]'); if (el) el.classList.add("bwi-dup"); });
    const alloc = root.querySelector("[data-rig-alloc]");
    if (alloc && root.querySelector("[data-rig-alloc-chip]")) alloc.classList.add("bwi-alloc-gated");
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return decorate(html); } catch (err) { if (typeof console !== "undefined") console.error("bloodworks insights skipped:", err); return html; }
  };

  /* ---------- events ---------- */
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("change", e => {
      const t = e.target, path = t && t.getAttribute && t.getAttribute("data-bwi-bench");
      if (!path || !state.rigDraft) return;
      setBench(path, t.type === "checkbox" ? t.checked : t.value);
      render();
    });
    document.addEventListener("click", e => {
      const t = e.target && e.target.closest && e.target.closest("[data-bwi-hunt]");
      if (!t) return;
      const UI = globalThis.PN_RADAR_UI, name = t.getAttribute("data-bwi-hunt-name"), url = t.getAttribute("data-bwi-hunt-url");
      if (!UI || typeof UI.addHuntFor !== "function") { if (typeof setRigNotice === "function") setRigNotice("err", "RADAR is not available."); return; }
      const res = UI.addHuntFor(name, url);
      state.route = "radar";
      render();
      if (typeof UI.say === "function") UI.say(res && res.existed ? "Already hunting " + name + ". Open it newest first, press RADAR GRAB and paste the result here." : "Hunting ground saved: " + name + ". Open it newest first, press RADAR GRAB and paste the result here.", "is-ok");
    });
    /* Copy listing text: add the bench test line to what gets copied. */
    let listingPending = false;
    document.addEventListener("click", e => { if (e.target && e.target.closest && e.target.closest("[data-bw-copy-listing]")) listingPending = true; }, true);
    if (typeof rigCopyText === "function" && !rigCopyText.__bwiBench) {
      const baseCopy = rigCopyText;
      rigCopyText = function(text){
        if (listingPending) {
          listingPending = false;
          let lang = "en"; try { if (localStorage.getItem("pn_bw_listing_lang") === "sr") lang = "sr"; } catch (_e) {}
          const line = benchLine(state.rigDraft, lang);
          if (line && typeof text === "string" && text.indexOf(line) < 0) {
            const at = text.search(/\n\n(Price|Cena): /);
            text = at >= 0 ? text.slice(0, at) + "\n\n" + line + text.slice(at) : text + "\n\n" + line;
          }
        }
        return baseCopy.apply(this, [text].concat(Array.prototype.slice.call(arguments, 1)));
      };
      rigCopyText.__bwiBench = true;
    }

    const S = '.pn-rig-cmd.content[data-rig-view="editor"]', TOP = '.pn-rig-cmd-top[data-rig-view="editor"]', W = '.pn-rig-cmd.content[data-bw-ws][data-rig-view="editor"]';
    const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
    const style = document.createElement("style");
    style.id = "pn-bw-insights-v1";
    style.textContent = `
      ${S} .bwi-body{padding:14px 18px 16px;display:flex;flex-direction:column;gap:10px;font:400 13px/1.45 ${SANS};color:#c9c1d2}
      ${S} .bwi-choice{display:grid;grid-template-columns:minmax(100px,16%) 1fr auto;align-items:center;gap:12px;padding:11px 0;border-bottom:1px solid #ffffff12}
      ${S} .bwi-choice strong{color:#bcb4cd;font-size:13px}
      ${S} .bwi-choice b{color:#f5efff;font-size:14px}
      ${S} .bwi-choice small{display:block;color:#ada4bf;margin-top:3px;font-size:12px}
      ${S} .bwi-controls{display:flex;align-items:center;gap:7px;font-variant-numeric:tabular-nums}
      ${S} .bwi-controls .bwi-btn{width:auto;min-width:32px;justify-content:center}
      ${S} .bwi-controls [data-pick=use]{color:#75ffd3;background:#39dca118;border-color:#39dca15c;min-width:58px}
      ${S} .bwi-controls [data-pick=next],${S} .bwi-controls [data-pick=prev]{font-size:19px;line-height:1}
      @media(max-width:1050px){${S} .bwi-choice{grid-template-columns:110px 1fr}${S} .bwi-controls{grid-column:2}}
      ${S} .bwi-note{margin:2px 0 0;font:400 12px/1.5 ${SANS};color:#8f8699}
      ${S} .bwi-btn{height:30px;padding:0 12px;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:transparent;color:#e9e3ef;font:500 12.5px/1 ${SANS};cursor:pointer;white-space:nowrap;transition:background .15s,border-color .15s}
      ${S} .bwi-btn:hover{background:rgba(255,255,255,.06);border-color:rgba(255,255,255,.26)}
      ${S} .bwi-btn.is-primary{border-color:rgba(94,255,192,.45);color:#5effc0}
      ${S} .bwi-btn.is-primary:hover{background:rgba(94,255,192,.08)}
      ${S} .bwi-btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
      ${S} .bwi-up{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"main act" "facts act";gap:4px 16px;align-items:center;padding:10px 12px;border:1px solid rgba(255,255,255,.07);border-radius:8px;background:rgba(255,255,255,.02)}
      ${S} .bwi-balance{margin:0 0 8px;padding:8px 10px;border:1px solid rgba(255,255,255,.09);border-radius:6px;font:400 12px/1.4 ${SANS};color:#bdb4c7}
      ${S} .bwi-balance b{color:#f2c94c}
      ${S} .bwi-up.is-vault{border-color:rgba(94,255,192,.22);background:rgba(94,255,192,.035)}
      ${S} .bwi-up-main{grid-area:main;display:flex;align-items:baseline;gap:10px;min-width:0}
      ${S} .bwi-up-main b{font-weight:600;color:#f4f0f8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      ${S} .bwi-up-k{flex:none;width:34px;font:600 11px/1 ${SANS};letter-spacing:.04em;color:#8f8699}
      ${S} .bwi-tag{flex:none;padding:2px 7px;border:1px solid rgba(255,255,255,.14);border-radius:4px;font:500 11px/1.3 ${SANS};color:#c9c1d2}
      ${S} .bwi-tag.is-vault{border-color:rgba(94,255,192,.35);color:#5effc0}
      ${S} .bwi-up-facts{grid-area:facts;display:flex;flex-wrap:wrap;gap:4px 14px;padding-left:44px;font:400 12px/1.4 ${SANS};color:#9b92a6}
      ${S} .bwi-up-facts span:first-child{color:#e9e3ef}
      ${S} .bwi-up-tier{color:#5effc0!important}
      ${S} .bwi-up-act{grid-area:act}
      ${S} .bwi-power-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
      ${S} .bwi-power-head b{font:600 20px/1 'IBM Plex Mono',ui-monospace,monospace;color:#f4f0f8}
      ${S} .bwi-power-head span{color:#9b92a6}
      ${S} .bwi-power-head em{margin-left:auto;font-style:normal;font-weight:600;font-size:12.5px}
      ${S} [data-tone=ok]{--tone:#3ecf7e}${S} [data-tone=warn]{--tone:#f2c94c}${S} [data-tone=bad]{--tone:#ff5252}
      ${S} .bwi-power-head em[data-tone]{color:var(--tone)}
      ${S} .bwi-meter{height:6px;margin:10px 0 12px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}
      ${S} .bwi-meter i{display:block;height:100%;border-radius:3px;background:var(--tone,#9b92a6)}
      ${S} .bwi-power-rows{display:grid;grid-template-columns:1fr auto;gap:4px 16px;max-width:360px;font-size:12.5px}
      ${S} .bwi-power-rows span{color:#9b92a6}${S} .bwi-power-rows b{font:500 12.5px 'IBM Plex Mono',ui-monospace,monospace;color:#e9e3ef;text-align:right}
      ${S} .bwi-bench{display:flex;flex-direction:column;border:1px solid rgba(255,255,255,.07);border-radius:8px;overflow:hidden}
      ${S} .bwi-bench-row{display:flex;align-items:center;gap:12px;min-height:42px;padding:6px 12px;border-top:1px solid rgba(255,255,255,.06);cursor:pointer;flex-wrap:wrap}
      ${S} .bwi-bench-row:first-child{border-top:0}
      ${S} .bwi-bench-row:hover{background:rgba(255,255,255,.025)}
      ${S} .bwi-bench-row.is-stress{cursor:default}
      ${S} .bwi-bench-t{flex:1 1 auto;color:#e9e3ef}
      ${S} .bwi-bench-row:not(.is-done) .bwi-bench-t{color:#b3abbd}
      ${S} .bwi-bench-row em{font-style:normal;font-size:12px;color:#8f8699;min-width:44px;text-align:right}
      ${S} .bwi-sr{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}
      ${S} .bwi-check{flex:none;width:16px;height:16px;border:1.5px solid rgba(255,255,255,.28);border-radius:4px;position:relative;transition:background .15s,border-color .15s}
      ${S} .is-done>.bwi-check{border-color:#3ecf7e;background:#3ecf7e}
      ${S} .is-done>.bwi-check:after{content:"";position:absolute;left:4.5px;top:1.5px;width:4px;height:8px;border-right:2px solid #100c16;border-bottom:2px solid #100c16;transform:rotate(45deg)}
      ${S} .bwi-sr:focus-visible+.bwi-check{outline:2px solid #ff5f79;outline-offset:2px}
      ${S} .bwi-bench-row.is-stress label{display:inline-flex;align-items:center;gap:6px;color:#9b92a6;font-size:12px}
      ${S} .bwi-bench-row.is-stress input{width:62px;height:28px;padding:0 8px;border:1px solid rgba(255,255,255,.1);border-radius:6px;background:rgba(255,255,255,.035);color:#f4f0f8;font:500 13px 'IBM Plex Mono',ui-monospace,monospace;text-align:right}
      ${S} .bwi-bench-row.is-stress input:focus{outline:none;border-color:rgba(255,255,255,.3)}
      ${S} .bwi-hist{display:flex;flex-direction:column;gap:6px;padding:12px 0;border-top:1px solid rgba(255,255,255,.075);border-bottom:1px solid rgba(255,255,255,.075)}
      ${S} .bwi-hist-k{font:500 12px/1.2 ${SANS};color:#9b92a6}
      ${S} .bwi-hist p{margin:0;font:400 13px/1.45 ${SANS};color:#c9c1d2}
      ${S} .bwi-hist p b{color:#f4f0f8;font-weight:600}
      ${S} .bwi-hist-foot{display:flex;align-items:center;justify-content:space-between;gap:10px}
      ${S} .bwi-hist-foot small{font:400 12px ${SANS};color:#8f8699}
      ${S} .bwi-hist.is-empty p{color:#8f8699}
      ${S} .bw-advice{margin-top:12px!important}
      ${S} .bwi-next{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 12px;margin-bottom:12px;padding:10px 14px;border:1px solid rgba(242,201,76,.28);border-radius:8px;background:rgba(242,201,76,.045);font:400 12px/1.4 ${SANS}}
      ${S} .bwi-next>span{color:#c0a95c;text-transform:uppercase;letter-spacing:.08em;font-weight:700}
      ${S} .bwi-next>b{color:#f5e6b4;font-size:13px}
      ${S} .bwi-next>small{color:#afa4b9;font-size:12px}
      ${S} .bw-advice>.pn-rig-fold:first-child{border-top:0!important}
      ${S} .bw-advice>.pn-rig-fold:first-child>summary{border-radius:var(--ws-r,8px) var(--ws-r,8px) 0 0}
      html body ${W} .pn-rig-fold>summary>span,html body ${W} .pn-rig-fold>summary>span *{text-transform:none!important;letter-spacing:0!important}
      html body ${W} .pn-rig-fold>summary>span{font-size:12px!important}
      html body ${W} .pn-rig-fold>summary span em{font-style:normal}
      html body ${W} .pn-shop-read>b{text-transform:none!important;letter-spacing:0!important}
      html body ${W} .pn-rig-results-primary .kpi.bwi-dup{display:none!important}
      ${S} .pn-rig-alloc.bwi-alloc-gated:not([open]){display:none!important}
      .pn-rig-notice{text-transform:none!important;letter-spacing:0!important}
      ${TOP} .bwi-clock{color:#9b92a6;white-space:nowrap}
      ${TOP} .bwi-clock:before{content:"·";margin-right:10px;color:#5d5568}
      ${TOP} .bwi-clock.is-stall{color:#f2c94c}
      @media (max-width:760px){${S} .bwi-up{grid-template-columns:1fr;grid-template-areas:"main" "facts" "act"}${S} .bwi-up-facts{padding-left:0}}
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  globalThis.PN_BW_INSIGHTS = Object.freeze({upgradeModel, powerModel, benchLine, soldRecords, cpuWatts, priceOf, huntUrl});
})();

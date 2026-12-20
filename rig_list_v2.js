"use strict";
/* BLOODWORKS rig list v2 — one card per rig instead of a table row.
 *
 * Display only: never writes to the Store. Replaces renderRigFamilyList's table with cards that show
 * what a flipper needs at a glance: stage, verdict, key parts, cost / sale target / profit / margin and
 * the hardware tier. Variant awards (cheapest, best performance, best margin) only appear when a rig has
 * more than one variant, because with one variant they are all trivially true.
 * Hooks kept: data-open-rig-family on each card, the trailing .info-note (the sold-archive note and the
 * "How rig build works" fold attach to it), and the page header with data-new-rig.
 */
(function installRigListV2(){
  if (typeof renderRigFamilyList !== "function" || renderRigFamilyList.__pnRigListV2) return;
  const esc = v => escHtml(String(v == null ? "" : v)), attr = v => escAttr(String(v == null ? "" : v));
  const TIER = ["POOR","COMMON","UNCOMMON","RARE","EPIC","LEGENDARY","ARTIFACT"];
  const tierVar = t => TIER.includes(t) ? "var(--pn-t-" + t.toLowerCase() + ",#8a84a0)" : "#8a84a0";
  const STAGE = {PLANNED:["Planned","#9b92a6"],BUILDING:["Building","#f2c94c"],TESTING:["Testing","#ff9a4d"],READY:["Ready","#5ad08a"],
    LISTED:["Listed","#5ac8f2"],ASSEMBLED:["Assembled","#f2c94c"],DISASSEMBLED:["Disassembled","#7f9cff"],SOLD:["Sold","#3ecf7e"],TEST_BUILD:["Test build","#ff9a4d"]};
  const VERDICT = {"SALE CLOSED":["Sale closed","mute"],"HOLD BUILD":["Hold build","bad"],"REVIEW BEFORE ASSEMBLY":["Review before assembly","warn"],
    "NEEDS CORE PARTS":["Needs core parts","warn"],"VERIFY BEFORE ASSEMBLY":["Verify before assembly","warn"],"SET SALE TARGET":["Set a sale target","warn"],
    "WEAK DEAL":["Weak deal","bad"],"THIN MARGIN":["Thin margin","warn"],"SELLING CANDIDATE":["Ready to sell","ok"],
    "READY TO ASSEMBLE":["Ready to assemble","ok"],"ASSEMBLY CANDIDATE":["Ready to assemble","ok"]};
  const KEY_SLOTS = [["CPU","CPU"],["GPU","GPU"],["RAM","RAM"],["MOBO","Board"]];
  const CORE = ["CPU","GPU","RAM","MOBO","PSU","CASE"];

  function verdict(rig, d){
    try {
      const r = rigOperatorRead(rig, d, buildCheckModel(rig));
      const v = VERDICT[r.title] || ["Check build","warn"];
      return {label:v[0], tone:v[1], detail:r.detail || ""};
    } catch (_e) { return null; }
  }
  function part(rig, key){
    try { const s = rigSlotResolved(rig.slots[key], "RSD", key); return s && s.label ? String(s.label) : ""; } catch (_e) { return ""; }
  }
  function rating(rig){
    try {
      const d = rigRatingModelDisplayed(rig), sc = d.m.finalScore;
      if (sc === null || sc === undefined || !Number.isFinite(Number(sc))) return null;
      const t = typeof pbScoreToTier === "function" ? pbScoreToTier(Number(sc)) : null;
      return {score:Math.round(Number(sc)), tier:String(t && t.key || d.m.quality || "").toUpperCase()};
    } catch (_e) { return null; }
  }
  function ring(r){
    const score = r ? r.score : null, tier = r ? r.tier : "";
    const c = 2 * Math.PI * 26, f = score == null ? 0 : Math.max(0, Math.min(1, score / 100));
    return '<div class="rl-ring" style="--t:' + tierVar(tier) + '" title="' + (score == null ? "Build rating appears once the core parts are set" : "Build rating " + score + "/100 · " + tier.toLowerCase()) + '">'
      + '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="rl-ring-track"/><circle cx="32" cy="32" r="26" class="rl-ring-fill" stroke-dasharray="' + (c * f).toFixed(1) + " " + c.toFixed(1) + '" transform="rotate(-90 32 32)"/></svg>'
      + "<b>" + (score == null ? "—" : score) + "</b><span>" + esc(score == null ? "Unrated" : tier) + "</span></div>";
  }
  function metric(label, value, tone, title){
    return '<div class="rl-metric"' + (tone ? ' data-tone="' + tone + '"' : "") + (title ? ' title="' + attr(title) + '"' : "") + "><span>" + label + "</span><b>" + value + "</b></div>";
  }
  function variantStrip(fam, ranks, rec, shownId){
    if (fam.variants.length < 2) return "";
    const pills = fam.variants.map(v => {
      const d = rigDerived(v), hasSale = Number(d.bundle?.revenue ?? v.expectedSalePrice) > 0;
      const marks = [];
      if (v.id === ranks.bestMarginId) marks.push('<i class="rl-award is-margin" title="Best margin of this rig">Best margin</i>');
      if (v.id === ranks.fastestId) marks.push('<i class="rl-award is-perf" title="Fastest variant">Fastest</i>');
      if (v.id === ranks.cheapestId) marks.push('<i class="rl-award is-cheap" title="Lowest total cost">Cheapest</i>');
      return '<span class="rl-variant' + (v.id === shownId ? " is-shown" : "") + (rec && rec.id === v.id ? " is-rec" : "") + '">'
        + (rec && rec.id === v.id ? '<em class="rl-rec" title="Recommended variant">★</em>' : "")
        + "<strong>" + esc(v.variantName || "Variant") + "</strong>"
        + '<small data-tone="' + (hasSale ? (d.profit >= 0 ? "ok" : "bad") : "") + '">' + (d.bundle?.provisional?"Provisional ":"") + (hasSale ? (d.profit >= 0 ? "+" : "") + rigMoney(d.profit) : "no target") + "</small>"
        + marks.join("") + "</span>";
    }).join("");
    return '<div class="rl-variants"><span class="rl-variants-label">' + fam.variants.length + " variants</span>" + pills + "</div>";
  }
  function card(fam){
    const ranks = rigVariantRankings(fam.variants), rec = rigFamilyRecommendation(fam.variants);
    const rig = fam.variants.find(v => v.id === ranks.activeId) || fam.variants[0];
    const d = rigDerived(rig), stage = STAGE[rig.status] || STAGE.PLANNED, v = verdict(rig, d);
    const sale = Number(d.bundle?.revenue ?? rig.expectedSalePrice) || 0, hasSale = sale > 0;
    const filled = CORE.filter(k => part(rig, k)).length;
    const assembled = fam.variants.filter(x => x.status === "ASSEMBLED").length;
    const parts = KEY_SLOTS.map(([k, label]) => { const p = part(rig, k); return '<li' + (p ? "" : ' class="is-empty"') + "><span>" + label + "</span><b>" + (p ? esc(p) : "Not chosen") + "</b></li>"; }).join("");
    const rt = rating(rig), tier = rt ? rt.tier : "";
    return '<article class="rl-card" style="--t:' + tierVar(tier) + ";--s:" + stage[1] + '" data-open-rig-family="' + attr(fam.family) + '" tabindex="0" role="button" aria-label="Open ' + attr(fam.family) + '">'
      + "<header><div class=\"rl-id\"><div class=\"rl-flags\"><span class=\"rl-stage\">" + stage[0] + "</span>"
      + (v ? '<span class="rl-verdict" data-tone="' + v.tone + '"' + (v.detail ? ' title="' + attr(v.detail) + '"' : "") + ">" + esc(v.label) + "</span>" : "")
      + (assembled && rig.status !== "ASSEMBLED" ? '<span class="rl-assembled">' + assembled + " assembled</span>" : "") + "</div>"
      + "<h3>" + esc(fam.family) + "</h3>"
      + '<div class="rl-sub">' + esc(rig.variantName || "Main") + " variant" + (fam.variants.length > 1 ? " · " + fam.variants.length + " variants" : "") + " · " + filled + " of " + CORE.length + " core parts</div></div>"
      + ring(rt) + "</header>"
      + '<ul class="rl-parts">' + parts + "</ul>"
      + '<div class="rl-metrics">'
      + metric(d.bundle?.provisional?"Known investment":"Total cost", rigMoneyTip(d.totalCost), "", d.postage > 0 ? "Includes " + rigMoney(d.postage) + " postage" : "")
      + metric("Sale target", hasSale ? rigMoneyTip(sale) : "Not set", hasSale ? "" : "mute")
      + metric(d.bundle?.provisional?"Provisional profit":"Profit", hasSale ? rigMoneyTip(d.profit) : "—", hasSale ? (d.profit >= 0 ? "ok" : "bad") : "mute")
      + metric(d.bundle?.provisional?"Provisional margin":"Margin", hasSale && Number.isFinite(d.margin) ? pct(d.margin) : "—", hasSale ? (d.margin >= 0 ? "ok" : "bad") : "mute")
      + "</div>"
      + variantStrip(fam, ranks, rec, rig.id)
      + "</article>";
  }

  const base = renderRigFamilyList;
  renderRigFamilyList = function(){
    const html = String(base.apply(this, arguments));
    try {
      const fams = rigFamilies();
      const at = html.indexOf('<div class="panel"><div class="table-scroll"><table>'), end = html.indexOf('<div class="info-note">');
      if (at < 0 || end < at) return html;
      const body = fams.length
        ? '<div class="rl-grid" data-rig-list-v2>' + fams.map(card).join("") + "</div>"
        : '<div class="rl-empty" data-rig-list-v2><b>No rigs yet.</b><span>Start one with + New rig to sandbox a build before touching real inventory.</span></div>';
      return html.slice(0, at) + body + html.slice(end);
    } catch (_e) { return html; }
  };
  renderRigFamilyList.__pnRigListV2 = true;

  if (typeof document === "undefined") return;
  document.addEventListener("keydown", ev => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    const c = ev.target && ev.target.closest && ev.target.closest(".rl-card[data-open-rig-family]");
    if (!c || ev.target !== c) return;
    ev.preventDefault(); c.click();
  });
  const S = ".pn-rig-cmd[data-rig-view=list]", SANS = "'IBM Plex Sans',system-ui,sans-serif", MONO = "'IBM Plex Mono',monospace";
  const style = document.createElement("style");
  style.id = "pn-rig-list-v2";
  style.textContent = `
    ${S} .rl-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,560px),1fr));gap:16px;align-items:start;margin-bottom:18px}
    ${S} .rl-card{position:relative;isolation:isolate;display:flex;flex-direction:column;gap:16px;padding:20px 22px 18px 24px;border:1px solid rgba(255,255,255,.08);border-radius:14px;
      background:#181320;box-shadow:inset 3px 0 0 var(--s);cursor:pointer;overflow:hidden;transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease;font-family:${SANS};color:#f4f0f8}
    ${S} .rl-card:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(120% 90% at 100% 0,color-mix(in srgb,var(--t) 14%,transparent),transparent 55%)}
    ${S} .rl-card:hover,${S} .rl-card:focus-visible{outline:none;border-color:rgba(255,35,73,.45);transform:translateY(-1px);box-shadow:inset 3px 0 0 var(--s),0 14px 32px rgba(0,0,0,.38),0 0 26px rgba(255,35,73,.10)}
    ${S} .rl-card header{display:flex;justify-content:space-between;align-items:flex-start;gap:18px}
    ${S} .rl-id{min-width:0}
    ${S} .rl-flags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:9px}
    ${S} .rl-stage,${S} .rl-verdict,${S} .rl-assembled{display:inline-flex;align-items:center;min-height:22px;padding:0 10px;border-radius:999px;font:600 11.5px/1 ${SANS};letter-spacing:.02em;white-space:nowrap}
    ${S} .rl-stage{color:var(--s);background:color-mix(in srgb,var(--s) 13%,transparent);border:1px solid color-mix(in srgb,var(--s) 40%,transparent)}
    ${S} .rl-stage:before{content:"";width:6px;height:6px;margin-right:7px;border-radius:50%;background:var(--s);box-shadow:0 0 7px var(--s)}
    ${S} .rl-verdict{border:1px solid rgba(255,255,255,.12);color:#c9c1d2}
    ${S} .rl-verdict[data-tone=ok]{color:#6fe09d;border-color:rgba(62,207,126,.35)}
    ${S} .rl-verdict[data-tone=warn]{color:#f2c94c;border-color:rgba(242,201,76,.35)}
    ${S} .rl-verdict[data-tone=bad]{color:#ff7d7d;border-color:rgba(255,82,82,.4)}
    ${S} .rl-assembled{color:#f2c94c;border:1px dashed rgba(242,201,76,.4)}
    ${S} .rl-card h3{margin:0;font:700 30px/1.05 Oswald,${SANS};letter-spacing:.05em;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${S} .rl-sub{margin-top:7px;color:#9b92a6;font-size:13px}
    ${S} .rl-ring{position:relative;flex:none;width:76px;height:76px;display:grid;place-items:center;align-content:center;text-align:center}
    ${S} .rl-ring svg{position:absolute;inset:0;width:100%;height:100%}
    ${S} .rl-ring-track{fill:rgba(0,0,0,.28);stroke:rgba(255,255,255,.08);stroke-width:5}
    ${S} .rl-ring-fill{fill:none;stroke:var(--t);stroke-width:5;stroke-linecap:round;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--t) 70%,transparent))}
    ${S} .rl-ring b{position:relative;font:700 21px/1 ${SANS};color:#fff}
    ${S} .rl-ring span{position:relative;margin-top:4px;font:700 8.5px ${MONO};letter-spacing:.1em;color:var(--t);text-transform:uppercase}
    ${S} .rl-parts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 18px;margin:0;padding:0;list-style:none}
    ${S} .rl-parts li{display:flex;align-items:baseline;gap:10px;min-width:0}
    ${S} .rl-parts span{flex:none;width:42px;color:#7d7489;font:600 10.5px ${MONO};letter-spacing:.08em;text-transform:uppercase}
    ${S} .rl-parts b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#e9e3ef;font:500 13.5px ${SANS}}
    ${S} .rl-parts li.is-empty b{color:#6f6680;font-style:italic;font-weight:400}
    ${S} .rl-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(0,0,0,.2)}
    ${S} .rl-metric{min-width:0;padding:11px 14px}
    ${S} .rl-metric+.rl-metric{border-left:1px solid rgba(255,255,255,.06)}
    ${S} .rl-metric span{display:block;margin-bottom:4px;color:#8a8096;font-size:11.5px}
    ${S} .rl-metric b{display:block;font:600 17px/1.2 ${SANS};font-variant-numeric:tabular-nums;color:#f4f0f8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${S} .rl-metric b .pn-rsd-tip,${S} .rl-variant small .pn-rsd-tip{all:unset;font:inherit!important;color:inherit!important;border:0!important;text-decoration:none!important;cursor:help}
    ${S} .rl-metric[data-tone=ok] b{color:#6fe09d}${S} .rl-metric[data-tone=bad] b{color:#ff7d7d}${S} .rl-metric[data-tone=mute] b{color:#6f6680;font-weight:500}
    ${S} .rl-variants{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-top:14px;border-top:1px solid rgba(255,255,255,.06)}
    ${S} .rl-variants-label{margin-right:4px;color:#8a8096;font-size:12px}
    ${S} .rl-variant{display:inline-flex;align-items:center;gap:8px;min-height:30px;padding:0 12px;border:1px solid rgba(255,255,255,.1);border-radius:8px;background:rgba(255,255,255,.025);font-size:12.5px}
    ${S} .rl-variant.is-shown{border-color:rgba(255,255,255,.28);background:rgba(255,255,255,.06)}
    ${S} .rl-variant strong{font-weight:600;color:#f4f0f8}
    ${S} .rl-variant small{font-size:12px;font-variant-numeric:tabular-nums;color:#8a8096}
    ${S} .rl-variant small[data-tone=ok]{color:#6fe09d}${S} .rl-variant small[data-tone=bad]{color:#ff7d7d}
    ${S} .rl-rec{font-style:normal;color:#f2c94c}
    ${S} .rl-award{font-style:normal;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:600;letter-spacing:.02em}
    ${S} .rl-award.is-margin{color:#6fe09d;background:rgba(62,207,126,.1)}
    ${S} .rl-award.is-perf{color:#c5a6ff;background:rgba(178,132,255,.12)}
    ${S} .rl-award.is-cheap{color:#7fd6f6;background:rgba(90,200,242,.1)}
    ${S} .rl-empty{display:grid;gap:6px;place-items:center;padding:60px 20px;border:1px dashed rgba(255,255,255,.12);border-radius:14px;color:#9b92a6;text-align:center;font-family:${SANS}}
    ${S} .rl-empty b{color:#e9e3ef;font-size:16px}
    @media(max-width:700px){${S} .rl-parts{grid-template-columns:1fr}${S} .rl-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}
      ${S} .rl-metric:nth-child(3){border-left:0}${S} .rl-metric:nth-child(n+3){border-top:1px solid rgba(255,255,255,.06)}${S} .rl-card h3{font-size:24px}}
    @media(prefers-reduced-motion:reduce){${S} .rl-card{transition:none}${S} .rl-card:hover{transform:none}}
  `;
  document.head.appendChild(style);
})();

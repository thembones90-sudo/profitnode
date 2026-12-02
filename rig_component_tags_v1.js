"use strict";

/*
  PROFITNODE — Rig Assembly component rows v1

  Every component row gets one tag line in the same place, under the part:
    Performance 47/100 · Uncommon · <facts> · <spec details> ............ + Postage
  - The core rating (rigComponentRatingHtml, data-rig-component-rating) is the single source for score and
    tier in all eight categories; it reads "Performance n/100 · Tier", "Performance Unrated" (recognised,
    no assessment) or "Performance Not in catalog". The catalog meta's duplicate Performance/Tier chips
    (and the PSU Quality/Rating/Class chips, which are the same number) are dropped.
  - Other catalog chips (PSU Quality/Class/Safety, Case Form/Airflow/Panel, Cooler Tier) become quiet
    "label value" facts in the same line.
  - Postage stays on the right of the line on every row, whether or not the row has catalog facts.
  - Quieter rows: the EUR | RSD switch shows when a row is in use, Original is faint when it repeats Paid,
    Vault pickers list prices in EUR, and RAM / Case / Cooler labels use sentence case.
  Nothing here reads or writes money; it only reshapes the rendered rows.
*/
(function installRigComponentTagsV1(){
  if (typeof document === "undefined" || typeof ROUTES === "undefined" || globalThis.PN_RIG_TAGS) return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route || route.__pnRigTagsV1) return;
  route.__pnRigTagsV1 = true;

  const esc = s => typeof escHtml === "function" ? escHtml(s) : String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
  const words = s => String(s || "").trim().toLowerCase().replace(/(^|[\s_-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/_/g, " ");
  // only real gear tiers; "pn-tier-pill" / "pn-tier-card" are styling classes, not tiers
  const tierOf = el => { const m = el && String(el.className).match(/\bpn-tier-(poor|common|uncommon|rare|epic|legendary|artifact)\b/); return m ? m[1] : null; };

  function scoreHtml(key, score, tier, stateName){
    const st = score == null ? (stateName === "missing" ? "missing" : "unrated") : "rated";
    const head = '<span class="pn-ctag-rating" data-rig-component-rating="' + esc(key) + '" data-rating-state="' + st + '">';
    if (score == null) return head + '<span class="rig-component-unrated pn-ctag-unrated">Performance <em>' + (st === "missing" ? "Not in catalog" : "Unrated") + '</em></span></span>';
    return head + '<span class="rig-component-score pn-ctag-score">Performance <b>' + esc(score) + '</b><i>/100</i></span>' +
      (tier ? '<span class="rig-component-tier pn-ctag-tier pn-tier-' + esc(tier) + '">' + esc(words(tier)) + '</span>' : "") + '</span>';
  }

  function factHtml(pill){
    const label = pill.querySelector("span"), value = pill.querySelector("b");
    const cls = String(pill.className);
    const tone = /pn-psu-reject/.test(cls) ? "bad" : /pn-psu-caution/.test(cls) ? "warn" : /pn-psu-approved/.test(cls) ? "ok" : "";
    const tier = tierOf(pill);
    if (tier) return '<span class="pn-ctag-tier pn-tier-' + esc(tier) + '">' + esc(words(tier)) + '</span>';
    const name = label ? label.textContent.trim() : "", raw = value ? value.textContent.trim() : "";
    const shown = /^form$/i.test(name) ? raw.split("/").map(f => ({MATX: "mATX", EATX: "E-ATX"})[f.toUpperCase()] || f.toUpperCase()).join("/") : words(raw);
    return '<span class="pn-ctag-fact"' + (tone ? ' data-tone="' + tone + '"' : "") + '><span>' + esc(name) + '</span><b>' + esc(shown) + '</b></span>';
  }

  // "0 matching parts — choose one above" for a fully typed name reads as a dead end; say what it means.
  const noteText = t => /^0 matching \S+ — choose one above$/i.test(t) ? "Not in catalog" : /^No catalog match — /i.test(t) ? t.replace(/^No catalog match — /i, "").replace(/^./, c => c.toUpperCase()) : /^generic profile or manual capabilities$/i.test(t) ? "use a generic profile or set capabilities" : t;

  /* ---------- quieter rows ---------- */
  // Manufacturer part numbers (CMK16GX4M2B3200C16, WD5000AAKX-08U6AA0) say nothing at a glance: drop long
  // tokens that keep switching between letters and digits. Model words (GTX1660SUPER, i5-12400F, DDR4-3200) stay.
  function shortName(name){
    const keep = String(name || "").split(/\s+/).filter(tok => {
      const t = tok.replace(/^[(\[]+|[)\],]+$/g, "");
      if (t.length < 8 || !/[A-Z]/i.test(t) || !/\d/.test(t) || /^(DDR\d|LPDDR|GDDR|PCIE|GEN\d)/i.test(t)) return true;
      const flips = (t.replace(/[^A-Z0-9]/gi, "").match(/[A-Z]+|\d+/gi) || []).length - 1;
      return flips < 4;
    });
    return keep.join(" ").replace(/\s+/g, " ").trim() || String(name || "");
  }
  const eurLabel = rsd => { const v = Math.round(rsdToEur(Number(rsd) || 0) * 100) / 100; return "€" + v.toLocaleString("en-IE", {minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2}); };
  function tidy(row){
    const rig = state.rigDraft;
    // Original equal to Paid (or unset) carries no information: keep it, but faint.
    const orig = row.querySelector('.rig-slot-price.is-secondary input[data-rig-slot-field$=".originalPrice"]');
    if (orig && rig && rig.slots){
      const slot = rig.slots[orig.getAttribute("data-rig-slot-field").split(".")[0]];
      const o = Number(slot && slot.originalPrice) || 0, c = Number(slot && slot.cost) || 0;
      if (!(o > 0)) orig.classList.add("pn-orig-quiet");
      else if (Math.abs(o - c) < 0.005){ orig.classList.add("pn-orig-quiet"); orig.setAttribute("title", "Same as paid"); }
    }
    // Vault pickers: price in EUR like the rest of the editor, no "(0 RSD)", calm status suffix.
    row.querySelectorAll("select option[value]").forEach(opt => {
      const item = opt.value && typeof Store !== "undefined" ? Store.get("inventory", opt.value) : null;
      if (!item) return;
      const m = opt.textContent.match(/^(.*?) \(([^()]*)\)( — (.+))?$/);
      if (!m) return;
      const rsd = convert(Number(item.purchasePrice) || 0, item.currency || "RSD", "RSD");
      opt.setAttribute("title", m[1]);
      // the chosen part shows its name only (Paid already shows the price); the others keep it to help choose
      opt.textContent = shortName(m[1]) + (!opt.selected && rsd > 0 ? " · " + eurLabel(rsd) : "") + (!opt.selected && m[4] ? " · " + m[4].toLowerCase() : "");
    });
    const count = row.querySelector("select[data-rig-ram-count]");
    if (count){
      const lab = count.closest("label"), span = lab && lab.querySelector("span");
      if (span) span.textContent = "Modules";
      count.querySelectorAll("option").forEach(o => { o.textContent = o.textContent.trim().toLowerCase(); });
    }
    // Vault shortcut: short label, the full part name stays available on hover / to screen readers.
    row.querySelectorAll("[data-rig-slot-quickfill]").forEach(b => {
      const name = b.textContent.replace(/^\s*\+\s*USE\s+/i, "").trim();
      b.setAttribute("title", "Use " + name + " from Parts Vault");
      b.setAttribute("aria-label", "Use " + name + " from Parts Vault");
      b.innerHTML = '+ Use from Vault <span class="pn-qf-name">· ' + esc(shortName(name)) + '</span>';
    });
    if (row.querySelector(".rig-empty-slot") && !row.querySelector(".rig-slot-price input")) row.classList.add("pn-row-empty");
    // Component icon before the name (icon + name share one line; a Build Check flag goes under them).
    const lab = row.querySelector(".rig-slot-label"), mode = row.querySelector("select[data-rig-slot-mode]");
    if (lab && mode && globalThis.PN_RIG_ICONS && !lab.querySelector(".pn-slot-name")) {
      const icon = PN_RIG_ICONS.svg(mode.getAttribute("data-rig-slot-mode"), 16);
      if (icon) {
        const name = document.createElement("span");
        name.className = "pn-slot-name";
        Array.from(lab.childNodes).filter(n => n.nodeType === 3 && n.textContent.trim()).forEach(n => name.appendChild(n));
        name.insertAdjacentHTML("afterbegin", icon);
        lab.insertBefore(name, lab.firstChild);
      }
    }
    // Build Check beside the name: only problems get a mark, and it says what it is.
    row.querySelectorAll(".rig-slot-label .pn-bw-dot").forEach(dot => {
      const lv = dot.getAttribute("data-bw-bay-status");
      if (lv !== "WARN" && lv !== "FAIL") { dot.remove(); return; }
      const flag = document.createElement("span");
      flag.className = "pn-bc-flag " + (lv === "FAIL" ? "is-fail" : "is-warn");
      flag.setAttribute("data-bw-bay-status", lv);
      const detail = (dot.getAttribute("title") || "").replace(/^(WARNING|FAIL)\s*·\s*/, "");
      const tip = "Build Check: " + (lv === "FAIL" ? "conflict" : "review") + (detail ? " — " + detail.toLowerCase() : "") + " · open Build Check for details";
      flag.setAttribute("title", tip);
      flag.setAttribute("role", "img");
      flag.setAttribute("aria-label", tip);
      // the word is drawn by CSS so the label's own text stays exactly the component name other code reads
      flag.setAttribute("data-flag", lv === "FAIL" ? "Conflict" : "Review");
      dot.replaceWith(flag);
    });
    row.querySelectorAll(".pn-cap-details > summary").forEach(sm => {
      sm.textContent = /cooler/i.test(sm.textContent) ? "Cooler details" : "Case capabilities";
    });
  }

  function arrange(row){
    const detail = row.querySelector(".rig-slot-detail");
    if (!detail) return false;
    const rating = detail.querySelector(".rig-component-rating");
    const meta = detail.querySelector(".rig-catalog-meta");
    if (!rating && !meta) return false;

    // score + tier: the core rating first, the catalog chips only if the core has nothing
    let score = null, tier = null, key = rating ? rating.getAttribute("data-rig-component-rating") : "";
    const ratingState = rating ? rating.getAttribute("data-rating-state") : null;
    if (rating){
      const s = rating.querySelector(".rig-component-score b"), t = rating.querySelector(".rig-component-tier");
      if (s){ score = parseInt(s.textContent, 10); if (!Number.isFinite(score)) score = null; }
      tier = tierOf(t);
    }
    const perfPill = meta && meta.querySelector(".pn-performance-pill");
    if (score == null && perfPill){
      const n = parseInt((perfPill.querySelector("b") || {}).textContent, 10);
      if (Number.isFinite(n)){ score = n; tier = tierOf(meta.querySelector(".pn-tier-pill")) || tier; }
    }
    const rated = rating || perfPill;

    const parts = [];
    if (rated) parts.push(scoreHtml(key, score, score == null ? null : tier, ratingState));
    const sameAsRating = n => {
      const label = ((n.querySelector("span") || {}).textContent || "").trim().toUpperCase();
      return /^(QUALITY|RATING|CLASS|TIER)$/.test(label) && (n.matches(".pn-psu-quality") || label === "CLASS" || label === "TIER" || label === "RATING");
    };
    const tail = [];
    if (meta){
      Array.from(meta.childNodes).forEach(n => {
        if (n.nodeType === 3){
          const t = noteText(n.textContent.trim());
          if (t && !(rated && t === "Not in catalog")) parts.push('<span class="pn-ctag-note">' + esc(t) + '</span>');
          return;
        }
        if (n.nodeType !== 1) return;
        if (n.matches(".pn-bw-unmatched")){ if (rated) return; n.textContent = "Not in catalog"; }
        if (rated && n.matches(".pn-meta-pill") && sameAsRating(n)) return;
        if (n.matches(".pn-cooler-fit")) n.textContent = words(n.textContent.replace(/:/g, ""));
        if (n.matches(".pn-performance-pill")) return;
        if (n.matches(".pn-tier-pill")){ if (!rated) parts.push(factHtml(n)); return; }
        if (n.matches(".pn-meta-pill")){ parts.push(factHtml(n)); return; }
        if (n.matches(".pn-rgpg, .pn-rgpg-note")){ tail.push(n.outerHTML); return; }
        if (n.matches(".pn-meta-detail") && !n.children.length) n.textContent = noteText(n.textContent.trim());
        if (n.matches(".pn-meta-detail, .pn-cooler-summary, .pn-meta-detail ~ span:not([class])")){
          n.classList.add("pn-ctag-detail");
          n.setAttribute("title", n.textContent.trim());
        }
        parts.push(n.outerHTML);
      });
    }
    // an owned part's postage note may sit straight in the detail when there is no catalog line
    detail.querySelectorAll(":scope > .pn-rgpg-note, :scope > .pn-rgpg").forEach(n => { tail.push(n.outerHTML); n.remove(); });
    // where a case/cooler profile came from: a plain catalog match goes without saying; generic/manual is worth a word
    detail.querySelectorAll(":scope > .pn-cap-source").forEach(n => {
      if (!/catalog match/i.test(n.textContent)) parts.splice(rated ? 1 : 0, 0, factHtml(n));
      n.remove();
    });

    const line = document.createElement("div");
    line.className = "rig-catalog-meta pn-ctag" + (meta && meta.classList.contains("rig-catalog-help") ? " rig-catalog-help" : "");
    line.innerHTML = '<span class="pn-ctag-main">' + parts.join("") + '</span>' + (tail.length ? '<span class="pn-ctag-side">' + tail.join("") + '</span>' : "");
    if (meta) meta.replaceWith(line); else rating.replaceWith(line);
    if (rating && rating.parentNode) rating.remove();
    return true;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    if (!state.rigDraft || html.indexOf("rig-slot-row") < 0) return html;
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      let touched = false;
      tpl.content.querySelectorAll(".rig-slot-row").forEach(row => { if (arrange(row)) touched = true; tidy(row); touched = true; });
      return touched ? tpl.innerHTML : html;
    } catch (_e) { return html; }
  };

  const S = '.pn-rig-cmd.content[data-rig-view="editor"]';
  const style = document.createElement("style");
  style.id = "pn-rig-tags-v1";
  style.textContent = `
    ${S} .rig-catalog-meta.pn-ctag{display:flex!important;align-items:center;flex-wrap:nowrap;gap:10px;min-height:24px;margin:8px 0 0!important;padding:0!important;font:400 12px/1.3 'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6}
    ${S} .pn-ctag-main{display:flex;align-items:center;gap:12px;flex:1 1 auto;min-width:0;flex-wrap:nowrap;overflow:hidden}
    ${S} .pn-ctag-main>*{flex:none}
    ${S} .pn-ctag-side{display:flex;align-items:center;gap:10px;flex:none;margin-left:auto}
    ${S} .pn-ctag-side .pn-rgpg{margin:0!important;padding:0!important;height:auto!important;flex-wrap:nowrap;gap:6px}
    ${S} .pn-ctag-side input.pn-rgpg-amt{flex:none!important;width:64px!important;min-width:0!important;height:24px!important;min-height:0!important;padding:0 6px!important;font-size:12px!important;text-align:right}
    ${S} .pn-ctag-side .pn-rgpg-note{margin:0!important}
    ${S} .pn-ctag-rating{display:inline-flex;align-items:center;gap:8px;flex:none;margin:0!important;font:inherit!important;letter-spacing:0!important}
    ${S} .pn-ctag-score{color:#9b92a6!important;font:500 12px/1 inherit!important;white-space:nowrap}
    ${S} .pn-ctag-score b{margin-left:4px;color:#f4f0f8;font:600 13px/1 'IBM Plex Mono',ui-monospace,monospace;font-variant-numeric:tabular-nums}
    ${S} .pn-ctag-score i{font-style:normal;color:#6f6779;font:400 11px/1 'IBM Plex Mono',ui-monospace,monospace}
    ${S} .pn-ctag-unrated{color:#9b92a6!important;font:500 12px/1 inherit!important;white-space:nowrap}
    ${S} .pn-ctag-unrated em{margin-left:4px;font-style:normal;color:#7f768a;font-weight:400}
    ${S} .pn-ctag-tier{--t:#c9c1d2;display:inline-flex;align-items:center;height:20px;padding:0 8px;border:1px solid color-mix(in srgb,var(--t) 45%,transparent);border-radius:5px;background:color-mix(in srgb,var(--t) 9%,transparent);color:var(--t)!important;font:600 11px/1 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.02em!important;text-transform:none!important;box-shadow:none!important;white-space:nowrap}
    ${S} .pn-ctag-tier::before,${S} .pn-ctag-tier::after{content:none!important;display:none!important}
    ${S} .pn-ctag .pn-tier-poor{--t:#9d9d9d}${S} .pn-ctag .pn-tier-common{--t:#c9c1d2}${S} .pn-ctag .pn-tier-uncommon{--t:#3ecf7e}
    ${S} .pn-ctag .pn-tier-rare{--t:#4a90ff}${S} .pn-ctag .pn-tier-epic{--t:#b25cff}${S} .pn-ctag .pn-tier-legendary{--t:#ff9f43}${S} .pn-ctag .pn-tier-artifact{--t:#e6cc80}
    ${S} .pn-ctag-fact{display:inline-flex;align-items:baseline;gap:5px;white-space:nowrap;color:#9b92a6}
    ${S} .pn-ctag-fact b{color:#c9c1d2;font-weight:500}
    ${S} .pn-ctag-fact[data-tone=bad] b{color:#ff5252}${S} .pn-ctag-fact[data-tone=warn] b{color:#f2c94c}${S} .pn-ctag-fact[data-tone=ok] b{color:#3ecf7e}
    ${S} .pn-ctag-main>*+*:not(.pn-ctag-tier){position:relative;padding-left:12px}
    ${S} .pn-ctag-main>*+*:not(.pn-ctag-tier)::before{content:"";position:absolute;left:0;top:50%;width:1px;height:12px;margin-top:-6px;background:rgba(255,255,255,.12)}
    ${S} .pn-ctag-main>.pn-ctag-detail,${S} .pn-ctag-main>.pn-ctag-note{flex:0 1 auto!important;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${S} .pn-ctag-detail{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap!important;color:#9b92a6!important;font-size:12px!important}
    ${S} .pn-ctag-note{color:#7f768a}
    ${S} .pn-ctag .pn-cooler-fit{font:600 11px/1 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.02em!important}
    /* price columns: the entry switch and its hint appear when the row is in use */
    ${S} .rig-slot-price .pn-cv.is-slot{opacity:0;transition:opacity .15s}
    ${S} .rig-slot-row:hover .rig-slot-price .pn-cv.is-slot,${S} .rig-slot-price:focus-within .pn-cv.is-slot,${S} .rig-slot-price .pn-cv.is-slot:has(.pn-cv-hint.is-convert),${S} .rig-slot-price .pn-cv.is-slot:has(.pn-cv-hint.is-error){opacity:1}
    ${S} .rig-slot-price input.pn-orig-quiet:not(:focus){color:#5d5568!important}
    /* component icon */
    ${S} .pn-slot-name{display:inline-flex;align-items:center;gap:8px;white-space:nowrap}
    ${S} .pn-slot-name .pn-ico{flex:none;opacity:.9}
    ${S} .rig-slot-label:has(.pn-bc-flag) .pn-bc-flag{margin-left:24px}
    /* Build Check flag under the component name */
    ${S} .rig-slot-label:has(.pn-bc-flag){flex-direction:column!important;align-items:flex-start!important;justify-content:center;gap:3px!important}
    ${S} .pn-bc-flag{display:inline-block;font:600 11px/1.2 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.01em;cursor:help;white-space:nowrap}
    ${S} .pn-bc-flag::after{content:attr(data-flag)}
    ${S} .pn-bc-flag.is-warn{color:#f2c94c}${S} .pn-bc-flag.is-fail{color:#ff6b6b}
    /* empty rows step back until used */
    ${S} .rig-slot-row.pn-row-empty>.rig-slot-label,${S} .rig-slot-row.pn-row-empty .rig-slot-control>select,${S} .rig-slot-row.pn-row-empty .rig-empty-slot{opacity:.5;transition:opacity .15s}
    ${S} .rig-slot-row.pn-row-empty:hover>.rig-slot-label,${S} .rig-slot-row.pn-row-empty:focus-within>.rig-slot-label,${S} .rig-slot-row.pn-row-empty:hover .rig-slot-control>select,${S} .rig-slot-row.pn-row-empty:focus-within .rig-slot-control>select,${S} .rig-slot-row.pn-row-empty:hover .rig-empty-slot,${S} .rig-slot-row.pn-row-empty:focus-within .rig-empty-slot{opacity:1}
    ${S} [data-rig-slot-quickfill]{display:inline-flex!important;align-items:center;max-width:100%;min-width:0;white-space:nowrap;overflow:hidden;font:500 12.5px/1 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important}
    ${S} [data-rig-slot-quickfill] .pn-qf-name{display:inline-block;max-width:260px;margin-left:4px;overflow:hidden;text-overflow:ellipsis;color:#9b92a6}
    /* RAM picker and advanced panels speak the same sans as the other rows */
    ${S} .rig-ram-vault-picker>label>span{font:500 12px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}
    ${S} .rig-ram-vault-picker select,${S} .rig-ram-vault-picker option,${S} .rig-slot-detail select option{font:400 14px 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important}
    ${S} .pn-cap-details>summary{font:500 12px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}
    ${S} .pn-ctag .pn-bw-unmatched{padding:0 8px;height:20px;border-radius:5px;font:600 11px/20px 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.02em!important}
    ${S} .pn-ctag .pn-cooler-fit{text-transform:none!important}
    @media (hover:none){${S} .rig-slot-price .pn-cv.is-slot{opacity:1}}
    @media (prefers-reduced-motion:reduce){${S} .rig-slot-price .pn-cv.is-slot{transition:none}}
    @media (max-width:900px){${S} .rig-catalog-meta.pn-ctag{flex-wrap:wrap}${S} .pn-ctag-main{flex-wrap:wrap;overflow:visible}${S} .pn-ctag-main>*+*:not(.pn-ctag-tier){padding-left:0}${S} .pn-ctag-main>*+*:not(.pn-ctag-tier)::before{display:none}${S} .pn-ctag-side{margin-left:0}}
  `;
  document.head.appendChild(style);

  globalThis.PN_RIG_TAGS = Object.freeze({__v1: true, arrange, shortName});
})();

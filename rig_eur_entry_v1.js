"use strict";

/*
  PROFITNODE — Rig Assembly reads in EUR and lets you type RSD.

  Rig amounts are stored as canonical RSD. This layer changes only how the Rig Assembly editor shows and takes them:

    - Everything the editor prints (Total Paid, Expected Profit, ROI cards, ...) is rendered in EUR.
    - The Paid, Original, Expected Sale Price and Est. Market Value boxes hold EUR. Under each one a small EUR | RSD switch lets you
      type dinars instead: pick RSD, or type "12000 RSD" / "100 EUR" straight into the box. While you type, a line
      shows the converted amount; Enter (or leaving the box) converts it, seals the box in EUR and puts the switch
      back to EUR. The saved value is the exact RSD you typed (or the EUR amount converted at the app's fixed rate).
    - Owned (read-only) parts show their cost in EUR as well.

  The sidebar "Display currency" and every other screen are untouched.
*/
(function installRigEurEntryV1(){
  if (typeof document === "undefined" || globalThis.PN_RIG_EUR || typeof renderRigEditor !== "function" || typeof PN_BUDGET === "undefined") return;

  const HOME = "EUR";
  const toEurNum = rsd => rsdToEur(Number(rsd) || 0);
  const eurText = rsd => { const v = Math.round(toEurNum(rsd) * 100) / 100; return Number.isInteger(v) ? String(v) : v.toFixed(2); };
  const rsdText = rsd => String(Math.round(Number(rsd) || 0));

  /* ---------- pure helpers (also used by the tests) ---------- */
  // "105", "12.500 RSD", "€ 100", "12000 дин." -> {ok, rsd, cur, amount}; mixed currencies and text are rejected.
  function readEntry(text, selected){
    const raw = String(text == null ? "" : text).trim();
    const sel = selected === "RSD" ? "RSD" : HOME;
    if (!raw) return {ok:true, rsd:0, cur:sel, amount:0};
    const eur = /(?:\bEUR\b|€)/i.test(raw), din = /(?:\bRSD\b|\bdin(?:ara)?\b|дин\.?)/i.test(raw);
    if (eur && din) return {ok:false, error:"Enter one currency: EUR or RSD."};
    const cur = eur ? "EUR" : din ? "RSD" : sel;
    const num = raw.replace(/\b(?:EUR|RSD|din(?:ara)?)\b|€|дин\.?/gi, "").trim();
    const r = PN_BUDGET.parse(num, cur);
    if (r.ok) return {ok:true, rsd:r.rsd, cur, amount:r.amount};
    if (r.code === "ZERO") return {ok:true, rsd:0, cur, amount:0};
    return {ok:false, error:"Enter a plain number, e.g. 105 or 12.500."};
  }
  // What the box says while a different currency is being typed, and what an EUR box says about its RSD value.
  function hintFor(entry){
    if (!entry || !entry.ok || !(entry.rsd > 0)) return "";
    if (entry.cur === "RSD") return "= " + money(toEurNum(entry.rsd), "EUR") + " · Enter to lock";
    return "≈ " + money(entry.rsd, "RSD");
  }
  globalThis.PN_RIG_EUR = Object.freeze({readEntry, hintFor, eurText});

  /* ---------- everything the editor prints reads in EUR ---------- */
  function inEur(fn){
    const prev = globalThis.displayCurrency;
    globalThis.displayCurrency = () => HOME;
    try { return fn(); } finally { globalThis.displayCurrency = prev; }
  }
  const baseEditor = renderRigEditor;
  renderRigEditor = function(){ return inEur(() => baseEditor.apply(this, arguments)); };
  renderRigEditor.__pnRigEur = true;

  /* ---------- the boxes ---------- */
  const SLOT_SEL = 'input[data-rig-slot-field$=".cost"], input[data-rig-slot-field$=".originalPrice"]';
  const SALE_SEL = 'input[data-rig-field="expectedSalePrice"], input[data-rig-field="estimatedMarketValue"]';
  // Vault parts' Paid / Original (rig_vault_price_edit_v1.js): same switch, saved to the Parts Vault record on commit
  const VAULT_SEL = "input[data-rig-vault-field]";
  const BOX_SEL = SLOT_SEL + ", " + SALE_SEL + ", " + VAULT_SEL;
  const isVault = inp => inp.matches(VAULT_SEL);
  const isSale = inp => inp.matches(SALE_SEL);
  const draft = () => (typeof state !== "undefined" && state.rigDraft) || null;

  function ref(inp){
    const d = draft();
    if (!d) return null;
    if (isVault(inp)) {
      const [k, f] = inp.getAttribute("data-rig-vault-field").split(".");
      if (!globalThis.PN_RIG_VAULT_EDIT) return null;
      return {get: () => PN_RIG_VAULT_EDIT.total(k, f), set: () => {}, commit: v => PN_RIG_VAULT_EDIT.save(k, f, v)};
    }
    if (isSale(inp)) { const f = inp.getAttribute("data-rig-field"); return {get: () => Number(d[f]) || 0, set: v => { d[f] = v; }}; }
    const [k, f] = inp.getAttribute("data-rig-slot-field").split(".");
    const slot = d.slots && d.slots[k];
    if (!slot) return null;
    return {get: () => Number(slot[f]) || 0, set: v => { slot[f] = v; }};
  }
  const curOf = inp => (inp.__pnCv && inp.__pnCv.getAttribute("data-cv-cur")) || HOME;

  function paintHint(inp, entry){
    const w = inp.__pnCv;
    if (!w) return;
    const h = w.querySelector(".pn-cv-hint");
    let e = entry || readEntry(inp.value, curOf(inp));
    // a sealed EUR box still stands for the exact RSD that is saved, so say that, not the rounded euros converted back
    const r = ref(inp);
    if (e.ok && e.cur === HOME && r && Number(e.amount) === Number(eurText(r.get()))) e = Object.assign({}, e, {rsd: r.get()});
    h.textContent = e.ok ? hintFor(e) : e.error;
    h.classList.toggle("is-convert", !!e.ok && e.cur === "RSD" && e.rsd > 0);
    h.classList.toggle("is-error", !e.ok);
    if (e.ok) inp.removeAttribute("aria-invalid"); else inp.setAttribute("aria-invalid", "true");
  }

  function setCurrency(inp, cur){
    const w = inp.__pnCv, r = ref(inp);
    if (!w || !r || w.getAttribute("data-cv-cur") === cur) return;
    // switching only re-expresses what the box shows; the saved amount is not touched until the box is edited
    const typed = readEntry(inp.value, w.getAttribute("data-cv-cur"));
    const rsd = typed.ok ? typed.rsd : r.get();
    w.setAttribute("data-cv-cur", cur);
    w.querySelectorAll(".pn-cv-b").forEach(b => b.setAttribute("aria-pressed", b.getAttribute("data-cv-b") === cur ? "true" : "false"));
    inp.value = rsd > 0 ? (cur === "RSD" ? rsdText(rsd) : eurText(rsd)) : (isSale(inp) ? "" : "0");
    paintHint(inp);
  }

  function decorate(){
    if (!draft()) return;
    document.querySelectorAll("input.rig-price-input[readonly]").forEach(inp => {
      if (inp.__pnRigEur || inp.classList.contains("pn-bw-unset-original") || inp.hasAttribute("data-rig-postage-amount")) return;
      inp.__pnRigEur = true;
      const displayed = Number(inp.value);
      // Inventory prices are rendered in the rig's currency; EUR rigs are already converted by the core.
      if (inp.value !== "" && Number.isFinite(displayed)){
        inp.type = "text";
        inp.value = displayed > 0 ? (draft().currency === "EUR" ? (Math.round(displayed * 100) / 100).toFixed(2) : eurText(displayed)) : "0";
      }
    });
    document.querySelectorAll(BOX_SEL).forEach(inp => {
      if (inp.__pnCv || inp.readOnly) return;
      const r = ref(inp);
      if (!r) return;
      const rsd = isSale(inp) ? r.get() : (Number(inp.value) || 0);
      inp.type = "text";
      inp.setAttribute("inputmode", "decimal");
      inp.removeAttribute("step"); inp.removeAttribute("min");
      inp.value = rsd > 0 ? eurText(rsd) : (isSale(inp) ? "" : "0");
      const w = document.createElement("span");
      w.className = "pn-cv " + (isSale(inp) ? "is-sale" : "is-slot") + (isVault(inp) ? " is-vault" : "");
      w.setAttribute("data-cv-cur", HOME);
      w.setAttribute("role", "group");
      w.setAttribute("aria-label", "Entry currency");
      w.innerHTML = '<span class="pn-cv-sw">' + ["EUR", "RSD"].map(c => '<button type="button" class="pn-cv-b" data-cv-b="' + c + '" aria-pressed="' + (c === HOME ? "true" : "false") + '" title="Type this amount in ' + c + '">' + c + "</button>").join("")
        + '</span><span class="pn-cv-hint" aria-live="polite"></span>';
      inp.__pnCv = w; w.__pnInp = inp;
      inp.insertAdjacentElement("afterend", w);
      paintHint(inp);
    });
  }

  /* ---------- events ----------
     The editor's own handlers read the box as "display currency" and write RSD. For these boxes we hand them the EUR
     equivalent of what was typed (capture phase), then put the typed text back and write the exact RSD (bubble phase). */
  let live = null;
  const eurForCore = rsd => (Math.round(toEurNum(rsd) * 100000) / 100000).toFixed(5);

  window.addEventListener("input", ev => {
    const inp = ev.target && ev.target.matches && ev.target.matches(BOX_SEL) ? ev.target : null;
    if (!inp || !inp.__pnCv) return;
    const r = ref(inp), entry = readEntry(inp.value, curOf(inp));
    live = {inp, entry, before: r ? r.get() : 0, text: inp.value, from: inp.selectionStart, to: inp.selectionEnd, prevDebounced: typeof renderDebounced === "function" ? renderDebounced : null};
    // Decide from the text the user actually typed, before handing a converted number to the core handler.
    // RSD entries must not schedule a redraw that destroys the field mid-edit.
    const plainEuros = entry.ok && entry.cur === HOME && curOf(inp) === HOME && /^\d*(?:[.,]\d*)?$/.test(inp.value);
    inp.value = eurForCore(entry.ok ? entry.rsd : (r ? r.get() : 0));
    if (live.prevDebounced && !plainEuros) {
      globalThis.renderDebounced = () => {};
      try { clearTimeout(__pnRenderDebounceTimer); } catch (_e) {}   // a redraw queued by the previous keystroke would wipe what is being typed
    }
  }, true);

  window.addEventListener("input", () => {
    if (!live) return;
    const {inp, entry, before, text, from, to, prevDebounced} = live;
    live = null;
    if (prevDebounced) globalThis.renderDebounced = prevDebounced;
    const r = ref(inp);
    inp.value = text;
    try { inp.setSelectionRange(from, to); } catch (_e) {}
    if (r) r.set(entry.ok ? entry.rsd : before);   // text that is not an amount never reaches the saved value
    paintHint(inp, entry);
  }, false);

  let sealing = null;
  window.addEventListener("change", ev => {
    const inp = ev.target && ev.target.matches && ev.target.matches(BOX_SEL) ? ev.target : null;
    if (!inp || !inp.__pnCv) return;
    const r = ref(inp), entry = readEntry(inp.value, curOf(inp));
    sealing = {inp, entry, r, before: r ? r.get() : 0};
    inp.value = eurForCore(entry.ok ? entry.rsd : (r ? r.get() : 0));
  }, true);

  window.addEventListener("change", () => {
    if (!sealing) return;
    const {inp, entry, r, before} = sealing;
    sealing = null;
    if (!entry.ok || !r) { if (r) r.set(before); if (typeof render === "function") render(); return; }
    if (r.commit) { r.commit(entry.rsd); if (typeof render === "function") render(); return; }
    const was = r.get();
    r.set(entry.rsd);
    // the editor's own handler already rendered with the EUR equivalent; render again only if that was not exact
    // (and always for the sale price / market value boxes, which have no change handler of its own)
    if (isSale(inp) || Math.abs(was - entry.rsd) > 1e-6) { if (typeof render === "function") render(); }
  }, false);

  /* ---------- a click that blurs an edited box must still land ----------
     Clicking a button straight after typing blurs the box, which fires "change", which re-renders the editor. The page is
     rebuilt between mouse-down and mouse-up, so the button the person pressed is gone and the click is lost. While the
     mouse is held, renders caused by that change are postponed until the click has finished. */
  let pointerDown = false, realRender = null, wantRender = false, safety = 0;
  const flushRender = () => {
    clearTimeout(safety);
    if (!wantRender) return;
    wantRender = false;
    if (typeof render === "function") render();
  };
  const letGo = () => { pointerDown = false; setTimeout(flushRender, 0); };
  window.addEventListener("pointerdown", () => { pointerDown = true; }, true);
  window.addEventListener("pointerup", letGo, true);
  window.addEventListener("pointercancel", letGo, true);
  window.addEventListener("blur", () => { pointerDown = false; }, true);
  window.addEventListener("change", ev => {
    const t = ev.target;
    if (!pointerDown || realRender || typeof render !== "function" || !t || !t.closest || !t.closest("input,select,textarea")) return;
    realRender = render;
    globalThis.render = function(){ wantRender = true; clearTimeout(safety); safety = setTimeout(flushRender, 1500); };
  }, true);
  window.addEventListener("change", () => {
    if (!realRender) return;
    globalThis.render = realRender;
    realRender = null;
  }, false);

  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest(".pn-cv-b") : null;
    const w = b && b.closest(".pn-cv");
    let inp = w && w.__pnInp;
    if (!inp) return;
    ev.preventDefault();
    if (wantRender) {
      // the box the person just edited is waiting to be re-drawn; draw it first, then apply the click to the fresh copy of the same box
      const key = inp.getAttribute("data-rig-slot-field") || inp.getAttribute("data-rig-field");
      flushRender();
      decorate();
      inp = Array.from(document.querySelectorAll(BOX_SEL)).find(x => (x.getAttribute("data-rig-slot-field") || x.getAttribute("data-rig-field")) === key) || null;
      if (!inp || !inp.__pnCv) return;
    }
    setCurrency(inp, b.getAttribute("data-cv-b"));
    try { inp.focus(); } catch (_e) {}
  });

  /* ---------- keep up with re-renders (before paint, so a box never flashes the raw RSD number) ---------- */
  try { new MutationObserver(() => decorate()).observe(document.body, {childList: true, subtree: true}); } catch (_e) {}
  decorate();

  const css = document.createElement("style");
  css.id = "pn-rig-eur-style";
  css.textContent = [
    ".pn-cv{display:flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:2px 8px;margin-top:4px;font:400 11.5px/1.3 system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--pa-mute,#8f94a6)}",
    ".pn-cv-sw{display:inline-flex;border:1px solid rgba(255,255,255,.16);border-radius:6px;overflow:hidden}",
    ".pn-cv-b{appearance:none;margin:0;border:0;background:transparent;color:inherit;padding:2px 7px;font:600 10.5px/1.3 system-ui,-apple-system,'Segoe UI',sans-serif;letter-spacing:.06em;cursor:pointer}",
    ".pn-cv-b+.pn-cv-b{border-left:1px solid rgba(255,255,255,.16)}",
    ".pn-cv-b:hover{color:var(--pa-text,#e8eaf2)}",
    ".pn-cv-b[aria-pressed=true]{background:rgba(255,255,255,.12);color:var(--pa-text,#e8eaf2)}",
    ".pn-cv-b:focus-visible{outline:2px solid #7fb1ff;outline-offset:-2px}",
    ".pn-cv-hint{font-variant-numeric:tabular-nums;min-height:1em}",
    ".pn-rsd-tip{cursor:help;text-decoration:underline dotted;text-decoration-color:rgba(255,255,255,.35);text-underline-offset:3px}",
    ".pn-cv-hint.is-convert{color:#f2c94c}",
    ".pn-cv-hint.is-error{color:#ff9a9a}",
    // the Paid / Original cell is a flex row: the switch and hint go below the box instead of squeezing it
    ".rig-slot-price:has(>.pn-cv){flex-wrap:wrap;align-content:flex-start}",
    ".rig-slot-price>input:has(+.pn-cv){flex:1 0 100%}",
    // the switch is one slim line; its hint floats just below it, inside the row's own padding, so rows keep their height
    ".pn-cv.is-slot{flex:1 0 100%;position:relative;margin-top:3px;height:19px}",
    ".pn-cv.is-slot .pn-cv-hint{position:absolute;right:0;top:100%;white-space:nowrap;line-height:1.25;pointer-events:none;z-index:2}",
    // Expected Sale Price: the switch replaces the workspace's fixed currency label, and sits under the box
    '.planner-kpi-input[data-rig-field="expectedSalePrice"]~.bw-unit,.planner-kpi-input[data-rig-field="estimatedMarketValue"]~.bw-unit{display:none}',
    ".kpi-value:has(>.pn-cv.is-sale){display:flex;flex-wrap:wrap;justify-content:flex-end;align-items:center}",
    ".pn-cv.is-sale{flex:1 0 100%;margin-top:4px}",
    ".rig-slot-price.is-secondary .pn-cv{opacity:0;transition:opacity .15s}",
    ".rig-slot-price.is-secondary:focus-within .pn-cv,.rig-slot-price.is-secondary:hover .pn-cv,.rig-slot-price.is-secondary .pn-cv:has(.pn-cv-hint.is-convert){opacity:1}",
    "@media (prefers-reduced-motion:reduce){.rig-slot-price.is-secondary .pn-cv{transition:none}}"
  ].join("\n");
  document.head.appendChild(css);
})();

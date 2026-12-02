"use strict";

/*
  PROFITNODE Postage - BLOODWORKS rig integration v1

  - Planned (not yet bought) rig parts get a "+ Postage" control beside their paid price.
    slot.postage = {amount (canonical RSD, same unit as slot.cost), currency:"RSD", status:"ESTIMATED"};
    postage_costs_v1.js adds it to the slot cost, so the budget rail, the allocation
    planner, rig profit, ROI and margin all see price + postage with no second formula.
  - Owned (vault) parts already carry their postage through inventoryAcquisitionCost();
    the slot only explains it ("2.500 + 585 postage") and never charges it again.
  - The paid-price box always shows the seller price alone, never price + postage.
*/
(function installRigPostageV1(){
  if (typeof ROUTES === "undefined" || typeof PN_POSTAGE === "undefined" || globalThis.PN_RIG_POSTAGE) return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route || route.__pnRigPostageV1) return;
  route.__pnRigPostageV1 = true;

  const esc = s => typeof escHtml === "function" ? escHtml(s) : String(s);
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  // The Rig Assembly editor reads in EUR whatever the sidebar says; postage follows it. Storage stays canonical RSD.
  const toDisplay = rsd => { const v = Math.round(rsdToEur(num(rsd)) * 100) / 100; return Number.isInteger(v) ? String(v) : v.toFixed(2); };
  const show = rsd => money(rsdToEur(num(rsd)), "EUR");
  function readAmount(raw){
    if (globalThis.PN_RIG_EUR) { const r = PN_RIG_EUR.readEntry(raw, "EUR"); return r.ok ? r.rsd : null; }
    const n = Number(String(raw).replace(",", "."));
    return Number.isFinite(n) ? eurToRsd(n) : null;
  }
  const roundRsd = v => Math.round(num(v) * 100) / 100;

  function defaultRsd(){
    const d = PN_POSTAGE.settings();
    return roundRsd(convert(d.amount, d.currency, "RSD"));
  }

  function controlHtml(key, slot){
    const on = !!(slot.postage && num(slot.postage.amount) >= 0 && slot.postage.enabled !== false);
    const amount = on ? toDisplay(num(slot.postage.amount)) : "";
    const landed = num(slot.cost) + (on ? num(slot.postage.amount) : 0);
    return '<div class="pn-rgpg' + (on ? " is-on" : "") + '" data-rig-postage="' + esc(key) + '">' +
      '<label class="pn-rgpg-t"><input type="checkbox" data-rig-postage-toggle="' + esc(key) + '"' + (on ? " checked" : "") + '><span>+ Postage</span></label>' +
      (on ? '<input class="rig-price-input pn-rgpg-amt" type="text" inputmode="decimal" title="Postage in EUR (type e.g. 600 RSD for dinars)" data-rig-postage-amount="' + esc(key) + '" aria-label="Estimated postage for ' + esc(key) + '" value="' + esc(amount) + '">' +
        '<small data-rig-postage-landed>Landed ' + esc(show(landed)) + '</small>' : "") +
      '</div>';
  }

  function ownedNoteHtml(r){
    if (!r || !(num(r.postage) > 0)) return "";
    return '<small class="pn-rgpg-note" data-rig-postage-owned>' + esc(show(num(r.priceOnly))) + ' + ' + esc(show(num(r.postage))) + ' postage</small>';
  }

  /* ---------- category-level postage (BUDGET ALLOCATION envelope toggle) ----------
     A category with a planned part drives that part's own postage (the same switch as the bay).
     A category with no part yet keeps a postage reserve on the draft (rig.postageReserve[cat]),
     counted as planned spend in the budget; it migrates onto the part once one is chosen.
     A category whose parts are all owned only reports the postage already inside their cost. */
  const catOf = k => k === "STORAGE" ? "STORAGE" : /^STORAGE\d+$/.test(k) ? "STORAGE_EXTRA" : k;
  const slotOn = slot => !!(slot && slot.postage && num(slot.postage.amount) >= 0 && slot.postage.enabled !== false);
  function catSlots(rig, cat){
    return (typeof RIG_SLOTS !== "undefined" ? RIG_SLOTS : []).filter(k => catOf(k) === cat && rig && rig.slots && rig.slots[k]).map(k => ({key: k, slot: rig.slots[k]}));
  }
  function reserveRaw(rig, cat){
    const r = rig && rig.postageReserve && rig.postageReserve[cat];
    return r && num(r.amount) > 0 ? roundRsd(r.amount) : 0;
  }
  function catState(rig, cat){
    const ss = catSlots(rig, cat), planned = ss.filter(x => x.slot.kind !== "INVENTORY"), owned = ss.filter(x => x.slot.kind === "INVENTORY");
    if (planned.length){
      const on = planned.filter(x => slotOn(x.slot));
      return {mode: "slot", on: on.length > 0, amount: on.reduce((t, x) => t + num(x.slot.postage.amount), 0)};
    }
    if (owned.length){
      const amount = owned.reduce((t, x) => t + num((rigSlotResolved(x.slot, "RSD", x.key) || {}).postage), 0);
      return {mode: "owned", on: amount > 0, amount};
    }
    const rv = reserveRaw(rig, cat);
    return {mode: "reserve", on: rv > 0, amount: rv};
  }
  function reserveFor(rig, cat){
    return cat !== "RESERVE" && catState(rig, cat).mode === "reserve" ? reserveRaw(rig, cat) : 0;
  }
  function reserveTotal(rig){
    return ["CPU","GPU","RAM","MOBO","PSU","CASE","COOLER","STORAGE","STORAGE_EXTRA"].reduce((t, c) => t + reserveFor(rig, c), 0);
  }
  function toggleCat(rig, cat){
    const st = catState(rig, cat);
    if (st.mode === "owned") return false;
    if (st.mode === "slot"){
      catSlots(rig, cat).filter(x => x.slot.kind !== "INVENTORY").forEach(x => {
        if (st.on) delete x.slot.postage; else x.slot.postage = {amount: defaultRsd(), currency: "RSD", status: "ESTIMATED"};
      });
    } else {
      rig.postageReserve = rig.postageReserve || {};
      if (st.on) delete rig.postageReserve[cat]; else rig.postageReserve[cat] = {amount: defaultRsd()};
      if (!Object.keys(rig.postageReserve).length) delete rig.postageReserve;
    }
    return true;
  }
  // a part chosen for a category that held a reserve takes the postage over, so it is never counted twice
  function migrateReserve(rig){
    if (!rig || !rig.postageReserve) return;
    Object.keys(rig.postageReserve).forEach(cat => {
      const ss = catSlots(rig, cat);
      if (!ss.length) return;
      const planned = ss.filter(x => x.slot.kind !== "INVENTORY");
      if (planned.length && !planned.some(x => slotOn(x.slot))) planned[0].slot.postage = {amount: roundRsd(rig.postageReserve[cat].amount), currency: "RSD", status: "ESTIMATED"};
      delete rig.postageReserve[cat];
    });
    if (!Object.keys(rig.postageReserve).length) delete rig.postageReserve;
  }

  if (globalThis.PN_BUDGET && typeof PN_BUDGET.rigModel === "function" && !PN_BUDGET.rigModel.__pnPostageReserve){
    const baseModel = PN_BUDGET.rigModel;
    const withReserve = function(rig){
      const m = baseModel.apply(this, arguments);
      const rv = m && m.kind === "rig" ? reserveTotal(rig) : 0;
      if (!(rv > 0)) return m;
      const out = Object.assign({}, m);
      out.postageReserve = rv;
      out.plannedCash = num(m.plannedCash) + rv;
      out.committed = num(m.committed) + rv;
      out.available = num(m.limit) - out.committed;
      out.variance = out.available;
      if (typeof PN_BUDGET.toneFor === "function"){
        const t = PN_BUDGET.toneFor(m.limit, out.committed, 0);
        out.usedPct = t.pct; out.tone = t.tone;
        if (m.limit > 0) out.status = t.status;
      }
      return out;
    };
    withReserve.__pnPostageReserve = true;
    PN_BUDGET.rigModel = withReserve;
    globalThis.pnRigBudgetModel = withReserve;
  }

  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-rig-alloc-post]") : null;
    if (!b || b.disabled) return;
    ev.preventDefault(); ev.stopPropagation();
    const rig = state.rigDraft;
    if (rig && toggleCat(rig, b.getAttribute("data-rig-alloc-post"))) render();
  }, true);

  const prevRender = route.render;
  route.render = function(){
    if (state.rigDraft) migrateReserve(state.rigDraft);
    const html = String(prevRender.apply(this, arguments));
    const rig = state.rigDraft;
    if (!rig || !rig.slots || html.indexOf("rig-slot-row") < 0) return html;
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      let touched = false;
      tpl.content.querySelectorAll(".rig-slot-row").forEach(row => {
        const cost = row.querySelector('input[data-rig-slot-field$=".cost"]');
        const ro = row.querySelector('.rig-slot-price[data-label="PAID PRICE"] input[readonly]');
        if (cost){
          const key = cost.getAttribute("data-rig-slot-field").split(".")[0];
          const slot = rig.slots[key];
          if (!slot || slot.kind === "INVENTORY") return;
          cost.setAttribute("value", String(num(slot.cost)));
          const detail = row.querySelector(".rig-slot-detail");
          if (!detail) return;
          (detail.querySelector(".rig-catalog-meta") || detail).insertAdjacentHTML("beforeend", controlHtml(key, slot));
          touched = true;
        } else if (ro){
          const label = row.querySelector(".rig-slot-label");
          const key = (RIG_SLOTS || []).find(k => RIG_SLOT_LABELS && RIG_SLOT_LABELS[k] === (label && label.textContent.trim()));
          const slot = key && rig.slots[key];
          if (!slot || slot.kind !== "INVENTORY") return;
          const note = ownedNoteHtml(rigSlotResolved(slot, "RSD", key));
          const detail = row.querySelector(".rig-slot-detail");
          if (note && detail){ (detail.querySelector(".rig-catalog-meta") || detail).insertAdjacentHTML("beforeend", note); touched = true; }
        }
      });
      return touched ? tpl.innerHTML : html;
    } catch (_e) { return html; }
  };

  function slotOf(key){ return state.rigDraft && state.rigDraft.slots ? state.rigDraft.slots[key] : null; }

  document.addEventListener("change", ev => {
    const t = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-toggle]") : null;
    if (!t) return;
    ev.stopPropagation();
    const slot = slotOf(t.getAttribute("data-rig-postage-toggle"));
    if (!slot) return;
    if (t.checked) slot.postage = {amount: defaultRsd(), currency: "RSD", status: "ESTIMATED"};
    else delete slot.postage;
    render();
  }, true);

  document.addEventListener("input", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-amount]") : null;
    if (!inp) return;
    ev.stopPropagation();
    const slot = slotOf(inp.getAttribute("data-rig-postage-amount"));
    if (!slot) return;
    const raw = inp.value.trim(), rsd = raw === "" ? 0 : readAmount(raw);
    if (rsd == null) { inp.setAttribute("aria-invalid", "true"); return; }
    inp.removeAttribute("aria-invalid");
    slot.postage = {amount: Math.max(0, roundRsd(rsd)), currency: "RSD", status: "ESTIMATED"};
    const landed = inp.parentElement && inp.parentElement.querySelector("[data-rig-postage-landed]");
    if (landed) landed.textContent = "Landed " + show(num(slot.cost) + num(slot.postage.amount));
  }, true);

  document.addEventListener("change", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-amount]") : null;
    if (!inp) return;
    ev.stopPropagation();
    render();
  }, true);

  const style = document.createElement("style");
  style.id = "pn-rig-postage-v1";
  style.textContent = `
    .pn-rgpg{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:8px}
    .pn-rgpg-t{display:inline-flex;align-items:center;gap:6px;font-size:11px;color:#9b92a6;cursor:pointer;white-space:nowrap}
    .pn-rgpg-t input{width:14px!important;height:14px!important;min-height:0!important;padding:0!important;margin:0;accent-color:#ff2349}
    .pn-rgpg-amt{width:120px;box-sizing:border-box}
    .pn-rgpg small,.pn-rgpg-note{font-size:10.5px;color:#9b92a6;font-variant-numeric:tabular-nums}
    .pn-rgpg-note{display:block;margin-top:6px}
    .rig-catalog-meta .pn-rgpg{margin:0 0 0 auto;flex-wrap:nowrap;gap:4px 10px;padding:0 0 0 10px;height:21px;align-self:center}
    .rig-catalog-meta .pn-rgpg-t{margin:0!important;padding:0!important;line-height:1!important;min-height:0!important;height:18px!important}
    .rig-catalog-meta .pn-rgpg-amt{height:24px!important;min-height:0;width:96px;padding:0 6px;font-size:12px}
    @media (min-width:1200px){
      .rig-catalog-meta:has(>.pn-rgpg:not(.is-on)){flex-wrap:nowrap}
      .rig-catalog-meta:has(>.pn-rgpg:not(.is-on)) .pn-meta-detail{min-width:0!important;flex:0 1 auto!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
    }
    .rig-catalog-meta .pn-rgpg-note{margin:0 0 0 auto;display:inline-block}
    .pn-rig-budget-row .pn-pg-sub{display:block;font-size:10.5px;color:#9b92a6;font-style:normal;margin-top:1px}
  `;
  document.head.appendChild(style);

  globalThis.PN_RIG_POSTAGE = {__v1: true, controlHtml, ownedNoteHtml, defaultRsd, catState, reserveFor, reserveTotal, toggleCat, migrateReserve};
})();

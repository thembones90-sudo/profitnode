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
  const toDisplay = rsd => typeof rsdToDisplayValue === "function" ? rsdToDisplayValue(rsd) : rsd;
  const show = rsd => typeof formatMoney === "function" ? formatMoney(rsd) : String(rsd) + " RSD";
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
      (on ? '<input class="rig-price-input pn-rgpg-amt" type="number" step="0.01" min="0" inputmode="decimal" data-rig-postage-amount="' + esc(key) + '" aria-label="Estimated postage for ' + esc(key) + '" value="' + esc(amount) + '">' +
        '<small data-rig-postage-landed>Landed ' + esc(show(landed)) + '</small>' : "") +
      '</div>';
  }

  function ownedNoteHtml(r){
    if (!r || !(num(r.postage) > 0)) return "";
    return '<small class="pn-rgpg-note" data-rig-postage-owned>' + esc(show(num(r.priceOnly))) + ' + ' + esc(show(num(r.postage))) + ' postage</small>';
  }

  const prevRender = route.render;
  route.render = function(){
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
    const raw = inp.value;
    slot.postage = {amount: raw === "" ? 0 : Math.max(0, roundRsd(displayValueToRsd(raw))), currency: "RSD", status: "ESTIMATED"};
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

  globalThis.PN_RIG_POSTAGE = {__v1: true, controlHtml, ownedNoteHtml, defaultRsd};
})();

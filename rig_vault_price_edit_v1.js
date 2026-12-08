"use strict";

/*
  PROFITNODE — Vault part prices editable from Rig Assembly v1

  A Vault part's Paid and Original used to be read-only in the rig ("Managed from Inventory"). They are the
  owner's numbers, so both boxes are editable here and save straight to the part's own Parts Vault record —
  there is still exactly one record of each price:
    - Paid is the part's full cost (purchase price + repairs + postage + incoming shipping attached to it).
      Typing a new Paid sets the purchase price so the full cost matches; the attached extras stay as they are.
    - Original is the part's estimated market value.
    - A slot that holds several Vault items (RAM sticks) splits the new total in proportion to their current
      amounts, or evenly when they have none.
  Entry uses the same per-box EUR | RSD switch as every other price box (RSD converts to EUR automatically).
  Storage follows each item's own currency.
*/
(function installRigVaultPriceEditV1(){
  if (typeof document === "undefined" || typeof ROUTES === "undefined" || globalThis.PN_RIG_VAULT_EDIT) return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route || route.__pnRigVaultEditV1) return;
  route.__pnRigVaultEditV1 = true;

  const EPS = 0.005;
  const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
  const toRsd = (v, cur) => convert(num(v), cur || "RSD", "RSD");
  const fromRsd = (rsd, cur) => convert(rsd, "RSD", cur || "RSD");
  const eur = rsd => globalThis.PN_RIG_EUR ? PN_RIG_EUR.eurText(rsd) : (Math.round(rsdToEur(rsd) * 100) / 100).toFixed(2);

  function itemsOf(slot){
    if (!slot || slot.kind !== "INVENTORY") return [];
    const ids = typeof rigInventoryItemIds === "function" ? rigInventoryItemIds(slot) : (Array.isArray(slot.inventoryItemIds) && slot.inventoryItemIds.length ? slot.inventoryItemIds : [slot.inventoryItemId]);
    return ids.map(id => id && Store.get("inventory", id)).filter(Boolean);
  }
  const fullCost = it => inventoryAcquisitionCost(it, "RSD");
  const purchase = it => toRsd(it.purchasePrice, it.currency);
  const market = it => toRsd(it.estimatedMarketValue, it.currency);

  // spread a new total over items, in proportion to what they hold now (evenly when they hold nothing)
  function spread(total, current){
    const sum = current.reduce((t, v) => t + v, 0);
    return current.map(v => sum > EPS ? total * v / sum : total / current.length);
  }

  function save(key, field, rsd){
    const slot = state.rigDraft && state.rigDraft.slots && state.rigDraft.slots[key];
    const items = itemsOf(slot);
    if (!items.length) return false;
    if (field === "cost") {
      const extras = items.reduce((t, it) => t + Math.max(0, fullCost(it) - purchase(it)), 0);
      const parts = spread(Math.max(0, rsd - extras), items.map(purchase));
      items.forEach((it, i) => Actions.updateInventory(it.id, {purchasePrice: Math.round(fromRsd(parts[i], it.currency) * 100) / 100}));
    } else {
      const parts = spread(Math.max(0, rsd), items.map(market));
      items.forEach((it, i) => Actions.updateInventory(it.id, {estimatedMarketValue: Math.round(fromRsd(parts[i], it.currency) * 100) / 100}));
    }
    return true;
  }

  function unlock(row){
    const mode = row.querySelector("select[data-rig-slot-mode]");
    const key = mode && mode.getAttribute("data-rig-slot-mode");
    const slot = key && state.rigDraft && state.rigDraft.slots && state.rigDraft.slots[key];
    const items = itemsOf(slot);
    if (!items.length) return;
    const extras = items.reduce((t, it) => t + Math.max(0, fullCost(it) - purchase(it)), 0);
    row.querySelectorAll(".rig-slot-price input.rig-price-input[readonly]").forEach(inp => {
      if (inp.hasAttribute("data-rig-postage-amount")) return;
      const original = !!inp.closest(".is-secondary");
      const rsd = original ? items.reduce((t, it) => t + market(it), 0) : items.reduce((t, it) => t + fullCost(it), 0);
      inp.removeAttribute("readonly");
      inp.removeAttribute("step"); inp.removeAttribute("min");
      inp.setAttribute("type", "text");
      inp.setAttribute("inputmode", "decimal");
      inp.setAttribute("data-rig-vault-field", key + "." + (original ? "original" : "cost"));
      inp.classList.add("pn-vault-edit");
      inp.classList.remove("pn-bw-unset-original");
      inp.setAttribute("value", rsd > EPS ? String(Math.round(rsd * 100) / 100) : "0");
      inp.setAttribute("placeholder", original ? "—" : "0");
      const what = original ? "estimated market value" : "purchase price" + (extras > EPS ? " (keeps €" + eur(extras) + " repairs/postage/shipping)" : "");
      inp.setAttribute("title", "Saves to Parts Vault: " + what + (items.length > 1 ? ", split across " + items.length + " items" : "") + ". Type e.g. 3000 RSD for dinars.");
      inp.setAttribute("aria-label", (original ? "Original price" : "Paid") + " for " + key + ", saves to Parts Vault");
    });
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    if (!state.rigDraft || html.indexOf("rig-slot-row") < 0) return html;
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      tpl.content.querySelectorAll(".rig-slot-row").forEach(unlock);
      return tpl.innerHTML;
    } catch (_e) { return html; }
  };

  function total(key, field){
    const slot = state.rigDraft && state.rigDraft.slots && state.rigDraft.slots[key];
    const items = itemsOf(slot);
    return field === "original" ? items.reduce((t, it) => t + market(it), 0) : items.reduce((t, it) => t + fullCost(it), 0);
  }

  function commit(inp){
    const [key, field] = String(inp.getAttribute("data-rig-vault-field")).split(".");
    const raw = inp.value.trim();
    let rsd = 0;
    if (raw !== "") {
      const r = globalThis.PN_RIG_EUR ? PN_RIG_EUR.readEntry(raw, "EUR") : {ok: Number.isFinite(Number(raw.replace(",", "."))), rsd: eurToRsd(Number(raw.replace(",", ".")))};
      if (!r.ok) { inp.setAttribute("aria-invalid", "true"); return; }
      rsd = r.rsd;
    }
    inp.removeAttribute("aria-invalid");
    if (save(key, field, rsd)) render();
  }

  // typing, the EUR | RSD switch and saving run through the shared entry in rig_eur_entry_v1.js;
  // this only covers a box that entry has not taken over (no switch attached)
  document.addEventListener("change", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-vault-field]") : null;
    if (!inp || inp.__pnCv) return;
    commit(inp);
  }, false);
  document.addEventListener("keydown", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-vault-field]") : null;
    if (inp && ev.key === "Enter") { ev.preventDefault(); inp.blur(); }
  }, true);

  const S = '.pn-rig-cmd.content[data-rig-view="editor"]';
  const style = document.createElement("style");
  style.id = "pn-rig-vault-edit-v1";
  style.textContent = `
    ${S} .rig-slot-price{position:relative}
    ${S} .rig-slot-price:focus-within .pn-cv.is-vault .pn-cv-hint::after{content:"Saves to Parts Vault";display:block;margin-top:2px;color:#9b92a6}
    ${S} input.pn-vault-edit[aria-invalid=true]{border-color:#ff6b6b!important}
  `;
  document.head.appendChild(style);

  globalThis.PN_RIG_VAULT_EDIT = Object.freeze({__v1: true, save, spread, total});
})();

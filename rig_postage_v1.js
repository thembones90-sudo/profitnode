"use strict";

/*
  PROFITNODE Postage - BLOODWORKS rig integration v1

  For planned parts the postage envelope is a per-build marker: "I paid postage for this part in this build" (default €5).
  - Stored on the rig only: rig.postagePaid[slotKey or category] = {amount (canonical RSD)}.
  - The component-row envelope and the Budget allocation envelope flip the same marker.
  - It takes its amount off this rig's budget (Build budget and Remaining budget), once.
  - On a Parts Vault part the envelope IS that part's postage (item.postage): row envelope, Budget allocation
    envelope and the Parts Vault form show and edit one value, counted once inside the part's cost.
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

  // The same envelope icon as the budget allocation panel. Off: outline, a click adds the default postage.
  // On: highlighted, the hover text gives the amount and landed cost; a click opens a small editor with ×.
  let editKey = null, editWas = null;
  const ENVELOPE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>';
  /* ---------- postage paid in THIS build ----------
     A per-part marker on the rig: rig.postagePaid[key] = {amount (canonical RSD)}. key is the part's slot key
     (CPU, STORAGE2, …), or the category key while that category has no part. The component-row envelope and the
     Budget allocation envelope flip the same marker. For a Parts Vault part see vaultIds/setVault below. */
  const flags = rig => (rig && rig.postagePaid) || {};
  function flagRaw(rig, key){ const f = flags(rig)[key]; return f && num(f.amount) > 0 ? roundRsd(f.amount) : 0; }
  function setFlag(rig, key, rsd){
    if (!rig) return;
    if (rsd == null) {
      if (rig.postagePaid) { delete rig.postagePaid[key]; if (!Object.keys(rig.postagePaid).length) delete rig.postagePaid; }
      return;
    }
    rig.postagePaid = rig.postagePaid || {};
    rig.postagePaid[key] = {amount: Math.max(0, roundRsd(rsd))};
  }
  /* ONE postage per part, in sync everywhere (owner's rule, 2026-12-13).
     A Vault part's postage lives on its Parts Vault record (item.postage): the component-row envelope,
     the Budget allocation envelope and the Parts Vault form all read and write that one value, and it is
     counted once, inside the part's cost (inventoryAcquisitionCost). A rig marker on a Vault slot is only
     an older leftover: it counts while the Vault part has no postage of its own, and the first edit moves
     it onto the Vault record. Planned parts keep the rig marker. */
  const vaultIds = (rig, key) => {
    const slot = rig && rig.slots && rig.slots[key];
    if (!slot || slot.kind !== "INVENTORY" || typeof rigInventoryItemIds !== "function") return [];
    return rigInventoryItemIds(slot).filter(id => Store.get("inventory", id));
  };
  const vaultPost = (rig, key) => vaultIds(rig, key).reduce((t, id) => t + num(PN_POSTAGE.costIn(Store.get("inventory", id), "RSD")), 0);
  const inShipment = (rig, key) => vaultIds(rig, key).some(id => { const p = PN_POSTAGE.of(Store.get("inventory", id)); return !!(p && p.shipmentId); });
  function countedRaw(rig, key){
    const f = flagRaw(rig, key);
    return f > 0 && vaultIds(rig, key).length && vaultPost(rig, key) > 0 ? 0 : f;
  }
  function shownRaw(rig, key){
    return vaultIds(rig, key).length ? (roundRsd(vaultPost(rig, key)) || flagRaw(rig, key)) : flagRaw(rig, key);
  }
  function setVault(rig, key, rsd){
    const ids = vaultIds(rig, key);
    if (!ids.length) return;
    if (inShipment(rig, key)) {
      state.rigNotice = {tone: "warn", text: "This part's postage is shared by one shipment with other parts. Change it in Parts Vault, so every part of the shipment stays right."};
      return;
    }
    setFlag(rig, key, null);
    const want = rsd != null && rsd > 0 ? rsd : 0;
    ids.forEach((id, i) => {
      const item = Store.get("inventory", id), p = PN_POSTAGE.of(item);
      // saved in the part's own currency, so its cash flow lands in the same pool as the part's purchase
      const c = String(item.currency || "RSD").toUpperCase() === "EUR" ? "EUR" : "RSD";
      const amount = c === "EUR" ? Math.round(rsdToEur(want) * 100) / 100 : want;
      if (i === 0 && want > 0) Actions.updateInventory(id, {postageEnabled: true, postageAmount: amount, postageCurrency: c, postageStatus: p ? p.status : "CONFIRMED", postageMethod: p ? p.method : ""});
      else if (p) Actions.updateInventory(id, {postageEnabled: false});
    });
  }
  function src(key, rig){
    const r = rig || state.rigDraft;
    if (!r) return null;
    const vault = vaultIds(r, key).length > 0;
    return {
      vault,
      get: () => { const v = shownRaw(r, key); return v > 0 ? v : null; },
      price: () => {
        const slot = r.slots && r.slots[key];
        const res = slot ? rigSlotResolved(slot, "RSD", key) || {} : {};
        return vault && num(res.postage) > 0 ? num(res.priceOnly) : num(res.cost);
      },
      set: rsd => vault ? setVault(r, key, rsd) : setFlag(r, key, rsd)
    };
  }

  function controlHtml(key){
    const p = src(key);
    if (!p) return "";
    const cur = p.get(), on = cur != null;
    const k = esc(key);
    const effect = p.vault ? (inShipment(state.rigDraft,key) ? "Shared shipment. Edit in Parts Vault." : "Updates Parts Vault immediately. Confirmed postage changes cash.") : "This build only. Cash stays unchanged.";
    if (!on) {
      const tip = "Add postage (" + show(defaultRsd()).replace(/\.00$/, "") + "). " + effect;
      return '<div class="pn-rgpg" data-rig-postage="' + k + '"><button type="button" class="pn-rgpg-ico" data-rig-postage-add="' + k + '" aria-pressed="false" title="' + esc(tip) + '" aria-label="' + esc(tip + " for " + key) + '">' + ENVELOPE + '</button></div>';
    }
    const amount = show(cur).replace(/\.00$/, ""), landed = "Landed " + show(p.price() + cur);
    const tip = "Postage " + amount + ". Click to remove. " + effect;
    const icon = '<button type="button" class="pn-rgpg-ico is-on" data-rig-postage-remove="' + k + '" data-rig-postage-on="' + k + '" aria-pressed="true" title="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + ENVELOPE + '</button>';
    const amt = '<button type="button" class="pn-rgpg-amtbtn" data-rig-postage-edit="' + k + '" title="Change the postage amount. ' + esc(effect) + '" aria-label="' + esc("Change postage amount for " + key + ", now " + amount) + '">' + esc(amount) + '</button>';
    if (editKey !== key) return '<div class="pn-rgpg is-on" data-rig-postage="' + k + '">' + icon + amt + '</div>';
    return '<div class="pn-rgpg is-on is-edit" data-rig-postage="' + k + '">' + icon + '<span class="pn-rgpg-cur">€</span>' +
      '<input class="rig-price-input pn-rgpg-amt" type="text" inputmode="decimal" title="Postage in EUR (type e.g. 600 RSD for dinars)" data-rig-postage-amount="' + k + '" aria-label="Estimated postage for ' + k + ' in EUR" value="' + esc(toDisplay(cur)) + '">' +
      '<small data-rig-postage-landed>' + esc(landed) + '</small>' +
      '<button type="button" class="pn-rgpg-x" data-rig-postage-remove="' + k + '" aria-label="Remove postage" title="Remove postage">×</button></div>';
  }

  function ownedNoteHtml(r){
    if (!r || !(num(r.postage) > 0)) return "";
    return '<small class="pn-rgpg-note" data-rig-postage-owned>' + esc(show(num(r.priceOnly))) + ' + ' + esc(show(num(r.postage))) + ' postage</small>';
  }

  /* ---------- category view (Budget allocation envelope) ----------
     A category is "on" when any of its parts (or the category itself, while it has no part) carries the marker. */
  const catOf = k => k === "STORAGE" ? "STORAGE" : /^STORAGE\d+$/.test(k) ? "STORAGE_EXTRA" : k;
  const CATS9 = ["CPU","GPU","RAM","MOBO","PSU","CASE","COOLER","STORAGE","STORAGE_EXTRA"];
  const slotKeysOf = (rig, cat) => (typeof RIG_SLOTS !== "undefined" ? RIG_SLOTS : []).filter(k => catOf(k) === cat && rig && rig.slots && rig.slots[k]);
  const scopeLocked = (rig, k) => !!(globalThis.PN_RIG_SCOPE && PN_RIG_SCOPE.isLocked(rig, k));
  const keysFor = (rig, cat) => Object.keys(flags(rig)).filter(k => catOf(k) === cat && !scopeLocked(rig, k));
  // amount: the postage shown on the envelopes (Vault postage included); counted: what the rig adds on top of
  // part costs (Vault postage is already inside the part's cost, so it is never added twice).
  function catState(rig, cat, describeEdit=false){
    const slots = slotKeysOf(rig, cat).filter(k => !scopeLocked(rig, k));
    const keys = Array.from(new Set(keysFor(rig, cat).concat(slots)));
    let amount = 0, counted = 0, owned = false;
    keys.forEach(k => { amount += shownRaw(rig, k); counted += countedRaw(rig, k); if (vaultIds(rig, k).length) owned = true; });
    if (!describeEdit) return {mode: owned ? "owned" : "flag", on: amount > 0, amount, counted};
    const affected = amount > 0 ? slots.filter(k => vaultPost(rig,k)>0) : slots.slice(0,1);
    const editsVault = affected.some(k => vaultIds(rig,k).length && !inShipment(rig,k));
    const shared = affected.some(k => inShipment(rig,k));
    return {mode: owned ? "owned" : "flag", on: amount > 0, amount, counted, editsVault, shared};
  }
  function reserveFor(rig, cat){ return catState(rig, cat).counted; }
  function reserveTotal(rig){ return CATS9.reduce((t, c) => t + reserveFor(rig, c), 0); }
  function toggleCat(rig, cat){
    if (!rig) return false;
    if (catState(rig, cat).on) {
      keysFor(rig, cat).forEach(k => setFlag(rig, k, null));
      slotKeysOf(rig, cat).forEach(k => { if (vaultPost(rig, k) > 0) setVault(rig, k, null); });
    } else {
      const k = slotKeysOf(rig, cat).filter(x => !scopeLocked(rig, x))[0] || cat;
      src(k, rig).set(defaultRsd());
    }
    return true;
  }
  // Older drafts kept postage on planned slots (slot.postage) or as category reserves; both become markers once.
  // A category marker set before its part existed moves onto that part's key, so row and panel share one marker.
  function migrateReserve(rig){
    if (!rig) return;
    if (rig.postageReserve) {
      Object.keys(rig.postageReserve).forEach(cat => {
        const a = num(rig.postageReserve[cat] && rig.postageReserve[cat].amount);
        if (a > 0 && !catState(rig, cat).on) setFlag(rig, slotKeysOf(rig, cat)[0] || cat, a);
      });
      delete rig.postageReserve;
    }
    delete rig.postageMoved;
    if (rig.slots) Object.keys(rig.slots).forEach(k => {
      const slot = rig.slots[k];
      if (!slot || slot.kind === "INVENTORY" || !slot.postage) return;
      const a = num(slot.postage.amount);
      if (a > 0 && !flagRaw(rig, k)) setFlag(rig, k, a);
      delete slot.postage;
    });
    Object.keys(flags(rig)).forEach(k => {
      if (!CATS9.includes(k) || (rig.slots && rig.slots[k])) return;
      const sk = slotKeysOf(rig, k)[0];
      if (sk && sk !== k && !flagRaw(rig, sk)) { setFlag(rig, sk, flagRaw(rig, k)); setFlag(rig, k, null); }
    });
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
      // A suggested list price must cover the postage too, exactly like Target margin in the pricing panel.
      if (m.suggested != null && Number(m.suggestedMarginPct) > 0 && typeof suggestedSalePrice === "function") out.suggested = suggestedSalePrice(num(m.totalBasis) + rv, Number(m.suggestedMarginPct));
      if (m.resale){
        const r = Object.assign({}, m.resale);
        r.breakEven = num(r.breakEven) + rv; r.profitBasis = num(r.target) - r.breakEven;
        r.marginPct = num(r.target) > 0 ? r.profitBasis / num(r.target) * 100 : null; r.cashRecovery = num(r.cashRecovery) - rv;
        out.resale = r;
      }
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
    try { if (rig && toggleCat(rig, b.getAttribute("data-rig-alloc-post"))) render(); }
    catch (err) { console.error("[PROFITNODE postage] allocation toggle failed for " + b.getAttribute("data-rig-alloc-post"), err); render(); }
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
          (detail.querySelector(".rig-catalog-meta") || detail).insertAdjacentHTML("beforeend", controlHtml(key));
          touched = true;
        } else if (ro){
          const label = row.querySelector(".rig-slot-label");
          const key = (RIG_SLOTS || []).find(k => RIG_SLOT_LABELS && RIG_SLOT_LABELS[k] === (label && label.textContent.trim()));
          const slot = key && rig.slots[key];
          if (!slot || slot.kind !== "INVENTORY") return;
          const control = controlHtml(key);
          const detail = row.querySelector(".rig-slot-detail");
          if (control && detail){ (detail.querySelector(".rig-catalog-meta") || detail).insertAdjacentHTML("beforeend", control); touched = true; }
        }
      });
      return touched ? tpl.innerHTML : html;
    } catch (_e) { return html; }
  };

  function slotOf(key){ return state.rigDraft && state.rigDraft.slots ? state.rigDraft.slots[key] : null; }
  let pending = null;
  function commitPending(){ if (!pending) return; const p = src(pending.key), v = pending.rsd; pending = null; if (p) p.set(v); }

  document.addEventListener("click", ev => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-add],[data-rig-postage-edit],[data-rig-postage-remove]") : null;
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    const key = b.getAttribute("data-rig-postage-add") || b.getAttribute("data-rig-postage-edit") || b.getAttribute("data-rig-postage-remove");
    const p = src(key);
    if (!p) { console.error("[PROFITNODE postage] no postage source for " + key); return; }
    try {
    if (b.hasAttribute("data-rig-postage-add")) { p.set(defaultRsd()); editKey = null; }
    else if (b.hasAttribute("data-rig-postage-remove")) { p.set(null); editKey = null; }
    else if (editKey === key) { commitPending(); editKey = null; editWas = null; }
    else { commitPending(); editKey = key; editWas = p.get(); }
    } catch (err) { console.error("[PROFITNODE postage] toggle failed for " + key, err); editKey = null; }
    render();
    if (editKey) setTimeout(() => { const i = document.querySelector('[data-rig-postage-amount="' + key + '"]'); if (i) { i.focus(); try { i.select(); } catch (_e) {} } }, 0);
  }, true);
  document.addEventListener("focusout", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-amount]") : null;
    if (!inp || !editKey) return;
    const key = editKey;
    setTimeout(() => { if (editKey === key && !(document.activeElement && document.activeElement.closest && document.activeElement.closest("[data-rig-postage]"))) { commitPending(); editKey = null; render(); } }, 0);
  }, true);
  document.addEventListener("keydown", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-amount]") : null;
    if (!inp) return;
    if (ev.key === "Enter") { ev.preventDefault(); commitPending(); editKey = null; render(); }
    if (ev.key === "Escape") {
      ev.preventDefault();
      pending = null;
      const p = src(editKey);
      if (p && editWas != null) p.set(editWas);   // Escape puts back what was there before editing
      editKey = null; editWas = null; render();
    }
  }, true);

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
    const key = inp.getAttribute("data-rig-postage-amount"), p = src(key);
    if (!p) return;
    const raw = inp.value.trim(), rsd = raw === "" ? 0 : readAmount(raw);
    if (rsd == null) { inp.setAttribute("aria-invalid", "true"); return; }
    inp.removeAttribute("aria-invalid");
    // a planned part updates as you type; a Vault record is written once, when the edit is finished
    if (p.vault) pending = {key, rsd}; else p.set(rsd);
    const landed = inp.parentElement && inp.parentElement.querySelector("[data-rig-postage-landed]");
    if (landed) landed.textContent = "Landed " + show(p.price() + Math.max(0, rsd));
  }, true);

  document.addEventListener("change", ev => {
    const inp = ev.target && ev.target.closest ? ev.target.closest("[data-rig-postage-amount]") : null;
    if (!inp) return;
    ev.stopPropagation();
    commitPending();
    editKey = null;
    render();
  }, true);

  const style = document.createElement("style");
  style.id = "pn-rig-postage-v1";
  style.textContent = `
    .pn-rgpg{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:8px}
    .pn-rgpg-ico{appearance:none;flex:none;width:28px;height:24px;margin:0;padding:0;display:inline-flex;align-items:center;justify-content:center;border:1px solid rgba(255,255,255,.14);border-radius:6px;background:transparent;color:#9b92a6;cursor:pointer}
    .pn-rgpg-ico:hover,.pn-rgpg-ico:focus-visible{color:#f4f0f8;border-color:rgba(255,255,255,.3)}
    .pn-rgpg-ico.is-on{color:#ff9fb0;border-color:#ff2349;background:rgba(255,35,73,.14)}
    .pn-rgpg-amtbtn{appearance:none;margin:0;padding:2px 4px;border:0;border-radius:4px;background:none;color:#ff9fb0;font:600 12px/1 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap}
    .pn-rgpg-amtbtn:hover,.pn-rgpg-amtbtn:focus-visible{background:rgba(255,35,73,.12);color:#ffd0d8}
    .pn-rgpg-ico:focus-visible{outline:2px solid #ff7f95;outline-offset:2px}
    .pn-rgpg.is-edit .pn-rgpg-x{border:1px solid rgba(255,255,255,.14);border-radius:6px;height:24px;padding:0 8px}
    .pn-rgpg-add{appearance:none;border:0;background:none;padding:0;color:#9b92a6;font:500 12px/1.3 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer;white-space:nowrap}
    .pn-rgpg-add:hover,.pn-rgpg-add:focus-visible{color:#f4f0f8}
    .pn-rgpg-chip{display:inline-flex;align-items:center;height:22px;border:1px solid rgba(255,255,255,.14);border-radius:5px;overflow:hidden;white-space:nowrap}
    .pn-rgpg-edit,.pn-rgpg-x{appearance:none;border:0;background:none;margin:0;color:#c9c1d2;font:500 12px/1 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
    .pn-rgpg-edit{padding:0 8px;height:100%;font-variant-numeric:tabular-nums}
    .pn-rgpg-x{padding:0 7px;height:100%;border-left:1px solid rgba(255,255,255,.1);color:#7f768a}
    .pn-rgpg-edit:hover,.pn-rgpg-x:hover,.pn-rgpg-edit:focus-visible,.pn-rgpg-x:focus-visible{background:rgba(255,255,255,.06);color:#f4f0f8}
    .pn-rgpg-cur{color:#9b92a6;font-size:12px}
    .pn-rgpg.is-edit small{white-space:nowrap}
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

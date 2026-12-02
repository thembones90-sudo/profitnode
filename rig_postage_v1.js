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

  // The same envelope icon as the budget allocation panel. Off: outline, a click adds the default postage.
  // On: highlighted, the hover text gives the amount and landed cost; a click opens a small editor with ×.
  let editKey = null, editWas = null;
  const ENVELOPE = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5 12 13l8.5-6.5"/></svg>';
  // Where a row's postage lives: a planned part keeps it on the rig slot (canonical RSD); a Vault part keeps it
  // on its own Parts Vault record (inventory.postage, already inside that part's cost) — still one record each.
  function vaultItems(slot){
    const ids = Array.isArray(slot.inventoryItemIds) && slot.inventoryItemIds.length ? slot.inventoryItemIds : [slot.inventoryItemId];
    return ids.map(id => id && Store.get("inventory", id)).filter(Boolean);
  }
  const itemPostageRsd = it => it && it.postage && num(it.postage.amount) > 0 ? convert(num(it.postage.amount), it.postage.currency || it.currency || "RSD", "RSD") : 0;
  function src(key, rig){
    const slot = rig ? (rig.slots && rig.slots[key]) : slotOf(key);
    if (!slot) return null;
    if (slot.kind !== "INVENTORY") return {
      vault: false,
      get: () => slotOn(slot) ? num(slot.postage.amount) : null,
      price: () => num(slot.cost),
      set: rsd => { if (rsd == null) delete slot.postage; else slot.postage = {amount: Math.max(0, roundRsd(rsd)), currency: "RSD", status: "ESTIMATED"}; }
    };
    const items = vaultItems(slot);
    if (!items.length) {
      // Vault chosen but no part picked yet: the postage waits on the category and moves onto the part when one is picked
      const r = rig || state.rigDraft, cat = catOf(key);
      return {
        vault: false,
        get: () => reserveRaw(r, cat) > 0 ? reserveRaw(r, cat) : null,
        price: () => 0,
        set: rsd => {
          r.postageReserve = r.postageReserve || {};
          if (rsd == null) delete r.postageReserve[cat]; else r.postageReserve[cat] = {amount: Math.max(0, roundRsd(rsd))};
          if (!Object.keys(r.postageReserve).length) delete r.postageReserve;
        }
      };
    }
    return {
      vault: true,
      get: () => items.some(it => it.postage && num(it.postage.amount) > 0) ? items.reduce((t, it) => t + itemPostageRsd(it), 0) : null,
      price: () => items.reduce((t, it) => t + convert(num(it.purchasePrice), it.currency || "RSD", "RSD"), 0),
      set: rsd => {
        if (rsd == null) { items.forEach(it => { if (it.postage) Actions.updateInventory(it.id, {postage: null}); }); return; }
        // a slot with several items (RAM sticks) carries the change on its first item
        const first = items[0], others = items.slice(1).reduce((t, it) => t + itemPostageRsd(it), 0), c = first.currency || "RSD";
        const amount = Math.round(convert(Math.max(0, rsd - others), "RSD", c) * 100) / 100;
        // Postage set here belongs to this part. If the part shared a shipment (e.g. a bundle), that shipment's total
        // would re-split it straight back (to €0 when the shared total is 0), so the part gets its own postage instead.
        const prev = first.postage || {};
        Actions.updateInventory(first.id, {postage: {amount, currency: c, status: prev.status === "CONFIRMED" ? "CONFIRMED" : "ESTIMATED", method: prev.method || ""}});
      }
    };
  }

  function controlHtml(key){
    const p = src(key);
    if (!p) return "";
    const cur = p.get(), on = cur != null;
    const k = esc(key);
    if (!on) {
      const tip = "Add postage (" + show(defaultRsd()).replace(/\.00$/, "") + ")";
      return '<div class="pn-rgpg" data-rig-postage="' + k + '"><button type="button" class="pn-rgpg-ico" data-rig-postage-add="' + k + '" aria-pressed="false" title="' + esc(tip) + '" aria-label="' + esc(tip + " for " + key) + '">' + ENVELOPE + '</button></div>';
    }
    const amount = show(cur).replace(/\.00$/, ""), landed = "Landed " + show(p.price() + cur);
    const where = p.vault ? " · saved to Parts Vault" : "";
    const icon = '<button type="button" class="pn-rgpg-ico is-on" data-rig-postage-remove="' + k + '" data-rig-postage-on="' + k + '" aria-pressed="true" title="' + esc("Postage " + amount + " paid · " + landed + where + " · click to turn off") + '" aria-label="' + esc("Postage " + amount + " paid for " + key + ". Turn off postage") + '">' + ENVELOPE + '</button>';
    const amt = '<button type="button" class="pn-rgpg-amtbtn" data-rig-postage-edit="' + k + '" title="Change the postage amount" aria-label="' + esc("Change postage amount for " + key + ", now " + amount) + '">' + esc(amount) + '</button>';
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

  /* ---------- category-level postage (BUDGET ALLOCATION envelope toggle) ----------
     A category with a planned part drives that part's own postage (the same switch as the bay).
     A category with no part yet keeps a postage reserve on the draft (rig.postageReserve[cat]),
     counted as planned spend in the budget; it migrates onto the part once one is chosen.
     A category whose parts are all owned only reports the postage already inside their cost. */
  const catOf = k => k === "STORAGE" ? "STORAGE" : /^STORAGE\d+$/.test(k) ? "STORAGE_EXTRA" : k;
  const slotOn = slot => !!(slot && slot.postage && num(slot.postage.amount) >= 0 && slot.postage.enabled !== false);
  const hasPart = slot => !!slot && (slot.kind !== "INVENTORY" || vaultItems(slot).length > 0);
  function catSlots(rig, cat){
    // a Vault slot with no part chosen yet counts as "no part": its postage waits on the category
    return (typeof RIG_SLOTS !== "undefined" ? RIG_SLOTS : []).filter(k => catOf(k) === cat && rig && rig.slots && hasPart(rig.slots[k])).map(k => ({key: k, slot: rig.slots[k]}));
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
    if (st.mode === "owned"){
      // Vault parts: the same postage the component row shows, kept on the Parts Vault record
      const owned = catSlots(rig, cat).filter(x => x.slot.kind === "INVENTORY");
      if (st.on) owned.forEach(x => { const p = src(x.key, rig); if (p) p.set(null); });
      else { const p = owned.length && src(owned[0].key, rig); if (p) p.set(defaultRsd()); }
      return true;
    }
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
  // ...and goes back to the category if that part is removed again (rig.postageMoved remembers it until then).
  function migrateReserve(rig){
    if (!rig) return;
    if (rig.postageMoved) {
      Object.keys(rig.postageMoved).forEach(cat => {
        const ss = catSlots(rig, cat), planned = ss.filter(x => x.slot.kind !== "INVENTORY");
        if (!ss.length) {
          rig.postageReserve = rig.postageReserve || {};
          if (!(reserveRaw(rig, cat) > 0)) rig.postageReserve[cat] = {amount: roundRsd(rig.postageMoved[cat].amount)};
          delete rig.postageMoved[cat];
        } else if (!planned.length || !planned.some(x => slotOn(x.slot))) delete rig.postageMoved[cat];   // owned part, or postage switched off
      });
      if (!Object.keys(rig.postageMoved).length) delete rig.postageMoved;
    }
    if (!rig.postageReserve) return;
    Object.keys(rig.postageReserve).forEach(cat => {
      const ss = catSlots(rig, cat);
      if (!ss.length) return;
      const planned = ss.filter(x => x.slot.kind !== "INVENTORY"), owned = ss.filter(x => x.slot.kind === "INVENTORY");
      const amount = roundRsd(rig.postageReserve[cat].amount);
      if (planned.length && !planned.some(x => slotOn(x.slot))) {
        planned[0].slot.postage = {amount, currency: "RSD", status: "ESTIMATED"};
        rig.postageMoved = rig.postageMoved || {};
        rig.postageMoved[cat] = {amount};
      } else if (!planned.length && owned.length) {
        // a Vault part was picked: the postage moves onto its Parts Vault record (unless it already carries postage)
        const p = src(owned[0].key, rig);
        if (p && p.get() == null) p.set(amount);
      }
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

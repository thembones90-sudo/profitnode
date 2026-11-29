"use strict";

/*
  PROFITNODE Postage / Shipping Cost v1

  Extends the existing acquisition model; it adds no second ledger.

  - inventory.postage = {amount, currency, status, method, shipmentId, shipmentTotal}
    amount   = this item's postage (its allocated share when it ships in a shared parcel)
    status   = ESTIMATED (counts toward cost, never touches cash) | CONFIRMED (spent)
    shipmentTotal = what the whole parcel cost; every member's share sums to it exactly.
    A missing postage object means zero. Nothing is invented for legacy items.
  - inventoryAcquisitionCost() (the one cost basis used by sales, projects, rigs, ROI,
    margin and budgets) now includes postage, so every report follows automatically.
  - Cash: a CONFIRMED postage owns exactly one treasury flow of kind SHIPPING_IN
    (refType "inventory"), next to - never merged with - the ACQUISITION flow.
    Flows are delta based (applyTreasuryChange), so edits, corrections and refunds
    adjust the pool by the difference only. ESTIMATED postage owns no flow.
  - Rig slots that are still planned purchases carry slot.postage (canonical RSD),
    which rigSlotResolved() adds to the slot cost; owned slots already pay through the item.
*/
(function installPostageCostsV1(){
  if (typeof Actions === "undefined" || typeof Store === "undefined" || globalThis.PN_POSTAGE) return;

  const STATUSES = ["ESTIMATED", "CONFIRMED"];
  const METHODS = ["", "COURIER", "POST", "OTHER"];
  const METHOD_LABEL = {"": "Not set", COURIER: "Courier", POST: "Postal service", OTHER: "Other"};
  const FACTORY_DEFAULT = {amount: 5, currency: "EUR"};

  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
  const cur = c => String(c || "RSD").toUpperCase() === "EUR" ? "EUR" : "RSD";
  const unit = c => cur(c) === "EUR" ? 0.01 : 1;
  const round = (v, c) => { const u = unit(c); return Math.round(Math.round(num(v) / u) * u * 100) / 100; };
  const esc = s => typeof escHtml === "function" ? escHtml(s) : String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const conv = (v, from, to) => typeof convert === "function" ? convert(num(v), from || "RSD", to || "RSD") : num(v);
  const fmt = (v, c) => typeof money === "function" ? money(v, c) : String(v) + " " + c;
  const label = item => ((item && item.manufacturer || "") + " " + (item && item.model || "")).trim() || "Inventory item";

  /* ---------- data ---------- */
  function normalize(p){
    if (!p || typeof p !== "object") return null;
    const c = cur(p.currency);
    const amount = round(Math.max(0, num(p.amount)), c);
    const shipmentId = String(p.shipmentId || "").trim().slice(0, 40);
    const out = {
      amount, currency: c,
      status: p.status === "CONFIRMED" ? "CONFIRMED" : "ESTIMATED",
      method: METHODS.includes(p.method) ? p.method : "",
      shipmentId,
      shipmentTotal: shipmentId ? round(Math.max(0, p.shipmentTotal != null ? num(p.shipmentTotal) : amount), c) : null
    };
    return out;
  }

  function of(item){ return item ? normalize(item.postage) : null; }

  function costIn(item, currency){
    const p = of(item);
    return p && p.amount > 0 ? conv(p.amount, p.currency, currency || (item && item.currency) || "RSD") : 0;
  }

  function breakdown(item, currency){
    const c = currency || (item && item.currency) || "RSD";
    const price = conv(num(item && item.purchasePrice), (item && item.currency) || c, c);
    const postage = costIn(item, c);
    const p = of(item);
    return {currency: c, price, postage, landed: price + postage, status: p ? p.status : null, estimated: !!(p && p.status === "ESTIMATED" && p.amount > 0), postageInfo: p};
  }

  /* ---------- default postage (configurable, kept in the ledger meta) ---------- */
  function settings(){
    const meta = (Store.load().meta) || {};
    const d = meta.postageDefault;
    if (d && num(d.amount) >= 0 && d.amount != null) return {amount: round(d.amount, d.currency), currency: cur(d.currency)};
    return Object.assign({}, FACTORY_DEFAULT);
  }
  function setDefault(amount, currency){
    const ledger = Store.load();
    ledger.meta = ledger.meta || {};
    const c = cur(currency);
    ledger.meta.postageDefault = {amount: round(Math.max(0, num(amount)), c), currency: c};
    Store.persist();
    return settings();
  }

  /* ---------- treasury (one SHIPPING_IN flow per confirmed postage) ---------- */
  function syncFlow(id){
    if (typeof findTreasuryFlow !== "function" || typeof applyTreasuryChange !== "function") return;
    const item = Store.get("inventory", id);
    const ledger = Store.load();
    const t = ledger && ledger.treasury;
    if (!t || !Array.isArray(t.flows)) return;
    const p = of(item);
    const want = p && p.status === "CONFIRMED" && p.amount > 0 ? p : null;
    const ex = findTreasuryFlow(t, "inventory", id, "SHIPPING_IN");
    if (!want){
      if (ex){ removeTreasuryFlow(t, "inventory", id, "SHIPPING_IN"); Store.persist(); }
      return;
    }
    if (ex && cur(ex.currency) !== want.currency) removeTreasuryFlow(t, "inventory", id, "SHIPPING_IN");
    const again = findTreasuryFlow(t, "inventory", id, "SHIPPING_IN");
    if (again && num(again.amount) === want.amount && cur(again.currency) === want.currency) return;
    applyTreasuryChange(t, "inventory", id, "SHIPPING_IN", want.amount, want.currency, "Postage — " + label(item));
    Store.persist();
  }

  /* ---------- shared shipments ---------- */
  function members(shipmentId){
    if (!shipmentId) return [];
    return Store.all("inventory").filter(i => i && i.postage && String(i.postage.shipmentId || "") === shipmentId);
  }
  function shipmentSummary(shipmentId){
    const ms = members(shipmentId);
    if (!ms.length) return null;
    const first = of(ms[0]);
    return {id: shipmentId, count: ms.length, currency: first.currency, status: first.status, method: first.method,
      total: first.shipmentTotal, allocated: round(ms.reduce((s, i) => s + of(i).amount, 0), first.currency), items: ms.map(i => i.id)};
  }

  /* split `total` across the shipment by item price; the shares sum to the total exactly */
  function allocate(shipmentId, total, currency, extra){
    const ms = members(shipmentId);
    if (!ms.length) return null;
    const c = cur(currency || of(ms[0]).currency), u = unit(c);
    const totalU = Math.round(Math.max(0, num(total)) / u);
    let w = ms.map(i => Math.max(0, conv(num(i.purchasePrice), i.currency || "RSD", c)));
    let sumW = w.reduce((a, b) => a + b, 0);
    if (!(sumW > 0)){ w = ms.map(() => 1); sumW = ms.length; }
    const shares = w.map(x => Math.floor(totalU * x / sumW));
    let rem = totalU - shares.reduce((a, b) => a + b, 0);
    ms.map((_, k) => k).sort((a, b) => w[b] - w[a] || a - b).forEach(k => { if (rem > 0){ shares[k]++; rem--; } });
    const ex = extra || {};
    ms.forEach((item, k) => {
      const prev = of(item) || {};
      const next = normalize(Object.assign({}, prev, {
        amount: round(shares[k] * u, c), currency: c, shipmentId,
        status: ex.status || prev.status || "ESTIMATED", method: ex.method != null ? ex.method : (prev.method || ""),
        shipmentTotal: round(totalU * u, c)
      }));
      Store.update("inventory", item.id, {postage: next});
      syncFlow(item.id);
    });
    return shipmentSummary(shipmentId);
  }

  /* an item left the shipment: the remaining shares stay as they are; the parcel total follows them */
  function rebase(shipmentId){
    const ms = members(shipmentId);
    if (!ms.length) return;
    const c = of(ms[0]).currency;
    const total = round(ms.reduce((s, i) => s + of(i).amount, 0), c);
    ms.forEach(i => Store.update("inventory", i.id, {postage: Object.assign({}, of(i), {shipmentTotal: total})}));
  }

  let shipSeq = 0;
  function newShipmentId(){
    const used = new Set(Store.all("inventory").map(i => i && i.postage && i.postage.shipmentId).filter(Boolean));
    let id;
    do { shipSeq++; id = "SH-" + String(Date.now()).slice(-6) + (shipSeq > 1 ? "-" + shipSeq : ""); } while (used.has(id));
    return id;
  }

  /* ---------- form input -> postage object ---------- */
  const FLAT = ["postageEnabled", "postageAmount", "postageCurrency", "postageStatus", "postageMethod", "postageShipment"];
  function readInput(data){
    const flat = FLAT.some(k => Object.prototype.hasOwnProperty.call(data, k));
    if (!flat) return {present: Object.prototype.hasOwnProperty.call(data, "postage"), value: data.postage == null ? null : normalize(data.postage)};
    const on = !!data.postageEnabled;
    const value = on ? normalize({
      amount: data.postageAmount == null || data.postageAmount === "" ? 0 : data.postageAmount,
      currency: data.postageCurrency, status: data.postageStatus, method: data.postageMethod,
      shipmentId: data.postageShipment
    }) : null;
    FLAT.forEach(k => delete data[k]);
    return {present: true, value};
  }

  /* ---------- action wrappers (outermost, so inner treasury flows run first) ---------- */
  const baseAdd = Actions.addInventory;
  Actions.addInventory = function(data){
    data = Object.assign({}, data);
    const input = readInput(data);
    if (input.present && input.value) data.postage = input.value; else delete data.postage;
    const item = baseAdd.call(this, data);
    if (!item || !item.postage || window.__pnPersonalVaultTransfer) return item;
    const p = of(item);
    if (p.shipmentId) allocate(p.shipmentId, p.shipmentTotal != null ? p.shipmentTotal : p.amount, p.currency, {status: p.status, method: p.method});
    else syncFlow(item.id);
    return Store.get("inventory", item.id) || item;
  };

  const baseUpdate = Actions.updateInventory;
  Actions.updateInventory = function(id, data){
    data = Object.assign({}, data);
    const before = Store.get("inventory", id);
    const input = readInput(data);
    const oldShip = before && before.postage && String(before.postage.shipmentId || "");
    if (input.present){
      if (input.value) data.postage = input.value;
      else if (before && before.postage) data.postage = null;
      else delete data.postage;
    }
    const result = baseUpdate.call(this, id, data);
    if (!input.present || !result) return result;
    const p = of(result);
    if (p && p.shipmentId) allocate(p.shipmentId, p.shipmentTotal != null ? p.shipmentTotal : p.amount, p.currency, {status: p.status, method: p.method});
    else syncFlow(id);
    if (oldShip && (!p || p.shipmentId !== oldShip)) rebase(oldShip);
    return Store.get("inventory", id) || result;
  };

  const baseRemove = Actions.removeInventory;
  Actions.removeInventory = function(id){
    const item = Store.get("inventory", id);
    if (item && item.postage){
      const sold = ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"].includes(item.status) ||
        Store.all("sales").some(s => s.inventoryItemId === item.id && typeof saleStateResolved === "function" && saleStateResolved(s) === "COMPLETED");
      const t = Store.load().treasury;
      if (!sold && t && Array.isArray(t.flows) && typeof removeTreasuryFlow === "function") removeTreasuryFlow(t, "inventory", id, "SHIPPING_IN");
    }
    const out = baseRemove.call(this, id);
    const ship = item && item.postage && String(item.postage.shipmentId || "");
    if (ship) rebase(ship);
    Store.persist();
    return out;
  };

  /* ---------- the one cost basis ---------- */
  if (typeof inventoryAcquisitionCost === "function" && !inventoryAcquisitionCost.__pnPostageV1){
    const baseCost = inventoryAcquisitionCost;
    inventoryAcquisitionCost = function(item, currency){
      if (!item) return 0;
      const c = currency || item.currency || "RSD";
      return baseCost(item, c) + costIn(item, c);
    };
    inventoryAcquisitionCost.__pnPostageV1 = true;
  }

  /* planned rig slots: slot.postage (canonical RSD, same unit as slot.cost) */
  function slotPostage(slot){
    if (!slot || slot.kind === "INVENTORY" || !slot.postage) return 0;
    return Math.max(0, num(slot.postage.amount));
  }
  if (typeof rigSlotResolved === "function" && !rigSlotResolved.__pnPostageV1){
    const baseResolved = rigSlotResolved;
    rigSlotResolved = function(slot){
      const out = baseResolved.apply(this, arguments);
      if (!out || !slot) return out;
      if (slot.kind === "INVENTORY"){
        const items = out.items || (out.item ? [out.item] : []);
        const cur0 = typeof arguments[1] === "string" && (arguments[1] === "RSD" || arguments[1] === "EUR") ? arguments[1] : "RSD";
        let post = 0;
        items.forEach(it => { post += costIn(it, cur0); });
        if (post > 0){ out.postage = post; out.priceOnly = num(out.cost) - post; }
        return out;
      }
      const add = slotPostage(slot);
      if (add > 0){
        out.priceOnly = num(out.cost);
        out.postage = add;
        out.cost = num(out.cost) + add;
      }
      return out;
    };
    rigSlotResolved.__pnPostageV1 = true;
  }

  /* ---------- UI: inventory form ---------- */
  function shipmentOptionsHtml(excludeId){
    const ids = new Set();
    Store.all("inventory").forEach(i => { const p = i && i.postage; if (p && p.shipmentId && i.id !== excludeId) ids.add(String(p.shipmentId)); });
    return Array.from(ids).map(id => '<option value="' + esc(id) + '"></option>').join("");
  }

  function formBlockHtml(rec){
    const p = of(rec);
    const d = settings();
    const on = !!p;
    const amount = p ? (p.shipmentId && p.shipmentTotal != null ? p.shipmentTotal : p.amount) : d.amount;
    const c = p ? p.currency : d.currency;
    const status = p ? p.status : "ESTIMATED";
    const method = p ? p.method : "";
    const opt = (v, text, cur0) => '<option value="' + esc(v) + '"' + (v === cur0 ? " selected" : "") + ">" + esc(text) + "</option>";
    return '<div class="field pn-pg" data-pn-postage data-pn-postage-default-amount="' + esc(d.amount) + '" data-pn-postage-default-currency="' + esc(d.currency) + '" data-pn-postage-item="' + esc(rec && rec.id || "") + '" style="flex:1 1 100%">' +
      '<label class="pn-pg-toggle"><input type="checkbox" name="postageEnabled" data-pn-postage-toggle' + (on ? " checked" : "") + '><span>Postage / shipping required</span></label>' +
      '<div class="pn-pg-body" data-pn-postage-body' + (on ? "" : " hidden") + '>' +
        '<div class="pn-pg-grid">' +
          '<label class="pn-pg-f"><span data-pn-postage-amount-label>' + (p && p.shipmentId ? "Shipment postage (total)" : "Postage amount") + '</span><input type="number" name="postageAmount" min="0" step="any" inputmode="decimal" value="' + esc(amount) + '" data-pn-postage-amount></label>' +
          '<label class="pn-pg-f"><span>Currency</span><select name="postageCurrency" data-pn-postage-currency>' + opt("EUR", "EUR", c) + opt("RSD", "RSD", c) + '</select></label>' +
          '<label class="pn-pg-f"><span>Postage status</span><select name="postageStatus" data-pn-postage-status>' + opt("ESTIMATED", "Estimated", status) + opt("CONFIRMED", "Confirmed (paid)", status) + '</select></label>' +
          '<label class="pn-pg-f"><span>Delivery method</span><select name="postageMethod">' + METHODS.map(m => opt(m, METHOD_LABEL[m], method)).join("") + '</select></label>' +
          '<label class="pn-pg-f pn-pg-wide"><span>Shared shipment reference (optional)</span><input type="text" name="postageShipment" list="pn-pg-shipments" maxlength="40" placeholder="Same reference on every part in one parcel" value="' + esc(p ? p.shipmentId : "") + '" data-pn-postage-shipment><datalist id="pn-pg-shipments">' + shipmentOptionsHtml(rec && rec.id) + '</datalist></label>' +
        '</div>' +
        '<div class="pn-pg-sum" data-pn-postage-sum aria-live="polite"></div>' +
        '<div class="pn-pg-foot"><span data-pn-postage-note></span><button type="button" class="btn btn-sm btn-ghost" data-pn-postage-make-default>Make this the default</button></div>' +
      '</div></div>';
  }

  if (typeof FORM_SCHEMAS !== "undefined" && typeof FORM_SCHEMAS.inventory === "function" && !FORM_SCHEMAS.inventory.__pnPostageV1){
    const baseSchema = FORM_SCHEMAS.inventory;
    const wrapped = function(entity){
      const schema = baseSchema(entity);
      const data = [
        {key: "postageEnabled", type: "text", pnPostageData: true},
        {key: "postageAmount", type: "number", pnPostageData: true},
        {key: "postageCurrency", type: "text", pnPostageData: true},
        {key: "postageStatus", type: "text", pnPostageData: true},
        {key: "postageMethod", type: "text", pnPostageData: true},
        {key: "postageShipment", type: "text", pnPostageData: true}
      ];
      const block = {key: "postageUi", type: "postageUi", pnPostageUi: true};
      const at = schema.fields.findIndex(f => f.key === "currency");
      if (at >= 0) schema.fields.splice(at + 1, 0, block, ...data);
      else schema.fields.push(block, ...data);
      return schema;
    };
    wrapped.__pnPostageV1 = true;
    FORM_SCHEMAS.inventory = wrapped;
  }

  if (typeof renderFieldHtml === "function" && !renderFieldHtml.__pnPostageV1){
    const baseField = renderFieldHtml;
    renderFieldHtml = function(field, rec){
      if (field && field.pnPostageData) return "";
      if (field && field.pnPostageUi) return formBlockHtml(rec);
      return baseField.apply(this, arguments);
    };
    renderFieldHtml.__pnPostageV1 = true;
  }

  /* RAM sticks created from one form share one parcel, so the postage is charged once */
  if (typeof handleFormSubmit === "function" && !handleFormSubmit.__pnPostageV1){
    const baseSubmit = handleFormSubmit;
    handleFormSubmit = function(form){
      try {
        if (form && form.dataset && form.dataset.entityForm === "inventory" && !form.dataset.id){
          const on = form.querySelector('[name="postageEnabled"]');
          const ship = form.querySelector('[name="postageShipment"]');
          const category = (form.querySelector('[name="category"]') || {}).value;
          const draft = category === "RAM" && typeof inventoryRamDraftFromForm === "function" ? inventoryRamDraftFromForm(form) : null;
          if (on && on.checked && ship && !String(ship.value || "").trim() && draft && Number(draft.moduleCount) > 1 && Number(draft.moduleCapacity) > 0) ship.value = newShipmentId();
        }
      } catch (_e) {}
      return baseSubmit.apply(this, arguments);
    };
    handleFormSubmit.__pnPostageV1 = true;
  }

  /* ---------- UI: live preview ---------- */
  function refreshPreview(form){
    const box = form && form.querySelector("[data-pn-postage]");
    if (!box) return;
    const on = box.querySelector("[data-pn-postage-toggle]").checked;
    const body = box.querySelector("[data-pn-postage-body]");
    body.hidden = !on;
    const priceCur = cur((form.querySelector('[name="currency"]') || {}).value);
    const price = num((form.querySelector('[name="purchasePrice"]') || {}).value);
    const amount = num((box.querySelector("[data-pn-postage-amount]") || {}).value);
    const pc = cur((box.querySelector("[data-pn-postage-currency]") || {}).value);
    const status = (box.querySelector("[data-pn-postage-status]") || {}).value === "CONFIRMED" ? "CONFIRMED" : "ESTIMATED";
    const shipId = String((box.querySelector("[data-pn-postage-shipment]") || {}).value || "").trim();
    const selfId = box.getAttribute("data-pn-postage-item") || "";
    const others = shipId ? members(shipId).filter(i => i.id !== selfId) : [];
    let share = amount;
    if (shipId){
      const pcs = conv(price, priceCur, pc);
      const sumOthers = others.reduce((s, i) => s + conv(num(i.purchasePrice), i.currency, pc), 0);
      const denom = pcs + sumOthers;
      share = denom > 0 ? amount * pcs / denom : amount / (others.length + 1);
    }
    const postageInPrice = on ? conv(share, pc, priceCur) : 0;
    const label0 = box.querySelector("[data-pn-postage-amount-label]");
    if (label0) label0.textContent = shipId ? "Shipment postage (total)" : "Postage amount";
    const sum = box.querySelector("[data-pn-postage-sum]");
    if (sum){
      sum.innerHTML = '<div><span>Component price</span><b>' + esc(fmt(price, priceCur)) + '</b></div>' +
        (on ? '<div class="pn-pg-line"><span>' + (status === "CONFIRMED" ? "Postage" : "Estimated postage") + (shipId && others.length ? " (this part's share of " + esc(fmt(amount, pc)) + ")" : "") + '</span><b>' + esc(fmt(postageInPrice, priceCur)) + '</b></div>' : "") +
        '<div class="pn-pg-total"><span>Total landed cost</span><b>' + esc(fmt(price + postageInPrice, priceCur)) + '</b></div>';
    }
    const note = box.querySelector("[data-pn-postage-note]");
    if (note){
      note.textContent = !on ? "" : shipId && others.length ? "Shared with " + others.length + " other part" + (others.length === 1 ? "" : "s") + " in " + shipId + " · the parcel is charged once" :
        status === "CONFIRMED" ? "Confirmed postage is deducted from the War Chest" : "Estimates count toward cost but never touch the War Chest";
    }
  }

  if (typeof document !== "undefined" && document.addEventListener){
    const hookForm = e => e.target && e.target.closest ? e.target.closest("[data-entity-form='inventory']") : null;
    document.addEventListener("input", e => { const f = hookForm(e); if (f) refreshPreview(f); });
    document.addEventListener("change", e => {
      const f = hookForm(e);
      if (!f) return;
      const t = e.target;
      const box = f.querySelector("[data-pn-postage]");
      if (box && t.matches && t.matches("[data-pn-postage-toggle]")){
        const amt = box.querySelector("[data-pn-postage-amount]");
        if (t.checked && !(num(amt.value) > 0)){
          amt.value = box.getAttribute("data-pn-postage-default-amount");
          box.querySelector("[data-pn-postage-currency]").value = box.getAttribute("data-pn-postage-default-currency");
        }
      }
      if (box && t.matches && t.matches("[data-pn-postage-currency]")){
        const prev = t.__pnPrev || box.getAttribute("data-pn-postage-default-currency");
        const amt = box.querySelector("[data-pn-postage-amount]");
        if (prev !== t.value && amt.value !== "") amt.value = round(conv(num(amt.value), prev, t.value), t.value);
        t.__pnPrev = t.value;
      }
      if (box && t.matches && t.matches("[data-pn-postage-shipment]")){
        const sm = shipmentSummary(String(t.value || "").trim());
        if (sm && sm.items.every(id => id !== box.getAttribute("data-pn-postage-item"))){
          box.querySelector("[data-pn-postage-amount]").value = sm.total;
          box.querySelector("[data-pn-postage-currency]").value = sm.currency;
          box.querySelector("[data-pn-postage-status]").value = sm.status;
        }
      }
      refreshPreview(f);
    });
    document.addEventListener("click", e => {
      const btn = e.target && e.target.closest && e.target.closest("[data-pn-postage-make-default]");
      if (btn){
        const box = btn.closest("[data-pn-postage]");
        const d = setDefault(num(box.querySelector("[data-pn-postage-amount]").value), box.querySelector("[data-pn-postage-currency]").value);
        box.setAttribute("data-pn-postage-default-amount", d.amount);
        box.setAttribute("data-pn-postage-default-currency", d.currency);
        const note = box.querySelector("[data-pn-postage-note]");
        if (note) note.textContent = "Default postage is now " + fmt(d.amount, d.currency);
        return;
      }
      /* the breakdown lives inside a clickable table row; opening it must not open the edit form */
      if (e.target && e.target.closest && e.target.closest(".pn-pg-break")) e.stopPropagation();
    }, true);
    const mo = typeof MutationObserver === "function" ? new MutationObserver(() => {
      document.querySelectorAll("[data-entity-form='inventory'] [data-pn-postage]").forEach(box => {
        if (box.__pnPg) return;
        box.__pnPg = true;
        const f = box.closest("[data-entity-form]");
        const c = box.querySelector("[data-pn-postage-currency]");
        if (c) c.__pnPrev = c.value;
        refreshPreview(f);
      });
    }) : null;
    if (mo && document.body) mo.observe(document.body, {childList: true, subtree: true});
  }

  /* ---------- UI: expandable breakdown in the inventory table ---------- */
  /* profit and group totals are read against the landed cost; the price cell keeps the seller's price */
  function landedCopy(x){
    const p = of(x);
    if (!p || !(p.amount > 0)) return x;
    return Object.assign({}, x, {purchasePrice: num(x.purchasePrice) + costIn(x, x.currency)});
  }
  if (typeof renderInventoryGroupRow === "function" && !renderInventoryGroupRow.__pnPostageV1){
    const baseRow = renderInventoryGroupRow;
    renderInventoryGroupRow = function(x){
      const p = of(x);
      if (!p || !(p.amount > 0)) return baseRow.apply(this, arguments);
      const args = Array.prototype.slice.call(arguments);
      const adj = landedCopy(x);
      args[0] = adj;
      const html = baseRow.apply(this, args);
      const b = breakdown(x, x.currency);
      const needle = '<td class="num">' + money(adj.purchasePrice, x.currency) + "</td>";
      if (html.indexOf(needle) < 0) return html;
      const detail = '<details class="pn-pg-break"><summary>' + esc(fmt(b.landed, b.currency)) + ' landed' + (b.estimated ? " · est." : "") + '</summary>' +
        '<div><span>Component price</span><b>' + esc(fmt(b.price, b.currency)) + '</b></div>' +
        '<div><span>' + (b.estimated ? "Estimated postage" : "Postage") + (p.shipmentId ? " · " + esc(p.shipmentId) : "") + '</span><b>' + esc(fmt(b.postage, b.currency)) + '</b></div>' +
        '<div class="pn-pg-total"><span>Total landed cost</span><b>' + esc(fmt(b.landed, b.currency)) + '</b></div></details>';
      return html.replace(needle, '<td class="num">' + money(x.purchasePrice, x.currency) + detail + "</td>");
    };
    renderInventoryGroupRow.__pnPostageV1 = true;
  }
  if (typeof renderInventoryGroupHead === "function" && !renderInventoryGroupHead.__pnPostageV1){
    const baseHead = renderInventoryGroupHead;
    renderInventoryGroupHead = function(g, items){
      const args = Array.prototype.slice.call(arguments);
      if (Array.isArray(items)) args[1] = items.map(landedCopy);
      return baseHead.apply(this, args);
    };
    renderInventoryGroupHead.__pnPostageV1 = true;
  }

  /* ---------- UI: BUILDS "PURCHASE + ASSIGN" ---------- */
  if (typeof pbaSelectedPanelHtml === "function" && typeof PBUI !== "undefined" && !pbaSelectedPanelHtml.__pnPostageV1){
    const pgState = () => PBUI.acqPostage || (PBUI.acqPostage = {on: false, amount: "", status: "ESTIMATED"});
    const basePanel = pbaSelectedPanelHtml;
    pbaSelectedPanelHtml = function(project, slotKey, hit){
      const html = basePanel.apply(this, arguments);
      if ((hit && hit.source === "VAULT") || (PBUI.acquisitionMode || "PLANNED") !== "PURCHASED") return html;
      const st = pgState(), pc = cur(project && project.currency);
      const price = Math.max(0, Math.round(num(PBUI.acquisitionPrice)));
      const post = st.on ? Math.max(0, num(st.amount)) : 0;
      const block = '<div class="pn-pg pn-pba-pg" data-pb-acq-postage>' +
        '<label class="pn-pg-toggle"><input type="checkbox" data-pb-acq-postage-toggle' + (st.on ? " checked" : "") + '><span>Postage / shipping required</span></label>' +
        (st.on ? '<div class="pn-pg-body"><div class="pn-pg-grid">' +
          '<label class="pn-pg-f"><span>Postage amount (' + esc(pc) + ')</span><input type="number" min="0" step="any" inputmode="decimal" data-pb-acq-postage-amount value="' + esc(st.amount) + '"></label>' +
          '<label class="pn-pg-f"><span>Postage status</span><select data-pb-acq-postage-status><option value="ESTIMATED"' + (st.status !== "CONFIRMED" ? " selected" : "") + '>Estimated</option><option value="CONFIRMED"' + (st.status === "CONFIRMED" ? " selected" : "") + '>Confirmed (paid)</option></select></label>' +
          '</div><div class="pn-pg-sum" data-pb-acq-postage-sum><div><span>Component price</span><b>' + esc(fmt(price, pc)) + '</b></div><div><span>Postage</span><b>' + esc(fmt(post, pc)) + '</b></div><div class="pn-pg-total"><span>Total landed cost</span><b>' + esc(fmt(price + post, pc)) + '</b></div></div></div>' : "") +
        '</div>';
      const at = html.indexOf('<label class="field"><span>NOTE');
      return at >= 0 ? html.slice(0, at) + block + html.slice(at) : html;
    };
    pbaSelectedPanelHtml.__pnPostageV1 = true;

    if (typeof pbaPurchasedInventoryData === "function"){
      const baseData = pbaPurchasedInventoryData;
      pbaPurchasedInventoryData = function(project){
        const data = baseData.apply(this, arguments);
        const st = PBUI.acqPostage;
        if (data && st && st.on) data.postage = {amount: Math.max(0, num(st.amount)), currency: cur(project && project.currency), status: st.status === "CONFIRMED" ? "CONFIRMED" : "ESTIMATED"};
        return data;
      };
    }
    if (typeof pbaResetSelection === "function"){
      const baseReset = pbaResetSelection;
      pbaResetSelection = function(){ if (typeof PBUI !== "undefined") PBUI.acqPostage = null; return baseReset.apply(this, arguments); };
    }
    document.addEventListener("change", e => {
      const t = e.target;
      if (t && t.matches && t.matches("[data-pb-acq-postage-toggle]")){
        const st = pgState(), project = typeof pbProject === "function" ? pbProject() : null;
        st.on = t.checked;
        if (st.on && !(num(st.amount) > 0)){
          const d = settings(), pc = cur(project && project.currency);
          st.amount = String(round(conv(d.amount, d.currency, pc), pc));
        }
        render();
      } else if (t && t.matches && t.matches("[data-pb-acq-postage-status]")){
        pgState().status = t.value === "CONFIRMED" ? "CONFIRMED" : "ESTIMATED";
      }
    }, true);
    document.addEventListener("input", e => {
      const t = e.target;
      if (!(t && t.matches)) return;
      const isAmt = t.matches("[data-pb-acq-postage-amount]");
      if (!isAmt && !t.matches("[data-pb-acq-price]")) return;
      if (isAmt) pgState().amount = t.value;
      const sum = document.querySelector("[data-pb-acq-postage-sum]");
      if (!sum) return;
      const project = typeof pbProject === "function" ? pbProject() : null, pc = cur(project && project.currency);
      const priceV = Math.max(0, Math.round(num(isAmt ? PBUI.acquisitionPrice : t.value)));
      const postV = Math.max(0, num(isAmt ? t.value : pgState().amount));
      sum.innerHTML = '<div><span>Component price</span><b>' + esc(fmt(priceV, pc)) + '</b></div><div><span>Postage</span><b>' + esc(fmt(postV, pc)) + '</b></div><div class="pn-pg-total"><span>Total landed cost</span><b>' + esc(fmt(priceV + postV, pc)) + '</b></div>';
    }, true);
  }

  /* ---------- CSV export ---------- */
  if (typeof CSV_EXPORTS !== "undefined" && CSV_EXPORTS.inventory && Array.isArray(CSV_EXPORTS.inventory.columns) && !CSV_EXPORTS.inventory.__pnPostageV1){
    CSV_EXPORTS.inventory.columns.push(
      {label: "Postage", get: e => (of(e) || {amount: ""}).amount},
      {label: "Postage Currency", get: e => (of(e) || {currency: ""}).currency},
      {label: "Postage Status", get: e => (of(e) || {status: ""}).status},
      {label: "Shipment", get: e => (of(e) || {shipmentId: ""}).shipmentId},
      {label: "Landed Cost", get: e => breakdown(e, e.currency).landed}
    );
    CSV_EXPORTS.inventory.__pnPostageV1 = true;
  }

  /* ---------- style ---------- */
  if (typeof document !== "undefined" && document.head){
    const style = document.createElement("style");
    style.id = "pn-postage-v1";
    style.textContent = `
      .pn-pg{display:block;margin:2px 0 12px;padding:10px 12px;border:1px solid rgba(255,255,255,.1);border-radius:8px;background:rgba(255,255,255,.025)}
      .pn-pg-toggle{display:flex;align-items:center;gap:9px;cursor:pointer;font-weight:600}
      .pn-pg-toggle input{width:16px;height:16px;margin:0;accent-color:#ff2349}
      .pn-pg-body{margin-top:10px}
      .pn-pg-body[hidden]{display:none}
      .pn-pg-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
      .pn-pg-f{display:flex;flex-direction:column;gap:4px;font-size:11px;color:#9b92a6}
      .pn-pg-f input,.pn-pg-f select{width:100%;box-sizing:border-box}
      .pn-pg-wide{grid-column:1/-1}
      .pn-pg-sum{display:grid;gap:5px;margin:12px 0 6px;padding:10px 12px;border-radius:6px;background:rgba(0,0,0,.22);font-variant-numeric:tabular-nums}
      .pn-pg-sum>div,.pn-pg-break>div{display:flex;justify-content:space-between;gap:12px}
      .pn-pg-sum span,.pn-pg-break span{color:#9b92a6}
      .pn-pg-total{padding-top:6px;border-top:1px solid rgba(255,255,255,.1);font-weight:700}
      .pn-pg-total span{color:inherit!important}
      .pn-pg-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:11px;color:#9b92a6}
      .pn-pg-break{margin:3px 0 0 auto;font-size:11px;text-align:left;width:max-content}
      .pn-pg-break summary{cursor:pointer;color:#9b92a6;list-style:none}
      .pn-pg-break summary::-webkit-details-marker{display:none}
      .pn-pg-break summary:before{content:"▸ "}
      .pn-pg-break[open] summary:before{content:"▾ "}
      .pn-pg-break>div{padding:2px 0;min-width:180px}
      @media (max-width:640px){.pn-pg-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    document.head.appendChild(style);
  }

  globalThis.PN_POSTAGE = {
    __v1: true, STATUSES, METHODS, normalize, of, costIn, breakdown, settings, setDefault,
    syncFlow, members, shipmentSummary, allocate, rebase, slotPostage, newShipmentId, formBlockHtml, refreshPreview
  };
  globalThis.pnPostageCost = costIn;
})();

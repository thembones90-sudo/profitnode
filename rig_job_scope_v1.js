"use strict";

/*
  PROFITNODE — Rig Assembly job scope v1 (partial jobs)

  An upgrade job (e.g. "only motherboard, RAM and NVMe") keeps the client's other parts in the rig as
  reference: Build Check still checks the new parts against them, but they are not part of the job.

  Data (on the rig, synced with the ledger):
    rig.jobScope = { locked: { CPU:true, GPU:true, PSU:true, ... }, ramOwned: 2 }
  - locked[slotKey]: that component is the client's and not in this job. Works for empty slots too
    (a client's PSU/case/cooler whose model is not recorded). Parts Vault rows are never locked.
  - ramOwned: of the RAM modules configured in the RAM row, how many the client already has
    (4 × 8 GB with ramOwned 2 = 2 × 8 GB client-owned + 2 × 8 GB to buy). The RAM row's Paid is the
    new modules only; ratings and Build Check read all modules.

  A locked component:
  - costs nothing: rigSlotResolved reports cost/original/postage 0, so the build budget, Remaining
    budget, Paid/Left, totals and postage leave it out (the slot's own amounts are kept and come back
    when it is unlocked);
  - is left out of Budget allocation and its suggestions;
  - still shows its part and rating, and still counts in Build Check; a locked empty cooler is
    reported as the client's existing cooler instead of a missing one;
  - shows "Client-owned" in place of Paid/Original and has no postage envelope.
  The switch is the row's Source dropdown: Vault / Planned / Empty / Client's. Picking the slot's
  own kind again unlocks it and keeps the part.
*/
(function installRigJobScopeV1(){
  if (globalThis.PN_RIG_SCOPE || typeof rigSlotResolved !== "function") return;

  const scopeOf = rig => (rig && rig.jobScope && typeof rig.jobScope === "object") ? rig.jobScope : null;
  const storageExtra = () => (typeof STORAGE_SLOT_KEYS !== "undefined" ? STORAGE_SLOT_KEYS.slice(1) : []);
  function isLocked(rig, key){
    const sc = scopeOf(rig);
    if (!sc || !sc.locked || !sc.locked[key]) return false;
    const slot = rig.slots && rig.slots[key];
    return !(slot && slot.kind === "INVENTORY");
  }
  function lockedKeys(rig){
    const sc = scopeOf(rig);
    return sc && sc.locked ? Object.keys(sc.locked).filter(k => isLocked(rig, k)) : [];
  }
  function catLocked(rig, cat){
    if (!rig) return false;
    if (cat === "STORAGE_EXTRA"){
      const present = storageExtra().filter(k => rig.slots && rig.slots[k]);
      return present.length > 0 && present.every(k => isLocked(rig, k));
    }
    return isLocked(rig, cat);
  }
  function setLocked(rig, key, on){
    if (!rig) return;
    rig.jobScope = Object.assign({}, scopeOf(rig) || {});
    const locked = Object.assign({}, rig.jobScope.locked || {});
    if (on) locked[key] = true; else delete locked[key];
    rig.jobScope.locked = locked;
    if (!Object.keys(locked).length && !(Number(rig.jobScope.ramOwned) > 0)) delete rig.jobScope;
  }
  function ramOwned(rig){
    const sc = scopeOf(rig), cfg = rig && rig.slots && rig.slots.RAM && rig.slots.RAM.ram;
    const n = Math.max(0, Math.floor(Number(sc && sc.ramOwned) || 0)), mods = Number(cfg && cfg.moduleCount) || 0;
    return isLocked(rig, "RAM") ? 0 : Math.min(n, Math.max(0, mods - 1));
  }
  function setRamOwned(rig, n){
    if (!rig) return;
    rig.jobScope = Object.assign({}, scopeOf(rig) || {});
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (n > 0) rig.jobScope.ramOwned = n; else delete rig.jobScope.ramOwned;
    if (!Object.keys(rig.jobScope.locked || {}).length && !rig.jobScope.ramOwned) delete rig.jobScope;
  }

  /* Which rig and slot key a slot object belongs to (rigSlotResolved is called with the slot only). */
  function ownerOf(slot, key){
    if (!slot || typeof slot !== "object") return null;
    const pools = [];
    if (typeof state !== "undefined" && state.rigDraft) pools.push(state.rigDraft);
    if (typeof Store !== "undefined" && Store.all) pools.push.apply(pools, Store.all("rigs") || []);
    for (const rig of pools){
      if (!rig || !rig.slots || !scopeOf(rig)) continue;
      if (key && rig.slots[key] === slot) return {rig, key};
      for (const k in rig.slots) if (rig.slots[k] === slot) return {rig, key: k};
    }
    return null;
  }

  const baseResolved = rigSlotResolved;
  rigSlotResolved = function(slot, a, b){
    const r = baseResolved.apply(this, arguments);
    if (!r || !slot) return r;
    const key = b || (a !== "RSD" && a !== "EUR" ? a : null);
    const own = ownerOf(slot, key);
    if (!own || !isLocked(own.rig, own.key)) return r;
    return Object.assign({}, r, {cost: 0, originalPrice: 0, postage: 0, priceOnly: 0, jobLocked: true});
  };

  if (typeof collectBuildCheckFindings === "function"){
    const baseFindings = collectBuildCheckFindings;
    collectBuildCheckFindings = function(rig){
      const list = baseFindings.apply(this, arguments);
      if (!rig || !isLocked(rig, "COOLER") || (rig.slots && rig.slots.COOLER)) return list;
      return list.map(f => f && /MISSING_COOLER$/.test(f.id)
        ? Object.assign({}, f, {status: "INFO", label: "CPU cooler", detail: "The client's existing cooler stays in the build; its model is not recorded. Not part of this job."})
        : f);
    };
  }

  /* ---------- view ---------- */
  const LOCK = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const labelOf = key => (typeof RIG_SLOT_LABELS !== "undefined" && RIG_SLOT_LABELS[key]) || key;

  const S = '.pn-rig-cmd.content[data-rig-view="editor"]';
  const style = typeof document !== "undefined" ? document.createElement("style") : null;
  if (style){
    style.id = "pn-rig-job-scope-v1";
    style.textContent = `
      ${S} select[data-rig-slot-mode]{white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important}
      ${S} select[data-rig-scope-locked]{color:#c9c1d2!important}
      ${S} .rig-slot-row.pn-scope-locked{background:repeating-linear-gradient(135deg,rgba(255,255,255,.018) 0 8px,transparent 8px 16px)!important}
      ${S} .rig-slot-row.pn-scope-locked .rig-slot-control,${S} .rig-slot-row.pn-scope-locked .pn-slot-name{opacity:.62}
      ${S} .rig-slot-row.pn-scope-locked:hover .rig-slot-control{opacity:.9}
      ${S} .rig-slot-row.pn-scope-locked::before{opacity:.45}
      ${S} .pn-scope-owned{display:flex;align-items:center;justify-content:flex-end;gap:6px;height:100%;min-height:40px;color:#9b92a6;font:500 12.5px/1.3 'IBM Plex Sans',system-ui,sans-serif;white-space:nowrap}
      ${S} .pn-scope-ram{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 2px;color:#9b92a6;font:400 12.5px/1.4 'IBM Plex Sans',system-ui,sans-serif}
      ${S} .pn-scope-ram label{display:inline-flex!important;align-items:center;gap:8px;margin:0!important;font:inherit!important;color:inherit!important;text-transform:none!important;letter-spacing:0!important}
      ${S} .pn-scope-ram select{width:auto!important;min-width:56px;flex:none!important;min-height:28px;padding:0 26px 0 8px;border:1px solid rgba(255,255,255,.14);border-radius:6px;background-color:rgba(255,255,255,.035);color:#f4f0f8;font:500 12.5px/1 'IBM Plex Sans',system-ui,sans-serif;color-scheme:dark}
      ${S} .pn-scope-ram b{color:#c9c1d2;font-weight:500}
      ${S} .pn-scope-ram b.is-buy{color:#58d890}
      ${S} .pn-scope-count{color:#9b92a6}
      ${S} .pn-scope-count b{color:#f4f0f8}
      .pa-scope-note{margin:10px 0 0;padding:8px 12px;border:1px dashed rgba(255,255,255,.12);border-radius:8px;color:#9b92a6;font:400 12.5px/1.45 'IBM Plex Sans',system-ui,sans-serif}
      .pa-scope-note b{color:#c9c1d2;font-weight:500}
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function transform(html){
    const rig = typeof state !== "undefined" ? state.rigDraft : null;
    if (!rig || html.indexOf("rig-slot-row") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content;
    root.querySelectorAll(".rig-slot-row").forEach(row => {
      const mode = row.querySelector("[data-rig-slot-mode]");
      const key = mode && mode.getAttribute("data-rig-slot-mode");
      if (!key) return;
      const slot = rig.slots && rig.slots[key];
      const vault = slot && slot.kind === "INVENTORY";
      const locked = isLocked(rig, key);
      if (mode && !vault){
        const opt = document.createElement("option");
        opt.value = "CLIENT"; opt.textContent = "Client's"; opt.title = "Client-owned: the client's own part, not part of this job";
        mode.appendChild(opt);
        if (locked){
          Array.from(mode.options).forEach(o => { o.selected = o.value === "CLIENT"; o.removeAttribute("selected"); });
          opt.setAttribute("selected", "");
          mode.setAttribute("data-rig-scope-locked", "1");
          mode.title = "The client's own " + labelOf(key) + " · not part of this job. Pick Planned (or Empty) to put it back in the job.";
        }
      }
      if (locked){
        row.classList.add("pn-scope-locked");
        row.querySelectorAll(".pn-rgpg").forEach(n => n.remove());
        const prices = row.querySelectorAll(".rig-slot-price");
        prices.forEach((cell, i) => {
          cell.innerHTML = i === 0 ? '<span class="pn-scope-owned" title="Not part of this job: no cost to the build">' + LOCK + 'Client-owned</span>' : "";
        });
      }
      if (key === "RAM" && !locked){
        const cfg = slot && slot.ram, mods = Number(cfg && cfg.moduleCount) || 0, gb = Number(cfg && (cfg.perModuleCapacity || cfg.moduleCapacity)) || 0;
        const detail = row.querySelector(".rig-slot-detail");
        if (detail && mods >= 2 && (lockedKeys(rig).length || ramOwned(rig) > 0)){
          const owned = ramOwned(rig);
          const box = document.createElement("div");
          box.className = "pn-scope-ram";
          let opts = "";
          for (let i = 0; i < mods; i++) opts += '<option value="' + i + '"' + (i === owned ? " selected" : "") + ">" + i + "</option>";
          box.innerHTML = '<label>Client already has <select data-rig-scope-ramowned aria-label="RAM modules the client already has">' + opts + '</select> of these ' + mods + ' modules</label>'
            + (owned > 0 ? '<span>· <b>' + owned + ' × ' + gb + ' GB client-owned</b> · <b class="is-buy">' + (mods - owned) + ' × ' + gb + ' GB to buy</b> · Paid is the new modules only</span>' : "");
          const tag = detail.querySelector(":scope > .pn-ctag, :scope > .rig-catalog-meta");
          if (tag) detail.insertBefore(box, tag); else detail.appendChild(box);
        }
      }
    });
    const keys = lockedKeys(rig);
    if (keys.length){
      const count = root.querySelector(".pn-bw-bay-count");
      if (count){
        const present = Object.keys(rig.slots || {}).filter(k => rig.slots[k] && !isLocked(rig, k)).length;
        count.classList.add("pn-scope-count");
        count.innerHTML = '<b>' + present + '</b> in this job · ' + keys.length + ' client-owned';
      }
    }
    return tpl.innerHTML;
  }

  if (typeof ROUTES !== "undefined"){
    const route = ROUTES.find(r => r && r.key === "rigbuild");
    if (route && !route.__pnJobScopeV1){
      const prev = route.render;
      route.render = function(){
        const html = String(prev.apply(this, arguments));
        try { return transform(html); } catch (_e) { return html; }
      };
      route.__pnJobScopeV1 = true;
    }
  }

  if (typeof document !== "undefined"){
    // Source "Client-owned" locks the component; picking its current kind again unlocks it and keeps the part.
    document.addEventListener("change", e => {
      const sel = e.target && e.target.closest && e.target.closest("select[data-rig-slot-mode]");
      if (!sel || typeof state === "undefined" || !state.rigDraft) return;
      const rig = state.rigDraft, key = sel.getAttribute("data-rig-slot-mode"), slot = rig.slots && rig.slots[key];
      const kind = !slot ? "EMPTY" : slot.kind === "CATALOG" ? "PLANNED" : slot.kind;
      if (sel.value === "CLIENT"){
        e.stopImmediatePropagation(); e.stopPropagation();
        setLocked(rig, key, true);
        if (typeof render === "function") render();
        return;
      }
      if (isLocked(rig, key)){
        setLocked(rig, key, false);
        if (sel.value === kind){
          e.stopImmediatePropagation(); e.stopPropagation();
          if (typeof render === "function") render();
        }
      }
    }, true);
    document.addEventListener("change", e => {
      const sel = e.target && e.target.closest && e.target.closest("[data-rig-scope-ramowned]");
      if (!sel || typeof state === "undefined" || !state.rigDraft) return;
      setRamOwned(state.rigDraft, sel.value);
      if (typeof render === "function") render();
    });
  }

  globalThis.PN_RIG_SCOPE = Object.freeze({isLocked, lockedKeys, catLocked, setLocked, ramOwned, setRamOwned, labelOf});
})();

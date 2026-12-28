"use strict";

// Presentation layer for the inventory route. Keep the existing filtered rows,
// landed costs, aging bands and action targets supplied by the other modules.
(function installPartsVaultWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "inventory");
  if (!route || route.__pnPartsVaultWorkspaceV1) return;

  const symbols = {
    CPU:'<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z"/>',
    GPU:'<path d="M2 4v15m0-13h19v11H2m5 0v2h7v-2"/><circle cx="8" cy="11.5" r="3"/><circle cx="16" cy="11.5" r="3"/>',
    MOTHERBOARD:'<rect x="3" y="2" width="18" height="20" rx="2"/><path d="M6 5h7v7H6zm11 0v7M6 16h12M6 19h7"/>',
    RAM:'<path d="M2 6h20v11H2zm3 11v2m3-2v2m3-2v2m5-2v2m3-2v2M6 9v4m4-4v4m4-4v4m4-4v4"/>',
    STORAGE:'<rect x="4" y="2.5" width="16" height="19" rx="2"/><circle cx="12" cy="10" r="4.5"/><path d="m12 10 5 4M7 18h5m4 0h1"/>',
    PSU:'<path d="M14 2 4 14h7l-1 8 10-13h-7z"/>',
    COOLING:'<circle cx="12" cy="12" r="2"/><path d="M10 11C2 12 2 6 6 4s6 3 6 6m2 1c4-7 10-2 7 3-1 2-5 1-8-1m-1 1c4 7-2 10-6 6-2-3 1-6 4-7"/>',
    CASE:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M5 8h14M9 5h1m4 0h1"/><circle cx="12" cy="15" r="4"/>',
    OTHER:'<path d="m12 2 10 5-10 5L2 7zm10 5v10l-10 5-10-5V7m10 5v10"/>',
    search:'<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
    wallet:'<path d="M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h15v-5M21 9h-5a3 3 0 1 0 0 6h5z"/>',
    time:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    toggle:'<path d="m6 9 6 6 6-6"/>'
  };
  function icon(key) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (symbols[key] || symbols.OTHER) + '</svg>';
  }
  // ---- sentence case (only for labels that are shouting or Title Case; user-typed names are not touched)
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "HDD", "NVME", "RGB", "RSD", "EUR", "USD", "PC", "ATX", "OEM"]);
  function sentence(text){
    const m = String(text).match(/^(\s*[^A-Za-z0-9]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return text;
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    if (!alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.]*$/.test(w) || /^[0-9]/.test(w))) return text;
    let first = true;
    const res = words.map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      if (KEEP.has(w.toUpperCase().replace(/[^A-Z]/g, ""))) { first = false; return w.toUpperCase(); }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  function retitleText(el){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType === 3 && n.nodeValue.trim()) { const s = sentence(n.nodeValue); if (s !== n.nodeValue) n.nodeValue = s; }
    });
  }

  function header(top, root) {
    const bar = root.querySelector(".search-bar");
    const input = bar.querySelector('[data-filter="inventory.q"]');
    const counts = bar.querySelector(".pn-inventory-counts");
    const add = bar.querySelector('[data-open-form="inventory"]');
    const actions = top.querySelector(".topbar-actions");
    const title = top.querySelector("h1");
    const result = top.querySelector(".sub");
    title.textContent = "Parts Vault";
    top.setAttribute("data-bw-pv-top", "2");
    title.insertAdjacentHTML("beforebegin",'<span class="pv-eyebrow">Workshop <i></i> Inventory</span>');
    title.parentElement.append(counts);
    actions.append(add);
    add.textContent = "+ New item";

    input.placeholder = "Search parts, sources or notes";
    input.setAttribute("aria-label", "Search parts, sources or notes");
    input.insertAdjacentHTML("beforebegin",'<label class="pv-find">' + icon("search") + '</label>');
    bar.querySelector(".pv-find").append(input);
    for (const [key, label] of [["category","Category"],["status","Status"],["sort","Sort by"]]) {
      const select = bar.querySelector('[data-filter="inventory.' + key + '"]');
      select.setAttribute("aria-label", label);
      const field = document.createElement("label");
      field.textContent = label;
      select.before(field);
      field.append(select);
    }
    const filters = state.filters.inventory;
    const filtered = filters.q || filters.category !== "ALL" || filters.status !== "ACTIVE" || (filters.sort && filters.sort !== "QUALITY");
    const line = document.createElement("div");
    line.className = "pv-results";
    line.innerHTML = '<h2>Components</h2>';
    // Include collapsed categories in the visible filter count.
    const matched = Array.from(root.querySelectorAll(".pn-inv-group-count"))
      .reduce((sum,node) => sum + (parseInt(node.textContent,10) || 0),0);
    const total = counts.querySelector('[data-inventory-count="TOTAL"] b').textContent;
    result.textContent = matched + " of " + total + " parts";
    result.setAttribute("role","status");
    line.append(result);
    if (filtered) line.insertAdjacentHTML("beforeend",'<button type="button" data-clear-inventory-filters>Reset filters</button>');
    bar.after(line);
  }

  function aging(root) {
    const strip = root.querySelector(".pn-aging-strip");
    if (!strip) return;
    const section = document.createElement("section");
    section.className = "pv-age";
    section.setAttribute("aria-label","Inventory aging across all categories");
    const heading = root.querySelector(".pn-section-kicker");
    strip.before(section);
    if (heading) {
      const caption = document.createElement("div");
      caption.className = "pv-age-caption";
      heading.innerHTML = icon("time") + '<h2>Inventory aging</h2>';
      caption.append(heading);
      caption.insertAdjacentHTML("beforeend",'<small>All categories</small>');
      section.append(caption);
    }
    section.append(strip);
    const meter = document.createElement("div");
    meter.className = "pv-meter";
    meter.setAttribute("aria-hidden","true");
    const bands = [["Fresh","0–30d"],["Watch","31–60d"],["Stale","61–90d"],["Dead stock","91d+"]];
    strip.querySelectorAll(".pn-intel-cell").forEach((cell,i) => {
      const label = cell.querySelector("span");
      if (!bands[i]) { label.textContent="Dead stock cost";return; }
      label.innerHTML = bands[i][0] + '<small>' + bands[i][1] + '</small>';
      const n = Number(cell.querySelector("b").textContent);
      if (n > 0) {
        const segment = document.createElement("i");
        segment.className = cell.classList[1];
        segment.style.flexGrow = String(n);
        meter.append(segment);
      }
    });
    section.append(meter);
  }

  function rows(root) {
    const headers = Array.from(root.querySelectorAll("thead th"));
    const labels = ["Category","Item","Purchased","Price","Est. value","Est. profit","Rating","Condition","Status","Source"];
    headers.forEach((th,i) => { if(i>=labels.length) th.remove(); else { th.textContent = labels[i]; th.scope = "col"; } });
    root.querySelectorAll("tbody.pn-inv-group").forEach(group => {
      const toggle = group.querySelector("[data-inv-group-toggle]");
      const key = toggle.dataset.invGroupToggle;
      group.classList.add(categoryColorClass(key));
      toggle.innerHTML = icon("toggle");
      const chip = group.querySelector(".pn-cat-chip");
      chip.insertAdjacentHTML("afterbegin", icon(key));
      const count = group.querySelector(".pn-inv-group-count");
      count.textContent = count.textContent.toLowerCase();
      const sub = group.querySelector(".pn-inv-group-sub");
      if (sub) sub.textContent = sub.textContent.replace(/profit/i,"Est. profit").replace(/ RSD/g,"\u00a0RSD");
      toggle.append(chip,count);
      toggle.setAttribute("aria-label",toggle.title + " " + key + " · " + count.textContent);
      group.querySelectorAll("tr.clickable").forEach(tr => {
        const cells = Array.from(tr.cells);
        cells.forEach((td,i) => { if(i>=labels.length) td.remove(); else td.setAttribute("data-pv-label",labels[i]); });
        const source = cells[9].firstChild;
        if (source?.nodeType === 3 && source.nodeValue.trim() !== "KP") retitleText(cells[9]);
        const item = Store.get("inventory",tr.dataset.id);
        const rating = item ? inventoryDisplayRating(item) : null;
        const cell = cells[6];
        cell.removeAttribute("style");
        cell.removeAttribute("data-bw-age");
        cell.textContent = rating === null ? "Unrated" : rating + "/100";
        cell.dataset.pvRating = rating === null ? "" : String(rating);
        if (item && typeof pnPartNameTier === "function") {
          const visual = pnPartNameTier(item);
          if (visual.className) cell.classList.add(visual.className);
        }
        const name = cells[1].querySelector(".pn-part-name");
        if (name) {
          const edit = document.createElement("button");
          edit.type = "button";
          edit.className = "pv-edit";
          edit.title = "Open part details";
          name.before(edit);
          edit.append(name);
        }

      });
    });
    root.querySelectorAll("td[colspan]").forEach(td => { if(td.colSpan===12) td.colSpan=10; });
    const empty = root.querySelector(".empty-row td");
    if (empty) {
      const clear = empty.querySelector("[data-clear-inventory-filters]");
      const hasParts = Store.all("inventory").length > 0;
      empty.innerHTML = icon(hasParts?"search":"OTHER") + '<strong>' +
        (hasParts?"No matching parts":"Your vault is empty") + '</strong>';
      if (hasParts && clear) { clear.textContent = "Clear filters"; empty.append(clear); }
      else empty.insertAdjacentHTML("beforeend","<span>Use New item to record your first component.</span>");
    }
  }

  // Reuse the fields generated by the inventory schema, including the postage
  // and RAM extensions. Unknown fields remain in the form in their own row.
  function layoutEditor(html) {
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const form = tpl.content?.querySelector('form[data-entity-form="inventory"]');
    const dialog = form?.closest(".modal");
    const body = form?.querySelector(".field-row-wrap");
    const title = dialog?.querySelector(".modal-head h3");
    if (!body || !title) return html;

    const editing = !!form.dataset.id;
    dialog.classList.add("pv-editor");
    dialog.closest(".modal-backdrop")?.classList.add("pv-overlay");
    dialog.setAttribute("aria-labelledby","pv-editor-title");
    title.id = "pv-editor-title";
    title.innerHTML = icon("OTHER") + '<span><small>Parts Vault</small>' + (editing ? "Edit part" : "New part") + '</span>';
    form.querySelectorAll(".modal-foot button:not([data-view-inventory-sale])").forEach(retitleText);
    const save = form.querySelector('button[type="submit"]');
    if (save) save.textContent = editing ? "Save changes" : "Create part";

    const field = key => body.querySelector('[name="'+key+'"]')?.closest("label.field");
    const label = (el,text) => {
      const span = el?.querySelector(":scope > span");
      if (span) span.textContent = text;
    };
    for (const [key,text] of Object.entries({
      purchasePrice:"Purchase price",estimatedMarketValue:"Market value (est.)",purchaseDate:"Purchase date",
      driveHealthPercent:"Drive health (%)",sourceDetail:"Source detail"
    })) label(field(key),text);
    body.querySelectorAll(".pn-ram-details label.field > span.req").forEach(retitleText);
    const group = (name,key) => {
      const section = document.createElement("section");
      section.className = "pve-group";
      section.innerHTML = "<h4>"+icon(key)+name+"</h4>";
      return section;
    };
    function add(section,el,wide=false) {
      if (!el) return;
      if (wide) el.classList.add("pve-wide");
      section.append(el);
    }
    const search = body.querySelector(".part-search-field");
    const lookup = document.createElement("details");
    if (search) {
      lookup.className = "pve-lookup";
      lookup.open = !editing;
      lookup.innerHTML = '<summary>'+icon("search")+'Find in catalog<small>Fill category, manufacturer and model</small>'+icon("toggle")+'</summary>';
      label(search,"Search the parts catalog");
      search.querySelector(".hint")?.remove();
      search.querySelector("input").placeholder = "Search by part name or model…";
      lookup.append(search);
    }

    const specs = group("Part details","CPU");
    const cost = group("Purchase &amp; value","wallet");
    add(specs,field("category"));
    add(specs,field("manufacturer"));
    add(specs,field("model"),true);
    add(specs,field("condition"));
    add(specs,field("status"));
    add(specs,field("driveHealthPercent"),true);
    const tier = body.querySelector("[data-pn-tier-inspector]");
    const advanced = tier?.querySelector(".pn-catalog-override summary");
    const read = tier?.querySelector(".pn-part-tier-read");
    if (advanced && read) {
      // Keep the live rating in the summary. The full explanation and override
      // are available on expansion, even when the category changes in place.
      const score = document.createElement("span");
      score.className = "pn-part-tier-read";
      score.append(...read.childNodes);
      read.remove();
      advanced.innerHTML = "Tier &amp; catalog"+icon("toggle");
      advanced.prepend(score);
    }
    add(specs,tier,true);
    for (const key of ["purchasePrice","currency","fundingSource","budgetRigId","estimatedMarketValue","purchaseDate","source","sourceDetail"]) add(cost,field(key));
    const shipping = body.querySelector("[data-pn-postage]");
    const toggle = shipping?.querySelector(".pn-pg-toggle span");
    if (toggle) toggle.textContent = "Include shipping";
    add(cost,shipping,true);
    const notes = field("notes");
    const ram = body.querySelector("[data-inventory-ram-details]");
    if (ram) body.append(ram);
    if (notes) {
      const box = document.createElement("details");
      box.className = "pve-notes";
      box.innerHTML = "<summary>Notes"+icon("toggle")+"</summary>";
      const input = notes.querySelector("textarea");
      box.open = !!input.value.trim();
      input.rows = 2;
      input.placeholder = "Add notes about this part…";
      box.append(notes);
      body.append(box);
    }
    body.prepend(specs,cost);
    if (search) body.prepend(lookup);
    const order = state.modal?.prefill?.radarIntake;
    if (!editing && order) {
      form.dataset.radarOrder = order.id;
      const review=document.createElement("div");
      review.className="pf-review";
      review.textContent="RADAR · KP #"+order.id+" · Paid "+money(order.paidRsd,"RSD")+" · Verify identity, date, value and postage before recording.";
      body.prepend(review);
      if (save) save.textContent="Record purchase";
      lookup.open=false;
    }
    return tpl.innerHTML;
  }

  if (typeof renderModal === "function") {
    const nativeModal = renderModal;
    renderModal = function() {
      const html = nativeModal.apply(this,arguments);
      if (!html || !html.includes('data-entity-form="inventory"')) return html;
      try { return layoutEditor(html); }
      catch (_) { return html; }
    };
  }

  const previous = route.render;
  route.render = function() {
    const html = String(previous.apply(this, arguments));
    if (!html.includes('data-filter="inventory.q"')) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    if (!tpl.content) return html;
    const root = tpl.content.querySelector(".content"),top = tpl.content.querySelector(".topbar");
    if (!root || !top) return html;
    try {
      root.setAttribute("data-bw-pv", "2");
      root.querySelectorAll(".chip,.pn-inv-group-count,.pn-inv-group-val,.pn-inv-group-sub,select option").forEach(retitleText);
      header(top,root);
      aging(root);
      rows(root);
      return tpl.innerHTML;
    } catch (_) {
      // A legacy layout can still use all native inventory controls.
      return html;
    }
  };
  route.__pnPartsVaultWorkspaceV1 = true;
})();

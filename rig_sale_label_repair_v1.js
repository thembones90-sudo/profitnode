"use strict";
/*
 * RIG SALE LABEL REPAIR v1
 *
 * Rig amounts are stored in dinars, but before this fix a sold rig's sale record
 * was stamped with the rig's own label. A rig tagged EUR therefore left a sale
 * such as "buyer paid 40000" labelled EUR, and every screen read it as EUR 40,000.
 *
 * This card shows those old sales on the Sales page and relabels them RSD only
 * when the owner presses the button. Nothing runs on its own. Each repaired record
 * keeps the label it had (pnRigSaleLabelWas) so the repair can be undone.
 */
(function rigSaleLabelRepairV1(){
  const FLAG = "pnRigSaleLabelWas";
  /* A rig that sold for 5,000 or more "EUR" is not a real euro price here; below it the label is ambiguous and the record is left alone. */
  const MIN_RSD = 5000;

  const store = () => (typeof Store !== "undefined" ? Store : null);
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function isRigSale(s){
    return !!s && !!(s.rigId || s.saleType === "RIG" || s.saleSource === "RIG BUILD" || /SOLD FROM RIG BUILD/i.test(String(s.notes || "")));
  }

  function scan(){
    const S = store();
    const out = { fix: [], skipped: [], repaired: [] };
    if (!S) return out;
    S.all("sales").forEach(s => {
      if (!isRigSale(s)) return;
      if (s[FLAG]) { out.repaired.push(s); return; }
      if (s.currency !== "EUR") return;
      (Number(s.buyerPrice) >= MIN_RSD ? out.fix : out.skipped).push(s);
    });
    return out;
  }

  function apply(){
    const S = store();
    const found = scan();
    found.fix.forEach(s => S.update("sales", s.id, { currency: "RSD", [FLAG]: "EUR" }));
    return found.fix.length;
  }

  function undo(){
    const S = store();
    const found = scan();
    found.repaired.forEach(s => S.update("sales", s.id, { currency: s[FLAG] || "EUR", [FLAG]: null }));
    return found.repaired.length;
  }

  const rsd = v => (typeof money === "function" ? money(Number(v) || 0, "RSD") : String(v) + " RSD");
  const eur = v => (typeof money === "function" && typeof rsdToEur === "function" ? money(rsdToEur(Number(v) || 0), "EUR") : "");

  function card(){
    const f = scan();
    if (!f.fix.length && !f.repaired.length) return "";
    if (!f.fix.length) {
      return '<section class="panel pn-rsl-card pn-rsl-done"><span>' + f.repaired.length + " old rig sale" + (f.repaired.length === 1 ? " was" : "s were") +
        ' relabelled from EUR to RSD.</span> <button type="button" class="pn-rsl-btn" data-pn-rsl="undo">Undo</button></section>';
    }
    const rows = f.fix.slice(0, 8).map(s =>
      "<tr><td>" + esc(s.itemName || "Rig") + "</td><td>" + esc(s.saleDate || "") + '</td><td class="num">' + esc("€" + Number(s.buyerPrice).toLocaleString("en-US")) +
      ' <span class="pn-rsl-arrow">now reads</span></td><td class="num"><b>' + esc(rsd(s.buyerPrice)) + "</b> <span>(" + esc(eur(s.buyerPrice)) + ")</span></td></tr>").join("");
    return '<section class="panel pn-rsl-card">' +
      '<div class="panel-head"><div><h2>OLD RIG SALES SHOW THE WRONG CURRENCY</h2>' +
      "<span>" + f.fix.length + " sale" + (f.fix.length === 1 ? " was" : "s were") + " saved in dinars but labelled EUR, so profit and totals read as euros.</span></div></div>" +
      '<div class="table-scroll"><table class="pn-rsl-table"><thead><tr><th>RIG</th><th>SOLD</th><th class="num">SHOWN AS</th><th class="num">CORRECT</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      '<div class="pn-rsl-foot"><button type="button" class="pn-rsl-btn pn-rsl-go" data-pn-rsl="apply">Relabel ' + f.fix.length + " sale" + (f.fix.length === 1 ? "" : "s") + " as RSD</button>" +
      "<span>Only the currency label changes, never the amount. You can undo it. A Backup export first is the safest habit." +
      (f.skipped.length ? " " + f.skipped.length + " small EUR rig sale" + (f.skipped.length === 1 ? " is" : "s are") + " left alone because it may be a real euro price." : "") + "</span></div></section>";
  }

  function decorate(out){
    if (typeof out !== "string" || out.includes("pn-rsl-card")) return out;
    const block = card();
    if (!block) return out;
    return out.includes('<div class="content">') ? out.replace('<div class="content">', '<div class="content">' + block) : block + out;
  }

  function wrapRoute(route){
    if (!route || typeof route.render !== "function" || route.__pnRslV1) return;
    const base = route.render;
    route.render = function(){ return decorate(base.apply(this, arguments)); };
    route.__pnRslV1 = true;
  }
  if (typeof ROUTES !== "undefined" && Array.isArray(ROUTES)) wrapRoute(ROUTES.find(r => r && r.key === "sales"));
  if (typeof renderSales === "function" && !renderSales.__pnRslV1) {
    const base = renderSales;
    renderSales = function(){ return decorate(base.apply(this, arguments)); };
    renderSales.__pnRslV1 = true;
  }

  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("click", ev => {
      const b = ev.target && ev.target.closest && ev.target.closest("[data-pn-rsl]");
      if (!b) return;
      ev.preventDefault();
      if (b.getAttribute("data-pn-rsl") === "apply") apply(); else undo();
      if (typeof render === "function") render();
    });
    const css = document.createElement("style");
    css.id = "pn-rig-sale-repair-style";
    css.textContent = [
      ".pn-rsl-card{margin-bottom:14px;border-color:rgba(242,201,76,.45)}",
      ".pn-rsl-card .panel-head span{color:#f2c94c}",
      ".pn-rsl-table{width:100%}",
      ".pn-rsl-table td span,.pn-rsl-arrow{color:var(--pa-mute,#8f94a6);font-size:12px}",
      ".pn-rsl-foot{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 14px}",
      ".pn-rsl-foot>span,.pn-rsl-done>span{color:var(--pa-mute,#8f94a6);font-size:12.5px}",
      ".pn-rsl-done{display:flex;align-items:center;gap:12px;padding:10px 14px}",
      ".pn-rsl-btn{appearance:none;border:1px solid rgba(255,255,255,.22);background:transparent;color:inherit;border-radius:6px;padding:6px 12px;font-weight:600;font-size:12px;line-height:1.2;font-family:inherit;cursor:pointer;letter-spacing:.04em}",
      ".pn-rsl-go{border-color:#f2c94c;color:#f2c94c}",
      ".pn-rsl-btn:hover{background:rgba(255,255,255,.08)}"
    ].join("\n");
    document.head.appendChild(css);
  }

  globalThis.PN_RIG_SALE_REPAIR = Object.freeze({ scan, apply, undo, MIN_RSD });
})();

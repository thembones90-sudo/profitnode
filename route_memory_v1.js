"use strict";

/* PROFITNODE — refresh returns to the same place v1
 *
 * After every render the current place is written to the address bar (replaceState, no history
 * entries) and to sessionStorage:
 *   #/quests                    a page
 *   #/rigbuild/<rigId>          a saved rig open in Rig Assembly (Bloodworks)
 * A reload reads it back: the page opens straight away, and a rig reopens as soon as the ledger
 * (including the cloud copy) has it. The scroll position of the page is restored too.
 * Display state only: nothing is written to the ledger.
 */
(function installRouteMemoryV1(){
  if (typeof document === "undefined" || typeof location === "undefined" || typeof history === "undefined" || typeof window === "undefined" || typeof state === "undefined" || typeof render !== "function" || globalThis.PN_ROUTE_MEMORY) return;
  const KEY = "pn_last_place_v1";
  const routeOk = key => typeof ROUTES !== "undefined" && ROUTES.some(r => r && r.key === key);

  function read(){
    const m = String(location.hash || "").match(/^#\/([a-z0-9_-]+)(?:\/([A-Za-z0-9-]+))?/i);
    if (m) return {route: m[1], rig: m[2] || null};
    try { const s = JSON.parse(sessionStorage.getItem(KEY) || "null"); if (s && s.route) return s; } catch (_e) {}
    return null;
  }
  function current(){
    const rig = state.route === "rigbuild" && state.rigDraft && state.rigDraft.id && typeof Store !== "undefined" && Store.get("rigs", state.rigDraft.id) ? state.rigDraft.id : null;
    return {route: state.route, rig};
  }
  function write(){
    const place = current();
    if (!place.route || !routeOk(place.route)) return;
    const hash = "#/" + place.route + (place.rig ? "/" + place.rig : "");
    try { if (location.hash !== hash) history.replaceState(history.state, "", location.pathname + location.search + hash); } catch (_e) {}
    try { sessionStorage.setItem(KEY, JSON.stringify(Object.assign(place, {scrollY: Math.round(window.scrollY || 0)}))); } catch (_e) {}
  }

  let pending = read(), restoredScroll = false;
  const startedAt = Date.now();
  if (pending && pending.route && pending.route !== state.route && routeOk(pending.route)) state.route = pending.route;
  if (!pending || !pending.rig) pending = pending ? Object.assign({}, pending, {rig: null}) : null;

  function tryRestoreRig(){
    if (!pending || !pending.rig) return false;
    if (state.route !== "rigbuild" || (state.rigDraft && state.rigDraft.id !== pending.rig) || Date.now() - startedAt > 30000){ pending.rig = null; return false; }
    if (state.rigDraft && state.rigDraft.id === pending.rig){ pending.rig = null; return false; }
    const rig = typeof Store !== "undefined" && Store.get("rigs", pending.rig);
    if (!rig) return false;
    state.rigDraft = JSON.parse(JSON.stringify(rig));
    state.rigNotice = null;
    pending.rig = null;
    return true;
  }

  const baseRender = render;
  render = function(){
    const out = baseRender.apply(this, arguments);
    try {
      if (tryRestoreRig()) return render.apply(this, arguments);
      if (pending && !pending.rig && !restoredScroll){
        restoredScroll = true;
        const y = Number(pending.scrollY) || 0;
        if (y > 0 && pending.route === state.route) requestAnimationFrame(() => window.scrollTo(0, y));
      }
      if (!pending || !pending.rig) write();
    } catch (_e) {}
    return out;
  };
  window.addEventListener("beforeunload", () => { try { if (!pending || !pending.rig) write(); } catch (_e) {} });
  window.addEventListener("pagehide", () => { try { if (!pending || !pending.rig) write(); } catch (_e) {} });

  globalThis.PN_ROUTE_MEMORY = Object.freeze({read, current});
})();

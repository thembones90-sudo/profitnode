"use strict";

(function () {
  function arrangeNavigation() {
    if (typeof ROUTES === "undefined") return;
    for (const key of ["analytics", "repairs"]) {
      const route = ROUTES.find(item => item.key === key);
      if (route) route.hidden = true;
    }
    const radar = ROUTES.findIndex(item => item.key === "radar");
    const quests = ROUTES.findIndex(item => item.key === "quests");
    if (radar < 0 || quests < 0 || quests === radar + 1) return;
    const [questRoute] = ROUTES.splice(quests, 1);
    ROUTES.splice(ROUTES.findIndex(item => item.key === "radar") + 1, 0, questRoute);
  }
  function runSidebarCleanup() {
    const shop = document.querySelector(".sidebar .brand-shop");
    if (!shop) return false;
    shop.style.setProperty("display", "none", "important");
    shop.style.setProperty("visibility", "hidden", "important");
    shop.setAttribute("data-pn-sidebar-cleanup", "hidden");
    const questLink = document.querySelector('.mainnav .navlink[data-route="quests"]');
    if (questLink && typeof Store !== "undefined") {
      try {
        const quests = Store.load().quests || [];
        const today = globalThis.PN_QUESTS && PN_QUESTS.dayKey();
        const due = Array.isArray(quests) && quests.some(q => q && q.daily && q.status !== "ABANDONED" && (q.status !== "COMPLETED" || q.dailyDay !== today));
        questLink.classList.toggle("pn-daily-pending", !!due);
        if (due && !questLink.title.includes("daily quest waiting")) {
          questLink.title += " · daily quest waiting";
          questLink.setAttribute("aria-label", questLink.title);
        }
      } catch (_e) {}
    }
    return true;
  }

  window.__pnSidebarCleanup = runSidebarCleanup;
  const coreRender = render;
  render = function () {
    arrangeNavigation();
    const result = coreRender.apply(this, arguments);
    runSidebarCleanup();
    return result;
  };

  if (document.readyState !== "loading") runSidebarCleanup();
})();

"use strict";

/*
  PROFITNODE — component icons v1
  One line icon per component, drawn in the component colour, with a small idle animation: CPU brain (thinks), GPU flexed bicep (muscle),
  RAM lightning (quick recall), Motherboard network (nervous system), PSU heart (pumps power), Case shield
  (armour), Cooler wind (breathing), Storage hard drive (long-term memory), Reserve piggy bank.
  Icon shapes: Lucide 1.86.0 (https://lucide.dev), ISC License, Copyright (c) Lucide Icons and Contributors.
*/
(function installRigIconsV1(){
  if (globalThis.PN_RIG_ICONS) return;
  const PATHS = {
  "CPU": "<path d=\"M12 18V5\" /><path d=\"M15 13a4.17 4.17 0 01-3-4 4.17 4.17 0 01-3 4\" /><path d=\"M17.707 6.294A3 3 0 1012 5a3 3 0 10-5.707 1.294\" /><path d=\"M17.996 5.125a4 4 0 012.526 5.77\" /><path d=\"M18 18a4 4 0 002-7.465\" /><path d=\"M19.967 17.482a4 4 0 11-7.967.517 4 4 0 11-7.967-.517\" /><path d=\"M6 18a4 4 0 01-2-7.465\" /><path d=\"M6.004 5.125a4 4 0 00-2.526 5.77\" />",
  "GPU": "<path d=\"M12.409 13.017A5 5 0 0 1 22 15c0 3.866-4 7-9 7-4.077 0-8.153-.82-10.371-2.462-.426-.316-.631-.832-.62-1.362C2.118 12.723 2.627 2 10 2a3 3 0 0 1 3 3 2 2 0 0 1-2 2c-1.105 0-1.64-.444-2-1\" /><path d=\"M15 14a5 5 0 0 0-7.584 2\" /><path d=\"M9.964 6.825C8.019 7.977 9.5 13 8 15\" />",
  "RAM": "<path d=\"M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z\" />",
  "MOBO": "<rect x=\"16\" y=\"16\" width=\"6\" height=\"6\" rx=\"1\" /><rect x=\"2\" y=\"16\" width=\"6\" height=\"6\" rx=\"1\" /><rect x=\"9\" y=\"2\" width=\"6\" height=\"6\" rx=\"1\" /><path d=\"M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3\" /><path d=\"M12 12V8\" />",
  "PSU": "<path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\" /><path d=\"M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27\" />",
  "CASE": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\" />",
  "COOLER": "<path d=\"M12.8 19.6A2 2 0 1 0 14 16H2\" /><path d=\"M17.5 8a2.5 2.5 0 1 1 2 4H2\" /><path d=\"M9.8 4.4A2 2 0 1 1 11 8H2\" />",
  "STORAGE": "<path d=\"M10 16h.01\" /><path d=\"M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z\" /><path d=\"M21.946 12.013H2.054\" /><path d=\"M6 16h.01\" />",
  "RESERVE": "<path d=\"M11 17h3v2a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-3a3.16 3.16 0 0 0 2-2h1a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1h-1a5 5 0 0 0-2-4V3a4 4 0 0 0-3.2 1.6l-.3.4H11a6 6 0 0 0-6 6v1a5 5 0 0 0 2 4v3a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1z\" /><path d=\"M16 10h.01\" /><path d=\"M2 8v1a2 2 0 0 0 2 2h1\" />"
};
  const keyOf = k => /^STORAGE/.test(k) ? "STORAGE" : k;
  function svg(key, size){
    const k = keyOf(String(key || "")), p = PATHS[k];
    if (!p) return "";
    const n = size || 16;
    return '<svg class="pn-ico" data-ico="' + k + '" viewBox="0 0 24 24" width="' + n + '" height="' + n + '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + p + "</svg>";
  }
  /* Small, slow motion that fits each part: heartbeat for the PSU, a flex for the GPU, a flicker for RAM,
     a drift for the cooler, a soft breath for the rest. Staggered so they never pulse together; still on
     empty rows and for anyone who asks the system for reduced motion. */
  if (typeof document !== "undefined" && document.head && !document.getElementById("pn-rig-icons-motion")) {
    const st = document.createElement("style");
    st.id = "pn-rig-icons-motion";
    st.textContent = [
      ".pn-ico{transform-box:fill-box;transform-origin:center;will-change:transform,opacity}",
      "@keyframes pn-ico-breathe{0%,100%{transform:scale(1);opacity:.82}50%{transform:scale(1.08);opacity:1}}",
      "@keyframes pn-ico-heart{0%,100%{transform:scale(1)}8%{transform:scale(1.14)}16%{transform:scale(1)}24%{transform:scale(1.1)}34%{transform:scale(1)}}",
      "@keyframes pn-ico-flex{0%,100%{transform:scale(1) rotate(0)}45%{transform:scale(1.1) rotate(-6deg)}60%{transform:scale(1.1) rotate(-6deg)}}",
      "@keyframes pn-ico-flicker{0%,100%,44%,56%{opacity:1}48%{opacity:.35}52%{opacity:.9}}",
      "@keyframes pn-ico-drift{0%,100%{transform:translateX(0);opacity:.85}50%{transform:translateX(1.6px);opacity:1}}",
      ".pn-ico[data-ico]{animation:pn-ico-breathe 3.4s ease-in-out infinite}",
      ".pn-ico[data-ico=CPU]{animation-duration:3.2s;animation-delay:-.2s}",
      ".pn-ico[data-ico=GPU]{animation:pn-ico-flex 3.6s ease-in-out infinite;animation-delay:-1.1s}",
      ".pn-ico[data-ico=RAM]{animation:pn-ico-flicker 4.2s steps(1,end) infinite;animation-delay:-2.3s}",
      ".pn-ico[data-ico=MOBO]{animation-duration:3.8s;animation-delay:-1.6s}",
      ".pn-ico[data-ico=PSU]{animation:pn-ico-heart 2.2s ease-in-out infinite;animation-delay:-.7s}",
      ".pn-ico[data-ico=CASE]{animation-duration:4.4s;animation-delay:-2.9s}",
      ".pn-ico[data-ico=COOLER]{animation:pn-ico-drift 3s ease-in-out infinite;animation-delay:-1.3s}",
      ".pn-ico[data-ico=STORAGE]{animation-duration:3.6s;animation-delay:-2.1s}",
      ".pn-ico[data-ico=RESERVE]{animation-duration:4.8s;animation-delay:-3.4s}",
      ".pn-row-empty .pn-ico{animation:none!important}",
      "@media (prefers-reduced-motion:reduce){.pn-ico[data-ico]{animation:none!important}}"
    ].join("\n");
    document.head.appendChild(st);
  }
  globalThis.PN_RIG_ICONS = Object.freeze({svg, keys: Object.keys(PATHS)});
})();

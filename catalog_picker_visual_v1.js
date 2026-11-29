"use strict";

/*
  PROFITNODE - BLOODWORKS part picker visual v1 (presentation only)

  Upgrades the catalog search list and the rating chips under a chosen part:
  - one tier colour (--t) per option, used for the accent edge, the score meter, the tier badge and hover wash
  - the performance score gets a slim meter so parts can be compared at a glance
  - the same chip language is used in the list and under the selected part
  No data, ranking or selection logic is touched; markup is only read (score -> --score).
*/
(function installCatalogPickerVisualV1(){
  if (typeof document === "undefined" || document.getElementById("pn-catalog-picker-v1")) return;

  const style = document.createElement("style");
  style.id = "pn-catalog-picker-v1";
  style.textContent = `
    :root{--pn-t-poor:#9d9d9d;--pn-t-common:#e6e8ee;--pn-t-uncommon:#3ddc57;--pn-t-rare:#52a2ff;--pn-t-epic:#bc6cff;--pn-t-legendary:#ffa24d;--pn-t-artifact:#ecd48a}
    .pn-tier-poor{--t:var(--pn-t-poor)}.pn-tier-common{--t:var(--pn-t-common)}.pn-tier-uncommon{--t:var(--pn-t-uncommon)}
    .pn-tier-rare{--t:var(--pn-t-rare)}.pn-tier-epic{--t:var(--pn-t-epic)}.pn-tier-legendary{--t:var(--pn-t-legendary)}.pn-tier-artifact{--t:var(--pn-t-artifact)}

    /* ---- the list ---- */
    html body .rig-catalog-results{border:1px solid rgba(255,255,255,.12)!important;border-radius:12px!important;background:linear-gradient(180deg,#221b2d,#191321)!important;box-shadow:0 18px 44px rgba(0,0,0,.6),0 0 0 1px rgba(0,0,0,.4)!important;padding:6px!important;overflow-y:auto!important;max-height:min(340px,52vh)!important;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.22) transparent}
    html body .rig-catalog-results .rig-catalog-option{position:relative;display:flex!important;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 14px;width:100%;min-height:46px;padding:8px 14px 8px 18px!important;margin:0 0 2px;border:1px solid transparent!important;border-radius:9px!important;background:transparent!important;color:#f3eff8!important;text-align:left;font:500 14px/1.25 "IBM Plex Sans",system-ui,sans-serif!important;letter-spacing:0!important;cursor:pointer;transition:background .12s,border-color .12s,transform .12s}
    html body .rig-catalog-results .rig-catalog-option::before{content:"";position:absolute;left:5px;top:10px;bottom:10px;width:3px;border-radius:2px;background:var(--t,#6f6a80);opacity:.75;transition:opacity .12s,top .12s,bottom .12s}
    html body .rig-catalog-results .rig-catalog-option:hover,
    html body .rig-catalog-results .rig-catalog-option:focus-visible,
    html body .rig-catalog-results .rig-catalog-option[aria-selected="true"]{background:color-mix(in srgb,var(--t,#8a84a0) 11%,transparent)!important;border-color:color-mix(in srgb,var(--t,#8a84a0) 38%,transparent)!important;outline:none}
    html body .rig-catalog-results .rig-catalog-option:hover::before,
    html body .rig-catalog-results .rig-catalog-option:focus-visible::before,
    html body .rig-catalog-results .rig-catalog-option[aria-selected="true"]::before{opacity:1;top:6px;bottom:6px}
    html body .rig-catalog-results .rig-option-name{flex:1 1 210px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    html body .rig-catalog-results .pn-result-badges{display:flex;align-items:center;gap:10px;flex:none;margin-left:auto}

    /* performance score + meter */
    html body .pn-result-rating{display:inline-flex!important;align-items:center;gap:8px;padding:0!important;border:0!important;background:none!important;border-radius:0!important;font:600 10.5px/1 "IBM Plex Sans",system-ui,sans-serif!important;letter-spacing:.09em!important;text-transform:uppercase;color:#a99fc0!important}
    html body .pn-result-rating b{font:700 15px/1 "IBM Plex Mono",ui-monospace,monospace!important;letter-spacing:0;color:#fff!important;font-variant-numeric:tabular-nums;min-width:1.6em;text-align:right}
    html body .pn-result-rating[data-pn-score]::after{content:"";flex:none;width:54px;height:5px;border-radius:3px;background:linear-gradient(90deg,var(--t,#52c7ee) calc(var(--score,0) * 1%),rgba(255,255,255,.12) 0);box-shadow:inset 0 0 0 1px rgba(255,255,255,.05)}

    /* tier badge */
    html body .pn-result-tier{display:inline-flex!important;align-items:center;gap:6px;padding:4px 10px 4px 8px!important;border-radius:6px!important;border:1px solid color-mix(in srgb,var(--t,#8a84a0) 55%,transparent)!important;background:color-mix(in srgb,var(--t,#8a84a0) 16%,#14101b)!important;color:var(--t,#cfc9de)!important;font:700 10.5px/1 "IBM Plex Sans",system-ui,sans-serif!important;letter-spacing:.1em!important;text-transform:uppercase;width:108px;box-sizing:border-box;justify-content:flex-start}
    html body .pn-result-tier::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor;flex:none}
    html body .pn-result-tier b{font:inherit;color:inherit!important}

    /* ---- chips under a chosen part ---- */
    html body .rig-catalog-meta .pn-meta-pill{display:inline-flex!important;align-items:center;gap:7px;padding:4px 10px!important;border-radius:6px!important;font:600 10.5px/1 "IBM Plex Sans",system-ui,sans-serif!important;letter-spacing:.09em!important;text-transform:uppercase}
    html body .rig-catalog-meta .pn-performance-pill{border:1px solid rgba(82,199,238,.4)!important;background:rgba(82,199,238,.11)!important;color:#8fdcf5!important}
    html body .rig-catalog-meta .pn-performance-pill b{font:700 13px/1 "IBM Plex Mono",ui-monospace,monospace;color:#fff!important}
    html body .rig-catalog-meta .pn-tier-pill{border:1px solid color-mix(in srgb,var(--t,#8a84a0) 55%,transparent)!important;background:color-mix(in srgb,var(--t,#8a84a0) 16%,#14101b)!important;color:var(--t,#cfc9de)!important}
    html body .rig-catalog-meta .pn-tier-pill *{color:inherit!important;font:inherit!important;letter-spacing:inherit!important}
    html body .rig-catalog-meta .pn-tier-pill i,html body .rig-catalog-meta .pn-tier-pill small,html body .rig-catalog-meta .pn-tier-pill span:first-child:not(:last-child){opacity:.7}
    html body .rig-catalog-meta .pn-tier-pill::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;box-shadow:0 0 8px currentColor}
    html body .rig-catalog-meta .pn-meta-detail{color:#b4abc9!important;font-size:12.5px!important}

    @media (prefers-reduced-motion:reduce){html body .rig-catalog-results .rig-catalog-option,html body .rig-catalog-results .rig-catalog-option::before{transition:none}}
  `;
  document.head.appendChild(style);

  // score -> meter width. Only reads the number the list already shows.
  function tag(root){
    root.querySelectorAll(".pn-result-rating:not([data-pn-score]) b").forEach(b => {
      const v = Number(String(b.textContent).replace(/[^0-9.]/g, ""));
      const host = b.parentElement;
      if (!host || !Number.isFinite(v) || v < 0 || v > 100) return;
      host.style.setProperty("--score", String(Math.round(v)));
      host.setAttribute("data-pn-score", String(Math.round(v)));
    });
  }
  let queued = false;
  const obs = new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; try { tag(document); } catch (_e) {} });
  });
  obs.observe(document.documentElement, {childList: true, subtree: true});
  try { tag(document); } catch (_e) {}
})();

"use strict";

/*
  PROFITNODE — Rig Assembly components backdrop v1 (CSS only)

  Two quiet layers behind the Components panel, never over the content:
  - Rarity wash: a rated row glows faintly from its left edge in its tier colour (the same tier colours
    the rating chip uses), fading out before the part name, so a build's strength reads at a glance.
    Unrated, missing and empty rows stay plain.
  - Circuit texture: a faint PCB trace pattern behind the whole panel, strongest near the top and fading
    to nothing at the edges.
  Both sit on pseudo-elements at z-index -1 inside an isolated stacking context, so text, inputs and
  hover/focus states are untouched. Nothing here reads or writes data.
*/
(function installRigBackdropV1(){
  if (typeof document === "undefined" || document.getElementById("pn-rig-backdrop-v1")) return;
  const S = '.pn-rig-cmd.content[data-rig-view="editor"]', W = '.pn-rig-cmd.content[data-bw-ws][data-rig-view="editor"]';
  const trace = "#cdbfe0";
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220" fill="none" stroke="' + trace + '" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M0 34H46L62 50H118"/><path d="M118 50H150L166 34H220"/>' +
    '<path d="M30 220V170L48 152V112"/><path d="M48 112V92"/>' +
    '<path d="M86 0V22L102 38"/><path d="M180 220V188H206L220 174"/>' +
    '<path d="M0 132H22L38 148H92L108 132H140"/><path d="M140 132V96L156 80H188V60"/>' +
    '<path d="M120 220V198L136 182H158"/><path d="M196 0V18L210 32"/>' +
    '<g fill="' + trace + '" stroke="none"><circle cx="118" cy="50" r="2.6"/><circle cx="48" cy="92" r="2.6"/><circle cx="102" cy="38" r="2.6"/>' +
    '<circle cx="140" cy="132" r="2.6"/><circle cx="188" cy="60" r="2.6"/><circle cx="158" cy="182" r="2.6"/><circle cx="210" cy="32" r="2.6"/></g>' +
    '<circle cx="62" cy="50" r="4"/><circle cx="38" cy="148" r="4"/><circle cx="166" cy="34" r="4"/><circle cx="206" cy="188" r="4"/>' +
    '<rect x="72" y="74" width="26" height="18" rx="2"/><path d="M76 74V69M82 74V69M88 74V69M94 74V69M76 92V97M82 92V97M88 92V97M94 92V97"/>' +
    '</svg>';
  const url = 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
  const style = document.createElement("style");
  style.id = "pn-rig-backdrop-v1";
  style.textContent = `
    ${S} .panel:has(.rig-slot-row),${W} .bw-ws-main>.panel:has(.rig-slot-row){isolation:isolate}
    ${S} .panel:has(.rig-slot-row)::before,${W} .bw-ws-main>.panel:has(.rig-slot-row)::before{content:""!important;display:block!important;position:absolute;inset:0;z-index:-1;pointer-events:none;border-radius:inherit;
      background-image:${url};background-size:220px 220px;background-position:-14px -8px;opacity:.07;
      -webkit-mask-image:radial-gradient(ellipse 85% 70% at 62% 18%,#000 0,rgba(0,0,0,.55) 45%,transparent 82%);mask-image:radial-gradient(ellipse 85% 70% at 62% 18%,#000 0,rgba(0,0,0,.55) 45%,transparent 82%)}
    ${S} .rig-slot-row.pn-tier-card{isolation:isolate}
    ${S} .rig-slot-row.pn-tier-card::before{content:""!important;display:block!important;position:absolute;inset:0;z-index:-1;pointer-events:none;
      background:linear-gradient(90deg,color-mix(in srgb,var(--tier-color) 11%,transparent) 0,color-mix(in srgb,var(--tier-color) 4%,transparent) 14%,transparent 34%)!important}
    ${S} .rig-slot-row.pn-tier-card.pn-tier-poor::before,${S} .rig-slot-row.pn-tier-card.pn-tier-common::before{background:linear-gradient(90deg,color-mix(in srgb,var(--tier-color) 6%,transparent) 0,transparent 26%)!important}
    @media (max-width:760px){${S} .rig-slot-row.pn-tier-card::before{background:linear-gradient(90deg,color-mix(in srgb,var(--tier-color) 9%,transparent) 0,transparent 55%)!important}}
  `;
  (document.head || document.documentElement).appendChild(style);
  globalThis.PN_RIG_BACKDROP = Object.freeze({__v1: true, circuit: url});
})();

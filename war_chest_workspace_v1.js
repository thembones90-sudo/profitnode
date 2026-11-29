"use strict";

/* WAR CHEST workspace v1 — the reserves page in the same calm style as the BLOODWORKS
 * assembly workspace, PARTS VAULT and COMMAND.
 *
 * Final layer for the "treasury" route. Display only: no figures, handlers, data hooks or
 * rules change (data-treasury-*, data-tribute-*, data-wc-* all stay exactly as rendered). It
 *  - drops the gloss/pulse/glow, travelling-light bars, mono caps and tinted panels,
 *  - keeps the reserve bands (blood below €500, yellow €500–799, green from €800) as plain colour,
 *  - sets labels, pills and buttons in sentence case (names the user typed keep their wording),
 *  - restyles the Fortress gauge, reserves, forecast, tribute questline, ledger, chronicle,
 *    the Recount drawer and the tribute dialogs as quiet dark cards.
 */
(function installWarChestWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "treasury");
  if (!route || route.__pnWarChestWorkspaceV1) return;

  const W = '.content.pn-treasury[data-bw-wc]';
  const TOP = '.topbar:has(+ .content.pn-treasury[data-bw-wc])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  // One clean line-icon family for the tributes that have no brand logo of their own.
  // Matched by the tribute's name; brand logos (SBB, Suno, Spotify, Netflix, GPT) stay untouched.
  const ICO_SHAPES = {
    home: '<path d="M4 11.5 12 5l8 6.5M6.5 10v9.5h11V10M10 19.5v-5h4v5"/>',
    bolt: '<path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12Z"/>',
    drop: '<path d="M12 3.5s6 6.2 6 10.3a6 6 0 0 1-12 0C6 9.7 12 3.5 12 3.5Z"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.2 1 2 2 2 0-3-1-5 1-8Z"/>',
    wifi: '<path d="M4 9.5a11 11 0 0 1 16 0M7 13a6.5 6.5 0 0 1 10 0M10 16.4a2.6 2.6 0 0 1 4 0M12 19.4h.01"/>',
    phone: '<rect x="7.5" y="3" width="9" height="18" rx="2.2"/><path d="M10.8 18h2.4"/>',
    food: '<path d="M6.5 3v6.5a2.5 2.5 0 0 0 5 0V3M9 3v18M16 21V3c2.5 1.5 3.5 4 3.5 7H16"/>',
    shield: '<path d="M12 3.5 5 6v5.5c0 4.2 3 7.2 7 9 4-1.8 7-4.8 7-9V6Z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    car: '<path d="M5 16.5v-4l1.6-4.5h10.8L19 12.5v4M5 16.5h14M5 16.5v2M19 16.5v2M5.5 12.5h13M8.5 15h.01M15.5 15h.01"/>',
    gym: '<path d="M3.5 9.5v5M6.5 7.5v9M17.5 7.5v9M20.5 9.5v5M6.5 12h11"/>',
    card: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M3.5 10.5h17M7 15h3"/>',
    heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10Z"/>',
    book: '<path d="M5 4.5h10a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3Z"/><path d="M5 17a3 3 0 0 1 3-3h10"/>',
    pickle: '<g transform="rotate(-35 12 12)"><rect x="2" y="7.6" width="20" height="8.8" rx="4.4"/><path d="M7.6 10.7h.01M12 13.3h.01M16.4 10.7h.01"/></g>',
    receipt: '<path d="M6 3.5h12v17l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3Z"/><path d="M9 8.5h6M9 12h6"/>'
  };
  // Order matters: the first match wins. "Phone bill" must reach the phone before any generic "bill".
  const ICO_MATCH = [
    ["pickle", /pickle/i],
    ["phone", /phone|mobile|cell|\bsim\b/i],
    ["wifi", /internet|wi-?fi|broadband|\bisp\b/i],
    ["bolt", /utilit|electric|power|energy|bills?\b/i],
    ["home", /rent|house|housing|mortgage|apartment|landlord/i],
    ["drop", /water/i],
    ["flame", /\bgas\b|heating|heat\b/i],
    ["food", /food|grocer|meal|restaurant|market|lunch|dinner/i],
    ["shield", /insur/i],
    ["car", /transport|\bcar\b|fuel|petrol|\bbus\b|taxi|transit|parking/i],
    ["gym", /gym|fitness|sport/i],
    ["card", /loan|credit|debt|card|bank|tax/i],
    ["heart", /health|medic|pharm|doctor|dent/i],
    ["book", /school|course|tuition|book|study/i]
  ];
  const ICO_BRANDS = /^(sbb|suno|spotify|netflix|gpt|chatgpt|openai)\b/i;
  const icoKey = name => {
    const n = String(name || "").trim();
    if (!n || ICO_BRANDS.test(n)) return "";
    const hit = ICO_MATCH.find(m => m[1].test(n));
    return hit ? hit[0] : "receipt";
  };
  const icoUrl = shape => "url(\"data:image/svg+xml," + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + shape + "</svg>") + "\")";
  const ICO_CSS = Object.keys(ICO_SHAPES).map(k =>
    `${W} .pn-tribute-row[data-ws-ico="${k}"]:not([data-official-brand="1"]) .pn-tribute-mark::before{-webkit-mask-image:${icoUrl(ICO_SHAPES[k])};mask-image:${icoUrl(ICO_SHAPES[k])}}`).join("\n    ");

  const style = document.createElement("style");
  style.id = "pn-war-chest-workspace-v1";
  style.textContent = `
    ${W}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;--ws-info:#5ac8f2;
      --wc-bg:#100c16;--wc-panel:#181320;--wc-panel-2:#181320;--wc-border:rgba(255,255,255,.075);--wc-border-strong:rgba(255,255,255,.12);
      --wc-text:#f4f0f8;--wc-text-mute:#9b92a6;--wc-red:#ff6b6b;--wc-gold:#f2c94c;--wc-green-lit:#3ecf7e;
      --wc-savings-blood:#e5484d;--wc-savings-yellow:#f2c94c;--wc-savings-green:#3ecf7e;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${W}{display:flex!important;flex-direction:column;gap:16px;align-items:stretch}
    ${W}>*{flex:none;width:100%;max-width:1600px;margin:0 auto!important;box-sizing:border-box}
    ${W}>.panel,${W}>.pn-treasury-strip,${W}>section,${W}>details,${W}>div{margin:0 auto!important}
    ${W}>.pn-wc-drawer-shell,${W}>.pn-tribute-modal-shell{width:auto;max-width:none;margin:0!important}
    ${W} *{font-family:${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;text-shadow:none!important}
    ${W} *:not(.pn-wc-gauge-pulse-v6){animation:none!important}
    ${W} *::before,${W} *:not(.pn-wc-allocation-bar)::after{content:none!important;display:none!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before,${TOP} h1:after{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}
    ${TOP} .btn{font:500 13px/1 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important;clip-path:none!important;border-radius:6px!important;min-height:34px;padding:0 14px!important;box-shadow:none!important;text-shadow:none!important}
    ${TOP} .btn-primary{border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important;font-weight:600!important}
    ${TOP} .btn-primary:hover{background:#f12a4c!important;border-color:#ff5f79!important}
    ${TOP} .btn-primary:before,${TOP} .btn-primary:after{content:none!important;display:none!important}
    ${TOP} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    /* ---------- last recounted ---------- */
    ${W} .pn-treasury-strip{display:flex!important;align-items:center;gap:6px;min-height:0!important;margin:0 auto!important;padding:0 2px!important;border:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-strip span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-strip b{font-weight:600!important;color:var(--ws-dim)!important}

    /* ---------- fortress reserve ---------- */
    ${W} .pn-treasury-grid{display:block!important;margin:0 auto!important;padding:0!important;gap:0!important}
    ${W} .pn-wc-hero{position:relative;display:block!important;min-height:0!important;padding:22px 24px 20px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:visible!important;filter:none!important}
    ${W} .pn-wc-hero-top{display:flex!important;align-items:center;justify-content:space-between;gap:12px;margin:0 0 8px!important;padding:0!important;border:0!important;background:none!important}
    ${W} .pn-wc-hero-eyebrow{display:inline-flex!important;align-items:center;gap:8px;font:500 13px/1.2 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important;padding:0!important}
    ${W} .pn-wc-hero-eyebrow svg{width:16px;height:16px;flex:none;color:var(--ws-mute)!important;stroke:currentColor;opacity:.9;filter:none!important}
    ${W} .pn-wc-hero-status{display:inline-flex;align-items:center;padding:3px 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;
      font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-dim)!important;box-shadow:none!important;clip-path:none!important}
    ${W} .pn-wc-hero-status.danger{border-color:rgba(229,72,77,.45)!important;background:rgba(229,72,77,.1)!important;color:#ff8585!important}
    ${W} .pn-wc-hero-status.near{border-color:rgba(242,201,76,.4)!important;background:rgba(242,201,76,.09)!important;color:#f2c94c!important}
    ${W} .pn-wc-hero-status.good{border-color:rgba(62,207,126,.4)!important;background:rgba(62,207,126,.09)!important;color:#3ecf7e!important}
    ${W} .pn-wc-hero>strong{display:block;margin:0!important;font:600 40px/1.1 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important;text-shadow:none!important;filter:none!important}

    ${W} .pn-wc-gauge{margin:20px 0 32px!important;padding:0!important;height:auto!important;border:0!important;background:none!important;box-shadow:none!important}
    ${W} .pn-wc-gauge-track{position:relative!important;height:12px!important;border:0!important;border-radius:999px!important;background:rgba(255,255,255,.07)!important;box-shadow:none!important;overflow:visible!important;filter:none!important}
    ${W} .pn-wc-gauge-progress{position:absolute!important;left:0;top:0;bottom:0;display:flex!important;height:100%!important;border-radius:999px!important;overflow:hidden!important;background:none!important;box-shadow:none!important;filter:none!important;transition:width .4s ease}
    ${W} .pn-wc-gauge-segment{display:block!important;position:static!important;flex:none!important;height:100%!important;background-image:none!important;box-shadow:none!important;filter:none!important;border:0!important}
    ${W} .pn-wc-gauge-segment.blood{background-color:#e5484d!important}
    ${W} .pn-wc-gauge-segment.yellow{background-color:#f2c94c!important}
    ${W} .pn-wc-gauge-segment.green{background-color:#3ecf7e!important}
    ${W} .pn-wc-gauge-gloss,${W} .pn-wc-gauge-fill{display:none!important}
    /* the travelling light on the fortress bar stays: faster as the reserve gets weaker */
    ${W} .pn-wc-gauge-pulse-v6{display:block!important;position:absolute!important;z-index:5;top:0!important;bottom:0!important;left:-20%;width:16%!important;pointer-events:none;opacity:0;transform:skewX(-17deg)!important;border:0!important;
      background:linear-gradient(90deg,rgba(255,255,255,0) 0%,rgba(255,255,255,.12) 24%,rgba(255,255,255,.95) 50%,rgba(255,255,255,.17) 75%,rgba(255,255,255,0) 100%)!important}
    ${W} .pn-wc-hero[data-wc-band="GREEN"] .pn-wc-gauge-pulse-v6{animation:pnWsGaugePulse 2.7s linear infinite!important;box-shadow:0 0 9px rgba(131,255,129,.55),0 0 17px rgba(131,255,129,.24)!important}
    ${W} .pn-wc-hero[data-wc-band="YELLOW"] .pn-wc-gauge-pulse-v6{animation:pnWsGaugePulse 2.2s linear infinite!important;box-shadow:0 0 9px rgba(255,216,99,.62),0 0 17px rgba(255,216,99,.27)!important}
    ${W} .pn-wc-hero[data-wc-band="BLOOD"] .pn-wc-gauge-pulse-v6{animation:pnWsGaugePulse 1.8s linear infinite!important;box-shadow:0 0 10px rgba(255,83,106,.68),0 0 18px rgba(255,83,106,.30)!important}
    @keyframes pnWsGaugePulse{0%{left:-20%;opacity:0}7%{opacity:1}48%{opacity:1}88%{left:106%;opacity:0}100%{left:106%;opacity:0}}
    ${W} .pn-wc-gauge-floor,${W} .pn-wc-gauge-target{position:absolute!important;top:-5px!important;bottom:auto!important;width:2px!important;height:22px!important;margin:0!important;padding:0!important;transform:translateX(-1px)!important;
      border:0!important;border-radius:1px!important;box-shadow:none!important;filter:none!important;background:rgba(242,201,76,.85)!important}
    ${W} .pn-wc-gauge-target{background:rgba(62,207,126,.85)!important}
    ${W} .pn-wc-gauge-floor span,${W} .pn-wc-gauge-target span{position:absolute!important;top:calc(100% + 6px)!important;left:50%!important;transform:translateX(-50%)!important;margin:0!important;padding:0!important;
      font:500 12px/1 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important;white-space:nowrap;background:none!important;border:0!important}

    ${W} .pn-wc-reserve-summary{display:flex!important;flex-wrap:wrap;align-items:flex-end;gap:14px 40px;margin:0!important;padding:16px 0 0!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:none!important;box-shadow:none!important}
    ${W} .pn-wc-reserve-summary>span{display:flex!important;flex-direction:column;gap:3px;margin:0!important;padding:0!important;border:0!important;background:none!important;font:400 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-reserve-summary>span b{margin:0!important;font:600 16px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-wc-reserve-summary>.gate{margin-right:auto;flex-direction:column-reverse;font:600 16px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-wc-reserve-summary>.gate b{font:400 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-hero.danger .pn-wc-reserve-summary>.gate{color:#ff8585!important}
    ${W} .pn-wc-hero.near .pn-wc-reserve-summary>.gate{color:#f2c94c!important}
    ${W} .pn-wc-hero.good .pn-wc-reserve-summary>.gate{color:#3ecf7e!important}
    ${W} .pn-wc-crossing-alert{display:flex!important;flex-wrap:wrap;align-items:center;gap:6px 14px;margin:0 auto!important;padding:12px 16px!important;border:1px solid rgba(229,72,77,.4)!important;border-radius:8px!important;background:rgba(229,72,77,.08)!important;box-shadow:none!important;clip-path:none!important;font:400 13px/1.3 ${SANS}!important;color:var(--ws-dim)!important}
    ${W} .pn-wc-crossing-alert b{font-weight:600!important;color:#ff8585!important}
    ${W} .pn-wc-crossing-alert small{margin-left:auto;font:400 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}

    /* ---------- section cards ---------- */
    ${W} .pn-wc-sources,${W} .pn-wc-movements{margin:0 auto!important;padding:0!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:hidden}
    ${W} .pn-wc-section-head{display:flex!important;align-items:center;justify-content:space-between;gap:12px;min-height:0!important;margin:0!important;padding:14px 18px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important;box-shadow:none!important}
    ${W} .pn-wc-section-head b{font:600 15px/1.2 ${SANS}!important;color:var(--ws-text)!important}

    /* reserves */
    ${W} .pn-wc-source-grid{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:0!important;margin:0!important;padding:0!important}
    ${W} .pn-wc-source{display:grid!important;grid-template-columns:auto minmax(0,1fr)!important;align-items:center;gap:14px!important;min-width:0;margin:0!important;padding:16px 18px!important;border:0!important;border-left:1px solid var(--ws-line)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;opacity:1!important;filter:none!important;clip-path:none!important}
    ${W} .pn-wc-source:first-child{border-left:0!important}
    ${W} .pn-wc-source-mark{display:flex!important;align-items:center;justify-content:center;width:auto!important;min-width:44px;max-width:96px;height:44px!important;padding:0 9px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.04)!important;box-shadow:none!important;overflow:hidden}
    ${W} .pn-wc-source-mark img{display:block;height:26px!important;width:auto!important;max-width:76px!important;max-height:none!important;object-fit:contain;filter:none!important}
    ${W} .pn-wc-source>div:last-child{display:flex;flex-direction:column;gap:2px;min-width:0}
    ${W} .pn-wc-source span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-source strong{font:600 20px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${W} .pn-wc-source small{font:400 12px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-wc-source.is-zero strong{color:var(--ws-mute)!important;font-weight:500!important}

    /* forecast */
    ${W} .pn-wc-movement-grid{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;gap:0!important;margin:0!important;padding:0!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card{display:flex!important;flex-direction:column;align-items:flex-start;gap:4px;justify-content:flex-start;min-width:0;min-height:0!important;margin:0!important;padding:16px 18px!important;border:0!important;border-left:1px solid var(--ws-line)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;filter:none!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card:first-child{border-left:0!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card>span{display:inline-flex;align-items:center;gap:8px;font:500 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card>span svg{width:15px;height:15px;flex:none;color:var(--ws-mute)!important;stroke:currentColor;opacity:.85;filter:none!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card>strong{font:600 24px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-wc-movement-grid .pn-treasury-card>small{font:400 12.5px/1.35 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-wc-movement-grid .is-dues>strong{color:#ff8585!important}
    ${W} .pn-wc-movement-grid .is-tribute>strong{color:var(--ws-ok)!important}
    ${W} .pn-wc-movement-grid .is-zero>strong{color:var(--ws-mute)!important;font-weight:500!important}
    ${W} .pn-wc-income-currency{display:flex!important;flex-direction:row!important;align-items:center;gap:8px;margin:6px 0 0!important}
    ${W} .pn-wc-income-currency span{font:500 12.5px/1 ${SANS}!important;color:var(--ws-mute)!important;white-space:nowrap}

    /* ---------- fields (drawer, dialogs, forecast select) ---------- */
    ${W} input:not([type=checkbox]):not([type=radio]),${W} select{box-sizing:border-box;height:36px;min-width:0;padding:0 10px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:var(--ws-field)!important;box-shadow:none!important;
      font:400 14px/1.2 ${SANS}!important;color:var(--ws-text)!important;color-scheme:dark}
    ${W} select{padding-right:6px!important}
    ${W} select{color-scheme:dark}
    ${W} select option,${W} select optgroup{background:#181320!important;color:#f4f0f8!important}
    ${W} select option:checked,${W} select option:hover{background:#3a2f4b!important;color:#fff!important}
    ${W} input[type=number]{font-variant-numeric:tabular-nums}
    ${W} input:not([type=checkbox]):focus-visible,${W} select:focus-visible{outline:2px solid #ff5f79!important;outline-offset:1px;border-color:transparent!important}
    ${W} input::placeholder{color:#6f6779!important}
    ${W} input[type=checkbox]{width:18px;height:18px;accent-color:#e11d3f}
    ${W} .pn-wc-income-currency select{height:30px;font-size:13px!important}

    /* ---------- buttons ---------- */
    ${W} .btn{font:500 13px/1 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important;clip-path:none!important;border-radius:6px!important;box-shadow:none!important;text-shadow:none!important}
    ${W} .btn:not(.btn-primary){border:1px solid rgba(255,255,255,.14)!important;background:transparent!important;color:var(--ws-dim)!important}
    ${W} .btn:not(.btn-primary):hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important;color:var(--ws-text)!important}
    ${W} .btn.btn-primary{border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important;font-weight:600!important}
    ${W} .btn.btn-primary:hover{background:#f12a4c!important;border-color:#ff5f79!important}
    ${W} .btn-sm{min-height:30px;padding:0 12px!important}
    ${W} .btn:focus-visible,${W} button:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    ${W} .btn:disabled{opacity:.7;cursor:default}

    /* ---------- monthly tribute questline ---------- */
    ${W} .pn-monthly-tribute{position:relative;margin:0 auto!important;padding:0!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:hidden;filter:none!important}
    ${W} .pn-tribute-atmosphere{display:none!important}
    ${W} .pn-tribute-head{display:flex!important;align-items:flex-start;justify-content:space-between;gap:12px 20px;margin:0!important;padding:18px 20px 16px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important;box-shadow:none!important}
    ${W} .pn-tribute-kicker{display:block;margin:0 0 4px!important;padding:0!important;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important}
    ${W} .pn-tribute-title-block h2{margin:0!important;padding:0!important;font:600 20px/1.2 ${SANS}!important;color:var(--ws-text)!important;background:none!important}
    ${W} .pn-tribute-title-block p{margin:4px 0 0!important;font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-head-actions{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
    ${W} .pn-tribute-add-btn{border-color:rgba(255,95,121,.5)!important;background:rgba(225,29,63,.12)!important;color:#ff8da0!important}
    ${W} .pn-tribute-add-btn:hover{background:rgba(225,29,63,.22)!important;border-color:#ff5f79!important;color:#ffb1bd!important}

    ${W} .pn-tribute-command-strip{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:0!important;margin:0!important;padding:0!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important}
    ${W} .pn-tribute-command-strip>div{display:flex!important;flex-direction:column;gap:3px;min-width:0;margin:0!important;padding:16px 20px!important;border:0!important;border-left:1px solid var(--ws-line)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important}
    ${W} .pn-tribute-command-strip>div:first-child{border-left:0!important}
    ${W} .pn-tribute-command-strip span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-command-strip strong{font:600 22px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${W} .pn-tribute-command-strip small{font:400 12.5px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-tribute-command-strip .is-threat strong{color:#ff8585!important}

    ${W} .pn-tribute-progress-wrap{margin:0!important;padding:16px 20px 0!important;border:0!important;background:none!important}
    ${W} .pn-tribute-progress-copy{display:flex!important;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 10px!important;padding:0!important}
    ${W} .pn-tribute-progress-copy b{font:600 13px/1.2 ${SANS}!important;color:var(--ws-dim)!important}
    ${W} .pn-tribute-progress-copy span{font:400 12.5px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-tribute-progress{position:relative!important;height:8px!important;margin:0 0 24px!important;border:0!important;border-radius:999px!important;background:rgba(255,255,255,.07)!important;box-shadow:none!important;overflow:visible!important}
    ${W} .pn-tribute-progress>i{display:block!important;position:absolute!important;left:0;top:0;height:100%!important;border-radius:999px!important;background:var(--ws-ok)!important;background-image:none!important;box-shadow:none!important;filter:none!important;transition:width .4s ease}
    ${W} .pn-tribute-progress>i>em{display:none!important}
    ${W} .pn-tribute-milestones{position:absolute!important;inset:0!important;pointer-events:none;margin:0!important;padding:0!important}
    ${W} .pn-tribute-milestones>span{position:absolute!important;top:-3px!important;transform:translateX(-50%)!important;margin:0!important;padding:0!important}
    ${W} .pn-tribute-milestones i{display:block!important;width:2px!important;height:14px!important;border:0!important;border-radius:1px;background:rgba(255,255,255,.2)!important;box-shadow:none!important}
    ${W} .pn-tribute-milestones b{position:absolute!important;top:20px!important;left:50%!important;transform:translateX(-50%)!important;font:500 11.5px/1 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-tribute-milestones .is-cleared i{background:var(--ws-ok)!important}
    ${W} .pn-tribute-milestones .is-cleared b{color:var(--ws-ok)!important}

    ${W} .pn-tribute-flash{margin:0 20px 12px!important;padding:10px 14px!important;border:1px solid rgba(62,207,126,.4)!important;border-radius:8px!important;background:rgba(62,207,126,.08)!important;font:500 13px/1.3 ${SANS}!important;color:#7be0a5!important;box-shadow:none!important}
    ${W} .pn-tribute-error{margin:0!important;padding:10px 14px!important;border:1px solid rgba(229,72,77,.45)!important;border-radius:8px!important;background:rgba(229,72,77,.09)!important;font:500 13px/1.3 ${SANS}!important;color:#ff8585!important;box-shadow:none!important}

    ${W} .pn-tribute-summary-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:12px!important;margin:0!important;padding:0 20px 18px!important;border:0!important;background:none!important}
    ${W} .pn-tribute-summary-card{display:flex!important;flex-direction:column;gap:3px;min-width:0;margin:0!important;padding:12px 14px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-field)!important;box-shadow:none!important;clip-path:none!important;filter:none!important}
    ${W} .pn-tribute-summary-card span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-summary-card strong{font:600 18px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-tribute-summary-card small{font:400 12px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-summary-card.is-paid-total strong{color:var(--ws-ok)!important}

    ${W} .pn-tribute-group{margin:0!important;padding:0 20px 8px!important;border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:none!important;box-shadow:none!important}
    ${W} .pn-tribute-group-head{display:flex!important;align-items:flex-end;justify-content:space-between;gap:12px;margin:0!important;padding:16px 0 10px!important;border:0!important;background:none!important}
    ${W} .pn-tribute-group-head>div:first-child{display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 10px}
    ${W} .pn-tribute-group-head>div:first-child span{font:600 15px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-tribute-group-head>div:first-child small{font:400 12.5px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-tribute-group-progress{display:flex;align-items:center;gap:10px}
    ${W} .pn-tribute-group-progress b{font:400 12.5px/1 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important;white-space:nowrap}
    ${W} .pn-tribute-group-progress>i{display:block!important;position:relative;width:88px;height:6px;border-radius:999px;background:rgba(255,255,255,.07)!important;overflow:hidden}
    ${W} .pn-tribute-group-progress>i>em{display:block!important;height:100%;border-radius:999px;background:var(--ws-ok)!important;background-image:none!important;box-shadow:none!important}

    ${W} .pn-tribute-list{display:flex!important;flex-direction:column;gap:0!important;margin:0!important;padding:0!important;border:0!important;background:none!important}
    ${W} .pn-tribute-row{position:relative;display:grid!important;grid-template-columns:40px minmax(0,1fr) auto auto auto!important;align-items:center;gap:14px!important;min-height:0!important;margin:0!important;padding:12px 4px!important;
      border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;clip-path:none!important;filter:none!important;transform:none!important;overflow:visible}
    ${W} .pn-tribute-execution{display:none!important}
    /* Paid or not at a glance: a bar on the left edge, red until it is paid, green once it is. */
    ${W} .pn-tribute-row{padding-left:14px!important}
    ${W} .pn-tribute-row .pn-tribute-accent{display:block!important;position:absolute;left:0;top:8px;bottom:8px;right:auto;width:4px;height:auto;margin:0;border:0;border-radius:4px;
      background:#e5484d!important;background-image:none!important;box-shadow:none!important;opacity:1;animation:none!important;transform:none!important}
    ${W} .pn-tribute-row.is-paid .pn-tribute-accent{background:#3ecf7e!important}
    ${W} .pn-tribute-row{background:rgba(229,72,77,.045)!important}
    ${W} .pn-tribute-row.is-paid{background:rgba(62,207,126,.05)!important}
    ${W} .pn-tribute-row:hover{background:rgba(229,72,77,.08)!important}
    ${W} .pn-tribute-row.is-paid:hover{background:rgba(62,207,126,.09)!important}
    ${W} .pn-tribute-mark{position:relative;display:flex!important;align-items:center;justify-content:center;width:40px!important;height:40px!important;min-width:0;padding:0!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.04)!important;box-shadow:none!important;overflow:hidden;filter:none!important}
    ${W} .pn-tribute-mark svg{max-width:22px;max-height:22px}
    ${W} .pn-tribute-row .pn-tribute-mark{min-width:0!important;min-height:0!important}
    ${W} .pn-tribute-body{min-width:0;margin:0!important;padding:0!important}
    ${W} .pn-tribute-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:600 14px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-tribute-meta{display:flex;align-items:center;flex-wrap:wrap;gap:2px 8px;margin:2px 0 0!important;font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-status-chip.monthly{display:none!important}
    ${W} .pn-tribute-priority-chip{display:inline-flex;align-items:center;padding:1px 8px!important;border:1px solid rgba(229,72,77,.45)!important;border-radius:999px!important;background:rgba(229,72,77,.1)!important;font:500 12px/1.4 ${SANS}!important;color:#ff8585!important}
    ${W} .pn-tribute-money{display:flex;flex-direction:column;align-items:flex-end;min-width:96px;margin:0!important;padding:0!important}
    ${W} .pn-tribute-money strong{font:600 15px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-tribute-money small{font:400 12px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .pn-tribute-state{display:flex;justify-content:flex-end;min-width:88px}
    ${W} .pn-tribute-status-chip{display:inline-flex;align-items:center;padding:2px 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;
      font:500 12px/1.4 ${SANS}!important;color:var(--ws-dim)!important;box-shadow:none!important;clip-path:none!important;white-space:nowrap}
    ${W} .pn-tribute-status-chip.soon{border-color:rgba(242,201,76,.4)!important;background:rgba(242,201,76,.09)!important;color:#f2c94c!important}
    ${W} .pn-tribute-status-chip.overdue{border-color:rgba(229,72,77,.45)!important;background:rgba(229,72,77,.1)!important;color:#ff8585!important}
    ${W} .pn-tribute-status-chip.paid{border-color:rgba(62,207,126,.4)!important;background:rgba(62,207,126,.09)!important;color:#3ecf7e!important}
    ${W} .pn-tribute-actions{display:flex;justify-content:flex-end;min-width:128px}
    ${W} .pn-tribute-pay{display:inline-flex;align-items:center;gap:6px;min-width:120px;justify-content:center}
    ${W} .pn-tribute-pay:hover{border-color:rgba(62,207,126,.55)!important;background:rgba(62,207,126,.1)!important;color:#7be0a5!important}
    ${W} .pn-tribute-row.is-priority .pn-tribute-pay{border-color:rgba(255,95,121,.5)!important;color:#ff8da0!important}
    ${W} .pn-tribute-row.is-priority .pn-tribute-pay:hover{background:rgba(225,29,63,.16)!important;border-color:#ff5f79!important;color:#ffb1bd!important}
    ${W} .pn-tribute-row.is-paid{opacity:.75}
    ${W} .pn-tribute-row.is-paid .pn-tribute-paid{min-width:120px;justify-content:center;border-color:rgba(62,207,126,.35)!important;color:#3ecf7e!important}
    ${W} .pn-tribute-victory{display:flex!important;align-items:center;gap:14px;margin:12px 0 16px!important;padding:14px 16px!important;border:1px solid rgba(62,207,126,.4)!important;border-radius:8px!important;background:rgba(62,207,126,.08)!important;box-shadow:none!important}
    ${W} .pn-tribute-victory-mark{display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;background:rgba(62,207,126,.18)!important;color:#3ecf7e!important;font:600 16px/1 ${SANS}!important}
    ${W} .pn-tribute-victory b{display:block;font:600 14px/1.3 ${SANS}!important;color:#7be0a5!important}
    ${W} .pn-tribute-victory span{font:400 12.5px/1.4 ${SANS}!important;color:var(--ws-mute)!important}

    /* ---------- surplus ---------- */
    ${W} .pn-wc-surplus-protocol{display:grid!important;grid-template-columns:minmax(180px,.5fr) minmax(0,2fr);align-items:center;gap:16px 28px;margin:0 auto!important;padding:18px 20px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important}
    ${W} .pn-wc-surplus-total{display:flex;flex-direction:column;gap:3px}
    ${W} .pn-wc-surplus-total span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-surplus-total strong{font:600 24px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-ok)!important}
    ${W} .pn-wc-surplus-total small{font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-allocation{display:flex;flex-direction:column;gap:12px;min-width:0}
    ${W} .pn-wc-allocation-bar{display:flex!important;height:8px;border-radius:999px;overflow:hidden;background:rgba(255,255,255,.07)!important;gap:2px}
    ${W} .pn-wc-allocation-bar i{display:block!important;height:100%;border-radius:0;box-shadow:none!important;background-image:none!important}
    ${W} .pn-wc-allocation-bar i.road{background-color:#5ac8f2!important}
    ${W} .pn-wc-allocation-bar i.hardware{background-color:#f2c94c!important}
    ${W} .pn-wc-allocation-bar i.free{background-color:#3ecf7e!important}
    ${W} .pn-wc-allocation-cards{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    ${W} .pn-wc-allocation-card{display:flex;flex-direction:column;gap:3px;min-width:0;padding:10px 12px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-field)!important;box-shadow:none!important}
    ${W} .pn-wc-allocation-card span{font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-allocation-card strong{font:600 16px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-wc-allocation-card small{font:400 12px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-allocation-card.road strong{color:#7fd6f6!important}
    ${W} .pn-wc-allocation-card.hardware strong{color:#f2c94c!important}
    ${W} .pn-wc-allocation-card.free strong{color:#3ecf7e!important}

    /* ---------- panels: ledger + chronicle ---------- */
    ${W} .panel{position:relative;overflow:hidden;clip-path:none!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important}
    ${W} .pn-tribute-modal,${W} .pn-treasury-editor{overflow:auto}
    ${W} .panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:0!important;padding:14px 18px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important;box-shadow:none!important}
    ${W} .panel-head h2{margin:0!important;font:600 15px/1.2 ${SANS}!important;color:var(--ws-text)!important;background:none!important}
    ${W} .panel-head>span{font:400 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .panel-body{padding:0!important;background:transparent!important}
    ${W} .pn-wc-ledger-tools{display:flex;flex-wrap:wrap;gap:6px;padding:10px 18px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important}
    ${W} .pn-wc-ledger-tools button{min-height:28px;padding:0 12px!important;border:1px solid var(--ws-line-2)!important;border-radius:999px!important;background:transparent!important;font:500 12.5px/1 ${SANS}!important;color:var(--ws-mute)!important;cursor:pointer;box-shadow:none!important}
    ${W} .pn-wc-ledger-tools button:hover{background:rgba(255,255,255,.06)!important;color:var(--ws-text)!important}
    ${W} .pn-wc-ledger-tools button.is-active{border-color:rgba(255,95,121,.5)!important;background:rgba(225,29,63,.14)!important;color:#ff8da0!important}
    ${W} .pn-wc-ledger-row{display:grid!important;grid-template-columns:72px minmax(0,1fr) auto;gap:14px;align-items:baseline;padding:11px 18px!important;border:0!important;border-top:1px solid var(--ws-line)!important;font:400 13px/1.35 ${SANS}!important;background:transparent!important}
    ${W} .pn-wc-ledger-row:first-child{border-top:0!important}
    ${W} .pn-wc-ledger-date{font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;white-space:nowrap}
    ${W} .pn-wc-ledger-event{color:var(--ws-text)!important;font:500 13px/1.35 ${SANS}!important}
    ${W} .pn-wc-ledger-event em{display:block;margin-top:2px;font:400 12.5px/1.35 ${SANS}!important;font-style:normal;color:var(--ws-mute)!important}
    ${W} .pn-wc-ledger-amount{min-width:96px;text-align:right;font:600 13px/1.35 ${SANS}!important;font-variant-numeric:tabular-nums}
    ${W} .pn-wc-ledger-row.is-in .pn-wc-ledger-amount{color:var(--ws-ok)!important}
    ${W} .pn-wc-ledger-row.is-out .pn-wc-ledger-amount{color:#ff8585!important}
    ${W} .pn-wc-ledger-more{display:block;width:100%;padding:12px 18px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:transparent!important;font:500 13px/1 ${SANS}!important;color:var(--ws-mute)!important;cursor:pointer;text-align:center}
    ${W} .pn-wc-ledger-more:hover{background:rgba(255,255,255,.04)!important;color:var(--ws-text)!important}
    ${W} .pn-treasury-empty{padding:18px!important;font:400 13.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important;text-align:center;background:none!important;border:0!important}

    ${W} .pn-treasury-history>summary{display:flex!important;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px!important;list-style:none;cursor:pointer;background:transparent!important;font:400 13px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-history>summary::-webkit-details-marker{display:none}
    ${W} .pn-treasury-history>summary b{font:600 15px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-treasury-history>summary em{font-style:normal}
    ${W} .pn-treasury-history[open]>summary{border-bottom:1px solid var(--ws-line)!important}
    ${W} .pn-treasury-history em.pos,${W} .pn-wc-chronicle-entry em.pos{color:var(--ws-ok)!important}
    ${W} .pn-treasury-history em.neg,${W} .pn-wc-chronicle-entry em.neg{color:#ff8585!important}
    ${W} .pn-treasury-trend{padding:14px 18px 6px!important}
    ${W} .pn-treasury-trend svg{display:block;width:100%;max-height:130px}
    ${W} .pn-treasury-trend polyline{fill:none;stroke-width:2;vector-effect:non-scaling-stroke}
    ${W} .pn-treasury-trend polyline.liquid{stroke:#5ac8f2!important}
    ${W} .pn-treasury-trend polyline.fortress{stroke:#f2c94c!important}
    ${W} .pn-treasury-trend>div{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;margin-top:8px;font:400 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-trend>div .liquid{color:#7fd6f6!important}
    ${W} .pn-treasury-trend>div .fortress{color:#f2c94c!important}
    ${W} .pn-treasury-trend>div small{margin-left:auto;font:400 12.5px/1.2 ${SANS}!important}
    ${W} .pn-wc-chronicle-list{padding:0!important}
    ${W} .pn-wc-chronicle-entry{display:grid!important;grid-template-columns:minmax(0,1.4fr) auto auto minmax(0,1fr);gap:6px 16px;align-items:center;padding:11px 18px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:transparent!important;font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-wc-chronicle-entry b{font:600 14px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${W} .pn-wc-chronicle-entry em{justify-self:end;font:400 12.5px/1.3 ${SANS}!important;font-style:normal;font-variant-numeric:tabular-nums}
    ${W} .pn-wc-chronicle-status{display:inline-flex;align-items:center;padding:2px 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;font:500 12px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${W} .pn-wc-chronicle-status.danger{border-color:rgba(229,72,77,.45)!important;background:rgba(229,72,77,.1)!important;color:#ff8585!important}
    ${W} .pn-wc-chronicle-status.near{border-color:rgba(242,201,76,.4)!important;background:rgba(242,201,76,.09)!important;color:#f2c94c!important}
    ${W} .pn-wc-chronicle-status.good{border-color:rgba(62,207,126,.4)!important;background:rgba(62,207,126,.09)!important;color:#3ecf7e!important}

    /* ---------- recount drawer ---------- */
    ${W} .pn-wc-drawer-scrim{background:rgba(8,5,12,.74)!important;backdrop-filter:none!important}
    ${W} .pn-treasury-editor{margin-top:0!important;border-top:0!important;border-bottom:0!important;border-radius:0!important;background:#181320!important;box-shadow:none!important}
    ${W} .pn-treasury-editor>.panel-head{position:sticky;top:0;z-index:2;padding:14px 20px!important;background:#181320!important}
    ${W} .pn-treasury-editor>.panel-head h2{font:600 17px/1.2 ${SANS}!important}
    ${W} .pn-treasury-editor>.panel-head>div{display:flex;align-items:center;gap:8px}
    ${W} .pn-treasury-editor>.panel-body{padding:18px 20px 24px!important}
    ${W} .pn-treasury-editor label{display:flex;flex-direction:column;gap:6px;min-width:0}
    ${W} .pn-treasury-editor label>span,${W} .pn-tribute-modal label>span{font:500 12.5px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-editor label.pn-check{align-items:flex-start;gap:8px}
    ${W} .pn-treasury-fx-note{margin:10px 0 0!important;font:400 12.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-edit-section{margin-top:22px!important;padding-top:16px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:none!important}
    ${W} .pn-treasury-edit-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:0 0 8px!important}
    ${W} .pn-treasury-edit-head h3{margin:0!important;font:600 15px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-treasury-edit-head p{margin:3px 0 0!important;font:400 12.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-row{border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:transparent!important;box-shadow:none!important;padding:12px 0!important}
    ${W} .pn-treasury-row:first-of-type{border-top:0!important}
    ${W} .pn-treasury-updated{display:flex;flex-direction:column;gap:2px;font:400 12px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-treasury-updated b{font-weight:500!important;color:var(--ws-dim)!important}
    ${W} .pn-treasury-required{display:inline-flex;align-items:center;justify-content:center;min-height:30px;padding:0 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;font:500 12px/1 ${SANS}!important;color:var(--ws-mute)!important;box-shadow:none!important;clip-path:none!important}
    ${W} .pn-treasury-remove{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;padding:0!important;border:1px solid rgba(229,72,77,.35)!important;border-radius:6px!important;background:transparent!important;color:#ff8585!important;font:500 16px/1 ${SANS}!important;cursor:pointer;box-shadow:none!important}
    ${W} .pn-treasury-remove:hover{background:rgba(229,72,77,.12)!important;border-color:rgba(229,72,77,.6)!important}
    ${W} .pn-treasury-savebar{display:flex;justify-content:flex-end;margin-top:22px!important;padding-top:16px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:none!important}

    /* ---------- tribute dialogs ---------- */
    ${W} .pn-tribute-modal-scrim{background:rgba(8,5,12,.74)!important;backdrop-filter:none!important}
    ${W} .pn-tribute-modal{border:1px solid var(--ws-line-2)!important;border-radius:10px!important;background:#181320!important;box-shadow:0 24px 60px rgba(0,0,0,.5)!important}
    ${W} .pn-tribute-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:0!important;padding:16px 20px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important}
    ${W} .pn-tribute-modal-head span{display:block;margin:0 0 3px!important;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-modal-head h3{margin:0!important;font:600 18px/1.25 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .pn-tribute-modal-body{display:flex;flex-direction:column;gap:14px;padding:18px 20px!important;background:transparent!important}
    ${W} .pn-tribute-modal-body.pn-tribute-add-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
    ${W} .pn-tribute-modal-body.pn-tribute-add-grid .pn-tribute-error{grid-column:1/-1}
    ${W} .pn-tribute-modal label{display:flex;flex-direction:column;gap:6px;min-width:0}
    ${W} .pn-tribute-modal-currency{align-self:flex-start;padding:2px 10px;border:1px solid rgba(255,255,255,.12);border-radius:999px;background:rgba(255,255,255,.035);font:500 12.5px/1.4 ${SANS}!important;color:var(--ws-dim)!important}
    ${W} .pn-tribute-modal-body p{margin:0!important;font:400 12.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important}
    ${W} .pn-tribute-modal-foot{display:flex;justify-content:flex-end;gap:8px;margin:0!important;padding:14px 20px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:transparent!important}
    ${W} .pn-tribute-confirm{min-height:34px;padding:0 16px!important;border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important;font-weight:600!important}
    ${W} .pn-tribute-confirm:hover{background:#f12a4c!important;border-color:#ff5f79!important}


    /* ---------- life: hover, entrance, feedback (all switched off for reduced motion) ---------- */
    ${W} .pn-wc-source,${W} .pn-wc-movement-grid .pn-treasury-card,${W} .pn-tribute-summary-card,${W} .pn-wc-allocation-card,${W} .pn-tribute-mark{transition:background-color .18s ease,border-color .18s ease}
    ${W} .pn-wc-source:hover,${W} .pn-wc-movement-grid .pn-treasury-card:hover{background:rgba(255,255,255,.028)!important}
    ${W} .pn-wc-source:hover .pn-wc-source-mark,${W} .pn-tribute-row:hover .pn-tribute-mark{border-color:rgba(255,255,255,.2)!important}
    ${W} .pn-tribute-summary-card:hover,${W} .pn-wc-allocation-card:hover{border-color:rgba(255,255,255,.15)!important}
    ${W} .pn-tribute-row{transition:background-color .15s ease}
    ${W} .btn,${W} .pn-wc-ledger-tools button{transition:background-color .15s ease,border-color .15s ease,color .15s ease}

    @keyframes pnWsRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
    @keyframes pnWsSlide{from{opacity:0;transform:translateX(-14px)}to{opacity:1;transform:none}}
    @keyframes pnWsFade{0%{opacity:1}100%{opacity:0}}
    @keyframes pnWsPop{0%{transform:scale(1)}35%{transform:scale(1.14)}100%{transform:scale(1)}}
    @keyframes pnWsBlink{0%,100%{opacity:1}20%,60%{opacity:.2}40%,80%{opacity:1}}
    @keyframes pnWsBreathe{0%,100%{filter:drop-shadow(0 0 0 rgba(229,72,77,0))}50%{filter:drop-shadow(0 0 7px rgba(229,72,77,.6))}}

    /* soft entrance on first open of the page */
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell){animation:pnWsRise .5s cubic-bezier(.2,.7,.2,1) both!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(2){animation-delay:.05s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(3){animation-delay:.1s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(4){animation-delay:.15s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(5){animation-delay:.2s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(6){animation-delay:.25s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(7){animation-delay:.3s!important}
    ${W}[data-ws-enter]>:not(.pn-wc-drawer-shell):not(.pn-tribute-modal-shell):nth-child(n+8){animation-delay:.35s!important}

    /* slaying a tribute: the row flashes green, the paid button pops, the banner rises */
    ${W} .pn-tribute-row.is-fresh-slay .pn-tribute-execution{display:block!important;position:absolute;inset:0;pointer-events:none;border-radius:6px;background:rgba(62,207,126,.2)!important;animation:pnWsFade 1.5s ease-out both!important}
    ${W} .pn-tribute-row.is-fresh-slay .pn-tribute-paid{animation:pnWsPop .6s ease-out!important}
    ${W} .pn-monthly-tribute.is-fresh-complete .pn-tribute-victory,${W} .pn-monthly-tribute .pn-tribute-flash{animation:pnWsRise .45s cubic-bezier(.2,.7,.2,1) both!important}
    ${W} .ws-tick.ws-tick{display:inline-block;align-self:flex-start;transform-origin:left center;animation:pnWsPop .55s ease-out!important}

    /* what needs attention breathes slowly */
    ${W} .pn-tribute-status-chip.overdue,${W} .pn-tribute-priority-chip{animation:pnWsBreathe 3.2s ease-in-out infinite!important}

    /* crossing a reserve gate */
    ${W} .pn-wc-hero[data-ws-crossed] .pn-wc-hero-status{animation:pnWsPop .8s ease-out!important}
    ${W} .pn-wc-hero[data-ws-crossed="floor"] .pn-wc-gauge-floor,${W} .pn-wc-hero[data-ws-crossed="both"] .pn-wc-gauge-floor{animation:pnWsBlink 1.4s ease-in-out!important}
    ${W} .pn-wc-hero[data-ws-crossed="target"] .pn-wc-gauge-target,${W} .pn-wc-hero[data-ws-crossed="both"] .pn-wc-gauge-target{animation:pnWsBlink 1.4s ease-in-out!important}

    /* a new movement lands in the ledger */
    ${W} .pn-wc-ledger-row.ws-new{animation:pnWsSlide .5s cubic-bezier(.2,.7,.2,1) both!important}
    ${W} .pn-wc-ledger-row.ws-new .pn-wc-ledger-amount{display:inline-block;transform-origin:right center;animation:pnWsPop .7s ease-out .2s!important}

    /* ---------- leaner questline ---------- */
    ${W} .pn-tribute-progress-copy{margin-bottom:12px!important}
    ${W} .pn-tribute-actions{gap:8px}
    ${W} .pn-tribute-undo{min-height:30px;padding:0 12px!important}
    ${W} .pn-tribute-undo:hover{border-color:rgba(242,201,76,.55)!important;background:rgba(242,201,76,.09)!important;color:#f2c94c!important}
    ${W} .ws-paid-fold{margin:0 20px 8px!important;border-top:1px solid var(--ws-line)}
    ${W} .ws-paid-fold>summary{display:flex!important;align-items:center;justify-content:space-between;gap:12px;padding:14px 0!important;list-style:none;cursor:pointer;background:transparent!important}
    ${W} .ws-paid-fold>summary::-webkit-details-marker{display:none}
    ${W} .ws-paid-fold>summary b{display:inline-flex;align-items:center;gap:8px;font:600 15px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${W} .ws-paid-fold>summary span{font:400 12.5px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${W} .ws-chev{display:inline-block;width:7px;height:7px;border-right:2px solid var(--ws-mute);border-bottom:2px solid var(--ws-mute);transform:rotate(-45deg);transition:transform .18s ease}
    ${W} .ws-paid-fold[open]>summary .ws-chev{transform:rotate(45deg)}
    ${W} .ws-paid-fold .pn-tribute-list{padding-bottom:6px!important}

    /* Tribute icons without a brand logo: one soft line-icon family drawn as a mask. */
    ${W} .pn-tribute-row[data-ws-ico]:not([data-official-brand="1"]) .pn-tribute-mark>*{display:none!important}
    ${W} .pn-tribute-row[data-ws-ico]:not([data-official-brand="1"]) .pn-tribute-mark::before{content:""!important;display:block!important;width:22px;height:22px;background:var(--ws-dim);
      -webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center;-webkit-mask-size:contain;mask-size:contain}
    ${W} .pn-tribute-row.is-priority[data-ws-ico]:not([data-official-brand="1"]) .pn-tribute-mark::before{background:#ff8585}
    ${W} .pn-tribute-row.is-paid[data-ws-ico]:not([data-official-brand="1"]) .pn-tribute-mark::before{background:var(--ws-ok)}
    ${ICO_CSS}

    /* Paid this month: one tight line per tribute. */
    ${W} .ws-paid-fold .pn-tribute-row{grid-template-columns:28px minmax(0,1fr) auto auto!important;gap:12px!important;padding:6px 4px 6px 14px!important}
    ${W} .ws-paid-fold .pn-tribute-row.is-paid{opacity:1}
    ${W} .ws-paid-fold .pn-tribute-mark{width:28px!important;height:28px!important;border-radius:7px!important}
    ${W} .ws-paid-fold .pn-tribute-row[data-ws-ico]:not([data-official-brand="1"]) .pn-tribute-mark::before{width:16px;height:16px}
    ${W} .ws-paid-fold .pn-tribute-mark svg{max-width:16px;max-height:16px}
    ${W} .ws-paid-fold .pn-tribute-mark img{max-width:18px!important;max-height:18px!important;width:auto!important;height:auto!important}
    ${W} .ws-paid-fold .pn-tribute-body{display:flex;align-items:baseline;gap:6px 12px;flex-wrap:wrap}
    ${W} .ws-paid-fold .pn-tribute-name{font-size:13.5px!important}
    ${W} .ws-paid-fold .pn-tribute-meta{margin:0!important;font-size:12px!important}
    ${W} .ws-paid-fold .pn-tribute-state,${W} .ws-paid-fold .pn-tribute-paid{display:none!important}
    ${W} .ws-paid-fold .pn-tribute-money{min-width:0;flex-direction:row;align-items:baseline;gap:8px}
    ${W} .ws-paid-fold .pn-tribute-money strong{font-size:13.5px!important}
    ${W} .ws-paid-fold .pn-tribute-money small{font-size:11.5px!important}
    ${W} .ws-paid-fold .pn-tribute-actions{min-width:64px}
    ${W} .ws-paid-fold .pn-tribute-undo{min-height:26px;padding:0 10px!important;font-size:12px!important}
    ${W} .pn-treasury-edit-section{scroll-margin-top:72px}
    ${W} .pn-wc-movement-grid .is-spoils.is-zero>strong{font-size:17px!important}
    @media (min-width:1281px){
      ${W} .pn-wc-movement-grid:has(.is-spoils.is-zero){grid-template-columns:minmax(0,1fr) minmax(0,.6fr) minmax(0,1.2fr) minmax(0,1.2fr)!important}
    }

    @media (max-width:1280px){
      ${W} .pn-wc-source-grid{grid-template-columns:repeat(3,minmax(0,1fr))!important}
      ${W} .pn-wc-source:nth-child(4){border-left:0!important}
      ${W} .pn-wc-source:nth-child(n+4){border-top:1px solid var(--ws-line)!important}
      ${W} .pn-wc-movement-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}
      ${W} .pn-wc-movement-grid .pn-treasury-card:nth-child(odd){border-left:0!important}
      ${W} .pn-wc-movement-grid .pn-treasury-card:nth-child(n+3){border-top:1px solid var(--ws-line)!important}
    }
    @media (max-width:1100px){
      ${W} .pn-wc-surplus-protocol{grid-template-columns:minmax(0,1fr)}
      ${W} .pn-tribute-row{grid-template-columns:40px minmax(0,1fr) auto auto!important}
      ${W} .pn-tribute-state{display:none}
    }
    @media (max-width:760px){
      ${W}{padding-inline:12px!important}
      ${W} .pn-wc-hero{padding:18px 16px 16px!important}
      ${W} .pn-wc-hero>strong{font-size:32px!important}
      ${W} .pn-wc-reserve-summary{gap:12px 24px}
      ${W} .pn-wc-source-grid{grid-template-columns:minmax(0,1fr)!important}
      ${W} .pn-wc-source,${W} .pn-wc-source:nth-child(n){border-left:0!important;border-top:1px solid var(--ws-line)!important}
      ${W} .pn-wc-source:first-child{border-top:0!important}
      ${W} .pn-wc-movement-grid{grid-template-columns:minmax(0,1fr)!important}
      ${W} .pn-wc-movement-grid .pn-treasury-card,${W} .pn-wc-movement-grid .pn-treasury-card:nth-child(n){border-left:0!important;border-top:1px solid var(--ws-line)!important}
      ${W} .pn-wc-movement-grid .pn-treasury-card:first-child{border-top:0!important}
      ${W} .pn-tribute-command-strip{grid-template-columns:minmax(0,1fr)!important}
      ${W} .pn-tribute-command-strip>div,${W} .pn-tribute-command-strip>div:first-child{border-left:0!important;border-top:1px solid var(--ws-line)!important}
      ${W} .pn-tribute-command-strip>div:first-child{border-top:0!important}
      ${W} .pn-tribute-summary-grid{grid-template-columns:minmax(0,1fr)!important}
      ${W} .pn-tribute-row{grid-template-columns:40px minmax(0,1fr)!important;row-gap:10px!important}
      ${W} .pn-tribute-money{grid-column:2;align-items:flex-start}
      ${W} .pn-tribute-actions{grid-column:1/-1;justify-content:stretch}
      ${W} .pn-tribute-pay,${W} .pn-tribute-paid{width:100%}
      ${W} .ws-paid-fold .pn-tribute-row{grid-template-columns:28px minmax(0,1fr) auto auto!important;gap:0 10px!important}
      ${W} .ws-paid-fold .pn-tribute-body{flex-direction:column;align-items:flex-start;gap:0}
      ${W} .ws-paid-fold .pn-tribute-money{grid-column:auto;align-items:flex-end;flex-direction:column;gap:0}
      ${W} .ws-paid-fold .pn-tribute-money small{display:none}
      ${W} .ws-paid-fold .pn-tribute-actions{grid-column:auto;grid-row:auto!important;min-width:54px;justify-content:flex-end}
      ${W} .pn-wc-allocation-cards{grid-template-columns:minmax(0,1fr)}
      ${W} .pn-wc-chronicle-entry{grid-template-columns:minmax(0,1fr) auto}
      ${W} .pn-wc-chronicle-entry em{justify-self:start}
      ${W} .pn-tribute-modal-body.pn-tribute-add-grid{grid-template-columns:minmax(0,1fr)}
    }
    @media (prefers-reduced-motion:reduce){${W} *{transition:none!important}${W} .pn-wc-gauge-pulse-v6{animation:none!important;opacity:0}${W} *:not(#_):not(#__){animation:none!important}${W} .pn-wc-allocation-bar::after{animation:none!important;opacity:0!important}}
  `;
  try {
    const old = document.getElementById(style.id);
    if (old) old.remove();
    document.head.appendChild(style);
  } catch (_e) { /* styles are cosmetic */ }

  /* ------------------------------------------------------------------ text */
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "HDD", "NVME", "RGB", "RSD", "EUR", "USD", "PC", "SBB", "GPT", "FX", "ID", "UI", "TV", "VPN"]);
  const MONTHS = new Set(["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","SEPT","OCT","NOV","DEC","JANUARY","FEBRUARY","MARCH","APRIL","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"]);
  const titleWord = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  const stripKey = w => w.toUpperCase().replace(/[^A-Z]/g, "");

  // Sentence case for one segment; only touches text made of ALL-CAPS or Title Case words.
  function sentenceSegment(seg, onlyCaps){
    const m = seg.match(/^(\s*[^A-Za-z0-9]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return seg;
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    const isCaps = w => w === w.toUpperCase();
    if (onlyCaps) { if (!alpha.some(isCaps)) return seg; }
    else if (!alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.,]*$/.test(w) || /^\(?[A-Z]+\)?$/.test(w) || /^[0-9]/.test(w))) return seg;
    let first = !/^[0-9]/.test(body);
    const res = words.map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      const key = stripKey(w);
      if (onlyCaps && !isCaps(w)) { first = false; return w; }
      if (KEEP.has(key) && isCaps(w)) { first = false; return w.toUpperCase(); }
      if (MONTHS.has(key)) { first = false; return titleWord(w); }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  function sentence(text, onlyCaps){
    return String(text).split(" · ").map(s => sentenceSegment(s, onlyCaps)).join(" · ");
  }
  // Names (obligation names etc.): shouting names become Title Case, short acronyms stay.
  function nameCase(text){
    const t = String(text);
    const letters = t.replace(/[^A-Za-z]/g, "");
    if (!letters || letters !== letters.toUpperCase()) return t;
    return t.replace(/[A-Za-z][A-Za-z']*/g, w => (w.length <= 3 && KEEP.has(w.toUpperCase())) ? w.toUpperCase() : titleWord(w));
  }
  function retitleText(el, mode){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
      const s = mode === "name" ? nameCase(n.nodeValue) : sentence(n.nodeValue, mode === "caps");
      if (s !== n.nodeValue) n.nodeValue = s;
    });
  }

  const LABELS = [
    ".pn-treasury-strip span", ".pn-treasury-strip b",
    ".pn-wc-hero-eyebrow", ".pn-wc-hero-status", ".pn-wc-reserve-summary > span", ".pn-wc-reserve-summary b",
    ".pn-wc-crossing-alert b", ".pn-wc-crossing-alert span",
    ".pn-wc-section-head b",
    ".pn-wc-movement-grid .pn-treasury-card > span", ".pn-wc-movement-grid .pn-treasury-card > small", ".pn-wc-income-currency span",
    ".pn-tribute-kicker", ".pn-tribute-title-block h2", ".pn-tribute-head-actions .btn",
    ".pn-tribute-command-strip span", ".pn-tribute-command-strip small",
    ".pn-tribute-progress-copy b", ".pn-tribute-progress-copy span",
    ".pn-tribute-summary-card span", ".pn-tribute-summary-card small",
    ".pn-tribute-group-head span", ".pn-tribute-group-head small", ".pn-tribute-group-head b",
    ".pn-tribute-status-chip", ".pn-tribute-priority-chip", ".pn-tribute-actions .btn",
    ".pn-tribute-victory b", ".pn-tribute-victory span",
    ".pn-wc-surplus-total span", ".pn-wc-surplus-total small", ".pn-wc-allocation-card span",
    ".panel-head h2", ".panel-head > span", ".pn-wc-ledger-tools button", ".pn-wc-ledger-more",
    ".pn-treasury-history > summary b", ".pn-treasury-history > summary span", ".pn-treasury-history > summary em",
    ".pn-wc-chronicle-status", ".pn-wc-chronicle-entry em",
    ".pn-treasury-trend > div span", ".pn-treasury-trend > div small",
    ".pn-treasury-editor label > span", ".pn-treasury-edit-head h3", ".pn-treasury-edit-head .btn",
    ".pn-treasury-editor > .panel-head .btn", ".pn-treasury-editor option", ".pn-tribute-modal option", ".pn-wc-income-currency option",
    ".pn-treasury-updated span", ".pn-treasury-required", ".pn-treasury-savebar .btn",
    ".pn-tribute-modal-head span", ".pn-tribute-modal-head .btn", ".pn-tribute-modal label > span",
    ".pn-tribute-modal-foot .btn", ".pn-tribute-modal-foot .pn-tribute-confirm"
  ];
  // Lines that mix a typed name with a status: only the shouting words change.
  const MIXED = [".pn-tribute-meta", ".pn-wc-chronicle-date", ".pn-tribute-modal-body p", ".pn-tribute-flash"];
  const NAMES = [".pn-tribute-name", ".pn-tribute-command-strip .is-threat strong"];


  // Leaner questline: no repeated counts, urgent tributes first, paid ones folded away with an Undo.
  function restructureQuestline(root){
    const quest = root.querySelector(".pn-monthly-tribute");
    if (!quest) return;
    const manage = quest.querySelector(".pn-tribute-manage");
    if (manage) { manage.setAttribute("data-ws-manage", ""); manage.textContent = "Edit tributes"; }
    const dup = quest.querySelector(".pn-tribute-progress-copy span");
    if (dup) dup.remove();
    const grid = quest.querySelector(".pn-tribute-summary-grid");
    const paidStrong = grid && grid.querySelector(".is-paid-total strong");
    const paidTotal = paidStrong ? paidStrong.textContent.trim() : "";
    if (grid) grid.remove();

    const paidRows = [];
    const rank = r => r.classList.contains("is-overdue") ? 0 : r.classList.contains("is-soon") ? 1 : r.classList.contains("is-priority") ? 2 : 3;
    quest.querySelectorAll(".pn-tribute-list").forEach(list => {
      const rows = Array.from(list.children).filter(r => r.classList && r.classList.contains("pn-tribute-row"));
      const open = rows.filter(r => !r.classList.contains("is-paid")).map((r, i) => [r, i])
        .sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]);
      rows.filter(r => r.classList.contains("is-paid")).forEach(r => paidRows.push(r));
      open.forEach(r => list.appendChild(r));
    });
    if (!paidRows.length) return;

    paidRows.forEach(r => {
      const actions = r.querySelector(".pn-tribute-actions");
      const meta = r.querySelector(".pn-tribute-meta");
      const manual = meta && /recount/i.test(meta.textContent);
      // The fold already says "Paid": keep only the date and source, and drop the repeated recount note.
      if (meta && manual) { r.setAttribute("title", "Marked paid by recount"); meta.remove(); }
      else if (meta && meta.firstChild && meta.firstChild.nodeType === 3) {
        meta.firstChild.nodeValue = meta.firstChild.nodeValue.replace(/^\s*paid\s*/i, "");
      }
      if (actions && !manual && !actions.querySelector("[data-tribute-undo]")) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn btn-sm pn-tribute-undo";
        b.setAttribute("data-tribute-undo", r.getAttribute("data-tribute-id") || "");
        b.textContent = "Undo";
        actions.appendChild(b);
      }
    });
    const fold = document.createElement("details");
    fold.className = "ws-paid-fold";
    if (mo.foldOpen || paidRows.some(r => r.classList.contains("is-fresh-slay"))) fold.setAttribute("open", "");
    const sum = document.createElement("summary");
    const n = paidRows.length;
    sum.innerHTML = '<b><i class="ws-chev" aria-hidden="true"></i>Paid this month</b><span>' + n + (n === 1 ? " tribute" : " tributes") + (paidTotal ? " \u00b7 " + paidTotal : "") + "</span>";
    fold.appendChild(sum);
    const list = document.createElement("div");
    list.className = "pn-tribute-list";
    paidRows.forEach(r => list.appendChild(r));
    fold.appendChild(list);
    const victory = quest.querySelector(".pn-tribute-victory");
    if (victory) quest.insertBefore(fold, victory); else quest.appendChild(fold);
  }

  function restyle(html){
    if (html.indexOf("pn-treasury") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content.querySelector(".content.pn-treasury");
    if (!root) return html;
    root.setAttribute("data-bw-wc", "1");
    restructureQuestline(root);
    root.querySelectorAll(".pn-tribute-row").forEach(r => {
      const nm = r.querySelector(".pn-tribute-name");
      const k = icoKey(nm && nm.textContent);
      if (k) r.setAttribute("data-ws-ico", k);
    });
    root.querySelectorAll(".pn-wc-chronicle-date").forEach(el => {
      el.childNodes.forEach(n => { if (n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/_/g, " "); });
    });
    // The converted amount already sits under the figure; drop its repeat from the meta line.
    root.querySelectorAll(".pn-tribute-meta .pn-tribute-equiv").forEach(sp => {
      const prev = sp.previousSibling;
      if (prev && prev.nodeType === 3) prev.nodeValue = prev.nodeValue.replace(/\s*·\s*$/, "");
      sp.remove();
    });
    root.querySelectorAll(LABELS.join(",")).forEach(el => retitleText(el));
    root.querySelectorAll(MIXED.join(",")).forEach(el => retitleText(el, "caps"));
    root.querySelectorAll(NAMES.join(",")).forEach(el => retitleText(el, "name"));
    // Dialog titles: the pay dialog shows an obligation name, the add dialog a heading.
    root.querySelectorAll(".pn-tribute-modal").forEach(m => {
      const h = m.querySelector(".pn-tribute-modal-head h3");
      if (h) retitleText(h, /^add/i.test(m.getAttribute("aria-label") || "") ? "" : "name");
    });
    // incoming-tribute source line: "LINGO SALARY · GUARANTEED"
    root.querySelectorAll(".is-tribute > small").forEach(el => {
      el.childNodes.forEach(n => {
        if (n.nodeType !== 3 || n.nodeValue.indexOf(" · ") < 0) return;
        const parts = n.nodeValue.split(" · ");
        n.nodeValue = [nameCase(parts[0])].concat(parts.slice(1).map(s => sentenceSegment(s, true))).join(" · ");
      });
    });
    return tpl.innerHTML;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return restyle(html); } catch (_e) { return html; }
  };

  // Header copy: the same words, set like the rest of the app.
  if (typeof pageHeader === "function") {
    const prevHeader = pageHeader;
    pageHeader = function(){
      let html = String(prevHeader.apply(this, arguments));
      if (html.indexOf("data-treasury-new") >= 0 && html.indexOf("RECOUNT THE HOARD") >= 0) {
        html = html.replace(/>RECOUNT THE HOARD</g, ">Recount the hoard<");
      }
      return html;
    };
  }

  /* ------------------------------------------------------------------ motion */
  // Life on the page: numbers count to their value, bars grow, new things announce themselves.
  // Only the look changes; the text always ends on exactly what the page rendered.
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (_e) { return false; } };
  const mo = { foldOpen: false, manage: false, here: false, vals: {}, widths: {}, band: null, count: null, slain: null };
  const BANDS = { BLOOD: 0, YELLOW: 1, GREEN: 2 };

  function parseNum(text){
    const m = String(text).trim().match(/^([^\d]*?)(\d[\d.,]*)(\D*)$/);
    if (!m) return null;
    const tok = m[2];
    let kind, value, dec = 0, group = false;
    if (/^\d{1,3}(\.\d{3})+$/.test(tok)) { kind = "dot"; value = parseInt(tok.replace(/\./g, ""), 10); }
    else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(tok) || /^\d+(\.\d+)?$/.test(tok)) { kind = "en"; value = parseFloat(tok.replace(/,/g, "")); dec = (tok.split(".")[1] || "").length; group = tok.indexOf(",") >= 0; }
    else return null;
    if (!isFinite(value)) return null;
    return { prefix: m[1], suffix: m[3], kind, value, dec, group };
  }
  function fmtNum(p, v){
    if (p.kind === "dot") return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    const parts = Math.abs(v).toFixed(p.dec).split(".");
    if (p.group || Math.abs(v) >= 1000) parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.join(".");
  }
  function countTo(el, p, from, finalText){
    const start = performance.now(), dur = 700, to = p.value;
    el.textContent = p.prefix + fmtNum(p, from) + p.suffix;
    (function step(now){
      if (!el.isConnected) return;
      const t = Math.min(1, (now - start) / dur);
      if (t >= 1) { el.textContent = finalText; return; }
      const e = 1 - Math.pow(1 - t, 3);
      el.textContent = p.prefix + fmtNum(p, from + (to - from) * e) + p.suffix;
      requestAnimationFrame(step);
    })(start);
  }
  const NUMBER_GROUPS = [
    ["hero", ".pn-wc-hero > strong"], ["rsum", ".pn-wc-reserve-summary > span b"], ["src", ".pn-wc-source strong"],
    ["fc", ".pn-wc-movement-grid .pn-treasury-card > strong"], ["qs", ".pn-tribute-command-strip strong"],
    ["sc", ".pn-tribute-summary-card strong"], ["sur", ".pn-wc-surplus-total strong"], ["al", ".pn-wc-allocation-card strong"]
  ];

  document.addEventListener("click", ev => {
    const open = ev.target.closest && ev.target.closest("[data-treasury-new]");
    if (open) mo.manage = open.hasAttribute("data-ws-manage");
    const sum = ev.target.closest && ev.target.closest(".ws-paid-fold > summary");
    if (sum) mo.foldOpen = !sum.parentElement.open;
  }, true);

  function afterRender(){
    const root = document.querySelector(W);
    if (!root) { mo.here = false; mo.vals = {}; mo.widths = {}; mo.band = null; mo.count = null; mo.slain = null; return; }
    const entering = !mo.here;
    mo.here = true;
    if (mo.manage) {
      mo.manage = false;
      if (typeof state !== "undefined" && state.treasuryDraft) {
        const sec = Array.from(root.querySelectorAll(".pn-treasury-edit-section")).find(x => /obligations/i.test((x.querySelector("h3") || {}).textContent || ""));
        if (sec) { try { sec.scrollIntoView({ block: "start" }); } catch (_e) { /* cosmetic */ } }
      }
    }
    const calm = reduced();
    if (entering && !calm) {
      root.setAttribute("data-ws-enter", "1");
      setTimeout(() => { try { root.removeAttribute("data-ws-enter"); } catch (_e) {} }, 1200);
    }

    // numbers: count up on first open, and from the old figure whenever it changes
    const next = {};
    NUMBER_GROUPS.forEach(([g, sel]) => {
      root.querySelectorAll(sel).forEach((el, i) => {
        const owner = el.closest("[data-wc-source]");
        const key = g + ":" + (owner ? owner.getAttribute("data-wc-source") : i);
        const text = el.textContent;
        const slain = g === "qs" && text.match(/^(\d+) \/ (\d+)$/);
        if (slain) {
          if (!entering && mo.slain !== null && mo.slain !== text && !calm) { el.classList.add("ws-tick"); }
          mo.slain = text;
          return;
        }
        const p = parseNum(text);
        if (!p) return;
        next[key] = p.value;
        if (calm) return;
        const prev = entering ? 0 : mo.vals[key];
        if (prev !== undefined && prev !== p.value) countTo(el, p, prev, text);
      });
    });
    mo.vals = next;

    // bars: grow from empty on first open, ease from the old width after a change
    [["gauge", ".pn-wc-gauge-progress"], ["quest", ".pn-tribute-progress > i"]]
      .concat(Array.from(root.querySelectorAll(".pn-tribute-group-progress > i > em")).map((_e, i) => ["grp" + i, ".pn-tribute-group-progress > i > em", i]))
      .forEach(([key, sel, idx]) => {
        const el = idx === undefined ? root.querySelector(sel) : root.querySelectorAll(sel)[idx];
        if (!el) return;
        const target = parseFloat(el.style.width);
        if (!isFinite(target)) return;
        const prev = entering ? 0 : mo.widths[key];
        mo.widths[key] = target;
        if (calm || prev === undefined || prev === target) return;
        el.style.transition = "none";
        el.style.width = prev + "%";
        void el.offsetWidth;
        el.style.transition = "width .8s cubic-bezier(.2,.7,.2,1)";
        el.style.width = target + "%";
      });

    // crossing a reserve gate
    const hero = root.querySelector(".pn-wc-hero");
    const band = hero && hero.getAttribute("data-wc-band");
    if (hero && band in BANDS) {
      if (mo.band && mo.band !== band && !entering && !calm) {
        const a = BANDS[mo.band], b = BANDS[band], lo = Math.min(a, b), hi = Math.max(a, b);
        const floor = lo === 0, target = hi === 2;
        hero.setAttribute("data-ws-crossed", floor && target ? "both" : floor ? "floor" : "target");
        setTimeout(() => { try { hero.removeAttribute("data-ws-crossed"); } catch (_e) {} }, 2000);
      }
      mo.band = band;
    }

    // a new movement lands in the ledger
    const head = root.querySelector(".pn-treasury-activity .panel-head > span");
    const n = head ? parseInt((head.textContent.match(/\d+/) || [])[0], 10) : 0;
    if (isFinite(n)) {
      if (mo.count !== null && n > mo.count && !entering && !calm) {
        const fresh = Math.min(n - mo.count, 3);
        Array.from(root.querySelectorAll(".pn-wc-ledger-row")).slice(0, fresh).forEach(r => r.classList.add("ws-new"));
      }
      mo.count = n;
    }
  }

  if (typeof render === "function" && !render.__pnWarChestMotion) {
    const prevAppRender = render;
    render = function(){
      const out = prevAppRender.apply(this, arguments);
      try { afterRender(); } catch (_e) { /* motion is cosmetic */ }
      return out;
    };
    render.__pnWarChestMotion = true;
  }
  route.__pnWarChestWorkspaceV1 = true;
})();

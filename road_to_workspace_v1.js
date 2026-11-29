"use strict";

/* ROAD TO workspace v1 — the savings-quest page in the same calm style as War Chest,
 * COMMAND, BLOODWORKS and PARTS VAULT.
 *
 * Final layer for the "roadto" route. Display only: no figures, handlers or data change
 * (data-roadto-* hooks stay exactly as rendered). It
 *  - drops the glow, sheen, gradient buttons, mono caps and shadow stacks,
 *  - keeps the purple as this page's accent, the ship marker and the travelling light on the progress bar,
 *  - sets labels, pills and buttons in sentence case (quest names keep the wording you typed),
 *  - adds a "next milestone" line, a one-click "Set a date" prompt and Enter-to-add-funds,
 *  - brings the bar, figures and milestones to life (all skipped for reduced motion).
 */
(function installRoadToWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "roadto");
  if (!route || route.__pnRoadToWorkspaceV1) return;

  const R = '.content.pn-rt-page[data-bw-rt]';
  const TOP = '.topbar:has(+ .content.pn-rt-page[data-bw-rt])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const style = document.createElement("style");
  style.id = "pn-road-to-workspace-v1";
  style.textContent = `
    ${R}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;
      --rt-acc:#a78bfa;--rt-acc-2:#7c5cf0;--rt-acc-soft:rgba(167,139,250,.14);
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${R}{display:flex!important;flex-direction:column;gap:16px;align-items:stretch}
    ${R}>*{flex:none;width:100%;max-width:1600px;margin:0 auto!important;box-sizing:border-box}
    ${R}>.pn-rt-dossier{max-width:1280px}
    ${R}>.pn-rt-back{width:fit-content;max-width:none;margin:0 auto 0 max(0px,calc((100% - 1280px) / 2))!important}
    ${R} *{font-family:${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;text-shadow:none!important}
    ${R} .pn-roadto-feat{animation:none!important}
    ${R} *::before,${R} *::after{content:none!important;display:none!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before,${TOP} h1:after{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}

    /* ---------- cards ---------- */
    ${R} .pn-rt-feature,${R} .pn-rt-dossier,${R} .pn-roadto-card,${R} .pn-roadto-new,${R} .pn-rt-empty{border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;
      box-shadow:none!important;clip-path:none!important;filter:none!important;overflow:visible}
    ${R} .pn-rt-dossier{margin:0 auto!important;overflow:hidden}
    ${R} .pn-roadto-card{transition:border-color .18s ease,transform .18s ease}
    ${R} .pn-roadto-card:hover{border-color:var(--ws-line-2)!important;transform:translateY(-1px)}
    ${R} .pn-roadto-card .panel-body{padding:18px 20px!important;background:none!important}
    ${R} .pn-roadto-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:16px;margin:0 auto!important}
    ${R} .pn-rt-list-head{display:flex;justify-content:space-between;margin:4px auto 0!important;padding:0 2px;font:500 14px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-list-head b{font-weight:600;color:var(--ws-dim)}
    ${R} .pn-rt-empty{padding:28px;text-align:center;font:400 14px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-empty .panel-body{background:none!important}

    /* primary quest card */
    ${R} .pn-rt-feature{position:relative;padding:22px 24px!important;cursor:pointer;transition:border-color .18s ease}
    ${R} .pn-rt-feature:hover{border-color:var(--ws-line-2)!important}
    ${R} .pn-rt-feature h2,${R} .pn-rt-hero h2{margin:4px 0 10px!important;font:600 26px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-rt-kicker{font:500 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-feature-copy>div,${R} .pn-rt-identity>div{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    ${R} .pn-rt-feature-figure b,${R} .pn-rt-percent strong{display:block;font:600 36px/1.1 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${R} .pn-rt-feature-figure span,${R} .pn-rt-percent span{font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-feature-end{font:400 13.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-feature-end span{font:500 14px/1.3 ${SANS}!important;color:var(--ws-dim)!important;font-variant-numeric:tabular-nums}

    /* dossier */
    ${R} .pn-rt-hero{min-height:0!important;padding:24px 28px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important;box-shadow:none!important}
    ${R} .pn-rt-scan{display:none!important}
    ${R} .pn-rt-finance{border-top:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important}
    ${R} .pn-rt-finance>div{padding:18px 28px!important;border-right:1px solid var(--ws-line)!important;background:none!important}
    ${R} .pn-rt-finance>div:last-child{border-right:0!important}
    ${R} .pn-rt-finance span,${R} .pn-rt-intel span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-finance b{display:block;margin-top:4px!important;font:600 24px/1.2 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${R} .pn-rt-finance .saved b{font-size:30px!important;color:#fff!important}
    ${R} .pn-rt-finance .remaining b{color:var(--rt-acc)!important}
    ${R} .pn-roadto-breakdown{display:block;margin-top:4px;font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}

    /* progress bar: slim track, solid fill, ship marker, travelling light */
    ${R} .pn-rt-route{padding:22px 28px 38px!important}
    ${R} .pn-rt-feature .pn-rt-route{padding:14px 16px 34px!important}
    ${R} .pn-roadto-card .pn-rt-route{padding:18px 22px 32px!important}
    ${R} .pn-rt-track{height:10px!important;border:0!important;border-radius:999px!important;background:rgba(255,255,255,.07)!important;box-shadow:none!important;overflow:visible}
    ${R} .pn-rt-track>i{left:0!important;top:0!important;bottom:0!important;width:var(--rt-pct);border-radius:999px!important;background:var(--rt-acc)!important;background-image:none!important;box-shadow:none!important;overflow:hidden;transition:width .6s cubic-bezier(.2,.7,.2,1)}
    ${R} .pn-rt-route.reached .pn-rt-track>i{background:var(--ws-ok)!important}
    ${R} .pn-rt-track>i::after{content:""!important;display:block!important;position:absolute;top:0;bottom:0;left:-30%;width:28%;transform:skewX(-17deg);pointer-events:none;opacity:0;
      background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.75),rgba(255,255,255,0));animation:rtLight 2.8s linear infinite}
    ${R} .pn-rt-marker{width:22px!important;height:22px!important;color:#ece6ff!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.55))!important;transform:translate(-50%,-72%)}
    ${R} .pn-rt-route.reached .pn-rt-marker{color:#dcffe8!important}
    ${R} .pn-rt-track>span em{display:block!important;width:2px!important;height:14px!important;border-radius:2px;background:rgba(255,255,255,.2)!important;box-shadow:none!important}
    ${R} .pn-rt-track>span.lit em{background:rgba(255,255,255,.45)!important}
    ${R} .pn-rt-track>span small{top:15px!important;font:400 12px/1 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-rt-track>span.lit small{color:var(--ws-dim)!important}
    ${R} .pn-rt-next{padding:0 28px 18px;margin-top:-14px;font:400 13.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-rt-next b{font-weight:600;color:var(--ws-dim)!important}
    ${R} .pn-rt-feature>.pn-rt-next{grid-column:1/-1;padding:0 16px 8px;margin-top:-18px}

    /* intelligence strip */
    ${R} .pn-rt-intel{border-top:1px solid var(--ws-line)!important;border-bottom:0!important;background:none!important}
    ${R} .pn-rt-intel>div{padding:14px 28px!important;border-right:1px solid var(--ws-line)!important;background:none!important}
    ${R} .pn-rt-intel>div:last-child{border-right:0!important}
    ${R} .pn-rt-intel b{display:block;margin-top:4px!important;font:600 15px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${R} .pn-rt-setdate{height:26px;padding:0 12px!important;border:1px solid var(--rt-acc)!important;border-radius:999px!important;background:var(--rt-acc-soft)!important;color:var(--rt-acc)!important;font:500 13px/1 ${SANS}!important;cursor:pointer;transition:background .15s ease}
    ${R} .pn-rt-setdate:hover{background:rgba(167,139,250,.24)!important}

    /* sections inside the dossier */
    ${R} .pn-rt-funding,${R} .pn-rt-acquire,${R} .pn-roadto-hist{border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.02)!important;box-shadow:none!important;padding:18px 20px!important}
    ${R} .pn-rt-acquire{border-color:rgba(62,207,126,.4)!important}
    ${R} .pn-rt-section-head span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-section-head h3{margin:2px 0 0!important;font:600 16px/1.25 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-rt-settings{border-top:1px solid var(--ws-line)!important;border-bottom:1px solid var(--ws-line)!important}
    ${R} .pn-rt-command{border-top:0!important}

    /* fields */
    ${R} input:not([type=checkbox]):not([type=radio]),${R} select{box-sizing:border-box;height:36px!important;min-width:0;padding:0 10px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;
      background:var(--ws-field)!important;color:var(--ws-text)!important;font:400 14px/1 ${SANS}!important;box-shadow:none!important;color-scheme:dark}
    ${R} input::placeholder{color:#6f6779!important;opacity:1}
    ${R} select{padding-right:6px!important}
    ${R} select option,${R} select optgroup{background:#181320!important;color:#f4f0f8!important}
    ${R} select option:checked,${R} select option:hover{background:#3a2f4b!important;color:#fff!important}
    ${R} input:not([type=checkbox]):focus-visible,${R} select:focus-visible{outline:2px solid var(--rt-acc)!important;outline-offset:1px;border-color:transparent!important}
    ${R} label,${R} .field>span,${R} .pn-rt-settings label,${R} .pn-rt-acquire label{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-vault-check{color:var(--ws-dim)!important}
    ${R} .pn-rt-vault-note{font:400 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}

    /* buttons */
    ${R} .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;padding:0 14px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:rgba(255,255,255,.04)!important;
      color:var(--ws-dim)!important;font:500 13px/1 ${SANS}!important;box-shadow:none!important;transform:none;clip-path:none!important;transition:background .15s ease,border-color .15s ease,color .15s ease}
    ${R} .btn:hover{background:rgba(255,255,255,.08)!important;border-color:rgba(255,255,255,.2)!important;color:var(--ws-text)!important;transform:none;box-shadow:none!important}
    ${R} .btn-sm{min-height:30px;padding:0 12px!important}
    ${R} .btn-primary{border-color:var(--rt-acc-2)!important;background:var(--rt-acc-2)!important;color:#fff!important;font-weight:600!important}
    ${R} .btn-primary:hover{background:#8d70f5!important;border-color:#a58bff!important;color:#fff!important}
    ${R} .btn-primary.is-purchase{border-color:#f2c94c!important;background:#f2c94c!important;color:#241a05!important}
    ${R} .btn-primary.is-purchase:hover{background:#f7d66e!important;border-color:#f7d66e!important;color:#241a05!important}
    ${R} .btn:focus-visible,${R} summary:focus-visible{outline:2px solid var(--rt-acc);outline-offset:2px}
    ${R} .pn-rt-presets{gap:8px}
    ${R} .pn-rt-presets span{font:400 13px/1 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-presets button{height:28px;padding:0 12px!important;border:1px solid var(--ws-line-2)!important;border-radius:999px!important;background:rgba(255,255,255,.03)!important;color:var(--ws-dim)!important;font:500 13px/1 ${SANS}!important;font-variant-numeric:tabular-nums;transition:background .15s ease,border-color .15s ease}
    ${R} .pn-rt-presets button:hover{background:var(--rt-acc-soft)!important;border-color:var(--rt-acc)!important;color:#fff!important}

    /* chips */
    ${R} .chip,${R} .pn-roadto-ref,${R} .pn-rt-primary{display:inline-flex;align-items:center;padding:3px 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;
      font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-dim)!important;box-shadow:none!important;clip-path:none!important}
    ${R} .chip-green,${R} .chip-green-outline{border-color:rgba(62,207,126,.4)!important;background:rgba(62,207,126,.09)!important;color:#3ecf7e!important}
    ${R} .pn-rt-primary{border-color:rgba(167,139,250,.45)!important;background:var(--rt-acc-soft)!important;color:var(--rt-acc)!important}
    ${R} .pn-cat-label{font:500 13px/1.3 ${SANS}!important}

    /* chronicle */
    ${R} .pn-roadto-hist{margin-bottom:22px}
    ${R} .pn-roadto-hist-row{display:grid;align-items:center;min-height:0!important;padding:10px 4px!important;border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:none!important;box-shadow:none!important;font-size:14px;transition:background .15s ease}
    ${R} .pn-roadto-hist-row:first-of-type{border-top:0!important}
    ${R} .pn-roadto-hist-row:hover{background:rgba(255,255,255,.02)!important}
    ${R} .pn-roadto-hist-row .add{font:600 14px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-ok)!important}
    ${R} .pn-roadto-hist-row .sub{font:600 14px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-bad)!important}
    ${R} .pn-roadto-hist-reason{font:400 14px/1.3 ${SANS}!important;font-style:normal!important;color:var(--ws-dim)!important}
    ${R} .pn-rt-running,${R} .pn-roadto-hist-row>span:last-child{font:400 12.5px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${R} .pn-rt-history-more summary,${R} .pn-rt-adjust summary,${R} .pn-rt-settings summary,${R} .pn-roadto-closed>summary,${R} .pn-roadto-new>summary{display:flex;align-items:center;gap:8px;list-style:none;cursor:pointer;font:500 13.5px/1.3 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} summary::-webkit-details-marker{display:none}
    ${R} .pn-rt-history-more summary::before,${R} .pn-rt-adjust summary::before,${R} .pn-rt-settings summary::before,${R} .pn-roadto-closed>summary::before{content:""!important;display:inline-block!important;width:6px;height:6px;border-right:1.5px solid var(--ws-mute);border-bottom:1.5px solid var(--ws-mute);transform:rotate(-45deg);transition:transform .18s ease}
    ${R} details[open]>summary::before{transform:rotate(45deg)}
    ${R} .pn-roadto-closed{margin-top:4px}

    /* new quest */
    ${R} .pn-roadto-new>summary{justify-content:space-between;padding:14px 20px;font:600 15px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-roadto-new>summary::after{content:"Open"!important;display:block!important;font:400 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${R} .pn-roadto-new[open]>summary::after{content:"Close"!important}
    ${R} .pn-roadto-form{padding:6px 20px 20px!important}
    ${R} .pn-roadto-frow .field span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}

    /* notice */
    ${R} .pn-roadto-notice{padding:10px 14px;border:1px solid rgba(229,72,77,.45);border-radius:8px;background:rgba(229,72,77,.1);font:400 14px/1.4 ${SANS}!important;color:#ff9a9a!important}
    ${R} .pn-roadto-notice.ok{border-color:rgba(62,207,126,.4);background:rgba(62,207,126,.09);color:#6fe0a3!important}
    ${R} .pn-roadto-closednote{padding:14px 28px;font:400 14px/1.4 ${SANS}!important;color:var(--ws-mute)!important}

    /* cards: type */
    ${R} .pn-roadto-card h3{margin:8px 0 6px!important;font:600 16px/1.3 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-roadto-funds{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-roadto-end{font:400 13px/1.3 ${SANS}!important}
    ${R} .pn-roadto-end b{font-weight:600;color:var(--ws-text)}
    ${R} .pn-roadto-card .pn-roadto-end span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}

    /* ---------- life ---------- */
    @keyframes rtLight{0%{left:-30%;opacity:0}8%{opacity:1}62%{opacity:1}92%{left:106%;opacity:0}100%{left:106%;opacity:0}}
    @keyframes rtGrow{from{width:var(--rt-from,0%)}}
    @keyframes rtShip{from{left:var(--rt-from,0%)}}
    @keyframes rtRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
    @keyframes rtPop{0%{transform:scale(1)}40%{transform:scale(1.9)}100%{transform:scale(1)}}
    ${R}.rt-enter>*{animation:rtRise .5s cubic-bezier(.2,.7,.2,1) both}
    ${R}.rt-enter>*:nth-child(2){animation-delay:.05s}
    ${R}.rt-enter>*:nth-child(3){animation-delay:.1s}
    ${R}.rt-enter>*:nth-child(4){animation-delay:.15s}
    ${R} .rt-slide .pn-rt-track>i{animation:rtGrow .9s cubic-bezier(.2,.7,.2,1) both}
    ${R} .rt-slide .pn-rt-marker{animation:rtShip .9s cubic-bezier(.2,.7,.2,1) both}
    ${R} .pn-rt-route.rt-slide .pn-rt-track>i{animation:rtGrow .9s cubic-bezier(.2,.7,.2,1) both}
    ${R} .pn-rt-route.rt-slide .pn-rt-marker{animation:rtShip .9s cubic-bezier(.2,.7,.2,1) both}
    ${R} .pn-rt-track>span.rt-crossed em{animation:rtPop .8s ease-out .5s both;background:var(--rt-acc)!important}
    ${R} .pn-rt-track>span.rt-crossed small{color:var(--rt-acc)!important}

    /* ---------- responsive (the page's own breakpoints keep their layout rules) ---------- */
    @media (max-width:980px){
      ${R} .pn-rt-intel>div{border-bottom:1px solid var(--ws-line)!important}
    }
    @media (max-width:680px){
      ${R}{padding-inline:12px!important}
      ${R} .pn-rt-hero{padding:20px!important}
      ${R} .pn-rt-finance>div{padding:16px 20px!important;border-right:0!important;border-bottom:1px solid var(--ws-line)!important}
      ${R} .pn-rt-intel>div{padding:12px 20px!important}
      ${R} .pn-rt-route{padding:20px 30px 36px!important}
      ${R} .pn-rt-next{padding:0 30px 16px}
      ${R} .pn-roadto-hist-row>span:nth-child(4){grid-column:2;grid-row:1}
      ${R} .pn-roadto-hist-row>span:nth-child(1){grid-column:1;grid-row:1}
      ${R} .pn-roadto-hist-row>span:nth-child(2){grid-column:1/-1;grid-row:2}
      ${R} .pn-roadto-hist-row>span:nth-child(3){grid-column:1/-1;grid-row:3}
      ${R} .pn-rt-feature{padding:18px!important}
      ${R} .pn-roadto-grid{grid-template-columns:minmax(0,1fr)}
      ${R} .pn-rt-feature h2,${R} .pn-rt-hero h2{font-size:22px!important}
    }
    @media (prefers-reduced-motion:reduce){
      ${R} *,${R} *::after{animation:none!important;transition:none!important}
      ${R} .pn-rt-track>i::after{opacity:0!important}
    }
  `;
  document.head.appendChild(style);

  /* ---------- sentence case ---------- */
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "HDD", "NVME", "RGB", "RSD", "EUR", "USD", "PC", "FX", "ID", "UI", "TV", "VPN"]);
  const MONTHS = new Set(["JAN","FEB","MAR","APR","MAY","JUN","JUL","AUG","SEP","SEPT","OCT","NOV","DEC","JANUARY","FEBRUARY","MARCH","APRIL","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER","NOVEMBER","DECEMBER"]);
  const titleWord = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  const stripKey = w => w.toUpperCase().replace(/[^A-Z]/g, "");

  function sentenceSegment(seg){
    const m = seg.match(/^(\s*[^A-Za-z0-9]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return seg;
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    if (!alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.,:]*$/.test(w) || /^\(?[A-Z]+\)?$/.test(w) || /^[0-9]/.test(w))) return seg;
    let first = !/^[0-9]/.test(body);
    const isCaps = w => w === w.toUpperCase();
    const res = words.map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      const key = stripKey(w);
      if (KEEP.has(key) && isCaps(w)) { first = false; return w.toUpperCase(); }
      if (MONTHS.has(key)) { first = false; return titleWord(w); }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  const sentence = text => String(text).split(" · ").map(sentenceSegment).join(" · ");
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
      const s = mode === "name" ? nameCase(n.nodeValue) : sentence(n.nodeValue);
      if (s !== n.nodeValue) n.nodeValue = s;
    });
  }
  const LABELS = [
    ".pn-rt-kicker", ".pn-rt-percent span", ".pn-rt-feature-figure span", ".pn-rt-feature-end span", ".pn-rt-finance span", ".pn-rt-finance b",
    ".pn-roadto-breakdown", ".pn-rt-intel span", ".pn-rt-intel b", ".pn-rt-track small", ".pn-rt-section-head span", ".pn-rt-section-head h3",
    ".pn-rt-presets span", "summary", ".btn", ".chip", ".pn-rt-primary", ".pn-roadto-ref:not(.for)", ".pn-rt-list-head span", ".pn-rt-running", ".pn-roadto-end span",
    ".pn-rt-settings label span", ".pn-rt-acquire label span", ".pn-rt-vault-check", ".pn-roadto-closednote", ".pn-roadto-frow .field span",
    ".pn-roadto-notice", ".pn-rt-empty .panel-body", ".pn-roadto-gap", ".pn-roadto-hist-row > span:last-child"
  ];
  const NAMES = [".pn-roadto-ref.for", ".pn-cat-label"];

  const NEXT_STEPS = [25, 50, 75, 100];

  function nextLine(goal){
    if (!goal || (goal.status !== "ACTIVE" && goal.status !== "PAUSED")) return "";
    try {
      if (roadToReached(goal)) return "";
      const pct = roadToPct(goal), target = Number(goal.target) || 0, saved = Number(goal.saved) || 0;
      const step = NEXT_STEPS.find(n => pct < n);
      if (!step || !(target > 0)) return "";
      const need = Math.max(0, Math.ceil(target * step / 100 - saved));
      const label = step === 100 ? "Target reached" : step + "%";
      return '<div class="pn-rt-next">Next milestone · <b>' + label + "</b> in <b>" + money(need, "RSD") + "</b></div>";
    } catch (_e) { return ""; }
  }

  function restyle(html){
    if (html.indexOf("pn-rt-page") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content.querySelector(".content.pn-rt-page");
    if (!root) return html;
    root.setAttribute("data-bw-rt", "1");

    // kicker: "Acquisition campaign // GPU" reads better with a dot
    root.querySelectorAll(".pn-rt-kicker").forEach(k => k.childNodes.forEach(n => { if (n.nodeType === 3) n.nodeValue = n.nodeValue.replace(/\s*\/\/\s*/g, " · "); }));

    // next milestone, under the bar of the primary quest and the open dossier
    const feat = root.querySelector(".pn-rt-feature[data-roadto-open-card]");
    if (feat) {
      const route = feat.querySelector(".pn-rt-route");
      const line = nextLine(roadToGoal(feat.getAttribute("data-roadto-open-card")));
      if (route && line) route.insertAdjacentHTML("afterend", line);
    }
    const dossier = root.querySelector(".pn-rt-dossier");
    if (dossier && typeof RoadToUI !== "undefined" && RoadToUI.focusId) {
      const route = dossier.querySelector(":scope > .pn-rt-route");
      const line = nextLine(roadToGoal(RoadToUI.focusId));
      if (route && line) route.insertAdjacentHTML("afterend", line);
    }

    // an unset target date becomes a one-click prompt
    root.querySelectorAll(".pn-rt-intel > div").forEach(cell => {
      const lab = cell.querySelector("span"), val = cell.querySelector("b");
      if (lab && val && /target date/i.test(lab.textContent) && /not set/i.test(val.textContent)) {
        val.innerHTML = '<button type="button" class="pn-rt-setdate" data-rt-setdate>Set a date</button>';
      }
    });

    root.querySelectorAll(LABELS.join(",")).forEach(el => retitleText(el));
    root.querySelectorAll(NAMES.join(",")).forEach(el => retitleText(el, "name"));
    root.querySelectorAll("input[placeholder]").forEach(i => {
      const p = i.getAttribute("placeholder");
      const s = sentence(p);
      if (s !== p) i.setAttribute("placeholder", s);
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
      if (html.indexOf("Strategic acquisition campaigns") >= 0) html = html.replace(/>ROAD TO</g, ">Road to<");
      return html;
    };
  }

  /* ---------- behaviour ---------- */
  document.addEventListener("click", ev => {
    const t = ev.target;
    if (!t || !t.closest) return;
    const setDate = t.closest("[data-rt-setdate]");
    if (setDate) {
      ev.preventDefault();
      ev.stopPropagation();
      const det = document.querySelector(R + " .pn-rt-settings");
      if (det) {
        det.open = true;
        const inp = det.querySelector("[data-roadto-deadline]");
        if (inp) {
          try { det.scrollIntoView({ block: "center" }); } catch (_e) { /* cosmetic */ }
          inp.focus();
          try { if (inp.showPicker) inp.showPicker(); } catch (_e) { /* needs a gesture in some browsers */ }
        }
      }
      return;
    }
    const arch = t.closest("[data-roadto-archive]");
    if (arch) setTimeout(() => { if (arch.dataset.armed === "1" && arch.isConnected) arch.textContent = "Confirm archive?"; }, 0);
  }, true);

  document.addEventListener("keydown", ev => {
    if (ev.key !== "Enter" || ev.isComposing) return;
    const t = ev.target;
    if (!t || !t.matches || !t.matches("[data-roadto-amt],[data-roadto-reason]")) return;
    const add = document.querySelector(R + " [data-roadto-add]");
    if (!add) return;
    ev.preventDefault();
    add.click();
  }, true);

  /* ---------- life ---------- */
  const reduced = () => { try { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (_e) { return false; } };
  const mo = { view: null, pct: {}, vals: {} };

  function parseNum(text){
    const m = String(text).trim().match(/^([^\d]*?)(\d[\d.,]*)(\D*)$/);
    if (!m) return null;
    const tok = m[2];
    let kind, value, dec = 0;
    if (/^\d{1,3}(\.\d{3})+$/.test(tok)) { kind = "dot"; value = parseInt(tok.replace(/\./g, ""), 10); }
    else if (/^\d+(\.\d+)?$/.test(tok)) { kind = "en"; value = parseFloat(tok); dec = (tok.split(".")[1] || "").length; }
    else return null;
    if (!isFinite(value)) return null;
    return { prefix: m[1], suffix: m[3], kind, value, dec };
  }
  function fmtNum(p, v){
    if (p.kind === "dot") return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return Math.abs(v).toFixed(p.dec);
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
  const NUMBERS = [".pn-rt-percent strong", ".pn-rt-feature-figure b", ".pn-rt-finance b"];

  function afterRender(){
    const root = document.querySelector(R);
    if (!root) { mo.view = null; mo.vals = {}; return; }
    const view = (typeof RoadToUI !== "undefined" && RoadToUI.focusId) ? RoadToUI.focusId : "list";
    const entering = mo.view !== view;
    mo.view = view;
    const calm = reduced();
    if (entering && !calm) {
      root.classList.add("rt-enter");
      setTimeout(() => { try { root.classList.remove("rt-enter"); } catch (_e) {} }, 1200);
    }

    // the bar slides from its old place (or from the start when the page opens); a milestone pops when crossed
    root.querySelectorAll(".pn-rt-route").forEach(rt => {
      const card = rt.closest("[data-roadto-open-card]");
      const id = card ? card.getAttribute("data-roadto-open-card") : view;
      const pct = parseFloat(String(rt.style.getPropertyValue("--rt-pct")).replace("%", ""));
      if (!isFinite(pct)) return;
      const prev = mo.pct[id];
      let from = null;
      if (entering) from = 0;
      else if (prev !== undefined && pct > prev) from = prev;
      if (from !== null && !calm && pct !== from) {
        rt.style.setProperty("--rt-from", from + "%");
        rt.classList.add("rt-slide");
        setTimeout(() => { try { rt.classList.remove("rt-slide"); } catch (_e) {} }, 1300);
        if (!entering && prev !== undefined) {
          const spans = rt.querySelectorAll(".pn-rt-track > span");
          NEXT_STEPS.forEach((n, i) => {
            if (prev < n && pct >= n && spans[i + 1]) {
              spans[i + 1].classList.add("rt-crossed");
              setTimeout(() => { try { spans[i + 1].classList.remove("rt-crossed"); } catch (_e) {} }, 2000);
            }
          });
        }
      }
      mo.pct[id] = pct;
    });

    // figures count up on open, and from the old figure whenever they change
    const next = {};
    NUMBERS.forEach((sel, g) => {
      root.querySelectorAll(sel).forEach((el, i) => {
        const key = view + ":" + g + ":" + i;
        const text = el.textContent;
        const p = parseNum(text);
        next[key] = p ? p.value : null;
        if (!p || calm) return;
        const had = mo.vals[key];
        const from = entering ? 0 : (had !== undefined && had !== null && had !== p.value ? had : null);
        if (from === null || from === p.value) return;
        if (fmtNum(p, p.value).length === 0) return;
        countTo(el, p, from, text);
      });
    });
    mo.vals = next;
  }

  if (typeof render === "function" && !render.__pnRoadToMotion) {
    const prevAppRender = render;
    render = function(){
      const out = prevAppRender.apply(this, arguments);
      try { afterRender(); } catch (_e) { /* motion is cosmetic */ }
      return out;
    };
    render.__pnRoadToMotion = true;
  }
  route.__pnRoadToWorkspaceV1 = true;
})();

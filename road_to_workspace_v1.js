"use strict";

/* ROAD TO — Goal overview and funding details. Reuse the original controls and route data. */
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
      --ws-text:#f4f0f8;--ws-mute:#b5a9bd;--ws-dim:#c9c1d2;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;
      --rt-acc:#ffad6f;--rt-acc-2:#ffac69;--rt-acc-soft:rgba(255,167,104,.14);
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:0!important;--inset:clamp(22px,2.2vw,36px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${R}{display:flex!important;flex-direction:column;gap:16px;align-items:stretch}
    ${R}>*{flex:none;width:100%;max-width:1600px;margin:0 auto!important;box-sizing:border-box}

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


    ${TOP}{flex:none!important;height:auto!important}
    ${TOP}>div:first-child{display:grid;grid-template-columns:auto auto;align-items:center;column-gap:12px}
    ${TOP}>div:first-child>svg{grid-row:1/3;box-sizing:content-box;padding:10px;border:1px solid #73452f;border-radius:12px;background:#302029;color:#ffb474}
    ${TOP} .sub{grid-column:2}
    ${TOP} .btn:is(.rt-new-btn,.pn-rt-back),${R} .pn-rt-feature-end button{
      height:38px;padding:0 17px!important;font:600 14px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;
      border-radius:9px!important;border:1px solid #ffc08d!important;box-shadow:none!important;clip-path:none!important;
      color:#241612!important;background:#ffac69!important;text-shadow:none!important}
    ${TOP} .btn.pn-rt-back{color:#ffd1ad!important;border-color:#724737!important;background:#2b1d23!important}
    ${TOP} .btn:is(.rt-new-btn,.pn-rt-back):hover,${R} .pn-rt-feature-end button:hover{color:#241612!important;background:#ffca96!important}
    ${TOP} .btn:focus-visible,${R} button:focus-visible{outline:2px solid #ffc592;outline-offset:3px}
    ${R} :is(.pn-rt-feature,.pn-rt-dossier,.pn-rt-empty){display:block!important;padding:0!important;overflow:hidden!important;border-color:#49303a!important;border-radius:18px!important}
    ${R} .pn-rt-feature{cursor:pointer;transition:border-color .2s}
    ${R} .pn-rt-feature:hover{border-color:#aa7050!important}
    ${R} .rt-scenery,${R} .pn-rt-empty .panel-body{
      box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:20px;
      min-height:clamp(236px,19vw,300px);padding:24px var(--inset)!important;text-align:left;
      --rt-dock:url("assets/road-to-leviathan.webp");
      --rt-shade:linear-gradient(90deg,#100c164d 26%,#100c1640 42%,transparent 62%);
      background:var(--rt-shade),var(--rt-dock) 75% center / cover no-repeat,#16121e!important}
    ${R} .pn-rt-scan{display:none}
    ${R} :is(.pn-rt-feature-copy,.pn-rt-identity,.pn-rt-empty .panel-body>*){max-width:57%;min-width:0}
    ${R} .pn-rt-kicker,${R} .pn-rt-section-head span{font:600 11px/1.4 ${SANS}!important;letter-spacing:.15em!important;text-transform:uppercase!important;color:#ffba80!important}
    ${R} :is(.rt-scenery,.pn-rt-empty) h2{margin:7px 0 12px!important;font:650 clamp(28px,2.6vw,44px)/1.12 ${SANS}!important;letter-spacing:-.035em!important;color:#fff8f3!important;overflow-wrap:anywhere}
    ${R} .pn-rt-empty .panel-body{gap:0}
    ${R} .pn-rt-empty p{margin:0;color:var(--ws-dim);font-size:15px}
    ${R} .pn-rt-feature-copy>div,${R} .pn-rt-identity>div{display:flex;flex-wrap:wrap;align-items:center;gap:7px}
    ${R} :is(.pn-rt-feature-figure,.pn-rt-percent){display:flex;align-items:baseline;gap:11px}
    ${R} :is(.pn-rt-feature-figure b,.pn-rt-percent strong){font:600 clamp(38px,3.8vw,62px)/1 ${SANS}!important;letter-spacing:-.05em!important;color:#ffb16e!important;font-variant-numeric:tabular-nums}
    ${R} :is(.pn-rt-feature-figure,.pn-rt-percent) span{font:500 15px/1 ${SANS}!important;color:#ebd9cf!important}
    ${R} .pn-rt-finance{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:#211924;border-block:1px solid var(--ws-line)!important}
    ${R} .pn-rt-finance>div{min-width:0;padding:18px var(--inset);overflow-wrap:anywhere;border-color:var(--ws-line)}
    ${R} :is(.pn-rt-finance,.pn-rt-intel) span{font:500 13px/1.4 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-rt-finance b{display:block;margin-top:4px;font:600 clamp(19px,1.72vw,28px)/1.2 ${SANS}!important;letter-spacing:-.022em!important;color:#f9f3f8!important;font-variant-numeric:tabular-nums}
    ${R} .pn-rt-finance .saved b{color:#79e4b1!important}
    ${R} .pn-rt-finance .remaining b{color:#ffbf87!important}
    ${R} .pn-rt-feature-end{padding:0 var(--inset) 20px;gap:12px;flex-wrap:wrap}
    ${R} .pn-rt-next{color:var(--ws-mute);font:400 14px/1.6 ${SANS}!important}
    ${R} .pn-rt-next b{color:var(--ws-text);font-weight:600}
    ${R} .pn-rt-next b:first-child{color:var(--rt-acc)}
    ${R} .pn-rt-dossier>.pn-rt-next{padding:0 var(--inset) 18px}

    ${R} .pn-roadto-breakdown{display:block;margin-top:4px;font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important}

    /* progress bar: slim track, solid fill, compass, travelling light */
    ${R} .pn-rt-route{padding:28px calc(var(--inset) + 10px) 44px!important}
    ${R} .pn-roadto-card .pn-rt-route{padding:23px 14px 42px!important}
    ${R} .pn-rt-track{height:7px!important;border:0!important;border-radius:999px!important;background:rgba(255,255,255,.07)!important;box-shadow:none!important;overflow:visible}
    ${R} .pn-rt-track>i{left:0!important;top:0!important;bottom:0!important;width:var(--rt-pct);border-radius:999px!important;background:linear-gradient(90deg,#e87a44,#ffc27c)!important;box-shadow:none!important;overflow:hidden;transition:width .6s cubic-bezier(.2,.7,.2,1)}
    ${R} .pn-rt-route.reached .pn-rt-track>i{background:var(--ws-ok)!important}
    ${R} .pn-rt-track>i::after{content:""!important;display:block!important;position:absolute;top:0;bottom:0;left:-30%;width:28%;transform:skewX(-17deg);pointer-events:none;opacity:0;
      background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.75),rgba(255,255,255,0));animation:rtLight 2.8s linear infinite}
    ${R} .pn-rt-marker{width:22px!important;height:22px!important;color:#ffd29b!important;filter:drop-shadow(0 1px 2px rgba(0,0,0,.55))!important;transform:translate(-50%,-50%)}
    ${R} .pn-rt-route.reached .pn-rt-marker{color:#dcffe8!important}
    ${R} .pn-rt-track>span em{display:block!important;width:2px!important;height:14px!important;border-radius:2px;background:rgba(255,255,255,.2)!important;box-shadow:none!important}
    ${R} .pn-rt-track>span.lit em{background:rgba(255,255,255,.45)!important}
    ${R} .pn-rt-track>span small{top:23px!important;font:400 12px/1 ${SANS}!important;color:var(--ws-mute)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-rt-track>span.lit small{color:var(--ws-dim)!important}

    ${R} .pn-rt-setdate{height:26px;padding:0 12px!important;border:1px solid var(--rt-acc)!important;border-radius:999px!important;background:var(--rt-acc-soft)!important;color:var(--rt-acc)!important;font:500 13px/1 ${SANS}!important;cursor:pointer;transition:background .15s ease}
    ${R} .pn-rt-setdate:hover{background:rgba(255,167,104,.24)!important}


    /* fields */
    ${R} input:not([type=checkbox]):not([type=radio]),${R} select{box-sizing:border-box;height:36px!important;min-width:0;padding:0 10px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;
      background:var(--ws-field)!important;color:var(--ws-text)!important;font:400 14px/1 ${SANS}!important;box-shadow:none!important;color-scheme:dark}
    ${R} input::placeholder{color:#a29aaf!important;opacity:1}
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
    ${R} .btn-primary{border-color:var(--rt-acc-2)!important;background:var(--rt-acc-2)!important;color:#281409!important;font-weight:600!important}
    ${R} .btn-primary:hover{background:#ffc38a!important;border-color:#ffc38a!important;color:#281409!important}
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
    ${R} .pn-rt-primary{border-color:rgba(255,167,104,.45)!important;background:var(--rt-acc-soft)!important;color:var(--rt-acc)!important}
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


    ${R} .pn-roadto-form{padding:6px 20px 20px!important}
    ${R} .pn-roadto-frow .field span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}

    /* notice */
    ${R} .pn-roadto-notice{padding:10px 14px;border:1px solid rgba(229,72,77,.45);border-radius:8px;background:rgba(229,72,77,.1);font:400 14px/1.4 ${SANS}!important;color:#ff9a9a!important}
    ${R} .pn-roadto-notice.ok{border-color:rgba(62,207,126,.4);background:rgba(62,207,126,.09);color:#6fe0a3!important}
    ${R} .pn-roadto-closednote{padding:14px 28px;font:400 14px/1.4 ${SANS}!important;color:var(--ws-mute)!important}


    /* Goal details */
    ${R} .pn-rt-intel{display:grid;grid-template-columns:none;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);background:#14101b;border-color:var(--ws-line)}
    ${R} .pn-rt-intel>div{min-width:0;overflow-wrap:anywhere;padding:18px var(--inset);border-color:var(--ws-line)}
    ${R} .pn-rt-intel svg{display:block;color:#ffaf78;margin-bottom:9px}
    ${R} .pn-rt-intel b{display:block;margin-top:4px;font:600 16px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${R} .rt-body{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:18px;padding:var(--inset);align-items:start}
    ${R} .rt-controls{display:grid;gap:14px;grid-template-columns:minmax(0,1fr)}
    ${R} :is(.pn-rt-funding,.pn-rt-acquire,.pn-roadto-hist,.pn-rt-settings){
      box-sizing:border-box;min-width:0;margin:0!important;padding:20px!important;border:1px solid var(--ws-line)!important;border-radius:13px!important;background:#1e1826!important;box-shadow:none!important}
    ${R} .pn-rt-dossier>.pn-roadto-hist{margin:0 var(--inset) var(--inset)!important}
    ${R} .pn-rt-section-head h3,${R} .pn-roadto-new h2{margin:5px 0 0;font:600 19px/1.25 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-rt-fund-form{display:grid;grid-template-columns:minmax(115px,1fr) 84px minmax(130px,1.3fr) auto;gap:8px}
    ${R} .pn-rt-presets,${R} .pn-rt-command,${R} .pn-rt-command>div,${R} .pn-rt-adjust>div,${R} .pn-rt-settings>div{display:flex;flex-wrap:wrap}
    ${R} .pn-rt-presets{align-items:center;margin:15px 0}
    ${R} .pn-rt-adjust{padding-top:14px;border-top:1px solid var(--ws-line)}
    ${R} .pn-rt-command{margin:0!important;border:0;padding:0;align-items:center}
    ${R} .pn-rt-acquire-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
    ${R} .pn-rt-settings label,${R} .pn-rt-acquire label,${R} .field{min-width:0;flex:1 1 145px}
    ${R} .pn-rt-acquire .pn-rt-vault-check{flex-direction:row;align-items:center}
    ${R} :is(.pn-rt-settings,.pn-rt-acquire,.field,.pn-rt-fund-form) :is(input:not([type=checkbox]),select){width:100%;max-width:100%}
    ${R} .pn-roadto-hist-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;gap:5px 10px;overflow-wrap:anywhere}
    ${R} .pn-roadto-hist-row>span{min-width:0;white-space:normal!important}
    ${R} .pn-roadto-hist-row>span:last-child{grid-area:1 / 2;text-align:right}
    ${R} .pn-roadto-hist-row>span:nth-child(2){grid-area:2 / 1}
    ${R} .pn-roadto-hist-row>span:nth-child(3){grid-area:2 / 2;text-align:right}
    ${R} .pn-roadto-new:not([open]),${R} .pn-roadto-new>summary{display:none!important}
    ${R} .pn-roadto-new h2{padding:14px 20px 8px}
    ${R} .pn-roadto-form .pn-roadto-frow{display:flex;flex-wrap:wrap;gap:12px}
    ${R} .pn-roadto-frow .field{flex:1 1 180px!important}

    /* Secondary and past goals */
    ${R} .pn-rt-list-head{display:flex;align-items:center;gap:10px;justify-content:flex-start;padding:8px 0 0;font:600 19px/1.2 ${SANS}!important;color:var(--ws-text)}
    ${R} .pn-rt-list-head b{font:500 13px/1 ${SANS}!important;color:var(--ws-dim);background:#292231;padding:5px 8px;border-radius:7px}
    ${R} .pn-roadto-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr))!important;gap:16px;margin:0 auto!important}
    ${R} .pn-roadto-card{min-width:0;cursor:pointer;--card-accent:#ffad6e;border-radius:14px!important;overflow:hidden;transition:border-color .18s ease,transform .18s ease}
    ${R} .pn-roadto-card:hover{border-color:var(--card-accent)!important;transform:translateY(-2px)}
    ${R} .pn-roadto-card .panel-body{display:flex;flex-direction:column;height:100%;box-sizing:border-box;padding:20px!important;background:radial-gradient(ellipse at top right,color-mix(in srgb,var(--card-accent) 10%,transparent),transparent 65%)!important}
    ${R} .pn-roadto-meta,${R} .pn-roadto-end{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    ${R} .pn-roadto-meta .pn-cat-label{margin-right:auto;color:color-mix(in srgb,var(--card-accent) 76%,white)!important}
    ${R} .pn-roadto-card h3{margin:14px 0 6px!important;font:600 20px/1.25 ${SANS}!important;color:var(--ws-text)!important;overflow-wrap:anywhere}
    ${R} .pn-roadto-funds,${R} .pn-roadto-end span{font:400 13.5px/1.4 ${SANS}!important;color:var(--ws-mute)!important;overflow-wrap:anywhere}
    ${R} .pn-roadto-funds{margin:0 0 auto!important;text-align:left!important}
    ${R} .pn-roadto-card:has(.reached) .pn-roadto-end b{color:#79e4b1!important}
    ${R} .pn-roadto-card .pn-roadto-end .funded{color:#79e4b1!important}
    ${R} .pn-roadto-card .pn-roadto-end{margin-top:6px!important}
    ${R} .pn-roadto-frow{min-width:0}
    ${R} .pn-roadto-frow>*{max-width:100%}
    ${R} .pn-roadto-end{padding-top:12px;border-top:1px solid var(--ws-line)}
    ${R} .pn-roadto-end b{font:600 18px/1.2 ${SANS}!important;color:var(--rt-acc)!important}
    ${R} .pn-roadto-end button{margin-left:auto}
    ${R} .pn-roadto-closed>summary{padding:14px 0}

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



    @media(max-width:1250px){
      ${R} .rt-body{grid-template-columns:minmax(0,1fr)}
      ${R} .pn-rt-intel{grid-auto-flow:row;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr))}
      ${R} .pn-rt-intel>div{padding:15px}
    }
    @media(min-width:601px) and (max-width:1150px){
      ${R} .rt-scenery,${R} .pn-rt-empty .panel-body{
        --rt-frame:clamp(172px,30vw - 80px,236px);
        --rt-shade:linear-gradient(90deg,#100c16cf 0%,#100c16a6 37%,transparent 71%);
        background:var(--rt-shade),
          linear-gradient(180deg,#16121e,transparent 15% 83%,#16121e) center / 100% var(--rt-frame) no-repeat,
          var(--rt-dock) 70% center / auto var(--rt-frame) no-repeat,#16121e!important}
    }
    @media(min-width:601px) and (max-width:760px){
      ${R} .rt-scenery,${R} .pn-rt-empty .panel-body{--rt-frame:29vw}
    }
    @media(max-width:990px){
      ${R} .pn-rt-fund-form{grid-template-columns:minmax(0,1fr) 100px}
      ${R} .pn-rt-fund-form button{padding:0 6px!important}
      ${R} .pn-rt-finance>div{padding:15px}
    }
    @media(max-width:760px){
      ${TOP}{padding:12px 14px!important;gap:8px}
      ${TOP} h1{font-size:20px!important}
      ${TOP} .btn:is(.rt-new-btn,.pn-rt-back){padding:0 12px!important;font-size:13px!important}
      ${R}{padding:14px 12px 80px!important;--inset:17px;gap:12px}
      ${R} .pn-rt-finance{grid-template-columns:minmax(0,1fr)!important;padding:6px var(--inset)}
      ${R} .pn-rt-finance>div{padding:10px 0;display:flex;align-items:center;flex-wrap:wrap;gap:4px 10px;justify-content:space-between;border:0}
      ${R} .pn-rt-finance>div+div{border-top:1px solid var(--ws-line)}
      ${R} .pn-rt-finance b{margin:0;font-size:18px!important}
      ${R} .pn-roadto-breakdown{flex-basis:100%}
      ${R} .pn-rt-intel{grid-template-columns:repeat(2,minmax(0,1fr))!important}
      ${R} .pn-rt-intel b{font-size:14px!important}
      ${R} :is(.pn-rt-funding,.pn-rt-acquire,.pn-roadto-hist,.pn-rt-settings){padding:14px!important}
      ${R} .rt-body{gap:14px;padding:12px}
      ${R} .pn-rt-feature-end{align-items:stretch;flex-direction:column}
      ${R} .pn-rt-feature-end button{width:100%}
      ${R} .pn-rt-presets button{padding:0 8px!important;min-height:34px}
      ${R} .pn-rt-presets span{width:100%}
      ${R} .pn-rt-presets{gap:6px}
      ${R} .btn{min-height:38px}
    }
    @media(max-width:600px){
      ${R} .rt-scenery,${R} .pn-rt-empty .panel-body{
        --rt-art-height:clamp(102px,35vw,160px);
        background:linear-gradient(180deg,transparent calc(var(--rt-art-height) * .62),#16121e var(--rt-art-height)),
          var(--rt-dock) 84% top / auto var(--rt-art-height) no-repeat,#16121e!important;
        gap:15px;padding:129px var(--inset) 18px!important;min-height:0}
      ${R} .pn-rt-empty .panel-body{gap:0}
      ${R} :is(.pn-rt-feature-copy,.pn-rt-identity,.pn-rt-empty .panel-body>*){max-width:100%}
      ${R} .pn-rt-feature-figure b,${R} .pn-rt-percent strong{font-size:34px!important}
      ${R} .pn-rt-route{padding:22px 28px 38px!important}
      ${R} .pn-roadto-card .panel-body{padding:16px!important}
      ${R} .pn-rt-acquire-grid{grid-template-columns:minmax(0,1fr)}
      ${R} .pn-rt-adjust>div>*{width:100%}
      ${R} .pn-rt-settings>div{flex-direction:column;align-items:stretch}
      ${R} .pn-rt-settings label{flex:auto}
      ${R} .pn-rt-next{font-size:13px!important}
    }
    @media(max-width:450px){
      ${TOP}>div:first-child>svg{display:none}
      ${TOP}>div:first-child{display:block}
      ${R} .pn-rt-fund-form [data-roadto-reason],${R} .pn-rt-fund-form button{grid-column:1/-1}
      ${R} .pn-rt-fund-form{grid-template-columns:minmax(0,1fr) 80px}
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
      return '<div class="pn-rt-next">Next milestone · <b>' + label + "</b> · <b>" + money(need, "RSD") + "</b> to go</div>";
    } catch (_e) { return ""; }
  }

  const artwork = {
    peak:'<path d="m2 20 7-13 4 8 3-5 6 10H2ZM9 7V2l6 2-6 2"/>',
    pace:'<path d="m2 12 5 0 3-8 4 16 3-8h5"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    date:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
    cover:'<path d="m12 2 8 3v6c0 6-8 11-8 11S4 17 4 11V5Zm-4 9 3 3 5-5"/>',
    goal:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    compass:'<circle cx="12" cy="12" r="10" fill="#241924"/><path d="m16.8 7.2-3.1 6.5-6.5 3.1 3.1-6.5Z" fill="currentColor"/>'
  };
  function glyph(name) {
    return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true">' + artwork[name] + '</svg>';
  }
  function setText(parent,selector,value) {
    const el = parent.querySelector(selector);
    if (el) el.textContent = value;
  }

  function composeRoad(top,root,feat,dossier) {
    const actions = top.querySelector(".topbar-actions");
    top.querySelector("h1").insertAdjacentHTML("beforebegin",glyph("peak"));
    const subtitle = top.querySelector(".sub");
    subtitle.textContent = dossier ? "Goal details" : "Hardware goals";
    const form = root.querySelector(".pn-roadto-new");
    if (form) {
      form.id = "rt-create";
      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "btn rt-new-btn";
      trigger.setAttribute("data-roadto-new-toggle","");
      trigger.setAttribute("aria-controls",form.id);
      trigger.setAttribute("aria-expanded",String(form.open));
      trigger.textContent = form.open ? "Close form" : "+ New goal";
      actions.append(trigger);
      form.querySelector("summary").hidden = true;
      setText(form,"[data-roadto-create]","Start goal");
      form.querySelector(".pn-roadto-form").insertAdjacentHTML("beforebegin","<h2>New hardware goal</h2>");
      if (feat) feat.before(form);
    }
    const back = root.querySelector(".pn-rt-back");
    if (back) { back.textContent = "← All goals"; actions.append(back); }
    const empty = root.querySelector(".pn-rt-empty .panel-body");
    if (empty) {
      empty.innerHTML = '<span class="pn-rt-kicker">Your first milestone</span><h2>Choose your next upgrade</h2><p>Set a price and track what you save toward it.</p>';
    }
    if (feat) {
      const goal = roadToGoal(feat.dataset.roadtoOpenCard);
      const copy = feat.querySelector(".pn-rt-feature-copy");
      const figure = feat.querySelector(".pn-rt-feature-figure");
      const end = feat.querySelector(".pn-rt-feature-end");
      const scene = document.createElement("header");
      scene.className = "rt-scenery";
      feat.prepend(scene);
      scene.append(copy,figure);
      setText(copy,".pn-rt-kicker","Primary goal  /  " + (ROAD_TO_CAT_LABEL[goal.category] || goal.category));
      setText(figure,"span","Secured");
      const metrics = document.createElement("div");
      metrics.className = "pn-rt-finance rt-overview";
      for (const [key,label,amount] of [["saved","Secured",goal.saved],["remaining","Remaining",roadToRemaining(goal)],["price","Target price",goal.target]]) {
        const cell = document.createElement("div");
        cell.className = key;
        cell.innerHTML = "<span>" + label + "</span><b>" + money(Math.max(0,Number(amount)||0),"RSD") + "</b>";
        metrics.append(cell);
      }
      scene.after(metrics);
      end.querySelector("span").remove();
      const next = feat.querySelector(".pn-rt-next");
      if (next) end.prepend(next);
      else end.insertAdjacentHTML("afterbegin",'<div class="pn-rt-next">' + (roadToReached(goal) ? "Goal fully funded" : "Funding progress") + '</div>');
      setText(end,"button","Open goal →");
    }
    if (dossier) {
      const goal = roadToGoal(RoadToUI.focusId);
      dossier.querySelector(".pn-rt-hero").classList.add("rt-scenery");
      setText(dossier,".pn-rt-kicker","Hardware goal  /  " + (ROAD_TO_CAT_LABEL[goal.category] || goal.category));
      setText(dossier,".pn-rt-funding .pn-rt-section-head h3","Add a contribution");
      setText(dossier,".pn-rt-funding .pn-rt-section-head span","Funding");
      setText(dossier,".pn-roadto-hist .pn-rt-section-head h3","Funding history");
      setText(dossier,".pn-roadto-hist .pn-rt-section-head span","Activity");
      setText(dossier,".pn-rt-adjust summary","Adjust balance");
      setText(dossier,".pn-rt-settings summary","Target price & date");
      setText(dossier,".pn-rt-presets span","Quick amounts");
      const intel = dossier.querySelector(".pn-rt-intel");
      intel.querySelectorAll(":scope > div").forEach((el,i) => {
        el.insertAdjacentHTML("afterbegin",glyph(["pace","clock","date","cover"][i] || "goal"));
      });
      const funding = dossier.querySelector(".pn-rt-funding");
      if (funding) {
        for (const [key,label] of [["amt","Contribution amount"],["fund-currency","Contribution currency"],["reason","Reason or source"],["remove-amt","Amount to remove"]]) {
          funding.querySelector("[data-roadto-"+key+"]")?.setAttribute("aria-label",label);
        }
        funding.querySelector("[data-roadto-reason]").placeholder = "Reason or source";
        const controls = document.createElement("div");
        controls.className = "rt-controls";
        funding.before(controls);
        for (const el of dossier.querySelectorAll(".pn-rt-funding,.pn-rt-settings,.pn-rt-command,.pn-rt-acquire")) controls.append(el);
        const body = document.createElement("div");
        body.className = "rt-body";
        controls.before(body);
        body.append(controls,dossier.querySelector(".pn-roadto-hist"));
      }
    }
    setText(root,".pn-rt-list-head span",feat ? "Other goals" : "Goals");
    const closed = root.querySelector(".pn-roadto-closed");
    if (closed) setText(closed,"summary","Past goals · " + closed.querySelectorAll(".pn-roadto-card").length);
    root.querySelectorAll(".pn-rt-track").forEach(track => {
      const percent = parseFloat(track.parentElement.style.getPropertyValue("--rt-pct"));
      track.setAttribute("role","progressbar");
      track.setAttribute("aria-label","Goal funding");
      track.setAttribute("aria-valuenow",String(Math.min(100,Math.max(0,percent || 0))));
      track.querySelector(".pn-rt-marker").innerHTML = glyph("compass");
      setText(track,"span:last-child small","100%");
      setText(track,"span:first-of-type small","0%");
    });
    root.querySelectorAll(".pn-roadto-card").forEach(card => {
      const goal = roadToGoal(card.dataset.roadtoOpenCard);
      if (goal && typeof CATEGORY_META !== "undefined" && CATEGORY_META[goal.category]) card.style.setProperty("--card-accent",CATEGORY_META[goal.category][0]);
      if (goal && roadToReached(goal) && (goal.status === "ACTIVE" || goal.status === "PAUSED")) {
        const caption = card.querySelector(".pn-roadto-end span");
        caption.textContent = "Fully funded";
        caption.classList.add("funded");
      }
      const button = card.querySelector("[data-roadto-open]");
      if (button) {button.textContent="Open →"; button.setAttribute("aria-label","Open " + goal.name);}
    });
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
    composeRoad(tpl.content.querySelector(".topbar"),root,feat,dossier);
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
  const NUMBERS = [".pn-rt-percent strong", ".pn-rt-feature-figure b", ".pn-rt-finance b:not(:has(button))"];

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

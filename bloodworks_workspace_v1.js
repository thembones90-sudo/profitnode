"use strict";

/* BLOODWORKS workspace v1 — the rig assembly editor as one calm, functional page.
 *
 * Final layer. It does not change any data, handler or field: it only
 *  - regroups the editor's existing sections into a parts column and a sticky summary column,
 *  - drops presentation-only pieces (bay numbers, crumb line, floating dock, dashed empty slots),
 *  - restyles everything with one small token set.
 * Every [data-rig-*] hook, id and event target is left exactly as the earlier layers render it.
 */
(function installBloodworksWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "rigbuild");
  if (!route || route.__pnBloodworksWorkspaceV1) return;

  const S = '.pn-rig-cmd.content[data-bw-ws][data-rig-view="editor"]';
  const TOP = '.pn-rig-cmd-top[data-rig-view="editor"]';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const style = document.createElement("style");
  style.id = "pn-bloodworks-workspace-v1";
  style.textContent = `
    ${S}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-accent-hi:#ff5f79;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff5252;
      --ws-r:8px;--ws-rf:6px;
      --ws-cols:128px 124px minmax(0,1fr) 112px 112px;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${S}[data-bw-actions="1"]{--ws-cols:128px 124px minmax(0,1fr) 112px 112px 96px}
    @media (min-width:1360px) and (max-width:1599px){
      ${S}{--ws-cols:112px 116px minmax(0,1fr) 100px 100px}
      ${S}[data-bw-actions="1"]{--ws-cols:112px 116px minmax(0,1fr) 100px 100px 88px}
    }
    @media (min-width:1101px){${S}[data-bw-actions="1"] .rig-slot-row{grid-template-areas:"label source part paid orig actions"!important}}

    /* ---------- header: name, state, three actions ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid var(--ws-line,rgba(255,255,255,.075))!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} .pn-bw-crumb{display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before{content:none!important;display:none!important}
    ${TOP} .sub{display:flex;align-items:center;gap:10px;margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;color:#9b92a6!important}
    ${TOP} .pn-bw-sim{padding:2px 8px;border:1px solid rgba(255,255,255,.12);border-radius:999px;background:none;color:#b7aec2;font:500 10px/1.4 ${SANS};letter-spacing:.08em}
    ${TOP} .pn-bw-sim:before{display:none!important}
    ${TOP} .topbar-actions{gap:8px!important}
    ${TOP} .topbar-actions .btn{min-height:36px!important;padding:0 16px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:6px!important;background:transparent!important;box-shadow:none!important;
      font:500 13px/1 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:#e9e3ef!important;transition:background .15s,border-color .15s}
    ${TOP} .topbar-actions .btn:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important}
    ${TOP} .topbar-actions .btn{clip-path:none!important;transform:none!important}
    ${TOP} .topbar-actions .btn-primary{border-color:var(--ws-accent,#ff2349)!important;background:#e11d3f!important;color:#fff!important;font-weight:600!important}
    ${TOP} .topbar-actions .btn-primary:hover{background:#f12a4c!important;border-color:#ff5f79!important}
    ${TOP} .topbar-actions .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    /* ---------- page grid ---------- */
    ${S} .bw-ws{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;max-width:1600px;margin:0 auto;align-items:start}
    ${S} .bw-ws-main{display:flex;flex-direction:column;min-width:0}
    ${S} .bw-ws-side{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;min-width:0;align-items:start}
    @media (min-width:1360px){
      ${S} .bw-ws{grid-template-columns:minmax(0,1fr) clamp(300px,23vw,372px);gap:20px}
      ${S} .bw-ws-side{display:flex;flex-direction:column;position:sticky;top:0;max-height:calc(100vh - 124px);overflow-y:auto;overflow-x:hidden;padding:1px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.18) transparent}
    }

    /* ---------- shared card ---------- */
    ${S} .bw-ws-main>.panel,${S} .bw-health,${S} .bw-ws-side>.pn-rig-budget,${S} .bw-ws-side>.pn-rig-results-primary,${S} .bw-ws-side>.pn-rig-secondary{
      position:relative;margin:0!important;border:1px solid var(--ws-line)!important;border-radius:var(--ws-r)!important;clip-path:none!important;overflow:visible;
      background:var(--ws-card)!important;box-shadow:none!important}
    ${S} .bw-ws-main>.panel:before,${S} .bw-ws-main>.panel:after,${S} .bw-ws-side>.pn-rig-budget:before,${S} .bw-ws-side>.pn-rig-budget:after,${S} .bw-ws-side>.pn-rig-results-primary:before,${S} .bw-ws-side>.pn-rig-results-primary:after{content:none!important;display:none!important}

    /* ---------- components panel ---------- */
    ${S} .bw-ws-main>.panel>.panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:0!important;padding:14px 18px 12px!important;border:0!important;background:none!important}
    ${S} .bw-ws-main>.panel>.panel-head h2{margin:0!important;font:600 15px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${S} .bw-ws-main>.panel>.panel-head h2:before{content:none!important;display:none!important}
    ${S} .pn-bw-bay-count{padding:0!important;border:0!important;background:none!important;font:400 12px/1 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;color:var(--ws-mute)!important;text-transform:none!important}
    ${S} .pn-bw-bay-count b{color:var(--ws-text);font-weight:600}
    ${S} .bw-ws-main>.panel>.panel-body{display:block!important;padding:0 0 6px!important;background:none!important}

    ${S} .rig-slot-columns{display:grid!important;grid-template-columns:var(--ws-cols)!important;column-gap:12px!important;align-items:end;padding:0 18px 8px!important;margin:0!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important;color:var(--ws-mute)!important}
    ${S} .rig-slot-columns>span{font:500 11px/1 ${SANS}!important;letter-spacing:.04em!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .rig-slot-columns>span{padding:0!important;margin:0!important}
    ${S} .rig-slot-columns>span.is-num,${S} .rig-slot-columns>span.is-act{text-align:right}
    ${S}:not([data-bw-actions="1"]) .rig-slot-columns>span.is-act{display:none}

    ${S} .rig-slot-row{display:grid!important;grid-template-columns:var(--ws-cols)!important;grid-template-areas:"label source part paid orig"!important;column-gap:12px!important;row-gap:6px;align-items:start;
      min-height:0!important;margin:0!important;padding:11px 18px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;border-radius:0;background:transparent!important;box-shadow:none!important;transform:none!important;clip-path:none!important}
    ${S} .rig-slot-row:after{content:none!important;display:none!important}
    ${S} .rig-slot-row:hover{background:rgba(255,255,255,.018)!important}
    ${S} .rig-slot-row:focus-within{background:rgba(255,255,255,.028)!important}
    ${S} .rig-slot-row:last-of-type{border-bottom-color:transparent!important}
    ${S} .rig-slot-label{min-height:36px!important;gap:8px!important;font:600 13px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .rig-slot-label:before,${S} .rig-slot-label:after{content:none!important;display:none!important}
    ${S} .rig-slot-price:before{content:none!important;display:none!important}
    ${S} .rig-slot-label .pn-bw-dot{position:static!important;transform:none!important;width:7px!important;height:7px!important;margin-left:2px;border-radius:50%!important;flex:0 0 auto}
    ${S} .rig-slot-control>select{height:36px!important;border-radius:var(--ws-rf)!important;color:var(--ws-dim)!important;font:400 13px ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .rig-slot-detail input[type=text],${S} .rig-slot-detail>select,${S} .rig-slot-detail .rig-catalog-fields select{height:36px;font:400 14px ${SANS}!important}
    ${S} .rig-component-rating{display:flex;align-items:center;gap:7px;min-height:21px;margin-top:5px;font:600 10px/1.2 var(--mono);letter-spacing:.035em}
    ${S} .rig-component-score{color:var(--ws-dim)}
    ${S} .rig-component-score b{color:#e9e2ed;font-size:11px}
    ${S} .rig-component-tier{padding:2px 6px;border:1px solid var(--tier-color,#51495b);border-radius:4px;background:var(--tier-wash,transparent);color:var(--tier-color,#b7aebf);font-weight:800;letter-spacing:.08em}
    ${S} .rig-component-unrated{color:var(--ws-mute);font-weight:500}
    ${S} .rig-slot-price input{height:36px!important;font:500 14px var(--mono)!important}
    ${S} .rig-slot-price.is-secondary input{color:var(--ws-mute)!important}
    ${S} .rig-slot-price{display:flex;align-items:center;justify-content:flex-end;min-height:36px;color:var(--ws-mute)}
    ${S} .rig-slot-price input{width:100%}
    ${S} .rig-slot-actions{padding:0!important;align-self:center}
    ${S} .rig-slot-actions .btn{border-radius:var(--ws-rf)!important;font:500 12px/1 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S}:not([data-bw-actions="1"]) .rig-slot-actions{display:none!important}

    ${S} .rig-empty-slot{display:flex;align-items:center;min-height:36px;padding:0 12px;border:1px solid var(--ws-line);border-radius:var(--ws-rf);background:rgba(255,255,255,.015);color:#7f768a;font:400 13px ${SANS};letter-spacing:0;word-spacing:normal;text-transform:none}
    ${S} .rig-add-storage{display:inline-flex;margin:10px 18px 4px!important;padding:0 2px!important;min-height:30px;border:0!important;border-radius:var(--ws-rf)!important;background:none!important;box-shadow:none!important;clip-path:none!important;transform:none!important;
      color:var(--ws-dim)!important;font:500 12px ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .rig-add-storage:hover{color:#fff!important;text-decoration:underline;text-underline-offset:3px}

    ${S} .rig-add-storage{display:inline-block!important}
    /* native select popups: dark list, readable options (every select in the editor, incl. storage/vault pickers) */
    ${S} select,${S} .pn-rig-alloc select{color-scheme:dark}
    ${S} select option,${S} select optgroup,.pn-rig-alloc select option{background-color:#1b1623!important;color:#f4eff7!important}
    ${S} select option:disabled{color:#8d8494!important}
    ${S} select option:checked,${S} select option:hover{background-color:#3a1a28!important;color:#fff!important}
    ${S} .rig-catalog-results{border:1px solid var(--ws-line-2)!important;border-radius:var(--ws-rf)!important;background:#1d1726!important;box-shadow:0 10px 28px rgba(0,0,0,.45)!important;overflow:hidden}
    ${S} .rig-catalog-option{min-height:38px;border:0!important;border-radius:0!important;background:transparent!important;color:var(--ws-text)!important;font:400 13px ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .rig-catalog-option:hover,${S} .rig-catalog-option:focus-visible,${S} .rig-catalog-option[aria-selected="true"]{background:rgba(255,255,255,.06)!important}
    ${S} .rig-option-name{font:400 13px ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .pn-rig-secondary>summary{display:flex}
    ${S} .pn-bw-ram-adv{max-width:none!important;margin-top:8px!important;border:1px solid var(--ws-line)!important;border-radius:var(--ws-rf);background:none!important}
    ${S} .pn-bw-ram-adv>summary{white-space:nowrap;min-height:32px!important;padding:6px 12px!important;color:var(--ws-dim)!important;font:500 12px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} .pn-bw-ram-adv>summary:before{color:var(--ws-mute)!important}
    ${S} .pn-bw-ram-adv>summary span{font:400 12px/1.2 ${SANS}!important;color:var(--ws-mute)!important}
    ${S} .ram-config-grid label>span{font:500 11px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .rig-catalog-meta,${S} .rig-catalog-help{font:400 12px/1.4 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .pn-meta-pill{font-family:${SANS}!important}
    @supports (appearance:base-select){
      ${S} select[data-rig-slot-mode]::picker-icon{content:""!important;width:6px;height:6px;margin-right:2px;border-right:1.5px solid #9b92a6;border-bottom:1.5px solid #9b92a6;transform:translateY(-2px) rotate(45deg);color:transparent;font-size:0;transition:none}
    }

    /* ---------- fields ---------- */
    ${S} input,${S} select,${S} textarea{border:1px solid var(--ws-line-2)!important;border-radius:var(--ws-rf)!important;background-color:var(--ws-field)!important;color:var(--ws-text);box-shadow:none}
    ${S} input:focus,${S} select:focus,${S} textarea:focus{border-color:var(--ws-accent-hi)!important;background-color:rgba(255,255,255,.05)!important;box-shadow:0 0 0 3px rgba(255,35,73,.18)!important;outline:0}
    ${S} .rig-slot-row input:focus,${S} .rig-slot-row select:focus{border-color:var(--ws-accent-hi)!important;box-shadow:0 0 0 3px rgba(255,35,73,.18)!important}
    ${S} input[readonly]{background-color:transparent!important;border-color:var(--ws-line)!important}
    ${S} .pn-meta-pill{border-radius:4px!important;font-family:${SANS}!important;letter-spacing:.02em!important;word-spacing:normal!important}

    /* ---------- analysis disclosures (rating / details / check) ---------- */
    ${S} .bw-health{margin-top:12px!important}
    ${S} .bw-health>.pn-shop-read,${S} .bw-health>.pn-rig-fold{margin:0!important;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important}
    ${S} .bw-health>.pn-rig-fold{border-top:1px solid var(--ws-line)!important}
    ${S} .bw-health>.pn-rig-fold:last-child>summary{border-radius:0 0 var(--ws-r) var(--ws-r)}
    ${S} .pn-rig-fold>summary{display:flex!important;align-items:center;gap:12px;min-height:46px!important;padding:0 18px!important;border:0!important;background:none!important;cursor:pointer;list-style:none}
    ${S} .pn-rig-fold>summary::-webkit-details-marker{display:none}
    ${S} .pn-rig-fold>summary b{font:600 13px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${S} .pn-rig-fold>summary span{font:400 11px/1.3 ${SANS}!important;letter-spacing:.05em!important;word-spacing:normal!important;text-transform:uppercase!important;color:var(--ws-mute)!important;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${S} .pn-rig-fold>summary i{margin-left:auto;font-size:0!important;width:14px;height:14px;display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto}
    ${S} .pn-rig-fold>summary i:after{content:"";width:7px;height:7px;border-right:1.5px solid var(--ws-mute);border-bottom:1.5px solid var(--ws-mute);transform:translateY(-2px) rotate(45deg);transition:transform .15s}
    ${S} .pn-rig-fold[open]>summary i:after{transform:translateY(2px) rotate(225deg)}
    ${S} .pn-rig-fold[open]>summary{border-bottom:1px solid var(--ws-line)!important}
    ${S} .pn-rig-fold>summary:focus-visible{outline:2px solid var(--ws-accent-hi);outline-offset:-2px;border-radius:var(--ws-r)}
    ${S} .pn-rig-fold[open]{border-color:var(--ws-line-2)!important}

    /* ---------- side: budget ---------- */
    ${S} .bw-ws-side>.pn-rig-budget{display:flex!important;flex-direction:column;gap:14px;padding:16px!important;border-left:1px solid var(--ws-line)!important;
      border-color:var(--ws-line)!important}
    ${S} .bw-ws-side>.pn-rig-budget.is-over{border-color:rgba(255,82,82,.38)!important}
    ${S} .bw-ws-side>*{align-self:stretch!important;width:auto!important;max-width:none!important;box-sizing:border-box}
    ${S} .pn-rig-budget{align-items:stretch!important;justify-items:stretch}
    ${S} .pn-rig-budget{gap:14px!important}
    ${S} .pn-rig-budget>*{margin:0!important;min-width:0;width:auto!important;max-width:none!important;align-self:stretch!important}
    ${S} .pn-rig-budget-main{order:1;display:flex!important;flex-direction:column;gap:8px}
    ${S} .pn-rig-budget-k,${S} .pn-rig-budget-mode>span,${S} .pn-rig-budget-stat>span{font:500 12px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .pn-rig-budget-entry{display:flex!important;gap:8px}
    ${S} .pn-rig-budget-entry input{flex:1 1 auto;min-width:0;height:44px!important;padding:0 12px!important;font:600 22px var(--mono)!important;letter-spacing:0!important}
    ${S} .pn-rig-budget-entry select{flex:0 0 84px;height:44px!important;font:500 13px ${SANS}!important}
    ${S} .pn-rig-budget-meter{order:2;display:flex!important;width:100%!important;position:relative;height:8px!important;border-radius:4px!important;overflow:visible!important;background:rgba(255,255,255,.08)!important;box-shadow:none!important}
    ${S} .pn-rig-budget-meter>i{flex:none;display:block!important;height:100%!important;border-radius:0!important;box-shadow:none!important}
    ${S} .pn-rig-budget-meter>.seg-owned{background:repeating-linear-gradient(135deg,#b591ef 0 4px,#785b9f 4px 7px)!important;border-radius:4px 0 0 4px!important}
    ${S} .pn-rig-budget-meter>.seg-planned{background:#57c8e7!important}
    ${S} .pn-rig-budget-legend{order:2;display:flex!important;flex-wrap:wrap;align-items:center;gap:5px 14px!important;margin-top:-8px!important;font:500 11px/1.3 ${SANS};color:var(--ws-mute)}
    ${S} .pn-rig-budget-legend:empty{display:none!important}
    ${S} .pn-rig-budget-legend>span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
    ${S} .pn-rig-budget-legend>span:before{content:"";width:8px;height:8px;border-radius:2px;flex:none}
    ${S} .pn-rig-budget-legend>.is-owned:before{background:#b591ef}
    ${S} .pn-rig-budget-legend>.is-planned:before{background:#57c8e7}
    ${S} .pn-rig-budget-legend>.is-tobuy:before{background:#ffc456}
    ${S} .pn-rig-budget-stat.is-tobuy>b{color:#ffc456}
    ${S} .pn-rig-budget-meter>b{top:-3px!important;bottom:-3px!important;height:auto!important;width:1px!important;background:rgba(255,255,255,.35)!important;box-shadow:none!important}
    ${S} .pn-rig-budget-stat{order:3;display:grid!important;grid-template-columns:1fr auto;align-items:baseline;gap:1px 12px;padding:0!important;border:0!important;background:none!important;clip-path:none!important}
    ${S} .pn-rig-budget-stat>b{grid-column:2;grid-row:1;font:600 16px/1.2 var(--mono)!important;letter-spacing:0!important;color:var(--ws-text);text-align:right;font-variant-numeric:tabular-nums}
    ${S} .pn-rig-budget-stat>small{grid-column:1;grid-row:2;font:400 11px/1.3 ${SANS}!important;letter-spacing:0!important;color:#756c80!important;text-transform:none!important}
    ${S} .pn-rig-budget-stat:before,${S} .pn-rig-budget-stat:after{content:none!important;display:none!important}
    ${S} .pn-rig-budget-stat.is-result>b{color:var(--budget-tone,var(--ws-text))}
    ${S} .pn-rig-budget-mode{order:6;display:flex!important;flex-direction:column;gap:6px}
    ${S} .pn-rig-budget-mode>span{display:flex;align-items:center;justify-content:space-between;gap:8px}
    ${S} .pn-rig-budget-mode select{height:36px!important;font:400 13px ${SANS}!important;text-transform:none!important;letter-spacing:0!important}
    ${S} .pn-rig-budget-mode>small{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    ${S} .pn-rig-budget-k,${S} .pn-rig-budget-stat>span,${S} .pn-rig-budget-mode>span,${S} .pn-shop-read-label{display:block!important;min-height:0!important;margin:0!important}
    ${S} .pn-rig-budget-chip{display:none!important;padding:2px 8px!important;border:1px solid currentColor!important;border-radius:999px!important;background:none!important;font:600 10px/1.4 ${SANS}!important;letter-spacing:.05em!important;word-spacing:normal!important;font-style:normal;text-transform:uppercase}
    ${S} .pn-rig-budget-foot{order:7;font:400 12px/1.45 ${SANS}!important;letter-spacing:0!important;color:var(--ws-mute)!important;text-align:left!important;text-transform:none!important}
    ${S} .pn-rig-budget-more{order:8;border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:none!important;padding:0!important;margin:0!important}
    ${S} .pn-rig-budget-more>summary{display:flex;align-items:center;gap:8px;min-height:36px;padding:8px 0 0!important;border:0!important;background:none!important;cursor:pointer;list-style:none}
    ${S} .pn-rig-budget-more>summary::-webkit-details-marker{display:none}
    ${S} .pn-rig-budget-more>summary:before{content:none!important}
    ${S} .pn-rig-budget-more>summary b{font:600 12px/1 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;color:var(--ws-dim)!important;text-transform:none!important}
    ${S} .pn-rig-budget-more>summary span{font:400 12px/1 ${SANS}!important;color:var(--ws-mute)!important;letter-spacing:0!important}
    ${S} .pn-rig-budget-more>summary:after{content:"";margin-left:auto;width:7px;height:7px;border-right:1.5px solid var(--ws-mute);border-bottom:1.5px solid var(--ws-mute);transform:translateY(-2px) rotate(45deg);transition:transform .15s}
    ${S} .pn-rig-budget-more[open]>summary:after{transform:translateY(2px) rotate(225deg)}
    ${S} .pn-rig-budget-rows{display:flex;flex-direction:column;gap:0;padding:6px 0 0!important}
    ${S} .pn-rig-budget-row{display:grid!important;grid-template-columns:44px minmax(0,1fr) auto;gap:1px 10px;align-items:baseline;padding:8px 0!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:none!important;clip-path:none!important}
    ${S} .pn-rig-budget-row:first-child{border-top:0!important}
    ${S} .pn-rig-budget-row>.k{font:600 11px ${SANS}!important;color:var(--ws-mute)!important;letter-spacing:.02em!important}
    ${S} .pn-rig-budget-row>.n{font:400 12px/1.3 ${SANS}!important;color:var(--ws-text)!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;letter-spacing:0!important}
    ${S} .pn-rig-budget-row>.t{grid-column:2;grid-row:2;font:400 10px/1.3 ${SANS}!important;color:#756c80!important;letter-spacing:.03em!important}
    ${S} .pn-rig-budget-row>.a{grid-column:3;grid-row:1;font:500 12px var(--mono)!important;color:var(--ws-text)!important;text-align:right}
    ${S} .pn-rig-budget-row>.p{grid-column:3;grid-row:2;font:400 10px var(--mono)!important;color:#756c80!important;text-align:right}

    /* ---------- side: pricing (the former eight tiles, as one list) ---------- */
    ${S} .bw-ws-side>.pn-rig-results-primary{order:2;display:flex!important;flex-direction:column;gap:0;padding:6px 16px 8px!important}
    ${S} .bw-side-title{order:-1;padding:10px 0 6px;font:600 13px/1.2 ${SANS};color:var(--ws-text)}
    ${S} .bw-ws-side .kpi-grid .kpi,${S} .bw-ws-side .pn-rig-results-primary .kpi{display:grid!important;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 12px;min-height:0!important;margin:0!important;padding:9px 0!important;
      border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;opacity:1!important}
    ${S} .bw-ws-side .kpi-grid .kpi:before,${S} .bw-ws-side .kpi-grid .kpi:after{content:none!important;display:none!important}
    ${S} .bw-ws-side .kpi .kpi-label{margin:0!important;font:500 12px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .bw-ws-side .kpi .kpi-value{margin:0!important;display:flex;align-items:center;justify-content:flex-end;gap:6px;font:600 15px/1.2 var(--mono)!important;letter-spacing:0!important;color:var(--ws-text);text-align:right;font-variant-numeric:tabular-nums}
    ${S} .bw-ws-side .kpi .kpi-value.pos{color:var(--ws-ok)}
    ${S} .bw-ws-side .kpi .kpi-value.neg{color:var(--ws-bad)}
    ${S} .bw-ws-side .kpi .kpi-sub{grid-column:1/-1;margin:0!important;font:400 11px/1.35 ${SANS}!important;letter-spacing:0!important;color:#756c80!important;text-transform:none!important}
    ${S} .bw-ws-side .kpi .score-row-bar{display:none!important}
    ${S} .pn-rig-results-primary [data-bw-kpi="profitnode-rig-performance"] .kpi-sub,${S} .pn-rig-results-primary [data-bw-kpi="profitnode-gear-tier"] .kpi-sub{display:none!important}
    ${S} .bw-ws-side .kpi .planner-kpi-input{width:128px!important;height:34px!important;padding:0 10px!important;text-align:right;font:500 14px var(--mono)!important}
    ${S} .bw-unit{flex:0 0 auto;min-width:26px;text-align:left;font:500 11px ${SANS};color:var(--ws-mute);letter-spacing:.03em}
    ${S} .pn-rig-results-primary>.kpi:first-of-type,${S} .pn-rig-results-primary>.bw-side-title+.kpi{border-top:0!important}
    ${S} .pn-rig-results-primary [data-bw-kpi="expected-sale-price"]{order:1}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt{order:2}
    ${S} .pn-rig-results-primary [data-bw-kpi="target-margin"]{order:3}
    ${S} .pn-rig-results-primary [data-bw-kpi="estimated-build-cost"]{order:4}
    ${S} .pn-rig-results-primary [data-bw-kpi="expected-profit"]{order:5}
    ${S} .pn-rig-results-primary [data-bw-kpi="roi"]{order:6}
    ${S} .pn-rig-results-primary [data-bw-kpi="margin"]{order:7}
    ${S} .pn-rig-results-primary [data-bw-kpi="profitnode-rig-performance"]{order:8}
    ${S} .pn-rig-results-primary [data-bw-kpi="profitnode-gear-tier"]{order:9}
    ${S} .pn-rig-results-primary [data-bw-kpi="expected-profit"] .kpi-value{font-size:20px!important}
    ${S} .pn-rig-results-primary[data-bw-sale="unset"] [data-bw-kpi="expected-profit"],
    ${S} .pn-rig-results-primary[data-bw-sale="unset"] [data-bw-kpi="roi"],
    ${S} .pn-rig-results-primary[data-bw-sale="unset"] [data-bw-kpi="margin"]{display:none!important}
    /* unset sale price: one quiet hint under the input, not a second tile */
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt{display:flex!important;flex-direction:column;align-items:flex-start;gap:2px;grid-column:auto;width:100%;margin:0!important;padding:0 0 10px!important;border:0!important;border-radius:0!important;background:none!important;
      box-shadow:none!important;clip-path:none!important;text-align:left;cursor:pointer;color:inherit}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt .kpi-label{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt .kpi-value{display:block!important;font:400 12px/1.4 ${SANS}!important;color:var(--ws-mute)!important;text-align:left;letter-spacing:0!important}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt .kpi-value b{color:var(--ws-accent-hi);font-weight:600}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt:hover .kpi-value{color:var(--ws-dim)!important}
    ${S} .pn-rig-results-primary .pn-bw-sale-prompt:focus-visible{outline:2px solid var(--ws-accent-hi);outline-offset:2px;border-radius:4px}

    /* ---------- side: shop read + secondary ---------- */
    ${S} .bw-health>.pn-shop-read{display:flex!important;flex-flow:row wrap;align-items:center;gap:4px 12px;padding:14px 18px!important}
    ${S} .bw-health>.pn-shop-read{--tone:#9b92a6}
    ${S} .bw-health>.pn-shop-read.is-pass,${S} .bw-health>.pn-shop-read.is-pos{--tone:var(--ws-ok)}
    ${S} .bw-health>.pn-shop-read.is-warning{--tone:var(--ws-warn)}
    ${S} .bw-health>.pn-shop-read.is-fail{--tone:var(--ws-bad)}
    ${S} .bw-health>.pn-shop-read>b:before{content:"";display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:50%;background:var(--tone);vertical-align:1px}
    ${S} .pn-shop-read>.pn-shop-read-label{width:auto!important;font:500 12px/1.2 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${S} .pn-shop-read>b{font:600 14px/1.25 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important}
    ${S} .pn-shop-read>span:not(.pn-shop-read-label){font:400 12px/1.45 ${SANS}!important;letter-spacing:0!important;color:var(--ws-mute)!important;text-transform:none!important}
    ${S} .bw-ws-side>.pn-rig-secondary{order:4;padding:0 16px!important}
    ${S} .pn-rig-secondary>summary{display:flex;align-items:center;min-height:44px;padding:0!important;border:0!important;background:none!important;cursor:pointer;list-style:none;font:600 13px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${S} .pn-rig-secondary>summary::-webkit-details-marker{display:none}
    ${S} .pn-rig-secondary>summary:before{content:none!important}
    ${S} .pn-rig-secondary>summary:after{content:"";margin-left:auto;width:7px;height:7px;border-right:1.5px solid var(--ws-mute);border-bottom:1.5px solid var(--ws-mute);transform:translateY(-2px) rotate(45deg);transition:transform .15s}
    ${S} .pn-rig-secondary[open]>summary:after{transform:translateY(2px) rotate(225deg)}
    ${S} .pn-rig-secondary>.kpi-grid{display:flex!important;flex-direction:column;gap:0;padding:0 0 8px!important;background:none!important;border:0!important}

    /* source text is stored upper-case; show it as sentence case without touching the data */
    ${S} .pn-rig-budget-k,${S} .pn-rig-budget-stat>span,${S} .pn-rig-budget-mode>span,${S} .pn-shop-read-label,${S} .pn-rig-fold>summary b,${S} .pn-rig-budget-more>summary b{text-transform:lowercase!important}
    ${S} .pn-rig-budget-k:first-letter,${S} .pn-rig-budget-stat>span:first-letter,${S} .pn-rig-budget-mode>span:first-letter,${S} .pn-shop-read-label:first-letter,${S} .pn-rig-fold>summary b:first-letter,${S} .pn-rig-budget-more>summary b:first-letter{text-transform:uppercase!important}
    ${S} .pn-rig-budget-chip,${S} .pn-bw-verdict{text-transform:uppercase!important}
    ${S} .pn-rig-fold>summary .pn-bw-score,${S} .pn-rig-fold>summary .pn-tier-text{text-transform:uppercase}
    ${S} .pn-shop-read-label{word-spacing:normal!important}

    /* ---------- v2 additions ---------- */
    /* quick-fill suggestion */
    ${S} [data-rig-slot-quickfill]{display:inline-flex;align-items:center;min-height:30px;margin-top:8px!important;padding:0 12px!important;border:1px solid var(--ws-line-2)!important;border-radius:var(--ws-rf)!important;background:rgba(255,255,255,.03)!important;
      box-shadow:none!important;clip-path:none!important;transform:none!important;color:var(--ws-dim)!important;font:500 12px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important}
    ${S} [data-rig-slot-quickfill]:hover,${S} [data-rig-slot-quickfill]:focus-visible{border-color:var(--ws-accent-hi)!important;color:#fff!important;outline:0}
    /* empty rows: no dead price cells; optional empties fold into one add row */
    ${S} .rig-slot-row[data-bw-empty] .rig-slot-price{visibility:hidden}
    ${S} .rig-slot-row[hidden]{display:none!important}
    ${S} .rig-add-storage[hidden]{display:none!important}
    /* quieter category colour, same hues */
    ${S} .rig-slot-label{filter:saturate(.74) brightness(.97)}
    /* budget conversion hint */
    ${S} .bw-conv{min-height:0;font:400 12px/1.3 ${SANS};color:var(--ws-mute);font-variant-numeric:tabular-nums}
    ${S} .bw-conv:empty{display:none}
    /* dead tiles stay out until they carry a value */
    ${S} .bw-hide,${S} .bw-ws-side .kpi-grid .kpi.bw-hide,${S} .bw-ws-side .pn-rig-results-primary .kpi.bw-hide{display:none!important}
    /* sale price hint can be applied */
    ${S} .pn-bw-sale-prompt[data-bw-apply-sale] .kpi-value u{color:var(--ws-accent-hi);text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1px}
    ${S} .pn-bw-sale-prompt[data-bw-apply-sale]:hover .kpi-value u{color:#fff}
    /* listing copy */
    ${S} .bw-listing{order:20;display:flex;align-items:center;gap:10px;padding:12px 0 6px;border-top:1px solid var(--ws-line)}
    ${S} .bw-listing-copy{flex:1 1 auto;min-height:36px;padding:0 14px;border:1px solid var(--ws-line-2);border-radius:var(--ws-rf);background:rgba(255,255,255,.04);color:var(--ws-text);font:500 13px ${SANS};cursor:pointer;transition:border-color .15s,background .15s}
    ${S} .bw-listing-copy:hover:not(:disabled){border-color:var(--ws-accent-hi);background:rgba(255,35,73,.08)}
    ${S} .bw-listing-copy:disabled{opacity:.45;cursor:not-allowed}
    ${S} .bw-listing-copy:focus-visible,${S} .bw-lang button:focus-visible{outline:2px solid var(--ws-accent-hi);outline-offset:2px}
    ${S} .bw-lang{display:inline-flex;border:1px solid var(--ws-line-2);border-radius:var(--ws-rf);overflow:hidden}
    ${S} .bw-lang button{min-width:36px;min-height:34px;padding:0 8px;border:0;background:none;color:var(--ws-mute);font:600 11px ${SANS};letter-spacing:.04em;cursor:pointer}
    ${S} .bw-lang button[aria-pressed="true"]{background:rgba(255,255,255,.1);color:#fff}
    /* save: quiet when nothing changed, loud (with a dot) when something did */
    ${TOP}[data-bw-dirty="0"] .topbar-actions .btn-primary[data-rig-save]{background:transparent!important;border-color:rgba(255,255,255,.14)!important;color:#e9e3ef!important;font-weight:500!important}
    ${TOP}[data-bw-dirty="0"] .topbar-actions .btn-primary[data-rig-save]:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important}
    ${TOP}[data-bw-dirty="1"] .topbar-actions .btn-primary[data-rig-save]:after{content:"";display:inline-block;width:6px;height:6px;margin-left:8px;border-radius:50%;background:#fff;vertical-align:middle}
    /* figures: tabular sans, no slashed zeros */
    ${S} .rig-slot-price input,${S} .pn-rig-budget-entry input,${S} .pn-rig-budget-stat>b,${S} .bw-ws-side .kpi .kpi-value,${S} .bw-ws-side .kpi .planner-kpi-input,${S} .pn-rig-budget-row>.a,${S} .pn-rig-budget-row>.p{font-family:${SANS}!important;font-variant-numeric:tabular-nums lining-nums!important}
    ${S} .pn-rig-budget-entry input,${S} .rig-slot-price input,${S} .bw-ws-side .kpi .planner-kpi-input{font-weight:500!important}
    ${S} .pn-rig-budget-entry input{font-size:24px!important;font-weight:600!important}
    ${S} .bw-ws-side .kpi .planner-kpi-input::placeholder{font-family:${SANS};opacity:.5}

    /* ---------- medium: label and source stack, part gets the width ---------- */
    @media (min-width:961px) and (max-width:1100px){
      ${S} .rig-slot-columns{display:none!important}
      ${S} .rig-slot-row{grid-template-columns:124px minmax(0,1fr) 104px 104px!important;grid-template-areas:"label part paid orig" "source part paid orig"!important;grid-template-rows:auto 1fr!important}
      ${S}[data-bw-actions="1"] .rig-slot-row{grid-template-columns:124px minmax(0,1fr) 104px 104px 88px!important;grid-template-areas:"label part paid orig actions" "source part paid orig actions"!important;grid-template-rows:auto 1fr!important}
      ${S} .rig-slot-label{min-height:36px!important}
      ${S} .rig-slot-price{display:block;padding-top:0!important}
      ${S} .rig-slot-price:before{content:"Paid";display:block!important;position:static!important;margin:0 0 4px;font:500 11px/1 ${SANS};letter-spacing:0;color:var(--ws-mute);text-transform:none;text-align:right}
      ${S} .rig-slot-price.is-secondary:before{content:"Original"}
      ${S} .rig-slot-price>*:not(input){display:block;text-align:right}
    }

    /* ---------- narrow: stacked rows ---------- */
    @media (max-width:960px){
      ${S} .rig-slot-columns{display:none!important}
      ${S} .rig-slot-row{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important;grid-template-areas:"label label" "source source" "part part" "paid orig" "actions actions"!important;row-gap:8px;padding:14px 16px!important}
      ${S} .rig-slot-label{min-height:0!important}
      ${S} .rig-slot-label .pn-bw-dot{margin-left:0}
      ${S} .rig-slot-price{display:block;padding-top:0!important}
      ${S} .rig-slot-price:before{content:"Paid";display:block!important;position:static!important;margin:0 0 4px;font:500 11px/1 ${SANS};letter-spacing:0;color:var(--ws-mute);text-transform:none}
      ${S} .rig-slot-price.is-secondary:before{content:"Original"}
      ${S} .rig-slot-price input{text-align:left!important}
      ${S} .rig-slot-actions{justify-content:flex-start}
      ${S} .bw-ws-main>.panel>.panel-head{padding:14px 16px 10px!important}
      ${S} .pn-rig-fold>summary{padding:0 16px!important}
    }
    @media (max-width:760px){
      ${TOP}{padding:12px 14px!important}
      ${TOP} h1{font-size:20px!important}
      ${S}{padding:14px 12px 36px!important}
      ${S} .bw-ws-side{grid-template-columns:minmax(0,1fr)}
    }
    @media (prefers-reduced-motion:reduce){${S} *{transition:none!important}}
  `;
  document.head.appendChild(style);

  const fmtCount = (n, total) => '<b>' + n + '</b> of ' + total + ' configured';
  const SIDE = ["pn-rig-budget", "pn-rig-results-primary", "pn-rig-secondary"];


  // ---- unsaved-changes cue
  const baseline = new WeakMap();
  const sig = d => { try { return JSON.stringify(d); } catch (_e) { return ""; } };
  function isDirty(){
    const d = state.rigDraft; if (!d) return false;
    if (!baseline.has(d)) baseline.set(d, sig(d));
    return sig(d) !== baseline.get(d);
  }
  function paintDirty(){
    const top = document.querySelector(TOP);
    const dirty = isDirty();
    if (top) top.setAttribute("data-bw-dirty", dirty ? "1" : "0");
    // "Saved." only describes the state at the moment of saving: drop it as soon as there is a new unsaved edit
    if (dirty && state.rigNotice && state.rigNotice.tone === "ok" && state.rigNotice.text === "Saved."){
      state.rigNotice = null;
      const n = document.querySelector(".pn-rig-notice"); if (n) n.remove();
    }
  }
  if (typeof saveRigDraft === "function" && !saveRigDraft.__pnBwDirty) {
    const baseSave = saveRigDraft;
    saveRigDraft = function(){
      const id = baseSave.apply(this, arguments);
      if (id && state.rigDraft) { baseline.set(state.rigDraft, sig(state.rigDraft)); paintDirty(); }
      return id;
    };
    saveRigDraft.__pnBwDirty = true;
  }

  // ---- currency hint
  function convText(rig){
    if (!rig || !(Number(rig.budget) > 0)) return "";
    try {
      return (rig.budgetCurrency || "RSD") === "EUR" ? "≈ " + money(rig.budget, "RSD") : "≈ " + money(rsdToEur(rig.budget), "EUR");
    } catch (_e) { return ""; }
  }

  // ---- listing text
  let listingLang = "en";
  try { if (localStorage.getItem("pn_bw_listing_lang") === "sr") listingLang = "sr"; } catch (_e) {}
  const LISTING = {
    en: {title:"Desktop PC", price:"Price", CPU:"CPU", GPU:"Graphics card", MOBO:"Motherboard", RAM:"RAM", STORAGE:"Storage", PSU:"Power supply", CASE:"Case", COOLER:"CPU cooler", ram:"RAM"},
    sr: {title:"Desktop računar", price:"Cena", CPU:"Procesor", GPU:"Grafička kartica", MOBO:"Matična ploča", RAM:"RAM memorija", STORAGE:"Disk", PSU:"Napajanje", CASE:"Kućište", COOLER:"Hladnjak", ram:"RAM"}
  };
  const LISTING_ORDER = ["CPU","GPU","MOBO","RAM","STORAGE","STORAGE2","STORAGE3","STORAGE4","STORAGE5","STORAGE6","STORAGE7","STORAGE8","PSU","CASE","COOLER"];
  function slotText(rig, k){
    try {
      const s = typeof rigSlotResolved === "function" ? rigSlotResolved(rig.slots[k], rig.currency || "RSD", k) : null;
      if (!s) return "";
      const t = String((rig.slots[k] && rig.slots[k].label) || s.label || "").trim();
      return /^\(select /i.test(t) ? "" : t;
    } catch (_e) { return ""; }
  }
  // The editor reads in EUR whatever the sidebar says (rig_eur_entry_v1.js); amounts are canonical RSD.
  function eurMoney(rsd){ const v = rsdToEur(Number(rsd) || 0), r = Math.round(v * 100) / 100; return "€" + r.toLocaleString("en-IE", {minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: 2}); }
  function listingLines(rig){
    if (!rig || !rig.slots) return [];
    return LISTING_ORDER.map(k => ({k, text: slotText(rig, k)})).filter(x => x.text);
  }
  globalThis.pnFlipListing = listingText;
  function listingText(rig, lang){
    const L = LISTING[lang] || LISTING.en, lines = listingLines(rig);
    if (!lines.length) return "";
    const by = k => (lines.find(x => x.k === k) || {}).text || "";
    const ramSlot = rig.slots.RAM, ramGb = ramSlot && ramSlot.ram && Number(ramSlot.ram.totalCapacity) > 0 ? Number(ramSlot.ram.totalCapacity) : (by("RAM").match(/(\d+)\s*GB/i) || [])[1];
    const head = [by("CPU"), by("GPU"), ramGb ? ramGb + "GB " + L.ram : ""].filter(Boolean).join(" / ");
    const out = [L.title + (head ? " – " + head : ""), ""];
    lines.forEach(x => out.push((x.k.startsWith("STORAGE") ? L.STORAGE : L[x.k]) + ": " + x.text));
    if (Number(rig.expectedSalePrice) > 0) { out.push(""); out.push(L.price + ": " + eurMoney(Number(rig.expectedSalePrice))); }
    return out.join("\n");
  }

  document.addEventListener("click", e => {
    const t = e.target; if (!t || !t.closest) return;
    const copy = t.closest("[data-bw-copy-listing]");
    if (copy) {
      const txt = listingText(state.rigDraft, listingLang);
      if (txt) { rigCopyText(txt); setRigNotice("ok", listingLang === "sr" ? "LISTING COPIED (SR)." : "LISTING COPIED (EN)."); }
      return;
    }
    const lang = t.closest("[data-bw-listing-lang]");
    if (lang) {
      listingLang = lang.getAttribute("data-bw-listing-lang") === "sr" ? "sr" : "en";
      try { localStorage.setItem("pn_bw_listing_lang", listingLang); } catch (_e) {}
      document.querySelectorAll("[data-bw-listing-lang]").forEach(b => b.setAttribute("aria-pressed", String(b.getAttribute("data-bw-listing-lang") === listingLang)));
      return;
    }
    const apply = t.closest("[data-bw-apply-sale]");
    if (apply && state.rigDraft) {
      const val = Number(apply.getAttribute("data-bw-apply-sale"));
      if (val > 0) { state.rigDraft.expectedSalePrice = val; render(); const inp = document.querySelector('[data-rig-field="expectedSalePrice"]'); if (inp && inp.focus) inp.focus(); }
    }
  });
  document.addEventListener("input", e => {
    setTimeout(() => {
      paintDirty();
      const c = document.querySelector("[data-bw-conv]");
      if (c && e.target && e.target.matches && e.target.matches("[data-rig-budget-input],[data-rig-budget-currency]")) c.textContent = convText(state.rigDraft);
    }, 0);
  }, true);
  document.addEventListener("change", () => setTimeout(() => { paintDirty(); const c = document.querySelector("[data-bw-conv]"); if (c) c.textContent = convText(state.rigDraft); }, 0), true);
  document.addEventListener("keydown", e => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || String(e.key).toLowerCase() !== "s") return;
    const btn = document.querySelector(TOP + " [data-rig-save]");
    if (btn) { e.preventDefault(); btn.click(); }
  });

  function restructure(html){
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const frag = tpl.content;
    const root = frag.querySelector('.pn-rig-cmd.content[data-rig-view="editor"]');
    if (!root) return html;

    const top = frag.querySelector('.pn-rig-cmd-top[data-rig-view="editor"]');
    if (top) { const crumb = top.querySelector(".pn-bw-crumb"); if (crumb) crumb.remove(); }

    root.setAttribute("data-bw-ws", "1");
    root.setAttribute("data-bw-actions", root.querySelector("[data-rig-copy-slot-to-family]") ? "1" : "0");

    // Presentation-only pieces that carried no behaviour of their own.
    root.querySelectorAll(".pn-bw-dock").forEach(n => n.remove());

    // Wording: the panel is a list of components, not "bays".
    const head = root.querySelector(".panel>.panel-head");
    if (head) {
      const h2 = head.querySelector("h2");
      if (h2) h2.textContent = "Components";
      if (h2 && globalThis.PN_GENESIS_DESK) h2.insertAdjacentHTML("afterend", '<button type="button" data-g-action="inspect" title="Check component coverage and installed BIOS">GENESIS</button>');
      const count = head.querySelector(".pn-bw-bay-count");
      if (count) {
        const m = (count.textContent || "").match(/(\d+)\s*\/\s*(\d+)/);
        if (m) count.innerHTML = fmtCount(m[1], m[2]);
      }
    }
    const cols = root.querySelectorAll(".rig-slot-columns>span");
    ["Component", "Source", "Part", "Paid", "Original", "Family"].forEach((t, i) => { if (cols[i]) cols[i].textContent = t; });

    root.querySelectorAll(".rig-add-storage").forEach(n => { if (/^\s*\+?\s*add storage drive\s*$/i.test(n.textContent)) n.textContent = "+ Add storage drive"; });

    // Quick-fill suggestion reads like the rest of the page.
    root.querySelectorAll("[data-rig-slot-quickfill]").forEach(b => { b.textContent = b.textContent.replace(/^\s*\+\s*USE\s+/, "+ Use "); });

    // Empty rows: every component of the build stays visible; only the dead price cells are dropped.
    root.querySelectorAll(".rig-slot-row").forEach(row => {
      if (row.querySelector(".rig-empty-slot")) row.setAttribute("data-bw-empty", "1");
    });

    // Tiles with nothing to say yet stay out of the way.
    ["profitnode-rig-performance", "profitnode-gear-tier"].forEach(k => {
      const el = root.querySelector('[data-bw-kpi="' + k + '"]'), v = el && el.querySelector(".kpi-value");
      if (v && /^[\s\u2014\u2013-]*$/.test(v.textContent)) el.classList.add("bw-hide");
    });

    // The sale-price hint can apply its own suggestion.
    const prompt = root.querySelector(".pn-bw-sale-prompt"), rig = state.rigDraft;
    if (prompt && rig) {
      let m = null; try { m = globalThis.PN_BUDGET ? PN_BUDGET.rigModel(rig) : null; } catch (_e) { m = null; }
      if (m && isFinite(m.suggested) && m.suggested > 0) {
        const price = Math.round(m.suggested / 100) * 100 || Math.round(m.suggested), pct = Math.round((Number(m.suggestedMarginPct) || 0) * 10) / 10;
        prompt.setAttribute("data-bw-apply-sale", String(price));
        const v = prompt.querySelector(".kpi-value");
        if (v) v.innerHTML = 'List at <b>' + escHtml(eurMoney(price)) + '</b> for about a ' + pct + '% margin · <u>Use this price</u>';
      }
    }

    // Budget in one currency, price in another: say what the budget is in the other one.
    const entry = root.querySelector(".pn-rig-budget-entry");
    if (entry && !root.querySelector("[data-bw-conv]")) {
      const c = document.createElement("div"); c.className = "bw-conv"; c.setAttribute("data-bw-conv", ""); c.textContent = convText(rig);
      entry.insertAdjacentElement("afterend", c);
    }

    // Listing text: copy button + language.
    const pricingCard = root.querySelector(".pn-rig-results-primary");
    if (pricingCard && rig && !pricingCard.querySelector(".bw-listing")) {
      const has = listingLines(rig).length > 0;
      const w = document.createElement("div"); w.className = "bw-listing";
      w.innerHTML = '<button type="button" class="bw-listing-copy" data-bw-copy-listing' + (has ? "" : " disabled") + '>Copy listing text</button>'
        + '<span class="bw-lang" role="group" aria-label="Listing language"><button type="button" data-bw-listing-lang="en" aria-pressed="' + (listingLang === "en") + '">EN</button><button type="button" data-bw-listing-lang="sr" aria-pressed="' + (listingLang === "sr") + '">SR</button></span>';
      pricingCard.appendChild(w);
    }

    // Save cue.
    if (top) {
      top.setAttribute("data-bw-dirty", isDirty() ? "1" : "0");
      const save = top.querySelector("[data-rig-save]"); if (save && !save.title) save.title = "Save (Ctrl+S)";
    }

    // Dashed "— CPU EMPTY —" placeholders become a plain statement.
    root.querySelectorAll(".rig-empty-slot").forEach(n => { n.textContent = "Not selected"; });

    root.querySelectorAll("[data-rig-budget-mode] option").forEach(o => { const t = o.textContent.trim(); if (t === t.toUpperCase()) o.textContent = t.charAt(0) + t.slice(1).toLowerCase(); });
    const sec = root.querySelector(".pn-rig-secondary>summary");
    if (sec && /^\s*secondary value details\s*$/i.test(sec.textContent)) sec.textContent = "Secondary value details";

    // Budget mode help stays available to assistive tech and as a tooltip, but stops taking up a paragraph.
    const modeSel = root.querySelector("[data-rig-budget-mode]"), modeHelp = root.querySelector("#pn-rig-budget-mode-help");
    if (modeSel && modeHelp && !modeSel.title) modeSel.title = modeHelp.textContent.trim();

    // Unit labels so the sale price is never ambiguous next to a budget in another currency.
    const cur = "EUR";
    const unit = (input, text) => {
      if (!input || !input.parentElement || input.parentElement.querySelector(".bw-unit")) return;
      const u = document.createElement("span"); u.className = "bw-unit"; u.setAttribute("aria-hidden", "true"); u.textContent = text;
      input.parentElement.appendChild(u);
    };
    unit(root.querySelector('[data-rig-field="expectedSalePrice"]'), cur);
    unit(root.querySelector('[data-rig-field="estimatedMarketValue"]'), cur);
    unit(root.querySelector('[data-rig-field="targetMarginPct"]'), "%");

    // Two columns: components + analysis on the left, budget and pricing on the right.
    const ws = document.createElement("div"); ws.className = "bw-ws";
    const main = document.createElement("div"); main.className = "bw-ws-main";
    const side = document.createElement("aside"); side.className = "bw-ws-side"; side.setAttribute("aria-label", "Budget and pricing");
    Array.from(root.children).forEach(child => {
      const isSide = SIDE.some(c => child.classList.contains(c));
      (isSide ? side : main).appendChild(child);
    });
    const pricing = side.querySelector(".pn-rig-results-primary");
    if (pricing && !pricing.querySelector(".bw-side-title")) {
      const t = document.createElement("div"); t.className = "bw-side-title"; t.textContent = "Pricing";
      pricing.insertBefore(t, pricing.firstChild);
    }
    const panel = main.querySelector(":scope>.panel"), shop = main.querySelector(":scope>.pn-shop-read");
    const folds = Array.from(main.querySelectorAll(":scope>.pn-rig-fold"));
    if (shop || folds.length) {
      const health = document.createElement("section"); health.className = "bw-health"; health.setAttribute("aria-label", "Build health");
      const label = shop && shop.querySelector(".pn-shop-read-label"); if (label) label.textContent = "Build health";
      if (shop) health.appendChild(shop);
      folds.forEach(f => health.appendChild(f));
      main.insertBefore(health, panel ? panel.nextSibling : main.firstChild);
    }
    ws.appendChild(main); ws.appendChild(side);
    root.appendChild(ws);
    return tpl.innerHTML;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return restructure(html); } catch (err) { if (typeof console !== "undefined") console.error("bloodworks workspace layout skipped:", err); return html; }
  };
  route.__pnBloodworksWorkspaceV1 = true;
})();

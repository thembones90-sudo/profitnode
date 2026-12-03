"use strict";

/* MAIL workspace v1 — the shipments page in the same calm style as the BLOODWORKS assembly workspace,
 * PARTS VAULT and the other workspace pages.
 *
 * Final layer for the "mail" route. Display only: no Store, parser, deadline, accounting or tracking
 * changes. Every button keeps its data-* hook. It
 *  - drops monospace and letter-spaced capitals; labels, pills and buttons in sentence case
 *    (descriptions, carriers and tracking numbers stay as written),
 *  - lays the summary out as five tiles with a status dot; a tile click uses the existing filter hook,
 *  - gives each card a state colour (incoming, outgoing, ready for pickup, delivered, problem) as a left
 *    edge and a faint wash, with the same circuit texture as the Rig Assembly components panel,
 *  - puts direction and status on the first line, the other flags under the title,
 *  - shows dates as a small timeline with urgency colours and a countdown ("in 2d 4h", "overdue 6h"),
 *    and the COD amount as one clear line,
 *  - adds a five-step progress bar (preparing, sent, in transit, ready, delivered; red on a problem)
 *    and an initials badge for the carrier,
 *  - under "All", groups the cards into Needs attention / On the way / Delivered (same order within).
 */
(function installMailWorkspaceV1(){
  if (typeof ROUTES === "undefined" || typeof document === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "mail");
  if (!route || route.__pnMailWorkspaceV1) return;

  const M = '.content[data-bw-mail]';
  const TOP = '.topbar[data-bw-mail-top]';
  const MOD = '.modal-backdrop[data-bw-mail-modal]';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";
  const circuit = (globalThis.PN_RIG_BACKDROP && PN_RIG_BACKDROP.circuit) || "none";

  const style = document.createElement("style");
  style.id = "pn-mail-workspace-v1";
  style.textContent = `
    ${M}{
      --ws-card:#181320;--ws-card-2:#1d1727;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-orange:#ff9a4d;--ws-bad:#ff6b6b;--ws-info:#5ac8f2;--ws-violet:#b57bff;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${M}>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}
    ${TOP} .pn-mail-head-actions{display:flex;gap:8px}
    ${TOP} .pn-mail-head-actions .btn{min-height:38px;padding:0 16px!important;border-radius:6px!important;clip-path:none!important;box-shadow:none!important;
      font:600 13px/1 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important}
    ${TOP} .pn-mail-head-actions .btn:not(.btn-primary){border:1px solid rgba(255,255,255,.14)!important;background:rgba(255,255,255,.03)!important;color:#c9c1d2!important}
    ${TOP} .pn-mail-head-actions .btn:not(.btn-primary):hover{background:rgba(255,255,255,.07)!important;color:#f4f0f8!important}
    ${TOP} .pn-mail-head-actions .btn-primary{border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important}
    ${TOP} .pn-mail-head-actions .btn-primary:hover{background:#f12a4c!important;border-color:#ff5f79!important}

    /* ---------- summary tiles ---------- */
    ${M} .pn-mail-summary{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px!important;margin:0 auto 18px!important;padding:0!important;border:0!important;background:none!important;overflow:visible!important}
    ${M} .pn-mail-summary-cell{position:relative;display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0!important;padding:14px 16px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;cursor:pointer;transition:border-color .15s ease,background-color .15s ease}
    ${M} .pn-mail-summary-cell:hover{border-color:var(--ws-line-2)!important;background:var(--ws-card-2)!important}
    ${M} .pn-mail-summary-cell.is-current{border-color:color-mix(in srgb,var(--dot) 45%,transparent)!important}
    ${M} .pn-mail-summary-cell span{display:flex;align-items:center;gap:8px;font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${M} .pn-mail-summary-cell span:before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:var(--dot)}
    ${M} .pn-mail-summary-cell b{font:600 24px/1.1 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${M} .pn-mail-summary-cell[data-bw-zero] b{color:#6f6779!important}
    ${M} .pn-mail-summary-cell[data-bw-zero] span:before{background:rgba(255,255,255,.18)}
    ${M} .pn-mail-summary-cell.is-problem:not([data-bw-zero]) b{color:var(--ws-bad)!important}

    /* ---------- filters + search ---------- */
    ${M} .pn-mail-controls{display:flex!important;align-items:center;justify-content:space-between;gap:10px;margin:0 auto 16px!important}
    ${M} .pn-mail-filters{display:inline-flex!important;gap:2px;padding:3px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important}
    ${M} .pn-mail-filter{min-height:32px;padding:0 13px!important;border:0!important;border-radius:6px!important;background:transparent!important;box-shadow:none!important;
      font:500 13px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important;cursor:pointer;transition:background-color .15s ease,color .15s ease}
    ${M} .pn-mail-filter:hover{background:rgba(255,255,255,.05)!important;color:var(--ws-text)!important}
    ${M} .pn-mail-filter.active{background:rgba(255,35,73,.14)!important;color:#ff8aa0!important;box-shadow:inset 0 0 0 1px rgba(255,35,73,.35)!important}
    ${M} .pn-mail-filter:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${M} .pn-mail-controls input[type=text]{width:min(340px,100%);min-height:38px;padding:0 12px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:var(--ws-field)!important;
      box-shadow:none!important;font:400 14px/1 ${SANS}!important;letter-spacing:0!important;color:var(--ws-text)!important}
    ${M} .pn-mail-controls input::placeholder{color:#7d7589;font-family:${SANS}}
    ${M} .pn-mail-controls input:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}

    /* ---------- cards ---------- */
    ${M} .pn-mail-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px!important;align-items:start}
    ${M} .panel{clip-path:none!important;box-shadow:none!important}
    ${M} .panel:before,${M} .panel:after{content:none!important;display:none!important}
    ${M} .pn-mail-card{--st:#9b92a6;position:relative;isolation:isolate;overflow:hidden;display:flex;flex-direction:column;padding:16px 18px 14px 20px!important;
      border:1px solid var(--ws-line)!important;border-radius:10px!important;background:var(--ws-card)!important;transition:border-color .15s ease}
    ${M} .pn-mail-card{transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease}
    ${M} .pn-mail-card:hover{border-color:var(--ws-line-2)!important;transform:translateY(-1px);box-shadow:0 10px 28px rgba(0,0,0,.35)!important}
    ${M} .pn-mail-card[data-bw-state="incoming"]{--st:var(--ws-info)}
    ${M} .pn-mail-card[data-bw-state="outgoing"]{--st:var(--ws-warn)}
    ${M} .pn-mail-card[data-bw-state="ready"]{--st:var(--ws-violet)}
    ${M} .pn-mail-card[data-bw-state="delivered"]{--st:var(--ws-ok)}
    ${M} .pn-mail-card[data-bw-state="problem"]{--st:var(--ws-bad)}
    ${M} .pn-mail-card:before{content:""!important;display:block!important;position:absolute;left:0;top:0;bottom:0;width:3px;z-index:1;background:var(--st);opacity:.85}
    ${M} .pn-mail-card:after{content:""!important;display:block!important;position:absolute;inset:0;z-index:-1;pointer-events:none;
      background:linear-gradient(90deg,color-mix(in srgb,var(--st) 9%,transparent) 0,color-mix(in srgb,var(--st) 3%,transparent) 22%,transparent 48%)}
    ${M} .pn-mail-card>.pn-mw-texture{position:absolute;inset:0;z-index:-1;pointer-events:none;background-image:${circuit};background-size:220px 220px;background-position:right -40px top -30px;opacity:.06;
      -webkit-mask-image:radial-gradient(ellipse 70% 55% at 100% 0,#000 0,transparent 75%);mask-image:radial-gradient(ellipse 70% 55% at 100% 0,#000 0,transparent 75%)}
    ${M} .pn-mail-card[data-bw-state="delivered"]{background:#161220!important}
    ${M} .pn-mail-card[data-bw-state="delivered"] .pn-mail-card-desc{color:var(--ws-dim)!important}

    ${M} .pn-mail-card-head{display:flex!important;align-items:center;gap:8px;margin:0 0 10px!important}
    ${M} .pn-mw-dir{display:inline-flex;align-items:center;gap:6px;font:600 12.5px/1 ${SANS};color:var(--ws-dim)}
    ${M} .pn-mw-dir svg{width:14px;height:14px;color:var(--st)}
    ${M} .pn-mail-card-head .chip.pn-mw-status{margin-left:auto}
    ${M} .pn-mail-card-desc{margin:0 0 6px!important;font:600 16px/1.35 ${SANS}!important;letter-spacing:0!important;color:var(--ws-text)!important;overflow-wrap:anywhere}
    ${M} .pn-mw-flags{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 12px}
    ${M} .pn-mw-flags:empty{display:none}

    ${M} .chip{display:inline-flex;align-items:center;gap:6px;padding:2px 9px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;
      clip-path:none!important;box-shadow:none!important;color:var(--ws-dim)!important;font:500 11.5px/1.5 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important;white-space:nowrap;text-shadow:none!important}
    ${M} .chip-green,${M} .chip-green-outline{border-color:rgba(62,207,126,.35)!important;background:rgba(62,207,126,.09)!important;color:#58d890!important}
    ${M} .chip-red,${M} .chip-red-outline{border-color:rgba(255,107,107,.4)!important;background:rgba(255,107,107,.09)!important;color:#ff8585!important}
    ${M} .chip-amber,${M} .chip-amber-outline{border-color:rgba(242,201,76,.35)!important;background:rgba(242,201,76,.08)!important;color:#f2c94c!important}
    ${M} .chip-blue,${M} .chip-blue-outline{border-color:rgba(90,200,242,.35)!important;background:rgba(90,200,242,.09)!important;color:#7fd6f6!important}
    ${M} .chip-muted{color:var(--ws-mute)!important}
    ${M} .chip.pn-mw-status{padding:3px 10px!important;border-color:color-mix(in srgb,var(--st) 40%,transparent)!important;background:color-mix(in srgb,var(--st) 12%,transparent)!important;color:color-mix(in srgb,var(--st) 82%,#fff)!important;font-weight:600!important}
    ${M} .chip.pn-mw-status:before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}
    ${M} .pn-mail-link-chip{cursor:pointer}

    /* progress */
    ${M} .pn-mw-steps{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:-2px 0 12px}
    ${M} .pn-mw-steps i{height:3px;border-radius:2px;background:rgba(255,255,255,.08)}
    ${M} .pn-mw-steps i.is-done{background:color-mix(in srgb,var(--st) 70%,transparent)}
    ${M} .pn-mw-steps i.is-now{background:var(--st);box-shadow:0 0 8px color-mix(in srgb,var(--st) 55%,transparent)}
    ${M} .pn-mw-steps.is-bad i.is-now{background:var(--ws-bad);box-shadow:0 0 8px rgba(255,107,107,.5)}
    ${M} .pn-mail-card[data-bw-state="delivered"] .pn-mw-steps i{background:rgba(62,207,126,.45);box-shadow:none}

    /* carrier badge */
    ${M} .pn-mw-carrier{display:inline-grid;place-items:center;flex:none;min-width:24px;height:24px;margin-right:8px;padding:0 5px;border-radius:6px;vertical-align:middle;
      background:hsl(var(--hue) 45% 22% / .7);border:1px solid hsl(var(--hue) 55% 55% / .35);color:hsl(var(--hue) 70% 80%);font:700 10.5px/1 ${SANS};font-style:normal;letter-spacing:.02em}
    ${M} .pn-mail-meta .pn-mail-card-row:first-child b{display:inline-flex;align-items:center}

    /* countdown */
    ${M} .pn-mw-count{margin-left:auto;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.05);font:500 11.5px/1.5 ${SANS};font-style:normal;font-variant-numeric:tabular-nums;color:var(--ws-mute);white-space:nowrap}
    ${M} .pn-mw-count[data-tone="warn"]{background:rgba(242,201,76,.1);color:var(--ws-warn)}
    ${M} .pn-mw-count[data-tone="bad"]{background:rgba(255,107,107,.12);color:#ff8585}
    ${M} .pn-mw-count[data-tone="ok"]{background:rgba(62,207,126,.1);color:#58d890}

    /* sections */
    ${M} .pn-mw-sections{display:flex;flex-direction:column;gap:22px}
    ${M} .pn-mw-section-head{display:flex;align-items:center;gap:10px;margin:0 0 10px}
    ${M} .pn-mw-section-head h3{margin:0;font:600 14px/1.2 ${SANS};letter-spacing:0;text-transform:none;color:var(--ws-dim)}
    ${M} .pn-mw-section-head span{padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.06);font:600 12px/1.5 ${SANS};font-variant-numeric:tabular-nums;color:var(--ws-mute)}
    ${M} .pn-mw-section-head:after{content:"";flex:1;height:1px;background:var(--ws-line)}
    ${M} .pn-mw-section[data-bw-group="attention"] .pn-mw-section-head h3{color:#ff8aa0}
    ${M} .pn-mw-section[data-bw-group="attention"] .pn-mw-section-head span{background:rgba(255,35,73,.14);color:#ff8aa0}
    ${M} .pn-mw-section[data-bw-group="done"] .pn-mail-card{opacity:.82}
    ${M} .pn-mw-section[data-bw-group="done"] .pn-mail-card:hover{opacity:1}

    /* facts */
    ${M} .pn-mail-meta{margin:0 0 10px!important;padding:2px 12px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:rgba(255,255,255,.022)!important}
    ${M} .pn-mail-card-row{display:flex!important;align-items:center;gap:10px;min-height:34px;padding:6px 0!important;border:0!important;border-top:1px solid var(--ws-line)!important;font:400 13.5px/1.35 ${SANS}!important}
    ${M} .pn-mail-meta .pn-mail-card-row:first-child{border-top:0!important}
    ${M} .pn-mail-card-row>span:first-child{flex:0 0 108px!important;width:108px!important;font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${M} .pn-mail-card-row b{font:500 13.5px/1.35 ${SANS}!important;color:var(--ws-text)!important;opacity:1!important}
    ${M} .pn-mail-track{flex-wrap:wrap}
    ${M} .pn-mail-track b.mono{flex:1;min-width:90px;font:500 13px/1.3 ui-monospace,'SFMono-Regular',Menlo,Consolas,monospace!important;letter-spacing:.02em!important;color:var(--ws-dim)!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${M} .pn-mail-card .btn{font-family:${SANS}!important;letter-spacing:.01em!important;text-transform:none!important;clip-path:none!important;border-radius:6px!important;box-shadow:none!important}
    ${M} .pn-mail-track .btn{min-height:26px;padding:0 9px!important;border:1px solid var(--ws-line-2)!important;background:transparent!important;font:500 12px/1 ${SANS}!important;color:var(--ws-dim)!important}
    ${M} .pn-mail-track .btn:hover{background:rgba(255,255,255,.06)!important;color:var(--ws-text)!important}
    ${M} .pn-mail-track .btn[data-mail-track]{border-color:rgba(255,35,73,.35)!important;color:#ff8aa0!important}
    ${M} .pn-mail-track .btn[data-mail-track]:hover{background:rgba(255,35,73,.1)!important}

    /* COD */
    ${M} .pn-mail-cod-row{display:flex!important;align-items:baseline;gap:10px;margin:0 0 12px!important;padding:11px 14px!important;border:1px solid color-mix(in srgb,var(--cod) 32%,transparent)!important;border-radius:8px!important;
      background:color-mix(in srgb,var(--cod) 8%,transparent)!important;--cod:var(--ws-warn)}
    ${M} .pn-mail-cod-row[data-bw-cod="collect"]{--cod:var(--ws-ok)}
    ${M} .pn-mail-cod-row span{font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:color-mix(in srgb,var(--cod) 75%,#fff)!important}
    ${M} .pn-mail-cod-row b{margin-left:auto;font:600 20px/1 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}

    /* timeline */
    ${M} .pn-mail-sub{position:relative;margin:0 0 4px!important;padding:2px 0 0 18px!important}
    ${M} .pn-mail-sub:before{content:"";position:absolute;left:4px;top:14px;bottom:14px;width:1px;background:var(--ws-line-2)}
    ${M} .pn-mail-sub .pn-mail-card-row{position:relative;min-height:30px;padding:4px 0!important;border:0!important;font-size:13px!important}
    ${M} .pn-mail-sub .pn-mail-card-row:before{content:"";position:absolute;left:-18px;top:50%;width:9px;height:9px;margin-top:-5px;border-radius:50%;background:#2a2234;border:1px solid rgba(255,255,255,.22);box-sizing:border-box}
    ${M} .pn-mail-sub .pn-mail-card-row[data-bw-fact]{display:none!important}
    ${M} .pn-mail-sub .pn-mail-card-row b{font:500 13px/1.3 ${SANS}!important;font-variant-numeric:tabular-nums;color:var(--ws-dim)!important}
    ${M} .pn-mail-deadline-row{border-left:0!important;padding-left:0!important}
    ${M} .pn-mail-action-deadline b{color:#8fd8f5!important}
    ${M} .pn-mail-action-deadline:before{background:var(--ws-info)!important;border-color:transparent!important}
    ${M} .pn-mail-action-deadline.is-overdue b,${M} .pn-mail-action-deadline.is-today b{color:#ff8585!important}
    ${M} .pn-mail-action-deadline.is-overdue:before,${M} .pn-mail-action-deadline.is-today:before{background:var(--ws-bad)!important}
    ${M} .pn-mail-action-deadline.is-under24 b{color:var(--ws-warn)!important}
    ${M} .pn-mail-action-deadline.is-under24:before{background:var(--ws-warn)!important}
    ${M} .pn-mail-pickup-deadline:before{background:var(--ws-violet)!important;border-color:transparent!important}
    ${M} .pn-mail-pickup-deadline b{color:#cfa8ff!important}
    ${M} .pn-mail-pickup-deadline.is-urgent span,${M} .pn-mail-pickup-deadline.is-urgent b{color:#ff8585!important;font-weight:600!important}
    ${M} .pn-mail-pickup-deadline.is-urgent:before{background:var(--ws-bad)!important;box-shadow:0 0 0 3px rgba(255,107,107,.18)}
    ${M} .pn-mail-pickup-deadline.is-soon b{color:var(--ws-warn)!important}
    ${M} .pn-mail-pickup-deadline.is-soon:before{background:var(--ws-warn)!important}
    ${M} .pn-mail-card-row[data-bw-done]:before{background:var(--ws-mute)!important;border-color:transparent!important}

    /* actions */
    ${M} .pn-mail-action-row{margin-top:6px;padding-top:8px!important;border-top:1px solid var(--ws-line)!important}
    ${M} .pn-mail-action-links{display:flex;flex-wrap:wrap;gap:6px}
    ${M} .pn-mail-action-links a.btn{min-height:28px;padding:0 10px!important;border:1px solid rgba(255,35,73,.35)!important;background:transparent!important;font:500 12.5px/1 ${SANS}!important;color:#ff8aa0!important}
    ${M} .pn-mail-card-foot{display:flex!important;align-items:center;gap:8px;margin-top:auto!important;padding-top:12px!important;border-top:1px solid var(--ws-line)!important}
    ${M} .pn-mail-card-foot .btn{min-height:32px;padding:0 13px!important;font:600 13px/1 ${SANS}!important}
    ${M} .pn-mail-card-foot .btn-primary{border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important}
    ${M} .pn-mail-card-foot .btn-primary:hover{background:#f12a4c!important}
    ${M} .pn-mail-card-foot .btn-ghost{border:1px solid transparent!important;background:transparent!important;color:var(--ws-dim)!important}
    ${M} .pn-mail-card-foot .btn-ghost:hover{background:rgba(255,255,255,.06)!important;color:var(--ws-text)!important}
    ${M} .pn-mail-card-foot .btn-danger{margin-left:auto;border:1px solid transparent!important;background:transparent!important;color:#a8606c!important;font-weight:500!important}
    ${M} .pn-mail-card-foot .btn-danger:hover{border-color:rgba(255,107,107,.4)!important;background:rgba(255,107,107,.08)!important;color:#ff8585!important}
    ${M} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    /* offer, empty state, miss log */
    ${M} .pn-mail-offer{display:flex;align-items:center;gap:12px;margin:0 auto 16px!important;padding:12px 16px!important;border:1px solid rgba(62,207,126,.35)!important;border-radius:8px!important;background:rgba(62,207,126,.07)!important;font:400 14px/1.4 ${SANS}!important;color:var(--ws-text)!important}
    ${M} .pn-mail-offer-actions{margin-left:auto;display:flex;gap:8px}
    ${M} .pn-mail-offer .btn{border-radius:6px!important;clip-path:none!important;font:600 12.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important}
    ${M} .hint{font:400 14px/1.5 ${SANS}!important;color:var(--ws-mute)!important}
    ${M}>.panel{border:1px solid var(--ws-line)!important;border-radius:10px!important;background:var(--ws-card)!important}
    ${M} .pn-mail-miss-log{margin-top:18px!important;font-family:${SANS}!important}
    ${M} .pn-mail-miss-log summary{font:500 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important;cursor:pointer}

    /* ---------- add / edit / paste dialogs ---------- */
    ${MOD} .modal{border:1px solid rgba(255,255,255,.1)!important;border-radius:12px!important;background:#181320!important;clip-path:none!important;box-shadow:0 24px 60px rgba(0,0,0,.55)!important;font-family:${SANS}!important}
    ${MOD} .modal:before,${MOD} .modal:after{content:none!important;display:none!important}
    ${MOD} .modal-head{border-bottom:1px solid rgba(255,255,255,.075)!important;background:none!important}
    ${MOD} .modal-head h2,${MOD} .modal-head h3{font:600 18px/1.2 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${MOD} .field>span,${MOD} label>span{font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}
    ${MOD} input,${MOD} select,${MOD} textarea{border:1px solid rgba(255,255,255,.12)!important;border-radius:6px!important;background-color:rgba(255,255,255,.035)!important;box-shadow:none!important;
      font:400 14px/1.35 ${SANS}!important;letter-spacing:0!important;color:#f4f0f8!important;color-scheme:dark}
    ${MOD} select option{background:#1b1623;color:#f4f0f8}
    ${MOD} input:focus-visible,${MOD} select:focus-visible,${MOD} textarea:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${MOD} .modal-foot{border-top:1px solid rgba(255,255,255,.075)!important;background:none!important}
    ${MOD} .btn{border-radius:6px!important;clip-path:none!important;box-shadow:none!important;font:600 13px/1 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important}
    ${MOD} .btn-primary{border:1px solid #ff2349!important;background:#e11d3f!important;color:#fff!important}
    ${MOD} .btn-primary:hover{background:#f12a4c!important}
    ${MOD} .chip{border-radius:999px!important;clip-path:none!important;font:500 11.5px/1.5 ${SANS}!important;letter-spacing:.01em!important;text-transform:none!important}
    ${MOD} .modal-close{border:1px solid transparent!important;border-radius:6px!important;background:transparent!important;box-shadow:none!important;color:#9b92a6!important}
    ${MOD} .modal-close:hover{background:rgba(255,255,255,.06)!important;color:#f4f0f8!important}
    ${MOD} .modal-close:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${MOD} details summary{font:500 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important}

    @media (max-width:1100px){${M} .pn-mail-summary{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media (max-width:760px){${M}{padding-inline:12px!important}${M} .pn-mail-summary{grid-template-columns:repeat(2,minmax(0,1fr))}
      ${M} .pn-mail-controls{flex-direction:column;align-items:stretch}${M} .pn-mail-filters{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none}${M} .pn-mail-filter{flex:1 0 auto}
      ${M} .pn-mail-controls input[type=text]{width:100%}${M} .pn-mail-grid{grid-template-columns:1fr}}
    @media (prefers-reduced-motion:reduce){${M} *{transition:none!important}}
  `;
  document.head.appendChild(style);

  // ---- sentence case for shouting labels; descriptions, carriers and tracking numbers are not touched
  const KEEP = new Set(["COD", "RSD", "EUR", "USD", "PC", "GPU", "CPU", "PSU", "RAM", "SSD", "JSON", "SMS", "ID"]);
  function sentence(text){
    const m = String(text).match(/^(\s*[^A-Za-z0-9+]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return text;
    if (body === body.toLowerCase()) return lead + body.charAt(0).toUpperCase() + body.slice(1) + tail;
    if (body !== body.toUpperCase()) return text;
    let first = true;
    const res = body.split(/(\s+)/).map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      if (KEEP.has(w.replace(/[^A-Za-z]/g, "").toUpperCase())) { first = false; return w; }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  function retitle(el){
    if (!el) return;
    el.childNodes.forEach(n => { if (n.nodeType === 3 && n.nodeValue.trim()) { const s = sentence(n.nodeValue); if (s !== n.nodeValue) n.nodeValue = s; } });
  }
  const ARROW_IN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v13"/><path d="m6 12 6 6 6-6"/><path d="M5 21h14"/></svg>';
  const ARROW_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V7"/><path d="m6 12 6-6 6 6"/><path d="M5 3h14"/></svg>';
  const DONE = new Set(["delivered", "returned", "lost"]);
  const STEPS = ["Preparing", "Sent", "In transit", "Ready for pickup", "Delivered"];
  const STEP_OF = {preparing: 0, sent: 1, in_transit: 2, ready_for_pickup: 3, delivered: 4, delayed: 2, returned: 2, lost: 2};
  const parse = v => (typeof mailDeadlineParse === "function" ? mailDeadlineParse(v) : null);
  function span(ms){
    const mins = Math.max(1, Math.round(Math.abs(ms) / 60000)), h = Math.floor(mins / 60), d = Math.floor(h / 24);
    return d >= 1 ? d + "d " + (h % 24) + "h" : h >= 1 ? h + "h" : mins + "m";
  }
  function countdown(value, kind){
    const dl = parse(value);
    if (!dl) return null;
    const ms = dl - Date.now();
    if (kind === "from") return ms <= 0 ? {text: "available now", tone: "ok"} : {text: "in " + span(ms), tone: ""};
    return ms < 0 ? {text: "overdue " + span(ms), tone: "bad"} : {text: "in " + span(ms), tone: ms < 864e5 ? "warn" : ""};
  }
  function carrierInitials(name){
    const words = String(name || "").replace(/[\/|].*$/, "").trim().split(/\s+/).filter(w => /[A-Za-zÀ-ž]/.test(w));
    if (!words.length) return "";
    if (/^[A-Z]{2,4}$/.test(words[0])) return words[0].slice(0, 3);
    return (words[0][0] + (words[1] ? words[1][0] : (words[0][1] || ""))).toUpperCase();
  }
  function hue(name){ let h = 0; for (const c of String(name || "")) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  function bucket(m){
    if (!m) return "way";
    if (!mailIsActive(m)) return "done";
    if (mailIsProblem(m) || m.status === "ready_for_pickup") return "attention";
    const p = typeof mailPickupUrgency === "function" ? mailPickupUrgency(m).level : "none";
    const a = typeof mailActionDeadlineUrgency === "function" ? mailActionDeadlineUrgency(m).level : "none";
    return ["overdue", "today", "tomorrow"].includes(p) || ["overdue", "today", "under24"].includes(a) ? "attention" : "way";
  }

  function stateOf(m){
    if (!m) return "";
    if (typeof mailIsProblem === "function" && mailIsProblem(m)) return "problem";
    if (m.status === "delivered") return "delivered";
    if (m.status === "ready_for_pickup") return "ready";
    return m.direction === "outgoing" ? "outgoing" : "incoming";
  }

  function card(el){
    const idBtn = el.querySelector("[data-mail-edit]");
    const rec = idBtn && typeof Store !== "undefined" ? Store.get("mail", idBtn.getAttribute("data-mail-edit")) : null;
    const st = stateOf(rec);
    if (st) el.setAttribute("data-bw-state", st);
    const tex = el.ownerDocument.createElement("span");
    tex.className = "pn-mw-texture"; tex.setAttribute("aria-hidden", "true");
    el.insertBefore(tex, el.firstChild);

    // first line: direction + status; the remaining flags go under the title
    const head = el.querySelector(".pn-mail-card-head"), desc = el.querySelector(".pn-mail-card-desc");
    if (head){
      const chips = Array.from(head.querySelectorAll(":scope > .chip"));
      const dirChip = chips[0], statusChip = chips[1];
      const flags = el.ownerDocument.createElement("div");
      flags.className = "pn-mw-flags";
      chips.slice(2).forEach(c => { retitle(c); flags.appendChild(c); });
      if (dirChip){
        const out = rec ? rec.direction === "outgoing" : /OUTGOING/i.test(dirChip.textContent);
        const dir = el.ownerDocument.createElement("span");
        dir.className = "pn-mw-dir";
        dir.innerHTML = (out ? ARROW_OUT : ARROW_IN) + (out ? "Outgoing" : "Incoming");
        dirChip.replaceWith(dir);
      }
      if (statusChip){ statusChip.classList.add("pn-mw-status"); retitle(statusChip); }
      if (desc) desc.after(flags);
    }

    // five-step progress
    if (rec && head){
      const at = STEP_OF[rec.status] != null ? STEP_OF[rec.status] : 0, bad = typeof mailIsProblem === "function" && mailIsProblem(rec);
      const bar = el.ownerDocument.createElement("div");
      bar.className = "pn-mw-steps" + (bad ? " is-bad" : "");
      bar.setAttribute("title", (bad ? sentence(String(rec.status).replace(/_/g, " ")) + " · stopped at " : "") + STEPS[at]);
      bar.innerHTML = STEPS.map((n, i) => '<i class="' + (i < at || (i === at && rec.status === "delivered") ? "is-done" : i === at ? "is-now" : "") + '"></i>').join("");
      head.after(bar);
    }

    // carrier initials badge
    const carrierRow = el.querySelector(".pn-mail-meta .pn-mail-card-row b");
    if (carrierRow && rec && rec.carrier){
      const ini = carrierInitials(rec.carrier);
      if (ini){
        const badge = el.ownerDocument.createElement("i");
        badge.className = "pn-mw-carrier"; badge.textContent = ini; badge.setAttribute("aria-hidden", "true");
        badge.style.setProperty("--hue", hue(rec.carrier));
        carrierRow.prepend(badge);
      }
    }

    // countdowns on the deadline rows of an active shipment
    if (rec && !DONE.has(rec.status)){
      const add = (sel, value, kind) => {
        const row = el.querySelector(sel), c = countdown(value, kind);
        if (!row || !c) return;
        const em = el.ownerDocument.createElement("em");
        em.className = "pn-mw-count"; em.textContent = c.text;
        if (c.tone) em.setAttribute("data-tone", c.tone);
        (row.querySelector("b") || row).after(em);
      };
      add(".pn-mail-action-deadline", rec.deadlineAt, "due");
      add(".pn-mail-pickup-deadline", rec.pickupDeadline, "due");
      if (rec.pickupAvailableFrom) el.querySelectorAll(".pn-mail-deadline-row").forEach(r => {
        const l = r.querySelector("span");
        if (l && /^PICKUP FROM$/i.test(l.textContent.trim())) r.classList.add("pn-mw-from");
      });
      add(".pn-mw-from", rec.pickupAvailableFrom, "from");
    }

    // facts block gets the shipping cost; the timeline keeps only dates
    const meta = el.querySelector(".pn-mail-meta"), sub = el.querySelector(".pn-mail-sub");
    if (sub) sub.querySelectorAll(":scope > .pn-mail-card-row").forEach(r => {
      const label = r.querySelector("span");
      if (label && /^SHIPPING$/i.test(label.textContent.trim()) && meta){
        const copy = r.cloneNode(true);
        meta.appendChild(copy);
        r.setAttribute("data-bw-fact", "1");
      }
      if (rec && DONE.has(rec.status) && !r.classList.contains("pn-mail-deadline-row")) r.setAttribute("data-bw-done", "1");
    });
    const cod = el.querySelector(".pn-mail-cod-row");
    if (cod && rec) cod.setAttribute("data-bw-cod", rec.direction === "outgoing" ? "collect" : "pay");
    if (cod){
      const s = cod.querySelector("span");
      if (s) s.textContent = /COLLECT/i.test(s.textContent) ? "Cash on delivery · to collect" : "Cash on delivery · to pay";
    }
    el.querySelectorAll(".pn-mail-card-row > span:first-child, .pn-mail-card .btn, .pn-mail-card-foot .btn, .pn-mail-track .btn").forEach(retitle);
    el.querySelectorAll(".pn-mail-card-row > span:first-child, .btn").forEach(retitle);
    const copy = el.querySelector("[data-mail-copy]");
    if (copy) copy.textContent = "Copy";
    const track = el.querySelector("[data-mail-track]");
    if (track) track.textContent = "Track ↗";
    el.querySelectorAll(".chip").forEach(retitle);
  }

  function restyle(html){
    if (html.indexOf("pn-mail-controls") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const frag = tpl.content;
    const root = frag.querySelector(".content");
    if (!root) return html;
    root.setAttribute("data-bw-mail", "1");
    const top = frag.querySelector(".topbar");
    if (top){
      top.setAttribute("data-bw-mail-top", "1");
      const h1 = top.querySelector("h1"); if (h1) retitle(h1);
      top.querySelectorAll(".pn-mail-head-actions .btn").forEach(retitle);
    }
    const current = (state.filters && state.filters.mail && state.filters.mail.type) || "ALL";
    const DOTS = {INCOMING: "var(--ws-info)", OUTGOING: "var(--ws-warn)", ACTIVE: "var(--ws-violet)", DELIVERED: "var(--ws-ok)", PROBLEM: "var(--ws-bad)"};
    root.querySelectorAll(".pn-mail-summary-cell").forEach(c => {
      const label = c.querySelector("span"), key = label ? label.textContent.trim().toUpperCase() : "";
      if (DOTS[key]){
        c.style.setProperty("--dot", DOTS[key]);
        c.setAttribute("data-mail-filter", key);
        c.setAttribute("role", "button");
        c.setAttribute("tabindex", "0");
        c.setAttribute("title", "Show " + key.toLowerCase() + " shipments");
        if (key === current) c.classList.add("is-current");
      }
      const v = c.querySelector("b");
      if (v && v.textContent.trim() === "0") c.setAttribute("data-bw-zero", "1");
      retitle(label);
    });
    root.querySelectorAll(".pn-mail-filter, .pn-mail-offer .btn, .pn-mail-miss-log summary, .pn-mail-miss-log .btn").forEach(retitle);
    root.querySelectorAll(".pn-mail-card").forEach(c => { try { card(c); } catch (_e) {} });
    const grid = root.querySelector(".pn-mail-grid");
    if (grid && current === "ALL" && typeof Store !== "undefined"){
      const groups = {attention: [], way: [], done: []};
      Array.from(grid.children).forEach(c => {
        const b = c.querySelector("[data-mail-edit]"), m = b && Store.get("mail", b.getAttribute("data-mail-edit"));
        groups[bucket(m)].push(c);
      });
      const titles = {attention: "Needs attention", way: "On the way", done: "Delivered and closed"};
      const wrap = document.createElement("div");
      wrap.className = "pn-mw-sections";
      ["attention", "way", "done"].forEach(k => {
        if (!groups[k].length) return;
        const sec = document.createElement("section");
        sec.className = "pn-mw-section"; sec.setAttribute("data-bw-group", k);
        sec.innerHTML = '<div class="pn-mw-section-head"><h3>' + titles[k] + '</h3><span>' + groups[k].length + '</span></div>';
        const g = document.createElement("div");
        g.className = "pn-mail-grid";
        groups[k].forEach(c => g.appendChild(c));
        sec.appendChild(g);
        wrap.appendChild(sec);
      });
      grid.replaceWith(wrap);
    }
    const modal = frag.querySelector(".modal-backdrop");
    if (modal){
      modal.setAttribute("data-bw-mail-modal", "1");
      modal.querySelectorAll(".modal-head h2, .modal-head h3, .btn, .chip, details > summary, select option").forEach(retitle);
      modal.querySelectorAll(".field > span, label > span").forEach(el => el.childNodes.forEach(n => {
        if (n.nodeType !== 3 || !n.nodeValue.trim()) return;
        const words = n.nodeValue.split(/(\s+)/);
        let first = true;
        n.nodeValue = sentence(words.map(w => {
          if (!/[A-Za-z]/.test(w)) return w;
          if (first){ first = false; return w; }
          return KEEP.has(w.replace(/[^A-Za-z]/g, "").toUpperCase()) ? w.toUpperCase() : /^[A-Z][a-z]+$/.test(w) ? w.toLowerCase() : w;
        }).join(""));
      }));
    }
    return tpl.innerHTML;
  }

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try { return restyle(html); } catch (_e) { return html; }
  };
  document.addEventListener("keydown", e => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const t = e.target && e.target.closest && e.target.closest(M + " .pn-mail-summary-cell[data-mail-filter]");
    if (t){ e.preventDefault(); t.click(); }
  });
  route.__pnMailWorkspaceV1 = true;
  globalThis.PN_MAIL_WORKSPACE = Object.freeze({__v1: true, sentence});
})();

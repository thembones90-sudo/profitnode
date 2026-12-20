"use strict";

/* COMMAND workspace v1 — the dashboard in the same calm style as the BLOODWORKS
 * assembly workspace and PARTS VAULT.
 *
 * Final layer for the "dashboard" route. Display only: no figures, handlers or
 * data change. It
 *  - drops the circuit ground, glow, glitch/flicker header, three-letter code tags and decorative graphics,
 *  - sets labels, panel titles, pills and links in sentence case (part and rig names stay as written),
 *  - restyles the telemetry strip, priority banner, profit tiles, chart, condition list, queues and signals
 *    as quiet dark cards with one status colour each.
 */
(function installCommandWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "dashboard");
  if (!route || route.__pnCommandWorkspaceV1) return;

  const C = '.content.pn-command-content[data-bw-cmd]';
  const TOP = '.topbar:has(+ .content.pn-command-content[data-bw-cmd])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const style = document.createElement("style");
  style.id = "pn-command-workspace-v1";
  style.textContent = `
    ${C}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-accent:#ff2349;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;--ws-info:#5ac8f2;
      padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:var(--ws-text);font-family:${SANS}}
    ${C}>*{max-width:1600px;margin-left:auto!important;margin-right:auto!important}
    ${C}>*+*{margin-top:16px!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before,${TOP} h1:after{content:none!important;display:none!important}
    ${TOP} .sub{display:flex;flex-wrap:wrap;align-items:center;gap:4px 0;margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}
    ${TOP} .pn-battle-controls{display:inline;animation:none!important;text-transform:none!important;letter-spacing:0!important;font:400 13px/1.3 ${SANS}!important;text-shadow:none!important;color:#9b92a6!important}
    ${TOP} .pn-battle-controls:before,${TOP} .pn-battle-controls:after{content:none!important;display:none!important}
    ${TOP} .pn-command-updated{display:inline-flex;align-items:center;gap:6px;margin-left:12px;padding-left:12px;border-left:1px solid rgba(255,255,255,.14);font:400 12.5px/1 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important;animation:none!important}
    ${TOP} .pn-command-updated i{width:6px;height:6px;border-radius:50%;background:#77717e;box-shadow:none!important}
    ${TOP} .pn-command-updated.is-fresh i{background:#3ecf7e}
    ${TOP} .pn-command-updated time{font-variant-numeric:tabular-nums;color:#c9c1d2!important}

    /* ---------- telemetry strip ---------- */
    ${C} .pn-command-telemetry{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;clip-path:none!important}
    ${C} .pn-command-telemetry>*{display:flex!important;align-items:center;justify-content:space-between;gap:10px;min-width:0;padding:14px 16px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;
      clip-path:none!important;box-shadow:none!important;font:500 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-command-telemetry>*:before,${C} .pn-command-telemetry>*:after{content:none!important;display:none!important}
    ${C} .pn-telemetry-cell>i{display:none!important}
    ${C} .pn-command-telemetry span{display:inline;margin-right:auto;font:500 13px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-command-telemetry b{font:600 20px/1 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${C} .pn-telemetry-cell.is-danger b{color:var(--ws-bad)!important}
    ${C} .pn-telemetry-cell.is-warn b{color:var(--ws-warn)!important}
    ${C} .pn-command-online{justify-content:flex-start!important}
    ${C} .pn-command-online b{margin-left:auto;font:500 12.5px/1 ${SANS}!important;color:var(--ws-ok)!important}
    ${C} .pn-command-online span{margin-right:0!important;color:var(--ws-text)!important}
    ${C} .pn-telemetry-node{position:static!important;display:inline-block!important;width:8px;height:8px;flex:none;border-radius:50%!important;background:var(--ws-ok)!important;box-shadow:none!important;transform:none!important;animation:none!important}

    /* ---------- priority banner ---------- */
    ${C} .pn-command-priority{position:relative;display:flex!important;align-items:center;gap:14px;padding:14px 18px 14px 40px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;clip-path:none!important;box-shadow:none!important}
    ${C} .pn-command-priority:before{content:"";position:absolute;left:18px;top:50%;width:8px;height:8px;margin-top:-4px;border-radius:50%;background:var(--ws-ok)}
    ${C} .pn-command-priority.is-danger:before{background:var(--ws-bad)}
    ${C} .pn-command-priority.is-warn:before{background:var(--ws-warn)}
    ${C} .pn-command-priority:after{content:none!important;display:none!important}
    ${C} .pn-priority-code{display:none!important}
    ${C} .pn-priority-copy{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 12px;min-width:0;flex:1}
    ${C} .pn-priority-copy span{order:3;width:100%;font:500 12px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-priority-copy strong{order:1;font:600 15px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-text)!important}
    ${C} .pn-priority-copy em{order:2;font:400 13px/1.3 ${SANS}!important;font-style:normal!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}

    /* ---------- links and state labels ---------- */
    ${C} .pn-command-link{min-height:32px;padding:0 14px!important;border:1px solid rgba(255,255,255,.14)!important;border-radius:6px!important;background:transparent!important;clip-path:none!important;box-shadow:none!important;
      font:500 12.5px/1 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;color:#e9e3ef!important;cursor:pointer;white-space:nowrap}
    ${C} .pn-command-link:hover{background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.24)!important}
    ${C} .pn-command-link:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}
    ${C} .pn-terminal-state{font:400 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}

    /* ---------- profit hero ---------- */
    ${C} .pn-command-hero{display:grid!important;grid-template-columns:minmax(0,1.05fr) minmax(0,1.5fr);gap:16px!important;align-items:stretch}
    ${C} .pn-profit-core{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:14px;min-width:0;padding:20px 22px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;clip-path:none!important;box-shadow:none!important;overflow:hidden}
    ${C} .pn-profit-core:before,${C} .pn-profit-core:after{content:none!important;display:none!important}
    ${C} .pn-profit-node-grid{display:none!important}
    ${C} .pn-profit-core-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
    ${C} .pn-module-label{font:500 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-profit-core-head>span{font:400 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:#7d7589!important}
    ${C} .pn-profit-value{font:600 clamp(36px,3.6vw,52px)/1.05 ${SANS}!important;letter-spacing:-.01em!important;font-variant-numeric:tabular-nums;text-shadow:none!important;background:none!important;filter:none!important;color:var(--ws-text)!important}
    ${C} .pn-profit-value:before,${C} .pn-profit-value:after{content:none!important;display:none!important}
    ${C} .pn-profit-value.pos{color:var(--ws-ok)!important}
    ${C} .pn-profit-value.neg{color:var(--ws-bad)!important}
    ${C} .pn-profit-sub{display:flex;flex-wrap:wrap;gap:8px 28px;padding-top:14px;border-top:1px solid var(--ws-line)}
    ${C} .pn-profit-sub>span{display:flex;flex-direction:column;gap:3px;font:400 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-profit-sub b{order:-1;font:600 18px/1.2 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${C} .pn-profit-sub b.pos{color:var(--ws-ok)!important}
    ${C} .pn-profit-sub b.neg{color:var(--ws-bad)!important}

    ${C} .pn-command-kpi-stack{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px!important;align-content:stretch}
    ${C} .pn-command-kpi-stack{grid-template-columns:repeat(6,minmax(0,1fr))!important}
    ${C} .pn-terminal-kpi{grid-column:span 2}
    ${C} .pn-terminal-kpi:nth-child(4):nth-last-child(2),${C} .pn-terminal-kpi:nth-child(5):nth-last-child(1){grid-column:span 3}
    ${C} .pn-terminal-kpi{position:relative;display:flex!important;flex-direction:column;justify-content:center;gap:8px;min-width:0;padding:16px 18px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;clip-path:none!important;box-shadow:none!important}
    ${C} .pn-terminal-kpi:before,${C} .pn-terminal-kpi:after{content:none!important;display:none!important}
    ${C} .pn-terminal-kpi>i{display:none!important}
    ${C} .pn-terminal-kpi span{font:500 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-terminal-kpi b{font:600 20px/1.15 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;text-shadow:none!important;color:var(--ws-text)!important}
    ${C} .pn-terminal-kpi b.pn-money-pos{color:var(--ws-ok)!important}
    ${C} .pn-terminal-kpi b.pn-money-neg{color:var(--ws-bad)!important}

    /* ---------- panels ---------- */
    ${C} .pn-command-grid{display:grid;gap:16px!important}
    ${C} .pn-command-grid+.pn-command-grid{margin-top:16px!important}
    ${C} .panel{position:relative;overflow:hidden;clip-path:none!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important}
    ${C} .panel:before,${C} .panel:after{content:none!important;display:none!important}
    ${C} .panel-head{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:0!important;padding:14px 18px!important;border-bottom:1px solid var(--ws-line)!important;background:transparent!important}
    ${C} .panel-head h2{margin:0!important;font:600 15px/1.2 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:var(--ws-text)!important}
    ${C} .panel-head h2:before{content:none!important;display:none!important}
    ${C} .panel-body{background:transparent!important}
    ${C} .pn-no-pad{padding:0!important}

    /* chart */
    ${C} .chart-wrap{padding:6px 10px 2px}
    ${C} .chart-wrap svg{display:block;width:100%;max-width:780px;height:auto!important;margin:0 auto}
    ${C} .chart-wrap svg text{font-family:${SANS}!important;font-size:8px!important;font-variant-numeric:tabular-nums}
    ${C} .chart-wrap svg text[font-weight="600"]{font-size:9.5px!important}
    ${C} .chart-wrap svg line[stroke="var(--border)"]{stroke:rgba(255,255,255,.07)!important}

    /* condition list */
    ${C} .panel-body:has(.pn-condition-list){padding:0!important}
    ${C} .pn-condition-list{margin:0!important;padding:0!important}
    ${C} .pn-condition-list>div{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:13px 18px!important;border:0!important;border-top:1px solid var(--ws-line)!important;background:none!important}
    ${C} .pn-condition-list>div:first-child{border-top:0!important}
    ${C} .pn-condition-list span{font:400 13.5px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-condition-list b{font:600 14px/1.3 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;font-variant-numeric:tabular-nums;color:var(--ws-text)!important}
    ${C} .pn-condition-list b.bad{color:var(--ws-bad)!important}
    ${C} .pn-condition-list b.warn{color:var(--ws-warn)!important}
    ${C} .pn-condition-list b.good{color:var(--ws-ok)!important}

    /* queue + rig rows */
    ${C} .pn-op-row,${C} .pn-rig-snapshot,${C} .pn-signal-row{display:flex!important;align-items:center;gap:14px;padding:13px 18px!important;border:0!important;border-top:1px solid var(--ws-line)!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important}
    ${C} .pn-op-row:first-child,${C} .pn-rig-snapshot:first-child,${C} .pn-signal-row:first-child{border-top:0!important}
    ${C} .pn-op-row.clickable:hover,${C} .pn-rig-snapshot.clickable:hover,${C} .pn-signal-row.clickable:hover{background:rgba(255,255,255,.03)!important;cursor:pointer}
    ${C} .pn-op-node{position:static!important;flex:none;width:8px!important;height:8px!important;border-radius:50%!important;border:0!important;transform:none!important;box-shadow:none!important;background:var(--ws-mute)!important;animation:none!important}
    ${C} .pn-op-node.danger{background:var(--ws-bad)!important}
    ${C} .pn-op-node.warn{background:var(--ws-warn)!important}
    ${C} .pn-op-main,${C} .pn-signal-main{display:flex;flex-direction:column;gap:3px;min-width:0;flex:1}
    ${C} .pn-op-main b,${C} .pn-rig-snapshot b,${C} .pn-signal-main b{font:600 14px/1.35 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-text)!important}
    ${C} .pn-op-main span,${C} .pn-rig-snapshot span,${C} .pn-signal-main span{font:400 12.5px/1.4 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;color:var(--ws-mute)!important}
    ${C} .pn-signal-main span,${C} .pn-op-main span{white-space:normal!important;overflow:visible!important;text-overflow:clip!important}
    ${C} .pn-rig-snapshot{justify-content:space-between}
    ${C} .pn-rig-snapshot>div{display:flex;flex-direction:column;gap:3px}
    ${C} .pn-rig-money{align-items:flex-end;text-align:right}
    ${C} .pn-rig-money b{font-variant-numeric:tabular-nums}
    ${C} .pn-rig-money b.pos{color:var(--ws-ok)!important}
    ${C} .pn-rig-money b.neg{color:var(--ws-bad)!important}
    ${C} .pn-signal-line{flex:none;align-self:stretch;width:3px!important;min-height:30px;border-radius:2px!important;background:#5a5266!important;box-shadow:none!important}
    ${C} .pn-signal-line.pn-signal-sale{background:var(--ws-ok)!important}
    ${C} .pn-signal-line.pn-signal-hunt{background:var(--ws-info)!important}
    ${C} .pn-signal-line.pn-signal-repair{background:var(--ws-bad)!important}
    ${C} .pn-signal-line.pn-signal-build{background:#b48bff!important}
    ${C} .pn-signal-row time{flex:none;font:400 12.5px/1.3 ${SANS}!important;letter-spacing:0!important;font-variant-numeric:tabular-nums;color:var(--ws-mute)!important}
    ${C} .pn-command-empty{padding:28px 18px!important;font:400 14px/1.5 ${SANS}!important;letter-spacing:0!important;text-transform:none!important;text-align:center;color:var(--ws-mute)!important}

    /* pills */
    ${C} .chip{display:inline-flex;align-items:center;padding:2px 10px!important;border:1px solid rgba(255,255,255,.12)!important;border-radius:999px!important;background:rgba(255,255,255,.035)!important;clip-path:none!important;box-shadow:none!important;
      color:var(--ws-dim)!important;font:500 11.5px/1.5 ${SANS}!important;letter-spacing:.01em!important;word-spacing:normal!important;text-transform:none!important;white-space:nowrap;text-shadow:none!important}
    ${C} .chip-red,${C} .chip-red-outline{border-color:rgba(255,107,107,.4)!important;background:rgba(255,107,107,.09)!important;color:#ff8585!important}
    ${C} .chip-amber,${C} .chip-amber-outline{border-color:rgba(242,201,76,.35)!important;background:rgba(242,201,76,.08)!important;color:#f2c94c!important}
    ${C} .chip-green,${C} .chip-green-outline{border-color:rgba(62,207,126,.35)!important;background:rgba(62,207,126,.09)!important;color:#58d890!important}
    ${C} .chip-blue,${C} .chip-blue-outline{border-color:rgba(90,200,242,.35)!important;background:rgba(90,200,242,.09)!important;color:#7fd6f6!important}

    @media (max-width:1200px){${C} .pn-command-hero{grid-template-columns:minmax(0,1fr)}${C} .pn-command-telemetry{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media (max-width:900px){${C} .pn-command-kpi-stack{grid-template-columns:repeat(2,minmax(0,1fr))!important}${C} .pn-terminal-kpi,${C} .pn-terminal-kpi:nth-child(4):nth-last-child(2),${C} .pn-terminal-kpi:nth-child(5):nth-last-child(1){grid-column:auto}${C} .pn-command-grid{grid-template-columns:minmax(0,1fr)!important}}
    @media (max-width:640px){${C}{padding-inline:12px!important}${C} .pn-command-telemetry{grid-template-columns:repeat(2,minmax(0,1fr))}${C} .pn-command-priority{flex-wrap:wrap}}
    @media (prefers-reduced-motion:reduce){${C} *{transition:none!important;animation:none!important}}

    /* COMMAND / orbital dashboard */
    ${TOP}{padding:14px max(clamp(16px,2.2vw,32px),calc((100% - 1600px)/2))!important;background:linear-gradient(106deg,#221323 0%,#130f1a 40%,#15101d)!important}
    ${TOP} h1{display:flex;align-items:center;gap:14px;letter-spacing:-.035em!important;font-size:26px!important}
    ${TOP} h1 svg{color:#ff506e;width:31px;height:31px;stroke-width:1.5;flex:none}
    ${TOP} .sub{margin-left:45px!important;color:#bbb0c7!important}
    ${TOP} .q-cmd-tracker.q-cmd-daily{margin:0 0 0 auto!important;gap:12px;min-width:204px;box-shadow:none!important;border:1px solid #3f3a59!important;background:#201d30!important;padding:8px 13px;border-radius:12px}
    ${TOP} .q-cmd-tracker.q-cmd-daily:hover{border-color:#869fea!important}
    ${TOP} .q-cmd-mark{background:radial-gradient(closest-side,#201d30 86%,transparent 90%),conic-gradient(#79caff var(--done,0%),#4c4562 0);border:0}
    ${TOP} .q-cmd-body{display:grid;gap:3px}
    ${TOP} .q-cmd-label{font:600 10px/1.3 var(--mono);letter-spacing:.1em}
    ${TOP} .q-cmd-body b{color:#eeeaf9;font:500 13px/1.3 var(--sans)}
    ${TOP} .q-cmd-progress{display:none}
    ${TOP} .q-cmd-tracker:after{content:"↗";font:17px var(--sans);color:#98caf9}
    ${C}{--ws-mute:#b8aec6;--ws-ok:#57edb1;--ws-bad:#ff7185;--ws-warn:#ffca6a;--ws-info:#86c5ff;--cmd-lilac:#bd97ff;--cmd-red:#ff5274;
      background-image:radial-gradient(ellipse at 10% 10%,#4c1b371f,transparent 65%)!important;padding-top:16px!important;padding-bottom:78px!important}
    ${C}>*+*{margin-top:14px!important}
    ${C} .cmd-symbol{display:inline-block;position:static;width:18px;height:18px;flex:none}
    ${C} .pn-command-telemetry{gap:0!important;border:1px solid var(--ws-line)!important;border-radius:12px!important;overflow:hidden;background:#191420!important}
    ${C} .pn-command-telemetry>*{border:0!important;background:transparent!important;border-radius:0!important;padding:13px 20px!important;gap:10px}
    ${C} .pn-command-telemetry>*+*{border-left:1px solid var(--ws-line)!important}
    ${C} .pn-telemetry-node{box-shadow:0 0 0 4px #57edb11a!important}
    ${C} .pn-command-online b{font:500 11px/1.3 var(--mono)!important;text-transform:uppercase!important;letter-spacing:.1em!important}
    ${C} .pn-command-telemetry span{font-size:14px!important;color:#d4cdde!important}
    ${C} .pn-telemetry-cell{color:var(--cmd-lilac)!important}
    ${C} .pn-telemetry-cell:nth-child(3){color:var(--ws-info)!important}
    ${C} .pn-telemetry-cell.is-danger{color:var(--ws-bad)!important}
    ${C} .pn-telemetry-cell.is-warn{color:var(--ws-warn)!important}
    ${C} .pn-command-hero{gap:14px!important;grid-template-columns:minmax(0,1.22fr) minmax(0,1.5fr)}
    ${C} .pn-profit-core{isolation:isolate;min-height:238px!important;border:1px solid #79304b!important;padding:24px 26px 20px!important;border-radius:16px!important;
      background:linear-gradient(90deg,#1e1426 0%,#1c1224ec 24%,#1a1220ab 46%,transparent 70%),linear-gradient(0deg,#100d1ce8,transparent 40%),url("assets/command/crimson-orbit.svg?v=orb1") right center / auto 106% no-repeat,#1a1222!important}
    ${C} .pn-profit-core-head{display:flex;align-items:center;gap:13px;justify-content:flex-start}
    ${C} .pn-module-label{display:flex;align-items:center;gap:8px;font:600 12px/1.3 var(--mono)!important;text-transform:uppercase!important;letter-spacing:.12em!important;color:#fff1f6!important}
    ${C} .pn-module-label:before{content:"";width:3px;height:15px;background:#ff446e;border-radius:2px}
    ${C} .pn-profit-core-head>span{font-size:12px!important;color:#c0afc7!important;border-left:1px solid #ebd2ed45;padding-left:13px}
    ${C} .pn-profit-value{font-size:clamp(42px,3.4vw,62px)!important;font-weight:600!important;letter-spacing:-.045em!important;overflow-wrap:anywhere;line-height:1.08!important}
    ${C} .pn-profit-value.cmd-long{font-size:clamp(36px,2.8vw,48px)!important}
    ${C} .pn-profit-value span{font:500 .48em/1 var(--sans);letter-spacing:.015em;color:inherit}
    ${C} .pn-profit-sub{gap:14px 0!important;border:0!important;padding:0!important}
    ${C} .pn-profit-sub>span{padding:0 clamp(12px,1.3vw,23px);gap:5px;color:#d2c5db!important;font-size:13px!important}
    ${C} .pn-profit-sub>span+span{border-left:1px solid #ffffff29}
    ${C} .pn-profit-sub>span:first-child{padding-left:0}
    ${C} .pn-profit-sub b{font-size:19px!important}
    ${C} .pn-command-kpi-stack{gap:12px!important;grid-template-rows:none!important;grid-auto-rows:1fr}
    ${C} .pn-terminal-kpi{--ink:#ff99ab;gap:11px;border-radius:13px!important;background-image:radial-gradient(ellipse at 0 0,color-mix(in srgb,var(--ink) 7%,transparent),transparent 75%)!important}
    ${C} .pn-terminal-kpi:nth-child(2){--ink:#61e8b9}
    ${C} .pn-terminal-kpi:nth-child(3){--ink:#9abfff}
    ${C} .pn-terminal-kpi:nth-child(4){--ink:#bf9aff}
    ${C} .pn-terminal-kpi:nth-child(5){--ink:#ffc17e}
    ${C} .pn-terminal-kpi span{color:#d2cada!important;font-size:14px!important;display:flex;gap:9px;align-items:center}
    ${C} .pn-terminal-kpi svg{color:var(--ink)}
    ${C} .pn-terminal-kpi b{font-size:clamp(19px,1.44vw,26px)!important;letter-spacing:-.03em!important;overflow-wrap:anywhere}
    ${C} .pn-command-priority{--cue:var(--ws-ok);padding:11px 16px!important;border-radius:11px!important;gap:12px;border-color:color-mix(in srgb,var(--cue) 25%,transparent)!important;
      background:linear-gradient(95deg,color-mix(in srgb,var(--cue) 10%,#181320),#181320 74%)!important}
    ${C} .pn-command-priority.is-danger{--cue:#ff607b}
    ${C} .pn-command-priority.is-warn{--cue:#f7bc59}
    ${C} .pn-command-priority:before{display:none!important}
    ${C} .pn-command-priority svg{color:var(--cue);width:20px;height:20px}
    ${C} .pn-priority-copy{align-items:center;gap:6px 14px}
    ${C} .pn-priority-copy span{order:0;width:auto;letter-spacing:.1em!important;font:600 11px/1.3 var(--mono)!important;text-transform:uppercase!important;color:var(--cue)!important;border-right:1px solid #ffffff30;padding-right:14px}
    ${C} .pn-priority-copy em{font-size:14px!important;color:#cbc0d3!important}
    ${C} .pn-command-priority .pn-command-link{background:color-mix(in srgb,var(--cue) 12%,transparent)!important;color:#fff!important;border-color:color-mix(in srgb,var(--cue) 38%,transparent)!important}
    ${C} .pn-command-priority .pn-command-link:after{content:" →";margin-left:9px;color:var(--cue)}
    ${C} .pn-command-priority .pn-command-link:hover{background:color-mix(in srgb,var(--cue) 26%,transparent)!important}
    ${C} .pf-launch{gap:14px;margin-bottom:0}
    ${C} .pf-launch button{position:relative;overflow:hidden;padding:9px 20px 9px 12px;gap:14px;border-radius:13px;min-height:90px;
      border-color:color-mix(in srgb,var(--tone) 26%,#28202f);
      background:radial-gradient(ellipse 44% 140% at 10% 100%,color-mix(in srgb,var(--tone) 17%,transparent),transparent),linear-gradient(107deg,color-mix(in srgb,var(--tone) 7%,#181320),#181320);transition:transform .18s,border-color .18s}
    ${C} .pf-launch button:is(:hover,:focus-visible){transform:translateY(-2px);border-color:var(--tone)}
    ${C} .pf-launch .cmd-art{box-sizing:border-box;width:85px;height:70px;border:0!important;padding:0!important;overflow:visible}
    ${C} .cmd-art g{filter:drop-shadow(0 0 6px color-mix(in srgb,currentColor 22%,transparent))}
    ${C} .cmd-art g g{filter:none}
    ${C} .pf-launch b{font-size:18px;letter-spacing:-.02em}
    ${C} .pf-launch small{font-size:13.5px;margin-top:3px;color:#c2bace}
    ${C} .pf-launch i{display:grid;place-items:center;width:29px;height:29px;border:1px solid color-mix(in srgb,var(--tone) 25%,transparent);border-radius:50%;font-size:17px;flex:none}

    ${C} .pn-command-grid{gap:14px!important;align-items:stretch}
    ${C} .panel{border-radius:13px!important}
    ${C} .panel-head{padding:15px 18px!important}
    ${C} .panel-head h2{display:flex;gap:10px;align-items:center;font-size:16px!important;color:#f7f3fc!important}
    ${C} .panel-head svg{color:var(--cmd-lilac)}
    ${C} .pn-profit-pulse .panel-head svg{color:var(--ws-ok)}
    ${C} .pn-condition-list>div{padding:14px 18px!important}
    ${C} .pn-condition-list span{display:flex;align-items:center;gap:10px;color:#ccc3d4!important}
    ${C} .pn-condition-list svg{color:#a79aba;width:16px;height:16px}
    ${C} .pn-condition-list b:is(.bad,.good,.warn){background:color-mix(in srgb,currentColor 10%,transparent);padding:3px 8px;border-radius:6px}
    ${C} .chart-wrap{--green:var(--ws-ok);--red:var(--ws-bad);padding:0!important;margin:4px 4px 7px 8px;container-type:inline-size}
    ${C} .chart-wrap svg{max-width:none!important;width:100%!important;height:242px!important;filter:none!important}
    ${C} .chart-wrap .cmd-axis{position:absolute;transform:translate(-100%,-50%);pointer-events:none;color:#b6acc5;font:500 11px/1.2 var(--mono);white-space:nowrap}
    ${C} .chart-wrap .cmd-end{color:#fffbff;font-size:12px;font-weight:600;transform:translate(-100%,-80%)}
    ${C} .chart-wrap .mid{transform:translate(-50%,-50%)}
    ${C} .chart-wrap .first{transform:translateY(-50%)}
    ${C} .chart-tip{border-radius:7px;padding:7px 10px;max-width:100%;top:8px!important;left:50%!important;transform:translateX(-50%)}
    ${C} .chart-wrap:has(.chart-tip:not([style*="none"])) .cmd-end{visibility:hidden}
    @container (max-width:780px){
      ${C} .chart-wrap .cmd-scale{font-size:10px}
      ${C} .chart-wrap .cmd-date{font-size:10px}
    }
    @container (max-width:655px){
      ${C} .chart-wrap .cmd-scale,${C} .chart-wrap .mid{display:none}
      ${C} .chart-wrap svg{height:238px!important}
    }
    @media(min-width:1201px) and (max-width:1420px){
      ${C} .pn-command-telemetry>*{padding-inline:12px!important}
      ${C} .pn-terminal-kpi{padding:12px!important}
      ${C} .pn-terminal-kpi span{font-size:12.5px!important}
      ${C} .pn-profit-core{padding:20px!important}
      ${C} .pn-profit-sub>span{padding-inline:11px}
      ${C} .pf-launch button{gap:9px;padding:8px 14px}
      ${C} .pf-launch .cmd-art{width:67px;height:60px}
      ${C} .pf-launch b{font-size:16px}
    }
    @media(max-width:1200px){
      ${C} .pn-command-hero{grid-template-columns:minmax(0,1fr)}
      ${C} .pn-command-telemetry{grid-template-columns:repeat(4,minmax(0,1fr))}
      ${C} .pn-command-telemetry>*{padding:10px!important}
      ${C} .pn-command-online{grid-column:1/-1;border-bottom:1px solid var(--ws-line)!important}
      ${C} .pn-command-online b{margin-left:0}
      ${C} .pn-command-priority{flex-wrap:wrap}
      ${C} .pn-priority-copy span{width:100%;border:none}
      ${C} .pf-launch button{gap:9px;padding:9px 12px}
      ${C} .pf-launch b{font-size:16px}
      ${C} .pf-launch .cmd-art{width:60px;height:56px}
      ${C} .pf-launch i{display:none}
      ${C} .pn-terminal-kpi{padding:13px!important}
      ${C} .pn-profit-core{min-height:212px!important}
    }
    @media(max-width:900px){
      ${C} .pn-financial-matrix .pn-terminal-kpi:last-child{grid-column:1/-1!important;flex-direction:row;align-items:center;justify-content:space-between}
      ${C} .pn-command-kpi-stack{grid-auto-rows:auto}
      ${C} .pn-terminal-kpi{min-height:62px!important}
      ${C} .pn-command-telemetry{grid-template-columns:repeat(2,minmax(0,1fr))}
      ${C} .pn-command-telemetry>*{padding:11px 14px!important}
      ${C} .pn-command-telemetry b{font-size:17px!important}
      ${C} .pn-command-online b{font-size:11px!important;margin-left:auto}
      ${C} .pf-launch{grid-template-columns:1fr;gap:8px}
      ${C} .pf-launch button{min-height:65px;padding:6px 14px;gap:14px}
      ${C} .pf-launch .cmd-art{width:58px;height:52px}
      ${C} .pf-launch i{display:grid}
      ${TOP}{flex-wrap:wrap}
    }
    @media(max-width:640px){
      ${TOP}{padding:12px!important;gap:9px}
      ${TOP} h1{font-size:20px!important;gap:8px}
      ${TOP} h1 svg{width:22px;height:22px}
      ${TOP} .sub{margin-left:0!important}
      ${TOP} .q-cmd-tracker.q-cmd-daily{width:100%;min-width:0;padding:6px 9px;gap:8px}
      ${TOP} .q-cmd-body{display:flex;flex-direction:row!important;align-items:center;gap:10px;flex-wrap:wrap}
      ${TOP} .q-cmd-mark{width:26px;height:26px}
      ${TOP} .q-cmd-mark svg{width:14px}
      ${C}{padding-top:10px!important}
      ${C}>*+*{margin-top:10px!important}
      ${C} .pn-command-telemetry>*{padding:10px!important;gap:7px}
      ${C} .pn-command-telemetry span{font-size:12px!important}
      ${C} .pn-command-telemetry svg{width:15px;height:15px}
      ${C} .pn-command-hero,${C} .pn-command-kpi-stack{gap:9px!important}
      ${C} .pn-profit-core{padding:16px 14px!important;min-height:188px!important}
      ${C} .pn-profit-core-head>span{display:none}
      ${C} .pn-profit-value{font-size:clamp(36px,10vw,44px)!important}
      ${C} .pn-profit-value.cmd-long{font-size:30px!important}
      ${C} .pn-profit-sub{display:grid!important;grid-template-columns:1.22fr 1fr .83fr!important;gap:8px 0!important;align-items:start;max-width:390px}
      ${C} .pn-profit-sub>span{min-width:0;overflow-wrap:anywhere}
      ${C} .pn-profit-sub>span:first-child{padding-left:0!important}
      ${C} .pn-priority-copy{align-items:flex-start!important;text-align:left}
      ${C} .pn-profit-sub>span{padding-inline:9px;font-size:11px!important}
      ${C} .pn-profit-sub b{font-size:15px!important}
      ${C} .pn-profit-sub>span:last-child{padding-right:0}
      ${C} .pn-terminal-kpi{padding:12px!important;gap:8px}
      ${C} .pn-terminal-kpi span{font-size:12px!important;gap:5px}
      ${C} .pn-terminal-kpi b{font-size:17px!important}
      ${C} .pn-terminal-kpi svg{width:15px;height:15px}
      ${C} .pn-command-priority{padding:13px!important;align-items:flex-start}
      ${C} .pn-command-priority button{width:100%;min-height:38px}
      ${C} .pn-priority-copy em{font-size:13px!important;text-align:left;white-space:normal}
      ${C} .panel-head{padding:13px!important;gap:6px;flex-wrap:wrap}
      ${C} .panel-head h2{font-size:14px!important;gap:6px}
      ${C} .pn-terminal-state{font-size:11px!important}
      ${C} .chart-wrap svg{height:188px!important}
      ${C} .pn-profit-core{background-size:auto,auto,auto 102%!important;background-position:center,center,right -24px center!important}
    }
  `;
  document.head.appendChild(style);

  // ---- sentence case (only labels that shout or are Title Case; user-typed names are not touched)
  const KEEP = new Set(["ROI", "RAM", "CPU", "GPU", "PSU", "SSD", "HDD", "NVME", "RGB", "RSD", "EUR", "USD", "PC"]);
  function sentence(text){
    const m = String(text).match(/^(\s*[^A-Za-z0-9]*)([\s\S]*?)(\s*)$/);
    const lead = m[1], body = m[2], tail = m[3];
    if (!/[A-Za-z]/.test(body)) return text;
    const words = body.split(/(\s+)/);
    const alpha = words.filter(w => /[A-Za-z]/.test(w));
    if (!alpha.every(w => /^[A-Z][A-Za-z0-9\-\/.,]*$/.test(w) || /^[0-9]/.test(w))) return text;
    let first = true;
    const res = words.map(w => {
      if (!/[A-Za-z]/.test(w)) return w;
      if (KEEP.has(w.toUpperCase().replace(/[^A-Z]/g, ""))) { first = false; return w.toUpperCase(); }
      const lw = w.toLowerCase();
      if (first) { first = false; return lw.charAt(0).toUpperCase() + lw.slice(1); }
      return lw;
    }).join("");
    return lead + res + tail;
  }
  function retitleText(el){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType === 3 && n.nodeValue.trim()) { const s = sentence(n.nodeValue); if (s !== n.nodeValue) n.nodeValue = s; }
    });
  }

  const glyphs={
    stack:"M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5",
    build:"M3 4h18v13H3zM7 21h10M12 17v4M7 8l3 2.5L7 13m6 0h4",
    box:"M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M8 4.5l9 5",
    repair:"M20 3l-4 4 2 2 4-4a6 6 0 01-8 7L6 21a2 2 0 01-3-3l9-8a6 6 0 018-7z",
    clock:"M21 12a9 9 0 11-9-9 9 9 0 019 9M12 7v5l3 2",
    spent:"M6 18L18 6M6 6h12v12",
    earned:"M18 6L6 18M6 6v12h12",
    wallet:"M20 8V6H4a1 1 0 010-2l13-2v4M3 5v14a1 1 0 001 1h16v-5m1-5h-6v5h6z",
    tag:"M3 3h9l10 10-9 9L3 12zM8 7.5h.2v.2H8z",
    pulse:"M2 12h5l3-9 4 18 3-9h5",
    signal:"M2 19h20M5 15v-4m7 4V6m7 9V3",
    alert:"M12 2l10 18H2zm0 7v4m0 3v.5",
    up:"M2 18l7-8 4 4 9-10m-6 0h6v6",
    quest:"M4 4h16v17l-8-5-8 5zM9 10l2 2 4-5",
    check:"M21 12a9 9 0 11-9-9 9 9 0 019 9M8 12l3 3 5-6",
    list:"M9 6h12M9 12h12M9 18h12M3 6h1m-1 6h1m-1 6h1",
    command:"M12 2l9 5v10l-9 5-9-5V7zM7 14l5-5 5 5M7 10l5-5 5 5"
  };
  const glyph=k=>'<svg class="cmd-symbol" aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[k]+'"/></svg>';
  function decorate(root,top){
    const iconList=(selector,keys)=>root.querySelectorAll(selector).forEach((el,i)=>{
      if(keys[i])el.insertAdjacentHTML("afterbegin",glyph(keys[i]));
    });
    iconList(".pn-telemetry-cell",["build","box","repair","clock"]);
    iconList(".pn-terminal-kpi span",["spent","earned","wallet","tag","pulse"]);
    iconList(".pn-command-panel .panel-head h2",["pulse","signal","list","build","clock"]);
    iconList(".pn-condition-list span",["clock","stack","tag","repair","build"]);
    const priority=root.querySelector(".pn-command-priority");
    if(priority){
      priority.insertAdjacentHTML("afterbegin",glyph(priority.matches(".is-warn,.is-danger")?"alert":"check"));
      const hero=root.querySelector(".pn-command-hero");
      if(hero)hero.after(priority);
    }
    const value=root.querySelector(".pn-profit-value");
    if(value && !root.querySelector("[data-bundle-status]") && Store.all("sales").some(s=>s.bundle?.unknownCount&&saleIsCompleted(s)))
      value.insertAdjacentHTML("afterend",'<small data-bundle-status>Provisional · unknown bundle costs</small>');
    if(value){
      const unit=value.textContent.match(/\s+(RSD|EUR|€)$/);
      if(unit){
        value.textContent=value.textContent.slice(0,-unit[0].length);
        const suffix=document.createElement("span");
        suffix.textContent=unit[0];value.append(suffix);
      }
      if(value.textContent.length>13)value.classList.add("cmd-long");
    }
    const daily=root.querySelector(".q-cmd-daily");
    if(top){
      top.querySelector("h1")?.insertAdjacentHTML("afterbegin",glyph("command"));
      if(daily){
        const count=daily.querySelector(".q-cmd-progress");
        const [n,total]=(count?.textContent||"").split("/").map(Number);
        if(total>0)daily.style.setProperty("--done",Math.min(100,100*n/total)+"%");
        const mark=daily.querySelector(".q-cmd-mark");
        if(mark)mark.innerHTML=glyph("quest");
        top.append(daily);
      }
    }
    const chart=root.querySelector("#profit-chart"),svg=chart?.querySelector("svg");
    if(!svg)return;
    // Preserve the 640-unit x axis used for hit testing and keep type undistorted.
    svg.setAttribute("preserveAspectRatio","none");
    svg.insertAdjacentHTML("afterbegin",'<defs>'+["green","red"].map(t=>'<linearGradient id="cmd-'+t+'" x1="0" x2="0" y1="0" y2="220" gradientUnits="userSpaceOnUse"><stop stop-color="var(--'+t+')" stop-opacity=".27"/><stop offset="1" stop-color="var(--'+t+')" stop-opacity=".035"/></linearGradient>').join("")+'</defs>');
    svg.querySelectorAll("polygon").forEach(p=>p.setAttribute("fill",p.getAttribute("fill").includes("green")?"url(#cmd-green)":"url(#cmd-red)"));
    const labels=Array.from(svg.querySelectorAll("text"));
    const dates=labels.filter(el=>el.getAttribute("y")==="212");
    for(const el of labels){
      const x=Number(el.getAttribute("x")),y=Number(el.getAttribute("y"));
      const tick=document.createElement("span");
      tick.className="cmd-axis";
      tick.textContent=el.textContent;
      if(dates.includes(el)){
        const index=dates.indexOf(el);
        const last=Number(dates.at(-1).getAttribute("x"));
        if(index&&index<dates.length-1&&last-x<60){el.remove();continue}
        tick.classList.add("cmd-date",index===0?"first":index===dates.length-1?"last":"mid");
      }else if(el.hasAttribute("font-weight")){
        tick.classList.add("cmd-end");
        if(x<165)tick.classList.add("first");
      }else tick.classList.add("cmd-scale");
      tick.style.left=x/6.4+"%";tick.style.top=y/2.2+"%";
      chart.append(tick);el.remove();
    }
    svg.querySelectorAll("line").forEach(line=>{
      line.setAttribute("vector-effect","non-scaling-stroke");
      if(line.getAttribute("stroke")==="var(--border)")line.setAttribute("stroke-dasharray","4 5");
    });
  }

  function restyle(html){
    if (html.indexOf("pn-command-content") < 0) return html;
    const tpl = document.createElement("template");
    tpl.innerHTML = html;
    const root = tpl.content.querySelector(".content.pn-command-content");
    if (!root) return html;
    root.setAttribute("data-bw-cmd", "1");
    root.querySelectorAll([
      ".pn-command-online span", ".pn-command-online b", ".pn-telemetry-cell span",
      ".pn-priority-copy span", ".pn-priority-copy strong", ".pn-priority-copy em", ".pn-command-link",
      ".pn-module-label", ".pn-profit-core-head > span", ".pn-profit-sub > span", ".pn-terminal-kpi span",
      ".panel-head h2", ".pn-terminal-state", ".pn-condition-list span", ".pn-condition-list b",
      ".pn-op-main span", ".pn-rig-money span", ".pn-command-empty", ".chip"
    ].join(",")).forEach(retitleText);
    decorate(root,tpl.content.querySelector(".topbar"));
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
      if (html.indexOf("pn-battle-controls") >= 0) {
        html = html.replace(/WELCOME BACK, COMMANDER/g, "Welcome back, Commander")
          .replace(/(<span class="pn-battle-controls"[^>]*>)BATTLE CONTROLS ONLINE/g, "$1Battle controls online")
          .replace(/<span>LAST UPDATED<\/span>/g, "<span>Last updated</span>");
      }
      return html;
    };
  }
  route.__pnCommandWorkspaceV1 = true;
})();

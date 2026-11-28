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

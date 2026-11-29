"use strict";

/* THE ROULETTE workspace v1 — the chaos page in the same calm style as the rest of the app.
 *
 * Final layer for the "roulette" route. Display only: the spin logic, odds, stake handling, the
 * 50-50 split, the daily verdict lock, the money posted to the ledger and the round history are
 * untouched (every data-r3-* hook stays exactly as rendered). It
 *  - puts the page on a solid dark ground (the circuit-board photo stays as a faint hint),
 *  - lays the three figures out as equal cards, with the gained/lost figure green or red by its sign,
 *  - replaces the loose step tracker (and its stray bars) with one clean row of numbered steps,
 *  - turns the wheel panels into plain cards, keeps the wheels themselves, and marks the second wheel as locked until the first lands on BET,
 *  - sets labels, buttons and results in sentence case (the wording on the wheels is unchanged),
 *  - announces each outcome and notice with a short pop (skipped for reduced motion).
 */
(function installRouletteWorkspaceV1(){
  if (typeof ROUTES === "undefined") return;
  const route = ROUTES.find(r => r && r.key === "roulette");
  if (!route || route.__pnRouletteWorkspaceV1) return;
  route.__pnRouletteWorkspaceV1 = true;

  const R = '.content.pn-r3-content[data-bw-rl]';
  const TOP = '.topbar:has(+ .content.pn-r3-content[data-bw-rl])';
  const SANS = "'IBM Plex Sans',system-ui,-apple-system,'Segoe UI',sans-serif";

  const KEEP = new Set(["CPU","GPU","RAM","PSU","SSD","HDD","RGB","USB","PC","RNG","RSD","EUR","ID","OK","ROI","AMD","NVIDIA","INTEL"]);
  const PROPER = {PROFITNODE:"ProfitNode", OMNISSIAH:"Omnissiah", BLOODWORKS:"Bloodworks"};
  function sentence(text){
    const s = String(text == null ? "" : text);
    if (!/[A-Z]{2,}/.test(s)) return s;
    let first = true;
    return s.replace(/[A-Za-z0-9][A-Za-z0-9'’]*/g, w => {
      const up = w.toUpperCase();
      let out;
      if (w !== up || w.length < 2) out = w;
      else if (/^\d+(ST|ND|RD|TH)$/.test(up)) out = w.toLowerCase();
      else if (PROPER[up]) out = PROPER[up];
      else if (KEEP.has(up) || /\d/.test(w)) out = w;
      else out = w.toLowerCase();
      if (first && /^[a-z]/.test(out)) out = out.charAt(0).toUpperCase() + out.slice(1);
      first = false;
      return out;
    }).replace(/([.!?]\s+)([a-z])/g, (_m, a, b) => a + b.toUpperCase());
  }
  function retitle(el){
    if (!el) return;
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) n.nodeValue = sentence(n.nodeValue);
      else if (n.nodeType === 1 && !/^(svg|input|select|textarea|option)$/i.test(n.nodeName) && !n.hasAttribute("data-pn-r3-cooldown")) retitle(n);
    });
  }
  const LABEL_SEL = [
    ".topbar h1", ".topbar .sub", ".pn-roulette-blessing span", ".pn-roulette-blessing b", ".pn-r3-stats span", ".pn-r3-stage-strip b", ".pn-r3-tabs button",
    ".pn-r3-controls label>span", ".panel-head h2", ".pn-r3-state", ".pn-r3-spin", ".pn-r3-legend", ".pn-r3-protocol-key span",
    ".pn-r3-terminal span", ".pn-r3-terminal b", ".pn-r3-terminal small", ".pn-r3-protocol-title span", ".pn-r3-protocol-title b", ".pn-r3-protocol-title small",
    ".pn-r3-split span", ".pn-r3-actions .btn", ".pn-r3-notice", ".pn-r3-doctrine-locked b", ".pn-r3-doctrine-locked span",
    ".pn-r3-awaiting-head span", ".pn-r3-awaiting-head b", ".pn-r3-awaiting-split span", ".pn-r3-result-form label>span", ".pn-r3-result-form .btn",
    ".pn-r3-result-hint", "thead th", "tbody td:not(.pn-r3-reason):not(.mono)", ".pn-r3-result", ".pn-r3-panel .btn"
  ].join(",");

  const prevRender = route.render;
  route.render = function(){
    const html = String(prevRender.apply(this, arguments));
    try {
      const tpl = document.createElement("template");
      tpl.innerHTML = html;
      const root = tpl.content.querySelector(".content.pn-r3-content");
      if (!root) return html;
      root.setAttribute("data-bw-rl", "1");
      tpl.content.querySelectorAll(LABEL_SEL).forEach(retitle);
      // numbered steps instead of the ASCII marks
      root.querySelectorAll(".pn-r3-stage-strip > div").forEach((step, i) => {
        const mark = step.querySelector("span");
        if (!mark) return;
        mark.textContent = step.classList.contains("done") ? "✓" : step.classList.contains("blocked") ? "–" : String(i + 1);
      });
      // second wheel: say why it is idle
      const dormant = root.querySelector(".pn-r3-panel.pn-r3-dormant .pn-r3-stage");
      if (dormant && !dormant.querySelector(".pn-rl-lock")){
        const note = document.createElement("div");
        note.className = "pn-rl-lock";
        note.textContent = state.rouletteVerdict && state.rouletteVerdict !== "BET" ? "Not needed this round" : "Unlocks when the judgement lands on Bet";
        dormant.appendChild(note);
      }
      return tpl.innerHTML;
    } catch (_e) { return html; }
  };

  const style = document.createElement("style");
  style.id = "pn-roulette-workspace-v1";
  style.textContent = `
    ${R}{
      --ws-card:#181320;--ws-field:rgba(255,255,255,.035);--ws-line:rgba(255,255,255,.075);--ws-line-2:rgba(255,255,255,.12);
      --ws-text:#f4f0f8;--ws-mute:#9b92a6;--ws-dim:#c9c1d2;--ws-ok:#3ecf7e;--ws-warn:#f2c94c;--ws-bad:#ff6b6b;--ws-accent:#ff2349;--rl-purple:#b25cff;
      display:flex!important;flex-direction:column;gap:16px;padding:20px clamp(16px,2.2vw,32px) 48px!important;max-width:none!important;min-height:calc(100vh - 82px);
      background:rgba(16,12,22,.95)!important;color:var(--ws-text);font-family:${SANS}}
    ${R}>*{flex:none;width:100%;max-width:1240px;margin:0 auto!important;box-sizing:border-box}
    ${R} *{font-family:${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;text-shadow:none!important}
    ${R} .pn-r3-header{display:none!important}

    /* ---------- header ---------- */
    ${TOP}{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:14px clamp(16px,2.2vw,32px)!important;
      background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    ${TOP}:before,${TOP}:after{content:none!important;display:none!important}
    ${TOP} h1{margin:0!important;font:600 24px/1.15 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    ${TOP} h1:before,${TOP} h1:after{content:none!important;display:none!important}
    ${TOP} .sub{margin:4px 0 0!important;font:400 13px/1.3 ${SANS}!important;letter-spacing:0!important;word-spacing:normal!important;text-transform:none!important;color:#9b92a6!important}

    /* ---------- blessing banner ---------- */
    ${R} .pn-roulette-blessing{display:flex!important;align-items:center;justify-content:space-between;gap:12px 20px;min-height:0!important;padding:11px 18px!important;
      border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:hidden;animation:none!important}
    ${R} .pn-roulette-blessing:before,${R} .pn-roulette-blessing:after{content:none!important;display:none!important}
    ${R} .pn-roulette-blessing span{font:400 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important;padding:0!important}
    ${R} .pn-roulette-blessing b{font:600 14px/1.3 ${SANS}!important;color:var(--ws-text)!important;text-align:center;animation:none!important}

    /* ---------- the three figures ---------- */
    ${R} .pn-r3-stats{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:12px!important;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;clip-path:none!important}
    ${R} .pn-r3-stats>div{min-width:0;margin:0!important;padding:16px 20px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;
      box-shadow:none!important;clip-path:none!important;display:flex;flex-direction:column;gap:6px;grid-row:auto!important;grid-column:auto!important;min-height:0!important}
    ${R} .pn-r3-stats>div:before,${R} .pn-r3-stats>div:after{content:none!important;display:none!important}
    ${R} .pn-r3-stats span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-stats b{font:600 28px/1.15 ${SANS}!important;color:var(--ws-text)!important;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
    ${R} .pn-r3-stats b.pos{color:var(--ws-ok)!important}${R} .pn-r3-stats b.neg{color:var(--ws-bad)!important}${R} .pn-r3-stats b.zero{color:var(--ws-text)!important}

    /* ---------- steps ---------- */
    ${R} .pn-r3-stage-strip{display:grid!important;grid-template-columns:repeat(5,minmax(0,1fr))!important;gap:0!important;padding:0!important;margin-bottom:0!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;
      background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;overflow:hidden;position:relative}
    ${R} .pn-r3-stage-strip:before,${R} .pn-r3-stage-strip:after{content:none!important;display:none!important}
    ${R} .pn-r3-stage-strip>div{position:relative;display:flex!important;align-items:center;gap:10px;min-height:0!important;padding:13px 16px!important;border:0!important;border-right:1px solid var(--ws-line)!important;
      background:none!important;box-shadow:none!important;clip-path:none!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-stage-strip>div:last-child{border-right:0!important}
    ${R} .pn-r3-stage-strip>div:before,${R} .pn-r3-stage-strip>div:after{content:none!important;display:none!important}
    ${R} .pn-r3-stage-strip>div>span{display:inline-grid!important;place-items:center;width:22px;height:22px;flex:none;border:1px solid var(--ws-line-2)!important;border-radius:50%!important;background:none!important;
      font:500 12px/1 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-stage-strip>div>b{font:500 13.5px/1.3 ${SANS}!important;color:inherit!important}
    ${R} .pn-r3-stage-strip>div.done{color:var(--ws-ok)!important}
    ${R} .pn-r3-stage-strip>div.done>span{border-color:rgba(62,207,126,.5)!important;background:rgba(62,207,126,.12)!important;color:var(--ws-ok)!important}
    ${R} .pn-r3-stage-strip>div.current{color:var(--ws-text)!important;background:rgba(255,255,255,.035)!important;box-shadow:inset 0 -2px 0 var(--ws-accent)!important}
    ${R} .pn-r3-stage-strip>div.current>span{border-color:var(--ws-accent)!important;background:rgba(255,35,73,.16)!important;color:#fff!important}
    ${R} .pn-r3-stage-strip>div.blocked{color:#5d5666!important}

    /* ---------- chamber / results tabs ---------- */
    ${R} .pn-r3-tabs{display:inline-flex!important;width:fit-content!important;max-width:none!important;margin:0 auto 0 max(0px,calc((100% - 1240px) / 2))!important;border:1px solid var(--ws-line-2)!important;border-radius:8px;overflow:hidden;background:none!important;box-shadow:none!important;gap:0!important}
    ${R} .pn-r3-tabs button{height:34px;padding:0 18px!important;border:0!important;border-radius:0!important;background:transparent!important;color:var(--ws-dim)!important;font:500 13px/1 ${SANS}!important;box-shadow:none!important;clip-path:none!important;cursor:pointer;transition:background .15s ease}
    ${R} .pn-r3-tabs button+button{border-left:1px solid var(--ws-line-2)!important}
    ${R} .pn-r3-tabs button.active{background:rgba(255,35,73,.16)!important;color:#fff!important}
    ${R} .pn-r3-tabs button:hover:not(.active){background:rgba(255,255,255,.05)!important}
    ${R} .pn-r3-tabs button:focus-visible{outline:2px solid #ff5f79;outline-offset:-2px}

    /* ---------- stake ---------- */
    ${R} .pn-r3-controls{display:grid!important;grid-template-columns:minmax(0,1fr) 140px;gap:12px!important;align-items:end}
    ${R} .pn-r3-controls label{display:flex;flex-direction:column;gap:6px}
    ${R} .pn-r3-controls label>span{font:500 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} input,${R} select{height:42px;padding:0 14px;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:var(--ws-field)!important;color:var(--ws-text)!important;
      font:400 15px/1.3 ${SANS}!important;box-shadow:none!important;clip-path:none!important;color-scheme:dark;font-variant-numeric:tabular-nums}
    ${R} input:disabled,${R} select:disabled{opacity:.55}
    ${R} input:focus-visible,${R} select:focus-visible{outline:2px solid #ff5f79;outline-offset:1px}
    ${R} select option{background-color:#1b1623!important;color:#f4eff7!important}

    /* ---------- wheel cards ---------- */
    ${R} .pn-r3-wheel-grid{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:16px!important}
    ${R} section.panel.pn-r3-panel,${R} .pn-r3-panel{border:1px solid var(--ws-line)!important;border-color:var(--ws-line)!important;outline:0!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;filter:none!important;overflow:hidden}
    ${R} .pn-r3-panel:before,${R} .pn-r3-panel:after{content:none!important;display:none!important}
    ${R} .pn-r3-panel>.panel-head{display:flex!important;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px!important;border:0!important;border-bottom:1px solid var(--ws-line)!important;background:none!important;box-shadow:none!important}
    ${R} .pn-r3-panel>.panel-head h2{display:flex;align-items:center;gap:10px;margin:0!important;font:600 15px/1.3 ${SANS}!important;color:var(--ws-text)!important;background:none!important;border:0!important}
    ${R} .pn-r3-panel>.panel-head h2 span{display:inline-grid;place-items:center;min-width:22px;height:22px;border:1px solid var(--ws-line-2);border-radius:50%;font:500 11.5px/1 ${SANS}!important;color:var(--ws-mute)!important;background:none!important}
    ${R} .pn-r3-state{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important;background:none!important;border:0!important}
    ${R} .pn-r3-panel>.panel-body{background:none!important}
    ${R} .pn-r3-stage{display:flex!important;flex-direction:column;align-items:center;gap:14px;padding:24px 20px 22px!important}
    ${R} .pn-r3-wheel-shell{margin:0 auto}
    ${R} .pn-r3-panel.pn-r3-dormant .pn-r3-wheel-shell{opacity:.5;filter:saturate(.7)}
    ${R} .pn-r3-panel.pn-r3-locked-wheel .pn-r3-wheel-shell{opacity:.8}
    ${R} .pn-r3-legend,${R} .pn-r3-protocol-key{font:400 12.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important;text-align:center}
    ${R} .pn-r3-protocol-key{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 14px}
    ${R} .pn-r3-protocol-key b{color:var(--ws-dim)!important;font-weight:500}
    ${R} .pn-rl-lock{padding:3px 12px;border:1px dashed var(--ws-line-2);border-radius:999px;font:400 12.5px/1.5 ${SANS}!important;color:var(--ws-mute)!important}

    /* ---------- buttons ---------- */
    ${R} .btn,${R} .pn-r3-spin{height:38px;padding:0 20px!important;border:1px solid var(--ws-line-2)!important;border-radius:6px!important;background:transparent!important;color:var(--ws-text)!important;
      font:500 14px/1 ${SANS}!important;box-shadow:none!important;clip-path:none!important;animation:none!important;cursor:pointer;transition:background .15s ease,border-color .15s ease,transform .15s ease}
    ${R} .btn:hover:not(:disabled){background:rgba(255,255,255,.06)!important;border-color:rgba(255,255,255,.22)!important}
    ${R} .btn-primary,${R} .pn-r3-spin{background:var(--ws-accent)!important;border-color:var(--ws-accent)!important;color:#fff!important;min-width:200px}
    ${R} .btn-primary:hover:not(:disabled){background:#ff3d5f!important;border-color:#ff3d5f!important;transform:translateY(-1px)}
    ${R} .btn:disabled,${R} .pn-r3-spin:disabled{background:rgba(255,255,255,.03)!important;border-color:var(--ws-line-2)!important;color:#8b8394!important;cursor:not-allowed;transform:none;opacity:1!important}
    ${R} .btn:focus-visible{outline:2px solid #ff5f79;outline-offset:2px}

    /* ---------- result terminal ---------- */
    ${R} .pn-r3-result-zone{display:flex!important;flex-direction:column;gap:12px;padding:0!important;border:0!important;background:none!important;box-shadow:none!important;overflow:visible}
    ${R} .pn-r3-result-zone:before,${R} .pn-r3-result-zone:after{content:none!important;display:none!important}
    ${R} .pn-r3-result-zone>*{width:100%;max-width:none;margin:0!important}
    ${R} .pn-r3-terminal,${R} .pn-r3-protocol-terminal{display:flex!important;flex-direction:column;gap:6px;padding:20px 24px!important;border:1px solid var(--ws-line)!important;border-radius:8px!important;background:var(--ws-card)!important;box-shadow:none!important;clip-path:none!important;min-height:0!important;overflow:hidden}
    ${R} .pn-r3-terminal,${R} .pn-r3-protocol-terminal,${R} .pn-r3-protocol-title{align-items:flex-start!important;justify-content:flex-start!important;text-align:left!important}
    ${R} .pn-r3-protocol-title{display:flex;flex-direction:column;gap:6px}
    ${R} .pn-r3-protocol-terminal>.pn-r3-split{width:100%;max-width:640px}
    ${R} .pn-r3-terminal:before,${R} .pn-r3-terminal:after,${R} .pn-r3-protocol-terminal:before,${R} .pn-r3-protocol-terminal:after{content:none!important;display:none!important}
    ${R} .pn-r3-terminal span,${R} .pn-r3-protocol-title span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-terminal b,${R} .pn-r3-protocol-title b{font:600 26px/1.2 ${SANS}!important;color:var(--ws-text)!important}
    ${R} .pn-r3-terminal small,${R} .pn-r3-protocol-title small{font:400 14px/1.45 ${SANS}!important;color:var(--ws-dim)!important}
    ${R} .pn-r3-terminal.save{border-left:3px solid var(--ws-ok)!important}${R} .pn-r3-terminal.save b{color:var(--ws-ok)!important}
    ${R} .pn-r3-terminal.retreat{border-left:3px solid #7c8494!important}
    ${R} .pn-r3-terminal.bet,${R} .pn-r3-protocol-terminal{border-left:3px solid var(--ws-accent)!important}${R} .pn-r3-terminal.bet b{color:#ff7f95!important}
    ${R} .pn-r3-split,${R} .pn-r3-awaiting-split,${R} .pn-r3-awaiting-head{border:0!important;background:none!important;padding:0!important;box-shadow:none!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}
    ${R} .pn-r3-split>div,${R} .pn-r3-awaiting-split>div,${R} .pn-r3-awaiting-head>div{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border:1px solid var(--ws-line)!important;border-radius:8px;background:rgba(255,255,255,.028)!important;box-shadow:none!important;clip-path:none!important}
    ${R} .pn-r3-split span,${R} .pn-r3-awaiting-split span,${R} .pn-r3-awaiting-head span{font:400 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-split b,${R} .pn-r3-awaiting-split b,${R} .pn-r3-awaiting-head b{font:600 18px/1.3 ${SANS}!important;color:var(--ws-text)!important;font-variant-numeric:tabular-nums}
    ${R} .pn-r3-actions{display:flex;gap:10px;justify-content:flex-start}
    ${R} .pn-r3-actions:empty{display:none}

    /* ---------- notices ---------- */
    ${R} .pn-r3-notice,${R} .pn-r3-doctrine-locked{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;padding:11px 16px!important;border:1px solid var(--ws-line-2)!important;border-radius:8px!important;background:rgba(255,255,255,.03)!important;
      font:400 14px/1.4 ${SANS}!important;color:var(--ws-dim)!important;box-shadow:none!important;clip-path:none!important}
    ${R} .pn-r3-notice.err{border-color:rgba(255,107,107,.5)!important;background:rgba(255,107,107,.08)!important;color:#ff9a9a!important}
    ${R} .pn-r3-notice.ok{border-color:rgba(62,207,126,.45)!important;background:rgba(62,207,126,.08)!important;color:var(--ws-ok)!important}
    ${R} .pn-r3-doctrine-locked{border-color:rgba(242,201,76,.45)!important;background:rgba(242,201,76,.07)!important;color:var(--ws-warn)!important}
    ${R} .pn-r3-doctrine-locked b{font:600 14px/1.4 ${SANS}!important;color:var(--ws-warn)!important}
    ${R} .pn-r3-doctrine-locked span,${R} .pn-r3-doctrine-locked em{font:400 14px/1.4 ${SANS}!important;font-style:normal!important;color:var(--ws-dim)!important;font-variant-numeric:tabular-nums}

    /* ---------- awaiting result and history ---------- */
    ${R} .pn-r3-awaiting{border-color:var(--ws-line-2)!important}
    ${R} .pn-r3-awaiting .panel-body{padding:18px 20px!important}
    ${R} .pn-r3-result-form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr) auto;gap:12px;align-items:end;margin-top:14px}
    ${R} .pn-r3-result-form label{display:flex;flex-direction:column;gap:6px}
    ${R} .pn-r3-result-form label>span{font:500 13px/1.3 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .pn-r3-result-hint{margin-top:12px;font:400 13px/1.5 ${SANS}!important;color:var(--ws-mute)!important}
    ${R} .table-scroll{overflow-x:auto}
    ${R} table{width:100%;border-collapse:collapse;background:none!important}
    ${R} thead th{padding:11px 16px!important;border-bottom:1px solid var(--ws-line)!important;background:none!important;font:500 12.5px/1.3 ${SANS}!important;color:var(--ws-mute)!important;text-align:left;white-space:nowrap}
    ${R} thead th.num,${R} td.num{text-align:right}
    ${R} tbody td{padding:12px 16px!important;border-bottom:1px solid var(--ws-line)!important;background:none!important;font:400 14px/1.4 ${SANS}!important;color:var(--ws-dim)!important;font-variant-numeric:tabular-nums}
    ${R} tbody tr:hover td{background:rgba(255,255,255,.025)!important}
    ${R} tbody td.pos,${R} .pn-r3-result.pos{color:var(--ws-ok)!important}${R} tbody td.neg,${R} .pn-r3-result.neg{color:var(--ws-bad)!important}
    ${R} .pn-r3-reason{color:var(--ws-mute)!important}
    ${R} tr.empty-row td{text-align:center;color:var(--ws-mute)!important;padding:28px!important}

    /* ---------- motion (outcomes only: the rest of the page stays still while a wheel spins) ---------- */
    @keyframes rlPop{0%{opacity:0;transform:translateY(6px) scale(.985)}60%{opacity:1;transform:translateY(0) scale(1.008)}100%{transform:none}}
    ${R} .pn-r3-terminal:not(.idle),${R} .pn-r3-protocol-terminal,${R} .pn-r3-notice{animation:rlPop .4s cubic-bezier(.2,.7,.2,1) both}

    /* ---------- responsive ---------- */
    @media (max-width:980px){
      ${R} .pn-r3-wheel-grid{grid-template-columns:minmax(0,1fr)!important}
      ${R} .pn-r3-stage-strip{grid-template-columns:repeat(5,minmax(0,1fr))!important}
      ${R} .pn-r3-stage-strip>div{flex-direction:column;justify-content:center;text-align:center;gap:6px;padding:10px 6px!important}
      ${R} .pn-r3-stage-strip>div>b{font-size:12px!important}
    }
    @media (max-width:720px){
      ${R}{padding:14px 12px 40px!important}
      ${R} .pn-r3-stats{grid-template-columns:minmax(0,1fr)!important}
      ${R} .pn-r3-stats>div{flex-direction:row;align-items:baseline;justify-content:space-between;padding:12px 16px!important}
      ${R} .pn-r3-stats b{font-size:22px!important}
      ${R} .pn-roulette-blessing{flex-wrap:wrap;justify-content:center;text-align:center}
      ${R} .pn-r3-controls{grid-template-columns:minmax(0,1fr) 110px}
      ${R} .pn-r3-result-form{grid-template-columns:minmax(0,1fr)}
      ${R} .pn-r3-split,${R} .pn-r3-awaiting-split,${R} .pn-r3-awaiting-head{grid-template-columns:minmax(0,1fr)}
    }
    @media (prefers-reduced-motion:reduce){
      ${R} *{animation:none!important;transition:none!important}
    }
  `;
  document.head.appendChild(style);

  globalThis.PN_ROULETTE_WS = {__v1:true, sentence};
  console.info("[PROFITNODE] ROULETTE workspace layer active.");
})();

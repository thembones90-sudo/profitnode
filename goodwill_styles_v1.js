"use strict";
/* GOODWILL stylesheet: one sheet, merged from the stacked layers it grew from (Dec 2026) with no visual change
   (verified by comparing the computed style of every element on every tab at 2560 and 390 px).
   Scope: GOODWILL page only. Most rules sit under .pn-gw (the page root). Part states: --gw-have / --gw-pend / --gw-miss. */
(function installGoodwillStyles(){
  if(typeof document==="undefined"||document.getElementById("pn-goodwill-style"))return;
  const style=document.createElement("style");style.id="pn-goodwill-style";
  style.textContent=`
.pn-gw{color:var(--gw-ink);font-family:'IBM Plex Sans',system-ui,sans-serif;font-size:14px}
.gw-title{display:inline-flex;align-items:center;gap:12px}
.gw-heart{width:1em;height:1em;fill:rgba(255,138,160,.16);stroke:var(--gw-rose,#ff8aa0);stroke-width:1.6;vertical-align:-.12em}
.pn-gw .gw-wrap{max-width:1880px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}
.pn-gw .gw-wrap>*{min-width:0}
.pn-gw button,.pn-gw input,.pn-gw select{font:inherit;color:inherit}
.pn-gw input,.pn-gw select{background:#0e0a13;border:1px solid var(--gw-line2);border-radius:8px;padding:7px 10px;min-width:0;width:100%;box-sizing:border-box}
.pn-gw textarea{color:inherit;font:inherit;background:#0e0a13;border:1px solid var(--gw-line2);border-radius:8px;padding:7px 10px;min-width:0;width:100%;box-sizing:border-box}
.pn-gw input:focus-visible,.pn-gw select:focus-visible,.pn-gw textarea:focus-visible,.pn-gw button:focus-visible{outline:2px solid var(--gw-rose);outline-offset:2px}
.gw-tabs{display:flex;flex-wrap:wrap;align-items:center}
.gw-tab{border:0;background:transparent;cursor:pointer;font-weight:500}
.gw-tabs-end{margin-left:auto;display:flex;gap:10px;align-items:center;padding-right:4px}
.gw-campsel{display:flex;gap:8px;align-items:center;color:var(--gw-dim);font-size:13px}
.gw-campsel select{width:auto}
.gw-card{padding:18px 20px;min-width:0}
.gw-card h3{margin:0 0 10px;color:var(--gw-ink)}
.gw-sub h3{margin:0 0 10px;font:600 15px/1.3 'IBM Plex Sans',sans-serif;color:var(--gw-ink);letter-spacing:0}
.gw-card h3+.gw-dim{margin:-4px 0 12px}
.gw-count{color:var(--gw-dim);font-weight:500;margin-left:6px;font-size:13px}
.gw-dim{color:var(--gw-dim)!important;font-size:.92em}
.gw-zero{color:#4b4455}
.gw-bad{color:var(--gw-miss)}
.gw-kicker{display:block}
.gw-hero{display:grid;gap:18px}
.gw-hero-head{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px 40px}
.gw-goal{display:flex;flex-wrap:wrap;gap:18px;color:var(--gw-soft);align-items:baseline}
.gw-goal b{color:var(--gw-ink);font-size:1.25em;margin-right:4px}
.gw-statrow{display:flex;flex-wrap:wrap;gap:0;border:1px solid var(--gw-line);overflow:hidden}
.gw-statrow span{display:grid;gap:3px;min-width:96px;padding:10px 16px;color:var(--gw-dim);font-size:12px}
.gw-statrow span+span{border-left:1px solid var(--gw-line)}
.gw-statrow b{color:var(--gw-ink)}
.gw-statrow .is-zero b{color:#5b5366}
.gw-fleet{display:grid}
.gw-tile{display:grid;align-content:start;text-align:left;cursor:pointer;color:var(--gw-ink);transition:border-color .15s,transform .15s}
.gw-tile.is-stretch{border-style:dashed}
.gw-tile.is-empty:hover{transform:none}
.gw-tile-top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.gw-tile-stage{color:var(--gw-soft);font-size:12.5px}
.gw-tile-foot{color:var(--gw-dim);font-size:12px}
.gw-track{display:grid;grid-auto-flow:column;gap:3px}
.gw-track i{height:4px;border-radius:2px;background:rgba(255,255,255,.08)}
.gw-track i.on{background:var(--gw-rose)}
.is-delivered .gw-track i.on{background:var(--gw-have)}
.gw-dots{display:flex;flex-wrap:wrap;gap:4px}
.gw-dots i,.gw-legend i{width:10px;height:10px;border-radius:3px;display:inline-block}
.d-tested{background:var(--gw-have);box-shadow:0 0 6px rgba(62,207,126,.6)}
.d-received{background:rgba(62,207,126,.55)}
.d-pledged{background:var(--gw-pend)}
.d-missing{background:var(--gw-miss)}
.d-blocked{background:#7a3141}
.gw-legend{display:flex;flex-wrap:wrap;gap:16px;color:var(--gw-dim);font-size:12px}
.gw-legend span{display:inline-flex;align-items:center;gap:6px}
.gw-cols2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:18px}
.gw-cols3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
.gw-feeds{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:18px}
.gw-allclear{display:flex;align-items:center;gap:10px;margin:0;padding:12px 16px;border:1px dashed var(--gw-line2);border-radius:12px;color:var(--gw-dim);font-size:13px}
.gw-short,.gw-list,.gw-mini{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.gw-short{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}
.gw-short li{display:flex;gap:12px;align-items:flex-start;padding:12px 14px;border:1px solid rgba(255,93,108,.28);background:rgba(255,93,108,.06)}
.gw-short li.is-covered{border-color:rgba(62,207,126,.28);background:rgba(62,207,126,.05)}
.gw-short li.is-all{grid-column:1/-1}
.gw-short-n{flex:none;min-width:34px;font:600 26px/1 'IBM Plex Sans',sans-serif;color:var(--gw-miss);font-variant-numeric:tabular-nums}
.gw-short-n small{font-size:13px;margin-left:1px}
.is-covered .gw-short-n{color:var(--gw-have)}
.gw-okmark{font-size:22px}
.gw-short-body{display:grid;gap:3px;min-width:0}
.gw-short-body b{font-weight:600}
.gw-short-rigs{color:var(--gw-dim);font-size:12.5px}
.gw-note{font-size:12px;color:var(--gw-soft)}
.gw-list li{display:flex;justify-content:space-between;gap:12px;align-items:baseline;padding:8px 0;border-bottom:1px solid var(--gw-line)}
.gw-list li:last-child{border-bottom:0}
.gw-mini li{font-size:13px;color:var(--gw-soft)}
.gw-table{width:100%;border-collapse:collapse;font-size:13.5px}
.pn-gw table.gw-table{min-width:0!important}
.gw-table th,.gw-table td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--gw-line);vertical-align:top}
.gw-table thead th{font:600 11px 'IBM Plex Sans',sans-serif;letter-spacing:.04em;color:var(--gw-dim);border-bottom:1px solid var(--gw-line2)}
.gw-cov td{font-variant-numeric:tabular-nums;text-align:right;color:var(--gw-soft)}
.gw-cov thead th:not(:first-child){text-align:right}
.gw-cov tbody th{font-weight:500;min-width:150px}
.gw-covbar{display:flex;height:4px;margin-top:6px;border-radius:2px;overflow:hidden;background:rgba(255,93,108,.22)}
.gw-covbar i{display:block;height:100%}
.b-tested{background:var(--gw-have)}
.b-received{background:rgba(62,207,126,.5)}
.b-pledged{background:var(--gw-pend)}
.gw-key{display:inline-block;width:10px;height:4px;border-radius:2px;margin:0 4px 2px 6px;vertical-align:middle}
.gw-chip{display:inline-flex;align-items:center;gap:5px;border-radius:999px;border:1px solid currentColor;font:600 11.5px/1.5 'IBM Plex Sans',sans-serif;white-space:nowrap}
.gw-chip.gw-ok,.gw-chip.gw-here,.gw-chip.gw-st-have{color:var(--gw-have);background:rgba(62,207,126,.08)}
.gw-chip.gw-wait,.gw-chip.gw-st-pending{color:var(--gw-pend);background:rgba(242,201,76,.08)}
.gw-chip.gw-bad,.gw-chip.gw-st-missing{color:var(--gw-miss);background:rgba(255,93,108,.08)}
.gw-chip.gw-dim,.gw-chip.gw-st-optional{color:var(--gw-dim);border-color:var(--gw-line2);background:transparent}
.gw-btn{border:1px solid var(--gw-line2);background:rgba(255,255,255,.03);padding:7px 14px;cursor:pointer;font-weight:600;color:var(--gw-ink);white-space:nowrap}
.gw-btn:hover{border-color:rgba(255,255,255,.3)}
.gw-btn.gw-danger{border-color:rgba(255,93,108,.45);color:#ffaab3;background:transparent}
.gw-file{display:inline-flex;align-items:center}
.gw-link{border:0;background:none;color:var(--gw-soft);text-decoration:underline;text-decoration-color:rgba(255,255,255,.25);text-underline-offset:3px;cursor:pointer;padding:0 2px;font-size:12.5px}
.gw-link:hover{color:var(--gw-ink)}
.gw-link-bad{color:#ffaab3}
.gw-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px}
.gw-form h3{margin-bottom:14px}
.gw-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 14px}
.gw-grid label{display:grid;gap:5px;font-size:12px;color:var(--gw-dim)}
.gw-grid fieldset{color:var(--gw-dim);font-size:12px;border:1px solid var(--gw-line);border-radius:10px;padding:10px 12px;display:flex;flex-wrap:wrap;gap:14px}
.gw-wide{grid-column:1/-1}
.gw-span2{grid-column:span 2}
.gw-tick{display:flex!important;align-items:center;gap:8px;color:var(--gw-soft)!important;font-size:13px!important}
.gw-tick input{width:auto}
.gw-newdonor{display:none!important}
.is-newdonor .gw-newdonor{display:grid!important}
.gw-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.pn-gw .gw-bar select{width:auto!important;min-width:150px;flex:0 0 auto}
.pn-gw .gw-bar input{width:auto;min-width:220px;flex:1 1 220px}
.gw-fchips{display:flex;flex-wrap:wrap;gap:6px}
.gw-fchip{border:1px solid var(--gw-line2);background:transparent;border-radius:999px;padding:5px 12px;cursor:pointer;color:var(--gw-soft);font-size:12.5px}
.gw-fchip.is-on,.gw-fchip[aria-pressed="true"]{background:rgba(255,138,160,.12);border-color:rgba(255,138,160,.4);color:#ffd6de}
.gw-flush{overflow-x:auto}
.gw-don td:first-child{min-width:240px}
.gw-cat{display:block;color:var(--gw-dim);font:600 10.5px 'IBM Plex Mono',monospace;letter-spacing:.1em;text-transform:uppercase;margin-bottom:2px}
.gw-don tbody tr:hover td{background:rgba(255,255,255,.02)}
.gw-rowact{white-space:nowrap;text-align:right}
.gw-inline{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}
.gw-inline label{display:grid;gap:3px;font-size:12px;color:var(--gw-dim)}
.gw-inline input{width:auto}
.gw-notice{padding:11px 16px;border:1px solid rgba(255,93,108,.5);border-radius:10px;background:rgba(255,93,108,.08);color:#ffb8bf}
.gw-okmsg{padding:10px 16px;border:1px solid rgba(62,207,126,.35);border-radius:10px;background:rgba(62,207,126,.06);color:#a6ecc4}
.gw-rigs{display:grid;gap:16px}
.gw-riglist{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.gw-rigcard{display:grid;gap:8px;align-content:start;text-align:left;border:1px solid var(--gw-line);cursor:pointer;color:var(--gw-ink);transition:border-color .15s}
.gw-rigcard:hover{border-color:rgba(255,255,255,.25)}
.gw-rigcard.is-done{opacity:.8}
.gw-rigcard-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px}
.gw-rigcount{font-variant-numeric:tabular-nums;color:var(--gw-soft);font-weight:600}
.gw-miss{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-newrig{display:flex;align-items:center;justify-content:center;gap:8px;min-height:96px;border:1px dashed var(--gw-line2);border-radius:12px;background:transparent;color:var(--gw-soft);cursor:pointer;font-weight:600}
.gw-newrig span{font-size:20px;line-height:1}
.gw-newrig:hover{border-color:rgba(255,138,160,.5);color:var(--gw-ink)}
.gw-rigdetail{display:grid;gap:16px}
.gw-righead{display:flex;flex-wrap:wrap;align-items:flex-end}
.gw-stage{display:flex;gap:8px;align-items:flex-end}
.gw-stage label{display:grid;gap:3px;font-size:12px;color:var(--gw-dim)}
.gw-stage select{width:auto}
.gw-steps{list-style:none;margin:0;padding:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
.gw-steps li{display:grid;gap:7px;color:var(--gw-dim);font-size:12px;min-width:0}
.gw-steps li i{border-radius:3px;background:rgba(255,255,255,.08)}
.gw-steps li span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-steps li.is-done i{background:rgba(255,138,160,.55)}
.gw-steps li.is-done{color:var(--gw-soft)}
.gw-steps li.is-now i{background:var(--gw-rose);box-shadow:0 0 10px rgba(255,138,160,.55)}
.gw-steps li.is-now{color:var(--gw-ink);font-weight:600}
.gw-notes{white-space:pre-wrap;color:var(--gw-soft);font-size:13.5px;margin:0}
.gw-build{display:grid;grid-template-columns:minmax(0,1fr) minmax(280px,360px);gap:16px;align-items:start}
.gw-side{display:grid;gap:16px;position:sticky;top:12px}
.gw-comps{overflow:hidden}
.gw-comps-head{display:flex;justify-content:space-between;align-items:baseline;padding:14px 20px 6px}
.gw-comps-head h3{margin:0}
.gw-compgroup h4{display:flex;justify-content:space-between;align-items:center;gap:10px;margin:0;padding:14px 20px 8px}
.gw-gcount{display:flex;gap:10px;font:600 11.5px 'IBM Plex Sans',sans-serif;letter-spacing:0;text-transform:none}
.g-have{color:var(--gw-have)}
.g-pending{color:var(--gw-pend)}
.g-missing{color:var(--gw-miss)}
.gw-comp{--c:var(--gw-dim);position:relative;display:grid;grid-template-columns:minmax(150px,200px) 128px minmax(0,1fr) 150px;gap:14px;align-items:center;padding:12px 20px 12px 23px;border-top:1px solid var(--gw-line)}
.gw-comp:before{content:"";position:absolute;left:0;background:var(--c)}
.gw-comp.s-have{--c:var(--gw-have)}
.gw-comp.s-pending{--c:var(--gw-pend)}
.gw-comp.s-missing{--c:var(--gw-miss)}
.gw-comp.s-optional,.gw-comp.s-off{--c:transparent;background:none;padding-top:8px;padding-bottom:8px}
.gw-comp.s-optional:before,.gw-comp.s-off:before{background:rgba(255,255,255,.06)}
.gw-comp-id{display:flex;align-items:center;gap:10px;min-width:0}
.gw-comp-ico{flex:none;display:grid;place-items:center;color:var(--c);background:color-mix(in srgb,var(--c) 14%,rgba(255,255,255,.03));border:1px solid color-mix(in srgb,var(--c) 35%,transparent)}
.s-optional .gw-comp-ico,.s-off .gw-comp-ico{color:var(--gw-dim);background:rgba(255,255,255,.03);border-color:var(--gw-line)}
.gw-comp-name{display:grid;gap:4px;min-width:0}
.gw-comp-name b{font-weight:600;font-size:14.5px}
.s-optional .gw-comp-name b,.s-off .gw-comp-name b{color:var(--gw-soft);font-weight:500}
.gw-rambar{display:block;width:90px;height:4px;border-radius:2px;background:rgba(255,93,108,.25);overflow:hidden}
.gw-rambar i{display:block;height:100%;background:var(--gw-have)}
.gw-ramtxt{font-size:11.5px;color:var(--gw-dim)}
.gw-comp-state{display:grid;gap:4px;justify-items:start}
.gw-comp-state small{font-size:11.5px;color:var(--gw-dim)}
.gw-comp-part{display:grid;gap:6px;min-width:0}
.gw-assigned{display:flex;align-items:center;gap:10px;min-width:0}
.gw-pip{flex:none;width:8px;height:8px;border-radius:50%;background:var(--gw-dim)}
.t-have .gw-pip{background:var(--gw-have)}
.t-pending .gw-pip{background:var(--gw-pend)}
.t-missing .gw-pip{background:var(--gw-miss)}
.gw-part{display:grid;gap:2px;min-width:0;flex:1}
.gw-part b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-part b small{color:var(--gw-dim);font-weight:500}
.gw-part-meta{font-size:12px;color:var(--gw-dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-assign{display:flex;flex-wrap:nowrap;gap:8px;align-items:center;min-width:0}
.gw-assign select{flex:1 1 auto;min-width:0}
.gw-assign input{width:64px;flex:none}
.gw-none{font-size:12.5px;color:var(--gw-dim)}
.s-missing .gw-none{color:#ff9aa4}
.gw-comp-need .gw-mode{padding:5px 8px;font-size:12.5px;color:var(--gw-soft);background:transparent;border-color:var(--gw-line)}
.gw-ready{display:grid;gap:12px}
.gw-ready-bar{display:flex;height:10px;border-radius:5px;overflow:hidden;background:rgba(255,255,255,.06)}
.gw-ready-bar i{display:block;height:100%}
.gw-ready-bar .g-have{background:var(--gw-have)}
.gw-ready-bar .g-pending{background:var(--gw-pend)}
.gw-ready-bar .g-missing{background:var(--gw-miss)}
.gw-ready-n{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.gw-ready-n span{display:grid;gap:2px;font-size:12px;padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.03);border:1px solid var(--gw-line)}
.gw-ready-n b{font:600 24px/1 'IBM Plex Sans',sans-serif;font-variant-numeric:tabular-nums}
.gw-ready p{margin:0}
.gw-sub{border-top:1px solid var(--gw-line);margin-top:14px;padding-top:12px}
.gw-warn{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.gw-warn li{padding:8px 10px;border-radius:8px;font-size:13px;border-left:3px solid var(--gw-line2);background:rgba(255,255,255,.03)}
.gw-w-fail{border-left-color:var(--gw-miss)!important;color:#ffc2c8}
.gw-w-warn{border-left-color:var(--gw-pend)!important;color:#f3dca8}
.gw-w-info{border-left-color:#7f9cff!important;color:var(--gw-soft)}
.gw-deliver h3{margin-bottom:8px}
.gw-deliver p{margin:0}
.gw-check{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.gw-check li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0;border-bottom:1px solid var(--gw-line);font-size:13.5px}
.gw-check li:last-child{border-bottom:0}
.gw-seg{display:inline-flex;border:1px solid var(--gw-line2);border-radius:8px;overflow:hidden;flex:none}
.gw-segb{border:0;background:transparent;padding:4px 10px;font-size:12px;color:var(--gw-dim);cursor:pointer}
.gw-segb+.gw-segb{border-left:1px solid var(--gw-line2)}
.gw-segb[aria-pressed="true"].gw-s-na{background:rgba(255,255,255,.1);color:var(--gw-ink)}
.gw-off{margin:0;color:var(--gw-dim)}
.gw-off summary{cursor:pointer;font-size:13px;padding:12px 20px;border-top:1px solid var(--gw-line)}
.gw-hall{display:grid}
.gw-person{border:1px solid var(--gw-line);display:grid;align-content:start}
.gw-person header{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.gw-person header b{font-size:15px}
.gw-person.is-anon header b{color:var(--gw-soft);font-style:italic}
.gw-roles{display:flex;flex-wrap:wrap;gap:4px}
.gw-delivered header{margin-bottom:8px}
.gw-delivered p{margin:8px 0 0}
.gw-lead{margin:0}
.gw-links{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:6px}
.gw-links a,.gw-list a{color:#e0d6e6}
.gw-summary{width:100%;font:12.5px/1.5 'IBM Plex Mono',monospace}
.gw-empty{text-align:center;padding:48px 18px}
.gw-empty-mark .gw-heart{width:56px;height:56px}
.gw-empty h2{letter-spacing:.04em;margin:12px 0 8px}
.gw-empty p{color:var(--gw-soft);max-width:620px;margin:0 auto 14px}
.gw-import details{margin-top:6px}
.gw-import summary{cursor:pointer;color:var(--gw-soft);font-size:13px}
@media (min-width:2200px){
  .pn-gw{font-size:15px}
  .gw-table{font-size:14.5px}
}
@media (max-width:1500px){
  .gw-build{grid-template-columns:minmax(0,1fr)}
  .gw-side{position:static;grid-template-columns:repeat(auto-fit,minmax(260px,1fr))}
}
@media (max-width:1280px){
  .gw-cols3{grid-template-columns:1fr 1fr}
  .gw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .gw-cols2{grid-template-columns:minmax(0,1fr)}
  .gw-comp{grid-template-columns:minmax(140px,180px) 118px minmax(0,1fr)}
  .gw-comp-need{grid-column:3;justify-self:end;width:150px}
}
@media (max-width:980px){
  .gw-cols3{grid-template-columns:minmax(0,1fr)}
  .gw-tabs-end{margin-left:0}
  .gw-steps{grid-auto-flow:row;grid-template-columns:repeat(4,minmax(0,1fr))}
}
@media (max-width:720px){
  .gw-tabs-end,.gw-campsel{flex-wrap:wrap;min-width:0;max-width:100%}
  .pn-gw .gw-campsel select{max-width:100%}
  .gw-grid{grid-template-columns:1fr}
  .gw-span2{grid-column:auto}
  .gw-short{grid-template-columns:1fr}
  .gw-comp{grid-template-columns:minmax(0,1fr) auto;padding:12px 14px 12px 17px;gap:10px}
  .gw-comp-part{grid-column:1/-1}
  .gw-comp-need{grid-column:1/-1;justify-self:stretch;width:auto}
  .gw-don thead{display:none}
  .gw-don,.gw-don tbody{display:block;width:100%}
  .gw-don tr{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;padding:10px 4px;border-bottom:1px solid var(--gw-line)}
  .gw-don td{border:0}
  .gw-don td:first-child{grid-column:1/-1;min-width:0}
  .gw-rowact{grid-column:1/-1;text-align:left}
  .gw-cov{font-size:12px}
  .gw-cov th,.gw-cov td{padding:6px 4px}
  .gw-cov tbody th{min-width:0}
  .gw-check li,.gw-assign{flex-wrap:wrap}
  .gw-assign select{flex-basis:100%}
  .gw-statrow span+span{border-left:0}
  .gw-statrow{border:0;gap:6px}
  .gw-statrow span{padding:8px 10px;flex:1 1 30%;min-width:0;border:1px solid var(--gw-line);border-radius:10px}
  .gw-steps{grid-template-columns:repeat(3,minmax(0,1fr))}
  .gw-riglist{grid-template-columns:minmax(0,1fr)}
  .gw-tile,.gw-rigcard{min-width:0}
  .gw-tile-top b,.gw-rigname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
}
.gw-righead .gw-fillbtn{align-self:flex-end}
.gw-fill{border-color:rgba(255,138,160,.4);background:linear-gradient(180deg,rgba(255,138,160,.07),var(--gw-card))}
.gw-fill-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.gw-fill-list li{display:grid;grid-template-columns:32px minmax(110px,160px) 20px minmax(0,1fr);gap:10px;align-items:center;padding:8px 12px;border-radius:10px;border:1px solid var(--gw-line);--c:var(--gw-have);background:linear-gradient(90deg,color-mix(in srgb,var(--c) 10%,transparent),transparent 60%)}
.gw-fill-list li.t-pending{--c:var(--gw-pend)}
.gw-fill-list .gw-comp-ico{width:28px;height:28px}
.gw-fill-arrow{color:var(--gw-dim)}
.gw-fill-skip{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:4px;font-size:12.5px;color:var(--gw-dim)}
.gw-fill-skip b{color:#ff9aa4;font-weight:600;margin-right:4px}
.gw-testbtns{display:inline-flex;border:1px solid var(--gw-line2);border-radius:8px;overflow:hidden;flex:none}
.gw-tb{border:0;background:transparent;padding:4px 10px;font-size:12px;font-weight:600;cursor:pointer;color:var(--gw-soft)}
.gw-tb+.gw-tb{border-left:1px solid var(--gw-line2)}
.gw-tb.is-pass:hover{background:rgba(62,207,126,.18);color:#a6ecc4}
.gw-tb.is-fail:hover{background:rgba(255,93,108,.18);color:#ffb8bf}
.gw-firstbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding:10px 16px;border:1px solid rgba(255,138,160,.3)}
.gw-firstbar b{letter-spacing:.05em}
.gw-firstbar .gw-btn{margin-left:auto;padding:5px 12px}
.gw-balance-toolbar{display:flex;align-items:center;gap:12px;margin:12px 0}
.gw-balance-head{display:flex;justify-content:space-between;align-items:start;gap:16px}
.gw-balance-head h3{margin:0 0 5px}
.gw-balance-head p{margin:0}
.gw-balance-rigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;margin-top:16px}
.gw-balance-rigs>div{border:1px solid var(--gw-line);border-radius:10px;padding:12px}
.pn-gw .gw-plan-notes{display:grid;gap:5px;margin:8px 0 12px;font-size:13px;line-height:1.45;color:var(--gw-dim);overflow-wrap:anywhere}
.pn-gw .gw-plan-notes b{color:var(--gw-ink)}
.gw-balance-rigs h4{margin:0 0 8px}
.gw-balance-rigs ul{list-style:none;margin:0;padding:0}
.gw-balance-rigs li{display:flex;flex-wrap:wrap;gap:6px 10px;padding:5px 0;border-top:1px solid var(--gw-line);font-size:13px}
.gw-balance-rigs li span:nth-child(2){flex:1;min-width:130px}
@media (max-width:720px){
  .gw-balance-head{flex-direction:column}
  .gw-balance-toolbar{flex-wrap:wrap}
  .gw-balance-rigs{grid-template-columns:minmax(0,1fr)}
}
.gw-next{border-color:rgba(255,138,160,.3)}
.gw-next-head{flex-wrap:wrap;justify-content:space-between}
.gw-next-head h3{letter-spacing:.05em;margin:6px 0 4px}
.gw-next-head p{margin:0}
.gw-next-head .gw-actions{margin-top:0}
.gw-next-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px;margin-top:14px}
.gw-next-cols h4{margin:0 0 8px;font:600 12px 'IBM Plex Sans',sans-serif;letter-spacing:.02em}
.gw-next-cols .gw-mini{gap:5px}
.gw-next-cols b{font-weight:600;color:var(--gw-ink)}
.gw-next-link{border:0;background:none;padding:0;color:var(--gw-ink);font:600 13px 'IBM Plex Sans',sans-serif;text-decoration:underline;text-decoration-color:var(--gw-line2);text-underline-offset:3px;cursor:pointer}
.gw-next-link:hover{text-decoration-color:var(--gw-rose);color:#fff}
.gw-rowmore{display:inline-block;margin-left:10px;text-align:left;vertical-align:middle;color:var(--gw-soft);font-size:12.5px}
.gw-rowmore summary{cursor:pointer;text-decoration:underline;text-decoration-color:var(--gw-line2);text-underline-offset:3px}
.gw-rowmore[open] div{display:flex;gap:10px;justify-content:flex-end;padding-top:8px}
.pn-gw :is(button,select,input,textarea,summary,[tabindex]):focus-visible{outline:2px solid var(--gw-rose);outline-offset:3px}
.gw-comp:focus{outline:2px solid var(--gw-rose);outline-offset:-3px}
.gw-next-rest{margin:14px 0 0;padding-top:10px;border-top:1px solid var(--gw-line)}
.gw-post{display:grid;gap:10px;margin-top:12px}
.gw-post .gw-seg,.gw-thanks .gw-seg{justify-self:start}
.gw-thanks{margin-top:12px;gap:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));align-items:start}
.gw-thanks .gw-seg{grid-column:1/-1}
.gw-thank{display:grid;gap:6px;padding:12px;border:1px solid var(--gw-line);border-radius:10px;background:rgba(0,0,0,.15)}
.gw-thank textarea{font-size:13px;line-height:1.45}
.gw-thank .gw-btn{justify-self:start}
.gw-catchips{display:flex;flex-wrap:wrap;gap:6px}
.gw-catchips .gw-fchip{display:inline-flex;align-items:center;gap:6px}
.gw-catchips .gw-fchip span{color:var(--gw-dim)}
.gw-cathead th{border-bottom:1px solid var(--gw-line2)!important;padding:14px 10px 8px!important;display:table-cell}
.gw-catname{display:inline-flex;align-items:center;gap:10px;color:var(--gw-ink);letter-spacing:0;text-transform:none}
.gw-cathead .gw-comp-ico{width:28px;height:28px}
.gw-cathead .gw-gcount{float:right;margin-top:6px}
.gw-catgroup+.gw-catgroup .gw-cathead th{border-top:10px solid transparent}
.gw-droplist{list-style:none;margin:12px 0 0;padding:0;display:grid;gap:6px}
.gw-droplist .gw-tick{gap:10px}
.gw-droplist .gw-comp-ico{--c:var(--gw-pend);width:26px;height:26px}
@media (max-width:720px){
  .gw-cathead{display:block!important}
  .gw-cathead th{display:block!important;grid-column:1/-1}
  .gw-cathead .gw-gcount{float:none;margin-top:6px}
  .gw-fill-list li{grid-template-columns:28px minmax(0,1fr)}
  .gw-fill-list li .gw-fill-arrow{display:none}
  .gw-fill-list li .gw-part{grid-column:1/-1}
  .gw-firstbar .gw-btn{margin-left:0}
  .gw-assigned{flex-wrap:wrap}
}
.pn-gw .t-poor{--t:var(--pn-t-poor)}
.pn-gw .t-common{--t:var(--pn-t-common)}
.pn-gw .t-uncommon{--t:var(--pn-t-uncommon)}
.pn-gw .t-rare{--t:var(--pn-t-rare)}
.pn-gw .t-epic{--t:var(--pn-t-epic)}
.pn-gw .t-legendary{--t:var(--pn-t-legendary)}
.pn-gw .t-artifact{--t:var(--pn-t-artifact)}
.gw-tierpill{display:inline-flex;align-items:center;gap:4px;flex:none;padding:1px 8px;border-radius:6px;font:700 10.5px/1.6 'IBM Plex Mono',monospace;letter-spacing:.06em;color:var(--t,#9d9d9d);border:1px solid color-mix(in srgb,var(--t,#9d9d9d) 45%,transparent);background:color-mix(in srgb,var(--t,#9d9d9d) 10%,transparent);white-space:nowrap;vertical-align:middle}
.gw-qual{font:700 10.5px/1.6 'IBM Plex Mono',monospace;letter-spacing:.06em;color:var(--t,#9d9d9d)}
.gw-tierpill b,.gw-qual b{color:var(--gw-ink);font-weight:700}
.gw-tierpill.is-none,.gw-qual.is-none{--t:#6f6680;font-weight:500;letter-spacing:0;font-family:'IBM Plex Sans',sans-serif}
.gw-qual{vertical-align:middle;white-space:nowrap;background:color-mix(in srgb,var(--t,#9d9d9d) 10%,transparent);border:1px solid color-mix(in srgb,var(--t,#9d9d9d) 45%,transparent);border-radius:6px;flex:none;gap:4px;align-items:center;display:inline-flex;justify-self:start;font-size:11px;padding:2px 9px}
.gw-gcount .gw-tierpill{margin-left:2px}
.gw-quality{border-color:color-mix(in srgb,var(--t,#888) 35%,var(--gw-line));background:radial-gradient(120% 90% at 100% 0,color-mix(in srgb,var(--t,#888) 12%,transparent),transparent 60%),linear-gradient(180deg,var(--gw-card2),var(--gw-card))}
.gw-qhead{display:flex;gap:16px;align-items:center}
.gw-qhead p{margin:0;color:var(--gw-soft);font-size:13.5px}
.gw-qring{position:relative;flex:none;width:84px;height:84px;display:grid;place-items:center;align-content:center;text-align:center}
.gw-qring svg{position:absolute;inset:0;width:100%;height:100%}
.gw-qring .tr{fill:rgba(0,0,0,.25);stroke:rgba(255,255,255,.08);stroke-width:6}
.gw-qring .fl{fill:none;stroke:var(--t);stroke-width:6;stroke-linecap:round;filter:drop-shadow(0 0 5px color-mix(in srgb,var(--t) 60%,transparent))}
.gw-qring b{position:relative;font:700 24px/1 'IBM Plex Sans',sans-serif}
.gw-qring span{position:relative;margin-top:4px;font:700 9px 'IBM Plex Mono',monospace;letter-spacing:.1em;color:var(--t)}
.gw-qcats{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:7px}
.gw-qcats li{display:grid;grid-template-columns:96px 1fr 28px;gap:10px;align-items:center;font-size:12px;color:var(--gw-dim)}
.gw-qcats i{height:5px;border-radius:3px;background:rgba(255,255,255,.07);overflow:hidden}
.gw-qcats i b{display:block;height:100%;background:var(--t);border-radius:3px}
.gw-qcats em{font-style:normal;text-align:right;color:var(--gw-soft);font-variant-numeric:tabular-nums}
.gw-quality .gw-warn{margin-top:12px}
.gw-qnote{margin:12px 0 0}
.gw-tile .gw-qual,.gw-rigcard .gw-qual{margin-top:-2px}
.pn-gw[data-gw-text="M"] .gw-wrap{zoom:1.16}
.pn-gw[data-gw-text="L"] .gw-wrap{zoom:1.32}
.gw-textsize{display:inline-flex;align-items:flex-end;border:1px solid var(--gw-line2);border-radius:9px;overflow:hidden}
.gw-tsb{border:0;background:transparent;color:var(--gw-dim);cursor:pointer;padding:4px 9px;line-height:1;font-weight:600}
.gw-tsb+.gw-tsb{border-left:1px solid var(--gw-line2)}
.gw-tsb.ts-S{font-size:12px}
.gw-tsb.ts-M{font-size:15px}
.gw-tsb.ts-L{font-size:18px}
.gw-tsb:hover{color:var(--gw-ink)}
.gw-tsb[aria-pressed="true"]{background:rgba(255,138,160,.14);color:#ffd6de}
@media (max-width:900px){
  .pn-gw .gw-wrap{zoom:1!important}
  .gw-textsize{display:none}
}
.content.pn-gw{padding-left:clamp(16px,2vw,40px)!important;padding-right:clamp(16px,2vw,40px)!important}
.gw-assigned{flex-wrap:wrap;row-gap:6px}
.gw-assigned .gw-part{flex:1 1 200px}
@media (min-width:1281px){
  .gw-comp{grid-template-columns:minmax(150px,190px) 120px minmax(0,1fr) 140px}
}
.gw-quick{display:inline-flex;flex-wrap:wrap;gap:8px;align-items:center;margin-left:auto}
.gw-change{padding:4px 12px;font-size:12.5px}
.gw-change.is-on{border-color:rgba(255,138,160,.55);color:#ffd6de;background:rgba(255,138,160,.1)}
.gw-arrived{font-size:12.5px;padding:4px 12px;border-color:rgba(242,201,76,.45);color:#f6dc8a}
.gw-assigned.is-editing{padding-bottom:4px}
.gw-partedit{flex-basis:100%;display:grid;gap:10px;margin:4px 0 6px 18px;padding:12px 14px;border:1px solid rgba(255,138,160,.28);border-radius:10px;background:rgba(0,0,0,.22)}
.gw-pe-row{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.gw-pe-k{width:96px;flex:none;color:var(--gw-dim);font-size:12.5px}
.gw-pe-row .gw-assign{flex:1 1 320px}
.gw-pe-end{padding-top:8px;border-top:1px solid var(--gw-line)}
.gw-pe-end .gw-link{margin-left:auto}
.gw-segb[disabled]{opacity:.4;cursor:default}
.gw-segb[aria-pressed="true"].gw-s-pass{background:rgba(62,207,126,.18);color:#a6ecc4}
.gw-segb[aria-pressed="true"].gw-s-fail{background:rgba(255,93,108,.18);color:#ffb8bf}
@media (max-width:720px){
  .gw-partedit{margin-left:0}
  .gw-pe-k{width:100%}
  .gw-quick{margin-left:0}
}
.pn-gw{--pn-t-artifact:#ecd48a;--pn-t-legendary:#ffa24d;--pn-t-epic:#bc6cff;--pn-t-rare:#52a2ff;--pn-t-uncommon:#3ddc57;--pn-t-common:#e6e8ee;--pn-t-poor:#9d9d9d;--gw-bad:var(--gw-miss);--gw-wait:var(--gw-pend);--gw-here:var(--gw-have);--gw-ok:var(--gw-have);--gw-night:#17121f;--gw-dusk:#211a2c;--gw-dusk2:#1b1525;--gw-ink:#f4ede3;--gw-soft:#cbc1d1;--gw-dim:#8e839b;--gw-line:rgba(244,237,227,.07);--gw-line2:rgba(244,237,227,.12);--gw-rose:#ff8aa0;--gw-have:#5fd39a;--gw-pend:#f2c94c;--gw-miss:#ff5d6c;--gw-display:'Bricolage Grotesque','IBM Plex Sans',system-ui,sans-serif;--gw-card:var(--gw-dusk2);--gw-card2:var(--gw-dusk)}
.pn-gw .gw-card{background:linear-gradient(180deg,var(--gw-dusk),var(--gw-dusk2));border:1px solid var(--gw-line);box-shadow:inset 0 1px 0 rgba(255,255,255,.045),0 18px 40px -24px rgba(0,0,0,.6);border-radius:16px}
.pn-gw .gw-card h3{font:650 17px/1.25 var(--gw-display);font-variation-settings:"wdth" 92;letter-spacing:-.005em}
.pn-gw .gw-kicker{font:500 12.5px/1.4 'IBM Plex Sans',sans-serif;letter-spacing:.01em;text-transform:none;color:var(--gw-dim)}
.pn-gw .gw-compgroup h4{font:500 12.5px/1.4 'IBM Plex Sans',sans-serif;letter-spacing:.01em;text-transform:none}
.pn-gw .gw-firstbar-k{font:500 12.5px/1.4 'IBM Plex Sans',sans-serif;letter-spacing:.01em;text-transform:none;color:var(--gw-dim)}
.pn-gw .gw-compgroup h4{font-size:13px;color:var(--gw-soft);padding-top:18px}
.pn-gw .gw-compgroup.is-core h4{color:var(--gw-rose);font-weight:600;font-size:14px;letter-spacing:.04em;text-transform:uppercase}
.pn-gw .gw-compgroup.is-core{box-shadow:inset 3px 0 var(--gw-rose)}
.pn-gw .gw-compgroup+.gw-compgroup{border-top:1px solid rgba(255,255,255,.08);margin-top:10px}
.pn-gw .gw-tabs{background:transparent;border:0;border-bottom:1px solid var(--gw-line2);border-radius:0;padding:0 0 0 2px;gap:6px}
.pn-gw .gw-tab{border-radius:0;padding:12px 6px 13px;margin-right:16px;font:500 15px 'IBM Plex Sans',sans-serif;color:var(--gw-dim);position:relative}
.pn-gw .gw-tab:hover{background:transparent;color:var(--gw-ink)}
.pn-gw .gw-tab.is-on{background:transparent;box-shadow:none;color:var(--gw-ink)}
.pn-gw .gw-tab.is-on:after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;background:var(--gw-rose)}
.pn-gw .gw-hero{padding:30px 32px 26px;border-radius:22px;background:radial-gradient(70% 120% at 0% 0%,rgba(255,138,160,.13),transparent 60%),linear-gradient(180deg,#241c30,#19131f)}
.pn-gw .gw-hero h2,.pn-gw .gw-righead h2{font:700 clamp(34px,3vw,54px)/1 var(--gw-display);font-variation-settings:"wdth" 88,"opsz" 96;letter-spacing:-.02em;margin:8px 0 12px;text-transform:none}
.pn-gw .gw-delivered h2{font:700 clamp(34px,3vw,54px)/1 var(--gw-display);font-variation-settings:"wdth" 88,"opsz" 96;letter-spacing:-.02em;text-transform:none}
.pn-gw .gw-goal{font-size:15px}
.pn-gw .gw-goal b{font:700 22px var(--gw-display)}
.pn-gw .gw-statrow{background:rgba(0,0,0,.18);border-radius:14px}
.pn-gw .gw-statrow b{font:700 28px/1 var(--gw-display);font-variant-numeric:tabular-nums}
.pn-gw .gw-fleet{grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.pn-gw .gw-tile{padding:16px 16px 14px;border-radius:16px;background:rgba(10,7,14,.35);border:1px solid var(--gw-line2);min-height:0;gap:9px}
.pn-gw .gw-tile:hover{border-color:rgba(255,138,160,.45);transform:none;background:rgba(10,7,14,.5)}
.pn-gw .gw-tile.is-delivered{background:radial-gradient(80% 80% at 30% 20%,rgba(255,138,160,.14),rgba(10,7,14,.35));border-color:rgba(255,138,160,.4)}
.pn-gw .gw-tile-top b,.pn-gw .gw-rigname{font:700 20px/1.05 var(--gw-display);font-variation-settings:"wdth" 85;letter-spacing:.005em;text-transform:none}
.pn-gw .gw-tile.is-empty{display:grid}
.pn-gw .gw-pc{display:block;width:100%;height:auto;margin:2px 0 4px}
.pn-gw .gw-pc.is-lit .gw-pc-screen{filter:drop-shadow(0 0 8px rgba(120,150,255,.45))}
.pn-gw .gw-pc.is-done .gw-pc-screen{filter:drop-shadow(0 0 10px rgba(255,138,160,.55))}
.pn-gw .gw-pccard{padding:18px 18px 14px}
.pn-gw .gw-pcwrap{padding:8px 10px 4px;border-radius:12px;background:radial-gradient(70% 80% at 50% 40%,rgba(255,255,255,.04),transparent 70%)}
.pn-gw .gw-pccard .gw-legend{justify-content:center;margin-top:10px}
.pn-gw .gw-legend i.d-received{background:#79caff}
.pn-gw .gw-rigcard{border-radius:16px;background:linear-gradient(180deg,var(--gw-dusk),var(--gw-dusk2));padding:16px 18px}
.pn-gw .gw-rigcard.is-on{background:linear-gradient(180deg,#2a2034,#1d1626);border-color:rgba(255,138,160,.5);box-shadow:0 0 0 1px rgba(255,138,160,.18),0 16px 36px -18px rgba(255,138,160,.35)}
.pn-gw .gw-righead h2{font-size:clamp(40px,3.4vw,60px)}
.pn-gw .gw-steps li span{font-size:12.5px}
.pn-gw .gw-steps li i{height:4px}
.pn-gw .gw-firstbar{border-radius:14px;background:linear-gradient(90deg,rgba(255,138,160,.1),rgba(255,138,160,.02));border-color:rgba(255,138,160,.25)}
.pn-gw .gw-firstbar b{font:700 17px var(--gw-display);font-variation-settings:"wdth" 88}
.pn-gw .gw-comps{padding:4px 0 6px}
.pn-gw .gw-comp{background:linear-gradient(90deg,color-mix(in srgb,var(--c) 7%,transparent),transparent 34%);border-top-color:var(--gw-line)}
.pn-gw .gw-comp:before{width:3px;border-radius:0 3px 3px 0;top:10px;bottom:10px}
.pn-gw .gw-comp-ico{border-radius:10px;width:34px;height:34px}
.pn-gw .gw-comp-name b{font:600 15px 'IBM Plex Sans',sans-serif}
.pn-gw .gw-part b{font-weight:600}
.pn-gw .gw-chip{font-size:11.5px;padding:2px 10px}
.pn-gw .gw-btn{border-radius:10px}
.pn-gw .gw-btn.gw-main{background:var(--gw-ink);border-color:var(--gw-ink);color:#1a1420}
.pn-gw .gw-qring b,.pn-gw .gw-ready-n b,.pn-gw .gw-short-n{font-family:var(--gw-display);font-variation-settings:"wdth" 90}
.pn-gw .gw-next-head h3{font:700 28px/1.05 var(--gw-display);font-variation-settings:"wdth" 88}
.pn-gw .gw-short li{border-radius:12px}
.pn-gw .gw-person{border-radius:16px;background:linear-gradient(180deg,var(--gw-dusk),var(--gw-dusk2))}
.pn-gw .gw-cathead th{background:transparent}
.pn-gw .gw-catname{font:650 16px var(--gw-display);font-variation-settings:"wdth" 92}
.pn-gw .gw-empty h2{font:700 36px var(--gw-display)}
@media (prefers-reduced-motion:reduce){
  .pn-gw .gw-tile,.pn-gw .gw-rigcard{transition:none}
}
@media (max-width:720px){
  .pn-gw .gw-hero{padding:20px 18px}
  .pn-gw .gw-fleet{grid-template-columns:1fr 1fr}
  .pn-gw .gw-tab{margin-right:6px;font-size:14px}
}
.pn-gw .gw-righead{justify-content:flex-start;gap:12px}
.pn-gw .gw-righead>div:first-child{margin-right:auto}
.pn-gw .gw-pc.is-mini{max-width:210px;margin:4px 0 2px}
.pn-gw .gw-pc.is-ghost{opacity:.75;max-width:220px;margin:0 auto 6px}
.pn-gw .gw-tile.is-empty{cursor:pointer;opacity:1;background:transparent;border-style:dashed;min-height:0;place-content:start;justify-items:stretch;text-align:left}
.pn-gw .gw-tile.is-empty .gw-tile-top b{color:var(--gw-soft);font-size:17px}
.pn-gw .gw-tile.is-empty .gw-tile-stage{color:var(--gw-rose)}
.pn-gw .gw-tile.is-empty:hover{border-color:rgba(255,138,160,.5);background:rgba(255,138,160,.04)}
.pn-gw .gw-tile.is-empty.is-stretch{opacity:.7}
.pn-gw .gw-next-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:22px;align-items:center}
.pn-gw .gw-next-art{width:200px}
.pn-gw .gw-next-art .gw-pc{margin:0}
@media (max-width:900px){
  .pn-gw .gw-next-head{grid-template-columns:1fr}
  .pn-gw .gw-next-art{width:180px}
}
.pn-gw .gw-flush{padding:4px 10px 10px;border-radius:16px}
.pn-gw .gw-don td,.pn-gw .gw-don th{padding:11px 12px}
.pn-gw .gw-don tbody tr:not(.gw-cathead):hover td{background:rgba(255,255,255,.025)}
.pn-gw .gw-cathead th{padding-top:20px!important}
.pn-gw .gw-cathead .gw-comp-ico{--c:var(--gw-soft);color:var(--gw-soft);background:rgba(255,255,255,.04);border-color:var(--gw-line2)}
.pn-gw .gw-don .gw-chip.gw-here{color:var(--gw-have);background:rgba(95,211,154,.08)}
.pn-gw .gw-don .gw-chip.gw-wait{color:var(--gw-pend);background:rgba(242,201,76,.08)}
.pn-gw .gw-catchips .gw-fchip{border-radius:10px;padding:6px 12px}
.pn-gw .gw-hall{grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:14px}
.pn-gw .gw-person{padding:18px 20px;gap:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.045)}
.pn-gw .gw-person header b{font:700 21px/1.1 var(--gw-display);font-variation-settings:"wdth" 90}
.pn-gw .gw-credit{margin:0;color:var(--gw-soft);font-size:13.5px}
.gw-gave{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.gw-gave li{display:flex;align-items:center;gap:10px;font-size:13.5px;color:var(--gw-ink);min-width:0}
.gw-gave li>span:last-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gw-hico{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:rgba(255,255,255,.04);border:1px solid var(--gw-line2);color:var(--gw-soft)}
.gw-gave-more summary{cursor:pointer;color:var(--gw-dim);font-size:12.5px}
.gw-inrigs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12.5px}
.gw-inrig{display:inline-flex;align-items:center;gap:5px;padding:2px 10px;border-radius:999px;border:1px solid var(--gw-line2);color:var(--gw-soft);font-weight:600}
.gw-inrig.is-done{border-color:rgba(255,138,160,.45);color:#ffd6de;background:rgba(255,138,160,.08)}
.gw-inrig .gw-heart{width:12px;height:12px}
.pn-gw .gw-cardlink{justify-self:start;padding:5px 12px;font-size:12.5px}
.gw-dl-head h2{margin:4px 0 6px;font:700 clamp(28px,2.4vw,40px)/1.1 var(--gw-display);font-variation-settings:"wdth" 88;letter-spacing:-.01em}
.gw-dl-head p{margin:0 0 6px}
.gw-dl-wall{display:grid;gap:16px}
.pn-gw .gw-delivered{display:grid;grid-template-columns:minmax(220px,320px) minmax(0,1fr);gap:28px;align-items:start;padding:24px 26px;border-radius:20px;background:radial-gradient(60% 90% at 0% 0%,rgba(255,138,160,.12),transparent 60%),linear-gradient(180deg,var(--gw-dusk),var(--gw-dusk2))}
.gw-dl-art{display:grid;gap:10px;justify-items:center}
.gw-dl-art .gw-pc{max-width:320px}
.gw-dl-date{display:inline-flex;align-items:center;gap:8px;margin:0;color:#ffd6de;font-weight:600;font-size:14px}
.pn-gw .gw-delivered h2{font-size:clamp(30px,2.6vw,44px);margin:2px 0 4px}
.gw-builtby{margin:12px 0 14px;font-size:15px;line-height:1.5;color:var(--gw-ink)}
.gw-builtby span{color:var(--gw-rose);font-weight:600;margin-right:4px}
.gw-dl-specs th{color:var(--gw-dim);font-weight:500;width:150px}
.gw-dl-specs td{font-size:13.5px}
.gw-dl-empty{display:grid;justify-items:center;text-align:center;padding:40px 20px}
.gw-dl-empty p{max-width:460px}
@media (max-width:900px){
  .pn-gw .gw-delivered{grid-template-columns:1fr}
  .gw-dl-art .gw-pc{max-width:260px}
}
@keyframes gwScreenOn{0%{opacity:0}35%{opacity:.35}50%{opacity:.15}100%{opacity:1}}
@keyframes gwHeart{0%{opacity:0;transform:scale(.4)}60%{opacity:1;transform:scale(1.15)}100%{transform:scale(1)}}
.gw-pc.is-celebrate .gw-pc-screen{animation:gwScreenOn 1.3s ease-out both}
.gw-pc.is-celebrate .gw-pc-heart{transform-box:fill-box;transform-origin:center;animation:gwHeart .9s .9s cubic-bezier(.2,.9,.3,1.2) both}
@media (prefers-reduced-motion:reduce){
  .gw-pc.is-celebrate .gw-pc-screen,.gw-pc.is-celebrate .gw-pc-heart{animation:none}
}
.gw-dl-specs{max-width:900px}
@media (max-width:720px){
  .gw-dl-specs,.gw-dl-specs tbody{display:block}
  .gw-dl-specs tr{display:grid;grid-template-columns:1fr;padding:8px 0;border-bottom:1px solid var(--gw-line)}
  .gw-dl-specs th,.gw-dl-specs td{border:0;padding:1px 2px;width:auto}
  .gw-dl-specs th{font-size:12px}
}
.pn-gw button.gw-tierpill{cursor:pointer;font:700 10.5px/1.6 'IBM Plex Mono',monospace;letter-spacing:.06em}
.pn-gw button.gw-tierpill.is-none:hover{color:var(--gw-ink);border-color:var(--gw-rose)}
.pn-gw .gw-tierpill.is-model,.pn-gw .gw-tierpill.is-which{--t:#c9a2ff}
.pn-gw .gw-tierpill[disabled]{cursor:default}
.gw-nameit{border-color:rgba(255,138,160,.35)}
.gw-nameit-row{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px}.gw-nameit-row label{display:grid;gap:5px;flex:0 1 640px;font-size:12px;color:var(--gw-dim)}.gw-nameit-row input{font-size:16px;padding:10px 12px}
.gw-nameit-preview{padding-bottom:8px}.gw-nameit-preview .gw-tierpill{font-size:12px;padding:3px 10px}
.gw-nameit-sug{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:12px}.gw-nameit-sug .gw-dim{margin-right:4px}
.pn-gw .gw-fchip.gw-unnamed{border-color:rgba(201,162,255,.45);color:#dcc6ff}.pn-gw .gw-fchip.gw-unnamed.is-on{background:rgba(201,162,255,.14)}
.gw-week{padding-bottom:14px}.gw-week-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px;margin-bottom:12px}.gw-week-head h3{margin:0}
.gw-week-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:0;border-top:1px solid var(--gw-line)}
.gw-wk{padding:12px 18px 6px 0;min-width:0}.gw-wk+.gw-wk{padding-left:18px;border-left:1px solid var(--gw-line)}
.gw-wk h4{margin:0 0 6px;font-size:13px;font-weight:600;color:var(--gw-ink)}.gw-wk-note{margin:0 0 6px;font-size:11.5px}
.gw-wk-arrive h4{color:var(--gw-pend)}.gw-wk-test h4{color:var(--gw-have)}.gw-wk-chase h4{color:var(--gw-rose)}.gw-wk-fault h4{color:var(--gw-bad)}
.gw-wk-list{list-style:none;margin:0;padding:0;display:grid;gap:2px}
.gw-wk-list li{display:grid;grid-template-columns:auto 1fr;gap:0 8px;padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.06);font-size:13px;line-height:1.35}
.gw-wk-list li:last-child{border-bottom:0}.gw-wk-what{grid-column:1/-1;min-width:0;overflow-wrap:anywhere}.gw-wk-when+.gw-wk-what{grid-column:2}
.gw-wk-when{font:600 11px/1.6 'IBM Plex Mono',monospace;color:var(--gw-pend);white-space:nowrap}
.gw-wk-how{grid-column:1/-1;color:var(--gw-dim);font-size:11.5px}.gw-wk-when~.gw-wk-how{grid-column:2}
.gw-wk-more{border:0!important}
@media (max-width:700px){.gw-wk+.gw-wk{padding-left:0;border-left:0;border-top:1px solid var(--gw-line)}}
/* Candidates tab (goodwill_candidates_page_v1.js): recipients, private. */
.gk-hero{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:16px 40px}
.gk-hero h2{margin:2px 0 4px}.gk-hero p{margin:0}
.gk-list{display:grid;gap:10px}
.pn-gw .gk-card{padding:0;overflow:hidden}
.gk-head{display:grid;grid-template-columns:86px minmax(0,1fr) minmax(110px,180px) auto 120px 18px;gap:14px;align-items:center;width:100%;padding:14px 20px;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer}
.gk-head:hover{background:rgba(255,255,255,.025)}
.gk-code{font:600 12.5px/1 'IBM Plex Mono',monospace;color:var(--gw-rose);letter-spacing:.04em}
.gk-who{display:grid;gap:2px;min-width:0}.gk-who b{font-weight:600;font-size:15px}.gk-who .gw-dim{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gk-rigtag{font-size:13px;color:var(--gw-soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gk-date{text-align:right;white-space:nowrap}
.gk-head .gw-caret{transform:rotate(-45deg);margin:0}.gk-card.is-open .gk-head .gw-caret{transform:rotate(45deg)}
.gk-card .gw-chip{padding:1px 10px}
.gk-chip-dim,.gk-st-declined,.gk-st-withdrawn{opacity:.8}
.gk-profile{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:0;border-top:1px solid var(--gw-line)}
.gk-sec{padding:16px 20px;min-width:0}.gk-sec+.gk-sec{border-left:1px solid var(--gw-line)}.gk-sec:nth-child(3){border-left:0;border-top:1px solid var(--gw-line)}.gk-sec:nth-child(4){border-top:1px solid var(--gw-line)}
.gk-sec h4{margin:0 0 10px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--gw-soft)}
.gk-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 18px;margin:0}
.gk-f{min-width:0}.gk-f dt{font-size:11.5px;color:var(--gw-dim)}.gk-f dd{margin:2px 0 0;line-height:1.45;overflow-wrap:anywhere}
.gk-f:nth-child(n+6){grid-column:1/-1}
.gk-private{margin-top:14px;padding:10px 12px;border-left:3px solid var(--gw-rose);background:rgba(255,138,160,.05);border-radius:0 8px 8px 0}.gk-private p{margin:4px 0 0;line-height:1.5}
.gk-rig{display:grid;gap:8px}.gk-rig-head{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.gk-rig-head b{font-size:15px}
.gk-rig-facts{display:flex;flex-wrap:wrap;gap:4px 16px;margin:0;font-size:13px;color:var(--gw-dim)}.gk-rig-facts b{color:var(--gw-ink);font-variant-numeric:tabular-nums}
.gk-rig .gw-dim{margin:0}
.gk-parts{list-style:none;margin:0;padding:0;display:grid;gap:0}.gk-parts li{display:grid;grid-template-columns:130px minmax(0,1fr);gap:10px;padding:5px 0;border-bottom:1px dashed rgba(255,255,255,.06);font-size:13px}.gk-parts li span{color:var(--gw-dim)}.gk-parts b{font-weight:500}
.gk-assign,.gk-note{display:flex;gap:10px;align-items:center;flex-wrap:wrap}.gk-assign select{flex:1 1 220px;width:auto}.gk-note input{flex:1 1 260px;width:auto}
.gk-status{display:flex;flex-wrap:wrap;gap:10px;align-items:end}.gk-status label{display:grid;gap:4px;font-size:12px;color:var(--gw-dim)}.gk-status select{min-width:190px}.gk-status .gk-grow{flex:1 1 220px}
.gk-journal{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:0;max-height:340px;overflow:auto}
.gk-journal li{display:grid;grid-template-columns:170px minmax(0,1fr);gap:12px;padding:6px 0;border-bottom:1px dashed rgba(255,255,255,.06);font-size:13px;line-height:1.4}
.gk-journal time{font:500 11.5px/1.6 'IBM Plex Mono',monospace;color:var(--gw-dim);white-space:nowrap}
.gk-journal .k-status span{color:#ffd6de}.gk-journal .k-rig span{color:#a6ecc4}.gk-journal .k-note span{color:var(--gw-ink)}
.gk-alljournal .gk-journal{max-height:none}.gk-alljournal .gw-link{margin-left:0}
.gk-foot{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:12px;align-items:center;padding:12px 20px;border-top:1px solid var(--gw-line);background:rgba(0,0,0,.12)}
.gk-foot .gw-rowmore{margin-left:auto}
.gk-confirm{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-left:auto;color:#ffd6de;font-size:13px}
.gk-none{margin:6px 2px}
.gk-recipient h3{display:flex;gap:8px;align-items:baseline}.gk-privtag{font-size:11px;font-weight:500;letter-spacing:.08em;text-transform:uppercase}
.gk-recipient p{margin:0 0 6px}.gk-recip-who{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.gk-needs{font-size:13px;line-height:1.45;color:var(--gw-soft)}
.gk-recipient .gw-link{margin-left:0;padding:0}
.gk-inline{margin:14px 0 4px;padding:12px 14px;border:1px solid var(--gw-line);border-radius:10px}.gk-inline h3{font-size:14px;margin:0 0 6px}
.gk-form .gw-grid{grid-template-columns:repeat(4,minmax(0,1fr))}
@media (max-width:1200px){.gk-head{grid-template-columns:76px minmax(0,1fr) auto 18px}.gk-rigtag,.gk-date{display:none}.gk-profile{grid-template-columns:minmax(0,1fr)}.gk-sec+.gk-sec{border-left:0;border-top:1px solid var(--gw-line)}}
@media (max-width:720px){.gk-head{grid-template-columns:minmax(0,1fr) auto;padding:12px 14px;gap:8px}.gk-code{grid-column:1/-1}.gk-head .gw-caret{display:none}.gk-sec{padding:14px}.gk-fields{grid-template-columns:minmax(0,1fr)}.gk-journal li{grid-template-columns:minmax(0,1fr);gap:2px}.gk-parts li{grid-template-columns:minmax(0,1fr);gap:0}.gk-form .gw-grid{grid-template-columns:minmax(0,1fr)}.gk-form .gw-span2{grid-column:auto}.gk-hero .gw-statrow span{min-width:0;flex:1 1 30%}}
.gk-has{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;border:1px solid var(--gw-line);border-radius:10px;padding:10px 14px;margin:0}.gk-has legend{padding:0 6px;font-size:12px;color:var(--gw-dim)}.gk-has .gw-dim{flex-basis:100%;font-size:12px}
.gk-checkline{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:baseline;margin:0 0 12px;padding:8px 12px;border-left:3px solid var(--gw-pend);background:rgba(242,201,76,.05);border-radius:0 8px 8px 0;font-size:13px;color:#f3dca8}.gk-checkline.is-yes{border-left-color:var(--gw-have);background:rgba(95,211,154,.05);color:#a6ecc4}.gk-checkline .gw-link{margin-left:auto}
.gk-check{display:flex;flex-wrap:wrap;gap:10px;align-items:end;margin:0 0 12px}.gk-check label{display:grid;gap:4px;font-size:12px;color:var(--gw-dim)}.gk-check .gk-grow{flex:1 1 220px}
.gk-hint{display:grid;gap:8px;padding:10px 12px;border:1px dashed rgba(95,211,154,.35);border-radius:10px;font-size:13px}.gk-hint p{margin:0}.gk-hint .gw-btn{justify-self:start}
.gk-journal .k-checked span{color:#a6ecc4}
/* ---- Type system (owner, 2026-12-17: premium visuals, fonts and size). One text face (IBM Plex Sans), Bricolage for headings
   and big numbers, mono only for codes. Scale before the text-size zoom: 13 meta, 14 secondary, 15 body, 16 names, 19 section
   headings. On the owner's 4K screen the M zoom (1.16) makes the smallest text 15px. Phones keep their own rules. ---- */
@media (min-width:900px){
.pn-gw{font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased;font-variant-numeric:tabular-nums}
.pn-gw :is(.gw-statrow span,.gw-tile-foot,.gw-legend,.gw-note,.gw-miss,.gw-part-meta,.gw-cov,.gw-tb,.gw-wk-note,.gw-wk-how,.gw-comp-state small,.gw-ramtxt,.gw-gcount,.gw-segb,.gw-ready-n span,.gw-steps li,.gw-inline label,.gw-grid label,.gw-grid fieldset,.gw-stage label,.gw-nameit-row label,.gw-qcats li,.gw-dl-specs th,.gk-f dt,.gk-status label,.gk-has legend,.gk-has .gw-dim,.gk-check label,.gk-privtag){font-size:13px}
.pn-gw :is(.gw-tile-stage,.gw-short-rigs,.gw-link,.gw-none,.gw-fill-skip,.gw-rowmore,.gw-change,.gw-arrived,.gw-pe-k,.gw-kicker,.gw-firstbar-k,.gw-steps li span,.gw-gave-more summary,.gw-inrigs,.gw-cardlink,.gw-count,.gw-campsel,.gw-allclear,.gw-short-n small,.gw-mini li,.gw-tick,.gw-warn li,.gw-off summary,.gw-import summary,.gw-balance-rigs li,.gw-next-link,.gw-wk-list li,.gk-rigtag,.gk-rig-facts,.gk-parts li,.gk-journal li,.gk-confirm,.gk-needs,.gk-checkline,.gk-hint){font-size:14px}
/* labels and pills: the text face, small caps feel, no typewriter look */
.pn-gw :is(.gw-tierpill,button.gw-tierpill,.gw-qual,.gw-cat){font:600 11.5px/1.6 'IBM Plex Sans',sans-serif;letter-spacing:.06em}
.pn-gw .gw-qring span{font:600 10.5px 'IBM Plex Sans',sans-serif}
.pn-gw .gw-chip{font-size:12.5px;padding:2px 11px;letter-spacing:.01em}
.pn-gw .gw-wk-when{font:600 12.5px/1.5 'IBM Plex Sans',sans-serif}
.pn-gw .gk-journal time{font:500 12.5px/1.5 'IBM Plex Sans',sans-serif}
/* headings */
.pn-gw .gw-tab{font-size:15.5px}
.pn-gw .gw-card h3:not(.gw-next-head h3){font-size:19px;letter-spacing:-.01em}
.pn-gw .gw-next-head h3{font-size:32px}
.pn-gw :is(.gw-next-cols h4,.gw-wk h4){font:600 12.5px/1.4 'IBM Plex Sans',sans-serif;letter-spacing:.08em;text-transform:uppercase}
.pn-gw .gw-statrow span{gap:5px}
.pn-gw .gw-statrow b{font-size:32px}
/* toolbar: one height for every control, a search box sized for a name, not the whole row */
.pn-gw .gw-fchip{font-size:14px;padding:7px 14px;min-height:36px}
.pn-gw .gw-bar input[type=search]{flex:0 1 420px;min-width:240px;margin-left:auto;font-size:14.5px}
/* donations table: quieter headers, larger rows, the part name leads */
.pn-gw .gw-table thead th{font:600 12px/1.3 'IBM Plex Sans',sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--gw-dim);padding-top:14px;padding-bottom:12px}
.pn-gw .gw-table td{font-size:15px;padding:14px 12px;vertical-align:middle}
.pn-gw .gw-don td:first-child{font-size:16px;font-weight:500;color:var(--gw-ink)}
.pn-gw .gw-table td .gw-dim{font-size:13.5px;font-weight:400}
.pn-gw .gw-catname{font-size:18.5px}
.pn-gw .gw-deptstats{font-size:13.5px}
.pn-gw .gw-cathead th{padding-top:22px!important;padding-bottom:10px!important}
/* overview lists read as lists, not footnotes */
.pn-gw .gw-next-cols{grid-template-columns:repeat(auto-fill,minmax(280px,380px));gap:20px 48px}
.pn-gw .gw-next-cols>*:has(.gw-mini li:nth-child(7)){grid-column:span 2}
.pn-gw .gw-next-cols .gw-mini{gap:7px}
.pn-gw .gw-next-cols .gw-mini:has(li:nth-child(7)){grid-template-columns:repeat(2,minmax(0,1fr));gap:7px 32px}
.pn-gw .gw-next-cols .gw-mini li{font-size:14.5px}
.pn-gw .gw-wk-list li{padding:7px 0}
}
/* By person (owner, 2026-12-17: "I need to see the difference"): a gap between people, a tinted band with their initials, and a rose edge down their rows. */
.gw-personsep td{height:26px;padding:0!important;border:0!important;background:var(--gw-bg,#120d18)!important}
.gw-persongroup .gw-cathead th{background:linear-gradient(90deg,rgba(255,111,145,.13),rgba(255,111,145,.03) 55%,transparent)!important;border-top:1px solid rgba(255,111,145,.35)!important;border-bottom:1px solid rgba(255,111,145,.22)!important;box-shadow:inset 4px 0 var(--gw-rose,#ff6f91)}
.gw-persongroup .gw-catname{font-size:20px!important}
.gw-persongroup tr[data-gw-donation]>td:first-child{box-shadow:inset 4px 0 rgba(255,111,145,.28)}
.gw-avatar{display:inline-grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:rgba(255,111,145,.18);border:1px solid rgba(255,111,145,.45);color:var(--gw-ink);font:700 14px/1 var(--gw-display);letter-spacing:.02em}
.pn-gw .gw-focus,.pn-gw .gw-swap{display:flex;align-items:baseline;flex-wrap:wrap;justify-content:space-between;gap:10px 20px;border-top:1px solid var(--gw-line);padding:14px 0;color:var(--gw-soft)}
.pn-gw .gw-focus b{color:var(--gw-ink)}
.pn-gw .gw-late summary{color:#ffcc82}
.pn-gw .gw-late button{display:block;margin-top:8px}
.pn-gw :is(.gw-late,.gw-log,.gw-skipped) summary{cursor:pointer}
.pn-gw .gw-fleet{display:flex;align-items:stretch;flex-wrap:wrap;gap:16px}
.pn-gw .gw-tile{flex:1 1 290px;max-width:365px;min-width:0;position:relative}
.pn-gw .gw-tile.is-empty{flex:0 1 158px;align-self:flex-start;place-content:center;justify-items:center;text-align:center;padding:14px 8px}
.pn-gw .gw-tile.is-empty .gw-tile-top b{font-size:15px;white-space:normal}
.pn-gw .gw-tile.is-empty .gw-pc{max-width:86px}
.pn-gw .gw-hero .gw-statrow span.is-zero b{color:var(--gw-soft)}
.pn-gw .gw-fill-list input[type=checkbox]{accent-color:var(--gw-rose);width:18px;height:18px}
.pn-gw .gw-fill-list li:has(input:not(:checked)){opacity:.6}
.pn-gw .gw-tile.is-empty .gw-tile-top{min-height:32px;align-items:center}
.pn-gw .gw-tile.is-empty .gw-tile-top b{max-width:100%}
.pn-gw .gw-legend .d-tested{background:#62e8af}
.pn-gw .gw-balance-rigs li label{display:flex;align-items:center;gap:9px;width:100%;cursor:pointer}
.pn-gw .gw-balance-rigs label span:nth-child(3){flex:1;min-width:0;overflow-wrap:anywhere}
.pn-gw .gw-balance-rigs input{accent-color:var(--gw-rose);width:17px;height:17px;flex-shrink:0}
.pn-gw .gw-balance-rigs label:has(input:not(:checked)){opacity:.6}
.pn-gw .gw-skipped,.pn-gw .gw-swap,.pn-gw .gw-log{margin-top:14px}
.pn-gw .gw-log ol{list-style:none;padding:0;max-height:420px;overflow:auto}
.pn-gw .gw-log li{display:grid;grid-template-columns:175px minmax(170px,1fr) 3fr;gap:8px;padding:12px 0;border-top:1px solid var(--gw-line);color:var(--gw-soft);overflow-wrap:anywhere}
.pn-gw .gw-log b{color:var(--gw-ink)}
@media(max-width:760px){
  .pn-gw .gw-fleet{gap:10px}
  .pn-gw .gw-tile.is-empty{flex:1 0 42%;max-width:48%}
  .pn-gw .gw-log li{grid-template-columns:1fr}
  .pn-gw .gw-balance-rigs li label{flex-wrap:wrap}
}
@keyframes gwRipple{0%{opacity:0;transform:scale(.35)}35%{opacity:1}100%{opacity:0;transform:scale(1.5)}}
@keyframes gwLight{0%,100%{filter:none}45%{filter:drop-shadow(0 0 9px #fc7795)}}
@media(prefers-reduced-motion:no-preference){
  .pn-gw .gw-party-done .gw-rays{transform-box:fill-box;transform-origin:center;animation:gwRipple 1.15s .95s ease-out both}
  .pn-gw .gw-party-done{animation:gwLight 2.3s ease}
}
.pn-gw .gw-next-rig{display:block;color:var(--gw-rose);font-size:13px;overflow-wrap:anywhere}
.pn-gw .gw-next-rig:empty{display:none}
.pn-gw .gw-service{margin:14px 0;overflow-wrap:anywhere}
.pn-gw .gw-service strong{display:block;margin:6px 0}
.pn-gw .gw-tools{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.pn-gw .gw-tools details{border:1px solid var(--gw-line2);border-radius:9px;min-width:0;max-width:100%;background:#ffffff03}
.pn-gw .gw-tools details[open]{flex-basis:100%;order:1}
.pn-gw .gw-tools summary{cursor:pointer;font-weight:600;padding:9px 14px}
.pn-gw .gw-tools summary:hover,.pn-gw .gw-tools details[open] summary{color:var(--gw-rose)}
.pn-gw .gw-tools form{padding:10px 14px 16px}
.pn-gw .gw-tools .gw-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:14px;margin-bottom:12px;align-items:center}
.pn-gw .gw-tools label{min-width:0}
.pn-gw .gw-tools ol{list-style:none;max-height:320px;overflow:auto;margin:0;padding:0 14px}
.pn-gw .gw-tools li{border-top:1px solid var(--gw-line2);padding:8px 0;display:flex;gap:6px 18px;flex-wrap:wrap}
.pn-gw .gw-tools time,.pn-gw .gw-tools small{display:block;color:var(--gw-dim);font-size:13px}
.pn-gw .gw-check button:disabled{opacity:.3;cursor:default}
`;
  document.head.appendChild(style);
})();

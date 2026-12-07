"use strict";
(function installBuildsWorkspaceV1(){
  if(typeof ROUTES==="undefined"||typeof document==="undefined"||typeof Store==="undefined")return;
  const route=ROUTES.find(r=>r&&r.key==="projects");
  if(!route||route.__pnBuildsWorkspaceV1)return;
  const previous=route.render;
  const circuit=(globalThis.PN_RIG_BACKDROP&&PN_RIG_BACKDROP.circuit)||"none";
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const OPEN=["PLANNING","BUILDING","TESTING","COMPLETED","LISTED"];
  const STATUS={PLANNING:{c:"#9b92a6",step:0},BUILDING:{c:"#f2c94c",step:1},TESTING:{c:"#ff9a4d",step:2},COMPLETED:{c:"#5ad08a",step:3},LISTED:{c:"#5ac8f2",step:3},SOLD:{c:"#3ecf7e",step:4},GIFTED:{c:"#e68bd0",step:4},PERSONAL:{c:"#b57bff",step:4},ABANDONED:{c:"#ff6b6b",step:-1}};
  const STEPS=["Planning","Building","Testing","Ready","Closed"];
  const FILTERS=[["ALL","All"],["OPEN","In progress"],["SOLD","Sold"],["GIFTED","Gifted"],["PERSONAL","Personal"],["ABANDONED","Abandoned"]];
  const purposeOf=p=>typeof PROJECT_PURPOSES!=="undefined"&&PROJECT_PURPOSES.includes(p.purpose)?p.purpose:"FLIP";
  const purposeLabel=p=>typeof PROJECT_PURPOSE_LABEL!=="undefined"?PROJECT_PURPOSE_LABEL[purposeOf(p)]:purposeOf(p);
  const statusLabel=s=>typeof STATUS_LABEL==="function"?STATUS_LABEL(s):s;
  function rating(p){
    try{const d=buildRatingModelDisplayed(p),score=d.m.finalScore,ok=score!==null&&score!==undefined&&Number.isFinite(Number(score));return {score:ok?Number(score):null,quality:String(d.m.quality||"UNRATED").toUpperCase()}}
    catch(_){return {score:null,quality:"UNRATED"}}
  }
  function stats(p){try{return Actions.projectBuildStats(p)}catch(_){return null}}
  const tierVar=q=>q&&q!=="UNRATED"?"var(--pn-t-"+q.toLowerCase()+",#8a84a0)":"#8a84a0";
  function ring(score,q){
    const c=2*Math.PI*26,f=score==null?0:Math.max(0,Math.min(1,score/100));
    return '<div class="bw-b-ring" style="--t:'+tierVar(q)+'"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="26" class="bw-b-ring-track"/><circle cx="32" cy="32" r="26" class="bw-b-ring-fill" stroke-dasharray="'+(c*f).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 32 32)"/></svg><b>'+(score==null?"—":score)+'</b><span>'+esc(q)+'</span></div>';
  }
  function card(p){
    const d=projectDerived(p),r=rating(p),st=stats(p),s=STATUS[p.status]||STATUS.PLANNING,cur=p.currency||"RSD",open=OPEN.includes(p.status);
    const profitCur=d.saleCurrency||cur,hasProfit=d.profit!=null&&!isNaN(d.profit);
    const sale=p.status==="SOLD"&&p.salePrice!=null?money(p.salePrice,p.saleCurrency||cur):null;
    const value=sale||(p.estimatedMarketValue?money(p.estimatedMarketValue,cur):"—");
    const completion=st?st.completionPct||0:0;
    const steps=STEPS.map((label,i)=>'<i class="'+(s.step<0?"is-dead":i<=s.step?"is-on":"")+'" title="'+label+'"></i>').join("");
    const metric=(label,val,tone)=>'<div class="bw-b-metric"'+(tone?' data-tone="'+tone+'"':'')+'><span>'+label+'</span><b>'+val+'</b></div>';
    return '<article class="bw-b-card'+(open?" is-open":"")+'" style="--t:'+tierVar(r.quality)+';--s:'+s.c+'" data-open-entity="project" data-id="'+attr(p.id)+'" tabindex="0" role="button" aria-label="Open '+attr(p.name)+'">'
      +'<header><div class="bw-b-id"><div class="bw-b-flags"><span class="bw-b-status">'+esc(statusLabel(p.status))+'</span><span class="bw-b-purpose">'+esc(purposeLabel(p))+'</span></div><h3>'+esc(p.name)+'</h3>'
      +'<div class="bw-b-dates"><span>Started <b>'+esc(fmtDate(p.startDate))+'</b></span>'+(p.completionDate?'<span>Completed <b>'+esc(fmtDate(p.completionDate))+'</b></span>':'')+(d.daysHeld!=null?'<span><b>'+d.daysHeld+'</b> day'+(d.daysHeld===1?'':'s')+' held</span>':'')+'</div></div>'+ring(r.score,r.quality)+'</header>'
      +'<div class="bw-b-metrics">'+metric("Investment",money(d.totalInvestment,cur))+metric(sale?"Sold for":"Est. value",value)
      +metric("Profit",hasProfit?money(d.profit,profitCur):"—",hasProfit?(d.profit>=0?"ok":"bad"):"")+metric("ROI",d.roi!=null&&!isNaN(d.roi)?pct(d.roi):"—",d.roi!=null&&!isNaN(d.roi)?(d.roi>=0?"ok":"bad"):"")+'</div>'
      +'<footer><div class="bw-b-steps" aria-label="Lifecycle: '+esc(statusLabel(p.status))+'">'+steps+'</div><div class="bw-b-build"><span>'+(st?st.slotsFilled+' / '+st.slotsTotal+' parts':'')+'</span><div class="bw-b-bar"><i style="width:'+completion+'%"></i></div><b>'+completion+'%</b></div></footer></article>';
  }
  function summary(all){
    const disp=typeof displayCurrency==="function"?displayCurrency():"RSD",open=all.filter(p=>OPEN.includes(p.status)).length,sold=all.filter(p=>p.status==="SOLD");
    let profit=0,invest=0;sold.forEach(p=>{const d=projectDerived(p);if(d.profit!=null&&!isNaN(d.profit))profit+=convert(d.profit,d.saleCurrency||p.currency||"RSD",disp);if(d.totalInvestment)invest+=convert(d.totalInvestment,p.currency||"RSD",disp);});
    const roi=invest>0?100*profit/invest:null;
    const tile=(v,l,tone)=>'<div class="bw-b-tile"'+(tone?' data-tone="'+tone+'"':'')+'><b>'+v+'</b><span>'+l+'</span></div>';
    return '<div class="bw-b-summary">'+tile(all.length,"Builds")+tile(open,"In progress",open?"warn":"")+tile(sold.length,"Sold","ok")+tile(money(profit,disp),"Realized profit",profit>=0?"ok":"bad")+tile(roi==null?"—":pct(roi),"Return on sold builds",roi==null?"":roi>=0?"ok":"bad")+'</div>';
  }
  route.render=function(){
    if(typeof state!=="undefined"&&state.profitBlueprintView==="BLUEPRINTS")return previous.apply(this,arguments);
    const f=state.filters.projects,all=Store.all("projects");
    let rows=all.slice().sort((a,b)=>String(b.startDate||"").localeCompare(String(a.startDate||"")));
    if(f.status==="OPEN")rows=rows.filter(p=>OPEN.includes(p.status));else if(f.status!=="ALL")rows=rows.filter(p=>p.status===f.status);
    rows=filterRows(rows,f.q,["name","notes"]);
    const count=k=>k==="ALL"?all.length:k==="OPEN"?all.filter(p=>OPEN.includes(p.status)).length:all.filter(p=>p.status===k).length;
    const chips=FILTERS.filter(([k])=>k==="ALL"||k==="OPEN"||count(k)).map(([k,l])=>'<button type="button" class="bw-b-chip'+(f.status===k||(k!=="OPEN"&&k!=="ALL"&&OPEN.includes(f.status)&&false)?" is-on":"")+'" data-bw-builds-status="'+k+'" aria-pressed="'+(f.status===k)+'">'+l+'<em>'+count(k)+'</em></button>').join("");
    const single=OPEN.includes(f.status)?'<button type="button" class="bw-b-chip is-on" data-bw-builds-status="'+f.status+'" aria-pressed="true">'+esc(statusLabel(f.status))+'</button>':"";
    const openRows=rows.filter(p=>OPEN.includes(p.status)),closedRows=rows.filter(p=>!OPEN.includes(p.status));
    const section=(title,list,note)=>list.length?'<section class="bw-b-section"><h2>'+title+'<span>'+list.length+'</span>'+(note?'<small>'+note+'</small>':'')+'</h2><div class="bw-b-grid">'+list.map(card).join("")+'</div></section>':"";
    const body=rows.length?section("In progress",openRows,"Planning to listed")+section("Closed",closedRows,"Sold, gifted, personal or abandoned")
      :'<div class="bw-b-empty"><b>'+(all.length?"No builds match this filter.":"No builds yet.")+'</b><span>'+(all.length?"Clear the search or pick another status.":"Start one with + NEW PROJECT.")+'</span></div>';
    return pageHeader("Projects",rows.length+" of "+all.length+" builds",'<button class="btn btn-primary" data-open-form="project">+ NEW PROJECT</button>')
      +'<div class="content bw-builds" data-bw-builds>'+summary(all)
      +'<div class="bw-b-tools"><div class="bw-b-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg><input type="text" placeholder="Search builds…" data-filter="projects.q" value="'+attr(f.q)+'" aria-label="Search builds"></div><div class="bw-b-chips" role="group" aria-label="Filter by status">'+chips+single+'</div></div>'
      +body+'</div>';
  };
  route.__pnBuildsWorkspaceV1=true;
  document.addEventListener("click",ev=>{
    const b=ev.target&&ev.target.closest&&ev.target.closest("[data-bw-builds-status]");if(!b)return;
    ev.preventDefault();state.filters.projects.status=b.getAttribute("data-bw-builds-status");render();
  });
  document.addEventListener("keydown",ev=>{
    if(ev.key!=="Enter"&&ev.key!==" ")return;const c=ev.target&&ev.target.closest&&ev.target.closest(".bw-b-card[data-open-entity]");if(!c||ev.target!==c)return;
    ev.preventDefault();c.click();
  });
  const B='.content[data-bw-builds]';
  const style=document.createElement("style");style.id="pn-builds-workspace-v1";style.textContent=`
    ${B}{padding:22px clamp(16px,2.2vw,32px) 56px!important;max-width:none!important;min-height:calc(100vh - 82px);background:#100c16!important;color:#f4f0f8;font-family:'IBM Plex Sans',system-ui,sans-serif}
    ${B}>*{max-width:1500px;margin-left:auto!important;margin-right:auto!important}
    ${B} .bw-b-summary{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:18px}
    ${B} .bw-b-tile{position:relative;padding:15px 18px;border:1px solid rgba(255,255,255,.075);border-radius:12px;background:#181320;overflow:hidden}
    ${B} .bw-b-tile:before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:3px;border-radius:0 3px 3px 0;background:#6f6680}
    ${B} .bw-b-tile[data-tone=ok]:before{background:#3ecf7e}${B} .bw-b-tile[data-tone=warn]:before{background:#f2c94c}${B} .bw-b-tile[data-tone=bad]:before{background:#ff6b6b}
    ${B} .bw-b-tile b{display:block;font:700 22px/1.15 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#f4f0f8}
    ${B} .bw-b-tile[data-tone=ok] b{color:#7fe3a7}${B} .bw-b-tile[data-tone=bad] b{color:#ff8f8f}
    ${B} .bw-b-tile span{display:block;margin-top:4px;color:#9b92a6;font-size:12px}
    ${B} .bw-b-tools{display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:22px}
    ${B} .bw-b-search{position:relative;flex:1 1 280px;max-width:420px}
    ${B} .bw-b-search svg{position:absolute;left:12px;top:50%;width:16px;height:16px;transform:translateY(-50%);fill:none;stroke:#8a8096;stroke-width:1.8}
    ${B} .bw-b-search input{width:100%;min-height:40px;padding:8px 12px 8px 36px;border:1px solid rgba(255,255,255,.12);border-radius:10px;background:rgba(255,255,255,.035);color:#f4f0f8;font:14px 'IBM Plex Sans',system-ui,sans-serif}
    ${B} .bw-b-search input:focus{outline:none;border-color:#ff2349;box-shadow:0 0 0 3px rgba(255,35,73,.15)}
    ${B} .bw-b-chips{display:flex;flex-wrap:wrap;gap:6px}
    ${B} .bw-b-chip{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 13px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:transparent;color:#c9c1d2;font:600 12.5px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
    ${B} .bw-b-chip em{font-style:normal;color:#8a8096;font-weight:500;font-variant-numeric:tabular-nums}
    ${B} .bw-b-chip:hover{border-color:rgba(255,255,255,.22);color:#fff}
    ${B} .bw-b-chip.is-on{border-color:#ff2349;background:rgba(255,35,73,.14);color:#fff}${B} .bw-b-chip.is-on em{color:#ffb3c0}
    ${B} .bw-b-section{margin-bottom:28px}
    ${B} .bw-b-section h2{display:flex;align-items:baseline;gap:10px;margin:0 0 12px;font:700 13px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#e9e3ef}
    ${B} .bw-b-section h2 span{color:#8a8096;font-weight:500;letter-spacing:0}${B} .bw-b-section h2 small{color:#6f6680;font-weight:400;letter-spacing:0;text-transform:none;font-size:12px}
    ${B} .bw-b-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:14px}
    ${B} .bw-b-card{position:relative;isolation:isolate;display:flex;flex-direction:column;gap:16px;padding:18px 20px 16px 22px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:#181320;cursor:pointer;overflow:hidden;transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease}
    ${B} .bw-b-card:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(90deg,color-mix(in srgb,var(--t) 16%,transparent),transparent 55%)}
    ${B} .bw-b-card:after{content:"";position:absolute;inset:0;z-index:-1;background-image:${circuit};background-size:220px;opacity:.035;-webkit-mask-image:linear-gradient(120deg,#000,transparent 70%);mask-image:linear-gradient(120deg,#000,transparent 70%)}
    ${B} .bw-b-card{box-shadow:inset 3px 0 0 var(--t)}
    ${B} .bw-b-card:hover,${B} .bw-b-card:focus-visible{outline:none;border-color:color-mix(in srgb,var(--t) 55%,transparent);transform:translateY(-1px);box-shadow:inset 3px 0 0 var(--t),0 12px 30px rgba(0,0,0,.35),0 0 24px color-mix(in srgb,var(--t) 18%,transparent)}
    ${B} .bw-b-card header{display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
    ${B} .bw-b-id{min-width:0}
    ${B} .bw-b-flags{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}
    ${B} .bw-b-status,${B} .bw-b-purpose{display:inline-flex;align-items:center;padding:2px 9px;border-radius:999px;font:700 10.5px/1.7 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase}
    ${B} .bw-b-status{color:var(--s);background:color-mix(in srgb,var(--s) 14%,transparent);border:1px solid color-mix(in srgb,var(--s) 45%,transparent)}
    ${B} .bw-b-status:before{content:"";width:6px;height:6px;margin-right:6px;border-radius:50%;background:var(--s);box-shadow:0 0 6px var(--s)}
    ${B} .bw-b-purpose{color:#c9c1d2;border:1px solid rgba(255,255,255,.12)}
    ${B} .bw-b-card h3{margin:0;font:700 24px/1.1 Oswald,'IBM Plex Sans',sans-serif;letter-spacing:.04em;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    ${B} .bw-b-dates{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;color:#8a8096;font-size:12px}${B} .bw-b-dates b{color:#c9c1d2;font-weight:600}
    ${B} .bw-b-ring{position:relative;flex:none;width:72px;height:72px;display:grid;place-items:center;align-content:center;text-align:center}
    ${B} .bw-b-ring svg{position:absolute;inset:0;width:100%;height:100%}
    ${B} .bw-b-ring-track{fill:rgba(0,0,0,.25);stroke:rgba(255,255,255,.08);stroke-width:5}
    ${B} .bw-b-ring-fill{fill:none;stroke:var(--t);stroke-width:5;stroke-linecap:round;filter:drop-shadow(0 0 4px color-mix(in srgb,var(--t) 70%,transparent))}
    ${B} .bw-b-ring b{position:relative;font:700 20px/1 'IBM Plex Sans',system-ui,sans-serif;color:#fff}
    ${B} .bw-b-ring span{position:relative;margin-top:3px;font:700 8.5px 'IBM Plex Mono',monospace;letter-spacing:.1em;color:var(--t)}
    ${B} .bw-b-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(0,0,0,.18)}
    ${B} .bw-b-metric{padding:10px 12px;min-width:0}${B} .bw-b-metric+.bw-b-metric{border-left:1px solid rgba(255,255,255,.06)}
    ${B} .bw-b-metric span{display:block;color:#8a8096;font-size:11px;margin-bottom:3px}
    ${B} .bw-b-metric b{display:block;font:600 14.5px 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#ece6f2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${B} .bw-b-metric[data-tone=ok] b{color:#6fe09d}${B} .bw-b-metric[data-tone=bad] b{color:#ff7d7d}
    ${B} .bw-b-card footer{display:flex;align-items:center;justify-content:space-between;gap:16px}
    ${B} .bw-b-steps{display:flex;gap:4px;flex:none}${B} .bw-b-steps i{width:22px;height:5px;border-radius:3px;background:rgba(255,255,255,.09)}
    ${B} .bw-b-steps i.is-on{background:var(--s);box-shadow:0 0 6px color-mix(in srgb,var(--s) 60%,transparent)}${B} .bw-b-steps i.is-dead{background:rgba(255,107,107,.45)}
    ${B} .bw-b-build{display:flex;align-items:center;gap:10px;flex:1;justify-content:flex-end;color:#8a8096;font-size:12px}
    ${B} .bw-b-bar{width:110px;height:5px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden}${B} .bw-b-bar i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#7a6cff,#b57bff)}
    ${B} .bw-b-build b{color:#c9c1d2;font-variant-numeric:tabular-nums;min-width:36px;text-align:right}
    ${B} .bw-b-empty{display:grid;gap:6px;place-items:center;padding:60px 20px;border:1px dashed rgba(255,255,255,.12);border-radius:14px;color:#9b92a6;text-align:center}${B} .bw-b-empty b{color:#e9e3ef;font-size:16px}
    @media(max-width:1100px){${B} .bw-b-summary{grid-template-columns:repeat(3,minmax(0,1fr))}}
    @media(max-width:700px){${B} .bw-b-summary{grid-template-columns:repeat(2,minmax(0,1fr))}${B} .bw-b-grid{grid-template-columns:1fr}${B} .bw-b-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}${B} .bw-b-metric:nth-child(3){border-left:0}${B} .bw-b-metric:nth-child(n+3){border-top:1px solid rgba(255,255,255,.06)}}
    @media(prefers-reduced-motion:reduce){${B} .bw-b-card{transition:none}${B} .bw-b-card:hover{transform:none}}
  `;document.head.appendChild(style);
})();

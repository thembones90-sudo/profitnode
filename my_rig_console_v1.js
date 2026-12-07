"use strict";
(function installMyRigConsoleV1(){
  if(typeof ROUTES==="undefined"||typeof document==="undefined")return;
  const route=ROUTES.find(r=>r&&r.key==="myrig");
  if(!route||route.__pnMyRigConsoleV1)return;
  route.__pnMyRigConsoleV1=true;
  const prev=route.render;
  const ui={tab:"overview",flash:null};
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const FX=()=>(globalThis.PN_FX&&PN_FX.EUR_RSD)||117.5;
  const CORE=["CPU","GPU","MOBO","RAM","STORAGE","PSU","CASE","COOLER"];
  const cap=s=>{s=String(s||"").toLowerCase();return s.charAt(0).toUpperCase()+s.slice(1)};
  const disp=()=>typeof displayCurrency==="function"?displayCurrency():"RSD";
  const fromEur=e=>money(convert(e,"EUR",disp()),disp());
  const fromRsd=r=>money(convert(r,"RSD",disp()),disp());
  const TYPICAL={CPU:"AMD Ryzen 5 5600",GPU:"NVIDIA GeForce RTX 3060 12GB",label:"RTX 3060 12GB · Ryzen 5 5600"};

  function probeRig(e,swap){
    const slots={};CORE.forEach(k=>{const s=e.slots&&e.slots[k];if(s&&String(s.label||"").trim())slots[k]={kind:"PLANNED",catalogType:k,label:String(s.label).trim(),cost:0,currency:"RSD"}});
    if(swap)Object.keys(swap).forEach(k=>{slots[k]={kind:"PLANNED",catalogType:k,label:swap[k],cost:0,currency:"RSD"}});
    return {id:"__myrig_console__",name:e.name,currency:"RSD",slots};
  }
  const resolved=(rig,k)=>{try{const r=rigSlotResolved(rig.slots[k],k);return r&&r.pn?r.pn:null}catch(_){return null}};
  const profileOf=rig=>{try{return rigHardwareProfile(rig)}catch(_){return null}};
  function priceEur(k,entry){
    if(!entry)return null;
    if(globalThis.PN_BW_INSIGHTS&&(k==="CPU"||k==="GPU")){const p=PN_BW_INSIGHTS.priceOf(k,entry);if(p&&p.eur>0)return p}
    if(k==="MOBO"){const R=globalThis.PN_RADAR_ENGINE,m=R&&R.seeds&&R.seeds.mobo;const c=String(entry.chipset||"").trim(),v=m&&(m[c]||m[c.toLowerCase()]||m[c.toUpperCase()]);if(Number(v)>0)return {eur:Number(v),basis:"RADAR chipset estimate"}}
    return null;
  }

  let cache={key:"",val:null};
  function model(e){
    const key=JSON.stringify([e.slots,e.health,e.buildDate,Store.all("rigs").length,Store.all("projects").length,Store.all("inventory").length,((globalThis.HardwareCatalog||{}).status||"")]);
    if(cache.key===key)return cache.val;
    const rig=probeRig(e),prof=profileOf(rig),cpu=resolved(rig,"CPU"),gpu=resolved(rig,"GPU");
    const out={prof,cpu,gpu,rig};
    if(cpu&&gpu){
      const c=Number(cpu.performance)||0,g=Number(gpu.performance)||0,d=c-g;
      out.verdict=Math.abs(d)<12?{tone:"ok",text:"Balanced: CPU "+c+" and GPU "+g+" pull together"}
        :d>0?{tone:"warn",k:"GPU",text:"GPU-limited: the GPU ("+g+") trails the CPU ("+c+") by "+d+" points, so upgrades belong to the GPU"}
        :{tone:"warn",k:"CPU",text:"CPU-limited: the CPU ("+c+") trails the GPU ("+g+") by "+(-d)+" points, so upgrades belong to the CPU"};
    }
    const mon=e.slots&&e.slots.MONITOR?String(e.slots.MONITOR.specs||"")+" "+String(e.slots.MONITOR.label||""):"",res=mon.match(/(\d{3,4})\s*[x×]\s*(\d{3,4})/),hz=mon.match(/(\d{2,3})\s*Hz/i);
    out.monitor={w:res?Number(res[1]):null,h:res?Number(res[2]):null,hz:hz?Number(hz[1]):null};
    if(gpu){
      const g=Number(gpu.performance)||0,band=(f)=>[Math.round(g*f*0.85/5)*5,Math.round(g*f*1.15/5)*5];
      out.fps={"2160":band(1.45),"1440":band(2.4),"1080":band(3.3)};
      if(cpu){const cap=Math.round((Number(cpu.performance)||0)*2.6/5)*5;["1440","1080"].forEach(r=>{out.fps[r]=out.fps[r].map(v=>Math.min(v,cap))})}
    }
    const mine=prof&&prof.complete?prof.performance:null;
    const others=Store.all("rigs").concat(Store.all("projects")).map(r=>{const p=profileOf(r);return p&&p.complete?{name:r.family||r.name,perf:p.performance}:null}).filter(Boolean);
    if(mine!=null&&others.length){const below=others.filter(o=>o.perf<mine).length;out.rank={pos:others.filter(o=>o.perf>mine).length+1,of:others.length+1,pct:Math.round(100*below/others.length),best:others.slice().sort((a,b)=>b.perf-a.perf)[0]}}
    const typ=probeRig(e,{CPU:TYPICAL.CPU,GPU:TYPICAL.GPU}),tc=resolved(typ,"CPU"),tg=resolved(typ,"GPU");
    if(tc&&tg&&cpu&&gpu&&tc.performance>0&&tg.performance>0)out.typical={cpu:(cpu.performance/tc.performance),gpu:(gpu.performance/tg.performance),label:TYPICAL.label};
    const worth=[];let worthEur=0,paidRsd=0,paidN=0;
    CORE.forEach(k=>{const s=e.slots&&e.slots[k];if(!s||!String(s.label||"").trim())return;const p=priceEur(k,resolved(rig,k)&&resolved(rig,k).data);if(p){worth.push({k,eur:p.eur,basis:p.basis});worthEur+=p.eur}if(Number(s.purchasePrice)>0){paidRsd+=Number(s.purchasePrice);paidN++}});
    out.value={worth,worthEur,paidRsd,paidN,unpriced:CORE.filter(k=>e.slots&&e.slots[k]&&String(e.slots[k].label||"").trim()&&!worth.some(w=>w.k===k)).length};
    try{out.power=globalThis.PN_BW_INSIGHTS?PN_BW_INSIGHTS.powerModel(rig):null}catch(_){out.power=null}
    const drives=Array.isArray(e.slots&&e.slots.STORAGE&&e.slots.STORAGE.stack)?e.slots.STORAGE.stack:[];
    out.drives=drives.map(d=>{const h=parseInt(d.health,10);return {model:d.model,health:Number.isFinite(h)?h:null}});
    out.warnings=out.drives.filter(d=>d.health!=null&&d.health<80).map(d=>({tone:d.health<60?"bad":"warn",text:d.model+" at "+d.health+"% health"+(d.health<60?": back it up and replace it":": keep an eye on it")}));
    if(out.power&&out.power.load>0.8)out.warnings.push({tone:out.power.load>0.95?"bad":"warn",text:"PSU load ~"+Math.round(out.power.load*100)+"% at peak"});
    out.health=(Array.isArray(e.health)?e.health:[]).slice(0,3);
    try{out.upgrades=globalThis.PN_BW_INSIGHTS&&prof&&prof.complete?PN_BW_INSIGHTS.upgradeModel(rig):null}catch(_){out.upgrades=null}
    cache={key,val:out};return out;
  }

  const meter=(pct,tone)=>'<div class="mrc-meter"'+(tone?' data-tone="'+tone+'"':'')+'><i style="width:'+Math.max(2,Math.min(100,pct))+'%"></i></div>';
  function tabOverview(m,radarHtml){
    return (radarHtml||'<p class="mrc-note">Add a CPU and GPU to see the balance.</p>')+(m.verdict?'<p class="mrc-verdict" data-tone="'+m.verdict.tone+'">'+esc(m.verdict.text)+'</p>':'');
  }
  function tabPerformance(m){
    if(!m.fps)return '<p class="mrc-note">Add a rated GPU to estimate performance.</p>';
    const mon=m.monitor,res=mon.h>=2000?"2160":mon.h>=1400?"1440":"1080",label={"2160":"4K","1440":"1440p","1080":"1080p"},b=m.fps[res],hz=mon.hz;
    const head='<div class="mrc-fps"><span class="mrc-k">At your monitor'+(mon.w?' · '+mon.w+'×'+mon.h+(hz?' · '+hz+' Hz':''):'')+'</span><b>~'+b[0]+'–'+b[1]+' fps</b><span class="mrc-sub">'+label[res]+' high settings · estimate'+(hz?(b[1]<hz?' · below your '+hz+' Hz':' · reaches your '+hz+' Hz'):'')+'</span>'+(hz?meter(100*((b[0]+b[1])/2)/hz,b[1]<hz*0.6?"warn":"ok"):'')+'</div>';
    const rows=["2160","1440","1080"].filter(r=>r!==res).map(r=>'<div><span>'+label[r]+'</span><b>~'+m.fps[r][0]+'–'+m.fps[r][1]+' fps</b></div>').join("");
    const rank=m.rank?'<div><span>Your ledger</span><b>#'+m.rank.pos+' of '+m.rank.of+'</b><em>faster than '+m.rank.pct+'% of your builds</em></div>':'';
    const typ=m.typical?'<div><span>vs a common gaming PC</span><b>GPU '+m.typical.gpu.toFixed(1)+'× · CPU '+m.typical.cpu.toFixed(1)+'×</b><em>'+esc(m.typical.label)+'</em></div>':'';
    return head+'<div class="mrc-rows">'+rows+rank+typ+'</div><p class="mrc-foot" title="Frame rates scale from the GPU\'s catalog score ('+(m.gpu?m.gpu.performance:"?")+'/100); 1440p and 1080p are capped by the CPU score. Real results vary by game and settings.">Estimates from catalog scores, not measured</p>';
  }
  function tabValue(m,e){
    const v=m.value,p=m.power;
    const worth=v.worth.length?'<div class="mrc-fps"><span class="mrc-k">Worth today · priced parts</span><b>'+esc(fromEur(v.worthEur))+'</b><span class="mrc-sub">'+v.worth.map(w=>esc((typeof MY_RIG_SLOT_LABEL!=="undefined"&&MY_RIG_SLOT_LABEL[w.k])||w.k)+' '+esc(fromEur(w.eur))).join(' · ')+(v.unpriced?' · '+v.unpriced+' parts have no market price':'')+'</span></div>':'<p class="mrc-note">No market prices for these parts yet.</p>';
    const paid=v.paidN?'<div><span>Paid · '+v.paidN+' parts</span><b>'+esc(fromRsd(v.paidRsd))+'</b>'+(v.worth.length?'<em>'+esc(fromRsd(v.paidRsd-v.worthEur*FX()))+' depreciation on record</em>':'')+'</div>':'<div><span>What you paid</span><b class="mrc-dim">Not recorded</b><em>Open a part and add its purchase price</em></div>';
    const power=p&&p.total?'<div><span>Power at peak</span><b>~'+p.total+' W'+(p.psuW?' of '+p.psuW+' W':'')+'</b>'+(p.load!=null?meter(p.load*100,p.load>0.95?"bad":p.load>0.8?"warn":"ok")+'<em>'+Math.round(p.load*100)+'% load · '+(p.load>0.95?"over the PSU's rating":p.load>0.8?"tight":p.load>0.6?"comfortable":"plenty of headroom")+'</em>':'')+'</div>':'';
    const age=e.buildDate?'':'<div><span>Build date</span><b class="mrc-dim">Not set</b><em>Edit profile to track age and depreciation</em></div>';
    return worth+'<div class="mrc-rows">'+paid+power+age+'</div><p class="mrc-foot" title="Prices are RADAR\'s Serbian asking-price estimates (price forge, seeds). Power: GPU board power, CPU class, board, memory, drives and fans.">Market prices are RADAR estimates</p>';
  }
  function tabHealth(m){
    const warn=m.warnings.length?'<ul class="mrc-warn">'+m.warnings.map(w=>'<li data-tone="'+w.tone+'">'+esc(w.text)+'</li>').join("")+'</ul>':'<p class="mrc-verdict" data-tone="ok">No warnings. Drives and power look healthy.</p>';
    const drives=m.drives.length?'<div class="mrc-drives">'+m.drives.map(d=>'<div><span title="'+attr(d.model)+'">'+esc(d.model)+'</span>'+(d.health!=null?meter(d.health,d.health<60?"bad":d.health<80?"warn":"ok")+'<b>'+d.health+'%</b>':'<em>no reading</em>')+'</div>').join("")+'</div>':'';
    const log=m.health.length?'<div class="mrc-rows">'+m.health.map(h=>'<div><span>'+esc(cap(h.category))+'</span><b>'+esc(h.value||h.label||"")+'</b><em>'+esc(h.label&&h.value?h.label:"")+(h.date?' · '+esc(myRigDate(h.date)):'')+'</em></div>').join("")+'</div>':'<p class="mrc-foot">No temperatures or benchmarks logged yet. Add them under Health notes.</p>';
    return warn+drives+log;
  }
  const TABS=[["overview","Overview"],["performance","Performance"],["value","Value"],["health","Health"]];
  function consoleHtml(m,e,radarHtml){
    const body=ui.tab==="performance"?tabPerformance(m):ui.tab==="value"?tabValue(m,e):ui.tab==="health"?tabHealth(m):tabOverview(m,radarHtml);
    const dot=k=>k==="health"&&m.warnings.length?'<i data-tone="'+(m.warnings.some(w=>w.tone==="bad")?"bad":"warn")+'"></i>':'';
    return '<div class="mrc-console"><div class="mrc-tabs" role="tablist" aria-label="Rig console">'+TABS.map(([k,l])=>'<button type="button" role="tab" aria-selected="'+(ui.tab===k)+'" data-mrc-tab="'+k+'">'+l+dot(k)+'</button>').join("")+'</div><div class="mrc-body" role="tabpanel">'+body+'</div></div>';
  }

  function upgradeHtml(m){
    const up=m.upgrades;
    if(!up||up.state!=="ok")return {status:null,body:""};
    const goals=typeof RoadTo!=="undefined"&&RoadTo.activeList?RoadTo.activeList():[];
    const item=(c,i)=>{
      const name=c.src==="vault"?c.name:((c.e.brand||"")+" "+(c.e.model||c.e.series||"")).trim(),k=c.k,goal=goals.find(g=>String(g.name).toLowerCase()===name.toLowerCase());
      const cost=c.src==="vault"?"Already in your Parts Vault":"~"+esc(fromEur(c.price.eur))+(c.resale?" · ~"+esc(fromEur(c.net))+" net after selling yours":"");
      const nowScore=k==="GPU"?(m.gpu&&m.gpu.performance):(m.cpu&&m.cpu.performance),newScore=c.e&&Number(c.e.overall);
      return '<li class="mrc-up'+(i===0?' is-best':'')+'"><div class="mrc-up-id"><span class="mrc-up-k">'+(i===0?"Best next":c.isJump?"Tier jump":"Option")+' · '+k+'</span><b>'+esc(name)+'</b><em>Rig +'+Math.round(c.gain)+(nowScore&&newScore?' · '+k+' '+nowScore+' → '+newScore:'')+(c.tierUp>0?' · tier up':'')+' · '+cost+'</em></div>'
        +(c.src==="vault"?'':'<div class="mrc-up-act"><button type="button" data-mrc-hunt="'+attr(name)+'" data-mrc-hunt-url="'+attr(PN_BW_INSIGHTS.huntUrl(c.e))+'">Hunt on RADAR</button>'+(goal?'<button type="button" data-mrc-goal="'+attr(goal.id)+'">In ROAD TO ↗</button>':'<button type="button" class="is-primary" data-mrc-quest="'+attr(name)+'" data-mrc-quest-k="'+k+'" data-mrc-quest-eur="'+attr(c.price.eur)+'">Make it a quest</button>')+'</div>')+'</li>';
    };
    const list=up.vault.slice(0,1).concat(up.picks);
    if(!list.length)return {status:{tone:"ok",text:"No upgrade worth the money right now"},body:'<p class="mrc-note">Nothing on the market adds enough performance per euro without new conflicts.</p>'};
    const best=list[0],bestName=best.src==="vault"?best.name:((best.e.brand||"")+" "+(best.e.model||"")).trim();
    return {status:{tone:"up",text:"Best next: "+bestName+" · rig +"+Math.round(best.gain)+(best.src==="vault"?" · in your Vault":" · ~"+fromEur(best.net)+" net")},
      body:'<div class="mrc-upgrades"><div class="mrc-up-head"><b>Upgrade advisor</b><span>Ranked by rig performance per euro · RADAR prices · no new Build Check conflicts</span></div>'+(ui.flash?'<p class="mrc-flash">'+esc(ui.flash)+'</p>':'')+'<ul>'+list.map(item).join("")+'</ul></div>'};
  }

  route.render=function(){
    const html=String(prev.apply(this,arguments));
    try{
      const e=MyRig.get(),tpl=document.createElement("template");tpl.innerHTML=html;
      const root=tpl.content.querySelector(".content[data-mr2]");if(!root)return html;
      const m=model(e);
      const radarBox=root.querySelector(".mr2-hero-radar");
      const radarSvg=radarBox?radarBox.querySelector(".mr2-radar"):null;
      const holder=document.createElement("div");holder.className="mr2-hero-radar mrc-host";holder.innerHTML=consoleHtml(m,e,radarSvg?radarSvg.outerHTML:"");
      if(radarBox)radarBox.replaceWith(holder);else{const hero=root.querySelector(".mr2-hero");if(hero)hero.appendChild(holder)}
      root.querySelectorAll(".mr2-tile.is-filled[data-myrig-slot]").forEach(t=>{
        const k=t.getAttribute("data-myrig-slot"),w=m.value.worth.find(x=>x.k===k),s=e.slots[k];if(!w&&!(s&&Number(s.purchasePrice)>0))return;
        const line=document.createElement("div");line.className="mrc-worth";
        line.innerHTML=(w?'<span title="'+attr(w.basis)+'">Worth ~'+esc(fromEur(w.eur))+' today</span>':'')+(s&&Number(s.purchasePrice)>0?'<span>Paid '+esc(fromRsd(Number(s.purchasePrice)))+'</span>':'');
        const foot=t.querySelector(".mr2-tile-foot");foot?foot.before(line):t.appendChild(line);
      });
      const plans=root.querySelector('.pn-myrig-acc[data-myrig-acc="plans"]');
      if(plans){
        const u=upgradeHtml(m);
        if(u.status){const em=plans.querySelector(".pn-myrig-acc-titles em");if(em){em.textContent=u.status.text;plans.setAttribute("data-status",u.status.tone==="up"?"ok":u.status.tone)}plans.classList.add("mrc-has-advice")}
        const body=plans.querySelector(".pn-myrig-acc-body");if(body&&u.body)body.insertAdjacentHTML("afterbegin",u.body);
      }
      return tpl.innerHTML;
    }catch(_){return html}
  };

  document.addEventListener("click",ev=>{
    const t=ev.target&&ev.target.closest?ev.target:null;if(!t)return;
    const tab=t.closest("[data-mrc-tab]");if(tab){ev.preventDefault();ui.tab=tab.getAttribute("data-mrc-tab");render();return}
    const hunt=t.closest("[data-mrc-hunt]");
    if(hunt){ev.preventDefault();ev.stopPropagation();const UI=globalThis.PN_RADAR_UI;if(!UI||!UI.addHuntFor){ui.flash="RADAR isn't available right now.";render();return}const r=UI.addHuntFor(hunt.getAttribute("data-mrc-hunt"),hunt.getAttribute("data-mrc-hunt-url"));ui.flash=r&&r.existed?"Already hunting "+hunt.getAttribute("data-mrc-hunt")+" on RADAR.":"Hunting "+hunt.getAttribute("data-mrc-hunt")+" on RADAR: newest KupujemProdajem listings.";render();return}
    const q=t.closest("[data-mrc-quest]");
    if(q){ev.preventDefault();ev.stopPropagation();if(typeof RoadTo==="undefined")return;const name=q.getAttribute("data-mrc-quest"),k=q.getAttribute("data-mrc-quest-k"),eur=Number(q.getAttribute("data-mrc-quest-eur"))||0;
      const g=RoadTo.create({name,category:k,target:Math.round(eur*FX()),refType:"catalog",targetSlot:k});ui.flash=g?"ROAD TO quest created: "+name+" · target "+fromEur(eur)+". Save toward it on ROAD TO.":"Could not create the quest.";cache.key="";render();return}
    const go=t.closest("[data-mrc-goal]");
    if(go){ev.preventDefault();ev.stopPropagation();if(typeof RoadToUI!=="undefined")RoadToUI.focusId=go.getAttribute("data-mrc-goal");state.route="roadto";render();}
  },true);

  const M='.content[data-mr2]';
  const style=document.createElement("style");style.id="pn-my-rig-console-v1";style.textContent=`
    ${M} .mr2-hero{grid-template-columns:minmax(0,1.15fr) minmax(220px,.5fr) minmax(330px,.95fr)!important}
    ${M} .mrc-host{align-self:stretch;align-content:stretch!important;justify-items:stretch!important}
    ${M} .mrc-console{display:flex;flex-direction:column;height:100%;min-height:clamp(240px,27vh,330px);border:1px solid rgba(255,255,255,.08);border-radius:14px;background:rgba(0,0,0,.24);overflow:hidden}
    ${M} .mrc-tabs{display:flex;gap:2px;padding:4px;border-bottom:1px solid rgba(255,255,255,.06);background:rgba(255,255,255,.02)}
    ${M} .mrc-tabs button{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:30px;border:0;border-radius:9px;background:transparent;color:#9b92a6;font:600 12.5px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
    ${M} .mrc-tabs button:hover{color:#fff;background:rgba(255,255,255,.04)}
    ${M} .mrc-tabs button[aria-selected=true]{color:#fff;background:color-mix(in srgb,var(--t) 20%,rgba(255,255,255,.04));box-shadow:inset 0 -2px 0 var(--t)}
    ${M} .mrc-tabs button i{width:7px;height:7px;border-radius:50%;background:#f2c94c;box-shadow:0 0 6px #f2c94c}${M} .mrc-tabs button i[data-tone=bad]{background:#ff6b6b;box-shadow:0 0 6px #ff6b6b}
    ${M} .mrc-body{flex:1;display:flex;flex-direction:column;gap:10px;padding:12px 16px;min-height:0;overflow:auto}
    ${M} .mrc-body .mr2-radar{align-self:center;max-height:clamp(150px,17vh,230px)}
    ${M} .mrc-verdict{margin:0;padding:8px 11px;border-radius:9px;font-size:12.5px;line-height:1.4;color:#dcd3e6;background:rgba(255,255,255,.04);border-left:3px solid #8a8096}
    ${M} .mrc-verdict[data-tone=ok]{border-left-color:#3ecf7e}${M} .mrc-verdict[data-tone=warn]{border-left-color:#f2c94c}
    ${M} .mrc-fps{display:grid;gap:3px}${M} .mrc-k{color:#8a8096;font-size:11.5px}
    ${M} .mrc-fps>b{color:#fff;font:700 26px/1.1 'IBM Plex Sans',system-ui,sans-serif;text-shadow:0 0 18px color-mix(in srgb,var(--t) 40%,transparent)}
    ${M} .mrc-sub{color:#a99fb6;font-size:12px}
    ${M} .mrc-meter{height:6px;border-radius:4px;background:rgba(255,255,255,.07);overflow:hidden;margin-top:4px}${M} .mrc-meter i{display:block;height:100%;border-radius:4px;background:#3ecf7e}
    ${M} .mrc-meter[data-tone=warn] i{background:#f2c94c}${M} .mrc-meter[data-tone=bad] i{background:#ff6b6b}
    ${M} .mrc-rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 16px}
    ${M} .mrc-rows>div{display:grid;gap:2px;min-width:0}${M} .mrc-rows span{color:#8a8096;font-size:11px}${M} .mrc-rows b{color:#f0eaf6;font:600 14px 'IBM Plex Sans',system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${M} .mrc-rows em{color:#8a8096;font-style:normal;font-size:11px}${M} .mrc-dim{color:#8a8096!important;font-weight:500!important}
    ${M} .mrc-foot{margin:auto 0 0;color:#6f6680;font-size:10.5px;cursor:help}${M} .mrc-note{margin:0;color:#8a8096;font-size:12.5px}
    ${M} .mrc-warn{list-style:none;margin:0;padding:0;display:grid;gap:6px}${M} .mrc-warn li{padding:7px 11px;border-radius:9px;font-size:12.5px;color:#f5e7c4;background:rgba(242,201,76,.08);border-left:3px solid #f2c94c}${M} .mrc-warn li[data-tone=bad]{color:#ffd2d2;background:rgba(255,107,107,.08);border-left-color:#ff6b6b}
    ${M} .mrc-drives{display:grid;gap:6px}${M} .mrc-drives>div{display:grid;grid-template-columns:minmax(0,1.4fr) 1fr 40px;align-items:center;gap:10px;font-size:12px;color:#c9c1d2}
    ${M} .mrc-drives span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}${M} .mrc-drives .mrc-meter{margin:0}${M} .mrc-drives b{text-align:right;color:#f0eaf6}${M} .mrc-drives em{grid-column:2/4;color:#6f6680;font-style:normal;font-size:11px}
    ${M} .mrc-worth{display:flex;gap:12px;margin-top:4px;color:#a99fb6;font-size:11.5px}${M} .mrc-worth span:first-child{color:#cdbf8f}
    ${M} .pn-myrig-acc.mrc-has-advice .pn-myrig-acc-titles em{color:#d9c47a!important}
    ${M} .mrc-upgrades{display:grid;gap:10px;margin-bottom:12px}
    ${M} .mrc-up-head{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline}${M} .mrc-up-head b{color:#fff;font-size:14px}${M} .mrc-up-head span{color:#8a8096;font-size:11.5px}
    ${M} .mrc-upgrades ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px}
    ${M} .mrc-up{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border:1px solid rgba(255,255,255,.08);border-radius:12px;background:rgba(255,255,255,.025)}
    ${M} .mrc-up.is-best{border-color:rgba(217,196,122,.5);background:linear-gradient(180deg,rgba(217,196,122,.1),rgba(255,255,255,.02));box-shadow:0 0 22px rgba(217,196,122,.12)}
    ${M} .mrc-up-id{display:grid;gap:3px}${M} .mrc-up-k{color:#d9c47a;font:700 10px 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase}${M} .mrc-up:not(.is-best) .mrc-up-k{color:#8a8096}
    ${M} .mrc-up-id b{color:#fff;font-size:15px}${M} .mrc-up-id em{color:#a99fb6;font-style:normal;font-size:12px;line-height:1.4}
    ${M} .mrc-up-act{display:flex;gap:8px;flex-wrap:wrap}
    ${M} .mrc-up-act button{min-height:30px;padding:0 12px;border:1px solid rgba(255,255,255,.16);border-radius:8px;background:transparent;color:#e9e3ef;font:600 12px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
    ${M} .mrc-up-act button:hover{border-color:rgba(255,255,255,.35)}${M} .mrc-up-act button.is-primary{border-color:#d9c47a;background:rgba(217,196,122,.16);color:#fff2c8}
    ${M} .mrc-flash{margin:0;padding:8px 12px;border-radius:9px;background:rgba(62,207,126,.1);color:#b8f0cd;font-size:12.5px}
    @media(max-width:1280px){${M} .mr2-hero{grid-template-columns:minmax(0,1fr) minmax(240px,.7fr)!important}}
    @media(max-width:760px){${M} .mr2-hero{grid-template-columns:1fr!important}}
  `;document.head.appendChild(style);
  globalThis.PN_MY_RIG_CONSOLE=Object.freeze({model:e=>model(e||MyRig.get()),ui});
})();

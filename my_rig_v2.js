"use strict";
(function installMyRigV2(){
  if(typeof ROUTES==="undefined"||typeof document==="undefined")return;
  const route=ROUTES.find(r=>r&&r.key==="myrig");
  if(!route||route.__pnMyRigV2)return;
  route.__pnMyRigV2=true;
  const prev=route.render;
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const CORE=["CPU","GPU","MOBO","RAM","STORAGE","PSU","COOLER","CASE"],SETUP=["MONITOR","KEYBOARD","MOUSE"];
  const cap=s=>{s=String(s||"").toLowerCase();return s.charAt(0).toUpperCase()+s.slice(1)};
  const tierVar=t=>t?"var(--pn-t-"+String(t).toLowerCase()+",#8a84a0)":"#5d566a";
  const I=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const ICON={
    CPU:I('<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5" rx=".6"/><path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3"/>'),
    GPU:I('<rect x="2.5" y="6" width="19" height="10" rx="1.5"/><circle cx="8.5" cy="11" r="2.6"/><circle cx="15.5" cy="11" r="2.6"/><path d="M4 16v2.5M7 16v2.5"/>'),
    MOBO:I('<rect x="3.5" y="3.5" width="17" height="17" rx="1.5"/><rect x="7" y="7" width="5" height="5" rx=".6"/><path d="M15 7h2.5M15 10h2.5M7 15.5h10.5M7 18h6"/>'),
    RAM:I('<rect x="2.5" y="8" width="19" height="8" rx="1"/><path d="M6 11v2M9.5 11v2M13 11v2M16.5 11v2M5 16v2M19 16v2"/>'),
    STORAGE:I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3.4"/><path d="M17 16.5h.01"/>'),
    PSU:I('<rect x="3" y="5" width="18" height="14" rx="1.5"/><circle cx="10" cy="12" r="3.8"/><path d="M10 9.5v5M7.5 12h5M16.5 9h1.5M16.5 12h1.5M16.5 15h1.5"/>'),
    COOLER:I('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.6"/><path d="M12 10.4c-.5-2.6.6-4.6 2.8-5.2M13.6 12c2.6-.5 4.6.6 5.2 2.8M12 13.6c.5 2.6-.6 4.6-2.8 5.2M10.4 12c-2.6.5-4.6-.6-5.2-2.8"/>'),
    CASE:I('<rect x="6" y="2.5" width="12" height="19" rx="1.5"/><path d="M9 6h6M9 9h6"/><circle cx="12" cy="15.5" r="2.4"/>'),
    MONITOR:I('<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M9 20.5h6M12 16.5v4"/>'),
    KEYBOARD:I('<rect x="2" y="7" width="20" height="10" rx="1.5"/><path d="M5.5 10h.01M8.5 10h.01M11.5 10h.01M14.5 10h.01M17.5 10h.01M7 14h10"/>'),
    MOUSE:I('<rect x="7" y="3" width="10" height="18" rx="5"/><path d="M12 3v6"/>')
  };
  function tierOf(k,s){
    if(!s||!String(s.label||"").trim())return null;
    let t=null,perf=null;
    try{t=MyRig.slotTier(k,s.label)}catch(_){}
    try{const c=MyRig.componentPn&&MyRig.componentPn(k,String(s.label).trim());if(c&&c.performance!=null)perf=Number(c.performance)}catch(_){}
    if(t&&t.performance!=null)perf=Number(t.performance);
    return {name:t?t.tierName:null,index:t&&Number.isFinite(t.tier)?t.tier:null,perf:Number.isFinite(perf)&&perf>0?Math.round(perf):null};
  }
  function tile(k,s){
    const label=(typeof MY_RIG_SLOT_LABEL!=="undefined"&&MY_RIG_SLOT_LABEL[k])||k,icon=ICON[k]||ICON.CASE;
    if(!s||!String(s.label||"").trim())return '<button type="button" class="mr2-tile is-empty" data-myrig-slot="'+k+'" data-myrig-slot-edit="'+k+'" title="Add '+attr(label)+'"><span class="mr2-ico">'+icon+'</span><span class="mr2-cat">'+esc(label)+'</span><span class="mr2-add">+ Add part</span></button>';
    const t=tierOf(k,s),spec=String(s.specs||"").split("·").map(x=>x.trim()).filter(Boolean).slice(0,Array.isArray(s.stack)&&s.stack.length>1?2:3).join(" · ");
    const stack=Array.isArray(s.stack)&&s.stack.length>1?'<div class="mr2-stack" title="'+attr(s.stack.map(d=>d.model+(d.health?" · "+d.health:"")).join("\n"))+'"><span>'+s.stack.length+' drives'+(s.stackTotal?' · '+esc(s.stackTotal):'')+'</span>'+s.stack.map(d=>{const h=parseInt(d.health,10);return '<i data-h="'+(d.health?(h>=90?"ok":h>=70?"warn":"bad"):"na")+'"></i>'}).join("")+'</div>':'';
    const perf=t&&t.perf!=null?'<div class="mr2-perf"><span>Performance</span><div class="mr2-perf-bar"><i style="width:'+Math.min(100,t.perf)+'%"></i></div><b>'+t.perf+'</b></div>':'';
    return '<div class="mr2-tile is-filled'+(t&&t.name==="ARTIFACT"?" is-artifact":"")+'" style="--t:'+tierVar(t&&t.name)+'" data-myrig-slot="'+k+'" data-myrig-slot-edit="'+k+'" role="button" tabindex="0" title="Edit '+attr(label)+'">'
      +'<div class="mr2-tile-head"><span class="mr2-ico">'+icon+'</span><span class="mr2-cat">'+esc(label)+'</span>'+(t&&t.name?'<span class="mr2-tier">'+esc(cap(t.name))+'</span>':'<span class="mr2-tier is-none">Unrated</span>')+'</div>'
      +'<div class="mr2-model">'+esc(s.label)+'</div>'+(spec?'<div class="mr2-spec" title="'+attr(s.specs||"")+'">'+esc(spec)+'</div>':'')+perf+stack
      +'<div class="mr2-tile-foot">'+(s.vaultId?'<button type="button" class="mr2-vault" data-open-entity="inventory" data-id="'+attr(s.vaultId)+'" title="Open in Parts Vault">Parts Vault ↗</button>':'<span></span>')+'<span class="mr2-edit">Edit</span></div></div>';
  }
  function radar(axes){
    const n=axes.length,cx=110,cy=104,R=70,pt=(i,r)=>{const a=-Math.PI/2+i*2*Math.PI/n;return [cx+r*Math.cos(a),cy+r*Math.sin(a)]};
    const poly=f=>axes.map((a,i)=>pt(i,R*f(a)).map(v=>v.toFixed(1)).join(",")).join(" ");
    const rings=[.25,.5,.75,1].map(f=>'<polygon class="mr2-r-ring" points="'+poly(()=>f)+'"/>').join("");
    const spokes=axes.map((a,i)=>{const p=pt(i,R);return '<line class="mr2-r-spoke" x1="'+cx+'" y1="'+cy+'" x2="'+p[0].toFixed(1)+'" y2="'+p[1].toFixed(1)+'"/>'}).join("");
    const dots=axes.map((a,i)=>{const p=pt(i,R*a.value/100);return '<circle class="mr2-r-dot" cx="'+p[0].toFixed(1)+'" cy="'+p[1].toFixed(1)+'" r="3.4" style="fill:'+tierVar(a.tierName)+'"/>'}).join("");
    const labels=axes.map((a,i)=>{const p=pt(i,R+20),anchor=Math.abs(p[0]-cx)<4?"middle":p[0]>cx?"start":"end";return '<text class="mr2-r-label" x="'+p[0].toFixed(1)+'" y="'+(p[1]+3).toFixed(1)+'" text-anchor="'+anchor+'">'+esc(cap(a.label))+'<tspan x="'+p[0].toFixed(1)+'" dy="12" style="fill:'+tierVar(a.tierName)+'">'+esc(a.tierName?cap(a.tierName):"—")+'</tspan></text>'}).join("");
    return '<svg class="mr2-radar" viewBox="0 0 220 220" role="img" aria-label="Component tier balance">'+rings+spokes+'<polygon class="mr2-r-fill" points="'+poly(a=>a.value/100)+'"/>'+dots+labels+'</svg>';
  }
  function hero(e){
    const s=e.slots||{},overall=typeof MY_RIG_CANONICAL_LOADOUT!=="undefined"?MY_RIG_CANONICAL_LOADOUT.overallTier:null;
    const tiers=CORE.map(k=>tierOf(k,s[k])).filter(t=>t&&t.index!=null),total=(typeof PN_GEAR_TIERS!=="undefined"?PN_GEAR_TIERS.length:7);
    const power=tiers.length?Math.round(tiers.reduce((a,t)=>a+(t.index+1)/total,0)/tiers.length*100):null;
    const filled=(typeof MY_RIG_LOADOUT_ORDER!=="undefined"?MY_RIG_LOADOUT_ORDER:CORE.concat(SETUP)).filter(k=>s[k]&&String(s[k].label||"").trim()).length,all=typeof MY_RIG_LOADOUT_ORDER!=="undefined"?MY_RIG_LOADOUT_ORDER.length:11;
    const short=k=>{const n=s[k];if(!n||!String(n.label||"").trim())return "";const c=typeof MY_RIG_CANONICAL_LOADOUT!=="undefined"&&MY_RIG_CANONICAL_LOADOUT.slots&&MY_RIG_CANONICAL_LOADOUT.slots[k];return c&&c.short&&String(n.label).trim()===c.label?c.short:String(n.label).trim()};
    const plat=(String((s.MOBO&&s.MOBO.specs)||"")+" "+String((s.RAM&&s.RAM.specs)||"")).match(/\b(AM5|AM4|LGA\s*\d+)\b/i);
    const spec=[["CPU",short("CPU")],["GPU",short("GPU")],["Memory",short("RAM")],["Storage",s.STORAGE&&s.STORAGE.stackTotal?s.STORAGE.stackTotal:short("STORAGE")]].filter(x=>x[1]);
    let badges=[];try{badges=myRigBadges(e)}catch(_){}
    let axes=[];try{axes=myRigRadarAxes(e)}catch(_){}
    let days=null;if(e.buildDate){const b=new Date(e.buildDate+"T00:00:00").getTime();if(Number.isFinite(b))days=Math.max(0,Math.floor((Date.now()-b)/864e5))}
    const c=2*Math.PI*44,f=power==null?0:power/100;
    const art=e.image?'<img src="'+attr(e.image)+'" alt="'+attr(e.name)+'">':ICON.CASE;
    return '<section class="mr2-hero" style="--t:'+tierVar(overall)+'" data-myrig-hero>'
      +'<div class="mr2-hero-glow" aria-hidden="true"></div>'
      +'<div class="mr2-hero-main"><div class="mr2-hero-art'+(e.image?' has-img':'')+'">'+art+'</div><div class="mr2-hero-id">'
      +'<div class="mr2-eyebrow"><span>Personal rig</span><span class="mr2-status" data-s="'+attr(String(e.status||"ACTIVE").toLowerCase())+'">'+esc(cap(e.status||"ACTIVE"))+'</span></div>'
      +'<h1 class="mr2-name" data-myrig-name>'+esc(e.name)+'</h1>'+(e.subtitle?'<div class="mr2-sub">'+esc(e.subtitle)+'</div>':'')
      +(overall?'<div class="mr2-class"><span class="mr2-crest">'+esc(cap(overall))+'</span><span>rig class</span></div>':'')
      +'<div class="mr2-badges">'+badges.map(b=>'<span title="'+attr(b.title||"")+'">'+esc(cap(b.label))+'</span>').join("")+'</div>'
      +'<div class="mr2-actions"><button type="button" class="mr2-btn" data-myrig-edit>Edit profile</button></div>'
      +'</div></div>'
      +'<div class="mr2-hero-side"><div class="mr2-power"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" class="mr2-p-track"/><circle cx="50" cy="50" r="44" class="mr2-p-fill" stroke-dasharray="'+(c*f).toFixed(1)+' '+c.toFixed(1)+'" transform="rotate(-90 50 50)"/></svg><b>'+(power==null?"—":power)+'</b><span>Rig power</span></div>'
      +'<dl class="mr2-facts"><div><dt>Parts tracked</dt><dd>'+filled+' / '+all+'</dd></div>'+(plat?'<div><dt>Platform</dt><dd>'+esc(plat[1].toUpperCase())+'</dd></div>':'')+(e.buildDate?'<div><dt>Built</dt><dd>'+esc(myRigDate(e.buildDate))+'</dd></div>':'')+(days!=null?'<div><dt>In service</dt><dd>'+(days>=365?(days/365).toFixed(1)+' years':days+' days')+'</dd></div>':'')+'</dl></div>'
      +(axes.some(a=>a.tierName)?'<div class="mr2-hero-radar"><span class="mr2-label">Component balance</span>'+radar(axes)+'</div>':'')
      +(spec.length?'<div class="mr2-specline">'+spec.map(x=>'<div><span>'+x[0]+'</span><b>'+esc(x[1])+'</b></div>').join("")+'</div>':'')
      +(e.notes?'<p class="mr2-notes">'+esc(e.notes)+'</p>':'')
      +'</section>';
  }
  route.render=function(){
    const html=String(prev.apply(this,arguments));
    try{
      const e=MyRig.get(),tpl=document.createElement("template");tpl.innerHTML=html;
      const root=tpl.content.querySelector(".content");if(!root)return html;
      const loadout=root.querySelector("[data-myrig-loadout]");if(!loadout)return html;
      const s=e.slots||{};
      const extras=[...loadout.querySelectorAll(".panel-body > *")].filter(n=>!n.classList.contains("pn-myrig-screen"));
      const wrap=document.createElement("div");wrap.className="mr2-board";
      wrap.innerHTML=hero(e)
        +'<section class="mr2-section"><header><h2>Core hardware</h2><span>'+CORE.filter(k=>s[k]&&String(s[k].label||"").trim()).length+' / '+CORE.length+'</span></header><div class="mr2-grid">'+CORE.map(k=>tile(k,s[k])).join("")+'</div></section>'
        +'<section class="mr2-section"><header><h2>Setup</h2><span>'+SETUP.filter(k=>s[k]&&String(s[k].label||"").trim()).length+' / '+SETUP.length+'</span></header><div class="mr2-grid mr2-grid-setup">'+SETUP.map(k=>tile(k,s[k])).join("")+'</div></section>';
      const editSlot=document.createElement("div");editSlot.className="mr2-editor";extras.forEach(n=>editSlot.appendChild(n));
      loadout.replaceWith(wrap);
      if(editSlot.childNodes.length){const key=typeof MyRigUI!=="undefined"&&MyRigUI.slotKey;const at=key?wrap.querySelector('.mr2-tile[data-myrig-slot="'+key+'"]'):null;const sec=at?at.closest(".mr2-section"):wrap.lastElementChild;sec.after(editSlot);}
      const lower=[...root.querySelectorAll(":scope > .pn-myrig-acc, :scope > .panel:not(.pn-myrig-edit):not([data-myrig-loadout])")].filter(n=>!n.closest(".mr2-board")&&n!==editSlot);
      if(lower.length){const grid=document.createElement("div");grid.className="mr2-lower";lower[0].before(grid);lower.forEach(n=>grid.appendChild(n));}
      root.setAttribute("data-mr2","1");
      return tpl.innerHTML;
    }catch(_){return html}
  };
  document.addEventListener("keydown",ev=>{
    if(ev.key!=="Enter"&&ev.key!==" ")return;const t=ev.target&&ev.target.closest&&ev.target.closest(".mr2-tile.is-filled");if(!t||ev.target!==t)return;ev.preventDefault();t.click();
  });
  const M='.content[data-mr2]';
  const style=document.createElement("style");style.id="pn-my-rig-v2";style.textContent=`
    ${M}{background:radial-gradient(1200px 500px at 30% -10%,color-mix(in srgb,var(--pn-t-legendary,#ff9a3c) 7%,transparent),transparent 70%),#100c16!important;padding:14px clamp(16px,2vw,32px) 18px!important}
    ${M}>*{max-width:1880px!important;margin-left:auto!important;margin-right:auto!important}
    ${M} .mr2-board{display:grid;gap:clamp(12px,1.6vh,22px);margin-bottom:clamp(12px,1.6vh,22px)}
    ${M} .mr2-hero{position:relative;isolation:isolate;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(220px,.55fr) minmax(250px,.75fr);grid-template-areas:"main side radar" "spec spec radar" "notes notes notes";gap:14px 26px;padding:clamp(16px,2.2vh,30px) 28px;border:1px solid color-mix(in srgb,var(--t) 35%,rgba(255,255,255,.06));border-radius:20px;background:linear-gradient(135deg,color-mix(in srgb,var(--t) 13%,#17111f),#130e1a 55%,#110c17);overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.04)}
    ${M} .mr2-hero-glow{position:absolute;inset:-40% -10% auto auto;width:70%;height:160%;z-index:-1;background:radial-gradient(closest-side,color-mix(in srgb,var(--t) 22%,transparent),transparent);filter:blur(10px);pointer-events:none}
    ${M} .mr2-hero:after{content:"";position:absolute;inset:0;z-index:-1;background-image:${(globalThis.PN_RIG_BACKDROP&&PN_RIG_BACKDROP.circuit)||"none"};background-size:260px;opacity:.05;-webkit-mask-image:linear-gradient(100deg,#000,transparent 65%);mask-image:linear-gradient(100deg,#000,transparent 65%)}
    ${M} .mr2-hero-main{grid-area:main;display:flex;gap:26px;align-items:center;min-width:0}
    ${M} .mr2-hero-art{flex:none;display:grid;place-items:center;width:92px;height:112px;border-radius:14px;border:1px solid color-mix(in srgb,var(--t) 40%,transparent);background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--t) 25%,transparent),rgba(0,0,0,.35) 70%);color:var(--t);box-shadow:0 0 40px color-mix(in srgb,var(--t) 25%,transparent),inset 0 0 30px rgba(0,0,0,.5)}
    ${M} .mr2-hero-art svg{width:50px;height:50px;stroke-width:1.1;filter:drop-shadow(0 0 10px color-mix(in srgb,var(--t) 70%,transparent))}
    ${M} .mr2-hero-art.has-img{overflow:hidden}${M} .mr2-hero-art img{width:100%;height:100%;object-fit:cover}
    ${M} .mr2-hero-id{min-width:0}
    ${M} .mr2-eyebrow{display:flex;gap:10px;align-items:center;color:#a99fb6;font:600 11px 'IBM Plex Mono',monospace;letter-spacing:.16em;text-transform:uppercase}
    ${M} .mr2-status{padding:2px 9px;border-radius:999px;letter-spacing:.08em;color:#7fe3a7;background:rgba(62,207,126,.12);border:1px solid rgba(62,207,126,.4)}
    ${M} .mr2-status[data-s=shelved]{color:#a99fb6;background:rgba(255,255,255,.05);border-color:rgba(255,255,255,.15)}
    ${M} .mr2-name{margin:8px 0 2px;font:700 clamp(34px,3.2vw,52px)/.95 Oswald,'IBM Plex Sans',sans-serif;letter-spacing:.03em;background:linear-gradient(180deg,#fff 30%,color-mix(in srgb,var(--t) 60%,#fff));-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:none;filter:drop-shadow(0 4px 20px color-mix(in srgb,var(--t) 30%,transparent))}
    ${M} .mr2-sub{color:#c9c1d2;font-size:15px}
    ${M} .mr2-class{display:flex;align-items:center;gap:10px;margin-top:10px;color:#a99fb6;font-size:13px}
    ${M} .mr2-crest{padding:5px 14px;border-radius:8px;border:1px solid var(--t);background:color-mix(in srgb,var(--t) 16%,transparent);color:var(--t);font:700 13px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;box-shadow:0 0 18px color-mix(in srgb,var(--t) 35%,transparent)}
    ${M} .mr2-badges{display:inline-flex;flex-wrap:wrap;gap:6px;margin:10px 10px 0 0;vertical-align:middle}${M} .mr2-badges:empty{display:none}
    ${M} .mr2-badges span{padding:3px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.04);color:#ddd4e6;font-size:12px}
    ${M} .mr2-actions{display:inline-block;margin-top:10px;vertical-align:middle}
    ${M} .mr2-btn{min-height:30px;padding:0 16px;border:1px solid rgba(255,255,255,.18);border-radius:10px;background:rgba(255,255,255,.05);color:#f4f0f8;font:600 13px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}
    ${M} .mr2-btn:hover{border-color:var(--t);background:color-mix(in srgb,var(--t) 14%,transparent)}
    ${M} .mr2-hero-side{grid-area:side;display:flex;align-items:center;gap:22px}
    ${M} .mr2-power{position:relative;flex:none;width:108px;height:108px;display:grid;place-items:center;align-content:center;text-align:center}
    ${M} .mr2-power svg{position:absolute;inset:0}
    ${M} .mr2-p-track{fill:rgba(0,0,0,.25);stroke:rgba(255,255,255,.07);stroke-width:6}
    ${M} .mr2-p-fill{fill:none;stroke:var(--t);stroke-width:6;stroke-linecap:round;filter:drop-shadow(0 0 6px color-mix(in srgb,var(--t) 70%,transparent))}
    ${M} .mr2-power b{position:relative;font:700 32px/1 'IBM Plex Sans',system-ui,sans-serif;color:#fff}
    ${M} .mr2-power span{position:relative;margin-top:4px;color:var(--t);font:600 10px 'IBM Plex Mono',monospace;letter-spacing:.14em;text-transform:uppercase}
    ${M} .mr2-facts{display:grid;grid-template-columns:1fr 1fr;gap:8px 18px;margin:0}
    ${M} .mr2-facts dt{color:#8a8096;font-size:11px}${M} .mr2-facts dd{margin:2px 0 0;color:#f0eaf6;font:600 14px 'IBM Plex Sans',system-ui,sans-serif}
    ${M} .mr2-hero-radar{grid-area:radar;display:grid;align-content:center;justify-items:center;gap:4px}
    ${M} .mr2-label{color:#8a8096;font:600 10.5px 'IBM Plex Mono',monospace;letter-spacing:.16em;text-transform:uppercase}
    ${M} .mr2-radar{width:100%;max-width:clamp(200px,22vh,300px);max-height:clamp(180px,20vh,280px);overflow:visible}
    ${M} .mr2-r-ring{fill:none;stroke:rgba(255,255,255,.07)}${M} .mr2-r-spoke{stroke:rgba(255,255,255,.07)}
    ${M} .mr2-r-fill{fill:color-mix(in srgb,var(--t) 22%,transparent);stroke:var(--t);stroke-width:1.8;stroke-linejoin:round;filter:drop-shadow(0 0 8px color-mix(in srgb,var(--t) 55%,transparent))}
    ${M} .mr2-r-dot{stroke:#120d18;stroke-width:1.5}
    ${M} .mr2-r-label{fill:#c9c1d2;font:600 9.5px 'IBM Plex Sans',system-ui,sans-serif}${M} .mr2-r-label tspan{font-size:8.5px;font-weight:700}
    ${M} .mr2-specline{grid-area:spec;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));border:1px solid rgba(255,255,255,.07);border-radius:12px;background:rgba(0,0,0,.22)}
    ${M} .mr2-specline>div{padding:8px 14px;min-width:0}${M} .mr2-specline>div+div{border-left:1px solid rgba(255,255,255,.06)}
    ${M} .mr2-specline span{display:block;color:#8a8096;font-size:11px}${M} .mr2-specline b{display:block;margin-top:2px;color:#f4f0f8;font:600 15px 'IBM Plex Sans',system-ui,sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${M} .mr2-notes{grid-area:notes;margin:0;color:#b8afc4;font-size:13px;line-height:1.5}
    ${M} .mr2-section>header{display:flex;align-items:baseline;gap:10px;margin-bottom:8px}
    ${M} .mr2-section h2{margin:0;color:#ece6f2;font:700 13px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase}
    ${M} .mr2-section>header span{color:#8a8096;font-size:12px}
    ${M} .mr2-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:stretch}
    ${M} .mr2-grid-setup{grid-template-columns:repeat(3,minmax(0,1fr))}
    ${M} .mr2-tile{position:relative;isolation:isolate;display:flex;flex-direction:column;gap:3px;min-width:0;padding:11px 14px 10px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:#181320;color:#f4f0f8;text-align:left;font-family:'IBM Plex Sans',system-ui,sans-serif;cursor:pointer;overflow:hidden;transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease}
    ${M} .mr2-tile.is-filled{box-shadow:inset 0 3px 0 var(--t)}
    ${M} .mr2-tile.is-filled:before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(180deg,color-mix(in srgb,var(--t) 14%,transparent),transparent 60%)}
    ${M} .mr2-tile.is-filled:hover,${M} .mr2-tile.is-filled:focus-visible{outline:none;transform:translateY(-2px);border-color:color-mix(in srgb,var(--t) 55%,transparent);box-shadow:inset 0 3px 0 var(--t),0 14px 34px rgba(0,0,0,.4),0 0 26px color-mix(in srgb,var(--t) 20%,transparent)}
    ${M} .mr2-tile.is-artifact{border-color:color-mix(in srgb,var(--t) 45%,transparent);animation:mr2-artifact 3.2s ease-in-out infinite}
    @keyframes mr2-artifact{0%,100%{box-shadow:inset 0 3px 0 var(--t),0 0 14px color-mix(in srgb,var(--t) 18%,transparent)}50%{box-shadow:inset 0 3px 0 var(--t),0 0 28px color-mix(in srgb,var(--t) 38%,transparent)}}
    ${M} .mr2-tile-head{display:flex;align-items:center;gap:8px}
    ${M} .mr2-ico{display:grid;place-items:center;width:26px;height:26px;border-radius:8px;background:color-mix(in srgb,var(--t,#5d566a) 15%,rgba(255,255,255,.03));color:var(--t,#8a8096)}${M} .mr2-ico svg{width:18px;height:18px}
    ${M} .mr2-cat{color:#a99fb6;font-size:12px;font-weight:600}
    ${M} .mr2-tier{margin-left:auto;padding:2px 9px;border-radius:999px;border:1px solid color-mix(in srgb,var(--t) 55%,transparent);background:color-mix(in srgb,var(--t) 15%,transparent);color:var(--t);font:700 10.5px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
    ${M} .mr2-tier.is-none{color:#8a8096;border-color:rgba(255,255,255,.12);background:transparent}
    ${M} .mr2-model{margin-top:5px;color:#fff;font:600 15px/1.25 'IBM Plex Sans',system-ui,sans-serif}
    ${M} .mr2-spec{color:#9b92a6;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    ${M} .mr2-perf{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:8px;margin-top:4px;color:#8a8096;font-size:11px}
    ${M} .mr2-perf-bar{height:5px;border-radius:3px;background:rgba(255,255,255,.07);overflow:hidden}${M} .mr2-perf-bar i{display:block;height:100%;border-radius:3px;background:var(--t);box-shadow:0 0 8px var(--t)}
    ${M} .mr2-perf b{color:#ece6f2;font-variant-numeric:tabular-nums}
    ${M} .mr2-tile-foot{position:absolute;right:14px;bottom:8px;display:flex;gap:12px;align-items:center}${M} .mr2-tile-foot>span:empty{display:none}
    ${M} .mr2-vault{padding:0;border:0;background:none;color:#b57bff;font:600 12px 'IBM Plex Sans',system-ui,sans-serif;cursor:pointer}${M} .mr2-vault:hover{text-decoration:underline}
    ${M} .mr2-edit{color:#6f6680;font-size:12px;opacity:0;transition:opacity .15s ease}${M} .mr2-tile:hover .mr2-edit,${M} .mr2-tile:focus-visible .mr2-edit{opacity:1;color:#c9c1d2}
    ${M} .mr2-tile.is-empty{align-items:flex-start;border-style:dashed;background:transparent;color:#8a8096;min-height:86px}
    ${M} .mr2-tile.is-empty:hover{border-color:rgba(255,255,255,.3);color:#fff}${M} .mr2-add{margin-top:auto;font-size:13px;font-weight:600}
    ${M} .mr2-editor{margin-top:-8px}
    ${M} .mr2-lower{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;align-items:start}
    ${M} .mr2-lower>*{margin:0!important}
        ${M} .mr2-grid:not(.mr2-grid-setup) .mr2-tile{min-height:clamp(96px,11.5vh,170px)}${M} .mr2-grid-setup .mr2-tile{min-height:clamp(64px,7vh,110px)}
    ${M} .mr2-stack{display:flex;align-items:center;gap:5px;margin-top:4px;color:#9b92a6;font-size:11.5px}${M} .mr2-stack span{margin-right:4px}
    ${M} .mr2-stack i{width:8px;height:8px;border-radius:2px;background:#5d566a}${M} .mr2-stack i[data-h=ok]{background:#3ecf7e}${M} .mr2-stack i[data-h=warn]{background:#f2c94c}${M} .mr2-stack i[data-h=bad]{background:#ff6b6b}
    ${M} .mr2-grid-setup .mr2-tile{padding:9px 14px}${M} .mr2-grid-setup .mr2-model{margin-top:3px;font-size:14px}${M} .mr2-grid-setup .mr2-spec{font-size:12px}
    ${M} .mr2-lower .pn-myrig-acc{min-width:0}${M} .mr2-lower .pn-myrig-acc.is-open{grid-column:1/-1}
    @media(max-width:1280px){${M} .mr2-hero{grid-template-columns:minmax(0,1fr) minmax(240px,.7fr);grid-template-areas:"main side" "radar spec" "notes notes"}${M} .mr2-specline{grid-template-columns:1fr 1fr}${M} .mr2-specline>div:nth-child(3){border-left:0}${M} .mr2-specline>div:nth-child(n+3){border-top:1px solid rgba(255,255,255,.06)}${M} .mr2-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:760px){${M} .mr2-hero{grid-template-columns:1fr;grid-template-areas:"main" "side" "radar" "spec" "notes";padding:22px}${M} .mr2-hero-main{flex-direction:column;align-items:flex-start}${M} .mr2-grid,${M} .mr2-grid-setup,${M} .mr2-lower{grid-template-columns:1fr}}
    @media(prefers-reduced-motion:reduce){${M} .mr2-tile{transition:none}${M} .mr2-tile.is-artifact{animation:none}${M} .mr2-tile:hover{transform:none}}
  `;document.head.appendChild(style);
})();

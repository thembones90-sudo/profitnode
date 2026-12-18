"use strict";
/* GOODWILL art: catalogue ratings for donated parts and whole rigs, the drawn computer, part icons.
   Display only: nothing here writes to the ledger. Loaded after goodwill_model_v1.js and before goodwill_page_v1.js. */
(function installGoodwillArt(){
  if(!globalThis.PN_GOODWILL||globalThis.PN_GOODWILL_ART)return;
  const G=globalThis.PN_GOODWILL;
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const heart='<svg class="gw-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13.2a4.7 4.7 0 0 1 0-6.7 4.6 4.6 0 0 1 6.6 0l.8.8.8-.8a4.6 4.6 0 0 1 6.6 0 4.7 4.7 0 0 1 0 6.7L12 20.3Z"/></svg>';
  /* Which rig is playing its screen-on / heart moment; set by the page before each render. */
  const party={value:null};
  const EXTRA_ICONS={MONITOR:'<rect width="20" height="14" x="2" y="3" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>',KEYBOARD:'<rect width="20" height="16" x="2" y="4" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/>',MOUSE:'<rect x="5" y="2" width="14" height="20" rx="7"/><path d="M12 6v4"/>',
    HEADPHONES:'<path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/>',MOUSEPAD:'<rect width="18" height="14" x="3" y="5" rx="3"/><path d="M15 9h.01"/>',DISPLAY_CABLE:'<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
    POWER_CABLE:'<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',SATA_CABLE:'<path d="M4 9h16"/><path d="M4 15h16"/><path d="M10 3 8 21"/><path d="M16 3l-2 18"/>',FAN:'<path d="M10.827 16.379a6.082 6.082 0 0 1-8.618-7.002l5.412 1.45a6.082 6.082 0 0 1 7.002-8.618l-1.45 5.412a6.082 6.082 0 0 1 8.618 7.002l-5.412-1.45a6.082 6.082 0 0 1-7.002 8.618l1.45-5.412Z"/><path d="M12 12v.01"/>',
    GAMEPAD:'<path d="M6 11h4"/><path d="M8 9v4"/><path d="M15 12h.01"/><path d="M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.98 3.59C2.6 9.42 2 14.46 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.41-1.41A2 2 0 0 1 9.83 16h4.34a2 2 0 0 1 1.41.59L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.54-.6-6.58-.69-7.26A4 4 0 0 0 17.32 5Z"/>',WEBCAM:'<circle cx="12" cy="10" r="8"/><circle cx="12" cy="10" r="3"/><path d="M7 22h10"/><path d="M12 22v-4"/>',
    SPEAKERS:'<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M12 6h.01"/><circle cx="12" cy="14" r="4"/><path d="M12 14h.01"/>',ACCESSORY:'<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/><path d="M3 21h4"/>',
    OTHER:'<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>'};
  const ICO=(k,size)=>{const base={DRIVE:"STORAGE",HDD:"STORAGE",SSD:"STORAGE"}[k]||k;const n=size||18;if(globalThis.PN_RIG_ICONS&&!["GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"].includes(k)){const x=PN_RIG_ICONS.svg(base,n);if(x)return x}const P=EXTRA_ICONS[k]||EXTRA_ICONS[{SATA_CABLE:"SATA_CABLE"}[k]]||EXTRA_ICONS.OTHER;return '<svg class="pn-ico" viewBox="0 0 24 24" width="'+n+'" height="'+n+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P+"</svg>"};
  /* ---------- quality: catalogue ratings for donated parts and whole rigs (display only, nothing is saved) ---------- */
  const RATE_SLOT={CPU:"CPU",GPU:"GPU",MOBO:"MOBO",RAM:"RAM",SSD:"STORAGE",HDD:"STORAGE",PSU:"PSU",COOLER:"COOLER",CASE:"CASE"};
  const TIERS=["POOR","COMMON","UNCOMMON","RARE","EPIC","LEGENDARY","ARTIFACT"];
  const rateCache=new Map();let rigRateCache=new Map();
  const catReady=()=>typeof HardwareCatalog!=="undefined"&&!!HardwareCatalog&&Array.isArray(HardwareCatalog.cpus)&&HardwareCatalog.cpus.length>0;
  function plannedSlot(d){
    const k=RATE_SLOT[d&&d.category];if(!k)return null;
    if(k==="RAM"){if(!d.ramSticks||!d.ramStickGb)return null;const t=(String(d.ramType||"").match(/DDR[2-5]/)||[G.ramType(d)||"DDR4"])[0];
      return {kind:"PLANNED",catalogType:"RAM",label:d.manufacturer||"",cost:0,originalPrice:0,ram:{technology:t,moduleCount:d.ramSticks,perModuleCapacity:d.ramStickGb,totalCapacity:d.ramSticks*d.ramStickGb}}}
    const label=[d.manufacturer,d.model].filter(Boolean).join(" ").trim();
    return label?{kind:"PLANNED",catalogType:k,label,cost:0,originalPrice:0}:null;
  }
  function rateDonation(d){
    if(!d||!RATE_SLOT[d.category])return null;
    const key=[d.category,d.manufacturer,d.model,d.ramType,d.ramSticks,d.ramStickGb].join("|");if(rateCache.has(key))return rateCache.get(key);
    const out={score:null,tier:null};
    try{const slot=plannedSlot(d);if(slot&&typeof rigSlotResolved==="function"&&typeof pbPerfOf==="function"){const r=rigSlotResolved(slot,"RSD",slot.catalogType),p=pbPerfOf(r);
      if(p!=null&&Number.isFinite(Number(p))){out.score=Math.round(Number(p));const t=String(r&&r.pn&&r.pn.tier||(typeof pbScoreToTier==="function"?pbScoreToTier(out.score).key:"")).toUpperCase();out.tier=TIERS.includes(t)?t:null}}}catch(_){}
    if(catReady())rateCache.set(key,out);return out;
  }
  const tierPill=(rt,compact)=>!rt?"":rt.score==null?'<span class="gw-tierpill is-none" title="Not found in the catalogue. Write the exact model (e.g. Intel Core i5-6500, ASUS H110M-K) so it can be rated.">Unrated</span>'
    :'<span class="gw-tierpill t-'+String(rt.tier||"common").toLowerCase()+'" title="Catalogue rating '+rt.score+'/100'+(rt.tier?" · "+rt.tier.toLowerCase():"")+'">'+(compact?"":esc(rt.tier||""))+" <b>"+rt.score+"</b></span>";
  function rigDraftFor(m){
    if(typeof newRigDraft!=="function")return null;
    const d=newRigDraft(m.rig.name);d.purpose="FAMILY_GIFT";d.currency="RSD";
    const first=k=>{const x=m.allocs.find(y=>y.a.slot===k&&y.st.stage!=="blocked");return x?x.d:null};
    [["CPU","CPU"],["MOBO","MOBO"],["GPU","GPU"],["COOLER","COOLER"],["PSU","PSU"],["CASE","CASE"],["DRIVE","STORAGE"],["HDD","STORAGE2"]].forEach(([gk,bk])=>{const dn=first(gk),sl=dn&&plannedSlot(dn);if(sl&&d.slots&&bk in d.slots){sl.catalogType=bk.replace(/\d+$/,"");d.slots[bk]=sl}});
    const rams=m.allocs.filter(y=>y.a.slot==="RAM"&&y.st.stage!=="blocked"&&y.d.ramStickGb);
    if(rams.length){const n=rams.reduce((a,y)=>a+y.a.qty,0),gb=rams.reduce((a,y)=>a+y.a.qty*y.d.ramStickGb,0),per=rams.every(y=>y.d.ramStickGb===rams[0].d.ramStickGb)?rams[0].d.ramStickGb:0;
      const t=(String(rams[0].d.ramType||"").match(/DDR[2-5]/)||[G.ramType(rams[0].d)||"DDR4"])[0];
      d.slots.RAM={kind:"PLANNED",catalogType:"RAM",label:rams[0].d.manufacturer||"",cost:0,originalPrice:0,ram:{technology:t,moduleCount:n,perModuleCapacity:per,totalCapacity:gb,mixed:!per}}}
    return d;
  }
  const USE=[[20,"Basic: schoolwork, browsing and video calls."],[40,"Everyday: schoolwork, browsing, video and light games."],[60,"Solid: school, creative apps and most games on low to medium."],[101,"Strong: modern games and heavier apps."]];
  /* A rig's rating only changes when its parts change, so it is cached against a signature of its assigned parts. */
  const rigSig=m=>m.rig.id+"|"+(catReady()?1:0)+"|"+m.allocs.filter(y=>y.st.stage!=="blocked").map(y=>[y.a.slot,y.a.qty,y.d.category,y.d.manufacturer,y.d.model,y.d.ramType,y.d.ramStickGb].join("~")).sort().join("^");
  function rateRig(m){
    const sig=rigSig(m);if(rigRateCache.has(sig))return rigRateCache.get(sig);
    let out=null;
    try{const d=rigDraftFor(m);if(d&&typeof rigRatingModel==="function"){const rm=rigRatingModel(d),sc=rm.finalScore;
      const cats=rm.categories||{},perf=Number(cats.PERFORMANCE);
      let warn=[];try{const h=rigDerived(d).hardware;warn=(h&&h.warnings||[]).filter(w=>!/gaming-rig class/i.test(w))}catch(_){}
      out={score:sc==null||!Number.isFinite(Number(sc))?null:Math.round(Number(sc)),tier:null,cats,warn,use:Number.isFinite(perf)?USE.find(x=>perf<x[0])[1]:""};
      if(out.score!=null){const t=String(rm.quality||(typeof pbScoreToTier==="function"?pbScoreToTier(out.score).key:"")).toUpperCase();out.tier=TIERS.includes(t)?t:null}}}catch(_){out=null}
    if(rigRateCache.size>200)rigRateCache.clear();rigRateCache.set(sig,out);return out;
  }
  const rigBadge=m=>{const q=rateRig(m);return q&&q.score!=null?'<span class="gw-qual t-'+String(q.tier||"common").toLowerCase()+'" title="Build quality '+q.score+'/100">'+esc(q.tier||"")+" <b>"+q.score+"</b></span>":'<span class="gw-qual is-none" title="Build quality appears once the CPU, board and RAM can be rated">Unrated</span>'};
  /* ---------- the drawn computer: one per rig, each part coloured by its state ---------- */
  const PC_COL={tested:"#62e8af",have:"#79caff",pending:"#f2c94c",missing:"#ff5d6c",none:"#4b4259",off:"#2c2536"};
  function pcState(m,k){const s=m.slots.find(x=>x.k===k);if(!s||s.mode==="OFF")return "off";
    if(s.items.length){if(s.items.some(x=>x.st.stage==="blocked"))return "missing";if(s.mode==="REQUIRED"&&!s.satisfied)return "missing";return s.items.some(x=>x.st.stage==="pledged")?"pending":s.stage==="tested"?"tested":"have"}
    return s.mode==="REQUIRED"?"missing":"none"}
  function pcArt(m,cls){
    const r=m.rig,st=k=>pcState(m,k),c=k=>PC_COL[st(k)],dash=k=>st(k)==="missing"?' stroke-dasharray="3 3" stroke-opacity=".6"':"",op=k=>st(k)==="off"?' opacity=".35"':"";
    const fill=(k,x,y,w,h,rx)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+(rx||1.5)+'" fill="'+c(k)+'" fill-opacity="'+(st(k)==="missing"?".18":st(k)==="none"||st(k)==="off"?".25":".9")+'" stroke="'+c(k)+'"'+dash(k)+op(k)+'><title>'+esc((G.SLOT[k]||{}).l||k)+": "+esc(PART_STATE[st(k)==="have"?"received":st(k)==="pending"?"pledged":st(k)==="none"?"missing":st(k)]||"Not needed")+"</title></rect>";
    const lit=["ASSEMBLED","TESTING","READY_DELIVERY"].includes(r.status),done=r.status==="DELIVERED",id="pc"+String(r.id).replace(/[^a-z0-9]/gi,"");
    const screen=done?'url(#'+id+'d)':lit?'url(#'+id+'l)':"#0c0911";
    const fx=party.value&&party.value.rigId===r.id?" is-celebrate gw-party-"+party.value.kind:"";
    return '<svg xmlns="http://www.w3.org/2000/svg" class="gw-pc'+(cls?" "+cls:"")+(lit?" is-lit":"")+(done?" is-done":"")+fx+'" viewBox="0 0 200 122" role="img" aria-label="'+attr(r.name+": "+m.required.filter(s=>s.satisfied).length+" of "+m.required.length+" required parts assigned")+'">'
      +'<defs><radialGradient id="'+id+'l" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#3b4f86"/><stop offset="1" stop-color="#141a2e"/></radialGradient><radialGradient id="'+id+'d" cx="50%" cy="45%" r="70%"><stop offset="0" stop-color="#ff8aa0" stop-opacity=".55"/><stop offset="1" stop-color="#2a1420"/></radialGradient></defs>'
      +'<rect x="6" y="8" width="108" height="72" rx="7" fill="#100c16" stroke="'+c("MONITOR")+'" stroke-width="1.6"'+dash("MONITOR")+op("MONITOR")+'><title>Monitor</title></rect>'
      +'<rect class="gw-pc-screen" x="12" y="14" width="96" height="60" rx="3" fill="'+screen+'"/>'
      +(done?'<g class="gw-rays" stroke="#ffbbca" stroke-linecap="round" stroke-width="1.6"><path d="M60 21v5M60 62v5M37 44h5M78 44h5M43 27l4 4m26 26 4 4m0-34-4 4M47 57l-4 4"/></g>':"")
      +(done?'<path class="gw-pc-heart" d="M60 56l-9.5-9.2a6 6 0 0 1 8.5-8.5l1 1 1-1a6 6 0 0 1 8.5 8.5z" fill="#ff8aa0" opacity=".95"/>':lit?'<rect x="20" y="24" width="38" height="4" rx="2" fill="#9fb4ff" opacity=".55"/><rect x="20" y="32" width="58" height="3" rx="1.5" fill="#9fb4ff" opacity=".3"/><rect x="20" y="39" width="48" height="3" rx="1.5" fill="#9fb4ff" opacity=".3"/>':"")
      +'<path d="M52 80h16l3 8H49z" fill="#1b1524" stroke="#3a3148"/><rect x="40" y="88" width="40" height="3" rx="1.5" fill="#3a3148"/>'
      +'<rect x="128" y="6" width="64" height="100" rx="7" fill="#100c16" stroke="'+c("CASE")+'" stroke-width="1.6"'+dash("CASE")+op("CASE")+'><title>Case</title></rect>'
      +'<rect x="134" y="12" width="40" height="48" rx="2.5" fill="none" stroke="'+c("MOBO")+'" stroke-width="1.2"'+dash("MOBO")+op("MOBO")+'><title>Motherboard</title></rect>'
      +'<path d="M137 17h16l6 6v18l-5 5h-14m0 4h16l5-5h9m-30 9h29m-7-40v3" stroke="'+c("MOBO")+'" fill="none" opacity=".5" stroke-width=".8"/>'
      +(st("CPU")==="have"||st("CPU")==="tested"?'<g fill="'+c("CPU")+'"><rect x="141" y="20" width="16" height="16" rx="3" opacity=".24"/><path d="M144 21v-2m5 2v-2m5 2v-2m-10 18v-2m5 2v-2m5 2v-2" stroke="currentColor"/></g>':"")
      +fill("CPU",143,22,12,12,2)
      +'<circle cx="149" cy="28" r="10" fill="none" stroke="'+c("COOLER")+'" stroke-width="1.2"'+dash("COOLER")+op("COOLER")+'><title>CPU cooler</title></circle>'
      +fill("RAM",163,18,3.5,22,1)+'<rect x="168" y="18" width="3.5" height="22" rx="1" fill="'+c("RAM")+'" fill-opacity="'+(st("RAM")==="missing"?".18":".9")+'" stroke="'+c("RAM")+'"'+dash("RAM")+'/>'
      +fill("GPU",136,64,44,8,2)
      +(["have","pending","tested"].includes(st("GPU"))?'<path d="M139 74h29m-27-1v3m4-3v3m4-3v3m4-3v3m4-3v3" stroke="#ecc576"/><g fill="#120f1b"><circle cx="144" cy="68" r="3"/><circle cx="154" cy="68" r="3"/><circle cx="164" cy="68" r="3"/></g>':"")
      +fill("DRIVE",178,14,9,13,1.5)+fill("HDD",178,30,9,13,1.5)
      +'<circle cx="182" cy="55" r="5.5" fill="none" stroke="'+c("FAN")+'" stroke-width="1.2"'+dash("FAN")+op("FAN")+'><title>Case fans</title></circle>'
      +fill("PSU",134,88,52,12,2)
      +(["have","pending","tested"].includes(st("PSU"))?'<path d="M139 91h29m-29 3h29m-29 3h29" stroke="#120f1b" opacity=".65"/><circle cx="179" cy="94" r="3.2" fill="#120f1b"/>':"")
      +'<path d="M135 83h48M136 80h14m4 0h14" stroke="#453951" stroke-linecap="round"/>'
      +'<rect x="10" y="98" width="98" height="14" rx="3.5" fill="#100c16" stroke="'+c("KEYBOARD")+'" stroke-width="1.4"'+dash("KEYBOARD")+op("KEYBOARD")+'><title>Keyboard</title></rect>'
      +'<path d="M16 103h86M16 107h86" stroke="'+c("KEYBOARD")+'" stroke-opacity=".35" stroke-dasharray="3 2"'+op("KEYBOARD")+'/>'
      +'<rect x="114" y="98" width="11" height="17" rx="5.5" fill="#100c16" stroke="'+c("MOUSE")+'" stroke-width="1.4"'+dash("MOUSE")+op("MOUSE")+'><title>Mouse</title></rect>'
      +"</svg>";
  }
  function ghostPc(){
    const o='fill="none" stroke="#5a4f6b" stroke-width="1.4" stroke-dasharray="4 4"';
    return '<svg class="gw-pc is-ghost" viewBox="0 0 200 122" aria-hidden="true"><rect x="6" y="8" width="108" height="72" rx="7" '+o+'/><path d="M52 80h16l3 8H49z" '+o+'/><rect x="128" y="6" width="64" height="100" rx="7" '+o+'/><rect x="10" y="98" width="98" height="14" rx="3.5" '+o+'/><rect x="114" y="98" width="11" height="17" rx="5.5" '+o+'/><path d="M60 38v14M53 45h14" stroke="#8e839b" stroke-width="2" stroke-linecap="round"/></svg>';
  }
  const LEGEND='<span><i class="d-received"></i>Have it</span><span><i class="d-tested"></i>Tested</span><span><i class="d-pledged"></i>On its way</span><span><i class="d-missing"></i>Missing</span>';
  function pcCard(m){
    return '<section class="gw-card gw-pccard"><div class="gw-pcwrap">'+pcArt(m,"is-big")+'</div><div class="gw-legend" aria-hidden="true">'+LEGEND+"</div></section>";
  }
  (function loadDisplayFont(){if(typeof document==="undefined"||document.getElementById("gw-font"))return;const l=document.createElement("link");l.id="gw-font";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&display=swap";document.head.appendChild(l)})();
  function qualityCard(m){
    const q=rateRig(m),CAT=[["PERFORMANCE","Performance"],["BALANCE","Balance"],["COMPONENT_QUALITY","Part quality"],["RELIABILITY","Reliability"],["UPGRADE_PATH","Upgrade path"]];
    if(!q||q.score==null){const need=["CPU","MOBO","RAM"].filter(k=>{const x=m.allocs.find(y=>y.a.slot===k);return !x||!(rateDonation(x.d)||{}).score});
      return '<section class="gw-card gw-quality is-none"><h3>Build quality</h3><p class="gw-dim">Not rated yet. '+(need.length?"Needs a rated "+esc(need.map(k=>G.SLOT[k].l).join(", "))+". A part shows Unrated when its exact model name is missing.":"Add the remaining core parts.")+"</p></section>"}
    const c=2*Math.PI*30,f=Math.max(0,Math.min(1,q.score/100));
    return '<section class="gw-card gw-quality t-'+String(q.tier||"common").toLowerCase()+'"><h3>Build quality</h3><div class="gw-qhead"><div class="gw-qring"><svg viewBox="0 0 72 72" aria-hidden="true"><circle cx="36" cy="36" r="30" class="tr"/><circle cx="36" cy="36" r="30" class="fl" stroke-dasharray="'+(c*f).toFixed(1)+" "+c.toFixed(1)+'" transform="rotate(-90 36 36)"/></svg><b>'+q.score+"</b><span>"+esc(q.tier||"")+"</span></div><p>"+esc(q.use)+"</p></div>"
      +'<ul class="gw-qcats">'+CAT.filter(([k])=>q.cats[k]!=null).map(([k,l])=>"<li><span>"+l+'</span><i><b style="width:'+Math.max(2,Math.min(100,q.cats[k]))+'%"></b></i><em>'+Math.round(q.cats[k])+"</em></li>").join("")+"</ul>"
      +(q.warn.length?'<ul class="gw-warn">'+q.warn.map(w=>'<li class="gw-w-warn">'+esc(w)+"</li>").join("")+"</ul>":"")
      +'<p class="gw-dim gw-qnote">From the catalogue ratings of every assigned part, including parts still on their way.</p></section>';
  }
  if(G.setRater)G.setRater(d=>{const r=rateDonation(d);return r&&r.score});
  const PART_STATE={tested:"Tested",received:"Here, not tested",pledged:"Pledged, not here yet",blocked:"Blocked",missing:"Missing"};
  /* Why a rateable part has no rating, and a clickable pill that opens "Name it". */
  const SEARCH_SLOT={CPU:"CPU",GPU:"GPU",MOBO:"MOBO",SSD:"STORAGE",HDD:"STORAGE"};
  const GENERIC=/^(?:\d+(?:[.,]\d+)?(?:gb|tb|w|mm|in|inch|-inch|")?|hdd|ssd|psu|power|supply|case|cooler|fan|fans|motherboard|board|mobo|stock|sata|nvme|m\.2|ddr\d|kit|graphics|card|gpu|cpu|ram|memory|unknown|model|and|capacity|pending|\?|[x×]\d+|\d+[x×]\d+gb)$/i;
  const cleanName=d=>[d.manufacturer,d.model].filter(Boolean).join(" ").replace(/\([^)]*\)/g," ").replace(/\s+/g," ").trim();
  function suggestFor(d,q,limit){const slot=SEARCH_SLOT[d&&d.category];if(!slot||typeof catalogSearch!=="function")return [];
    const text=String(q==null?cleanName(d):q).split(" ").filter(w=>!GENERIC.test(w)||/^[a-z]\d{2,}/i.test(w)).join(" ");
    let rows;try{rows=catalogSearch(slot,text,200)||[]}catch(_){return []}
    /* Mix makers so one brand's long list does not hide the others. */
    const by=new Map();rows.forEach(e=>{const k=String(e.brand||"").toLowerCase();if(!by.has(k))by.set(k,[]);by.get(k).push(e)});
    const out=[],lists=[...by.values()],n=limit||12;for(let i=0;out.length<n&&lists.some(l=>l.length>i);i++)lists.forEach(l=>{if(l[i]&&out.length<n)out.push(l[i])});
    return out.map(e=>[e.brand,e.model].filter(Boolean).join(" ")).filter(Boolean)}
  function unratedReason(d){
    const words=cleanName(d).split(" ").filter(Boolean);
    if(!words.length||/unknown|pending|\?/i.test(d.manufacturer+" "+d.model)||words.every(w=>GENERIC.test(w)))return {k:"model",l:"Model?",t:"The exact model is not known yet. Read it off the sticker and add it to get a rating."};
    if(suggestFor(d,null,3).length>1)return {k:"which",l:"Which one?",t:"Several catalogue models match this name. Pick the exact one to get a rating."};
    return {k:"none",l:"Not in catalogue",t:"This model is not in the catalogue, so it cannot be rated. Check the spelling, or leave it."};
  }
  function tierPillFor(d){
    const rt=rateDonation(d);if(!rt)return "";if(rt.score!=null)return tierPill(rt);
    const why=unratedReason(d);return '<button type="button" class="gw-tierpill is-none is-'+why.k+'" data-gw-act="name-it" data-gw-id="'+attr(d.id)+'" title="'+attr(why.t)+'">'+esc(why.l)+"</button>";
  }
  globalThis.PN_GOODWILL_ART=Object.freeze({tierPillFor,unratedReason,suggestFor,cleanName,ICO,EXTRA_ICONS,rateDonation,tierPill,rigBadge,pcArt,ghostPc,LEGEND,pcCard,qualityCard,PART_STATE,
    setParty:v=>{party.value=v||null},
    /* The drawing as a standalone SVG, for the shared pictures (canvas). */
    pcSvg:rigId=>{const r=G.rig(rigId);if(!r)return "";const saved=party.value;party.value=null;try{return pcArt(G.rigModel(r)).replace(/<title>[^<]*<\/title>/g,"")}finally{party.value=saved}}});
})();

"use strict";
// GENESIS • link identity, published evidence and shop stock without changing scoring or costing.
(function(){
  if(typeof ROUTES==="undefined"||!globalThis.PN_GENESIS)return;
  const G=PN_GENESIS, keys=["CPU","MOBO","GPU","RAM","STORAGE","PSU","CASE","COOLER"];
  const label={CPU:"Processors",MOBO:"Boards",GPU:"Graphics",RAM:"Memory",STORAGE:"Storage",PSU:"Power",CASE:"Cases",COOLER:"Cooling"};
  const E=s=>escHtml(String(s??"")), A=s=>escAttr(String(s??""));
  const view={slot:"CPU",query:"",filter:"",page:0,pins:[],pair:null};
  let extra=null, book=null, refs=[], indices={}, loading=null, dialog;
  const base=loadHardwareCatalog;
  loadHardwareCatalog=async function(){
    loading??=fetch("genesis_parts_v1.json?v=1").then(r=>r.ok?r.json():null).catch(()=>null);
    const result=await base.apply(this,arguments);
    extra=await loading;
    if(!extra)loading=null;
    book=null;view.pins=[];view.pair=null;
    if(state.route==="genesis")render();
    return result;
  };
  const join=a=>a.filter(v=>v!=null&&v!=="").join(" · ");
  const unit=(v,u)=>v!=null&&v!==""?v+u:"";
  function spec(k,x){
    const v=x.genesis||{};
    switch(k){
      case "CPU":return join([x.platform,v.arch,v.core?.join(" / "),unit(v.cores," cores"),v.base,v.boost&&"Boost "+v.boost,unit(v.l3," MB L3"),v.tdp,v.graphics]);
      case "MOBO":return join([x.socket,x.chipset||v.chipset,x.form_factor||v.form_factor,unit(v.memory_slots," DIMMs"),unit(v.max_memory_gb," GB max")]);
      case "GPU":return join([x.chipset,x.architecture,unit(x.vram_gb," GB"),unit(x.tdp_w," W")]);
      case "RAM":return join([x.technology||"DDR4","Choose module count, speed and timings to rate"]);
      case "PSU":return join([unit(x.wattage_w," W"),x.quality_class,x.safety_status]);
      case "STORAGE":return join([x.interface,x.form_factor,unit(x.capacity_gb," GB"),x.nand_type]);
      case "CASE":return join([x.caps?.formFactors?.join(" / "),unit(x.caps?.maxGpuLengthMm," mm GPU limit"),unit(x.caps?.maxCoolerHeightMm," mm cooler limit"),x.caps?.airflow&&x.caps.airflow+" airflow"]);
      case "COOLER":return join([x.caps?.type,x.caps?.coolingClass,unit(x.caps?.heightMm," mm"),x.caps?.sockets?.join(" / ")]);
      default:return "";
    }
  }
  function build(){
    if(book)return;
    book={};refs=[];indices={};
    function add(k,brand,model,specs,source,raw=null,aliases=[],opn=[]){
      if(!model)return;
      const name=[brand,model].filter(Boolean).join(" "),key=G.norm(name),ix=indices[k];
      const known=ix.get(key);
      if(known&&G.norm(known.name)===key){
        if(!raw){known.specs=join([known.specs,specs]);known.source=source||known.source}
        return;
      }
      const score=raw&&!raw.genesisOnly&&k!=="RAM"?catalogPerformance(k,raw):null;
      const item={id:refs.length,k,brand,model,name,specs,source,raw,opn,score:Number.isFinite(score)&&score>0?score:null,
        search:G.norm([name,specs,...aliases,...opn].join(" "))};
      book[k].push(item);refs.push(item);
      for(const s of new Set([key,G.norm(model),...opn.map(G.norm)]))if(s)ix.set(s,ix.has(s)?null:item);
    }
    for(const k of keys){
      book[k]=[];indices[k]=new Map();
      for(const x of catalogEntriesForSlot(k)||[]){
        if(x.availability_status==="DOCUMENTED_UNRELEASED")continue;
        const v=x.genesis||{},url=G.data?.links[v.source??v.asus??v.asrock];
        let model=x.model||x.series;
        if(k==="STORAGE"&&model&&x.capacity_gb&&!/\b\d+(?:\.\d+)?\s*(?:GB|TB)\b/i.test(model))model+=" "+x.capacity_gb+"GB";
        add(k,x.brand,model,spec(k,x),url||x.source_url||(v.opn?G.data?.cpuSource:v.parts?G.data?.partsSource:null),x,x.aliases||[],x.part_numbers||[]);
      }
    }
    const dataset=G.data?.partsSource;
    if(extra){
      for(const [b,m,s,g,r,c,v,p] of extra.ram)add("RAM",b,m,"DDR4-"+s+" · "+g+" GB per module · "+r+" · CL"+c+" · "+v+" V · QVL p. "+p,extra.qvl+"#page="+p);
      for(const [b,m,t,l,n] of extra.cases)add("CASE",b,m,join([t,unit(l," L"),unit(n,' internal 3.5″ bays')]),dataset);
      for(const [b,m,c,g,l] of extra.gpu)add("GPU",b,m,c+" · "+g+" GB · "+l+" mm",dataset);
      for(const [b,m,url] of extra.coolers)add("COOLER",b,m,"AM4 · verify included mounting hardware",url);
    }
    for(const list of Object.values(book))list.sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  }
  function match(k,name){build();return indices[k]?.get(G.norm(name))||null}
  function owned(){
    const map=new Map();
    for(const x of Store.all("inventory")){
      if(["SOLD","GIFTED","SCRAPPED"].includes(x.status))continue;
      const k=keys.find(key=>RIG_SLOT_CATEGORY[key]===x.category);
      const item=k&&match(k,[x.manufacturer,x.model].filter(Boolean).join(" "));
      if(item)map.set(item,(map.get(item)||0)+1);
    }
    return map;
  }
  const btn=(action,txt,value="",active=false)=>'<button type="button" data-g-action="'+action+'" data-g-value="'+A(value)+'" class="'+(active?'g-on':'')+'">'+E(txt)+'</button>';
  const link=url=>typeof url==="string"&&/^https:\/\/[a-z0-9.-]+\//i.test(url)?'<a href="'+A(url)+'" target="_blank" rel="noopener noreferrer">Source ↗</a>':"";
  function grade(x){
    return x.score!=null?'<strong>'+E(x.score)+' / 100</strong>':x.k==="RAM"?"By configuration":"Unrated";
  }
  function details(x){
    return '<div><small>'+E(x.k)+' · '+grade(x)+'</small><h3>'+E(x.name)+'</h3><p>'+E(x.specs||"Catalog identity")+'</p>'+
      (x.opn.length?'<p>'+E(x.opn.join(" / "))+'</p>':"")+link(x.source)+'</div>';
  }
  function results(){
    build();
    const {slot:k,query,filter,pair,pins}=view,counts=owned(),tokens=G.norm(query).split(" ").filter(Boolean);
    const rows=book[k].filter(x=>{
      if(pair&&!G.data?.matrix[x.name]?.[pair.model])return false;
      if(filter==="owned"&&!counts.has(x))return false;
      if(filter==="rated"&&x.score==null||filter==="missing"&&x.score!=null)return false;
      if(filter==="am4"&&!(x.raw?.platform==="AM4"||x.raw?.socket==="AM4"||x.search.split(" ").includes("AM4")))return false;
      return tokens.every(q=>x.search.includes(q));
    });
    const pages=Math.max(1,Math.ceil(rows.length/25));
    view.page=Math.max(0,Math.min(view.page,pages-1));
    const pager='<div class="g-bar"><b>'+rows.length+' matches</b><span>Page '+(view.page+1)+' / '+pages+'</span>'+(view.page?btn("prev","← Back"):"")+(view.page<pages-1?btn("next","Next →"):"")+'</div>';
    return (pins.length?'<div class="g-grid">'+pins.map(x=>'<article>'+details(x)+btn("pin","Remove",x.id)+'</article>').join("")+'</div>':"")+
      (pair?'<div class="g-bar"><b>Vendor listings for '+E(pair.name)+'</b>'+btn("reset","Clear processor")+'</div>':"")+
      pager+rows.slice(view.page*25,view.page*25+25).map(x=>{
        const fw=pair?G.bios(pair.raw,x.raw):null;
        return '<article class="g-line"><div><b>'+E(x.name)+'</b><p>'+E(x.specs||"Catalog identity")+'</p>'+
          (x.opn.length?'<small>'+E(x.opn.join(" / "))+'</small> ':"")+link(fw?.url||x.source)+
          (fw?'<p class="g-alert">'+E(fw.detail)+'</p>':"")+'</div><div>'+grade(x)+(counts.has(x)?'<p>'+counts.get(x)+' in Vault</p>':"")+'</div><div class="g-bar">'+
          (k==="CPU"&&x.raw?.platform==="AM4"?btn("boards","Boards",x.id):"")+btn("pin",pins.includes(x)?"Unpin":"Compare",x.id,pins.includes(x))+btn("hunt","Hunt",x.id)+btn("vault","+ Vault",x.id,true)+'</div></article>';
      }).join("")+(!rows.length?'<p>No matches. Check the revision or clear the filters. Missing evidence means compatibility is unknown.</p>':"")+(rows.length>10?pager:"");
  }
  function page(){
    build();
    return pageHeader("GENESIS","Hardware registry · Workshop","")+'<div class="content g-desk"><section class="g-hero"><small>PROFITNODE / HARDWARE INTELLIGENCE</small><h2>Hardware registry</h2><p>'+refs.length+' profiles · '+book.CPU.filter(x=>x.raw?.platform==="AM4").length+' AM4 processors · '+book.MOBO.filter(x=>x.raw?.socket==="AM4").length+' AM4 boards</p>'+
      (!extra||!G.data?'<p class="g-alert">Partial catalog. Reload if data stays unavailable.</p>':"")+'</section><div class="g-bar">'+keys.map(k=>btn("slot",label[k]+" "+book[k].length,k,view.slot===k)).join("")+'</div>'+
      '<div class="g-bar"><input id="g-search" type="search" aria-label="Search hardware" placeholder="Model, manufacturer, part number or specification" value="'+A(view.query)+'"><select id="g-filter" aria-label="Filter hardware">'+
      [["","All profiles"],["owned","In Vault"],["rated","Scored"],["missing","No fixed score"],...(["CPU","MOBO","COOLER"].includes(view.slot)?[["am4","AM4"]]:[])].map(([v,t])=>'<option value="'+v+'"'+(view.filter===v?' selected':'')+'>'+t+'</option>').join("")+'</select>'+btn("reset","Reset")+btn("report","Copy gap report")+'</div>'+
      '<p>Compare up to 3 profiles. Scores follow the part category. '+(view.slot==="RAM"?"Gigabyte B550 AORUS ELITE QVL entries describe modules. Verify the kit and SPD.":view.slot==="MOBO"?"Check PCB revision and BIOS against the vendor list.":"Vault counts include reserved items. Verify the exact model before purchase.")+'</p><div id="g-note" role="status"></div><div id="g-results">'+results()+'</div></div>';
  }

  function report(r){
    build();
    const slots=[...keys,...RIG_SLOTS.filter(k=>/^STORAGE\d+$/.test(k)&&r.slots[k])];
    const data=slots.map(k=>{
      const p=rigSlotResolved(r.slots[k],"RSD",k);
      const x=p&&match(isStorageSlot(k)?"STORAGE":k,p.label);
      const score=p?.pn?.performance;
      const rating=score!=null&&Number(score)>0&&rigComponentRatingState(p)==="rated"?score+" / 100":"Unrated";
      return {k,p,x,rating};
    });
    const cpu=data[0].p,mb=data[1].p;
    const fw=cpu&&mb&&detectCpuSocket(G.norm(cpu.label))==="AM4"?G.evaluateRig(r,cpu,mb):null;
    const check=buildCheckModel(r),d=rigDerived(r),rating=rigRatingModelDisplayed(r);
    const metric=key=>{const n=rating.m?.categories?.[key];return Number.isFinite(n)?n+" / 100":"Unrated"};
    const missing=check.findings.filter(x=>["FAIL","WARN","UNVERIFIED"].includes(x.status)&&x.id!=="CPU_BIOS");
    const money=n=>Math.round(n).toLocaleString("sr-RS")+" RSD";
    const block=(t,v)=>'<article><small>'+t+'</small><h3>'+E(v)+'</h3></article>';
    return '<div class="g-bar"><h2>GENESIS / Assembly</h2>'+btn("close","Close ×")+'</div><p>'+E(r.family||"Draft")+' · '+data.filter(x=>x.p).length+' selected · '+data.filter(x=>x.x).length+' exact labels · '+data.filter(x=>x.rating!=="Unrated").length+' scored</p>'+
      '<div class="g-grid">'+block("Performance",metric("PERFORMANCE"))+block("Component quality",metric("COMPONENT_QUALITY"))+block("Balance",metric("BALANCE"))+block("Build Check",check.verdict+" · "+check.verification)+block("Recorded cost",money(d.totalCost))+block("Projected profit",r.expectedSalePrice>0?money(d.profit):"Set sale target")+'</div>'+
      '<p>'+(rating.snap?"Scores from saved final rating. ":"")+'Projection uses recorded costs only. Check empty slots and missing prices. Scores can come from family profiles or entered specifications.</p>'+
      (fw?'<article><small>CPU SUPPORT / BIOS · '+E(fw.status)+'</small><p>'+E(fw.detail)+' '+link(fw.url)+'</p>'+
        (!["SOLD","GIFTED"].includes(r.status)?'<div class="g-bar"><input id="g-version" maxlength="24" aria-label="Installed BIOS" placeholder="Installed BIOS" value="'+A(r.genesisBios?.stamp===fw.stamp?r.genesisBios.version:"")+'">'+btn("apply","Apply to draft")+'</div><p>Use Save in BLOODWORKS to keep it. Verify the physical board revision.</p>':"")+'</article>':"")+
      data.map(({k,p,x,rating})=>'<article class="g-line"><div><small>'+E(k)+'</small><br><b>'+E(p?.label||"Empty")+'</b><p>'+E(x?.specs||"")+'</p></div><div>'+E(!p?"—":x?"Exact label":p.catalogEntry?"Family / alias":"Manual / unresolved")+'</div><div>'+(p?E(rating):"")+' '+link(x?.source)+'</div></article>').join("")+
      (missing.length?'<h3>Review before assembly</h3>'+missing.map(x=>'<p><b class="g-alert">'+E(x.status+" · "+x.label)+'</b> '+E(x.detail)+'</p>').join(""):"");
  }
  function inspect(){
    if(!state.rigDraft)return;
    if(!dialog){
      dialog=document.createElement("dialog");dialog.className="g-desk g-report";dialog.setAttribute("aria-label","GENESIS assembly report");document.body.append(dialog);
    }
    dialog.innerHTML=report(state.rigDraft);
    if(!dialog.open)dialog.showModal();
  }
  function refresh(scroll){
    const el=document.getElementById("g-results");
    if(!el)return;
    el.innerHTML=results();
    if(scroll)el.scrollIntoView({block:"start"});
  }
  function note(s){const n=document.getElementById("g-note");if(n)n.textContent=s}
  function reset(slot){
    Object.assign(view,{query:"",filter:"",page:0,pair:null,slot});
    render();
  }
  function act(action,value){
    const x=refs[Number(value)];
    if(action==="inspect")return inspect();
    if(action==="close")return dialog?.close();
    if(action==="apply"){
      const r=state.rigDraft;if(!r||["SOLD","GIFTED"].includes(r.status))return;
      const version=document.getElementById("g-version").value.trim().toUpperCase();
      const {stamp}=G.evaluateRig(r,null,rigSlotResolved(r.slots.MOBO,"RSD","MOBO"));
      if(version)r.genesisBios={stamp,version};else delete r.genesisBios;
      dialog.close();render();inspect();return;
    }
    if(state.route!=="genesis")return;
    note("");
    if(action==="slot"||action==="reset")return reset(action==="slot"?value:view.slot);
    if(action==="prev"||action==="next"){view.page+=action==="next"?1:-1;return refresh(true)}
    if(action==="report"){
      const body=["GENESIS catalog review",view.slot+" / "+(view.query||"Check pinned models"),...view.pins.map(p=>p.name+" · "+p.specs)].join("\n");
      if(!navigator.clipboard)return note(body);
      return navigator.clipboard.writeText(body).then(()=>note("Copied for review. Nothing sent."),()=>note(body));
    }
    if(!x)return;
    if(action==="pin"){
      if(view.pins.includes(x))view.pins=view.pins.filter(p=>p!==x);
      else if(view.pins.length>=3)return note("Remove a comparison first.");
      else view.pins.push(x);
      return refresh(true);
    }
    if(action==="boards"){
      Object.assign(view,{query:"",filter:"",page:0,pair:x,slot:"MOBO"});render();return;
    }
    if(action==="vault"){
      const seed={category:RIG_SLOT_CATEGORY[x.k],manufacturer:x.brand,model:x.model};
      if(x.k==="RAM")seed.ramType="DDR4";
      state.route="inventory";openForm("inventory",null,seed);return;
    }
    if(action==="hunt"){
      const saved=globalThis.PN_RADAR_UI?.addHuntFor?.(x.name,"https://www.kupujemprodajem.com/pretraga?keywords="+encodeURIComponent(x.name));
      if(saved?.ok){state.route="radar";render()}else note("Could not create the RADAR hunt.");
    }
  }
  NAV_ICON.genesis="assets/nav/genesis.svg";
  ROUTES.splice(ROUTES.findIndex(r=>r.key==="inventory")+1,0,{key:"genesis",label:"GENESIS",nix:"17",render:page});
  const group=PN_NAV_GROUPS.find(g=>g[0]==="Workshop")[1];
  group.splice(group.indexOf("inventory")+1,0,"genesis");
  globalThis.PN_GENESIS_DESK=Object.freeze({match,report,inspect,get records(){build();return book}});
  if(typeof document==="undefined"||!document.addEventListener)return;
  document.addEventListener("click",e=>{
    const b=e.target.closest?.("[data-g-action]");
    if(!b)return;
    e.preventDefault();e.stopPropagation();act(b.dataset.gAction,b.dataset.gValue);
  },true);
  document.addEventListener("input",e=>{
    if(e.target.id==="g-search"){view.query=e.target.value;view.page=0;refresh()}
  });
  document.addEventListener("change",e=>{
    if(e.target.id==="g-filter"){view.filter=e.target.value;view.page=0;refresh()}
  });
})();

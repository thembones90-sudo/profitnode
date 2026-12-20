"use strict";
(function installWorkshop(){

  if(typeof ROUTES==="undefined"||globalThis.PN_FLIP)return;
  const E=v=>escHtml(String(v??"")), A=v=>escAttr(String(v??""));
  const rs=v=>v==null||!Number.isFinite(v)?"—":money(Math.round(v),"RSD");
  const day=v=>String(v||"").slice(0,10);
  const elapsed=(a,b=todayISO())=>{
    const x=Date.parse(day(a)),y=Date.parse(day(b));
    return y>=x?Math.round((y-x)/86400000):null;
  };
  const midpoint=ns=>{
    if(!ns.length)return null;
    const v=ns.slice().sort((a,b)=>a-b),i=v.length>>1;
    return v.length%2?v[i]:(v[i-1]+v[i])/2;
  };
  const label=i=>[i.manufacturer,i.model].filter(Boolean).join(" ");
  const title=r=>r.name||[r.family,r.variantName!=="MAIN"&&r.variantName].filter(Boolean).join(" / ")||"Unnamed rig";
  const scope=r=>r&&(!r.purpose||r.purpose==="FLIP")&&!Object.values(r.jobScope?.locked||{}).some(Boolean)&&!r.jobScope?.ramOwned;
  const slots=["CPU","MOBO","GPU","RAM","STORAGE","PSU","CASE","COOLER"];
  const tag=(str,tone="")=>`<span class="pf-tag ${tone}">${E(str)}</span>`;
  const btn=(act,txt,value="",tone="")=>`<button type="button" class="pf-btn ${tone}" data-pf="${act}" data-val="${A(value)}">${E(txt)}</button>`;
  const metric=(lab,v,tone="")=>`<div class="${tone}"><small>${E(lab)}</small><strong>${E(v)}</strong></div>`;
  const blank=(h,t)=>`<div class="pf-empty"><b>${E(h)}</b><p>${E(t)}</p></div>`;
  const field=(key,lab,val="",type="text",options="")=>`<label>${E(lab)}<input name="${key}" type="${type}" value="${A(val)}" ${options}></label>`;
  const numeric=(k,l,v,opt="")=>field(k,l,v,"number",'min="0" step="1" '+opt);
  const select=(k,l,opts,v)=>`<label>${E(l)}<select name="${k}">${opts.map(([a,b])=>`<option value="${A(a)}"${String(v)===String(a)?" selected":""}>${E(b)}</option>`).join("")}</select></label>`;
  function salesHistory(){
    const rows=[];
    for(const sale of Store.all("sales")){
      if(sale.bundle||!saleIsCompleted(sale)||saleDispositionResolved(sale)!=="SALE"||saleTypeResolved(sale)!=="RIG"||!(Number(sale.buyerPrice)>0))continue;
      const rig=sale.rigId&&Store.get("rigs",sale.rigId);
      const project=sale.projectId&&Store.get("projects",sale.projectId);
      const ref=sale.rigSnapshot||rig||project;
      if(ref&&!scope(ref))continue;
      let profile=null;
      try { if(ref?.slots)profile=rigHardwareProfile(ref); }catch(_){}
      const fx=n=>convert(Number(n)||0,sale.currency||"RSD","RSD");
      const held=elapsed(saleHeldSinceResolved(sale),sale.saleDate);
      const listed=elapsed((sale.rigSnapshot?.marketDesk||rig?.marketDesk||project?.marketDesk)?.listed,sale.saleDate);
      const d=saleDerived(sale);
      rows.push({tier:profile?.complete?profile.tierIndex:null,price:fx(sale.buyerPrice),profit:fx(d.profit),cost:fx(d.totalCost),held,listed});
    }
    return rows;
  }
  function velocity(rows){
    const measured=rows.filter(x=>x.held!=null&&x.cost>0);
    const total=key=>measured.reduce((s,x)=>s+x[key],0);
    const days=measured.reduce((s,x)=>s+Math.max(1,x.held),0);
    return {count:measured.length,rate:days?total("profit")*30/days:null};
  }
  function available(){
    const held=new Set();
    for(const r of [...Store.all("rigs"),...Store.all("projects")]){
      if(["SOLD","ARCHIVED","ABANDONED","DISASSEMBLED","GIFTED"].includes(r.status))continue;
      for(const id of [...projectPartIds(r),...(r.componentIds||[])])held.add(id);
    }
    return Store.all("inventory").filter(i=>i.status==="IN_STORAGE"&&!globalThis.PN_BUNDLE?.reserved(i.id)&&["WORKING","REPAIRED"].includes(i.condition)&&
      !held.has(i.id)&&!i.assignedRigId&&!i.assignedProjectId&&Actions.partAvailability(i,"rig",null).ok);
  }
  function asSlot(parts,key){
    const ids=parts.map(x=>x.id);
    return {kind:"INVENTORY",inventoryItemId:ids[0],...(key==="RAM"?{ramInventoryItemIds:ids,ramModuleCount:ids.length}:{})};
  }
  function stockOptions(items,key){
    const choices=items.filter(i=>i.category===RIG_SLOT_CATEGORY[key]).map(i=>[i]);
    if(key==="RAM"){
      const matches=new Map();
      for(const [i] of choices.slice()){
        if(!i.ramType||Number(i.moduleCount)!==1||!i.totalCapacity)continue;
        const bin=[label(i),i.ramType,i.totalCapacity,i.ramSpeedMTs].join("|");
        const paired=matches.get(bin);
        if(paired){choices.push([paired,i]);matches.delete(bin)}else matches.set(bin,i);
      }
    }
    return choices.map(parts=>{
      const age=parts.reduce((s,i)=>s+Math.min(180,elapsed(i.purchaseDate)||0),0);
      return {slot:asSlot(parts,key),ids:parts.map(i=>i.id),name:parts.map(label).join(" + "),age,
        cost:parts.every(i=>i.purchasePrice!=null&&i.purchasePrice!==""&&Number.isFinite(Number(i.purchasePrice)))?
          parts.reduce((s,i)=>s+inventoryAcquisitionCost(i,"RSD"),0):null};
    }).sort((a,b)=>b.age-a.age||(a.cost??Infinity)-(b.cost??Infinity));
  }
  function offers(key){
    const list=globalThis.PN_RADAR_UI?.out?.results||[],picks=globalThis.PN_RADAR_UI?.hunt?.()?.picks||{};
    return list.filter(r=>r.id&&r.hardwareName&&[key,RIG_SLOT_CATEGORY[key]].includes(r.category)&&
      ["GOD","S","A","B"].includes(r.grade)&&r.priceRsd>0&&r.postageRsd!=null&&!r.sold&&
      (!picks[r.id]||picks[r.id].removed||picks[r.id].s==="MESSAGED")&&
      !(r.flags||[]).some(f=>["HALF_BUILD","DEFECT","UNTESTED","MINING_EDITION","WORN_DRIVE","PAY_FIRST","CLAIM_ONLY"].includes(f))&&
      ["MESSAGE","OFFER"].includes(globalThis.PN_RADAR_ENGINE?.decide?.(r,globalThis.PN_RADAR_UI.hunt().settings?.v||{})?.action))
      .map(r=>({ids:["ad:"+r.id],name:r.hardwareName,age:0,ad:String(r.id),cost:Number(r.priceRsd)+Number(r.postageRsd),
        slot:{kind:"PLANNED",catalogType:key,label:r.hardwareName,cost:Number(r.priceRsd)+Number(r.postageRsd),currency:"RSD",originalPrice:0}}))
      .filter(x=>x.cost>0).sort((a,b)=>a.cost-b.cost);
  }
  const strategies={balanced:"Balanced",profit:"Max profit",roi:"Max ROI",speed:"Rapid turnover",age:"Clear old stock",stock:"No extra spending"};
  let mode="balanced";
  function checkPlan(chosen,history){
    const rig=newRigDraft("Foundry"),ids=[],gaps=[];
    let cash=0,age=0,known=true;
    for(const k of slots){
      const x=chosen[k];
      if(!x){gaps.push(k);known=false;continue}
      rig.slots[k]=x.slot;ids.push(...x.ids);age+=x.age;
      if(x.ad){cash+=x.cost;gaps.push(k)}
      if(x.cost==null)known=false;
    }
    if(new Set(ids).size!==ids.length||!validateRigVault(rig).ok)return null;
    const check=buildCheckModel(rig);
    if(check.counts.FAIL)return null;
    const d=rigDerived(rig),hw=d.hardware;
    const comp=history.filter(x=>hw.complete&&x.tier===hw.tierIndex);
    const sale=midpoint(comp.map(x=>x.price));
    const total=known?d.totalCost:null;
    const profit=total!=null&&sale!=null?sale-total:null;
    const notes=[...new Set([...check.findings.filter(x=>["WARN","UNVERIFIED"].includes(x.status)).map(x=>x.label),...(hw.warnings||[])])];
    const dated=comp.map(x=>x.listed).filter(x=>Number.isFinite(x)&&x>=0);
    const days=midpoint(dated),roi=profit!=null&&total>0?100*profit/total:null;
    return {rig,ids,chosen,gaps,age,days,dated:dated.length,roi,cash:gaps.some(k=>!chosen[k])?null:cash,total,profit,sale,samples:comp.length,
      notes,perf:hw.complete?hw.performance:null,combo:hw.complete?hw.comboScore:null,tier:hw.complete?hw.tier:"Unrated"};
  }


  // Full builds and known non-losses lead. Use only comparable sales for turnover.
  function priority(x,goal){
    switch(goal){
      case "profit":return x.profit;
      case "roi":return x.roi;
      case "speed":return x.dated>=2?-x.days:null;
      case "age":return x.age;
      default:return 0;
    }
  }
  function comparePlans(a,b,goal){
    const av=priority(a,goal),bv=priority(b,goal);
    return a.gaps.length-b.gaps.length||Number(a.profit<0)-Number(b.profit<0)||
      Number(a.profit==null)-Number(b.profit==null)||Number(av==null)-Number(bv==null)||(bv??0)-(av??0)||a.notes.length-b.notes.length||
      (b.profit||0)-(a.profit||0)||(a.cash??Infinity)-(b.cash??Infinity)||
      (b.combo||0)-(a.combo||0)||b.age-a.age;
  }
  function pack(candidates,goal="balanced"){
    const compare=(a,b)=>comparePlans(a,b,goal);
    const sorted=candidates.filter(x=>goal!=="stock"||(!x.gaps.length&&x.cash===0)).sort(compare);
    const objective=list=>{
      const measured=list.filter(x=>priority(x,goal)!=null);
      const value=goal==="roi"&&measured.length?100*measured.reduce((n,x)=>n+x.profit,0)/measured.reduce((n,x)=>n+x.total,0):
        measured.reduce((n,x)=>n+priority(x,goal),0);
      return [measured.length,value];
    };
    let best=[];
    const rank=list=>[list.filter(x=>!x.gaps.length).length,list.length,
      -list.reduce((s,x)=>s+x.gaps.length,0),-list.filter(x=>x.profit<0).length,
      list.filter(x=>x.profit!=null).length,...objective(list),-list.reduce((s,x)=>s+x.notes.length,0),
      list.reduce((s,x)=>s+(x.profit||0),0),-list.reduce((s,x)=>s+(x.cash??1e9),0),
      list.reduce((s,x)=>s+(x.combo||0)+x.age/12,0)];
    let bestRank=rank(best);
    for(const first of sorted){
      const used=new Set(first.ids),list=[first];
      for(const c of sorted){
        if(c.ids.some(id=>used.has(id)))continue;
        list.push(c);c.ids.forEach(id=>used.add(id));
        if(list.length===3)break;
      }
      const score=rank(list),index=score.findIndex((x,i)=>x!==bestRank[i]);
      if(index>=0&&score[index]>bestRank[index]){bestRank=score;best=list}
    }
    return best.sort(compare);
  }
  function plan(goal="balanced"){
    const stock=available(),pools={},history=salesHistory();
    for(const k of slots){
      const choices=stockOptions(stock,k);
      pools[k]=goal==="stock"||choices.length>=3?choices:choices.concat(offers(k).slice(0,4));
    }
    const empty=slots.filter(k=>!pools[k].length);
    const best=[],seen=new Set();
    if(slots.filter(k=>pools[k].some(x=>!x.ad)).length>=2){
      const size=slots.reduce((n,k)=>n*Math.max(1,pools[k].length),1);
      const tries=Math.min(size,96);
      let seed=98131;
      for(let i=0;i<tries;i++){
        const chosen={};let j=i;
        for(const k of slots){
          const n=pools[k].length;if(!n)continue;
          seed=(Math.imul(seed,1664525)+1013904223)>>>0;
          const ix=size<=96?j%n:i<12?i%n:Math.floor(seed/4294967296*n);
          chosen[k]=pools[k][ix];j=Math.floor(j/n);
        }
        if(Object.values(chosen).filter(x=>!x.ad).length<2)continue;
        const sig=JSON.stringify(slots.map(k=>chosen[k]?.ids));if(seen.has(sig))continue;
        seen.add(sig);
        const candidate=checkPlan(chosen,history);
        if(candidate)best.push(candidate);
      }
    }
    return {rows:pack(best,goal),empty,count:stock.length,tried:seen.size};
  }
  const names={CPU:"CPU",MOBO:"Motherboard",RAM:"Memory",STORAGE:"Storage",GPU:"Graphics card",PSU:"Power supply",CASE:"Case",COOLER:"CPU cooler"};
  const keywords={CPU:"procesor",MOBO:"matična ploča",RAM:"RAM",STORAGE:"NVMe SSD",GPU:"GeForce GTX",PSU:"napajanje",CASE:"kućište",COOLER:"CPU kuler"};
  function planner(){
    const p=plan(mode);plans=p.rows;
    const picker='<label class="pf-row">Build priority <select id="g-strategy">'+Object.entries(strategies).map(([k,t])=>'<option value="'+k+'"'+(mode===k?' selected':'')+'>'+t+'</option>').join("")+'</select></label>';
    const hint=mode==="speed"?"Turnover uses median listing days from at least two dated same-tier sales. Other builds use balanced ranking.":mode==="stock"?"Only complete Vault combinations with no purchases.":mode==="age"?"Priority uses total part-days held, capped at 180 per item.":"Full sets and estimated non-losses come first. Estimates require prior same-tier sales.";
    const ready=plans.filter(x=>!x.gaps.length);
    const value=ready.every(x=>x.total!=null)?ready.reduce((s,x)=>s+x.total,0):null;
    const hero=`<div class="pf-metrics">${metric("Eligible parts",p.count)}${metric("All slots covered",ready.length,"good")}${metric("Stock cost in full plans",rs(value))}${metric("Combinations checked",p.tried)}</div>`;
    const body=plans.map((x,i)=>{
      const gap=x.gaps.length,parts=x.chosen;
      const name=[parts.CPU?.name,parts.GPU?.name].filter(Boolean).join(" / ")||"Partial build";
      return `<article class="pf-card"><header><div>${tag("Plan 0"+(i+1))} ${tag(gap?gap+" to source":"In stock",gap?"warm":"good")} ${tag(x.tier)} ${x.notes.length?tag("Review "+x.notes.length,"warm"):""}</div>
        ${btn("draft","Open in BLOODWORKS →",i,"hot")}</header>
        <h3>${E(name)}</h3><div class="pf-metrics">${metric("Cash needed",rs(x.cash))}${metric("Build cost",rs(x.total))}${metric("Est. sale · "+x.samples+(x.samples===1?" comp":" comps"),rs(x.sale))}${metric("Est. profit",rs(x.profit),x.profit<0?"bad":x.profit>0?"good":"")}</div>
        <p>Est. ROI ${x.roi==null?"—":x.roi.toFixed(1)+"%"} · Median days listed ${x.days==null?"—":x.days} (${x.dated} dated) · ${x.age} part-days held</p>
        <details${gap||x.notes.length?" open":""}><summary>Parts & checks · ${x.perf==null?"Unrated":x.perf+"/100 performance"}${x.combo==null?"":" · "+x.combo+"/100 balance"}</summary>
        ${slots.map(k=>{
          const part=parts[k];
          return `<div class="pf-line"><small>${names[k]}</small><span>${E(part?.name||"Missing")}${part?.ad?" · KP estimate":""}</span><b>${rs(part?.cost)}</b>${!part?btn("hunt","Hunt",k+"|"+i):part.ad?btn("ad","Review ad",part.ad):tag(part.age+" days held")}</div>`;
        }).join("")}${x.notes.map(n=>`<p class="warm">${E(n)}</p>`).join("")}</details></article>`;
    }).join("");
    return picker+"<p>"+E(hint)+"</p>"+hero+(body||blank("No eligible combination yet",mode==="stock"?"No complete set found in tested stock. Try Balanced for purchase options.":p.tried?"Build Check rejected the combinations examined. Review compatible parts or search for alternatives.":"Start with tested, unassigned Vault items in at least two categories."))+(!body?`<div class="pf-row">${(p.empty.length?p.empty:slots).map(k=>btn("hunt","Hunt "+names[k],k)).join("")}</div>`:"")+
      `<p>Up to three separate builds from a bounded search. Full sets come first. Failed checks are excluded. Stock age breaks ties. KP prices include estimated delivery and require verification. Sale estimates use your median completed sale in the same gear tier. Missing evidence stays blank. Drafts reserve nothing.</p>`;
  }
  function draft(ix){
    const p=plans[ix],stock=available();
    if(!p||p.ids.some(id=>!id.startsWith("ad:")&&!stock.some(x=>x.id===id))||!validateRigVault(p.rig).ok||buildCheckModel(p.rig).counts.FAIL)
      return show("foundry","Stock or compatibility changed. Review the new plan.");
    if(state.rigDraft&& !window.confirm("Replace your open rig draft? Unsaved changes will be lost."))return;
    const r=JSON.parse(JSON.stringify(p.rig));
    r.family="Foundry "+todayISO()+" · "+(ix+1);
    r.notes=p.gaps.map(k=>names[k]+(p.chosen[k]?.ad?" · check KP #"+p.chosen[k].ad+" (estimate includes delivery)":" · to source")).join("\n");
    close();state.route="rigbuild";state.rigDraft=r;state.rigNotice=null;render();
  }
  function hunt(value){
    const [key,index]=value.split("|"),parts=plans[index]?.chosen;
    const board=(parts?.MOBO?.name||"").toUpperCase();
    const socket=detectCpuSocket((parts?.CPU?.name||"").toUpperCase())||detectMoboSocket(board);
    const gen=board.match(/DDR[345]/)?.[0]||({AM4:"DDR4",AM5:"DDR5",LGA1200:"DDR4"})[socket];
    const hint=key==="RAM"?(gen||"")+" RAM":socket&&["CPU","MOBO","COOLER"].includes(key)?
      socket+" "+({CPU:"procesor",MOBO:"matična ploča",COOLER:"kuler"})[key]:keywords[key];
    const query=window.prompt("Search KP through RADAR",hint.trim());
    if(!query?.trim())return;
    const q=query.trim();
    const saved=PN_RADAR_UI.addHuntFor(q,"https://www.kupujemprodajem.com/pretraga?keywords="+encodeURIComponent(q));
    if(saved.ok){close();state.route="radar";render()}
    else note("Could not add this hunt. Check the search text and try again.");
  }


  function sellable(){
    const open=[];
    for(const bucket of ["rigs","projects"])for(const r of Store.all(bucket)){
      if(!scope(r)||["SOLD","DISASSEMBLED","ARCHIVED","ABANDONED","GIFTED","PERSONAL"].includes(r.status))continue;
      const rig=bucket==="rigs";
      if(!r.marketDesk&&!["READY","LISTED","ASSEMBLED","TESTING","COMPLETED"].includes(r.status)&&!(rig?r.expectedSalePrice:r.listingPrice))continue;
      if(Store.all("sales").some(s=>s[rig?"rigId":"projectId"]===r.id&&saleIsCompleted(s)))continue;
      const cost=rig?rigDerived(r).totalCost:convert(projectDerived(r).totalInvestment,r.currency||"RSD","RSD");
      const target=rig?r.expectedSalePrice:convert(r.listingPrice||0,r.currency||"RSD","RSD");
      const rec=r.marketDesk||{};
      const live=rec.phase==="Live"||(!rec.phase&&r.status==="LISTED");
      const age=live?elapsed(rec.listed):null;
      const measured=(rig?physicalRig(r)&&!Object.values(r.slots||{}).some(s=>s&&(
        s.kind==="INVENTORY"?rigInventoryItemIds(s).some(id=>!Store.get("inventory",id)):
          s.label&&!(Number(s.cost)>0))):["COMPLETED","LISTED"].includes(r.status))&&cost>0;
      open.push({bucket,r,rig,stamp:r.updatedAt,cost:measured?Math.ceil(cost):null,target,rec,live,age});
    }
    return open.sort((a,b)=>Number(b.live)-Number(a.live)||(b.age??-1)-(a.age??-1));
  }
  const photos=["Front","Interior","Rear ports","Running system","Test results"];
  function floor(cost,profit,fees){
    return cost!=null&&profit!=null&&profit!==""?Math.ceil(cost+Number(profit)+Number(fees||0)):null;
  }
  function advise(row){
    const {rec:m,age,live,cost}=row;
    if(!live)return m.phase==="Paused"?"Paused":"Prepare listing";
    if(age==null)return "Record first listing date";
    const min=floor(cost,m.minimum,m.fees);
    if(min!=null&&m.ask&&m.ask<min)return "Ask below floor";
    if(m.offer>0)return min!=null&&m.offer<min?"Counter below-floor offer":"Review offer";
    if(m.follow&&m.follow<=todayISO())return "Follow-up due";
    if(m.inquiries>0&&!m.follow)return "Follow up";
    if(!m.inquiries&&age>=14)return "Review price & listing";
    if(!m.inquiries&&age>=7)return "Review photos & title";
    return "Monitor";
  }
  function trends(rows){
    const by=new Map();
    for(const s of rows){
      if(s.tier==null)continue;
      const group=by.get(s.tier)||[];group.push(s);by.set(s.tier,group);
    }
    return `<details class="pf-card"><summary>Completed sales by gear tier</summary>${[...by].sort((a,b)=>b[0]-a[0]).map(([k,g])=>{
      const listed=g.filter(s=>s.listed!=null);
      return `<div class="pf-line"><b>${E(PN_GEAR_TIERS[k])}</b><span>${g.length} sold · ${rs(midpoint(g.map(s=>s.price)))} median</span><span>${listed.length?midpoint(listed.map(s=>s.listed))+" days listed · "+listed.length+" dated":"No listing dates"}</span></div>`;
    }).join("")||"<p>Comparable sales appear after you sell rated rigs.</p>"}</details>`;
  }
  function market(){
    const past=salesHistory(),v=velocity(past);
    marketRows=sellable();
    return `<div class="pf-metrics">${metric("Live listings",marketRows.filter(x=>x.live).length,"good")}${metric("Reported inquiries",marketRows.reduce((n,x)=>n+(x.live?Number(x.rec.inquiries||0):0),0))}${metric("Offers to review",marketRows.filter(x=>x.live&&x.rec.offer>0).length)}${metric("Profit / 30 rig-days",rs(v.rate))}</div>
      <p>Realized profit × 30 ÷ total holding days for ${v.count} completed ${v.count===1?"flip":"flips"} with a recorded cost and dates. Same-day flips count as one day. Overlapping rigs count separately.</p>
      ${marketRows.map((x,i)=>{
        const m=x.rec,min=floor(x.cost,m.minimum,m.fees);
        return `<article class="pf-card"><header><div>${tag(x.live?"Live":m.phase||"Draft",x.live?"good":"")} ${tag(x.rig?"BLOODWORKS":"Builds")} ${tag(advise(x),"warm")}</div>${btn("listing","Manage listing",i)}</header>
        <h3>${E(title(x.r))}</h3><div class="pf-metrics">${metric(m.ask?"Asking":"Target",rs(m.ask||x.target||null))}${metric("Days listed",x.age??"—")}${metric("Inquiries",m.inquiries??"—")}${metric("Latest offer",rs(m.offer||null),m.offer&&min!=null&&m.offer<min?"bad":"")}</div>
        <div class="pf-row">${safeUrl(m.url)?`<a class="pf-link" href="${A(m.url)}" target="_blank" rel="noopener noreferrer">Open listing ↗</a>`:""}<small>Floor ${rs(min)} · ${m.photos?.length||0}/${photos.length} photos${m.follow?" · Follow up "+E(m.follow):""}</small></div></article>`;
      }).join("")||blank("No sale-ready rigs","Finish assembly or record a sale target on a flip to manage it here.")}${trends(past)}
      <p>Review photos after 7 days without reported inquiries and pricing after 14. Suggestions never change your ads. Record the actual sale in BLOODWORKS or Builds.</p>`;
  }
  function safeUrl(v){
    try{return new URL(v).protocol==="https:"}catch(_){return false}
  }
  function listing(i){
    const x=marketRows[i];if(!x)return market();
    const m=x.rec;
    return `<form id="pf-listing" data-index="${i}"><article class="pf-card"><header><h3>${E(title(x.r))}</h3>${btn("market","Back")}</header>
      <div class="pf-fields">
        ${select("phase","Listing status",["Draft","Live","Paused"].map(s=>[s,s]),m.phase||(x.live?"Live":"Draft"))}
        ${field("listed","First posted",m.listed,"date",'max="'+todayISO()+'"')}
        ${field("url","Listing link",m.url,"url",'placeholder="https://…" maxlength="700"')}
        ${numeric("ask","Asking price · RSD",m.ask||(x.target?Math.round(x.target):""),'required')}
        ${numeric("minimum","Minimum profit · RSD",m.minimum)}
        ${numeric("fees","Extra selling costs · RSD",m.fees)}
        ${numeric("inquiries","Total inquiries",m.inquiries)}
        ${numeric("offer","Current offer · RSD",m.offer)}
        ${field("follow","Next follow-up",m.follow,"date")}
      </div><div class="pf-metrics" id="pf-totals"></div>
      <p>Floor = recorded build cost + extra selling costs + your minimum profit. Only include costs outside the build. Unfinished builds need a confirmed cost first.</p>
      <h4>Listing photos</h4><div class="pf-row">${photos.map((p,n)=>`<label class="pf-check"><input type="checkbox" name="photo" value="${n}" ${(m.photos||[]).includes(n)?"checked":""}>${p}</label>`).join("")}</div>
      ${x.rig?`<h4>Listing preview</h4><div class="pf-row">${btn("sr","Srpski")}${btn("en","English")}${btn("copy","Copy text")}</div><textarea id="pf-ad" aria-label="Listing text" readonly></textarea>`:""}
      <details><summary>Price history · ${m.prices?.length||0}</summary>${(m.prices||[]).slice().reverse().map(a=>`<p>${E(day(a.at))} · ${rs(a.ask)}</p>`).join("")}</details>
      <div class="pf-footer"><small>Private tracker only. No publishing, sale or cash movement.</small><button class="pf-btn hot" type="submit">Save listing</button></div></article></form>`;
  }
  function preview(f){
    if(!f)return;
    const x=marketRows[+f.dataset.index],m=Object.fromEntries(new FormData(f));
    const min=floor(x.cost,m.minimum,m.fees),gap=min!=null&&m.offer?Number(m.offer)-min:null;
    f.querySelector("#pf-totals").innerHTML=metric("Recorded cost",rs(x.cost))+metric("Minimum ask",rs(min),"warm")+metric("Profit at ask",rs(x.cost&&m.ask?m.ask-x.cost-Number(m.fees):null))+metric("Offer vs floor",rs(gap),gap<0?"bad":"good");
    if(!x.rig)return;
    const lang=f.dataset.lang||"sr",rig={...x.r,expectedSalePrice:Number(m.ask)||0};
    const txt=globalThis.pnFlipListing(rig,lang);
    f.querySelector("#pf-ad").value=[txt,PN_BW_INSIGHTS.benchLine(rig,lang)].filter(Boolean).join("\n\n");
  }
  function saveListing(f){
    const x=marketRows[+f.dataset.index],d=new FormData(f),m=Object.fromEntries(d);
    const actual=Store.get(x.bucket,x.r.id);
    if(!actual||actual.updatedAt!==x.stamp||!sellable().some(y=>y.r.id===x.r.id&&y.bucket===x.bucket))return show("market","The record changed. Reopen the listing.");
    if(m.url&&!safeUrl(m.url))return note("Enter an HTTPS listing link.");
    if(m.phase==="Live"&&!m.listed)return note("Enter the date you first advertised this rig.");
    if(!(+m.ask>0))return note("Enter a positive asking price.");
    const prices=(x.rec.prices||[]).slice();
    if(+m.ask!==x.rec.ask)prices.push({ask:+m.ask,at:nowISO()});
    const marketDesk={phase:m.phase,url:m.url.trim(),listed:m.listed,follow:m.follow,prices,photos:d.getAll("photo").map(Number)};
    for(const key of ["ask","minimum","fees","inquiries","offer"])marketDesk[key]=m[key]===""?null:Number(m[key]);
    Store.update(x.bucket,actual.id,{marketDesk});
    show("market","Listing saved. No sale recorded.");
  }


  const purchased=()=>Object.entries(globalThis.PN_RADAR_UI?.hunt?.()?.picks||{})
    .filter(([,p])=>p&&!p.removed&&p.s==="BOUGHT"&&Number(p.paidRsd)>0)
    .map(([id,p])=>({...p,id})).sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const linked=id=>Store.all("inventory").filter(i=>i.radarIntake?.id===id);
  const purchaseKey=p=>"kp-"+encodeURIComponent(p.id);
  function provenance(p,seller,intended){
    return {id:p.id,url:safeUrl(p.url)?p.url:"",at:p.at,askRsd:Number(p.askRsd)||null,paidRsd:Number(p.paidRsd),
      seller:String(seller||"").trim().slice(0,100),intended:intended||null};
  }
  function sellerSummary(){
    const map=new Map();
    for(const i of Store.all("inventory")){
      const a=i.radarIntake;if(!a?.seller)continue;
      const key=a.seller.trim().toLowerCase();
      if(!map.has(key))map.set(key,{name:a.seller,orders:new Map()});
      const orders=map.get(key).orders,prior=orders.get(a.id);
      const status=["FAULTY","DEAD"].includes(i.condition)?"fault":i.status==="INCOMING"||!["WORKING","REPAIRED"].includes(i.condition)?"pending":"tested";
      if(!prior||status==="fault"||prior==="tested")orders.set(a.id,status);
    }
    return [...map.values()].map(g=>({name:g.name,total:g.orders.size,faults:[...g.orders.values()].filter(v=>v==="fault").length,pending:[...g.orders.values()].filter(v=>v==="pending").length}));
  }
  const activeRigs=()=>Store.all("rigs").filter(r=>scope(r)&&["PLANNED","BUILDING"].includes(r.status));
  function intake(){
    const picks=purchased(),sellers=sellerSummary(),inventory=Store.all("inventory");
    const index=new Map(picks.map(p=>[p.id,p]));
    for(const i of inventory){
      const ref=i.radarIntake;
      if(ref&&!index.has(ref.id))index.set(ref.id,{...ref,hw:label(i)});
    }
    const outcomes=PN_RADAR_OUTCOMES.link(Object.fromEntries(picks.map(p=>[p.id,p])),Store.load(),convert);
    const rows=[...index.values()].map(p=>{
      const items=linked(p.id);
      const stage=!items.length?"Review":items.some(i=>i.status==="INCOMING")?"Incoming":
        items.some(i=>["FAULTY","DEAD"].includes(i.condition))?"Fault reported":
        items.some(i=>["SOLD","SOLD_IN_TRANSIT","GIFTED"].includes(i.status))?"Closed":
        items.some(i=>i.condition==="UNTESTED")?"Testing":items.some(i=>i.assignedRigId||i.assignedProjectId)?"In build":"Recorded";
      return {p,items,stage};
    });
    const counts=["Review","Incoming","Testing","Recorded"].map(s=>metric(s,rows.filter(x=>x.stage===s).length));
    const groups=["Review","Incoming","Testing","Fault reported","Recorded","In build","Closed"].map(stage=>{
      const set=rows.filter(x=>x.stage===stage);
      if(!set.length)return "";
      return `<details class="pf-card" ${["Recorded","In build","Closed"].includes(stage)?"":"open"}><summary>${stage} · ${set.length}</summary>${set.map(({p,items})=>{
        const match=inventory.find(i=>i.id===outcomes[p.id]?.itemId&&!i.radarIntake);
        const intended=items[0]?.radarIntake?.intended;
        const parcel=Store.all("mail").find(m=>m.linkedType==="inventory"&&items.some(i=>i.id===m.linkedId));
        return `<div class="pf-order"><div><b>${E(p.hw||p.title)}</b><p>${E(day(p.at))} · paid ${rs(p.paidRsd)}${p.askRsd?" · asked "+rs(p.askRsd):""}${items.length&&items[0].radarIntake.paidRsd!==p.paidRsd?" · RADAR price changed, verify Vault cost":""}${intended?" · for "+E(title(Store.get("rigs",intended)||{name:"archived rig"})):""}</p></div>
        <div class="pf-row">${safeUrl(p.url)?`<a class="pf-link" href="${A(p.url)}" target="_blank" rel="noopener noreferrer">KP ↗</a>`:""}
        ${items.length?items.map(i=>btn("item",i.status==="INCOMING"?"Receive / inspect":i.condition==="UNTESTED"?"Record test":"Open part",i.id)).join("")+
          (parcel?btn("parcel","Open shipment",parcel.id):stage==="Incoming"?btn("mail","Link shipment",items[0].id):""):
          btn("review",match?"Check possible match":"Review purchase",p.id,"hot")}</div></div>`;
      }).join("")}</details>`;
    }).join("");
    return `<div class="pf-metrics">${counts.join("")}</div><p>Mark an ad Bought on RADAR, then review it here. Receive into stock and update condition after testing. Only tested, available parts enter Foundry.</p>
    ${groups||blank("No RADAR purchases yet","Your purchase decisions will appear here.")} 
    ${sellers.length?`<details class="pf-card"><summary>Seller history · ${sellers.length}</summary><p>Current recorded condition per order. Pending tests are separate. Faults do not establish seller responsibility.</p>${sellers.map(s=>`<div class="pf-line"><b>${E(s.name)}</b><span>${s.total} ${s.total===1?"order":"orders"} · ${s.pending} pending</span><span>${s.faults} with faults</span></div>`).join("")}</details>`:""}`;
  }
  function review(id){
    const p=purchased().find(x=>x.id===id);
    if(!p||linked(id).length)return intake();
    const links=PN_RADAR_OUTCOMES.link({[id]:p},Store.load(),convert);
    const match=links[id]?.itemId;
    const existing=Store.all("inventory").filter(i=>!i.radarIntake).sort((a,b)=>Number(b.id===match)-Number(a.id===match)||String(b.purchaseDate).localeCompare(String(a.purchaseDate)));
    const blocked=["BUNDLE","FULL_PC"].includes(p.category)||p.bundle;
    return `<article class="pf-card"><header><h3>${E(p.hw||p.title)}</h3>${btn("intake","Back")}</header>
      <div class="pf-metrics">${metric("KP ask",rs(p.askRsd||null))}${metric("Paid on RADAR",rs(p.paidRsd))}${metric("Est. shipping",rs(p.postageRsd??null))}${metric("Date marked",day(p.at))}</div>
      <div class="pf-fields">${field("seller","Seller / KP handle",p.seller||"","text",'maxlength="100"')}${select("intended","Intended rig · optional",[["","Unassigned"],...activeRigs().map(r=>[r.id,title(r)])],"")}</div>
      <p>The intended rig is for reference only. Confirm the actual purchase date, cost, part identity and delivery in the Vault editor.</p>
      ${existing.length?`<div class="pf-order"><div>${select("existing",match?"Possible existing purchase · verify before linking":"Already entered in Parts Vault?",[["","Select a record"],...existing.map(i=>[i.id,label(i)+" · "+money(i.purchasePrice,i.currency)+" · "+(i.purchaseDate||"")])],match||"")}</div>${btn("link","Link existing",p.id)}</div><p>Linking preserves the existing price and creates no new charge.</p>`:""}
      ${blocked?blank("Multiple components","Use the existing lot workflow and link the corresponding record. Do not apply the whole price to each component."):
      `<div class="pf-footer"><small>${match?"Create only if this is a separate purchase.":"No expense until you submit the Vault form."}</small>${btn("new","Prepare new item →",id,"hot")}</div>`}</article>`;
  }
  function startPurchase(id,link){
    const p=purchased().find(x=>x.id===id);
    if(!p||linked(id).length)return show("intake","Purchase changed or already linked.");
    const ref=provenance(p,box.querySelector("[name=seller]").value,box.querySelector("[name=intended]").value);
    const oldId=box.querySelector("[name=existing]")?.value;
    if(link){
      const item=Store.get("inventory",oldId);
      if(!item||item.radarIntake)return note("Choose an unlinked inventory record.");
      if(!window.confirm("Link "+label(item)+" to KP #"+id+" without recording another purchase?"))return;
      Store.update("inventory",oldId,{radarIntake:ref});
      show("intake","Linked existing item. No purchase added.");return;
    }
    if(p.bundle||["BUNDLE","FULL_PC"].includes(p.category))return;
    if(oldId&&!window.confirm("A Vault record is selected. Is this a different purchase?"))return;
    const hw=p.hw||p.title||"",hits=catalogSearchAll(hw);
    const h=hits.length===1?hits[0]:null;
    const code=p.category||String(p.key||"").split(":")[0].toUpperCase();
    const cat=({MOBO:"MOTHERBOARD",COOLER:"COOLING"})[code]||code;
    const m=h?.item?.brand||p.brand||"";
    const seed={manufacturer:m,model:h?.item?.model||hw,category:h?.cat||(CATEGORIES.includes(cat)?cat:"OTHER"),
      source:"KP",sourceDetail:[ref.seller,"KP #"+id].filter(Boolean).join(" · "),purchasePrice:p.paidRsd,currency:"RSD",
      purchaseDate:elapsed(p.at)!=null?day(p.at):todayISO(),status:"INCOMING",condition:"UNTESTED",radarIntake:ref,
      estimatedMarketValue:p.marketRsd>0?p.marketRsd:null};
    if(p.postageRsd>0)seed.postage={currency:"RSD",amount:p.postageRsd,status:"ESTIMATED"};
    close();state.route="inventory";openForm("inventory",null,seed);
  }
  function attach(form,data){
    const ref=state.modal?.prefill?.radarIntake;
    if(!ref&&!form.hasAttribute("data-radar-order"))return true;
    const p=purchased().find(x=>x.id===ref?.id);
    const fail=msg=>{window.alert(msg);return false};
    if(!p||form.dataset.radarOrder!==p.id||linked(p.id).length||Store.get("inventory",purchaseKey(p))||form.dataset.intakeBusy)
      return fail("Purchase already recorded or changed. Reopen the acquisition queue.");
    if(Number(p.paidRsd)!==ref.paidRsd||p.at!==ref.at)return fail("RADAR changed. Reopen the purchase before saving.");
    if(!(data.purchasePrice>0)||!["INCOMING","IN_STORAGE","REPAIR"].includes(data.status))return fail("Confirm a positive price and select incoming, in storage or repair.");
    if(data.category==="RAM"&&data.moduleCount>1&&data.postageEnabled&&!data.postageShipment?.trim())
      return fail("Use one shared shipment reference for a RAM kit so shipping is counted once.");
    if(!window.confirm("Record "+data.manufacturer+" "+data.model+" at "+money(data.purchasePrice,data.currency)+" in Parts Vault? This records the purchase."))return false;
    data.radarIntake=ref;data.id=purchaseKey(p);
    form.dataset.intakeBusy="1";
    return true;
  }


  const icons={
    foundry:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
    market:'<path d="M3 3v18h18M6 15l5-6 4 3 6-8m-6 0h6v6"/>',
    intake:'<path d="M3 8v11h18V8M3 14h5l2 2h4l2-2h5M12 2v10m-4-4 4 4 4-4"/>'
  };
  const tabs={foundry:"The Foundry",market:"Market Command",intake:"Acquisitions"};
  const icon=k=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
  function illustration(key){
    const block=(x,y,w,h,d)=>`<g transform="translate(${x} ${y})"><path fill="currentColor" fill-opacity=".14" d="M0 0l${w} ${w/2}v${h}l${-w} ${-w/2}z"/><path fill="#131222" d="M${w} ${w/2}l${d} ${-d/2}v${h}l${-d} ${d/2}z"/><path fill="currentColor" fill-opacity=".54" d="M0 0l${d} ${-d/2} ${w} ${w/2} ${-d} ${d/2}z"/></g>`;
    const shapes={
      foundry:block(17,47,26,5,26)+block(17,37,26,5,26)+block(17,27,26,5,26)+
        '<path d="M30 27l13-6.5L56 27l-13 6.5z" fill="#1a1422"/><path d="M23 33v-4m6 7v-4m6 7v-4m16 4v-4m6 1v-4m6 1v-4" stroke="white"/>',
      market:block(15,49,22,3,39)+block(20,38,10,13,10)+block(33,22,10,23,10)+block(46,5,10,33,10)+
        '<path d="M34 53l31-16m-31 21 31-16m-31 21 31-16" opacity=".6"/>',
      intake:block(17,26,26,26,26)+
        '<path fill="#151223" d="M26 22l26 13v10l7-3.5v-10l-26-13z"/><path d="M23 47l12 6m-12-10 7 3.5M46 24l7 3.5" stroke-width="2.4" stroke="white"/>'
    };
    return `<svg class="cmd-art" aria-hidden="true" viewBox="0 0 86 74" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"><path d="M1 49l42 21 42-21-42-21zM3 26l73 37M8 62l72-36M2 35l69 34M13 69l71-36" opacity=".25" stroke-width=".8"/><g>${shapes[key]}</g></svg>`;
  }
  function launcher(){
    const bought=purchased(),ids=new Set(Store.all("inventory").map(i=>i.radarIntake?.id).filter(Boolean));
    const backlog=bought.filter(p=>!ids.has(p.id)).length;
    const descriptions={foundry:"Plan builds from stock",market:"Track listings & offers",intake:backlog?backlog+(backlog===1?" purchase":" purchases")+" to review":"RADAR → Parts Vault"};
    return `<div class="pf-launch">${Object.keys(tabs).map(k=>`<button type="button" class="pf-${k}" data-flip-open="${k}">${illustration(k)}<span><b>${tabs[k]}</b><small>${E(descriptions[k])}</small></span><i>↗</i></button>`).join("")}</div>`;
  }
  let box=null,plans=[],marketRows=[];
  function note(msg){
    const el=box.querySelector("[role=status]");el.textContent=msg;el.hidden=false;
  }
  function close(){
    if(!box)return;
    const old=box;box=null;old.close();old.remove();
  }
  function show(key,msg="",index){
    if(!box){
      box=document.createElement("dialog");
      box.className="pf-desk";
      box.setAttribute("aria-label","Workshop operations");
      document.body.append(box);
      box.addEventListener("cancel",e=>{e.preventDefault();close();render()});
      box.addEventListener("click",event=>{
        const b=event.target.closest("[data-pf]");if(!b)return;
        event.preventDefault();event.stopPropagation();
        run(b.dataset.pf,b.dataset.val);
      });
      box.addEventListener("change",e=>{
        if(e.target.id==="g-strategy"&&Object.hasOwn(strategies,e.target.value)){mode=e.target.value;show("foundry");box.querySelector("#g-strategy")?.focus()}
      });
      box.addEventListener("input",e=>{if(e.target.form?.id==="pf-listing")preview(e.target.form)});
      box.addEventListener("submit",e=>{e.preventDefault();e.stopPropagation();if(e.target.id==="pf-listing")saveListing(e.target)});
    }
    const tab=key==="listing"?"market":key==="review"?"intake":key;
    const html=key==="listing"?listing(index):key==="review"?review(index):key==="market"?market():key==="intake"?intake():planner();
    box.innerHTML=`<div class="pf-head"><div><small>PROFITNODE / WORKSHOP</small><h2>${tabs[tab]}</h2></div>${btn("close","Close ×")}</div>
      <nav>${Object.keys(tabs).map(k=>`<button type="button" class="pf-${k}" aria-pressed="${k===tab}" data-pf="${k}">${icon(k)}${tabs[k]}</button>`).join("")}</nav>
      <div role="status" hidden></div><div class="pf-body">${html}</div>`;
    if(msg)note(msg);
    if(!box.open)box.showModal();
    preview(box.querySelector("#pf-listing"));
  }
  function run(action,value){
    if(action==="close"){close();render();return}
    if(Object.hasOwn(tabs,action))return show(action);
    switch(action){
      case "draft":return draft(+value);
      case "hunt":return hunt(value);
      case "ad":close();return PN_RADAR_UI.openFromVerdict(value);
      case "listing":return show("listing","",+value);
      case "review":return show("review","",value);
      case "new":case "link":return startPurchase(value,action==="link");
      case "item":close();state.route="inventory";return openForm("inventory",value);
      case "mail":case "parcel":{
        const data=action==="mail"?Store.get("inventory",value):Store.get("mail",value);
        if(!data)return note("Record changed. Reopen Acquisitions.");
        close();state.route="mail";
        state.mailDraft=action==="mail"?Object.assign(mailDefaultRecord(),{description:label(data),linkedType:"inventory",linkedId:value}):{...data};
        return render();
      }
      case "sr":case "en":{
        const f=box.querySelector("form");f.dataset.lang=action;return preview(f);
      }
      case "copy":{
        const el=box.querySelector("#pf-ad");el.select();
        if(navigator.clipboard?.writeText)navigator.clipboard.writeText(el.value).then(()=>{if(box)note("Listing copied.")},()=>{if(box)note("Text selected. Use Copy on your device.")});
        else note("Text selected. Use Copy on your device.");
      }
    }
  }
  // Wrap the final Command renderer. Earlier dashboard templates are rebuilt by the financial model.
  const dashboard=ROUTES.find(r=>r?.key==="dashboard");
  if(dashboard){
    const renderCommand=dashboard.render;
    dashboard.render=function(){
      const html=renderCommand.apply(this,arguments);
      return html.replace('<div class="pn-command-grid pn-command-grid-main"',start=>launcher()+start);
    };
  }
  globalThis.PN_FLIP=Object.freeze({launcher,show,plan,pack,velocity,floor,advise,attach,salesHistory,sellerSummary});
  document.addEventListener("click",e=>{
    const t=e.target?.closest?.("[data-flip-open]");
    if(!t)return;
    e.preventDefault();e.stopPropagation();
    show(t.dataset.flipOpen,"",t.dataset.pick);
  },true);

})();

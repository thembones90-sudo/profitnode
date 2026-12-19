"use strict";
/* RADAR outcomes: what happened to each ad the owner marked as Bought. Global PN_RADAR_OUTCOMES. Pure and read-only.
   A RADAR purchase is linked to the Parts Vault item the owner added for it (same part, price paid and date), then followed
   into the rig or project it went into and that sale. Nothing is written to the ledger or to RADAR's state.
   Profit is the whole rig's (or the part's own) sale profit as the ledger records it; it is never split per part. */
(function installRadarOutcomes(root){
  if(root.PN_RADAR_OUTCOMES)return;
  const DAY=864e5,EUR_RSD=117.2;
  const fold=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/đ/g,"d");
  const STOP=new Set(["gb","tb","mhz","ddr","the","and","za","sa","i","u","na","pc","ram","gpu","cpu","psu","ssd","hdd","nvme","oc","edition","gaming","w","rgb","box"]);
  const tokens=s=>new Set(fold(s).replace(/[^a-z0-9]+/g," ").split(" ").filter(t=>t.length>=2&&!STOP.has(t)));
  /* How well a Vault item's name matches what RADAR called the part. A shared model number (a token with a digit) counts most. */
  function nameScore(hw,item){
    const a=tokens(hw),b=tokens([item.manufacturer,item.model].join(" "));let s=0;
    a.forEach(t=>{if(b.has(t))s+=/\d/.test(t)?3:1});
    return s;
  }
  function toRsd(amount,currency,conv){
    const n=Number(amount)||0;if(!n)return 0;
    if(typeof conv==="function"){try{const v=conv(n,currency||"RSD","RSD");if(Number.isFinite(v))return v}catch(_){}}
    return currency==="EUR"?n*EUR_RSD:n;
  }
  const rigName=r=>r?[String(r.family||"Rig").trim(),r.variantName&&r.variantName!=="MAIN"?r.variantName:""].filter(Boolean).join(" "):"";
  const profitOf=(sale,conv)=>{const cost=(Number(sale.originalInvestment)||0)+(Number(sale.additionalCosts)||0);return toRsd((Number(sale.buyerPrice)||0)-cost,sale.currency,conv)};
  const savedOf=p=>p.marketRsd>0?Math.round(p.marketRsd-p.paidRsd-(p.postageRsd||0)):null;
  const slotIds=snap=>{const out=new Set(),walk=v=>{if(!v||typeof v!=="object")return;if(v.inventoryItemId)out.add(v.inventoryItemId);Object.values(v).forEach(walk)};walk(snap&&snap.slots);return out};

  /* picks: RADAR's picks map; ledger: the PROFITNODE ledger; conv: convert(amount, from, to) if available. */
  function link(picks,ledger,conv){
    const L=ledger||{},inv=(L.inventory||[]).filter(i=>i&&i.id),sales=L.sales||[],rigs=L.rigs||[],projects=L.projects||[];
    const bought=Object.keys(picks||{}).map(k=>Object.assign({id:k},picks[k])).filter(p=>p&&!p.removed&&p.s==="BOUGHT"&&p.paidRsd>0)
      .sort((a,b)=>String(a.at).localeCompare(String(b.at)));
    /* Every candidate pairing, best first; each Vault item and each purchase is used once. */
    const pairs=[];
    bought.forEach(p=>{
      const t0=Date.parse(p.at);if(!t0)return;
      inv.forEach(it=>{
        if(it.radarIntake?.id)return;
        const d=Date.parse(it.purchaseDate+"T12:00:00");if(!d||d<t0-3*DAY||d>t0+30*DAY)return;
        const name=nameScore(p.hw||p.title,it);if(name<3)return;
        const paid=toRsd(it.purchasePrice,it.currency,conv),tol=Math.max(150,p.paidRsd*0.03),priceOk=Math.abs(paid-p.paidRsd)<=tol;
        pairs.push({p,it,score:name+(priceOk?10:0)-Math.abs(d-t0)/DAY/10,priceOk});
      });
    });
    pairs.sort((a,b)=>b.score-a.score);
    const usedP=new Set(),usedI=new Set(),out={};
    bought.forEach(p=>{
      const group=inv.filter(i=>i.radarIntake?.id===p.id);
      if(!group.length)return;
      group.forEach(it=>usedI.add(it.id));usedP.add(p.id);
      out[p.id]=follow(p,group[0],{sales,rigs,projects,conv,sure:true});
    });
    pairs.forEach(x=>{
      if(usedP.has(x.p.id)||usedI.has(x.it.id))return;
      /* Without a price match, only link when this is the one Vault item that fits by name and date. */
      if(!x.priceOk&&pairs.filter(y=>y.p.id===x.p.id&&!usedI.has(y.it.id)).length>1)return;
      usedP.add(x.p.id);usedI.add(x.it.id);out[x.p.id]=follow(x.p,x.it,{sales,rigs,projects,conv,sure:x.priceOk});
    });
    bought.forEach(p=>{if(!out[p.id])out[p.id]={pickId:p.id,stage:"NOT_FOUND",savedRsd:savedOf(p)}});
    return out;
  }
  function follow(p,it,ctx){
    const base={pickId:p.id,itemId:it.id,sure:ctx.sure,savedRsd:savedOf(p)};
    const own=ctx.sales.find(s=>s&&s.inventoryItemId===it.id);
    if(own)return Object.assign(base,{stage:"SOLD",where:"on its own",profitRsd:Math.round(profitOf(own,ctx.conv)),date:own.saleDate||""});
    const rigSale=ctx.sales.find(s=>s&&s.rigId&&(s.rigId===it.assignedRigId||slotIds(s.rigSnapshot).has(it.id)));
    if(rigSale){const r=ctx.rigs.find(x=>x.id===rigSale.rigId)||rigSale.rigSnapshot;return Object.assign(base,{stage:"SOLD",where:rigName(r)||rigSale.itemName||"a rig",profitRsd:Math.round(profitOf(rigSale,ctx.conv)),date:rigSale.saleDate||"",inRig:true})}
    const projSale=it.assignedProjectId&&ctx.sales.find(s=>s&&s.projectId===it.assignedProjectId);
    if(projSale){const pr=ctx.projects.find(x=>x.id===it.assignedProjectId);return Object.assign(base,{stage:"SOLD",where:pr&&pr.name||projSale.itemName||"a build",profitRsd:Math.round(profitOf(projSale,ctx.conv)),date:projSale.saleDate||"",inRig:true})}
    if(it.assignedRigId){const r=ctx.rigs.find(x=>x.id===it.assignedRigId);if(r)return Object.assign(base,{stage:"IN_BUILD",where:rigName(r)})}
    if(it.assignedProjectId){const pr=ctx.projects.find(x=>x.id===it.assignedProjectId);if(pr)return Object.assign(base,{stage:"IN_BUILD",where:pr.name||"a build"})}
    if(["SOLD","SOLD_IN_TRANSIT"].includes(it.status))return Object.assign(base,{stage:"SOLD",where:"",profitRsd:null});
    if(it.status==="GIFTED")return Object.assign(base,{stage:"GIFTED"});
    return Object.assign(base,{stage:"IN_VAULT"});
  }
  /* Track record by the grade RADAR gave at purchase. Only purchases saved with a grade count; profits are whole-sale figures. */
  function record(picks,links){
    const by={};
    Object.keys(links||{}).forEach(id=>{
      const p=(picks||{})[id],o=links[id];if(!p||!p.grade)return;
      const g=by[p.grade]=by[p.grade]||{grade:p.grade,bought:0,saved:[],sold:0,profits:[]};
      g.bought++;if(o.savedRsd!=null)g.saved.push(o.savedRsd);
      if(o.stage==="SOLD"&&o.profitRsd!=null){g.sold++;g.profits.push(o.profitRsd)}
    });
    const avg=a=>a.length?Math.round(a.reduce((s,x)=>s+x,0)/a.length):null;
    return ["GOD","S","A","B","JUNK"].filter(k=>by[k]).map(k=>({grade:k,bought:by[k].bought,avgSavedRsd:avg(by[k].saved),sold:by[k].sold,avgProfitRsd:avg(by[k].profits)}));
  }
  function totals(links){
    const all=Object.values(links||{}),saved=all.map(o=>o.savedRsd).filter(v=>v!=null);
    return {bought:all.length,found:all.filter(o=>o.stage!=="NOT_FOUND").length,inBuild:all.filter(o=>o.stage==="IN_BUILD").length,sold:all.filter(o=>o.stage==="SOLD").length,savedRsd:saved.reduce((s,x)=>s+x,0)};
  }
  const api=Object.freeze({link,record,totals,nameScore,rigName});
  root.PN_RADAR_OUTCOMES=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);

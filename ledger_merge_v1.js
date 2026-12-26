(function installLedgerMergeV1(){
  "use strict";
  const root=typeof window!=="undefined"?window:globalThis;
  if(root.PN_LEDGER_MERGE)return;
  const STAMPS=/^(updatedAt|lastUpdatedAt|modifiedAt)$/;
  const sig=v=>{try{return JSON.stringify(v===undefined?null:v)}catch(_){return ""}};
  const same=(a,b)=>sig(a)===sig(b);
  const clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
  const plain=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
  const keyed=v=>Array.isArray(v)&&v.length>0&&v.every(x=>plain(x)&&x.id!=null);
  const keyedOrEmpty=(...lists)=>lists.every(v=>v===undefined||v===null||(Array.isArray(v)&&(v.length===0||keyed(v))))&&lists.some(v=>keyed(v));
  function later(a,b){const ta=Date.parse(a||""),tb=Date.parse(b||"");if(!Number.isFinite(ta))return b;if(!Number.isFinite(tb))return a;return ta>=tb?a:b}

  function mergeValue(base,local,remote,path,conflicts){
    if(same(local,remote))return clone(remote);
    if(same(local,base))return clone(remote);
    if(same(remote,base))return clone(local);
    if(plain(base)&&plain(local)&&plain(remote))return mergeObject(base,local,remote,path,conflicts);
    if(plain(local)&&plain(remote)&&(base===undefined||base===null))return mergeObject({},local,remote,path,conflicts);
    if(keyedOrEmpty(base,local,remote))return mergeCollection(base||[],local||[],remote||[],path,conflicts);
    conflicts.push({path,kind:"value"});
    return clone(remote);
  }
  // Daily totals use a calendar day as their identity. Only the active day
  // can be reconstructed from sets. Older entries include manual backfills.
  function mergeCounts(base,local,remote,out,path,conflicts){
    const active=out.repsUnit && out.dailyDay && Array.isArray(out.subObjectives)
      && out.subObjectives.some(s=>s && s.reps && s.target>0)
      && (local.dailyDay===out.dailyDay || remote.dailyDay===out.dailyDay);
    const rows=q=>(q.dailyCounts||[]).filter(x=>!active || x.day!==out.dailyDay)
      .map(x=>({id:x.day,count:x.count}));
    const counts=mergeCollection(rows(base),rows(local),rows(remote),path,conflicts)
      .map(x=>({day:x.id,count:x.count}));
    if(active){
      const count=out.subObjectives.reduce((n,s)=>s && s.reps && s.target>0
        ? n+Math.min(s.target,Math.max(0,Number(s.count)||0)) : n,0);
      if(count)counts.push({day:out.dailyDay,count});
    }
    return counts.sort((a,b)=>a.day.localeCompare(b.day));
  }
  function mergeObject(base,local,remote,path,conflicts){
    const out={},keys=new Set([...Object.keys(remote),...Object.keys(local),...Object.keys(base)]);
    const journal=/^ledger\.quests\[[^\]]+\]$/.test(path) && keys.has("dailyCounts")
      && [base,local,remote].every(q=>q.dailyCounts==null || (Array.isArray(q.dailyCounts)
        && q.dailyCounts.every(x=>x && typeof x.day==="string" && Number.isFinite(x.count))));
    const rollover=journal && local.daily && remote.daily && local.dailyDay && remote.dailyDay && local.dailyDay!==remote.dailyDay;
    const newer=rollover && (local.dailyDay>remote.dailyDay ? local : remote);
    // Normalize only yesterday's progress. Objective names, additions and
    // removals still participate in the ordinary three-way merge.
    const resetSteps=steps=>Array.isArray(steps) ? steps.map(s=>{
      const step={...s,done:false};
      if(step.target)step.count=0;
      delete step.doneAt;
      return step;
    }) : steps;
    keys.forEach(k=>{
      if(journal && k==="dailyCounts")return;
      // A stale device's sets belong to yesterday. Keep its log without
      // copying yesterday's progress or completion into today's quest.
      if(rollover && k==="subObjectives"){
        const steps=q=>q===newer ? q[k] : resetSteps(q[k]);
        out[k]=mergeValue(steps(base),steps(local),steps(remote),path+"."+k,conflicts);
        return;
      }
      if(rollover && ["dailyDay","status","completedAt","undo"].includes(k)
          && local.status!=="ABANDONED" && remote.status!=="ABANDONED"){
        if(k in newer)out[k]=clone(newer[k]);
        return;
      }
      const b=base[k],l=local[k],r=remote[k];
      if(STAMPS.test(k)&&!same(l,r)&&!same(l,b)&&!same(r,b)){out[k]=later(l,r);return}
      const inL=Object.prototype.hasOwnProperty.call(local,k),inR=Object.prototype.hasOwnProperty.call(remote,k),inB=Object.prototype.hasOwnProperty.call(base,k);
      if(inB&&!inL&&same(r,b))return;
      if(inB&&!inR&&same(l,b))return;
      const v=mergeValue(b,l,r,path+"."+k,conflicts);
      if(v!==undefined)out[k]=v;
    });
    if(journal && Array.isArray(out.subObjectives))out.subObjectives.forEach(s=>{
      if(!s || !s.reps || !(s.target>0))return;
      s.done=s.count>=s.target;
      if(!s.done)delete s.doneAt;
    });
    if(journal)out.dailyCounts=mergeCounts(base,local,remote,out,path+".dailyCounts",conflicts);
    return out;
  }
  function mergeCollection(base,local,remote,path,conflicts){
    const byId=list=>{const m=new Map();list.forEach(x=>{if(plain(x)&&x.id!=null)m.set(String(x.id),x)});return m};
    const B=byId(base),L=byId(local),R=byId(remote),out=[],seen=new Set();
    const decide=id=>{
      const b=B.get(id),l=L.get(id),r=R.get(id),label=path+"["+id+"]";
      if(l&&r)return mergeValue(b,l,r,label,conflicts);
      if(r&&!l){if(!b)return clone(r);if(same(r,b))return undefined;conflicts.push({path:label,kind:"deleted-here-edited-in-cloud"});return clone(r)}
      if(l&&!r){if(!b)return clone(l);if(same(l,b))return undefined;conflicts.push({path:label,kind:"edited-here-deleted-in-cloud"});return clone(l)}
      return undefined;
    };
    remote.forEach(x=>{if(!plain(x)||x.id==null){out.push(clone(x));return}const id=String(x.id);seen.add(id);const v=decide(id);if(v!==undefined)out.push(v)});
    local.forEach(x=>{if(!plain(x)||x.id==null)return;const id=String(x.id);if(seen.has(id))return;seen.add(id);const v=decide(id);if(v!==undefined)out.push(v)});
    return out;
  }
  const rows=v=>Array.isArray(v)?v.filter(plain):[];
  const byId=v=>new Map(rows(v).map(x=>[String(x.id),x]));
  const activeSale=s=>String(s.saleState||"COMPLETED").toUpperCase()!=="CANCELLED";

  function cashState(L){
    const pools=new Map(),t=L.treasury||{};
    function add(key,row){
      if(!pools.has(key))pools.set(key,[]);
      pools.get(key).push(sig(row));
    }
    for(const b of rows(t.balances)){
      const cur=String(b.currency||"").toUpperCase();
      const cash=/^cash \((rsd|eur)\)$/i.exec(String(b.label||"").trim());
      const key=b.sourceKey||(cash?"CASH_"+cash[1].toUpperCase():"id:"+b.id);
      add(key,["balance",b.id,cur,b.amount]);
    }
    for(const f of rows(t.flows)){
      const key=f.poolSourceKey||"CASH_"+String(f.currency||"RSD").toUpperCase();
      add(key,["flow",f.id,f.refType,f.refId,f.kind,f.currency,f.amount,f.signedDelta]);
    }
    for(const [k,v] of pools)pools.set(k,sig(v.sort()));
    return pools;
  }

  function concurrentCash(base,local,remote){
    const b=cashState(base),l=cashState(local),r=cashState(remote);
    for(const key of new Set([...b.keys(),...l.keys(),...r.keys()])){
      if(l.get(key)!==b.get(key)&&r.get(key)!==b.get(key)&&l.get(key)!==r.get(key))return true;
    }
    return false;
  }

  function violations(L){
    const bad=new Map(),seen=new Map(),stock=byId(L.inventory),rigs=byId(L.rigs),projects=byId(L.projects);
    function flag(code,...details){bad.set(sig([code,...details]),code)}
    function unique(code,key,owner){
      const k=sig([code,key]);
      if(seen.has(k))flag(code,key,...[owner,seen.get(k)].sort());
      else seen.set(k,owner);
    }
    for(const name of ["inventory","rigs","projects","sales","goodwillRigs","goodwillDonations"]){
      for(const row of rows(L[name]))if(row.id!=null)unique("IDENTITY",[name,row.id],row.id);
    }
    const claims=new Map();
    function claim(id,kind,owner,slot){
      if(!id)return;
      const key=String(id),item=stock.get(key),where=[kind,owner,slot];
      unique("OWNERSHIP",key,sig(where));
      if(!item){flag("OWNERSHIP",key,where,"missing");return}
      claims.set(key,[kind,owner]);
      if(kind==="peripheral" && item.status!=="IN_STORAGE")flag("OWNERSHIP",key,where,item.status);
      if((item.assignedRigId&&(kind!=="rig"||item.assignedRigId!==owner))||
         (item.assignedProjectId&&(kind!=="project"||item.assignedProjectId!==owner))||
         (kind==="rig"&&item.assignedRigId!==owner)||
         ["SOLD","SOLD_IN_TRANSIT","RETIRED","GIFTED"].includes(item.status)){
        flag("OWNERSHIP",key,where,item.assignedRigId,item.assignedProjectId,item.status);
      }
    }
    function slots(record,kind,checkOnly=false){
      const used=new Set();
      for(const [key,s] of Object.entries(record.slots||{})){
        if(!s||s.kind!=="INVENTORY")continue;
        const ids=new Set([s.inventoryItemId,...(s.ramInventoryItemIds||[]),...(s.ramVaultItemIds||[])]);
        for(const stick of rows(s.sticks))if(stick.kind==="INVENTORY")ids.add(stick.inventoryItemId);
        for(const id of ids)if(id){used.add(id);if(!checkOnly)claim(id,kind,record.id,key)}
      }
      return used;
    }
    for(const r of rigs.values()){
      if(["ASSEMBLED","TESTING","READY","LISTED"].includes(r.status))slots(r,"rig");
      if(r.status!=="SOLD")for(const x of rows(r.peripherals))claim(x.inventoryItemId,"peripheral",r.id,x.id);
    }
    for(const r of rigs.values())if(r.status!=="SOLD"){
      for(const id of slots(r,"rig",true))if(claims.get(String(id))?.[0]==="peripheral")flag("OWNERSHIP",id,"peripheral and core",r.id);
    }
    for(const p of projects.values()){
      if(["SOLD","GIFTED","ABANDONED"].includes(p.status))continue;
      const used=slots(p,"project");
      for(const e of rows(p.extras))if(e.inventoryItemId){
        used.add(e.inventoryItemId);claim(e.inventoryItemId,"project",p.id,e.id||"extra");
      }
      for(const id of p.componentIds||[])if(!used.has(id))claim(id,"project",p.id,"component");
    }
    for(const [key,s] of Object.entries(L.myRig?.slots||{}))if(s?.vaultId)claim(s.vaultId,"personal","myRig",key);
    for(const [id,item] of stock){
      if(item.bundleSaleId&&!rows(L.sales).some(s=>s.id===item.bundleSaleId&&rows(s.bundle?.extras).some(x=>x.inventoryItemId===item.id)))flag("OWNERSHIP",id,"missing bundle");
      const rid=item.assignedRigId,pid=item.assignedProjectId;
      if(rid&&pid)flag("OWNERSHIP",id,rid,pid);
      if(pid&&!projects.has(String(pid)))flag("OWNERSHIP",id,"project",pid);
      const r=rigs.get(String(rid));
      if(rid&&(!r||(r.status!=="SOLD"&&claims.get(id)?.[1]!==rid)))flag("OWNERSHIP",id,"rig",rid);
    }
    const sales=byId(L.sales);
    for(const s of rows(L.sales).filter(activeSale)){
      for(const key of ["inventoryItemId","rigId","projectId"])if(s[key])unique("SALE",[key,s[key]],s.id);
      if(String(s.saleState||"COMPLETED").toUpperCase()==="COMPLETED"){
        const rig=rigs.get(String(s.rigId)),project=projects.get(String(s.projectId));
        if(s.rigId&&rig&&rig.status!=="SOLD")flag("SALE",s.id,"rig",rig.id,rig.status);
        if(s.projectId&&project&&project.status!=="SOLD")flag("SALE",s.id,"project",project.id,project.status);
      }
      if(s.bundle){
        const r=rigs.get(String(s.rigId));
        if(!r || r.bundleSale?.saleId!==s.id || r.bundleSale.extrasCost!==s.bundle.extrasCost || r.bundleSale.unknownCount!==s.bundle.unknownCount || r.bundleSale.revenue!==s.buyerPrice)flag("SALE",s.id,"bundle linkage");
        for(const x of rows(s.bundle.extras)){
          const item=stock.get(String(x.inventoryItemId));
          unique("SALE",["inventoryItemId",x.inventoryItemId],s.id);
          if(!item||item.bundleSaleId!==s.id||item.status!=="SOLD"||claims.has(String(x.inventoryItemId)))
            flag("OWNERSHIP",x.inventoryItemId,"bundle",s.id);
        }
      }
      if(s.inventoryItemId&&claims.has(String(s.inventoryItemId)))flag("OWNERSHIP",s.inventoryItemId,"sale",s.id);
    }
    for(const b of rows(L.treasury?.balances))if(/^CASH_/.test(b.sourceKey))unique("CASH",b.sourceKey,b.id);
    for(const f of rows(L.treasury?.flows)){
      if(f.refType&&f.refId&&f.kind)unique("FLOW",[f.refType,f.refId,f.kind],f.id);
      const revenue=f.refType==="sale"&&f.kind==="SALE";
      const purchase=f.refType==="inventory"&&f.kind==="ACQUISITION";
      if(!revenue&&!purchase)continue;
      const source=(revenue?sales:stock).get(String(f.refId));
      if(!source){
        if(revenue)flag("FLOW",f.id,"missing sale",f.refId);
        continue;
      }
      const amount=revenue?source.buyerPrice:source.purchasePrice;
      // Client, GOODWILL and ROAD TO money never leaves War Chest, so those purchases may carry a zero charge.
      const free=purchase&&["CLIENT","GOODWILL","ROAD_TO"].includes(source.fundingSource)&&Number(f.signedDelta)===0||revenue&&f.paidBy==="ROAD_TO"&&Number(f.signedDelta)===0;
      const expected=free?0:(revenue?1:-1)*Number(amount);
      if((purchase&&source.acquisitionKind==="OWNED")||(revenue&&String(source.saleState||"COMPLETED").toUpperCase()!=="COMPLETED")||
         (source.currency&&f.currency&&source.currency!==f.currency)||
         (amount!=null&&f.signedDelta!=null&&Math.abs(expected-Number(f.signedDelta))>0.005)){
        flag("FLOW",f.id,f.refId,amount,source.currency,source.saleState,f.signedDelta,f.currency);
      }
    }
    const gw=root.PN_GOODWILL,recipients=byId(L.goodwillRigs);
    for(const d of rows(L.goodwillDonations)){
      const allocations=rows(d.allocations);
      if(!allocations.length)continue;
      if(!gw)continue;
      if(gw.allocated(d)>gw.cap(d))flag("GOODWILL",d.id,gw.cap(d),gw.allocated(d),allocations.map(a=>a.id).sort());
      for(const a of allocations){
        const slot=gw.SLOT[a.slot],rig=recipients.get(String(a.rigId));
        if(!rig||!slot||!slot.cats.includes(d.category)||rig.campaignId!==d.campaignId||!Number.isInteger(Number(a.qty))||Number(a.qty)<1)
          flag("GOODWILL",d.id,a.id,a.rigId,a.slot,a.qty);
        if(slot&&!slot.multi&&!slot.ram){
          unique("GOODWILL",[a.rigId,a.slot],[d.id,a.id]);
          if(Number(a.qty)>1)flag("GOODWILL",a.id,a.qty);
        }
      }
    }
    return bad;
  }

  function checkMerge(base,local,remote,candidate,conflicts){
    for(const c of conflicts){
      if(/^ledger\.inventory\[.*\]\.assigned(Rig|Project)Id$/.test(c.path))return "OWNERSHIP";
      if(/^ledger\.(projects|rigs)\[.*\]\.status$/.test(c.path))return "OWNERSHIP";
      if(/^ledger\.(rigs\[.*\]\.(peripherals|bundleSale)|inventory\[.*\]\.(bundleSaleId|costUnknown|acquisitionKind))/.test(c.path))return "OWNERSHIP";
      if(c.kind==="value")continue;
      if(/^ledger\.(rigs|projects)\[/.test(c.path))return "OWNERSHIP";
      if(/^ledger\.inventory\[/.test(c.path)&&rows(candidate.inventory).some(i=>
        c.path==="ledger.inventory["+i.id+"]"&&(i.assignedRigId||i.assignedProjectId)))return "OWNERSHIP";
    }
    if(conflicts.some(c=>c.kind!=="value"&&/^ledger\.goodwill(Donations|Rigs)\[/.test(c.path)))return "GOODWILL";
    if(concurrentCash(base,local,remote))return "CASH";
    if(conflicts.some(c=>/^ledger\.(treasury\.(balances|flows)|sales|goodwillDonations.*\.allocations)(\[|\.|$)/.test(c.path)))return "TRANSACTION";
    if(!root.PN_GOODWILL&&rows(candidate.goodwillDonations).some(d=>rows(d.allocations).length))return "RULES";
    const before=violations(remote);
    for(const [key,code] of violations(candidate))if(!before.has(key))return code;
    return null;
  }
  function merge(base,local,remote){
    const conflicts=[];
    const ledger=mergeValue(base||{},local||{},remote||{},"ledger",conflicts);
    const blocked=checkMerge(base||{},local||{},remote||{},ledger,conflicts);
    if(blocked)return {ledger:clone(remote),conflicts,blocked};
    return {ledger,conflicts};
  }
  root.PN_LEDGER_MERGE={merge};
})();

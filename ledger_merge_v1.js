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
  function merge(base,local,remote){
    const conflicts=[];
    const ledger=mergeValue(base||{},local||{},remote||{},"ledger",conflicts);
    return {ledger,conflicts};
  }
  root.PN_LEDGER_MERGE={merge};
})();

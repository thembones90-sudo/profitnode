"use strict";
/* GOODWILL candidates: people who may receive a donated computer. Global PN_GOODWILL_CANDIDATES. No DOM.
   PRIVATE BY DEFAULT: candidate records live only in the private ledger collection `goodwillCandidates`.
   Nothing here feeds the public summary, the share page, pictures, posts or thank-you texts.
   The candidate holds the link to its rig (rigId), so a candidate never edits a rig, a donation or any money record.
   Every status change is made by hand: no automatic approval, rejection, ranking or reservation. */
(function installGoodwillCandidates(){
  const root=globalThis;
  if(root.PN_GOODWILL_CANDIDATES)return;
  const KEY="goodwillCandidates";
  const STATUSES=[["NOMINATED","Nominated"],["UNDER_REVIEW","Under review"],["APPROVED","Approved"],["RIG_RESERVED","Rig reserved"],["READY_DELIVERY","Ready for delivery"],["DELIVERED","Delivered"],["DECLINED","Declined"],["WITHDRAWN","Withdrawn"]];
  const STATUS_LABEL=Object.fromEntries(STATUSES);
  /* Archived: finished or no longer going ahead. Still kept, still editable, never deleted automatically. */
  const ARCHIVED=new Set(["DELIVERED","DECLINED","WITHDRAWN"]);
  /* A candidate in one of these holds its rig: no second active recipient can be given the same rig. DELIVERED keeps it for good. */
  const HOLDS=new Set(["NOMINATED","UNDER_REVIEW","APPROVED","RIG_RESERVED","READY_DELIVERY","DELIVERED"]);
  const DELIVERY=[["UNKNOWN","Not decided"],["PICKUP","Collected by the family"],["HAND_DELIVERY","We bring it"],["COURIER","Courier"],["REFERRER","Through the referrer"]];
  const DELIVERY_LABEL=Object.fromEntries(DELIVERY);
  /* Text fields and their limits. Only the name is required. */
  /* Collect only what the donation needs: one Situation text (what the referrer told us), the referrer's contact, a town or region. */
  const TEXT={name:120,location:160,referrer:160,contact:200,education:400,situation:3000,equipment:1000,needs:1000,privateNotes:4000,checkedHow:300};
  const FIELD_LABEL={name:"name",age:"age",location:"town or region",referrer:"referrer",contact:"referrer contact",nominatedAt:"nomination date",education:"school and year",situation:"situation",has:"peripherals they have",equipment:"other equipment",needs:"what the computer is for",delivery:"delivery method",privateNotes:"private notes"};
  const PERSONAL=["age","location","referrer","contact","education","situation","equipment","privateNotes","checkedHow"];
  /* Peripherals a candidate may already own; the keys are GOODWILL rig slots. */
  const PERIPHERALS=[["MONITOR","Monitor"],["KEYBOARD","Keyboard"],["MOUSE","Mouse"],["HEADPHONES","Headphones"],["SPEAKERS","Speakers"]];
  const PERIPHERAL_LABEL=Object.fromEntries(PERIPHERALS);

  const now=()=>new Date().toISOString();
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const uid=()=>"gwk-"+(root.crypto&&root.crypto.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
  const str=(v,n)=>String(v==null?"":v).replace(/\r\n?/g,"\n").trim().slice(0,n||200);
  const dateOrEmpty=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||""))?String(v):"";
  const ageOrNull=v=>{if(v===""||v==null)return null;const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0&&n<120?n:null};
  const pick=(v,list,def)=>list.some(x=>x[0]===v)?v:def;
  const fail=(reason,code)=>({ok:false,reason,code});

  function hasStore(){return typeof Store!=="undefined"&&Store&&typeof Store.load==="function"}
  function ledger(){const L=hasStore()?Store.load():{};if(!Array.isArray(L[KEY]))L[KEY]=[];return L}
  const list=()=>ledger()[KEY];
  const candidate=id=>list().find(x=>x&&x.id===id)||null;
  const G=()=>root.PN_GOODWILL||null;
  const rigOf=id=>{const g=G();return id&&g?g.rig(id):null};

  /* All-or-nothing write that touches only the candidates collection. */
  function commit(fn){
    if(hasStore()&&Store._writeLocked)return fail("The ledger is locked, so nothing can be saved.");
    const L=ledger(),before=JSON.stringify(L[KEY]);
    let res;
    try{res=fn(L)}catch(e){L[KEY]=JSON.parse(before);return fail(String(e&&e.message||e))}
    if(res&&res.ok===false){L[KEY]=JSON.parse(before);return res}
    if(JSON.stringify(L[KEY])===before)return res&&res.ok!==undefined?res:{ok:true,value:res};
    if(hasStore()&&!Store.persist()){L[KEY]=JSON.parse(before);return fail(Store.error&&Store.error.message||"Not saved.")}
    return res&&res.ok!==undefined?res:{ok:true,value:res};
  }

  /* GW-C001, GW-C002 … one more than the highest code in the ledger. Anonymized records keep their code. */
  function nextCode(L){
    let top=0;
    L[KEY].forEach(c=>{const m=/^GW-C(\d+)$/.exec(c&&c.code||"");if(m)top=Math.max(top,Number(m[1]))});
    return "GW-C"+String(top+1).padStart(3,"0");
  }
  const logEntry=(kind,text)=>({id:uid(),at:now(),kind,text:str(text,1000)});

  function normalize(x,prev){
    const p=prev||{},v=x||{},g=k=>v[k]!==undefined?v[k]:p[k];
    const out={id:p.id||v.id||uid(),code:p.code||v.code||"",name:str(g("name"),TEXT.name),age:ageOrNull(g("age"))};
    ["location","referrer","contact","education","equipment","needs","privateNotes"].forEach(k=>{out[k]=str(g(k),TEXT[k])});
    /* Records made before 15 Dec 2026 had "reason" and "family": they are joined into Situation the first time the record is saved. */
    out.situation=str(v.situation!==undefined?v.situation:p.situation!==undefined?p.situation:legacySituation(p.reason!==undefined||p.family!==undefined?p:v),TEXT.situation);
    const has=g("has"),hasList=Array.isArray(has)?has:String(has||"").split(",");
    out.has=PERIPHERALS.map(x=>x[0]).filter(k=>hasList.includes(k));
    out.checked=!!p.checked;out.checkedHow=p.checkedHow||"";out.checkedAt=p.checkedAt||"";
    out.nominatedAt=dateOrEmpty(g("nominatedAt"))||p.nominatedAt||today();
    out.delivery=pick(g("delivery"),DELIVERY,"UNKNOWN");
    out.status=pick(p.status||v.status,STATUSES,"NOMINATED");
    out.rigId=p.rigId!==undefined?p.rigId||"":v.rigId||"";
    out.history=Array.isArray(p.history)?p.history:[];
    out.anonymizedAt=p.anonymizedAt||"";
    out.seedKey=p.seedKey||v.seedKey||undefined;
    out.createdAt=p.createdAt||now();out.updatedAt=now();
    return out;
  }

  function legacySituation(x){const a=str(x&&x.reason,2000),b=str(x&&x.family,2000);return a&&b&&a!==b?a+"\n\n"+b:a||b}
  const situationOf=c=>c?(c.situation!==undefined?c.situation:legacySituation(c)):"";
  const hasOf=c=>Array.isArray(c&&c.has)?c.has.filter(k=>PERIPHERAL_LABEL[k]):[];

  function create(input){
    const v=input||{};
    if(!str(v.name,TEXT.name))return fail("A candidate needs a name.");
    return commit(L=>{
      const c=normalize(Object.assign({},v,{status:"NOMINATED",rigId:""}));
      c.code=nextCode(L);
      c.history=[logEntry("CREATED","Nominated"+(c.referrer?" by "+c.referrer:"")+".")];
      L[KEY].push(c);return {ok:true,value:c};
    });
  }
  function update(id,input){
    const prev=candidate(id);if(!prev)return fail("Candidate not found.");
    const v=Object.assign({},input||{});["status","rigId","code","history","checked","checkedHow","checkedAt"].forEach(k=>delete v[k]);
    if(v.name!==undefined&&!str(v.name,TEXT.name))return fail("A candidate needs a name.");
    return commit(L=>{
      const i=L[KEY].findIndex(x=>x.id===id),cur=L[KEY][i],next=normalize(v,cur);
      const was=Object.assign({},cur,{situation:situationOf(cur),has:hasOf(cur)});
      const changed=Object.keys(FIELD_LABEL).filter(k=>JSON.stringify(was[k])!==JSON.stringify(next[k]));
      if(!changed.length)return {ok:true,value:cur};
      /* The journal names the fields, never their old or new values, so private details are not copied into it. */
      next.history=cur.history.concat(logEntry("EDITED","Edited: "+changed.map(k=>FIELD_LABEL[k]).join(", ")+"."));
      L[KEY][i]=next;return {ok:true,value:next};
    });
  }
  /* Manual only. Declining or withdrawing frees the rig, so an inactive record never blocks it. */
  function setStatus(id,status,note){
    const prev=candidate(id);if(!prev)return fail("Candidate not found.");
    if(!STATUS_LABEL[status])return fail("Unknown status.");
    if(prev.status===status)return {ok:true,value:prev};
    const handed=rigOf(prev.rigId)?.status==="DELIVERED";
    const assigned=rigOf(prev.rigId);
    if(["RIG_RESERVED","READY_DELIVERY"].includes(status)&&!assigned)return fail("Assign a rig first.");
    if(status==="READY_DELIVERY"&&!G().rigModel(assigned).canDeliver)return fail("Finish the rig and mark it ready for delivery first.");
    if(status==="DELIVERED"&&!handed)return fail("Record delivery in Rigs first, then confirm it here.");
    if(handed&&status!=="DELIVERED")return fail("This rig has been delivered. Confirm delivery in the candidate profile.");
    if(HOLDS.has(status)&&prev.rigId){const other=holder(prev.rigId,id);if(other)return fail((rigOf(prev.rigId)||{}).name+" already goes to "+other.code+". Release it there first.")}
    return commit(L=>{
      const c=L[KEY].find(x=>x.id===id),from=c.status;
      c.status=status;c.updatedAt=now();
      c.history=c.history.concat(logEntry("STATUS",STATUS_LABEL[from]+" → "+STATUS_LABEL[status]+(str(note,300)?": "+str(note,300):"")+"."));
      if((status==="DECLINED"||status==="WITHDRAWN")&&c.rigId){const r=rigOf(c.rigId);c.history.push({...logEntry("RIG",(r?r.name:"Rig")+" released."),releasedId:c.rigId});c.rigId=""}
      return {ok:true,value:c};
    });
  }
  /* Who holds a rig: any other candidate that still has it and is not declined or withdrawn. */
  function holder(rigId,exceptId){return list().find(c=>c.id!==exceptId&&c.rigId===rigId&&HOLDS.has(c.status))||null}
  function forRig(rigId){return holder(rigId,null)}
  function assignRig(id,rigId){
    const c=candidate(id);if(!c)return fail("Candidate not found.");
    if(!rigId)return releaseRig(id);
    if(c.status==="DECLINED"||c.status==="WITHDRAWN")return fail("Reopen this candidate before assigning a rig.");
    if(c.status==="DELIVERED"||rigOf(c.rigId)?.status==="DELIVERED")return fail("This computer has been delivered. Its assignment is final.");
    const r=rigOf(rigId);if(!r)return fail("Rig not found.");
    if(c.rigId===rigId)return {ok:true,value:c};
    if(c.rigId&&["RIG_RESERVED","READY_DELIVERY"].includes(c.status))return fail("Change the candidate status to Approved before switching rigs.");
    const other=holder(rigId,id);if(other)return fail(r.name+" already goes to "+other.code+". Release it there first.","TAKEN");
    if(r.status==="DELIVERED")return fail(r.name+" is already delivered.");
    return commit(L=>{
      const x=L[KEY].find(y=>y.id===id),old=x.rigId&&rigOf(x.rigId);
      x.history=x.history.concat({...logEntry("RIG",(old?old.name+" released, ":"")+r.name+" assigned."),rigId,releasedId:x.rigId});
      x.rigId=rigId;x.updatedAt=now();return {ok:true,value:x};
    });
  }
  function releaseRig(id){
    const c=candidate(id);if(!c)return fail("Candidate not found.");
    if(!c.rigId)return {ok:true,value:c};
    if(c.status==="DELIVERED"||rigOf(c.rigId)?.status==="DELIVERED")return fail("This computer has been delivered. Its assignment is final.");
    if(["RIG_RESERVED","READY_DELIVERY"].includes(c.status))return fail("Change the candidate status to Approved before releasing this rig.");
    return commit(L=>{const x=L[KEY].find(y=>y.id===id),r=rigOf(x.rigId);x.history=x.history.concat({...logEntry("RIG",(r?r.name:"Rig")+" released."),releasedId:x.rigId});x.rigId="";x.updatedAt=now();return {ok:true,value:x}});
  }
  /* Whether the referrer's story has been checked, how and when. Shown before any approval; never decides anything. */
  function setChecked(id,input){
    const c=candidate(id);if(!c)return fail("Candidate not found.");
    const v=input||{},yes=v.checked===true||v.checked==="YES"||v.checked==="true";
    const how=yes?str(v.how,TEXT.checkedHow):"",at=yes?dateOrEmpty(v.date)||today():"";
    if(!!c.checked===yes&&(c.checkedHow||"")===how&&(c.checkedAt||"")===at)return {ok:true,value:c};
    return commit(L=>{const x=L[KEY].find(y=>y.id===id);const was=!!x.checked;x.checked=yes;x.checkedHow=how;x.checkedAt=at;x.updatedAt=now();
      x.history=x.history.concat(logEntry("CHECKED",yes?(was?"Check details updated.":"Story checked."):"Marked as not checked."));return {ok:true,value:x}});
  }
  /* The candidate's own peripherals against their rig: slots that could be marked Not needed, and slots that already hold a part. */
  function peripheralPlan(c){
    const g=G(),r=c&&rigOf(c.rigId),has=hasOf(c);if(!g||!r||!has.length||r.status==="DELIVERED")return null;
    const m=g.rigModel(r),offer=[],busy=[];
    has.forEach(k=>{const s=m.slots.find(x=>x.k===k);if(!s||s.mode==="OFF")return;(s.items.length?busy:offer).push({k,l:s.l})});
    return offer.length||busy.length?{rigId:r.id,rigName:r.name,offer,busy}:null;
  }
  /* Owner-pressed only: marks the rig slots for peripherals the candidate already owns as Not needed. Never moves a part. */
  function applyPeripherals(id){
    const c=candidate(id),plan=peripheralPlan(c),g=G();if(!plan||!plan.offer.length)return fail("Nothing to change on the rig.");
    const r=g.rig(plan.rigId),modes=Object.assign({},r.modes);plan.offer.forEach(x=>{modes[x.k]="OFF"});
    const res=g.updateRig(r.id,{modes});if(!res||!res.ok)return res||fail("Not saved.");
    commit(L=>{const x=L[KEY].find(y=>y.id===id);x.history=x.history.concat(logEntry("RIG",r.name+": "+plan.offer.map(o=>o.l.toLowerCase()).join(", ")+" marked not needed (they have their own)."));x.updatedAt=now();return {ok:true,value:x}});
    return {ok:true,value:plan.offer.length};
  }
  function addNote(id,text){
    const t=str(text,1000);if(!t)return fail("Write the note first.");
    if(!candidate(id))return fail("Candidate not found.");
    return commit(L=>{const x=L[KEY].find(y=>y.id===id);x.history=x.history.concat(logEntry("NOTE",t));x.updatedAt=now();return {ok:true,value:x}});
  }
  /* Removes everything that identifies the person and keeps the code, status, rig and dates, so counts stay right. */
  function anonymize(id){
    const c=candidate(id);if(!c)return fail("Candidate not found.");
    if(c.anonymizedAt)return {ok:true,value:c};
    return commit(L=>{
      const x=L[KEY].find(y=>y.id===id);
      x.name="Anonymized "+x.code;PERSONAL.forEach(k=>{x[k]=k==="age"?null:""});delete x.reason;delete x.family;
      x.history=x.history.map(h=>h.kind==="NOTE"?Object.assign({},h,{text:"(note removed)"}):h.kind==="CREATED"?Object.assign({},h,{text:"Nominated."}):h.kind==="STATUS"?Object.assign({},h,{text:h.text.replace(/:\s[\s\S]*\.$/,".")}):h)
        .concat(logEntry("ANONYMIZED","Personal details removed."));
      x.anonymizedAt=now();x.updatedAt=now();return {ok:true,value:x};
    });
  }
  /* Permanent removal from the ledger. Backups made before stay as they were. */
  function remove(id){
    if(!candidate(id))return fail("Candidate not found.");
    return commit(L=>{L[KEY]=L[KEY].filter(x=>x.id!==id);return {ok:true}});
  }

  const archived=c=>ARCHIVED.has(c.status);
  /* Aggregate numbers only. Safe for anything public: no names, places, ages or dates. */
  function stats(){
    const all=list(),by=s=>all.filter(c=>c.status===s).length;
    return {total:all.length,active:all.filter(c=>!archived(c)).length,awaiting:by("NOMINATED")+by("UNDER_REVIEW"),approved:by("APPROVED"),reserved:all.filter(c=>c.rigId&&!archived(c)).length,ready:all.filter(c=>c.status==="READY_DELIVERY"&&rigOf(c.rigId)&&G().rigModel(rigOf(c.rigId)).canDeliver).length,delivered:by("DELIVERED"),declined:by("DECLINED"),withdrawn:by("WITHDRAWN"),archived:all.filter(archived).length};
  }
  function search(q,opts){
    const o=opts||{},fold=s=>String(s||"").toLowerCase().replace(/đ/g,"dj").normalize("NFD").replace(/[̀-ͯ]/g,""),t=fold(String(q||"").trim());
    return list().filter(c=>(o.archive?archived(c):!archived(c))&&(!o.status||c.status===o.status)
      &&(!t||fold([c.code,c.name,c.location,c.referrer,c.education,c.needs,c.equipment].join(" ")).includes(t)))
      .sort((a,b)=>STATUSES.findIndex(x=>x[0]===a.status)-STATUSES.findIndex(x=>x[0]===b.status)||String(a.nominatedAt).localeCompare(String(b.nominatedAt))||String(a.code).localeCompare(String(b.code)));
  }
  /* Every journal entry of every candidate, newest first. */
  function journal(limit){
    const out=[];list().forEach(c=>(c.history||[]).forEach(h=>out.push(Object.assign({candidateId:c.id,code:c.code,name:c.name},h))));
    return out.sort((a,b)=>String(b.at).localeCompare(String(a.at))).slice(0,limit||200);
  }
  /* What the candidate's rig looks like now: read only, straight from the GOODWILL rig model. */
  function rigInfo(c){
    const g=G(),r=c&&rigOf(c.rigId);if(!r||!g)return null;
    const m=g.rigModel(r),req=m.required.length,have=m.required.filter(s=>s.satisfied).length,tested=m.required.filter(s=>s.satisfied&&s.stage==="tested").length;
    const parts=m.allocs.filter(x=>x.st.stage!=="blocked").map(x=>({slot:x.a.slot,l:g.SLOT[x.a.slot]?g.SLOT[x.a.slot].l:x.a.slot,label:g.label(x.d),ram:x.d.category==="RAM"?g.ramLabel(x.d):"",qty:x.a.qty}));
    return {rig:r,status:r.status,statusLabel:g.RIG_STATUS_LABEL[r.status],required:req,assigned:have,tested,missing:m.missing.map(s=>s.l),canDeliver:!!m.canDeliver,parts};
  }
  /* Rigs a candidate can take: not delivered and not held by someone else. */
  function freeRigs(exceptId){const g=G();if(!g)return [];return g.rigs().filter(r=>r.status!=="DELIVERED"&&!holder(r.id,exceptId))}

  function normalizeLedger(L){if(L&&typeof L==="object"){if(!Array.isArray(L[KEY]))L[KEY]=[];L[KEY]=L[KEY].filter(x=>x&&typeof x==="object"&&x.id)}return L}

  const api=Object.freeze({KEY,STATUSES,STATUS_LABEL,DELIVERY,DELIVERY_LABEL,ARCHIVED,FIELD_LABEL,PERIPHERALS,PERIPHERAL_LABEL,
    situationOf,hasOf,setChecked,peripheralPlan,applyPeripherals,list,candidate,create,update,setStatus,assignRig,releaseRig,addNote,anonymize,remove,holder,forRig,freeRigs,rigInfo,stats,search,journal,archived,normalizeLedger});
  root.PN_GOODWILL_CANDIDATES=api;if(typeof window!=="undefined"&&window!==root)window.PN_GOODWILL_CANDIDATES=api;
})();

"use strict";
(function installGoodwillModel(){
  const root=globalThis;
  if(root.PN_GOODWILL)return;
  const KEYS=["goodwillCampaigns","goodwillDonors","goodwillDonations","goodwillRigs","goodwillCandidates"];
  const CATEGORIES=[["CPU","CPU"],["MOBO","Motherboard"],["RAM","RAM"],["GPU","GPU"],["PSU","PSU"],["COOLER","CPU cooler"],["SSD","SSD"],["HDD","HDD"],["CASE","Case"],["FAN","Case fan"],["MONITOR","Monitor"],["KEYBOARD","Keyboard"],["MOUSE","Mouse"],["HEADPHONES","Headphones"],["MOUSEPAD","Mousepad"],["GAMEPAD","Gamepad / controller"],["WEBCAM","Webcam"],["SPEAKERS","Speakers"],["ACCESSORY","Other accessory"],["SATA_CABLE","SATA cable"],["DISPLAY_CABLE","Display cable"],["POWER_CABLE","Power cable"],["OTHER","Other"]];
  const CAT_LABEL=Object.fromEntries(CATEGORIES);
  const STATUSES=[["POTENTIAL","Potential"],["PLEDGED","Pledged"],["ARRANGED","Arranged"],["IN_TRANSIT","In transit"],["RECEIVED","Received"],["DEFERRED","Deferred"],["DECLINED","Declined"]];
  const STATUS_LABEL=Object.fromEntries(STATUSES);
  const TESTS=[["NOT_TESTED","Not tested"],["PENDING","Testing pending"],["PASSED","Passed"],["FAILED","Failed"],["REPAIR","Repair required"]];
  const TEST_LABEL=Object.fromEntries(TESTS);
  const REPAIRS=[["NONE","No repair"],["NEEDED","Repair needed"],["IN_REPAIR","In repair"],["REPAIRED","Repaired, retest"],["BEYOND","Beyond repair"]];
  const REPAIR_LABEL=Object.fromEntries(REPAIRS);
  const CONDITIONS=[["UNKNOWN","Unknown"],["NEW","New / boxed"],["LIKE_NEW","Like new"],["GOOD","Good"],["WORN","Worn"],["PARTIAL","Partly working"],["FAULTY","Faulty"]];
  const CONDITION_LABEL=Object.fromEntries(CONDITIONS);
  const METHODS=[["UNKNOWN","Not arranged"],["OWNED","Already here"],["LOCAL_PICKUP","Local collection"],["HAND_DELIVERY","Brought by donor"],["COURIER_DONOR","Courier, donor pays"],["COURIER","Courier"],["INTERMEDIARY","Through a helper"]];
  const METHOD_LABEL=Object.fromEntries(METHODS);
  const ROLES=[["DONOR","Donor"],["ASSEMBLY","Assembly"],["REPAIR","Repairs"],["LOGISTICS","Transport"],["POSTAGE","Postage"],["RECRUITER","Found donors"],["VOLUNTEER","Other help"]];
  const ROLE_LABEL=Object.fromEntries(ROLES);
  const RIG_STATUSES=[["PLANNED","Planned"],["COLLECTING","Collecting components"],["READY_ASSEMBLY","Ready for assembly"],["ASSEMBLED","Assembled"],["TESTING","Testing"],["READY_DELIVERY","Ready for delivery"],["DELIVERED","Delivered"]];
  const RIG_STATUS_LABEL=Object.fromEntries(RIG_STATUSES),RIG_ORDER=RIG_STATUSES.map(x=>x[0]);
  const CAMPAIGN_STATUSES=[["ACTIVE","Active"],["COMPLETED","Completed"]];
  const SLOTS=[
    {k:"CPU",l:"CPU",cats:["CPU"],mode:"REQUIRED"},
    {k:"MOBO",l:"Motherboard",cats:["MOBO"],mode:"REQUIRED"},
    {k:"GPU",l:"GPU",cats:["GPU"],mode:"AUTO"},
    {k:"RAM",l:"RAM",cats:["RAM"],mode:"REQUIRED",ram:true},
    {k:"DRIVE",l:"System drive",cats:["SSD","HDD"],mode:"REQUIRED"},
    {k:"HDD",l:"Second drive",cats:["HDD","SSD"],mode:"OPTIONAL"},
    {k:"PSU",l:"PSU",cats:["PSU"],mode:"REQUIRED"},
    {k:"COOLER",l:"CPU cooler",cats:["COOLER"],mode:"REQUIRED"},
    {k:"CASE",l:"Case",cats:["CASE"],mode:"REQUIRED"},
    {k:"MONITOR",l:"Monitor",cats:["MONITOR"],mode:"REQUIRED"},
    {k:"KEYBOARD",l:"Keyboard",cats:["KEYBOARD"],mode:"REQUIRED"},
    {k:"MOUSE",l:"Mouse",cats:["MOUSE"],mode:"REQUIRED"},
    {k:"DISPLAY_CABLE",l:"Display cable",cats:["DISPLAY_CABLE"],mode:"REQUIRED"},
    {k:"POWER_CABLE",l:"Power cables",cats:["POWER_CABLE"],mode:"REQUIRED"},
    {k:"FAN",l:"Case fans",cats:["FAN"],mode:"OPTIONAL",multi:true},
    {k:"HEADPHONES",l:"Headphones",cats:["HEADPHONES"],mode:"OPTIONAL"},
    {k:"MOUSEPAD",l:"Mousepad",cats:["MOUSEPAD"],mode:"OPTIONAL"},
    {k:"GAMEPAD",l:"Gamepad / controller",cats:["GAMEPAD"],mode:"OPTIONAL"},
    {k:"WEBCAM",l:"Webcam",cats:["WEBCAM"],mode:"OPTIONAL"},
    {k:"SPEAKERS",l:"Speakers",cats:["SPEAKERS"],mode:"OPTIONAL"},
    {k:"ACCESSORY",l:"Other accessories",cats:["ACCESSORY"],mode:"OPTIONAL",multi:true},
    {k:"SATA_CABLE",l:"SATA cables",cats:["SATA_CABLE"],mode:"OPTIONAL",multi:true},
    {k:"OTHER",l:"Other",cats:["OTHER"],mode:"OPTIONAL",multi:true}
  ];
  const SLOT=Object.fromEntries(SLOTS.map(s=>[s.k,s]));
  const ASSEMBLY=[["board","Motherboard fitted in the case"],["cpu","CPU and cooler mounted"],["ram","RAM installed"],["drives","Drives installed and connected"],["psu","PSU installed and cabled"],["gpu","GPU installed"],["fans","Fans connected"],["front","Front panel connectors"]];
  const TESTLIST=[["inspect","Physical inspection"],["clean","Cleaning"],["paste","Fresh thermal paste"],["post","Successful POST"],["cpu","CPU detected"],["ram","Correct RAM detected"],["memtest","Memory stability test"],["cpustress","CPU stability test"],["gpustress","GPU stability test"],["smart","Storage SMART health"],["temps","Temperatures checked"],["usb","USB ports"],["audio","Audio"],["network","Network"],["os","Operating system installed"],["monitor","Monitor"],["input","Keyboard and mouse"],["cables","Final cable management"],["final","Final functional inspection"]];
  const CHECK_STATES=["PASS","FAIL","NA"];
  const ALLOCATABLE=new Set(["PLEDGED","ARRANGED","IN_TRANSIT","RECEIVED"]);
  const INCOMING=new Set(["PLEDGED","ARRANGED","IN_TRANSIT"]);
  const STAGE_RANK={blocked:0,pledged:1,received:2,tested:3};

  const now=()=>new Date().toISOString();
  const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const uid=p=>p+"-"+(root.crypto&&root.crypto.randomUUID?root.crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
  const str=(v,n)=>String(v==null?"":v).trim().slice(0,n||200);
  const pick=(v,list,def)=>list.some(x=>x[0]===v)?v:def;
  const intOrNull=v=>{if(v===""||v==null)return null;const n=Math.floor(Number(v));return Number.isFinite(n)&&n>0?n:null};
  const numOrNull=v=>{if(v===""||v==null)return null;const n=Number(v);return Number.isFinite(n)&&n>0?Math.round(n*100)/100:null};
  const dateOrEmpty=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||""))?String(v):"";
  const clone=v=>JSON.parse(JSON.stringify(v));
  const fail=reason=>({ok:false,reason});
  const roman=n=>{let s="",x=Math.max(1,Math.floor(n));[[1000,"M"],[900,"CM"],[500,"D"],[400,"CD"],[100,"C"],[90,"XC"],[50,"L"],[40,"XL"],[10,"X"],[9,"IX"],[5,"V"],[4,"IV"],[1,"I"]].forEach(([v,r])=>{while(x>=v){s+=r;x-=v}});return s};

  function hasStore(){return typeof Store!=="undefined"&&Store&&typeof Store.load==="function"}
  function ledger(){const L=hasStore()?Store.load():{};KEYS.forEach(k=>{if(!Array.isArray(L[k]))L[k]=[]});return L}
  const campaigns=()=>ledger().goodwillCampaigns,donors=()=>ledger().goodwillDonors,donations=()=>ledger().goodwillDonations,rigs=()=>ledger().goodwillRigs;
  const byId=(list,id)=>list.find(x=>x&&x.id===id)||null;
  /* Per-render cache: a render asks for the same rig and campaign models many times. Only active inside withCache(), and cleared by any save. */
  let memo=null;
  function withCache(fn){if(memo)return fn();memo=new Map();try{return fn()}finally{memo=null}}
  function cached(key,fn){if(!memo)return fn();if(memo.has(key))return memo.get(key);const v=fn();memo.set(key,v);return v}
  const donorIndex=()=>cached("donorIndex",()=>new Map(donors().filter(Boolean).map(d=>[d.id,d])));
  const campaign=id=>byId(campaigns(),id),donor=id=>memo?(donorIndex().get(id)||null):byId(donors(),id),donation=id=>byId(donations(),id),rig=id=>byId(rigs(),id);
  // History is private. Keep structured changes and allocation IDs, never copies of freeform notes.
  function journalDonations(L,previous){
    const old=new Map(previous.map(x=>[x.id,x]));
    const fields=["campaignId","donorId","helperIds","category","manufacturer","model","specs","qty","qtyNote","ramSticks","ramStickGb","ramTotalGb","ramType","condition","conditionNote","status","receivedQty","test","repair","method","dispatchDate","dispatchedDate","collectionDate","receivedDate","notes","allocations","splitFrom"];
    const values=new Set(["category","qty","ramSticks","ramStickGb","ramType","status","test","repair","method","condition","receivedQty","collectionDate","receivedDate","dispatchDate","dispatchedDate","donorId","helperIds","allocations","splitFrom"]);
    for(const d of L.goodwillDonations){
      const prev=old.get(d.id);old.delete(d.id);
      const changes=fields.filter(k=>JSON.stringify(prev?.[k])!==JSON.stringify(d[k]));
      if(prev&&!changes.length)continue;
      const deltas=changes.map(k=>values.has(k)?{k,from:prev?.[k],to:clone(d[k]??null)}:{k});
      d.history=(prev?.history||[]).concat({at:now(),kind:prev?"Updated":d.splitFrom?"Split":"Added",changes:deltas});
    }
    for(const d of old.values()){
      const c=byId(L.goodwillCampaigns,d.campaignId);
      if(c){c.removedParts=(c.removedParts||[]).concat({id:d.id,category:d.category,history:(d.history||[]).concat({at:now(),kind:"Removed",changes:[]})});c.updatedAt=now()}
    }
  }
  let lastError="";
  function commit(fn){
    if(memo)memo.clear();
    if(hasStore()&&Store._writeLocked)return fail("The ledger is locked, so nothing can be saved.");
    const L=ledger(),before=KEYS.map(k=>JSON.stringify(L[k]));
    let result;
    try{result=fn(L);if(result?.ok!==false){const ds=JSON.parse(before[KEYS.indexOf("goodwillDonations")]);journalRigs(L,ds,JSON.parse(before[KEYS.indexOf("goodwillRigs")]));journalDonations(L,ds)}}catch(e){KEYS.forEach((k,i)=>{L[k]=JSON.parse(before[i])});return fail(String(e&&e.message||e))}
    if(result&&result.ok===false){KEYS.forEach((k,i)=>{L[k]=JSON.parse(before[i])});return result}
    if(KEYS.every((k,i)=>JSON.stringify(L[k])===before[i]))return result&&result.ok!==undefined?result:{ok:true,value:result};
    if(hasStore()&&!Store.persist()){KEYS.forEach((k,i)=>{L[k]=JSON.parse(before[i])});lastError=Store.error&&Store.error.message||"Not saved.";return fail(lastError)}
    return result&&result.ok!==undefined?result:{ok:true,value:result};
  }

  function normCampaign(c,prev){
    const p=prev||{},x=c||{};
    const goalPrimary=intOrNull(x.goalPrimary!==undefined?x.goalPrimary:p.goalPrimary)||3;
    const goalStretch=Math.max(goalPrimary,intOrNull(x.goalStretch!==undefined?x.goalStretch:p.goalStretch)||goalPrimary);
    const links=(Array.isArray(x.links)?x.links:Array.isArray(p.links)?p.links:[]).map(l=>({label:str(l&&l.label,80),url:str(l&&l.url,400)})).filter(l=>/^https:\/\//i.test(l.url)).slice(0,8);
    return {removedParts:p.removedParts,id:p.id||x.id||uid("gwc"),name:str(x.name!==undefined?x.name:p.name,120)||"Goodwill campaign",startedAt:dateOrEmpty(x.startedAt!==undefined?x.startedAt:p.startedAt)||today(),goalPrimary,goalStretch,status:pick(x.status!==undefined?x.status:p.status,CAMPAIGN_STATUSES,"ACTIVE"),links,notes:str(x.notes!==undefined?x.notes:p.notes,2000),seedKey:p.seedKey||x.seedKey||undefined,createdAt:p.createdAt||now(),updatedAt:now()};
  }
  function normDonor(d,prev){
    const p=prev||{},x=d||{},g=k=>x[k]!==undefined?x[k]:p[k];
    const roles=(Array.isArray(g("roles"))?g("roles"):["DONOR"]).filter(r=>ROLE_LABEL[r]);
    const campaignIds=[...new Set((Array.isArray(g("campaignIds"))?g("campaignIds"):[]).map(v=>str(v,80)).filter(Boolean))];
    return {id:p.id||x.id||uid("gwd"),name:str(g("name"),120),anonymous:!!g("anonymous"),roles:roles.length?[...new Set(roles)]:["DONOR"],campaignIds,credit:str(g("credit"),240),notes:str(g("notes"),2000),seedKey:p.seedKey||x.seedKey||undefined,createdAt:p.createdAt||now(),updatedAt:now()};
  }
  function normDonation(d,prev){
    const p=prev||{},x=d||{},g=k=>x[k]!==undefined?x[k]:p[k];
    const category=pick(g("category"),CATEGORIES,"OTHER"),ram=category==="RAM";
    const out={history:p.history,id:p.id||x.id||uid("gwi"),campaignId:str(g("campaignId"),80),donorId:str(g("donorId"),80),helperIds:(Array.isArray(g("helperIds"))?g("helperIds"):[]).map(v=>str(v,80)).filter(Boolean),
      category,manufacturer:str(g("manufacturer"),80),model:str(g("model"),160),specs:str(g("specs"),400),
      qty:ram?intOrNull(g("ramSticks")):intOrNull(g("qty")),qtyNote:str(g("qtyNote"),120),
      ramSticks:ram?intOrNull(g("ramSticks")):null,ramStickGb:ram?numOrNull(g("ramStickGb")):null,ramTotalGb:ram?numOrNull(g("ramTotalGb")):null,ramType:ram?str(g("ramType"),12).toUpperCase():"",
      condition:pick(g("condition"),CONDITIONS,"UNKNOWN"),conditionNote:str(g("conditionNote"),300),
      status:pick(g("status"),STATUSES,"PLEDGED"),receivedQty:Math.max(0,Math.floor(Number(g("receivedQty"))||0)),
      test:pick(g("test"),TESTS,"NOT_TESTED"),repair:pick(g("repair"),REPAIRS,"NONE"),
      method:pick(g("method"),METHODS,"UNKNOWN"),dispatchDate:dateOrEmpty(g("dispatchDate")),dispatchedDate:dateOrEmpty(g("dispatchedDate")),collectionDate:dateOrEmpty(g("collectionDate")),receivedDate:dateOrEmpty(g("receivedDate")),
      notes:str(g("notes"),2000),allocations:(Array.isArray(p.allocations)?p.allocations:Array.isArray(x.allocations)?x.allocations:[]).map(a=>({id:a.id||uid("gwa"),rigId:str(a.rigId,80),slot:SLOT[a.slot]?a.slot:"OTHER",qty:Math.max(1,Math.floor(Number(a.qty)||1)),at:a.at||now()})),
      seedKey:p.seedKey||x.seedKey||undefined,splitFrom:p.splitFrom||x.splitFrom||undefined,preArrivalStatus:INCOMING.has(g("preArrivalStatus"))?g("preArrivalStatus"):undefined,createdAt:p.createdAt||now(),updatedAt:now()};
    if(ram&&out.ramSticks&&out.ramStickGb)out.ramTotalGb=Math.round(out.ramSticks*out.ramStickGb*100)/100;
    const u=units(out);
    if(u!=null&&out.receivedQty>u)out.receivedQty=u;
    if(out.status==="RECEIVED"&&!out.receivedQty)out.receivedQty=u==null?1:u;
    if(out.status!=="RECEIVED"&&out.status!=="DECLINED"&&u!=null&&out.receivedQty>=u&&u>0)out.status="RECEIVED";
    if(!out.receivedDate&&out.status==="RECEIVED"&&prev&&prev.status!=="RECEIVED")out.receivedDate=today();
    return out;
  }
  function normRig(r,prev){
    const p=prev||{},x=r||{},g=k=>x[k]!==undefined?x[k]:p[k];
    const modes={};const srcModes=g("modes")||{};SLOTS.forEach(s=>{const m=srcModes[s.k];if(["REQUIRED","OPTIONAL","OFF"].includes(m)||(s.k==="GPU"&&m==="AUTO"))modes[s.k]=m});
    const checks=list=>{const src=g(list)||{},out={};(list==="assembly"?ASSEMBLY:TESTLIST).forEach(([k])=>{const v=src[k];if(v&&CHECK_STATES.includes(v.s))out[k]={s:v.s,at:v.at||now()}});return out};
    const photos=(Array.isArray(g("photos"))?g("photos"):[]).map(ph=>({id:ph.id||uid("gwp"),label:str(ph.label,120),url:str(ph.url,500),consent:!!ph.consent})).filter(ph=>/^https:\/\//i.test(ph.url)).slice(0,24);
    return {id:p.id||x.id||uid("gwr"),campaignId:str(g("campaignId"),80),name:str(g("name"),80)||"GOODWILL",number:intOrNull(g("number"))||null,status:pick(g("status"),RIG_STATUSES,"PLANNED"),
      igpu:["AUTO","YES","NO"].includes(g("igpu"))?g("igpu"):"AUTO",ramTargetGb:numOrNull(g("ramTargetGb"))||8,modes,assembly:checks("assembly"),tests:checks("tests"),
      notes:str(g("notes"),3000),privateNote:str(g("privateNote"),2000),photos,service:p.service||{},events:p.events||[],
      assembledAt:dateOrEmpty(g("assembledAt")),testedAt:dateOrEmpty(g("testedAt")),deliveredAt:dateOrEmpty(g("deliveredAt")),
      snapshot:p.snapshot||null,seedKey:p.seedKey||x.seedKey||undefined,createdAt:p.createdAt||now(),updatedAt:now()};
  }
  const strip=o=>{Object.keys(o).forEach(k=>{if(o[k]===undefined)delete o[k]});return o};

  function units(d){return d?(d.category==="RAM"?intOrNull(d.ramSticks):intOrNull(d.qty)):null}
  function cap(d){const u=units(d);return u!=null?u:(d&&d.category==="RAM"?0:1)}
  function allocated(d){return (d&&d.allocations||[]).reduce((n,a)=>n+(Number(a.qty)||0),0)}
  function free(d){return Math.max(0,cap(d)-allocated(d))}
  function received(d){if(!d)return 0;const u=units(d);if(d.status==="RECEIVED")return u==null?Math.max(1,d.receivedQty||1):Math.max(d.receivedQty||0,u);return u==null?Math.min(d.receivedQty||0,1):Math.min(d.receivedQty||0,u)}
  function brokenReason(d){
    if(d.condition==="FAULTY")return "faulty";
    if(d.test==="FAILED")return "failed its test";
    if(d.test==="REPAIR"||d.repair==="NEEDED"||d.repair==="IN_REPAIR")return "needs repair";
    if(d.repair==="BEYOND")return "beyond repair";
    return "";
  }
  function blockReason(d){
    if(!d)return "missing";
    if(!ALLOCATABLE.has(d.status))return d.status==="POTENTIAL"?"only a possible offer":d.status==="DEFERRED"?"offer deferred":"declined";
    return brokenReason(d);
  }
  const allocatable=d=>!blockReason(d);
  function functional(d){return !!d&&d.condition!=="PARTIAL"&&d.test==="PASSED"&&!brokenReason(d)}
  function label(d){if(!d)return "Missing part";const name=[d.manufacturer,d.model].filter(Boolean).join(" ")||CAT_LABEL[d.category];return name}
  function ramLabel(d){
    if(!d||d.category!=="RAM")return "";
    if(d.ramSticks&&d.ramStickGb)return d.ramSticks+"×"+d.ramStickGb+"GB"+(d.ramType?" "+d.ramType:"");
    return (d.ramTotalGb?d.ramTotalGb+"GB":"?GB")+(d.ramType?" "+d.ramType:"")+", stick layout unknown";
  }
  function stickGb(d){return d&&d.category==="RAM"&&d.ramSticks&&d.ramStickGb?d.ramStickGb:null}

  function hereQty(d,a){
    const list=(d.allocations||[]).slice().sort((x,y)=>String(x.at).localeCompare(String(y.at))||String(x.id).localeCompare(String(y.id)));
    let before=0;for(const x of list){if(x.id===a.id)break;before+=Number(x.qty)||0}
    return Math.max(0,Math.min(a.qty,received(d)-before));
  }
  function allocationStage(d,a){
    if(!allocatable(d))return {stage:"blocked",why:blockReason(d)};
    const here=hereQty(d,a)>=a.qty;
    if(!here)return {stage:"pledged",why:STATUS_LABEL[d.status].toLowerCase()};
    if(functional(d))return {stage:"tested",why:d.condition==="PARTIAL"?"works with a fault":"tested"};
    return {stage:"received",why:TEST_LABEL[d.test].toLowerCase()};
  }
  function rigAllocations(r){
    const out=[];donations().forEach(d=>(d.allocations||[]).forEach(a=>{if(a.rigId===r.id)out.push({d,a,st:allocationStage(d,a)})}));
    return out.sort((x,y)=>String(x.a.at).localeCompare(String(y.a.at)));
  }

  const N=s=>String(s||"").toUpperCase().replace(/[^A-Z0-9]+/g," ").trim();
  function cpuInfo(d){
    if(!d)return null;const t=N(label(d)+" "+d.specs);let m;
    if((m=t.match(/\bI[3579] ?(\d{4,5})([A-Z]*)\b/))){const num=m[1],gen=num.length===5?Number(num.slice(0,2)):Number(num[0]),suf=m[2]||"";
      const socket=gen===2||gen===3?"LGA1155":gen===4||gen===5?"LGA1150":gen===6||gen===7?"LGA1151":gen===8||gen===9?"LGA1151-2":gen===10||gen===11?"LGA1200":gen>=12&&gen<=14?"LGA1700":null;
      return {socket,gen,vendor:"INTEL",igpu:/F/.test(suf)?false:true,name:label(d)}}
    if((m=t.match(/\b(?:PENTIUM|CELERON) ?G ?(\d{4})/))){const gen=Number(m[1][0]);return {socket:gen===4?"LGA1150":gen===5?"LGA1151":gen===6?"LGA1200":gen>=7?null:"LGA1155",vendor:"INTEL",igpu:true,name:label(d)}}
    if((m=t.match(/\bE3 ?12(\d)(\d) ?V ?(\d)/))){const v=Number(m[3]);return {socket:v<=2?"LGA1155":v<=4?"LGA1150":"LGA1151",vendor:"INTEL",igpu:m[2]==="5",name:label(d)}}
    if(/\bQ ?\d{4}\b|\bCORE 2\b|\bE\d{4}\b/.test(t)&&/INTEL|CORE|Q6600|Q8|Q9/.test(t))return {socket:"LGA775",vendor:"INTEL",igpu:false,name:label(d)};
    if((m=t.match(/\bRYZEN ?[3579] ?(?:PRO )?(\d)(\d{3})([A-Z]*)/))){const series=Number(m[1]),suf=m[3]||"";const am5=series>=7&&!/U|H|HS/.test(suf);
      return {socket:am5?"AM5":"AM4",series,vendor:"AMD",igpu:am5?!/F/.test(suf):/G/.test(suf),name:label(d)}}
    if(/\bATHLON (?:\d{3}GE|3000G|300GE|320GE|200GE)/.test(t))return {socket:"AM4",series:1,vendor:"AMD",igpu:true,name:label(d)};
    if(/\bFX ?\d{4}/.test(t))return {socket:"AM3+",vendor:"AMD",igpu:false,name:label(d)};
    return null;
  }
  function boardInfo(d){
    if(!d)return null;const t=N(label(d)+" "+d.specs),m=t.match(/\b(H110|B150|H170|Z170|Q150|Q170|B250|H270|Z270|Q270|H310|B360|B365|H370|Z370|Z390|H61|H67|P67|Z68|B75|H77|Z77|Q77|H81|B85|H87|Z87|H97|Z97|A320|B350|X370|B450|X470|A520|B550|X570|H410|B460|H470|Z490|H510|B560|Z590|G41|G31|P45)M?\b/);
    if(!m){
      const socket=(t.match(/\b(AM[45]|LGA ?(?:115[015]|1200|1700))\b/)||[])[1]?.replace(" ","");
      const platform=/\b(A620|B650|X670|X870|B850)[ME]?\b/.test(t)?"AM5":/\b([BH]6[167]0|Z690|B760|H770|Z790)M?\b/.test(t)?"LGA1700":socket;
      return platform||ramType(d)?{socket:platform,ddr:ramType(d)||(platform==="AM5"?"DDR5":platform==="AM4"?"DDR4":null),chipset:""}:null;
    }const c=m[1];
    const socket=/^(H110|B150|H170|Z170|Q150|Q170|B250|H270|Z270|Q270)$/.test(c)?"LGA1151":/^(H310|B360|B365|H370|Z370|Z390)$/.test(c)?"LGA1151-2":/^(H61|H67|P67|Z68|B75|H77|Z77|Q77)$/.test(c)?"LGA1155":/^(H81|B85|H87|Z87|H97|Z97)$/.test(c)?"LGA1150":/^(H410|B460|H470|Z490|H510|B560|Z590)$/.test(c)?"LGA1200":/^(G41|G31|P45)$/.test(c)?"LGA775":"AM4";
    const ddr=ramType(d)||(socket==="LGA775"?null:/^LGA115[05]$/.test(socket)?"DDR3":"DDR4");
    return {chipset:c,socket,ddr,series:c.slice(0,2),name:label(d)};
  }
  function ramType(d){if(!d)return null;if(d.ramType&&/DDR[2-5]/.test(d.ramType))return d.ramType.match(/DDR[2-5]/)[0];const m=N(label(d)+" "+d.specs).match(/\bDDR ?([2-5])\b/);return m?"DDR"+m[1]:null}
  function psuWatts(d){if(!d)return null;const m=N(label(d)+" "+d.specs).match(/\b(\d{3,4}) ?W\b/);return m?Number(m[1]):null}
  function gpuNeeds(d){
    const list=typeof HardwareCatalog!=="undefined"&&HardwareCatalog&&Array.isArray(HardwareCatalog.gpuPsuRequirements)?HardwareCatalog.gpuPsuRequirements:[];
    if(!d||!list.length)return null;const t=N(label(d)+" "+d.specs);let best=null;
    list.forEach(g=>{const core=N(g.model).replace(/ \d+GB$/,"");const vram=(String(g.model).match(/(\d+)GB/)||[])[1];if(!core||!(" "+t+" ").includes(" "+core+" "))return;if(vram&&!new RegExp("\\b"+vram+" ?GB\\b").test(t)&&list.some(o=>o!==g&&N(o.model).replace(/ \d+GB$/,"")===core))return;if(!best||core.length>N(best.model).length)best=g});
    return best?{min:Number(best.reference_minimum_psu_w)||null,connectors:best.power_connectors_reference||"",model:best.model}:null;
  }
  function coolerSocket(d){if(!d)return null;const t=N(label(d)+" "+d.specs);if(/\bWRAITH\b|\bAM4\b|\bAM5\b/.test(t))return "AMD";if(/\bINTEL\b|\bLGA ?115/.test(t))return "INTEL";return null}

  function modeOf(r,s,ctx){
    const m=r.modes&&r.modes[s.k];
    if(s.k==="GPU"&&(!m||m==="AUTO")){const ig=ctx.igpu;return ig===true?"OPTIONAL":"REQUIRED"}
    return m&&m!=="AUTO"?m:s.mode==="AUTO"?"REQUIRED":s.mode;
  }
  function igpuOf(r,allocs){
    if(r.igpu==="YES")return {value:true,source:"set by you"};
    if(r.igpu==="NO")return {value:false,source:"set by you"};
    const cpu=allocs.find(x=>x.a.slot==="CPU"),info=cpu&&cpuInfo(cpu.d);
    if(!cpu)return {value:null,source:"no CPU assigned"};
    if(!info||info.igpu==null)return {value:null,source:"unknown for "+label(cpu.d)};
    return {value:info.igpu,source:label(cpu.d)+(info.igpu?" has integrated graphics":" has no integrated graphics")};
  }
  function rigModel(r){return r&&r.id?cached("rig:"+r.id,()=>rigModelRaw(r)):rigModelRaw(r)}
  function rigModelRaw(r){
    const allocs=rigAllocations(r),ig=igpuOf(r,allocs),ctx={igpu:ig.value};
    const slots=SLOTS.map(s=>{
      const mode=modeOf(r,s,ctx),items=allocs.filter(x=>x.a.slot===s.k),valid=items.filter(x=>x.st.stage!=="blocked");
      let satisfied=false,gb=null,note="";
      if(s.ram){gb=0;let unknown=false;valid.forEach(x=>{const per=stickGb(x.d);if(per)gb+=per*x.a.qty;else unknown=true});satisfied=gb>=r.ramTargetGb;if(!satisfied)note=unknown?"capacity unknown":gb?gb+" of "+r.ramTargetGb+"GB":r.ramTargetGb+"GB needed"}
      else satisfied=valid.length>0;
      const stage=satisfied?valid.reduce((m,x)=>STAGE_RANK[x.st.stage]<STAGE_RANK[m]?x.st.stage:m,"tested"):null;
      return {k:s.k,l:s.l,cats:s.cats,mode,items,satisfied,stage,gb,note,multi:!!s.multi||!!s.ram};
    });
    const required=slots.filter(s=>s.mode==="REQUIRED");
    const missing=required.filter(s=>!s.satisfied);
    const pledged=required.filter(s=>s.satisfied&&s.stage==="pledged");
    const untested=required.filter(s=>s.satisfied&&s.stage!=="tested");
    const active=allocs.filter(x=>r.modes?.[x.a.slot]!=="OFF");
    const included=active.filter(x=>["received","tested"].includes(x.st.stage));
    const excluded=allocs.filter(x=>!included.includes(x));
    const partsHere=!!included.length&&!missing.length&&!pledged.length;
    const pendingTests=included.filter(x=>x.st.stage!=="tested");
    const partsTested=partsHere&&!untested.length&&!pendingTests.length;
    const has=k=>included.some(x=>x.a.slot===k);
    const essential=new Set(["inspect","post","cpu","ram","memtest","cpustress","temps","smart","os","final"]);
    if(has("GPU"))essential.add("gpustress");
    if(has("MONITOR"))essential.add("monitor");
    if(has("KEYBOARD")||has("MOUSE"))essential.add("input");
    const checks=(list,values,mandatory)=>list.map(([k,l])=>{
      const s=values?.[k]?.s||null,required=mandatory.has(k);
      return {k,l,s,required,done:s==="PASS"||(!required&&s==="NA")};
    });
    const testItems=checks(TESTLIST,r.tests,essential);
    const asmItems=checks(ASSEMBLY,r.assembly,new Set(["board","cpu","ram","drives","psu",...(has("GPU")?["gpu"]:[])]));
    const testsDone=testItems.every(x=>x.done),testsFailed=testItems.filter(x=>x.s==="FAIL").length;
    const asmDone=asmItems.every(x=>x.done),rank=RIG_ORDER.indexOf(r.status);
    const warnings=compat(r,slots,active.filter(x=>x.st.stage!=="pledged"||required.some(s=>s.k===x.a.slot)),ig),conflict=warnings.find(x=>x.level==="fail");
    const canAssemble=partsHere&&!conflict,assembled=rank>=RIG_ORDER.indexOf("ASSEMBLED")&&asmDone;
    const service=r.service||{},packing=[["computer","Computer"],...["MONITOR","KEYBOARD","MOUSE","POWER_CABLE","DISPLAY_CABLE"].filter(has).map(k=>[k,SLOT[k].l]),
      ...(service.wifi?[["wifi","Wi-Fi adapter"]]:[]),["os","OS ready"],["software","Required software"],["clean","Cleaned"],["wipe","Personal data cleared"],["packed","Safely packed"]]
      .map(([k,l])=>({k,l,done:service.pack?.[k]===true}));
    const unpacked=packing.filter(x=>!x.done);
    const tested=canAssemble&&assembled&&partsTested&&testsDone;
    const ready=tested&&!unpacked.length;
    const canDeliver=r.status==="READY_DELIVERY"&&ready;
    const assemblyBlock=conflict?.text||(missing.length?"Missing "+missing.map(s=>s.l).join(", ")+".":pledged.length?"Pledged but not received — "+pledged.map(s=>s.l).join(", ")+".":!included.length?"Assign the computer parts first.":"");
    const next=assemblyBlock||(!asmDone?"Assembly — "+asmItems.find(x=>!x.done).l+".":!assembled?"Mark the computer assembled.":!partsTested?"Test "+pendingTests.map(x=>label(x.d)).join(", ")+".":!testsDone?"Check "+(testItems.find(x=>x.s==="FAIL")||testItems.find(x=>!x.done)).l+".":unpacked.length?"Pack and verify — "+unpacked.map(x=>x.l).join(", ")+".":!canDeliver?"Set the stage to Ready for delivery.":"Confirm the handover.");
    return {rig:r,slots,required,missing,pledged,untested,partsHere,partsTested,testItems,asmItems,testsDone,testsFailed,asmDone,igpu:ig,warnings,allocs,
      included,excluded,packing,unpacked,tested,canAssemble,assemblyBlock,ready,canDeliver,next};
  }
  function compat(r,slots,allocs,ig){
    const out=[],one=k=>{const x=allocs.find(y=>y.a.slot===k&&y.st.stage!=="blocked");return x?x.d:null};
    const cpu=one("CPU"),mobo=one("MOBO"),gpu=one("GPU"),psu=one("PSU"),cooler=one("COOLER"),drive=one("DRIVE");
    const ci=cpuInfo(cpu),bi=boardInfo(mobo);
    if(cpu&&mobo){
      if(ci&&ci.socket&&bi&&bi.socket){if(ci.socket!==bi.socket)out.push({level:"fail",text:label(cpu)+" ("+ci.socket+") does not fit "+label(mobo)+" ("+bi.socket+")."});}
      else out.push({level:"info",text:"CPU and board socket not confirmed from the names given."});
      if(ci&&bi&&ci.socket===bi.socket){
        if(ci.vendor==="INTEL"&&ci.gen===7&&/^(H110|B150|H170|Z170|Q150|Q170)$/.test(bi.chipset))out.push({level:"warn",text:"A 7th-gen CPU needs a BIOS update on a "+bi.chipset+" board. Update it with a 6th-gen CPU first."});
        if(ci.vendor==="AMD"&&ci.series>=3&&/^(A320|B350|X370|B450|X470)$/.test(bi.chipset))out.push({level:"warn",text:"Ryzen "+ci.series+"000 on "+bi.chipset+" needs a recent BIOS. Check the board's BIOS version before you install it."});
        if(ci.vendor==="AMD"&&ci.series<=2&&/^(A520|B550)$/.test(bi.chipset))out.push({level:"fail",text:bi.chipset+" boards do not support Ryzen "+ci.series+"000 CPUs."});
      }
    }
    const rams=allocs.filter(x=>x.a.slot==="RAM"&&x.st.stage!=="blocked").map(x=>x.d);
    if(rams.length&&mobo){
      rams.forEach(d=>{const t=ramType(d);if(t&&bi&&bi.ddr&&t!==bi.ddr)out.push({level:"fail",text:label(d)+" is "+t+", but "+label(mobo)+" takes "+bi.ddr+"."});else if(!t||!bi||!bi.ddr)out.push({level:"info",text:"Memory type of "+label(d)+" not confirmed against the board."})});
      const types=[...new Set(rams.map(ramType).filter(Boolean))];if(types.length>1)out.push({level:"fail",text:"Mixed memory types: "+types.join(" and ")+"."});
    }
    if(gpu){
      const need=gpuNeeds(gpu),w=psuWatts(psu);
      if(need&&need.min){if(!psu)out.push({level:"info",text:label(gpu)+" needs about "+need.min+"W"+(need.connectors?" and "+need.connectors:"")+" (reference card). No PSU assigned yet."});
        else if(w==null)out.push({level:"warn",text:label(gpu)+" needs about "+need.min+"W"+(need.connectors?" and "+need.connectors:"")+". The PSU's wattage and connectors are not confirmed."});
        else if(w<need.min)out.push({level:"fail",text:label(gpu)+" needs about "+need.min+"W, the PSU is "+w+"W."});
        else out.push({level:"info",text:"PSU "+w+"W meets the "+need.min+"W reference. Check it has "+(need.connectors||"the card's power connectors")+"."});}
      else out.push({level:"info",text:"Power needs of "+label(gpu)+" are not in the catalogue. Check the card's connectors against the PSU."});
    }
    if(cooler&&ci){const cs=coolerSocket(cooler);if(cs&&cs!==ci.vendor)out.push({level:"fail",text:label(cooler)+" is for "+(cs==="AMD"?"AMD":"Intel")+" sockets, the CPU is "+(ci.vendor==="AMD"?"AMD":"Intel")+"."})}
    if(one("CASE")){const reason=fitIssue("CASE",one("CASE"),one);if(reason)out.push({level:"fail",text:reason})}
    if(drive&&drive.category==="HDD")out.push({level:"info",text:"A hard disk as the system drive works, but an SSD is preferred."});
    allocs.forEach(x=>{if(x.st.stage!=="blocked"&&x.d.condition==="PARTIAL")out.push({level:"warn",text:label(x.d)+" only partly works"+(x.d.conditionNote?": "+x.d.conditionNote:"")+"."})});
    allocs.forEach(x=>{if(x.st.stage==="blocked")out.push({level:"fail",text:label(x.d)+" is assigned but "+x.st.why+". Release it or fix the record."})});
    if(ig.value===null&&!(r.modes&&r.modes.GPU&&r.modes.GPU!=="AUTO"))out.push({level:"info",text:"Integrated graphics "+ig.source+", so a graphics card counts as required."});
    return out;
  }

  /* Physical quantities of a list of donations. Records and units are different things: one record can hold several units.
     Unknown quantities count as "at least one" and are flagged in unknown[...], never shown as confirmed.
     Hardware that is faulty or waiting for repair is counted only as faulty, never as usable cover. RAM is counted in GB. */
  function qtyStats(list){
    const S={records:0,units:0,possible:0,deferred:0,pending:0,received:0,tested:0,partial:0,faulty:0,allocated:0,free:0,unknown:{},ram:false,sticks:0,layoutUnknown:0,gbUnknown:false};
    const add=(k,v,vague,force)=>{if(v>0||force){S[k]+=Math.max(0,v);if(vague)S.unknown[k]=true}};
    (list||[]).forEach(d=>{
      if(!d||d.status==="DECLINED")return;S.records++;
      const ram=d.category==="RAM",u=units(d),per=stickGb(d);if(ram)S.ram=true;
      const vague=ram?!per:u==null,noGb=ram&&!per&&!d.ramTotalGb;
      const total=ram?(per?u*per:(d.ramTotalGb||0)):(u==null?1:u),rec=received(d),recAmt=ram?(per?rec*per:(d.status==="RECEIVED"?total:0)):rec;
      const confirmed=ALLOCATABLE.has(d.status),broken=!!brokenReason(d);
      if(ram&&confirmed){if(u)S.sticks+=u;else S.layoutUnknown++;if(noGb)S.gbUnknown=true}
      if(confirmed)add("units",total,vague,noGb);
      if(broken){if(d.status!=="DEFERRED")add("faulty",total,vague,noGb);return}
      if(d.status==="POTENTIAL"){add("possible",total,vague,noGb);return}
      if(d.status==="DEFERRED"){add("deferred",total,vague,noGb);return}
      const left=Math.max(0,total-recAmt);
      add("pending",left,vague&&!recAmt,noGb&&!recAmt);
      add("received",recAmt,vague);
      if(functional(d)&&d.condition!=="PARTIAL")add("tested",recAmt,vague);
      if(d.condition==="PARTIAL")add("partial",total,vague);
      const al=allocated(d);add("allocated",ram?al*(per||0):al,false);
      const fr=free(d);add("free",ram?fr*(per||0):fr,vague&&fr>0);
    });
    return S;
  }
  /* Where a donation is on its way to us. A planned date is only ever "planned": it never says that anything was sent or collected.
     People bring parts whenever they can: there are no deadlines, so a planned date that has gone by is simply dropped, never shown as late. */
  const PHASE_LABEL={COLLECTION_PLANNED:"Collection planned",DISPATCH_PLANNED:"Dispatch planned",DROPOFF_PLANNED:"Drop-off planned",DISPATCHED:"Dispatched",IN_TRANSIT:"In transit",RECEIVED:"Received",PARTIAL:"Partly received"};
  function logistics(d){
    if(!d||d.status==="DECLINED"||d.status==="DEFERRED")return null;
    const u=units(d),rec=received(d),t=today();
    if(d.status==="RECEIVED")return {phase:"RECEIVED",label:PHASE_LABEL.RECEIVED,date:d.receivedDate||"",done:true,partial:""};
    const part=rec>0?(u!=null?rec+" of "+u+" received":rec+" received so far"):"";
    if(d.status==="IN_TRANSIT"){const sent=d.dispatchedDate||(d.dispatchDate&&d.dispatchDate<=t?d.dispatchDate:"");return {phase:sent?"DISPATCHED":"IN_TRANSIT",label:sent?"Dispatched, in transit":PHASE_LABEL.IN_TRANSIT,date:sent,moving:true,partial:part}}
    let phase=null,date="";
    if(d.collectionDate&&(d.method==="LOCAL_PICKUP"||!d.dispatchDate)){phase="COLLECTION_PLANNED";date=d.collectionDate}
    else if(d.dispatchDate){phase=d.method==="HAND_DELIVERY"?"DROPOFF_PLANNED":"DISPATCH_PLANNED";date=d.dispatchDate}
    if(!phase)return part?{phase:"PARTIAL",label:PHASE_LABEL.PARTIAL,date:"",partial:part}:null;
    if(date<t)date="";
    return {phase,label:PHASE_LABEL[phase],date,planned:true,partial:part};
  }
  /* Upcoming arrivals grouped by day, then by person: dated plans first, then things in transit, then plans with no date (they come when they can). */
  function upcoming(cid){
    const groups=new Map();
    campaignDonations(cid).forEach(d=>{const L=logistics(d);if(!L||L.done||!(L.planned||L.moving))return;
      const key=L.date?"1-"+L.date:L.planned?"3-anytime":"2-transit";
      if(!groups.has(key))groups.set(key,{key,date:L.date||"",anytime:!L.date&&!!L.planned,transit:!L.planned&&!L.date,people:new Map()});
      const g=groups.get(key),k=d.donorId||"";if(!g.people.has(k))g.people.set(k,{donorId:k,name:donorName(donor(k)),items:[]});g.people.get(k).items.push({d,L})});
    return [...groups.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(g=>({key:g.key,date:g.date,anytime:g.anytime,transit:g.transit,people:[...g.people.values()].sort((a,b)=>a.name.localeCompare(b.name))}));
  }
  function campaignRigs(cid){return rigs().filter(r=>r.campaignId===cid).sort((a,b)=>(a.number||99)-(b.number||99)||String(a.createdAt).localeCompare(String(b.createdAt)))}
  function campaignDonations(cid){return donations().filter(d=>d.campaignId===cid)}
  function campaignModel(cid){return withCache(()=>cached("camp:"+cid,()=>campaignModelRaw(cid)))}
  function campaignModelRaw(cid){
    const c=campaign(cid);if(!c)return null;
    const rs=campaignRigs(cid),ds=campaignDonations(cid),models=rs.map(rigModel);
    const at=s=>RIG_ORDER.indexOf(s);
    const counts={planned:rs.length,active:rs.filter(r=>r.status!=="DELIVERED").length,assembled:rs.filter(r=>at(r.status)>=at("ASSEMBLED")).length,tested:models.filter(m=>m.rig.status==="DELIVERED"||m.tested).length,delivered:rs.filter(r=>r.status==="DELIVERED").length};
    const donorIds=new Set(ds.filter(d=>d.status!=="DECLINED").map(d=>d.donorId).filter(Boolean));
    const helperIds=new Set(ds.filter(d=>d.status!=="DECLINED").flatMap(d=>d.helperIds||[]).filter(id=>!donorIds.has(id)));
    const coverage=CATEGORIES.map(([k,l])=>{
      const S=qtyStats(ds.filter(d=>d.category===k)),U=S.unknown;
      return {k,l,need:0,potential:S.possible,pledged:S.pending,received:S.received,tested:S.tested,allocated:S.allocated,faulty:S.faulty,partial:S.partial,ram:k==="RAM",
        unknown:{potential:!!U.possible,pledged:!!U.pending,received:!!U.received,tested:!!U.tested,faulty:!!U.faulty},stats:S};
    });
    const active=models.filter(m=>m.rig.status!=="DELIVERED");
    active.forEach(m=>m.required.forEach(s=>{const cat=s.cats[0],row=coverage.find(x=>x.k===cat);if(row)row.need+=s.k==="RAM"?m.rig.ramTargetGb:1}));
    const short={},plan=balancedPlan(cid);
    for(const m of active){
      const row=plan.rows.find(x=>x.rigId===m.rig.id);
      const part=k=>m.allocs.find(x=>x.a.slot===k&&x.st.stage!=="blocked")?.d||donation(row.moves.find(x=>x.slot===k)?.donationId);
      for(const s of m.missing){
        const moves=row.moves.filter(x=>x.slot===s.k);
        if(!moves.length&&!row.skipped.some(x=>x.slot===s.k)){
          // A proposed CPU with integrated graphics removes the automatic GPU requirement.
          if(s.k==="GPU")coverage.find(x=>x.k==="GPU").need--;
          continue;
        }
        const e=short[s.k]||(short[s.k]={k:s.k,l:s.l,cats:s.cats,rigs:[],open:[],needed:0,gap:0,ids:new Set(),requests:new Map()});
        e.rigs.push(m.rig.name);moves.forEach(x=>e.ids.add(x.donationId));
        const ram=s.k==="RAM",need=ram?Math.max(0,m.rig.ramTargetGb-(s.gb||0)):1;
        const used=ram?moves.reduce((n,x)=>n+x.qty*stickGb(donation(x.donationId)),0):moves.length;
        const gap=Math.max(0,need-used);e.needed+=need;e.gap+=gap;
        if(!gap)continue;
        e.open.push(m.rig.name);
        const spec=ram?(boardInfo(part("MOBO"))?.ddr||ramType(part("RAM"))||""):
          s.k==="MOBO"?cpuInfo(part("CPU"))?.socket:s.k==="CPU"?boardInfo(part("MOBO"))?.socket:
          s.k==="PSU"&&gpuNeeds(part("GPU"))?.min?gpuNeeds(part("GPU")).min+"W+":null;
        const key=(ram?gap+" GB":"")+(spec?" "+spec:"");
        e.requests.set(key,(e.requests.get(key)||0)+1);
      }
    }
    const shortages=Object.values(short).map(e=>{
      const pool=ds.filter(d=>e.cats.includes(d.category));
      const cands=pool.filter(d=>e.ids.has(d.id)),unknown=cands.some(d=>units(d)==null);
      const unresolved=e.k==="RAM"?pool.filter(d=>ALLOCATABLE.has(d.status)&&!units(d)):[];
      const deferred=pool.filter(d=>d.status==="DEFERRED"),potential=pool.filter(d=>d.status==="POTENTIAL"),repair=pool.filter(d=>brokenReason(d)&&d.status!=="DECLINED");
      const {needed,gap}=e,cover=needed-gap;
      const detail=[...e.requests].filter(([key])=>key).map(([key,n])=>n+" × "+key.trim()).join(" · ");
      return {k:e.k,l:e.l,rigs:gap?e.open:e.rigs,detail,needed,ram:e.k==="RAM",covered:cover,gap,unknownQty:unknown,candidates:cands.map(d=>({id:d.id,label:label(d),stage:d.status==="RECEIVED"?(functional(d)?"tested":"received"):"pledged",free:units(d)==null?null:free(d)})),
        unresolved:unresolved.map(d=>({id:d.id,label:label(d)+(d.ramTotalGb?" ("+d.ramTotalGb+"GB in total)":"")})),deferred:deferred.map(d=>({id:d.id,label:label(d)})),potential:potential.map(d=>({id:d.id,label:label(d)})),repair:repair.map(d=>({id:d.id,label:label(d)}))};
    }).sort((a,b)=>b.gap-a.gap||SLOTS.findIndex(s=>s.k===a.k)-SLOTS.findIndex(s=>s.k===b.k));
    const unallocated=ds.filter(d=>allocatable(d)&&free(d)>0).map(d=>({d,free:units(d)==null?null:free(d)}));
    const incoming=ds.filter(d=>INCOMING.has(d.status)&&(d.dispatchDate||d.method==="COURIER"||d.method==="COURIER_DONOR")).sort((a,b)=>String(a.dispatchDate||"9").localeCompare(String(b.dispatchDate||"9")));
    const collections=ds.filter(d=>(INCOMING.has(d.status)||d.status==="POTENTIAL")&&d.collectionDate).sort((a,b)=>a.collectionDate.localeCompare(b.collectionDate));
    const awaitingTest=ds.filter(d=>received(d)>0&&(d.test==="NOT_TESTED"||d.test==="PENDING")&&!brokenReason(d)&&d.status!=="DECLINED");
    const repair=ds.filter(d=>d.status!=="DECLINED"&&(d.test==="REPAIR"||d.repair==="NEEDED"||d.repair==="IN_REPAIR"||d.repair==="REPAIRED"||d.test==="FAILED"));
    const overdue=ds.filter(d=>["PLEDGED","ARRANGED"].includes(d.status)&&!d.dispatchedDate&&
      (d.method==="LOCAL_PICKUP"?d.collectionDate:d.dispatchDate||d.collectionDate)&&
      (d.method==="LOCAL_PICKUP"?d.collectionDate:d.dispatchDate||d.collectionDate)<today());
    const ready=active.filter(m=>m.canDeliver).length;
    // Count final blockers separately from general demand. Each matching donation serves one rig.
    const impactOf=x=>plan.rows.filter(row=>!row.conflict&&!row.pending&&row.skipped.length===1&&row.skipped[0].slot===x.k).length;
    const impact=shortages.filter(x=>x.gap).map(x=>({...x,lastFor:impactOf(x)})).sort((a,b)=>b.lastFor-a.lastFor||b.rigs.length-a.rigs.length)[0];
    return {ready,overdue,impact,buildable:plan.moves.some(x=>x.stage==="pledged")?balancedPlan(cid,true).here:plan.here,campaign:c,rigs:models,counts,donorCount:donorIds.size,helperCount:helperIds.size,coverage:coverage.filter(r=>r.need||r.potential||r.pledged||r.received||r.allocated||r.faulty||r.unknown.potential||r.unknown.pledged),shortages,unallocated,incoming,collections,awaitingTest,repair};
  }

  function createCampaign(input){
    const c=normCampaign(input);if(!str(input&&input.name))return fail("Give the campaign a name.");
    return commit(L=>{L.goodwillCampaigns.push(strip(c));return {ok:true,value:c}});
  }
  function updateCampaign(id,input){
    const c=campaign(id);if(!c)return fail("Campaign not found.");
    if(input&&input.name!==undefined&&!str(input.name))return fail("Give the campaign a name.");
    return commit(L=>{const i=L.goodwillCampaigns.findIndex(x=>x.id===id),next=strip(normCampaign(input,c));L.goodwillCampaigns[i]=next;return {ok:true,value:next}});
  }
  function removeCampaign(id){
    if(!campaign(id))return fail("Campaign not found.");
    if(donations().some(d=>d.campaignId===id)||rigs().some(r=>r.campaignId===id))return fail("This campaign has donations or rigs, so it is kept. Mark it completed instead.");
    return commit(L=>{L.goodwillCampaigns=L.goodwillCampaigns.filter(x=>x.id!==id);return {ok:true}});
  }
  function activeCampaign(){const list=campaigns();return list.filter(c=>c.status==="ACTIVE").sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt)))[0]||list[list.length-1]||null}

  function createDonor(input){
    const d=normDonor(input);if(!d.name&&!d.anonymous)return fail("Give the donor a name, or mark them anonymous.");
    return commit(L=>{L.goodwillDonors.push(strip(d));return {ok:true,value:d}});
  }
  function updateDonor(id,input){
    const p=donor(id);if(!p)return fail("Donor not found.");
    const d=normDonor(input,p);if(!d.name&&!d.anonymous)return fail("Give the donor a name, or mark them anonymous.");
    return commit(L=>{const i=L.goodwillDonors.findIndex(x=>x.id===id);L.goodwillDonors[i]=strip(d);return {ok:true,value:d}});
  }
  function removeDonor(id){
    if(!donor(id))return fail("Donor not found.");
    if(donations().some(d=>d.donorId===id||(d.helperIds||[]).includes(id)))return fail("This person is linked to donations, so they stay in the hall of honour.");
    if(rigs().some(r=>r.snapshot&&JSON.stringify(r.snapshot).includes(id)))return fail("This person is part of a delivered rig's record.");
    return commit(L=>{L.goodwillDonors=L.goodwillDonors.filter(x=>x.id!==id);return {ok:true}});
  }
  function donorName(d){return !d?"Unknown donor":d.anonymous?"Anonymous donor":d.name||"Unnamed donor"}

  function checkDonation(d){
    if(!campaign(d.campaignId))return "Pick a campaign.";
    if(!donor(d.donorId))return "Pick who is donating it.";
    if((d.helperIds||[]).some(h=>!donor(h)))return "A helper is missing from the donor list.";
    if(!d.model&&!d.manufacturer&&!d.specs&&!d.notes)return "Describe the part: a model, a maker or a note.";
    return "";
  }
  const nameKey=d=>N([d.manufacturer,d.model].filter(Boolean).join(" ")||d.specs||d.notes).replace(/ /g,"");
  /* The same person, part type and name in one campaign is almost always the same offer entered twice. */
  function findDuplicate(input,exceptId){
    const d=normDonation(Object.assign({},input,{allocations:[]})),k=nameKey(d);if(!k)return null;
    return donations().find(x=>x.id!==exceptId&&x.campaignId===d.campaignId&&x.donorId===d.donorId&&x.category===d.category&&x.status!=="DECLINED"&&nameKey(x)===k)||null;
  }
  function createDonation(input){
    const d=normDonation(Object.assign({},input,{allocations:[]}));const bad=checkDonation(d);if(bad)return fail(bad);
    if(!(input&&input.allowDuplicate)){const dup=findDuplicate(input);if(dup)return Object.assign(fail(donorName(donor(dup.donorId))+" already has "+label(dup)+" ("+STATUS_LABEL[dup.status].toLowerCase()+") in this campaign. Edit that record, or confirm this is a separate donation."),{code:"DUPLICATE",duplicateOf:dup.id})}
    return commit(L=>{L.goodwillDonations.push(strip(d));return {ok:true,value:d}});
  }
  function frozen(d){return (d.allocations||[]).some(a=>{const r=rig(a.rigId);return r&&r.status==="DELIVERED"})}
  function updateDonation(id,input){
    const p=donation(id);if(!p)return fail("Donation not found.");
    const x=Object.assign({},input);delete x.allocations;delete x.id;
    const d=normDonation(x,p);const bad=checkDonation(d);if(bad)return fail(bad);
    if(!x.allowDuplicate&&(nameKey(d)!==nameKey(p)||d.donorId!==p.donorId||d.category!==p.category||d.campaignId!==p.campaignId)&&findDuplicate(d,id)){
      return {...fail("This donor already has the same part. Confirm a separate donation to save."),code:"DUPLICATE",duplicateOf:findDuplicate(d,id).id};
    }
    if(frozen(p)&&["category","manufacturer","model","specs","qty","ramSticks","ramStickGb","ramType","donorId","campaignId","test","condition","repair","status","receivedQty"].some(k=>JSON.stringify(d[k])!==JSON.stringify(p[k])))return fail("This part is in a delivered rig. Its record is kept as delivered.");
    if(allocated(p)){
      if(d.category!==p.category)return fail("It is assigned to a rig. Release it before changing its category.");
      if(d.campaignId!==p.campaignId)return fail("It is assigned to a rig. Release it before moving it to another campaign.");
      if(cap(d)<allocated(p))return fail("It is assigned "+allocated(p)+" times. Release some before lowering the quantity.");
    }
    if(d.repair==="REPAIRED"&&p.repair!=="REPAIRED"&&d.test===p.test&&(p.test==="REPAIR"||p.test==="FAILED"))d.test="PENDING";
    return commit(L=>{const i=L.goodwillDonations.findIndex(z=>z.id===id);L.goodwillDonations[i]=strip(d);return {ok:true,value:d}});
  }
  function removeDonation(id){
    const d=donation(id);if(!d)return fail("Donation not found.");
    if(frozen(d))return fail("This part is in a delivered rig, so its record is kept.");
    if(allocated(d))return fail("It is assigned to a rig. Release it first.");
    return commit(L=>{L.goodwillDonations=L.goodwillDonations.filter(z=>z.id!==id);return {ok:true}});
  }
  function receive(id,qty,date){
    const d=donation(id);if(!d)return fail("Donation not found.");
    if(d.status==="DECLINED")return fail("This offer was declined.");
    const u=units(d),have=d.receivedQty||0,n=qty==null||qty===""?(u==null?1:u-have):Math.floor(Number(qty));
    if(!(n>0))return fail("Enter how many arrived.");
    if(u!=null&&have+n>u)return fail("Only "+(u-have)+" of "+u+" are still expected.");
    return commit(L=>{const z=byId(L.goodwillDonations,id);if(INCOMING.has(z.status))z.preArrivalStatus=z.status;z.receivedQty=have+n;z.receivedDate=dateOrEmpty(date)||today();if(u==null||z.receivedQty>=u)z.status="RECEIVED";else if(z.status==="POTENTIAL"||z.status==="DEFERRED")z.status="PLEDGED";z.updatedAt=now();return {ok:true,value:z}});
  }
  function split(id,qty){
    const d=donation(id);if(!d)return fail("Donation not found.");
    const u=units(d),n=Math.floor(Number(qty));
    if(u==null)return fail("Enter the quantity first: a donation with an unknown quantity cannot be split.");
    if(!(n>0&&n<u))return fail("Split off between 1 and "+(u-1)+".");
    if(allocated(d)>u-n)return fail("Only "+(u-allocated(d))+" are unassigned. Release some first.");
    return commit(L=>{
      const z=byId(L.goodwillDonations,id),movedRec=Math.max(0,(z.receivedQty||0)-(u-n));
      const copy=Object.assign(clone(z),{id:uid("gwi"),allocations:[],splitFrom:z.id,createdAt:now(),updatedAt:now()});delete copy.seedKey;
      if(z.category==="RAM"){copy.ramSticks=n;copy.qty=n;z.ramSticks=u-n;z.qty=u-n;if(z.ramStickGb){copy.ramTotalGb=n*z.ramStickGb;z.ramTotalGb=(u-n)*z.ramStickGb}}else{copy.qty=n;z.qty=u-n}
      copy.receivedQty=movedRec;z.receivedQty=(z.receivedQty||0)-movedRec;
      if(z.status==="RECEIVED"&&z.receivedQty<units(z))z.status="IN_TRANSIT";
      if(copy.status==="RECEIVED"&&copy.receivedQty<n)copy.status="IN_TRANSIT";
      z.updatedAt=now();L.goodwillDonations.push(copy);return {ok:true,value:copy};
    });
  }

  function slotAccepts(slotKey,d){const s=SLOT[slotKey];return !!s&&!!d&&s.cats.includes(d.category)}
  function candidatesFor(rigId,slotKey){
    const r=rig(rigId);if(!r)return [];
    return cached("stock:"+r.campaignId+":"+slotKey,()=>campaignDonations(r.campaignId).filter(d=>slotAccepts(slotKey,d)&&allocatable(d)&&free(d)>0).map(d=>({d,free:free(d),known:units(d)!=null})));
  }
  function allocCheck(d,r,slotKey,qty){
    if(!d||!r)return "Part or rig not found.";
    const res=allocCheckInner(d,r,slotKey,qty);return res&&res.ok===false?res.reason:null;
  }
  function allocCheckInner(d,r,slotKey,qty){
    const donationId=d.id,rigId=r.id;
    if(r.status==="DELIVERED")return fail(r.name+" is delivered. Its parts are final.");
    if(d.campaignId!==r.campaignId)return fail("That part belongs to another campaign.");
    if(!slotAccepts(slotKey,d))return fail(CAT_LABEL[d.category]+" does not go in "+(SLOT[slotKey]?SLOT[slotKey].l:"that slot")+".");
    const why=blockReason(d);if(why)return fail("This part cannot be assigned: "+why+".");
    if(d.category==="RAM"&&!units(d))return fail("Confirm how many sticks this memory is before assigning it.");
    const n=Math.floor(Number(qty)||1);if(n<1)return fail("Assign at least one.");
    if(n>free(d))return fail(free(d)?"Only "+free(d)+(units(d)==null?" (quantity unknown, so one at most)":"")+" left to assign.":"Every unit of this part is already assigned"+(units(d)==null?" (quantity unknown, so one at most)":"")+".");
    const s=SLOT[slotKey];
    if(!s.multi&&!s.ram&&donations().some(x=>(x.allocations||[]).some(a=>a.rigId===rigId&&a.slot===slotKey)))return fail(r.name+" already has a "+s.l.toLowerCase()+". Release it first.");
    if(!s.multi&&!s.ram&&n>1)return fail("One "+s.l.toLowerCase()+" per rig.");
    return null;
  }
  function pushAlloc(L,donationId,rigId,slotKey,n){
    // Keep the arrival queue in preview order even when assigning a batch within one millisecond.
    const z=byId(L.goodwillDonations,donationId),last=(z.allocations||[]).reduce((ms,a)=>Math.max(ms,Date.parse(a.at)||0),0);
    const a={id:uid("gwa"),rigId,slot:slotKey,qty:n,at:new Date(Math.max(Date.now(),last+1)).toISOString()};
    z.allocations=(z.allocations||[]).concat(a);z.updatedAt=now();
    const rr=byId(L.goodwillRigs,rigId);if(rr.status==="PLANNED"){rr.status="COLLECTING";rr.updatedAt=now()}return a}
  function allocate(donationId,rigId,slotKey,qty){
    const d=donation(donationId),r=rig(rigId);
    if(!d||!r)return fail("Part or rig not found.");
    const bad=allocCheckInner(d,r,slotKey,qty);if(bad)return bad;
    const n=Math.floor(Number(qty)||1);
    return commit(L=>({ok:true,value:pushAlloc(L,donationId,rigId,slotKey,n)}));
  }
  function release(donationId,allocationId){
    const d=donation(donationId);if(!d)return fail("Part not found.");
    const a=(d.allocations||[]).find(x=>x.id===allocationId);if(!a)return fail("That assignment no longer exists.");
    const r=rig(a.rigId);if(r&&r.status==="DELIVERED")return fail(r.name+" is delivered. Its parts are final.");
    return commit(L=>{const z=byId(L.goodwillDonations,donationId);z.allocations=z.allocations.filter(x=>x.id!==allocationId);z.updatedAt=now();return {ok:true}});
  }
  function reassign(donationId,allocationId,rigId,slotKey){
    const d=donation(donationId),a=d&&(d.allocations||[]).find(x=>x.id===allocationId);if(!a)return fail("That assignment no longer exists.");
    if(rig(a.rigId)?.status==="DELIVERED")return fail("Delivered assignments are final.");
    return commit(L=>{
      const z=byId(L.goodwillDonations,donationId),key=slotKey||a.slot;
      z.allocations=z.allocations.filter(x=>x.id!==allocationId);
      const why=allocCheck(z,byId(L.goodwillRigs,rigId),key,a.qty);if(why)return fail(why);
      return {ok:true,value:pushAlloc(L,z.id,rigId,key,a.qty)};
    });
  }

  // Keep received units in allocation order. A rig-level action applies only to its own units.
  function isolate(L,d,a){
    const count=units(d);if(!count||count===a.qty)return d;
    const here=hereQty(d,a),total=received(d),gb=stickGb(d)||(d.ramTotalGb?d.ramTotalGb/count:null);
    const copy={...d,id:uid("gwi"),splitFrom:d.id,allocations:[a],createdAt:now()};
    delete copy.history;delete copy.seedKey;
    d.allocations=d.allocations.filter(x=>x.id!==a.id);
    for(const [z,n,h] of [[d,count-a.qty,total-here],[copy,a.qty,here]]){
      z.qty=n;z.receivedQty=h;z.updatedAt=now();
      if(z.category==="RAM"){z.ramSticks=n;z.ramTotalGb=gb?n*gb:null}
      if(!h){z.receivedDate="";z.test="NOT_TESTED"}
      if(h===n&&INCOMING.has(z.status)){z.preArrivalStatus=z.status;z.status="RECEIVED"}
    }
    L.goodwillDonations.push(copy);return copy;
  }
  function changeAssigned(id,allocationId,action,result){
    return commit(L=>{
      const d=byId(L.goodwillDonations,id),a=d?.allocations?.find(x=>x.id===allocationId),r=a&&rig(a.rigId);
      if(!r||r.status==="DELIVERED")return fail("This assignment is no longer editable.");
      const here=hereQty(d,a),full=here===a.qty;
      if(action==="test"){
        if(!full||!["PASSED","FAILED","NOT_TESTED"].includes(result))return fail("Receive the assigned units before testing.");
      }else if(action==="arrived"){
        if(full)return {ok:true,value:d};
        if(!INCOMING.has(d.status))return fail("Only incoming parts can arrive.");
      }else if(action==="not-arrived"){
        if(!here)return {ok:true,value:d};
        if(LATE.has(r.status))return fail("Move this rig back to collecting first.");
      }else return fail("Unknown part action.");
      const z=isolate(L,d,a);
      if(action==="test")z.test=result;
      else if(action==="arrived"){
        z.preArrivalStatus=z.status;z.status="RECEIVED";z.receivedQty=a.qty;z.receivedDate=today();z.test="NOT_TESTED";
      }else{
        z.status=INCOMING.has(z.preArrivalStatus)?z.preArrivalStatus:"PLEDGED";z.receivedQty=0;z.receivedDate="";z.test="NOT_TESTED";
      }
      z.updatedAt=now();return {ok:true,value:z};
    });
  }

  /* Swap one assigned part for another in the same slot: release and assign in one save, all or nothing. */
  function swapPart(donationId,allocationId,newDonationId,qty){
    const d=donation(donationId),a=d&&(d.allocations||[]).find(x=>x.id===allocationId);if(!a)return fail("That assignment no longer exists.");
    const r=rig(a.rigId);if(!r)return fail("Rig not found.");if(r.status==="DELIVERED")return fail(r.name+" is delivered. Its parts are final.");
    const nd=donation(newDonationId);if(!nd)return fail("Pick the part to swap in.");if(nd.id===d.id)return fail("That is the same part.");
    const n=Math.floor(Number(qty)||a.qty||1);
    return commit(L=>{
      const z=byId(L.goodwillDonations,donationId);z.allocations=z.allocations.filter(x=>x.id!==allocationId);z.updatedAt=now();
      const nz=byId(L.goodwillDonations,newDonationId),why=allocCheck(nz,byId(L.goodwillRigs,r.id),a.slot,n);if(why)return fail(why+" Nothing was swapped.");
      pushAlloc(L,nz.id,r.id,a.slot,n);return {ok:true,value:{from:label(z),to:label(nz)}};
    });
  }
  /* Undo "arrived": back to on its way. Not for parts in a delivered rig, or in a rig that is assembled or later. */
  const LATE=new Set(["ASSEMBLED","TESTING","READY_DELIVERY","DELIVERED"]);
  function unreceive(id){
    const d=donation(id);if(!d)return fail("Part not found.");
    if(frozen(d))return fail("This part is in a delivered rig, so its record is kept.");
    if(!(d.status==="RECEIVED"||(d.receivedQty||0)>0))return fail("It is not marked as arrived.");
    const late=(d.allocations||[]).map(a=>rig(a.rigId)).find(r=>r&&LATE.has(r.status));
    if(late)return fail(late.name+" is already "+RIG_STATUS_LABEL[late.status].toLowerCase()+". Move it back to Collecting components first.");
    return commit(L=>{const z=byId(L.goodwillDonations,id);z.status=z.preArrivalStatus&&INCOMING.has(z.preArrivalStatus)?z.preArrivalStatus:"PLEDGED";z.receivedQty=0;z.receivedDate="";if(z.test==="PASSED"||z.test==="FAILED"||z.test==="PENDING")z.test="NOT_TESTED";z.updatedAt=now();return {ok:true,value:z}});
  }
  function validDay(day){
    return !!dateOrEmpty(day)&&!isNaN(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day;
  }
  function followUpDay(r){
    if(!validDay(r.deliveredAt))return "";
    const day=new Date(r.deliveredAt);day.setUTCDate(day.getUTCDate()+7);return day.toISOString().slice(0,10);
  }
  function record(r,text,at=now()){
    (r.events||(r.events=[])).push({at,text});r.updatedAt=now();
  }
  function rigHistory(r){
    const events=(r.events||[]).slice();
    if(r.createdAt)events.push({at:r.createdAt,text:"Rig created"});
    const K=root.PN_GOODWILL_CANDIDATES;
    if(K)for(const c of K.list())for(const h of c.history||[]){
      if(h.rigId===r.id)events.push({at:h.at,text:"Recipient "+c.code+" assigned"});
      if(h.releasedId===r.id)events.push({at:h.at,text:"Recipient "+c.code+" released"});
    }
    return events.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  }
  function saveService(id,group,v){
    const p=rig(id);if(!p||!v)return fail("Rig not found.");
    const delivered=p.status==="DELIVERED";
    if(delivered!==(group==="follow"))return fail("Only follow-up is editable after handover.");
    const s={...p.service},m=rigModel(p);
    let event;
    if(group==="logistics"){
      const planned=str(v.planned,20),sent=str(v.sent,20);
      if((planned&&!validDay(planned))||(sent&&(!validDay(sent)||sent>today()||sent<p.testedAt)))return fail("Check the planned and dispatch dates.");
      if(sent&&v.wifi&&!s.pack?.wifi)return fail("Save the Wi-Fi requirement and pack the adapter before dispatch.");
      if(sent&&sent!==s.sent&&!m.canDeliver)return fail("Mark the rig ready for delivery before dispatch.");
      if(sent&&!v.confirmed)return fail("Confirm the recipient before dispatch.");
      if(!!s.wifi!==!!v.wifi&&s.pack)s.pack={...s.pack,wifi:false,packed:false};
      event=sent&&sent!==s.sent?"Dispatched · "+sent:s.sent&&!sent?"Dispatch cleared":"Logistics updated";
      Object.assign(s,{place:str(v.place,120),owner:str(v.owner,120),method:str(v.method,60),transport:str(v.transport,160),planned,sent,confirmed:!!v.confirmed,wifi:!!v.wifi});
    }else if(group==="bench"){
      const bench={};
      for(const [k,lo,hi] of [["cpu",0,150],["gpu",0,150],["smart",0,100],["minutes",1,100000]]){
        if(v[k]==null||v[k]==="")continue;
        const n=Number(v[k]);if(!Number.isFinite(n)||n<lo||n>hi)return fail("Check the value for "+k+".");
        bench[k]=n;
      }
      for(const k of ["memory","os","drivers","defects","fix"])bench[k]=str(v[k],600);
      s.bench=bench;event="Bench record saved";
    }else if(group==="pack"){
      s.pack=Object.fromEntries(m.packing.map(x=>[x.k,v[x.k]===true]));
      event="Packing checked · "+Object.values(s.pack).filter(Boolean).length+"/"+m.packing.length;
    }else if(group==="follow"){
      const date=str(v.date,20);
      if(!validDay(date)||date<p.deliveredAt||date>today())return fail("Choose a follow-up date between delivery and today.");
      s.follow={date,contact:!!v.contact,working:!!v.working,issue:str(v.issue,600),repair:str(v.repair,600),replacement:str(v.replacement,600)};
      if(s.follow.working&&!s.follow.contact)return fail("Confirm contact before marking the computer working.");
      event="Follow-up · "+date+(s.follow.working?" · working":" · open");
    }else return fail("Unknown service record.");
    return commit(L=>{
      const r=byId(L.goodwillRigs,id);r.service=s;record(r,event);
      if(group==="follow"||group==="bench")r.events.at(-1)[group]=clone(s[group]);
      return {ok:true,value:r};
    });
  }
  const RECHECK={
    CPU:["cpu","post cpu cpustress paste temps"],COOLER:["cpu","paste cpustress temps"],
    MOBO:["board cpu ram drives psu gpu fans front","post cpu ram memtest cpustress gpustress smart temps usb audio network os"],
    RAM:["ram","post ram memtest"],GPU:["gpu","post gpustress temps monitor"],
    DRIVE:["drives","post smart os"],HDD:["drives","smart"],PSU:["psu","post cpustress gpustress temps"],
    CASE:["board psu front fans","temps usb audio"],FAN:["fans","temps"],SATA_CABLE:["drives","smart"],
    MONITOR:["","monitor"],DISPLAY_CABLE:["","monitor"],POWER_CABLE:["","post"],KEYBOARD:["","input"],MOUSE:["","input"]
  };
  function journalRigs(L,previous,oldRigs){
    const index=ds=>{
      const result=new Map();
      for(const d of ds)for(const a of d.allocations||[]){
        if(!result.has(a.rigId))result.set(a.rigId,new Map());
        const identity=JSON.stringify([a.qty,a.slot,d.category,d.manufacturer,d.model,d.specs,d.ramType,stickGb(d)]);
        result.get(a.rigId).set(a.id,{d,a,identity,here:hereQty(d,a),name:SLOT[a.slot].l+" · "+label(d)+" ×"+a.qty});
      }
      return result;
    };
    const before=index(previous),after=index(L.goodwillDonations),old=new Map(oldRigs.map(r=>[r.id,r]));
    for(const r of L.goodwillRigs){
      const p=old.get(r.id);if(!p||p.status==="DELIVERED")continue;
      const prev=before.get(r.id)||new Map(),curr=after.get(r.id)||new Map(),changed=new Set();
      for(const [id,x] of prev)if(!curr.has(id)){record(r,"Removed "+x.name);changed.add(x.a.slot)}
      for(const [id,x] of curr){
        const y=prev.get(id);
        if(!y||x.identity!==y.identity){
          record(r,y?"Replaced "+y.name+" → "+x.name:"Assigned "+x.name);changed.add(x.a.slot);
        }else{
          if(x.here!==y.here)record(r,x.name+" · received "+x.here+"/"+x.a.qty);
          if(x.d.test!==y.d.test)record(r,x.name+" · "+TEST_LABEL[x.d.test]);
          if(x.here!==y.here||(functional(y.d)&&!functional(x.d)))changed.add(x.a.slot);
        }
        if(!y&&x.here)record(r,x.name+" · received "+x.here+"/"+x.a.qty+" · "+TEST_LABEL[x.d.test]);
        if(x.d.dispatchedDate&&x.d.dispatchedDate!==y?.d.dispatchedDate)record(r,x.name+" dispatched · "+x.d.dispatchedDate);
      }
      if(r.status!=="DELIVERED"){
        // Turning off an installed part changes what will actually be handed over.
        for(const {a} of curr.values())if((r.modes?.[a.slot]==="OFF")!==(p.modes?.[a.slot]==="OFF"))changed.add(a.slot);
        for(const k of changed){
          const [asm,tests]=RECHECK[k]||["",""];
          for(const key of asm.split(" "))delete r.assembly?.[key];
          for(const key of (tests+" inspect final cables").split(" "))delete r.tests?.[key];
          if(r.service){r.service.pack={};if(asm)delete r.service.bench}
        }
        for(const [field,list] of [["tests",TESTLIST],["assembly",ASSEMBLY]])for(const [k,l] of list){
          const s=r[field]?.[k]?.s;if(s!==p[field]?.[k]?.s)record(r,l+" · "+(s||"reset"));
        }
        // Leave unrelated legacy rigs untouched when saving another record.
        if(!changed.size&&JSON.stringify(p)===JSON.stringify(r))continue;
        if(RIG_ORDER.indexOf(r.status)>=RIG_ORDER.indexOf("READY_ASSEMBLY")){
          const m=rigModelRaw(r);
          if(!m.canAssemble)r.status="COLLECTING";
          else if(!m.asmDone)r.status="READY_ASSEMBLY";
          else if(r.status==="READY_DELIVERY"&&!m.ready)r.status="TESTING";
        }
        if(RIG_ORDER.indexOf(r.status)<RIG_ORDER.indexOf("ASSEMBLED"))r.assembledAt="";
        if(r.status!=="READY_DELIVERY"){
          r.testedAt="";
          if(r.service?.sent){r.service.sent="";record(r,"Dispatch needs review")}
        }
      }
      if(p.status!==r.status)record(r,RIG_STATUS_LABEL[r.status]+(r.status==="DELIVERED"?" · "+r.deliveredAt:""));
    }
  }
  function nextNumber(cid){return campaignRigs(cid).reduce((n,r)=>Math.max(n,r.number||0),0)+1}
  function createRig(input){
    const cid=input&&input.campaignId;if(!campaign(cid))return fail("Pick a campaign.");
    const number=intOrNull(input.number)||nextNumber(cid);
    const r=normRig(Object.assign({name:"GOODWILL "+roman(number)},input,{number,status:"PLANNED",snapshot:null}));
    if(campaignRigs(cid).some(x=>x.name.toUpperCase()===r.name.toUpperCase()))return fail("A rig called "+r.name+" already exists in this campaign.");
    return commit(L=>{L.goodwillRigs.push(strip(r));return {ok:true,value:r}});
  }
  function updateRig(id,input){
    const p=rig(id);if(!p)return fail("Rig not found.");
    const x=Object.assign({},input);["status","snapshot","id","campaignId","deliveredAt","testedAt","assembledAt","tests","assembly"].forEach(k=>delete x[k]);
    if(p.status==="DELIVERED"){Object.keys(x).forEach(k=>{if(!["notes","privateNote","photos"].includes(k))delete x[k]})}
    const r=normRig(x,p);
    if(x.name!==undefined&&rigs().some(o=>o.id!==id&&o.campaignId===p.campaignId&&o.name.toUpperCase()===r.name.toUpperCase()))return fail("Another rig already has that name.");
    return commit(L=>{const i=L.goodwillRigs.findIndex(z=>z.id===id);L.goodwillRigs[i]=strip(r);return {ok:true,value:r}});
  }
  function setCheck(id,list,key,state){
    const p=rig(id);if(!p)return fail("Rig not found.");if(p.status==="DELIVERED")return fail(p.name+" is delivered.");
    const name=list==="assembly"?"assembly":"tests",items=list==="assembly"?ASSEMBLY:TESTLIST;
    if(!items.some(([k])=>k===key))return fail("Unknown check.");
    if(state!=null&&!CHECK_STATES.includes(state))return fail("Unknown result.");
    if(state==="NA"&&(name==="assembly"?rigModel(p).asmItems:rigModel(p).testItems).find(x=>x.k===key).required)return fail("This check needs a pass.");
    return commit(L=>{const r=byId(L.goodwillRigs,id);r[name]=Object.assign({},r[name]);if(state==null)delete r[name][key];else r[name][key]={s:state,at:now()};r.updatedAt=now();return {ok:true,value:r}});
  }
  function setRigStatus(id,status,date){
    const p=rig(id);if(!p)return fail("Rig not found.");
    if(!RIG_STATUS_LABEL[status])return fail("Unknown stage.");
    if(p.status==="DELIVERED")return fail(p.name+" is delivered and archived.");
    if(status==="DELIVERED")return deliver(id,date);
    const m=rigModel(p),at=RIG_ORDER.indexOf(status);
    if(at>=RIG_ORDER.indexOf("READY_ASSEMBLY")&&!m.canAssemble)return fail(m.assemblyBlock);
    if(at>=RIG_ORDER.indexOf("ASSEMBLED")&&!m.asmDone)return fail("Finish the assembly checklist first.");
    if(status==="READY_DELIVERY"&&!m.ready)return fail(m.next);
    return commit(L=>{const r=byId(L.goodwillRigs,id);r.status=status;if(at>=RIG_ORDER.indexOf("ASSEMBLED")&&!r.assembledAt)r.assembledAt=today();if(status==="READY_DELIVERY"&&!r.testedAt)r.testedAt=today();r.updatedAt=now();return {ok:true,value:r}});
  }
  function snapshotOf(r,m,date){
    const c=campaign(r.campaignId);
    const parts=m.included.map(x=>{const dn=donor(x.d.donorId);return {slot:x.a.slot,slotLabel:SLOT[x.a.slot].l,category:x.d.category,manufacturer:x.d.manufacturer,model:x.d.model,specs:x.d.specs,ram:ramLabel(x.d),qty:x.a.qty,condition:x.d.condition,donationId:x.d.id,donor:{id:dn?dn.id:"",name:donorName(dn),anonymous:!!(dn&&dn.anonymous)},helpers:(x.d.helperIds||[]).map(h=>{const p=donor(h);return {id:h,name:donorName(p),anonymous:!!(p&&p.anonymous)}})}});
    const people=new Map();parts.forEach(p=>{people.set(p.donor.id,p.donor);p.helpers.forEach(h=>people.set(h.id,h))});
    return {version:1,frozenAt:now(),campaignId:r.campaignId,campaignName:c?c.name:"",name:r.name,assembledAt:r.assembledAt||"",testedAt:r.testedAt||"",deliveredAt:date,parts,contributors:[...people.values()].sort((a,b)=>a.name.localeCompare(b.name)),tests:m.testItems.map(t=>({k:t.k,l:t.l,s:t.s}))};
  }
  function deliver(id,date){
    const p=rig(id);if(!p)return fail("Rig not found.");
    if(p.status==="DELIVERED")return fail(p.name+" is already delivered.");
    const m=rigModel(p);
    const conflict=m.warnings.find(x=>x.level==="fail");if(conflict)return fail(conflict.text);
    if(!m.canDeliver)return fail(m.next);
    const day=date||today();
    if(!validDay(day)||day>today()||[p.testedAt,p.assembledAt,p.service?.sent].some(d=>d&&d>day))return fail("Choose a real handover date from the last test or dispatch through today.");
    return commit(L=>{
      const r=byId(L.goodwillRigs,id);
      for(const {d,a} of m.excluded){d.allocations=d.allocations.filter(x=>x.id!==a.id);d.updatedAt=now()}
      // Separate the delivered units so their siblings remain usable in stock.
      for(const x of m.included)x.d=isolate(L,x.d,x.a);
      r.snapshot=snapshotOf(r,m,day);r.status="DELIVERED";r.deliveredAt=day;r.updatedAt=now();return {ok:true,value:r};
    });
  }
  function removeRig(id){
    const r=rig(id);if(!r)return fail("Rig not found.");
    if(r.status==="DELIVERED")return fail("Delivered rigs are kept permanently.");
    const K=root.PN_GOODWILL_CANDIDATES,held=K&&K.forRig(id);
    if(held)return fail(r.name+" is assigned to candidate "+held.code+". Release it in Candidates first.");
    return commit(L=>{L.goodwillDonations.forEach(d=>{const before=(d.allocations||[]).length;d.allocations=(d.allocations||[]).filter(a=>a.rigId!==id);if(d.allocations.length!==before)d.updatedAt=now()});L.goodwillRigs=L.goodwillRigs.filter(x=>x.id!==id);return {ok:true}});
  }

  function honour(cid){
    const ds=donations().filter(d=>(!cid||d.campaignId===cid)&&d.status!=="DECLINED");
    const people=donors().map(p=>{
      const own=ds.filter(d=>d.donorId===p.id),helped=ds.filter(d=>(d.helperIds||[]).includes(p.id));
      const inSnap=rigs().filter(r=>r.snapshot&&(!cid||r.campaignId===cid)&&r.snapshot.contributors.some(x=>x.id===p.id));
      const camps=[...new Set([...own,...helped].map(d=>d.campaignId).concat(inSnap.map(r=>r.campaignId)))].map(id=>campaign(id)).filter(Boolean).map(c=>c.name);
      const roles=new Set(p.roles||[]);if(helped.length)roles.add("LOGISTICS");if(own.length)roles.add("DONOR");if(!own.length)roles.delete("DONOR");if([...roles].some(r=>r!=="DONOR"&&r!=="VOLUNTEER"))roles.delete("VOLUNTEER");if(!roles.size)roles.add("VOLUNTEER");
      const member=!!cid&&(p.campaignIds||[]).includes(cid);
      if(member&&!camps.includes((campaign(cid)||{}).name))camps.push((campaign(cid)||{}).name);
      return {donor:p,name:donorName(p),anonymous:!!p.anonymous,member,credit:p.anonymous?"":p.credit||"",roles:ROLES.map(x=>x[0]).filter(r=>roles.has(r)),gave:own.map(d=>({id:d.id,category:d.category,label:label(d),ram:ramLabel(d),qty:units(d),status:d.status})),helped:helped.map(d=>({id:d.id,label:label(d)})),campaigns:camps,rigs:inSnap.map(r=>r.name)};
    }).filter(x=>!cid||x.gave.length||x.helped.length||x.rigs.length||x.member);
    return people.sort((a,b)=>(a.anonymous-b.anonymous)||a.name.localeCompare(b.name,undefined,{sensitivity:"base"}));
  }
  function delivered(cid){return rigs().filter(r=>r.status==="DELIVERED"&&r.snapshot&&(!cid||r.campaignId===cid)).sort((a,b)=>String(b.deliveredAt).localeCompare(String(a.deliveredAt)))}
  function publicSummary(cid){
    const c=campaign(cid);if(!c)return null;const m=campaignModel(cid);
    const lines=[c.name,"Goal: "+c.goalPrimary+" computers (stretch "+c.goalStretch+"). Delivered: "+m.counts.delivered+". In progress: "+m.counts.active+".",""];
    delivered(cid).slice().reverse().forEach(r=>{const s=r.snapshot;lines.push(s.name+" · delivered "+s.deliveredAt);s.parts.forEach(p=>lines.push("  "+p.slotLabel+": "+([p.manufacturer,p.model].filter(Boolean).join(" ")||CAT_LABEL[p.category])+(p.ram?" "+p.ram:"")+" · "+p.donor.name));(r.photos||[]).filter(ph=>ph.consent).forEach(ph=>lines.push("  Photo: "+ph.url));lines.push("")});
    lines.push("Thank you to everyone who gave parts, time or a lift:");
    honour(cid).forEach(h=>lines.push("  "+h.name));
    return lines.join("\n");
  }


  /* ---------- workflow helpers: fill, finish-first planner, bulk receive, quick test ---------- */
  const STATUS_SCORE={RECEIVED:3,IN_TRANSIT:2,ARRANGED:1.5,PLEDGED:1};
  /* Optional part rating (0-100) supplied by the page from the hardware catalogue. Readiness always wins:
     the rating adds at most 4 points, less than the gap between two readiness steps. */
  let rater=null;
  function setRater(fn){rater=typeof fn==="function"?fn:null}
  function ratingOf(d){if(!rater)return null;return cached("rating:"+d.id,()=>{try{const v=rater(d);return v==null||!Number.isFinite(Number(v))?null:Number(v)}catch(_){return null}})}
  function partScore(d){const q=ratingOf(d);return (d.status==="RECEIVED"?(functional(d)?40:30):STATUS_SCORE[d.status]*10||0)+(units(d)!=null?2:0)+(d.condition==="PARTIAL"?-15:0)+(q==null?0:Math.min(4,Math.max(0,q/25)))}
  function stageOfDonation(d){return d.status==="RECEIVED"?(functional(d)?"tested":"received"):"pledged"}
  /* Plan, never write: for each required slot that is not satisfied, the best free part of the campaign that fits.
     Order CPU, board, RAM, cooler first, so later picks are checked against earlier ones. */
  // Only compare explicit dimensions or known platform limits. Unknowns remain for review.
  function fitIssue(k,d,one){
    const get=s=>s===k?d:one(s);
    const cpu=cpuInfo(get("CPU")),board=boardInfo(get("MOBO")),gpu=get("GPU");
    if(["CPU","MOBO"].includes(k)&&cpu&&board){
      if(cpu.socket&&board.socket&&cpu.socket!==board.socket)return cpu.socket+" does not fit "+board.socket;
      if(cpu.vendor==="AMD"&&cpu.series<=2&&/^(A520|B550)$/.test(board.chipset))return "Unsupported Ryzen generation";
    }
    if(["RAM","MOBO"].includes(k)){
      const t=ramType(get("RAM")),have=ramType(one("RAM"));
      if(t&&board?.ddr&&t!==board.ddr)return t+" but the board takes "+board.ddr;
      if(k==="RAM"&&have&&t&&have!==t)return "Would mix memory generations";
    }
    if(["COOLER","CPU"].includes(k)){
      const vendor=coolerSocket(get("COOLER"));
      if(cpu&&vendor&&vendor!==cpu.vendor)return "Wrong cooler mount";
    }
    if(["GPU","PSU"].includes(k)){
      const w=psuWatts(get("PSU")),min=gpuNeeds(gpu)?.min;
      if(min&&w&&w<min)return "Needs a "+min+"W supply";
    }
    const spec=x=>x?N(label(x)+" "+(x.specs||"")):"";
    const box=spec(get("CASE"));
    if(box&&["CASE","MOBO"].includes(k)){
      const sizes=t=>[...t.replace(/\b(?:MICRO|M) ATX\b/g,"MATX").replace(/\b(?:MINI )?ITX\b/g,"ITX").matchAll(/\b(ITX|MATX|ATX)\b/g)].map(m=>["ITX","MATX","ATX"].indexOf(m[1]));
      const limit=sizes(box),b=sizes(spec(get("MOBO")));
      if(limit.length&&b.length===1&&Math.max(...limit)<b[0])return "Board too large for this case";
    }
    if(box&&["CASE","GPU","COOLER"].includes(k)){
      for(const [slot,re] of [["GPU",/(?:GPU|VGA)(?: MAX| LENGTH| CLEARANCE)* (\d{2,3}) ?MM/],["COOLER",/COOLER(?: MAX| HEIGHT| CLEARANCE)* (\d{2,3}) ?MM/]]){
        if(k!==slot&&k!=="CASE")continue;
        const text=spec(get(slot)),max=box.match(re);
        const size=text.match(slot==="GPU"?/\bLENGTH (\d{2,3}) ?MM\b/:/\bHEIGHT (\d{2,3}) ?MM\b/)||
          (!/\b(?:FAN|FANS|RADIATOR)\b/.test(text)&&text.match(/\b(\d{2,3}) ?MM\b/));
        if(max&&size&&+size[1]>+max[1])return slot+" exceeds case clearance";
      }
    }
    return "";
  }
  // Whole sticks only. Compare packs of one generation, preferring stock on hand and little waste.
  function memoryPack(options,available,need,limit){
    const kinds=new Set(options.map(ramType).filter(Boolean));if(!kinds.size)kinds.add(null);
    let best=null;
    const cost=p=>[Math.max(0,need-p.gb),p.pending,Math.max(0,p.gb-need),p.count,-p.quality];
    for(const type of kinds){
      const dp=new Map([[0,{gb:0,count:0,pending:0,quality:0,picks:[]}]]);
      for(const d of options){
        if(ramType(d)&&ramType(d)!==type)continue;
        const g=stickGb(d),max=Math.min(available(d),Math.ceil(need/g),limit);
        for(const p of [...dp.values()]){
          for(let n=1;n<=max&&n+p.count<=limit&&p.gb+(n-1)*g<need;n++){
            const q={gb:p.gb+n*g,count:p.count+n,pending:p.pending+Number(d.status!=="RECEIVED"),quality:p.quality+partScore(d),picks:p.picks.concat({d,n})};
            const key=q.gb+":"+q.count;
            if(!dp.has(key)||better(cost(q),cost(dp.get(key))))dp.set(key,q);
          }
        }
      }
      for(const p of dp.values())if(!best||better(cost(p),cost(best)))best=p;
    }
    return best;
  }
  function better(a,b){for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]<b[i];return false}

  function fillPlan(rigId,options){
    const opt=options||{},prior=opt.planned||[],reserved=opt.reserved||new Map();
    const r=rig(rigId);if(!r)return {ok:false,reason:"Rig not found.",moves:[],skipped:[]};
    if(r.status==="DELIVERED")return {ok:false,reason:r.name+" is delivered.",moves:[],skipped:[]};
    const m=rigModel(r),taken=new Map(),moves=[],skipped=[];
    const one=k=>{const pm=moves.concat(prior).find(x=>x.slot===k);if(pm)return donation(pm.donationId);const x=m.allocs.find(y=>y.a.slot===k&&y.st.stage!=="blocked");return x?x.d:null};
    const freeNow=d=>Math.min(free(d),opt.hereOnly?Math.max(0,received(d)-allocated(d)):Infinity)-(reserved.get(d.id)||0)-(taken.get(d.id)||0);
    const order=["CPU","MOBO","RAM","COOLER"].concat(SLOTS.map(x=>x.k).filter(k=>!["CPU","MOBO","RAM","COOLER"].includes(k)));
    order.forEach(k=>{
      if(opt.onlySlot&&opt.onlySlot!==k)return;
      const s=m.slots.find(x=>x.k===k);if(!s||s.satisfied||prior.some(x=>x.slot===k))return;
      const proposedCpu=one("CPU"),proposedInfo=cpuInfo(proposedCpu);
      const effectiveMode=k==="GPU"&&(!r.modes||!r.modes.GPU||r.modes.GPU==="AUTO")&&proposedInfo?modeOf(r,SLOT.GPU,{igpu:r.igpu==="YES"?true:r.igpu==="NO"?false:proposedInfo.igpu}):s.mode;
      if(effectiveMode!=="REQUIRED")return;

      const fits=d=>fitIssue(k,d,one);
      if(!s.multi&&s.items.length){skipped.push({slot:k,l:s.l,reason:"Release the blocked assignment first"});return}
      const all=candidatesFor(r.id,k).map(x=>x.d).filter(d=>d.condition!=="PARTIAL"&&freeNow(d)>0&&!(k==="RAM"&&!stickGb(d)));
      const candidates=all.filter(d=>!fits(d));
      const pool=slot=>candidatesFor(r.id,slot).map(x=>x.d).filter(x=>x.condition!=="PARTIAL"&&freeNow(x)>0);
      // Avoid picking a CPU with no matching board or a GPU with no suitable supply.
      const peers={CPU:"MOBO",GPU:"PSU",MOBO:"RAM"};
      const peer=peers[k],choices=peer&&candidates.length>1&&!one(peer)&&m.required.some(s=>s.k===peer)?pool(peer):[];
      const noCard=k==="CPU"&&!one("GPU")&&r.igpu==="AUTO"&&!pool("GPU").length;
      const scores=new Map(candidates.map(d=>{
        const hasMate=!choices.length||choices.some(x=>!fitIssue(peer,x,s=>s===k?d:one(s)));
        const integrated=(noCard||opt.saveCards)&&k==="CPU"&&!one("GPU")&&r.igpu==="AUTO"&&(!r.modes?.GPU||r.modes.GPU==="AUTO")&&cpuInfo(d)?.igpu;
        const onHand=received(d)>allocated(d)+(reserved.get(d.id)||0)+(taken.get(d.id)||0);
        return [d,partScore(d)+(hasMate?200:0)+(integrated?50:0)+(onHand?75:0)+(opt.preference?.(d,k)||0)];
      }));
      const ok=candidates.sort((a,b)=>scores.get(b)-scores.get(a)||label(a).localeCompare(label(b)));
      const refused=all.filter(d=>fits(d)).map(d=>label(d)+": "+fits(d));
      if(k==="RAM"){
        const need=Math.max(0,r.ramTargetGb-(s.gb||0));
        const max=N(one("MOBO")?.specs).match(/\b([1248]) (?:X )?(?:DIMM|RAM SLOTS)/);
        const limit=max?Math.max(0,+max[1]-s.items.reduce((n,x)=>n+x.a.qty,0)):32;
        let pack=memoryPack(ok,freeNow,need,limit);
        // If even the entire pool falls short, also try sharing whole sticks.
        if(pack.gb<need&&opt.shareRam>1){
          const share=memoryPack(ok,freeNow,pack.gb/opt.shareRam,limit);
          if(share.gb)pack=share;
        }
        if(pack.gb<need){
          skipped.push({slot:k,l:s.l,reason:(ok.length?"not enough free memory to reach "+r.ramTargetGb+"GB":"no free memory with a known stick layout")+(refused.length?" ("+refused.join("; ")+")":"")});
          if(!opt.partial)return;
        }
        pack.picks.forEach(({d,n})=>moves.push({slot:k,l:s.l,donationId:d.id,label:label(d)+" · "+d.ramStickGb+"GB"+(ramType(d)?" "+ramType(d):"")+" per stick",donor:donorName(donor(d.donorId)),stage:stageOfDonation(d),status:d.status,qty:n}));return;
      }
      const best=ok[0];
      if(!best){skipped.push({slot:k,l:s.l,reason:refused.length?"nothing that fits ("+refused.join("; ")+")":"nothing free in this campaign"});return}
      taken.set(best.id,(taken.get(best.id)||0)+1);
      moves.push({slot:k,l:s.l,donationId:best.id,label:label(best),donor:donorName(donor(best.donorId)),stage:stageOfDonation(best),status:best.status,qty:1,rating:ratingOf(best)});
    });
    return {ok:true,rigId,rigName:r.name,moves,skipped};
  }
  // A second memory stick or a high-rated case must not outweigh the actual processor and graphics.
  function coreStrength(m,moves){
    return ["CPU","GPU"].reduce((sum,k)=>{
      if(m.rig.modes?.[k]==="OFF")return sum;
      const d=m.allocs.find(x=>x.a.slot===k&&x.st.stage!=="blocked")?.d||donation(moves.find(x=>x.slot===k)?.donationId);
      return sum+(d?(ratingOf(d)??50):0);
    },0);
  }
  function balancedPlan(cid,hereOnly=false){
    return withCache(()=>cached("balance:"+cid+":"+hereOnly,()=>{
      const rows=campaignRigs(cid).filter(r=>r.status!=="DELIVERED").map(r=>({rigId:r.id,name:r.name,m:rigModel(r)}));
      const strength=row=>coreStrength(row.m,row.moves||[]);
      const weak=(a,b)=>strength(a)-strength(b)||a.name.localeCompare(b.name);
      const order=["CPU","MOBO","RAM","COOLER",...SLOTS.map(x=>x.k).filter(k=>!["CPU","MOBO","RAM","COOLER"].includes(k))];
      const initial=campaignDonations(cid).filter(d=>free(d)&&allocatable(d)&&d.condition!=="PARTIAL");
      const usable=d=>hereOnly?Math.min(free(d),Math.max(0,received(d)-allocated(d))):free(d);
      const cards=initial.filter(d=>d.category==="GPU").reduce((n,d)=>n+usable(d),0);
      const scarce=rows.filter(row=>row.m.missing.some(s=>s.k==="GPU")).length>cards;
      const part=(row,k)=>row.m.allocs.find(x=>x.a.slot===k&&x.st.stage!=="blocked")?.d||donation(row.moves.find(x=>x.slot===k)?.donationId);
      function trial(priority,protect=false){
        const reserved=new Map(),work=rows.map(x=>({...x,moves:[],skipped:[]})),sequence=[];
        function take(row,onlySlot,preference,shareRam){
          const p=fillPlan(row.rigId,{onlySlot,planned:row.moves,reserved,partial:true,hereOnly,
            saveCards:protect&&scarce,preference,shareRam});
          for(const mv of p.moves){
            const d=donation(mv.donationId),used=reserved.get(d.id)||0;
            mv.stage=received(d)>=allocated(d)+used+mv.qty?(functional(d)?"tested":"received"):"pledged";
            mv.rigId=row.rigId;mv.rigName=row.name;
            row.moves.push(mv);sequence.push(mv);reserved.set(d.id,used+mv.qty);
          }
          row.skipped.push(...p.skipped);
        }
        for(const id of priority)take(work.find(r=>r.rigId===id));
        const rest=work.filter(x=>!priority.includes(x.rigId));
        for(const slot of order){
          const queue=rest.filter(row=>row.m.missing.some(s=>s.k===slot));
          if(!queue.length)continue;
          if(!protect){for(const row of queue.sort(weak))take(row,slot);continue}
          // Let constrained rigs choose first. Preserve versatile stock for other sockets, cases and power limits.
          const demand=new Map(),options=new Map();
          for(const row of queue){
            const pool=candidatesFor(row.rigId,slot).map(x=>x.d).filter(d=>d.condition!=="PARTIAL"&&usable(d)>(reserved.get(d.id)||0)&&
              (slot!=="RAM"||stickGb(d))&&!fitIssue(slot,d,k=>part(row,k)));
            options.set(row,pool);
            for(const d of pool)demand.set(d,(demand.get(d)||0)+1);
          }
          queue.sort((a,b)=>options.get(a).length-options.get(b).length||weak(a,b));
          for(const [i,row] of queue.entries()){
            const prefer=d=>{
              const contested=(demand.get(d)||0)>usable(d)-(reserved.get(d.id)||0);
              return contested?-6:0;
            };
            take(row,slot,prefer,slot==="RAM"?queue.length-i:1);
            for(const d of options.get(row))demand.set(d,demand.get(d)-1);
          }
        }
        let here=0,complete=0,missing=0,waiting=0;
        for(const row of work){
          row.pending=row.m.pledged.length+row.moves.filter(x=>x.stage==="pledged").length;
          row.conflict=row.m.warnings.some(x=>x.level==="fail")||row.m.required.some(s=>s.items.some(x=>x.d.condition==="PARTIAL"));
          row.covered=!row.skipped.length&&!row.conflict&&(row.m.allocs.length>0||row.moves.length>0);
          row.here=row.covered&&!row.pending;
          complete+=Number(row.covered);here+=Number(row.here);missing+=row.skipped.length;waiting+=row.pending;
        }
        // Lexicographic comparison: completion, then coverage, then lift the weakest without sacrificing a working PC.
        const gaps=work.map(row=>row.skipped.length).sort((a,b)=>b-a);
        const memory=work.map(row=>{
          const s=row.m.slots.find(x=>x.k==="RAM");
          const gb=(s.gb||0)+row.moves.filter(x=>x.slot==="RAM").reduce((n,x)=>n+x.qty*stickGb(donation(x.donationId)),0);
          return s.mode==="REQUIRED"?-Math.min(1,gb/row.m.rig.ramTargetGb):-1;
        }).sort((a,b)=>b-a);
        const levels=work.map(row=>-strength(row)).sort((a,b)=>b-a);
        return {work,here,complete,sequence,rank:[-here,-complete,missing,waiting,...gaps,...memory,...levels]};
      }
      let best=trial([]);
      const compare=next=>{if(better(next.rank,best.rank))best=next};
      if(rows.length>1&&best.sequence.length){
        compare(trial([],true));
        if(best.here<rows.length){
          const near=rows.slice().sort((a,b)=>a.m.pledged.length-b.m.pledged.length||a.m.missing.length-b.m.missing.length||weak(a,b)).map(x=>x.rigId);
          for(const id of near.slice(0,12)){
            compare(trial([id,...near.filter(k=>k!==id)]));
            compare(trial([id],true));
          }
        }
      }
      // Improve only the preview. Equal-stage swaps preserve completion, stock use and the arrival queue.
      for(const slot of ["GPU","CPU"]){
        const pairs=best.work.filter(row=>row.moves.some(m=>m.slot===slot));
        for(const [i,a] of pairs.entries())for(const b of pairs.slice(i+1)){
          const x=a.moves.find(m=>m.slot===slot),y=b.moves.find(m=>m.slot===slot);
          if(x.stage!==y.stage||x.rating==null||y.rating==null||x.rating===y.rating)continue;
          const delta=strength(a)-strength(b),diff=x.rating-y.rating;
          if(Math.abs(delta-2*diff)>=Math.abs(delta))continue;
          const dx=donation(x.donationId),dy=donation(y.donationId);
          if(slot==="CPU"&&cpuInfo(dx)?.igpu!==cpuInfo(dy)?.igpu)continue;
          if([dx,dy].some(d=>received(d)>allocated(d)&&received(d)<cap(d)))continue;
          if(fitIssue(slot,dx,k=>part(b,k))||fitIssue(slot,dy,k=>part(a,k)))continue;
          const swap={...x};
          Object.assign(x,y,{rigId:a.rigId,rigName:a.name});
          Object.assign(y,swap,{rigId:b.rigId,rigName:b.name});
        }
      }
      const result=best.work.map(row=>{
        const {m,...out}=row,cpu=part(row,"CPU"),gpu=part(row,"GPU");
        const reasons=[];
        if(m.missing.some(s=>s.k==="GPU")&&!gpu&&!row.skipped.some(s=>s.slot==="GPU"))reasons.push("Integrated graphics saves a card for another rig.");
        if(row.moves.some(x=>x.slot==="GPU")&&cpu&&ratingOf(cpu)!=null&&best.work.some(t=>t!==row&&part(t,"CPU")&&ratingOf(part(t,"CPU"))>ratingOf(cpu)&&part(t,"GPU")&&ratingOf(part(t,"GPU"))!=null&&ratingOf(gpu)>ratingOf(part(t,"GPU"))))reasons.push("The stronger card goes with the weaker CPU.");
        if(row.moves.some(x=>x.slot==="RAM"))reasons.push("RAM target "+m.rig.ramTargetGb+" GB.");
        if(row.conflict)reasons.push("Review the assigned hardware before assembly.");
        if(row.skipped.length)reasons.push("Still needed · "+row.skipped.map(x=>x.l).join(", ")+".");
        const anchors=["CPU","GPU"].flatMap(k=>{
          const d=part(row,k);
          return d&&!row.moves.some(x=>x.slot===k)&&m.rig.modes?.[k]!=="OFF"?[label(d)]:[];
        });
        return {...out,reasons,anchors};
      });
      return {ok:true,rows:result,here:best.here,complete:best.complete,moves:best.sequence,skipped:result.flatMap(row=>row.skipped.map(x=>({...x,rigName:row.name})))};
    }));
  }
  function applyBalanced(cid,moves,selected=moves){
    if(!Array.isArray(moves)||!Array.isArray(selected)||!selected.length)return fail("Select a part first.");
    const fresh=balancedPlan(cid).moves;
    const same=(a,b)=>b&&a.rigId===b.rigId&&a.slot===b.slot&&a.donationId===b.donationId&&a.qty===b.qty&&a.label===b.label&&a.stage===b.stage&&a.status===b.status&&a.rating===b.rating;
    if(fresh.length!==moves.length||fresh.some((x,i)=>!same(x,moves[i])))return fail("The available parts changed. Review the new suggestion before assigning.");
    const chosen=fresh.filter(a=>selected.some(b=>same(a,b)));
    if(chosen.length!==selected.length)return fail("Selection changed. Review the plan again.");
    return commit(L=>{
      for(const mv of chosen){
        const d=byId(L.goodwillDonations,mv.donationId),r=byId(L.goodwillRigs,mv.rigId);
        if(!d||!r||allocCheck(d,r,mv.slot,mv.qty))return fail("The available parts changed. Nothing was assigned.");
        const one=k=>rigAllocations(r).find(x=>x.a.slot===k&&x.st.stage!=="blocked")?.d;
        const reason=fitIssue(mv.slot,d,one);
        if(reason)return fail(reason);
        pushAlloc(L,d.id,r.id,mv.slot,mv.qty);
      }
      return {ok:true,value:chosen.length};
    });
  }

  // Swaps are separate opt-in operations. Never disturb an assembled or delivered computer.
  function exchanges(cid){
    const rows=campaignRigs(cid).filter(r=>["COLLECTING","PLANNED"].includes(r.status)).map(rigModel);
    const score=m=>coreStrength(m,[]),out=[];
    for(const [i,a] of rows.entries())for(const b of rows.slice(i+1)){
      for(const slot of ["GPU","MOBO","PSU","CASE","COOLER"]){
        const item=m=>m.allocs.find(x=>x.a.slot===slot&&x.st.stage!=="blocked"&&x.a.qty===1);
        const x=item(a),y=item(b);if(!x||!y||x.d.id===y.d.id||x.st.stage!==y.st.stage)continue;
        const issue=(m,d)=>fitIssue(slot,d,k=>m.allocs.find(t=>t.a.slot===k&&t.st.stage!=="blocked")?.d);
        if(issue(a,y.d)||issue(b,x.d))continue;
        const fixes=issue(a,x.d)||issue(b,y.d);
        const delta=score(a)-score(b),diff=(ratingOf(x.d)||0)-(ratingOf(y.d)||0);
        const gain=Math.abs(delta)-Math.abs(delta-2*diff);
        if(!fixes&&(slot!=="GPU"||!(gain>0)||ratingOf(x.d)==null||ratingOf(y.d)==null))continue;
        out.push({slot,left:x.a.id,right:y.a.id,a:a.rig.id,b:b.rig.id,
          label:a.rig.name+" · "+label(x.d)+" ↔ "+b.rig.name+" · "+label(y.d),
          reason:fixes?"Resolve a compatibility conflict":"Narrow the performance gap"});
      }
    }
    return out;
  }
  function applyExchange(cid,offer){
    const swap=exchanges(cid).find(x=>offer&&x.left===offer.left&&x.right===offer.right&&x.a===offer.a&&x.b===offer.b&&x.label===offer.label);
    if(!swap)return fail("Parts changed. Preview the exchange again.");
    return commit(L=>{
      for(const [key,from,to] of [[swap.left,swap.a,swap.b],[swap.right,swap.b,swap.a]]){
        const d=L.goodwillDonations.find(d=>d.campaignId===cid&&d.allocations.some(a=>a.id===key&&a.rigId===from));
        if(!d)return fail("Assignment changed.");
        d.allocations.find(a=>a.id===key&&a.rigId===from).rigId=to;d.updatedAt=now();
      }
      return {ok:true};
    });
  }
  /* Apply a plan as one save: every move is re-checked against the live data, and if any fails nothing is saved. */
  function applyFill(rigId,moves){
    const r=rig(rigId);if(!r)return fail("Rig not found.");
    if(!Array.isArray(moves)||!moves.length)return fail("Nothing to assign.");
    const current=fillPlan(rigId).moves;
    if(moves.some(m=>!current.some(x=>x.donationId===m.donationId&&x.slot===m.slot&&x.qty===m.qty)))return fail("Available parts changed. Review this rig again.");
    return commit(L=>{
      const rr=byId(L.goodwillRigs,rigId);let n=0;
      for(const mv of moves){const d=byId(L.goodwillDonations,mv.donationId);if(!d)return fail("A planned part no longer exists. Nothing was assigned.");
        const why=allocCheck(d,rr,mv.slot,mv.qty);if(why)return fail(label(d)+": "+why+" Nothing was assigned.");
        pushAlloc(L,d.id,rigId,mv.slot,Math.floor(Number(mv.qty)||1));n++}
      return {ok:true,value:n};
    });
  }
  // Read-only operational summary. Count snapshot units, never current stock or nominations.
  function campaignReview(cid){
    const timeline=[],add=(date,label,r)=>timeline.push({date,label,rigId:r.id,name:r.name});
    for(const r of campaignRigs(cid)){
      if(r.status==="DELIVERED"){
        if(!r.service?.follow?.working&&followUpDay(r))add(followUpDay(r),r.service?.follow?.issue?"Open issue":"Follow up",r);
      }else if(r.service?.planned)add(r.service.planned,r.service.sent?"In transit":"Handover",r);
      else if(daysSince(r.updatedAt)>=7)add(String(r.updatedAt).slice(0,10),"No change for "+daysSince(r.updatedAt)+" days",r);
    }
    timeline.sort((a,b)=>a.date.localeCompare(b.date));
    const archive=delivered(),parts=archive.flatMap(r=>r.snapshot.parts||[]);
    const handed=new Set(archive.map(r=>r.id));
    const recipients=(root.PN_GOODWILL_CANDIDATES?.list()||[]).filter(c=>c.status==="DELIVERED"&&handed.has(c.rigId)).length;
    return {timeline,computers:archive.length,recipients,units:parts.reduce((n,p)=>n+(Number(p.qty)||1),0),
      donors:new Set(parts.map(x=>x.donor?.id).filter(Boolean)).size};
  }
  function daysSince(iso){const t=Date.parse(iso||"");return Number.isFinite(t)?Math.max(0,Math.floor((Date.now()-t)/864e5)):null}
  /* Which rig to finish first, and what blocks each one. */
  function finishPlan(cid){
    const shared=balancedPlan(cid);
    const active=campaignRigs(cid).filter(r=>r.status!=="DELIVERED").map(rigModel);
    const rows=active.map(m=>{
      const plan=shared.rows.find(x=>x.rigId===m.rig.id);
      const missing=m.missing.flatMap(s=>{
        const move=plan.moves.find(x=>x.slot===s.k),skip=plan.skipped.find(x=>x.slot===s.k);
        return move||skip?[{slot:s.k,l:s.l,fill:!!move&&!skip,move}]:[];
      });
      const pending=m.required.filter(s=>s.satisfied&&s.stage==="pledged").map(s=>({slot:s.k,l:s.l,items:s.items.filter(x=>x.st.stage==="pledged").map(x=>({donationId:x.d.id,label:label(x.d),donor:donorName(donor(x.d.donorId)),status:x.d.status,days:daysSince(x.d.createdAt)}))}));
      const untested=m.required.filter(s=>s.satisfied&&s.stage==="received").map(s=>({slot:s.k,l:s.l}));
      const hard=missing.filter(x=>!x.fill).length;
      const issue=m.warnings.find(x=>x.level==="fail");
      const action=issue?issue.text:m.canDeliver?"Ready for delivery. Confirm the handover.":hard?"Find the missing parts below.":plan.moves.length?"Review the available parts below.":pending.length?"Confirm the outstanding arrivals.":untested.length?"Test the received parts.":m.next;
      return {action,rigId:m.rig.id,name:m.rig.name,status:m.rig.status,required:m.required.length,missing,pending,untested,fillCount:plan.moves.length,score:issue?1000:m.canDeliver?-10:hard*10+missing.filter(x=>x.fill).length*2+pending.length*3+untested.length};
    }).sort((a,b)=>a.score-b.score||String(a.name).localeCompare(String(b.name)));
    return {rows,first:rows[0]||null};
  }
  function receiveCore(L,id,date){const z=byId(L.goodwillDonations,id);if(!z)return "not found";if(z.status==="DECLINED")return "declined";const u=units(z),have=z.receivedQty||0,n=u==null?1:u-have;if(!(n>0))return "already here";
    if(INCOMING.has(z.status))z.preArrivalStatus=z.status;z.receivedQty=have+n;z.receivedDate=dateOrEmpty(date)||today();z.status="RECEIVED";z.updatedAt=now();return null}
  /* A whole drop-off at once: every listed donation arrives in full, in one save. */
  function receiveMany(ids,date){
    const list=(ids||[]).filter((v,i,a)=>v&&a.indexOf(v)===i);if(!list.length)return fail("Tick at least one part.");
    for(const id of list){const d=donation(id);if(!d)return fail("A part was not found.");if(d.status==="DECLINED")return fail(label(d)+" was declined.");if(d.status==="RECEIVED"&&received(d)>=cap(d))return fail(label(d)+" is already here.")}
    return commit(L=>{for(const id of list){const why=receiveCore(L,id,date);if(why)return fail(label(byId(L.goodwillDonations,id))+": "+why+".")}return {ok:true,value:list.length}});
  }
  const OUTSTANDING=new Set(["POTENTIAL","PLEDGED","ARRANGED","IN_TRANSIT"]);
  /* Everything a person still has to bring: possible, pledged, arranged or in transit, including the rest of a partial arrival. */
  function outstandingByDonor(cid){
    const out=new Map();campaignDonations(cid).filter(d=>OUTSTANDING.has(d.status)&&!frozen(d)).forEach(d=>{const k=d.donorId||"";if(!out.has(k))out.set(k,{donorId:k,name:donorName(donor(k)),items:[]});out.get(k).items.push(d)});
    return [...out.values()].sort((a,b)=>a.name.localeCompare(b.name));
  }
  /* A drop-off from one person. Each item: {id, qty (units, or sticks for RAM), ramStickGb?, manufacturer?, model?, condition?, conditionNote?, awaitTest}.
     Quantities can be partial; an unknown quantity becomes what actually arrived. Nothing is ever marked as tested here. All or nothing. */
  function receiveDropoff(donorId,date,items){
    const list=(items||[]).filter(x=>x&&x.id);if(!list.length)return fail("Tick at least one part that arrived.");
    if(new Set(list.map(x=>x.id)).size!==list.length)return fail("A part is listed twice.");
    const day=dateOrEmpty(date)||today(),plans=[];
    for(const x of list){
      const d=donation(x.id);if(!d)return fail("A part was not found.");
      if(d.donorId!==donorId)return fail(label(d)+" belongs to someone else.");
      if(!OUTSTANDING.has(d.status))return fail(label(d)+" is not outstanding ("+STATUS_LABEL[d.status].toLowerCase()+").");
      if(frozen(d))return fail(label(d)+" is in a delivered rig.");
      const n=Math.floor(Number(x.qty));if(!(n>0))return fail("Enter how many of "+label(d)+" arrived.");
      const u=units(d),have=d.receivedQty||0;
      const next={receivedQty:have+n,receivedDate:day};
      if(d.category==="RAM"){
        if(u==null){next.ramSticks=have+n;const per=numOrNull(x.ramStickGb)||(d.ramTotalGb&&(d.ramTotalGb/(have+n))%1===0?d.ramTotalGb/(have+n):null);if(per)next.ramStickGb=per}
        else if(have+n>u)next.ramSticks=have+n;
        if(numOrNull(x.ramStickGb)&&!d.ramStickGb)next.ramStickGb=numOrNull(x.ramStickGb);
      }else if(u==null||have+n>u)next.qty=have+n;
      const total=d.category==="RAM"?(next.ramSticks||u):(next.qty||u);
      next.status=total!=null&&have+n>=total?"RECEIVED":(d.status==="POTENTIAL"?"PLEDGED":d.status);
      if(next.status==="RECEIVED"&&INCOMING.has(d.status))next.preArrivalStatus=d.status;
      if(x.manufacturer!==undefined)next.manufacturer=x.manufacturer;
      if(x.model!==undefined)next.model=x.model;
      if(x.condition!==undefined)next.condition=x.condition;
      if(x.conditionNote!==undefined)next.conditionNote=x.conditionNote;
      if(x.awaitTest!==false&&d.test==="NOT_TESTED")next.test="PENDING";
      const z=normDonation(next,d);if(!z.model&&!z.manufacturer&&!z.specs&&!z.notes)return fail("Keep a name for "+label(d)+".");
      if(allocated(d)>cap(z))return fail(label(d)+" is assigned more often than what arrived.");
      plans.push(z);
    }
    return commit(L=>{plans.forEach(z=>{const i=L.goodwillDonations.findIndex(y=>y.id===z.id);L.goodwillDonations[i]=strip(z)});return {ok:true,value:plans.length}});
  }
  function incomingByDonor(cid){
    const out=new Map();campaignDonations(cid).filter(d=>INCOMING.has(d.status)).forEach(d=>{const k=d.donorId||"";if(!out.has(k))out.set(k,{donorId:k,name:donorName(donor(k)),items:[]});out.get(k).items.push(d)});
    return [...out.values()].sort((a,b)=>a.name.localeCompare(b.name));
  }
  /* Quick test result from the bench. PASSED/FAILED only; a failed part is blocked until repaired. */
  function setTest(id,result){
    const d=donation(id);if(!d)return fail("Part not found.");
    if(!["PASSED","FAILED","NOT_TESTED"].includes(result))return fail("Unknown test result.");
    if(received(d)<1)return fail("It has not arrived yet, so it cannot be tested.");
    return updateDonation(id,{test:result});
  }
  /* Pledges waiting longer than `days`, grouped by person (private: for the owner only). */
  function chaseList(cid,days){
    const min=days==null?7:days;
    return incomingByDonor(cid).map(g=>({donorId:g.donorId,name:g.name,items:g.items.map(d=>({id:d.id,label:label(d),status:d.status,days:daysSince(d.createdAt),allocated:allocated(d)>0})).filter(x=>x.days!=null&&x.days>=min)}))
      .filter(g=>g.items.length).sort((a,b)=>Math.max(...b.items.map(x=>x.days))-Math.max(...a.items.map(x=>x.days)));
  }
  const PLURAL={CPU:"CPUs",MOBO:"motherboards",COOLER:"CPU coolers",DRIVE:"system drives (SSD)",PSU:"power supplies",CASE:"cases",GPU:"graphics cards",MONITOR:"monitors",KEYBOARD:"keyboards",MOUSE:"mice",DISPLAY_CABLE:"display cables (HDMI/DVI/VGA)",POWER_CABLE:"power cables"};
  const SINGULAR={CPU:"CPU",MOBO:"motherboard",COOLER:"CPU cooler",DRIVE:"system drive (SSD)",PSU:"power supply",CASE:"case",GPU:"graphics card",MONITOR:"monitor",KEYBOARD:"keyboard",MOUSE:"mouse",DISPLAY_CABLE:"display cable (HDMI/DVI/VGA)",POWER_CABLE:"power cable"};
  const SR={CPU:["procesor","procesora"],MOBO:["matična ploča","matične ploče"],COOLER:["kuler za procesor","kulera za procesor"],DRIVE:["SSD disk","SSD diska"],PSU:["napajanje","napajanja"],CASE:["kućište","kućišta"],GPU:["grafička kartica","grafičke kartice"],MONITOR:["monitor","monitora"],KEYBOARD:["tastatura","tastature"],MOUSE:["miš","miša"],DISPLAY_CABLE:["kabl za monitor (HDMI/DVI/VGA)","kabla za monitor (HDMI/DVI/VGA)"],POWER_CABLE:["strujni kabl","strujna kabla"]};
  /* A shareable "what we still need" post. Only part types and counts: no names, no notes. */
  function needsPost(cid,lang){
    const c=campaign(cid);if(!c)return "";const m=campaignModel(cid),gaps=m.shortages.filter(x=>x.gap>0);
    const link=(c.links||[])[0];
    if(lang==="sr"){
      const lines=gaps.map(x=>x.detail?"• "+(x.ram?"RAM":SR[x.k]?.[0]||x.l)+" — "+x.detail:"• "+x.gap+" × "+(SR[x.k]?SR[x.k][x.gap>1?1:0]:x.l.toLowerCase()));
      return [c.name+": sklapamo računare za decu čije porodice ne mogu da ih priušte.","Do sada: "+m.counts.active+" u izradi, "+m.counts.delivered+" isporučeno (cilj "+c.goalPrimary+")."].concat(gaps.length?["","Još nam treba:"].concat(lines,["","Polovni delovi su sasvim u redu. Ako imate nešto od ovoga u fioci, javite se. Hvala!"]):["","Trenutno imamo sve delove za planirane računare. Hvala svima!"]).concat(link?[link.url]:[]).join("\n");
    }
    const lines=gaps.map(x=>x.detail?"• "+x.l+" — "+x.detail:"• "+x.gap+" "+(x.gap>1?(PLURAL[x.k]||x.l.toLowerCase()):(SINGULAR[x.k]||x.l.toLowerCase())));
    return [c.name+": we build computers for children whose families cannot afford one.","So far: "+m.counts.active+" in progress, "+m.counts.delivered+" delivered (goal "+c.goalPrimary+")."].concat(gaps.length?["","We still need:"].concat(lines,["","Used parts are perfectly fine. If any of this is sitting in a drawer, get in touch. Thank you!"]):["","Right now we have every part for the planned computers. Thank you all!"]).concat(link?[link.url]:[]).join("\n");
  }
  /* Thank-you drafts for one delivered rig: one per named contributor (anonymous donors are skipped, we have no name to write to). */
  function thankYous(rigId,lang){
    const r=rig(rigId);if(!r||!r.snapshot)return [];const s=r.snapshot;
    const by=new Map();s.parts.forEach(p=>{if(p.donor&&p.donor.id&&!p.donor.anonymous){if(!by.has(p.donor.id))by.set(p.donor.id,{name:p.donor.name,gave:[],helped:[]});by.get(p.donor.id).gave.push(([p.manufacturer,p.model].filter(Boolean).join(" ")||CAT_LABEL[p.category]))}
      (p.helpers||[]).forEach(h=>{if(h.anonymous||!h.id)return;if(!by.has(h.id))by.set(h.id,{name:h.name,gave:[],helped:[]});by.get(h.id).helped.push(([p.manufacturer,p.model].filter(Boolean).join(" ")||CAT_LABEL[p.category]))})});
    return [...by.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>{
      const first=String(x.name).split(/\s+/)[0];const list=a=>a.length<=1?a.join(""):a.slice(0,-1).join(", ")+(lang==="sr"?" i ":" and ")+a[a.length-1];
      const text=lang==="sr"
        ?"Zdravo "+first+",\n\n"+s.name+" je isporučen "+s.deliveredAt+". "+(x.gave.length?"Tvoj"+(x.gave.length>1?"i delovi":" deo")+" ("+list(x.gave)+") "+(x.gave.length>1?"su":"je")+" sada u računaru":"Tvoja pomoć oko "+list(x.helped)+" je pomogla da sklopimo računar")+" koji je dobilo dete čija porodica ne može da ga priušti.\n\nHvala ti od srca."+(s.campaignName?"\n\n"+s.campaignName:"")
        :"Hi "+first+",\n\n"+s.name+" was delivered on "+s.deliveredAt+". "+(x.gave.length?"Your "+list(x.gave)+" "+(x.gave.length>1?"are":"is")+" now part of the computer":"Your help bringing "+list(x.helped)+" helped us build the computer")+" given to a child whose family could not afford one.\n\nThank you, truly."+(s.campaignName?"\n\n"+s.campaignName:"");
      return {name:x.name,text};
    });
  }
  const SEED_KIND="PN_GOODWILL_CAMPAIGN_SEED";
  function readSeed(raw){
    let s=raw;if(typeof raw==="string"){try{s=JSON.parse(raw)}catch(_){return {error:"The file is not valid JSON."}}}
    if(!s||s.kind!==SEED_KIND||!s.campaign||!s.campaign.seedKey)return {error:"This is not a GOODWILL campaign file."};
    const keys=new Set(),dup=[];[].concat([s.campaign],s.donors||[],s.donations||[],s.rigs||[]).forEach(x=>{if(!x||!x.seedKey)dup.push("a record without seedKey");else if(keys.has(x.seedKey))dup.push(x.seedKey);else keys.add(x.seedKey)});
    if(dup.length)return {error:"Duplicate or missing keys in the file: "+dup.slice(0,5).join(", ")};
    return {seed:s};
  }
  function planSeed(raw){
    const r=readSeed(raw);if(r.error)return {ok:false,reason:r.error};const s=r.seed;
    const findKey=(list,k)=>list.find(x=>x.seedKey===k)||null;
    const existingC=findKey(campaigns(),s.campaign.seedKey)||campaigns().find(x=>!x.seedKey&&x.name.toLowerCase()===String(s.campaign.name||"").toLowerCase())||null;
    const plan={ok:true,campaign:{name:s.campaign.name,exists:!!existingC},donors:{create:[],existing:[],linked:[]},donations:{create:[],existing:[]},rigs:{create:[],existing:[]},allocations:{create:[],skipped:[]},seed:s};
    (s.donors||[]).forEach(d=>{const hit=findKey(donors(),d.seedKey);if(hit)plan.donors.existing.push(d.name);else{const byName=d.name&&donors().find(x=>!x.seedKey&&x.name.toLowerCase()===String(d.name).toLowerCase());if(byName)plan.donors.linked.push(d.name);else plan.donors.create.push(d.name)}});
    const donorKeys=new Set((s.donors||[]).map(d=>d.seedKey));
    (s.donations||[]).forEach(d=>{if(!donorKeys.has(d.donor)){plan.donations.existing.push("(skipped: unknown donor) "+(d.model||d.category));return}(findKey(donations(),d.seedKey)?plan.donations.existing:plan.donations.create).push((d.manufacturer?d.manufacturer+" ":"")+(d.model||CAT_LABEL[d.category]||d.category))});
    const sim={};(s.donations||[]).forEach(d=>{const live=findKey(donations(),d.seedKey);sim[d.seedKey]={cap:live?cap(live):cap(normDonation(d)),used:live?allocated(live):0,d:live||normDonation(d)}});
    (s.rigs||[]).forEach(rg=>{const live=findKey(rigs(),rg.seedKey);(live?plan.rigs.existing:plan.rigs.create).push(rg.name);
      if(live)return;const seen=new Set();
      (rg.alloc||[]).forEach(a=>{const t=sim[a.donation],q=Math.max(1,Math.floor(Number(a.qty)||1)),slot=SLOT[a.slot],why=!t?"unknown part "+a.donation:!slot?"unknown slot "+a.slot:!slotAccepts(a.slot,t.d)?CAT_LABEL[t.d.category]+" does not go in "+slot.l:blockReason(t.d)?blockReason(t.d):t.d.category==="RAM"&&!units(t.d)?"stick layout unknown":t.used+q>t.cap?"not enough left":(!slot.multi&&!slot.ram&&seen.has(a.slot))?"slot already filled":"";
        if(why)plan.allocations.skipped.push(rg.name+" "+(slot?slot.l:a.slot)+": "+why);else{t.used+=q;seen.add(a.slot);plan.allocations.create.push(rg.name+" "+slot.l+" ← "+label(t.d))}});
    });
    return plan;
  }
  function previewSeed(raw){const p=planSeed(raw);if(!p.ok)return p;const out=Object.assign({},p);delete out.seed;return out}
  function applySeed(raw){
    const plan=planSeed(raw);if(!plan.ok)return plan;const s=plan.seed;
    const res=commit(L=>{
      const findKey=(list,k)=>list.find(x=>x.seedKey===k)||null;
      let c=findKey(L.goodwillCampaigns,s.campaign.seedKey);
      if(!c){c=L.goodwillCampaigns.find(x=>!x.seedKey&&x.name.toLowerCase()===String(s.campaign.name||"").toLowerCase())||null;if(c){c.seedKey=s.campaign.seedKey;if(!c.links.length)c.links=normCampaign(s.campaign).links;c.updatedAt=now()}}
      if(!c){c=strip(normCampaign(s.campaign));c.seedKey=s.campaign.seedKey;L.goodwillCampaigns.push(c)}
      const dmap={};
      (s.donors||[]).forEach(d=>{let hit=findKey(L.goodwillDonors,d.seedKey);if(!hit&&d.name){hit=L.goodwillDonors.find(x=>!x.seedKey&&x.name.toLowerCase()===String(d.name).toLowerCase());if(hit){hit.seedKey=d.seedKey;hit.updatedAt=now()}}if(!hit){hit=strip(normDonor(d));hit.seedKey=d.seedKey;L.goodwillDonors.push(hit)}dmap[d.seedKey]=hit.id});
      const imap={};
      (s.donations||[]).forEach(d=>{let hit=findKey(L.goodwillDonations,d.seedKey);if(!hit){if(!dmap[d.donor])return;const x=Object.assign({},d,{campaignId:c.id,donorId:dmap[d.donor],helperIds:(d.helpers||[]).map(h=>dmap[h]).filter(Boolean),allocations:[]});delete x.donor;delete x.helpers;hit=strip(normDonation(x));hit.seedKey=d.seedKey;L.goodwillDonations.push(hit)}imap[d.seedKey]=hit});
      (s.rigs||[]).forEach(rg=>{if(findKey(L.goodwillRigs,rg.seedKey))return;
        const r=strip(normRig(Object.assign({},rg,{campaignId:c.id,status:"PLANNED",snapshot:null})));r.seedKey=rg.seedKey;L.goodwillRigs.push(r);const seen=new Set();
        (rg.alloc||[]).forEach(a=>{const d=imap[a.donation],q=Math.max(1,Math.floor(Number(a.qty)||1)),slot=SLOT[a.slot];if(!d||!slot||!slotAccepts(a.slot,d)||blockReason(d)||(d.category==="RAM"&&!units(d))||allocated(d)+q>cap(d)||(!slot.multi&&!slot.ram&&seen.has(a.slot)))return;seen.add(a.slot);d.allocations=(d.allocations||[]).concat({id:uid("gwa"),rigId:r.id,slot:a.slot,qty:q,at:now()});d.updatedAt=now();if(r.status==="PLANNED")r.status="COLLECTING"});
      });
      return {ok:true,value:c};
    });
    if(!res.ok)return res;
    const out=Object.assign({},plan,{ok:true,campaignId:res.value&&res.value.id||(campaigns().find(x=>x.seedKey===s.campaign.seedKey)||{}).id});delete out.seed;return out;
  }

  /* ---------- campaign update files ----------
     {kind:"PN_GOODWILL_CAMPAIGN_UPDATE",version:1,campaign:"<campaign seedKey>",label,
      donors:[{seedKey,name,roles,credit,member}],      new people, or roles/credit/membership added to people already here (never removed)
      donations:[{seedKey,donor,category,...}],           new donations; skipped when the person already has that part type here
      changes:[{donation:"<seedKey>",expect:{...},set:{...}}]}  edits applied only while the record still matches "expect" */
  const UPDATE_KIND="PN_GOODWILL_CAMPAIGN_UPDATE";
  const CHANGE_FIELDS=["manufacturer","model","specs","qty","qtyNote","status","method","dispatchDate","dispatchedDate","collectionDate","condition","conditionNote","notes"];
  const blank=v=>v===undefined||v===null||v==="";
  const same=(a,b)=>blank(a)&&blank(b)||String(a)===String(b);
  const lower=v=>String(v||"").trim().toLowerCase();
  function readUpdate(raw){
    let s=raw;if(typeof raw==="string"){try{s=JSON.parse(raw)}catch(_){return {error:"The file is not valid JSON."}}}
    if(!s||s.kind!==UPDATE_KIND||!s.campaign)return {error:"This is not a GOODWILL campaign update file."};
    const keys=new Set(),dup=[];[].concat(s.donors||[],s.donations||[]).forEach(x=>{if(!x||!x.seedKey)dup.push("a record without seedKey");else if(keys.has(x.seedKey))dup.push(x.seedKey);else keys.add(x.seedKey)});
    if(dup.length)return {error:"Duplicate or missing keys in the file: "+dup.slice(0,5).join(", ")};
    return {seed:s};
  }
  function planUpdate(raw){
    const r=readUpdate(raw);if(r.error)return {ok:false,reason:r.error};const s=r.seed;
    const c=campaigns().find(x=>x.seedKey===s.campaign);if(!c)return {ok:false,reason:"The campaign this update belongs to is not here. Import the campaign file first."};
    const byKey=(list,k)=>list.find(x=>x.seedKey===k)||null;
    const plan={ok:true,kind:"update",label:str(s.label,120),campaign:{id:c.id,name:c.name},donors:{create:[],linked:[],updated:[],same:[]},donations:{create:[],existing:[],duplicates:[],problems:[]},changes:{apply:[],done:[],conflicts:[]},seed:s};
    const people={};
    (s.donors||[]).forEach(d=>{
      const hit=byKey(donors(),d.seedKey)||(d.name?donors().find(x=>!x.seedKey&&lower(x.name)===lower(d.name)):null);
      if(!hit){plan.donors.create.push(d.name+(d.member?" (listed in the hall of honour)":""));people[d.seedKey]={spec:d};return}
      people[d.seedKey]={hit,spec:d};
      const roles=(d.roles||[]).filter(x=>ROLE_LABEL[x]&&!(hit.roles||[]).includes(x)),member=!!d.member&&!(hit.campaignIds||[]).includes(c.id),credit=!!d.credit&&!hit.credit;
      const what=[roles.length?"adds "+roles.map(x=>ROLE_LABEL[x]).join(", "):"",member?"listed in this campaign":"",credit?"adds the credit line":""].filter(Boolean);
      if(!hit.seedKey)plan.donors.linked.push(d.name);
      if(what.length)plan.donors.updated.push(donorName(hit)+": "+what.join(", "));else if(hit.seedKey)plan.donors.same.push(donorName(hit));
    });
    const who=k=>people[k]||(byKey(donors(),k)?{hit:byKey(donors(),k)}:null);
    const taken=new Set();
    (s.donations||[]).forEach(x=>{
      const name=(x.manufacturer?x.manufacturer+" ":"")+(x.model||CAT_LABEL[x.category]||x.category);
      if(byKey(donations(),x.seedKey)){plan.donations.existing.push(name);return}
      const p=who(x.donor);if(!p){plan.donations.problems.push(name+": unknown person "+x.donor);return}
      if(!CAT_LABEL[x.category]){plan.donations.problems.push(name+": unknown part type "+x.category);return}
      const k=(p.hit?p.hit.id:"new:"+x.donor)+"|"+x.category;
      const dup=p.hit&&donations().find(y=>y.campaignId===c.id&&y.donorId===p.hit.id&&y.category===x.category&&y.status!=="DECLINED");
      if((dup||taken.has(k))&&!x.allowSameCategory){plan.donations.duplicates.push(name+" from "+(p.hit?donorName(p.hit):p.spec.name)+": "+(dup?"already has "+label(dup)+" ("+STATUS_LABEL[dup.status].toLowerCase()+")":"listed twice in this file")+", so it is not added");return}
      taken.add(k);plan.donations.create.push(name+" from "+(p.hit?donorName(p.hit):p.spec.name));
    });
    (s.changes||[]).forEach(ch=>{
      const d=byKey(donations(),ch&&ch.donation);if(!d){plan.changes.conflicts.push((ch&&ch.donation||"?")+": not found here");return}
      if(d.campaignId!==c.id){plan.changes.conflicts.push(label(d)+": belongs to another campaign");return}
      const set={};Object.keys(ch.set||{}).forEach(k=>{if(CHANGE_FIELDS.includes(k))set[k]=ch.set[k]});
      const diffs=Object.keys(set).filter(k=>!same(d[k],set[k]));
      if(!diffs.length){plan.changes.done.push(label(d));return}
      const bad=Object.keys(ch.expect||{}).filter(k=>!same(d[k],ch.expect[k]));
      if(bad.length){plan.changes.conflicts.push(label(d)+": changed here since the file was made ("+bad.map(k=>k+" is now "+(blank(d[k])?"empty":JSON.stringify(d[k]))).join(", ")+"). Edit it by hand.");return}
      if(frozen(d)){plan.changes.conflicts.push(label(d)+": in a delivered rig");return}
      const next=normDonation(set,d);if(allocated(d)>cap(next)){plan.changes.conflicts.push(label(d)+": assigned more often than the new quantity");return}
      plan.changes.apply.push({id:d.id,label:label(d),diffs:diffs.map(k=>({k,from:blank(d[k])?"":String(d[k]),to:blank(set[k])?"":String(set[k])})),set});
    });
    plan.nothing=!plan.donors.create.length&&!plan.donors.updated.length&&!plan.donors.linked.length&&!plan.donations.create.length&&!plan.changes.apply.length;
    return plan;
  }
  function previewUpdate(raw){const p=planUpdate(raw);if(!p.ok)return p;const out=Object.assign({},p);delete out.seed;out.changes=Object.assign({},p.changes,{apply:p.changes.apply.map(x=>({id:x.id,label:x.label,diffs:x.diffs}))});return out}
  function applyUpdate(raw){
    const plan=planUpdate(raw);if(!plan.ok)return plan;if(plan.nothing)return Object.assign(previewUpdate(raw),{ok:true,applied:0});
    const s=plan.seed,cid=plan.campaign.id;
    const res=commit(L=>{
      const byKey=(list,k)=>list.find(x=>x.seedKey===k)||null,ids={};
      (s.donors||[]).forEach(d=>{
        let hit=byKey(L.goodwillDonors,d.seedKey)||(d.name?L.goodwillDonors.find(x=>!x.seedKey&&lower(x.name)===lower(d.name)):null);
        if(!hit){hit=strip(normDonor({name:d.name,anonymous:!!d.anonymous,roles:d.roles,credit:d.credit,notes:d.notes,campaignIds:d.member?[cid]:[]}));hit.seedKey=d.seedKey;L.goodwillDonors.push(hit)}
        else{if(!hit.seedKey)hit.seedKey=d.seedKey;const roles=[...new Set((hit.roles||[]).concat((d.roles||[]).filter(x=>ROLE_LABEL[x])))];const camps=[...new Set((hit.campaignIds||[]).concat(d.member?[cid]:[]))];
          const next=strip(normDonor({roles,campaignIds:camps,credit:hit.credit||d.credit||""},hit));next.seedKey=hit.seedKey;const i=L.goodwillDonors.indexOf(hit);L.goodwillDonors[i]=next;hit=next}
        ids[d.seedKey]=hit.id});
      const idOf=k=>ids[k]||(byKey(L.goodwillDonors,k)||{}).id;
      const taken=new Set();
      (s.donations||[]).forEach(x=>{
        if(byKey(L.goodwillDonations,x.seedKey))return;const did=idOf(x.donor);if(!did||!CAT_LABEL[x.category])return;
        const k=did+"|"+x.category;
        if(!x.allowSameCategory&&(taken.has(k)||L.goodwillDonations.some(y=>y.campaignId===cid&&y.donorId===did&&y.category===x.category&&y.status!=="DECLINED")))return;
        taken.add(k);
        const y=Object.assign({},x,{campaignId:cid,donorId:did,helperIds:(x.helpers||[]).map(idOf).filter(Boolean),allocations:[]});delete y.donor;delete y.helpers;delete y.allowSameCategory;
        const z=strip(normDonation(y));z.seedKey=x.seedKey;L.goodwillDonations.push(z)});
      plan.changes.apply.forEach(ch=>{const i=L.goodwillDonations.findIndex(z=>z.id===ch.id);if(i<0)return;const z=strip(normDonation(ch.set,L.goodwillDonations[i]));L.goodwillDonations[i]=z});
      return {ok:true};
    });
    if(!res.ok)return res;
    return Object.assign(previewUpdate(raw),{ok:true,applied:1,result:{people:plan.donors.create.length,updatedPeople:plan.donors.updated.length,donations:plan.donations.create.length,changes:plan.changes.apply.length}});
  }

  function normalizeLedger(L){
    if(!L||typeof L!=="object")return L;
    KEYS.forEach(k=>{if(!Array.isArray(L[k]))L[k]=[];L[k]=L[k].filter(x=>x&&typeof x==="object"&&x.id)});
    return L;
  }

  const api=Object.freeze({KEYS,CATEGORIES,CAT_LABEL,STATUSES,STATUS_LABEL,TESTS,TEST_LABEL,REPAIRS,REPAIR_LABEL,CONDITIONS,CONDITION_LABEL,METHODS,METHOD_LABEL,ROLES,ROLE_LABEL,RIG_STATUSES,RIG_STATUS_LABEL,CAMPAIGN_STATUSES,SLOTS,SLOT,ASSEMBLY,TESTLIST,SEED_KIND,
    roman,units,cap,allocated,free,received,allocatable,functional,blockReason,label,ramLabel,cpuInfo,boardInfo,ramType,psuWatts,gpuNeeds,donorName,
    campaigns,donors,donations,rigs,campaign,donor,donation,rig,campaignRigs,campaignDonations,activeCampaign,
    createCampaign,updateCampaign,removeCampaign,createDonor,updateDonor,removeDonor,createDonation,updateDonation,removeDonation,receive,split,
    hereQty,changeAssigned,saveService,followUpDay,rigHistory,candidatesFor,allocate,release,reassign,swapPart,unreceive,fillPlan,applyFill,balancedPlan,applyBalanced,exchanges,applyExchange,finishPlan,setRater,receiveMany,incomingByDonor,outstandingByDonor,receiveDropoff,findDuplicate,qtyStats,logistics,upcoming,UPDATE_KIND,previewUpdate,applyUpdate,setTest,chaseList,needsPost,thankYous,createRig,updateRig,removeRig,setCheck,setRigStatus,deliver,
    rigModel,campaignModel,campaignReview,withCache,honour,delivered,publicSummary,previewSeed,applySeed,normalizeLedger,lastError:()=>lastError});
  root.PN_GOODWILL=api;if(typeof window!=="undefined"&&window!==root)window.PN_GOODWILL=api;
})();

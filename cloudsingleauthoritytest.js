"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"cloud_sync_extension.js"),"utf8");
const mergeSource=fs.readFileSync(path.join(__dirname,"ledger_merge_v1.js"),"utf8");
function fakeIDB(map){
 const cp=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
 return {open(){const rq={};setTimeout(()=>{const db={createObjectStore(){},transaction(){const tx={};const done=()=>setTimeout(()=>tx.oncomplete&&tx.oncomplete(),0);
   const st={get(k){done();return {result:cp(map.get(k))}},put(v,k){map.set(k,cp(v));done();return {result:k}},delete(k){map.delete(k);done();return {result:undefined}},getAllKeys(){done();return {result:[...map.keys()]}}};
   tx.objectStore=()=>st;return tx}};rq.result=db;if(rq.onupgradeneeded)rq.onupgradeneeded();if(rq.onsuccess)rq.onsuccess()},0);return rq}};
}
const LEDGER="profitnode_ledger_v1",QUEUE="profitnode_cloud_queue_v1";
const clone=x=>JSON.parse(JSON.stringify(x));
const base={projects:[{id:"p1",name:"existing"}],inventory:[{id:"item1",status:"IN_STORAGE"}],sales:[],timeline:[],rigs:[],roadTo:[],treasury:{balances:[{id:"cash",amount:5000}]}};
let checks=0;const check=(condition,text)=>{assert.ok(condition,text);checks++};
const sleep=t=>new Promise(r=>setTimeout(r,t));
function fakeBrowser(db,initial={},options={}){
 const data={...initial},dom=new Map();let ready=null,expired=!!options.expireOnce,refreshes=0;
 function element(id){
  return {id,style:{},hidden:false,textContent:"",children:{},set innerHTML(html){this.html=html;
    for(const m of html.matchAll(/id="([^"]+)"/g)){if(!dom.has(m[1]))dom.set(m[1],element(m[1]));this.children[m[1]]=dom.get(m[1]);}
   },get innerHTML(){return this.html||"";},querySelector(s){return this.children[s.slice(1)]||null;},appendChild(el){if(el.id)dom.set(el.id,el);},remove(){dom.delete(id);},click(){},setAttribute(k,v){this[k]=v;}};
 }
 const document={readyState:"loading",visibilityState:"visible",documentElement:{setAttribute(k,v){document[k]=v;}},
   head:{appendChild(){}},body:{appendChild(el){if(el.id)dom.set(el.id,el);}},
   createElement(tag){return element("");},getElementById(id){return dom.get(id)||null;},
   addEventListener(name,fn){if(name==="DOMContentLoaded")ready=fn;}};
 function builder(table){
  const q={filter:{},value:null,method:"select",
    select(){if(this.method!=="update")this.method="select";return this;},
    eq(key,value){this.filter[key]=value;return this;},
    order(){return this;},limit(){return this;},
    update(value){this.method="update";this.value=value;return this;},
    maybeSingle:async function(){
      if(table!=="profitnode_ledger")return {data:null,error:{message:"unknown table"}};
      if(expired){expired=false;return {data:null,error:{message:"JWT expired"}};}
      if(this.method==="update"){
        if(options.beforeWrite)options.beforeWrite(db);
        if(this.filter.revision!==db.row.revision)return {data:null,error:null};
        db.row={...db.row,...clone(this.value)};return {data:clone(db.row),error:null};
      }
      return {data:clone(db.row),error:null};
    },
    insert:async function(record){
      if(table==="profitnode_recovery"){
        if(options.failArchive)return {error:{code:"NETWORK",message:"archive unavailable"}};
        if(!db.recovery.some(x=>x.owner_id===record.owner_id&&x.snapshot_key===record.snapshot_key))db.recovery.push(clone(record));
        return {error:null};
      }
      return {error:{code:"NOT_ALLOWED"}};
    }
  };return q;
 }
 const user={id:"test-account"};
 const client={auth:{getUser:async()=>({data:{user}}),refreshSession:async()=>{refreshes++;return options.failRefresh?{data:null,error:{message:"refresh token invalid"}}:{data:{session:{user},user},error:null}},onAuthStateChange(){}},from:builder};
 const win={supabase:{createClient(){return client}},URL:{createObjectURL(){return "blob:test"},revokeObjectURL(){}}};
 const store={persist(){return true},load(){return JSON.parse(data[LEDGER]||"null")},_data:null};
 const sandbox={window:win,document,Store:store,localStorage:{
 getItem:key=>Object.hasOwn(data,key)?data[key]:null,setItem:(key,value)=>{data[key]=String(value)},
 removeItem:key=>{delete data[key]},key:index=>Object.keys(data)[index],get length(){return Object.keys(data).length}
 },navigator:{userAgent:options.device||"test-device",onLine:true},
 console:{warn(){},error(){},info(){},log(){}},setTimeout,clearTimeout,
 addEventListener(){},render(){},location:{origin:"https://profitnode.vercel.app"},
 Blob:function(){}};
 if(options.idb){sandbox.indexedDB=fakeIDB(options.idb);vm.runInNewContext(mergeSource,sandbox,{filename:"ledger_merge_v1.js"});}
 vm.runInNewContext(source,sandbox,{filename:"cloud_sync_extension.js"});
 async function boot(){ready();await sleep(30);}
 return {boot,data,dom,db,sandbox,api:win.__PN_CLOUD_SYNC_TEST__,auth:{get refreshes(){return refreshes}}};
}
(async()=>{
 let db={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let diverged=clone(base);diverged.rigs=[{id:"wraith",family:"WRAITH I"}];diverged.projects[0].name="locally edited";
 let a=fakeBrowser(db,{[LEDGER]:JSON.stringify(diverged)},{device:"LEVIATHAN"});
 await a.boot();
 check(!a.dom.has("pn-cloud-gate"),"signed-in refresh never opens full-screen sync gate");
 check(db.row.revision===2488&&db.row.ledger.rigs.length===0,"old browser cache did not overwrite canonical cloud");
 check(db.recovery.length===1&&db.recovery[0].ledger.rigs[0].family==="WRAITH I","unsynced WRAITH copied into protected server recovery");
 check(JSON.parse(a.data[LEDGER]).rigs.length===0,"browser reopened canonical cloud after recovery");
 check(a.dom.has("pn-cloud-badge"),"sync status badge available");
 check(!!a.dom.get("pn-cloud-recovery")&&!a.dom.get("pn-cloud-recovery").hidden,"recovery action available");
 await fakeBrowser(db,a.data,{device:"LEVIATHAN"}).boot();
 check(db.recovery.length===1,"same cache reload does not produce duplicate backups");
 let b=fakeBrowser(db,{},{device:"HOMELANDER"});
 await b.boot();check(JSON.parse(b.data[LEDGER]).projects[0].id==="p1","another device opens the SAME cloud row");
 let db2={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let qled=clone(base);qled.inventory.push({id:"new-gpu"});
 let q={baseRevision:2400,ledger:qled};
 let c=fakeBrowser(db2,{[LEDGER]:JSON.stringify(qled),[QUEUE]:JSON.stringify(q)},{device:"DEADSPIN"});
 await c.boot();
 check(db2.recovery.some(x=>x.source_device==="DEADSPIN"&&x.ledger.inventory.length===2),"stale queued edits archived");
 check(db2.row.revision===2488,"stale queue never overwrites newer cloud");
 check(c.data[QUEUE]===undefined,"queue cleared only after recovery confirmed");
 let db3={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let d=fakeBrowser(db3,{[LEDGER]:JSON.stringify(diverged)},{failArchive:true,device:"LEVIATHAN"});
 await d.boot();
 check(JSON.parse(d.data[LEDGER]).rigs.some(x=>x.id==="wraith"),"recovery failure preserves browser-only rig");
 check(db3.recovery.length===0&&db3.row.revision===2488,"failure does not write cloud or fake successful backup");
 check(!d.dom.has("pn-cloud-gate"),"archive failure does not block startup with modal");
 let db4={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let synced=clone(base);synced.sales.push({id:"new-sale"});
 let e=fakeBrowser(db4,{[LEDGER]:JSON.stringify(synced),[QUEUE]:JSON.stringify({baseRevision:2488,ledger:synced})},{device:"LEVIATHAN"});
 await e.boot();
 check(db4.row.revision===2489&&db4.row.ledger.sales.length===1,"valid same-revision queue saves with optimistic lock");
 check(JSON.parse(e.data[LEDGER]).sales.length===1&&!e.data[QUEUE],"saved queue synced and cleared");
 check(db4.recovery.length===0,"normal save needs no recovery archive");
 check(e.api.meaningful({rigs:[{id:"r"}]}),"rig-only cache must be recognized as meaningful");
 let db5={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let additive=clone(base);additive.rigs=[{id:"new-rig",family:"WRAITH I"}];
 let f=fakeBrowser(db5,{[LEDGER]:JSON.stringify(additive)},{device:"LEVIATHAN"});
 await f.boot();
 check(db5.row.revision===2489&&db5.row.ledger.rigs.length===1,"safe strictly additive rig is promoted to central database");
 check(db5.recovery.length===0,"safe additive promotion needs no conflicting recovery entry");
 let db6={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let g=fakeBrowser(db6,{},{expireOnce:true});await g.boot();await sleep(70);
 check(g.auth.refreshes===1&&!g.dom.has("pn-cloud-gate")&&g.dom.get("pn-cloud-badge-text").textContent.includes("SYNCED"),"expired JWT refreshes once and reconciles without losing cloud access");
 let db7={row:{id:"primary",revision:2488,ledger:clone(base)},recovery:[]};
 let h=fakeBrowser(db7,{[LEDGER]:JSON.stringify(base)},{expireOnce:true,failRefresh:true});await h.boot();await sleep(70);
 check(h.auth.refreshes===1&&h.dom.has("pn-cloud-gate")&&h.dom.get("pn-cloud-msg").textContent.includes("Sign in again")&&JSON.parse(h.data[LEDGER]).projects[0].id==="p1","failed refresh prompts sign-in and preserves browser ledger");
 const oldLedger={...clone(base),meta:{schemaVersion:5}};
 const migratedLedger={...clone(base),meta:{schemaVersion:6},quests:[]};
 check(h.api.fingerprint(oldLedger)===h.api.fingerprint(migratedLedger),"schema 5 cloud ledger without quests matches migrated schema 6 local ledger");
 check(h.api.authorityDecision(migratedLedger,null,{revision:2488,ledger:oldLedger},null)==="CURRENT","old cloud schema does not create a false migration conflict");
 const emptyOld={...clone(oldLedger),projects:[],inventory:[],treasury:{balances:[]}};
 const questOnly={...clone(emptyOld),meta:{schemaVersion:6},quests:[{id:"q1",title:"Personal objective",category:"MAIN"}]};
 check(h.api.meaningful(questOnly),"quest-only ledger counts as meaningful local data");
 check(h.api.strictLocalDescendant(questOnly,emptyOld),"quest-only addition to an empty older cloud ledger is safe to promote");
 let questDb={row:{id:"primary",revision:2488,ledger:clone(emptyOld)},recovery:[]};
 let questBrowser=fakeBrowser(questDb,{[LEDGER]:JSON.stringify(questOnly)});
 await questBrowser.boot();
 check(questDb.row.revision===2489&&questDb.row.ledger.quests.length===1,"quest-only local ledger promotes to cloud");
 let secondDevice=fakeBrowser(questDb,{});await secondDevice.boot();
 check(JSON.parse(secondDevice.data[LEDGER]).quests.length===1,"new device receives personal quests from cloud");
 const gwOld={...clone(base),meta:{schemaVersion:6},quests:[]};
 const gwMigrated={...clone(base),meta:{schemaVersion:7},quests:[],goodwillCampaigns:[],goodwillDonors:[],goodwillDonations:[],goodwillRigs:[]};
 check(h.api.fingerprint(gwOld)===h.api.fingerprint(gwMigrated),"schema 6 cloud ledger without GOODWILL matches the migrated schema 7 local ledger");
 check(h.api.authorityDecision(gwMigrated,null,{revision:2488,ledger:gwOld},null)==="CURRENT","the GOODWILL schema bump does not create a false sync conflict");
 const gwEmptyOld={...clone(emptyOld),meta:{schemaVersion:6},quests:[]};
 const gwOnly={...clone(gwEmptyOld),meta:{schemaVersion:7},goodwillCampaigns:[{id:"gwc1",name:"Fictional campaign"}],goodwillDonors:[{id:"gwd1",name:"Fictional donor"}],goodwillDonations:[{id:"gwi1",campaignId:"gwc1",donorId:"gwd1",category:"PSU",allocations:[]}],goodwillRigs:[]};
 check(h.api.meaningful(gwOnly),"a GOODWILL-only ledger counts as meaningful local data");
 check(h.api.strictLocalDescendant(gwOnly,gwEmptyOld),"GOODWILL records added to an older cloud ledger are safe to promote");
 let gwDb={row:{id:"primary",revision:3000,ledger:clone(gwEmptyOld)},recovery:[]};
 let gwBrowser=fakeBrowser(gwDb,{[LEDGER]:JSON.stringify(gwOnly)});await gwBrowser.boot();
 check(gwDb.row.revision===3001&&gwDb.row.ledger.goodwillDonations.length===1&&gwDb.row.ledger.goodwillCampaigns.length===1,"GOODWILL records upload to the cloud");
 let gwSecond=fakeBrowser(gwDb,{});await gwSecond.boot();
 check(JSON.parse(gwSecond.data[LEDGER]).goodwillDonors[0].name==="Fictional donor","a new device receives GOODWILL records from the cloud");

 // Two devices edited different records while this browser's edit never uploaded:
 // the reload merges both instead of setting the local edit aside.
 const mergeStart={...clone(base),quests:[]};
 let mdb={row:{id:"primary",revision:100,ledger:clone(mergeStart)},recovery:[]},idbMap=new Map();
 let m1=fakeBrowser(mdb,{},{idb:idbMap,device:"BRAVE"});await m1.boot();await sleep(40);
 check(idbMap.get("base")&&idbMap.get("base").revision===100,"last synced cloud copy is kept as the merge base");
 const mineEdit=JSON.parse(m1.data[LEDGER]);mineEdit.quests.push({id:"brisac",title:"Finish album"});mineEdit.inventory[0].status="LISTED";
 m1.data[LEDGER]=JSON.stringify(mineEdit);
 const other=clone(mdb.row.ledger);other.inventory.push({id:"item2",status:"IN_STORAGE"});other.treasury.balances[0].amount=6200;
 mdb.row={...mdb.row,revision:101,ledger:other};
 let m2=fakeBrowser(mdb,{...m1.data},{idb:idbMap,device:"BRAVE"});await m2.boot();await sleep(80);
 check(mdb.row.revision===102,"merged ledger is written as the next cloud revision");
 check(mdb.row.ledger.quests.some(q=>q.id==="brisac")&&mdb.row.ledger.inventory.find(x=>x.id==="item1").status==="LISTED","this browser's unuploaded edits survive the reload");
 check(mdb.row.ledger.inventory.some(x=>x.id==="item2")&&mdb.row.ledger.treasury.balances[0].amount===6200,"the other device's edits survive too");
 check(JSON.parse(m2.data[LEDGER]).quests.length===1&&mdb.recovery.some(r=>/_MERGED$/.test(r.reason)),"browser holds the merged ledger and the pre-merge copy is archived");
 check(m2.dom.get("pn-cloud-badge-text").textContent.includes("MERGED"),"badge says the copies were merged");
 // Same field changed on both sides: cloud value kept, conflict flagged for review.
 const mine2=JSON.parse(m2.data[LEDGER]);mine2.inventory.find(x=>x.id==="item1").status="SOLD_HERE";m2.data[LEDGER]=JSON.stringify(mine2);
 const other2=clone(mdb.row.ledger);other2.inventory.find(x=>x.id==="item1").status="SOLD_THERE";mdb.row={...mdb.row,revision:103,ledger:other2};
 let m3=fakeBrowser(mdb,{...m2.data},{idb:idbMap,device:"BRAVE"});await m3.boot();await sleep(80);
 check(mdb.row.ledger.inventory.find(x=>x.id==="item1").status==="SOLD_THERE"&&m3.dom.get("pn-cloud-badge-text").textContent.includes("CONFLICT"),"true conflicts keep the cloud value and ask for review");
 // Without a merge base the old archive-and-review behaviour still applies.
 let ndb={row:{id:"primary",revision:5,ledger:clone(base)},recovery:[]};
 const lonely=clone(base);lonely.projects[0].name="edited";
 let n1=fakeBrowser(ndb,{[LEDGER]:JSON.stringify(lonely)},{idb:new Map()});await n1.boot();await sleep(60);
 check(ndb.row.revision===5&&ndb.recovery.length===1,"no merge base falls back to archive and review");
 // Same-valued debits on two devices must never collapse into a single balance change.
 const moneyBase=clone(base);moneyBase.treasury.balances[0].sourceKey="CASH_RSD";moneyBase.treasury.flows=[];
 function purchase(id){
   const l=clone(moneyBase);l.inventory.push({id,purchasePrice:100,currency:"RSD"});
   l.treasury.balances[0].amount-=100;
   l.treasury.flows.push({id:"f"+id,refType:"inventory",refId:id,kind:"ACQUISITION",amount:100,signedDelta:-100,currency:"RSD"});
   return l;
 }
 const left=purchase("left"),right=purchase("right");
 async function concurrent(local,remote,failArchive=false){
   const store=new Map([["base",{revision:10,ledger:clone(moneyBase)}]]);
   const db={row:{id:"primary",revision:11,ledger:clone(remote)},recovery:[]};
   const initial={[LEDGER]:JSON.stringify(local),[QUEUE]:JSON.stringify({baseRevision:10,ledger:local})};
   const browser=fakeBrowser(db,initial,{idb:store,failArchive});
   await browser.boot();await sleep(50);
   check(db.row.revision===11&&JSON.stringify(db.row.ledger)===JSON.stringify(remote),"unsafe merge never updates primary");
   return browser;
 }
 const held=await concurrent(left,right);
 check(held.db.recovery.length===1&&held.db.recovery[0].reason==="INTEGRITY_CASH"&&JSON.stringify(held.db.recovery[0].ledger)===JSON.stringify(left),"full local transaction saved to private recovery");
 check(!held.data[QUEUE]&&held.data[LEDGER]===JSON.stringify(right),"only confirmed recovery permits cloud reload");
 check(held.dom.get("pn-cloud-badge-text").textContent.includes("CASH CONFLICT"),"cash conflict remains visible");
 const offline=await concurrent(left,right,true);
 check(offline.data[QUEUE]&&offline.data[LEDGER]===JSON.stringify(left)&&offline.db.recovery.length===0,"failed recovery keeps local transaction and queue");
 const sold=id=>({...clone(moneyBase),sales:[{id,rigId:"one-rig",saleState:"COMPLETED"}]});
 const duplicate=await concurrent(sold("s1"),sold("s2"));
 check(duplicate.db.recovery[0].reason==="INTEGRITY_SALE","duplicate sale saved for review");
 const assemble=id=>({...clone(moneyBase),inventory:[{id:"item1",assignedRigId:id,status:"IN_RIG"}],rigs:[{id,status:"ASSEMBLED",slots:{GPU:{kind:"INVENTORY",inventoryItemId:"item1"}}}]});
 const assigned=await concurrent(assemble("r1"),assemble("r2"));
 check(assigned.db.recovery[0].reason==="INTEGRITY_OWNERSHIP","conflicting assignments cannot reach the cloud");
 const raceDB={row:{id:"primary",revision:11,ledger:{...clone(moneyBase),quests:[{id:"new"}]}},recovery:[]};
 let attempts=0;
 const raceBrowser=fakeBrowser(raceDB,{[LEDGER]:JSON.stringify(left),[QUEUE]:JSON.stringify({baseRevision:10,ledger:left})},{
   idb:new Map([["base",{revision:10,ledger:clone(moneyBase)}]]),
   beforeWrite(db){
     if(++attempts===1)db.row={...db.row,revision:12,ledger:{...clone(right),quests:[{id:"new"}]}};
   }
 });
 await raceBrowser.boot();await sleep(70);
 check(attempts===1&&raceDB.row.revision===12&&raceDB.row.ledger.treasury.flows[0].refId==="right","lost optimistic lock revalidates against the new purchase before retrying");
 check(raceDB.recovery.some(r=>r.cloud_revision===12&&r.reason==="INTEGRITY_CASH"&&r.ledger.inventory[1].id==="left"),"recovery identifies the conflicting revision and preserves the losing device");
 check(!raceBrowser.data[QUEUE]&&raceBrowser.dom.get("pn-cloud-badge-text").textContent.includes("CASH CONFLICT"),"retry shows the conflict after the backup succeeds");
 console.log("CLOUD SINGLE AUTHORITY E2E: "+checks+" assertions passed");
})().catch(error=>{console.error(error);process.exitCode=1});

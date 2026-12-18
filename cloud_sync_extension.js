"use strict";
(function(){
  if(window.__PN_CLOUD_SYNC_V3__)return;window.__PN_CLOUD_SYNC_V3__=true;
  const URL="https://emnroovdtopxfzwoyhhp.supabase.co";
  const KEY="sb_publishable__tkOfCLkhpkz4BtvSXNQTg_FAmNF3CO";
  const LEDGER_KEY="profitnode_ledger_v1",ROW_ID="primary",SYNC_KEY="profitnode_cloud_sync_v3",QUEUE_KEY="profitnode_cloud_queue_v1";
  const COLLECTIONS=["projects","inventory","deals","sales","timeline","plans","repairs","rigs","roadTo","mail","quests","goodwillCampaigns","goodwillDonors","goodwillDonations","goodwillRigs","goodwillCandidates"];
  let client=null,user=null,cloudRevision=0,saveTimer=null,wrapped=false,phase="BOOTING",channel=null,checking=false,lastCloudFingerprint="",hydrated=false,localWorkspace=false,lastAuthRefresh=0;

  function parse(raw){try{return JSON.parse(raw||"null")}catch(_){return null}}
  function localLedger(){return parse(localStorage.getItem(LEDGER_KEY))}
  function syncMeta(){return parse(localStorage.getItem(SYNC_KEY))}
  let memoryQueue=null,queuedSince=0,watchdog=null,idbPromise=null;
  function idb(){
    if(typeof indexedDB==="undefined")return Promise.resolve(null);
    if(!idbPromise)idbPromise=new Promise(res=>{try{const rq=indexedDB.open("profitnode_sync",1);rq.onupgradeneeded=()=>rq.result.createObjectStore("kv");rq.onsuccess=()=>res(rq.result);rq.onerror=()=>res(null);rq.onblocked=()=>res(null)}catch(_){res(null)}});
    return idbPromise;
  }
  function idbOp(mode,fn){return idb().then(db=>db?new Promise((res,rej)=>{const tx=db.transaction("kv",mode),rq=fn(tx.objectStore("kv"));tx.oncomplete=()=>res(rq?rq.result:true);tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)}):null)}
  const idbGet=key=>idbOp("readonly",st=>st.get(key)).catch(()=>null),idbSet=(key,value)=>idbOp("readwrite",st=>st.put(value,key)),idbDel=key=>idbOp("readwrite",st=>st.delete(key)).catch(()=>null),idbKeys=()=>idbOp("readonly",st=>st.getAllKeys()).then(k=>k||[]).catch(()=>[]);
  const IDB_BACKUP="backup:",IDB_BACKUP_KEEP=20;
  function storeBackupIdb(key,raw){return idbSet(IDB_BACKUP+key,raw).then(ok=>{if(!ok)throw new Error("IndexedDB unavailable");return pruneIdbBackups()})}
  async function pruneIdbBackups(){const keys=(await idbKeys()).filter(k=>String(k).startsWith(IDB_BACKUP)).sort((a,b)=>backupStamp(a).localeCompare(backupStamp(b)));for(const k of keys.slice(0,Math.max(0,keys.length-IDB_BACKUP_KEEP)))await idbDel(k);return true}
  // Move browser backups out of localStorage so they can never crowd out the live ledger.
  async function migrateBackupsToIdb(){if(!(await idb()))return;for(const key of backupKeys()){const raw=localStorage.getItem(key);if(raw==null)continue;try{await storeBackupIdb(key,raw);localStorage.removeItem(key)}catch(_){return}}}
  function saveBase(revision,ledger){idbSet("base",{revision:Number(revision)||0,ledger}).catch(()=>{})}
  const listeners=[];
  function emit(type,detail){const event={type,at:new Date().toISOString(),revision:cloudRevision,phase,detail:detail||null};listeners.slice().forEach(fn=>{try{fn(event)}catch(_){}})}
  function pendingQueue(){return parse(localStorage.getItem(QUEUE_KEY))||memoryQueue}
  function isQuota(error){return !!error&&(error.name==="QuotaExceededError"||error.code===22||error.code===1014||/quota/i.test(String(error.message||error)))}
  function backupKeys(){const keys=[];for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key&&key.startsWith("profitnode_cloud_backup_"))keys.push(key)}return keys.sort((a,b)=>backupStamp(a).localeCompare(backupStamp(b)))}
  function backupStamp(key){const m=String(key).match(/(\d{4}-\d\d-\d\dT[\d-]+Z?)$/);return m?m[1]:"0000"}
  // Divergence backups are already archived in the cloud recovery vault, so the
  // browser copies are redundant once more than a couple accumulate.
  function pruneArchivedBackups(keep){const keys=backupKeys().filter(key=>key.startsWith("profitnode_cloud_backup_divergence-"));keys.slice(0,Math.max(0,keys.length-keep)).forEach(key=>localStorage.removeItem(key));return keys.length>keep}
  function writeQueue(entry){
    memoryQueue=entry;
    try{localStorage.setItem(QUEUE_KEY,JSON.stringify(entry));memoryQueue=null;return true}
    catch(error){
      if(!isQuota(error))throw error;
      pruneArchivedBackups(0);
      try{localStorage.setItem(QUEUE_KEY,JSON.stringify(entry));memoryQueue=null;return true}
      catch(retry){try{localStorage.removeItem(QUEUE_KEY)}catch(_){}console.warn("PROFITNODE CLOUD: browser storage full; holding the pending save in memory",retry);emit("storage-full");return false}
    }
  }
  function clearQueue(){memoryQueue=null;localStorage.removeItem(QUEUE_KEY)}
  function digest(text){
    let a=2166136261,b=2654435769,c=2246822519;
    for(let i=0;i<text.length;i++){
      const n=text.charCodeAt(i);
      a=Math.imul(a^n,16777619);
      b=Math.imul(b+n,2246822519)^(b>>>13);
      c=Math.imul(c^n,3266489917);
    }
    return "pn3:"+text.length+":"+[a,b,c].map(n=>(n>>>0).toString(16).padStart(8,"0")).join("");
  }
  function compatibleLedger(value){
    if(!value||typeof value!=="object"||Array.isArray(value)||!value.meta||!Array.isArray(value.projects))return value;
    const out={...value,quests:Array.isArray(value.quests)?value.quests:[]};
    ["goodwillCampaigns","goodwillDonors","goodwillDonations","goodwillRigs","goodwillCandidates"].forEach(k=>{out[k]=Array.isArray(value[k])?value[k]:[]});
    if(Number(value.meta.schemaVersion)===5||Number(value.meta.schemaVersion)===6)out.meta={...value.meta,schemaVersion:7};
    return out;
  }
  function fingerprint(value){return digest(signature(compatibleLedger(value))||"")}
  function compactLegacyMeta(){
    const meta=syncMeta();
    if(!meta||typeof meta.fingerprint!=="string"||meta.fingerprint.length<256)return;
    const old=parse(meta.fingerprint);
    if(!old)return;
    try{localStorage.setItem(SYNC_KEY,JSON.stringify({...meta,fingerprint:fingerprint(old)}))}
    catch(error){console.warn("PROFITNODE: old sync metadata could not be compacted",error)}
  }
  function meaningful(x){return !!(x&&(COLLECTIONS.some(k=>Array.isArray(x[k])&&x[k].length)||(x.treasury&&((x.treasury.balances&&x.treasury.balances.length)||(x.treasury.flows&&x.treasury.flows.length)||(x.treasury.obligations&&x.treasury.obligations.length)))||(x.myRig&&x.myRig.slots&&Object.keys(x.myRig.slots).length)))}
  function countOf(x,key){return x&&Array.isArray(x[key])?x[key].length:0}
  function canonical(value){
    if(Array.isArray(value))return value.map(canonical);
    if(value&&typeof value==="object"){
      const ordered={};Object.keys(value).sort().forEach(key=>{ordered[key]=canonical(value[key])});return ordered;
    }
    return value;
  }
  function signature(value){try{return JSON.stringify(canonical(value))}catch(_){return ""}}
  function itemKey(x){return x&&x.id?"id:"+x.id:"json:"+signature(x)}
  function collectionContains(remote,local,key){
    const r=remote&&Array.isArray(remote[key])?remote[key]:[],l=local&&Array.isArray(local[key])?local[key]:[];
    const byKey=new Map(l.map(x=>[itemKey(x),signature(x)]));
    return r.every(x=>byKey.has(itemKey(x))&&byKey.get(itemKey(x))===signature(x));
  }
  function derivedLedger(ledger){
    if(typeof migrateLedger!=="function"||!ledger||typeof ledger!=="object")return ledger;
    try{return migrateLedger(JSON.parse(JSON.stringify(ledger))).ledger}catch(_){return ledger}
  }
  function strictLocalDescendant(local,remote){
    if(!meaningful(local))return false;
    local=compatibleLedger(local);remote=compatibleLedger(remote);
    if(!COLLECTIONS.every(key=>collectionContains(remote,local,key)))return false;
    const otherKeys=new Set([...Object.keys(local),...Object.keys(remote)].filter(key=>!COLLECTIONS.includes(key)));
    if([...otherKeys].some(key=>signature(local[key])!==signature(remote[key])))return false;
    const grew=COLLECTIONS.some(key=>countOf(local,key)>countOf(remote,key));
    return grew&&COLLECTIONS.every(key=>countOf(local,key)>=countOf(remote,key));
  }
  function authorityDecision(local,meta,remote,queue){
    if(!remote||!remote.ledger)return "REMOTE_EMPTY";
    if(queue&&queue.ledger){
      if(meaningful(local)&&fingerprint(local)!==fingerprint(queue.ledger))return "CONFLICT";
      if(fingerprint(queue.ledger)===fingerprint(remote.ledger))
        return !meaningful(local)||fingerprint(local)===fingerprint(remote.ledger)?"CURRENT":"CONFLICT";
      return Number(queue.baseRevision)===Number(remote.revision)?"RESUME_QUEUE":"CONFLICT";
    }
    if(!meaningful(local))return "APPLY_REMOTE";
    const localFp=fingerprint(local),remoteFp=fingerprint(remote.ledger);
    if(localFp===remoteFp)return "CURRENT";
    // The app re-derives some fields on every load (e.g. monthly obligations roll
    // from PAID back to PENDING in a new month). A cache that only differs by that
    // derivation is the same ledger, not a divergent edit.
    if(localFp===fingerprint(derivedLedger(remote.ledger)))return "CURRENT";
    if(meta&&meta.fingerprint===localFp&&Number(remote.revision)>=Number(meta.revision||0))return "APPLY_REMOTE";
    if(strictLocalDescendant(local,remote.ledger))return "PROMOTE_LOCAL";
    if(meta&&meta.fingerprint===remoteFp&&Number(meta.revision)===Number(remote.revision))return "PROMOTE_LOCAL_EDITS";
    return "CONFLICT";
  }
  function setMeta(revision,ledger){localStorage.setItem(SYNC_KEY,JSON.stringify({revision:Number(revision)||0,fingerprint:fingerprint(ledger),syncedAt:new Date().toISOString()}))}
  function backupLocal(tag){
    const raw=localStorage.getItem(LEDGER_KEY);if(!raw)return null;
    const key="profitnode_cloud_backup_"+tag+"_"+new Date().toISOString().replace(/[:.]/g,"-");
    if(typeof indexedDB!=="undefined"){storeBackupIdb(key,raw).catch(()=>{try{localStorage.setItem(key,raw);pruneArchivedBackups(2)}catch(_){}});return key}
    try{localStorage.setItem(key,raw);pruneArchivedBackups(2);return key}
    catch(error){
      if(isQuota(error)){pruneArchivedBackups(0);try{localStorage.setItem(key,raw);return key}catch(_){}}
      console.warn("PROFITNODE: local backup quota reached; preserving the active browser ledger",error);return null
    }
  }
  function cacheLedger(ledger){
    const migrated=typeof migrateLedger==="function"?migrateLedger(ledger).ledger:ledger;
    if(signature(migrated)!==signature(localLedger()))localStorage.setItem(LEDGER_KEY,JSON.stringify(migrated));
    if(typeof Store!=="undefined"){Store._data=migrated;Store.error=null;Store._writeLocked=false}
  }
  function setPhase(next){phase=next;document.documentElement.setAttribute("data-pn-cloud",String(next).toLowerCase())}
  function recoveryRecord(ledger,queue,remote,reason,source){return {owner_id:user.id,snapshot_key:fingerprint(ledger)+":"+source+(reason.startsWith("INTEGRITY_")?":"+reason+":"+remote.revision:""),ledger,base_revision:queue&&queue.baseRevision!=null?Number(queue.baseRevision):null,cloud_revision:Number(remote&&remote.revision)||0,source_device:String((typeof navigator!=="undefined"&&navigator.userAgent)||source||"browser").slice(0,500),reason,captured_at:new Date().toISOString()}}
  async function archiveDivergence(local,queue,remote,reason){const list=[];if(meaningful(local))list.push(recoveryRecord(local,queue,remote,reason,"browser-cache"));if(queue&&meaningful(queue.ledger)&&fingerprint(queue.ledger)!==fingerprint(local))list.push(recoveryRecord(queue.ledger,queue,remote,reason,"pending-queue"));for(const record of list){const result=await client.from("profitnode_recovery").insert(record);if(result.error&&String(result.error.code)!=="23505")throw result.error}if(list.length)backupLocal("divergence-"+String(reason).toLowerCase());return list.length}
  function recoveryAction(){if(window.PN_SYNC_REVIEW&&typeof window.PN_SYNC_REVIEW.open==="function"){window.PN_SYNC_REVIEW.open();return}if(!user||!client)return;client.from("profitnode_recovery").select("snapshot_key,ledger,cloud_revision,reason,captured_at,source_device").eq("owner_id",user.id).order("captured_at",{ascending:false}).limit(50).then(result=>{if(result.error){badgeMsg("CLOUD · RECOVERY UNAVAILABLE","bad");return}const url=window.URL.createObjectURL(new Blob([JSON.stringify({kind:"PROFITNODE_RECOVERY_LIST",snapshots:result.data||[]},null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="profitnode-recovery-list.json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>window.URL.revokeObjectURL(url),5000)}).catch(handleOffline)}
  function shell(){
    let el=document.getElementById("pn-cloud-gate");if(el)return el;
    el=document.createElement("div");el.id="pn-cloud-gate";
    el.innerHTML='<div class="pn-cloud-card"><div class="pn-cloud-kicker">PROFITNODE CLOUD</div><h2>SYNC ACCESS</h2><p id="pn-cloud-msg">Sign in to open the authoritative ledger.</p><input id="pn-cloud-email" type="email" placeholder="Email"><input id="pn-cloud-pass" type="password" placeholder="Password"><div class="pn-cloud-actions"><button id="pn-cloud-signin">SIGN IN</button><button id="pn-cloud-signup">CREATE ACCOUNT</button></div></div>';
    document.body.appendChild(el);return el;
  }
  function closeGate(){const el=document.getElementById("pn-cloud-gate");if(el)el.remove()}
  function message(text,bad){const el=document.getElementById("pn-cloud-msg");if(el){el.textContent=text;el.style.color=bad?"#ff6972":"#c6bbd3"}}
  function syncBadge(){
    let el=document.getElementById("pn-cloud-badge");if(el)return el;
    el=document.createElement("div");el.id="pn-cloud-badge";
    el.innerHTML='<span id="pn-cloud-badge-text">CLOUD · CONNECTING</span><button id="pn-cloud-recovery" hidden>REVIEW</button><button id="pn-cloud-resolve" hidden>RESOLVE SYNC</button><button id="pn-cloud-retry" hidden>RETRY</button><button id="pn-cloud-signout">SIGN OUT</button>';
    document.body.appendChild(el);
    el.querySelector("#pn-cloud-resolve").onclick=()=>{localWorkspace=false;reconcileOnBoot().catch(handleOffline)};
    el.querySelector("#pn-cloud-retry").onclick=()=>{localWorkspace=false;reconcileOnBoot().catch(handleOffline)};
    el.querySelector("#pn-cloud-recovery").onclick=recoveryAction;
    el.querySelector("#pn-cloud-signout").onclick=async()=>{await client.auth.signOut();user=null;hydrated=false;cloudRevision=0;setPhase("SIGNED_OUT");el.remove();wireGate()};
    return el;
  }
  function badgeMsg(text,tone){
    syncBadge();const label=document.getElementById("pn-cloud-badge-text"),retry=document.getElementById("pn-cloud-retry"),resolve=document.getElementById("pn-cloud-resolve");
    if(label){label.textContent=text;label.style.color=tone==="bad"?"#ff6972":tone==="warn"?"#f6c453":"#8ef0a0"}
    if(retry)retry.hidden=localWorkspace||tone!=="bad";
    if(resolve)resolve.hidden=!localWorkspace;
    const recovery=document.getElementById("pn-cloud-recovery");if(recovery)recovery.hidden=!user;
  }
  async function exportRecoverySnapshot(){
    const saved={};
    for(const key of await idbKeys())if(String(key).startsWith(IDB_BACKUP))saved[String(key).slice(IDB_BACKUP.length)]=await idbGet(key);
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key===LEDGER_KEY||key===QUEUE_KEY||key===SYNC_KEY||key.startsWith("profitnode_cloud_backup_"))saved[key]=localStorage.getItem(key);
    }
    if(!saved[LEDGER_KEY]){alert("The browser ledger is missing; do not replace any data.");return}
    const payload={kind:"PROFITNODE_BROWSER_RECOVERY",capturedAt:new Date().toISOString(),origin:location.origin,saved};
    const url=window.URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));
    const link=document.createElement("a");link.href=url;link.download="profitnode-browser-recovery-"+new Date().toISOString().slice(0,10)+".json";
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>window.URL.revokeObjectURL(url),5000);
  }
  const RECOVERY_COMPARE_KEYS=["inventory","projects","sales","timeline","treasury","rigs","roadTo","mail","plans","repairs","deals","goodwillCampaigns","goodwillDonors","goodwillDonations","goodwillRigs"];
  const RECOVERY_ACCEPTED_CACHE="pn3:70713:f88e1115fd0e7b211ce0c06b";
  const RECOVERY_ACCEPTED_QUEUE="pn3:69616:b53715db1cb7943225ceaff9";
  function recoveryCoreFingerprint(ledger){
    if(!ledger)return "";
    const core={};
    RECOVERY_COMPARE_KEYS.forEach(key=>{core[key]=ledger[key]});
    return fingerprint(core);
  }
  function isAuditedRecovery(remote){
    const ledger=remote&&remote.ledger,m=ledger&&ledger.meta&&ledger.meta.cloudRecovery20261017;
    if(!ledger||Number(remote.revision)!==100||!m||Number(m.sourceRevision)!==99||!m.financialBalancesPreserved||!m.duplicateRevenantSaleExcluded)return false;
    if(countOf(ledger,"inventory")!==48||countOf(ledger,"sales")!==6||countOf(ledger,"timeline")!==82)return false;
    if(!ledger.inventory.some(x=>x&&x.id==="1f2d304c-f1a0-4f38-844a-6854389f7849"))return false;
    if(!ledger.sales.some(x=>x&&x.id==="00de8529-7e59-4f67-a3df-3e951788a114"))return false;
    if(!ledger.sales.some(x=>x&&x.id==="15e534da-7d65-49f3-ae52-797808147c7d"))return false;
    if(ledger.sales.filter(x=>x&&String(x.itemName||"").includes("REVENANT III")&&x.saleState!=="CANCELLED").length!==1)return false;
    const local=localLedger(),queue=pendingQueue();
    return recoveryCoreFingerprint(local)===RECOVERY_ACCEPTED_CACHE&&recoveryCoreFingerprint(queue&&queue.ledger)===RECOVERY_ACCEPTED_QUEUE;
  }
  async function acceptAuditedRecovery(){
    const fresh=await fetchCloud();
    if(!isAuditedRecovery(fresh)){conflictGate(fresh);return}
    if(!confirm("Apply the verified cloud recovery r100? Your full browser histories are already exported and preserved in the PROFITNODE recovery vault. This replaces this browser cache, not the cloud."))return;
    await exportRecoverySnapshot();
    const redundant=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(key&&key.startsWith("profitnode_cloud_backup_pre-cloud-queue_saved_2026-10-17T19-30-"))redundant.push(key);
    }
    redundant.forEach(key=>localStorage.removeItem(key));
    applyRemote(fresh,"VERIFIED_RECOVERY",true);
  }
  let deviceRecoveryExported=false;
  async function useCloudOnDevice(){
    if(!deviceRecoveryExported){
      alert("First export this browser backup and save the downloaded file. Then choose USE CLOUD ON THIS DEVICE again.");
      return;
    }
    if(!user||checking)return;
    const before=localLedger();
    const queued=pendingQueue();
    if(!before){
      alert("Cannot inspect this browser ledger. No data was replaced.");
      return;
    }
    const current=await fetchCloud();
    if(!current||!current.ledger){
      alert("Cannot verify the current cloud ledger. No data was replaced.");
      return;
    }
    if(!confirm("Use the current Supabase cloud ledger on THIS device? This will replace the phone's existing local ledger and pending edits. You must have SAVED the browser backup download first. The cloud database itself will NOT be overwritten."))return;
    if(!backupLocal("before-explicit-device-cloud-load")){
      alert("This browser could not preserve a local recovery copy (storage quota). Nothing was replaced. Keep the exported backup and do not clear browser data.");
      return;
    }
    applyRemote(current,"EXPLICIT_DEVICE_CLOUD_LOAD");
  }
  function enterLocalWorkspace(){
    const local=localLedger();
    if(!meaningful(local)){alert("No usable browser ledger found. Nothing was changed; use a verified recovery backup or the cloud recovery option.");return}
    localWorkspace=true;
    clearTimeout(saveTimer);
    if(typeof Store!=="undefined"){Store._data=local;Store.error=null;Store._writeLocked=false}
    setPhase("LOCAL_ONLY");closeGate();
    if(typeof render==="function")render();
    badgeMsg("BROWSER WORKSPACE · CLOUD SYNC PAUSED","warn");
  }
  function conflictGate(remote){
    setPhase("UNSYNCED");
    closeGate();
    badgeMsg("CLOUD r"+Number(remote&&remote.revision||0)+" · LOCAL REVIEW REQUIRED · RETRY","bad");
  }
  async function tryMerge(remote,local,queue,reason){
    if(typeof window==="undefined"||!window.PN_LEDGER_MERGE)return false;
    const meta=syncMeta(),baseRevision=queue&&queue.baseRevision!=null?Number(queue.baseRevision):Number(meta&&meta.revision);
    const base=await idbGet("base");
    if(!base||!base.ledger||!Number.isFinite(baseRevision)||Number(base.revision)!==baseRevision)return false;
    try{
      let target=remote,mergeBase=derivedLedger(base.ledger),conflicts=0;
      for(let attempt=0;attempt<3;attempt++){
        const fresh=await fetchCloud();if(fresh&&Number(fresh.revision)>=Number(target.revision))target=fresh;
        const mine=localLedger()||(pendingQueue()||{}).ledger;if(!meaningful(mine))return false;
        const result=window.PN_LEDGER_MERGE.merge(mergeBase,mine,derivedLedger(target.ledger));conflicts+=result.conflicts.length;
        if(result.blocked)return {reason:"INTEGRITY_"+result.blocked,target};
        await archiveDivergence(mine,pendingQueue()||queue,target,reason+"_MERGED");
        if(fingerprint(localLedger())!==fingerprint(mine))continue;
        const saved=await casWrite(result.ledger,target.revision);if(!saved)continue;
        if(fingerprint(localLedger())!==fingerprint(mine)){mergeBase=mine;target=saved;continue}
        applyRemote(saved,"MERGED",true);
        badgeMsg(conflicts?"MERGED · "+conflicts+" CONFLICT"+(conflicts===1?"":"S")+" · REVIEW":"MERGED · CLOUD r"+Number(saved.revision)+" · SYNCED",conflicts?"warn":"ok");
        emit("merged",{reason,detail:conflicts+" conflicts"});
        return true;
      }
      return {reason:"INTEGRITY_RACE",target};
    }catch(error){console.warn("PROFITNODE CLOUD: merge unavailable; falling back to review",error);return {reason:"INTEGRITY_RULES",target:remote}}
  }
  async function archiveThenApply(remote,local,queue,reason){
    const outcome=await tryMerge(remote,local,queue,reason);
    if(outcome===true)return true;
    const blocked=!!outcome;
    if(blocked){reason=outcome.reason;remote=outcome.target}
    try{
      await archiveDivergence(local,queue,remote,reason);
      const updated=await fetchCloud();
      if(updated&&Number(updated.revision)>=Number(remote.revision))remote=updated;
      const latest=localLedger(),latestQueue=pendingQueue();
      const firstQueue=queue&&queue.ledger?fingerprint(queue.ledger):"";
      if(fingerprint(latest)!==fingerprint(local)||(latestQueue&&latestQueue.ledger?fingerprint(latestQueue.ledger):"")!==firstQueue){
        await archiveDivergence(latest,latestQueue,remote,reason+"_LATE_EDITS");
        const newer=localLedger(),newerQueue=pendingQueue();
        if(fingerprint(newer)!==fingerprint(latest)||(newerQueue&&newerQueue.ledger?fingerprint(newerQueue.ledger):"")!==(latestQueue&&latestQueue.ledger?fingerprint(latestQueue.ledger):"")){
          conflictGate(remote);return false;
        }
      }
      applyRemote(remote,"ARCHIVED_"+reason,true);
      const notice=blocked?reason.slice(10)+" CONFLICT · LOCAL COPY SAVED":"CHANGES SET ASIDE";
      badgeMsg("CLOUD r"+Number(remote.revision)+" · "+notice+" · REVIEW","warn");emit("archived",{reason});
      return true;
    }catch(error){
      setPhase("UNSYNCED");closeGate();badgeMsg("CLOUD · UNSYNCED · RETRY","bad");
      console.warn("PROFITNODE CLOUD: recovery unavailable; local edits and queue preserved",error);
      return false;
    }
  }
  async function fetchCloud(){
    const result=await client.from("profitnode_ledger").select("ledger,revision,updated_at,owner_id").eq("id",ROW_ID).eq("owner_id",user.id).maybeSingle();
    if(result.error)throw result.error;return result.data;
  }
  async function seedCloud(ledger){
    const result=await client.from("profitnode_ledger").insert({id:ROW_ID,owner_id:user.id,ledger,revision:1,source_device:navigator.userAgent,updated_at:new Date().toISOString()}).select("ledger,revision,updated_at,owner_id").single();
    if(result.error)throw result.error;return result.data;
  }
  async function casWrite(ledger,baseRevision){
    const next=Number(baseRevision)+1;
    const result=await client.from("profitnode_ledger").update({ledger,revision:next,source_device:navigator.userAgent,updated_at:new Date().toISOString()}).eq("id",ROW_ID).eq("owner_id",user.id).eq("revision",Number(baseRevision)).select("ledger,revision,updated_at,owner_id").maybeSingle();
    if(result.error)throw result.error;return result.data;
  }
  function announce(){try{if(channel)channel.postMessage({revision:cloudRevision})}catch(_){}}
  function applyRemote(remote,reason,alreadyExported){
    const before=localLedger();
    if(!alreadyExported&&meaningful(before)&&fingerprint(before)!==fingerprint(remote.ledger)){
      const backup=backupLocal("pre-cloud-"+String(reason||"load").toLowerCase());
      if(!backup){conflictGate(remote);return}
    }
    cacheLedger(remote.ledger);clearQueue();saveBase(remote.revision,remote.ledger);cloudRevision=Number(remote.revision)||0;lastCloudFingerprint=fingerprint(remote.ledger);hydrated=true;setMeta(cloudRevision,remote.ledger);setPhase("SYNCED");wrapPersist();closeGate();
    if(typeof render==="function")render();queuedSince=0;badgeMsg("SAVED · CLOUD r"+cloudRevision+" · SYNCED","ok");announce();emit(/^QUEUE_|PROMOTED|INITIALIZED|MERGED/.test(String(reason))?"saved":"loaded",{reason});
  }
  function queueLedger(ledger){
    const existing=pendingQueue();
    if(existing&&fingerprint(existing.ledger)===fingerprint(ledger))return false;
    if(!existing&&fingerprint(ledger)===lastCloudFingerprint)return false;
    writeQueue({baseRevision:existing?Number(existing.baseRevision):cloudRevision,ledger,queuedAt:new Date().toISOString()});
    if(!queuedSince)queuedSince=Date.now();armWatchdog();
    setPhase(navigator.onLine===false?"OFFLINE":"SAVING");badgeMsg(navigator.onLine===false?"OFFLINE · NOT UPLOADED YET":"SAVING…","warn");emit("queued");
    return true;
  }
  async function flushQueue(){
    if(!user||checking||localWorkspace)return;const queued=pendingQueue();if(!queued||!queued.ledger)return;checking=true;
    try{
      const remote=await fetchCloud();if(!remote)throw new Error("Authoritative ledger row is missing.");
      if(fingerprint(remote.ledger)===fingerprint(queued.ledger)){finalizeSave(remote,queued,"QUEUE_ALREADY_APPLIED");return}
      if(Number(remote.revision)!==Number(queued.baseRevision)){await archiveThenApply(remote,localLedger(),queued,"STALE_QUEUE");return}
      const saved=await casWrite(queued.ledger,queued.baseRevision);if(!saved){await archiveThenApply(await fetchCloud(),localLedger(),pendingQueue(),"CAS_RACE");return}
      finalizeSave(saved,queued,"QUEUE_SAVED");
    }finally{checking=false}
  }
  function finalizeSave(saved,snapshot,reason){
    const newer=pendingQueue();
    if(newer&&fingerprint(newer.ledger)!==fingerprint(snapshot.ledger)){
      cloudRevision=Number(saved.revision)||0;
      lastCloudFingerprint=fingerprint(saved.ledger);
      writeQueue({...newer,baseRevision:cloudRevision});
      saveBase(cloudRevision,saved.ledger);
      setMeta(cloudRevision,saved.ledger);
      scheduleSave();
      return;
    }
    applyRemote(saved,reason);
  }
  // A save that sits unsent is shown loudly instead of looking finished.
  function armWatchdog(){clearTimeout(watchdog);watchdog=setTimeout(()=>{if(pendingQueue()&&queuedSince&&Date.now()-queuedSince>=8000){badgeMsg("NOT UPLOADED · RETRY","bad");emit("stalled",{ageMs:Date.now()-queuedSince})}},8200)}
  const recentSaves=[];
  function scheduleSave(){
    const t=Date.now();while(recentSaves.length&&t-recentSaves[0]>60000)recentSaves.shift();recentSaves.push(t);
    const storm=recentSaves.length>20;if(storm&&recentSaves.length===21)emit("throttled",{detail:"over 20 saves in a minute"});
    clearTimeout(saveTimer);saveTimer=setTimeout(()=>flushQueue().catch(handleOffline),storm?15000:450);
  }
  function wrapPersist(){
    if(wrapped||typeof Store==="undefined")return;wrapped=true;const old=Store.persist.bind(Store);
    Store.persist=function(){const ok=old();if(ok&&user&&hydrated&&!localWorkspace&&phase!=="CONFLICT"&&queueLedger(Store.load()))scheduleSave();return ok};
  }
  function isAuthExpired(error){
    const detail=String(error&&error.message||error||"");
    return /jwt expired|expired jwt|token has expired|access token expired/i.test(detail);
  }
  function requireSignIn(){
    user=null;hydrated=false;setPhase("SIGNED_OUT");
    badgeMsg("SESSION EXPIRED · SIGN IN","warn");
    closeGate();wireGate();
    message("Your session expired. Sign in again to resume cloud sync. The browser ledger and queued edits have been kept.",true);
    const retry=document.getElementById("pn-cloud-retry");if(retry)retry.hidden=true;
  }
  function recoverExpiredSession(){
    if(!client||!client.auth||typeof client.auth.refreshSession!=="function"||Date.now()-lastAuthRefresh<60000){requireSignIn();return}
    lastAuthRefresh=Date.now();
    badgeMsg("SESSION EXPIRED · REFRESHING","warn");
    Promise.resolve().then(()=>client.auth.refreshSession()).then(result=>{
      if(result.error||!result.data||!result.data.session)throw result.error||new Error("Session refresh failed");
      user=result.data.user||result.data.session.user||user;
      return reconcileOnBoot();
    }).catch(error=>{
      if(isAuthExpired(error)||/refresh token|session refresh/i.test(String(error&&error.message||error)))requireSignIn();
      else handleOffline(error);
    });
  }  function handleOffline(error){
    const detail=String(error&&error.message||error||"Unknown synchronization error").slice(0,300);
    if(isAuthExpired(error)){recoverExpiredSession();return}
    const isOffline=navigator.onLine===false||/failed to fetch|network|offline/i.test(detail);
    setPhase(isOffline?"OFFLINE":"ERROR");
    badgeMsg(pendingQueue()?(isOffline?"OFFLINE · NOT UPLOADED YET":"NOT UPLOADED · RETRY"):(isOffline?"OFFLINE":"SYNC ERROR · RETRY"),"bad");emit(isOffline?"offline":"error",{detail});
    const gate=document.getElementById("pn-cloud-gate");
    if(gate){
      const p=gate.querySelector(".pn-cloud-card p");
      if(p)p.textContent="Cloud reconciliation stopped: "+detail+". Your browser ledger has not been replaced.";
    }
    console.warn("PROFITNODE CLOUD: sync interrupted",error);
  }
  async function promoteLocal(local,remote,archiveCloud){
    if(archiveCloud)await archiveDivergence(remote.ledger,null,remote,"PRE_PROMOTE_CLOUD_COPY");else backupLocal("pre-authority-migration");const saved=await casWrite(local,remote.revision);
    if(!saved){await archiveThenApply(await fetchCloud(),localLedger(),pendingQueue(),"PROMOTE_RACE");return}applyRemote(saved,"LOCAL_DESCENDANT_PROMOTED",true);
  }
  async function reconcileOnBoot(){
    if(!user||checking||localWorkspace)return;checking=true;if(!hydrated)setPhase("BOOTING");badgeMsg("CLOUD · RECONCILING","warn");
    try{
      let remote=await fetchCloud();const local=localLedger(),queue=pendingQueue();
      if(!remote){remote=await seedCloud(local||((typeof Store!=="undefined"&&Store.load)?Store.load():{}));applyRemote(remote,"INITIALIZED");return}
      const decision=authorityDecision(local,syncMeta(),remote,queue);emit("boot",{decision});
      if(decision==="CURRENT"){applyRemote(remote,"CURRENT",true);return}
      if(decision==="APPLY_REMOTE"){applyRemote(remote,"AUTHORITATIVE_LOAD",true);return}
      if(decision==="RESUME_QUEUE"){checking=false;await flushQueue();return}
      if(decision==="PROMOTE_LOCAL"){await promoteLocal(local,remote);return}
      if(decision==="PROMOTE_LOCAL_EDITS"){await promoteLocal(local,remote,true);return}
      await archiveThenApply(remote,local,queue,"DIVERGENT_CACHE");
    }finally{checking=false}
  }
  function wireAuthenticated(){closeGate();syncBadge();wrapPersist();badgeMsg("CLOUD · CONNECTING","warn")}
  async function signIn(){
    const email=document.getElementById("pn-cloud-email").value.trim(),password=document.getElementById("pn-cloud-pass").value;message("Signing in...");
    const result=await client.auth.signInWithPassword({email,password});if(result.error)throw result.error;user=result.data.user;lastAuthRefresh=0;wireAuthenticated();await reconcileOnBoot();
  }
  async function signUp(){
    const email=document.getElementById("pn-cloud-email").value.trim(),password=document.getElementById("pn-cloud-pass").value;message("Creating account...");
    const result=await client.auth.signUp({email,password,options:{emailRedirectTo:location.origin}});if(result.error)throw result.error;
    if(result.data.session){user=result.data.user;lastAuthRefresh=0;wireAuthenticated();await reconcileOnBoot()}else message("Account created. Confirm the email, then return here and sign in.");
  }
  function wireGate(){
    shell();const signin=document.getElementById("pn-cloud-signin"),signup=document.getElementById("pn-cloud-signup");
    if(signin)signin.onclick=()=>signIn().catch(error=>message(error.message||String(error),true));
    if(signup)signup.onclick=()=>signUp().catch(error=>message(error.message||String(error),true));
  }
  function wireCrossTab(){
    if(typeof BroadcastChannel==="function"){
      channel=new BroadcastChannel("profitnode-cloud-ledger");
      channel.onmessage=event=>{
        const revision=Number(event&&event.data&&event.data.revision);
        if(!user||!Number.isSafeInteger(revision)||revision<=cloudRevision)return;
        reconcileOnBoot().catch(handleOffline);
      };
    }
    const flushNow=()=>{if(user&&!localWorkspace&&pendingQueue()){clearTimeout(saveTimer);flushQueue().catch(handleOffline)}};
    addEventListener("pagehide",flushNow);
    addEventListener("beforeunload",event=>{if(user&&!localWorkspace&&pendingQueue()){flushNow();event.preventDefault();event.returnValue="A change has not reached the cloud yet."}});
    addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flushNow()});
    addEventListener("online",()=>{if(user&&!localWorkspace)reconcileOnBoot().catch(handleOffline)});
    addEventListener("visibilitychange",()=>{if(user&&!localWorkspace&&document.visibilityState==="visible"&&!pendingQueue())reconcileOnBoot().catch(handleOffline)});
    // Lightweight revision polling keeps concurrently open devices aligned.
    // Fetch the full ledger only when the authoritative revision changes.
    if(typeof setInterval==="function"){
      const poll=setInterval(()=>{
        if(!user||!client||!hydrated||checking||localWorkspace||pendingQueue()||document.visibilityState==="hidden"||navigator.onLine===false)return;
        client.from("profitnode_ledger").select("revision").eq("id",ROW_ID).eq("owner_id",user.id).maybeSingle()
          .then(result=>{if(result&&!result.error&&result.data&&Number(result.data.revision)>cloudRevision)reconcileOnBoot().catch(handleOffline)})
          .catch(handleOffline);
      },30000);
      if(poll&&typeof poll.unref==="function")poll.unref();
    }
  }
  function patchBackupCopy(){
    if(typeof renderBackup!=="function"||renderBackup.__pnCloudCopy)return;
    const original=renderBackup;
    renderBackup=function(){
      return original()
        .replace("Everything here lives only in this browser — back it up so a cleared cache can’t take it with it","Supabase is the authoritative ledger; this browser keeps a recovery cache")
        .replace("PROFITNODE is local-first: everything is stored in this browser’s local storage on this device, nothing is sent anywhere. That means a cleared cache, a private window, or opening the shop on another device starts from zero — export a backup after any real session, and before clearing browser data. Restoring a backup replaces the current ledger entirely.","Supabase is PROFITNODE’s single authoritative ledger. This browser keeps a recovery cache and a temporary offline save queue; queued changes are revision-checked and committed automatically when connected. A full JSON export remains the independent safety backup.");
    };
    renderBackup.__pnCloudCopy=true;
  }
  async function boot(){
    if(!window.supabase||!window.supabase.createClient){console.error("PROFITNODE CLOUD: Supabase client missing");return}
    setPhase("BOOTING");compactLegacyMeta();try{pruneArchivedBackups(2)}catch(_){}migrateBackupsToIdb().catch(()=>{});patchBackupCopy();client=window.supabase.createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});wireCrossTab();
    const result=await client.auth.getUser();
    if(result.data&&result.data.user){user=result.data.user;wireAuthenticated();await reconcileOnBoot()}else{setPhase("SIGNED_OUT");wireGate()}
    client.auth.onAuthStateChange((event,session)=>{
      if(event==="SIGNED_OUT"){user=null;hydrated=false;cloudRevision=0;setPhase("SIGNED_OUT");const badge=document.getElementById("pn-cloud-badge");if(badge)badge.remove();wireGate()}
      else if(session&&session.user&&!user){user=session.user;wireAuthenticated();reconcileOnBoot().catch(handleOffline)}
    });
  }
  window.PN_CLOUD={
    get client(){return client},get user(){return user},get phase(){return phase},get revision(){return cloudRevision},
    pending(){return !!pendingQueue()},backupCount(){return idbKeys().then(k=>k.filter(x=>String(x).startsWith(IDB_BACKUP)).length)},on(fn){if(typeof fn==="function")listeners.push(fn)},emit,fingerprint,
    downloadRecoveryList(){const hook=window.PN_SYNC_REVIEW;window.PN_SYNC_REVIEW=null;try{recoveryAction()}finally{window.PN_SYNC_REVIEW=hook}}
  };
  window.__PN_CLOUD_SYNC_TEST__={writeQueue,pendingQueue,clearQueue,authorityDecision,strictLocalDescendant,fingerprint,meaningful,recoveryCoreFingerprint,isAuditedRecovery,isAuthExpired};
  const style=document.createElement("style");style.textContent='#pn-cloud-gate{position:fixed;inset:0;z-index:9999;background:rgba(5,3,9,.92);display:grid;place-items:center;padding:20px}.pn-cloud-card{width:min(470px,100%);background:#15111c;border:1px solid #7e22ce;box-shadow:0 0 40px rgba(168,85,247,.25);padding:24px;font-family:IBM Plex Mono,monospace}.pn-cloud-kicker{font-size:10px;letter-spacing:.16em;color:#a855f7}.pn-cloud-card h2{margin:6px 0 8px;font:700 24px Oswald,sans-serif}.pn-cloud-card p{color:#c6bbd3;min-height:34px}.pn-cloud-card input{margin:5px 0}.pn-cloud-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.pn-cloud-card button{background:#261e32;color:#fff;border:1px solid #4a3760;padding:9px;cursor:pointer;font:600 11px Oswald,sans-serif;letter-spacing:.05em}.pn-cloud-card button:hover{border-color:#a855f7}#pn-cloud-badge{position:fixed;right:14px;bottom:14px;z-index:9998;background:#15111c;border:1px solid #4a3760;padding:8px 10px;font:600 10px IBM Plex Mono,monospace;display:flex;gap:8px;align-items:center;color:#c6bbd3}#pn-cloud-badge button{background:#261e32;color:#fff;border:1px solid #4a3760;padding:4px 8px;cursor:pointer;font:600 10px Oswald,sans-serif}#pn-cloud-badge button:hover{border-color:#a855f7}';document.head.appendChild(style);
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>boot().catch(handleOffline));else boot().catch(handleOffline);
})();


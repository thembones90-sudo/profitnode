/* PROFITNODE — Sync review, sync log, recovery retention and storage readout.
   - Review panel: edits that a reload set aside (profitnode_recovery) are shown in
     plain terms per record, newer than the live copy, with Restore / Dismiss.
   - Sync log: last 50 sync events per device, kept in the cloud row "synclog-<device>".
   - Retention: auto-archived divergence snapshots older than 60 days are removed;
     manual safety snapshots (PRE_*) are kept forever.
   - Backup page: browser storage readout.
   Restoring writes through Store.persist, so it syncs like any normal edit. */
(function installSyncReviewV1(){
  if(typeof window==="undefined"||typeof document==="undefined"||window.PN_SYNC_REVIEW)return;
  const CLOUD=()=>window.PN_CLOUD||null;
  const LOG_KEY="pn_sync_log_v1",DEVICE_KEY="pn_device_id_v1",RETENTION_KEY="pn_recovery_retention_v1";
  const RETENTION_DAYS=60,LOOKBACK_DAYS=45,NEW_ITEM_WINDOW_DAYS=7;
  const AUTO_REASONS=/^(DIVERGENT_CACHE|STALE_QUEUE|CAS_RACE|PROMOTE_RACE|PRE_PROMOTE_CLOUD_COPY)(_LATE_EDITS)?(_MERGED)?$/;
  const HOLDS={CASH:"Concurrent cash movements",TRANSACTION:"Conflicting transaction edits",SALE:"Two sales for the same asset",FLOW:"Duplicate treasury movements",GOODWILL:"Donation allocation conflict",OWNERSHIP:"Component assignment conflict",IDENTITY:"Duplicate record IDs",RULES:"Validation unavailable",RACE:"Repeated edits during sync"};
  const LABELS={integrity:"Requires reconciliation",quests:"Quests",rigs:"Bloodworks rigs",inventory:"Parts vault",projects:"Projects",sales:"Sales",deals:"Deals",timeline:"Timeline",plans:"Plans",repairs:"Repairs",roadTo:"Road To",mail:"Mail",goodwillCampaigns:"Goodwill campaigns",goodwillDonors:"Goodwill people",goodwillDonations:"Goodwill donations",goodwillRigs:"Goodwill rigs",goodwillCandidates:"Goodwill candidates (private)",
    "treasury.balances":"Treasury balances","treasury.obligations":"Treasury obligations","treasury.flows":"Treasury flows","treasury.incomes":"Treasury incomes","treasury.pendingAssets":"Treasury pending assets"};
  const FINANCE=/^treasury\.|^sales$/;
  const esc=v=>String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const sig=v=>{try{return JSON.stringify(v)}catch(_){return ""}};
  const stampOf=r=>{const t=Date.parse(r&&(r.updatedAt||r.createdAt||r.date)||"");return Number.isFinite(t)?t:0};
  const nameOf=r=>String(r&&(r.family?(r.family+(r.variantName&&r.variantName!=="MAIN"?" · "+r.variantName:"")):"")||r&&(r.name||r.title||r.model||r.label||r.client||r.clientName||r.item||r.description)||(r&&r.id?"#"+String(r.id).slice(0,8):"record")).slice(0,80);
  const when=t=>{if(!t)return "";const d=new Date(t);return d.toLocaleDateString(undefined,{day:"numeric",month:"short"})+" "+d.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})};
  function deviceId(){let id=null;try{id=localStorage.getItem(DEVICE_KEY);if(!id){id=(crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2)).slice(0,12);localStorage.setItem(DEVICE_KEY,id)}}catch(_){id="unknown"}return id}
  function deviceLabel(){const ua=navigator.userAgent||"";const browser=navigator.brave?"Brave":/Claude\//.test(ua)?"Claude app":/Edg\//.test(ua)?"Edge":/Firefox\//.test(ua)?"Firefox":/Chrome\//.test(ua)?"Chrome":/Safari\//.test(ua)?"Safari":"Browser";const os=/Windows/.test(ua)?"Windows":/Android/.test(ua)?"Android":/iPhone|iPad/.test(ua)?"iOS":/Mac OS/.test(ua)?"macOS":"";return browser+(os?" · "+os:"")}

  /* ---------- record-level comparison ---------- */
  function collections(ledger){
    const out={};if(!ledger||typeof ledger!=="object")return out;
    Object.keys(LABELS).forEach(path=>{const [a,b]=path.split(".");const v=b?(ledger[a]&&ledger[a][b]):ledger[a];if(Array.isArray(v))out[path]=v});
    return out;
  }
  function changedFields(a,b){const keys=new Set([...Object.keys(a||{}),...Object.keys(b||{})]);return [...keys].filter(k=>!/^(updatedAt|createdAt)$/.test(k)&&sig(a[k])!==sig(b[k]))}
  // A set-aside record is offered only when it is genuinely newer than what is live:
  // a changed record must carry a later timestamp; a missing record must be recent
  // relative to when it was set aside (older ones were most likely deleted on purpose).
  function candidates(snapshots,current,dismissed){
    const live=collections(current),best=new Map();
    const held=new Set(snapshots.filter(s=>/^INTEGRITY_/.test(s.reason)).map(s=>String(s.snapshot_key).split(":INTEGRITY_")[0]));
    snapshots.forEach(snap=>{
      if(/^INTEGRITY_/.test(snap.reason)){
        const key="hold:"+snap.snapshot_key,code=snap.reason.slice(10).replace(/_LATE_EDITS$/,"");
        if(!dismissed[key])best.set(key,{key,path:"integrity",label:HOLDS[code]||"Ledger conflict",stamp:Date.parse(snap.captured_at)||0,snapshot:snap});
        return;
      }
      if(held.has(String(snap.snapshot_key)))return;
      const captured=Date.parse(snap.captured_at)||0,cols=collections(snap.ledger),perMinute={};
      Object.keys(cols).forEach(path=>cols[path].forEach(rec=>{const m=Math.floor(stampOf(rec)/6e4);perMinute[m]=(perMinute[m]||0)+1}));
      Object.keys(cols).forEach(path=>{
        const liveList=live[path]||[],liveNames=new Set(liveList.map(nameOf));
        cols[path].forEach(rec=>{
          if(!rec||rec.id==null)return;const stamp=stampOf(rec);if(!stamp)return;
          const minute=Math.floor(stamp/6e4);
          if(perMinute[minute]>=3&&Math.abs(stamp-captured)<12e4)return;
          const cur=liveList.find(x=>x&&x.id===rec.id);let kind=null,fields=[];
          if(!cur){if(stamp>=captured-NEW_ITEM_WINDOW_DAYS*864e5&&!liveNames.has(nameOf(rec)))kind="missing"}
          else if(sig(cur)!==sig(rec)&&stamp>stampOf(cur)){kind="changed";fields=changedFields(cur,rec)}
          if(!kind)return;
          const key=path+":"+rec.id+":"+stamp;if(dismissed[key])return;
          const prior=best.get(path+":"+rec.id);
          if(!prior||stamp>prior.stamp)best.set(path+":"+rec.id,{key,path,id:rec.id,kind,fields,stamp,record:rec,captured:snap.captured_at,reason:snap.reason,device:snap.source_device});
        });
      });
    });
    return [...best.values()].sort((a,b)=>b.stamp-a.stamp);
  }
  function dismissedMap(){const L=typeof Store!=="undefined"?Store.load():null;return (L&&L.meta&&L.meta.syncReviewDismissed)||{}}
  function restore(item){
    if(item.path==="integrity")throw new Error("Reconcile this copy as a whole.");
    const L=Store.load();const [a,b]=item.path.split(".");
    let list=b?((L[a]=L[a]||{})[b]=Array.isArray(L[a][b])?L[a][b]:[]):(L[a]=Array.isArray(L[a])?L[a]:[]);
    const copy=JSON.parse(JSON.stringify(item.record)),idx=list.findIndex(x=>x&&x.id===item.id);
    if(idx>=0)list[idx]=copy;else list.push(copy);
    if(!Store.persist())throw new Error((Store.error&&Store.error.message)||"Restore could not be saved.");
    if(typeof render==="function")render();
  }
  function dismiss(items){
    const L=Store.load();L.meta=L.meta||{};const map=L.meta.syncReviewDismissed=L.meta.syncReviewDismissed||{};
    items.forEach(i=>{map[i.key]=new Date().toISOString()});
    const keys=Object.keys(map);if(keys.length>400)keys.sort((x,y)=>String(map[x]).localeCompare(String(map[y]))).slice(0,keys.length-400).forEach(k=>delete map[k]);
    if(!Store.persist())throw new Error((Store.error&&Store.error.message)||"Could not save.");
  }

  /* ---------- cloud access ---------- */
  async function fetchSnapshots(){
    const c=CLOUD();if(!c||!c.client||!c.user)throw new Error("Sign in to review set-aside changes.");
    const since=new Date(Date.now()-LOOKBACK_DAYS*864e5).toISOString();
    const res=await c.client.from("profitnode_recovery").select("snapshot_key,ledger,cloud_revision,reason,captured_at,source_device").eq("owner_id",c.user.id).gte("captured_at",since).order("captured_at",{ascending:false}).limit(60);
    if(res.error)throw res.error;return (res.data||[]).filter(r=>AUTO_REASONS.test(String(r.reason||""))||/^INTEGRITY_/.test(r.reason));
  }
  let lastItems=[],counting=false;
  async function refreshCount(){
    if(counting||typeof Store==="undefined")return;counting=true;
    try{lastItems=candidates(await fetchSnapshots(),Store.load(),dismissedMap());paintButton()}catch(_){}finally{counting=false}
  }
  function paintButton(){const b=document.getElementById("pn-cloud-recovery");if(!b)return;const n=lastItems.length;b.textContent=n?"REVIEW ("+n+")":"REVIEW";b.classList.toggle("pn-review-alert",n>0)}

  /* ---------- panel ---------- */
  let panelState={items:[],error:"",busy:false,loading:false};
  function open(){
    let el=document.getElementById("pn-sync-review");
    if(!el){el=document.createElement("div");el.id="pn-sync-review";el.setAttribute("role","dialog");el.setAttribute("aria-label","Set-aside changes");document.body.appendChild(el);el.addEventListener("click",onClick)}
    panelState={items:[],error:"",busy:false,loading:true};paint();
    fetchSnapshots().then(s=>{panelState.items=candidates(s,Store.load(),dismissedMap());lastItems=panelState.items;paintButton()}).catch(e=>{panelState.error=String(e&&e.message||e)}).finally(()=>{panelState.loading=false;paint()});
  }
  function close(){const el=document.getElementById("pn-sync-review");if(el)el.remove()}
  function paint(){
    const el=document.getElementById("pn-sync-review");if(!el)return;const s=panelState;
    const groups={};s.items.forEach(i=>{(groups[i.path]=groups[i.path]||[]).push(i)});
    const body=s.loading?'<p class="sr-empty">Checking the recovery vault…</p>':s.error?'<p class="sr-empty sr-bad">'+esc(s.error)+'</p>':!s.items.length?'<p class="sr-empty">Nothing is waiting. Every set-aside change is either already live or was older than what you have now.</p>':
      Object.keys(groups).map(path=>'<section class="sr-group"><h3>'+esc(LABELS[path]||path)+(FINANCE.test(path)?' <span class="sr-fin">FINANCE</span>':'')+'</h3>'+groups[path].map(i=>
        i.path==="integrity"?'<article class="sr-item"><div class="sr-main"><strong>'+esc(i.label)+'</strong><small>'+esc(when(i.stamp))+' · Cloud r'+esc(i.snapshot.cloud_revision)+' kept. Compare the private copy with the live ledger before re-entering any missing changes. Dismiss only hides this notice.</small></div>'+
        '<div class="sr-act"><button data-sr="copy" data-key="'+esc(i.key)+'">DOWNLOAD COPY</button><button data-sr="dismiss" data-key="'+esc(i.key)+'" class="sr-ghost">DISMISS</button></div></article>':
        '<article class="sr-item"><div class="sr-main"><span class="sr-kind sr-'+i.kind+'">'+(i.kind==="missing"?"NOT IN LEDGER":"NEWER EDIT")+'</span><strong>'+esc(nameOf(i.record))+'</strong>'+
        '<small>'+(i.kind==="changed"?(i.fields.length?"Changed: "+esc(i.fields.slice(0,5).join(", "))+(i.fields.length>5?" +"+(i.fields.length-5):""):"Changed"):"Created here, never uploaded")+' · edited '+esc(when(i.stamp))+' · set aside '+esc(when(Date.parse(i.captured)))+'</small></div>'+
        '<div class="sr-act"><button data-sr="restore" data-key="'+esc(i.key)+'"'+(s.busy?" disabled":"")+'>RESTORE</button><button data-sr="dismiss" data-key="'+esc(i.key)+'" class="sr-ghost"'+(s.busy?" disabled":"")+'>DISMISS</button></div></article>').join("")+'</section>').join("");
    el.innerHTML='<div class="sr-card"><header><div><span class="sr-kicker">PROFITNODE CLOUD</span><h2>SET-ASIDE CHANGES</h2><p>Restore syncs an individual edit. Conflicting transactions stay together in a private recovery copy.</p></div><button data-sr="close" class="sr-x" aria-label="Close">×</button></header>'+
      '<div class="sr-body">'+body+'</div><footer>'+(s.items.length>1?'<button data-sr="dismiss-all" class="sr-ghost"'+(s.busy?" disabled":"")+'>DISMISS ALL</button>':'')+'<button data-sr="log" class="sr-ghost">SYNC LOG</button><button data-sr="download" class="sr-ghost">DOWNLOAD ARCHIVE</button></footer></div>';
  }
  function onClick(ev){
    const t=ev.target;if(t.id==="pn-sync-review"){close();return}
    const b=t.closest&&t.closest("[data-sr]");if(!b)return;const act=b.getAttribute("data-sr"),key=b.getAttribute("data-key");
    if(act==="close")return close();
    if(act==="download"){const c=CLOUD();if(c)c.downloadRecoveryList();return}
    if(act==="log")return showLog();
    const item=panelState.items.find(i=>i.key===key);
    if(act==="copy"&&item?.path==="integrity"){
      const url=window.URL.createObjectURL(new Blob([JSON.stringify(item.snapshot,null,2)],{type:"application/json"}));
      const a=document.createElement("a");a.href=url;a.download="private-conflict-r"+item.snapshot.cloud_revision+".json";
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>window.URL.revokeObjectURL(url),5000);
      return;
    }
    try{
      panelState.busy=true;
      if(act==="restore"&&item){restore(item);log("restored",{path:item.path,id:item.id})}
      if(act==="dismiss"&&item)dismiss([item]);
      if(act==="dismiss-all")dismiss(panelState.items);
      panelState.items=act==="dismiss-all"?[]:panelState.items.filter(i=>i!==item);lastItems=panelState.items;
    }catch(e){panelState.error=String(e&&e.message||e)}finally{panelState.busy=false;paint();paintButton()}
  }
  function showLog(){
    const el=document.getElementById("pn-sync-review");if(!el)return;const events=readLog().slice().reverse();
    el.querySelector(".sr-body").innerHTML='<p class="sr-empty">This device: '+esc(deviceLabel())+'</p>'+(events.length?'<ol class="sr-log">'+events.map(e=>'<li><span>'+esc(when(Date.parse(e.at)))+'</span><b class="sr-ev sr-ev-'+esc(e.type)+'">'+esc(e.type.toUpperCase())+'</b><em>r'+esc(e.revision)+'</em><small>'+esc(e.note||"")+'</small></li>').join("")+'</ol>':'<p class="sr-empty">No sync events recorded yet.</p>');
  }

  /* ---------- sync log ---------- */
  function readLog(){try{return JSON.parse(localStorage.getItem(LOG_KEY)||"[]")}catch(_){return []}}
  let pushTimer=null;
  function log(type,detail,meta){
    const d=detail||{},note=d.reason||d.decision||d.detail||(d.ageMs?Math.round(d.ageMs/1000)+"s unsent":"")||(d.path?(d.path+" "+d.id):"");
    const list=readLog();list.push({at:new Date().toISOString(),type,revision:(meta&&meta.revision)||(CLOUD()&&CLOUD().revision)||0,note:String(note).slice(0,120)});
    while(list.length>50)list.shift();
    try{localStorage.setItem(LOG_KEY,JSON.stringify(list))}catch(_){}
    clearTimeout(pushTimer);pushTimer=setTimeout(pushLog,/archived|error|stalled|storage-full|restored/.test(type)?500:20000);
  }
  async function pushLog(){
    const c=CLOUD();if(!c||!c.client||!c.user)return;
    try{await c.client.from("profitnode_ledger").upsert({id:"synclog-"+deviceId(),owner_id:c.user.id,ledger:{kind:"PROFITNODE_SYNC_LOG",device:deviceLabel(),events:readLog()},revision:1,source_device:navigator.userAgent,updated_at:new Date().toISOString()},{onConflict:"id"})}catch(_){}
  }

  /* ---------- retention ---------- */
  async function retention(){
    const c=CLOUD();if(!c||!c.client||!c.user)return;
    try{if(Date.now()-Number(localStorage.getItem(RETENTION_KEY)||0)<864e5)return;localStorage.setItem(RETENTION_KEY,String(Date.now()))}catch(_){return}
    const cutoff=new Date(Date.now()-RETENTION_DAYS*864e5).toISOString();
    try{const res=await c.client.from("profitnode_recovery").delete().eq("owner_id",c.user.id).in("reason",["DIVERGENT_CACHE","DIVERGENT_CACHE_LATE_EDITS","STALE_QUEUE","STALE_QUEUE_LATE_EDITS","CAS_RACE","CAS_RACE_LATE_EDITS","PROMOTE_RACE","PRE_PROMOTE_CLOUD_COPY","DIVERGENT_CACHE_MERGED","STALE_QUEUE_MERGED","CAS_RACE_MERGED"]).lt("captured_at",cutoff).select("snapshot_key");
      if(!res.error&&res.data&&res.data.length)log("retention",{detail:res.data.length+" old snapshots removed"})}catch(_){}
  }

  /* ---------- wiring ---------- */
  function attach(){
    const c=CLOUD();if(!c){setTimeout(attach,400);return}
    c.on(e=>{
      if(e.type!=="queued")log(e.type,e.detail,e);
      if(e.type==="archived"||(e.type==="loaded"&&!lastItems.length))setTimeout(refreshCount,800);
      if(e.type==="loaded")setTimeout(retention,4000);
    });
  }
  attach();

  /* ---------- Backup page storage readout ---------- */
  function storageUsage(){
    let total=0,ledger=0,backups=0,count=0;
    try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i),v=localStorage.getItem(k)||"",n=k.length+v.length;total+=n;if(k==="profitnode_ledger_v1")ledger=n;if(k.startsWith("profitnode_cloud_backup_")){backups+=n;count++}}}catch(_){}
    return {total,ledger,backups,count};
  }
  const kb=n=>(n/1024).toFixed(0)+" KB";
  if(typeof ROUTES!=="undefined"){
    const route=ROUTES.find(r=>r&&r.key==="backup");
    if(route&&!route.__pnStorageReadout){
      const prev=route.render;route.__pnStorageReadout=true;
      route.render=function(){
        const html=String(prev.apply(this,arguments)),u=storageUsage(),cap=5*1024*1024,pct=Math.min(100,Math.round(u.total/cap*100));
        const block='<section class="pn-storage-readout"><span class="sr-kicker">BROWSER STORAGE</span><div class="psr-bar"><i style="width:'+pct+'%"></i></div>'+
          '<p><b>'+kb(u.total)+'</b> used of ~5 MB typical browser limit ('+pct+'%) · ledger '+kb(u.ledger)+' · '+u.count+' old local backup'+(u.count===1?'':'s')+' '+kb(u.backups)+' · <span id="pn-idb-backups">…</span></p><p class="psr-est" id="pn-storage-estimate"></p></section>';
        setTimeout(()=>{const ib=document.getElementById("pn-idb-backups"),c=CLOUD();if(ib)(c&&c.backupCount?c.backupCount():Promise.resolve(0)).then(n=>{ib.textContent=n+" backup"+(n===1?"":"s")+" in IndexedDB (no size cap)"}).catch(()=>{ib.textContent=""});const el=document.getElementById("pn-storage-estimate");if(el&&navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(e=>{el.textContent="Origin quota reported by this browser: "+(e.quota/1048576).toFixed(0)+" MB"}).catch(()=>{})},0);
        const at=html.lastIndexOf("</");return at>0?html.slice(0,at)+block+html.slice(at):html+block;
      };
    }
  }

  const style=document.createElement("style");style.id="pn-sync-review-style";style.textContent=`
#pn-cloud-recovery.pn-review-alert{color:#120c06!important;background:#f6c453!important;border-color:#f6c453!important;font-weight:700}
#pn-sync-review{position:fixed;inset:0;z-index:9998;background:rgba(6,4,10,.78);backdrop-filter:blur(3px);display:grid;place-items:center;padding:20px;font-family:'IBM Plex Sans',system-ui,sans-serif;color:#f1ecf7}
#pn-sync-review .sr-card{width:min(760px,100%);max-height:min(82vh,900px);display:flex;flex-direction:column;background:#120e19;border:1px solid rgba(168,85,247,.45);border-radius:14px;box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 0 1px rgba(255,255,255,.02) inset}
#pn-sync-review header{display:flex;gap:16px;justify-content:space-between;padding:22px 24px 16px;border-bottom:1px solid rgba(168,85,247,.2)}
#pn-sync-review .sr-kicker,.pn-storage-readout .sr-kicker{font:600 10px 'IBM Plex Mono',monospace;letter-spacing:.18em;color:#a855f7}
#pn-sync-review h2{margin:4px 0 6px;font:700 24px Oswald,sans-serif;letter-spacing:.04em}
#pn-sync-review header p{margin:0;color:#a79db5;font-size:13px;max-width:560px;line-height:1.45}
#pn-sync-review .sr-x{background:none;border:0;color:#a79db5;font-size:26px;line-height:1;cursor:pointer;height:32px}
#pn-sync-review .sr-body{overflow:auto;padding:8px 24px 16px}
#pn-sync-review .sr-group h3{margin:18px 0 8px;font:600 12px 'IBM Plex Mono',monospace;letter-spacing:.12em;color:#cfc4dd;text-transform:uppercase}
#pn-sync-review .sr-fin{font-size:9px;padding:2px 6px;border-radius:4px;background:rgba(246,196,83,.14);color:#f6c453;margin-left:6px}
#pn-sync-review .sr-item{display:flex;gap:14px;align-items:center;justify-content:space-between;padding:12px 14px;margin-bottom:8px;border:1px solid rgba(255,255,255,.07);border-radius:10px;background:rgba(255,255,255,.02)}
#pn-sync-review .sr-main{display:grid;gap:3px;min-width:0}#pn-sync-review .sr-main strong{font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#pn-sync-review .sr-main small{color:#968aa6;font-size:12px}
#pn-sync-review .sr-kind{font:700 9px 'IBM Plex Mono',monospace;letter-spacing:.14em;width:max-content;padding:2px 6px;border-radius:4px}
#pn-sync-review .sr-missing{background:rgba(142,240,160,.12);color:#8ef0a0}#pn-sync-review .sr-changed{background:rgba(168,85,247,.16);color:#c79bff}
#pn-sync-review .sr-act{display:flex;gap:8px;flex:none}
#pn-sync-review button[data-sr]{font:600 11px 'IBM Plex Mono',monospace;letter-spacing:.1em;padding:8px 12px;border-radius:8px;border:1px solid #a855f7;background:#a855f7;color:#0d0912;cursor:pointer}
#pn-sync-review button.sr-ghost{background:transparent;color:#cfc4dd;border-color:rgba(255,255,255,.16)}
#pn-sync-review button:disabled{opacity:.4;cursor:default}
#pn-sync-review footer{display:flex;gap:8px;justify-content:flex-end;padding:14px 24px;border-top:1px solid rgba(168,85,247,.2)}
#pn-sync-review .sr-empty{color:#a79db5;font-size:14px;padding:18px 0}#pn-sync-review .sr-bad{color:#ff6972}
#pn-sync-review .sr-log{list-style:none;margin:0;padding:0}#pn-sync-review .sr-log li{display:grid;grid-template-columns:120px 110px 60px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.05);font:12px 'IBM Plex Mono',monospace;color:#bdb2cb}
#pn-sync-review .sr-ev{color:#8ef0a0}#pn-sync-review .sr-ev-archived,#pn-sync-review .sr-ev-stalled{color:#f6c453}#pn-sync-review .sr-ev-error,#pn-sync-review .sr-ev-storage-full{color:#ff6972}
#pn-sync-review .sr-log small{color:#867a96;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pn-storage-readout{margin:22px 0;padding:16px 18px;border:1px solid rgba(168,85,247,.3);border-radius:10px;background:rgba(168,85,247,.05)}
.pn-storage-readout p{margin:6px 0 0;font-size:13px;color:#cfc4dd}.pn-storage-readout .psr-est{color:#8d8299;font-size:12px}
.pn-storage-readout .psr-bar{height:6px;border-radius:4px;background:rgba(255,255,255,.07);margin-top:10px;overflow:hidden}.pn-storage-readout .psr-bar i{display:block;height:100%;background:linear-gradient(90deg,#8ef0a0,#f6c453 70%,#ff6972)}
@media (max-width:640px){#pn-sync-review .sr-item{flex-direction:column;align-items:stretch}#pn-sync-review .sr-log li{grid-template-columns:1fr 1fr}}
`;document.head.appendChild(style);

  window.PN_SYNC_REVIEW={open,close,refreshCount,candidates,storageUsage,log,readLog};
})();

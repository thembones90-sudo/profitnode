importScripts('capture.js');
chrome.commands.onCommand.addListener(command=>{
  if(command==='reload-radar-grab')chrome.runtime.reload();
});
const PN='https://profitnode.vercel.app', KP='https://www.kupujemprodajem.com';
const JOB='pnRadarJob', SETTINGS='pnRadarGrabSettings', KNOWN='pnRadarKnownAds', LAST='pnRadarLastSweep', KNOWN_AGE=24*3600*1000, KNOWN_MAX=500;
const isOrigin=(u,o)=>{try{return new URL(u).origin===o;}catch(_){return false;}};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let running=false, reading=Promise.resolve();
// Full texts of ads the owner opened in the last day, so the next sweep still knows them.
async function loadKnown(){
  const all=(await chrome.storage.local.get(KNOWN))[KNOWN]||{}, now=Date.now();
  return Object.fromEntries(Object.entries(all).filter(([,k])=>now-Date.parse(k?.rec?.scannedAt)<KNOWN_AGE));
}
async function saveKnown(known,fresh){
  for(const f of fresh)known[f.id]={sig:f.sig,rec:f.rec};
  const keep=Object.entries(known).sort((a,b)=>Date.parse(b[1].rec.scannedAt)-Date.parse(a[1].rec.scannedAt)).slice(0,KNOWN_MAX);
  let size=0;const kept=keep.filter(e=>(size+=JSON.stringify(e).length)<3000000);
  await chrome.storage.local.set({[KNOWN]:Object.fromEntries(kept)}).catch(()=>chrome.storage.local.remove(KNOWN));
}
async function save(job){await chrome.storage.session.set({[JOB]:job});}
async function deliver(tabId,message) {
  // Isolated-world listener on the PROFITNODE tab, never on KP.
  return (await chrome.scripting.executeScript({target:{tabId},func:message=>{
    return new Promise(resolve=>{
      let timer,interval,finished=false;
      const done=result=>{if(finished)return;finished=true;clearTimeout(timer);clearInterval(interval);window.removeEventListener('message',receive);resolve(result);};
      const receive=e=>{const d=e.data;if(e.source!==window||e.origin!==location.origin||!d||d.type!=='PN_RADAR_GRAB_ACK'||d.v!==1||d.id!==message.id)return;done(d);};
      const send=()=>window.postMessage(message,location.origin);
      window.addEventListener('message',receive);
      timer=setTimeout(()=>done({ok:false,error:'RADAR did not acknowledge. Sign in or update PROFITNODE, then retry.'}),25000);
      interval=setInterval(send,1200);send();
    });
  },args:[message]}))[0].result;
}
// An ad the owner opened. Only ads from the last sweep are kept; everything else they browse is ignored.
async function adRead(rec,sender){
  /* KP changes the address without reloading; the sender's own url keeps the first one, the tab has the current one */
  const at=sender.frameId===0&&sender.tab?.url||sender.url, id=rec?.adId, page=(String(at).match(/\/oglas\/(\d+)/)||[])[1];
  if(!isOrigin(at,KP)||typeof id!=='string'||id!==page)return;
  const fail=async reason=>{const x=(await chrome.storage.local.get('pnRadarReadFailures')).pnRadarReadFailures||{};x[id]={reason:String(reason||'READ_FAILED').slice(0,120),at:Date.now()};await chrome.storage.local.set({pnRadarReadFailures:x});return {tone:'LOOK',head:'Not updated',todo:String(reason||'Full ad read failed.'),part:''};};
  const last=(await chrome.storage.local.get(LAST))[LAST]||{};
  if(!Object.hasOwn(last,id))return;
  await saveKnown(await loadKnown(),[{id,sig:last[id],rec}]);
  const note=todo=>({tone:'LOOK',head:'Not updated',todo,part:''});
  const tab=await awakeTab();
  if(!tab)return fail('Open PROFITNODE, then reload this ad to see the verdict.');
  const ack=await deliver(tab.id,{type:'PN_RADAR_AD',v:1,id:crypto.randomUUID(),scan:rec});
  if(ack?.say)return ack.say;
  if(ack?.ok||ack?.error==='NOT_IN_SWEEP')return null;
  return fail(ack?.error==='SIGNED_OUT'?'Sign in to PROFITNODE, then reload this ad.':'PROFITNODE did not answer. Refresh it, then reload this ad.');
}
// A tab the browser put to sleep cannot answer, so prefer one that is awake and wake one only if there is no other.
async function awakeTab(){
  const tabs=await chrome.tabs.query({url:PN+'/*'}), awake=tabs.filter(t=>!t.discarded);
  if(awake.length)return awake.find(t=>t.active)||awake[0];
  if(!tabs[0])return null;
  await chrome.tabs.reload(tabs[0].id);return targetTab();
}
// The list behind a KP saved-search notification the owner clicked. KP forwards it to a results page marked saved=true.
function isNotified(u){
  try{const x=new URL(u);return x.origin===KP&&(x.pathname.startsWith('/sacuvana-pretraga-obavestenje/')||/\/pretraga\/?$/.test(x.pathname)&&x.searchParams.get('saved')==='true');}catch(_){return false;}
}
const inTab=async(tabId,func,args=[])=>(await chrome.scripting.executeScript({target:{tabId},func,args}))[0]?.result;
// Reads only the page already on screen (depth 1 makes no request) and adds its ads to RADAR without leaving KP.
async function notified(tabId,url){
  let before=0,ready=false;
  for(let i=0;i<15&&!ready;i++){
    await pause(500);
    if((await chrome.tabs.get(tabId)).url!==url)return;
    const n=await inTab(tabId,()=>document.querySelectorAll('a[href*="/oglas/"]').length);
    ready=n>0&&n===before;before=n;
  }
  if(!ready||running)return;
  await chrome.scripting.executeScript({target:{tabId},files:['capture.js','verdict.js']});
  const got=await inTab(tabId,o=>captureKP(o).catch(()=>null),[{depth:1,known:await loadKnown()}]);
  if(!got?.count)return;
  const say=async s=>{if((await chrome.tabs.get(tabId)).url===url)await inTab(tabId,s=>showVerdict(s),[s]);};
  const note=todo=>say({tone:'LOOK',head:'Not added',todo,part:''});
  const tab=await awakeTab()||await targetTab();
  const ack=await deliver(tab.id,{type:'PN_RADAR_ADD',v:1,id:crypto.randomUUID(),payload:got.payload,deepScans:got.deepScans});
  if(!ack?.ok)return note(ack?.error==='SIGNED_OUT'?'Sign in to PROFITNODE, then reload this page.':'PROFITNODE did not answer. Refresh it, then reload this page.');
  // These ads now count as part of the sweep, so opening one gets a verdict too.
  const last=(await chrome.storage.local.get(LAST))[LAST]||{};
  for(const id of Object.keys(got.sigs))delete last[id];
  await chrome.storage.local.set({[LAST]:Object.fromEntries(Object.entries({...last,...got.sigs}).sort((a,b)=>Number(b[0])-Number(a[0])).slice(0,1500))});
  if(ack.say)await say(ack.say);
}
const handled=new Map();
chrome.tabs.onUpdated.addListener((tabId,change,tab)=>{
  if(tab.status!=='complete'||!(change.url||change.status)||!isNotified(tab.url))return;
  const seen=handled.get(tabId);
  if(seen&&seen.url===tab.url&&Date.now()-seen.at<5000)return;
  handled.set(tabId,{url:tab.url,at:Date.now()});
  reading=reading.then(()=>notified(tabId,tab.url)).catch(()=>null);
});
chrome.tabs.onRemoved.addListener(id=>handled.delete(id));
async function targetTab(){
  const tabs=await chrome.tabs.query({url:PN+'/*'});
  const tab=tabs.find(t=>t.active)||tabs[0]||await chrome.tabs.create({url:PN+'/',active:false});
  for(let i=0;i<40;i++){const now=await chrome.tabs.get(tab.id);if(now.status==='complete'&&isOrigin(now.url,PN))return now;await pause(500);}
  throw Error('PROFITNODE did not load.');
}
// A click on the verdict is the owner's navigation request. Reuse an open app tab without reloading it.
async function openRadar(){
  const tabs=await chrome.tabs.query({url:PN+'/*'});
  const tab=tabs.find(t=>t.active&&!t.discarded)||tabs.find(t=>!t.discarded);
  if(tab){
    let routed=false,hasRows=false;
    try{
      const result=await chrome.scripting.executeScript({target:{tabId:tab.id},world:'MAIN',func:()=>{
        if(typeof state==='undefined'||typeof render!=='function'||!window.PN_RADAR_UI)return false;
        state.route='radar';render();
        return {routed:true,hasRows:!!document.querySelector('[data-rd-results] .rd-row')};
      }});
      routed=result[0]?.result?.routed===true;hasRows=result[0]?.result?.hasRows===true;
    }catch(_e){}
    if(routed){
      await chrome.tabs.update(tab.id,{active:true});
      if(tab.windowId!=null)await chrome.windows.update(tab.windowId,{focused:true}).catch(()=>{});
      // A live route change can show an empty table while the saved sweep lives in IndexedDB.
      // Reload only in that case, after writing #/radar, so a populated page keeps its live state.
      if(!hasRows)await chrome.tabs.reload(tab.id);
      return;
    }
  }
  await chrome.tabs.create({url:PN+'/#/radar',active:true});
}
async function sendJob(job){
  job.status='delivering';await save(job);
  const tab=await targetTab();
  const ack=await deliver(tab.id,{type:'PN_RADAR_GRAB',v:1,id:job.id,payload:job.payload,deepScans:job.deepScans||{}});
  if(!ack?.ok)throw Error(ack?.error==='SIGNED_OUT'?'Sign in to PROFITNODE and retry delivery.':ack?.error||'No successful RADAR acknowledgement.');
  job.status='done';job.sifted=ack.count;delete job.error;await save(job);
  await chrome.tabs.update(tab.id,{active:true});
  if(tab.windowId!=null)await chrome.windows.update(tab.windowId,{focused:true}).catch(()=>{});
}
async function run(m){
  if(running)return;
  running=true;
  // Keep the MV3 worker alive during slow multi-page fetches even after the popup closes.
  const keepAlive=setInterval(()=>chrome.storage.session.get(JOB).catch(()=>{}),15000);
  let job;
  try {
    if(m.type==='RETRY'){
      job=(await chrome.storage.session.get(JOB))[JOB];
      if(!job?.payload)throw Error('No capture to retry.');
    } else {
      job={id:crypto.randomUUID(),status:'capturing',count:0,pages:0};
      await save(job);
      const tab=await chrome.tabs.get(m.tabId);
      if(!isOrigin(tab.url,KP))throw Error('Open a KP results page.');
      const d=m.options?.depth, options={depth:Number.isInteger(d)&&d>=1&&d<=10?d:3};
      await chrome.storage.local.set({[SETTINGS]:options});
      const known=await loadKnown();
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['capture.js']});
      const result=(await chrome.scripting.executeScript({target:{tabId:tab.id},func:options=>captureKP(options),args:[{...options,known}]}))[0]?.result;
      if(!result?.count)throw Error('No advertisements captured.');
      const {sigs,...captured}=result;
      await chrome.storage.local.set({[LAST]:sigs});
      Object.assign(job,captured);
    }
    await sendJob(job);
  }catch(e){job=job||{id:crypto.randomUUID()};job.status='error';job.error=e.message||String(e);await save(job);}
  finally{clearInterval(keepAlive);running=false;}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.id===chrome.runtime.id&&m?.type==='AD_READ'){reading=reading.then(()=>adRead(m.rec,s)).catch(()=>null);reading.then(say=>reply(say||null));return true;}
  if(s.id===chrome.runtime.id&&m?.type==='OPEN_RADAR'&&s.frameId===0&&isOrigin(s.tab?.url||s.url,KP)){
    openRadar().then(()=>reply({ok:true}),e=>reply({ok:false,error:String(e.message||e)}));return true;
  }
  if(s.id!==chrome.runtime.id||!m||!['START_JOB','RETRY','STATUS'].includes(m.type))return;
  if(m.type==='STATUS'){
    (async()=>{const j=(await chrome.storage.session.get(JOB))[JOB];if(!running&&j&&['capturing','delivering'].includes(j.status)){j.status='error';j.error='Capture interrupted. Retry delivery or start a new sweep.';await save(j);}return {ok:true};})().then(reply,e=>reply({ok:false,error:e.message}));return true;
  }
  if(running){reply({ok:false,error:'A capture is already running.'});return;}
  run(m);reply({ok:true});
});

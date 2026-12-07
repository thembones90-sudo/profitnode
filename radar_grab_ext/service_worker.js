importScripts('capture.js');
const PN='https://profitnode.vercel.app', KP='https://www.kupujemprodajem.com';
const JOB='pnRadarJob', SETTINGS='pnRadarGrabSettings';
const isOrigin=(u,o)=>{try{return new URL(u).origin===o;}catch(_){return false;}};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let running=false;
async function save(job){await chrome.storage.session.set({[JOB]:job});}
async function deliver(tabId,id,payload,deepScans) {
  // Isolated-world listener on the PROFITNODE tab, never on KP.
  return (await chrome.scripting.executeScript({target:{tabId},func:(id,payload,deepScans)=>{
    return new Promise(resolve=>{
      let timer,interval,finished=false;
      const done=result=>{if(finished)return;finished=true;clearTimeout(timer);clearInterval(interval);window.removeEventListener('message',receive);resolve(result);};
      const receive=e=>{const d=e.data;if(e.source!==window||e.origin!==location.origin||!d||d.type!=='PN_RADAR_GRAB_ACK'||d.v!==1||d.id!==id)return;done(d);};
      const send=()=>window.postMessage({type:'PN_RADAR_GRAB',v:1,id,payload,deepScans},location.origin);
      window.addEventListener('message',receive);
      timer=setTimeout(()=>done({ok:false,error:'RADAR did not acknowledge. Sign in or update PROFITNODE, then retry.'}),25000);
      interval=setInterval(send,1200);send();
    });
  },args:[id,payload,deepScans||{}]}))[0].result;
}
async function targetTab(){
  const tabs=await chrome.tabs.query({url:PN+'/*'});
  const tab=tabs.find(t=>t.active)||tabs[0]||await chrome.tabs.create({url:PN+'/',active:false});
  for(let i=0;i<40;i++){const now=await chrome.tabs.get(tab.id);if(now.status==='complete'&&isOrigin(now.url,PN))return now;await pause(500);}
  throw Error('PROFITNODE did not load.');
}
async function sendJob(job){
  job.status='delivering';await save(job);
  const tab=await targetTab();
  const ack=await deliver(tab.id,job.id,job.payload,job.deepScans);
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
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:['capture.js']});
      const result=(await chrome.scripting.executeScript({target:{tabId:tab.id},func:options=>captureKP(options),args:[options]}))[0]?.result;
      if(!result?.count)throw Error('No advertisements captured.');
      Object.assign(job,result);
    }
    await sendJob(job);
  }catch(e){job=job||{id:crypto.randomUUID()};job.status='error';job.error=e.message||String(e);await save(job);}
  finally{clearInterval(keepAlive);running=false;}
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(s.id!==chrome.runtime.id||!m||!['START_JOB','RETRY','STATUS'].includes(m.type))return;
  if(m.type==='STATUS'){
    (async()=>{const j=(await chrome.storage.session.get(JOB))[JOB];if(!running&&j&&['capturing','delivering'].includes(j.status)){j.status='error';j.error='Capture interrupted. Retry delivery or start a new sweep.';await save(j);}return {ok:true};})().then(reply,e=>reply({ok:false,error:e.message}));return true;
  }
  if(running){reply({ok:false,error:'A capture is already running.'});return;}
  run(m);reply({ok:true});
});
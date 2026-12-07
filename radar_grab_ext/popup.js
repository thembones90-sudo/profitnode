const $=id=>document.getElementById(id);
const JOB='pnRadarJob', SETTINGS='pnRadarGrabSettings';
let tab,job;
function paint(){
  const busy=['capturing','delivering'].includes(job?.status);
  $('go').disabled=busy||!tab?.url?.startsWith('https://www.kupujemprodajem.com/');
  $('fallback').hidden=!(job?.payload&&job?.status==='error');
  const status=job?.status;
  const checked=Number.isInteger(job?.verified)&&Number.isInteger(job?.count)?'\nFull descriptions checked: '+job.verified+'/'+job.count+(job.reused?' ('+job.reused+' remembered)':'')+'.':'';
  $('status').textContent=status==='capturing'?(job.total?'Checking ads '+job.checked+'/'+job.total+'…':'Reading KP pages…'):status==='delivering'?job.count+' ads captured.'+checked+'\nSending to RADAR…':status==='done'?job.sifted+' ads sifted in RADAR.'+checked+(job.warning?'\n'+job.warning:''):status==='error'?job.error+(job.count?'\n'+job.count+' ads preserved.':'')+checked:$('go').disabled?'Open a KP results tab.':'Ready.';
}
async function init(){
  [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  const settings=(await chrome.storage.local.get(SETTINGS))[SETTINGS]||{};
  $('depth').value=String(settings.depth||3);
  await chrome.runtime.sendMessage({type:'STATUS'});
  job=(await chrome.storage.session.get(JOB))[JOB];paint();
}
$('go').onclick=async()=>{job={status:'capturing'};paint();const r=await chrome.runtime.sendMessage({type:'START_JOB',tabId:tab.id,options:{depth:Number($('depth').value)}});if(!r?.ok){job={status:'error',error:r?.error||'Could not start.'};paint();}};
$('retry').onclick=async()=>{const r=await chrome.runtime.sendMessage({type:'RETRY'});if(!r?.ok)$('status').textContent=r?.error||'Could not retry.';};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(job.payload);$('status').textContent='Copied. Paste into RADAR and initiate sweep.';}catch(e){$('status').textContent='Clipboard blocked: '+e.message;}};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='session'&&changes[JOB]){job=changes[JOB].newValue;paint();}});
init().catch(e=>$('status').textContent=e.message);

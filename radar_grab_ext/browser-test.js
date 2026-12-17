'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..'), KP='https://www.kupujemprodajem.com', PN='https://profitnode.vercel.app';
const LIVE=process.argv.includes('--live');
const SEARCH=process.env.RADAR_TEST_SEARCH||KP+'/kompjuteri-desktop/graficke-kartice/pretraga?categoryId=10&groupId=102&priceTo=180&currency=eur&condition=used&immediateAvailable=yes&order=price%20desc&ignoreUserId=no';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const browserPath=process.env.CHROME_PATH||path.join(process.env.LOCALAPPDATA,'BraveSoftware','Brave-Browser','Application','brave.exe');
const profile=fs.mkdtempSync(path.join(process.env.TEMP,'radar-grab-browser-'));
class CDP{
 constructor(url){this.url=url;this.i=0;this.calls=new Map();this.events={};}
 async open(){this.ws=new WebSocket(this.url);await new Promise((r,j)=>{this.ws.onopen=r;this.ws.onerror=j});this.ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const c=this.calls.get(m.id);if(c){this.calls.delete(m.id);m.error?c.reject(Error(m.error.message)):c.resolve(m.result)}}else for(const f of this.events[m.method]||[])f(m.params)};return this;}
 on(n,f){(this.events[n]||=[]).push(f);}
 send(method,params={}){return new Promise((resolve,reject)=>{const id=++this.i;this.calls.set(id,{resolve,reject});this.ws.send(JSON.stringify({id,method,params}));});}
 async eval(expression){const r=await this.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
 close(){this.ws?.close();}
}
async function until(fn,ms=25000){const start=Date.now();let last;while(Date.now()-start<ms){try{const r=await fn();if(r)return r;}catch(e){last=e;}await sleep(150);}throw last||Error('Timed out');}
function fixture(url,failed){
 const u=new URL(url),p=Number(u.searchParams.get('page'))||1;if(/\/oglas\/\d+/.test(u.pathname)){const id=u.pathname.split("/").pop();return {status:200,body:id==="197800001"?fs.readFileSync(path.join(process.env.TEMP,"zotac-detail.html"),"utf8").replaceAll("197493383",id).replaceAll("GeForce GTX 1080 ti Zotac AMP EXTREME CORE EDITION","RX 5700 XT 8GB").replace("90 €","13000 din"): "<h1 class=x_name>RX 5700 XT 8GB</h1><h2 class=x_price><span>13000 din</span></h2><div class=x_conditionAndAvailableAdHolder><div>Korisceno (polovno)</div></div><div class=x_sectionTitle>Opis oglasa</div><div class=x_sectionContent>Ispravna, Furmark prosla.</div>"}};if(failed&&p===3)return {status:503,body:'temporary unavailable'};
 const cards=Array.from({length:30},(_,i)=>{const id=i===0?197800001:197800000+p*100+i;const href='/kompjuteri-desktop/graficke-kartice/rx-5700-xt/oglas/'+id;return '<div class="AdItem"><a href="'+href+'"><img src="x.png"></a><section><a href="'+href+'"><div>RX 5700 XT 8GB</div></a><div>Beograd</div><div>Ispravna graficka kartica</div><div>13000 din</div><div>pre 2 dana</div></section></div>';}).join('');
 u.searchParams.set('page',String(p+1));
 const data='<script id="__NEXT_DATA__" type="application/json">{"ads":['+Array.from({length:30},(_,i)=>{const id=i===0?197800001:197800000+p*100+i;return '{"id":'+id+',"userId":5,"user":{"id":9},"conditionId":"'+(i===2?'new':i===3?'as-new':'used')+'"}'}).join(',')+']}</script>';
 return {status:200,body:'<!doctype html><html><body><h1>KP results</h1>'+data+cards+(p<10?'<a aria-label="Sledeća" href="'+u.href.replace(/&/g,'&amp;')+'">Sledeća</a>':'')+'</body></html>'};
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2'};
async function intercept(cdp,handler){
 cdp.on('Fetch.requestPaused',async e=>{try{const out=await handler(e.request.url);const body=Buffer.isBuffer(out.body)?out.body:Buffer.from(out.body||'');await cdp.send('Fetch.fulfillRequest',{requestId:e.requestId,responseCode:out.status||200,responseHeaders:[{name:'Content-Type',value:out.type||'text/html; charset=utf-8'},{name:'Cache-Control',value:'no-store'}],body:body.toString('base64')});}catch(err){try{await cdp.send('Fetch.failRequest',{requestId:e.requestId,errorReason:'Failed'})}catch(_){}}});
 await cdp.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
}
async function main(){
 const browser=spawn(browserPath,['--headless=new','--no-first-run','--no-default-browser-check','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'--disable-extensions-except='+__dirname,'--load-extension='+__dirname,'about:blank'],{stdio:'ignore',windowsHide:true});
 const sockets=[];try{
  const port=await until(()=>{const f=path.join(profile,'DevToolsActivePort');return fs.existsSync(f)?fs.readFileSync(f,'utf8').split(/\r?\n/)[0]:null;});
  const base='http://127.0.0.1:'+port;
  const get=async p=>(await fetch(base+p)).json(), list=()=>get('/json/list');
  const b=await new CDP((await get('/json/version')).webSocketDebuggerUrl).open();sockets.push(b);
  async function page(){const {targetId}=await b.send('Target.createTarget',{url:'about:blank'});const t=await until(async()=>(await list()).find(t=>t.id===targetId));const c=await new CDP(t.webSocketDebuggerUrl).open();sockets.push(c);await c.send('Page.enable');return c;}
  const pn=await page(),kp=await page();let fail=false,opened=0,listed=0,robot=false;
  await intercept(pn,url=>{const u=new URL(url);if(u.origin!==PN||u.pathname.startsWith('/vendor/supabase-js'))return {status:200,type:'text/javascript',body:''};const f=path.resolve(ROOT,u.pathname==='/'?'index.html':'.'+decodeURIComponent(u.pathname));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return{status:404,body:''};return {body:fs.readFileSync(f),type:mime[path.extname(f)]||'application/octet-stream'}});
  if(!LIVE)await intercept(kp,async url=>{if(new URL(url).origin!==KP)return{status:404,body:''};if(new URL(url).pathname.endsWith('x.png'))return{status:404,body:''};if(/\/oglas\/\d+/.test(url))opened++;else if(robot){listed++;return{body:'<body>Otvoren veliki broj stranica</body>'};}return fixture(url,fail)});
  await pn.send('Page.navigate',{url:PN+'/'});
  await kp.send('Page.navigate',{url:SEARCH});
  await until(()=>pn.eval('typeof PN_RADAR_GRAB !== "undefined" && typeof HardwareCatalog !== "undefined"'));
  await pn.eval('loadHardwareCatalog().then(()=>HardwareCatalog.status)');
  await until(()=>pn.eval('HardwareCatalog.status==="ready"'));
  await until(()=>kp.eval(LIVE?'document.querySelectorAll("a[href*=oglas]").length>=2':'document.querySelectorAll("a[href*=oglas]").length===60'),LIVE?30000:25000);
  const wtarget=await until(async()=>(await list()).find(t=>t.type==='service_worker'&&t.url.includes('chrome-extension://')&&t.url.endsWith('/service_worker.js')));
  const worker=await new CDP(wtarget.webSocketDebuggerUrl).open();sockets.push(worker);
  assert.equal(await worker.eval('chrome.runtime.getManifest().name'),'BLOODWORKS RADAR GRAB');
  console.log('PASS Brave loaded MV3 extension');
  const reloadKey=await worker.eval('chrome.commands.getAll().then(xs=>xs.find(x=>x.name==="reload-radar-grab"))');
  assert.equal(reloadKey.name,'reload-radar-grab');
  assert.equal(await worker.eval('chrome.runtime.getManifest().commands["reload-radar-grab"].suggested_key.default'),'Alt+Shift+R');
  console.log('PASS Brave registered the reload command'+(reloadKey.shortcut?' with '+reloadKey.shortcut:'; keyboard binding can be assigned in shortcut settings'));
  const tabId=await worker.eval('chrome.tabs.query({url:"'+KP+'/*"}).then(a=>a[0].id)');
  if(LIVE){
    const expected=await kp.eval('new Set([...document.querySelectorAll("a[href*=oglas]")].map(a=>(a.href.match(/\\/oglas\\/(\\d+)/)||[])[1]).filter(Boolean)).size');
    await worker.eval('run({type:"START_JOB",tabId:'+tabId+',options:{depth:1,newest:false}})');
    const j=await worker.eval('chrome.storage.session.get("pnRadarJob").then(x=>x.pnRadarJob)');
    assert.equal(j.status,'done',JSON.stringify(j).slice(0,500));assert.equal(j.count,expected);assert.equal(j.sifted,j.count);
    const report=await pn.eval('({count:PN_RADAR_UI.ads.length,priced:PN_RADAR_UI.ads.filter(a=>a.priceRaw).length,sample:PN_RADAR_UI.ads.slice(0,3).map(a=>({title:a.title,price:a.priceRaw,location:a.location}))})');
    assert(report.priced>=Math.floor(expected*.7),JSON.stringify(report));
    const deep=await pn.eval('PN_RADAR_UI.out.results.map(x=>({id:x.id,grade:x.grade,deepStatus:x.deepStatus,condition:x.conditionClass}))');console.log('LIVE DEEP '+JSON.stringify({captured:j.count,extracted:j.verified,verified:deep.filter(x=>x.deepStatus==="VERIFIED").length,zotac:deep.find(x=>x.id==="197493383"),statuses:deep.reduce((m,x)=>(m[x.deepStatus]=(m[x.deepStatus]||0)+1,m),{})}));assert(deep.some(x=>x.deepStatus==="VERIFIED"));if(process.env.RADAR_TEST_SEARCH){assert(deep.some(x=>x.id==="197493383"&&x.deepStatus==="VERIFIED"&&x.grade==="JUNK"));return;}console.log('PASS LIVE KP page: '+JSON.stringify(report));
    if(process.argv.includes('--diagnose')){const d=await kp.eval(`(async()=>{const u=new URL(location.href);u.searchParams.set('page','2');const r=await fetch(u);const doc=new DOMParser().parseFromString(await r.text(),'text/html');return {status:r.status,url:r.url,links:[...doc.querySelectorAll('a[href*="page="]')].filter(a=>a.textContent.trim()||a.getAttribute('aria-label')).slice(-15).map(a=>({text:a.textContent.trim(),label:a.getAttribute('aria-label'),href:a.getAttribute('href')}))};})()`);console.log('DIAGNOSTIC '+JSON.stringify(d));return;}
    const depth=process.argv.includes('--ten')?10:5;
    await worker.eval('run({type:"START_JOB",tabId:'+tabId+',options:{depth:'+depth+'}})');
    const multi=await worker.eval('chrome.storage.session.get("pnRadarJob").then(x=>x.pnRadarJob)');
    console.log('LIVE MULTI '+JSON.stringify({status:multi.status,pages:multi.pages,count:multi.count,sifted:multi.sifted,warning:multi.warning,error:multi.error}));
    if(multi.status!=='done'){fs.writeFileSync(path.join(process.env.TEMP,'radar-live-failure.html'),multi.payload||'');console.log('SWEEP DIAGNOSTIC '+JSON.stringify(await pn.eval('({status:PN_RADAR_UI.status,ads:PN_RADAR_UI.ads?.length,summary:PN_RADAR_UI.out?.summary})')));}
    assert.equal(multi.status,'done');assert.equal(multi.pages,depth);assert.equal(multi.sifted,multi.count);assert(multi.count>expected);
    return;
  }
  const popup=await page();await popup.send('Page.navigate',{url:(await worker.eval('chrome.runtime.getURL("popup.html")'))});
  const menu=await until(()=>popup.eval('(()=>{const d=document.getElementById("depth");return d&&document.getElementById("status").textContent?{values:[...d.options].map(o=>Number(o.value)),value:d.value}:null})()'));
  assert.deepEqual(menu,{values:[1,2,3,4,5,6,7,8,9,10],value:'3'});console.log('PASS popup offers 1 to 10 pages and starts at 3');
  assert.equal(await popup.eval('document.getElementById("reload")?.textContent.includes("Reload RADAR GRAB")'),true);
  const sweep=async depth=>{opened=0;await worker.eval('run({type:"START_JOB",tabId:'+tabId+',options:{depth:'+depth+'}})');return worker.eval('chrome.storage.session.get("pnRadarJob").then(x=>x.pnRadarJob)');};
  const grade=id=>pn.eval('(()=>{const r=PN_RADAR_UI.out.results.find(x=>x.id==="'+id+'");return r&&{grade:r.grade,status:r.gradeStatus}})()');
  for(const depth of [1,3]){
    const t=Date.now(),j=await sweep(depth);
    assert.equal(j.status,'done',j.error);assert.equal(j.count,29*depth+1);assert.equal(j.sifted,j.count);assert.equal(j.pages,depth);assert.equal(opened,0);
    assert.equal(await pn.eval('PN_RADAR_UI.out.summary.total'),j.count);
    console.log('PASS '+depth+' pages: '+j.count+' ads sifted in '+((Date.now()-t)/1000).toFixed(1)+' s without opening a single ad');
  }
  const kpNew=await pn.eval('(()=>{const f=id=>((PN_RADAR_UI.out.results.find(x=>x.id===id)||{}).flags||[]).includes("NEW_ITEM");return [f("197800102"),f("197800103"),f("197800104"),f("197800302"),f("197800303"),f("197800304")]})()');
  assert.deepEqual(kpNew,[true,true,false,true,true,false],'KP new and unused cards, on the open page and on fetched pages');
  console.log('PASS KP new and unused cards are kept out of what RADAR learns, from KP\'s own data');
  assert.equal((await grade('197800105')).status,'PROVISIONAL');
  const ad=await page();await intercept(ad,url=>new URL(url).origin!==KP?{status:404,body:''}:fixture(url,false));
  const open=id=>ad.send('Page.navigate',{url:KP+'/kompjuteri-desktop/graficke-kartice/rx-5700-xt/oglas/'+id});
  await open('197800105');await until(async()=>(await grade('197800105')).status==='FINAL');
  assert.equal((await grade('197800106')).status,'PROVISIONAL');
  const seen=()=>ad.eval('document.getElementById("pn-radar-verdict")?.shadowRoot.querySelector(".box").innerText||""');
  const explanation=await until(seen);
  assert.match(explanation,/RADAR · PRICE[^]*Grade [A-Z]+, \d+% (?:below|above) normal[^]*RX 5700 XT 8GB/);
  assert.match(explanation,/Cost:[^]*asking[^]*estimated postage[^]*Reference:[^]*Gap:/);
  assert.match(explanation,/Read: listing title, seller description and KP condition\. Photos not analyzed\./);
  assert.match(explanation,/Most to pay/);assert.doesNotMatch(explanation,/Next ·|inspection|build needs/);
  const verdictSource=fs.readFileSync(path.join(__dirname,'verdict.js'),'utf8');
  const verdictColors=await ad.eval(`(()=>{${verdictSource};showVerdict({grade:'GOD',tone:'MESSAGE',head:'Grade GOD',part:'Test part'});const god=getComputedStyle(document.getElementById('pn-radar-verdict').shadowRoot.querySelector('.box')).borderLeftColor;showVerdict({grade:'A',tone:'MESSAGE',head:'Grade A',part:'Test part'});const ordinary=getComputedStyle(document.getElementById('pn-radar-verdict').shadowRoot.querySelector('.box')).borderLeftColor;return {god,ordinary}})()`);
  assert.deepEqual(verdictColors,{god:'rgb(255, 232, 20)',ordinary:'rgb(62, 207, 126)'});
  console.log('PASS GOD verdict uses lightning yellow; ordinary good deals retain green');
  assert.equal(await pn.eval('PN_RADAR_UI.hunt().expeditionAsks["197800105"]?.verified'),true);
  console.log('PASS opening an ad by hand regrades that ad only and shows the verdict on KP');
  await open('197800001');await until(async()=>(await grade('197800001')).grade==='JUNK');
  assert.equal(await pn.eval('PN_RADAR_UI.hunt().expeditionAsks["197800001"]?.removed'),true);
  console.log('PASS a fault found in the full text turns the ad into JUNK');
  await pn.eval('window.__radarNavMarker=1;state.route="inventory";render();true');
  const junkHidden=await pn.eval('PN_RADAR_UI.hunt().settings.v.hideJunk');
  await ad.eval('document.getElementById("pn-radar-verdict").shadowRoot.querySelector(".box").click();true');
  await until(()=>pn.eval('state.route==="radar"&&PN_RADAR_UI.sel==="197800001"&&Array.from(document.querySelectorAll("[data-rd-results] .rd-row")).some(x=>x.dataset.key==="197800001")'));
  assert.equal(await pn.eval('PN_RADAR_UI.hunt().settings.v.hideJunk'),junkHidden);
  assert.equal(await pn.eval('window.__radarNavMarker'),1);
  console.log('PASS verdict reveals its hidden JUNK ad without changing filters or reloading');
  await open('199999999');await sleep(1500);assert.equal(await seen(),'');
  assert.equal(await worker.eval('chrome.storage.local.get("pnRadarKnownAds").then(x=>Object.keys(x.pnRadarKnownAds).sort().join())'),'197800001,197800105');
  console.log('PASS ads outside the last sweep are ignored');
  /* KP switches ads without reloading: the address changes first, the new text arrives later */
  const swap=async(page,id,note,delay)=>{await page.eval('history.pushState({},"","/kompjuteri-desktop/graficke-kartice/rx-5700-xt/oglas/'+id+'");true');await sleep(delay);
    await page.eval('fetch("/kompjuteri-desktop/graficke-kartice/rx-5700-xt/oglas/'+id+'").then(r=>r.text()).then(h=>{const d=new DOMParser().parseFromString(h,"text/html");d.querySelector("[class*=_sectionContent]").textContent+=" '+note+'";document.body.innerHTML=d.body.innerHTML;return true})');};
  const knownText=id=>worker.eval('chrome.storage.local.get("pnRadarKnownAds").then(x=>x.pnRadarKnownAds["'+id+'"]?.rec.description||"")');
  await open('197800105');await until(seen);
  await swap(ad,'197800106','Druga kartica.',1200);
  await until(async()=>(await grade('197800106')).status==='FINAL');await until(seen);
  assert.match(await knownText('197800106'),/Druga kartica./);
  console.log('PASS the next ad opened without a page reload is read, from its own text');
  const again=await sweep(3);assert.equal(again.read,3);assert.equal(opened,0);assert.equal((await grade('197800105')).status,'FINAL');
  console.log('PASS the next sweep remembers ads already read');
  {
    const total=()=>pn.eval('PN_RADAR_UI.ads.length'),had=await total();let asked=[];
    const list2=await page();await intercept(list2,url=>{const u=new URL(url);if(u.origin!==KP||/x.png$|favicon.ico$/.test(u.pathname))return{status:404,body:""};if(/\/oglas\/\d+/.test(u.pathname))return fixture(url,false);asked.push(u.pathname+u.search);return{status:200,body:fixture(KP+'/pretraga?page=8',false).body};});
    const box=()=>list2.eval('document.getElementById("pn-radar-verdict")?.shadowRoot.querySelector(".box").innerText||""');
    await list2.send('Page.navigate',{url:KP+'/pretraga?categoryId=10&groupId=465'});await sleep(3000);
    assert.equal(await box(),'');assert.equal(await total(),had);
    asked=[];await list2.send('Page.navigate',{url:KP+'/pretraga?categoryId=10&groupId=465&saved=true'});
    assert.match(await until(box),/RADAR[^]*29 new/);assert.equal(await total(),had+29);assert.deepEqual(asked,["/pretraga?categoryId=10&groupId=465&saved=true"]);
    await list2.send('Page.navigate',{url:'about:blank'});await list2.send('Page.navigate',{url:KP+'/sacuvana-pretraga-obavestenje/1/abc'});
    assert.match(await until(box),/Nothing new/);assert.equal(await total(),had+29);
    await open('197800805');await until(async()=>(await grade('197800805')).status==='FINAL');
    await list2.send('Page.navigate',{url:KP+'/moj-kp/obavestenja'});await sleep(800);
    await list2.eval('history.pushState({},"","/pretraga?categoryId=10&groupId=1&saved=true")');
    assert.match(await until(box),/Nothing new/);
    console.log('PASS a list opened from a KP notification is added by itself, other lists are left alone');
    await swap(list2,'197800806','Sa liste.',300);
    await until(async()=>(await grade('197800806')).status==='FINAL');
    assert.match(await until(box),/RADAR · PRICE/);assert.match(await knownText('197800806'),/Sa liste./);
    console.log('PASS an ad opened from the notification list without a reload gets its verdict');
    await pn.eval('state.route="inventory";render();true');
    await list2.eval('document.getElementById("pn-radar-verdict").shadowRoot.querySelector("button").click();true');
    assert.equal(await box(),'');assert.equal(await pn.eval('state.route'),'inventory');
    console.log('PASS closing the verdict does not navigate');
    await swap(list2,'197800807','Jos jedan oglas.',300);
    await until(async()=>(await grade('197800807')).status==='FINAL');await until(box);
    await sleep(500); // let the last sweep finish saving to IndexedDB before simulating an empty live table
    await pn.eval('window.__radarNavMarker=1;state.route="inventory";render();true');
    await list2.eval('document.getElementById("pn-radar-verdict").shadowRoot.querySelector(".box").click();true');
    await until(()=>pn.eval('state.route==="radar"&&!!document.querySelector("[data-rd-results] .rd-row")'));
    assert.equal(await pn.eval('window.__radarNavMarker'),1);
    assert.equal(await pn.eval('PN_RADAR_UI.sel'),'197800807');
    console.log('PASS clicking the verdict keeps a populated RADAR tab live without reloading it');
    await pn.eval('PN_RADAR_UI.out=null;PN_RADAR_UI.ads=[];state.route="inventory";render();true');
    const kpBefore=await list2.eval('location.href');
    await list2.eval('document.getElementById("pn-radar-verdict").shadowRoot.querySelector(".box").click();true');
    await until(()=>pn.eval('typeof PN_RADAR_UI!=="undefined"&&state.route==="radar"&&!!document.querySelector("[data-rd-results] .rd-row")'));
    const radarPage=await pn.eval('({ads:PN_RADAR_UI.out?.summary?.total||0,rows:document.querySelectorAll("[data-rd-results] .rd-row").length,table:!!document.querySelector("[data-rd-results] .rd-table"),empty:document.querySelector("[data-rd-results]")?.innerText||""})');
    assert(radarPage.ads>0&&radarPage.rows>0&&radarPage.table,JSON.stringify(radarPage));
    assert.equal(await pn.eval('window.__radarNavMarker'),1);
    assert.equal(await pn.eval('PN_RADAR_UI.sel'),'197800807');
    assert.equal(await list2.eval('location.href'),kpBefore);
    assert.equal(await worker.eval('chrome.tabs.query({active:true}).then(ts=>ts.some(t=>t.url?.startsWith("'+PN+'/")))'),true);
    console.log('PASS clicking the verdict restores RADAR results from an empty live table without reloading or leaving the KP ad');
    await pn.eval('new Promise((resolve,reject)=>{const q=indexedDB.open("profitnode_radar",1);q.onsuccess=()=>{const tx=q.result.transaction("kv","readwrite");tx.objectStore("kv").put({ads:[]},"last");tx.oncomplete=resolve;tx.onerror=reject};q.onerror=reject})');
    await pn.eval('PN_RADAR_UI.out=null;PN_RADAR_UI.ads=[];state.route="inventory";render();true');
    await list2.eval('document.getElementById("pn-radar-verdict").shadowRoot.querySelector(".box").click();true');
    await until(()=>pn.eval('state.route==="radar"&&document.querySelector("[data-rd-results]")?.innerText.includes("No sweep yet")'));
    assert.equal(await pn.eval('window.__radarNavMarker'),1);
    console.log('PASS missing sweep shows a clear empty state without reloading');
  }
  robot=true;const stopped=await sweep(3);assert.equal(stopped.pages,1);assert.equal(listed,1);assert.match(stopped.warning,/not a robot/);
  console.log('PASS the sweep stops at the KP robot check after one request');
  const popupUrl=await worker.eval('chrome.runtime.getURL("popup.html")');
  const popupTarget=(await list()).find(t=>t.url===popupUrl)?.id;
  assert(popupTarget);
  await popup.eval('setTimeout(()=>document.getElementById("reload").click(),0);true');
  await until(async()=>!(await list()).some(t=>t.id===popupTarget),8000);
  console.log('PASS popup reload command closes the old extension page');
 }finally{for(const c of sockets)c.close();browser.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

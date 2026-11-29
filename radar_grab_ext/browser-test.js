'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..'), KP='https://www.kupujemprodajem.com', PN='https://profitnode.vercel.app';
const SEARCH=KP+'/kompjuteri-desktop/graficke-kartice/pretraga?categoryId=10&priceTo=180&order=price%20desc';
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
 const u=new URL(url),p=Number(u.searchParams.get('page'))||1;if(failed&&p===3)return {status:503,body:'temporary unavailable'};
 const cards=Array.from({length:30},(_,i)=>{const id=i===0?197800001:197800000+p*100+i;const href='/kompjuteri-desktop/graficke-kartice/rx-5700-xt/oglas/'+id;return '<div class="AdItem"><a href="'+href+'"><img src="x.png"></a><section><a href="'+href+'"><div>RX 5700 XT 8GB</div></a><div>Beograd</div><div>Ispravna graficka kartica</div><div>13000 din</div><div>pre 2 dana</div></section></div>';}).join('');
 u.searchParams.set('page',String(p+1));
 return {status:200,body:'<!doctype html><html><body><h1>KP results</h1>'+cards+(p<10?'<a aria-label="Sledeća" href="'+u.href.replace(/&/g,'&amp;')+'">Sledeća</a>':'')+'</body></html>'};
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
  const pn=await page(),kp=await page();let fail=false;
  await intercept(pn,url=>{const u=new URL(url);if(u.origin!==PN)return {status:200,type:'text/javascript',body:''};const f=path.resolve(ROOT,u.pathname==='/'?'index.html':'.'+decodeURIComponent(u.pathname));if(!f.startsWith(ROOT+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile())return{status:404,body:''};return {body:fs.readFileSync(f),type:mime[path.extname(f)]||'application/octet-stream'}});
  await intercept(kp,url=>{if(new URL(url).origin!==KP)return{status:404,body:''};if(new URL(url).pathname.endsWith('x.png'))return{status:404,body:''};return fixture(url,fail)});
  await pn.send('Page.navigate',{url:PN+'/'});
  await kp.send('Page.navigate',{url:SEARCH});
  await until(()=>pn.eval('typeof PN_RADAR_GRAB !== "undefined" && typeof HardwareCatalog !== "undefined"'));
  await pn.eval('loadHardwareCatalog().then(()=>HardwareCatalog.status)');
  await until(()=>pn.eval('HardwareCatalog.status==="ready"'));
  await until(()=>kp.eval('document.querySelectorAll("a[href*=oglas]").length===60'));
  const wtarget=await until(async()=>(await list()).find(t=>t.type==='service_worker'&&t.url.includes('chrome-extension://')&&t.url.endsWith('/service_worker.js')));
  const worker=await new CDP(wtarget.webSocketDebuggerUrl).open();sockets.push(worker);
  assert.equal(await worker.eval('chrome.runtime.getManifest().name'),'BLOODWORKS RADAR GRAB');
  console.log('PASS Brave loaded MV3 extension');
  const tabId=await worker.eval('chrome.tabs.query({url:"'+KP+'/*"}).then(a=>a[0].id)');
  for(const depth of [1,5,10]){
    await worker.eval('run({type:"START_JOB",tabId:'+tabId+',options:{depth:'+depth+',newest:false}})');
    const j=await worker.eval('chrome.storage.session.get("pnRadarJob").then(x=>x.pnRadarJob)');
    assert.equal(j.status,'done',JSON.stringify(j).slice(0,500));
    assert.equal(j.count,29*depth+1);assert.equal(j.sifted,j.count);assert.equal(j.pages,depth);
    assert.equal(await pn.eval('state.route'),'radar');assert.equal(await pn.eval('PN_RADAR_UI.out.summary.total'),j.count);
    assert(await pn.eval('PN_RADAR_UI.ads.every(a=>a.priceRaw==="13000 din"&&a.location==="Beograd"&&a.title==="RX 5700 XT 8GB")'));
    console.log('PASS '+depth+' pages: '+j.count+' distinct ads captured, transferred, priced and sifted');
  }
  fail=true;await worker.eval('run({type:"START_JOB",tabId:'+tabId+',options:{depth:5,newest:false}})');
  const partial=await worker.eval('chrome.storage.session.get("pnRadarJob").then(x=>x.pnRadarJob)');
  assert.equal(partial.status,'done',JSON.stringify(partial).slice(0,500));assert.equal(partial.pages,2);assert.equal(partial.count,59);assert.match(partial.warning,/Partial capture/);
  console.log('PASS partial recovery: 59 ads sifted after page 3 failed');
 }finally{for(const c of sockets)c.close();browser.kill();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
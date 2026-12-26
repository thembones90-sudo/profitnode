"use strict";
// OPERATION in a real headless browser, driven through the UI. Synthetic data only.
const fs=require("fs"),http=require("http"),os=require("os"),path=require("path"),{spawn}=require("child_process");
const DIR=__dirname,checks=[],errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms)),check=(name,ok,detail="")=>checks.push([name,!!ok,detail]);
function browserPath(){
  const explicit=process.env.CHROME_PATH||process.env.CHROMIUM_PATH;if(explicit&&fs.existsSync(explicit))return explicit;
  for(const c of ["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"])if(fs.existsSync(c))return c;
  for(const root of [process.env.PROGRAMFILES,process.env["PROGRAMFILES(X86)"],process.env.LOCALAPPDATA].filter(Boolean))for(const parts of [["Google","Chrome","Application","chrome.exe"],["Microsoft","Edge","Application","msedge.exe"]]){const c=path.join(root,...parts);if(fs.existsSync(c))return c}
  return null;
}
function staticServer(){
  const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".woff2":"font/woff2"};
  return http.createServer((req,res)=>{const p=decodeURIComponent(new URL(req.url,"http://local").pathname),rel=p==="/"?"index.html":p.replace(/^\/+/,""),file=path.resolve(DIR,rel);
    if(!file.startsWith(path.resolve(DIR)+path.sep)){res.writeHead(403).end();return}
    fs.readFile(file,(err,body)=>{if(err){res.writeHead(404).end();return}res.writeHead(200,{"Content-Type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","Cache-Control":"no-store"});res.end(body)})});
}
class Cdp{
  constructor(url){this.url=url;this.id=0;this.pending=new Map();this.events=new Map()}
  async open(){this.ws=new WebSocket(this.url);await new Promise((res,rej)=>{this.ws.onopen=res;this.ws.onerror=rej});
    this.ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&this.pending.has(m.id)){const {resolve,reject}=this.pending.get(m.id);this.pending.delete(m.id);m.error?reject(new Error(m.error.message)):resolve(m.result||{})}else if(m.method)(this.events.get(m.method)||[]).forEach(fn=>fn(m.params||{}))}}
  on(n,fn){const l=this.events.get(n)||[];l.push(fn);this.events.set(n,l)}
  send(method,params={}){const id=++this.id;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.ws.send(JSON.stringify({id,method,params}))})}
  close(){if(this.ws)this.ws.close()}
}
async function waitFor(fn,timeout=12000){const t=Date.now();let last;while(Date.now()-t<timeout){try{const v=await fn();if(v)return v}catch(e){last=e}await delay(100)}throw last||new Error("timeout")}

async function main(){
  const exe=browserPath();if(!exe)throw new Error("Chrome or Edge was not found");
  const server=staticServer();await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const url=`http://127.0.0.1:${server.address().port}/`,profile=fs.mkdtempSync(path.join(os.tmpdir(),"profitnode-operation-"));
  const browser=spawn(exe,["--headless=new","--no-sandbox","--disable-gpu","--no-first-run","--no-default-browser-check","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"],{stdio:["ignore","ignore","pipe"],windowsHide:true});
  let cdp;
  try{
    const active=path.join(profile,"DevToolsActivePort");await waitFor(()=>fs.existsSync(active));
    const port=fs.readFileSync(active,"utf8").split(/\r?\n/)[0];
    const targets=await waitFor(async()=>{const r=await fetch(`http://127.0.0.1:${port}/json/list`);return r.ok&&r.json()});
    cdp=new Cdp(targets.find(t=>t.type==="page").webSocketDebuggerUrl);await cdp.open();
    cdp.on("Runtime.exceptionThrown",e=>errors.push("EXCEPTION: "+(e.exceptionDetails&&(e.exceptionDetails.exception&&e.exceptionDetails.exception.description||e.exceptionDetails.text))));
    cdp.on("Runtime.consoleAPICalled",e=>{if(["error","warning"].includes(e.type)){const msg=e.args.map(a=>a.value||a.description||"").join(" ");if(!/PROFITNODE CLOUD: Supabase client missing/.test(msg))errors.push(e.type+": "+msg)}});
    cdp.on("Log.entryAdded",e=>{if(e.entry&&["error","warning"].includes(e.entry.level)){const m=e.entry.text+" "+(e.entry.url||"");if(!/fonts\.googleapis|ERR_NETWORK_ACCESS_DENIED|supabase|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED/.test(m))errors.push(m)}});
    await Promise.all([cdp.send("Page.enable"),cdp.send("Runtime.enable"),cdp.send("Log.enable"),cdp.send("DOM.enable")]);
    const nav=async u=>{const p=new Promise(r=>cdp.on("Page.loadEventFired",r));await cdp.send("Page.navigate",{url:u});await p;await delay(1500)};
    const ev=async expr=>{if(process.env.GW_DEBUG)console.log("STEP "+expr.replace(/const $=[^;]*;/,"").slice(0,90));const r=await cdp.send("Runtime.evaluate",{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(expr.slice(0,80)+" :: "+(r.exceptionDetails.exception&&r.exceptionDetails.exception.description));return r.result.value};
    const size=(w,h,mobile)=>cdp.send("Emulation.setDeviceMetricsOverride",{width:w,height:h,deviceScaleFactor:1,mobile:!!mobile});
    const shot=async name=>{await ev("document.getElementById('pn-cloud-gate')?.style.setProperty('display','none','important');document.getElementById('pn-cloud-badge')?.style.setProperty('display','none','important')");await delay(250);const s=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});const f=path.join(os.tmpdir(),"profitnode-goodwill-"+name+".png");fs.writeFileSync(f,Buffer.from(s.data,"base64"));return f};
    const H=`const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));const click=s=>{const e=typeof s==="string"?$(s):s;if(!e)throw Error("missing "+s);e.click()};const fill=(form,vals)=>{if(!$(form))throw Error("no form "+form);Object.entries(vals).forEach(([k,v])=>{const el=$(form).elements.namedItem(k);if(!el)throw Error("no field "+k);if(el.type==="checkbox")el.checked=!!v;else el.value=v;el.dispatchEvent(new Event("change",{bubbles:true}))});return $(form)};const submit=f=>f.requestSubmit();`;
    const shots=[];
    await size(2560,1440);await nav(url);
    await ev("loadHardwareCatalog().then(()=>{render();return 1})");
    await ev("(()=>{const g=RoadTo.create({name:'Synthetic GPU goal',category:'GPU',target:60000});RoadTo.addFunds(g.id,24000,'start','RSD');RoadTo.create({name:'Second goal',category:'RAM',target:15000});PN_RIG_FUND.start(73685);state.route='roadto';render();return 1})()");
    const P="JSON.stringify(Store.load().roadTo.filter(g=>g.status!=='OPERATION'))",before=await ev(P);
    check("no operation card before a file is loaded",await ev("!document.querySelector('.op-card')"));
    const file={format:"profitnode-operation",version:1,id:"testbed",name:"OPERATION TESTBED",subtitle:"Synthetic PC",quests:[
      {name:"First light",category:"CPU",objective:"Processor upgrade",current:"AMD Ryzen 5 3600X",target:"AMD Ryzen 5 5500",acquired:{match:"5500",manufacturer:"AMD",model:"Ryzen 5 5500",price:7000,currency:"RSD",postage:null,arrived:true},retired:{manufacturer:"AMD",model:"Ryzen 5 3600X",to:"BLOODWORKS"}},
      {name:"Skyline",category:"OTHER",icon:"MONITOR",peripheralType:"MONITOR",objective:"New monitor",specs:[{label:"Size",value:"27 inches"},{label:"Resolution",value:""}],stage:"HUNTING"},
      {name:"Overdrive",category:"GPU",objective:"Graphics card upgrade",current:"Sapphire RX 580 4GB",stage:"PLANNED",retired:{manufacturer:"Sapphire",model:"Radeon RX 580 4GB",to:"GOODWILL"}}]};
    await ev("window.__saved=[];window.exportBackup=exportBackup=()=>{window.__saved.push(JSON.parse(JSON.stringify(Store.load())))};1");
    const load=()=>ev(`(async()=>{${H}HTMLInputElement.prototype.click=function(){if(this.type!=='file')return HTMLElement.prototype.click.call(this)};
      if(!$('#rt-create').open)click('.rt-new-btn');click('[data-op-act="load"]');const i=$('[data-op-file]'),d=new DataTransfer();d.items.add(new File([${JSON.stringify(JSON.stringify(file))}],'op.json'));i.files=d.files;i.dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,300));return $('[data-op-preview]')?.textContent||''})()`);
    const preview=await load();
    check("the file is previewed before anything is saved",/Adds 3 side quests/.test(preview)&&/Not in Parts Vault yet/.test(preview)&&await ev("PN_OPERATION.all().length===0&&Store.all('inventory').length===0"),preview);
    shots.push(await shot("operation-preview"));
    const fund=await ev("PN_RIG_FUND.model().availableRsd");
    await ev("document.querySelector('[data-op-load]').requestSubmit();1");await delay(200);
    const s=await ev(`(()=>{${H}return{n:$$('.op-quest').length,text:$('.op-card').textContent,backup:window.__saved.length===1&&!window.__saved[0].roadTo.some(g=>g.op),stock:Store.all('inventory').map(i=>i.model).join()}})()`);
    check("three side quests show, after a backup",s.n===3&&s.backup&&s.stock==="Ryzen 5 5500",JSON.stringify(s));
    check("the first one is acquired and awaiting, with postage pending",/Acquired, awaiting installation/.test(s.text)&&/7\.000 RSD \+ postage pending/.test(s.text)&&/0 of 3/.test(s.text)&&/Hunting/.test(s.text)&&/Planned/.test(s.text));
    check("other goals and the rig budget are unchanged",await ev(P)===before&&await ev("PN_RIG_FUND.model().availableRsd")===fund&&await ev("!!document.querySelector('.pn-rt-feature')&&document.querySelectorAll('.pn-roadto-card').length===1"));
    await ev("scrollTo(0,0);1");await delay(900);shots.push(await shot("operation-2560"));
    await nav(url);await ev("state.route='roadto';render();1");
    check("everything survives a restart",await ev("document.querySelectorAll('.op-quest').length===3&&Store.all('inventory').length===1"));
    const again=await load();check("loading the file again adds nothing",/Already loaded/.test(again)&&await ev("!document.querySelector('[data-op-load] .btn-primary')"),again);
    await ev("document.querySelector('[data-op-act=\"close-preview\"]').click();document.querySelector('#rt-create').open&&document.querySelector('.rt-new-btn').click();1");
    const edited=await ev(`(()=>{${H}click('[data-op-quest="op-testbed-2"] [data-op-act="edit"]');let f=$('[data-op-form="edit"]');f.elements['spec:s2'].value='2560x1440';f.elements.budget.value='30000';f.requestSubmit();const a=$('[data-op-quest="op-testbed-2"]').textContent;
      click('[data-op-quest="op-testbed-1"] [data-op-act="edit"]');f=$('[data-op-form="edit"]');f.elements.postage.value='450';f.requestSubmit();return{a,b:$('[data-op-quest="op-testbed-1"]').textContent}})()`);
    check("specs, budget and postage are edited on the card",/2560x1440/.test(edited.a)&&/30\.000 RSD/.test(edited.a)&&/7\.450 RSD with postage/.test(edited.b),JSON.stringify(edited));
    const typed=await ev(`(()=>{${H}click('[data-op-quest="op-testbed-2"] [data-op-act="buy"]');const i=$('[data-op-form] [name=price]');i.value='28000';i.dispatchEvent(new Event('input',{bubbles:true}));render();return $('[data-op-form] [name=price]').value})()`);
    check("typing is kept when the page redraws",typed==="28000",typed);
    await ev("document.querySelector('[data-op-quest=\"op-testbed-1\"] [data-op-act=\"install\"]').click();1");await delay(150);
    check("opening the swap form moves nothing",await ev("Store.all('inventory').length===1"));
    shots.push(await shot("operation-swap"));
    const fits="document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.op-card,.op-quest')].every(c=>c.scrollWidth<=c.clientWidth)";
    for(const [w,h,m] of [[1920,1080],[1366,900],[1024,900],[390,844,true]]){await size(w,h,m);await delay(200);check(w+" px: nothing overflows",await ev(fits));if(w===1366||m)shots.push(await shot("operation-"+w))}
    await size(2560,1440);
    const swap=await ev(`(()=>{${H}$('[data-op-form="install"]').requestSubmit();return{t:$('.op-card').textContent,v:Store.all('inventory').map(i=>i.model+(i.costUnknown?'?':'')).join()}})()`);
    check("confirming completes one quest and moves the old part",/1 of 3/.test(swap.t)&&/In Parts Vault/.test(swap.t)&&swap.v==="Ryzen 5 5500,Ryzen 5 3600X?",JSON.stringify(swap));
    const undo=await ev(`(()=>{${H}click('[data-op-quest="op-testbed-1"] [data-op-act="edit"]');click('[data-op-act="undo"]');return{t:$('.op-card').textContent,n:Store.all('inventory').length}})()`);
    check("a mistaken swap can be undone",/0 of 3/.test(undo.t)&&undo.n===1,JSON.stringify(undo));
    const faye=await ev(`(async()=>{const L=Store.load();L.roadTo=L.roadTo.filter(g=>!g.op);L.inventory=[];Store.persist();render();window.PN_CLOUD={user:{id:"u"},phase:"SYNCED",revision:1,pending:()=>false,fingerprint:x=>JSON.stringify(x),on(){},emit(){},client:{from:()=>({insert:async()=>({error:null})})}};document.activeElement?.blur();
      for(let i=0;i<40&&!document.querySelector('[data-operation="faye"]');i++)await new Promise(r=>setTimeout(r,200));return document.querySelector('[data-operation="faye"]')?.textContent||''})()`);
    check("OPERATION FAYE appears by itself once the ledger is synced",/New Blood/.test(faye)&&/Horizon/.test(faye)&&/Evolution/.test(faye)&&/0 of 3/.test(faye)&&/7\.000 RSD \+ postage pending/.test(faye),faye);
    await ev("document.querySelector('[data-operation=\"faye\"]').scrollIntoView({block:'center'});1");await delay(300);shots.push(await shot("operation-faye"));
    check("no console errors or warnings",errors.length===0,errors.join(" | "));
    console.log("Screenshots: "+shots.join(", "));
  }finally{
    if(cdp)cdp.close();browser.kill();if(typeof server.closeAllConnections==="function")server.closeAllConnections();
    await Promise.race([new Promise(r=>server.close(r)),delay(1000)]);try{fs.rmSync(profile,{recursive:true,force:true})}catch(_){}
  }
  let failed=0;for(const [n,ok,d] of checks){console.log((ok?"PASS":"FAIL")+" - "+n+(!ok&&d?" ("+d+")":""));if(!ok)failed++}
  if(failed){console.error("\n"+failed+" OPERATION browser assertion(s) failed.");process.exitCode=1}else console.log("\nALL PASSED ("+checks.length+" OPERATION browser assertions)");
}
main().catch(e=>{console.error("OPERATION BROWSER TEST FAILED - "+(e&&e.stack||e));process.exitCode=1});

"use strict";
// RIG BUDGET in a real headless browser, driven through the UI. Synthetic data only.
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
  const url=`http://127.0.0.1:${server.address().port}/`,profile=fs.mkdtempSync(path.join(os.tmpdir(),"profitnode-rigbudget-"));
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
    await ev("state.route='dashboard';render();1");
    const T="JSON.stringify([Store.load().treasury,Store.load().sales])",before=await ev(T);
    const closed=await ev(`(()=>{${H}const c=$('[data-rig-fund="closed"]');return{text:c?.textContent||'',stored:'rigBudget' in Store.load()}})()`);
    check("COMMAND offers to start the budget and stores nothing by itself",/Start rig budget/.test(closed.text)&&!closed.stored);
    const started=await ev(`(()=>{${H}const f=$('[data-fund-start]');f.elements.amount.value='73685';f.elements.currency.value='RSD';f.requestSubmit();return $('[data-rig-fund="open"]')?.textContent||''})()`);
    check("starting with 73,685 RSD shows 627.11 EUR first",/€627\.11/.test(started)&&/73\.685 RSD/.test(started),started);
    check("starting leaves Treasury and sales untouched",await ev(T)===before);
    await ev("openForm('inventory');1");await delay(300);
    const form=await ev(`(()=>{${H}const s=$('[name="fundingSource"]'),g=s?.closest('.pve-group');return{v:s?.value,group:g?.textContent.slice(0,20)||'',opts:s?[...s.options].map(o=>o.textContent).join():''}})()`);
    check("the part form asks who paid, inside Purchase & value",form.v==="RIG_BUDGET"&&/Purchase/.test(form.group)&&form.opts==="Rig budget,Personal funds,Client funds,Goodwill funds",JSON.stringify(form));
    shots.push(await shot("rigbudget-part-form"));
    const bought=await ev(`(()=>{${H}const f=$('form[data-entity-form="inventory"]'),set=(k,v)=>{f.elements[k].value=v};set('category','GPU');set('manufacturer','Test');set('model','Card');set('purchasePrice','10000');set('currency','RSD');set('estimatedMarketValue','12000');const bad=[...f.elements].filter(e=>e.willValidate&&!e.checkValidity()).map(e=>e.name).join();f.requestSubmit();state.route='dashboard';render();return{bad,a:PN_RIG_FUND.model().availableRsd,row:(click('[data-fund-act="all"]'),$('[data-fund-row]')?.textContent||'')}})()`);
    check("a purchase through the form leaves 63,685 RSD and shows in Details",bought.a===63685&&/Test Card/.test(bought.row),JSON.stringify(bought));
    const entry=await ev(`(()=>{${H}click('[data-fund-act="form"]');const f=$('[data-fund-form]');f.elements.amount.value='50';f.elements.currency.value='EUR';f.elements.note.value='Extra';f.requestSubmit();const add=PN_RIG_FUND.model().availableRsd;
      click('[data-fund-act="form"]');const g=$('[data-fund-form]');g.elements.kind.value='REFUND';g.elements.kind.dispatchEvent(new Event('change',{bubbles:true}));const h=$('[data-fund-form]');h.elements.itemId.value=Store.load().inventory.find(i=>i.model==='Card').id;h.elements.amount.value='2000';h.elements.currency.value='RSD';h.requestSubmit();
      return{add,refund:PN_RIG_FUND.model().availableRsd,open:!!$('[data-fund-form]'),err:$('.rf-error')?.textContent||''}})()`);
    check("money added and a part refund are recorded from the card",entry.add===63685+5875&&entry.refund===63685+5875+2000&&!entry.open&&!entry.err,JSON.stringify(entry));
    const rig=await ev(`(()=>{${H}const d=newRigDraft('SYNTHETIC RIG');d.budget=60000;d.slots.CPU={kind:'PLANNED',label:'Test CPU',cost:12000,originalPrice:12000,currency:'RSD'};state.rigDraft=d;saveRigDraft();state.route='rigbuild';render();const r=$('[data-rig-fund-rail]');const text=r?.textContent||'';click('[data-fund-reserve]');return{text,held:PN_RIG_FUND.model().reservedRsd,after:$('[data-rig-fund-rail]').textContent,oneLine:$('[data-rig-fund-rail]').offsetHeight<60}})()`);
    check("Rig Assembly shows the need and reserves it",/609\.02 free/.test(rig.text)&&/Reserve$/.test(rig.text)&&rig.oneLine&&rig.held===12000&&/102\.13 reserved/.test(rig.after),JSON.stringify(rig));
    await ev("document.querySelector('[data-rig-fund-rail]').scrollIntoView({block:'center'});1");shots.push(await shot("rigbudget-assembly"));
    const over=await ev(`(()=>{${H}state.rigDraft.slots.CPU.cost=900000;render();return $('[data-rig-fund-rail]').textContent})()`);
    check("a build above the free money is warned about",/Short by/.test(over),over);
    await ev("state.rigDraft=null;state.route='dashboard';render();document.querySelector('[data-fund-act=\"all\"]').click();scrollTo(0,0);1");shots.push(await shot("rigbudget-2560"));
    const all=await ev(`(()=>{${H}click('[data-fund-act="all"]');return{n:$$('.rf-more [data-fund-row]').length,rel:!!$('.rf-more [data-fund-release]')}})()`);
    check("Details opens the history with reservations",all.n===3&&all.rel,JSON.stringify(all));
    shots.push(await shot("rigbudget-history"));
    await ev("document.querySelector('[data-fund-act=\"all\"]').click();1");
    const fits="(()=>{const c=document.querySelector('.rf-card');return document.documentElement.scrollWidth<=innerWidth+1&&c.scrollWidth<=c.clientWidth})()";
    for(const w of [1920,1366,1024]){await size(w,900);await delay(150);check(w+" px: nothing overflows",await ev(fits))}
    check("the card stays short when closed",await ev("document.querySelector('.rf-card').offsetHeight")<=150);
    await size(1366,900);shots.push(await shot("rigbudget-1366"));
    await size(390,844,true);await delay(200);shots.push(await shot("rigbudget-phone"));check("phone: nothing overflows",await ev(fits));
    await size(2560,1440);const amount=await ev("PN_RIG_FUND.model().availableRsd");await nav(url);
    check("the budget survives a reload",await ev("PN_RIG_FUND.model().availableRsd")===amount);
    const restore=await ev(`(()=>{${H}const raw=JSON.parse(JSON.stringify(Store.load()));delete raw.rigBudget;state.importPreview={fileName:'old-backup.json',raw,counts:{inventory:raw.inventory.length}};state.route='backup';render();const k=$('[data-fund-keep]');k.scrollIntoView({block:'center'});return{on:k.checked,text:k.closest('label').textContent}})()`);
    check("restoring an older backup offers to keep the budget",restore.on&&/Keep my rig budget/.test(restore.text),JSON.stringify(restore));
    shots.push(await shot("rigbudget-restore"));
    const kept=await ev(`(()=>{${H}click('[data-fund-keep]');const off=!$('[data-fund-keep]').checked;click('[data-fund-keep]');click('[data-import-confirm]');click('[data-import-confirm]');return{off,open:PN_RIG_FUND.isOpen(),a:PN_RIG_FUND.model().availableRsd}})()`);
    check("the tick can be changed, and the kept balance is unchanged",kept.off&&kept.open&&kept.a===amount,JSON.stringify(kept));
    await nav(url);check("the kept budget survives a reload",await ev("PN_RIG_FUND.model().availableRsd")===amount);
    await ev("state.route='rigbuild';state.rigDraft=null;state.rigFamilyView=null;render();scrollTo(0,0);1");await delay(200);
    check("BLOODWORKS shows the card with the same balance",await ev("document.querySelector('.rf-card [data-fund-available]')?.dataset.fundAvailable")===String(amount));
    shots.push(await shot("rigbudget-bloodworks"));
    const same=await ev(`(()=>{${H}click('[data-fund-act="all"]');click('[data-fund-act="form"]');const f=$('[data-fund-form]');f.elements.amount.value='1000';f.elements.currency.value='RSD';f.requestSubmit();const here=$('[data-fund-available]').dataset.fundAvailable,route=state.route;state.route='dashboard';render();return{here,route,there:$('[data-fund-available]').dataset.fundAvailable}})()`);
    check("money added on BLOODWORKS shows on COMMAND too",same.route==="rigbuild"&&same.here===String(amount+1000)&&same.there===same.here,JSON.stringify(same));
    await ev("state.route='rigbuild';render();1");
    for(const w of [1366,1024]){await size(w,900);await delay(150);check("BLOODWORKS "+w+" px: nothing overflows",await ev(fits))}
    await size(390,844,true);await delay(200);check("BLOODWORKS phone: nothing overflows",await ev(fits));
    check("no console errors or warnings",errors.length===0,errors.join(" | "));
    console.log("Screenshots: "+shots.join(", "));
  }finally{
    if(cdp)cdp.close();browser.kill();if(typeof server.closeAllConnections==="function")server.closeAllConnections();
    await Promise.race([new Promise(r=>server.close(r)),delay(1000)]);try{fs.rmSync(profile,{recursive:true,force:true})}catch(_){}
  }
  let failed=0;for(const [n,ok,d] of checks){console.log((ok?"PASS":"FAIL")+" - "+n+(!ok&&d?" ("+d+")":""));if(!ok)failed++}
  if(failed){console.error("\n"+failed+" RIG BUDGET browser assertion(s) failed.");process.exitCode=1}else console.log("\nALL PASSED ("+checks.length+" RIG BUDGET browser assertions)");
}
main().catch(e=>{console.error("RIG BUDGET BROWSER TEST FAILED - "+(e&&e.stack||e));process.exitCode=1});

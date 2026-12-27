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
    cdp.on("Log.entryAdded",e=>{if(e.entry&&["error","warning"].includes(e.entry.level)){const m=e.entry.text+" "+(e.entry.url||"");if(!/wikimedia\.org|fonts\.googleapis|ERR_NETWORK_ACCESS_DENIED|supabase|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED/.test(m))errors.push(m)}});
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
    const opt=id=>ev(`(()=>{${H}if($('[data-roadto-back]'))click('[data-roadto-back]');click('[data-roadto-open-card="${id}"] h3, [data-roadto-open-card="${id}"] h2');const D=$('.pn-rt-dossier');return{text:D?.textContent||'',has:['[data-roadto-add]','[data-roadto-preset]','[data-roadto-remove]','.pn-rt-finance [data-op-act="goal"]','[data-roadto-pause]','[data-roadto-archive]','.pn-roadto-hist','.rt-scenery','.pn-rt-intel svg','[data-op-act="finish"]'].map(k=>!!$(k)).join()}})()`);
    const all=Array(11).fill(true).join(),normal=await ev("Store.load().roadTo.find(g=>g.name==='Synthetic GPU goal').id");
    const pages=[];for(const id of [normal,"op-testbed-1","op-testbed-2","op-testbed-3"]){const x=await opt(id);await delay(900);x.text=await ev("document.querySelector('.pn-rt-dossier').textContent");x.has+=","+await ev("!!document.querySelector('.pn-rt-finance [data-op-act=\"goal\"]')");pages.push(x)}
    check("clicking any quest opens the same page with the same options",pages.every(x=>x.has===all),JSON.stringify(pages.map(x=>x.has)));
    check("a bought quest claims no savings, an open one is undecided",/0%Secured/.test(pages[1].text)&&!/Paid/.test(pages[1].text)&&/RemainingUndecided/.test(pages[3].text)&&/Target priceUndecided/.test(pages[3].text),pages[1].text.slice(0,200)+pages[3].text.slice(0,300));
    const fund2=await ev(`(async()=>{${H}click('.pn-rt-finance [data-op-act="goal"]');const G=$('[data-op-form="goal"]');G.elements.target.value='40000';G.elements.deadline.value='2027-09-01';G.requestSubmit();click('[data-roadto-preset="10000"]');$('[data-roadto-reason]').value='First';click('[data-roadto-add]');await new Promise(r=>setTimeout(r,900));return $('.pn-rt-dossier').textContent})()`);
    check("setting a price and adding money moves its bar",/25%Secured/.test(fund2)&&/1 Sept? 2027/.test(fund2)&&/30\.000 RSD/.test(fund2)&&/First/.test(fund2),fund2.slice(0,400));
    await delay(900);await ev("scrollTo(0,0);1");shots.push(await shot("operation-detail"));
    await ev("document.querySelector('.pn-rt-intel [data-op-act=\"goal\"]').click();1");await delay(300);shots.push(await shot("operation-goalform"));check("the price and date form fits",await ev("(()=>{const f=document.querySelector('[data-op-form=\"goal\"]');return !!f&&f.scrollWidth<=f.clientWidth+1&&!!document.querySelector('.pn-rt-dossier [data-op-act=\"buy\"]')})()"));await ev("document.querySelector('[data-op-form=\"goal\"] [data-op-act=\"cancel\"]').click();1");
    const fits="document.documentElement.scrollWidth<=innerWidth+1&&[...document.querySelectorAll('.op-card,.op-quest,.op-panel,.pn-rt-dossier')].every(c=>c.scrollWidth<=c.clientWidth+1)";
    for(const [w,h,m] of [[1366,900],[1024,900],[390,844,true]]){await size(w,h,m);await delay(200);check("quest page "+w+" px: nothing overflows",await ev(fits))}
    await size(2560,1440);
    const edited=await ev(`(()=>{${H}click('[data-roadto-back]');click('[data-roadto-open="op-testbed-2"]');click('[data-op-panel] [data-op-act="edit"]');let f=$('[data-op-form="edit"]');f.elements['spec:s2'].value='2560x1440';f.elements.budget.value='30000';f.requestSubmit();const a=$('.pn-rt-dossier').textContent;
      click('[data-roadto-back]');click('[data-roadto-open="op-testbed-1"]');click('[data-op-panel] [data-op-act="edit"]');f=$('[data-op-form="edit"]');f.elements.postage.value='450';f.requestSubmit();return{a,b:$('.pn-rt-dossier').textContent}})()`);
    check("specs, price and postage are edited on the quest",/2560x1440/.test(edited.a)&&/30\.000 RSD/.test(edited.a)&&/7\.450 RSD with postage/.test(edited.b),JSON.stringify(edited));
    const inline=await ev(`(()=>{${H}click('[data-roadto-back]');const Q='[data-op-quest="op-testbed-2"] ';click(Q+'[data-op-key="spec:s1"]');const picks=$$(Q+'.op-picks .btn').length;click(Q+'[data-op-form] input');const stay=!$('.pn-rt-dossier')&&!!$(Q+'[data-op-form]');
      $$(Q+'.op-picks .btn').find(b=>b.textContent==='32 inches').click();const a=$(Q).textContent;click(Q+'[data-op-key="spec:s2"]');let f=$(Q+'[data-op-form]');f.elements['spec:s2'].value='5120x1440';f.requestSubmit();const b=$(Q).textContent;
      click('[data-roadto-open="op-testbed-2"]');click('[data-op-key="new"]');f=$('[data-op-form]');f.elements.newLabel.value='Refresh rate';f.elements.newValue.value='144 Hz';f.requestSubmit();const c=$('[data-op-panel]').textContent;
      $('[data-roadto-amt]').value='3000';click('[data-roadto-add]');$('[data-roadto-amt]').value='1000';click('[data-roadto-remove]');const saved=PN_OPERATION.get('op-testbed-2').saved;$('[data-roadto-amt]').value='2000';click('[data-roadto-remove]');
      return{picks,stay,a:/32 inches/.test(a),b:/5120x1440/.test(b),c:/Refresh rate144 Hz/.test(c),saved,none:PN_OPERATION.get('op-testbed-2').saved}})()`);
    check("values are chosen on the card and on the page, and funds go in and out",inline.picks===4&&inline.stay&&inline.a&&inline.b&&inline.c&&inline.saved===2000&&inline.none===0,JSON.stringify(inline));
    await ev("document.querySelector('[data-op-key=\"spec:s1\"]').click();1");await delay(900);shots.push(await shot("operation-choose"));check("choosing: nothing overflows",await ev(fits));
    await size(390,844,true);await delay(200);check("choosing on a phone: nothing overflows",await ev(fits));await size(2560,1440);
    const typed=await ev(`(()=>{${H}click('[data-roadto-back]');click('[data-op-quest="op-testbed-2"] [data-op-act="buy"]');const i=$('[data-op-form] [name=price]');i.value='28000';i.dispatchEvent(new Event('input',{bubbles:true}));render();const v=$('[data-op-form] [name=price]').value;click('[data-roadto-back]');return v+!!$('[data-op-form]')})()`);
    check("typing is kept when the page redraws, and dropped on leaving",typed==="28000false",typed);
    const pot=await ev("(()=>{const el=document.querySelector('.rt-own-budget');return{text:el&&el.textContent,n:Number(el&&el.dataset.roadtoBudget),sum:Store.all('roadTo').reduce((a,g)=>a+(g.saved||0),0),feat:!!document.querySelector('.pn-rt-feature')}})()");
    check("ROAD TO shows its own budget, the sum of its quests",pot.n===pot.sum&&pot.n===34000&&/34\.000 RSD/.test(pot.text)&&pot.feat,JSON.stringify(pot));
    const next=await ev(`(()=>{${H}const n=$('[data-roadto-next]');const a=n.textContent;click('[data-roadto-next] button');const f=!!$('[data-op-form="install"]');click('[data-roadto-back]');return{a,f}})()`);
    check("the next step names the waiting swap and opens it",/First light/.test(next.a)&&/waiting for the swap/.test(next.a)&&next.f,JSON.stringify(next));
    const use=await ev(`(()=>{${H}const B=()=>{const d=$('.rt-own-budget').dataset;return d.roadtoBudget+'/'+d.roadtoFree};const send=(v,o)=>{const f=$('[data-road-budget-form]');Object.keys(o).forEach(k=>{f.elements[k].value=o[k];f.elements[k].dispatchEvent(new Event('input',{bubbles:true}))});$$('[data-road-budget-form] button').find(b=>b.value===v).click()};
      const out=[B()];click('[data-road-budget="cash"]');send('add',{amount:'20000',note:'Salary'});out.push(B());click('[data-road-budget="cash"]');send('out',{amount:'99999'});const err=$('.rb-form p')?.textContent;send('out',{amount:'2000'});out.push(B());
      click('[data-road-budget="move"]');send('move',{from:'FREE',to:'op-testbed-2',amount:'8000'});out.push(B(),PN_OPERATION.get('op-testbed-2').saved);
      click('[data-roadto-open="op-testbed-2"]');const side=$('[data-roadto-fund-from]').value;$('[data-roadto-amt]').value='1000';click('[data-roadto-remove]');click('[data-roadto-back]');out.push(B());click('[data-road-budget="move"]');
      return{out,err,side,log:$('.rb-log').textContent}})()`);
    check("money is added, taken out, moved and put back in the pot",use.out.join()==="34000/0,54000/20000,52000/18000,52000/10000,8000,52000/11000"&&/Only 20/.test(use.err)&&use.side==="FREE"&&/Salary/.test(use.log)&&/Skyline/.test(use.log),JSON.stringify(use));
    const potFits=fits+"&&document.querySelector('.rt-own-budget').scrollWidth<=document.querySelector('.rt-own-budget').clientWidth+1";
    await ev("document.querySelector('.rt-own-budget').scrollIntoView({block:'center'});1");await delay(900);shots.push(await shot("operation-budget"));check("the open pot fits",await ev(potFits));
    await size(390,844,true);await delay(200);check("the open pot fits a phone",await ev(potFits));shots.push(await shot("operation-budget-phone"));await size(2560,1440);
    const eur=await ev(`(()=>{${H}const keep=JSON.stringify(Store.load()),T=k=>$('[data-road-cur="'+k+'"]').textContent;const go=(o,v)=>{const f=$('[data-road-budget-form]');Object.keys(o).forEach(k=>{f.elements[k].value=o[k];f.elements[k].dispatchEvent(new Event('input',{bubbles:true}))});f.requestSubmit(f.querySelector('button[value="'+v+'"]'))};window.__eur=keep;
      click('[data-road-budget="close"]');click('[data-road-budget="cash"]');go({amount:'150',currency:'EUR',note:'Savings'},'add');click('[data-road-budget="move"]');go({from:'FREE',to:'op-testbed-2',amount:'40',currency:'EUR',note:'Black Friday'},'move');const out=[T('RSD'),T('EUR'),T('BOTH')],log=$('.rb-log').textContent;
      click('[data-roadto-open="op-testbed-2"]');const page=$('.pn-rt-finance').textContent,from=$('[data-roadto-fund-from]').textContent;click('[data-roadto-back]');click('[data-road-budget="cash"]');return{out,page,from,log}})()`);
    check("euro is a balance of its own, on the page and on the quest",/€150\.00/.test(eur.out[1])&&/€40\.00 in quests/.test(eur.out[1])&&/€110\.00 free/.test(eur.out[1])&&/11\.000 RSD free/.test(eur.out[0])&&/52\.000 RSD/.test(eur.out[0])&&/69\.625 RSD/.test(eur.out[2])&&/€592\.55/.test(eur.out[2])&&/RSD \+ €40\.00/.test(eur.page)&&/11\.000 RSD \+ €110\.00/.test(eur.from)&&/Put on Skyline\s*Black Friday/.test(eur.log)&&/Money added\s*Savings/.test(eur.log),JSON.stringify(eur));
    await ev("scrollTo(0,0);1");for(const [w,h,m] of [[1366,900],[1024,900],[390,844,true],[2560,1440]]){await size(w,h,m);await delay(200);check("two balances "+w+" px: nothing overflows",await ev(potFits));if(m)shots.push(await shot("operation-two-phone"))}
    await delay(700);shots.push(await shot("operation-two"));
    await ev("Store.replaceAll(JSON.parse(window.__eur));document.querySelector('[data-road-budget=\"close\"]').click();document.querySelector('[data-road-budget=\"move\"]').click();1");
    const buy=await ev(`(()=>{${H}click('[data-road-budget="close"]');click('[data-road-budget="log"]');window.__keep=JSON.stringify(Store.load());click('[data-op-quest="op-testbed-3"] [data-op-act="buy"]');const f=$('[data-op-form="buy"]');f.elements.model.value='Test RX 6600';f.elements.price.value='15000';const hint=f.textContent;f.requestSubmit();const refused=/Choose who paid/.test($('[data-op-form="buy"]').textContent);$('[data-op-form="buy"]').elements.pay.value='BUDGET';$('[data-op-form="buy"]').requestSubmit();const page=$('.pn-rt-dossier').textContent;click('[data-roadto-back]');const d=$('.rt-own-budget').dataset,b=d.roadtoBudget+'/'+d.roadtoFree;click('[data-roadto-open="op-testbed-3"]');return{hint,page,b,refused}})()`);
    check("buying asks who paid, then takes the cost from the pot",buy.refused&&buy.b==="37000/6000"&&/Paid from the budget/.test(buy.page)&&/15\.000 RSD/.test(buy.page)&&/has 21\.000 RSD/.test(buy.hint),JSON.stringify(buy));
    await delay(900);shots.push(await shot("operation-paid"));
    await ev("Store.replaceAll(JSON.parse(window.__keep));RoadToUI.focusId=null;render();1");
    await ev("scrollTo(0,0);1");await delay(900);shots.push(await shot("operation-list"));
    for(const [w,h,m] of [[1920,1080],[1366,900],[1024,900],[390,844,true]]){await size(w,h,m);await delay(200);check("list "+w+" px: nothing overflows",await ev(fits));if(m)shots.push(await shot("operation-phone"))}
    await size(2560,1440);
    const asks=await ev(`(()=>{${H}click('[data-roadto-open="op-testbed-1"]');click('.pn-rt-dossier [data-op-act="finish"]');return{form:!!$('[data-op-form="install"]'),n:Store.all('inventory').length}})()`);
    check("Finish quest on a bought part asks about the swap and moves nothing yet",asks.form&&asks.n===1,JSON.stringify(asks));
    shots.push(await shot("operation-swap"));
    const swap=await ev(`(()=>{${H}$('[data-op-form="install"]').requestSubmit();const d=$('.pn-rt-dossier').textContent;click('[data-roadto-back]');return{d,t:$('.op-card').textContent,v:Store.all('inventory').map(i=>i.model+(i.costUnknown?'?':'')).join()}})()`);
    check("confirming finishes the quest and moves the old part",/Completed/.test(swap.d)&&/1 of 3/.test(swap.t)&&/In Parts Vault/.test(swap.t)&&swap.v==="Ryzen 5 5500,Ryzen 5 3600X?",JSON.stringify(swap));
    const undo=await ev(`(()=>{${H}click('[data-roadto-open="op-testbed-1"]');click('[data-op-act="edit"]');click('[data-op-act="undo"]');click('[data-roadto-back]');return{t:$('.op-card').textContent,n:Store.all('inventory').length}})()`);
    check("a mistaken swap can be undone",/0 of 3/.test(undo.t)&&undo.n===1,JSON.stringify(undo));
    const added=await ev(`(()=>{${H}click('[data-op-act="add"]');const into=$('[data-op-into]').value;const n=$('[data-roadto-name]');n.value='Quiet cooler';n.dispatchEvent(new Event('input',{bubbles:true}));const p=$('[data-roadto-target]');p.value='5000';p.dispatchEvent(new Event('input',{bubbles:true}));click('[data-roadto-create]');const page=!!$('[data-op-panel]')&&!!$('[data-roadto-add]')&&!!$('[data-op-act="finish"]');click('[data-roadto-back]');return{into,page,n:$$('.op-quest').length,t:$('.op-card').textContent}})()`);
    check("a quest added to the operation gets the same page",added.into==="testbed"&&added.page&&added.n===4&&/Side quest IV/.test(added.t)&&/Quiet cooler/.test(added.t),JSON.stringify(added));
    const alone=await ev(`(()=>{${H}if(!$('#rt-create').open)click('.rt-new-btn');const into=$('[data-op-into]').value;const n=$('[data-roadto-name]');n.value='Plain goal';n.dispatchEvent(new Event('input',{bubbles:true}));const p=$('[data-roadto-target]');p.value='9000';p.dispatchEvent(new Event('input',{bubbles:true}));click('[data-roadto-create]');
      const b=()=>$('.pn-rt-dossier [data-op-act="finish"]');b().click();const first=b()?.textContent,still=RoadTo.activeList().some(g=>g.name==='Plain goal');b().click();const d=$('.pn-rt-dossier').textContent;click('[data-roadto-back]');const past=$('.pn-roadto-closed')?.textContent||'';return{into,first,still,d:/Finished/.test(d)&&/Reopen quest/.test(d),past:/Plain goal/.test(past)&&/Finished/.test(past)}})()`);
    check("a normal new goal finishes after a second click and moves to past goals",alone.into===""&&alone.first==="Yes, finish it"&&alone.still&&alone.d&&alone.past,JSON.stringify(alone));
    const pics=await ev(`(()=>{${H}const g=RoadTo.create({name:'RTX 5070 Ti',category:'GPU',target:120000});render();const P=PN_ROAD_PICTURES,k=(name,category)=>(P.pictureOf({name,category,status:'ACTIVE'})||{});
      const made=P.of(g.id),raw=JSON.stringify(Store.get('roadTo',g.id)).includes('picture');window.__pic=g.id;
      return{made:made.key+made.exact,raw,near:[k('RTX 5070','GPU'),k('RTX 5070 Ti Super','GPU'),k('RX 7800 XT','GPU'),k('Ryzen 7 5700X3D','CPU'),k('Core i5 12400F','CPU'),k('32 GB kit','RAM'),k('4 TB HDD','STORAGE'),k('New monitor','OTHER'),k('Something else','OTHER')].map(x=>x.key+':'+x.exact).join(),
        q:PN_OPERATION.all().map(q=>P.of(q.id).key).join(),cards:$$('.op-quest .rt-thumb').length===PN_OPERATION.all().length,card:!!$('[data-roadto-open-card="'+g.id+'"] .rt-thumb')}})()`);
    check("every goal shows what it is about, and nothing is saved for it",pics.made==="rtx5070titrue"&&!pics.raw&&pics.near==="rtx5090:false,rtx5090:false,radeon:false,ryzen:false,intel:false,ram:false,hdd:false,monitor:false,undefined:undefined"&&/^ryzen,monitor,(rtx5090|radeon)/.test(pics.q)&&pics.cards&&pics.card,JSON.stringify(pics));
    await delay(1500);await ev("document.querySelector('.op-grid').scrollIntoView({block:'start'});scrollBy(0,-90);1");await delay(700);shots.push(await shot("operation-pictures-list"));await size(390,844,true);await ev("document.querySelector('.op-grid').scrollIntoView({block:'start'});scrollBy(0,-90);1");await delay(400);shots.push(await shot("operation-pictures-phone"));await size(2560,1440);
    const own=await ev(`(async()=>{${H}click('[data-roadto-open="'+window.__pic+'"]');const credit=$('.rt-credit').textContent;click('[data-rt-pic="open"]');const cv=document.createElement('canvas');cv.width=1600;cv.height=1000;const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,1600,1000);c.fillStyle='#23242a';c.beginPath();c.ellipse(800,500,500,250,0,0,7);c.fill();c.fillStyle='#fff';c.fillRect(700,400,200,200);
      const blob=await new Promise(r=>cv.toBlob(r,'image/png')),d=new DataTransfer();d.items.add(new File([blob],'card.png',{type:'image/png'}));document.dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true}));
      const G=()=>Store.get('roadTo',window.__pic);for(let i=0;i<50&&!G().picture;i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,100));const p=G().picture||{src:''};const im=new Image();im.src=p.src;await im.decode();const t=document.createElement('canvas');t.width=im.width;t.height=im.height;const x=t.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const al=(a,b)=>x.getImageData(Math.round(im.width*a),Math.round(im.height*b),1,1).data[3];
      const hero=$('.rt-scenery .rt-photo').getAttribute('src')===p.src&&!$('.rt-credit')&&!$('[data-rt-pick]');return{credit,ratio:im.width/im.height,size:p.src.length,whole:p.whole,corner:al(.03,.03),body:al(.3,.4),hole:al(.5,.5),hero}})()`);
    check("a pasted picture replaces it, small, without its white background",/^Photo: /.test(own.credit)&&own.size>100&&own.size<=60000&&own.whole&&Math.abs(own.ratio-2)<.05&&own.corner===0&&own.body===255&&own.hole===255&&own.hero,JSON.stringify(own));
    const photoFits="document.documentElement.scrollWidth<=innerWidth+1&&(()=>{const b=document.querySelector('.rt-scenery'),r=document.querySelector('.rt-pic-bar').getBoundingClientRect(),q=b.getBoundingClientRect();return r.left>=q.left&&r.right<=q.right+1&&r.bottom<=q.bottom+1})()";
    await ev("document.querySelector('[data-rt-pic=\"open\"]').click();1");for(const [w,h,m] of [[1366,900],[1024,900],[390,844,true],[2560,1440]]){await size(w,h,m);await delay(200);check("picture box "+w+" px: nothing overflows",await ev(photoFits))}
    await ev("scrollTo(0,0);1");await delay(700);shots.push(await shot("operation-picture-own"));
    const back=await ev(`(async()=>{${H}const f=$('[data-rt-pick-form]');f.elements.link.value='javascript:alert(1)';f.requestSubmit();await new Promise(r=>setTimeout(r,200));const err=$('[data-rt-pick] .op-error')?.textContent;const bad=PN_ROAD_PICTURES.save(window.__pic,{src:'https://x/" onerror="1'}).ok;click('[data-rt-pic="auto"]');const kept=!!Store.get('roadTo',window.__pic).picture;click('[data-rt-pic="auto"]');const now=PN_ROAD_PICTURES.of(window.__pic).key,none=Store.get('roadTo',window.__pic).picture===null;return{err,bad,kept,now,none}})()`);
    check("bad links are refused, and removing a picture asks first",/https/.test(back.err)&&!back.bad&&back.kept&&back.now==="rtx5070ti"&&back.none,JSON.stringify(back));
    await delay(1500);shots.push(await shot("operation-picture-5070ti"));
    const ship=await ev(`(()=>{${H}const im=$('.rt-scenery .rt-photo');if(im)im.dispatchEvent(new Event('error'));const ok=!$('.rt-scenery .rt-photo')&&!$('.rt-scenery').classList.contains('has-photo');click('[data-roadto-back]');return ok})()`);
    check("a photo that cannot load gives way to the ship",ship);
    await opt(normal);await delay(700);await ev("scrollTo(0,0);1");shots.push(await shot("operation-normal-goal"));await ev("document.querySelector('[data-roadto-back]').click();1");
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

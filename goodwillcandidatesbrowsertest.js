"use strict";
// GOODWILL Candidates in a real headless browser, driven through the UI. Every name is FICTIONAL (public repo).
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
  const url=`http://127.0.0.1:${server.address().port}/`,profile=fs.mkdtempSync(path.join(os.tmpdir(),"profitnode-goodwill-"));
  const seedFile=path.join(profile,"fictional-goodwill-seed.json");
  fs.writeFileSync(seedFile,JSON.stringify({kind:"PN_GOODWILL_CAMPAIGN_SEED",version:1,campaign:{seedKey:"fict-2040",name:"Fictional Goodwill 2040",startedAt:"2040-01-02",goalPrimary:3,goalStretch:5},
    donors:[{seedKey:"p1",name:"Zora Izmišljena"},{seedKey:"p2",name:"Vuk Primer",roles:["DONOR","LOGISTICS"]}],
    donations:[{seedKey:"i1",donor:"p1",category:"CPU",manufacturer:"AMD",model:"Ryzen 3 1200",status:"PLEDGED"},{seedKey:"i2",donor:"p2",category:"MONITOR",model:"19-inch monitor",status:"PLEDGED"}],
    rigs:[{seedKey:"r1",name:"GOODWILL I",number:1,alloc:[{slot:"CPU",donation:"i1"},{slot:"MONITOR",donation:"i2"}]}]}));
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
    const money=()=>ev("JSON.stringify({d:dashboardStats('RSD'),inv:Store.load().inventory,sales:Store.load().sales,t:Store.load().treasury,p:Store.load().projects,r:Store.load().rigs})");
    const base=await money();
    /* Fictional campaign with two rigs, set up through the model. */
    await ev(`(()=>{const G=PN_GOODWILL,c=G.createCampaign({name:"Fictional Goodwill 2040",goalPrimary:3,goalStretch:5}).value,p=G.createDonor({name:"Petar Primerović"}).value;
      const cpu=G.createDonation({campaignId:c.id,donorId:p.id,category:"CPU",manufacturer:"Intel",model:"Core i5-6500",status:"RECEIVED",method:"OWNED",qty:1}).value;
      const r1=G.createRig({campaignId:c.id}).value;G.createRig({campaignId:c.id});G.allocate(cpu.id,r1.id,"CPU",1);return 1})()`);
    const partsBefore=await ev("JSON.stringify(PN_GOODWILL.donations())");
    const tab=await ev(`(()=>{${H}click('.mainnav [data-route="goodwill"]');click('[data-gw-tab="candidates"]');return{tabs:$$('[data-gw-tab]').map(b=>b.dataset.gwTab),on:$('[data-gw-tab="candidates"]').getAttribute('aria-current'),text:$('[data-gw-panel]').textContent}})()`);
    check("Candidates tab sits between Rigs and Hall of honour and opens",tab.tabs.join()==="overview,donations,rigs,candidates,honour,delivered"&&tab.on==="page",JSON.stringify(tab.tabs));
    check("empty state explains nothing is approved or reserved automatically",/nobody is approved or given a computer until you decide/.test(tab.text));
    const blank=await ev(`(()=>{${H}click('[data-gk-act="new"]');const f=fill('[data-gk-form="new"]',{name:""});submit(f);return{n:PN_GOODWILL_CANDIDATES.list().length,form:!!$('[data-gk-form="new"]')}})()`);
    check("the browser refuses a candidate with no name",blank.n===0&&blank.form);
    const made=await ev(`(()=>{${H}submit(fill('[data-gk-form="new"]',{name:"Zvezdana Izmišljena",location:"Fiktivgrad",referrer:"Marko Izmišljeni (cousin)",education:"Third year, fictional school",needs:"School work and games",equipment:"Keyboard and mouse",privateNotes:"Fictional private note"}));
      return{ok:$('.gw-okmsg')?.textContent||'',cards:$$('[data-gk-card]').length,open:!!$('.gk-card.is-open .gk-profile'),code:$('.gk-code')?.textContent,status:$('.gk-card .gw-chip')?.textContent}})()`);
    check("registering creates GW-C001, nominated, with no rig reserved",made.cards===1&&made.code==="GW-C001"&&made.status==="Nominated"&&/No rig is reserved/.test(made.ok)&&made.open,JSON.stringify(made));
    const second=await ev(`(()=>{${H}click('[data-gk-act="new"]');submit(fill('[data-gk-form="new"]',{name:"Bojan Zamišljeni",location:"Drugigrad"}));return PN_GOODWILL_CANDIDATES.list().map(c=>c.code).join()})()`);
    check("a second candidate becomes GW-C002",second==="GW-C001,GW-C002",second);
    const K1=await ev("PN_GOODWILL_CANDIDATES.list()[0].id"),K2=await ev("PN_GOODWILL_CANDIDATES.list()[1].id");
    const assigned=await ev(`(()=>{${H}const sel=$('[data-gk-rigpick="${K1}"]');sel.value=PN_GOODWILL.rigs()[0].id;click('[data-gk-act="assign"][data-gk-id="${K1}"]');
      const card=$('[data-gk-card="${K1}"]');return{rig:card.querySelector('.gk-rig-head b')?.textContent,spec:card.querySelector('.gk-parts')?.textContent||'',tag:card.querySelector('.gk-rigtag').textContent,status:card.querySelector('.gk-head .gw-chip').textContent}})()`);
    check("a rig is assigned from the profile and its parts show there",assigned.rig==="GOODWILL I"&&/Core i5-6500/.test(assigned.spec)&&assigned.tag==="GOODWILL I"&&assigned.status==="Nominated",JSON.stringify(assigned));
    const formLook=await ev(`(()=>{${H}click('[data-gk-act="edit"][data-gk-id="${K1}"]');const f=$('[data-gk-form="edit"]');return{labels:[...f.querySelectorAll('label')].map(l=>(l.querySelector('input[type=checkbox]')?l.textContent:l.childNodes[0].textContent).trim()),old:!!f.elements.namedItem('reason')||!!f.elements.namedItem('family')}})()`);
    check("the form asks for Situation, Contact (referrer), Town or region and peripheral ticks, not reason and family",!formLook.old&&["Situation (what the referrer told us)","Contact (referrer)","Town or region","School and year","Keyboard","Mouse","Monitor"].every(l=>formLook.labels.includes(l)),JSON.stringify(formLook.labels));
    const ticked=await ev(`(()=>{${H}const f=$('[data-gk-form="edit"]');f.querySelectorAll('[name="has"]').forEach(b=>{b.checked=b.value==="KEYBOARD"||b.value==="MOUSE"});f.elements.situation.value="Fictional situation text";submit(f);
      const card=$('[data-gk-card="${K1}"]');return{has:PN_GOODWILL_CANDIDATES.candidate("${K1}").has.join(),hint:card.querySelector('.gk-hint')?.textContent||'',sit:card.querySelector('.gk-fields').textContent}})()`);
    check("ticked peripherals are saved and the profile offers to mark those rig slots Not needed",ticked.has==="KEYBOARD,MOUSE"&&/keyboard, mouse/.test(ticked.hint)&&/Fictional situation text/.test(ticked.sit),JSON.stringify(ticked));
    const periph=await ev(`(()=>{${H}const before=JSON.stringify(PN_GOODWILL.donations());click('[data-gk-act="periph"][data-gk-id="${K1}"]');const r=PN_GOODWILL.rigs()[0];return{modes:[r.modes.KEYBOARD,r.modes.MOUSE].join(),ok:$('.gw-okmsg')?.textContent||'',same:JSON.stringify(PN_GOODWILL.donations())===before,hint:!!$('[data-gk-card="${K1}"] .gk-hint')}})()`);
    check("pressing Mark not needed sets only those slots and moves no part",periph.modes==="OFF,OFF"&&/No part was moved/.test(periph.ok)&&periph.same&&!periph.hint,JSON.stringify(periph));
    const checkedUi=await ev(`(()=>{${H}const before=$('[data-gk-card="${K1}"] .gk-checkline').textContent;click('[data-gk-act="check-edit"][data-gk-id="${K1}"]');const f=$('[data-gk-form="checked"]');f.elements.checked.value="YES";f.elements.how.value="Fictional school call";submit(f);return{before,after:$('[data-gk-card="${K1}"] .gk-checkline').textContent,status:PN_GOODWILL_CANDIDATES.candidate("${K1}").status}})()`);
    check("the story check is shown above the status and marked by hand",/not checked yet/.test(checkedUi.before)&&/Story checked/.test(checkedUi.after)&&/Fictional school call/.test(checkedUi.after)&&checkedUi.status==="NOMINATED",JSON.stringify(checkedUi));
    const dupe=await ev(`(()=>{${H}const opts=[...$('[data-gk-rigpick="${K2}"]').options].map(o=>o.textContent);return opts})()`);
    check("the other candidate is not offered the reserved rig",dupe.length===1&&/GOODWILL II/.test(dupe[0]),JSON.stringify(dupe));
    const flow=[];
    for(const s of ["UNDER_REVIEW","APPROVED","RIG_RESERVED","READY_DELIVERY"]){flow.push(await ev(`(()=>{${H}const f=$('[data-gk-form="status"][data-gk-id="${K1}"]');f.elements.status.value="${s}";submit(f);return $('[data-gk-card="${K1}"] .gk-head .gw-chip').textContent})()`))}
    check("an unfinished rig stays reserved",flow.join("|")==="Under review|Approved|Rig reserved|Rig reserved",flow.join("|"));
    const counters=await ev(`(()=>{const s=[...document.querySelectorAll('.gk-hero .gw-statrow span')].map(x=>x.textContent);return s})()`);
    check("counters: 2 candidates, 1 awaiting review, 0 approved, 1 reserved, 0 delivered",counters.join("|")==="2Candidates|1Awaiting review|0Approved|1Computers reserved|0Delivered",counters.join("|"));
    const search=await ev(`(()=>{${H}const q=$('[data-gk-q]');q.value='drugi';q.dispatchEvent(new Event('input',{bubbles:true}));return new Promise(r=>setTimeout(()=>{const n=$$('[data-gk-card]').length,code=$('.gk-code')?.textContent;const q2=$('[data-gk-q]');q2.value='';q2.dispatchEvent(new Event('input',{bubbles:true}));setTimeout(()=>r({n,code,after:$$('[data-gk-card]').length}),400)},400))})()`);
    check("search filters the cards",search.n===1&&search.code==="GW-C002"&&search.after===2,JSON.stringify(search));
    const filt=await ev(`(()=>{${H}const s=$('[data-gk-fstatus]');s.value='RIG_RESERVED';s.dispatchEvent(new Event('change',{bubbles:true}));const n=$$('[data-gk-card]').length;const s2=$('[data-gk-fstatus]');s2.value='';s2.dispatchEvent(new Event('change',{bubbles:true}));return{n,after:$$('[data-gk-card]').length}})()`);
    check("status filter",filt.n===1&&filt.after===2,JSON.stringify(filt));
    const rigPage=await ev(`(()=>{${H}click('[data-gk-card="${K1}"] [data-gw-goto="rigs"]');const r=$('.gk-recipient');return{tab:PN_GOODWILL_UI.state.tab,text:r?.textContent||''}})()`);
    check("Open rig jumps to the rig page, which shows its recipient and needs",rigPage.tab==="rigs"&&/GW-C001/.test(rigPage.text)&&/Zvezdana/.test(rigPage.text)&&/School work and games/.test(rigPage.text),JSON.stringify(rigPage));
    const back=await ev(`(()=>{${H}click('.gk-recipient [data-gk-act="goto"]');return{tab:PN_GOODWILL_UI.state.tab,open:!!document.querySelector('[data-gk-card="${K1}"].is-open')}})()`);
    check("the rig page links back to the candidate",back.tab==="candidates"&&back.open,JSON.stringify(back));
    const rel=await ev(`(()=>{${H}const f=$('[data-gk-form="status"][data-gk-id="${K1}"]');f.elements.status.value="APPROVED";submit(f);click('[data-gk-act="release"][data-gk-id="${K1}"]');return{tag:$('[data-gk-card="${K1}"] .gk-rigtag').textContent,free:[...$('[data-gk-rigpick="${K2}"]').options].length,status:PN_GOODWILL_CANDIDATES.candidate("${K1}").status}})()`);
    check("releasing frees the rig for the other candidate and keeps the status",/No rig/.test(rel.tag)&&rel.free===2&&rel.status==="APPROVED",JSON.stringify(rel));
    const note=await ev(`(()=>{${H}const f=$('[data-gk-form="note"][data-gk-id="${K1}"]');f.elements.text.value='Fictional call with the referrer';submit(f);return $('[data-gk-card="${K1}"] .gk-journal').textContent})()`);
    check("journal notes are added and listed",/Fictional call with the referrer/.test(note)&&/Rig reserved/.test(note));
    await ev(`(()=>{${H}const sel=$('[data-gk-rigpick="${K1}"]');sel.value=PN_GOODWILL.rigs()[0].id;click('[data-gk-act="assign"][data-gk-id="${K1}"]');return 1})()`);
    await delay(300);shots.push(await shot("candidates-2560"));
    const wide=await ev(`(()=>{const h=document.querySelector('[data-gk-card] .gk-head').getBoundingClientRect();return{over:document.documentElement.scrollWidth>innerWidth,headH:Math.round(h.height),cols:getComputedStyle(document.querySelector('.gk-profile')).gridTemplateColumns.split(' ').length}})()`);
    check("2560 px: no sideways scroll, one-line card heads, two-column profile",!wide.over&&wide.headH<90&&wide.cols===2,JSON.stringify(wide));
    const declined=await ev(`(()=>{${H}const f=$('[data-gk-form="status"][data-gk-id="${K2}"]');f.elements.status.value="DECLINED";f.elements.note.value="Fictional reason";submit(f);return{archive:PN_GOODWILL_CANDIDATES_UI.state.archive,cards:$$('[data-gk-card]').map(c=>c.querySelector('.gk-code').textContent),ok:$('.gw-okmsg')?.textContent||''}})()`);
    check("a declined candidate moves to the archive view",declined.archive&&declined.cards.join()==="GW-C002"&&/archive/.test(declined.ok),JSON.stringify(declined));
    const journal=await ev(`(()=>{${H}click('[data-gk-act="scope"][data-gk-scope="active"]');return $('.gk-alljournal')?.textContent||''})()`);
    check("the activity journal lists every candidate's history",/GW-C001/.test(journal)&&/GW-C002/.test(journal)&&/Declined/.test(journal));
    await nav(url);
    const kept=await ev(`(()=>{${H}click('.mainnav [data-route="goodwill"]');click('[data-gw-tab="candidates"]');return{n:PN_GOODWILL_CANDIDATES.list().length,rig:(PN_GOODWILL.rig(PN_GOODWILL_CANDIDATES.list()[0].rigId)||{}).name,cards:$$('[data-gk-card]').length}})()`);
    check("candidates survive a reload",kept.n===2&&kept.rig==="GOODWILL I"&&kept.cards===1,JSON.stringify(kept));
    const pub=await ev(`(()=>{const G=PN_GOODWILL,c=G.activeCampaign();const t=[G.publicSummary(c.id),G.needsPost(c.id,"en"),G.needsPost(c.id,"sr")].join(" ");return /Zvezdana|Fiktivgrad|Marko|GW-C00|Bojan/.test(t)})()`);
    check("public summary and still-needed posts carry no candidate details",!pub);
    const sharePage=await ev(`(()=>{${H}click('[data-gw-tab="overview"]');click('[data-gw-act="share-open"]');return new Promise(r=>{const t=Date.now();(function w(){if(globalThis.PN_GOODWILL_SHARE){const S=PN_GOODWILL_SHARE,h=S.html(S.snapshot(PN_GOODWILL.activeCampaign().id));r(/Zvezdana|Fiktivgrad|Marko|GW-C00|Bojan/.test(h))}else if(Date.now()-t>8000)r("timeout");else setTimeout(w,100)})()})})()`);
    check("the group page carries no candidate details",sharePage===false,String(sharePage));
    check("BLOODWORKS money, stock, sales and rigs are unchanged",await money()===base);
    check("GOODWILL donations were never changed by candidate work",await ev("JSON.stringify(PN_GOODWILL.donations())")===partsBefore);
    await size(390,844,true);
    const phone=await ev(`(()=>{${H}click('[data-gw-tab="candidates"]');PN_GOODWILL_CANDIDATES_UI.state.open.add(PN_GOODWILL_CANDIDATES.list()[0].id);render();return{over:document.documentElement.scrollWidth>innerWidth+1,w:document.documentElement.scrollWidth}})()`);
    await delay(300);shots.push(await shot("candidates-phone"));
    check("phone: no sideways scroll on the Candidates tab",!phone.over,JSON.stringify(phone));
    check("no console errors or warnings",errors.length===0,errors.join(" | "));
    console.log("Screenshots: "+shots.join(", "));
  }finally{
    if(cdp)cdp.close();browser.kill();if(typeof server.closeAllConnections==="function")server.closeAllConnections();
    await Promise.race([new Promise(r=>server.close(r)),delay(1000)]);try{fs.rmSync(profile,{recursive:true,force:true})}catch(_){}
  }
  let failed=0;for(const [n,ok,d] of checks){console.log((ok?"PASS":"FAIL")+" - "+n+(!ok&&d?" ("+d+")":""));if(!ok)failed++}
  if(failed){console.error("\n"+failed+" CANDIDATES browser assertion(s) failed.");process.exitCode=1}else console.log("\nALL PASSED ("+checks.length+" CANDIDATES browser assertions)");
}
main().catch(e=>{console.error("CANDIDATES BROWSER TEST FAILED - "+(e&&e.stack||e));process.exitCode=1});

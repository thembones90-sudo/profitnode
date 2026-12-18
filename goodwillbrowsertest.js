"use strict";
// GOODWILL in a real headless browser, driven through the UI. Every name is FICTIONAL (public repo).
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

    await size(1920,1080);await nav(url);
    await ev("loadHardwareCatalog().then(()=>{render();return 1})");
    const base=await ev("JSON.stringify({d:dashboardStats('RSD'),inv:Store.load().inventory,sales:Store.load().sales,t:Store.load().treasury})");
    const navInfo=await ev(`(()=>{const keys=Array.from(document.querySelectorAll('.mainnav [data-route]'),e=>e.dataset.route),item=document.querySelector('.mainnav [data-route="goodwill"]');return{keys,label:item&&item.textContent.trim(),icon:item&&item.querySelector('img')?.getAttribute('src')}})()`);
    check("GOODWILL is in the sidebar right after QUESTS with the black heart icon",navInfo.keys.indexOf("goodwill")===navInfo.keys.indexOf("quests")+1&&navInfo.label==="GOODWILL"&&/assets\/nav\/goodwill\.svg/.test(navInfo.icon),JSON.stringify(navInfo));
    const iconOk=await ev(`fetch(document.querySelector('.mainnav [data-route="goodwill"] img').src).then(r=>r.text()).then(t=>/#07060a/.test(t)&&/stroke="#d9d2c5"/.test(t))`);
    check("the heart icon is black with a light outline for the dark theme",iconOk);
    const empty=await ev(`(()=>{${H}click('.mainnav [data-route="goodwill"]');return{route:state.route,text:$('[data-gw-page]')?.textContent||''}})()`);
    check("GOODWILL opens to an empty state with start and import",empty.route==="goodwill"&&empty.text.includes("No campaign yet")&&empty.text.includes("Import a campaign or update file"),JSON.stringify(empty).slice(0,200));

    const made=await ev(`(()=>{${H}click('[data-gw-act="campaign-new"]');submit(fill('[data-gw-form="campaign-new"]',{name:"Fictional Goodwill 2039",startedAt:"2039-12-11",goalPrimary:3,goalStretch:5}));return{tabs:$$('[data-gw-tab]').map(b=>b.textContent),hero:$('.gw-hero')?.textContent||'',campaigns:PN_GOODWILL.campaigns().length}})()`);
    check("a campaign is created from the form and the six sections appear",made.campaigns===1&&made.tabs.join("|")==="Overview|Donations|Rigs|Candidates|Hall of honour|Delivered"&&made.hero.includes("Fictional Goodwill 2039")&&/Goal\s*3/.test(made.hero),JSON.stringify(made));

    const person=await ev(`(()=>{${H}click('[data-gw-tab="honour"]');click('[data-gw-act="donor-new"]');submit(fill('[data-gw-form="donor"]',{name:"Jelena Izmišljena"}));return{cards:$$('.gw-person').length,names:$$('.gw-person b').map(b=>b.textContent),donors:PN_GOODWILL.donors().length}})()`);
    check("Hall of honour adds a person through its form",person.donors===1&&person.names.includes("Jelena Izmišljena"),JSON.stringify(person));

    const don=await ev(`(()=>{${H}click('[data-gw-tab="donations"]');click('[data-gw-act="donation-new"]');const id=PN_GOODWILL.donors()[0].id;
      submit(fill('[data-gw-form="donation"]',{donorId:id,category:"CPU",manufacturer:"Intel",model:"Core i5-6500",status:"RECEIVED"}));
      const r1=$$('[data-gw-donation]').length;
      click('[data-gw-act="donation-new"]');fill('[data-gw-form="donation"]',{donorId:"__new"});const newVisible=getComputedStyle($('[data-gw-form="donation"] .gw-newdonor')).display!=="none";
      submit(fill('[data-gw-form="donation"]',{newDonor:"Milos Primer",category:"PSU",model:"500W PSU (model unknown)",status:"PLEDGED",collectionDate:"2039-12-13",method:"LOCAL_PICKUP"}));
      click('[data-gw-act="donation-new"]');fill('[data-gw-form="donation"]',{donorId:id});fill('[data-gw-form="donation"]',{category:"RAM"});const ramFields=!!$('[data-gw-form="donation"] [name="ramSticks"]');
      submit(fill('[data-gw-form="donation"]',{model:"DDR4 kit",ramSticks:2,ramStickGb:4,ramType:"DDR4",status:"RECEIVED"}));
      click('[data-gw-act="donation-new"]');submit(fill('[data-gw-form="donation"]',{donorId:id,category:"GPU",model:"GTX 660 Ti",status:"RECEIVED",test:"PENDING"}));
      return{r1,newVisible,ramFields,rows:$$('[data-gw-donation]').length,donors:PN_GOODWILL.donors().map(d=>d.name),notice:$('.gw-notice')?.textContent||'',table:$('.gw-don')?.textContent||''}})()`);
    check("donations are added through the form, including a new person and an old GPU",don.r1===1&&don.newVisible&&don.donors.includes("Milos Primer")&&don.table.includes("GTX 660 Ti")&&don.table.includes("500W PSU")&&!don.notice,JSON.stringify(don).slice(0,400));
    check("choosing RAM switches the form to stick count and size",don.ramFields&&don.table.includes("2×4GB DDR4"),JSON.stringify(don).slice(0,300));
    const filt=await ev(`(()=>{${H}{const m=$('[data-gw-fstatus-more]');m.value='PLEDGED';m.dispatchEvent(new Event('change',{bubbles:true}))}const a=$$('[data-gw-donation]').length;click('[data-gw-fstatus="ALL"]');return{a,b:$$('[data-gw-donation]').length}})()`);
    check("status filter chips narrow the donation list",filt.a===1&&filt.b===4,JSON.stringify(filt));
    const recv=await ev(`(()=>{${H}const row=$$('[data-gw-donation]').find(r=>r.textContent.includes('500W'));click(row.querySelector('[data-gw-act="receive"]'));const f=$('[data-gw-form="dropoff"]'),item=f.querySelector('[data-gw-drop-item].is-on');item.querySelector('[name="model"]').value='Verified 500W PSU';submit(f);const d=PN_GOODWILL.donations().find(x=>/Verified 500W/.test(x.model));return{status:d?.status,rec:d?.receivedQty,test:d?.test,focused:!!item,other:$('[data-gw-form="dropoff"]')?.textContent||''}})()`);
    check("a part arrival opens the verified drop-off and waits for a test",recv.focused&&recv.status==="RECEIVED"&&recv.rec===1&&recv.test==="PENDING",JSON.stringify(recv));

    const rig=await ev(`(()=>{${H}click('[data-gw-tab="rigs"]');click('[data-gw-act="rig-new"]');const name=$('.gw-rigdetail h2')?.textContent;
      click('[data-gw-act="assign"][data-gw-slot="CPU"]');const cpuChip=$('.gw-comp[data-gw-slot="CPU"] .gw-chip')?.textContent;
      const ram=$('[data-gw-pickqty="RAM"]');ram.value=2;click('[data-gw-act="assign"][data-gw-slot="RAM"]');
      click('[data-gw-act="assign"][data-gw-slot="PSU"]');
      const gpuMode=$('.gw-comp[data-gw-slot="GPU"] [data-gw-mode]').selectedOptions[0].textContent;
      const st=$('[data-gw-form="rig-stage"]');st.elements.status.value="READY_ASSEMBLY";submit(st);
      return{name,cpuChip,gpuMode,notice:$('.gw-notice')?.textContent||'',status:PN_GOODWILL.rigs()[0].status,ramState:$('.gw-comp[data-gw-slot="RAM"]')?.textContent||''}})()`);
    check("a new rig is GOODWILL I and parts are assigned from the dropdowns",rig.name==="GOODWILL I"&&rig.cpuChip==="Have it"&&/8 of 8GB/.test(rig.ramState),JSON.stringify(rig));
    const colours=await ev(`(()=>{const c=k=>(document.querySelector('.gw-comp[data-gw-slot="'+k+'"]')||{}).className||'';return{cpu:c('CPU'),mon:c('MONITOR'),groups:Array.from(document.querySelectorAll('.gw-compgroup h4')).map(h=>h.firstChild.textContent)}})()`);
    check("each rig part is coloured: green when we have it, red when missing, integral parts first, then case and cables, then peripherals",/s-have/.test(colours.cpu)&&/s-missing/.test(colours.mon)&&colours.groups.slice(0,3).join("|")==="Integral parts|Case, cooling and cables|Peripherals",JSON.stringify(colours));
    const strictPage=await ev(`(()=>Array.from(document.querySelectorAll('.gw-compgroup')).map(g=>Array.from(g.querySelectorAll('.gw-comp')).map(c=>{const sel=c.querySelector('select.gw-mode');return sel?sel.value:''}).join(',')))()`);
    check("inside each rig group, after the seven core computer parts, required parts come before optional ones",strictPage.length&&/REQUIRED/.test(strictPage[0])&&strictPage.map((g,i)=>i?g:g.split(",").slice(7).join(",")).every(g=>!/(OPTIONAL|EXTRA)[^,]*,REQUIRED/.test(g)),JSON.stringify(strictPage));
    check("an i5-6500 makes the graphics card optional (integrated graphics)",/Auto \(optional\)/.test(rig.gpuMode),rig.gpuMode);
    check("the stage guard refuses Ready for assembly while parts are missing",rig.status==="COLLECTING"&&/missing/i.test(rig.notice),JSON.stringify(rig));
    const chk=await ev(`(()=>{${H}const b=$('[data-gw-check="tests"][data-gw-key="post"][data-gw-state="PASS"]');click(b);const on=$('[data-gw-check="tests"][data-gw-key="post"][data-gw-state="PASS"]').getAttribute('aria-pressed');click('[data-gw-check="tests"][data-gw-key="post"][data-gw-state="PASS"]');return{on,off:$('[data-gw-check="tests"][data-gw-key="post"][data-gw-state="PASS"]').getAttribute('aria-pressed')}})()`);
    check("testing checklist buttons toggle Pass on and off",chk.on==="true"&&chk.off==="false",JSON.stringify(chk));
    const rel=await ev(`(()=>{${H}click('.gw-comp[data-gw-slot="PSU"] [data-gw-act="part-edit"]');click('.gw-comp[data-gw-slot="PSU"] .gw-partedit [data-gw-act="release"]');const d=PN_GOODWILL.donations().find(x=>/500W/.test(x.model));return{alloc:d.allocations.length,pick:!!$('[data-gw-pick="PSU"]')}})()`);
    check("releasing a part frees it and offers it again",rel.alloc===0&&rel.pick,JSON.stringify(rel));

    const ov=await ev(`(()=>{${H}click('[data-gw-tab="overview"]');const rows=Object.fromEntries($$('.gw-cov tbody tr').map(tr=>[tr.querySelector('th').textContent,Array.from(tr.querySelectorAll('td'),td=>td.textContent)]));return{short:$('.gw-short')?.textContent||'',rows,hero:$('.gw-hero')?.textContent||''}})()`);
    check("overview shortages are computed from the rig",/PSU/.test(ov.short)&&/1 waiting to be assigned/.test(ov.short)&&/Monitor/.test(ov.short)&&/Case/.test(ov.short),ov.short.slice(0,300));
    check("coverage separates received, tested and assigned",ov.rows.CPU&&ov.rows.CPU[3]==="1"&&ov.rows.CPU[4]==="0"&&ov.rows.CPU[5]==="1",JSON.stringify(ov.rows.CPU));

    const fileInput=await cdp.send("Runtime.evaluate",{expression:"document.querySelector('[data-gw-import]')"});
    await cdp.send("DOM.setFileInputFiles",{files:[seedFile],objectId:fileInput.result.objectId});
    await waitFor(()=>ev("!!document.querySelector('[data-gw-import-preview]')"),5000).catch(()=>false);
    const prev=await ev(`(()=>{const p=document.querySelector('[data-gw-import-preview]');return{text:p?.textContent||'',campaigns:PN_GOODWILL.campaigns().length}})()`);
    check("importing a campaign file shows a preview and writes nothing yet",/Import preview/.test(prev.text)&&/2\s*new donations/.test(prev.text)&&prev.campaigns===1,prev.text.slice(0,200));
    const applied=await ev(`(()=>{${H}click('[data-gw-act="import-apply"]');return{campaigns:PN_GOODWILL.campaigns().length,ok:document.querySelector('.gw-okmsg')?.textContent||'',sel:document.querySelector('[data-gw-campaign]')?.selectedOptions[0]?.textContent||''}})()`);
    check("Import adds the campaign and switches to it",applied.campaigns===2&&/Imported/.test(applied.ok)&&applied.sel==="Fictional Goodwill 2040",JSON.stringify(applied));
    const fileInput2=await cdp.send("Runtime.evaluate",{expression:"document.querySelector('[data-gw-import]')"});
    await cdp.send("DOM.setFileInputFiles",{files:[seedFile],objectId:fileInput2.result.objectId});
    await waitFor(()=>ev("!!document.querySelector('[data-gw-import-preview]')"),5000).catch(()=>false);
    const again=await ev(`(()=>({text:document.querySelector('[data-gw-import-preview]')?.textContent||'',apply:!!document.querySelector('[data-gw-act="import-apply"]'),sizes:PN_GOODWILL.KEYS.map(k=>Store.load()[k].length).join(',')}))()`);
    check("importing the same file again offers nothing new",/already here/.test(again.text)&&!again.apply,JSON.stringify(again).slice(0,200));
    await ev(`document.querySelector('[data-gw-act="import-cancel"]').click()`);
    const r3=await ev(`(()=>{${H}click('[data-gw-tab="rigs"]');return{gpu:document.querySelector('.gw-comp[data-gw-slot="GPU"]')?.className||'',warn:document.querySelector('.gw-warn')?.textContent||''}})()`);
    check("a Ryzen 3 1200 rig requires a graphics card",/is-missing/.test(r3.gpu),JSON.stringify(r3).slice(0,200));

    const wf=await ev(`(()=>{${H}const G=PN_GOODWILL,v=r=>r.value;const c=v(G.createCampaign({name:"Fictional Flow 2041",goalPrimary:2,goalStretch:2}));const p=v(G.createDonor({name:"Flow Donor"}));
      const mk=x=>v(G.createDonation(Object.assign({campaignId:c.id,donorId:p.id,method:"OWNED",qty:1},x)));
      mk({category:"CPU",model:"Core i5-6500",status:"RECEIVED"});mk({category:"MOBO",model:"ASUS H110M-K",status:"RECEIVED"});mk({category:"PSU",model:"500W PSU",status:"PLEDGED"});mk({category:"MONITOR",model:"Flow monitor",status:"PLEDGED"});
      const r=v(G.createRig({campaignId:c.id}));PN_GOODWILL_UI.state.campaignId=c.id;
      const out={};click('[data-gw-tab="overview"]');out.next=$('.gw-next')?.textContent||'';out.slotLinks=$$('[data-gw-act="next-slot"]').length;click('[data-gw-act="next-slot"]');out.slotFocused=document.activeElement?.matches('.gw-rigdetail .gw-comp')||false;click('[data-gw-tab="overview"]');click('[data-gw-act="balance-review"]');out.preview=$$('[data-gw-include]:checked').length;
      click('[data-gw-act="balance-cancel"]');click('[data-gw-act="fill-preview"]');out.single=$$('[data-gw-fill-preview] .gw-fill-list li').length;out.written=G.rigModel(G.rig(r.id)).allocs.length;
      click('[data-gw-act="fill-apply"]');out.after=G.rigModel(G.rig(r.id)).allocs.length;out.ok=$('.gw-okmsg')?.textContent||'';
      click('[data-gw-tab="overview"]');out.arrivalLinks=$$('[data-gw-act="next-arrival"]').length;click('[data-gw-act="next-arrival"]');out.arrivalSelected=!!$('[data-gw-form="dropoff"] [data-gw-drop-item].is-on');out.arrivalUnchanged=G.campaignDonations(c.id).filter(d=>d.status==="PLEDGED").length===2;click('[data-gw-act="dropoff-cancel"]');click('[data-gw-tab="rigs"]');
      out.cpu=$('.gw-comp[data-gw-slot="CPU"]').className;click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="test"][data-gw-result="PASSED"]');out.cpuTest=G.donations().find(d=>d.model==="Core i5-6500"&&d.campaignId===c.id).test;out.cpuSub=$('.gw-comp[data-gw-slot="CPU"] .gw-comp-state small')?.textContent||'';out.testMessage=$('.gw-okmsg[role="status"]')?.textContent||'';
      out.readiness=$('.gw-rigcard.is-on .gw-rigfacts')?.textContent||'';
      out.cpuPill=$('.gw-comp[data-gw-slot="CPU"] .gw-tierpill')?.textContent||'';out.quality=!!$('.gw-quality');out.badge=$('.gw-rigcard.is-on .gw-qual')?.textContent||'';
      click('[data-gw-tab="donations"]');out.groups=$$('.gw-catgroup').map(g=>g.getAttribute('data-gw-cat')).join(",");
      click('[data-gw-act="dropoff"]');const f=$('[data-gw-form="dropoff"]');out.drop=f.querySelectorAll('[data-gw-drop-item]').length;f.querySelector('[data-gw-act="dropoff-all"]').click();f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
      out.received=G.campaignDonations(c.id).filter(d=>d.status==="RECEIVED").length;click('[data-gw-fcatchip="PSU"]');out.psuOnly=$$('.gw-catgroup').map(g=>g.getAttribute('data-gw-cat')).join(",");click('[data-gw-fcatchip=""]');
      click('[data-gw-tab="overview"]');click('[data-gw-act="post"]');out.post=$('[data-gw-post]')?.value||'';return out})()`);
    check("Fill this rig shows a preview, writes nothing, then assigns in one click",wf.preview>=3&&wf.single===wf.preview&&wf.written===0&&wf.after===wf.preview&&/assigned/.test(wf.ok)&&/Next up/.test(wf.next),JSON.stringify(wf).slice(0,400));
    check("Next up opens the exact slot and selects an arrival without saving it",wf.slotLinks>0&&wf.slotFocused&&wf.arrivalLinks>0&&wf.arrivalSelected&&wf.arrivalUnchanged,JSON.stringify({slots:wf.slotLinks,focused:wf.slotFocused,arrivals:wf.arrivalLinks,selected:wf.arrivalSelected,unchanged:wf.arrivalUnchanged}));
    check("Pass on a rig row marks the part tested and the row says so",/s-have/.test(wf.cpu)&&wf.cpuTest==="PASSED"&&/Tested/.test(wf.cpuSub),JSON.stringify({cpu:wf.cpu,t:wf.cpuTest,s:wf.cpuSub}));
    check("rig readiness distinguishes paper, here, tested and delivery",/On paper/.test(wf.readiness)&&/Here/.test(wf.readiness)&&/Tested/.test(wf.readiness)&&/Delivery\s+Blocked/.test(wf.readiness),wf.readiness);
    check("testing updates announce success",/Marked as tested OK/.test(wf.testMessage),wf.testMessage);
    check("parts show their catalogue tier and each rig has a Build quality card",/COMMON\s*41/.test(wf.cpuPill)&&wf.quality&&wf.badge.length>0,JSON.stringify({p:wf.cpuPill,q:wf.quality,b:wf.badge}));
    check("Donations are grouped by part type and the type chips filter them",wf.groups==="CPU,MOBO,PSU,MONITOR"&&wf.psuOnly==="PSU",wf.groups+" | "+wf.psuOnly);
    check("Receive a drop-off marks every ticked part received in one save",wf.drop===2&&wf.received===4,JSON.stringify({drop:wf.drop,rec:wf.received}));
    check("the still-needed post has counts and no names",/We still need/.test(wf.post)&&!/Flow Donor/.test(wf.post),wf.post.slice(0,200));
    const v2=await ev(`(()=>{${H}const G=PN_GOODWILL,v=r=>r.value;const c=v(G.createCampaign({name:"Fictional V2 Flow",goalPrimary:1,goalStretch:1}));const p=v(G.createDonor({name:"Dana Primer"}));
      const fan=v(G.createDonation({campaignId:c.id,donorId:p.id,category:"FAN",model:"120mm fan",qty:3,status:"PLEDGED",method:"COURIER_DONOR",dispatchDate:"2099-03-01"}));
      const pad=v(G.createDonation({campaignId:c.id,donorId:p.id,category:"GAMEPAD",manufacturer:"Fictional",model:"Pad",qty:1,status:"PLEDGED",method:"HAND_DELIVERY",dispatchDate:"2099-03-01"}));
      PN_GOODWILL_UI.state.campaignId=c.id;const out={};click('[data-gw-tab="donations"]');
      out.status=$('[data-gw-donation="'+fan.id+'"]')?.textContent||'';out.head=$('.gw-catgroup[data-gw-cat="FAN"] .gw-deptstats')?.textContent||'';
      click('[data-gw-dept="FAN"]');out.closed=!!$('.gw-catgroup[data-gw-cat="FAN"].is-closed')&&!$('[data-gw-donation="'+fan.id+'"]');out.saved=localStorage.getItem("pn-goodwill-collapsed-v1")||'';
      click('[data-gw-tab="overview"]');click('[data-gw-tab="donations"]');out.stillClosed=!!$('.gw-catgroup[data-gw-cat="FAN"].is-closed');
      PN_GOODWILL_UI.state.filter.q='120mm';click('[data-gw-tab="overview"]');click('[data-gw-tab="donations"]');out.searchOpen=!!$('[data-gw-donation="'+fan.id+'"]');
      PN_GOODWILL_UI.state.filter.q='';click('[data-gw-tab="overview"]');click('[data-gw-tab="donations"]');
      click('[data-gw-act="dept-collapse"]');out.allClosed=$$('.gw-catgroup').every(g=>g.classList.contains('is-closed'));click('[data-gw-act="dept-expand"]');out.allOpen=$$('.gw-catgroup.is-closed').length===0;
      click('[data-gw-tab="overview"]');out.coming=$('.gw-coming')?.textContent||'';out.week=[document.querySelectorAll('.gw-week').length,document.querySelectorAll('.gw-feeds,.gw-feed').length,document.querySelectorAll('.gw-week .gw-wk').length];click('[data-gw-tab="donations"]');
      click('[data-gw-act="dropoff"]');const sel=$('[data-gw-dropdonor]');sel.value=p.id;sel.dispatchEvent(new Event("change",{bubbles:true}));
      const f=$('[data-gw-form="dropoff"]');out.unticked=$$('[data-gw-drop-on]').every(x=>!x.checked);const row=f.querySelector('[data-gw-drop-item="'+fan.id+'"]');row.querySelector('[data-gw-drop-on]').click();row.querySelector('[name="qty"]').value="2";
      f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
      const fan2=G.donation(fan.id),pad2=G.donation(pad.id);out.fan={st:fan2.status,rec:fan2.receivedQty,test:fan2.test};out.pad=pad2.status;out.partial=$('[data-gw-donation="'+fan.id+'"]')?.textContent||'';
      out.optional=!G.rigModel(G.rig(v(G.createRig({campaignId:c.id})).id)).required.some(x=>(x.k||x.slot)==="GAMEPAD");
      G.removeDonation(fan.id);G.removeDonation(pad.id);G.rigs().filter(r=>r.campaignId===c.id).forEach(r=>G.removeRig&&G.removeRig(r.id));PN_GOODWILL_UI.state.campaignId=null;return out})()`);
    check("a future dispatch date reads 'Dispatch planned', never as sent",/Dispatch planned/.test(v2.status)&&!/Dispatched|sent/i.test(v2.status),v2.status.slice(0,200));
    check("department headers count records and physical units",/1 record/.test(v2.head)&&/3 units/.test(v2.head),v2.head);
    check("a department collapses and the choice is remembered",v2.closed&&/FAN/.test(v2.saved)&&v2.stillClosed,JSON.stringify({c:v2.closed,s:v2.saved,k:v2.stillClosed}));
    check("search always shows matches inside collapsed departments",v2.searchOpen);
    check("Collapse all and Expand all work",v2.allClosed&&v2.allOpen);
    check("Overview shows one This week panel instead of separate lists",v2.week&&v2.week[0]===1&&v2.week[1]===0&&v2.week[2]>=2,JSON.stringify(v2.week));
    check("Coming up groups planned arrivals by person and says planned",/Dana Primer/.test(v2.coming)&&/planned/i.test(v2.coming),v2.coming.slice(0,200));
    check("drop-off starts unticked and records a partial arrival waiting for a test",v2.unticked&&v2.fan.st==="PLEDGED"&&v2.fan.rec===2&&v2.fan.test==="PENDING"&&v2.pad==="PLEDGED"&&/2 of 3 here/.test(v2.partial),JSON.stringify(v2.fan)+" "+v2.pad+" "+v2.partial.slice(0,120));
    check("a gamepad is never a required rig part",v2.optional);
    const pe=await ev(`(()=>{${H}const G=PN_GOODWILL,v=r=>r.value;const c=v(G.createCampaign({name:"Fictional Edit 2042",goalPrimary:1,goalStretch:1}));const p=v(G.createDonor({name:"Edit Donor"}));
      const mk=x=>v(G.createDonation(Object.assign({campaignId:c.id,donorId:p.id,method:"OWNED",qty:1},x)));const a=mk({category:"CPU",model:"Core i5-6500",status:"RECEIVED"}),b=mk({category:"CPU",model:"Core i5-6600",status:"PLEDGED"});
      const r=v(G.createRig({campaignId:c.id}));G.allocate(a.id,r.id,"CPU",1);PN_GOODWILL_UI.state.campaignId=c.id;PN_GOODWILL_UI.state.rigId=r.id;click('[data-gw-tab="rigs"]');
      const out={};click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="test"][data-gw-result="PASSED"]');out.passed=G.donation(a.id).test;
      click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="part-edit"]');out.editor=!!$('.gw-comp[data-gw-slot="CPU"] .gw-partedit');
      click('.gw-comp[data-gw-slot="CPU"] .gw-partedit [data-gw-result="NOT_TESTED"]');out.undone=G.donation(a.id).test;
      out.stillOpen=!!$('.gw-comp[data-gw-slot="CPU"] .gw-partedit');
      const sel=$('.gw-comp[data-gw-slot="CPU"] [data-gw-swap]');out.opts=sel?sel.options.length:0;click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="swap"]');
      out.swapped=(G.donation(b.id).allocations||[]).length===1&&!(G.donation(a.id).allocations||[]).length;
      click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="arrived"]');out.arrived=G.donation(b.id).status;
      click('.gw-comp[data-gw-slot="CPU"] [data-gw-act="part-edit"]');click('.gw-comp[data-gw-slot="CPU"] .gw-partedit [data-gw-act="not-arrived"]');out.back=G.donation(b.id).status;
      click('.gw-comp[data-gw-slot="CPU"] .gw-partedit [data-gw-act="release"]');out.removed=!(G.donation(b.id).allocations||[]).length;return out})()`);
    check("each rig part can be re-tested, undone, swapped, marked arrived or back, and removed",pe.passed==="PASSED"&&pe.editor&&pe.undone==="NOT_TESTED"&&pe.stillOpen&&pe.opts===1&&pe.swapped&&pe.arrived==="RECEIVED"&&pe.back==="PLEDGED"&&pe.removed,JSON.stringify(pe));
    const pol=await ev(`(()=>{${H}const G=PN_GOODWILL,v=r=>r.value;const c=v(G.createCampaign({name:"Fictional Polish 2043",goalPrimary:2,goalStretch:2}));PN_GOODWILL_UI.state.campaignId=c.id;click('[data-gw-tab="overview"]');
      const out={};out.empty=$$('.gw-tile.is-empty[data-gw-act="rig-new"]').length;out.legend=($('.gw-hero .gw-legend')||{}).textContent||'';click('.gw-tile.is-empty[data-gw-act="rig-new"]');
      out.tab=PN_GOODWILL_UI.state.tab;out.rigs=G.campaignRigs(c.id).length;const r=G.campaignRigs(c.id)[0];G.updateRig(r.id,{modes:Object.fromEntries(G.SLOTS.map(x=>[x.k,x.k==="CPU"?"REQUIRED":"OFF"]))});const donor=v(G.createDonor({name:"Fictional supplier"})),part=v(G.createDonation({campaignId:c.id,donorId:donor.id,category:"CPU",model:"Workshop CPU",qty:1,status:"RECEIVED",test:"PASSED"}));G.allocate(part.id,r.id,"CPU",1);G.ASSEMBLY.forEach(([k])=>G.setCheck(r.id,"assembly",k,"PASS"));click('[data-gw-tab="overview"]');click('[data-gw-tab="rigs"]');
      const f=$('[data-gw-form="rig-stage"]');f.querySelector('[name="status"]').value="ASSEMBLED";f.requestSubmit?f.requestSubmit():f.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
      out.stage=G.rig(r.id).status;out.party=!!$('.gw-pc.is-celebrate.gw-party-lit');out.lit=!!$('.gw-pccard .gw-pc.is-lit');out.mini=$$('.gw-rigcard .gw-pc.is-mini').length;
      out.art=typeof PN_GOODWILL_ART==="object"&&/^<svg xmlns/.test(PN_GOODWILL_ART.pcSvg(r.id));
      click('[data-gw-tab="delivered"]');out.dlEmpty=!!$('.gw-dl-empty .gw-pc.is-ghost');return out})()`);
    check("empty goal tiles plan a rig and open it; the legend is have / on its way / missing; Assembled lights the screen once",pol.empty===2&&/Have it.*On its way.*Missing/.test(pol.legend)&&pol.tab==="rigs"&&pol.rigs===1&&pol.stage==="ASSEMBLED"&&pol.party&&pol.lit&&pol.mini===1&&pol.art&&pol.dlEmpty,JSON.stringify(pol));
    const handover=await ev(`(()=>{${H}const G=PN_GOODWILL,r=G.rig(PN_GOODWILL_UI.state.rigId);
      G.TESTLIST.forEach(([k])=>G.setCheck(r.id,"tests",k,"PASS"));
      click('[data-gw-tab="rigs"]');const log=$('[data-gw-group="logistics"]');log.elements.owner.value="Private workshop manager";log.elements.place.value="Fictional workshop";log.elements.confirmed.checked=true;log.requestSubmit();
      const bench=$('[data-gw-group="bench"]');bench.elements.smart.value="97";bench.requestSubmit();
      const pack=$('[data-gw-group="pack"]');pack.querySelectorAll("input").forEach(el=>el.checked=true);pack.requestSubmit();
      if(G.rig(r.id).service?.bench?.smart!==97||!G.rig(r.id).service?.confirmed)throw Error("Private record failed");
      G.setRigStatus(r.id,"READY_DELIVERY");
      click('[data-gw-tab="overview"]');const hint=$(".gw-next").textContent;
      const colours=["received","tested"].map(k=>getComputedStyle($(".gw-legend .d-"+k)).backgroundColor);
      click('[data-gw-tab="rigs"]');const hand=$('[data-gw-form="deliver"]');hand.elements.confirmed.checked=true;hand.requestSubmit();
      return {hint,colours,delivered:G.rig(r.id).status,heart:!!$(".gw-party-done .gw-rays")}})()`);
    check("ready prompts handover, delivery lights the screen and tested colours differ",handover.hint.includes("Confirm the handover")&&handover.delivered==="DELIVERED"&&handover.heart&&handover.colours[0]!==handover.colours[1],JSON.stringify(handover));
    const follow=await ev(`(()=>{${H}const form=$('[data-gw-group="follow"]');form.elements.contact.checked=true;form.elements.working.checked=true;form.requestSubmit();return $(".gw-service").textContent.includes("Working")})()`);
    check("delivered archive records a private follow-up",follow);
    const fold=await ev(`(()=>{const U=PN_GOODWILL_UI.state,G=PN_GOODWILL;document.querySelector('[data-gw-tab="donations"]').click();const camp=G.campaigns().find(c=>c.id===U.campaignId)||G.campaigns()[0];
      const tmp=G.createDonation({campaignId:camp.id,donorId:G.donors()[0].id,category:'FAN',model:'Date check fan',notes:'Đorđe iz Čačka',status:'PLEDGED',qty:1}).value;
      U.filter={status:'ALL',cat:'',q:'djordje iz cacka'};render();const n=document.querySelectorAll('[data-gw-donation]').length;U.filter.q='ĐORĐE IZ ČAČKA';render();const m=document.querySelectorAll('[data-gw-donation]').length;U.filter.q='';render();
      const d=new Date(),today=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const b=document.querySelector('[data-gw-donation="'+tmp.id+'"] [data-gw-act="receive"]');let date='';if(b){b.click();date=(document.querySelector('[data-gw-form="dropoff"] input[name="date"],[data-gw-form="receive"] input[name="date"]')||{}).value||'';document.querySelector('[data-gw-act="dropoff-cancel"],[data-gw-act="inline-cancel"]')?.click()}
      G.removeDonation(tmp.id);U.filter={status:'OPEN',cat:'',q:''};render();return {n,m,date,today,hasBtn:!!b}})()`);
    check("donation search ignores Serbian letters, and arrival dates default to the local day",fold.n===1&&fold.m===1&&fold.hasBtn&&fold.date===fold.today,JSON.stringify(fold));
    const shots=[];
    await ev(`(()=>{const sel=document.querySelector('[data-gw-campaign]');sel.value=PN_GOODWILL.campaigns().find(c=>c.name==="Fictional Goodwill 2039").id;sel.dispatchEvent(new Event("change",{bubbles:true}));document.querySelector('[data-gw-tab="overview"]').click()})()`);
    await size(2560,1300);shots.push(await shot("overview-2560"));
    await ev(`document.querySelector('[data-gw-tab="rigs"]').click()`);shots.push(await shot("rigs-2560"));
    await ev(`(()=>{const el=document.querySelector('.gw-service');el.querySelector('[data-gw-group="logistics"]').parentElement.open=true;el.scrollIntoView({block:"center"})})()`);shots.push(await shot("service-2560"));
    {const g=JSON.parse(await ev(`JSON.stringify({order:[...document.querySelector(".gw-compgroup").querySelectorAll(".gw-comp[data-gw-slot]")].map(x=>x.getAttribute("data-gw-slot")),hdd:(document.querySelector('.gw-comp[data-gw-slot="HDD"] .gw-mode')||{}).value,note:(document.querySelector('.gw-comp[data-gw-slot="GPU"] .gw-gpunote')||{}).textContent||""})`));
      check("core parts lead the list: CPU, motherboard, GPU, RAM, system drive, second drive (optional), PSU",g.order.slice(0,7).join(",")==="CPU,MOBO,GPU,RAM,DRIVE,HDD,PSU"&&g.hdd==="OPTIONAL",g.order.join(",")+" "+g.hdd);
      check("an optional graphics row says why no card is needed",/integrated graphics/.test(g.note),g.note)}
    await ev(`document.querySelector('[data-gw-tab="donations"]').click()`);shots.push(await shot("donations-2560"));
    const byPer=await ev(`(()=>{const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s)),U=PN_GOODWILL_UI.state,keep=U.filter;U.filter={status:'ALL',cat:'',q:''};$('[data-gw-act="group-person"]').click();
      const heads=$$('tbody[data-gw-person] .gw-catname').map(x=>x.textContent),avatars=$$('tbody[data-gw-person] .gw-avatar').map(x=>x.textContent).join(),seps=$$('.gw-personsep').length,jel=$$('tbody[data-gw-person]').find(t=>/Jelena/.test(t.textContent)),sum=jel?jel.querySelector('.gw-deptstats').textContent:'',rows=jel?jel.querySelectorAll('[data-gw-donation]').length:0,th=$$('.gw-don thead th').map(x=>x.textContent).join('|'),rig=jel?jel.textContent.includes('GOODWILL I'):false,saved=localStorage.getItem('pn-goodwill-groupby-v1');
      return {heads,avatars,seps,sum,rows,th,rig,saved}})()`);
    shots.push(await shot("donations-by-person-2560"));
    for(const tab of ["candidates","honour","delivered"]){await ev(`document.querySelector('[data-gw-tab="${tab}"]').click()`);shots.push(await shot(tab+"-2560"))}await ev(`document.querySelector('[data-gw-tab="donations"]').click()`);
    await ev(`(()=>{document.querySelector('[data-gw-act="group-part"]').click();PN_GOODWILL_UI.state.filter={status:'OPEN',cat:'',q:''};render()})()`);
    const backPart=await ev(`({cats:document.querySelectorAll('tbody[data-gw-cat]').length,people:document.querySelectorAll('tbody[data-gw-person]').length,saved:localStorage.getItem('pn-goodwill-groupby-v1')})`);
    check("donations group by person: A to Z, what each gave and which rig it went into; the choice is remembered",byPer.heads.length>=2&&byPer.avatars==="JI,MP"&&byPer.seps===byPer.heads.length-1&&byPer.heads.slice().sort((x,y)=>x.localeCompare(y)).join()===byPer.heads.join()&&byPer.rows>=3&&/in .*GOODWILL I/.test(byPer.sum)&&byPer.rig&&/Type/.test(byPer.th)&&byPer.saved==="person"&&backPart.people===0&&backPart.saved==="part",JSON.stringify([byPer,backPart]));
    const wide=await ev(`({sw:document.documentElement.scrollWidth,w:innerWidth})`);
    check("no sideways scrolling at 2560 px",wide.sw<=wide.w+1,JSON.stringify(wide));
    await size(390,844,false);
    const mob={};
    for(const tab of ["overview","donations","rigs","honour","delivered"]){await ev(`document.querySelector('[data-gw-tab="${tab}"]').click()`);if(tab==="rigs")await ev(`document.querySelectorAll(".gw-service details").forEach(el=>el.open=true)`);await delay(80);mob[tab]=await ev(`(()=>{const page=document.querySelector('.pn-gw');const over=Array.from(page.querySelectorAll('*')).filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+2&&!e.closest('.gw-cov')}).slice(0,3).map(e=>(e.className||e.tagName)+":"+Math.round(e.getBoundingClientRect().left)+"-"+Math.round(e.getBoundingClientRect().right));return{w:innerWidth,page:Math.round(page.getBoundingClientRect().width),over}})()`)}
    await ev(`document.querySelector('[data-gw-tab="rigs"]').click();const el=document.querySelector('.gw-service');el.querySelector('[data-gw-group="pack"]').parentElement.open=true;el.scrollIntoView({block:"center"})`);shots.push(await shot("rigs-390"));await ev(`document.querySelector('[data-gw-tab="overview"]').click()`);await size(391,844,false);await delay(150);await size(390,844,false);shots.push(await shot("overview-390"));
    check("all five sections fit a 390 px phone without content off-screen",Object.values(mob).every(m=>m.over.length===0&&m.page<=m.w+1),JSON.stringify(mob));
    await size(1920,1080);

    await ev("history.replaceState(null,\"\",location.pathname+\"#/goodwill\")");{const p=new Promise(r=>cdp.on("Page.loadEventFired",r));await cdp.send("Page.reload",{ignoreCache:true});await p;await delay(1500)}
    const back=await ev(`(()=>({route:state.route,donations:PN_GOODWILL.donations().length,rigs:PN_GOODWILL.rigs().length,service:PN_GOODWILL.rigs().some(r=>r.service?.bench?.smart===97&&r.service.follow?.working&&r.service.place==="Fictional workshop"&&r.events.some(e=>e.text.includes("Follow-up"))),text:document.querySelector('[data-gw-page]')?.textContent.slice(0,200)||''}))()`);
    check("after a reload GOODWILL reopens with its data",back.route==="goodwill"&&back.service&&back.donations===13&&back.rigs===5,JSON.stringify(back));
    const after=await ev("JSON.stringify({d:dashboardStats('RSD'),inv:Store.load().inventory,sales:Store.load().sales,t:Store.load().treasury})");
    check("commercial dashboard, stock, sales and treasury are unchanged",after===base);
    const backup=await ev(`(()=>{const raw=JSON.parse(JSON.stringify(Store.load()));return{n:inspectBackupFile(raw).GOODWILL_records,schema:raw.meta.schemaVersion}})()`);
    check("the JSON backup carries GOODWILL and the schema is 7",backup.n>=10&&backup.schema===7,JSON.stringify(backup));
    check("the sharing and picture code is not loaded with the app",(await ev(`typeof PN_GOODWILL_SHARE`))==="undefined");
    await ev(`(()=>{const c=PN_GOODWILL.campaigns().find(x=>x.name==="Fictional Goodwill 2039");PN_GOODWILL_UI.state.campaignId=c.id;document.querySelector('[data-gw-tab="rigs"]').click();document.querySelector('[data-gw-act="rig-image"]').click()})()`);await delay(900);
    const img=await ev(`(()=>{const i=document.querySelector(".gw-rigimg img");const sheet=PN_GOODWILL_SHARE.rigSheet(PN_GOODWILL_UI.state.rigId||PN_GOODWILL.campaignRigs(PN_GOODWILL_UI.state.campaignId)[0].id);return {img:!!i&&i.complete&&i.naturalWidth,copy:!!document.querySelector('[data-gw-act="rig-image-copy"]'),save:!!document.querySelector('[data-gw-act="rig-image-save"]'),req:sheet.req,core:sheet.sections.map(s=>s[0]).join(),required:sheet.sections.reduce((n,s)=>n+s[1].rows.length,0),strict:sheet.sections.every(s=>s[1].rows.every(r=>!r.extra)&&s[1].extras.every(r=>r.extra))&&!(sheet.sections[0][1].rows.concat(sheet.sections[0][1].extras)).some(r=>/MONITOR|KEYBOARD|MOUSE|DISPLAY_CABLE|HEADPHONES/.test(r.k)),firstPeri:(sheet.sections[1]?sheet.sections[1][1].rows.concat(sheet.sections[1][1].extras):[]).map(r=>r.k).join(),firstCore:sheet.sections[0][1].rows[0].k}})()`);
    check("each rig makes a picture: computer parts first, then peripherals, every required part once",img.img===2160&&img.copy&&img.save&&img.required===img.req&&img.strict&&img.core==="Computer,Peripherals"&&img.firstCore==="CPU"&&!/CPU|MOBO|PSU|CASE/.test(img.firstPeri),JSON.stringify(img));
    const pics=await ev(`(async()=>{const S=PN_GOODWILL_SHARE,c=PN_GOODWILL.campaigns().find(x=>x.name==="Fictional Goodwill 2039"),h=PN_GOODWILL.honour(c.id).find(p=>p.gave.length);
      const dims=b=>new Promise(r=>{const u=URL.createObjectURL(b),i=new Image();i.onload=()=>{r(i.naturalWidth+"x"+i.naturalHeight);URL.revokeObjectURL(u)};i.onerror=()=>r("bad");i.src=u});
      const list=await Promise.all([S.campaignImage(c.id,"en"),S.needsImage(c.id,"sr"),S.donorCard(h.donor.id,c.id,"sr"),S.rigImage(PN_GOODWILL.campaignRigs(c.id)[0].id,"sr")]);
      return {types:list.map(b=>b&&b.type).join(),dims:await Promise.all(list.map(dims)),name:S.picName("Thank you Đorđe","sr")}})()`);
    check("campaign, still-needed, thank-you and Serbian pictures are drawn",pics.types==="image/png,image/png,image/png,image/png"&&pics.dims.every(x=>x.startsWith("2160x"))&&pics.name.startsWith("goodwill-thank-you-djordje-sr-"),JSON.stringify(pics));
    const flow=await ev(`(async()=>{const w=ms=>new Promise(r=>setTimeout(r,ms)),q=s=>document.querySelector(s);
      q('[data-gw-act="img-lang"][data-gw-lang="sr"]').click();await w(900);const sr={name:PN_GOODWILL_UI.state.img&&PN_GOODWILL_UI.state.img.name,img:!!q(".gw-imgdlg img")};
      q('[data-gw-act="img-lang"][data-gw-lang="en"]').click();await w(700);
      document.body.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));await w(50);const closed=!q("[data-gw-imgdlg]");
      q('[data-gw-tab="honour"]').click();const btn=q('[data-gw-act="donor-card"]');if(btn)btn.click();await w(900);const card=!!q(".gw-imgdlg img");
      if(q("[data-gw-imgdlg]"))q("[data-gw-imgdlg]").click();await w(50);const backdrop=!q("[data-gw-imgdlg]");
      q('[data-gw-tab="overview"]').click();q('[data-gw-act="share-open"]').click();const camp=!!q('[data-gw-act="camp-image"]')&&!!q('[data-gw-act="needs-image"]');
      q('[data-gw-act="needs-image"]').click();await w(900);const needs=!!q(".gw-imgdlg img");q('[data-gw-act="rig-image-close"]').click();
      return {sr,closed,btn:!!btn,card,backdrop,camp,needs,after:!q("[data-gw-imgdlg]")}})()`);
    check("pictures switch to Serbian, open from the hall and the share panel, and close with Esc, the backdrop or Close",/-sr-\d{4}-\d\d-\d\d\.png$/.test(flow.sr.name||"")&&flow.sr.img&&flow.closed&&flow.btn&&flow.card&&flow.backdrop&&flow.camp&&flow.needs&&flow.after,JSON.stringify(flow));
    const privacy=await ev(`(()=>{const r=PN_GOODWILL.rigs().find(r=>r.service?.owner==="Private workshop manager");if(!r)return false;const S=PN_GOODWILL_SHARE;return !/Private workshop manager|Fictional workshop|Bench record saved/.test(JSON.stringify([S.snapshot(r.campaignId),S.rigSheet(r.id),PN_GOODWILL.publicSummary(r.campaignId)]))})()`);
    check("private service details stay out of the public group page and rig pictures",privacy);
    const shareHtml=await ev(`(()=>{const c=PN_GOODWILL.campaigns().find(x=>x.name==="Fictional Goodwill 2039")||PN_GOODWILL.campaigns()[0];return PN_GOODWILL_SHARE.html(PN_GOODWILL_SHARE.snapshot(c.id))})()`);
    check("the group page holds no private notes or dates",shareHtml.startsWith("<!DOCTYPE html>")&&!/"notes"|conditionNote|dispatchDate|collectionDate|receivedDate/.test(shareHtml),shareHtml.slice(0,120));
    {const p=new Promise(r=>cdp.on("Page.loadEventFired",r));await cdp.send("Page.navigate",{url:"data:text/html;base64,"+Buffer.from(shareHtml).toString("base64")});await p;await delay(400)}
    const sh=await ev(`(()=>{const rows=()=>document.querySelectorAll("#tbl tbody tr").length;const out={total:rows()};document.querySelector('[data-st="here"]').click();out.here=rows();document.querySelector('[data-st="all"]').click();
      const q=document.getElementById("q");q.value="zzzz-none";q.dispatchEvent(new Event("input",{bubbles:true}));out.none=document.querySelector("#tbl tbody td").textContent;q.value="";q.dispatchEvent(new Event("input",{bubbles:true}));
      document.querySelector('[data-sort="from"]').click();out.firstFrom=document.querySelector("#tbl tbody tr td:nth-child(4)").textContent;document.querySelector('[data-sort="from"]').click();out.lastFirst=document.querySelector("#tbl tbody tr td:nth-child(4)").textContent;
      document.getElementById("lang").click();out.sr=document.getElementById("h-all").textContent;document.getElementById("lang").click();out.en=document.getElementById("h-all").textContent;return out})()`);
    check("the group page filters, searches, sorts and switches to Serbian",sh.total>0&&sh.here>0&&sh.here<=sh.total&&/Nothing matches/.test(sh.none)&&sh.firstFrom!==sh.lastFirst&&sh.sr==="Sve što smo skupili"&&sh.en==="Everything gathered",JSON.stringify(sh));
    await size(390,844,false);await delay(250);
    const shm=await ev(`({sw:document.documentElement.scrollWidth,w:innerWidth,off:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+1}).slice(0,5).map(e=>e.tagName+"."+e.className+"#"+e.id+" "+Math.round(e.getBoundingClientRect().right))})`);
    check("the group page fits a 390 px phone",shm.off.length===0&&shm.sw<=shm.w+1,JSON.stringify(shm));shots.push(await shot("share-390"));await size(1920,1080);
    await nav(url+"#/goodwill");
    const balanceUi=await ev(`(()=>{const G=PN_GOODWILL,v=x=>{if(!x.ok)throw Error(x.reason);return x.value};const c=v(G.createCampaign({name:'Fictional balance preview',goalPrimary:2,goalStretch:2})),d=v(G.createDonor({name:'Fictional donor'}));v(G.createRig({campaignId:c.id}));v(G.createRig({campaignId:c.id}));for(const model of ['Ryzen 5 1600','Ryzen 3 1200'])v(G.createDonation({campaignId:c.id,donorId:d.id,category:'CPU',model,status:'RECEIVED',method:'OWNED',qty:1}));PN_GOODWILL_UI.state.campaignId=c.id;document.querySelector('[data-gw-tab="rigs"]').click();const before=G.campaignDonations(c.id).map(x=>x.allocations.length).join(',');document.querySelector('[data-gw-act="balance-preview"]').click();const panel=document.querySelector('[data-gw-balance-preview]'),suggested=panel?.querySelectorAll('.gw-balance-rigs li').length||0;return {cid:c.id,before,preview:!!panel,suggested,afterPreview:G.campaignDonations(c.id).map(x=>x.allocations.length).join(',')}})()`);
    check("suggested builds preview spans rigs and changes no assignments",balanceUi.preview&&balanceUi.suggested===2&&balanceUi.before===balanceUi.afterPreview,JSON.stringify(balanceUi));
    shots.push(await shot("balanced-builds-1920"));await size(390,844,false);
    const balanceMobile=await ev(`(()=>{const p=document.querySelector('.pn-gw'),off=[...p.querySelectorAll('*')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+2}).slice(0,3).map(e=>e.className);return {w:innerWidth,sw:document.documentElement.scrollWidth,off}})()`);
    check("suggested builds fit a phone",balanceMobile.sw<=balanceMobile.w+1&&balanceMobile.off.length===0,JSON.stringify(balanceMobile));shots.push(await shot("balanced-builds-390"));await size(1920,1080);
    const partial=await ev(`(()=>{const boxes=[...document.querySelectorAll('[data-gw-include]')];boxes[1].click();
      const apply=document.querySelector('[data-gw-act="balance-apply"]'),label=apply.textContent;
      apply.click();const counts=PN_GOODWILL.campaignDonations(${JSON.stringify(balanceUi.cid)}).map(d=>d.allocations.length);
      document.querySelector('[data-gw-act="balance-preview"]').click();return {label,counts}})()`);
    check("one unchecked suggestion remains free",partial.counts.join(",")==="1,0"&&/Assign 1 suggested part/.test(partial.label),JSON.stringify(partial));
    const balanceApplied=await ev(`(()=>{document.querySelector('[data-gw-act="balance-apply"]').click();const d=PN_GOODWILL.campaignDonations(${JSON.stringify(balanceUi.cid)});return {assigned:d.map(x=>x.allocations.length),message:document.querySelector('.gw-okmsg')?.textContent||'',preview:!!document.querySelector('[data-gw-balance-preview]')}})()`);
    check("applying suggested builds assigns once and closes the preview",balanceApplied.assigned.join(',')==='1,1'&&/1 suggested part assigned/.test(balanceApplied.message)&&!balanceApplied.preview,JSON.stringify(balanceApplied));
    const fairness=await ev(`(()=>{${H}
      const G=PN_GOODWILL,cid=${JSON.stringify(balanceUi.cid)},rs=G.campaignRigs(cid);
      const donorId=G.campaignDonations(cid)[0].donorId;
      for(const model of ["GTX 750 Ti","GTX 1660 SUPER"])G.createDonation({campaignId:cid,donorId,category:"GPU",model,status:"RECEIVED",qty:1});
      G.setRater(d=>({"Ryzen 5 1600":70,"Ryzen 3 1200":30,"GTX 750 Ti":30,"GTX 1660 SUPER":70})[d.model]);
      click('[data-gw-tab="rigs"]');click('[data-gw-act="balance-preview"]');
      const panel=$("[data-gw-balance-preview]"),cards=$$(".gw-balance-rigs>div");
      const pairing=cards.some(card=>card.textContent.includes("Ryzen 3 1200")&&card.textContent.includes("GTX 1660 SUPER")&&card.textContent.includes("weaker CPU"));
      const box=panel.querySelector("[data-gw-include]");box.click();const changed=panel.textContent.includes("1 skipped");box.click();
      const slow=rs.find(r=>G.rigModel(r).allocs.some(x=>x.d.model==="Ryzen 3 1200"));
      click('[data-gw-act="balance-cancel"]');click('.gw-rigcard[data-gw-rig="'+slow.id+'"]');click('[data-gw-act="fill-preview"]');
      const single=$("[data-gw-fill-preview]").textContent.includes("GTX 1660 SUPER");
      click('[data-gw-act="fill-apply"]');
      return {pairing,changed,single,assigned:G.rigModel(slow).allocs.some(x=>x.d.model==="GTX 1660 SUPER"),free:G.campaignDonations(cid).find(x=>x.model==="GTX 750 Ti").allocations.length===0};
    })()`);
    check("single-rig and campaign previews agree and leave the other card free",Object.values(fairness).every(Boolean),JSON.stringify(fairness));
    const balanceFinance=await ev("JSON.stringify({d:dashboardStats('RSD'),inv:Store.load().inventory,sales:Store.load().sales,t:Store.load().treasury})");
    check("suggested builds do not change commercial finances",balanceFinance===base);
    const nameIt=await ev(`(async()=>{const G=PN_GOODWILL,v=x=>{if(!x.ok)throw Error(x.reason);return x.value};const c=v(G.createCampaign({name:'Fictional name-it drive',goalPrimary:1,goalStretch:1}));const dn=v(G.createDonor({name:'Fictional Namer'}));
      const mk=(cat,m,model)=>v(G.createDonation({campaignId:c.id,donorId:dn.id,category:cat,manufacturer:m,model,status:'PLEDGED',method:'OWNED',qty:1}));
      const vague=mk('PSU','','500W PSU (model unknown)'),many=mk('MOBO','','H110 motherboard'),odd=mk('CASE','','Fictional Zork case'),good=mk('CPU','Intel','Core i5-6500'),mon=mk('MONITOR','','20-inch monitor');
      PN_GOODWILL_UI.state.campaignId=c.id;PN_GOODWILL_UI.state.tab='donations';PN_GOODWILL_UI.state.filter={status:'ALL',cat:'',q:''};render();
      const pill=id=>{const r=[...document.querySelectorAll('.gw-tierpill')].find(b=>b.getAttribute('data-gw-id')===id);return r?r.textContent.trim():null};
      const out={vague:pill(vague.id),many:pill(many.id),odd:pill(odd.id),monPill:pill(mon.id)};
      const chip=document.querySelector('[data-gw-act="filter-unnamed"]');out.chip=chip&&chip.textContent.replace(/ +/g,' ').trim();chip.click();
      out.filtered=document.querySelectorAll('.gw-donrow,[data-gw-donation]').length;
      document.querySelector('[data-gw-act="name-it"][data-gw-id="'+many.id+'"]').click();
      out.sug=[...document.querySelectorAll('[data-gw-act="name-pick"]')].map(b=>b.textContent).slice(0,4);
      const inp=document.querySelector('[data-gw-nameit-input]');inp.value='ASUS H110M-K';inp.dispatchEvent(new Event('input',{bubbles:true}));
      out.preview=document.querySelector('[data-gw-nameit-preview]').textContent.trim();
      document.querySelector('[data-gw-form="name-it"] button[type=submit]').click();await new Promise(r=>setTimeout(r,50));
      const d=G.donation(many.id);out.saved=[d.manufacturer,d.model];out.closed=!document.querySelector('[data-gw-nameit-input]');out.chipAfter=(document.querySelector('[data-gw-act="filter-unnamed"]')||{}).textContent;
      PN_GOODWILL_UI.state.filter.unnamed=false;render();return out})()`);
    check("unrated parts say why: Model?, Which one?, Not in catalogue",nameIt.vague==="Model?"&&nameIt.many==="Which one?"&&nameIt.odd==="Not in catalogue"&&nameIt.monPill===null,JSON.stringify(nameIt));
    check("Needs exact model chip counts the unrated parts",/Needs exact model 3/.test(nameIt.chip||""),JSON.stringify(nameIt));
    check("Name it offers catalogue matches from more than one maker",nameIt.sug.length>=3&&new Set(nameIt.sug.map(x=>x.split(' ')[0])).size>1,JSON.stringify(nameIt.sug));
    check("Name it previews the rating and saves maker and model",/COMMON/.test(nameIt.preview)&&nameIt.saved.join('|')==='ASUS|H110M-K'&&nameIt.closed&&/ 2/.test(nameIt.chipAfter||""),JSON.stringify(nameIt));
    check("no console errors or warnings",errors.length===0,errors.join(" | "));
    console.log("Screenshots: "+shots.join(", "));
  }finally{
    if(cdp)cdp.close();browser.kill();if(typeof server.closeAllConnections==="function")server.closeAllConnections();
    await Promise.race([new Promise(r=>server.close(r)),delay(1000)]);try{fs.rmSync(profile,{recursive:true,force:true})}catch(_){}
  }
  let failed=0;for(const [n,ok,d] of checks){console.log((ok?"PASS":"FAIL")+" - "+n+(!ok&&d?" ("+d+")":""));if(!ok)failed++}
  if(failed){console.error("\n"+failed+" GOODWILL browser assertion(s) failed.");process.exitCode=1}else console.log("\nALL PASSED ("+checks.length+" GOODWILL browser assertions)");
}
main().catch(e=>{console.error("GOODWILL BROWSER TEST FAILED - "+(e&&e.stack||e));process.exitCode=1});

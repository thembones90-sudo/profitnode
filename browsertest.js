"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const DIR = __dirname;
const checks = [];
const errors = [];
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const check = (name, ok, detail = "") => checks.push([name, !!ok, detail]);

function browserPath() {
  const explicit = process.env.CHROME_PATH || process.env.CHROMIUM_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;
  const unix = ["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"];
  for (const candidate of unix) if (fs.existsSync(candidate)) return candidate;
  const roots = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const rel = [
    ["Google", "Chrome", "Application", "chrome.exe"],
    ["Microsoft", "Edge", "Application", "msedge.exe"]
  ];
  for (const root of roots) for (const parts of rel) {
    const candidate = path.join(root, ...parts);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function staticServer() {
  const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".woff2":"font/woff2"};
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://local").pathname);
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = path.resolve(DIR, relative);
    if (!file.startsWith(path.resolve(DIR) + path.sep) && file !== path.join(path.resolve(DIR), "index.html")) {
      res.writeHead(403).end("Forbidden"); return;
    }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404).end("Not found"); return; }
      res.writeHead(200, {"Content-Type": mime[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control":"no-store"});
      res.end(body);
    });
  });
}

class Cdp {
  constructor(url) { this.url=url; this.id=0; this.pending=new Map(); this.events=new Map(); }
  async open() {
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => { this.ws.onopen=resolve; this.ws.onerror=reject; });
    this.ws.onmessage = event => {
      const msg=JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const {resolve,reject}=this.pending.get(msg.id); this.pending.delete(msg.id);
        msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result || {});
      } else if (msg.method) (this.events.get(msg.method)||[]).forEach(fn=>fn(msg.params||{}));
    };
  }
  on(name, fn) { const list=this.events.get(name)||[]; list.push(fn); this.events.set(name,list); }
  send(method, params={}) {
    const id=++this.id;
    return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.ws.send(JSON.stringify({id,method,params}));});
  }
  close() { if (this.ws) this.ws.close(); }
}

async function waitForFile(file, timeout=12000) {
  const started=Date.now();
  while (Date.now()-started<timeout) { if (fs.existsSync(file)) return; await delay(100); }
  throw new Error("Browser debugging endpoint did not start");
}

async function waitForJson(url, timeout=12000) {
  const started=Date.now(); let last;
  while (Date.now()-started<timeout) {
    try { const response=await fetch(url); if(response.ok) return response.json(); }
    catch (err) { last=err; }
    await delay(100);
  }
  throw last || new Error("Browser debugging endpoint was not reachable");
}

for(const name of ["radarreliabilitytest.js","radarrealtest.js","radaroutcomestest.js"]){
  const r=require("node:child_process").spawnSync(process.execPath,[name],{encoding:"utf8"});
  if(r.status!==0)throw Error(name+" failed "+r.stderr.slice(-500)+r.stdout.slice(-600));
  console.log("EXTRA PASSED "+name);
}
async function main() {
  const executable=browserPath();
  if (!executable) throw new Error("Chrome or Edge was not found");
  const server=staticServer();
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const port=server.address().port, url=`http://127.0.0.1:${port}/`;
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),"profitnode-browser-"));
  const browser=spawn(executable,["--headless=new","--no-sandbox","--disable-gpu","--disable-gpu-sandbox","--disable-software-rasterizer","--no-first-run","--no-default-browser-check","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"],{stdio:["ignore","ignore","pipe"],windowsHide:true});
  let browserError=""; browser.stderr.on("data",b=>{browserError=(browserError+b.toString()).slice(-3000);});
  let cdp;
  try {
    const active=path.join(profile,"DevToolsActivePort"); try { await waitForFile(active,45000); } catch(e) { throw new Error(e.message+" ("+executable+", exit "+browser.exitCode+"): "+browserError); }
    const debugPort=fs.readFileSync(active,"utf8").split(/\r?\n/)[0];
    const targets=await waitForJson(`http://127.0.0.1:${debugPort}/json/list`);
    const target=targets.find(t=>t.type==="page"); if (!target) throw new Error("No browser page target");
    cdp=new Cdp(target.webSocketDebuggerUrl); await cdp.open();
    cdp.on("Runtime.exceptionThrown",e=>errors.push("EXCEPTION: "+(e.exceptionDetails&&e.exceptionDetails.text||"unknown")));
    cdp.on("Runtime.consoleAPICalled",e=>{if(["error","warning"].includes(e.type))errors.push(e.type.toUpperCase()+": "+e.args.map(a=>a.value||a.description||"").join(" "));});
    cdp.on("Log.entryAdded",e=>{if(e.entry&&["error","warning"].includes(e.entry.level)){const msg=e.entry.level.toUpperCase()+": "+e.entry.text+" "+(e.entry.url||"");if(!(msg.includes("ERR_NETWORK_ACCESS_DENIED")&&msg.includes("fonts.googleapis.com")))errors.push(msg.trim());}});
    await Promise.all([cdp.send("Page.enable"),cdp.send("Runtime.enable"),cdp.send("Log.enable")]);
    let loaded; const loadedPromise=()=>new Promise(resolve=>{loaded=resolve;cdp.on("Page.loadEventFired",resolve);});
    let wait=loadedPromise(); await cdp.send("Page.navigate",{url}); await wait; await delay(1600);
    const evaluate=async expression=>(await cdp.send("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true})).result.value;
    await evaluate(`loadHardwareCatalog().then(()=>{render();return HardwareCatalog.status})`);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const shell=await evaluate(`({brand:document.title==='PROFITNODE'&&!!document.querySelector('[aria-label="PROFITNODE"]'),routes:new Set(Array.from(document.querySelectorAll('[data-route]'),e=>e.dataset.route)).size,legacy:!!document.querySelector('.brand-shop:not([data-pn-sidebar-cleanup="hidden"])'),schema:Store.load().meta.schemaVersion})`);
    check("app loads its complete visible navigation in a real browser",shell.brand&&shell.routes===17,JSON.stringify(shell));
    check("sidebar cleanup runs in the real DOM",!shell.legacy);
    const hallNav=await evaluate(`(()=>{const item=document.querySelector('[data-route="hall"]'),nav=document.querySelector(".mainnav"),rect=item&&item.getBoundingClientRect();return{label:item&&item.textContent.trim(),position:Array.from(nav.querySelectorAll('.navlink')).indexOf(item),top:rect&&rect.top,viewport:window.innerHeight,icon:item&&item.querySelector("img")?.getAttribute("src"),gold:item&&getComputedStyle(item).color}})()`);
    check("HALL OF LEGENDS is the second visible sidebar item with its own trophy icon",hallNav.label==="HALL OF LEGENDS"&&hallNav.position===1&&hallNav.top>0&&hallNav.top<hallNav.viewport*.48&&hallNav.icon==="assets/nav/hall-of-legends.svg"&&hallNav.gold!=="rgb(197, 203, 210)",JSON.stringify(hallNav));
    const hall=await evaluate(`(()=>{state.route='hall';render();const cards=document.querySelectorAll('.pn-hall-card').length,hero=document.querySelector('.pn-hall-hero')?.textContent||'',level=document.querySelector('.pn-hall-level')?.textContent||'',hasChronicle=(document.querySelector('#page-mount')?.textContent||'').includes('THE CHRONICLE'),catalog=PN_HALL.evaluate(Store.load(),convert);const data={sales:[{id:'historical-rig',saleType:'RIG',saleState:'COMPLETED',disposition:'SALE',currency:'EUR',buyerPrice:350,originalInvestment:250,additionalCosts:0,saleDate:'2026-10-20'}],inventory:[],projects:[],repairs:[]};const history=PN_HALL.evaluate(data,convert),rank=PN_HALL.level(history.xp);state.route='dashboard';render();return{cards,hero,level,hasChronicle,catalog:catalog.achievements.length,historicalXP:history.xp,historicalPrestige:history.prestige,historicalLevel:rank.level,unlockDate:history.achievements.find(a=>a.id==='rig-1').unlockedAt}})()`);
    check("Hall of Legends keeps 90 milestones behind a compact campaign and evidence-backed founder progression",hall.cards>0&&hall.cards<=10&&hall.catalog===90&&hall.hero.includes('HALL OF LEGENDS')&&hall.hero.includes('PRESTIGE')&&hall.level.includes('LEVEL')&&hall.hasChronicle&&hall.historicalXP>0&&hall.historicalPrestige>=0&&hall.historicalLevel>1&&hall.unlockDate==='2026-10-20',JSON.stringify(hall));
    const hallLIM=await evaluate(`(()=>{state.route="hall";render();const root=document.querySelector(".pn-legends-v2"),hero=root?.querySelector(".hl-hero"),bg=hero&&getComputedStyle(hero,"::before").backgroundImage;return{present:!!root,cardCount:root?.querySelectorAll(".pn-hall-card").length,stats:root?.querySelectorAll(".hl-stat").length,next:root?.querySelectorAll(".hl-next [data-hol-detail]").length,filters:root?.querySelectorAll("[data-hol-category]").length,art:bg&&bg.includes("hall_legacy_fortress.svg"),campaign:root?.querySelector('[data-hol-view="campaign"]')?.classList.contains('selected')}})()`);
    check("Hall LIM shows artwork, four premium stats, next targets and a compact default campaign",hallLIM.present&&hallLIM.cardCount>0&&hallLIM.cardCount<=10&&hallLIM.stats===4&&hallLIM.next===3&&hallLIM.filters===10&&hallLIM.art&&hallLIM.campaign,JSON.stringify(hallLIM));
    await evaluate(`(()=>{const gate=document.getElementById('pn-cloud-gate');if(gate)gate.style.display='none'})()`);
    const hallShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-hall-1920.png"),Buffer.from(hallShot.data,"base64"));
    await evaluate(`(()=>{const gate=document.getElementById('pn-cloud-gate');if(gate)gate.style.display=''})()`);
    const hallFilter=await evaluate(`(()=>{document.querySelector('[data-hol-view="collection"]').click();const chainTotal=document.querySelectorAll('.hl-chain-card').length,specialTotal=document.querySelectorAll('.hl-grid.specials .pn-hall-card').length;document.querySelector('[data-hol-category="RIG FLIPPING"]').click();const category=document.querySelectorAll('.hl-chain-card').length;document.querySelector('[data-hol-status="unlocked"]').click();const subset=document.querySelectorAll('.hl-chain-card').length;document.querySelector('[data-hol-status="all"]').click();document.querySelector('[data-hol-category="ALL"]').click();document.querySelector('[data-hol-sort="tier"]').click();return{chainTotal,specialTotal,category,subset,restored:document.querySelectorAll('.hl-chain-card').length,tier:document.querySelector('[data-hol-sort="tier"]').classList.contains('selected')}})()`);
    check("Hall collection consolidates 90 milestones into 17 chains plus specials with working filters and sorting",hallFilter.chainTotal===17&&hallFilter.specialTotal===5&&hallFilter.category===3&&hallFilter.subset<=3&&hallFilter.restored===17&&hallFilter.tier,JSON.stringify(hallFilter));
    const hallModal=await evaluate(`(()=>{document.querySelector('[data-hol-view="campaign"]').click();const card=document.querySelector(".pn-legends-v2 [data-hol-detail]");card.click();const overlay=document.querySelector("[data-hol-overlay]"),shown=!!overlay&&!overlay.hidden&&!!overlay.querySelector('[role="dialog"]');document.querySelector("[data-hol-close]").click();const closed=overlay.hidden;document.querySelector('[data-hol-view="collection"]').click();document.querySelector('[data-hol-chain]').click();const chainStages=document.querySelectorAll('.hl-stage-list [data-hol-detail]').length;document.querySelector("[data-hol-close]").click();document.querySelector("[data-hol-founder]").click();const founder=!!document.querySelector(".hl-dialog h3")?.textContent.includes("Founder");document.querySelector("[data-hol-close]").click();state.route="dashboard";render();return{shown,closed,chainStages,founder}})()`);
    check("Hall trophy, five-stage chain and founder dialogs open, show details, and close",hallModal.shown&&hallModal.closed&&hallModal.chainStages===5&&hallModal.founder,JSON.stringify(hallModal));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    const hallMobile=await evaluate(`(()=>{state.route="hall";PN_HALL.visualV2.ui.view='campaign';render();const grid=document.querySelector(".pn-legends-v2 .hl-grid"),stats=document.querySelector(".pn-legends-v2 .hl-stats"),cards=[...grid.children],a=cards[0].getBoundingClientRect(),b=cards[1]&&cards[1].getBoundingClientRect();return{viewport:window.innerWidth,gridColumns:getComputedStyle(grid).gridTemplateColumns,statColumns:getComputedStyle(stats).gridTemplateColumns,cardWidth:a.width,sameRow:b?Math.abs(a.top-b.top)<1:false,cardCount:cards.length,bodyScroll:document.body.scrollWidth}})()`);
    check("Hall LIM uses a readable single-card campaign on mobile",hallMobile.viewport<=420&&hallMobile.cardCount>0&&hallMobile.cardCount<=10&&!hallMobile.sameRow&&hallMobile.cardWidth>=250&&hallMobile.bodyScroll<=hallMobile.viewport+16,JSON.stringify(hallMobile));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`state.route="dashboard";render()`);
    check("browser storage initializes on the current schema",shell.schema===7);
    const financialFixture=await evaluate(`(()=>{const prior=localStorage.getItem(STORAGE_KEY),fixture={meta:{seeded:true,displayCurrency:'RSD',schemaVersion:4,giftLifecycleV5RepairedAt:'2026-09-30T00:00:00.000Z'},projects:[],inventory:[{id:'browser-sold',category:'GPU',manufacturer:'Browser',model:'Sold GPU',purchaseDate:'2026-09-01',purchasePrice:10000,currency:'RSD',estimatedMarketValue:12000,source:'OTHER',condition:'WORKING',status:'SOLD'}],deals:[],sales:[{id:'browser-sale',inventoryItemId:'browser-sold',itemName:'Browser Sold GPU',saleDate:'2026-09-20',buyerPrice:40000,originalInvestment:10000,additionalCosts:0,currency:'RSD',saleType:'COMPONENT',saleState:'COMPLETED'}],timeline:[],plans:[],repairs:[],rigs:[],roadTo:[{id:'browser-road',name:'Browser Goal',target:100000,balance:20000,currency:'RSD',status:'ACTIVE',history:[]}],myRig:null,mail:[],treasury:{settings:{baseCurrency:'EUR',usdToEur:.92,rsdToEur:.00851,fortressFloor:500},balances:[{id:'browser-cash',sourceKey:'CASH_RSD',label:'Cash (RSD)',amount:50000,currency:'RSD',include:true}],obligations:[],pendingAssets:[],incomes:[],snapshots:[],flows:[]}};Store.replaceAll(fixture);state.route='dashboard';render();const stats=dashboardStats('RSD'),visible=(document.querySelector('.pn-profit-value')||{}).textContent||'',road=Store.all('roadTo')[0]&&Store.all('roadTo')[0].balance,treasury=Store.load().treasury.balances[0]&&Store.load().treasury.balances[0].amount;if(prior===null)localStorage.removeItem(STORAGE_KEY);else localStorage.setItem(STORAGE_KEY,prior);Store._data=null;Store._sourceKey=null;state.route='dashboard';render();return{profit:stats.realizedProfit,revenue:stats.totalRevenue,visible,road,treasury}})()`);
    check("known populated browser fixture renders non-zero dashboard finance",financialFixture.profit===30000&&financialFixture.revenue===40000&&financialFixture.road===20000&&financialFixture.treasury===50000&&financialFixture.visible.includes('30.000'),JSON.stringify(financialFixture));
    const sidebarVisual=await evaluate(`(()=>{
      const nav=document.querySelector('.mainnav'),rows=[...nav.querySelectorAll('.navlink')];
      const css=el=>getComputedStyle(el),rect=el=>el.getBoundingClientRect();
      const active=nav.querySelector('[aria-current="page"]'),rig=nav.querySelector('[data-route="rigbuild"]');
      return {
        groups:[...nav.querySelectorAll('.pn-nav-heading')].map(x=>x.textContent).join('|'),
        keys:rows.map(x=>x.dataset.route).join('|'),width:rect(nav.closest('.sidebar')).width,
        fits:nav.scrollHeight<=nav.clientHeight+1&&rows.every(x=>rect(x).height===44&&x.scrollWidth<=x.clientWidth+1),
        icons:rows.every(x=>{const s=x.querySelector('.pn-nav-symbol'),img=s?.querySelector('img');return img?.naturalWidth>0&&rect(s).width===20&&rect(s).right<rect(x.querySelector('.pn-nav-label')).left}),
        faces:new Set(rows.map(x=>css(x).getPropertyValue('--ink').trim())).size,
        active:active?.dataset.route,glow:css(active).boxShadow!=='none'&&css(active).backgroundImage.includes('gradient'),
        dot: getComputedStyle(active,'::after').width,rail:css(active).borderLeftWidth,
        rig:rig.innerText.trim(),label:css(rig).fontFamily,
        highlight:rows.filter(x=>css(x).borderLeftColor!=='rgba(0, 0, 0, 0)').length
      };
    })()`);
    check("all 17 routes retain their order and fit at 1080p in five named groups",sidebarVisual.width===216&&sidebarVisual.fits&&sidebarVisual.groups==='Headquarters|Operations|Workshop|Records|Tools'&&sidebarVisual.keys==='dashboard|hall|treasury|rigbuild|radar|quests|goodwill|myrig|projects|inventory|genesis|roadto|sales|mail|history|roulette|backup',JSON.stringify(sidebarVisual));
    check("distinct 20px left icons and a real condensed BLOODWORKS label",sidebarVisual.icons&&sidebarVisual.faces===17&&sidebarVisual.rig==='BLOODWORKS'&&sidebarVisual.label.includes('Oswald'),JSON.stringify(sidebarVisual));
    check("only the active destination receives a lit rail, dot and gradient",sidebarVisual.active==='dashboard'&&sidebarVisual.glow&&sidebarVisual.highlight===1&&sidebarVisual.dot==='5px'&&sidebarVisual.rail==='3px',JSON.stringify(sidebarVisual));
    const counts=await evaluate(`(()=>{
      const snapshot=Store._data, tracks=PN_RADAR_UI.tracks,fixture={...Store.load(),
        projects:[{status:'PLANNING'},{status:'SOLD'}],
        inventory:['a','b','c','d'].map(id=>({id,status:'IN_STORAGE',assignedProjectId:id==='b'?'p':null})),
        myRig:{slots:{GPU:{vaultId:'c'}}},rigs:[],sales:[{inventoryItemId:'d',saleState:'COMPLETED'}],
        quests:[{status:'ACTIVE'},{status:'COMPLETED'}],
        mail:[{status:'sent'},{status:'delivered'}]};
      try {
        Store._data=fixture;
        PN_RADAR_UI.tracks={a:{isNew:true},b:{isNew:false}};
        const box=document.createElement('div');box.innerHTML=pnNavigationHtml('projects');
        const badge=k=>box.querySelector('[data-route="'+k+'"] .pn-nav-badge')?.textContent;
        const values=['mail','projects','inventory','quests','radar'].map(badge);
        const mail=box.querySelector('[data-route="mail"]').title;
        PN_RADAR_UI.tracks={};pnRefreshRadarNav();
        const cleared=!document.querySelector('[data-route="radar"] .pn-nav-badge').textContent;
        return {values,mail,cleared};
      } finally { Store._data=snapshot; PN_RADAR_UI.tracks=tracks; pnRefreshRadarNav(); }
    })()`);
    check("counts use new ads, open work, free stock and active shipments only",counts?.values.join()==='1,1,1,1,1'&&counts.mail.includes('active shipment')&&counts.cleared,JSON.stringify(counts));
    const specialRails={},specialRailExpected={rigbuild:'rgb(255, 35, 73)',mail:'rgb(255, 119, 140)',roulette:'rgb(195, 145, 228)',backup:'rgb(148, 161, 181)'};
    for(const key of Object.keys(specialRailExpected)){await evaluate(`document.querySelector('[data-route="${key}"]').click()`);specialRails[key]=await evaluate(`(()=>{const s=getComputedStyle(document.querySelector('[data-route="${key}"]'));return{rail:s.borderLeftColor,background:s.backgroundImage,shadow:s.boxShadow}})()`)}
    check("sidebar special tabs retain their accent rails in active state",Object.keys(specialRailExpected).every(key=>specialRails[key].rail===specialRailExpected[key]&&specialRails[key].background.includes('gradient')&&specialRails[key].shadow!=='none'),JSON.stringify(specialRails));
    await evaluate(`document.querySelector('[data-route="dashboard"]').click()`);
    await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
    const domRoot=(await cdp.send("DOM.getDocument")).root.nodeId;
    const hoverNode=(await cdp.send("DOM.querySelector",{nodeId:domRoot,selector:'.mainnav [data-route="inventory"]'})).nodeId;
    await cdp.send("CSS.forcePseudoState",{nodeId:hoverNode,forcedPseudoClasses:["hover"]});
    await delay(300);
    const hover=await evaluate(`(()=>{const s=getComputedStyle(document.querySelector('.mainnav [data-route="inventory"]'));return {color:s.color,rail:s.borderLeftColor,transform:s.transform,transition:s.transitionDuration,padding:s.paddingLeft}})()`);
    check("hover brightens the rail without shifting the row",hover.color==='rgb(255, 255, 255)'&&hover.rail!=='rgba(0, 0, 0, 0)'&&hover.transform==='none'&&hover.transition.includes('0.16s')&&hover.padding==='17px',JSON.stringify(hover));
    await cdp.send("CSS.forcePseudoState",{nodeId:hoverNode,forcedPseudoClasses:[]});
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
    await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    const laptopNav=await evaluate(`(()=>{
      const nav=document.querySelector('.mainnav');
      const row=nav.querySelector('[data-route="inventory"]');
      const badge=document.createElement('span');
      badge.className='pn-nav-badge';badge.textContent='99+';row.appendChild(badge);
      const fits=nav.scrollHeight<=nav.clientHeight+1&&row.scrollWidth<=row.clientWidth+1;
      const still=getComputedStyle(row).transitionDuration==='0s'&&getComputedStyle(row.querySelector('.pn-nav-symbol')).animationName==='none';
      badge.remove();
      return {fits,still,visible:nav.clientHeight,required:nav.scrollHeight};
    })()`);
    check("laptop sidebar fits all rows and a capped badge with reduced motion",laptopNav.fits&&laptopNav.still,JSON.stringify(laptopNav));
    await cdp.send("Emulation.setEmulatedMedia",{features:[]});
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1366,height:768,deviceScaleFactor:1,mobile:false});
    const shortNav=await evaluate(`(()=>{
      document.querySelector('.mainnav [data-route="backup"]').click();
      const first=document.querySelector('.mainnav'),top=first.scrollTop;
      render();
      const nav=document.querySelector('.mainnav'),last=nav.querySelector('[aria-current="page"]');
      const reachable=last.dataset.route==='backup'&&last.getBoundingClientRect().bottom<=nav.getBoundingClientRect().bottom+1;
      const retained=top>0&&Math.abs(nav.scrollTop-top)<2;
      nav.querySelector('[data-route="dashboard"]').click();
      return {reachable,retained};
    })()`);
    check("on shorter screens the sidebar keeps the last route in view through redraws",shortNav.reachable&&shortNav.retained,JSON.stringify(shortNav));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const dense=await evaluate(`(()=>{
      const toggle=document.querySelector('[data-nav-density]');toggle.focus();toggle.click();
      const focus=document.activeElement===toggle;
      document.querySelector('.mainnav [data-route="history"]').click();
      const side=document.querySelector('.sidebar');
      return {focus,width:side.offsetWidth,selected:side.querySelector('[aria-current="page"]').dataset.route,
        accessible:[...side.querySelectorAll('.navlink')].every(el=>el.title&&el.getAttribute('aria-label')&&getComputedStyle(el.querySelector('.pn-nav-label')).display==='none'),
        currency:side.querySelectorAll('[data-set-currency]').length,expanded:side.querySelector('[data-nav-density]').getAttribute('aria-expanded')};
    })()`);
    check("compact mode survives navigation with named icons, focus and both currencies",dense.focus&&dense.width===66&&dense.accessible&&dense.expanded==='false'&&dense.selected==='history'&&dense.currency===2,JSON.stringify(dense));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:390,height:760,deviceScaleFactor:1,mobile:true});
    const drawer=await evaluate(`(()=>{
      const menu=()=>document.querySelector('[data-menu-toggle]');
      const open=()=>document.querySelector('.sidebar.open');
      menu().click();
      const named=open()&&getComputedStyle(open().querySelector('.pn-nav-label')).display!=='none';
      const box=open()?.querySelector('.mainnav').getBoundingClientRect(),selected=open()?.querySelector('[aria-current]').getBoundingClientRect();
      const visible=selected&&selected.bottom<=box.bottom+1;
      open()?.querySelector('[data-route="dashboard"]').click();const routed=!open()&&state.route==='dashboard';
      menu().click();const again=!!open();
      const first=open()?.querySelector('[data-nav-close]'),last=open()?.querySelector('.curr-btn:last-child');
      last?.focus();
      last?.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',bubbles:true,cancelable:true}));
      const wrapped=document.activeElement===first;
      first?.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
      const escaped=!open()&&menu()===document.activeElement;
      menu().click();open()?.querySelector('[data-nav-close]').click();
      return {named,visible,routed,again,wrapped,escaped,closed:!open()&&menu()===document.activeElement};
    })()`);
    check("mobile drawer keeps full labels, follows selection and reopens after routing",drawer&&Object.values(drawer).every(Boolean),JSON.stringify(drawer));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`document.querySelector('[data-nav-density]').click()`);

    const desktop=await evaluate(`({overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,content:getComputedStyle(document.querySelector('.content')).overflowY})`);
    check("1920x1080 shell has no document-level horizontal clipping",!desktop.overflow);
    check("desktop keeps the intended internal scroll layer",desktop.content==="auto"||desktop.content==="scroll");
    const command=await evaluate(`(()=>{const hero=document.querySelector('.pn-command-hero-finance'),matrix=document.querySelector('.pn-financial-matrix'),priority=document.querySelector('.pn-command-priority'),content=document.querySelector('.content');return {title:document.querySelector('h1')&&document.querySelector('h1').textContent,roadBanner:!!document.querySelector('.pn-roadto-feat'),contentFirst:content&&content.firstElementChild&&content.firstElementChild.className,priority:!!priority,telemetry:document.querySelectorAll('.pn-command-telemetry>div').length,kpis:document.querySelectorAll('.pn-financial-matrix .pn-terminal-kpi').length,major:document.querySelectorAll('.pn-terminal-kpi.is-major').length,cols:getComputedStyle(matrix).gridTemplateColumns.split(' ').length,heroHeight:Math.round(hero.getBoundingClientRect().height),panelTiers:['primary','operational','utility'].every(t=>!!document.querySelector('.pn-command-panel-'+t))}})()`);
    check("COMMAND starts with the welcome heading and no ROAD TO banner gap",/^welcome back, commander$/i.test(command.title||'')&&!command.roadBanner&&String(command.contentFirst).includes('pn-command-telemetry'),JSON.stringify(command));
    check("COMMAND renders one operational priority and five telemetry channels",command.priority&&command.telemetry===5,JSON.stringify(command));
    check("COMMAND uses a compact five-metric financial matrix at 1920px",command.kpis===5&&command.major===2&&command.cols===6&&command.heroHeight<260,JSON.stringify(command));
    check("COMMAND exposes three levels of panel hierarchy",command.panelTiers);
    const commandDepth=await evaluate(`(()=>{const read=(el,pseudo)=>{const s=getComputedStyle(el,pseudo);return{background:s.backgroundColor,image:s.backgroundImage,border:s.borderTopColor,borderBottom:s.borderBottomColor,shadow:s.boxShadow,opacity:s.opacity,filter:s.filter}},content=document.querySelector('.pn-command-content'),panel=document.querySelector('.pn-command-panel'),kpi=document.querySelector('.pn-terminal-kpi:not(.is-major)'),head=panel.querySelector('.panel-head'),profit=document.querySelector('.pn-profit-core'),value=document.querySelector('.pn-profit-value.pos'),priority=document.querySelector('.pn-command-priority');return{main:read(document.querySelector('.main')),background:read(content,'::before'),panel:read(panel),panelEdge:read(panel,'::before'),kpi:read(kpi),head:read(head),profit:read(profit),ambient:value?read(value,'::before'):null,priority:read(priority)}})()`);
    check("COMMAND depth level 0 lowers the artwork and grid behind content",commandDepth.main.background==='rgba(8, 6, 11, 0.18)'&&Math.abs(parseFloat(commandDepth.background.opacity)-.08)<.001,JSON.stringify(commandDepth));
    check("COMMAND depth level 1 mounts quiet solid cards on the workspace ground",commandDepth.panel.background==='rgb(24, 19, 32)'&&commandDepth.kpi.background==='rgb(24, 19, 32)'&&commandDepth.panel.border==='rgba(255, 255, 255, 0.075)'&&commandDepth.panel.shadow==='none'&&commandDepth.kpi.shadow==='none',JSON.stringify(commandDepth));
    check("COMMAND panel headers are plain strips separated by a hairline",commandDepth.head.background==='rgba(0, 0, 0, 0)'&&commandDepth.head.borderBottom==='rgba(255, 255, 255, 0.075)',JSON.stringify(commandDepth));
    const commandType=await evaluate(`(()=>{const v=document.querySelector('.pn-profit-value'),k=document.querySelector('.pn-terminal-kpi b'),c=document.querySelector('.pn-command-content'),h=document.querySelector('.topbar h1');return{figure:parseFloat(getComputedStyle(v).fontSize),kpi:parseFloat(getComputedStyle(k).fontSize),font:getComputedStyle(v).fontFamily,bg:getComputedStyle(c).backgroundColor,glow:getComputedStyle(v).textShadow,pri:getComputedStyle(document.querySelector('.pn-command-priority')).backgroundColor,glitch:getComputedStyle(document.querySelector('.pn-battle-controls'),'::before').display,anim:getComputedStyle(document.querySelector('.pn-battle-controls')).animationName}})()`);
    check("COMMAND REALIZED PROFIT stays the dominant figure; sans type on a solid ground with no glow or glitch",commandType.figure>=36&&commandType.figure>commandType.kpi*1.6&&/IBM Plex Sans/.test(commandType.font)&&commandType.bg==='rgb(16, 12, 22)'&&commandType.glow==='none'&&commandType.glitch==='none'&&commandType.anim==='none',JSON.stringify(commandType));
        const freshness=await evaluate(`(()=>{Store.setMeta({displayCurrency:Store.load().meta.displayCurrency});render();const el=document.querySelector('[data-pn-command-updated]');return {present:!!el,fresh:el&&el.classList.contains('is-fresh'),label:el&&el.textContent,stamp:localStorage.getItem('profitnode_last_updated_v1')}})()`);
    check("COMMAND reports and pulses on a saved data change",freshness.present&&freshness.fresh&&/last updated/i.test(freshness.label||'')&&/^\d{4}-\d{2}-\d{2}T/.test(freshness.stamp||''),JSON.stringify(freshness));
    const face=await evaluate(`(()=>{
      const hero=document.querySelector(".pn-profit-core"),tracker=document.querySelector(".q-cmd-daily");
      return {scene:getComputedStyle(hero).backgroundImage.includes("crimson-orbit.svg"),art:document.querySelectorAll(".pf-launch .cmd-art").length,
        axes:document.querySelectorAll("#profit-chart .cmd-axis").length,tracker:!tracker||!!tracker.closest(".topbar"),
        sequence:!!document.querySelector(".pn-command-hero + .pn-command-priority + .pf-launch")};
    })()`);
    check("COMMAND leads with profit, keeps priority and all three illustrated Workshop controls",face.scene&&face.art===3&&face.tracker&&face.sequence&&face.axes>0,JSON.stringify(face));
    await evaluate(`(()=>{
      window.__cmd={data:Store.load(),save:Store.persist};Store.persist=()=>true;
      const sales=[23450,17450,-3400,11450,22000,20800,13500].map((p,i)=>({
        id:'sale'+i,saleType:'RIG',saleState:'COMPLETED',itemName:'Build '+i,originalInvestment:26500,buyerPrice:26500+p,currency:'RSD',saleDate:new Date(Date.now()-(77-11*i)*86400000).toISOString().slice(0,10)
      }));
      const inventory=Array.from({length:12},(_,i)=>({id:"i"+i,category:"GPU",manufacturer:"Sapphire",model:i%2?"RX 580":"RX 570",status:i<2?"REPAIR":"IN_STORAGE",purchasePrice:4920,estimatedMarketValue:3175,currency:"RSD",condition:i<2?"FAULTY":"WORKING",purchaseDate:sales[0].saleDate}));
      Store._data={...JSON.parse(JSON.stringify(Store.load())),sales,inventory,quests:[{id:"q-demo",status:"ACTIVE",daily:true,category:"DAILY",dailyDay:todayISO(),title:"Review orders"}]};
      render();
    })()`);
    const cmdDemo=await evaluate(`(()=>{
      const chart=document.getElementById("profit-chart"),svg=chart.querySelector("svg"),rect=svg.getBoundingClientRect();
      const line=chart.querySelector("#pc-crosshair"),points=JSON.parse(chart.dataset.points);
      const cursor=points[2];
      svg.dispatchEvent(new MouseEvent("mousemove",{clientX:rect.left+rect.width*cursor.x/640,clientY:rect.top+rect.height/2}));
      const hover=Math.abs(Number(line.getAttribute("x1"))-cursor.x)<1&&chart.querySelector(".chart-tip")?.textContent.includes(money(cursor.value,displayCurrency()));
      svg.dispatchEvent(new MouseEvent("mouseleave"));
      const number=document.querySelector(".pn-profit-value").textContent.trim();
      const series=buildProfitSeries();
      return {daily:!!document.querySelector(".topbar .q-cmd-daily[data-q-cmd-open]"),hover,
        match:number===money(dashboardStats(displayCurrency()).realizedProfit,displayCurrency())&&series.length===points.length&&series.every((p,i)=>p.value===points[i].value),
        loss:series.some((p,i)=>i>0&&p.value<series[i-1].value)};
    })()`);
    check("COMMAND keeps the quest link, profit series, negative step and hover values on a populated dashboard",cmdDemo?.daily&&cmdDemo.match&&cmdDemo.loss&&cmdDemo.hover,JSON.stringify(cmdDemo));
    await evaluate(`(()=>{Store._data=__cmd.data;Store.persist=__cmd.save;delete window.__cmd;render()})()`);
    const genesis=await evaluate(`(()=>{
      const api=PN_GENESIS,d=api.data,by=(k,n)=>catalogFind(k,n);
      const cpu=by("CPU","AMD Ryzen 7 5800X3D"),mb=by("MOBO","ASUS PRIME A320M-K"),early=by("CPU","AMD A12-9800");
      const am=HardwareCatalog.cpus.filter(i=>i.platform==="AM4"),boards=HardwareCatalog.boards.filter(i=>i.socket==="AM4");
      const r=newRigDraft("BIOS CHECK");
      for(const [k,label] of [["CPU","AMD Ryzen 7 5800X3D"],["MOBO","ASUS PRIME A320M-K"]])r.slots[k]={kind:"PLANNED",catalogType:k,label};
      const match=api.evaluateRig(r,rigSlotResolved(r.slots.CPU,"CPU"),rigSlotResolved(r.slots.MOBO,"MOBO"));
      r.genesisBios={stamp:match.stamp,version:"5861"};
      const missing=buildCheckModel(r).findings.some(x=>x.id==="CPU_BIOS"&&x.status==="FAIL");
      r.slots.MOBO.label="ASUS PRIME A520M-K";
      return {cpus:am.length,boards:boards.length,exact:!!d&&api.exact("CPU","Ryzen 5 5600GT")?.platform==="AM4",
        hold:!!early&&catalogPerformance("CPU",early)===null&&catalogPerformance("MOBO",by("MOBO","MSI B450M-A PRO MAX"))===null&&by("MOBO","MSI B450M-A PRO MAX")?.genesisOnly,
        pro:detectCpuSocket("RYZEN 5 PRO 4650G")==="AM4"&&detectMoboSocket("ASUS PRIME A520M-K")==="AM4"&&detectMoboSocket("ROG CROSSHAIR VIII HERO")==="AM4",
        graphics:cpuLikelyHasIGPU("RYZEN 5 5600GT")&&cpuLikelyHasIGPU("RYZEN 7 PRO 5750GE")&&!cpuLikelyHasIGPU("RYZEN 5 5600X")&&!cpuLikelyHasIGPU("ATHLON X4 950"),
        firmware:match.min==="5862"&&missing&&api.bios(cpu,mb,"5862").status==="PASS"&&api.bios(early,mb,"5862").status==="FAIL"&&api.bios(cpu,mb,"beta").status==="UNVERIFIED"&&!buildCheckModel(r).findings.some(x=>x.id==="CPU_BIOS"&&x.status==="FAIL"),
        rated:am.filter(i=>catalogPerformance("CPU",i)!=null).length};
    })()`);
    check("GENESIS expands AM4 identities and preserves supported CPU scores",genesis?.cpus>=144&&genesis.boards>=600&&genesis.rated===111&&genesis.hold&&genesis.exact,JSON.stringify(genesis));
    check("GENESIS handles PRO, A520, Crosshair, GT, GE and Athlon X4",genesis?.pro&&genesis.graphics,JSON.stringify(genesis));
    check("GENESIS separates socket fit from BIOS minimums, removals and board changes",genesis?.firmware,JSON.stringify(genesis));
    const gUI=await evaluate(`(()=>{
      const desk=PN_GENESIS_DESK,rec=desk.records,orig=state.rigDraft,q=s=>document.querySelector(s);
      const ans={keys:Object.fromEntries(Object.keys(rec).map(k=>[k,rec[k].length]))};
      try{
        state.route="genesis";render();
        const input=q("#g-search");input.value="100-000000651";input.dispatchEvent(new Event("input",{bubbles:true}));
        ans.search=q(".g-line")?.textContent.includes("5800X3D");
        q("[data-g-action=pin]").click();q("[data-g-action=boards]").click();
        ans.boards=!!q(".g-grid article")&&!!q(".g-line .g-alert");
        q("[data-g-value=RAM]").click();q("[data-g-action=vault]").click();
        ans.vault=state.modal?.prefill?.category==="RAM"&&!!state.modal.prefill.model;state.modal=null;
        state.route="rigbuild";const r=state.rigDraft=newRigDraft("GENESIS");
        r.slots.CPU={kind:"PLANNED",catalogType:"CPU",label:"AMD Ryzen 7 5800X3D",cost:100};
        r.slots.MOBO={kind:"PLANNED",catalogType:"MOBO",label:"ASUS PRIME A320M-K",cost:200};render();
        q("[data-g-action=inspect]").click();q("#g-version").value="5862";q("[data-g-action=apply]").click();
        ans.draft=!!q("dialog.g-report[open]")&&r.genesisBios?.version==="5862"&&buildCheckModel(r).findings.some(x=>x.id==="CPU_BIOS"&&x.status==="PASS")&&rigDerived(r).totalCost===300;
        q("[data-g-action=close]").click();
        const a={ids:["same"],gaps:[],profit:200,total:1000,roi:20,days:10,dated:3,cash:0,notes:[],age:4};
        const b={...a,profit:100,total:200,roi:50,days:3,age:60};
        const best=goal=>PN_FLIP.pack([a,b],goal)[0];
        ans.strategies=best("profit")===a&&best("roi")===b&&best("speed")===b&&best("age")===b&&!PN_FLIP.pack([{...b,gaps:["GPU"],cash:50}],"stock").length;
      }catch(e){ans.error=e.stack?.slice(0,310)}
      finally{q("dialog.g-report[open]")?.close();state.modal=null;state.rigDraft=orig;state.route="dashboard";render()}
      return ans;
    })()`);
    check("GENESIS indexes all eight categories with physical models and RAM part numbers",gUI?.keys&&Object.keys(gUI.keys).length===8&&Object.values(gUI.keys).every(n=>n>0)&&gUI.keys.COOLER>=150&&gUI.keys.RAM>=1000&&gUI.keys.GPU>=1000&&gUI.keys.CASE>=365,JSON.stringify(gUI));
    check("GENESIS searches by OPN, compares, shows listed boards and prepares an unsaved Vault item",gUI?.search&&gUI.boards&&gUI.vault,JSON.stringify(gUI));
    check("Assembly report applies BIOS to the draft without changing cost",gUI?.draft,JSON.stringify(gUI));
    check("Foundry ranks conflicting plans by profit, ROI, dated turnover and stock age and excludes spending",gUI?.strategies,JSON.stringify(gUI));
    await evaluate("state.route='genesis';render()");
    for(const width of [1920,768,390]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
      const gSize=await evaluate(`(()=>{const el=document.querySelector(".g-desk"),r=el.getBoundingClientRect();return {width:r.width,clip:el.scrollWidth-el.clientWidth,edge:r.right-innerWidth,rows:el.querySelectorAll(".g-line").length}})()`);
      check("GENESIS registry fits at "+width,gSize.width>200&&gSize.clip<=2&&gSize.edge<=2&&gSize.rows>0,JSON.stringify(gSize));
    }
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate("state.route='dashboard';render()");
    const commandShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-command-1920.png"),Buffer.from(commandShot.data,"base64"));
    check("COMMAND renders a valid 1920x1080 frame",!!commandShot.data&&commandShot.data.length>10000);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1100,height:900,deviceScaleFactor:1,mobile:false});
    const commandResponsive=await evaluate(`(()=>{const hero=document.querySelector('.pn-command-hero-finance');return {overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,heroCols:getComputedStyle(hero).gridTemplateColumns.split(' ').length,priorityWidth:document.querySelector('.pn-command-priority').getBoundingClientRect().width}})()`);
    check("COMMAND stacks safely at 1100px without horizontal clipping",!commandResponsive.overflow&&commandResponsive.heroCols===1&&commandResponsive.priorityWidth>500,JSON.stringify(commandResponsive));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    const commandNarrow=await evaluate(`(()=>{const frame=document.querySelector('.pn-command-content').getBoundingClientRect(),hero=document.querySelector('.pn-command-hero-finance'),matrix=document.querySelector('.pn-financial-matrix'),profit=document.querySelector('.pn-profit-core'),value=document.querySelector('.pn-profit-value.pos'),priority=document.querySelector('.pn-command-priority'),panels=Array.from(document.querySelectorAll('.pn-command-panel')),heads=Array.from(document.querySelectorAll('.pn-command-panel .panel-head')),inside=el=>{const r=el.getBoundingClientRect();return r.left>=frame.left-1&&r.right<=frame.right+1},ambient=value&&getComputedStyle(value,'::before');return{overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,heroCols:getComputedStyle(hero).gridTemplateColumns.split(' ').length,matrixCols:getComputedStyle(matrix).gridTemplateColumns.split(' ').length,profitInside:inside(profit),priorityInside:inside(priority),panelsInside:panels.every(inside),headsInside:heads.every(inside),headersFit:heads.every(x=>x.scrollWidth<=x.clientWidth+1),ambientWidth:ambient?parseFloat(ambient.width):0,profitWidth:profit.getBoundingClientRect().width}})()`);
    check("COMMAND keeps a bounded single-column layout at 390px",!commandNarrow.overflow&&commandNarrow.heroCols===1&&commandNarrow.matrixCols===2&&commandNarrow.profitInside&&commandNarrow.priorityInside&&commandNarrow.panelsInside,JSON.stringify(commandNarrow));
    check("COMMAND headers stay inside narrow surfaces",commandNarrow.headsInside&&commandNarrow.headersFit,JSON.stringify(commandNarrow));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});

    await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await evaluate(`document.querySelector('[data-route="treasury"]').click();const t=pnTreasuryCoreDraft(Store.load().treasury),cash=t.balances.find(x=>x.sourceKey==='CASH_EUR');cash.amount=650;t.obligations=[];Store.load().treasury=t;Store.persist();render()`);await delay(250);for(let i=0;i<30&&!(await evaluate(`Array.from(document.querySelectorAll('[data-wc-source] img')).every(x=>x.complete&&x.naturalWidth>0)`));i++)await delay(100);
    const warChest=await evaluate(`(()=>{const content=document.querySelector('.pn-treasury'),sources=Array.from(document.querySelectorAll('[data-wc-source]')),icons=sources.map(x=>x.querySelector('img')),movement=document.querySelector('.pn-wc-movement-grid'),hero=document.querySelector('.pn-wc-hero'),segments=Array.from(document.querySelectorAll('.pn-wc-gauge-segment')),marker=document.querySelector('.pn-wc-gauge-floor span'),sourceLabel=document.querySelector('.pn-wc-source span');return{title:document.querySelector('h1').textContent,sources:sources.length,iconsLoaded:icons.every(x=>x.complete&&x.naturalWidth>0),currentHoard:/current hoard/i.test(document.body.textContent),fresh:/last recounted/i.test(document.body.textContent),planningFx:/planning fx/i.test(document.body.textContent),reserveTitle:document.querySelector('.pn-wc-sources .pn-wc-section-head').textContent.trim().toUpperCase(),movementCols:getComputedStyle(movement).gridTemplateColumns.split(' ').length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,ledgerRows:document.querySelectorAll('.pn-wc-ledger-row').length,ledgerEmpty:/no movements/i.test(document.body.textContent),ledgerFilters:document.querySelectorAll('[data-treasury-flow-filter]').length,runway:/runway/i.test(document.body.textContent),surplus:!!document.querySelector('.pn-wc-surplus-protocol'),markerSize:parseFloat(getComputedStyle(marker).fontSize),sourceLabelSize:parseFloat(getComputedStyle(sourceLabel).fontSize),band:hero&&hero.dataset.wcBand,segments:segments.map(x=>x.className)}})()`);
    check("WAR CHEST loads all five local source marks in a clean 1920px reserve row",String(warChest.title).toUpperCase()==='WAR CHEST'&&warChest.sources===5&&warChest.iconsLoaded&&!warChest.currentHoard&&warChest.movementCols===4&&!warChest.overflow,JSON.stringify(warChest));
    check("Fortress Reserve renders the BLOOD / YELLOW / GREEN scale and resolves €650 to YELLOW",warChest.band==='YELLOW'&&warChest.segments.length===3&&warChest.segments.some(x=>/blood/.test(x))&&warChest.segments.some(x=>/yellow/.test(x))&&warChest.segments.some(x=>/green/.test(x)),JSON.stringify(warChest));
    check("WAR CHEST keeps freshness visible and the ledger bounded to five rows",warChest.fresh&&warChest.ledgerRows<=5,JSON.stringify(warChest));
    check("WAR CHEST removes duplicate FX/source labels and hides inactive reserve intelligence",!warChest.planningFx&&warChest.reserveTitle==='RESERVES'&&!warChest.runway&&!warChest.surplus,JSON.stringify(warChest));
    check("WAR CHEST empty ledger collapses to NO MOVEMENTS without dead filters",warChest.ledgerEmpty&&warChest.ledgerFilters===0,JSON.stringify(warChest));
    check("WAR CHEST threshold and reserve labels meet the raised 10px text floor",warChest.markerSize>=10&&warChest.sourceLabelSize>=10,JSON.stringify(warChest));
    await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});await delay(80);
    const wcWorkspace=await evaluate(`(()=>{try{const root=document.querySelector('.content.pn-treasury'),cs=(el)=>getComputedStyle(el),q=(s)=>root.querySelector(s),hero=q('.pn-wc-hero'),track=q('.pn-wc-gauge-track'),floor=q('.pn-wc-gauge-floor'),target=q('.pn-wc-gauge-target'),tr=track.getBoundingClientRect(),tribute=q('.pn-monthly-tribute'),row=q('.pn-tribute-row'),sample=Array.from(root.querySelectorAll('h2,strong,span,small,b,button,label')).filter(e=>e.offsetParent!==null&&e.textContent.trim()),badFont=sample.filter(e=>!/IBM Plex Sans/.test(cs(e).fontFamily)).length,upper=sample.filter(e=>cs(e).textTransform==='uppercase').length,animated=Array.from(root.querySelectorAll('*')).filter(e=>!e.classList.contains('pn-wc-gauge-pulse-v6')&&cs(e).animationName!=='none').length,pulse=cs(q('.pn-wc-gauge-pulse-v6')),pulseRuns=pulse.animationName!=='none'&&pulse.display==='block'&&parseFloat(pulse.animationDuration)>0,h1=document.querySelector('.topbar h1');return{marker:root.hasAttribute('data-bw-wc'),heroBg:cs(hero).backgroundColor,heroShadow:cs(hero).boxShadow,heroBorder:cs(hero).borderTopColor,trackH:Math.round(tr.height),floorIn:floor.getBoundingClientRect().left>=tr.left&&floor.getBoundingClientRect().right<=tr.right,targetIn:target.getBoundingClientRect().left>tr.left&&target.getBoundingClientRect().right<=tr.right,tributeBg:tribute?cs(tribute).backgroundColor:'rgb(24, 19, 32)',rowCols:row?cs(row).gridTemplateColumns.split(' ').length:5,badFont,upper,animated,h1Case:cs(h1).textTransform,topbarBg:cs(document.querySelector('.topbar')).backgroundColor,pulseRuns,hooks:{recount:document.querySelectorAll('[data-treasury-new]').length,pay:root.querySelectorAll('[data-tribute-pay]').length,add:root.querySelectorAll('[data-tribute-add]').length,sources:root.querySelectorAll('[data-wc-source]').length},names:Array.from(root.querySelectorAll('.pn-tribute-name')).map(e=>e.textContent),recountLabel:document.querySelector('.topbar [data-treasury-new]').textContent.trim()}}catch(e){return{error:String(e&&e.message)}}})()`);
    check("WAR CHEST uses the calm workspace card style with no glow or caps text and the fortress bar's travelling light still running",wcWorkspace.marker&&wcWorkspace.heroBg==='rgb(24, 19, 32)'&&wcWorkspace.tributeBg==='rgb(24, 19, 32)'&&wcWorkspace.heroShadow==='none'&&wcWorkspace.heroBorder==='rgba(255, 255, 255, 0.075)'&&wcWorkspace.upper===0&&wcWorkspace.animated===0&&wcWorkspace.pulseRuns&&wcWorkspace.h1Case==='none'&&wcWorkspace.badFont===0&&wcWorkspace.recountLabel==='Recount the hoard',JSON.stringify(wcWorkspace));
    check("WAR CHEST gauge is a slim bar whose €500 and €800 markers sit on the track and every control hook is still rendered",wcWorkspace.trackH===12&&wcWorkspace.floorIn&&wcWorkspace.targetIn&&wcWorkspace.hooks.recount>=2&&wcWorkspace.hooks.add===1&&wcWorkspace.hooks.sources===5&&wcWorkspace.rowCols===5,JSON.stringify(wcWorkspace));
    const wcMotion=await evaluate(`(async()=>{const hero=()=>document.querySelector('.pn-wc-hero>strong').textContent,t=pnTreasuryCoreDraft(Store.load().treasury),cash=t.balances.find(x=>x.sourceKey==='CASH_EUR'),orig=cash.amount;cash.amount=orig+400;Store.load().treasury=t;Store.persist();render();await new Promise(r=>setTimeout(r,120));const mid=hero(),crossed=document.querySelector('.pn-wc-hero').getAttribute('data-ws-crossed');await new Promise(r=>setTimeout(r,900));const end=hero(),expected=pnTreasuryMoney(pnTreasuryCalculate(pnTreasuryData()).fortress);cash.amount=orig;Store.load().treasury=t;Store.persist();return{mid,end,expected,crossed}})()`);
    await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await evaluate(`render()`);await delay(60);
    check("WAR CHEST figures count up to the exact rendered value and a crossed reserve gate is announced",wcMotion.mid!==wcMotion.end&&wcMotion.end===wcMotion.expected&&!!wcMotion.crossed,JSON.stringify(wcMotion));
    const recountGuard=await evaluate(`(()=>{const cash=()=>(Store.load().treasury.balances.find(b=>b.sourceKey==='CASH_RSD')||{}).amount||0,before=cash();document.querySelector('[data-treasury-new]').click();document.querySelector('[data-route="inventory"]').click();document.querySelector('[data-open-form="inventory"]').click();const f=document.querySelector('[data-entity-form]'),set=(n,v)=>{f.elements[n].value=v;f.elements[n].dispatchEvent(new Event('change',{bubbles:true}))};set('category','GPU');set('manufacturer','Test');set('model','Recount Guard 2700');set('purchasePrice','2700');set('currency','RSD');set('purchaseDate',todayISO());set('estimatedMarketValue','3000');f.querySelector('[type="submit"]').click();const item=Store.all('inventory').find(i=>i.model==='Recount Guard 2700'),afterAdd=cash();document.querySelector('[data-route="treasury"]').click();const held=!!state.treasuryDraft;document.querySelector('[data-treasury-save]').click();const stored=JSON.parse(localStorage.getItem('profitnode_ledger_v1')).treasury,flows=stored.flows.filter(x=>item&&x.refType==='inventory'&&x.refId===item.id&&x.kind==='ACQUISITION'),result={before,afterAdd,held,afterSave:cash(),storedCash:(stored.balances.find(b=>b.sourceKey==='CASH_RSD')||{}).amount,flows:flows.length,signed:flows[0]&&flows[0].signedDelta};item&&Actions.removeInventory(item.id);result.afterDelete=cash();render();return result})()`);
    check("PARTS VAULT purchase made while a WAR CHEST recount is open survives the recount SAVE",recountGuard.held&&recountGuard.afterAdd===recountGuard.before-2700&&recountGuard.afterSave===recountGuard.before-2700&&recountGuard.storedCash===recountGuard.before-2700&&recountGuard.flows===1&&recountGuard.signed===-2700&&recountGuard.afterDelete===recountGuard.before,JSON.stringify(recountGuard));
    await evaluate(`(()=>{const t=pnTreasuryCoreDraft(Store.load().treasury),cash=t.balances.find(x=>x.sourceKey==='CASH_EUR');cash.amount=900;Store.load().treasury=t;Store.persist();render()})()`);await delay(100);
    const surplusProtocol=await evaluate(`(()=>{const el=document.querySelector('.pn-wc-surplus-protocol');return{exists:!!el,text:el&&el.textContent,legacyGrid:!!document.querySelector('.pn-wc-protocol-grid')}})()`);
    check("WAR CHEST reveals one compact 50/30/20 line only after the €800 reserve gate",surplusProtocol.exists&&!surplusProtocol.legacyGrid&&/ROAD TO/i.test(surplusProtocol.text)&&/HARDWARE/i.test(surplusProtocol.text)&&/FREE/i.test(surplusProtocol.text),JSON.stringify(surplusProtocol));
    await evaluate(`(()=>{const t=pnTreasuryCoreDraft(Store.load().treasury),cash=t.balances.find(x=>x.sourceKey==='CASH_EUR');cash.amount=650;Store.load().treasury=t;Store.persist();render()})()`);await delay(100);
    await evaluate(`document.querySelector('[data-treasury-new]').click()`);await delay(100);
    const recountDrawer=await evaluate(`(()=>{const shell=document.querySelector('.pn-wc-drawer-shell'),drawer=document.querySelector('.pn-treasury-editor'),r=drawer&&drawer.getBoundingClientRect();return{shell:!!shell,dialog:shell&&shell.getAttribute('role'),height:r&&Math.round(r.height),left:r&&Math.round(r.left),width:r&&Math.round(r.width),viewport:innerWidth}})()`);
    check("RECOUNT THE HOARD opens as a full-height centered modal",recountDrawer.shell&&recountDrawer.dialog==='dialog'&&recountDrawer.height===1080&&Math.abs((recountDrawer.left+recountDrawer.width/2)-recountDrawer.viewport/2)<=1,JSON.stringify(recountDrawer));
    const wcDrawerStyle=await evaluate(`(()=>{const d=document.querySelector('.pn-treasury-editor'),cs=getComputedStyle,input=d.querySelector('input[type=text]'),sel=d.querySelector('select'),label=d.querySelector('label>span'),head=d.querySelector('.panel-head h2'),btns=Array.from(d.querySelectorAll('.panel-head .btn')).map(b=>b.textContent.trim());return{bg:cs(d).backgroundColor,inputBg:cs(input).backgroundColor,inputFont:cs(input).fontFamily,inputH:Math.round(input.getBoundingClientRect().height),selH:Math.round(sel.getBoundingClientRect().height),labelCase:cs(label).textTransform,labelSize:parseFloat(cs(label).fontSize),headText:head.textContent.trim(),btns,saveHooks:d.querySelectorAll('[data-treasury-save]').length,cancelHooks:document.querySelectorAll('[data-treasury-cancel]').length,rows:d.querySelectorAll('.pn-treasury-row').length}})()`);
    check("WAR CHEST recount drawer uses calm fields and sentence-case labels with save and cancel still wired",wcDrawerStyle.bg==='rgb(24, 19, 32)'&&/IBM Plex Sans/.test(wcDrawerStyle.inputFont)&&wcDrawerStyle.inputH===36&&wcDrawerStyle.selH===36&&wcDrawerStyle.labelCase==='none'&&wcDrawerStyle.labelSize>=12&&wcDrawerStyle.headText==='Recount the hoard'&&wcDrawerStyle.btns.join('|')==='Cancel|Seal'&&wcDrawerStyle.saveHooks>=2&&wcDrawerStyle.cancelHooks>=2&&wcDrawerStyle.rows>=5,JSON.stringify(wcDrawerStyle));
    await evaluate(`document.querySelector('[data-treasury-cancel]').click()`);
    const tributeRegression=await evaluate(`(()=>{const original=JSON.parse(JSON.stringify(Store.load().treasury));try{const t=pnTreasuryCoreDraft(Store.load().treasury);t.obligations=[];delete t.settings.monthlyTributeSeededV1;t.incomes=[{id:'browser-income-usd',source:'Browser Salary',amount:2494,currency:'EUR',expectedDate:todayISO(),confidence:'GUARANTEED',recurring:false,note:''}];Store.load().treasury=t;Store.persist();render();let sel=document.querySelector('[data-wc-income-currency]');const selector=!!sel;if(sel){sel.value='USD';sel.dispatchEvent(new Event('change',{bubbles:true}))}const afterCurrency=Store.load().treasury,calcCurrency=pnTreasuryCalculate(afterCurrency),card=Array.from(document.querySelectorAll('.pn-wc-movement-grid .pn-treasury-card')).find(x=>/incoming tribute/i.test(x.textContent)),projectedCard=Array.from(document.querySelectorAll('.pn-wc-movement-grid .pn-treasury-card')).find(x=>/projected hoard/i.test(x.textContent)),currencyResult={selector,currency:afterCurrency.incomes[0]&&afterCurrency.incomes[0].currency,income:calcCurrency.income,afterSalary:calcCurrency.afterSalary,rate:Number(afterCurrency.settings.usdToEur),text:card&&card.textContent,projectedText:projectedCard&&projectedCard.textContent};document.querySelector('[data-treasury-new]').click();const questIndexes=state.treasuryDraft.obligations.map((o,i)=>o&&o.questline?i:-1).filter(i=>i>=0);questIndexes.forEach(i=>{const x=document.querySelector('[data-treasury-path="obligations.'+i+'.status"]');if(x){x.value='PAID';x.dispatchEvent(new Event('change',{bubbles:true}))}});const incomeAmount=document.querySelector('[data-treasury-path="incomes.0.amount"]');if(incomeAmount){incomeAmount.value='2600';incomeAmount.dispatchEvent(new Event('input',{bubbles:true}))}document.querySelector('[data-treasury-save]').click();const saved=Store.load().treasury,quests=saved.obligations.filter(o=>o.questline),calcSaved=pnTreasuryCalculate(saved),paidResult={count:quests.length,statuses:quests.map(o=>o.status),cycles:quests.map(o=>o.manualPaidCycle||null),cycle:todayISO().slice(0,7),obligations:calcSaved.obligations,incomeAmount:saved.incomes[0]&&saved.incomes[0].amount,incomeCurrency:saved.incomes[0]&&saved.incomes[0].currency,questText:(document.querySelector('.pn-monthly-tribute')||{}).textContent||'',foldRows:document.querySelectorAll('.ws-paid-fold .pn-tribute-row').length,icoRows:[...document.querySelectorAll('.ws-paid-fold .pn-tribute-row[data-ws-ico]')].filter(r=>getComputedStyle(r.querySelector('.pn-tribute-mark'),'::before').content==='""'&&r.querySelector('.pn-tribute-mark').getBoundingClientRect().width<=30).length,summaryGrid:!!document.querySelector('.pn-tribute-summary-grid'),manageLabel:(document.querySelector('.pn-tribute-manage')||{}).textContent||'',manageHook:!!document.querySelector('.pn-tribute-manage[data-treasury-new]'),foldText:(document.querySelector('.ws-paid-fold>summary')||{}).textContent||''};return{currencyResult,paidResult}}finally{Store.load().treasury=original;Store.persist();state.treasuryDraft=null;render()}})()`);
    check("WAR CHEST income currency selector persists USD and converts forecast to EUR",tributeRegression.currencyResult.selector&&tributeRegression.currencyResult.currency==='USD'&&Math.abs(tributeRegression.currencyResult.income-2294.48)<.01&&tributeRegression.currencyResult.text.includes('$2,494.00')&&tributeRegression.currencyResult.text.includes('€2,294.48'),JSON.stringify(tributeRegression.currencyResult));
    const projectedUsd=tributeRegression.currencyResult.afterSalary/tributeRegression.currencyResult.rate;
    check("Projected Hoard converts the EUR fortress into USD before adding a USD tribute",tributeRegression.currencyResult.projectedText.includes('$'+projectedUsd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})),JSON.stringify(tributeRegression.currencyResult));
    check("RECOUNT manual PAID states survive save for the current tribute cycle",tributeRegression.paidResult.count>=9&&tributeRegression.paidResult.statuses.every(x=>x==='PAID')&&tributeRegression.paidResult.cycles.every(x=>x===tributeRegression.paidResult.cycle)&&tributeRegression.paidResult.obligations===0&&tributeRegression.paidResult.incomeAmount===2600&&tributeRegression.paidResult.incomeCurrency==='USD'&&tributeRegression.paidResult.questText.includes(tributeRegression.paidResult.count+' / '+tributeRegression.paidResult.count),JSON.stringify(tributeRegression.paidResult));
    check("WAR CHEST questline folds paid tributes away, drops the repeated summary cards and keeps Edit tributes wired to the recount drawer",tributeRegression.paidResult.foldRows===tributeRegression.paidResult.count&&tributeRegression.paidResult.icoRows>=1&&!tributeRegression.paidResult.summaryGrid&&tributeRegression.paidResult.manageLabel==='Edit tributes'&&tributeRegression.paidResult.manageHook&&/Paid this month/.test(tributeRegression.paidResult.foldText),JSON.stringify(tributeRegression.paidResult));
    const warChestShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-war-chest-1920.png"),Buffer.from(warChestShot.data,"base64"));
    check("WAR CHEST renders a valid 1920x1080 frame",!!warChestShot.data&&warChestShot.data.length>10000);
    await cdp.send("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"no-preference"}]});

    // Render a standalone inventory view with synthetic parts, without persisting a purchase.
    const vaultData=await evaluate(`(()=>{
      const before=Store.load(), filters=state.filters.inventory;
      const root=document.createElement('section');root.id='pv-probe';
      root.style.cssText='position:fixed;inset:0 0 0 216px;z-index:10001;display:flex;flex-direction:column;background:#101019;overflow:auto';
      const part=(id,category,manufacturer,model,age,purchasePrice,estimatedMarketValue,extras={})=>({
        id,category,manufacturer,model,purchasePrice,estimatedMarketValue,
        purchaseDate:new Date(Date.parse(todayISO())-age*86400000).toISOString().slice(0,10),
        currency:"RSD",condition:"WORKING",source:"KP",status:"IN_STORAGE",...extras});
      const inventory=[
        part("chip1","CPU","AMD","Ryzen 7 5800X3D",11,18400,22800),
        part("chip2","CPU","Intel","Core i5-12400F",42,8900,10500,{source:"OTHER",condition:"UNTESTED"}),
        part("video","GPU","NVIDIA","GeForce RTX 4070 SUPER 12GB",91,58500,55800),
        part("video2","GPU","AMD","Radeon RX 6600 8GB",60,14000,16200),
        part("board","MOTHERBOARD","MSI","MAG B550 TOMAHAWK",71,9000,11900,{sourceDetail:"Seller <A>"}),
        part("ssd","STORAGE","Samsung","970 EVO Plus 1TB",30,5000,6800,{driveHealthPercent:87}),
        part("gone","GPU","Test","Sold reference",100,4000,5000,{status:"SOLD"})];
      try {
        const original=JSON.stringify(inventory);
        Store._data={...before,inventory,repairs:[],projects:[]};
        state.filters.inventory={q:"",category:"ALL",status:"ACTIVE",sort:"QUALITY"};
        const route=ROUTES.find(r=>r.key==='inventory');
        root.innerHTML=route.render();
        document.body.appendChild(root);
        const get=s=>root.querySelector(s);
        const held=id=>get('[data-id="'+id+'"] [data-bw-age]')?.dataset.bwAge;
        const data={
          ready:!!get('[data-bw-pv]'),groups:root.querySelectorAll('.pn-inv-group-toggle svg').length,
          rows:root.querySelectorAll('tr.clickable').length,bands:[...root.querySelectorAll('.pv-meter i')].map(s=>s.style.flexGrow),
          ages:['ssd','video2','board','video'].map(held),counts:[...root.querySelectorAll('[data-inventory-count] b')].map(b=>b.textContent),
          safe:root.textContent.includes("Seller <A>"),health:root.textContent.includes('87%'),negative:root.textContent.includes('-2.700 RSD'),
          name:!!get('.pv-edit [data-pn-part-tier]'),repair:!!get('[data-open-form="repair"][data-prefill-item="chip1"]'),
          unchanged:original===JSON.stringify(Store.all("inventory")),result:get(".pv-results .sub")?.textContent
        };
        state.filters.inventory.q="xx-no-match";
        const none=route.render();
        data.empty=none.includes("No matching parts")&&none.includes('data-clear-inventory-filters');
        return data;
      } finally {Store._data=before;state.filters.inventory=filters}
    })()`);
    check("Vault uses the original components, counts, health, tier, repair actions and signed amounts",vaultData?.ready&&vaultData.groups===8&&vaultData.rows===6&&vaultData.counts.join()==='6,1,7'&&vaultData.safe&&vaultData.negative&&vaultData.health&&vaultData.name&&vaultData.repair&&vaultData.unchanged&&vaultData.result==="6 of 7 parts"&&vaultData.empty,JSON.stringify(vaultData));
    check("Vault aging segments match day boundaries and exclude sold stock",vaultData?.bands.join()==="2,2,1,1"&&vaultData.ages.join()==="fresh,watch,stale,dead",JSON.stringify(vaultData));
    for(const width of [1920,1440,1366,1280,1024,760,390,320]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:width<=760});
      const layout=await evaluate(`(async()=>{
        const box=document.querySelector('#pv-probe');box.style.left=innerWidth>760?'216px':'0';
        await document.fonts.ready;
        const rect=e=>e.getBoundingClientRect(),get=s=>box.querySelector(s),row=get('tr.clickable'),content=get('.content');
        const style=getComputedStyle(row),pan=get('.table-scroll'),top=rect(get('h1')),action=rect(get('.topbar-actions'));
        const spill=[...box.querySelectorAll('.pv-age,.search-bar,.pn-inv-group-head-inner,.clickable,.pv-results,.topbar,.pv-edit')].filter(e=>e.scrollWidth>e.clientWidth+2).map(e=>e.className);
        return {spill,mode:style.display,scroll:pan.scrollWidth-pan.clientWidth,overlap:top.right>action.left&&top.bottom>action.top,
          accessible:get('[data-filter="inventory.q"]').hasAttribute("aria-label"),
          inside:content.scrollWidth<=content.clientWidth+1&&rect(get('[data-open-form="inventory"]')).right<=innerWidth};
      })()`);
      check("Vault controls and item rows fit at "+width+"px",layout&&layout.inside&&layout.accessible&&!layout.overlap&&!layout.spill.length&&layout.scroll<3&&layout.mode===(width>=1366?'table-row':'grid'),JSON.stringify(layout));
    }
    await evaluate("document.getElementById('pv-probe')?.remove()");
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    // Exercise the editor without creating inventory or performing a sale.
    const editorView=await evaluate(`(()=>{
      const before=Store.load(),modal=state.modal;
      const item={id:"editor-probe",category:"GPU",manufacturer:"Gigabyte",model:"GV-RX460WF2OC-2GD Rev 1.1 (Radeon RX 460 2GB)",
        purchaseDate:"2026-10-02",purchasePrice:500,currency:"RSD",estimatedMarketValue:900,source:"OTHER",sourceDetail:"Existing stock",
        status:"REPAIR",condition:"FAULTY",notes:"No display on test bench. Donor parts & board repair. Check the original service notes before reusing components."};
      const probe=document.createElement("section");probe.id="ve-probe";
      probe.style.cssText="position:fixed;inset:0;z-index:10001;background:#0c0a12";
      try{
        Store._data={...before,inventory:[item]};
        state.modal={entityType:"inventory",id:item.id};
        probe.innerHTML=renderModal();
        document.body.append(probe);
        const form=probe.querySelector("form"),get=s=>probe.querySelector(s);
        const values=()=>Object.fromEntries(new FormData(form)),first=values();
        const populated=Object.keys(item).filter(k=>k!=="id"&&String(item[k])!==first[k]);
        const normal=!get(".pve-lookup").open&&get(".pve-notes").open;
        get(".pve-lookup").open=true;get(".pve-notes").open=false;
        const intact=JSON.stringify(first)===JSON.stringify(values());
        get(".pve-lookup").open=false;get(".pve-notes").open=true;
        return {normal,populated,intact,valid:form.checkValidity(),controls:!!get("[data-confirm-delete]")&&!!get("[data-mark-inventory-sold]")&&!!get("[type=submit]")};
      } finally {Store._data=before;state.modal=modal}
    })()`);
    check("Vault editor preserves the record, native validation and transaction actions",editorView.normal&&!editorView.populated.length&&editorView.intact&&editorView.valid&&editorView.controls,JSON.stringify(editorView));
    for(const expanded of [false,true]){
      if(expanded)await evaluate(`(()=>{
        const form=document.querySelector('#ve-probe form');
        form.querySelector('[data-pn-postage-toggle]').click();
        form.elements.category.value="RAM";syncInventoryFormIntel(form);
        form.querySelector('.pn-catalog-override').open=true;
      })()`);
      for(const [width,height] of [[1366,768],[1024,700],[780,900],[595,975],[390,844],[320,568]]){
        await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
        const bounds=await evaluate(`(()=>{
          const get=s=>document.querySelector('#ve-probe '+s),rect=s=>get(s).getBoundingClientRect();
          const body=get('.modal-body');body.scrollTop=0;
          const spill=[...get('form').querySelectorAll('.pve-group,.modal-foot,.modal-body,.pn-pg-grid,.pn-ram-details-grid,.field-row-wrap')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className);
          const pos=rect('[type=submit]').bottom,scroll=body.scrollHeight-body.clientHeight;
          body.scrollTop=body.scrollHeight;
          const fixed=rect('[type=submit]').bottom===pos;body.scrollTop=0;
          return {spill,scroll,fixed,visible:pos<=innerHeight&&rect('.modal').top>=0&&rect('.modal-body').height>100,
            expanded:!!get('[data-pn-postage-body]').offsetHeight&&!!get('[data-inventory-ram-details]').offsetHeight};
        })()`);
        check("Vault editor "+(expanded?"with RAM and postage":"with notes")+" fits at "+width+"px",!bounds.spill.length&&bounds.fixed&&bounds.visible&&bounds.expanded===expanded&&(expanded||width!==1366&&width!==595||bounds.scroll<3),JSON.stringify(bounds));
      }
    }
    await evaluate("document.getElementById('ve-probe')?.remove()");
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`document.querySelector('[data-route="inventory"]').click();document.querySelector('[data-open-form="inventory"]').click()`);
    let modal=await evaluate(`(()=>{const health=document.querySelector('.pn-storage-only');return {open:!!document.querySelector('form[data-entity-form="inventory"]'),healthHidden:health.hidden,healthDisplay:getComputedStyle(health).display,inspector:!!document.querySelector('[data-pn-tier-inspector]')}})()`);
    check("new inventory opens with the tier inspector",modal.open&&modal.inspector);
    check("drive health is actually hidden for non-storage parts",modal.healthHidden&&modal.healthDisplay==='none',JSON.stringify(modal));
    const motherboardPick=await evaluate(`(()=>{const input=document.querySelector('[data-part-search]');input.value='ASRock B450M Pro4 R2.0';input.dispatchEvent(new Event('input',{bubbles:true}));const pick=Array.from(document.querySelectorAll('[data-part-search-pick]')).find(x=>x.textContent.includes('B450M Pro4 R2.0'));if(pick)pick.click();const form=document.querySelector('form[data-entity-form="inventory"]'),health=form.querySelector('.pn-storage-only');return {picked:!!pick,category:form.elements.category.value,hidden:health.hidden,display:getComputedStyle(health).display}})()`);
    check("motherboard auto-detection keeps Drive Health out of the rendered form",motherboardPick.picked&&motherboardPick.category==='MOTHERBOARD'&&motherboardPick.hidden&&motherboardPick.display==='none',JSON.stringify(motherboardPick));
    await evaluate(`(()=>{const f=document.querySelector('form[data-entity-form="inventory"]');const set=(n,v)=>{const e=f.elements[n];e.value=v;e.dispatchEvent(new Event(n==='category'?'change':'input',{bubbles:true}))};set('category','STORAGE');set('manufacturer','Samsung');set('model','970 EVO Plus 1TB');set('purchasePrice','5000');set('estimatedMarketValue','8000');set('driveHealthPercent','87');return true})()`);
    modal=await evaluate(`(()=>{const health=document.querySelector('.pn-storage-only');return {healthHidden:health.hidden,healthDisplay:getComputedStyle(health).display,read:document.querySelector('.pn-part-tier-read').textContent}})()`);
    check("storage selection reveals the bounded health field",!modal.healthHidden&&modal.healthDisplay!=='none',JSON.stringify(modal));
    check("tier explanation updates live while editing",/COMMON|UNCOMMON|RARE|EPIC|LEGENDARY/.test(modal.read)&&/match|evidence|heuristic/i.test(modal.read),JSON.stringify(modal));
    await evaluate(`document.querySelector('form[data-entity-form="inventory"]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))`);
    const saved=await evaluate(`(()=>{const x=Store.all('inventory').find(i=>i.model==='970 EVO Plus 1TB');return {id:x&&x.id,health:x&&x.driveHealthPercent,row:document.body.textContent.includes('970 EVO Plus 1TB'),tier:!!document.querySelector('[data-pn-part-tier]')}})()`);
    check("inventory save persists storage health and renders the item",saved.id&&saved.health===87&&saved.row);
    check("PARTS VAULT renders tier color on the part-name span",saved.tier);
    const vaultFlow=await evaluate(`(()=>{
      const find=s=>document.querySelector(s);
      const select=(name,value)=>{
        const field=find('[data-filter="inventory.'+name+'"]');
        field.value=value;
        field.dispatchEvent(new Event('change',{bubbles:true}));
      };
      const toggle=()=>find('[data-inv-group-toggle="STORAGE"]');
      const part=()=>find('[data-open-entity="inventory"][data-id="${saved.id}"]');
      const filterState=localStorage.getItem('profitnode_inventory_groups_v1');
      const before=JSON.stringify(Store.all("inventory"));
      try {
        select('category','STORAGE');
        select('sort','HELD');
        const filtered=!!part()&&state.filters.inventory.sort==='HELD'&&state.filters.inventory.category==='STORAGE';
        const count=find('.pv-results .sub').textContent;
        toggle().querySelector('.pn-cat-chip').click();
        const collapsed=toggle().getAttribute('aria-expanded')==='false'&&!part()&&find('.pv-results .sub').textContent===count;
        toggle().click();
        const restored=!!part()?.querySelector('.pv-edit');
        find('.pv-results [data-clear-inventory-filters]').click();
        const reset=state.filters.inventory.category==='ALL'&&state.filters.inventory.sort==='QUALITY';
        part().querySelector('[data-open-form="repair"]').click();
        const repair=find('form[data-entity-form="repair"]');
        const linked=!!repair&&repair.elements.inventoryItemId.value==='${saved.id}';
        find('[data-close-modal]')?.click();
        return {filtered,collapsed,restored,reset,linked,untouched:before===JSON.stringify(Store.all("inventory"))};
      } finally {
        if(filterState===null)localStorage.removeItem('profitnode_inventory_groups_v1');
        else localStorage.setItem('profitnode_inventory_groups_v1',filterState);
      }
    })()`);
    check("Vault category, sorting, group toggles, reset and repair target the saved part",vaultFlow&&Object.values(vaultFlow).every(Boolean),JSON.stringify(vaultFlow));
    await evaluate(`document.querySelector('[data-open-entity="inventory"][data-id="${saved.id}"] .pv-edit').click()`);
    const reopened=await evaluate(`({health:document.querySelector('[name="driveHealthPercent"]').value,override:!!document.querySelector('[name="catalogOverride"]'),visible:!document.querySelector('.pn-storage-only').hidden})`);
    check("saved storage health survives reopen/edit",reopened.health==="87"&&reopened.visible);
    check("manual catalog correction is available only as advanced detail",reopened.override);
    await evaluate(`document.querySelector('[data-close-modal]').click()`);
    const backup=await evaluate(`(()=>{const raw=JSON.stringify(Store.load()),report=inspectBackupFile(JSON.parse(raw));Store.replaceAll(JSON.parse(raw));const x=Store.all('inventory').find(i=>i.id==='${saved.id}');return {recognized:!!report&&report.inventory>=1,health:x&&x.driveHealthPercent,schema:Store.load().meta.schemaVersion}})()`);
    check("backup/restore round-trip preserves schema and drive health",backup.recognized&&backup.health===87&&backup.schema===7,JSON.stringify(backup));

    const directSale=await evaluate(`(()=>{const item=Actions.addInventory({category:'GPU',manufacturer:'EVGA',model:'Browser Direct Sale GPU',purchaseDate:'2026-09-01',purchasePrice:5000,currency:'RSD',estimatedMarketValue:9000,source:'OTHER',condition:'WORKING',status:'IN_STORAGE',notes:''}),before=dashboardStats('RSD');state.route='inventory';state.filters.inventory.status='ACTIVE';render();document.querySelector('[data-open-entity="inventory"][data-id="'+item.id+'"]').click();document.querySelector('[data-mark-inventory-sold="'+item.id+'"]').click();const form=document.querySelector('[data-inventory-sale-form]'),warning=form.querySelector('[data-inventory-sale-loss-warning]');form.elements.salePrice.value='4000';form.elements.salePrice.dispatchEvent(new Event('input',{bubbles:true}));const lossWarning={shown:!warning.hidden,text:warning.textContent};form.elements.salePrice.value='9000';form.elements.salePrice.dispatchEvent(new Event('input',{bubbles:true}));const warningCleared=warning.hidden;form.elements.saleDate.value='2026-09-12';form.querySelector('[type="submit"]').click();const sale=Store.all('sales').find(s=>s.inventoryItemId===item.id),after=dashboardStats('RSD'),flow=sale&&Store.load().treasury.flows.find(f=>f.refType==='sale'&&f.refId===sale.id&&f.kind==='SALE'),notice=document.querySelector('[data-inventory-sale-notice]'),counts=Array.from(document.querySelectorAll('[data-inventory-count]'),e=>e.dataset.inventoryCount);return {itemId:item.id,modalClosed:!document.querySelector('[data-inventory-sale-form]'),status:Store.get('inventory',item.id).status,saleId:sale&&sale.id,completed:sale&&saleIsCompleted(sale),profitDelta:after.realizedProfit-before.realizedProfit,flow:flow&&flow.amount,activeVisible:!!document.querySelector('[data-open-entity="inventory"][data-id="'+item.id+'"]'),lossWarning:lossWarning,warningCleared:warningCleared,notice:notice&&notice.textContent,noticeLink:!!document.querySelector('[data-view-inventory-sale="'+sale.id+'"]'),counts:counts}})()`);
    check("sale modal warns below acquisition cost without blocking completion",directSale.lossWarning.shown&&directSale.lossWarning.text.includes('5.000 RSD')&&directSale.lossWarning.text.includes('1.000 RSD')&&directSale.warningCleared,JSON.stringify(directSale.lossWarning));
    check("MARK AS SOLD records the completed sale, credits cash, and enters SOLD IN TRANSIT",directSale.modalClosed&&directSale.status==='SOLD_IN_TRANSIT'&&directSale.saleId&&directSale.completed,JSON.stringify(directSale));
    check("direct inventory sale credits profit once and retires SOLD IN TRANSIT from active inventory",directSale.profitDelta===4000&&directSale.flow===9000&&!directSale.activeVisible,JSON.stringify(directSale));
    check("sale completion shows revenue, profit, Ledger action, and inventory counts",directSale.notice&&directSale.notice.includes('SALE COMPLETED')&&directSale.notice.includes('9.000 RSD')&&directSale.notice.includes('4.000 RSD')&&directSale.noticeLink&&['ACTIVE','RETIRED','TOTAL'].every(key=>directSale.counts.includes(key)),JSON.stringify(directSale));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:720,height:900,deviceScaleFactor:1,mobile:false});
    const mobileSaleUi=await evaluate(`(()=>{const notice=document.querySelector('[data-inventory-sale-notice]'),counts=document.querySelector('.pn-inventory-counts');return {overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,noticeDirection:getComputedStyle(notice).flexDirection,countsWidth:Math.round(counts.getBoundingClientRect().width),contentWidth:Math.round(document.querySelector('.content').getBoundingClientRect().width)}})()`);
    check("sale notice and inventory counters stack safely on mobile",!mobileSaleUi.overflow&&mobileSaleUi.noticeDirection==='column'&&mobileSaleUi.countsWidth<=mobileSaleUi.contentWidth,JSON.stringify(mobileSaleUi));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`document.querySelector('[data-inventory-sale-notice] [data-view-inventory-sale]').click()`);
    const noticeLink=await evaluate(`({route:state.route,modalEntity:state.modal&&state.modal.entityType,modalId:state.modal&&state.modal.id,notice:!!state.inventorySaleNotice})`);
    check("VIEW IN LEDGER opens the exact completed sale",noticeLink.route==='sales'&&noticeLink.modalEntity==='sale'&&noticeLink.modalId===directSale.saleId&&!noticeLink.notice,JSON.stringify(noticeLink));
    await evaluate(`document.querySelector('[data-close-modal]').click()`);
    const soldViewLink=await evaluate(`(()=>{Actions.markInventoryDelivered('${directSale.itemId}');state.route='inventory';state.filters.inventory.status='SOLD';render();const row=document.querySelector('[data-open-entity="inventory"][data-id="${directSale.itemId}"]');if(!row)return {button:false,label:'',route:state.route,status:Store.get('inventory','${directSale.itemId}')&&Store.get('inventory','${directSale.itemId}').status};row.click();const button=document.querySelector('[data-view-inventory-sale="${directSale.saleId}"]'),label=button&&button.textContent;button&&button.click();return {button:!!button,label:label||'',route:state.route,modalEntity:state.modal&&state.modal.entityType,modalId:state.modal&&state.modal.id,status:Store.get('inventory','${directSale.itemId}')&&Store.get('inventory','${directSale.itemId}').status}})()`);
    check("SOLD inventory detail VIEW SALE opens its linked Ledger record",soldViewLink.button&&soldViewLink.label.includes('VIEW SALE')&&soldViewLink.route==='sales'&&soldViewLink.modalEntity==='sale'&&soldViewLink.modalId===directSale.saleId,JSON.stringify(soldViewLink));
    await evaluate(`document.querySelector('[data-close-modal]').click()`);
    const soldEdit=await evaluate(`(()=>{const cash=()=>Store.load().treasury.flows.filter(f=>f.refType==='sale'&&f.refId==='${directSale.saleId}').reduce((s,f)=>s+f.signedDelta,0),before=cash();state.route='inventory';state.filters.inventory.status='SOLD';render();document.querySelector('[data-open-entity="inventory"][data-id="${directSale.itemId}"]').click();const f=document.querySelector('[data-entity-form]');if(!f)return {form:false};const shown=f.elements.status.value;f.elements.notes.value='buyer picked up';f.querySelector('[type="submit"]').click();const item=Store.get('inventory','${directSale.itemId}');return {form:true,shown,status:item.status,notes:item.notes,credit:cash(),before}})()`);
    check("saving a SOLD item edit form keeps it SOLD with its sale credit intact",soldEdit.form&&soldEdit.shown==='SOLD'&&soldEdit.status==='SOLD'&&soldEdit.notes==='buyer picked up'&&soldEdit.credit===soldEdit.before&&soldEdit.credit===9000,JSON.stringify(soldEdit));

    const buildUi=await evaluate(`(()=>{const board=Actions.addInventory({category:'MOTHERBOARD',manufacturer:'Biostar',model:'TB250-BTC',purchaseDate:'2026-09-01',purchasePrice:9000,currency:'RSD',estimatedMarketValue:11000,source:'OTHER',condition:'WORKING',status:'IN_STORAGE',notes:''}),project=Actions.addProject({name:'BROWSER QUALITY BUILD',startDate:'2026-09-12',status:'BUILDING',purpose:'FLIP',currency:'RSD',additionalCosts:0,estimatedMarketValue:0,notes:''});Actions.setProjectSlot(project.id,'MOBO','INVENTORY',{inventoryItemId:board.id});Actions.setProjectSlot(project.id,'CPU','PLANNED',{label:'Intel Core i7-6700',cost:5000,currency:'RSD',catalogType:'CPU'});Actions.setProjectSlot(project.id,'GPU','PLANNED',{label:'AMD RX 560 4GB',cost:7000,currency:'RSD',catalogType:'GPU'});state.pbId=project.id;state.route='projectbuild';render();const builds=document.querySelector('[data-route="projects"]'),navStyle=getComputedStyle(builds),quality=slot=>{const card=document.querySelector('[data-pb-slot="'+slot+'"]'),badge=card&&card.querySelector('[data-pb-quality-badge]');return {card:card&&card.dataset.pbQuality,badge:badge&&badge.textContent,color:badge&&getComputedStyle(badge).color,border:badge&&getComputedStyle(badge).borderTopColor}},heading=document.querySelector('[data-pb-loadout]>.panel-head h2'),headingStyle=getComputedStyle(heading),labels=Array.from(document.querySelectorAll('[data-pb-loadout] .pn-pb-slot .pn-cat-label')),labelStyles=labels.map(x=>getComputedStyle(x));return {route:state.route,parent:activeNavRoute(state.route),buildsActive:builds.classList.contains('active')&&builds.classList.contains('is-powered'),aria:builds.getAttribute('aria-current'),activeCount:document.querySelectorAll('[data-nav-active="true"]').length,hiddenWorkspace:!document.querySelector('[data-route="projectbuild"]'),navBackground:navStyle.backgroundImage,navShadow:navStyle.boxShadow,mobo:quality('MOBO'),cpu:quality('CPU'),gpu:quality('GPU'),badges:document.querySelectorAll('[data-pb-loadout] [data-pb-quality-badge]').length,typography:{heading:heading.textContent,headingSize:headingStyle.fontSize,headingWeight:headingStyle.fontWeight,headingTransform:headingStyle.textTransform,labels:labels.map(x=>x.textContent),sizes:labelStyles.map(x=>x.fontSize),weights:labelStyles.map(x=>x.fontWeight),transforms:labelStyles.map(x=>x.textTransform),colors:labelStyles.map(x=>x.color)}}})()`);
    check("BUILD WORKSPACE powers only its BUILDS parent navigation item",buildUi.route==='projectbuild'&&buildUi.parent==='projects'&&buildUi.buildsActive&&buildUi.aria==='page'&&buildUi.activeCount===1&&buildUi.hiddenWorkspace&&buildUi.navBackground.includes('gradient')&&buildUi.navShadow!=='none',JSON.stringify(buildUi));
    check("BUILD loadout heading and all eight category labels are uppercase, bold, and 25% larger",buildUi.typography.heading==='COMPONENT LOADOUT'&&buildUi.typography.headingSize==='15.625px'&&buildUi.typography.headingWeight==='700'&&buildUi.typography.headingTransform==='uppercase'&&buildUi.typography.labels.join('|')==='MOTHERBOARD|CPU|RAM|GPU|PRIMARY STORAGE|PSU|CASE|COOLER'&&buildUi.typography.sizes.every(x=>x==='15.625px')&&buildUi.typography.weights.every(x=>x==='700')&&buildUi.typography.transforms.every(x=>x==='uppercase'),JSON.stringify(buildUi.typography));
    check("BUILD category typography preserves all eight category colors",new Set(buildUi.typography.colors).size===8,JSON.stringify(buildUi.typography.colors));
    check("BUILD loadout renders canonical V3 quality badges for owned and planned catalog components",buildUi.mobo.card==='COMMON'&&buildUi.mobo.badge==='COMMON'&&buildUi.cpu.card==='UNCOMMON'&&buildUi.cpu.badge==='UNCOMMON'&&buildUi.gpu.card==='POOR'&&buildUi.gpu.badge==='POOR'&&buildUi.badges===3&&buildUi.mobo.color!==buildUi.cpu.color&&buildUi.mobo.border!==buildUi.cpu.border,JSON.stringify(buildUi));
    await evaluate(`Actions.addInventory({category:'CPU',manufacturer:'Intel',model:'Core i7-6700',purchaseDate:'2026-09-01',purchasePrice:500,currency:'RSD',estimatedMarketValue:3000,source:'OTHER',condition:'WORKING',status:'IN_STORAGE',notes:''});document.querySelector('[data-pb-edit-slot="CPU"]').click()`);
    await cdp.send("Input.insertText",{text:"i7 6700"});await delay(150);
    const buildPicker=await evaluate(`(()=>{const input=document.querySelector('[data-pb-component-search="CPU"]'),rows=Array.from(document.querySelectorAll('[data-pb-picker-pick]'));return {value:input&&input.value,focused:document.activeElement===input,vault:rows.filter(x=>x.dataset.pbResultSource==='vault').length,registry:rows.filter(x=>x.dataset.pbResultSource==='registry').length,first:rows[0]&&rows[0].dataset.pbResultSource,sourceForm:!!document.querySelector('[data-pb-slot-mode]')}})()`);
    check("BUILD component picker keeps focus and combines Vault-first with registry results",buildPicker.value==='i7 6700'&&buildPicker.focused&&buildPicker.vault===1&&buildPicker.registry>=1&&buildPicker.first==='vault'&&!buildPicker.sourceForm,JSON.stringify(buildPicker));
    const pickedVault=await evaluate(`(()=>{document.querySelector('[data-pb-result-source="vault"]').click();document.querySelector('[data-pb-acq-confirm]').click();const item=Store.all('inventory').find(x=>x.model==='Core i7-6700'&&x.purchasePrice===500),slot=Store.get('projects',state.pbId).slots.CPU,card=document.querySelector('[data-pb-slot="CPU"]');return {kind:slot.kind,id:slot.inventoryItemId,itemId:item&&item.id,status:item&&item.status,project:item&&item.assignedProjectId,card:card&&card.textContent}})()`);
    check("one result click assigns the exact Vault item and exposes its paid cost",pickedVault.kind==='INVENTORY'&&pickedVault.id===pickedVault.itemId&&pickedVault.status==='IN_BUILD'&&pickedVault.project&&pickedVault.card.includes('PAID')&&pickedVault.card.includes('500 RSD'),JSON.stringify(pickedVault));
    await evaluate(`document.querySelector('[data-pb-quick-price="CPU"]').click()`);await cdp.send("Input.insertText",{text:"750"});
    const priceEditor=await evaluate(`(()=>{const input=document.querySelector('[data-pb-quick-price-input="CPU"]');return {value:input&&input.value,focused:document.activeElement===input,fields:document.querySelectorAll('[data-pb-quick-price-input]').length}})()`);
    check("component price edit is a focused inline purchase-price field",priceEditor.value==='750'&&priceEditor.focused&&priceEditor.fields===1,JSON.stringify(priceEditor));
    const paidUpdate=await evaluate(`(()=>{document.querySelector('[data-pb-quick-price-save="CPU"]').click();const item=Store.all('inventory').find(x=>x.model==='Core i7-6700'&&x.assignedProjectId===state.pbId),basis=document.querySelector('[data-pb-cost="basis"]'),planned=document.querySelector('[data-pb-cost="planned"]'),final=document.querySelector('[data-pb-est-final]');return {price:item&&item.purchasePrice,card:document.querySelector('[data-pb-slot="CPU"]').textContent,basis:basis&&basis.textContent,planned:planned&&planned.textContent,final:final&&final.textContent}})()`);
    check("paid edit refreshes the card and keeps basis/planned/final totals separate",paidUpdate.price===750&&paidUpdate.card.includes('750 RSD')&&paidUpdate.basis.includes('9.750 RSD')&&paidUpdate.planned.includes('7.000 RSD')&&paidUpdate.final.includes('16.750 RSD'),JSON.stringify(paidUpdate));
    await evaluate(`(()=>{document.querySelector('[data-pb-edit-slot="GPU"]').click();const input=document.querySelector('[data-pb-component-search="GPU"]');input.value='rx 560';input.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:720,height:900,deviceScaleFactor:1,mobile:false});
    const mobileBuildUi=await evaluate(`(()=>{const grid=document.querySelector('.pn-pb-grid'),picker=document.querySelector('.pn-pb-picker'),content=document.querySelector('.content'),pr=picker.getBoundingClientRect(),cr=content.getBoundingClientRect(),summary=document.querySelector('.pn-pb-stats');return {overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,badges:document.querySelectorAll('[data-pb-loadout] [data-pb-quality-badge]').length,pickerInside:pr.left>=cr.left&&pr.right<=cr.right+1,summaryColumns:getComputedStyle(summary).gridTemplateColumns.split(' ').length,sources:document.querySelectorAll('[data-pb-result-source]').length}})()`);
    check("BUILD cards, unified picker, and cost summary stay usable on mobile",!mobileBuildUi.overflow&&mobileBuildUi.columns===1&&mobileBuildUi.badges===3&&mobileBuildUi.pickerInside&&mobileBuildUi.summaryColumns===2&&mobileBuildUi.sources>0,JSON.stringify(mobileBuildUi));
    await evaluate(`document.querySelector('[data-pb-cancel-slot]').click()`);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});

    const caseFlow=await evaluate(`(()=>{const owned=Actions.addInventory({category:'CASE',manufacturer:'RAIDMAX',model:'VECTOR V219 ATX',purchaseDate:'2026-09-01',purchasePrice:4899,currency:'RSD',estimatedMarketValue:6000,source:'OTHER',condition:'WORKING',status:'IN_STORAGE',notes:''});document.querySelector('[data-pb-edit-slot="CASE"]').click();const picker={size:!!document.querySelector('[data-pb-case-size]'),commercialSearch:!!document.querySelector('[data-pb-component-search="CASE"]'),choices:Array.from(document.querySelectorAll('[data-pb-case-size] option')).map(x=>x.textContent),vault:document.querySelector('[data-pb-case-vault="'+owned.id+'"]')&&document.querySelector('[data-pb-case-vault="'+owned.id+'"]').textContent};const size=document.querySelector('[data-pb-case-size]'),name=document.querySelector('[data-pb-case-custom]'),cost=document.querySelector('[data-pb-case-cost]');size.value='atx-mid-tower';size.dispatchEvent(new Event('change',{bubbles:true}));name.value='Browser Custom Case';name.dispatchEvent(new Event('input',{bubbles:true}));cost.value='4000';cost.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-pb-save-case]').click();const planned=Store.get('projects',state.pbId).slots.CASE,plannedCard=document.querySelector('[data-pb-slot="CASE"]').textContent,moboFit=document.querySelector('[data-pb-compat]').textContent;document.querySelector('[data-pb-edit-slot="CASE"]').click();document.querySelector('[data-pb-case-vault="'+owned.id+'"]').click();const exact=Store.get('projects',state.pbId).slots.CASE,item=Store.get('inventory',owned.id),ownedCard=document.querySelector('[data-pb-slot="CASE"]').textContent;return {picker:picker,planned:{kind:planned.kind,size:planned.genericCaseSizeId,label:planned.label,cost:planned.cost,forms:planned.caps&&planned.caps.formFactors,card:plannedCard,fit:moboFit},owned:{slotId:exact.inventoryItemId,itemId:item.id,status:item.status,project:item.assignedProjectId,card:ownedCard}}})()`);
    check("BUILD CASE uses standard sizes and exact Vault cases instead of commercial search",caseFlow.picker.size&&!caseFlow.picker.commercialSearch&&caseFlow.picker.choices.includes('ATX Mid Tower')&&caseFlow.picker.choices.includes('Other / Custom')&&caseFlow.picker.vault.includes('4.899 RSD')&&caseFlow.planned.kind==='PLANNED'&&caseFlow.planned.size==='atx-mid-tower'&&caseFlow.planned.label==='Browser Custom Case'&&caseFlow.planned.cost===4000&&caseFlow.planned.forms.join(',')==='ITX,MATX,ATX'&&caseFlow.planned.card.includes('PLANNED COST')&&caseFlow.owned.slotId===caseFlow.owned.itemId&&caseFlow.owned.status==='IN_BUILD'&&caseFlow.owned.project&&caseFlow.owned.card.includes('VAULT · IN BUILD')&&caseFlow.owned.card.includes('4.899 RSD'),JSON.stringify(caseFlow));

    const pending=await evaluate(`(()=>{const part=Actions.addInventory({category:'GPU',manufacturer:'EVGA',model:'Browser Pending GPU',purchaseDate:'2026-09-01',purchasePrice:10000,currency:'RSD',estimatedMarketValue:15000,source:'OTHER',condition:'WORKING',status:'IN_STORAGE',notes:''}),before=dashboardStats('RSD'),sale=Actions.addSale({saleState:'PENDING',inventoryItemId:part.id,itemName:'EVGA Browser Pending GPU',saleDate:'2026-09-09',buyerPrice:14000,originalInvestment:10000,additionalCosts:0,currency:'RSD',saleType:'COMPONENT',category:'GPU',notes:''});state.route='sales';render();const after=dashboardStats('RSD');return {saleId:sale.id,status:Store.get('inventory',part.id).status,unchanged:before.totalRevenue===after.totalRevenue&&before.realizedProfit===after.realizedProfit,pending:!!document.querySelector('.pn-pending-sales-panel [data-id="'+sale.id+'"]'),completed:!!document.querySelector('.pn-completed-sales-panel'),action:!!document.querySelector('[data-complete-pending-sale="'+sale.id+'"]')}})()`);
    check("LEDGER renders a separate pending-sales section without realizing its money",pending.status==='LISTED'&&pending.unchanged&&pending.pending&&pending.completed&&pending.action,JSON.stringify(pending));
    const ledgerLayout=await evaluate(`(()=>{const root=document.querySelector('[data-pn-ledger]'),tiles=[...root.querySelectorAll('.pn-sales-summary-cell')],positions=tiles.map(x=>Math.round(x.getBoundingClientRect().top)),style=getComputedStyle(root),table=root.querySelector('.pn-completed-sales-panel .table-scroll');return {tiles:tiles.length,sameRow:new Set(positions).size===1,background:style.backgroundColor,tableOverflow:getComputedStyle(table).overflowX,bodyOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}})()`);
    check("LEDGER shows six summary tiles in one row on desktop and keeps tables inside the page",ledgerLayout.tiles===6&&ledgerLayout.sameRow&&ledgerLayout.background==='rgb(16, 12, 22)'&&ledgerLayout.tableOverflow==='auto'&&!ledgerLayout.bodyOverflow,JSON.stringify(ledgerLayout));
    await evaluate(`document.getElementById('pn-cloud-gate')?.style.setProperty('display','none','important')`);
    const ledgerShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-ledger-1920.png"),Buffer.from(ledgerShot.data,"base64"));
    await evaluate(`document.getElementById('pn-cloud-gate')?.style.removeProperty('display')`);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:720,height:900,deviceScaleFactor:1,mobile:false});
    const ledgerMobile=await evaluate(`(()=>{const root=document.querySelector('[data-pn-ledger]'),tiles=[...root.querySelectorAll('.pn-sales-summary-cell')],columns=new Set(tiles.map(x=>Math.round(x.getBoundingClientRect().left))).size,table=root.querySelector('.pn-completed-sales-panel .table-scroll');return {columns,documentOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,tableScrollable:table.scrollWidth>table.clientWidth}})()`);
    check("LEDGER keeps its two-column summary and scrollable sale table on narrow screens",ledgerMobile.columns===2&&!ledgerMobile.documentOverflow&&ledgerMobile.tableScrollable,JSON.stringify(ledgerMobile));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const ledgerEmpty=await evaluate(`(()=>{state.filters.sales.q='no matching sale';render();const panel=document.querySelector('.pn-pending-sales-panel'),result={message:panel.querySelector('.pn-ledger-empty')?.textContent||'',table:!!panel.querySelector('table')};state.filters.sales.q='';render();return result})()`);
    check("LEDGER gives empty pending sales a compact state instead of an empty table",ledgerEmpty.message.includes('No sales waiting')&&!ledgerEmpty.table,JSON.stringify(ledgerEmpty));
    await evaluate(`document.querySelector('[data-complete-pending-sale="${pending.saleId}"]').click()`);
    const completionForm=await evaluate(`({open:!!document.querySelector('form[data-entity-form="sale"]'),state:document.querySelector('[name="saleState"]')&&document.querySelector('[name="saleState"]').value})`);
    check("pending sale completion opens a review form preselected COMPLETED",completionForm.open&&completionForm.state==='COMPLETED',JSON.stringify(completionForm));
    await evaluate(`document.querySelector('[data-close-modal]').click()`);

    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1100,height:800,deviceScaleFactor:1,mobile:false});
    await evaluate(`state.route='rigbuild';state.rigDraft=newRigDraft('BROWSER TEST');state.rigDraft.slots.CPU={kind:'PLANNED',catalogType:'CPU',label:'',cost:0,originalPrice:0,currency:'RSD'};state.rigDraft.slots.MOBO={kind:'PLANNED',catalogType:'MOBO',label:'ASRock B450M-HDV',cost:0,originalPrice:0,currency:'RSD'};state.rigDraft.slots.RAM={kind:'PLANNED',catalogType:'RAM',label:'Corsair Vengeance LPX',cost:0,originalPrice:0,currency:'RSD',ram:{technology:'DDR4',dimmType:'UDIMM',moduleCount:3,perModuleCapacity:8,speed:3200,casLatency:16}};state.rigDraft.slots.CASE={kind:'PLANNED',catalogType:'CASE',label:'Fractal Design Meshify 2',cost:0,originalPrice:0,currency:'RSD'};render()`);
    const responsive=await evaluate(`(()=>{const row=document.querySelector('.rig-slot-row'),style=getComputedStyle(row);return {overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,cols:style.gridTemplateColumns.split(' ').length}})()`);
    check("RIG BENCH stacks safely at 1100px without page clipping",!responsive.overflow&&responsive.cols>=2);
    const moboCanonical=await evaluate(`(()=>{const input=document.querySelector('[data-rig-catalog-item="MOBO"]'),row=input&&input.closest('.rig-slot-row'),status=document.querySelector('[data-bc-finding="MOBO_FORM_FACTOR"]');return {meta:row&&row.textContent,status:status&&status.dataset.bcLevel}})()`);
    check("RIG BENCH displays and checks canonical motherboard form factor",moboCanonical.meta.includes('FORM mATX · SOCKET AM4 · CHIPSET B450')&&moboCanonical.status==='PASS',JSON.stringify(moboCanonical));
    const ramV31=await evaluate(`(()=>{const row=document.querySelector('[data-rig-catalog-item="RAM"]').closest('.rig-slot-row'),modules=row.querySelector('[data-rig-ram-field="moduleCount"]'),rating=ramRating(state.rigDraft.slots.RAM.ram);return {v3:__PN_RAM_V3&&__PN_RAM_V3.version,v31:__PN_RAM_V31&&__PN_RAM_V31.version,three:Array.from(modules.options).some(o=>o.value==='3'),selected:modules.value,total:rating.totalCapacity,topology:rating.topologyScore,tier:rating.tier,warning:row.textContent.includes('Three-DIMM DDR4 is valid but asymmetric')}})()`);
    check("RIG BENCH loads RAM V3.1 with selectable and correctly scored three-DIMM DDR4",ramV31.v3==='PN_RAM_V3_2026'&&ramV31.v31==='PN_RAM_V3_1_2026'&&ramV31.three&&ramV31.selected==='3'&&ramV31.total===24&&ramV31.topology===75&&ramV31.tier==='RARE'&&ramV31.warning,JSON.stringify(ramV31));
    const matchedKit=await evaluate(`(()=>{let select=document.querySelector('[data-rig-ram-field="matchedKit"]');select.value='true';select.dispatchEvent(new Event('change',{bubbles:true}));const yes={stored:state.rigDraft.slots.RAM.ram.matchedKit,selected:document.querySelector('[data-rig-ram-field="matchedKit"]').value};select=document.querySelector('[data-rig-ram-field="matchedKit"]');select.value='false';select.dispatchEvent(new Event('change',{bubbles:true}));return{yes,stored:state.rigDraft.slots.RAM.ram.matchedKit,selected:document.querySelector('[data-rig-ram-field="matchedKit"]').value}})()`);
    check("RIG BENCH Matched Kit keeps both Yes and No selections after rerender",matchedKit.yes.stored===true&&matchedKit.yes.selected==='true'&&matchedKit.stored===false&&matchedKit.selected==='false',JSON.stringify(matchedKit));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const bloodworksVisual=await evaluate(`(()=>{const root=document.querySelector('.pn-rig-cmd[data-bloodworks-premium="v5"]'),row=document.querySelector('.rig-slot-row'),before=row&&getComputedStyle(row,'::after').content,count=document.querySelector('.pn-bw-bay-count'),body=document.querySelector('.pn-rig-cmd[data-rig-view="editor"] .bw-ws-main>.panel>.panel-body'),content=document.querySelector('.content'),labels=Array.from(document.querySelectorAll('.rig-slot-label')),storage=labels.find(x=>/^primary storage$/i.test(x.textContent.trim())),colors=labels.map(x=>getComputedStyle(x).color);return {root:!!root,bay:before,count:count&&count.textContent,layout:body&&getComputedStyle(body).display,rowColumns:row&&getComputedStyle(row).gridTemplateColumns.split(' ').length,uniqueColors:new Set(colors).size,storageWordSpacing:storage&&getComputedStyle(storage).wordSpacing,style:!!document.getElementById('pn-bloodworks-premium-v5'),overflow:content&&content.scrollWidth>content.clientWidth}})()`);
    check("BLOODWORKS workspace renders aligned component rows with no bay numbering, distinct component colors and normal word spacing",bloodworksVisual.root&&bloodworksVisual.style&&/configured/i.test(bloodworksVisual.count||'')&&!/BAY/.test(bloodworksVisual.bay||'')&&bloodworksVisual.layout==='block'&&bloodworksVisual.rowColumns>=5&&bloodworksVisual.uniqueColors>=8&&bloodworksVisual.storageWordSpacing==='0px'&&!bloodworksVisual.overflow,JSON.stringify(bloodworksVisual));
    const evidence=await evaluate(`(()=>{const part=(type,label)=>({kind:'PLANNED',catalogType:type,label,cost:0,originalPrice:0,currency:'RSD'}),r=newRigDraft('EVIDENCE TEST');r.slots.CPU=part('CPU','AMD Ryzen 5 3600');r.slots.GPU=part('GPU','NVIDIA GTX 1070 8GB');r.slots.MOBO=part('MOBO','ASRock B450M Pro4 R2.0');r.slots.RAM=Object.assign(part('RAM','Corsair Vengeance LPX 16GB (2x8GB) DDR4 3200MHz'),{ram:{moduleCount:2,perModuleCapacity:8,totalCapacity:16,speed:3200,casLatency:16}});r.slots.PSU=part('PSU','Montech CENTURY 550W');r.slots.CASE=Object.assign(part('CASE','Generic ATX Airflow Case'),{genericId:'generic-atx-airflow'});r.slots.COOLER=part('COOLER','AMD Wraith Stealth');r.slots.STORAGE=part('STORAGE','Samsung 850 EVO 120GB');state.rigDraft=r;render();const psu=document.querySelector('[data-bc-tile="psu"]'),fit=document.querySelector('[data-bc-tile="fit"]'),watt=document.querySelector('[data-bc-finding="PSU_WATTAGE"]'),conn=document.querySelector('[data-bc-finding="PSU_CONNECTORS"]'),mobo=document.querySelector('[data-bc-finding="MOBO_FORM_FACTOR"]'),gpu=document.querySelector('[data-bc-finding="GPU_CLEARANCE"]');return {verdict:document.querySelector('.pn-build-check').dataset.buildCheckVerdict,verification:document.querySelector('.pn-build-check').dataset.buildCheckVerification,psuText:psu.textContent,psuPass:psu.dataset.bcPass,psuUnknown:psu.dataset.bcUnverified,fitText:fit.textContent,fitPass:fit.dataset.bcPass,fitUnknown:fit.dataset.bcUnverified,watt:watt&&watt.dataset.bcLevel,conn:conn&&conn.dataset.bcLevel,mobo:mobo&&mobo.dataset.bcLevel,gpu:gpu&&gpu.dataset.bcLevel,gpuText:gpu&&gpu.textContent}})()`);
    check("PSU tile preserves six verified checks beside one connector unknown",evidence.psuPass==='6'&&evidence.psuUnknown==='1'&&evidence.psuText.includes('6 PASS / 1 UNVERIFIED')&&evidence.watt==='PASS'&&evidence.conn==='UNVERIFIED',JSON.stringify(evidence));
    check("FIT tile independently verifies motherboard, cooler and generic GPU envelope",evidence.fitPass==='3'&&evidence.fitUnknown==='0'&&evidence.mobo==='PASS'&&evidence.gpu==='PASS'&&evidence.gpuText.includes('generic envelope'),JSON.stringify(evidence));
    check("partial evidence keeps compatibility PASS while verification remains partial",evidence.verdict==='PASS'&&evidence.verification==='PARTIAL',JSON.stringify(evidence));
    await evaluate(`(()=>{const x=document.querySelector('[data-rig-catalog-item="CPU"]');x.value='3600';x.dispatchEvent(new Event('input',{bubbles:true}));return true})()`); await delay(250);
    const search=await evaluate(`({matches:document.querySelectorAll('[data-rig-catalog-choice="CPU"]').length,text:document.body.textContent})`);
    check("typing opens matching hardware results without arrow click",search.matches>0&&search.text.includes('Ryzen 5 3600'));
    await evaluate(`(()=>{const p=document.querySelector('[data-rig-slot-field="CPU.cost"]');p.focus();return {start:p.selectionStart,end:p.selectionEnd,value:p.value}})()`);
    await cdp.send("Input.insertText",{text:"3000"});
    const price=await evaluate(`document.querySelector('[data-rig-slot-field="CPU.cost"]').value`);
    check("zero-valued price input accepts normal replacement typing",price==="3000");
    await evaluate(`(()=>{render();const x=document.querySelector('[data-rig-field="expectedSalePrice"]');x.focus();x.setSelectionRange(0,x.value.length);window.__pnSaleNode=x;return true})()`);
    const saleSteps=[];
    for(const ch of "45000"){
      await cdp.send("Input.dispatchKeyEvent",{type:"keyDown",key:ch,code:"Digit"+ch,text:ch,unmodifiedText:ch,windowsVirtualKeyCode:48+Number(ch)});
      await cdp.send("Input.dispatchKeyEvent",{type:"keyUp",key:ch,code:"Digit"+ch,windowsVirtualKeyCode:48+Number(ch)});
      await delay(300);
      saleSteps.push(await evaluate(`(()=>{const x=document.querySelector('[data-rig-field="expectedSalePrice"]'),fresh=x!==window.__pnSaleNode;window.__pnSaleNode=x;return {value:x.value,start:x.selectionStart,end:x.selectionEnd,focused:document.activeElement===x,rerendered:fresh}})()`));
    }
    const saleState=await evaluate(`({stored:state.rigDraft.expectedSalePrice,expected:eurToRsd(45000)})`);
    check("RIG BENCH Expected Sale Price keeps caret through live rerenders while typing 4,5,0,0,0",saleSteps.map(s=>s.value).join()==="4,45,450,4500,45000"&&saleSteps.map(s=>s.start).join()==="1,2,3,4,5"&&saleSteps.every(s=>s.start===s.end&&s.focused&&s.rerendered)&&saleState.stored===saleState.expected,JSON.stringify({saleSteps,saleState}));
    const formattedMoney=await evaluate(`(()=>{state.rigDraft.expectedSalePrice=45000;state.rigDraft.estimatedMarketValue=45000;render();const sale=document.querySelector('[data-rig-field="expectedSalePrice"]'),market=document.querySelector('[data-rig-field="estimatedMarketValue"]');sale.value='45.000 RSD';sale.dispatchEvent(new Event('input',{bubbles:true}));market.value='45.000';market.dispatchEvent(new Event('input',{bubbles:true}));return {sale:state.rigDraft.expectedSalePrice,market:state.rigDraft.estimatedMarketValue,expected:displayValueToRsd(45000)}})()`);
    check("RIG BENCH preserves canonical value when editing preformatted 45.000 RSD",formattedMoney.sale===formattedMoney.expected&&formattedMoney.market===formattedMoney.expected,JSON.stringify(formattedMoney));
    const shot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    check("1920/1100 browser flow produces a valid rendered frame",!!shot.data&&shot.data.length>10000);
    const rlWs=await evaluate(`(()=>{document.querySelector('[data-route="roulette"]').click();const r=document.querySelector('.content.pn-r3-content[data-bw-rl]');if(!r)return {root:false};const cs=getComputedStyle(r),stats=[...document.querySelectorAll('.pn-r3-stats>div')].map(d=>Math.round(d.getBoundingClientRect().top)),steps=document.querySelectorAll('.pn-r3-stage-strip>div').length,mark=document.querySelector('.pn-r3-stage-strip>div>span'),spin=document.querySelector('[data-r3-spin-verdict]'),wheels=document.querySelectorAll('.pn-r3-wheel').length,lock=!!document.querySelector('.pn-rl-lock');return {root:true,bg:cs.backgroundColor,stats:stats.length,sameRow:new Set(stats).size===1,steps,mark:mark&&mark.textContent,wheels,lock,tab:document.querySelector('.pn-r3-tabs button').textContent,blessing:getComputedStyle(document.querySelector('.pn-roulette-blessing')).textTransform}})()`);
    check("THE ROULETTE wears the workspace style: solid ground, three equal figures in one row, numbered steps, both wheels kept, locked-wheel note",rlWs.root&&rlWs.bg==='rgba(16, 12, 22, 0.95)'&&rlWs.stats===3&&rlWs.sameRow&&rlWs.steps===5&&rlWs.mark==='1'&&rlWs.wheels>=2&&rlWs.lock&&rlWs.tab==='Chamber'&&rlWs.blessing==='none',JSON.stringify(rlWs));
    const rlWheel=await evaluate(`(()=>{const w=document.querySelector('.pn-r3-verdict-wheel');if(!w)return {wheel:false};const sh=w.closest('.pn-r3-wheel-shell');const pt=sh.querySelector('.pn-r3-pointer');const core=w.querySelector('.pn-r3-core');return {wheel:true,ms:window.PN_ROULETTE_SPIN_MS,turns:window.PN_ROULETTE_TURNS,dur:getComputedStyle(w).transitionDuration,rim:getComputedStyle(sh,'::before').content,studs:getComputedStyle(sh,'::after').content,gloss:!!sh.querySelector('.pn-rw-gloss'),clip:getComputedStyle(pt).clipPath!=='none',hub:getComputedStyle(core).backgroundImage.indexOf('radial-gradient')>=0,labels:w.querySelectorAll('.pn-r3-wheel-label').length,win:w.querySelectorAll('.pn-rw-win').length}})()`);
    check("THE ROULETTE wheel v2: slower spin (5.4s ease-out, 7 turns), studded rim, hub, pointer pennant, gloss; no winner marked before a spin",!!rlWheel&&rlWheel.wheel&&rlWheel.ms===5400&&rlWheel.turns===7&&rlWheel.dur==='5.4s'&&rlWheel.rim!=='none'&&rlWheel.studs!=='none'&&rlWheel.gloss&&rlWheel.clip&&rlWheel.hub&&rlWheel.labels===3&&rlWheel.win===0,JSON.stringify(rlWheel));
    const myRigWs=await evaluate(`(()=>{document.querySelector('[data-route="myrig"]').click();const r=document.querySelector('.content[data-bw-mr][data-mr2]');if(!r)return {root:false};const cs=getComputedStyle(r),tier=document.querySelector('.mr2-tile.is-filled .mr2-tier'),acc=document.querySelector('.mr2-lower .pn-myrig-acc-titles em');return {root:true,bg:cs.backgroundColor,heroTier:getComputedStyle(document.querySelector('.mr2-hero')).getPropertyValue('--t').trim(),tiles:document.querySelectorAll('.mr2-tile').length,tierText:tier&&tier.textContent,tierUpper:tier&&getComputedStyle(tier).textTransform,accs:document.querySelectorAll('.mr2-lower .pn-myrig-acc').length,accStatus:acc&&acc.textContent,radar:!!document.querySelector('.mr2-radar'),power:!!document.querySelector('.mr2-power b')}})()`);
    check("MY RIG v2: tier-lit hero with rig power and radar, 11 part tiles with tier pills, and the four live-status folds in the lower grid",myRigWs.root&&myRigWs.tiles===11&&/^[A-Z][a-z]+$/.test(myRigWs.tierText||'x')&&myRigWs.accs===4&&!!myRigWs.accStatus&&myRigWs.radar&&myRigWs.power&&!!myRigWs.heroTier,JSON.stringify(myRigWs));
    const myRigConsole=await evaluate(`(()=>{let writes=0;const op=Store.persist;Store.persist=function(){writes++;return op.apply(this,arguments)};state.route="myrig";render();render();const tabs=[...document.querySelectorAll("[data-mrc-tab]")].map(b=>b.getAttribute("data-mrc-tab"));const seen={};tabs.forEach(t=>{document.querySelector('[data-mrc-tab="'+t+'"]').click();const body=document.querySelector(".mrc-body");seen[t]=!!body&&body.textContent.trim().length>10&&document.querySelector('[data-mrc-tab="'+t+'"]').getAttribute("aria-selected")==="true";});document.querySelector('[data-mrc-tab="overview"]').click();Store.persist=op;return {tabs,seen,writes,plans:!!document.querySelector('.pn-myrig-acc[data-myrig-acc="plans"]')}})()`);
    check("MY RIG console: Overview, Performance, Value and Health tabs switch and show content; rendering writes nothing",myRigConsole.tabs.join()==="overview,performance,value,health"&&Object.values(myRigConsole.seen).every(Boolean)&&myRigConsole.writes===0&&myRigConsole.plans,JSON.stringify(myRigConsole));
    const rigList=await evaluate(`(()=>{const E=117.5,ids=[],P=(l,e)=>({kind:'PLANNED',label:l,cost:e*E,originalPrice:0,currency:'RSD'}),mk=(fam,v,sale,gpu)=>{const r=newRigDraft(fam);delete r.id;r.variantName=v;r.currency='EUR';r.slots.CPU=P('AMD Ryzen 5 5600',75);r.slots.GPU=P(gpu,140);r.expectedSalePrice=sale*E;const x=Store.insert('rigs',r);ids.push(x.id);return x};mk('RL SOLO','MAIN',526,'NVIDIA GeForce GTX 1080 Ti');mk('RL DUO','MAIN',600,'AMD Radeon RX 6700 XT');mk('RL DUO','ALT',400,'NVIDIA GeForce RTX 3060 12GB');state.route='rigbuild';state.rigDraft=null;state.rigFamilyView=null;render();const card=f=>document.querySelector('.rl-card[data-open-rig-family="'+f+'"]'),solo=card('RL SOLO'),duo=card('RL DUO');const out={table:!!document.querySelector('[data-rig-view=list] table'),solo:!!solo,soloAwards:solo?solo.querySelectorAll('.rl-award').length:-1,soloProfit:solo?solo.querySelector('.rl-metric[data-tone=ok] b').textContent:'',duoPills:duo?duo.querySelectorAll('.rl-variant').length:0,margin:duo?Array.from(duo.querySelectorAll('.rl-award.is-margin')).map(x=>x.closest('.rl-variant').querySelector('strong').textContent):[],how:!!document.querySelector('.pn-rig-how,.info-note')};solo&&solo.click();out.opened=(state.rigDraft&&state.rigDraft.family)||state.rigFamilyView||null;state.rigDraft=null;ids.forEach(id=>Store.remove?Store.remove('rigs',id):null);state.rigFamilyView=null;render();return out})()`);
    check("BLOODWORKS rig list: one card per rig, no award tags on a single-variant rig, one best-margin mark across variants, card opens the rig",!rigList.table&&rigList.solo&&rigList.soloAwards===0&&/311/.test(rigList.soloProfit)&&rigList.duoPills===2&&rigList.margin.length===1&&rigList.margin[0]==='MAIN'&&rigList.how&&rigList.opened==='RL SOLO',JSON.stringify(rigList));
    const allocUi=await evaluate(`(()=>{document.querySelector('[data-route="rigbuild"]').click();const d=newRigDraft('ALLOC UI');d.budget=eurToRsd(320);d.budgetCurrency='EUR';d.budgetRequired=true;d.slots.GPU={kind:'MANUAL',label:'GPU',cost:eurToRsd(120),originalPrice:0};state.rigDraft=d;render();const det=document.querySelector('[data-rig-alloc]');if(!det)return {panel:false};det.open=true;const type=(k,v)=>{const i=document.querySelector('[data-rig-alloc-input="'+k+'"]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))};type('GPU','110');type('CPU','50');const out={panel:true,chip:!!document.querySelector('[data-rig-alloc-chip]'),rows:document.querySelectorAll('[data-alloc-row]').length,head:Array.from(document.querySelectorAll('.pa-head span')).map(x=>x.textContent),saved:Math.round(state.rigDraft.budgetPlan.alloc.GPU),stat:document.querySelector('[data-live="s:alloc"]').textContent,total:document.querySelector('[data-live="total"]').textContent,summary:document.querySelector('[data-live="sum"]').textContent,financial:!!document.querySelector('.pa-intel'),status:!!document.querySelector('.pa-status'),bg:getComputedStyle(det).backgroundColor};type('GPU','abc');out.err=!!document.querySelector('[data-rig-alloc-input="GPU"][aria-invalid="true"]');out.kept=Math.round(state.rigDraft.budgetPlan.alloc.GPU);type('GPU','135');out.after=document.querySelector('[data-live="total"]').textContent;state.rigDraft=null;return out})()`);
    check("BLOODWORKS allocation shows category, editable amount, paid and left, and live allocation totals",allocUi.panel&&allocUi.chip&&allocUi.rows===9&&allocUi.head.join('|')==='Category|Allocated|Paid|Left'&&allocUi.saved===12925&&allocUi.stat.includes('160.00')&&allocUi.total.includes('160.00')&&allocUi.summary.includes('160.00')&&!allocUi.financial&&!allocUi.status&&allocUi.bg==='rgb(24, 19, 32)'&&allocUi.err&&allocUi.kept===12925&&allocUi.after.includes('185.00'),JSON.stringify(allocUi));
    await evaluate(`document.querySelector('[data-route="roadto"]').click();RoadTo.create({name:'Browser RTX 5090',category:'GPU',target:200000,refType:'catalog'});RoadTo.addFunds(Store.all('roadTo')[0].id,75000);render()`);
    const quest=await evaluate(`(()=>{const h1=document.querySelector('h1')&&document.querySelector('h1').textContent,feat=document.querySelector('.pn-roadto-feat');return {h1:h1,form:!!document.querySelector('[data-roadto-create]'),feat:!!feat,premium:feat&&feat.classList.contains('pn-rt-feature'),milestones:feat&&feat.querySelectorAll('.pn-rt-track>span').length}})()`);
    // The active quest is now pinned as the featured card at the top of its
    // own page too (not just the Dashboard widget), so .pn-roadto-feat is
    // expected here for the just-created ACTIVE quest.
    check("ROAD TO route opens a premium primary-target campaign with five milestones",/^road to$/i.test(quest.h1||'')&&quest.form&&quest.feat&&quest.premium&&quest.milestones===5,JSON.stringify(quest));
    const roadNavigation=await evaluate(`(()=>{
      const get=s=>document.querySelector(s);
      get('.rt-new-btn').click();
      const opened=get('#rt-create').open&&get('.rt-new-btn').getAttribute('aria-expanded')==='true';
      get('.rt-new-btn').click();
      const closed=!get('#rt-create').open;
      get('.pn-rt-feature [data-roadto-open]').click();
      const detail=!!get('.rt-body [data-roadto-add]');
      get('.pn-rt-back').click();
      return {opened,closed,detail,back:!!get('.pn-rt-feature')};
    })()`);
    check("ROAD TO header toggles the goal form and returns from funding details",Object.values(roadNavigation).every(Boolean),JSON.stringify(roadNavigation));
    // Exercise both views with synthetic savings goals and restore the test store immediately.
    const dock=await evaluate(`(async()=>{
      const art=new Image();
      art.src="assets/road-to-leviathan.webp";
      try {await art.decode()} catch (_) {return false}
      return art.naturalWidth===2600&&art.naturalHeight===600;
    })()`);
    check("ROAD TO decodes the full resolution Project Leviathan WebP",dock);
    const roadViews=await evaluate(`(()=>{
      const before=Store.load(),savedUI={...RoadToUI},g=Store.all('roadTo')[0];
      const route=ROUTES.find(r=>r.key==='roadto');
      const probe=document.createElement('section');probe.id='rt-probe';
      probe.style.cssText='position:fixed;inset:0 0 0 216px;z-index:10001;display:flex;flex-direction:column;background:#100c16;overflow:auto';
      try {
        Store._data={...before,roadTo:[]};
        RoadToUI.focusId=null;RoadToUI.newQuestOpen=false;RoadToUI.notice=null;
        probe.innerHTML=route.render();
        const empty=!!probe.querySelector('.pn-rt-empty h2');
        const goals=[{...g,name:'GeForce RTX 5090',primary:true},
          {...g,id:'cpu-goal',name:'Ryzen 7 9800X3D',category:'CPU',target:48000,saved:32000,primary:false},
          {...g,id:'ram-goal',name:'G.Skill Trident Z5 Neo 64GB DDR5',category:'RAM',target:28000,saved:7000,status:'PAUSED',primary:false},
          {...g,id:'drive-goal',name:'Samsung 990 PRO 4TB',category:'STORAGE',target:36000,saved:36000,primary:false}];
        Store._data={...before,roadTo:goals};
        const original=JSON.stringify(goals);
        RoadToUI.newQuestOpen=true;
        probe.innerHTML=route.render();
        const create=probe.innerHTML;
        const form=!!probe.querySelector('.rt-new-btn[aria-expanded="true"]')&&!!probe.querySelector('#rt-create[open] [data-roadto-create]');
        RoadToUI.newQuestOpen=false;probe.innerHTML=route.render();
        const overview=probe.innerHTML;
        const metrics=probe.querySelector('.rt-overview')?.textContent;
        const pct=probe.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow');
        const cards=probe.querySelectorAll('.pn-roadto-card').length;
        RoadToUI.focusId=g.id;
        const detail=route.render();
        document.body.append(probe);
        probe.views={overview,detail,create};
        return {empty,form,metrics,pct,cards,intact:original===JSON.stringify(goals)};
      } finally {Store._data=before;Object.assign(RoadToUI,savedUI)}
    })()`);
    check("ROAD TO presents new, paused and funded goals with matching balances",roadViews.empty&&roadViews.form&&roadViews.intact&&roadViews.cards===3&&roadViews.pct==='37.5'&&['75.000 RSD','125.000 RSD','200.000 RSD'].every(t=>roadViews.metrics?.includes(t)),JSON.stringify(roadViews));
    for(const view of ["overview","detail","create"]){
      await evaluate(`(()=>{const p=document.getElementById('rt-probe');p.innerHTML=p.views['${view}'];})()`);
      for(const width of [1440,1024,768,640,390,320,1920]){
        await cdp.send("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
        const bounds=await evaluate(`(()=>{
          const probe=document.getElementById('rt-probe');probe.style.left=innerWidth>760?'216px':'0';
          const r=probe.querySelector('[data-bw-rt]');
          if(!r)return {};
          const spill=[...probe.querySelectorAll('.topbar,.rt-scenery,.pn-rt-finance,.pn-roadto-card,.pn-rt-fund-form,.pn-rt-command,.pn-rt-presets,.pn-roadto-hist-row,.pn-rt-intel,.pn-roadto-form,.pn-roadto-frow')].filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className);
          const rect=el=>el.getBoundingClientRect();
          const header=probe.querySelector('.topbar');
          const clear=rect(header).bottom<=rect(r).top+1&&[...header.children].every(el=>rect(el).bottom<=rect(header).bottom+1);
          const separated=[...r.querySelectorAll('.pn-rt-marker')].every(el=>rect(el).bottom<rect(el.parentElement.querySelector('small')).top);
          return {clear,separated,inside:r.scrollWidth<=r.clientWidth+1,spill,detail:!!r.querySelector('.rt-body [data-roadto-add]'),art:getComputedStyle(r.querySelector('.rt-scenery')).backgroundImage.includes("road-to-leviathan.webp")};
        })()`);
        check("ROAD TO "+view+" fits at "+width+"px",bounds.clear&&bounds.separated&&bounds.inside&&bounds.art&&!bounds.spill.length&&bounds.detail===(view==="detail"),JSON.stringify(bounds));
      }
    }
    await evaluate("document.getElementById('rt-probe')?.remove()");
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const questDetail=await evaluate(`(()=>{RoadToUI.focusId=Store.all('roadTo')[0].id;render();const hero=document.querySelector('.pn-rt-hero');return {add:!!document.querySelector('[data-roadto-add]'),remove:!!document.querySelector('[data-roadto-remove-premium]'),target:!!document.querySelector('[data-roadto-save-strategy]'),history:document.body.textContent.includes('+75.000 RSD'),open:hero&&hero.querySelector('h2')&&hero.querySelector('h2').textContent,finance:document.querySelectorAll('.pn-rt-finance>div').length,intel:document.querySelectorAll('.pn-rt-intel>div').length,milestones:document.querySelectorAll('.pn-rt-track>span').length,settings:!!document.querySelector('.pn-rt-settings'),acquire:!!document.querySelector('[data-roadto-purchase]')}})()`);
    check("ROAD TO dossier shows finance, intelligence, milestones, compact funding and advanced settings",questDetail.add&&questDetail.remove&&questDetail.target&&questDetail.history&&questDetail.open.includes('Browser RTX 5090')&&questDetail.finance===3&&questDetail.intel>=4&&questDetail.milestones===5&&questDetail.settings&&questDetail.acquire,JSON.stringify(questDetail));
    const roadWs=await evaluate(`(()=>{const r=document.querySelector('.content.pn-rt-page[data-bw-rt]');if(!r)return {root:false};const cs=getComputedStyle(r),h=document.querySelector('.pn-rt-hero h2'),lab=document.querySelector('.pn-rt-finance span'),btn=document.querySelector('.pn-rt-command .btn-primary'),fill=document.querySelector('.pn-rt-track > i');return {root:true,bg:cs.backgroundColor,labelTransform:getComputedStyle(lab).textTransform,labelFont:getComputedStyle(lab).fontFamily.slice(0,10),label:lab.textContent,next:/next milestone/i.test((document.querySelector('.pn-rt-next')||{}).textContent||''),setdate:!!document.querySelector('[data-rt-setdate]'),btnBg:getComputedStyle(btn).backgroundImage,light:fill?getComputedStyle(fill,'::after').content:null}})()`);
    check("ROAD TO wears the workspace style: solid ground, sentence-case labels, flat buttons, next milestone and a set-date prompt",roadWs.root&&roadWs.bg==='rgb(16, 12, 22)'&&roadWs.labelTransform==='none'&&/^Secured$/.test(roadWs.label)&&roadWs.next&&roadWs.setdate&&roadWs.btnBg==='none'&&roadWs.light==='""',JSON.stringify(roadWs));
    await evaluate(`document.querySelector('[data-roadto-preset="5000"]').click()`);
    const questPreset=await evaluate(`({value:document.querySelector('[data-roadto-amt]').value,focused:document.activeElement===document.querySelector('[data-roadto-amt]')})`);
    check("ROAD TO quick-set presets fill and focus the contribution amount",questPreset.value==='5000'&&questPreset.focused,JSON.stringify(questPreset));
    await evaluate(`document.querySelector('[data-roadto-purchase]').click()`);
    const acquirePanel=await evaluate(`({open:!!document.querySelector('.pn-rt-acquire'),price:document.querySelector('[data-roadto-purchase-price]')?.value,date:document.querySelector('[data-roadto-purchase-date]')?.value,vault:!!document.querySelector('[data-roadto-purchase-vault]')})`);
    check("ROAD TO acquisition review captures actual price, date, source and optional Vault creation",acquirePanel.open&&acquirePanel.price==='200000'&&acquirePanel.date&&acquirePanel.vault,JSON.stringify(acquirePanel));
    await evaluate(`document.querySelector('[data-roadto-purchase-cancel]').click()`);
    const roadShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-road-to-1920.png"),Buffer.from(roadShot.data,"base64"));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:640,height:900,deviceScaleFactor:1,mobile:false});
    const roadMobile=await evaluate(`(()=>{const content=document.querySelector('.content'),hero=document.querySelector('.pn-rt-hero'),finance=document.querySelector('.pn-rt-finance'),intel=document.querySelector('.pn-rt-intel');return {overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,heroDirection:getComputedStyle(hero).flexDirection,financeCols:getComputedStyle(finance).gridTemplateColumns.split(' ').length,intelCols:getComputedStyle(intel).gridTemplateColumns.split(' ').length,inside:content.scrollWidth<=content.clientWidth}})()`);
    check("ROAD TO remains a bounded single-column dossier on mobile",!roadMobile.overflow&&roadMobile.heroDirection==='column'&&roadMobile.financeCols===1&&roadMobile.intelCols===2&&roadMobile.inside,JSON.stringify(roadMobile));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`document.querySelector('[data-route="myrig"]').click();MyRig.ensure();render()`);
    const rig=await evaluate(`(()=>{const h1=document.querySelector('h1')&&document.querySelector('h1').textContent;return {h1:h1,hero:!!document.querySelector('.mr2-hero[data-myrig-hero] [data-myrig-name]'),loadout:document.body.textContent.includes('Core hardware')&&document.querySelectorAll('.mr2-tile[data-myrig-slot-edit]').length===11,compat:!!document.querySelector('[data-myrig-compat]')}})()`);
    check("MY RIG route opens the LEVIATHAN personal rig page",rig.h1==='MY RIG'&&rig.hero&&rig.loadout&&rig.compat,JSON.stringify(rig));
    await evaluate(`document.querySelector('[data-myrig-slot-edit="MOBO"]').click();document.querySelector('[data-myrig-catalog-search]').focus()`);
    await cdp.send("Input.insertText",{text:"b"});
    const oneLetter=await evaluate(`(()=>{const x=document.querySelector('[data-myrig-catalog-search]');return {value:x&&x.value,focused:document.activeElement===x}})()`);
    await cdp.send("Input.insertText",{text:"4"});
    await cdp.send("Input.insertText",{text:"5"});
    await cdp.send("Input.insertText",{text:"0"});
    await delay(150);
    const uninterruptedSearch=await evaluate(`(()=>{const x=document.querySelector('[data-myrig-catalog-search]');return {value:x&&x.value,focused:document.activeElement===x,matches:document.querySelectorAll('[data-myrig-catalog-pick]').length}})()`);
    check("MY RIG catalog search keeps focus and accepts uninterrupted typing",oneLetter.value==='b'&&oneLetter.focused&&uninterruptedSearch.value==='b450'&&uninterruptedSearch.focused&&uninterruptedSearch.matches>0,JSON.stringify({oneLetter,uninterruptedSearch}));
    await evaluate(`document.querySelector('[data-myrig-cancel-slot]').click()`);
    await evaluate(`MyRig.setSlot('GPU',{label:'NVIDIA RTX 3080 10GB',specs:'10 GB GDDR6X',purchasePrice:94000,purchaseDate:'2026-01-15',notes:'',vaultId:null});MyRig.setResale(132000);render()`);
    const rigVal=await evaluate(`(()=>{const s=document.querySelector('[data-myrig-slot="GPU"]');return !!s&&s.textContent.includes('NVIDIA RTX 3080 10GB')&&!document.querySelector('[data-myrig-value]')})()`);
    check("MY RIG slot persists in the live ledger with no value panel",rigVal);
    await delay(300);
    const questsEmpty=await evaluate(`(()=>{document.querySelector('[data-route="quests"]').click();return {route:state.route,main:!!document.querySelector('.q-section-main .q-empty'),side:!!document.querySelector('.q-section-side .q-empty'),archive:!!document.querySelector('.q-archive-toggle'),count:Store.all('quests').length,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth}})()`);
    check("QUESTS opens as an empty private journal with MAIN and SIDE sections",questsEmpty.route==='quests'&&questsEmpty.main&&questsEmpty.side&&questsEmpty.archive&&questsEmpty.count===0&&!questsEmpty.overflow,JSON.stringify(questsEmpty));
    await evaluate(`(()=>{const gate=document.getElementById('pn-cloud-gate');if(gate)gate.style.setProperty('display','none','important')})()`);
    const emptyShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-quests-empty-1920.png"),Buffer.from(emptyShot.data,"base64"));
    const dailyReminder=await evaluate(`(()=>{const ledger=Store.load(),prior=ledger.quests,day=PN_QUESTS.dayKey(),q={id:'daily-reminder-probe',title:'Daily probe',category:'DAILY',daily:true,dailyDay:day,status:'ACTIVE',subObjectives:[{id:'step',title:'One set',done:false}]};ledger.quests=[q];render();const nav=()=>document.querySelector('[data-route="quests"]'),pending=nav().classList.contains('pn-daily-pending')&&getComputedStyle(nav().querySelector('.pn-nav-symbol')).animationName==='pnDailyQuestPulse';q.subObjectives[0].done=true;render();const turnIn=nav().classList.contains('pn-daily-pending');q.status='COMPLETED';render();const finished=!nav().classList.contains('pn-daily-pending');ledger.quests=prior;render();return {pending,turnIn,finished,cleared:!nav().classList.contains('pn-daily-pending')}})()`);
    check("daily quest icon pulses until the owner completes the quest",Object.values(dailyReminder).every(Boolean),JSON.stringify(dailyReminder));
    const questJourney=await evaluate(`(()=>{const click=(sel)=>{const el=document.querySelector(sel);if(!el)throw Error('Missing '+sel);el.click()};const submit=(sel,values)=>{const form=document.querySelector(sel);if(!form)throw Error('Missing '+sel);for(const [key,value] of Object.entries(values))form.elements.namedItem(key).value=value;form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))};const money=JSON.stringify({treasury:Store.load().treasury,inventory:Store.load().inventory,sales:Store.load().sales,rigs:Store.load().rigs,roadTo:Store.load().roadTo});click('[data-q-action="new"]');const createFocused=document.activeElement===document.querySelector('[data-q-form="create"] [name="title"]');submit('[data-q-form="create"]',{title:'Finish a personal milestone',category:'MAIN'});const main=PN_QUESTS.active('MAIN')[0];submit('[data-q-form="step-add"]',{title:'First action'});const stepFocused=document.activeElement===document.querySelector('[data-q-form="step-add"] [name="title"]');submit('[data-q-form="step-add"]',{title:'Second action'});let first=main.subObjectives[0].id,second=main.subObjectives[1].id;document.querySelector('[data-q-check="'+first+'"]').click();document.querySelector('[data-q-check="'+second+'"]').click();const manual=main.status==='ACTIVE'&&PN_QUESTS.progress(main).done===2;click('[data-q-action="edit"]');submit('[data-q-form="edit"]',{title:'Finish a personal milestone',category:'SIDE',description:'A private ambition.',deadline:'2027-04-01'});const side=PN_QUESTS.active('SIDE')[0],edited=side.id===main.id&&side.description==='A private ambition.'&&side.deadline==='2027-04-01';click('[data-q-action="complete"]');const archived=Store.all('quests')[0].status==='COMPLETED';click('[data-q-action="archive"]');const archiveVisible=!!document.querySelector('.q-archive-list .q-card');click('[data-q-action="reopen"]');const reopened=PN_QUESTS.active('SIDE').length===1;const finances=money===JSON.stringify({treasury:Store.load().treasury,inventory:Store.load().inventory,sales:Store.load().sales,rigs:Store.load().rigs,roadTo:Store.load().roadTo});return {manual,edited,archived,archiveVisible,reopened,finances,route:state.route,createFocused,stepFocused}})()`);
    check("QUESTS browser flow creates, tracks, edits, archives and reopens without financial mutation",Object.values(questJourney).every(Boolean),JSON.stringify(questJourney));
    const failedQuestSave=await evaluate(`(()=>{const old=Store.persist,count=PN_QUESTS.list().length;document.querySelector('[data-q-action="new"]').click();const form=document.querySelector('[data-q-form="create"]'),field=form.elements.namedItem('title');field.value='Keep my draft';Store.persist=()=>false;form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));const kept=field.isConnected&&field.value==='Keep my draft',notice=document.querySelector('.q-notice')?.textContent||'',unchanged=PN_QUESTS.list().length===count;Store.persist=old;document.querySelector('[data-q-action="cancel-new"]').click();return {kept,notice:notice.includes('could not be saved'),unchanged}})()`);
    check("QUESTS failed save shows an inline warning and keeps the typed draft",Object.values(failedQuestSave).every(Boolean),JSON.stringify(failedQuestSave));
    await evaluate(`(()=>{document.querySelector('.q-archive-toggle').click();document.querySelector('.q-section-side .q-title').click()})()`);
    const failedStepSave=await evaluate(`(()=>{const input=document.querySelector('.q-detail [data-q-check]'),before=input.checked,old=Store.persist;Store.persist=()=>false;input.click();const reverted=input.isConnected&&input.checked===before,notice=!!document.querySelector('.q-notice');Store.persist=old;return {reverted,notice}})()`);
    check("QUESTS failed sub-objective save restores the checkbox",Object.values(failedStepSave).every(Boolean),JSON.stringify(failedStepSave));
    await evaluate(`(()=>{document.querySelector('.q-detail [data-q-check]').click();document.querySelector('.q-detail [data-q-check]').click()})()`);
    await delay(300);
    const questShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-quests-active-1920.png"),Buffer.from(questShot.data,"base64"));
    const questControls=await evaluate(`(()=>{const compact=!document.querySelector('.q-detail [data-q-action="up"]')&&!document.querySelector('.q-detail [data-q-action="down"]');document.querySelector('.q-section-side .q-chevron').click();const collapsed=!document.querySelector('.q-detail .q-card-body');document.querySelector('.q-section-side .q-chevron').click();const expanded=!!document.querySelector('.q-detail .q-card-body');document.querySelector('.q-detail [data-q-action="edit"]').click();const editFocused=document.activeElement===document.querySelector('.q-detail [data-q-form="edit"] [name="title"]');document.querySelector('.q-detail [data-q-action="cancel-edit"]').click();return{compact,collapsed,expanded,editFocused}})()`);
    check("QUESTS keeps single-card controls compact and supports keyboard-focused editing",Object.values(questControls).every(Boolean),JSON.stringify(questControls));
    const pushupTracker=await evaluate(`(()=>{const ledger=Store.load(),prior=ledger.quests,day=PN_QUESTS.dayKey(),q={id:'daily-pushup-browser-probe',title:'50 pushups',category:'DAILY',daily:true,dailyDay:day,status:'ACTIVE',subObjectives:Array.from({length:5},(_,i)=>({id:'pushup-'+i,title:'Set '+(i+1)+' - 10 pushups',done:i<3}))};ledger.quests=[q];render();document.querySelector('.q-section-daily .q-title').click();const start=document.querySelector('.q-reps-head strong')?.textContent.replace(/\s+/g,' ').trim();const form=document.querySelector('[data-q-form="reps"]');form.elements.namedItem('amount').value='6';form.requestSubmit(form.querySelector('button[value="add"]'));const live=Store.all('quests')[0],head=Array.from(document.querySelectorAll('.q-reps-head strong'),x=>x.textContent.replace(/\s+/g,' ').trim()),partial=live.subObjectives[3].count,manual=live.status==='ACTIVE';window.__pushupProbePrior=prior;return {start,head,partial,manual,form:!!document.querySelector('[data-q-form="reps"]'),daily:live.dailyCounts}})()`);
    check("QUESTS browser tracker counts three sets plus six partial pushups",pushupTracker.start==='30'&&pushupTracker.head[0]==='36'&&pushupTracker.head[1]==='36 / 50'&&pushupTracker.partial===6&&pushupTracker.manual&&pushupTracker.form,JSON.stringify(pushupTracker));
    const pushupHistory=await evaluate(`(()=>{const q=Store.all('quests')[0],old=new Date();old.setDate(old.getDate()-2);const day=PN_QUESTS.dayKey(old);q.dailyHistory=[day];Store.persist();render();const history=document.querySelector('.q-reps-history');history.open=true;const unknown=history.textContent.includes('Count not logged');const form=history.querySelector('[data-q-form="past-reps"]');form.elements.namedItem('day').value=day;form.elements.namedItem('count').value='23';form.requestSubmit();const row=Store.all('quests')[0].dailyCounts.find(x=>x.day===day),total=Array.from(document.querySelectorAll('.q-reps-head strong'),x=>x.textContent.replace(/\s+/g,' ').trim())[0],today=PN_QUESTS.repsOf(Store.all('quests')[0]).done,open=document.querySelector('.q-reps-history').open;return {unknown,count:row&&row.count,total,today,open}})()`);
    check("QUESTS can backfill a past completed day without inventing its count",pushupHistory.unknown&&pushupHistory.count===23&&pushupHistory.total==='59'&&pushupHistory.today===36&&pushupHistory.open,JSON.stringify(pushupHistory));
    await evaluate(`document.querySelectorAll('.q-banner').forEach(el=>el.remove())`);
    await delay(300);
    const pushupShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-quests-pushups-1920.png"),Buffer.from(pushupShot.data,"base64"));
    await evaluate(`document.querySelector('.q-reps-history').scrollIntoView({block:'center'})`);
    await delay(300);
    const historyShot=await cdp.send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-quests-past-pushups-1920.png"),Buffer.from(historyShot.data,"base64"));
    await evaluate(`(()=>{Store.load().quests=window.__pushupProbePrior;delete window.__pushupProbePrior;render();document.querySelector('.q-section-side .q-title').click()})()`);
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:640,height:900,deviceScaleFactor:1,mobile:false});
    const questMobile=await evaluate(`({overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,inside:document.querySelector('.pn-quests').scrollWidth<=document.querySelector('.pn-quests').clientWidth,step:!!document.querySelector('.q-detail [data-q-form="step-add"]')})`);
    check("QUESTS stays usable in a narrow viewport",!questMobile.overflow&&questMobile.inside&&questMobile.step,JSON.stringify(questMobile));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const expeditionLink=await evaluate(`(async()=>{state.route='radar';render();const U=PN_RADAR_UI,before=U.ads.length,ledger=JSON.stringify(Store.load()),box=document.querySelector('[data-rd-input]');box.value='https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/pretraga?priceTo=150&currency=eur&condition=used&order=price%20desc&page=1';box.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-rd-go]').click();await new Promise(r=>setTimeout(r,120));const h=Object.values(U.hunt().hunts).find(x=>x.name.includes('Graphics cards')&&x.name.includes('€150'));return {saved:!!h,empty:!!document.querySelector('.rd-expedition'),unchanged:U.ads.length===before,ledger:JSON.stringify(Store.load())===ledger,status:U.status}})()`);
    check("RADAR saves a pasted search as an expedition without fetching ads or changing the ledger",expeditionLink.saved&&expeditionLink.empty&&expeditionLink.unchanged&&expeditionLink.ledger&&expeditionLink.status.includes('link alone contains no ads'),JSON.stringify(expeditionLink));
    const radarAds="[['900000901','Sapphire RX 6600 8GB','245 €'],['900000902','GTX 1060 6GB','62 €'],['900000903','RX 570 8GB','30 €']].map(a=>'<div><a href=\"https://www.kupujemprodajem.com/kompjuteri-desktop/graficke-kartice/x/oglas/'+a[0]+'\">'+a[1]+'</a><div>Novi Sad</div><div>Ispravna kartica</div><div>'+a[2]+'</div><div>pre 2 dana</div></div>').join('')";
    const radarState="const last=()=>new Promise(r=>{const q=indexedDB.open('profitnode_radar',1);q.onsuccess=()=>{const g=q.result.transaction('kv').objectStore('kv').get('last');g.onsuccess=()=>{r(g.result||null);q.result.close()}}});";
    const reload=async()=>{const w=loadedPromise();await cdp.send("Page.reload");await w;await delay(1600);await evaluate("loadHardwareCatalog().then(()=>true)");await delay(700)};
    const radarSweep=await evaluate(`(async()=>{${radarState}state.route='radar';render();const ta=document.querySelector('[data-rd-input]');PN_RADAR_UI.html='';ta.value=${radarAds};ta.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-rd-go]').click();for(let i=0;i<60&&(PN_RADAR_UI.busy||!PN_RADAR_UI.out);i++)await new Promise(r=>setTimeout(r,100));await new Promise(r=>setTimeout(r,300));const saved=await last();const shut=Array.from(document.querySelectorAll('[data-rd-group]'),x=>[x.dataset.rdGroup,x.getAttribute('aria-expanded')]);document.querySelectorAll('[data-rd-group][aria-expanded="false"]').forEach(x=>document.querySelector('[data-rd-group="'+x.dataset.rdGroup+'"]').click());document.querySelectorAll('[data-rd-expand]').forEach((x,i,all)=>{const k=x.getAttribute('data-rd-expand');if(!PN_RADAR_UI.open[k])document.querySelector('[data-rd-expand="'+k+'"]').click()});return{n:PN_RADAR_UI.out&&PN_RADAR_UI.out.results.length,saved:saved&&saved.ads.length,ls:localStorage.getItem('profitnode_radar_last_v1'),shut,clear:document.querySelectorAll('.rd-bar [data-rd-clear]').length,deals:Array.from(document.querySelectorAll('.rd-profit'),x=>x.textContent),bar:document.querySelectorAll('.rd-controls input,.rd-controls select').length,open:Array.from(document.querySelectorAll('[data-rd-panel]'),x=>x.dataset.rdPanel),noise:/Full ad scanned|Condition unverified|seller claim only/i.test(Array.from(document.querySelectorAll('.rd-tag'),x=>x.textContent).join(' ')),tags:Array.from(document.querySelectorAll('.rd-tag'),x=>x.textContent),offers:PN_RADAR_UI.out.results.map(r=>[r.hardwareName,r.offer&&r.offer.maxRsd,!!r.noOffer]),text:Array.from(document.querySelectorAll('.rd-why'),x=>x.textContent).join(' ')}})()`);
    check("RADAR sweeps in the page and keeps the sweep out of localStorage",radarSweep&&radarSweep.n===3&&radarSweep.saved===3&&radarSweep.ls===null,JSON.stringify(radarSweep).slice(0,400));
    const eccRam=await evaluate(`(()=>{const r=PN_RADAR_ENGINE.analyze([{title:'8GB DDR4',desc:'Na prodaju ECC RDIMM DDR4 serverske RAM memorije',priceRaw:'15 EUR',categoryHint:'RAM'}]).results[0];return {grade:r&&r.grade,warning:r&&r.flags.includes('SERVER_RAM'),market:r&&r.marketRsd}})()`);
    check("RADAR reads Serbian ECC RDIMM in the full ad and marks it JUNK before pricing",eccRam.grade==="JUNK"&&eccRam.warning&&eccRam.market===null,JSON.stringify(eccRam));
    check("RADAR splits ads by tier, says how good each deal is and keeps the bar simple",radarSweep&&radarSweep.shut.length>0&&radarSweep.shut.every(x=>/^(GOD|S|A|B|UNRATED)$/.test(x[0]))&&radarSweep.shut[0][1]==="true"&&radarSweep.clear===1&&radarSweep.deals.length>0&&radarSweep.deals.every(x=>/^(\d+% (below|above)|normal price|—)$/.test(x))&&radarSweep.bar===2&&radarSweep.open.join()==="paste,more"&&!radarSweep.noise,JSON.stringify(radarSweep));
    check("RADAR explains where the normal price comes from",radarSweep&&radarSweep.text.includes("Where the normal price comes from"),JSON.stringify(radarSweep&&radarSweep.offers));
    const radarPicks=await evaluate(`(async()=>{const w=()=>new Promise(r=>setTimeout(r,60)),U=PN_RADAR_UI,q=s=>document.querySelector(s),groups=()=>Array.from(document.querySelectorAll('[data-rd-group]'),x=>x.dataset.rdGroup+x.querySelector('em').textContent),led=JSON.stringify(Store.load());
      const id='900000901',r={};q('.rd-no[data-id="'+id+'"]').click();await w();r.hidden=!q('.rd-no[data-id="'+id+'"]')&&U.hunt().picks[id].s==='NO';r.undoShown=!!q('[data-rd-status] [data-rd-undo]');q('[data-rd-undo]').click();await w();r.back=!!q('.rd-no[data-id="'+id+'"]');
      if(!q('[data-rd-pick="MESSAGED"][data-id="'+id+'"]'))q('[data-rd-expand="'+id+'"]').click();q('[data-rd-pick="MESSAGED"][data-id="'+id+'"]').click();await w();r.waiting=groups();
      U.groups.WAITING=true;render();if(!q('[data-rd-paid][data-id="'+id+'"]'))q('[data-rd-expand="'+id+'"]').click();const f=q('[data-rd-paid][data-id="'+id+'"]');f.value='18.500 din';f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));await w();const p=U.hunt().picks[id];r.paid=p.paidRsd;r.key=p.key;r.gone=!q('.rd-no[data-id="'+id+'"]');
      q('[data-rd-panel="more"]').click();const fix=q('[data-rd-paidfix="'+id+'"]');fix.value='150 €';fix.dispatchEvent(new Event('change',{bubbles:true}));await w();r.fixed=U.hunt().picks[id].paidRsd;r.grade=U.hunt().picks[id].grade;const oc=q('.rd-outcome');r.outcome=oc?oc.textContent:'';const rec=q('.rd-record');r.record=rec?rec.textContent:'';q('[data-rd-unpick="'+id+'"]').click();await w();r.removed=!!q('.rd-no[data-id="'+id+'"]');q('[data-rd-panel="more"]').click();U.groups={};
      r.ledger=JSON.stringify(Store.load())===led;return r})()`);
    check("RADAR hides, undoes, messages and buys an ad, corrects the price paid, follows the purchase and never touches the ledger",radarPicks&&radarPicks.hidden&&radarPicks.undoShown&&radarPicks.back&&radarPicks.waiting.includes("WAITING1")&&radarPicks.paid===18500&&/^gpu:/.test(radarPicks.key)&&radarPicks.gone&&radarPicks.fixed===17625&&radarPicks.removed&&radarPicks.ledger&&/^(GOD|S|A|B)$/.test(radarPicks.grade)&&/not in Parts Vault yet$/.test(radarPicks.outcome)&&/^Bought through RADAR: 1/.test(radarPicks.record),JSON.stringify(radarPicks));
    const radarSince=await evaluate(`(()=>{const U=PN_RADAR_UI,H=U.hunt(),q=s=>document.querySelector(s),rs=U.out.results.filter(r=>r.id&&r.track),a=rs[0],b=rs[1],keep={w:JSON.stringify(H.watch),g:JSON.stringify(H.gone||null),t:a.track,s:U.status};
      U.status='';H.watch[a.id]={id:a.id,price:1,added:H.lastSweep,lastSeen:H.lastSweep};H.watch[b.id]={id:b.id,price:1,added:H.lastSweep,lastSeen:H.lastSweep};a.track=Object.assign({},a.track,{drop:{fromRsd:(a.priceRsd||0)+1000}});H.gone=Object.assign({},H.gone,{[b.id]:{id:b.id,at:H.lastSweep,removed:false}});render();
      const text=(q('[data-rd-status]')||{}).textContent||'';H.watch=JSON.parse(keep.w);if(keep.g==='null')delete H.gone;else H.gone=JSON.parse(keep.g);a.track=keep.t;U.status=keep.s;render();return text})()`);
    check("RADAR's sweep line says what changed on watched ads since last time",/1 watched ad is cheaper · 1 watched ad has probably sold$/.test(radarSince||""),radarSince);
    const radarLowball=await evaluate(`(()=>{const U=PN_RADAR_UI,H=U.hunt(),q=s=>document.querySelector(s),keep=JSON.stringify(H.picks),at=new Date().toISOString();
      [[10000,7000,6500],[10000,7000,7000],[10000,7000,8000]].forEach(([ask,offer,paid],i)=>{H.picks['80000000'+i]={s:'BOUGHT',at,hw:'Test part '+i,title:'Test part '+i,askRsd:ask,offerMaxRsd:offer,paidRsd:paid}});
      U.panel='more';render();const text=Array.from(document.querySelectorAll('.rd-panel .rd-hint')).map(x=>x.textContent).join(' | ');H.picks=JSON.parse(keep);U.panel=null;render();return text})()`);
    check("RADAR compares LOWBALL suggestions with what was paid, as text only",/Lowball suggestions: you paid at or under the suggestion in 2 of 3 buys./.test(radarLowball||""),radarLowball);
    const radarSide=await evaluate(`(()=>{const U=PN_RADAR_UI,q=s=>document.querySelector(s),key=k=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:k,bubbles:true,cancelable:true}));U.sel=null;U.groups={GOD:true,S:true,A:true,B:true,UNRATED:true};render();const rows=Array.from(document.querySelectorAll('.rd-row'),x=>x.getAttribute('data-key')),r={rows:rows.length,first:U.sel===rows[0],inline:document.querySelectorAll('.rd-detail').length};key('ArrowDown');r.next=U.sel===rows[Math.min(1,rows.length-1)];r.marked=document.querySelectorAll('.rd-row.is-sel').length;const f=q('[data-rd-side] [data-rd-paid]');f.value='4321';f.focus();q('[data-rd-group]:last-of-type').click();r.typed=q('[data-rd-side] [data-rd-paid]').value==='4321';q('[data-rd-group]:last-of-type').click();const s=U.sel;q('[data-rd-side] [data-rd-paid]').focus();q('[data-rd-side] [data-rd-paid]').dispatchEvent(new KeyboardEvent('keydown',{key:'x',bubbles:true,cancelable:true}));r.safe=U.sel===s;return r})()`);
    check("RADAR keeps the chosen ad open beside the list, moves with the arrows and ignores shortcuts while typing",radarSide&&radarSide.first&&radarSide.next&&radarSide.marked===1&&radarSide.inline===0&&radarSide.typed&&radarSide.safe,JSON.stringify(radarSide));
    const radarDeal=await evaluate(`(()=>{const U=PN_RADAR_UI,E=PN_RADAR_ENGINE,q=s=>document.querySelector(s),id='900000901',x=U.out.results.find(v=>v.id===id),keep=Object.assign({},x),r={},show=o=>{Object.keys(x).forEach(k=>delete x[k]);Object.assign(x,keep,o||{});U.sel=id;render();return q('[data-rd-ev]').textContent};U.groups={};
      r.listing=show();r.saving=E.savingOf(x);r.want=Math.round(Math.abs(r.saving)/x.marketRsd*100)+'% above';r.deal=q('[data-rd-deal]').textContent;r.row=q('tr[data-key="'+id+'"] .rd-profit').textContent;r.figs=Array.from(document.querySelectorAll('.rd-figures em'),e=>e.textContent).join();r.max=document.querySelectorAll('.rd-figures strong')[2].textContent===formatMoney(x.offer.maxRsd);r.claim=!!q('[data-rd-cond]');r.folded=!q('[data-rd-facts]').open;r.words=/you save/i.test(q('.content[data-bw-radar]').textContent);const b=q('[data-rd-side]');r.fits=b.scrollWidth<=b.clientWidth;r.extra=/needs inspection|ready to contact|no current build|record what you checked|\\bpass\\b/i.test(q('.content[data-bw-radar]').textContent);
      r.final=show({gradeStatus:'FINAL',deepStatus:'VERIFIED',deepScannedAt:new Date().toISOString()});r.stale=show({deepStatus:'STALE'});r.failed=show({deepStatus:'INCOMPLETE'});r.changed=show({deepStatus:'PRICE_MISMATCH'});show({flags:keep.flags.concat('REPAIRED'),concern:{kind:'REPAIRED',said:'reball'}});r.repaired=q('[data-rd-cond]').textContent;r.note=q('tr[data-key="'+id+'"] .rd-tag').textContent;show();return r})()`);
    check("RADAR says how far from normal a price is, with the most to pay and no labels or forms",radarDeal&&radarDeal.saving<0&&radarDeal.row===radarDeal.want&&radarDeal.deal.startsWith(radarDeal.want+" normal")&&radarDeal.figs==="Asking,Normal,Most to pay"&&radarDeal.max&&radarDeal.folded&&!radarDeal.words&&radarDeal.fits&&!radarDeal.extra,JSON.stringify(radarDeal));
    check("RADAR shows how much was read, warns about a real concern and repeats no seller claims",radarDeal&&radarDeal.listing==="Full ad not read yet"&&radarDeal.final==="Full ad read"&&/24 h/.test(radarDeal.stale)&&/could not be read/.test(radarDeal.failed)&&/Price changed/.test(radarDeal.changed)&&!radarDeal.claim&&/reball/.test(radarDeal.repaired)&&radarDeal.note==="Repaired",JSON.stringify(radarDeal));
    const radarTiers=await evaluate(`(()=>{const U=PN_RADAR_UI,E=PN_RADAR_ENGINE;U.groups={GOD:true,S:true,A:true,B:true,UNRATED:true,JUNK:true};render();const rows=Array.from(document.querySelectorAll('.rd-row'));const res=U.out.results;let deal=0,hw=0,mismatch=0;rows.forEach(tr=>{const x=res.find(v=>String(v.id)===tr.getAttribute('data-key'));if(!x)return;const st=tr.querySelector('.rd-stamp');if(st&&st.classList.contains('g-'+x.grade))deal++;else mismatch++;const t=E.qualityTier(x),b=tr.querySelector('.rd-hw');if(t==='OTHER'?!b:b&&b.classList.contains('h-'+t))hw++;});U.groups={};render();return {rows:rows.length,deal,hw,mismatch}})()`);
    check("RADAR: the big letter is the deal grade (asking vs normal), the HW badge is the hardware tier",radarTiers&&radarTiers.rows>0&&radarTiers.deal===radarTiers.rows&&radarTiers.hw===radarTiers.rows&&radarTiers.mismatch===0,JSON.stringify(radarTiers));
    const radarName=await evaluate(`(()=>{const U=PN_RADAR_UI,x=U.out.results.find(r=>r.hardwareName),old=x.hardwareName;U.groups={GOD:true,S:true,A:true,B:true,UNRATED:true,JUNK:true};x.hardwareName='NVIDIA GeForce GTX 1080 Ti 11GB Founders Edition premium graphics card';render();const el=Array.from(document.querySelectorAll('.rd-row .rd-name')).find(n=>n.textContent===x.hardwareName),css=el&&getComputedStyle(el),ok=!!el&&css.whiteSpace==='normal'&&css.textOverflow!=='ellipsis'&&el.scrollHeight>parseFloat(css.lineHeight)*1.5&&el.scrollWidth<=el.clientWidth+1;x.hardwareName=old;render();return{ok,lines:el&&el.scrollHeight/parseFloat(css.lineHeight),width:el&&el.clientWidth}})()`);
    check("RADAR shows complete long model names on wrapped lines",radarName&&radarName.ok,JSON.stringify(radarName));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1280,height:900,deviceScaleFactor:1,mobile:false});
    const radarNarrowName=await evaluate(`(()=>{const U=PN_RADAR_UI,x=U.out.results.find(r=>r.hardwareName),old=x.hardwareName;x.hardwareName='NVIDIA GeForce GTX 1080 Ti 11GB Founders Edition premium graphics card';render();const el=Array.from(document.querySelectorAll('.rd-row .rd-name')).find(n=>n.textContent===x.hardwareName),css=el&&getComputedStyle(el),ok=!!el&&css.whiteSpace==='normal'&&css.textOverflow!=='ellipsis'&&el.scrollHeight>parseFloat(css.lineHeight)*1.5&&el.scrollWidth<=el.clientWidth+1;x.hardwareName=old;render();return{ok,width:el&&el.clientWidth}})()`);
    check("RADAR keeps long model names readable in the narrow layout",radarNarrowName&&radarNarrowName.ok,JSON.stringify(radarNarrowName));
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const radarPanels=await evaluate(`(async()=>{const w=()=>new Promise(r=>setTimeout(r,60));document.querySelector('[data-rd-profitset] > summary').click();await w();const i=document.querySelector('[data-rd-grade="B"]');i.click();i.isConnected;render();await w();const s=document.querySelector('[data-rd-profitset]').open,c=document.querySelector('.rd-cal:not([data-rd-profitset]):not([data-rd-audit])').open;document.querySelector('[data-rd-grade="B"]').click();return{s,c}})()`);
    check("RADAR deal settings stay open on their own, without opening calibration",radarPanels&&radarPanels.s===true&&radarPanels.c===false,JSON.stringify(radarPanels));
    const radarAudit=await evaluate(`(()=>{const U=PN_RADAR_UI,E=PN_RADAR_ENGINE,H=U.hunt(),q=s=>document.querySelector(s),led=JSON.stringify(Store.load()),x=U.out.results.find(r=>(r.valueParts||[]).length===1&&r.valueParts[0].key),r={};if(!x)return{missing:true};const key=x.valueParts[0].key,ref=x.valueParts[0].rsd,old=H.prices[key],now=new Date(),iso=d=>{const z=new Date(now);z.setDate(z.getDate()-d);return z.toISOString()},obs=[];for(let i=0;i<5;i++){const d=i%3,at=iso(d),id='audit-test-'+i;obs.push(id);H.observations[id]={id,key,askRsd:Math.round(ref*1.4)+i*10,location:'Town '+i,first:at,last:at,days:[at.slice(0,10)],u:Date.now()}}render();const box=q('[data-rd-audit]');box.querySelector('summary').click();r.alert=box.textContent.includes('may be stale');r.askOnly=box.textContent.includes('Asking, not sold');const button=box.querySelector('[data-rd-audit-approve]');r.button=!!button;if(button)button.click();r.approved=!!H.prices[key]&&H.prices[key].v!==old?.v;const b=q('[data-rd-audit]');b.querySelector('[data-rd-sale-key]').value=key;b.querySelector('[data-rd-sale-amount]').value='12500';b.querySelector('[data-rd-sale-note]').value='Verified completed sale receipt';b.querySelector('[data-rd-sale-add]').click();const rec=Object.values(H.realized).find(s=>s.note==='Verified completed sale receipt');r.sale=!!rec&&rec.priceRsd===12500&&rec.referenceRsdAtEntry>0;r.ledger=JSON.stringify(Store.load())===led;if(rec){q('[data-rd-sale-remove="'+rec.id+'"]').click();r.removed=H.realized[rec.id].removed;delete H.realized[rec.id]}obs.forEach(id=>delete H.observations[id]);if(old)H.prices[key]=old;else delete H.prices[key];U.prices=Object.fromEntries(Object.entries(H.prices).filter(([k,p])=>p&&p.v!=null).map(([k,p])=>[k,p.v]));localStorage.setItem('profitnode_radar_hunt_v1',JSON.stringify(H));localStorage.setItem('profitnode_radar_prices_v1',JSON.stringify(U.prices));return r})()`);
    check("RADAR audits repeated clean asks, requires approval, records verified sales privately and leaves the ledger unchanged",radarAudit&&radarAudit.alert&&radarAudit.askOnly&&radarAudit.button&&radarAudit.approved&&radarAudit.sale&&radarAudit.removed&&radarAudit.ledger,JSON.stringify(radarAudit));
    await reload();
    const radarBack=await evaluate(`(()=>{state.route='radar';render();return{n:PN_RADAR_UI.ads.length,rows:document.querySelectorAll('[data-rd-expand]').length,graded:!!PN_RADAR_UI.out}})()`);
    check("RADAR restores the last sweep after a reload",radarBack&&radarBack.n===3&&radarBack.graded&&radarBack.rows>0,JSON.stringify(radarBack));
    await evaluate(`localStorage.setItem('profitnode_radar_last_v1',JSON.stringify({ads:PN_RADAR_UI.ads.slice(0,2),mode:'HTML',at:new Date().toISOString(),notes:[],tracks:{},sweepNote:''}))`);
    await reload();
    const radarMoved=await evaluate(`(async()=>{${radarState}const v=await last();return{n:PN_RADAR_UI.ads.length,idb:v&&v.ads.length,ls:localStorage.getItem('profitnode_radar_last_v1')}})()`);
    check("RADAR moves a sweep saved by the old version out of localStorage",radarMoved&&radarMoved.n===2&&radarMoved.idb===2&&radarMoved.ls===null,JSON.stringify(radarMoved));
    const radarShot=await (async()=>{await evaluate("state.route='radar';render();document.getElementById('pn-cloud-gate')?.style.setProperty('display','none','important')");await delay(300);return cdp.send("Page.captureScreenshot",{format:"png"})})();
    fs.writeFileSync(path.join(os.tmpdir(),"profitnode-radar-1920.png"),Buffer.from(radarShot.data,"base64"));
    const ramSwap=await evaluate(`(()=>{
      const project=Actions.addProject({name:"RAM editor safety",status:"PLANNING",currency:"RSD",startDate:todayISO(),componentIds:[]});
      state.pbId=project.id;
      const ids=["A","B"].map(name=>Store.insert("inventory",{category:"RAM",manufacturer:"Test",model:name+" 8GB DDR4",currency:"RSD",purchasePrice:0,status:"IN_BUILD",assignedProjectId:project.id,condition:"WORKING"}).id);
      Store.update("projects",project.id,{componentIds:ids,slots:{RAM:{kind:"INVENTORY",inventoryItemId:ids[0],ramVaultItemIds:ids,hybridOwned:true}}});
      const owner=id=>Store.get("inventory",id).assignedProjectId;
      const submit=id=>{
        PBUI.slotKey="RAM";
        PBUI.slot={mode:"VAULT",inventoryItemId:id,ramVaultItemIds:[id]};
        const button=document.createElement("button");
        button.dataset.pbSaveSlot="RAM";
        document.body.appendChild(button);
        button.click();
        button.remove();
      };
      submit("missing-ram-fixture");
      const retained=ids.every(id=>owner(id)===project.id)&&Actions.projectSlotInventoryIds(pbProject().slots.RAM).length===2;
      submit(ids[1]);
      const replaced=!owner(ids[0])&&owner(ids[1])===project.id&&pbProject().componentIds.length===1&&pbProject().slots.RAM.inventoryItemId===ids[1];
      return {retained,replaced};
    })()`);
    check("a rejected RAM swap retains both sticks and a valid swap releases only the old stick",ramSwap.retained&&ramSwap.replaced,JSON.stringify(ramSwap));
    // Workshop tests use disposable records and never persist simulated purchases.
    const sizeWorkshop=async (width,height=820)=>{
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
      await delay(120);
    };
    const workshopView=async(name,width)=>{
      await sizeWorkshop(width);
      const fits=await evaluate(`(()=>{let d=document.querySelector("dialog.pf-desk[open]"),b=d?.querySelector(".pf-body");return [d?.offsetWidth,b?.clientWidth,b?.scrollWidth,innerWidth]})()`);
      check("Workshop "+name+" fits at "+width,!!fits[1]&&fits[0]<=fits[3]&&fits[2]<=fits[1]+1,JSON.stringify(fits));
    };
    try {
      await sizeWorkshop(1200);
      const opened=await evaluate(`(function setup(){
  const h=PN_RADAR_UI.hunt(),old=Store.load();
  window.__ops={old,persist:Store.persist,confirm:window.confirm,alert:window.alert,picks:h.picks,out:PN_RADAR_UI.out,route:state.route,alerts:[]};
  Store.persist=()=>true;
  window.confirm=()=>true;window.alert=s=>__ops.alerts.push(s);
  const inventory=[];
  const types=[["CPU","AMD","Ryzen 5 3600",4100],["GPU","NVIDIA","GTX 1070 8GB",8000],["MOTHERBOARD","ASRock","B450M Pro4 R2.0",4400],["RAM","Corsair","Vengeance LPX DDR4 16GB",2400],["STORAGE","Samsung","850 EVO 120GB",1200],["PSU","Montech","CENTURY 550W",3300],["COOLING","AMD","Wraith Stealth",700],["CASE","Generic","ATX Airflow Case",2100]];
  for(const n of [1,2])for(const [category,manufacturer,model,purchasePrice] of types)inventory.push({id:category+n,category,manufacturer,model,purchasePrice,estimatedMarketValue:purchasePrice+500,purchaseDate:"2026-10-01",condition:"WORKING",source:"KP",status:"IN_STORAGE",currency:"RSD",...(category==="RAM"?{ramType:"DDR4",totalCapacity:16,moduleCapacity:16,moduleCount:1,ramSpeedMTs:3200}:{})});
  inventory.push({...inventory[0],id:"bad",condition:"FAULTY"},{...inventory[1],id:"mine",status:"PERSONAL"},{...inventory[2],id:"other",assignedRigId:"reserved"});
  Store._data={...JSON.parse(JSON.stringify(old)),inventory,rigs:[],projects:[],repairs:[],sales:[],timeline:[],mail:[],myRig:null};
  state.route="dashboard";state.rigDraft=null;state.modal=null;
  PN_RADAR_UI.out=null;
  h.picks={"98000123":{id:"98000123",hw:"RX 6600",title:"Sapphire RX 6600",category:"GPU",brand:"Sapphire",s:"BOUGHT",paidRsd:9800,askRsd:11000,marketRsd:12900,postageRsd:500,at:new Date().toISOString()}};
  render();
  return !!document.querySelector('[data-flip-open="foundry"]');
})()`);
      check("Workshop is accessible from Command",opened);
      const foundry=await evaluate(`(function checks(){
  const data=Store.load(),before=JSON.stringify(data),q=s=>document.querySelector(s),api=PN_FLIP,ans={};
  try{
    let t=performance.now(),p=api.plan();
    ans.ms=Math.round(performance.now()-t);
    ans.count=p.count;ans.length=p.rows.length;
    const ids=p.rows.flatMap(x=>x.ids);
    ans.separate=ids.length===new Set(ids).size&&ids.length===16&&p.count===16;
    ans.unknown=p.rows.every(x=>x.profit===null&&x.total===26200&&x.cash===0);
    ans.pure=JSON.stringify(data)===before;
    if(!p.rows.length)return ans;
    const r=p.rows[0].rig;
    data.sales=[{id:"test-sold",rigId:"sold-fixture",rigSnapshot:r,saleType:"RIG",saleState:"COMPLETED",buyerPrice:40000,currency:"RSD",originalInvestment:28000,additionalCosts:1000,referenceStartDate:"2026-09-01",saleDate:"2026-09-11"}];
    data.sales.push({...data.sales[0],id:"pending",saleState:"PENDING",buyerPrice:99000});
    const past=api.salesHistory();ans.velocity=api.velocity(past).rate===33000&&past.length===1;
    ans.samples=api.plan().rows[0].sale;
    ans.estimate=ans.samples===40000&&api.plan().rows[0].profit===13800;
    const orig=data.inventory;data.inventory=orig.filter(i=>i.category!=="GPU");const gap=api.plan().rows[0];
    ans.missing=gap?.gaps.includes("GPU")&&gap.cash===null&&gap.profit===null;
    const ad={id:"98000122",hardwareName:"GTX 1070 8GB",category:"GPU",grade:"S",priceRsd:7300,postageRsd:300,marketRsd:16500,confidence:"HIGH",flags:[]};
    PN_RADAR_UI.out={results:[ad,{...ad,id:"98000121",priceRsd:3000,flags:["DEFECT"]}]};
    const sourced=api.plan().rows[0];
    // With only one suitable GPU, a single rig can take both matching RAM sticks.
    // Sum the physical records independently of the draft and the proposed cost.
    const selected=data.inventory.filter(i=>sourced.ids.includes(i.id));
    const stockCost=selected.reduce((sum,i)=>sum+i.purchasePrice,0);
    const expected=stockCost+7300+300;
    ans.quote={part:sourced.chosen.GPU?.ad,cash:sourced.cash,stockCost,total:sourced.total,draftCost:rigDerived(sourced.rig).totalCost};
    ans.sourced=ans.quote.part===ad.id&&sourced.cash===7600&&[18200,20600].includes(stockCost)&&sourced.total===expected&&ans.quote.draftCost===expected;
    PN_RADAR_UI.out=null;
    data.inventory=orig;
    q('[data-flip-open="foundry"]').click();
    ans.panel=!!q("dialog.pf-desk[open] [data-pf=draft]");
    return ans;
  }catch(e){ans.error=String(e)+" "+e.stack?.slice(0,250);return ans}
})()`);
      check("Workshop plans separate builds, leaves unknown costs open and excludes pending sales",foundry.length===2&&foundry.separate&&foundry.unknown&&foundry.pure&&foundry.velocity&&foundry.estimate&&foundry.missing&&foundry.sourced&&foundry.panel,JSON.stringify(foundry));
      await workshopView("Foundry",1200);
      await workshopView("Foundry",390);
      await workshopView("Foundry",768);
      const market=await evaluate(`(function checks(){
  const data=Store.load(),q=s=>document.querySelector(s),click=a=>q('[data-pf="'+a+'"]').click(),a={};
  try{
    const start=JSON.stringify(data);
    click("draft");const r=state.rigDraft;
    a.draft=!!r&&r.status==="PLANNED"&&state.route==="rigbuild"&&validateRigVault(r).ok&&JSON.stringify(data)===start;
    data.rigs=[{...r,id:"market-1",family:"VALKYRIE",status:"READY",expectedSalePrice:41900,benchTest:{post:{ok:true}}}];
    state.route="dashboard";state.rigDraft=null;render();q('[data-flip-open=market]').click();click("listing");
    const form=q("#pf-listing");
    form.elements.phase.value="Live";form.elements.listed.value=todayISO();form.elements.minimum.value="9000";form.elements.fees.value="500";form.elements.offer.value="34000";
    form.elements.inquiries.value="5";form.elements.photo[0].click();click("sr");
    a.sr=q("#pf-ad").value.includes("računar")&&q("#pf-ad").value.includes("Testiran");
    form.requestSubmit();const saved=data.rigs[0];
    a.saved=saved.marketDesk?.prices?.length===1&&saved.marketDesk.photos.length===1&&saved.expectedSalePrice===41900&&saved.status==="READY"&&data.sales.length===2;
    a.floor=PN_FLIP.floor(26200,9000,500)===35700&&q(".pf-desk").textContent.includes("Counter below-floor");
    click("listing");const f=q("#pf-listing");f.elements.ask.value="39900";f.requestSubmit();
    a.history=data.rigs[0].marketDesk.prices.length===2&&data.rigs[0].expectedSalePrice===41900;
    a.due=PN_FLIP.advise({live:true,age:15,rec:{follow:todayISO(),inquiries:1}})==="Follow-up due";
    return a;
  }catch(e){a.error=String(e)+" "+e.stack?.slice(0,250);return a}
})()`);
      check("Workshop drafts without reserving and keeps listing adjustments separate from sales",market.draft&&market.sr&&market.saved&&market.floor&&market.history&&market.due,JSON.stringify(market));
      await workshopView("Market",1200);
      await workshopView("Market",390);
      const intake=await evaluate(`(function checks(){
  const data=Store.load(),q=s=>document.querySelector(s),click=a=>q('[data-pf="'+a+'"]').click(),a={};
  try{
    PN_FLIP.show("intake");click("review");q("[name=seller]").value="Sample vendor";
    const count=data.inventory.length;
    click("new");const f=q('[data-entity-form="inventory"]');
    a.prefill=f?.elements.model.value.includes("6600")&&f.elements.status.value==="INCOMING"&&f.elements.purchasePrice.value==="9800"&&f.elements.condition.value==="UNTESTED";
    a.nocharge=data.inventory.length===count;
    f.elements.manufacturer.value="Sapphire";f.elements.estimatedMarketValue.value="12900";
    f.requestSubmit();
    const item=data.inventory.find(i=>i.radarIntake?.id==="98000123");
    if(!item){a.error=__ops.alerts.join(" ")+JSON.stringify([...f.querySelectorAll(":invalid")].map(x=>x.name));return a}
    a.saved=item.radarIntake.seller==="Sample vendor"&&data.inventory.length===count+1&&item.postage?.amount===500;
    const charges=()=>data.treasury.flows.filter(x=>x.refId===item.id);
    a.one=charges().length===1&&charges()[0].amount===9800;
    const summary=PN_FLIP.sellerSummary();
    a.pending=summary.length===1&&summary[0].pending===1&&summary[0].faults===0;
    const p=PN_RADAR_UI.hunt().picks;const old=JSON.stringify(data.treasury);
    PN_FLIP.show("review","",item.radarIntake.id);
    a.prevent=!q('[data-pf="new"]')&&!PN_FLIP.attach(f,{})&&data.inventory.length===count+1;
    a.exact=PN_RADAR_OUTCOMES.link(p,data,convert)["98000123"].itemId===item.id;
    click("mail");a.mail=state.mailDraft?.linkedId===item.id&&state.mailDraft.linkedType==="inventory";
    state.mailDraft=null;state.route="dashboard";render();
    p["98000124"]={...p["98000123"],id:"98000124",hw:"Ryzen 5 3600",category:"CPU"};
    PN_FLIP.show("review","","98000124");q(".pf-desk [name=existing]").value="CPU2";click("link");
    a.link=Store.get("inventory","CPU2").radarIntake?.id==="98000124"&&JSON.stringify(data.treasury)===old;
    return a;
  }catch(e){a.error=String(e)+" "+e.stack?.slice(0,250);return a}
})()`);
      check("Workshop records one reviewed purchase and links an existing item without a second charge",intake.prefill&&intake.nocharge&&intake.saved&&intake.one&&intake.prevent&&intake.pending&&intake.exact&&intake.mail&&intake.link,JSON.stringify(intake));
      await workshopView("Intake",390);
    } finally {
      await evaluate(`(()=>{const s=window.__ops;if(!s)return;document.querySelector("dialog.pf-desk")?.remove();Store._data=s.old;Store.persist=s.persist;window.alert=s.alert;window.confirm=s.confirm;PN_RADAR_UI.hunt().picks=s.picks;PN_RADAR_UI.out=s.out;state.modal=null;state.mailDraft=null;state.route=s.route;state.rigDraft=null;delete window.__ops;render()})()`);
      await sizeWorkshop(1920,1080);
    }
    check("browser run has no console errors or warnings",errors.length===0,errors.join(" | "));
    const hallDeepLoad=loadedPromise();
    await cdp.send("Page.navigate",{url:url+"?view=hall"});
    await hallDeepLoad;
    await delay(900);
    const directHall=await evaluate(`({route:state.route,title:document.querySelector(".pn-hall-hero h2")?.textContent,nav:document.querySelector('[data-route="hall"]')?.getAttribute("aria-current")})`);
    check("direct Hall URL opens Hall, overcoming prior F5 route persistence",directHall.route==="hall"&&directHall.title==="HALL OF LEGENDS"&&directHall.nav==="page",JSON.stringify(directHall));
  } finally {
    if (cdp) cdp.close();
    browser.kill();
    if (typeof server.closeAllConnections === "function") server.closeAllConnections();
    await Promise.race([new Promise(resolve=>server.close(resolve)),delay(1000)]);
    try { fs.rmSync(profile,{recursive:true,force:true}); } catch (_) {}
  }
  let failed=0;
  for (const [name,ok,detail] of checks) { console.log(`${ok?"PASS":"FAIL"} - ${name}${!ok&&detail?" ("+detail+")":""}`); if(!ok) failed++; }
  if (failed) { console.error(`\n${failed} browser assertion(s) failed.`); process.exitCode=1; }
  else console.log(`\nALL PASSED (${checks.length} browser assertions)`);
}

main().catch(err=>{console.error("BROWSER TEST FAILED - "+(err&&err.stack||err));process.exitCode=1;});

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

function staticServer(){
  const mime = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".json":"application/json; charset=utf-8",".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".woff2":"font/woff2"};
  return http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://local").pathname);
    const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const file = path.resolve(DIR, relative);
    if (!file.startsWith(path.resolve(DIR) + path.sep) && file !== path.join(path.resolve(DIR), "index.html")) return res.writeHead(403).end("Forbidden");
    fs.readFile(file, (err, body) => {
      if (err) return res.writeHead(404).end("Not found");
      res.writeHead(200, {"Content-Type":mime[path.extname(file).toLowerCase()] || "application/octet-stream", "Cache-Control":"no-store"});
      res.end(body);
    });
  });
}

class Cdp {
  constructor(url){ this.url = url; this.id = 0; this.pending = new Map(); this.events = new Map(); }
  async open(){
    this.ws = new WebSocket(this.url);
    await new Promise((resolve, reject) => { this.ws.onopen = resolve; this.ws.onerror = reject; });
    this.ws.onmessage = event => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const pending = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? pending.reject(new Error(msg.error.message)) : pending.resolve(msg.result || {});
      } else if (msg.method) (this.events.get(msg.method) || []).forEach(fn => fn(msg.params || {}));
    };
  }
  on(name, fn){ const list = this.events.get(name) || []; list.push(fn); this.events.set(name, list); }
  send(method, params = {}){
    const id = ++this.id;
    return new Promise((resolve, reject) => { this.pending.set(id, {resolve, reject}); this.ws.send(JSON.stringify({id, method, params})); });
  }
  close(){ if (this.ws) this.ws.close(); }
}

async function waitForFile(file, timeout = 12000){
  const started = Date.now();
  while (Date.now() - started < timeout) { if (fs.existsSync(file)) return; await delay(100); }
  throw new Error("Browser debugging endpoint did not start");
}

async function waitForJson(url, timeout = 12000){
  const started = Date.now();
  while (Date.now() - started < timeout) {
    try { const response = await fetch(url); if (response.ok) return response.json(); } catch (_err) {}
    await delay(100);
  }
  throw new Error("Browser debugging endpoint was not reachable");
}

async function main(){
  const executable = browserPath();
  if (!executable) throw new Error("Chrome or Edge was not found");
  const server = staticServer();
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "profitnode-rig-compact-"));
  const browser = spawn(executable, ["--headless=new","--no-sandbox","--disable-gpu","--disable-gpu-sandbox","--disable-software-rasterizer","--no-first-run","--no-default-browser-check","--remote-debugging-port=0",`--user-data-dir=${profile}`,"about:blank"], {stdio:"ignore", windowsHide:true});
  let cdp;
  try {
    const active = path.join(profile, "DevToolsActivePort");
    await waitForFile(active);
    const debugPort = fs.readFileSync(active, "utf8").split(/\r?\n/)[0];
    const targets = await waitForJson(`http://127.0.0.1:${debugPort}/json/list`);
    const target = targets.find(item => item.type === "page");
    cdp = new Cdp(target.webSocketDebuggerUrl);
    await cdp.open();
    cdp.on("Runtime.exceptionThrown", event => errors.push("EXCEPTION: " + ((event.exceptionDetails && event.exceptionDetails.text) || "unknown")));
    cdp.on("Runtime.consoleAPICalled", event => { if (["error","warning"].includes(event.type)) errors.push(event.type.toUpperCase() + ": " + event.args.map(arg => arg.value || arg.description || "").join(" ")); });
    cdp.on("Log.entryAdded", event => { if (event.entry && ["error","warning"].includes(event.entry.level)) { const text = event.entry.text || ""; if (!text.includes("fonts.googleapis.com")) errors.push(event.entry.level.toUpperCase() + ": " + text); } });
    await Promise.all([cdp.send("Page.enable"), cdp.send("Runtime.enable"), cdp.send("Log.enable")]);
    await cdp.send("Emulation.setDeviceMetricsOverride", {width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const loaded = new Promise(resolve => cdp.on("Page.loadEventFired", resolve));
    await cdp.send("Page.navigate", {url:`http://127.0.0.1:${port}/`});
    await loaded;
    await delay(1600);
    const evaluate = async expression => (await cdp.send("Runtime.evaluate", {expression, awaitPromise:true, returnByValue:true})).result.value;
    await evaluate(`loadHardwareCatalog().then(()=>true)`);
    const initial = await evaluate(`(()=>{state.route='rigbuild';state.rigDraft=newRigDraft('COMPACT BROWSER TEST');state.rigDraft.budget=50000;state.rigDraft.slots.CPU={kind:'PLANNED',label:'AMD Ryzen 5 5600',cost:10000,originalPrice:12000,currency:'RSD'};state.rigDraft.slots.GPU={kind:'PLANNED',label:'NVIDIA RTX 3060 12GB',cost:25000,originalPrice:30000,currency:'RSD'};render();const content=document.querySelector('.content'),folds=Array.from(document.querySelectorAll('[data-rig-fold]')),results=document.querySelector('.pn-rig-results-primary');return{budget:!!document.querySelector('[data-rig-budget-rail]'),folds:folds.map(x=>({key:x.dataset.rigFold,open:x.open})),layout:getComputedStyle(results).display,kpis:results.querySelectorAll('[data-bw-kpi]').length,docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,contentOverflow:content.scrollWidth>content.clientWidth,scrollHeight:content.scrollHeight,clientHeight:content.clientHeight,detailsVisible:!!document.querySelector('[data-rig-budget-input]')}})()`);
    check("compact budget rail renders in RIG ASSEMBLY", initial.budget && initial.detailsVisible, JSON.stringify(initial));
    check("rating and project details default collapsed", initial.folds.some(x=>x.key === "rating" && !x.open) && initial.folds.some(x=>x.key === "details" && !x.open), JSON.stringify(initial.folds));
    check("Build Check follows severity-controlled default", initial.folds.some(x=>x.key === "check"), JSON.stringify(initial.folds));
    check("1920x1080 stays free of horizontal overflow", !initial.docOverflow && !initial.contentOverflow, JSON.stringify(initial));
    check("pricing summary lists all eight figures in one compact column", initial.layout === "flex" && initial.kpis === 8, JSON.stringify(initial));
    check("default workflow fits close to one desktop viewport", initial.scrollHeight <= 1300, JSON.stringify(initial));
    const partPicker = await evaluate(`(()=>{
      const previous=state.rigDraft, r=newRigDraft("PART PICKER");
      const snapshot=()=>JSON.stringify(["inventory","rigs","sales"].map(k=>Store.all(k)));
      const ledger=snapshot();
      const panel=()=>document.querySelector('[data-rig-fold="suggest"]');
      const row=k=>panel().querySelector('[data-part="'+k+'"]');
      const pick=(k,action)=>row(k)?.querySelector('[data-pick="'+action+'"]')?.click();
      const name=k=>row(k)?.querySelector("b")?.textContent;
      const inactive=()=>{render();return !panel().querySelector("[data-pick]");};
      state.rigDraft=r;
      const blank=inactive();
      r.slots.MOBO={kind:"PLANNED",catalogType:"MOBO",label:"ASRock B450M Pro4",cost:3000};
      const board=inactive();
      r.slots.MOBO=null;
      r.slots.CPU={kind:"INVENTORY",inventoryItemId:""};
      r.slots.GPU={kind:"PLANNED",label:" ",cost:0};
      const placeholder=inactive();
      r.slots.CPU={kind:"PLANNED",catalogType:"CPU",label:"AMD Ryzen 5 5600",cost:0,currency:"RSD"};
      render();
      const before=JSON.stringify(r), cpu=JSON.stringify(r.slots.CPU);
      const rows=Array.from(panel().querySelectorAll("[data-part]"),e=>e.dataset.part);
      const visible=panel().open && !/profit|compare builds|median|sale price/i.test(panel().textContent);
      const first=name("GPU"), rare=/RARE/i.test(row("GPU")?.textContent);
      pick("GPU","next");const second=name("GPU");pick("GPU","prev");
      const browsed=first && second && first!==second && name("GPU")===first;
      pick("MOBO","skip");
      const skipped=!name("MOBO") && before===JSON.stringify(r);
      pick("GPU","use");
      const applied=r.slots.GPU?.label===first && !row("GPU") && !name("MOBO") && r.slots.GPU?.kind==="PLANNED";
      pick("MOBO","restore");
      const restored=!!name("MOBO");
      for (const k of rows.filter(k=>k!=="GPU")) pick(k,"use");
      const complete=rows.every(k=>r.slots[k]?.kind==="PLANNED") && r.slots.RAM?.ram?.technology==="DDR4" && !buildCheckModel(r).counts.FAIL;
      const unchanged=JSON.stringify(r.slots.CPU)===cpu && snapshot()===ledger && !rigDerived(r).totalCost;
      const gpu=newRigDraft("GPU ONLY");
      state.rigDraft=gpu;gpu.slots.GPU=r.slots.GPU;render();
      const reverse=!!name("CPU") && !row("GPU");
      gpu.slots.GPU=null;
      const cleared=inactive();
      state.rigDraft=previous;render();
      return {blank,board,placeholder,visible,rows,rare,first,second,browsed,skipped,applied,restored,complete,unchanged,reverse,cleared};
    })()`);
    check("suggestions require a CPU or GPU and disappear when cleared",partPicker?.blank && partPicker.board && partPicker.placeholder && partPicker.cleared,JSON.stringify(partPicker));
    check("Ryzen 5600 gives seven slot suggestions without price or sales comparisons",partPicker?.visible && partPicker.rows.length===7 && partPicker.rare,JSON.stringify(partPicker));
    check("browse, skip, restore and accept independently",partPicker?.browsed && partPicker.skipped && partPicker.applied && partPicker.restored,JSON.stringify(partPicker));
    check("planned picks preserve anchor, ledger and prices and pass compatibility",partPicker?.complete && partPicker.unchanged && partPicker.reverse,JSON.stringify(partPicker));
    const budgetBar = await evaluate(`(()=>{const previous=state.rigDraft,E=117.5,it=Store.insert('inventory',{category:'CPU',manufacturer:'AMD',model:'Ryzen 5 5600',purchasePrice:199.28*E,currency:'RSD',purchaseDate:'2026-10-01',status:'IN_STORAGE',condition:'WORKING',source:'PURCHASE'}),r=newRigDraft('BUDGET BAR CHECK');r.budget=320*E;r.budgetCurrency='EUR';r.budgetMode='TOTAL_COST';r.slots.CPU={kind:'INVENTORY',inventoryItemId:it.id};r.slots.GPU={kind:'PLANNED',label:'GPU',cost:60*E,currency:'RSD'};PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=199.28*E;p.alloc.GPU=60*E;p.alloc.RAM=68.09*E});state.rigDraft=r;render();const bar=document.querySelector('.pn-rig-budget-meter'),legend=document.querySelector('.pn-rig-budget-legend'),pieces=['owned','planned','tobuy'].map(k=>{const el=bar.querySelector('.seg-'+k),box=el.getBoundingClientRect();return{x:box.x,y:box.y,w:box.width,color:getComputedStyle(el).backgroundColor}}),result={display:getComputedStyle(bar).display,pieces,hasAside:!!bar.querySelector('.seg-aside'),legend:legend.textContent,over:(document.querySelector('[data-rig-available]')||{}).textContent,aria:bar.getAttribute('aria-label')};state.rigDraft=previous;render();Store.remove('inventory',it.id);return result})()`);
    // Owner's rule (2026-12-13): €68.09 planned for RAM with nothing bought yet is still money spoken for.
    // The budget card must agree with Budget allocation (€7.37 over), not say €60.72 left.
    const liveCard = await evaluate(`(async()=>{const previous=state.rigDraft,E=117.5,r=newRigDraft('LIVE CARD CHECK');r.budget=320*E;r.budgetCurrency='EUR';r.budgetMode='TOTAL_COST';r.currency='EUR';r.slots.CPU={kind:'PLANNED',label:'CPU',cost:200*E,currency:'RSD'};PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=200*E;p.alloc.RAM=150*E});state.rigDraft=r;render();await new Promise(x=>setTimeout(x,30));
      const read=()=>{const c=document.querySelector('[data-rig-budget-rail]'),f=document.querySelector('[data-rig-alloc] [data-live="s:free"]');return{card:c&&(c.querySelector('[data-rig-available]')||{}).textContent,alloc:f&&f.textContent,conv:!!document.querySelector('[data-rig-budget-rail] [data-bw-conv]')}};
      const before=read(),inp=document.querySelector('[data-rig-alloc-input="RAM"]');if(!inp)return{missing:true,before};inp.value='100';inp.dispatchEvent(new Event('input',{bubbles:true}));await new Promise(x=>setTimeout(x,30));const after=read();state.rigDraft=previous;render();return{before,after}})()`);
    check("typing an allocation updates the budget card at once, with the same figure as Budget allocation", liveCard.before && /€30.00 OVER/.test(liveCard.before.card||"") && /−€30.00/.test(liveCard.before.alloc||"") && liveCard.after && /€20.00 LEFT/.test(liveCard.after.card||"") && /€20.00/.test(liveCard.after.alloc||"") && liveCard.after.conv === liveCard.before.conv, JSON.stringify(liveCard));
    check("budget card counts RAM still to buy and agrees with the allocation (€7.37 over, not €60.72 left)", budgetBar.display === "flex" && budgetBar.pieces.length === 3 && budgetBar.pieces.every(p=>p.w>0 && Math.abs(p.y-budgetBar.pieces[0].y)<1) && !budgetBar.hasAside && /Owned cost.*New cost.*Still to buy €68.09/.test(budgetBar.legend) && /OVER BUDGET€7.37 OVER/.test(budgetBar.over) && /still to buy €68.09/i.test(budgetBar.aria), JSON.stringify(budgetBar));
    const thinPlan = await evaluate(`(()=>{const previous=state.rigDraft,E=117.5,r=newRigDraft('THIN PLAN CHECK');r.budget=320*E;r.budgetCurrency='EUR';r.budgetMode='TOTAL_COST';r.slots.CPU={kind:'PLANNED',label:'CPU',cost:250*E,currency:'RSD'};r.slots.GPU={kind:'PLANNED',label:'GPU',cost:150*E,currency:'RSD'};PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=100*E;p.alloc.GPU=100*E});state.rigDraft=r;render();const rail=document.querySelector('[data-rig-budget-rail]'),result={balance:(rail.querySelector('[data-rig-available]')||{}).textContent,foot:(rail.querySelector('.pn-rig-budget-foot')||{}).textContent,note:(rail.querySelector('.pn-rig-budget-earmark')||{}).textContent};state.rigDraft=previous;render();return result})()`);
    check("underallocated plan cannot hide an over-budget build cost", /OVER BUDGET€80/.test(thinPlan.balance) && /Build cost exceeds the budget by €80/.test(thinPlan.foot) && !thinPlan.note, JSON.stringify(thinPlan));
    const vaultRating = await evaluate(`(async()=>{const previous=state.rigDraft;const item=Store.insert('inventory',{category:'CPU',manufacturer:'AMD',model:'Ryzen 5 5600',purchaseDate:'2026-10-01',purchasePrice:12000,currency:'RSD',estimatedMarketValue:0,source:'OTHER',condition:'WORKING',status:'IN_STORAGE'});const inspect=async currency=>{const r=newRigDraft('VAULT RATING TEST');r.currency=currency;r.slots.CPU={kind:'INVENTORY',inventoryItemId:item.id};state.rigDraft=r;render();await new Promise(resolve=>setTimeout(resolve,0));const row=document.querySelector('[data-rig-slot-mode="CPU"]').closest('.rig-slot-row');const cost=row.querySelector('.rig-price-input[data-rig-vault-field$=".cost"]');const rating=row.querySelector('[data-rig-component-rating="CPU"]');return{paid:cost&&cost.value,score:rating&&rating.querySelector('.rig-component-score')&&rating.querySelector('.rig-component-score').textContent,tier:rating&&rating.querySelector('.rig-component-tier')&&rating.querySelector('.rig-component-tier').textContent,visible:rating&&rating.getClientRects().length>0}};const eur=await inspect('EUR'),rsd=await inspect('RSD');state.rigDraft=previous;render();return{eur,rsd}})()`);
    check("Vault CPU shows its catalog performance and tier beside the component", vaultRating.eur.visible && (vaultRating.eur.score || "").includes("/100") && !!vaultRating.eur.tier, JSON.stringify(vaultRating));
    check("Vault RSD 12,000 costs show EUR 102.13 in EUR and RSD rigs", Math.abs(Number(vaultRating.eur.paid) - 102.13) < .02 && Math.abs(Number(vaultRating.rsd.paid) - 102.13) < .02, JSON.stringify(vaultRating));
    const allocationEdit = await evaluate(`(()=>{const previous=state.rigDraft, r=newRigDraft('ALLOCATION EDIT TEST');r.budget=320*117.5;r.budgetCurrency='EUR';r.budgetRequired=true;r.slots.CPU={kind:'PLANNED',label:'CPU',cost:26.28*117.5,currency:'RSD'};r.slots.GPU={kind:'PLANNED',label:'GPU',cost:95*117.5,currency:'RSD'};r.slots.CASE={kind:'PLANNED',label:'Case',cost:33.96*117.5,currency:'RSD'};state.rigDraft=r;PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=25*117.5;p.alloc.GPU=90*117.5;p.alloc.CASE=25*117.5});render();const before=PN_RIG_ALLOC.model(r);const guidance=document.querySelectorAll('.pa-flags li').length;const edit=(key,value)=>{const e=document.querySelector('[data-rig-alloc-input="'+key+'"]');e.value=String(value);e.dispatchEvent(new Event('input',{bubbles:true}));return e.value};const typed=edit('CPU',30);edit('GPU',100);edit('CASE',35);const after=PN_RIG_ALLOC.model(r),red=document.querySelectorAll('.pa-row.is-over').length;document.querySelector('[data-rig-save]').click();const id=r.id,saved=id&&Store.get('rigs',id);const result={beforeOver:before.over.length,guidance,afterOver:after.over.length,typed,red,saved:!!saved,cpuSaved:saved&&saved.budgetPlan.alloc.CPU,notice:state.rigNotice&&state.rigNotice.text};state.rigDraft=previous;render();return result})()`);
    check("allocations remain editable without spending warnings", allocationEdit.beforeOver === 3 && allocationEdit.guidance === 0 && allocationEdit.afterOver === 0 && allocationEdit.red === 0 && allocationEdit.typed === "30", JSON.stringify(allocationEdit));
    check("Save persists edited allocations despite prior overrun", allocationEdit.saved && Math.abs(allocationEdit.cpuSaved - 3525) < 0.01 && allocationEdit.notice === "Saved.", JSON.stringify(allocationEdit));
    const postageBudget = await evaluate(`(()=>{const previous=state.rigDraft,r=newRigDraft('POSTAGE BUDGET TEST');r.budget=320*117.5;r.budgetCurrency='EUR';r.budgetRequired=true;state.rigDraft=r;PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=22*117.5;p.alloc.GPU=90*117.5;p.alloc.RAM=81*117.5;p.alloc.MOBO=32*117.5;p.alloc.PSU=30*117.5;p.alloc.CASE=26*117.5});render();const read=()=>({total:document.querySelector('[data-live="total"]').textContent,summary:document.querySelector('[data-live="sum"]').textContent,free:document.querySelector('[data-live="s:free"]').textContent,postage:(document.querySelector('[data-alloc-row="CPU"] .pa-postage-add')||{}).textContent||'',input:document.querySelector('[data-rig-alloc-input="CPU"]').value});const before=read();document.querySelector('[data-rig-alloc-post="CPU"]').click();const on=read();document.querySelector('[data-rig-alloc-post="CPU"]').click();const off=read();state.rigDraft=previous;render();return{before,on,off}})()`);
    check("postage click reserves €5 in the allocation total and releases it on a second click", postageBudget.before.total.includes('281.00') && postageBudget.on.total.includes('286.00') && postageBudget.on.free.includes('34.00') && postageBudget.on.summary.includes('34.00') && postageBudget.on.postage.includes('5.00') && postageBudget.on.input === '22' && postageBudget.off.total.includes('281.00') && postageBudget.off.free.includes('39.00'), JSON.stringify(postageBudget));
    const sidebarRsd = await evaluate(`(async()=>{const previous=state.rigDraft,prevCur=Store.load().meta.displayCurrency,w=()=>new Promise(x=>setTimeout(x,150));Store.load().meta.displayCurrency='RSD';const r=newRigDraft('SIDEBAR RSD TEST');r.budget=320*117.5;r.budgetCurrency='EUR';r.budgetRequired=true;r.slots.PSU={kind:'PLANNED',label:'Corsair CX550',cost:4700,originalPrice:0,currency:'RSD',postage:{amount:587.5,currency:'RSD',status:'ESTIMATED'}};state.rigDraft=r;render();await w();const q=s=>document.querySelector(s),out={};out.tag=(q('[data-rig-postage-edit="PSU"]')||{}).textContent||'';out.tagTitle=(q('[data-rig-postage-on="PSU"]')||{}).title||'';q('[data-rig-postage-edit="PSU"]').click();await w();const pb=q('[data-rig-postage-amount="PSU"]');out.box=pb&&pb.value;out.landed=(q('[data-rig-postage-landed]')||{}).textContent||'';pb.value='6';pb.dispatchEvent(new Event('input',{bubbles:true}));pb.dispatchEvent(new Event('change',{bubbles:true}));await w();out.postage=(r.postagePaid&&r.postagePaid.PSU&&r.postagePaid.PSU.amount)||0;const e=q('input[data-rig-field="estimatedMarketValue"]');e.value='300';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));await w();out.emv=r.estimatedMarketValue;Store.load().meta.displayCurrency=prevCur;state.rigDraft=previous;render();return out})()`);
    check("with the sidebar on RSD, rig postage and market value still read and save EUR", sidebarRsd.tag === "€5" && /Postage €5\b/.test(sidebarRsd.tagTitle) && sidebarRsd.box === "5" && /€45/.test(sidebarRsd.landed) && Math.abs(sidebarRsd.postage - 705) < 0.01 && Math.abs(sidebarRsd.emv - 35250) < 0.01, JSON.stringify(sidebarRsd));
    const paidVsAlloc = await evaluate(`(async()=>{const previous=state.rigDraft,E=117.5,w=()=>new Promise(x=>setTimeout(x,150)),r=newRigDraft('PAID VS ALLOCATION TEST');r.budget=320*E;r.budgetCurrency='EUR';r.budgetRequired=true;state.rigDraft=r;PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=30*E;p.alloc.GPU=90*E});const f=v=>Math.round(v/E*100)/100,m=()=>pnRigAllocationModel(r),row=k=>m().rows.find(x=>x.key===k),out={};out.free0=f(m().free);r.slots.CPU={kind:'PLANNED',label:'AMD Ryzen 5 2600',cost:25*E,originalPrice:0,currency:'RSD'};state.rigCompactPanels={alloc:true};render();await w();out.cpuLeft=f(row('CPU').left);out.free1=f(m().free);out.uiLeft=(document.querySelector('[data-live="left:CPU"]')||{}).textContent;out.tier=(document.querySelector('[data-rig-component-rating="CPU"] .rig-component-tier')||{}).textContent;r.slots.GPU={kind:'PLANNED',label:'GPU',cost:95*E,originalPrice:0,currency:'RSD'};out.gpuLeft=f(row('GPU').left);out.free2=f(m().free);PN_RIG_POSTAGE.toggleCat(r,'CPU');out.cpuLeftPostage=f(row('CPU').left);out.free3=f(m().free);state.rigDraft=previous;render();return out})()`);
    check("paid differences stay in their row; free budget is allocations plus enabled postage only", paidVsAlloc.free0 === 200 && paidVsAlloc.cpuLeft === 5 && paidVsAlloc.free1 === 200 && /\+€5/.test(paidVsAlloc.uiLeft) && paidVsAlloc.gpuLeft === -5 && paidVsAlloc.free2 === 200 && paidVsAlloc.cpuLeftPostage === 5 && paidVsAlloc.free3 === 195, JSON.stringify(paidVsAlloc));
    const rigGuidance = await evaluate(`(()=>{const previous=state.rigDraft,r=newRigDraft('GUIDANCE TEST');r.budget=320*117.5;r.budgetCurrency='EUR';r.budgetRequired=true;PN_RIG_ALLOC.writePlan(r,p=>{p.alloc.CPU=25*117.5});state.rigDraft=r;state.rigCompactPanels={alloc:true};render();const next=(document.querySelector('.bwi-next')||{}).textContent||'';const detail=document.querySelector('.pa-reconcile');if(detail)detail.open=true;const input=document.querySelector('[data-rig-alloc-input="CPU"]');if(input){input.value='30';input.dispatchEvent(new Event('input',{bubbles:true}))}const result={next,reconcile:detail&&detail.textContent,open:detail&&detail.open,total:(document.querySelector('[data-live="total"]')||{}).textContent};state.rigDraft=previous;render();return result})()`);
    check("next action and allocation arithmetic are visible, and the breakdown stays open while editing", /Next action/.test(rigGuidance.next) && /Choose CPU/.test(rigGuidance.next) && /CPU/.test(rigGuidance.reconcile) && /€30/.test(rigGuidance.reconcile) && rigGuidance.open && /€30/.test(rigGuidance.total), JSON.stringify(rigGuidance));
    check("component tier tag shows the gear tier, never a styling class", paidVsAlloc.tier === "Uncommon", JSON.stringify(paidVsAlloc.tier));
    const listingNames = await evaluate(`(()=>[['GPU','ASUS Dual GTX 1660 Super EVO OC 6GB','GTX 1660 SUPER 6GB'],['GPU','MSI GeForce RTX 3060 Ventus 2X 12G OC','RTX 3060 12GB'],['GPU','XFX Radeon RX 6700 XT Speedster','RX 6700 XT 12GB'],['GPU','ASUS GTX 1660 Phoenix 6GB','GTX 1660 6GB'],['STORAGE2','Western Digital WD Blue WD5000AAKX-08U6AA0 500GB SATA HDD','WD Blue HDD 500GB'],['GPU','MSI RTX 3060 Ventus 2X OC',null],['GPU','RTX 3060 Laptop GPU 6GB',null],['GPU','ASUS Dual GTX 1660 Super EVO OC 4GB',null],['GPU','Gigabyte GTX 1060 Windforce',null]].map(([k,l,exp])=>{const h=catalogFind(k,l);const got=h?(h.model||h.series):null;return{l,got,ok:got===exp}}))()`);
    check("listing-style part names resolve to the right catalog entry, ambiguous / laptop / wrong-size names stay unmatched", listingNames.every(x => x.ok), JSON.stringify(listingNames.filter(x => !x.ok)));
    const vaultEdit = await evaluate(`(async()=>{const previous=state.rigDraft,E=117.5,w=()=>new Promise(x=>setTimeout(x,200));const cpu=Store.insert('inventory',{category:'CPU',manufacturer:'AMD',model:'Ryzen 5 5600',purchasePrice:12000,currency:'RSD',estimatedMarketValue:0,purchaseDate:'2026-11-01',status:'IN_STORAGE',condition:'WORKING',source:'KP'});Store.insert('repairs',{inventoryItemId:cpu.id,cost:1175,currency:'RSD',description:'pins',date:'2026-11-02'});const r=newRigDraft('VAULT EDIT TEST');r.slots.CPU={kind:'INVENTORY',inventoryItemId:cpu.id};state.rigDraft=r;render();await w();const box=document.querySelector('[data-rig-vault-field="CPU.cost"]'),out={editable:!!box&&!box.readOnly};box.value='110';box.dispatchEvent(new Event('change',{bubbles:true}));await w();out.purchase=Store.get('inventory',cpu.id).purchasePrice;const o=document.querySelector('[data-rig-vault-field="CPU.original"]');o.value='150';o.dispatchEvent(new Event('change',{bubbles:true}));await w();out.emv=Store.get('inventory',cpu.id).estimatedMarketValue;Store.remove('inventory',cpu.id);state.rigDraft=previous;render();return out})()`);
    check("Vault part Paid and Original are editable in the rig and save to the Parts Vault record (extras kept)", vaultEdit.editable && vaultEdit.purchase === 11750 && vaultEdit.emv === 17625, JSON.stringify(vaultEdit));
    const vaultPostage = await evaluate(`(async()=>{const previous=state.rigDraft,w=()=>new Promise(x=>setTimeout(x,200));const it=Store.insert('inventory',{category:'CPU',manufacturer:'AMD',model:'Ryzen 5 5600',purchasePrice:12000,currency:'RSD',estimatedMarketValue:0,purchaseDate:'2026-11-01',status:'IN_STORAGE',condition:'WORKING',source:'KP'});const r=newRigDraft('VAULT POSTAGE TEST');r.slots.CPU={kind:'INVENTORY',inventoryItemId:it.id};r.slots.PSU={kind:'PLANNED',label:'Corsair CX550',cost:4700,originalPrice:0,currency:'RSD'};state.rigDraft=r;render();await w();const out={vaultIcon:!!document.querySelector('[data-rig-postage-add="CPU"]'),plannedIcon:!!document.querySelector('[data-rig-postage-add="PSU"]')};document.querySelector('[data-rig-postage-add="CPU"]').click();await w();out.saved=!(r.postagePaid&&r.postagePaid.CPU)&&!!(Store.get('inventory',it.id).postage&&Store.get('inventory',it.id).postage.amount>0);out.lit=!!document.querySelector('[data-rig-postage-on="CPU"]');out.allocLit=(document.querySelector('[data-rig-alloc-post="CPU"]')||{className:''}).className.includes('is-on')||!document.querySelector('[data-rig-alloc-post="CPU"]');document.querySelector('[data-rig-postage-on="CPU"]').click();await w();out.offAgain=!Store.get('inventory',it.id).postage&&!!document.querySelector('[data-rig-postage-add="CPU"]');Store.remove('inventory',it.id);state.rigDraft=previous;render();return out})()`);
    check("every component row has the postage envelope; on a Vault part it turns the part's own Parts Vault postage on and off (one postage, in sync)", vaultPostage.vaultIcon && vaultPostage.plannedIcon && vaultPostage.saved && vaultPostage.lit && vaultPostage.allocLit && vaultPostage.offAgain, JSON.stringify(vaultPostage));
    const quickSave = await evaluate(`(async()=>{const previous=state.rigDraft,r=newRigDraft("FAST SAVE TEST");r.budget=320*117.5;r.budgetCurrency="EUR";r.budgetRequired=true;state.rigDraft=r;render();const budget=document.querySelector("[data-rig-budget-input]");budget.value="330";budget.dispatchEvent(new Event("input",{bubbles:true}));const button=document.querySelector("[data-rig-save]");button.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}));await new Promise(resolve=>setTimeout(resolve,240));const stayed=button.isConnected;button.dispatchEvent(new PointerEvent("pointerup",{bubbles:true}));button.click();const saved=r.id&&Store.get("rigs",r.id),result={stayed,saved:!!saved,budget:saved&&saved.budget,notice:state.rigNotice&&state.rigNotice.text};state.rigDraft=previous;state.rigNotice=null;render();return result})()`);
    check("quick Save after budget typing survives the queued redraw", quickSave.stayed && quickSave.saved && Math.abs(quickSave.budget - 38775) < 0.01 && quickSave.notice === "Saved.", JSON.stringify(quickSave));
    const lockedSave = await evaluate(`(()=>{const previous=state.rigDraft,r=newRigDraft("LOCKED SAVE TEST");r.budget=320*117.5;r.budgetCurrency="EUR";r.budgetRequired=true;state.rigDraft=r;render();const count=Store.all("rigs").length;Store._writeLocked=true;Store.error={type:"EXTERNAL_CHANGE",message:"Reload this tab before making more edits."};document.querySelector("[data-rig-save]").click();const result={id:r.id,before:count,count:Store.all("rigs").length,notice:state.rigNotice&&state.rigNotice.text};Store._writeLocked=false;Store.error=null;state.rigDraft=previous;state.rigNotice=null;render();return result})()`);
    check("locked storage never claims Rig Save succeeded", !lockedSave.id && lockedSave.count === lockedSave.before && /Rig not saved/.test(lockedSave.notice), JSON.stringify(lockedSave));
    const rsdTyping = await evaluate(`(()=>{const inp=document.querySelector('input[data-rig-slot-field="CPU.cost"]');const box=inp&&inp.__pnCv;if(!inp||!box)return{missing:true};box.querySelector('[data-cv-b="RSD"]').click();inp.value='12500';inp.dispatchEvent(new Event('input',{bubbles:true}));return{value:inp.value,cost:state.rigDraft.slots.CPU.cost,currency:box.getAttribute('data-cv-cur')}})()`);
    await delay(260);
    const rsdAfter = await evaluate(`(()=>{const inp=document.querySelector('input[data-rig-slot-field="CPU.cost"]');return{value:inp&&inp.value,cost:state.rigDraft.slots.CPU.cost}})()`);
    check("RSD paid entry stays in the field while typing", !rsdTyping.missing && rsdTyping.value === "12500" && rsdTyping.currency === "RSD" && rsdAfter.value === "12500" && rsdAfter.cost === 12500, JSON.stringify({rsdTyping,rsdAfter}));
    await evaluate(`(()=>{state.rigDraft.slots.CPU.cost=10000;render();return true})()`);
    const v2 = await evaluate(`(()=>{const r=state.rigDraft;r.targetMarginPct=20;render();const q=s=>document.querySelector(s);const out={};out.health=!!q('.bw-health .pn-shop-read');out.addChips=document.querySelectorAll('[data-bw-add-slot]').length;out.hiddenRows=document.querySelectorAll('.rig-slot-row[hidden]').length;out.psu=!!q('select[data-rig-slot-mode="PSU"]')&&q('select[data-rig-slot-mode="PSU"]').closest('.rig-slot-row').offsetHeight>0;out.cooler=!!q('select[data-rig-slot-mode="COOLER"]')&&q('select[data-rig-slot-mode="COOLER"]').closest('.rig-slot-row').offsetHeight>0;out.case=!!q('select[data-rig-slot-mode="CASE"]')&&q('select[data-rig-slot-mode="CASE"]').closest('.rig-slot-row').offsetHeight>0;out.deadTiles=['profitnode-rig-performance','profitnode-gear-tier'].every(k=>{const e=q('[data-bw-kpi="'+k+'"]');return !e||getComputedStyle(e).display==='none'});out.apply=!!q('[data-bw-apply-sale]');out.dirty0=q('.pn-rig-cmd-top').dataset.bwDirty;out.conv=!!q('[data-bw-conv]');let copied='';const orig=window.rigCopyText;window.rigCopyText=t=>{copied=t};q('[data-bw-copy-listing]').click();out.listing=copied;window.rigCopyText=orig;const ps=q('select[data-rig-slot-mode="PSU"]');ps.value='PLANNED';ps.dispatchEvent(new Event('change',{bubbles:true}));out.dirty1=q('.pn-rig-cmd-top').dataset.bwDirty;state.rigDraft.slots.PSU.cost=4700;render();q('[data-bw-apply-sale]').click();state.rigDraft.slots.PSU.cost=0;out.sale=state.rigDraft.expectedSalePrice;return out})()`);
    check("Build health block, always-visible PSU/Case/Cooler rows (no optional add chips) and dead tiles behave", v2.health && v2.addChips === 0 && v2.hiddenRows === 0 && v2.psu && v2.case && v2.cooler && v2.deadTiles && v2.conv, JSON.stringify(v2));
    check("Copy listing text builds customer-facing spec without placeholders", /^Desktop PC/.test(v2.listing) && /CPU: AMD Ryzen 5 5600/.test(v2.listing) && !/select/i.test(v2.listing), JSON.stringify(v2.listing));
    check("Unsaved cue is present and set after an edit; suggested price works", (v2.dirty0 === "0" || v2.dirty0 === "1") && v2.dirty1 === "1" && v2.apply && v2.sale > 0, JSON.stringify(v2));
    await evaluate(`(()=>{const gate=document.getElementById('pn-cloud-gate');if(gate)gate.remove();return true})()`);
    const source = 'select[data-rig-slot-mode="RAM"]';
    const sourcePoint = await evaluate(`(()=>{const s=document.querySelector('${source}');s.scrollIntoView({block:'center'});const r=s.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    const clickPoint = async point => {
      await cdp.send("Input.dispatchMouseEvent", {...point,type:"mousePressed",button:"left",clickCount:1});
      await cdp.send("Input.dispatchMouseEvent", {...point,type:"mouseReleased",button:"left",clickCount:1});
    };
    await clickPoint(sourcePoint);
    const picker = await evaluate(`(()=>{const s=document.querySelector('${source}'),option=s.querySelector('[value="PLANNED"]'),rect=option.getBoundingClientRect(),style=getComputedStyle(s,'::picker(select)');return{open:s.matches(':open'),appearance:style.appearance,background:style.backgroundColor,text:getComputedStyle(option).color,point:{x:rect.x+rect.width/2,y:rect.y+rect.height/2}}})()`);
    check("RAM Source opens a dark browser-rendered picker with readable options", picker.open && picker.appearance === "base-select" && picker.background === "rgb(27, 22, 35)" && picker.text === "rgb(244, 239, 247)", JSON.stringify(picker));
    if (picker.open) await clickPoint(picker.point);
    check("Choosing Planned still updates the RAM slot", await evaluate(`document.querySelector('${source}').value === 'PLANNED' && state.rigDraft.slots.RAM.kind === 'PLANNED'`));
    await evaluate(`document.querySelector('.content').scrollTop=0`);
    const shot = await cdp.send("Page.captureScreenshot", {format:"png", captureBeyondViewport:false});
    fs.writeFileSync(process.env.PN_RIG_SCREENSHOT || path.join(os.tmpdir(), "profitnode-rig-compact-1920.png"), Buffer.from(shot.data, "base64"));
    check("compact editor renders a valid 1920x1080 frame", !!shot.data && shot.data.length > 10000);

    const bundle = await evaluate(`(async()=>{const keep=state.rigDraft,w=()=>new Promise(x=>setTimeout(x,150)),q=s=>document.querySelector(s);
      const r=newRigDraft('BUNDLE BROWSER TEST');r.budget=50000;r.slots.CPU={kind:'PLANNED',label:'AMD Ryzen 5 5600',cost:10000,originalPrice:0,currency:'RSD'};state.rigDraft=r;render();await w();
      const out={};let p=q('[data-bundle-panel]');out.present=!!p;out.collapsed=p&&!p.open;out.afterComponents=!!(p&&p.previousElementSibling&&p.previousElementSibling.matches('.panel')&&p.closest('.bw-ws-main'));
      p.querySelector('summary').click();await w();p=q('[data-bundle-panel]');
      const name=p.querySelector('[data-bundle-new-name]');name.value='24-inch test monitor';p.querySelector('[data-bundle-create]').click();await w();
      p=q('[data-bundle-panel]');out.open=p&&p.open;out.rows=p.querySelectorAll('[data-bundle-row]').length;out.unknown=!!p.querySelector('[data-bundle-known="0"] .pn-bx-unknown');
      const it=Store.all('inventory').find(i=>i.model==='24-inch test monitor');out.vault=!!it&&it.costUnknown===true&&it.peripheralType==='MONITOR';
      const bp=p.querySelector('[data-bundle-bundleprice]');bp.value='55000 RSD';bp.dispatchEvent(new Event('change',{bubbles:true}));await w();
      const pv=q('[data-bundle-preview]');out.revenue=pv&&pv.getAttribute('data-bundle-revenue');out.profit=pv&&pv.getAttribute('data-bundle-profit');out.provisional=/Provisional surplus/.test(pv?pv.textContent:'');
      out.overflow=document.documentElement.scrollWidth>document.documentElement.clientWidth+1;
      q('[data-bundle-panel]').scrollIntoView({block:'start'});out.hw=JSON.stringify(rigHardwareProfile(r));
      window.__pnBundleKeep=keep;return out})()`);
    check("Peripherals & extras sits under Components, collapsed while empty", bundle.present && bundle.collapsed && bundle.afterComponents, JSON.stringify(bundle));
    check("creating an extra from the rig makes an unknown-cost Vault monitor and shows it", bundle.open && bundle.rows === 1 && bundle.unknown && bundle.vault, JSON.stringify(bundle));
    check("bundle price entry feeds the sale preview as a provisional surplus", bundle.revenue === "55000" && bundle.profit === "45000" && bundle.provisional && !bundle.overflow, JSON.stringify(bundle));
    const bundleShot = await cdp.send("Page.captureScreenshot", {format:"png", captureBeyondViewport:false});
    fs.writeFileSync(path.join(os.tmpdir(), "profitnode-rig-bundle-1920.png"), Buffer.from(bundleShot.data, "base64"));
    for(const width of [1366, 1024, 768, 1920]){
      await cdp.send("Emulation.setDeviceMetricsOverride",{width,height:900,deviceScaleFactor:1,mobile:false});
      const view=await evaluate(`(async()=>{await new Promise(r=>setTimeout(r,180));const p=document.querySelector('[data-bundle-panel]');return [p.clientWidth,p.scrollWidth,p.innerText.includes("Unknown"),document.querySelector('.pn-rig-results-primary')?.innerText.includes("Provisional profit")]})()`);
      check("Bundle fields fit and label provisional figures at "+width,view&&view[0]>0&&view[1]<=view[0]+1&&view[2]&&view[3],JSON.stringify(view));
    }
    await cdp.send("Emulation.setDeviceMetricsOverride",{width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const consent=await evaluate(`(async()=>{
      const q=s=>document.querySelector(s), wait=()=>new Promise(r=>setTimeout(r,130)), ask=window.confirm,al=window.alert, out={};
      try{
        window.alert=m=>out.alert=m;
        const id=saveRigDraft();Actions.assembleRig(id);state.rigDraft=JSON.parse(JSON.stringify(Store.get("rigs",id)));render();await wait();
        const before=JSON.stringify(Store.load().treasury);
        window.confirm=m=>{out.warning=m;return false};q('[data-mark-rig-sold]').click();await wait();
        out.cancelled=before===JSON.stringify(Store.load().treasury)&&!Store.all("sales").some(s=>s.rigId===id);
        window.confirm=()=>true;q('[data-mark-rig-sold]').click();await wait();
        const sale=Store.all("sales").find(s=>s.rigId===id), cash=JSON.stringify(Store.load().treasury);
        openForm("inventory",sale.bundle.extras[0].inventoryItemId);await wait();
        out.link=q(".modal").innerText.includes("No individual price allocated")&&!!q("[data-view-inventory-sale]");
        q(".modal [data-view-inventory-sale]").click();await wait();
        const box=q("[data-adjust-item]");box.open=true;box.querySelector("[data-adjust-cost]").value="2300";box.querySelector("[data-adjust-reason]").value="Receipt";
        q("[data-adjust-sale]").click();await wait();
        out.adjusted=saleDerived(Store.get("sales",sale.id)).profit===42700&&cash===JSON.stringify(Store.load().treasury)&&q("[data-bundle-ledger]").innerText.includes("Receipt");
        const form=q('[data-entity-form="sale"]');form.querySelector('[name="buyerPrice"]').value="54000";
        form.requestSubmit();await wait();
        out.updated=Store.get("sales",sale.id).buyerPrice===54000&&saleDerived(Store.get("sales",sale.id)).profit===41700;
        closeModal();Actions.removeSale(sale.id);state.route="rigbuild";return out;
      }catch(e){out.error=String(e);return out}finally{window.confirm=ask;window.alert=al}
    })()`);
    check("Cancelling the unknown-cost warning leaves the ledger untouched",consent?.cancelled&&/Provisional profit/.test(consent.warning),JSON.stringify(consent));
    check("Bundled Vault item links to its Ledger correction without individual profit",consent?.link&&consent.adjusted&&consent.updated,JSON.stringify(consent));
    await evaluate(`(()=>{state.rigDraft=window.__pnBundleKeep;render();document.querySelector('.content').scrollTop=0;return true})()`);

    await evaluate(`(()=>{window.__pnKeepDraft=JSON.stringify(state.rigDraft);const part=(t,l,c,o)=>({kind:'PLANNED',catalogType:t,label:l,cost:c,originalPrice:o,currency:'RSD'}),r=newRigDraft('BLOODWORKS CONSOLE TEST');r.budget=90000;
      r.slots.CPU=part('CPU','AMD Ryzen 5 5600',10500,14000);r.slots.GPU=part('GPU','NVIDIA RTX 3060 12GB',26000,32000);r.slots.MOBO=part('MOBO','ASRock B450M Pro4 R2.0',7200,9000);
      r.slots.RAM=Object.assign(part('RAM','Corsair Vengeance LPX 16GB (2x8GB) DDR4 3200MHz',4200,5500),{ram:{technology:'DDR4',dimmType:'UDIMM',moduleCount:2,perModuleCapacity:8,totalCapacity:16,speed:3200,casLatency:16}});
      r.slots.PSU=part('PSU','Montech CENTURY 550W',6000,7500);r.slots.CASE=part('CASE','Generic ATX Airflow Case',3500,4500);r.slots.COOLER=part('COOLER','Thermalright Assassin X 120 Refined SE',2100,2600);r.slots.STORAGE=part('STORAGE','Samsung 970 EVO Plus 1TB',5400,7000);
      state.rigDraft=r;state.rigCompactPanels={};render();saveRigDraft();render();const g=document.getElementById('pn-cloud-gate');if(g)g.remove();document.querySelector('.content').scrollTop=0;return true})()`);
    await delay(150);
    const consoleUi = await evaluate(`(()=>{const rows=Array.from(document.querySelectorAll('.rig-slot-row')),label=r=>r.querySelector('.rig-slot-label').textContent.trim().toUpperCase(),box=e=>{const b=e.getBoundingClientRect();return{l:Math.round(b.left),r:Math.round(b.right),w:Math.round(b.width),h:Math.round(b.height)}};
      const colors={};rows.forEach(r=>colors[label(r)]=getComputedStyle(r.querySelector('.rig-slot-label')).color);
      const spacing=e=>{if(!e)return null;const s=getComputedStyle(e),f=parseFloat(s.fontSize),ws=parseFloat(s.wordSpacing)||0,ls=parseFloat(s.letterSpacing)||0;return{text:e.textContent.trim().slice(0,30),ratioWord:+(ws/f).toFixed(2),ratioLetter:+(ls/f).toFixed(2)}};
      const pseudo=(e,p)=>{const s=getComputedStyle(e,p),f=parseFloat(s.fontSize);return{text:s.content,ratioWord:+((parseFloat(s.wordSpacing)||0)/f).toFixed(2),ratioLetter:+((parseFloat(s.letterSpacing)||0)/f).toFixed(2)}};
      const kpi=k=>document.querySelector('[data-bw-kpi="'+k+'"]');
      const labels=[spacing(document.querySelector('.pn-rig-cmd-top h1')),spacing(document.querySelector('.bw-ws-main>.panel>.panel-head h2')),spacing(rows.map(r=>r.querySelector('.rig-slot-label')).find(x=>x.textContent.trim().toUpperCase()==='PRIMARY STORAGE'))]
        .concat(Array.from(document.querySelectorAll('.pn-rig-fold>summary>b')).map(spacing)).concat([spacing(kpi('expected-sale-price').querySelector('.kpi-label')),spacing(kpi('target-margin').querySelector('.kpi-label'))]).concat(Array.from(document.querySelectorAll('.rig-slot-columns>span')).map(spacing));
      const cols=rows.map(r=>({paid:box(r.querySelector('.rig-slot-price:not(.is-secondary) input')),orig:box(r.querySelector('.rig-slot-price.is-secondary input')),act:box(r.querySelector('.rig-slot-actions')),src:box(r.querySelector('.rig-slot-control>select')),part:box(r.querySelector('.rig-slot-detail'))}));
      const same=k=>cols.every(c=>Math.abs(c[k].l-cols[0][k].l)<=1&&Math.abs(c[k].r-cols[0][k].r)<=1);
      const single=rows.filter(r=>['CPU','GPU','MOTHERBOARD','PSU','PRIMARY STORAGE'].includes(label(r))).map(r=>Math.round(r.getBoundingClientRect().height));
      const profit=kpi('expected-profit').querySelector('.kpi-value');
      return{colors,unique:new Set(Object.values(colors)).size,labels,aligned:{paid:same('paid'),orig:same('orig'),act:same('act'),src:same('src'),part:same('part')},partWidest:cols.every(c=>c.part.w>c.src.w*2&&c.part.w>c.paid.w*3),header:Array.from(document.querySelectorAll('.rig-slot-columns>span')).map(x=>x.textContent).join('|'),headerVisible:getComputedStyle(document.querySelector('.rig-slot-columns')).display==='grid',single,
        unsetProfitHidden:getComputedStyle(profit.closest('.kpi')).display==='none',salePrompt:(document.querySelector('[data-bw-focus-sale]')||{}).textContent||'',saleState:document.querySelector('.pn-rig-results-primary').dataset.bwSale,checkSummary:document.querySelector('[data-rig-fold=check]>summary').textContent}})()`);
    const expectColors = {"CPU":"rgb(57, 198, 244)","GPU":"rgb(178, 92, 255)","RAM":"rgb(47, 224, 168)","MOTHERBOARD":"rgb(242, 201, 76)","PSU":"rgb(255, 138, 61)","CASE":"rgb(185, 195, 208)","COOLER":"rgb(255, 95, 176)","PRIMARY STORAGE":"rgb(79, 107, 255)"};
    check("BLOODWORKS keeps one identity color per component category", consoleUi.unique === 8 && Object.keys(expectColors).every(k => consoleUi.colors[k] === expectColors[k]), JSON.stringify(consoleUi.colors));
    check("BLOODWORKS labels keep normal word spacing without extreme tracking", consoleUi.labels.length >= 12 && consoleUi.labels.every(x => x && x.ratioWord >= 0 && x.ratioWord <= 0.1 && x.ratioLetter <= 0.18), JSON.stringify(consoleUi.labels));
    check("component list exposes a quiet column header", consoleUi.headerVisible && consoleUi.header === "Component|Source|Part|Paid|Original|Family", consoleUi.header);
    check("source, part, prices and FAMILY align vertically across every bay", Object.values(consoleUi.aligned).every(Boolean) && consoleUi.partWidest, JSON.stringify(consoleUi.aligned));
    check("single-line bays stay compact at 1920px", consoleUi.single.length === 5 && consoleUi.single.every(h => h <= 114), JSON.stringify(consoleUi.single));
    check("unset sale price replaces profit, ROI and margin with one sale-price prompt", consoleUi.saleState === "unset" && consoleUi.unsetProfitHidden && /SET EXPECTED SALE PRICE/i.test(consoleUi.salePrompt), JSON.stringify({saleState:consoleUi.saleState,hidden:consoleUi.unsetProfitHidden,prompt:consoleUi.salePrompt}));
    const slim = await evaluate(`(()=>{const ram=document.querySelector('[data-rig-catalog-item="RAM"]').closest('.rig-slot-row'),adv=ram.querySelector('.pn-bw-ram-adv'),vis=e=>!!e&&e.getClientRects().length>0;
      const coreVisible=['technology','moduleCount','perModuleCapacity','speed','casLatency'].filter(k=>vis(ram.querySelector('[data-rig-ram-field="'+k+'"]'))).length;
      const advHidden=['voltage','partNumber','matchedKit','rgb','xmp','expo','notes'].filter(k=>{const el=ram.querySelector('[data-rig-ram-field="'+k+'"]'),d=el&&el.closest('details');return !!d&&!d.open}).length;
      const list=document.querySelector('.pn-bc-details-list'),pass=list.querySelectorAll('[data-bc-level="PASS"]'),passVisible=Array.from(pass).filter(vis).length;
      const foot=document.querySelector('.pn-rig-budget-foot').textContent;
      document.querySelector('[data-bw-focus-sale]').click();const focused=document.activeElement&&document.activeElement.dataset.rigField;
      return{advOpen:adv&&adv.open,coreVisible,advHidden,ramHeight:Math.round(ram.getBoundingClientRect().height),pass:pass.length,passVisible,chips:vis(document.querySelector('.pn-rig-fold-check .pn-bc-chips')),toggle:(document.querySelector('[data-bw-show-verified]')||{}).textContent,foot,focused}})()`);
    check("RAM keeps core fields inline and folds the seven advanced fields", slim.advOpen === false && slim.coreVisible === 5 && slim.advHidden === 7 && slim.ramHeight <= 215, JSON.stringify(slim));
    check("Build Check hides duplicate count chips and verified rows behind one toggle", slim.pass > 0 && slim.passVisible === 0 && !slim.chips && new RegExp("SHOW " + slim.pass + " VERIFIED").test(slim.toggle || ""), JSON.stringify(slim));
    check("budget footer states the counted cost and limit", /^new cash cost .* of .* budget\.$/i.test(slim.foot.trim()), slim.foot);
    check("sale-price prompt focuses the Expected Sale Price input", slim.focused === "expectedSalePrice", JSON.stringify(slim));
    const verifiedToggle = await evaluate(`(()=>{document.querySelector('[data-bw-show-verified]').click();const shown=Array.from(document.querySelectorAll('.pn-bc-details-list [data-bc-level="PASS"]')).filter(e=>e.getClientRects().length).length;document.querySelector('[data-bw-show-verified]').click();const hidden=Array.from(document.querySelectorAll('.pn-bc-details-list [data-bc-level="PASS"]')).filter(e=>e.getClientRects().length).length;return{shown,hidden}})()`);
    check("verified Build Check rows can be shown and hidden again", verifiedToggle.shown > 0 && verifiedToggle.hidden === 0, JSON.stringify(verifiedToggle));
    await evaluate(`(()=>{document.querySelector('.content').scrollTop=0;return true})()`);
    await delay(250);
    const premium = await evaluate(`(()=>{const rowOf=k=>document.querySelector('[data-rig-slot-mode="'+k+'"]').closest('.rig-slot-row'),dot=k=>{const d=rowOf(k).querySelector('[data-bw-bay-status]');return d&&d.dataset.bwBayStatus},dock=document.querySelector('[data-bw-dock]');
      return{dots:document.querySelectorAll('.rig-slot-row [data-bw-bay-status]').length,psu:dot('PSU'),storage:dot('STORAGE'),labelWidthOk:Array.from(document.querySelectorAll('.rig-slot-label')).every(l=>l.scrollWidth<=l.clientWidth+1),
        sources:Array.from(document.querySelectorAll('[data-rig-slot-mode="CPU"] option')).map(o=>o.value+':'+o.textContent).join('|'),sim:(document.querySelector('.pn-bw-sim')||{}).textContent,
        deleteInMenu:!!document.querySelector('.pn-bw-more [data-confirm-delete^="rig:"]'),deleteVisible:Array.from(document.querySelectorAll('[data-confirm-delete^="rig:"]')).some(b=>{const d=b.closest('details');return !d||d.open}),
        unmatched:['CASE','COOLER'].filter(k=>{const rt=document.querySelector('.pn-ctag [data-rig-component-rating="'+k+'"]');const line=rt&&rt.closest('.pn-ctag');return rt&&rt.getAttribute('data-rating-state')==='missing'&&(line.textContent.match(/Not in catalog/g)||[]).length===1&&!line.querySelector('.pn-bw-unmatched')}).length,familyButtons:document.querySelectorAll('[data-rig-copy-slot-to-family]').length,family:document.querySelector('.pn-rig-cmd[data-rig-view=editor]').dataset.bwFamily,
        dockGone:!document.querySelector('[data-bw-dock],.pn-bw-dock'),sideSticky:getComputedStyle(document.querySelector('.bw-ws-side')).position==='sticky',countChip:!!document.querySelector('.bw-ws-main>.panel .pn-bw-bay-count'),bayWords:/BAY\s*0\d|CONFIGURATION BAY|COMPONENT BAYS/i.test(document.querySelector('.pn-rig-cmd-top').textContent+document.querySelector('.pn-rig-cmd[data-rig-view=editor]').textContent)}})()`);
    check("only bays with a Build Check problem carry a worded flag mapped from its findings", premium.dots >= 1 && premium.dots < 8 && premium.psu === "WARN" && !premium.storage && premium.labelWidthOk, JSON.stringify(premium));
    check("source selector uses short tags without changing values (plus Client's for partial jobs)", premium.sources === "EMPTY:Empty|INVENTORY:Vault|PLANNED:Planned|CLIENT:Client's", premium.sources);
    check("simulation note is a chip and DELETE RIG lives in the overflow menu", premium.sim === "SIMULATION" && premium.deleteInMenu && !premium.deleteVisible, JSON.stringify(premium));
    check("unmatched case and cooler say Not in catalog once, on the rating line, instead of the long sentence", premium.unmatched === 2, JSON.stringify(premium));
    check("FAMILY copy is hidden when the rig has no sibling variants", premium.family === "solo" && premium.familyButtons === 0, JSON.stringify(premium));
    check("workspace has no floating dock or bay wording, keeps the config count chip, and pins budget and pricing beside the parts list", premium.dockGone && premium.countChip && !premium.bayWords && premium.sideSticky, JSON.stringify(premium));
    const withSibling = await evaluate(`(()=>{document.querySelector('.content').scrollTop=0;Actions.duplicateRig(state.rigDraft.id);render();return{buttons:document.querySelectorAll('[data-rig-copy-slot-to-family]').length,family:document.querySelector('.pn-rig-cmd[data-rig-view=editor]').dataset.bwFamily||''}})()`);
    check("FAMILY copy returns once a sibling variant exists", withSibling.buttons === 8 && withSibling.family === "", JSON.stringify(withSibling));
    check("Build Check summary shows verdict and counts while collapsed", /^BUILD CHECK(PASS|WARNING|FAIL|UNVERIFIED) · .*\d+ VERIFIED · \d+ UNVERIFIED/i.test(consoleUi.checkSummary.replace(/(COLLAPSE|EXPAND)$/, "")), consoleUi.checkSummary);
    const hoverBefore = await evaluate(`(()=>{document.activeElement&&document.activeElement.blur&&document.activeElement.blur();document.querySelector('.content').scrollTop=0;const r=document.querySelector('.rig-slot-row'),b=r.getBoundingClientRect(),l=r.querySelector('.rig-slot-label').getBoundingClientRect();return{x:Math.round(b.left+b.width*0.3),y:Math.round(b.top+8),pad:getComputedStyle(r).padding,label:[l.left,l.top].join(',')}})()`);
    await cdp.send("Input.dispatchMouseEvent", {type:"mouseMoved", x:hoverBefore.x, y:hoverBefore.y});
    await delay(250);
    const hoverAfter = await evaluate(`(()=>{const r=document.querySelector('.rig-slot-row'),l=r.querySelector('.rig-slot-label').getBoundingClientRect();return{hover:r.matches(':hover'),pad:getComputedStyle(r).padding,label:[l.left,l.top].join(',')}})()`);
    check("row hover never moves text or changes padding", hoverAfter.hover && hoverAfter.pad === hoverBefore.pad && hoverAfter.label === hoverBefore.label, JSON.stringify({hoverBefore, hoverAfter}));
    const salePos = await evaluate(`(()=>{state.rigDraft.expectedSalePrice=90000;render();const v=document.querySelector('[data-bw-kpi="expected-profit"] .kpi-value');return{state:document.querySelector('.pn-rig-results-primary').dataset.bwSale,color:getComputedStyle(v).color,basis:(document.querySelector('[data-bw-profit-basis]')||{}).textContent,cost:(document.querySelector('[data-bw-kpi="estimated-build-cost"] .kpi-value')||{}).textContent}})()`);
    check("pricing names estimated build cost and shows the EUR profit formula", salePos.state === "set" && salePos.color === "rgb(95, 224, 144)" && /sale target €.* − build cost €/.test(salePos.basis || "") && /€\d/.test(salePos.cost || ""), JSON.stringify(salePos));
    for (const [width, height] of [[1440,900],[1024,768],[768,1024],[390,844]]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {width,height,deviceScaleFactor:1,mobile:false});
      await delay(150);
      const full = await evaluate(`(()=>{const c=document.querySelector('.content'),rows=Array.from(document.querySelectorAll('.rig-slot-row'));return{docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,contentOverflow:c.scrollWidth>c.clientWidth,visible:rows.every(r=>{const p=r.querySelector('.rig-slot-price input'),l=r.querySelector('.rig-slot-label'),d=r.querySelector('.rig-slot-detail');return p.getBoundingClientRect().width>40&&l.getBoundingClientRect().width>20&&d.getBoundingClientRect().width>120})}})()`);
      check(width + "px fully-populated BLOODWORKS has no horizontal overflow and keeps labels, parts and costs visible", !full.docOverflow && !full.contentOverflow && full.visible, JSON.stringify(full));
    }
    await cdp.send("Emulation.setDeviceMetricsOverride", {width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await evaluate(`(()=>{state.rigDraft=JSON.parse(window.__pnKeepDraft);render();return true})()`);
    await delay(120);

    for (const width of [1440, 1024, 768, 390]) {
      await cdp.send("Emulation.setDeviceMetricsOverride", {width,height:900,deviceScaleFactor:1,mobile:false});
      await delay(120);
      const responsive = await evaluate(`(()=>{const budget=document.querySelector('.pn-rig-budget');const results=document.querySelector('.pn-rig-results-primary');const content=document.querySelector('.content');return{workspaceColumns:getComputedStyle(document.querySelector('.bw-ws')).gridTemplateColumns.split(' ').length,budgetFits:budget.getBoundingClientRect().right<=content.getBoundingClientRect().right+1&&results.getBoundingClientRect().right<=content.getBoundingClientRect().right+1,docOverflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,contentOverflow:content.scrollWidth>content.clientWidth,culprits:content.scrollWidth>content.clientWidth?Array.from(content.querySelectorAll("*")).filter(el=>el.getBoundingClientRect().right>content.getBoundingClientRect().right+1).slice(0,8).map(el=>el.tagName+"."+String(el.className).slice(0,40)+":"+Math.round(el.getBoundingClientRect().right)):[]}})()`);
      const expectedWorkspaceColumns = width >= 1360 ? 2 : 1;
      check(width + "px workspace is responsive: parts and summary sit side by side from 1360px, stacked below, nothing overflows", !responsive.docOverflow && !responsive.contentOverflow && responsive.budgetFits && responsive.workspaceColumns === expectedWorkspaceColumns, JSON.stringify(responsive));
    }
    await cdp.send("Emulation.setDeviceMetricsOverride", {width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    const interaction = await evaluate(`(()=>{const budget=document.querySelector('[data-rig-budget-input]');budget.value='60000';budget.dispatchEvent(new Event('input',{bubbles:true}));const mode=document.querySelector('select[data-rig-budget-mode]');mode.value='NEW_CASH';mode.dispatchEvent(new Event('change',{bubbles:true}));saveRigDraft();const saved=Store.get('rigs',state.rigDraft.id);return{draftBudget:state.rigDraft.budget,draftMode:state.rigDraft.budgetMode,savedBudget:saved&&saved.budget,savedMode:saved&&saved.budgetMode}})()`);
    check("budget and mode persist with the rig record", interaction.draftBudget === 60000 && interaction.draftMode === "NEW_CASH" && interaction.savedBudget === 60000 && interaction.savedMode === "NEW_CASH", JSON.stringify(interaction));
    const eurEntry = await evaluate(`(()=>{const selector=document.querySelector('[data-rig-budget-currency]');selector.value='EUR';selector.dispatchEvent(new Event('change',{bubbles:true}));const before=document.querySelector('[data-rig-budget-input]').value;const budget=document.querySelector('[data-rig-budget-input]');budget.value='500';budget.dispatchEvent(new Event('input',{bubbles:true}));render();const draft=state.rigDraft;const stat=document.querySelector('.pn-rig-budget-stat.is-result b').textContent;saveRigDraft();const saved=Store.get('rigs',draft.id);return{globalCurrency:displayCurrency(),before,amount:document.querySelector('[data-rig-budget-input]').value,currency:document.querySelector('[data-rig-budget-currency]').value,storedBudget:draft.budget,savedBudget:saved.budget,savedCurrency:saved.budgetCurrency,remaining:stat}})()`);
    check("EUR budget entry works while global currency stays RSD", eurEntry.globalCurrency === "RSD" && eurEntry.currency === "EUR" && eurEntry.storedBudget === 58750 && eurEntry.amount === "500" && eurEntry.remaining.includes("€202.13"), JSON.stringify(eurEntry));
    check("EUR budget and currency persist with rig record", eurEntry.savedBudget === 58750 && eurEntry.savedCurrency === "EUR", JSON.stringify(eurEntry));
    const currencyRoundTrip = await evaluate(`(()=>{const selector=document.querySelector('[data-rig-budget-currency]');selector.value='RSD';selector.dispatchEvent(new Event('change',{bubbles:true}));const rsdValue=document.querySelector('[data-rig-budget-input]').value;const rsdRemaining=document.querySelector('.pn-rig-budget-stat.is-result b').textContent;const unchanged=state.rigDraft.budget;const saved=Store.get('rigs',state.rigDraft.id);state.rigDraft=JSON.parse(JSON.stringify(saved));render();return{rsdValue,rsdRemaining,unchanged,restoredCurrency:document.querySelector('[data-rig-budget-currency]').value,restoredAmount:document.querySelector('[data-rig-budget-input]').value,restoredBudget:state.rigDraft.budget}})()`);
    check("changing EUR to RSD converts display, not the budget", currencyRoundTrip.rsdValue === "58.750" && currencyRoundTrip.rsdRemaining.includes("23.750 RSD") && currencyRoundTrip.unchanged === 58750, JSON.stringify(currencyRoundTrip));
    check("reloading saved rig restores the independent EUR selection", currencyRoundTrip.restoredCurrency === "EUR" && currencyRoundTrip.restoredAmount === "500" && currencyRoundTrip.restoredBudget === 58750, JSON.stringify(currencyRoundTrip));
    const guard = await evaluate(`(()=>{pnRigBudgetBeginUiNew();state.rigDraft=newRigDraft('GUARD BROWSER TEST');state.rigDraft.slots.CPU={kind:'PLANNED',label:'AMD Ryzen 5 5600',cost:10000,originalPrice:12000,currency:'RSD'};render();const before=Store.all('rigs').length;document.querySelector('[data-rig-save]').click();const blocked={rigs:Store.all('rigs').length===before,draftKept:!!state.rigDraft&&state.rigDraft.family==='GUARD BROWSER TEST',error:(document.querySelector('[data-rig-budget-error]')||{}).textContent||'',invalid:document.querySelector('[data-rig-budget-input]').getAttribute('aria-invalid'),focused:document.activeElement===document.querySelector('[data-rig-budget-input]')};const input=document.querySelector('[data-rig-budget-input]');input.value='-5';input.dispatchEvent(new Event('input',{bubbles:true}));const negativeBudget=state.rigDraft.budget;input.value='400';input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('[data-rig-save]').click();const savedRig=Store.all('rigs').find(r=>r.family==='GUARD BROWSER TEST');return{blocked,negativeBudget,savedBudget:savedRig&&savedRig.budget,savedRequired:savedRig&&savedRig.budgetRequired}})()`);
    check("SAVE on a new rig without budget is blocked with inline error and focus", guard.blocked.rigs && guard.blocked.draftKept && guard.blocked.error.length > 10 && guard.blocked.invalid === "true" && guard.blocked.focused, JSON.stringify(guard));
    check("negative input is refused and a valid budget then saves", guard.negativeBudget === null && guard.savedBudget === 400 && guard.savedRequired === true, JSON.stringify(guard));
    await cdp.send("Emulation.setDeviceMetricsOverride", {width:390,height:844,deviceScaleFactor:1,mobile:false});
    await delay(120);
    const mobile = await evaluate(`(()=>{const id=Store.all('rigs').find(r=>r.family==='GUARD BROWSER TEST').id;state.rigDraft=JSON.parse(JSON.stringify(Store.get('rigs',id)));state.rigDraft.expectedSalePrice=30000;state.rigCompactPanels=Object.assign(state.rigCompactPanels||{},{'budget-ledger':true});render();const content=document.querySelector('.content');const rail=document.querySelector('[data-rig-budget-rail]');return{overflow:content.scrollWidth>content.clientWidth||document.documentElement.scrollWidth>document.documentElement.clientWidth,outlook:!document.querySelector('[data-rig-sale-outlook]')&&!!document.querySelector('[data-rig-budget-rail] .pn-rig-budget-rows'),railHeight:Math.round(rail.getBoundingClientRect().height),tone:rail.dataset.budgetTone}})()`);
    check("390px open cost ledger stays inside the viewport without a duplicate sale outlook", !mobile.overflow && mobile.outlook && mobile.tone === "over", JSON.stringify(mobile));
    await cdp.send("Emulation.setDeviceMetricsOverride", {width:1920,height:1080,deviceScaleFactor:1,mobile:false});
    await delay(250);
    const lists = await evaluate(`(()=>{const mk=(n,cpu)=>{state.rigDraft=newRigDraft('LIST TEST');state.rigDraft.variantName=n;state.rigDraft.budget=50000;state.rigDraft.slots.CPU={kind:'PLANNED',label:cpu,cost:10000,originalPrice:12000,currency:'RSD'};saveRigDraft();state.rigDraft=null};mk('MAIN','AMD Ryzen 5 5600');mk('ALT','AMD Ryzen 5 3600');state.route='rigbuild';state.rigFamilyView=null;render();const q=s=>document.querySelector(s);const out={};out.list=!!q('.pn-rig-cmd[data-bw-wl][data-rig-view="list"]');out.listCards=document.querySelectorAll('.pn-rig-cmd .rl-card[data-open-rig-family]').length;out.listBg=getComputedStyle(q('.pn-rig-cmd')).backgroundColor;state.rigFamilyView='LIST TEST';state.rigNotice={tone:'ok',text:'Saved.'};state.rigCompareIds=Store.all('rigs').filter(r=>r.family==='LIST TEST').map(r=>r.id);render();out.fam=!!q('.pn-rig-cmd[data-bw-wl][data-rig-view="family"]');out.notice=!!q('.bw-notice[data-tone="ok"]');out.rows=Array.from(document.querySelectorAll('.pn-rig-cmd tbody tr:not([hidden])')).length;out.hiddenCmp=document.querySelectorAll('.pn-rig-cmd tbody tr[hidden]').length;out.diff=!!q('tr.bw-diff');out.note=!!q('.bw-cmp-note');out.chip=(q('.pn-rank-chip')||{}).textContent;out.btn=(q('.row-actions .btn')||{}).textContent;state.rigNotice=null;state.rigFamilyView=null;state.rigCompareIds=[];render();return out})()`);
    check("Projects list and variant archive wear the workspace style: sentence-case labels, quiet notice, compare shows only filled slots", lists.list && lists.fam && lists.listCards >= 1 && lists.notice && lists.hiddenCmp >= 5 && lists.diff && lists.note && lists.btn === "Open" && /^[A-Z][a-z]/.test(lists.chip || ""), JSON.stringify(lists));
    const vault = await evaluate(`(()=>{Store.insert('inventory',{category:'GPU',manufacturer:'NVIDIA',model:'GT 630',purchaseDate:'2026-10-01',purchasePrice:500,currency:'RSD',estimatedMarketValue:0,source:'OTHER',condition:'WORKING',status:'IN_STORAGE'});state.route='inventory';state.rigDraft=null;state.rigFamilyView=null;render();const q=s=>document.querySelector(s),c=q('.content[data-bw-pv]');return{root:!!c,bg:c&&getComputedStyle(c).backgroundColor,head:Array.from(document.querySelectorAll('thead th')).map(x=>x.textContent.trim()).slice(0,4).join('|'),kicker:(q('.pn-section-kicker')||{}).textContent,opt:(q('select[data-filter="inventory.category"] option')||{}).textContent,chip:(q('tbody .chip:not(.pn-cat-chip)')||{}).textContent,cat:c&&getComputedStyle(q('tbody tr.clickable .pn-cat-chip')).color,tiles:document.querySelectorAll('.pn-aging-strip .pn-intel-cell').length,overflow:c.scrollWidth>c.clientWidth}})()`);
    check("Parts Vault wears the workspace style: solid ground, sentence-case labels, aging tiles, coloured category pills", vault.root && vault.bg === "rgb(16, 12, 22)" && vault.head === "Category|Item|Purchased|Price" && vault.kicker === "Inventory aging" && vault.opt === "All categories" && /^[A-Z][a-z]/.test(vault.chip || "") && vault.cat !== "rgb(201, 193, 210)" && vault.tiles === 5 && !vault.overflow, JSON.stringify(vault));
    const ratingRows = await evaluate(`(async()=>{const mk=(c,man,mod,x)=>Store.insert('inventory',Object.assign({category:c,manufacturer:man,model:mod,purchasePrice:4000,currency:'RSD',estimatedMarketValue:0,purchaseDate:'2026-11-01',status:'IN_STORAGE',condition:'WORKING',source:'KP'},x||{}));const ids={CPU:mk('CPU','AMD','Ryzen 5 5600'),GPU:mk('GPU','Sapphire','Nitro+ Radeon RX 5700 XT 8GB'),MOBO:mk('MOTHERBOARD','Gigabyte','B550 Eagle WiFi6'),PSU:mk('PSU','MSI','MAG A650BN 650W'),CASE:mk('CASE','UGD','Amadeus 3721'),COOLER:mk('COOLING','AMD','AMD Stock Cooler'),STORAGE:mk('STORAGE','Western Digital','WD PC SN5000S 512GB NVMe M.2 SSD'),RAM:mk('RAM','HyperX','Predator 8GB DDR4-3200 CL16',{ramType:'DDR4',moduleCapacity:8,totalCapacity:8,moduleCount:1,ramSpeedMTs:3200,casLatency:16})};const out={};for(const name of ['VALKYRIE TAGS','SECOND RIG TAGS']){const r=newRigDraft(name);r.currency=name==='VALKYRIE TAGS'?'EUR':'RSD';for(const k in ids) r.slots[k]={kind:'INVENTORY',inventoryItemId:ids[k].id};state.route='rigbuild';state.rigDraft=r;render();await new Promise(x=>setTimeout(x,150));out[name]=Array.from(document.querySelectorAll('.rig-slot-row')).filter(row=>row.querySelector('[data-rig-slot-mode]')&&row.querySelector('[data-rig-slot-mode]').value==='INVENTORY').map(row=>{const line=row.querySelector('.pn-ctag'),rt=line&&line.querySelector('[data-rig-component-rating]');return{slot:rt&&rt.getAttribute('data-rig-component-rating'),state:rt&&rt.getAttribute('data-rating-state'),text:rt&&rt.textContent.replace(/\\s+/g,' ').trim(),envInLine:!!(line&&line.querySelector('.pn-rgpg'))}})}const miss=(()=>{state.rigDraft=newRigDraft('MISSING TAGS');state.rigDraft.slots.MOBO={kind:'PLANNED',label:'Mystery Board X99-Z',cost:0,originalPrice:0,currency:'RSD'};render();const rt=document.querySelector('.pn-ctag [data-rig-component-rating="MOBO"]');return rt&&rt.getAttribute('data-rating-state')+':'+rt.textContent.replace(/\\s+/g,' ').trim()})();state.rigDraft=null;return{rows:out,miss}})()`);
    const ratedEight = rows => Array.isArray(rows) && rows.length === 8 && ["CPU","GPU","RAM","MOBO","PSU","CASE","COOLER","STORAGE"].every(k => rows.some(r => r.slot === k && r.state === "rated" && /^Performance \d+\/100 ?[A-Z]/i.test(r.text) && r.envInLine));
    check("every populated Vault slot in all eight categories shows a .pn-ctag Performance n/100 + tier line with the envelope in it, on two rigs", ratedEight(ratingRows.rows["VALKYRIE TAGS"]) && ratedEight(ratingRows.rows["SECOND RIG TAGS"]), JSON.stringify(ratingRows));
    check("a part that is not in the catalog says Not in catalog on the same line", ratingRows.miss === "missing:Performance Not in catalog", JSON.stringify(ratingRows.miss));
    const scope = await evaluate(`(async()=>{const E=PN_FX.EUR_RSD,P=(t,l,c)=>({catalogType:t,cost:Math.round(c*E),currency:'RSD',kind:'PLANNED',label:l,originalPrice:0});const r=newRigDraft('SCOPE TEST');r.currency='EUR';r.budget=300*E;r.budgetCurrency='EUR';r.budgetMode='NEW_CASH';r.slots.CPU=P('CPU','AMD Ryzen 9 5900X',250);r.slots.GPU=P('GPU','Sapphire Radeon RX 7700 XT 12GB',400);r.slots.MOBO=P('MOBO','MSI MAG B550 TOMAHAWK',95);r.slots.RAM=Object.assign(P('RAM','Kingston HyperX Fury',80),{ram:{technology:'DDR4',moduleCount:4,perModuleCapacity:8,totalCapacity:32,speed:3200,casLatency:16}});state.route='rigbuild';state.rigDraft=r;render();await new Promise(x=>setTimeout(x,150));const before=PN_BUDGET.rigModel(r).committed/E;
const pick=async(k,v)=>{const sel=document.querySelector('select[data-rig-slot-mode="'+k+'"]');sel.value=v;sel.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(x=>setTimeout(x,120));};await pick('CPU','CLIENT');await pick('GPU','CLIENT');await pick('COOLER','CLIENT');
const bm=PN_BUDGET.rigModel(r),am=PN_RIG_ALLOC.model(r),bc=collectBuildCheckFindings(r).filter(f=>/MISSING_COOLER$/.test(f.id)).map(f=>f.status);
const sel=document.querySelector('[data-rig-scope-ramowned]');sel.value='2';sel.dispatchEvent(new Event('change',{bubbles:true}));await new Promise(x=>setTimeout(x,150));
const ramText=(document.querySelector('.pn-scope-ram')||{}).textContent||'';const cpuRow=document.querySelector('[data-rig-slot-mode="CPU"]').closest('.rig-slot-row');
const out={before,after:bm.committed/E,allocKeys:am.rows.filter(x=>!x.locked).map(x=>x.key),cooler:bc,ram:ramText,lockedRow:cpuRow.classList.contains('pn-scope-locked')&&!cpuRow.querySelector('input.rig-price-input')&&/Client-owned/.test(cpuRow.textContent),cpuCostKept:r.slots.CPU.cost,count:(document.querySelector('.pn-bw-bay-count')||{}).textContent};
await pick('CPU','PLANNED');out.unlocked=PN_BUDGET.rigModel(r).committed/E;out.cpuLabelKept=r.slots.CPU&&r.slots.CPU.label;state.rigDraft=null;return out})()`);
    check("client-owned parts cost nothing, leave Budget allocation and keep their saved price", Math.round(scope.before) === 825 && Math.round(scope.after) === 175 && scope.allocKeys.join() === "RAM,MOBO,PSU,CASE,STORAGE,STORAGE_EXTRA" && scope.cpuCostKept === Math.round(250 * 117.5) && scope.lockedRow, JSON.stringify(scope));
    check("a client-owned empty cooler is Info in Build Check, not a missing part", scope.cooler.length > 0 && scope.cooler.every(s => s === "INFO"), JSON.stringify(scope.cooler));
    check("RAM shows client-owned vs to-buy modules and the count reads in-job vs client-owned", /2 × 8 GB client-owned/.test(scope.ram) && /2 × 8 GB to buy/.test(scope.ram) && /in this job · 3 client-owned/.test(scope.count), JSON.stringify([scope.ram, scope.count]));
    check("picking Planned again unlocks the part, keeps it and puts its saved price back in the budget", Math.round(scope.unlocked) === 425 && scope.cpuLabelKept === "AMD Ryzen 9 5900X", JSON.stringify([scope.unlocked, scope.cpuLabelKept]));
    check("browser run has no console errors or warnings", errors.length === 0, errors.join(" | "));
  } finally {
    if (cdp) cdp.close();
    browser.kill();
    server.close();
  }
  let failed = 0;
  for (const [name, ok, detail] of checks) {
    console.log((ok ? "PASS" : "FAIL") + "  " + name + (detail ? "  " + detail : ""));
    if (!ok) failed++;
  }
  if (failed) process.exitCode = 1;
}

main().catch(error => { console.error(error.stack || error); process.exitCode = 1; });

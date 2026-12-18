"use strict";
const env=require("./pn_test_env.js");
const DIR=__dirname;
function boot(raw){const sb=env.createSandbox();if(raw!=null)sb.localStorage.setItem("profitnode_ledger_v1",raw);env.loadAll(sb,DIR);return sb}
function run(sb,code){return env.run(sb,code)}
let pass=0,fail=0;
function check(name,ok,detail){console.log((ok?"PASS":"FAIL")+" - "+name+(detail?" :: "+detail:""));ok?pass++:fail++}

{
  const raw="{this is not valid json",sb=boot(raw);
  const state=JSON.parse(run(sb,`JSON.stringify({corrupt:Store.error && Store.error.type === "CORRUPT_LEDGER",key:Store.error && Store.error.backupKey,orig:localStorage.getItem(STORAGE_KEY),backup:localStorage.getItem(Store.error && Store.error.backupKey),persist:Store.persist()})`));
  check("corrupt ledger is backed up and cannot be overwritten",state.corrupt&&state.orig===raw&&state.backup===raw&&state.persist===false,JSON.stringify(state));
}

{
  const sb=boot(null);
  const result=JSON.parse(run(sb,`(()=>{const item=Actions.addInventory({category:"GPU",manufacturer:"Test",model:"Transit",purchaseDate:"2026-09-20",purchasePrice:10000,currency:"RSD",estimatedMarketValue:12000,source:"OTHER",condition:"WORKING",status:"IN_STORAGE",notes:""});const sold=Actions.markInventorySold(item.id,{salePrice:15000,saleCurrency:"RSD",saleDate:"2026-09-21"});const before=Store.get("inventory",item.id);Actions.removeSale(sold.saleId);const after=Store.get("inventory",item.id);return JSON.stringify({id:item.id,before:before.status,after:after.status,link:after.saleTransactionId,price:after.salePrice,sales:Store.all("sales").filter(s=>s.inventoryItemId===item.id).length,raw:localStorage.getItem(STORAGE_KEY)})})()`));
  const reboot=boot(result.raw);
  const id=result.id;
  const afterBoot=JSON.parse(run(reboot,`(()=>{const x=Store.get("inventory","${id}");return JSON.stringify({status:x.status,link:x.saleTransactionId,sales:Store.all("sales").filter(s=>s.inventoryItemId==="${id}").length})})()`));
  check("deleting SOLD_IN_TRANSIT restores item and sale does not resurrect",result.before==="SOLD_IN_TRANSIT"&&result.after==="IN_STORAGE"&&result.link==null&&result.price==null&&result.sales===0&&afterBoot.status==="IN_STORAGE"&&afterBoot.link==null&&afterBoot.sales===0,JSON.stringify({result,afterBoot}));
}

{
  const sb=boot(null);
  const out=JSON.parse(run(sb,`(()=>{const item=Actions.addInventory({category:"GPU",manufacturer:"Test",model:"Owned Once",purchaseDate:"2026-09-20",purchasePrice:5000,currency:"RSD",estimatedMarketValue:7000,source:"OTHER",condition:"WORKING",status:"IN_STORAGE",notes:""});const p=Actions.addProject({name:"Owner A",startDate:todayISO(),status:"PLANNING",purpose:"FLIP",currency:"RSD"});const slot=Actions.setProjectSlot(p.id,"GPU","INVENTORY",{inventoryItemId:item.id});const r=newRigDraft("Owner B");r.slots.GPU={kind:"INVENTORY",inventoryItemId:item.id};state.rigDraft=r;const id=saveRigDraft();const assembled=Actions.assembleRig(id);return JSON.stringify({slot:slot.ok,assembled:assembled.ok,error:assembled.error})})()`));
  check("project-owned part is rejected by rig assembly",out.slot===true&&out.assembled===false&&/build|reserved/i.test(out.error||""),JSON.stringify(out));
}

{
  const first=boot(null);
  const raw=run(first,`(()=>{const p=Actions.addProject({name:"Unfinished Gift",startDate:"2026-09-01",completionDate:"2026-09-20",status:"BUILDING",purpose:"FAMILY_GIFT",currency:"RSD",additionalCosts:0});delete Store.load().meta.giftLifecycleV3RepairedAt;Store.persist();return localStorage.getItem(STORAGE_KEY)})()`);
  const second=boot(raw);
  const gift=JSON.parse(run(second,`(()=>{const p=Store.all("projects").find(x=>x.name==="Unfinished Gift");return JSON.stringify({status:p.status,locked:!!p.buildLocked,gifts:Store.all("sales").filter(s=>s.projectId===p.id&&s.disposition==="GIFT").length})})()`));
  check("unfinished gift remains unfinished after reboot",gift.status==="BUILDING"&&!gift.locked&&gift.gifts===0,JSON.stringify(gift));
}

{
  const sb=boot(null);
  const out=JSON.parse(run(sb,`(()=>{const cash=()=>((Store.load().treasury.balances.find(b=>b.sourceKey==="CASH_RSD")||{}).amount||0),c0=cash(),x=Actions.addInventory({category:"CPU",manufacturer:"Gift",model:"Retired",purchaseDate:todayISO(),purchasePrice:1000,currency:"RSD",estimatedMarketValue:1000,source:"OTHER",condition:"WORKING",status:"IN_STORAGE",notes:""}),c1=cash();Store.update("inventory",x.id,{status:"GIFTED"});Actions.removeInventory(x.id);return JSON.stringify({spent:c0-c1,after:cash(),expected:c1,flow:Store.load().treasury.flows.some(f=>f.refType==="inventory"&&f.refId===x.id&&f.kind==="ACQUISITION")})})()`));
  check("deleting gifted inventory does not refund its purchase",out.spent===1000&&out.after===out.expected&&out.flow===true,JSON.stringify(out));
}

{
  const sb=boot(null);
  const out=JSON.parse(run(sb,`(()=>{const cash=()=>((Store.load().treasury.balances.find(b=>b.sourceKey==="CASH_RSD")||{}).amount||0),r=MyRig.ensure();r.slots.GPU={label:"Old Personal GPU",purchasePrice:7000,purchaseDate:"2024-01-01",vaultId:null,dataSource:"MANUAL"};MyRig.save(r);const c0=cash(),res=MyRig.installFromGoal({id:"no-goal",targetSlot:"GPU",name:"New Personal GPU",target:15000},{toVault:true}),c1=cash(),moved=res.moved&&Store.get("inventory",res.moved.id);return JSON.stringify({ok:res.ok,before:c0,after:c1,moved:!!moved,flow:moved?Store.load().treasury.flows.some(f=>f.refType==="inventory"&&f.refId===moved.id&&f.kind==="ACQUISITION"):true})})()`));
  check("MY RIG to Vault transfer creates no acquisition debit",out.ok&&out.moved&&out.before===out.after&&out.flow===false,JSON.stringify(out));
}

{
  const sb=boot(null);
  const out=JSON.parse(run(sb,`(()=>{const cash=()=>((Store.load().treasury.balances.find(b=>b.sourceKey==="CASH_RSD")||{}).amount||0),item=Actions.addInventory({category:"CPU",manufacturer:"Cash",model:"Repair",purchaseDate:todayISO(),purchasePrice:0,currency:"RSD",estimatedMarketValue:0,source:"OTHER",condition:"WORKING",status:"IN_STORAGE",notes:""}),c0=cash(),repair=Actions.addRepair({inventoryItemId:item.id,cost:3000,currency:"RSD",description:"Fix",date:todayISO()}),c1=cash(),p=Actions.addProject({name:"Cash Extras",startDate:todayISO(),status:"PLANNING",purpose:"FLIP",currency:"RSD",additionalCosts:2500}),c2=cash();Actions.updateProject(p.id,{additionalCosts:3000});const c3=cash();return JSON.stringify({repair:c0-c1,project:c1-c2,projectDelta:c2-c3,repairFlows:Store.load().treasury.flows.filter(f=>f.refType==="repair"&&f.refId===repair.id&&f.kind==="REPAIR").length,projectFlows:Store.load().treasury.flows.filter(f=>f.refType==="project"&&f.refId===p.id&&f.kind==="PROJECT_ADDITIONAL").length})})()`));
  check("repair and project cost flows reconcile cash",out.repair===3000&&out.project===2500&&out.projectDelta===500&&out.repairFlows===1&&out.projectFlows===1,JSON.stringify(out));
}

{
  const sb=boot(null);
  const out=JSON.parse(run(sb,`(()=>{const item=Actions.addInventory({category:"GPU",manufacturer:"Freeze",model:"Basis",purchaseDate:"2026-09-01",purchasePrice:10000,currency:"RSD",estimatedMarketValue:12000,source:"OTHER",condition:"WORKING",status:"IN_STORAGE",notes:""}),p=Actions.addProject({name:"Freeze Project",startDate:"2026-09-01",completionDate:"2026-09-10",status:"LISTED",purpose:"FLIP",currency:"RSD",componentIds:[item.id],additionalCosts:0});Actions.updateProject(p.id,{salePrice:20000,saleDate:"2026-09-20",status:"SOLD"});const sale=Store.all("sales").find(s=>s.projectId===p.id),before=projectDerived(Store.get("projects",p.id));Actions.updateInventory(item.id,{purchasePrice:14000});const after=projectDerived(Store.get("projects",p.id));return JSON.stringify({saleDate:sale.saleDate,before:before.totalInvestment,after:after.totalInvestment,profitBefore:before.profit,profitAfter:after.profit})})()`));
  check("sold project uses actual sale date and frozen cost basis",out.saleDate==="2026-09-20"&&out.before===10000&&out.after===10000&&out.profitBefore===10000&&out.profitAfter===10000,JSON.stringify(out));
}

{
  const sb=boot(null);
  const cases=run(sb,`(()=>{
    const results=[],test=(name,ok)=>results.push([name,!!ok]);
    const part=(category,price=700)=>Actions.addInventory({category,model:"Test "+category,manufacturer:"Fixture",currency:"RSD",purchasePrice:price,condition:"WORKING",status:"IN_STORAGE",source:"OTHER",purchaseDate:todayISO()});
    const put=(family,status,slots)=>Store.insert("rigs",{family,status,variantName:status,currency:"RSD",slots:Object.assign(emptyRigSlots(),slots),expectedSalePrice:12000});
    const vault=item=>({kind:"INVENTORY",inventoryItemId:item.id});
    const kit=(...items)=>({...vault(items[0]),ramInventoryItemIds:items.map(i=>i.id),ramModuleCount:items.length});
    const get=r=>Store.get("rigs",r.id),inv=i=>Store.get("inventory",i.id);
    const money=()=>JSON.stringify(Store.load().treasury);
    const sticks=[part("RAM"),part("RAM"),part("RAM"),part("RAM")];
    const plan=put("Pair","PLANNED",{RAM:kit(...sticks)});
    Actions.removeInventory(sticks[1].id);
    test("removing a secondary DIMM preserves three identities",rigInventoryItemIds(get(plan).slots.RAM).join()===[sticks[0],sticks[2],sticks[3]].map(i=>i.id).join());
    Actions.removeInventory(sticks[0].id);
    const remaining=get(plan).slots.RAM;
    test("first DIMM deletion promotes the next physical ID and updates the count",remaining&&remaining.inventoryItemId===sticks[2].id&&remaining.ramModuleCount===2&&rigInventoryItemIds(remaining).length===2);
    const a=sticks[2],b=sticks[3];
    test("slot identity reads nested project sticks and deduplicates primary aliases",Actions.projectSlotInventoryIds({...vault(a),sticks:[vault(a),vault(b)]}).join()===[a.id,b.id].join());
    const rig=put("Pair","PLANNED",{RAM:kit(a,b)});
    test("assembly claims both DIMMs",Actions.assembleRig(rig.id).ok&&[a,b].every(i=>inv(i).assignedRigId===rig.id));
    const resolved=rigSlotResolved(get(rig).slots.RAM,"RSD","RAM");
    test("a two-stick rig retains both physical costs",resolved.items&&resolved.items.length===2&&resolved.cost===1400);
    state.rigDraft=JSON.parse(JSON.stringify(get(rig)));
    const savedId=saveRigDraft();
    state.rigDraft.slots.RAM.ramInventoryItemIds.pop();
    test("editing a saved draft never edits installed RAM by reference",savedId===rig.id&&get(rig).slots.RAM.ramInventoryItemIds.length===2);
    state.rigDraft=null;
    const before=money(),held=Actions.removeInventory(b.id);
    test("deleting installed RAM is rejected before any refund",held&&held.ok===false&&inv(b)&&money()===before);
    const p=Actions.addProject({name:"Fixture",status:"PLANNING",currency:"RSD",componentIds:[]});
    test("MY RIG and BUILDS cannot take an installed secondary stick",!MyRig.setSlot("RAM",{label:"Fixture",vaultId:b.id}).ok&&!Actions.setProjectSlot(p.id,"RAM","INVENTORY",vault(b)).ok);
    test("hybrid project checks run before releasing any stick",!Actions.checkProjectRam(p,[a.id,b.id]).ok&&inv(a).assignedRigId===rig.id);
    Actions.disassembleRig(rig.id);
    test("disassembly releases both sticks without changing money",!inv(a).assignedRigId&&!inv(b).assignedRigId&&money()===before);
    const dupRam=put("Duplicate","PLANNED",{RAM:kit(a,a)});
    test("duplicate DIMM in a single slot cannot assemble",!Actions.assembleRig(dupRam.id).ok&&!inv(a).assignedRigId);
    const source=put("Family","PLANNED",{RAM:kit(a,b)});
    const editable=put("Family","PLANNED",{}),protectedRows=["ASSEMBLED","TESTING","READY","LISTED","SOLD"].map(status=>put("Family",status,{RAM:{kind:"PLANNED",label:status}}));
    const original=JSON.stringify(protectedRows);
    const copy=Actions.copySlotToFamily(source.id,"RAM");
    test("copy only updates eligible planning variants",copy.ok&&copy.count===1&&rigInventoryItemIds(get(editable).slots.RAM).length===2&&original===JSON.stringify(protectedRows.map(get)));
    test("planning copies never reserve parts or spend money",!inv(a).assignedRigId&&!inv(b).assignedRigId&&money()===before);
    const sold=protectedRows[4];Actions.removeRig(sold.id);
    test("ordinary delete cannot erase sold rig history",!!get(sold));
    const one=part("STORAGE"),two=part("STORAGE"),gpu=part("GPU");
    const wrong=put("Disk","PLANNED",{STORAGE:vault(one),STORAGE8:vault(gpu)});
    test("wrong category in last drive slot rejects whole assembly",!Actions.assembleRig(wrong.id).ok&&!inv(one).assignedRigId);
    const drives=put("Array","PLANNED",{STORAGE:vault(one),STORAGE8:vault(two)});
    test("the eighth drive is claimed independently",Actions.assembleRig(drives.id).ok&&inv(two).assignedRigId===drives.id);
    const bad=put("Array","PLANNED",{STORAGE2:vault(two)});
    test("second drive cannot be assembled into a different machine",!Actions.assembleRig(bad.id).ok);
    const saleCount=Store.all("sales").length;
    Store.update("inventory",two.id,{assignedRigId:null});
    test("a missing backlink cannot expose an installed drive for standalone sale",!Actions.markInventorySold(two.id,{salePrice:2000,saleCurrency:"RSD"}).ok&&Store.all("sales").length===saleCount);
    Store.update("inventory",two.id,{assignedRigId:bad.id});
    test("sale rechecks every physical owner before retiring any drive",!Actions.markRigSold(drives.id).ok&&inv(one).status==="IN_RIG"&&Store.all("sales").length===saleCount);
    Store.update("inventory",two.id,{assignedRigId:drives.id});
    Store.update("rigs",drives.id,{slots:{STORAGE:vault(one)}});
    Actions.disassembleRig(drives.id);
    test("disassembly releases even an orphaned backlink for that rig",!inv(two).assignedRigId&&inv(two).status==="IN_STORAGE");
    const personal=part("RAM");
    MyRig.setSlot("RAM",{label:"Personal",vaultId:personal.id});
    test("MY RIG prevents both deletion and project assignment",!Actions.removeInventory(personal.id).ok&&inv(personal)&&!Actions.checkProjectRam(p,[a.id,personal.id]).ok);
    const pc=Store.get("projects",p.id);
    Actions.setProjectSlot(pc.id,"RAM","INVENTORY",vault(a));
    test("an extra cannot duplicate an installed project part",!Actions.addProjectExtra(pc.id,{inventoryItemId:a.id}).ok);
    test("unavailable RAM cannot be copied into sibling plans",!Actions.copySlotToFamily(source.id,"RAM").ok);
    const total=(price,count,cur)=>Array.from({length:count},(_,i)=>inventoryKitShare(price,count,i,cur));
    test("kit splitting preserves odd RSD and EUR cents",total(3001,2,"RSD").join()==="1501,1500"&&total(10.01,4,"EUR").join()==="2.51,2.5,2.5,2.5");
    const disk=(label)=>({kind:"PLANNED",label});
    const cfg={slots:{MOBO:disk("unknown"),STORAGE:disk("SATA SSD"),STORAGE8:disk("NVMe SSD")}};
    const checks=rigIntegrity(cfg).checks.filter(c=>c.id.startsWith("STORAGE_INTERFACE"));
    test("each drive keeps its own unknown-board finding",checks.length===2&&checks.every(c=>c.status==="UNVERIFIED")&&checks[0].id!==checks[1].id);
    return results;
  })()`);
  cases.forEach(([name,ok])=>check(name,ok));
}

console.log("\n"+pass+" PASSED, "+fail+" FAILED");
if(fail)process.exit(1);

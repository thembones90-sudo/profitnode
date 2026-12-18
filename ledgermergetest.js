"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const sb={window:{},console};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"ledger_merge_v1.js"),"utf8"),sb);
vm.runInNewContext(fs.readFileSync(path.join(__dirname,"goodwill_model_v1.js"),"utf8"),sb);
const {merge}=sb.window.PN_LEDGER_MERGE;let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
const J=v=>JSON.parse(JSON.stringify(v));
const base={meta:{schemaVersion:6},quests:[{id:"q1",title:"Album",status:"ACTIVE",updatedAt:"2026-12-01T10:00:00Z"}],
  rigs:[{id:"jusuf",family:"JUSUF",budget:100,slots:{CPU:{name:"5600"},RAM:{name:"2x8"}},updatedAt:"2026-12-01T10:00:00Z"}],
  inventory:[{id:"a",model:"SSD",status:"AVAILABLE"},{id:"b",model:"HDD",status:"AVAILABLE"}],
  treasury:{balances:[{id:"rsd",amount:1000}],obligations:[{id:"rent",status:"PAID",paidCycle:"2026-11"}],settings:{goal:5}}};
{ // independent edits on two devices both survive
  const local=J(base),remote=J(base);
  local.quests.push({id:"q2",title:"Brisač Senki",status:"ACTIVE"});
  local.rigs[0].slots.RAM={name:"4x8"};local.rigs[0].updatedAt="2026-12-06T19:00:00Z";
  remote.rigs[0].budget=150;remote.rigs[0].updatedAt="2026-12-06T18:00:00Z";
  remote.inventory.push({id:"c",model:"GPU",status:"AVAILABLE"});
  remote.treasury.balances[0].amount=1250;
  const {ledger,conflicts}=merge(base,local,remote);
  ok(conflicts.length===0,"non-overlapping edits merge without conflict: "+JSON.stringify(conflicts));
  ok(ledger.quests.map(q=>q.id).join()==="q1,q2","quest created on this device is kept");
  ok(ledger.rigs[0].budget===150&&ledger.rigs[0].slots.RAM.name==="4x8"&&ledger.rigs[0].slots.CPU.name==="5600","different fields of one rig merge field by field");
  ok(ledger.rigs[0].updatedAt==="2026-12-06T19:00:00Z","timestamps take the later value instead of conflicting");
  ok(ledger.inventory.map(x=>x.id).join()==="a,b,c"&&ledger.treasury.balances[0].amount===1250,"cloud-side additions and finance edits are kept");
}
{ // same field edited in both places -> cloud wins, conflict reported
  const local=J(base),remote=J(base);local.rigs[0].budget=120;remote.rigs[0].budget=150;
  const {ledger,conflicts}=merge(base,local,remote);
  ok(ledger.rigs[0].budget===150&&conflicts.length===1&&/rigs\[jusuf\]\.budget/.test(conflicts[0].path),"true conflicts keep the cloud value and are reported");
}
{ // deletions
  const local=J(base),remote=J(base);local.inventory=local.inventory.filter(x=>x.id!=="a");
  ok(merge(base,local,remote).ledger.inventory.map(x=>x.id).join()==="b","deleting a record here removes it when the cloud did not change it");
  const r2=J(base);r2.inventory[0].status="SOLD";
  const m=merge(base,local,r2);
  ok(m.ledger.inventory.some(x=>x.id==="a"&&x.status==="SOLD")&&m.conflicts.length===1,"a record edited in the cloud is not lost to a local delete");
  const l3=J(base);l3.inventory[1].model="HDD 1TB";const r3=J(base);r3.inventory=r3.inventory.filter(x=>x.id!=="b");
  const m3=merge(base,l3,r3);
  ok(m3.ledger.inventory.some(x=>x.id==="b"&&x.model==="HDD 1TB")&&m3.conflicts.length===1,"a record edited here is not lost to a cloud delete");
}
{ // monthly rollover derived on load merges cleanly with an unrelated cloud edit
  const local=J(base),remote=J(base);local.treasury.obligations[0].status="PENDING";remote.quests[0].status="COMPLETED";
  const {ledger,conflicts}=merge(base,local,remote);
  ok(!conflicts.length&&ledger.treasury.obligations[0].status==="PENDING"&&ledger.quests[0].status==="COMPLETED","derived rollover and cloud edit both survive");
}
{ // no change on either side
  ok(JSON.stringify(merge(base,J(base),J(base)).ledger)===JSON.stringify(base),"identical copies merge to the same ledger");
  const local=J(base);local.meta.syncReviewDismissed={k:"x"};const remote=J(base);remote.meta.lastExport="2026-12-06";
  const m=merge(base,local,remote);ok(m.ledger.meta.syncReviewDismissed.k==="x"&&m.ledger.meta.lastExport==="2026-12-06","nested meta keys merge");
}
{
  const day="2026-12-12", prev="2026-12-11", old="2026-12-10";
  const entry=(day,count)=>({day,count});
  const log=(a,b,history=[],date=day)=>({...J(base),quests:[{id:"q",daily:true,repsUnit:"pushups",dailyDay:date,status:"ACTIVE",
    subObjectives:[a,b].map((count,i)=>({id:String(i),reps:true,target:10,count,done:count===10})),
    dailyCounts:history.concat(a+b?[entry(date,a+b)]:[])}]});
  const total=m=>m.ledger.quests[0].dailyCounts.reduce((n,x)=>n+x.count,0);
  const start=log(0,0),left=log(10,0),right=log(0,10);
  const both=merge(start,left,right);
  ok(!both.conflicts.length&&total(both)===20&&both.ledger.quests[0].status==="ACTIVE","different sets count once without auto-completion");
  ok(total(merge(start,left,left))===10&&total(merge(left,both.ledger,both.ledger))===20,"replay never adds duplicate reps");
  const days=merge(start,log(0,0,[entry(old,50)]),log(0,0,[entry(prev,30)]));
  ok(!days.conflicts.length&&total(days)===80,"distinct backfill days survive");
  const removed=merge(days.ledger,log(0,0,[entry(prev,30)]),log(0,0,[entry(old,50),entry(prev,40)]));
  ok(!removed.conflicts.length&&total(removed)===40,"deletion and independent correction survive");
  const conflict=merge(start,log(0,0,[entry(old,30)]),log(0,0,[entry(old,50)]));
  ok(conflict.conflicts.length===1&&total(conflict)===50,"conflicting backfills surface for review");
  const sameSet=merge(start,log(10,0),log(5,0));
  ok(sameSet.conflicts.length && total(sameSet)===5 && !sameSet.ledger.quests[0].subObjectives[0].done,"conflicting set uses cloud count and correct checkbox");
  const midnight=merge(log(0,0,[],prev),log(10,0,[],prev),right);
  ok(total(midnight)===20&&midnight.ledger.quests[0].subObjectives[0].count===0,"midnight keeps yesterday separate");
  ok([both,days,removed,conflict,midnight].every(m=>JSON.stringify(m.ledger.treasury)===JSON.stringify(base.treasury)),"journal merges leave treasury unchanged");
}

{
  const start={inventory:[],sales:[],rigs:[],projects:[],treasury:{balances:["RSD","EUR"].map(currency=>({id:currency,sourceKey:"CASH_"+currency,amount:1000,currency})),flows:[]}};
  function buy(id,amount,currency="RSD"){
    const l=J(start);
    l.inventory.push({id,purchasePrice:amount,currency});
    l.treasury.flows.push({id:"flow"+id,refType:"inventory",refId:id,kind:"ACQUISITION",amount,signedDelta:-amount,currency});
    l.treasury.balances.find(b=>b.currency===currency).amount-=amount;
    return l;
  }
  function blocked(b,l,r,reason,message){
    const snapshots=JSON.stringify([b,l,r]);
    for(const [a,z] of [[l,r],[r,l]]){
      const result=merge(b,a,z);
      ok(result.blocked===reason&&JSON.stringify(result.ledger)===JSON.stringify(z),message+" ["+result.blocked+"]");
    }
    ok(JSON.stringify([b,l,r])===snapshots,message+" leaves all inputs intact");
  }
  blocked(start,buy("A",100),buy("B",100),"CASH","equal debits cannot collapse into one");
  blocked(start,buy("A",100),buy("B",200),"CASH","unequal debits cannot keep just one balance");
  const manual=J(start);manual.treasury.balances[0].amount=940;
  blocked(start,buy("A",100),manual,"CASH","manual cash changes cannot mix with purchases");
  const separate=merge(start,buy("A",100),buy("B",20,"EUR"));
  ok(!separate.blocked&&separate.ledger.treasury.flows.length===2&&separate.ledger.treasury.balances.map(x=>x.amount).join()==="900,980","separate currency pools merge");
  const replay=merge(start,buy("A",100),buy("A",100));
  ok(!replay.blocked&&replay.ledger.treasury.flows.length===1,"same purchase replayed once");
  const sale=(id,key,state)=>({...J(start),sales:[{id,[key]:"target",saleState:state}]});
  for(const key of ["rigId","projectId","inventoryItemId"]){
    blocked(start,sale("one",key,"COMPLETED"),sale("two",key,"COMPLETED"),"SALE","duplicate sale of "+key);
    ok(!merge(start,sale("one",key,"COMPLETED"),sale("two",key,"CANCELLED")).blocked,"cancelled history does not block "+key);
  }
  const f=buy("A",100),g=J(f);
  g.treasury.flows[0].id="reissued";
  const badFlow=J(f);badFlow.treasury.flows.push(g.treasury.flows[0]);
  ok(merge(start,badFlow,{...J(start),quests:[{id:"q"}]}).blocked==="FLOW","flow uniqueness uses the business reference");
  const legacy=merge(badFlow,{...J(badFlow),quests:[{id:"q"}]},J(badFlow));
  ok(!legacy.blocked&&legacy.ledger.quests.length===1,"unchanged historic inconsistencies do not block unrelated edits");

  const paid=buy("A",100),priceOnly=J(paid);
  priceOnly.inventory[0].purchasePrice=130;
  ok(merge(paid,priceOnly,{...J(paid),quests:[{id:"q"}]}).blocked==="FLOW","a changed acquisition must agree with the linked flow");
  const historical=merge(priceOnly,{...J(priceOnly),quests:[{id:"q"}]},J(priceOnly));
  ok(!historical.blocked,"no retroactive correction of a historical price difference");
  const live={...J(start),rigs:[{id:"a",status:"ASSEMBLED"}]};
  const sold={...J(start),rigs:[{id:"a",status:"SOLD"}],sales:[{id:"s",rigId:"a",saleState:"COMPLETED"}]};
  blocked(live,sold,{...J(start),rigs:[{id:"a",status:"DISASSEMBLED"}]},"OWNERSHIP","a rig cannot be sold and disassembled concurrently");
  const stock={...J(start),inventory:[{id:"p",status:"IN_STORAGE"}]};
  const rig=(id,slot)=>({...J(stock),inventory:[{id:"p",status:"IN_RIG",assignedRigId:id}],rigs:[{id,status:"ASSEMBLED",slots:{[slot]:{kind:"INVENTORY",inventoryItemId:"p"}}}]});
  blocked(stock,rig("a","STORAGE2"),rig("b","STORAGE"),"OWNERSHIP","one drive cannot serve two rigs");
  const plan=rig("a","STORAGE");plan.rigs[0].status="PLANNED";plan.inventory=J(stock.inventory);
  ok(!merge(stock,plan,rig("b","STORAGE")).blocked,"planned variants do not reserve physical stock");
  const personal={...J(stock),myRig:{slots:{RAM:{vaultId:"p"}}}};
  const ram=rig("a","RAM");ram.inventory.push({id:"q",assignedRigId:"a",status:"IN_RIG"});
  ram.rigs[0].slots.RAM={kind:"INVENTORY",inventoryItemId:"q",ramInventoryItemIds:["q","p"]};
  blocked(stock,ram,personal,"OWNERSHIP","second DIMM conflicts with personal installation");
  const project={...J(stock),inventory:[{id:"p",assignedProjectId:"p1"}],projects:[{id:"p1",componentIds:["p"]}]};
  blocked(stock,project,rig("a","GPU"),"OWNERSHIP","project and rig cannot both claim a part");
  const missing=J(stock);missing.inventory=[];
  ok(merge(stock,rig("a","CPU"),missing).blocked==="OWNERSHIP","deleted stock cannot be resurrected by assembly");

  const gw={...J(start),goodwillRigs:[{id:"r1"},{id:"r2"}],goodwillDonations:[{id:"one",category:"CPU",qty:1,allocations:[]},{id:"two",category:"CPU",qty:1,allocations:[]}]};
  function allocate(base,index,rigId,slot="CPU"){
    const l=J(base);l.goodwillDonations[index].allocations.push({id:index+rigId,rigId,slot,qty:1});return l;
  }
  blocked(gw,allocate(gw,0,"r1"),allocate(gw,0,"r2"),"GOODWILL","donated CPU cannot be allocated twice");
  blocked(gw,allocate(gw,0,"r1"),allocate(gw,1,"r1"),"GOODWILL","one CPU socket cannot take two donations");
  const sticks=J(gw);Object.assign(sticks.goodwillDonations[0],{category:"RAM",ramSticks:2});
  const pair=merge(sticks,allocate(sticks,0,"r1","RAM"),allocate(sticks,0,"r2","RAM"));
  ok(!pair.blocked&&pair.ledger.goodwillDonations[0].allocations.length===2,"different donated sticks can be used in separate rigs");
  sticks.goodwillDonations[0].ramSticks=1;
  blocked(sticks,allocate(sticks,0,"r1","RAM"),allocate(sticks,0,"r2","RAM"),"GOODWILL","RAM availability uses stick count");
}
console.log("LEDGER MERGE: "+n+" checks passed");

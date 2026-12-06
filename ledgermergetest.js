"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const sb={window:{},console};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"ledger_merge_v1.js"),"utf8"),sb);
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
console.log("LEDGER MERGE: "+n+" checks passed");

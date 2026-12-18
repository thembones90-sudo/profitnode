"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm"),path=require("path");
const src=fs.readFileSync(path.join(__dirname,"sync_review_v1.js"),"utf8");
const ls={};const localStorage={getItem:k=>k in ls?ls[k]:null,setItem:(k,v)=>{ls[k]=String(v)},removeItem:k=>{delete ls[k]},key:i=>Object.keys(ls)[i],get length(){return Object.keys(ls).length}};
const sb={window:{},document:{createElement:()=>({}),head:{appendChild(){}},body:{appendChild(){}},getElementById:()=>null},navigator:{userAgent:"Chrome/158"},localStorage,setTimeout:()=>0,clearTimeout(){},console,crypto:{randomUUID:()=>"abcdef123456789"}};
sb.window.PN_CLOUD={on(){},revision:1};
vm.runInNewContext(src,sb,{filename:"sync_review_v1.js"});
const R=sb.window.PN_SYNC_REVIEW;let n=0;const ok=(c,m)=>{assert.ok(c,m);n++};
const current={quests:[],rigs:[{id:"jusuf",name:"Jusuf",updatedAt:"2026-12-05T10:00:00Z",budget:100}],inventory:[{id:"old",model:"Old SSD",createdAt:"2026-10-01T00:00:00Z"}],treasury:{obligations:[{id:"rent",status:"PENDING"}]}};
const snap={captured_at:"2026-12-06T21:36:00Z",reason:"DIVERGENT_CACHE",ledger:{
  quests:[{id:"q1",title:"Finish album",createdAt:"2026-12-06T21:30:00Z"}],
  rigs:[{id:"jusuf",name:"Jusuf",updatedAt:"2026-12-06T19:00:00Z",budget:150}],
  inventory:[{id:"gone",model:"Deleted long ago",createdAt:"2026-09-01T00:00:00Z"}],
  treasury:{obligations:[{id:"rent",status:"PAID"}]}}};
const older={captured_at:"2026-12-04T10:00:00Z",reason:"DIVERGENT_CACHE",ledger:{rigs:[{id:"jusuf",name:"Jusuf",updatedAt:"2026-12-04T09:00:00Z",budget:120}]}};
const items=R.candidates([snap,older],current,{});
ok(items.some(i=>i.path==="quests"&&i.kind==="missing"),"a recent quest that never uploaded is offered");
const rig=items.find(i=>i.path==="rigs");
ok(rig&&rig.kind==="changed"&&rig.record.budget===150&&rig.fields.includes("budget"),"only the newest newer rig edit is offered, with changed fields");
ok(!items.some(i=>i.id==="gone"),"old records missing from the ledger are treated as deliberate deletions");
ok(!items.some(i=>i.path==="treasury.obligations"),"records without timestamps (monthly rollover) are never offered");
ok(R.candidates([older],current,{}).length===0,"an older edit than the live record is not offered");
ok(R.candidates([snap],current,{[items[0].key]:"x",[rig.key]:"x"}).length===0,"dismissed items stay dismissed");
{
  const bulk={captured_at:"2026-11-05T12:44:30Z",reason:"DIVERGENT_CACHE",ledger:{inventory:[1,2,3,4].map(i=>({id:"b"+i,model:"Part "+i,createdAt:"2026-11-05T12:44:10Z"}))}};
  ok(R.candidates([bulk],{inventory:[]},{}).length===0,"records stamped in bulk at capture time are not presented as lost work");
  const dup={captured_at:"2026-12-06T21:35:40Z",reason:"DIVERGENT_CACHE",ledger:{quests:[{id:"q0",title:"Finish album",createdAt:"2026-12-06T21:35:00Z"}]}};
  ok(R.candidates([dup],{quests:[{id:"q1",title:"Finish album",createdAt:"2026-12-06T21:36:00Z"}]},{}).length===0,"a re-created duplicate of a live record is not offered");
}
{
  const hold={...snap,reason:"INTEGRITY_CASH",snapshot_key:"cash-copy",cloud_revision:9};
  hold.snapshot_key+=":INTEGRITY_CASH:9";
  const earlier={...snap,snapshot_key:"cash-copy",reason:"STALE_QUEUE_MERGED"};
  const list=R.candidates([earlier,hold],current,{});
  ok(list.length===1&&list[0].path==="integrity"&&list[0].snapshot===hold,"an unsafe merge stays together as one recovery copy");
  ok(!list[0].record&&!list.some(i=>i.path==="treasury.balances"),"no partial restore of a disputed transaction");
  ok(!R.candidates([hold],current,{[list[0].key]:"done"}).length,"review notice can be dismissed without changing the snapshot");
}
console.log("SYNC REVIEW: "+n+" checks passed");

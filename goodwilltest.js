"use strict";
// GOODWILL module tests. Every name here is FICTIONAL: the repo is public.
const vm=require("node:vm"),env=require("./pn_test_env.js");
const sandbox=env.createSandbox();env.loadAll(sandbox,__dirname);env.fireDOMContentLoaded(sandbox);
const results=vm.runInContext(`(()=>{
  const out=[],check=(name,ok,info)=>out.push([name,!!ok,info]);
  Store.load();const G=PN_GOODWILL,L=Store.load();
  const financial=()=>JSON.stringify({records:["projects","inventory","deals","sales","timeline","plans","repairs","rigs","roadTo","myRig","mail","treasury","quests"].map(k=>Store.load()[k]),dashboard:dashboardStats("RSD")});
  const baseline=financial(),same=()=>financial()===baseline;
  const ok=r=>r&&r.ok,val=r=>r&&r.value;

  check("schema 7 ledger has four empty GOODWILL collections",PN_LEDGER_SCHEMA_VERSION===7&&G.KEYS.every(k=>Array.isArray(L[k])&&L[k].length===0));
  const route=ROUTES.find(r=>r.key==="goodwill");
  check("GOODWILL is a navigation route right after QUESTS",!!route&&route.label==="GOODWILL"&&ROUTES.findIndex(r=>r.key==="goodwill")===ROUTES.findIndex(r=>r.key==="quests")+1);
  const empty=route.render();
  check("empty GOODWILL offers a campaign and an import, no money",empty.includes("No campaign yet")&&empty.includes("Import a campaign or update file")&&!/€|RSD|profit|budget/i.test(empty.replace(/<style[\\s\\S]*?<\\/style>/g,"")));

  const c1=val(G.createCampaign({name:"Fictional Goodwill 2031",startedAt:"2031-01-05",goalPrimary:3,goalStretch:5}));
  check("campaign creation keeps the goals and is active",c1&&c1.goalPrimary===3&&c1.goalStretch===5&&c1.status==="ACTIVE"&&G.activeCampaign().id===c1.id);
  check("a campaign needs a name",!ok(G.createCampaign({name:"  "})));
  check("both goals are editable and stretch never drops below primary",ok(G.updateCampaign(c1.id,{goalPrimary:4,goalStretch:2}))&&G.campaign(c1.id).goalPrimary===4&&G.campaign(c1.id).goalStretch===4&&ok(G.updateCampaign(c1.id,{goalPrimary:3,goalStretch:5})));

  const dA=val(G.createDonor({name:"Ana Fiktivna"})),dB=val(G.createDonor({name:"Boris Primer",roles:["DONOR","LOGISTICS"]})),dC=val(G.createDonor({name:"Ceca Zamišljena",anonymous:true})),dHelp=val(G.createDonor({name:"Dule Vozač",roles:["LOGISTICS"]}));
  check("donor create, anonymous and roles",dA&&dB&&dC&&dC.anonymous&&G.donorName(dC)==="Anonymous donor"&&dB.roles.includes("LOGISTICS"));
  check("a donor needs a name unless anonymous",!ok(G.createDonor({name:""}))&&ok(G.removeDonor(val(G.createDonor({name:"",anonymous:true})).id)));
  check("donor edit",ok(G.updateDonor(dA.id,{name:"Ana Fiktivna-Test"}))&&G.donor(dA.id).name==="Ana Fiktivna-Test");

  const add=x=>val(G.createDonation(Object.assign({campaignId:c1.id,donorId:dA.id,status:"RECEIVED",method:"OWNED"},x)));
  const cpu=add({category:"CPU",manufacturer:"Intel",model:"Core i5-6500"});
  const cpu2=add({category:"CPU",manufacturer:"Intel",model:"Core i5-6400"});
  const board=add({category:"MOBO",model:"H110 motherboard",qty:2});
  const ram=add({category:"RAM",model:"DDR4 kit",ramSticks:2,ramStickGb:4,ramType:"DDR4"});
  const ramUnknown=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"RAM",model:"DDR4 3200",ramTotalGb:16,ramType:"DDR4",status:"PLEDGED"}));
  const cooler=add({category:"COOLER",manufacturer:"Intel",model:"Stock cooler",qty:2});
  const ssd=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"SSD",model:"240GB SATA SSD",status:"PLEDGED"}));
  const psu=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"PSU",model:"500W PSU (model unknown)",status:"ARRANGED",collectionDate:"2031-01-10",method:"LOCAL_PICKUP"}));
  const fans=val(G.createDonation({campaignId:c1.id,donorId:dB.id,helperIds:[dHelp.id],category:"FAN",model:"120mm fan",qty:3,status:"IN_TRANSIT",dispatchDate:"2031-01-08",method:"COURIER_DONOR"}));
  const cables=val(G.createDonation({campaignId:c1.id,donorId:dC.id,category:"DISPLAY_CABLE",model:"HDMI cables",qty:null,qtyNote:"several",status:"PLEDGED"}));
  const oldGpu=add({category:"GPU",manufacturer:"NVIDIA",model:"GTX 660 Ti",test:"PENDING"});
  const ddr3=add({category:"RAM",model:"DDR3 stick",ramSticks:1,ramStickGb:4,ramType:"DDR3"});
  const vague=val(G.createDonation({campaignId:c1.id,donorId:dA.id,category:"OTHER",notes:"Half a computer, specs pending",status:"POTENTIAL"}));
  check("donations are created with no commercial eligibility gate (DDR3, old GPU, unknown specs)",[cpu,cpu2,board,ram,ramUnknown,cooler,ssd,psu,fans,cables,oldGpu,ddr3,vague].every(Boolean)&&same());
  check("unknown quantity and unknown RAM layout stay unknown, never invented",G.units(cables)===null&&cables.qtyNote==="several"&&G.units(ramUnknown)===null&&ramUnknown.ramTotalGb===16&&G.ramLabel(ramUnknown).includes("stick layout unknown"));
  check("a donation needs a donor and some description",!ok(G.createDonation({campaignId:c1.id,donorId:"nobody",category:"PSU",model:"x"}))&&!ok(G.createDonation({campaignId:c1.id,donorId:dA.id,category:"PSU"})));
  check("donation edit",ok(G.updateDonation(ssd.id,{model:"240GB SATA SSD (Fictional A400)"}))&&G.donation(ssd.id).model.includes("A400"));

  const r1=val(G.createRig({campaignId:c1.id})),r2=val(G.createRig({campaignId:c1.id}));
  check("rigs are named GOODWILL I, II…",r1.name==="GOODWILL I"&&r2.name==="GOODWILL II"&&r1.status==="PLANNED");
  check("raising the stretch goal never creates rigs",ok(G.updateCampaign(c1.id,{goalStretch:9}))&&G.campaignRigs(c1.id).length===2&&ok(G.updateCampaign(c1.id,{goalStretch:5})));

  check("allocation of a part to a matching slot",ok(G.allocate(cpu.id,r1.id,"CPU",1))&&G.rig(r1.id).status==="COLLECTING");
  check("the same physical CPU cannot go to two rigs",!ok(G.allocate(cpu.id,r2.id,"CPU",1))&&G.allocated(G.donation(cpu.id))===1);
  check("a slot holds one part unless it is multi",!ok(G.allocate(cpu2.id,r1.id,"CPU",1))&&ok(G.allocate(cpu2.id,r2.id,"CPU",1)));
  check("a part only goes in a slot of its kind",!ok(G.allocate(cooler.id,r1.id,"CPU",1)));
  check("multi-unit donation splits across rigs with quantity conservation",ok(G.allocate(board.id,r1.id,"MOBO",1))&&ok(G.allocate(board.id,r2.id,"MOBO",1))&&G.free(G.donation(board.id))===0&&!ok(G.allocate(board.id,r2.id,"MOBO",1)));
  check("partial allocation of fans",ok(G.allocate(fans.id,r1.id,"FAN",2))&&G.free(G.donation(fans.id))===1&&!ok(G.allocate(fans.id,r2.id,"FAN",2))&&ok(G.allocate(fans.id,r2.id,"FAN",1)));
  const fanAlloc=G.donation(fans.id).allocations.find(a=>a.rigId===r2.id);
  check("release restores the available quantity",ok(G.release(fans.id,fanAlloc.id))&&G.free(G.donation(fans.id))===1);
  check("an unknown quantity allows one assignment at most",ok(G.allocate(cables.id,r1.id,"DISPLAY_CABLE",1))&&!ok(G.allocate(cables.id,r2.id,"DISPLAY_CABLE",1)));
  check("unknown RAM stick layout cannot be assigned",!ok(G.allocate(ramUnknown.id,r2.id,"RAM",1))&&/stick/i.test(G.allocate(ramUnknown.id,r2.id,"RAM",1).reason));
  check("a 2×4GB kit fills one rig's 8GB",ok(G.allocate(ram.id,r1.id,"RAM",2))&&G.rigModel(G.rig(r1.id)).slots.find(s=>s.k==="RAM").satisfied);
  check("16GB as 1×16GB cannot serve two rigs",(()=>{const one=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"RAM",model:"16GB stick",ramSticks:1,ramStickGb:16,ramType:"DDR4",status:"PLEDGED"}));const r=ok(G.allocate(one.id,r2.id,"RAM",1))&&G.free(G.donation(one.id))===0&&!ok(G.allocate(one.id,r1.id,"RAM",1));G.release(one.id,G.donation(one.id).allocations[0].id);G.removeDonation(one.id);return r})());
  check("16GB as 2×8GB serves two rigs",(()=>{const two=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"RAM",model:"8GB sticks",ramSticks:2,ramStickGb:8,ramType:"DDR4",status:"PLEDGED"}));const ra=val(G.createRig({campaignId:c1.id}));const r=ok(G.allocate(two.id,r2.id,"RAM",1))&&ok(G.allocate(two.id,ra.id,"RAM",1))&&G.free(G.donation(two.id))===0;G.donation(two.id).allocations.slice().forEach(a=>G.release(two.id,a.id));G.removeRig(ra.id);G.removeDonation(two.id);return r})());
  check("DDR3 memory on an H110 board is flagged",(()=>{const ra=val(G.createRig({campaignId:c1.id}));const b2=val(G.createDonation({campaignId:c1.id,donorId:dA.id,category:"MOBO",model:"H110M test board",status:"RECEIVED"}));G.allocate(b2.id,ra.id,"MOBO",1);G.allocate(ddr3.id,ra.id,"RAM",1);const w=G.rigModel(G.rig(ra.id)).warnings.some(x=>x.level==="fail"&&/DDR3/.test(x.text));G.removeRig(ra.id);G.removeDonation(b2.id);return w})());

  const m0=G.campaignModel(c1.id),cov=k=>m0.coverage.find(r=>r.k===k);
  check("pledged and received stay distinct in coverage",cov("SSD").pledged===1&&cov("SSD").received===0&&cov("CPU").received===2&&cov("CPU").pledged===0&&cov("FAN").pledged===3&&cov("FAN").received===0);
  check("nothing untested counts as tested",m0.coverage.every(r=>r.tested===0));
  check("unknown quantities are marked, not counted as more",cov("DISPLAY_CABLE").pledged===1&&cov("DISPLAY_CABLE").unknown.pledged);

  const short=k=>G.campaignModel(c1.id).shortages.find(s=>s.k===k);
  check("PSU shortage is computed: 2 rigs need one, 1 pledged waits",short("PSU").needed===2&&short("PSU").covered===1&&short("PSU").gap===1);
  const psu2=val(G.createDonation({campaignId:c1.id,donorId:dC.id,category:"PSU",model:"450W PSU",status:"PLEDGED"}));
  check("shortages update when a donation arrives",short("PSU").gap===0);
  G.updateDonation(psu2.id,{status:"DECLINED"});
  check("declined offers do not cover shortages",short("PSU").gap===1);
  check("optional parts never create shortages",!short("FAN")&&!short("HEADPHONES")&&!short("HDD"));

  check("integrated graphics: an i5-6500 makes the GPU optional",G.rigModel(G.rig(r1.id)).slots.find(s=>s.k==="GPU").mode==="OPTIONAL");
  const ry=add({category:"CPU",manufacturer:"AMD",model:"Ryzen 3 1200"});const r3=val(G.createRig({campaignId:c1.id}));G.allocate(ry.id,r3.id,"CPU",1);
  check("integrated graphics: a Ryzen 3 1200 needs a card",G.rigModel(G.rig(r3.id)).slots.find(s=>s.k==="GPU").mode==="REQUIRED"&&!!short("GPU"));
  const r4=val(G.createRig({campaignId:c1.id}));
  check("integrated graphics unknown counts the card as required",G.rigModel(G.rig(r4.id)).slots.find(s=>s.k==="GPU").mode==="REQUIRED");
  check("the owner can override integrated graphics",ok(G.updateRig(r4.id,{igpu:"YES"}))&&G.rigModel(G.rig(r4.id)).slots.find(s=>s.k==="GPU").mode==="OPTIONAL");
  check("a slot can be switched off",ok(G.updateRig(r4.id,{modes:{MONITOR:"OFF"}}))&&!G.rigModel(G.rig(r4.id)).required.some(s=>s.k==="MONITOR"));
  G.removeRig(r4.id);

  const broken=val(G.createDonation({campaignId:c1.id,donorId:dB.id,category:"GPU",manufacturer:"XFX",model:"RX 580 8GB",qty:null,qtyNote:"several",status:"POTENTIAL",condition:"FAULTY",test:"REPAIR",repair:"NEEDED"}));
  check("hardware that needs repair is not usable stock",!G.allocatable(broken)&&!ok(G.allocate(broken.id,r3.id,"GPU",1))&&G.campaignModel(c1.id).repair.some(d=>d.id===broken.id));
  G.updateDonation(broken.id,{status:"RECEIVED",qty:1,condition:"WORN",repair:"REPAIRED"});
  check("a repaired card goes back to testing, not to tested",G.donation(broken.id).test==="PENDING"&&!G.functional(G.donation(broken.id)));
  G.updateDonation(broken.id,{test:"PASSED"});
  check("after it passes its test it is usable",G.functional(G.donation(broken.id))&&ok(G.allocate(broken.id,r3.id,"GPU",1)));

  check("partial receipt: 1 of 3 fans arrived",ok(G.receive(fans.id,1,"2031-01-09"))&&G.donation(fans.id).receivedQty===1&&G.donation(fans.id).status==="IN_TRANSIT"&&G.received(G.donation(fans.id))===1);
  check("cannot receive more than pledged",!ok(G.receive(fans.id,5)));
  check("receiving the rest completes the donation",ok(G.receive(fans.id,2))&&G.donation(fans.id).status==="RECEIVED");
  const split=val(G.split(fans.id,1));
  check("split keeps the donor and helper",split&&split.donorId===dB.id&&split.helperIds[0]===dHelp.id&&G.units(G.donation(fans.id))===2&&G.units(split)===1&&split.splitFrom===fans.id);
  check("split never takes assigned units",!ok(G.split(fans.id,1)));
  G.updateDonation(split.id,{test:"FAILED"});
  check("a failed unit is no longer usable",!G.allocatable(G.donation(split.id)));

  check("assembly is refused while parts are only pledged",!ok(G.setRigStatus(r1.id,"READY_ASSEMBLY"))&&/missing|pledged/i.test(G.setRigStatus(r1.id,"READY_ASSEMBLY").reason));
  ["COOLER","DRIVE","PSU"].forEach(()=>{});
  G.allocate(cooler.id,r1.id,"COOLER",1);G.allocate(ssd.id,r1.id,"DRIVE",1);G.allocate(psu.id,r1.id,"PSU",1);
  const caseD=add({category:"CASE",model:"Fictional mid tower"}),mon=add({category:"MONITOR",model:"22-inch monitor"}),kb=add({category:"KEYBOARD",model:"Keyboard"}),mouse=add({category:"MOUSE",model:"Mouse"}),pc=add({category:"POWER_CABLE",model:"Power cables",qty:2});
  [[caseD,"CASE"],[mon,"MONITOR"],[kb,"KEYBOARD"],[mouse,"MOUSE"],[pc,"POWER_CABLE"]].forEach(([d,s])=>G.allocate(d.id,r1.id,s,1));
  let m1=G.rigModel(G.rig(r1.id));
  check("all required parts assigned but some only pledged",m1.missing.length===0&&!m1.partsHere&&m1.pledged.length>0);
  [ssd,psu,cables].forEach(d=>G.receive(d.id));
  m1=G.rigModel(G.rig(r1.id));
  check("ready for assembly only once everything required is received",m1.partsHere&&ok(G.setRigStatus(r1.id,"READY_ASSEMBLY")));
  check("assembled needs the assembly checklist",!ok(G.setRigStatus(r1.id,"ASSEMBLED")));
  G.ASSEMBLY.forEach(([k])=>G.setCheck(r1.id,"assembly",k,k==="gpu"?"NA":"PASS"));
  check("assembled after the checklist",ok(G.setRigStatus(r1.id,"ASSEMBLED"))&&!!G.rig(r1.id).assembledAt);
  G.TESTLIST.forEach(([k])=>G.setCheck(r1.id,"tests",k,k==="gpustress"?"NA":"PASS"));
  check("ready for delivery refused until every required part passed its own test",!ok(G.setRigStatus(r1.id,"READY_DELIVERY"))&&!ok(G.deliver(r1.id,"2031-02-01")));
  G.rigModel(G.rig(r1.id)).allocs.forEach(x=>{if(x.d.test!=="PASSED")G.updateDonation(x.d.id,{test:"PASSED"})});
  G.setCheck(r1.id,"tests","usb","FAIL");
  check("a failed checklist test blocks delivery",!ok(G.setRigStatus(r1.id,"READY_DELIVERY")));
  G.setCheck(r1.id,"tests","usb","PASS");
  const packAll=id=>G.saveService(id,"pack",Object.fromEntries(G.rigModel(G.rig(id)).packing.map(x=>[x.k,true])));
  check("packing is mandatory",!ok(G.setRigStatus(r1.id,"READY_DELIVERY"))&&ok(packAll(r1.id)));
  check("ready for delivery when parts, checklist and packing passed",ok(G.setRigStatus(r1.id,"READY_DELIVERY"))&&!!G.rig(r1.id).testedAt);
  check("ready rig gets the handover prompt",G.finishPlan(c1.id).first.action.includes("handover")&&G.campaignModel(c1.id).ready===1);
  G.updateRig(r1.id,{privateNote:"FICTIONAL family note: Petrović, Ulica 1",photos:[{label:"Consented",url:"https://example.org/ok.jpg",consent:true},{label:"No consent",url:"https://example.org/private.jpg",consent:false}]});
  check("deliver freezes a snapshot",ok(G.deliver(r1.id))&&G.rig(r1.id).status==="DELIVERED"&&G.rig(r1.id).snapshot.parts.length>=10);
  check("posts count each delivered computer only once",G.needsPost(c1.id,"sr").includes("2 u izradi, 1 isporučeno")&&G.needsPost(c1.id,"en").includes("2 in progress, 1 delivered"));
  const snapBefore=JSON.stringify(G.rig(r1.id).snapshot);
  G.updateDonation(ssd.id,{notes:"changed later"});G.updateDonor(dB.id,{name:"Boris Renamed"});
  check("later edits never rewrite a delivered record",JSON.stringify(G.rig(r1.id).snapshot)===snapBefore&&G.rig(r1.id).snapshot.parts.find(p=>p.slot==="DRIVE").donor.name==="Boris Primer");
  check("delivered parts cannot be released, deleted or re-described",!ok(G.release(ssd.id,G.donation(ssd.id).allocations[0].id))&&!ok(G.removeDonation(ssd.id))&&!ok(G.updateDonation(ssd.id,{model:"Other SSD"})));
  check("delivered rigs cannot be deleted or re-staged",!ok(G.removeRig(r1.id))&&!ok(G.setRigStatus(r1.id,"PLANNED"))&&!ok(G.updateRig(r1.id,{name:"X"}).ok===false?{ok:false}:{ok:G.rig(r1.id).name==="X"}));
  check("donors in a delivered record cannot be removed",!ok(G.removeDonor(dB.id)));
  check("counts follow the rigs",(()=>{const k=G.campaignModel(c1.id).counts;return k.delivered===1&&k.assembled===1&&k.tested===1})());

  const sum=G.publicSummary(c1.id);
  check("public summary has no private note, no anonymous name, only consented photos",sum.includes("GOODWILL I")&&!sum.includes("Petrović")&&!sum.includes("Ceca")&&sum.includes("Anonymous donor")&&sum.includes("ok.jpg")&&!sum.includes("private.jpg")&&!/€|RSD/.test(sum));
  const hall=G.honour(c1.id);
  check("hall of honour is alphabetical, anonymous last, with helpers credited and no values",hall[hall.length-1].anonymous&&hall.slice(0,-1).every((h,i,a)=>!i||a[i-1].name.localeCompare(h.name,undefined,{sensitivity:"base"})<=0)&&hall.some(h=>h.donor.id===dHelp.id&&h.roles.includes("LOGISTICS"))&&!JSON.stringify(hall).match(/price|value|eur|rsd/i));

  const c2=val(G.createCampaign({name:"Fictional Goodwill 2032",startedAt:"2032-01-01"}));
  const other=val(G.createDonation({campaignId:c2.id,donorId:dA.id,category:"CPU",model:"Core i3-7100",status:"PLEDGED"}));
  check("campaigns are isolated",!ok(G.allocate(other.id,r2.id,"CPU",1))&&G.campaignModel(c2.id).counts.planned===0&&G.campaignModel(c1.id).coverage.find(r=>r.k==="CPU").pledged===0);
  check("a campaign with records cannot be deleted",!ok(G.removeCampaign(c1.id))&&ok(G.updateCampaign(c1.id,{status:"COMPLETED"}))&&G.campaign(c1.id).status==="COMPLETED"&&G.activeCampaign().id===c2.id);
  check("a completed campaign stays readable",G.campaignModel(c1.id).counts.delivered===1&&G.delivered(c1.id).length===1);

  ["overview","donations","rigs","honour","delivered"].forEach(tab=>{PN_GOODWILL_UI.state.tab=tab;PN_GOODWILL_UI.state.campaignId=c1.id;const html=route.render();check("the "+tab+" section renders",html.includes('data-gw-panel="'+tab+'"')&&html.includes("gw-tabs"))});
  PN_GOODWILL_UI.state.tab="overview";
  check("overview shows pledged vs received and shortages",route.render().includes("Still needed")&&route.render().includes("Tested OK"));
  check("GOODWILL work leaves every commercial figure untouched",same());

  const seed={kind:G.SEED_KIND,version:1,campaign:{seedKey:"fict-2033",name:"Fictional seed 2033",startedAt:"2033-01-01",goalPrimary:3,goalStretch:5,links:[{label:"Tracker",url:"https://example.org/sheet"}]},
    donors:[{seedKey:"p1",name:"Pera Izmišljeni"},{seedKey:"p2",name:"Mika Primer",roles:["DONOR","LOGISTICS"]}],
    donations:[{seedKey:"i1",donor:"p1",category:"CPU",manufacturer:"Intel",model:"Core i5-6500",status:"RECEIVED"},{seedKey:"i2",donor:"p2",category:"FAN",model:"120mm",qty:2,status:"PLEDGED"},{seedKey:"i3",donor:"p2",category:"RAM",model:"DDR4",ramTotalGb:16,status:"PLEDGED"}],
    rigs:[{seedKey:"r1",name:"GOODWILL I",number:1,alloc:[{slot:"CPU",donation:"i1"},{slot:"FAN",donation:"i2",qty:2},{slot:"RAM",donation:"i3"}]},{seedKey:"r2",name:"GOODWILL II",number:2,alloc:[{slot:"FAN",donation:"i2"}]}]};
  const before=JSON.stringify(G.KEYS.map(k=>Store.load()[k]));
  const prev=G.previewSeed(JSON.stringify(seed));
  check("import preview writes nothing",prev.ok&&prev.donations.create.length===3&&prev.rigs.create.length===2&&JSON.stringify(G.KEYS.map(k=>Store.load()[k]))===before);
  check("import preview reports unsafe assignments",prev.allocations.create.length===2&&prev.allocations.skipped.length===2&&prev.allocations.skipped.some(s=>/stick layout/.test(s))&&prev.allocations.skipped.some(s=>/not enough/.test(s)));
  const ap=G.applySeed(JSON.stringify(seed));
  const sizes=()=>G.KEYS.map(k=>Store.load()[k].length).join(",");const afterFirst=sizes();
  const ap2=G.applySeed(JSON.stringify(seed));
  check("campaign import is idempotent",ap.ok&&ap2.ok&&sizes()===afterFirst&&ap2.donations.create.length===0&&ap2.rigs.create.length===0&&ap2.allocations.create.length===0);
  check("import keeps quantity conservation",G.allocated(G.donations().find(d=>d.seedKey==="i2"))===2);
  check("rejects files that are not campaign files",!G.previewSeed("{}").ok&&!G.previewSeed("not json").ok);
  const manual=val(G.createCampaign({name:"Fictional seed 2034"}));
  const ap3=G.applySeed(JSON.stringify(Object.assign({},seed,{campaign:Object.assign({},seed.campaign,{seedKey:"fict-2034",name:"Fictional seed 2034"}),donors:[{seedKey:"p1",name:"Pera Izmišljeni"}],donations:[],rigs:[]})));
  check("import links to a campaign started by hand with the same name",ap3.ok&&ap3.campaignId===manual.id&&G.campaigns().filter(c=>c.name==="Fictional seed 2034").length===1);

  const full=JSON.parse(JSON.stringify(Store.load()));
  check("backup preview counts GOODWILL records",inspectBackupFile(full).GOODWILL_records===G.KEYS.reduce((n,k)=>n+full[k].length,0));
  Store.replaceAll(JSON.parse(JSON.stringify(full)));
  check("full backup restore keeps GOODWILL",G.KEYS.every(k=>JSON.stringify(Store.load()[k])===JSON.stringify(full[k]))&&same());
  const old=JSON.parse(JSON.stringify(full));G.KEYS.forEach(k=>delete old[k]);old.meta.schemaVersion=6;
  Store.replaceAll(old);
  check("restoring an older backup without GOODWILL never wipes GOODWILL",G.KEYS.every(k=>Store.load()[k].length===full[k].length)&&same());
  const gwOnly={meta:{schemaVersion:7},goodwillCampaigns:full.goodwillCampaigns,goodwillDonors:[],goodwillDonations:[],goodwillRigs:[]};
  Store.replaceAll(gwOnly);
  check("a backup that has GOODWILL restores exactly that",Store.load().goodwillDonors.length===0&&Store.load().goodwillCampaigns.length===full.goodwillCampaigns.length);
  Store.replaceAll(JSON.parse(JSON.stringify(full)));
  Store._data=null;
  check("GOODWILL survives a simulated reload",Store.load().goodwillDonations.length===full.goodwillDonations.length&&Store.load().meta.schemaVersion===7);

  const legacy=migrateLedger({meta:{schemaVersion:6},inventory:[{id:"inv-1",category:"CPU",model:"x"}],quests:[{id:"q"}]});
  check("schema 6 ledgers migrate to 7 with empty GOODWILL and keep their data",legacy.toVersion===7&&legacy.changed&&G.KEYS.every(k=>Array.isArray(legacy.ledger[k])&&!legacy.ledger[k].length)&&legacy.ledger.inventory[0].id==="inv-1"&&legacy.ledger.quests.length===1);
  check("very old ledgers migrate too",G.KEYS.every(k=>Array.isArray(migrateLedger({meta:{schemaVersion:0}}).ledger[k])));

  const base={goodwillDonations:[{id:"a",model:"PSU",status:"PLEDGED",updatedAt:"2031-01-01T00:00:00Z"},{id:"b",model:"Fan",status:"PLEDGED",updatedAt:"2031-01-01T00:00:00Z"}]};
  const local=JSON.parse(JSON.stringify(base));local.goodwillDonations[0].status="RECEIVED";local.goodwillDonations.push({id:"c",model:"Mouse"});
  const remote=JSON.parse(JSON.stringify(base));remote.goodwillDonations[1].status="IN_TRANSIT";remote.goodwillDonations.push({id:"d",model:"Keyboard"});
  const merged=(window.PN_LEDGER_MERGE||globalThis.PN_LEDGER_MERGE).merge(base,local,remote).ledger.goodwillDonations;
  check("cloud merge keeps GOODWILL edits from both devices",merged.length===4&&merged.find(x=>x.id==="a").status==="RECEIVED"&&merged.find(x=>x.id==="b").status==="IN_TRANSIT");

  const savedPersist=Store.persist;Store.persist=()=>false;
  const n=Store.load().goodwillDonors.length,res=G.createDonor({name:"Fail Save"});Store.persist=savedPersist;
  check("a failed save rolls back and reports",!res.ok&&Store.load().goodwillDonors.length===n);
  const sockets=[["Core i5-6500","LGA1151",true],["Ryzen 3 1200","AM4",false],["Xeon E3-1220 v2","LGA1155",false],["Xeon E3-1225 v2","LGA1155",true],["Ryzen 5 5600G","AM4",true],["Core i3-7100","LGA1151",true]];
  check("CPU socket and integrated graphics are read from names",sockets.every(([m,s,i])=>{const x=G.cpuInfo({category:"CPU",model:m,specs:""});return x&&x.socket===s&&x.igpu===i}));
  check("unknown CPUs are not guessed",G.cpuInfo({category:"CPU",model:"Mystery processor",specs:""})===null);
  check("socket mismatch is flagged as a failure",(()=>{const ra=val(G.createRig({campaignId:c2.id}));const x=val(G.createDonation({campaignId:c2.id,donorId:dA.id,category:"CPU",model:"Xeon E3-1220 v2",status:"RECEIVED"}));const b=val(G.createDonation({campaignId:c2.id,donorId:dA.id,category:"MOBO",model:"H110M board",status:"RECEIVED"}));G.allocate(x.id,ra.id,"CPU",1);G.allocate(b.id,ra.id,"MOBO",1);return G.rigModel(G.rig(ra.id)).warnings.some(w=>w.level==="fail"&&/LGA1155/.test(w.text))})());

  /* ---- workflow v3: fill, finish-first, drop-off, quick test, posts, thank-yous ---- */
  const c3=val(G.createCampaign({name:"Fictional Workflow 2033",goalPrimary:2,goalStretch:3}));
  const pA=val(G.createDonor({name:"Vera Primer"})),pB=val(G.createDonor({name:"Zoran Test"})),pAnon=val(G.createDonor({name:"Hidden Person",anonymous:true}));
  const wMk=(x,who)=>val(G.createDonation(Object.assign({campaignId:c3.id,donorId:(who||pA).id,method:"OWNED",qty:1},x)));
  const W={cpu:wMk({category:"CPU",model:"Core i5-6500",status:"RECEIVED",test:"PASSED"}),boardOld:wMk({category:"MOBO",model:"ASRock B450M-HDV",status:"RECEIVED"}),board:wMk({category:"MOBO",model:"ASUS H110M-K",status:"PLEDGED"},pB),
    ramD3:wMk({category:"RAM",model:"DDR3 kit",ramSticks:2,ramStickGb:4,ramType:"DDR3",status:"RECEIVED"}),ram:wMk({category:"RAM",model:"DDR4 kit",ramSticks:2,ramStickGb:4,ramType:"DDR4",status:"RECEIVED"}),
    amdCool:wMk({category:"COOLER",model:"AMD Wraith Stealth",status:"RECEIVED"}),intelCool:wMk({category:"COOLER",model:"Intel stock cooler",status:"PLEDGED"}),
    psuPledged:wMk({category:"PSU",model:"500W PSU",status:"PLEDGED"},pB),psuTested:wMk({category:"PSU",model:"Corsair CX450",status:"RECEIVED",test:"PASSED"},pAnon)};
  const g1=val(G.createRig({campaignId:c3.id})),g2=val(G.createRig({campaignId:c3.id}));
  const wBefore=JSON.stringify(Store.load().goodwillDonations);
  const wPlan=G.fillPlan(g1.id),wSlot=k=>wPlan.moves.find(x=>x.slot===k);
  check("fill plan writes nothing",JSON.stringify(Store.load().goodwillDonations)===wBefore);
  check("fill plan prefers a tested part over a pledged one",wSlot("PSU")&&wSlot("PSU").donationId===W.psuTested.id&&wSlot("CPU").donationId===W.cpu.id,JSON.stringify(wPlan.moves.map(x=>x.slot+":"+x.label)));
  check("fill plan skips a board that does not fit the CPU (AM4 board, LGA1151 CPU)",wSlot("MOBO")&&wSlot("MOBO").donationId===W.board.id,JSON.stringify(wSlot("MOBO")));
  check("fill plan matches RAM to the board and the 8GB target (DDR4, not DDR3)",wSlot("RAM")&&wSlot("RAM").donationId===W.ram.id&&wSlot("RAM").qty===2,JSON.stringify(wSlot("RAM")));
  check("fill plan skips a cooler made for the other vendor",wSlot("COOLER")&&wSlot("COOLER").donationId===W.intelCool.id,JSON.stringify(wSlot("COOLER")));
  check("fill plan lists what it could not fill, with a reason",wPlan.skipped.some(x=>x.slot==="CASE"&&/nothing free/.test(x.reason)));
  const wSavedP=Store.persist;Store.persist=()=>false;const wBad=G.applyFill(g1.id,wPlan.moves);Store.persist=wSavedP;
  check("a failed fill save assigns nothing",!wBad.ok&&JSON.stringify(Store.load().goodwillDonations)===wBefore);
  const wStolen=val(G.createRig({campaignId:c3.id}));G.allocate(W.psuTested.id,wStolen.id,"PSU",1);
  const wStale=G.applyFill(g1.id,wPlan.moves);
  check("a stale fill (a planned part was taken meanwhile) is refused as a whole",!wStale.ok&&G.rigModel(G.rig(g1.id)).allocs.length===0,wStale.reason);
  G.removeRig(wStolen.id);
  const wApplied=G.applyFill(g1.id,G.fillPlan(g1.id).moves);
  check("applying a fresh plan assigns every planned part in one save",wApplied.ok&&wApplied.value===G.rigModel(G.rig(g1.id)).allocs.length&&G.rig(g1.id).status==="COLLECTING");
  check("the second rig's fill never reuses a part already assigned",G.fillPlan(g2.id).moves.every(m=>G.free(G.donation(m.donationId))>=m.qty));
  const wfp=G.finishPlan(c3.id);
  check("finish-first picks the rig closest to done",wfp.first&&wfp.first.rigId===g1.id&&wfp.rows.length===2,JSON.stringify(wfp.rows.map(r=>r.name+":"+r.score)));
  check("finish-first lists pledged parts with who has them",wfp.first.pending.some(x=>x.slot==="MOBO"&&x.items[0].donor==="Zoran Test"));
  check("a part that has not arrived cannot be marked tested",!ok(G.setTest(W.board.id,"PASSED")));
  check("quick test marks a received part as passed",ok(G.setTest(W.ram.id,"PASSED"))&&G.donation(W.ram.id).test==="PASSED");
  const wInc=G.incomingByDonor(c3.id).find(x=>x.donorId===pB.id);
  check("drop-off lists a person's incoming parts",wInc&&wInc.items.length===2);
  Store.persist=()=>false;const wDropFail=G.receiveMany(wInc.items.map(d=>d.id));Store.persist=wSavedP;
  check("a failed drop-off save receives nothing",!wDropFail.ok&&wInc.items.every(d=>G.donation(d.id).status!=="RECEIVED"));
  check("a drop-off receives every ticked part in one save",ok(G.receiveMany(wInc.items.map(d=>d.id),"2033-02-01"))&&wInc.items.every(d=>G.donation(d.id).status==="RECEIVED"&&G.donation(d.id).receivedDate==="2033-02-01"));
  check("a drop-off refuses a part that is already here",!ok(G.receiveMany([W.cpu.id])));
  const oldP=wMk({category:"MONITOR",model:"Old pledge monitor",status:"PLEDGED"},pA);Store.load().goodwillDonations.find(d=>d.id===oldP.id).createdAt=new Date(Date.now()-10*864e5).toISOString();
  const wCh=G.chaseList(c3.id,7);
  check("chase list shows pledges older than a week, by person",wCh.length===1&&wCh[0].name==="Vera Primer"&&wCh[0].items[0].days>=10);
  const wPostEn=G.needsPost(c3.id,"en"),wPostSr=G.needsPost(c3.id,"sr");
  check("the still-needed post lists counts and never names a person",/We still need/.test(wPostEn)&&/case/.test(wPostEn)&&!/Vera|Zoran|Hidden/.test(wPostEn)&&/Još nam treba/.test(wPostSr)&&!/Vera|Zoran|Hidden/.test(wPostSr),wPostEn);
  ["NOT_TESTED"].length;
  const wDr=val(G.createRig({campaignId:c3.id}));
  const wt1=wMk({category:"CPU",model:"Core i3-6100",status:"RECEIVED",test:"PASSED"},pA),wt2=wMk({category:"PSU",model:"Seasonic 400W",status:"RECEIVED",test:"PASSED"},pAnon);
  G.allocate(wt1.id,wDr.id,"CPU",1);G.allocate(wt2.id,wDr.id,"PSU",1);
  const wL3=Store.load(),wRr=wL3.goodwillRigs.find(x=>x.id===wDr.id);wRr.status="DELIVERED";wRr.deliveredAt="2033-03-01";wRr.snapshot={name:wRr.name,campaignName:c3.name,deliveredAt:"2033-03-01",parts:[{slot:"CPU",slotLabel:"CPU",category:"CPU",manufacturer:"",model:"Core i3-6100",qty:1,donor:{id:pA.id,name:"Vera Primer",anonymous:false},helpers:[{id:pB.id,name:"Zoran Test",anonymous:false}]},{slot:"PSU",slotLabel:"PSU",category:"PSU",manufacturer:"",model:"Seasonic 400W",qty:1,donor:{id:pAnon.id,name:"Anonymous donor",anonymous:true},helpers:[]}],contributors:[]};
  const wTy=G.thankYous(wDr.id,"en"),wTySr=G.thankYous(wDr.id,"sr");
  check("thank-you drafts go to named donors and helpers, never to anonymous ones",wTy.length===2&&wTy.some(x=>x.name==="Vera Primer"&&/Core i3-6100/.test(x.text))&&wTy.some(x=>x.name==="Zoran Test"&&/helped/.test(x.text))&&!wTy.some(x=>/Hidden|Anonymous/.test(x.name)),JSON.stringify(wTy.map(x=>x.name)));
  check("thank-you drafts exist in Serbian too",wTySr.length===2&&/Hvala/.test(wTySr[0].text));
  const wCacheHit=G.withCache(()=>G.rigModel(G.rig(g1.id))===G.rigModel(G.rig(g1.id)));
  check("models are cached within one render and not outside it",wCacheHit&&G.rigModel(G.rig(g1.id))!==G.rigModel(G.rig(g1.id)));
  check("a save inside a cached render clears the cache",G.withCache(()=>{const a=G.rigModel(G.rig(g2.id));G.updateRig(g2.id,{notes:"cache test"});return G.rigModel(G.rig(g2.id))!==a}));

  /* ---- quality: ratings break ties in Fill, never beat readiness ---- */
  const c4=val(G.createCampaign({name:"Fictional Quality 2034"})),q4=val(G.createDonor({name:"Q Donor"}));
  const qa=val(G.createDonation({campaignId:c4.id,donorId:q4.id,category:"GPU",model:"Weak card",status:"RECEIVED",test:"PASSED",method:"OWNED",qty:1}));
  const qb=val(G.createDonation({campaignId:c4.id,donorId:q4.id,category:"GPU",model:"Strong card",status:"RECEIVED",test:"PASSED",method:"OWNED",qty:1}));
  const qc=val(G.createDonation({campaignId:c4.id,donorId:q4.id,category:"GPU",model:"Best but pledged",status:"PLEDGED",method:"OWNED",qty:1}));
  const qr=val(G.createRig({campaignId:c4.id}));G.updateRig(qr.id,{igpu:"NO"});
  G.setRater(d=>({"Weak card":10,"Strong card":70,"Best but pledged":100})[d.model]);
  const qp=G.fillPlan(qr.id).moves.find(x=>x.slot==="GPU");
  check("Fill prefers the higher-rated part when both are equally ready",qp&&qp.donationId===qb.id&&qp.rating===70,JSON.stringify(qp));
  check("a rating never beats readiness (a tested part wins over a better pledged one)",qp&&qp.donationId!==qc.id);
  G.setRater(()=>{throw new Error("broken rater")});
  check("a broken rater is ignored",!!G.fillPlan(qr.id).moves.find(x=>x.slot==="GPU"));
  G.setRater(null);
  // ---------- V2: quantities, logistics, accessories, drop-off, hall, duplicates, updates ----------
  const before2=JSON.stringify(G.donations().map(d=>[d.id,d.status,d.qty,d.receivedQty,d.model]));
  const seed2={kind:"PN_GOODWILL_CAMPAIGN_SEED",version:1,campaign:{seedKey:"fict-v2",name:"Fictional V2 drive",startedAt:"2032-01-01",goalPrimary:1,goalStretch:2},
    donors:[{seedKey:"vera",name:"Vera Izmišljena",roles:["DONOR"]},{seedKey:"zoran",name:"Zoran Primerić",roles:["DONOR"]}],
    donations:[{seedKey:"v-mouse",donor:"vera",category:"MOUSE",model:"Possible mouse",qty:1,status:"POTENTIAL",method:"LOCAL_PICKUP"},
      {seedKey:"v-kb",donor:"vera",category:"KEYBOARD",model:"Keyboard",qty:1,status:"PLEDGED",method:"LOCAL_PICKUP"},
      {seedKey:"z-fan",donor:"zoran",category:"FAN",model:"120mm fan",qty:3,status:"PLEDGED",dispatchDate:"2099-05-01",method:"COURIER_DONOR"},
      {seedKey:"z-gpu",donor:"zoran",category:"GPU",manufacturer:"XFX",model:"RX 580 8GB",qty:null,qtyNote:"several",status:"POTENTIAL",condition:"FAULTY",repair:"NEEDED"},
      {seedKey:"z-ms",donor:"zoran",category:"MOUSE",manufacturer:"Redragon",model:"Fictional mouse",qty:1,status:"PLEDGED",condition:"PARTIAL",conditionNote:"Middle button dead"},
      {seedKey:"z-ram",donor:"zoran",category:"RAM",model:"DDR4 kit",ramTotalGb:16,ramType:"DDR4",status:"PLEDGED"},
      {seedKey:"z-cable",donor:"zoran",category:"DISPLAY_CABLE",model:"HDMI cables",qty:null,status:"PLEDGED",collectionDate:"2000-01-02",method:"LOCAL_PICKUP"}],rigs:[]};
  check("V2 seed imports",ok(G.applySeed(JSON.stringify(seed2))));
  const c9=G.campaigns().find(x=>x.seedKey==="fict-v2"),byK=k=>G.donations().find(d=>d.seedKey===k),vera=G.donors().find(x=>x.seedKey==="vera"),zoran=G.donors().find(x=>x.seedKey==="zoran");
  check("existing records are untouched by a new campaign import",JSON.stringify(G.donations().filter(d=>d.campaignId!==c9.id).map(d=>[d.id,d.status,d.qty,d.receivedQty,d.model]))===before2);
  const fanS=G.qtyStats([byK("z-fan")]);
  check("qtyStats counts physical units, not records",fanS.records===1&&fanS.units===3&&fanS.pending===3&&fanS.received===0);
  const gpuS=G.qtyStats([byK("z-gpu")]);
  check("faulty hardware with unknown quantity is only faulty, flagged unknown, never usable",gpuS.faulty===1&&gpuS.unknown.faulty&&gpuS.units===0&&gpuS.possible===0&&gpuS.tested===0&&gpuS.free===0);
  const msS=G.qtyStats([byK("z-ms")]);
  check("a part that works with a fault is counted as partial",msS.partial===1&&msS.units===1);
  const ramS=G.qtyStats([byK("z-ram")]);
  check("RAM with unknown sticks counts GB, flags the layout unknown",ramS.ram&&ramS.units===16&&ramS.layoutUnknown===1&&ramS.sticks===0&&ramS.unknown.units);
  const cabS=G.qtyStats([byK("z-cable")]);
  check("an unknown quantity is never shown as confirmed",cabS.units===1&&cabS.unknown.units&&cabS.unknown.pending);
  const Lf=G.logistics(byK("z-fan")),Lc=G.logistics(byK("z-cable")),Lm=G.logistics(byK("v-mouse"));
  check("a future dispatch date reads as planned, never as sent",Lf.phase==="DISPATCH_PLANNED"&&Lf.label==="Dispatch planned"&&Lf.planned&&Lf.date==="2099-05-01"&&!Lf.done);
  check("a passed collection date is dropped, never late: still only planned",Lc.phase==="COLLECTION_PLANNED"&&Lc.date===""&&!("overdue" in Lc)&&!Lc.done);
  check("no date means no logistics claim",Lm===null);
  const up=G.upcoming(c9.id);
  check("upcoming puts dates first and undated plans last as 'when they can', grouped by person",up.length===2&&up[0].date==="2099-05-01"&&up[0].people[0].name==="Zoran Primerić"&&up[1].anytime&&up[1].date===""&&!up.some(g=>"overdue" in g));
  // optional accessories
  const pad=val(G.createDonation({campaignId:c9.id,donorId:vera.id,category:"GAMEPAD",manufacturer:"Fictional",model:"Pad",status:"RECEIVED",method:"OWNED"}));
  const r9=val(G.createRig({campaignId:c9.id})),m9=G.rigModel(G.rig(r9.id));
  check("accessory categories exist and are never required",["GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"].every(k=>G.CAT_LABEL[k])&&!m9.required.some(x=>["GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"].includes(x.k||x.slot||x.key)));
  check("an accessory can be assigned to its optional slot",ok(G.allocate(pad.id,r9.id,"GAMEPAD",1)));
  // duplicates
  const dupTry=G.createDonation({campaignId:c9.id,donorId:vera.id,category:"KEYBOARD",model:"keyboard",status:"PLEDGED"});
  check("duplicate donation is refused with a pointer",!ok(dupTry)&&dupTry.code==="DUPLICATE"&&dupTry.duplicateOf===byK("v-kb").id);
  const dupOk=G.createDonation({campaignId:c9.id,donorId:vera.id,category:"KEYBOARD",model:"keyboard",status:"PLEDGED",allowDuplicate:true});
  check("a confirmed separate donation is allowed",ok(dupOk)&&ok(G.removeDonation(val(dupOk).id)));
  // drop-off
  const out9=G.outstandingByDonor(c9.id).find(x=>x.donorId===zoran.id);
  check("outstanding lists everything a person still owes",out9&&out9.items.length===5);
  const bad=G.receiveDropoff(zoran.id,"2032-02-01",[{id:byK("z-fan").id,qty:2},{id:byK("v-kb").id,qty:1}]);
  check("a drop-off with someone else's part saves nothing",!ok(bad)&&G.received(byK("z-fan"))===0);
  check("drop-off records partial, unknown and RAM arrivals at once",ok(G.receiveDropoff(zoran.id,"2032-02-01",[{id:byK("z-fan").id,qty:2,condition:"WORKING"},{id:byK("z-cable").id,qty:2},{id:byK("z-ram").id,qty:2,ramStickGb:8},{id:byK("z-gpu").id,qty:2,model:"RX 580 8GB (BIOS)"}])));
  const fan2=byK("z-fan"),cab2=byK("z-cable"),ram2=byK("z-ram"),gpu2=byK("z-gpu");
  check("partial arrival stays pledged with 2 of 3 here",fan2.status==="PLEDGED"&&fan2.receivedQty===2&&G.qtyStats([fan2]).pending===1&&G.qtyStats([fan2]).received===2);
  check("unknown quantity becomes what arrived",cab2.qty===2&&cab2.status==="RECEIVED");
  check("RAM learns its stick layout",ram2.ramSticks===2&&ram2.ramStickGb===8&&ram2.status==="RECEIVED");
  check("partial arrival of a possible offer becomes pledged, model corrected",gpu2.status!=="POTENTIAL"&&gpu2.model==="RX 580 8GB (BIOS)");
  check("arrivals wait for a test and are never marked tested",[fan2,cab2,ram2].every(d=>d.test==="PENDING"));
  // hall
  const helper=val(G.createDonor({name:"Sava Volonter",roles:["ASSEMBLY"],campaignIds:[c9.id],credit:"Assembly and cable management"}));
  const h9=G.honour(c9.id),hv=h9.find(x=>x.donor.id===helper.id);
  check("a volunteer appears without donating a part, with credit and no donor role",hv&&hv.member&&hv.credit==="Assembly and cable management"&&hv.roles.includes("ASSEMBLY")&&!hv.roles.includes("DONOR")&&!hv.gave.length);
  check("the hall has no money or ranking fields",h9.every(x=>!("value" in x)&&!("rank" in x)&&!("tier" in x)));
  // updates
  const upd={kind:G.UPDATE_KIND,version:1,campaign:"fict-v2",label:"Fictional news",
    donors:[{seedKey:"tara",name:"Tara Nova",roles:["DONOR"]},{seedKey:"lav",name:"Lav Pomoćnik",roles:["ASSEMBLY"],member:true,credit:"OS installs"}],
    donations:[{seedKey:"v-cam",donor:"vera",category:"WEBCAM",manufacturer:"Fictional",model:"Webcam (model unknown)",qty:1,status:"PLEDGED",method:"HAND_DELIVERY",dispatchDate:"2099-06-01"},
      {seedKey:"t-kb",donor:"tara",category:"KEYBOARD",model:"Mechanical keyboard",status:"PLEDGED"},
      {seedKey:"v-kb2",donor:"vera",category:"KEYBOARD",model:"Another keyboard",status:"PLEDGED"}],
    changes:[{donation:"v-mouse",expect:{status:"POTENTIAL",model:"Possible mouse"},set:{manufacturer:"Fictional",model:"M90",status:"PLEDGED",method:"HAND_DELIVERY",dispatchDate:"2099-06-01"}},
      {donation:"v-kb",expect:{method:"COURIER_DONOR"},set:{dispatchDate:"2099-06-01"}}]};
  const snapUpd=JSON.stringify(Store.load().goodwillDonations);
  const pv=G.previewUpdate(JSON.stringify(upd));
  check("update preview writes nothing",JSON.stringify(Store.load().goodwillDonations)===snapUpd);
  check("update preview lists people, donations, changes, duplicates and conflicts",pv.ok&&pv.donors.create.length===2&&pv.donations.create.length===2&&pv.donations.duplicates.length===1&&pv.changes.apply.length===1&&pv.changes.conflicts.length===1);
  const nRec=G.donations().length,apU=G.applyUpdate(JSON.stringify(upd)),mouse2=byK("v-mouse");
  check("update applies: existing mouse updated in place, no duplicate record",ok(apU)&&G.donations().length===nRec+2&&mouse2.model==="M90"&&mouse2.status==="PLEDGED"&&G.donations().filter(d=>d.campaignId===c9.id&&d.donorId===vera.id&&d.category==="MOUSE").length===1);
  check("a conflicting change is left alone",!byK("v-kb").dispatchDate);
  check("volunteer from an update is listed in the hall",G.honour(c9.id).some(x=>x.name==="Lav Pomoćnik"&&x.member&&x.credit==="OS installs"));
  const again=G.applyUpdate(JSON.stringify(upd));
  check("applying the same update again changes nothing",ok(again)&&again.applied===0&&G.donations().length===nRec+2);
  check("an update for an unknown campaign is refused",!G.previewUpdate(JSON.stringify(Object.assign({},upd,{campaign:"nope"}))).ok);
  const both=val(G.createDonor({name:"Iva Dvojna",roles:["ASSEMBLY","VOLUNTEER"],campaignIds:[c9.id]}));
  check("Other help is dropped when a person has a specific role",(()=>{const h=G.honour(c9.id).find(x=>x.donor.id===both.id);return h&&h.roles.join()==="ASSEMBLY"})());
  const solo=val(G.createDonor({name:"Uroš Samo",campaignIds:[c9.id],roles:[]}));
  check("a listed person with no role still shows as Other help",G.honour(c9.id).find(x=>x.donor.id===solo.id).roles.join()==="VOLUNTEER");
  check("V2 never touches commercial records",same());
  const bc=val(G.createCampaign({name:"Fictional balanced builds",goalPrimary:2,goalStretch:2}));
  const bd=val(G.createDonor({name:"Fictional build donor"}));
  const ba=val(G.createRig({campaignId:bc.id})),bb=val(G.createRig({campaignId:bc.id}));
  const make=x=>val(G.createDonation(Object.assign({campaignId:bc.id,donorId:bd.id,status:"RECEIVED",method:"OWNED",qty:1},x)));
  const high=make({category:"CPU",model:"Ryzen 5 1600"}),low=make({category:"CPU",model:"Ryzen 3 1200"});
  make({category:"MOBO",model:"B450 motherboard",qty:2});make({category:"RAM",model:"DDR4 8GB",ramType:"DDR4",ramSticks:2,ramStickGb:4,qty:null});
  const gpu=make({category:"GPU",model:"GTX 750 Ti"});
  G.setRater(d=>d.id===high.id?80:d.id===low.id?20:d.id===gpu.id?50:10);
  const beforeBalance=JSON.stringify(Store.load().goodwillDonations),balance=G.balancedPlan(bc.id);
  check("balanced build preview writes nothing and never double-books stock",JSON.stringify(Store.load().goodwillDonations)===beforeBalance&&balance.moves.length>0&&balance.moves.filter(x=>x.donationId===gpu.id).length===1&&balance.moves.filter(x=>x.donationId===high.id).length===1);
  check("the weaker CPU rig receives the free GPU",balance.moves.some(x=>x.rigId===ba.id&&x.donationId===high.id)&&balance.moves.some(x=>x.rigId===bb.id&&x.donationId===low.id)&&balance.moves.some(x=>x.rigId===bb.id&&x.donationId===gpu.id));
  G.updateDonation(gpu.id,{condition:"FAULTY"});const beforeStale=JSON.stringify(Store.load().goodwillDonations);
  check("a changed suggestion is rejected with no assignments",!ok(G.applyBalanced(bc.id,balance.moves))&&JSON.stringify(Store.load().goodwillDonations)===beforeStale);
  G.updateDonation(gpu.id,{condition:"GOOD"});const freshBalance=G.balancedPlan(bc.id),apBalance=G.applyBalanced(bc.id,freshBalance.moves);
  check("balanced build apply assigns all suggested parts once",ok(apBalance)&&apBalance.value===freshBalance.moves.length&&G.donation(gpu.id).allocations.length===1&&G.donation(high.id).allocations.length===1&&G.donation(low.id).allocations.length===1);
  const ic=val(G.createCampaign({name:"Fictional integrated graphics",goalPrimary:1,goalStretch:1}));
  const ir=val(G.createRig({campaignId:ic.id}));
  val(G.createDonation({campaignId:ic.id,donorId:bd.id,category:"CPU",model:"Core i5-6500",status:"RECEIVED",qty:1}));
  val(G.createDonation({campaignId:ic.id,donorId:bd.id,category:"GPU",model:"GTX 750 Ti",status:"RECEIVED",qty:1}));
  check("suggested builds do not take a GPU when the proposed CPU has integrated graphics",!G.balancedPlan(ic.id).moves.some(x=>x.slot==="GPU"));
  G.updateRig(ir.id,{igpu:"NO"});
  check("an explicit graphics override remains respected",G.balancedPlan(ic.id).moves.some(x=>x.slot==="GPU"));
  check("balanced builds leave commercial finance unchanged",same());

  /* ---- per-part controls: undo test, swap, not arrived ---- */
  const c5=val(G.createCampaign({name:"Fictional Swap 2035"})),p5=val(G.createDonor({name:"Swap Donor"}));
  const sm=x=>val(G.createDonation(Object.assign({campaignId:c5.id,donorId:p5.id,method:"OWNED",qty:1},x)));
  const cpuA=sm({category:"CPU",model:"Core i5-6500",status:"RECEIVED"}),cpuB=sm({category:"CPU",model:"Core i5-6600",status:"ARRANGED"}),psuX=sm({category:"PSU",model:"Swap PSU",status:"RECEIVED"});
  const rs=val(G.createRig({campaignId:c5.id}));G.allocate(cpuA.id,rs.id,"CPU",1);
  check("a part marked as working can be set back to not tested",ok(G.setTest(cpuA.id,"PASSED"))&&ok(G.setTest(cpuA.id,"NOT_TESTED"))&&G.donation(cpuA.id).test==="NOT_TESTED");
  const allocA=G.donation(cpuA.id).allocations[0].id;
  const badSwap=G.swapPart(cpuA.id,allocA,psuX.id);
  check("a swap to a part that does not fit the slot is refused and changes nothing",!badSwap.ok&&G.donation(cpuA.id).allocations.length===1&&!(G.donation(psuX.id).allocations||[]).length,badSwap.reason);
  const sw=G.swapPart(cpuA.id,allocA,cpuB.id);
  check("swap releases the old part and assigns the new one in one save",ok(sw)&&!(G.donation(cpuA.id).allocations||[]).length&&G.donation(cpuB.id).allocations.length===1&&G.donation(cpuB.id).allocations[0].slot==="CPU");
  check("arrival then not-arrived restores the earlier status (Arranged) and clears the test",ok(G.receive(cpuB.id))&&G.donation(cpuB.id).status==="RECEIVED"&&ok(G.setTest(cpuB.id,"PASSED"))&&ok(G.unreceive(cpuB.id))&&G.donation(cpuB.id).status==="ARRANGED"&&G.donation(cpuB.id).test==="NOT_TESTED"&&!G.donation(cpuB.id).receivedDate);
  check("not-arrived is refused for a part that is not here",!ok(G.unreceive(cpuB.id)));
  G.receive(cpuB.id);const Ls=Store.load();Ls.goodwillRigs.find(x=>x.id===rs.id).status="ASSEMBLED";
  const ua=G.unreceive(cpuB.id);
  check("not-arrived is refused once the rig is assembled",!ua.ok&&/Collecting components/.test(ua.reason)&&G.donation(cpuB.id).status==="RECEIVED",ua.reason);
  Ls.goodwillRigs.find(x=>x.id===rs.id).status="COLLECTING";
  check("the earlier status survives a later edit of the part",ok(G.updateDonation(cpuB.id,{specs:"tray"}))&&G.donation(cpuB.id).preArrivalStatus==="ARRANGED");
  // Use small campaigns to isolate physical inventory constraints.
  const lab=val(G.createCampaign({name:"Fictional lab",goalPrimary:2}));
  const give=(c,category,model,x={})=>val(G.createDonation({campaignId:c.id,donorId:bd.id,qty:1,category,model,status:"RECEIVED",...x}));
  const rigFor=(c,keys)=>val(G.createRig({campaignId:c.id,modes:Object.fromEntries(G.SLOTS.map(s=>[s.k,keys.includes(s.k)?"REQUIRED":"OFF"]))}));
  const ra=rigFor(lab,["MOBO","RAM"]),rb=rigFor(lab,["MOBO","RAM"]);
  const mo=give(lab,"MOBO","H110M",{qty:2});
  G.allocate(mo.id,ra.id,"MOBO",1);G.allocate(mo.id,rb.id,"MOBO",1);
  const ramGap=()=>G.campaignModel(lab.id).shortages.find(x=>x.ram);
  give(lab,"RAM","DDR3 spare",{ramType:"DDR3",ramStickGb:8,ramSticks:2});
  check("wrong generation cannot cover DDR4 or disappear from Serbian and English requests",ramGap().gap===16&&["sr","en"].every(lang=>G.needsPost(lab.id,lang).includes("2 × 8 GB DDR4")));
  const one16=give(lab,"RAM","DDR4 large",{ramType:"DDR4",ramStickGb:16,ramSticks:1});
  check("one 16GB stick covers just one computer everywhere",ramGap().gap===8&&ramGap().rigs.length===1&&G.finishPlan(lab.id).rows.filter(x=>x.fillCount).length===1&&G.campaignModel(lab.id).buildable===1);
  const pledged=give(lab,"RAM","DDR4 promised",{status:"PLEDGED",ramType:"DDR4",ramStickGb:8,ramSticks:1,collectionDate:"2001-01-01",method:"LOCAL_PICKUP"});
  check("a pledge covers demand but does not count as on hand",ramGap().gap===0&&G.campaignModel(lab.id).buildable===1&&G.campaignModel(lab.id).overdue.length===1);
  G.receive(pledged.id);
  check("arrival clears a past planned date",G.campaignModel(lab.id).overdue.length===0&&G.campaignModel(lab.id).buildable===2);
  const selected=G.balancedPlan(lab.id).moves;
  check("duplicate selections rejected",!ok(G.applyBalanced(lab.id,selected,[selected[0],selected[0]])));
  check("only accepted parts move",ok(G.applyBalanced(lab.id,selected,[selected[0]]))&&G.allocated(G.donation(selected[1].donationId))===0&&ramGap().gap===0);
  check("stale preview cannot replay",!ok(G.applyBalanced(lab.id,selected)));
  const hist=G.donation(pledged.id).history;
  check("history retains pledge and arrival events",hist.length>=2&&hist.some(e=>e.changes.some(k=>k.from==="PLEDGED"&&k.to==="RECEIVED")));
  const alt=give(lab,"PSU","Test-450W"),alt2=give(lab,"PSU","Test-500W");
  check("normalised edit duplicates require confirmation",G.updateDonation(alt2.id,{model:"test 450w"}).code==="DUPLICATE"&&ok(G.updateDonation(alt2.id,{model:"test 450w",allowDuplicate:true})));
  check("removed part history is private",ok(G.removeDonation(alt.id))&&G.campaign(lab.id).removedParts[0].history.at(-1).kind==="Removed"&&!G.publicSummary(lab.id).includes(alt.id));
  const swapLab=val(G.createCampaign({name:"Fictional exchange"})),ax=rigFor(swapLab,["CPU","MOBO"]),bx=rigFor(swapLab,["CPU","MOBO"]);
  const ca=give(swapLab,"CPU","Ryzen 5 3600"),cb=give(swapLab,"CPU","Intel i5-6500"),ma=give(swapLab,"MOBO","H110M"),mb=give(swapLab,"MOBO","B450");
  for(const [r,part] of [[ax,ca],[ax,ma],[bx,cb],[bx,mb]])G.allocate(part.id,r.id,part.category,1);
  const offer=G.exchanges(swapLab.id)[0];
  check("an exchange can repair two mismatched boards without touching stock in preview",offer&&G.donation(ma.id).allocations[0].rigId===ax.id);
  const persistExchange=Store.persist;Store.persist=()=>false;
  const failedExchange=G.applyExchange(swapLab.id,offer);Store.persist=persistExchange;
  check("failed exchange rolls back both assignments",!ok(failedExchange)&&G.donation(ma.id).allocations[0].rigId===ax.id&&G.donation(mb.id).allocations[0].rigId===bx.id);
  check("approved exchange corrects the fit exactly once",ok(G.applyExchange(swapLab.id,offer))&&G.campaignModel(swapLab.id).buildable===2&&!ok(G.applyExchange(swapLab.id,offer)));
  const powerLab=val(G.createCampaign({name:"Fictional power"})),powerRig=rigFor(powerLab,["PSU","GPU"]);
  const originalGpuReq=HardwareCatalog.gpuPsuRequirements;
  HardwareCatalog.gpuPsuRequirements=[{model:"Fictional GPU",reference_minimum_psu_w:500}];
  give(powerLab,"GPU","Fictional GPU");give(powerLab,"PSU","350W compact");
  check("undersized supply rejected for a proposed card",!G.fillPlan(powerRig.id).moves.some(m=>m.slot==="PSU")&&G.needsPost(powerLab.id,"sr").includes("500W+"));
  HardwareCatalog.gpuPsuRequirements=originalGpuReq;
  const desk=val(G.createCampaign({name:"Fictional desk"})),tower=rigFor(desk,["CASE","MOBO","GPU"]);
  const mini=give(desk,"CASE","Micro ATX case",{specs:"GPU max 240 mm"});
  G.allocate(mini.id,tower.id,"CASE",1);give(desk,"MOBO","ATX B450 board");give(desk,"GPU","Test card 290 mm");
  check("oversized graphics card and motherboard excluded",!G.fillPlan(tower.id).moves.length);
  const focus=val(G.createCampaign({name:"Fictional focus"}));
  const emptyRig=rigFor(focus,["CASE","DRIVE","MONITOR","MOUSE"]),nearRig=rigFor(focus,["CASE"]);
  give(focus,"CASE","Small enclosure");
  check("finish a computer before sharing scarce stock",G.balancedPlan(focus.id).moves[0].rigId===nearRig.id&&G.campaignModel(focus.id).buildable===1);
  {
  const fair=val(G.createCampaign({name:"Fictional shared stock"}));
  const fast=rigFor(fair,["CPU","GPU"]),slow=rigFor(fair,["CPU","GPU","CASE","PSU"]);
  const fix=(r,d,k=d.category)=>G.allocate(d.id,r.id,k,1);
  fix(fast,give(fair,"CPU","Fast processor"));fix(slow,give(fair,"CPU","Slow processor"));
  fix(slow,give(fair,"CASE","Fancy case"));fix(slow,give(fair,"PSU","Fancy PSU"));
  G.setRater(d=>({"Fast processor":75,"Slow processor":35,"Strong graphics":75,"Basic graphics":35,"Fancy case":99,"Fancy PSU":95})[d.model]??40);
  const strong=give(fair,"GPU","Strong graphics"),basic=give(fair,"GPU","Basic graphics");
  const allocBefore=JSON.stringify(Store.load().goodwillDonations),fairPlan=G.balancedPlan(fair.id);
  const assigned=(plan,r,d)=>plan.moves.some(x=>x.rigId===r.id&&x.donationId===d.id);
  check("a case and power supply cannot outweigh the weaker processor",fairPlan.here===2&&assigned(fairPlan,slow,strong)&&assigned(fairPlan,fast,basic));
  check("balance is deterministic, explains the card and leaves donations untouched",JSON.stringify(fairPlan)===JSON.stringify(G.balancedPlan(fair.id))&&fairPlan.rows.find(x=>x.rigId===slow.id).reasons.join(" ").includes("weaker CPU")&&JSON.stringify(Store.load().goodwillDonations)===allocBefore);
  const fairPersist=Store.persist;Store.persist=()=>false;
  const undone=G.applyBalanced(fair.id,fairPlan.moves);Store.persist=fairPersist;
  check("failed save leaves the entire campaign as it was",!ok(undone)&&JSON.stringify(Store.load().goodwillDonations)===allocBefore);
  const rescue=val(G.createCampaign({name:"Fictional graphics shortage"}));
  const auto=()=>val(G.createRig({campaignId:rescue.id,modes:Object.fromEntries(G.SLOTS.map(x=>[x.k,x.k==="CPU"?"REQUIRED":x.k==="GPU"?"AUTO":"OFF"]))}));
  const a=auto(),b=auto();
  G.setRater(d=>d.model.includes("Ryzen")?85:25);
  give(rescue,"CPU","Ryzen 5 3600",{qty:2});const ig=give(rescue,"CPU","Core i5-6500"),card=give(rescue,"GPU","Basic card");
  const saved=G.balancedPlan(rescue.id);
  check("one card and an integrated CPU cover both rigs despite higher rated alternatives",saved.here===2&&saved.moves.filter(x=>x.donationId===ig.id).length===1&&saved.moves.filter(x=>x.donationId===card.id).length===1&&!saved.rows.some(row=>assigned(saved,row,ig)&&assigned(saved,row,card)));
  const splitRam=val(G.createCampaign({name:"Fictional sticks"}));
  const memRigs=[rigFor(splitRam,["RAM"]),rigFor(splitRam,["RAM"])];
  const sticks=give(splitRam,"RAM","Two small sticks",{ramSticks:2,ramStickGb:2,ramType:"DDR4"});
  const spread=G.balancedPlan(splitRam.id);
  check("if neither rig can hit target, both get a whole stick",spread.here===0&&spread.moves.length===2&&spread.moves.every(x=>x.qty===1&&x.donationId===sticks.id));
  check("bottleneck identifies the two rigs each needing more RAM",G.campaignModel(splitRam.id).impact.lastFor===2&&G.campaignModel(splitRam.id).impact.gap===12);
  const mix=val(G.createCampaign({name:"Fictional shared batch"}));
  const mx=rigFor(mix,["CASE"]),my=rigFor(mix,["CASE"]);
  const boxes=give(mix,"CASE","Matched enclosures",{qty:2,receivedQty:1,status:"IN_TRANSIT"});
  const mixed=G.balancedPlan(mix.id);
  check("partial arrival never promises the same physical case twice",mixed.here===1&&mixed.complete===2&&ok(G.applyBalanced(mix.id,mixed.moves))&&mixed.moves.every(mv=>G.rigModel(G.rig(mv.rigId)).allocs[0].st.stage===mv.stage));
  const constrained=val(G.createCampaign({name:"Fictional constrained builds"}));
  const small=rigFor(constrained,["CASE","GPU"]),roomy=rigFor(constrained,["CASE","GPU"]);
  fix(small,give(constrained,"CASE","Tiny",{specs:"GPU max 220 mm"}));
  fix(roomy,give(constrained,"CASE","Large",{specs:"GPU max 340 mm"}));
  const big=give(constrained,"GPU","Large 300 mm"),little=give(constrained,"GPU","Compact 200 mm");
  const fit=G.balancedPlan(constrained.id);
  check("protect the only short graphics card for a case with limited clearance",fit.here===2&&assigned(fit,small,little)&&assigned(fit,roomy,big));
  check("no money or commercial stock changed during fair allocation",same());
  G.setRater(null);
  }
  {
  const service=val(G.createCampaign({name:"Fictional workshop"})),ra=rigFor(service,["DRIVE"]),rb=rigFor(service,["DRIVE"]);
  const batch=give(service,"SSD","Sample batch",{qty:2,status:"PLEDGED"});
  const ax=val(G.allocate(batch.id,ra.id,"DRIVE",1)),bx=val(G.allocate(batch.id,rb.id,"DRIVE",1));
  const piece=val(G.changeAssigned(batch.id,bx.id,"arrived"));
  check("later allocation arrives independently",piece&&piece.id!==batch.id&&G.received(piece)===1&&G.received(G.donation(batch.id))===0&&G.units(G.donation(batch.id))===1);
  check("one rig test cannot pass its sibling",ok(G.changeAssigned(piece.id,bx.id,"test","PASSED"))&&!G.functional(G.donation(batch.id))&&!ok(G.changeAssigned(batch.id,ax.id,"test","PASSED")));
  const rid=rb.id,model=()=>G.rigModel(G.rig(rid));
  delete G.rig(rid).service;delete G.rig(rid).events;
  check("legacy rig has service defaults",model().unpacked.length>0&&G.rigHistory(G.rig(rid)).length>0);
  check("optional equipment can be left out",!model().packing.some(x=>x.k==="MONITOR"));
  check("no blanket N/A",!ok(G.setCheck(rid,"tests","post","NA"))&&!ok(G.setCheck(rid,"assembly","board","NA")));
  const passed=()=>{G.ASSEMBLY.forEach(([k])=>G.setCheck(rid,"assembly",k,"PASS"));G.TESTLIST.forEach(([k])=>G.setCheck(rid,"tests",k,"PASS"));packAll(rid)};
  passed();
  check("cannot bypass assembled stage",!ok(G.deliver(rid))&&!ok(G.setRigStatus(rid,"READY_DELIVERY")));
  const readyUp=()=>ok(G.setRigStatus(rid,"ASSEMBLED"))&&ok(G.setRigStatus(rid,"READY_DELIVERY"));
  check("valid checks and stage allow readiness",readyUp()&&model().canDeliver);
  G.setCheck(rid,"tests","final",null);
  check("clearing a test removes readiness and tested count",G.rig(rid).status==="TESTING"&&!G.rig(rid).testedAt&&!G.campaignModel(service.id).counts.tested);
  G.setCheck(rid,"tests","final","PASS");readyUp();
  G.setCheck(rid,"tests","smart","FAIL");
  check("failed tests revoke delivery",!model().canDeliver&&!G.campaignModel(service.id).ready);
  passed();readyUp();
  check("bench limits",!ok(G.saveService(rid,"bench",{smart:"101"}))&&ok(G.saveService(rid,"bench",{smart:98,drivers:"FICTIONAL_PRIVATE"})));
  const replacement=give(service,"SSD","Replacement",{test:"PASSED"});
  G.swapPart(piece.id,bx.id,replacement.id);
  check("swapping the disk invalidates storage work, keeps unrelated tests",!model().canDeliver&&["smart","os","final"].every(k=>!G.rig(rid).tests[k])&&G.rig(rid).tests.memtest.s==="PASS"&&!G.rig(rid).service.bench&&model().unpacked.length&&G.rigHistory(G.rig(rid)).some(e=>e.text.includes("Removed")));
  G.updateRig(rid,{modes:{...G.rig(rid).modes,HDD:"OPTIONAL"}});
  const later=give(service,"HDD","Pending disk",{status:"PLEDGED"});G.allocate(later.id,rid,"HDD",1);
  G.saveService(rid,"logistics",{owner:"FICTIONAL_PRIVATE",wifi:true});
  check("wifi included only when requested",model().unpacked.some(x=>x.k==="wifi"));
  passed();readyUp();
  check("no invalid or future handover dates",!ok(G.deliver(rid,"2025-02-30"))&&!ok(G.deliver(rid,"2999-01-01"))&&!ok(G.deliver(rid,"2000-01-01")));
  const date=G.rig(rid).testedAt;
  check("dispatch needs confirmation",!ok(G.saveService(rid,"logistics",{sent:date}))&&ok(G.saveService(rid,"logistics",{sent:date,confirmed:true,owner:"FICTIONAL_PRIVATE",wifi:true})));
  check("delivery releases outstanding optional parts",ok(G.deliver(rid))&&G.rig(rid).snapshot.parts.length===1&&G.free(G.donation(later.id))===1);
  const frozenSnap=JSON.stringify(G.rig(rid).snapshot);
  const review=G.campaignReview(service.id);
  check("timeline includes a private follow-up and counts frozen deliveries",review.timeline.some(x=>x.rigId===rid)&&review.computers===G.delivered().length&&review.units>=G.rig(rid).snapshot.parts.length);
  check("private follow-up day and outcome",G.followUpDay({deliveredAt:"2024-02-26"})==="2024-03-04"&&ok(G.saveService(rid,"follow",{date,issue:"FICTIONAL_PRIVATE",working:true,contact:true}))&&JSON.stringify(G.rig(rid).snapshot)===frozenSnap&&!G.publicSummary(service.id).includes("FICTIONAL_PRIVATE"));
  check("an answered check-in leaves the timeline",!G.campaignReview(service.id).timeline.some(x=>x.rigId===rid));
  const backupService=JSON.parse(JSON.stringify(Store.load()));
  Store.replaceAll(backupService);
  check("restored ledger retains private service history and the frozen handover",G.rig(rid).service.follow.working&&G.rigHistory(G.rig(rid)).some(e=>e.bench?.smart===98)&&JSON.stringify(G.rig(rid).snapshot)===frozenSnap);
  const clash=rigFor(service,["CPU","MOBO"]);
  G.allocate(give(service,"CPU","Ryzen 5 5600").id,clash.id,"CPU",1);G.allocate(give(service,"MOBO","H110 motherboard").id,clash.id,"MOBO",1);
  check("socket mismatch blocks assembly",G.rigModel(clash).partsHere&&!ok(G.setRigStatus(clash.id,"READY_ASSEMBLY")));
  check("planning, service, history and exchanges leave all commercial values unchanged",same());
  }
  return out;
})()`,sandbox);
let failed=0;results.forEach(([name,ok,info])=>{if(!ok){failed++;console.log("FAIL - "+name+(info?" :: "+info:""))}else console.log("PASS - "+name)});
console.log(failed?failed+" FAILED ("+results.length+" assertions)":"ALL PASSED ("+results.length+" assertions)");
process.exit(failed?1:0);

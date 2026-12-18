"use strict";
// GOODWILL candidates tests. Every name, place and person here is FICTIONAL: the repo is public.
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),env=require("./pn_test_env.js");
const sandbox=env.createSandbox();env.loadAll(sandbox,__dirname);env.fireDOMContentLoaded(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname,"goodwill_share_v1.js"),"utf8"),sandbox,{filename:"goodwill_share_v1.js"});
const results=vm.runInContext(`(()=>{
  const out=[],check=(name,ok,info)=>out.push([name,!!ok,info]);
  Store.load();const G=PN_GOODWILL,K=PN_GOODWILL_CANDIDATES,UI=PN_GOODWILL_CANDIDATES_UI;
  const ok=r=>r&&r.ok,val=r=>r&&r.value;
  const financial=()=>JSON.stringify({records:["projects","inventory","deals","sales","timeline","plans","repairs","rigs","roadTo","myRig","mail","treasury","quests"].map(k=>Store.load()[k]),dashboard:dashboardStats("RSD")});
  const goodwillParts=()=>JSON.stringify(["goodwillCampaigns","goodwillDonors","goodwillDonations"].map(k=>Store.load()[k]));
  const baseline=financial();

  check("the ledger has an empty private candidates collection",Array.isArray(Store.load().goodwillCandidates)&&Store.load().goodwillCandidates.length===0&&G.KEYS.includes("goodwillCandidates"));
  check("the schema version is unchanged (no migration needed)",PN_LEDGER_SCHEMA_VERSION===7);

  /* A campaign with two rigs and a few parts, all fictional. */
  const camp=val(G.createCampaign({name:"Fictional Goodwill 2040",goalPrimary:3,goalStretch:5}));
  const donorP=val(G.createDonor({name:"Petar Primerović"}));
  const add=x=>val(G.createDonation(Object.assign({campaignId:camp.id,donorId:donorP.id,status:"RECEIVED",method:"OWNED",qty:1},x)));
  const cpu=add({category:"CPU",manufacturer:"Intel",model:"Core i5-6500"}),board=add({category:"MOBO",model:"H110 motherboard"});
  const rA=val(G.createRig({campaignId:camp.id})),rB=val(G.createRig({campaignId:camp.id})),rC=val(G.createRig({campaignId:camp.id}));
  G.allocate(cpu.id,rA.id,"CPU",1);G.allocate(board.id,rA.id,"MOBO",1);
  const partsBefore=goodwillParts(),rigsBefore=JSON.stringify(G.rigs());

  /* ---- creation ---- */
  check("a candidate needs a name",!ok(K.create({name:"   ",location:"Nowhere"}))&&K.list().length===0);
  const a=val(K.create({name:"Zvezdana Izmišljena",location:"Fiktivgrad",referrer:"Marko Izmišljeni (cousin)",education:"Second year, fictional technical school",needs:"School work and some games",equipment:"No computer; a mouse",privateNotes:"Fictional private note ZX-91",age:"15",nominatedAt:"2040-01-10"}));
  check("only the name is required: the first candidate is GW-C001, nominated, with no rig",a&&a.code==="GW-C001"&&a.status==="NOMINATED"&&a.rigId===""&&a.age===15&&a.nominatedAt==="2040-01-10");
  check("creation writes one journal entry and never reserves a rig",a.history.length===1&&a.history[0].kind==="CREATED"&&!K.forRig(rA.id)&&!K.forRig(rB.id));
  const b=val(K.create({name:"Bojan Zamišljeni",age:"abc"})),c=val(K.create({name:"Cveta Primer",location:"Drugigrad"}));
  check("codes count up (GW-C002, GW-C003) and a bad age is dropped",b.code==="GW-C002"&&c.code==="GW-C003"&&b.age===null);
  check("search ignores Serbian letters and case",K.search("IZMISLJENA").length===1&&K.search("zamisljeni").length===1&&K.search("Izmišljena").length===1);
  check("a status, rig or code cannot be set on creation",val(K.create({name:"Dejan Probni",status:"APPROVED",rigId:rA.id,code:"GW-C999"})).status==="NOMINATED"&&K.list().slice(-1)[0].rigId===""&&K.list().slice(-1)[0].code==="GW-C004");
  const d=K.list().slice(-1)[0];
  check("the record is saved to the browser ledger",Array.from({length:localStorage.length},(_,i)=>localStorage.getItem(localStorage.key(i))).join("").includes("GW-C001")&&Store.load().goodwillCandidates.length===4);

  /* ---- editing ---- */
  check("every field can be edited afterwards",ok(K.update(b.id,{age:12,location:"Treći grad",referrer:"Teacher",contact:"via the teacher",education:"Primary school",situation:"Fictional family",has:["MONITOR","KEYBOARD"],equipment:"None",needs:"Homework",delivery:"PICKUP",privateNotes:"note"}))&&K.candidate(b.id).age===12&&K.candidate(b.id).delivery==="PICKUP"&&K.candidate(b.id).situation==="Fictional family"&&K.candidate(b.id).has.join()==="MONITOR,KEYBOARD"&&!("reason" in K.candidate(b.id))&&!("family" in K.candidate(b.id)));
  const lastB=K.candidate(b.id).history.slice(-1)[0];
  check("the journal names the edited fields but never copies their values",lastB.kind==="EDITED"&&/town or region/.test(lastB.text)&&!/Treći grad|Fictional family/.test(lastB.text));
  check("editing cannot change status, rig or code",ok(K.update(b.id,{status:"APPROVED",rigId:rA.id,code:"X"}))&&K.candidate(b.id).status==="NOMINATED"&&K.candidate(b.id).rigId===""&&K.candidate(b.id).code==="GW-C002");
  check("the name cannot be emptied",!ok(K.update(b.id,{name:""}))&&K.candidate(b.id).name==="Bojan Zamišljeni");

  /* ---- one Situation field, older records upgraded ---- */
  const legacy=val(K.create({name:"Stari Zapis"}));const Ll=Store.load(),lr=Ll.goodwillCandidates.find(x=>x.id===legacy.id);delete lr.situation;lr.reason="Fictional old reason";lr.family="Fictional old family";
  check("an older record's reason and family read as one Situation",K.situationOf(K.candidate(legacy.id))==="Fictional old reason\\n\\nFictional old family");
  check("saving an older record keeps both texts in Situation and drops the old fields",ok(K.update(legacy.id,{age:9}))&&K.candidate(legacy.id).situation==="Fictional old reason\\n\\nFictional old family"&&!("reason" in K.candidate(legacy.id))&&!/situation/.test(K.candidate(legacy.id).history.slice(-1)[0].text));
  check("only known peripherals are kept",val(K.update(legacy.id,{has:["MOUSE","GPU","nonsense"]})).has.join()==="MOUSE");
  ok(K.remove(legacy.id));

  /* ---- checked story ---- */
  check("a new candidate's story is not checked",K.candidate(c.id).checked===false);
  check("marking as checked keeps how and when, and the journal does not copy how",ok(K.setChecked(c.id,{checked:"YES",how:"Fictional school call",date:"2040-02-01"}))&&K.candidate(c.id).checked&&K.candidate(c.id).checkedHow==="Fictional school call"&&K.candidate(c.id).checkedAt==="2040-02-01"&&K.candidate(c.id).history.slice(-1)[0].text==="Story checked.");
  check("editing cannot set the checked mark",ok(K.update(c.id,{checked:false,checkedHow:"x"}))&&K.candidate(c.id).checked&&K.candidate(c.id).checkedHow==="Fictional school call");
  check("checked never changes the status",K.candidate(c.id).status==="NOMINATED");

  /* ---- lifecycle: every status by hand ---- */
  check("candidate review and approval are manual",ok(K.setStatus(c.id,"UNDER_REVIEW"))&&ok(K.setStatus(c.id,"APPROVED")));
  check("reservation, readiness and delivery require a rig",["RIG_RESERVED","READY_DELIVERY","DELIVERED"].every(s=>!ok(K.setStatus(c.id,s)))&&K.candidate(c.id).status==="APPROVED");
  check("a status note goes into the journal",ok(K.setStatus(d.id,"DECLINED","Fictional reason to decline"))&&/Fictional reason to decline/.test(K.candidate(d.id).history.slice(-1)[0].text));
  check("withdrawn, and reopening an archived candidate",ok(K.setStatus(d.id,"WITHDRAWN"))&&ok(K.setStatus(d.id,"NOMINATED"))&&K.candidate(d.id).status==="NOMINATED");
  check("an unknown status is refused",!ok(K.setStatus(d.id,"RANKED_FIRST")));
  check("nothing approves or declines on its own: statuses only change through setStatus",K.candidate(a.id).status==="NOMINATED"&&K.candidate(b.id).status==="NOMINATED");

  /* ---- rigs ---- */
  check("a rig can be assigned without touching the status",ok(K.assignRig(a.id,rA.id))&&K.candidate(a.id).rigId===rA.id&&K.candidate(a.id).status==="NOMINATED"&&K.forRig(rA.id).id===a.id);
  const dup=K.assignRig(b.id,rA.id);
  check("the same rig cannot go to two active candidates",!ok(dup)&&dup.code==="TAKEN"&&/GW-C001/.test(dup.reason)&&K.candidate(b.id).rigId==="",dup.reason);
  check("free rigs exclude a rig held by someone else",!K.freeRigs(b.id).some(r=>r.id===rA.id)&&K.freeRigs(a.id).some(r=>r.id===rA.id));
  check("moving to another rig releases the first",ok(K.assignRig(a.id,rB.id))&&K.candidate(a.id).rigId===rB.id&&!K.forRig(rA.id)&&ok(K.assignRig(b.id,rA.id)));
  check("an assignment can be reversed",ok(K.releaseRig(a.id))&&K.candidate(a.id).rigId===""&&!K.forRig(rB.id)&&/released/.test(K.candidate(a.id).history.slice(-1)[0].text));
  check("declining frees the rig for someone else",ok(K.setStatus(b.id,"DECLINED"))&&K.candidate(b.id).rigId===""&&!K.forRig(rA.id)&&ok(K.assignRig(a.id,rA.id)));
  check("a declined candidate cannot take a rig until reopened",!ok(K.assignRig(b.id,rC.id)));
  const info=K.rigInfo(K.candidate(a.id));
  check("the profile shows the rig's parts and how complete it is",info&&info.rig.id===rA.id&&info.parts.some(p=>p.label.includes("i5-6500"))&&info.required>0&&info.assigned===2&&info.missing.length===info.required-2);
  check("a rig with a recipient cannot be deleted",!ok(G.removeRig(rA.id))&&/GW-C001/.test(G.removeRig(rA.id).reason)&&!!G.rig(rA.id));
  check("a rig without one still can",ok(G.removeRig(rC.id))&&!G.rig(rC.id));
  check("the rig and its parts were never modified by candidate work",JSON.stringify(G.rigs().filter(r=>r.id!==rC.id))===JSON.stringify(JSON.parse(rigsBefore).filter(r=>r.id!==rC.id))&&goodwillParts()===partsBefore);
  const Lx=Store.load();Lx.goodwillRigs.find(r=>r.id===rB.id).status="DELIVERED";
  check("a delivered rig cannot be given to a new candidate",!ok(K.assignRig(c.id,rB.id))&&!K.freeRigs(c.id).some(r=>r.id===rB.id));
  Lx.goodwillRigs.find(r=>r.id===rB.id).status="PLANNED";
  check("a candidate cannot pre-empt rig delivery",ok(K.assignRig(c.id,rB.id))&&!ok(K.setStatus(c.id,"DELIVERED")));
  check("reservation needs manual reversal and a ready rig for promotion",ok(K.setStatus(c.id,"RIG_RESERVED"))&&!ok(K.releaseRig(c.id))&&!ok(K.setStatus(c.id,"READY_DELIVERY")));
  check("private rig timeline shows candidate assignments and releases",["assigned","released"].every(s=>G.rigHistory(G.rig(rB.id)).some(e=>e.text.includes(s))));
  Lx.goodwillRigs.find(r=>r.id===rB.id).status="DELIVERED";
  check("manual confirmation pending locks the delivered assignment",!ok(K.releaseRig(c.id))&&!ok(K.setStatus(c.id,"DECLINED"))&&K.candidate(c.id).status==="RIG_RESERVED");
  check("delivered with a rig, then the rig is locked to them",ok(K.setStatus(c.id,"DELIVERED"))&&!ok(K.releaseRig(c.id))&&!ok(K.assignRig(c.id,rA.id)));
  check("a delivered candidate keeps holding the rig",K.forRig(rB.id).id===c.id&&!ok(K.assignRig(d.id,rB.id)));

  /* ---- peripherals they own ---- */
  ok(K.update(a.id,{has:["KEYBOARD","MOUSE","SPEAKERS"]}));
  const kb=val(G.createDonation({campaignId:camp.id,donorId:donorP.id,category:"KEYBOARD",model:"Fictional keyboard",status:"RECEIVED",method:"OWNED",qty:1}));G.allocate(kb.id,rA.id,"KEYBOARD",1);
  const plan=K.peripheralPlan(K.candidate(a.id));
  check("the plan offers empty slots and flags slots that already hold a part",plan&&plan.offer.map(x=>x.k).join()==="MOUSE,SPEAKERS"&&plan.busy.map(x=>x.k).join()==="KEYBOARD",JSON.stringify(plan));
  check("nothing changes on the rig until the owner presses the button",(G.rig(rA.id).modes.MOUSE||"")!=="OFF");
  check("pressing it marks only those slots Not needed and moves no part",ok(K.applyPeripherals(a.id))&&G.rig(rA.id).modes.MOUSE==="OFF"&&G.rig(rA.id).modes.SPEAKERS==="OFF"&&G.rig(rA.id).modes.KEYBOARD!=="OFF"&&G.donation(kb.id).allocations.length===1&&/not needed/.test(K.candidate(a.id).history.slice(-1)[0].text));
  check("afterwards only the busy slot is mentioned",(()=>{const p=K.peripheralPlan(K.candidate(a.id));return p&&!p.offer.length&&p.busy.length===1&&!ok(K.applyPeripherals(a.id))})());
  G.release(kb.id,G.donation(kb.id).allocations[0].id);ok(G.removeDonation(kb.id));

  /* ---- search, filters, archive, counters ---- */
  check("search finds by name, place and referrer",K.search("zvezdana").length===1&&K.search("fiktivgrad").length===1&&K.search("marko").length===1&&K.search("nobody here").length===0);
  check("status filter",K.search("",{status:"NOMINATED"}).length===2&&K.search("",{status:"APPROVED"}).length===0);
  check("archive holds delivered, declined and withdrawn; active holds the rest",K.search("",{archive:true}).map(x=>x.code).sort().join()==="GW-C002,GW-C003"&&K.search("").map(x=>x.code).sort().join()==="GW-C001,GW-C004");
  const s=K.stats();
  check("counters: total, awaiting review, approved, reserved, delivered",s.total===4&&s.awaiting===2&&s.approved===0&&s.reserved===1&&s.delivered===1&&s.archived===2,JSON.stringify(s));
  check("the activity journal lists every entry, newest first",(()=>{const j=K.journal();return j.length===K.list().reduce((n,x)=>n+x.history.length,0)&&j.every((x,i)=>!i||String(j[i-1].at)>=String(x.at))})());
  check("adding a journal note",ok(K.addNote(a.id,"Fictional phone call with the referrer"))&&K.candidate(a.id).history.slice(-1)[0].kind==="NOTE"&&!ok(K.addNote(a.id,"  ")));

  /* ---- financial isolation ---- */
  check("candidate work never touches BLOODWORKS money, stock, sales or dashboard",financial()===baseline);

  /* ---- privacy: nothing public carries candidate details ---- */
  const secret=["Zvezdana","Izmišljena","Fiktivgrad","Marko Izmišljeni","ZX-91","GW-C00","Cveta","Drugigrad","candidate"];
  const leaks=t=>secret.filter(x=>String(t).includes(x));
  const S=PN_GOODWILL_SHARE,snap=S.snapshot(camp.id);
  const outputs={summary:G.publicSummary(camp.id),postEn:G.needsPost(camp.id,"en"),postSr:G.needsPost(camp.id,"sr"),share:S.html(snap),snapshot:JSON.stringify(snap),honour:JSON.stringify(G.honour(camp.id))};
  const bad=Object.keys(outputs).filter(k=>leaks(outputs[k]).length);
  check("public summary, still-needed posts, the group page and the hall of honour carry no candidate details",!bad.length,bad.map(k=>k+": "+leaks(outputs[k]).join("/")).join("; "));
  check("public aggregate is numbers only",Object.values(K.stats()).every(v=>typeof v==="number"));

  /* ---- screens ---- */
  const route=ROUTES.find(r=>r.key==="goodwill"),U=PN_GOODWILL_UI.state;
  U.campaignId=camp.id;U.tab="candidates";const html=route.render();
  check("the Candidates tab sits between Rigs and Hall of honour",/data-gw-tab="rigs"[\\s\\S]*data-gw-tab="candidates"[\\s\\S]*data-gw-tab="honour"/.test(html));
  check("the tab shows the five counters, search, status filter and archive",["Candidates","Awaiting review","Approved","Computers reserved","Delivered"].every(t=>html.includes("<b>")&&html.includes(t))&&html.includes("data-gk-q")&&html.includes("data-gk-fstatus")&&/Archive <span>2<\\/span>/.test(html));
  check("active cards show, archived ones do not",html.includes("GW-C001")&&html.includes("GW-C004")&&!html.includes("Cveta Primer"));
  UI.state.open.add(a.id);const opened=route.render();
  check("an opened card shows the profile, the rig, the status control and the journal",opened.includes("Fiktivgrad")&&opened.includes("Release this rig")&&opened.includes('data-gk-form="status"')&&opened.includes("Fictional phone call"));
  check("the profile shows the rig's specification",opened.includes("Core i5-6500"));
  UI.state.archive=true;const arch=route.render();UI.state.archive=false;
  check("the archive view shows delivered and declined candidates",arch.includes("Cveta Primer")&&arch.includes("Bojan Zamišljeni")&&!arch.includes("GW-C004"));
  U.tab="rigs";U.rigId=rA.id;const rigPage=route.render();
  check("the rig page shows its recipient and what they need it for",rigPage.includes("gk-recipient")&&rigPage.includes("Zvezdana Izmišljena")&&rigPage.includes("School work and some games"));
  U.rigId=G.rigs().find(r=>r.id!==rA.id&&r.id!==rB.id)?.id||rA.id;
  const x=val(K.create({name:"<img src=x onerror=alert(1)>"}));U.tab="candidates";const escaped=route.render();
  check("candidate text is escaped in the page",!escaped.includes("<img src=x")&&escaped.includes("&lt;img"));
  ok(K.remove(x.id));

  /* ---- correction, anonymization, deletion ---- */
  check("anonymizing removes the personal details and keeps code, status and rig",ok(K.anonymize(a.id))&&(()=>{const z=K.candidate(a.id);return z.name==="Anonymized GW-C001"&&!z.location&&!z.referrer&&!z.privateNotes&&!z.education&&z.age===null&&z.code==="GW-C001"&&z.rigId===rA.id&&!JSON.stringify(z).includes("Fictional phone call")&&!JSON.stringify(z).includes("Marko")&&!z.situation})());
  check("deleting removes the record and frees its rig",ok(K.remove(d.id))&&!K.candidate(d.id)&&K.list().length===3);

  /* ---- backup, restore, merge ---- */
  const backup=JSON.parse(JSON.stringify(Store.load()));
  check("the full backup contains the candidates",Array.isArray(backup.goodwillCandidates)&&backup.goodwillCandidates.length===3);
  check("the restore preview counts candidates among GOODWILL records",(inspectBackupFile(backup)||{}).GOODWILL_records===G.KEYS.reduce((n,k)=>n+(backup[k]||[]).length,0));
  const old=JSON.parse(JSON.stringify(backup));delete old.goodwillCandidates;
  Store.replaceAll(old);
  check("restoring a backup made before candidates keeps the current candidates",Store.load().goodwillCandidates.length===3);
  const fewer=JSON.parse(JSON.stringify(backup));fewer.goodwillCandidates=fewer.goodwillCandidates.slice(0,1);
  Store.replaceAll(fewer);
  check("restoring a backup with candidates restores exactly those",Store.load().goodwillCandidates.length===1);
  Store.replaceAll(backup);
  check("restoring the full backup brings every candidate back",Store.load().goodwillCandidates.length===3&&!!K.candidate(c.id));
  const base={goodwillCandidates:backup.goodwillCandidates},loc=JSON.parse(JSON.stringify(base)),rem=JSON.parse(JSON.stringify(base));
  loc.goodwillCandidates[0].location="Edited on the laptop";rem.goodwillCandidates.push({id:"gwk-remote",code:"GW-C009",name:"Remote Fictional",status:"NOMINATED",history:[]});
  const merged=(window.PN_LEDGER_MERGE||globalThis.PN_LEDGER_MERGE).merge(base,loc,rem);
  check("two devices' candidate edits merge record by record",!merged.conflicts.length&&merged.ledger.goodwillCandidates.length===4&&merged.ledger.goodwillCandidates.some(x=>x.location==="Edited on the laptop"));
  check("finance is still unchanged after restore",financial()===baseline);
  return out;
})()`,sandbox);
let failed=0;results.forEach(([name,ok,info])=>{if(!ok){failed++;console.log("FAIL - "+name+(info?" :: "+info:""))}else console.log("PASS - "+name)});
console.log(failed?failed+" FAILED ("+results.length+" assertions)":"ALL PASSED ("+results.length+" assertions)");
process.exit(failed?1:0);

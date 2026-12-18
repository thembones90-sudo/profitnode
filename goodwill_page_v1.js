"use strict";
(function installGoodwillPage(){
  if(typeof ROUTES==="undefined"||typeof Store==="undefined"||typeof document==="undefined"||!globalThis.PN_GOODWILL||globalThis.PN_GOODWILL_UI||!globalThis.PN_GOODWILL_ART)return;
  const G=globalThis.PN_GOODWILL;
  const TABS=[["overview","Overview"],["donations","Donations"],["rigs","Rigs"],["candidates","Candidates"],["honour","Hall of honour"],["delivered","Delivered"]];
  /* Candidates (recipients) live in goodwill_candidates_page_v1.js; private, never exported. */
  const CU=()=>globalThis.PN_GOODWILL_CANDIDATES_UI;
  const ui={tab:"overview",campaignId:null,notice:"",ok:"",form:null,editDonation:null,donationDraft:null,filter:{status:"OPEN",cat:"",q:""},receiveId:null,splitId:null,deleteId:null,rigId:null,rigEdit:false,rigDelete:false,balancePlan:null,donorForm:null,campaignEdit:false,campaignNew:false,importPreview:null,importRaw:null,summary:false,deliverOpen:false,updatePreview:null,updateRaw:null,dup:false,collapsed:new Set()};
  const COLLAPSE_KEY="pn-goodwill-collapsed-v1";
  try{const saved=JSON.parse(localStorage.getItem(COLLAPSE_KEY)||"[]");if(Array.isArray(saved))saved.forEach(k=>ui.collapsed.add(String(k)))}catch(_){}
  /* Donations can be grouped by part type or by the person who gave them; the choice is remembered on this device. */
  const GROUP_KEY="pn-goodwill-groupby-v1";
  try{ui.groupBy=localStorage.getItem(GROUP_KEY)==="person"?"person":"part"}catch(_){ui.groupBy="part"}
  const saveCollapsed=()=>{try{localStorage.setItem(COLLAPSE_KEY,JSON.stringify([...ui.collapsed]))}catch(_){}};
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const opt=(list,cur)=>list.map(([k,l])=>'<option value="'+attr(k)+'"'+(k===cur?" selected":"")+">"+esc(l)+"</option>").join("");
  const heart='<svg class="gw-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13.2a4.7 4.7 0 0 1 0-6.7 4.6 4.6 0 0 1 6.6 0l.8.8.8-.8a4.6 4.6 0 0 1 6.6 0 4.7 4.7 0 0 1 0 6.7L12 20.3Z"/></svg>';
  const STAGE={tested:["Tested","ok"],received:["Received","here"],pledged:["Pledged","wait"],blocked:["Blocked","bad"]};
  const stageChip=s=>s?'<span class="gw-chip gw-'+STAGE[s][1]+'">'+STAGE[s][0]+"</span>":"";
  /* Ratings, icons and the drawn computer live in goodwill_art_v1.js. */
  const A=globalThis.PN_GOODWILL_ART;
  const {tierPillFor,unratedReason,suggestFor,ICO,rateDonation,tierPill,rigBadge,pcArt,ghostPc,LEGEND,pcCard,qualityCard,PART_STATE}=A;
  const partState=s=>s.satisfied?(s.stage||"received"):"missing";
  const dots=m=>'<span class="gw-dots" role="img" aria-label="'+attr(m.required.filter(s=>s.satisfied).length+" of "+m.required.length+" required parts assigned")+'">'+m.required.map(s=>'<i class="d-'+partState(s)+'" title="'+attr(s.l+": "+PART_STATE[partState(s)])+'"></i>').join("")+"</span>";
  const stageIndex=st=>Math.max(0,G.RIG_STATUSES.findIndex(x=>x[0]===st));
  const stepper=st=>{const i=stageIndex(st);return '<ol class="gw-steps" aria-label="Rig stage">'+G.RIG_STATUSES.map(([k,l],j)=>'<li class="'+(j<i?"is-done":j===i?"is-now":"")+'"'+(j===i?' aria-current="step"':"")+"><i></i><span>"+esc(l)+"</span></li>").join("")+"</ol>"};
  const track=st=>{const n=G.RIG_STATUSES.length,i=stageIndex(st);return '<span class="gw-track" aria-hidden="true">'+G.RIG_STATUSES.map((x,j)=>'<i class="'+(j<=i?"on":"")+'"></i>').join("")+"</span>"};
  const statusTone={POTENTIAL:"dim",PLEDGED:"wait",ARRANGED:"wait",IN_TRANSIT:"wait",RECEIVED:"here",DEFERRED:"dim",DECLINED:"dim"};
  const testTone={NOT_TESTED:"dim",PENDING:"dim",PASSED:"ok",FAILED:"bad",REPAIR:"bad"};
  const fmtDate=d=>{if(!d)return "";const t=new Date(d+"T12:00:00");return Number.isNaN(t.getTime())?d:t.toLocaleDateString(undefined,{day:"numeric",month:"short"})};
  const BROKEN=d=>d.condition==="FAULTY"?"Faulty":d.repair==="BEYOND"?"Beyond repair":d.test==="FAILED"?"Failed its test":(d.test==="REPAIR"||d.repair==="NEEDED"||d.repair==="IN_REPAIR")?"Needs repair":"";
  const specUnknown=d=>(!d.model&&!d.manufacturer)||/unknown|pending|\?/i.test((d.manufacturer||"")+" "+(d.model||""));
  /* Usability at a glance: hardware with a fault or waiting for repair stays visible but is never usable cover. */
  const flags=d=>{const out=[],b=BROKEN(d);if(b)out.push(["bad",b]);else if(d.condition==="PARTIAL")out.push(["warn","Works with a fault"]);if(specUnknown(d)&&!rateDonation(d))out.push(["dim","Model to confirm"]);return out.map(([t,l])=>'<span class="gw-flag f-'+t+'">'+esc(l)+"</span>").join("")};
  const dayDiff=iso=>{const a=new Date(iso+"T12:00:00"),b=new Date();b.setHours(12,0,0,0);return Math.round((a-b)/864e5)};
  const relDay=iso=>{if(!iso)return "";const n=dayDiff(iso);return n===0?"today":n===1?"tomorrow":n===-1?"yesterday":n>1?"in "+n+" days":-n+" days ago"};
  const logLine=d=>{const L=G.logistics(d);if(!L)return "";if(L.done)return d.receivedDate?'<span class="gw-log">on '+esc(fmtDate(d.receivedDate))+"</span>":"";
    return '<span class="gw-log">'+esc(L.label)+(L.date?" "+esc(fmtDate(L.date)):"")+(L.partial?'<br><span class="gw-dim">'+esc(L.partial)+"</span>":"")+"</span>"};
  const squash=t=>String(t||"").toLowerCase().replace(/\s+/g,"").replace(/x/g,"×");
  /* The RAM layout only when the name does not already say it ("DDR4 2×4GB kit" stays as it is). */
  const ramTag=(name,ram)=>{if(!ram)return "";const core=ram.split(" ")[0];return squash(name).includes(squash(core))?"":ram};
  const ramTxt=d=>d&&d.category==="RAM"?ramTag(G.label(d),G.ramLabel(d)):"";
  const qtyText=d=>{const u=G.units(d);if(d.category==="RAM")return G.ramLabel(d);return u==null?(d.qtyNote||"Quantity unknown"):String(u)+(d.qtyNote?" · "+d.qtyNote:"")};
  const partName=d=>esc(G.label(d))+(ramTxt(d)?' <span class="gw-dim">'+esc(ramTxt(d))+"</span>":"");

  function current(){
    const list=G.campaigns();if(!list.length)return null;
    let c=ui.campaignId&&G.campaign(ui.campaignId);if(!c)c=G.activeCampaign();ui.campaignId=c&&c.id;return c;
  }
  function done(res,okText){if(res&&res.ok){ui.notice="";ui.ok=okText||"";return true}ui.ok="";ui.notice=res&&res.reason||"Not saved.";return false}

  function tabs(c){
    const list=G.campaigns().slice().sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt)));
    return '<nav class="gw-tabs" aria-label="GOODWILL sections">'+TABS.map(([k,l])=>'<button type="button" class="gw-tab'+(ui.tab===k?" is-on":"")+'" data-gw-tab="'+k+'"'+(ui.tab===k?' aria-current="page"':"")+">"+l+"</button>").join("")
      +'<span class="gw-tabs-end">'+(list.length>1?'<label class="gw-campsel"><span>Campaign</span><select data-gw-campaign>'+list.map(x=>'<option value="'+attr(x.id)+'"'+(c&&x.id===c.id?" selected":"")+">"+esc(x.name)+(x.status==="COMPLETED"?" (completed)":"")+"</option>").join("")+"</select></label>":"")
      +textSizeControl()+'<button type="button" class="gw-btn gw-quiet" data-gw-act="campaign-new">New campaign</button></span></nav>';
  }
  /* Text size: a per-device display preference (localStorage), never written to the ledger. Wide screens default to Large. */
  const TEXT_SIZES=[["S","Normal"],["M","Large"],["L","Larger"]],TEXT_KEY="pn_gw_text_size";
  function textSize(){let v=null;try{v=localStorage.getItem(TEXT_KEY)}catch(_){}if(TEXT_SIZES.some(x=>x[0]===v))return v;return typeof window!=="undefined"&&window.innerWidth>=2200?"M":"S"}
  function textSizeControl(){const cur=textSize();return '<span class="gw-textsize" role="group" aria-label="Text size">'+TEXT_SIZES.map(([k,l],i)=>'<button type="button" class="gw-tsb ts-'+k+'" data-gw-act="text-size" data-gw-size="'+k+'" aria-pressed="'+(cur===k)+'" title="'+l+' text">A</button>').join("")+"</span>"}
  function campaignForm(c){
    const x=c||{name:"PROJECT GOODWILL "+(new Date().getFullYear()+1),startedAt:"",goalPrimary:3,goalStretch:5,status:"ACTIVE",notes:"",links:[]};
    const links=(x.links||[]).concat([{label:"",url:""},{label:"",url:""}]).slice(0,Math.max(2,(x.links||[]).length+1));
    return '<form class="gw-card gw-form" data-gw-form="'+(c?"campaign-edit":"campaign-new")+'"><h3>'+(c?"Campaign settings":"New campaign")+'</h3><div class="gw-grid">'
      +'<label class="gw-wide">Name<input name="name" required maxlength="120" value="'+attr(x.name)+'"></label>'
      +'<label>Started<input type="date" name="startedAt" value="'+attr(x.startedAt)+'"></label>'
      +'<label>Primary goal<input type="number" min="1" name="goalPrimary" value="'+attr(x.goalPrimary)+'"></label>'
      +'<label>Stretch goal<input type="number" min="1" name="goalStretch" value="'+attr(x.goalStretch)+'"></label>'
      +'<label>Status<select name="status">'+opt(G.CAMPAIGN_STATUSES,x.status)+"</select></label>"
      +'<label class="gw-wide">Notes<textarea name="notes" rows="2" maxlength="2000">'+esc(x.notes)+"</textarea></label>"
      +links.map((l,i)=>'<label>Link name<input name="linkLabel'+i+'" maxlength="80" value="'+attr(l.label)+'"></label><label class="gw-span2">Link (https)<input name="linkUrl'+i+'" maxlength="400" value="'+attr(l.url)+'" placeholder="https://"></label>').join("")
      +'</div><p class="gw-dim">Links are stored as references only. Nothing is read from or written to them.</p><div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save</button><button type="button" class="gw-btn gw-quiet" data-gw-act="campaign-cancel">Cancel</button>'
      +(c?'<button type="button" class="gw-btn gw-danger" data-gw-act="campaign-delete">Delete campaign</button>':"")+"</div></form>";
  }
  function importPanel(){
    const p=ui.importPreview;if(!p)return "";
    if(!p.ok)return '<div class="gw-card gw-import"><h3>Campaign file</h3><p class="gw-bad">'+esc(p.reason)+'</p><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="import-cancel">Close</button></div></div>';
    const n=(a)=>a.length,list=(t,a)=>a.length?'<details><summary>'+esc(t)+" ("+a.length+')</summary><ul class="gw-mini">'+a.map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul></details>":"";
    const nothing=!n(p.donors.create)&&!n(p.donors.linked)&&!n(p.donations.create)&&!n(p.rigs.create)&&!n(p.allocations.create)&&p.campaign.exists;
    return '<div class="gw-card gw-import" data-gw-import-preview><h3>Import preview: '+esc(p.campaign.name)+'</h3><p class="gw-dim">Nothing is saved until you press Import. Records that are already here are kept as they are, so importing twice adds nothing.</p>'
      +'<div class="gw-statrow"><span><b>'+(p.campaign.exists?"Kept":"New")+"</b>campaign</span><span><b>"+n(p.donors.create)+"</b>new people</span><span><b>"+n(p.donors.linked)+"</b>matched by name</span><span><b>"+n(p.donations.create)+"</b>new donations</span><span><b>"+n(p.rigs.create)+"</b>new rigs</span><span><b>"+n(p.allocations.create)+"</b>part assignments</span></div>"
      +list("New people",p.donors.create)+list("Matched to people already here",p.donors.linked)+list("New donations",p.donations.create)+list("Already here",p.donations.existing)+list("New rigs",p.rigs.create)+list("Assignments",p.allocations.create)+list("Assignments skipped",p.allocations.skipped)
      +'<div class="gw-actions">'+(nothing?'<span class="gw-dim">Everything in this file is already here.</span>':'<button type="button" class="gw-btn gw-main" data-gw-act="import-apply">Import</button>')+'<button type="button" class="gw-btn gw-quiet" data-gw-act="import-cancel">Cancel</button></div></div>';
  }
  const FIELD={manufacturer:"maker",model:"model",specs:"details",qty:"quantity",qtyNote:"quantity note",status:"status",method:"how it arrives",dispatchDate:"planned dispatch or drop-off",dispatchedDate:"dispatched on",collectionDate:"planned collection",condition:"condition",conditionNote:"condition note",notes:"notes"};
  function updatePanel(){
    const p=ui.updatePreview;if(!p)return "";
    if(!p.ok)return '<div class="gw-card gw-import"><h3>Campaign update</h3><p class="gw-bad">'+esc(p.reason)+'</p><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="update-cancel">Close</button></div></div>';
    const list=(t,a,open,warn)=>a.length?'<details'+(open?" open":"")+'><summary'+(warn?' class="gw-warnsum"':"")+">"+esc(t)+" ("+a.length+')</summary><ul class="gw-mini">'+a.map(x=>"<li>"+x+"</li>").join("")+"</ul></details>":"";
    const val=(k,v)=>v===""?"empty":k==="status"?esc(G.STATUS_LABEL[v]||v):k==="method"?esc(G.METHOD_LABEL[v]||v):k==="condition"?esc(G.CONDITION_LABEL[v]||v):/Date$/.test(k)?esc(fmtDate(v)):esc(v);
    const changes=p.changes.apply.map(x=>"<b>"+esc(x.label)+"</b>: "+x.diffs.map(d=>esc(FIELD[d.k]||d.k)+" "+val(d.k,d.from)+" → "+val(d.k,d.to)).join("; "));
    return '<div class="gw-card gw-import" data-gw-update-preview><h3>Update preview: '+esc(p.label||p.campaign.name)+'</h3><p class="gw-dim">Nothing is saved until you press Apply. Existing records change only where they still look the way the file expects; anything edited here since then is listed and left alone.</p>'
      +'<div class="gw-statrow"><span><b>'+p.donors.create.length+"</b>new people</span><span><b>"+p.donors.updated.length+"</b>people updated</span><span><b>"+p.donations.create.length+"</b>new donations</span><span><b>"+p.changes.apply.length+"</b>records changed</span><span"+(p.donations.duplicates.length+p.changes.conflicts.length?' class="is-warn"':"")+"><b>"+(p.donations.duplicates.length+p.changes.conflicts.length)+"</b>left alone</span></div>"
      +list("New people",p.donors.create.map(esc),true)+list("Matched to people already here",p.donors.linked.map(esc))+list("People updated",p.donors.updated.map(esc),true)+list("New donations",p.donations.create.map(esc),true)+list("Changes to existing records",changes,true)
      +list("Not added: looks like a duplicate",p.donations.duplicates.map(esc),true,true)+list("Not changed: needs a decision",p.changes.conflicts.map(esc),true,true)+list("Problems in the file",p.donations.problems.map(esc),true,true)+list("Already applied",p.changes.done.map(esc).concat(p.donations.existing.map(esc)))
      +'<div class="gw-actions">'+(p.nothing?'<span class="gw-dim">Everything in this file is already here.</span>':'<button type="button" class="gw-btn gw-main" data-gw-act="update-apply">Apply update</button>')+'<button type="button" class="gw-btn gw-quiet" data-gw-act="update-cancel">Cancel</button></div></div>';
  }
  function emptyState(){
    return '<div class="gw-card gw-empty"><div class="gw-empty-mark">'+heart+'</div><h2>No campaign yet</h2><p>GOODWILL keeps its own parts, rigs and donors, apart from the shop\'s money and stock.</p><div class="gw-actions"><button type="button" class="gw-btn gw-main" data-gw-act="campaign-new">Start a campaign</button><label class="gw-btn gw-quiet gw-file">Import a campaign or update file<input type="file" accept=".json,application/json" data-gw-import hidden></label></div></div>'
      +(ui.campaignNew?campaignForm(null):"")+importPanel()+updatePanel();
  }

  function count(v,unknown,ram){if(!v&&!unknown)return '<span class="gw-zero">0</span>';return esc(v)+(ram?"GB":"")+(unknown?'<span class="gw-dim">+?</span>':"")}
  function overview(c){
    const m=G.campaignModel(c.id),k=m.counts;
    const models=G.campaignRigs(c.id).map(G.rigModel),goalN=Math.max(1,Number(c.goalPrimary)||1),total=Math.max(goalN,Number(c.goalStretch)||0,models.length);
    const tile=(rm,i)=>{const r=rm.rig,F=rigFacts(rm),zone=i<goalN?"goal":"stretch";
      return '<button type="button" class="gw-tile is-'+zone+(r.status==="DELIVERED"?" is-delivered":"")+'" data-gw-rig="'+attr(r.id)+'" data-gw-goto="rigs"><span class="gw-tile-top"><b>'+esc(r.name)+'</b>'+(r.status==="DELIVERED"?heart:"")+'</span>'+rigBadge(rm)+'<span class="gw-tile-stage">'+esc(G.RIG_STATUS_LABEL[r.status])+"</span>"+track(r.status)
        +pcArt(rm)+(r.status==="DELIVERED"?'<span class="gw-tile-foot">Delivered '+esc(fmtDate(r.snapshot&&r.snapshot.deliveredAt||r.deliveredAt))+"</span>":'<span class="gw-tile-foot">Assigned '+F.paper+"/"+F.req+" · Here "+F.here+"/"+F.req+" · Tested "+F.tested+"/"+F.req+"</span>")+"</button>"};
    const fleet=Array.from({length:total},(_,i)=>models[i]?tile(models[i],i):'<button type="button" class="gw-tile is-empty is-'+(i<goalN?"goal":"stretch")+'" data-gw-act="rig-new" data-gw-goto="rigs">'+ghostPc()+'<span class="gw-tile-top"><b>'+(i<goalN?"Goal":"Stretch")+" computer "+(i+1)+'</b></span><span class="gw-tile-stage">Plan a rig</span></button>').join("");
    const goal='<div class="gw-goal"><span>Goal <b>'+c.goalPrimary+'</b> computers</span><span>Stretch <b>'+c.goalStretch+"</b></span>"+(k.planned<c.goalPrimary?'<span class="gw-dim">'+(c.goalPrimary-k.planned)+" more rig"+(c.goalPrimary-k.planned===1?"":"s")+" to plan for the goal</span>":"")+"</div>";
    const stats='<div class="gw-statrow">'+[["In progress",k.active],["All parts here",m.buildable],["Ready to deliver",m.ready],["Delivered",k.delivered],["People",m.donorCount]].filter(([l,v])=>v||["In progress","All parts here","Ready to deliver","Delivered"].includes(l)).map(([l,v])=>"<span"+(v?"":' class="is-zero"')+"><b>"+v+"</b>"+l+"</span>").join("")+"</div>";
    const review=G.campaignReview(c.id);
    const schedule=review.timeline.length?'<details class="gw-late"><summary>Rig timeline · '+review.timeline.length+'</summary>'+review.timeline.map(x=>'<button type="button" class="gw-link" data-gw-rig="'+attr(x.rigId)+'" data-gw-goto="rigs">'+esc([fmtDate(x.date),x.name,x.label].join(" · "))+'</button>').join("")+'</details>':"";
    const lifetime=review.computers?'<p class="gw-dim">Across all campaigns · '+review.computers+' computers delivered · '+review.recipients+' confirmed recipients · '+review.units+' donated units delivered · '+review.donors+' contributing donors</p>':"";
    const focus=m.impact?'<span>Most useful next · <b>'+esc(m.impact.l)+(m.impact.detail?" · "+esc(m.impact.detail):"")+(m.impact.lastFor?" · last gap for "+m.impact.lastFor+" rig"+(m.impact.lastFor===1?"":"s"):"")+'</b></span>':"";
    const late=m.overdue.length?'<details class="gw-late"><summary>'+m.overdue.length+' past the planned date</summary>'+m.overdue.map(d=>'<button type="button" class="gw-link" data-gw-act="next-arrival" data-gw-id="'+attr(d.id)+'">'+esc([G.label(d),G.donorName(G.donor(d.donorId)),fmtDate(d.collectionDate||d.dispatchDate)].join(" · "))+'</button>').join("")+'</details>':"";
    const hero='<section class="gw-card gw-hero"><div class="gw-hero-head"><div class="gw-hero-id"><span class="gw-kicker">'+esc(G.CAMPAIGN_STATUSES.find(x=>x[0]===c.status)[1])+" campaign · since "+esc(fmtDate(c.startedAt))+'</span><h2>'+esc(c.name)+"</h2>"+goal+"</div>"+stats+'</div>'+(focus||late||schedule?'<div class="gw-focus">'+focus+late+schedule+'</div>':"")+'<div class="gw-fleet">'+fleet+'</div><div class="gw-legend" aria-hidden="true">'+LEGEND+'</div></section>';
    const short=m.shortages.length?m.shortages.map(s=>{
      const have=s.covered?'<span class="gw-dim">'+(s.ram?s.covered+"GB":s.covered)+" waiting to be assigned"+(s.unknownQty?" (quantity not confirmed)":"")+"</span>":"";
      const extra=[s.unresolved.length?"Offered, stick layout unknown: "+s.unresolved.map(x=>x.label).join(", "):"",s.deferred.length?"Deferred offers: "+s.deferred.map(x=>x.label).join(", "):"",s.potential.length?"Possible: "+s.potential.map(x=>x.label).join(", "):"",s.repair.length?"Needs repair first: "+s.repair.map(x=>x.label).join(", "):""].filter(Boolean);
      const n=s.gap?(s.ram?s.gap+"<small>GB</small>":s.gap):'<span class="gw-okmark">✓</span>';
      return '<li class="'+(s.gap?"is-gap":"is-covered")+'"><span class="gw-short-n">'+n+'</span><span class="gw-short-body"><b>'+esc(s.l+(s.detail?" · "+s.detail:""))+'</b><span class="gw-short-rigs" title="'+attr(s.rigs.join(", "))+'">'+(s.gap?"short for ":"covered for ")+esc(s.rigs.length>2?s.rigs.length+" rigs":s.rigs.join(", "))+"</span>"+(have||extra.length?'<span class="gw-note">'+[have].concat(extra.map(esc)).filter(Boolean).join("<br>")+"</span>":"")+"</span></li>";
    }).sort((x,y)=>(y.indexOf('"is-gap"')>-1)-(x.indexOf('"is-gap"')>-1)).join(""):'<li class="is-covered is-all"><span class="gw-short-n"><span class="gw-okmark">✓</span></span><span class="gw-short-body"><b>Nothing missing</b><span class="gw-short-rigs">Every required part of every planned rig is assigned.</span></span></li>';
    const cov='<table class="gw-table gw-cov"><thead><tr><th>Part</th><th title="Needed by planned rigs">Needed</th><th>Possible</th><th>Pledged</th><th>Received</th><th>Tested OK</th><th>Assigned</th><th title="Faulty, failed or waiting for repair. Never counted as usable.">Faulty</th></tr></thead><tbody>'
      +m.coverage.map(r=>{const need=Math.max(1,r.need||0),w=v=>Math.min(100,Math.round((v||0)/need*100));return '<tr><th scope="row">'+esc(r.l)+(r.partial?' <span class="gw-dim" title="Counted, but works with a fault">· '+r.partial+" with a fault</span>":"")+'<span class="gw-covbar" aria-hidden="true"><i class="b-tested" style="width:'+w(r.tested)+'%"></i><i class="b-received" style="width:'+w(Math.max(0,r.received-r.tested))+'%"></i><i class="b-pledged" style="width:'+w(r.pledged)+'%"></i></span></th><td>'+count(r.need,false,r.ram)+"</td><td>"+count(r.potential,r.unknown.potential,r.ram)+"</td><td>"+count(r.pledged,r.unknown.pledged,r.ram)+"</td><td>"+count(r.received,r.unknown.received,r.ram)+"</td><td>"+count(r.tested,r.unknown.tested,r.ram)+"</td><td>"+count(r.allocated,false,r.ram)+"</td><td>"+(r.faulty||r.unknown.faulty?'<span class="gw-bad">'+count(r.faulty,r.unknown.faulty,r.ram)+"</span>":count(0))+"</td></tr>"}).join("")+"</tbody></table>";
    const days=G.upcoming(c.id),nIn=days.reduce((n,g)=>n+g.people.reduce((k,p)=>k+p.items.length,0),0);
    const what=x=>esc(G.label(x.d))+(x.d.category==="RAM"?(ramTxt(x.d)?" "+esc(ramTxt(x.d)):""):G.units(x.d)>1?" ×"+G.units(x.d):"");
    const un=m.unallocated.map(x=>{const dn=G.donor(x.d.donorId);return '<li><span>'+partName(x.d)+'</span><span class="gw-dim">'+[x.free==null?"quantity unknown":x.free>1?x.free+" free":"",esc(G.donorName(dn)),esc(G.STATUS_LABEL[x.d.status])].filter(Boolean).join(" · ")+"</span></li>"});
    const links=(c.links||[]).length?'<div class="gw-links">'+c.links.map(l=>'<a href="'+attr(l.url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.label||l.url)+"</a>").join("")+"</div>":"";
    const fp=G.finishPlan(c.id),first=fp.first;
    const nextSlot=(slot,label)=>'<button type="button" class="gw-next-link" data-gw-act="next-slot" data-gw-id="'+attr(first.rigId)+'" data-gw-slot="'+attr(slot)+'">'+esc(label)+'</button>';
    const nextUp=first?'<section class="gw-card gw-next"><div class="gw-next-head">'+(G.rig(first.rigId)?'<div class="gw-next-art">'+pcArt(G.rigModel(G.rig(first.rigId)))+"</div>":"")+'<div class="gw-next-id"><span class="gw-kicker">Next up · finish this one first</span><h3>'+esc(first.name)+'</h3><p class="gw-dim">'+esc(first.action)+'</p></div><div class="gw-actions">'+(first.fillCount?'<button type="button" class="gw-btn gw-main" data-gw-act="balance-review" data-gw-id="'+attr(first.rigId)+'">Review '+first.fillCount+" from stock</button>":"")+'<button type="button" class="gw-btn gw-quiet" data-gw-rig="'+attr(first.rigId)+'" data-gw-goto="rigs">Open rig</button></div></div>'
      +'<div class="gw-next-cols">'
      +(first.missing.length?'<div><h4 class="g-missing">Missing '+first.missing.length+'</h4><ul class="gw-mini">'+first.missing.map(x=>"<li>"+nextSlot(x.slot,x.l)+(x.move?'<span class="gw-dim"> ← '+esc(x.move.label)+" ("+esc(x.move.donor)+")</span>":'<span class="gw-dim"> · needs a donation</span>')+"</li>").join("")+"</ul></div>":"")
      +(first.pending.length?'<div><h4 class="g-pending">On the way '+first.pending.length+'</h4><ul class="gw-mini">'+first.pending.map(x=>"<li>"+nextSlot(x.slot,x.l)+" "+x.items.map(i=>'<span class="gw-dim">'+esc(i.donor)+" · "+esc(G.STATUS_LABEL[i.status])+'</span> <button type="button" class="gw-next-link" data-gw-act="next-arrival" data-gw-id="'+attr(i.donationId)+'">Check arrival</button>').join(", ")+"</li>").join("")+"</ul></div>":"")
      +(first.untested.length?'<div><h4 class="g-have">To test '+first.untested.length+'</h4><ul class="gw-mini">'+first.untested.map(x=>"<li>"+nextSlot(x.slot,x.l)+"</li>").join("")+"</ul></div>":"")
      +"</div>"+(fp.rows.length>1?'<p class="gw-dim gw-next-rest">Then: '+fp.rows.slice(1).map(x=>esc(x.name)+" · "+esc(x.action)).join(" · ")+"</p>":"")+"</section>":"";
    const post=ui.post?'<div class="gw-post"><div class="gw-seg" role="group" aria-label="Language"><button type="button" class="gw-segb'+(ui.post==="en"?' gw-s-na" aria-pressed="true':'" aria-pressed="false')+'" data-gw-act="post-lang" data-gw-lang="en">English</button><button type="button" class="gw-segb'+(ui.post==="sr"?' gw-s-na" aria-pressed="true':'" aria-pressed="false')+'" data-gw-act="post-lang" data-gw-lang="sr">Srpski</button></div><textarea class="gw-summary" readonly rows="12" data-gw-post>'+esc(G.needsPost(c.id,ui.post))+'</textarea><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="copy" data-gw-copy="[data-gw-post]">Copy</button><span class="gw-dim">Only part types and counts. No names.</span></div></div>':"";
    const share=ui.share?'<div class="gw-share" data-gw-share><p>One page for your friends: every part, who gave it, which computer it goes into and what is still missing. They can search, filter and sort it, in English or Serbian. Anonymous donors stay anonymous; private notes, chase lists and dates are never in it.</p><div class="gw-actions"><button type="button" class="gw-btn gw-main" data-gw-act="share-download">Download the page</button><button type="button" class="gw-btn gw-quiet" data-gw-act="share-preview">Preview</button><button type="button" class="gw-btn gw-quiet" data-gw-act="share-close">Close</button></div><p>Or send a picture instead:</p><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="camp-image">Picture of all computers</button><button type="button" class="gw-btn gw-quiet" data-gw-act="needs-image">Picture of what we still need</button></div><p class="gw-dim">Send the file in the group chat; it opens on any phone or computer. Press Download again whenever you want to send an updated copy.</p></div>':"";
    const tools='<section class="gw-card gw-tools"><h3>Campaign</h3>'+links+share+'<div class="gw-actions"><button type="button" class="gw-btn gw-main" data-gw-act="share-open">Share with the group</button><button type="button" class="gw-btn gw-quiet" data-gw-act="campaign-edit">Edit campaign</button><label class="gw-btn gw-quiet gw-file">Import a campaign or update file<input type="file" accept=".json,application/json" data-gw-import hidden></label><button type="button" class="gw-btn gw-quiet" data-gw-act="summary">'+(ui.summary?"Hide":"Show")+' public summary</button><button type="button" class="gw-btn gw-quiet" data-gw-act="post">'+(ui.post?"Hide":"Write")+' "still needed" post</button></div>'+post
      +(ui.summary?'<p class="gw-dim">Names of anonymous donors, private notes and recipients are never in this text. Photos appear only with consent.</p><textarea class="gw-summary" readonly rows="12" data-gw-summary>'+esc(G.publicSummary(c.id))+'</textarea><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="copy-summary">Copy</button></div>':"")+"</section>";
    /* "This week": arrivals, tests and loose parts in one compact panel. No deadlines and no chasing: people bring parts when they can. */
    const CAP=6,more=(n,tab)=>n>CAP?'<li class="gw-wk-more"><button type="button" class="gw-next-link" data-gw-tab="'+tab+'">+'+(n-CAP)+" more</button></li>":"";
    const dayName=g=>g.anytime?"When they can":g.transit?"In transit":new Date(g.date+"T12:00:00").toLocaleDateString(undefined,{weekday:"short",day:"numeric"});
    const arrivals=[];days.forEach(g=>g.people.forEach(p=>arrivals.push('<li><span class="gw-wk-when">'+esc(dayName(g))+'</span><span class="gw-wk-what"><b>'+esc(p.name)+"</b> "+p.items.map(what).join(", ")+'</span><span class="gw-wk-how">'+[...new Set(p.items.map(x=>x.L.label))].map(esc).join(", ")+"</span></li>")));
    const simple=(d,extra)=>'<li><span class="gw-wk-what">'+partName(d)+'</span><span class="gw-wk-how">'+esc(extra)+"</span></li>";
    const blocks=[
      ["arrive","Arriving",nIn,arrivals,"Nothing planned to arrive.","A planned date is a plan: nothing counts as arrived until it is marked.","donations"],
      ["test","To test",m.awaitingTest.length,m.awaitingTest.map(d=>simple(d,G.donorName(G.donor(d.donorId)))),"Nothing waiting for a test.","","rigs"],
      ["loose","Not in a rig",un.length,m.unallocated.map(x=>simple(x.d,[x.free==null?"quantity unknown":x.free>1?x.free+" free":"",G.donorName(G.donor(x.d.donorId))].filter(Boolean).join(" · "))),"Every usable part is assigned.","","donations"],
      ["fault","Faulty or in repair",m.repair.length,m.repair.map(d=>simple(d,BROKEN(d)||G.REPAIR_LABEL[d.repair])),"","","donations"]];
    const live=blocks.filter(b=>b[2]),calm=blocks.filter(b=>!b[2]&&b[4]).map(b=>b[4]);
    const week='<section class="gw-card gw-week"><div class="gw-week-head"><h3>This week</h3><span class="gw-dim">'+(live.length?live.map(b=>b[2]+" "+b[1].toLowerCase()).join(" · "):"All quiet")+"</span></div>"
      +(live.length?'<div class="gw-week-grid">'+live.map(b=>'<div class="gw-wk gw-wk-'+b[0]+(b[0]==="arrive"?" gw-coming":"")+'"><h4>'+esc(b[1])+' <span class="gw-count">'+b[2]+"</span></h4>"+(b[5]?'<p class="gw-dim gw-wk-note">'+esc(b[5])+"</p>":"")+'<ul class="gw-wk-list">'+b[3].slice(0,CAP).join("")+more(b[3].length,b[6])+"</ul></div>").join("")+"</div>":"")
      +(calm.length?'<p class="gw-allclear">'+heart+esc(calm.join(" "))+"</p>":"")+"</section>";
    return (ui.campaignEdit?campaignForm(c):"")+importPanel()+updatePanel()+hero+nextUp+week
      +'<div class="gw-cols2"><section class="gw-card"><h3>Still needed <span class="gw-count">'+m.shortages.filter(s=>s.gap).length+'</span></h3><p class="gw-dim">From the planned rigs\' required parts. Optional extras never count.</p><ul class="gw-short">'+short+'</ul></section><section class="gw-card"><h3>Parts pipeline</h3><p class="gw-dim">Units, not records (RAM in GB). <b>+?</b> means at least that many: a quantity is not known yet. Bar: <span class="gw-key b-tested"></span>tested <span class="gw-key b-received"></span>here <span class="gw-key b-pledged"></span>pledged, against what the rigs need.</p>'+cov+"</section></div>"
      +tools+lifetime;
  }

  function donorOptions(cur){return G.donors().slice().sort((a,b)=>G.donorName(a).localeCompare(G.donorName(b))).map(d=>'<option value="'+attr(d.id)+'"'+(d.id===cur?" selected":"")+">"+esc(G.donorName(d))+(d.anonymous&&d.name?" ("+esc(d.name)+")":"")+"</option>").join("")}
  function suggestions(){
    const H=typeof HardwareCatalog!=="undefined"?HardwareCatalog:null;if(!H)return "";
    const dl=(id,list)=>list&&list.length?'<datalist id="'+id+'">'+list.slice(0,1500).map(x=>'<option value="'+attr([x.brand,x.model].filter(Boolean).join(" "))+'">').join("")+"</datalist>":"";
    const cat=(ui.donationDraft&&ui.donationDraft.category)||(ui.editDonation&&(G.donation(ui.editDonation)||{}).category)||"";
    return cat==="CPU"?dl("gw-dl-CPU",H.cpus):cat==="GPU"?dl("gw-dl-GPU",H.gpus):cat==="MOBO"?dl("gw-dl-MOBO",H.boards):"";
  }
  function donationForm(c){
    const p=ui.donationDraft||{},editing=ui.editDonation&&G.donation(ui.editDonation),d=Object.assign({category:"OTHER",qty:1,ramSticks:"",status:"PLEDGED",test:"NOT_TESTED",repair:"NONE",condition:"UNKNOWN",method:"UNKNOWN"},editing||{},p);
    const cat=d.category,ram=cat==="RAM";
    const isNew=d.donorId==="__new";
    return '<form class="gw-card gw-form'+(isNew?" is-newdonor":"")+'" data-gw-form="donation" data-gw-cat="'+attr(cat)+'"><h3>'+(editing?"Edit donation":"Add a donation")+'</h3><div class="gw-grid">'
      +'<label>From<select name="donorId"><option value="">Choose…</option>'+donorOptions(d.donorId)+'<option value="__new"'+(isNew?" selected":"")+'>New person…</option></select></label>'
      +'<label class="gw-newdonor">New person\'s name<input name="newDonor" maxlength="120" placeholder="Name" value="'+attr(d.newDonor||"")+'"></label>'
      +'<label>Helped by<select name="helperId"><option value="">Nobody</option>'+donorOptions((d.helperIds||[])[0])+"</select></label>"
      +'<label>Part<select name="category" data-gw-category>'+opt(G.CATEGORIES,cat)+"</select></label>"
      +'<label>Maker<input name="manufacturer" maxlength="80" value="'+attr(d.manufacturer)+'"></label>'
      +'<label class="gw-span2">Model<input name="model" maxlength="160" value="'+attr(d.model)+'" list="gw-dl-'+attr(cat)+'" placeholder="Any text, unknown is fine"></label>'
      +'<label class="gw-span2">Details<input name="specs" maxlength="400" value="'+attr(d.specs)+'" placeholder="Capacity, wattage, socket…"></label>'
      +(ram?'<label>Sticks<input type="number" min="1" name="ramSticks" value="'+attr(d.ramSticks||"")+'" placeholder="Unknown"></label><label>GB per stick<input type="number" min="1" step="any" name="ramStickGb" value="'+attr(d.ramStickGb||"")+'"></label><label>Total GB<input type="number" min="1" step="any" name="ramTotalGb" value="'+attr(d.ramTotalGb||"")+'"></label><label>Type<input name="ramType" maxlength="12" value="'+attr(d.ramType)+'" placeholder="DDR4"></label>'
        :'<label>Quantity<input type="number" min="1" name="qty" value="'+attr(d.qty||"")+'" placeholder="Unknown"></label>')
      +'<label>Quantity note<input name="qtyNote" maxlength="120" value="'+attr(d.qtyNote)+'" placeholder="e.g. several"></label>'
      +'<label>Condition<select name="condition">'+opt(G.CONDITIONS,d.condition)+'</select></label><label class="gw-span2">Condition note<input name="conditionNote" maxlength="300" value="'+attr(d.conditionNote)+'"></label>'
      +'<label>Status<select name="status">'+opt(G.STATUSES,d.status)+'</select></label><label>Test<select name="test">'+opt(G.TESTS,d.test)+'</select></label><label>Repair<select name="repair">'+opt(G.REPAIRS,d.repair)+"</select></label>"
      +'<label>How it gets here<select name="method">'+opt(G.METHODS,d.method)+'</select></label><label>Planned dispatch or drop-off<input type="date" name="dispatchDate" value="'+attr(d.dispatchDate)+'"></label><label>Planned collection<input type="date" name="collectionDate" value="'+attr(d.collectionDate)+'"></label><label>Dispatched on<input type="date" name="dispatchedDate" value="'+attr(d.dispatchedDate)+'" title="Only when it has actually been sent"></label><label>Received on<input type="date" name="receivedDate" value="'+attr(d.receivedDate)+'"></label>'
      +'<label class="gw-wide">Notes<textarea name="notes" rows="2" maxlength="2000">'+esc(d.notes)+"</textarea></label>"
      +(ui.dup?'<label class="gw-tick gw-wide gw-dupok"><input type="checkbox" name="allowDuplicate"> Yes, this is a separate donation from the same person</label>':"")+"</div>"
      +'<div class="gw-actions"><button type="submit" class="gw-btn gw-main">'+(editing?"Save":"Add donation")+'</button><button type="button" class="gw-btn gw-quiet" data-gw-act="donation-cancel">Cancel</button></div>'+suggestions()+"</form>";
  }
  const OPEN=new Set(["PLEDGED","ARRANGED","IN_TRANSIT","RECEIVED"]);
  function deptStats(every,shown){
    const S=G.qtyStats(every),U=S.unknown,n=(v,k,ram)=>esc(v)+(ram?"GB":"")+(U[k]?'<span class="gw-q" title="At least: a quantity is not known yet">+?</span>':"");
    const units=S.ram?n(S.units,"units",true)+(S.sticks?" in "+S.sticks+" stick"+(S.sticks>1?"s":""):"")+(S.layoutUnknown?" · "+S.layoutUnknown+" with unknown sticks":""):n(S.units,"units")+" unit"+(S.units===1&&!U.units?"":"s");
    const parts=[[S.received,"received","here","g-have"],[S.pending,"pending","on the way","g-pending"],[S.tested,"tested","tested OK","g-have"],[S.allocated,"allocated","assigned",""],[S.free,"free","free",""],[S.possible,"possible","possible","gw-dim"],[S.deferred,"deferred","deferred","gw-dim"],[S.partial,"partial","with a fault","g-pending"],[S.faulty,"faulty","faulty or in repair","g-missing"]]
      .filter(x=>x[0]>0||U[x[1]]).map(x=>'<span class="'+x[3]+'">'+n(x[0],x[1],S.ram)+" "+x[2]+"</span>");
    return '<span class="gw-deptstats"><span class="gw-deptq" title="Records are donation entries. Units are physical parts.">'+S.records+" record"+(S.records===1?"":"s")+" · <b>"+units+"</b></span>"+parts.join("")+(shown<every.length?'<span class="gw-dim">'+shown+" shown</span>":"")+"</span>";
  }
/* Search ignores case and Serbian letters: "sasa" finds "Saša", "djordje" finds "Đorđe". */
  const fold=s=>String(s||"").toLowerCase().replace(/đ/g,"dj").normalize("NFD").replace(/[̀-ͯ]/g,"");
  /* The owner's calendar day, not UTC: after midnight in Serbia UTC is still yesterday. */
  const localToday=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  function donationHistory(c){
    const items=G.campaignDonations(c.id).concat(c.removedParts||[]);
    const value=(k,x)=>k==="allocations"?(x||[]).map(a=>(G.rig(a.rigId)?.name||"Former rig")+" ×"+a.qty).join(", ")||"free":
      k==="donorId"||k==="helperIds"?[].concat(x||[]).map(id=>G.donorName(G.donor(id))).join(", "):String(x??"—").toLowerCase().replace(/_/g," ");
    const entries=items.flatMap(d=>(d.history||[]).map(h=>({h,d}))).sort((a,b)=>b.h.at.localeCompare(a.h.at));
    if(!entries.length)return "";
    return '<details class="gw-card gw-log"><summary>Donation history · '+entries.length+'</summary><ol>'+entries.map(({h,d})=>{
      const details=h.changes.map(change=>{
        const k=change.k,name=k.replace(/[A-Z]/g,a=>" "+a.toLowerCase()).replace(/Id(s)?$/,"");
        if(!("to" in change))return name;
        return name+" "+(change.from==null?"":value(k,change.from)+" → ")+value(k,change.to);
      });
      return '<li><time>'+esc(new Date(h.at).toLocaleString())+'</time><b>'+esc(h.kind+" · "+(d.model||G.CAT_LABEL[d.category]))+'</b><span>'+esc(details.join(" · "))+'</span></li>';
    }).join("")+"</ol></details>";
  }
  function donationsView(c){
    const f=ui.filter,all=G.campaignDonations(c.id),q=fold(f.q.trim()),searching=!!q||!!f.cat;
    const needsName=d=>{const r=rateDonation(d);return !!r&&r.score==null&&d.status!=="DECLINED"},unnamed=all.filter(needsName).length;
    const list=all.filter(d=>(!f.unnamed||needsName(d))&&(f.status==="ALL"||(f.status==="OPEN"?OPEN.has(d.status):d.status===f.status))&&(!f.cat||d.category===f.cat)&&(!q||fold(G.label(d)+" "+d.specs+" "+d.notes+" "+G.donorName(G.donor(d.donorId))+" "+(d.helperIds||[]).map(h=>G.donorName(G.donor(h))).join(" ")).includes(q)))
      .sort((a,b)=>G.CATEGORIES.findIndex(x=>x[0]===a.category)-G.CATEGORIES.findIndex(x=>x[0]===b.category)||G.label(a).localeCompare(G.label(b)));
    const stN=k=>k==="ALL"?all.length:k==="OPEN"?all.filter(d=>OPEN.has(d.status)).length:all.filter(d=>d.status===k).length;
    const MAIN=["OPEN","ALL","POTENTIAL","RECEIVED"],stL=k=>k==="OPEN"?"Confirmed":k==="ALL"?"All":G.STATUS_LABEL[k]==="Potential"?"Possible":G.STATUS_LABEL[k];
    const rest=G.STATUSES.map(x=>x[0]).filter(k=>!MAIN.includes(k));
    const chips=MAIN.map(k=>'<button type="button" class="gw-fchip'+(f.status===k?" is-on":"")+'" data-gw-fstatus="'+k+'">'+esc(stL(k))+" <span>"+stN(k)+"</span></button>").join("")
      +'<select class="gw-fmore'+(rest.includes(f.status)?" is-on":"")+'" data-gw-fstatus-more aria-label="More statuses"><option value="">More…</option>'+rest.map(k=>'<option value="'+k+'"'+(f.status===k?" selected":"")+">"+esc(G.STATUS_LABEL[k])+" ("+stN(k)+")</option>").join("")+"</select>";
    const rigName=id=>{const r=G.rig(id);return r?r.name:"?"};
    const catCount=k=>all.filter(d=>d.category===k&&(f.status==="ALL"||(f.status==="OPEN"?OPEN.has(d.status):d.status===f.status))).length;
    const catChips='<div class="gw-catchips" role="group" aria-label="Part type"><button type="button" class="gw-fchip'+(!f.cat?" is-on":"")+'" data-gw-fcatchip="">All parts</button>'+(unnamed||f.unnamed?'<button type="button" class="gw-fchip gw-unnamed'+(f.unnamed?" is-on":"")+'" data-gw-act="filter-unnamed" aria-pressed="'+!!f.unnamed+'" title="Parts with no rating because the exact model is missing or not in the catalogue">Needs exact model <span>'+unnamed+"</span></button>":"")+G.CATEGORIES.filter(([k])=>all.some(d=>d.category===k)).map(([k,l])=>'<button type="button" class="gw-fchip'+(f.cat===k?" is-on":"")+'" data-gw-fcatchip="'+k+'">'+ICO(k,14)+esc(l)+" <span>"+catCount(k)+"</span></button>").join("")+"</div>";
    const byPerson=ui.groupBy==="person";
    const rowOf=d=>{
      const dn=G.donor(d.donorId),helpers=(d.helperIds||[]).map(h=>G.donorName(G.donor(h))),u=G.units(d),rec=G.received(d);
      const assigned=(d.allocations||[]).map(a=>{const r=G.rig(a.rigId);return esc(rigName(a.rigId))+(a.qty>1?" ×"+a.qty:"")+(byPerson&&r?'<div class="gw-dim">'+esc(G.RIG_STATUS_LABEL[r.status]||"")+"</div>":"")}).join(byPerson?"":", ");
      const qty=d.category==="RAM"?(d.ramSticks?d.ramSticks+" stick"+(d.ramSticks>1?"s":"")+(d.ramStickGb?" × "+d.ramStickGb+"GB":""):"Sticks unknown"+(d.ramTotalGb?" · "+d.ramTotalGb+"GB":"")):u==null?"Unknown"+(d.qtyNote?" · "+d.qtyNote:""):String(u)+(d.qtyNote?" · "+d.qtyNote:"");
      const partial=d.status!=="RECEIVED"&&rec>0?'<div class="gw-dim">'+rec+(u?" of "+u:"")+" here</div>":"";
      const inline=ui.receiveId===d.id?'<form class="gw-inline" data-gw-form="receive" data-gw-id="'+attr(d.id)+'"><label>How many arrived<input type="number" min="1" name="qty" value="'+attr(u==null?1:Math.max(1,u-rec))+'"></label><label>On<input type="date" name="date" value="'+attr(localToday())+'"></label><button type="submit" class="gw-btn gw-main">Mark received</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></form>'
        :ui.splitId===d.id?'<form class="gw-inline" data-gw-form="split" data-gw-id="'+attr(d.id)+'"><label>Split off how many<input type="number" min="1" name="qty" value="1"></label><span class="gw-dim">Use this when units of one donation differ, e.g. one fan failed its test.</span><button type="submit" class="gw-btn gw-main">Split</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></form>'
        :ui.deleteId===d.id?'<div class="gw-inline"><span>Delete this donation record?</span><button type="button" class="gw-btn gw-danger" data-gw-act="donation-delete-confirm" data-gw-id="'+attr(d.id)+'">Delete</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></div>':"";
      const cond=d.conditionNote||(!["UNKNOWN","PARTIAL","FAULTY"].includes(d.condition)?G.CONDITION_LABEL[d.condition]:"");
      return '<tr data-gw-donation="'+attr(d.id)+'"><td>'+partName(d)+" "+tierPillFor(d)+(d.specs?'<div class="gw-dim">'+esc(d.specs)+"</div>":"")+(flags(d)?'<div class="gw-flags">'+flags(d)+"</div>":"")+(cond?'<div class="gw-dim">'+esc(cond)+"</div>":"")+"</td>"
        +"<td>"+esc(qty)+partial+"</td>"
        +"<td>"+(byPerson?'<span class="gw-dim">'+esc(G.CAT_LABEL[d.category]||d.category)+"</span>":esc(G.donorName(dn)))+(helpers.length?'<div class="gw-dim">with '+esc(helpers.join(", "))+"</div>":"")+"</td>"
        +'<td><span class="gw-chip gw-'+statusTone[d.status]+'">'+esc(G.STATUS_LABEL[d.status])+"</span>"+logLine(d)+"</td>"
        +"<td>"+(rec===0&&d.test==="NOT_TESTED"?'<span class="gw-dim" title="Tested once it arrives">—</span>':'<span class="gw-chip gw-'+testTone[d.test]+'">'+esc(G.TEST_LABEL[d.test])+"</span>")+(d.repair!=="NONE"?'<div class="gw-dim">'+esc(G.REPAIR_LABEL[d.repair])+"</div>":"")+"</td>"
        +"<td>"+(assigned||'<span class="gw-dim">—</span>')+"</td>"
        +'<td class="gw-rowact">'+(d.status!=="RECEIVED"&&d.status!=="DECLINED"?'<button type="button" class="gw-link" data-gw-act="receive" data-gw-id="'+attr(d.id)+'">Check arrival</button>':"")+'<details class="gw-rowmore"><summary>More</summary><div><button type="button" class="gw-link" data-gw-act="donation-edit" data-gw-id="'+attr(d.id)+'">Edit</button>'+(u>1?'<button type="button" class="gw-link" data-gw-act="split" data-gw-id="'+attr(d.id)+'">Split</button>':"")+'<button type="button" class="gw-link gw-link-bad" data-gw-act="donation-delete" data-gw-id="'+attr(d.id)+'">Delete</button></div></details></td></tr>'
        +(inline?'<tr class="gw-inline-row"><td colspan="7">'+inline+"</td></tr>":"");
    };
    /* By person: one group per giver, A to Z, saying how many of their parts are in a rig and which rigs. */
    const personGroups=()=>{const ids=[...new Set(list.map(d=>d.donorId))].map(id=>({id,name:G.donorName(G.donor(id))||"Unknown"})).sort((a,b)=>a.name.localeCompare(b.name));
      return ids.map((p,i)=>{const items=list.filter(d=>d.donorId===p.id),k="p:"+p.id,open=searching||!ui.collapsed.has(k);
        const used=items.filter(d=>(d.allocations||[]).length),rigsUsed=[...new Set(used.flatMap(d=>d.allocations.map(a=>rigName(a.rigId))))];
        const sum='<span class="gw-deptstats"><span class="gw-deptq">'+items.length+" part"+(items.length===1?"":"s")+"</span>"+(used.length?'<span class="g-have">'+used.length+" in "+(rigsUsed.length===1?"":rigsUsed.length+" rigs: ")+esc(rigsUsed.join(", "))+"</span>":'<span class="gw-dim">nothing in a rig yet</span>')+"</span>";
        return {k,html:'<tbody class="gw-catgroup gw-persongroup'+(open?"":" is-closed")+'" data-gw-person="'+attr(p.id)+'">'+(i?'<tr class="gw-personsep" aria-hidden="true"><td colspan="7"></td></tr>':"")+'<tr class="gw-cathead"><th colspan="7"><button type="button" class="gw-depttoggle" data-gw-dept="'+attr(k)+'" aria-expanded="'+open+'"'+(searching?' disabled title="Search and part filters always show every match"':"")+'><span class="gw-caret" aria-hidden="true"></span><span class="gw-avatar" aria-hidden="true">'+esc(p.name.split(" ").filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase())+'</span><span class="gw-catname">'+esc(p.name)+"</span></button>"+sum+"</th></tr>"+(open?items.map(rowOf).join(""):"")+"</tbody>"}})};
    const shownCats=G.CATEGORIES.filter(([k])=>list.some(d=>d.category===k));
    const people=byPerson?personGroups():null;
    ui.groupKeys=byPerson?people.map(x=>x.k):shownCats.map(([k])=>k);
    const rows=byPerson?people.map(x=>x.html).join(""):shownCats.map(([k,l])=>{const items=list.filter(d=>d.category===k),open=searching||!ui.collapsed.has(k);
      return '<tbody class="gw-catgroup'+(open?"":" is-closed")+'" data-gw-cat="'+k+'"><tr class="gw-cathead"><th colspan="7"><button type="button" class="gw-depttoggle" data-gw-dept="'+k+'" aria-expanded="'+open+'"'+(searching?' disabled title="Search and part filters always show every match"':"")+'><span class="gw-caret" aria-hidden="true"></span><span class="gw-comp-ico">'+ICO(k,16)+'</span><span class="gw-catname">'+esc(l)+"</span></button>"+deptStats(all.filter(d=>d.category===k),items.length)+"</th></tr>"+(open?items.map(rowOf).join(""):"")+"</tbody>"}).join("");
    const closedN=ui.groupKeys.filter(k=>ui.collapsed.has(k)).length,groupN=ui.groupKeys.length,unit=byPerson?"people":"departments";
    const groupSwitch='<span class="gw-groupby" role="group" aria-label="Group donations"><button type="button" class="gw-fchip'+(byPerson?"":" is-on")+'" data-gw-act="group-part" aria-pressed="'+!byPerson+'">By part</button><button type="button" class="gw-fchip'+(byPerson?" is-on":"")+'" data-gw-act="group-person" aria-pressed="'+byPerson+'">By person</button></span>';
    const deptBar='<div class="gw-deptbar">'+groupSwitch+'<span class="gw-dim">'+(searching?"Search and part filters show every matching group open.":closedN?closedN+" of "+groupN+" "+unit+" collapsed":"")+'</span><button type="button" class="gw-link" data-gw-act="dept-expand"'+(searching||!closedN?" disabled":"")+'>Expand all</button><button type="button" class="gw-link" data-gw-act="dept-collapse"'+(searching||closedN===groupN?" disabled":"")+">Collapse all</button></div>";
    const groups=G.outstandingByDonor(c.id),drop=ui.dropoff?dropoffForm(groups):"";
    return (ui.form==="donation"?donationForm(c):"")+drop
      +'<div class="gw-bar"><button type="button" class="gw-btn gw-main" data-gw-act="donation-new">Add a donation</button><button type="button" class="gw-btn gw-quiet" data-gw-act="dropoff">Receive a drop-off</button><div class="gw-fchips">'+chips+'</div><input type="search" data-gw-fq placeholder="Search" value="'+attr(f.q)+'" aria-label="Search donations"></div>'+catChips+deptBar
      +'<div class="gw-card gw-flush"><table class="gw-table gw-don"><colgroup><col class="c-part"><col class="c-qty"><col class="c-from"><col class="c-status"><col class="c-test"><col class="c-rig"><col class="c-act"></colgroup><thead><tr><th>Part</th><th>Qty</th><th>'+(byPerson?"Type":"From")+'</th><th>Status</th><th>Test</th><th>Rig</th><th></th></tr></thead>'+(rows||'<tbody><tr><td colspan="7" class="gw-dim">No donations match.</td></tr></tbody>')+"</table></div>"+donationHistory(c);
  }
  /* One drop-off from one person: tick what arrived, correct quantity, model and condition, and confirm once. Arrivals go to the test bench, never straight to tested. */
  function dropoffForm(groups){
    const g=groups.find(x=>x.donorId===ui.dropoff.donorId)||groups[0];
    if(!g)return '<section class="gw-card gw-form"><h3>Receive a drop-off</h3><p class="gw-dim">Nobody has anything outstanding right now.</p><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="dropoff-cancel">Close</button></div></section>';
    const item=d=>{const u=G.units(d),have=d.receivedQty||0,ram=d.category==="RAM",left=u==null?"":Math.max(1,u-have),L=G.logistics(d);
      const chosen=ui.dropoff.donationId===d.id;
      return '<div class="gw-dropitem'+(chosen?' is-on':'')+'" data-gw-drop-item="'+attr(d.id)+'"><label class="gw-dropon"><input type="checkbox" data-gw-drop-on aria-label="'+attr(G.label(d)+" arrived")+'"'+(chosen?' checked':'')+'></label>'
        +'<div class="gw-dropname"><span class="gw-comp-ico">'+ICO(d.category,14)+'</span><span><b>'+esc(G.label(d))+"</b>"+(ram&&ramTxt(d)?' <span class="gw-dim">'+esc(ramTxt(d))+"</span>":"")+'<span class="gw-dim gw-dropmeta">'+esc(G.CAT_LABEL[d.category])+" · "+esc(G.STATUS_LABEL[d.status])+(L&&L.label&&!L.done?" · "+esc(L.label)+(L.date?" "+esc(fmtDate(L.date)):""):"")+(u!=null?" · expected "+(u-have)+(have?" more":""):" · quantity unknown")+"</span></span></div>"
        +'<label class="gw-dropf">'+(ram?"Sticks arrived":"Arrived")+'<input type="number" min="1" name="qty" value="'+attr(left)+'" placeholder="'+(u==null?"Count":"")+'"></label>'
        +(ram&&!d.ramStickGb?'<label class="gw-dropf">GB per stick<input type="number" min="1" step="any" name="ramStickGb" placeholder="?"></label>':'<span class="gw-dropf"></span>')
        +'<label class="gw-dropf">Maker<input name="manufacturer" maxlength="80" value="'+attr(d.manufacturer)+'"></label>'
        +'<label class="gw-dropf">Model<input name="model" maxlength="160" value="'+attr(d.model)+'"></label>'
        +'<label class="gw-dropf">Condition<select name="condition">'+opt(G.CONDITIONS,d.condition)+"</select></label>"
        +'<label class="gw-dropf">Condition note<input name="conditionNote" maxlength="300" value="'+attr(d.conditionNote)+'"></label>'
        +'<label class="gw-dropf gw-tick"><input type="checkbox" name="awaitTest" checked> To the test bench</label></div>'};
    return '<form class="gw-card gw-form gw-drop" data-gw-form="dropoff"><h3>Receive a drop-off</h3><p class="gw-dim">Tick what arrived and check each line. Quantities can be partial; an unknown quantity becomes what actually arrived. Arrivals are marked "testing pending", never as tested.</p>'
      +'<div class="gw-grid"><label>From<select name="donorId" data-gw-dropdonor>'+groups.map(x=>'<option value="'+attr(x.donorId)+'"'+(x===g?" selected":"")+">"+esc(x.name)+" ("+x.items.length+")</option>").join("")+'</select></label><label>Arrived on<input type="date" name="date" value="'+attr(localToday())+'"></label></div>'
      +'<div class="gw-dropitems">'+g.items.map(item).join("")+"</div>"
      +'<div class="gw-actions"><button type="submit" class="gw-btn gw-main">Confirm drop-off</button><button type="button" class="gw-btn gw-quiet" data-gw-act="dropoff-all">Tick everything</button><button type="button" class="gw-btn gw-quiet" data-gw-act="dropoff-cancel">Cancel</button></div></form>';
  }
  const rigFacts=m=>{const req=m.required.length,paper=m.required.filter(s=>s.satisfied).length,here=m.required.filter(s=>s.satisfied&&(s.stage==="received"||s.stage==="tested")).length,tested=m.required.filter(s=>s.satisfied&&s.stage==="tested").length,waiting=m.allocs.filter(x=>x.st.stage==="received").length;return {req,paper,here,tested,waiting}};
  function rigCard(m,sel){
    const r=m.rig,F=rigFacts(m),miss=m.missing.map(s=>s.l);
    return '<button type="button" class="gw-rigcard'+(sel?" is-on":"")+(r.status==="DELIVERED"?" is-done":"")+'" data-gw-rig="'+attr(r.id)+'"><span class="gw-rigcard-top"><span class="gw-rigname">'+esc(r.name)+'</span><span class="gw-rigcount">'+(r.status==="DELIVERED"?heart:"")+'</span></span>'+rigBadge(m)+'<span class="gw-tile-stage">'+esc(G.RIG_STATUS_LABEL[r.status])+"</span>"+track(r.status)
      +pcArt(m,"is-mini")+(r.status==="DELIVERED"?"":'<span class="gw-rigfacts" aria-label="On paper '+F.paper+' of '+F.req+', here '+F.here+' of '+F.req+', tested '+F.tested+' of '+F.req+', delivery '+(m.canDeliver?'ready':'blocked')+'"><span>On paper <b>'+F.paper+"/"+F.req+"</b></span><span>Here <b>"+F.here+"/"+F.req+"</b></span><span>Tested <b>"+F.tested+"/"+F.req+"</b></span><span>Delivery <b>"+(m.canDeliver?"Ready":"Blocked")+"</b></span></span>"+(miss.length?'<span class="gw-dim gw-miss" title="'+attr("Missing: "+miss.join(", "))+'">Missing '+esc(miss.slice(0,3).join(", "))+(miss.length>3?" +"+(miss.length-3)+" more":"")+"</span>":'<span class="gw-dim">Complete on paper</span>'))+'<span class="gw-next-rig">'+esc(r.status==="DELIVERED"?followLabel(r):m.canDeliver?"Ready for handover":m.missing.length?[r.service?.place,r.service?.owner].filter(Boolean).join(" · "):m.next)+'</span></button>';
  }
  function checklist(m,list){
    const items=list==="assembly"?m.asmItems:m.testItems,locked=m.rig.status==="DELIVERED";
    return '<ol class="gw-check">'+items.map(x=>'<li><span>'+esc(x.l)+'</span><span class="gw-seg" role="group" aria-label="'+attr(x.l)+'">'+[["PASS","Pass"],["FAIL","Fail"],["NA","N/A"]].map(([k,l])=>'<button type="button" class="gw-segb gw-s-'+k.toLowerCase()+'"'+(locked||k==="NA"&&x.required?" disabled":"")+' data-gw-check="'+list+'" data-gw-key="'+x.k+'" data-gw-state="'+k+'" aria-pressed="'+(x.s===k)+'">'+l+"</button>").join("")+"</span></li>").join("")+"</ol>";
  }
  function followLabel(r){
    const f=r.service?.follow,day=G.followUpDay(r);
    if(f?.working)return "Working · "+fmtDate(f.date);
    if(f?.issue)return "Open issue · "+fmtDate(f.date);
    return day?(day<localToday()?"Follow-up overdue · ":"Follow up · ")+fmtDate(day):"Follow up";
  }
  function servicePanel(m){
    const r=m.rig,s=r.service||{},b=s.bench||{},f=s.follow||{},locked=r.status==="DELIVERED";
    const field=(src,k,l,type="text",limits="")=>'<label>'+l+'<input type="'+type+'" name="'+k+'" value="'+attr(src[k]??"")+'" '+limits+'></label>';
    const tick=(k,l,on)=>'<label class="gw-tick"><input type="checkbox" name="'+k+'"'+(on?" checked":"")+"> "+esc(l)+"</label>";
    const note=(src,k,l)=>'<label>'+l+'<textarea name="'+k+'" maxlength="600" rows="2">'+esc(src[k]||"")+"</textarea></label>";
    const form=(group,heading,body)=>'<details><summary>'+esc(heading)+'</summary><form class="gw-form" data-gw-form="service" data-gw-group="'+group+'" data-gw-id="'+attr(r.id)+'"><div class="gw-fields">'+body+'</div><div class="gw-actions"><button class="gw-btn gw-main" type="submit">Save</button><span role="status"></span></div></form></details>';
    const follow=locked?form("follow",followLabel(r),
      field({date:localToday()},"date","Contact date","date",'required min="'+attr(r.deliveredAt)+'" max="'+localToday()+'"')
      +tick("contact","Recipient contacted",f.contact)+tick("working","Confirmed working",f.working)
      +note(f,"issue","Issue")+note(f,"repair","Repair")+note(f,"replacement","Replacement")):"";
    const logistics=locked?"":form("logistics","Logistics"+(s.planned?" · "+fmtDate(s.planned):""),
      field(s,"place","Current location","text",'maxlength="120"')+field(s,"owner","Responsible person","text",'maxlength="120"')
      +'<label>Delivery method<select name="method">'+opt([["","Undecided"],["Pickup","Pickup"],["Drop-off","Drop-off"],["Courier","Courier"]],s.method)+'</select></label>'
      +field(s,"planned","Planned handover","date")+field(s,"transport","Transport / tracking","text",'maxlength="160"')
      +field(s,"sent","Dispatched","date",'max="'+localToday()+'"')+tick("confirmed","Recipient confirmed",s.confirmed)+tick("wifi","Wi-Fi adapter needed",s.wifi));
    const bench=locked?"":form("bench","Bench notes"+(s.bench?" · recorded":""),
      field(b,"cpu","Peak CPU °C","number",'min="0" max="150" step="any"')+field(b,"gpu","Peak GPU °C","number",'min="0" max="150" step="any"')
      +field(b,"smart","SMART health %","number",'min="0" max="100" step="any"')+field(b,"minutes","Test minutes","number",'min="1" max="100000"')
      +field(b,"memory","Memory test result")+field(b,"os","Operating system")+field(b,"drivers","Drivers")
      +note(b,"defects","Defects found")+note(b,"fix","Corrective work"));
    const pack=locked?"":form("pack","Packing · "+(m.packing.length-m.unpacked.length)+"/"+m.packing.length,m.packing.map(x=>tick(x.k,x.l,x.done)).join(""));
    const events=G.rigHistory(r);
    const titles={cpu:"CPU °C",gpu:"GPU °C",smart:"SMART %",minutes:"Minutes",memory:"RAM",os:"OS",drivers:"Drivers",defects:"Defects",fix:"Work",issue:"Issue",repair:"Repair",replacement:"Replacement",date:"Date",contact:"Contacted",working:"Working"};
    const notes=e=>Object.entries(e.bench||e.follow||{}).filter(([,v])=>v!==""&&v!==false).map(([k,v])=>esc(titles[k]||k)+" "+(v===true?"✓":esc(v))).join(" · ");
    const history='<details><summary>Service history · '+events.length+'</summary><ol>'+events.map(e=>'<li><time>'+esc(new Date(e.at).toLocaleString())+'</time><span>'+esc(e.text)+(e.bench||e.follow?'<small>'+notes(e)+'</small>':"")+'</span></li>').join("")+'</ol></details>';
    const facts=[s.place,s.owner,s.method,s.transport,s.sent?"Sent "+fmtDate(s.sent):"",s.confirmed?"Recipient confirmed":""].filter(Boolean);
    return '<section class="gw-card gw-service"><div class="gw-kicker">Private rig record</div>'+
      (locked?"":"<strong>"+esc(m.next)+"</strong>")+(facts.length?'<p class="gw-dim">'+esc(facts.join(" · "))+"</p>":"")
      +'<div class="gw-tools">'+follow+logistics+bench+pack+history+"</div></section>";
  }
  function rigDetail(m){
    const r=m.rig,locked=r.status==="DELIVERED";
    if(locked)return deliveredCard(r,true);
    const slotState=s=>{if(s.mode==="OFF")return "off";const st=s.items.map(x=>x.st.stage);
      if(s.mode==="REQUIRED"){if(!s.satisfied)return "missing";return st.includes("pledged")||s.stage==="pledged"?"pending":"have"}
      if(!s.items.length)return "optional";return st.includes("pledged")?"pending":st.includes("blocked")?"missing":"have"};
    const STATE_PILL={have:["Have it","have"],pending:["Pending","pending"],missing:["Missing","missing"],optional:["Optional","optional"],off:["Not needed","optional"]};
    const slotRow=s=>{
      const state=slotState(s),testedAll=s.items.length&&s.items.every(x=>x.st.stage==="tested");
      const rank=d=>(d.status==="RECEIVED"?(G.functional(d)?4:3):d.status==="IN_TRANSIT"?2:d.status==="ARRANGED"?1.5:1);
      const cands=G.candidatesFor(r.id,s.k).filter(x=>s.multi||!s.items.some(y=>y.d.id===x.d.id)).sort((x,y)=>rank(y.d)-rank(x.d)),can=s.multi||!s.items.length||(s.k==="RAM"&&!s.satisfied);
      const sub=state==="have"?(testedAll?"Tested ✓":"Here, not tested"):state==="pending"?esc(Array.from(new Set(s.items.filter(x=>x.st.stage==="pledged").map(x=>G.STATUS_LABEL[x.d.status]))).join(", ")||"On its way"):state==="missing"?(s.items.length?"Not enough yet":can&&cands.length?"Free part ready to assign":"Nobody has it yet"):"";
      const items=s.items.map(x=>{
        const dn=G.donor(x.d.donorId),tone=x.st.stage==="tested"||x.st.stage==="received"?"have":x.st.stage==="pledged"?"pending":"missing";
        const here=G.hereQty(x.d,x.a)===x.a.qty,untested=here&&(x.d.test==="NOT_TESTED"||x.d.test==="PENDING"),incoming=!here&&["PLEDGED","ARRANGED","IN_TRANSIT"].includes(x.d.status),editing=ui.editAlloc===x.a.id;
        const quick=(untested?'<span class="gw-testbtns" role="group" aria-label="Test result for '+attr(G.label(x.d))+'"><button type="button" class="gw-tb is-pass" data-gw-act="test" data-gw-result="PASSED" data-gw-id="'+attr(x.d.id)+'">Pass</button><button type="button" class="gw-tb is-fail" data-gw-act="test" data-gw-result="FAILED" data-gw-id="'+attr(x.d.id)+'">Fail</button></span>':"")
          +(incoming?'<button type="button" class="gw-btn gw-quiet gw-arrived" data-gw-act="arrived" data-gw-id="'+attr(x.d.id)+'">Arrived</button>':"")
          +'<button type="button" class="gw-btn gw-quiet gw-change'+(editing?" is-on":"")+'" data-gw-act="part-edit" data-gw-alloc="'+attr(x.a.id)+'" aria-expanded="'+editing+'">Change</button>';
        const seg=(label,opts)=>'<div class="gw-pe-row"><span class="gw-pe-k">'+label+'</span><span class="gw-seg" role="group" aria-label="'+attr(label)+'">'+opts.map(o=>'<button type="button" class="gw-segb'+(o.on?" gw-s-"+(o.tone||"na"):"")+'" aria-pressed="'+(!!o.on)+'"'+(o.disabled?" disabled":"")+' data-gw-act="'+o.act+'" data-gw-id="'+attr(x.d.id)+'"'+(o.result?' data-gw-result="'+o.result+'"':"")+">"+o.l+"</button>").join("")+"</span>"+(o=>o?'<span class="gw-dim">'+o+"</span>":"")(opts.note)+"</div>";
        const swaps=G.candidatesFor(r.id,s.k).filter(c=>c.d.id!==x.d.id).sort((p,q)=>rank(q.d)-rank(p.d));
        const editor=editing?'<div class="gw-partedit" data-gw-partedit="'+attr(x.a.id)+'">'
          +(here?seg("Test result",[{l:"Not tested",act:"test",result:"NOT_TESTED",on:x.d.test==="NOT_TESTED"||x.d.test==="PENDING"},{l:"Works",act:"test",result:"PASSED",on:x.d.test==="PASSED",tone:"pass"},{l:"Failed",act:"test",result:"FAILED",on:x.d.test==="FAILED",tone:"fail"}])
            :'<div class="gw-pe-row"><span class="gw-pe-k">Test result</span><span class="gw-dim">Test it once it arrives.</span></div>')
          +(x.d.status==="DECLINED"?"":seg("Arrival",[{l:"On its way",act:"not-arrived",on:!here},{l:"Here",act:"arrived",on:here,tone:"pass"}]))
          +'<div class="gw-pe-row"><span class="gw-pe-k">Swap for</span>'+(swaps.length?'<span class="gw-assign"><select data-gw-swap="'+attr(x.a.id)+'" aria-label="Swap '+attr(G.label(x.d))+' for">'+swaps.map(c=>'<option value="'+attr(c.d.id)+'">'+esc(G.label(c.d))+(ramTxt(c.d)?" "+esc(ramTxt(c.d)):"")+" · "+esc(G.donorName(G.donor(c.d.donorId)))+" · "+esc(G.STATUS_LABEL[c.d.status])+(c.d.status==="RECEIVED"?" · "+esc(G.TEST_LABEL[c.d.test]):"")+(()=>{const q=rateDonation(c.d);return q&&q.score!=null?" · "+(q.tier||"")+" "+q.score:""})()+"</option>").join("")+"</select>"
            +(s.multi||s.k==="RAM"?'<input type="number" min="1" value="'+x.a.qty+'" data-gw-swapqty="'+attr(x.a.id)+'" aria-label="How many">':"")+'<button type="button" class="gw-btn gw-quiet" data-gw-act="swap" data-gw-id="'+attr(x.d.id)+'" data-gw-alloc="'+attr(x.a.id)+'">Swap</button></span>':'<span class="gw-dim">No other free '+esc(/^[A-Z0-9 ]+$/.test(s.l)?s.l:s.l.toLowerCase())+" in this campaign.</span>")+"</div>"
          +'<div class="gw-pe-row gw-pe-end"><button type="button" class="gw-btn gw-danger" data-gw-act="release" data-gw-id="'+attr(x.d.id)+'" data-gw-alloc="'+attr(x.a.id)+'">Remove from rig</button><span class="gw-dim">The part goes back to the free pool.</span><button type="button" class="gw-link" data-gw-act="part-edit" data-gw-alloc="'+attr(x.a.id)+'">Done</button></div></div>':"";
        return '<div class="gw-assigned t-'+tone+(editing?" is-editing":"")+'" data-gw-alloc="'+attr(x.a.id)+'"><i class="gw-pip" aria-hidden="true"></i>'+tierPillFor(x.d)+'<span class="gw-part"><b>'+esc(G.label(x.d))+(ramTxt(x.d)?' <small>'+esc(ramTxt(x.d))+"</small>":"")+(x.a.qty>1?" ×"+x.a.qty+(x.d.category==="RAM"?" sticks":""):"")+'</b><span class="gw-part-meta">'+esc(G.donorName(dn))+" · "+esc(here?"Received":G.STATUS_LABEL[x.d.status])+(here?" · "+esc(G.TEST_LABEL[x.d.test]):"")+(x.d.condition==="PARTIAL"?" · partly working":"")+"</span></span>"
          +'<span class="gw-quick">'+quick+"</span>"+editor+"</div>";
      }).join("");
      const pick=can&&cands.length?'<span class="gw-assign"><select data-gw-pick="'+s.k+'" aria-label="Assign a '+attr(s.l.toLowerCase())+'">'+cands.map(x=>'<option value="'+attr(x.d.id)+'">'+esc(G.label(x.d))+(ramTxt(x.d)?" "+esc(ramTxt(x.d)):"")+" · "+esc(G.donorName(G.donor(x.d.donorId)))+" · "+esc(G.STATUS_LABEL[x.d.status])+(x.known?(x.free>1?" · "+x.free+" free":""):" · quantity unknown")+(()=>{const q=rateDonation(x.d);return q&&q.score!=null?" · "+(q.tier||"")+" "+q.score:""})()+"</option>").join("")+"</select>"+(s.multi||s.k==="RAM"?'<input type="number" min="1" value="'+(s.k==="RAM"?2:1)+'" data-gw-pickqty="'+s.k+'" aria-label="How many">':"")+'<button type="button" class="gw-btn gw-quiet" data-gw-act="assign" data-gw-slot="'+s.k+'">Assign</button></span>':"";
      const none=!pick&&can&&!s.items.length&&(s.mode==="REQUIRED")?'<span class="gw-none">None free in this campaign · add a donation or a pledge</span>':"";
      const gpuNote=s.k==="GPU"&&!s.items.length&&s.mode!=="REQUIRED"?'<span class="gw-dim gw-gpunote">'+(s.mode==="OFF"?"Marked not needed. Switch it back on the right.":m.igpu.value===true?"No card needed: "+esc(m.igpu.source)+". Assign one here if a card is donated.":"Optional for this rig.")+"</span>":"";
      const mode='<select class="gw-mode" data-gw-mode="'+s.k+'" aria-label="'+attr(s.l)+' needed">'+(s.k==="GPU"?'<option value="AUTO"'+(!r.modes.GPU||r.modes.GPU==="AUTO"?" selected":"")+">Auto ("+(s.mode==="REQUIRED"?"required":"optional")+")</option>":"")+[["REQUIRED","Required"],["OPTIONAL","Optional"],["OFF","Not needed"]].map(([k,l])=>'<option value="'+k+'"'+((r.modes[s.k]||(s.k==="GPU"?"AUTO":G.SLOT[s.k].mode))===k?" selected":"")+">"+l+"</option>").join("")+"</select>";
      const ram=s.k==="RAM"&&s.mode!=="OFF"?'<span class="gw-rambar" title="'+attr((s.gb||0)+" of "+r.ramTargetGb+"GB")+'"><i style="width:'+Math.min(100,Math.round((s.gb||0)/(r.ramTargetGb||8)*100))+'%"></i></span><span class="gw-ramtxt">'+(s.gb||0)+" of "+r.ramTargetGb+"GB</span>":"";
      return '<div class="gw-comp s-'+state+(s.mode==="REQUIRED"&&!s.satisfied?" is-missing":"")+(state==="optional"&&!["GPU","HDD"].includes(s.k)?" is-quiet":"")+'" data-gw-slot="'+s.k+'" role="row" tabindex="-1">'
        +'<div class="gw-comp-id"><span class="gw-comp-ico">'+ICO(s.k)+'</span><span class="gw-comp-name"><b>'+esc(s.l)+"</b>"+ram+"</span></div>"
        +'<div class="gw-comp-state"><span class="gw-chip gw-st-'+STATE_PILL[state][1]+'">'+STATE_PILL[state][0]+"</span>"+(sub?'<small>'+sub+"</small>":"")+"</div>"
        +'<div class="gw-comp-part">'+items+(s.note&&s.mode==="REQUIRED"&&!s.satisfied?'<span class="gw-none">'+esc(s.note)+"</span>":"")+pick+none+gpuNote+"</div>"
        +'<div class="gw-comp-need">'+mode+"</div></div>";
    };
    const warn=m.warnings.length?'<ul class="gw-warn">'+m.warnings.map(w=>'<li class="gw-w-'+w.level+'">'+esc(w.text)+"</li>").join("")+"</ul>":'<p class="gw-dim">No compatibility problems found in what is known.</p>';
    const stageOpts=G.RIG_STATUSES.filter(([k])=>k!=="DELIVERED").map(([k,l])=>'<option value="'+k+'"'+(k===r.status?" selected":"")+">"+l+"</option>").join("");
    const edit=ui.rigEdit?'<form class="gw-form gw-sub" data-gw-form="rig-edit" data-gw-id="'+attr(r.id)+'"><div class="gw-grid"><label>Name<input name="name" maxlength="80" value="'+attr(r.name)+'"></label><label>Integrated graphics<select name="igpu">'+opt([["AUTO","Work it out from the CPU"],["YES","Works, no card needed"],["NO","None, a card is needed"]],r.igpu)+'</select></label><label>RAM target (GB)<input type="number" min="1" name="ramTargetGb" value="'+attr(r.ramTargetGb)+'"></label><label class="gw-wide">Notes<textarea name="notes" rows="3" maxlength="3000">'+esc(r.notes)+'</textarea></label><label class="gw-wide">Private note (never exported or shown in the public summary)<textarea name="privateNote" rows="2" maxlength="2000">'+esc(r.privateNote)+'</textarea></label></div><div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save</button><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-edit-cancel">Cancel</button></div></form>':"";
    const ready=m.partsTested&&m.testsDone,head='<div class="gw-righead"><div><span class="gw-kicker">'+esc(G.campaign(r.campaignId)?G.campaign(r.campaignId).name:"")+"</span><h2>"+esc(r.name)+"</h2></div>"+'<form class="gw-stage" data-gw-form="rig-stage" data-gw-id="'+attr(r.id)+'"><label>Stage<select name="status">'+stageOpts+'</select></label><button type="submit" class="gw-btn gw-quiet">Set</button></form>'+'<button type="button" class="gw-btn gw-quiet" data-gw-act="rig-image" data-gw-id="'+attr(r.id)+'">Image for the group</button>'+(m.missing.length?'<button type="button" class="gw-btn gw-main gw-fillbtn" data-gw-act="fill-preview">Fill this rig</button>':"")+"</div>"+stepper(r.status)
;
    const photos='<section class="gw-sub"><h3>Photos</h3>'+(r.photos.length?'<ul class="gw-list">'+r.photos.map(ph=>'<li><a href="'+attr(ph.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.label||"Photo")+'</a><span class="gw-dim">'+(ph.consent?"Consent for public sharing":"Private")+'</span><button type="button" class="gw-link gw-link-bad" data-gw-act="photo-remove" data-gw-photo="'+attr(ph.id)+'">Remove</button></li>').join("")+"</ul>":"")
      +'<form class="gw-inline" data-gw-form="photo" data-gw-id="'+attr(r.id)+'"><input name="label" maxlength="120" placeholder="Label" aria-label="Photo label"><input name="url" maxlength="500" placeholder="https:// link to the photo" aria-label="Photo link"><label class="gw-tick"><input type="checkbox" name="consent"> Consent for public sharing</label><button type="submit" class="gw-btn gw-quiet">Add photo</button></form></section>';
    const deliver='<section class="gw-sub gw-deliver"><h3>Delivery</h3>'+(ready&&m.canDeliver?'<form class="gw-inline" data-gw-form="deliver" data-gw-id="'+attr(r.id)+'"><label>Delivered on<input type="date" name="date" required max="'+localToday()+'" min="'+attr([r.testedAt,r.assembledAt,r.service?.sent].filter(Boolean).sort().pop()||"")+'" value="'+attr(localToday())+'"></label>'+(m.excluded.length?'<span class="gw-dim">Released at handover · '+esc(m.excluded.map(x=>G.label(x.d)).join(", "))+'</span>':"")+'<label class="gw-tick"><input type="checkbox" name="confirmed" required> Handover confirmed</label><button type="submit" class="gw-btn gw-main">Deliver and archive</button><span class="gw-dim">The final parts and donors are frozen in the Delivered archive.</span></form>'
      :'<p class="gw-dim">'+esc(m.next)+"</p>")
      +(ui.rigDelete?'<div class="gw-inline"><span>Delete '+esc(r.name)+"? Its parts go back to the free pool.</span><button type=\"button\" class=\"gw-btn gw-danger\" data-gw-act=\"rig-delete-confirm\">Delete</button><button type=\"button\" class=\"gw-btn gw-quiet\" data-gw-act=\"rig-delete-cancel\">Cancel</button></div>":'<div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-edit">Edit rig</button><button type="button" class="gw-btn gw-danger" data-gw-act="rig-delete">Delete rig</button></div>')+"</section>";
    const GROUPS=[["Integral parts",["CPU","MOBO","GPU","RAM","DRIVE","HDD","PSU"]],["Case, cooling and cables",["COOLER","CASE","POWER_CABLE","FAN","SATA_CABLE"]],["Peripherals",["MONITOR","DISPLAY_CABLE","KEYBOARD","MOUSE","HEADPHONES","MOUSEPAD","GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"]],["Other",["OTHER"]]];
    const CORE=["CPU","MOBO","GPU","RAM","DRIVE","HDD","PSU"],rankOf=x=>CORE.includes(x.k)?0:x.mode==="REQUIRED"?1:2;
    const bySlot=Object.fromEntries(m.slots.map(x=>[x.k,x])),tally={have:0,pending:0,missing:0};
    m.slots.forEach(x=>{if(x.mode==="REQUIRED")tally[slotState(x)]++});
    const groups=GROUPS.map(([t,keys])=>{const list=keys.map(k=>bySlot[k]).filter(x=>x&&(x.mode!=="OFF"||CORE.includes(x.k))).sort((p,q)=>rankOf(p)-rankOf(q));if(!list.length)return "";const c={have:0,pending:0,missing:0};list.forEach(x=>{const st=slotState(x);if(c[st]!=null&&(x.mode==="REQUIRED"||x.items.length))c[st]++});
      return '<section class="gw-compgroup'+(t==="Integral parts"?" is-core":"")+'"><h4>'+t+'<span class="gw-gcount">'+["have","pending","missing"].filter(k=>c[k]).map(k=>'<span class="g-'+k+'">'+c[k]+" "+(k==="have"?"have":k)+"</span>").join("")+"</span></h4>"+list.map(slotRow).join("")+"</section>"}).join("");
    const off=m.slots.filter(x=>x.mode==="OFF"&&!CORE.includes(x.k));
    const total=tally.have+tally.pending+tally.missing,pct=v=>total?(v/total*100).toFixed(1):0;
    const F=rigFacts(m),gate=(t,yes,why)=>'<div class="gw-gate'+(yes?" is-yes":"")+'"><b>'+(yes?"✓ ":"")+esc(t)+"</b><span>"+esc(why)+"</span></div>";
    const asmWhy=m.assemblyBlock||"Every required part is here. No known fit conflicts.";
    const delWhy=m.next;
    const ring='<div class="gw-ready"><div class="gw-ready-bar" role="img" aria-label="'+attr(tally.have+" have, "+tally.pending+" pending, "+tally.missing+" missing")+'"><i class="g-have" style="width:'+pct(tally.have)+'%"></i><i class="g-pending" style="width:'+pct(tally.pending)+'%"></i><i class="g-missing" style="width:'+pct(tally.missing)+'%"></i></div>'
      +'<ul class="gw-ladder"><li><span>Planned on paper</span><b>'+F.paper+"/"+F.req+(F.paper===F.req?' <i class="g-have">✓</i>':"")+"</b></li><li><span>Physically here</span><b>"+F.here+"/"+F.req+"</b></li><li><span>Tested OK</span><b>"+F.tested+"/"+F.req+"</b></li>"+(F.waiting?"<li><span>Here, waiting for a test</span><b>"+F.waiting+"</b></li>":"")+"</ul>"
      +'<div class="gw-gates">'+gate("Ready for assembly",m.canAssemble,asmWhy)+gate("Ready for delivery",m.canDeliver,delWhy)+"</div>"
      +'<p class="gw-dim">Graphics: '+esc(m.igpu.value===true?"integrated":m.igpu.value===false?"card needed":"card needed unless confirmed")+"</p></div>";
    const fill=ui.fillRig===r.id?(()=>{const plan=ui.fillDraft;const tone={tested:"have",received:"have",pledged:"pending"};
      return '<section class="gw-card gw-fill" data-gw-fill-preview><h3>Fill '+esc(r.name)+' from free stock</h3><p class="gw-dim">This rig’s share of the campaign plan. Parts suggested for other computers stay free until assigned. Uncheck anything to skip it.</p>'
        +balanceNotes(plan)+(plan.moves.length?'<ul class="gw-fill-list">'+plan.moves.map((mv,i)=>'<li class="t-'+tone[mv.stage]+'"><input type="checkbox" data-gw-fill-item="'+i+'" aria-label="Assign '+attr(mv.label)+'" checked><b>'+esc(mv.l)+'</b><span class="gw-fill-arrow">←</span><span class="gw-part"><b>'+esc(mv.label)+(mv.qty>1?" ×"+mv.qty:"")+'</b><span class="gw-part-meta">'+esc(mv.donor)+" · "+esc(G.STATUS_LABEL[mv.status])+(mv.stage==="tested"?" · tested":"")+"</span></span>"+tierPillFor(G.donation(mv.donationId))+"</li>").join("")+"</ul>":'<p class="gw-none">No free part in this campaign fits the missing slots.</p>')
        +(plan.skipped.length?'<ul class="gw-fill-skip">'+plan.skipped.map(x=>"<li><b>"+esc(x.l)+"</b> "+esc(x.reason)+"</li>").join("")+"</ul>":"")
        +'<div class="gw-actions">'+(plan.moves.length?'<button type="button" class="gw-btn gw-main" data-gw-act="fill-apply">Assign '+plan.moves.length+" part"+(plan.moves.length>1?"s":"")+"</button>":"")+'<button type="button" class="gw-btn gw-quiet" data-gw-act="fill-cancel">Cancel</button></div></section>'})():"";
    return '<section class="gw-rigdetail" data-gw-rig-detail="'+attr(r.id)+'">'+head+fill+edit+servicePanel(m)+(r.notes?'<p class="gw-notes">'+esc(r.notes)+"</p>":"")
      +'<div class="gw-build"><div class="gw-card gw-comps"><div class="gw-comps-head"><h3>Components</h3><span class="gw-dim">'+tally.have+" of "+total+" required in hand</span></div>"+groups
      +(off.length?'<details class="gw-off"><summary>Not needed for this rig ('+off.length+')</summary>'+off.map(slotRow).join("")+"</details>":"")+"</div>"
      +'<aside class="gw-side">'+pcCard(m)+(CU()?CU().rigRecipient(r.id):"")+qualityCard(m)+'<section class="gw-card"><h3>Readiness</h3>'+ring+'</section><section class="gw-card"><h3>Compatibility</h3>'+warn+'</section><section class="gw-card">'+deliver.replace('<section class="gw-sub gw-deliver">','<div class="gw-deliver">').replace(/<\/section>$/,"</div>")+"</section></aside></div>"
      +'<div class="gw-cols2"><section class="gw-card"><h3>Assembly checklist</h3>'+checklist(m,"assembly")+'</section><section class="gw-card"><h3>Testing checklist</h3><p class="gw-dim">Essential checks need a pass. Use N/A only where available.</p>'+checklist(m,"tests")+"</section></div>"
      +photos.replace('<section class="gw-sub">','<section class="gw-card">')+"</section>";
  }
  function balanceNotes(row){
    const use=globalThis.PN_GOODWILL_CANDIDATES?.forRig(row.rigId)?.needs;
    const state=row.conflict?"Check fit":row.here?"Covered from stock":row.covered?"Waiting on pledges":"Partial build";
    return '<div class="gw-plan-notes"><b data-gw-original="'+attr(state)+'">'+state+'</b>'+(row.reasons.length?'<span>'+esc(row.reasons.join(" "))+'</span>':"")
      +(row.anchors.length?'<span>Already assigned · '+esc(row.anchors.join(" + "))+'</span>':"")
      +(use?'<span>Intended use · '+esc(use)+'</span>':"")+'</div>';
  }
  function rigsView(c){
    const models=G.campaignRigs(c.id).map(G.rigModel);
    if(!ui.rigId||!models.some(m=>m.rig.id===ui.rigId))ui.rigId=(models.find(m=>m.rig.status!=="DELIVERED")||models[0]||{rig:{}}).rig.id||null;
    const sel=models.find(m=>m.rig.id===ui.rigId);
    const fp=G.finishPlan(c.id),first=fp.first;
    const banner=first&&fp.rows.length>1?'<div class="gw-firstbar"><span class="gw-firstbar-k">Finish first</span><b>'+esc(first.name)+'</b><span class="gw-dim">'+esc(first.action)+"</span>"+(first.rigId!==ui.rigId?'<button type="button" class="gw-btn gw-quiet" data-gw-rig="'+attr(first.rigId)+'">Open</button>':"")+"</div>":"";
    const p=ui.balancePlan&&ui.balancePlan.campaignId===c.id?ui.balancePlan:null;
    const preview=p?'<section class="gw-card gw-balance" data-gw-balance-preview tabindex="-1"><div class="gw-balance-head"><div><h3>Suggested builds</h3><p class="gw-dim">Full plan · <b>'+p.here+' of '+p.rows.length+'</b> rigs covered from stock'+(p.complete>p.here?' · '+(p.complete-p.here)+' more with pledges':'')+'. Existing assignments stay put. Uncheck any suggestion to skip it. Verify unknown fit.</p></div><div class="gw-actions">'
      +(p.moves.length?'<button type="button" class="gw-btn gw-main" data-gw-act="balance-apply"'+(!p.selected.size?' disabled':'')+'>Assign '+p.selected.size+' suggested part'+(p.selected.size===1?'':'s')+'</button>':'')
      +'<button type="button" class="gw-btn gw-quiet" data-gw-act="balance-cancel">Close</button></div></div>'
      +(p.moves.length?'<div class="gw-balance-rigs">'+p.rows.filter(row=>row.moves.length).map(row=>'<div><h4>'+esc(row.name)+'</h4>'+balanceNotes(row)+'<ul>'+row.moves.map(mv=>{
        const i=p.moves.indexOf(mv);
        return '<li><label><input type="checkbox" data-gw-include="'+i+'"'+(p.selected.has(i)?' checked':'')+'><b>'+esc(mv.l)+'</b><span>'+esc(mv.label)+(mv.qty>1?' ×'+mv.qty:'')+'</span>'+stageChip(mv.stage)+'</label></li>';
      }).join('')+'</ul></div>').join('')+'</div>':'<p class="gw-dim">No free part fits a missing required slot.</p>')
      +(p.skipped.length?'<details class="gw-skipped"><summary>'+p.skipped.length+' slots still need parts</summary>'+p.skipped.map(x=>'<p>'+esc(x.rigName+" · "+x.l+" — "+x.reason)+'</p>').join("")+'</details>':'')
      +p.swaps.map((x,i)=>'<div class="gw-swap"><span><b>'+esc(x.reason)+'</b><br>'+esc(x.label)+'</span><button type="button" class="gw-btn gw-quiet" data-gw-act="exchange" data-gw-id="'+i+'">Swap these parts</button></div>').join("")+'</section>':'';
    const toolbar=models.filter(m=>m.rig.status!=="DELIVERED").length>0?'<div class="gw-balance-toolbar"><button type="button" class="gw-btn gw-quiet" data-gw-act="balance-preview">Suggest balanced builds</button><span class="gw-dim">Preview only; no parts move until you approve.</span></div>':'';
    return banner+toolbar+preview+'<div class="gw-rigs"><nav class="gw-riglist" aria-label="Rigs">'+models.map(m=>rigCard(m,m===sel)).join("")+'<button type="button" class="gw-newrig" data-gw-act="rig-new"><span>+</span>New rig</button></nav>'+(sel?rigDetail(sel):'<section class="gw-card"><p class="gw-dim">Plan a rig to start assigning parts. Rigs are never added automatically, not even when the stretch goal changes.</p></section>')+"</div>";
  }

  function donorForm(c){
    const f=ui.donorForm,d=f.id?G.donor(f.id):{name:"",anonymous:false,roles:["DONOR"],notes:"",credit:"",campaignIds:c?[c.id]:[]};if(!d)return "";
    const member=!!c&&(d.campaignIds||[]).includes(c.id);
    return '<form class="gw-card gw-form" data-gw-form="donor" data-gw-id="'+attr(f.id||"")+'"><h3>'+(f.id?"Edit person":"Add a person")+'</h3><div class="gw-grid"><label>Name<input name="name" maxlength="120" value="'+attr(d.name)+'"></label><label class="gw-tick"><input type="checkbox" name="anonymous"'+(d.anonymous?" checked":"")+'> Show as anonymous</label>'
      +'<fieldset class="gw-wide"><legend>Helped by</legend>'+G.ROLES.map(([k,l])=>'<label class="gw-tick"><input type="checkbox" name="role" value="'+k+'"'+(d.roles.includes(k)?" checked":"")+"> "+esc(l)+"</label>").join("")+"</fieldset>"
      +'<label class="gw-wide">How they helped (shown in the hall of honour and the public thank-you list)<input name="credit" maxlength="240" value="'+attr(d.credit||"")+'" placeholder="e.g. Assembly, Windows installs and cable management"></label>'
      +(c?'<label class="gw-tick gw-wide"><input type="checkbox" name="member"'+(member?" checked":"")+"> Listed in "+esc(c.name)+" even without a donated part</label>":"")
      +'<label class="gw-wide">Notes (private)<textarea name="notes" rows="2" maxlength="2000">'+esc(d.notes)+'</textarea></label></div><div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save</button><button type="button" class="gw-btn gw-quiet" data-gw-act="donor-cancel">Cancel</button>'+(f.id?'<button type="button" class="gw-btn gw-danger" data-gw-act="donor-delete" data-gw-id="'+attr(f.id)+'">Remove</button>':"")+"</div></form>";
  }
  function honourView(c){
    const list=G.honour(c.id),others=G.honour(null).filter(h=>!list.some(x=>x.donor.id===h.donor.id)&&!h.gave.length&&!h.helped.length);
    const rigsOf=h=>{const out=new Map();h.gave.forEach(g=>{const d=G.donation(g.id);(d&&d.allocations||[]).forEach(a=>{const r=G.rig(a.rigId);if(r)out.set(r.id,r)})});return [...out.values()].sort((a,b)=>(a.number||0)-(b.number||0))};
    const card=h=>{const rs=h.roles.filter(r=>r!=="DONOR"),N=6,gave=h.gave.slice(0,h.gave.length>N+1?N:N+1),more=h.gave.length-gave.length,rigs=rigsOf(h);
      const chip=g=>'<li title="'+attr(G.CAT_LABEL[g.category]+": "+g.label)+'"><span class="gw-hico">'+ICO(g.category,15)+"</span><span>"+esc(g.label)+(ramTag(g.label,g.ram)?" "+esc(ramTag(g.label,g.ram)):"")+(g.qty>1&&g.category!=="RAM"?" ×"+g.qty:"")+(g.status==="POTENTIAL"?' <em class="gw-dim">possible</em>':"")+"</span></li>";
      return '<article class="gw-person'+(h.anonymous?" is-anon":"")+'"><header><b>'+esc(h.name)+'</b><button type="button" class="gw-link" data-gw-act="donor-edit" data-gw-id="'+attr(h.donor.id)+'">Edit</button></header>'
        +(rs.length?'<div class="gw-roles">'+rs.map(r=>'<span class="gw-chip gw-dim">'+esc(G.ROLE_LABEL[r])+"</span>").join("")+"</div>":"")
        +(h.credit?'<p class="gw-credit">'+esc(h.credit)+"</p>":"")
        +(gave.length?'<ul class="gw-gave">'+gave.map(chip).join("")+(more?'<li class="gw-gave-more"><details><summary>+'+more+" more</summary><ul class=\"gw-gave\">"+h.gave.slice(gave.length).map(chip).join("")+"</ul></details></li>":"")+"</ul>":"")
        +(h.helped.length?'<p class="gw-dim">Helped bring '+esc(h.helped.map(x=>x.label).join(", "))+"</p>":"")
        +(rigs.length?'<div class="gw-inrigs"><span class="gw-dim">'+(rigs.some(r=>r.status==="DELIVERED")?"Part of":"Going into")+'</span>'+rigs.map(r=>'<span class="gw-inrig'+(r.status==="DELIVERED"?" is-done":"")+'">'+(r.status==="DELIVERED"?heart:"")+esc(r.name)+"</span>").join("")+"</div>":"")
        +(h.campaigns.length>1?'<p class="gw-dim">'+esc(h.campaigns.join(", "))+"</p>":"")
        +(h.gave.some(g=>g.status!=="POTENTIAL"&&g.status!=="DEFERRED")||h.helped.length?'<button type="button" class="gw-btn gw-quiet gw-cardlink" data-gw-act="donor-card" data-gw-id="'+attr(h.donor.id)+'">Thank-you card</button>':"")+"</article>"};
    return (ui.donorForm?donorForm(c):"")+'<div class="gw-bar"><button type="button" class="gw-btn gw-main" data-gw-act="donor-new">Add a person</button><p class="gw-dim">Everyone who gave a part, their time, a lift, postage or a hand with the build. A cable that completes a computer counts as much as a graphics card.</p></div>'
      +'<div class="gw-hall">'+(list.map(card).join("")||'<p class="gw-dim">Nobody yet.</p>')+"</div>"+(others.length?'<details class="gw-off"><summary>People not linked to a donation yet ('+others.length+')</summary><div class="gw-hall">'+others.map(card).join("")+"</div></details>":"");
  }
  function deliveredCard(r,detail){
    const s=r.snapshot;
    const named=s.contributors.filter(x=>!x.anonymous).map(x=>x.name),anon=s.contributors.length-named.length;
    return '<article class="gw-card gw-delivered" data-gw-delivered="'+attr(r.id)+'"><div class="gw-dl-art">'+pcArt(G.rigModel(r),"is-big")+'<p class="gw-dl-date">'+heart+"Delivered "+esc(fmtDate(s.deliveredAt))+"</p></div><div class=\"gw-dl-body\"><header><span class=\"gw-kicker\">"+esc(s.campaignName)+"</span><h2>"+esc(s.name)+'</h2><p class="gw-dim">'+[s.assembledAt?"Assembled "+esc(fmtDate(s.assembledAt)):"",s.testedAt?"tested "+esc(fmtDate(s.testedAt)):""].filter(Boolean).join(", ")+'</p></header>'
      +(s.contributors.length?'<p class="gw-builtby"><span>Built with help from</span> '+esc(named.join(", "))+(anon?(named.length?" and ":"")+anon+" anonymous donor"+(anon>1?"s":""):"")+"</p>":"")+'<table class="gw-table gw-dl-specs"><tbody>'
      +s.parts.map(p=>'<tr><th scope="row">'+esc(p.slotLabel)+"</th><td>"+esc([p.manufacturer,p.model].filter(Boolean).join(" ")||G.CAT_LABEL[p.category])+(p.ram?' <span class="gw-dim">'+esc(p.ram)+"</span>":"")+(p.qty>1?" ×"+p.qty:"")+'</td><td class="gw-dim">'+esc(p.donor.name)+(p.helpers.length?" with "+esc(p.helpers.map(h=>h.name).join(", ")):"")+"</td></tr>").join("")+"</tbody></table>"

      +(r.photos.length?'<ul class="gw-list">'+r.photos.map(ph=>'<li><a href="'+attr(ph.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.label||"Photo")+'</a><span class="gw-dim">'+(ph.consent?"Consent for public sharing":"Private")+"</span></li>").join("")+"</ul>":"")
      +(detail&&CU()?CU().rigRecipient(r.id).replace('<section class="gw-card gk-recipient">','<div class="gk-recipient gk-inline">').replace(/<\/section>$/,"</div>"):"")
      +servicePanel(G.rigModel(r))
      +'<div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="print-card" data-gw-id="'+attr(r.id)+'">Print delivery card</button><button type="button" class="gw-btn gw-quiet" data-gw-act="thanks" data-gw-id="'+attr(r.id)+'">'+(ui.thanks===r.id?"Hide":"Write")+" thank-you messages</button></div>"
      +(ui.thanks===r.id?(()=>{const list=G.thankYous(r.id,ui.thanksLang||"en");return '<div class="gw-thanks"><div class="gw-seg" role="group" aria-label="Language"><button type="button" class="gw-segb'+((ui.thanksLang||"en")==="en"?' gw-s-na" aria-pressed="true':'" aria-pressed="false')+'" data-gw-act="thanks-lang" data-gw-lang="en">English</button><button type="button" class="gw-segb'+(ui.thanksLang==="sr"?' gw-s-na" aria-pressed="true':'" aria-pressed="false')+'" data-gw-act="thanks-lang" data-gw-lang="sr">Srpski</button></div>'
        +(list.length?list.map((t,i)=>'<div class="gw-thank"><b>'+esc(t.name)+'</b><textarea readonly rows="7" data-gw-thank="'+i+'">'+esc(t.text)+'</textarea><button type="button" class="gw-btn gw-quiet" data-gw-act="copy" data-gw-copy="[data-gw-thank=\''+i+'\']">Copy</button></div>').join(""):'<p class="gw-dim">Every contributor to this rig is anonymous, so there is no one to address.</p>')+"</div>"})():"")
      +(detail?'<form class="gw-inline" data-gw-form="photo" data-gw-id="'+attr(r.id)+'"><input name="label" maxlength="120" placeholder="Label" aria-label="Photo label"><input name="url" maxlength="500" placeholder="https:// link to the photo" aria-label="Photo link"><label class="gw-tick"><input type="checkbox" name="consent"> Consent for public sharing</label><button type="submit" class="gw-btn gw-quiet">Add photo</button></form>':"")
      +"</div></article>";
  }
  function deliveredView(c){
    const list=G.delivered(c.id);
    const goal=c.goalPrimary||0;
    return '<div class="gw-dl-head"><h2>'+(list.length?list.length+" computer"+(list.length>1?"s":"")+" delivered":"No computers delivered yet")+"</h2>"+(goal?'<p class="gw-dim">'+(list.length>=goal?"Goal reached. ":"Goal: "+goal+". ")+"Each one keeps the parts and donors it left with. Recipients stay private in Candidates.</p>":"")+"</div>"
      +(list.length?'<div class="gw-dl-wall">'+list.map(r=>deliveredCard(r,false)).join("")+"</div>":'<section class="gw-card gw-dl-empty">'+ghostPc()+'<p class="gw-dim">When a rig is delivered it appears here with its lit screen, its parts and everyone who helped.</p></section>');
  }

  /* The share and picture code (goodwill_share_v1.js) is loaded the first time it is needed, not with the app. */
  const SHARE_SRC="goodwill_share_v1.js?v=gw-match-20261218";let shareLoad=null;
  function withShare(){
    if(globalThis.PN_GOODWILL_SHARE)return Promise.resolve(globalThis.PN_GOODWILL_SHARE);
    if(!shareLoad)shareLoad=new Promise((ok,fail)=>{const el=document.createElement("script");el.src=SHARE_SRC;el.onload=()=>globalThis.PN_GOODWILL_SHARE?ok(globalThis.PN_GOODWILL_SHARE):fail(new Error("share"));el.onerror=()=>{shareLoad=null;el.remove();fail(new Error("load"))};document.head.appendChild(el)});
    return shareLoad;
  }
  const shareFailed=()=>{ui.notice="Could not load the sharing tools. Check the connection and try again.";ui.ok="";refresh()};
  const IMG_LANG_KEY="pn-goodwill-imglang";
  const imgLang=()=>{try{return localStorage.getItem(IMG_LANG_KEY)==="sr"?"sr":"en"}catch(_){return "en"}};
  const IMG_KIND={
    rig:{draw:(S,a,l)=>S.rigImage(a,l),name:(S,a,l)=>S.imageName(a,l),title:a=>{const r=G.rig(a);return r?r.name:"Rig"},about:"What is here, on its way and still missing: computer parts first, then peripherals."},
    campaign:{draw:(S,a,l)=>S.campaignImage(a,l),name:(S,a,l)=>S.picName("all computers",l),title:()=>"All computers",about:"Every computer of the campaign with its progress and what it still misses."},
    needs:{draw:(S,a,l)=>S.needsImage(a,l),name:(S,a,l)=>S.picName("still needed",l),title:()=>"Still needed",about:"Only the parts we still need from donors, computer parts and peripherals apart. Good for finding new donors."},
    donor:{draw:(S,a,l)=>S.donorCard(a,ui.campaignId||(G.activeCampaign()||{}).id,l),name:(S,a,l)=>S.picName("thank you "+G.donorName(G.donor(a)),l),title:a=>"Thank you, "+G.donorName(G.donor(a)),about:"A thank-you card with what they gave and where it went. Send it to them or post it in the group."}
  };
  function openImage(kind,arg,lang){
    lang=lang||imgLang();const prev=ui.img;if(prev&&prev.url)URL.revokeObjectURL(prev.url);
    const job={kind,arg,lang,busy:true,url:"",blob:null,name:"",msg:""};ui.img=job;refresh();
    withShare().then(S=>IMG_KIND[kind].draw(S,arg,lang).then(blob=>{if(ui.img!==job)return;if(!blob){ui.img=null;ui.notice="Nothing to draw for this picture yet.";refresh();return}
      job.busy=false;job.blob=blob;job.url=URL.createObjectURL(blob);job.name=IMG_KIND[kind].name(S,arg,lang);refresh('[data-gw-act="rig-image-copy"]')}))
      .catch(()=>{if(ui.img===job)ui.img=null;shareFailed()});
  }
  function closeImage(){if(ui.img&&ui.img.url)URL.revokeObjectURL(ui.img.url);ui.img=null;refresh()}
  function imageWindow(){
    const im=ui.img;if(!im)return "";const K=IMG_KIND[im.kind],title=K.title(im.arg);
    const seg=l=>'<button type="button" class="gw-segb'+(im.lang===l?' gw-s-na" aria-pressed="true':'" aria-pressed="false')+'" data-gw-act="img-lang" data-gw-lang="'+l+'">'+(l==="sr"?"Srpski":"English")+"</button>";
    return '<div class="gw-imgdlg" data-gw-imgdlg role="dialog" aria-modal="true" aria-label="'+attr(title)+'"><div class="gw-rigimg">'
      +(im.url?'<img src="'+attr(im.url)+'" alt="'+attr(title+". "+K.about)+'">':'<p class="gw-dim gw-imgwait">Drawing the picture…</p>')
      +'<div class="gw-rigimg-side"><h3>'+esc(title)+"</h3><p>"+esc(K.about)+' Paste it straight into the group chat.</p><div class="gw-seg" role="group" aria-label="Picture language">'+seg("en")+seg("sr")+"</div>"
      +'<div class="gw-actions"><button type="button" class="gw-btn gw-main" data-gw-act="rig-image-copy"'+(im.url?"":" disabled")+'>Copy image</button><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-image-save"'+(im.url?"":" disabled")+'>Download PNG</button><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-image-close">Close</button></div>'
      +(im.msg?'<p class="gw-dim" role="status">'+esc(im.msg)+"</p>":"")+"</div></div></div>";
  }
  function renderGoodwill(){A.setParty(ui.celebrate);return G.withCache?G.withCache(renderGoodwillRaw):renderGoodwillRaw()}
  /* "Name it": give an unrated part its exact model, with catalogue suggestions and a live rating preview. */
  function nameItPanel(){
    const d=ui.nameIt&&G.donation(ui.nameIt);if(!d)return "";
    const cur=[d.manufacturer,d.model].filter(Boolean).join(" "),why=unratedReason(d),sug=suggestFor(d,null,30);
    return '<form class="gw-card gw-form gw-nameit" data-gw-form="name-it" data-gw-id="'+attr(d.id)+'"><h3>Name the exact model</h3>'
      +'<p class="gw-dim">'+esc(G.CAT_LABEL[d.category])+" from "+esc(G.donorName(G.donor(d.donorId)).replace(/\.$/,""))+". "+esc(why.t)+"</p>"
      +'<div class="gw-nameit-row"><label>Maker and model<input name="name" required maxlength="120" value="'+attr(cur)+'" list="gw-nameit-dl" data-gw-nameit-input autocomplete="off"></label><span class="gw-nameit-preview" data-gw-nameit-preview>'+tierPillFor(d).replace(/data-gw-act="name-it"/,"disabled")+"</span></div>"
      +(sug.length?'<datalist id="gw-nameit-dl">'+sug.map(x=>'<option value="'+attr(x)+'">').join("")+"</datalist>"
        +'<div class="gw-nameit-sug"><span class="gw-dim">Catalogue matches</span>'+sug.slice(0,10).map(x=>'<button type="button" class="gw-fchip" data-gw-act="name-pick" data-gw-name="'+attr(x)+'">'+esc(x)+"</button>").join("")+"</div>":"")
      +'<div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save model</button><button type="button" class="gw-btn gw-quiet" data-gw-act="name-cancel">Cancel</button></div></form>';
  }
  /* Split "Maker Model" into the two fields: keep the existing maker when the text starts with it. */
  function splitName(d,text){const t=String(text||"").replace(/\s+/g," ").trim(),m=String(d.manufacturer||"").trim();
    if(m&&t.toLowerCase().startsWith(m.toLowerCase()+" "))return {manufacturer:m,model:t.slice(m.length+1)};
    const first=t.split(" ")[0]||"",KNOWN=/^(intel|amd|nvidia|asus|asrock|msi|gigabyte|biostar|evga|zotac|sapphire|powercolor|xfx|palit|gainward|pny|inno3d|kingston|samsung|crucial|wd|western|seagate|toshiba|sandisk|adata|corsair|seasonic|be|cooler|thermaltake|deepcool|arctic|noctua|fractal|nzxt|lian|phanteks|chieftec|fsp|antec|hp|dell|lenovo|lg|aoc|benq|philips|logitech|razer|steelseries|hyperx|patriot|g\.skill|teamgroup)$/i;
    return KNOWN.test(first)&&t.includes(" ")?{manufacturer:first,model:t.slice(first.length+1)}:{manufacturer:"",model:t}}
  function renderGoodwillRaw(){
    const c=current();
    const notice=(ui.notice?'<div class="gw-notice" role="alert">'+esc(ui.notice)+"</div>":"")+(ui.ok?'<div class="gw-okmsg" role="status">'+esc(ui.ok)+"</div>":"");
    let body;
    if(!c)body=notice+emptyState();
    else body=tabs(c)+(ui.campaignNew?campaignForm(null):"")+notice+nameItPanel()+'<div class="gw-panel" data-gw-panel="'+ui.tab+'">'+(ui.tab==="donations"?donationsView(c):ui.tab==="rigs"?rigsView(c):ui.tab==="honour"?honourView(c):ui.tab==="delivered"?deliveredView(c):ui.tab==="candidates"?(CU()?CU().view():""):overview(c))+"</div>";
    return pageHeader('<span class="gw-title">'+heart+"GOODWILL</span>","Complete computers from donated parts, for children whose families cannot afford one. Kept apart from the shop's money and stock.","")
      +'<main class="content pn-gw" data-gw-page data-gw-text="'+textSize()+'"><div class="gw-wrap">'+body+(c?imageWindow():"")+"</div></main>";
  }

  const route={key:"goodwill",label:"GOODWILL",render:renderGoodwill};
  function place(moveQuests){
    const radar=ROUTES.findIndex(r=>r.key==="radar"),quests=ROUTES.findIndex(r=>r.key==="quests");
    if(moveQuests&&radar>=0&&quests>=0&&quests!==radar+1){const [q]=ROUTES.splice(quests,1);ROUTES.splice(ROUTES.findIndex(r=>r.key==="radar")+1,0,q)}
    let at=ROUTES.findIndex(r=>r.key==="goodwill");if(at<0){ROUTES.push(route);at=ROUTES.length-1}
    const anchor=ROUTES.findIndex(r=>r.key==="quests");
    if(anchor>=0&&at!==anchor+1){const [g]=ROUTES.splice(at,1);ROUTES.splice(ROUTES.findIndex(r=>r.key==="quests")+1,0,g)}
  }
  place();
  if(typeof NAV_ICON!=="undefined")NAV_ICON.goodwill="assets/nav/goodwill.svg?v=goodwill-heart-v1-20261211";
  if(typeof render==="function"){const inner=render;render=function(){place(true);return inner.apply(this,arguments)}}

  if(typeof Store.replaceAll==="function"){
    const prevReplace=Store.replaceAll.bind(Store);
    Store.replaceAll=function(raw){
      const live=this.load(),keep={};G.KEYS.forEach(k=>{keep[k]=Array.isArray(live&&live[k])?live[k]:[]});
      prevReplace(raw);
      const has=raw&&G.KEYS.some(k=>Array.isArray(raw[k]));
      /* Candidates are kept when the backup predates them, so restoring an older backup never drops recipient records. */
      G.KEYS.forEach(k=>{this._data[k]=Array.isArray(raw&&raw[k])?raw[k]:has&&k!=="goodwillCandidates"?[]:keep[k]});
      G.normalizeLedger(this._data);
      this.persist();
    };
  }
  if(typeof inspectBackupFile==="function"){
    const prevInspect=inspectBackupFile;
    inspectBackupFile=function(raw){
      const counts=prevInspect(raw)||{};
      const n=raw?G.KEYS.reduce((s,k)=>s+(Array.isArray(raw[k])?raw[k].length:0),0):0;
      if(raw&&G.KEYS.some(k=>Array.isArray(raw[k])))counts.GOODWILL_records=n;
      return Object.keys(counts).length?counts:null;
    };
  }

  function celebrate(rigId,kind){ui.celebrate={rigId,kind};setTimeout(()=>{if(ui.celebrate&&ui.celebrate.rigId===rigId){ui.celebrate=null;A.setParty(null);document.querySelectorAll(".gw-pc.is-celebrate").forEach(el=>el.classList.remove("is-celebrate","gw-party-lit","gw-party-done"))}},2400)}
  function printCard(id){
    const r=G.rig(id);if(!r||!r.snapshot)return;const s=r.snapshot;
    const named=s.contributors.filter(x=>!x.anonymous).map(x=>x.name),anon=s.contributors.length-named.length;
    const photos=(r.photos||[]).filter(p=>p.consent);
    const html='<!DOCTYPE html><html><head><meta charset="utf-8"><title>'+esc(s.name)+'</title><style>body{font:15px/1.5 system-ui,sans-serif;color:#1b1620;max-width:720px;margin:40px auto;padding:0 24px}h1{font:700 40px/1 Oswald,Impact,sans-serif;letter-spacing:.04em;margin:6px 0 4px}.k{font:600 11px monospace;letter-spacing:.14em;text-transform:uppercase;color:#8a7f92}table{width:100%;border-collapse:collapse;margin:22px 0}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid #e6e0ea}th{width:150px;color:#6b6273;font-weight:600}.thanks{margin-top:26px;padding:16px 18px;border:1px solid #e6e0ea;border-radius:10px}.thanks b{display:block;margin-bottom:6px}.heart{color:#e0566f}img{max-width:100%;border-radius:8px;margin-top:10px}@media print{body{margin:0 auto}}</style></head><body>'
      +'<div class="k">'+esc(s.campaignName)+'</div><h1>'+esc(s.name)+'</h1><div>Delivered '+esc(fmtDate(s.deliveredAt))+'</div>'
      +"<table>"+s.parts.map(p=>"<tr><th>"+esc(p.slotLabel)+"</th><td>"+esc([p.manufacturer,p.model].filter(Boolean).join(" ")||G.CAT_LABEL[p.category])+(p.ram?" "+esc(p.ram):"")+(p.qty>1?" ×"+p.qty:"")+"</td></tr>").join("")+"</table>"
      +'<div class="thanks"><b><span class="heart">♥</span> Built with help from</b>'+esc(named.join(", "))+(anon?(named.length?" and ":"")+anon+" anonymous donor"+(anon>1?"s":""):"")+"</div>"
      +photos.map(p=>'<img src="'+attr(p.url)+'" alt="'+attr(p.label||"Photo")+'">').join("")
      +"</body></html>";
    const w=window.open("","_blank");if(!w){ui.notice="The browser blocked the print window. Allow pop-ups for this site.";refresh();return}
    w.document.open();w.document.write(html);w.document.close();setTimeout(()=>{try{w.focus();w.print()}catch(_){}},300);
  }
  function refresh(focus){render();if(focus){const el=document.querySelector(focus);if(el&&el.focus)el.focus()}}
  const inPage=el=>!!(el&&el.closest&&el.closest("[data-gw-page]"));
  function formValues(form){const v={};Array.from(form.elements).forEach(el=>{if(!el.name)return;if(el.type==="checkbox"){if(el.name==="role"){(v.roles=v.roles||[]);if(el.checked)v.roles.push(el.value)}else v[el.name]=el.checked}else v[el.name]=el.value});return v}
  function readFile(input){
    const file=input.files&&input.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{const text=String(reader.result||"");let kind="";try{kind=(JSON.parse(text)||{}).kind}catch(_){}
      if(kind===G.UPDATE_KIND){ui.updateRaw=text;ui.updatePreview=G.previewUpdate(text);ui.importPreview=null}else{ui.importRaw=text;ui.importPreview=G.previewSeed(text);ui.updatePreview=null}
      ui.tab="overview";input.value="";refresh()};
    reader.onerror=()=>{ui.importPreview={ok:false,reason:"The file could not be read."};refresh()};
    reader.readAsText(file);
  }

  document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&ui.img&&document.querySelector("[data-gw-imgdlg]")){ev.preventDefault();closeImage()}});
  document.addEventListener("click",ev=>{
    const t=ev.target;if(!inPage(t))return;
    if(t.matches&&t.matches("[data-gw-imgdlg]")){closeImage();return}
    const tab=t.closest("[data-gw-tab]");if(tab){ui.tab=tab.getAttribute("data-gw-tab");ui.notice="";ui.ok="";ui.form=null;refresh();return}
    const dt=t.closest("[data-gw-dept]");if(dt){if(dt.disabled)return;const k=dt.getAttribute("data-gw-dept");if(ui.collapsed.has(k))ui.collapsed.delete(k);else ui.collapsed.add(k);saveCollapsed();refresh('[data-gw-dept="'+k+'"]');return}
    const fc=t.closest("[data-gw-fcatchip]");if(fc){ui.filter.cat=fc.getAttribute("data-gw-fcatchip");refresh();return}
    const fs=t.closest("[data-gw-fstatus]");if(fs){ui.filter.status=fs.getAttribute("data-gw-fstatus");refresh();return}
    const rc=t.closest("[data-gw-rig]");if(rc){ui.rigId=rc.getAttribute("data-gw-rig");ui.fillRig=null;if(rc.hasAttribute("data-gw-goto")){ui.tab="rigs";ui.form=null}ui.rigEdit=false;ui.rigDelete=false;ui.notice="";ui.ok="";refresh();return}
    const ck=t.closest("[data-gw-check]");
    if(ck){const r=G.rig(ui.rigId);if(!r)return;const list=ck.getAttribute("data-gw-check"),key=ck.getAttribute("data-gw-key"),st=ck.getAttribute("data-gw-state");const cur=(list==="assembly"?r.assembly:r.tests)[key],cleared=cur&&cur.s===st;done(G.setCheck(r.id,list,key,cleared?null:st),cleared?"Check cleared.":"Check marked "+(st==="NA"?"N/A":st.toLowerCase())+".");refresh('[data-gw-check="'+list+'"][data-gw-key="'+key+'"][data-gw-state="'+st+'"]');return}
    const b=t.closest("[data-gw-act]");if(!b)return;
    const act=b.getAttribute("data-gw-act"),id=b.getAttribute("data-gw-id");
    ev.preventDefault();
    const c=current();
    switch(act){
      case "campaign-new":ui.campaignNew=true;ui.campaignEdit=false;refresh('[data-gw-form="campaign-new"] [name="name"]');return;
      case "campaign-edit":ui.campaignEdit=true;ui.campaignNew=false;refresh('[data-gw-form="campaign-edit"] [name="name"]');return;
      case "campaign-cancel":ui.campaignEdit=false;ui.campaignNew=false;ui.notice="";refresh();return;
      case "campaign-delete":if(c&&done(G.removeCampaign(c.id),"Campaign deleted.")){ui.campaignEdit=false;ui.campaignId=null}refresh();return;
      case "rig-image":openImage("rig",id);return;
      case "camp-image":if(c)openImage("campaign",c.id);return;
      case "needs-image":if(c)openImage("needs",c.id);return;
      case "donor-card":openImage("donor",id);return;
      case "img-lang":{const l=b.getAttribute("data-gw-lang")==="sr"?"sr":"en";try{localStorage.setItem(IMG_LANG_KEY,l)}catch(_){}if(ui.img)openImage(ui.img.kind,ui.img.arg,l);return}
      case "rig-image-close":closeImage();return;
      case "rig-image-save":{if(!ui.img||!ui.img.url)return;const a=document.createElement("a");a.href=ui.img.url;a.download=ui.img.name;document.body.appendChild(a);a.click();a.remove();ui.img.msg="Saved as "+ui.img.name+".";refresh();return}
      case "rig-image-copy":{if(!ui.img||!ui.img.blob)return;const img=ui.img;
        (navigator.clipboard&&globalThis.ClipboardItem?navigator.clipboard.write([new ClipboardItem({"image/png":img.blob})]):Promise.reject()).then(()=>{img.msg="Copied. Paste it into the chat with Ctrl+V."},()=>{img.msg="This browser cannot copy images. Use Download PNG instead."}).then(()=>refresh());return}
      case "share-open":ui.share=true;withShare().catch(()=>{});refresh("[data-gw-share]");return;
      case "share-close":ui.share=false;refresh();return;
      case "share-download":case "share-preview":{const c=G.campaign(ui.campaignId)||G.activeCampaign();if(!c)return;
        const win=act==="share-preview"?window.open("","_blank"):null;
        withShare().then(S=>{
        const snap=S.snapshot(c.id),url=URL.createObjectURL(new Blob([S.html(snap)],{type:"text/html"}));
        if(act==="share-preview"){if(win){win.opener=null;win.location.href=url}else window.open(url,"_blank","noopener")}else{const a=document.createElement("a");a.href=url;a.download=S.fileName(snap);document.body.appendChild(a);a.click();a.remove();ui.notice="";ui.ok="Page saved as "+S.fileName(snap)+". Send it in the group."}
        setTimeout(()=>URL.revokeObjectURL(url),60000);refresh()}).catch(()=>{if(win)win.close();shareFailed()});return}
      case "update-cancel":ui.updatePreview=null;ui.updateRaw=null;refresh();return;
      case "update-apply":{const res=G.applyUpdate(ui.updateRaw);if(done(res,res.result?"Update applied: "+res.result.people+" new people, "+res.result.updatedPeople+" updated, "+res.result.donations+" new donations, "+res.result.changes+" records changed.":"Nothing new in this file.")){ui.updatePreview=null;ui.updateRaw=null}refresh();return}
      case "dept-expand":ui.collapsed.clear();saveCollapsed();refresh();return;
      case "dept-collapse":(ui.groupKeys||G.CATEGORIES.map(([k])=>k)).forEach(k=>ui.collapsed.add(k));saveCollapsed();refresh();return;
      case "group-part":case "group-person":ui.groupBy=act==="group-person"?"person":"part";try{localStorage.setItem(GROUP_KEY,ui.groupBy)}catch(_){}refresh();return;
      case "dropoff-all":{const form=b.closest("form");if(form)form.querySelectorAll("[data-gw-drop-on]").forEach(x=>{x.checked=true;x.closest(".gw-dropitem").classList.add("is-on")});return}
      case "import-cancel":ui.importPreview=null;ui.importRaw=null;refresh();return;
      case "import-apply":{const res=G.applySeed(ui.importRaw);if(done(res,"Imported. "+(res.donations?res.donations.create.length+" donations, "+res.rigs.create.length+" rigs added.":""))){ui.importPreview=null;ui.importRaw=null;ui.campaignId=res.campaignId||ui.campaignId}refresh();return}
      case "summary":ui.summary=!ui.summary;refresh();return;
      case "name-it":ui.nameIt=id;refresh('[data-gw-nameit-input]');try{window.scrollTo({top:0,behavior:"smooth"})}catch(_){}return;
      case "filter-unnamed":ui.filter.unnamed=!ui.filter.unnamed;refresh();return;
      case "name-cancel":ui.nameIt=null;refresh();return;
      case "name-pick":{const inp=document.querySelector("[data-gw-nameit-input]");if(inp){inp.value=b.getAttribute("data-gw-name");inp.dispatchEvent(new Event("input",{bubbles:true}));inp.focus()}return}
      case "part-edit":{const al=b.getAttribute("data-gw-alloc");ui.editAlloc=ui.editAlloc===al?null:al;refresh();return}
      case "arrived":{const al=b.closest(".gw-assigned")?.dataset.gwAlloc,res=al?G.changeAssigned(id,al,"arrived"):G.receive(id);done(res,"Marked as arrived.");refresh();return}
      case "not-arrived":{const al=b.closest(".gw-assigned")?.dataset.gwAlloc,res=al?G.changeAssigned(id,al,"not-arrived"):G.unreceive(id);done(res,"Back to on its way.");refresh();return}
      case "swap":{const al=b.getAttribute("data-gw-alloc"),sel=document.querySelector('[data-gw-swap="'+al+'"]'),qn=document.querySelector('[data-gw-swapqty="'+al+'"]');if(!sel||!sel.value){ui.notice="Pick the part to swap in.";refresh();return}
        const res=G.swapPart(id,al,sel.value,qn?qn.value:null);if(done(res,res.ok?"Swapped "+res.value.from+" for "+res.value.to+".":""))ui.editAlloc=null;refresh();return}
      case "text-size":{try{localStorage.setItem(TEXT_KEY,b.getAttribute("data-gw-size"))}catch(_){}refresh();return}
      case "post":ui.post=ui.post?null:"en";refresh();return;
      case "post-lang":ui.post=b.getAttribute("data-gw-lang");refresh();return;
      case "copy":{const el=document.querySelector(b.getAttribute("data-gw-copy"));if(el){el.select();try{navigator.clipboard.writeText(el.value).then(()=>{ui.ok="Copied.";refresh()},()=>{})}catch(_){}}return}
      case "fill-preview":{const plan=G.balancedPlan(c.id);ui.fillRig=ui.rigId;ui.fillDraft={...plan.rows.find(x=>x.rigId===ui.rigId),all:plan.moves,cid:c.id};}ui.balancePlan=null;refresh("[data-gw-fill-preview]");return;
      case "fill-cancel":ui.fillRig=null;refresh();return;
      case "fill-apply":{const plan=ui.fillDraft;const picked=Array.from(document.querySelectorAll("[data-gw-fill-item]:checked"),el=>plan.moves[Number(el.dataset.gwFillItem)]);const res=G.applyBalanced(plan.cid,plan.all,picked);if(done(res,res.ok?res.value+" part"+(res.value>1?"s":"")+" assigned.":""))ui.fillRig=null;refresh();return}
      case "balance-review":
      case "balance-preview":{
        if(!c)return;
        ui.fillRig=null;const plan=G.balancedPlan(c.id);
        const selected=new Set(plan.moves.map((mv,i)=>act==="balance-preview"||mv.rigId===id?i:-1).filter(i=>i>=0));
        ui.balancePlan={campaignId:c.id,...plan,selected,swaps:G.exchanges(c.id)};
        if(act==="balance-review"){ui.tab="rigs";ui.rigId=id}
        refresh('[data-gw-balance-preview]');return;
      }
      case "exchange":{
        const p=ui.balancePlan;if(!p||p.campaignId!==c?.id)return;
        if(done(G.applyExchange(c.id,p.swaps[Number(id)]),"Parts exchanged. Preview again to review remaining stock."))ui.balancePlan=null;
        refresh();return;
      }
      case "balance-cancel":ui.balancePlan=null;refresh();return;
      case "balance-apply":{const p=ui.balancePlan;if(!p||p.campaignId!==c?.id)return;const res=G.applyBalanced(p.campaignId,p.moves,p.moves.filter((x,i)=>p.selected.has(i)));if(done(res,res.ok?res.value+" suggested part"+(res.value===1?"":"s")+" assigned.":""))ui.balancePlan=null;refresh();return}
      case "next-slot":{ui.tab="rigs";ui.rigId=id;ui.fillRig=null;ui.form=null;refresh();const row=document.querySelector('.gw-rigdetail .gw-comp[data-gw-slot="'+b.getAttribute("data-gw-slot")+'"]');if(row){row.focus({preventScroll:true});row.scrollIntoView({block:"center"})}return}
      case "next-arrival":{const d=G.donation(id);if(!d)return;ui.tab="donations";ui.filter.status="ALL";ui.filter.cat="";ui.filter.q="";ui.dropoff={donorId:d.donorId,donationId:id};ui.form=null;refresh();const row=document.querySelector('[data-gw-drop-item="'+id+'"]');if(row)row.scrollIntoView({block:"center"});const qty=row&&row.querySelector('[name="qty"]');if(qty)qty.focus({preventScroll:true});return}
      case "test":{const al=b.closest(".gw-assigned")?.dataset.gwAlloc,result=b.dataset.gwResult,res=al?G.changeAssigned(id,al,"test",result):G.setTest(id,result);done(res,b.getAttribute("data-gw-result")==="PASSED"?"Marked as tested OK.":result==="NOT_TESTED"?"Test cleared.":"Marked as failed. It is blocked until it is repaired.");refresh();return}
      case "dropoff":ui.dropoff={donorId:null};ui.form=null;refresh('[data-gw-form="dropoff"] [name="donorId"]');return;
      case "dropoff-cancel":ui.dropoff=null;ui.notice="";refresh();return;
      case "thanks":ui.thanks=ui.thanks===id?null:id;refresh();return;
      case "thanks-lang":ui.thanksLang=b.getAttribute("data-gw-lang");refresh();return;
      case "print-card":printCard(id);return;
      case "copy-summary":{const el=document.querySelector("[data-gw-summary]");if(el){el.select();try{navigator.clipboard.writeText(el.value).then(()=>{ui.ok="Public summary copied.";refresh()},()=>{})}catch(_){}}return}
      case "donation-new":ui.form="donation";ui.editDonation=null;ui.donationDraft=null;ui.dup=false;refresh('[data-gw-form="donation"] [name="donorId"]');return;
      case "donation-edit":{ui.form="donation";ui.editDonation=id;ui.dup=false;ui.donationDraft=null;ui.tab="donations";refresh('[data-gw-form="donation"] [name="model"]');const f=document.querySelector('[data-gw-form="donation"]');if(f&&f.scrollIntoView)f.scrollIntoView({block:"start"});return}
      case "donation-cancel":ui.form=null;ui.editDonation=null;ui.donationDraft=null;ui.dup=false;ui.notice="";refresh();return;
      case "receive":{const d=G.donation(id);if(!d)return;ui.dropoff={donorId:d.donorId,donationId:id};ui.receiveId=null;ui.splitId=null;ui.deleteId=null;refresh();const row=document.querySelector('[data-gw-drop-item="'+id+'"]');if(row)row.scrollIntoView({block:"center"});const qty=row&&row.querySelector('[name="qty"]');if(qty)qty.focus({preventScroll:true});return}
      case "split":ui.splitId=id;ui.receiveId=null;ui.deleteId=null;refresh('[data-gw-form="split"] [name="qty"]');return;
      case "donation-delete":ui.deleteId=id;ui.receiveId=null;ui.splitId=null;refresh();return;
      case "donation-delete-confirm":done(G.removeDonation(id),"Donation deleted.");ui.deleteId=null;refresh();return;
      case "inline-cancel":ui.receiveId=ui.splitId=ui.deleteId=null;ui.notice="";refresh();return;
      case "rig-new":{if(!c)return;const res=G.createRig({campaignId:c.id});if(done(res,res.value?res.value.name+" planned.":"")){ui.rigId=res.value.id;if(b.hasAttribute("data-gw-goto"))ui.tab="rigs"}refresh();return}
      case "rig-edit":ui.rigEdit=true;refresh('[data-gw-form="rig-edit"] [name="name"]');return;
      case "rig-edit-cancel":ui.rigEdit=false;refresh();return;
      case "rig-delete":ui.rigDelete=true;refresh();return;
      case "rig-delete-cancel":ui.rigDelete=false;refresh();return;
      case "rig-delete-confirm":if(done(G.removeRig(ui.rigId),"Rig deleted. Its parts are free again.")){ui.rigId=null;ui.rigDelete=false}refresh();return;
      case "assign":{const slot=b.getAttribute("data-gw-slot"),sel=document.querySelector('[data-gw-pick="'+slot+'"]'),q=document.querySelector('[data-gw-pickqty="'+slot+'"]');if(!sel)return;done(G.allocate(sel.value,ui.rigId,slot,q?q.value:1));refresh();return}
      case "release":done(G.release(id,b.getAttribute("data-gw-alloc")),"Released. The part is free again.");refresh();return;
      case "photo-remove":{const r=G.rig(ui.rigId);if(r)done(G.updateRig(r.id,{photos:r.photos.filter(p=>p.id!==b.getAttribute("data-gw-photo"))}));refresh();return}
      case "donor-new":ui.donorForm={};refresh('[data-gw-form="donor"] [name="name"]');return;
      case "donor-edit":ui.donorForm={id};ui.tab="honour";refresh('[data-gw-form="donor"] [name="name"]');return;
      case "donor-cancel":ui.donorForm=null;ui.notice="";refresh();return;
      case "donor-delete":if(done(G.removeDonor(id),"Removed."))ui.donorForm=null;refresh();return;
    }
  });
  document.addEventListener("change",ev=>{
    const t=ev.target;if(!inPage(t))return;
    if(t.matches("[data-gw-fill-item]")){
      const n=document.querySelectorAll("[data-gw-fill-item]:checked").length,b=document.querySelector('[data-gw-act="fill-apply"]');
      b.disabled=!n;b.textContent="Assign "+n+" part"+(n===1?"":"s");return;
    }
    if(t.matches("[data-gw-include]")&&ui.balancePlan){
      const i=Number(t.dataset.gwInclude),set=ui.balancePlan.selected;
      if(t.checked)set.add(i);else set.delete(i);
      const b=t.closest("[data-gw-balance-preview]").querySelector('[data-gw-act="balance-apply"]');
      const row=t.closest(".gw-balance-rigs>div"),badge=row.querySelector("[data-gw-original]");
      const omitted=row.querySelectorAll("[data-gw-include]:not(:checked)").length;
      badge.textContent=omitted?omitted+" skipped":badge.dataset.gwOriginal;
      b.disabled=!set.size;b.textContent="Assign "+set.size+" suggested part"+(set.size===1?"":"s");return;
    }
    if(t.matches("[data-gw-import]")){readFile(t);return}
    if(t.matches("[data-gw-campaign]")){ui.campaignId=t.value;ui.rigId=null;ui.balancePlan=null;ui.notice="";refresh();return}
    if(t.matches("[data-gw-fcat]")){ui.filter.cat=t.value;refresh();return}
    if(t.matches("[data-gw-fstatus-more]")){ui.filter.status=t.value||"OPEN";refresh();return}
    if(t.matches("[data-gw-dropdonor]")){ui.dropoff={donorId:t.value};refresh();return}
    if(t.matches("[data-gw-drop-on]")){t.closest(".gw-dropitem").classList.toggle("is-on",t.checked);return}
    if(t.matches("[data-gw-category]")){const form=t.closest("form");ui.donationDraft=Object.assign(formValues(form),{category:t.value,helperIds:form.elements.helperId.value?[form.elements.helperId.value]:[]});refresh('[data-gw-form="donation"] [name="category"]');return}
    if(t.matches("[data-gw-mode]")){const r=G.rig(ui.rigId);if(!r)return;const modes=Object.assign({},r.modes);modes[t.getAttribute("data-gw-mode")]=t.value;done(G.updateRig(r.id,{modes}));refresh();return}
    if(t.name==="donorId"&&t.closest('[data-gw-form="donation"]'))t.closest("form").classList.toggle("is-newdonor",t.value==="__new");
  });
  document.addEventListener("input",ev=>{const t=ev.target;if(inPage(t)&&t.matches("[data-gw-nameit-input]")){const d=G.donation(ui.nameIt),out=document.querySelector("[data-gw-nameit-preview]");if(d&&out){const x=Object.assign({},d,splitName(d,t.value));out.innerHTML=tierPillFor(x).replace(/data-gw-act="name-it"/,"disabled")}return}
    if(!inPage(t)||!t.matches("[data-gw-fq]"))return;ui.filter.q=t.value;if(typeof renderDebounced==="function")renderDebounced("[data-gw-fq]",180);else refresh("[data-gw-fq]")});
  document.addEventListener("submit",ev=>{
    const form=ev.target;if(!inPage(form)||!form.matches("[data-gw-form]"))return;ev.preventDefault();
    const kind=form.getAttribute("data-gw-form"),id=form.getAttribute("data-gw-id"),v=formValues(form),c=current();
    if(kind==="service"){
      const group=form.dataset.gwGroup,res=G.saveService(id,group,v);
      if(!res.ok){form.querySelector('[role="status"]').textContent=res.reason;return}
      // Keep drafts in the other open sections when this form refreshes the rig.
      const drafts=Array.from(form.closest(".gw-service").querySelectorAll("details[open] form")).filter(el=>el!==form)
        .map(el=>({group:el.dataset.gwGroup,values:formValues(el)}));
      done(res,"Rig record saved.");refresh();
      for(const draft of drafts){
        const target=Array.from(document.querySelectorAll('[data-gw-form="service"]')).find(el=>el.dataset.gwId===id&&el.dataset.gwGroup===draft.group);
        if(!target)continue;
        target.closest("details").open=true;
        for(const [key,value] of Object.entries(draft.values)){
          const field=target.elements.namedItem(key);
          if(field){if(field.type==="checkbox")field.checked=value;else field.value=value}
        }
      }
      return;
    }
    const links=()=>{const out=[];for(let i=0;i<8;i++){if(v["linkUrl"+i]===undefined)break;if(v["linkUrl"+i])out.push({label:v["linkLabel"+i],url:v["linkUrl"+i]})}return out};
    if(kind==="campaign-new"){const res=G.createCampaign(Object.assign({},v,{links:links()}));if(done(res,"Campaign created.")){ui.campaignNew=false;ui.campaignId=res.value.id;ui.tab="overview"}refresh();return}
    if(kind==="campaign-edit"&&c){const bad=Object.keys(v).filter(k=>/^linkUrl/.test(k)&&v[k]&&!/^https:\/\//i.test(v[k]));if(bad.length){ui.notice="Links must start with https://";refresh();return}if(done(G.updateCampaign(c.id,Object.assign({},v,{links:links()})),"Campaign saved."))ui.campaignEdit=false;refresh();return}
    if(kind==="donation"&&c){
      let donorId=v.donorId;
      if(donorId==="__new"){if(!String(v.newDonor||"").trim()){ui.notice="Type the new person's name.";ui.donationDraft=v;refresh();return}const res=G.createDonor({name:v.newDonor});if(!done(res)){ui.donationDraft=v;refresh();return}donorId=res.value.id}
      const input=Object.assign({},v,{donorId,campaignId:ui.editDonation?(G.donation(ui.editDonation)||{}).campaignId:c.id});
      const prev=ui.editDonation&&G.donation(ui.editDonation);
      input.helperIds=[v.helperId].filter(Boolean).concat(prev?(prev.helperIds||[]).slice(1):[]).filter((x,i,a)=>x!==donorId&&a.indexOf(x)===i);
      delete input.newDonor;delete input.helperId;
      if(input.category!=="RAM"){delete input.ramSticks;delete input.ramStickGb;delete input.ramTotalGb;delete input.ramType}
      const res=ui.editDonation?G.updateDonation(ui.editDonation,input):G.createDonation(input);
      if(done(res,ui.editDonation?"Saved.":"Donation added.")){ui.form=null;ui.editDonation=null;ui.donationDraft=null;ui.dup=false}else{ui.donationDraft=Object.assign({},v,{donorId,helperIds:input.helperIds});if(res&&res.code==="DUPLICATE")ui.dup=true}
      refresh();return;
    }
    if(kind==="name-it"){const d=G.donation(id);if(!d)return;const res=G.updateDonation(id,splitName(d,v.name));if(done(res,res.ok?"Model saved: "+G.label(G.donation(id))+".":""))ui.nameIt=null;refresh();return}
    if(kind==="dropoff"){
      const items=Array.from(form.querySelectorAll("[data-gw-drop-item]")).filter(el=>el.querySelector("[data-gw-drop-on]").checked).map(el=>{const val=n=>{const x=el.querySelector('[name="'+n+'"]');return x?x.value:undefined};
        return {id:el.getAttribute("data-gw-drop-item"),qty:val("qty"),ramStickGb:val("ramStickGb"),manufacturer:val("manufacturer"),model:val("model"),condition:val("condition"),conditionNote:val("conditionNote"),awaitTest:el.querySelector('[name="awaitTest"]').checked}});
      const res=G.receiveDropoff(form.elements.donorId.value,v.date,items);if(done(res,res.ok?res.value+" part"+(res.value>1?"s":"")+" received. Nothing is marked as tested until it passes.":""))ui.dropoff=null;refresh();return}
    if(kind==="receive"){if(done(G.receive(id,v.qty,v.date),"Marked as received."))ui.receiveId=null;refresh();return}
    if(kind==="split"){if(done(G.split(id,v.qty),"Split into two records with the same donor."))ui.splitId=null;refresh();return}
    if(kind==="rig-stage"){const before=(G.rig(id)||{}).status;if(done(G.setRigStatus(id,v.status),"Stage updated.")&&v.status==="ASSEMBLED"&&before!=="ASSEMBLED")celebrate(id,"lit");refresh();return}
    if(kind==="rig-edit"){if(done(G.updateRig(id,{name:v.name,igpu:v.igpu,ramTargetGb:v.ramTargetGb,notes:v.notes,privateNote:v.privateNote}),"Saved."))ui.rigEdit=false;refresh();return}
    if(kind==="photo"){const r=G.rig(id);if(!r)return;if(!/^https:\/\//i.test(String(v.url||"").trim())){ui.notice="A photo link must start with https://";refresh();return}done(G.updateRig(id,{photos:r.photos.concat({label:v.label,url:String(v.url).trim(),consent:!!v.consent})}),"Photo added.");refresh();return}
    if(kind==="deliver"){if(done(G.deliver(id,v.date),"Delivered and archived.")){ui.tab="delivered";celebrate(id,"done")}refresh();return}
    if(kind==="donor"){const prev=id?(G.donor(id)||{}).campaignIds||[]:[],camps=c?(v.member?[...new Set(prev.concat(c.id))]:prev.filter(x=>x!==c.id)):prev;const input={name:v.name,anonymous:!!v.anonymous,roles:v.roles||[],notes:v.notes,credit:v.credit,campaignIds:camps};if(done(id?G.updateDonor(id,input):G.createDonor(input),"Saved."))ui.donorForm=null;refresh();return}
  });

  /* Styles live in goodwill_styles_v1.js (one merged sheet). */

  const style3=document.createElement("style");style3.id="pn-goodwill-style-v6";style3.textContent=`
    .gw-rigimg{display:grid;grid-template-columns:minmax(0,520px) minmax(0,1fr);gap:18px;align-items:start;margin:12px 0 4px;padding:14px;border:1px solid rgba(255,93,108,.35);border-radius:12px;background:rgba(255,93,108,.04)}
    .gw-rigimg img{width:100%;height:auto;border-radius:10px;border:1px solid var(--gw-line);display:block}.gw-rigimg-side{display:grid;gap:12px}.gw-rigimg-side p{margin:0}
    .gw-imgdlg{position:fixed;inset:0;z-index:2000;display:grid;place-items:center;padding:24px;background:rgba(8,6,12,.8);overflow:auto}
    .gw-imgdlg .gw-rigimg{margin:0;width:min(1100px,100%);max-height:calc(100vh - 48px);overflow:auto;background:#100c16;border-color:var(--gw-line)}
    .gw-imgdlg .gw-rigimg img{width:auto;max-width:100%;max-height:calc(100vh - 80px);justify-self:center}.gw-rigimg-side h3{margin:0}
    .gw-imgwait{min-height:240px;display:grid;place-items:center;border:1px dashed var(--gw-line);border-radius:10px}
    .gw-cardlink{justify-self:start;align-self:end;margin-top:auto;font-size:13px}.gw-rigimg-side .gw-seg{justify-self:start;width:auto}
    @media (max-width:720px){.gw-rigimg{grid-template-columns:minmax(0,1fr)}.gw-imgdlg{padding:8px}}
    .gw-share{border:1px solid rgba(255,93,108,.35);background:rgba(255,93,108,.05);border-radius:12px;padding:14px 16px;margin:6px 0 12px;display:grid;gap:10px}.gw-share p{margin:0}
    .gw-fmore{width:auto!important;min-width:0!important;flex:0 0 auto!important;padding:5px 10px;border-radius:999px;font-size:13px;color:var(--gw-soft);background:transparent;border:1px solid var(--gw-line)}.gw-fmore.is-on{color:var(--gw-ink);border-color:rgba(255,93,108,.5)}
    .gw-more-parts summary{cursor:pointer;color:var(--gw-dim);font-size:12.5px;list-style:none}.gw-more-parts summary::-webkit-details-marker{display:none}.gw-more-parts[open] summary{margin-bottom:4px}
    .gw-release{color:var(--gw-dim)!important;font-size:12px;text-decoration-color:rgba(255,255,255,.18)}.gw-release:hover,.gw-release:focus-visible{color:var(--gw-ink)!important}
    .gw-comp .gw-mode{border-color:transparent;color:var(--gw-dim)}.gw-comp .gw-mode:hover,.gw-comp .gw-mode:focus{border-color:var(--gw-line);color:var(--gw-soft)}
  `;document.head.appendChild(style3);
  const style2=document.createElement("style");style2.id="pn-goodwill-style-v5";style2.textContent=`
    /* v5: departments, quantities, logistics, drop-off, readiness */
    .gw-don col.c-part{width:31%}.gw-don col.c-qty{width:11%}.gw-don col.c-from{width:14%}.gw-don col.c-status{width:15%}.gw-don col.c-test{width:9%}.gw-don col.c-rig{width:10%}
    .gw-depttoggle{display:inline-flex;align-items:center;gap:10px;border:0;background:none;color:inherit;cursor:pointer;padding:2px 0;font:inherit;text-align:left}
    .gw-depttoggle[disabled]{cursor:default}.gw-depttoggle[disabled] .gw-caret{opacity:.3}
    .gw-caret{flex:none;width:7px;height:7px;border-right:2px solid var(--gw-soft);border-bottom:2px solid var(--gw-soft);transform:rotate(45deg);margin:0 4px 4px 4px;transition:transform .15s}
    .is-closed .gw-caret{transform:rotate(-45deg);margin-bottom:0}
    .gw-catgroup.is-closed .gw-cathead th{padding-bottom:12px!important}
    .gw-deptstats{float:right;display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px 14px;align-items:baseline;margin-top:6px;font:500 12.5px 'IBM Plex Sans',sans-serif;letter-spacing:0;text-transform:none;color:var(--gw-soft)}
    .gw-deptq{color:var(--gw-dim)}.gw-deptq b{color:var(--gw-ink);font-weight:600}.gw-q{color:var(--gw-dim);font-size:.9em;margin-left:1px}
    .gw-groupby{display:inline-flex;gap:6px}.gw-deptbar{display:flex;justify-content:flex-end;align-items:center;gap:12px;margin-top:-6px}.gw-deptbar>.gw-dim{margin-right:auto;font-size:12.5px}.gw-deptbar .gw-link[disabled]{opacity:.35;cursor:default;text-decoration:none}
    .gw-flags{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0 2px}
    .gw-flag{display:inline-block;padding:0 7px;border-radius:5px;font:600 11px/1.6 'IBM Plex Sans',sans-serif;border:1px solid}
    .gw-flag.f-warn{color:var(--gw-pend);border-color:rgba(242,201,76,.4);background:rgba(242,201,76,.07)}.gw-flag.f-bad{color:var(--gw-miss);border-color:rgba(255,93,108,.45);background:rgba(255,93,108,.08)}.gw-flag.f-dim{color:var(--gw-dim);border-color:var(--gw-line2);font-weight:500}
    .gw-log{display:block;margin-top:4px;font-size:12px;color:var(--gw-soft)}
    .gw-coming .gw-days{display:grid;grid-template-columns:repeat(auto-fill,minmax(560px,1fr));gap:12px 18px}
    .gw-day{border:1px solid var(--gw-line);border-radius:10px;padding:10px 14px 4px;background:rgba(0,0,0,.14)}
    .gw-day-h{display:flex;gap:10px;align-items:baseline;margin-bottom:4px}.gw-day-h b{font-weight:600}
    .gw-day-list{list-style:none;margin:0;padding:0}.gw-day-list li{display:grid;grid-template-columns:minmax(120px,170px) minmax(0,1fr) auto;gap:12px;padding:7px 0;border-top:1px solid var(--gw-line);font-size:13px;align-items:baseline}
    .gw-day-who{font-weight:600}.gw-day-what{color:var(--gw-soft)}.gw-day-how{color:var(--gw-dim);font-size:12px;white-space:nowrap}
    .gw-statrow .is-warn b{color:var(--gw-pend)}.gw-warnsum{color:#f3dca8!important}
    .gw-drop .gw-grid{max-width:720px}
    .gw-dropitems{display:grid;gap:8px;margin-top:14px}
    .gw-dropitem{display:grid;grid-template-columns:26px minmax(220px,1.4fr) 92px 92px minmax(100px,.7fr) minmax(140px,1fr) 150px minmax(130px,1fr) auto;gap:10px;align-items:end;padding:10px 12px;border:1px solid var(--gw-line);border-radius:10px;transition:border-color .15s,background .15s}
    .gw-dropitem.is-on{border-color:rgba(62,207,126,.5);background:rgba(62,207,126,.05)}
    .gw-dropitem:not(.is-on) .gw-dropf{opacity:.45}
    .gw-dropon{align-self:center}.gw-dropon input{width:18px;height:18px}
    .gw-dropname{display:flex;gap:10px;align-items:center;min-width:0;align-self:center}.gw-dropname b{font-weight:600}.gw-dropname .gw-comp-ico{--c:var(--gw-pend);width:26px;height:26px}.gw-dropmeta{display:block;font-size:12px}
    .gw-dropf{display:grid;gap:3px;font-size:11.5px;color:var(--gw-dim);min-width:0}.gw-dropf input,.gw-dropf select{padding:5px 8px;font-size:13px}.gw-dropf.gw-tick{align-self:center;white-space:nowrap}
    .gw-rigfacts{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:12px;color:var(--gw-dim)}.gw-rigfacts b{color:var(--gw-ink);font-variant-numeric:tabular-nums;font-weight:600}
    .gw-ladder{list-style:none;margin:0;padding:0}.gw-ladder li{display:flex;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid var(--gw-line);font-size:13px;color:var(--gw-soft)}.gw-ladder b{font-variant-numeric:tabular-nums;color:var(--gw-ink)}.gw-ladder i{font-style:normal}
    .gw-gates{display:grid;gap:6px}.gw-gate{display:grid;gap:2px;padding:8px 10px;border-radius:8px;border-left:3px solid var(--gw-miss);background:rgba(255,255,255,.03);font-size:13px}.gw-gate.is-yes{border-left-color:var(--gw-have)}.gw-gate.is-yes b{color:#a6ecc4}.gw-gate span{color:var(--gw-dim);font-size:12px}
    .gw-credit{margin:0;color:var(--gw-soft);font-size:13px}
    .gw-dupok{color:#f3dca8!important}
    @media (max-width:1500px){.gw-dropitem{grid-template-columns:26px minmax(0,1fr) 92px 92px;align-items:center}.gw-dropitem .gw-dropf:nth-of-type(n+3){grid-column:span 1}.gw-dropname{grid-column:2/-1}.gw-dropitem>.gw-dropf{grid-column:auto}}
    @media (max-width:1280px){.gw-coming .gw-days{grid-template-columns:minmax(0,1fr)}}
    @media (max-width:720px){.gw-day-list li{grid-template-columns:minmax(0,1fr)}.gw-day-how{white-space:normal}
      .gw-deptstats{float:none;justify-content:flex-start;margin:6px 0 0}.gw-deptbar{flex-wrap:wrap}
      .gw-dropitem{grid-template-columns:26px minmax(0,1fr)}.gw-dropitem>.gw-dropf{grid-column:1/-1}.gw-dropname{grid-column:2}
      .gw-rigcard .gw-dots,.gw-rigcard .gw-track,.gw-rigcard .gw-qual{display:none}.gw-rigcard{padding:10px 14px;gap:5px}
      .gw-don colgroup{display:none}}
  `;document.head.appendChild(style2);

  globalThis.PN_GOODWILL_UI=Object.freeze({render:renderGoodwill,state:ui});
})();

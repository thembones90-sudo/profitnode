"use strict";
(function installGoodwillPage(){
  if(typeof ROUTES==="undefined"||typeof Store==="undefined"||typeof document==="undefined"||!globalThis.PN_GOODWILL||globalThis.PN_GOODWILL_UI)return;
  const G=globalThis.PN_GOODWILL;
  const TABS=[["overview","Overview"],["donations","Donations"],["rigs","Rigs"],["honour","Hall of honour"],["delivered","Delivered"]];
  const ui={tab:"overview",campaignId:null,notice:"",ok:"",form:null,editDonation:null,donationDraft:null,filter:{status:"OPEN",cat:"",q:""},receiveId:null,splitId:null,deleteId:null,rigId:null,rigEdit:false,rigDelete:false,donorForm:null,campaignEdit:false,campaignNew:false,importPreview:null,importRaw:null,summary:false,deliverOpen:false};
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const opt=(list,cur)=>list.map(([k,l])=>'<option value="'+attr(k)+'"'+(k===cur?" selected":"")+">"+esc(l)+"</option>").join("");
  const heart='<svg class="gw-heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3 4.6 13.2a4.7 4.7 0 0 1 0-6.7 4.6 4.6 0 0 1 6.6 0l.8.8.8-.8a4.6 4.6 0 0 1 6.6 0 4.7 4.7 0 0 1 0 6.7L12 20.3Z"/></svg>';
  const STAGE={tested:["Tested","ok"],received:["Received","here"],pledged:["Pledged","wait"],blocked:["Blocked","bad"]};
  const stageChip=s=>s?'<span class="gw-chip gw-'+STAGE[s][1]+'">'+STAGE[s][0]+"</span>":"";
  const statusTone={POTENTIAL:"dim",PLEDGED:"wait",ARRANGED:"wait",IN_TRANSIT:"wait",RECEIVED:"here",DEFERRED:"dim",DECLINED:"dim"};
  const testTone={NOT_TESTED:"dim",PENDING:"dim",PASSED:"ok",FAILED:"bad",REPAIR:"bad"};
  const fmtDate=d=>{if(!d)return "";const t=new Date(d+"T12:00:00");return Number.isNaN(t.getTime())?d:t.toLocaleDateString(undefined,{day:"numeric",month:"short"})};
  const qtyText=d=>{const u=G.units(d);if(d.category==="RAM")return G.ramLabel(d);return u==null?(d.qtyNote||"Quantity unknown"):String(u)+(d.qtyNote?" · "+d.qtyNote:"")};
  const partName=d=>esc(G.label(d))+(d.category==="RAM"&&G.ramLabel(d)?' <span class="gw-dim">'+esc(G.ramLabel(d))+"</span>":"");

  function current(){
    const list=G.campaigns();if(!list.length)return null;
    let c=ui.campaignId&&G.campaign(ui.campaignId);if(!c)c=G.activeCampaign();ui.campaignId=c&&c.id;return c;
  }
  function done(res,okText){if(res&&res.ok){ui.notice="";ui.ok=okText||"";return true}ui.ok="";ui.notice=res&&res.reason||"Not saved.";return false}

  function tabs(c){
    const list=G.campaigns().slice().sort((a,b)=>String(b.startedAt).localeCompare(String(a.startedAt)));
    return '<nav class="gw-tabs" aria-label="GOODWILL sections">'+TABS.map(([k,l])=>'<button type="button" class="gw-tab'+(ui.tab===k?" is-on":"")+'" data-gw-tab="'+k+'"'+(ui.tab===k?' aria-current="page"':"")+">"+l+"</button>").join("")
      +'<span class="gw-tabs-end">'+(list.length>1?'<label class="gw-campsel"><span>Campaign</span><select data-gw-campaign>'+list.map(x=>'<option value="'+attr(x.id)+'"'+(c&&x.id===c.id?" selected":"")+">"+esc(x.name)+(x.status==="COMPLETED"?" (completed)":"")+"</option>").join("")+"</select></label>":"")
      +'<button type="button" class="gw-btn gw-quiet" data-gw-act="campaign-new">New campaign</button></span></nav>';
  }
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
  function emptyState(){
    return '<div class="gw-card gw-empty"><div class="gw-empty-mark">'+heart+'</div><h2>No campaign yet</h2><p>GOODWILL keeps its own parts, rigs and donors, apart from the shop\'s money and stock.</p><div class="gw-actions"><button type="button" class="gw-btn gw-main" data-gw-act="campaign-new">Start a campaign</button><label class="gw-btn gw-quiet gw-file">Import a campaign file<input type="file" accept=".json,application/json" data-gw-import hidden></label></div></div>'
      +(ui.campaignNew?campaignForm(null):"")+importPanel();
  }

  function count(v,unknown,ram){if(!v&&!unknown)return '<span class="gw-zero">0</span>';return esc(v)+(ram?"GB":"")+(unknown?'<span class="gw-dim">+?</span>':"")}
  function overview(c){
    const m=G.campaignModel(c.id),k=m.counts;
    const goal='<div class="gw-goal"><span>Goal <b>'+c.goalPrimary+'</b> computers</span><span>Stretch <b>'+c.goalStretch+"</b></span>"+(k.planned<c.goalPrimary?'<span class="gw-dim">'+(c.goalPrimary-k.planned)+" more rig"+(c.goalPrimary-k.planned===1?"":"s")+" to plan for the goal</span>":"")+"</div>";
    const stats='<div class="gw-statrow gw-big">'+[["Planned",k.planned],["Assembled",k.assembled],["Tested",k.tested],["Delivered",k.delivered],["Donors",m.donorCount]].map(([l,v])=>"<span><b>"+v+"</b>"+l+"</span>").join("")+"</div>";
    const hero='<section class="gw-card gw-hero"><div class="gw-hero-id"><span class="gw-kicker">'+esc(G.CAMPAIGN_STATUSES.find(x=>x[0]===c.status)[1])+" campaign · since "+esc(fmtDate(c.startedAt))+'</span><h2>'+esc(c.name)+"</h2>"+goal+"</div>"+stats+"</section>";
    const short=m.shortages.length?m.shortages.map(s=>{
      const have=s.covered?'<span class="gw-dim">'+(s.ram?s.covered+"GB":s.covered)+" waiting to be assigned"+(s.unknownQty?" (quantity not confirmed)":"")+"</span>":"";
      const extra=[s.unresolved.length?"Offered, stick layout unknown: "+s.unresolved.map(x=>x.label).join(", "):"",s.deferred.length?"Deferred offers: "+s.deferred.map(x=>x.label).join(", "):"",s.potential.length?"Possible: "+s.potential.map(x=>x.label).join(", "):"",s.repair.length?"Needs repair first: "+s.repair.map(x=>x.label).join(", "):""].filter(Boolean);
      return '<li class="'+(s.gap?"is-gap":"is-covered")+'"><b>'+esc(s.l)+'</b><span class="gw-dim">'+esc(s.rigs.join(", "))+'</span><span class="gw-short-n">'+(s.gap?(s.ram?s.gap+"GB":s.gap)+" short":"covered")+"</span>"+(have||extra.length?'<div class="gw-note">'+[have].concat(extra.map(esc)).filter(Boolean).join("<br>")+"</div>":"")+"</li>";
    }).join(""):'<li class="is-covered">Every required part of every planned rig is assigned.</li>';
    const cov='<table class="gw-table gw-cov"><thead><tr><th>Part</th><th title="Needed by planned rigs">Needed</th><th>Possible</th><th>Pledged</th><th>Received</th><th>Tested OK</th><th>Assigned</th></tr></thead><tbody>'
      +m.coverage.map(r=>'<tr><th scope="row">'+esc(r.l)+"</th><td>"+count(r.need,false,r.ram)+"</td><td>"+count(r.potential,r.unknown.potential,r.ram)+"</td><td>"+count(r.pledged,r.unknown.pledged,r.ram)+"</td><td>"+count(r.received,r.unknown.received,r.ram)+"</td><td>"+count(r.tested,r.unknown.tested,r.ram)+"</td><td>"+count(r.allocated,r.unknown.allocated,r.ram)+"</td></tr>").join("")+"</tbody></table>";
    const item=(d,when)=>{const dn=G.donor(d.donorId);return "<li><span>"+partName(d)+(d.category!=="RAM"&&G.units(d)>1?" ×"+G.units(d):"")+'</span><span class="gw-dim">'+esc(G.donorName(dn))+(when?" · "+esc(when):"")+"</span></li>"};
    const upcoming=[].concat(m.incoming.map(d=>({d,when:d.dispatchDate?"sent "+fmtDate(d.dispatchDate):G.METHOD_LABEL[d.method],sort:d.dispatchDate||"9"})),m.collections.map(d=>({d,when:"collect "+fmtDate(d.collectionDate),sort:d.collectionDate}))).sort((a,b)=>a.sort.localeCompare(b.sort));
    const col=(t,list,empty)=>'<section class="gw-card"><h3>'+t+' <span class="gw-count">'+list.length+'</span></h3>'+(list.length?'<ul class="gw-list">'+list.join("")+"</ul>":'<p class="gw-dim">'+empty+"</p>")+"</section>";
    const un=m.unallocated.map(x=>{const dn=G.donor(x.d.donorId);return '<li><span>'+partName(x.d)+'</span><span class="gw-dim">'+[x.free==null?"quantity unknown":x.free>1?x.free+" free":"",esc(G.donorName(dn)),esc(G.STATUS_LABEL[x.d.status])].filter(Boolean).join(" · ")+"</span></li>"});
    const links=(c.links||[]).length?'<div class="gw-links">'+c.links.map(l=>'<a href="'+attr(l.url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.label||l.url)+"</a>").join("")+"</div>":"";
    const tools='<section class="gw-card gw-tools"><h3>Campaign</h3>'+links+'<div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="campaign-edit">Edit campaign</button><label class="gw-btn gw-quiet gw-file">Import a campaign file<input type="file" accept=".json,application/json" data-gw-import hidden></label><button type="button" class="gw-btn gw-quiet" data-gw-act="summary">'+(ui.summary?"Hide":"Show")+" public summary</button></div>"
      +(ui.summary?'<p class="gw-dim">Names of anonymous donors, private notes and recipients are never in this text. Photos appear only with consent.</p><textarea class="gw-summary" readonly rows="12" data-gw-summary>'+esc(G.publicSummary(c.id))+'</textarea><div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="copy-summary">Copy</button></div>':"")+"</section>";
    return (ui.campaignEdit?campaignForm(c):"")+importPanel()+hero
      +'<div class="gw-cols2"><section class="gw-card"><h3>Shortages <span class="gw-count">'+m.shortages.filter(s=>s.gap).length+'</span></h3><p class="gw-dim">Worked out from the planned rigs and the parts assigned to them. Optional extras never count.</p><ul class="gw-short">'+short+'</ul></section><section class="gw-card"><h3>Coverage</h3><p class="gw-dim">Pledged parts are not here yet. Only received parts that passed their test count as tested.</p>'+cov+"</section></div>"
      +'<div class="gw-cols3">'+col("Coming up",upcoming.map(x=>item(x.d,x.when)),"No shipments or collections planned.")+col("Waiting for a test",m.awaitingTest.map(d=>item(d,G.TEST_LABEL[d.test])),"Nothing received is waiting for a test.")+col("Needs repair",m.repair.map(d=>item(d,G.REPAIR_LABEL[d.repair]+" · "+G.STATUS_LABEL[d.status])),"Nothing needs repair.")+"</div>"
      +col("Not assigned to a rig",un,"Every usable part is assigned.")+tools;
  }

  function donorOptions(cur){return G.donors().slice().sort((a,b)=>G.donorName(a).localeCompare(G.donorName(b))).map(d=>'<option value="'+attr(d.id)+'"'+(d.id===cur?" selected":"")+">"+esc(G.donorName(d))+(d.anonymous&&d.name?" ("+esc(d.name)+")":"")+"</option>").join("")}
  function suggestions(){
    const H=typeof HardwareCatalog!=="undefined"?HardwareCatalog:null;if(!H)return "";
    const dl=(id,list)=>list&&list.length?'<datalist id="'+id+'">'+list.slice(0,1500).map(x=>'<option value="'+attr([x.brand,x.model].filter(Boolean).join(" "))+'">').join("")+"</datalist>":"";
    return dl("gw-dl-CPU",H.cpus)+dl("gw-dl-GPU",H.gpus)+dl("gw-dl-MOBO",H.boards);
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
      +'<label>How it gets here<select name="method">'+opt(G.METHODS,d.method)+'</select></label><label>Dispatch date<input type="date" name="dispatchDate" value="'+attr(d.dispatchDate)+'"></label><label>Collection date<input type="date" name="collectionDate" value="'+attr(d.collectionDate)+'"></label><label>Received on<input type="date" name="receivedDate" value="'+attr(d.receivedDate)+'"></label>'
      +'<label class="gw-wide">Notes<textarea name="notes" rows="2" maxlength="2000">'+esc(d.notes)+"</textarea></label></div>"
      +'<div class="gw-actions"><button type="submit" class="gw-btn gw-main">'+(editing?"Save":"Add donation")+'</button><button type="button" class="gw-btn gw-quiet" data-gw-act="donation-cancel">Cancel</button></div>'+suggestions()+"</form>";
  }
  const OPEN=new Set(["PLEDGED","ARRANGED","IN_TRANSIT","RECEIVED"]);
  function donationsView(c){
    const f=ui.filter,all=G.campaignDonations(c.id),q=f.q.trim().toLowerCase();
    const list=all.filter(d=>(f.status==="ALL"||(f.status==="OPEN"?OPEN.has(d.status):d.status===f.status))&&(!f.cat||d.category===f.cat)&&(!q||(G.label(d)+" "+d.specs+" "+d.notes+" "+G.donorName(G.donor(d.donorId))).toLowerCase().includes(q)))
      .sort((a,b)=>G.CATEGORIES.findIndex(x=>x[0]===a.category)-G.CATEGORIES.findIndex(x=>x[0]===b.category)||G.label(a).localeCompare(G.label(b)));
    const chips=[["OPEN","Confirmed"],["ALL","All"]].concat(G.STATUSES).map(([k,l])=>{const n=k==="ALL"?all.length:k==="OPEN"?all.filter(d=>OPEN.has(d.status)).length:all.filter(d=>d.status===k).length;return '<button type="button" class="gw-fchip'+(f.status===k?" is-on":"")+'" data-gw-fstatus="'+k+'">'+esc(l)+" <span>"+n+"</span></button>"}).join("");
    const rigName=id=>{const r=G.rig(id);return r?r.name:"?"};
    const rows=list.map(d=>{
      const dn=G.donor(d.donorId),helpers=(d.helperIds||[]).map(h=>G.donorName(G.donor(h))),u=G.units(d),rec=d.receivedQty||0;
      const assigned=(d.allocations||[]).map(a=>esc(rigName(a.rigId))+(a.qty>1?" ×"+a.qty:"")).join(", ");
      const dates=[d.dispatchDate?"sent "+fmtDate(d.dispatchDate):"",d.collectionDate?"collect "+fmtDate(d.collectionDate):"",d.receivedDate?"arrived "+fmtDate(d.receivedDate):""].filter(Boolean).join(" · ");
      const partial=d.status!=="RECEIVED"&&rec>0?' <span class="gw-dim">'+rec+(u?" of "+u:"")+" here</span>":"";
      const inline=ui.receiveId===d.id?'<form class="gw-inline" data-gw-form="receive" data-gw-id="'+attr(d.id)+'"><label>How many arrived<input type="number" min="1" name="qty" value="'+attr(u==null?1:Math.max(1,u-rec))+'"></label><label>On<input type="date" name="date" value="'+attr(new Date().toISOString().slice(0,10))+'"></label><button type="submit" class="gw-btn gw-main">Mark received</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></form>'
        :ui.splitId===d.id?'<form class="gw-inline" data-gw-form="split" data-gw-id="'+attr(d.id)+'"><label>Split off how many<input type="number" min="1" name="qty" value="1"></label><span class="gw-dim">Use this when units of one donation differ, e.g. one fan failed its test.</span><button type="submit" class="gw-btn gw-main">Split</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></form>'
        :ui.deleteId===d.id?'<div class="gw-inline"><span>Delete this donation record?</span><button type="button" class="gw-btn gw-danger" data-gw-act="donation-delete-confirm" data-gw-id="'+attr(d.id)+'">Delete</button><button type="button" class="gw-btn gw-quiet" data-gw-act="inline-cancel">Cancel</button></div>':"";
      return '<tr data-gw-donation="'+attr(d.id)+'"><td><span class="gw-cat">'+esc(G.CAT_LABEL[d.category])+"</span>"+partName(d)+(d.specs?'<div class="gw-dim">'+esc(d.specs)+"</div>":"")+(d.condition!=="UNKNOWN"||d.conditionNote?'<div class="gw-dim">'+[d.condition!=="UNKNOWN"?esc(G.CONDITION_LABEL[d.condition]):"",esc(d.conditionNote)].filter(Boolean).join(": ")+"</div>":"")+"</td>"
        +"<td>"+esc(d.category==="RAM"?(u?u+" stick"+(u>1?"s":""):"Layout unknown"):qtyText(d)||"1")+"</td>"
        +"<td>"+esc(G.donorName(dn))+(helpers.length?'<div class="gw-dim">with '+esc(helpers.join(", "))+"</div>":"")+"</td>"
        +'<td><span class="gw-chip gw-'+statusTone[d.status]+'">'+esc(G.STATUS_LABEL[d.status])+"</span>"+partial+(dates?'<div class="gw-dim">'+esc(dates)+"</div>":"")+"</td>"
        +'<td><span class="gw-chip gw-'+testTone[d.test]+'">'+esc(G.TEST_LABEL[d.test])+"</span>"+(d.repair!=="NONE"?'<div class="gw-dim">'+esc(G.REPAIR_LABEL[d.repair])+"</div>":"")+"</td>"
        +"<td>"+(assigned||'<span class="gw-dim">—</span>')+"</td>"
        +'<td class="gw-rowact"><button type="button" class="gw-link" data-gw-act="donation-edit" data-gw-id="'+attr(d.id)+'">Edit</button>'+(d.status!=="RECEIVED"&&d.status!=="DECLINED"?'<button type="button" class="gw-link" data-gw-act="receive" data-gw-id="'+attr(d.id)+'">Arrived</button>':"")+(u>1?'<button type="button" class="gw-link" data-gw-act="split" data-gw-id="'+attr(d.id)+'">Split</button>':"")+'<button type="button" class="gw-link gw-link-bad" data-gw-act="donation-delete" data-gw-id="'+attr(d.id)+'">Delete</button></td></tr>'
        +(inline?'<tr class="gw-inline-row"><td colspan="7">'+inline+"</td></tr>":"");
    }).join("");
    return (ui.form==="donation"?donationForm(c):"")
      +'<div class="gw-bar"><button type="button" class="gw-btn gw-main" data-gw-act="donation-new">Add a donation</button><div class="gw-fchips">'+chips+'</div><select data-gw-fcat aria-label="Part"><option value="">All parts</option>'+opt(G.CATEGORIES,f.cat)+'</select><input type="search" data-gw-fq placeholder="Search" value="'+attr(f.q)+'" aria-label="Search donations"></div>'
      +'<div class="gw-card gw-flush"><table class="gw-table gw-don"><thead><tr><th>Part</th><th>Qty</th><th>From</th><th>Status</th><th>Test</th><th>Rig</th><th></th></tr></thead><tbody>'+(rows||'<tr><td colspan="7" class="gw-dim">No donations match.</td></tr>')+"</tbody></table></div>";
  }

  function rigCard(m,sel){
    const r=m.rig,req=m.required.length,filled=req-m.missing.length;
    return '<button type="button" class="gw-rigcard'+(sel?" is-on":"")+(r.status==="DELIVERED"?" is-done":"")+'" data-gw-rig="'+attr(r.id)+'"><span class="gw-rigname">'+esc(r.name)+'</span><span class="gw-dim">'+esc(G.RIG_STATUS_LABEL[r.status])+"</span>"
      +(r.status==="DELIVERED"?"":'<span class="gw-meter" aria-label="'+filled+" of "+req+' required parts assigned"><i style="width:'+(req?Math.round(filled/req*100):0)+'%"></i></span><span class="gw-dim">'+filled+" of "+req+" required parts"+(m.missing.length?" · missing "+esc(m.missing.map(s=>s.l).join(", ")):"")+"</span>")+"</button>";
  }
  function checklist(m,list){
    const items=list==="assembly"?m.asmItems:m.testItems,locked=m.rig.status==="DELIVERED";
    return '<ol class="gw-check">'+items.map(x=>'<li><span>'+esc(x.l)+'</span><span class="gw-seg" role="group" aria-label="'+attr(x.l)+'">'+[["PASS","Pass"],["FAIL","Fail"],["NA","N/A"]].map(([k,l])=>'<button type="button" class="gw-segb gw-s-'+k.toLowerCase()+'"'+(locked?" disabled":"")+' data-gw-check="'+list+'" data-gw-key="'+x.k+'" data-gw-state="'+k+'" aria-pressed="'+(x.s===k)+'">'+l+"</button>").join("")+"</span></li>").join("")+"</ol>";
  }
  function rigDetail(m){
    const r=m.rig,locked=r.status==="DELIVERED";
    if(locked)return deliveredCard(r,true);
    const slotRow=s=>{
      const items=s.items.map(x=>{const dn=G.donor(x.d.donorId);return '<div class="gw-assigned"><span>'+partName(x.d)+(x.a.qty>1?" ×"+x.a.qty:"")+' <span class="gw-dim">· '+esc(G.donorName(dn))+"</span></span>"+(s.multi?stageChip(x.st.stage):"")+'<button type="button" class="gw-link" data-gw-act="release" data-gw-id="'+attr(x.d.id)+'" data-gw-alloc="'+attr(x.a.id)+'">Release</button></div>'}).join("");
      const cands=G.candidatesFor(r.id,s.k).filter(x=>s.multi||!s.items.some(y=>y.d.id===x.d.id)),can=s.multi||!s.items.length;
      const pickId="gw-pick-"+s.k;
      const pick=can&&cands.length?'<span class="gw-assign"><select id="'+pickId+'" data-gw-pick="'+s.k+'" aria-label="Assign a '+attr(s.l.toLowerCase())+'">'+cands.map(x=>'<option value="'+attr(x.d.id)+'">'+esc(G.label(x.d))+(x.d.category==="RAM"?" "+esc(G.ramLabel(x.d)):"")+" · "+esc(G.donorName(G.donor(x.d.donorId)))+" · "+esc(G.STATUS_LABEL[x.d.status])+(x.known?(x.free>1?" · "+x.free+" free":""):" · quantity unknown")+"</option>").join("")+"</select>"+(s.multi?'<input type="number" min="1" value="'+(s.k==="RAM"?2:1)+'" data-gw-pickqty="'+s.k+'" aria-label="How many">':"")+'<button type="button" class="gw-btn gw-quiet" data-gw-act="assign" data-gw-slot="'+s.k+'">Assign</button></span>':"";
      const mode='<select class="gw-mode" data-gw-mode="'+s.k+'" aria-label="'+attr(s.l)+' needed">'+(s.k==="GPU"?'<option value="AUTO"'+(!r.modes.GPU||r.modes.GPU==="AUTO"?" selected":"")+">Auto ("+(s.mode==="REQUIRED"?"required":"optional")+")</option>":"")+[["REQUIRED","Required"],["OPTIONAL","Optional"],["OFF","Not needed"]].map(([k,l])=>'<option value="'+k+'"'+((r.modes[s.k]||(s.k==="GPU"?"AUTO":G.SLOT[s.k].mode))===k?" selected":"")+">"+l+"</option>").join("")+"</select>";
      const state=s.mode==="REQUIRED"?(s.satisfied?stageChip(s.stage):'<span class="gw-chip gw-bad">Missing</span>'):s.mode==="OFF"?'<span class="gw-dim">Not needed</span>':'<span class="gw-dim">Optional</span>';
      return '<tr class="gw-slot gw-mode-'+s.mode.toLowerCase()+(s.mode==="REQUIRED"&&!s.satisfied?" is-missing":"")+'" data-gw-slot="'+s.k+'"><th scope="row">'+esc(s.l)+(s.k==="RAM"?'<div class="gw-dim">'+(s.gb||0)+" of "+r.ramTargetGb+"GB</div>":"")+"</th><td>"+state+"</td><td>"+(items||(s.note&&s.mode==="REQUIRED"?'<span class="gw-dim">'+esc(s.note)+"</span>":""))+pick+(!pick&&can&&s.mode==="REQUIRED"&&!s.items.length?'<span class="gw-dim">'+(s.note&&s.k==="RAM"?" · ":"")+"None free in this campaign</span>":"")+"</td><td>"+mode+"</td></tr>";
    };
    const warn=m.warnings.length?'<ul class="gw-warn">'+m.warnings.map(w=>'<li class="gw-w-'+w.level+'">'+esc(w.text)+"</li>").join("")+"</ul>":'<p class="gw-dim">No compatibility problems found in what is known.</p>';
    const stageOpts=G.RIG_STATUSES.filter(([k])=>k!=="DELIVERED").map(([k,l])=>'<option value="'+k+'"'+(k===r.status?" selected":"")+">"+l+"</option>").join("");
    const edit=ui.rigEdit?'<form class="gw-form gw-sub" data-gw-form="rig-edit" data-gw-id="'+attr(r.id)+'"><div class="gw-grid"><label>Name<input name="name" maxlength="80" value="'+attr(r.name)+'"></label><label>Integrated graphics<select name="igpu">'+opt([["AUTO","Work it out from the CPU"],["YES","Works, no card needed"],["NO","None, a card is needed"]],r.igpu)+'</select></label><label>RAM target (GB)<input type="number" min="1" name="ramTargetGb" value="'+attr(r.ramTargetGb)+'"></label><label class="gw-wide">Notes<textarea name="notes" rows="3" maxlength="3000">'+esc(r.notes)+'</textarea></label><label class="gw-wide">Private note (never exported or shown in the public summary)<textarea name="privateNote" rows="2" maxlength="2000">'+esc(r.privateNote)+'</textarea></label></div><div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save</button><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-edit-cancel">Cancel</button></div></form>':"";
    const ready=m.partsTested&&m.testsDone,head='<div class="gw-righead"><div><span class="gw-kicker">'+esc(G.RIG_STATUS_LABEL[r.status])+"</span><h2>"+esc(r.name)+'</h2><p class="gw-dim">'+m.required.length+" required parts · "+(m.required.length-m.missing.length)+" assigned · "+m.required.filter(s=>s.satisfied&&s.stage!=="pledged").length+" received · "+m.required.filter(s=>s.stage==="tested").length+" tested · graphics: "+esc(m.igpu.value===true?"integrated":m.igpu.value===false?"card needed":"card needed unless confirmed")+"</p></div>"
      +'<form class="gw-stage" data-gw-form="rig-stage" data-gw-id="'+attr(r.id)+'"><label>Stage<select name="status">'+stageOpts+'</select></label><button type="submit" class="gw-btn gw-quiet">Set</button></form></div>';
    const photos='<section class="gw-sub"><h3>Photos</h3>'+(r.photos.length?'<ul class="gw-list">'+r.photos.map(ph=>'<li><a href="'+attr(ph.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.label||"Photo")+'</a><span class="gw-dim">'+(ph.consent?"Consent for public sharing":"Private")+'</span><button type="button" class="gw-link gw-link-bad" data-gw-act="photo-remove" data-gw-photo="'+attr(ph.id)+'">Remove</button></li>').join("")+"</ul>":"")
      +'<form class="gw-inline" data-gw-form="photo" data-gw-id="'+attr(r.id)+'"><input name="label" maxlength="120" placeholder="Label" aria-label="Photo label"><input name="url" maxlength="500" placeholder="https:// link to the photo" aria-label="Photo link"><label class="gw-tick"><input type="checkbox" name="consent"> Consent for public sharing</label><button type="submit" class="gw-btn gw-quiet">Add photo</button></form></section>';
    const deliver='<section class="gw-sub gw-deliver"><h3>Delivery</h3>'+(ready&&m.canDeliver?'<form class="gw-inline" data-gw-form="deliver" data-gw-id="'+attr(r.id)+'"><label>Delivered on<input type="date" name="date" value="'+attr(new Date().toISOString().slice(0,10))+'"></label><button type="submit" class="gw-btn gw-main">Deliver and archive</button><span class="gw-dim">The final parts and donors are frozen in the Delivered archive.</span></form>'
      :'<p class="gw-dim">Delivery opens when the rig is assembled, every required part is received and passed its test, and the testing checklist is complete'+(m.testsFailed?" ("+m.testsFailed+" check failed)":"")+".</p>")
      +(ui.rigDelete?'<div class="gw-inline"><span>Delete '+esc(r.name)+"? Its parts go back to the free pool.</span><button type=\"button\" class=\"gw-btn gw-danger\" data-gw-act=\"rig-delete-confirm\">Delete</button><button type=\"button\" class=\"gw-btn gw-quiet\" data-gw-act=\"rig-delete-cancel\">Cancel</button></div>":'<div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-act="rig-edit">Edit rig</button><button type="button" class="gw-btn gw-danger" data-gw-act="rig-delete">Delete rig</button></div>')+"</section>";
    return '<section class="gw-card gw-rigdetail" data-gw-rig-detail="'+attr(r.id)+'">'+head+edit+(r.notes?'<p class="gw-notes">'+esc(r.notes)+"</p>":"")
      +'<table class="gw-table gw-slots"><thead><tr><th>Part</th><th>State</th><th>Assigned</th><th>Needed</th></tr></thead><tbody>'+m.slots.filter(s=>s.mode!=="OFF").map(slotRow).join("")+"</tbody></table>"
      +(m.slots.some(s=>s.mode==="OFF")?'<details class="gw-off"><summary>Not needed for this rig ('+m.slots.filter(s=>s.mode==="OFF").length+')</summary><table class="gw-table gw-slots"><tbody>'+m.slots.filter(s=>s.mode==="OFF").map(slotRow).join("")+"</tbody></table></details>":"")
      +'<section class="gw-sub"><h3>Compatibility</h3>'+warn+"</section>"
      +'<div class="gw-cols2"><section class="gw-sub"><h3>Assembly checklist</h3>'+checklist(m,"assembly")+'</section><section class="gw-sub"><h3>Testing checklist</h3><p class="gw-dim">Mark tests that do not apply as N/A. Reliability matters more than scores.</p>'+checklist(m,"tests")+"</section></div>"
      +photos+deliver+"</section>";
  }
  function rigsView(c){
    const models=G.campaignRigs(c.id).map(G.rigModel);
    if(!ui.rigId||!models.some(m=>m.rig.id===ui.rigId))ui.rigId=(models.find(m=>m.rig.status!=="DELIVERED")||models[0]||{rig:{}}).rig.id||null;
    const sel=models.find(m=>m.rig.id===ui.rigId);
    return '<div class="gw-rigs"><aside class="gw-riglist"><button type="button" class="gw-btn gw-main" data-gw-act="rig-new">New rig</button>'+(models.map(m=>rigCard(m,m===sel)).join("")||'<p class="gw-dim">No rigs planned yet.</p>')+"</aside>"+(sel?rigDetail(sel):'<section class="gw-card"><p class="gw-dim">Plan a rig to start assigning parts. Rigs are never added automatically, not even when the stretch goal changes.</p></section>')+"</div>";
  }

  function donorForm(){
    const f=ui.donorForm,d=f.id?G.donor(f.id):{name:"",anonymous:false,roles:["DONOR"],notes:""};if(!d)return "";
    return '<form class="gw-card gw-form" data-gw-form="donor" data-gw-id="'+attr(f.id||"")+'"><h3>'+(f.id?"Edit person":"Add a person")+'</h3><div class="gw-grid"><label>Name<input name="name" maxlength="120" value="'+attr(d.name)+'"></label><label class="gw-tick"><input type="checkbox" name="anonymous"'+(d.anonymous?" checked":"")+'> Show as anonymous</label>'
      +'<fieldset class="gw-wide"><legend>Helped by</legend>'+G.ROLES.map(([k,l])=>'<label class="gw-tick"><input type="checkbox" name="role" value="'+k+'"'+(d.roles.includes(k)?" checked":"")+"> "+esc(l)+"</label>").join("")+"</fieldset>"
      +'<label class="gw-wide">Notes (private)<textarea name="notes" rows="2" maxlength="2000">'+esc(d.notes)+'</textarea></label></div><div class="gw-actions"><button type="submit" class="gw-btn gw-main">Save</button><button type="button" class="gw-btn gw-quiet" data-gw-act="donor-cancel">Cancel</button>'+(f.id?'<button type="button" class="gw-btn gw-danger" data-gw-act="donor-delete" data-gw-id="'+attr(f.id)+'">Remove</button>':"")+"</div></form>";
  }
  function honourView(c){
    const list=G.honour(c.id),others=G.honour(null).filter(h=>!list.some(x=>x.donor.id===h.donor.id)&&!h.gave.length&&!h.helped.length);
    const card=h=>'<article class="gw-person'+(h.anonymous?" is-anon":"")+'"><header><b>'+esc(h.name)+'</b><button type="button" class="gw-link" data-gw-act="donor-edit" data-gw-id="'+attr(h.donor.id)+'">Edit</button></header><div class="gw-roles">'+h.roles.map(r=>'<span class="gw-chip gw-dim">'+esc(G.ROLE_LABEL[r])+"</span>").join("")+"</div>"
      +(h.gave.length?'<ul class="gw-mini">'+h.gave.map(g=>"<li>"+esc(G.CAT_LABEL[g.category])+": "+esc(g.label)+(g.ram?" "+esc(g.ram):"")+(g.qty>1?" ×"+g.qty:"")+(g.status==="POTENTIAL"?' <span class="gw-dim">(possible)</span>':"")+"</li>").join("")+"</ul>":"")
      +(h.helped.length?'<p class="gw-dim">Helped bring: '+esc(h.helped.map(x=>x.label).join(", "))+"</p>":"")+(h.rigs.length?'<p class="gw-dim">In delivered '+esc(h.rigs.join(", "))+"</p>":"")+(h.campaigns.length>1?'<p class="gw-dim">'+esc(h.campaigns.join(" · "))+"</p>":"")+"</article>";
    return (ui.donorForm?donorForm():"")+'<div class="gw-bar"><button type="button" class="gw-btn gw-main" data-gw-act="donor-new">Add a person</button><p class="gw-dim">Everyone who gave a part, their time or a lift, in alphabetical order. A cable that completes a computer counts as much as a graphics card.</p></div>'
      +'<div class="gw-hall">'+(list.map(card).join("")||'<p class="gw-dim">Nobody yet.</p>')+"</div>"+(others.length?'<details class="gw-off"><summary>People not linked to a donation yet ('+others.length+')</summary><div class="gw-hall">'+others.map(card).join("")+"</div></details>":"");
  }
  function deliveredCard(r,detail){
    const s=r.snapshot;
    return '<article class="gw-card gw-delivered" data-gw-delivered="'+attr(r.id)+'"><header><span class="gw-kicker">Delivered '+esc(fmtDate(s.deliveredAt))+" · "+esc(s.campaignName)+"</span><h2>"+esc(s.name)+'</h2><p class="gw-dim">'+(s.assembledAt?"Assembled "+esc(fmtDate(s.assembledAt)):"")+(s.testedAt?" · tested "+esc(fmtDate(s.testedAt)):"")+'</p></header><table class="gw-table"><tbody>'
      +s.parts.map(p=>'<tr><th scope="row">'+esc(p.slotLabel)+"</th><td>"+esc([p.manufacturer,p.model].filter(Boolean).join(" ")||G.CAT_LABEL[p.category])+(p.ram?' <span class="gw-dim">'+esc(p.ram)+"</span>":"")+(p.qty>1?" ×"+p.qty:"")+'</td><td class="gw-dim">'+esc(p.donor.name)+(p.helpers.length?" with "+esc(p.helpers.map(h=>h.name).join(", ")):"")+"</td></tr>").join("")+"</tbody></table>"
      +'<p><span class="gw-dim">Thanks to</span> '+esc(s.contributors.map(x=>x.name).join(", "))+"</p>"
      +(r.photos.length?'<ul class="gw-list">'+r.photos.map(ph=>'<li><a href="'+attr(ph.url)+'" target="_blank" rel="noopener noreferrer">'+esc(ph.label||"Photo")+'</a><span class="gw-dim">'+(ph.consent?"Consent for public sharing":"Private")+"</span></li>").join("")+"</ul>":"")
      +(detail?'<form class="gw-inline" data-gw-form="photo" data-gw-id="'+attr(r.id)+'"><input name="label" maxlength="120" placeholder="Label" aria-label="Photo label"><input name="url" maxlength="500" placeholder="https:// link to the photo" aria-label="Photo link"><label class="gw-tick"><input type="checkbox" name="consent"> Consent for public sharing</label><button type="submit" class="gw-btn gw-quiet">Add photo</button></form>':"")
      +"</article>";
  }
  function deliveredView(c){
    const list=G.delivered(c.id);
    return '<p class="gw-dim gw-lead">Each delivered computer keeps the parts and donors it left with. Later edits to donations never change these records. Recipients are not recorded here.</p>'+(list.map(r=>deliveredCard(r,false)).join("")||'<section class="gw-card"><p class="gw-dim">No computers delivered yet.</p></section>');
  }

  function renderGoodwill(){
    const c=current();
    const notice=(ui.notice?'<div class="gw-notice" role="alert">'+esc(ui.notice)+"</div>":"")+(ui.ok?'<div class="gw-okmsg" role="status">'+esc(ui.ok)+"</div>":"");
    let body;
    if(!c)body=notice+emptyState();
    else body=tabs(c)+(ui.campaignNew?campaignForm(null):"")+notice+'<div class="gw-panel" data-gw-panel="'+ui.tab+'">'+(ui.tab==="donations"?donationsView(c):ui.tab==="rigs"?rigsView(c):ui.tab==="honour"?honourView(c):ui.tab==="delivered"?deliveredView(c):overview(c))+"</div>";
    return pageHeader('<span class="gw-title">'+heart+"GOODWILL</span>","Complete computers from donated parts, for children whose families cannot afford one. Kept apart from the shop's money and stock.","")
      +'<main class="content pn-gw" data-gw-page><div class="gw-wrap">'+body+"</div></main>";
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
      G.KEYS.forEach(k=>{this._data[k]=has?(Array.isArray(raw[k])?raw[k]:[]):keep[k]});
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

  function refresh(focus){render();if(focus){const el=document.querySelector(focus);if(el&&el.focus)el.focus()}}
  const inPage=el=>!!(el&&el.closest&&el.closest("[data-gw-page]"));
  function formValues(form){const v={};Array.from(form.elements).forEach(el=>{if(!el.name)return;if(el.type==="checkbox"){if(el.name==="role"){(v.roles=v.roles||[]);if(el.checked)v.roles.push(el.value)}else v[el.name]=el.checked}else v[el.name]=el.value});return v}
  function readFile(input){
    const file=input.files&&input.files[0];if(!file)return;
    const reader=new FileReader();
    reader.onload=()=>{ui.importRaw=String(reader.result||"");ui.importPreview=G.previewSeed(ui.importRaw);ui.tab="overview";refresh()};
    reader.onerror=()=>{ui.importPreview={ok:false,reason:"The file could not be read."};refresh()};
    reader.readAsText(file);
  }

  document.addEventListener("click",ev=>{
    const t=ev.target;if(!inPage(t))return;
    const tab=t.closest("[data-gw-tab]");if(tab){ui.tab=tab.getAttribute("data-gw-tab");ui.notice="";ui.ok="";ui.form=null;refresh();return}
    const fs=t.closest("[data-gw-fstatus]");if(fs){ui.filter.status=fs.getAttribute("data-gw-fstatus");refresh();return}
    const rc=t.closest("[data-gw-rig]");if(rc){ui.rigId=rc.getAttribute("data-gw-rig");ui.rigEdit=false;ui.rigDelete=false;ui.notice="";ui.ok="";refresh();return}
    const ck=t.closest("[data-gw-check]");
    if(ck){const r=G.rig(ui.rigId);if(!r)return;const list=ck.getAttribute("data-gw-check"),key=ck.getAttribute("data-gw-key"),st=ck.getAttribute("data-gw-state");const cur=(list==="assembly"?r.assembly:r.tests)[key];done(G.setCheck(r.id,list,key,cur&&cur.s===st?null:st));refresh('[data-gw-check="'+list+'"][data-gw-key="'+key+'"][data-gw-state="'+st+'"]');return}
    const b=t.closest("[data-gw-act]");if(!b)return;
    const act=b.getAttribute("data-gw-act"),id=b.getAttribute("data-gw-id");
    ev.preventDefault();
    const c=current();
    switch(act){
      case "campaign-new":ui.campaignNew=true;ui.campaignEdit=false;refresh('[data-gw-form="campaign-new"] [name="name"]');return;
      case "campaign-edit":ui.campaignEdit=true;ui.campaignNew=false;refresh('[data-gw-form="campaign-edit"] [name="name"]');return;
      case "campaign-cancel":ui.campaignEdit=false;ui.campaignNew=false;ui.notice="";refresh();return;
      case "campaign-delete":if(c&&done(G.removeCampaign(c.id),"Campaign deleted.")){ui.campaignEdit=false;ui.campaignId=null}refresh();return;
      case "import-cancel":ui.importPreview=null;ui.importRaw=null;refresh();return;
      case "import-apply":{const res=G.applySeed(ui.importRaw);if(done(res,"Imported. "+(res.donations?res.donations.create.length+" donations, "+res.rigs.create.length+" rigs added.":""))){ui.importPreview=null;ui.importRaw=null;ui.campaignId=res.campaignId||ui.campaignId}refresh();return}
      case "summary":ui.summary=!ui.summary;refresh();return;
      case "copy-summary":{const el=document.querySelector("[data-gw-summary]");if(el){el.select();try{navigator.clipboard.writeText(el.value).then(()=>{ui.ok="Public summary copied.";refresh()},()=>{})}catch(_){}}return}
      case "donation-new":ui.form="donation";ui.editDonation=null;ui.donationDraft=null;refresh('[data-gw-form="donation"] [name="donorId"]');return;
      case "donation-edit":{ui.form="donation";ui.editDonation=id;ui.donationDraft=null;ui.tab="donations";refresh('[data-gw-form="donation"] [name="model"]');const f=document.querySelector('[data-gw-form="donation"]');if(f&&f.scrollIntoView)f.scrollIntoView({block:"start"});return}
      case "donation-cancel":ui.form=null;ui.editDonation=null;ui.donationDraft=null;ui.notice="";refresh();return;
      case "receive":ui.receiveId=id;ui.splitId=null;ui.deleteId=null;refresh('[data-gw-form="receive"] [name="qty"]');return;
      case "split":ui.splitId=id;ui.receiveId=null;ui.deleteId=null;refresh('[data-gw-form="split"] [name="qty"]');return;
      case "donation-delete":ui.deleteId=id;ui.receiveId=null;ui.splitId=null;refresh();return;
      case "donation-delete-confirm":done(G.removeDonation(id),"Donation deleted.");ui.deleteId=null;refresh();return;
      case "inline-cancel":ui.receiveId=ui.splitId=ui.deleteId=null;ui.notice="";refresh();return;
      case "rig-new":{if(!c)return;const res=G.createRig({campaignId:c.id});if(done(res,res.value?res.value.name+" planned.":""))ui.rigId=res.value.id;refresh();return}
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
    if(t.matches("[data-gw-import]")){readFile(t);return}
    if(t.matches("[data-gw-campaign]")){ui.campaignId=t.value;ui.rigId=null;ui.notice="";refresh();return}
    if(t.matches("[data-gw-fcat]")){ui.filter.cat=t.value;refresh();return}
    if(t.matches("[data-gw-category]")){const form=t.closest("form");ui.donationDraft=Object.assign(formValues(form),{category:t.value,helperIds:form.elements.helperId.value?[form.elements.helperId.value]:[]});refresh('[data-gw-form="donation"] [name="category"]');return}
    if(t.matches("[data-gw-mode]")){const r=G.rig(ui.rigId);if(!r)return;const modes=Object.assign({},r.modes);modes[t.getAttribute("data-gw-mode")]=t.value;done(G.updateRig(r.id,{modes}));refresh();return}
    if(t.name==="donorId"&&t.closest('[data-gw-form="donation"]'))t.closest("form").classList.toggle("is-newdonor",t.value==="__new");
  });
  document.addEventListener("input",ev=>{const t=ev.target;if(!inPage(t)||!t.matches("[data-gw-fq]"))return;ui.filter.q=t.value;if(typeof renderDebounced==="function")renderDebounced("[data-gw-fq]",180);else refresh("[data-gw-fq]")});
  document.addEventListener("submit",ev=>{
    const form=ev.target;if(!inPage(form)||!form.matches("[data-gw-form]"))return;ev.preventDefault();
    const kind=form.getAttribute("data-gw-form"),id=form.getAttribute("data-gw-id"),v=formValues(form),c=current();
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
      if(done(res,ui.editDonation?"Saved.":"Donation added.")){ui.form=null;ui.editDonation=null;ui.donationDraft=null}else ui.donationDraft=Object.assign({},v,{donorId,helperIds:input.helperIds});
      refresh();return;
    }
    if(kind==="receive"){if(done(G.receive(id,v.qty,v.date),"Marked as received."))ui.receiveId=null;refresh();return}
    if(kind==="split"){if(done(G.split(id,v.qty),"Split into two records with the same donor."))ui.splitId=null;refresh();return}
    if(kind==="rig-stage"){done(G.setRigStatus(id,v.status),"Stage updated.");refresh();return}
    if(kind==="rig-edit"){if(done(G.updateRig(id,{name:v.name,igpu:v.igpu,ramTargetGb:v.ramTargetGb,notes:v.notes,privateNote:v.privateNote}),"Saved."))ui.rigEdit=false;refresh();return}
    if(kind==="photo"){const r=G.rig(id);if(!r)return;if(!/^https:\/\//i.test(String(v.url||"").trim())){ui.notice="A photo link must start with https://";refresh();return}done(G.updateRig(id,{photos:r.photos.concat({label:v.label,url:String(v.url).trim(),consent:!!v.consent})}),"Photo added.");refresh();return}
    if(kind==="deliver"){if(done(G.deliver(id,v.date),"Delivered and archived.")){ui.tab="delivered"}refresh();return}
    if(kind==="donor"){const input={name:v.name,anonymous:!!v.anonymous,roles:v.roles||[],notes:v.notes};if(done(id?G.updateDonor(id,input):G.createDonor(input),"Saved."))ui.donorForm=null;refresh();return}
  });

  const style=document.createElement("style");style.id="pn-goodwill-style";style.textContent=`
    .pn-gw{--gw-ink:#efe9df;--gw-soft:#cfc6b8;--gw-dim:#8f8699;--gw-line:rgba(230,220,203,.14);--gw-card:#181320;--gw-ok:#3ecf7e;--gw-here:#5b9dd9;--gw-wait:#e0a641;--gw-bad:#ef5a5a;background:#100c16!important;color:var(--gw-ink);font-family:'IBM Plex Sans',system-ui,sans-serif;padding:22px clamp(16px,2.6vw,44px) 72px!important;min-height:calc(100vh - 82px)}
    .gw-title{display:inline-flex;align-items:center;gap:12px}.gw-heart{width:1.05em;height:1.05em;fill:#07060a;stroke:#e6dccb;stroke-width:1.6;stroke-linejoin:round}
    .pn-gw .gw-wrap{max-width:1760px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr);gap:16px}.pn-gw .gw-wrap>*{min-width:0}
    .pn-gw button,.pn-gw input,.pn-gw select,.pn-gw textarea{font:inherit;color:inherit}
    .pn-gw input,.pn-gw select,.pn-gw textarea{background:#0f0b15;border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:7px 9px;min-width:0}
    .pn-gw input:focus-visible,.pn-gw select:focus-visible,.pn-gw textarea:focus-visible,.pn-gw button:focus-visible{outline:2px solid #e6dccb;outline-offset:2px}
    .gw-tabs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;border-bottom:1px solid var(--gw-line);padding-bottom:10px}
    .gw-tab{border:1px solid transparent;background:transparent;padding:8px 14px;border-radius:999px;color:var(--gw-soft);cursor:pointer;font-weight:600;letter-spacing:.02em}
    .gw-tab:hover{border-color:var(--gw-line)}.gw-tab.is-on{background:#efe9df;color:#141019;border-color:#efe9df}
    .gw-tabs-end{margin-left:auto;display:flex;gap:10px;align-items:center}.gw-campsel{display:flex;gap:8px;align-items:center;color:var(--gw-dim);font-size:13px}
    .gw-card{background:var(--gw-card);border:1px solid var(--gw-line);border-radius:12px;padding:16px 18px;min-width:0}
    .gw-card h3,.gw-sub h3{margin:0 0 10px;font:600 13px/1.3 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--gw-soft)}
    .gw-count{color:var(--gw-dim);font-weight:400;margin-left:4px}
    .gw-dim{color:var(--gw-dim)!important;font-size:.92em}.gw-zero{color:#4d4656}.gw-bad{color:var(--gw-bad)}
    .gw-kicker{display:block;color:var(--gw-dim);font:600 11px/1.4 'IBM Plex Mono',monospace;letter-spacing:.12em;text-transform:uppercase}
    .gw-hero{display:flex;flex-wrap:wrap;gap:18px 40px;align-items:flex-end;justify-content:space-between}
    .gw-hero h2,.gw-righead h2,.gw-delivered h2{margin:4px 0 6px;font:600 clamp(24px,2vw,34px)/1.1 Oswald,'IBM Plex Sans',sans-serif;letter-spacing:.03em}
    .gw-goal{display:flex;flex-wrap:wrap;gap:16px;color:var(--gw-soft)}.gw-goal b{color:var(--gw-ink);font-size:1.15em;margin-right:4px}
    .gw-statrow{display:flex;flex-wrap:wrap;gap:8px}.gw-statrow span{display:grid;gap:2px;min-width:92px;padding:8px 12px;border:1px solid var(--gw-line);border-radius:10px;color:var(--gw-dim);font-size:12px}
    .gw-statrow b{color:var(--gw-ink);font:600 22px/1 Oswald,'IBM Plex Sans',sans-serif}
    .gw-cols2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:16px}.gw-cols3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}
    .gw-short,.gw-list,.gw-mini{list-style:none;margin:0;padding:0;display:grid;gap:8px}
    .gw-short{gap:4px!important}.gw-short li{padding:6px 10px;border:1px solid var(--gw-line);border-left:3px solid var(--gw-wait);border-radius:6px;display:grid;grid-template-columns:minmax(110px,auto) minmax(0,1fr) auto;gap:2px 12px;align-items:baseline}.gw-short li .gw-note{grid-column:1/-1}.gw-short li .gw-note .gw-dim{font-size:1em}
    .gw-short li.is-covered{border-left-color:var(--gw-ok)}.gw-short li.is-gap{border-left-color:var(--gw-bad)}
    .gw-short-n{font:600 13px 'IBM Plex Mono',monospace;color:var(--gw-soft)}.is-gap .gw-short-n{color:#ff8a8a}
    .gw-note{font-size:12.5px;color:var(--gw-soft);margin-top:2px}
    .gw-list li{display:flex;justify-content:space-between;gap:12px;align-items:baseline;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,.05)}.gw-list li:last-child{border-bottom:0}
    .gw-mini li{font-size:13px;color:var(--gw-soft)}
    .gw-table{width:100%;border-collapse:collapse;font-size:13.5px}.pn-gw table.gw-table{min-width:0!important}.gw-table th,.gw-table td{text-align:left;padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.06);vertical-align:top}
    .gw-table thead th{font:600 11px 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--gw-dim);border-bottom-color:var(--gw-line)}
    .gw-cov td{font-family:'IBM Plex Mono',monospace;text-align:right}.gw-cov thead th:not(:first-child){text-align:right}.gw-cov tbody th{font-weight:500;color:var(--gw-soft)}
    .gw-chip{display:inline-block;padding:1px 8px;border-radius:999px;border:1px solid currentColor;font:600 11px/1.6 'IBM Plex Mono',monospace;letter-spacing:.04em;white-space:nowrap}
    .gw-chip.gw-ok{color:var(--gw-ok)}.gw-chip.gw-here{color:var(--gw-here)}.gw-chip.gw-wait{color:var(--gw-wait)}.gw-chip.gw-bad{color:var(--gw-bad)}.gw-chip.gw-dim{color:var(--gw-dim)}
    .gw-btn{border:1px solid var(--gw-line);background:transparent;padding:7px 14px;border-radius:8px;cursor:pointer;font-weight:600;color:var(--gw-ink);white-space:nowrap}
    .gw-btn.gw-main{background:#efe9df;color:#141019;border-color:#efe9df}.gw-btn.gw-quiet:hover{border-color:#e6dccb}.gw-btn.gw-danger{border-color:rgba(239,90,90,.45);color:#ff9b9b}
    .gw-file{display:inline-flex;align-items:center}
    .gw-link{border:0;background:none;color:#d9cfbf;text-decoration:underline;text-underline-offset:3px;cursor:pointer;padding:0 4px;font-size:13px}.gw-link-bad{color:#ff9b9b}
    .gw-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
    .gw-form h3{margin-bottom:12px}.gw-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px 12px}
    .gw-grid label,.gw-grid fieldset{display:grid;gap:4px;font-size:12px;color:var(--gw-dim)}.gw-grid fieldset{border:1px solid var(--gw-line);border-radius:8px;padding:8px 10px;display:flex;flex-wrap:wrap;gap:12px}
    .gw-wide{grid-column:1/-1}.gw-span2{grid-column:span 2}
    .gw-tick{display:flex!important;align-items:center;gap:8px;color:var(--gw-soft)!important;font-size:13px!important}
    .gw-newdonor{display:none!important}.is-newdonor .gw-newdonor{display:grid!important}
    .gw-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.pn-gw .gw-bar select{width:auto!important;min-width:150px;flex:0 0 auto}.pn-gw .gw-bar input[type=search]{width:240px!important;max-width:100%;flex:0 1 240px}.gw-bar>p{margin:0}
    .gw-fchips{display:flex;flex-wrap:wrap;gap:6px}.gw-fchip{border:1px solid var(--gw-line);background:transparent;border-radius:999px;padding:4px 10px;cursor:pointer;color:var(--gw-soft);font-size:12.5px}.gw-fchip span{color:var(--gw-dim);margin-left:3px}.gw-fchip.is-on{border-color:#e6dccb;color:var(--gw-ink)}
    .gw-flush{padding:4px 6px;overflow-x:auto}.gw-don td:first-child{min-width:240px}.gw-cat{display:block;color:var(--gw-dim);font:600 10.5px 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase}
    .gw-rowact{white-space:nowrap;text-align:right}
    .gw-inline{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}.gw-inline label{display:grid;gap:3px;font-size:12px;color:var(--gw-dim)}.gw-inline-row td{background:rgba(255,255,255,.02)}
    .gw-notice{padding:10px 14px;border:1px solid rgba(239,90,90,.5);border-radius:8px;background:rgba(239,90,90,.08);color:#ffb3b3}
    .gw-okmsg{padding:8px 14px;border:1px solid rgba(62,207,126,.35);border-radius:8px;background:rgba(62,207,126,.06);color:#9fe8bf}
    .gw-rigs{display:grid;grid-template-columns:minmax(240px,320px) minmax(0,1fr);gap:16px;align-items:start}
    .gw-riglist{display:grid;gap:8px;position:sticky;top:12px}
    .gw-rigcard{display:grid;gap:5px;text-align:left;border:1px solid var(--gw-line);background:var(--gw-card);border-radius:10px;padding:12px 14px;cursor:pointer;color:var(--gw-ink)}
    .gw-rigcard.is-on{border-color:#e6dccb}.gw-rigcard.is-done{opacity:.75}.gw-rigname{font:600 18px/1.1 Oswald,'IBM Plex Sans',sans-serif;letter-spacing:.04em}
    .gw-meter{display:block;height:4px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}.gw-meter i{display:block;height:100%;background:#e6dccb}
    .gw-righead{display:flex;flex-wrap:wrap;justify-content:space-between;gap:12px;align-items:flex-end;margin-bottom:8px}.gw-righead p{margin:0}
    .gw-stage{display:flex;gap:8px;align-items:flex-end}.gw-stage label{display:grid;gap:3px;font-size:12px;color:var(--gw-dim)}
    .gw-notes{white-space:pre-wrap;color:var(--gw-soft);font-size:13.5px;margin:6px 0 10px}
    .gw-slots tbody th{width:150px;font-weight:600;color:var(--gw-soft)}.gw-slots td:nth-child(2){width:96px}.gw-slots td:last-child{width:170px}
    .gw-slot.gw-mode-optional th{color:var(--gw-dim)}.gw-slot.is-missing th{color:#ffb3b3}
    .gw-assigned{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:4px}.gw-assign{display:inline-flex;flex-wrap:nowrap;gap:6px;align-items:center}.gw-slots select,.gw-slots input,.gw-slots .gw-btn{padding:4px 8px;font-size:13px}.gw-slots th,.gw-slots td{padding:5px 8px}.gw-assign select{max-width:460px}.gw-assign input{width:64px}
    .gw-mode{width:100%}
    .gw-sub{border-top:1px solid var(--gw-line);margin-top:14px;padding-top:12px}
    .gw-warn{list-style:none;margin:0;padding:0;display:grid;gap:6px}.gw-warn li{padding:6px 10px;border-radius:6px;font-size:13px;border-left:3px solid var(--gw-dim);background:rgba(255,255,255,.02)}
    .gw-w-fail{border-left-color:var(--gw-bad)!important;color:#ffc2c2}.gw-w-warn{border-left-color:var(--gw-wait)!important;color:#f3d9a6}.gw-w-info{color:var(--gw-soft)}
    .gw-check{list-style:none;margin:0;padding:0;display:grid;gap:4px}.gw-check li{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13.5px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.04)}
    .gw-seg{display:inline-flex;border:1px solid var(--gw-line);border-radius:7px;overflow:hidden;flex:none}.gw-segb{border:0;background:transparent;padding:3px 9px;font-size:12px;cursor:pointer;color:var(--gw-dim)}.gw-segb+.gw-segb{border-left:1px solid var(--gw-line)}
    .gw-segb[aria-pressed="true"].gw-s-pass{background:rgba(62,207,126,.18);color:#9fe8bf}.gw-segb[aria-pressed="true"].gw-s-fail{background:rgba(239,90,90,.2);color:#ffb3b3}.gw-segb[aria-pressed="true"].gw-s-na{background:rgba(255,255,255,.1);color:var(--gw-ink)}
    .gw-off{margin-top:8px;color:var(--gw-dim)}.gw-off summary{cursor:pointer;font-size:13px}
    .gw-hall{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
    .gw-person{background:var(--gw-card);border:1px solid var(--gw-line);border-radius:10px;padding:12px 14px;display:grid;gap:6px;align-content:start}.gw-person header{display:flex;justify-content:space-between;gap:8px}.gw-person b{font-size:15px}.gw-person.is-anon b{font-style:italic;color:var(--gw-soft)}.gw-person p{margin:0;font-size:12.5px}
    .gw-roles{display:flex;flex-wrap:wrap;gap:4px}
    .gw-delivered header{margin-bottom:8px}.gw-delivered p{margin:8px 0 0}.gw-lead{margin:0}
    .gw-links{display:flex;flex-wrap:wrap;gap:14px;margin-bottom:6px}.gw-links a,.gw-list a{color:#d9cfbf}
    .gw-summary{width:100%;font:12.5px/1.5 'IBM Plex Mono',monospace}
    .gw-empty{text-align:center;padding:40px 18px}.gw-empty-mark .gw-heart{width:54px;height:54px}.gw-empty h2{font:600 26px Oswald,sans-serif;margin:10px 0 4px}.gw-empty .gw-actions{justify-content:center}
    .gw-import details{margin-top:6px}.gw-import summary{cursor:pointer;color:var(--gw-soft);font-size:13px}
    @media (min-width:2200px){.pn-gw{font-size:15.5px}.gw-table{font-size:14.5px}}
    @media (max-width:1280px){.gw-cols3{grid-template-columns:1fr 1fr}.gw-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media (max-width:980px){.gw-cols2,.gw-cols3,.gw-rigs{grid-template-columns:minmax(0,1fr)}.gw-riglist{position:static}.gw-tabs-end{margin-left:0;width:100%}}
    @media (max-width:720px){.gw-grid{grid-template-columns:1fr}.gw-short li{grid-template-columns:minmax(0,1fr) auto}.gw-short li>.gw-dim{grid-column:1/-1;order:3}.gw-short li>.gw-note{order:4}.gw-tabs{gap:4px}.gw-tab{padding:6px 10px;font-size:13px}.gw-tabs-end{flex-wrap:wrap}.gw-campsel{min-width:0;max-width:100%}.gw-campsel select{max-width:62vw}.gw-slots tr>*{min-width:0}.gw-assign{display:flex;width:100%}.gw-assign select{flex:1 1 160px;min-width:0;width:100%}.gw-assigned{min-width:0}.gw-assigned>span{overflow-wrap:anywhere}.gw-span2{grid-column:auto}
      .gw-don thead,.gw-slots thead{display:none}.gw-don,.gw-slots,.gw-don tbody,.gw-slots tbody{display:block;width:100%}.gw-don tr,.gw-slots tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:8px 4px;border-bottom:1px solid var(--gw-line)}.gw-don td,.gw-slots td,.gw-slots th{border:0;padding:2px 4px;width:auto!important}.gw-don td:first-child{grid-column:1/-1;min-width:0}.gw-rowact{text-align:left;grid-column:1/-1}.gw-slots td:nth-child(3){grid-column:1/-1}
      .gw-cov{font-size:12px}.gw-cov th,.gw-cov td{padding:5px 4px}.gw-check li{flex-wrap:wrap}.gw-assign select{max-width:100%}}
  `;document.head.appendChild(style);

  globalThis.PN_GOODWILL_UI=Object.freeze({render:renderGoodwill,state:ui});
})();

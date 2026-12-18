"use strict";
/* GOODWILL → Candidates tab. Global PN_GOODWILL_CANDIDATES_UI, used by goodwill_page_v1.js.
   Private screen: nothing rendered here is exported, shared or drawn into a picture. */
(function installGoodwillCandidatesPage(){
  if(typeof document==="undefined"||typeof escHtml!=="function"||globalThis.PN_GOODWILL_CANDIDATES_UI)return;
  const K=()=>globalThis.PN_GOODWILL_CANDIDATES,G=()=>globalThis.PN_GOODWILL;
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const st={archive:false,status:"",q:"",open:new Set(),form:null,confirm:null,journalAll:false,notice:"",ok:""};
  const fmtDate=d=>{if(!d)return "";const t=new Date(String(d).slice(0,10)+"T12:00:00");return Number.isNaN(t.getTime())?d:t.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})};
  const fmtWhen=iso=>{const t=new Date(iso);return Number.isNaN(t.getTime())?"":t.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"})+" "+t.toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"})};
  const TONE={NOMINATED:"dim",UNDER_REVIEW:"wait",APPROVED:"here",RIG_RESERVED:"here",READY_DELIVERY:"ok",DELIVERED:"ok",DECLINED:"dim",WITHDRAWN:"dim"};
  const chip=s=>'<span class="gw-chip gw-'+TONE[s]+' gk-st-'+s.toLowerCase()+'">'+esc(K().STATUS_LABEL[s])+"</span>";
  const opt=(list,cur)=>list.map(([k,l])=>'<option value="'+attr(k)+'"'+(k===cur?" selected":"")+">"+esc(l)+"</option>").join("");
  const done=(res,okText)=>{if(res&&res.ok){st.notice="";st.ok=okText||"";return true}st.ok="";st.notice=res&&res.reason||"Not saved.";return false};
  const refresh=focus=>{if(typeof render==="function")render();if(focus){const el=document.querySelector(focus);if(el&&el.focus)el.focus()}};
  const rigLabel=r=>{const g=G(),camps=g?g.campaigns():[];const c=camps.length>1&&g.campaign(r.campaignId);return r.name+(c?" ("+c.name+")":"")};

  function form(){
    const f=st.form,c=f.id?K().candidate(f.id):{};if(f.id&&!c)return "";
    const v=Object.assign({},c||{},f.draft||{});if(v.situation===undefined)v.situation=K().situationOf(c);const has=K().hasOf(v);
    const field=(name,label,extra,cls)=>'<label class="'+(cls||"")+'">'+label+'<input name="'+name+'" value="'+attr(v[name]==null?"":v[name])+'"'+(extra||"")+"></label>";
    const area=(name,label,rows,max,ph)=>'<label class="gw-wide">'+label+'<textarea name="'+name+'" rows="'+rows+'" maxlength="'+max+'"'+(ph?' placeholder="'+attr(ph)+'"':"")+">"+esc(v[name]||"")+"</textarea></label>";
    return '<form class="gw-card gw-form gk-form" data-gk-form="'+(f.id?"edit":"new")+'" data-gk-id="'+attr(f.id||"")+'"><h3>'+(f.id?"Edit "+esc(c.code):"Register a candidate")+'</h3><p class="gw-dim">Only the name is required; everything else can be filled in later. Write down only what the donation needs.</p><div class="gw-grid">'
      +field("name","Full name",' required maxlength="120" autocomplete="off"',"gw-span2")
      +field("age","Age (optional)",' type="number" min="1" max="119" placeholder="Skip if the school year is enough"')
      +'<label>Nominated on<input type="date" name="nominatedAt" value="'+attr(v.nominatedAt||new Date().toISOString().slice(0,10))+'"></label>'
      +field("location","Town or region",' maxlength="160" placeholder="No street address"')
      +field("referrer","Referred by",' maxlength="160" placeholder="Name (relation)"')
      +field("contact","Contact (referrer)",' maxlength="200" autocomplete="off" placeholder="How we reach the adult who referred them"',"gw-span2")
      +'<label>Delivery<select name="delivery">'+opt(K().DELIVERY,v.delivery||"UNKNOWN")+"</select></label>"
      +field("education","School and year",' maxlength="400" placeholder="e.g. 3rd year, medical school"',"gw-wide")
      +area("situation","Situation (what the referrer told us)",4,3000,"Why they need a computer, in a few lines")
      +'<fieldset class="gw-wide gk-has"><legend>They already have</legend>'+K().PERIPHERALS.map(([k,l])=>'<label class="gw-tick"><input type="checkbox" name="has" value="'+k+'"'+(has.includes(k)?" checked":"")+"> "+esc(l)+"</label>").join("")+'<span class="gw-dim">Ticked items can be marked Not needed on their rig, so donated ones go to someone else.</span></fieldset>'
      +area("equipment","Other equipment",2,1000,"e.g. no computer at home")
      +area("needs","What the computer is for",2,1000,"School, everyday use, games… Shown on the rig page to guide its build.")
      +area("privateNotes","Private notes",4,4000)
      +'</div><div class="gw-actions"><button type="submit" class="gw-btn gw-main">'+(f.id?"Save":"Register")+'</button><button type="button" class="gw-btn gw-quiet" data-gk-act="form-cancel">Cancel</button></div></form>';
  }

  function rigBlock(c){
    const K_=K(),info=K_.rigInfo(c),archived=K_.archived(c);
    if(info){
      const r=info.rig;
      return '<div class="gk-rig"><div class="gk-rig-head"><b>'+esc(rigLabel(r))+"</b>"+'<span class="gw-chip gw-'+(r.status==="DELIVERED"?"ok":info.canDeliver?"ok":"wait")+'">'+esc(info.statusLabel)+"</span></div>"
        +'<p class="gk-rig-facts"><span>Required parts <b>'+info.assigned+"/"+info.required+"</b></span><span>Tested <b>"+info.tested+"/"+info.required+"</b></span><span>Delivery <b>"+(r.status==="DELIVERED"?"Done":info.canDeliver?"Ready":"Not yet")+"</b></span></p>"
        +(r.status==="DELIVERED"&&c.status!=="DELIVERED"?'<p class="gw-okmsg">Rig delivered. Confirm receipt under Status.</p>':"")
        +(r.status!=="DELIVERED"&&c.status==="READY_DELIVERY"&&!info.canDeliver?'<p class="gw-warn">Rig readiness changed. Review the rig and update this status.</p>':"")
        +(info.missing.length&&r.status!=="DELIVERED"?'<p class="gw-dim">Still missing: '+esc(info.missing.join(", "))+"</p>":"")
        +(info.parts.length?'<ul class="gk-parts">'+info.parts.map(p=>"<li><span>"+esc(p.l)+"</span><b>"+esc(p.label)+(p.ram&&!p.label.includes(p.ram.split(" ")[0])?" "+esc(p.ram):"")+(p.qty>1?" ×"+p.qty:"")+"</b></li>").join("")+"</ul>":'<p class="gw-dim">No parts assigned to it yet.</p>')
        +periphHint(c)+'<div class="gw-actions"><button type="button" class="gw-btn gw-quiet" data-gw-rig="'+attr(r.id)+'" data-gw-goto="rigs">Open rig</button>'+(c.status==="DELIVERED"?"":'<button type="button" class="gw-btn gw-quiet" data-gk-act="release" data-gk-id="'+attr(c.id)+'">Release this rig</button>')+"</div></div>";
    }
    if(archived)return '<p class="gw-dim">No rig.</p>';
    const free=K_.freeRigs(c.id);
    return '<p class="gw-dim">No rig assigned. Registering or approving never reserves one; you assign it here.</p>'
      +(free.length?'<div class="gk-assign"><select data-gk-rigpick="'+attr(c.id)+'" aria-label="Rig for '+attr(c.code)+'">'+free.map(r=>'<option value="'+attr(r.id)+'">'+esc(rigLabel(r))+" · "+esc(G().RIG_STATUS_LABEL[r.status])+"</option>").join("")+'</select><button type="button" class="gw-btn gw-quiet" data-gk-act="assign" data-gk-id="'+attr(c.id)+'">Assign rig</button></div>':'<p class="gw-dim">Every rig is delivered or already assigned.</p>');
  }

  /* Has the referrer's story been checked? Shown above the status, so it is seen before approving. */
  function checkBlock(c){
    const editing=st.checkEdit===c.id;
    if(editing)return '<form class="gk-check" data-gk-form="checked" data-gk-id="'+attr(c.id)+'"><label>Checked<select name="checked"><option value="NO"'+(c.checked?"":" selected")+'>Not yet</option><option value="YES"'+(c.checked?" selected":"")+'>Yes</option></select></label><label class="gk-grow">How (optional)<input name="how" maxlength="300" value="'+attr(c.checkedHow||"")+'" placeholder="e.g. talked to the school, visited" autocomplete="off"></label><label>On<input type="date" name="date" value="'+attr(c.checkedAt||new Date().toISOString().slice(0,10))+'"></label><button type="submit" class="gw-btn gw-quiet">Save</button><button type="button" class="gw-btn gw-quiet" data-gk-act="check-cancel">Cancel</button></form>';
    return '<p class="gk-checkline'+(c.checked?" is-yes":"")+'"><span>'+(c.checked?"✓ Story checked"+(c.checkedAt?" "+esc(fmtDate(c.checkedAt)):"")+(c.checkedHow?" · "+esc(c.checkedHow):""):"Story not checked yet: as told by the referrer.")+'</span><button type="button" class="gw-link" data-gk-act="check-edit" data-gk-id="'+attr(c.id)+'">'+(c.checked?"Change":"Mark as checked")+"</button></p>";
  }
  /* Peripherals they own against their rig: offer to mark those slots Not needed (owner presses the button). */
  function periphHint(c){
    const p=K().peripheralPlan(c);if(!p)return "";
    const name=c.name.split(" ")[0]||c.code,list=a=>a.map(x=>x.l.toLowerCase()).join(", ");
    return '<div class="gk-hint">'+(p.offer.length?'<p>'+esc(name)+" already has their own "+esc(list(p.offer))+'. Mark '+(p.offer.length>1?"those slots":"that slot")+" Not needed on "+esc(p.rigName)+'?</p><button type="button" class="gw-btn gw-quiet" data-gk-act="periph" data-gk-id="'+attr(c.id)+'">Mark not needed</button>':"")
      +(p.busy.length?'<p class="gw-dim">'+esc(p.rigName)+" already has a "+esc(list(p.busy))+" assigned, though "+esc(name)+" has their own. Release it on the rig page if it can go to someone else.</p>":"")+"</div>";
  }
  function profile(c){
    const K_=K(),row=(l,v)=>v||v===0?'<div class="gk-f"><dt>'+esc(l)+"</dt><dd>"+esc(v).replace(/\n/g,"<br>")+"</dd></div>":"";
    const conf=st.confirm&&st.confirm.id===c.id?st.confirm.kind:"";
    const statusForm='<form class="gk-status" data-gk-form="status" data-gk-id="'+attr(c.id)+'"><label>Status<select name="status">'+opt(K_.STATUSES,c.status)+'</select></label><label class="gk-grow">Note for the journal (optional)<input name="note" maxlength="300" autocomplete="off"></label><button type="submit" class="gw-btn gw-quiet">Set status</button></form>';
    const hist=(c.history||[]).slice().reverse();
    return '<div class="gk-profile">'
      +'<section class="gk-sec"><h4>Details</h4><dl class="gk-fields">'+row("Age",c.age)+row("Town or region",c.location)+row("Referred by",c.referrer)+row("Contact (referrer)",c.contact)+row("Nominated",fmtDate(c.nominatedAt))+row("School and year",c.education)+row("They already have",K_.hasOf(c).map(k=>K_.PERIPHERAL_LABEL[k]).join(", "))+row("Other equipment",c.equipment)+row("What the computer is for",c.needs)+row("Situation",K_.situationOf(c))+row("Delivery",c.delivery==="UNKNOWN"?"":K_.DELIVERY_LABEL[c.delivery])+"</dl>"
      +(c.privateNotes?'<div class="gk-private"><span class="gw-kicker">Private notes</span><p>'+esc(c.privateNotes).replace(/\n/g,"<br>")+"</p></div>":"")+"</section>"
      +'<section class="gk-sec"><h4>Computer</h4>'+rigBlock(c)+"</section>"
      +'<section class="gk-sec"><h4>Status</h4><p class="gw-dim">Only you change this. Nothing is approved, declined or ranked automatically.</p>'+checkBlock(c)+statusForm+"</section>"
      +'<section class="gk-sec"><h4>Journal</h4><form class="gk-note" data-gk-form="note" data-gk-id="'+attr(c.id)+'"><input name="text" maxlength="1000" placeholder="Add a note: a call, a visit, what was agreed" aria-label="Journal note for '+attr(c.code)+'" autocomplete="off"><button type="submit" class="gw-btn gw-quiet">Add</button></form>'
      +'<ol class="gk-journal">'+hist.map(h=>'<li class="k-'+esc(String(h.kind).toLowerCase())+'"><time>'+esc(fmtWhen(h.at))+"</time><span>"+esc(h.text)+"</span></li>").join("")+"</ol></section>"
      +'<div class="gk-foot"><button type="button" class="gw-btn gw-quiet" data-gk-act="edit" data-gk-id="'+attr(c.id)+'">Edit details</button>'
      +(conf==="anon"?'<span class="gk-confirm">Remove name, age, place, referrer, contact, school, family and notes from '+esc(c.code)+'? The code, status and rig stay.<button type="button" class="gw-btn gw-danger" data-gk-act="anon-confirm" data-gk-id="'+attr(c.id)+'">Anonymize</button><button type="button" class="gw-btn gw-quiet" data-gk-act="confirm-cancel">Cancel</button></span>'
        :conf==="delete"?'<span class="gk-confirm">Delete '+esc(c.code)+' and its journal for good? Backups made earlier still hold it.<button type="button" class="gw-btn gw-danger" data-gk-act="delete-confirm" data-gk-id="'+attr(c.id)+'">Delete</button><button type="button" class="gw-btn gw-quiet" data-gk-act="confirm-cancel">Cancel</button></span>'
        :'<details class="gw-rowmore"><summary>Privacy</summary><div>'+(c.anonymizedAt?"":'<button type="button" class="gw-link" data-gk-act="anon" data-gk-id="'+attr(c.id)+'">Anonymize</button>')+'<button type="button" class="gw-link gw-link-bad" data-gk-act="delete" data-gk-id="'+attr(c.id)+'">Delete permanently</button></div></details>')
      +"</div></div>";
  }

  function card(c){
    const open=st.open.has(c.id),r=c.rigId&&G()&&G().rig(c.rigId);
    const meta=[c.age?c.age+" yrs":"",c.location,c.referrer?"via "+c.referrer:""].filter(Boolean).join(" · ");
    return '<article class="gw-card gk-card'+(open?" is-open":"")+' gk-'+c.status.toLowerCase()+'" data-gk-card="'+attr(c.id)+'">'
      +'<button type="button" class="gk-head" data-gk-act="toggle" data-gk-id="'+attr(c.id)+'" aria-expanded="'+open+'"><span class="gk-code">'+esc(c.code)+'</span><span class="gk-who"><b>'+esc(c.name)+"</b>"+(meta?'<span class="gw-dim">'+esc(meta)+"</span>":"")+"</span>"
      +'<span class="gk-rigtag">'+(r?esc(r.name):'<span class="gw-dim">No rig</span>')+"</span>"+chip(c.status)+'<span class="gk-date gw-dim">'+esc(fmtDate(c.nominatedAt))+'</span><span class="gw-caret" aria-hidden="true"></span></button>'
      +(open?profile(c):"")+"</article>";
  }

  function journalCard(){
    const all=K().journal(500),N=st.journalAll?all.length:8;if(!all.length)return "";
    return '<section class="gw-card gk-alljournal"><h3>Activity journal <span class="gw-count">'+all.length+'</span></h3><ol class="gk-journal">'
      +all.slice(0,N).map(h=>'<li class="k-'+esc(String(h.kind).toLowerCase())+'"><time>'+esc(fmtWhen(h.at))+'</time><span><button type="button" class="gw-link" data-gk-act="open" data-gk-id="'+attr(h.candidateId)+'">'+esc(h.code)+"</button> "+esc(h.text)+"</span></li>").join("")+"</ol>"
      +(all.length>8?'<button type="button" class="gw-link" data-gk-act="journal-all">'+(st.journalAll?"Show less":"Show all "+all.length)+"</button>":"")+"</section>";
  }

  function view(){
    const K_=K();if(!K_)return '<section class="gw-card"><p class="gw-dim">Candidates could not load.</p></section>';
    const s=K_.stats(),items=K_.search(st.q,{archive:st.archive,status:st.status});
    const stat=(n,l)=>"<span"+(n?"":' class="is-zero"')+"><b>"+n+"</b>"+l+"</span>";
    const head='<section class="gw-card gk-hero"><div class="gk-hero-id"><span class="gw-kicker">Recipients · private</span><h2>Candidates</h2><p class="gw-dim">Who a finished computer could go to. Never in the public summary, the group page, pictures or posts.</p></div>'
      +'<div class="gw-statrow">'+stat(s.total,"Candidates")+stat(s.awaiting,"Awaiting review")+stat(s.approved,"Approved")+stat(s.reserved,"Computers reserved")+stat(s.delivered,"Delivered")+"</div></section>";
    const scope=st.archive?[...K_.ARCHIVED]:K_.STATUSES.map(x=>x[0]).filter(k=>!K_.ARCHIVED.has(k));
    const bar='<div class="gw-bar gk-bar"><button type="button" class="gw-btn gw-main" data-gk-act="new">Register a candidate</button>'
      +'<div class="gw-fchips"><button type="button" class="gw-fchip'+(st.archive?"":" is-on")+'" data-gk-act="scope" data-gk-scope="active">Active <span>'+s.active+'</span></button><button type="button" class="gw-fchip'+(st.archive?" is-on":"")+'" data-gk-act="scope" data-gk-scope="archive">Archive <span>'+s.archived+"</span></button>"
      +'<select class="gw-fmore'+(st.status?" is-on":"")+'" data-gk-fstatus aria-label="Status"><option value="">Every status</option>'+scope.map(k=>'<option value="'+k+'"'+(st.status===k?" selected":"")+">"+esc(K_.STATUS_LABEL[k])+"</option>").join("")+"</select></div>"
      +'<input type="search" data-gk-q placeholder="Search name, place, referrer" value="'+attr(st.q)+'" aria-label="Search candidates"></div>';
    const empty=s.total?'<p class="gw-dim gk-none">'+(st.q||st.status?"No candidate matches.":st.archive?"Nothing in the archive. Delivered, declined and withdrawn candidates move here.":"No active candidates.")+"</p>"
      :'<section class="gw-card gk-none"><p class="gw-dim">No candidates yet. Register someone when they are nominated; nobody is approved or given a computer until you decide.</p></section>';
    const notice=(st.notice?'<div class="gw-notice" role="alert">'+esc(st.notice)+"</div>":"")+(st.ok?'<div class="gw-okmsg" role="status">'+esc(st.ok)+"</div>":"");
    return notice+(st.form?form():"")+head+bar+'<div class="gk-list">'+(items.map(card).join("")||empty)+"</div>"+journalCard();
  }

  /* Rig page: who the rig is for, and what they need it for. */
  function rigRecipient(rigId){
    const K_=K();if(!K_)return "";const c=K_.forRig(rigId);
    if(!c)return '<section class="gw-card gk-recipient"><h3>Recipient</h3><p class="gw-dim">Not assigned. Assign it from a candidate in Candidates.</p><button type="button" class="gw-link" data-gk-act="goto" data-gk-id="">Open Candidates</button></section>';
    return '<section class="gw-card gk-recipient"><h3>Recipient <span class="gw-dim gk-privtag">private</span></h3><p class="gk-recip-who"><b>'+esc(c.code)+" · "+esc(c.name)+"</b> "+chip(c.status)+"</p>"
      +(c.needs?'<p class="gk-needs"><span class="gw-dim">For:</span> '+esc(c.needs)+"</p>":"")+(K_.hasOf(c).length||c.equipment?'<p class="gk-needs"><span class="gw-dim">Already has:</span> '+esc([K_.hasOf(c).map(k=>K_.PERIPHERAL_LABEL[k]).join(", "),c.equipment].filter(Boolean).join("; "))+"</p>":"")+periphHint(c)
      +'<button type="button" class="gw-link" data-gk-act="goto" data-gk-id="'+attr(c.id)+'">Open candidate</button></section>';
  }

  const inPage=el=>!!(el&&el.closest&&el.closest("[data-gw-page]"));
  const ui=()=>globalThis.PN_GOODWILL_UI&&globalThis.PN_GOODWILL_UI.state;
  function formValues(f){const v={};Array.from(f.elements).forEach(el=>{if(!el.name)return;if(el.type==="checkbox"){if(el.name==="has"){v.has=v.has||[];if(el.checked)v.has.push(el.value)}else v[el.name]=el.checked}else v[el.name]=el.value});if(f.querySelector('[name="has"]')&&!v.has)v.has=[];return v}
  document.addEventListener("click",ev=>{
    const t=ev.target;if(!inPage(t))return;
    const b=t.closest("[data-gk-act]");if(!b)return;ev.preventDefault();
    const act=b.getAttribute("data-gk-act"),id=b.getAttribute("data-gk-id"),K_=K();
    switch(act){
      case "new":st.form={};st.notice="";refresh('[data-gk-form="new"] [name="name"]');try{window.scrollTo({top:0,behavior:"smooth"})}catch(_){}return;
      case "edit":st.form={id};st.notice="";refresh('[data-gk-form="edit"] [name="name"]');try{const f=document.querySelector("[data-gk-form=edit]");if(f)f.scrollIntoView({block:"start"})}catch(_){}return;
      case "form-cancel":st.form=null;st.notice="";refresh();return;
      case "toggle":if(st.open.has(id))st.open.delete(id);else st.open.add(id);st.confirm=null;refresh('[data-gk-card="'+id+'"] .gk-head');return;
      case "open":case "goto":{const u=ui();if(u){u.tab="candidates";u.notice="";u.ok=""}const c=id&&K_.candidate(id);if(c){st.archive=K_.archived(c);st.status="";st.q="";st.open.add(id)}refresh();const el=id&&document.querySelector('[data-gk-card="'+id+'"]');if(el)el.scrollIntoView({block:"start"});return}
      case "scope":st.archive=b.getAttribute("data-gk-scope")==="archive";st.status="";refresh();return;
      case "journal-all":st.journalAll=!st.journalAll;refresh();return;
      case "assign":{const sel=document.querySelector('[data-gk-rigpick="'+id+'"]');if(!sel)return;const r=G()&&G().rig(sel.value);done(K_.assignRig(id,sel.value),r?r.name+" assigned to "+K_.candidate(id).code+". Its status stays as you set it.":"");refresh();return}
      case "release":done(K_.releaseRig(id),"Rig released. It is free for another candidate.");refresh();return;
      case "anon":st.confirm={id,kind:"anon"};refresh();return;
      case "delete":st.confirm={id,kind:"delete"};refresh();return;
      case "check-edit":st.checkEdit=id;refresh('[data-gk-form="checked"] [name="checked"]');return;
      case "check-cancel":st.checkEdit=null;refresh();return;
      case "periph":{const res=K_.applyPeripherals(id);done(res,res.ok?res.value+" slot"+(res.value>1?"s":"")+" marked Not needed. No part was moved.":"");refresh();return}
      case "confirm-cancel":st.confirm=null;refresh();return;
      case "anon-confirm":done(K_.anonymize(id),"Personal details removed.");st.confirm=null;refresh();return;
      case "delete-confirm":{const code=(K_.candidate(id)||{}).code;if(done(K_.remove(id),"Deleted "+code+".")){st.open.delete(id);if(st.form&&st.form.id===id)st.form=null}st.confirm=null;refresh();return}
    }
  });
  document.addEventListener("change",ev=>{const t=ev.target;if(!inPage(t))return;if(t.matches("[data-gk-fstatus]")){st.status=t.value;refresh()}});
  document.addEventListener("input",ev=>{const t=ev.target;if(!inPage(t)||!t.matches("[data-gk-q]"))return;st.q=t.value;if(typeof renderDebounced==="function")renderDebounced("[data-gk-q]",180);else refresh("[data-gk-q]")});
  document.addEventListener("submit",ev=>{
    const f=ev.target;if(!inPage(f)||!f.matches("[data-gk-form]"))return;ev.preventDefault();
    const kind=f.getAttribute("data-gk-form"),id=f.getAttribute("data-gk-id"),v=formValues(f),K_=K();
    if(kind==="new"){const res=K_.create(v);if(done(res,res.ok?res.value.code+" registered as nominated. No rig is reserved.":"")){st.form=null;st.archive=false;st.status="";st.open.add(res.value.id)}else st.form={draft:v};refresh();return}
    if(kind==="edit"){if(done(K_.update(id,v),"Saved."))st.form=null;else st.form={id,draft:v};refresh();return}
    if(kind==="status"){const res=K_.setStatus(id,v.status,v.note);if(done(res,res.ok?"Status: "+K_.STATUS_LABEL[v.status]+".":"")&&K_.archived(res.value)!==st.archive){st.archive=K_.archived(res.value);st.status="";st.ok+=" Now in "+(st.archive?"the archive":"Active")+"."}refresh('[data-gk-card="'+id+'"] .gk-head');return}
    if(kind==="checked"){if(done(K_.setChecked(id,{checked:v.checked,how:v.how,date:v.date}),v.checked==="YES"?"Marked as checked.":"Marked as not checked."))st.checkEdit=null;refresh();return}
    if(kind==="note"){if(done(K_.addNote(id,v.text),"Note added."))f.reset();refresh('[data-gk-form="note"][data-gk-id="'+id+'"] input');return}
  });

  globalThis.PN_GOODWILL_CANDIDATES_UI=Object.freeze({view,rigRecipient,state:st});
})();

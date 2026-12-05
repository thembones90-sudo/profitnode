"use strict";
(function installQuests(){
  if(typeof ROUTES==="undefined"||typeof Store==="undefined"||typeof document==="undefined"||globalThis.PN_QUESTS)return;
  const ui={newOpen:false,editId:null,deleteId:null,stepEdit:null,archiveOpen:false,expanded:new Set(),notice:""};
  const icon={MAIN:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m3 7 4 4 5-6 5 6 4-4-2 12H5L3 7Z"/><path d="M5 19h14"/></svg>',SIDE:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 19 3-3M8 16l9-9 2-2-2-2-2 2-9 9M4 20l2-2"/><path d="m3 15 6 6"/></svg>'};
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const now=()=>new Date().toISOString();
  const id=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
  const list=()=>{const ledger=Store.load();if(!Array.isArray(ledger.quests))ledger.quests=[];return ledger.quests};
  const find=questId=>list().find(q=>q&&q.id===questId)||null;
  const validCategory=category=>category==="MAIN"||category==="SIDE";
  const titleOf=value=>String(value||"").trim().slice(0,160);
  const dateOf=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||""))?String(value):"";
  function showNotice(message){
    ui.notice=message;
    const wrap=document.querySelector('.pn-quests .q-wrap');
    if(wrap){let node=wrap.querySelector('.q-notice');if(!node){node=document.createElement('div');node.className='q-notice';node.setAttribute('role','alert');wrap.prepend(node);}node.textContent=message;}
    return false;
  }
  function commit(fn){
    if(Store._writeLocked)return showNotice("Changes cannot be saved while the ledger is locked.");
    const ledger=Store.load(),before=JSON.stringify(list()),result=fn(ledger.quests);
    if(result===false)return false;
    if(!Store.persist()){ledger.quests=JSON.parse(before);return showNotice(Store.error&&Store.error.message||"Quest could not be saved.");}
    ui.notice="";return result;
  }
  function active(category){return list().filter(q=>q&&q.status!=="COMPLETED"&&q.category===category).sort((a,b)=>(Number(a.position)||0)-(Number(b.position)||0)||String(a.createdAt||"").localeCompare(String(b.createdAt||""))||String(a.id).localeCompare(String(b.id)));}
  function nextPosition(category){return active(category).reduce((n,q)=>Math.max(n,Number(q.position)||0),0)+1;}
  function progress(q){const items=Array.isArray(q.subObjectives)?q.subObjectives:[];return items.length?{done:items.filter(x=>x&&x.done).length,total:items.length}:null;}
  function create(input){
    const title=titleOf(input&&input.title),category=input&&input.category;
    if(!title||!validCategory(category))return false;
    return commit(quests=>{const stamp=now(),q={id:id(),title,category,description:"",subObjectives:[],deadline:"",position:nextPosition(category),createdAt:stamp,completedAt:null,status:"ACTIVE"};quests.push(q);return q;});
  }
  function update(questId,input){
    const q=find(questId),title=titleOf(input&&input.title),category=input&&input.category,description=String(input&&input.description||"").trim().slice(0,4000),deadline=dateOf(input&&input.deadline);
    if(!q||!title||!validCategory(category))return false;
    if(q.title===title&&q.category===category&&(q.description||"")===description&&(q.deadline||"")===deadline){ui.notice="";return q;}
    return commit(()=>{if(q.category!==category){q.position=nextPosition(category);q.category=category;}q.title=title;q.description=description;q.deadline=deadline;q.updatedAt=now();return q;});
  }
  function remove(questId){if(!find(questId))return false;return commit(quests=>{quests.splice(quests.findIndex(q=>q.id===questId),1);return true;});}
  function complete(questId){const q=find(questId);if(!q||q.status==="COMPLETED")return false;return commit(()=>{q.status="COMPLETED";q.completedAt=now();q.updatedAt=q.completedAt;delete q.tracked;return q;});}
  function reopen(questId){const q=find(questId);if(!q||q.status!=="COMPLETED")return false;return commit(()=>{q.status="ACTIVE";q.completedAt=null;q.position=nextPosition(q.category);q.updatedAt=now();return q;});}
  function move(questId,direction){const q=find(questId);if(!q||q.status==="COMPLETED")return false;const ordered=active(q.category),i=ordered.findIndex(x=>x.id===questId),to=i+direction;if(i<0||to<0||to>=ordered.length)return false;return commit(()=>{[ordered[i],ordered[to]]=[ordered[to],ordered[i]];ordered.forEach((x,j)=>{x.position=j+1;});return true;});}
  function track(questId){const q=find(questId);if(!q||q.status==="COMPLETED")return false;if(q.tracked&&list().every(x=>x===q||!x.tracked))return q;return commit(quests=>{quests.forEach(x=>{if(x&&x!==q&&x.tracked)delete x.tracked;});q.tracked=true;return q;});}
  function untrack(questId){const q=find(questId);if(!q||!q.tracked)return false;return commit(()=>{delete q.tracked;return q;});}
  function moveTo(questId,beforeId){const q=find(questId);if(!q||q.status==="COMPLETED"||questId===beforeId)return false;const ordered=active(q.category).filter(x=>x.id!==questId),at=beforeId?ordered.findIndex(x=>x.id===beforeId):ordered.length;if(at<0)return false;ordered.splice(at,0,q);if(ordered.every((x,i)=>(Number(x.position)||0)===i+1))return q;return commit(()=>{ordered.forEach((x,i)=>{x.position=i+1;});q.updatedAt=now();return q;});}
  function tracked(){return list().find(q=>q&&q.tracked&&q.status!=="COMPLETED")||null;}
  function dueInfo(q){
    if(!q||!q.deadline||q.status==="COMPLETED")return null;
    const due=new Date(String(q.deadline).slice(0,10)+"T23:59:59");if(Number.isNaN(due.getTime()))return null;
    const today=new Date();today.setHours(0,0,0,0);const dueDay=new Date(due);dueDay.setHours(0,0,0,0);
    const days=Math.round((dueDay-today)/864e5);
    if(days<0)return{days,text:"Overdue "+(-days)+"d",tone:"bad"};
    if(days===0)return{days,text:"Due today",tone:"bad"};
    if(days===1)return{days,text:"Due tomorrow",tone:"warn"};
    return{days,text:"In "+days+"d",tone:days<=3?"warn":""};
  }
  function nextStep(q){const items=Array.isArray(q.subObjectives)?q.subObjectives:[];return items.find(s=>s&&!s.done)||null;}
  function ring(p){const pct=p&&p.total?p.done/p.total:0,c=2*Math.PI*21;return '<svg class="q-ring" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" class="q-ring-track"/><circle cx="24" cy="24" r="21" class="q-ring-fill" stroke-dasharray="'+(c*pct).toFixed(2)+' '+c.toFixed(2)+'" transform="rotate(-90 24 24)"/></svg>';}
  const trackIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
  function addStep(questId,text){const q=find(questId),title=titleOf(text);if(!q||!title)return false;return commit(()=>{if(!Array.isArray(q.subObjectives))q.subObjectives=[];q.subObjectives.push({id:id(),title,done:false});q.updatedAt=now();return q;});}
  function editStep(questId,stepId,text){const q=find(questId),step=q&&Array.isArray(q.subObjectives)&&q.subObjectives.find(x=>x.id===stepId),title=titleOf(text);if(!step||!title)return false;if(step.title===title){ui.notice="";return q;}return commit(()=>{step.title=title;q.updatedAt=now();return q;});}
  function toggleStep(questId,stepId){const q=find(questId),step=q&&Array.isArray(q.subObjectives)&&q.subObjectives.find(x=>x.id===stepId);if(!step)return false;return commit(()=>{step.done=!step.done;q.updatedAt=now();return q;});}
  function removeStep(questId,stepId){const q=find(questId),i=q&&Array.isArray(q.subObjectives)?q.subObjectives.findIndex(x=>x.id===stepId):-1;if(i<0)return false;return commit(()=>{q.subObjectives.splice(i,1);q.updatedAt=now();return q;});}
  function displayDate(value){if(!value)return"";const d=new Date(String(value).slice(0,10)+"T12:00:00");return Number.isNaN(d.getTime())?String(value).slice(0,10):d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});}
  function action(label,code,disabled){return '<button type="button" data-q-action="'+code+'" aria-label="'+attr(label)+'" title="'+attr(label)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';}
  function editForm(q){return '<form class="q-edit" data-q-form="edit"><label>Title<input name="title" required maxlength="160" value="'+attr(q.title)+'"></label><label>Category<select name="category"><option value="MAIN"'+(q.category==="MAIN"?' selected':'')+'>Main quest</option><option value="SIDE"'+(q.category==="SIDE"?' selected':'')+'>Side quest</option></select></label><label class="q-wide">Description<textarea name="description" maxlength="4000" rows="3">'+esc(q.description||'')+'</textarea></label><label>Deadline <span>(optional)</span><input name="deadline" type="date" value="'+attr(q.deadline||'')+'"></label><div class="q-form-actions"><button type="submit">Save changes</button>'+action('Cancel','cancel-edit')+'</div></form>';}
  function stepsHtml(q){
    const items=Array.isArray(q.subObjectives)?q.subObjectives:[];
    const rows=items.map(s=>'<li class="q-step'+(s.done?' is-done':'')+'" data-q-step="'+attr(s.id)+'"><label><input type="checkbox" data-q-check="'+attr(s.id)+'"'+(s.done?' checked':'')+'><span>'+esc(s.title)+'</span></label><span class="q-step-actions">'+action('Edit sub-objective','edit-step')+action('Remove sub-objective','remove-step')+'</span>'+(ui.stepEdit&&ui.stepEdit.questId===q.id&&ui.stepEdit.stepId===s.id?'<form data-q-form="step-edit"><input name="title" required maxlength="160" value="'+attr(s.title)+'" aria-label="Sub-objective"><button type="submit">Save</button>'+action('Cancel','cancel-step')+'</form>':'')+'</li>').join('');
    return '<div class="q-steps"><div class="q-steps-title">Sub-objectives'+(items.length?'<span>'+items.filter(s=>s.done).length+' / '+items.length+'</span>':'')+'</div>'+(items.length?'<ul>'+rows+'</ul>':'<p>No sub-objectives yet.</p>')+'<form data-q-form="step-add"><input name="title" required maxlength="160" placeholder="Add a sub-objective" aria-label="New sub-objective"><button type="submit">Add</button></form></div>';
  }
  function card(q,ordered,index){
    const open=ui.expanded.has(q.id),done=q.status==="COMPLETED",p=progress(q),cat=q.category==="SIDE"?"SIDE":"MAIN";
    const controls=done?action('Reopen','reopen')+action('Edit','edit')+action('Delete','delete'):(q.tracked?action('Stop tracking','untrack'):action('Track','track'))+(index>0?action('Move up','up'):'')+(index<ordered.length-1?action('Move down','down'):'')+action('Edit','edit')+action('Complete','complete')+action('Delete','delete');
    const due=dueInfo(q),next=!done&&!open?nextStep(q):null;
    const meta=(done?'<span>Completed '+esc(displayDate(q.completedAt))+'</span>':'')+(q.tracked&&!done?'<span class="q-tag-tracked">'+trackIcon+'Tracking</span>':'')+(due?'<span class="q-due" data-tone="'+due.tone+'" title="Due '+attr(displayDate(q.deadline))+'">'+esc(due.text)+'</span>':(!done&&q.deadline?'<span>Due '+esc(displayDate(q.deadline))+'</span>':''))+(p?'<span class="q-steps-count">'+p.done+' / '+p.total+' sub-objectives</span>':'')+(done?'<span>'+cat.toLowerCase()+' quest</span>':'');
    const head='<div class="q-card-head">'+(done?'':'<span class="q-grip" aria-hidden="true" title="Drag to reorder"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg></span>')+'<span class="q-sigil'+(p?' has-ring':'')+'">'+(p?ring(p):'')+icon[cat]+'</span><div class="q-identity"><button type="button" class="q-title" data-q-action="expand" aria-expanded="'+open+'">'+esc(q.title)+'</button><div class="q-meta">'+meta+'</div>'+(next?'<div class="q-next"><span>Next</span>'+esc(next.title)+'</div>':'')+'</div><div class="q-actions">'+controls+'</div><button type="button" class="q-chevron" data-q-action="expand" aria-label="'+(open?'Collapse':'Expand')+' quest" aria-expanded="'+open+'">⌄</button></div>';
    const body=open?'<div class="q-card-body">'+(ui.editId===q.id?editForm(q):'<div class="q-description">'+(q.description?'<p>'+esc(q.description)+'</p>':'<p class="q-muted">No description added.</p>')+'</div>'+stepsHtml(q))+(ui.deleteId===q.id?'<div class="q-confirm" role="group" aria-label="Confirm deletion"><span>Delete this quest permanently?</span><button type="button" data-q-action="confirm-delete">Delete quest</button>'+action('Keep quest','cancel-delete')+'</div>':'')+'</div>':'';
    return '<article class="q-card q-'+cat.toLowerCase()+(done?' is-complete':'')+(q.tracked&&!done?' is-tracked':'')+'" data-quest-id="'+attr(q.id)+'" data-q-category="'+cat+'"'+(done?'':' draggable="true"')+(open?' data-open="true"':'')+'>'+head+body+'</article>';
  }
  function section(category){
    const rows=active(category),main=category==="MAIN",steps=rows.reduce((t,q)=>{const p=progress(q);return p?{d:t.d+p.done,n:t.n+p.total}:t},{d:0,n:0}),soon=rows.filter(q=>{const d=dueInfo(q);return d&&d.days<=3}).length;
    const stats=[rows.length+' active'].concat(soon?[soon+' due soon']:[]).concat(steps.n?[Math.round(100*steps.d/steps.n)+'% of steps done']:[]);
    const quick='<form class="q-quick" data-q-form="quick" data-q-category="'+category+'"><span class="q-quick-plus" aria-hidden="true">+</span><input name="title" maxlength="160" autocomplete="off" aria-label="Add a '+(main?'main':'side')+' quest" placeholder="'+(main?'Add a main quest… (press Enter)':'Add a side quest… (press Enter)')+'"></form>';
    const empty='<div class="q-empty"><span class="q-empty-mark">'+icon[category]+'</span><span>'+(main?'No main quests yet. Main quests are the long game: the ambitions worth weeks of work.':'No side quests yet. Side quests are the next moves: smaller jobs you want to remember.')+'</span></div>';
    return '<section class="q-section q-section-'+category.toLowerCase()+'" data-q-section="'+category+'"><header><span class="q-section-mark">'+icon[category]+'</span><div><span class="q-eyebrow">'+(main?'The long game':'The next moves')+'</span><h2>'+(main?'Main quests':'Side quests')+'</h2></div><span class="q-stats">'+stats.map(esc).join(' · ')+'</span></header>'+quick+'<div class="q-list">'+(rows.map((q,i)=>card(q,rows,i)).join('')||empty)+'</div></section>';
  }
  function focusStrip(){
    const t=tracked(),attention=list().filter(q=>q&&q.status!=="COMPLETED"&&!q.tracked).map(q=>({q,d:dueInfo(q)})).filter(x=>x.d&&x.d.days<=3).sort((a,b)=>a.d.days-b.d.days);
    let out='';
    if(t){const p=progress(t),n=nextStep(t),d=dueInfo(t),cat=t.category==="SIDE"?"SIDE":"MAIN";
      out+='<section class="q-tracked q-'+cat.toLowerCase()+'" data-quest-id="'+attr(t.id)+'" aria-label="Tracked quest"><span class="q-tracked-mark">'+trackIcon+'</span><div class="q-tracked-body"><span class="q-tracked-label">Tracking · '+(cat==="MAIN"?'main':'side')+' quest</span><button type="button" class="q-tracked-title" data-q-action="jump">'+esc(t.title)+'</button><div class="q-tracked-meta">'+(n?'<span>Next: <b>'+esc(n.title)+'</b></span>':p?'<span>All sub-objectives done</span>':'')+(p?'<span>'+p.done+' / '+p.total+'</span>':'')+(d?'<span class="q-due" data-tone="'+d.tone+'">'+esc(d.text)+'</span>':'')+'</div></div>'+(p?'<div class="q-tracked-bar" aria-hidden="true"><i style="width:'+Math.round(100*p.done/p.total)+'%"></i></div>':'')+action('Stop tracking','untrack')+'</section>';}
    if(attention.length)out+='<section class="q-attention" aria-label="Needs attention"><h3>Needs attention</h3><div>'+attention.map(x=>'<button type="button" class="q-attention-item q-'+(x.q.category==="SIDE"?'side':'main')+'" data-quest-id="'+attr(x.q.id)+'" data-q-action="jump"><span class="q-due" data-tone="'+x.d.tone+'">'+esc(x.d.text)+'</span>'+esc(x.q.title)+'</button>').join('')+'</div></section>';
    return out;
  }
  function renderQuests(){
    const archived=list().filter(q=>q&&q.status==="COMPLETED").sort((a,b)=>String(b.completedAt||'').localeCompare(String(a.completedAt||'')));
    const form=ui.newOpen?'<form class="q-create" data-q-form="create"><label>Quest title<input name="title" required maxlength="160" autofocus placeholder="What do you want to accomplish?"></label><label>Category<select name="category"><option value="MAIN">Main quest</option><option value="SIDE">Side quest</option></select></label><button type="submit">Create quest</button>'+action('Cancel','cancel-new')+'</form>':'';
    const archive='<section class="q-archive"><button type="button" class="q-archive-toggle" data-q-action="archive" aria-expanded="'+ui.archiveOpen+'"><span>Completed quest archive</span><span>'+archived.length+' completed</span><i aria-hidden="true">⌄</i></button>'+(ui.archiveOpen?'<div class="q-archive-list">'+(archived.map((q,i)=>card(q,archived,i)).join('')||'<div class="q-empty">Completed quests will rest here.</div>')+'</div>':'')+'</section>';
    return pageHeader('Quests','A private journal for the things you intend to do.','<button type="button" class="btn btn-primary" data-q-action="new">New quest</button>').replace('<div class="topbar"','<div class="topbar" data-q-top')+'<main class="content pn-quests" data-quests-page><div class="q-wrap">'+(ui.notice?'<div class="q-notice" role="alert">'+esc(ui.notice)+'</div>':'')+form+focusStrip()+section('MAIN')+section('SIDE')+archive+'</div></main>';
  }
  const road=ROUTES.findIndex(r=>r.key==='roadto');ROUTES.splice(road>=0?road+1:ROUTES.length,0,{key:'quests',label:'QUESTS',render:renderQuests});
  function refresh(focus){render();if(focus){const node=document.querySelector(focus);if(node&&node.focus)node.focus();}}
  document.addEventListener('click',ev=>{
    const button=ev.target&&ev.target.closest&&ev.target.closest('[data-q-action]');if(!button)return;
    const code=button.getAttribute('data-q-action'),host=button.closest('[data-quest-id]'),questId=host&&host.getAttribute('data-quest-id');
    if(!button.closest('[data-quests-page]')&&code!=='new')return;
    ev.preventDefault();
    if(code==='new'){ui.newOpen=true;refresh('[data-q-form="create"] [name="title"]');return;}
    if(code==='cancel-new'){ui.newOpen=false;ui.notice='';refresh();return;}
    if(code==='archive'){ui.archiveOpen=!ui.archiveOpen;refresh();return;}
    if(!questId)return;
    if(code==='expand'){ui.expanded.has(questId)?ui.expanded.delete(questId):ui.expanded.add(questId);refresh('[data-quest-id="'+questId+'"] .q-title');return;}
    if(code==='edit'){ui.expanded.add(questId);ui.editId=questId;refresh('[data-quest-id="'+questId+'"] [data-q-form="edit"] [name="title"]');return;}
    if(code==='cancel-edit'){ui.editId=null;ui.notice='';refresh();return;}
    if(code==='delete'){ui.expanded.add(questId);ui.deleteId=questId;refresh();return;}
    if(code==='cancel-delete'){ui.deleteId=null;refresh();return;}
    if(code==='confirm-delete'){if(remove(questId)){ui.deleteId=null;ui.expanded.delete(questId);refresh();}return;}
    if(code==='complete'){if(complete(questId)){ui.expanded.delete(questId);refresh();}return;}
    if(code==='reopen'){if(reopen(questId)){ui.expanded.delete(questId);refresh();}return;}
    if(code==='up'||code==='down'){if(move(questId,code==='up'?-1:1))refresh();return;}
    if(code==='track'){if(track(questId))refresh();return;}
    if(code==='untrack'){if(untrack(questId))refresh();return;}
    if(code==='jump'){ui.expanded.add(questId);refresh();const node=document.querySelector('.q-list [data-quest-id="'+questId+'"]');if(node){node.scrollIntoView({block:'center',behavior:'smooth'});const t=node.querySelector('.q-title');if(t&&t.focus)t.focus({preventScroll:true});}return;}
    const stepHost=button.closest('[data-q-step]'),stepId=stepHost&&stepHost.getAttribute('data-q-step');
    if(code==='edit-step'&&stepId){ui.expanded.add(questId);ui.stepEdit={questId,stepId};refresh('[data-quest-id="'+questId+'"] [data-q-form="step-edit"] [name="title"]');return;}
    if(code==='cancel-step'){ui.stepEdit=null;ui.notice='';refresh();return;}
    if(code==='remove-step'&&stepId){if(removeStep(questId,stepId))refresh();}
  });
  document.addEventListener('change',ev=>{const input=ev.target&&ev.target.closest&&ev.target.closest('[data-q-check]');if(!input||!input.closest('[data-quests-page]'))return;const host=input.closest('[data-quest-id]');if(!host)return;if(toggleStep(host.getAttribute('data-quest-id'),input.getAttribute('data-q-check')))refresh('[data-q-check="'+input.getAttribute('data-q-check')+'"]');else input.checked=!input.checked;});
  document.addEventListener('submit',ev=>{
    const form=ev.target&&ev.target.closest&&ev.target.closest('[data-q-form]');if(!form||!form.closest('[data-quests-page]'))return;ev.preventDefault();
    const kind=form.getAttribute('data-q-form'),host=form.closest('[data-quest-id]'),questId=host&&host.getAttribute('data-quest-id'),value=name=>(form.elements.namedItem(name)||{}).value||'';
    if(kind==='quick'){const title=value('title'),category=form.getAttribute('data-q-category');if(!titleOf(title))return;const q=create({title,category});if(q)refresh('[data-q-form="quick"][data-q-category="'+category+'"] [name="title"]');return;}
    if(kind==='create'){const q=create({title:value('title'),category:value('category')});if(q){ui.newOpen=false;ui.expanded.add(q.id);refresh();}return;}
    if(kind==='edit'){if(update(questId,{title:value('title'),category:value('category'),description:value('description'),deadline:value('deadline')})){ui.editId=null;refresh();}return;}
    if(kind==='step-add'){if(addStep(questId,value('title')))refresh('[data-quest-id="'+questId+'"] [data-q-form="step-add"] [name="title"]');return;}
    if(kind==='step-edit'&&ui.stepEdit){if(editStep(questId,ui.stepEdit.stepId,value('title'))){ui.stepEdit=null;refresh();}}
  });
  let dragId=null;
  document.addEventListener('dragstart',ev=>{const card=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card[draggable="true"]');if(!card||!card.closest('[data-quests-page]'))return;if(ev.target.closest('input,textarea,select,form,.q-card-body')){ev.preventDefault();return;}dragId=card.getAttribute('data-quest-id');card.classList.add('is-dragging');try{ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',dragId);}catch(_){}});
  document.addEventListener('dragover',ev=>{if(!dragId)return;const over=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card');const src=find(dragId);if(!over||!src||over.getAttribute('data-q-category')!==src.category)return;ev.preventDefault();document.querySelectorAll('.q-card.is-drop-before,.q-card.is-drop-after').forEach(n=>n.classList.remove('is-drop-before','is-drop-after'));if(over.getAttribute('data-quest-id')===dragId)return;const r=over.getBoundingClientRect();over.classList.add(ev.clientY<r.top+r.height/2?'is-drop-before':'is-drop-after');});
  document.addEventListener('drop',ev=>{if(!dragId)return;const over=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card');const id=dragId;dragId=null;if(!over)return;ev.preventDefault();const after=over.classList.contains('is-drop-after'),target=over.getAttribute('data-quest-id');let before=target;if(after){const next=over.nextElementSibling;before=next&&next.matches('.q-card')?next.getAttribute('data-quest-id'):null;}if(before!==id&&moveTo(id,before))refresh();else refresh();});
  document.addEventListener('dragend',()=>{dragId=null;document.querySelectorAll('.q-card.is-dragging,.q-card.is-drop-before,.q-card.is-drop-after').forEach(n=>n.classList.remove('is-dragging','is-drop-before','is-drop-after'));});

  /* tracked quest on COMMAND (read-only) */
  const dash=ROUTES.find(r=>r&&r.key==='dashboard');
  if(dash&&!dash.__pnQuestTracker){const prev=dash.render;dash.render=function(){const html=String(prev.apply(this,arguments));try{const t=tracked();if(!t)return html;const p=progress(t),n=nextStep(t),d=dueInfo(t),cat=t.category==="SIDE"?'side':'main';const chip='<a class="q-cmd-tracker q-'+cat+'" href="#" data-q-cmd-open="'+attr(t.id)+'"><span class="q-cmd-mark">'+trackIcon+'</span><span class="q-cmd-body"><span class="q-cmd-label">Tracked quest</span><b>'+esc(t.title)+'</b>'+(n?'<span>Next: '+esc(n.title)+'</span>':'')+'</span>'+(p?'<span class="q-cmd-progress">'+p.done+' / '+p.total+'</span>':'')+(d?'<span class="q-due" data-tone="'+d.tone+'">'+esc(d.text)+'</span>':'')+'</a>';const i=html.search(/<(?:main|div)[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>/);if(i<0)return html;const end=html.indexOf('>',i)+1;return html.slice(0,end)+chip+html.slice(end);}catch(_){return html;}};dash.__pnQuestTracker=true;}
  document.addEventListener('click',ev=>{const a=ev.target&&ev.target.closest&&ev.target.closest('[data-q-cmd-open]');if(!a)return;ev.preventDefault();ui.expanded.add(a.getAttribute('data-q-cmd-open'));state.route='quests';render();const node=document.querySelector('.q-list [data-quest-id="'+a.getAttribute('data-q-cmd-open')+'"]');if(node)node.scrollIntoView({block:'center'});});

  const style=document.createElement('style');style.id='pn-quests-style';style.textContent=`
    .pn-quests{background:#100c16!important;color:#f4f0f8;font-family:'IBM Plex Sans',system-ui,sans-serif;padding:26px clamp(20px,3vw,48px) 72px!important;min-height:calc(100vh - 82px)}
    .pn-quests .q-wrap{max-width:1280px;margin:0 auto}.pn-quests button,.pn-quests input,.pn-quests textarea,.pn-quests select{font:inherit}.pn-quests button{cursor:pointer}.pn-quests button:disabled{opacity:.28;cursor:default}.pn-quests button:focus-visible,.pn-quests input:focus-visible,.pn-quests select:focus-visible,.pn-quests textarea:focus-visible{outline:2px solid #f1c879;outline-offset:2px}
    .q-section{--q-accent:#d5af68;--q-wash:rgba(213,175,104,.075);--q-line:rgba(213,175,104,.27);margin:0 0 32px}.q-section-side{--q-accent:#b9c7d0;--q-wash:rgba(185,199,208,.045);--q-line:rgba(185,199,208,.2)}
    .q-section>header{display:flex;align-items:center;gap:13px;padding:0 0 13px;border-bottom:1px solid var(--q-line);margin-bottom:13px}.q-section-mark,.q-sigil{display:grid;place-items:center;color:var(--q-accent)}.q-section-mark{width:42px;height:42px;border:1px solid var(--q-line);border-radius:10px;background:var(--q-wash)}.q-section-mark svg{width:23px;height:23px}.q-eyebrow{display:block;color:var(--q-accent);font:700 10px/1.4 'IBM Plex Mono',monospace;letter-spacing:.16em}.q-section h2{margin:2px 0 0;font:700 22px/1.15 'IBM Plex Sans',sans-serif;letter-spacing:.015em}.q-count{margin-left:auto;color:#a69bad;font:500 13px 'IBM Plex Mono',monospace}
    .q-list,.q-archive-list{display:grid;gap:9px}.q-card{--q-accent:#d5af68;--q-wash:rgba(213,175,104,.07);--q-line:rgba(213,175,104,.27);position:relative;overflow:hidden;border:1px solid var(--q-line);border-radius:11px;background:linear-gradient(115deg,var(--q-wash),rgba(25,20,32,.97) 36%,#18131f);box-shadow:0 8px 24px rgba(0,0,0,.12);animation:q-arrive .2s ease both}.q-card.q-side{--q-accent:#b9c7d0;--q-wash:rgba(185,199,208,.055);--q-line:rgba(185,199,208,.2)}.q-card.is-complete{opacity:.7;filter:saturate(.7)}.q-card:hover,.q-card:focus-within{border-color:var(--q-accent)}.q-card-head{display:flex;align-items:center;gap:16px;padding:16px 19px;min-height:74px}.q-sigil{flex:0 0 38px;width:38px;height:38px;border:1px solid var(--q-line);border-radius:9px;background:var(--q-wash)}.q-sigil svg{width:22px;height:22px}.q-identity{flex:1;min-width:0}.q-title{display:block;max-width:100%;padding:0;border:0;background:none;text-align:left;color:#f8f4fb;font:650 17px/1.3 'IBM Plex Sans',sans-serif!important;overflow-wrap:anywhere}.q-title:hover{text-decoration:underline;text-underline-offset:4px}.q-meta{display:flex;flex-wrap:wrap;gap:6px 15px;margin-top:5px;color:#aaa0b4;font:500 11px/1.3 'IBM Plex Mono',monospace}.q-actions{display:flex;align-items:center;gap:5px;opacity:0;pointer-events:none;transition:opacity .14s}.q-card:hover .q-actions,.q-card:focus-within .q-actions,.q-card[data-open] .q-actions{opacity:1;pointer-events:auto}.q-actions button,.q-step-actions button{padding:5px 7px;border:1px solid rgba(255,255,255,.13);border-radius:5px;background:rgba(255,255,255,.035);color:#cfc5d5;font-size:11px!important}.q-actions button:hover,.q-step-actions button:hover{color:#fff;border-color:var(--q-accent)}.q-chevron{color:#958a9e;font-size:19px;transition:transform .16s}.q-card[data-open] .q-chevron{transform:rotate(180deg)}
    .q-card-body{padding:0 19px 18px 73px;border-top:1px solid rgba(255,255,255,.065)}.q-description{padding:12px 0;color:#d3c9d9;font-size:13px;line-height:1.55;white-space:pre-wrap}.q-description p{margin:0}.q-muted,.q-steps>p{color:#897f91!important}.q-steps{margin-top:4px}.q-steps-title{display:flex;gap:10px;align-items:center;color:var(--q-accent);font:700 11px/1.4 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase}.q-steps-title span{color:#a89dae;font-weight:400;letter-spacing:0}.q-steps ul{padding:0;margin:10px 0;list-style:none}.q-step{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.055)}.q-step>label{display:flex;align-items:center;gap:10px;flex:1;min-width:0;color:#eee8f2;font-size:13px}.q-step input[type=checkbox]{accent-color:var(--q-accent);width:15px;height:15px}.q-step.is-done>label span{text-decoration:line-through;color:#9b91a2}.q-step-actions{display:flex;gap:5px;opacity:0}.q-step:hover .q-step-actions,.q-step:focus-within .q-step-actions{opacity:1}.q-step form{display:flex;gap:8px;flex-basis:100%;padding-left:25px}.q-step form input{flex:1}
    .q-create,.q-edit{display:grid;grid-template-columns:minmax(0,2fr) minmax(170px,1fr) auto auto;gap:12px;align-items:end;padding:17px 19px;margin:0 0 27px;border:1px solid rgba(213,175,104,.34);border-radius:10px;background:#1d1724}.q-edit{grid-template-columns:minmax(0,2fr) minmax(160px,1fr);margin:15px 0 0;padding:0;border:0;background:none}.q-create label,.q-edit label{display:grid;gap:6px;color:#b8abbf;font-size:11px;font-weight:600}.q-create input,.q-create select,.q-edit input,.q-edit select,.q-edit textarea,.q-steps form input{min-height:36px;padding:8px 11px;border:1px solid rgba(255,255,255,.16);border-radius:6px;background:#241d2c;color:#f8f5fa}.q-edit textarea{resize:vertical}.q-edit .q-wide{grid-column:1/-1}.q-edit label span{font-weight:400}.q-create>button,.q-edit button[type=submit],.q-steps form button[type=submit],.q-confirm button:first-of-type{min-height:36px;padding:0 14px;border:1px solid var(--q-accent,#d5af68);border-radius:6px;background:rgba(213,175,104,.13);color:#f8e3b8;font-size:12px;font-weight:700}.q-create>button:last-child,.q-form-actions button:last-child{border-color:rgba(255,255,255,.13);background:transparent;color:#c6bacb}.q-form-actions{display:flex;gap:9px;grid-column:1/-1}.q-form-actions button{min-height:36px;padding:0 13px;border-radius:6px}.q-steps>p{font-size:12px}.q-steps>form{display:flex;gap:9px;margin-top:12px;max-width:550px}.q-steps>form input{flex:1;min-width:0}.q-steps>form button{min-width:65px}.q-confirm{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px;padding:10px 12px;border:1px solid #8d4248;border-radius:7px;background:rgba(132,43,54,.12);color:#ffd4d6;font-size:12px}.q-confirm button{padding:6px 11px;border-radius:5px}.q-notice{padding:10px 14px;margin:0 0 15px;border:1px solid #be5662;border-radius:7px;color:#ffccd2;background:rgba(150,40,55,.13)}
    .q-empty{padding:26px 22px;border:1px dashed var(--q-line,rgba(185,199,208,.2));border-radius:10px;background:rgba(255,255,255,.018);color:#a99fb0;font-size:13px}.q-archive{margin-top:36px;border-top:1px solid rgba(255,255,255,.12)}.q-archive-toggle{display:flex;align-items:center;gap:14px;width:100%;padding:17px 2px;border:0;background:none;color:#e3dce7;text-align:left;font:650 15px 'IBM Plex Sans',sans-serif!important}.q-archive-toggle span:nth-child(2){margin-left:auto;color:#968d9e;font:500 11px 'IBM Plex Mono',monospace}.q-archive-toggle i{font-style:normal;color:#968d9e;transition:transform .16s}.q-archive-toggle[aria-expanded=true] i{transform:rotate(180deg)}.q-archive-list{padding-bottom:20px}
    @keyframes q-arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@media(prefers-reduced-motion:reduce){.q-card{animation:none}.q-actions,.q-chevron,.q-archive-toggle i{transition:none}}@media(max-width:1100px){.q-actions{opacity:1;pointer-events:auto}.q-card-head{flex-wrap:wrap}.q-actions{order:3;width:100%;padding-left:54px}.q-create{grid-template-columns:1fr 170px}.q-create>button{min-height:36px}}`;
  document.head.appendChild(style);
  style.textContent+='[data-q-action="new"].btn-primary{background:#5b4228!important;color:#ffe6b8!important;border:1px solid #ad844d!important;box-shadow:inset 0 1px rgba(255,255,255,.08)!important}[data-q-action="new"].btn-primary:hover{background:#735536!important}.q-section-main .q-card-head{min-height:84px}.q-section-main .q-card{box-shadow:0 10px 30px rgba(0,0,0,.18),inset 3px 0 0 rgba(213,175,104,.35)}.q-empty{display:flex;align-items:center;gap:15px;min-height:92px}.q-empty-mark{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;color:var(--q-accent);opacity:.65}.q-empty-mark svg{width:26px;height:26px}.q-chevron{width:28px;height:28px;padding:0;border:0;border-radius:5px;background:transparent;color:#958a9e}.q-chevron:hover{background:rgba(255,255,255,.06);color:#f2d4a4}.q-chevron:focus-visible{outline:2px solid var(--q-accent);outline-offset:2px}@media(max-width:700px){.pn-quests{padding:18px 14px 48px!important}.q-create,.q-edit{grid-template-columns:minmax(0,1fr)}.q-card-head{gap:9px;padding:13px}.q-card-body{padding:0 13px 15px}.q-actions{padding-left:0;flex-wrap:wrap}.q-step>label span{overflow-wrap:anywhere}.q-section h2{font-size:18px}}';

  style.textContent+=`
    .topbar[data-q-top]{background:#120e18!important;border-bottom:1px solid rgba(255,255,255,.075)!important;box-shadow:none!important}
    .topbar[data-q-top]:before,.topbar[data-q-top]:after{content:none!important;display:none!important}
    .topbar[data-q-top] h1{font:600 24px/1.15 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;color:#f4f0f8!important;text-shadow:none!important}
    .topbar[data-q-top] h1:before{content:none!important;display:none!important}
    .topbar[data-q-top] .sub{font:400 13px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important;text-transform:none!important;color:#9b92a6!important}
    .topbar[data-q-top] [data-q-action="new"].btn-primary{min-height:38px;padding:0 16px!important;border-radius:6px!important;clip-path:none!important;font:600 13px/1 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.01em!important;text-transform:none!important}
    .pn-quests .q-section{position:relative;margin:0 0 34px}
    .pn-quests .q-section>header{align-items:flex-end;border-bottom:0;padding-bottom:10px;margin-bottom:10px}
    .pn-quests .q-section>header:after{content:"";position:absolute;left:0;right:0;top:56px;height:1px;background:linear-gradient(90deg,var(--q-line),transparent 70%)}
    .pn-quests .q-section-mark{width:44px;height:44px;border-radius:12px;box-shadow:0 0 22px var(--q-wash)}
    .pn-quests .q-eyebrow{font:600 11px/1.4 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.06em!important;text-transform:uppercase}
    .pn-quests .q-section h2{font:650 22px/1.15 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:0!important}
    .pn-quests .q-section-main h2{color:#f6e3bd}
    .pn-quests .q-stats{margin-left:auto;padding-bottom:4px;color:#9b92a6;font:500 12.5px/1.3 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
    .pn-quests .q-quick{display:flex;align-items:center;gap:10px;margin:4px 0 12px;padding:0 12px;border:1px dashed var(--q-line);border-radius:10px;background:rgba(255,255,255,.012);transition:border-color .15s ease,background-color .15s ease}
    .pn-quests .q-quick:focus-within{border-style:solid;border-color:var(--q-accent);background:var(--q-wash)}
    .pn-quests .q-quick-plus{color:var(--q-accent);font:500 18px/1 'IBM Plex Sans',system-ui,sans-serif;opacity:.8}
    .pn-quests .q-quick input{flex:1;min-width:0;min-height:42px;padding:0;border:0;background:transparent;color:#f4f0f8;font:400 14px/1.3 'IBM Plex Sans',system-ui,sans-serif}
    .pn-quests .q-quick input::placeholder{color:#7d7589}
    .pn-quests .q-quick input:focus-visible{outline:none}
    .pn-quests .q-card{transition:border-color .15s ease,transform .15s ease,box-shadow .15s ease,opacity .15s ease}
    .pn-quests .q-card:not(.is-complete):hover{transform:translateY(-1px);box-shadow:0 12px 30px rgba(0,0,0,.3)}
    .pn-quests .q-card-head{position:relative}
    .pn-quests .q-grip{position:absolute;left:3px;top:50%;width:14px;height:22px;margin-top:-11px;color:#5f566a;opacity:0;cursor:grab;transition:opacity .15s ease}
    .pn-quests .q-grip svg{width:14px;height:22px}
    .pn-quests .q-card:hover .q-grip{opacity:1}
    .pn-quests .q-card[draggable="true"]{cursor:default}
    .pn-quests .q-card.is-dragging{opacity:.45}
    .pn-quests .q-card.is-drop-before{box-shadow:0 -3px 0 0 var(--q-accent)}
    .pn-quests .q-card.is-drop-after{box-shadow:0 3px 0 0 var(--q-accent)}
    .pn-quests .q-sigil{position:relative}
    .pn-quests .q-sigil.has-ring{border-color:transparent;background:transparent}
    .pn-quests .q-ring{position:absolute;inset:-5px;width:calc(100% + 10px);height:calc(100% + 10px);pointer-events:none}
    .pn-quests .q-ring circle{fill:none;stroke-width:3}
    .pn-quests .q-ring-track{stroke:rgba(255,255,255,.08)}
    .pn-quests .q-ring-fill{stroke:var(--q-accent);stroke-linecap:round;transition:stroke-dasharray .3s ease}
    .pn-quests .q-meta{font:500 12px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;align-items:center}
    .pn-quests .q-due{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.06);color:#c9c1d2;font:500 11.5px/1.5 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
    .pn-quests .q-due[data-tone="warn"],.q-cmd-tracker .q-due[data-tone="warn"]{background:rgba(242,201,76,.1);color:#f2c94c}
    .pn-quests .q-due[data-tone="bad"],.q-cmd-tracker .q-due[data-tone="bad"]{background:rgba(255,107,107,.12);color:#ff8585}
    .pn-quests .q-tag-tracked{display:inline-flex;align-items:center;gap:5px;color:var(--q-accent);font-weight:600}
    .pn-quests .q-tag-tracked svg{width:13px;height:13px}
    .pn-quests .q-next{margin-top:6px;color:#c9c1d2;font:400 13px/1.35 'IBM Plex Sans',system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pn-quests .q-next span{margin-right:8px;color:var(--q-accent);font-size:11.5px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
    .pn-quests .q-card.is-tracked{border-color:var(--q-accent);box-shadow:0 0 0 1px var(--q-line),0 12px 34px rgba(0,0,0,.28),0 0 28px var(--q-wash)}
    .pn-quests .q-steps-title{font:600 11.5px/1.4 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.06em!important}
    .pn-quests .q-archive-toggle span:nth-child(2){font:500 12px 'IBM Plex Sans',system-ui,sans-serif!important}
    .pn-quests .q-tracked{--q-accent:#d5af68;--q-wash:rgba(213,175,104,.1);--q-line:rgba(213,175,104,.38);position:relative;display:flex;align-items:center;gap:16px;margin:0 0 18px;padding:16px 18px;border:1px solid var(--q-line);border-radius:12px;overflow:hidden;
      background:radial-gradient(ellipse 60% 140% at 0% 50%,var(--q-wash),transparent 70%),#1a1422;box-shadow:0 14px 40px rgba(0,0,0,.3)}
    .pn-quests .q-tracked.q-side{--q-accent:#b9c7d0;--q-wash:rgba(185,199,208,.08);--q-line:rgba(185,199,208,.3)}
    .pn-quests .q-tracked-mark{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;border:1px solid var(--q-line);color:var(--q-accent);background:var(--q-wash);animation:q-pulse 2.6s ease-in-out infinite}
    .pn-quests .q-tracked-mark svg{width:22px;height:22px}
    .pn-quests .q-tracked-body{flex:1;min-width:0}
    .pn-quests .q-tracked-label{display:block;color:var(--q-accent);font:600 11px/1.4 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
    .pn-quests .q-tracked-title{display:block;max-width:100%;padding:0;border:0;background:none;color:#f8f4fb;text-align:left;font:650 18px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;overflow-wrap:anywhere}
    .pn-quests .q-tracked-title:hover{text-decoration:underline;text-underline-offset:4px}
    .pn-quests .q-tracked-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-top:5px;color:#9b92a6;font:400 13px/1.35 'IBM Plex Sans',system-ui,sans-serif}
    .pn-quests .q-tracked-meta b{color:#e8e1ee;font-weight:500}
    .pn-quests .q-tracked-bar{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.05)}
    .pn-quests .q-tracked-bar i{display:block;height:100%;background:var(--q-accent);box-shadow:0 0 10px var(--q-accent)}
    .pn-quests .q-tracked>button[data-q-action]{flex:none;padding:6px 11px;border:1px solid rgba(255,255,255,.13);border-radius:6px;background:transparent;color:#c9c1d2;font-size:12px!important}
    .pn-quests .q-tracked>button[data-q-action]:hover{border-color:var(--q-accent);color:#fff}
    .pn-quests .q-attention{margin:0 0 26px}
    .pn-quests .q-attention h3{margin:0 0 8px;color:#ff8aa0;font:600 12px/1.4 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
    .pn-quests .q-attention>div{display:flex;flex-wrap:wrap;gap:8px}
    .pn-quests .q-attention-item{display:inline-flex;align-items:center;gap:9px;max-width:100%;padding:7px 12px 7px 7px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:#18131f;color:#e8e1ee;font:500 13px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;text-align:left}
    .pn-quests .q-attention-item:hover{border-color:rgba(255,255,255,.22);background:#1e1828}
    .pn-quests .q-attention-item.q-main{box-shadow:inset 3px 0 0 #d5af68}
    @keyframes q-pulse{0%,100%{box-shadow:0 0 0 0 var(--q-wash)}50%{box-shadow:0 0 0 7px transparent}}
    @media(prefers-reduced-motion:reduce){.pn-quests .q-tracked-mark{animation:none}.pn-quests .q-card{transition:none}}
    @media(max-width:700px){.pn-quests .q-stats{display:none}.pn-quests .q-tracked{flex-wrap:wrap}.pn-quests .q-grip{display:none}}
    .q-cmd-tracker{--q-accent:#d5af68;--q-wash:rgba(213,175,104,.1);--q-line:rgba(213,175,104,.34);display:flex;align-items:center;gap:14px;max-width:1600px;margin:0 auto 16px;padding:12px 16px;border:1px solid var(--q-line);border-radius:10px;
      background:radial-gradient(ellipse 50% 160% at 0% 50%,var(--q-wash),transparent 70%),#17121e;color:#f4f0f8;text-decoration:none;font-family:'IBM Plex Sans',system-ui,sans-serif}
    .q-cmd-tracker.q-side{--q-accent:#b9c7d0;--q-wash:rgba(185,199,208,.08);--q-line:rgba(185,199,208,.28)}
    .q-cmd-tracker:hover{border-color:var(--q-accent)}
    .q-cmd-tracker:focus-visible{outline:2px solid var(--q-accent);outline-offset:2px}
    .q-cmd-mark{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:50%;border:1px solid var(--q-line);color:var(--q-accent);background:var(--q-wash)}
    .q-cmd-mark svg{width:18px;height:18px}
    .q-cmd-body{display:flex;flex-direction:column;min-width:0;flex:1}
    .q-cmd-label{color:var(--q-accent);font:600 10.5px/1.4 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.06em;text-transform:uppercase}
    .q-cmd-body b{font:600 15px/1.3 'IBM Plex Sans',system-ui,sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .q-cmd-body>span:last-child:not(.q-cmd-label){color:#9b92a6;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .q-cmd-progress{color:#c9c1d2;font:500 13px/1 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .q-cmd-tracker .q-due{display:inline-flex;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.06);color:#c9c1d2;font:500 11.5px/1.5 'IBM Plex Sans',system-ui,sans-serif}
  `;
  globalThis.PN_QUESTS=Object.freeze({list,create,update,remove,complete,reopen,move,moveTo,track,untrack,tracked,dueInfo,addStep,editStep,toggleStep,removeStep,progress,active});
})();

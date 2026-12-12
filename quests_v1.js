"use strict";
(function installQuests(){
  if(typeof ROUTES==="undefined"||typeof Store==="undefined"||typeof document==="undefined"||globalThis.PN_QUESTS)return;
  const ui={journalDays:14,quickDiff:"STANDARD",newOpen:false,editId:null,deleteId:null,abandonId:null,stepEdit:null,archiveOpen:false,repsHistoryOpen:false,expanded:new Set(),notice:"",selected:undefined,quickCat:"MAIN"};
  const icon={MAIN:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m3 7 4 4 5-6 5 6 4-4-2 12H5L3 7Z"/><path d="M5 19h14"/></svg>',SIDE:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="m5 19 3-3M8 16l9-9 2-2-2-2-2 2-9 9M4 20l2-2"/><path d="m3 15 6 6"/></svg>'};
  const esc=v=>escHtml(String(v==null?"":v)),attr=v=>escAttr(String(v==null?"":v));
  const now=()=>new Date().toISOString();
  const id=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random();
  const list=()=>{const ledger=Store.load();if(!Array.isArray(ledger.quests))ledger.quests=[];return ledger.quests};
  const find=questId=>list().find(q=>q&&q.id===questId)||null;
  const validCategory=category=>category==="MAIN"||category==="SIDE"||category==="DAILY";
  const catOf=q=>q&&(q.daily||q.category==="DAILY")?"DAILY":q&&q.category==="SIDE"?"SIDE":"MAIN";
  const CAT_LABEL={MAIN:"Main quest",SIDE:"Side quest",DAILY:"Daily quest"};
  const titleOf=value=>String(value||"").trim().slice(0,160);
  const DIFFS={EASY:{c:"green",l:"Easy"},STANDARD:{c:"yellow",l:"Standard"},DEMANDING:{c:"orange",l:"Demanding"},BRUTAL:{c:"red",l:"Brutal"}},DIFF_KEYS=Object.keys(DIFFS);
  const diffOf=q=>q&&DIFFS[q.difficulty]?q.difficulty:"STANDARD";
  const validDiff=d=>DIFFS[d]?d:null;
  const closed=q=>!!q&&(q.status==="ABANDONED"||(q.status==="COMPLETED"&&!q.daily));
  const doneToday=q=>!!q&&!!q.daily&&q.status==="COMPLETED";
  const dayKey=t=>{const d=t?new Date(t):new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
  const prevDay=day=>{const d=new Date(day+"T12:00:00");d.setDate(d.getDate()-1);return dayKey(d)};
  const repsOf=q=>{const steps=(q&&q.subObjectives||[]).filter(s=>s&&s.reps&&Number(s.target)>0);return {done:steps.reduce((n,s)=>n+Math.min(Number(s.target),Math.max(0,Number(s.count)||0)),0),target:steps.reduce((n,s)=>n+Number(s.target),0)};};
  function logReps(q,day){if(!q.repsUnit)return;const key=day||q.dailyDay||dayKey(),count=repsOf(q).done,h=Array.isArray(q.dailyCounts)?q.dailyCounts:[];q.dailyCounts=h.filter(x=>x&&x.day!==key);if(count)q.dailyCounts.push({day:key,count});q.dailyCounts.sort((a,b)=>a.day.localeCompare(b.day));}
  function migratePushups(){const candidates=list().filter(q=>q&&q.daily&&!q.repsUnit&&/^\s*\d{1,4}\s*(?:push[\s-]*ups?|sklekova?)\b/i.test(q.title||""));
    const ready=candidates.map(q=>{const target=Number((q.title.match(/^\s*(\d{1,4})/)||[])[1]),steps=q.subObjectives||[],counts=steps.map(s=>{const m=String(s.title||"").match(/\b(\d{1,4})\s*(?:push[\s-]*ups?|sklekova?)\b/i);return m?Number(m[1]):0});return {q,counts,target}}).filter(x=>x.counts.length&&x.counts.every(n=>n>0)&&x.counts.reduce((a,b)=>a+b,0)===x.target);
    if(!ready.length)return false;return commit(()=>{ready.forEach(({q,counts})=>{q.repsUnit="pushups";q.subObjectives.forEach((s,i)=>{s.target=counts[i];s.count=s.done?counts[i]:0;s.reps=true});logReps(q)});return true});}
  const flame='<svg class="q-flame" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c.6 3.2 2.6 4.6 4.2 6.6 1.6 2 2.3 3.7 2.3 5.6A6.5 6.5 0 0 1 12 21.2a6.5 6.5 0 0 1-6.5-6.5c0-2.4 1.2-4.3 2.9-5.9-.1 1.6.4 3 1.6 3.9-.2-3.9.8-7.2 2-10.2Z"/></svg>';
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
  function active(category){return list().filter(q=>q&&!closed(q)&&catOf(q)===category).sort((a,b)=>(Number(a.position)||0)-(Number(b.position)||0)||String(a.createdAt||"").localeCompare(String(b.createdAt||""))||String(a.id).localeCompare(String(b.id)));}
  function nextPosition(category){return active(category).reduce((n,q)=>Math.max(n,Number(q.position)||0),0)+1;}
  function progress(q){const items=Array.isArray(q.subObjectives)?q.subObjectives:[];return items.length?{done:items.filter(x=>x&&x.done).length,total:items.length}:null;}
  function create(input){
    const title=titleOf(input&&input.title),category=input&&input.category,difficulty=validDiff(input&&input.difficulty)||"STANDARD";
    if(!title||!validCategory(category))return false;
    return commit(quests=>{const stamp=now(),q={id:id(),title,category,difficulty,description:"",subObjectives:[],deadline:"",position:nextPosition(category),createdAt:stamp,completedAt:null,status:"ACTIVE"};if(category==="DAILY"||input.daily){q.category="DAILY";q.daily=true;q.dailyDay=dayKey();q.streak=0;}quests.push(q);return q;});
  }
  function update(questId,input){
    const q=find(questId),title=titleOf(input&&input.title),category=input&&input.category,description=String(input&&input.description||"").trim().slice(0,4000),deadline=dateOf(input&&input.deadline),rewards=input&&input.rewards!==undefined?String(input.rewards||"").trim().slice(0,300):(q&&q.rewards||""),difficulty=validDiff(input&&input.difficulty)||diffOf(q),daily=category==="DAILY";
    if(!q||!title||!validCategory(category))return false;
    if(q.title===title&&q.category===category&&(q.description||"")===description&&(q.deadline||"")===deadline&&(q.rewards||"")===rewards&&diffOf(q)===difficulty&&!!q.daily===daily){ui.notice="";return q;}
    return commit(()=>{if(catOf(q)!==category){q.position=nextPosition(category);q.category=category;}q.title=title;q.description=description;q.deadline=deadline;if(rewards)q.rewards=rewards;else delete q.rewards;q.difficulty=difficulty;if(daily&&!q.daily){q.daily=true;q.dailyDay=dayKey();q.streak=0;}else if(!daily&&q.daily){delete q.daily;delete q.dailyDay;delete q.undo;if(q.status==="COMPLETED")q.completedAt=q.completedAt||now();}q.updatedAt=now();return q;});
  }
  function remove(questId){if(!find(questId))return false;return commit(quests=>{quests.splice(quests.findIndex(q=>q.id===questId),1);return true;});}
  function complete(questId){const q=find(questId);if(!q||closed(q)||q.status==="COMPLETED")return false;return commit(()=>{const stamp=now();
    if(q.daily){const today=dayKey(),last=q.lastDoneDay||"";q.undo={streak:Number(q.streak)||0,lastDoneDay:last};q.streak=last===prevDay(today)?(Number(q.streak)||0)+1:1;q.bestStreak=Math.max(Number(q.bestStreak)||0,q.streak);q.lastDoneDay=today;q.dailyDay=today;const h=Array.isArray(q.dailyHistory)?q.dailyHistory.filter(d=>d!==today):[];h.push(today);q.dailyHistory=h.slice(-120);}
    else delete q.tracked;q.status="COMPLETED";q.completedAt=stamp;q.updatedAt=stamp;return q;});}
  function abandon(questId){const q=find(questId);if(!q||closed(q))return false;return commit(()=>{q.status="ABANDONED";q.abandonedAt=now();q.updatedAt=q.abandonedAt;delete q.tracked;return q;});}
  function reopen(questId){const q=find(questId);if(!q||(q.status!=="COMPLETED"&&q.status!=="ABANDONED"))return false;return commit(()=>{
    if(doneToday(q)){if(q.undo){q.streak=q.undo.streak;q.lastDoneDay=q.undo.lastDoneDay;if(!q.lastDoneDay)delete q.lastDoneDay;}if(Array.isArray(q.dailyHistory))q.dailyHistory=q.dailyHistory.filter(d=>d!==dayKey());delete q.undo;}
    else{q.position=nextPosition(catOf(q));if(q.daily)q.dailyDay=dayKey();}
    q.status="ACTIVE";q.completedAt=null;delete q.abandonedAt;q.updatedAt=now();return q;});}
  function rollDaily(){
    migratePushups();
    const stray=list().filter(q=>q&&(q.daily?q.category!=="DAILY":q.category==="DAILY"));
    if(stray.length)commit(()=>{stray.forEach(q=>{q.category="DAILY";q.daily=true;if(!q.dailyDay)q.dailyDay=dayKey();if(q.streak==null)q.streak=0;q.position=nextPosition("DAILY");});return true;});
    const today=dayKey(),due=list().filter(q=>q&&q.daily&&q.status!=="ABANDONED"&&q.dailyDay!==today);if(!due.length)return false;
    return commit(()=>{due.forEach(q=>{if(q.repsUnit)logReps(q,q.dailyDay);(Array.isArray(q.subObjectives)?q.subObjectives:[]).forEach(st=>{st.done=false;delete st.doneAt;if(st.target)st.count=0;});if(q.status==="COMPLETED"){q.status="ACTIVE";q.completedAt=null;}if(q.lastDoneDay!==prevDay(today))q.streak=0;delete q.undo;q.dailyDay=today;});return true;});
  }
  function dailies(){const all=list().filter(q=>q&&q.daily&&q.status!=="ABANDONED");return {total:all.length,done:all.filter(doneToday).length};}
  function move(questId,direction){const q=find(questId);if(!q||closed(q))return false;const ordered=active(catOf(q)),i=ordered.findIndex(x=>x.id===questId),to=i+direction;if(i<0||to<0||to>=ordered.length)return false;return commit(()=>{[ordered[i],ordered[to]]=[ordered[to],ordered[i]];ordered.forEach((x,j)=>{x.position=j+1;});return true;});}
  function track(questId){const q=find(questId);if(!q||closed(q))return false;if(q.tracked&&list().every(x=>x===q||!x.tracked))return q;return commit(quests=>{quests.forEach(x=>{if(x&&x!==q&&x.tracked)delete x.tracked;});q.tracked=true;return q;});}
  function untrack(questId){const q=find(questId);if(!q||!q.tracked)return false;return commit(()=>{delete q.tracked;return q;});}
  function moveTo(questId,beforeId){const q=find(questId);if(!q||closed(q)||questId===beforeId)return false;const ordered=active(catOf(q)).filter(x=>x.id!==questId),at=beforeId?ordered.findIndex(x=>x.id===beforeId):ordered.length;if(at<0)return false;ordered.splice(at,0,q);if(ordered.every((x,i)=>(Number(x.position)||0)===i+1))return q;return commit(()=>{ordered.forEach((x,i)=>{x.position=i+1;});q.updatedAt=now();return q;});}
  function tracked(){return list().find(q=>q&&q.tracked&&!closed(q))||null;}
  function dueInfo(q){
    if(!q||!q.deadline||closed(q))return null;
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
  function addStep(questId,text,target){const q=find(questId),title=titleOf(text),n=Math.floor(Number(target)||0);if(!q||!title)return false;return commit(()=>{if(!Array.isArray(q.subObjectives))q.subObjectives=[];q.subObjectives.push(n>=2&&n<=9999?{id:id(),title,done:false,target:n,count:0,...(q.repsUnit&&/\bpush[\s-]*ups?\b/i.test(title)?{reps:true}:{})}:{id:id(),title,done:false});if(q.repsUnit)logReps(q);q.updatedAt=now();return q;});}
  function editStep(questId,stepId,text){const q=find(questId),step=q&&Array.isArray(q.subObjectives)&&q.subObjectives.find(x=>x.id===stepId),title=titleOf(text);if(!step||!title)return false;if(step.title===title){ui.notice="";return q;}return commit(()=>{step.title=title;q.updatedAt=now();return q;});}
  function toggleStep(questId,stepId){const q=find(questId),step=q&&Array.isArray(q.subObjectives)&&q.subObjectives.find(x=>x.id===stepId);if(!step)return false;return commit(()=>{step.done=!step.done;if(step.target)step.count=step.done?step.target:0;if(step.done)step.doneAt=now();else delete step.doneAt;if(q.repsUnit)logReps(q);q.updatedAt=now();return q;});}
  function setStepCount(questId,stepId,count){const q=find(questId),step=q&&Array.isArray(q.subObjectives)&&q.subObjectives.find(x=>x.id===stepId);if(!step||!step.target)return false;const n=Math.max(0,Math.min(step.target,Math.floor(Number(count)||0)));if(n===(Number(step.count)||0)){ui.notice="";return q;}return commit(()=>{step.count=n;const was=step.done;step.done=n>=step.target;if(step.done&&!was)step.doneAt=now();if(!step.done)delete step.doneAt;if(q.repsUnit)logReps(q);q.updatedAt=now();return q;});}
  function addReps(questId,amount){const q=find(questId),n=Number(amount);if(!q||!q.daily||!q.repsUnit||!Number.isSafeInteger(n)||!n||Math.abs(n)>9999||q.status==="ABANDONED")return false;
    if(q.dailyDay!==dayKey())rollDaily();const steps=(q.subObjectives||[]).filter(s=>s&&s.reps&&Number(s.target)>0),available=n>0?steps.reduce((t,s)=>t+Math.max(0,s.target-(Number(s.count)||0)),0):steps.reduce((t,s)=>t+(Number(s.count)||0),0);if(!available)return false;
    return commit(()=>{let left=Math.min(Math.abs(n),available);const order=n>0?steps:steps.slice().reverse();for(const s of order){if(!left)break;const old=Number(s.count)||0,change=Math.min(left,n>0?s.target-old:old);s.count=old+(n>0?change:-change);s.done=s.count>=s.target;if(s.done&&!s.doneAt)s.doneAt=now();if(!s.done)delete s.doneAt;left-=change;}logReps(q);q.updatedAt=now();return q;});}
  function setPastReps(questId,date,count){const q=find(questId),day=dateOf(date),n=Number(count),parsed=day&&new Date(day+"T12:00:00");if(!q||!q.daily||!q.repsUnit||q.status==="ABANDONED"||!day||!parsed||Number.isNaN(parsed.getTime())||dayKey(parsed)!==day||day>=dayKey()||!Number.isSafeInteger(n)||n<0||n>9999)return false;
    return commit(()=>{const rows=Array.isArray(q.dailyCounts)?q.dailyCounts:[];q.dailyCounts=rows.filter(x=>x&&x.day!==day);if(n)q.dailyCounts.push({day,count:n});q.dailyCounts.sort((a,b)=>a.day.localeCompare(b.day));q.updatedAt=now();return q;});}
  function fraction(q){const items=Array.isArray(q.subObjectives)?q.subObjectives:[];if(!items.length)return null;return items.reduce((t,s)=>t+(s.target?Math.min(1,(Number(s.count)||0)/s.target):(s.done?1:0)),0)/items.length;}
  function markOf(q){if(q.status==="COMPLETED")return"done";if(q.status==="ABANDONED")return"abandoned";const p=progress(q);if(p&&p.done===p.total)return"turnin";const f=fraction(q);return f&&f>0?"progress":"new";}
  function urgency(q){const d=dueInfo(q);if(!d)return"none";if(d.days<=0)return"red";if(d.days<=2)return"orange";if(d.days<=7)return"yellow";return"green";}
  function difficulty(q){return DIFFS[diffOf(q)].c;}
  function setDifficulty(questId,d){const q=find(questId),v=validDiff(d);if(!q||!v)return false;if(diffOf(q)===v){ui.notice="";return q;}return commit(()=>{q.difficulty=v;q.updatedAt=now();return q;});}
  const diffSelect=cur=>'<select name="difficulty">'+DIFF_KEYS.map(k=>'<option value="'+k+'"'+(k===cur?' selected':'')+'>'+DIFFS[k].l+'</option>').join('')+'</select>';
  function removeStep(questId,stepId){const q=find(questId),i=q&&Array.isArray(q.subObjectives)?q.subObjectives.findIndex(x=>x.id===stepId):-1;if(i<0)return false;return commit(()=>{q.subObjectives.splice(i,1);if(q.repsUnit)logReps(q);q.updatedAt=now();return q;});}
  function displayDate(value){if(!value)return"";const d=new Date(String(value).slice(0,10)+"T12:00:00");return Number.isNaN(d.getTime())?String(value).slice(0,10):d.toLocaleDateString(undefined,{day:"numeric",month:"short",year:"numeric"});}
  function action(label,code,disabled){return '<button type="button" data-q-action="'+code+'" aria-label="'+attr(label)+'" title="'+attr(label)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';}
  function editForm(q){return '<form class="q-edit" data-q-form="edit"><label>Title<input name="title" required maxlength="160" value="'+attr(q.title)+'"></label><label>Category<select name="category"><option value="MAIN"'+(catOf(q)==="MAIN"?' selected':'')+'>Main quest</option><option value="SIDE"'+(catOf(q)==="SIDE"?' selected':'')+'>Side quest</option><option value="DAILY"'+(catOf(q)==="DAILY"?' selected':'')+'>Daily quest (resets every midnight)</option></select></label><label>Difficulty'+diffSelect(diffOf(q))+'</label><label class="q-wide">Description<textarea name="description" maxlength="4000" rows="3">'+esc(q.description||'')+'</textarea></label><label>Deadline <span>(optional)</span><input name="deadline" type="date" value="'+attr(q.deadline||'')+'"></label><label class="q-wide">Rewards <span>(optional, just for you)</span><input name="rewards" maxlength="300" value="'+attr(q.rewards||'')+'" placeholder="What finishing this gets you"></label><div class="q-form-actions"><button type="submit">Save changes</button>'+action('Cancel','cancel-edit')+'</div></form>';}
  const MARK={new:'<span class="q-mark q-mark-new" title="New quest">!</span>',progress:'<span class="q-mark q-mark-progress" title="In progress">?</span>',turnin:'<span class="q-mark q-mark-turnin" title="Ready to turn in">?</span>',done:'<span class="q-mark q-mark-done" title="Completed">✓</span>',abandoned:'<span class="q-mark q-mark-abandoned" title="Abandoned">✕</span>'};
  function stepsHtml(q){
    const items=Array.isArray(q.subObjectives)?q.subObjectives:[],open=!closed(q);
    const rows=items.map(s=>{
      const editing=ui.stepEdit&&ui.stepEdit.questId===q.id&&ui.stepEdit.stepId===s.id,cnt=Number(s.count)||0;
      const counter=s.target?'<span class="q-counter"><button type="button" data-q-action="step-dec" aria-label="One less"'+(cnt<=0||!open?' disabled':'')+'>−</button><b>'+cnt+'/'+s.target+'</b><button type="button" data-q-action="step-inc" aria-label="One more"'+(cnt>=s.target||!open?' disabled':'')+'>+</button></span><span class="q-count-bar" aria-hidden="true"><i style="width:'+Math.round(100*Math.min(1,cnt/s.target))+'%"></i></span>':'';
      return '<li class="q-step'+(s.done?' is-done':'')+(s.target?' is-count':'')+'" data-q-step="'+attr(s.id)+'"><label><input type="checkbox" data-q-check="'+attr(s.id)+'"'+(s.done?' checked':'')+'><span>'+esc(s.title)+(s.target?' <em>'+cnt+'/'+s.target+'</em>':'')+'</span></label>'+counter+'<span class="q-step-actions">'+action('Edit objective','edit-step')+action('Remove objective','remove-step')+'</span>'+(editing?'<form data-q-form="step-edit"><input name="title" required maxlength="160" value="'+attr(s.title)+'" aria-label="Objective"><button type="submit">Save</button>'+action('Cancel','cancel-step')+'</form>':'')+'</li>';
    }).join('');
    return '<div class="q-steps"><h3 class="q-steps-title">Objectives'+(items.length?'<span>'+items.filter(s=>s.done).length+' / '+items.length+'</span>':'')+'</h3>'+(items.length?'<ul>'+rows+'</ul>':'<p>No objectives yet. Break the quest into steps, or a count like "Sell rigs, 10".</p>')+(open?'<form data-q-form="step-add"><input name="title" required maxlength="160" placeholder="Add an objective" aria-label="New objective"><input name="target" type="number" min="2" max="9999" inputmode="numeric" placeholder="Count" aria-label="Count (optional), e.g. 10" title="Optional: make it a counter, e.g. 10 for Sell rigs 0/10"><button type="submit">Add</button></form>':'')+'</div>';
  }
  /* ---------- quest log view ---------- */
  let emblemN=0;
  function emblem(){
    const k='qe'+(++emblemN),u=n=>'url(#'+k+n+')';
    const bang='M65 38Q64 27 75 26H85Q96 27 95 38L87 91Q86 97 80 97Q74 97 73 91Z';
    const studs=[0,45,90,135,180,225,270,315].map(a=>'<rect x="77" y="11" width="6" height="6" rx="1" transform="rotate('+a+' 80 80) rotate(45 80 14)" fill="'+u('st')+'" stroke="#5a3606" stroke-width=".8"/>').join('');
    const ticks=Array.from({length:48},(_,i)=>'<line x1="80" y1="27" x2="80" y2="'+(i%4===0?31:29)+'" transform="rotate('+(i*7.5)+' 80 80)"/>').join('');
    const spark=(x,y,s,d)=>'<path class="q-spark" style="animation-delay:'+d+'s" transform="translate('+x+' '+y+') scale('+s+')" d="M0-6C.6-1.2 1.2-.6 6 0 1.2.6.6 1.2 0 6-.6 1.2-1.2.6-6 0-1.2-.6-.6-1.2 0-6Z" fill="#fff6c8"/>';
    return '<svg class="q-emblem" viewBox="0 0 160 160" aria-hidden="true"><defs>'
      +'<radialGradient id="'+k+'halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffcf4a" stop-opacity=".45"/><stop offset=".55" stop-color="#ff9d1a" stop-opacity=".12"/><stop offset="1" stop-color="#ff9d1a" stop-opacity="0"/></radialGradient>'
      +'<linearGradient id="'+k+'rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".22" stop-color="#f0c45a"/><stop offset=".5" stop-color="#a8701a"/><stop offset=".78" stop-color="#e8b84a"/><stop offset="1" stop-color="#6e4309"/></linearGradient>'
      +'<linearGradient id="'+k+'rim2" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#9a6514"/><stop offset="1" stop-color="#4a2c05"/></linearGradient>'
      +'<radialGradient id="'+k+'face" cx="50%" cy="38%" r="65%"><stop offset="0" stop-color="#3d2352"/><stop offset=".55" stop-color="#1c1026"/><stop offset="1" stop-color="#09060d"/></radialGradient>'
      +'<linearGradient id="'+k+'bang" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffbe2"/><stop offset=".18" stop-color="#ffe36b"/><stop offset=".5" stop-color="#ffc400"/><stop offset=".82" stop-color="#d58f00"/><stop offset="1" stop-color="#8f5600"/></linearGradient>'
      +'<linearGradient id="'+k+'side" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#5a3300" stop-opacity=".35"/></linearGradient>'
      +'<radialGradient id="'+k+'st" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#fffbe6"/><stop offset=".5" stop-color="#f0c45a"/><stop offset="1" stop-color="#7a4a0a"/></radialGradient>'
      +'<filter id="'+k+'shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.4"/></filter>'
      +'<filter id="'+k+'glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>'
      +'</defs>'
      +'<circle class="q-emblem-halo" cx="80" cy="80" r="79" fill="'+u('halo')+'"/>'
      +'<circle cx="80" cy="80" r="69" fill="#120a03" opacity=".7"/>'
      +'<circle cx="80" cy="80" r="66" fill="none" stroke="'+u('rim')+'" stroke-width="7"/>'
      +'<circle cx="80" cy="80" r="69.6" fill="none" stroke="#3a2205" stroke-width="1"/>'
      +'<circle cx="80" cy="80" r="62.2" fill="none" stroke="#2a1704" stroke-width="1.4"/>'
      +'<circle cx="80" cy="80" r="60" fill="none" stroke="'+u('rim2')+'" stroke-width="2.4"/>'
      +'<circle cx="80" cy="80" r="58.6" fill="'+u('face')+'"/>'
      +'<g class="q-emblem-spin" stroke="#e2b858" stroke-opacity=".38" stroke-width="1">'+ticks+'</g>'
      +'<circle cx="80" cy="80" r="47" fill="none" stroke="#e2b858" stroke-opacity=".16" stroke-width="1"/>'
      +'<ellipse cx="80" cy="56" rx="40" ry="22" fill="#fff" opacity=".05"/>'
      +studs
      +'<g transform="translate(80 74) scale(.84) translate(-80 -70)"><g class="q-emblem-bang">'
      +'<g filter="'+u('glow')+'" opacity=".75"><path d="'+bang+'" fill="#ffb300"/><ellipse cx="80" cy="113" rx="10.5" ry="9.5" fill="#ffb300"/></g>'
      +'<g filter="'+u('shadow')+'" transform="translate(1.5 3.5)" opacity=".7"><path d="'+bang+'" fill="#000"/><ellipse cx="80" cy="113" rx="10.5" ry="9.5" fill="#000"/></g>'
      +'<path d="'+bang+'" fill="'+u('bang')+'" stroke="#3a2100" stroke-width="2.6" stroke-linejoin="round"/>'
      +'<path d="'+bang+'" fill="'+u('side')+'"/>'
      +'<path d="M69.5 35.5Q69.5 31 74 31H78L76.5 84Z" fill="#fffef2" opacity=".55"/>'
      +'<ellipse cx="80" cy="113" rx="10.5" ry="9.5" fill="'+u('bang')+'" stroke="#3a2100" stroke-width="2.6"/>'
      +'<ellipse cx="76.5" cy="109.5" rx="4" ry="2.6" fill="#fffef2" opacity=".6"/>'
      +'</g></g>'
      +spark(108,46,1.1,0)+spark(50,58,.75,.9)+spark(112,104,.65,1.7)+spark(46,108,.9,2.4)
      +'</svg>';
  }
  const miniMark=(cat)=>'<svg class="q-mini-mark q-mini-'+cat.toLowerCase()+'" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 4.3Q8.5 2.5 10.3 2.4H13.7Q15.5 2.5 15.4 4.3L13.6 14.8Q13.4 16.2 12 16.2Q10.6 16.2 10.4 14.8Z" stroke-width="1.1" stroke-linejoin="round"/><ellipse cx="12" cy="19.6" rx="2.3" ry="2.1" stroke-width="1.1"/></svg>';
  const SUGGEST=[{t:"Flip 10 rigs this quarter",c:"MAIN"},{t:"Build my dream workstation",c:"MAIN"},{t:"Clear the parts backlog",c:"SIDE"},{t:"Photograph every part in the Vault",c:"SIDE"},{t:"Learn to repaste a GPU",c:"SIDE"}];
  function selectedQuest(){
    if(ui.selected===null)return null;
    const pick=ui.selected&&find(ui.selected);if(pick)return pick;
    return tracked()||active("DAILY").find(q=>q.status==="ACTIVE")||active("MAIN")[0]||active("SIDE")[0]||active("DAILY")[0]||null;
  }
  function row(q,ordered,index,sel){
    const done=closed(q),p=progress(q),cat=catOf(q),due=dueInfo(q),next=!done?nextStep(q):null,isSel=sel&&sel.id===q.id,mark=markOf(q),diff=difficulty(q),urg=done?"none":urgency(q);
    const today=doneToday(q),streak=Number(q.streak)||0,dailyTag=q.daily&&q.status!=="ABANDONED"&&streak?'<span class="q-streak" title="'+streak+'-day streak">'+flame+streak+'</span>':'';
    const sub=today?dailyTag+'<span class="q-row-ready q-daily-done">Done today</span>':q.status==="ABANDONED"?'<span>Abandoned '+esc(displayDate(q.abandonedAt))+'</span>':done?'<span>Completed '+esc(displayDate(q.completedAt))+'</span>'
      :dailyTag+(mark==="turnin"?'<span class="q-row-ready">Ready to turn in</span>':'')+(due?'<span class="q-row-due">'+esc(due.text)+'</span>':'')+(next?'<span class="q-row-next">'+esc(next.title)+(next.target?' '+(Number(next.count)||0)+'/'+next.target:'')+'</span>':'');
    return '<article class="q-card q-row q-'+cat.toLowerCase()+(q.daily?' is-daily':'')+(today?' is-done-today':'')+(done?' is-complete':'')+(q.status==="ABANDONED"?' is-abandoned':'')+(q.tracked&&!done?' is-tracked':'')+(isSel?' is-selected':'')+'" data-quest-id="'+attr(q.id)+'" data-q-category="'+cat+'" data-q-diff="'+diff+'" data-q-urg="'+urg+'" data-q-mark="'+mark+'"'+(done?'':' draggable="true"')+'>'
      +(done?'':'<span class="q-grip" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg></span>')
      +MARK[mark]
      +'<div class="q-identity"><button type="button" class="q-title" data-q-action="select" aria-expanded="'+!!isSel+'">'+esc(q.title)+'</button><div class="q-meta">'+(q.tracked&&!done?'<span class="q-tag-tracked" title="Tracked quest">'+trackIcon+'</span>':'')+sub+'</div></div>'
      +'<button type="button" class="q-chevron" data-q-action="expand" aria-label="'+(isSel?'Close':'Open')+' quest" aria-expanded="'+!!isSel+'">›</button></article>';
  }
  function group(category,sel){
    const rows=active(category),main=category==="MAIN",daily=category==="DAILY";
    const empty='<div class="q-empty"><span class="q-empty-mark">'+miniMark(category)+'</span><span>'+(daily?'No daily quests yet. They reset every midnight.':main?'No main quests yet.':'No side quests yet.')+'</span></div>';
    return '<section class="q-section q-section-'+category.toLowerCase()+'" data-q-section="'+category+'"><header><span class="q-section-mark">'+miniMark(category)+'</span><h2>'+(daily?'Daily quests':main?'Main quests':'Side quests')+'</h2>'+(daily&&rows.length?'<span class="q-daily-left">'+rows.filter(q=>q.status!=="COMPLETED").length+' left today</span>':'')+'<span class="q-count">'+rows.length+'</span></header><div class="q-list">'+(rows.map((q,i)=>row(q,rows,i,sel)).join('')||empty)+'</div></section>';
  }
  function detail(q){
    if(!q){
      const any=list().some(x=>x&&!closed(x));
      return '<article class="q-detail q-detail-empty">'+emblem()+'<h2>'+(any?'Choose a quest':'Your quest log is empty')+'</h2><p>'+(any?'Pick a quest on the left to read it and see its objectives.':'Main quests are the big tasks, worth weeks of work. Side quests are the smaller jobs you want to remember.')+'</p>'
        +(any?'':'<div class="q-suggest"><span>Accept one of these, or write your own</span><div>'+SUGGEST.map(s=>'<button type="button" class="q-suggest-chip q-'+s.c.toLowerCase()+'" data-q-action="suggest" data-q-suggest="'+attr(s.t)+'" data-q-suggest-cat="'+s.c+'"><span class="q-mark q-mark-new">!</span>'+esc(s.t)+'</button>').join('')+'</div></div>')+'</article>';
    }
    const done=closed(q),abandoned=q.status==="ABANDONED",p=progress(q),f=fraction(q),cat=catOf(q),due=dueInfo(q),ordered=done?[]:active(cat),index=ordered.findIndex(x=>x.id===q.id),mark=markOf(q),diff=difficulty(q),urg=done?"none":urgency(q),dk=diffOf(q);
    const today=doneToday(q),streak=Number(q.streak)||0,best=Number(q.bestStreak)||0;
    const tools=today?action('Undo today','reopen')+action('Edit','edit')+action('Abandon quest','abandon')+action('Delete','delete'):done?action(abandoned?'Pick up again':'Reopen','reopen')+action('Edit','edit')+action('Delete','delete')
      :(q.tracked?action('Stop tracking','untrack'):action('Track','track'))+(index>0?action('Move up','up'):'')+(index>=0&&index<ordered.length-1?action('Move down','down'):'')+action('Edit','edit')+action('Abandon quest','abandon')+action('Delete','delete');
    const pct=f!=null?Math.round(100*f):0;
    const meta=[(q.daily&&!abandoned?'<span class="q-daily-tag">Daily · resets at midnight</span><span class="q-streak'+(streak?'':' is-cold')+'">'+flame+(streak?streak+'-day streak':'No streak yet')+'</span>'+(best>1?'<span>Best '+best+' days</span>':''):''),(q.tracked&&!done?'<span class="q-tag-tracked">'+trackIcon+'Tracking</span>':''),(abandoned?'<span>Abandoned '+esc(displayDate(q.abandonedAt))+'</span>':done?'<span>Completed '+esc(displayDate(q.completedAt))+'</span>':''),(due?'<span class="q-due" data-urg="'+urg+'">'+esc(due.text)+'</span><span>Due '+esc(displayDate(q.deadline))+'</span>':''),(q.createdAt?'<span>Accepted '+esc(displayDate(q.createdAt))+'</span>':'')].filter(Boolean).join('');
    const text='<section class="q-text"><h3>Description</h3><div class="q-description">'+(q.description?'<p>'+esc(q.description)+'</p>':'<p class="q-muted">No quest text yet. Use Edit to write why this matters and what done looks like.</p>')+'</div></section>';
    const rewards='<section class="q-rewards"><h3>Rewards</h3>'+(q.rewards?'<p>'+esc(q.rewards)+'</p>':'<p class="q-muted">None set. Use Edit to write what finishing this gets you.</p>')+'</section>';
    const reps=q.daily&&q.repsUnit?(()=>{const r=repsOf(q),history=Array.isArray(q.dailyCounts)?q.dailyCounts:[],total=history.reduce((n,x)=>n+(Number(x.count)||0),0),days=history.filter(x=>x.count>0).length,past=history.filter(x=>x.day<dayKey()),completed=(Array.isArray(q.dailyHistory)?q.dailyHistory:[]).filter(day=>dateOf(day)&&day<dayKey()),dates=[...new Set([...past.map(x=>x.day),...completed])].sort().reverse(),items=dates.map(day=>{const row=past.find(x=>x.day===day),wasDone=completed.includes(day);return '<button type="button" data-q-action="past-day" data-q-past-day="'+attr(day)+'"><span>'+esc(displayDate(day))+(wasDone?' · quest completed':'')+'</span><strong>'+(row?row.count+' pushups':'Count not logged')+'</strong></button>'}).join('');
      return '<section class="q-reps" aria-label="Daily pushup tracker"><div class="q-reps-head"><div><span>Total pushups ever</span><strong>'+total+'</strong><small>'+days+' day'+(days===1?'':'s')+' logged</small></div><div><span>Pushups today</span><strong>'+r.done+' <small>/ '+r.target+'</small></strong></div></div><div class="q-reps-bar" role="progressbar" aria-valuenow="'+r.done+'" aria-valuemin="0" aria-valuemax="'+r.target+'" aria-label="Pushups today"><i style="width:'+(r.target?Math.min(100,Math.round(r.done/r.target*100)):0)+'%"></i></div>'+(closed(q)||!r.target?'':'<form data-q-form="reps"><label>Log a partial set<input name="amount" type="number" min="1" max="9999" step="1" inputmode="numeric" value="5" aria-label="Pushups"></label><button type="submit" name="direction" value="add">Add pushups</button><button type="submit" name="direction" value="remove">Correct total</button></form>')+'<p>Every rep counts. The quest is completed only when you choose Complete quest.</p><details class="q-reps-history"'+(ui.repsHistoryOpen?' open':'')+'><summary>Earlier days · '+dates.length+' day'+(dates.length===1?'':'s')+'</summary><p>Choose a past date and enter the actual total. Saving 0 clears that date. Completed quest days without a rep count stay unfilled until you enter one.</p><form data-q-form="past-reps"><label>Date<input name="day" type="date" max="'+prevDay(dayKey())+'" value="'+prevDay(dayKey())+'" required></label><label>Pushups<input name="count" type="number" min="0" max="9999" step="1" inputmode="numeric" required></label><button type="submit">Save day</button></form><div class="q-reps-days">'+(items||'<span>No earlier rep counts yet.</span>')+'</div></details></section>'})():'';
    const body=ui.editId===q.id?editForm(q):text+reps+stepsHtml(q)+rewards;
    const confirm=ui.deleteId===q.id?'<div class="q-confirm" role="group" aria-label="Confirm deletion"><span>Delete this quest permanently?</span><button type="button" data-q-action="confirm-delete">Delete quest</button>'+action('Keep quest','cancel-delete')+'</div>'
      :ui.abandonId===q.id?'<div class="q-confirm is-abandon" role="group" aria-label="Confirm abandon"><span>Abandon this quest? It moves to the archive, and you can pick it up again later.</span><button type="button" data-q-action="confirm-abandon">Abandon quest</button>'+action('Keep it','cancel-abandon')+'</div>':'';
    return '<article class="q-detail q-card q-'+cat.toLowerCase()+(q.daily?' is-daily':'')+(today?' is-done-today':'')+(done?' is-complete':'')+(abandoned?' is-abandoned':'')+(q.tracked&&!done?' is-tracked':'')+'" data-quest-id="'+attr(q.id)+'" data-open="true" data-q-mark="'+mark+'">'
      +'<header class="q-detail-head"><span class="q-detail-mark">'+MARK[mark]+'</span><div class="q-detail-id"><span class="q-eyebrow">'+CAT_LABEL[cat]+'</span><h2 data-q-diff="'+diff+'">'+esc(q.title)+'</h2><div class="q-meta">'+meta+'</div>'
      +'<div class="q-diff-pick" role="group" aria-label="Difficulty"><span>Difficulty</span>'+(done?'<b class="q-diff-chip is-on" data-q-diff="'+diff+'">'+DIFFS[dk].l+'</b>':DIFF_KEYS.map(k=>'<button type="button" class="q-diff-chip'+(k===dk?' is-on':'')+'" data-q-action="difficulty" data-q-difficulty="'+k+'" data-q-diff="'+DIFFS[k].c+'" aria-pressed="'+(k===dk)+'">'+DIFFS[k].l+'</button>').join(''))+'</div></div>'
      +(today?'<span class="q-complete q-daily-donebadge"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>Done today</span>':done?'':'<button type="button" class="q-complete'+(mark==="turnin"?' is-ready':'')+'" data-q-action="complete">'+'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>Complete quest</button>')+'</header>'
      +'<div class="q-actions">'+tools+'</div>'
      +(f!=null?'<div class="q-progress"><div class="q-progress-bar"><i style="width:'+pct+'%"></i></div><span>'+p.done+' of '+p.total+' objectives · '+pct+'%</span></div>':'')
      +confirm+'<div class="q-card-body">'+body+'</div></article>';
  }
  function hero(){
    const act=list().filter(q=>q&&!closed(q)),week=act.filter(q=>{const d=dueInfo(q);return d&&d.days<=7}).length,overdue=act.filter(q=>{const d=dueInfo(q);return d&&d.days<0}).length;
    const since=Date.now()-30*864e5,doneRecent=list().filter(q=>q&&q.status==="COMPLETED"&&q.completedAt&&Date.parse(q.completedAt)>=since).length;
    const steps=act.reduce((t,q)=>{const p=progress(q);return p?{d:t.d+p.done,n:t.n+p.total}:t},{d:0,n:0});
    const t=tracked(),n=t&&nextStep(t),dl=dailies();
    const stat=(v,l,tone)=>'<div class="q-stat"'+(tone?' data-tone="'+tone+'"':'')+'><b>'+v+'</b><span>'+l+'</span></div>';
    return '<section class="q-hero">'+emblem()+'<div class="q-hero-text"><span class="q-eyebrow">Shadezy quest log</span><h2>Your journey</h2>'
      +(t?'<button type="button" class="q-hero-track" data-quest-id="'+attr(t.id)+'" data-q-action="jump">'+trackIcon+'<span>Tracking <b>'+esc(t.title)+'</b>'+(n?' · next: '+esc(n.title):'')+'</span></button>':'<p>Track a quest to keep it in front of you here and on Command.</p>')+'</div>'
      +'<div class="q-stats-row">'+(dl.total?stat(dl.done+' / '+dl.total,'Dailies today',dl.done===dl.total?'ok':'daily'):stat(act.length,'Active'))+stat(week,overdue?'Due this week · '+overdue+' overdue':'Due this week',overdue?'bad':week?'warn':'')+stat(doneRecent,'Completed · 30 days',doneRecent?'ok':'')+stat(steps.n?Math.round(100*steps.d/steps.n)+'%':'—','Objectives done')+'</div></section>';
  }
  function journalEvents(){
    const out=[];
    list().forEach(q=>{if(!q)return;
      if(q.daily){(Array.isArray(q.dailyHistory)?q.dailyHistory:[]).forEach(day=>{const at=day===q.lastDoneDay&&q.status==="COMPLETED"&&q.completedAt?q.completedAt:"";out.push({day,at,kind:"daily",q,streak:day===q.lastDoneDay?Number(q.streak)||0:0});});return;}
      if(q.status==="COMPLETED"&&q.completedAt)out.push({day:dayKey(q.completedAt),at:q.completedAt,kind:"quest",q});
      (Array.isArray(q.subObjectives)?q.subObjectives:[]).forEach(st=>{if(st&&st.done&&st.doneAt)out.push({day:dayKey(st.doneAt),at:st.doneAt,kind:"step",q,step:st});});
    });
    return out.sort((a,b)=>b.day.localeCompare(a.day)||String(b.at).localeCompare(String(a.at)));
  }
  function journal(){
    const ev=journalEvents(),today=dayKey(),since=n=>{const d=new Date();d.setDate(d.getDate()-n+1);return dayKey(d)};
    const count=from=>ev.filter(e=>e.day>=from).length,w=since(7),m=since(30),cut=since(ui.journalDays);
    const shown=ev.filter(e=>e.day>=cut),days=[...new Set(shown.map(e=>e.day))];
    const label=day=>day===today?'Today':day===prevDay(today)?'Yesterday':new Date(day+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'short'});
    const time=at=>at?new Date(at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'}):'';
    const item=e=>{const cat=catOf(e.q).toLowerCase();
      if(e.kind==="step")return '<li class="q-j-item q-j-step q-'+cat+'"><span class="q-j-icon" aria-hidden="true"></span><span class="q-j-text">'+esc(e.step.title)+'<small>'+esc(e.q.title)+'</small></span><time>'+esc(time(e.at))+'</time></li>';
      if(e.kind==="daily")return '<li class="q-j-item q-j-daily"><span class="q-j-icon" aria-hidden="true">✓</span><span class="q-j-text"><b>'+esc(e.q.title)+'</b><small>Daily quest'+(e.streak>1?' · '+flame+e.streak+'-day streak':'')+'</small></span><time>'+esc(time(e.at))+'</time></li>';
      return '<li class="q-j-item q-j-quest q-'+cat+'"><span class="q-j-icon" aria-hidden="true">✓</span><span class="q-j-text"><b>'+esc(e.q.title)+'</b><small>'+CAT_LABEL[catOf(e.q)]+' complete</small></span><time>'+esc(time(e.at))+'</time></li>';};
    const stat=(v,l)=>'<span class="q-j-stat"><b>'+v+'</b>'+l+'</span>';
    const body=days.length?days.map(day=>'<div class="q-j-day"><h4>'+esc(label(day))+'<span>'+shown.filter(e=>e.day===day).length+' done</span></h4><ul>'+shown.filter(e=>e.day===day).map(item).join('')+'</ul></div>').join(''):'<p class="q-j-empty">Nothing completed in this period yet. Every finished quest, daily and objective lands here with its date.</p>';
    const more=ev.some(e=>e.day<cut)?'<button type="button" class="q-j-more" data-q-action="journal-more">Show older</button>':'';
    return '<section class="q-journal" data-q-journal><header><div><span class="q-eyebrow">Quest tracker</span><h2>Completed</h2></div><div class="q-j-stats">'+stat(count(today),'today')+stat(count(w),'last 7 days')+stat(count(m),'last 30 days')+stat(ev.length,'all time')+'</div></header>'+body+more+'</section>';
  }
  function renderQuests(){
    try{rollDaily();}catch(_){}
    const archived=list().filter(q=>closed(q)).sort((a,b)=>String(b.completedAt||b.abandonedAt||'').localeCompare(String(a.completedAt||a.abandonedAt||''))),nDone=archived.filter(q=>q.status==="COMPLETED").length,nGone=archived.length-nDone;
    const sel=selectedQuest();
    const form=ui.newOpen?'<form class="q-create" data-q-form="create"><label>Quest title<input name="title" required maxlength="160" autofocus placeholder="What do you want to accomplish?"></label><label>Category<select name="category"><option value="MAIN">Main quest</option><option value="SIDE">Side quest</option><option value="DAILY">Daily quest</option></select></label><label>Difficulty'+diffSelect('STANDARD')+'</label><button type="submit">Create quest</button>'+action('Cancel','cancel-new')+'</form>':'';
    const cat=validCategory(ui.quickCat)?ui.quickCat:"MAIN";
    const quick='<form class="q-quick q-'+cat.toLowerCase()+'" data-q-form="quick" data-q-category="'+cat+'"><span class="q-quick-plus" aria-hidden="true">+</span><input name="title" maxlength="160" autocomplete="off" aria-label="New '+cat.toLowerCase()+' quest" placeholder="New '+cat.toLowerCase()+' quest…" title="Type a title and press Enter"><span class="q-quick-cat" role="group" aria-label="Quest type"><button type="button" data-q-action="quickcat" data-q-cat="MAIN" aria-pressed="'+(cat==="MAIN")+'">Main</button><button type="button" data-q-action="quickcat" data-q-cat="SIDE" aria-pressed="'+(cat==="SIDE")+'">Side</button><button type="button" class="q-quick-dailyseg" data-q-action="quickcat" data-q-cat="DAILY" aria-pressed="'+(cat==="DAILY")+'" title="Daily quest: resets every midnight">Daily</button></span><span class="q-quick-diff" role="group" aria-label="Difficulty">'+DIFF_KEYS.map(k=>'<button type="button" class="q-diff-dot" data-q-action="quickdiff" data-q-difficulty="'+k+'" data-q-diff="'+DIFFS[k].c+'" aria-pressed="'+(ui.quickDiff===k)+'" title="'+DIFFS[k].l+'" aria-label="'+DIFFS[k].l+'"></button>').join('')+'</span></form>';
    const archive='<section class="q-archive"><button type="button" class="q-archive-toggle" data-q-action="archive" aria-expanded="'+ui.archiveOpen+'"><span>Quest archive</span><span>'+nDone+' completed'+(nGone?' · '+nGone+' abandoned':'')+'</span><i aria-hidden="true">⌄</i></button>'+(ui.archiveOpen?'<div class="q-archive-list">'+(archived.map((q,i)=>row(q,archived,i,sel)).join('')||'<div class="q-empty">Completed quests will rest here.</div>')+'</div>':'')+'</section>';
    return pageHeader('Quests','A private journal for the things you intend to do.','<button type="button" class="btn btn-primary" data-q-action="new">New quest</button>').replace('<div class="topbar"','<div class="topbar" data-q-top')
      +'<main class="content pn-quests" data-quests-page><div class="q-wrap">'+(ui.notice?'<div class="q-notice" role="alert">'+esc(ui.notice)+'</div>':'')+form+hero()
      +'<div class="q-log"><aside class="q-index" aria-label="Quest list">'+quick+group('DAILY',sel)+group('MAIN',sel)+group('SIDE',sel)+archive+'</aside>'+detail(sel)+'</div>'+journal()+'</div></main>';
  }
  const road=ROUTES.findIndex(r=>r.key==='roadto');ROUTES.splice(road>=0?road+1:ROUTES.length,0,{key:'quests',label:'QUESTS',render:renderQuests});
  function banner(kind,title){
    try{
      document.querySelectorAll('.q-banner').forEach(n=>n.remove());
      const el=document.createElement('div');el.className='q-banner q-banner-'+kind;el.setAttribute('role','status');
      el.innerHTML='<span class="q-banner-head">'+(kind==='daily'?'Daily complete!':kind==='complete'?'Quest complete!':kind==='abandoned'?'Quest abandoned':'Quest accepted')+'</span><span class="q-banner-title">'+esc(title)+'</span>';
      document.body.appendChild(el);setTimeout(()=>el.remove(),kind==='complete'||kind==='daily'?3200:2400);
    }catch(_){}
  }
  function refresh(focus){render();if(focus){const node=document.querySelector(focus);if(node&&node.focus)node.focus();}}
  document.addEventListener('click',ev=>{
    const button=ev.target&&ev.target.closest&&ev.target.closest('[data-q-action]');if(!button)return;
    const code=button.getAttribute('data-q-action'),host=button.closest('[data-quest-id]'),questId=host&&host.getAttribute('data-quest-id');
    if(!button.closest('[data-quests-page]')&&code!=='new')return;
    ev.preventDefault();
    if(code==='new'){ui.newOpen=true;refresh('[data-q-form="create"] [name="title"]');return;}
    if(code==='cancel-new'){ui.newOpen=false;ui.notice='';refresh();return;}
    if(code==='journal-more'){ui.journalDays=ui.journalDays>=3650?3650:ui.journalDays*4;refresh();return;}
    if(code==='archive'){ui.archiveOpen=!ui.archiveOpen;refresh();return;}
    if(code==='quickdiff'){ui.quickDiff=validDiff(button.getAttribute('data-q-difficulty'))||'STANDARD';refresh('[data-q-form="quick"] [name="title"]');return;}
        if(code==='quickcat'){const qc=button.getAttribute('data-q-cat');ui.quickCat=validCategory(qc)?qc:'MAIN';refresh('[data-q-form="quick"] [name="title"]');return;}
    if(code==='suggest'){const q=create({title:button.getAttribute('data-q-suggest'),category:button.getAttribute('data-q-suggest-cat')});if(q){ui.selected=q.id;refresh();banner('accepted',q.title);}return;}
    if(!questId)return;
    if(code==='select'){ui.selected=questId;ui.editId=ui.editId===questId?ui.editId:null;ui.deleteId=null;refresh('.q-index [data-quest-id="'+questId+'"] .q-title');return;}
    if(code==='expand'){const cur=selectedQuest();ui.selected=cur&&cur.id===questId?null:questId;ui.editId=null;ui.deleteId=null;refresh('.q-index [data-quest-id="'+questId+'"] .q-title');return;}
    if(code==='edit'){ui.selected=questId;ui.editId=questId;refresh('[data-quest-id="'+questId+'"] [data-q-form="edit"] [name="title"]');return;}
    if(code==='cancel-edit'){ui.editId=null;ui.notice='';refresh();return;}
    if(code==='delete'){ui.selected=questId;ui.abandonId=null;ui.deleteId=questId;refresh();return;}
    if(code==='cancel-delete'){ui.deleteId=null;refresh();return;}
    if(code==='confirm-delete'){if(remove(questId)){ui.deleteId=null;ui.selected=undefined;refresh();}return;}
    if(code==='complete'){const q=find(questId);if(complete(questId)){ui.selected=questId;refresh();banner(q.daily?'daily':'complete',q.daily&&q.streak>1?q.title+' · '+q.streak+'-day streak':q.title);}return;}
    if(code==='abandon'){ui.selected=questId;ui.abandonId=questId;ui.deleteId=null;refresh('.q-detail [data-q-action="cancel-abandon"]');return;}
    if(code==='cancel-abandon'){ui.abandonId=null;refresh();return;}
    if(code==='confirm-abandon'){const q=find(questId);if(abandon(questId)){ui.abandonId=null;ui.selected=undefined;refresh();banner('abandoned',q.title);}return;}
    if(code==='reopen'){if(reopen(questId)){ui.selected=questId;refresh();}return;}
    if(code==='up'||code==='down'){if(move(questId,code==='up'?-1:1))refresh();return;}
    if(code==='difficulty'){if(setDifficulty(questId,button.getAttribute('data-q-difficulty')))refresh('.q-detail [data-q-action="difficulty"][data-q-difficulty="'+button.getAttribute('data-q-difficulty')+'"]');return;}
    if(code==='track'){if(track(questId))refresh();return;}
    if(code==='untrack'){if(untrack(questId))refresh();return;}
    if(code==='jump'){ui.selected=questId;refresh();const node=document.querySelector('.q-detail');if(node)node.scrollIntoView({block:'start',behavior:'smooth'});return;}
    if(code==='past-day'){const day=button.getAttribute('data-q-past-day'),form=button.closest('.q-reps-history').querySelector('[data-q-form="past-reps"]'),row=(find(questId).dailyCounts||[]).find(x=>x.day===day);form.elements.namedItem('day').value=day;form.elements.namedItem('count').value=row?row.count:'';form.elements.namedItem('count').focus();return;}
    const stepHost=button.closest('[data-q-step]'),stepId=stepHost&&stepHost.getAttribute('data-q-step');
    if((code==='step-inc'||code==='step-dec')&&stepId){const q=find(questId),st=q&&q.subObjectives.find(x=>x.id===stepId);if(st&&setStepCount(questId,stepId,(Number(st.count)||0)+(code==='step-inc'?1:-1)))refresh('.q-detail [data-q-step="'+stepId+'"] [data-q-action="'+code+'"]');return;}
    if(code==='edit-step'&&stepId){ui.selected=questId;ui.stepEdit={questId,stepId};refresh('[data-quest-id="'+questId+'"] [data-q-form="step-edit"] [name="title"]');return;}
    if(code==='cancel-step'){ui.stepEdit=null;ui.notice='';refresh();return;}
    if(code==='remove-step'&&stepId){if(removeStep(questId,stepId))refresh();}
  });
  document.addEventListener('change',ev=>{const input=ev.target&&ev.target.closest&&ev.target.closest('[data-q-check]');if(!input||!input.closest('[data-quests-page]'))return;const host=input.closest('[data-quest-id]');if(!host)return;if(toggleStep(host.getAttribute('data-quest-id'),input.getAttribute('data-q-check')))refresh('[data-q-check="'+input.getAttribute('data-q-check')+'"]');else input.checked=!input.checked;});
  document.addEventListener('submit',ev=>{
    const form=ev.target&&ev.target.closest&&ev.target.closest('[data-q-form]');if(!form||!form.closest('[data-quests-page]'))return;ev.preventDefault();
    const kind=form.getAttribute('data-q-form'),host=form.closest('[data-quest-id]'),questId=host&&host.getAttribute('data-quest-id'),value=name=>(form.elements.namedItem(name)||{}).value||'';
    if(kind==='quick'){const title=value('title'),category=form.getAttribute('data-q-category');if(!titleOf(title))return;const q=create({title,category,difficulty:ui.quickDiff});if(q){ui.selected=q.id;refresh('[data-q-form="quick"] [name="title"]');banner('accepted',q.title);}return;}
    if(kind==='create'){const q=create({title:value('title'),category:value('category'),difficulty:form.elements.namedItem('difficulty')?value('difficulty'):'STANDARD'});if(q){ui.newOpen=false;ui.selected=q.id;refresh();banner('accepted',q.title);}return;}
    if(kind==='edit'){if(update(questId,{title:value('title'),category:value('category'),description:value('description'),deadline:value('deadline'),rewards:form.elements.namedItem('rewards')?value('rewards'):undefined,difficulty:form.elements.namedItem('difficulty')?value('difficulty'):undefined})){ui.editId=null;refresh();}return;}
    if(kind==='step-add'){if(addStep(questId,value('title'),value('target')))refresh('[data-quest-id="'+questId+'"] [data-q-form="step-add"] [name="title"]');return;}
    if(kind==='reps'){const amount=Number(value('amount')),signed=ev.submitter&&ev.submitter.value==='remove'?-amount:amount;if(addReps(questId,signed))refresh('[data-q-form="reps"] [name="amount"]');return;}
    if(kind==='past-reps'){if(setPastReps(questId,value('day'),value('count'))){ui.repsHistoryOpen=true;refresh('[data-q-form="past-reps"] [name="day"]');}return;}
    if(kind==='step-edit'&&ui.stepEdit){if(editStep(questId,ui.stepEdit.stepId,value('title'))){ui.stepEdit=null;refresh();}}
  });
  document.addEventListener('toggle',ev=>{if(ev.target&&ev.target.matches&&ev.target.matches('.q-reps-history'))ui.repsHistoryOpen=ev.target.open;},true);
  let dragId=null;
  document.addEventListener('dragstart',ev=>{const card=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card[draggable="true"]');if(!card||!card.closest('[data-quests-page]'))return;if(ev.target.closest('input,textarea,select,form,.q-card-body')){ev.preventDefault();return;}dragId=card.getAttribute('data-quest-id');card.classList.add('is-dragging');try{ev.dataTransfer.effectAllowed='move';ev.dataTransfer.setData('text/plain',dragId);}catch(_){}});
  document.addEventListener('dragover',ev=>{if(!dragId)return;const over=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card');const src=find(dragId);if(!over||!src||over.getAttribute('data-q-category')!==catOf(src))return;ev.preventDefault();document.querySelectorAll('.q-card.is-drop-before,.q-card.is-drop-after').forEach(n=>n.classList.remove('is-drop-before','is-drop-after'));if(over.getAttribute('data-quest-id')===dragId)return;const r=over.getBoundingClientRect();over.classList.add(ev.clientY<r.top+r.height/2?'is-drop-before':'is-drop-after');});
  document.addEventListener('drop',ev=>{if(!dragId)return;const over=ev.target&&ev.target.closest&&ev.target.closest('.q-list .q-card');const id=dragId;dragId=null;if(!over)return;ev.preventDefault();const after=over.classList.contains('is-drop-after'),target=over.getAttribute('data-quest-id');let before=target;if(after){const next=over.nextElementSibling;before=next&&next.matches('.q-card')?next.getAttribute('data-quest-id'):null;}if(before!==id&&moveTo(id,before))refresh();else refresh();});
  document.addEventListener('dragend',()=>{dragId=null;document.querySelectorAll('.q-card.is-dragging,.q-card.is-drop-before,.q-card.is-drop-after').forEach(n=>n.classList.remove('is-dragging','is-drop-before','is-drop-after'));});

  let shownDay=dayKey();const dayTimer=setInterval(()=>{const d=dayKey();if(d===shownDay)return;shownDay=d;if(typeof state!=="undefined"&&(state.route==="quests"||state.route==="dashboard"))render();else{try{rollDaily();}catch(_){}if(typeof window.__pnSidebarCleanup==="function")window.__pnSidebarCleanup();}},60000);if(dayTimer&&dayTimer.unref)dayTimer.unref();
  /* tracked quest on COMMAND (read-only) */
  const dash=ROUTES.find(r=>r&&r.key==='dashboard');
  if(dash&&!dash.__pnQuestTracker){const prev=dash.render;dash.render=function(){try{rollDaily();}catch(_){}const html=String(prev.apply(this,arguments));try{const t=tracked(),dl=dailies();if(!t&&!dl.total)return html;const dq=list().find(q=>q&&q.daily&&q.status==="ACTIVE")||list().find(q=>q&&q.daily&&q.status!=="ABANDONED");const dchip=dl.total?'<a class="q-cmd-tracker q-cmd-daily'+(dl.done===dl.total?' is-all-done':'')+'" href="#" data-q-cmd-open="'+attr(dq.id)+'"><span class="q-cmd-mark q-cmd-daily-mark">'+(dl.done===dl.total?'✓':'!')+'</span><span class="q-cmd-body"><span class="q-cmd-label">Daily quests</span><b>'+(dl.done===dl.total?'All done for today':dl.done+' of '+dl.total+' done today')+'</b></span><span class="q-cmd-progress">'+dl.done+' / '+dl.total+'</span></a>':'';const ins=c=>{const i=html.search(/<(?:main|div)[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>/);if(i<0)return html;const end=html.indexOf('>',i)+1;return html.slice(0,end)+c+html.slice(end);};if(!t)return ins(dchip);
    const p=progress(t),n=nextStep(t),d=dueInfo(t),cat=catOf(t).toLowerCase();const chip=dchip+'<a class="q-cmd-tracker q-'+cat+'" href="#" data-q-cmd-open="'+attr(t.id)+'"><span class="q-cmd-mark">'+trackIcon+'</span><span class="q-cmd-body"><span class="q-cmd-label">Tracked quest</span><b>'+esc(t.title)+'</b>'+(n?'<span>Next: '+esc(n.title)+'</span>':'')+'</span>'+(p?'<span class="q-cmd-progress">'+p.done+' / '+p.total+'</span>':'')+(d?'<span class="q-due" data-tone="'+d.tone+'">'+esc(d.text)+'</span>':'')+'</a>';const i=html.search(/<(?:main|div)[^>]*class="[^"]*\bcontent\b[^"]*"[^>]*>/);if(i<0)return html;const end=html.indexOf('>',i)+1;return html.slice(0,end)+chip+html.slice(end);}catch(_){return html;}};dash.__pnQuestTracker=true;}
  document.addEventListener('click',ev=>{const a=ev.target&&ev.target.closest&&ev.target.closest('[data-q-cmd-open]');if(!a)return;ev.preventDefault();ui.selected=a.getAttribute('data-q-cmd-open');state.route='quests';render();});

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
  const contour=encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240" viewBox="0 0 480 240" fill="none" stroke="#d5af68" stroke-width="1"><path d="M-10 60c60-30 110 25 170 0s110-40 170-10 110 30 160 5"/><path d="M-10 90c60-30 110 25 170 0s110-40 170-10 110 30 160 5"/><path d="M-10 120c60-30 110 25 170 0s110-40 170-10 110 30 160 5"/><path d="M-10 150c60-30 110 25 170 0s110-40 170-10 110 30 160 5"/><path d="M-10 180c60-30 110 25 170 0s110-40 170-10 110 30 160 5"/><path d="M60 30c25 10 30 40 5 50s-45-10-30-30 15-25 25-20Z"/><path d="M66 40c14 6 16 24 2 29s-26-6-17-17 8-14 15-12Z"/><path d="M360 170c30 8 38 36 12 48s-52-8-38-28 18-24 26-20Z"/></svg>');
  style.textContent+=`
    .pn-quests{background:#0e0a13!important;padding:22px clamp(16px,2.4vw,40px) 64px!important}
    .pn-quests .q-wrap{max-width:1500px}
    /* hero */
    .pn-quests .q-hero{position:relative;display:flex;align-items:center;gap:26px;margin:0 0 20px;padding:24px 28px;border:1px solid rgba(213,175,104,.22);border-radius:16px;overflow:hidden;isolation:isolate;
      background:radial-gradient(ellipse 45% 120% at 8% 50%,rgba(213,175,104,.16),transparent 70%),radial-gradient(ellipse 40% 90% at 100% 0%,rgba(255,35,73,.08),transparent 70%),linear-gradient(180deg,#1a1320,#140f19)}
    .pn-quests .q-hero:before{content:"";position:absolute;inset:0;z-index:-1;background-image:url("data:image/svg+xml,${contour}");background-size:480px 240px;opacity:.09;-webkit-mask-image:linear-gradient(90deg,#000 0,rgba(0,0,0,.5) 55%,transparent 100%);mask-image:linear-gradient(90deg,#000 0,rgba(0,0,0,.5) 55%,transparent 100%)}
    .pn-quests .q-hero:after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:linear-gradient(90deg,transparent,rgba(213,175,104,.5),transparent)}
    .pn-quests .q-emblem{flex:none;width:104px;height:104px;filter:drop-shadow(0 0 18px rgba(213,175,104,.25))}
    .pn-quests .q-emblem-spin{transform-origin:60px 60px;animation:q-spin 60s linear infinite}
    .pn-quests .q-hero-text{flex:1;min-width:0}
    .pn-quests .q-eyebrow{display:block;color:#d5af68;font:600 11px/1.4 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.12em!important;text-transform:uppercase}
    .pn-quests .q-hero h2{margin:4px 0 8px;color:#f8ecd2;font:650 30px/1.1 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:-.01em}
    .pn-quests .q-hero p{margin:0;color:#9b92a6;font:400 14px/1.45 'IBM Plex Sans',system-ui,sans-serif}
    .pn-quests .q-hero-track{display:inline-flex;align-items:center;gap:9px;max-width:100%;padding:7px 14px 7px 10px;border:1px solid rgba(213,175,104,.35);border-radius:999px;background:rgba(213,175,104,.08);color:#d9cfe0;font:400 13.5px/1.35 'IBM Plex Sans',system-ui,sans-serif!important;text-align:left}
    .pn-quests .q-hero-track svg{flex:none;width:17px;height:17px;color:#f1cf8a}
    .pn-quests .q-hero-track span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pn-quests .q-hero-track b{color:#f8ecd2;font-weight:600}
    .pn-quests .q-hero-track:hover{border-color:#d5af68;background:rgba(213,175,104,.14)}
    .pn-quests .q-stats-row{display:grid;grid-template-columns:repeat(4,minmax(110px,auto));gap:0;flex:none}
    .pn-quests .q-stat{display:flex;flex-direction:column;gap:4px;padding:6px 22px;border-left:1px solid rgba(255,255,255,.08)}
    .pn-quests .q-stat b{color:#f4f0f8;font:650 28px/1 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .pn-quests .q-stat span{color:#9b92a6;font:500 12px/1.3 'IBM Plex Sans',system-ui,sans-serif;white-space:nowrap}
    .pn-quests .q-stat[data-tone="warn"] b{color:#f2c94c}.pn-quests .q-stat[data-tone="bad"] b{color:#ff8585}.pn-quests .q-stat[data-tone="ok"] b{color:#58d890}
    /* log grid */
    .pn-quests .q-log{display:grid;grid-template-columns:minmax(320px,440px) minmax(0,1fr);gap:18px;align-items:start}
    .pn-quests .q-index{display:flex;flex-direction:column;gap:6px;padding:14px;border:1px solid rgba(255,255,255,.07);border-radius:14px;background:#140f19;position:sticky;top:12px;max-height:calc(100vh - 24px);overflow:auto;scrollbar-width:thin}
    .pn-quests .q-quick{display:flex;align-items:center;gap:8px;margin:0 0 8px;padding:4px 4px 4px 12px;border:1px solid rgba(255,255,255,.1);border-style:solid;border-radius:10px;background:#1a1420}
    .pn-quests .q-quick.q-main:focus-within{border-color:#d5af68;background:rgba(213,175,104,.06)}
    .pn-quests .q-quick.q-side:focus-within{border-color:#b9c7d0;background:rgba(185,199,208,.05)}
    .pn-quests .q-quick.q-main .q-quick-plus{color:#d5af68}.pn-quests .q-quick.q-side .q-quick-plus{color:#b9c7d0}
    .pn-quests .q-quick input{min-height:36px}
    .pn-quests .q-quick-cat{display:inline-flex;flex:none;padding:2px;border-radius:7px;background:rgba(255,255,255,.05)}
    .pn-quests .q-quick-cat button{padding:5px 10px;border:0;border-radius:5px;background:transparent;color:#8f8699;font:600 12px/1 'IBM Plex Sans',system-ui,sans-serif!important}
    .pn-quests .q-quick-cat button[aria-pressed="true"][data-q-cat="MAIN"]{background:rgba(213,175,104,.18);color:#f1cf8a}
    .pn-quests .q-quick-cat button[aria-pressed="true"][data-q-cat="SIDE"]{background:rgba(185,199,208,.14);color:#dbe4ea}
    .pn-quests .q-index .q-section{margin:6px 0 4px}
    .pn-quests .q-index .q-section>header{display:flex;align-items:center;gap:9px;margin:0 0 6px;padding:6px 4px;border:0}
    .pn-quests .q-index .q-section>header:after{display:none}
    .pn-quests .q-index .q-section-mark{width:24px;height:24px;border:0;border-radius:0;background:none;box-shadow:none}
    .pn-quests .q-index .q-section-mark svg{width:18px;height:18px}
    .pn-quests .q-index .q-section h2{margin:0;font:600 13px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.08em!important;text-transform:uppercase;color:var(--q-accent)!important}
    .pn-quests .q-index .q-count{margin-left:auto;padding:1px 8px;border-radius:999px;background:rgba(255,255,255,.06);color:#a69bad;font:600 11.5px/1.5 'IBM Plex Sans',system-ui,sans-serif}
    .pn-quests .q-index .q-list{gap:4px}
    .pn-quests .q-row{display:flex;align-items:center;gap:12px;min-height:0;padding:10px 10px 10px 18px;border:1px solid transparent;border-radius:10px;background:transparent;box-shadow:none;animation:none}
    .pn-quests .q-row:hover{background:rgba(255,255,255,.035);border-color:rgba(255,255,255,.06);transform:none!important;box-shadow:none!important}
    .pn-quests .q-row.is-selected{border-color:var(--q-line);background:linear-gradient(90deg,var(--q-wash),rgba(255,255,255,.02) 70%)}
    .pn-quests .q-row.is-selected:before{content:"";position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--q-accent);box-shadow:0 0 10px var(--q-accent)}
    .pn-quests .q-row .q-grip{left:2px}
    .pn-quests .q-row .q-sigil{flex:0 0 34px;width:34px;height:34px;border-radius:50%}
    .pn-quests .q-row .q-sigil svg:not(.q-ring){width:17px;height:17px}
    .pn-quests .q-row .q-title{font:600 14.5px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:100%}
    .pn-quests .q-row .q-title:hover{text-decoration:none}
    .pn-quests .q-row .q-meta{margin-top:3px;gap:6px 8px;flex-wrap:nowrap;overflow:hidden}
    .pn-quests .q-row-next{color:#8f8699;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
    .pn-quests .q-row .q-tag-tracked svg{width:14px;height:14px}
    .pn-quests .q-row .q-chevron{flex:none;width:24px;height:24px;color:#6f6779;font-size:20px;line-height:1;transform:none!important}
    .pn-quests .q-row.is-selected .q-chevron{color:var(--q-accent)}
    .pn-quests .q-row.is-complete{opacity:.6}
    .pn-quests .q-index .q-empty{min-height:0;padding:10px 12px;border:0;background:none;color:#7d7589;font-size:13px;gap:10px}
    .pn-quests .q-index .q-empty-mark{flex-basis:20px;width:20px;height:20px;opacity:.45}.pn-quests .q-index .q-empty-mark svg{width:18px;height:18px}
    .pn-quests .q-index .q-archive{margin-top:8px}
    .pn-quests .q-index .q-archive-toggle{padding:12px 4px;font:600 13px 'IBM Plex Sans',system-ui,sans-serif!important;color:#a69bad}
    /* detail */
    .pn-quests .q-detail{position:relative;padding:26px 28px 24px;border:1px solid var(--q-line);border-radius:16px;overflow:hidden;isolation:isolate;animation:q-arrive .2s ease both;
      background:radial-gradient(ellipse 60% 50% at 0% 0%,var(--q-wash),transparent 70%),#16111c}
    .pn-quests .q-detail:not(.is-complete):hover{transform:none;box-shadow:none}
    .pn-quests .q-detail.q-main:before{content:"";position:absolute;inset:0;z-index:-1;background-image:url("data:image/svg+xml,${contour}");background-size:480px 240px;opacity:.05;-webkit-mask-image:radial-gradient(ellipse 70% 60% at 100% 0,#000,transparent 70%);mask-image:radial-gradient(ellipse 70% 60% at 100% 0,#000,transparent 70%)}
    .pn-quests .q-detail-head{display:flex;align-items:flex-start;gap:18px}
    .pn-quests .q-detail-mark{display:grid;place-items:center;flex:none;width:60px;height:60px;border:1px solid var(--q-line);border-radius:16px;background:var(--q-wash);color:var(--q-accent);box-shadow:0 0 30px var(--q-wash)}
    .pn-quests .q-detail-mark svg{width:30px;height:30px}
    .pn-quests .q-detail-id{flex:1;min-width:0}
    .pn-quests .q-detail.q-side .q-eyebrow{color:#b9c7d0}
    .pn-quests .q-detail h2{margin:4px 0 8px;color:#f8f4fb;font:650 26px/1.2 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:-.01em;overflow-wrap:anywhere}
    .pn-quests .q-detail.q-main h2{color:#f8ecd2}
    .pn-quests .q-detail .q-meta{gap:8px 14px;font-size:12.5px!important}
    .pn-quests .q-complete{display:inline-flex;align-items:center;gap:8px;flex:none;min-height:40px;padding:0 16px;border:1px solid var(--q-accent);border-radius:8px;background:linear-gradient(180deg,color-mix(in srgb,var(--q-accent) 30%,transparent),color-mix(in srgb,var(--q-accent) 16%,transparent));color:#fff6e2;font:600 13.5px/1 'IBM Plex Sans',system-ui,sans-serif!important;box-shadow:0 0 18px var(--q-wash)}
    .pn-quests .q-detail.q-side .q-complete{color:#f1f6f8}
    .pn-quests .q-complete svg{width:16px;height:16px}
    .pn-quests .q-complete:hover{filter:brightness(1.15)}
    .pn-quests .q-detail .q-actions{display:flex;flex-wrap:wrap;gap:6px;margin:16px 0 0 78px;opacity:1;pointer-events:auto}
    .pn-quests .q-detail .q-actions button{padding:6px 11px;border:1px solid rgba(255,255,255,.12);border-radius:6px;background:rgba(255,255,255,.03);color:#c9c1d2;font:500 12.5px/1 'IBM Plex Sans',system-ui,sans-serif!important}
    .pn-quests .q-detail .q-actions button:hover{border-color:var(--q-accent);color:#fff}
    .pn-quests .q-detail .q-actions [data-q-action="delete"]{margin-left:auto;border-color:transparent;color:#a8606c}
    .pn-quests .q-detail .q-actions [data-q-action="delete"]:hover{border-color:rgba(255,107,107,.4);background:rgba(255,107,107,.08);color:#ff8585}
    .pn-quests .q-progress{display:flex;align-items:center;gap:14px;margin:20px 0 0}
    .pn-quests .q-progress-bar{flex:1;height:8px;border-radius:99px;background:rgba(255,255,255,.06);overflow:hidden}
    .pn-quests .q-progress-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,color-mix(in srgb,var(--q-accent) 60%,transparent),var(--q-accent));box-shadow:0 0 12px var(--q-accent);transition:width .35s ease}
    .pn-quests .q-progress span{color:#c9c1d2;font:500 12.5px/1 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}
    .pn-quests .q-detail .q-card-body{padding:0;border-top:0}
    .pn-quests .q-detail .q-description{margin:20px 0 0;padding:14px 16px;border-left:2px solid var(--q-line);border-radius:0 8px 8px 0;background:rgba(255,255,255,.02);color:#d9d0df;font-size:14px;line-height:1.6}
    .pn-quests .q-detail .q-steps{margin-top:22px}
    .pn-quests .q-detail .q-steps-title{font:600 12px/1.4 'IBM Plex Sans',system-ui,sans-serif!important;letter-spacing:.1em!important;color:var(--q-accent)}
    .pn-quests .q-detail .q-steps ul{margin:10px 0 12px}
    .pn-quests .q-detail .q-step{padding:10px 8px;border-bottom:1px solid rgba(255,255,255,.05);border-radius:6px}
    .pn-quests .q-detail .q-step:hover{background:rgba(255,255,255,.025)}
    .pn-quests .q-detail .q-step>label{font-size:14px;gap:12px;cursor:pointer}
    .pn-quests .q-detail .q-step input[type=checkbox]{appearance:none;-webkit-appearance:none;flex:none;position:relative;width:20px;height:20px;margin:0;border:1.5px solid color-mix(in srgb,var(--q-accent) 48%,transparent);border-radius:6px;background:linear-gradient(180deg,#1d1625,#130e19);box-shadow:inset 0 1px 2px rgba(0,0,0,.55),0 1px 0 rgba(255,255,255,.04);cursor:pointer;transition:border-color .15s ease,background .15s ease,box-shadow .15s ease,transform .12s ease}
    .pn-quests .q-detail .q-step input[type=checkbox]:hover{border-color:color-mix(in srgb,var(--q-accent) 85%,transparent);box-shadow:inset 0 1px 2px rgba(0,0,0,.55),0 0 0 3px color-mix(in srgb,var(--q-accent) 12%,transparent)}
    .pn-quests .q-detail .q-step input[type=checkbox]:active{transform:scale(.92)}
    .pn-quests .q-detail .q-step input[type=checkbox]:checked{border-color:color-mix(in srgb,var(--q-accent) 70%,#fff 30%);background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.4 8.4l3 3 6.2-6.6' fill='none' stroke='%23170f1c' stroke-width='2.3' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/15px 15px no-repeat,linear-gradient(180deg,color-mix(in srgb,var(--q-accent) 72%,#fff 28%) 0%,var(--q-accent) 55%,color-mix(in srgb,var(--q-accent) 80%,#000 20%) 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 -1px 0 rgba(0,0,0,.25),0 0 0 3px color-mix(in srgb,var(--q-accent) 14%,transparent);animation:q-tick-pop .22s ease-out}
    .pn-quests .q-detail .q-step input[type=checkbox]:focus-visible{outline:2px solid var(--q-accent);outline-offset:2px}
    .pn-quests .q-detail .q-step.is-done>label span{color:#8c8295;text-decoration:line-through;text-decoration-color:color-mix(in srgb,var(--q-accent) 55%,transparent);text-decoration-thickness:1.5px}
    @keyframes q-tick-pop{0%{transform:scale(.8)}60%{transform:scale(1.08)}100%{transform:scale(1)}}
    .pn-quests .q-detail .q-step.is-done>label span{color:#7f768a}
    .pn-quests .q-detail .q-steps>form input,.pn-quests .q-detail .q-edit input,.pn-quests .q-detail .q-edit select,.pn-quests .q-detail .q-edit textarea{background:#1d1724;border-color:rgba(255,255,255,.12)}
    /* empty detail */
    .pn-quests .q-detail-empty{--q-accent:#d5af68;--q-wash:rgba(213,175,104,.08);--q-line:rgba(213,175,104,.2);display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:430px;text-align:center;
      background:radial-gradient(ellipse 50% 45% at 50% 32%,rgba(213,175,104,.1),transparent 70%),#15101b}
    .pn-quests .q-detail-empty .q-emblem{width:150px;height:150px;margin-bottom:10px}
    .pn-quests .q-detail-empty h2{margin:6px 0 8px;color:#f8ecd2;font-size:24px}
    .pn-quests .q-detail-empty p{max-width:520px;margin:0;color:#9b92a6;font:400 14.5px/1.55 'IBM Plex Sans',system-ui,sans-serif}
    .pn-quests .q-suggest{margin-top:26px}
    .pn-quests .q-suggest>span{display:block;margin-bottom:12px;color:#7f768a;font:600 11.5px/1.4 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase}
    .pn-quests .q-suggest>div{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:640px}
    .pn-quests .q-suggest-chip{display:inline-flex;align-items:center;gap:8px;padding:8px 14px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:#1b1522;color:#e8e1ee;font:500 13.5px/1.2 'IBM Plex Sans',system-ui,sans-serif!important;transition:border-color .15s ease,background-color .15s ease,transform .15s ease}
    .pn-quests .q-suggest-chip svg{width:15px;height:15px}
    .pn-quests .q-suggest-chip.q-main svg{color:#d5af68}.pn-quests .q-suggest-chip.q-side svg{color:#b9c7d0}
    .pn-quests .q-suggest-chip:hover{border-color:rgba(213,175,104,.5);background:#221a2a;transform:translateY(-1px)}
    @keyframes q-spin{to{transform:rotate(360deg)}}
    @media(prefers-reduced-motion:reduce){.pn-quests .q-emblem-spin{animation:none}}
    @media(max-width:1180px){.pn-quests .q-hero{flex-wrap:wrap}.pn-quests .q-stats-row{width:100%;grid-template-columns:repeat(4,1fr)}.pn-quests .q-stat:first-child{border-left:0;padding-left:0}}
    @media(max-width:900px){.pn-quests .q-log{grid-template-columns:minmax(0,1fr)}.pn-quests .q-index{position:static;max-height:none}.pn-quests .q-detail .q-actions{margin-left:0}}
    @media(max-width:700px){.pn-quests .q-hero{padding:18px}.pn-quests .q-emblem{width:72px;height:72px}.pn-quests .q-hero h2{font-size:24px}.pn-quests .q-stats-row{grid-template-columns:repeat(2,1fr);row-gap:12px}.pn-quests .q-stat{padding:4px 12px}.pn-quests .q-stat:nth-child(3){border-left:0;padding-left:0}.pn-quests .q-detail{padding:18px}.pn-quests .q-detail-head{flex-wrap:wrap}.pn-quests .q-detail-mark{width:46px;height:46px}.pn-quests .q-detail h2{font-size:21px}}
  `;
  style.textContent+=`
    /* WoW quest marks */
    .pn-quests .q-mark,.q-banner .q-mark{display:inline-grid;place-items:center;flex:none;width:30px;height:30px;font:800 22px/1 Georgia,'Palatino Linotype','Book Antiqua',serif;text-shadow:0 1px 0 #000,0 0 1px #000}
    .pn-quests .q-mark-new{color:#ffd100;text-shadow:0 0 10px rgba(255,209,0,.55),0 1px 0 #6b4a00,0 0 1px #000}
    .pn-quests .q-mark-progress{color:#8e8798;text-shadow:0 1px 0 #000}
    .pn-quests .q-mark-turnin{color:#ffd100;text-shadow:0 0 12px rgba(255,209,0,.8),0 1px 0 #6b4a00;animation:q-turnin 1.8s ease-in-out infinite}
    .pn-quests .q-mark-done{color:#58d890;font-size:18px}
    .pn-quests .q-mark-abandoned{color:#7f768a;font-size:16px}
    @keyframes q-turnin{0%,100%{transform:scale(1);filter:brightness(1)}50%{transform:scale(1.12);filter:brightness(1.35)}}
    .pn-quests .q-row{padding-left:14px}
    .pn-quests .q-row .q-mark{width:26px;height:30px;font-size:24px}
    /* difficulty colours (deadline) */
    .pn-quests [data-q-diff="green"] .q-title,.pn-quests h2[data-q-diff="green"]{color:#40bf40!important}
    .pn-quests [data-q-diff="yellow"] .q-title,.pn-quests h2[data-q-diff="yellow"]{color:#ffd100!important}
    .pn-quests [data-q-diff="orange"] .q-title,.pn-quests h2[data-q-diff="orange"]{color:#ff8040!important}
    .pn-quests [data-q-diff="red"] .q-title,.pn-quests h2[data-q-diff="red"]{color:#ff4b4b!important}
    .pn-quests .q-row-due{color:#a69bad}.pn-quests .q-row[data-q-urg="yellow"] .q-row-due{color:#f2c94c}.pn-quests .q-row[data-q-urg="orange"] .q-row-due{color:#ff9a5c}.pn-quests .q-row[data-q-urg="red"] .q-row-due{color:#ff6b6b;font-weight:600}
    .pn-quests .q-row-due{font-weight:500;white-space:nowrap}
    .pn-quests .q-row-ready{color:#ffd100;font-weight:600;white-space:nowrap}
    .pn-quests .q-due[data-urg]{background:rgba(255,255,255,.05)}
    .pn-quests .q-due[data-urg="green"]{color:#c9c1d2}.pn-quests .q-due[data-urg="yellow"]{color:#f2c94c}.pn-quests .q-due[data-urg="orange"]{color:#ff9a5c}.pn-quests .q-due[data-urg="red"]{color:#ff6b6b;background:rgba(255,75,75,.1)}
    .pn-quests .q-row.is-abandoned .q-title{color:#8e8798!important;text-decoration:line-through;text-decoration-color:rgba(255,255,255,.25)}
    /* detail: quest text */
    .pn-quests .q-detail-mark{background:radial-gradient(circle at 50% 45%,rgba(255,209,0,.12),transparent 70%),#1b1520}
    .pn-quests .q-detail-mark .q-mark{width:auto;height:auto;font-size:38px}
    .pn-quests .q-detail .q-eyebrow{letter-spacing:.14em!important}
    .pn-quests .q-detail h2{font-family:Georgia,'Palatino Linotype','Book Antiqua',serif!important;font-weight:700!important;letter-spacing:0!important}
    .pn-quests .q-text h3,.pn-quests .q-rewards h3,.pn-quests .q-detail .q-steps-title{display:flex;align-items:center;gap:10px;margin:22px 0 10px!important;color:#ffd100!important;font:700 15px/1.2 Georgia,'Palatino Linotype','Book Antiqua',serif!important;letter-spacing:.02em!important;text-transform:none!important;text-shadow:0 1px 0 #000}
    .pn-quests .q-detail .q-steps-title span{color:#a69bad;font:500 12px/1 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:0}
    .pn-quests .q-text h3:after,.pn-quests .q-rewards h3:after,.pn-quests .q-detail .q-steps-title:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(255,209,0,.35),transparent)}
    .pn-quests .q-detail .q-description{margin:0!important;padding:16px 18px!important;border:1px solid rgba(214,180,120,.18)!important;border-left:1px solid rgba(214,180,120,.18)!important;border-radius:8px!important;
      background:linear-gradient(180deg,rgba(214,180,120,.07),rgba(214,180,120,.03))!important;color:#e9dfcc!important;font:400 15px/1.7 Georgia,'Palatino Linotype','Book Antiqua',serif!important;box-shadow:inset 0 0 30px rgba(0,0,0,.25)}
    .pn-quests .q-detail .q-description .q-muted{color:#9a8f86!important;font-style:italic}
    .pn-quests .q-rewards p{margin:0;padding:12px 16px;border:1px solid rgba(255,209,0,.18);border-radius:8px;background:rgba(255,209,0,.04);color:#f2e6c8;font:400 14.5px/1.55 Georgia,'Palatino Linotype','Book Antiqua',serif}
    .pn-quests .q-rewards p.q-muted{border-style:dashed;background:none;color:#8e8798;font-style:italic}
    /* objectives with counters */
    .pn-quests .q-detail .q-step>label span em{margin-left:6px;color:#a69bad;font-style:normal;font-variant-numeric:tabular-nums}
    .pn-quests .q-detail .q-step.is-count>label span em{display:none}
    .pn-quests .q-detail .q-step.is-done>label span{color:#8e8798!important}
    .pn-quests .q-counter{display:inline-flex;align-items:center;gap:2px;margin-left:auto;padding:2px;border:1px solid rgba(255,255,255,.1);border-radius:7px;background:rgba(255,255,255,.03)}
    .pn-quests .q-counter b{min-width:58px;text-align:center;color:#f4f0f8;font:600 13.5px/1 'IBM Plex Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
    .pn-quests .q-step.is-done .q-counter b{color:#ffd100}
    .pn-quests .q-counter button{width:26px;height:24px;padding:0;border:0;border-radius:5px;background:transparent;color:#c9c1d2;font:600 16px/1 'IBM Plex Sans',system-ui,sans-serif!important}
    .pn-quests .q-counter button:hover:not(:disabled){background:rgba(255,209,0,.12);color:#ffd100}
    .pn-quests .q-detail .q-step.is-count{flex-wrap:wrap;row-gap:6px}
    .pn-quests .q-detail .q-step.is-count>label{flex:1 1 0;min-width:0}
    .pn-quests .q-detail .q-step.is-count .q-counter{order:2}
    .pn-quests .q-detail .q-step.is-count .q-step-actions{order:3}
    .pn-quests .q-detail .q-step.is-count form{order:5}
    .pn-quests .q-count-bar{order:4;flex-basis:100%;height:4px;margin:2px 0 0 30px;border-radius:9px;background:rgba(255,255,255,.06);overflow:hidden}
    .pn-quests .q-count-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#b88a1a,#ffd100);box-shadow:0 0 8px rgba(255,209,0,.5)}
    .pn-quests .q-detail .q-steps>form input[name="target"]{flex:0 0 86px;width:86px}
    /* complete button when ready to turn in */
    .pn-quests .q-complete.is-ready{border-color:#ffd100;color:#fff3c4;box-shadow:0 0 0 1px rgba(255,209,0,.3),0 0 26px rgba(255,209,0,.35);animation:q-ready 2s ease-in-out infinite}
    @keyframes q-ready{0%,100%{box-shadow:0 0 0 1px rgba(255,209,0,.3),0 0 18px rgba(255,209,0,.25)}50%{box-shadow:0 0 0 1px rgba(255,209,0,.5),0 0 34px rgba(255,209,0,.5)}}
    .pn-quests .q-detail .q-actions [data-q-action="abandon"]{margin-left:auto;border-color:transparent;color:#b9a27a}
    .pn-quests .q-detail .q-actions [data-q-action="abandon"]+[data-q-action="delete"]{margin-left:0}
    .pn-quests .q-detail .q-actions [data-q-action="abandon"]:hover{border-color:rgba(255,128,64,.45);background:rgba(255,128,64,.08);color:#ffa070}
    .pn-quests .q-confirm.is-abandon{border-color:rgba(255,128,64,.45);background:rgba(255,128,64,.07);color:#ffd9c4}
    .pn-quests .q-detail.is-abandoned{filter:saturate(.5);opacity:.85}
    .pn-quests .q-suggest-chip .q-mark{width:16px;height:18px;font-size:17px}
    /* accept / complete banners */
    .q-banner{position:fixed;left:50%;top:18%;z-index:9999;display:flex;flex-direction:column;align-items:center;gap:6px;padding:14px 40px;transform:translateX(-50%);pointer-events:none;text-align:center;
      background:radial-gradient(ellipse 70% 100% at 50% 50%,rgba(8,5,12,.85),rgba(8,5,12,.5) 55%,transparent 78%);animation:q-banner-in 2.4s ease both}
    .q-banner-head{color:#ffd100;font:700 34px/1.1 Georgia,'Palatino Linotype','Book Antiqua',serif;letter-spacing:.01em;text-shadow:0 2px 0 #3a2a00,0 0 18px rgba(255,209,0,.45),0 0 2px #000}
    .q-banner-title{color:#f4ecd8;font:400 17px/1.3 Georgia,'Palatino Linotype','Book Antiqua',serif;text-shadow:0 1px 2px #000}
    .q-banner-complete{animation-duration:3.2s}
    .q-banner-complete .q-banner-head{font-size:44px;color:#ffd100;animation:q-glow 1.4s ease .15s 1 both}
    @keyframes q-glow{0%{text-shadow:0 2px 0 #3a2a00,0 0 0 rgba(255,209,0,0)}40%{text-shadow:0 2px 0 #3a2a00,0 0 34px rgba(255,230,120,.95),0 0 2px #000;color:#fff2b0}100%{text-shadow:0 2px 0 #3a2a00,0 0 18px rgba(255,209,0,.5),0 0 2px #000;color:#ffd100}}
    .q-banner-abandoned .q-banner-head{color:#c9b9a0;text-shadow:0 2px 0 #000}
    @keyframes q-banner-in{0%{opacity:0;transform:translate(-50%,8px) scale(.96)}12%{opacity:1;transform:translate(-50%,0) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-6px)}}
    @keyframes q-shimmer{from{background-position:120% 0}to{background-position:-20% 0}}
    @media(prefers-reduced-motion:reduce){.pn-quests .q-mark-turnin,.pn-quests .q-complete.is-ready{animation:none}.q-banner{animation:q-banner-fade 2.4s linear both}.q-banner-complete .q-banner-head{animation:none;color:#ffd100;background:none}}
    @keyframes q-banner-fade{0%,85%{opacity:1}100%{opacity:0}}
  `;

  style.textContent+=`
    .pn-quests .q-emblem{overflow:visible;filter:drop-shadow(0 6px 14px rgba(0,0,0,.55))}
    .pn-quests .q-hero .q-emblem{width:128px;height:128px;margin:-8px 0}
    .pn-quests .q-detail-empty .q-emblem{width:176px;height:176px;margin-bottom:6px}
    .pn-quests .q-emblem-spin{transform-origin:80px 80px;animation:q-spin 90s linear infinite}
    .pn-quests .q-emblem-bang{animation:q-bob 3.2s ease-in-out infinite}
    .pn-quests .q-emblem-halo{transform-origin:80px 80px;animation:q-halo 3.2s ease-in-out infinite}
    .pn-quests .q-spark{opacity:0;transform-box:fill-box;transform-origin:center;animation:q-twinkle 3.2s ease-in-out infinite}
    @keyframes q-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
    @keyframes q-halo{0%,100%{opacity:.75;transform:scale(.97)}50%{opacity:1;transform:scale(1.03)}}
    @keyframes q-twinkle{0%,100%{opacity:0}12%{opacity:1}28%{opacity:0}}
    @media(prefers-reduced-motion:reduce){.pn-quests .q-emblem-bang,.pn-quests .q-emblem-halo,.pn-quests .q-emblem-spin{animation:none}.pn-quests .q-spark{animation:none;opacity:.7}}
    .pn-quests .q-mini-mark{width:20px;height:20px;filter:drop-shadow(0 0 5px currentColor)}
    .pn-quests .q-mini-main{color:rgba(255,196,0,.55)}.pn-quests .q-mini-main path,.pn-quests .q-mini-main ellipse{fill:#ffcf33;stroke:#5a3600}
    .pn-quests .q-mini-side{color:rgba(200,214,224,.35)}.pn-quests .q-mini-side path,.pn-quests .q-mini-side ellipse{fill:#dbe4ea;stroke:#3a4650}
    @media(max-width:700px){.pn-quests .q-hero .q-emblem{width:84px;height:84px;margin:0}}
  `;

  style.textContent+=`
    .pn-quests .q-diff-pick{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:10px}
    .pn-quests .q-diff-pick>span{margin-right:4px;color:#8e8798;font:600 11px/1 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.1em;text-transform:uppercase}
    .pn-quests .q-diff-chip{--d:#ffd100;display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border:1px solid rgba(255,255,255,.1);border-radius:999px;background:transparent;color:#8e8798;font:600 12px/1.3 'IBM Plex Sans',system-ui,sans-serif!important;cursor:pointer;transition:border-color .15s ease,background-color .15s ease,color .15s ease}
    .pn-quests .q-diff-chip:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--d);opacity:.55}
    .pn-quests .q-diff-chip[data-q-diff="green"]{--d:#40bf40}.pn-quests .q-diff-chip[data-q-diff="yellow"]{--d:#ffd100}.pn-quests .q-diff-chip[data-q-diff="orange"]{--d:#ff8040}.pn-quests .q-diff-chip[data-q-diff="red"]{--d:#ff4b4b}
    .pn-quests .q-diff-chip:hover{border-color:var(--d);color:#f4f0f8}
    .pn-quests .q-diff-chip.is-on{border-color:var(--d);background:color-mix(in srgb,var(--d) 14%,transparent);color:var(--d);box-shadow:0 0 12px color-mix(in srgb,var(--d) 25%,transparent)}
    .pn-quests .q-diff-chip.is-on:before{opacity:1;box-shadow:0 0 6px var(--d)}
    .pn-quests b.q-diff-chip{cursor:default}
    .pn-quests .q-diff-chip:focus-visible,.pn-quests .q-diff-dot:focus-visible{outline:2px solid var(--d);outline-offset:2px}
    .pn-quests .q-quick-diff{display:inline-flex;align-items:center;gap:5px;flex:none;padding:0 4px 0 6px;border-left:1px solid rgba(255,255,255,.08)}
    .pn-quests .q-diff-dot{--d:#ffd100;width:14px;height:14px;padding:0;border:2px solid color-mix(in srgb,var(--d) 55%,transparent);border-radius:50%;background:transparent;cursor:pointer;transition:transform .12s ease}
    .pn-quests .q-diff-dot[data-q-diff="green"]{--d:#40bf40}.pn-quests .q-diff-dot[data-q-diff="yellow"]{--d:#ffd100}.pn-quests .q-diff-dot[data-q-diff="orange"]{--d:#ff8040}.pn-quests .q-diff-dot[data-q-diff="red"]{--d:#ff4b4b}
    .pn-quests .q-diff-dot:hover{transform:scale(1.15)}
    .pn-quests .q-diff-dot[aria-pressed="true"]{background:var(--d);border-color:var(--d);box-shadow:0 0 8px var(--d)}
    .pn-quests .q-row.is-complete .q-title{color:#8e8798!important}
    @media(max-width:520px){.pn-quests .q-quick{flex-wrap:wrap}.pn-quests .q-quick-diff{border-left:0}}
  `;
  const dailyStyle=document.createElement('style');dailyStyle.id='pn-quests-daily-style';dailyStyle.textContent=`
    .pn-quests .is-daily,.q-cmd-daily{--q-accent:#4fb8ff;--q-wash:rgba(79,184,255,.08);--q-line:rgba(79,184,255,.3)}
    .pn-quests .is-daily .q-mark-new{color:#5cc6ff;text-shadow:0 0 8px rgba(70,180,255,.95),0 0 20px rgba(40,150,255,.55),0 1px 0 #062743,0 0 1px #000}
    .pn-quests .is-daily .q-mark-turnin{color:#5cc6ff;text-shadow:0 0 10px rgba(70,180,255,1),0 0 24px rgba(40,150,255,.6),0 1px 0 #062743;animation:q-daily-pulse 1.8s ease-in-out infinite}
    .pn-quests .is-daily .q-mark-done{color:#7fd2ff;text-shadow:0 0 8px rgba(70,180,255,.6)}
    @keyframes q-daily-pulse{0%,100%{text-shadow:0 0 8px rgba(70,180,255,.8),0 0 18px rgba(40,150,255,.4),0 1px 0 #062743}50%{text-shadow:0 0 14px rgba(110,200,255,1),0 0 32px rgba(40,150,255,.75),0 1px 0 #062743}}
    .pn-quests .q-row.is-daily{border-color:rgba(79,184,255,.32)!important;background:linear-gradient(90deg,rgba(60,165,255,.13),rgba(60,165,255,.025) 55%,transparent)!important;box-shadow:inset 3px 0 0 #3fa9ff,0 0 18px rgba(50,160,255,.08)}
    .pn-quests .q-row.is-daily:hover,.pn-quests .q-row.is-daily.is-selected{box-shadow:inset 3px 0 0 #6cc6ff,0 0 22px rgba(50,160,255,.2)}
    .pn-quests .q-row.is-done-today{opacity:.7}.pn-quests .q-row.is-done-today .q-title{text-decoration:line-through;text-decoration-color:rgba(79,184,255,.6)}
    .pn-quests .q-daily-tag{display:inline-flex;align-items:center;padding:1px 7px;border:1px solid rgba(79,184,255,.42);border-radius:999px;background:rgba(79,184,255,.12);color:#9ad9ff!important;font:700 10px/1.6 'IBM Plex Mono',monospace;letter-spacing:.1em;text-transform:uppercase;box-shadow:0 0 10px rgba(60,165,255,.18)}
    .pn-quests .q-streak{display:inline-flex;align-items:center;gap:3px;color:#ffb44a!important;font-weight:700}.pn-quests .q-streak .q-flame{width:13px;height:13px;fill:currentColor;filter:drop-shadow(0 0 4px rgba(255,150,40,.7))}
    .pn-quests .q-streak.is-cold{color:#7f768a!important}.pn-quests .q-streak.is-cold .q-flame{filter:none;opacity:.6}
    .pn-quests .q-daily-done{color:#86d4ff!important}
    .pn-quests .q-detail.is-daily{border-color:rgba(79,184,255,.38)!important;box-shadow:0 0 0 1px rgba(79,184,255,.12),0 0 36px rgba(50,160,255,.12),0 20px 50px rgba(0,0,0,.35)!important}
    .pn-quests .q-detail.is-daily .q-detail-mark .q-mark{filter:drop-shadow(0 0 10px rgba(60,170,255,.55))}
    .pn-quests .q-daily-donebadge{display:inline-flex;align-items:center;gap:8px;cursor:default;border:1px solid rgba(79,184,255,.55)!important;background:rgba(79,184,255,.13)!important;color:#a8e0ff!important;box-shadow:0 0 18px rgba(60,165,255,.22)!important;animation:none!important}
    .pn-quests .q-daily-donebadge svg{width:16px;height:16px}
    .pn-quests .q-section-daily{--q-accent:#4fb8ff;--q-wash:rgba(79,184,255,.08);--q-line:rgba(79,184,255,.3)}
    .pn-quests .q-section-daily>header h2{color:#7fd0ff!important;text-shadow:0 0 14px rgba(60,165,255,.45)}
    .pn-quests .q-section-daily .q-section-mark{filter:drop-shadow(0 0 5px rgba(70,180,255,.8))}
    .pn-quests .q-mini-daily{color:#5cc6ff!important}
    .pn-quests .q-daily-left{margin-left:auto;color:#8fd2ff;font:600 11px 'IBM Plex Mono',monospace;letter-spacing:.06em}
    .pn-quests .q-quick-cat .q-quick-dailyseg[aria-pressed="true"]{background:rgba(79,184,255,.2)!important;color:#d4efff!important;box-shadow:0 0 12px rgba(60,165,255,.45)}
    .pn-quests .q-quick.q-daily{border-color:rgba(79,184,255,.4)!important}
    .pn-quests .q-journal{margin-top:34px;padding:24px 26px;border:1px solid rgba(213,175,104,.22);border-radius:14px;background:linear-gradient(180deg,rgba(213,175,104,.05),rgba(255,255,255,.01))}
    .pn-quests .q-journal>header{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end;justify-content:space-between;padding-bottom:16px;border-bottom:1px solid rgba(213,175,104,.2);margin-bottom:6px}
    .pn-quests .q-journal h2{margin:2px 0 0;font:700 26px/1.1 Georgia,'Palatino Linotype',serif;color:#ffd100;text-shadow:0 0 14px rgba(255,209,0,.25)}
    .pn-quests .q-j-stats{display:flex;flex-wrap:wrap;gap:8px}
    .pn-quests .q-j-stat{display:inline-flex;align-items:baseline;gap:6px;padding:6px 12px;border:1px solid rgba(255,255,255,.09);border-radius:999px;background:rgba(0,0,0,.2);color:#a89dae;font-size:12px}
    .pn-quests .q-j-stat b{color:#f3e6c4;font-size:15px}
    .pn-quests .q-j-day{padding:16px 0 4px}
    .pn-quests .q-j-day h4{display:flex;gap:10px;align-items:baseline;margin:0 0 8px;color:#e9dcc0;font:600 13px 'IBM Plex Sans',system-ui,sans-serif;letter-spacing:.04em}
    .pn-quests .q-j-day h4 span{color:#8a8096;font-weight:400;font-size:12px}
    .pn-quests .q-j-day ul{list-style:none;margin:0;padding:0 0 0 14px;border-left:1px solid rgba(213,175,104,.2)}
    .pn-quests .q-j-item{display:grid;grid-template-columns:22px 1fr auto;gap:10px;align-items:center;padding:7px 0 7px 4px}
    .pn-quests .q-j-icon{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;font:800 12px/1 system-ui;margin-left:-26px;background:#160f1c}
    .pn-quests .q-j-quest .q-j-icon{color:#1a1206;background:linear-gradient(180deg,#ffe58a,#d9a420);box-shadow:0 0 10px rgba(255,200,40,.45)}
    .pn-quests .q-j-daily .q-j-icon{color:#04121f;background:linear-gradient(180deg,#9fe0ff,#3a9fe8);box-shadow:0 0 10px rgba(60,165,255,.55)}
    .pn-quests .q-j-step .q-j-icon:after{content:"";width:7px;height:7px;border-radius:50%;background:#bfa46a}
    .pn-quests .q-j-step .q-j-icon{border:1px solid rgba(213,175,104,.4)}
    .pn-quests .q-j-text{display:grid;gap:1px;min-width:0;color:#ddd3e6;font-size:13.5px}
    .pn-quests .q-j-text b{color:#f5eedc;font-weight:600}.pn-quests .q-j-daily .q-j-text b{color:#bfe6ff}
    .pn-quests .q-j-text small{color:#8a8096;font-size:11.5px;display:inline-flex;align-items:center;gap:4px}.pn-quests .q-j-text small .q-flame{width:11px;height:11px;fill:#ffb44a}
    .pn-quests .q-j-item time{color:#7f7589;font:12px 'IBM Plex Mono',monospace}
    .pn-quests .q-j-empty{color:#8a8096;font-size:13px;padding:16px 0 4px}
    .pn-quests .q-j-more{margin-top:12px;padding:7px 14px;border:1px solid rgba(213,175,104,.35);border-radius:8px;background:transparent;color:#e9d6a8;font-size:12px;cursor:pointer}
    .pn-quests .q-quick-daily{flex:none;padding:4px 10px;border:1px solid rgba(79,184,255,.3);border-radius:999px;background:transparent;color:#8fb7d1;font:700 10.5px/1.4 'IBM Plex Mono',monospace;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;transition:all .15s ease}
    .pn-quests .q-quick-daily[aria-pressed="true"]{border-color:#4fb8ff;background:rgba(79,184,255,.18);color:#d4efff;box-shadow:0 0 12px rgba(60,165,255,.45)}
    .pn-quests .q-daily-opt{display:flex!important;flex-direction:row!important;align-items:center;gap:10px;cursor:pointer}
    .pn-quests .q-daily-opt input{width:18px;height:18px;accent-color:#4fb8ff;margin:0}
    .pn-quests .q-daily-opt span{display:grid;gap:1px;color:#9ad9ff;font-weight:600}.pn-quests .q-daily-opt small{color:#8a8196;font-weight:400;font-size:11px}
    .pn-quests .q-stat[data-tone="daily"] b{color:#6cc8ff;text-shadow:0 0 12px rgba(60,165,255,.6)}
    .q-cmd-tracker.q-cmd-daily{border-color:rgba(79,184,255,.45)!important;background:linear-gradient(90deg,rgba(60,165,255,.14),rgba(60,165,255,.03))!important;box-shadow:0 0 20px rgba(50,160,255,.14)}
    .q-cmd-daily .q-cmd-daily-mark{color:#5cc6ff;font:800 22px/1 Georgia,serif;text-shadow:0 0 8px rgba(70,180,255,.95),0 0 18px rgba(40,150,255,.5)}
    .q-cmd-daily .q-cmd-label{color:#8fd2ff!important}.q-cmd-daily.is-all-done{opacity:.75}
    .pn-quests .q-reps{margin:20px 0;padding:18px 20px;border:1px solid rgba(79,184,255,.34);border-radius:12px;background:linear-gradient(115deg,rgba(60,165,255,.12),rgba(22,17,31,.6) 60%)}
    .pn-quests .q-reps-head{display:flex;justify-content:space-between;gap:20px}.pn-quests .q-reps-head>div{display:grid;gap:3px}.pn-quests .q-reps-head span{color:#9ad9ff;font:600 11px 'IBM Plex Sans',sans-serif;text-transform:uppercase;letter-spacing:.08em}.pn-quests .q-reps-head strong{color:#fff;font:700 27px Georgia,serif}.pn-quests .q-reps-head small{color:#aaa2b7;font:500 13px 'IBM Plex Sans',sans-serif}.pn-quests .q-reps-bar{height:9px;margin:14px 0;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden}.pn-quests .q-reps-bar i{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#45a9f4,#8dd9ff)}
    .pn-quests .q-reps-head>div:first-child strong{color:#ffd100;font-size:36px}.pn-quests .q-reps-head>div:last-child{text-align:right}
    .pn-quests .q-reps form{display:flex;align-items:end;gap:8px;flex-wrap:wrap}.pn-quests .q-reps label{display:grid;gap:5px;color:#c9c2d1;font-size:12px}.pn-quests .q-reps input{width:92px;min-height:36px;padding:7px 9px;border:1px solid rgba(255,255,255,.2);border-radius:6px;background:#211a2a;color:#fff}.pn-quests .q-reps button{min-height:36px;padding:0 12px;border:1px solid rgba(79,184,255,.55);border-radius:6px;background:rgba(79,184,255,.15);color:#d6f0ff;font:600 12px 'IBM Plex Sans',sans-serif}.pn-quests .q-reps button[value=remove]{border-color:rgba(255,255,255,.14);background:transparent;color:#b7acbf}.pn-quests .q-reps p{margin:10px 0 0;color:#9d94aa;font-size:12px}
    .pn-quests .q-reps-history{margin-top:14px;padding-top:12px;border-top:1px solid rgba(79,184,255,.18)}.pn-quests .q-reps-history summary{cursor:pointer;color:#b6ddfa;font-size:12px;font-weight:700}.pn-quests .q-reps-history>p{max-width:650px}.pn-quests .q-reps-history input[name=day]{width:155px}.pn-quests .q-reps-history input[name=count]{width:95px}.pn-quests .q-reps-days{display:grid;gap:4px;max-height:240px;overflow:auto;margin-top:13px}.pn-quests .q-reps-days>span{color:#8e8798;font-size:12px}.pn-quests .q-reps-days button{display:flex;justify-content:space-between;gap:16px;width:100%;min-height:32px;padding:5px 9px;text-align:left;border-color:rgba(255,255,255,.08);background:rgba(255,255,255,.025);color:#bdb5c8}.pn-quests .q-reps-days button strong{color:#e5e0ed;font-size:12px}
    @media(prefers-reduced-motion:reduce){.pn-quests .is-daily .q-mark-turnin{animation:none}}
  `;document.head.appendChild(dailyStyle);
  globalThis.PN_QUESTS=Object.freeze({rollDaily,dailies,dayKey,setDifficulty,urgency,DIFFICULTIES:DIFF_KEYS,list,create,update,remove,complete,abandon,setStepCount,addReps,setPastReps,repsOf,fraction,markOf,difficulty,reopen,move,moveTo,track,untrack,tracked,dueInfo,addStep,editStep,toggleStep,removeStep,progress,active});
})();

"use strict";
/* GOODWILL group page: one self-contained HTML page the owner sends to friends (or hosts as a link).
   It shows what has been gathered, sortable and searchable, and thanks everyone.
   Never included: private notes, condition notes, chase lists, pledge ages, dates, methods, recipients.
   Anonymous donors stay "Anonymous donor". */
(function(){
  const root=typeof globalThis!=="undefined"?globalThis:window;
  const G=()=>root.PN_GOODWILL;

  const broken=d=>d.condition==="FAULTY"||d.repair==="BEYOND"||d.test==="FAILED"||d.test==="REPAIR"||d.repair==="NEEDED"||d.repair==="IN_REPAIR";
  const squash=t=>String(t||"").toLowerCase().replace(/\s+/g,"").replace(/x/g,"×");
  const ramTag=(name,ram)=>{if(!ram)return "";const core=ram.split(" ")[0];return squash(name).includes(squash(core))?"":ram};

  const SR_DICT={"Everything gathered":"Sve što smo skupili","Still needed":"Još nam treba","Computers":"Računari","Thank you":"Hvala","Search":"Pretraga","All":"Sve","Here":"Stiglo","On the way":"Na putu","Possible":"Moguće","Faulty":"Neispravno","Part":"Deo","Item":"Stvar","Qty":"Kom.","From":"Od","Status":"Status","Computer":"Računar","All parts":"Svi delovi","items":"stvari","shown":"prikazano","Nothing matches.":"Ništa ne odgovara.","tested":"testirano","works with a fault":"radi uz manu","Planned on paper":"Planirano","Physically here":"Fizički stiglo","Tested OK":"Testirano","Missing":"Nedostaje","Complete on paper":"Kompletno na papiru","Updated":"Ažurirano","Goal":"Cilj","computers":"računara","stretch":"proširenje","Delivered":"Predato","Sort":"Sortiraj","people":"ljudi","parts":"delova","with":"uz","Nothing missing right now.":"Trenutno ništa ne nedostaje.","here so far":"stiglo do sada","Anyone who can help with these, write in the group.":"Ako neko može da pomogne oko ovoga, javite se u grupi.",
      "CPU":"Procesor","Motherboard":"Matična ploča","RAM":"RAM","GPU":"Grafička","PSU":"Napajanje","CPU cooler":"Hladnjak za procesor","SSD":"SSD","HDD":"HDD","Case":"Kućište","Case fan":"Ventilator","Monitor":"Monitor","Keyboard":"Tastatura","Mouse":"Miš","Headphones":"Slušalice","Mousepad":"Podloga za miš","Gamepad / controller":"Džojstik","Webcam":"Web kamera","Speakers":"Zvučnici","Other accessory":"Ostala oprema","SATA cable":"SATA kabl","Display cable":"Kabl za monitor","Power cable":"Strujni kabl","Other":"Ostalo","System drive":"Sistemski disk","Second drive":"Drugi disk","Graphics":"Grafička","Case fans":"Ventilatori","Power cables":"Strujni kablovi","SATA cables":"SATA kablovi","Assembly":"Sklapanje","Repairs":"Popravke","Transport":"Prevoz","Postage":"Poštarina","Found donors":"Pronašao donatore","Other help":"Druga pomoć","Other accessories":"Ostala oprema",
      "Planned":"Planiran","Collecting components":"Skupljamo delove","Ready for assembly":"Spreman za sklapanje","Assembled":"Sklopljen","Testing":"Testira se","Ready for delivery":"Spreman za predaju"};
  function snapshot(cid){
    const g=G(),c=g.campaign(cid);if(!c)return null;
    const name=id=>g.donorName(g.donor(id));
    const m=g.campaignModel(cid);
    const items=g.campaignDonations(cid).filter(d=>d.status!=="DECLINED").map(d=>{
      const u=g.units(d),rec=g.received(d),ram=d.category==="RAM",label=g.label(d),rl=ram?ramTag(label,g.ramLabel(d)):"";
      let state,stateKey;
      if(broken(d)){state="faulty";stateKey=3}
      else if(d.status==="POTENTIAL"||d.status==="DEFERRED"){state="possible";stateKey=2}
      else if(d.status==="RECEIVED"){state="here";stateKey=0}
      else{state=rec>0?"partial":"coming";stateKey=rec>0?0.5:1}
      const total=ram?(d.ramSticks&&d.ramStickGb?d.ramSticks*d.ramStickGb:d.ramTotalGb||null):u;
      const qty=ram?(d.ramSticks&&d.ramStickGb?d.ramSticks+"×"+d.ramStickGb+"GB":d.ramTotalGb?d.ramTotalGb+"GB":"?"):(u==null?"?":String(u));
      return {cat:d.category,name:label+(rl?" "+rl:""),qty,n:total==null?0:total,unknownQty:total==null,
        from:name(d.donorId),helpers:(d.helperIds||[]).map(name),state,stateKey,
        tested:d.test==="PASSED"&&!broken(d),fault:!broken(d)&&d.condition==="PARTIAL",rec:rec&&state==="partial"?rec+(u?" / "+u:""):"",
        rigs:(d.allocations||[]).map(a=>{const r=g.rig(a.rigId);return r?r.name:""}).filter(Boolean)};
    });
    const rigs=g.campaignRigs(cid).map(r=>{const M=g.rigModel(r),req=M.required.length,paper=M.required.filter(s=>s.satisfied).length,here=M.required.filter(s=>s.satisfied&&(s.stage==="received"||s.stage==="tested")).length,tested=M.required.filter(s=>s.satisfied&&s.stage==="tested").length;
      return {name:r.name,status:r.status,statusLabel:g.RIG_STATUS_LABEL[r.status],req,paper,here,tested,missing:M.missing.map(s=>s.l)}});
    const needed=m.shortages.filter(s=>s.gap>0).map(s=>({l:s.l,n:s.gap,ram:s.ram,detail:s.detail}));
    const thanks=g.honour(cid).map(h=>({name:h.name,anon:h.anonymous,roles:h.roles.filter(r=>r!=="DONOR").map(r=>g.ROLE_LABEL[r]),credit:h.credit,parts:h.gave.filter(x=>x.status!=="DECLINED").length}));
    const cats=g.CATEGORIES.filter(([k])=>items.some(i=>i.cat===k)).map(([k,l])=>({k,l}));
    return {campaign:{name:c.name,goal:c.goalPrimary,stretch:c.goalStretch,links:(c.links||[]).filter(l=>/^https:\/\//.test(l.url||"")).map(l=>({label:l.label||l.url,url:l.url}))},
      updated:new Date().toISOString().slice(0,10),items,rigs,needed,thanks,cats,delivered:m.counts.delivered};
  }

  /* Runs inside the shared page. Everything it shows comes from the embedded data as text. */
  function pageScript(){
    const D=JSON.parse(document.getElementById("gw-data").textContent);
    const SR=__SR__;
    let lang="en";try{lang=localStorage.getItem("gw-share-lang")||(/^sr|^hr|^bs/.test(navigator.language||"")?"sr":"en")}catch(_){}
    const T=s=>lang==="sr"&&SR[s]?SR[s]:s;
    const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
    const catL=k=>{const c=D.cats.find(x=>x.k===k);return c?T(c.l):k};
    const ST={here:["Here","s-here"],partial:["Here","s-part"],coming:["On the way","s-coming"],possible:["Possible","s-poss"],faulty:["Faulty","s-bad"]};
    const S={q:"",state:"all",cat:"",sort:"cat",dir:1};
    try{Object.assign(S,JSON.parse(localStorage.getItem("gw-share-view")||"{}"),{q:""})}catch(_){}
    const save=()=>{try{localStorage.setItem("gw-share-view",JSON.stringify({state:S.state,cat:S.cat,sort:S.sort,dir:S.dir}));localStorage.setItem("gw-share-lang",lang)}catch(_){}};
    const catOrder=k=>D.cats.findIndex(c=>c.k===k);
    const KEYS={cat:i=>[catOrder(i.cat),i.name.toLowerCase()],name:i=>[i.name.toLowerCase()],qty:i=>[i.unknownQty?-1:i.n],from:i=>[i.from.toLowerCase(),catOrder(i.cat)],state:i=>[i.stateKey,catOrder(i.cat)],rig:i=>[i.rigs.length?i.rigs.join(","):"~",catOrder(i.cat)]};
    const cmp=(a,b)=>{for(let k=0;k<a.length;k++){if(a[k]<b[k])return -1;if(a[k]>b[k])return 1}return 0};
    const counts=st=>D.items.filter(i=>st==="all"||(st==="here"?i.state==="here"||i.state==="partial":i.state===st)).length;

    function head(){
      const goal=D.campaign.goal,done=D.delivered;
      document.getElementById("hd").innerHTML='<div class="wrap"><div class="top"><p class="kick">'+esc(T("Updated"))+" "+esc(new Date(D.updated+"T12:00:00").toLocaleDateString(lang==="sr"?"sr-Latn":undefined,{day:"numeric",month:"long",year:"numeric"}))+'</p><button type="button" id="lang" class="lang" aria-label="Language">'+(lang==="sr"?"English":"Srpski")+"</button></div>"
        +"<h1>"+esc(D.campaign.name)+"</h1><p class=\"goal\">"+esc(T("Goal"))+" <b>"+goal+"</b> "+esc(T("computers"))+" · "+esc(T("stretch"))+" <b>"+D.campaign.stretch+"</b>"+(done?" · "+esc(T("Delivered"))+" <b>"+done+"</b>":"")+"</p>"
        +'<div class="rigs">'+D.rigs.map(r=>{const w=v=>Math.round(v/Math.max(1,r.req)*100);return '<article class="rig'+(r.status==="DELIVERED"?" done":"")+'"><h3>'+esc(r.name)+'</h3><p class="rs">'+esc(T(r.statusLabel))+'</p><div class="bar" aria-hidden="true"><i class="b-t" style="width:'+w(r.tested)+'%"></i><i class="b-h" style="width:'+w(r.here-r.tested)+'%"></i><i class="b-p" style="width:'+w(r.paper-r.here)+'%"></i></div>'
          +'<dl><div><dt>'+esc(T("Planned on paper"))+"</dt><dd>"+r.paper+"/"+r.req+"</dd></div><div><dt>"+esc(T("Physically here"))+"</dt><dd>"+r.here+"/"+r.req+"</dd></div><div><dt>"+esc(T("Tested OK"))+"</dt><dd>"+r.tested+"/"+r.req+"</dd></div></dl>"
          +'<p class="miss">'+(r.missing.length?esc(T("Missing"))+": "+r.missing.map(x=>esc(T(x))).join(", "):esc(T("Complete on paper")))+"</p></article>"}).join("")+"</div>"
        +'<p class="key"><span class="k b-t"></span>'+esc(T("Tested OK"))+'<span class="k b-h"></span>'+esc(T("Physically here"))+'<span class="k b-p"></span>'+esc(T("On the way"))+"</p></div>";
      document.getElementById("lang").onclick=()=>{lang=lang==="sr"?"en":"sr";save();all()};
    }
    function need(){
      document.getElementById("need").innerHTML='<div class="wrap"><h2>'+esc(T("Still needed"))+"</h2>"+(D.needed.length?'<ul class="need">'+D.needed.map(n=>'<li><b>'+n.n+(n.ram?"<small>GB</small>":"")+"</b>"+esc(T(n.l)+(n.detail?" · "+n.detail:""))+"</li>").join("")+'</ul><p class="dim">'+esc(T("Anyone who can help with these, write in the group."))+"</p>":'<p class="dim">'+esc(T("Nothing missing right now."))+"</p>")+"</div>";
    }
    function controls(){
      const chip=(k,l)=>'<button type="button" class="chip'+(S.state===k?" on":"")+'" data-st="'+k+'" aria-pressed="'+(S.state===k)+'">'+esc(T(l))+" <span>"+counts(k)+"</span></button>";
      document.getElementById("ctl").innerHTML='<input type="search" id="q" placeholder="'+esc(T("Search"))+'" value="'+esc(S.q)+'" aria-label="'+esc(T("Search"))+'">'
        +'<div class="chips">'+chip("all","All")+chip("here","Here")+chip("coming","On the way")+chip("possible","Possible")+(counts("faulty")?chip("faulty","Faulty"):"")+"</div>"
        +'<select id="cat" aria-label="'+esc(T("Part"))+'"><option value="">'+esc(T("All parts"))+"</option>"+D.cats.map(c=>'<option value="'+esc(c.k)+'"'+(S.cat===c.k?" selected":"")+">"+esc(T(c.l))+" ("+D.items.filter(i=>i.cat===c.k).length+")</option>").join("")+"</select>"
        +'<select id="sort" aria-label="'+esc(T("Sort"))+'">'+[["cat","Part"],["name","Item"],["from","From"],["state","Status"],["rig","Computer"],["qty","Qty"]].map(([k,l])=>'<option value="'+k+'"'+(S.sort===k?" selected":"")+">"+esc(T("Sort"))+": "+esc(T(l))+"</option>").join("")+"</select>";
    }
    function table(){
      const q=S.q.trim().toLowerCase();
      const list=D.items.filter(i=>(S.state==="all"||(S.state==="here"?i.state==="here"||i.state==="partial":i.state===S.state))&&(!S.cat||i.cat===S.cat)&&(!q||(i.name+" "+i.from+" "+i.helpers.join(" ")+" "+catL(i.cat)+" "+i.rigs.join(" ")).toLowerCase().includes(q)));
      list.sort((a,b)=>cmp(KEYS[S.sort](a),KEYS[S.sort](b))*S.dir);
      const th=(k,l)=>'<th scope="col"><button type="button" data-sort="'+k+'" aria-sort="'+(S.sort===k?(S.dir>0?"ascending":"descending"):"none")+'">'+esc(T(l))+(S.sort===k?(S.dir>0?" ▲":" ▼"):"")+"</button></th>";
      document.getElementById("tbl").innerHTML='<p class="dim cnt">'+list.length+" / "+D.items.length+" "+esc(T("items"))+'</p><table class="stack"><thead><tr>'+th("cat","Part")+th("name","Item")+th("qty","Qty")+th("from","From")+th("state","Status")+th("rig","Computer")+"</tr></thead><tbody>"
        +(list.map(i=>{const st=ST[i.state];return "<tr><td>"+esc(catL(i.cat))+"</td><td><b>"+esc(i.name)+"</b>"+(i.fault?' <span class="flag">'+esc(T("works with a fault"))+"</span>":"")+"</td><td>"+esc(i.qty)+"</td><td>"+esc(i.from)+(i.helpers.length?' <span class="dim">'+esc(T("with"))+" "+esc(i.helpers.join(", "))+"</span>":"")+'</td><td><span class="pill '+st[1]+'">'+esc(T(st[0]))+"</span>"+(i.tested?' <span class="dim">✓ '+esc(T("tested"))+"</span>":"")+(i.rec?' <span class="dim">'+esc(i.rec)+" "+esc(T("here so far"))+"</span>":"")+"</td><td>"+(i.rigs.length?esc(i.rigs.join(", ")):'<span class="dim">—</span>')+"</td></tr>"}).join("")||'<tr><td colspan="6" class="dim">'+esc(T("Nothing matches."))+"</td></tr>")+"</tbody></table>";
    }
    function thanks(){
      document.getElementById("thx").innerHTML='<div class="wrap"><h2>'+esc(T("Thank you"))+' <span class="dim">'+D.thanks.length+" "+esc(T("people"))+'</span></h2><ul class="thx">'+D.thanks.map(h=>'<li'+(h.anon?' class="anon"':"")+"><b>"+esc(h.name)+"</b>"+(h.roles.length?'<span class="roles">'+h.roles.map(r=>esc(T(r))).join(" · ")+"</span>":"")+(h.credit?'<span class="dim">'+esc(h.credit)+"</span>":"")+(h.parts?'<span class="dim">'+h.parts+" "+esc(T("parts"))+"</span>":"")+"</li>").join("")+"</ul>"
        +(D.campaign.links.length?'<p class="links">'+D.campaign.links.map(l=>'<a href="'+esc(l.url)+'" target="_blank" rel="noopener noreferrer">'+esc(l.label)+"</a>").join("")+"</p>":"")+"</div>";
    }
    function all(){document.documentElement.lang=lang==="sr"?"sr-Latn":"en";document.getElementById("h-all").textContent=T("Everything gathered");head();need();controls();table();thanks()}
    document.addEventListener("click",e=>{const st=e.target.closest("[data-st]"),so=e.target.closest("[data-sort]");
      if(st){S.state=st.getAttribute("data-st");save();controls();table()}
      if(so){const k=so.getAttribute("data-sort");if(S.sort===k)S.dir=-S.dir;else{S.sort=k;S.dir=1}save();controls();table()}});
    document.addEventListener("input",e=>{if(e.target.id==="q"){S.q=e.target.value;table()}});
    document.addEventListener("change",e=>{if(e.target.id==="cat"){S.cat=e.target.value;save();table()}if(e.target.id==="sort"){S.sort=e.target.value;S.dir=1;save();table()}});
    all();
  }

  const CSS=`:root{color-scheme:dark;--bg:#100c16;--card:#181320;--card2:#1e1828;--line:rgba(255,255,255,.09);--ink:#f2eef6;--soft:#c9c1d4;--dim:#958ca3;--acc:#ff5d6c;--have:#3ecf7e;--here:#2f9e63;--pend:#f2c94c}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:20px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "IBM Plex Sans",system-ui,sans-serif;overflow-x:clip}
.wrap{max-width:1400px;margin:0 auto;padding:0 clamp(16px,3vw,40px)}
header{background:radial-gradient(120% 140% at 0 0,#2a1622 0,var(--bg) 60%);border-bottom:1px solid var(--line);padding:22px 0 26px}
.top{display:flex;justify-content:space-between;align-items:center;gap:12px}.kick{margin:0;color:var(--dim);font-size:14px}
.lang{background:transparent;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:8px 16px;font:inherit;font-size:14px;cursor:pointer;min-height:40px}
h1{font:700 clamp(34px,5vw,54px)/1.05 "Bricolage Grotesque",Oswald,"Arial Narrow",sans-serif;margin:10px 0 6px;letter-spacing:.01em}
h2{font:700 26px/1.1 "Bricolage Grotesque",Oswald,"Arial Narrow",sans-serif;margin:0 0 14px}h3{font:700 22px/1.1 "Bricolage Grotesque",Oswald,"Arial Narrow",sans-serif;margin:0}
.goal{margin:0 0 20px;color:var(--soft);font-size:17px}.goal b{color:var(--ink);font-size:20px}
.rigs{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.rig{background:linear-gradient(180deg,var(--card2),var(--card));border:1px solid var(--line);border-radius:14px;padding:16px 18px;display:grid;gap:8px}.rig.done{border-color:rgba(62,207,126,.5)}
.rs{margin:0;color:var(--soft);font-size:14px}
.bar{display:flex;height:10px;border-radius:99px;background:rgba(255,93,108,.25);overflow:hidden}.bar i{display:block;height:100%}
.b-t{background:var(--have)}.b-h{background:var(--here)}.b-p{background:var(--pend)}
dl{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin:0}dl div{display:grid}dt{color:var(--dim);font-size:13px}dd{margin:0;font-weight:600;font-variant-numeric:tabular-nums}
.miss{margin:0;color:var(--dim);font-size:13.5px}
.key{display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center;color:var(--dim);font-size:13px;margin:14px 0 0}.k{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
section{padding:28px 0}section+section{border-top:1px solid var(--line)}
.need{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:10px}
.need li{display:flex;align-items:baseline;gap:10px;padding:10px 16px;border-radius:12px;background:rgba(255,93,108,.08);border:1px solid rgba(255,93,108,.35)}
.need b{font:700 24px/1 "Bricolage Grotesque",Oswald,sans-serif;color:var(--acc)}.need small{font-size:13px}
.dim{color:var(--dim)}
#ctl{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:10px}
#ctl input,#ctl select{background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;font-size:16px;min-height:44px}
#ctl input{flex:1 1 220px}.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{background:transparent;color:var(--soft);border:1px solid var(--line);border-radius:999px;padding:8px 14px;font:inherit;font-size:15px;cursor:pointer;min-height:44px}.chip span{color:var(--dim);margin-left:4px}
.chip.on{color:var(--ink);border-color:rgba(255,93,108,.6);background:rgba(255,93,108,.12)}
button:focus-visible,input:focus-visible,select:focus-visible,a:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.cnt{margin:0 0 8px;font-size:14px}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden;font-size:15px}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
th button{all:unset;cursor:pointer;color:var(--dim);font-size:13px;font-weight:600;display:block;min-height:24px}th button:hover{color:var(--ink)}
tbody tr:hover{background:rgba(255,255,255,.025)}
.pill{display:inline-block;white-space:nowrap;padding:1px 10px;border-radius:999px;font-size:13px;font-weight:600;border:1px solid}
.s-here{color:#a6ecc4;border-color:rgba(62,207,126,.5)}.s-part{color:#cfe9b0;border-color:rgba(160,210,110,.45)}.s-coming{color:#f6dc8c;border-color:rgba(242,201,76,.5)}.s-poss{color:var(--soft);border-color:var(--line)}.s-bad{color:#ff9aa4;border-color:rgba(255,93,108,.5)}
.flag{font-size:12.5px;color:#f6dc8c}
.thx{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.thx li{display:grid;gap:2px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card)}.thx .anon b{color:var(--soft);font-style:italic}.roles{color:#f6b8be;font-size:13.5px}.thx .dim{font-size:13.5px}
.links{display:flex;flex-wrap:wrap;gap:14px;margin:18px 0 0}.links a{color:#ff9aa4}
footer{padding:18px 0 34px;color:var(--dim);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:600px){table{font-size:14px}.stack thead{display:none}.stack tr{display:grid;padding-block:10px;border-bottom:1px solid var(--line)}.stack td{display:flow-root;border:0;padding:3px 12px;padding-inline-start:calc(7em + 12px)}.stack td::before{content:attr(data-l);float:inline-start;width:6.5em;margin-inline-start:-7em;color:var(--dim);font-size:13px}.stack td:empty{display:none}#ctl select{flex:1 1 140px}}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}`;

  function html(snap){
    if(!snap)return "";
    const data=JSON.stringify(snap).replace(/</g,"\\u003c").replace(/>/g,"\\u003e").replace(/&/g,"\\u0026");
    const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
    const labelCells="new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;c.dataset.l=c.closest('table').rows[0].cells[i]?.textContent.replace(/[▲▼]/g,'').trim()||''}}).observe(document,{childList:true,subtree:true});";
    return '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
      +"<title>"+esc(snap.campaign.name)+"</title>"
      +'<meta name="claude:search" content="A charity drive tracker that lists donated computer parts, which computers they go into and what is still missing. Visitors search, filter and sort the list and see a thank-you wall. Dark page with progress bars per computer.">'
      +'<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700&family=IBM+Plex+Sans:wght@400;600&family=Oswald:wght@600&display=swap">'
      +"<style>"+CSS+"</style><script>"+labelCells+"</script></head><body>"
      +'<header id="hd"></header><section id="need"></section><section><div class="wrap"><h2 id="h-all">Everything gathered</h2><div id="ctl"></div><div id="tbl"></div></div></section><section id="thx"></section>'
      +'<footer><div class="wrap">GOODWILL</div></footer>'
      +'<script type="application/json" id="gw-data">'+data+"</script><script>{("+pageScript.toString().replace("__SR__",()=>JSON.stringify(SR_DICT))+")()}</script></body></html>";
  }

  /* The computer's own parts first, then peripherals. Each row says whether it is here, on its way or still missing. */
  const PERIPHERAL=new Set(["MONITOR","KEYBOARD","MOUSE","DISPLAY_CABLE","HEADPHONES","MOUSEPAD","GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"]);
  const PERIPHERAL_ORDER=["MONITOR","DISPLAY_CABLE","KEYBOARD","MOUSE","HEADPHONES","MOUSEPAD","GAMEPAD","WEBCAM","SPEAKERS","ACCESSORY"];
  function rigSheet(rigId){
    const g=G(),r=g.rig(rigId);if(!r)return null;const m=g.rigModel(r),c=g.campaign(r.campaignId);
    const computer=[],peripherals=[],count={missing:0,coming:0,here:0};
    m.slots.forEach(sl=>{
      if(sl.mode==="OFF")return;const extra=sl.mode!=="REQUIRED";if(extra&&!sl.items.length)return;
      const valid=sl.items.filter(x=>x.st.stage!=="blocked");
      const parts=valid.map(x=>{const lbl=g.label(x.d),rl=x.d.category==="RAM"?ramTag(lbl,g.ramLabel(x.d)):"";return {name:lbl+(rl?" "+rl:"")+(x.d.category==="RAM"?(x.a.qty>1&&x.a.qty!==x.d.ramSticks?" ("+x.a.qty+" sticks)":""):x.a.qty>1?" ×"+x.a.qty:""),from:g.donorName(g.donor(x.d.donorId))}});
      let state;
      if(!sl.satisfied){if(extra)return;state="missing"}else state=sl.stage==="pledged"?"coming":sl.stage==="tested"?"tested":"here";
      if(!extra)count[state==="tested"?"here":state]++;
      const row={k:sl.k,slot:sl.l,part:parts.map(p=>p.name).join(" + ")+(state==="missing"&&parts.length&&sl.note?" · "+sl.note:""),from:[...new Set(parts.map(p=>p.from))].join(", "),state,extra};
      (PERIPHERAL.has(sl.k)?peripherals:computer).push(row);
    });
    peripherals.sort((x,y)=>PERIPHERAL_ORDER.indexOf(x.k)-PERIPHERAL_ORDER.indexOf(y.k));
    const strict=list=>{const req=list.filter(r=>!r.extra),opt=list.filter(r=>r.extra);return {rows:req,extras:opt,need:req.length,here:req.filter(r=>r.state==="here"||r.state==="tested").length}};
    const req=m.required.length,paper=m.required.filter(x=>x.satisfied).length,here=m.required.filter(x=>x.satisfied&&(x.stage==="received"||x.stage==="tested")).length,tested=m.required.filter(x=>x.satisfied&&x.stage==="tested").length;
    return {id:r.id,campaign:c?c.name:"",name:r.name,status:g.RIG_STATUS_LABEL[r.status],req,paper,here,tested,count,sections:[["Computer",strict(computer)],["Peripherals",strict(peripherals)]].filter(x=>x[1].rows.length||x[1].extras.length),date:new Date().toLocaleDateString(undefined,{day:"numeric",month:"long",year:"numeric"})};
  }
  /* Pictures for the group chat. Every picture is 1080 px wide (phone friendly), drawn at 2x for sharp text, English or Serbian. */
  const PIC={"Missing":"Nedostaje","On the way":"Na putu","Here":"Stiglo","✓ Tested":"✓ Testirano","Needed":"Potrebno","Computer":"Računar","Peripherals":"Periferija","Optional extras":"Dodatna oprema",
    "of":"od","here":"stiglo","missing":"nedostaje","on the way":"na putu","Planned":"Planirano","Tested":"Testirano","Still missing":"Još nedostaje","Still needed":"Još nam treba","Everything is here":"Sve je stiglo",
    "Thank you":"Hvala","for your help with":"na pomoći za","Your contribution":"Tvoj doprinos","Helped bring":"Pomoć oko dostave","more":"još","goes into":"ide u",
    "A computer for a child who needs one.":"Računar za dete kome je potreban.","All computers":"Svi računari","computers":"računara","computer":"računar","delivered":"predato","goal":"cilj",
    "Used parts are perfectly fine.":"Polovni delovi su sasvim u redu.","Can you help? Write in the group.":"Možeš da pomogneš? Javi se u grupi.","Missing in":"Nedostaje u",
    "Every part for the planned computers is covered.":"Imamo sve delove za planirane računare.","Delivered":"Predato"};
  const tr=(lang,t)=>lang==="sr"?(PIC[t]||SR_DICT[t]||t):t;
  const C={bg:"#100c16",card:"#181320",ink:"#f2eef6",soft:"#c9c1d4",dim:"#958ca3",miss:"#ff5d6c",pend:"#f2c94c",have:"#3ecf7e",here:"#2f9e63"};
  const F1='"IBM Plex Sans",system-ui,sans-serif',F2='"Bricolage Grotesque",Oswald,"Arial Narrow",sans-serif',W=1080,PAD=56;
  const dateTxt=lang=>new Date().toLocaleDateString(lang==="sr"?"sr-Latn-RS":"en-GB",{day:"numeric",month:"long",year:"numeric"});
  /* Headings use the page's display face (Bricolage Grotesque, loaded by the GOODWILL page); Oswald stays as the fallback. */
  async function fontsReady(){try{if(document.fonts&&!document.getElementById("gw-font")){const l=document.createElement("link");l.id="gw-font";l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&display=swap";document.head.appendChild(l);await new Promise(r=>{l.onload=l.onerror=r;setTimeout(r,3000)})}
    if(document.fonts)await Promise.all(["700 64px \"Bricolage Grotesque\"","800 64px \"Bricolage Grotesque\"","600 64px Oswald","400 26px \"IBM Plex Sans\"","600 26px \"IBM Plex Sans\""].map(x=>document.fonts.load(x).catch(()=>null)))}catch(_){}}
  function kit(){
    const cv=document.createElement("canvas"),x=cv.getContext("2d");
    const wrap=(t,font,max,lines)=>{x.font=font;const words=String(t||"").split(" "),out=[];let cur="";for(const w of words){const n=cur?cur+" "+w:w;if(x.measureText(n).width>max&&cur){out.push(cur);cur=w}else cur=n}if(cur)out.push(cur);if(out.length>lines){out.length=lines;let l=out[lines-1];while(x.measureText(l+"…").width>max&&l.length)l=l.slice(0,-1);out[lines-1]=l+"…"}return out};
    const start=H=>{cv.width=W*2;cv.height=H*2;x.scale(2,2);x.textBaseline="alphabetic";x.fillStyle=C.bg;x.fillRect(0,0,W,H);const gr=x.createRadialGradient(0,0,0,0,0,W*0.9);gr.addColorStop(0,"rgba(120,30,60,0.35)");gr.addColorStop(1,"rgba(16,12,22,0)");x.fillStyle=gr;x.fillRect(0,0,W,Math.min(H,900))};
    const text=(t,X,Y,font,col)=>{x.font=font;x.fillStyle=col;x.fillText(t,X,Y);return x.measureText(t).width};
    const right=(t,X,Y,font,col)=>{x.font=font;x.fillStyle=col;x.fillText(t,X-x.measureText(t).width,Y)};
    const bar=(X,Y,w,h,d)=>{const seg=(v,col,from)=>{if(v<=0||!d.req)return;x.fillStyle=col;x.fillRect(X+from/d.req*w,Y,v/d.req*w,h)};x.fillStyle="rgba(255,93,108,0.30)";x.fillRect(X,Y,w,h);seg(d.tested,C.have,0);seg(d.here-d.tested,C.here,d.tested);seg(d.paper-d.here,C.pend,d.here)};
    const frame=(top,bottom)=>{x.strokeStyle="rgba(255,255,255,0.16)";x.lineWidth=2;x.strokeRect(PAD-1,top-1,W-PAD*2+2,bottom-top+2)};
    const secHead=(Y,title,note,good)=>{x.fillStyle="rgba(255,255,255,0.06)";x.fillRect(PAD,Y,W-PAD*2,62);text(title.toUpperCase(),PAD+22,Y+46,"700 38px "+F2,C.ink);if(note)right(note,W-PAD-22,Y+41,"600 25px "+F1,good?C.have:C.soft)};
    const blob=()=>new Promise(res=>cv.toBlob(b=>res(b),"image/png"));
    return {cv,x,wrap,start,text,right,bar,frame,secHead,blob};
  }
  /* The drawn computer from the GOODWILL page, painted onto the canvas. Returns the drawn height, or 0 if unavailable. */
  async function drawPc(x,rigId,X,Y,w){
    try{const art=root.PN_GOODWILL_ART;const svg=art&&art.pcSvg(rigId);if(!svg)return 0;
      const img=new Image(),src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg.replace("<svg ",'<svg width="'+Math.round(w*2)+'" height="'+Math.round(w*2*122/200)+'" '));
      await new Promise(res=>{img.onload=res;img.onerror=res;img.src=src});if(!img.naturalWidth)return 0;
      const h=w*122/200;x.drawImage(img,X,Y,w,h);return h}catch(_){return 0}
  }
  const slotName=(lang,l)=>tr(lang,l);
  const partName=(lang,p)=>p&&SR_DICT[p]?tr(lang,p):p;

  /* One rig: Computer and Peripherals in separate frames, required parts first, optional extras under their own label. */
  async function rigImage(rigId,lang){
    const d=rigSheet(rigId);if(!d)return null;lang=lang==="sr"?"sr":"en";const T=t=>tr(lang,t);
    await fontsReady();const k=kit(),{x,wrap,text,right}=k;
    const TAG={missing:[T("Missing"),C.miss],coming:[T("On the way"),C.pend],here:[T("Here"),C.have],tested:[T("✓ Tested"),C.have]};
    const SLOTW=230,TAGW=170,TEXTW=W-PAD*2-SLOTW-TAGW-56;
    const ART=root.PN_GOODWILL_ART?360:0;const rows=[];let y=PAD+40+78+18+60+30+44+ART;
    const addRow=it=>{const main=it.part?wrap(partName(lang,it.part),"600 27px "+F1,TEXTW,2):[it.state==="missing"?T("Needed"):"—"],sub=it.from?wrap(it.from,"400 22px "+F1,TEXTW,1):[];const h=Math.max(60,main.length*36+sub.length*30+22);rows.push({type:"r",y,h,it,main,sub});y+=h};
    d.sections.forEach(([title,sec],i)=>{if(i)y+=22;const top=y;rows.push({type:"h",y,t:title,sec});y+=78;
      sec.rows.forEach(addRow);if(sec.extras.length){rows.push({type:"s",y});y+=46;sec.extras.forEach(addRow)}
      y+=14;rows.push({type:"box",top,bottom:y});y+=26});
    const H=y+64;k.start(H);
    let yy=PAD+26;text(d.campaign,PAD,yy,"400 24px "+F1,C.dim);
    yy+=78;text(d.name,PAD,yy,"700 72px "+F2,C.ink);right(T(d.status),W-PAD,yy-8,"400 26px "+F1,C.soft);
    yy+=30;k.bar(PAD,yy,W-PAD*2,16,d);
    yy+=58;let cx=PAD;
    [["Planned",d.paper+"/"+d.req],["Here",d.here+"/"+d.req],["Tested",d.tested+"/"+d.req]].forEach(([l,v])=>{cx+=text(T(l),cx,yy,"400 26px "+F1,C.dim)+12;cx+=text(v,cx,yy,"600 26px "+F1,C.ink)+44});
    yy+=44;cx=PAD;[["missing","missing"],["coming","on the way"],["here","here"]].forEach(([kk,l])=>{const col=TAG[kk][1];x.fillStyle=col;x.beginPath();x.arc(cx+8,yy-8,8,0,Math.PI*2);x.fill();cx+=24+text(d.count[kk]+" "+T(l),cx+24,yy,"600 24px "+F1,col)+36});
    if(ART){x.fillStyle="rgba(255,255,255,0.03)";x.fillRect(PAD,yy+26,W-PAD*2,ART-28);await drawPc(x,rigId,(W-500)/2,yy+40,500)}
    rows.filter(r=>r.type==="box").forEach(r=>k.frame(r.top,r.bottom));
    rows.forEach(r=>{
      if(r.type==="box")return;
      if(r.type==="h"){const done=r.sec.need&&r.sec.here===r.sec.need;k.secHead(r.y,T(r.t),r.sec.need?r.sec.here+" "+T("of")+" "+r.sec.need+" "+T("here"):"",done);return}
      if(r.type==="s"){const w=text(T("Optional extras").toUpperCase(),PAD+4,r.y+30,"600 21px "+F1,C.dim);x.fillStyle="rgba(255,255,255,0.10)";x.fillRect(PAD+w+20,r.y+22,W-PAD*2-w-20,2);return}
      const tag=TAG[r.it.state];
      x.fillStyle=C.card;x.fillRect(PAD,r.y,W-PAD*2,r.h-8);x.fillStyle=tag[1];x.fillRect(PAD,r.y,6,r.h-8);
      wrap(slotName(lang,r.it.slot),"600 25px "+F1,SLOTW-10,2).forEach((l,i)=>text(l,PAD+26,r.y+39+i*30,"600 25px "+F1,C.soft));
      let ty=r.y+39;r.main.forEach(l=>{text(l,PAD+SLOTW+30,ty,"600 27px "+F1,r.it.state==="missing"&&!r.it.part?C.miss:C.ink);ty+=36});
      r.sub.forEach(l=>{text(l,PAD+SLOTW+30,ty-4,"400 22px "+F1,C.dim);ty+=30});
      right(tag[0],W-PAD-24,r.y+39,"600 23px "+F1,tag[1]);
    });
    text(dateTxt(lang)+" · GOODWILL",PAD,H-30,"400 22px "+F1,C.dim);
    return k.blob();
  }

  /* Every rig of a campaign on one picture: progress and what each one still misses. */
  async function campaignImage(cid,lang){
    const g=G(),c=g.campaign(cid);if(!c)return null;lang=lang==="sr"?"sr":"en";const T=t=>tr(lang,t);
    const list=g.campaignRigs(cid).map(r=>rigSheet(r.id)).filter(Boolean),m=g.campaignModel(cid);
    await fontsReady();const k=kit(),{x,wrap,text,right}=k;
    const blocks=list.map(d=>{const delivered=d.status===g.RIG_STATUS_LABEL.DELIVERED,miss=[].concat(...d.sections.map(([,sec])=>sec.rows.filter(r=>r.state==="missing").map(r=>slotName(lang,r.slot))));
      const AW=root.PN_GOODWILL_ART?230:0;const lines=delivered?[]:miss.length?wrap(T("Still missing")+": "+miss.join(", "),"600 24px "+F1,W-PAD*2-48-AW,3):[T("Everything is here")];return {d,delivered,miss,lines,AW,h:Math.max(24+46+22+14+44+lines.length*32+20,AW?AW*122/200+40:0)}});
    let y=PAD+26+74+46+20;const top=y;blocks.forEach(b=>{b.y=y;y+=b.h+16});
    const H=y+70;k.start(H);
    let yy=PAD+26;text(T("All computers"),PAD,yy,"400 24px "+F1,C.dim);
    yy+=74;const tw=wrap(c.name,"700 64px "+F2,W-PAD*2,1)[0];text(tw,PAD,yy,"700 64px "+F2,C.ink);
    yy+=46;let cx=PAD;[[String(list.length),T(list.length===1?"computer":"computers")],[String(m.counts.delivered),T("delivered")]].concat(c.goalPrimary?[[String(c.goalPrimary),T("goal")]]:[]).forEach(([v,l])=>{cx+=text(v,cx,yy,"600 26px "+F1,C.ink)+8;cx+=text(l,cx,yy,"400 26px "+F1,C.dim)+36});
    for(const b of blocks){const d=b.d,Y=b.y;x.fillStyle=C.card;x.fillRect(PAD,Y,W-PAD*2,b.h);
      text(d.name,PAD+24,Y+24+38,"700 40px "+F2,C.ink);right(T(d.status),W-PAD-24-b.AW,Y+24+34,"400 24px "+F1,b.delivered?C.have:C.soft);
      k.bar(PAD+24,Y+24+46+22-8,W-PAD*2-48-b.AW,14,d);if(b.AW&&d.id)await drawPc(x,d.id,W-PAD-b.AW-8,Y+20,b.AW-10);
      let sy=Y+24+46+22+14+30,sx=PAD+24;
      [["Here",d.here+"/"+d.req],["Tested",d.tested+"/"+d.req]].forEach(([l,v])=>{sx+=text(T(l),sx,sy,"400 23px "+F1,C.dim)+10;sx+=text(v,sx,sy,"600 23px "+F1,C.ink)+30});
      if(!b.delivered)[["coming","on the way",C.pend],["missing","missing",C.miss]].forEach(([kk,l,col])=>{if(!d.count[kk])return;x.fillStyle=col;x.beginPath();x.arc(sx+7,sy-7,7,0,Math.PI*2);x.fill();sx+=20+text(d.count[kk]+" "+T(l),sx+20,sy,"600 23px "+F1,col)+28});
      b.lines.forEach((l,i)=>text(l,PAD+24,sy+40+i*32,"600 24px "+F1,b.miss.length?C.miss:C.have));
    }
    void top;text(dateTxt(lang)+" · GOODWILL",PAD,H-30,"400 22px "+F1,C.dim);
    return k.blob();
  }

  /* What the whole campaign still needs from donors, Computer and Peripherals kept apart. */
  async function needsImage(cid,lang){
    const g=G(),c=g.campaign(cid);if(!c)return null;lang=lang==="sr"?"sr":"en";const T=t=>tr(lang,t);
    const gaps=g.campaignModel(cid).shortages.filter(s=>s.gap>0),order=k=>g.SLOTS?g.SLOTS.findIndex(s=>s.k===k):0;
    const secs=[["Computer",gaps.filter(s=>!PERIPHERAL.has(s.k))],["Peripherals",gaps.filter(s=>PERIPHERAL.has(s.k)).sort((a,b)=>PERIPHERAL_ORDER.indexOf(a.k)-PERIPHERAL_ORDER.indexOf(b.k))]].filter(x=>x[1].length);
    secs.forEach(([,l])=>{if(l[0]&&!PERIPHERAL.has(l[0].k))l.sort((a,b)=>order(a.k)-order(b.k))});
    await fontsReady();const k=kit(),{x,wrap,text,right}=k;
    const SLOTW=300,TEXTW=W-PAD*2-SLOTW-200;
    const rows=[];let y=PAD+26+80+52+30;
    if(!secs.length){rows.push({type:"ok",y});y+=90}
    secs.forEach(([title,list],i)=>{if(i)y+=22;const top=y;rows.push({type:"h",y,t:title});y+=78;
      list.forEach(s=>{const sub=s.rigs&&s.rigs.length?wrap((s.detail?s.detail+" · ":"")+T("Missing in")+": "+s.rigs.join(", "),"400 22px "+F1,TEXTW,2):[];const h=Math.max(66,40+sub.length*28+14);rows.push({type:"r",y,h,s,sub});y+=h});
      y+=14;rows.push({type:"box",top,bottom:y});y+=26});
    const H=y+110;k.start(H);
    let yy=PAD+26;text(c.name,PAD,yy,"400 24px "+F1,C.dim);
    yy+=80;text(T("Still needed"),PAD,yy,"700 76px "+F2,C.ink);
    yy+=52;text(T("Used parts are perfectly fine."),PAD,yy,"400 26px "+F1,C.soft);
    rows.filter(r=>r.type==="box").forEach(r=>k.frame(r.top,r.bottom));
    rows.forEach(r=>{
      if(r.type==="box")return;
      if(r.type==="ok"){wrap(T("Every part for the planned computers is covered."),"600 32px "+F1,W-PAD*2,2).forEach((l,i)=>text(l,PAD,r.y+40+i*40,"600 32px "+F1,C.have));return}
      if(r.type==="h"){k.secHead(r.y,T(r.t),"",false);return}
      const s=r.s;x.fillStyle=C.card;x.fillRect(PAD,r.y,W-PAD*2,r.h-8);x.fillStyle=C.miss;x.fillRect(PAD,r.y,6,r.h-8);
      text(slotName(lang,s.l),PAD+26,r.y+41,"600 28px "+F1,C.ink);
      r.sub.forEach((l,i)=>text(l,PAD+SLOTW+30,r.y+38+i*28,"400 22px "+F1,C.dim));
      right(s.ram?s.gap+" GB":"× "+s.gap,W-PAD-24,r.y+43,"700 34px "+F2,C.miss);
    });
    text(T("Can you help? Write in the group."),PAD,H-74,"600 28px "+F1,C.ink);
    text(dateTxt(lang)+" · GOODWILL",PAD,H-30,"400 22px "+F1,C.dim);
    return k.blob();
  }

  /* A thank-you card for one person: what they gave, where it went, how else they helped. */
  async function donorCard(donorId,cid,lang){
    const g=G(),c=g.campaign(cid);lang=lang==="sr"?"sr":"en";const T=t=>tr(lang,t);
    const h=g.honour(cid).find(p=>p.donor.id===donorId);if(!h)return null;
    const byId=new Map(g.campaignDonations(cid).map(d=>[d.id,d]));
    const gave=h.gave.filter(p=>p.status!=="POTENTIAL"&&p.status!=="DEFERRED").map(p=>{const d=byId.get(p.id),rt=p.category==="RAM"?ramTag(p.label,p.ram):"";
      const rigs=d?[...new Set((d.allocations||[]).map(a=>{const r=g.rig(a.rigId);return r?r.name:""}).filter(Boolean))]:[];
      return {name:partName(lang,p.label)+(rt?" "+rt:"")+(p.qty>1&&p.category!=="RAM"?" ×"+p.qty:""),rigs}});
    const roles=h.roles.filter(r=>r!=="DONOR").map(r=>T(g.ROLE_LABEL[r]));
    await fontsReady();const k=kit(),{x,wrap,text,right}=k;
    const MAX=8,shown=gave.slice(0,gave.length>MAX+1?MAX:MAX+1),more=gave.length-shown.length;
    const nameL=wrap(h.name,"700 60px "+F2,W-PAD*2,2),helped=h.helped.length?wrap(T("Helped bring")+": "+h.helped.map(p=>partName(lang,p.label)).join(", "),"400 24px "+F1,W-PAD*2,3):[];
    let y=PAD+246+14+nameL.length*70+44+(roles.length?44:0)+34;const listTop=y;
    if(shown.length)y+=60+shown.length*58+(more?40:0)+20;
    y+=helped.length*34+(helped.length?20:0);
    const H=Math.max(y+150,760);k.start(H);
    const rigIds=[...new Set([].concat(...h.gave.map(p=>{const d=byId.get(p.id);return d?(d.allocations||[]).map(a=>a.rigId):[]})))],pick=rigIds.map(id=>g.rig(id)).filter(Boolean).sort((a,b)=>(b.status==="DELIVERED")-(a.status==="DELIVERED"))[0];
    if(pick)await drawPc(x,pick.id,W-PAD-330,PAD+10,330);
    x.save();x.translate(PAD,PAD);x.scale(5,5);x.fillStyle=C.miss;x.fill(new Path2D("M12 20.3 4.6 13.2a4.7 4.7 0 0 1 0-6.7 4.6 4.6 0 0 1 6.6 0l.8.8.8-.8a4.6 4.6 0 0 1 6.6 0 4.7 4.7 0 0 1 0 6.7L12 20.3Z"));x.restore();
    let yy=PAD+150+96;text(T("Thank you").toUpperCase(),PAD,yy,"700 104px "+F2,C.ink);
    yy+=14;nameL.forEach(l=>{yy+=70;text(l,PAD,yy,"700 60px "+F2,C.miss)});
    yy+=44;text(T("for your help with")+" "+(c?c.name:""),PAD,yy,"400 28px "+F1,C.soft);
    if(roles.length){yy+=44;text(roles.join(" · "),PAD,yy,"600 24px "+F1,C.pend)}
    y=listTop;
    if(shown.length){text(T("Your contribution").toUpperCase(),PAD,y+40,"600 22px "+F1,C.dim);y+=60;
      shown.forEach(p=>{x.fillStyle=C.card;x.fillRect(PAD,y,W-PAD*2,50);x.fillStyle=C.have;x.fillRect(PAD,y,6,50);
        const rt=p.rigs.length?T("goes into")+" "+p.rigs.join(", "):"";x.font="400 22px "+F1;const rw=rt?x.measureText(rt).width+30:0;
        text(wrap(p.name,"600 26px "+F1,W-PAD*2-48-rw,1)[0],PAD+26,y+34,"600 26px "+F1,C.ink);if(rt)right(rt,W-PAD-22,y+33,"400 22px "+F1,C.dim);y+=58});
      if(more){text("+"+more+" "+T("more"),PAD+4,y+28,"600 22px "+F1,C.dim);y+=40}y+=20}
    helped.forEach(l=>{y+=34;text(l,PAD,y,"400 24px "+F1,C.soft)});
    text(T("A computer for a child who needs one."),PAD,H-74,"600 28px "+F1,C.ink);
    text(dateTxt(lang)+" · GOODWILL",PAD,H-30,"400 22px "+F1,C.dim);
    return k.blob();
  }
  const slug=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"dj").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  function picName(label,lang){return "goodwill-"+slug(label)+(lang==="sr"?"-sr":"")+"-"+new Date().toISOString().slice(0,10)+".png"}
  function imageName(rigId,lang){const r=G().rig(rigId);return picName(r?r.name:"rig",lang)}

  function fileName(snap){return "goodwill-"+String(snap.campaign.name).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"-"+snap.updated+".html"}

  root.PN_GOODWILL_SHARE=Object.freeze({snapshot,html,fileName,rigSheet,rigImage,campaignImage,needsImage,donorCard,imageName,picName});
})();

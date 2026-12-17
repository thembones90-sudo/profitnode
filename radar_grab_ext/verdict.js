// RADAR's verdict in the corner of the KP page. It links back to RADAR without changing the KP page.
function showVerdict(say,adId) {
  document.getElementById('pn-radar-verdict')?.remove();
  const host=document.createElement('div');host.id='pn-radar-verdict';
  host.style.cssText='all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647';
  const root=host.attachShadow({mode:'open'}), make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=String(text||'').slice(0,300);return n;};
  const style=document.createElement('style');
  style.textContent='.box{position:relative;box-sizing:border-box;width:min(420px,calc(100vw - 24px));max-height:calc(100vh - 32px);overflow:auto;padding:15px 40px 16px 17px;border:1px solid rgba(255,255,255,.14);border-left:4px solid var(--c);border-radius:10px;background:#181320;color:#f4f0f8;font:400 13px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35);cursor:pointer}.box:hover{border-color:var(--c)}.box:focus-visible{outline:2px solid var(--c);outline-offset:3px}.tag{font-size:11px;letter-spacing:.09em;color:#a69bb1}.head{margin-top:3px;font-size:18px;font-weight:700;color:var(--c)}.part{margin-top:4px;font-weight:600;color:#f4f0f8}.local{margin-top:10px;padding:8px 10px;border:1px solid rgba(62,207,126,.55);border-radius:6px;background:rgba(62,207,126,.10);color:#7fe0a8;font-size:14px;font-weight:700}.cost{margin-top:11px;padding-top:10px;border-top:1px solid rgba(255,255,255,.12)}.reference,.math{margin-top:5px}.math{font-weight:600;color:#ded7e7}.evidence{margin-top:11px;padding-top:9px;border-top:1px solid rgba(255,255,255,.12);color:#c9c0d1}.signals{margin-top:5px;color:#ddd1e8;font-style:italic}.caveat{margin-top:5px;color:#e9c778}.todo{margin-top:11px;color:#f4f0f8;white-space:pre-line}.part:empty,.local:empty,.cost:empty,.reference:empty,.math:empty,.evidence:empty,.signals:empty,.caveat:empty,.todo:empty{display:none}button{position:absolute;top:8px;right:8px;width:28px;height:28px;border:0;border-radius:6px;background:none;color:#a69bb1;font:400 18px/1 system-ui,sans-serif;cursor:pointer}button:hover{background:rgba(255,255,255,.08);color:#fff}';
  const box=make('div','box','');box.setAttribute('role','link');box.setAttribute('aria-label','Open RADAR');box.setAttribute('title','Open RADAR');box.tabIndex=0;
  const open=()=>chrome.runtime.sendMessage({type:'OPEN_RADAR',adId:/^\d{6,12}$/.test(String(adId||''))?String(adId):null}).catch(()=>{});
  box.addEventListener('click',open);
  box.addEventListener('keydown',e=>{if(e.target===box&&(e.key==='Enter'||e.key===' ')){e.preventDefault();open();}});
  box.style.setProperty('--c',say.grade==='GOD'?'#ffe814':({MESSAGE:'#3ecf7e',CHECK:'#f2c94c',OFFER:'#88bff0'})[say.tone]||'#b4abc0');
  const close=make('button','','×');close.setAttribute('aria-label','Close');close.addEventListener('click',e=>{e.stopPropagation();host.remove();});
  box.append(make('div','tag',say.cost||say.evidence?'RADAR · PRICE':'RADAR'),make('div','head',say.head),make('div','part',say.part),make('div','local',say.local),make('div','cost',say.cost),make('div','reference',say.reference),make('div','math',say.math),make('div','evidence',say.evidence),make('div','signals',say.signals),make('div','caveat',say.caveat),make('div','todo',say.todo),close);
  root.append(style,box);document.documentElement.append(host);
}

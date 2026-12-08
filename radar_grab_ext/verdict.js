// RADAR's verdict in the corner of the KP page. Text only, in its own shadow root, and it changes nothing on the page.
function showVerdict(say) {
  document.getElementById('pn-radar-verdict')?.remove();
  const host=document.createElement('div');host.id='pn-radar-verdict';
  host.style.cssText='all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647';
  const root=host.attachShadow({mode:'open'}), make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=String(text||'').slice(0,300);return n;};
  const style=document.createElement('style');
  style.textContent='.box{position:relative;box-sizing:border-box;width:340px;padding:14px 40px 14px 16px;border:1px solid rgba(255,255,255,.14);border-left:4px solid var(--c);border-radius:10px;background:#181320;color:#f4f0f8;font:400 14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)}.tag{font-size:12px;color:#9b92a6}.head{margin-top:2px;font-size:17px;font-weight:600;color:var(--c)}.todo{margin-top:4px;white-space:pre-line}.part{margin-top:6px;font-size:13px;color:#9b92a6}.part:empty{display:none}button{position:absolute;top:8px;right:8px;width:28px;height:28px;border:0;border-radius:6px;background:none;color:#9b92a6;font:400 18px/1 system-ui,sans-serif;cursor:pointer}button:hover{background:rgba(255,255,255,.08);color:#fff}';
  const box=make('div','box','');box.setAttribute('role','status');
  box.style.setProperty('--c',({MESSAGE:'#3ecf7e',CHECK:'#f2c94c',OFFER:'#88bff0'})[say.tone]||'#b4abc0');
  const close=make('button','','×');close.setAttribute('aria-label','Close');close.addEventListener('click',()=>host.remove());
  box.append(make('div','tag','RADAR'),make('div','head',say.head),make('div','todo',say.todo),make('div','part',say.part),close);
  root.append(style,box);document.documentElement.append(host);
}

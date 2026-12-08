// Runs on a KP ad the owner opened. Reads the page already on screen and makes no requests.
function readAd(doc, href) {
  const url=new URL(href), adId=(url.pathname.match(/\/oglas\/(\d+)(?:\/|$)/)||[])[1];
  if(!adId)return null;
  const sections=[...doc.querySelectorAll('[class*="_sectionTitle"]')].filter(n=>n.textContent.trim()==='Opis oglasa');
  const content=sections.length===1?sections[0].nextElementSibling:null;
  const title=doc.querySelector('h1[class*="_name"]')?.textContent.trim();
  const priceRaw=doc.querySelector('h2[class*="_price"] > span')?.textContent.trim();
  const kpCondition=doc.querySelector('[class*="_conditionAndAvailableAdHolder"] > div')?.textContent.trim();
  if(!content||!String(content.className).includes('_sectionContent')||!title||!priceRaw||!kpCondition)return null;
  if(content.querySelector('[class*="readMore"],[class*="showMore"]'))return null;
  const copy=content.cloneNode(true);
  copy.querySelectorAll('script,style,svg,[class*=_regNumberHolder]').forEach(n=>n.remove());
  copy.querySelectorAll('br').forEach(n=>n.replaceWith('\n'));
  copy.querySelectorAll('p,div,li').forEach(n=>n.append('\n'));
  const description=copy.textContent.trim();
  if(!description||description.length>50000)return null;
  return {v:1,status:'OK',adId,url:url.origin+url.pathname,scannedAt:new Date().toISOString(),title,priceRaw,kpCondition,description,descriptionComplete:true};
}
// RADAR's verdict in the corner of the ad. Text only, in its own shadow root, and it changes nothing on the page.
function showVerdict(say) {
  document.getElementById('pn-radar-verdict')?.remove();
  const host=document.createElement('div');host.id='pn-radar-verdict';
  host.style.cssText='all:initial;position:fixed;right:20px;bottom:20px;z-index:2147483647';
  const root=host.attachShadow({mode:'open'}), make=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;n.textContent=String(text||'').slice(0,300);return n;};
  const style=document.createElement('style');
  style.textContent='.box{position:relative;box-sizing:border-box;width:340px;padding:14px 40px 14px 16px;border:1px solid rgba(255,255,255,.14);border-left:4px solid var(--c);border-radius:10px;background:#181320;color:#f4f0f8;font:400 14px/1.45 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)}.tag{font-size:12px;color:#9b92a6}.head{margin-top:2px;font-size:17px;font-weight:600;color:var(--c)}.todo{margin-top:4px}.part{margin-top:6px;font-size:13px;color:#9b92a6}.part:empty{display:none}button{position:absolute;top:8px;right:8px;width:28px;height:28px;border:0;border-radius:6px;background:none;color:#9b92a6;font:400 18px/1 system-ui,sans-serif;cursor:pointer}button:hover{background:rgba(255,255,255,.08);color:#fff}';
  const box=make('div','box','');box.setAttribute('role','status');
  box.style.setProperty('--c',({MESSAGE:'#3ecf7e',CHECK:'#f2c94c',OFFER:'#88bff0'})[say.tone]||'#b4abc0');
  const close=make('button','','×');close.setAttribute('aria-label','Close');close.addEventListener('click',()=>host.remove());
  box.append(make('div','tag','RADAR'),make('div','head',say.head),make('div','todo',say.todo),make('div','part',say.part),close);
  root.append(style,box);document.documentElement.append(host);
}
(async()=>{
  for(let i=0;i<10;i++){
    const rec=readAd(document,location.href);
    if(rec){const say=await chrome.runtime.sendMessage({type:'AD_READ',rec}).catch(()=>null);if(say)showVerdict(say);return;}
    await new Promise(r=>setTimeout(r,600));
  }
})();

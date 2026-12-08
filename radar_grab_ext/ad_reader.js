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
(async()=>{
  for(let i=0;i<10;i++){
    const rec=readAd(document,location.href);
    if(rec){const say=await chrome.runtime.sendMessage({type:'AD_READ',rec}).catch(()=>null);if(say)showVerdict(say);return;}
    await new Promise(r=>setTimeout(r,600));
  }
})();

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
// KP opens ads without reloading the page, from its lists and from one ad to the next. The reader therefore runs on every KP
// page and follows the address: each new ad is read once its own text is on screen, never the text of the ad before it.
if(!globalThis.__pnRadarReader){
  globalThis.__pnRadarReader=true;
  const idOf=href=>(String(href).match(/\/oglas\/(\d+)(?:[/?#]|$)/)||[])[1]||null;
  const sig=rec=>rec?rec.title+'|'+rec.priceRaw+'|'+rec.description:'';
  let href='',shownFor=null;
  const read=async(target,before)=>{
    let last='';
    for(let i=0;i<30;i++){
      await new Promise(r=>setTimeout(r,i?500:300));
      if(location.href!==target)return;
      const rec=readAd(document,target),now=sig(rec);
      /* the same text twice in a row, and not what was on screen before the address changed (a repost may look the same: wait 5 s) */
      if(rec&&now===last&&(now!==before||i>=10)){
        const say=await chrome.runtime.sendMessage({type:'AD_READ',rec}).catch(()=>null);
        if(say&&location.href===target){showVerdict(say,rec.adId);shownFor=rec.adId;}
        return;
      }
      last=now;
    }
  };
  const watch=()=>{
    if(location.href===href)return;
    const before=href?sig(readAd(document,'https://www.kupujemprodajem.com/x/oglas/1')):null;   /* a fresh page has nothing old on it */
    href=location.href;
    const id=idOf(href);
    if(shownFor&&shownFor!==id){document.getElementById('pn-radar-verdict')?.remove();shownFor=null;}
    if(id)read(href,before);
  };
  watch();setInterval(watch,400);
}

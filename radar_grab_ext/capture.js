// Executed only on a user-selected KP results tab.
async function captureKP(options) {
  const depth = Number.isInteger(options.depth) && options.depth>=1 && options.depth<=10 ? options.depth : 3;
  const origin = 'https://www.kupujemprodajem.com', source = location.href;
  const isKP = u => { try { return new URL(u).origin === origin; } catch (_) { return false; } };
  if (!isKP(source) || /\/oglas\/\d+/.test(source)) throw Error('Open a KP results page.');
  const idOf = a => { try { const u = new URL(a.getAttribute('href'), source); return isKP(u.href) ? (u.pathname.match(/\/oglas\/(\d+)(?:\/|$)/)||[])[1] : null; } catch (_) { return null; } };
  // Everything on the card up to its price: title, place, preview text. Views and age come after it and change on their own.
  function signature(el) {
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), parts=[];
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      const text=n.textContent.replace(/\s+/g,' ').trim(); if(!text)continue;
      parts.push(text);
      if(parts.length>1&&/^\d[\d.,\s]*(?:€|eur|din|rsd)\.?$/i.test(text))return parts.join('|').slice(0,1000);
    }
    return '';
  }
  function cards(doc, url) {
    const seen = new Set(), result = [];
    for (const a of doc.querySelectorAll('a[href*="/oglas/"]')) {
      const id = idOf(a); if (!id || seen.has(id)) continue;
      seen.add(id);
      let el = a;
      while (el.parentElement && el.parentElement !== doc.body) {
        const parent = el.parentElement;
        const ids = new Set([...parent.querySelectorAll('a[href*="/oglas/"]')].map(idOf).filter(Boolean));
        if (ids.size !== 1 || !ids.has(id)) break;
        // Do not absorb pagination, search filters or site-wide navigation.
        if (parent.querySelector('nav,header,footer,[aria-label="Sledeća"],[aria-label="Prethodna"]')) break;
        el = parent;
      }
      const clone = el.cloneNode(true);
      clone.querySelectorAll('img,svg,picture,script,style,noscript,video,iframe,object,embed,link,meta,form,button,input,select,textarea,template').forEach(n => n.remove());
      for (const n of [clone,...clone.querySelectorAll('*')]) {
        let href = '';
        if (n.tagName === 'A' && idOf(n) === id) href = new URL(n.getAttribute('href'),url).href.split(/[?#]/)[0];
        for (const attr of [...n.attributes]) n.removeAttribute(attr.name);
        if (href) n.setAttribute('href',href);
      }
      // Preserve block structure because RADAR extracts price/location/age by lines.
      result.push({id,sig:signature(clone),html:clone.outerHTML,url:new URL(a.getAttribute("href"),url).href.split(/[?#]/)[0]});
    }
    return result;
  }
  const delay = ms => new Promise(r=>setTimeout(r,ms));
  async function fetchPage(url) {
    let last;
    for(let attempt=0;attempt<2;attempt++) {
      const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),10000);
      try {
        const r=await fetch(url,{credentials:'same-origin',signal:ctl.signal});
        if(!r.ok || !isKP(r.url||url)) throw Error('KP returned HTTP '+r.status);
        return new DOMParser().parseFromString(await r.text(),'text/html');
      } catch(e){last=e; if(!attempt) await delay(500);}
      finally {clearTimeout(timer);}
    }
    throw last;
  }
  let url=new URL(source);

  let doc, all=new Map(), visited=new Set(), signatures=new Set(), pages=0, warning='';
  for(let i=0;i<depth;i++) {
    if(visited.has(url.href)){warning='Pagination repeated.';break;}
    visited.add(url.href);
    try {
      doc = i===0 ? document : await fetchPage(url.href);
      const found=cards(doc,url.href);
      if(!found.length){if(i===0) throw Error('No KP advertisements recognized.');warning='Next page contained no ads.';break;}
      const sig=found.map(a=>a.id).join(',');
      if(signatures.has(sig)){warning='KP returned a repeated page.';break;}
      signatures.add(sig);pages++;
      for(const a of found) if(!all.has(a.id)) all.set(a.id,a);
      if(i+1>=depth)break;
      // KP's fetched HTML can repeat page-one pagination even when the cards are from page two.
      // Use explicit numeric page links and the last advertised page, never a stale Next arrow.
      const key=u=>{const x=new URL(u);x.searchParams.delete('page');x.searchParams.sort();return x.href;};
      const current=Number(url.searchParams.get('page')||1), wanted=current+1;
      const links=[...doc.querySelectorAll('a[href]')].map(a=>{try{return {a,u:new URL(a.getAttribute('href'),url.href)}}catch(_){return null}}).filter(x=>x&&isKP(x.u.href)&&key(x.u.href)===key(url.href)&&/^\d+$/.test(x.u.searchParams.get('page')||''));
      const numeric=links.find(x=>Number(x.u.searchParams.get('page'))===wanted);
      const last=Math.max(current,...links.map(x=>Number(x.u.searchParams.get('page'))));
      if(numeric)url=numeric.u;
      else if(wanted<=last){url=new URL(url.href);url.searchParams.set('page',String(wanted));}
      else break;
      await delay(500);
    } catch(e){ if(!all.size)throw e;warning='Partial capture: '+e.message;break; }
  }
  const payload='<!--RADAR_SRC '+source.replace(/--/g,'-')+' -->\n'+[...all.values()].map(a=>a.html).join('\n');
  if(payload.length>4000000)throw Error('Capture exceeds 4 MB. Try fewer pages.');
  const deepScans=Object.create(null), queue=[...all.values()];
  const known=options.known||{}, fresh=[], MAX_AGE=6*3600*1000;
  let cursor=0, verified=0, bytes=0, blocked=false, checked=0, reused=0;
  const progress=()=>{try{Promise.resolve(chrome.runtime.sendMessage({type:'PROGRESS',checked,total:all.size})).catch(()=>{});}catch(_){}};
  const reusable=a=>{const k=Object.hasOwn(known,a.id)?known[a.id]:null, age=k?Date.now()-Date.parse(k.rec?.scannedAt):NaN;return a.sig&&k?.sig===a.sig&&k.rec.status==='OK'&&age>=0&&age<MAX_AGE?k.rec:null;};
  async function scan(a){
    const fail=error=>({v:1,status:"FAILED",adId:a.id,url:a.url,error});
    const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),12000);
    try{
      const r=await fetch(a.url,{credentials:"same-origin",signal:ctl.signal});
      if([403,429].includes(r.status)){blocked=true;return fail("KP access limited");}
      const actual=new URL(r.url);
      if(!r.ok||actual.origin!==origin||(actual.pathname.match(/\/oglas\/(\d+)(?:\/|$)/)||[])[1]!==a.id)return fail("Ad unavailable or redirected");
      const d=new DOMParser().parseFromString(await r.text(),"text/html");
      const sections=[...d.querySelectorAll('[class*="_sectionTitle"]')].filter(n=>n.textContent.trim()==="Opis oglasa");
      const content=sections.length===1?sections[0].nextElementSibling:null;
      const title=d.querySelector('h1[class*="_name"]')?.textContent.trim();
      const priceRaw=d.querySelector('h2[class*="_price"] > span')?.textContent.trim();
      const kpCondition=d.querySelector('[class*="_conditionAndAvailableAdHolder"] > div')?.textContent.trim();
      if(!content||!String(content.className).includes("_sectionContent")||!title||!priceRaw||!kpCondition)return fail("Detail fields missing");
      const copy=content.cloneNode(true);
      copy.querySelectorAll("script,style,svg,[class*=_regNumberHolder]").forEach(n=>n.remove());
      copy.querySelectorAll("br").forEach(n=>n.replaceWith("\n"));
      copy.querySelectorAll("p,div,li").forEach(n=>n.append("\n"));
      const description=copy.textContent.trim();
      if(!description||description.length>50000||content.querySelector('[class*="readMore"],[class*="showMore"]'))return fail("Incomplete description");
      return {v:1,status:"OK",adId:a.id,url:r.url,scannedAt:new Date().toISOString(),title,priceRaw,kpCondition,description,descriptionComplete:true};
    }catch(e){return fail(String(e.message||e).slice(0,120))}finally{clearTimeout(timer)}
  }
  async function worker(){
    while(cursor<queue.length&&!blocked){
      const started=Date.now(),a=queue[cursor++],old=reusable(a),rec=old||await scan(a),size=JSON.stringify(rec).length;
      if(bytes+size>2000000){blocked=true;break}
      bytes+=size;deepScans[a.id]=rec;if(rec.status==="OK")verified++;
      checked++;if(checked%4===0||checked===all.size)progress();
      if(old){reused++;continue;}
      if(rec.status==="OK"&&a.sig)fresh.push({id:a.id,sig:a.sig,rec});
      // At most one ad per 900 ms for each of the four workers, counting the load itself.
      const rest=900-(Date.now()-started);if(rest>0)await delay(rest);
    }
  }
  progress();
  await Promise.all([worker(),worker(),worker(),worker()]);
  warning+=(warning?"\n":"")+"Full descriptions: "+verified+"/"+all.size+(blocked?" (scan stopped: limit reached)":"")+".";
  return {payload,deepScans,count:all.size,pages,warning,verified,reused,fresh};
}
if(typeof module!=='undefined')module.exports={captureKP};
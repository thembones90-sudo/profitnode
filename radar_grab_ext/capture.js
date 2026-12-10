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
  // KP's own condition for each ad, from the data KP embeds in the page. Matched by ad number; a card without it gets no marker.
  function conditions(doc, ids) {
    const out = {}, src = [...doc.querySelectorAll('script')].map(s => s.textContent).find(t => t.includes('"conditionId":"')) || '';
    if (!src) return out;
    const at = ids.map(id => ({id, i: src.indexOf('"id":'+id+',')})).filter(x => x.i >= 0).sort((a,b) => a.i-b.i);
    at.forEach((x,n) => { const end = n+1<at.length ? at[n+1].i : Math.min(src.length, x.i+20000), m = src.slice(x.i,end).match(/"conditionId":"(new|as-new|used)"/); if (m) out[x.id] = m[1]; });
    return out;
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
    const cond = conditions(doc, result.map(r => r.id));
    for (const r of result) if (cond[r.id]) r.html += '<!--PN_KP_COND '+cond[r.id]+'-->';
    return result;
  }
  const delay = ms => new Promise(r=>setTimeout(r,ms));
  // KP's "Nisam robot" page. It is the owner's to answer; the sweep stops at once and never retries past it.
  const ROBOT='KP is asking you to confirm you are not a robot. The sweep stopped. Answer it yourself on KP and leave sweeping for a while.';
  const isCheck = d => /Otvoren veliki broj stranica|neovlašćeno skenira/i.test(d.body?.textContent||'');
  async function fetchPage(url) {
    let last;
    for(let attempt=0;attempt<2;attempt++) {
      const ctl=new AbortController(), timer=setTimeout(()=>ctl.abort(),10000);
      try {
        const r=await fetch(url,{credentials:'same-origin',signal:ctl.signal});
        if([403,429].includes(r.status)) throw Object.assign(Error(ROBOT),{stop:true});
        if(!r.ok || !isKP(r.url||url)) throw Error('KP returned HTTP '+r.status);
        const d=new DOMParser().parseFromString(await r.text(),'text/html');
        if(isCheck(d)) throw Object.assign(Error(ROBOT),{stop:true});
        return d;
      } catch(e){last=e; if(e.stop)break; if(!attempt) await delay(2000);}
      finally {clearTimeout(timer);}
    }
    throw last;
  }
  if(isCheck(document)) throw Error(ROBOT);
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
      await delay(2000);
    } catch(e){ if(!all.size)throw e;warning='Partial capture: '+e.message;break; }
  }
  const payload='<!--RADAR_SRC '+source.replace(/--/g,'-')+' -->\n'+[...all.values()].map(a=>a.html).join('\n');
  if(payload.length>4000000)throw Error('Capture exceeds 4 MB. Try fewer pages.');
  // Ads are never opened from here. Full texts come only from ads the owner opened (ad_reader.js), while the card is unchanged.
  const deepScans={}, sigs={}, known=options.known||{};
  for(const a of all.values()){
    if(!a.sig)continue;
    sigs[a.id]=a.sig;
    const k=Object.hasOwn(known,a.id)?known[a.id]:null;
    if(k?.sig===a.sig&&k.rec?.status==='OK')deepScans[a.id]=k.rec;
  }
  return {payload,deepScans,sigs,count:all.size,pages,warning,read:Object.keys(deepScans).length};
}
if(typeof module!=='undefined')module.exports={captureKP};
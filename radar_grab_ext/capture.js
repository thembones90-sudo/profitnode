// Executed only on a user-selected KP results tab.
async function captureKP(options) {
  const depth = [1,5,10].includes(options.depth) ? options.depth : 5;
  const origin = 'https://www.kupujemprodajem.com', source = location.href;
  const isKP = u => { try { return new URL(u).origin === origin; } catch (_) { return false; } };
  if (!isKP(source) || /\/oglas\/\d+/.test(source)) throw Error('Open a KP results page.');
  const idOf = a => { try { const u = new URL(a.getAttribute('href'), source); return isKP(u.href) ? (u.pathname.match(/\/oglas\/(\d+)(?:\/|$)/)||[])[1] : null; } catch (_) { return null; } };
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
      result.push({id,html:clone.outerHTML});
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
  if(options.newest){url.searchParams.set('order','posted desc');url.searchParams.set('page','1');}
  let doc, all=new Map(), visited=new Set(), signatures=new Set(), pages=0, warning='';
  for(let i=0;i<depth;i++) {
    if(visited.has(url.href)){warning='Pagination repeated.';break;}
    visited.add(url.href);
    try {
      doc = i===0 && !options.newest ? document : await fetchPage(url.href);
      const found=cards(doc,url.href);
      if(!found.length){if(i===0) throw Error('No KP advertisements recognized.');warning='Next page contained no ads.';break;}
      const sig=found.map(a=>a.id).join(',');
      if(signatures.has(sig)){warning='KP returned a repeated page.';break;}
      signatures.add(sig);pages++;
      for(const a of found) if(!all.has(a.id)) all.set(a.id,a.html);
      if(i+1>=depth)break;
      const next=[...doc.querySelectorAll('a[href]')].find(a=>a.getAttribute('rel')==='next'||/^(sledeća|sledeca|next)$/i.test((a.getAttribute('aria-label')||a.textContent||'').trim()));
      if(!next)break;
      const candidate=new URL(next.getAttribute('href'),url.href);
      if(!isKP(candidate.href)){warning='Invalid next-page link.';break;}
      // Advance only within the same filtered search.
      const key=u=>{const x=new URL(u);x.searchParams.delete('page');x.searchParams.sort();return x.href;};
      if(key(candidate.href)!==key(url.href)){warning='Next page changed search filters.';break;}
      url=candidate;
      await delay(500);
    } catch(e){ if(!all.size)throw e;warning='Partial capture: '+e.message;break; }
  }
  const payload='<!--RADAR_SRC '+source.replace(/--/g,'-')+' -->\n'+[...all.values()].join('\n');
  if(payload.length>4000000)throw Error('Capture exceeds 4 MB. Try fewer pages.');
  return {payload,count:all.size,pages,warning};
}
if(typeof module!=='undefined')module.exports={captureKP};
"use strict";

/* BLOODWORKS RADAR engine v1 — pure sifting logic, no DOM, no storage, no ledger access.
 *
 * input (pasted KP page HTML / plain text / links)  ->  ads  ->  identified hardware  ->  value  ->  grade
 *
 * Reuses the PROFITNODE hardware catalogs already loaded into HardwareCatalog (CPU, GPU, motherboard,
 * RAM, storage ratings and tiers) and the GPU registry rules (do_not_auto_alias families, excluded
 * variant patterns). Market values are an editable EUR reference table (seeds below) blended with the
 * sweep's own comparable asking prices; every figure says where it came from.
 */
(function installRadarEngineV1(root){
  const VERSION = "radar-engine-v1";
  const FX_EUR_RSD = 117.5;
  const GRADES = ["GOD","S","A","B","UNRATED","JUNK"];
  const GRADE_RANK = {GOD:0,S:1,A:2,B:3,UNRATED:4,JUNK:5};
  const TIERS = ["POOR","COMMON","UNCOMMON","RARE","EPIC","LEGENDARY","ARTIFACT"];
  const TIER_MAX = [5,10,24,44,69,94,100];
  const CPU_TIER_MAX = [29,44,59,74,87,96,100];

  const SEED_GPU = {
    "GT 730 2GB GDDR5":12,"GTX 750 Ti 2GB":20,"GTX 950 2GB":22,"GTX 960 2GB":28,"GTX 960 4GB":33,"GTX 970 4GB":45,"GTX 980 4GB":55,"GTX 980 Ti 6GB":75,
    "GTX 1050 2GB":30,"GTX 1050 3GB":34,"GTX 1050 Ti 4GB":40,"GTX 1060 3GB":45,"GTX 1060 6GB":60,"GTX 1070 8GB":85,"GTX 1070 Ti 8GB":100,"GTX 1080 8GB":115,"GTX 1080 Ti 11GB":170,
    "GTX 1630 4GB":55,"GTX 1650 4GB GDDR5":65,"GTX 1650 4GB GDDR6":75,"GTX 1650 SUPER 4GB":90,"GTX 1660 6GB":100,"GTX 1660 SUPER 6GB":125,"GTX 1660 Ti 6GB":125,
    "RTX 2060 6GB":140,"RTX 2060 12GB":170,"RTX 2060 SUPER 8GB":170,"RTX 2070 8GB":180,"RTX 2070 SUPER 8GB":210,"RTX 2080 8GB":230,"RTX 2080 SUPER 8GB":260,"RTX 2080 Ti 11GB":330,
    "RTX 3050 6GB":130,"RTX 3050 8GB":160,"RTX 3060 8GB":200,"RTX 3060 12GB":230,"RTX 3060 Ti 8GB GDDR6":270,"RTX 3060 Ti 8GB GDDR6X":285,"RTX 3070 8GB":320,"RTX 3070 Ti 8GB":350,
    "RTX 3080 10GB":450,"RTX 3080 12GB":500,"RTX 3080 Ti 12GB":560,"RTX 3090 24GB":700,
    "RTX 4060 8GB":270,"RTX 4060 Ti 8GB":350,"RTX 4060 Ti 16GB":400,"RTX 4070 12GB":480,"RTX 4070 SUPER 12GB":560,"RTX 4070 Ti 12GB":600,"RTX 4070 Ti SUPER 16GB":700,"RTX 4080 16GB":900,"RTX 4080 SUPER 16GB":950,"RTX 4090 24GB":1700,
    "RTX 5060 8GB":320,"RTX 5060 Ti 16GB":450,"RTX 5070 12GB":520,"RTX 5070 Ti 16GB":700,
    "RX 550 2GB":14,"RX 560 4GB":20,"RX 570 4GB":24,"RX 570 8GB":28,"RX 580 4GB":28,"RX 580 8GB":32,"RX 590 8GB":75,"RX Vega 56 8GB":85,"RX Vega 64 8GB":105,"Radeon VII 16GB":190,
    "RX 5500 XT 4GB":60,"RX 5500 XT 8GB":75,"RX 5600 XT 6GB":105,"RX 5700 8GB":130,"RX 5700 XT 8GB":155,
    "RX 6400 4GB":70,"RX 6500 XT 4GB":85,"RX 6500 XT 8GB":100,"RX 6600 8GB":170,"RX 6600 XT 8GB":200,"RX 6650 XT 8GB":210,"RX 6700 10GB":210,"RX 6700 XT 12GB":250,"RX 6750 XT 12GB":280,
    "RX 6800 16GB":320,"RX 6800 XT 16GB":380,"RX 6900 XT 16GB":440,"RX 6950 XT 16GB":480,
    "RX 7600 8GB":240,"RX 7600 XT 16GB":290,"RX 7700 XT 12GB":350,"RX 7800 XT 16GB":430,"RX 7900 GRE 16GB":500,"RX 7900 XT 20GB":620,"RX 7900 XTX 24GB":780,
    "Arc A380 6GB":70,"Arc A580 8GB":120,"Arc A750 8GB":150,"Arc A770 8GB":170,"Arc A770 16GB":190,"Arc B570 10GB":200,"Arc B580 12GB":240
  };
  const SEED_CPU = {
    "Ryzen 3 1200":25,"Ryzen 5 1600":35,"Ryzen 5 2600":45,"Ryzen 5 3600":75,"Ryzen 5 3600X":85,"Ryzen 5 5500":90,"Ryzen 5 5600":110,"Ryzen 5 5600X":125,"Ryzen 5 5600G":95,"Ryzen 7 5700G":130,"Ryzen 7 5700X":150,"Ryzen 7 5800X":170,"Ryzen 7 5800X3D":280,
    "Ryzen 9 5900X":230,"Ryzen 9 5950X":300,"Ryzen 7 3700X":110,"Ryzen 7 3800X":120,"Ryzen 9 3900X":160,"Ryzen 5 7600":190,"Ryzen 7 7700":230,"Ryzen 7 7800X3D":380,"Ryzen 7 9800X3D":450,
    "Core i3-6100":18,"Core i3-8100":40,"Core i3-9100F":45,"Core i5-6500":25,"Core i5-7500":28,"Core i5-8400":55,"Core i5-8500":60,"Core i5-9400F":70,"Core i5-9600K":85,"Core i5-10400F":85,"Core i5-11400F":100,"Core i5-12400F":130,
    "Core i7-6700":40,"Core i7-7700":50,"Core i7-8700":85,"Core i7-8700K":95,"Core i7-9700":110,"Core i7-10700":150,"Core i9-9900K":150,"Core i7-12700":210
  };
  const MOBO_CHIPSET_EUR = {a320:25,a520:40,b350:30,b450:45,b550:75,x370:40,x470:60,x570:110,a620:70,b650:130,b840:90,b850:160,x670:210,x870:250,h61:12,h81:15,h110:22,b150:28,h170:35,z170:55,b250:35,z270:65,h310:28,b360:38,b365:40,h370:45,z370:60,z390:90,h410:35,b460:55,z490:100,h510:45,b560:70,z590:100,h610:55,b660:90,z690:120,b760:100,z790:170};
  const PSU_EUR = [[300,10],[400,15],[450,18],[500,22],[550,28],[600,32],[650,38],[700,45],[750,55],[850,70],[1000,100],[1200,140]];
  const RAM_EUR_PER_GB = {3:1.8,4:2.5,5:5};

  const KEYWORDS = {
    defect: ["neispravn","ne radi","nije ispravn","pokvaren","kvar ","kvarom","za delove","donor","delovi","za deo","artefakt","ne pali","mrtv","bez slike","za popravku","za popravak","defekt","poluispravn","polu ispravn","ostecen","greska","ne prepoznaje","nema slike","lose","crni ekran","sa greskom","burned","spaljen","izgoreo","dead"],
    positive: ["bez kvara","bez greske","bez problema","bez ostecenja","potpuno ispravn","ispravn","radi savrseno","radi odlicno","testiran","kao nova","kao nov","ocuvan","sa garancijom"],
    mining: ["mining","rudarenje","rudaren","rudarsk","miner"],
    miningEdition: ["gpro","mining edition","mining card","bez izlaz","nema izlaz","bez video izlaz","bez hdmi","bez dp "],
    payFirst: ["avans","uplata unapred","uplatu unapred","unapred uplat","prvo uplat","pre uplate","prvo novac"],
    shipOnly: ["samo slanje","samo postom","samo preko poste","samo kurir","ne licno","bez licnog preuzimanja","samo dostava"],
    untested: ["nije testiran","netestiran","nisam testirao","nisam testirala","ne znam da li radi","kako je tako je","nemam mogucnost testiranja","bez testiranja","nije proveren","neproveren"],
    repaired: ["reball","reflow","fenovan","peceno","pecena","u rerni","zamenjen cip","zamenjena memorija","popravljana","popravljan","servisirana ploca","lemljen","lemljena"],
    coolingIssue: ["pregreva","pregrejava","grejanje","bucna","bucan","jaka buka","trese kuler","ne radi ventilator","jedan ventilator ne","bez jednog ventilatora","puca ventilator","nedostaje ventilator","fali ventilator"],
    wanted: ["otkup","kupujem","trazim","potrebn","kupicu","kupim","otkupljujem","trazi se"],
    swap: ["zamena","zamenjujem","menjam","zamenim"],
    laptop: ["laptop","notebook","thinkpad","macbook","probook","elitebook","ideapad","latitude","za laptop","sodimm","so-dimm","so dimm"],
    accessory: ["kutija","kutiju","samo kutija","box only","kabl","kabel","riser","bracket","drzac","nosac","backplate","stalak","maska","naljepnic","nalepnic","poklopac","adapter","kartica za"],
    service: ["servis","popravka","popravljam","usluga","cistim","ciscenje","instalacija windows","sklapanje"],
    pc: ["gaming pc","racunar","komplet","konfiguracija","kompjuter","desktop pc","gejming pc","komplet racunar","cela konfiguracija","gaming/render","pc ","pc/"],
    caseWords: ["kuciste","kuc iste","tower","gabinet"],
    coolerWords: ["kuler","cooler","hladnjak","aio","noctua","dark rock","wraith","vodeno hladjenje","cooling"],
    psuWords: ["napajanje","psu","power supply","80 plus","80+","bronze","gold","platinum","corsair","seasonic","be quiet","cooler master"],
    ramWords: ["ram","memorija","memorije","rame","dimm","udimm"],
    storageWords: ["ssd","nvme","m.2","m2","hdd","hard disk","hard","disk"]
  };

  const CYR = {"а":"a","б":"b","в":"v","г":"g","д":"d","ђ":"dj","е":"e","ж":"z","з":"z","и":"i","ј":"j","к":"k","л":"l","љ":"lj","м":"m","н":"n","њ":"nj","о":"o","п":"p","р":"r","с":"s","т":"t","ћ":"c","у":"u","ф":"f","х":"h","ц":"c","ч":"c","џ":"dz","ш":"s"};

  function translit(s){return String(s||"").replace(/[Ѐ-ӿ]/g,ch=>{const l=ch.toLowerCase();return CYR[l]!=null?CYR[l]:ch})}
  function fold(s){
    let t=translit(String(s==null?"":s)).toLowerCase();
    try{t=t.normalize("NFD").replace(/[̀-ͯ]/g,"")}catch(_e){}
    return t.replace(/đ/g,"dj").replace(/[   ]/g," ");
  }
  function n1(s){return " "+fold(s).replace(/[|/\\,;:*()\[\]{}"'`~!?<>=_]+/g," ").replace(/\s+/g," ").trim()+" "}
  function n2(s){
    let t=fold(s).replace(/\+/g," ").replace(/[|/\\,;:*()\[\]{}"'`~!?<>=_-]+/g," ");
    t=t.replace(/([a-z])(\d)/g,"$1 $2").replace(/(\d)([a-z])/g,"$1 $2").replace(/\bgeforce\b|\bnvidia\b|\bamd\b|\bgraficka\b|\bkartica\b|\bgraficna\b/g," ");
    t=t.replace(/\bradeon\s+(?=rx|r\d|vega)/g," ").replace(/\s+/g," ").trim();
    return " "+t+" ";
  }
  function hasAny(text,list){for(let i=0;i<list.length;i++)if(text.indexOf(list[i])>=0)return list[i];return null}
  function esc(s){return String(s==null?"":s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}
  function decodeEntities(s){
    return String(s||"").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&euro;/gi,"€")
      .replace(/&#(\d+);/g,(_m,d)=>String.fromCharCode(Number(d))).replace(/&#x([0-9a-f]+);/gi,(_m,h)=>String.fromCharCode(parseInt(h,16)));
  }
  function median(a){const b=a.slice().sort((x,y)=>x-y),n=b.length;if(!n)return null;return n%2?b[(n-1)/2]:(b[n/2-1]+b[n/2])/2}
  function tierOf(score,max){if(score==null||!isFinite(score))return null;const m=max||TIER_MAX;for(let i=0;i<m.length;i++)if(score<=m[i])return TIERS[i];return TIERS[TIERS.length-1]}
  function tierName(entry,score,max){
    const t=entry&&entry.pn_tier;
    if(typeof t==="string"&&t)return t;
    if(typeof t==="number"&&TIERS[t])return TIERS[t];
    return tierOf(score,max);
  }
  function eurToRsd(v){return v*FX_EUR_RSD}
  function round(v){return Math.round(v)}

  function parseMoney(raw){
    const s=fold(raw).replace(/\s+/g," ").trim();
    if(!s)return null;
    if(/(dogovor|kontakt|pozovi|poziv|po dogovoru|upit)/.test(s)&&!/\d/.test(s))return {unpriced:true,raw:String(raw).trim()};
    if(/(besplatno|poklanjam|gratis)/.test(s))return {amount:0,currency:"RSD",rsd:0,free:true,raw:String(raw).trim()};
    const m=s.match(/(\d{1,3}(?:[. ]\d{3})+|\d+)(?:,(\d{1,2}))?\s*(€|(?:eur|evra|evro|eura|din|rsd|dinara|dinar)\b)/)||s.match(/(€)\s*(\d{1,3}(?:[. ]\d{3})+|\d+)()/);
    if(!m)return null;
    let numStr,unit;
    if(m[1]==="€"){numStr=m[2];unit="€"}else{numStr=m[1];unit=m[3]}
    let amount=Number(String(numStr).replace(/[. ]/g,""));
    if(m[2]&&m[1]!=="€")amount+=Number("0."+m[2]);
    if(!isFinite(amount))return null;
    const eur=/^(€|eur|evra|evro|eura)$/.test(unit);
    return {amount,currency:eur?"EUR":"RSD",rsd:eur?round(eurToRsd(amount)):round(amount),raw:String(raw).trim()};
  }
  const PRICE_LINE=/^\s*(?:€\s*)?(?:\d{1,3}(?:[. ]\d{3})+|\d+)(?:,\d{1,2})?\s*(?:€|eur|evra|evro|eura|din|rsd|dinara)?\s*(?:fiksno|fix)?\s*$/i;
  function isPriceLine(line){
    const t=fold(line).trim();
    if(!t)return false;
    if(/^(dogovor|kontakt|pozovite|po dogovoru|besplatno|poklanjam|cena po dogovoru)$/.test(t))return true;
    return /(€|\beur\b|\bevra\b|\bdin\b|\brsd\b|\bdinara\b)/.test(t)&&t.length<=24&&PRICE_LINE.test(t);
  }
  const AGE_RE=/^(pre\s+\d+\s+(minut\w*|min\b|sat\w*|h\b|dan\w*|nedelj\w*|mesec\w*|god\w*)|pre\s+(minut|sat|dan|nedelju|mesec)\b|juce|danas|\d+\s*(min|h|d)\b)\s*\.?$/;
  function isAgeLine(line){return AGE_RE.test(fold(line).trim())}
  function isNoiseLine(line){
    const t=fold(line).trim();
    if(!t)return true;
    if(/^\d{1,3}(?:[. ]\d{3})*$/.test(t))return true;
    if(/^(sponzorisano|promo|istaknut\w*|kp izlog|»\s*kp izlog|sacuvaj|prati|pratim|dodaj u|podeli|ukloni)\b/.test(t))return true;
    if(/^(»|>>|›)/.test(t))return true;
    if(/^(sledeca|prethodna|strana|rezultati pretrage|sortiraj|filter|prikaz)/.test(t))return true;
    return false;
  }

  function adIdFromUrl(url){const m=String(url||"").match(/\/oglas\/(\d+)/);return m?m[1]:null}
  function absUrl(href){
    const h=decodeEntities(href||"").trim();
    if(!h)return "";
    const strip=/\/oglas\/\d+/.test(h)?(x=>x.replace(/[#?].*$/,"")):(x=>x.replace(/#.*$/,""));
    if(/^https?:\/\//i.test(h))return strip(h);
    if(h.charAt(0)==="/")return "https://www.kupujemprodajem.com"+strip(h);
    return h;
  }
  const PATH_CATEGORY=[
    [/graficke-kart/i,"GPU"],[/procesor/i,"CPU"],[/memorij|ram-/i,"RAM"],[/maticn/i,"MOBO"],[/hard-disk|ssd|hdd|diskov/i,"STORAGE"],[/napajanj/i,"PSU"],[/kucist|gabinet/i,"CASE"],[/kuler|hladnjak|hladjen/i,"COOLER"],[/laptop|notebook/i,"LAPTOP"],[/konfiguracij|racunar-kompletn|desktop-racunari/i,"FULL_PC"]
  ];
  function pathCategory(url){const u=String(url||"");for(const [re,cat] of PATH_CATEGORY)if(re.test(u))return cat;return null}
  function slugTitle(url){
    const m=String(url||"").match(/\/([^\/]+)\/oglas\/\d+/);
    return m?decodeURIComponent(m[1]).replace(/-+/g," ").trim():"";
  }

  function htmlToLines(html){
    let t=String(html||"").replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<!--[\s\S]*?-->/g," ");
    t=t.replace(/<img\b[^>]*\balt="([^"]*)"[^>]*>/gi," ");
    t=t.replace(/<\/(div|p|li|h[1-6]|section|article|tr|ul|ol|header|footer|a)\s*>|<br\s*\/?>|<(div|p|li|h[1-6]|section|article|tr)\b[^>]*>/gi,"\n");
    t=t.replace(/<[^>]+>/g," ");
    t=decodeEntities(t);
    return t.split(/\n+/).map(l=>l.replace(/\s+/g," ").trim()).filter(Boolean);
  }
  function stripTags(s){return decodeEntities(String(s||"").replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()}

  function parseHtmlAds(html){
    const src=String(html||"");
    const re=/<a\b[^>]*\bhref\s*=\s*["']([^"']*\/oglas\/(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const hits=[];let m;
    while((m=re.exec(src))){hits.push({id:m[2],href:m[1],start:m.index,end:m.index+m[0].length,text:stripTags(m[3]),titleAttr:(m[0].match(/\btitle\s*=\s*["']([^"']+)["']/i)||[])[1]||""})}
    if(!hits.length)return [];
    const order=[],byId={};
    hits.forEach(h=>{if(!byId[h.id]){byId[h.id]={id:h.id,href:h.href,first:h.start,last:h.end,texts:[],titles:[]};order.push(byId[h.id])}else byId[h.id].last=Math.max(byId[h.id].last,h.end);if(h.text)byId[h.id].texts.push(h.text);if(h.titleAttr)byId[h.id].titles.push(decodeEntities(h.titleAttr))});
    const ads=[];
    order.forEach((o,i)=>{
      const next=order[i+1],end=next?next.first:Math.min(src.length,o.last+3500);
      const region=src.slice(o.first,Math.min(end,o.last+6000));
      const lines=htmlToLines(region);
      const title=o.texts.sort((a,b)=>b.length-a.length)[0]||o.titles[0]||slugTitle(o.href);
      const fields=extractFields(lines,title);
      fields.id=o.id;fields.url=absUrl(o.href);fields.source="html";
      ads.push(fields);
    });
    return ads;
  }

  function extractFields(lines,knownTitle){
    const out={title:knownTitle||"",location:"",desc:"",priceRaw:"",age:"",sponsored:false,numbers:[]};
    const body=[];
    const tn=fold(knownTitle||"").trim();
    lines.forEach(l=>{
      const f=fold(l).trim();
      if(/^sponzorisano/.test(f))out.sponsored=true;
      if(isNoiseLine(l)){if(/^\d/.test(f))out.numbers.push(f);return}
      if(tn&&f===tn)return;
      body.push(l);
    });
    if(!out.title&&body.length){out.title=body.shift()}
    const ageIdx=body.findIndex(isAgeLine);
    if(ageIdx>=0){out.age=body[ageIdx];body.splice(ageIdx,1)}
    let priceIdx=-1;
    for(let i=body.length-1;i>=0;i--)if(isPriceLine(body[i])){priceIdx=i;break}
    if(priceIdx>=0){out.priceRaw=body[priceIdx];body.splice(priceIdx,1)}
    if(body.length){
      const cand=body[0],f=fold(cand);
      if(cand.length<=40&&!/\d/.test(cand)&&!/\.\.\.$/.test(cand)&&body.length>=1&&!/(prodajem|ispravn|garancij|kontakt)/.test(f)){out.location=cand;body.shift()}
    }
    out.desc=body.filter(l=>!/^kontakt$/i.test(l.trim())).join(" ").slice(0,1200);
    if(!out.priceRaw&&body.some(l=>/^kontakt$/i.test(l.trim())))out.priceRaw="Kontakt";
    return out;
  }

  function splitTextBlocks(text){
    const lines=String(text||"").replace(/\r/g,"").split("\n").map(l=>l.replace(/\s+/g," ").trim());
    const nonEmpty=lines.filter(Boolean);
    const urlIds={};
    const mdRe=/\[([^\]]+)\]\((https?:\/\/[^)\s]+\/oglas\/(\d+)[^)\s]*)\)/g;
    let mm;const mdLinks=[];
    while((mm=mdRe.exec(text||""))){mdLinks.push({title:mm[1],url:mm[2],id:mm[3]})}
    const ageCount=nonEmpty.filter(isAgeLine).length;
    let blocks=[];
    if(ageCount>=1){
      let cur=[];
      nonEmpty.forEach(l=>{cur.push(l);if(isAgeLine(l)){blocks.push(cur);cur=[]}});
      if(cur.length&&cur.some(isPriceLine))blocks.push(cur);
    }else{
      const groups=[];let cur=[];
      lines.forEach(l=>{if(!l){if(cur.length){groups.push(cur);cur=[]}}else cur.push(l)});
      if(cur.length)groups.push(cur);
      if(groups.length>=2&&groups.filter(g=>g.some(isPriceLine)).length>=2)blocks=groups;
      else{
        const priced=nonEmpty.filter(l=>isPriceLine(l)).length;
        if(priced>=2&&priced>=nonEmpty.length/4){
          let cur2=[];
          nonEmpty.forEach(l=>{cur2.push(l);if(isPriceLine(l)){blocks.push(cur2);cur2=[]}});
        }else blocks=nonEmpty.filter(l=>{const m=parseMoney(l);return m&&m.amount!=null}).map(l=>[l]);
      }
    }
    return {blocks,mdLinks};
  }
  function inlineLinkLooksLikeUrl(s){return /^\s*https?:\/\/\S+\s*$/i.test(s||"")}

  function parseTextAds(text){
    const {blocks,mdLinks}=splitTextBlocks(text);
    const ads=[];
    blocks.forEach(lines=>{
      const clean=lines.map(l=>{const md=l.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);return md?md[1]:l});
      const joined=lines.join("\n");
      const url=(joined.match(/https?:\/\/\S*\/oglas\/\d+\S*/)||[])[0]||"";
      const fieldsFromLines=extractFields(clean.filter(l=>!inlineLinkLooksLikeUrl(l)),"");
      const f=fieldsFromLines;
      if(!f.title)return;
      if(url){f.url=absUrl(url.replace(/[)\].,;]+$/,""));f.id=adIdFromUrl(f.url)}
      else{const md=mdLinks.find(l=>fold(l.title).trim()===fold(f.title).trim());if(md){f.url=absUrl(md.url);f.id=md.id}}
      f.source="text";
      if(!f.priceRaw){
        const inline=parseMoney(f.title+" "+f.desc.slice(0,160));
        if(inline&&inline.amount!=null)f.priceInline=true,f.priceRaw=inline.raw;
      }
      ads.push(f);
    });
    return ads.filter(a=>a.title&&a.title.length>2);
  }

  function parseInput(input){
    const text=String((input&&input.text)||"").trim();
    const html=String((input&&input.html)||"");
    const notes=[];
    if(!text&&!html)return {mode:"EMPTY",ads:[],urls:[],notes:["Nothing to sift. Paste a KP link or a copied KP results page."]};
    const lines=text.split(/\s+/).filter(Boolean);
    const onlyUrls=text&&lines.every(l=>/^https?:\/\//i.test(l));
    if(onlyUrls&&!/<a\b/i.test(html)){
      const urls=lines.map(l=>l.replace(/[)\].,;]+$/,""));
      const singles=urls.filter(u=>adIdFromUrl(u)),lists=urls.filter(u=>!adIdFromUrl(u));
      const ads=singles.map(u=>{const id=adIdFromUrl(u),title=slugTitle(u);return {id,url:absUrl(u),title,location:"",desc:"",priceRaw:"",age:"",source:"url",urlOnly:true,categoryHint:pathCategory(u)}});
      return {mode:"URLS",ads,urls:urls.map(absUrl),listUrls:lists.map(absUrl),notes};
    }
    let ads=[],mode="TEXT";
    if(/<a\b[^>]*\/oglas\/\d+/i.test(html)){
      ads=parseHtmlAds(html);mode="HTML";
      if(ads.length<2&&text){const t=parseTextAds(text);if(t.length>ads.length){ads=t;mode="TEXT"}}
    }else if(/<a\b[^>]*\/oglas\/\d+/i.test(text)){
      ads=parseHtmlAds(text);mode="HTML";
    }else ads=parseTextAds(text);
    const seen={},uniq=[];
    ads.forEach(a=>{
      const key=a.id?("id:"+a.id):("t:"+fold(a.title)+"|"+fold(a.priceRaw));
      if(seen[key]){seen[key].duplicates=(seen[key].duplicates||0)+1;return}
      seen[key]=a;uniq.push(a);
    });
    if(!uniq.length)notes.push("No advertisements recognised. Copy the whole KP results page (Ctrl+A, Ctrl+C) and paste it here.");
    if(mode==="TEXT"&&uniq.length&&!uniq.some(a=>a.url))notes.push("Plain text carries no ad links. Copy from the page itself to keep the links.");
    return {mode,ads:uniq,urls:[],notes};
  }

  /* ---------- catalog access ---------- */
  const cache={key:null,idx:null};
  function catalogOf(opts){
    if(opts&&opts.catalog)return opts.catalog;
    if(typeof HardwareCatalog!=="undefined")return HardwareCatalog;
    return null;
  }
  function gpuFamilyOf(model){
    return fold(model).replace(/\s+\d+\s?gb(\s+(gddr\d+x?|hbm|ddr\d|oem|lp))*\s*$/,"").replace(/\s+oem$/,"").replace(/[\-]+/g," ").replace(/([a-z])(\d)/g,"$1 $2").replace(/(\d)([a-z])/g,"$1 $2").replace(/\s+/g," ").trim();
  }
  function cpuKey(model){return fold(model).replace(/^(amd|intel)\s+/,"").replace(/\bcore\s+(?=i\d)/,"").replace(/[^a-z0-9]/g,"")}
  function buildIndex(cat){
    const key=(cat&&cat.gpus&&cat.gpus.length)+"/"+(cat&&cat.cpus&&cat.cpus.length)+"/"+(cat&&cat.boards&&cat.boards.length);
    if(cache.idx&&cache.key===key&&cache.cat===cat)return cache.idx;
    const idx={gpuFam:{},gpuFamKeys:[],cpuByKey:{},cpuByNum:{},chip:{}};
    ((cat&&cat.gpus)||[]).forEach(g=>{
      if(!g||!g.model)return;
      const fam=gpuFamilyOf(g.model);
      if(!fam)return;
      (idx.gpuFam[fam]=idx.gpuFam[fam]||[]).push(g);
      const alt=fam.replace(/^radeon\s+(?=rx|r\d)/,"").replace(/^rx\s+(?=vega)/,"");
      if(alt!==fam)(idx.gpuFam[alt]=idx.gpuFam[alt]||[]).push(g);
    });
    idx.gpuFamKeys=Object.keys(idx.gpuFam).sort((a,b)=>b.split(" ").length-a.split(" ").length||b.length-a.length);
    ((cat&&cat.cpus)||[]).forEach(c=>{
      if(!c||!c.model)return;
      const k=cpuKey(c.model);idx.cpuByKey[k]=c;
      const rm=String(c.model).match(/^Ryzen\s+\d\s+(?:PRO\s+)?(\d{4}\w*)$/i);
      if(rm){const nk=fold(rm[1]);(idx.cpuByNum[nk]=idx.cpuByNum[nk]||[]).push(c)}
    });
    ((cat&&cat.boards)||[]).forEach(b=>{
      if(!b||!b.chipset)return;
      const k=fold(b.chipset).replace(/[^a-z0-9]/g,"");
      const e=idx.chip[k]=idx.chip[k]||{sum:0,n:0,names:[]};
      const o=Number(b.overall);if(isFinite(o)){e.sum+=o;e.n++}
    });
    cache.key=key;cache.idx=idx;cache.cat=cat;
    return idx;
  }
  function isDoNotAlias(model,cat,gpuRules){
    const rules=(gpuRules&&gpuRules.do_not_auto_alias)||[];
    const fam=gpuFamilyOf(model);
    return rules.some(r=>gpuFamilyOf(r)===fam);
  }
  const EXCLUDED_GPU_RE=[/\bmobile\b/,/\blaptop\b/,/\bmax q\b/,/\bmaxq\b/,/\brtx a\d+/,/\bquadro\b/,/\btesla\b/,/\brtx pro\b/,/\barc pro\b/,/\bnotebook\b/,
    /\bnvs ?\d{3,4}/,/\bfirepro\b/,/\bradeon pro\b/,/\bradeon instinct\b/,/\bgrid k\d/,/\b(?:gtx|rtx|gt|mx) ?\d{3,4} ?m\b/,/\bmx ?(1[0-9]0|2[0-9]0|3[0-9]0)\b/,/\bt ?(?:400|600|1000|1200)\b/,/\b(?:quadro )?(?:p ?(?:400|600|620|1000|2000)|k ?2200|m ?(?:2000|4000))\b/];
  /* Cards with no display output or built for compute only: never a desktop gaming card. */
  const MINING_ONLY_RE=[/\bcmp ?\d+ ?hx\b/,/\bp10[2468]\b/,/\bp10[2468] ?100\b/,/\bmi ?(25|50|60|100)\b/];
  /* Titles that sell the board for parts, not the working card. */
  const PARTS_ONLY_RE=[/\bdonor\b/,/\bsamo pcb\b/,/\bpcb only\b/,/\bgola ploca\b/,/\bbez cipa\b/,/\bbez gpu\b/,/\bza delove\b/];

  function vramsMentioned(t){
    const out=[],re=/\b(\d{1,2}) ?g(?:b)?\b/g;let m;
    while((m=re.exec(t))){const v=Number(m[1]);if(v>=1&&v<=48)out.push(v)}
    return out;
  }
  function variantVram(g){return Number(g.vram_gb)||Number((String(g.model).match(/(\d+)\s?GB/i)||[])[1])||0}

  function findGpu(t2,cat,gpuRules,hintCat){
    t2=t2.replace(/\b(16[3-6]0|20[6-8]0) s\b/g,"$1 super").replace(/\b(16[3-6]0|20[6-8]0)\s?sup(?:er|r|a)?\b/g,"$1 super").replace(/\b(16[3-6]0|20[6-8]0) ti ?s\b/g,"$1 ti");
    const idx=buildIndex(cat);
    let best=null;
    for(const fam of idx.gpuFamKeys){
      const pos=t2.indexOf(" "+fam+" ");
      if(pos<0)continue;
      if(!best||pos<best.pos||(pos===best.pos&&fam.length>best.fam.length))best={fam,pos};
    }
    if(!best){
      const bare=t2.match(/\b(5[67]00|6[5-9]00|7[6-9]00|9\d{3}) (xt|xtx|gre)\b/);
      if(bare){const fam="rx "+bare[1]+" "+bare[2];if(idx.gpuFam[fam])best={fam,pos:bare.index,bare:true}}
      if(!best){
        const ti=t2.match(/\b(10[5-8]0|16[3-6]0|20[6-8]0|30[5-9]0|40[6-9]0|50[5-9]0) (ti|super)\b/);
        if(ti){const n=Number(ti[1]),pre=n>=5000?"rtx":n>=2000?"rtx":n>=1600?"gtx":"gtx";const fam=pre+" "+ti[1]+" "+ti[2];if(idx.gpuFam[fam])best={fam,pos:ti.index,bare:true}}
      }
      if(!best&&hintCat==="GPU"){
        const nb=t2.match(/\b(\d{4}) ?(xt|xtx|ti|super)?\b/);
        if(nb){
          const cands=idx.gpuFamKeys.filter(f=>new RegExp("^(rx|gtx|rtx) "+nb[1]+(nb[2]?" "+nb[2]:"")+"$").test(f));
          if(cands.length===1)best={fam:cands[0],pos:nb.index,bare:true};
        }
      }
    }
    if(!best)return null;
    const variants=idx.gpuFam[best.fam];
    const vr=vramsMentioned(t2);
    let pick=null,ambiguous=false,alts=[],mismatch=false;
    if(variants.length===1)pick=variants[0];
    else{
      const named=variants.filter(v=>vr.indexOf(variantVram(v))>=0);
      if(/gddr ?6 ?x/.test(t2)){const x=variants.find(v=>/GDDR6X/i.test(v.model));if(x)pick=x}
      if(!pick&&named.length===1)pick=named[0];
      else if(!pick&&named.length>1){const fv=vr.find(v=>named.some(n=>variantVram(n)===v));pick=named.find(n=>variantVram(n)===fv)||named[0]}
      if(!pick){
        const sorted=variants.slice().sort((a,b)=>(Number(a.overall)||0)-(Number(b.overall)||0));
        pick=sorted[0];ambiguous=true;alts=sorted.slice(1);
      }
    }
    const dna=isDoNotAlias(pick.model,cat,gpuRules);
    const matchesVariant=vr.some(v=>variants.some(x=>variantVram(x)===v));
    if(dna&&!matchesVariant&&variants.length>1)ambiguous=true;
    const claimed=vr.filter(v=>v>=1&&v<=32);
    mismatch=claimed.length>0&&!matchesVariant;
    return {entry:pick,fam:best.fam,pos:best.pos,ambiguous,alts,vramClaimed:claimed,vramMismatch:mismatch,multiFamilies:distinctFamilies(t2,idx,best.fam)};
  }
  function distinctFamilies(t2,idx,primary){
    const found=[];
    idx.gpuFamKeys.forEach(f=>{if(f!==primary&&t2.indexOf(" "+f+" ")>=0&&primary.indexOf(f)<0&&f.indexOf(primary)<0)found.push(f)});
    return found;
  }

  /* Old display cards missing from the performance catalog: identified so they are never mistaken for RAM or dropped. */
  const LEGACY_GPU=[
    [/\bgt ?1030\b|\bn ?1030 ?d ?[45]\b|\bn ?1030\b/,"GT 1030",null],[/\bgt ?7[1-4]0\b/,"GT 7xx",10],[/\bgt ?6[1-4]0\b/,"GT 6xx",9],[/\bgt ?[1-5][0-9]0\b/,"GT 5xx/4xx/2xx",8],[/\bgt ?(210|220|520|530|610|620|630)\b/,"GT old",7],
    [/\bgtx ?750 ti\b/,"GTX 750 Ti 2GB",22],[/\bgtx ?750\b/,"GTX 750",16],[/\bgtx ?9[56]0\b/,"GTX 950/960",26],[/\bgtx ?[67][0-9]0( ti)?\b/,"GTX 6xx/7xx",16],
    [/\b(?:gt[sx]?|gtx) ?[1-9][0-9]{2}\b/,"GeForce old",9],[/\b[2-9][0-9]00 ?gt[sx]?\b/,"GeForce 8/9 series",6],[/\bgeforce ?(?:2[0-9]0|4[0-9]0|8[0-9]00)\b/,"GeForce old",6],[/\bgt ?7[0-9]{2}\b/,"GT 7xx",10],
    [/\br[579] ?2[0-9]0x?\b/,"Radeon R5/R7 old",11],[/\br9 ?2[0-9]0x?\b/,"Radeon R9 200",22],[/\bhd ?[4-7][0-9]{3}\b/,"Radeon HD old",8]];
  function findLegacyGpu(t2){
    for(const [re,name,eur] of LEGACY_GPU){
      const m=t2.match(re);
      if(!m)continue;
      let nm=name,e=eur;
      if(/old|series|xx/.test(name)||/^GT [0-9]/.test(name)){const n=m[0].trim().toUpperCase().replace(/\s+/g," ");nm=n}
      if(name==="GT 1030"){
        const d4=/\bddr ?4\b|\bd ?4\b|\bgd ?4\b|\b2 ?gd ?4\b|\bn ?1030 ?d ?4\b/.test(t2);
        nm=d4?"GT 1030 2GB DDR4":"GT 1030 2GB";e=d4?18:28;
      }
      return {name:nm,eur:e,pos:m.index};
    }
    return null;
  }

  function findCpu(t1,t2,cat,hintCat,fullText){
    const idx=buildIndex(cat);
    let m=t1.match(/\b(?:ryzen|r)\s?([3579])\s?(pro\s?)?(\d{4}[a-z0-9]{0,4})\b/);
    let entry=null,approx=false,rawName="";
    if(m){
      const k1="ryzen"+m[1]+(m[2]?"pro":"")+m[3],k2="ryzen"+m[1]+m[3];
      entry=idx.cpuByKey[k1]||idx.cpuByKey[k2]||null;
      rawName="Ryzen "+m[1]+(m[2]?" PRO":"")+" "+m[3].toUpperCase();
      if(!entry){
        const base=m[3].replace(/(x3d|xt|x|g|gt|ge|f|e)$/,"");
        const same=(idx.cpuByNum[m[3]]||[]);
        if(same.length===1)entry=same[0];
        else if(base!==m[3]&&idx.cpuByKey["ryzen"+m[1]+base]){entry=idx.cpuByKey["ryzen"+m[1]+base];approx=true}
      }
      return {entry,rawName,approx,pos:m.index,fam:"ryzen"};
    }
    m=t1.match(/\b(?:core\s)?i([3579])[\s-]?(\d{4,5})\s?([a-z]{0,2})\b/);
    if(m){
      const num=m[2],suf=m[3]||"";
      rawName="Core i"+m[1]+"-"+num+suf.toUpperCase();
      const k="i"+m[1]+num+suf;
      entry=idx.cpuByKey[k]||null;
      if(!entry&&suf){
        const alt={f:"",kf:"k",ks:"k",kf2:"k"}[suf];
        const tries=[ "i"+m[1]+num, "i"+m[1]+num+"k", "i"+m[1]+num+"f" ];
        for(const t of tries){if(idx.cpuByKey[t]){entry=idx.cpuByKey[t];approx=true;break}}
        void alt;
      }
      return {entry,rawName,approx,pos:m.index,fam:"core"};
    }
    m=t1.match(/\b(pentium(?: gold)?|celeron)\s?(g\d{4}[a-z]?)\b/);
    if(m){
      const k=cpuKey(m[1]+" "+m[2]);
      entry=idx.cpuByKey[k]||idx.cpuByKey[cpuKey("pentium gold "+m[2])]||null;
      return {entry,rawName:m[1][0].toUpperCase()+m[1].slice(1)+" "+m[2].toUpperCase(),approx:false,pos:m.index,fam:"pentium"};
    }
    if(hintCat==="CPU"||/\b(procesor|cpu|am4|am5|socket)\b/.test(t1)){
      const nb=t1.match(/\b(\d{4}(?:x3d|xt|x|g|gt|ge|f)?)\b/);
      if(nb&&idx.cpuByNum[nb[1]]&&idx.cpuByNum[nb[1]].length===1)return {entry:idx.cpuByNum[nb[1]][0],rawName:idx.cpuByNum[nb[1]][0].model,approx:false,pos:nb.index,fam:"ryzen",bare:true};
    }
    return null;
  }

  function findMobo(t1,cat){
    const idx=buildIndex(cat);
    const m=t1.match(/\b(a320|a520|a620|b350|b450|b550|b650|b840|b850|x370|x470|x570|x670|x870|h61|h81|h110|h170|h310|h370|h410|h510|h610|b150|b250|b360|b365|b460|b560|b660|b760|z170|z270|z370|z390|z490|z590|z690|z790)([a-z]{0,2})?\b/);
    if(!m)return null;
    const brand=(t1.match(/\b(asus|gigabyte|msi|asrock|biostar|colorful|nzxt|evga|supermicro)\b/)||[])[1]||"";
    const moboWord=/\b(maticna|maticne|ploca|plocu|mobo|motherboard|mainboard|socket|am4|am5|lga ?1151|lga ?1200|lga ?1700)\b/.test(t1);
    const chip=m[1],e=idx.chip[chip],score=e&&e.n?Math.round(e.sum/e.n):null;
    return {chipset:chip.toUpperCase(),score,brand,moboWord,pos:m.index,raw:(brand?brand.toUpperCase()+" ":"")+chip.toUpperCase()+(m[2]?m[2].toUpperCase():"")};
  }
  function findRam(t1,t2){
    const ddr=(t1.match(/\bddr ?([345])\b/)||[])[1];
    const kit=t1.match(/\b(\d)\s?x\s?(\d{1,3})\s?(?:gb|g)\b/);
    const single=t1.match(/\b(\d{1,3})\s?(?:gb|g)\b/);
    const speed=(t1.match(/\b(\d{4})\s?mhz\b/)||t1.match(/\bddr ?[345][ -]?(\d{4})\b/)||[])[1];
    const hasWord=hasAny(t1,KEYWORDS.ramWords.map(w=>" "+w+" "));
    if(!ddr&&!hasWord)return null;
    let total=0,sticks=1;
    if(kit){sticks=Number(kit[1]);total=sticks*Number(kit[2])}
    else if(single)total=Number(single[1]);
    if(!total)return ddr?{ddr:Number(ddr),total:0,sticks:0,speed:Number(speed)||0,pos:(t1.match(/\bddr ?[345]\b/)||{}).index||0}:null;
    return {ddr:ddr?Number(ddr):0,total,sticks,speed:Number(speed)||0,pos:0};
  }
  /* RAM size read only where it is tied to DDR/RAM wording, so a GPU's VRAM is never taken for system memory. */
  function pcRam(t1){
    const ddr=(t1.match(/\bddr ?([345])\b/)||[])[1];
    let m=t1.match(/(?:^|\s)(\d)\s?x\s?(\d{1,3})\s?(?:gb|g)\s?(?:ddr ?[345]|ram)\b/);
    if(m)return {ddr:Number(ddr)||0,total:Number(m[1])*Number(m[2]),sticks:Number(m[1]),speed:0,pos:0};
    m=t1.match(/\b(\d{1,3})\s?(?:gb|g)\s?(?:ddr ?[345]|ram)\b/)||t1.match(/\bddr ?[345][ -]?(\d{1,3})\s?(?:gb|g)\b/)||t1.match(/\bram\s?:?\s?(\d{1,3})\s?(?:gb|g)\b/);
    if(m&&Number(m[1])>=2&&Number(m[1])<=256)return {ddr:Number(ddr)||0,total:Number(m[1]),sticks:1,speed:0,pos:0};
    return null;
  }
  function pcStorage(t1){
    const cands=[];
    let m,re1=/\b(\d{1,4}(?:[.,]\d)?)\s?(tb|gb|t|g)\s?(ssd|nvme|m ?\.?2|hdd|hard)\b/g,re2=/\b(ssd|nvme|m ?\.?2|hdd|hard(?: disk)?)\s?:?\s?(\d{1,4}(?:[.,]\d)?)\s?(tb|gb|t|g)\b/g;
    while((m=re1.exec(t1)))cands.push({num:m[1],unit:m[2],type:m[3]});
    while((m=re2.exec(t1)))cands.push({num:m[2],unit:m[3],type:m[1]});
    for(const c of cands){
      let gb=Number(String(c.num).replace(",","."));
      if(/^t/.test(c.unit))gb*=1000;
      if(gb<60)continue;
      return {type:/nvme|m ?\.?2/.test(c.type)?"NVME":/ssd/.test(c.type)?"SSD":"HDD",gb};
    }
    return null;
  }
  function findStorage(t1){
    const ordered=pcStorage(t1);
    if(ordered)return ordered;
    if(/\b(gt|gtx|rtx|rx|ryzen|core|intel|geforce|radeon)\b/.test(t1)&&/\b(ssd|nvme|hdd)\b/.test(t1))return {type:/nvme/.test(t1)?"NVME":/ssd/.test(t1)?"SSD":"HDD",gb:0};
    const m=t1.match(/\b(\d{1,4}(?:[.,]\d)?)\s?(tb|gb|t|g)\b/);
    const nvme=/\b(nvme|m ?\.?2)\b/.test(t1),ssd=/\bssd\b/.test(t1),hdd=/\b(hdd|hard disk|hard|disk)\b/.test(t1)&&!ssd&&!nvme;
    if(!(nvme||ssd||hdd))return null;
    if(!m)return {type:nvme?"NVME":ssd?"SSD":"HDD",gb:0};
    let gb=Number(String(m[1]).replace(",","."));
    if(/^t/.test(m[2]))gb*=1000;
    if(gb<16&&!/^t/.test(m[2]))gb=0;
    return {type:nvme?"NVME":ssd?"SSD":"HDD",gb};
  }
  function findPsu(t1){
    const w=t1.match(/\b(\d{3,4})\s?w\b/);
    if(!w)return null;
    if(!hasAny(t1,KEYWORDS.psuWords)&&!/\b(napajanje|psu)\b/.test(t1))return null;
    const gold=/\bgold\b/.test(t1),plat=/\bplatinum|titanium\b/.test(t1),bronze=/\bbronze|bronza\b/.test(t1),white=/\b80\s?\+?\s?(white|plus)\b/.test(t1);
    return {watts:Number(w[1]),quality:plat?1.6:gold?1.35:bronze?1.05:white?0.85:0.8};
  }

  /* ---------- valuation ---------- */
  function seedKey(s){return cpuKey(s)}
  const SEED_INDEX={gpu:null,cpu:null};
  function seedIndex(){
    if(SEED_INDEX.gpu)return SEED_INDEX;
    SEED_INDEX.gpu={};SEED_INDEX.cpu={};
    Object.keys(SEED_GPU).forEach(k=>{SEED_INDEX.gpu[fold(k).replace(/[^a-z0-9]/g,"")]=SEED_GPU[k]});
    Object.keys(SEED_CPU).forEach(k=>{SEED_INDEX.cpu[seedKey(k)]=SEED_CPU[k]});
    return SEED_INDEX;
  }
  function monotoneCurve(points){
    const sorted=points.slice().sort((a,b)=>a[0]-b[0]);
    const out=[];sorted.forEach(p=>{const last=out[out.length-1];if(last&&last[0]===p[0]){last[1]=(last[1]+p[1])/2}else out.push([p[0],p[1]])});
    for(let i=1;i<out.length;i++)if(out[i][1]<out[i-1][1])out[i][1]=out[i-1][1];
    return out;
  }
  function curveValue(curve,score){
    if(!curve||!curve.length||score==null)return null;
    if(score<=curve[0][0])return curve[0][1]*Math.max(0.3,score/Math.max(curve[0][0],1));
    for(let i=1;i<curve.length;i++){
      if(score<=curve[i][0]){const a=curve[i-1],b=curve[i],f=(score-a[0])/Math.max(b[0]-a[0],1e-9);return a[1]+(b[1]-a[1])*f}
    }
    const a=curve[curve.length-2]||curve[0],b=curve[curve.length-1];
    return b[1]+(b[1]-a[1])*((score-b[0])/Math.max(b[0]-a[0],1))*0.6;
  }
  function buildCurves(cat){
    const gp=[],cp=[];
    const sg=seedIndex();
    ((cat&&cat.gpus)||[]).forEach(g=>{const k=fold(g.model).replace(/[^a-z0-9]/g,"");if(sg.gpu[k]!=null&&isFinite(Number(g.overall)))gp.push([Number(g.overall),sg.gpu[k]])});
    ((cat&&cat.cpus)||[]).forEach(c=>{const k=seedKey(c.model);if(sg.cpu[k]!=null&&isFinite(Number(c.overall)))cp.push([Number(c.overall),sg.cpu[k]])});
    return {gpu:monotoneCurve(gp),cpu:monotoneCurve(cp)};
  }

  function valueComponent(comp,ctx){
    const user=ctx.userPrices||{};
    const key=comp.key;
    if(key&&user[key]!=null&&isFinite(Number(user[key])))return {eur:Number(user[key]),basis:"USER",quality:1};
    const sg=seedIndex();
    if(comp.legacy&&comp.seedEur!=null)return {eur:comp.seedEur,basis:"SEED",quality:0.8};
    if(comp.cat==="CPU"&&!comp.entry&&comp.name){
      const k=seedKey(comp.name);
      if(sg.cpu[k]!=null)return {eur:sg.cpu[k],basis:"SEED",quality:0.7};
      return null;
    }
    if(comp.cat==="GPU"&&comp.entry){
      const k=fold(comp.entry.model).replace(/[^a-z0-9]/g,"");
      if(sg.gpu[k]!=null)return {eur:sg.gpu[k],basis:"SEED",quality:1};
      const v=curveValue(ctx.curves.gpu,Number(comp.entry.overall));
      if(v!=null)return {eur:Math.max(8,v),basis:"CURVE",quality:0.75};
    }
    if(comp.cat==="CPU"&&comp.entry){
      const k=seedKey(comp.entry.model);
      if(sg.cpu[k]!=null)return {eur:sg.cpu[k],basis:"SEED",quality:1};
      const v=curveValue(ctx.curves.cpu,Number(comp.entry.overall));
      if(v!=null)return {eur:Math.max(8,v),basis:"CURVE",quality:0.75};
    }
    if(comp.cat==="MOBO"){
      const v=MOBO_CHIPSET_EUR[String(comp.chipset||"").toLowerCase()];
      if(v!=null)return {eur:v,basis:"RULE",quality:0.7};
    }
    if(comp.cat==="RAM"&&comp.total){
      const per=RAM_EUR_PER_GB[comp.ddr]||RAM_EUR_PER_GB[4];
      let v=Math.max(6,comp.total*per);
      if(comp.speed>=3200&&comp.ddr===4)v*=1.1;
      return {eur:v,basis:"RULE",quality:0.7};
    }
    if(comp.cat==="STORAGE"&&comp.gb){
      const per={HDD:0.022,SSD:0.07,NVME:0.085}[comp.type]||0.07,floor={HDD:8,SSD:10,NVME:12}[comp.type]||10;
      return {eur:Math.max(floor,comp.gb*per),basis:"RULE",quality:0.65};
    }
    if(comp.cat==="PSU"&&comp.watts){
      let base=PSU_EUR[0][1];
      for(const [w,e] of PSU_EUR)if(comp.watts>=w)base=e;
      return {eur:base*(comp.quality||0.8),basis:"RULE",quality:0.5};
    }
    if(comp.cat==="CASE")return {eur:20,basis:"RULE",quality:0.4};
    if(comp.cat==="COOLER")return {eur:15,basis:"RULE",quality:0.4};
    return null;
  }

  /* ---------- identification ---------- */
  function identify(ad,ctx){
    const title=String(ad.title||"");
    const desc=String(ad.desc||"");
    const t1=n1(title),t2=n2(title);
    const d1=n1(desc),d2=n2(desc);
    const f1=t1+" "+d1,f2=t2+" "+d2;
    const flags=[];
    const cat=ctx.catalog;
    const hint=ad.categoryHint||pathCategory(ad.url);
    const out={category:"UNIDENTIFIED",components:[],flags,excluded:null};

    const wantedWord=hasAny(t1,KEYWORDS.wanted.map(w=>" "+w));
    if(wantedWord&&/\b(otkup|kupujem|trazim|kupicu|kupim|otkupljujem|trazi se|potrebn\w*)\b/.test(t1.slice(0,60))){out.category="WANTED";out.excluded="WANTED";return out}
    if(hasAny(t1,KEYWORDS.laptop.map(w=>" "+w))&&!/\bza desktop\b/.test(t1)){out.category="LAPTOP";out.excluded="LAPTOP";return out}
    const exRules=((ctx.gpuRules&&ctx.gpuRules.excluded_variant_patterns)||[]).map(x=>{try{return new RegExp(String(x).replace(/\\b/g,"\\b"),"i")}catch(_e){return null}}).filter(Boolean);
    const rawT=fold(title);
    if(EXCLUDED_GPU_RE.some(re=>re.test(t2))||exRules.some(re=>re.test(rawT))||/\b(quadro|tesla|rtx a\d{3,4}|max-?q|firepro|radeon pro)\b/.test(fold(desc).slice(0,160))&&/\b(grafi|gpu|kartic|vga)/.test(t1)&&!findGpuQuick(t2,cat)){out.category="LAPTOP";out.excluded="MOBILE_OR_PRO_GPU";return out}
    if(MINING_ONLY_RE.some(re=>re.test(t2))){out.category="GPU";out.excluded="MINING_ONLY";return out}
    if(PARTS_ONLY_RE.some(re=>re.test(t1))&&(/\b(gpu|kartic|vga|geforce|radeon|rtx|gtx|rx|gt)\b/.test(t1)||findGpuQuick(t2,cat))){out.category="GPU";out.excluded="PARTS_ONLY";return out}
    if(hasAny(t1,KEYWORDS.service.map(w=>" "+w))&&!/\bkartica\b/.test(t1)&&!findGpuQuick(t2,cat)){out.category="SERVICE";out.excluded="SERVICE";return out}

    const defectWord=(function(){
      let s=f1;KEYWORDS.positive.forEach(p=>{s=s.split(" "+p).join(" ")});
      return hasAny(s,KEYWORDS.defect);
    })();
    if(defectWord)flags.push("DEFECT");
    if(hasAny(f1,KEYWORDS.mining.map(w=>" "+w)))flags.push("MINING");
    if(hasAny(f1,KEYWORDS.miningEdition.map(w=>" "+w))||/\bgpro ?x0[2-9]0\b|\bsapphire\b.*\bx0[2-9]0\b|\bx0[2-9]0\b.*\bsapphire\b/.test(f2))flags.push("MINING_EDITION");
    if(hasAny(f1,KEYWORDS.payFirst.map(w=>" "+w)))flags.push("PAY_FIRST");
    if(hasAny(f1,KEYWORDS.shipOnly.map(w=>" "+w)))flags.push("SHIP_ONLY");
    if(hasAny(f1,KEYWORDS.untested.map(w=>" "+w)))flags.push("UNTESTED");
    if(hasAny(f1,KEYWORDS.repaired.map(w=>" "+w)))flags.push("REPAIRED");
    if(hasAny(f1,KEYWORDS.coolingIssue.map(w=>" "+w)))flags.push("COOLING_ISSUE");
    {const q=t1.match(/(?:^|\s)([2-8]) ?x (?=[a-z])/)||t1.match(/\sx ?([2-8])\s/)||t1.match(/\b([2-8]) ?(?:kom|komada)\b/)||t1.match(/\b(dve|dva|tri|cetiri)\s+(?:kartic|graficn|graficke|rame|memorij)/);
     if(q){const w={dve:2,dva:2,tri:3,cetiri:4}[q[1]];out.qty=w||Number(q[1])}
     if(/\b(po komadu|po kom|po kartici|po jednoj|svaka|svaku|\/ ?kom|komad)\b/.test(f1)&&/\bpo (komadu|kom|kartici)\b|\bcena po\b|\bsvaka\b/.test(f1)){out.perUnit=true;out.qty=0}
     if(/\b2048 ?sp\b/.test(f1+" "+f2))flags.push("CUT_DOWN")}
    if(hasAny(t1,KEYWORDS.swap.map(w=>" "+w)))flags.push("SWAP");
    if(/\b(kutij\w*)\b/.test(t1)&&/^ ?(kutij\w*|prazna kutija|box)\b/.test(t1))out.accessoryBox=true;

    const cpu=findCpu(t1,t2,cat,hint,f1);
    const gpu=findGpu(t2,cat,ctx.gpuRules,cpu?null:hint)||(hint==="GPU"&&!cpu?findGpu(n2(slugTitle(ad.url)),cat,ctx.gpuRules,hint):null);
    const mobo=findMobo(t1,cat);
    {
      const segs=title.split(/\s*[\/|]\s*/).filter(x=>/\d{3,4}/.test(x)&&!/\b(ryzen|core|i[3579]|ssd|nvme|hdd|ddr\d?|gb|tb|mhz|w)\b/i.test(x.replace(/\b(rtx|gtx|rx) ?\d+ ?(gb|g)\b/ig,""))).length;
      if(segs>=3&&!cpu&&!hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w))&&(gpu||/\b(kartic|graficke|rtx|gtx|rx)\b/.test(t1))){out.category="DEALER_LIST";out.dealer=segs;flags.push("DEALER_LIST");out.components=[];return out}
    }
    if(gpu&&gpu.ambiguous){const g3=findGpu(f2,cat,ctx.gpuRules,null);if(g3&&g3.fam===gpu.fam&&!g3.ambiguous)Object.assign(gpu,g3)}
    const legacy=(!gpu&&!cpu)?(findLegacyGpu(t2)||findLegacyGpu(t1)):null;
    const gpuMarker=/\b(gt|gtx|rtx|rx|gts|geforce|radeon|nvidia|vga|gddr ?[56]x?|gv ?n ?\d{3,4}|grafi\w*)\b/.test(t1);
    let ram=(gpu||legacy)?null:findRam(t1,t2);
    if(ram&&gpuMarker&&!hasAny(t1,KEYWORDS.ramWords.map(w=>" "+w+" ")))ram=null;
    const sto=findStorage(t1);
    const psu=findPsu(t1);
    const comps=[];

    if(gpu){
      const e=gpu.entry;
      comps.push({cat:"GPU",name:e.model,entry:e,score:Number(e.overall)||Number(e.pn_score)||Number(e.score)||0,tier:tierName(e,Number(e.overall)||Number(e.score)),key:"gpu:"+fold(e.model).replace(/[^a-z0-9]/g,""),ambiguous:gpu.ambiguous,alts:gpu.alts,pos:gpu.pos,multi:gpu.multiFamilies,vramMismatch:gpu.vramMismatch,vramClaimed:gpu.vramClaimed});
    }
    if(!gpu&&legacy)comps.push({cat:"GPU",name:legacy.name,entry:null,legacy:true,seedEur:legacy.eur,score:3,tier:"POOR",key:"gpu:legacy:"+fold(legacy.name).replace(/[^a-z0-9]/g,""),pos:legacy.pos});
    if(gpu&&gpu.multiFamilies&&gpu.multiFamilies.length&&/\+|&| i /.test(title.toLowerCase())){
      const halves=title.split(/\s*\+\s*|\s+&\s+|\s+i\s+/i).map(h=>findGpu(n2(h),cat,ctx.gpuRules,null)).filter(Boolean);
      const g2=halves.length>=2?halves.find(h=>h.fam!==halves[0].fam):null;
      if(g2){
        const g1=halves[0],e1=g1.entry,c0=comps.find(c=>c.cat==="GPU");
        if(c0){c0.entry=e1;c0.name=e1.model;c0.score=Number(e1.overall)||Number(e1.pn_score)||Number(e1.score)||0;c0.tier=tierName(e1,c0.score);c0.key="gpu:"+fold(e1.model).replace(/[^a-z0-9]/g,"");c0.ambiguous=g1.ambiguous;c0.alts=g1.alts}
        const e2=g2.entry;comps.push({cat:"GPU",name:e2.model,entry:e2,score:Number(e2.overall)||Number(e2.pn_score)||Number(e2.score)||0,tier:tierName(e2,Number(e2.overall)||Number(e2.score)),key:"gpu:"+fold(e2.model).replace(/[^a-z0-9]/g,""),ambiguous:g2.ambiguous,alts:g2.alts,pos:g2.pos+1});out.multiOffer=true}
    }
    if(cpu){
      if(cpu.entry){const e=cpu.entry;comps.push({cat:"CPU",name:e.model,entry:e,score:Number(e.overall)||0,tier:tierName(e,Number(e.overall),CPU_TIER_MAX),key:"cpu:"+seedKey(e.model),approx:cpu.approx,pos:cpu.pos})}
      else comps.push({cat:"CPU",name:cpu.rawName,entry:null,score:null,tier:null,unidentified:true,key:null,pos:cpu.pos});
    }
    if(mobo&&(mobo.moboWord||mobo.brand||!gpu))comps.push({cat:"MOBO",name:mobo.raw+" board",chipset:mobo.chipset,score:mobo.score,tier:mobo.score!=null?tierOf(mobo.score,CPU_TIER_MAX):null,key:"mobo:"+mobo.chipset.toLowerCase(),pos:mobo.pos});
    if(ram&&ram.total&&(ram.ddr||!gpu&&!cpu))comps.push(ramComponent(ram));
    if(sto&&sto.gb&&(!gpu||sto.gb))comps.push({cat:"STORAGE",name:sto.type+" "+(sto.gb>=1000?(sto.gb/1000)+"TB":sto.gb+"GB"),type:sto.type,gb:sto.gb,score:{HDD:8,SSD:30,NVME:55}[sto.type],tier:tierOf({HDD:8,SSD:30,NVME:55}[sto.type]),key:"sto:"+sto.type.toLowerCase(),pos:900});
    if(psu&&!gpu&&!cpu)comps.push({cat:"PSU",name:psu.watts+"W PSU",watts:psu.watts,quality:psu.quality,score:null,tier:null,key:"psu:"+psu.watts,pos:900});
    if(!comps.length){
      if(hasAny(t1,KEYWORDS.caseWords.map(w=>" "+w)))comps.push({cat:"CASE",name:"PC case",score:null,tier:null,key:"case",pos:0});
      else if(hasAny(t1,KEYWORDS.coolerWords.map(w=>" "+w)))comps.push({cat:"COOLER",name:"CPU cooler",score:null,tier:null,key:"cooler",pos:0});
    }
    comps.sort((a,b)=>(a.pos||0)-(b.pos||0));
    out.components=comps;

    const pcWord=hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w));
    const bigSet=comps.some(c=>c.cat==="GPU")&&comps.some(c=>c.cat==="CPU");
    if(bigSet||(pcWord&&comps.length>=2))out.category="FULL_PC";
    else if(comps.length>=2)out.category="BUNDLE";
    else if(comps.length===1)out.category=comps[0].cat;
    if(out.category==="FULL_PC"||out.category==="BUNDLE"){
      const extra=[];
      const dRam=ram||findRam(d1,d2),dSto=sto||findStorage(d1);
      if(!comps.some(c=>c.cat==="RAM")){const r=pcRam(f1)||(()=>{const q=findRam(f1,f2);return q&&q.ddr?q:null})();if(r&&r.total)extra.push(ramComponent(r.ddr?r:Object.assign({},r,{ddr:4})));else{
        const vrams=comps.filter(c=>c.cat==="GPU").map(c=>{const m=String(c.name).match(/(\d+)GB/);return m?Number(m[1]):0});
        let g,rg=/\b(\d{1,3}) ?gb\b/g,pick=0;
        while((g=rg.exec(f1))){const n=Number(g[1]);const pre=f1.slice(Math.max(0,g.index-6),g.index);const post=f1.slice(g.index+g[0].length,g.index+g[0].length+8);if(out.category==="FULL_PC"&&vrams.indexOf(n)<0&&[4,8,12,16,24,32,48,64,128].indexOf(n)>=0&&!/(ssd|nvme|hdd) $/.test(pre)&&!(n>=120&&/^ ?(ssd|nvme|hdd)/.test(post))){pick=n;break}}
        if(pick){extra.push(ramComponent({ddr:4,total:pick,sticks:1,speed:0}));flags.push("RAM_GUESSED")}
      }}
      if(!comps.some(c=>c.cat==="PSU")){const pw=findPsu(f1);if(pw&&pw.watts)extra.push({cat:"PSU",name:pw.watts+"W PSU",watts:pw.watts,quality:pw.quality,score:null,tier:null,key:"psu:"+pw.watts,pos:900})}
      if(!comps.some(c=>c.cat==="STORAGE")){const s=findStorage(f1);if(s&&s.gb)extra.push({cat:"STORAGE",name:s.type+" "+(s.gb>=1000?(s.gb/1000)+"TB":s.gb+"GB"),type:s.type,gb:s.gb,score:{HDD:8,SSD:30,NVME:55}[s.type],tier:tierOf({HDD:8,SSD:30,NVME:55}[s.type]),key:"sto:"+s.type.toLowerCase(),pos:901})}
      void dRam;void dSto;
      out.components=comps.concat(extra);
      if(!out.components.some(c=>c.cat==="GPU"&&c.entry)||!out.components.some(c=>c.cat==="CPU"&&c.entry)){}
    }
    if(!comps.length&&hint){
      const hintCat=hint==="LAPTOP"?null:hint;
      if(hintCat){out.category="UNIDENTIFIED";out.hint=hintCat}
    }
    if(!comps.length&&gpu===null&&hint==="GPU")out.hint="GPU";
    return out;
  }
  function idxFamilies(t2,cat){const idx=buildIndex(cat);return idx.gpuFamKeys.filter(f=>t2.indexOf(" "+f+" ")>=0&&!idx.gpuFamKeys.some(g=>g!==f&&g.length>f.length&&g.indexOf(f)>=0&&t2.indexOf(" "+g+" ")>=0))}
  function findGpuQuick(t2,cat){const idx=buildIndex(cat);return idx.gpuFamKeys.some(f=>t2.indexOf(" "+f+" ")>=0)}
  function ramComponent(r){
    let score=null,tier=null;
    try{
      if(typeof ramRating==="function"){const rr=ramRating({totalCapacity:r.total,speed:r.speed||({3:1600,4:2666,5:4800}[r.ddr]||2400),casLatency:0,moduleCount:r.sticks||1});if(rr&&isFinite(rr.overall)){score=rr.overall;tier=PN_TIER_NAME(rr)}}
    }catch(_e){}
    if(score==null){score=Math.min(100,Math.round(r.total*2.2));tier=tierOf(score)}
    return {cat:"RAM",name:(r.sticks>1?r.sticks+"x"+Math.round(r.total/r.sticks):r.total)+"GB "+(r.ddr?"DDR"+r.ddr:"RAM")+(r.speed?" "+r.speed:""),ddr:r.ddr,total:r.total,sticks:r.sticks,speed:r.speed,score,tier,key:"ram:ddr"+r.ddr+":"+r.total,pos:800};
  }
  function PN_TIER_NAME(rr){
    if(rr&&typeof rr.tier==="string")return rr.tier;
    if(rr&&rr.tierIndex!=null&&typeof PN_GEAR_TIERS!=="undefined")return PN_GEAR_TIERS[rr.tierIndex];
    return tierOf(rr&&rr.overall);
  }

  /* ---------- analysis ---------- */
  function gradeFor(ratio,savingEur,tierName,opts){
    let g;
    if(ratio<=0.60)g="GOD";else if(ratio<=0.75)g="S";else if(ratio<=0.90)g="A";else if(ratio<=1.12)g="B";else g="JUNK";
    const cap=(g0,max)=>(GRADE_RANK[g0]<GRADE_RANK[max]?max:g0);
    if(savingEur<10)g=cap(g,"B");
    else if(savingEur<25)g=cap(g,"A");
    else if(savingEur<50)g=cap(g,"S");
    if((tierName==="POOR")&&savingEur<40)g=cap(g,"B");
    if(opts&&opts.suspicious)g=cap(g,"A");
    return g;
  }

  function analyze(parsedOrAds,opts){
    opts=opts||{};
    const ads=Array.isArray(parsedOrAds)?parsedOrAds:(parsedOrAds&&parsedOrAds.ads)||[];
    const cat=catalogOf(opts);
    const ctx={catalog:cat,gpuRules:opts.gpuRules||null,userPrices:opts.userPrices||{},curves:buildCurves(cat),memory:opts.memory||null};
    const rows=ads.map(ad=>{
      const price=ad.priceRaw?parseMoney(ad.priceRaw):null;
      const idn=identify(ad,ctx);
      return {ad,price,idn};
    });
    const comps={};
    rows.forEach(r=>{
      const idn=r.idn;
      if(idn.excluded||idn.components.length!==1)return;
      const c=idn.components[0];
      if(!c.key||!r.price||r.price.amount==null||!r.price.rsd||idn.flags.indexOf("DEFECT")>=0||idn.accessoryBox)return;
      (comps[c.key]=comps[c.key]||[]).push(r.price.rsd);
    });
    const results=[],excluded=[];
    rows.forEach(r=>{
      const {ad,price,idn}=r;
      const base={id:ad.id||null,url:ad.url||"",title:ad.title||"",location:ad.location||"",age:ad.age||"",sponsored:!!ad.sponsored,priceRaw:ad.priceRaw||"",priceRsd:price&&price.rsd!=null?price.rsd:null,priceCurrency:price&&price.currency||null,flags:idn.flags.slice(),category:idn.category,duplicates:ad.duplicates||0,urlOnly:!!ad.urlOnly};
      if(idn.excluded){
        excluded.push(Object.assign(base,{grade:null,excluded:idn.excluded,verdict:excludeReason(idn.excluded)}));
        return;
      }
      if(ad.priceInline)base.flags.push("PRICE_IN_TEXT");
      const comp=idn.components;
      const hardwareName=comp.length?comp.map(c=>c.name).join(" + "):(ad.title||"Unknown hardware");
      base.hardwareName=hardwareName;
      base.components=comp.map(c=>({cat:c.cat,name:c.name,score:c.score,tier:c.tier,ambiguous:!!c.ambiguous,unidentified:!!c.unidentified}));
      let power=null,tier=null;
      const gp=comp.find(c=>c.cat==="GPU"&&c.entry),cp=comp.find(c=>c.cat==="CPU"&&c.entry),mb=comp.find(c=>c.cat==="MOBO"&&c.score!=null);
      if(idn.category==="FULL_PC"||idn.category==="BUNDLE"){
        const W={gpu:.55,cpu:.30,mobo:.15};
        let num=0,den=0;
        if(gp){num+=gp.score*W.gpu;den+=W.gpu}
        if(cp){num+=cp.score*W.cpu;den+=W.cpu}
        if(mb&&(gp||cp)){num+=mb.score*W.mobo;den+=W.mobo}
        if(den>0){power=Math.round(num/den);tier=tierOf(power)}
        else if(comp.some(c=>c.score!=null)){const best=comp.filter(c=>c.score!=null).sort((a,b)=>b.score-a.score)[0];power=best.score;tier=best.tier}
      }else if(comp.length===1){power=comp[0].score!=null?Math.round(comp[0].score):null;tier=comp[0].tier||null}
      base.power=power;base.tier=tier;

      if(comp.some(c=>c.unidentified)||!comp.length){
        base.flags.push(comp.length?"UNKNOWN_MODEL":"UNIDENTIFIED");
      }
      if(comp.some(c=>c.ambiguous))base.flags.push("AMBIGUOUS_VARIANT");
      if(comp.some(c=>c.approx))base.flags.push("VARIANT_APPROX");
      if(!idn.multiOffer&&comp.some(c=>c.multi&&c.multi.length))base.flags.push("MULTI_MODEL_TITLE");
      if(comp.length===1&&comp.some(c=>c.vramMismatch))base.flags.push("VRAM_MISMATCH");
      if(idn.category==="FULL_PC")base.flags.push("FULL_PC");
      if(idn.category==="BUNDLE")base.flags.push("BUNDLE");
      if(idn.accessoryBox)base.flags.push("BOX_ONLY");

      const unpriced=!price||price.amount==null||price.unpriced;
      if(unpriced)base.flags.push("UNPRICED");
      if(price&&price.free)base.flags.push("FREE");

      const parts=[];
      let marketEur=0,quality=1,valuedAll=comp.length>0,basisSet={};
      comp.forEach(c=>{
        const v=valueComponent(c,ctx);
        if(!v){valuedAll=false;return}
        let eur=v.eur,basis=v.basis;
        const sw=comps[c.key];
        if(comp.length===1&&sw&&sw.length>=4&&basis!=="USER"){
          const ref=median(sw)/FX_EUR_RSD;
          /* Asking prices run above what cards really sell for, so they may lower a value but never raise it. */
          if(ref<eur){const w=sw.length>=6?(basis==="CURVE"||basis==="RULE"?0.7:0.5):(basis==="CURVE"||basis==="RULE"?0.6:0.3);eur=eur*(1-w)+ref*w;basis=basis+"+SWEEP"}
          base.comparables=sw.length;
        }
        {const mm=comp.length===1&&c.key&&ctx.memory&&ctx.memory[c.key];
         /* Remembered asking prices may only pull a value down, like the sweep itself; pinned values are never touched. */
         if(mm&&mm.n>=8&&basis.indexOf("USER")<0&&mm.eur<eur){eur=eur*0.75+mm.eur*0.25;basis=basis+"+MEMORY";base.memoryN=mm.n}}
        parts.push({cat:c.cat,name:c.name,eur,basis,key:c.key});
        marketEur+=eur;quality=Math.min(quality,v.quality);basisSet[basis]=1;
      });
      if(idn.category==="FULL_PC"&&parts.length){
        const fixed=comp.some(c=>c.cat==="MOBO")?0:35;
        const extras=(comp.some(c=>c.cat==="PSU")?0:18)+(comp.some(c=>c.cat==="CASE")?0:15);
        marketEur=(marketEur+fixed+extras)*1.12;quality=Math.min(quality,0.7);basisSet.RULE=1;
        if(!parts.some(p=>p.cat==="RAM"))base.flags.push("RAM_UNKNOWN");
        if(!parts.some(p=>p.cat==="STORAGE"))base.flags.push("STORAGE_UNKNOWN");
      }
      if(idn.category==="BUNDLE")quality=Math.min(quality,0.85);
      if(base.flags.indexOf("DEFECT")>=0)marketEur*=0.35;
      if(base.flags.indexOf("MINING")>=0)marketEur*=0.92;
      if(base.flags.indexOf("MINING_EDITION")>=0)marketEur*=0.65;
      if(base.flags.indexOf("CUT_DOWN")>=0)marketEur*=0.85;
      if(idn.perUnit)base.flags.push("PER_UNIT");
      if(idn.qty>1&&comp.length===1&&idn.category!=="FULL_PC"){marketEur*=idn.qty;base.qty=idn.qty;base.flags.push("MULTI_QTY")}
      if(comp.some(c=>c.ambiguous)&&base.flags.indexOf("DEFECT")<0){/* conservative variant already chosen */}
      base.marketRsd=valuedAll&&parts.length?round(eurToRsd(marketEur)):null;
      base.valueBasis=Object.keys(basisSet).join(" ");
      base.valueParts=parts.map(p=>({cat:p.cat,name:p.name,rsd:round(eurToRsd(p.eur)),basis:p.basis,key:p.key}));
      if(!valuedAll&&parts.length&&comp.length>parts.length)base.flags.push("PARTIAL_VALUE");

      if(idn.accessoryBox){
        base.grade="JUNK";base.ratio=null;base.saving=null;base.verdict="Box only. Not the hardware itself.";base.score=-1;results.push(base);return;
      }
      if(idn.category==="DEALER_LIST"){
        base.hardwareName=(ad.title||"Dealer listing");base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;
        base.verdict="Dealer listing with "+idn.dealer+" different cards. The price is probably the cheapest one. Open the ad.";
        results.push(base);return;
      }
      if(unpriced||base.marketRsd==null||base.priceRsd==null||base.marketRsd<=0){
        base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;
        base.verdict=unpricedVerdict(base,unpriced);
        results.push(base);return;
      }
      const ratio=base.priceRsd/base.marketRsd;
      const savingRsd=base.marketRsd-base.priceRsd;
      const savingEur=savingRsd/FX_EUR_RSD;
      const implausible=ratio<0.12&&base.marketRsd>=eurToRsd(25);
      const suspicious=ratio<0.35;
      base.ratio=ratio;base.saving=round(savingRsd);
      if(implausible){
        base.flags.push("PRICE_IMPLAUSIBLE");base.grade="JUNK";base.score=-1;
        base.verdict="Asking "+fmtRsd(base.priceRsd)+" for hardware worth about "+fmtRsd(base.marketRsd)+". Not credible: box, accessory or typo. Check the ad.";
        results.push(base);return;
      }
      if(suspicious)base.flags.push("TOO_CHEAP");
      const riskCap=["PAY_FIRST","SHIP_ONLY","UNTESTED","REPAIRED","COOLING_ISSUE","MINING_EDITION"].some(f=>base.flags.indexOf(f)>=0);
      let grade=gradeFor(ratio,savingEur,tier,{suspicious:suspicious||riskCap});
      if(base.flags.indexOf("DEFECT")>=0&&GRADE_RANK[grade]<GRADE_RANK.B)grade="B";
      if(quality<0.6&&GRADE_RANK[grade]<GRADE_RANK.A)grade="A";
      base.grade=grade;
      if(comp.some(c=>c.ambiguous&&c.alts&&c.alts.length)){
        const best=comp.find(c=>c.ambiguous);
        const altMarket=valueComponent(Object.assign({},best,{entry:best.alts[best.alts.length-1],key:null}),ctx);
        if(altMarket){
          const altRatio=base.priceRsd/(base.marketRsd+eurToRsd(altMarket.eur-(parts.find(p=>p.cat===best.cat)||{eur:0}).eur));
          base.altGrade=gradeFor(altRatio,(base.marketRsd-base.priceRsd)/FX_EUR_RSD+(altMarket.eur-(parts.find(p=>p.cat===best.cat)||{eur:0}).eur),tierName(best.alts[best.alts.length-1],Number(best.alts[best.alts.length-1].overall),null)||tier,{suspicious:altRatio<0.35});
          base.altName=best.alts[best.alts.length-1].model;
        }
      }
      const powerFactor=0.6+(power!=null?power:30)/125;
      base.score=Math.round(savingEur*powerFactor*quality*100)/100;
      base.confidence=confidenceOf(base,quality);
      base.verdict=verdictFor(base,savingRsd);
      results.push(base);
    });
    results.sort(compareResults);
    const summary=summarize(results,excluded,ads.length);
    return {results,excluded,summary};
  }
  function confidenceOf(base,quality){
    let c=quality;
    if(base.flags.indexOf("AMBIGUOUS_VARIANT")>=0)c*=0.8;
    if(base.flags.indexOf("MULTI_MODEL_TITLE")>=0)c*=0.9;
    if(base.flags.indexOf("PARTIAL_VALUE")>=0||base.flags.indexOf("RAM_UNKNOWN")>=0)c*=0.85;
    return c>=0.85?"HIGH":c>=0.62?"MEDIUM":"LOW";
  }
  function excludeReason(code){
    return {WANTED:"Buy-wanted ad, not for sale.",LAPTOP:"Laptop or mobile part. BLOODWORKS is desktop only.",MOBILE_OR_PRO_GPU:"Mobile or workstation GPU. Excluded by the GPU rules.",SERVICE:"Service ad, not hardware.",PARTS_ONLY:"Donor board or parts only. Not a working card.",MINING_ONLY:"Mining-only card without display output. Not a desktop gaming card."}[code]||"Excluded.";
  }
  function fmtRsd(v){return v==null?"—":Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g,".")+" din"}
  function unpricedVerdict(base,unpriced){
    if(unpriced&&base.urlOnly)return "Link recognised, no price. Paste the page text to price it.";
    if(unpriced)return "No price shown. Contact the seller to price it.";
    if(!base.components.length)return "Hardware not recognised. Needs a human look.";
    if(base.components.some(c=>c.unidentified))return "Model not in the catalogs. Needs a human look.";
    return "Not enough known to value this. Needs a human look.";
  }
  function verdictFor(b,savingRsd){
    const pct=Math.round(Math.abs(1-b.ratio)*100);
    const dir=b.ratio<=1?pct+"% under":pct+"% over";
    let s="Asking "+fmtRsd(b.priceRsd)+" vs about "+fmtRsd(b.marketRsd)+" ("+dir+")";
    if(savingRsd>0)s+=", saves about "+fmtRsd(savingRsd);else s+=", about "+fmtRsd(-savingRsd)+" above value";
    s+=".";
    if(b.flags.indexOf("DEFECT")>=0)s+=" Stated defect; valued as parts.";
    if(b.flags.indexOf("TOO_CHEAP")>=0)s+=" Suspiciously cheap, verify before trusting.";
    if(b.flags.indexOf("AMBIGUOUS_VARIANT")>=0&&b.altGrade&&b.altGrade!==b.grade)s+=" Variant unclear; if "+b.altName+" it grades "+b.altGrade+".";
    else if(b.flags.indexOf("AMBIGUOUS_VARIANT")>=0)s+=" Variant not stated; valued as the cheaper one.";
    if(b.flags.indexOf("VRAM_MISMATCH")>=0)s+=" Stated memory does not match any real variant.";
    if(b.flags.indexOf("MINING")>=0)s+=" Mining mentioned.";
    if(b.flags.indexOf("CUT_DOWN")>=0)s+=" Cut-down 2048SP variant, a little slower than a normal RX 580.";
    if(b.flags.indexOf("PER_UNIT")>=0)s+=" Several units for sale; the price reads as per unit.";
    if(b.flags.indexOf("MINING_EDITION")>=0)s+=" Mining-edition board: display outputs may be missing or limited, verify before buying.";
    if(b.flags.indexOf("PAY_FIRST")>=0)s+=" Asks for payment first.";
    if(b.flags.indexOf("SHIP_ONLY")>=0)s+=" Shipping only, no in-person check.";
    if(b.flags.indexOf("UNTESTED")>=0)s+=" Seller did not test it.";
    if(b.flags.indexOf("REPAIRED")>=0)s+=" Repaired or reflowed, may fail again.";
    if(b.flags.indexOf("COOLING_ISSUE")>=0)s+=" Cooling problem mentioned.";
    if(b.flags.indexOf("MULTI_QTY")>=0)s+=" Reads as "+b.qty+" units; asking treated as the total.";
    if(b.flags.indexOf("MULTI_MODEL_TITLE")>=0)s+=" Title names several models.";
    if(b.flags.indexOf("RAM_UNKNOWN")>=0)s+=" RAM not stated.";
    return s;
  }
  function compareResults(a,b){
    const ga=GRADE_RANK[a.grade],gb=GRADE_RANK[b.grade];
    if(ga!==gb)return ga-gb;
    return (b.score||0)-(a.score||0);
  }
  function summarize(results,excluded,total){
    const by={GOD:0,S:0,A:0,B:0,UNRATED:0,JUNK:0};
    results.forEach(r=>{by[r.grade]=(by[r.grade]||0)+1});
    const exBy={};excluded.forEach(e=>{exBy[e.excluded]=(exBy[e.excluded]||0)+1});
    const flagged=results.filter(r=>r.flags.some(f=>["AMBIGUOUS_VARIANT","UNKNOWN_MODEL","UNIDENTIFIED","VRAM_MISMATCH","TOO_CHEAP","MULTI_MODEL_TITLE","PARTIAL_VALUE"].indexOf(f)>=0)).length;
    return {total,graded:results.length,excluded:excluded.length,byGrade:by,excludedBy:exBy,flagged};
  }

  function sweep(input,opts){
    const parsed=parseInput(input);
    const out=analyze(parsed,opts);
    out.mode=parsed.mode;out.notes=parsed.notes||[];out.listUrls=parsed.listUrls||[];
    return out;
  }


  /* ---------- hunting memory: saved searches, watchlist, what has been seen, remembered asking prices ---------- */
  const REFRESH_ID_GAP=2000000;   /* KP ids only grow; an ad this far below the newest id is an old ad that was refreshed */
  const SEEN_CAP=2500,MEMORY_SAMPLES=40,HISTORY_CAP=30;
  function emptyHunt(){return {v:1,u:0,hunts:{},watch:{},seen:{},memory:{},prices:{},settings:{v:{hideJunk:true,maxEur:null,minGrade:"",resalePct:90,costRsd:500},u:0},maxId:0,sweeps:0,lastSweep:""}}
  function numId(id){const n=Number(id);return isFinite(n)&&n>0?n:0}
  function isRefreshed(id,maxId){const n=numId(id);return !!(n&&maxId&&n<maxId-REFRESH_ID_GAP)}
  const ANNOTATE_SKIP=["DEFECT","DEALER_LIST","MULTI_QTY","PER_UNIT","MINING_EDITION","PAY_FIRST","SHIP_ONLY","UNTESTED","REPAIRED","COOLING_ISSUE","PRICE_IMPLAUSIBLE","TOO_CHEAP","FULL_PC","BUNDLE","AMBIGUOUS_VARIANT","UNPRICED"];
  /* Records what a sweep saw and annotates every result with: new to RADAR, old-ad-refreshed, price change. Pure; returns a new state. */
  function trackSweep(state,results,nowIso,opts){
    const st=JSON.parse(JSON.stringify(state||emptyHunt()));
    const now=nowIso||new Date().toISOString();
    const baseline=!st.sweeps;
    let maxId=st.maxId||0;
    results.forEach(r=>{const n=numId(r.id);if(n>maxId)maxId=n});
    st.maxId=maxId;
    const sum={baseline,newCount:0,refreshedCount:0,dropCount:0,riseCount:0,total:results.length};
    results.forEach(r=>{
      if(!r.id){r.track=null;return}
      const prev=st.seen[r.id];
      const t={firstSeen:prev?prev.first:now,isNew:!prev&&!baseline,refreshed:isRefreshed(r.id,maxId),drop:null,rise:null};
      if(t.isNew&&t.refreshed){t.isNew=false;t.refreshedNew=true}
      if(prev&&prev.price&&r.priceRsd){
        if(r.priceRsd<prev.price*0.97&&prev.price-r.priceRsd>=100)t.drop={fromRsd:prev.price,pct:Math.round((1-r.priceRsd/prev.price)*100),since:prev.priceAt||prev.first};
        else if(r.priceRsd>prev.price*1.03&&r.priceRsd-prev.price>=100)t.rise={fromRsd:prev.price,pct:Math.round((r.priceRsd/prev.price-1)*100)};
      }
      if(t.isNew)sum.newCount++;
      if(t.refreshed&&(!prev))sum.refreshedCount++;
      if(t.drop)sum.dropCount++;if(t.rise)sum.riseCount++;
      r.track=t;
      const changed=!prev||prev.price!==r.priceRsd;
      st.seen[r.id]={first:prev?prev.first:now,last:now,price:r.priceRsd||0,priceAt:changed?now:(prev&&prev.priceAt)||now,low:Math.min(prev&&prev.low||Infinity,r.priceRsd||Infinity)===Infinity?0:Math.min(prev&&prev.low||Infinity,r.priceRsd||Infinity),n:(prev&&prev.n||0)+1};
      /* remembered market asks: only first sightings of clean single-part ads, so re-sweeping the same ads never skews it */
      if(!prev&&r.priceRsd&&r.valueParts&&r.valueParts.length===1&&r.category!=="FULL_PC"&&r.category!=="BUNDLE"&&!(r.flags||[]).some(f=>ANNOTATE_SKIP.indexOf(f)>=0)){
        const k=r.valueParts[0].key;
        if(k){const m=st.memory[k]||(st.memory[k]={samples:[],u:0});m.samples.push(Math.round(r.priceRsd/FX_EUR_RSD*10)/10);if(m.samples.length>MEMORY_SAMPLES)m.samples=m.samples.slice(-MEMORY_SAMPLES);m.u=Date.parse(now)||Date.now()}
      }
      const w=st.watch[r.id];
      if(w&&!w.removed){
        if(w.price!==r.priceRsd){w.history=(w.history||[]).concat([[now,r.priceRsd||0]]).slice(-HISTORY_CAP)}
        w.price=r.priceRsd||0;w.grade=r.grade;w.hw=r.hardwareName;w.title=r.title;w.url=r.url||w.url;w.market=r.marketRsd||0;w.lastSeen=now;w.u=Date.parse(now)||Date.now();
      }
    });
    const ids=Object.keys(st.seen);
    if(ids.length>SEEN_CAP){ids.sort((a,b)=>String(st.seen[b].last).localeCompare(String(st.seen[a].last))).slice(SEEN_CAP).forEach(i=>{if(!(st.watch[i]&&!st.watch[i].removed))delete st.seen[i]})}
    st.sweeps=(st.sweeps||0)+1;st.lastSweep=now;st.u=Date.parse(now)||Date.now();
    return {state:st,summary:sum};
  }
  function memoryView(state){
    const out={};
    const mem=(state&&state.memory)||{};
    Object.keys(mem).forEach(k=>{const m=mem[k];if(m&&m.samples&&m.samples.length>=1){const md=median(m.samples);if(md!=null)out[k]={eur:md,n:m.samples.length}}});
    return out;
  }
  const GRADE_ORDER=["GOD","S","A","B"];
  /* Expected profit if resold at resalePct of the estimated value, less a fixed per-deal cost (fees, shipping, testing). */
  function profitOf(r,settings){
    if(!r||r.marketRsd==null||r.priceRsd==null||!(r.marketRsd>0))return null;
    const pct=settings&&settings.resalePct!=null?Number(settings.resalePct):90,cost=settings&&settings.costRsd!=null?Number(settings.costRsd):500;
    return Math.round(r.marketRsd*(pct/100)-r.priceRsd-cost);
  }
  function passesFilters(r,settings){
    const s=settings||{};
    if(s.hideJunk&&r.grade==="JUNK")return false;
    if(s.minGrade&&GRADE_ORDER.indexOf(s.minGrade)>=0){
      const gi=GRADE_ORDER.indexOf(r.grade);
      if(gi<0||gi>GRADE_ORDER.indexOf(s.minGrade))return false;
    }
    if(s.maxEur!=null&&s.maxEur!==""&&isFinite(Number(s.maxEur))&&r.priceRsd!=null&&r.priceRsd>Number(s.maxEur)*FX_EUR_RSD)return false;
    return true;
  }
  /* Merge two saved hunting states (this device and the cloud copy). Newest edit wins per record; deletions are tombstones. */
  function lww(a,b){if(!a)return b;if(!b)return a;return (Number(b.u)||0)>(Number(a.u)||0)?b:a}
  function mergeHunt(a,b){
    const x=a||emptyHunt(),y=b||emptyHunt(),o=emptyHunt();
    ["hunts","watch","memory","prices"].forEach(k=>{
      const keys={};Object.keys(x[k]||{}).forEach(i=>keys[i]=1);Object.keys(y[k]||{}).forEach(i=>keys[i]=1);
      Object.keys(keys).forEach(i=>{o[k][i]=lww((x[k]||{})[i],(y[k]||{})[i])});
    });
    const ks={};Object.keys(x.seen||{}).forEach(i=>ks[i]=1);Object.keys(y.seen||{}).forEach(i=>ks[i]=1);
    Object.keys(ks).forEach(i=>{
      const p=(x.seen||{})[i],q=(y.seen||{})[i];
      if(p&&q){const lat=String(p.last)>=String(q.last)?p:q;o.seen[i]=Object.assign({},lat,{first:String(p.first)<String(q.first)?p.first:q.first})}
      else o.seen[i]=p||q;
    });
    o.settings=lww(x.settings,y.settings)||o.settings;
    o.maxId=Math.max(x.maxId||0,y.maxId||0);
    o.sweeps=Math.max(x.sweeps||0,y.sweeps||0);
    o.lastSweep=String(x.lastSweep||"")>=String(y.lastSweep||"")?x.lastSweep:y.lastSweep;
    o.u=Math.max(x.u||0,y.u||0);
    return o;
  }
  /* Newest-first KP search URL: same search, sorted by posting date. */
  function newestFirstUrl(url){
    try{
      const u=new URL(String(url));
      if(!/kupujemprodajem\.com$/i.test(u.hostname.replace(/^www\./,"")))return String(url);
      u.searchParams.set("order","posted desc");u.searchParams.delete("page");
      return u.toString().replace(/\+/g,"%20");
    }catch(_e){return String(url)}
  }
  /* Identity of a search ignoring page and sort, so a captured page can be matched to its saved hunting ground. */
  function searchKey(url){
    try{
      const u=new URL(String(url));const keep=[];
      u.searchParams.forEach((v,k)=>{if(k!=="page"&&k!=="order")keep.push(k+"="+v)});
      keep.sort();return u.pathname.replace(/\/+$/,"")+"?"+keep.join("&");
    }catch(_e){return String(url)}
  }

  const api={VERSION,GRADES,GRADE_RANK,parseInput,analyze,sweep,emptyHunt,trackSweep,memoryView,profitOf,passesFilters,mergeHunt,newestFirstUrl,searchKey,isRefreshed,REFRESH_ID_GAP,parseMoney,fold,adIdFromUrl,slugTitle,pathCategory,fmtRsd,
    seeds:{gpu:SEED_GPU,cpu:SEED_CPU,mobo:MOBO_CHIPSET_EUR},keywords:KEYWORDS,fx:FX_EUR_RSD,
    marketFor:function(compName,opts){const ctx={catalog:catalogOf(opts),userPrices:(opts&&opts.userPrices)||{}};ctx.curves=buildCurves(ctx.catalog);return ctx}};
  root.PN_RADAR_ENGINE=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);

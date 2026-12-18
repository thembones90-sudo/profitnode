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
  const FX_EUR_RSD = root.PN_FX ? root.PN_FX.EUR_RSD : require("./fx_rate_v1.js").EUR_RSD;
  /* Hardware DNA: exact models, generations and how sure a value is (radar_hwdna_v1.js). */
  const DNA = root.PN_HWDNA || (typeof require === "function" ? require("./radar_hwdna_v1.js") : null);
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
    "RX 6400 4GB":70,"RX 6500 XT 4GB":85,"RX 6500 XT 8GB":100,"RX 6600 8GB":170,"RX 6600 XT 8GB":200,"RX 6650 XT 8GB":210,"RX 6700 10GB":210,"RX 6700 XT 12GB":250,"RX 6750 GRE 10GB":245,"RX 6750 GRE 12GB":260,"RX 6750 XT 12GB":280,
    "RX 6800 16GB":320,"RX 6800 XT 16GB":380,"RX 6900 XT 16GB":440,"RX 6950 XT 16GB":480,
    "RX 7600 8GB":240,"RX 7600 XT 16GB":290,"RX 7700 XT 12GB":350,"RX 7800 XT 16GB":430,"RX 7900 GRE 16GB":500,"RX 7900 XT 20GB":620,"RX 7900 XTX 24GB":780,
    "Arc A380 6GB":70,"Arc A580 8GB":120,"Arc A750 8GB":150,"Arc A770 8GB":170,"Arc A770 16GB":190,"Arc B570 10GB":200,"Arc B580 12GB":240
  };
  const SEED_CPU = {
    "Ryzen 3 1200":25,"Ryzen 5 1600":35,"Ryzen 5 2600":45,"Ryzen 5 3600":75,"Ryzen 5 3600X":85,"Ryzen 5 5500":90,"Ryzen 5 5600":110,"Ryzen 5 5600X":125,"Ryzen 5 5600G":95,"Ryzen 5 5600GT":105,"Ryzen 5 2600X":52,"Ryzen 7 5700G":130,"Ryzen 7 5700X":150,"Ryzen 7 5800X":170,"Ryzen 7 5800X3D":280,
    "Ryzen 9 5900X":230,"Ryzen 9 5950X":300,"Ryzen 7 3700X":110,"Ryzen 7 3800X":120,"Ryzen 9 3900X":160,"Ryzen 5 7500F":100,"Ryzen 5 7600":120,"Ryzen 5 7600X":125,"Ryzen 5 9600":150,"Ryzen 5 9600X":160,"Ryzen 5 5600XT":125,"Ryzen 7 7700":230,"Ryzen 7 7800X3D":380,"Ryzen 7 9800X3D":450,
    "Core i3-6100":18,"Core i3-8100":40,"Core i3-9100F":45,"Core i5-6500":25,"Core i5-7500":28,"Core i5-8400":55,"Core i5-8500":60,"Core i5-9400F":70,"Core i5-9600K":85,"Core i5-10400F":85,"Core i5-11400F":100,"Core i5-12400F":130,
    "Core i7-6700":40,"Core i7-7700":50,"Core i7-8700":85,"Core i7-8700K":95,"Core i7-9700":110,"Core i7-10700":150,"Core i9-9900K":150,"Core i7-12700":210
  };
  const MOBO_CHIPSET_EUR = {a320:25,a520:40,b350:30,b450:45,b550:75,x370:40,x470:60,x570:110,a620:70,b650:130,b840:90,b850:160,x670:210,x870:250,h61:12,h81:15,h110:22,b150:28,h170:35,z170:55,b250:35,z270:65,h310:28,b360:38,b365:40,h370:45,z370:60,z390:90,h410:35,b460:55,z490:100,h510:45,b560:70,z590:100,h610:55,b660:90,z690:120,b760:100,z790:170};
  /* Used ATX power supply by wattage, 80 Plus Bronze class, in euros. Recalibrated 2026-12-13 from the owner's December 2026 KP power-supply
     search (radar_real_ads.json): working, named 400-735 W units were asked at about 17-34 EUR (P650B 3.000 din, Raidmax 700/735 W 4.000 din,
     MWE Gold 650 3.000 din), so the old table (650 W 38, 700 W 45, 750 W 55) sat well above the market. The value sits a little under the usual
     ask, as for every market value here. Above 750 W there were too few asks: those steps keep the old proportions. */
  const PSU_EUR = [[300,8],[400,13],[450,15],[500,17],[550,20],[600,23],[650,26],[700,29],[750,32],[850,40],[1000,55],[1200,75]];
  let CUR_YEAR = new Date().getUTCFullYear();


  const KEYWORDS = {
    defect: ["neispravn","ne radi","nije ispravn","pokvaren","kvar ","kvarom","za delove","donor","delovi","za deo","artefakt","ne pali","mrtv","bez slike","za popravku","za popravak","defekt","poluispravn","polu ispravn","ostecen","greska","ne prepoznaje","nema slike","lose","crni ekran","crn ekran","artefakat","dok se ne zagreje","sa greskom","burned","spaljen","izgoreo","dead"],
    positive: ["bez kvara","bez greske","bez problema","bez ostecenja","potpuno ispravn","ispravn","radi savrseno","radi odlicno","testiran","kao nova","kao nov","ocuvan","sa garancijom"],
    mining: ["mining","rudarenje","rudaren","rudarsk","miner"],
    payFirst: ["avans","uplata unapred","uplatu unapred","posle uplate","nakon uplate","po uplati","unapred uplat","prvo uplat","pre uplate","prvo novac"],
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
  function uniq(a){const s={},o=[];a.forEach(x=>{if(!s[x]){s[x]=1;o.push(x)}});return o}

  /* ---------- condition language (SKYNET brief 08, 09, 12) ----------
     Cues are read in context: a negation or a hedge just before the cue changes its meaning, so
     "nije popravljana" is not a repair, "nema artefakata" is not artifacting, and "ako ne radi vracam" is not a defect.
     A denial is kept as a seller claim, never as verified fact. */
  const NEG_WORDS={nije:1,nisu:1,nema:1,nemam:1,nemaju:1,bez:1,nikad:1,nikada:1,nikako:1,ni:1,niti:1,nisam:1,nista:1,nece:1,nikakav:1,nikakva:1,nikakve:1,nikakvih:1,nikakvog:1,nijedan:1,nijedna:1,nijednog:1,nijedne:1,not:1,never:1,without:1};
  const NEG_IMMEDIATE={ne:1};
  const HEDGE_WORDS={ako:1,ukoliko:1,mozda:1,eventualno:1,slucaju:1,if:1};
  const COND={
    defect:["ne ispravna","ne ispravan","rusenja sistema","igrica se samo ugasi","ne da slike","ne baca sliku","malfunction","faulty","not working","doesnt work","does not work","broken","for parts","no display","no signal","no post","artifact","neispravn","neispravan","poluispravan","ne radi","nije ispravn","nije ispravan","pokvaren","kvar","za delove","za deo","donor","delovi","artefakt","ne pali","ne dize","ne podize","ne startuje","ne butuje","ne bootuje","nema post","mrtv","bez slike","nema slike","ne daje sliku","ne daje signal","nema signala","gubi sliku","gubi signal","nestaje slika","ne prolazi test","za popravku","za popravak","defekt","poluispravn","polu ispravn","ostecen","greska","sa greskom","ne prepoznaje","ne detektuje","crni ekran","plavi ekran","blue screen","bsod","pada drajver","puca drajver","driver crash","gasi se","restartuje","resetuje se","zamrzava","kocka se","pruge na ekranu","radi sve osim","sve radi osim","radi osim","burned","spaljen","izgoreo","izgorela","pregorel","pregoreo","pocrnel","kratak spoj","dead","lose","artefakat","crn ekran","crnog ekrana","crna slika","dok se ne zagreje","dok se zagreje","kad se zagreje","kada se zagreje","posle zagrevanja","pregreva se","pregrejava se"],
    untested:["nije testiran","netestiran","neispitan","nije ispitan","nisam ispita","nisam u mogucnosti da testiram","nisam u mogucnosti da proverim","nisam u mogucnosti testirati","nisam u mogucnosti da isprobam","nemam mogucnost da testiram","nemam mogucnost da proverim","nemam mogucnosti da testiram","nemam mogucnosti da proverim","nisam testirao","nisam testirala","nisam probao","nisam probala","nije proban","nije probana","nije isproban","nije isprobana","nemam na cemu da probam","nemam uslova za testiranje","ne znam da li radi","ne znam da li je ispravn","kako je tako je","nemam mogucnost testiranja","nemam kako da testiram","nemam kako da proverim","ne mogu da testiram","bez testiranja","bez testa","nije proveren","neproveren","untested","not tested"],
    repaired:["reball","reflow","fenovan","peceno","pecena","u rerni","zamenjen cip","zamenjena memorija","popravljan","servisirana ploca","lemljen"],
    mining:["mining","rudaren","rudarila","rudario","rudarsk","miner"],
    claims:["potpuno ispravn","ispravn","ispravan","kao nova","kao nov","nije otvaran","malo koriscen","testiran","ocuvan","radi savrseno","radi odlicno","radi bez problema","radi besprekorno","radi kako treba","radi normalno","bez kvara","bez greske","fully working","working perfectly"],
    functional:["potpuno ispravn","ispravn","ispravan","testiran","radi savrseno","radi odlicno","radi bez problema","radi besprekorno","radi kako treba","radi normalno","bez kvara","bez greske","fully working","working perfectly"],
    sold:["prodato","prodata","rezervisan","vise nije dostupn","zauzeto"],
    stock:["slika sa interneta","slike sa interneta","slika sa neta","slike sa neta","sliku sa neta","ilustracija","ilustrativn","stock slika","reklamna slika","slika nije moja","fotografija sa neta"]
  };
  COND.defect.push("radi povremeno","radi samo kad","radi samo kada","ne radi pod opterecenjem","u kvaru","za reparaciju");
  COND.stock.push("slike su primer","slika je primer","fotografije su ilustrativne");
  const EVIDENCE=[
    ["stress test",/\b(furmark|stress ?test|occt|3d ?mark|unigine|heaven|benchmark|memtest|gpu ?z)\b/],
    ["temperatures",/\b(temperatur\w*|hotspot|hot spot)\b/],
    ["warranty",/\bgarancij\w*/],
    ["receipt",/\b(racun|fiskaln\w*|dokaz o kupovini)\b/],
    ["test in person",/\b(testiranj\w* (?:na licu mesta|uz prisustvo|pre kupovine|je moguce|moguce)|mozete (?:da )?(?:testirate|proverite)|moze testiranje|dolazak i testiranje)\b/]
  ];
  function condText(s){
    const t=" "+fold(s).replace(/[|\\*()\[\]{}"'`~<>=_+&\/]+/g," ").replace(/\s+/g," ").trim()+" ";
    /* one denial covers a whole list ("nisu otvarane, popravljane"), and "ne bavim se prodajom popravljanih" is not about this card */
    return t.replace(/\b((?:otvaran|rasklapan|servisiran|cackan|popravljan)\w*) ?, ?(?=(?:otvaran|rasklapan|servisiran|cackan|popravljan))/g,"$1 ").replace(/\bne bavim se [^.,]{0,40}popravljan\w*/g," ");
  }
  function condNeg(t,i){
    let pre=t.slice(Math.max(0,i-48),i);
    const br=Math.max(pre.lastIndexOf("."),pre.lastIndexOf(","),pre.lastIndexOf(";"),pre.lastIndexOf(":"),pre.lastIndexOf("!"),pre.lastIndexOf("?"));
    if(br>=0)pre=pre.slice(br+1);
    ["ali","samo","ipak","medjutim"].forEach(w=>{const k=pre.lastIndexOf(" "+w+" ");if(k>=0)pre=pre.slice(k+w.length+1)});
    const toks=pre.trim().split(/\s+/).filter(Boolean).slice(-3);
    if(toks.length&&NEG_IMMEDIATE[toks[toks.length-1]])return "neg";
    for(let k=toks.length-1;k>=0;k--){if(NEG_WORDS[toks[k]])return "neg";if(HEDGE_WORDS[toks[k]])return "hedge"}
    return null;
  }
  function condScan(t,cues){
    const hits=[],denied=[];
    cues.forEach(c=>{
      let i=t.indexOf(c);
      while(i>=0){
        if(i===0||/[\s.,;:!?(\-]/.test(t.charAt(i-1))){const n=condNeg(t,i);if(n==="neg")denied.push(c);else if(!n)hits.push(c)}
        i=t.indexOf(c,i+1);
      }
    });
    return {hits:uniq(hits),denied:uniq(denied)};
  }
  /* Processor pins: bent or missing ones are a fault, straightened ones a repair, "nema krivih pinova" neither. */
  function pinState(t){
    const bad="(?:iskrivljen|savijen|kriv|polomljen|slomljen|otkinut)\\w*",re=new RegExp("\\b"+bad+" (?:\\w+ )?(?:pin|nozic)\\w*|\\b(?:pin|nozic)\\w* (?:(?:je|su|malo|blago|bio|bili) ){0,3}"+bad+"|\\b(?:fali|fale|nedostaje|nedostaju) (?:\\w+ ){0,2}(?:pin|nozic)\\w*","g");
    if(/\bispravljen\w* (?:\w+ )?(?:pin|nozic)\w*|\b(?:pin|nozic)\w* (?:(?:je|su) )?ispravljen/.test(t))return "FIXED";
    let m;while((m=re.exec(t)))if(!condNeg(t,m.index)&&!/\b(?:nije|nisu|ne)\b/.test(m[0]))return "BENT";
    return "";
  }
  // Match whole statements after Cyrillic transliteration, preserving clause boundaries.
  // A real fault outranks an adjacent "ostalo ispravno". A return policy isn't a fault.
  function asserted(t,re){
    for(const m of t.matchAll(re)){
      if(condNeg(t,m.index))continue;
      if(/\b(?:ako|ukoliko|u slucaju da)\b[^.,;!?]{0,65}$/.test(t.slice(Math.max(0,m.index-85),m.index)))continue;
      if(/^ (?:u leru|u idle|na leru|bez opterecenja|dok (?:je hladna|se ne zagreje|temperatura ne)|ispod \d+|do \d+|na niskim|u mirovanju|u fan stop)/.test(t.slice(m.index+m[0].length))&&/ventilator|fanovi/.test(m[0]))continue;
      return m[0];
    }
    return "";
  }
  const FAULT_CLAUSES=[
    /\b(?:izgubi|izgubila|izgubio|izgubim|gubim) (?:sliku|signal)|\b(?:nestane|prekida se) (?:slika|signal)\b/g,
    /\b(?:ventilator[i]?|fanovi|kuleri) (?:se )?ne (?:rade|vrte|okrecu|pokrecu|funkcionisu)\b/g,
    /\b(?:(?:pod opterecenjem|u igri|pri pokretanju igre|povremeno|ponekad|racunar|kartica|onda) se (?:sama? )?(?:ugasi|iskljuci|zamrzne|zaledi)|(?:ugasi|zakuca|zaledi) se (?:u igri|pod opterecenjem|posle|nakon))\b/g,
    /\b(?:ram |dimm |pcie |pci-e |memorijski )?slot(?:ovi)? (?:za ram )?ne (?:funkcionise|funkcionisu|rade|prepoznaje memoriju)\b/g,
    /\b(?:memtest(?:86)? (?:prijavljuje|pokazuje|izbacuje|daje) gresk\w*|pada na memtestu|ne prolazi memtest|ima (?:re\w*lociran\w*|lose|ostecene) sektor\w*|smart (?:failed|fail|critical warning))\b/g,
    /\b(?:pregore[lo]\w*|istopljen\w*|izgore[lo]\w*) (?:konektor\w*|prikljuc\w*|pin\w*|socket\w*|lezist\w*)\b/g
  ];
  function saleRestriction(t){
    if(asserted(t,/\b(?:prodajem|prodaje se) (?:iskljucivo |samo )(?:originalnu |praznu |prazna )?kutij[au]\b|\bcena (?:je |vazi |se odnosi )?(?:samo )?(?:za|na) (?:praznu |originalnu )?kutiju\b/g))return "BOX_ONLY";
    if(asserted(t,/\b(?:samo|iskljucivo) (?:zamena|razmena|menjam)\b(?! (?:termal\w*|paste|ventilatora|za novac))|\b(?:nije za prodaju|ne prodajem) (?:samo |iskljucivo )?(?:zamena|menjam)\b/g))return "TRADE_ONLY";
    if(asserted(t,/\b(?:cena (?:je |vazi )?(?:samo |iskljucivo )?uz kupovinu|(?:prodajem |prodaje se |ide )(?:samo |iskljucivo )uz (?:ceo |celu |kupovinu )?(?:racunar|konfiguraciju|komplet)|(?:kartica|procesor|ploca) nije u ponudi)\b/g))return "CONDITIONAL_PRICE";
    return "";
  }
  // A TBW rating in a spec sheet is not the amount already written. Require a
  // usage statement and a matching drive series/capacity before comparing them.
  function writeRisk(ad,parts){
    const s=parts.find(c=>c.cat==="STORAGE"&&c.tbw>0);
    if(!s||parts.length!==1)return "";
    const t=condText(ad.desc);
    const m=/\b(?:total host writes|ukupno (?:upisano|zapisano)|upisano|zapisano|do sada upisao)\s*:?\s*(\d+(?:[.,]\d+)?)\s*tb\b/.exec(t);
    if(!m||condNeg(t,m.index))return "";
    const used=Number(m[1].replace(",","."));
    return used>=0.8*s.tbw?"Reported writes "+used+" TB against a "+s.tbw+" TBW rating.":"";
  }
  function hardwareRisk(t){
    if(asserted(t,/\b(?:neoriginaln\w* modularn\w* kabl\w*|kablovi (?:su )?od drugog napajanja|bez modularnih kablova)\b/g))return "Missing or mismatched modular PSU cables.";
    if(asserted(t,/\b(?:(?:modovan|modifikovan|menjan|rudarski|mining) (?:v?bios)|v?bios (?:je )?(?:modovan|modifikovan|za rudarenje)|delid(?:ovan\w*)?)\b/g))return "Modified BIOS or processor.";
    if(asserted(t,/\b(?:fali|fale|nedostaje|nedostaju|bez|nema) (?:zadnj\w* |bocn\w* |prednj\w* |modularn\w* |montazn\w* )?(?:stranic\w*|panel\w*|nosac\w*|srafov\w*|backplate\w*|(?:naponsk\w* |pcie |modularn\w* )?kabl\w*|sistem\w* za montazu|kit\w* za montazu)\b/g))return "Seller reports missing hardware or accessories.";
    if(asserted(t,/\b(?:rasparen\w* (?:ram|memorij\w*|modul\w*)|razliciti (?:ram )?moduli|nisu iz istog kita)\b/g))return "Memory modules are not a matched kit.";
    return "";
  }
  function interpretCondition(text){
    const t=condText(text);
    const pins=pinState(t);
    const d=condScan(t,COND.defect),u=condScan(t,COND.untested),r=condScan(t,COND.repaired),m=condScan(t,COND.mining),c=condScan(t,COND.claims);
    for(const re of FAULT_CLAUSES){const hit=asserted(t,re);if(hit&&!d.hits.includes(hit))d.hits.push(hit)}
    if(pins==="BENT")d.hits.push("bent pins");else if(pins==="FIXED")r.hits.push("straightened pins");
    const evidence=[];
    EVIDENCE.forEach(([label,re])=>{const rg=new RegExp(re.source,"g");let x;while((x=rg.exec(t))){if(condNeg(t,x.index)!=="neg"){evidence.push(label);break}}});
    const claims=c.hits.slice();
    if(r.denied.length)claims.push("not repaired");
    if(m.denied.length)claims.push("not used for mining");
    if(d.denied.length&&!d.hits.length)claims.push("no fault");
    return {defect:d.hits,untested:u.hits,repaired:r.hits,mining:m.hits,miningDenied:m.denied.length>0,repairDenied:r.denied.length>0,claims:uniq(claims),evidence:uniq(evidence),
      functional:condScan(t,COND.functional).hits,sold:condScan(t,COND.sold).hits.length>0,stock:condScan(t,COND.stock).hits.length>0};
  }
  /* The seller's own words behind the strongest condition concern, so the page can quote them. Denied wording never counts. */
  function concernIn(text,cond){
    const t=condText(text);
    for(const [kind,cues] of [["FAULT",cond.defect],["UNTESTED",cond.untested],["REPAIRED",cond.repaired],["MINING",cond.mining]]){
      if(!cues||!cues.length)continue;
      for(const c of cues)for(let i=t.indexOf(c);i>=0;i=t.indexOf(c,i+1)){
        if((i===0||/[\s.,;:!?(\-]/.test(t.charAt(i-1)))&&!condNeg(t,i))return {kind,said:(c+(t.slice(i+c.length).match(/^\w*/)||[""])[0]).trim()};
      }
      return {kind,said:"",note:cues[0]==="bent pins"||cues[0]==="straightened pins"?cues[0]:""};
    }
    return null;
  }
  /* Official KP "Stanje" field. Unrecognised wording is null, never guessed. */
  /* A new or unused item is graded like any ad, but RADAR never learns from it. Shops list new cards as KP "Nekorišćeno": in one
     RTX 3060 search those asked 440-570 € while used ones asked 300-340 €. The seller's "kao nov" (like new) is a used item and stays in. */
  const SEALED_RE=/\b(?:neotpakovan\w*|nije\s+(?:ni\s+)?otpakovan\w*|nikad\s+(?:nije\s+)?otpakovan\w*|fabricki\s+(?:zapakovan\w*|nov\w*|zatvoren\w*)|u\s+celofanu|sealed|brand\s+new)\b/;
  const NEW_TITLE_RE=/(?:^|[\s(\[|,!*\-])(?:novo|nova|novi|new)(?=$|[\s)\]|,!.*\-])/;
  const NOT_NEW_RE=/\b(?:kao|ko|k'o|skoro|gotovo|poput|kao\s+potpuno|stanje\s+kao)\s+(?:nov\w*|new)\b|\b(?:nov\w*)\s+(?:\w+\s+)?(?:termaln\w*|past\w*|pad\w*|ventilator\w*|kuler\w*|fan\w*|kabl\w*|cen\w*|kutij\w*)\b|\blike\s+new\b|\bnovi\s+(?:sad|beograd|pazar)\b/;
  function isNewItem(ad,cond,title,desc){
    /* KP's own condition, set by the seller, wins over wording: "novi ventilatori" on a used card is not a new card. */
    const kp=cond&&cond.kp||ad&&ad.kpListCondition||null;
    if(kp)return kp==="NEW"||kp==="LIKE_NEW";
    const t=fold(title||""),d=fold(desc||"");
    if(SEALED_RE.test(t)||SEALED_RE.test(d))return true;
    return NEW_TITLE_RE.test(t)&&!NOT_NEW_RE.test(t);
  }
  function normalizeKpCondition(raw){
    const t=fold(raw).replace(/[^a-z ]+/g," ").replace(/\s+/g," ").trim();
    if(!t)return null;
    if(/\b(neispravn\w*|ne radi|za delove|pokvaren\w*|defekt\w*|defective)\b/.test(t))return "DEFECTIVE";
    if(/\b(ostecen\w*|damaged)\b/.test(t))return "DAMAGED";
    if(/\b(kao nov\w*|nekoriscen\w*|like new)\b/.test(t))return "LIKE_NEW";
    if(/\b(koriscen\w*|polovn\w*|upotrebljavan\w*|used)\b/.test(t))return "USED";
    if(/\b(nov[oa]?|neotpakovan\w*|new)\b/.test(t))return "NEW";
    return null;
  }
  /* Condition classes (audit): one class per ad, strongest evidence first.
     MALFUNCTION grades JUNK with no offer, UNTESTED is capped at B, CONTRADICTORY is UNRATED. */
  const CONDITION_CLASSES=["MALFUNCTION","CONTRADICTORY","UNTESTED","REPAIRED","WORKING_EVIDENCED","WORKING_CLAIMED","UNKNOWN"];
  function conditionClassOf(c,kp){
    const textFault=c.defect.length>0,kpFault=kp==="DAMAGED"||kp==="DEFECTIVE",kpPristine=kp==="NEW"||kp==="LIKE_NEW";
    const working=(c.functional||[]).length>0;
    if(textFault||kpFault)return "MALFUNCTION";
    if(c.untested.length&&working)return "CONTRADICTORY";
    if(c.untested.length)return "UNTESTED";
    if(c.repaired.length)return "REPAIRED";
    if(c.evidence.length&&c.claims.length)return "WORKING_EVIDENCED";
    if(c.claims.length)return "WORKING_CLAIMED";
    return "UNKNOWN";
  }
  const MISSING_IO_SHIELD_RE=/\b(?:nema|bez|fali|nedostaje)\s+(?:zadnj\w*\s+)?(?:limcic\w*|lim\w*\s+za\s+(?:maticn\w*|ploc\w*)|i\/?o\s+shield|io\s+shield)\b|\bmissing\s+(?:rear\s+)?i\/?o\s+shield\b/;
  function missingShieldClaim(s){const t=fold(s);return MISSING_IO_SHIELD_RE.test(t)&&!/\bne\s+(?:fali|nedostaje)\s+(?:zadnj\w*\s+)?(?:limcic|lim|i\/?o|io)\b/.test(t)}
  /* Keep seller excerpts alongside the interpretation. These are quotes, not proof of condition. */
  function sellerSignals(ad,cond,flags){
    const chunks=[];
    [["title",ad.title],["seller description",ad.desc]].forEach(([source,raw])=>{
      String(raw||"").split(/[.!?;\n]+/).map(s=>s.trim()).filter(Boolean).forEach(quote=>chunks.push({source,quote}));
    });
    const trace=[];
    if(ad.title)trace.push({kind:"MODEL",source:"title",quote:String(ad.title).trim().slice(0,180)});
    [["FAULT",cond.defect],["UNTESTED",cond.untested],["REPAIRED",cond.repaired],["WORKING_CLAIM",cond.functional]].forEach(([kind,cues])=>{
      if(!cues||!cues.length)return;
      const hit=chunks.find(x=>cues.some(c=>condScan(condText(x.quote),[c]).hits.length));
      if(hit)trace.push({kind,source:hit.source,quote:hit.quote.slice(0,180)});
    });
    if(flags.includes("MISSING_IO_SHIELD")){
      const hit=chunks.find(x=>missingShieldClaim(x.quote));
      if(hit)trace.push({kind:"MISSING_IO_SHIELD",source:hit.source,quote:hit.quote.slice(0,180)});
    }
    if(cond.kp)trace.push({kind:"KP_CONDITION",source:"KP condition",quote:String(ad.kpCondition).trim().slice(0,100)});
    return trace;
  }
  /* A comparison names other hardware without offering it: "jaca od GTX 1660", "kao RTX 3060", "vs RX 580".
     The compared clause is removed before identification so it never becomes a second item or a variant hint. */
  const CMP_MARK=/\b(?:(?:mnogo|dosta|malo|znatno|duplo)\s+)?(?:(?:jac|bolj|brz|slabij|sporij|losij|jeftinij|skuplj)[aeiou]?\s+(?:je\s+)?(?:od|nego)|(?:isto\s+|slicno\s+|ravno\s+|identicno\s+)?kao(?!\s+(?:i|nov\w*|sto|takv\w*|ispravn\w*|na\s+slic\w*|sa\s+slik\w*)\b)|poput|na\s+nivou|u\s+rangu|ranga|ravn[aeiou]\s+(?:sa|s)|uporediv\w*|pandan\w*|ekvivalent\w*|umesto|alternativ\w*|konkurent\w*|(?:menjam|zamena|u\s+zamenu)\s+za|vs\.?|versus|better\s+than|faster\s+than|slower\s+than|equivalent\s+to|comparable\s+to|similar\s+to|on\s+par\s+with|trade\s+for)(?=\s|$)/g;
  const CMP_HW=/\b(?:gtx|rtx|rx|gt|arc|ryzen|i[3579]|core|radeon|geforce|vega|titan|intel|amd|nvidia)\b|\b\d{3,5}\b/;
  function stripComparisons(s){
    const t=fold(s);
    let out="",last=0,m;
    const re=new RegExp(CMP_MARK.source,"g");
    while((m=re.exec(t))){
      if(m.index<last)continue;
      const from=m.index+m[0].length,e=t.slice(from).search(/[.,;:!?|()\[\]+\/\n]|\s-\s/);
      const end=e<0?t.length:from+e;
      if(CMP_HW.test(t.slice(m.index,end))){out+=t.slice(last,m.index)+" ";last=end;re.lastIndex=Math.max(end,m.index+1)}
    }
    return out+t.slice(last);
  }

  /* ---------- dated manual references (SKYNET brief 02) ----------
     Priority of evidence: realized sales, then manual valuations, then acquisitions, then comparable ads, then estimates.
     A pinned price beats these; sweep and memory never move them. They are dated observations, not permanent prices. */
  const REF_STALE_DAYS=150;
  const MANUAL_REFS={
    "cpu:ryzen55600x":{rsd:15300,asOf:"2026-12",kind:"MANUAL",note:"used KP asks, December 2026: 6 ads, usually 140 EUR"},
    "cpu:i78700":{rsd:8450,asOf:"2026-12",kind:"MANUAL",note:"used KP asks, December 2026: 6 ads, usually 70 EUR"},
    "gpu:gtx10606gb":{rsd:7650,asOf:"2026-12",kind:"MANUAL",note:"used KP asks, December 2026: 8 ads, usually 70 EUR"},
    "gpu:rx4704gb":{rsd:3500,lo:3000,hi:4000,asOf:"2026-11",kind:"MANUAL",note:"ordinary used RX 470/480/580 resell around 3.000-4.000 din"},
    "gpu:rx4708gb":{rsd:3500,lo:3000,hi:4000,asOf:"2026-11",kind:"MANUAL",note:"ordinary used RX 470/480/580 resell around 3.000-4.000 din"},
    "gpu:rx4804gb":{rsd:3500,lo:3000,hi:4000,asOf:"2026-11",kind:"MANUAL",note:"ordinary used RX 470/480/580 resell around 3.000-4.000 din"},
    "gpu:rx4808gb":{rsd:3500,lo:3000,hi:4000,asOf:"2026-11",kind:"MANUAL",note:"ordinary used RX 470/480/580 resell around 3.000-4.000 din"},
    "gpu:rx5804gb":{rsd:3500,lo:3000,hi:4000,asOf:"2026-11",kind:"MANUAL",note:"ordinary used RX 470/480/580 resell around 3.000-4.000 din"},
    "gpu:rx5808gb":{rsd:5300,asOf:"2026-12",kind:"MANUAL",note:"used KP asks, December 2026: 27 ads, usually 55 EUR"},
    "sto:nvme:250":{rsd:3200,lo:2950,hi:3500,asOf:"2026-12",kind:"MANUAL",note:"owner: used 256GB NVMe drives go for about 25-30 €"},
    "sto:nvme:500":{rsd:6150,lo:5900,hi:6450,asOf:"2026-12",kind:"MANUAL",note:"owner: used 500GB NVMe drives go for about 50-55 €"},
    "sto:nvme:1000":{rsd:12900,asOf:"2026-12",kind:"MANUAL",note:"owner: used 1TB NVMe drives go for about 110 €"},
    "mobo:asrockb450mpro4r20":{rsd:5000,asOf:"2026-11",kind:"SOLD",note:"sold for 5.000 din after costing 5.700 din"}
  };
  /* PRICE FORGE: user-approved methodology, Serbian asking-price estimates, not completed sales. M=moderate, L=low, E=extrapolated/very low. */
  const GPU_PRICE_FORGE={
    "RX 5700 XT 8GB": [
      140,
      150,
      "M"
    ],
    "RX 6600 8GB": [
      225,
      235,
      "M"
    ],
    "RX 6600 XT 8GB": [
      250,
      260,
      "M"
    ],
    "RX 6650 XT 8GB": [
      245,
      255,
      "E"
    ],
    "RX 6700 10GB": [
      250,
      260,
      "E"
    ],
    "RX 6700 XT 12GB": [
      330,
      350,
      "M"
    ],
    "RX 6750 XT 12GB": [
      310,
      330,
      "E"
    ],
    "RX 7600 8GB": [
      235,
      250,
      "L"
    ],
    "RX 6800 16GB": [
      365,
      385,
      "M"
    ],
    "RX 6800 XT 16GB": [
      410,
      430,
      "M"
    ],
    "RX 6900 XT 16GB": [
      480,
      500,
      "M"
    ],
    "RX 6950 XT 16GB": [
      520,
      550,
      "E"
    ],
    "RX 7600 XT 16GB": [
      280,
      295,
      "E"
    ],
    "RX 7700 XT 12GB": [
      400,
      430,
      "E"
    ],
    "RX 7800 XT 16GB": [
      490,
      520,
      "L"
    ],
    "RX 7900 GRE 16GB": [
      600,
      630,
      "E"
    ],
    "RX 7900 XT 20GB": [
      750,
      800,
      "E"
    ],
    "RX 7900 XTX 24GB": [
      950,
      1000,
      "E"
    ],
    "RX 9060 8GB": [
      300,
      315,
      "L"
    ],
    "RX 9060 XT 8GB": [
      400,
      420,
      "L"
    ],
    "RX 9060 XT 16GB": [
      560,
      590,
      "L"
    ],
    "RX 9070 GRE 12GB": [
      590,
      620,
      "E"
    ],
    "RX 9070 16GB": [
      670,
      710,
      "L"
    ],
    "RX 9070 XT 16GB": [
      930,
      970,
      "L"
    ],
    "GTX 1070 8GB": [
      95,
      100,
      "M"
    ],
    "GTX 1070 Ti 8GB": [
      105,
      115,
      "L"
    ],
    "GTX 1080 8GB": [
      120,
      130,
      "M"
    ],
    "GTX 1080 Ti 11GB": [
      170,
      180,
      "M"
    ],
    "RTX 2060 6GB": [
      135,
      145,
      "M"
    ],
    "RTX 2060 12GB": [
      160,
      170,
      "E"
    ],
    "RTX 2060 SUPER 8GB": [
      185,
      195,
      "L"
    ],
    "RTX 2070 8GB": [
      180,
      190,
      "L"
    ],
    "RTX 2070 SUPER 8GB": [
      210,
      220,
      "L"
    ],
    "RTX 2080 8GB": [
      225,
      235,
      "E"
    ],
    "RTX 2080 SUPER 8GB": [
      245,
      255,
      "E"
    ],
    "RTX 2080 Ti 11GB": [
      275,
      290,
      "E"
    ],
    "RTX 3060 8GB": [
      260,
      270,
      "M"
    ],
    "RTX 3060 12GB": [
      285,
      300,
      "M"
    ],
    "RTX 3060 Ti 8GB": [
      290,
      305,
      "M"
    ],
    "RTX 3070 8GB": [
      330,
      350,
      "M"
    ],
    "RTX 3070 Ti 8GB": [
      370,
      390,
      "M"
    ],
    "RTX 3080 10GB": [
      445,
      475,
      "M"
    ],
    "RTX 3080 12GB": [
      470,
      490,
      "L"
    ],
    "RTX 3080 Ti 12GB": [
      530,
      550,
      "M"
    ],
    "RTX 3090 24GB": [
      850,
      900,
      "L"
    ],
    "RTX 3090 Ti 24GB": [
      950,
      1000,
      "E"
    ],
    "RTX 4060 8GB": [
      340,
      350,
      "L"
    ],
    "RTX 4060 Ti 8GB": [
      410,
      430,
      "E"
    ],
    "RTX 4060 Ti 16GB": [
      560,
      580,
      "L"
    ],
    "RTX 4070 12GB": [
      570,
      600,
      "L"
    ],
    "RTX 4070 SUPER 12GB": [
      720,
      750,
      "L"
    ],
    "RTX 4070 Ti 12GB": [
      790,
      830,
      "L"
    ],
    "RTX 4070 Ti SUPER 16GB": [
      950,
      1000,
      "E"
    ],
    "RTX 4080 16GB": [
      1250,
      1300,
      "L"
    ],
    "RTX 4080 SUPER 16GB": [
      1300,
      1350,
      "E"
    ],
    "RTX 4090 24GB": [
      2500,
      2700,
      "E"
    ],
    "RTX 5050 8GB": [
      315,
      330,
      "L"
    ],
    "RTX 5060 8GB": [
      395,
      415,
      "L"
    ],
    "RTX 5060 Ti 8GB": [
      480,
      500,
      "E"
    ],
    "RTX 5060 Ti 16GB": [
      750,
      790,
      "L"
    ],
    "RTX 5070 12GB": [
      800,
      830,
      "L"
    ],
    "RTX 5070 Ti 16GB": [
      1250,
      1300,
      "L"
    ],
    "RTX 5080 16GB": [
      1600,
      1700,
      "L"
    ],
    "RTX 5090 32GB": [
      5000,
      5300,
      "L"
    ]
  };
  const RAM_EUR_PER_GB = {3:1.8,4:2.5,5:5};
  const REF_DDR4_16GB_EUR=85,REF_DDR4_ASOF="2026-11";
  function refAgeDays(asOf,now){
    const m=String(asOf||"").match(/^(\d{4})-(\d{2})/);if(!m)return null;
    const t=Date.UTC(Number(m[1]),Number(m[2])-1,15),n=timeMs(now);
    return isFinite(n)?Math.round((n-t)/86400000):null;
  }

  /* ---------- our hunting platforms (SKYNET brief 03) ---------- */
  const PREFERRED_GPU_RE=[/^RX 5700 XT\b/i,/^RX 6600 8GB/i,/^RX 6650 XT\b/i,/^RX 6700 10GB/i,/^RX 6700 XT\b/i,/^GTX 1080 Ti\b/i,/^RTX 2060\b/i,/^RTX 2070\b/i,/^RTX 3060 12GB/i];
  const PREFERRED_CPU_RE=[/^Ryzen 5 (2600|2600X|3600|5500|5600|5600X)$/i,/^Core i[3579]-1(2|3)\d{3}[A-Z]{0,2}$/i];
  const PREFERRED_CHIPSETS={b450:1,b550:1,h610:1,b660:1,h670:1,b760:1,z690:1,z790:1};
  const LGA1700_CHIPSETS={h610:1,b660:1,h670:1,b760:1,z690:1,z790:1};
  /* Liquidity (brief 16): hardware that is slow to resell however good it is on paper. */
  const LOW_LIQUIDITY_GPU=[[/\bvega\b|radeon vii/i,"hot, power-hungry and a narrow buyer pool"],[/\bR9\b|\bfury\b|\bgtx (590|690)\b|\btitan\b/i,"old, very power-hungry cards"],[/\b3090 ti\b/i,"extreme power draw limits who can use it"]];
  const NICHE_FORM_RE=/\b(low ?profile|half ?height|mini ?itx|single ?fan|1 ?fan|slim)\b/;
  const PREMIUM_COOLER_RE=/\b(gaming oc|aorus (?:elite|master|xtreme)|nitro ?\+?|toxic|rog strix|strix|suprim|gaming (?:x|z) trio|gaming x\b|red devil|taichi|merc ?3\d\d)\b/;
  const BASIC_COOLER_RE=/\b(blower|turbo|reference|single ?fan)\b/;
  /* Blower cards push the heat out with one small fan: hotter and louder, so worth less in a rig. Either the ad says so, or the model name does:
     ASUS and Gigabyte Turbo, MSI Aero (not the Aero ITX, and Gigabyte's Aero has three fans), and reference or Founders cards of the years when those were blowers. */
  const BLOWER_SHARE=0.85;
  const BLOWER_SAID=/\bblow?v?er\w*|\bturbin(?:a|e|u|om|sk\w*)\b|\bturbo (?:hladj\w*|hladnj\w*|kuler\w*|ventilator\w*|cooler|fan)\b|\bradijaln\w* (?:ventilator|kuler|hladnjak)\w*/g;
  const BLOWER_TURBO=/\bturbo\b(?! ?(?:boost|clock|takt|frekv|mod|brz|povolj|cena|ponud|\d{3,4} ?mhz|\d[.,]\d))/;
  const BLOWER_REF_GPU=/^(?:GeForce )?(?:GTX (?:9[78]0|10[678]0)\b|RX 480\b|RX Vega (?:56|64)\b|RX 5700\b|R9 (?:290|390))/i;
  const OTHER_COOLER=/\b(?:aftermarket|morpheus|accelero|water ?block|vodeni blok|zamenjen\w* (?:kuler|hladnjak|hladjenje))\b/;
  function isBlower(ad,comp){
    const gpu=(comp||[]).filter(c=>c.cat==="GPU");
    if(gpu.length!==1)return false;
    const title=condText(ad.title||""),all=condText((ad.title||"")+". "+(ad.desc||"")),model=String(gpu[0].entry?gpu[0].entry.model:gpu[0].name||"");
    if(OTHER_COOLER.test(all))return false;
    BLOWER_SAID.lastIndex=0;let m,denied=false;
    while((m=BLOWER_SAID.exec(all))){if(condNeg(all,m.index)||/\b(?:od|nego|umesto)\s+$/.test(all.slice(0,m.index)))denied=true;else return true}
    if(denied)return false;
    if(comp.length===1&&(BLOWER_TURBO.test(title)||(/\bmsi\b/.test(title)&&/\baero\b(?! ?itx)/.test(title))))return true;
    return BLOWER_REF_GPU.test(model)&&(/\b(?:reference|referentn\w*)\b/.test(title)||/\breferentn\w* (?:model|dizajn|verzij|hladj|hladnj|kuler|karti)\w*|\breference (?:design|model|card|cooler|edition)\b/.test(all)||(/^(?:GeForce )?GTX/i.test(model)&&/\bfounders?\b/.test(all)));
  }
  const CITIES=[["novi sad","Novi Sad",1],["petrovaradin","Petrovaradin",1],["sremska kamenica","Sremska Kamenica",1],["futog","Futog",1],["veternik","Veternik",1],["temerin","Temerin",1],["beocin","Beocin",1],
    ["beograd","Beograd",0],["zemun","Beograd",0],["novi beograd","Beograd",0],["nis","Nis",0],["kragujevac","Kragujevac",0],["subotica","Subotica",0],["pancevo","Pancevo",0],["zrenjanin","Zrenjanin",0],["sombor","Sombor",0],["svilajnac","Svilajnac",0],["cacak","Cacak",0],["kraljevo","Kraljevo",0],["leskovac","Leskovac",0],["valjevo","Valjevo",0],["smederevo","Smederevo",0],["sabac","Sabac",0],["krusevac","Krusevac",0],["uzice","Uzice",0],["vranje","Vranje",0],["sremska mitrovica","Sremska Mitrovica",0],["kikinda","Kikinda",0],["vrsac","Vrsac",0],["jagodina","Jagodina",0],["pozarevac","Pozarevac",0],["pirot","Pirot",0],["loznica","Loznica",0],["zajecar","Zajecar",0],["indjija","Indjija",0],["ruma","Ruma",0],["backa palanka","Backa Palanka",0],["vrbas","Vrbas",0],["kula","Kula",0],["becej","Becej",0],["senta","Senta",0]];
  function cityOf(loc){
    const f=" "+fold(loc||"").replace(/[^a-z ]+/g," ").replace(/\s+/g," ")+" ";
    let best=null;
    CITIES.forEach(c=>{if(f.indexOf(" "+c[0]+" ")>=0&&(!best||c[0].length>best[0].length))best=c});
    return best?{name:best[1],local:!!best[2]}:null;
  }
  const POSTAGE_RSD={GPU:700,CPU:400,MOBO:700,RAM:400,STORAGE:400,PSU:700,BUNDLE:900,FULL_PC:2500};
  /* Owner rule (2026-12-10): an ad in Novi Sad is a better deal. There is no postage, and the owner picks it up and tests it in person.
     It is graded as if it cost 5% of its value less, and never less than the postage it saves. The money paid is unchanged. */
  const LOCAL_SHARE=0.05;
  /* Parts needed to finish a half build, at market (brief 07). */
  const COMPLETION_EUR={cooler:10,storage:12,psu:20,case:15};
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
  /* the section decides; the seller's own title in the link ("...-256gb-memorija") counts only when there is no section */
  function pathCategory(url){const p=String(url||"").replace(/^https?:/,"").split("/").filter(Boolean),i=p.indexOf("oglas"),u=i>=3?p.slice(0,i-1).join("/"):String(url||"");for(const [re,cat] of PATH_CATEGORY)if(re.test(u))return cat;return null}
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

  /* KP's own "Stanje" for each listed ad (new / unused / used). The extension leaves it after each card as <!--PN_KP_COND x-->;
     a whole saved page carries it in KP's embedded ad data, matched to the ad by its number so it can never land on another ad. */
  const KP_LIST_COND={"new":"NEW","as-new":"LIKE_NEW","used":"USED"};
  function kpListConditions(src,ids){
    const out={};
    if(src.indexOf('"conditionId":"')<0)return out;
    const at=ids.map(id=>({id,i:src.indexOf('"id":'+id+',')})).filter(x=>x.i>=0).sort((a,b)=>a.i-b.i);
    at.forEach((x,n)=>{const end=n+1<at.length?at[n+1].i:Math.min(src.length,x.i+20000),m=src.slice(x.i,end).match(/"conditionId":"([\w-]+)"/);if(m&&KP_LIST_COND[m[1]])out[x.id]=KP_LIST_COND[m[1]]});
    return out;
  }
  function parseHtmlAds(html){
    const src=String(html||"");
    const re=/<a\b[^>]*\bhref\s*=\s*["']([^"']*\/oglas\/(\d+)[^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const hits=[];let m;
    while((m=re.exec(src))){hits.push({id:m[2],href:m[1],start:m.index,end:m.index+m[0].length,text:stripTags(m[3]),titleAttr:(m[0].match(/\btitle\s*=\s*["']([^"']+)["']/i)||[])[1]||""})}
    if(!hits.length)return [];
    const order=[],byId={};
    hits.forEach(h=>{if(!byId[h.id]){byId[h.id]={id:h.id,href:h.href,first:h.start,last:h.end,texts:[],titles:[]};order.push(byId[h.id])}else byId[h.id].last=Math.max(byId[h.id].last,h.end);if(h.text)byId[h.id].texts.push(h.text);if(h.titleAttr)byId[h.id].titles.push(decodeEntities(h.titleAttr))});
    const ads=[],kpConds=kpListConditions(src,order.map(o=>o.id));
    order.forEach((o,i)=>{
      const next=order[i+1],end=next?next.first:Math.min(src.length,o.last+3500);
      const region=src.slice(o.first,end);
      const mark=(region.match(/<!--PN_KP_COND ([\w-]+)-->/)||[])[1];
      const lines=htmlToLines(region);
      const title=o.texts.sort((a,b)=>b.length-a.length)[0]||o.titles[0]||slugTitle(o.href);
      const fields=extractFields(lines,title);
      fields.id=o.id;fields.url=absUrl(o.href);fields.source="html";
      const kc=mark&&KP_LIST_COND[mark]||kpConds[o.id];if(kc)fields.kpListCondition=kc;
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
    out.desc=body.filter(l=>!/^kontakt$/i.test(l.trim())).join(" ");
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
    const idx={gpuFam:{},gpuFamKeys:[],cpuByKey:{},cpuByNum:{},chip:{},boardsByChip:{}};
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
      const toks=modelTokens(b.model,b.brand);
      if(toks.length)(idx.boardsByChip[k]=idx.boardsByChip[k]||[]).push({b,toks});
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
  /* Laptop-only GPUs: a desktop PC never carries these, so the whole ad stays excluded. */
  const MOBILE_GPU_RE=[/\bmobile\b/,/\blaptop\b/,/\bmax q\b/,/\bmaxq\b/,/\bnotebook\b/,/\b(?:gtx|rtx|gt|mx) ?\d{3,4} ?m\b/,/\bmx ?(1[0-9]0|2[0-9]0|3[0-9]0)\b/];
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
      if(!pick){const mt=(t2.match(/\bg?ddr ?([56])\b(?! ?x)/)||[])[1],pool=named.length?named:variants,hit=mt?pool.filter(v=>new RegExp("GDDR"+mt+"\\b","i").test(v.model)):[];if(hit.length===1&&pool.some(v=>v!==hit[0]&&/GDDR/i.test(v.model)))pick=hit[0]}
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
    /* "ryzen 5600x": the tier digit is implied by the model number (x4xx-x6xx = Ryzen 5, x7xx-x8xx = 7, x9xx = 9, x1xx-x3xx = 3) */
    if(!m){const g=t1.match(/\bryzen\s?(\d{4}[a-z0-9]{0,3})\b/);if(g){const d=Number(g[1].charAt(1));m=[g[0],String(d<=3?3:d<=6?5:d<=8?7:9),undefined,g[1]];m.index=g.index}}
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
    m=t1.match(/\b(?:core\s)?i([3579])[\s-]?(\d{4,5})(?:\s(kf|ks|k|f|t|s)|([a-z]{0,2}))\b/);   /* "i7 11700, RX 6700" has no suffix */
    if(m){
      const num=m[2],suf=m[3]||m[4]||"";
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

  /* Board models are matched exactly against the motherboard catalog (brief 04, 05): every word of the catalog model
     must be in the ad, the longest match wins, and a bare chipset never invents a model or its specifications. */
  function modelTokens(model,brand){
    const b=fold(brand||"");
    return fold(model).replace(/\./g,"").replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(w=>w&&w!==b);
  }
  const OEM_BOARD_RE=/\b(dell|hp|hewlett|lenovo|fujitsu|acer|medion|packard|compaq|optiplex|prodesk|elitedesk|thinkcentre|vostro|inspiron|proliant|oem|proprietary|vlasnicka)\b/;
  function findMobo(t1,cat,d1){
    const idx=buildIndex(cat);
    const m=t1.match(/\b(a320|a520|a620|b350|b450|b550|b650|b840|b850|x370|x470|x570|x670|x870|h61|h81|h110|h170|h310|h370|h410|h510|h610|b150|b250|b360|b365|b460|b560|b660|b760|z170|z270|z370|z390|z490|z590|z690|z790|h670)([a-z]{0,2})?\b/);
    if(!m)return null;
    const brand=(t1.match(/\b(asus|gigabyte|msi|asrock|biostar|colorful|nzxt|evga|supermicro)\b/)||[])[1]||"";
    const moboWord=/\b(maticna|maticne|ploca|plocu|mobo|motherboard|mainboard|socket|am4|am5|lga ?1151|lga ?1200|lga ?1700)\b/.test(t1);
    const chip=m[1],suf=m[2]||"",e=idx.chip[chip],score=e&&e.n?Math.round(e.sum/e.n):null;
    /* catalog model */
    const toksOf=s=>fold(s).replace(/\./g,"").replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(Boolean);
    let model=null,modelAmbiguous=false;
    const tryText=[t1,t1+" "+(d1||"")];
    for(let pass=0;pass<tryText.length&&!model;pass++){
      const have={};toksOf(tryText[pass]).forEach(w=>have[w]=1);
      const cands=(idx.boardsByChip[chip+suf]||[]).concat(suf?(idx.boardsByChip[chip]||[]):(idx.boardsByChip[chip]||[]));
      let best=[],bestN=0;
      cands.forEach(c=>{
        if(!c.toks.every(w=>have[w]))return;
        const extra=c.toks.filter(w=>w!==chip&&w!==chip+suf&&!/^[a-z]\d{3}[a-z]{0,2}$/.test(w));
        if(!extra.length)return;
        if(brand&&fold(c.b.brand)!==brand)return;
        if(c.toks.length>bestN){bestN=c.toks.length;best=[c]}else if(c.toks.length===bestN&&best.indexOf(c)<0)best.push(c);
      });
      if(best.length){
        best.sort((a,b)=>(Number(a.b.overall)||0)-(Number(b.b.overall)||0));
        model=best[0].b;
        const spread=best.length>1&&Math.abs((Number(best[best.length-1].b.overall)||0)-(Number(best[0].b.overall)||0))>=4;
        if(spread)modelAmbiguous=true;
      }
    }
    const oem=OEM_BOARD_RE.test(t1);
    const raw=(brand?brand.toUpperCase()+" ":"")+chip.toUpperCase()+suf.toUpperCase();
    const formStated=/\b(micro ?atx|matx|m ?atx)\b/.test(t1)?"Micro-ATX":/\bmini ?itx|\bitx\b/.test(t1)?"Mini-ITX":/\batx\b/.test(t1)?"ATX":"";
    const lga1700=!!LGA1700_CHIPSETS[chip];
    const ddrStated=(t1+" "+(d1||"")).match(/\bddr ?([45])\b|\bd([45])\b/);
    return {chipset:chip.toUpperCase(),score:model?Number(model.overall):score,chipAvg:score,brand,moboWord,pos:m.index,raw,model,modelAmbiguous,oem,formStated,lga1700,ddrStated:ddrStated?Number(ddrStated[1]||ddrStated[2]):0};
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
  /* An ad in the drives section sells drives, so the whole title counts, not only the word next to the size. Real KP titles:
     "M.2 SSD WDC SN530 512GB hard disk" is NVMe, "Toshiba M2 SATA SSD 256GB" is SATA, an SSHD is a hard disk with a small cache.
     {list} = several sizes under one price, which is usually the price of the smallest. */
  const DRIVE_SIZES=[64,80,120,160,180,250,320,500,640,750,1000,1500,1600,2000,3000,4000,6000,8000,10000,12000,14000,16000,18000,20000];
  function driveSize(gb){return DRIVE_SIZES.find(x=>gb>=x*0.95&&gb<=x*1.07)||gb}
  function readDrive(t1){
    const sizes=[];let m;
    const re=/\b(\d{1,5}(?:[.,]\d{1,3})?) ?(tb|gb|t|g)\b/g;
    while((m=re.exec(t1))){const gb=Number(m[1].replace(",","."))*(/^t/.test(m[2])?1000:1);if(gb>=60)sizes.push(gb)}
    if(!sizes.length)return null;
    /* "128 / 256 / 512 GB" and "1tb 2tb 500 256": bare sizes count, model numbers such as MX 500 do not */
    const bare=/(?<!\b(?:mx|bx|sa|uv|sn|nv|pm|kc|su|m|p|s)[ -]?)\b(120|128|180|240|250|256|480|500|512|1024)\b(?! ?(?:mb|gb|tb|g\b|t\b|h\b|sati|dana|din|rsd|€|eur|evo|pro))/g;
    while((m=bare.exec(t1)))sizes.push(Number(m[1]));
    const kinds=uniq(sizes.map(driveSize));
    if(kinds.length>1)return {list:kinds.length};
    const named=driveModel(t1),m2=/\bm ?\.?2\b/.test(t1),nvme=/\bnvme\b/.test(t1);
    const type=/\b(?:sshd|hybrid ?drive)\b/.test(t1)?"HDD":nvme||named==="NVME"?"NVME":named||(m2?(/\bsata\b/.test(t1)?"SSD":"NVME"):/\bssd\b/.test(t1)?"SSD":/\b(?:hdd|hard|disk)\b/.test(t1)?"HDD":null);
    const gb=sizes[0];
    return type?{type,gb:gb===1024?1000:gb===2048?2000:gb===4096?4000:gb}:null;
  }
  /* Drives sold by model name only ("Samsung 970 EVO Plus 500GB"): the name says what they are. */
  const NVME_MODEL_RE=/\b(?:9[5-9]0 (?:evo|pro)|samsung (?:ssd )?980(?= \d+(?:[.,]\d)? ?[gt]b)|kingston (?:\w+ )?(?:nv[123]|a2000|kc ?(?:2000|2500|3000))|(?:wd|western digital|sandisk)\b.*\bsn ?\d{3,4}x?|pm ?9(?:51|61|71|81|91|a1|b1|c1)a?|crucial (?:p[1235]|t500|t700)|(?:adata|xpg)\b.*\b(?:sx ?(?:6000|8200)|legend ?\d{3})|corsair mp ?\d{3})\b/;
  const SATA_MODEL_RE=/\b(?:8[4-7]0 (?:evo|pro|qvo)|kingston (?:a400|uv[45]00|kc600)|(?:crucial )?[mb]x500|(?:adata )?su(?:630|650|750|800))\b/;
  function driveModel(t1){return NVME_MODEL_RE.test(t1)?"NVME":SATA_MODEL_RE.test(t1)?"SSD":null}
  function findStorage(t1){
    const ordered=pcStorage(t1),named=driveModel(t1)||(/\b(?:nvme (?:m ?\.?2 )?ssd|ssd (?:m ?\.?2 )?nvme)\b/.test(t1)?"NVME":null);   /* "NVMe SSD 500GB" is one NVMe drive */
    if(ordered)return named&&ordered.type!=="HDD"?{type:named,gb:ordered.gb}:ordered;
    if(named&&!/\b(gt|gtx|rtx|rx|ryzen|core|intel|geforce|radeon)\b/.test(t1)){
      const c=t1.match(/\b(\d{1,4}(?:[.,]\d)?)\s?(tb|gb|t|g)\b/),gb=c?Number(c[1].replace(",","."))*(/^t/.test(c[2])?1000:1):0;
      return {type:named,gb:gb>=60?gb:0};
    }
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
  /* The exact drive, when the title names a brand, a catalog model code and its size. "WD SN770" is the catalog's "WD_BLACK SN770": words
     before the code are optional. A longer name in the title ("980 PRO") never matches a shorter model ("980"). */
  const DRIVE_BRANDS={"western digital":/ (?:wd|wdc|western digital) /,adata:/ (?:adata|xpg) /},DRIVE_SUFFIX=/^ (?:pro|plus|evo|qvo|se|x|lite|max|blade|g|e|s|c|q|heatsink edition)(?= )/;
  let driveCatalog=null,driveIndex=[];
  function driveCode(series){
    const w=n2(series).trim().split(" "),i=w.findIndex(x=>/^\d+$/.test(x));
    if(i<0||w[i+1]==="d")return null;   /* no number, or "3D NAND" */
    return " "+w.slice(i>0?i-1:i).join(" ")+" ";
  }
  function exactStorage(title,drive,cat){
    if(!drive||!drive.gb||!cat||!Array.isArray(cat.storage))return null;
    if(driveCatalog!==cat.storage){
      driveCatalog=cat.storage;driveIndex=[];
      cat.storage.forEach(e=>{
        const code=e&&e.brand&&e.series&&Number(e.capacity_gb)>0?driveCode(e.series):null;if(!code)return;
        const b=n2(e.brand);
        driveIndex.push({e,code,type:/nvme/i.test(e.drive_type)?"NVME":/ssd/i.test(e.drive_type)?"SSD":"HDD",brand:DRIVE_BRANDS[b.trim()]||b,cap:Number(e.capacity_gb)});
      });
    }
    const text=n2(title),hits=driveIndex.filter(x=>{
      if(x.type!==drive.type||Math.abs(x.cap-drive.gb)>drive.gb*0.1||!(typeof x.brand==="string"?text.includes(x.brand):x.brand.test(text)))return false;
      const at=text.indexOf(x.code);return at>=0&&!DRIVE_SUFFIX.test(text.slice(at+x.code.length-1));
    }).sort((a,b)=>b.code.length-a.code.length||Math.abs(a.cap-drive.gb)-Math.abs(b.cap-drive.gb));
    const best=hits[0];
    if(!best||hits.some(x=>x.code!==best.code&&!best.code.includes(x.code.trim())))return null;   /* two different models in one title */
    const series=String(best.e.series).replace(/_/g," "),brand=best.e.brand==="Western Digital"?"WD":best.e.brand;
    return {tbw:best.cap===drive.gb?Number(best.e.tbw)||0:0,name:(series.toLowerCase().startsWith(brand.toLowerCase())?"":brand+" ")+series,id:(brand+best.code).toLowerCase().replace(/[^a-z0-9]/g,"")};
  }
  /* Well-known series state their quality and wattage in the name ("Corsair RM750x"). */
  const PSU_BRAND_RE=/\b(?:napajanj\w*|psu|corsair|seasonic|be quiet|evga|cooler ?master|coolermaster|thermaltake|super ?flower|msi)\b/;
  const PSU_SERIES=[[1.6,/\b(?:hx|ax) ?-?(\d{3,4})i?\b/],[1.35,/\b(?:rm ?-?(\d{3,4})[xei]?|focus\b.*?\b(\d{3,4})|gx-?(\d{3,4})|supernova (\d{3,4}) ?g\w?|toughpower gf\w*\b.*?\b(\d{3,4})|mwe (?:gold )?(\d{3,4}) gold|mwe gold (\d{3,4})|straight power\b.*?\b(\d{3,4})|pure power 1[123]\b.*?\b(\d{3,4})|leadex\b.*?\b(\d{3,4})|mag a(\d{3,4})gl)\b/],[1.05,/\b(?:cx ?-?(\d{3})[mf]?|mwe (?:bronze )?(\d{3})|system power (?:9|10)\b.*?\b(\d{3})|s12\w*\b.*?\b(\d{3})|m12\w*\b.*?\b(\d{3})|mag a(\d{3})bn)\b/]];
  /* Model codes that name one product line. Anything looser ("Focus", "Pure Power") stays in its wattage and rating group. */
  const PSU_MODELS=[["Corsair",/\bcorsair\b/,/\b(hx|ax|rm|cx) ?-?(\d{3,4})([xeimf]?)\b/,m=>m[1].toUpperCase()+m[2]+(/^(?:hx|ax|rm)$/.test(m[1])?m[3]:m[3].toUpperCase())],
    ["Seasonic",/\bseasonic\b/,/\b(gx) ?-?(\d{3,4})\b/,m=>"GX-"+m[2]],
    ["MSI",/\bmsi\b/,/\bmag a(\d{3,4})(gl|bn)\b/,m=>"MAG A"+m[1]+m[2].toUpperCase()],
    ["EVGA",/\bevga\b/,/\bsupernova (\d{3,4}) ?(g\d|ga|gt|gq|gm)\b/,m=>"SuperNOVA "+m[1]+" "+m[2].toUpperCase()]];
  function psuModel(t,watts){
    for(const [brand,br,re,name] of PSU_MODELS){const m=br.test(t)&&t.match(re);if(m&&m.slice(1).some(x=>Number(x)===watts))return {name:brand+" "+name(m),watts}}
    return null;
  }
  function psuSeries(t1){
    if(!PSU_BRAND_RE.test(t1))return null;
    const t=t1.replace(/(\d{3,4}) ?w\b/g,"$1");
    for(const [quality,re] of PSU_SERIES){const m=t.match(re),w=m?Number(m.slice(1).find(Boolean)):0;if(w>=300&&w<=1600){
      return {watts:w,quality,model:psuModel(t,w)};
    }}
    return null;
  }
  function findPsu(t1){
    const w=t1.match(/\b(\d{3,4})\s?w\b/),series=psuSeries(t1);
    if(series&&!/\b(?:gold|platinum|titanium|bronze|bronza|white)\b/.test(t1))return w?{watts:Number(w[1]),quality:series.quality,model:series.model}:series;
    if(series&&!w)return {watts:series.watts,quality:/\bplatinum|titanium\b/.test(t1)?1.6:/\bgold\b/.test(t1)?1.35:/\bbronz[ea]\b/.test(t1)?1.05:0.85,model:series.model};
    if(!w)return null;
    if(!hasAny(t1,KEYWORDS.psuWords)&&!/\b(napajanje|psu)\b/.test(t1))return null;
    const gold=/\bgold\b/.test(t1),plat=/\bplatinum|titanium\b/.test(t1),bronze=/\bbronze|bronza\b/.test(t1),white=/\b80\s?\+?\s?(white|plus)\b/.test(t1);
    return {watts:Number(w[1]),quality:plat?1.6:gold?1.35:bronze?1.05:white?0.85:0.8,model:series&&series.model};
  }

  /* An ad in the power supply section. Sellers leave out the word "napajanje", the W or the rating, so the text helps.
     {excluded} = does not fit a normal rig or is not a power supply; {list} = several models under one price. */
  const PSU_GOOD_RE=/\b(?:corsair|seasonic|be ?quiet|evga|cooler ?master|thermaltake|super ?flower|msi|fsp|enermax|chieftec|antec|fractal|nzxt|xpg|deepcool|gigabyte|asus|silverstone|tagan|sharkoon|xilence)\b/;
  const PSU_OEM_RE=/\b(?:hp|dell|lenovo|fujitsu|f\.? ?siemens|siemens|acer|prodesk|elitedesk|optiplex|esprimo|thinkcentre|proliant|dps ?-?\d{3}\w*)\b/;
  const PSU_WATTS=[300,350,400,420,430,450,460,470,480,500,520,530,550,560,580,600,620,630,650,700,730,735,750,800,850,1000,1050,1200,1300,1600];
  function readPsu(t1,d1){
    if(/^ (?:(?:modularn\w*|original\w*|set|novi) ){0,2}kabl|\btester\b|\b(?:sata|pin|molex) to\b|^ (?:razdelnik|produzn)/.test(t1))return {excluded:"PSU_ACCESSORY"};
    if((PSU_OEM_RE.test(t1)&&!PSU_GOOD_RE.test(t1))||/\b(?:tfx|sff|flex ?atx|uskoprofiln\w*|ip20|adapter|punjac)\b|\b\d{1,2}(?:\.\d+)? ?v \d+(?:\.\d+)? ?a\b/.test(t1))return {excluded:"PSU_NOT_ATX"};
    const near=uniq((t1.match(/(?:^|[^\d.])\d{3,4}(?![\d.]| ?(?:mm|din|rsd|eur|€|rpm)(?![a-z]))/g)||[]).map(x=>Number(x.replace(/\D/g,""))).filter(x=>PSU_WATTS.indexOf(x)>=0));
    if(near.length>=3)return {list:near.length};
    const tw=t1.match(/\b(\d{3,4}) ?w\b/),dw=d1.match(/\b([2-9]\d\d|1[0-6]\d\d) ?w\b/),series=psuSeries(t1)||psuSeries(d1);
    const watts=tw?Number(tw[1]):series?series.watts:near.length?near[0]:dw?Number(dw[1]):0;
    if(!watts)return null;
    const word=(t1.match(/\b(titanium|platin\w*|gold|silver|bronz[ea])\b/)||d1.match(/\b(?:80 ?\+? ?(?:plus )?|\d{3,4} ?w )(titanium|platin\w*|gold|silver|bronz[ea])\b/)||[])[1]||"";
    const eighty=/\b80 ?(?:\+|plus\b)/.test(t1+d1);
    const quality=/^(?:tit|plat)/.test(word)?1.6:word==="gold"?1.35:word?1.05:series?series.quality:eighty?0.85:PSU_GOOD_RE.test(t1+d1)?0.8:0.5;
    const gap=/\b(?:bez|nema|nemam|nedostaj[eu]|fal[ei]) (?:(?:sve|svih|samo|jedan|ostal\w*|dodatn\w*|modularn\w*|originaln\w*|pcie|sata|gpu|cpu) ){0,2}kabl\w*\b(?! (?:za struju|za uticnicu|za zid))/g,f=t1+d1;
    let m,noCables=false;while((m=gap.exec(f)))if(!/\bne $/.test(f.slice(0,m.index)))noCables=true;
    /* Gigabyte swapped these two models in 2021 after units blew up in tests */
    return {watts,quality,basic:quality<=0.5,rated:!!(word||series||eighty),noCables,risky:/\bp ?(?:750|850) ?gm\b/.test(f),model:series&&series.model};
  }

  /* A price belongs to one size of drive and one quality of power supply, never to all of them. An exact model has its own key, and its
     groupKey is the size or rating it belongs to: used for pins, comparables and memory until the model has enough of its own. */
  /* Drive health the seller states ("97% health", "zdravlje 98%", "Health: 60%"). Used KP asks (December 2026): 90-100% sells at
     the normal price, about 60% at half, about 10% at a fifth. A worn drive is valued that way and never taught as the market. */
  const DRIVE_HEALTH_RE=/\b(?:health|helt\w*|zdravlj\w*)\s*(?:je\s*)?:?\s*(\d{1,3})\s*%|\b(\d{1,3})\s*%\s*(?:health|helt\w*|zdravlj\w*)/;
  function driveHealth(t){const m=fold(t).match(DRIVE_HEALTH_RE);if(!m)return null;const v=Number(m[1]||m[2]);return v>=0&&v<=100?v:null}
  function driveWear(h){return h==null||h>=80?1:h>=50?0.5:0.2}
  function storageComponent(s,pos,exact){
    const size=[120,250,500,1000,2000,4000,8000].find(x=>s.gb>=x*0.9&&s.gb<=x*1.1)||s.gb,score={HDD:8,SSD:30,NVME:55}[s.type],group="sto:"+s.type.toLowerCase()+":"+size;
    return {cat:"STORAGE",tbw:exact?.tbw||0,name:(exact?exact.name:s.type)+" "+(s.gb>=1000?(s.gb/1000)+"TB":s.gb+"GB"),type:s.type,gb:s.gb,score,tier:tierOf(score),key:group+(exact?":"+exact.id:""),groupKey:exact?group:null,pos};
  }
  const PSU_UNSAFE_RE=/\b(?:dimi|dimio|zadimi\w*|iskri\w*|varnic\w*|smrdi na (?:izgor|paljen)\w*|naduven\w* kondenzator\w*|kondenzator\w* (?:su |je )?naduven\w*|puk(?:ao|la|nuo) kondenzator\w*|izgorel\w* osigurac\w*|udara struj\w*)\b/;
  function psuComponent(p){
    const q=p.quality>=1.5?"platinum":p.quality>=1.2?"gold":p.quality>=1?"bronze":"";
    const group="psu:"+p.watts+(q?":"+q:p.basic?":basic":""),model=p.model&&p.model.watts===p.watts?p.model.name:null;
    /* a verified certification of the identified model counts when the ad leaves it out (value only, not a quality rating) */
    /* the 80 PLUS level and the Cybenetics ETA level stay separate fields; either one, when stated by a source, sets the efficiency class */
    if(p.dna){const EQ={WHITE:0.85,BRONZE:1.05,SILVER:1.2,GOLD:1.35,PLATINUM:1.6,DIAMOND:1.6,TITANIUM:1.6};const dq=Math.max(EQ[p.dna.efficiency]||0,EQ[p.dna.cybenetics]||0);return {cat:"PSU",name:p.dna.name+" PSU",watts:p.watts,quality:Math.max(p.quality||0,dq)||p.quality,score:null,tier:null,key:group+":"+(model?model.toLowerCase().replace(/[^a-z0-9]/g,""):p.dna.id),groupKey:group,basic:false,rated:!!p.rated,noCables:!!p.noCables,dna:p.dna,pos:900}}
    return {cat:"PSU",name:model?model+" "+(q?q+" ":"")+"PSU":p.watts+"W "+(q?q+" ":"")+"PSU",watts:p.watts,quality:p.quality,score:null,tier:null,key:group+(model?":"+model.toLowerCase().replace(/[^a-z0-9]/g,""):""),groupKey:model?group:null,basic:!!p.basic,rated:!!p.rated,noCables:!!p.noCables,pos:900};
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
    if(comp.chipKey&&user[comp.chipKey]!=null&&isFinite(Number(user[comp.chipKey])))return {eur:Number(user[comp.chipKey]),basis:"USER",quality:1};
    if(comp.groupKey&&user[comp.groupKey]!=null&&isFinite(Number(user[comp.groupKey])))return {eur:Number(user[comp.groupKey]),basis:"USER",quality:1};
    const model=comp.entry&&String(comp.entry.model).replace(/^(RTX 3060 Ti 8GB) GDDR6X?$/i,"$1");
    const calibrated=comp.cat==="GPU"&&GPU_PRICE_FORGE[model];
    if(calibrated){
      const premium=!!ctx.premiumGpu&& !comp.ambiguous && !comp.vramMismatch;
      const eur=calibrated[premium?1:0], evidence=calibrated[2];
      return {eur,basis:"REF",quality:evidence==="M"?0.8:evidence==="L"?0.65:0.55,ref:{rsd:round(eurToRsd(eur)),asOf:"2026-11",age:refAgeDays("2026-11",ctx.now),kind:"MANUAL",note:"PRICE FORGE: "+(premium?"premium":"standard")+" resale estimate; "+({M:"moderate",L:"low",E:"extrapolated / very low"}[evidence])+" evidence",evidence,premium}};
    }
    const ref=key&&MANUAL_REFS[key]||comp.groupKey&&MANUAL_REFS[comp.groupKey];
    if(ref)return {eur:ref.rsd/FX_EUR_RSD,basis:"REF",quality:1,ref:Object.assign({age:refAgeDays(ref.asOf,ctx.now)},ref)};
    const sg=seedIndex();
    if(comp.donor)return {eur:comp.seedEur,basis:"DONOR",quality:0.5};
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
      let v=MOBO_CHIPSET_EUR[String(comp.chipset||"").toLowerCase()];
      if(v!=null){
        let q=0.7;
        /* a known model is priced by its own catalog rating against its chipset average, never as a generic chipset board */
        if(comp.modelKnown&&comp.score!=null&&comp.chipAvg){v=v*Math.max(0.7,Math.min(1.6,Math.pow(comp.score/comp.chipAvg,1.2)));q=0.8}
        if(comp.oem){v*=0.4;q=0.5}
        return {eur:v,basis:"RULE",quality:q};
      }
    }
    if(comp.cat==="RAM"&&comp.total&&comp.ddr===4){
      const age=refAgeDays(REF_DDR4_ASOF,ctx.now);
      return {eur:comp.total*(REF_DDR4_16GB_EUR/16),basis:"REF",quality:0.85,ref:{rsd:Math.round(REF_DDR4_16GB_EUR*FX_EUR_RSD),asOf:REF_DDR4_ASOF,kind:"MANUAL",age,note:"16GB DDR4 kit is about €85"}};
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
      /* an identified model is worth its generation's share of the wattage value (Hardware DNA), never more */
      const gen=comp.dna&&DNA?DNA.psuValueFactor(comp.dna):1;
      return {eur:base*(comp.quality||0.8)*(comp.noCables?0.6:1)*gen,basis:"RULE",quality:comp.rated?0.65:0.5,dna:comp.dna?{model:comp.dna.model,generation:comp.dna.generation,identity:comp.dna.identity,factor:gen}:null};
    }
    if(comp.cat==="CASE")return {eur:20,basis:"RULE",quality:0.4};
    if(comp.cat==="COOLER")return {eur:15,basis:"RULE",quality:0.4};
    return null;
  }

  /* ---------- identification ---------- */
  /* Quantity is an offer property, not a model suffix or a module/fan count.
     Never multiply a component estimate without explicit evidence of a lot price. */
  function offerQuantity(title,desc,component){
    /* the 2 in "M.2 NVMe" is a slot name, not a count */
    const slot=s=>component.cat==="STORAGE"?s.replace(/\bm\s?\.?\s?2\b/g," "):s;
    const text=slot(fold(title+" . "+desc)), heading=slot(fold(title));
    const nouns={GPU:"(?:grafick\\w*\\s+kartic\\w*|grafick\\w*|kartic\\w*|gpu(?:s)?|graphics\\s+cards?)",CPU:"(?:procesor\\w*|cpu(?:s)?)",MOBO:"(?:maticn\\w*\\s+ploc\\w*|motherboards?)",STORAGE:"(?:ssd\\b|hdd\\b|nvme\\b|disk\\w*)",PSU:"(?:napajanj\\w*|psu(?:s)?)",RAM:"(?:kitov\\w*|kit(?:s)?|setov\\w*|set(?:s)?|komplet\\w*)"}[component.cat];
    if(!nouns)return {};
    const counts=new Set(), words={dva:2,dve:2,tri:3,cetiri:4,pet:5,sest:6,sedam:7,osam:8};
    const add=m=>{const n=words[m[1]]||Number(m[1]);if(Number.isInteger(n)&&n>1&&n<=99)counts.add(n)};
    const number="([2-9]|[1-9][0-9]|dva|dve|tri|cetiri|pet|sest|sedam|osam)";
    for(const m of text.matchAll(new RegExp("\\b"+number+"\\s+"+nouns,"g")))add(m);
    // Bare komada in descriptions can refer to fans, cables etc. Only accept
    // a title-level terminal count, or a count directly tied to the product.
    if(component.cat!=="RAM"){
      for(const m of heading.matchAll(/\b([2-9]|[1-9][0-9])\s*(?:komada|kom)\.?\s*$/g))add(m);
    }
    // Count-first expressions only; X3, 3X, GDDR5X and Ryzen suffixes are not counts.
    const modelLead={GPU:"(?:(?:nvidia|geforce|amd|radeon|msi|asus|gigabyte|zotac|inno3d|evga|sapphire|powercolor|palit|gainward|pny|xfx)\\s+)*(?:gtx|rtx|rx|gt|arc)\\s*\\d",CPU:"(?:(?:amd|intel)\\s+)?(?:ryzen|core|i[3579])\\b",MOBO:"(?:(?:asus|msi|gigabyte|asrock)\\s+)?(?:[abhxz]\\d{3}|maticn)",STORAGE:"(?:ssd|hdd|nvme)\\b",PSU:"(?:psu|napajanj)",RAM:"(?:kit|set)\\b"}[component.cat];
    if(modelLead)for(const m of heading.matchAll(new RegExp("(?<!\\b(?:ventus|windforce|gaming|eagle|trio|twin|triple|dual|fan|oc|ultra|verto|phoenix|stix|ghost|ichill|jetstream|gamerock|speedster|pulse|nitro|challenger)\\s*)(?:^|\\s)([2-9]|[1-9][0-9])\\s*[xÃ—]\\s*(?="+modelLead+")","g")))add(m);
    const perUnit=/\b(?:po\s+(?:komadu|kom\b|kartici|jednoj|jednom)|cena\s+po\b|svaka\b|svaku\b|pojedinacno|zasebno|each\b|per\s+unit)\b/.test(text)||/\/\s*(?:kom\b|komadu\b)/.test(text);
    const lot=/\b(?:cena\s+(?:je\s+)?(?:za\s+)?(?:sve\b|obe\b|oba\b|ceo\s+lot\b|ceo\s+paket\b|komplet\b)|(?:sve|obe|oba)\s+zajedno\b|ukupna\s+cena\b|ukupno\s+\d[\d.,]*\s*(?:eur\b|din\b|rsd\b)|(?:lot|bundle)\s+price\b|price\s+for\s+all\b)\b/.test(text);
    if(perUnit&&lot)return {unclear:true};
    if(perUnit)return {perUnit:true};
    if(counts.size!==1)return counts.size?{unclear:true}:{};
    const count=Array.from(counts)[0];
    return lot?{qty:count}:{unclear:true,count};
  }
  /* Tested on f1, where "x080" is still one word. Sapphire sold its mining cards as GPRO X060 / X070 / X080. */
  const MINING_EDITION_RE=/ gpro|\bx0[5-9]0\b|(?<!\b(?:nije|nisu|nikad|nikada|not|no) )\bmining (?:edition|card)\b/;
  /* The ad says, outright or in passing, that a graphics card cannot drive a monitor by itself. */
  function noVideoOut(text){
    const t=text.replace(/display ?port\w*/g,"dp").replace(/\s+/g," ");
    if(/\b(?:nema|nemaju|bez|ne poseduje|no|without)(?: (?:nikakv\w*|nijed\w*|ijed\w*|video|graficki\w*))* (?:izlaz\w*|portov\w*|video konektor\w*|(?:display )?outputs?)\b(?! za (?:dvi|vga|dp|usb|struj|napaj|dodatn|rgb))/.test(t))return true;
    const hdmi=/\b(?:nema|bez|ne poseduje|no|without) hdmi\b(?! ?(?:kab|adapt|\d))/.exec(t);
    if(hdmi&&(/^ (?:\w+ )?(?:ni|niti|ili|or|nor) (?:dp|dvi|vga)\b/.test(t.slice(hdmi.index+hdmi[0].length))||!/\b(?:\d ?x ?)?(?:dp|dvi|vga|mini ?dp)\b/.test(t)))return true;
    if(/\bradi (?:samo |iskljucivo |jedino )?(?:sa|uz|preko|kroz) (?:integrisan|igpu)/.test(t))return true;
    if(/\b(?:slika|sliku|signal|prikaz|monitor|koristi\w*)\b[^.]{0,40}\b(?:preko|kroz) (?:integrisan|igpu|maticn)/.test(t))return true;
    return /\b(?:dodati|dodavanje|ugraditi|zalemiti|dodat|naknadno)\b[^.]{0,20}\b(?:hdmi|dp|video) (?:port|izlaz|konektor)|\b(?:hdmi|dp|video) (?:port|izlaz|konektor)\w*[^.]{0,20}\b(?:dodat|naknadno)\b/.test(t);
  }
  function identify(ad,ctx){
    const out=identifyAd(ad,ctx),text=s=>n1(stripComparisons(String(s||"")));
    /* only for a card sold alone: a board or a whole PC may lack HDMI and still be fine */
    if(out.category==="GPU"&&!out.excluded&&out.flags&&out.flags.indexOf("MINING_EDITION")<0&&noVideoOut(text(ad.title)+". "+text(ad.desc)))out.flags.push("MINING_EDITION");
    /* Seller titles can say only "8GB DDR4"; the full Serbian description must decide server RAM. */
    const ramListing=out.category==="RAM"||(out.category==="DEALER_LIST"&&(ad.categoryHint||pathCategory(ad.url))==="RAM");
    if(ramListing){
      const clauses=fold(String(ad.title||"")+". "+String(ad.desc||"")).split(/[.!?;\n]+/);
      if(clauses.some(raw=>{
        /* Not server RAM: every DDR5 stick has on-die ECC, and sellers say when RAM is not ECC or a board does not support it. */
        const s=raw.replace(/\b(?:on[ -]?die ecc|ondie ecc|non[ -]?ecc|bez ecc|nije ecc|no ecc|not ecc|without ecc|ne podrzava(?:ju)? ecc|ne radi (?:sa|na) ecc)\b/g," ");
        return /\b(?:rdimm|lrdimm|ecc)\b/.test(s)||/\bregistered (?:ecc|ram|memory|dimm|memorij\w*)\b|\becc registered\b|\bregistrovan\w* (?:ecc|ram|memorij\w*|dimm)\b/.test(s)||/\bserversk\w*\b[^.]{0,40}\b(?:ram|memorij\w*|dimm)\b|\b(?:ram|memorij\w*|dimm)\b[^.]{0,40}\bserversk\w*\b|\bserver (?:ram|memory|dimm)\b/.test(s);
      }))out.flags.push("SERVER_RAM");
    }
    if(!out.excluded&&!out.flags.includes("SERVER_RAM")){
      const t=condText((ad.title||"")+". "+(ad.desc||""));
      const restriction=saleRestriction(t);
      if(restriction==="BOX_ONLY"){out.accessoryBox=true}
      else if(restriction)out.excluded=restriction;
      out.riskReason=hardwareRisk(t)||writeRisk(ad,out.components);
      if(out.riskReason)out.flags.push("HARDWARE_RISK");
    }
    return out;
  }
  function identifyAd(ad,ctx){
    const rawTitle=String(ad.title||""),rawDesc=String(ad.desc||"");
    /* the name written twice, "GTX1660 GTX 1660 Super", is the fuller one; with a slash between them it may be two cards */
    const title=stripComparisons(rawTitle).replace(/\b(?:gtx|rtx|rx) ?(\d{4}) +(?=(?:(?:gtx|rtx|rx) ?)?\1 ?(?:super|ti|xtx?)\b)/gi,"")
      /* shops write "Ryzen 5 76 00 X" */
      .replace(/\b(ryzen ?[3579] (?:pro )?)(\d\d) (00)(?: (x3d|xt|x|gt|g|f)\b)?/gi,(_m,a,b,c,d)=>a+b+c+(d||""));
    const desc=stripComparisons(rawDesc);
    const t1=n1(title),t2=n2(title);
    const d1=n1(desc),d2=n2(desc);
    const f1=t1+" "+d1,f2=t2+" "+d2;
    const flags=[];
    const cat=ctx.catalog;
    const hint=ad.categoryHint||pathCategory(ad.url);
    const out={category:"UNIDENTIFIED",components:[],flags,excluded:null};

    const wantedWord=hasAny(t1,KEYWORDS.wanted.map(w=>" "+w));
    if(wantedWord&&/\b(otkup|kupujem|trazim|kupicu|kupim|otkupljujem|trazi se|potrebn\w*)\b/.test(t1.slice(0,60))){out.category="WANTED";out.excluded="WANTED";return out}
    if(String(ad.url||"").includes("laptop-i-tablet/laptopovi/")||hasAny(t1,KEYWORDS.laptop.map(w=>" "+w))&&!/\bza desktop\b/.test(t1)){out.category="LAPTOP";out.excluded="LAPTOP";return out}
    const exRules=((ctx.gpuRules&&ctx.gpuRules.excluded_variant_patterns)||[]).map(x=>{try{return new RegExp(String(x).replace(/\\b/g,"\\b"),"i")}catch(_e){return null}}).filter(Boolean);
    const rawT=fold(title);
    const exGpu=EXCLUDED_GPU_RE.some(re=>re.test(t2))||exRules.some(re=>re.test(rawT))||/\b(quadro|tesla|rtx a\d{3,4}|max-?q|firepro|radeon pro)\b/.test(fold(desc).slice(0,160))&&/\b(grafi|gpu|kartic|vga)/.test(t1)&&!findGpuQuick(t2,cat);
    const exMining=MINING_ONLY_RE.some(re=>re.test(t1)||re.test(t2));
    /* A workstation or mining card is excluded from a premium flipping rig, but inside a PC or bundle the rest still has value:
       the card gets a small donor value and the ad stays (brief 03). Laptop parts and plain card ads remain excluded. */
    let donorGpu=null;
    if(exGpu||exMining){
      const mobile=MOBILE_GPU_RE.some(re=>re.test(t2));
      const pcCtx=!mobile&&(findCpu(t1,t2,cat,hint,f1)||hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w)));
      if(pcCtx){donorGpu={name:exMining?"Mining-only card (donor value)":"Workstation card (donor value)"};flags.push("EXCLUDED_PART")}
      else if(exGpu){out.category="LAPTOP";out.excluded="MOBILE_OR_PRO_GPU";return out}
      else{out.category="GPU";out.excluded="MINING_ONLY";return out}
    }
    if(PARTS_ONLY_RE.some(re=>re.test(t1))&&(/\b(gpu|kartic|vga|geforce|radeon|rtx|gtx|rx|gt)\b/.test(t1)||findGpuQuick(t2,cat))){out.category="GPU";out.excluded="PARTS_ONLY";return out}
    if(hasAny(t1,KEYWORDS.service.map(w=>" "+w))&&!/\bkartica\b/.test(t1)&&!findGpuQuick(t2,cat)){out.category="SERVICE";out.excluded="SERVICE";return out}

    const cond=interpretCondition(rawTitle+". "+rawDesc);
    cond.kp=normalizeKpCondition(ad.kpCondition);
    cond.cls=conditionClassOf(cond,cond.kp);
    out.cond=cond;
    const kpFault=cond.kp==="DAMAGED"||cond.kp==="DEFECTIVE";
    if(cond.defect.length||kpFault)flags.push("DEFECT");
    if(kpFault)flags.push("KP_DEFECT");
    if(cond.cls==="CONTRADICTORY")flags.push("CONDITION_CONFLICT");
    if(cond.mining.length)flags.push("MINING");
    else if(cond.miningDenied)flags.push("MINING_DENIED");
    if(MINING_EDITION_RE.test(f1))flags.push("MINING_EDITION");
    if(hasAny(f1,KEYWORDS.payFirst.map(w=>" "+w)))flags.push("PAY_FIRST");
    if(hasAny(f1,KEYWORDS.shipOnly.map(w=>" "+w)))flags.push("SHIP_ONLY");
    if(cond.untested.length)flags.push("UNTESTED");
    if(cond.repaired.length)flags.push("REPAIRED");
    if(hasAny(f1,KEYWORDS.coolingIssue.map(w=>" "+w)))flags.push("COOLING_ISSUE");
    if(cond.sold)flags.push("POSSIBLY_SOLD");
    if(condScan(condText(rawTitle),COND.sold).hits.length||/^ ?(?:rezervisan|prodat)[oa]?\b/.test(d1))flags.push("SOLD_IN_TITLE");
    if(cond.stock)flags.push("STOCK_PHOTO");
    if(isNewItem(ad,cond,rawTitle,rawDesc))flags.push("NEW_ITEM");
    if(cond.evidence.length)flags.push("EVIDENCE");
    else if(cond.claims.length&&!cond.defect.length)flags.push("CLAIM_ONLY");
    if(/\b(vec od|cene od|cena od)\b/.test(fold(title+" "+desc))||/(?:^|\s)od \d[\d.]*\s?(?:€|eur|din|rsd)/.test(fold(title)))flags.push("PRICE_FROM");
    if(/\b2048 ?sp\b/.test(f1+" "+f2))flags.push("CUT_DOWN");
    if(hasAny(t1,KEYWORDS.swap.map(w=>" "+w)))flags.push("SWAP");
    if(/\b(kutij\w*)\b/.test(t1)&&(/^ ?(kutij\w*|prazna kutija|box)\b/.test(t1)||/\bkutija,? nova\b/.test(t1)||/^ ?(?:na prodaju |prodajem )?(?:samo |prazn[au] |originaln[au] |fabrick[au] )*kutij[au] (?:za|od)\b/.test(d1)))out.accessoryBox=true;

    const cpu=findCpu(t1,t2,cat,hint,f1);
    /* "Ryzen 5 5600XT" is a processor, not an RX 5600 XT: its name is blanked before looking for a graphics card */
    const g2=t2.replace(/\bryzen (?:[3579] )?(?:pro )?\d{4}(?: (?:x 3 ?d|xt|x|gt|g|f)\b)?/g,x=>" ".repeat(x.length));
    /* A bare "5600XT" alongside Ryzen variants is another CPU option. Require a graphics cue before inferring a GPU from a CPU listing. */
    const gpuCue=/\b(?:rx|rtx|gtx|radeon|geforce|nvidia)\b/.test(t1);
    const gpu=donorGpu?null:((!cpu||gpuCue?findGpu(g2,cat,ctx.gpuRules,cpu?null:hint):null)||(hint==="GPU"&&!cpu?findGpu(n2(slugTitle(ad.url)),cat,ctx.gpuRules,hint):null));
    const mobo=findMobo(t1,cat,d1);
    {
      const segs=title.split(/\s*[\/|]\s*|(?<=\d{3,4} ?(?:xtx?|ti|super|gre)?) ?[-,] ?(?=(?:(?:rx|rtx|gtx) ?)?\d{3,4} ?(?:xtx?|ti|super|gre)?(?![\w.]))/i).filter(x=>/\d{3,4}/.test(x)&&!/\b(ryzen|core|i[3579]|ssd|nvme|hdd|ddr\d?|gb|tb|mhz|w)\b/i.test(x.replace(/\b(rtx|gtx|rx) ?\d+ ?(gb|g)\b/ig,""))).length;
      if(segs>=3&&!cpu&&!hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w))&&(gpu||/\b(kartic|graficke|rtx|gtx|rx)\b/.test(t1))){out.category="DEALER_LIST";out.dealer=segs;flags.push("DEALER_LIST");out.components=[];return out}
    }
    if(!gpu&&!mobo&&/\bryzen\b/.test(t1)&&!/\b(?:ddr\d?|\d+ ?gb)\b/.test(t1)){
      const nums=uniq((t1.match(/\b[1-9][1-9]00(?:x3d|xt|x|gt|g|f)?\b(?! ?mhz)/g)||[]).filter(x=>buildIndex(cat).cpuByNum[x]));
      if(nums.length>=3){out.category="DEALER_LIST";out.dealer=nums.length;flags.push("DEALER_LIST");out.components=[];return out}
    }
    if(gpu&&gpu.ambiguous){const g3=findGpu(f2,cat,ctx.gpuRules,null);if(g3&&g3.fam===gpu.fam&&!g3.ambiguous)Object.assign(gpu,g3)}
    const legacy=(!gpu&&!cpu&&!donorGpu)?(findLegacyGpu(t2)||findLegacyGpu(t1)):null;
    const gpuMarker=/\b(gt|gtx|rtx|rx|gts|geforce|radeon|nvidia|vga|gddr ?[56]x?|gv ?n ?\d{3,4}|grafi\w*)\b/.test(t1);
    let ram=(gpu||legacy)?null:findRam(t1,t2);
    if(ram&&gpuMarker&&!hasAny(t1,KEYWORDS.ramWords.map(w=>" "+w+" ")))ram=null;
    const driveAd=hint==="STORAGE"&&!cpu&&!gpu&&!mobo?readDrive(t1):null;
    if(driveAd&&driveAd.list){out.category="DEALER_LIST";out.dealer=driveAd.list;out.dealerOf="sizes";flags.push("DEALER_LIST");return out}
    const sto=driveAd||findStorage(t1);
    /* "NVMe SSD 256GB memorija": the drive's own size, not RAM */
    if(ram&&sto&&!ram.ddr&&(driveAd||ram.total===sto.gb))ram=null;
    const psuAd=!cpu&&!gpu&&!mobo&&(hint==="PSU"||(!hint&&/\b(?:napajanj\w*|psu)\b/.test(t1)&&!ram&&!sto&&!hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w))));
    const psu=psuAd?readPsu(t1,d1):findPsu(t1);
    if(psu&&psu.excluded){out.category="PSU";out.excluded=psu.excluded;return out}
    if(psu&&psu.list){out.category="DEALER_LIST";out.dealer=psu.list;flags.push("DEALER_LIST");return out}
    if(psu&&psu.noCables)flags.push("NO_CABLES");
    /* the model lookup runs when the power supply is the whole ad, named "napajanje" or not */
    if(psu&&DNA&&(psuAd||(!cpu&&!gpu&&!mobo&&!ram&&!sto))){const rec=DNA.psuIdentify(rawTitle,rawDesc,psu.watts,CUR_YEAR);if(rec)psu.dna=rec}
    /* a power supply that smokes, sparks or has swollen capacitors is unsafe in any rig: JUNK, never a deal */
    if(psu&&psuAd&&PSU_UNSAFE_RE.test(f1))flags.push("PSU_UNSAFE");
    if(psu&&psu.risky)flags.push("RISKY_PSU");
    const comps=[];

    if(gpu){
      const e=gpu.entry;
      comps.push({cat:"GPU",name:e.model,entry:e,score:Number(e.overall)||Number(e.pn_score)||Number(e.score)||0,tier:tierName(e,Number(e.overall)||Number(e.score)),key:"gpu:"+fold(e.model).replace(/[^a-z0-9]/g,""),ambiguous:gpu.ambiguous,alts:gpu.alts,pos:gpu.pos,multi:gpu.multiFamilies,vramMismatch:gpu.vramMismatch,vramClaimed:gpu.vramClaimed});
    }
    if(donorGpu)comps.push({cat:"GPU",name:donorGpu.name,entry:null,donor:true,seedEur:10,score:3,tier:"POOR",key:null,pos:0});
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
    if(mobo&&(mobo.moboWord||mobo.brand||!gpu)){
      const mm=mobo.model;
      comps.push({cat:"MOBO",name:mm?(mm.brand+" "+mm.model):mobo.raw+" board",chipset:mobo.chipset,score:mobo.score,chipAvg:mobo.chipAvg,modelKnown:!!mm,oem:mobo.oem&&!mm,form:mm?mm.form_factor:mobo.formStated,vrm:mm?Number(mm.vrm_power):null,tier:mobo.score!=null?tierOf(mobo.score,CPU_TIER_MAX):null,key:mm?"mobo:"+fold(mm.brand+mm.model).replace(/[^a-z0-9]/g,""):"mobo:"+mobo.chipset.toLowerCase(),chipKey:"mobo:"+mobo.chipset.toLowerCase(),pos:mobo.pos});
      if(!mm)flags.push("BOARD_MODEL_UNKNOWN");
      if(mobo.modelAmbiguous)flags.push("BOARD_MODEL_UNCLEAR");
      if(mobo.oem&&!mm)flags.push("OEM_BOARD");
      if(mobo.lga1700&&!mobo.ddrStated)flags.push("LGA1700_DDR_VERIFY");
      if(mobo.lga1700&&mobo.ddrStated===5)flags.push("DDR5_PLATFORM");
      if(/\b(m ?\.?2|m2)\b/.test(f1)&&/\bsata\b/.test(f1)&&!/\bnvme\b/.test(f1))flags.push("M2_SATA_ONLY");
    }
    /* An absent rear I/O shield is an accessory issue, not a board failure. Surface it for inspection; its cost is unknown. */
    if(mobo&&(rawTitle+". "+rawDesc).split(/[.!?;\n]+/).some(missingShieldClaim))flags.push("MISSING_IO_SHIELD");
    if(ram&&ram.total&&(ram.ddr||!gpu&&!cpu))comps.push(ramComponent(ram));
    if(sto&&sto.gb&&(!gpu||sto.gb))comps.push(storageComponent(sto,900,exactStorage(title,sto,cat)));
    if(psu&&!cpu&&(!gpu||/\+[^+]*\b(?:napajanj|psu)/i.test(title)))comps.push(psuComponent(psu));
    if(!comps.length&&!psuAd){
      if(hasAny(t1,KEYWORDS.caseWords.map(w=>" "+w)))comps.push({cat:"CASE",name:"PC case",score:null,tier:null,key:"case",pos:0});
      else if(hasAny(t1,KEYWORDS.coolerWords.map(w=>" "+w)))comps.push({cat:"COOLER",name:"CPU cooler",score:null,tier:null,key:"cooler",pos:0});
    }
    comps.sort((a,b)=>(a.pos||0)-(b.pos||0));
    out.components=comps;

    const pcWord=hasAny(" "+t1,KEYWORDS.pc.map(w=>w.charAt(0)===" "?w:" "+w));
    const bigSet=comps.some(c=>c.cat==="GPU")&&comps.some(c=>c.cat==="CPU");
    /* half configuration: processor and board (often RAM) without a graphics card, case or power supply */
    const halfWord=/\b(?:polu|pola|pol)[ -]?(?:konfiguracij\w*|racunar\w*|kompjuter\w*|komplet\w*)/.test(t1);
    const core=!comps.some(c=>c.cat==="GPU")&&comps.some(c=>c.cat==="CPU")&&comps.some(c=>c.cat==="MOBO");
    const onlyCore=core&&!sto&&!findPsu(f1)&&!/\b(?:racunar\w*|kompjuter\w*|pc)\b/.test(t1)&&!hasAny(f1,KEYWORDS.caseWords.map(w=>" "+w));
    if(core||(halfWord&&!bigSet))out.half=true;
    if(bigSet||(pcWord&&comps.length>=2&&!halfWord&&!onlyCore))out.category="FULL_PC";
    else if(comps.length>=2)out.category="BUNDLE";
    else if(comps.length===1)out.category=comps[0].cat;
    if(out.category==="FULL_PC"||out.category==="BUNDLE"){
      const extra=[];
      const dRam=ram||findRam(d1,d2),dSto=sto||findStorage(d1);
      /* a card sold with a power supply or a second card: "8GB DDR5" is its own memory */
      const cardOnly=out.category==="BUNDLE"&&comps.some(c=>c.cat==="GPU")&&!comps.some(c=>c.cat==="CPU"||c.cat==="MOBO");
      if(!cardOnly&&!comps.some(c=>c.cat==="RAM")){const r=pcRam(f1)||(()=>{const q=findRam(f1,f2);return q&&q.ddr?q:null})();if(r&&r.total)extra.push(ramComponent(r.ddr?r:Object.assign({},r,{ddr:4})));else{
        const vrams=comps.filter(c=>c.cat==="GPU").map(c=>{const m=String(c.name).match(/(\d+)GB/);return m?Number(m[1]):0});
        let g,rg=/\b(\d{1,3}) ?gb\b/g,pick=0;
        while((g=rg.exec(f1))){const n=Number(g[1]);const pre=f1.slice(Math.max(0,g.index-6),g.index);const post=f1.slice(g.index+g[0].length,g.index+g[0].length+8);if(out.category==="FULL_PC"&&vrams.indexOf(n)<0&&[4,8,12,16,24,32,48,64,128].indexOf(n)>=0&&!/(ssd|nvme|hdd) $/.test(pre)&&!(n>=120&&/^ ?(ssd|nvme|hdd)/.test(post))){pick=n;break}}
        if(!pick&&out.half){
          /* "16GB 3200": a size next to a memory speed is RAM even without the word */
          const q=f1.match(/\b(?:(\d)\s?x\s?)?(\d{1,2})\s?gb\s?(?:2133|2400|2666|2800|2933|3000|3200|3400|3600|3733|3800|4000)\b/),c5=comps.some(c=>c.cat==="CPU"&&/Ryzen \d (7|8|9)\d{3}/i.test(c.name)||/^(b650|b840|b850|x670|x870|a620)/i.test(c.chipset||""));
          if(q&&!c5)pick=Number(q[1]||1)*Number(q[2]);
        }
        if(pick){extra.push(ramComponent({ddr:4,total:pick,sticks:1,speed:0}));flags.push("RAM_GUESSED")}
      }}
      if(!comps.some(c=>c.cat==="PSU")){const pw=findPsu(f1);if(pw&&pw.watts)extra.push(psuComponent(pw))}
      if(!comps.some(c=>c.cat==="STORAGE")){const s=findStorage(f1);if(s&&s.gb)extra.push(storageComponent(s,901,exactStorage(title,s,cat)))}
      void dRam;void dSto;
      out.components=comps.concat(extra);
      if(!out.components.some(c=>c.cat==="GPU"&&c.entry)||!out.components.some(c=>c.cat==="CPU"&&c.entry)){}
    }
    if(!comps.length&&hint){
      const hintCat=hint==="LAPTOP"?null:hint;
      if(hintCat){out.category="UNIDENTIFIED";out.hint=hintCat}
    }
    if(!comps.length&&gpu===null&&hint==="GPU")out.hint="GPU";
    if(out.components.length===1&&out.category!=="FULL_PC"){const q=offerQuantity(title,desc,out.components[0]);if(q.qty)out.qty=q.qty;if(q.perUnit)out.perUnit=true;if(q.unclear){flags.push("QTY_UNCLEAR");out.unclearCount=q.count||0}}
    if(out.category==="GPU"&&/\b(?:kraken\s*(?:g12|x\d{2,3}|z\d{2,3})|aio|vodeno\s+hladjenje|water\s+cooler)\b/.test(fold(title))&&/\+|\b(?:sa|with|uz|plus)\b/.test(fold(title)))flags.push("COOLER_BUNDLE");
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

  const COMP_SKIP=["MINING","MISSING_IO_SHIELD","HARDWARE_RISK","BOX_ONLY","SERVER_RAM","NEW_ITEM","WORN_DRIVE","BLOWER","NO_CABLES","RISKY_PSU","CONDITION_CONFLICT","COOLER_BUNDLE","QTY_UNCLEAR","DEFECT","UNTESTED","REPAIRED","MINING_EDITION","CUT_DOWN","DEALER_LIST","POSSIBLY_SOLD","PRICE_FROM","STOCK_PHOTO","MULTI_QTY","PER_UNIT","EXCLUDED_PART"];
  const RISK_CAP_FLAGS=["BLOWER","NO_CABLES","RISKY_PSU","PAY_FIRST","SHIP_ONLY","UNTESTED","REPAIRED","COOLING_ISSUE","MINING_EDITION","POSSIBLY_SOLD","PRICE_FROM","STOCK_PHOTO","LOW_LIQUIDITY","CATEGORY_MISMATCH","PRICE_MISMATCH","PRICE_PARTIAL","OEM_BOARD"];
  /* Money amounts written in the description, to compare with the listed price (brief 09). */
  /* What the seller says about the price. "Hitno" is ignored on purpose: dealers put it on their whole stock. */
  const PRICE_OPEN_RE=/\b(?:nije|nisu) fiksn\w*|\b(?:moguc\w*|moze|ima mesta za) (?:je )?(?:manj\w* |mal\w* |blag\w* )?(?:dogovor\w*|korekcij\w*|cenkanj\w*|pogadjanj\w*)(?! (?:oko |za )?(?:preuzimanj|isporuk|slanj|dostav|termin))|\bcena (?:je )?(?:po dogovoru|podlozna)/;
  const PRICE_FIRM_RE=/\bcen[ae] (?:je |su )?(?:fiksn\w*|zadnj\w*|poslednj\w*|konacn\w*)|\bfiksn[ao] cen\w*|\bfiksno\b|\b(?:zadnja|poslednja) cena\b|\b(?:bez|nema) (?:cenkanj\w*|pogadjanj\w*|spustanj\w*)|\bne spustam\b/;
  function priceStance(text){
    const t=condText(text);
    return PRICE_OPEN_RE.test(t)?"PRICE_OPEN":PRICE_FIRM_RE.test(t)?"PRICE_FIRM":null;
  }
  function descPrices(desc){
    const out=[],re=/(\d{1,3}(?:[. ]\d{3})+|\d+)\s*(?:€|eur\b|evra\b|evro\b|eura\b|din\b|rsd\b|dinara\b)/gi;let m;const t=String(desc||"");
    while((m=re.exec(t))){const p=parseMoney(m[0]);if(p&&p.rsd)out.push(p)}
    return out;
  }
  /* What it costs to finish a half build at market. Parts we cannot price are named, not guessed (brief 07, 17). */
  function completionFor(missing,comp){
    const names=uniq(missing||[]);
    let eur=0;const priced=[],unpriced=[];
    const ddr5=comp.some(c=>(c.cat==="CPU"&&c.entry&&/Ryzen \d (7|8|9)\d{3}/i.test(c.entry.model))||(c.cat==="MOBO"&&/^(b650|b840|b850|x670|x870|a620)/i.test(c.chipset||"")));
    names.forEach(n=>{
      if(n==="RAM"){if(ddr5)unpriced.push(n);else{eur+=REF_DDR4_16GB_EUR;priced.push("RAM")}}
      else if(COMPLETION_EUR[String(n).toLowerCase()]!=null){eur+=COMPLETION_EUR[String(n).toLowerCase()];priced.push(n)}
      else unpriced.push(n);
    });
    return {missing:names,unpriced,estRsd:round(eurToRsd(eur)),note:ddr5?"DDR5 memory is not priced here.":""};
  }
  /* A price nobody asks in earnest: one dinar, 1.111, 12345 and the like. Unknown, not cheap. */
  function isPlaceholderPrice(price){
    if(!price||price.amount==null)return false;
    if(price.free||price.amount<=0)return true;
    const a=Math.round(price.amount),s=String(a);
    if(price.currency==="EUR"&&a<=1)return true;
    if(price.currency!=="EUR"&&a<=11)return true;
    if(s.length>=4&&/^(\d)\1+$/.test(s))return true;
    return ["1234","12345","123456","4321","54321"].indexOf(s)>=0;
  }

  /* ---------- deep scan gate ----------
     A deep scan is the ad's own detail page read in full: complete title, complete description, the asking price and the
     official KP condition. With opts.deepGate a grade is FINAL only when a verified scan is bound to the listed ad by id,
     address, title and price and is under 24 hours old. Anything else fails closed: PROVISIONAL, capped below S, and kept
     out of comparables and remembered prices. Records are plain JSON so they survive storage and reloads unchanged.
     record: {v:1, status:"OK"|"FAILED", adId, url, scannedAt (ISO), title, priceRaw, description, descriptionComplete:true, kpCondition, error?} */
  const DEEP_SCHEMA_VERSION=1,DEEP_MAX_AGE_MS=24*3600*1000,DEEP_CLOCK_SKEW_MS=5*60*1000;
  const PROVISIONAL_MAX_GRADE="A";
  function deepTitleKey(s){return fold(s).replace(/(?:\.\.\.|…)\s*$/,"").replace(/[^a-z0-9]+/g," ").trim()}
  function priceIdentity(p){if(!p||p.unpriced||p.amount==null)return "NONE";if(p.free)return "FREE";return "RSD:"+p.rsd}
  function timeMs(v){if(v==null||v==="")return Date.now();if(typeof v==="number")return v;return Date.parse(v)}
  function verifyDeepScan(ad,rec,now){
    const bad=(status,reason)=>({ok:false,status,reason});
    if(rec==null)return bad("MISSING","No deep scan for this ad.");
    if(typeof rec!=="object"||Array.isArray(rec))return bad("SCHEMA","Deep scan record is not an object.");
    if(rec.v!==DEEP_SCHEMA_VERSION)return bad("SCHEMA","Unsupported deep scan version.");
    if(rec.status==="FAILED")return bad("FAILED","Deep scan failed"+(rec.error?": "+String(rec.error).slice(0,120):"")+".");
    if(rec.status!=="OK")return bad("SCHEMA","Deep scan status is not OK.");
    const id=ad&&ad.id!=null?String(ad.id):"";
    if(!/^\d+$/.test(id))return bad("ID_MISMATCH","The ad has no KP id to bind a deep scan to.");
    if(String(rec.adId)!==id)return bad("ID_MISMATCH","Deep scan belongs to another ad.");
    if(typeof rec.url!=="string"||!/^https:\/\/(?:www\.)?kupujemprodajem\.com\//i.test(rec.url)||adIdFromUrl(rec.url)!==id)return bad("ID_MISMATCH","Deep scan address does not match the ad.");
    const at=typeof rec.scannedAt==="string"?Date.parse(rec.scannedAt):NaN,nowMs=timeMs(now);
    if(!isFinite(at)||!isFinite(nowMs))return bad("SCHEMA","Deep scan time is missing or invalid.");
    if(at-nowMs>DEEP_CLOCK_SKEW_MS)return bad("SCHEMA","Deep scan time is in the future.");
    if(nowMs-at>DEEP_MAX_AGE_MS)return bad("STALE","Deep scan is older than 24 hours.");
    if(typeof rec.title!=="string"||!deepTitleKey(rec.title))return bad("SCHEMA","Deep scan has no title.");
    if(typeof rec.description!=="string"||rec.descriptionComplete!==true)return bad("INCOMPLETE","Description was not captured in full.");
    if(typeof rec.priceRaw!=="string")return bad("SCHEMA","Deep scan has no price field.");
    const kp=typeof rec.kpCondition==="string"?normalizeKpCondition(rec.kpCondition):null;
    if(!kp)return bad("SCHEMA","Official KP condition missing or not recognised.");
    const dt=deepTitleKey(rec.title),lt=deepTitleKey(ad.title||"");
    if(ad.urlOnly){
      const have={};dt.split(" ").forEach(w=>have[w]=1);
      if(!lt||!lt.split(" ").every(w=>have[w]))return bad("TITLE_MISMATCH","Deep scan title does not match the ad address.");
    }else if(!lt||(dt!==lt&&!(lt.length>=8&&dt.indexOf(lt)===0)))return bad("TITLE_MISMATCH","Deep scan title does not match the listing.");
    const dp=rec.priceRaw?parseMoney(rec.priceRaw):null;
    if(rec.priceRsd!=null&&(!dp||dp.rsd!==Number(rec.priceRsd)))return bad("SCHEMA","Deep scan price fields disagree.");
    if(!(ad.urlOnly&&!ad.priceRaw)){
      const lp=ad.priceRaw?parseMoney(ad.priceRaw):null;
      if(priceIdentity(lp)!==priceIdentity(dp))return bad("PRICE_MISMATCH","The price changed since the listing was captured.");
    }
    return {ok:true,status:"VERIFIED",reason:"",scannedAt:rec.scannedAt,ageHours:Math.round((nowMs-at)/360000)/10,kpCondition:kp};
  }
  function deepRecordFor(ad,opts){
    const scans=opts.deepScans,id=ad&&ad.id!=null?String(ad.id):"";
    if(scans&&typeof scans==="object"&&id&&Object.prototype.hasOwnProperty.call(scans,id))return scans[id];
    return ad&&ad.deep!==undefined?ad.deep:null;
  }

  /* ---------- analysis ---------- */
  /* The owner buys parts to build rigs, not to resell them. A good buy is this far under the normal used price, postage included. */
  const DEAL_PCT=15,DEAL_MIN_EUR=5;
  const GRADE_PROFIT_FLOOR_EUR={GOD:40,S:25,A:15};
  const OFFER_MIN_SHARE=0.5;   /* below half of the value an offer is not realistic, so none is suggested */
  function dealPct(settings){const n=Number(settings&&settings.dealPct);return settings&&settings.dealPct!=null&&n>=1&&n<=60?n:DEAL_PCT}
  /* The most to pay the seller so the part still counts as a good buy. */
  function goodPrice(r,settings){return Math.min(r.marketRsd*(1-dealPct(settings)/100),r.marketRsd-eurToRsd(DEAL_MIN_EUR))-(r.postageRsd||0)}
  function gradeFor(ratio,savingEur,tierName,opts){
    let g;
    if(ratio<=0.60)g="GOD";else if(ratio<=0.75)g="S";else if(ratio<=0.90)g="A";else if(ratio<=1.12)g="B";else g="JUNK";
    const cap=(g0,max)=>(GRADE_RANK[g0]<GRADE_RANK[max]?max:g0);
    if(savingEur<GRADE_PROFIT_FLOOR_EUR.A)g=cap(g,"B");
    else if(savingEur<GRADE_PROFIT_FLOOR_EUR.S)g=cap(g,"A");
    else if(savingEur<GRADE_PROFIT_FLOOR_EUR.GOD)g=cap(g,"S");
    if((tierName==="POOR")&&savingEur<40)g=cap(g,"B");
    if(opts&&opts.suspicious)g=cap(g,"A");
    return g;
  }
  /* Owner rule (2026-12-10): nothing weaker than the AM4 / DDR4 era is worth hunting. An ad whose CPU, GPU, board and RAM
     are all older than that (DDR3, Intel 2nd-5th gen, FX, H61/H81, Maxwell/Kepler and old Radeon cards, or cards weaker than
     a GTX 1050 Ti) keeps its place in the list but never grades above B. One AM4-era part in the ad lifts the cap. */
  const OLD_GPU_RE=/^(?:gtx? ?\d{3}\b|gtx titan|titan x maxwell|radeon hd|r[579] |geforce)/i,GPU_FLOOR_SCORE=7;
  const OLD_CPU_RE=/\bcore i[3579]-?[2-5]\d{3}|\b(?:fx|phenom|athlon ii|core 2|xeon e[35]|xeon x\d)\b/i;
  const OLD_CHIPSETS={H61:1,H67:1,P67:1,Z68:1,B75:1,H77:1,Z77:1,H81:1,B85:1,H87:1,Z87:1,H97:1,Z97:1};
  function partEra(c){
    if(!c)return 0;
    if(c.cat==="GPU"){if(c.donor)return 0;return c.legacy||OLD_GPU_RE.test(c.name||"")||(c.score!=null&&c.score<GPU_FLOOR_SCORE)?-1:1}
    if(c.cat==="CPU"){if(c.entry)return 1;return OLD_CPU_RE.test(c.name||"")?-1:0}
    if(c.cat==="MOBO")return c.chipset?(OLD_CHIPSETS[String(c.chipset).toUpperCase()]?-1:1):0;
    if(c.cat==="RAM")return c.ddr?(Number(c.ddr)<4?-1:1):0;
    return 0;
  }
  function belowAm4(comps){
    const eras=(comps||[]).map(partEra);
    return eras.indexOf(-1)>=0&&eras.indexOf(1)<0;
  }

  function analyze(parsedOrAds,opts){
    {const t=timeMs((opts&&opts.now)||null);CUR_YEAR=isFinite(t)?new Date(t).getUTCFullYear():new Date().getUTCFullYear();}
    opts=opts||{};
    const ads=Array.isArray(parsedOrAds)?parsedOrAds:(parsedOrAds&&parsedOrAds.ads)||[];
    const cat=catalogOf(opts);
    const ctx={catalog:cat,gpuRules:opts.gpuRules||null,userPrices:opts.userPrices||{},curves:buildCurves(cat),memory:opts.memory||null,paid:opts.paid||null,now:opts.now||null};
    const deepGate=!!opts.deepGate;
    const rows=ads.map(listing=>{
      let ad=listing,deep=null;
      if(deepGate){
        const rec=deepRecordFor(listing,opts);
        deep=verifyDeepScan(listing,rec,opts.now);
        if(deep.ok)ad=Object.assign({},listing,{title:rec.title,desc:rec.description,kpCondition:rec.kpCondition,priceRaw:listing.priceRaw||rec.priceRaw});
      }
      const price=ad.priceRaw?parseMoney(ad.priceRaw):null;
      const idn=identify(ad,ctx);
      if(!idn.excluded&&isBlower(ad,idn.components))idn.flags.push("BLOWER");
      return {ad,listing,price,idn,deep,dealer:dealerText(ad),copyKey:copyKey(ad)};
    });
    const comps={},compSigs={};
    rows.forEach(r=>{
      const idn=r.idn;
      if(r.dealer||r.ad.limited||r.deep&&!r.deep.ok)return;
      if(idn.cond&&/^(MALFUNCTION|UNTESTED|CONTRADICTORY)$/.test(idn.cond.cls))return;
      if(idn.excluded||idn.components.length!==1)return;
      const c=idn.components[0];
      if(!c.key||!r.price||r.price.amount==null||!r.price.rsd||idn.accessoryBox)return;
      if(COMP_SKIP.some(f=>idn.flags.indexOf(f)>=0)||isPlaceholderPrice(r.price)||idn.qty>1||idn.perUnit)return;
      /* the same card at the same price from the same place is one voice, not many (brief 10) */
      [c.key,c.groupKey].filter(Boolean).forEach(k=>{
        const sig=k+"|"+r.price.rsd+"|"+fold(r.ad.location||"");
        const copy=r.copyKey&&k+"|copy:"+r.copyKey+"|"+fold(r.ad.location||"");
        if(compSigs[sig]||copy&&compSigs[copy])return;
        compSigs[sig]=1;if(copy)compSigs[copy]=1;
        (comps[k]=comps[k]||[]).push(r.price.rsd);
      });
    });
    const results=[],excluded=[];
    rows.forEach(r=>{
      const {ad,price,idn,deep}=r;
      const city=cityOf(ad.location);
      const base={id:ad.id||null,url:ad.url||"",title:ad.title||"",listingText:String(ad.desc||"").slice(0,600),location:ad.location||"",age:ad.age||"",sponsored:!!ad.sponsored,priceRaw:ad.priceRaw||"",priceRsd:price&&price.rsd!=null?price.rsd:null,priceCurrency:price&&price.currency||null,flags:idn.flags.slice(),category:idn.category,duplicates:ad.duplicates||0,urlOnly:!!ad.urlOnly,city:city?city.name:"",localCity:city?city.local:null};
      if(r.dealer)base.dealer=true;
      if(r.copyKey)base.copyKey=r.copyKey;
      if(ad.limited)base.limited=true;
      if(idn.riskReason)base.riskReason=idn.riskReason;
      const provisional=!!(deep&&!deep.ok);
      if(deep){
        base.gradeStatus=deep.ok?"FINAL":"PROVISIONAL";base.deepStatus=deep.status;base.deepReason=deep.reason||"";
        base.deepScannedAt=deep.ok?deep.scannedAt:null;base.listingTitle=r.listing.title||"";
        if(provisional)base.flags.push("DEEP_UNVERIFIED");
      }
      base.conditionClass=idn.cond?idn.cond.cls:"UNKNOWN";base.kpCondition=idn.cond?idn.cond.kp||null:null;
      base.evidenceTrace=idn.cond?sellerSignals(ad,idn.cond,base.flags):[];
      base.concern=idn.cond?concernIn((ad.title||"")+". "+(ad.desc||""),idn.cond):null;
      if(base.flags.includes("SERVER_RAM")){
        Object.assign(base,{grade:"JUNK",hardwareName:ad.title||"ECC server RAM",marketRsd:null,ratio:null,saving:null,offer:null,score:-1,verdict:"ECC/registered server memory is not suitable for the desktop rigs we build."});
        results.push(base);return;
      }
      if(idn.excluded==="MINING_ONLY"||base.flags.includes("MINING_EDITION")){
        if(!base.flags.includes("MINING_EDITION"))base.flags.push("MINING_EDITION");
        Object.assign(base,{grade:"JUNK",hardwareName:ad.title||"Mining edition",marketRsd:null,ratio:null,saving:null,score:-1,verdict:"Mining card or no video outputs: it cannot drive a monitor by itself, so it is useless in a rig."});results.push(base);return;
      }
      if(idn.excluded){
        excluded.push(Object.assign(base,{grade:null,excluded:idn.excluded,verdict:excludeReason(idn.excluded)}));
        return;
      }
      if(ad.priceInline)base.flags.push("PRICE_IN_TEXT");
      const comp=idn.components;
      const cond=idn.cond||{claims:[],evidence:[]};
      base.claims=cond.claims||[];base.evidence=cond.evidence||[];
      base.condition=base.flags.indexOf("DEFECT")>=0?"DEFECT":base.flags.indexOf("UNTESTED")>=0?"UNTESTED":base.flags.indexOf("REPAIRED")>=0?"REPAIRED":base.claims.length?"CLAIMED_WORKING":"UNKNOWN";
      const hardwareName=comp.length?comp.map(c=>c.name).join(" + "):(ad.title||"Unknown hardware");
      base.hardwareName=hardwareName;
      base.components=comp.map(c=>({dna:c.dna?JSON.parse(JSON.stringify(c.dna)):null,cat:c.cat,name:c.name,score:c.score,tier:c.tier,ambiguous:!!c.ambiguous,unidentified:!!c.unidentified,key:c.key||null,ddr:c.ddr||null,type:c.type||null,gb:c.gb||null,chipset:c.chipset||null,watts:c.watts||null,basic:!!c.basic,brand:c.entry&&c.entry.brand||null,model:c.entry&&c.entry.model||null,form:c.form||null,vrm:c.vrm!=null?c.vrm:null,modelKnown:!!c.modelKnown}));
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
      base.power=power;base.level=power;base.tier=tier;

      if(comp.some(c=>c.unidentified)||!comp.length){
        base.flags.push(comp.length?"UNKNOWN_MODEL":"UNIDENTIFIED");
      }
      if(comp.some(c=>c.ambiguous))base.flags.push("AMBIGUOUS_VARIANT");
      if(comp.some(c=>c.approx))base.flags.push("VARIANT_APPROX");
      if(!idn.multiOffer&&comp.some(c=>c.multi&&c.multi.length))base.flags.push("MULTI_MODEL_TITLE");
      if(comp.length===1&&comp.some(c=>c.vramMismatch))base.flags.push("VRAM_MISMATCH");
      if(idn.category==="FULL_PC")base.flags.push("FULL_PC");
      if(idn.category==="BUNDLE")base.flags.push("BUNDLE");
      if(idn.half)base.flags.push("HALF_BUILD");
      if(idn.accessoryBox)base.flags.push("BOX_ONLY");

      const unpriced=!price||price.amount==null||price.unpriced;
      if(unpriced)base.flags.push("UNPRICED");
      if(price&&price.free)base.flags.push("FREE");
      const placeholder=isPlaceholderPrice(price);
      {const stance=priceStance((ad.title||"")+" . "+(ad.desc||"")+" . "+(ad.priceRaw||""));if(stance)base.flags.push(stance)}
      if(placeholder)base.flags.push("PLACEHOLDER_PRICE");

      /* misleading-ad traps (brief 09) */
      {
        const hintCat=ad.categoryHint||pathCategory(ad.url),SINGLE=["GPU","CPU","RAM","MOBO","STORAGE","PSU"];
        if(hintCat&&SINGLE.indexOf(hintCat)>=0&&SINGLE.indexOf(idn.category)>=0&&hintCat!==idn.category)base.flags.push("CATEGORY_MISMATCH");
        const dp=descPrices(ad.desc);
        if(price&&price.rsd&&dp.some(m=>m.rsd>=eurToRsd(10)&&Math.abs(m.rsd-price.rsd)/price.rsd>0.25)&&!idn.perUnit)base.flags.push("PRICE_MISMATCH");
        if((idn.category==="FULL_PC"||idn.category==="BUNDLE")&&/\b(cena (?:je )?(?:samo )?(?:za|od) (?:grafick\w*|kartic\w*|procesor\w*|maticn\w*)|pojedinacno|zasebno|posebno se prodaj\w*)\b/.test(fold((ad.title||"")+" "+(ad.desc||""))))base.flags.push("PRICE_PARTIAL");
      }
      /* our hunting platforms and resale liquidity (brief 03, 11, 16) */
      {
        const pref=[];
        comp.forEach(c=>{
          if(c.cat==="GPU"&&c.entry&&PREFERRED_GPU_RE.some(re=>re.test(c.entry.model)))pref.push(c.name);
          if(c.cat==="CPU"&&c.entry&&PREFERRED_CPU_RE.some(re=>re.test(c.entry.model)))pref.push(c.name);
          if(c.cat==="MOBO"&&PREFERRED_CHIPSETS[String(c.chipset||"").toLowerCase()])pref.push(String(c.chipset)+" board");
          if(c.cat==="RAM"&&c.ddr===4&&c.total>=16)pref.push(c.name);
        });
        if(pref.length){base.preferred=pref;base.flags.push("PREFERRED")}
        let liq=null;
        comp.forEach(c=>{if(c.cat==="GPU"&&!liq){const nm=c.entry?c.entry.model:c.name;LOW_LIQUIDITY_GPU.forEach(([re,why])=>{if(!liq&&re.test(nm))liq=why})}});
        const txt=fold((ad.title||"")+" "+(ad.desc||""));
        if(!liq&&comp.some(c=>c.cat==="GPU")&&NICHE_FORM_RE.test(txt))liq="an unusual form factor limits who can use it";
        if(!liq&&base.flags.indexOf("MINING_EDITION")>=0)liq="limited display outputs";
        if(!liq&&base.flags.indexOf("OEM_BOARD")>=0)liq="a proprietary board only fits its own case and power supply";
        if(liq){base.flags.push("LOW_LIQUIDITY");base.liquidity=liq}
        if(comp.length===1&&comp[0].cat==="GPU"&&comp[0].tier&&comp[0].tier!=="POOR"&&!comp[0].legacy){
          if(base.flags.indexOf("BLOWER")>=0){}else if(PREMIUM_COOLER_RE.test(txt))base.flags.push("PREMIUM_COOLER");else if(BASIC_COOLER_RE.test(txt))base.flags.push("BASIC_COOLER");
        }
      }
      /* logistics (brief 13): all of Serbia is hunting ground; location informs cost, never grade */
      {
        const ship=base.flags.indexOf("SHIP_ONLY")>=0,far=!!(city&&!city.local);
        if(ship||far)base.postageRsd=POSTAGE_RSD[idn.category]||600;
      }

      const parts=[];
      let marketEur=0,quality=1,valuedAll=comp.length>0,basisSet={};
      const wear=comp.some(c=>c.cat==="STORAGE")?driveWear(driveHealth((ad.title||"")+" "+(ad.desc||""))):1;
      if(wear<1)base.flags.push("WORN_DRIVE");
      comp.forEach(c=>{
        const v=valueComponent(c,Object.assign({},ctx,{premiumGpu:base.flags.indexOf("BLOWER")<0&&comp.length===1&&c.cat==="GPU"&&PREMIUM_COOLER_RE.test(fold(ad.title||""))&&!BASIC_COOLER_RE.test(fold(ad.title||""))}));
        if(!v){valuedAll=false;return}
        let eur=v.eur,basis=v.basis;
        const own=(map,n,size)=>{const a=c.key&&map&&map[c.key],g=c.groupKey&&map&&map[c.groupKey];return a&&(size(a)>=n||!g)?a:g||a};
        const sw=own(comps,4,x=>x.length);
        if(comp.length===1&&sw&&sw.length>=4&&basis!=="USER"&&basis!=="REF"){
          const ref=median(sw)/FX_EUR_RSD;
          /* Asking prices run above what cards really sell for, so they may lower a value but never raise it. */
          if(ref<eur){const w=sw.length>=6?(basis==="CURVE"||basis==="RULE"?0.7:0.5):(basis==="CURVE"||basis==="RULE"?0.6:0.3);eur=eur*(1-w)+ref*w;basis=basis+"+SWEEP"}
          base.comparables=sw.length;
        }
        {const mm=comp.length===1&&own(ctx.memory,8,x=>x.n);
         /* Remembered asking prices may only pull a value down, like the sweep itself; pinned and manual values are never touched. */
         if(mm&&mm.n>=8&&basis.indexOf("USER")<0&&basis.indexOf("REF")<0&&mm.eur<eur){eur=eur*0.75+mm.eur*0.25;basis=basis+"+MEMORY";base.memoryN=mm.n}}
        {const pd=own(ctx.paid,1,x=>x.n);
         /* What the owner really paid moves a value both ways. One bargain alone never lowers it, and a typo cannot wreck it. */
         if(pd&&basis.indexOf("USER")<0&&pd.eur>eur*0.4&&pd.eur<eur*2.5&&(pd.eur>eur||pd.n>=2)){const w=pd.n>=3?0.5:pd.n===2?0.4:0.25;eur=Math.min(eur*1.15,eur*(1-w)+pd.eur*w);basis=basis+"+PAID"}}
        if(c.cat==="STORAGE")eur*=wear;
        parts.push({cat:c.cat,name:c.name,eur,basis,key:c.key,groupKey:c.groupKey||undefined,ref:v.ref||null,_c:c});
        marketEur+=c.cat==="GPU"&&base.flags.indexOf("BLOWER")>=0?eur*BLOWER_SHARE:eur;quality=Math.min(quality,v.quality);basisSet[basis]=1;
      });
      /* a whole PC or half build: identified parts only get a resale value. Unknown parts add nothing until identified (brief 06, 17). */
      const have=cat=>comp.some(c=>c.cat===cat);
      const txtAll=fold((ad.title||"")+" "+(ad.desc||""));
      if(idn.category==="FULL_PC"||(idn.category==="BUNDLE"&&(have("CPU")||have("MOBO")))){
        const stated=uniq((txtAll.match(/\b(?:bez|nema|nemam) (?:kulera|kuler|napajanja|napajanje|diska|disk|ssd|hdd|rama|ram|memorije|memorija|kucista|kuciste)\b/g)||[]).map(x=>({kulera:"cooler",kuler:"cooler",napajanja:"PSU",napajanje:"PSU",diska:"storage",disk:"storage",ssd:"storage",hdd:"storage",rama:"RAM",ram:"RAM",memorije:"RAM",memorija:"RAM",kucista:"case",kuciste:"case"})[x.replace(/^(bez|nema|nemam) /,"")]));
        const platform=[["motherboard",have("MOBO")],["RAM",have("RAM")],["storage",have("STORAGE")||!!findStorage(n1(txtAll))],["PSU",have("PSU")||!!findPsu(n1(txtAll))],["case",have("CASE")||hasAny(n1(txtAll),KEYWORDS.caseWords.map(w=>" "+w))!=null],["cooler",have("COOLER")||hasAny(n1(txtAll),KEYWORDS.coolerWords.map(w=>" "+w))!=null]];
        const absent=platform.filter(p=>!p[1]||stated.indexOf(p[0])>=0).map(p=>p[0]);
        if(idn.category==="FULL_PC"){
          const eurWhole=marketEur+(have("MOBO")?0:35)+(have("PSU")||stated.indexOf("PSU")>=0?0:18)+(have("CASE")||stated.indexOf("case")>=0?0:15);
          if(eurWhole>marketEur)base.completeRsd=round(eurToRsd(eurWhole));
          quality=Math.min(quality,0.7);basisSet.RULE=1;
          base.unknownParts=absent.filter(a=>stated.indexOf(a)<0);
          if(stated.length){base.completion=completionFor(stated,comp);base.flags.push("INCOMPLETE_BUILD")}
          if(!parts.some(p=>p.cat==="RAM"))base.flags.push("RAM_UNKNOWN");
          if(!parts.some(p=>p.cat==="STORAGE"))base.flags.push("STORAGE_UNKNOWN");
          if(base.unknownParts.some(x=>x==="PSU"||x==="case"||x==="motherboard"||x==="cooler"))base.flags.push("PARTS_UNSTATED");
        }else{
          base.completion=completionFor(absent,comp);
          base.flags.push("INCOMPLETE_BUILD");
        }
      }
      if(idn.category==="BUNDLE")quality=Math.min(quality,0.85);
      if(base.flags.indexOf("DEFECT")>=0)marketEur*=0.35;
      if(base.flags.indexOf("MINING")>=0)marketEur*=0.92;
      if(base.flags.indexOf("MINING_EDITION")>=0)marketEur*=0.65;
      if(base.flags.indexOf("CUT_DOWN")>=0)marketEur*=0.85;
      if(idn.perUnit)base.flags.push("PER_UNIT");
      if(idn.qty>1&&base.flags.indexOf("PRICE_MISMATCH")>=0){idn.qty=0;base.flags.push("QTY_UNCLEAR")}
      if(idn.qty>1&&comp.length===1&&idn.category!=="FULL_PC"){marketEur*=idn.qty;base.qty=idn.qty;base.flags.push("MULTI_QTY")}
      base.marketRsd=valuedAll&&parts.length?round(eurToRsd(marketEur)):null;
      /* local pickup: the postage it saves (already left out of the acquisition cost) and an in-person test. Shown, never added to the discount. */
      if(city&&city.local&&base.flags.indexOf("SHIP_ONLY")<0)base.pickupRsd=POSTAGE_RSD[idn.category]||600;
      if(base.completeRsd&&base.marketRsd){const k=base.marketRsd/Math.max(1,round(eurToRsd(parts.reduce((a,p)=>a+p.eur,0))));base.completeRsd=round(base.completeRsd*k)}
      base.valueBasis=Object.keys(basisSet).join(" ");
      base.valueParts=parts.map(p=>({cat:p.cat,name:p.name,rsd:round(eurToRsd(p.eur)),basis:p.basis,key:p.key,groupKey:p.groupKey,ref:p.ref}));
      if(!valuedAll&&parts.length&&comp.length>parts.length)base.flags.push("PARTIAL_VALUE");

      if(idn.accessoryBox){
        base.offer=null;base.grade="JUNK";base.ratio=null;base.saving=null;base.verdict="Box only. Not the hardware itself.";base.score=-1;results.push(base);return;
      }
      if(idn.category==="DEALER_LIST"){
        base.hardwareName=(ad.title||"Dealer listing");base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;
        base.verdict="Dealer listing with "+idn.dealer+" different "+(idn.dealerOf||"models")+". The price is probably the cheapest one. Open the ad.";
        results.push(base);return;
      }
      const cls=base.conditionClass,kpNote=base.kpCondition?" Official KP condition: "+base.kpCondition+".":"";
      if(cls==="MALFUNCTION"){
        const cue=(idn.cond&&idn.cond.defect[0])||"";
        base.grade="JUNK";base.offer=null;base.score=-1;
        if(!unpriced&&!placeholder&&base.marketRsd>0&&base.priceRsd!=null){base.ratio=base.priceRsd/base.marketRsd;base.saving=round(base.marketRsd-base.priceRsd)}else{base.ratio=null;base.saving=null}
        base.verdict="Stated malfunction"+(cue?" (\""+cue+"\")":"")+"."+kpNote+" Not a working part: JUNK, no offer.";
        results.push(base);return;
      }
      if(base.flags.indexOf("PSU_UNSAFE")>=0){
        base.grade="JUNK";base.offer=null;base.score=-1;base.ratio=null;base.saving=null;
        base.verdict="The ad describes smoke, sparks, swollen capacitors or shocks. An unsafe power supply: JUNK, never put it in a rig.";
        results.push(base);return;
      }
      if(cls==="CONTRADICTORY"){
        base.grade="UNRATED";base.ratio=null;base.saving=null;base.offer=null;base.score=-0.5;
        base.verdict="Condition contradicts itself: a working claim beside a stated fault or an admission it was not tested."+kpNote+" Ask the seller before grading.";
        results.push(base);return;
      }
      if(placeholder&&!unpriced){
        base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;
        base.verdict="Placeholder price ("+fmtRsd(base.priceRsd)+"). Not a real asking price: ask the seller what they want.";
        results.push(base);return;
      }
      /* three or more cards at about the price of one: the price is per card */
      if(idn.unclearCount>=3&&!unpriced&&base.marketRsd>0&&base.priceRsd>=base.marketRsd*0.75&&base.flags.indexOf("QTY_UNCLEAR")>=0&&base.flags.indexOf("PRICE_MISMATCH")<0){base.flags.splice(base.flags.indexOf("QTY_UNCLEAR"),1);base.flags.push("PER_UNIT")}
      if(base.flags.indexOf("QTY_UNCLEAR")>=0){base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;base.verdict="Quantity or price scope unclear. Single-item reference only; verify whether the asking price is per unit or for the lot.";results.push(base);return;}
      if(unpriced||base.marketRsd==null||base.priceRsd==null||base.marketRsd<=0){
        base.grade="UNRATED";base.ratio=null;base.saving=null;base.score=-0.5;
        base.verdict=unpricedVerdict(base,unpriced);
        results.push(base);return;
      }
      const askRatio=base.priceRsd/base.marketRsd;
      /* Owner's rule (2026-12-13): the market discount compares the asking price with the value only. What it costs
         to get it (asking + postage) is the acquisition cost. Local pickup saves the postage and lets you test it:
         that is already in the acquisition cost and raises its place in the list, but it is never added a second time. */
      base.discountPct=Math.round((base.marketRsd-base.priceRsd)/base.marketRsd*1000)/10;
      base.acquisitionRsd=base.priceRsd+(base.postageRsd||0);
      const ratio=base.acquisitionRsd/base.marketRsd;
      const savingRsd=base.marketRsd-base.acquisitionRsd;
      const savingEur=savingRsd/FX_EUR_RSD;
      const implausible=askRatio<0.12&&base.marketRsd>=eurToRsd(25);
      const suspicious=askRatio<0.35;
      base.ratio=ratio;base.saving=round(savingRsd);
      if(implausible){
        base.flags.push("PRICE_IMPLAUSIBLE");base.grade="JUNK";base.score=-1;
        base.verdict="Asking "+fmtRsd(base.priceRsd)+" for hardware worth about "+fmtRsd(base.marketRsd)+". Not credible: box, accessory or typo. Check the ad.";
        results.push(base);return;
      }
      if(suspicious)base.flags.push("TOO_CHEAP");
      const riskCap=RISK_CAP_FLAGS.some(f=>base.flags.indexOf(f)>=0);
      const capTo=(g,max)=>GRADE_RANK[g]<GRADE_RANK[max]?max:g;
      const oldOnly=belowAm4(comp);
      const gateCap=g=>provisional?capTo(g,PROVISIONAL_MAX_GRADE):g;
      /* Grade ceilings, each with its reason (Hardware DNA brief 2026-12-13). The price sets the grade; these can only lower it. */
      const vconf=DNA?DNA.adConfidence(parts,parts.map(p=>p._c)):{level:"MEDIUM",why:"",parts:[]};
      {const lead=parts.slice().sort((a,b)=>(b.eur||0)-(a.eur||0))[0];base.identityConfidence=DNA?DNA.componentIdentity(lead&&lead._c):null;base.valuationConfidence=vconf.level;}
      base.valuation={confidence:vconf.level,identity:base.identityConfidence,why:vconf.why,parts:vconf.parts.map(x=>({cat:x.cat,name:x.name,level:x.level,why:x.why}))};
      const caps=[];
      const capWhy=(max,why)=>caps.push({max,why});
      if(DNA&&DNA.CONF_CAP[vconf.level])capWhy(DNA.CONF_CAP[vconf.level],vconf.level==="LOW"?"Generic value only ("+vconf.why+"), so the grade can not go above B.":"Not enough to value it reliably, so the grade can not go above B.");
      const psuC=comp.find(c=>c.cat==="PSU"&&c.dna);
      if(psuC&&psuC.dna.generation==="LEGACY")capWhy("B","Legacy power supply ("+psuC.dna.model+", "+(psuC.dna.released||"old design")+") with unknown build date and service history.");
      if(base.flags.indexOf("NO_CABLES")>=0)capWhy("B","Seller says cables are missing.");
      if(base.flags.indexOf("DEFECT")>=0)capWhy("B","Stated defect.");
      if(oldOnly)capWhy("B","Older than the AM4 / DDR4 era.");
      if(cls==="UNTESTED")capWhy("B","Seller did not test it.");
      if(psuC?.dna?.labelRequired)capWhy("A","Exact PSU revision needs confirmation.");
      if(base.riskReason)capWhy("B",base.riskReason);
      if(parts.some(p=>p.ref&&p.ref.age>REF_STALE_DAYS))capWhy("A","The price reference is over 150 days old.");
      if(base.flags.some(f=>["MINING","WORN_DRIVE","MISSING_IO_SHIELD","CUT_DOWN","VRAM_MISMATCH","AMBIGUOUS_VARIANT","PARTIAL_VALUE","MULTI_MODEL_TITLE","BOARD_MODEL_UNCLEAR","EXCLUDED_PART"].includes(f)))
        capWhy("A","Hardware risk or incomplete identification.");
      if(base.flags.some(f=>["LGA1700_DDR_VERIFY","RAM_GUESSED","MULTI_QTY","VARIANT_APPROX"].includes(f)) || parts.some(p=>(DNA&&DNA.componentIdentity(p._c)!=="HIGH")||!/^(USER|REF|SEED)(\+|$)/.test(p.basis)) || quality<0.7)
        capWhy("S","GOD requires a reliable model and price reference.");
      if(quality<0.6)capWhy("A","Low-quality value evidence.");
      base.gradeCaps=caps;
      const gradeRaw=(priceRsd,mRsd,tierFor)=>{
        const allIn=priceRsd+(base.postageRsd||0),rt=allIn/mRsd;
        let g=gradeFor(rt,(mRsd-allIn)/FX_EUR_RSD,tierFor||tier,{suspicious:priceRsd/mRsd<0.35||riskCap});
        base.priceGrade=base.priceGrade||g;
        caps.forEach(c=>{g=capTo(g,c.max)});
        return g;
      };
      const gradeAt=(priceRsd,mRsd,tierFor)=>gateCap(gradeRaw(priceRsd,mRsd,tierFor));
      const grade=gradeAt(base.priceRsd,base.marketRsd);
      base.grade=grade;
      /* too expensive is a bad deal, not bad hardware: say so (GPT review 2026-12-13) */
      if(grade==="JUNK")base.overpriced=true;
      if(provisional)base.listingGrade=gradeRaw(base.priceRsd,base.marketRsd);
      if(base.completeRsd&&base.completeRsd>base.marketRsd){const cg=gradeAt(base.priceRsd,base.completeRsd);if(cg!==grade)base.completeGrade=cg}
      /* asking is not the final opportunity (brief 14): suggestions only, never an accepted offer */
      if(base.flags.indexOf("DEFECT")<0&&!placeholder){
        const r100=v=>Math.max(100,Math.round(v/100)*100);
        /* the most worth paying is still a good buy for a build: the owner's target under the normal price, postage included */
        const mxRaw=Math.floor(goodPrice(base,opts.dealSettings)/100)*100,attRaw=Math.min(r100(base.marketRsd*0.70),mxRaw);
        if(base.priceRsd<=mxRaw||mxRaw>=base.marketRsd*OFFER_MIN_SHARE){
          const att=Math.min(attRaw,base.priceRsd),mx=Math.min(mxRaw,base.priceRsd);
          base.offer={attractiveRsd:att,maxRsd:mx,gradeAtAttractive:gradeAt(att,base.marketRsd),gradeAtMax:gradeAt(mx,base.marketRsd),gradeNow:grade,alreadyAttractive:base.priceRsd<=attRaw};
        }else{base.offer=null;base.noOffer=true}
        if(base.offer&&ratio>0.75&&ratio<=1.30&&base.marketRsd>=eurToRsd(40)&&GRADE_RANK[base.offer.gradeAtAttractive]<=GRADE_RANK.S&&!/^(DEFECT|UNTESTED)$/.test(base.condition))base.flags.push("NEGOTIABLE");
      }
      if(comp.some(c=>c.ambiguous&&c.alts&&c.alts.length)){
        const best=comp.find(c=>c.ambiguous);
        const altMarket=valueComponent(Object.assign({},best,{entry:best.alts[best.alts.length-1],key:null}),ctx);
        if(altMarket){
          const altRsd=base.marketRsd+eurToRsd(altMarket.eur-(parts.find(p=>p.cat===best.cat)||{eur:0}).eur);
          base.altGrade=gradeAt(base.priceRsd,altRsd,tierName(best.alts[best.alts.length-1],Number(best.alts[best.alts.length-1].overall),null));
          base.altName=best.alts[best.alts.length-1].model;
        }
      }
      /* ranking inside a grade rewards the saving, not raw power; our platforms and clean resale get a small edge (brief 01) */
      let score=savingEur*(0.8+(power!=null?power:30)/250)*quality;
      if(base.flags.indexOf("PREFERRED")>=0)score*=1.08;
      if(base.flags.indexOf("PREMIUM_COOLER")>=0)score*=1.04;
      if(base.flags.indexOf("LOW_LIQUIDITY")>=0)score*=0.85;
      /* local pickup: no postage risk and an in-person test put it a little higher among equal deals */
      if(base.pickupRsd)score*=1.06;
      base.score=Math.round(score*100)/100;
      base.missingInfo=missingInfoOf(base,comp);
      base.assessment=assessmentOf(base,comp);
      /* one confidence: how sure the value is (Hardware DNA), ambiguity lowering it as before */
      base.confidence=DNA?vconfAdjusted(vconf.level,base):confidenceOf(base,quality);
      base.verdict=verdictFor(base,savingRsd);
      results.push(base);
    });
    results.sort(compareResults);
    const summary=summarize(results,excluded,ads.length);
    return {results,excluded,summary};
  }
  /* What RADAR does not know about this ad, said plainly. Unknown is not the same as bad. */
  function missingInfoOf(b,comp){
    const out=[],f=b.flags||[];
    (comp||[]).forEach(c=>{
      if(c.cat==="PSU"){
        if(c.dna){
          if(c.dna.identity==="AMBIGUOUS")out.push("Which generation it is: check the label (could be "+c.dna.candidateModels.map(x=>x.model).join(", ")+")");
          else if(c.dna.labelRequired)out.push("Revision: check the model and serial number on the label");
          out.push((c.dna.identity==="AMBIGUOUS"?"Its":c.dna.model+":")+" build date and service history unknown");
          if(c.dna.modular&&c.dna.modular!=="NONE"&&f.indexOf("NO_CABLES")<0)out.push("Whether every modular cable comes with it");
          if(c.dna.status==="PROVISIONAL")out.push("The model facts on file are provisional, not yet confirmed by the maker");
        }else out.push("Exact power-supply model not identified ("+(c.watts||"?")+" W generic)");
      }
      if(c.cat==="STORAGE")out.push("Drive health (SMART) not shown");
      if(c.cat==="MOBO"&&!c.modelKnown)out.push("Exact board model");
      if(c.unidentified)out.push("Exact model of the "+String(c.cat||"part").toLowerCase());
    });
    if(b.conditionClass==="WORKING_CLAIMED"||f.indexOf("CLAIM_ONLY")>=0)out.push("Working condition is the seller's claim, not verified");
    if(b.conditionClass==="UNKNOWN")out.push("Condition not stated");
    return uniq(out);
  }
  /* Six separate judgements behind the grade. The grade comes from the price and is then held down by gradeCaps. */
  function assessmentOf(b,comp){
    const f=b.flags||[],main=(comp||[]).slice().sort((x,y)=>(y.score||0)-(x.score||0))[0]||null;
    const risk=b.conditionClass==="MALFUNCTION"||f.indexOf("PSU_UNSAFE")>=0?"CONFIRMED_FAULT":f.some(x=>RISK_CAP_FLAGS.indexOf(x)>=0)||b.conditionClass==="UNTESTED"||(b.gradeCaps||[]).some(c=>/Legacy/.test(c.why))?"ELEVATED":b.conditionClass==="WORKING_EVIDENCED"?"LOW":"UNVERIFIED";
    return {
      hardware:main&&main.tier?main.tier:main&&main.dna?main.dna.generation:null,
      price:b.discountPct,
      convenience:b.pickupRsd?"LOCAL_PICKUP":b.postageRsd?"POSTAGE":"UNKNOWN",
      confidence:b.valuation?b.valuation.confidence:null,
      risk,
      resale:f.indexOf("LOW_LIQUIDITY")>=0?"SLOW":(b.valuation&&b.valuation.confidence==="LOW")?"UNCERTAIN":"NORMAL",
      purpose:purposeOf(b,comp,risk)
    };
  }
  /* Where it could go in BLOODWORKS. Information only: never a gate on the grade (owner, 2026-12-08: hunt deals overall). */
  function purposeOf(b,comp,risk){
    const psu=(comp||[]).find(c=>c.cat==="PSU"),conf=b.valuation&&b.valuation.confidence;
    const legacyPsu=!!(psu&&psu.dna&&psu.dna.generation==="LEGACY");
    const unsure=!!(psu&&psu.dna&&(psu.dna.labelRequired||psu.dna.documentedSafetyConcern));
    const safe=risk!=="CONFIRMED_FAULT"&&risk!=="ELEVATED"&&!legacyPsu&&!unsure&&!(psu&&conf==="LOW");
    return {goodwill:safe?"OK":"NO",goodwillWhy:safe?"":legacyPsu?"A legacy power supply with unknown history is not reliable enough for a donated PC.":unsure?"A power supply whose exact revision is not confirmed is not reliable enough for a donated PC.":psu&&conf==="LOW"?"An unidentified power supply is not reliable enough for a donated PC.":"Too much risk for a donated PC.",vault:b.grade==="JUNK"?"NO":"OK"};
  }
  function evidenceLabels(r){
    const f=r.flags||[], c=r.components||[], parts=r.valueParts||[];
    const identification=!c.length?"Unknown":c.some(x=>x.ambiguous||x.unidentified||x.vramMismatch)||(f.some(x=>["AMBIGUOUS_VARIANT","MULTI_MODEL_TITLE","PARTIAL_VALUE"].includes(x)))?"Ambiguous or incomplete":"Identified from listing text";
    const condition=({MALFUNCTION:"Stated fault",CONTRADICTORY:"Contradictory claims",UNTESTED:"Untested",REPAIRED:"Repair disclosed",WORKING_EVIDENCED:"Seller reports test evidence",WORKING_CLAIMED:"Seller claim only"})[r.conditionClass]||"Unknown";
    const market=!parts.length?"No reference":parts.some(x=>x.basis.includes("USER"))?"Owner reference present":parts.some(x=>x.ref&&x.ref.age>150)?"Reference may be stale":parts.some(x=>x.ref&&["L","E"].includes(x.ref.evidence))?"Limited or extrapolated reference":parts.every(x=>x.ref)?"Dated reference":"Estimated from model or asking evidence";
    return {identification,condition,market};
  }
  function vconfAdjusted(level,base){
    const f=base.flags||[],down={HIGH:"MEDIUM",MEDIUM:"LOW",LOW:"LOW",UNKNOWN:"UNKNOWN"};
    return f.indexOf("AMBIGUOUS_VARIANT")>=0||f.indexOf("PARTIAL_VALUE")>=0||f.indexOf("MULTI_MODEL_TITLE")>=0?down[level]:level;
  }
  function confidenceOf(base,quality){
    let c=quality;
    if(base.flags.indexOf("AMBIGUOUS_VARIANT")>=0)c*=0.8;
    if(base.flags.indexOf("MULTI_MODEL_TITLE")>=0)c*=0.9;
    if(base.flags.indexOf("PARTIAL_VALUE")>=0||base.flags.indexOf("RAM_UNKNOWN")>=0)c*=0.85;
    return c>=0.85?"HIGH":c>=0.62?"MEDIUM":"LOW";
  }
  function excludeReason(code){
    return {TRADE_ONLY:"Exchange only.",CONDITIONAL_PRICE:"No standalone price for the hardware.",WANTED:"Buy-wanted ad, not for sale.",LAPTOP:"Laptop or mobile part. BLOODWORKS is desktop only.",MOBILE_OR_PRO_GPU:"Mobile or workstation GPU. Excluded by the GPU rules.",SERVICE:"Service ad, not hardware.",PSU_NOT_ATX:"Made for one brand of PC or another device. Does not fit a normal rig.",PSU_ACCESSORY:"Cables or a tester, not a power supply.",PARTS_ONLY:"Donor board or parts only. Not a working card.",MINING_ONLY:"Mining-only card without display output. Not a desktop gaming card."}[code]||"Excluded.";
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
    const dp=b.discountPct!=null?b.discountPct:Math.round((1-b.priceRsd/b.marketRsd)*1000)/10,pct=Math.round(Math.abs(dp));
    const dir=dp>=0?pct+"% under":pct+"% over";
    let s="Asking "+fmtRsd(b.priceRsd)+" vs about "+fmtRsd(b.marketRsd)+" ("+dir+" market)"+(b.postageRsd?"; with estimated postage "+fmtRsd(b.postageRsd)+" it costs "+fmtRsd(b.acquisitionRsd):b.pickupRsd?"; local pickup, no postage":"");
    if(savingRsd>0)s+=", saves about "+fmtRsd(savingRsd);else s+=", about "+fmtRsd(-savingRsd)+" above value";
    s+=".";
    if(b.overpriced)s+=" Overpriced: the hardware is not the problem, the price is.";
    if(b.flags.indexOf("DEFECT")>=0)s+=" Stated defect; valued as parts.";
    if(b.flags.indexOf("TOO_CHEAP")>=0)s+=" Suspiciously cheap, verify before trusting.";
    if(b.flags.indexOf("AMBIGUOUS_VARIANT")>=0&&b.altGrade&&b.altGrade!==b.grade)s+=" Variant unclear; if "+b.altName+" it grades "+b.altGrade+".";
    else if(b.flags.indexOf("AMBIGUOUS_VARIANT")>=0)s+=" Variant not stated; valued as the cheaper one.";
    if(b.flags.indexOf("VRAM_MISMATCH")>=0)s+=" Stated memory does not match any real variant.";
    if(b.flags.indexOf("MINING")>=0)s+=" Mining mentioned; not proof of damage, but buyers pay a little less.";
    if(b.flags.indexOf("BLOWER")>=0)s+=" Blower cooler, hotter and louder; valued 15% lower.";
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
    if(b.flags.indexOf("EXCLUDED_PART")>=0)s+=" Contains a workstation or mining card: given donor value only.";
    if(b.flags.indexOf("POSSIBLY_SOLD")>=0)s+=" Text suggests it may already be sold or reserved.";
    if(b.flags.indexOf("PRICE_FROM")>=0)s+=" Price reads as a starting price (\"od\"), probably the cheapest item.";
    if(b.flags.indexOf("STOCK_PHOTO")>=0)s+=" Photos may not show the real item.";
    if(b.flags.indexOf("PRICE_MISMATCH")>=0)s+=" The description names a different price; check which is real.";
    if(b.flags.indexOf("PRICE_PARTIAL")>=0)s+=" The price may cover only one part of the configuration.";
    if(b.flags.indexOf("CATEGORY_MISMATCH")>=0)s+=" Listed in a different category than the hardware it describes.";
    if(b.flags.indexOf("LOW_LIQUIDITY")>=0)s+=" Can make a rig harder to sell: "+b.liquidity+".";
    if(b.flags.indexOf("INCOMPLETE_BUILD")>=0&&b.completion&&b.completion.missing.length)s+=" Not a finished build: missing "+b.completion.missing.join(", ")+".";
    if(b.flags.indexOf("NEGOTIABLE")>=0&&b.offer)s+=" Worth an offer near "+fmtRsd(b.offer.attractiveRsd)+" (grade "+b.offer.gradeAtAttractive+" there). The grade at asking stays "+b.grade+".";
    if((b.gradeCaps||[]).some(c=>c.max===b.grade&&GRADE_RANK[b.priceGrade]<GRADE_RANK[c.max]))s+=" Grade held at "+b.grade+": "+b.gradeCaps.filter(c=>c.max===b.grade).map(c=>c.why).slice(0,2).join(" ");
    if(b.gradeStatus==="PROVISIONAL")s+=" Provisional: no verified deep scan ("+b.deepStatus+")"+(b.listingGrade&&b.listingGrade!==b.grade?", listing alone reads "+b.listingGrade:"")+".";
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
    const flagged=results.filter(r=>r.flags.some(f=>["AMBIGUOUS_VARIANT","UNKNOWN_MODEL","UNIDENTIFIED","VRAM_MISMATCH","TOO_CHEAP","MULTI_MODEL_TITLE","PARTIAL_VALUE","CONDITION_CONFLICT"].indexOf(f)>=0)).length;
    const s={total,graded:results.length,excluded:excluded.length,byGrade:by,excludedBy:exBy,flagged};
    if(results.some(r=>r.gradeStatus)){s.final=results.filter(r=>r.gradeStatus==="FINAL").length;s.provisional=results.filter(r=>r.gradeStatus==="PROVISIONAL").length}
    return s;
  }

  function sweep(input,opts){
    const parsed=parseInput(input);
    const out=analyze(parsed,opts);
    out.mode=parsed.mode;out.notes=parsed.notes||[];out.listUrls=parsed.listUrls||[];
    return out;
  }


  /* ---------- hunting memory: saved searches, watchlist, what has been seen, remembered asking prices ---------- */
  const REFRESH_ID_GAP=2000000;   /* KP ids only grow; an ad this far below the newest id is an old ad that was refreshed */
  const SEEN_CAP=2500,MEMORY_SAMPLES=40,HISTORY_CAP=30,PICK_CAP=1500,FRESH_MS=12*36e5;
  function emptyHunt(){return {v:1,u:0,hunts:{},watch:{},seen:{},memory:{},prices:{},picks:{},reviews:{},corrections:{},observations:{},expeditionAsks:{},realized:{},gone:{},lists:{},settings:{v:{hideJunk:true,maxEur:null,minGrade:"",dealPct:DEAL_PCT,haveStock:false},u:0},maxId:0,sweeps:0,lastSweep:""}}
  function numId(id){const n=Number(id);return isFinite(n)&&n>0?n:0}
  function isRefreshed(id,maxId){const n=numId(id);return !!(n&&maxId&&n<maxId-REFRESH_ID_GAP)}
  const ANNOTATE_SKIP=["MINING","MISSING_IO_SHIELD","HARDWARE_RISK","BOX_ONLY","SERVER_RAM","NEW_ITEM","WORN_DRIVE","BLOWER","NO_CABLES","RISKY_PSU","CONDITION_CONFLICT","DEEP_UNVERIFIED","COOLER_BUNDLE","QTY_UNCLEAR","POSSIBLY_SOLD","PRICE_FROM","STOCK_PHOTO","PLACEHOLDER_PRICE","EXCLUDED_PART","PRICE_MISMATCH","CATEGORY_MISMATCH","PRICE_PARTIAL","DEFECT","DEALER_LIST","MULTI_QTY","PER_UNIT","MINING_EDITION","PAY_FIRST","SHIP_ONLY","UNTESTED","REPAIRED","COOLING_ISSUE","PRICE_IMPLAUSIBLE","TOO_CHEAP","FULL_PC","BUNDLE","AMBIGUOUS_VARIANT","UNPRICED"];
  /* Keeps the newest SEEN_CAP ads plus every watched one. Ties break by id so every device keeps the same set. */
  function pruneSeen(st){
    const ids=Object.keys(st.seen);
    if(ids.length<=SEEN_CAP)return;
    const last=i=>String(st.seen[i].last||"");
    ids.sort((a,b)=>last(a)<last(b)?1:last(a)>last(b)?-1:numId(b)-numId(a)).slice(SEEN_CAP).forEach(i=>{if(!(st.watch[i]&&!st.watch[i].removed))delete st.seen[i]});
  }
  /* The owner's decisions per ad: MESSAGED, BOUGHT (with the price paid) or NO. Purchases are kept for good, the rest up to PICK_CAP. */
  function prunePicks(st){
    const ids=Object.keys(st.picks||{}).filter(i=>st.picks[i]&&(st.picks[i].removed||st.picks[i].s!=="BOUGHT"));
    if(ids.length<=PICK_CAP)return;
    ids.sort((a,b)=>(Number(st.picks[b].u)||0)-(Number(st.picks[a].u)||0)||(a<b?1:-1)).slice(PICK_CAP).forEach(i=>{delete st.picks[i]});
  }
  /* The part a purchase says something about: one sound part at one price, or nothing. */
  const PICK_SKIP=["MINING","MISSING_IO_SHIELD","HARDWARE_RISK","BOX_ONLY","SERVER_RAM","NEW_ITEM","WORN_DRIVE","BLOWER","DEFECT","UNTESTED","REPAIRED","NO_CABLES","MINING_EDITION","CUT_DOWN","COOLER_BUNDLE","MULTI_QTY","QTY_UNCLEAR","CONDITION_CONFLICT","DEALER_LIST","EXCLUDED_PART","PARTIAL_VALUE","AMBIGUOUS_VARIANT"];
  function pickKey(r){
    if(!r||r.category==="FULL_PC"||r.category==="BUNDLE"||(r.valueParts||[]).length!==1||(r.flags||[]).some(f=>PICK_SKIP.indexOf(f)>=0))return null;
    return r.valueParts[0].key||null;
  }
  /* What purchases of the last year say about normal prices. The owner buys bargains, so the normal price behind a purchase is what
     was paid plus the discount they aim for; taking the price paid itself would make RADAR stricter after every good buy. */
  function paidView(state,settings,nowMs){
    const by={},out={},now=nowMs||Date.now(),picks=(state&&state.picks)||{};
    Object.keys(picks).forEach(i=>{const p=picks[i];if(p&&!p.removed&&p.s==="BOUGHT"&&p.key&&p.paidRsd>0&&now-Date.parse(p.at)<365*864e5)(by[p.key]=by[p.key]||[]).push(p.paidRsd/FX_EUR_RSD)});
    /* One purchase is not independent market evidence; do not let one unusually
       expensive buy ratchet the reference upward. */
    Object.keys(by).forEach(k=>{if(by[k].length>=2)out[k]={eur:median(by[k])/(1-dealPct(settings)/100),n:by[k].length}});
    return out;
  }
  /* Records what a sweep saw and annotates every result with: new to RADAR, old-ad-refreshed, price change. Pure; returns a new state. */
  /* An ad that leaves a search while the ads listed after it are still there most likely sold at its last price. Two sweeps in a
     row must miss it, a repost (same model, price and place under a new number) is not a sale, and one the owner bought is his own.
     This is evidence for the reference audit only: it never changes a price by itself and is never a confirmed sale. */
  const GONE_CAP=2500,LIST_CAP=400,LISTS_CAP=60,EXPEDITION_CAP=2500;
  /* Search results are asking evidence only. Keep one record per ad; never feed these provisional asks into pricing or the approval audit. */
  // Search bounds describe a slice of the market. Keep it for that expedition only.
  function limitedSearch(key){
    return /[?&]price(?:To|From)=(?:0*[1-9]\d*(?:[.,]\d+)?|0[.,]\d*[1-9]\d*)(?:&|$)/i.test(String(key||""));
  }
  function dealerText(ad){
    const t=condText((ad.title||"")+". "+(ad.desc||""));
    return !!asserted(t,/\b(?:izdajemo (?:fiskaln\w* (?:racun\w*|ise[c]ak)|racun sa pdv\w*)|veleprodaja i maloprodaja|u nasoj (?:radnji|prodavnici)|nasa prodavnica|na stanju (?:vise komada|\d+ komada)|kupovina preko nase firme)\b/g);
  }
  // Keep only a short digest of substantial repeated copy, with changing price text removed.
  function copyKey(ad){
    const t=fold(ad.desc).replace(/\d[\d.,]*\s*(?:eur\w*|din\w*|rsd|\u20ac)/g," ").replace(/[^a-z]+/g," ").trim();
    if(t.length<90 || new Set(t.split(" ")).size<14)return "";
    let hash=2166136261;
    for(let i=0;i<t.length;i++)hash=Math.imul(hash^t.charCodeAt(i),16777619);
    return (hash>>>0).toString(36);
  }
  function distinctAsks(items){
    const seen=new Map(),out=[];
    for(const o of items.slice().sort((a,b)=>Date.parse(b.last)-Date.parse(a.last))){
      const loc=fold(o.location||""),price="p:"+loc+"|"+o.askRsd,copy=o.copyKey&&"c:"+loc+"|"+o.copyKey;
      const hit=seen.get(price)||(copy&&seen.get(copy));
      if(hit){
        if(hit.askRsd===o.askRsd){
          hit.days=Array.from(new Set([...(hit.days||[]),...(o.days||[])]));
          if(o.first<hit.first)hit.first=o.first;
        }
        continue;
      }
      const sample={...o};
      out.push(sample);
      seen.set(price,sample);if(copy)seen.set(copy,sample);
    }
    return out;
  }
  // A fresh ask has twice the weight of an older one, but never counts as two ads for eligibility.
  function recentMedian(items,now){
    const prices=[];
    for(const o of items){
      prices.push(o.askRsd);
      if(now-Date.parse(o.last)<=7*864e5)prices.push(o.askRsd);
    }
    return median(prices);
  }
  function trimObservations(obs){
    const ids=Object.keys(obs);
    if(ids.length>2500)ids.sort((a,b)=>String(obs[b].last||"").localeCompare(String(obs[a].last||""))).slice(2500).forEach(i=>delete obs[i]);
  }
  function observeAsk(st,r,now,limited,batch=false){
    if(!r.id||r.gradeStatus!=="FINAL")return;
    const obs=st.observations||(st.observations={}),old=obs[r.id];
    const p=r.valueParts?.length===1 && r.valueParts[0];
    if(!p?.key || !(r.priceRsd>0) || r.conditionClass!=="WORKING_EVIDENCED" ||
       p.ref?.premium || ["FULL_PC","BUNDLE"].includes(r.category) ||
       (r.flags||[]).some(f=>ANNOTATE_SKIP.includes(f)||RISK_CAP_FLAGS.includes(f))){
      if(old)obs[r.id]={...old,removed:true,u:Date.parse(now)};
      return;
    }
    const restricted=!!(limited||r.limited),dealer=!!r.dealer;
    const same=old&&!old.removed&&old.key===p.key&&old.askRsd===r.priceRsd;
    if(same && restricted && !old.limited && !dealer)return;
    const carry=same&&!!old.limited===restricted&&!!old.dealer===dealer;
    const days=Array.from(new Set([...(carry?old.days||[]:[]),now.slice(0,10)])).slice(-14);
    obs[r.id]={id:r.id,key:p.key,askRsd:r.priceRsd,location:r.location||"",copyKey:r.copyKey||"",limited:restricted,dealer,
      first:carry?old.first||now:now,last:now,days,u:Date.parse(now)};
    if(!old&&!batch)trimObservations(obs);
  }
  function collectExpedition(st,results,search,now){
    if(!search)return;
    st.expeditionAsks=st.expeditionAsks||{};
    const excluded=ANNOTATE_SKIP.filter(f=>f!=="DEEP_UNVERIFIED").concat(["UNKNOWN_MODEL","UNIDENTIFIED","VARIANT_APPROX","MULTI_MODEL_TITLE","CUT_DOWN","NO_CABLES","BOX_ONLY"]);
    results.forEach(r=>{
      if(!r.id)return;
      const old=st.expeditionAsks[r.id],p=(r.valueParts||[]).length===1?r.valueParts[0]:null,c=(r.components||[]).length===1?r.components[0]:null;
      const exact=!!(p&&c&&p.key&&(c.cat==="GPU"||c.cat==="CPU"||c.modelKnown||((c.cat==="STORAGE"||c.cat==="PSU")&&p.groupKey)));
      const safe=!r.dealer&&exact&&r.priceRsd>0&&r.category!=="FULL_PC"&&r.category!=="BUNDLE"&&!/^(MALFUNCTION|UNTESTED|CONTRADICTORY)$/.test(r.conditionClass||"")&&!(r.flags||[]).some(f=>excluded.includes(f));
      if(!safe){if(old)st.expeditionAsks[r.id]=Object.assign({},old,{removed:true,last:now,u:Date.parse(now)||Date.now()});return}
      const searches=Array.from(new Set((old&&old.searches||[]).concat(search))).slice(-12);
      st.expeditionAsks[r.id]={id:String(r.id),copyKey:r.copyKey||"",key:p.key,name:p.name,priceRsd:r.priceRsd,loc:fold(r.location||""),first:old&&old.first||now,last:now,searches,verified:r.gradeStatus==="FINAL"&&r.conditionClass==="WORKING_EVIDENCED",removed:false,u:Date.parse(now)||Date.now()};
    });
    const ids=Object.keys(st.expeditionAsks);if(ids.length>EXPEDITION_CAP)ids.sort((a,b)=>String(st.expeditionAsks[b].last).localeCompare(String(st.expeditionAsks[a].last))).slice(EXPEDITION_CAP).forEach(id=>delete st.expeditionAsks[id]);
  }
  function expeditionReport(state,search,nowIso){
    const now=Date.parse(nowIso)||Date.now(),by={},seen={};
    Object.values(state&&state.expeditionAsks||{}).sort((a,b)=>Number(!!b.verified)-Number(!!a.verified)).forEach(a=>{
      if(!a||a.removed||!a.key||!a.priceRsd||!Array.isArray(a.searches)||!a.searches.includes(search)||now-Date.parse(a.last)>30*864e5||now<Date.parse(a.last))return;
      const sig=a.key+"|"+a.priceRsd+"|"+(a.loc||""),copy=a.copyKey&&a.key+"|copy:"+a.copyKey+"|"+(a.loc||"");
      if(seen[sig]||copy&&seen[copy])return;
      seen[sig]=1;if(copy)seen[copy]=1;
      (by[a.key]=by[a.key]||[]).push(a);
    });
    return Object.keys(by).map(key=>{const a=by[key],prices=a.map(x=>x.priceRsd);return {key,name:a[0].name,count:a.length,verified:a.filter(x=>x.verified).length,medianRsd:median(prices),lowRsd:Math.min(...prices),highRsd:Math.max(...prices),last:a.map(x=>x.last).sort().slice(-1)[0]}}).sort((a,b)=>b.count-a.count||a.name.localeCompare(b.name));
  }
  function trackGone(st,results,sk,now){
    st.lists=st.lists||{};st.gone=st.gone||{};
    const ids=results.filter(r=>r.id).map(r=>String(r.id)),here=new Set(ids),old=st.lists[sk],pend={};
    const repost=s=>results.some(r=>r.priceRsd===s.price&&(r.valueParts||[])[0]&&r.valueParts[0].key===s.k&&fold(r.location||"")===(s.loc||""));
    if(old){
      Object.keys(old.pend||{}).forEach(id=>{
        const s=st.seen[id],after=old.pend[id];
        if(here.has(id)||!s||!s.k)return;
        if(!after.some(x=>here.has(x))){if(Date.parse(now)-Date.parse(old.at)<14*864e5)pend[id]=after;return}
        const bought=st.picks&&st.picks[id]&&st.picks[id].s==="BOUGHT";
        if(!bought&&!repost(s))st.gone[id]={id,key:s.k,groupKey:s.g||undefined,priceRsd:s.price,loc:s.loc||"",first:s.first,last:s.last,at:now,u:Date.parse(now)||Date.now(),removed:false};
      });
      (old.ids||[]).forEach((id,i)=>{
        if(here.has(id)||pend[id]||(st.gone[id]&&!st.gone[id].removed)||!(st.seen[id]&&st.seen[id].k))return;
        const after=old.ids.slice(i+1).filter(x=>here.has(x));
        if(after.length>=2)pend[id]=after.slice(0,5);
      });
    }
    st.lists[sk]={ids:ids.slice(0,LIST_CAP),pend,at:now,u:Date.parse(now)||Date.now()};
    const ks=Object.keys(st.lists);if(ks.length>LISTS_CAP)ks.sort((a,b)=>String(st.lists[b].at).localeCompare(String(st.lists[a].at))).slice(LISTS_CAP).forEach(k=>delete st.lists[k]);
    const gs=Object.keys(st.gone);if(gs.length>GONE_CAP)gs.sort((a,b)=>String(st.gone[b].at).localeCompare(String(st.gone[a].at))).slice(GONE_CAP).forEach(k=>delete st.gone[k]);
  }
  function trackSweep(state,results,nowIso,opts){
    const st=JSON.parse(JSON.stringify(state||emptyHunt()));
    st.observations=st.observations||{};st.realized=st.realized||{};
    const now=nowIso||new Date().toISOString();
    const limited=limitedSearch(opts&&(opts.search||opts.sampleSearch));
    const baseline=!st.sweeps;
    const prevMax=st.maxId||0;
    let maxId=st.maxId||0;
    results.forEach(r=>{const n=numId(r.id);if(n>maxId)maxId=n});
    st.maxId=maxId;
    /* "fresh" = worth showing first: never seen, or cheaper. It lasts half a day, so sweeping again does not bury it. A search RADAR
       has mostly never seen has no "new" part. */
    const withId=results.filter(r=>r.id),split=!baseline&&withId.filter(r=>st.seen[r.id]).length>=withId.length*0.3;
    const sum={baseline,newCount:0,publishedCount:0,refreshedCount:0,dropCount:0,riseCount:0,total:results.length};
    results.forEach(r=>{
      if(!r.id){r.track=null;return}
      const prev=st.seen[r.id];
      const t={firstSeen:prev?prev.first:now,isNew:!prev&&!baseline,refreshed:isRefreshed(r.id,maxId),drop:null,rise:null};
      if(t.isNew&&t.refreshed){t.isNew=false;t.refreshedNew=true}
      /* ids only grow: above the newest id seen last time means published since; below it means it was already there, just not met */
      t.published=!!(t.isNew&&numId(r.id)>prevMax);
      t.encountered=!!(t.isNew&&!t.published);
      if(prev&&prev.price&&r.priceRsd){
        if(r.priceRsd<prev.price*0.97&&prev.price-r.priceRsd>=100)t.drop={fromRsd:prev.price,pct:Math.round((1-r.priceRsd/prev.price)*100),since:prev.priceAt||prev.first};
        else if(r.priceRsd>prev.price*1.03&&r.priceRsd-prev.price>=100)t.rise={fromRsd:prev.price,pct:Math.round((r.priceRsd/prev.price-1)*100)};
      }
      t.state=t.published?"NEWLY_PUBLISHED":t.isNew?"NEWLY_ENCOUNTERED":t.refreshed?"REFRESHED":t.drop?"PRICE_REDUCED":"PREVIOUSLY_SEEN";
      if(t.isNew)sum.newCount++;
      if(t.published)sum.publishedCount++;
      if(t.refreshed&&(!prev))sum.refreshedCount++;
      if(t.drop)sum.dropCount++;if(t.rise)sum.riseCount++;
      t.inspected=r.gradeStatus==="FINAL";
      t.clean=!!(t.inspected&&r.conditionClass==="WORKING_EVIDENCED"&&!RISK_CAP_FLAGS.some(f=>(r.flags||[]).includes(f)));
      const f=(split&&!prev)||t.drop?now:prev&&prev.f&&Date.parse(now)-Date.parse(prev.f)<FRESH_MS?prev.f:"";
      t.fresh=!!f;
      r.track=t;
      const changed=!prev||prev.price!==r.priceRsd;
      if(st.gone&&st.gone[r.id])st.gone[r.id]=Object.assign({},st.gone[r.id],{removed:true,u:Date.parse(now)||Date.now()});   /* back on KP: it did not sell; retain a tombstone across merges */
      const vp=(r.valueParts||[]).length===1?r.valueParts[0]:null,plain=!!(!r.dealer&&!limited&&!r.limited&&vp&&vp.key&&r.priceRsd>0&&r.category!=="FULL_PC"&&r.category!=="BUNDLE"&&!/^(MALFUNCTION|UNTESTED|CONTRADICTORY)$/.test(r.conditionClass||"")&&!(r.flags||[]).some(f=>ANNOTATE_SKIP.indexOf(f)>=0));
      st.seen[r.id]={f:f||undefined,first:prev?prev.first:now,last:now,price:r.priceRsd||0,priceAt:changed?now:(prev&&prev.priceAt)||now,low:Math.min(prev&&prev.low||Infinity,r.priceRsd||Infinity)===Infinity?0:Math.min(prev&&prev.low||Infinity,r.priceRsd||Infinity),n:(prev&&prev.n||0)+1,inspected:t.inspected,clean:t.clean,conditionClass:r.conditionClass||"UNKNOWN",assessedAt:now,k:plain?vp.key:undefined,g:plain&&vp.groupKey||undefined,loc:plain?fold(r.location||""):undefined};
      /* Asking evidence is only a full-text-inspected, single, ordinary part. An ad is never a completed sale. */
      observeAsk(st,r,now,limited,true);
      /* remembered market asks: only first sightings of clean single-part ads, so re-sweeping the same ads never skews it */
      if(!limited&&!r.limited&&!r.dealer&&!(prev&&prev.inspected)&&r.priceRsd&&r.valueParts&&r.valueParts.length===1&&r.category!=="FULL_PC"&&r.category!=="BUNDLE"&&r.gradeStatus!=="PROVISIONAL"&&!/^(MALFUNCTION|UNTESTED|CONTRADICTORY)$/.test(r.conditionClass||"")&&!(r.flags||[]).some(f=>ANNOTATE_SKIP.indexOf(f)>=0)){
        for(const k of [r.valueParts[0].key,r.valueParts[0].groupKey]){
          if(!k)continue;
          const m=st.memory[k]||(st.memory[k]={samples:[],u:0});
          /* a reposted ad has a new id but the same card, price and place: one voice, not two */
          const sig=r.priceRsd+"|"+fold(r.location||"");
          m.sigs=m.sigs||[];
          const copy=r.copyKey&&"c:"+r.copyKey+"|"+fold(r.location||"");
          if(m.sigs.indexOf(sig)<0&&(!copy||!m.sigs.includes(copy))){
            if(copy)m.sigs.push(copy);
            m.sigs.push(sig);if(m.sigs.length>MEMORY_SAMPLES*2)m.sigs=m.sigs.slice(-MEMORY_SAMPLES*2);
            m.samples.push(Math.round(r.priceRsd/FX_EUR_RSD*10)/10);if(m.samples.length>MEMORY_SAMPLES)m.samples=m.samples.slice(-MEMORY_SAMPLES);m.u=Date.parse(now)||Date.now();
          }
        }
      }
      const w=st.watch[r.id];
      if(w&&!w.removed){
        if(w.price!==r.priceRsd){w.history=(w.history||[]).concat([[now,r.priceRsd||0]]).slice(-HISTORY_CAP)}
        w.price=r.priceRsd||0;w.grade=r.grade;w.tier=qualityTier(r);w.hw=r.hardwareName;w.title=r.title;w.url=r.url||w.url;w.market=r.marketRsd||0;w.lastSeen=now;w.u=Date.parse(now)||Date.now();
      }
    });
    if(opts&&(opts.search||opts.sampleSearch))collectExpedition(st,results,opts.search||opts.sampleSearch,now);
    if(opts&&opts.search)trackGone(st,results,opts.search,now);
    pruneSeen(st);
    trimObservations(st.observations);
    st.sweeps=(st.sweeps||0)+1;st.lastSweep=now;st.u=Date.parse(now)||Date.now();
    return {state:st,summary:sum};
  }
  function memoryView(state){
    const out={};
    const mem=(state&&state.memory)||{};
    Object.keys(mem).forEach(k=>{const m=mem[k];if(m&&m.samples&&m.samples.length>=1){const md=median(m.samples);if(md!=null)out[k]={eur:md,n:m.samples.length}}});
    return out;
  }
  /* A reference audit reports evidence; it never changes a model's pinned or built-in value. */
  function marketAudit(state,results,nowIso){
    const now=Date.parse(nowIso)||Date.now(),day=864e5,refs={},byAsk={},bySold={},byGone={},gone=(state&&state.gone)||{},obs=(state&&state.observations)||{},sales=(state&&state.realized)||{};
    (results||[]).forEach(r=>{
      const p=(r.valueParts||[])[0];
      if(!p||(r.valueParts||[]).length!==1||!p.key||!p.rsd||p.ref&&p.ref.premium||r.category==="FULL_PC"||r.category==="BUNDLE")return;
      if(!refs[p.key]||p.basis==="USER")refs[p.key]={key:p.key,name:p.name,referenceRsd:p.rsd,basis:p.basis,refDate:p.ref&&p.ref.asOf||""};
    });
    Object.keys(obs).forEach(id=>{
      const o=obs[id];if(!o||o.removed||o.limited||o.dealer||!isFinite(Date.parse(o.last))||!refs[o.key]||!(o.askRsd>0)||now-Date.parse(o.last)>14*day||now<Date.parse(o.last))return;
      (byAsk[o.key]=byAsk[o.key]||[]).push(o);
    });
    Object.keys(sales).forEach(id=>{
      const o=sales[id];if(!o||o.removed||!refs[o.key]||!(o.priceRsd>0)||now-Date.parse(o.date)>90*day||now<Date.parse(o.date))return;
      (bySold[o.key]=bySold[o.key]||[]).push(o);
    });
    Object.keys(gone).forEach(id=>{
      const o=gone[id];if(!o||o.removed||!(o.priceRsd>0)||now-Date.parse(o.at)>60*day||now<Date.parse(o.at))return;
      [o.key,o.groupKey].forEach(k=>{if(k&&refs[k])(byGone[k]=byGone[k]||[]).push(o)});
    });
    return Object.keys(refs).map(key=>{
      const ref=refs[key],asks=distinctAsks(byAsk[key]||[]),sold=bySold[key]||[];
      const days=new Set(asks.flatMap(o=>o.days||[]).filter(d=>now-Date.parse(d)>=0&&now-Date.parse(d)<=14*day));
      const askMedian=recentMedian(asks,now),soldMedian=sold.length?median(sold.map(o=>o.priceRsd)):null;
      const askDrift=asks.length>=5&&days.size>=3&&askMedian&&Math.abs(askMedian/ref.referenceRsd-1)>=0.15;
      const soldDrift=sold.length>=2&&soldMedian&&Math.abs(soldMedian/ref.referenceRsd-1)>=0.15;
      const goneU={},left=(byGone[key]||[]).filter(o=>{const sig=o.priceRsd+"|"+(o.loc||"");if(goneU[sig])return false;goneU[sig]=1;return true}),goneMedian=left.length?median(left.map(o=>o.priceRsd)):null;
      const goneDrift=left.length>=3&&goneMedian&&Math.abs(goneMedian/ref.referenceRsd-1)>=0.15;
      const source=soldDrift?"SOLD":askDrift?"ASK":null,candidateRsd=source==="SOLD"?soldMedian:source==="ASK"?askMedian:null;
      return Object.assign(ref,{asks:asks.length,askDays:days.size,askFirst:asks.length?asks.map(o=>o.first).sort()[0]:"",askLast:asks.length?asks.map(o=>o.last).sort().slice(-1)[0]:"",askMedianRsd:askMedian,askLowRsd:asks.length?Math.min(...asks.map(o=>o.askRsd)):null,askHighRsd:asks.length?Math.max(...asks.map(o=>o.askRsd)):null,sold:sold.length,soldFirst:sold.length?sold.map(o=>o.date).sort()[0]:"",soldLast:sold.length?sold.map(o=>o.date).sort().slice(-1)[0]:"",soldMedianRsd:soldMedian,gone:left.length,goneMedianRsd:goneMedian,goneLowRsd:left.length?Math.min(...left.map(o=>o.priceRsd)):null,goneHighRsd:left.length?Math.max(...left.map(o=>o.priceRsd)):null,source,candidateRsd,driftPct:candidateRsd?Math.round((candidateRsd/ref.referenceRsd-1)*100):0});
    }).sort((a,b)=>Number(!!b.source)-Number(!!a.source)||Math.abs(b.driftPct)-Math.abs(a.driftPct)||a.name.localeCompare(b.name));
  }
  const GRADE_ORDER=["GOD","S","A","B"];
  /* What buying this ad saves against the normal used price, postage included. */
  function savingOf(r){
    if(!r||(r.flags||[]).includes("BOX_ONLY")||r.marketRsd==null||r.priceRsd==null||!(r.marketRsd>0)||(r.flags||[]).includes("QTY_UNCLEAR")||(r.flags||[]).includes("CONDITION_CONFLICT")||r.conditionClass==="MALFUNCTION")return null;
    return Math.round(r.marketRsd-r.priceRsd-(r.postageRsd||0));
  }
  /* The same sum at another price, such as an offer: positive is below the normal price, negative above it. */
  function outcomeAt(r,priceRsd){
    const s=savingOf(r);
    return s==null||!(priceRsd>0)?null:Math.round(s+r.priceRsd-priceRsd);
  }
  /* How much of the ad the grade rests on. FINAL: the full text was read in the last 24 hours. LISTING: only the results page.
     STALE: read longer ago. FAILED: a read that could not be used; "failed" is the status of a later try that did not bind. */
  function evidenceOf(r,now,failed){
    const st=r.deepStatus||"MISSING",age=r.deepScannedAt?timeMs(now)-Date.parse(r.deepScannedAt):0;
    if(failed)return {state:"FAILED",status:failed};
    if(r.gradeStatus==="FINAL")return {state:age>DEEP_MAX_AGE_MS?"STALE":"FINAL",status:st};
    return {state:st==="MISSING"?"LISTING":st==="STALE"?"STALE":"FAILED",status:st};
  }
  /* The one thing to know about the condition, worst first. A seller's claim stays a claim. */
  function conditionOf(r){
    const f=r.flags||[],has=x=>f.indexOf(x)>=0,c=r.concern||{},said=k=>c.kind===k?{said:c.said||"",note:c.note||""}:{said:"",note:""};
    if(has("DEFECT")||r.conditionClass==="MALFUNCTION")return Object.assign({kind:"FAULT",kp:has("KP_DEFECT")},said("FAULT"));
    if(has("MINING_EDITION"))return {kind:"NO_VIDEO"};
    if(has("RISKY_PSU"))return {kind:"UNSAFE"};
    if(has("CONDITION_CONFLICT"))return Object.assign({kind:"CONFLICT"},said("UNTESTED"));
    if(has("UNTESTED"))return Object.assign({kind:"UNTESTED"},said("UNTESTED"));
    if(has("REPAIRED"))return Object.assign({kind:"REPAIRED"},said("REPAIRED"));
    if(has("COOLING_ISSUE"))return {kind:"COOLING"};
    if(has("NO_CABLES"))return {kind:"CABLES"};
    if(has("MINING"))return Object.assign({kind:"MINING"},said("MINING"));
    if((r.evidence||[]).length)return {kind:"EVIDENCE",list:r.evidence.slice()};
    return {kind:(r.claims||[]).length?"CLAIM":"UNKNOWN"};
  }
  /* What to do about an ad. Never changes the grade; it reads the grade, the saving, the risks and the owner's builds together.
     MESSAGE: a good buy at asking and nothing to clear up first. CHECK: a good buy at asking, but something must be cleared up.
     OFFER: hardware the owner builds with, and a realistic discount makes it a good buy. OTHER: a good buy on hardware the owner does not build with.
     LOWBALL: a suggestion only, the owner decides (owner, 2026-12-14). Asking is more than 20% above the most worth paying, but
     the hardware is sound and its value is known well enough that a low offer is a real chance. Needs MEDIUM or HIGH valuation
     confidence, a price that is not firm, no defect, no sold or unsafe sign, and an offer of at least 65% of the asking price (a lower one rarely lands on KP).
     An ad that is JUNK only because of its price (overpriced) can be a LOWBALL; any other JUNK cannot.
     LOOK: RADAR cannot judge it. SKIP: the rest.
     r.fits (set by the page) lists open builds that still need this part. */
  const ACTIONS=["MESSAGE","CHECK","OFFER","LOWBALL","LOOK","SKIP"];
  const OFFER_MAX_DISCOUNT=0.20,LOWBALL_MAX_DISCOUNT=0.35;
  const CHECK_FLAGS=["WORN_DRIVE","HARDWARE_RISK","BOX_ONLY","POSSIBLY_SOLD","NO_CABLES","MISSING_IO_SHIELD","UNTESTED","REPAIRED","COOLING_ISSUE","PAY_FIRST","TOO_CHEAP","PRICE_MISMATCH","PRICE_FROM","PRICE_PARTIAL","DEEP_UNVERIFIED","AMBIGUOUS_VARIANT","VRAM_MISMATCH","MULTI_MODEL_TITLE","MULTI_QTY","STOCK_PHOTO","CATEGORY_MISMATCH","PARTIAL_VALUE","MINING","SHIP_ONLY","OEM_BOARD","LGA1700_DDR_VERIFY","BOARD_MODEL_UNKNOWN","BOARD_MODEL_UNCLEAR","EXCLUDED_PART","RAM_GUESSED","BLOWER","LOW_LIQUIDITY"];
  /* The owner's main items: processors, graphics cards, power supplies, SSD and NVMe drives, and half configurations. The rest is secondary. */
  function mainItem(r){
    return (r.flags||[]).indexOf("HALF_BUILD")>=0||(r.components||[]).some(c=>c.cat==="GPU"||c.cat==="CPU"||c.cat==="PSU"||(c.cat==="STORAGE"&&c.type!=="HDD"));
  }
  function decide(r,settings){
    const flags=r.flags||[],saving=savingOf(r);
    const d=(action,o)=>Object.assign({action,savingRsd:saving,checks:[],offerRsd:null,discount:null},o||{});
    if(r.grade==="UNRATED")return d("LOOK");
    if(saving==null||r.grade==="JUNK"&&!r.overpriced)return d("SKIP");
    if(flags.indexOf("SOLD_IN_TITLE")>=0)return d("SKIP",{sold:true});
    /* a bad power supply can take the rest of the rig with it */
    if((r.components||[]).length===1&&r.components[0].cat==="PSU"&&(flags.indexOf("UNTESTED")>=0||flags.indexOf("RISKY_PSU")>=0))return d("SKIP",{unsafe:flags.indexOf("RISKY_PSU")>=0?"MODEL":"UNTESTED"});
    const checks=CHECK_FLAGS.filter(f=>flags.indexOf(f)>=0);
    if(r.confidence==="LOW")checks.push("LOW_CONFIDENCE");
    /* a power supply whose generation or revision is not confirmed, or a legacy one, is never bought unseen */
    const lonePsu=(r.components||[]).length===1&&r.components[0].cat==="PSU"?r.components[0]:null;
    if(lonePsu&&lonePsu.dna&&lonePsu.dna.labelRequired)checks.push("CONFIRM_LABEL");
    if(lonePsu&&lonePsu.dna&&lonePsu.dna.generation==="LEGACY")checks.push("INSPECT_LEGACY");
    const mustCheck=checks.indexOf("CONFIRM_LABEL")>=0||checks.indexOf("INSPECT_LEGACY")>=0;
    /* a no-name supply without 80 Plus is never recommended, however cheap */
    if((r.components||[]).length===1&&r.components[0].cat==="PSU"&&r.components[0].basic)return d("SKIP");
    /* the owner hunts good deals overall: no build and no list has to ask for the part */
    if(r.grade!=="JUNK"&&r.priceRsd<=goodPrice(r,settings))return d(checks.length?"CHECK":"MESSAGE",{checks});
    if(r.offer&&r.offer.maxRsd>0&&r.offer.maxRsd<r.priceRsd){
      const discount=1-r.offer.maxRsd/r.priceRsd;
      if(flags.indexOf("PRICE_FIRM")>=0)return d("SKIP",{firm:true});
      if(discount<=OFFER_MAX_DISCOUNT&&r.grade!=="JUNK")return d(mustCheck?"CHECK":"OFFER",{checks,offerRsd:r.offer.maxRsd,discount});
      if(discount<=LOWBALL_MAX_DISCOUNT&&(r.confidence==="HIGH"||r.confidence==="MEDIUM")&&flags.indexOf("DEFECT")<0)
        return d("LOWBALL",{checks,offerRsd:r.offer.maxRsd,discount,suggestion:true});
    }
    return d("SKIP");
  }
  function compareActions(a,b,settings,known){
    const of=known||(r=>decide(r,settings)),x=of(a),y=of(b),i=ACTIONS.indexOf(x.action),j=ACTIONS.indexOf(y.action);
    if(i!==j)return i-j;
    if(x.action==="MESSAGE"||x.action==="CHECK"||x.action==="OFFER"){if(mainItem(a)!==mainItem(b))return mainItem(a)?-1:1}
    if(x.action==="MESSAGE"||x.action==="CHECK")return y.savingRsd-x.savingRsd;
    if(x.action==="OFFER"||x.action==="LOWBALL")return x.discount-y.discount;
    return compareResults(a,b);
  }
  /* Cash out of pocket now versus the full economic cost. Spare parts in stock cut the cash needed, but they are not free (brief 07). */
  function cashNeeded(r,settings){
    if(!r||r.priceRsd==null||(r.flags||[]).includes("QTY_UNCLEAR"))return null;
    const stock=!!(settings&&settings.haveStock);
    const completion=(r.completion&&r.completion.estRsd)||0;
    const base=r.priceRsd+(r.postageRsd||0);
    return {nowRsd:Math.round(base+(stock?0:completion)),economicRsd:Math.round(base+completion),completionRsd:completion};
  }
  /* Saving shown as a range when part of the offer is unknown: never only the attractive end (brief 07, 17). */
  function savingRange(r){
    const low=savingOf(r);
    if(low==null)return null;
    const high=r.completeRsd&&r.completeRsd>r.marketRsd?low+Math.round(r.completeRsd-r.marketRsd):low;
    return {lowRsd:low,highRsd:high,uncertain:high!==low||!!(r.unknownParts&&r.unknownParts.length)||(r.flags||[]).indexOf("PARTIAL_VALUE")>=0};
  }
  /* Quality tier of the exact CPU or GPU model, from its catalog rating. Price never changes it. A PC or bundle goes by its graphics card, else its processor.
     A weaker version of a card (blower cooler, cut-down chip) is one tier lower. Everything else is OTHER. */
  const QUALITY=["GOD","S","A","B","C","OTHER"],QUALITY_OF={ARTIFACT:"GOD",LEGENDARY:"GOD",EPIC:"S",RARE:"A",UNCOMMON:"B",COMMON:"C",POOR:"C"};
  function qualityTier(r){
    const parts=(r&&r.components)||[],p=parts.find(c=>c.cat==="GPU"&&!c.unidentified&&QUALITY_OF[c.tier])||parts.find(c=>c.cat==="CPU"&&!c.unidentified&&QUALITY_OF[c.tier]);
    if(!p)return "OTHER";
    const i=QUALITY.indexOf(QUALITY_OF[p.tier]),weaker=p.cat==="GPU"&&(r.flags||[]).some(f=>f==="BLOWER"||f==="CUT_DOWN");
    return QUALITY[weaker?Math.min(i+1,4):i];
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
  /* ---------- human corrections (Hardware DNA brief, P1) ----------
     The owner's correction of one assessment. Stored in the hunting state (state.corrections[adId]), merged like every
     other record. It NEVER feeds a market value: an estimate is an opinion, and only a confirmed purchase or sale is
     evidence. Confirmed records become regression cases (correctionCases); the code is changed from them by hand. */
  const CORRECTION_EVIDENCE=["ESTIMATE","PURCHASE","SALE"];
  function correctionRecord(r,input,nowIso){
    input=input||{};
    const num=v=>{const n=Number(v);return isFinite(n)&&n>0?Math.round(n):null};
    const ev=CORRECTION_EVIDENCE.indexOf(input.evidence)>=0?input.evidence:"ESTIMATE";
    const buy=num(input.purchaseRsd),sell=num(input.resaleRsd);
    return {id:String(r&&r.id||""),title:String(r&&r.title||"").slice(0,160),text:String(r&&r.listingText||"").slice(0,600),
      model:String(input.model||r&&r.hardwareName||"").slice(0,120),
      original:{valueRsd:r&&r.marketRsd!=null?Math.round(r.marketRsd):null,grade:r&&r.grade||null,discountPct:r&&r.discountPct!=null?r.discountPct:null,confidence:r&&r.confidence||null,maxRsd:r&&r.offer?r.offer.maxRsd:null},
      corrected:{valueRsd:num(input.valueRsd),grade:GRADES.indexOf(input.grade)>=0?input.grade:null,maxRsd:num(input.maxRsd)},
      reasons:String(input.reasons||"").trim().slice(0,300),evidence:ev,verified:ev!=="ESTIMATE",
      purchaseRsd:buy,resaleRsd:sell,profitRsd:buy!=null&&sell!=null?sell-buy:null,
      date:String(nowIso||new Date().toISOString()).slice(0,10),engine:VERSION+"/"+(DNA?DNA.VERSION:"none"),u:Date.now()};
  }
  /* Corrections as regression cases: verified ones first. Removed ones are left out. */
  function correctionCases(state){
    return Object.values((state&&state.corrections)||{}).filter(c=>c&&!c.removed&&c.corrected).sort((a,b)=>(b.verified-a.verified)||String(b.date).localeCompare(String(a.date)));
  }
  /* Merge two saved hunting states (this device and the cloud copy). Newest edit wins per record; deletions are tombstones. */
  function stable(v){if(v===null||typeof v!=="object")return JSON.stringify(v);if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+stable(v[k])).join(",")+"}"}
  function lww(a,b){if(!a)return b;if(!b)return a;const au=Number(a.u)||0,bu=Number(b.u)||0;if(bu!==au)return bu>au?b:a;const at=!!(a.removed||a.deleted||(Object.hasOwn(a,"v")&&a.v===null)),bt=!!(b.removed||b.deleted||(Object.hasOwn(b,"v")&&b.v===null));if(at!==bt)return bt?b:a;const as=stable(a),bs=stable(b);return bs>as?b:a}
  function mergeHunt(a,b){
    const x=a||emptyHunt(),y=b||emptyHunt(),o=emptyHunt();
    ["hunts","watch","memory","prices","picks","reviews","observations","expeditionAsks","realized","gone","lists","corrections"].forEach(k=>{
      const keys={};Object.keys(x[k]||{}).forEach(i=>keys[i]=1);Object.keys(y[k]||{}).forEach(i=>keys[i]=1);
      Object.keys(keys).forEach(i=>{o[k][i]=lww((x[k]||{})[i],(y[k]||{})[i])});
    });
    Object.keys(o.reviews).forEach(i=>{
      const p=(x.reviews||{})[i],q=(y.reviews||{})[i];
      if(!p||!q||p.signature!==q.signature)return;
      o.reviews[i]={signature:p.signature,photo:lww(p.photo,q.photo),seller:lww(p.seller,q.seller),u:Math.max(Number(p.u)||0,Number(q.u)||0)};
    });
    Object.keys(o.observations).forEach(i=>{
      const p=(x.observations||{})[i],q=(y.observations||{})[i];
      if(!p||!q||p.removed||q.removed||!!p.limited!==!!q.limited||!!p.dealer!==!!q.dealer||p.key!==q.key||p.askRsd!==q.askRsd)return;
      o.observations[i]=Object.assign({},o.observations[i],{first:String(p.first)<String(q.first)?p.first:q.first,last:String(p.last)>String(q.last)?p.last:q.last,days:Array.from(new Set((p.days||[]).concat(q.days||[]))).sort().slice(-14),u:Math.max(Number(p.u)||0,Number(q.u)||0)});
    });
    Object.keys(o.expeditionAsks).forEach(i=>{
      const p=(x.expeditionAsks||{})[i],q=(y.expeditionAsks||{})[i];
      if(!p||!q||p.removed||q.removed||p.key!==q.key||p.priceRsd!==q.priceRsd)return;
      o.expeditionAsks[i]=Object.assign({},o.expeditionAsks[i],{first:String(p.first)<String(q.first)?p.first:q.first,last:String(p.last)>String(q.last)?p.last:q.last,searches:Array.from(new Set((p.searches||[]).concat(q.searches||[]))).sort().slice(-12),verified:!!(p.verified||q.verified),u:Math.max(Number(p.u)||0,Number(q.u)||0)});
    });
    {const ids=Object.keys(o.expeditionAsks);if(ids.length>EXPEDITION_CAP)ids.sort((a,b)=>String(o.expeditionAsks[b].last).localeCompare(String(o.expeditionAsks[a].last))).slice(EXPEDITION_CAP).forEach(i=>delete o.expeditionAsks[i]);}
    const ks={};Object.keys(x.seen||{}).forEach(i=>ks[i]=1);Object.keys(y.seen||{}).forEach(i=>ks[i]=1);
    Object.keys(ks).forEach(i=>{
      const p=(x.seen||{})[i],q=(y.seen||{})[i];
      if(p&&q){const lat=String(p.last)>String(q.last)?p:String(q.last)>String(p.last)?q:lww(p,q);o.seen[i]=Object.assign({},lat,{first:String(p.first)<String(q.first)?p.first:q.first})}
      else o.seen[i]=p||q;
    });
    pruneSeen(o);prunePicks(o);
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
  /* A search link defines where to collect; it contains no ads or price evidence itself. */
  function searchDefinition(url){
    try{
      const u=new URL(String(url).trim());if(u.protocol!=="https:"||!/(^|\.)kupujemprodajem\.com$/i.test(u.hostname)||!/(^|\/)pretraga\/?$/i.test(u.pathname))return null;
      const category=u.pathname.split("/").filter(Boolean).slice(-2,-1)[0]||"hardware";
      const names={"graficke-kartice":"Graphics cards",procesori:"Processors",napajanja:"Power supplies",memorije:"Memory",diskovi:"Storage",maticne:"Motherboards"};
      const terms=String(u.searchParams.get("keywords")||"").trim(),cap=Number(u.searchParams.get("priceTo")),currency=String(u.searchParams.get("currency")||"eur").toLowerCase();
      const label=terms||names[category]||category.replace(/-/g," ");
      const name=(label+(u.searchParams.get("condition")==="used"?" · used":"")+(u.searchParams.get("immediateAvailable")==="yes"?" · available":"")+(cap>0&&isFinite(cap)?" · up to "+(currency==="rsd"?"RSD ":"€")+cap:"")).slice(0,60);
      return {url:u.toString(),key:searchKey(u.toString()),name,priceTo:cap>0&&isFinite(cap)?cap:null,currency};
    }catch(_e){return null}
  }

  const api={VERSION,correctionRecord,correctionCases,CORRECTION_EVIDENCE,QUALITY,qualityTier,GRADES,GRADE_RANK,GRADE_PROFIT_FLOOR_EUR,gradeFor,parseInput,analyze,sweep,verifyDeepScan,normalizeKpCondition,stripComparisons,CONDITION_CLASSES,DEEP_SCHEMA_VERSION,DEEP_MAX_AGE_MS,PROVISIONAL_MAX_GRADE,DEAL_PCT,DEAL_MIN_EUR,mainItem,goodPrice,dealPct,ACTIONS,OFFER_MAX_DISCOUNT,decide,compareActions,priceStance,emptyHunt,trackSweep,limitedSearch,observeAsk,collectExpedition,memoryView,marketAudit,expeditionReport,pickKey,paidView,PICK_CAP,savingOf,outcomeAt,evidenceOf,evidenceLabels,conditionOf,cashNeeded,savingRange,interpretCondition,cityOf,manualRefs:MANUAL_REFS,gpuPriceForge:GPU_PRICE_FORGE,passesFilters,mergeHunt,newestFirstUrl,searchKey,searchDefinition,isRefreshed,REFRESH_ID_GAP,parseMoney,fold,adIdFromUrl,slugTitle,pathCategory,fmtRsd,
    seeds:{gpu:SEED_GPU,cpu:SEED_CPU,mobo:MOBO_CHIPSET_EUR},keywords:KEYWORDS,fx:FX_EUR_RSD,
    marketFor:function(compName,opts){const ctx={catalog:catalogOf(opts),userPrices:(opts&&opts.userPrices)||{}};ctx.curves=buildCurves(ctx.catalog);return ctx}};
  root.PN_RADAR_ENGINE=api;
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);

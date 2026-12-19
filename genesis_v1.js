"use strict";
// GENESIS adds identities and evidence after the original scoring policies run.
// A new identity does not inherit an older board's score or a nearby CPU's benchmarks.
(function installGenesis(){
  if(typeof HardwareCatalog==="undefined"||globalThis.PN_GENESIS)return;
  const norm=s=>pnNorm(String(s||"").replace(/\+/g," PLUS ").replace(/wi-fi/ig,"wifi"));
  const name=x=>[x?.brand,x?.model||x?.series].filter(Boolean).join(" ");
  const maps={CPU:new Map(),MOBO:new Map()};
  let evidence=null,loading=null;
  function index(slot,entry){
    const names=[name(entry),entry.model,...(entry.part_numbers||[])];
    for(const key of names.map(norm).filter(Boolean)){
      const entries=maps[slot];
      entries.set(key,!entries.has(key)||entries.get(key)===entry?entry:null);
    }
  }
  function install(data){
    if(!data?.cpus||!data?.boards||!data?.matrix||!data?.links)return;
    const cpus=HardwareCatalog.cpus,boards=HardwareCatalog.boards;
    if(!cpus?.length||!boards?.length)return;
    const known=new Map(cpus.map(x=>[norm(x.model),x]));
    for(const [model,info] of Object.entries(data.cpus)){
      let cpu=known.get(norm(model));
      if(!cpu){
        cpu={brand:"AMD",model,platform:"AM4",genesisOnly:true,cpu_rating_state:HardwareCatalog.cpuRatingsStatus==="error"?"OVERLAY_UNAVAILABLE":"INTENTIONALLY_UNRATED",rating_method:"UNRATED",rating_confidence:"NO BENCHMARK",source_url:data.cpuSource};
        cpus.push(cpu);
      }
      cpu.genesis=info;
      if(info.opn)cpu.part_numbers=Array.from(new Set([...(cpu.part_numbers||[]),...info.opn]));
    }
    const lookup=new Map(boards.map(x=>[norm(name(x)),x]));
    for(const [label,info] of Object.entries(data.boards)){
      let board=lookup.get(norm(label));
      if(!board){
        const cut=label.indexOf(" ");
        board={brand:label.slice(0,cut),model:label.slice(cut+1),socket:"AM4",genesisOnly:true,rating_method:"UNRATED",
          form_factor:info.form_factor||"",chipset:info.chipset||"",source_url:data.links[info.source??info.asus??info.asrock]||data.partsSource};
        boards.push(board);lookup.set(norm(label),board);
      }
      board.genesis=info;
    }
    for(const [key,list] of [["CPU",cpus],["MOBO",boards]]){
      maps[key].clear();
      for(const x of list)if(x.availability_status!=="DOCUMENTED_UNRELEASED")index(key,x);
    }
    evidence=data;
  }
  const loadBase=loadHardwareCatalog;
  loadHardwareCatalog=async function(){
    loading??=fetch("genesis_am4_v1.json?v=gen1").then(r=>r.ok?r.json():null).catch(()=>null);
    const result=await loadBase.apply(this,arguments);
    const data=await loading;
    if(data)install(data);else loading=null;
    return result;
  };
  function exact(slot,label){
    const key=norm(label).replace(/\b(1200|1600)AF\b/g,"$1 AF");
    return maps[slot]?.get(key)||null;
  }
  const find=catalogFind;
  catalogFind=function(slot,label){
    if((slot!=="CPU"&&slot!=="MOBO")||!maps[slot].size)return find.apply(this,arguments);
    const key=norm(label).replace(/\b(1200|1600)AF\b/g,"$1 AF");
    if(maps[slot].has(key))return maps[slot].get(key);
    const entry=find.apply(this,arguments);
    if(!entry)return null;
    // Reject unknown PCB revisions or an ambiguous bare model instead of silently
    // falling back to a shorter stock model. Allow explicit manufacturer part numbers.
    if(entry.part_numbers?.some(n=>norm(n)===key))return entry;
    if(slot==="MOBO"&&entry.socket==="AM4"){
      const model=norm(entry.model);
      if(maps.MOBO.get(model)===null&&!key.includes(norm(entry.brand)))return null;
      const extra=key.replace(model," ");
      if(/\b(?:REV(?:ISION)?|R[1-9]|V[1-9]|WIFI|MAX|II|III|PLUS|AX|PRO|AC)\b/.test(extra))return null;
      if(/\b(?:ASUS|GIGABYTE|MSI|ASROCK|BIOSTAR|MAXSUN|COLORFUL|JGINYUE)\b/.test(key)&&!key.includes(norm(entry.brand)))return null;
    }
    if(slot==="CPU"&&entry.platform==="AM4"&&/\b(?:AF|PRO|X3D)\b/.test(key.replace(norm(entry.model)," ")))return null;
    return entry;
  };
  const cpuSocket=detectCpuSocket,boardSocket=detectMoboSocket,graphics=cpuLikelyHasIGPU;
  detectCpuSocket=function(label){
    const x=exact("CPU",label),s=norm(label);
    if(x?.platform==="AM4"||x?.platform==="AM5")return x.platform;
    if(/\b(?:ATHLON (?:PRO )?(?:200GE|220GE|240GE|300GE|320GE|3000G|3150GE)|ATHLON X4 (?:940|950|970)|A(?:6 9(?:400|500E?|550)|8 9600|10 9700E?|12 9800E?))\b/.test(s))return "AM4";
    return cpuSocket(s.replace(/\bRYZEN ([3579]) PRO /,"RYZEN $1 "));
  };
  detectMoboSocket=function(label){
    const x=exact("MOBO",label),s=norm(label);
    if(x?.socket==="AM4"||x?.socket==="AM5")return x.socket;
    if(/\b(?:A520|X300|A300)|\bCROSSHAIR (?:VI|VII|VIII)\b/.test(s))return "AM4";
    return boardSocket(s);
  };
  cpuLikelyHasIGPU=function(label){
    const s=norm(label),x=exact("CPU",label);
    if(x?.platform==="AM4"&&x.genesis?.graphics)return true;
    if(/\bRYZEN\b/.test(s)&&/\b\d{4}G(?:E|T)?\b/.test(s))return true;
    if(/\bATHLON X4 (940|950|970)\b/.test(s))return false;
    if(detectCpuSocket(s)==="AM4"&&/\b(?:ATHLON|A6 |A8 |A10 |A12 )/.test(s))return true;
    return graphics(s);
  };
  const score=catalogPerformance,tier=catalogTier,boardTier=motherboardGearTier;
  catalogPerformance=function(k,x){return x?.genesisOnly?null:score.apply(this,arguments)};
  catalogTier=function(k,x){return x?.genesisOnly?null:tier.apply(this,arguments)};
  motherboardGearTier=function(x){return x?.genesisOnly?null:boardTier.apply(this,arguments)};

  const identity=(slot,r)=>r?.catalogEntry||r?.pn?.data||exact(slot,r?.label);
  function bios(cpu,board,installed){
    const miss=detail=>({status:"UNVERIFIED",detail});
    if(!evidence)return miss("AM4 evidence is unavailable. Check the manufacturer support list.");
    const entries=board&&cpu&&evidence.matrix[name(board)]?.[cpu.model];
    if(!entries?.length)return miss("No verified minimum BIOS for this processor and board. Check the exact PCB revision and CPU support list.");
    const [min,ref,end]=entries[0],url=evidence.links[ref],actual=String(installed||"").trim().toUpperCase();
    const out={min,url,end,actual};
    if(entries.length>1)return {...out,status:"UNVERIFIED",detail:"Minimum varies by processor revision ("+entries.map(e=>e[0]).join(" / ")+"). Confirm the part number with the manufacturer."};
    const hint="Vendor CPU list · "+(min==="All"?"all listed BIOS versions":"minimum "+min)+(end?" · support removed at "+end:"");
    if(!actual||min==="All")return {...out,status:min==="All"?"INFO":"UNVERIFIED",detail:hint+(actual||min==="All"?"":" · installed version unknown.")};
    const read=v=>board.brand==="ASUS"&&/^\d{4}$/.test(v)?+v:board.brand==="ASRock"&&/^P?\d{1,2}\.\d{2}$/.test(v)?Number(v.replace(/^P/,"")):null;
    const a=read(actual),b=read(min),z=end?read(end):null;
    if(a==null||b==null||(end&&z==null))return {...out,status:"UNVERIFIED",detail:hint+" · verify version format manually."};
    const blocked=a<b||(z!=null&&a>=z);
    return {...out,status:blocked?"FAIL":"PASS",detail:hint+" · entered "+actual+(blocked?" is outside the listed range.":" meets the listed minimum. Verify board revision before assembly.")};
  }
  const key=(r,k)=>r?.slots?.[k]?.inventoryItemId||r?.slots?.[k]?.label||"";
  function evaluateRig(r,cpu,board){
    const x=exact("CPU",cpu?.label),y=exact("MOBO",board?.label);
    const stamp=JSON.stringify([key(r,"MOBO"),board?.label]);
    // A fuzzy search result is not strong enough evidence for firmware approval.
    if(!x||!y)
      return {stamp,status:"UNVERIFIED",detail:"Select exact CPU and board models to check minimum BIOS."};
    return {...bios(x,y,r.genesisBios?.stamp===stamp?r.genesisBios.version:""),stamp};
  }
  globalThis.PN_GENESIS=Object.freeze({install,name,norm,exact,identity,bios,evaluateRig,get data(){return evidence}});
})();

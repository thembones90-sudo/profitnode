"use strict";
/* Independent held-out labels only. Never treats approval fixtures as truth. */
const fs=require("fs"),path=require("path"),E=require("./radar_engine_v1.js");
const J=f=>JSON.parse(fs.readFileSync(path.join(__dirname,f),"utf8"));
const hw=J("profitnode_hardware_ratings_v1.json"),gpu=J("profitnode_gpu_master_registry_v4.json");
const tiers=["POOR","COMMON","UNCOMMON","RARE","EPIC","LEGENDARY","ARTIFACT"],tn=(s,m)=>tiers[m.findIndex(x=>s<=x)];
const catalog={cpus:hw.cpus.map(c=>({...c,pn_tier:tn(c.overall,[29,44,59,74,87,96,100])})),gpus:gpu.entries.map(g=>({...g,overall:g.score,pn_score:g.score,pn_tier:tn(g.score,[5,10,24,44,69,94,100])})),boards:J("profitnode_motherboard_catalog_v1.json").boards,storage:J("profitnode_storage_catalog_v1.json").entries.concat(J("profitnode_nvme_registry_v1.json").models)};
const labels=["GOD","S","A","B","JUNK","UNRATED","EXCLUDED"],opts={catalog,gpuRules:J("profitnode_gpu_aliases_v4.json"),deepGate:true};
function evaluate(data){
 const rows=Array.isArray(data)?data:(data.rows||data.ads||[]),held=rows.filter(x=>x&&x.split==="heldout"),seen=new Set(),training=new Set(rows.filter(x=>x&&x.split!=="heldout"&&x.id!=null).map(x=>String(x.id)));
 if(!held.length)throw Error("No explicitly held-out rows");
 const confusion={},byStratum={},errors=[];let scored=0,correct=0;
 for(const row of held){
  const id=String(row.id||""),expected=row.label;
  if(!id||seen.has(id)||training.has(id)||!labels.includes(expected)||!row.ad||typeof row.ad!=="object"||String(row.ad.id)!==id)throw Error("Invalid, duplicate or leaking held-out row: "+id);
  seen.add(id);const out=E.analyze([row.ad],{...opts,now:row.now||data.now,deepScans:row.deepScan?{[id]:row.deepScan}:undefined});
  const got=out.results[0]||out.excluded[0],actual=out.excluded.length?"EXCLUDED":got?.grade;
  if(!labels.includes(actual))throw Error("Unscorable row: "+id);
  scored++;correct+=Number(actual===expected);const k=expected+"->"+actual;confusion[k]=(confusion[k]||0)+1;
  const st=row.stratum||"unspecified",s=byStratum[st]||={n:0,correct:0};s.n++;s.correct+=Number(actual===expected);
  if(actual!==expected)errors.push({id,expected,actual});
 }
 const metrics={};for(const c of labels){const tp=confusion[c+"->"+c]||0,pred=labels.reduce((n,x)=>n+(confusion[x+"->"+c]||0),0),actual=labels.reduce((n,x)=>n+(confusion[c+"->"+x]||0),0);metrics[c]={tp,predicted:pred,actual,precision:pred?tp/pred:null,recall:actual?tp/actual:null};}
 return {heldout:true,rows:scored,accuracy:correct/scored,confusion,metrics,byStratum,errors};
}
if(require.main===module){if(!process.argv[2])throw Error("Supply a labelled held-out JSON file");console.log(JSON.stringify(evaluate(JSON.parse(fs.readFileSync(process.argv[2],"utf8"))),null,2));}module.exports={evaluate};

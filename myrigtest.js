"use strict";
const vm=require("node:vm"),env=require("./pn_test_env.js");
const sandbox=env.createSandbox();env.loadAll(sandbox,__dirname);env.fireDOMContentLoaded(sandbox);
const results=vm.runInContext(`(()=>{
  const out=[],check=(n,ok)=>out.push([n,!!ok]);
  MyRig.ensure();const stamp=Store.load().myRig.updatedAt;const realApply=MyRig.applyCanonical;MyRig.applyCanonical=function(e){realApply.apply(this,arguments);const s=e.slots;e.slots={};Object.keys(s).reverse().forEach(k=>{e.slots[k]=s[k]});return true};
  let writes=0;const orig=Store.persist;Store.persist=function(){writes++;return orig.apply(this,arguments)};
  MyRig.ensure();MyRig.ensure();ROUTES.find(r=>r.key==="myrig").render();ROUTES.find(r=>r.key==="myrig").render();
  Store.persist=orig;MyRig.applyCanonical=realApply;
  check("opening MY RIG repeatedly writes nothing when canonical sync only reorders fields (no save loop)",writes===0&&Store.load().myRig.updatedAt===stamp);
  return out;
})()`,sandbox);
let f=0;for(const [n,ok] of results){console.log((ok?"PASS":"FAIL")+" "+n);if(!ok)f++}console.log(f?f+" FAILED":"MY RIG: "+results.length+" checks passed");if(f)process.exitCode=1;

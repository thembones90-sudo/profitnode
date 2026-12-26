"use strict";
const fs=require("fs"),cp=require("child_process"),path=require("path");
const tracked=cp.execFileSync("git",["ls-files","*.js"],{encoding:"utf8"}).trim().split(/\r?\n/).filter(Boolean);
const manifest=fs.readFileSync("pn_scripts.js","utf8"),index=fs.readFileSync("index.html","utf8");
const config=JSON.parse(fs.readFileSync("runtime_manifest_exclusions.json","utf8"));
const excluded=new Set(Object.keys(config.excluded||{}));
const dev=new Set(["rigbudgettest.js","rigbudgetbrowsertest.js","operationtest.js","operationbrowsertest.js","bundleprotocoltest.js","app.js","pn_scripts.js","auditintegritytest.js","browsertest.js","costintegritytest.js","hardwaretest.js","mail_fixtures.js","mailparsertest.js","mailworkflowtest.js","pn_test_env.js","rendertest.js","smoketest.js","rigassemblycompacttest.js","rigassemblycompactbrowsertest.js","budgetcommandtest.js","bloodworkssoldtest.js","rigallocationtest.js","postagetest.js","queststest.js","goodwilltest.js","goodwillbrowsertest.js","radartest.js","radaroutcomestest.js","radarhwdnatest.js","radarreliabilitytest.js","radarrealtest.js","radar_market_audit_test.js","radar_offline_eval.js","radar_fixtures.js","real_kp_fixture.js","cloudsyncregressiontest.js","syncreviewtest.js","ledgermergetest.js","buildsworkspacetest.js","myrigtest.js","cloudsingleauthoritytest.js","manifestintegritytest.js","goodwillcandidatestest.js","goodwillcandidatesbrowsertest.js","catalogreconciletest.js"]);
const loaded=new Set();
for(const src of [manifest,index]) for(const m of src.matchAll(/["']([^"'?]+\.js)(?:\?[^"']*)?["']/g)) loaded.add(path.basename(m[1]));
const candidates=tracked.filter(f=>!f.includes("/")&&!dev.has(f));
const missing=candidates.filter(f=>!loaded.has(f)&&!excluded.has(f));
const staleExcluded=[...excluded].filter(f=>!tracked.includes(f));
const loadedExcluded=[...excluded].filter(f=>loaded.has(f));
/* Subresource integrity: every local vendor script's hash in index.html must match the file, or browsers block it
   (a wrong supabase hash silently switches cloud sync off in production). */
const crypto=require("crypto");
for(const m of index.matchAll(/<script[^>]*src="(vendor\/[^"?]+)"[^>]*integrity="sha256-([^"]+)"/g)){
  const file=path.join(__dirname,m[1]);
  const got=fs.existsSync(file)?crypto.createHash("sha256").update(fs.readFileSync(file)).digest("base64"):"(missing file)";
  if(got!==m[2]){console.error("MANIFEST INTEGRITY FAILED");console.error("Integrity hash for "+m[1]+" is sha256-"+m[2]+" but the file is sha256-"+got+". Browsers will block it.");process.exit(1)}
}
if(missing.length||staleExcluded.length||loadedExcluded.length){
  console.error("MANIFEST INTEGRITY FAILED");
  if(missing.length) console.error("Unclassified runtime JS:",missing.join(", "));
  if(staleExcluded.length) console.error("Stale exclusions:",staleExcluded.join(", "));
  if(loadedExcluded.length) console.error("Excluded files are loaded:",loadedExcluded.join(", "));
  process.exit(1);
}
console.log("PASS - runtime JS manifest is complete or explicitly classified ("+candidates.length+" candidates, "+excluded.size+" exclusions)");

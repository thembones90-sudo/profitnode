"use strict";
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const path = require("path");

const source = fs.readFileSync(path.join(__dirname, "cloud_sync_extension.js"), "utf8");
const document = {
  readyState: "loading",
  createElement(){ return {textContent:""}; },
  head: {appendChild(){}},
  addEventListener(){}
};
const sandbox = {window:{}, document, console, localStorage:{}, setTimeout, clearTimeout, addEventListener(){}};
vm.runInNewContext(source, sandbox, {filename:"cloud_sync_extension.js"});
const {authorityDecision, fingerprint} = sandbox.window.__PN_CLOUD_SYNC_TEST__;

const remote = {revision:42, ledger:{
  projects:[{id:"rig",name:"GHOUL",status:"OPEN"}],
  inventory:[{id:"ram",status:"AVAILABLE"}],
  sales:[], timeline:[], treasury:{balances:[{currency:"RSD",amount:1000}]}
}};
const queue = {baseRevision:42,ledger:{
  projects:[{id:"rig",name:"GHOUL",status:"BUILT"}],
  inventory:[{id:"ram",status:"AVAILABLE"}],
  sales:[], timeline:[], treasury:{balances:[{currency:"RSD",amount:1000}]}
}};
const changedLocal = JSON.parse(JSON.stringify(queue.ledger));
changedLocal.treasury.balances[0].amount = 1250;

assert.strictEqual(authorityDecision(changedLocal,null,remote,queue),"CONFLICT",
  "newer browser edits must not be replaced by an older queued snapshot");
assert.strictEqual(authorityDecision(queue.ledger,null,remote,queue),"RESUME_QUEUE",
  "matching local queue can still resume its unchanged cloud revision");
assert.strictEqual(authorityDecision(remote.ledger,{fingerprint:fingerprint(remote.ledger),revision:42},remote,null),"CURRENT");
assert.strictEqual(authorityDecision(null,null,remote,null),"APPLY_REMOTE");
assert.match(source, /archiveThenApply/);
assert.match(source, /function enterLocalWorkspace\(\)/);
assert.match(source, /if\(!user\|\|checking\|\|localWorkspace\)return/);
assert.match(source, /hydrated&&!localWorkspace&&phase!=="CONFLICT"/);
assert.match(source, /RESOLVE SYNC/);

const escapeFunction=source.slice(source.indexOf("function enterLocalWorkspace()"),source.indexOf("function conflictGate(remote)"));
assert.doesNotMatch(escapeFunction,/casWrite\(|seedCloud\(|applyRemote\(|localStorage\.removeItem\(/,
  "opening local workspace must never replace or write a ledger");

// Lost-quest regression (2026-12-06): an edit that never reached the upload queue
// must be uploaded, not discarded, when the cloud has not moved since this device synced.
const editedLocal = JSON.parse(JSON.stringify(remote.ledger));
editedLocal.projects[0].status = "BUILT";
assert.strictEqual(authorityDecision(editedLocal,{fingerprint:fingerprint(remote.ledger),revision:42},remote,null),"PROMOTE_LOCAL_EDITS",
  "unqueued local edits on top of the unchanged cloud revision are promoted");
assert.strictEqual(authorityDecision(editedLocal,{fingerprint:fingerprint(remote.ledger),revision:41},remote,null),"CONFLICT",
  "if another device moved the cloud, unqueued local edits still go to review");
assert.strictEqual(authorityDecision(editedLocal,{fingerprint:"other",revision:42},remote,null),"CONFLICT",
  "promotion requires proof the local copy descends from this exact cloud copy");
assert.match(source, /function writeQueue\(entry\)/);
assert.match(source, /pruneArchivedBackups\(0\)/);
assert.match(source, /addEventListener\("pagehide",flushNow\)/);
{
  // Full browser storage: old archived backups are dropped to make room, and the save is never lost.
  const store={}; let cap=3;
  const ls={get length(){return Object.keys(store).length},key:i=>Object.keys(store)[i]??null,getItem:k=>k in store?store[k]:null,
    removeItem:k=>{delete store[k]},setItem:(k,v)=>{if(!(k in store)&&Object.keys(store).length>=cap){const e=new Error("quota");e.name="QuotaExceededError";throw e}store[k]=String(v)}};
  const sb={window:{},document,console,localStorage:ls,setTimeout,clearTimeout,addEventListener(){}};
  vm.runInNewContext(source,sb,{filename:"cloud_sync_extension.js"});
  const api=sb.window.__PN_CLOUD_SYNC_TEST__;
  store.profitnode_ledger_v1="{}";
  store["profitnode_cloud_backup_divergence-divergent_cache_2026-12-05T10-00-00-000Z"]="{}";
  store["profitnode_cloud_backup_divergence-divergent_cache_2026-12-06T10-00-00-000Z"]="{}";
  assert.strictEqual(api.writeQueue({baseRevision:7,ledger:{quests:[1]}}),true,"queue write frees archived backups when storage is full");
  assert.strictEqual(api.pendingQueue().baseRevision,7);
  const realSet=ls.setItem; ls.setItem=(k,v)=>{if(k==="profitnode_cloud_queue_v1"){const e=new Error("quota");e.name="QuotaExceededError";throw e}return realSet(k,v)};
  const held=api.writeQueue({baseRevision:8,ledger:{quests:[1,2]}});
  assert.strictEqual(held,false,"full storage is reported");
  assert.strictEqual(api.pendingQueue().baseRevision,8,"newest save is held in memory, never the stale stored one");
  ls.setItem=realSet;
  api.clearQueue(); assert.strictEqual(api.pendingQueue(),null);
}
{
  // Monthly rollover regression: a cache that differs only by load-time derivation is CURRENT.
  const sb={window:{},document,console,localStorage:{},setTimeout,clearTimeout,addEventListener(){},
    migrateLedger:l=>{const o=JSON.parse(JSON.stringify(l));(o.treasury.obligations||[]).forEach(x=>{if(x.paidCycle!=="2026-12")x.status="PENDING"});return {ledger:o}}};
  vm.runInNewContext(source,sb,{filename:"cloud_sync_extension.js"});
  const api=sb.window.__PN_CLOUD_SYNC_TEST__;
  const cloud={revision:9,ledger:{projects:[{id:"p"}],inventory:[],sales:[],timeline:[],treasury:{obligations:[{id:"rent",status:"PAID",paidCycle:"2026-11"}]}}};
  const cached=sb.migrateLedger(cloud.ledger).ledger;
  assert.strictEqual(api.authorityDecision(cached,{fingerprint:"old",revision:3},cloud,null),"CURRENT","load-time rollover is not a divergence");
}
console.log("CLOUD SYNC REGRESSION: 17 checks passed");

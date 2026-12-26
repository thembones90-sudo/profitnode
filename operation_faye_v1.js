"use strict";
/* Adds OPERATION FAYE to the owner's ledger by itself, once (owner's order, 2026-12-26).
   Runs only when the signed-in cloud ledger is synced with nothing waiting to upload, and only on an established
   ledger. A copy goes to the private recovery store first (reason PRE_*, kept forever); without it nothing is
   written. Record ids are fixed, so a second device or a repeat adds nothing. The part never touches War Chest or
   RIG BUDGET here: the owner can change "Paid from" on the part. When it is unclear which Vault part is meant, or
   the copy keeps failing, the normal preview on ROAD TO is shown instead of guessing. No personal names here. */
(function installOperationFayeV1(){
  if (typeof Store === "undefined" || !globalThis.PN_OPERATION || globalThis.PN_OPERATION_FAYE) return;
  const FILE = {
    format:"profitnode-operation", version:1, id:"faye", name:"OPERATION FAYE", subtitle:"ORACLE II",
    quests:[
      {name:"New Blood", category:"CPU", objective:"Processor upgrade", current:"AMD Ryzen 5 3600X", target:"AMD Ryzen 5 5500",
        acquired:{match:"5500", manufacturer:"AMD", model:"Ryzen 5 5500", price:7000, currency:"RSD", postage:null, arrived:true},
        retired:{manufacturer:"AMD", model:"Ryzen 5 3600X", to:"BLOODWORKS"}},
      {name:"Horizon", category:"OTHER", icon:"MONITOR", peripheralType:"MONITOR", objective:"New monitor",
        specs:[{label:"Size", value:"27 inches"}, {label:"Resolution", value:""}], stage:"HUNTING"},
      {name:"Evolution", category:"GPU", objective:"Graphics card upgrade", current:"Sapphire RX 580 4GB", stage:"PLANNED",
        retired:{manufacturer:"Sapphire", model:"Radeon RX 580 4GB", to:"GOODWILL"}}
    ]
  };
  const GONE = ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"];
  let busy = false, failures = 0, finished = false;

  const missing = () => PN_OPERATION.plan(FILE).fresh || [];
  const established = () => !!(globalThis.PN_RIG_FUND && PN_RIG_FUND.isOpen()) || Store.all("inventory").length >= 10;
  const ready = c => !!(c && c.user && c.client && c.phase === "SYNCED" && !c.pending() && !Store._writeLocked);
  const typing = () => { const e = document.activeElement; return !!e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName || ""); };

  async function snapshot(c, ledger, print){
    const res = await c.client.from("profitnode_recovery").insert({
      owner_id:c.user.id, snapshot_key:print + ":pre-operation-faye", ledger, base_revision:Number(c.revision) || 0, cloud_revision:Number(c.revision) || 0,
      source_device:String((typeof navigator !== "undefined" && navigator.userAgent) || "browser").slice(0, 500), reason:"PRE_OPERATION_FAYE", captured_at:new Date().toISOString()
    });
    if (res.error && String(res.error.code) !== "23505") throw res.error;
  }

  /* Returns "done", "wait" (try again later) or "ask" (the preview is on ROAD TO). */
  async function run(c){
    if (busy || !ready(c)) return "wait";
    if (!missing().length) return "done";
    if (!established() || typing()) return "wait";
    busy = true;
    try {
      const ledger = JSON.parse(JSON.stringify(Store.load())), print = c.fingerprint(ledger);
      await snapshot(c, ledger, print);
      if (!ready(c) || c.fingerprint(Store.load()) !== print) return "wait";
      const picks = {};
      for (const q of missing()){
        if (!q.found) continue;
        const free = q.found.free;
        if (free.length > 1 || (!free.length && q.found.busy.some(i => !GONE.includes(i.status) && i.id !== q.id + "-part"))){ PN_OPERATION.offer(FILE, ""); return "ask"; }
        picks[q.id] = {itemId:free.length ? free[0].id : null, payer:"OUTSIDE"};
      }
      const res = PN_OPERATION.load(FILE, picks);
      if (!res.ok){ PN_OPERATION.offer(FILE, res.error); return "ask"; }
      if (typeof render === "function") render();
      return "done";
    } catch (error) {
      console.warn("PROFITNODE: OPERATION FAYE was not added; no safety copy could be saved", error);
      if (++failures < 3) return "wait";
      PN_OPERATION.offer(FILE, "The automatic safety copy failed. This button downloads one instead.");
      return "ask";
    } finally { busy = false; }
  }

  if (typeof setInterval === "function"){
    const timer = setInterval(async () => {
      if (finished) return;
      if (await run(globalThis.PN_CLOUD) !== "wait"){ finished = true; clearInterval(timer); }
    }, 1500);
    if (timer && typeof timer.unref === "function") timer.unref();
  }
  globalThis.PN_OPERATION_FAYE = Object.freeze({run, FILE});
})();

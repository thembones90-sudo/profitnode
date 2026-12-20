# PROFITNODE — Handoff to Claude Code (PowerShell on SKYNET)

Written 2026-12-07 by Claude (claude.ai session) for the next session in Claude Code on Windows PowerShell.
Read this file, then `AGENTS.md` (the architecture and data-model guide), before changing anything.

---

## 1. Who you are working with and the hard rules

The owner is the product owner and creative director of PROFITNODE (the "Shadezy Repair Shop" PC-flipping ledger).
They are direct and they test everything visually. They praise work that holds up and reject anything that looks cheap.

**Non-negotiable rules:**

1. **Never write anything to C:.** That includes agent files, temp files, browser profiles, test output, caches and clones. Use the A: drive (for example `A:\PROFITNODE`, `A:\AI-CACHE\...`). Reading installed programs on C: is fine.
2. **Work in the background.** Do not take over the desktop, mouse or screen.
3. **Push to GitHub as soon as a change is tested.** Don't ask "should I push?". Never force-push. Always `git fetch` and `git pull --rebase` first, because SKYNET (ChatGPT) and Codex also commit to `main`.
4. **Bump the `?v=` suffix in `pn_scripts.js`** for every runtime script you edit, or browsers keep serving the old file.
5. **Money:** rig amounts are stored in canonical **RSD**; EUR is display and entry only. Use `PN_FX.EUR_RSD` (117.5) for every conversion. **Never make an owner-entered amount read-only.**
6. **Rig Assembly (Bloodworks) rules apply to every rig**, never to one named build.
7. **Quest changes must never touch finance, inventory or other ledger collections.**
8. **Data safety first.** The live ledger is the owner's real business data, synced to Supabase. Never run destructive operations on it. Never "test" by creating junk records in the live ledger without cleaning them up.
9. **Design taste:** restrained and premium, never "RGB gaming peripheral" (no gimmicky glowing bars or diamond shapes). The established look is dark (`#100c16` / `#181320` cards), IBM Plex Sans/Mono, Oswald for big names, and tier colours from `--pn-t-<tier>` CSS variables. WoW-style tier and loot colours are welcome where they carry meaning: quests, rarity, daily quests in blue. Sentence-case UI text.
10. **One screen:** the owner hates scrolling on overview pages (MY RIG must fit on one screen at 2576×1290 and at about 1920×960).

---

## 2. Repo, deploy, environment

| What | Where |
|---|---|
| GitHub | `https://github.com/thembones90-sudo/profitnode`, branch `main` |
| Live site | `https://profitnode.vercel.app` (Vercel, git-linked; every push to `main` deploys in about 1 minute) |
| Local clone | Look for an existing clone on A: first (e.g. `A:\PROFITNODE` or `A:\profitnode`). If none exists: `git clone https://github.com/thembones90-sudo/profitnode A:\PROFITNODE` |
| Browser the owner uses | **Brave** (Chromium). Claude in Chrome does not connect to it. |
| Cloud data | Supabase. Table `profitnode_ledger`, row `id='primary'` = the authoritative ledger. Rows `radar` and `synclog-<device>` belong to other features: never touch them. Table `profitnode_recovery` = archived pre-merge/divergent copies. |

**PowerShell notes:**
- Run tests with Node: `node smoketest.js`. PowerShell 7 supports `&&`; in Windows PowerShell 5 use `;` and check `$LASTEXITCODE`.
- `browsertest.js` and `rigassemblycompactbrowsertest.js` launch a local Chrome/Edge (Edge is fine on Windows) against a local static server. Make sure any browser profile or temp dir it creates lands on A: (set `$env:TEMP` / `$env:TMP` to an A: folder for the session if needed).

**Run everything (PowerShell):**
```powershell
Set-Location A:\PROFITNODE
$env:TEMP = "A:\AI-CACHE\tmp"; $env:TMP = $env:TEMP; New-Item -ItemType Directory -Force $env:TEMP | Out-Null
$tests = "smoketest","rendertest","hardwaretest","mailparsertest","costintegritytest","mailworkflowtest","manifestintegritytest",
         "cloudsyncregressiontest","cloudsingleauthoritytest","ledgermergetest","syncreviewtest","queststest",
         "buildsworkspacetest","myrigtest","radartest","radarreliabilitytest","auditcorrectnesstest","auditintegritytest","browsertest","rigassemblycompactbrowsertest"
foreach ($t in $tests) { node "$t.js" *> "$env:TEMP\t_$t.log"; "{0,-32} exit {1}" -f $t, $LASTEXITCODE }
```
At handoff every suite passed (smoke 473, render 74, hardware 371, browser 118, quests 85, cloud E2E, merge 12, etc.).

**New test files must be added to `manifestintegritytest.js`** (line 7, the dev-file list) or that test fails.

---

## 3. Architecture in one minute (details in AGENTS.md)

- Vanilla JS, no build step. `index.html` → `pn_scripts.js` (the **canonical, ordered script manifest** with `?v=` suffixes) → `app.js` (a loader using `document.write`) → `app_core.js` + about 100 extension modules.
- Pages are `ROUTES` entries (`{key, render}`). Feature modules **wrap** `route.render` (take the previous HTML and transform it). Newer visual layers are added as later modules, so order in `pn_scripts.js` matters. `route_memory_v1.js` must stay **last**.
- `Store` = persistence (localStorage `profitnode_ledger_v1`), `Actions` = business logic, global `state`, `render()`.
- Tests run every manifest script in a Node `vm` sandbox (`pn_test_env.js`). The Node sandbox can't parse HTML through `<template>`, so modules that rewrite HTML fall back gracefully there; their real behaviour is covered by `browsertest.js`.

---

## 4. What was built in the last sessions (newest first)

### BUNDLE PROTOCOL v1
- Rig Assembly → Peripherals & extras. Existing stock can have unknown, free or historical cost. A new purchase explicitly debits Treasury. The hardware budget remains separate.
- Mark sold confirms unknown costs. The Ledger records one sale with an immutable receipt. Correct historical costs with a reason on the sale. Reverse the sale before changing a cash purchase.
- Run `node bundleprotocoltest.js` and `node rigassemblycompactbrowsertest.js` with synthetic data. The older allocation assertion failed on both 146234d and the original feature branch. The current main baseline includes the allocation changes.

### MY RIG (personal PC page: LEVIATHAN)
- `my_rig_v2.js`: full revamp layered over the old `my_rig_extension.js` / `my_rig_cleanup_v1.js` / `my_rig_workspace_v1.js` output.
  - Tier-lit hero, Rig power ring (average core tier), 11 part tiles (Core 8, Setup 3) with tier pills and performance bars, storage shown as "4 drives · ~2.5TB" with health squares.
  - The four folds (Compatibility, Future upgrades, Upgrade history, Health notes) sit in one row.
  - Compact, viewport-scaled layout: **fits one screen**.
- `my_rig_console_v1.js`: the hero's right side is a tabbed console.
  - **Overview:** radar and a bottleneck verdict (CPU vs GPU catalog score).
  - **Performance:** FPS estimate bands at the monitor's resolution and refresh rate, labelled as estimates; rank among ledger builds; ratio against an RTX 3060 12GB + Ryzen 5 5600 reference.
  - **Value:** worth today from RADAR prices; what was paid from `slots[k].purchasePrice`; power vs PSU.
  - **Health:** drive health warnings below 80%, plus the last health log entries.
  - **Future upgrades** leads with the Bloodworks upgrade engine's picks (best rig performance per euro), with **Hunt on RADAR** (`PN_RADAR_UI.addHuntFor`) and **Make it a quest** (`RoadTo.create`, target in RSD, `targetSlot`).
  - My Rig slots are fed to the engines as a temporary PLANNED "probe rig" that is never stored.
  - Hunt/quest buttons were **not** pressed on live data (left for the owner).
- **Save-loop bug fixed (important lesson):** `MyRig.ensure()` reported a change on every render because objects came back with **different key order**, then stamped `updatedAt` and saved. Each cloud save re-renders, so the page uploaded about once a second; cloud revisions went from about 3,700 to about 5,300. Fix: order-insensitive comparison (`myrigtest.js`).
  - **Rule:** render paths must never write unless the content truly changed. Test with a `Store.persist` counter.

### Sync safety net
In `cloud_sync_extension.js`: more than 20 saves in a minute slows uploads to one every 15 s and logs "throttled".

### BUILDS page
`builds_workspace_v1.js`:
- summary tiles, search, status chips;
- cards grouped In progress / Closed, tier-coloured, with score ring, lifecycle steps and part completion;
- `data-open-entity="project"` kept.

### ARCHIVE page fix
In `app_core.js`, the History route's inline `max-width:720px` on `.content` collided with the wide-screen centring padding (`padding: … max(20px, 50% - 720px)`), leaving 0 px for the timeline on wide monitors. The width cap now sits on an inner `.tl-wrap`.
- **Rule:** never put `max-width` on `.content` itself.

### QUESTS (`quests_v1.js`)
- WoW-style quest log: marks, difficulty colours, objectives with counts, rewards, abandon, track, and a COMMAND tracker.
- Restyled objective checkbox: bevelled tile with an SVG tick.
- **Daily quests are their own type** (`category:"DAILY"` + `daily:true`), shown in their own blue-glowing section above Main:
  - at midnight, objectives reset and done dailies reopen (`rollDaily`);
  - streaks and best streaks, with "Undo today" restoring the previous streak;
  - a "Dailies today" stat and a COMMAND chip.
- The owner's dailies: "Practice guitar for 20 minutes", "50 pushups" (5 × "Set n · 10 pushups").
- **Completed tracker** below the log: by day, completed quests (`completedAt`), daily completions (`dailyHistory`) and ticked objectives (`subObjectives[].doneAt`, written on tick from 2026-12-07 on; older ticks have no time).

### Cloud sync overhaul
Files: `cloud_sync_extension.js`, `ledger_merge_v1.js`, `sync_review_v1.js`.
- **Root incident:** Brave's localStorage (about 5 MB) was full of ledger-sized backup copies, so the upload queue couldn't be written. Edits stayed local, and every reload archived them as `DIVERGENT_CACHE` and loaded the cloud copy. Quests "disappeared".
- **Now:**
  - the queue falls back to memory if storage is full;
  - browser backups and the merge base live in **IndexedDB** (`profitnode_sync` / `kv`);
  - unqueued local edits on an unchanged cloud revision are promoted;
  - load-time derived fields (monthly obligation rollover in `migrateLedger`) are not divergence;
  - **three-way, record-level merge** against the last synced base (same-field conflicts keep the cloud value and go to review);
  - flush on pagehide/hidden plus a leave-page warning;
  - honest badge: `SAVING…` / `SAVED · CLOUD rN` / `NOT UPLOADED · RETRY` / `MERGED`;
  - **REVIEW (n)** panel for set-aside edits (Restore / Dismiss);
  - per-device sync log (cloud row `synclog-<device>`);
  - 60-day retention for automatic snapshots;
  - storage readout on the Backup page.

### Earlier in the same stretch
- Component ratings for every part (`component_rating_v1.js`, `docs/COMPONENT_RATINGS.md`).
- Rig backdrop (rarity wash + circuit texture).
- Mail restyle (`mail_workspace_v1.js`).
- Partial jobs / client-owned parts (`rig_job_scope_v1.js`, e.g. the JUSUF rig).
- Route memory: refresh returns to the same page or rig.

---

## 5. Open items and ideas (not started unless noted)

1. **REVIEW (6)** in the sync badge.
   - These are older set-aside edits from 2–3 Dec: two mail shipments, a VALKYRIE I mail record, postage on Ryzen 5 5600 / RX 5700 XT, and VALKYRIE I rig slots.
   - The owner should decide on each. The mail record's live copy may be more current; warn before restoring.
2. **MY RIG Value tab** needs data the owner hasn't entered: purchase prices per part, and the build date (Edit profile). Then paid totals and depreciation appear automatically.
3. **ARCHIVE page restyle** to match (offered, not requested yet).
4. **Quests productivity ideas** discussed but not built:
   - deadline pace tracker ("1 song every 2.6 days, 1 behind");
   - "Today's focus" (pick 1–3 objectives per day);
   - objective stages (Lyrics → Demo → Recorded → Mixed → Mastered for the album quest);
   - focus sessions with time logged;
   - "going cold" warning;
   - quest chains.
5. **Technical debt:** MY RIG is three render layers plus v2 plus the console. A future cleanup could make v2 render directly from data instead of transforming earlier HTML (keep every `data-myrig-*` hook and the browsertest checks).
6. MY RIG console estimates (FPS factors 1.45 / 2.4 / 3.3 × GPU score, CPU cap 2.6 × CPU score) are rough by design and labelled as estimates. Refine only with real benchmarks.

---

## 6. How to verify changes

- Unit/regression: the Node suites above.
- Real browser: `browsertest.js` (local Chrome/Edge, seeded data, 118 checks). Add a check for every visible feature you build. Existing examples: MY RIG v2 / console, QUESTS, BUILDS.
- Live: after pushing, wait for the deploy (poll `https://profitnode.vercel.app/pn_scripts.js` until your new `?v=` appears). The owner's real data is behind their Supabase login in Brave, so ask them to reload and look, or describe what they should see.
- When checking anything that renders on load, also check **it writes nothing**: wrap `Store.persist` with a counter, render twice, expect 0.

---

## 7. Commit style

Short imperative subject, body explaining the why for anything non-trivial. End commit messages with the attribution line your environment requires. Update `AGENTS.md` whenever you add a module or change a data rule. That file is the shared memory between Claude, Codex and SKYNET.

## Vendor integrity (incident 2026-12-12)
`index.html` loads `vendor/supabase-js-2.57.4.min.js` with a `sha256-` integrity hash. If the hash does not match the file in git, browsers block the library and **cloud sync silently stops in production**. Commit 678cbf0 set a wrong hash, which kept sync off for about two hours.
- Never hand-edit that hash. Compute it from the committed file: `git cat-file -p HEAD:vendor/supabase-js-2.57.4.min.js | openssl dgst -sha256 -binary | base64`.
- `.gitattributes` marks `vendor/**` as `-text`, so Windows line-ending conversion cannot change those files.
- `manifestintegritytest.js` now fails when a vendor hash does not match its file.

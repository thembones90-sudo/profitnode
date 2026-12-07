# PROFITNODE — Agent Guide

## What this is

Single-page browser app for a PC-flipping/inventory ledger ("Shadezy Repair Shop"). No backend, no build system, no npm — vanilla JS, local-first on `localStorage`.

## Architecture

- `index.html` — single HTML shell, loads `pn_scripts.js` then `app.js` via `<script>` tags
- `app.js` — **loader only**, uses `document.write()` to inject the scripts listed in `window.__PN_SCRIPTS` in order. The real entry point is `app_core.js`.
- `pn_scripts.js` — **canonical script manifest**: defines `window.__PN_SCRIPTS` (source order + `?v=` cache-busting suffixes). The browser loader (`app.js`) and the Node test harness both consume this single list — never maintain a second copy of the order.
- `app_core.js` — core data model, Store, Actions, rendering, and UI (~755 lines)
- `*_extension.js` files — feature modules loaded after core. Each appends to the global namespace. Load order matters.
- `profitnode_*_catalog_v1.json` — hardware catalogs fetched at runtime by `loadHardwareCatalog()`
- `assets/roulette/` — image assets for the Roulette feature, referenced by manifest JSONs
- `mail_fixtures.js` — **test-only** anonymized Serbian courier message samples; never loaded in production

## Tests (zero deps)

All tests use Node's `vm` module to run every file in `window.__PN_SCRIPTS` in a sandboxed context with browser shims. No `node_modules`, no test framework. The harness lives in `pn_test_env.js`.

```bash
node smoketest.js && node rendertest.js && node hardwaretest.js && node mailparsertest.js && node costintegritytest.js && node mailworkflowtest.js
node browsertest.js
```

Run all suites. They test the exact unminified code that deploys. `browsertest.js` additionally boots a real Chrome/Edge against a local static server and takes a minute; it can be skipped on machines without a browser.

## Editing rules

- **Edit `app.js`, `pn_scripts.js` or any extension, never `app.min.js` by hand.** There is no minification pipeline — the unminified source is the runtime, by design.
- **Load order is critical.** `pn_scripts.js` defines the canonical script injection order via `window.__PN_SCRIPTS`. Extensions must load after `app_core.js` and in the sequence listed.
- All modules write to globals (no ES modules, no bundler). When adding functions, follow the existing global pattern.
- The CSS lives inline in `index.html` (single dark theme, no light mode by design).

## Data model

- Primary key: `localStorage` key `profitnode_ledger_v1` (legacy fallback: `shadezy_ledger_v1`)
- Ledger shape: `{ meta, projects, inventory, deals, sales, timeline, plans, repairs, rigs, roadTo, myRig, mail, treasury }` (roadTo = ROAD TO savings quest goals; myRig = single personal-rig profile object, e.g. `{name, slots, history, health}`, or null; mail = MAIL shipment records, see `mail_extension.js`)
- The MY RIG tab (`my_rig_extension.js`, loads after `road_to_extension.js`) tracks the owner's personal PC separately from shop records. The page is a compact technical dossier: grouped component rows, canonical PROFITNODE tier badges per scored part (CPU/GPU/MOBO/RAM/storage via `catalogFind`/`catalogTier`/`rigHardwareProfile`), an overall rig-class chip, and a slim informational value strip (no profit/loss framing). Its Compatibility Summary reuses the RIG ASSEMBLY Build Check pipeline (`buildCheckModel`/`catalogFind`) but hides generic UNVERIFIED findings, showing only WARN/FAIL rows plus a verdict chip. ROAD TO goals can carry a `targetSlot`; at 100% the quest offers INSTALL INTO MY RIG (replaces the slot, logs an upgrade-history entry, closes the quest as PURCHASED, and the user chooses whether the replaced part moves to PARTS VAULT).
- Build Workspace extras on a project: `budget` (optional planned budget), `allocations` (`{SLOT:{amount,currency}}`, budget reserved for a slot whose part isn't chosen yet; counts only while that slot is empty; unpaired RAM uses per-stick keys `RAM:0`/`RAM:1` — `project_budget_extension.js`), `ramPaired` plus `slots.RAM.sticks` (RAM shown as STICK A/B; after each stick edit the canonical RAM slot is rebuilt so stats/rating/Build Check still read one slot — `ram_sticks_extension.js`).
- Build budgets (`build_budget_model.js`, global `PN_BUDGET`): rigs store `budget` in canonical RSD plus `budgetCurrency` (EUR/RSD, entry/display only) and `budgetMode` (`NEW_CASH` default | `TOTAL_COST`); projects store `budget` in `project.currency` plus `budgetMode` (missing = `TOTAL_COST`, keeps legacy numbers). `budgetRequired:true` marks records created under the mandatory-budget policy (UI new rig / duplicate, NEW PROJECT form, blueprint deploy). Enforcement lives only at UI entry points; `Actions.addProject`, `Store.insert` and programmatic `newRigDraft`+`saveRigDraft` stay legacy-compatible.
- Rig amounts (`budget`, slot cost, original price, expected sale price, and profit) are stored in canonical RSD. A rig's EUR/RSD label controls entry and display only; convert before writing a `sales` record, whose `currency` describes its actual amount. Sold project profit must read the frozen sale cost basis rather than current inventory prices.
- In RIG ASSEMBLY, a Vault (INVENTORY) part's Paid and Original are editable and write through to that inventory item (`rig_vault_price_edit_v1.js`): Paid sets `purchasePrice` so the full acquisition cost matches (repairs/postage/shipping kept), Original sets `estimatedMarketValue`. Never make owner-entered amounts read-only.
- RIG ASSEMBLY postage envelope = a per-build marker (`rig_postage_v1.js`): `rig.postagePaid[slotKey or category] = {amount}` (canonical RSD, default €5). The component-row and Budget allocation envelopes flip the same marker; it only takes its amount off that rig's budget (Build budget + Remaining budget). It never touches Parts Vault, a part's price, Paid or Left. Rules in Rig Assembly apply to every rig, never to one named build.
- Bloodworks insights (`bloodworks_insights_v1.js`): Next upgrade (CPU/GPU swaps ranked by rig performance per euro, priced from `PN_RADAR_ENGINE` price forge/seeds, Vault parts first, only swaps with no new Build Check FAIL; "Hunt on RADAR" calls `PN_RADAR_UI.addHuntFor`), Power estimate, Bench test (`rig.benchTest = {post|bios|mem|disk|ports:{ok,at}, stress:{minutes,cpuMax,gpuMax,at}}`, appended to Copy listing text), sale-price suggestion from sold rigs/projects of the same gear tier, and the header build clock. Display only, except `rig.benchTest`.
- Partial jobs (`rig_job_scope_v1.js`): `rig.jobScope = {locked:{SLOT:true}, ramOwned:n}`. The Source dropdown's "Client-owned" option locks a component (works on empty slots): it stays in Build Check and ratings as the client's reference part, but `rigSlotResolved` reports it at zero cost, so budget, Paid/Left, Budget allocation (rows and suggestions), postage and the configured count leave it out; its saved amounts come back when unlocked. `ramOwned` = how many of the RAM row's modules the client already has (Paid is the new modules only). Vault parts are never locked. Planned RAM is rated from its configuration even without a RAM-family catalog match.
- Component ratings: every populated Rig Assembly row shows one line from `rigComponentRatingHtml()` (app_core.js) — `Performance n/100` + tier, `Unrated`, or `Not in catalog` — in all eight categories. Category scores come from `catalogPerformance`/`catalogTier`; PSU, case and cooler scoring lives in `component_rating_v1.js` (method in `docs/COMPONENT_RATINGS.md`). Never hand-set a cooler/case score in a catalog; add the capabilities and let the method score it.
- `Store` object handles all persistence. `Actions` object handles business logic.
- QUESTS (`quests_v1.js`) is a private journal stored in the ledger's `quests` collection. MAIN and SIDE use identical operations; completing all sub-objectives never completes the parent quest. One active quest can carry `tracked:true` (Track / Stop tracking; completing clears it); it shows as a tracked banner on QUESTS and a read-only tracker on COMMAND. Drag reorder (`moveTo`) renumbers `position` within a category. The page is a quest log: hero (emblem, stats, tracked quest), an index on the left (quick add with Main/Side switch, Main and Side lists, archive) and the selected quest's detail on the right (progress, description, objectives); with no quests the detail shows starter quests. WoW-style: quest marks (yellow `!` new, grey `?` in progress, glowing `?` ready to turn in), title colour by the quest's chosen difficulty (`q.difficulty`: EASY green, STANDARD yellow = default, DEMANDING orange, BRUTAL red; set in quick add, New quest, Edit or the picker on the open quest), deadline urgency only colours the countdown, Description / Objectives / Rewards (`q.rewards`, a private note), countable objectives (`{target,count}`, done at target), Quest accepted / Quest complete banners, and Abandon quest (`status:"ABANDONED"`, `abandonedAt`, archived, Pick up again reopens). Daily quests are their own type (`category:"DAILY"` plus `daily:true`; older dailies stored as SIDE are moved over on render) with their own Daily quests section above Main, WoW-blue glowing marks and card edge; at local midnight (`rollDaily`, on render and a minute timer) objectives clear, counts reset and a done daily reopens; completing sets `streak` (+1 if done yesterday, else 1), `bestStreak`, `lastDoneDay`, `dailyHistory`; Undo today restores the previous streak; a missed day resets the streak; done dailies stay in the list as Done today, never archived; COMMAND shows a Daily quests chip. The Completed tracker (below the quest log) lists, by day, completed quests (`completedAt`), daily completions (`dailyHistory`) and ticked objectives (`subObjectives[].doneAt`, set on tick, removed on untick; daily objectives are excluded), with today / 7 / 30 day / all-time counts. No XP or levels. Deadlines show a countdown (display only). Quest changes touch only `quests`, never finance, inventory, ROAD TO, analytics, public CSV exports, or unrelated summaries. Full ledger backup and the private cloud sync include quests.
- Refresh returns to the same place (`route_memory_v1.js`, last script): the current page, and a saved rig open in Rig Assembly, are kept in the address bar (`#/quests`, `#/rigbuild/<rigId>`, replaceState) and sessionStorage, and restored on load (a rig reopens once the ledger or cloud copy has it). Display state only.
- Full JSON backup + CSV export/import is built into the app.
- Cloud sync (`cloud_sync_extension.js`): Supabase row `profitnode_ledger` id `primary` is the authoritative ledger (other ids in that table belong to other features: `radar`, `synclog-<device>`; never touch them). Every `Store.persist` stages an upload queue (`profitnode_cloud_queue_v1`, memory fallback if storage is full) and uploads after 450 ms, or immediately on pagehide/hidden. The last synced cloud copy is kept in IndexedDB (`profitnode_sync` / `kv` / `base`) and is the base for a three-way, record-by-record merge (`ledger_merge_v1.js`, `PN_LEDGER_MERGE.merge`) whenever this browser and the cloud both changed; same-field conflicts keep the cloud value, the pre-merge copy goes to `profitnode_recovery` (`*_MERGED`), and the badge says MERGED / CONFLICTS. Unqueued local edits on top of an unchanged cloud revision are promoted (`PROMOTE_LOCAL_EDITS`). Load-time derived fields (monthly obligation rollover via `migrateLedger`) are never a divergence. Browser backups live in IndexedDB (`backup:` keys, newest 20), never in localStorage. Badge states: SAVING… / SAVED · CLOUD rN / NOT UPLOADED · RETRY (unsent > 8 s) / MERGED; leaving the page with an unsent change warns.
- Sync review (`sync_review_v1.js`): the badge's REVIEW (n) opens set-aside edits from `profitnode_recovery`, shown per record only when newer than the live record (bulk-stamped and duplicate-name records skipped), with Restore (writes through `Store.persist`) / Dismiss (`meta.syncReviewDismissed`). Also the per-device sync log (last 50 events, local `pn_sync_log_v1` plus the cloud row `synclog-<device>`), daily retention of automatic divergence snapshots older than 60 days (`PRE_*` safety snapshots are kept), and the Backup page storage readout.

## Deploy

Vercel static hosting, Vercel team `team_p26UJZ9MgenN71TjBdHzUeMo`. Only git-linked deployments persist; API file-upload deploys get garbage-collected. See `docs/HANDOFF.md` for full deployment history and blockers.

## Gotchas

- `app.js` uses `document.write()` to inject all scripts — this is intentional and the only loading mechanism. It reads the manifest from `window.__PN_SCRIPTS` (set by `pn_scripts.js`).
- **Whenever you edit a runtime script, bump its `?v=` suffix in `pn_scripts.js`.** Browsers cache scripts by that suffix, so a stale version silently serves old behavior (this has bitten before).
- Hardware catalogs are fetched at runtime from sibling JSON files, not bundled. They must be served alongside the HTML/JS.
- Currencies are RSD and EUR. `fx_rate_v1.js` is the only production source for the fixed rate (117.5 RSD per EUR); load it before `app_core.js` and use `PN_FX.EUR_RSD` in every runtime conversion.
- The app uses `crypto.randomUUID()` — tests shim this.
- `_archive/` holds retired scripts (some were unsafe second money ledgers or one-off migrations). Never load or deploy them; `.vercelignore` excludes the folder.
- No TypeScript, no linting, no formatter config exists. Match existing code style (compact, semicolons, `"use strict"`, no comments in production code).

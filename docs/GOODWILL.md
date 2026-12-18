# GOODWILL

GOODWILL is the humanitarian department of BLOODWORKS. It assembles complete computers from donated and owned spare parts and gives them to children whose families cannot afford one. It is not a commercial operation: it has no prices, no profit, no budget and no money fields of any kind.

## Files

| File | Role |
|---|---|
| `goodwill_model_v1.js` | Pure model, global `PN_GOODWILL`. CRUD, allocation, shortages, compatibility, delivery snapshots, import, public summary. No DOM. |
| `goodwill_page_v1.js` | The `goodwill` route (sidebar after QUESTS, black heart icon `assets/nav/goodwill.svg`), five sections, backup/restore hooks. |
| `goodwilltest.js` | Node tests of the model and the page HTML (fictional data). |
| `goodwillbrowsertest.js` | Real headless Chrome/Edge test driven through the UI, desktop and phone (fictional data). |

## Data

The ledger has four collections, added by schema migration 7 (older ledgers get empty arrays; nothing else changes):

- `goodwillCampaigns`: `{id, name, startedAt, goalPrimary, goalStretch, status: ACTIVE|COMPLETED, links[{label,url}], notes, seedKey?}`
- `goodwillDonors`: `{id, name, anonymous, roles[DONOR|LOGISTICS|RECRUITER|REPAIR], notes, seedKey?}`. People are shared across campaigns; the hall of honour lists them per campaign.
- `goodwillDonations`: `{id, campaignId, donorId, helperIds[], category, manufacturer, model, specs, qty|null, qtyNote, ramSticks|null, ramStickGb, ramTotalGb, ramType, condition, conditionNote, status, receivedQty, test, repair, method, dispatchDate, collectionDate, receivedDate, notes, allocations[{id, rigId, slot, qty, at}], splitFrom?, seedKey?}`
- `goodwillRigs`: `{id, campaignId, name, number, status, igpu: AUTO|YES|NO, ramTargetGb, modes{SLOT: REQUIRED|OPTIONAL|OFF|AUTO}, assembly{key:{s,at}}, tests{key:{s,at}}, notes, privateNote, photos[{label,url,consent}], assembledAt, testedAt, deliveredAt, snapshot|null, seedKey?}`

All four sync with the private cloud ledger like every other collection (record-by-record three-way merge), appear in the sync review, and are part of the full JSON backup.

## Rules

- **Statuses.** POTENTIAL, PLEDGED, ARRANGED, IN_TRANSIT, RECEIVED, DEFERRED, DECLINED. Testing (not tested, pending, passed, failed, repair required) and repair (none, needed, in repair, repaired, beyond repair) are separate fields.
- **Partial receipts.** `receivedQty` counts what has arrived. The donation becomes RECEIVED when all of it has arrived.
- **Allocation.** Allocations live on the donation, which is the single source of truth. The assigned units never exceed the quantity. An unknown quantity allows one assignment ("at least one exists"). RAM is counted in sticks: an unknown stick layout cannot be assigned, and a 1×16GB stick is one stick, not two 8GB kits. Releasing restores the free quantity.
- **What can be assigned.** PLEDGED, ARRANGED, IN_TRANSIT or RECEIVED parts that are not faulty, not failed and not waiting for repair. A part marked repaired goes back to "testing pending", and it counts as tested only after it passes.
- **Stages.** Pledged (assigned, not here), received, tested (received and passed). A partly working part (condition PARTIAL) can be used, but it is never counted as "tested OK" and it shows a warning.
- **Required parts.** CPU, motherboard, RAM (target GB, 8 by default), cooler, system drive (SSD or HDD), PSU, case, monitor, keyboard, mouse, display cable and power cables. A graphics card is required only when the CPU has no integrated graphics, or when that is unknown. The owner can override this per rig. Second drive, fans, headphones, mousepad, SATA cables and other parts are optional, and optional parts never block a rig. Every slot can be set to required, optional or not needed per rig.
- **Rig stages.**
  - Planned, then Collecting components (set automatically on the first assignment).
  - Ready for assembly requires physical receipt of all required parts and no known hardware conflict.
  - Assembled and Testing require the assembly checklist. Core checks require a pass.
  - Ready for delivery requires assembly, individual passes for every included part, the testing checklist and the packing checks. N/A is available only for nonessential checks.
  - Use Deliver to confirm the handover. Choose a valid date from the last assembly, test or dispatch through today. Outstanding optional parts and equipment marked not needed return to the pool.
- **Private rig records.** The optional `service` and `events` fields on a rig travel with the private ledger. Logistics tracks location, responsibility, planned handover, transport, recipient confirmation and dispatch. Bench notes store measurements and corrective work. Neither field belongs in a public summary, group page, image or delivery card. Older rigs start with no recorded service work. Existing delivery snapshots stay intact.
- **Changes and retesting.** A rig's arrival and test controls isolate its own allocation from a shared donation in the same save. The donation list still supports whole batches. A part change resets relevant assembly and bench checks, final inspection and packing. A failed or cleared essential check revokes readiness. The private history also reads assignment events from candidate records.
- **Follow-up.** Delivered rigs show a check-in due seven days after handover. Record contact, problems, repairs, replacements and the working confirmation without editing the delivery snapshot.
- **Delivery.** It freezes `snapshot`: the parts, their donors and helpers by name, the dates and the test results. Later edits to donations or people never change it. Delivered rigs cannot be deleted, renamed or re-staged. Their parts cannot be released, deleted or re-described. People in a snapshot cannot be removed.
- **Shortages.** Overview, requests and share images use one plan for all unfinished rigs. A whole stick can cover one rig at most. Memory gaps include the capacity per computer and the generation where known. Unknown stick layouts stay unassigned. A pledge can cover a request while the computer still waits for physical delivery.
- **Coverage.** Each part type is shown as needed, possible, pledged (not here yet), received, tested OK and assigned. Unknown quantities are marked `+?` and never inflated.
- **Compatibility.** Warnings only appear where the names make the facts clear:
  - CPU socket against the board chipset.
  - Board memory generation against the RAM.
  - BIOS notes (7th-gen Intel on 100-series boards; Ryzen 3000+ on 300/400-series boards; Ryzen 1000/2000 on A520/B550).
  - Cooler vendor.
  - GPU power, from `profitnode_gpu_psu_requirements_v1.json`.
  - Partly working parts.
  - An HDD as the system drive.

  When something is unknown, the warning says so; it never confirms compatibility.
- **Campaigns.** Each campaign has its own donations, rigs and counts. A part from one campaign cannot go into another campaign's rig. Raising the stretch goal never creates rigs. A campaign that has records cannot be deleted; mark it completed instead.
- **Hall of honour.** People are listed alphabetically, with anonymous donors last and shown as "Anonymous donor". Helpers are credited for logistics. There are no values, no ranks and no tiers.
- **Privacy.** The public summary (Overview → Show public summary) contains:
  - the campaign and its goals
  - delivered rigs with their parts and donor display names
  - photos only where consent is ticked
  - the thank-you list

  It never contains notes, private notes, candidates (recipients) or anonymous donors' names. The rig's private note is never exported in the summary.

## Donations by person

The Donations tab has a By part / By person switch (remembered on the device). By person shows one group per giver, A to Z: what they gave, how many of those parts are in a rig and which rigs, and on each row the part type, its rig and that rig's stage. Filters, search and collapse work the same in both views.

## Candidates (recipients)

The Candidates tab (between Rigs and Hall of honour) keeps the people a finished computer could go to. Recipients may be minors, so everything here is private.

- **Files:** `goodwill_candidates_model_v1.js` (pure model, global `PN_GOODWILL_CANDIDATES`) and `goodwill_candidates_page_v1.js` (the tab, global `PN_GOODWILL_CANDIDATES_UI`). Styles are the `gk-` rules in `goodwill_styles_v1.js`.
- **Data:** ledger collection `goodwillCandidates`: `{id, code (GW-C001…), name, age|null, location (town or region), referrer, contact (the referrer's), nominatedAt, education (school and year), situation, has[MONITOR|KEYBOARD|MOUSE|HEADPHONES|SPEAKERS], equipment (other), needs, delivery: UNKNOWN|PICKUP|HAND_DELIVERY|COURIER|REFERRER, privateNotes, checked, checkedHow, checkedAt, status, rigId, history[{id, at, kind: CREATED|EDITED|STATUS|RIG|NOTE|CHECKED|ANONYMIZED, text}], anonymizedAt, createdAt, updatedAt}`. Collect only what the donation needs: one Situation text instead of separate reason and family fields, the referrer's contact rather than the child's, no street address. Records from before 15 Dec 2026 had `reason` and `family`: `situationOf` reads them as one text, and the first save stores it as `situation` and drops the old fields.. Added without a schema bump: a ledger without it reads as `[]`. It syncs record by record like the other GOODWILL collections, shows in the sync review as "Goodwill candidates (private)" and is in the full JSON backup.
- **Creating:** only the name is required. The code is one more than the highest code in the ledger. A new candidate is always NOMINATED with no rig.
- **Statuses.** Only the owner changes a candidate status. Reserve an assigned rig and mark the candidate ready only once the rig is ready too. Return to Approved before switching or releasing a reserved rig. Record the actual delivery on the rig first, then confirm receipt on the candidate. After handover, the assignment stays locked even while confirmation is pending. Declined and withdrawn candidates can be reopened. Personal details can still be anonymized or permanently deleted.
- **Rigs:** optional and assigned by hand from the candidate's profile; registering or approving never reserves one. A rig can be held by one candidate at a time (any status except Declined or Withdrawn, Delivered keeps it for good). Declining or withdrawing releases it. A delivered rig cannot be given to a new candidate, a delivered candidate's rig cannot be released, and a rig with a recipient cannot be deleted. The profile shows the rig's stage, required parts, tests and parts list (read only); the rig page shows a Recipient card with what the computer is for and what they already have. Candidate code never writes donations or anything financial; the only rig write is the owner-pressed "Mark not needed" for peripherals they own.
- **Story checked:** `setChecked` records whether the referrer's story was checked, how and when. It shows above the status so it is seen before approving, and never changes the status. The journal says only "Story checked.", not how.
- **Peripherals they own:** ticks for monitor, keyboard, mouse, headphones and speakers. With a rig assigned, the profile and the rig's Recipient card offer "Mark not needed" for those slots (`peripheralPlan` / `applyPeripherals`). It runs only when the owner presses it, changes only the slots' needed setting, never moves a part, and slots that already hold a part are only mentioned.
- **Journal:** each candidate keeps a dated journal (created, edits by field name only, status changes, rig assignments, notes). The tab also shows one activity journal for all candidates, newest first.
- **Privacy:** candidates never appear in the public summary, the still-needed post, thank-you texts, the delivery card, the group page or any picture. Only aggregate counts (`stats()`) are safe to publish. **Anonymize** clears the name, age, place, referrer, contact, school, situation, other equipment, private notes, how the story was checked and journal notes, keeping the code, status and rig; **Delete permanently** removes the record (earlier backups still hold it). Restoring a backup made before candidates existed keeps the current candidates.
- **Real data:** real candidates are entered in the app only. Never put a real candidate in this repo, a test or a seed file.

## Look

- **Next up:** missing, incoming and untested parts open the exact rig slot. An incoming part's Check arrival link opens the drop-off form with that item selected; viewing it saves nothing.
- **Readiness:** rig cards and fleet tiles separate parts assigned on paper, physically here and tested. Rig cards also state whether delivery is ready or blocked. Stage guards still decide what can advance.
- **Arrivals:** Check arrival uses the full drop-off form so quantity, model and condition can be verified together. Parts still wait for a test after arrival. Less common row actions live under More, and checklist changes announce their result.
- **Overview:** a fleet of goal and stretch tiles, one per computer. Each tile shows its stage track and one dot per required part. Below it are "Still needed" tiles, a parts pipeline with a bar per part, and lists that only show when they have something in them.
- **Rigs:** these follow the BLOODWORKS assembly view. Rig cards sit across the top, followed by the stage stepper. The Components panel is grouped into Computer (core parts, drives, fans and internal cables), then Peripherals (monitor, display cable, keyboard, mouse and other extras), then Other, with one row per slot. "Image for the group" draws the same order as a picture to paste into a chat. The Readiness, Compatibility and Delivery cards sit on the right.
- **Sharing with the group:** "Share with the group" (Overview → Campaign) downloads one self-contained page that friends can search, filter and sort, in English or Serbian. The same panel makes two pictures: *all computers* (one block per rig with progress and what it still misses) and *what we still need* (only the parts we still need from donors, Computer and Peripherals kept apart). Each rig has "Image for the group", and each person in the hall of honour has "Thank-you card". Every picture opens in one window with English/Srpski, Copy image and Download PNG; Esc or a click outside closes it. Pictures and the page never include notes, dates, methods or recipients, and anonymous donors stay anonymous.
- `goodwill_share_v1.js` is not in `pn_scripts.js`: `goodwill_page_v1.js` loads it the first time sharing is used (`SHARE_SRC`, listed in `runtime_manifest_exclusions.json`). Bump the `?v=` in `SHARE_SRC` when you edit it.
- **Computer illustrations**
  - Blue marks received parts and green marks tested parts.
  - Yellow: pending (pledged, arranged or in transit).
  - Red: missing.
  - Grey: optional slots with nothing assigned.
- **Load:** only the catalogue suggestion list for the part type being entered is rendered.

## Workflow tools

- **Fill this rig** shows that computer’s share of the same campaign plan as **Suggest balanced builds**.
  - Only free donations in this campaign are considered. Pledged parts are kept separate from those on hand. Faulty and partly working parts are excluded from automatic suggestions.
  - It skips parts that don't fit: CPU socket against the board, a board unsupported for the CPU, DDR generation and mixed RAM types, and cooler vendor.
  - RAM is filled in whole sticks up to the rig's GB target.
  - Apply re-checks every move against the live data and saves all of them at once, or nothing.
- **Suggested builds** compares a shared pool with orders that favor nearly complete rigs and rigs with few compatible options. It first tries to cover as many computers as possible with parts on hand, then includes pledges. Ties favor fewer missing slots, less waiting, a smaller worst shortfall, progress toward each RAM target and then the lowest combined CPU and GPU rating. Missing parts contribute zero, unrated processors and cards use a neutral midpoint internally. The algorithm can choose integrated graphics to save scarce cards. It also checks equal-readiness exchanges between proposed processors or graphics cards. This is a bounded search, so it can miss the global optimum.
  - Check the intended use privately before accepting a suggestion. No ranking is inferred from a recipient’s personal information. Existing assignments stay fixed unless a separate exchange is explicitly approved.
  - Uncheck any part to leave it free. Both previews recheck the full plan before writing and reject stale suggestions. Verify unknown fit before assembly.
- **Overview** prioritizes the last part needed by otherwise covered rigs. The timeline links to planned handovers, inactive rigs after a week and open follow-ups. Lifetime counts use delivery snapshots and manually confirmed recipient records across campaigns.
- **Finish first** (`finishPlan`): ranks the unfinished rigs by what still blocks them. A missing part that cannot come from stock weighs the most, then pending parts, then parts that can be filled from stock, then untested parts. It shows the first rig's blockers and who is bringing each part, with no day counters.
- **Quick test** (`setTest`): Pass and Fail buttons on received, untested parts in the rig rows.
- **Drop-off** (`receiveDropoff`): pick a person, see everything they still owe, tick what arrived and set the real quantity, maker/model, condition and note per line, then confirm once. Partial arrivals are fine; an unknown quantity becomes what arrived. Arrivals go to "testing pending" and are never marked as tested.
- **Duplicate guard.** Creation and identity edits check normalized part names for the same donor, campaign and category. A separate item can be explicitly confirmed.
- **Planned dates.** Overview lists outstanding, unsent pledges and arrangements with a past pickup or dispatch date. Undated donations have no deadline. No automatic contact occurs.
- **Still-needed post.** English and Serbian requests count active and delivered computers separately. Specifications come from the planned parts. Donor and candidate details are excluded.
- **Thank-you drafts** (`thankYous`, English or Serbian): one per named donor or helper of a delivered rig. Anonymous donors are skipped.
- **Printable delivery card:** the parts, plus "Built with help from" the named donors (anonymous donors are only counted) and photos with consent. Nothing about the recipient.
- **Donations tab:** collapsible departments by part type (remembered in `localStorage` `pn-goodwill-collapsed-v1`; search and part chips always show matches open). Headers come from `qtyStats`: records vs physical units, here, on the way, tested, assigned, free, possible, faulty. "+?" means at least that many (a quantity is unknown). RAM counts GB, sticks and unknown stick layouts.
- **Logistics wording** (`logistics`, `upcoming`): Dispatch planned, Collection planned, Drop-off planned, Dispatched (in transit), In transit, Received. A planned date never means it happened; `dispatchedDate` records an actual dispatch. Coming up groups by day, then by person.
- **Faulty and conditional hardware** stays listed with "Works with a fault", "Faulty", "Needs repair" or "Model to confirm" and never counts as usable cover.
- **Optional extras:** gamepad, webcam, speakers and other accessories never count toward a rig's essential completion.
- **Rig readiness:** planned on paper, physically here, tested OK and waiting for a test, plus Ready for assembly and Ready for delivery with reasons.
- **Hall of honour:** roles cover donating, assembly, repairs, transport, postage, finding donors and other help. A person listed in a campaign (`campaignIds`) appears without donating a part, with a public credit line. No money and no rankings.
- **Cache.** `withCache` shares stock pools, scores and plans for one render. A save clears it.
- **Private donation history.** New changes append to each donation. Structured values and allocation IDs are recorded. Freeform fields record which field changed only. Removed records leave an event log on the campaign. Older backups start tracking on their next change. History stays out of public output.
- **Parts Vault:** GOODWILL never moves parts to or from the Parts Vault. The owner does that by hand.

## Quality (catalogue ratings)

- **Parts:** CPU, GPU, motherboard, RAM, SSD/HDD, PSU, cooler and case are rated with the same catalogue and engine as BLOODWORKS: a score out of 100 and a tier from Poor to Artifact.
  - A part is looked up by its maker and model as typed. RAM is rated from its stick layout and DDR type.
  - A part that is not found shows "Unrated" with a hint to use the exact model name. Nothing is guessed.
  - Peripherals and cables have no ratings.
- **Rigs:** a "Build quality" rating comes from a temporary BLOODWORKS rig draft with the "Family gift" purpose. It is built in memory and never saved.
  - It shows a score, a tier and a plain-language use line, from Basic to Strong.
  - It breaks down into performance, balance, part quality, reliability and upgrade path. There is no value or price.
  - The rating is cached against the rig's parts list, so it is only recalculated when the parts change.
- **Fill:** the model takes an optional rater (`setRater`). The rating adds at most 4 points, so readiness always wins and a rating only breaks ties between equally ready parts.

## Campaign import

The data comes in through an explicit file import (Overview → Import a campaign or update file). The import works like this:

- It shows a preview first and writes nothing until Import is pressed.
- Every record carries a `seedKey`. Records already present are kept as they are (never overwritten), so importing the same file again adds nothing.
- A campaign or person created by hand with the same name is linked instead of duplicated.
- Assignments in the file go through the same conservation checks; unsafe ones are skipped and listed.

File format:

```json
{"kind":"PN_GOODWILL_CAMPAIGN_SEED","version":1,
 "campaign":{"seedKey":"...","name":"...","startedAt":"YYYY-MM-DD","goalPrimary":3,"goalStretch":5,"links":[{"label":"...","url":"https://..."}]},
 "donors":[{"seedKey":"...","name":"...","roles":["DONOR"]}],
 "donations":[{"seedKey":"...","donor":"<donor seedKey>","helpers":["<donor seedKey>"],"category":"CPU","manufacturer":"Intel","model":"Core i5-6500","status":"RECEIVED"}],
 "rigs":[{"seedKey":"...","name":"GOODWILL I","number":1,"alloc":[{"slot":"CPU","donation":"<donation seedKey>","qty":1}]}]}
```

The real PROJECT GOODWILL 2027 file holds donor names, so it lives outside this public repo (on the owner's A: drive). Never commit real donor data here. Tests use fictional names only.

## Campaign updates

Later news arrives as an update file (`kind` `PN_GOODWILL_CAMPAIGN_UPDATE`) through the same import button. It shows a preview and writes nothing until Apply.

- New people and donations are added by `seedKey`; people are linked by seedKey, or by name when the existing person has none. Roles, membership and credit only merge.
- A new donation is skipped as a possible duplicate when that person already has the same part type in the campaign (unless `allowSameCategory`).
- `changes` edit existing records only while they still match `expect`; changes already applied are reported as done, anything edited since is listed as a conflict and left alone.
- Applying the same file again changes nothing.

```json
{"kind":"PN_GOODWILL_CAMPAIGN_UPDATE","version":1,"campaign":"<campaign seedKey>","label":"...",
 "donors":[{"seedKey":"...","name":"...","roles":["ASSEMBLY"],"member":true,"credit":"..."}],
 "donations":[{"seedKey":"...","donor":"<donor seedKey>","category":"WEBCAM","status":"PLEDGED"}],
 "changes":[{"donation":"<donation seedKey>","expect":{"status":"POTENTIAL"},"set":{"status":"PLEDGED"}}]}
```

Real update files hold names and stay on the owner's A: drive, never in this repo.

## Backup and restore

- The full JSON backup includes the four collections. The restore preview counts them as "GOODWILL records".
- Restoring a backup that has no GOODWILL collections (made before GOODWILL existed) keeps the current GOODWILL data instead of wiping it.
- Restoring a backup that has GOODWILL replaces GOODWILL with the backup's copy, like every other collection.

## Not included in the first release

- **Commercial Vault transfer.** Moving a Parts Vault item into GOODWILL would lower the commercial stock value without a sale, so it would change commercial metrics. It is not offered. A shop part given to GOODWILL is entered as a new GOODWILL donation, and the Vault item is handled in the Vault as the owner decides.
- **Google Sheets.** The public tracker is only a link on the campaign. Nothing is read from or written to it.
- **Photos.** They are https links with a consent tick. No image upload or storage.

## Files
- `goodwill_model_v1.js`: data and rules. Every write is one all-or-nothing save.
- `goodwill_art_v1.js`: catalogue ratings, the drawn computer (`pcArt`), part icons. Display only.
- `goodwill_styles_v1.js`: the one GOODWILL stylesheet. Add new rules here; do not inject styles from other files.
  It was merged from five stacked layers with zero computed-style change. Note: `.pn-gw button{font:inherit}` beats `.gw-btn{font-weight:600}`, so buttons render at normal weight; that is the current look, kept on purpose.
- `goodwill_page_v1.js`: state, the five tabs, handlers.
- `goodwill_share_v1.js`: group page and pictures, loaded on demand. Bump its `SHARE_SRC` version in the page file when you edit it.

## Naming unrated parts

A CPU, GPU, motherboard, RAM, SSD, HDD, PSU or case with no rating shows why instead of a grey "Unrated":
- **Model?**: the name is vague ("500W PSU (model unknown)").
- **Which one?**: several catalogue models match ("H110 motherboard").
- **Not in catalogue**: a specific name the catalogue does not know.

Click the pill to open **Name the exact model**: catalogue matches (mixed across makers), a live rating preview, and Save model (`G.updateDonation` with maker and model). The Donations tab has a **Needs exact model** chip that lists only these parts.

## Overview and pictures

- The Overview has one **This week** panel: Arriving, To test, Not in a rig, Faulty. There is no chase group: no deadlines. Empty groups collapse into one quiet line; each group shows 6 and links to the rest.
- Shared pictures (`goodwill_share_v1.js`) and the downloadable share page use Bricolage Grotesque for headings, with Oswald as the fallback. `fontsReady` loads it before drawing. Bump `SHARE_SRC` in the page whenever the share file changes.

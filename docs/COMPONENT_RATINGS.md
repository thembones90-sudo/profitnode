# Component ratings — one line for all eight categories

Every populated Rig Assembly component row shows one rating line, drawn by `rigComponentRatingHtml()` in `app_core.js`
(also called by the PSU row in `psu_extension.js` and the case/cooler rows in `rig_enclosure_extension.js`):

| State | Shown | When |
|---|---|---|
| rated | `Performance n/100` + tier chip | catalog entry (or generic/manual profile) with a score |
| unrated | `Performance Unrated` | part recognised but no assessment (e.g. a CPU marked intentionally unrated) |
| missing | `Performance Not in catalog` | no catalog match |

Empty slots and unnamed planned parts get no line. `rig_component_tags_v1.js` lays the line out (facts after it, postage envelope on the right of every row).

Scores come from `catalogPerformance(slot, entry)` and tiers from `catalogTier(slot, entry)`. Core covers CPU, GPU, motherboard (Motherboard V3 at runtime), RAM (configuration-first) and storage. `component_rating_v1.js` adds:

## PSU
The catalog's own quality score (0–100). PN Top-10 entries use their 0–10 rating × 10. Standard tier thresholds (POOR ≤29, COMMON ≤44, UNCOMMON ≤59, RARE ≤74, EPIC ≤87, LEGENDARY ≤96, ARTIFACT).
Names that fold the wattage into the model (`MSI MAG A650BN` → series `MAG A-BN` at 650 W) are matched by `catalog_match_v1.js` when brand, series letters and wattage all agree and exactly one entry fits.

## Cooler (C1–C5 stays as the separate cooling-capability class; it is not an input)
- **55% thermal capacity**: heatsink/radiator design (AIO by radiator: 120 45 · 240 74 · 280 82 · 360 90 · 420 94 · custom loop 98; air by heatsink height 45 mm 14 … 170 mm 68, plus build type: low profile +8, 120 mm tower +2, large single tower +10, dual tower +20) and rated TDP class (LIGHT 25 · STANDARD 50 · STRONG 75 · EXTREME 95), 60/40. When the catalog carries the model's own capability score (`qualityScore`), it takes 40%: 40% model + 35% design + 25% TDP.
- **20% acoustics**: QUIET 90 · NORMAL 60 · LOUD 25
- **10% construction**: 1 fan 55 · 2 fans 75 · 3+ fans 85; stock coolers capped at 45
- **15% compatibility**: 50% coverage of current sockets (AM4, AM5, LGA115x, LGA1200, LGA1700), 25% RAM clearance for towers (yes 90 · unknown 70 · no 55; others 100), 25% height (air coolers over 160 mm lose 4 points per mm)
- Cooler tier thresholds (`COOLER_TIER_THRESHOLDS`): POOR ≤27, COMMON ≤41, UNCOMMON ≤56, RARE ≤74, EPIC ≤87, LEGENDARY ≤96.
- The hand-set `pn_score`/`quality` fields on boxed coolers were removed; every cooler is scored by this method.

## Case
- **35% airflow**: POOR 20 · FAIR 45 · GOOD 70 · EXCELLENT 92
- **20% cooling support**: 70% largest radiator (120 40 · 140 50 · 240 70 · 280 80 · 360 92 · 420 100; none 15) + 30% included fans (4+ = 100)
- **25% clearance**: average of GPU length (180 mm 10 … 400 mm 100), CPU-cooler height (60 mm 10 … 180 mm 100) and largest board (E-ATX 100 · ATX 85 · mATX 60 · ITX 45)
- **15% build quality**: BASIC 45 · SOLID 65 · GOOD 80 · PREMIUM 95
- **5% expandability**: fan positions (2 → 20 … 10 → 100)
- Standard tier thresholds.

Missing single fields count as neutral 50. A case with no airflow, build quality or GPU length, or a cooler with no design data, stays Unrated.

## Catalog additions (Dec 2026)
- **Gigabyte B550 EAGLE WIFI6** (motherboard): verified on gigabyte.com — 10+3 digital VRM (5+5 parallel, Ppak), 4-layer PCB, PCIe 4.0 x16, 2× M.2 (Gen4 + Gen3), Wi-Fi 6, GbE. Legacy fields vrm 64 / features 74 / headroom 81 (confidence medium); live Motherboard V3 score 67 RARE.
- **MSI MAG A650BN** (PSU): already in the catalog as `MAG A-BN 650W`; now matched by name. Datasheet (msi.com): 80 PLUS Bronze, non-modular, 1× EPS 4+4, 2× PCIe 6+2 — EPS count corrected from 2 to 1. Score 68 RARE (PN Top-10 rating).
- **GOODWILL reconciliation (18 Dec 2026)**: exact rows for four donated parts, scored by the existing methods. Specs are from model knowledge and still need checking against the manufacturer pages, which weren't reachable in this pass. The storage rows carry `spec_verification: PENDING`.
  - **ASUS H110M-R** (motherboard): H110 mATX, 2× DDR4, PCIe 3.0 x16 + 2× x1, 4× SATA, no M.2. Same legacy inputs as H110M-A/C/D/E (41/41/43); Motherboard V3 scores it at runtime. Also matches `H110M-R/M32CD`.
  - **Gigabyte SSD 120GB, GP-GSTFS31120GNTD** (storage): 2.5" SATA, DRAM-less TLC, 500/380 MB/s, 40 TBW. Storage formula 0.35·45 + 0.30·15 + 0.25·56 + 0.10·60 = **40 COMMON**.
  - **Seagate ST500LT012 (-1DG142)** (storage): Laptop Thin 500GB 2.5" 7 mm, 5400 rpm, SATA 3Gb/s. 5400-rpm HDD inputs (perf 8, endurance 72), quality 62 → **45 UNCOMMON**.
  - **Cooler Master Elite V3 500W, MPW-5001-ACABN1** (PSU): non-modular, uncertified. Quality 38 / CAUTION comes from the PN Top-10 family rating "Elite / Elite V2/V3/V4" (3.8/10, avoid), which only lists 350 W and 700 W. Unknown connector and rail fields stay null. **38 COMMON**.
  - `catalog_match_v1.js` now matches part numbers (`part_number`, `part_numbers`, `oem_part_numbers`; PSU shards gained a `part_numbers` field). It checks a label word against the part number, with or without a `-`/`/` label suffix (`ST500LT012-1DG142`, `MPW-5001-ACABN1-EU`), before name matching, and only uses it when exactly one entry claims it. Part numbers under 6 characters, or without both letters and digits, are ignored. Tests: `catalogreconciletest.js`.
- **UGD Amadeus 3721** (case): specs from Serbian retailer listings (importer Jakov sistem): mid tower ATX, GPU 350 mm, cooler 166 mm, radiators front 360 / top 280 / rear 120, 2×140 + 1×120 ARGB fans included, 0.6/0.8 mm SPCC, tempered glass. Confidence MEDIUM; front-panel style not published, airflow GOOD conservatively. Score 72 RARE.

- **FSP FSP450-60EP (9PA4502302)**: 450W continuous, 360W combined +12V, Bronze label, fixed cables. Official 80 PLUS report (2009): https://www.clearesult.com/80plus/sites/80plus/files/manufacturer-certificate/fsp-technology-inc-fsp45060ep-9653.pdf ; exact P/N connector evidence: https://microdream.co.uk/fsp-fsp450-60ep-450w-max-500w-peak-psu-power-supply.html (one 6+2 and one 6-pin PCIe, one 4-pin CPU). Provisional **56 UNCOMMON**, WEAK / CAUTION, benchmarked conservatively against existing legacy budget PSU anchors; no full electrical review or verified protections, age and condition unknown. Efficiency report is not a safety certification. OCCT pass is unit-specific operational evidence, not a quality-score uplift.

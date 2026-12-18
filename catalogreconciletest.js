"use strict";
/* Catalogue reconciliation: exact entries for parts donated to GOODWILL and the part-number matching in
   catalog_match_v1.js. Runs the real loadHardwareCatalog() chain (core, CPU/GPU revaluation, Motherboard V3,
   PSU shards + PN Top-10 overlay, storage + NVMe registry) against the catalogue files on disk. */
const fs = require('fs');
const path = require('path');
const env = require('./pn_test_env.js');

const DIR = __dirname;
const sandbox = env.createSandbox();
sandbox.fetch = (url) => {
  const file = path.join(DIR, String(url).split('?')[0]);
  if (!fs.existsSync(file)) return Promise.resolve({ ok: false, status: 404, json: () => Promise.resolve({}), text: () => Promise.resolve('') });
  const body = fs.readFileSync(file, 'utf8');
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(body)), text: () => Promise.resolve(body) });
};
const quiet = { info(){}, log(){}, warn: (...a) => warnings.push(a.join(' ')), error: console.error };
const warnings = [];
sandbox.console = quiet;
env.loadAll(sandbox, DIR);

(async () => {
  await env.run(sandbox, 'loadHardwareCatalog()');
  const results = env.run(sandbox, `(() => {
    const out = [];
    const t = (name, ok) => out.push([name, !!ok]);
    const find = (slot, label) => catalogFind(slot, label);
    const perf = (slot, label) => { const e = find(slot, label); return e ? catalogPerformance(slot, e) : null; };
    const tierOf = (slot, label) => { const e = find(slot, label); const i = e ? catalogTier(slot, e) : null; return i == null ? null : PN_GEAR_TIERS[i]; };

    t('catalogue loaded', HardwareCatalog.status !== 'error' && HardwareCatalog.boards.length > 1000 && HardwareCatalog.storage.length > 1300 && HardwareCatalog.psus.length > 500);

    // ASUS H110M-R
    const h110mr = find('MOBO', 'ASUS H110M-R');
    t('ASUS H110M-R resolves to its own exact row', h110mr && h110mr.brand === 'ASUS' && h110mr.model === 'H110M-R' && h110mr.chipset === 'H110' && h110mr.socket === 'LGA1151-v1' && h110mr.form_factor === 'Micro-ATX');
    t('H110M-R is scored by Motherboard V3 like its H110M siblings', h110mr && h110mr.motherboard_v3 === true && h110mr.overall === find('MOBO', 'ASUS H110M-A').overall);
    t('H110M-R spellings resolve to the same row', ['H110M-R', 'ASUS H110M R', 'Asus H110M-R/M32CD'].every(l => find('MOBO', l) === h110mr));
    t('H110M-R never swallows H110M-K or a bare H110M', find('MOBO', 'ASUS H110M-K').model === 'H110M-K' && find('MOBO', 'ASUS H110M') === null);
    t('exactly one H110M-R row exists', HardwareCatalog.boards.filter(b => /^H110M-R$/i.test(b.model)).length === 1);

    // Gigabyte GP-GSTFS31120GNTD
    const gb = find('STORAGE', 'Gigabyte GP-GSTFS31120GNTD 120GB SATA');
    t('Gigabyte GP-GSTFS31120GNTD resolves to the exact 120GB SATA row', gb && gb.brand === 'Gigabyte' && gb.part_number === 'GP-GSTFS31120GNTD' && gb.capacity_gb === 120 && gb.drive_type === 'SATA SSD' && gb.form_factor === '2.5-inch');
    t('GP-GSTFS31120GNTD alone and the retail name resolve to it', find('STORAGE', 'GP-GSTFS31120GNTD') === gb && find('STORAGE', 'gp-gstfs31120gntd') === gb && find('STORAGE', 'Gigabyte SSD 120GB') === gb);
    t('Gigabyte 120GB scores 40 COMMON by the storage formula', perf('STORAGE', 'GP-GSTFS31120GNTD') === 40 && Math.round(.35*gb.performance_score + .30*gb.capacity_score + .25*gb.quality_score + .10*gb.endurance_score) === 40 && tierOf('STORAGE', 'GP-GSTFS31120GNTD') === 'COMMON');
    t('other Gigabyte capacities and vague names stay unmatched', find('STORAGE', 'Gigabyte GP-GSTFS31240GNTD') === null && find('STORAGE', 'Gigabyte 120GB SSD') === null);
    t('another brand 120GB SSD is not pulled onto the Gigabyte row', find('STORAGE', 'Kingston SSD 120GB') !== gb && find('STORAGE', 'Kingston A400 120GB') !== gb);

    // Seagate ST500LT012-1DG142
    const sg = find('STORAGE', 'Seagate ST500LT012-1DG142 500GB 2.5 inch');
    t('Seagate ST500LT012-1DG142 resolves to the exact 2.5-inch 500GB row', sg && sg.brand === 'Seagate' && sg.part_number === 'ST500LT012' && sg.capacity_gb === 500 && sg.drive_type === 'HDD' && sg.form_factor === '2.5-inch' && sg.rpm === 5400);
    t('ST500LT012 with and without the label suffix resolves to it', ['ST500LT012-1DG142', 'ST500LT012', 'Seagate ST500LT012'].every(l => find('STORAGE', l) === sg));
    t('Seagate ST500LT012 scores 45 UNCOMMON by the storage formula', perf('STORAGE', 'ST500LT012') === 45 && Math.round(.35*sg.performance_score + .30*sg.capacity_score + .25*sg.quality_score + .10*sg.endurance_score) === 45 && tierOf('STORAGE', 'ST500LT012') === 'UNCOMMON');
    t('a vague Seagate 500GB or another Seagate laptop part stays unmatched', find('STORAGE', 'Seagate 500GB') === null && find('STORAGE', 'Seagate ST1000LM035') === null && find('STORAGE', 'ST500LT0121') === null);

    // Cooler Master Elite V3 500W MPW-5001-ACABN1
    const cm = find('PSU', 'Cooler Master Elite V3 500W MPW-5001-ACABN1');
    t('Cooler Master Elite V3 500W resolves to its exact row', cm && cm.brand === 'Cooler Master' && cm.model === 'Elite V3 500W' && cm.wattage_w === 500 && Array.isArray(cm.part_numbers) && cm.part_numbers[0] === 'MPW-5001-ACABN1');
    t('MPW-5001-ACABN1 alone, with a region suffix and by name resolve to it', ['MPW-5001-ACABN1', 'MPW-5001-ACABN1-EU', 'Cooler Master Elite V3 500W'].every(l => find('PSU', l) === cm));
    t('Elite V3 500W carries the PN Top-10 Elite V3 family rating (3.8/10 -> 38, CAUTION)', cm.quality_score === 38 && cm.safety_status === 'CAUTION' && HardwareCatalog.psus.some(p => p.pn_top10 && /Elite V2\\/V3/.test(p.series) && p.pn_rating_10 === 3.8));
    t('Elite V3 500W rates 38 COMMON on the rating line', perf('PSU', 'MPW-5001-ACABN1') === 38 && tierOf('PSU', 'MPW-5001-ACABN1') === 'COMMON');
    t('other Elite wattages and a bare Elite 500W stay unmatched', find('PSU', 'Cooler Master Elite V3 600W') === null && find('PSU', 'Cooler Master Elite 500W') === null && find('PSU', 'MPW-6001-ACABN1') === null);
    t('Elite NEX W500 still resolves to its own row', find('PSU', 'Cooler Master Elite NEX W500 500W').model === 'Elite NEX W500 500W');

    const fsp = find('PSU', 'FSP FSP450-60EP');
    t('FSP exact model and part number resolve', fsp && fsp.model === 'FSP450-60EP' && find('PSU','9PA4502302') === fsp);
    t('FSP continuous and 12V ratings preserved', fsp && fsp.wattage_w === 450 && fsp.plus12v_output_w === 360);
    t('FSP conservative rating and caution', fsp && perf('PSU','FSP FSP450-60EP') === 56 && tierOf('PSU','FSP FSP450-60EP') === 'UNCOMMON' && fsp.safety_status === 'CAUTION');
    t('FSP variants not conflated', find('PSU','FSP450-60EPN') !== fsp);

    // part-number matching rules
    const M = PN_CATALOG_MATCH;
    t('part numbers shorter than six characters are never indexed', M.byPartNumber('PSU', 'B600') === null);
    t('PC601 part and OEM numbers still resolve through the part-number pass', ['HFS512GD9TNG-L2A0A', 'HFS512GD9TNG-L2A0A BA', 'Dell 0V4RWG', 'KR-0V4RWG'].every(l => find('STORAGE', l) && find('STORAGE', l).series === 'PC601'));
    t('a label naming two different part numbers is ambiguous and falls back to names', M.byPartNumber('STORAGE', 'GP-GSTFS31120GNTD ST500LT012') === null);

    // GOODWILL donation rating path (manufacturer + model label through rigSlotResolved)
    const rate = (catalogType, label) => { const r = rigSlotResolved({kind:'PLANNED', catalogType, label, cost:0, originalPrice:0}, 'RSD', catalogType); return r && r.pn ? Math.round(Number(r.pn.performance)) : null; };
    t('GOODWILL-style labels get rated', rate('MOBO', 'ASUS H110M-R') === h110mr.overall && rate('STORAGE', 'Gigabyte GP-GSTFS31120GNTD 120GB SATA') === 40 && rate('STORAGE', 'Seagate ST500LT012-1DG142 500GB 2.5 inch') === 45 && rate('PSU', 'Cooler Master Elite V3 500W MPW-5001-ACABN1') === 38);
    return out;
  })()`);
  const v3 = sandbox.__PN_MOTHERBOARD_V3 || {};
  results.push(['Motherboard V3 policy expects the new board count (no count warning)', !warnings.some(w => /Motherboard V3 source count changed/.test(w)) && v3.sourceBoardCount === v3.expectedExistingBoards]);
  let failed = 0;
  for (const [name, ok] of results) { if (!ok) failed++; console.log((ok ? 'PASS ' : 'FAIL ') + name); }
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });

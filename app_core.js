"use strict";
const CATEGORIES = [
    "CPU",
    "GPU",
    "MOTHERBOARD",
    "RAM",
    "PSU",
    "CASE",
    "STORAGE",
    "COOLING",
    "OTHER",
  ],
  CONDITIONS = ["WORKING", "UNTESTED", "FAULTY", "REPAIRED", "DEAD"],
  INVENTORY_STATUSES = [
    "INCOMING",
    "IN_STORAGE",
    "IN_BUILD",
    "IN_RIG",
    "INSTALLED",
    "LISTED",
    "SOLD",
    "REPAIR",
    "PERSONAL",
  ],
  PROJECT_STATUSES = [
    "PLANNING",
    "BUILDING",
    "TESTING",
    "COMPLETED",
    "LISTED",
    "SOLD",
    "PERSONAL",
    "ABANDONED",
  ],
  PROJECT_PURPOSES = [
    "FLIP",
    "PERSONAL",
    "FAMILY_GIFT",
    "CLIENT",
    "TEST_BENCH",
  ],
  PROJECT_PURPOSE_LABEL = {
    FLIP: "FLIP",
    PERSONAL: "PERSONAL",
    FAMILY_GIFT: "FAMILY / GIFT",
    CLIENT: "CLIENT",
    TEST_BENCH: "TEST BENCH",
  },
  PROJECT_BUILD_SLOTS = [
    "MOBO",
    "CPU",
    "RAM",
    "GPU",
    "STORAGE",
    "PSU",
    "CASE",
    "COOLER",
  ],
  CURRENCIES = ["RSD", "EUR"],
  EXCHANGE_RATES = {
    RSD: 1,
    EUR: PN_FX.EUR_RSD,
  },
  SOURCES = [
    "KP",
    "FLEA_MARKET",
    "FACEBOOK_MARKETPLACE",
    "FRIEND",
    "SHOP",
    "PARTS_LOT",
    "OTHER",
  ],
  STORAGE_SLOT_KEYS = [
    "STORAGE",
    "STORAGE2",
    "STORAGE3",
    "STORAGE4",
    "STORAGE5",
    "STORAGE6",
    "STORAGE7",
    "STORAGE8",
  ],
  RIG_SLOTS = ["CPU", "GPU", "RAM", "MOBO", "PSU", "CASE", "COOLER"].concat(
    STORAGE_SLOT_KEYS,
  ),
  RIG_SLOT_LABELS = {
    CPU: "CPU",
    GPU: "GPU",
    RAM: "RAM",
    MOBO: "Motherboard",
    PSU: "PSU",
    CASE: "Case",
    COOLER: "Cooler",
    STORAGE: "Primary Storage",
    STORAGE2: "Storage 2",
    STORAGE3: "Storage 3",
    STORAGE4: "Storage 4",
    STORAGE5: "Storage 5",
    STORAGE6: "Storage 6",
    STORAGE7: "Storage 7",
    STORAGE8: "Storage 8",
  },
  RIG_SLOT_CATEGORY = {
    CPU: "CPU",
    GPU: "GPU",
    RAM: "RAM",
    MOBO: "MOTHERBOARD",
    PSU: "PSU",
    CASE: "CASE",
    COOLER: "COOLING",
    STORAGE: "STORAGE",
    STORAGE2: "STORAGE",
    STORAGE3: "STORAGE",
    STORAGE4: "STORAGE",
    STORAGE5: "STORAGE",
    STORAGE6: "STORAGE",
    STORAGE7: "STORAGE",
    STORAGE8: "STORAGE",
  },
  RIG_STATUSES = [
    "PLANNED",
    "BUILDING",
    "TESTING",
    "READY",
    "LISTED",
    "ASSEMBLED",
    "DISASSEMBLED",
    "SOLD",
    "TEST_BUILD",
  ],
  RIG_STATUS_META = {
    PLANNED: { chip: "chip-muted" },
    BUILDING: { chip: "chip-amber" },
    TESTING: { chip: "chip-amber-outline" },
    READY: { chip: "chip-green-outline" },
    LISTED: { chip: "chip-blue" },
    ASSEMBLED: { chip: "chip-amber" },
    DISASSEMBLED: { chip: "chip-blue-outline" },
    SOLD: { chip: "chip-green" },
    TEST_BUILD: { chip: "chip-amber-outline" },
  },
  CATEGORY_META = {
    CPU: ["#39C6F4", "57,198,244"],
    GPU: ["#B25CFF", "178,92,255"],
    MOTHERBOARD: ["#D9A441", "217,164,65"],
    RAM: ["#32C6A6", "50,198,166"],
    PSU: ["#F08A32", "240,138,50"],
    CASE: ["#6E89A8", "110,137,168"],
    STORAGE: ["#4FA9D8", "79,169,216"],
    COOLING: ["#72D6E8", "114,214,232"],
    OTHER: ["#8B8495", "139,132,149"],
  },
  INVENTORY_GROUP_ORDER = [
    "CPU",
    "GPU",
    "MOTHERBOARD",
    "RAM",
    "STORAGE",
    "PSU",
    "COOLING",
    "CASE",
    "OTHER",
  ];
function categoryColorClass(e) {
  return "pn-cat-" + (CATEGORY_META[e] ? e : "OTHER");
}
function categoryChipClass(e) {
  return "chip pn-cat-chip " + categoryColorClass(e);
}
function categoryChip(e) {
  return '<span class="' + categoryChipClass(e) + '">' + escHtml(e) + "</span>";
}
function normalizeSource(e) {
  if (!e) return { source: "OTHER", sourceDetail: "" };
  if (SOURCES.includes(e)) return { source: e, sourceDetail: "" };
  const t = String(e).trim().toLowerCase(),
    a = {
      kupujemprodajem: "KP",
      kp: "KP",
      "facebook marketplace": "FACEBOOK_MARKETPLACE",
      facebook: "FACEBOOK_MARKETPLACE",
      "flea market": "FLEA_MARKET",
      buvljak: "FLEA_MARKET",
      "estate lot": "PARTS_LOT",
      "parts lot": "PARTS_LOT",
      "local trade": "FRIEND",
      friend: "FRIEND",
      shop: "SHOP",
      store: "SHOP",
    }[t];
  if (!a) return { source: "OTHER", sourceDetail: e };
  const r = t === a.replace(/_/g, " ").toLowerCase();
  return { source: a, sourceDetail: r ? "" : e };
}
const STATUS_LABEL = (e) => e.replace(/_/g, " "),
  PROJECT_STATUS_META = {
    PLANNING: { chip: "chip-muted" },
    BUILDING: { chip: "chip-amber" },
    TESTING: { chip: "chip-amber-outline" },
    COMPLETED: { chip: "chip-green-outline" },
    LISTED: {
      chip: "chip-blue",
    },
    SOLD: { chip: "chip-green" },
    PERSONAL: { chip: "chip-muted" },
    ABANDONED: { chip: "chip-red-outline" },
  },
  PROJECT_PURPOSE_META = {
    FLIP: { chip: "chip-blue-outline" },
    PERSONAL: { chip: "chip-muted" },
    FAMILY_GIFT: { chip: "chip-green-outline" },
    CLIENT: { chip: "chip-amber-outline" },
    TEST_BENCH: { chip: "chip-muted" },
  },
  INVENTORY_STATUS_META = {
    INCOMING: { chip: "chip-blue-outline" },
    IN_STORAGE: { chip: "chip-muted" },
    IN_BUILD: {
      chip: "chip-amber",
    },
    IN_RIG: { chip: "chip-amber-outline" },
    INSTALLED: { chip: "chip-green-outline" },
    LISTED: { chip: "chip-blue" },
    SOLD: { chip: "chip-green" },
    REPAIR: { chip: "chip-red-outline" },
    PERSONAL: { chip: "chip-muted" },
  },
  CONDITION_META = {
    WORKING: {
      chip: "chip-green-outline",
    },
    UNTESTED: { chip: "chip-muted" },
    FAULTY: { chip: "chip-red-outline" },
    REPAIRED: { chip: "chip-blue" },
    DEAD: { chip: "chip-red" },
  };
const TIER_NAMES = [
    "POOR",
    "COMMON",
    "UNCOMMON",
    "RARE",
    "EPIC",
    "LEGENDARY",
    "ARTIFACT",
  ],
  CPU_TIER_THRESHOLDS = [
    { tier: "POOR", max: 29 },
    { tier: "COMMON", max: 44 },
    { tier: "UNCOMMON", max: 59 },
    { tier: "RARE", max: 74 },
    { tier: "EPIC", max: 87 },
    { tier: "LEGENDARY", max: 96 },
    { tier: "ARTIFACT", max: 100 },
  ],
  GPU_TIER_THRESHOLDS = [
    { tier: "POOR", max: 5 },
    { tier: "COMMON", max: 10 },
    { tier: "UNCOMMON", max: 24 },
    { tier: "RARE", max: 44 },
    { tier: "EPIC", max: 69 },
    { tier: "LEGENDARY", max: 94 },
    { tier: "ARTIFACT", max: 100 },
  ],
  MOBO_TIER_THRESHOLDS = [
    { tier: "POOR", max: 29 },
    { tier: "COMMON", max: 44 },
    { tier: "UNCOMMON", max: 59 },
    { tier: "RARE", max: 74 },
    { tier: "EPIC", max: 87 },
    { tier: "LEGENDARY", max: 96 },
    { tier: "ARTIFACT", max: 100 },
  ],
  STORAGE_TIER_THRESHOLDS = [
    { tier: "POOR", max: 29 },
    { tier: "COMMON", max: 44 },
    { tier: "UNCOMMON", max: 59 },
    { tier: "RARE", max: 74 },
    { tier: "EPIC", max: 87 },
    { tier: "LEGENDARY", max: 96 },
    { tier: "ARTIFACT", max: 100 },
  ],
  RAM_TIER_THRESHOLDS = [
    { tier: "POOR", max: 29 },
    { tier: "COMMON", max: 44 },
    { tier: "UNCOMMON", max: 59 },
    { tier: "RARE", max: 74 },
    { tier: "EPIC", max: 87 },
    { tier: "LEGENDARY", max: 96 },
    { tier: "ARTIFACT", max: 100 },
  ],
  PN_GEAR_TIERS = TIER_NAMES,
  PN_RIG_WEIGHTS = { gpu: 0.55, cpu: 0.3, motherboard: 0.15 },
  HardwareCatalog = {
    status: "loading",
    cpus: [],
    gpus: [],
    boards: [],
    ramFamilies: [],
    ramSupported: null,
    storage: [],
    storageAliasIndex: {},
    storageAliasPrefixes: [],
    nvmeRegistryMeta: null,
    error: null,
  };
globalThis.PN_GEAR_TIERS = PN_GEAR_TIERS;
globalThis.HardwareCatalog = HardwareCatalog;
function pnNorm(e) {
  return String(e || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}
function tierFromScore(score, thresholds) {
  for (let i = 0; i < thresholds.length; i++) {
    if (score <= thresholds[i].max) return i;
  }
  return thresholds.length - 1;
}
function pnTier(e) {
  return null == e
    ? null
    : PN_GEAR_TIERS[clamp(e, 0, PN_GEAR_TIERS.length - 1)];
}
function pnTierClass(e) {
  return "pn-tier-" + (e ? String(e).toLowerCase() : "unrated");
}
function pnTierLabel(e) {
  return e || "UNRATED";
}
function pnNumOrDash(e) {
  return null == e || "" === e || isNaN(e) ? "—" : e;
}
function cpuGearTier(e) {
  if (!e || e.availability_status === "DOCUMENTED_UNRELEASED") return null;
  const raw = null != e.overall ? e.overall : e.pn_score,
    overall = Number(raw);
  return Number.isFinite(overall)
    ? tierFromScore(overall, CPU_TIER_THRESHOLDS)
    : null;
}
function gpuGearTier(e) {
  if (e.availability_status === "DOCUMENTED_UNRELEASED") return null;
  const overall = Number(e.overall) || Number(e.pn_score) || 0;
  return tierFromScore(overall, GPU_TIER_THRESHOLDS);
}
function motherboardGearTier(e) {
  if (e.availability_status === "DOCUMENTED_UNRELEASED") return null;
  const overall = Number(e.overall) || Number(e.pn_score) || 0;
  return tierFromScore(overall, MOBO_TIER_THRESHOLDS);
}
function storageGearTier(e) {
  if (e.availability_status === "DOCUMENTED_UNRELEASED") return null;
  if (null == e.overall_score && null == e.overall) return null;
  const overall = Number(e.overall_score) || Number(e.overall) || 0;
  return tierFromScore(overall, STORAGE_TIER_THRESHOLDS);
}
function ramInterpolatedScore(e, t) {
  const a = Object.keys(t)
    .map(Number)
    .sort((e, t) => e - t);
  if (e <= a[0]) return t[a[0]];
  if (e >= a[a.length - 1]) return t[a[a.length - 1]];
  const r = a.findIndex((t) => t >= e),
    n = a[r - 1],
    s = a[r];
  return t[n] + ((e - n) / (s - n)) * (t[s] - t[n]);
}
function ramRating(e) {
  e = e || {};
  const t =
      Number(e.totalCapacity) ||
      Number(e.moduleCount || 0) * Number(e.perModuleCapacity || 0),
    a = Number(e.speed) || 0,
    r = Number(e.casLatency) || 0,
    n = Number(e.moduleCount) || 0,
    s = { 4: 10, 8: 35, 12: 50, 16: 75, 24: 85, 32: 100, 48: 100 },
    l = {
      2133: 20,
      2400: 30,
      2666: 40,
      2800: 45,
      2933: 50,
      3000: 55,
      3200: 65,
      3333: 70,
      3466: 74,
      3600: 80,
      3733: 84,
      3800: 87,
      4000: 90,
      4133: 92,
      4266: 94,
      4400: 96,
      4600: 97,
      4800: 98,
      5000: 100,
      5200: 100,
      5600: 100,
      6000: 100,
      6400: 100,
      7200: 100,
    },
    o = t ? ramInterpolatedScore(t, s) : 0,
    i = a ? ramInterpolatedScore(a, l) : 0,
    c = a && r ? (r * 2e3) / a : null,
    d =
      null == c
        ? 0
        : c > 15
          ? 20
          : c > 13
            ? 35
            : c > 11
              ? 50
              : c > 10
                ? 65
                : c > 9
                  ? 80
                  : c >= 8
                    ? 90
                    : 100,
    u = 1 === n ? 40 : 2 === n ? 100 : 4 === n ? 90 : 0,
    p = Math.round(0.35 * o + 0.25 * i + 0.25 * d + 0.15 * u),
    m =
      p < 30
        ? 0
        : p < 45
          ? 1
          : p < 60
            ? 2
            : p < 75
              ? 3
              : p < 88
                ? 4
                : p < 97
                  ? 5
                  : 6;
  return {
    capacityScore: Math.round(o),
    speedScore: Math.round(i),
    latencyScore: Math.round(d),
    channelScore: u,
    latencyNs: null == c ? null : Number(c.toFixed(2)),
    overall: p,
    tierIndex: m,
    tier: pnTier(m),
  };
}
function ramConfigText(e) {
  return e && e.moduleCount && e.perModuleCapacity
    ? e.moduleCount + "×" + e.perModuleCapacity + "GB"
    : "";
}
const INVENTORY_RAM_CAPACITIES = [2, 4, 8, 16, 24, 32, 48, 64, 96, 128],
  INVENTORY_RAM_MODULE_COUNTS = [1, 2, 4],
  INVENTORY_RAM_MODULE_CAPACITIES = [4, 8, 16, 32, 48, 64],
  INVENTORY_RAM_SPEEDS = [
    1600, 1866, 2133, 2400, 2666, 2933, 3000, 3200, 3600, 4800, 5200, 5600,
    6000, 6400, 7200,
  ],
  INVENTORY_RAM_CAS_LATENCIES = [
    10, 11, 12, 13, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24, 26, 28, 30, 32,
    34, 36, 38, 40, 42,
  ],
  INVENTORY_RAM_VOLTAGES = ["1.2V", "1.25V", "1.35V", "1.5V", "1.8V"],
  INVENTORY_RAM_CAS_OPTIONS = {
    DDR4: [
      13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40,
    ],
    DDR5: [
      28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 52, 54, 56, 58, 60, 62,
      64,
    ],
  };
function inventoryRamNumber(e) {
  const t = Number(e);
  return Number.isFinite(t) && t > 0 ? t : null;
}
function inventoryRamModuleOptions(e) {
  const a = INVENTORY_RAM_MODULE_COUNTS.map(
    (e) =>
      '<option value="' +
      e +
      '"' +
      (String(e) === t ? " selected" : "") +
      ">" +
      e +
      " MODULE" +
      (e === 1 ? "" : "S") +
      "</option>",
  ).join("");
  return (
    '<option value="">— select module count —</option>' +
    a +
    '<option value="CUSTOM">CUSTOM</option>'
  );
}
function detectInventoryRamDetails(e, t) {
  const a = String(e || "").toUpperCase(),
    r = {},
    n = a.match(/\bDDR\s*([2345])\b/);
  n && (r.ramType = "DDR" + n[1]);
  const s = a.match(/\b(\d{1,2})\s*[X×]\s*(\d{1,3})(?:\s*GB)?\b/);
  if (s) {
    ((r.moduleCount = Number(s[1])),
      (r.moduleCapacity = Number(s[2])),
      (r.totalCapacity = r.moduleCount * r.moduleCapacity));
  } else {
    const e = a.match(/\b(\d{1,3})\s*GB\b/);
    e && (r.totalCapacity = Number(e[1]));
  }
  const l =
    a.match(/\b(\d{3,5})\s*(?:MHZ|MT\/?S|MTPS)\b/) ||
    a.match(/\bDDR[2345][\s-]+(\d{3,5})\b/);
  l && (r.ramSpeedMTs = Number(l[1]));
  const o = a.match(/\bCL\s*(\d{1,2})\b/) || a.match(/\bCAS\s*(\d{1,2})\b/);
  o && (r.casLatency = Number(o[1]));
  const i = a.match(/\b(\d\.\d+)\s*V\b/);
  i && (r.voltage = i[1] + "V");
  const c = a.match(/\b(?:XMP|EXPO)\s*(?:3\.0)?\b/);
  c && (r.xmp = true);
  const u = a.match(/\b(?:RGB|ARGB)\b/);
  u && (r.rgb = true);
  if (t) {
    !r.ramType &&
      /^DDR[2345]$/.test(String(t.technology || "").toUpperCase()) &&
      (r.ramType = String(t.technology).toUpperCase());
    const e = Array.isArray(t.kits) ? t.kits : [],
      k =
        e.find(
          (e) => e.partNumber && a.includes(String(e.partNumber).toUpperCase()),
        ) || (1 === e.length ? e[0] : null);
    if (k) {
      (r.totalCapacity || (r.totalCapacity = inventoryRamNumber(k.capacity)),
        r.moduleCount || (r.moduleCount = inventoryRamNumber(k.sticks)),
        r.totalCapacity &&
          r.moduleCount &&
          !r.moduleCapacity &&
          (r.moduleCapacity = r.totalCapacity / r.moduleCount),
        r.ramSpeedMTs || (r.ramSpeedMTs = inventoryRamNumber(k.speed)),
        r.casLatency || (r.casLatency = inventoryRamNumber(k.cas)),
        r.voltage || (r.voltage = k.voltage || null),
        r.partNumber || (r.partNumber = k.partNumber || null),
        null == r.matchedKit &&
          k.sticks &&
          (r.matchedKit = Number(k.sticks) > 1),
        null == r.xmp && null != k.xmp && (r.xmp = !!k.xmp),
        null == r.expo && null != k.expo && (r.expo = !!k.expo));
    }
    null == r.rgb && null != t.rgb && (r.rgb = !!t.rgb);
  }
  return r;
}
function inventoryRamDetails(e) {
  if (!e || "RAM" !== e.category) return null;
  const t = e.ram && "object" == typeof e.ram ? e.ram : {},
    a = {
      ramType: e.ramType || t.technology || null,
      totalCapacity:
        inventoryRamNumber(e.totalCapacity) ||
        inventoryRamNumber(t.totalCapacity),
      moduleCount:
        inventoryRamNumber(e.moduleCount) || inventoryRamNumber(t.moduleCount),
      moduleCapacity:
        inventoryRamNumber(e.moduleCapacity) ||
        inventoryRamNumber(t.perModuleCapacity),
      ramSpeedMTs:
        inventoryRamNumber(e.ramSpeedMTs) ||
        inventoryRamNumber(e.ramSpeedMHz) ||
        inventoryRamNumber(t.speed),
      casLatency:
        inventoryRamNumber(e.casLatency) || inventoryRamNumber(t.casLatency),
      voltage: e.voltage || t.voltage || null,
      partNumber: e.partNumber || t.partNumber || null,
      matchedKit:
        null != e.matchedKit
          ? e.matchedKit
          : null != t.matchedKit
            ? t.matchedKit
            : null,
      rgb: null != e.rgb ? e.rgb : null != t.rgb ? t.rgb : null,
      xmp: null != e.xmp ? e.xmp : null != t.xmp ? t.xmp : null,
      expo: null != e.expo ? e.expo : null != t.expo ? t.expo : null,
    };
  !a.moduleCount &&
    a.totalCapacity &&
    a.moduleCapacity &&
    0 === a.totalCapacity % a.moduleCapacity &&
    (a.moduleCount = a.totalCapacity / a.moduleCapacity);
  !a.moduleCapacity &&
    a.totalCapacity &&
    a.moduleCount &&
    0 === a.totalCapacity % a.moduleCount &&
    (a.moduleCapacity = a.totalCapacity / a.moduleCount);
  return Object.values(a).some((e) => null != e) ? a : null;
}
function inventoryRamSummary(e) {
  const t = inventoryRamDetails(e);
  if (!t) return "";
  const a = ((e.manufacturer || "") + " " + (e.model || "")).toUpperCase(),
    r = [];
  return (
    t.ramType && !a.includes(t.ramType) && r.push(t.ramType),
    t.ramSpeedMTs && r.push(t.ramSpeedMTs + " MT/s"),
    t.casLatency && r.push("CL" + t.casLatency),
    t.totalCapacity &&
      r.push(
        t.totalCapacity +
          "GB" +
          (t.moduleCount && t.moduleCapacity
            ? " (" + t.moduleCount + "×" + t.moduleCapacity + "GB)"
            : ""),
      ),
    r.join(" · ")
  );
}
function isStorageSlot(e) {
  return STORAGE_SLOT_KEYS.includes(e);
}
function catalogEntriesForSlot(e) {
  return "CPU" === e
    ? HardwareCatalog.cpus
    : "GPU" === e
      ? HardwareCatalog.gpus
      : "MOBO" === e
        ? HardwareCatalog.boards
        : "RAM" === e
          ? HardwareCatalog.ramFamilies
          : isStorageSlot(e)
            ? HardwareCatalog.storage
            : [];
}
function pnLabelMatches(label, tokens) {
  return tokens.every((tok) => label.includes(tok));
}
function catalogLabels(e) {
  if (e._pnLabelsCache) return e._pnLabelsCache;
  const l = [(e.brand || "") + " " + (e.model || e.series || "")]
    .concat(Array.isArray(e.aliases) ? e.aliases : [])
    .map(pnNorm)
    .filter((e, t, a) => e && a.indexOf(e) === t);
  return (
    Object.defineProperty(e, "_pnLabelsCache", {
      value: l,
      enumerable: !1,
      configurable: !0,
    }),
    l
  );
}
function storageAliasCandidates(t) {
  const k = pnNorm(t);
  if (!k) return [];
  const idx = HardwareCatalog.storageAliasIndex || {};
  if (idx[k] && idx[k].length) return idx[k];
  const pre = HardwareCatalog.storageAliasPrefixes || [];
  let out = [];
  pre.forEach((p) => {
    p.prefix &&
      0 === k.indexOf(p.prefix) &&
      (out = out.concat(p.entries || []));
  });
  return out;
}
function catalogSearch(e, t, a) {
  const r = pnNorm(t);
  if (r.length < 2) return [];
  const s = null == a ? 12 : a;
  if (isStorageSlot(e)) {
    const aliasHits = storageAliasCandidates(t);
    if (aliasHits.length) return aliasHits.slice(0, s);
  }
  const tokens = r.split(" ").filter(Boolean),
    n = catalogEntriesForSlot(e);
  return n
    .filter((e) => "DOCUMENTED_UNRELEASED" !== e.availability_status)
    .map((e) => {
      const t = catalogLabels(e);
      return { item: e, label: t[0] || "", labels: t };
    })
    .filter((e) => e.labels.some((e) => pnLabelMatches(e, tokens)))
    .sort(
      (e, t) =>
        (e.labels.some((e) => e.startsWith(r)) ? 0 : 1) -
          (t.labels.some((e) => e.startsWith(r)) ? 0 : 1) ||
        e.label.localeCompare(t.label),
    )
    .slice(0, s)
    .map((e) => e.item);
}
function catalogSearchAll(t) {
  const r = pnNorm(t);
  if (r.length < 2) return [];
  const tokens = r.split(" ").filter(Boolean),
    cats = [
      ["CPU", HardwareCatalog.cpus],
      ["GPU", HardwareCatalog.gpus],
      ["MOTHERBOARD", HardwareCatalog.boards],
      ["RAM", HardwareCatalog.ramFamilies],
      ["STORAGE", HardwareCatalog.storage],
    ];
  let out = [];
  cats.forEach((p) => {
    const cat = p[0],
      list = p[1];
    (list || []).forEach((item) => {
      if ("DOCUMENTED_UNRELEASED" === item.availability_status) return;
      const labels = catalogLabels(item),
        label = labels[0] || "";
      labels.some((e) => pnLabelMatches(e, tokens)) &&
        out.push({ cat: cat, item: item, label: label, labels: labels });
    });
  });
  return out
    .sort(
      (e, t) =>
        (e.labels.some((e) => e.startsWith(r)) ? 0 : 1) -
          (t.labels.some((e) => e.startsWith(r)) ? 0 : 1) ||
        e.label.localeCompare(t.label),
    )
    .slice(0, 10);
}
function catalogKey(e, t) {
  return e + ":" + pnNorm((t.brand || "") + " " + t.model);
}
function catalogTier(e, t) {
  return "CPU" === e
    ? cpuGearTier(t)
    : "GPU" === e
      ? gpuGearTier(t)
      : "MOBO" === e
        ? motherboardGearTier(t)
        : isStorageSlot(e)
          ? storageGearTier(t)
          : null;
}
/* Performance /100 for a catalog entry. Category modules (PSU, case, cooler) override this the same way
   they override catalogTier. Returns null when the entry exists but has no assessment. */
function catalogPerformance(e, t) {
  if (!t) return null;
  if ("CPU" === e) {
    const v = t.overall;
    return null != v && Number.isFinite(Number(v)) ? Number(v) : null;
  }
  return isStorageSlot(e) ? Number(t.overall_score != null ? t.overall_score : t.overall) || 0 : Number(t.overall) || 0;
}
function catalogFind(e, t) {
  const a = pnNorm(t);
  if (!a) return null;
  if (isStorageSlot(e)) {
    const hits = storageAliasCandidates(t);
    if (1 === hits.length) return hits[0];
  }
  const r = catalogEntriesForSlot(e).filter(
    (t) => "DOCUMENTED_UNRELEASED" !== t.availability_status,
  );
  return (
    r.find(
      (e) => catalogLabels(e).includes(a) || pnNorm(e.model || e.series) === a,
    ) ||
    r.find((e) =>
      [pnNorm(e.model || e.series)]
        .concat(catalogLabels(e).slice(1))
        .some(
          (e) => a === e || a.endsWith(" " + e) || a.includes(" " + e + " "),
        ),
    ) ||
    null
  );
}
function pnConfidenceLabel(c) {
  return "ESTIMATED-HIGH" === c
    ? "Est. High"
    : "ESTIMATED-MEDIUM" === c
      ? "Est. Medium"
      : "ESTIMATED-LOW" === c
        ? "Est. Low"
        : null;
}
function pnConfidenceBadge(t) {
  const label = pnConfidenceLabel(t.rating_confidence);
  if (!label) return "";
  const title = t.rating_basis
    ? ' title="' + String(t.rating_basis).replace(/"/g, "&quot;") + '"'
    : "";
  return (
    '<span class="pn-meta-pill pn-confidence-pill"' +
    title +
    "><span>Rating</span><b>" +
    label +
    "</b></span>"
  );
}
function renderCatalogMeta(e, t, a) {
  const r =
      "RAM" === e
        ? ramRating(a && a.ram)
        : {
            overall: isStorageSlot(e) ? t.overall_score : t.overall,
            tier: pnTier(catalogTier(e, t)),
          },
    n =
      '<span class="pn-meta-pill pn-performance-pill"><span>Performance</span><b>' +
      pnNumOrDash(r.overall) +
      "</b></span>",
    s =
      '<span class="pn-meta-pill pn-tier-pill ' +
      pnTierClass(r.tier) +
      '"><span>Tier</span><b>' +
      pnTierLabel(r.tier) +
      "</b></span>",
    c = isStorageSlot(e) ? pnConfidenceBadge(t) : "",
    l =
      "CPU" === e
        ? '<span class="pn-meta-detail">Gaming ' +
          pnNumOrDash(t.gaming) +
          " · Workstation " +
          pnNumOrDash(t.workstation) +
          "</span>"
        : "GPU" === e
          ? ""
          : "MOBO" === e
            ? '<span class="pn-meta-detail">' +
              motherboardCatalogSummary(t) +
              "</span>"
            : "STORAGE" === e
              ? '<span class="pn-meta-detail">' +
                (t.drive_type || "—") +
                " · Boot " +
                pnNumOrDash(t.boot_suitability) +
                " · Gaming " +
                pnNumOrDash(t.gaming_suitability) +
                "</span>"
              : isStorageSlot(e)
                ? '<span class="pn-meta-detail">' +
                  (t.drive_type || "—") +
                  " · Secondary " +
                  pnNumOrDash(t.secondary_suitability) +
                  " · Bulk " +
                  pnNumOrDash(t.bulk_suitability) +
                  " · Archive " +
                  pnNumOrDash(t.archive_suitability) +
                  "</span>"
                : '<span class="pn-meta-detail">Capacity ' +
                  r.capacityScore +
                  " · Speed " +
                  r.speedScore +
                  " · Latency " +
                  r.latencyScore +
                  " · Channel " +
                  r.channelScore +
                  (null != r.latencyNs ? " · " + r.latencyNs + "ns" : "") +
                  "</span>";
  return '<div class="rig-catalog-meta">' + n + s + c + l + "</div>";
}
function pnTokens(e) {
  const n = pnNorm(e);
  return n ? n.split(" ").filter(Boolean) : [];
}
function pnTokenSubsequence(big, small) {
  if (!small.length || small.length > big.length) return !1;
  for (let i = 0; i <= big.length - small.length; i++) {
    let ok = !0;
    for (let j = 0; j < small.length; j++) {
      if (big[i + j] !== small[j]) {
        ok = !1;
        break;
      }
    }
    if (ok) return !0;
  }
  return !1;
}
function pnFamilyTokensMatch(seriesText, familyText) {
  const sk = pnTokens(seriesText),
    fk = pnTokens(familyText);
  if (!sk.length || !fk.length) return !1;
  return pnTokenSubsequence(sk, fk) || pnTokenSubsequence(fk, sk);
}
function storageCatalogIdentity(e) {
  return pnNorm(
    (e.brand || "") +
      " " +
      (e.series || e.model || "") +
      " " +
      (e.capacity_gb || ""),
  );
}
function mergeStorageCatalog(scored, recognition) {
  const seen = new Set(scored.map(storageCatalogIdentity));
  return scored.concat(
    recognition.filter((e) => {
      const k = storageCatalogIdentity(e);
      return k && !seen.has(k) && (seen.add(k), !0);
    }),
  );
}
function buildStorageAliasIndex(entries, registry) {
  const idx = {},
    prefixes = [];
  const byBrandSeries = {};
  entries.forEach((e) => {
    const bk = pnNorm(e.brand || "");
    (byBrandSeries[bk] = byBrandSeries[bk] || []).push(e);
  });
  const findFamilyEntries = (brand, family, capacityGb) => {
    const bk = pnNorm(brand),
      pool = byBrandSeries[bk] || [];
    return pool.filter((e) => {
      if (!pnFamilyTokensMatch(e.series || "", family)) return !1;
      return null == capacityGb || Number(e.capacity_gb) === Number(capacityGb);
    });
  };
  ((registry && registry.aliases) || []).forEach((al) => {
    let hits = [];
    (al.families || []).forEach((fam) => {
      hits = hits.concat(findFamilyEntries(al.brand, fam, al.capacity_gb));
    });
    if (!hits.length) return;
    const seen = new Set();
    hits = hits.filter((e) => {
      const k = pnNorm((e.brand || "") + " " + e.model);
      return seen.has(k) ? !1 : (seen.add(k), !0);
    });
    if ("prefix" === al.alias_type) {
      const p = pnNorm(al.match);
      p && prefixes.push({ prefix: p, entries: hits });
    } else {
      const k = pnNorm(al.match);
      if (!k) return;
      idx[k] = (idx[k] || []).concat(hits);
    }
  });
  return { index: idx, prefixes: prefixes };
}
async function loadHardwareCatalog() {
  try {
    const [e, t, a, r, n] = await Promise.all([
      fetch("profitnode_hardware_ratings_v1.json").then((e) => {
        if (!e.ok) throw Error("CPU/GPU catalog HTTP " + e.status);
        return e.json();
      }),
      fetch("profitnode_motherboard_catalog_v1.json").then((e) => {
        if (!e.ok) throw Error("motherboard catalog HTTP " + e.status);
        return e.json();
      }),
      fetch("profitnode_ram_catalog_v1.json").then((e) => {
        if (!e.ok) throw Error("RAM catalog HTTP " + e.status);
        return e.json();
      }),
      fetch("profitnode_storage_catalog_v1.json").then((e) => {
        if (!e.ok) throw Error("storage catalog HTTP " + e.status);
        return e.json();
      }),
      fetch("profitnode_nvme_registry_v1.json")
        .then((e) => {
          if (!e.ok) throw Error("NVMe registry HTTP " + e.status);
          return e.json();
        })
        .catch(
          (e) => (
            console.warn(
              "PROFITNODE: NVMe recognition registry unavailable",
              e,
            ),
            null
          ),
        ),
    ]);
    ((HardwareCatalog.cpus = (e.cpus || []).map((c) =>
      Object.assign({}, c, { pn_tier: cpuGearTier(c) }),
    )),
      (HardwareCatalog.gpus = (e.gpus || []).map((g) =>
        Object.assign({}, g, { pn_tier: gpuGearTier(g) }),
      )),
      (HardwareCatalog.boards = (t.boards || []).map((b) =>
        Object.assign({}, b, { pn_tier: motherboardGearTier(b) }),
      )),
      (HardwareCatalog.ramFamilies = (a.families || []).map((e) =>
        Object.assign(
          { model: e.series, technology: "DDR4", pn_tier: ramRating(e).tier },
          e,
        ),
      )),
      (HardwareCatalog.ramSupported = a.supported || null));
    const scored = (r.entries || []).map((e) =>
        Object.assign(
          { overall: e.overall_score, pn_tier: storageGearTier(e) },
          e,
        ),
      ),
      recognitionOnly =
        n && Array.isArray(n.models)
          ? n.models.map((e) =>
              Object.assign(
                { overall: e.overall_score, pn_tier: storageGearTier(e) },
                e,
              ),
            )
          : [];
    HardwareCatalog.storage = mergeStorageCatalog(scored, recognitionOnly);
    const built = buildStorageAliasIndex(HardwareCatalog.storage, n);
    ((HardwareCatalog.storageAliasIndex = built.index),
      (HardwareCatalog.storageAliasPrefixes = built.prefixes),
      (HardwareCatalog.nvmeRegistryMeta = n
        ? {
            familyCountNew: n.family_count_new,
            modelCountNew: n.model_count_new,
            aliasCount: n.alias_count,
          }
        : null),
      (HardwareCatalog.status = "ready"),
      (HardwareCatalog.error = null));
  } catch (e) {
    ((HardwareCatalog.status = "error"),
      (HardwareCatalog.error = e && e.message ? e.message : String(e)));
  }
  return HardwareCatalog;
}
function clamp(e, t, a) {
  return Math.max(t, Math.min(a, e));
}
const RSD_TO_EUR_RATE = 1 / PN_FX.EUR_RSD;
function rsdToEur(e) {
  return e * RSD_TO_EUR_RATE;
}
function eurToRsd(e) {
  return e * PN_FX.EUR_RSD;
}
function rsdToDisplayValue(e) {
  const t = displayCurrency();
  return "EUR" === t ? rsdToEur(e) : e;
}
function displayValueToRsd(e) {
  const t = displayCurrency(),
    a =
      "function" == typeof parseMoneyInput
        ? parseMoneyInput(e)
        : Number(e) || 0;
  return "EUR" === t ? eurToRsd(a) : a;
}
function formatMoney(e) {
  if (null == e || isNaN(e)) return "—";
  const t = displayCurrency(),
    a = e < 0 ? "-" : "",
    r = Math.abs(rsdToDisplayValue(e));
  return "EUR" === t
    ? a +
        "€" +
        r.toLocaleString("en-IE", {
          minimumFractionDigits: Number.isInteger(Math.round(r * 100) / 100)
            ? 0
            : 2,
          maximumFractionDigits: 2,
        })
    : a +
        r
          .toLocaleString("en-US", { maximumFractionDigits: 0 })
          .replace(/,/g, ".") +
        " RSD";
}
function formatMoneyInput(e) {
  if (null == e || isNaN(e)) return "";
  const t = displayCurrency(),
    a = e < 0 ? "-" : "",
    r = Math.abs(rsdToDisplayValue(e));
  return "EUR" === t
    ? a +
        r.toLocaleString("en-IE", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })
    : a +
        r
          .toLocaleString("en-US", { maximumFractionDigits: 0 })
          .replace(/,/g, ".");
}
function money(e, t) {
  if (null == e || isNaN(e)) return "--";
  const a = e < 0 ? "-" : "",
    r = Math.abs(e);
  const eurOpts = { minimumFractionDigits: 2, maximumFractionDigits: 2 };
  const rsdOpts = { maximumFractionDigits: 0 };
  return "EUR" === t
    ? a + "€" + r.toLocaleString("en-IE", eurOpts)
    : a + r.toLocaleString("en-US", rsdOpts).replace(/,/g, ".") + " RSD";
}
function convert(e, t, a) {
  if ((t = t || "RSD") === (a = a || "RSD")) return e;
  return (e * (EXCHANGE_RATES[t] ?? 1)) / (EXCHANGE_RATES[a] ?? 1);
}
function pct(e) {
  return null == e || isNaN(e) ? "—" : (e >= 0 ? "+" : "") + e.toFixed(1) + "%";
}
function compactMoney(e) {
  if (null == e || isNaN(e)) return "—";
  const t = displayCurrency(),
    a = Math.abs(rsdToDisplayValue(e)),
    r = e < 0 ? "-" : "",
    n = "EUR" === t ? "€" : "",
    s = "EUR" === t ? "" : " RSD";
  return a >= 1e6
    ? r + n + (a / 1e6).toFixed(1) + "M" + s
    : a >= 1e3
      ? r + n + (a / 1e3).toFixed(1) + "K" + s
      : formatMoney(e);
}
function fmtDate(e, t) {
  if (!e) return "—";
  const a = new Date(e + "T00:00:00");
  return isNaN(a)
    ? "—"
    : "stamp" === t
      ? a
          .toLocaleDateString("en-US", { month: "short", day: "2-digit" })
          .toUpperCase()
      : "short" === t
        ? a.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
        : "input" === t
          ? e
          : a.toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            });
}
function todayISO() {
  const e = new Date(),
    t = e.getFullYear(),
    a = String(e.getMonth() + 1).padStart(2, "0"),
    r = String(e.getDate()).padStart(2, "0");
  return t + "-" + a + "-" + r;
}
function nowISO() {
  return new Date().toISOString();
}
function parseMoneyInput(e) {
  if ("number" == typeof e) return Number.isFinite(e) ? e : 0;
  let t = String(null == e ? "" : e)
    .trim()
    .replace(/\s+/g, "")
    .replace(/(?:RSD|EUR|€|дин\.?)/gi, "");
  if (!t) return 0;
  const a = t.lastIndexOf(","),
    r = t.lastIndexOf("."),
    n = Math.max(a, r);
  if (a >= 0 && r >= 0)
    t =
      t.slice(0, n).replace(/[.,]/g, "") +
      "." +
      t.slice(n + 1).replace(/[.,]/g, "");
  else if (n >= 0) {
    const e = t.length - n - 1,
      a = t.slice(0, n).replace(/[.,]/g, ""),
      s = t.slice(n + 1).replace(/[.,]/g, "");
    t = 3 === e && /^[-+]?\d{1,3}$/.test(a) ? a + s : a + "." + s;
  }
  t = t.replace(/[^0-9+\-.]/g, "");
  const s = Number(t);
  return Number.isFinite(s) ? s : 0;
}
function escAttr(e) {
  return String(null == e ? "" : e)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}
function escHtml(e) {
  return String(null == e ? "" : e)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
const Calc = {
    savings: (e, t) => e - t,
    discountPct: (e, t) => (e > 0 ? ((e - t) / e) * 100 : 0),
    profit: (e, t) => e - t,
    roi: (e, t) => (t > 0 ? (e / t) * 100 : 0),
    profitMargin: (e, t) => (t > 0 ? (e / t) * 100 : 0),
    daysHeld: (e, t) => {
      if (!e || !t) return null;
      const a = new Date(e + "T00:00:00"),
        r = new Date(t + "T00:00:00");
      return Math.max(0, Math.round((r - a) / 864e5));
    },
  },
  STORAGE_KEY = "profitnode_ledger_v1",
  LEGACY_STORAGE_KEY = "shadezy_ledger_v1",
  PN_LEDGER_SCHEMA_VERSION = 7;
function emptyLedger() {
  return {
    meta: {
      seeded: !1,
      displayCurrency: "RSD",
      schemaVersion: PN_LEDGER_SCHEMA_VERSION,
    },
    projects: [],
    inventory: [],
    deals: [],
    sales: [],
    timeline: [],
    plans: [],
    repairs: [],
    rigs: [],
    roadTo: [],
    quests: [],
    goodwillCampaigns: [],
    goodwillDonors: [],
    goodwillDonations: [],
    goodwillRigs: [],
    goodwillCandidates: [],
    myRig: null,
    mail: [],
    treasury: {
      settings: {
        baseCurrency: "EUR",
        usdToEur: 0.92,
        rsdToEur: 0.00851,
        fortressFloor: 500,
      },
      balances: [],
      obligations: [],
      pendingAssets: [],
      incomes: [],
      snapshots: [],
      flows: [],
    },
  };
}
function normalizeTreasury(e) {
  const t = emptyLedger().treasury,
    a = e && "object" == typeof e ? e : {};
  return {
    settings: Object.assign({}, t.settings, a.settings || {}),
    balances: Array.isArray(a.balances) ? a.balances : [],
    obligations: Array.isArray(a.obligations) ? a.obligations : [],
    pendingAssets: Array.isArray(a.pendingAssets) ? a.pendingAssets : [],
    incomes: Array.isArray(a.incomes) ? a.incomes : [],
    snapshots: Array.isArray(a.snapshots) ? a.snapshots : [],
    flows: Array.isArray(a.flows) ? a.flows : [],
  };
}
function migrateSources(e) {
  ["inventory", "deals"].forEach((t) => {
    (e[t] || []).forEach((e) => {
      if (!SOURCES.includes(e.source)) {
        const t = normalizeSource(e.source);
        ((e.source = t.source),
          t.sourceDetail &&
            !e.sourceDetail &&
            (e.sourceDetail = t.sourceDetail));
      }
    });
  });
}
const PN_LEDGER_MIGRATIONS = {
  1: (e) => {
    [
      "projects",
      "inventory",
      "deals",
      "sales",
      "timeline",
      "plans",
      "repairs",
      "rigs",
    ].forEach((t) => {
      Array.isArray(e[t]) || (e[t] = []);
    });
    ((e.treasury = normalizeTreasury(e.treasury)), migrateSources(e));
  },
  2: (e) => {
    (e.inventory || []).forEach((e) => {
      if (null != e.driveHealthPercent && "" !== e.driveHealthPercent) {
        const t = Number(e.driveHealthPercent);
        e.driveHealthPercent = Number.isFinite(t) ? clamp(t, 0, 100) : null;
      }
      if (null != e.catalogOverride) {
        const t = String(e.catalogOverride).trim();
        e.catalogOverride = t || null;
      }
    });
  },
  3: (e) => {
    (e.projects || []).forEach((p) => {
      (!p.slots || "object" != typeof p.slots || Array.isArray(p.slots)) &&
        (p.slots = emptyRigSlots());
      PROJECT_PURPOSES.includes(p.purpose) || (p.purpose = "FLIP");
      Array.isArray(p.extras) || (p.extras = []);
      const used = new Set(PROJECT_BUILD_SLOTS.filter((k) => p.slots[k]));
      (p.componentIds || []).forEach((id) => {
        if (
          Object.keys(p.slots).some(
            (k) => p.slots[k] && p.slots[k].inventoryItemId === id,
          )
        )
          return;
        const item = (e.inventory || []).find((i) => i.id === id);
        if (!item) return;
        const openSlot = PROJECT_BUILD_SLOTS.find(
          (k) => RIG_SLOT_CATEGORY[k] === item.category && !used.has(k),
        );
        openSlot &&
          ((p.slots[openSlot] = { kind: "INVENTORY", inventoryItemId: id }),
          used.add(openSlot));
      });
    });
  },
  4: (e) => {
    e.treasury &&
      e.treasury.settings &&
      1500 === Number(e.treasury.settings.fortressFloor) &&
      (e.treasury.settings.fortressFloor = 500);
  },
  5: (e) => {
    (e.inventory || []).forEach((i) => {
      const identity = pnNorm((i.manufacturer || "") + " " + (i.model || ""));
      if (
        i.category === "GPU" &&
        identity === "XFX RX 580" &&
        i.purchaseDate === "2026-10-01" &&
        !i.catalogOverride
      ) {
        ((i.catalogOverride = "AMD RX 580 8GB"),
          (i.gpuIdentityEvidence = "USER_CONFIRMED_2026_10_05"));
      }
    });
  },
  6: (e) => {
    if (!Array.isArray(e.quests)) e.quests = [];
  },
  7: (e) => {
    ["goodwillCampaigns", "goodwillDonors", "goodwillDonations", "goodwillRigs"].forEach((k) => {
      if (!Array.isArray(e[k])) e[k] = [];
    });
  },
};
function migrateLedger(e) {
  const t = e && "object" == typeof e ? e : {},
    a = Number(t.meta && t.meta.schemaVersion) || 0,
    r = Object.assign(emptyLedger(), t),
    n = Math.max(a, PN_LEDGER_SCHEMA_VERSION);
  r.meta = Object.assign(
    { seeded: !1, displayCurrency: "RSD", schemaVersion: a },
    t.meta || {},
  );
  for (let e = a + 1; e <= PN_LEDGER_SCHEMA_VERSION; e++)
    PN_LEDGER_MIGRATIONS[e] && PN_LEDGER_MIGRATIONS[e](r);
  return (
    (r.treasury = normalizeTreasury(r.treasury)),
    (r.meta.schemaVersion = n),
    {
      ledger: r,
      fromVersion: a,
      toVersion: n,
      changed: a < PN_LEDGER_SCHEMA_VERSION,
    }
  );
}
function pnStoreHealthMessage() {
  return typeof Store !== "undefined" && Store && Store.error
    ? Store.error.message || null
    : null;
}
const Store = {
    _data: null,
    error: null,
    _writeLocked: !1,
    load() {
      if (this._data) return this._data;
      let e = null,
        t = null;
      try {
        ((e = localStorage.getItem(STORAGE_KEY)),
          (t = e ? STORAGE_KEY : LEGACY_STORAGE_KEY),
          (e = e || localStorage.getItem(LEGACY_STORAGE_KEY)));
        if (e) {
          const a = JSON.parse(e),
            r = migrateLedger(a);
          return (
            (this._data = r.ledger),
            r.changed && this.persist(),
            this._data
          );
        }
      } catch (a) {
        const r =
          "profitnode_ledger_corrupt_backup_" + nowISO().replace(/[:.]/g, "-");
        try {
          null != e && localStorage.setItem(r, e);
        } catch (e) {
          console.warn(
            "PROFITNODE: could not preserve corrupt ledger backup",
            e,
          );
        }
        ((this.error = {
          type: "CORRUPT_LEDGER",
          message:
            "Ledger data is corrupt and has been locked to prevent overwrite.",
          detail: String((a && a.message) || a),
          sourceKey: t,
          backupKey: null != e ? r : null,
        }),
          (this._writeLocked = !0),
          console.error("PROFITNODE: ledger load failed; source locked", a));
        const n = emptyLedger();
        return ((n.meta.seeded = !0), (this._data = n), this._data);
      }
      return ((this._data = emptyLedger()), this._data);
    },
    persist() {
      if (this._writeLocked) return !1;
      try {
        return (
          localStorage.setItem(STORAGE_KEY, JSON.stringify(this._data)),
          this.error &&
            "STORAGE_WRITE" === this.error.type &&
            (this.error = null),
          !0
        );
      } catch (e) {
        return (
          (this.error = {
            type: "STORAGE_WRITE",
            message:
              "Changes could not be saved. Browser storage may be full or unavailable.",
            detail: String((e && e.message) || e),
          }),
          console.error(
            "PROFITNODE: could not persist ledger to localStorage",
            e,
          ),
          !1
        );
      }
    },
    all(e) {
      return this.load()[e];
    },
    get(e, t) {
      return this.all(e).find((e) => e.id === t) || null;
    },
    insert(e, t) {
      const a = this.load(),
        r = Object.assign(
          {
            id: crypto.randomUUID
              ? crypto.randomUUID()
              : String(Date.now() + Math.random()),
            createdAt: nowISO(),
          },
          t,
        );
      return (a[e].push(r), this.persist(), r);
    },
    update(e, t, a) {
      const r = this.load(),
        n = r[e].findIndex((e) => e.id === t);
      return -1 === n
        ? null
        : ((r[e][n] = Object.assign({}, r[e][n], a, {
            updatedAt: nowISO(),
          })),
          this.persist(),
          r[e][n]);
    },
    remove(e, t) {
      const a = this.load();
      ((a[e] = a[e].filter((e) => e.id !== t)), this.persist());
    },
    setMeta(e) {
      const t = this.load();
      ((t.meta = Object.assign({}, t.meta, e, {
        schemaVersion: PN_LEDGER_SCHEMA_VERSION,
      })),
        this.persist());
    },
    replaceAll(e) {
      const t = emptyLedger();
      ([
        "projects",
        "inventory",
        "deals",
        "sales",
        "timeline",
        "plans",
        "repairs",
        "rigs",
        "roadTo",
        "quests",
      ].forEach((a) => {
        Array.isArray(e[a]) && (t[a] = e[a]);
      }),
        (t.myRig =
          "object" == typeof e.myRig && !Array.isArray(e.myRig)
            ? e.myRig
            : null),
        (t.meta = Object.assign(
          { seeded: !0, displayCurrency: "RSD", schemaVersion: 0 },
          e.meta || {},
        )),
        (t.treasury = normalizeTreasury(e.treasury)));
      const a = migrateLedger(t);
      ((this._writeLocked = !1),
        (this.error = null),
        (this._data = a.ledger),
        this.persist());
    },
  },
  Timeline = {
    log: (e, t, a, r, n, s) =>
      Store.insert("timeline", {
        type: e,
        title: t,
        description: a || "",
        date: r || todayISO(),
        relatedType: n || null,
        relatedId: s || null,
      }),
  },
  Actions = {
    addInventory(e) {
      const t = Store.insert("inventory", e);
      return (
        Timeline.log(
          "PURCHASE",
          t.manufacturer + " " + t.model + " acquired",
          money(t.purchasePrice, t.currency) +
            " via " +
            (t.source || "unknown source"),
          t.purchaseDate,
          "inventory",
          t.id,
        ),
        t
      );
    },
    updateInventory(e, t) {
      const a = Store.get("inventory", e),
        r = Store.update("inventory", e, t);
      return (
        a &&
          a.status !== r.status &&
          Timeline.log(
            "INVENTORY_STATUS",
            r.manufacturer + " " + r.model + " → " + STATUS_LABEL(r.status),
            "",
            todayISO(),
            "inventory",
            r.id,
          ),
        r
      );
    },
    removeInventory(id) {
      if (!Store.get("inventory", id)) return {ok:false, error:"Part not found."};
      for (const rig of Store.all("rigs")) {
        if (rig.status === "SOLD" || !rig.slots) continue;
        const slots = Object.assign({}, rig.slots);
        let changed = false;
        for (const [key, slot] of Object.entries(slots)) {
          const ids = rigInventoryItemIds(slot);
          if (!ids.includes(id)) continue;
          const left = ids.filter(x => x !== id);
          if (key === "RAM" && left.length) {
            const next = {...slot, inventoryItemId:left[0], ramInventoryItemIds:left, ramModuleCount:left.length};
            for (const k of ["ramVaultItemIds","sticks","ram","hybridOwned","label"]) delete next[k];
            slots[key] = next;
          } else slots[key] = null;
          changed = true;
        }
        if (changed) Store.update("rigs", rig.id, {slots, rigRating:null, benchTest:null});
      }
      Store.remove("inventory", id);
      return {ok:true};
    },
    addRepair(e) {
      const t = Store.insert("repairs", e),
        a = Store.get("inventory", t.inventoryItemId),
        r = a ? a.manufacturer + " " + a.model : "Unknown item";
      return (
        Timeline.log(
          "REPAIR",
          r + " repaired",
          money(t.cost, t.currency) + " — " + (t.description || ""),
          t.date,
          "inventory",
          t.inventoryItemId,
        ),
        t
      );
    },
    updateRepair: (e, t) => Store.update("repairs", e, t),
    removeRepair(e) {
      Store.remove("repairs", e);
    },
    addProject(e) {
      const purpose = PROJECT_PURPOSES.includes(e.purpose) ? e.purpose : "FLIP";
      const t = Store.insert(
        "projects",
        Object.assign(
          { componentIds: [], slots: emptyRigSlots(), extras: [] },
          e,
          { purpose: purpose },
        ),
      );
      return (
        Timeline.log(
          "PROJECT_CREATED",
          t.name + " opened",
          "Status: " + STATUS_LABEL(t.status),
          t.startDate,
          "project",
          t.id,
        ),
        t.componentIds = this.syncProjectComponents(t.id, e.componentIds || []),
        Store.persist(),
        t
      );
    },
    updateProject(e, t) {
      const a = Store.get("projects", e);
      if (!a) return null;
      t = Object.assign({}, t);
      t.purpose && !PROJECT_PURPOSES.includes(t.purpose) && delete t.purpose;
      "GIFTED" === a.status && "SOLD" === t.status && delete t.status;
      if (a.buildLocked) {
        if (t.status && !["COMPLETED", "LISTED", "SOLD"].includes(t.status))
          delete t.status;
        delete t.componentIds;
        delete t.slots;
        delete t.extras;
        delete t.buildLocked;
        delete t.buildRating;
        delete t.buildSnapshot;
      }
      if (t.componentIds) t.componentIds = this.syncProjectComponents(e, t.componentIds);
      const r = Store.update("projects", e, t);
      "SOLD" === a.status &&
        "SOLD" === r.status &&
        (a.salePrice !== r.salePrice ||
          a.saleCurrency !== r.saleCurrency ||
          a.saleDate !== r.saleDate ||
          a.currency !== r.currency) &&
        this.finalizeProjectSale(r);
      "SOLD" === a.status && "SOLD" !== r.status && this.reverseProjectSale(r);
      return (
        a &&
          a.status !== r.status &&
          (Timeline.log(
            "PROJECT_STATUS",
            r.name + " → " + STATUS_LABEL(r.status),
            "",
            todayISO(),
            "project",
            r.id,
          ),
          "SOLD" === r.status && this.finalizeProjectSale(r)),
        r
      );
    },
    checkProjectRam(project, ids) {
      const current = project && Store.get("projects", project.id);
      if (!current || current.buildLocked || ["SOLD","GIFTED"].includes(current.status))
        return {ok:false,error:"This build is missing or locked."};
      if (new Set(ids).size !== ids.length) return {ok:false,error:"Choose a different Vault stick for each position."};
      const other = projectPartIds({...current,slots:{...current.slots,RAM:null}});
      for (const id of ids) {
        const item = Store.get("inventory", id);
        if (!item || item.category !== "RAM" || other.includes(id))
          return {ok:false,error:"Select a distinct RAM item from Parts Vault."};
        const check = this.partAvailability(item, "project", current.id);
        if (!check.ok) return check;
      }
      return {ok:true};
    },
    partAvailability(e, t, a) {
      if (!e) return { ok: !1, error: "Inventory item not found." };
      const r =
          ((e.manufacturer || "") + " " + (e.model || "")).trim() ||
          "This part",
        n = Store.all("sales").some(
          (t) =>
            t.inventoryItemId === e.id &&
            ("function" != typeof saleStateResolved ||
              ["PENDING", "COMPLETED"].includes(saleStateResolved(t))),
        );
      if (
        ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"].includes(e.status) ||
        n
      )
        return {
          ok: !1,
          error: r + " is sold, reserved for sale, gifted, or retired.",
        };
      if (
        e.assignedProjectId &&
        !("project" === t && e.assignedProjectId === a)
      )
        return { ok: !1, error: r + " is already assigned to a build." };
      if (e.assignedRigId && !("rig" === t && e.assignedRigId === a))
        return { ok: !1, error: r + " is already assigned to a rig." };
      const s = (Store.load().myRig && Store.load().myRig.slots) || {},
        l = Object.keys(s).some((t) => s[t] && s[t].vaultId === e.id);
      return l && "myrig" !== t
        ? { ok: !1, error: r + " is installed in MY RIG." }
        : { ok: !0 };
    },
    syncProjectComponents(e, t) {
      const project = Store.get("projects", e);
      const requested = new Set([...t, ...projectPartIds(project || {})]);
      const accepted = [];
      Store.all("inventory").forEach((a) => {
        const r = requested.has(a.id), n = a.assignedProjectId === e;
        const allowed = r && (n || this.partAvailability(a, "project", e).ok);
        if (allowed) accepted.push(a.id);
        allowed && !n
          ? Store.update("inventory", a.id, {
              assignedProjectId: e,
              status: "SOLD" === a.status ? a.status : "IN_BUILD",
            })
          : !r &&
            n &&
            Store.update("inventory", a.id, {
              assignedProjectId: null,
              status: "SOLD" === a.status ? a.status : "IN_STORAGE",
            });
      });
      return accepted;
    },
    projectInventoryCostBasis(e) {
      const cur = e.currency || "RSD";
      return Store.all("inventory")
        .filter((item) => item.assignedProjectId === e.id)
        .reduce((sum, item) => sum + inventoryAcquisitionCost(item, cur), 0);
    },
    projectDirectCashSpend(e) {
      const cur = e.currency || "RSD",
        items = Store.all("inventory").filter(
          (item) =>
            item.assignedProjectId === e.id &&
            item.acquisitionProjectId === e.id,
        );
      return (
        items.reduce(
          (sum, item) => sum + inventoryAcquisitionCost(item, cur),
          0,
        ) + (Number(e.additionalCosts) || 0)
      );
    },
    projectReusedInventoryBasis(e) {
      const cur = e.currency || "RSD";
      return Store.all("inventory")
        .filter(
          (item) =>
            item.assignedProjectId === e.id &&
            item.acquisitionProjectId !== e.id,
        )
        .reduce((sum, item) => sum + inventoryAcquisitionCost(item, cur), 0);
    },
    projectTotalInvestment(e) {
      return (
        this.projectInventoryCostBasis(e) + (Number(e.additionalCosts) || 0)
      );
    },
    projectPlannedCost(e) {
      const cur = e.currency || "RSD";
      let a = 0;
      PROJECT_BUILD_SLOTS.forEach((r) => {
        const n = e.slots && e.slots[r];
        n &&
          "PLANNED" === n.kind &&
          (a += convert(Number(n.cost) || 0, n.currency || cur, cur));
      });
      return (
        (a += (e.extras || [])
          .filter((e) => !e.inventoryItemId)
          .reduce(
            (sum, x) =>
              sum + convert(Number(x.cost) || 0, x.currency || cur, cur),
            0,
          )),
        a
      );
    },
    projectSlotInventoryIds(slot) {
      return rigInventoryItemIds(slot);
    },
    inventoryAvailability(item, ctx) {
      ctx = ctx || {};
      if (!item)
        return {
          ok: false,
          error: "Selected inventory item no longer exists.",
        };
      const label =
        ((item.manufacturer || "") + " " + (item.model || "")).trim() ||
        "This item";
      if (["SOLD", "SOLD_IN_TRANSIT", "GIFTED"].includes(item.status))
        return {
          ok: false,
          error: label + " is retired (" + STATUS_LABEL(item.status) + ").",
        };
      if (item.assignedProjectId && item.assignedProjectId !== ctx.projectId)
        return {
          ok: false,
          error: label + " is already reserved on another build.",
        };
      if (item.assignedRigId && item.assignedRigId !== ctx.rigId) {
        const other = Store.get("rigs", item.assignedRigId);
        if (other && other.status === "ASSEMBLED")
          return {
            ok: false,
            error:
              label +
              " is already physically assembled in " +
              other.family +
              " / " +
              other.variantName +
              ".",
          };
        return {
          ok: false,
          error: label + " is already assigned to another rig.",
        };
      }
      const myRig = Store.load().myRig,
        myRigUses = !!(
          myRig &&
          myRig.slots &&
          Object.values(myRig.slots).some((s) => s && s.vaultId === item.id)
        );
      if (myRigUses && !ctx.allowMyRig)
        return {
          ok: false,
          error: label + " is currently installed in MY RIG.",
        };
      const activeSale = Store.all("sales").some(
        (s) =>
          s &&
          s.inventoryItemId === item.id &&
          String(s.saleState || "COMPLETED").toUpperCase() !== "CANCELLED",
      );
      if (activeSale)
        return {
          ok: false,
          error: label + " already has an active sale record.",
        };
      return { ok: true, error: null };
    },
    projectBuildStats(e) {
      const total = PROJECT_BUILD_SLOTS.length,
        filled = PROJECT_BUILD_SLOTS.filter((k) => e.slots && e.slots[k]),
        owned = filled.filter((k) => {
          const ids = this.projectSlotInventoryIds(e.slots[k]);
          return (
            ids.length > 0 && ids.every((id) => !!Store.get("inventory", id))
          );
        }),
        installed = owned.filter((k) =>
          this.projectSlotInventoryIds(e.slots[k]).every((id) => {
            const item = Store.get("inventory", id);
            return item && item.status === "INSTALLED";
          }),
        ),
        verified = !!(
          e.buildVerification && e.buildVerification.status === "VERIFIED"
        ),
        plannedCost = this.projectPlannedCost(e),
        inventoryBasis = this.projectInventoryCostBasis(e),
        projectCash = this.projectDirectCashSpend(e),
        reusedBasis = this.projectReusedInventoryBasis(e),
        totalCostBasis = this.projectTotalInvestment(e),
        configuredPct = Math.round((100 * filled.length) / total),
        ownedPct = Math.round((100 * owned.length) / total),
        installedPct = Math.round((100 * installed.length) / total),
        verifiedSlots = verified ? installed.length : 0;
      return {
        slotsTotal: total,
        slotsFilled: filled.length,
        slotsOwned: owned.length,
        slotsPlanned: filled.length - owned.length,
        slotsInstalled: installed.length,
        slotsVerified: verifiedSlots,
        configuredPct: configuredPct,
        ownedPct: ownedPct,
        installedPct: installedPct,
        verifiedPct: verified ? Math.round((100 * verifiedSlots) / total) : 0,
        completionPct: configuredPct,
        verified: verified,
        lifecycleStage: e.buildLocked
          ? "COMPLETED"
          : verified
            ? "VERIFIED"
            : installed.length === total
              ? "ASSEMBLED"
              : owned.length
                ? "BUILDING"
                : "PLANNING",
        actualCost: totalCostBasis,
        projectCash: projectCash,
        inventoryCostBasis: inventoryBasis,
        reusedInventoryBasis: reusedBasis,
        totalCostBasis: totalCostBasis,
        plannedCost: plannedCost,
        estimatedFinalCost: totalCostBasis + plannedCost,
        hardware: rigHardwareProfile({
          slots: e.slots || emptyRigSlots(),
          currency: e.currency || "RSD",
        }),
      };
    },
    setProjectSlot(e, t, a, r) {
      const n = Store.get("projects", e);
      if (!n) return { ok: !1, error: "Project not found." };
      if (n.buildLocked)
        return {
          ok: !1,
          error:
            "Completed build is locked. Create a new revision instead of changing its hardware.",
        };
      const s = (n.slots && n.slots[t]) || null;
      let l = null;
      if ("INVENTORY" === a && r && r.inventoryItemId) {
        l = Store.get("inventory", r.inventoryItemId);
        if (!l)
          return { ok: !1, error: "Selected inventory item no longer exists." };
        if (l.category !== RIG_SLOT_CATEGORY[t]) return {ok:false, error:"Choose the correct category for this slot."};
        const avail = this.partAvailability(l, "project", e);
        if (!avail.ok) return avail;
        if (
          PROJECT_BUILD_SLOTS.some(
            (a) =>
              a !== t &&
              n.slots &&
              n.slots[a] &&
              rigInventoryItemIds(n.slots[a]).includes(l.id),
          ) ||
          (n.extras || []).some((e) => e.inventoryItemId === l.id)
        )
          return {
            ok: !1,
            error:
              l.manufacturer +
              " " +
              l.model +
              " is already used on this build.",
          };
      }
      if (s && "INVENTORY" === s.kind) {
        const keep = (l && l.id) || null;
        this.projectSlotInventoryIds(s)
          .filter((id) => id !== keep)
          .forEach((id) => {
            const o = Store.get("inventory", id);
            o &&
              o.assignedProjectId === e &&
              Store.update("inventory", o.id, {
                assignedProjectId: null,
                status: "SOLD" === o.status ? o.status : "IN_STORAGE",
              });
          });
      }
      let i = null;
      if (l) {
        ((i = {
          kind: "INVENTORY",
          inventoryItemId: l.id,
          ownershipSource:
            l.acquisitionProjectId === e
              ? "PURCHASED_NOW"
              : "EXISTING_INVENTORY",
        }),
          Store.update("inventory", l.id, {
            assignedProjectId: e,
            status: "IN_BUILD",
          }));
      } else if ("PLANNED" === a)
        i = Object.assign(
          { kind: "PLANNED", label: "", cost: 0, currency: n.currency },
          r || {},
        );
      const c = Object.assign({}, n.slots, { [t]: i }),
        d = Store.all("inventory")
          .filter((t) => t.assignedProjectId === e)
          .map((e) => e.id),
        invalidated = !!(n.assembledAt || n.buildVerification);
      if (invalidated)
        Store.all("inventory")
          .filter(
            (item) =>
              item.assignedProjectId === e && item.status === "INSTALLED",
          )
          .forEach((item) =>
            Store.update("inventory", item.id, { status: "IN_BUILD" }),
          );
      return {
        ok: !0,
        project: Store.update("projects", e, {
          slots: c,
          componentIds: d,
          assembledAt: invalidated ? null : n.assembledAt || null,
          verifiedAt: invalidated ? null : n.verifiedAt || null,
          buildVerification: invalidated ? null : n.buildVerification || null,
          status: invalidated ? "BUILDING" : n.status,
        }),
      };
    },
    clearProjectSlot(e, t) {
      return this.setProjectSlot(e, t, "EMPTY", null);
    },
    addProjectExtra(e, t) {
      const a = Store.get("projects", e);
      if (!a) return { ok: !1, error: "Project not found." };
      if (a.buildLocked) return { ok: !1, error: "Completed build is locked." };
      let r = null,
        n = Math.round(Number(t.cost) || 0),
        s = String(t.label || "").trim();
      if (t.inventoryItemId) {
        const l = Store.get("inventory", t.inventoryItemId);
        if (!l)
          return { ok: !1, error: "Selected inventory item no longer exists." };
        const avail = this.partAvailability(l, "project", e);
        if (!avail.ok) return avail;
        if (projectPartIds(a).includes(l.id)) return {ok:false,error:"This part is already used on the build."};
        ((r = l.id),
          (s = s || l.manufacturer + " " + l.model),
          (n = Math.round(Number(l.purchasePrice) || 0)),
          Store.update("inventory", l.id, {
            assignedProjectId: e,
            status: "COMPLETED" === a.status ? "INSTALLED" : "IN_BUILD",
          }));
      }
      if (!s) return { ok: !1, error: "Enter a name for this part." };
      const l = {
          id: crypto.randomUUID(),
          label: s,
          notes: String(t.notes || "").trim(),
          inventoryItemId: r,
          cost: n,
          currency: t.currency || a.currency,
        },
        o = (a.extras || []).concat([l]),
        i = Store.all("inventory")
          .filter((t) => t.assignedProjectId === e)
          .map((e) => e.id),
        invalidated = !!(a.assembledAt || a.buildVerification);
      if (invalidated)
        Store.all("inventory")
          .filter(
            (item) =>
              item.assignedProjectId === e && item.status === "INSTALLED",
          )
          .forEach((item) =>
            Store.update("inventory", item.id, { status: "IN_BUILD" }),
          );
      return {
        ok: !0,
        project: Store.update("projects", e, {
          extras: o,
          componentIds: i,
          assembledAt: invalidated ? null : a.assembledAt || null,
          verifiedAt: invalidated ? null : a.verifiedAt || null,
          buildVerification: invalidated ? null : a.buildVerification || null,
          status: invalidated ? "BUILDING" : a.status,
        }),
      };
    },
    removeProjectExtra(e, t) {
      const a = Store.get("projects", e);
      if (!a) return { ok: !1, error: "Project not found." };
      if (a.buildLocked) return { ok: !1, error: "Completed build is locked." };
      const r = (a.extras || []).find((e) => e.id === t);
      if (r && r.inventoryItemId) {
        const t = Store.get("inventory", r.inventoryItemId);
        t &&
          t.assignedProjectId === e &&
          Store.update("inventory", t.id, {
            assignedProjectId: null,
            status: "SOLD" === t.status ? t.status : "IN_STORAGE",
          });
      }
      const n = (a.extras || []).filter((e) => e.id !== t),
        s = Store.all("inventory")
          .filter((t) => t.assignedProjectId === e)
          .map((e) => e.id);
      return {
        ok: !0,
        project: Store.update("projects", e, { extras: n, componentIds: s }),
      };
    },
    markProjectBuildAssembled(e) {
      const t = Store.get("projects", e);
      if (!t) return { ok: !1, error: "Project not found." };
      if (t.buildLocked) return { ok: !1, error: "Completed build is locked." };
      const stats = this.projectBuildStats(t);
      if (stats.slotsFilled !== stats.slotsTotal)
        return {
          ok: !1,
          error:
            "Configure all " +
            stats.slotsTotal +
            " required hardware domains before assembly.",
        };
      if (stats.slotsOwned !== stats.slotsTotal)
        return {
          ok: !1,
          error:
            "Every required hardware domain must be owned and assigned from Parts Vault before assembly.",
        };
      Store.all("inventory")
        .filter(
          (item) => item.assignedProjectId === e && item.status !== "SOLD",
        )
        .forEach((item) =>
          Store.update("inventory", item.id, { status: "INSTALLED" }),
        );
      const at = nowISO(),
        p = Store.update("projects", e, {
          status: "TESTING",
          assembledAt: at,
          verifiedAt: null,
          buildVerification: null,
        });
      Timeline.log(
        "PROJECT_STATUS",
        t.name + " assembled",
        "All required owned hardware marked INSTALLED.",
        at.slice(0, 10),
        "project",
        e,
      );
      return { ok: !0, project: p };
    },
    markProjectBuildVerified(e) {
      const t = Store.get("projects", e);
      if (!t) return { ok: !1, error: "Project not found." };
      if (t.buildLocked) return { ok: !1, error: "Completed build is locked." };
      const stats = this.projectBuildStats(t);
      if (stats.slotsInstalled !== stats.slotsTotal)
        return {
          ok: !1,
          error: "Assemble the full owned build before verification.",
        };
      const compat =
        typeof buildCheckModel === "function"
          ? buildCheckModel({
              id: t.id,
              currency: t.currency,
              slots: t.slots || emptyRigSlots(),
            })
          : null;
      if (compat && compat.verdict === "FAIL")
        return {
          ok: !1,
          error:
            "Build Check contains a confirmed compatibility failure. Resolve it before verification.",
        };
      const at = nowISO(),
        verification = {
          status: "VERIFIED",
          method: "MANUAL_CONFIRMATION",
          at: at,
          evidence: [
            {
              type: "MANUAL_CONFIRMATION",
              at: at,
              note: "Physical build operation and testing confirmed by user.",
            },
          ],
        },
        p = Store.update("projects", e, {
          status: "TESTING",
          verifiedAt: at,
          buildVerification: verification,
        });
      Timeline.log(
        "PROJECT_STATUS",
        t.name + " verified",
        "Physical build verification recorded.",
        at.slice(0, 10),
        "project",
        e,
      );
      return { ok: !0, project: p };
    },
    markProjectBuildComplete(e) {
      const t = Store.get("projects", e);
      if (!t) return { ok: !1, error: "Project not found." };
      if (t.buildLocked)
        return { ok: !1, error: "Build is already complete and locked." };
      const stats = this.projectBuildStats(t);
      if (stats.slotsFilled !== stats.slotsTotal)
        return {
          ok: !1,
          error:
            "Build cannot be completed until all required hardware domains are configured.",
        };
      if (stats.slotsOwned !== stats.slotsTotal)
        return {
          ok: !1,
          error:
            "Build cannot be completed while required parts are still PLANNED / NOT OWNED.",
        };
      if (stats.slotsInstalled !== stats.slotsTotal)
        return {
          ok: !1,
          error: "Mark the owned hardware ASSEMBLED before completion.",
        };
      if (!stats.verified)
        return {
          ok: !1,
          error: "Mark the assembled build VERIFIED before completion.",
        };
      const compat =
        typeof buildCheckModel === "function"
          ? buildCheckModel({
              id: t.id,
              currency: t.currency,
              slots: t.slots || emptyRigSlots(),
            })
          : null;
      if (compat && compat.verdict === "FAIL")
        return {
          ok: !1,
          error: "Build Check contains a confirmed compatibility failure.",
        };
      const hardware = rigHardwareProfile({
          slots: t.slots || emptyRigSlots(),
          currency: t.currency || "RSD",
        }),
        rating =
          typeof buildRatingSnapshot === "function"
            ? buildRatingSnapshot(t)
            : null,
        completedAt = nowISO(),
        date = completedAt.slice(0, 10),
        snapshot = {
          version: 1,
          generatedAt: completedAt,
          currency: t.currency || "RSD",
          slots: JSON.parse(JSON.stringify(t.slots || {})),
          extras: JSON.parse(JSON.stringify(t.extras || [])),
          componentIds: (t.componentIds || []).slice(),
          costs: {
            projectCash: stats.projectCash,
            reusedInventoryBasis: stats.reusedInventoryBasis,
            inventoryCostBasis: stats.inventoryCostBasis,
            totalCostBasis: stats.totalCostBasis,
            plannedCost: stats.plannedCost,
            estimatedFinalCost: stats.estimatedFinalCost,
            estimatedMarketValue: Number(t.estimatedMarketValue) || 0,
          },
          verification: JSON.parse(JSON.stringify(t.buildVerification)),
          compatibility: compat ? JSON.parse(JSON.stringify(compat)) : null,
          rating: rating ? JSON.parse(JSON.stringify(rating)) : null,
        };
      const n = Store.update("projects", e, {
        status: "COMPLETED",
        completionDate: t.completionDate || date,
        completedAt: completedAt,
        buildLocked: !0,
        finalTier: hardware.complete ? hardware.tier : null,
        finalPerformance: hardware.complete ? hardware.performance : null,
        buildRating: rating,
        buildSnapshot: snapshot,
      });
      Timeline.log(
        "PROJECT_STATUS",
        t.name + " build marked COMPLETE",
        rating && rating.quality !== "UNRATED"
          ? "Final rating: " + rating.quality + " " + rating.finalScore
          : "Final hardware snapshot stored; rating remains UNRATED due to incomplete rating evidence.",
        date,
        "project",
        e,
      );
      return { ok: !0, project: n };
    },
    removeProject(e) {
      (Store.all("inventory").forEach((t) => {
        t.assignedProjectId === e &&
          Store.update("inventory", t.id, {
            assignedProjectId: null,
            status: "SOLD" === t.status ? t.status : "IN_STORAGE",
          });
      }),
        Store.remove("projects", e));
    },
    reverseProjectSale(e) {
      const t = Store.all("sales").find((t) => t.projectId === e.id);
      t && this.removeSale(t.id);
      Store.all("inventory")
        .filter((t) => t.assignedProjectId === e.id && "SOLD" === t.status)
        .forEach((t) =>
          Store.update("inventory", t.id, {
            status: e.buildLocked ? "INSTALLED" : "IN_BUILD",
          }),
        );
    },
    markProjectSold(e, t) {
      const a = Store.get("projects", e);
      if (!a) return { ok: !1, error: "Project not found." };
      if ("SOLD" === a.status)
        return { ok: !1, error: "This build is already sold." };
      if (!a.buildLocked || !["COMPLETED", "LISTED"].includes(a.status))
        return { ok: !1, error: "Only a completed build can be sold." };
      const r = Number(t && t.salePrice),
        n = String((t && t.saleCurrency) || a.currency || "RSD").toUpperCase(),
        s = String((t && t.saleDate) || todayISO()).trim();
      if (!Number.isFinite(r) || r <= 0)
        return { ok: !1, error: "Final sale price is required." };
      if (!CURRENCIES.includes(n))
        return { ok: !1, error: "Choose a supported sale currency." };
      const l = this.updateProject(e, {
        status: "SOLD",
        salePrice: r,
        saleCurrency: n,
        saleDate: s,
        saleChannel: String((t && t.saleChannel) || "").trim(),
        saleDetail: String((t && t.saleDetail) || "").trim(),
        saleNotes: String((t && t.saleNotes) || "").trim(),
      });
      if (!l || "SOLD" !== l.status)
        return { ok: !1, error: "Sale could not be recorded." };
      const o = Store.all("sales").find((t) => t.projectId === e);
      return { ok: !0, project: l, sale: o || null, saleId: o && o.id };
    },
    finalizeProjectSale(e) {
      const t = Store.all("sales").find((t) => t.projectId === e.id),
        a = this.projectTotalInvestment(e),
        r = e.saleDate || todayISO(),
        n = e.saleCurrency || e.currency || "RSD",
        s = e.currency || n,
        l = Number(e.additionalCosts) || 0,
        o = {
          projectId: e.id,
          inventoryItemId: null,
          itemName: e.name,
          saleDate: r,
          buyerPrice: e.salePrice || 0,
          originalInvestment: convert(a - l, s, n),
          additionalCosts: convert(l, s, n),
          currency: n,
          referenceStartDate: e.startDate,
          buyerName: e.saleDetail || "",
          saleChannel: e.saleChannel || "",
          saleDetail: e.saleDetail || "",
          saleType: "RIG",
          saleSource: "PROJECT",
          saleState: "COMPLETED",
          notes: e.saleNotes || "Auto-recorded from project sale.",
        };
      if (t) Store.update("sales", t.id, o);
      else {
        const t = Store.insert("sales", o);
        Timeline.log(
          "SOLD",
          e.name + " SOLD",
          "Investment: " + money(a, s) + " · Sale: " + money(e.salePrice, n),
          r,
          "sale",
          t.id,
        );
      }
      Store.all("inventory")
        .filter((t) => t.assignedProjectId === e.id)
        .forEach((e) => {
          Store.update("inventory", e.id, { status: "SOLD" });
        });
    },
    addSale(e) {
      const t = Store.insert("sales", e);
      t.inventoryItemId &&
        Store.update("inventory", t.inventoryItemId, { status: "SOLD" });
      const a = saleDerived(t),
        r = a.totalCost,
        n = a.profit;
      return (
        Timeline.log(
          "SOLD",
          t.itemName + " SOLD",
          "Investment: " +
            money(r, t.currency) +
            " · Sale: " +
            money(t.buyerPrice, t.currency) +
            " · Profit: " +
            money(n, t.currency),
          t.saleDate,
          "sale",
          t.id,
        ),
        t
      );
    },
    updateSale: (e, t) => Store.update("sales", e, t),
    removeSale(e) {
      Store.remove("sales", e);
    },
    removePlan(e) {
      Store.remove("plans", e);
    },
    duplicateRig(e, t) {
      const a = Store.get("rigs", e);
      if (!a) return null;
      const r = JSON.parse(JSON.stringify(a.slots));
      return Store.insert("rigs", {
        family: a.family,
        variantName: t || a.variantName + " copy",
        status: "PLANNED",
        currency: a.currency,
        slots: r,
        purpose: a.purpose,
        estimatedMarketValue: a.estimatedMarketValue,
        expectedSalePrice: a.expectedSalePrice,
        salePrice: null,
        saleDate: null,
        notes: a.notes || "",
        // same build, same cost: postage markers and client-owned parts come along
        postagePaid: a.postagePaid ? JSON.parse(JSON.stringify(a.postagePaid)) : undefined,
        jobScope: a.jobScope ? JSON.parse(JSON.stringify(a.jobScope)) : undefined,
      });
    },
    removeRig(e) {
      const t = Store.get("rigs", e);
      if (!t || t.status === "SOLD") return {ok:false, error:"Sold or missing rigs cannot be deleted."};
      releaseRigParts(e);
      Store.remove("rigs", e);
      return {ok:true};
    },
    assembleRig(e) {
      const t = Store.get("rigs", e);
      if (!t) return { ok: !1, error: "Rig not found." };
      if (t.status === "ASSEMBLED")
        return { ok: !1, error: "Rig is already assembled." };
      if (t.status === "SOLD")
        return { ok: !1, error: "Sold rigs cannot be assembled." };
      const check = validateRigVault(t);
      if (!check.ok) return check;
      return (
        bindRigParts(e, check.ids),
        Store.update("rigs", e, {
          status: "ASSEMBLED",
          assembledAt: nowISO(),
          rigRating:
            typeof rigRatingSnapshot === "function"
              ? rigRatingSnapshot(t)
              : null,
        }),
        Timeline.log(
          "RIG_STATUS",
          t.family + " / " + t.variantName + " → ASSEMBLED",
          "",
          todayISO(),
          "rig",
          e,
        ),
        { ok: !0 }
      );
    },
    disassembleRig(e) {
      const t = Store.get("rigs", e);
      if (!t) return { ok: !1, error: "Rig not found." };
      if (t.status === "SOLD")
        return { ok: !1, error: "Sold rigs cannot be disassembled." };
      return (
        releaseRigParts(e),
        Store.update("rigs", e, {
          status: "DISASSEMBLED",
          disassembledAt: nowISO(),
          rigRating: null,
        }),
        Timeline.log(
          "RIG_STATUS",
          t.family + " / " + t.variantName + " → DISASSEMBLED",
          "",
          todayISO(),
          "rig",
          e,
        ),
        { ok: !0 }
      );
    },
    markRigSold(e) {
      const t = Store.get("rigs", e);
      if (!t) return { ok: !1, error: "Rig not found." };
      if (!["ASSEMBLED", "TESTING", "READY", "LISTED"].includes(t.status))
        return {
          ok: !1,
          error:
            "Only an assembled, testing, ready, or listed rig can be marked sold.",
        };
      if (!(Number(t.expectedSalePrice) > 0) && !globalThis.PN_BUNDLE?.isActive(t))
        return {
          ok: !1,
          error:
            "Enter the price it sold for in Expected Sale Price first. A sale is recorded at that price.",
        };
      const check = validateRigVault(t, true);
      if (!check.ok) return check;
      if (Store.all("sales").some(s => s.rigId === e && s.saleState !== "CANCELLED"))
        return {ok:false,error:"This rig already has a sale record."};
      const a = rigDerived(t),
        r = a.bundle ? a.revenue : t.expectedSalePrice || 0,
        n = todayISO();
      RIG_SLOTS.forEach((e) => {
        rigInventoryItemIds(t.slots[e]).forEach((id) => {
          const item = Store.get("inventory", id);
          item && Store.update("inventory", item.id, { status: "SOLD" });
        });
      });
      const s = Store.insert("sales", {
        projectId: null,
        inventoryItemId: null,
        itemName: t.family + " / " + t.variantName,
        saleDate: n,
        buyerPrice: r,
        originalInvestment: a.totalCost,
        additionalCosts: 0,
        currency: "RSD",
        referenceStartDate: (t.createdAt || n).slice(0, 10),
        notes: "Sold from RIG BUILD.",
      });
      return (
        Timeline.log(
          "SOLD",
          t.family + " / " + t.variantName + " SOLD",
          (a.bundle?.provisional?"Known investment (provisional): ":"Investment: ") + rigMoney(a.totalCost) + " · Sale: " + rigMoney(r),
          n,
          "sale",
          s.id,
        ),
        Store.update("rigs", e, { status: "SOLD", salePrice: r, saleDate: n }),
        { ok: !0 }
      );
    },
    copySlotToFamily(e, t) {
      const src = Store.get("rigs", e);
      if (!src || !RIG_SLOTS.includes(t)) return {ok:false,error:"Rig or slot not found."};
      const siblings = Store.all("rigs").filter(r => r.id !== e && r.family === src.family);
      const targets = siblings.filter(r => ["PLANNED","BUILDING","TEST_BUILD","DISASSEMBLED"].includes(r.status) &&
        !Store.all("inventory").some(i => i.assignedRigId === r.id));
      if (!targets.length) return {ok:true, count:0, skipped:siblings.length};
      const slot = src.slots[t] || null;
      const check = validateRigVault(src, false, [t]);
      if (!check.ok) return check;
      for (const r of targets) {
        const ids = new Set(rigInventoryItemIds(slot));
        if (RIG_SLOTS.some(k => k !== t && rigInventoryItemIds(r.slots[k]).some(id => ids.has(id))))
          return {ok:false, error:"Copy cancelled. A sibling already uses this part in another slot."};
      }
      for (const r of targets) {
        const slots = {...r.slots, [t]:JSON.parse(JSON.stringify(slot))};
        Store.update("rigs", r.id, {slots, rigRating:null, benchTest:null});
      }
      return {ok:true, count:targets.length, skipped:siblings.length-targets.length};
    },
  };
function repairCostForItem(e, currency) {
  const repairs = Store.all("repairs").filter((t) => t.inventoryItemId === e);
  if (!repairs.length) return 0;
  const target = currency || repairs[0].currency || "RSD";
  return repairs.reduce(
    (sum, repair) =>
      sum +
      convert(Number(repair.cost) || 0, repair.currency || target, target),
    0,
  );
}
function inventoryAcquisitionCost(e, currency) {
  if (!e) return 0;
  const target = currency || e.currency || "RSD",
    purchase = convert(
      Number(e.purchasePrice) || 0,
      e.currency || target,
      target,
    );
  return purchase + repairCostForItem(e.id, target);
}
function saleDerived(e) {
  const t = (e.originalInvestment || 0) + (e.additionalCosts || 0),
    a = Calc.profit(e.buyerPrice, t);
  return {
    ...(e.bundle ? {provisional:!!e.bundle.unknownCount} : {}),
    totalCost: t,
    profit: a,
    roi: Calc.roi(a, t),
    margin: Calc.profitMargin(a, e.buyerPrice),
    daysHeld: Calc.daysHeld(e.referenceStartDate, e.saleDate),
  };
}
function projectDerived(e) {
  const a = "SOLD" === e.status && null != e.salePrice,
    n = e.saleCurrency || e.currency || "RSD",
    sale = a ? Store.all("sales").find((t) => t.projectId === e.id) : null,
    cost = sale
      ? (Number(sale.originalInvestment) || 0) +
        (Number(sale.additionalCosts) || 0)
      : null,
    t = sale
      ? convert(cost, sale.currency || n, e.currency || n)
      : Actions.projectTotalInvestment(e),
    s = a
      ? sale
        ? convert(cost, sale.currency || n, n)
        : convert(t, e.currency || n, n)
      : t,
    r = a ? Calc.profit(e.salePrice, s) : null;
  return {
    totalInvestment: t,
    saleCostBasis: s,
    saleCurrency: n,
    profit: r,
    roi: a ? Calc.roi(r, s) : null,
    daysHeld: Calc.daysHeld(
      e.startDate,
      e.saleDate || e.completionDate || (a ? todayISO() : null),
    ),
    componentCount: Store.all("inventory").filter(
      (t) => t.assignedProjectId === e.id,
    ).length,
  };
}
function emptyRigSlots() {
  return RIG_SLOTS.reduce((e, t) => ((e[t] = null), e), {});
}
function rigPriceField(e) {
  return ["cost", "originalPrice"].includes(e);
}
function rigInventoryItemIds(slot) {
  if (!slot || slot.kind !== "INVENTORY") return [];
  const ids = new Set(), add = id => { if (id) ids.add(id); };
  for (const list of [slot.ramInventoryItemIds, slot.ramVaultItemIds])
    if (Array.isArray(list)) list.forEach(add);
  if (Array.isArray(slot.sticks))
    slot.sticks.forEach(st => { if (st && st.kind === "INVENTORY") add(st.inventoryItemId); });
  add(slot.inventoryItemId);
  return [...ids];
}
function rigRamChoices(slot) {
  const list = slot && slot.ramInventoryItemIds;
  if (!Array.isArray(list) || !list.length) return rigInventoryItemIds(slot);
  const ids = list.slice();
  if (slot.inventoryItemId && !ids.includes(slot.inventoryItemId)) ids.unshift(slot.inventoryItemId);
  return ids;
}
function physicalRig(rig) {
  return !!rig && ["ASSEMBLED", "TESTING", "READY", "LISTED"].includes(rig.status);
}
function projectPartIds(p) {
  const ids = Object.values(p.slots || {}).flatMap(rigInventoryItemIds);
  return [...new Set(ids.concat((p.extras || []).map(x => x.inventoryItemId)).filter(Boolean))];
}
function validateRigVault(rig, selling = false, keys = RIG_SLOTS) {
  const seen = new Set();
  for (const key of keys) {
    const slot = rig.slots[key];
    if (!slot || slot.kind !== "INVENTORY") continue;
    const ids = rigInventoryItemIds(slot), label = RIG_SLOT_LABELS[key] || key;
    if (!ids.length) return {ok:false, error:"No inventory item selected (" + label + ")."};
    if (key === "RAM") {
      const raw = rigRamChoices(slot).filter(Boolean);
      if (new Set(raw).size !== raw.length) return {ok:false, error:"The same Vault stick is used twice."};
      if (ids.length > 4 || (slot.ramModuleCount && ids.length !== Number(slot.ramModuleCount)))
        return {ok:false, error:"Choose one physical stick per RAM position."};
    } else if (ids.length !== 1) return {ok:false, error:"Choose one part for " + label + "."};
    for (const id of ids) {
      if (seen.has(id)) return {ok:false, error:"The same Vault part is used twice (" + label + "). Pick another part before assembling."};
      seen.add(id);
      const item = Store.get("inventory", id);
      if (!item) return {ok:false, error:"A selected inventory item no longer exists (" + label + ")."};
      if (item.category !== RIG_SLOT_CATEGORY[key]) return {ok:false, error:"Wrong Vault category for " + label + "."};
      const available = Actions.partAvailability(item, "rig", rig.id);
      if (!available.ok) return available;
      if (selling && item.assignedRigId !== rig.id)
        return {ok:false, error:"Verify ownership of " + label + " before saving or selling."};
    }
  }
  if (selling && Store.all("inventory").some(i => i.assignedRigId === rig.id && !seen.has(i.id)))
    return {ok:false, error:"This rig has an unlisted Vault part. Disassemble it to reconcile the loadout."};
  return {ok:true, ids:seen};
}
function releaseRigParts(id, keep = new Set()) {
  if (!id) return;
  for (const item of Store.all("inventory")) {
    if (item.assignedRigId !== id || keep.has(item.id)) continue;
    const terminal = ["SOLD", "SOLD_IN_TRANSIT", "GIFTED", "RETIRED"].includes(item.status);
    Store.update("inventory", item.id, {assignedRigId:null,
      status:terminal || item.assignedProjectId ? item.status : "IN_STORAGE"});
  }
}
function bindRigParts(id, ids) {
  releaseRigParts(id, ids);
  for (const key of ids) {
    const item = Store.get("inventory", key);
    if (item.assignedRigId !== id || item.status !== "IN_RIG")
      Store.update("inventory", key, {assignedRigId:id, status:"IN_RIG"});
  }
}
function inventoryKitShare(total, count, index, currency) {
  const scale = currency === "EUR" || !Number.isInteger(total) ? 100 : 1;
  const units = Math.round(total * scale), share = Math.floor(units / count);
  return (share + (index < units - share * count ? 1 : 0)) / scale;
}
function rigPnFor(slotKey, entry) {
  if (!entry) return null;
  const performance = catalogPerformance(slotKey, entry);
  if (null == performance || !Number.isFinite(Number(performance))) return null;
  const tierIndex = catalogTier(slotKey, entry);
  return {
    type: slotKey,
    data: entry,
    performance: Number(performance),
    tierIndex: tierIndex,
    tier: pnTier(tierIndex),
  };
}
/* The one rating line every component row shows, whatever module draws the row:
   rated     -> Performance n/100 + tier
   unrated   -> the part is recognised but has no assessment
   missing   -> the part is not in the catalog
   Empty slots and unnamed planned parts get no line. */
function rigComponentRatingState(e) {
  if (!e) return null;
  const p = e.pn, perf = p && Number(p.performance);
  if (p && Number.isFinite(perf) && p.tier && "UNRATED" !== p.tier) return "rated";
  if (e.catalogEntry || e.ratedFromCaps || (e.items && e.items.length)) return "unrated";
  if (e.planned && !e.catalog && /^\((?:select planned part|unnamed part|select RAM family)\)/.test(String(e.label || "").trim())) return null;
  return "missing";
}
function rigComponentRatingHtml(slotKey, e) {
  const state = rigComponentRatingState(e);
  if (!state) return "";
  const head = '<div class="rig-component-rating" data-rig-component-rating="' + escAttr(slotKey) + '" data-rating-state="' + state + '">';
  if ("rated" === state)
    return head + '<span class="rig-component-score">Performance <b>' + Math.round(Number(e.pn.performance)) + '/100</b></span><span class="rig-component-tier ' + pnTierClass(e.pn.tier) + '">' + escHtml(e.pn.tier) + "</span></div>";
  return head + '<span class="rig-component-unrated' + ("missing" === state ? " is-missing" : "") + '">' + ("missing" === state ? "Not in catalog" : "Unrated") + "</span></div>";
}
function rigSlotResolved(e, a, b) {
  if (!e) return null;
  const st = b || ("RSD" !== a && "EUR" !== a ? a : null);
  if ("INVENTORY" === e.kind) {
    const ids = rigInventoryItemIds(e),
      items = ids.map((id) => Store.get("inventory", id)).filter(Boolean);
    if ("RAM" === st && items.length) {
      const cur = "RSD" === a || "EUR" === a ? a : items[0].currency || "RSD",
        cost = items.reduce(
          (sum, r) => sum + inventoryAcquisitionCost(r, cur),
          0,
        ),
        originalPrice = items.reduce(
          (sum, r) =>
            sum +
            convert(
              Number(r.estimatedMarketValue) || 0,
              r.currency || cur,
              cur,
            ),
          0,
        ),
        first = items[0],
        details = inventoryRamDetails(first) || {},
        per =
          Number(details.moduleCapacity) || Number(details.totalCapacity) || 0,
        total = items.reduce((sum, r) => {
          const d = inventoryRamDetails(r) || {};
          return (
            sum + (Number(d.totalCapacity) || Number(d.moduleCapacity) || 0)
          );
        }, 0),
        speed = Number(details.ramSpeedMTs) || 0,
        cas = Number(details.casLatency) || 0,
        label =
          items.length +
          "× " +
          ((first.manufacturer || "") + " " + (first.model || "")).trim(),
        rr = ramRating({
          totalCapacity: total || per * items.length,
          moduleCount: items.length,
          perModuleCapacity: per,
          speed: speed,
          casLatency: cas,
        });
      return {
        label: label,
        cost: cost,
        originalPrice: originalPrice,
        category: "RAM",
        condition: items.every((r) => r.condition === "WORKING")
          ? "WORKING"
          : "MIXED",
        status: items.map((r) => r.status).join("/"),
        items: items,
        pn:
          rr && rr.overall
            ? {
                type: "RAM",
                data: null,
                performance: rr.overall,
                tierIndex: rr.tierIndex,
                tier: rr.tier,
                ram: {
                  moduleCount: items.length,
                  perModuleCapacity: per,
                  totalCapacity: total || per * items.length,
                  speed: speed,
                  casLatency: cas,
                },
              }
            : null,
      };
    }
    const r = Store.get("inventory", e.inventoryItemId);
    if (!r)
      return {
        label: "(deleted inventory item)",
        cost: 0,
        originalPrice: 0,
        missing: !0,
      };
    const n = r.manufacturer + " " + r.model,
      s = st || ("MOTHERBOARD" === r.category ? "MOBO" : r.category),
      l = catalogFind(s, n);
    const cur = "RSD" === a || "EUR" === a ? a : r.currency || "RSD";
    return {
      label: n,
      cost: inventoryAcquisitionCost(r, cur),
      originalPrice: convert(
        Number(r.estimatedMarketValue) || 0,
        r.currency || cur,
        cur,
      ),
      category: r.category,
      condition: r.condition,
      status: r.status,
      item: r,
      catalogEntry: l || null,
      pn: rigPnFor(s, l),
    };
  }
  if ("CATALOG" === e.kind || ("PLANNED" === e.kind && e.catalogType)) {
    const r = e.catalogType || st,
      n = catalogFind(r, e.label);
    if ("RAM" === r) {
      const a = ramRating(e.ram),
        ddr = n ? n.technology || "DDR4" : "DDR4";
      return {
        label:
          (e.label || "(select RAM family)") +
          " " +
          ddr +
          (e.ram && e.ram.mixed
            ? ""
            : ramConfigText(e.ram)
              ? " " + ramConfigText(e.ram)
              : "") +
          (e.ram && e.ram.speed
            ? " " + e.ram.speed + " CL" + (e.ram.casLatency || "?")
            : ""),
        cost: e.cost || 0,
        originalPrice: e.originalPrice || 0,
        planned: !0,
        catalog: !!n,
        catalogEntry: n || null,
        ratedFromCaps: !!(e.label || (e.ram && e.ram.moduleCount)),
        pn:
          e.ram && a && a.overall
            ? {
                type: r,
                data: n || { technology: (e.ram && e.ram.technology) || "DDR4", model: e.label || "" },
                performance: a.overall,
                tierIndex: a.tierIndex,
                tier: a.tier,
                ram: {
                  moduleCount: e.ram.moduleCount,
                  perModuleCapacity: e.ram.perModuleCapacity,
                  totalCapacity: e.ram.totalCapacity,
                  speed: e.ram.speed,
                  casLatency: e.ram.casLatency,
                  voltage: e.ram.voltage,
                  partNumber: e.ram.partNumber,
                  matchedKit: e.ram.matchedKit,
                  rgb: e.ram.rgb,
                  xmp: e.ram.xmp,
                  expo: e.ram.expo,
                  technology: e.ram.technology,
                },
              }
            : null,
      };
    }
    return {
      label: e.label || "(select planned part)",
      cost: e.cost || 0,
      originalPrice: e.originalPrice || 0,
      planned: !0,
      catalog: !!n,
      catalogEntry: n || null,
      pn: rigPnFor(r, n),
    };
  }
  return {
    label: e.label || "(unnamed part)",
    cost: e.cost || 0,
    originalPrice: e.originalPrice || 0,
    planned: !0,
  };
}
function rigSlotTierClass(e) {
  const t = e && e.pn && e.pn.tier ? String(e.pn.tier).toUpperCase() : "";
  return t && "UNRATED" !== t ? " pn-tier-card " + pnTierClass(t) : "";
}
function rigPenaltyProfile(e) {
  let a = 0;
  const r = [],
    n = (s) => {
      const l = rigSlotResolved(e.slots[s]);
      return pnNorm(l && l.label);
    },
    s = n("RAM"),
    l = n("PSU"),
    o = n("STORAGE"),
    i = n("COOLER"),
    c = rigSlotResolved(e.slots.CPU, "CPU"),
    d = rigSlotResolved(e.slots.GPU, "GPU"),
    u = e.slots.RAM && e.slots.RAM.ram;
  if (u) {
    const e =
      Number(u.totalCapacity) ||
      Number(u.moduleCount || 0) * Number(u.perModuleCapacity || 0);
    (e &&
      e < 16 &&
      ((a += 5), r.push("RAM below 16 GB limits this gaming-rig class.")),
      1 === Number(u.moduleCount) &&
        ((a += 3),
        r.push("Single-channel RAM reduces practical gaming balance.")),
      /MIXED|MISMATCH/.test(pnNorm((u.notes || "") + " " + (u.model || ""))) &&
        r.push(
          "RAM configuration appears to use mismatched modules — verify capacity, speed, timings and voltage match.",
        ));
  } else if (s) {
    const e = parseInt((s.match(/(\d+)\s*GB/) || [])[1] || 0, 10);
    (e &&
      e < 16 &&
      ((a += 5), r.push("RAM below 16 GB limits this gaming-rig class.")),
      /SINGLE CHANNEL|1X\s*\d+\s*GB/.test(s) &&
        ((a += 3),
        r.push("Single-channel RAM reduces practical gaming balance.")));
  }
  if (l && d && d.pn) {
    const e = parseInt((l.match(/(\d{3,4})\s*W/) || [])[1] || 0, 10),
      t = 450 + 75 * d.pn.tierIndex;
    e &&
      e < t &&
      ((a += 6),
      r.push(
        "PSU capacity is below the PROFITNODE recommendation for this GPU tier (" +
          t +
          "W+).",
      ));
  }
  (o
    ? /\bHDD\b/.test(o) &&
      !/SSD|NVME/.test(o) &&
      ((a += 4), r.push("HDD-ONLY PRIMARY — add an SSD or NVMe boot drive."))
    : (a += 6),
    !i && c && c.pn && c.pn.tierIndex >= 3 && (a += 3));
  return { points: a, warnings: r };
}
function rigHardwareProfile(e) {
  const a = rigSlotResolved(e.slots.CPU, "CPU"),
    r = rigSlotResolved(e.slots.GPU, "GPU"),
    n = rigSlotResolved(e.slots.MOBO, "MOBO"),
    s = a && a.pn,
    l = r && r.pn,
    o = n && n.pn,
    i = rigPenaltyProfile(e),
    c = [];
  if (s && l && Math.abs(s.tierIndex - l.tierIndex) >= 2)
    c.push(
      "Severe CPU/GPU imbalance: " +
        s.tier +
        " CPU with " +
        l.tier +
        " GPU — the stronger part's capability is being wasted.",
    );
  if (s && o && s.tierIndex - o.tierIndex >= 2)
    c.push(
      "Motherboard tier (" +
        o.tier +
        ") is well below the CPU tier (" +
        s.tier +
        ") — check VRM strength, BIOS support, and upgrade headroom.",
    );
  if (!s || !l || !o)
    return {
      complete: !1,
      cpu: s || null,
      gpu: l || null,
      motherboard: o || null,
      performance: null,
      tierIndex: null,
      tier: null,
      comboScore: null,
      penaltyPoints: i.points,
      warnings: c.concat(i.warnings),
    };
  let gpuTier = l.tierIndex,
    cpuTier = s.tierIndex,
    moboTier = o.tierIndex;
  let gpuTierName = PN_GEAR_TIERS[gpuTier],
    cpuTierName = PN_GEAR_TIERS[cpuTier];

  let cpuDiff = cpuTier - gpuTier;
  let rigTier = gpuTier;
  if (cpuDiff <= -2 && cpuDiff >= -3) rigTier = Math.max(0, gpuTier - 1);
  else if (cpuDiff <= -4) rigTier = Math.max(0, gpuTier - 2);
  rigTier = Math.min(6, Math.max(0, rigTier));
  let perfScore =
    l.performance * PN_RIG_WEIGHTS.gpu +
    s.performance * PN_RIG_WEIGHTS.cpu +
    o.performance * PN_RIG_WEIGHTS.motherboard -
    i.points;
  perfScore = clamp(Math.round(perfScore), 0, 100);
  let combo = 0;
  let cpuDiffAbs = cpuTier - gpuTier;
  if (cpuDiffAbs === 0) combo += 70;
  else if (cpuDiffAbs === 1) combo += 66;
  else if (cpuDiffAbs === 2) combo += 58;
  else if (cpuDiffAbs === 3) combo += 58;
  else if (cpuDiffAbs >= 4) combo += 50;
  else if (cpuDiffAbs === -1) combo += 64;
  else if (cpuDiffAbs === -2) combo += 52;
  else if (cpuDiffAbs === -3) combo += 38;
  else if (cpuDiffAbs <= -4) combo += 20;
  let moboPenalty = 0;
  if (o && o.tierIndex != null) {
    let moboDiff = moboTier - gpuTier;
    if (moboDiff >= 0 || moboDiff >= -1) combo += 30;
    else if (moboDiff === -2) combo += 27;
    else if (moboDiff === -3) combo += 20;
    else if (moboDiff === -4) combo += 10;
    else combo += 0;
  } else combo += 30;
  combo = Math.min(100, Math.max(0, combo));
  let rigTierName = PN_GEAR_TIERS[rigTier];
  let tierDesc = gpuTierName + " GAMING RIG";
  if (rigTier < gpuTier) tierDesc += " (CPU-limited, was " + gpuTierName + ")";
  let synergyDesc = "";
  if (combo >= 90)
    synergyDesc =
      "GPU and CPU are well matched. Motherboard is fully suitable.";
  else if (combo >= 80)
    synergyDesc = "GPU and CPU are well matched. Minor imbalance.";
  else if (combo >= 70)
    synergyDesc = "GPU and CPU have minor imbalance. Motherboard is adequate.";
  else if (combo >= 60) synergyDesc = "Noticeable CPU/GPU imbalance.";
  else if (combo >= 50) synergyDesc = "Significant CPU/GPU imbalance.";
  else if (combo >= 40)
    synergyDesc = "Heavy CPU bottleneck or motherboard limitation.";
  else if (combo >= 30)
    synergyDesc = "Severe CPU bottleneck or motherboard limitation.";
  else synergyDesc = "Critical CPU bottleneck or motherboard incompatibility.";
  return {
    complete: !0,
    cpu: s,
    gpu: l,
    motherboard: o,
    performance: clamp(
      Math.round(
        l.performance * PN_RIG_WEIGHTS.gpu +
          s.performance * PN_RIG_WEIGHTS.cpu +
          o.performance * PN_RIG_WEIGHTS.motherboard -
          i.points,
      ),
      0,
      100,
    ),
    tierIndex: rigTier,
    tier: rigTierName,
    comboScore: combo,
    tierDesc: tierDesc,
    comboDesc: synergyDesc,
    penaltyPoints: i.points,
    warnings: c.concat(i.warnings),
  };
}
/* Rig amounts are canonical RSD (slot costs are stored through displayValueToRsd). Rig finals always read in EUR: convert, never relabel. */
function rigMoney(v) {
  return money(rsdToEur(Number(v) || 0), "EUR");
}
/* Same figure for HTML screens: hovering shows the RSD amount behind it. */
function rigMoneyTip(v) {
  return (
    '<span class="pn-rsd-tip" title="' +
    money(Number(v) || 0, "RSD") +
    '">' +
    rigMoney(v) +
    "</span>"
  );
}
/* Slots that point at Vault items an earlier slot of the same rig already uses: [{slot, ids}]. */
function rigRepeatedVaultSlots(rig) {
  const seen = new Set(),
    out = [];
  RIG_SLOTS.forEach((k) => {
    const ids = rigInventoryItemIds(rig && rig.slots && rig.slots[k]);
    if (!ids.length) return;
    const again = ids.filter((id) => seen.has(id));
    again.length && out.push({ slot: k, ids: again, all: again.length === ids.length });
    ids.forEach((id) => seen.add(id));
  });
  return out;
}
function rigDerived(e) {
  let a = 0,
    r = 0;
  const repeated = new Set(rigRepeatedVaultSlots(e).filter((x) => x.all).map((x) => x.slot));
  RIG_SLOTS.forEach((n) => {
    if (repeated.has(n)) return; // one physical part is counted once, exactly like PN_BUDGET.rigModel
    const s = rigSlotResolved(e.slots[n], "RSD", n);
    s && ((a += s.cost || 0), (r += s.originalPrice || 0));
  });
  let post = 0;
  try {
    post =
      globalThis.PN_RIG_POSTAGE && PN_RIG_POSTAGE.reserveTotal
        ? Math.max(0, Number(PN_RIG_POSTAGE.reserveTotal(e)) || 0)
        : 0;
  } catch (_e) {}
  const parts = a;
  a = parts + post;
  const n = (e.expectedSalePrice || 0) - a,
    s = r - parts;
  return {
    totalCost: a,
    partsCost: parts,
    postage: post,
    originalPartsValue: r,
    partsProfit: s,
    partsMargin: Calc.profitMargin(s, r),
    profit: n,
    roi: Calc.roi(n, a),
    margin: Calc.profitMargin(n, e.expectedSalePrice || 0),
    hardware: rigHardwareProfile(e),
  };
}
function detectCpuSocket(e) {
  let t = e.match(/RYZEN\s*[3579]?\s*(\d{3,})/);
  if (t) {
    const e = parseInt(t[1], 10);
    if (e >= 1e3 && e < 7e3) return "AM4";
    if (e >= 7e3) return "AM5";
  }
  if (((t = e.match(/I[3579][- ]?(\d{4,5})/)), t)) {
    const e = t[1],
      a =
        5 === e.length
          ? parseInt(e.slice(0, 2), 10)
          : parseInt(e.slice(0, 1), 10);
    if (a >= 6 && a <= 9) return "LGA1151";
    if (a >= 10 && a <= 11) return "LGA1200";
    if (a >= 12) return "LGA1700";
  }
  return null;
}
function detectMoboSocket(e) {
  if (
    /AM5|X870|X670|B850|B840|B650|A620|PRO 665|PRO 600|PRO\s?WS|\b665\b/.test(e)
  )
    return "AM5";
  if (/AM4|X570|X470|X370|B550|B450|B350|A320/.test(e)) return "AM4";
  if (/Z790|B760|H770|Z690|B660|H610/.test(e)) return "LGA1700";
  if (/Z490|B460|H470|Z590|B560|H510/.test(e)) return "LGA1200";
  if (/Z390|B365|H310|Z370|B360/.test(e)) return "LGA1151";
  return null;
}
const PN_CHIPSET_PCIE = {
  GPU: {
    X870E: 5,
    X870: 5,
    X670E: 5,
    B650E: 5,
    X670: 4,
    B850: 4,
    B650: 4,
    B840: 4,
    A620: 4,
    A620A: 4,
    "PRO 665": 4,
    "PRO 600": 4,
  },
  M2: {
    X870E: 5,
    X870: 5,
    X670E: 5,
    B650E: 5,
    X670: 5,
    B850: 5,
    B650: 4,
    B840: 4,
    A620: 4,
    A620A: 4,
    "PRO 665": 5,
    "PRO 600": 4,
  },
};
function moboChipsetOfLabel(e) {
  e = String(e || "").toUpperCase();
  const h = [
    "X870E",
    "X670E",
    "B650E",
    "X870",
    "X670",
    "B850",
    "B840",
    "B650",
    "A620A",
    "A620",
    "PRO 665",
    "PRO 600",
  ];
  for (const c of h) if (e.includes(c)) return c;
  if (/PRO\s?WS|\b665\b/.test(e)) return "PRO 665";
  return null;
}
function detectMoboPcieGeneration(e) {
  const c = moboChipsetOfLabel(e);
  if (c && PN_CHIPSET_PCIE.GPU[c] !== undefined) return PN_CHIPSET_PCIE.GPU[c];
  if (/Z790|Z690|B760|B660|H770/.test(e)) return 5;
  if (/X570|B550|Z590|B560/.test(e)) return 4;
  if (
    /X470|X370|B450|B350|A320|Z490|B460|Z390|Z370|B365|B360|H370|H310/.test(e)
  )
    return 3;
  return null;
}
function detectMoboStoragePcieGeneration(e) {
  const c = moboChipsetOfLabel(e);
  if (c && PN_CHIPSET_PCIE.M2[c] !== undefined) return PN_CHIPSET_PCIE.M2[c];
  return detectMoboPcieGeneration(e);
}
function moboGpuPcieGen(b) {
  if (b) {
    const g = Number(b.primary_pcie_generation);
    if (Number.isFinite(g)) return g;
    const c = b.chipset ? moboChipsetOfLabel(b.chipset) : null;
    if (c && PN_CHIPSET_PCIE.GPU[c] !== undefined)
      return PN_CHIPSET_PCIE.GPU[c];
  }
  return null;
}
function moboStoragePcieGen(b) {
  if (b) {
    const gs = (b.m2_details || "").match(/PCIE\s*(\d)/gi);
    if (gs && gs.length)
      return Math.max.apply(
        null,
        gs.map((x) => Number(x.replace(/\D/g, ""))),
      );
    const c = b.chipset ? moboChipsetOfLabel(b.chipset) : null;
    if (c && PN_CHIPSET_PCIE.M2[c] !== undefined) return PN_CHIPSET_PCIE.M2[c];
  }
  return null;
}
function storagePcieGeneration(e) {
  if (!e || !e.pn || !e.pn.data) return null;
  const t = String(e.pn.data.interface || "").match(/PCIE\s*(\d)/i);
  return t ? Number(t[1]) : null;
}
const PN_MOBO_FORM_FACTOR_LABELS = {
  ITX: "ITX",
  MATX: "mATX",
  ATX: "ATX",
  EATX: "E-ATX",
};
function normalizeMotherboardFormFactor(e) {
  const t = String(e || "")
    .trim()
    .toUpperCase()
    .replace(/_/g, " ");
  return "MINI-ITX" === t || "MINI ITX" === t || "ITX" === t
    ? "ITX"
    : "MICRO-ATX" === t || "MICRO ATX" === t || "MATX" === t || "M-ATX" === t
      ? "MATX"
      : "ATX" === t
        ? "ATX"
        : "E-ATX" === t || "EATX" === t || "EXTENDED ATX" === t
          ? "EATX"
          : null;
}
function motherboardCatalogFormFactor(e) {
  return normalizeMotherboardFormFactor(
    e && e.pn && e.pn.data && e.pn.data.form_factor,
  );
}
function motherboardCatalogSummary(e) {
  const t = normalizeMotherboardFormFactor(e && e.form_factor),
    a = [];
  return (
    t && a.push("FORM " + PN_MOBO_FORM_FACTOR_LABELS[t]),
    e && e.socket && a.push("SOCKET " + String(e.socket).toUpperCase()),
    e && e.chipset && a.push("CHIPSET " + String(e.chipset).toUpperCase()),
    escHtml(a.join(" · "))
  );
}
function cpuLikelyHasIGPU(e) {
  if (/RYZEN/.test(e)) return /\dG\b|\bG\b/.test(e);
  if (/CORE\s?I[3579]|INTEL/.test(e)) return !/F\b/.test(e);
  return null;
}
function rigWarnings(e) {
  const t = e.currency || "RSD",
    a = (r) => rigSlotResolved(e.slots[r], t, r),
    n = (e) => (e ? String(e.label || "").toUpperCase() : ""),
    s = [];
  const l = a("CPU"),
    o = a("GPU"),
    i = a("RAM"),
    c = a("MOBO"),
    d = a("PSU"),
    m = a("STORAGE"),
    v = STORAGE_SLOT_KEYS.slice(1).map(a).filter(Boolean);
  if (l && c) {
    const e = detectCpuSocket(n(l)),
      t = detectMoboSocket(n(c));
    e &&
      t &&
      e !== t &&
      s.push(
        "CPU platform (" +
          e +
          ") doesn't match the motherboard platform (" +
          t +
          ") — check socket compatibility.",
      );
  }
  if (i && c) {
    const e = /DDR5/.test(n(i))
        ? "DDR5"
        : /DDR4/.test(n(i))
          ? "DDR4"
          : /DDR3/.test(n(i))
            ? "DDR3"
            : null,
      t = /DDR5/.test(n(c))
        ? "DDR5"
        : /DDR4/.test(n(c))
          ? "DDR4"
          : /DDR3/.test(n(c))
            ? "DDR3"
            : (function () {
                const s = detectMoboSocket(n(c));
                return s === "AM5" ? "DDR5" : s === "LGA1700" ? "DDR4" : null;
              })();
    e &&
      t &&
      e !== t &&
      s.push(
        "RAM is " +
          e +
          " but the motherboard listing mentions " +
          t +
          " — verify memory compatibility.",
      );
  }
  if (d) {
    const e = n(d).match(/(\d{3,4})\s*W/),
      t = e ? parseInt(e[1], 10) : null;
    if (t) {
      const e =
          /RTX\s?40[789]0|RTX\s?50[789]0|RTX\s?30[89]0|RX\s?9[0-9]00|RX\s?7[89]00|RX\s?6[89]00/.test(
            n(o),
          ),
        a = o ? (e ? 650 : 450) : 300;
      t < a &&
        s.push(
          "PSU wattage (" +
            t +
            "W) looks low for this build — recommend " +
            a +
            "W+.",
        );
    } else
      s.push(
        "Couldn't read a wattage from the PSU part name — double check it can handle this build.",
      );
  }
  m || s.push("No primary storage selected.");
  const h = c
    ? moboStoragePcieGen(c.pn && c.pn.data) ||
      detectMoboStoragePcieGeneration(n(c))
    : null;
  [m].concat(v).forEach((e) => {
    const t = storagePcieGeneration(e);
    t &&
      h &&
      t > h &&
      s.push(
        "COMPATIBLE — PCIe SPEED LIMITED: " +
          e.label +
          " is Gen " +
          t +
          " on a Gen " +
          h +
          " motherboard platform.",
      );
  });
  if (!o && l) {
    const e = cpuLikelyHasIGPU(n(l));
    !1 === e &&
      s.push(
        "No GPU selected and the CPU likely has no integrated graphics — this rig may have no video output.",
      );
  }
  return s.concat(rigHardwareProfile(e).warnings);
}
function rigEmptySlotLabel(slotKey) {
  return "— " + RIG_SLOT_LABELS[slotKey].toUpperCase() + " EMPTY —";
}
function soleUnassignedMatch(category) {
  const matches = Store.all("inventory").filter(
    (i) =>
      i.category === category &&
      !i.assignedRigId &&
      !i.assignedProjectId &&
      "SOLD" !== i.status,
  );
  return 1 === matches.length ? matches[0] : null;
}
/* What the parts would fetch sold one by one, in canonical RSD like every other rig amount:
   every slot's market value (Vault and planned parts alike; client-owned parts count 0), the same
   figure rigDerived reports as originalPartsValue. */
function rigPartsOutValue(rig) {
  let total = 0;
  RIG_SLOTS.forEach((k) => {
    const s = rigSlotResolved(rig.slots[k], "RSD", k);
    s && (total += Number(s.originalPrice) || 0);
  });
  return total;
}
function suggestedSalePrice(totalCost, targetMarginPct) {
  return totalCost / (1 - targetMarginPct / 100);
}
function rigReserveWarnings(rig) {
  if (!rig || !["PLANNED", "TEST_BUILD"].includes(rig.status)) return [];
  const out = [],
    others = Store.all("rigs").filter(
      (r) => r.id !== rig.id && !["SOLD", "DISASSEMBLED"].includes(r.status),
    );
  RIG_SLOTS.forEach((slotKey) => {
    const ids = rigInventoryItemIds(rig.slots[slotKey]);
    if (!ids.length) return;
    others.forEach((other) => {
      const conflict = RIG_SLOTS.some((k) =>
        rigInventoryItemIds(other.slots[k]).some((id) => ids.includes(id)),
      );
      conflict &&
        out.push(
          "This " +
            RIG_SLOT_LABELS[slotKey] +
            " shares inventory with " +
            other.family +
            " / " +
            other.variantName +
            " — you can only physically build one of these.",
        );
    });
  });
  return out;
}
function bcShort(t, n) {
  t = String(t || "");
  return t.length > n && n > 0 ? t.slice(0, n - 1) + "…" : t;
}
function bcIcon(status) {
  return status === "PASS"
    ? "▪"
    : status === "FAIL"
      ? "✖"
      : status === "INFO"
        ? "•"
        : "◆";
}
function bcTone(level, tv) {
  return level === "FAIL"
    ? "var(--red-wash)"
    : level === "WARN" || tv === 1
      ? "var(--sem-warning-wash)"
      : level === "PASS"
        ? "var(--green-wash)"
        : "var(--bg-alt)";
}
function bcColor(level) {
  return level === "FAIL"
    ? "var(--sem-fail)"
    : level === "WARN"
      ? "var(--sem-warning)"
      : level === "PASS"
        ? "var(--sem-positive)"
        : "var(--sem-neutral)";
}
function bcChip(label, txt, level) {
  return (
    '<span class="pn-bc-chip" style="background:' +
    bcTone(level) +
    ";color:" +
    bcColor(level) +
    ";border-color:" +
    (level === "PASS"
      ? "var(--green-dim)"
      : level === "FAIL"
        ? "var(--red-dim)"
        : level === "WARN"
          ? "var(--sem-warning-dim)"
          : "var(--border-strong)") +
    '">' +
    label +
    " <b>" +
    txt +
    "</b></span>"
  );
}
function bcDetailText(c) {
  const t = bcShort(c.detail, 120),
    d = t.indexOf(" — ");
  let body = d >= 0 ? t.slice(d + 3) : t;
  const up = String(c.label || "").toUpperCase();
  body.startsWith(up) && (body = body.slice(up.length).replace(/^[\s:—]+/, ""));
  return body || t;
}
function coreDiagnose(msg) {
  const t = pnNorm(msg || "");
  let id = "CORE_DIAGNOSTIC",
    level = "UNVERIFIED",
    label = "Completeness";
  if (/CPU|PLATFORM|SOCKET|CHIPSET/.test(t) && /DOESN T MATCH/.test(t)) {
    id = "CORE_CPU_SOCKET";
    level = "FAIL";
    label = "CPU platform";
  } else if (
    /DDR[345]/.test(t) &&
    /RAM IS/.test(t) &&
    /BUT THE MOTHERBOARD/.test(t)
  ) {
    id = "CORE_RAM_TYPE";
    level = "FAIL";
    label = "RAM compatibility";
  } else if (/MOTHERBOARD FORM FACTOR/.test(t) && /NOT FIT/.test(t)) {
    id = "CORE_FORM_FACTOR";
    level = "WARN";
    label = "Motherboard fit";
  } else if (/ALSO PLANNED FOR/.test(t)) {
    id = "CORE_INVENTORY_CONFLICT";
    level = "WARN";
    label = "Shared parts";
  } else if (/COMPATIBLE — PCIE SPEED LIMITED/.test(t)) {
    id = "CORE_STORAGE_PCIE";
    level = "INFO";
    label = "Storage PCIe limit";
  } else if (/NO VIDEO OUTPUT/.test(t)) {
    id = "CORE_VIDEO_OUTPUT";
    level = "WARN";
    label = "Video output";
  } else if (/NO COOLER|MISSING COOLER/.test(t)) {
    id = "CORE_MISSING_COOLER";
    level = "FAIL";
    label = "CPU cooler";
  } else if (
    t.includes("NO PRIMARY STORAGE") ||
    t.includes("COULD N T READ") ||
    t.includes("UNAVAILABLE") ||
    t.includes("UNVERIFIED")
  ) {
    level = "UNVERIFIED";
  }
  return id && { id: id, status: level, label: label, detail: msg };
}
const BC_SEVERITY = {
  PASS: 0,
  INFO: 0,
  UNVERIFIED: 1,
  WARN: 2,
  WARNING: 2,
  FAIL: 3,
};
function bcStatus(e) {
  e = String(e || "UNVERIFIED").toUpperCase();
  return "WARNING" === e
    ? "WARN"
    : BC_SEVERITY.hasOwnProperty(e)
      ? e
      : "UNVERIFIED";
}
function bcWorst(e) {
  let t = 0,
    a = null;
  (e || []).forEach((e) => {
    const r = BC_SEVERITY[bcStatus(e.status)];
    if (r >= t) ((t = r), (a = e));
  });
  return {
    level:
      3 === t ? "FAIL" : 2 === t ? "WARN" : 1 === t ? "UNVERIFIED" : "PASS",
    finding: a,
  };
}
function bcCoreStatus(e) {
  const t = pnNorm(e);
  return /COULDN T READ|UNVERIFIED|UNKNOWN|UNAVAILABLE/.test(t)
    ? "UNVERIFIED"
    : /DOESN T MATCH|MAY NOT FIT/.test(t)
      ? "FAIL"
      : "WARN";
}
function collectBuildCheckFindings(rig) {
  if (!rig) return [];
  const enc = (typeof window !== "undefined" && window.__pnEnclosure) || null,
    integrity = enc && enc.integrity ? enc.integrity(rig) : null,
    pmp = typeof psuMatchProfile !== "undefined" ? psuMatchProfile(rig) : null;
  const checks = ((integrity && integrity.checks) || [])
    .filter((e) => e.id !== "PSU_SUITABILITY")
    .map((e) => {
      let t = bcStatus(e.status);
      return (
        "WARN" === t &&
          [
            "MOBO_FORM_FACTOR",
            "GPU_CLEARANCE",
            "COOLER_HEIGHT",
            "RADIATOR_FIT",
            "PSU_FORM_FACTOR",
            "CPU_SOCKET",
          ].includes(e.id) &&
          (t = "FAIL"),
        { id: e.id, status: t, label: e.label, detail: e.detail }
      );
    });
  const quality = rigHardwareProfile(rig).warnings || [];
  const core = rigWarnings(rig)
    .concat(rigReserveWarnings(rig))
    .filter((e) => !quality.includes(e))
    .filter((e) => !/PSU|WATTAGE|CONNECTOR|GPU PSU/.test(pnNorm(e)))
    .map(coreDiagnose)
    .filter(Boolean);
  const psu = [];
  if (pmp && pmp.selected) {
    const req = pmp.requirement,
      min = req && Number(req.reference_minimum_psu_w),
      zoneMin = req && Number(req.pn_suggested_psu_min_w),
      zoneMax = req && Number(req.pn_suggested_psu_max_w),
      need =
        req && typeof gpuConnectorNeed === "function"
          ? gpuConnectorNeed(req)
          : null,
      w =
        pmp.wattageStatus === "BELOW MINIMUM"
          ? "FAIL"
          : pmp.wattageStatus === "MINIMUM RANGE"
            ? "WARN"
            : ["UNKNOWN", "UNVERIFIED"].includes(pmp.wattageStatus)
              ? "UNVERIFIED"
              : "PASS";
    psu.push({
      id: "PSU_CAPACITY",
      status: pmp.watts ? "PASS" : "UNVERIFIED",
      label: "PSU capacity",
      detail: pmp.watts
        ? String(pmp.watts) + "W selected PSU capacity is known."
        : "Selected PSU wattage could not be verified.",
    });
    psu.push({
      id: "GPU_PSU_BASELINE",
      status: min ? "PASS" : "UNVERIFIED",
      label: "GPU PSU baseline",
      detail: min
        ? String(req.model) +
          " reference minimum " +
          min +
          "W" +
          (zoneMin
            ? " · PROFITNODE recommended " +
              zoneMin +
              (zoneMax && zoneMax !== zoneMin ? "–" + zoneMax : "") +
              "W"
            : "") +
          "."
        : "No structured GPU PSU recommendation is available.",
    });
    psu.push({
      id: "PSU_WATTAGE",
      status: w,
      label: "Wattage compatibility",
      detail: pmp.watts
        ? String(pmp.watts) + "W · " + pmp.wattageStatus
        : "PSU wattage could not be verified.",
    });
    psu.push({
      id: "GPU_CONNECTOR_REQUIREMENT",
      status:
        need &&
        (need.kind === "NONE" || need.kind === "ALT16" || need.count > 0)
          ? "PASS"
          : "UNVERIFIED",
      label: "GPU connector baseline",
      detail: need
        ? need.kind === "NONE"
          ? "Reference GPU requires no auxiliary power."
          : need.raw
            ? "Reference GPU baseline: " +
              need.raw +
              (req && req.aib_may_vary ? " · exact AIB may vary." : ".")
            : "GPU connector baseline could not be normalized."
        : "No structured GPU connector requirement is available.",
    });
    psu.push({
      id: "PSU_QUALITY",
      status: null == pmp.qualityScore ? "UNVERIFIED" : "PASS",
      label: "PSU quality",
      detail:
        null == pmp.qualityScore
          ? "No catalog grade available."
          : String(pmp.qualityScore) +
            " / 100 · " +
            String(pmp.qualityClass || "—"),
    });
    psu.push({
      id: "PSU_SAFETY",
      status:
        pmp.safety === "REJECT"
          ? "FAIL"
          : pmp.safety === "CAUTION"
            ? "WARN"
            : ["APPROVED", "ACCEPTABLE"].includes(pmp.safety)
              ? "PASS"
              : "UNVERIFIED",
      label: "PSU safety",
      detail: String(pmp.safety || "UNVERIFIED"),
    });
    psu.push({
      id: "PSU_CONNECTORS",
      status:
        pmp.connectorStatus === "MISMATCH"
          ? "FAIL"
          : pmp.connectorStatus === "PASS"
            ? "PASS"
            : "UNVERIFIED",
      label: "PSU connector availability",
      detail: pmp.connectorDetail || pmp.connectorStatus || "Unverified",
    });
  }
  const seen = new Set();
  return core
    .concat(checks, psu)
    .filter((e) => {
      const t = pnNorm(e.id + " " + e.detail);
      if (seen.has(t)) return !1;
      return (seen.add(t), !0);
    })
    .filter(
      (e) =>
        !(
          "CORE_CPU_SOCKET" === e.id &&
          checks.some((c) => "CPU_PLATFORM" === c.id && "FAIL" === c.status)
        ) &&
        !(
          "CORE_RAM_TYPE" === e.id &&
          checks.some((c) => "RAM_PLATFORM" === c.id && "FAIL" === c.status)
        ),
    );
}
function buildCheckModel(rig) {
  const findings = collectBuildCheckFindings(rig),
    counts = { PASS: 0, INFO: 0, UNVERIFIED: 0, WARN: 0, FAIL: 0 };
  findings.forEach((e) => counts[bcStatus(e.status)]++);
  const compatibility = counts.FAIL
      ? "FAIL"
      : counts.WARN
        ? "WARNING"
        : counts.PASS || counts.INFO
          ? "PASS"
          : "UNVERIFIED",
    verification =
      counts.UNVERIFIED || !findings.length ? "PARTIAL" : "COMPLETE";
  return {
    findings: findings,
    counts: counts,
    verdict: compatibility,
    compatibility: compatibility,
    verification: verification,
  };
}
function bcTileKey(id) {
  if (["PSU_FORM_FACTOR", "AIRFLOW", "CORE_FORM_FACTOR"].includes(id))
    return "case";
  if (
    id.startsWith("PSU_") ||
    ["GPU_PSU_BASELINE", "GPU_CONNECTOR_REQUIREMENT"].includes(id)
  )
    return "psu";
  if (
    [
      "COOLER_SUFFICIENCY",
      "COOLER_OPERATING_NOTE",
      "CPU_SOCKET",
      "MISSING_COOLER",
      "CORE_MISSING_COOLER",
    ].includes(id)
  )
    return "cooling";
  if (
    [
      "MOBO_FORM_FACTOR",
      "GPU_CLEARANCE",
      "COOLER_HEIGHT",
      "RADIATOR_FIT",
    ].includes(id)
  )
    return "fit";
  return "integrity";
}
function bcTileSets(findings) {
  const out = { integrity: [], cooling: [], fit: [], case: [], psu: [] };
  findings.forEach((e) => {
    const k = bcTileKey(e.id);
    (out[k] = out[k] || []).push(e);
  });
  return out;
}
function renderBuildCheck() {
  const rig = state.rigDraft;
  if (!rig) return "";
  const model = buildCheckModel(rig),
    findings = model.findings,
    counts = model.counts,
    verdict = model.verdict;
  function bcTile(label, list, key) {
    const w = list.length
        ? bcWorst(list)
        : { level: "UNVERIFIED", finding: null },
      c = { PASS: 0, INFO: 0, UNVERIFIED: 0, WARN: 0, FAIL: 0 };
    list.forEach((e) => c[bcStatus(e.status)]++);
    const partial = c.UNVERIFIED > 0 && (c.PASS > 0 || c.INFO > 0),
      word = !list.length
        ? "NONE"
        : partial && !c.FAIL && !c.WARN
          ? c.PASS + " PASS / " + c.UNVERIFIED + " UNVERIFIED"
          : "WARN" === w.level
            ? "WARNING"
            : "UNVERIFIED" === w.level
              ? "CHECK"
              : w.level;
    return (
      '<div class="pn-bc-tile" data-bc-tile="' +
      key +
      '" data-bc-pass="' +
      c.PASS +
      '" data-bc-unverified="' +
      c.UNVERIFIED +
      '"><div class="pn-bc-tile-line"><span class="pn-bc-tile-label">' +
      label +
      '</span><span class="pn-bc-chip pn-bc-status' +
      (partial ? " is-partial" : "") +
      '" data-bc-level="' +
      w.level +
      '" style="background:' +
      bcTone(w.level, 0) +
      ";color:" +
      bcColor(w.level) +
      ";border-color:" +
      (w.level === "FAIL"
        ? "var(--red-dim)"
        : w.level === "WARN"
          ? "var(--sem-warning-dim)"
          : w.level === "PASS"
            ? "var(--green-dim)"
            : "var(--border-strong)") +
      '">' +
      word +
      "</span></div></div>"
    );
  }
  const ts = bcTileSets(findings),
    integrity0 = ts.integrity,
    cooling0 = ts.cooling,
    fit0 = ts.fit,
    caseRows0 = ts.case,
    psu0 = ts.psu;
  const details = findings,
    rows = details.length
      ? details
          .map(
            (e) =>
              '<div class="pn-integrity-row is-' +
              bcStatus(e.status).toLowerCase() +
              '" data-bc-finding="' +
              escAttr(e.id) +
              '" data-bc-level="' +
              bcStatus(e.status) +
              '"><b>' +
              escHtml(bcShort(String(e.label).toUpperCase(), 24)) +
              "</b><span>" +
              escHtml(e.detail) +
              "</span></div>",
          )
          .join("")
      : '<div class="pn-integrity-row is-pass"><b>PASS</b><span>Every available compatibility check is verified compatible.</span></div>';
  const open = counts.FAIL > 0 || counts.WARN > 0;
  const exportMenu =
    '<div class="pn-bc-export"><details class="pn-bc-export-menu"><summary>EXPORT BUILD</summary><div class="pn-bc-export-panel"><button type="button" class="btn btn-sm" data-rig-export="plain">COPY BUILD</button><button type="button" class="btn btn-sm" data-rig-export="ai">COPY FOR AI REVIEW</button></div></details></div>';
  const verification = model.verification,
    vLevel = verification === "COMPLETE" ? "PASS" : "UNVERIFIED";
  return (
    '<div class="panel pn-build-check" data-build-check-verdict="' +
    verdict +
    '" data-build-check-verification="' +
    verification +
    '"><div class="panel-head pn-bc-head"><h2>Build Check</h2><div class="pn-bc-head-actions"><span class="pn-bc-axis"><i>COMPATIBILITY</i><b class="pn-bc-verdict" style="background:' +
    bcTone("WARNING" === verdict ? "WARN" : verdict) +
    ";color:" +
    bcColor("WARNING" === verdict ? "WARN" : verdict) +
    ";border-color:" +
    (verdict === "FAIL"
      ? "var(--red-dim)"
      : verdict === "WARNING"
        ? "var(--sem-warning-dim)"
        : verdict === "PASS"
          ? "var(--green-dim)"
          : "var(--border-strong)") +
    '">' +
    bcIcon(verdict) +
    " " +
    verdict +
    '</b></span><span class="pn-bc-axis"><i>VERIFICATION</i><b class="pn-bc-verdict" style="background:' +
    bcTone(vLevel) +
    ";color:" +
    bcColor(vLevel) +
    ";border-color:" +
    (verification === "COMPLETE"
      ? "var(--green-dim)"
      : "var(--border-strong)") +
    '">' +
    verification +
    "</b></span>" +
    exportMenu +
    "</div></div>" +
    '<div class="pn-bc-chips">' +
    bcChip("FAILING", counts.FAIL, counts.FAIL ? "FAIL" : "PASS") +
    bcChip("WARNINGS", counts.WARN, counts.WARN ? "WARN" : "PASS") +
    bcChip(
      "UNVERIFIED",
      counts.UNVERIFIED,
      counts.UNVERIFIED ? "UNVERIFIED" : "PASS",
    ) +
    bcChip("NOTES", counts.INFO, counts.INFO ? "INFO" : "PASS") +
    bcChip("VERIFIED", counts.PASS, counts.PASS ? "PASS" : "UNVERIFIED") +
    "</div>" +
    '<div class="pn-bc-tiles">' +
    bcTile("Build Integrity", integrity0, "build-integrity") +
    bcTile("PSU &amp; Wattage", psu0, "psu") +
    bcTile("Cooling", cooling0, "cooling") +
    bcTile("Fit &amp; Clearances", fit0, "fit") +
    bcTile("Case / Form Factor", caseRows0, "case") +
    "</div>" +
    '<details class="pn-bc-details"' +
    (open ? " open" : "") +
    "><summary>SHOW DETAILS (" +
    details.length +
    ')</summary><div class="pn-integrity-list pn-bc-details-list">' +
    rows +
    "</div></details></div>"
  );
}
function rigFamilies() {
  const e = Store.all("rigs"),
    t = {};
  e.forEach((e) => {
    (t[e.family] = t[e.family] || []).push(e);
  });
  return Object.keys(t)
    .sort()
    .map((e) => ({
      family: e,
      variants: t[e].sort((e, t) =>
        (t.updatedAt || t.createdAt || "").localeCompare(
          e.updatedAt || e.createdAt || "",
        ),
      ),
    }));
}
function newRigDraft(e) {
  return {
    id: null,
    family: e || "",
    variantName: "MAIN",
    status: "PLANNED",
    purpose: "FLIP",
    currency: displayCurrency(),
    slots: emptyRigSlots(),
    estimatedMarketValue: 0,
    expectedSalePrice: 0,
    targetMarginPct: null,
    salePrice: null,
    saleDate: null,
    notes: "",
  };
}
function setRigNotice(e, t) {
  ((state.rigNotice = { tone: e, text: t }), render());
}
function saveRigDraft() {
  const e = state.rigDraft;
  const current = e.id && Store.get("rigs", e.id);
  const reject = message => { setRigNotice("err", message); return null; };
  const bundleCheck = globalThis.PN_BUNDLE?.validateDraft(e);
  if (bundleCheck && !bundleCheck.ok) return reject(bundleCheck.error);
  if (e.id && !current) return reject("Rig no longer exists. Reopen the workshop.");
  if (e.status === "SOLD" || current && current.status === "SOLD")
    return reject("Sold hardware is preserved in Sales.");
  if (!physicalRig(e) && RIG_SLOTS.some(k => rigInventoryItemIds(e.slots[k]).some(id => !Store.get("inventory", id))))
    return reject("A selected Vault part no longer exists. Remove or replace it before saving.");
  if (physicalRig(current) && !physicalRig(e))
    return reject("Disassemble this rig before returning to planning.");
  const check = physicalRig(e) && validateRigVault(e, physicalRig(current));
  if (check && !check.ok) return reject(check.error);
  if (physicalRig(current) && RIG_SLOTS.some(k =>
      JSON.stringify(rigInventoryItemIds(current.slots[k])) !== JSON.stringify(rigInventoryItemIds(e.slots[k]))))
    return reject("Disassemble this rig before replacing installed parts.");
  ((e.family && e.family.trim()) || (e.family = "UNTITLED RIG"),
    (e.variantName && e.variantName.trim()) || (e.variantName = "MAIN"));
  const snapshot = JSON.parse(JSON.stringify(e));
  if (current?.marketDesk) snapshot.marketDesk = current.marketDesk;
  if (e.id) Store.update("rigs", e.id, snapshot);
  else {
    const t = snapshot;
    delete t.id;
    const a = Store.insert("rigs", t);
    ((e.id = a.id), (e.createdAt = a.createdAt));
  }
  if (check) bindRigParts(e.id, check.ids);
  return e.id;
}
function dashboardStats(e) {
  const t = Store.all("inventory"),
    a = Store.all("sales").filter(
      (e) => "function" != typeof saleIsCompleted || saleIsCompleted(e),
    ),
    n = (Store.all("projects"), e),
    s = Store.all("repairs").reduce(
      (e, t) => e + convert(t.cost, t.currency, n),
      0,
    ),
    l = t.reduce((e, t) => e + inventoryAcquisitionCost(t, n), 0),
    o = t
      .filter((e) => "SOLD" !== e.status)
      .reduce(
        (e, t) =>
          e + convert(Number(t.estimatedMarketValue) || 0, t.currency, n),
        0,
      ),
    i = a.reduce((e, t) => e + convert(t.buyerPrice, t.currency, n), 0),
    c = a.reduce(
      (e, t) => e + convert(saleDerived(t).profit, t.currency, n),
      0,
    ),
    d = a.reduce(
      (e, t) => e + convert(saleDerived(t).totalCost, t.currency, n),
      0,
    ),
    u = t
      .filter((e) => "SOLD" !== e.status)
      .reduce(
        (e, t) =>
          e +
          convert(Number(t.estimatedMarketValue) || 0, t.currency, n) -
          inventoryAcquisitionCost(t, n),
        0,
      ),
    p = Calc.roi(c, d),
    v = a.filter((e) => e.projectId).length,
    y = a.filter((e) => !e.projectId).length;
  let S = null;
  return (
    a.forEach((e) => {
      const t = convert(saleDerived(e).profit, e.currency, n);
      (!S || t > S.val) && (S = { val: t, name: e.itemName, currency: n });
    }),
    {
      totalCapitalInvested: l,
      currentInventoryValue: o,
      totalRevenue: i,
      realizedProfit: c,
      unrealizedProfit: u,
      lifetimeROI: p,
      pcsSold: v,
      componentsSold: y,
      bestFlip: S,
      totalRepairSpend: s,
    }
  );
}
const STALE_THRESHOLDS = { warnDays: 45, staleDays: 90 };
function staleInventoryItems() {
  const e = todayISO();
  return Store.all("inventory")
    .filter((e) => "IN_STORAGE" === e.status)
    .map((t) => ({
      item: t,
      daysHeld: Calc.daysHeld(t.purchaseDate, e),
    }))
    .filter(
      (e) => null != e.daysHeld && e.daysHeld >= STALE_THRESHOLDS.warnDays,
    )
    .sort((e, t) => t.daysHeld - e.daysHeld);
}
function classifyPlatform(e) {
  if (!e || "CPU" !== e.category) return null;
  const t = ((e.manufacturer || "") + " " + (e.model || "")).toUpperCase();
  let a = t.match(/RYZEN\s*[3579]?\s*(\d{3,})/);
  if (a) {
    const e = parseInt(a[1], 10);
    if (e >= 1e3 && e < 3e3) return "AM4 · Zen/Zen+";
    if (e >= 3e3 && e < 7e3) return "AM4 · Zen2/Zen3";
    if (e >= 7e3) return "AM5 · Zen4/Zen5";
  }
  if (((a = t.match(/I[3579][- ]?(\d{4,5})/)), a)) {
    const e = a[1],
      t =
        5 === e.length
          ? parseInt(e.slice(0, 2), 10)
          : parseInt(e.slice(0, 1), 10);
    if (t >= 6 && t <= 7) return "LGA1151 · 6th/7th Gen";
    if (t >= 8 && t <= 9) return "LGA1151v2 · 8th/9th Gen";
    if (t >= 10 && t <= 11) return "LGA1200 · 10th/11th Gen";
    if (t >= 12) return "LGA1700 · 12th Gen+";
  }
  return "Other / Unclassified";
}
function profitByDimension(e, t) {
  const a = {},
    r = (e, t) => {
      null != e && (a[e] = (a[e] || 0) + t);
    };
  return (
    Store.all("sales")
      .filter((e) => "function" != typeof saleIsCompleted || saleIsCompleted(e))
      .forEach((a) => {
        const n = convert(saleDerived(a).profit, a.currency, t);
        let matched = !1;
        if (a.projectId) {
          const s = Store.all("inventory").filter(
            (e) => e.assignedProjectId === a.projectId,
          );
          if (s.length) {
            matched = !0;
            const l =
              s.reduce((e, a) => e + inventoryAcquisitionCost(a, t), 0) || 1;
            s.forEach((a) => {
              const s = inventoryAcquisitionCost(a, t) / l;
              r(e(a), n * s);
            });
          }
        } else if (a.inventoryItemId) {
          const t = Store.get("inventory", a.inventoryItemId);
          t && ((matched = !0), r(e(t), n));
        }
        matched || r(e(a), n);
      }),
    a
  );
}
function profitByCategory(e) {
  return profitByDimension((e) => e.category, e);
}
function profitByPlatform(e) {
  return profitByDimension(classifyPlatform, e);
}
function profitBySource(e) {
  return profitByDimension((e) => STATUS_LABEL(e.source || "OTHER"), e);
}
function profitByCondition(e) {
  return profitByDimension((e) => STATUS_LABEL(e.condition || "—"), e);
}
const MONTH_ABBR = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];
function monthLabel(e) {
  const [t, a] = e.split("-");
  return MONTH_ABBR[parseInt(a, 10) - 1] + " '" + t.slice(2);
}
function profitByMonth(e) {
  const t = {};
  return (
    Store.all("sales")
      .filter((e) => "function" != typeof saleIsCompleted || saleIsCompleted(e))
      .forEach((a) => {
        const r = saleDerived(a),
          n = a.saleDate.slice(0, 7);
        t[n] = (t[n] || 0) + convert(r.profit, a.currency, e);
      }),
    Object.keys(t)
      .sort()
      .map((e) => ({ label: monthLabel(e), value: t[e] }))
  );
}
function analyticsStats(e) {
  const t = Store.all("sales").filter(
      (e) => "function" != typeof saleIsCompleted || saleIsCompleted(e),
    ),
    a = t.map((e) => saleDerived(e).roi).filter((e) => null != e && !isNaN(e)),
    r = t
      .map((e) => saleDerived(e).daysHeld)
      .filter((e) => null != e && !isNaN(e)),
    n = a.length ? a.reduce((e, t) => e + t, 0) / a.length : null,
    s = r.length ? r.reduce((e, t) => e + t, 0) / r.length : null,
    l = profitBySource(e),
    o = Object.keys(l).map((e) => ({
      label: e,
      value: l[e],
    }));
  let i = null,
    c = null;
  return (
    o.forEach((e) => {
      ((!i || e.value > i.value) && (i = e),
        (!c || e.value < c.value) && (c = e));
    }),
    { avgROI: n, avgDaysHeld: s, bestSource: i, worstSource: c }
  );
}
const downloadsReady =
  "undefined" != typeof window &&
  window.claude &&
  "function" == typeof window.claude.use
    ? window.claude.use("downloads")
    : Promise.resolve(null);
function setBackupNotice(e, t) {
  ((state.backupNotice = { tone: e, text: t }), render());
}
function browserDownload(e, t) {
  try {
    const a = e.endsWith(".json") ? "application/json" : "text/csv",
      r = new Blob([t], { type: a }),
      n = URL.createObjectURL(r),
      s = document.createElement("a");
    ((s.href = n),
      (s.download = e),
      document.body.appendChild(s),
      s.click(),
      document.body.removeChild(s),
      setTimeout(() => URL.revokeObjectURL(n), 1e3),
      setBackupNotice("ok", "Saved " + e + "."));
  } catch (t) {
    setBackupNotice(
      "err",
      "Could not save " + e + " — your browser blocked the download.",
    );
  }
}
async function saveGeneratedFile(e, t) {
  const a = await downloadsReady;
  if (a)
    try {
      (await a.save({
        filename: e,
        data: t,
      }),
        setBackupNotice("ok", "Saved " + e + "."));
    } catch (t) {
      const a = t && t.code;
      setBackupNotice(
        "err",
        "declined" === a
          ? "Save cancelled."
          : "rate_limited" === a
            ? "A save prompt is already open — try again in a moment."
            : "Could not save " + e + " (" + (a || "unknown error") + ").",
      );
    }
  else browserDownload(e, t);
}
function exportBackup() {
  const e = JSON.stringify(Store.load(), null, 2);
  saveGeneratedFile("profitnode-backup-" + todayISO() + ".json", e);
}
function csvEscape(e) {
  const t = null == e ? "" : String(e);
  return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function toCSV(e, t) {
  const a = e.map((e) => csvEscape(e.label)).join(","),
    r = t.map((t) => e.map((e) => csvEscape(e.get(t))).join(","));
  return [a].concat(r).join("\r\n");
}
const CSV_EXPORTS = {
  inventory: {
    label: "Inventory",
    columns: [
      { label: "Category", get: (e) => e.category },
      { label: "Manufacturer", get: (e) => e.manufacturer },
      { label: "Model", get: (e) => e.model },
      { label: "Purchase Date", get: (e) => e.purchaseDate },
      {
        label: "Purchase Price",
        get: (e) => e.purchasePrice,
      },
      { label: "Currency", get: (e) => e.currency },
      { label: "Est. Market Value", get: (e) => e.estimatedMarketValue },
      { label: "Condition", get: (e) => e.condition },
      { label: "Status", get: (e) => STATUS_LABEL(e.status) },
      { label: "Source", get: (e) => STATUS_LABEL(e.source || "OTHER") },
      { label: "Source Detail", get: (e) => e.sourceDetail || "" },
      {
        label: "Assigned Project",
        get: (e) => {
          const t = e.assignedProjectId
            ? Store.get("projects", e.assignedProjectId)
            : null;
          return t ? t.name : "";
        },
      },
      { label: "Notes", get: (e) => e.notes || "" },
    ],
  },
  sales: {
    label: "Sales",
    columns: [
      {
        label: "Item / Project",
        get: (e) => e.itemName,
      },
      { label: "Type", get: (e) => (e.projectId ? "PROJECT" : "COMPONENT") },
      { label: "Sale Date", get: (e) => e.saleDate },
      { label: "Sale Price", get: (e) => e.buyerPrice },
      {
        label: "Currency",
        get: (e) => e.currency,
      },
      { label: "Total Cost", get: (e) => saleDerived(e).totalCost },
      { label: "Profit", get: (e) => saleDerived(e).profit },
      { label: "Margin %", get: (e) => saleDerived(e).margin },
      { label: "ROI %", get: (e) => saleDerived(e).roi },
      { label: "Days Held", get: (e) => saleDerived(e).daysHeld },
      { label: "Notes", get: (e) => e.notes || "" },
    ],
  },
  repairs: {
    label: "Repairs",
    columns: [
      {
        label: "Item",
        get: (e) => {
          const t = Store.get("inventory", e.inventoryItemId);
          return t ? t.manufacturer + " " + t.model : "";
        },
      },
      { label: "Date", get: (e) => e.date },
      {
        label: "Description",
        get: (e) => e.description || "",
      },
      { label: "Cost", get: (e) => e.cost },
      { label: "Currency", get: (e) => e.currency },
    ],
  },
};
function exportCSV(e) {
  const t = CSV_EXPORTS[e];
  if (!t) return;
  const a = toCSV(t.columns, Store.all(e));
  saveGeneratedFile("profitnode-" + e + "-" + todayISO() + ".csv", a);
}
function inspectBackupFile(e) {
  const t = [
    "projects",
    "inventory",
    "deals",
    "sales",
    "timeline",
    "plans",
    "repairs",
    "rigs",
    "roadTo",
    "quests",
  ].filter((t) => Array.isArray(e[t]));
  if (e.treasury && "object" == typeof e.treasury) t.push("treasury");
  if (e.myRig && "object" == typeof e.myRig && !Array.isArray(e.myRig))
    t.push("myRig");
  if (!t.length) return null;
  const a = {};
  return (
    t.forEach((t) => {
      a[t] =
        "treasury" === t
          ? Array.isArray(e.treasury.snapshots)
            ? e.treasury.snapshots.length
            : 0
          : "myRig" === t
            ? 1
            : e[t].length;
    }),
    a
  );
}
function readBackupFile(e) {
  const t = new FileReader();
  ((t.onload = () => {
    let a;
    try {
      a = JSON.parse(t.result);
    } catch (e) {
      return void setBackupNotice(
        "err",
        "That file isn’t valid JSON — pick a PROFITNODE backup file.",
      );
    }
    const r = inspectBackupFile(a);
    r
      ? ((state.importPreview = { fileName: e.name, raw: a, counts: r }),
        (state.importArmed = !1),
        (state.backupNotice = null),
        render())
      : setBackupNotice(
          "err",
          "That file doesn’t look like a PROFITNODE backup — no recognizable data in it.",
        );
  }),
    (t.onerror = () => setBackupNotice("err", "Could not read that file.")),
    t.readAsText(e));
}
function applyImport() {
  if (!state.importPreview) return;
  Store.replaceAll(state.importPreview.raw);
  const e = state.importPreview.fileName;
  ((state.importPreview = null),
    (state.importArmed = !1),
    (state.plannerDraft = null),
    (state.route = "dashboard"),
    render(),
    setBackupNotice("ok", "Restored from " + e + "."));
}
function seedIfEmpty() {
  if (Store.load().meta.seeded) return;
  const e = (e, t, a, r, n, s, l, o, i, c) => {
      const d = normalizeSource(l);
      return Store.insert("inventory", {
        category: e,
        manufacturer: t,
        model: a,
        purchaseDate: r,
        purchasePrice: n,
        currency: "RSD",
        estimatedMarketValue: s,
        source: d.source,
        sourceDetail: d.sourceDetail,
        condition: o,
        status: i,
        assignedProjectId: null,
        notes: c || "",
      });
    },
    t = e(
      "CPU",
      "AMD",
      "Ryzen 5 3600",
      "2026-07-28",
      9500,
      14e3,
      "KupujemProdajem",
      "WORKING",
      "SOLD",
    ),
    a = e(
      "MOTHERBOARD",
      "Gigabyte",
      "B450M DS3H",
      "2026-07-28",
      6200,
      9e3,
      "KupujemProdajem",
      "WORKING",
      "SOLD",
    ),
    r = e(
      "RAM",
      "Kingston",
      "HyperX Fury 16GB",
      "2026-07-29",
      4800,
      6500,
      "Local trade",
      "WORKING",
      "SOLD",
    ),
    n = e(
      "PSU",
      "Cooler Master",
      "MWE 550W",
      "2026-07-29",
      3900,
      5500,
      "KupujemProdajem",
      "WORKING",
      "SOLD",
    ),
    s = e(
      "CASE",
      "Generic",
      "Mid Tower ATX",
      "2026-07-30",
      2400,
      3800,
      "Estate lot",
      "UNTESTED",
      "SOLD",
    ),
    l = e(
      "GPU",
      "MSI",
      "GTX 1650 Ventus",
      "2026-07-30",
      2300,
      3400,
      "Estate lot",
      "WORKING",
      "SOLD",
    ),
    o = Store.insert("projects", {
      name: "REVENANT II",
      startDate: "2026-07-28",
      completionDate: "2026-08-21",
      status: "SOLD",
      componentIds: [t.id, a.id, r.id, n.id, s.id, l.id],
      additionalCosts: 2e3,
      estimatedMarketValue: 48e3,
      listingPrice: 49900,
      salePrice: 46800,
      currency: "RSD",
      notes:
        "Budget office/light-gaming flip. Case needed a full clean + new fans.",
    });
  ([t, a, r, n, s, l].forEach((e) =>
    Store.update("inventory", e.id, { assignedProjectId: o.id }),
  ),
    Timeline.log(
      "PROJECT_CREATED",
      "REVENANT II opened",
      "Status: PLANNING",
      "2026-07-28",
      "project",
      o.id,
    ),
    Timeline.log(
      "SOLD",
      "REVENANT II SOLD",
      "Investment: 29.100 RSD · Sale: 46.800 RSD · Profit: 17.700 RSD · ROI: 60.8%",
      "2026-08-21",
      "project",
      o.id,
    ),
    Store.insert("sales", {
      projectId: o.id,
      inventoryItemId: null,
      itemName: "REVENANT II",
      saleDate: "2026-08-21",
      buyerPrice: 46800,
      originalInvestment: 27100,
      additionalCosts: 2e3,
      currency: "RSD",
      referenceStartDate: "2026-07-28",
      notes: "Sold to a returning KP buyer, cash on pickup.",
    }));
  const i = e(
      "CPU",
      "Intel",
      "Core i5-10400F",
      "2026-08-25",
      10500,
      15500,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    c = e(
      "MOTHERBOARD",
      "ASUS",
      "Prime B460M-A",
      "2026-08-25",
      8200,
      11500,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    d = e(
      "GPU",
      "Gigabyte",
      "RTX 3060 Eagle",
      "2026-08-27",
      24e3,
      34e3,
      "Facebook Marketplace",
      "WORKING",
      "IN_STORAGE",
    ),
    u = e(
      "RAM",
      "Corsair",
      "Vengeance LPX 16GB",
      "2026-08-27",
      5200,
      7200,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    p = e(
      "PSU",
      "EVGA",
      "600 BR",
      "2026-08-28",
      5600,
      7800,
      "Local trade",
      "WORKING",
      "IN_STORAGE",
    ),
    m = e(
      "STORAGE",
      "Kingston",
      "NV2 1TB NVMe",
      "2026-08-28",
      6900,
      8900,
      "MikroBau",
      "UNTESTED",
      "IN_STORAGE",
    ),
    v = Store.insert("projects", {
      name: "REVENANT III",
      startDate: "2026-08-25",
      completionDate: null,
      status: "BUILDING",
      componentIds: [i.id, c.id, d.id, u.id, p.id, m.id],
      additionalCosts: 1500,
      estimatedMarketValue: 96e3,
      listingPrice: null,
      salePrice: null,
      currency: "RSD",
      notes:
        "Mid-range 1080p gaming build. Waiting on a case before final assembly.",
    });
  ([i, c, d, u, p, m].forEach((e) =>
    Store.update("inventory", e.id, {
      assignedProjectId: v.id,
      status: "IN_BUILD",
    }),
  ),
    Timeline.log(
      "PROJECT_CREATED",
      "REVENANT III opened",
      "Status: BUILDING",
      "2026-08-25",
      "project",
      v.id,
    ));
  const y = e(
      "CPU",
      "AMD",
      "Ryzen 7 2700X",
      "2026-07-05",
      9800,
      14500,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    h = e(
      "MOTHERBOARD",
      "MSI",
      "B450 Tomahawk Max",
      "2026-07-05",
      7400,
      10500,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    S = e(
      "GPU",
      "Sapphire",
      "RX 580 Pulse 8GB",
      "2026-07-08",
      12500,
      17800,
      "OLX",
      "REPAIRED",
      "IN_STORAGE",
    );
  (Store.insert("repairs", {
    inventoryItemId: S.id,
    date: "2026-07-09",
    cost: 1200,
    currency: "RSD",
    description:
      "Replaced worn fan bearing and repasted — card was silent-running (no spin) when it came in.",
  }),
    Timeline.log(
      "REPAIR",
      "Sapphire RX 580 Pulse 8GB repaired",
      "1.200 RSD — fan bearing + repaste",
      "2026-07-09",
      "inventory",
      S.id,
    ));
  const f = e(
      "RAM",
      "Team",
      "T-Force 16GB",
      "2026-07-08",
      4600,
      6200,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    b = e(
      "PSU",
      "Corsair",
      "CX550",
      "2026-07-09",
      5100,
      7e3,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    g = e(
      "CASE",
      "NZXT",
      "H510",
      "2026-07-10",
      6800,
      9500,
      "Facebook Marketplace",
      "WORKING",
      "IN_STORAGE",
    ),
    E = e(
      "STORAGE",
      "Crucial",
      "MX500 500GB",
      "2026-07-10",
      3400,
      4300,
      "MikroBau",
      "WORKING",
      "IN_STORAGE",
    ),
    I = Store.insert("projects", {
      name: "WYRM",
      startDate: "2026-07-01",
      completionDate: "2026-08-10",
      status: "LISTED",
      componentIds: [y.id, h.id, S.id, f.id, b.id, g.id, E.id],
      additionalCosts: 2200,
      estimatedMarketValue: 79e3,
      listingPrice: 74900,
      salePrice: null,
      currency: "RSD",
      notes:
        "GPU fan bearing was replaced during the rebuild. Listed on KP + Facebook.",
    });
  ([y, h, S, f, b, g, E].forEach((e) =>
    Store.update("inventory", e.id, {
      assignedProjectId: I.id,
      status: "LISTED",
    }),
  ),
    Timeline.log(
      "PROJECT_CREATED",
      "WYRM opened",
      "Status: PLANNING",
      "2026-07-01",
      "project",
      I.id,
    ),
    Timeline.log(
      "BUILD_COMPLETE",
      "WYRM build completed",
      "Ready for listing photos",
      "2026-08-10",
      "project",
      I.id,
    ),
    Timeline.log(
      "LISTED",
      "WYRM listed for sale",
      "Asking 74.900 RSD",
      "2026-08-12",
      "project",
      I.id,
    ));
  const R = e(
      "CPU",
      "Intel",
      "Core i7-9700K",
      "2026-08-01",
      13500,
      19e3,
      "Estate lot",
      "WORKING",
      "IN_STORAGE",
    ),
    D = e(
      "MOTHERBOARD",
      "ASUS",
      "ROG Strix Z390-E",
      "2026-08-01",
      11e3,
      15500,
      "Estate lot",
      "WORKING",
      "IN_STORAGE",
    ),
    T = e(
      "GPU",
      "ASUS",
      "RTX 2070 Super",
      "2026-08-03",
      22e3,
      31e3,
      "Local trade",
      "WORKING",
      "IN_STORAGE",
    ),
    A = e(
      "RAM",
      "G.Skill",
      "TridentZ 32GB",
      "2026-08-03",
      9200,
      12500,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    O = e(
      "COOLING",
      "NZXT",
      "Kraken X63 AIO",
      "2026-08-04",
      8600,
      12e3,
      "OLX",
      "WORKING",
      "IN_STORAGE",
    ),
    P = Store.insert("projects", {
      name: "SCRAPWRAITH",
      startDate: "2026-08-01",
      completionDate: null,
      status: "TESTING",
      componentIds: [R.id, D.id, T.id, A.id, O.id],
      additionalCosts: 1800,
      estimatedMarketValue: 96e3,
      listingPrice: null,
      salePrice: null,
      currency: "RSD",
      notes:
        "Keeper build for the shop — stress-testing the AIO pump before it goes on the daily desk.",
    });
  ([R, D, T, A, O].forEach((e) =>
    Store.update("inventory", e.id, {
      assignedProjectId: P.id,
      status: "IN_BUILD",
    }),
  ),
    Timeline.log(
      "PROJECT_CREATED",
      "SCRAPWRAITH opened",
      "Status: PLANNING",
      "2026-08-01",
      "project",
      P.id,
    ));
  const N = e(
    "MOTHERBOARD",
    "Biostar",
    "A320MH",
    "2026-06-15",
    3200,
    4e3,
    "KupujemProdajem",
    "FAULTY",
    "REPAIR",
  );
  (Store.insert("repairs", {
    inventoryItemId: N.id,
    date: "2026-06-20",
    cost: 800,
    currency: "RSD",
    description:
      "Diagnostic only — traced the fault to dead VRMs. Chip-level rework isn't economical on a B450-tier board, so the repair stopped here.",
  }),
    Timeline.log(
      "REPAIR",
      "Biostar A320MH diagnosed",
      "800 RSD — VRM fault found, not economical to chase",
      "2026-06-20",
      "inventory",
      N.id,
    ));
  const C = Store.insert("projects", {
    name: "GHOSTLINE",
    startDate: "2026-06-15",
    completionDate: "2026-06-24",
    status: "ABANDONED",
    componentIds: [N.id],
    additionalCosts: 0,
    estimatedMarketValue: 4e3,
    listingPrice: null,
    salePrice: null,
    currency: "RSD",
    notes:
      "Board had dead VRMs — not worth chasing a replacement for a B450-tier build.",
  });
  (Store.update("inventory", N.id, { assignedProjectId: C.id }),
    Timeline.log(
      "PROJECT_CREATED",
      "GHOSTLINE opened",
      "Status: PLANNING",
      "2026-06-15",
      "project",
      C.id,
    ),
    Timeline.log(
      "PROJECT_STATUS",
      "GHOSTLINE → ABANDONED",
      "Dead VRMs on the board, not economical to repair",
      "2026-06-24",
      "project",
      C.id,
    ));
  const k = e(
    "GPU",
    "Zotac",
    "GTX 1060 6GB",
    "2026-06-20",
    9500,
    13e3,
    "KupujemProdajem",
    "WORKING",
    "LISTED",
    "Spare — pulled from a trade-in bundle.",
  );
  (e(
    "COOLING",
    "Noctua",
    "NH-U12S",
    "2026-06-22",
    4600,
    6200,
    "MikroBau",
    "WORKING",
    "IN_STORAGE",
  ),
    e(
      "STORAGE",
      "Samsung",
      "870 EVO 1TB",
      "2026-08-15",
      7800,
      9600,
      "Amazon (import)",
      "WORKING",
      "IN_STORAGE",
    ),
    e(
      "OTHER",
      "Corsair",
      "LL120 Fan 3-pack",
      "2026-08-16",
      3600,
      4800,
      "KupujemProdajem",
      "WORKING",
      "IN_STORAGE",
    ),
    Store.update("inventory", k.id, { status: "SOLD" }),
    Store.insert("sales", {
      projectId: null,
      inventoryItemId: k.id,
      itemName: "Zotac GTX 1060 6GB",
      saleDate: "2026-07-02",
      buyerPrice: 13500,
      originalInvestment: 9500,
      additionalCosts: 0,
      currency: "RSD",
      referenceStartDate: "2026-06-20",
      notes: "Quick flip, no repair needed.",
    }),
    Timeline.log(
      "SOLD",
      "Zotac GTX 1060 6GB SOLD",
      "Investment: 9.500 RSD · Sale: 13.500 RSD · Profit: 4.000 RSD",
      "2026-07-02",
      "sale",
      null,
    ),
    Store.setMeta({ seeded: !0, displayCurrency: "RSD" }));
}
const state = {
  route: "dashboard",
  modal: null,
  confirmingDelete: null,
  plannerDraft: null,
  plannerPickerOpen: !1,
  importPreview: null,
  importArmed: !1,
  backupNotice: null,
  rigDraft: null,
  rigFamilyView: null,
  rigCompareIds: [],
  rigNotice: null,
  pbId: null,
  filters: {
    projects: {
      status: "ALL",
      q: "",
    },
    inventory: { category: "ALL", status: "ACTIVE", q: "", sort: "QUALITY" },
    repairs: { q: "" },
    sales: { q: "" },
  },
};
function displayCurrency() {
  return Store.load().meta.displayCurrency || "RSD";
}
function projectOptions(e) {
  return Store.all("projects")
    .filter((t) => t.id !== e)
    .map((e) => ({ value: e.id, label: e.name }));
}
function collectionForEntity(e) {
  return (
    {
      project: "projects",
      sale: "sales",
      deal: "deals",
      inventory: "inventory",
      plan: "plans",
      repair: "repairs",
    }[e] || e
  );
}
const FORM_SCHEMAS = {
  inventory: (e) => ({
    title: e ? "EDIT INVENTORY ITEM" : "NEW INVENTORY ITEM",
    fields: [
      {
        key: "partSearch",
        label: "Part Name (type to auto-detect category)",
        type: "partSearch",
      },
      {
        key: "category",
        label: "Category",
        type: "select",
        options: CATEGORIES,
        required: !0,
      },
      {
        key: "manufacturer",
        label: "Manufacturer",
        type: "text",
        required: !0,
      },
      { key: "model", label: "Model", type: "text", required: !0 },
      { key: "ramDetails", type: "ramDetails" },
      {
        key: "purchaseDate",
        label: "Purchase Date",
        type: "date",
        required: !0,
        default: todayISO(),
      },
      {
        key: "purchasePrice",
        label: "Purchase Price",
        type: "number",
        required: !0,
        half: !0,
      },
      {
        key: "currency",
        label: "Currency",
        type: "select",
        options: CURRENCIES,
        required: !0,
        default: "RSD",
        half: !0,
      },
      {
        key: "estimatedMarketValue",
        label: "Est. Market Value",
        type: "number",
        required: !0,
      },
      {
        key: "driveHealthPercent",
        label: "Drive Health %",
        type: "number",
        min: 0,
        max: 100,
        half: !0,
        storageOnly: !0,
      },
      {
        key: "source",
        label: "Source",
        type: "select",
        options: SOURCES,
        required: !0,
        default: "OTHER",
        half: !0,
      },
      {
        key: "sourceDetail",
        label: "Source Detail (optional)",
        type: "text",
        half: !0,
      },
      {
        key: "condition",
        label: "Condition",
        type: "select",
        options: CONDITIONS,
        required: !0,
        default: "WORKING",
        half: !0,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: INVENTORY_STATUSES,
        required: !0,
        default: "IN_STORAGE",
        half: !0,
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  }),
  project: (e) => ({
    title: e ? "EDIT PROJECT" : "NEW PROJECT",
    fields: [
      {
        key: "name",
        label: "Project Name",
        type: "text",
        required: !0,
      },
      {
        key: "startDate",
        label: "Start Date",
        type: "date",
        required: !0,
        default: todayISO(),
        half: !0,
      },
      {
        key: "completionDate",
        label: "Completion / Sale Date",
        type: "date",
        half: !0,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        options: PROJECT_STATUSES,
        required: !0,
        default: "PLANNING",
        half: !0,
      },
      {
        key: "purpose",
        label: "Purpose",
        type: "select",
        options: PROJECT_PURPOSES,
        required: !0,
        default: "FLIP",
        half: !0,
      },
      {
        key: "currency",
        label: "Currency",
        type: "select",
        options: CURRENCIES,
        required: !0,
        default: "RSD",
        half: !0,
      },
      { key: "_workspaceNote", label: "", type: "workspaceNote" },
      {
        key: "additionalCosts",
        label: "Additional Build Costs",
        type: "number",
        default: 0,
        half: !0,
      },
      {
        key: "estimatedMarketValue",
        label: "Est. Market Value",
        type: "number",
        half: !0,
      },
      { key: "listingPrice", label: "Listing Price", type: "number", half: !0 },
      { key: "salePrice", label: "Sale Price", type: "number", half: !0 },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  }),
  sale: (e) => ({
    title: e ? "EDIT SALE" : "NEW SALE",
    fields: [
      {
        key: "itemName",
        label: "Item / Project Name",
        type: "text",
        required: !0,
      },
      {
        key: "saleDate",
        label: "Sale Date",
        type: "date",
        required: !0,
        default: todayISO(),
        half: !0,
      },
      {
        key: "referenceStartDate",
        label: "Held Since",
        type: "date",
        half: !0,
      },
      {
        key: "buyerPrice",
        label: "Buyer Price",
        type: "number",
        required: !0,
        half: !0,
      },
      {
        key: "currency",
        label: "Currency",
        type: "select",
        options: CURRENCIES,
        required: !0,
        default: "RSD",
        half: !0,
      },
      {
        key: "originalInvestment",
        label: "Original Investment",
        type: "number",
        required: !0,
        half: !0,
      },
      {
        key: "additionalCosts",
        label: "Additional Costs",
        type: "number",
        default: 0,
        half: !0,
      },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  }),
  repair: (e) => ({
    title: e ? "EDIT REPAIR" : "LOG REPAIR",
    fields: [
      {
        key: "inventoryItemId",
        label: "Item",
        type: "invSelect",
        required: !0,
      },
      {
        key: "date",
        label: "Repair Date",
        type: "date",
        required: !0,
        default: todayISO(),
        half: !0,
      },
      {
        key: "cost",
        label: "Repair Cost",
        type: "number",
        required: !0,
        half: !0,
      },
      {
        key: "currency",
        label: "Currency",
        type: "select",
        options: CURRENCIES,
        required: !0,
        default: "RSD",
        half: !0,
      },
      {
        key: "description",
        label: "What was done",
        type: "textarea",
        required: !0,
      },
    ],
  }),
};
function fieldValue(e, t) {
  return t && null != t[e.key] ? t[e.key] : null != e.default ? e.default : "";
}
function renderFieldHtml(e, t) {
  const a = fieldValue(e, t),
    r = (e.required, e.half, e.required ? " required" : "");
  let n = "";
  if ("select" === e.type)
    n =
      '<select name="' +
      e.key +
      '"' +
      r +
      ">" +
      e.options
        .map(
          (e) =>
            '<option value="' +
            escAttr(e) +
            '"' +
            (String(a) === e ? " selected" : "") +
            ">" +
            escHtml(STATUS_LABEL(e)) +
            "</option>",
        )
        .join("") +
      "</select>";
  else if ("invSelect" === e.type) {
    const t = Store.all("inventory")
      .slice()
      .sort((e, t) =>
        (e.manufacturer + e.model).localeCompare(t.manufacturer + t.model),
      );
    n =
      '<select name="' +
      e.key +
      '"' +
      r +
      '><option value="">— select item —</option>' +
      t
        .map(
          (e) =>
            '<option value="' +
            e.id +
            '"' +
            (String(a) === e.id ? " selected" : "") +
            ">" +
            escHtml(e.category) +
            " — " +
            escHtml(e.manufacturer) +
            " " +
            escHtml(e.model) +
            " (" +
            STATUS_LABEL(e.status) +
            ")</option>",
        )
        .join("") +
      "</select>";
  } else
    n =
      "textarea" === e.type
        ? '<textarea name="' + e.key + '">' + escHtml(a) + "</textarea>"
        : "number" === e.type
          ? '<input type="number" name="' +
            e.key +
            '" value="' +
            escAttr(a) +
            '" step="0.01"' +
            (null != e.min ? ' min="' + e.min + '"' : "") +
            (null != e.max ? ' max="' + e.max + '"' : "") +
            r +
            ">"
          : "date" === e.type
            ? '<input type="date" name="' +
              e.key +
              '" value="' +
              escAttr(a) +
              '"' +
              r +
              ">"
            : '<input type="text" name="' +
              e.key +
              '" value="' +
              escAttr(a) +
              '"' +
              r +
              ">";
  const hidden = e.storageOnly && (!t || "STORAGE" !== t.category);
  return (
    '<label class="field ' +
    (e.half ? "half" : "") +
    (e.storageOnly ? " pn-storage-only" : "") +
    '"' +
    (hidden ? " hidden" : "") +
    '><span class="' +
    (e.required ? "req" : "") +
    '">' +
    e.label +
    "</span>" +
    n +
    "</label>"
  );
}
function renderPartSearchField(e) {
  return (
    '<label class="field part-search-field" style="flex:1 1 100%;position:relative"><span>' +
    escHtml(e.label) +
    '</span><input type="text" class="part-search-input" data-part-search autocomplete="off" placeholder="e.g. Ryzen 5 3600, RTX 3060 12GB, Vengeance LPX 16GB…"><div class="rig-catalog-results" data-part-search-results style="display:none"></div><p class="hint" style="margin:4px 0 0">Matches auto-fill Category, Manufacturer and Model below — everything else you still enter yourself.</p></label>'
  );
}
function inventoryRamInitial(e) {
  const t = inventoryRamDetails(e) || {},
    a = ((e && e.manufacturer) || "") + " " + ((e && e.model) || ""),
    r = detectInventoryRamDetails(a, catalogFind("RAM", a));
  return (
    [
      "ramType",
      "totalCapacity",
      "moduleCount",
      "moduleCapacity",
      "ramSpeedMTs",
      "casLatency",
      "voltage",
      "partNumber",
      "matchedKit",
      "rgb",
      "xmp",
      "expo",
    ].forEach((e) => {
      null != t[e] && (r[e] = t[e]);
    }),
    r
  );
}
function inventoryRamConfigOptions(e, t) {
  const a = INVENTORY_RAM_MODULE_COUNTS.map(
    (e) =>
      '<option value="' +
      e +
      '"' +
      (String(e) === String(t) ? " selected" : "") +
      ">" +
      e +
      " MODULE" +
      (e === 1 ? "" : "S") +
      "</option>",
  ).join("");
  return (
    '<option value="">— select module count —</option>' +
    a +
    '<option value="CUSTOM"' +
    ("CUSTOM" === String(t) ? " selected" : "") +
    ">CUSTOM</option>"
  );
}
function renderRamDetailsField(e) {
  const t = inventoryRamInitial(e),
    a = "RAM" === String((e && e.category) || ""),
    r = Number(t.totalCapacity) || 0,
    n = INVENTORY_RAM_CAPACITIES.includes(r) ? String(r) : r ? "CUSTOM" : "",
    s = Number(t.moduleCount) || 0,
    l = s
      ? INVENTORY_RAM_MODULE_COUNTS.includes(s)
        ? String(s)
        : "CUSTOM"
      : "",
    o = r && s && 0 === r % s ? r / s : Number(t.moduleCapacity) || 0,
    c = Array.from(
      new Set(INVENTORY_RAM_MODULE_CAPACITIES.concat(o ? [o] : [])),
    ).sort((e, t) => e - t),
    d = !!(l && "CUSTOM" !== l),
    u = a ? " required" : "",
    p = a ? "" : " disabled";
  return (
    '<section class="pn-ram-details" data-inventory-ram-details' +
    (a ? "" : " hidden") +
    '><div class="pn-ram-details-head"><b>RAM DETAILS</b><span>Structured kit information</span></div><div class="pn-ram-details-grid">' +
    '<label class="field"><span class="req">RAM TYPE</span><select name="ramType" data-inventory-ram-field="ramType"' +
    u +
    p +
    '><option value="">— select type —</option>' +
    ["DDR2", "DDR3", "DDR4", "DDR5"]
      .map(
        (e) =>
          '<option value="' +
          e +
          '"' +
          (t.ramType === e ? " selected" : "") +
          ">" +
          e +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    '<label class="field"><span class="req">TOTAL CAPACITY</span><select data-ram-total-choice data-inventory-ram-field="totalCapacity"' +
    u +
    p +
    '><option value="">— select total —</option>' +
    INVENTORY_RAM_CAPACITIES.map(
      (e) =>
        '<option value="' +
        e +
        '"' +
        (n === String(e) ? " selected" : "") +
        ">" +
        e +
        " GB</option>",
    ).join("") +
    '<option value="CUSTOM"' +
    ("CUSTOM" === n ? " selected" : "") +
    '>CUSTOM</option></select><span class="pn-ram-custom" data-ram-custom-total' +
    ("CUSTOM" === n ? "" : " hidden") +
    '><input type="number" min="1" step="1" inputmode="numeric" data-ram-total-custom data-inventory-ram-field="totalCapacity" value="' +
    ("CUSTOM" === n ? r : "") +
    '" placeholder="Total GB"' +
    ("CUSTOM" === n && a ? " required" : " disabled") +
    "></span></label>" +
    '<label class="field"><span class="req">MODULE COUNT</span><select data-ram-config-choice data-inventory-ram-field="configuration"' +
    u +
    p +
    ">" +
    inventoryRamConfigOptions(r, l) +
    '</select><span class="pn-ram-custom pn-ram-custom-config" data-ram-custom-config' +
    ("CUSTOM" === l ? "" : " hidden") +
    '><input type="number" min="1" step="1" inputmode="numeric" data-ram-module-count data-inventory-ram-field="moduleCount" value="' +
    ("CUSTOM" === l ? s || "" : "") +
    '" placeholder="Modules"' +
    ("CUSTOM" === l && a ? " required" : " disabled") +
    "></span></label>" +
    '<label class="field"><span class="req">CAPACITY PER MODULE (GB)</span><select data-ram-module-capacity-choice data-inventory-ram-field="moduleCapacity"' +
    (d || !a ? " disabled" : "") +
    (a && !d ? " required" : "") +
    '><option value="">— select —</option>' +
    c
      .map(
        (e) =>
          '<option value="' +
          e +
          '"' +
          (String(e) === String(o) ? " selected" : "") +
          ">" +
          e +
          " GB</option>",
      )
      .join("") +
    '<option value="CUSTOM">CUSTOM</option></select><span class="pn-ram-custom" data-ram-custom-module hidden><input type="number" min="1" step="1" inputmode="numeric" data-ram-module-capacity-custom data-inventory-ram-field="moduleCapacity" value="" placeholder="GB each" disabled></span></label>' +
    '<label class="field"><span>SPEED (MT/s)</span><input type="number" min="1" step="1" inputmode="numeric" list="pn-ram-speed-options" name="ramSpeedMTs" data-inventory-ram-field="ramSpeedMTs" value="' +
    escAttr(t.ramSpeedMTs || "") +
    '" placeholder="e.g. 3200"' +
    p +
    '><datalist id="pn-ram-speed-options">' +
    INVENTORY_RAM_SPEEDS.map((e) => '<option value="' + e + '"></option>').join(
      "",
    ) +
    "</datalist></label>" +
    '<label class="field"><span>CAS LATENCY</span><select name="casLatency" data-inventory-ram-field="casLatency"' +
    p +
    '><option value="">— select —</option>' +
    [
      10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 28, 30, 32, 34,
      36, 38, 40,
    ]
      .map(
        (e) =>
          '<option value="' +
          e +
          '"' +
          (Number(e) === t.casLatency ? " selected" : "") +
          ">CL" +
          e +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    '<label class="field"><span>VOLTAGE</span><select name="voltage" data-inventory-ram-field="voltage"' +
    p +
    '><option value="">— select —</option>' +
    ["1.2V", "1.25V", "1.35V", "1.5V", "1.8V"]
      .map(
        (e) =>
          '<option value="' +
          e +
          '"' +
          (t.voltage === e ? " selected" : "") +
          ">" +
          e +
          "</option>",
      )
      .join("") +
    "</select></label>" +
    '<label class="field"><span>PART NUMBER</span><input type="text" name="partNumber" data-inventory-ram-field="partNumber" value="' +
    escAttr(t.partNumber || "") +
    '" placeholder="e.g. KF426C16BBK2/16"' +
    p +
    "></label>" +
    '<label class="field"><span>MATCHED KIT</span><select name="matchedKit" data-inventory-ram-field="matchedKit"' +
    p +
    '><option value="">Unknown</option><option value="true"' +
    (!0 === t.matchedKit ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (!1 === t.matchedKit ? " selected" : "") +
    ">No</option></select></label>" +
    '<label class="field"><span>RGB</span><select name="rgb" data-inventory-ram-field="rgb"' +
    p +
    '><option value="false"' +
    (!1 === t.rgb ? " selected" : "") +
    '>No</option><option value="true"' +
    (!0 === t.rgb ? " selected" : "") +
    ">Yes</option></select></label>" +
    '<label class="field"><span>XMP</span><select name="xmp" data-inventory-ram-field="xmp"' +
    p +
    '><option value="">Unknown</option><option value="true"' +
    (!0 === t.xmp ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (!1 === t.xmp ? " selected" : "") +
    ">No</option></select></label>" +
    '<label class="field"><span>EXPO</span><select name="expo" data-inventory-ram-field="expo"' +
    p +
    '><option value="">Unknown</option><option value="true"' +
    (!0 === t.expo ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (!1 === t.expo ? " selected" : "") +
    ">No</option></select></label></div></section>"
  );
}
function inventoryRamDetectionText(e) {
  return [
    (e.querySelector("[data-part-search]") || {}).value,
    (e.querySelector('[name="manufacturer"]') || {}).value,
    (e.querySelector('[name="model"]') || {}).value,
    (e.querySelector('[name="partNumber"]') || {}).value,
  ]
    .filter(Boolean)
    .join(" ");
}
function inventoryRamTotalValue(e) {
  const t = e.querySelector("[data-ram-total-choice]");
  return t && "CUSTOM" === t.value
    ? inventoryRamNumber(
        (e.querySelector("[data-ram-total-custom]") || {}).value,
      )
    : inventoryRamNumber(t && t.value);
}
function inventoryRamModuleCapacityValue(e) {
  const t = e.querySelector("[data-ram-module-capacity-choice]");
  return t && "CUSTOM" === t.value
    ? inventoryRamNumber(
        (e.querySelector("[data-ram-module-capacity-custom]") || {}).value,
      )
    : inventoryRamNumber(t && t.value);
}
function markInventoryRamManual(e, t) {
  if (!e || !t) return;
  const a = t.dataset && t.dataset.inventoryRamField;
  t.dataset && (t.dataset.ramManual = "true");
  if ("totalCapacity" === a) {
    const t = e.querySelector("[data-ram-total-choice]");
    t && t.dataset && (t.dataset.ramManual = "true");
  }
  if (["configuration", "moduleCount"].includes(a)) {
    const t = e.querySelector("[data-ram-config-choice]");
    t && t.dataset && (t.dataset.ramManual = "true");
  }
}
function syncInventoryRamModuleCapacity(e) {
  const t = e.querySelector("[data-ram-config-choice]"),
    a = e.querySelector("[data-ram-module-capacity-choice]"),
    r = e.querySelector("[data-ram-custom-module]"),
    n = e.querySelector("[data-ram-module-capacity-custom]");
  if (!t || !a) return;
  const s = "RAM" === (e.querySelector('[name="category"]') || {}).value,
    l = t.value,
    o = inventoryRamTotalValue(e),
    i = l && "CUSTOM" !== l ? inventoryRamNumber(l) : null;
  if (i) {
    const e = o && 0 === o % i ? o / i : null;
    if (e) {
      let t = Array.from(a.options).find((t) => String(t.value) === String(e));
      (t ||
        ((t = document.createElement("option")),
        (t.value = String(e)),
        (t.textContent = e + " GB"),
        (t.dataset.ramDerived = "true"),
        a.insertBefore(t, a.querySelector('option[value="CUSTOM"]'))),
        (a.value = String(e)));
    } else a.value = "";
    ((a.disabled = !0),
      (a.required = !1),
      r && (r.hidden = !0),
      n && ((n.disabled = !0), (n.required = !1), (n.readOnly = !0)));
  } else {
    ((a.disabled = !s || !l), (a.required = s && !!l));
    const e = "CUSTOM" === a.value;
    (r && (r.hidden = !e),
      n && ((n.disabled = !s || !e), (n.required = s && e), (n.readOnly = !1)));
  }
}
function syncInventoryRamConfigChoices(e, t) {
  const a = e.querySelector("[data-ram-config-choice]");
  if (!a) return;
  const r = t ? "" : a.value,
    n = inventoryRamTotalValue(e);
  a.innerHTML = inventoryRamConfigOptions(n, r);
  Array.from(a.options).some((e) => e.value === r) && (a.value = r);
  const s = e.querySelector("[data-ram-custom-config]"),
    l = "CUSTOM" === a.value;
  s && (s.hidden = !l);
  const o = e.querySelector("[data-ram-module-count]");
  (o && ((o.disabled = !l), (o.required = l)),
    syncInventoryRamModuleCapacity(e));
}
function syncInventoryRamVisibility(e) {
  const t = e.querySelector("[data-inventory-ram-details]");
  if (!t) return;
  const a = "RAM" === (e.querySelector('[name="category"]') || {}).value;
  t.hidden = !a;
  const r = e.querySelector("[data-ram-total-choice]"),
    n = e.querySelector("[data-ram-total-custom]"),
    s = e.querySelector("[data-ram-config-choice]"),
    l = e.querySelector('[name="ramType"]'),
    o = e.querySelector('[name="ramSpeedMTs"]');
  ([r, s, l, o].forEach((e) => {
    e && (e.disabled = !a);
  }),
    [r, s, l].forEach((e) => {
      e && (e.required = a);
    }));
  const i = a && r && "CUSTOM" === r.value,
    c = e.querySelector("[data-ram-custom-total]");
  (c && (c.hidden = !i),
    n && ((n.disabled = !i), (n.required = i)),
    a && syncInventoryRamConfigChoices(e, !1),
    syncInventoryRamModuleCapacity(e));
}
function applyInventoryRamDetection(e, t, a) {
  if (!e || "RAM" !== (e.querySelector('[name="category"]') || {}).value)
    return;
  const r = detectInventoryRamDetails(t, a),
    n = e.querySelector('[name="ramType"]'),
    s = e.querySelector("[data-ram-total-choice]"),
    l = e.querySelector("[data-ram-total-custom]"),
    o = e.querySelector('[name="ramSpeedMTs"]'),
    i = e.querySelector("[data-ram-config-choice]");
  r.ramType &&
    n &&
    "true" !== n.dataset.ramManual &&
    ((n.value = r.ramType), (n.dataset.ramAuto = "true"));
  if (r.totalCapacity && s && "true" !== s.dataset.ramManual) {
    ((s.value = INVENTORY_RAM_CAPACITIES.includes(r.totalCapacity)
      ? String(r.totalCapacity)
      : "CUSTOM"),
      l && (l.value = "CUSTOM" === s.value ? r.totalCapacity : ""),
      (s.dataset.ramAuto = "true"),
      syncInventoryRamVisibility(e));
  }
  if (
    r.moduleCount &&
    r.moduleCapacity &&
    i &&
    "true" !== i.dataset.ramManual
  ) {
    const t =
      INVENTORY_RAM_MODULE_COUNTS.includes(r.moduleCount) &&
      r.totalCapacity === r.moduleCount * r.moduleCapacity
        ? String(r.moduleCount)
        : "CUSTOM";
    ((i.value = t),
      (i.dataset.ramAuto = "true"),
      syncInventoryRamConfigChoices(e, !1));
    const a = e.querySelector("[data-ram-module-count]");
    "CUSTOM" === i.value && a && (a.value = r.moduleCount);
    const n = e.querySelector("[data-ram-module-capacity-choice]");
    (n &&
      "CUSTOM" === i.value &&
      (Array.from(n.options).some(
        (e) => String(e.value) === String(r.moduleCapacity),
      )
        ? (n.value = String(r.moduleCapacity))
        : (n.value = "CUSTOM")),
      syncInventoryRamModuleCapacity(e));
  }
  r.ramSpeedMTs &&
    o &&
    "true" !== o.dataset.ramManual &&
    ((o.value = r.ramSpeedMTs), (o.dataset.ramAuto = "true"));
  [
    ["casLatency", r.casLatency],
    ["voltage", r.voltage],
    ["matchedKit", null != r.matchedKit ? String(r.matchedKit) : null],
    ["rgb", null != r.rgb ? String(r.rgb) : null],
    ["xmp", null != r.xmp ? String(r.xmp) : null],
    ["expo", null != r.expo ? String(r.expo) : null],
  ].forEach(([t, a]) => {
    const r = e.querySelector('[name="' + t + '"]');
    null != a &&
      r &&
      "true" !== r.dataset.ramManual &&
      ((r.value = String(a)), (r.dataset.ramAuto = "true"));
  });
}
function inventoryRamDraftFromForm(e) {
  const t = (e.querySelector('[name="ramType"]') || {}).value,
    a = inventoryRamTotalValue(e),
    r = e.querySelector("[data-ram-config-choice]"),
    n = r && r.value,
    s =
      n && "CUSTOM" !== n
        ? inventoryRamNumber(n)
        : inventoryRamNumber(
            (e.querySelector("[data-ram-module-count]") || {}).value,
          ),
    l = a && s && 0 === a % s ? a / s : inventoryRamModuleCapacityValue(e),
    o = (e.querySelector('[name="casLatency"]') || {}).value,
    i = (e.querySelector('[name="voltage"]') || {}).value,
    c = (e.querySelector('[name="partNumber"]') || {}).value,
    d = (e.querySelector('[name="matchedKit"]') || {}).value,
    u = (e.querySelector('[name="rgb"]') || {}).value,
    p = (e.querySelector('[name="xmp"]') || {}).value,
    g = (e.querySelector('[name="expo"]') || {}).value;
  return {
    ramType: t,
    totalCapacity: a,
    moduleCount: s,
    moduleCapacity: l,
    ramSpeedMTs: inventoryRamNumber(
      (e.querySelector('[name="ramSpeedMTs"]') || {}).value,
    ),
    casLatency: inventoryRamNumber(o) || null,
    voltage: i || null,
    partNumber: c || null,
    matchedKit: d && "true" === d ? !0 : "false" === d ? !1 : null,
    rgb: u && "true" === u ? !0 : "false" === u ? !1 : null,
    xmp: p && "true" === p ? !0 : "false" === p ? !1 : null,
    expo: g && "true" === g ? !0 : "false" === g ? !1 : null,
  };
}
function readInventoryRamForm(e) {
  const t = inventoryRamDraftFromForm(e),
    a = e.querySelector("[data-ram-config-choice]"),
    r = e.querySelector("[data-ram-module-capacity-choice]");
  if (t.totalCapacity && t.moduleCount && 0 !== t.totalCapacity % t.moduleCount)
    return (
      a &&
        a.setCustomValidity(
          "Total capacity must divide evenly among " +
            t.moduleCount +
            " module(s).",
        ),
      a && a.reportValidity(),
      null
    );
  a && a.setCustomValidity("");
  if (
    t.totalCapacity &&
    t.moduleCount &&
    t.moduleCapacity &&
    t.totalCapacity !== t.moduleCount * t.moduleCapacity
  )
    return (
      r &&
        r.setCustomValidity("Module configuration must equal total capacity."),
      r && r.reportValidity(),
      null
    );
  (r && r.setCustomValidity(""), (t.ramSpeedMHz = null));
  return t;
}
function renderComponentsField(e) {
  const t = e ? e.id : null,
    a = new Set((e && e.componentIds) || []),
    r = Store.all("inventory").filter(
      (e) => a.has(e.id) || Actions.partAvailability(e, "project", t).ok,
    );
  if (!r.length)
    return '<label class="field"><span>Components</span></label><p class="hint">No unassigned inventory items yet — add some on the Inventory page first.</p>';
  return (
    '<label class="field"><span>Components</span></label><div class="checklist">' +
    r
      .map((e) => {
        const r = e.assignedProjectId && e.assignedProjectId !== t;
        return (
          '<label class="check-row' +
          (r ? " disabled" : "") +
          '"><input type="checkbox" name="componentIds" value="' +
          e.id +
          '" ' +
          (a.has(e.id) ? "checked" : "") +
          (r ? " disabled" : "") +
          '><span class="cr-name">' +
          escHtml(e.category) +
          " — " +
          escHtml(e.manufacturer) +
          " " +
          escHtml(e.model) +
          '</span><span class="cr-price">' +
          money(e.purchasePrice, e.currency) +
          "</span></label>"
        );
      })
      .join("") +
    "</div>"
  );
}
function inventoryFormDraft(e) {
  const t = {
    category: (e.querySelector('[name="category"]') || {}).value || "OTHER",
    manufacturer: (e.querySelector('[name="manufacturer"]') || {}).value || "",
    model: (e.querySelector('[name="model"]') || {}).value || "",
    catalogOverride:
      (e.querySelector('[name="catalogOverride"]') || {}).value || "",
    driveHealthPercent:
      (e.querySelector('[name="driveHealthPercent"]') || {}).value || null,
    condition: (e.querySelector('[name="condition"]') || {}).value || "WORKING",
  };
  return (
    "RAM" === t.category && Object.assign(t, inventoryRamDraftFromForm(e)),
    t
  );
}
function syncInventoryFormIntel(e, t) {
  if (!e) return;
  const a = (e.querySelector('[name="category"]') || {}).value || "OTHER",
    r = e.querySelector(".pn-storage-only");
  (r && (r.hidden = "STORAGE" !== a), syncInventoryRamVisibility(e));
  if ("RAM" === a) {
    const a0 = (e.querySelector('[name="manufacturer"]') || {}).value || "",
      r0 = (e.querySelector('[name="model"]') || {}).value || "";
    applyInventoryRamDetection(
      e,
      inventoryRamDetectionText(e),
      t || catalogFind("RAM", a0 + " " + r0),
    );
  }
  const n = inventoryFormDraft(e),
    s = e.querySelector("[data-pn-tier-inspector] .pn-part-tier-read");
  s &&
    "function" == typeof pnPartTierReadHtml &&
    (s.innerHTML = pnPartTierReadHtml(n));
}
function openForm(e, t, a) {
  ((state.modal = { entityType: e, id: t, prefill: a || null }), render());
}
function closeModal() {
  ((state.modal = null), render());
}
function renderModal() {
  if (!state.modal) return "";
  const { entityType: e, id: t, prefill: a } = state.modal;
  if (!FORM_SCHEMAS[e]) return "";
  const r = t ? Store.get(collectionForEntity(e), t) : null,
    n = FORM_SCHEMAS[e](r),
    s =
      "normalizedRec" in n
        ? n.normalizedRec
        : Object.assign(
            {},
            r || a || null,
            (state.modal && state.modal.live) || null,
          ),
    l = n.fields
      .map((e) =>
        "components" === e.type
          ? renderComponentsField(s)
          : "partSearch" === e.type
            ? renderPartSearchField(e)
            : "ramDetails" === e.type
              ? renderRamDetailsField(s)
              : "componentSearch" === e.type
                ? renderSaleItemField(e, s)
                : "workspaceNote" === e.type
                  ? '<p class="hint" style="flex:1 1 100%">Components are assigned in the BUILD WORKSPACE — open this project from the Projects table to select parts from the vault, add planned parts, and run compatibility checks.</p>'
                  : renderFieldHtml(e, s),
      )
      .join("");
  const intel =
    "inventory" === e && "function" == typeof pnPartTierExplanationHtml
      ? pnPartTierExplanationHtml(s || {})
      : "";
  return (
    '<div class="modal-backdrop" data-close-modal><div class="modal" role="dialog" aria-modal="true"><div class="modal-head"><h3>' +
    n.title +
    '</h3><button class="modal-close" data-close-modal aria-label="Close">✕</button></div><form data-entity-form="' +
    e +
    '" data-id="' +
    (t || "") +
    '"><div class="modal-body"><div class="field-row-wrap" style="display:flex;flex-wrap:wrap;gap:0 14px">' +
    l +
    intel +
    (e==="inventory" && r?.costUnknown && !r.bundleSaleId ? '<label class="hint"><input type="checkbox" name="confirmFree"> Confirm this item was free. Leave unchecked and the price blank if unknown.</label>' : "") +
    (e==="sale" && r?.bundle ? globalThis.PN_BUNDLE?.salePanel(r)||"" : "") +
    '</div></div><div class="modal-foot">' +
    (t
      ? '<button type="button" class="btn btn-danger" data-confirm-delete="' +
        e +
        ":" +
        t +
        '">DELETE</button>'
      : "<span></span>") +
    '<span style="display:flex;gap:8px"><button type="button" class="btn" data-close-modal>CANCEL</button><button type="submit" class="btn btn-primary">' +
    (t ? "SAVE CHANGES" : "CREATE") +
    "</button></span></div></form></div></div>"
  );
}
const style2 = document.createElement("style");
function handleFormSubmit(e) {
  const t = e.dataset.entityForm;
  if (!FORM_SCHEMAS[t]) return;
  const a = e.dataset.id || null,
    r = FORM_SCHEMAS[t](a ? Store.get(collectionForEntity(t), a) : null),
    n = new FormData(e),
    s = {};
  (r.fields.forEach((e) => {
    if ("components" === e.type)
      return void (s.componentIds = n.getAll("componentIds"));
    if (
      "scorePreview" === e.type ||
      "partSearch" === e.type ||
      "ramDetails" === e.type ||
      "workspaceNote" === e.type
    )
      return;
    let t = n.get(e.key);
    ("number" === e.type && (t = "" === t || null == t ? null : parseFloat(t)),
      (s[e.key] = t));
  }),
    "sale" === t && (s.inventoryItemId = n.get("inventoryItemId") || null));
  if ("inventory" === t) {
    ((s.catalogOverride =
      String(n.get("catalogOverride") || "").trim() || null),
      "STORAGE" !== s.category && (s.driveHealthPercent = null));
    if ("RAM" === s.category) {
      const t = readInventoryRamForm(e);
      if (!t) return;
      Object.assign(s, t);
    } else
      Object.assign(s, {
        ramType: null,
        totalCapacity: null,
        moduleCount: null,
        moduleCapacity: null,
        ramSpeedMTs: null,
        ramSpeedMHz: null,
      });
  }
  if ("inventory" === t) {
    if (!a && (state.modal?.prefill?.radarIntake || e.dataset.radarOrder) &&
        !globalThis.PN_FLIP?.attach(e,s)) return;
    if (a && n.has("confirmFree") && !s.purchasePrice && Store.get("inventory",a)?.costUnknown) Object.assign(s,{purchasePrice:0,costUnknown:false});
    if (a) { const result=Actions.updateInventory(a,s); if(result?.ok===false)return alert(result.error); }
    else if (
      "RAM" === s.category &&
      Number(s.moduleCount) > 1 &&
      Number(s.moduleCapacity) > 0
    ) {
      const count = Number(s.moduleCount),
        each = Number(s.moduleCapacity),
        totalPrice = Number(s.purchasePrice) || 0,
        totalValue = Number(s.estimatedMarketValue) || 0;
      for (let i = 0; i < count; i++)
        Actions.addInventory(
          Object.assign({}, s, {
            ...(s.radarIntake && i ? {id:s.id+"-stick-"+(i+1)} : {}),
            totalCapacity: each,
            moduleCount: 1,
            moduleCapacity: each,
            purchasePrice: inventoryKitShare(totalPrice, count, i, s.currency),
            estimatedMarketValue: inventoryKitShare(totalValue, count, i, s.currency),
            matchedKit: count > 1,
            notes: (
              String(s.notes || "").trim() +
              (String(s.notes || "").trim() ? " · " : "") +
              "Physical stick " +
              (i + 1) +
              "/" +
              count
            ).trim(),
          }),
        );
    } else Actions.addInventory(s);
  } else if ("project" === t) {
    a
      ? Actions.updateProject(a, s)
      : (function () {
          const p = Actions.addProject(s);
          ((state.pbId = p.id), (state.route = "projectbuild"));
        })();
  } else if ("sale" === t) {
    const changed = a ? Actions.updateSale(a, s) : Actions.addSale(s);
    if (changed?.ok === false) return alert(changed.error);
  } else if ("repair" === t) {
    a ? Actions.updateRepair(a, s) : Actions.addRepair(s);
  }
  closeModal();
}
/* PN SVG CHART NAN FIX V1 START */
function pnChartDateTs(v) {
  if (!v) return null;
  const raw = String(v).trim();
  if (!raw) return null;
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw + "T00:00:00" : raw;
  const ts = new Date(normalized).getTime();
  return Number.isFinite(ts) ? ts : null;
}
function pnChartFiniteNumber(v, fallback) {
  const n = Number(v);
  return Number.isFinite(n)
    ? n
    : Number.isFinite(Number(fallback))
      ? Number(fallback)
      : 0;
}
/* PN SVG CHART NAN FIX V1 END */
function buildProfitSeries() {
  const currency = displayCurrency();
  const sales = Store.all("sales")
    .filter(
      (s) =>
        ("function" != typeof saleIsCompleted || saleIsCompleted(s)) &&
        pnChartDateTs(s && s.saleDate) !== null,
    )
    .slice()
    .sort((a, b) => pnChartDateTs(a.saleDate) - pnChartDateTs(b.saleDate));

  const inventoryDates = Store.all("inventory")
    .map((item) => item && item.purchaseDate)
    .filter((d) => pnChartDateTs(d) !== null)
    .sort((a, b) => pnChartDateTs(a) - pnChartDateTs(b));

  const firstSaleDate = sales.length ? sales[0].saleDate : null;
  const baselineDate = inventoryDates[0] || firstSaleDate || todayISO();

  let running = 0;
  const series = [{ date: baselineDate, value: 0 }];

  sales.forEach((sale) => {
    const derived = saleDerived(sale) || {};
    const delta = pnChartFiniteNumber(
      convert(derived.profit, sale.currency, currency),
      0,
    );
    running += delta;
    series.push({ date: sale.saleDate, value: running });
  });

  const today = todayISO();
  const last = series[series.length - 1];
  if (
    last &&
    pnChartDateTs(last.date) !== null &&
    pnChartDateTs(today) !== null &&
    pnChartDateTs(last.date) < pnChartDateTs(today)
  ) {
    series.push({ date: today, value: running });
  }

  return series.filter(
    (p) =>
      p && pnChartDateTs(p.date) !== null && Number.isFinite(Number(p.value)),
  );
}
function renderChart() {
  const e = buildProfitSeries().filter(
      (e) =>
        pnChartDateTs(e && e.date) !== null &&
        Number.isFinite(Number(e && e.value)),
    ),
    t = displayCurrency(),
    a = 640,
    r = 220,
    n = 58,
    s = e.map((e) => pnChartDateTs(e.date)),
    l = s[0],
    o = s[s.length - 1],
    i = e.map((e) => pnChartFiniteNumber(e.value, 0));
  let c = Math.min(0, ...i),
    d = Math.max(0, ...i);
  c === d && (d = c + 1e3);
  const u = 0.12 * (d - c) || 1e3;
  ((c -= u), (d += u));
  const p = (e) => (o === l ? n : n + ((e - l) / (o - l)) * 564),
    m = (e) => 16 + 178 * (1 - (e - c) / (d - c)),
    v = m(0),
    y = (d - c) / 4,
    h = Math.pow(10, Math.floor(Math.log10(Math.abs(y) || 1))),
    S = Math.max(Math.round(y / h) * h, h),
    f = [];
  for (let e = Math.ceil(c / S) * S; e <= d; e += S) f.push(Math.round(e));
  let b = f
    .map((e) => {
      const a = m(e);
      return (
        '<line x1="58" y1="' +
        a +
        '" x2="622" y2="' +
        a +
        '" stroke="var(--border)" stroke-width="1"/><text x="50" y="' +
        (a + 3) +
        '" text-anchor="end" font-family="var(--mono)" font-size="9.5" fill="var(--text-mute)">' +
        compactMoney(e, t) +
        "</text>"
      );
    })
    .join("");
  b +=
    '<line x1="58" y1="' +
    v +
    '" x2="622" y2="' +
    v +
    '" stroke="var(--border-strong)" stroke-width="1"/>';
  let g = "";
  for (let t = 0; t < e.length - 1; t++) {
    const a = e[t],
      r = e[t + 1],
      n = p(s[t]),
      l = p(s[t + 1]),
      o = m(a.value),
      i = m(r.value),
      c = a.value >= 0 ? "var(--green)" : "var(--red)";
    ((g +=
      '<polygon points="' +
      n +
      "," +
      v +
      " " +
      n +
      "," +
      o +
      " " +
      l +
      "," +
      o +
      " " +
      l +
      "," +
      v +
      '" fill="' +
      (a.value >= 0 ? "var(--green-wash)" : "var(--red-wash)") +
      '"/>'),
      (g +=
        '<line x1="' +
        n +
        '" y1="' +
        o +
        '" x2="' +
        l +
        '" y2="' +
        o +
        '" stroke="' +
        c +
        '" stroke-width="2" stroke-linecap="round"/>'));
    g +=
      '<line x1="' +
      l +
      '" y1="' +
      o +
      '" x2="' +
      l +
      '" y2="' +
      i +
      '" stroke="' +
      (r.value >= 0 ? "var(--green)" : "var(--red)") +
      '" stroke-width="2" stroke-linecap="round"/>';
  }
  let E = "",
    I = -999;
  e.forEach((t, a) => {
    const r = p(s[a]);
    (r - I > 54 || a === e.length - 1) &&
      ((E +=
        '<text x="' +
        r +
        '" y="212" text-anchor="' +
        (a === e.length - 1 ? "end" : 0 === a ? "start" : "middle") +
        '" font-family="var(--mono)" font-size="9.5" fill="var(--text-mute)">' +
        fmtDate(t.date, "stamp") +
        "</text>"),
      (I = r));
  });
  const R = e[e.length - 1],
    D = p(s[s.length - 1]),
    T = m(R.value),
    A =
      '<circle cx="' +
      D +
      '" cy="' +
      T +
      '" r="5" fill="' +
      (R.value >= 0 ? "var(--green)" : "var(--red)") +
      '" stroke="var(--panel)" stroke-width="2"/><text x="' +
      (D - 10) +
      '" y="' +
      (T - 10) +
      '" text-anchor="end" font-family="var(--mono)" font-size="11.5" font-weight="600" fill="var(--text)">' +
      money(R.value, t) +
      "</text>";
  return (
    '<div class="chart-wrap" id="profit-chart" ' +
    ('data-points="' +
      escAttr(
        JSON.stringify(
          e.map((e, t) => ({
            x: p(s[t]),
            y: m(e.value),
            date: e.date,
            value: e.value,
          })),
        ),
      ) +
      '"') +
    ' data-y0="' +
    v +
    '"><svg viewBox="0 0 ' +
    a +
    " " +
    r +
    '" width="100%" height="' +
    r +
    '" preserveAspectRatio="xMidYMid meet">' +
    b +
    g +
    E +
    A +
    '<line id="pc-crosshair" x1="0" y1="16" x2="0" y2="194" stroke="var(--text-mute)" stroke-width="1" style="display:none"/></svg></div>'
  );
}
function wireChartInteraction() {
  const e = document.getElementById("profit-chart");
  if (!e) return;
  const t = e.querySelector("svg"),
    a = e.querySelector("#pc-crosshair"),
    r = JSON.parse(e.dataset.points);
  let n = e.querySelector(".chart-tip");
  (t.addEventListener("mousemove", function (s) {
    const l = t.getBoundingClientRect(),
      o = l.width / 640,
      i = (s.clientX - l.left) / o;
    let c = r[0];
    (r.forEach((e) => {
      Math.abs(e.x - i) < Math.abs(c.x - i) && (c = e);
    }),
      a.setAttribute("x1", c.x),
      a.setAttribute("x2", c.x),
      (a.style.display = "block"),
      (function (a, r, s) {
        (n ||
          ((n = document.createElement("div")),
          (n.className = "chart-tip"),
          e.appendChild(n)),
          (n.innerHTML =
            '<div class="tip-date">' +
            fmtDate(s.date) +
            '</div><div class="tip-val" style="color:' +
            (s.value >= 0 ? "var(--green)" : "var(--red)") +
            '">' +
            money(s.value, displayCurrency()) +
            "</div>"));
        const l = t.getBoundingClientRect().width / 640;
        ((n.style.left = a * l + "px"),
          (n.style.top = r * l + "px"),
          (n.style.display = "block"));
      })(c.x, c.y, c));
  }),
    t.addEventListener("mouseleave", function () {
      ((a.style.display = "none"), n && (n.style.display = "none"));
    }));
}
function sparkline(e, t) {
  e = (Array.isArray(e) ? e : []).map(Number).filter(Number.isFinite);
  if (!e.length) return "";
  const a = Math.min(...e),
    r = Math.max(...e) - a || 1;
  return (
    '<svg class="kpi-spark" viewBox="0 0 120 20" preserveAspectRatio="none"><polyline points="' +
    e
      .map(
        (t, n) =>
          (n / (e.length - 1 || 1)) * 120 + "," + (20 - ((t - a) / r) * 20),
      )
      .join(" ") +
    '" fill="none" stroke="' +
    t +
    '" stroke-width="1.5"/></svg>'
  );
}
function renderBarChart(e, t, a) {
  if (((a = a || {}), !e.length))
    return '<p class="hint" style="margin:0">No data yet.</p>';
  const r = !1 === a.sort ? e : e.slice().sort((e, t) => t.value - e.value),
    n = Math.max(1, ...r.map((e) => Math.abs(e.value)));
  return (
    '<div class="hbar-list">' +
    r
      .map((e) => {
        const a = ((Math.abs(e.value) / n) * 50).toFixed(2),
          r = e.value >= 0,
          s =
            (r ? "left:50%;" : "right:50%;") +
            "width:" +
            a +
            "%;background:" +
            (r ? "var(--green)" : "var(--red)");
        return (
          '<div class="hbar-row"><div class="hbar-label' +
          (e.cls ? " " + e.cls : "") +
          '" title="' +
          escAttr(e.label) +
          '">' +
          escHtml(e.label) +
          '</div><div class="hbar-track"><div class="hbar-zero"></div><div class="hbar-fill" style="' +
          s +
          '"></div></div><div class="hbar-value" style="color:' +
          (r ? "var(--green)" : "var(--red)") +
          '">' +
          money(e.value, t) +
          "</div></div>"
        );
      })
      .join("") +
    "</div>"
  );
}
function pageHeader(e, t, a) {
  const r = Store.error
    ? '<div style="grid-column:1/-1;margin:10px 0 0;padding:10px 12px;border:1px solid var(--red);background:var(--red-wash);color:var(--red);font:11px var(--mono)" role="alert"><b>LEDGER ERROR:</b> ' +
      escHtml(Store.error.message) +
      (Store.error.backupKey
        ? " Raw data preserved as " + escHtml(Store.error.backupKey) + "."
        : "") +
      "</div>"
    : "";
  return (
    '<div class="topbar"><div><h1>' +
    e +
    '</h1><div class="sub">' +
    t +
    '</div></div><div class="topbar-actions"><button class="menu-btn" data-menu-toggle aria-label="Open navigation" aria-expanded="false" title="Navigation"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg></button>' +
    (a || "") +
    "</div>" +
    r +
    "</div>"
  );
}
function emptyStateHtml(message, options) {
  options = options || {};
  var icon = options.icon || "📭",
    title = options.title || "Nothing here",
    action = options.action || "";
  return (
    '<div class="pn-empty-state"><span class="pn-empty-state-icon" aria-hidden="true">' +
    icon +
    '</span><span class="pn-empty-state-title">' +
    escHtml(title) +
    '</span><span class="pn-empty-state-message">' +
    escHtml(message) +
    "</span>" +
    (action
      ? '<span class="pn-empty-state-action">' + action + "</span>"
      : "") +
    "</div>"
  );
}
function emptyTableRow(message, colspan) {
  return (
    '<tr class="empty-row"><td colspan="' +
    colspan +
    '">' +
    escHtml(message) +
    "</td></tr>"
  );
}
function enhanceOverlay() {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return;
  const fb = document.activeElement;
  dlg.dataset.pnFocusBefore = fb && fb.id ? fb.id : "body";
  const title = dlg.querySelector("h3,.modal-head h3");
  if (title) {
    title.id =
      title.id || "pn-dlg-title-" + Math.random().toString(36).slice(2);
    dlg.setAttribute("aria-labelledby", title.id);
  }
  const focusable = dlg.querySelector(
    'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])',
  );
  focusable && focusable.focus();
}
function trapTab(e) {
  const dlg = e.target.closest('[role="dialog"]');
  if (!dlg || e.key !== "Tab") return;
  const els = dlg.querySelectorAll(
    'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])',
  );
  if (!els.length) return;
  const first = els[0],
    last = els[els.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
function restoreFocus() {
  const dlg = document.querySelector('[role="dialog"]');
  if (!dlg) return;
  const before = dlg.dataset.pnFocusBefore;
  if (before && before !== "body") {
    const el = document.getElementById(before);
    el && el.focus();
  } else {
    document.body.focus();
  }
  delete dlg.dataset.pnFocusBefore;
}
function handleGlobalKeydown(e) {
  if (e.key === "Escape") {
    const picker = document.querySelector(
      '.rig-catalog-results:not([style*="display: none"]),.pn-pb-picker,.pn-catalog-results',
    );
    if (picker && picker.style.display !== "none") return;
    const dlg = document.querySelector('[role="dialog"]');
    if (dlg) {
      const close = dlg.querySelector("[data-close-modal]");
      close && close.click();
      e.preventDefault();
      return;
    }
    const sidebar = document.querySelector(".sidebar.open");
    if (sidebar) {
      sidebar.classList.remove("open");
      const backdrop = document.querySelector(".sidebar-backdrop.visible");
      backdrop && backdrop.classList.remove("visible");
      const btn = document.querySelector('.menu-btn[aria-expanded="true"]');
      if (btn) { btn.setAttribute("aria-expanded", "false"); btn.focus(); }
      e.preventDefault();
      return;
    }
  }
  if (e.key === "Tab") {
    trapTab(e);
  }
}
document.addEventListener("keydown", handleGlobalKeydown);
function wireSidebar(previousTop, previousRoute) {
  const sidebar = document.querySelector(".sidebar");
  if (!sidebar) return;
  const nav = sidebar.querySelector(".mainnav");
  if (!nav) return;
  const active = nav.querySelector('[aria-current="page"]');
  const showActive = () => {
    if (!active || !nav.clientHeight) return;
    const row = active.getBoundingClientRect(), box = nav.getBoundingClientRect();
    if (row.bottom > box.bottom) nav.scrollTop += row.bottom - box.bottom + 4;
    if (row.top < box.top) nav.scrollTop -= box.top - row.top + 4;
  };
  nav.scrollTop = previousTop;
  if (active && previousRoute !== active.dataset.route) showActive();
  const toggle = sidebar.querySelector("[data-nav-density]");
  if (toggle) toggle.addEventListener("click", () => {
    pnNavCompact = !pnNavCompact;
    sidebar.classList.toggle("is-compact", pnNavCompact);
    toggle.setAttribute("aria-expanded", String(!pnNavCompact));
    toggle.title = pnNavCompact ? "Expand navigation" : "Collapse navigation";
    toggle.setAttribute("aria-label", toggle.title);
    showActive();
  });

  const btn = document.querySelector("[data-menu-toggle]");
  const backdrop = document.querySelector("[data-sidebar-backdrop]");
  if (!btn || !backdrop) return;
  const close = () => {
    sidebar.classList.remove("open");
    backdrop.classList.remove("visible");
    btn.setAttribute("aria-expanded", "false");
    btn.focus();
  };
  btn.addEventListener("click", () => {
    if (sidebar.classList.contains("open")) return close();
    sidebar.classList.add("open");
    backdrop.classList.add("visible");
    btn.setAttribute("aria-expanded", "true");
    showActive();
    if (active) active.focus({preventScroll:true});
  });
  sidebar.addEventListener("keydown", event => {
    if (!sidebar.classList.contains("open") || window.innerWidth > 760) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      event.preventDefault();
      close();
    } else if (event.key === "Tab") {
      const first = sidebar.querySelector("[data-nav-close]");
      const last = sidebar.querySelector(".curr-btn:last-child");
      if (event.shiftKey && event.target === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && event.target === last) { event.preventDefault(); first.focus(); }
    }
  });
  backdrop.addEventListener("click", close);
  sidebar.querySelector("[data-nav-close]")?.addEventListener("click", close);
}
function renderDashboard() {
  const e = displayCurrency(),
    t = dashboardStats(e),
    a = Store.all("inventory"),
    r = Store.all("projects"),
    n = Store.all("sales").filter(
      (e) => "function" != typeof saleIsCompleted || saleIsCompleted(e),
    ),
    l = Store.all("timeline"),
    o = a.slice().sort((e, t) => e.purchaseDate.localeCompare(t.purchaseDate));
  let i = 0;
  const c = o.map((t) => ((i += convert(t.purchasePrice, t.currency, e)), i)),
    d = n
      .slice()
      .sort((e, t) => e.saleDate.localeCompare(t.saleDate))
      .reduce((t, a) => {
        const r = t.length ? t[t.length - 1] : 0;
        return (t.push(r + convert(a.buyerPrice, a.currency, e)), t);
      }, []),
    u = [
      {
        label: "Total Capital Invested",
        value: money(t.totalCapitalInvested, e),
        spark: sparkline(c.length ? c : [0, 0], "var(--amber)"),
      },
      {
        label: "Current Inventory Value",
        value: money(t.currentInventoryValue, e),
      },
      {
        label: "Total Revenue",
        value: money(t.totalRevenue, e),
        spark: sparkline(d.length ? d : [0, 0], "var(--green)"),
      },
      {
        label: "Realized Profit",
        value: money(t.realizedProfit, e),
        tone: t.realizedProfit >= 0 ? "pos" : "neg",
      },
      {
        label: "Unrealized Profit",
        value: money(t.unrealizedProfit, e),
        tone: t.unrealizedProfit >= 0 ? "pos" : "neg",
      },
      {
        label: "Lifetime ROI",
        value: pct(t.lifetimeROI),
        tone: t.lifetimeROI >= 0 ? "pos" : "neg",
      },
      {
        label: "Total Repair Spend",
        value: money(t.totalRepairSpend, e),
        tone: t.totalRepairSpend > 0 ? "amber" : void 0,
      },
      {
        label: "PCs Sold",
        value: t.pcsSold,
      },
      { label: "Components Sold", value: t.componentsSold },
      {
        label: "Best Flip",
        value: t.bestFlip ? escHtml(t.bestFlip.name) : "—",
        sub: t.bestFlip ? "+" + money(t.bestFlip.val, e) : "",
        tone: "pos",
      },
    ]
      .map(
        (e) =>
          '<div class="kpi"><div class="kpi-label">' +
          e.label +
          '</div><div class="kpi-value' +
          (e.tone ? " " + e.tone : "") +
          '">' +
          e.value +
          "</div>" +
          (e.sub ? '<div class="kpi-sub">' + e.sub + "</div>" : "") +
          (e.spark || "") +
          "</div>",
      )
      .join(""),
    p = r.filter((e) =>
      ["PLANNING", "BUILDING", "TESTING", "LISTED"].includes(e.status),
    ),
    m = p.length
      ? p
          .map((e) => {
            const t = projectDerived(e);
            return (
              '<div class="activity-item"><div class="activity-dot" style="background:var(--amber)"></div><div class="activity-body"><div class="activity-title">' +
              escHtml(e.name) +
              ' <span class="chip ' +
              PROJECT_STATUS_META[e.status].chip +
              '" style="margin-left:6px">' +
              STATUS_LABEL(e.status) +
              '</span></div><div class="activity-meta">' +
              t.componentCount +
              " components · invested " +
              money(t.totalInvestment, e.currency) +
              "</div></div></div>"
            );
          })
          .join("")
      : '<p class="hint" style="margin:0">No active builds right now.</p>',
    v = l
      .slice()
      .sort((e, t) =>
        (t.date + t.createdAt).localeCompare(e.date + e.createdAt),
      )
      .slice(0, 7),
    y = v.length
      ? v
          .map((e) => {
            return (
              '<div class="activity-item"><div class="activity-dot" style="background:' +
              (("SOLD" === (t = e.type)
                ? "var(--green)"
                : "PURCHASE" === t
                  ? "var(--amber)"
                  : "LISTED" === t
                    ? "var(--blue)"
                    : (t.includes("STATUS"), "var(--text-mute)")) +
                '"></div><div class="activity-body"><div class="activity-title">') +
              escHtml(e.title) +
              '</div><div class="activity-meta">' +
              fmtDate(e.date, "short") +
              (e.description ? " · " + escHtml(e.description) : "") +
              "</div></div></div>"
            );
            var t;
          })
          .join("")
      : '<p class="hint" style="margin:0">Nothing logged yet.</p>',
    h = staleInventoryItems(),
    S = h.length
      ? h
          .map((e, t) => {
            const a = e.item,
              r = e.daysHeld >= STALE_THRESHOLDS.staleDays;
            return (
              '<div class="rank-row"><div class="rank-num">' +
              (t + 1).toString().padStart(2, "0") +
              '</div><div class="rank-body"><div class="rank-name">' +
              escHtml(a.category) +
              " — " +
              escHtml(a.manufacturer) +
              " " +
              escHtml(a.model) +
              '</div><div class="rank-meta">Purchased ' +
              fmtDate(a.purchaseDate) +
              " · paid " +
              money(a.purchasePrice, a.currency) +
              '</div></div><div class="rank-val"><span class="chip ' +
              (r ? "chip-red" : "chip-amber-outline") +
              '">' +
              e.daysHeld +
              "D HELD</span></div></div>"
            );
          })
          .join("")
      : '<p class="hint" style="margin:0">Nothing sitting past ' +
        STALE_THRESHOLDS.warnDays +
        " days — inventory is turning over fine.</p>",
    f = h.length
      ? '<span class="badge-count" style="color:var(--amber)">' +
        h.length +
        " flagged</span>"
      : '<span class="badge-count">clear</span>';
  return (
    pageHeader("Dashboard", "Lifetime shop performance", "") +
    '<div class="content"><div class="kpi-grid">' +
    u +
    '</div><div class="panel" style="margin-bottom:16px' +
    (h.length ? ";border-color:var(--amber-dim)" : "") +
    '"><div class="panel-head"><h2>Stale Inventory — Sitting ' +
    STALE_THRESHOLDS.warnDays +
    "+ Days</h2>" +
    f +
    '</div><div class="panel-body"><div class="rank-list">' +
    S +
    '</div></div></div><div class="dash-grid"><div class="panel"><div class="panel-head"><h2>Shop Value / Profit Over Time</h2><span class="badge-count">' +
    e +
    '</span></div><div class="panel-body">' +
    renderChart() +
    '</div></div><div class="panel"><div class="panel-head"><h2>Active Projects</h2></div><div class="panel-body"><div class="activity-list">' +
    m +
    '</div></div></div></div><div class="two-col"><div class="panel"><div class="panel-head"><h2>Recent Activity</h2></div><div class="panel-body"><div class="activity-list">' +
    y +
    '</div></div></div><div class="panel"><div class="panel-head"><h2>Fleet Snapshot</h2></div><div class="panel-body"><div class="activity-list"><div class="activity-item"><div class="activity-body"><div class="activity-title">Inventory items on hand</div></div><div class="mono" style="font-family:var(--mono)">' +
    a.filter((e) => "SOLD" !== e.status).length +
    '</div></div><div class="activity-item"><div class="activity-body"><div class="activity-title">Open projects</div></div><div style="font-family:var(--mono)">' +
    p.length +
    '</div></div><div class="activity-item"><div class="activity-body"><div class="activity-title">Sales completed</div></div><div style="font-family:var(--mono)">' +
    n.length +
    '</div></div></div></div></div></div><div class="info-note"><b>HOW THE NUMBERS WORK</b> — Capital Invested and Inventory Value are lifetime totals across every part ever bought, and Capital Invested now folds in every logged repair too — a part\'s true cost is purchase price plus whatever it took to fix. Realized Profit sums (sale price − total cost) for every completed sale; Unrealized Profit is (est. market value − purchase price) for everything still on the shelf. Lifetime ROI is realized profit ÷ the cost basis of everything sold. Figures convert to ' +
    e +
    " at a fixed illustrative rate (1 EUR = " +
    EXCHANGE_RATES.EUR +
    " RSD) — edit EXCHANGE_RATES in the code once a live rate matters. Stale Inventory flags anything still IN STORAGE (not yet built, listed, or sold) for " +
    STALE_THRESHOLDS.warnDays +
    "+ days, and marks it red past " +
    STALE_THRESHOLDS.staleDays +
    " days — edit STALE_THRESHOLDS in the code to retune.</div></div>"
  );
}
function renderAnalytics() {
  const e = displayCurrency(),
    t = analyticsStats(e),
    a = Store.all("sales").filter(
      (e) => "function" != typeof saleIsCompleted || saleIsCompleted(e),
    ),
    r = [
      {
        label: "Average ROI",
        value: pct(t.avgROI),
        tone: t.avgROI >= 0 ? "pos" : "neg",
      },
      {
        label: "Average Days Held",
        value: null != t.avgDaysHeld ? t.avgDaysHeld.toFixed(0) : "—",
      },
      {
        label: "Best Purchase Source",
        value: t.bestSource ? escHtml(t.bestSource.label) : "—",
        sub: t.bestSource ? money(t.bestSource.value, e) + " profit" : "",
        tone: "pos",
      },
      {
        label: "Worst Purchase Source",
        value: t.worstSource ? escHtml(t.worstSource.label) : "—",
        sub: t.worstSource ? money(t.worstSource.value, e) + " profit" : "",
        tone: t.worstSource && t.worstSource.value < 0 ? "neg" : void 0,
      },
    ]
      .map(
        (e) =>
          '<div class="kpi"><div class="kpi-label">' +
          e.label +
          '</div><div class="kpi-value' +
          (e.tone ? " " + e.tone : "") +
          '">' +
          e.value +
          "</div>" +
          (e.sub ? '<div class="kpi-sub">' + e.sub + "</div>" : "") +
          "</div>",
      )
      .join(""),
    n = profitByMonth(e),
    s = Object.entries(profitByCategory(e)).map(([e, t]) => ({
      label: e,
      value: t,
      cls: "pn-cat-label " + categoryColorClass(e),
    })),
    l = Object.entries(profitByPlatform(e)).map(([e, t]) => ({
      label: e,
      value: t,
    })),
    o = Object.entries(profitBySource(e)).map(([e, t]) => ({
      label: e,
      value: t,
    })),
    i = Object.entries(profitByCondition(e)).map(([e, t]) => ({
      label: e,
      value: t,
    })),
    c = a
      .filter((e) => e.projectId)
      .map((t) => {
        const a = saleDerived(t);
        return {
          name: t.itemName,
          profit: convert(a.profit, t.currency, e),
          roi: a.roi,
          currency: e,
        };
      })
      .sort((e, t) => t.profit - e.profit)
      .slice(0, 5),
    d = c.length
      ? c
          .map(
            (e, t) =>
              '<div class="rank-row"><div class="rank-num">' +
              (t + 1).toString().padStart(2, "0") +
              '</div><div class="rank-body"><div class="rank-name">' +
              escHtml(e.name) +
              '</div><div class="rank-meta">ROI ' +
              pct(e.roi) +
              '</div></div><div class="rank-val" style="color:' +
              (e.profit >= 0 ? "var(--green)" : "var(--red)") +
              '">' +
              money(e.profit, e.currency) +
              "</div></div>",
          )
          .join("")
      : '<p class="hint" style="margin:0">No completed builds sold yet.</p>';
  return (
    pageHeader("Analytics", "Where the shop’s profit actually comes from", "") +
    '<div class="content"><div class="kpi-grid">' +
    r +
    '</div><div class="panel"><div class="panel-head"><h2>Profit by Month</h2><span class="badge-count">' +
    e +
    '</span></div><div class="panel-body">' +
    renderBarChart(n, e, {
      sort: !1,
    }) +
    '</div></div><div class="two-col"><div class="panel"><div class="panel-head"><h2>Profit by Category</h2></div><div class="panel-body">' +
    renderBarChart(s, e) +
    '</div></div><div class="panel"><div class="panel-head"><h2>Profit by CPU Platform</h2></div><div class="panel-body">' +
    renderBarChart(l, e) +
    '</div></div></div><div class="two-col"><div class="panel"><div class="panel-head"><h2>Profit by Purchase Source</h2></div><div class="panel-body">' +
    renderBarChart(o, e) +
    '</div></div><div class="panel"><div class="panel-head"><h2>Working vs. Faulty Purchases</h2></div><div class="panel-body">' +
    renderBarChart(i, e) +
    '</div></div></div><div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Top Builds by Profit</h2></div><div class="panel-body"><div class="rank-list">' +
    d +
    '</div></div></div><div class="info-note"><b>HOW THIS IS ALLOCATED</b> — A standalone component sale attributes 100% of its profit to that item’s category/source/condition/platform. A multi-part build’s sale profit is split across every assigned component, proportional to each part’s share of the project’s total investment — the standard way to attribute a bundled sale. CPU Platform only classifies CPU components (via manufacturer/model text — an approximate, tunable heuristic), so its bars won’t sum to total profit the way Category does. Figures convert to ' +
    e +
    " at a fixed illustrative rate.</div></div>"
  );
}
function filterRows(e, t, a) {
  if (!t) return e;
  const r = t.toLowerCase();
  return e.filter((e) =>
    a.some((t) =>
      String(e[t] || "")
        .toLowerCase()
        .includes(r),
    ),
  );
}
function renderProjects() {
  const e = state.filters.projects;
  let t = Store.all("projects")
    .slice()
    .sort((e, t) => t.startDate.localeCompare(e.startDate));
  ("ALL" !== e.status && (t = t.filter((t) => t.status === e.status)),
    (t = filterRows(t, e.q, ["name", "notes"])));
  const a =
      '<option value="ALL">ALL STATUSES</option>' +
      PROJECT_STATUSES.map(
        (t) =>
          '<option value="' +
          t +
          '"' +
          (e.status === t ? " selected" : "") +
          ">" +
          STATUS_LABEL(t) +
          "</option>",
      ).join(""),
    r = t.length
      ? t
          .map((e) => {
            const t = projectDerived(e);
            return (
              '<tr class="clickable" data-open-entity="project" data-id="' +
              e.id +
              '"><td><b>' +
              escHtml(e.name) +
              '</b></td><td><span class="chip ' +
              PROJECT_STATUS_META[e.status].chip +
              '">' +
              STATUS_LABEL(e.status) +
              '</span></td><td><span class="chip ' +
              PROJECT_PURPOSE_META[
                PROJECT_PURPOSES.includes(e.purpose) ? e.purpose : "FLIP"
              ].chip +
              '">' +
              PROJECT_PURPOSE_LABEL[
                PROJECT_PURPOSES.includes(e.purpose) ? e.purpose : "FLIP"
              ] +
              '</span></td><td class="mono">' +
              fmtDate(e.startDate) +
              '</td><td class="mono">' +
              (e.completionDate ? fmtDate(e.completionDate) : "—") +
              '</td><td class="num">' +
              money(t.totalInvestment, e.currency) +
              '</td><td class="num">' +
              (e.estimatedMarketValue
                ? money(e.estimatedMarketValue, e.currency)
                : "—") +
              '</td><td class="num' +
              (null != t.profit ? (t.profit >= 0 ? " pos" : " neg") : "") +
              '" style="' +
              (null != t.profit
                ? "color:" + (t.profit >= 0 ? "var(--green)" : "var(--red)")
                : "") +
              '">' +
              (null != t.profit
                ? money(t.profit, t.saleCurrency || e.currency)
                : "—") +
              '</td><td class="num" style="' +
              (null != t.roi
                ? "color:" + (t.roi >= 0 ? "var(--green)" : "var(--red)")
                : "") +
              '">' +
              (null != t.roi ? pct(t.roi) : "—") +
              '</td><td class="num">' +
              (null != t.daysHeld ? t.daysHeld : "—") +
              "</td>" +
              (typeof pbRatingCells === "function"
                ? pbRatingCells(e)
                : '<td class="num">—</td><td class="num">—</td><td>—</td>') +
              "</td></tr>"
            );
          })
          .join("")
      : '<tr class="empty-row"><td colspan="13">No projects match this filter.</td></tr>';
  return (
    pageHeader(
      "Projects",
      t.length + " of " + Store.all("projects").length + " builds",
      '<button class="btn btn-primary" data-open-form="project">+ NEW PROJECT</button>',
    ) +
    '<div class="content"><div class="search-bar"><input type="text" placeholder="Search projects…" data-filter="projects.q" value="' +
    escAttr(e.q) +
    '"><select data-filter="projects.status">' +
    a +
    '</select></div><div class="panel"><div class="table-scroll"><table><thead><tr><th>Project</th><th>Status</th><th>Purpose</th><th>Start</th><th>Completed</th><th class="num">Investment</th><th class="num">Est. Value</th><th class="num">Profit</th><th class="num">ROI</th><th class="num">Days Held</th><th class="num">Completion</th><th class="num">Score</th><th>Quality</th></tr></thead><tbody>' +
    r +
    "</tbody></table></div></div></div>"
  );
}
function renderInventory() {
  const e = state.filters.inventory,
    l = Store.all("inventory"),
    PN_RETIRED_INV_STATUSES = ["SOLD", "GIFTED", "SOLD_IN_TRANSIT"],
    o = l.filter((e) => !PN_RETIRED_INV_STATUSES.includes(e.status)).length,
    i = l.length - o;
  let t = l
    .slice()
    .sort((e, t) => (t.purchaseDate || "").localeCompare(e.purchaseDate || ""));
  ("ALL" !== e.category && (t = t.filter((t) => t.category === e.category)),
    "ACTIVE" === e.status
      ? (t = t.filter((t) => !PN_RETIRED_INV_STATUSES.includes(t.status)))
      : "ALL" !== e.status && (t = t.filter((t) => t.status === e.status)),
    (t = filterRows(t, e.q, ["manufacturer", "model", "source", "notes"])));
  const a =
      '<option value="ALL">ALL CATEGORIES</option>' +
      CATEGORIES.map(
        (t) =>
          '<option value="' +
          t +
          '"' +
          (e.category === t ? " selected" : "") +
          ">" +
          t +
          "</option>",
      ).join(""),
    r =
      '<option value="ACTIVE"' +
      ("ACTIVE" === e.status ? " selected" : "") +
      '>ACTIVE INVENTORY</option><option value="ALL"' +
      ("ALL" === e.status ? " selected" : "") +
      ">ALL STATUSES</option>" +
      INVENTORY_STATUSES.map(
        (t) =>
          '<option value="' +
          t +
          '"' +
          (e.status === t ? " selected" : "") +
          ">" +
          STATUS_LABEL(t) +
          "</option>",
      ).join(""),
    n = {};
  Store.all("projects").forEach((e) => (n[e.id] = e.name));
  const s = renderInventoryGroups(t, n);
  return (
    pageHeader(
      "Inventory",
      t.length + " of " + l.length + " components on record",
      "",
    ) +
    '<div class="content"><div class="search-bar"><input type="text" placeholder="Search inventory…" data-filter="inventory.q" value="' +
    escAttr(e.q) +
    '"><select data-filter="inventory.category">' +
    a +
    '</select><select data-filter="inventory.status">' +
    r +
    '</select><select data-filter="inventory.sort" aria-label="Sort Inventory">' +
    [
      ["QUALITY", "QUALITY"],
      ["PURCHASED", "DATE"],
      ["PRICE", "PRICE"],
      ["EST", "EST. VALUE"],
      ["PROFIT", "PROFIT"],
      ["HELD", "DAYS HELD"],
    ]
      .map(
        (t) =>
          '<option value="' +
          t[0] +
          '"' +
          ((e.sort || "QUALITY") === t[0] ? " selected" : "") +
          ">" +
          t[1] +
          "</option>",
      )
      .join("") +
    '</select><span class="pn-inventory-counts" aria-label="Inventory counts"><span class="chip chip-blue-outline" data-inventory-count="ACTIVE">ACTIVE <b>' +
    o +
    '</b></span><span class="chip chip-muted" data-inventory-count="RETIRED">RETIRED <b>' +
    i +
    '</b></span><span class="chip chip-muted" data-inventory-count="TOTAL">TOTAL <b>' +
    l.length +
    '</b></span></span><button class="btn btn-primary search-bar-cta" data-open-form="inventory">+ NEW ITEM</button></div><div class="panel"><div class="table-scroll"><table><thead><tr><th>Category</th><th>Item</th><th>Purchased</th><th class="num">Price</th><th class="num">Est. Value</th><th class="num">Profit</th><th class="num">Held</th><th>Condition</th><th>Status</th><th>Source</th><th>Project</th><th class="num">Repairs</th></tr></thead>' +
    s +
    "</table></div></div></div>"
  );
}
function inventoryItemTierKey(x) {
  const tier = Number.isFinite(x.pn_tier_index)
    ? x.pn_tier_index
    : Number.isFinite(x.pn_tier)
      ? x.pn_tier
      : null;
  const score = Number.isFinite(x.overall)
    ? x.overall
    : Number.isFinite(x.pn_score)
      ? x.pn_score
      : Number.isFinite(x.overall_score)
        ? x.overall_score
        : null;
  return { tier: tier, score: score };
}
function inventoryQualitySort(a, b) {
  const aT = inventoryItemTierKey(a),
    bT = inventoryItemTierKey(b);
  if (aT.tier === null && bT.tier === null) return 0;
  if (aT.tier === null) return 1;
  if (bT.tier === null) return -1;
  if (aT.tier !== bT.tier) return bT.tier - aT.tier;
  const aS = Number.isFinite(aT.score) ? aT.score : -1;
  const bS = Number.isFinite(bT.score) ? bT.score : -1;
  if (aS !== bS) return bS - aS;
  return (
    String(a.manufacturer || "").localeCompare(b.manufacturer || "") ||
    String(a.model || "").localeCompare(b.model || "")
  );
}
function invGroupsState() {
  try {
    return (
      JSON.parse(localStorage.getItem("profitnode_inventory_groups_v1")) || {}
    );
  } catch (e) {
    return {};
  }
}
function renderInventoryGroupRow(x, n, rep, rp) {
  const t = Calc.savings(x.estimatedMarketValue, x.purchasePrice),
    a = (rep[x.id] || []).length,
    r = rp[x.id] || 0,
    s = inventoryRamSummary(x),
    net = t - r,
    held = x.purchaseDate ? Calc.daysHeld(x.purchaseDate, todayISO()) : null,
    hc =
      held != null && held >= 90
        ? "var(--red)"
        : held != null && held >= 45
          ? "var(--amber)"
          : "",
    dh = x.driveHealthPercent != null && x.category === "STORAGE",
    hp = dh ? Number(x.driveHealthPercent) : null,
    hpc =
      hp != null
        ? hp >= 80
          ? "var(--green)"
          : hp >= 50
            ? "var(--amber)"
            : "var(--red)"
        : "",
    hChip =
      hp != null
        ? ' <span class="kind-tag" style="color:' +
          hpc +
          '">HEALTH ' +
          hp +
          "%</span>"
        : "";
  return (
    '<tr class="clickable' +
    (x.status === "SOLD" ? " pn-inv-row-sold" : "") +
    '" data-open-entity="inventory" data-id="' +
    x.id +
    '"><td>' +
    categoryChip(x.category) +
    "</td><td>" +
    pnPartNameHtml(x) +
    (s
      ? '<span class="pn-inventory-ram-summary"> · ' + escHtml(s) + "</span>"
      : "") +
    hChip +
    '</td><td class="mono">' +
    fmtDate(x.purchaseDate) +
    '</td><td class="num">' +
    (x.costUnknown?"Unknown":money(x.purchasePrice, x.currency)) +
    '</td><td class="num">' +
    money(x.estimatedMarketValue, x.currency) +
    '</td><td class="num" style="color:' +
    (net >= 0 ? "var(--green)" : "var(--red)") +
    '">' +
    (x.bundleSaleId?'<button type="button" class="btn btn-sm" data-view-inventory-sale="'+escAttr(x.bundleSaleId)+'">Bundled</button>':x.costUnknown?"—":money(net, x.currency)) +
    '</td><td class="num"' +
    (hc ? ' style="color:' + hc + '"' : "") +
    ">" +
    (held != null ? held + "d" : "—") +
    '</td><td><span class="chip ' +
    CONDITION_META[x.condition].chip +
    '">' +
    x.condition +
    '</span></td><td><span class="chip ' +
    INVENTORY_STATUS_META[x.status].chip +
    '">' +
    STATUS_LABEL(x.status) +
    "</span></td><td>" +
    STATUS_LABEL(x.source || "OTHER") +
    (x.sourceDetail
      ? '<br><span class="kind-tag">' + escHtml(x.sourceDetail) + "</span>"
      : "") +
    '</td><td class="mono">' +
    (x.assignedProjectId ? escHtml(n[x.assignedProjectId] || "—") : "—") +
    '</td><td class="num">' +
    (a
      ? '<span class="chip chip-red-outline">' +
        a +
        " · " +
        money(r, x.currency) +
        "</span> "
      : "") +
    '<button type="button" class="btn btn-sm btn-ghost" data-open-form="repair" data-prefill-item="' +
    x.id +
    '" title="Log a repair on this item">+ REPAIR</button></td></tr>'
  );
}
function renderInventoryGroupHead(g, items, cur, closed, rp) {
  const estSum = items.reduce(
      (t, i) => t + convert(i.estimatedMarketValue || 0, i.currency, cur),
      0,
    ),
    paidSum = items.reduce(
      (t, i) => t + convert(i.purchasePrice || 0, i.currency, cur),
      0,
    ),
    profitSum =
      estSum -
      paidSum -
      items.reduce(
        (t, i) => t + convert((rp && rp[i.id]) || 0, i.currency || "RSD", cur),
        0,
      );
  return (
    '<tr class="pn-inv-group-head"><td colspan="12"><div class="pn-inv-group-head-inner"><button type="button" class="pn-inv-group-toggle" data-inv-group-toggle="' +
    g +
    '" aria-expanded="' +
    (closed ? "false" : "true") +
    '" aria-controls="pn-inv-group-' +
    g +
    '" aria-label="Toggle ' +
    g +
    ' group" title="' +
    (closed ? "Expand" : "Collapse") +
    '">' +
    (closed ? "▸" : "▾") +
    "</button>" +
    categoryChip(g) +
    '<span class="pn-inv-group-count">' +
    items.length +
    " ITEM" +
    (1 === items.length ? "" : "S") +
    '</span><span class="pn-inv-group-val">EST. VALUE ' +
    money(estSum, cur) +
    ' <span class="pn-inv-group-sub">PAID ' +
    money(paidSum, cur) +
    " · PROFIT " +
    money(profitSum, cur) +
    "</span></span></div></td></tr>"
  );
}
function repairsByItem() {
  const map = {};
  return (
    Store.all("repairs").forEach((r) => {
      const k = r.inventoryItemId;
      (map[k] = map[k] || []).push(r);
    }),
    map
  );
}
function inventorySortItems(list, cur) {
  const mode =
      (state.filters.inventory && state.filters.inventory.sort) || "QUALITY",
    rep = repairsByItem();
  if (!list.length) return list;
  if ("PURCHASED" === mode)
    return list.sort((a, b) =>
      String(b.purchaseDate || "").localeCompare(String(a.purchaseDate || "")),
    );
  const itemVal = (i) => {
    const e = convert(i.estimatedMarketValue || 0, i.currency, cur),
      p = convert(i.purchasePrice || 0, i.currency, cur),
      r = convert(
        rep[i.id] ? rep[i.id].reduce((t, q) => t + q.cost, 0) : 0,
        i.currency || "RSD",
        cur,
      );
    return {
      est: e,
      price: p,
      net: e - p - r,
      held: i.purchaseDate ? Calc.daysHeld(i.purchaseDate, todayISO()) || 0 : 0,
    };
  };
  const v = itemVal;
  if ("PRICE" === mode) return list.sort((a, b) => v(b).price - v(a).price);
  if ("EST" === mode) return list.sort((a, b) => v(b).est - v(a).est);
  if ("PROFIT" === mode) return list.sort((a, b) => v(b).net - v(a).net);
  if ("HELD" === mode) return list.sort((a, b) => v(b).held - v(a).held);
  return list.sort(inventoryQualitySort);
}
function renderInventoryGroups(t, n) {
  if (!t.length)
    return '<tbody><tr class="empty-row"><td colspan="12">No inventory matches this filter. <button type="button" class="btn btn-sm btn-ghost" data-clear-inventory-filters>CLEAR FILTERS</button></td></tr></tbody>';
  const o = invGroupsState(),
    c = displayCurrency(),
    g = INVENTORY_GROUP_ORDER,
    rep = repairsByItem(),
    rp = {};
  Object.keys(rep).forEach((id) => {
    const it = Store.get("inventory", id),
      cur = (it && it.currency) || "RSD";
    rp[id] = rep[id].reduce((t, q) => t + convert(q.cost, q.currency, cur), 0);
  });
  return g
    .map((k) => {
      const items = t.filter((i) => {
        const cat = g.includes(i.category) ? i.category : "OTHER";
        return cat === k;
      });
      if (!items.length) return "";
      inventorySortItems(items, c);
      const rows = items
        .map((i) => renderInventoryGroupRow(i, n, rep, rp))
        .join("");
      return (
        '<tbody class="pn-inv-group' +
        (o[k] ? " collapsed" : "") +
        '" id="pn-inv-group-' +
        k +
        '">' +
        renderInventoryGroupHead(k, items, c, !!o[k], rp) +
        (o[k] ? "" : rows) +
        "</tbody>"
      );
    })
    .join("");
}
function renderSales() {
  const e = state.filters.sales;
  let t = Store.all("sales")
    .slice()
    .sort((e, t) => t.saleDate.localeCompare(e.saleDate));
  t = filterRows(t, e.q, ["itemName", "notes"]);
  const a = t.length
    ? t
        .map((e) => {
          const t = saleDerived(e);
          return (
            '<tr class="clickable" data-open-entity="sale" data-id="' +
            e.id +
            '"><td><b>' +
            escHtml(e.itemName) +
            "</b>" +
            (e.projectId
              ? ' <span class="chip chip-muted">PROJECT</span>'
              : ' <span class="chip chip-muted">COMPONENT</span>') +
            '</td><td class="mono">' +
            fmtDate(e.saleDate) +
            '</td><td class="num">' +
            money(e.buyerPrice, e.currency) +
            '</td><td class="num">' +
            money(t.totalCost, e.currency) +
            '</td><td class="num" style="color:' +
            (t.profit >= 0 ? "var(--green)" : "var(--red)") +
            '">' +
            money(t.profit, e.currency) +
            '</td><td class="num">' +
            pct(t.margin) +
            '</td><td class="num" style="color:' +
            (t.roi >= 0 ? "var(--green)" : "var(--red)") +
            '">' +
            pct(t.roi) +
            '</td><td class="num">' +
            (null != t.daysHeld ? t.daysHeld : "—") +
            "</td></tr>"
          );
        })
        .join("")
    : '<tr class="empty-row"><td colspan="8">No sales match this filter.</td></tr>';
  return (
    pageHeader(
      "Sales",
      t.length + " of " + Store.all("sales").length + " completed sales",
      '<button class="btn btn-primary" data-open-form="sale">+ NEW SALE</button>',
    ) +
    '<div class="content"><div class="search-bar"><input type="text" placeholder="Search sales…" data-filter="sales.q" value="' +
    escAttr(e.q) +
    '"></div><div class="panel"><div class="table-scroll"><table><thead><tr><th>Item / Project</th><th>Sale Date</th><th class="num">Sale Price</th><th class="num">Total Cost</th><th class="num">Profit</th><th class="num">Margin</th><th class="num">ROI</th><th class="num">Days Held</th></tr></thead><tbody>' +
    a +
    "</tbody></table></div></div></div>"
  );
}
function renderRepairs() {
  const e = displayCurrency(),
    t = state.filters.repairs,
    a = {};
  Store.all("inventory").forEach((e) => (a[e.id] = e));
  let r = Store.all("repairs")
    .slice()
    .sort((e, t) => t.date.localeCompare(e.date));
  if (t.q) {
    const e = t.q.toLowerCase();
    r = r.filter((t) => {
      const r = a[t.inventoryItemId];
      return (
        (r
          ? (r.category + " " + r.manufacturer + " " + r.model).toLowerCase()
          : ""
        ).includes(e) || (t.description || "").toLowerCase().includes(e)
      );
    });
  }
  const n = Store.all("repairs").reduce(
      (t, a) => t + convert(a.cost, a.currency, e),
      0,
    ),
    s = r.length
      ? r
          .map((e) => {
            const t = a[e.inventoryItemId];
            return (
              '<tr class="clickable" data-open-entity="repair" data-id="' +
              e.id +
              '"><td>' +
              (t
                ? categoryChip(t.category) +
                  " <b>" +
                  escHtml(t.manufacturer) +
                  "</b> " +
                  escHtml(t.model)
                : '<span class="chip chip-red-outline">ITEM DELETED</span>') +
              '</td><td class="mono">' +
              fmtDate(e.date) +
              "</td><td>" +
              escHtml(e.description || "") +
              '</td><td class="num">' +
              money(e.cost, e.currency) +
              "</td><td>" +
              (t
                ? '<span class="chip ' +
                  INVENTORY_STATUS_META[t.status].chip +
                  '">' +
                  STATUS_LABEL(t.status) +
                  "</span>"
                : "—") +
              "</td></tr>"
            );
          })
          .join("")
      : '<tr class="empty-row"><td colspan="5">No repairs match this filter.</td></tr>';
  return (
    pageHeader(
      "Repairs",
      r.length +
        " of " +
        Store.all("repairs").length +
        " repair records · " +
        money(n, e) +
        " total spend",
      '<button class="btn btn-primary" data-open-form="repair">+ LOG REPAIR</button>',
    ) +
    '<div class="content"><div class="search-bar"><input type="text" placeholder="Search repairs…" data-filter="repairs.q" value="' +
    escAttr(t.q) +
    '"></div><div class="panel"><div class="table-scroll"><table><thead><tr><th>Item</th><th>Date</th><th>Work Done</th><th class="num">Cost</th><th>Item Status</th></tr></thead><tbody>' +
    s +
    "</tbody></table></div></div><div class=\"info-note\"><b>HOW REPAIR SPEND ROLLS UP</b> — every repair logged here adds to that part's true cost basis. For a component assigned to a project, its repair spend now counts toward that project's Total Investment (and therefore its Profit and ROI) right alongside the purchase price and any additional build costs. Dashboard's Total Capital Invested includes every repair too. Click a row here, or use the +REPAIR button on an Inventory row, to log or edit one.</div></div>"
  );
}
function renderHistory() {
  const e = Store.all("timeline")
      .slice()
      .sort((e, t) =>
        (t.date + t.createdAt).localeCompare(e.date + e.createdAt),
      ),
    t = {};
  e.forEach((e) => {
    (t[e.date] = t[e.date] || []).push(e);
  });
  const a = Object.keys(t).sort().reverse(),
    r = a.length
      ? a
          .map((e) => {
            const a = new Date(e + "T00:00:00"),
              r = t[e]
                .map((e) => {
                  return (
                    '<div class="tl-entry ' +
                    (("SOLD" === (t = e.type)
                      ? "t-sold"
                      : "PURCHASE" === t
                        ? "t-purchase"
                        : "LISTED" === t
                          ? "t-listed"
                          : "PROJECT_CREATED" === t || "PROJECT_STATUS" === t
                            ? "t-project"
                            : "RIG_STATUS" === t
                              ? "t-rig"
                              : t.includes("REPAIR")
                                ? "t-repair"
                                : "") +
                      '"><div class="tl-title">') +
                    escHtml(e.title) +
                    "</div>" +
                    (e.description
                      ? '<div class="tl-desc">' +
                        escHtml(e.description) +
                        "</div>"
                      : "") +
                    "</div>"
                  );
                  var t;
                })
                .join("");
            return (
              '<div class="tl-day"><div class="tl-day-head">' +
              a
                .toLocaleDateString("en-US", { month: "short", day: "2-digit" })
                .toUpperCase() +
              ' <span class="yr">' +
              a.getFullYear() +
              "</span></div>" +
              r +
              "</div>"
            );
          })
          .join("")
      : '<p class="hint">No history yet — actions across the shop will appear here automatically.</p>';
  return (
    pageHeader("History", e.length + " events logged", "") +
    '<div class="content"><div class="tl-wrap" style="max-width:860px;margin:0 auto">' +
    r +
    "</div></div>"
  );
}
((style2.textContent =
  ".field.half{flex:1 1 46%;min-width:180px}.field:not(.half){flex:1 1 100%}"),
  document.head.appendChild(style2));
const BUILD_VERDICT_THRESHOLDS = { worthRoi: 25, marginalRoi: 10 };
function buildVerdict(e, t) {
  return null == e || isNaN(e)
    ? { label: "INCOMPLETE", chip: "chip-muted" }
    : e <= 0
      ? { label: "NOT WORTH IT", chip: "chip-red" }
      : t >= BUILD_VERDICT_THRESHOLDS.worthRoi
        ? { label: "WORTH BUILDING", chip: "chip-green" }
        : t >= BUILD_VERDICT_THRESHOLDS.marginalRoi
          ? { label: "MARGINAL", chip: "chip-amber-outline" }
          : {
              label: "NOT WORTH IT",
              chip: "chip-red-outline",
            };
}
function planDerived(e) {
  const t = e.currency || "RSD",
    a = (e.items || []).reduce((e, a) => {
      if ("INVENTORY" === a.kind) {
        const r = Store.get("inventory", a.inventoryItemId);
        return e + (r ? inventoryAcquisitionCost(r, t) : 0);
      }
      return e + convert(a.cost || 0, a.currency || t, t);
    }, 0),
    r = Calc.profit(e.estimatedSalePrice || 0, a),
    n = Calc.roi(r, a);
  return {
    totalCost: a,
    profit: r,
    roi: n,
    margin: Calc.profitMargin(r, e.estimatedSalePrice || 0),
    verdict: buildVerdict(r, n),
  };
}
function newPlannerDraft(e) {
  return e
    ? JSON.parse(JSON.stringify(e))
    : {
        id: null,
        name: "",
        currency: displayCurrency(),
        estimatedSalePrice: 0,
        items: [],
        notes: "",
      };
}
function plannerItemIndex(e, t) {
  return e.items.findIndex((e) => e.id === t);
}
function plannerItemRow(e, t) {
  const a = plannerItemIndex(t, e.id),
    r =
      '<button type="button" class="btn btn-sm btn-ghost" data-planner-remove-item="' +
      e.id +
      '" aria-label="Remove line">✕</button>';
  if ("INVENTORY" === e.kind) {
    const a = Store.get("inventory", e.inventoryItemId),
      n = a ? convert(a.purchasePrice, a.currency, t.currency) : 0;
    return (
      '<tr><td><span class="kind-tag">STOCK</span> ' +
      escHtml(e.label) +
      "</td><td>" +
      categoryChip(e.category || "—") +
      '</td><td class="num">' +
      money(n, t.currency) +
      '</td><td class="row-actions">' +
      r +
      "</td></tr>"
    );
  }
  const n =
    "PLANNED" === e.kind
      ? '<select class="table-input" data-draft-field="items.' +
        a +
        '.category">' +
        CATEGORIES.map(
          (t) =>
            '<option value="' +
            t +
            '"' +
            (e.category === t ? " selected" : "") +
            ">" +
            t +
            "</option>",
        ).join("") +
        "</select>"
      : '<span class="hint" style="margin:0">—</span>';
  return (
    '<tr><td><span class="kind-tag">' +
    ("PLANNED" === e.kind ? "PLANNED" : "MISC") +
    '</span> <input class="table-input" type="text" value="' +
    escAttr(e.label) +
    '" data-draft-field="items.' +
    a +
    '.label"></td><td>' +
    n +
    '</td><td class="num"><input class="table-input" style="text-align:right" type="number" step="0.01" value="' +
    escAttr(e.cost) +
    '" data-draft-field="items.' +
    a +
    '.cost"></td><td class="row-actions">' +
    r +
    "</td></tr>"
  );
}
function renderPlannerList() {
  const e = Store.all("plans")
      .slice()
      .sort((e, t) =>
        (t.updatedAt || t.createdAt || "").localeCompare(
          e.updatedAt || e.createdAt || "",
        ),
      ),
    t = e.length
      ? e
          .map((e) => {
            const t = planDerived(e);
            return (
              '<tr class="clickable" data-open-plan="' +
              e.id +
              '"><td><b>' +
              escHtml(e.name) +
              '</b></td><td class="num">' +
              money(t.totalCost, e.currency) +
              '</td><td class="num">' +
              money(e.estimatedSalePrice, e.currency) +
              '</td><td class="num" style="color:' +
              (t.profit >= 0 ? "var(--green)" : "var(--red)") +
              '">' +
              money(t.profit, e.currency) +
              '</td><td class="num" style="color:' +
              (t.roi >= 0 ? "var(--green)" : "var(--red)") +
              '">' +
              pct(t.roi) +
              '</td><td><span class="chip ' +
              t.verdict.chip +
              '">' +
              t.verdict.label +
              "</span></td></tr>"
            );
          })
          .join("")
      : '<tr class="empty-row"><td colspan="6">No hypothetical builds yet — plan one before committing money to it.</td></tr>';
  return (
    pageHeader(
      "Build Planner",
      e.length + " saved plan" + (1 === e.length ? "" : "s"),
      '<button class="btn btn-primary" data-planner-new>+ NEW PLAN</button>',
    ) +
    '<div class="content"><div class="panel"><div class="table-scroll"><table><thead><tr><th>Plan</th><th class="num">Est. Cost</th><th class="num">Est. Sale</th><th class="num">Profit</th><th class="num">ROI</th><th>Verdict</th></tr></thead><tbody>' +
    t +
    '</tbody></table></div></div><div class="info-note"><b>HOW VERDICTS WORK</b> — WORTH BUILDING needs positive profit and ROI ≥ ' +
    BUILD_VERDICT_THRESHOLDS.worthRoi +
    "%. MARGINAL sits between " +
    BUILD_VERDICT_THRESHOLDS.marginalRoi +
    "–" +
    BUILD_VERDICT_THRESHOLDS.worthRoi +
    "% ROI. Zero or negative profit, or anything below " +
    BUILD_VERDICT_THRESHOLDS.marginalRoi +
    "% ROI, comes back NOT WORTH IT. Edit BUILD_VERDICT_THRESHOLDS in the code to retune.</div></div>"
  );
}
function renderPlannerEditor() {
  const e = state.plannerDraft,
    t = planDerived(e),
    a = !!e.id,
    r = Store.all("inventory").filter(
      (t) =>
        !t.assignedProjectId &&
        "SOLD" !== t.status &&
        !e.items.some((e) => e.inventoryItemId === t.id),
    ),
    n = state.plannerPickerOpen
      ? '<div class="inv-picker">' +
        (r.length
          ? r
              .map(
                (e) =>
                  '<div class="inv-picker-row"><span class="ip-name">' +
                  escHtml(e.category) +
                  " — " +
                  escHtml(e.manufacturer) +
                  " " +
                  escHtml(e.model) +
                  '</span><span class="ip-price">' +
                  money(e.purchasePrice, e.currency) +
                  '</span><button type="button" class="btn btn-sm" data-planner-add-inventory-item="' +
                  e.id +
                  '">+ ADD</button></div>',
              )
              .join("")
          : '<p class="hint" style="margin:0">No unassigned inventory left — everything is already on a project or sold.</p>') +
        "</div>"
      : "",
    s = e.items.length
      ? e.items.map((t) => plannerItemRow(t, e)).join("")
      : '<tr class="empty-row"><td colspan="4">No parts added yet — pull from inventory or add a planned/misc line.</td></tr>',
    l = [
      {
        label: "Total Build Cost",
        value: money(t.totalCost, e.currency),
      },
      {
        label: "Estimated Sale Price",
        valueHtml:
          '<input class="planner-kpi-input" type="number" step="0.01" value="' +
          escAttr(e.estimatedSalePrice) +
          '" data-draft-field="estimatedSalePrice">',
      },
      {
        label: "Expected Profit",
        value: money(t.profit, e.currency),
        tone: t.profit >= 0 ? "pos" : "neg",
      },
      { label: "ROI", value: pct(t.roi), tone: t.roi >= 0 ? "pos" : "neg" },
      {
        label: "Profit Margin",
        value: pct(t.margin),
        tone: t.margin >= 0 ? "pos" : "neg",
      },
      {
        label: "Verdict",
        valueHtml:
          '<span class="chip ' +
          t.verdict.chip +
          '" style="font-size:13px;padding:6px 12px">' +
          t.verdict.label +
          "</span>",
      },
    ]
      .map(
        (e) =>
          '<div class="kpi"><div class="kpi-label">' +
          e.label +
          '</div><div class="kpi-value' +
          (e.tone ? " " + e.tone : "") +
          '">' +
          (e.valueHtml || e.value) +
          "</div></div>",
      )
      .join("");
  return (
    pageHeader(
      a ? "Edit Plan" : "New Plan",
      "Hypothetical build — nothing here touches real inventory until you convert it",
      '<button type="button" class="btn" data-planner-back>← BACK</button>' +
        (a
          ? '<button type="button" class="btn btn-danger" data-confirm-delete="plan:' +
            e.id +
            '">DELETE</button>'
          : "") +
        (a
          ? '<button type="button" class="btn" data-planner-convert>CONVERT TO PROJECT</button>'
          : "") +
        '<button type="button" class="btn btn-primary" data-planner-save>SAVE PLAN</button>',
    ) +
    '<div class="content"><div class="kpi-grid" style="grid-template-columns:repeat(3,1fr)">' +
    l +
    '</div><div class="panel"><div class="panel-body"><div class="field-row"><label class="field"><span class="req">Plan Name</span><input type="text" value="' +
    escAttr(e.name) +
    '" data-draft-field="name"></label><label class="field"><span>Currency</span><select data-draft-field="currency">' +
    CURRENCIES.map(
      (t) =>
        '<option value="' +
        t +
        '"' +
        (e.currency === t ? " selected" : "") +
        ">" +
        t +
        "</option>",
    ).join("") +
    '</select></label></div><label class="field"><span>Notes</span><textarea data-draft-field="notes">' +
    escHtml(e.notes || "") +
    '</textarea></label></div></div><div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Parts &amp; Costs</h2></div><div class="panel-body"><div class="item-add-row"><button type="button" class="btn btn-sm" data-planner-toggle-picker>' +
    (state.plannerPickerOpen ? "✕ CLOSE PICKER" : "+ FROM INVENTORY") +
    '</button><button type="button" class="btn btn-sm" data-planner-add-planned>+ PLANNED PART</button><button type="button" class="btn btn-sm" data-planner-add-manual>+ MISC COST</button></div>' +
    n +
    '<div class="table-scroll"><table><thead><tr><th>Item</th><th>Category</th><th class="num">Cost</th><th></th></tr></thead><tbody>' +
    s +
    "</tbody></table></div></div></div></div>"
  );
}
function renderPlanner() {
  return state.plannerDraft ? renderPlannerEditor() : renderPlannerList();
}
function renderRigBuild() {
  return state.rigDraft
    ? renderRigEditor()
    : state.rigFamilyView
      ? renderRigFamilyView(state.rigFamilyView)
      : renderRigFamilyList();
}
function renderRigNotice() {
  const e = state.rigNotice;
  return e
    ? '<div class="pn-rig-notice" style="padding:10px 14px;border-radius:var(--radius);margin-bottom:16px;font-family:var(--mono);font-size:11.5px;background:' +
        ("ok" === e.tone ? "var(--green-wash)" : "var(--red-wash)") +
        ";border:1px solid " +
        ("ok" === e.tone ? "var(--green-dim)" : "var(--red-dim)") +
        ";color:" +
        ("ok" === e.tone ? "var(--green)" : "var(--red)") +
        '">' +
        escHtml(e.text) +
        "</div>"
    : "";
}
function rigVariantRankings(variants) {
  const available = variants.filter((e) => "SOLD" !== e.status),
    pool = available.length ? available : variants,
    active =
      pool.find((e) => "LISTED" === e.status) ||
      pool.find((e) => "READY" === e.status) ||
      pool.find((e) => "TESTING" === e.status) ||
      pool.find((e) => "ASSEMBLED" === e.status) ||
      pool.find((e) => "BUILDING" === e.status) ||
      pool.find((e) => "TEST_BUILD" === e.status) ||
      pool[0] ||
      null;
  const withCost = pool.filter((e) => rigDerived(e).totalCost > 0),
    withPerf = pool.filter((e) => rigDerived(e).hardware.complete),
    withMargin = pool.filter((e) => Number(e.expectedSalePrice) > 0);
  const cheapest =
      withCost
        .slice()
        .sort((e, t) => rigDerived(e).totalCost - rigDerived(t).totalCost)[0] ||
      null,
    fastest =
      withPerf
        .slice()
        .sort(
          (e, t) =>
            rigDerived(t).hardware.performance -
            rigDerived(e).hardware.performance,
        )[0] || null,
    bestMargin =
      withMargin
        .slice()
        .sort((e, t) => rigDerived(t).margin - rigDerived(e).margin)[0] || null;
  return {
    activeId: active && active.id,
    cheapestId: cheapest && cheapest.id,
    fastestId: fastest && fastest.id,
    bestMarginId: bestMargin && bestMargin.id,
  };
}
function rigRankBadges(rig, ranks) {
  const out = [];
  (rig.id === ranks.activeId &&
    out.push('<span class="pn-rank-chip is-active">ACTIVE</span>'),
    rig.id === ranks.cheapestId &&
      out.push('<span class="pn-rank-chip is-cheapest">CHEAPEST</span>'),
    rig.id === ranks.fastestId &&
      out.push('<span class="pn-rank-chip is-fastest">BEST PERFORMANCE</span>'),
    rig.id === ranks.bestMarginId &&
      out.push('<span class="pn-rank-chip is-margin">BEST MARGIN</span>'));
  return out.length
    ? '<div class="pn-variant-badges">' + out.join("") + "</div>"
    : "";
}
function familyStanding(rig) {
  const fam = Store.all("rigs").filter(
    (e) => e.family === rig.family && e.id !== rig.id,
  );
  if (!rig.id || !fam.length) return "";
  const ranks = rigVariantRankings(fam.concat(rig));
  return rig.id === ranks.bestMarginId
    ? "BEST MARGIN IN FAMILY"
    : rig.id === ranks.fastestId
      ? "BEST PERFORMANCE IN FAMILY"
      : rig.id === ranks.cheapestId
        ? "CHEAPEST IN FAMILY"
        : rig.id === ranks.activeId
          ? "ACTIVE VARIANT"
          : "";
}
function rigFamilyRecommendation(variants) {
  const pool = variants.filter(
      (e) => "SOLD" !== e.status && "DISASSEMBLED" !== e.status,
    ),
    ready = pool.filter(
      (e) =>
        "pass" === rigOperatorRead(e, rigDerived(e), buildCheckModel(e)).tone,
    );
  if (!ready.length) return null;
  const selling = ready.filter((e) => "ASSEMBLED" === e.status),
    from = selling.length ? selling : ready;
  return (
    from
      .slice()
      .sort(
        (e, t) =>
          rigDerived(t).margin - rigDerived(e).margin ||
          rigDerived(t).profit - rigDerived(e).profit,
      )[0] || null
  );
}
function rigReadChip(rig) {
  const m = {
      "SALE CLOSED": ["SOLD", "closed"],
      "HOLD BUILD": ["HOLD", "hold"],
      "REVIEW BEFORE ASSEMBLY": ["REVIEW", "review"],
      "NEEDS CORE PARTS": ["INCOMPLETE", "verify"],
      "VERIFY BEFORE ASSEMBLY": ["VERIFY", "verify"],
      "SET SALE TARGET": ["SET TARGET", "verify"],
      "WEAK DEAL": ["WEAK DEAL", "hold"],
      "THIN MARGIN": ["THIN MARGIN", "review"],
      "SELLING CANDIDATE": ["READY", "ready"],
      "READY TO ASSEMBLE": ["READY", "ready"],
      "ASSEMBLY CANDIDATE": ["READY", "ready"],
    },
    c = m[
      rigOperatorRead(rig, rigDerived(rig), buildCheckModel(rig)).title
    ] || ["CHECK", "verify"];
  return '<span class="pn-var-read is-' + c[1] + '">' + c[0] + "</span>";
}
function renderRigFamilyList() {
  const e = rigFamilies(),
    t = renderRigNotice(),
    a = e.length
      ? e
          .map((e) => {
            const ranks = rigVariantRankings(e.variants),
              rec = rigFamilyRecommendation(e.variants),
              active =
                e.variants.find((e) => e.id === ranks.activeId) ||
                e.variants[0],
              best =
                e.variants.find((e) => e.id === ranks.bestMarginId) ||
                e.variants
                  .slice()
                  .sort(
                    (e, t) => rigDerived(t).profit - rigDerived(e).profit,
                  )[0],
              d = rigDerived(best),
              assembled = e.variants.filter(
                (e) => "ASSEMBLED" === e.status,
              ).length;
            return (
              '<tr class="clickable" data-open-rig-family="' +
              escAttr(e.family) +
              '"><td><b>' +
              escHtml(e.family) +
              '</b></td><td class="num">' +
              e.variants.length +
              '</td><td class="num">' +
              assembled +
              '</td><td class="mono">' +
              escHtml(active.variantName) +
              rigRankBadges(active, ranks) +
              (rec
                ? '<div class="pn-family-rec-mini">REC <b>' +
                  escHtml(rec.variantName) +
                  "</b></div>"
                : "") +
              '</td><td class="num" style="color:' +
              (d.profit >= 0 ? "var(--green)" : "var(--red)") +
              '">' +
              rigMoneyTip(d.profit) +
              "</td></tr>"
            );
          })
          .join("")
      : '<tr class="empty-row"><td colspan="5">No rigs yet — start one to sandbox a build before touching real inventory.</td></tr>';
  return (
    pageHeader(
      "Rig Build",
      "Hardware sandbox — assemble, swap and test configurations before committing inventory",
      '<button type="button" class="btn btn-primary" data-new-rig>+ NEW RIG</button>',
    ) +
    '<div class="content">' +
    t +
    '<div class="panel"><div class="table-scroll"><table><thead><tr><th>Rig</th><th class="num">Variants</th><th class="num">Assembled</th><th>Active Variant</th><th class="num">Best Profit</th></tr></thead><tbody>' +
    a +
    '</tbody></table></div></div><div class="info-note"><b>HOW RIG BUILD WORKS</b> — every rig starts as a pure simulation: swap parts freely, nothing in real inventory changes. Only ASSEMBLE commits a configuration, flipping its inventory parts to IN RIG and blocking them from being assembled into another rig at the same time. DISASSEMBLE releases the parts back to storage and keeps the configuration in history. Save multiple variants of the same rig (different GPUs, cases, etc.) and compare them side by side before deciding what to physically build.</div></div>'
  );
}
function rigCompareCellStyle(rig) {
  return (
    ("ASSEMBLED" === rig.status ? "border-left:3px solid var(--amber);" : "") +
    ("SOLD" === rig.status ? "opacity:.55;" : "")
  );
}
function renderRigCompare(e) {
  const rec = rigFamilyRecommendation(e),
    col = (rig) =>
      'class="pn-variant-col' +
      (rec && rec.id === rig.id ? " is-recommended" : "") +
      '"';
  const t = RIG_SLOTS.map((t) => {
    const a = e.map((e) => {
      const a = rigSlotResolved(e.slots[t], e.currency);
      return a
        ? escHtml(a.label)
        : '<span class="rig-empty-slot">' +
            escHtml(rigEmptySlotLabel(t)) +
            "</span>";
    });
    const r = new Set(a).size > 1;
    return (
      '<tr><td class="mono">' +
      RIG_SLOT_LABELS[t] +
      "</td>" +
      a
        .map(
          (t, a) =>
            "<td " +
            col(e[a]) +
            ' style="' +
            (r ? "color:var(--amber);" : "") +
            rigCompareCellStyle(e[a]) +
            '">' +
            t +
            "</td>",
        )
        .join("") +
      "</tr>"
    );
  }).join("");
  const a = (t, a) => {
    const r = e.map((t) => a(rigDerived(t), t)),
      n = new Set(r).size > 1;
    return (
      '<tr><td class="mono">' +
      t +
      "</td>" +
      r
        .map(
          (t, r) =>
            "<td " +
            col(e[r]) +
            ' style="' +
            (n ? "color:var(--amber);" : "") +
            rigCompareCellStyle(e[r]) +
            '">' +
            t +
            "</td>",
        )
        .join("") +
      "</tr>"
    );
  };
  const r =
    "<tr><th>Slot</th>" +
    e
      .map(
        (e) =>
          "<th " +
          col(e) +
          ' style="' +
          rigCompareCellStyle(e) +
          '">' +
          escHtml(e.variantName) +
          (rec && rec.id === e.id ? '<span class="pn-rec-dot">★</span>' : "") +
          "</th>",
      )
      .join("") +
    "</tr>";
  const n = Math.max(1, ...e.map((e) => Math.abs(rigDerived(e).profit)));
  const s =
    '<tr><td class="mono">Profit Bar</td>' +
    e
      .map((t) => {
        const a = rigDerived(t),
          r = Math.min(50, (Math.abs(a.profit) / n) * 50),
          s = a.profit >= 0;
        const l =
          (s ? "left:50%;" : "right:50%;") +
          "width:" +
          r.toFixed(2) +
          "%;background:" +
          (s ? "var(--green)" : "var(--red)");
        return (
          "<td " +
          col(t) +
          ' style="' +
          rigCompareCellStyle(t) +
          '"><div class="hbar-track" style="width:100%"><div class="hbar-zero"></div><div class="hbar-fill" style="' +
          l +
          '"></div></div></td>'
        );
      })
      .join("") +
    "</tr>";
  return (
    '<div class="table-scroll"><table><thead>' +
    r +
    "</thead><tbody>" +
    t +
    a("PROFITNODE Performance", (e) =>
      e.hardware.complete
        ? '<span class="pn-performance-text">' +
          e.hardware.performance +
          " / 100</span>"
        : "—",
    ) +
    a("PROFITNODE Gear Tier", (e) =>
      e.hardware.complete
        ? '<span class="pn-tier-text ' +
          pnTierClass(e.hardware.tier) +
          '">' +
          e.hardware.tier +
          "</span>"
        : "—",
    ) +
    a("Total Cost", (e, t) => rigMoneyTip(e.totalCost)) +
    a("Est. Market Value", (e, t) =>
      money(t.estimatedMarketValue, t.currency),
    ) +
    a("Expected Sale Price", (e, t) => money(t.expectedSalePrice, t.currency)) +
    a("Expected Profit", (e, t) => rigMoneyTip(e.profit)) +
    s +
    a("ROI", (e) => pct(e.roi)) +
    a("Margin", (e) => pct(e.margin)) +
    "</tbody></table></div>"
  );
}
function renderRigFamilyView(e) {
  const t = Store.all("rigs")
      .filter((t) => t.family === e && t.status !== "SOLD")
      .sort((e, t) =>
        (t.updatedAt || t.createdAt || "").localeCompare(
          e.updatedAt || e.createdAt || "",
        ),
      ),
    a = state.rigCompareIds || [],
    ranks = rigVariantRankings(t),
    rec = rigFamilyRecommendation(t);
  const r = t.length
    ? t
        .map((e) => {
          const t = rigDerived(e),
            r = RIG_SLOTS.filter((t) => e.slots[t]).length,
            assembled = "ASSEMBLED" === e.status,
            sold = "SOLD" === e.status,
            selected = a.includes(e.id),
            active = e.id === ranks.activeId;
          return (
            '<tr class="pn-variant-row' +
            (active ? " is-active" : "") +
            (selected ? " is-selected" : "") +
            (rec && rec.id === e.id ? " is-recommended" : "") +
            '" data-variant-id="' +
            e.id +
            '"' +
            (sold ? ' style="opacity:.55"' : "") +
            "><td" +
            (assembled
              ? ' style="border-left:3px solid var(--sem-active)"'
              : "") +
            '><input type="checkbox" data-rig-compare="' +
            e.id +
            '" ' +
            (selected ? "checked" : "") +
            '></td><td class="clickable" data-open-rig="' +
            e.id +
            '"><b>' +
            escHtml(e.variantName) +
            "</b>" +
            rigRankBadges(e, ranks) +
            '</td><td><span class="chip ' +
            RIG_STATUS_META[e.status].chip +
            '">' +
            STATUS_LABEL(e.status) +
            "</span>" +
            rigReadChip(e) +
            '</td><td class="num">' +
            r +
            " / " +
            RIG_SLOTS.length +
            '</td><td class="num">' +
            rigMoneyTip(t.totalCost) +
            '</td><td class="num" style="color:' +
            (t.profit >= 0 ? "var(--green)" : "var(--red)") +
            '">' +
            rigMoneyTip(t.profit) +
            '</td><td class="num">' +
            pct(t.roi) +
            "</td>" +
            (typeof rigRatingCells === "function"
              ? rigRatingCells(e)
              : '<td class="num">—</td><td>—</td>') +
            '<td class="row-actions"><button type="button" class="btn btn-sm" data-open-rig="' +
            e.id +
            '">OPEN</button><button type="button" class="btn btn-sm btn-ghost" data-duplicate-rig="' +
            e.id +
            '">DUPLICATE</button></td></tr>'
          );
        })
        .join("")
    : '<tr class="empty-row"><td colspan="10">No variants yet.</td></tr>';
  const n = t.filter((e) => a.includes(e.id)),
    s =
      n.length >= 2
        ? renderRigCompare(n)
        : '<p class="hint" style="margin:0">Tick two or more variants above to compare them side by side.</p>';
  const recHtml = !t.length
    ? ""
    : rec
      ? '<div class="pn-family-rec is-ready"><span class="pn-family-rec-label">RECOMMENDED BUILD</span><b>' +
        escHtml(rec.variantName) +
        '</b><span class="mono">' +
        rigMoneyTip(rigDerived(rec).profit) +
        " profit · " +
        pct(rigDerived(rec).roi) +
        " ROI · " +
        pct(rigDerived(rec).margin) +
        " margin</span><span class='pn-rec-chip'>" +
        ("ASSEMBLED" === rec.status
          ? "SELLING CANDIDATE"
          : "ASSEMBLY CANDIDATE") +
        "</span></div>"
      : '<div class="pn-family-rec is-none"><span class="pn-family-rec-label">NO CLEAR ASSEMBLY CANDIDATE</span><span>' +
        t.length +
        " build" +
        (1 === t.length ? "" : "s") +
        " need resolution — clear FAIL/WARNING blockers or set a profitable sale target to unlock a recommendation.</span></div>";
  return (
    pageHeader(
      e,
      t.length + " variant" + (1 === t.length ? "" : "s"),
      '<button type="button" class="btn" data-rig-back>← ALL RIGS</button><button type="button" class="btn btn-primary" data-new-rig-variant="' +
        escAttr(e) +
        '">+ NEW VARIANT</button>',
    ) +
    '<div class="content">' +
    renderRigNotice() +
    recHtml +
    '<div class="panel"><div class="table-scroll"><table><thead><tr><th></th><th>Variant</th><th>Status</th><th class="num">Slots Filled</th><th class="num">Total Cost</th><th class="num">Expected Profit</th><th class="num">ROI</th><th class="num">Score</th><th>Quality</th><th></th></tr></thead><tbody>' +
    r +
    '</tbody></table></div></div><div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Compare Variants</h2></div><div class="panel-body">' +
    s +
    "</div></div></div>"
  );
}
function rigSlotOptionsForCategory(e) {
  return Store.all("inventory")
    .filter((t) => t.category === e && "SOLD" !== t.status && !globalThis.PN_BUNDLE?.reserved(t.id))
    .slice()
    .sort((e, t) =>
      (e.manufacturer + e.model).localeCompare(t.manufacturer + t.model),
    );
}
function renderRamConfig(e) {
  const t = Object.assign(
      {
        technology: "DDR4",
        moduleCount: 2,
        perModuleCapacity: 8,
        totalCapacity: 16,
        speed: 3200,
        casLatency: 16,
        rgb: !1,
        xmp: null,
        expo: null,
        notes: "",
        voltage: "1.2V",
        partNumber: "",
        matchedKit: null,
      },
      e.ram || {},
    ),
    a = (n, label, values) =>
      "<label><span>" +
      label +
      '</span><select data-rig-ram-field="' +
      n +
      '">' +
      values
        .map(
          (e) =>
            '<option value="' +
            e +
            '"' +
            (Number(t[n]) === e ? " selected" : "") +
            ">" +
            e +
            "</option>",
        )
        .join("") +
      "</select></label>",
    r = (n, label, placeholder, wide) =>
      "<label" +
      (wide ? ' class="ram-config-wide"' : "") +
      "><span>" +
      label +
      '</span><input type="text" data-rig-ram-field="' +
      n +
      '" value="' +
      escAttr(t[n] || "") +
      '" placeholder="' +
      placeholder +
      '"></label>';
  return (
    '<div class="ram-config-grid">' +
    a("moduleCount", "Modules", [1, 2, 4]) +
    a("perModuleCapacity", "Each GB", [4, 8, 16, 32]) +
    a(
      "speed",
      "MT/s",
      [
        2133, 2400, 2666, 2800, 2933, 3000, 3200, 3333, 3466, 3600, 3733, 3800,
        3866, 4000, 4133, 4266, 4400, 4600, 4800, 5000, 5200, 5600, 6000, 6400,
        7200,
      ],
    ) +
    '<label><span>CAS Latency</span><input type="number" min="10" max="40" step="1" data-rig-ram-field="casLatency" value="' +
    escAttr(t.casLatency || "") +
    '" placeholder="e.g. 16"></label><label><span>Voltage</span><select data-rig-ram-field="voltage"><option value="">— select —</option><option value="1.2V"' +
    (t.voltage === "1.2V" ? " selected" : "") +
    '>1.2V</option><option value="1.25V"' +
    (t.voltage === "1.25V" ? " selected" : "") +
    '>1.25V</option><option value="1.35V"' +
    (t.voltage === "1.35V" ? " selected" : "") +
    '>1.35V</option><option value="1.5V"' +
    (t.voltage === "1.5V" ? " selected" : "") +
    '>1.5V</option><option value="1.8V"' +
    (t.voltage === "1.8V" ? " selected" : "") +
    '>1.8V</option></select></label><label><span>Part Number</span><input type="text" data-rig-ram-field="partNumber" value="' +
    escAttr(t.partNumber || "") +
    '" placeholder="e.g. KF426C16BBK2/16"></label><label><span>Matched Kit</span><select data-rig-ram-field="matchedKit"><option value="">Unknown</option><option value="true"' +
    (t.matchedKit === true ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (t.matchedKit === false ? " selected" : "") +
    '>No</option></select></label><label><span>RGB</span><select data-rig-ram-field="rgb"><option value="false"' +
    (t.rgb ? "" : " selected") +
    '>No</option><option value="true"' +
    (t.rgb ? " selected" : "") +
    '>Yes</option></select></label><label><span>XMP</span><select data-rig-ram-field="xmp"><option value="unknown"' +
    (null == t.xmp ? " selected" : "") +
    '>Unknown</option><option value="true"' +
    (!0 === t.xmp ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (!1 === t.xmp ? " selected" : "") +
    '>No</option></select></label><label><span>EXPO</span><select data-rig-ram-field="expo"><option value="unknown"' +
    (null == t.expo ? " selected" : "") +
    '>Unknown</option><option value="true"' +
    (!0 === t.expo ? " selected" : "") +
    '>Yes</option><option value="false"' +
    (!1 === t.expo ? " selected" : "") +
    ">No</option></select></label>" +
    r("notes", "RAM Notes", "e.g. mixed modules", !0) +
    "</div>"
  );
}
function renderRigSlotRow(e, t) {
  const a = t.slots[e],
    r = RIG_SLOT_CATEGORY[e],
    n = a ? a.kind : "EMPTY",
    s = rigSlotOptionsForCategory(r);
  const c = ["CPU", "GPU", "MOBO", "RAM"].includes(e) || isStorageSlot(e),
    d = "CATALOG" === n ? "PLANNED" : n,
    l =
      '<select data-rig-slot-mode="' +
      e +
      '"><option value="EMPTY"' +
      ("EMPTY" === d ? " selected" : "") +
      '>Empty</option><option value="INVENTORY"' +
      ("INVENTORY" === d ? " selected" : "") +
      '>From Inventory</option><option value="PLANNED"' +
      ("PLANNED" === d ? " selected" : "") +
      ">Planned Part</option></select>";
  let o;
  if ("INVENTORY" === n) {
    if ("RAM" === e) {
      const ids = rigRamChoices(a),
        count = Math.max(
          1,
          Math.min(4, Number(a && a.ramModuleCount) || ids.length || 1),
        ),
        opts = (selected, idx) =>
          '<select data-rig-ram-item="' +
          idx +
          '"><option value="">— select RAM stick ' +
          (idx + 1) +
          " —</option>" +
          s
            .map((item) => {
              const inUse = item.assignedRigId && item.assignedRigId !== t.id,
                busy =
                  item.status &&
                  ["IN_BUILD", "IN_RIG", "LISTED"].includes(item.status),
                dup = ids.includes(item.id) && item.id !== selected;
              return (
                '<option value="' +
                item.id +
                '"' +
                (selected === item.id ? " selected" : "") +
                (dup ? " disabled" : "") +
                ">" +
                escHtml(item.manufacturer + " " + item.model) +
                " (" +
                money(item.purchasePrice, item.currency) +
                ")" +
                (inUse
                  ? " — IN USE"
                  : busy
                    ? " — " + STATUS_LABEL(item.status)
                    : "") +
                "</option>"
              );
            })
            .join("") +
          "</select>";
      o =
        '<div class="rig-ram-vault-picker"><label class="field" style="margin:0 0 8px"><span>RAM MODULES</span><select data-rig-ram-count>' +
        [1, 2, 3, 4]
          .map(
            (x) =>
              '<option value="' +
              x +
              '"' +
              (x === count ? " selected" : "") +
              ">" +
              x +
              " MODULE" +
              (x === 1 ? "" : "S") +
              "</option>",
          )
          .join("") +
        "</select></label>" +
        Array.from({ length: count }, (_, i) => opts(ids[i] || "", i)).join(
          "",
        ) +
        "</div>";
    } else
      o =
        '<select data-rig-slot-item="' +
        e +
        '"><option value="">— select ' +
        r.toLowerCase() +
        " —</option>" +
        s
          .map((r) => {
            const n = r.assignedRigId && r.assignedRigId !== t.id,
              s =
                r.status && ["IN_BUILD", "IN_RIG", "LISTED"].includes(r.status);
            return (
              '<option value="' +
              r.id +
              '"' +
              (a && a.inventoryItemId === r.id ? " selected" : "") +
              ">" +
              escHtml(r.manufacturer + " " + r.model) +
              " (" +
              money(r.purchasePrice, r.currency) +
              ")" +
              (n ? " — IN USE" : s ? " — " + STATUS_LABEL(r.status) : "") +
              "</option>"
            );
          })
          .join("") +
        "</select>";
  } else if (c && ("CATALOG" === n || "PLANNED" === n)) {
    const u = catalogFind(e, a && a.label),
      d = u ? [] : catalogSearch(e, a && a.label);
    o =
      '<div class="rig-catalog-fields"><input type="text" placeholder="Type 2+ characters to search ' +
      RIG_SLOT_LABELS[e] +
      '…" data-rig-catalog-item="' +
      e +
      '" value="' +
      escAttr(a ? a.label : "") +
      '" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="' +
      (d.length ? "true" : "false") +
      '">' +
      (d.length
        ? '<div class="rig-catalog-results" role="listbox">' +
          d
            .map((t) => {
              const a = t.brand + " " + t.model;
              if ("RAM" === e)
                return (
                  '<button type="button" class="rig-catalog-option" role="option" data-rig-catalog-choice="RAM" data-rig-catalog-value="' +
                  escAttr(a) +
                  '"><span class="rig-option-name">' +
                  escHtml(a) +
                  '</span><span class="pn-result-badges"><span class="pn-result-rating">' +
                  (t.technology || "DDR4") +
                  " FAMILY</span></span></button>"
                );
              const r = pnTier(catalogTier(e, t));
              return (
                '<button type="button" class="rig-catalog-option ' +
                pnTierClass(r) +
                '" role="option" data-rig-catalog-choice="' +
                e +
                '" data-rig-catalog-value="' +
                escAttr(a) +
                '"><span class="rig-option-name">' +
                escHtml(a) +
                '</span><span class="pn-result-badges"><span class="pn-result-rating">Performance <b>' +
                pnNumOrDash(t.overall) +
                '</b></span><span class="pn-result-tier ' +
                pnTierClass(r) +
                '">' +
                pnTierLabel(r) +
                "</span></span></button>"
              );
            })
            .join("") +
          "</div>"
        : "") +
      "</div>" +
      ("RAM" === e
        ? renderRamConfig(a) +
          (u && ramRating(a.ram).overall
            ? renderCatalogMeta(e, u, a)
            : '<div class="rig-catalog-meta rig-catalog-help">Configure modules and speed to calculate the live PROFITNODE rating.</div>')
        : u
          ? renderCatalogMeta(e, u, a)
          : '<div class="rig-catalog-meta rig-catalog-help">' +
            ("loading" === HardwareCatalog.status
              ? "Loading PROFITNODE Hardware Foundation v1…"
              : a && a.label && pnNorm(a.label).length >= 2
                ? d.length + " matching parts — choose one above"
                : "Type at least 2 characters to search") +
            "</div>");
  } else if ("PLANNED" === n)
    o =
      '<input type="text" placeholder="Part name" data-rig-slot-field="' +
      e +
      '.label" value="' +
      escAttr(a ? a.label : "") +
      '">';
  else {
    const quick = soleUnassignedMatch(r);
    o =
      '<div class="rig-empty-slot">' +
      escHtml(rigEmptySlotLabel(e)) +
      "</div>" +
      (quick
        ? '<button type="button" class="btn btn-sm" style="margin-top:6px" data-rig-slot-quickfill="' +
          e +
          ":" +
          quick.id +
          '">+ USE ' +
          escHtml(quick.manufacturer + " " + quick.model) +
          "</button>"
        : "");
  }
  const i = rigSlotResolved(a, t.currency, e),
    rating = rigComponentRatingHtml(e, i),
    priceInput = (field, label) =>
      a
        ? '<input class="rig-price-input" type="number" step="0.01" min="0" aria-label="' +
          label +
          " for " +
          RIG_SLOT_LABELS[e] +
          '" ' +
          ("INVENTORY" === n
            ? 'readonly title="Managed from Inventory"'
            : 'data-rig-slot-field="' + e + "." + field + '"') +
          ' value="' +
          escAttr(i ? i[field] : a[field] || 0) +
          '">'
        : "—";
  const copyBtn = t.id
    ? '<button type="button" class="btn btn-sm btn-ghost" data-rig-copy-slot-to-family="' +
      e +
      '" title="Copy this slot to every other variant in this family">→ FAMILY</button>'
    : "";
  return (
    '<div class="rig-slot-row' +
    rigSlotTierClass(i) +
    '"><div class="rig-slot-label pn-cat-label ' +
    categoryColorClass(r) +
    '">' +
    RIG_SLOT_LABELS[e] +
    '</div><div class="rig-slot-control">' +
    l +
    '<div class="rig-slot-detail">' +
    o +
    rating +
    '</div></div><div class="rig-slot-price" data-label="PAID PRICE">' +
    priceInput("cost", "Paid price") +
    '</div><div class="rig-slot-price is-secondary" data-label="ORIGINAL PRICE">' +
    priceInput("originalPrice", "Original price") +
    '</div><div class="rig-slot-actions">' +
    copyBtn +
    "</div></div>"
  );
}
function rigOperatorRead(rig, derived, check) {
  if ("SOLD" === rig.status)
    return {
      tone: "pass",
      title: "SALE CLOSED",
      detail:
        "This build is sold; its realized result is preserved in the ledger.",
    };
  if ("FAIL" === check.verdict)
    return {
      tone: "fail",
      title: "HOLD BUILD",
      detail:
        "Confirmed incompatibility or an unsafe condition must be resolved before assembly.",
    };
  if ("WARNING" === check.verdict)
    return {
      tone: "warning",
      title: "REVIEW BEFORE ASSEMBLY",
      detail:
        "The build has a known concern; open Build Check for the evidence.",
    };
  if (!derived.hardware.complete)
    return {
      tone: "unverified",
      title: "NEEDS CORE PARTS",
      detail:
        "Choose catalog-matched CPU, GPU and motherboard before judging the build.",
    };
  if ("UNVERIFIED" === check.verdict)
    return {
      tone: "unverified",
      title: "VERIFY BEFORE ASSEMBLY",
      detail:
        "No failure is proven, but no compatibility has been positively verified either.",
    };
  if (!(Number(derived.bundle?.revenue ?? rig.expectedSalePrice) > 0))
    return {
      tone: "unverified",
      title: "SET SALE TARGET",
      detail:
        "The build is compatible; add an expected sale price to judge the commercial result.",
    };
  if (derived.profit <= 0)
    return {
      tone: "fail",
      title: "WEAK DEAL",
      detail: "The current sale target does not recover the total build cost.",
    };
  if (derived.margin < 15)
    return {
      tone: "warning",
      title: "THIN MARGIN",
      detail:
        "The build is profitable, but the current sale target leaves less than 15% margin.",
    };
  const note =
      check.counts && check.counts.UNVERIFIED > 0
        ? " — " +
          check.counts.UNVERIFIED +
          " specification" +
          (1 === check.counts.UNVERIFIED ? "" : "s") +
          " remain unverified"
        : "",
    body = "The verified build clears cost" + note + ".";
  if ("ASSEMBLED" === rig.status)
    return {
      tone: "pass",
      title: "SELLING CANDIDATE",
      detail:
        "The rig is assembled, compatible and currently clears the target margin.",
    };
  return { tone: "pass", title: "READY TO ASSEMBLE", detail: body };
}
function rigCopyText(t) {
  try {
    const n = navigator.clipboard;
    if (n && n.writeText) return void n.writeText(t);
    throw null;
  } catch (x) {
    try {
      const a = document.createElement("textarea");
      a.value = t;
      a.style.position = "fixed";
      a.style.opacity = "0";
      (document.body || document.documentElement).appendChild(a);
      a.select();
      document.execCommand && document.execCommand("copy");
      a.remove();
    } catch (y) {}
  }
}
function rigExportBuildText(rig, mode) {
  mode = mode === "ai" ? "ai" : "plain";
  if (!rig) return "";
  const cur = rig.currency || "RSD",
    derived = rigDerived(rig),
    model = buildCheckModel(rig),
    res = (k) => rigSlotResolved(rig.slots[k], cur, k),
    raw = (k) => String((rig.slots[k] && rig.slots[k].label) || "").trim(),
    lab = (k) => {
      const s = res(k);
      return s ? (raw(k) || s.label || "").trim() : "";
    },
    present = (k) => {
      const s = res(k);
      if (!s) return !1;
      if (raw(k)) return !0;
      return !!(
        rig.slots[k] &&
        "INVENTORY" === rig.slots[k].kind &&
        s.label &&
        "(deleted inventory item)" !== s.label
      );
    },
    core = ["CPU", "GPU", "MOBO", "RAM", "PSU", "CASE", "COOLER", "STORAGE"],
    missing = core.filter((k) => !present(k)),
    read = rigOperatorRead(rig, derived, model);
  let pmp = null,
    est = null;
  try {
    pmp = typeof psuMatchProfile !== "undefined" ? psuMatchProfile(rig) : null;
  } catch (x) {}
  try {
    est =
      typeof psuHwDrawEstimate !== "undefined" ? psuHwDrawEstimate(rig) : null;
  } catch (x) {}
  const sec = (t) => "\n" + t + ":",
    line = (k, v) =>
      null == v || "" === String(v).trim()
        ? ""
        : "  " + k + ": " + String(v).trim(),
    sub = (v) => "  " + String(v),
    cTxt = (v) =>
      String(null == v ? "" : v)
        .replace(/\s+/g, " ")
        .trim(),
    trimT = (v, m) => {
      const t = cTxt(v);
      return t.length > m ? t.slice(0, m - 1) + "…" : t;
    },
    aiDet = [],
    known = [],
    dupT = (v) => (mode === "ai" ? known.some((d) => d === cTxt(v)) : !1),
    moboChip = (b) => {
      const m = String((b && b.label) || "").match(/([A-Z])\d{3}/i);
      return m ? m[0].toUpperCase() : null;
    },
    L = [];
  mode === "ai" &&
    model.findings &&
    model.findings.forEach((f) => {
      bcStatus(f.status) !== "PASS" && f.detail && known.push(cTxt(f.detail));
    });
  (L.push("PROFITNODE RIG BUILD EXPORT"),
    L.push(
      "BUILD NAME: " +
        ((rig.family || "UNTITLED RIG").trim() +
          " · " +
          (rig.variantName || "MAIN")),
    ),
    L.push(
      "BUILD TIER: " +
        (derived.hardware.complete ? String(derived.hardware.tier) : "—"),
    ),
    L.push("BUILD STATUS: " + STATUS_LABEL(rig.status || "PLANNED")),
    L.push(
      "HARDWARE: " + (derived.hardware.complete ? "COMPLETE" : "INCOMPLETE"),
    ),
    L.push(
      "SALE READY: " + (read.title === "SELLING CANDIDATE" ? "YES" : "NO"),
    ));
  mode === "ai" &&
    derived.hardware.complete &&
    L.push(
      "PERFORMANCE: " +
        derived.hardware.performance +
        " / 100" +
        (derived.hardware.penaltyPoints
          ? " (penalty " + derived.hardware.penaltyPoints + " pts)"
          : ""),
    );
  core.forEach((k) => {
    if (!present(k)) return;
    const s = res(k),
      lb = lab(k);
    (L.push(sec(RIG_SLOT_LABELS[k])), L.push(sub(lb)));
    if (mode === "ai" && s && s.condition)
      L.push(line("Condition", s.condition));
    if (mode !== "ai") return;
    if ("CPU" === k) {
      const soc =
        (s && s.pn && s.pn.data && s.pn.data.platform) ||
        detectCpuSocket(pnNorm(lb));
      soc && L.push(line("Socket", soc));
      const pw = est && est.cpuW ? Math.round(est.cpuW) + " W" : null;
      pw && L.push(line("TDP estimate", pw));
    }
    if ("GPU" === k) {
      const gm = (s && s.pn && s.pn.data && s.pn.data.model) || null;
      gm &&
        gm.replace(/[^a-z0-9]/gi, "").toLowerCase() !==
          lb.replace(/[^a-z0-9]/gi, "").toLowerCase() &&
        L.push(line("Model", gm));
      let req = null,
        gp = null;
      try {
        req = gpuPsuRequirement(s);
      } catch (x) {}
      (req &&
        req.board_power_w &&
        L.push(line("Estimated power", Math.round(req.board_power_w) + " W")),
        req &&
          req.power_connectors_reference &&
          !dupT(req.power_connectors_reference) &&
          L.push(line("Connectors", req.power_connectors_reference)));
      try {
        const gl = gpuLengthMm(s);
        if (gl) gp = gl;
      } catch (x) {}
      gp && L.push(line("Length", gp + " mm"));
    }
    if ("MOBO" === k) {
      const md = s && s.pn && s.pn.data,
        sock = (md && md.socket) || detectMoboSocket(pnNorm(lb));
      sock && L.push(line("Socket", sock));
      const ch = (md && md.chipset) || moboChip(s);
      ch && L.push(line("Chipset", ch));
      const mt =
        (md && md.ram_type) ||
        (sock === "AM4"
          ? "DDR4"
          : sock === "AM5"
            ? "DDR5"
            : sock === "LGA1700"
              ? "DDR4/DDR5"
              : null);
      mt && L.push(line("RAM type", mt));
      const pg =
        (md && moboGpuPcieGen(md)) || detectMoboPcieGeneration(pnNorm(lb));
      pg && L.push(line("PCIe gen", pg));
      const ff = motherboardCatalogFormFactor(s);
      ff && L.push(line("Form factor", PN_MOBO_FORM_FACTOR_LABELS[ff]));
    }
    if ("RAM" === k) {
      const cfg = rig.slots.RAM && rig.slots.RAM.ram;
      (cfg &&
        cfg.moduleCount &&
        cfg.perModuleCapacity &&
        L.push(
          line("Config", cfg.moduleCount + "x" + cfg.perModuleCapacity + " GB"),
        ),
        cfg &&
          cfg.totalCapacity &&
          L.push(line("Total Capacity", cfg.totalCapacity + " GB")),
        cfg && cfg.speed && L.push(line("Speed", cfg.speed + " MT/s")),
        cfg && cfg.casLatency && L.push(line("CAS Latency", cfg.casLatency)),
        cfg && cfg.voltage && L.push(line("Voltage", cfg.voltage)),
        cfg && cfg.partNumber && L.push(line("Part Number", cfg.partNumber)),
        cfg &&
          null !== cfg.matchedKit &&
          L.push(line("Matched Kit", cfg.matchedKit ? "Yes" : "No")),
        cfg && cfg.rgb && L.push(line("RGB", cfg.rgb ? "Yes" : "No")),
        cfg &&
          L.push(
            line(
              "XMP",
              cfg.xmp === true
                ? "Enabled"
                : cfg.xmp === false
                  ? "Disabled"
                  : "UNKNOWN",
            ),
          ),
        cfg &&
          L.push(
            line(
              "EXPO",
              cfg.expo === true
                ? "Enabled"
                : cfg.expo === false
                  ? "Disabled"
                  : "UNKNOWN",
            ),
          ));
    }
    if ("PSU" === k) {
      let w = null;
      try {
        w =
          typeof psuResolvedWattage !== "undefined"
            ? psuResolvedWattage(s)
            : null;
      } catch (x) {}
      (w && L.push(line("Wattage", w + " W")),
        pmp &&
          !dupT(pmp.wattageStatus || "UNKNOWN") &&
          L.push(line("Status", pmp.wattageStatus || "UNKNOWN")),
        pmp &&
          null != pmp.qualityScore &&
          L.push(
            line(
              "Quality",
              pmp.qualityScore +
                " / 100" +
                (pmp.qualityClass ? " " + pmp.qualityClass : ""),
            ),
          ),
        pmp &&
          pmp.safety &&
          !dupT(pmp.safety) &&
          L.push(line("Safety", pmp.safety)),
        pmp &&
          pmp.connectorDetail &&
          !dupT(pmp.connectorDetail) &&
          L.push(line("Connectors", pmp.connectorDetail)));
    }
    if ("CASE" === k) {
      let c = null;
      try {
        c = caseCapabilities(rig.slots[k], lb);
      } catch (x) {}
      (c &&
        c.maxGpuLengthMm &&
        L.push(line("GPU limit", c.maxGpuLengthMm + " mm")),
        c &&
          c.maxCoolerHeightMm &&
          L.push(line("Cooler limit", c.maxCoolerHeightMm + " mm")),
        c &&
          c.formFactors &&
          c.formFactors.length &&
          L.push(line("Form factors", c.formFactors.join(" / "))),
        c && c.psuSupport && L.push(line("PSU support", c.psuSupport)),
        c &&
          (c.includedFans > 0 || null != c.maxFanPositions) &&
          L.push(
            line(
              "Fans",
              [
                c.includedFans > 0 ? c.includedFans + " included" : null,
                null != c.maxFanPositions
                  ? c.maxFanPositions + " positions"
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
            ),
          ),
        c && c.airflow && L.push(line("Airflow", c.airflow)));
    }
    if ("COOLER" === k) {
      let c = null;
      try {
        c = coolerCapabilities(rig.slots[k], lb);
      } catch (x) {}
      (c && c.type && L.push(line("Type", c.type)),
        c && c.coolingClass && L.push(line("Class", c.coolingClass)),
        c && c.heightMm && L.push(line("Height", c.heightMm + " mm")),
        c &&
          c.sockets &&
          c.sockets.length &&
          L.push(line("Sockets", c.sockets.join(" / "))));
    }
    if ("STORAGE" === k) {
      let iface = (s && s.pn && s.pn.data && s.pn.data.interface) || null;
      iface ||
        (iface = (lb.match(/(NVME|M\.?2|SATA|PCIE\s*\d)/i) || [])[0] || null);
      iface && L.push(line("Interface", iface.toUpperCase()));
      const hi =
          s &&
          s.item &&
          [s.item.driveHealthPercent, s.item.healthPercent, s.item.health].find(
            (v) => v !== null && v !== undefined && v !== "",
          ),
        hp = Number(hi);
      Number.isFinite(hp) &&
        L.push(line("Health", Math.max(0, Math.min(100, hp)) + "%"));
    }
  });
  const extra = STORAGE_SLOT_KEYS.slice(1).filter((k) => present(k));
  if (extra.length) {
    L.push(sec("EXTRA DRIVES"));
    extra.forEach((k) => L.push(line(RIG_SLOT_LABELS[k], lab(k))));
  }
  (L.push(sec("MISSING PARTS")),
    missing.length
      ? missing.forEach((k) => L.push(sub("- " + RIG_SLOT_LABELS[k])))
      : L.push(sub("NONE")));
  L.push(sec("BUILD CHECK"));
  const verWord =
    {
      PASS: "COMPATIBLE",
      WARNING: "WARNING",
      FAIL: "FAIL",
      UNVERIFIED: "UNVERIFIED",
    }[model.verdict] || model.verdict;
  if (model.findings.length)
    model.findings.forEach((f) => {
      const st = bcStatus(f.status),
        word =
          "PASS" === st
            ? "COMPATIBLE"
            : "WARN" === st
              ? "WARNING"
              : "FAIL" === st
                ? "FAIL"
                : "UNVERIFIED" === st
                  ? "UNVERIFIED"
                  : "NOTE",
        dt = mode === "ai" && "PASS" !== st ? trimT(f.detail, 150) : "";
      (L.push(
        "  " +
          String(f.label).toUpperCase() +
          ": " +
          word +
          (dt ? " — " + dt : ""),
      ),
        dt && aiDet.push(cTxt(dt)));
    });
  else L.push(sub("No Build Check findings."));
  (L.push(sub("COMPATIBILITY: " + verWord)),
    L.push(sub("VERIFICATION: " + model.verification)));
  (L.push(sec("SHOP READ")),
    L.push(sub(read.title + (read.detail ? " — " + read.detail : ""))));
  (L.push(sec("NOTES")),
    L.push(sub(rig.notes && rig.notes.trim() ? rig.notes.trim() : "NONE")));
  if (mode === "ai") {
    (L.push(sec("PRICES")),
      L.push(line("Total paid", money(derived.totalCost, cur))),
      L.push(
        line("Original parts value", money(derived.originalPartsValue, cur)),
      ),
      L.push(
        line(
          "Expected sale price",
          Number(rig.expectedSalePrice) > 0
            ? money(rig.expectedSalePrice, cur)
            : "—",
        ),
      ),
      L.push(line("Expected profit", money(derived.profit, cur))),
      L.push(line("ROI", pct(derived.roi))),
      L.push(line("Margin", pct(derived.margin))));
    const notes = [];
    try {
      (rigHardwareProfile(rig).warnings || []).forEach((w) => notes.push(w));
    } catch (x) {}
    try {
      rigWarnings(rig).forEach((w) => notes.push(w));
    } catch (x) {}
    try {
      rigReserveWarnings(rig).forEach((w) => notes.push(w));
    } catch (x) {}
    const uniq = notes.filter(
      (v, i, a) =>
        a.indexOf(v) === i &&
        !aiDet.some((d) => {
          const t = cTxt(v);
          return !!(d && (t === d || d.indexOf(t) > -1 || t.indexOf(d) > -1));
        }),
    );
    if (uniq.length) {
      L.push(sec("BALANCE & OPERATIONAL NOTES"));
      uniq.forEach((w) => L.push(sub("- " + trimT(w, 170))));
    }
    (L.push(sec("REVIEW REQUEST")),
      [
        "Rate this build 1-10 as a PROFITNODE pending-build investment.",
        "Are there hidden compatibility risks the Build Check did not flag?",
        "Which part pairings are poor or overkill for the target performance tier?",
        "What are the rounded-up set of best missing parts to complete this build?",
        "Are there cheaper or better alternatives I should consider for the same or higher tier?",
        "What estimated PROFITNODE tier would this build realistically reach once completed?",
        "What changes would you make before assembly to maximize resale value?",
      ].forEach((q, i) => L.push(sub(i + 1 + ". " + q))));
  }
  return L.join("\n") + "\n";
}
function renderRigKpi(e) {
  return (
    '<div class="kpi ' +
    (e.role || "") +
    '"><div class="kpi-label">' +
    e.label +
    '</div><div class="kpi-value' +
    (e.tone ? " " + e.tone : "") +
    '">' +
    (e.valueHtml || e.value) +
    "</div>" +
    (e.sub ? '<div class="kpi-sub">' + e.sub + "</div>" : "") +
    "</div>"
  );
}
function renderRigEditor() {
  const e = state.rigDraft,
    t = rigDerived(e),
    a = rigWarnings(e).concat(rigReserveWarnings(e)),
    r = !e.id,
    n = ["ASSEMBLED", "TESTING", "READY", "LISTED", "SOLD"].includes(e.status),
    statusLocked = "SOLD" === e.status;
  const storageKeys = STORAGE_SLOT_KEYS.filter((t, a) => 0 === a || e.slots[t]),
    visibleSlots = RIG_SLOTS.filter(
      (t) => !isStorageSlot(t) || storageKeys.includes(t),
    ),
    nextStorage = STORAGE_SLOT_KEYS.find((t, a) => a > 0 && !e.slots[t]),
    s =
      visibleSlots.map((t) => renderRigSlotRow(t, e)).join("") +
      (nextStorage && !n
        ? '<button type="button" class="btn btn-sm rig-add-storage" data-rig-add-storage="' +
          nextStorage +
          '">+ ADD STORAGE DRIVE</button>'
        : "");
  const l = renderBuildCheck();
  const partsOutVal = rigPartsOutValue(e),
    partsOutDelta = partsOutVal - (e.expectedSalePrice || 0);
  const saleTarget=t.bundle?.revenue ?? e.expectedSalePrice,
    costMeterPct =
      saleTarget > 0
        ? clamp((t.totalCost / saleTarget) * 100, 0, 100)
        : t.totalCost > 0
          ? 100
          : 0,
    costMeterColor =
      t.totalCost <= (saleTarget || 0) ? "var(--green)" : "var(--red)",
    rankTitle = e.id ? familyStanding(e) : "";
  const fxSlip = (globalThis.PN_FX && PN_FX.EUR_RSD) || 117.5,
    saleNow = Number(e.expectedSalePrice) || 0,
    saleSlip = saleNow > 0 && saleNow < 50 * fxSlip && t.totalCost > saleNow * 10;
  const hasTarget = e.targetMarginPct > 0 && e.targetMarginPct < 100,
    suggestedPrice = hasTarget
      ? suggestedSalePrice(t.totalCost, e.targetMarginPct)
      : null;
  const primary = [
    {
      label: "PROFITNODE Rig Performance",
      role: "is-primary",
      valueHtml: t.hardware.complete
        ? '<span class="pn-performance-text">' +
          t.hardware.performance +
          " / 100</span>"
        : "—",
      sub: "GPU 55% / CPU 30% / board 15%",
    },
    {
      label: "PROFITNODE Gear Tier",
      role: "is-primary",
      valueHtml: t.hardware.complete
        ? '<span class="pn-tier-text ' +
          pnTierClass(t.hardware.tier) +
          '">' +
          t.hardware.tier +
          "</span>"
        : "—",
      sub: t.hardware.complete
        ? t.hardware.penaltyPoints
          ? t.hardware.penaltyPoints + " penalty points applied"
          : "Balanced class"
        : "Choose CPU, GPU and motherboard",
    },
    {
      label: "Estimated Build Cost",
      role: "is-primary",
      sub: t.bundle ? "Hardware " + formatMoney(t.bundle.partsCost) + " · Peripherals " + (t.bundle.provisional && t.bundle.extrasCost===t.bundle.extraPostage?"unknown":formatMoney(t.bundle.extrasCost-t.bundle.extraPostage) + (t.bundle.provisional?" + unknown":"")) + " · Postage " + formatMoney(t.bundle.postage+t.bundle.extraPostage) :
        t.postage > 0 ? formatMoney(t.partsCost) + " parts + " + formatMoney(t.postage) + " postage" : void 0,
      value:
        formatMoney(t.totalCost) +
        '<div class="score-row-bar" style="margin-top:8px"><div class="score-row-fill" style="width:' +
        costMeterPct.toFixed(1) +
        "%;background:" +
        costMeterColor +
        '"></div></div>',
    },
    {
      label: "Expected Sale Price",
      role: "is-primary",
      valueHtml:
        '<input class="planner-kpi-input" type="text" inputmode="decimal" autocomplete="off" value="' +
        escAttr(formatMoneyInput(e.expectedSalePrice)) +
        '" data-rig-field="expectedSalePrice">',
      sub: saleSlip
        ? '<span class="pn-sale-slip">Looks like a currency slip: ' +
          money(saleNow, "RSD") +
          " is only " +
          formatMoney(saleNow) +
          '. <button type="button" class="btn btn-sm" data-rig-apply-suggested-price="' +
          Math.round(saleNow * fxSlip) +
          '">USE ' +
          formatMoney(saleNow * fxSlip) +
          "</button></span>"
        : hasTarget
        ? "Target " +
          e.targetMarginPct +
          "% → " +
          formatMoney(suggestedPrice) +
          ' <button type="button" class="btn btn-sm" data-rig-apply-suggested-price="' +
          suggestedPrice +
          '">APPLY</button>'
        : void 0,
    },
    {
      label: "Expected Profit",
      role: "is-primary is-profit",
      value: formatMoney(t.profit),
      tone: t.profit >= 0 ? "pos" : "neg",
    },
    {
      label: "ROI",
      role: "is-primary is-margin",
      value: pct(t.roi),
      tone: t.roi >= 0 ? "pos" : "neg",
    },
    {
      label: "Margin",
      role: "is-primary is-margin",
      value: pct(t.margin),
      tone: t.margin >= 0 ? "pos" : "neg",
    },
    {
      label: "Target Margin %",
      role: "is-primary",
      valueHtml:
        '<input class="planner-kpi-input" type="text" inputmode="decimal" autocomplete="off" value="' +
        escAttr(e.targetMarginPct || "") +
        '" data-rig-field="targetMarginPct" placeholder="e.g. 30">',
    },
  ]
    .map(renderRigKpi)
    .join("");
  const secondary = [
    { label: "Original Parts Value", value: formatMoney(t.originalPartsValue) },
    {
      label: "Parts Margin",
      value: pct(t.partsMargin),
      sub:
        (t.partsProfit >= 0 ? "+" : "") +
        formatMoney(t.partsProfit) +
        " spread",
      tone: t.partsProfit >= 0 ? "pos" : "neg",
    },
    {
      label: "Parts-Out Value",
      value: formatMoney(partsOutVal),
      sub:
        (partsOutDelta >= 0 ? "+" : "") +
        formatMoney(partsOutDelta) +
        " vs. whole-rig sale",
      tone: partsOutDelta >= 0 ? "pos" : "neg",
    },
    {
      label: "Est. Market Value",
      valueHtml:
        '<input class="planner-kpi-input" type="text" inputmode="decimal" autocomplete="off" value="' +
        escAttr(formatMoneyInput(e.estimatedMarketValue)) +
        '" data-rig-field="estimatedMarketValue">',
    },
  ]
    .map(renderRigKpi)
    .join("");
  const check = buildCheckModel(e),
    read = rigOperatorRead(e, t, check),
    shopRead =
      '<div class="pn-shop-read is-' +
      read.tone +
      '" data-shop-read="' +
      read.title +
      '"><span class="pn-shop-read-label">SHOP READ</span><b>' +
      read.title +
      "</b><span>" +
      read.detail +
      "</span></div>";
  const i = [];
  i.push(
    '<button type="button" class="btn" data-rig-back-editor>← BACK</button>',
  );
  i.push(
    '<button type="button" class="btn btn-primary" data-rig-save>SAVE</button>',
  );
  n ||
    i.push(
      '<button type="button" class="btn" data-assemble-rig>ASSEMBLE</button>',
    );
  ["ASSEMBLED", "TESTING", "READY", "LISTED"].includes(e.status) &&
    (i.push(
      '<button type="button" class="btn" data-disassemble-rig>DISASSEMBLE</button>',
    ),
    i.push(
      '<button type="button" class="btn btn-primary" data-mark-rig-sold>MARK SOLD</button>',
    ));
  r ||
    i.push(
      '<button type="button" class="btn btn-danger" data-confirm-delete="rig:' +
        e.id +
        '">DELETE</button>',
    );
  const lifecycleStatuses = [
      "PLANNED",
      "BUILDING",
      "TESTING",
      "READY",
      "LISTED",
    ],
    statusChoices = lifecycleStatuses
      .concat(
        ["ASSEMBLED", "DISASSEMBLED", "TEST_BUILD"].includes(e.status)
          ? [e.status]
          : [],
      )
      .map(
        (s) =>
          '<option value="' +
          s +
          '"' +
          (s === e.status ? " selected" : "") +
          ">" +
          STATUS_LABEL(s) +
          "</option>",
      )
      .join("");
  const metaPanel =
    '<div class="panel" style="margin-top:10px"><div class="panel-body"><div class="field-row"><label class="field"><span class="req">Rig Name</span><input type="text" value="' +
    escAttr(e.family) +
    '" data-rig-field="family" placeholder="e.g. REVENANT III"></label><label class="field"><span>Status</span>' +
    (statusLocked
      ? '<div class="hint" style="margin:4px 0 0"><span class="chip ' +
        RIG_STATUS_META[e.status].chip +
        '">' +
        STATUS_LABEL(e.status) +
        "</span></div>"
      : '<select data-rig-field="status">' + statusChoices + "</select>") +
    "</label>" +
    (typeof rigPurposeFieldHtml === "function"
      ? rigPurposeFieldHtml(e, n)
      : "") +
    '</div><label class="field"><span>Notes</span><textarea data-rig-field="notes">' +
    escHtml(e.notes || "") +
    "</textarea></label></div></div>";
  const slotsPanel =
    '<div class="panel"><div class="panel-head"><h2>Slots</h2></div><div class="panel-body"><div class="rig-slot-columns"><span>Part</span><span>Choose Part</span><span>Paid Price</span><span>Original Price</span><span></span></div>' +
    s +
    "</div></div>";
  return (
    pageHeader(
      r ? "New Rig" : e.family,
      (r ? "New variant" : "Editing " + e.variantName) +
        " · " +
        (n
          ? "SOLD" === e.status
            ? "Sale closed — SOLD"
            : "Physically committed — " +
              STATUS_LABEL(e.status) +
              " — disassemble to edit parts"
          : "Simulation only — nothing touches inventory until assembly") +
        (rankTitle
          ? ' · <span class="pn-shop-read-label">FAMILY STANDING:</span> <span style="color:var(--sem-active)">' +
            rankTitle +
            "</span>"
          : ""),
      i.join(""),
    ) +
    '<div class="content rig-editor-content">' +
    renderRigNotice() +
    slotsPanel +
    (typeof rigRatingPanelHtml === "function" ? rigRatingPanelHtml(e) : "") +
    metaPanel +
    l +
    shopRead +
    '<div class="kpi-grid pn-rig-results-primary">' +
    primary +
    '</div><details class="pn-rig-secondary"><summary>SECONDARY VALUE DETAILS</summary><div class="kpi-grid">' +
    secondary +
    "</div></details></div>"
  );
}
function renderCatalogCoveragePanel() {
  const ready = "ready" === HardwareCatalog.status,
    rows = ready
      ? [
          ["CPUs Recognized", HardwareCatalog.cpus.length],
          ["GPUs Recognized", HardwareCatalog.gpus.length],
          ["Motherboards Recognized", HardwareCatalog.boards.length],
          ["RAM Families Recognized", HardwareCatalog.ramFamilies.length],
          ["Storage Drives Recognized", HardwareCatalog.storage.length],
          [
            "NVMe OEM Aliases Mapped",
            HardwareCatalog.nvmeRegistryMeta
              ? HardwareCatalog.nvmeRegistryMeta.aliasCount
              : "—",
          ],
        ]
          .map(
            (p) =>
              '<div class="rank-row"><div class="rank-body"><div class="rank-name">' +
              p[0] +
              '</div></div><div class="rank-val">' +
              p[1] +
              "</div></div>",
          )
          .join("")
      : '<div class="rank-row"><div class="rank-body"><div class="rank-name">Loading Hardware Foundation…</div></div><div class="rank-val">—</div></div>';
  return (
    '<div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Catalog Coverage</h2></div><div class="panel-body"><p class="hint" style="margin:0 0 14px">How much hardware PROFITNODE currently recognizes — separate from your own ledger above.</p><div class="rank-list">' +
    rows +
    "</div></div></div>"
  );
}
function renderBackup() {
  const e = Store.load(),
    t = {
      Projects: e.projects.length,
      Inventory: e.inventory.length,
      Repairs: e.repairs.length,
      Deals: e.deals.length,
      Sales: e.sales.length,
      Plans: e.plans.length,
      Rigs: e.rigs.length,
      "Road To Goals": (e.roadTo || []).filter(g => g.status !== "BUDGET").length,
      "My Rig": e.myRig ? 1 : 0,
      "Treasury Balances": e.treasury.balances.length,
      "Treasury Snapshots": e.treasury.snapshots.length,
      Mail: (e.mail || []).length,
      "Timeline Entries": e.timeline.length,
    },
    a = Object.keys(t)
      .map(
        (e) =>
          '<div class="rank-row"><div class="rank-body"><div class="rank-name">' +
          e +
          '</div></div><div class="rank-val">' +
          t[e] +
          "</div></div>",
      )
      .join(""),
    r = state.backupNotice
      ? '<div style="padding:10px 14px;border-radius:var(--radius);margin-bottom:16px;font-family:var(--mono);font-size:11.5px;background:' +
        ("ok" === state.backupNotice.tone
          ? "var(--green-wash)"
          : "var(--red-wash)") +
        ";border:1px solid " +
        ("ok" === state.backupNotice.tone
          ? "var(--green-dim)"
          : "var(--red-dim)") +
        ";color:" +
        ("ok" === state.backupNotice.tone ? "var(--green)" : "var(--red)") +
        '">' +
        escHtml(state.backupNotice.text) +
        "</div>"
      : "",
    n = state.importPreview,
    s = n
      ? '<div class="panel" style="margin-top:14px;border-color:var(--amber-dim)"><div class="panel-head"><h2>Restore Preview — ' +
        escHtml(n.fileName) +
        '</h2></div><div class="panel-body"><div class="rank-list">' +
        Object.keys(n.counts)
          .map(
            (e) =>
              '<div class="rank-row"><div class="rank-body"><div class="rank-name">' +
              STATUS_LABEL(e) +
              '</div></div><div class="rank-val">' +
              n.counts[e] +
              " record" +
              (1 === n.counts[e] ? "" : "s") +
              "</div></div>",
          )
          .join("") +
        '</div><div class="hint" style="margin-top:14px">Restoring REPLACES every project, inventory item, repair, deal, sale, plan and timeline entry currently in PROFITNODE with what’s in this file. This can’t be undone — export a fresh backup first if you’re not sure.</div><div style="display:flex;gap:8px;margin-top:6px"><button type="button" class="btn" data-import-cancel>CANCEL</button><button type="button" class="btn btn-danger" data-import-confirm>' +
        (state.importArmed
          ? "CONFIRM — REPLACE ALL DATA"
          : "RESTORE THIS BACKUP") +
        "</button></div></div></div>"
      : "";
  return (
    pageHeader(
      "Backup",
      "Everything here lives only in this browser — back it up so a cleared cache can’t take it with it",
      "",
    ) +
    '<div class="content">' +
    r +
    '<div class="two-col" style="margin-top:0"><div class="panel"><div class="panel-head"><h2>Export</h2></div><div class="panel-body"><p class="hint" style="margin:0 0 14px">A full backup captures every collection — projects, inventory, repairs, deals, sales, plans and the activity timeline — as one JSON file. Restoring it later reproduces the shop exactly as it was.</p><button type="button" class="btn btn-primary" data-export-backup style="width:100%;margin-bottom:16px">⬇ DOWNLOAD FULL BACKUP (JSON)</button><p class="hint" style="margin:0 0 10px">Or export one collection as a spreadsheet-ready CSV:</p><div style="display:flex;gap:8px;flex-wrap:wrap">' +
    Object.keys(CSV_EXPORTS)
      .map(
        (e) =>
          '<button type="button" class="btn btn-sm" data-export-csv="' +
          e +
          '">' +
          CSV_EXPORTS[e].label.toUpperCase() +
          " CSV</button>",
      )
      .join("") +
    '</div></div></div><div class="panel"><div class="panel-head"><h2>Current Ledger</h2></div><div class="panel-body"><div class="rank-list">' +
    a +
    "</div></div></div></div>" +
    (typeof renderStorageRecoveryPanel === "function"
      ? renderStorageRecoveryPanel()
      : "") +
    renderCatalogCoveragePanel() +
    '<div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Import / Restore</h2></div><div class="panel-body"><p class="hint" style="margin:0 0 14px">Load a PROFITNODE backup JSON file — from this shop or another one — and review exactly what it contains before anything is overwritten.</p><input type="file" accept="application/json,.json" data-import-file hidden id="import-file-input"><button type="button" class="btn" data-import-trigger>CHOOSE BACKUP FILE…</button></div></div>' +
    s +
    '<div class="panel" style="margin-top:16px;border-color:var(--red-dim)"><div class="panel-head"><h2 style="color:var(--red)">Danger Zone</h2></div><div class="panel-body"><p class="hint" style="margin:0 0 14px">Erase every project, inventory item, repair, deal, sale, plan and timeline entry and start this shop from zero. This can’t be undone — export a backup first if you want to keep anything.</p><button type="button" class="btn btn-danger" data-reset-all>⚠ RESET ALL DATA</button></div></div><div class="info-note"><b>WHERE THIS DATA LIVES</b> — PROFITNODE is local-first: everything is stored in this browser’s local storage on this device, nothing is sent anywhere. That means a cleared cache, a private window, or opening the shop on another device starts from zero — export a backup after any real session, and before clearing browser data. Restoring a backup replaces the current ledger entirely.</div></div>'
  );
}
const ROUTES = [
  { key: "dashboard", label: "Dashboard", nix: "01", render: renderDashboard },
  { key: "analytics", label: "Analytics", nix: "02", render: renderAnalytics },
  { key: "planner", label: "Build Planner", nix: "03", render: renderPlanner },
  { key: "rigbuild", label: "Rig Build", nix: "04", render: renderRigBuild },
  { key: "projects", label: "Projects", nix: "05", render: renderProjects },
  { key: "inventory", label: "Inventory", nix: "06", render: renderInventory },
  { key: "repairs", label: "Repairs", nix: "07", render: renderRepairs },
  { key: "sales", label: "Sales", nix: "09", render: renderSales },
  { key: "history", label: "History", nix: "10", render: renderHistory },
  { key: "backup", label: "Backup", nix: "11", render: renderBackup },
]; /* PN NAV ICONS V3 START */
const NAV_ICON = {
  dashboard: "assets/nav/command.svg",
  treasury: "assets/nav/war-chest.svg",
  analytics: "assets/nav/intel.svg",
  rigbuild: "assets/nav/rig-assembly.svg",
  myrig: "assets/nav/my-rig.svg",
  projects: "assets/nav/builds.svg",
  inventory: "assets/nav/parts-vault.svg",
  repairs: "assets/nav/repair-bay.svg",
  roadto: "assets/nav/road-to.svg",
  quests: "assets/nav/quests.svg?v=quests-yellow-20261209",
  sales: "assets/nav/ledger.svg",
  mail: "assets/nav/mail.svg",
  history: "assets/nav/archive.svg",
  roulette: "assets/nav/roulette.svg",
  backup: "assets/nav/blackbox.svg",
};
function pnNavIconHtml(key) {
  const src = NAV_ICON[key];
  if (!src) return "";
  return '<span class="pn-nav-symbol" aria-hidden="true" style="--symbol:url(&quot;' +
    escAttr(src) + '&quot;)"><img class="pn-nav-icon" alt="" src="' + escAttr(src) + '"></span>';
}

const PN_NAV_GROUPS = [
  ["Headquarters", ["dashboard", "hall", "treasury"]],
  ["Operations", ["rigbuild", "radar", "quests", "goodwill"]],
  ["Workshop", ["myrig", "projects", "inventory", "roadto"]],
  ["Records", ["sales", "mail", "history"]],
  ["Tools", ["roulette", "backup"]]
];
let pnNavCompact = false;

function pnNavStatus(route) {
  const count = (n, what) => n > 0 ? {n, text:n + " " + what + (n === 1 ? "" : "s")} : null;
  switch (route.key) {
    case "radar": {
      const tracks = globalThis.PN_RADAR_UI?.tracks;
      return tracks && count(Object.values(tracks).filter(t => t?.isNew).length, "new Radar listing");
    }
    case "quests": {
      const today = globalThis.PN_QUESTS?.dayKey();
      const quests = Store.load().quests;
      if (!Array.isArray(quests)) return null;
      return count(quests.filter(q => q && q.status !== "ABANDONED" &&
        (q.status !== "COMPLETED" || (q.daily && q.dailyDay !== today))).length, "open quest");
    }
    case "projects":
      return count(Store.all("projects").filter(p =>
        ["PLANNING","BUILDING","TESTING","COMPLETED","LISTED"].includes(p.status)).length, "open build");
    case "inventory": {
      // Mirror reservations without invoking availability checks for every inventory row.
      const held = new Set(Object.values(Store.load().myRig?.slots || {}).map(slot => slot?.vaultId));
      for (const p of Store.all("projects")) {
        if (["ABANDONED","SOLD","GIFTED"].includes(p.status)) continue;
        for (const id of projectPartIds(p)) held.add(id);
        for (const id of p.componentIds || []) held.add(id);
      }
      for (const rig of Store.all("rigs")) {
        if (physicalRig(rig) || rig.status === "SOLD")
          for (const slot of Object.values(rig.slots || {}))
            for (const id of rigInventoryItemIds(slot)) held.add(id);
      }
      for (const sale of Store.all("sales"))
        if (sale.inventoryItemId && sale.saleState !== "CANCELLED") held.add(sale.inventoryItemId);
      return count(Store.all("inventory").filter(i => i.status === "IN_STORAGE" &&
        !i.assignedRigId && !i.assignedProjectId && !held.has(i.id)).length, "unassigned stored part");
    }
    default: {
      const raw = typeof route.navBadge === "function" ? route.navBadge() : route.navBadge;
      return count(Math.floor(Number(raw) || 0), route.key === "mail" ? "active shipment" : "item");
    }
  }
}

// Radar also restores and paints sweeps independently of a full shell render.
function pnRefreshRadarNav() {
  const button = document.querySelector('.mainnav [data-route="radar"]');
  if (!button) return;
  const badge = pnNavStatus({key:"radar"});
  const description = "RADAR" + (badge ? " · " + badge.text : "");
  button.setAttribute("aria-label", description);
  button.title = description;
  const node = button.querySelector(".pn-nav-badge");
  if (node) node.textContent = badge ? (badge.n > 99 ? "99+" : badge.n) : "";
}

function pnNavigationHtml(active) {
  const visible = new Map(ROUTES.filter(r => !r.hidden).map(r => [r.key, r]));
  const link = key => {
    const route = visible.get(key);
    if (!route) return "";
    visible.delete(key);
    let badge = null;
    try { badge = pnNavStatus(route); } catch (_) { /* Navigation remains usable during recovery. */ }
    const selected = key === active, label = route.label.toUpperCase();
    const description = escAttr(label + (badge ? " · " + badge.text : ""));
    return '<button class="navlink' + (selected ? " active is-powered" : "") +
      '" data-route="' + escAttr(key) + '"' +
      (selected ? ' aria-current="page" data-nav-active="true"' : "") +
      ' aria-label="' + description + '" title="' + description + '">' +
      pnNavIconHtml(key) + '<span class="pn-nav-label">' + escHtml(label) + '</span>' +
      (badge || key === "radar" ? '<span class="pn-nav-badge" aria-hidden="true">' + (badge ? (badge.n > 99 ? "99+" : badge.n) : "") + '</span>' : "") +
      '</button>';
  };
  const group = (name, keys) => {
    const links = keys.map(link).join("");
    return links ? '<div role="group" class="pn-nav-group" aria-label="' + name +
      '"><div class="pn-nav-heading" aria-hidden="true">' + name + '</div>' + links + '</div>' : "";
  };
  return PN_NAV_GROUPS.map(([name, keys]) => group(name, keys)).join("") +
    group("More", [...visible.keys()]);
}

function pnNavToggleHtml() {
  const label = pnNavCompact ? "Expand navigation" : "Collapse navigation";
  return '<button type="button" data-nav-density aria-controls="pn-navigation" aria-expanded="' +
    !pnNavCompact + '" title="' + label + '" aria-label="' + label +
    '"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
    '<rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M9 4v16m7-11-3 3 3 3"/></svg></button>';
}

function activeNavRoute(e) {
  const t = {};
  let a = String(e || "");
  while (a && !t[a]) {
    t[a] = !0;
    const e = ROUTES.find((e) => e.key === a);
    if (!e) return null;
    if (!e.parent) return e.hidden ? null : e.key;
    a = e.parent;
  }
  return null;
}
function renderShell() {
  const e = displayCurrency(),
    active = activeNavRoute(state.route),
    t = pnNavigationHtml(active),
    a = (ROUTES.find((e) => e.key === state.route) || ROUTES[0]).render();
  return (
    '<aside class="sidebar' + (pnNavCompact ? ' is-compact' : '') + '" role="navigation" aria-label="Main navigation"><div class="brand"><div class="brand-mark brand-logo-mark" role="img" aria-label="PROFITNODE"></div><div class="brand-rule"></div><div class="brand-shop">Shadezy Repair Shop</div>' +
    pnNavToggleHtml() +
    '<button type="button" data-nav-close aria-label="Close navigation"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 5l14 14M5 19 19 5"/></svg></button></div><nav id="pn-navigation" class="mainnav">' +
    t +
    '</nav><div class="sidebar-foot"><span>Display currency</span><div class="curr-toggle" role="group" aria-label="Display currency">' +
    CURRENCIES.map(
      (t) =>
        '<button class="curr-btn' +
        (e === t ? " active" : "") +
        '" data-set-currency="' +
        t +
        '">' +
        t +
        "</button>",
    ).join("") +
    '</div></div></aside><div class="sidebar-backdrop" data-sidebar-backdrop></div><div class="main"><div id="page-mount">' +
    a +
    "</div></div>" +
    renderModal()
  );
}
function renderStoreHealthBanner() {
  const m = pnStoreHealthMessage();
  return m
    ? '<div role="alert" style="position:sticky;top:0;z-index:9999;padding:10px 14px;background:#3b0d12;color:#ffd8dc;border-bottom:1px solid #a33;font:12px var(--mono)">' +
        escHtml(m) +
        "</div>"
    : "";
}
function render() {
  const previousNav = document.querySelector(".sidebar .mainnav");
  const previousTop = previousNav?.scrollTop || 0;
  const previousRoute = previousNav?.querySelector('[aria-current="page"]')?.dataset.route;
  ((document.getElementById("root").innerHTML =
    renderStoreHealthBanner() + renderShell()),
    wireSidebar(previousTop, previousRoute),
    wireChartInteraction(),
    enhanceOverlay());
}
let __pnRenderDebounceTimer = null;
function pnPositionCatalogDropdown(input) {
  if (
    !input ||
    !input.hasAttribute ||
    !input.hasAttribute("data-rig-catalog-item")
  )
    return;
  const wrap = input.closest(".rig-catalog-fields"),
    list = wrap && wrap.querySelector(".rig-catalog-results");
  if (!list) return;
  list.style.top = "";
  list.style.bottom = "";
  list.style.maxHeight = "";
  const rect = input.getBoundingClientRect(),
    vh = window.innerHeight || document.documentElement.clientHeight,
    spaceBelow = vh - rect.bottom,
    spaceAbove = rect.top;
  if (spaceBelow < 160 && spaceAbove > spaceBelow) {
    list.style.top = "auto";
    list.style.bottom = "calc(100% + 3px)";
    list.style.maxHeight = Math.max(140, Math.min(240, spaceAbove - 12)) + "px";
  } else {
    list.style.maxHeight = Math.max(140, Math.min(240, spaceBelow - 12)) + "px";
  }
}
function renderDebounced(restoreSel, delay) {
  (clearTimeout(__pnRenderDebounceTimer),
    (__pnRenderDebounceTimer = setTimeout(() => {
      __pnRenderDebounceTimer = null;
      const prev = restoreSel && document.querySelector(restoreSel),
        typing = !!prev && prev === document.activeElement,
        raw = typing ? prev.value : null;
      let ss = null,
        se = null;
      if (typing)
        try {
          ((ss = prev.selectionStart), (se = prev.selectionEnd));
        } catch (e) {}
      render();
      if (restoreSel) {
        const el = document.querySelector(restoreSel);
        if (el && el.focus) {
          el.focus();
          typing && el.value !== raw && (el.value = raw);
          const len = String(el.value).length;
          if (el.setSelectionRange)
            try {
              el.setSelectionRange(
                null == ss ? len : ss,
                null == se ? len : se,
              );
            } catch (e) {}
          try {
            pnPositionCatalogDropdown(el);
          } catch (e) {}
        }
      }
    }, delay || 120)));
}
function setDeepOn(e, t, a) {
  const r = t.split(".");
  let n = e;
  for (let e = 0; e < r.length - 1; e++) n = n[r[e]];
  n[r[r.length - 1]] = a;
}
function setDeep(e, t) {
  setDeepOn(state.filters, e, t);
}
function performDelete(e, t) {
  if (e === "inventory") {
    const result = Actions.removeInventory(t);
    if (result && !result.ok) return void alert(result.error);
    return void closeModal();
  }
  ("project" === e
    ? Actions.removeProject(t)
      : "sale" === e
        ? Actions.removeSale(t)
        : "repair" === e
          ? Actions.removeRepair(t)
          : "plan" === e
            ? Actions.removePlan(t)
            : "rig" === e && Actions.removeRig(t),
    "plan" === e
      ? ((state.plannerDraft = null), render())
      : "rig" === e
        ? ((state.rigDraft = null), (state.rigNotice = null), render())
        : closeModal());
}
function pnCanonicalLedgerText(raw) {
  try {
    const canon = (v) => {
      if (Array.isArray(v)) return v.map(canon);
      if (v && typeof v === "object") {
        const o = {};
        Object.keys(v)
          .sort()
          .forEach((k) => {
            o[k] = canon(v[k]);
          });
        return o;
      }
      return v;
    };
    return JSON.stringify(canon(JSON.parse(raw)));
  } catch (_) {
    return null;
  }
}
function pnLedgerValuesDiffer(a, b) {
  if (a === b) return false;
  const ca = pnCanonicalLedgerText(a),
    cb = pnCanonicalLedgerText(b);
  if (ca === null || cb === null) return true;
  return ca !== cb;
}
typeof window !== "undefined" &&
  window.addEventListener &&
  window.addEventListener("storage", (ev) => {
    if (
      ev.key === STORAGE_KEY &&
      pnLedgerValuesDiffer(ev.newValue, ev.oldValue)
    ) {
      Store._writeLocked = true;
      Store.error = {
        type: "EXTERNAL_CHANGE",
        message:
          "LEDGER CHANGED IN ANOTHER TAB. Reload this tab before making more edits; saving is locked to prevent overwriting newer data.",
      };
      try {
        render();
      } catch (_) {}
    }
  });
document.addEventListener("DOMContentLoaded", () => {
  (render(), loadHardwareCatalog().then(render));
  const e = document.getElementById("root");
  (e.addEventListener("click", (e) => {
    const psp = e.target.closest("[data-part-search-pick]");
    if (psp) {
      const idx = +psp.dataset.partSearchPick,
        m = (window.__pnPartMatches || [])[idx];
      if (m) {
        const form = psp.closest("form"),
          wrap = psp.closest(".part-search-field"),
          input = wrap && wrap.querySelector("[data-part-search]"),
          res = wrap && wrap.querySelector("[data-part-search-results]"),
          catSel = form && form.querySelector('[name="category"]'),
          mf = form && form.querySelector('[name="manufacturer"]'),
          mo = form && form.querySelector('[name="model"]');
        (catSel && (catSel.value = m.cat),
          mf && (mf.value = m.item.brand || ""),
          mo && (mo.value = m.item.model || ""),
          input && (input.value = m.item.brand + " " + m.item.model),
          res && ((res.style.display = "none"), (res.innerHTML = "")),
          syncInventoryFormIntel(form));
        const pp = form && form.querySelector('[name="purchasePrice"]');
        pp && pp.focus();
      }
      return;
    }
    const igt = e.target.closest("[data-inv-group-toggle]");
    if (igt) {
      const scrollEl = document.querySelector(".content"),
        st = scrollEl ? scrollEl.scrollTop : 0,
        k = igt.dataset.invGroupToggle,
        gs = invGroupsState();
      ((gs[k] = !gs[k]),
        localStorage.setItem(
          "profitnode_inventory_groups_v1",
          JSON.stringify(gs),
        ),
        render());
      requestAnimationFrame(() => {
        const el = document.querySelector(".content");
        el && (el.scrollTop = st);
      });
      return;
    }
    const cif = e.target.closest("[data-clear-inventory-filters]");
    if (cif)
      return (
        setDeepOn(
          state.filters,
          "inventory",
          Object.assign({}, state.filters.inventory, {
            category: "ALL",
            status: "ACTIVE",
            q: "",
            sort: "QUALITY",
          }),
        ),
        void render()
      );
    e.target.closest(".part-search-field") ||
      document.querySelectorAll("[data-part-search-results]").forEach((r) => {
        ((r.style.display = "none"), (r.innerHTML = ""));
      });
    const nr = e.target.closest("[data-new-rig]");
    if (nr) {
      const name = String(window.prompt("Name this build:", "") || "").trim();
      if (!name) return;
      state.rigDraft = newRigDraft(name);
      return void render();
    }
    const rcc = e.target.closest("[data-rig-catalog-choice]");
    if (rcc && state.rigDraft) {
      const k = rcc.dataset.rigCatalogChoice,
        value = rcc.dataset.rigCatalogValue,
        cur = state.rigDraft.currency,
        slot = state.rigDraft.slots[k] || {
          kind: "PLANNED",
          catalogType: k,
          cost: 0,
          originalPrice: 0,
          currency: cur,
        },
        match = catalogFind(k, value);
      return (
        (slot.kind = "PLANNED"),
        (slot.label = value),
        (slot.catalogType = k),
        (slot.catalogKey = match ? catalogKey(k, match) : null),
        "RAM" === k &&
          (slot.ram = slot.ram || {
            technology: (match && match.technology) || "DDR4",
            moduleCount: 2,
            perModuleCapacity: 8,
            totalCapacity: 16,
            speed: 3200,
            casLatency: 16,
            voltage: "1.35V",
            rgb: !!(match && match.rgb),
            xmp: null,
            notes: "",
          }),
        (state.rigDraft.slots[k] = slot),
        void render()
      );
    }
    const nrv = e.target.closest("[data-new-rig-variant]");
    if (nrv)
      return (
        (state.rigDraft = newRigDraft(nrv.dataset.newRigVariant)),
        void render()
      );
    const orf = e.target.closest("[data-open-rig-family]");
    if (orf)
      return (
        (state.rigFamilyView = orf.dataset.openRigFamily),
        (state.rigCompareIds = []),
        (state.rigNotice = null),
        void render()
      );
    const rbk = e.target.closest("[data-rig-back]");
    if (rbk)
      return (
        (state.rigFamilyView = null),
        (state.rigCompareIds = []),
        (state.rigNotice = null),
        void render()
      );
    const opr = e.target.closest("[data-open-rig]");
    if (opr)
      return (
        (state.rigDraft = JSON.parse(
          JSON.stringify(Store.get("rigs", opr.dataset.openRig)),
        )),
        (state.rigNotice = null),
        void render()
      );
    const rbe = e.target.closest("[data-rig-back-editor]");
    if (rbe)
      return ((state.rigDraft = null), (state.rigNotice = null), void render());
    const rdp = e.target.closest("[data-duplicate-rig]");
    if (rdp) {
      const dr = Actions.duplicateRig(rdp.dataset.duplicateRig, null);
      return void (
        dr && ((state.rigDraft = JSON.parse(JSON.stringify(dr))), render())
      );
    }
    const rsv = e.target.closest("[data-rig-save]");
    if (rsv) {
      const sid = saveRigDraft();
      if (!sid) return;
      const fam = state.rigDraft.family;
      state.rigFamilyView = fam;
      const saved = Store.get("rigs", sid);
      saved && (state.rigDraft = JSON.parse(JSON.stringify(saved)));
      return void setRigNotice("ok", "Saved.");
    }
    const ram = e.target.closest("[data-assemble-rig]");
    if (ram) {
      const id = saveRigDraft();
      if (!id) return;
      const res = Actions.assembleRig(id);
      return (
        (state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", id)))),
        void setRigNotice(
          res.ok ? "ok" : "err",
          res.ok ? "Assembled — parts marked IN RIG." : res.error,
        )
      );
    }
    const rds = e.target.closest("[data-disassemble-rig]");
    if (rds) {
      const draft = state.rigDraft;
      const saved = draft.id && Store.get("rigs", draft.id);
      const id = physicalRig(saved) ? saved.id : saveRigDraft();
      if (!id) return;
      const res = Actions.disassembleRig(id);
      if (res.ok && physicalRig(saved)) {
        Object.assign(draft, {status:"DISASSEMBLED", rigRating:null, disassembledAt:Store.get("rigs", id).disassembledAt});
        return void setRigNotice("ok", "Disassembled the saved loadout. Save any pending edits before leaving.");
      }
      return (
        (state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", id)))),
        void setRigNotice(
          res.ok ? "ok" : "err",
          res.ok ? "Disassembled — parts returned to storage." : res.error,
        )
      );
    }
    const rms = e.target.closest("[data-mark-rig-sold]");
    if (rms) {
      const warning = globalThis.PN_BUNDLE?.warning(state.rigDraft);
      if (warning && !window.confirm(warning)) return;
      const id = saveRigDraft();
      if (!id) return;
      const res = Actions.markRigSold(id, warning);
      return (
        (state.rigDraft = JSON.parse(JSON.stringify(Store.get("rigs", id)))),
        void setRigNotice(
          res.ok ? "ok" : "err",
          res.ok ? "Marked sold and logged to Sales." : res.error,
        )
      );
    }
    const ras = e.target.closest("[data-rig-add-storage]");
    if (ras && state.rigDraft) {
      const k = ras.dataset.rigAddStorage;
      return (
        (state.rigDraft.slots[k] = {
          kind: "PLANNED",
          catalogType: k,
          label: "",
          cost: 0,
          originalPrice: 0,
          currency: state.rigDraft.currency,
        }),
        void render()
      );
    }
    const rqf = e.target.closest("[data-rig-slot-quickfill]");
    if (rqf && state.rigDraft) {
      const [k, id] = rqf.dataset.rigSlotQuickfill.split(":");
      return (
        (state.rigDraft.slots[k] = { kind: "INVENTORY", inventoryItemId: id }),
        void render()
      );
    }
    const rcsf = e.target.closest("[data-rig-copy-slot-to-family]");
    if (rcsf && state.rigDraft) {
      const slotKey = rcsf.dataset.rigCopySlotToFamily,
        draft = state.rigDraft;
      if (!draft.id)
        return void setRigNotice(
          "err",
          "Save this rig before copying a slot to its family.",
        );
      const res = Actions.copySlotToFamily(draft.id, slotKey);
      return void setRigNotice(
        res.ok && res.count ? "ok" : "err",
        res.ok
          ? res.count
            ? "Copied " +
              RIG_SLOT_LABELS[slotKey] +
              " to " +
              res.count +
              " other variant" +
              (1 === res.count ? "" : "s") +
              " in " +
              draft.family +
              "."
            : res.skipped ? "No editable planning variants. Protected rigs were left unchanged." : "No other variants in this family yet."
          : res.error,
      );
    }
    const rasp = e.target.closest("[data-rig-apply-suggested-price]");
    if (rasp && state.rigDraft)
      return (
        (state.rigDraft.expectedSalePrice =
          parseFloat(rasp.dataset.rigApplySuggestedPrice) || 0),
        void render()
      );
    const rex = e.target.closest("[data-rig-export]");
    if (rex && state.rigDraft) {
      const txt = rigExportBuildText(state.rigDraft, rex.dataset.rigExport);
      if (txt) {
        rigCopyText(txt);
        return void setRigNotice(
          "ok",
          "ai" === rex.dataset.rigExport
            ? "AI REVIEW EXPORT COPIED."
            : "BUILD COPIED.",
        );
      }
    }
    const t = e.target.closest("[data-route]");
    if (t) return ((state.route = t.dataset.route), void render());
    const a = e.target.closest("[data-set-currency]");
    if (a)
      return (
        Store.setMeta({ displayCurrency: a.dataset.setCurrency }),
        void render()
      );
    const r = e.target.closest("[data-open-form]");
    if (r) {
      const e = r.dataset.prefillItem
        ? {
            inventoryItemId: r.dataset.prefillItem,
          }
        : null;
      return void openForm(r.dataset.openForm, null, e);
    }
    const n = e.target.closest("[data-open-entity]");
    if (n) {
      if ("project" === n.dataset.openEntity)
        return (
          (state.pbId = n.dataset.id),
          (state.route = "projectbuild"),
          void render()
        );
      return void openForm(n.dataset.openEntity, n.dataset.id);
    }
    const s = e.target.closest("[data-close-modal]");
    if (s && e.target === s) return void closeModal();
    const rr = e.target.closest("[data-reset-all]");
    if (rr)
      return void ("1" === rr.dataset.armed
        ? (localStorage.removeItem(STORAGE_KEY),
          localStorage.removeItem(LEGACY_STORAGE_KEY),
          (Store._data = null),
          Store.load(),
          (state.route = "dashboard"),
          render())
        : ((rr.dataset.armed = "1"),
          (rr.textContent = "CONFIRM — ERASE EVERYTHING?")));
    const l = e.target.closest("[data-confirm-delete]");
    if (l) {
      const [e, t] = l.dataset.confirmDelete.split(":");
      return void ("1" === l.dataset.armed
        ? performDelete(e, t)
        : ((l.dataset.armed = "1"), (l.textContent = "CONFIRM DELETE?")));
    }
    if (e.target.closest("[data-planner-new]"))
      return (
        (state.plannerDraft = newPlannerDraft(null)),
        (state.plannerPickerOpen = !1),
        void render()
      );
    const o = e.target.closest("[data-open-plan]");
    if (o)
      return (
        (state.plannerDraft = newPlannerDraft(
          Store.get("plans", o.dataset.openPlan),
        )),
        (state.plannerPickerOpen = !1),
        void render()
      );
    if (e.target.closest("[data-planner-back]"))
      return ((state.plannerDraft = null), void render());
    if (e.target.closest("[data-planner-save]")) {
      const e = state.plannerDraft;
      if (((e.name && e.name.trim()) || (e.name = "UNTITLED PLAN"), e.id))
        Store.update("plans", e.id, e);
      else {
        const t = Object.assign({}, e);
        delete t.id;
        const a = Store.insert("plans", t);
        e.id = a.id;
      }
      return ((state.plannerDraft = null), void render());
    }
    if (e.target.closest("[data-planner-convert]")) {
      const e = state.plannerDraft,
        t = e.items
          .filter((e) => "INVENTORY" === e.kind)
          .map((e) => e.inventoryItemId),
        a = e.items
          .filter((e) => "INVENTORY" !== e.kind)
          .reduce(
            (t, a) =>
              t + convert(a.cost || 0, a.currency || e.currency, e.currency),
            0,
          );
      return (
        Actions.addProject({
          name: e.name,
          startDate: todayISO(),
          completionDate: null,
          status: "PLANNING",
          currency: e.currency,
          componentIds: t,
          additionalCosts: a,
          estimatedMarketValue: e.estimatedSalePrice || 0,
          listingPrice: null,
          salePrice: null,
          notes:
            'Converted from Build Planner plan "' +
            e.name +
            '".' +
            (e.notes ? " " + e.notes : ""),
        }),
        (state.plannerDraft = null),
        (state.route = "projects"),
        void render()
      );
    }
    if (e.target.closest("[data-planner-toggle-picker]"))
      return (
        (state.plannerPickerOpen = !state.plannerPickerOpen),
        void render()
      );
    const i = e.target.closest("[data-planner-add-inventory-item]");
    if (i) {
      const e = Store.get("inventory", i.dataset.plannerAddInventoryItem);
      return (
        e &&
          state.plannerDraft.items.push({
            id: crypto.randomUUID(),
            kind: "INVENTORY",
            label: e.manufacturer + " " + e.model,
            category: e.category,
            inventoryItemId: e.id,
          }),
        void render()
      );
    }
    if (e.target.closest("[data-planner-add-planned]"))
      return (
        state.plannerDraft.items.push({
          id: crypto.randomUUID(),
          kind: "PLANNED",
          label: "New planned part",
          category: "OTHER",
          cost: 0,
          currency: state.plannerDraft.currency,
        }),
        void render()
      );
    if (e.target.closest("[data-planner-add-manual]"))
      return (
        state.plannerDraft.items.push({
          id: crypto.randomUUID(),
          kind: "MANUAL",
          label: "Misc cost",
          category: null,
          cost: 0,
          currency: state.plannerDraft.currency,
        }),
        void render()
      );
    const c = e.target.closest("[data-planner-remove-item]");
    if (c)
      return (
        (state.plannerDraft.items = state.plannerDraft.items.filter(
          (e) => e.id !== c.dataset.plannerRemoveItem,
        )),
        void render()
      );
    if (e.target.closest("[data-export-backup]")) return void exportBackup();
    const d = e.target.closest("[data-export-csv]");
    if (d) return void exportCSV(d.dataset.exportCsv);
    if (e.target.closest("[data-import-trigger]"))
      return void document.getElementById("import-file-input").click();
    if (e.target.closest("[data-import-cancel]"))
      return (
        (state.importPreview = null),
        (state.importArmed = !1),
        void render()
      );
    e.target.closest("[data-import-confirm]") &&
      (state.importArmed
        ? applyImport()
        : ((state.importArmed = !0), render()));
  }),
    e.addEventListener("change", (e) => {
      const invForm = e.target.closest('form[data-entity-form="inventory"]');
      if (invForm && ["category", "condition"].includes(e.target.name))
        syncInventoryFormIntel(invForm);
      const invRamField =
        invForm && e.target.closest("[data-inventory-ram-field]");
      if (invForm && invRamField) {
        markInventoryRamManual(invForm, invRamField);
        const f = invRamField.dataset.inventoryRamField;
        ([
          "totalCapacity",
          "configuration",
          "moduleCount",
          "moduleCapacity",
        ].includes(f) &&
          (syncInventoryRamConfigChoices(invForm, !1),
          syncInventoryRamModuleCapacity(invForm)),
          syncInventoryFormIntel(invForm));
      }
      const rsp = e.target.closest("input[data-rig-slot-field]");
      if (rsp && state.rigDraft) {
        const [k, f] = rsp.dataset.rigSlotField.split(".");
        if (rigPriceField(f)) {
          const slot = state.rigDraft.slots[k];
          return (
            slot && (slot[f] = displayValueToRsd(parseMoneyInput(rsp.value))),
            void render()
          );
        }
      }
      const rrf = e.target.closest("[data-rig-ram-field]");
      if (rrf && state.rigDraft && state.rigDraft.slots.RAM) {
        const slot = state.rigDraft.slots.RAM,
          field = rrf.dataset.rigRamField,
          nums = ["moduleCount", "perModuleCapacity", "speed", "casLatency"],
          bools = ["matchedKit", "rgb", "xmp", "expo"];
        let value = rrf.value;
        (nums.includes(field)
          ? (value = parseFloat(value) || 0)
          : bools.includes(field) &&
            (value =
              "" === value || "unknown" === value ? null : "true" === value),
          (slot.ram = slot.ram || {}),
          (slot.ram[field] = value),
          (slot.ram.totalCapacity =
            Number(slot.ram.moduleCount || 0) *
            Number(slot.ram.perModuleCapacity || 0)));
        return void render();
      }
      const rsm = e.target.closest("select[data-rig-slot-mode]");
      if (rsm && state.rigDraft) {
        const k = rsm.dataset.rigSlotMode,
          m = rsm.value;
        return (
          (state.rigDraft.slots[k] =
            "EMPTY" === m
              ? null
              : "INVENTORY" === m
                ? "RAM" === k
                  ? {
                      kind: "INVENTORY",
                      inventoryItemId: "",
                      ramModuleCount: 1,
                      ramInventoryItemIds: [],
                    }
                  : { kind: "INVENTORY", inventoryItemId: "" }
                : {
                    kind: "PLANNED",
                    catalogType:
                      ["CPU", "GPU", "MOBO", "RAM"].includes(k) ||
                      isStorageSlot(k)
                        ? k
                        : null,
                    label: "",
                    cost: 0,
                    originalPrice: 0,
                    currency: state.rigDraft.currency,
                    ram:
                      "RAM" === k
                        ? {
                            technology: "DDR4",
                            moduleCount: 2,
                            perModuleCapacity: 8,
                            totalCapacity: 16,
                            speed: 3200,
                            casLatency: 16,
                            voltage: "1.35V",
                            rgb: !1,
                            xmp: null,
                            notes: "",
                          }
                        : void 0,
                  }),
          void render()
        );
      }
      const rrc = e.target.closest("select[data-rig-ram-count]");
      if (rrc && state.rigDraft && state.rigDraft.slots.RAM) {
        const slot = state.rigDraft.slots.RAM,
          count = Math.max(1, Math.min(4, Number(rrc.value) || 1));
        slot.ramModuleCount = count;
        slot.ramInventoryItemIds = rigRamChoices(slot).slice(0, count);
        slot.inventoryItemId = slot.ramInventoryItemIds.find(Boolean) || "";
        return void render();
      }
      const rri = e.target.closest("select[data-rig-ram-item]");
      if (rri && state.rigDraft && state.rigDraft.slots.RAM) {
        const slot = state.rigDraft.slots.RAM,
          idx = Number(rri.dataset.rigRamItem) || 0,
          ids = rigRamChoices(slot),
          value = rri.value;
        if (value && ids.some((id, i) => i !== idx && id === value))
          return void render();
        ids[idx] = value;
        slot.ramInventoryItemIds = ids.slice(0, slot.ramModuleCount || 1);
        slot.inventoryItemId = slot.ramInventoryItemIds.find(Boolean) || "";
        return void render();
      }
      const rsi = e.target.closest("select[data-rig-slot-item]");
      if (rsi && state.rigDraft)
        return (
          (state.rigDraft.slots[rsi.dataset.rigSlotItem] = {
            kind: "INVENTORY",
            inventoryItemId: rsi.value,
          }),
          void render()
        );
      const rfl = e.target.closest("select[data-rig-field]");
      if (rfl && state.rigDraft)
        return (
          (state.rigDraft[rfl.dataset.rigField] = rfl.value),
          void render()
        );
      const rcp = e.target.closest("[data-rig-compare]");
      if (rcp) {
        const id = rcp.dataset.rigCompare,
          idx = state.rigCompareIds.indexOf(id);
        return (
          idx > -1
            ? state.rigCompareIds.splice(idx, 1)
            : state.rigCompareIds.push(id),
          void render()
        );
      }
      const t = e.target.closest("[data-filter]");
      if (t) return (setDeep(t.dataset.filter, t.value), void render());
      const a = e.target.closest("select[data-draft-field]");
      if (a && state.plannerDraft)
        return (
          setDeepOn(state.plannerDraft, a.dataset.draftField, a.value),
          void render()
        );
      const n = e.target.closest("[data-import-file]");
      if (n) {
        const e = n.files && n.files[0];
        return (e && readBackupFile(e), void (n.value = ""));
      }
    }),
    e.addEventListener("input", (e) => {
      const invForm = e.target.closest('form[data-entity-form="inventory"]');
      if (
        invForm &&
        [
          "manufacturer",
          "model",
          "catalogOverride",
          "driveHealthPercent",
        ].includes(e.target.name)
      )
        syncInventoryFormIntel(invForm);
      const invRamField =
        invForm && e.target.closest("[data-inventory-ram-field]");
      if (invForm && invRamField) {
        markInventoryRamManual(invForm, invRamField);
        const f = invRamField.dataset.inventoryRamField;
        ([
          "totalCapacity",
          "configuration",
          "moduleCount",
          "moduleCapacity",
        ].includes(f) &&
          (syncInventoryRamConfigChoices(invForm, !1),
          syncInventoryRamModuleCapacity(invForm)),
          syncInventoryFormIntel(invForm));
      }
      const ps = e.target.closest("input[data-part-search]");
      if (ps) {
        const wrap = ps.closest(".part-search-field"),
          res = wrap && wrap.querySelector("[data-part-search-results]"),
          q = ps.value,
          matches = catalogSearchAll(q);
        if (((window.__pnPartMatches = matches), res)) {
          if (!matches.length)
            return void ((res.style.display = "none"), (res.innerHTML = ""));
          res.style.display = "";
          res.innerHTML = matches
            .map(
              (m, i) =>
                '<button type="button" class="rig-catalog-option" data-part-search-pick="' +
                i +
                '"><span class="rig-option-name">' +
                escHtml(m.item.brand + " " + m.item.model) +
                '</span><span class="pn-result-badges"><span class="pn-result-rating pn-cat-label ' +
                categoryColorClass(m.cat) +
                '">' +
                m.cat +
                "</span></span></button>",
            )
            .join("");
        }
        return;
      }
      const t = e.target.closest("input[data-filter]");
      if (t) {
        setDeep(t.dataset.filter, t.value);
        return void renderDebounced('[data-filter="' + t.dataset.filter + '"]');
      }
      const rf = e.target.closest(
        "input[data-rig-field], textarea[data-rig-field]",
      );
      if (rf && state.rigDraft) {
        let v = rf.value;
        ("number" === rf.type ||
          [
            "expectedSalePrice",
            "estimatedMarketValue",
            "targetMarginPct",
          ].includes(rf.dataset.rigField)) &&
          (v = parseMoneyInput(v));
        const monetaryFields = ["expectedSalePrice", "estimatedMarketValue"];
        if (monetaryFields.includes(rf.dataset.rigField))
          v = displayValueToRsd(v);
        state.rigDraft[rf.dataset.rigField] = v;
        return void renderDebounced(
          '[data-rig-field="' + rf.dataset.rigField + '"]',
        );
      }
      const rci = e.target.closest("input[data-rig-catalog-item]");
      if (rci && state.rigDraft) {
        const k = rci.dataset.rigCatalogItem,
          cur = state.rigDraft.currency,
          slot = state.rigDraft.slots[k] || {
            kind: "PLANNED",
            catalogType: k,
            cost: 0,
            originalPrice: 0,
            currency: cur,
          };
        ((slot.kind = "PLANNED"),
          (slot.label = rci.value),
          (slot.catalogType = k));
        const match = catalogFind(k, rci.value);
        ((slot.catalogKey = match ? catalogKey(k, match) : null),
          (state.rigDraft.slots[k] = slot));
        return void renderDebounced('[data-rig-catalog-item="' + k + '"]');
      }
      const rsf = e.target.closest("input[data-rig-slot-field]");
      if (rsf && state.rigDraft) {
        const [k, f] = rsf.dataset.rigSlotField.split(".");
        let v = rsf.value;
        ["cost", "originalPrice"].includes(f) && (v = parseMoneyInput(v));
        if (["cost", "originalPrice"].includes(f)) v = displayValueToRsd(v);
        const slot = state.rigDraft.slots[k] || {
          kind: "PLANNED",
          label: "",
          cost: 0,
          originalPrice: 0,
          currency: state.rigDraft.currency,
        };
        ((slot[f] = v), (state.rigDraft.slots[k] = slot));
        if (rigPriceField(f)) return;
        return void renderDebounced(
          '[data-rig-slot-field="' + rsf.dataset.rigSlotField + '"]',
        );
      }
      const a = e.target.closest(
        "input[data-draft-field], textarea[data-draft-field]",
      );
      if (a && state.plannerDraft) {
        let e = a.value;
        ("number" === a.type && (e = "" === e ? null : parseFloat(e)),
          setDeepOn(state.plannerDraft, a.dataset.draftField, e));
        return void renderDebounced(
          '[data-draft-field="' + a.dataset.draftField + '"]',
        );
      }
    }),
    e.addEventListener("focusin", (e) => {
      const price = e.target.closest(".rig-price-input:not([readonly])");
      price && 0 === Number(price.value) && price.select();
      const catalogInput = e.target.closest("input[data-rig-catalog-item]");
      catalogInput && pnPositionCatalogDropdown(catalogInput);
    }),
    e.addEventListener("keydown", (e) => {
      const input = e.target.closest("input[data-rig-catalog-item]"),
        option = e.target.closest("[data-rig-catalog-choice]");
      if (input && ["ArrowDown", "Enter"].includes(e.key)) {
        const first = document.querySelector(
          '[data-rig-catalog-choice="' + input.dataset.rigCatalogItem + '"]',
        );
        if (first)
          return (
            e.preventDefault(),
            "Enter" === e.key ? first.click() : first.focus()
          );
      }
      if (
        option &&
        ["ArrowDown", "ArrowUp", "Enter", "Escape"].includes(e.key)
      ) {
        const options = Array.from(
            document.querySelectorAll(
              '[data-rig-catalog-choice="' +
                option.dataset.rigCatalogChoice +
                '"]',
            ),
          ),
          i = options.indexOf(option);
        if ((e.preventDefault(), "Enter" === e.key)) return option.click();
        if ("Escape" === e.key) {
          const field = document.querySelector(
            '[data-rig-catalog-item="' + option.dataset.rigCatalogChoice + '"]',
          );
          return void (field && field.focus());
        }
        const next =
          options[
            (i + ("ArrowDown" === e.key ? 1 : -1) + options.length) %
              options.length
          ];
        next && next.focus();
      }
    }),
    e.addEventListener("submit", (e) => {
      const t = e.target.closest("[data-entity-form]");
      t && (e.preventDefault(), handleFormSubmit(t));
    }));
});

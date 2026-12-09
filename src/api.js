// Cloudflare Worker Synthesis Client, 24-Entry LRU Cache, Voice Filter, Name Interpolator, and #v1= Share Codec.

import { filterReadingPayload } from "./voice-guard.js";

export const WORKER_ENDPOINT = "https://meridian-synth.meridian-almanac.workers.dev/v1/synthesize";
const LRU_STORAGE_KEY = "meridian_synth_lru_v2";
const MAX_LRU_ENTRIES = 24;

export function chartSystemCode(houseSystem) {
  if (houseSystem === "magi") return "m";
  if (houseSystem === "whole-sign") return "w";
  return "p";
}

// Build an anonymized geometry + typology payload (zero names, dates, or city strings)
export function buildProfileGeometryPayload(profile) {
  const isMagi = profile.effectiveHouseSystem === "magi";
  const bodies = {};
  for (const [k, item] of Object.entries(profile.items || {})) {
    if (!item) continue;
    bodies[k] = {
      sign: item.signName,
      deg: Math.round((item.lon % 30) * 10) / 10,
      ...(Number.isFinite(item.dec) ? { dec: Math.round(item.dec * 10) / 10 } : {}),
      ...(isMagi ? {} : { house: item.house }),
      rx: Boolean(item.rx)
    };
  }

  const helioBodies = {};
  if (isMagi && profile.helioItems) {
    for (const [k, hItem] of Object.entries(profile.helioItems)) {
      if (!hItem) continue;
      helioBodies[k] = {
        sign: hItem.signName,
        deg: Math.round((hItem.lon % 30) * 10) / 10,
        hlat: Math.round((hItem.hlat || 0) * 100) / 100
      };
    }
  }

  return {
    chartSystem: isMagi ? "magi" : profile.effectiveHouseSystem === "whole-sign" ? "whole-sign" : "placidus",
    timeUnknown: Boolean(profile.timeUnknown),
    houseSystem: profile.effectiveHouseSystem,
    mbti: profile.mbti || null,
    ennCore: profile.ennCore || null,
    ennWing: profile.ennWing || null,
    instinct: profile.instinct || null,
    bodies,
    ...(isMagi ? { helioBodies } : {}),
    houses: isMagi
      ? []
      : (profile.houses || []).map(h => ({
          num: h.num,
          sign: h.cuspSign.split(" ")[h.cuspSign.split(" ").length - 1],
          ruler: h.ruler,
          occupants: h.occupants
        })),
    patterns: (profile.patterns || []).slice(0, 4).map(p => ({
      id: p.id,
      kind: p.patternKind,
      name: p.name,
      nodes: p.nodes,
      subtitle: p.subtitle
    })),
    topAspects: (isMagi ? profile.magi?.geoAspects || [] : profile.aspects || []).slice(0, 10).map(a => ({
      a: a.a,
      b: a.b,
      type: a.type,
      orb: a.orbText
    })),
    ...(isMagi && profile.magi
      ? {
          magi: {
            parallels: (profile.magi.decAspects || []).slice(0, 8).map(d => ({
              a: d.a,
              b: d.b,
              type: d.type,
              orb: d.orbText
            })),
            helioAspects: (profile.magi.helioAspects || []).slice(0, 8).map(h => ({
              a: h.a,
              b: h.b,
              type: h.type,
              orb: h.orbText
            })),
            chironLinks: (profile.magi.chironLinks || []).slice(0, 6).map(c => ({
              partner: c.partnerId,
              type: c.type,
              dimension: c.dimension,
              orb: c.orbText
            })),
            saturnChecks: (profile.magi.saturnChecks || []).slice(0, 4).map(s => ({
              partner: s.partnerId,
              type: s.type,
              dimension: s.dimension,
              orb: s.orbText
            }))
          }
        }
      : {})
  };
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function readLruCache(key) {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(LRU_STORAGE_KEY);
    if (!raw) return null;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return null;
    const idx = list.findIndex(entry => entry && entry.k === key);
    if (idx === -1) return null;
    const hit = list[idx];
    // Refresh recency order
    list.splice(idx, 1);
    list.unshift(hit);
    try {
      localStorage.setItem(LRU_STORAGE_KEY, JSON.stringify(list));
    } catch (_e) { /* ignore quota */ }
    return hit.v || null;
  } catch (_e) {
    return null;
  }
}

function writeLruCache(key, data) {
  try {
    if (typeof localStorage === "undefined") return;
    let list = [];
    try {
      const raw = localStorage.getItem(LRU_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) list = parsed;
      }
    } catch (_e) {
      list = [];
    }
    list = list.filter(entry => entry && entry.k !== key);
    list.unshift({ k: key, v: data, t: Date.now() });
    if (list.length > MAX_LRU_ENTRIES) {
      list = list.slice(0, MAX_LRU_ENTRIES);
    }
    while (list.length > 0) {
      try {
        localStorage.setItem(LRU_STORAGE_KEY, JSON.stringify(list));
        break;
      } catch (_quotaErr) {
        list.pop();
      }
    }
  } catch (_e) {
    // Ignore private browsing / storage errors
  }
}

async function postWithTimeout(bodyObj, timeoutMs = 12000) {
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    return await fetch(WORKER_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(bodyObj),
      ...(ctrl ? { signal: ctrl.signal } : {})
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchPortraitSynthesis(profile) {
  if (!profile || profile.isTypologyOnly || !profile.items) {
    return { ok: false, reason: "typology_only" };
  }
  const geom = buildProfileGeometryPayload(profile);
  const cs = chartSystemCode(profile.effectiveHouseSystem);
  const hash = (await sha256Hex(JSON.stringify({ v: 2, scope: "portrait", cs, geom }))).slice(0, 32);
  const lruKey = `v2:portrait:${cs}:${hash}`;

  const cached = readLruCache(lruKey);
  if (cached) {
    const checked = filterReadingPayload(cached, { primaryKey: "overviewPortrait" });
    if (checked.ok && checked.sanitized) {
      return { ok: true, source: "local_cache", data: checked.sanitized };
    }
  }

  const resp = await postWithTimeout({
    scope: "portrait",
    chartSystem: geom.chartSystem,
    cacheKey: hash,
    profile: geom
  });
  if (!resp.ok) {
    return { ok: false, status: resp.status };
  }
  const json = await resp.json();
  if (!json || !json.ok || !json.data) {
    return { ok: false, reason: json?.reason || "unavailable" };
  }
  const checked = filterReadingPayload(json.data, { primaryKey: "overviewPortrait" });
  if (!checked.ok || !checked.sanitized) {
    return { ok: false, reason: "client_voice_rejected" };
  }
  writeLruCache(lruKey, checked.sanitized);
  return { ok: true, source: json.cached ? "kv_cache" : "gemini_live", data: checked.sanitized };
}

// Retain alias for compatibility
export const fetchProfileSynthesis = fetchPortraitSynthesis;

export async function fetchCoupleSynthesis(profileA, profileB, synastryBundle, magiCoupleBundle = null, relationshipContext = "romantic") {
  if (!profileA || !profileB || profileA.isTypologyOnly || profileB.isTypologyOnly || !profileA.items || !profileB.items) {
    return { ok: false, reason: "typology_only" };
  }
  const rc = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
  const geomA = buildProfileGeometryPayload(profileA);
  const geomB = buildProfileGeometryPayload(profileB);
  const isMagi = profileA.effectiveHouseSystem === "magi";
  const cs = chartSystemCode(profileA.effectiveHouseSystem);

  const synLinks = (synastryBundle?.synastryLinks || []).map(l => ({
    id: l.id,
    aNode: l.aNode,
    bNode: l.bNode,
    aspectType: l.aspectType,
    orb: l.orb
  }));

  const magiCouple = isMagi && magiCoupleBundle
    ? {
        chironLinks: (magiCoupleBundle.chironLinks || []).slice(0, 5).map(c => ({
          partner: c.partnerId,
          type: c.type,
          dimension: c.dimension,
          orb: c.orbText
        })),
        saturnChecks: (magiCoupleBundle.saturnChecks || []).slice(0, 4).map(s => ({
          partner: s.partnerId,
          type: s.type,
          dimension: s.dimension,
          orb: s.orbText
        })),
        polygons: [...(magiCoupleBundle.combinedGeoPolygons || []), ...(magiCoupleBundle.combinedHelioPolygons || [])]
          .slice(0, 4)
          .map(p => ({ kind: p.patternKind, frame: p.frame, avgOrb: p.avgOrb }))
      }
    : null;

  const payload = { v: 2, scope: "couple", cs, rc, geomA, geomB, synLinks, magiCouple };
  const hash = (await sha256Hex(JSON.stringify(payload))).slice(0, 32);
  const lruKey = `v2:couple:${cs}:${rc}:${hash}`;

  const cached = readLruCache(lruKey);
  if (cached) {
    const checked = filterReadingPayload(cached, { primaryKey: "overview" });
    if (checked.ok && checked.sanitized) {
      return { ok: true, source: "local_cache", data: checked.sanitized };
    }
  }

  const resp = await postWithTimeout({
    scope: "couple",
    chartSystem: geomA.chartSystem,
    relationshipContext: rc,
    cacheKey: hash,
    profileA: geomA,
    profileB: geomB,
    synLinks,
    ...(magiCouple ? { magiCouple } : {})
  });
  if (!resp.ok) {
    return { ok: false, status: resp.status };
  }
  const json = await resp.json();
  if (!json || !json.ok || !json.data) {
    return { ok: false, reason: json?.reason || "unavailable" };
  }
  const checked = filterReadingPayload(json.data, { primaryKey: "overview" });
  if (!checked.ok || !checked.sanitized) {
    return { ok: false, reason: "client_voice_rejected" };
  }
  writeLruCache(lruKey, checked.sanitized);
  return { ok: true, source: json.cached ? "kv_cache" : "gemini_live", data: checked.sanitized };
}

export function mergeAiPortraitData(profile, aiData) {
  if (!aiData || typeof aiData !== "object") return;
  if (typeof aiData.shortBadge === "string" && aiData.shortBadge.trim()) {
    profile.shortBadge = aiData.shortBadge;
  }
  if (Array.isArray(aiData.overviewPortrait) && aiData.overviewPortrait.length) {
    profile.overviewPortrait = aiData.overviewPortrait;
  }
  if (Array.isArray(aiData.magiOverview) && aiData.magiOverview.length && profile.magiReadings) {
    profile.magiReadings.overview = aiData.magiOverview;
  }
  if (aiData.items && typeof aiData.items === "object") {
    for (const [id, patch] of Object.entries(aiData.items)) {
      const target = id === "earth" && profile.helioItems?.earth ? profile.helioItems.earth : profile.items[id];
      if (!target || !patch) continue;
      if (typeof patch.summary === "string" && patch.summary) target.summary = patch.summary;
      if (Array.isArray(patch.astro) && patch.astro.length) target.astro = patch.astro;
      if (Array.isArray(patch.mbti) && patch.mbti.length) target.mbti = patch.mbti;
      if (Array.isArray(patch.enneagram) && patch.enneagram.length) target.enneagram = patch.enneagram;
    }
  }
  if (Array.isArray(aiData.wiringCards) && aiData.wiringCards.length) {
    const validCards = aiData.wiringCards.filter(c => c && c.title && c.detail);
    if (validCards.length >= 3) {
      profile.wiringCards = validCards.map(c => ({
        title: c.title,
        badge: c.badge || "Synthesis",
        fnCodes: Array.isArray(c.fnCodes) ? c.fnCodes : [],
        selectId: profile.items[c.selectId] || profile.patterns.some(p => p.id === c.selectId) || profile.houses.some(h => h.id === c.selectId)
          ? c.selectId
          : "sun",
        astroLink: c.astroLink || "",
        detail: c.detail
      }));
    }
  }
}

export const mergeAiProfileData = mergeAiPortraitData;

export function mergeAiCoupleData(profileA, profileB, synastryBundle, aiCouple, magiCoupleBundle = null) {
  if (!aiCouple || typeof aiCouple !== "object") return;
  if (Array.isArray(aiCouple.overview) && aiCouple.overview.length) {
    if (synastryBundle) synastryBundle.overview = aiCouple.overview;
    if (profileA?.relationshipMultisystem) profileA.relationshipMultisystem.overview = aiCouple.overview;
  }
  if (Array.isArray(aiCouple.magiCoupleOverview) && aiCouple.magiCoupleOverview.length && magiCoupleBundle?.readings) {
    magiCoupleBundle.readings.overview = aiCouple.magiCoupleOverview;
  }
  if (aiCouple.mirrorsA && typeof aiCouple.mirrorsA === "object") {
    for (const [id, txt] of Object.entries(aiCouple.mirrorsA)) {
      if (typeof txt !== "string" || !txt) continue;
      if (profileA.items[id]) profileA.items[id].partnerMirror = txt;
      if (id === "earth" && profileA.helioItems?.earth) profileA.helioItems.earth.partnerMirror = txt;
    }
  }
  if (aiCouple.mirrorsB && typeof aiCouple.mirrorsB === "object") {
    for (const [id, txt] of Object.entries(aiCouple.mirrorsB)) {
      if (typeof txt !== "string" || !txt) continue;
      if (profileB.items[id]) profileB.items[id].partnerMirror = txt;
      if (id === "earth" && profileB.helioItems?.earth) profileB.helioItems.earth.partnerMirror = txt;
    }
  }
  if (Array.isArray(aiCouple.synastryLinks) && synastryBundle?.synastryLinks) {
    for (const sPatch of aiCouple.synastryLinks) {
      if (!sPatch || !sPatch.id) continue;
      const target = synastryBundle.synastryLinks.find(s => s.id === sPatch.id);
      if (!target) continue;
      if (sPatch.tag) target.tag = sPatch.tag;
      if (sPatch.title) target.title = sPatch.title;
      if (sPatch.body) target.body = sPatch.body;
    }
  }
}

export function interpolateNames(text, selfName, partnerName) {
  return String(text || "")
    .replace(/\{\{PERSON_A\}\}/g, selfName || "Person 1")
    .replace(/\{\{PERSON_B\}\}/g, partnerName || "Person 2");
}

// Versioned #v1= base64url share link codec supporting Placidus ("p"), Whole-Sign ("w"), Magi ("m"),
// Relationship context ("r" romantic | "p" platonic | "w" professional), and birthSkipped ("bs").
function relContextCode(rc) {
  if (rc === "platonic") return "p";
  if (rc === "professional") return "w";
  return "r";
}

function decodeRelContextCode(c) {
  if (c === "p") return "platonic";
  if (c === "w") return "professional";
  return "romantic";
}

export function encodeShareFragment(mode, inputA, inputB, relationshipContext = "romantic") {
  const compact = {
    v: 1,
    m: mode === "couple" ? "c" : "s",
    ...(mode === "couple" ? { rc: relContextCode(relationshipContext) } : {}),
    a: packInput(inputA),
    ...(mode === "couple" && inputB ? { b: packInput(inputB) } : {})
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return `#v1=${b64}`;
}

export function decodeShareFragment(hashStr) {
  const raw = String(hashStr || "").replace(/^#/, "");
  if (!raw.startsWith("v1=")) return null;
  try {
    let b64 = raw.slice(3).replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || parsed.v !== 1 || !parsed.a) return null;
    return {
      mode: parsed.m === "c" && parsed.b ? "couple" : "solo",
      relationshipContext: decodeRelContextCode(parsed.rc),
      inputA: unpackInput(parsed.a, "Person 1"),
      inputB: parsed.b ? unpackInput(parsed.b, "Person 2") : null
    };
  } catch (_e) {
    return null;
  }
}

function packInput(inp) {
  const hasLatLon = inp.lat !== null && inp.lat !== undefined && inp.lon !== null && inp.lon !== undefined &&
    Number.isFinite(Number(inp.lat)) && Number.isFinite(Number(inp.lon));
  return {
    l: String(inp.label || "").slice(0, 32),
    bs: inp.birthSkipped ? 1 : 0,
    d: inp.birthSkipped ? "" : (inp.dateStr || ""),
    t: inp.birthSkipped || inp.timeUnknown ? "" : (inp.timeStr || ""),
    u: inp.timeUnknown ? 1 : 0,
    c: inp.birthSkipped ? "" : String(inp.cityLabel || "").slice(0, 60),
    la: !inp.birthSkipped && hasLatLon ? Number(Number(inp.lat).toFixed(4)) : null,
    lo: !inp.birthSkipped && hasLatLon ? Number(Number(inp.lon).toFixed(4)) : null,
    tz: inp.birthSkipped ? "" : (inp.ianaTz || ""),
    mo: !inp.birthSkipped && typeof inp.manualOffsetMinutes === "number" ? inp.manualOffsetMinutes : null,
    ...(!inp.birthSkipped && inp.manualTzCode ? { mtc: String(inp.manualTzCode).slice(0, 16) } : {}),
    hs: chartSystemCode(inp.houseSystem),
    mb: inp.mbti || "",
    ec: inp.ennCore || null,
    ew: inp.ennWing || "",
    in: inp.instinct || ""
  };
}

function unpackInput(p, fallbackLabel) {
  const birthSkipped = Boolean(p.bs);
  const hasCoords = !birthSkipped && p.la !== null && p.la !== undefined && p.lo !== null && p.lo !== undefined &&
    Number.isFinite(Number(p.la)) && Number.isFinite(Number(p.lo));
  const hsDecoded = p.hs === "m" ? "magi" : p.hs === "w" ? "whole-sign" : "placidus";
  return {
    isSample: false,
    birthSkipped,
    label: p.l || fallbackLabel,
    dateStr: birthSkipped ? "" : (/^\d{4}-\d{2}-\d{2}$/.test(p.d || "") ? p.d : "1990-06-15"),
    timeStr: birthSkipped ? "" : (p.t || ""),
    timeUnknown: Boolean(p.u),
    cityLabel: birthSkipped ? "" : (p.c || ""),
    cityResolved: Boolean(!birthSkipped && p.c && hasCoords),
    hasManualCoords: Boolean(!birthSkipped && !p.c && hasCoords),
    lat: hasCoords ? Number(p.la) : null,
    lon: hasCoords ? Number(p.lo) : null,
    ianaTz: birthSkipped ? "" : (p.tz || "UTC"),
    manualOffsetMinutes: !birthSkipped && typeof p.mo === "number" ? p.mo : null,
    manualTzCode: !birthSkipped && typeof p.mtc === "string" ? p.mtc : "",
    houseSystem: hsDecoded,
    mbti: p.mb || "",
    ennCore: p.ec ? Number(p.ec) : null,
    ennWing: p.ew || "",
    instinct: p.in || ""
  };
}

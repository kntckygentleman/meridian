// Cloudflare Worker Synthesis Client, Local Cache, Name Interpolator, and #v1= Share Codec.

export const WORKER_ENDPOINT = "https://meridian-synth.meridian-almanac.workers.dev/v1/synthesize";
const SYNTH_CACHE_PREFIX = "meridian_synth_v1:";

// Build an anonymized geometry + typology payload (zero names, dates, or city strings)
export function buildProfileGeometryPayload(profile) {
  const bodies = {};
  for (const [k, item] of Object.entries(profile.items)) {
    bodies[k] = {
      sign: item.signName,
      deg: Math.round((item.lon % 30) * 10) / 10,
      house: item.house,
      rx: Boolean(item.rx)
    };
  }
  return {
    timeUnknown: Boolean(profile.timeUnknown),
    houseSystem: profile.effectiveHouseSystem,
    mbti: profile.mbti || null,
    ennCore: profile.ennCore || null,
    ennWing: profile.ennWing || null,
    instinct: profile.instinct || null,
    bodies,
    houses: profile.houses.map(h => ({
      num: h.num,
      sign: h.cuspSign.split(" ")[h.cuspSign.split(" ").length - 1],
      ruler: h.ruler,
      occupants: h.occupants
    })),
    patterns: profile.patterns.map(p => ({
      id: p.id,
      kind: p.patternKind,
      name: p.name,
      nodes: p.nodes,
      subtitle: p.subtitle
    })),
    topAspects: profile.aspects.slice(0, 10).map(a => ({
      a: a.a,
      b: a.b,
      type: a.type,
      orb: a.orbText
    }))
  };
}

export async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuf))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function readLocalCache(key) {
  try {
    const raw = localStorage.getItem(SYNTH_CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch (_e) {
    return null;
  }
}

function writeLocalCache(key, data) {
  try {
    localStorage.setItem(SYNTH_CACHE_PREFIX + key, JSON.stringify(data));
  } catch (_e) {
    // Ignore storage quota overflow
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

export async function fetchProfileSynthesis(profile) {
  const geom = buildProfileGeometryPayload(profile);
  const hash = (await sha256Hex(JSON.stringify({ kind: "profile_v1", geom }))).slice(0, 32);
  const cached = readLocalCache(hash);
  if (cached) return { ok: true, source: "local_cache", data: cached };

  const resp = await postWithTimeout({ scope: "profile", cacheKey: hash, profile: geom });
  if (!resp.ok) {
    return { ok: false, status: resp.status };
  }
  const json = await resp.json();
  if (!json || !json.ok || !json.data) {
    return { ok: false, reason: json?.reason || "unavailable" };
  }
  writeLocalCache(hash, json.data);
  return { ok: true, source: json.cached ? "kv_cache" : "gemini_live", data: json.data };
}

export async function fetchCoupleSynthesis(profileA, profileB, synastryBundle) {
  const geomA = buildProfileGeometryPayload(profileA);
  const geomB = buildProfileGeometryPayload(profileB);
  const synLinks = (synastryBundle?.synastryLinks || []).map(l => ({
    id: l.id,
    aNode: l.aNode,
    bNode: l.bNode,
    aspectType: l.aspectType,
    orb: l.orb
  }));
  const payload = { kind: "couple_v1", geomA, geomB, synLinks };
  const hash = (await sha256Hex(JSON.stringify(payload))).slice(0, 32);
  const cached = readLocalCache(hash);
  if (cached) return { ok: true, source: "local_cache", data: cached };

  const resp = await postWithTimeout({ scope: "couple", cacheKey: hash, profileA: geomA, profileB: geomB, synLinks });
  if (!resp.ok) {
    return { ok: false, status: resp.status };
  }
  const json = await resp.json();
  if (!json || !json.ok || !json.data) {
    return { ok: false, reason: json?.reason || "unavailable" };
  }
  writeLocalCache(hash, json.data);
  return { ok: true, source: json.cached ? "kv_cache" : "gemini_live", data: json.data };
}

export function mergeAiProfileData(profile, aiData) {
  if (!aiData || typeof aiData !== "object") return;
  if (aiData.shortBadge && typeof aiData.shortBadge === "string") {
    profile.shortBadge = aiData.shortBadge;
  }
  if (aiData.items && typeof aiData.items === "object") {
    for (const [id, patch] of Object.entries(aiData.items)) {
      const target = profile.items[id];
      if (!target || !patch) continue;
      if (patch.summary) target.summary = patch.summary;
      if (Array.isArray(patch.astro) && patch.astro.length) target.astro = patch.astro;
      if (Array.isArray(patch.mbti) && patch.mbti.length) target.mbti = patch.mbti;
      if (Array.isArray(patch.enneagram) && patch.enneagram.length) target.enneagram = patch.enneagram;
    }
  }
  if (Array.isArray(aiData.houses)) {
    for (const hPatch of aiData.houses) {
      const target = profile.houses.find(h => h.num === hPatch.num);
      if (!target) continue;
      if (hPatch.summary) target.summary = hPatch.summary;
      if (Array.isArray(hPatch.astro) && hPatch.astro.length) target.astro = hPatch.astro;
      if (Array.isArray(hPatch.mbti) && hPatch.mbti.length) target.mbti = hPatch.mbti;
      if (Array.isArray(hPatch.enneagram) && hPatch.enneagram.length) target.enneagram = hPatch.enneagram;
    }
  }
  if (Array.isArray(aiData.patterns)) {
    for (const pPatch of aiData.patterns) {
      const target = profile.patterns.find(p => p.id === pPatch.id);
      if (!target) continue;
      if (pPatch.summary) target.summary = pPatch.summary;
      if (Array.isArray(pPatch.astro) && pPatch.astro.length) target.astro = pPatch.astro;
      if (Array.isArray(pPatch.mbti) && pPatch.mbti.length) target.mbti = pPatch.mbti;
      if (Array.isArray(pPatch.enneagram) && pPatch.enneagram.length) target.enneagram = pPatch.enneagram;
    }
  }
  if (Array.isArray(aiData.wiringCards) && aiData.wiringCards.length) {
    profile.wiringCards = aiData.wiringCards.map(c => ({
      title: c.title || "Cognitive Link",
      badge: c.badge || "Synthesis",
      selectId: profile.items[c.selectId] || profile.patterns.some(p => p.id === c.selectId) || profile.houses.some(h => h.id === c.selectId) ? c.selectId : "sun",
      astroLink: c.astroLink || "",
      detail: c.detail || ""
    }));
  }
}

export function mergeAiCoupleData(profileA, profileB, synastryBundle, aiCouple) {
  if (!aiCouple || typeof aiCouple !== "object") return;
  if (aiCouple.mirrorsA && typeof aiCouple.mirrorsA === "object") {
    for (const [id, txt] of Object.entries(aiCouple.mirrorsA)) {
      if (profileA.items[id] && txt) profileA.items[id].partnerMirror = txt;
      const hA = profileA.houses.find(h => h.id === id);
      if (hA && txt) hA.partnerMirror = txt;
      const pA = profileA.patterns.find(p => p.id === id);
      if (pA && txt) pA.partnerMirror = txt;
    }
  }
  if (aiCouple.mirrorsB && typeof aiCouple.mirrorsB === "object") {
    for (const [id, txt] of Object.entries(aiCouple.mirrorsB)) {
      if (profileB.items[id] && txt) profileB.items[id].partnerMirror = txt;
      const hB = profileB.houses.find(h => h.id === id);
      if (hB && txt) hB.partnerMirror = txt;
      const pB = profileB.patterns.find(p => p.id === id);
      if (pB && txt) pB.partnerMirror = txt;
    }
  }
  if (Array.isArray(aiCouple.synastryLinks) && synastryBundle?.synastryLinks) {
    for (const sPatch of aiCouple.synastryLinks) {
      const target = synastryBundle.synastryLinks.find(s => s.id === sPatch.id);
      if (!target) continue;
      if (sPatch.tag) target.tag = sPatch.tag;
      if (sPatch.title) target.title = sPatch.title;
      if (sPatch.body) target.body = sPatch.body;
    }
  }
}

// Local display-name interpolation so names never cross the wire
export function interpolateNames(text, selfName, partnerName) {
  return String(text || "")
    .replace(/\{\{PERSON_A\}\}/g, selfName || "Person 1")
    .replace(/\{\{PERSON_B\}\}/g, partnerName || "Person 2");
}

// Versioned #v1= base64url share link codec (opt-in only)
export function encodeShareFragment(mode, inputA, inputB) {
  const compact = {
    v: 1,
    m: mode === "couple" ? "c" : "s",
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
    d: inp.dateStr,
    t: inp.timeUnknown ? "" : (inp.timeStr || ""),
    u: inp.timeUnknown ? 1 : 0,
    c: String(inp.cityLabel || "").slice(0, 60),
    la: hasLatLon ? Number(Number(inp.lat).toFixed(4)) : null,
    lo: hasLatLon ? Number(Number(inp.lon).toFixed(4)) : null,
    tz: inp.ianaTz || "",
    mo: typeof inp.manualOffsetMinutes === "number" ? inp.manualOffsetMinutes : null,
    hs: inp.houseSystem === "whole-sign" ? "w" : "p",
    mb: inp.mbti || "",
    ec: inp.ennCore || null,
    ew: inp.ennWing || "",
    in: inp.instinct || ""
  };
}

function unpackInput(p, fallbackLabel) {
  const hasCoords = p.la !== null && p.la !== undefined && p.lo !== null && p.lo !== undefined &&
    Number.isFinite(Number(p.la)) && Number.isFinite(Number(p.lo));
  return {
    isSample: false,
    label: p.l || fallbackLabel,
    dateStr: /^\d{4}-\d{2}-\d{2}$/.test(p.d || "") ? p.d : "1990-06-15",
    timeStr: p.t || "",
    timeUnknown: Boolean(p.u),
    cityLabel: p.c || "",
    cityResolved: Boolean(p.c && hasCoords),
    hasManualCoords: Boolean(!p.c && hasCoords),
    lat: hasCoords ? Number(p.la) : null,
    lon: hasCoords ? Number(p.lo) : null,
    ianaTz: p.tz || "UTC",
    manualOffsetMinutes: typeof p.mo === "number" ? p.mo : null,
    houseSystem: p.hs === "w" ? "whole-sign" : "placidus",
    mbti: p.mb || "",
    ennCore: p.ec ? Number(p.ec) : null,
    ennWing: p.ew || "",
    instinct: p.in || ""
  };
}

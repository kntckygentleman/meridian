// Centralized Meridian v2 State, Lazy City-Index Loader, Selection Remapper, Passport Sync, and Astronomical Profile Builder.

import { computeBodies, computeHelioBodies, resolveBirthUtc } from "./ephemeris.js";
import { computeAnglesAndHouses } from "./houses.js";
import { buildMagiProfileAnalysis } from "./magi.js";
import {
  createEmptyInputDraft,
  createEmptyProvenance,
  hasValidBirthInput,
  normalizeRelationshipContext,
  savePassportToStorage
} from "./passport.js";
import { computeNatalAspects, detectSignaturePatterns } from "./patterns.js";
import { formatLocalIsoDate } from "./transits.js";
import { describeDriveHeadline, describeMindHeadline, describeTypologyBadge } from "./typology.js";

export const STORAGE_KEY = "meridian_almanac_state_v2";
export const LEGACY_STORAGE_KEY = "meridian_almanac_state_v1";

export const appData = {
  chironTable: null,
  cities: [],
  citiesLoaded: false,
  citiesLoadingPromise: null,
  samples: null
};

export const state = {
  viewMode: "almanac", // "almanac" | "onboarding"
  mode: "solo", // "solo" | "couple"
  relationshipContext: "romantic", // "romantic" | "platonic" | "professional"
  activeSlot: "a", // "a" | "b"
  isSamplePreview: true,
  isSharedPreview: false,
  tab: "wheel", // "wheel" | "transits" | "wiring" | "houses" | "synastry"
  selectedId: "sun",
  magiFrame: "geo", // "geo" | "helio"
  pickerGroup: "planets", // "planets" | "houses" | "patterns"
  aspectFilter: "patterns", // "patterns" | "all" | "selected" | "hide"
  showWheelOptions: false,
  showAllTransits: false,
  showSystemInfo: false,
  synastryId: "syn-1",
  showKey: false,
  theme: "night",
  synthStatus: "ready", // "ready" | "weaving" | "ai_live" | "baseline"
  transitDateStr: formatLocalIsoDate(new Date()),
  transitUseNow: true,
  transitCoupleSlot: "a", // "a" | "b" | "shared"
  transitsA: null,
  transitsB: null,
  inputA: null,
  inputB: null,
  savedPeople: [],
  activePersonId: null,
  provenanceA: createEmptyProvenance(),
  provenanceB: createEmptyProvenance(),
  transitShowTechnical: false,
  profileA: null,
  profileB: null,
  synastry: null,
  magiCouple: null,
  selfCrossKeyA: "",
  selfCrossKeyB: "",
  relCrossKeyA: "",
  relCrossKeyB: "",
  modalOpen: false,
  modalMode: "solo",
  modalSlot: "a",
  modalPersonId: null,
  modalRelationshipContext: "romantic",
  modalProvB: createEmptyProvenance(),
  draftA: null,
  draftB: null,
  modalError: "",
  showMbtiHelper: false,
  showManualTzOverride: false,
  finderPerceiving: "Ne",
  finderJudging: "Ti",
  cityDropdownMatches: [],
  cityHighlightIdx: 0,
  onboarding: {
    step: "welcome", // "welcome" | "rel_context" | "name" | "birth_date" | "birth_time" | "birth_city" | "lens" | "mbti" | "enneagram" | "instinct" | "summary"
    mode: "solo", // "solo" | "couple"
    relationshipContext: "romantic",
    slot: "a", // "a" | "b"
    editingPersonId: null,
    subMode: "choose", // "choose" | "quiz" | "result" | "manual"
    draftA: null,
    draftB: null,
    provA: createEmptyProvenance(),
    provB: createEmptyProvenance(),
    quizCursor: 0,
    quizAnswers: {},
    tiebreakerQuestion: null,
    wingCursor: 0,
    wingCore: null,
    wingAnswers: {},
    quizResult: null,
    selectedManualCore: null,
    error: "",
    showManualTz: false,
    returnView: "almanac"
  }
};

export function cleanBlankDraft() {
  return createEmptyInputDraft();
}

// Lazy-fetch 32,500-city GeoNames index ONLY when needed (or resolve synchronously from offline bundle)
export async function ensureCitiesLoaded() {
  if (appData.citiesLoaded) return appData.cities;
  const preloadedCities = globalThis.__PRELOADED_DATA__?.cities;
  if (Array.isArray(preloadedCities) && preloadedCities.length > 0) {
    appData.cities = preloadedCities;
    appData.citiesLoaded = true;
    return appData.cities;
  }
  const citiesTag = typeof document !== "undefined" ? document.getElementById("preloadedCities") : null;
  if (citiesTag && citiesTag.textContent) {
    try {
      const parsed = JSON.parse(citiesTag.textContent);
      if (Array.isArray(parsed) && parsed.length > 0) {
        appData.cities = parsed;
        appData.citiesLoaded = true;
        return appData.cities;
      }
    } catch (_e) { /* fall back to fetch */ }
  }
  if (appData.citiesLoadingPromise) return appData.citiesLoadingPromise;
  appData.citiesLoadingPromise = fetch("./data/cities.json")
    .then(r => r.json())
    .then(json => {
      appData.cities = json.cities || [];
      appData.citiesLoaded = true;
      return appData.cities;
    })
    .catch(() => {
      appData.citiesLoadingPromise = null;
      return [];
    });
  return appData.citiesLoadingPromise;
}

export function resolveDisplayLabel(rawInput, mode, slot) {
  const trimmed = String(rawInput?.label || "").trim();
  if (trimmed) return trimmed;
  if (mode === "solo") return "Your Profile";
  return slot === "b" ? "Person 2" : "Person 1";
}

export function formatFriendlyDate(dateStr) {
  const [y, m, d] = String(dateStr || "").split("-").map(Number);
  if (!y || !m || !d) return dateStr || "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[(m - 1) % 12]} ${d}, ${y}`;
}

export function formatFriendlyTime(timeStr) {
  if (!timeStr || !/^\d{1,2}:\d{2}$/.test(timeStr.trim())) return timeStr || "";
  const [hRaw, mRaw] = timeStr.trim().split(":").map(Number);
  const suffix = hRaw >= 12 ? "PM" : "AM";
  const h12 = hRaw % 12 || 12;
  return `${h12}:${String(mRaw).padStart(2, "0")} ${suffix}`;
}

// Deterministic selection remapping across Placidus / Whole-Sign / Magi and Geo <-> Helio transitions
export function remapSelectionForModeChange(selectedId, nextHouseSystem, nextMagiFrame, profile = null) {
  if (!profile || profile.isTypologyOnly) return "sun";
  const isMagi = nextHouseSystem === "magi";
  const isHelio = isMagi && nextMagiFrame === "helio";
  let nextId = selectedId || "sun";

  if (isMagi) {
    if (nextId === "asc" || nextId === "mc" || nextId.startsWith("house-") || nextId.startsWith("pattern-")) {
      nextId = isHelio ? "earth" : "sun";
    }
    if (isHelio) {
      if (nextId === "sun" || nextId === "moon") nextId = "earth";
      if (nextId.startsWith("magi-geo-poly-")) {
        nextId = profile?.magi?.helioPolygons?.[0]?.id || "earth";
      }
    } else {
      if (nextId === "earth") nextId = "sun";
      if (nextId.startsWith("magi-helio-poly-")) {
        nextId = profile?.magi?.geoPolygons?.[0]?.id || "sun";
      }
    }
  } else {
    if (nextId === "earth" || nextId.startsWith("magi-")) {
      nextId = "sun";
    }
  }

  return nextId;
}

export function buildAstronomicalProfile(id, rawInput, mode, chironTable = appData.chironTable) {
  // Handle Personality-Only profile when Birth Chart was intentionally skipped
  if (rawInput?.birthSkipped || !hasValidBirthInput(rawInput)) {
    return {
      id,
      isSample: Boolean(rawInput?.isSample),
      isTypologyOnly: true,
      birthSkipped: true,
      name: resolveDisplayLabel(rawInput, mode, id),
      shortBadge: describeTypologyBadge(rawInput?.mbti, rawInput?.ennCore, rawInput?.ennWing, rawInput?.instinct),
      birth: "Personality & Motivation Profile (Birth Sky Skipped)",
      utcDate: null,
      timeUnknown: true,
      requestedHouseSystem: "placidus",
      effectiveHouseSystem: "placidus",
      mbti: rawInput?.mbti || "",
      ennCore: rawInput?.ennCore ? Number(rawInput.ennCore) : null,
      ennWing: rawInput?.ennWing || "",
      instinct: rawInput?.instinct || "",
      mindHeadline: describeMindHeadline(rawInput?.mbti),
      driveHeadline: describeDriveHeadline(rawInput?.ennCore, rawInput?.ennWing, rawInput?.instinct),
      ascDeg: 0,
      mcDeg: 0,
      cusps: null,
      items: null,
      helioItems: null,
      houses: [],
      aspects: [],
      patterns: [],
      magi: null,
      magiReadings: null,
      multisystem: null,
      relationshipMultisystem: null,
      overviewPortrait: [],
      habitMap: [],
      wiringCards: []
    };
  }

  const Astronomy = globalThis.Astronomy || window.Astronomy;
  const resolved = resolveBirthUtc({
    dateStr: rawInput.dateStr,
    timeStr: rawInput.timeStr,
    timeUnknown: rawInput.timeUnknown,
    ianaTz: rawInput.ianaTz,
    manualOffsetMinutes: rawInput.manualOffsetMinutes,
    manualTzCode: rawInput.manualTzCode || ""
  });

  const bodies = computeBodies(Astronomy, resolved.utcDate, chironTable);
  const helioItems = computeHelioBodies(Astronomy, resolved.utcDate, chironTable, bodies);

  const requestedSys = rawInput.houseSystem || "placidus";
  const houseBundle = computeAnglesAndHouses(Astronomy, resolved.utcDate, {
    latDeg: Number(rawInput.lat) || 0,
    lonEastDeg: Number(rawInput.lon) || 0,
    houseSystem: requestedSys,
    timeUnknown: Boolean(rawInput.timeUnknown),
    bodies
  });

  const items = {
    ...bodies,
    ...(houseBundle.ascItem ? { asc: houseBundle.ascItem, mc: houseBundle.mcItem } : {})
  };

  const aspects = computeNatalAspects(items);
  const magi = buildMagiProfileAnalysis(bodies, helioItems, { timeUnknown: Boolean(rawInput.timeUnknown) });
  const patterns = houseBundle.effectiveHouseSystem === "magi"
    ? magi.geoPolygons
    : detectSignaturePatterns(items, houseBundle.houses, aspects);

  const dateFmt = formatFriendlyDate(rawInput.dateStr);
  const birthParts = [`Born ${dateFmt}`];
  if (rawInput.timeUnknown) {
    birthParts.push(
      houseBundle.effectiveHouseSystem === "magi"
        ? "Magi Geometry (local noon; 10/10 helio & 10/11 geo exact)"
        : "Solar Whole-Sign Chart (birth time omitted)"
    );
    if (rawInput.cityLabel) birthParts.push(rawInput.cityLabel);
  } else {
    birthParts.push(`at ${formatFriendlyTime(rawInput.timeStr)} (${resolved.shortTzTag || resolved.offsetLabel})`);
    if (rawInput.cityLabel) {
      birthParts.push(rawInput.cityLabel);
    } else if (Number.isFinite(Number(rawInput.lat)) && Number.isFinite(Number(rawInput.lon))) {
      birthParts.push(`${Number(rawInput.lat).toFixed(2)}\u00B0, ${Number(rawInput.lon).toFixed(2)}\u00B0`);
    }
  }

  return {
    id,
    isSample: Boolean(rawInput.isSample),
    isTypologyOnly: false,
    birthSkipped: false,
    name: resolveDisplayLabel(rawInput, mode, id),
    shortBadge: describeTypologyBadge(rawInput.mbti, rawInput.ennCore, rawInput.ennWing, rawInput.instinct),
    birth: birthParts.join(" \u00B7 "),
    utcDate: resolved.utcDate,
    timeUnknown: Boolean(rawInput.timeUnknown),
    requestedHouseSystem: requestedSys,
    effectiveHouseSystem: houseBundle.effectiveHouseSystem,
    mbti: rawInput.mbti || "",
    ennCore: rawInput.ennCore ? Number(rawInput.ennCore) : null,
    ennWing: rawInput.ennWing || "",
    instinct: rawInput.instinct || "",
    mindHeadline: describeMindHeadline(rawInput.mbti),
    driveHeadline: describeDriveHeadline(rawInput.ennCore, rawInput.ennWing, rawInput.instinct),
    ascDeg: houseBundle.ascDeg,
    mcDeg: houseBundle.mcDeg,
    cusps: houseBundle.cusps,
    items,
    helioItems,
    houses: houseBundle.houses,
    aspects,
    patterns,
    magi,
    magiReadings: null,
    multisystem: null,
    relationshipMultisystem: null,
    overviewPortrait: [],
    habitMap: [],
    wiringCards: []
  };
}

export function persistState() {
  state.relationshipContext = normalizeRelationshipContext(state.relationshipContext);
  if (state.isSamplePreview || state.isSharedPreview) return;
  savePassportToStorage({
    mode: state.mode,
    relationshipContext: state.relationshipContext,
    theme: state.theme,
    inputA: state.inputA,
    inputB: state.inputB,
    provenanceA: state.provenanceA,
    provenanceB: state.provenanceB,
    savedPeople: state.savedPeople,
    activePersonId: state.activePersonId
  });
}

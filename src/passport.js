// Future-Account-Ready ProfilePassport Schema (meridian_passport_v1) + Migration from v2 Storage + Safe JSON Backup Codec.

import { ENNEAGRAM_CORES, INSTINCT_STACKS, MBTI_TYPES, RELATIONSHIP_CONTEXTS } from "./typology.js";

export const PASSPORT_STORAGE_KEY = "meridian_passport_v1";
export const LEGACY_V2_STORAGE_KEY = "meridian_almanac_state_v2";

export function normalizeRelationshipContext(raw) {
  if (raw === "platonic" || raw === "professional" || raw === "romantic") return raw;
  return "romantic";
}

export function createEmptyProvenance() {
  return {
    mbti: "unset",
    enneagram: "unset",
    wing: "unset",
    instinct: "unset"
  };
}

export function createEmptyInputDraft() {
  return {
    isSample: false,
    birthSkipped: false,
    label: "",
    dateStr: "",
    timeStr: "",
    timeUnknown: false,
    cityLabel: "",
    cityResolved: false,
    hasManualCoords: false,
    lat: null,
    lon: null,
    ianaTz: "",
    manualOffsetMinutes: null,
    manualTzCode: "",
    houseSystem: "placidus",
    mbti: "",
    ennCore: null,
    ennWing: "",
    instinct: ""
  };
}

export function sanitizeInputDraft(raw) {
  const base = createEmptyInputDraft();
  if (!raw || typeof raw !== "object") return base;

  const dateOk = typeof raw.dateStr === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.dateStr);
  const year = dateOk ? Number(raw.dateStr.slice(0, 4)) : null;
  const validYear = year !== null && year >= 1920 && year <= 2035;

  const latNum = raw.lat !== null && raw.lat !== undefined && raw.lat !== "" ? Number(raw.lat) : null;
  const lonNum = raw.lon !== null && raw.lon !== undefined && raw.lon !== "" ? Number(raw.lon) : null;
  const coordsOk = Number.isFinite(latNum) && Number.isFinite(lonNum) &&
    latNum >= -89.5 && latNum <= 89.5 && lonNum >= -180 && lonNum <= 180;

  const hs = raw.houseSystem === "magi" || raw.houseSystem === "whole-sign" ? raw.houseSystem : "placidus";
  const mbti = typeof raw.mbti === "string" && MBTI_TYPES[raw.mbti] ? raw.mbti : "";
  const ennCore = raw.ennCore && ENNEAGRAM_CORES[Number(raw.ennCore)] ? Number(raw.ennCore) : null;
  const validWings = ennCore ? ENNEAGRAM_CORES[ennCore].wings : [];
  const ennWing = typeof raw.ennWing === "string" && validWings.includes(raw.ennWing) ? raw.ennWing : "";
  const instinct = typeof raw.instinct === "string" && INSTINCT_STACKS[raw.instinct] ? raw.instinct : "";

  return {
    isSample: Boolean(raw.isSample),
    birthSkipped: Boolean(raw.birthSkipped),
    label: String(raw.label || "").trim().slice(0, 32),
    dateStr: validYear ? raw.dateStr : "",
    timeStr: typeof raw.timeStr === "string" && /^\d{1,2}:\d{2}$/.test(raw.timeStr.trim()) ? raw.timeStr.trim() : "",
    timeUnknown: Boolean(raw.timeUnknown),
    cityLabel: String(raw.cityLabel || "").slice(0, 80),
    cityResolved: Boolean(raw.cityResolved && coordsOk),
    hasManualCoords: Boolean(raw.hasManualCoords && coordsOk),
    lat: coordsOk ? latNum : null,
    lon: coordsOk ? lonNum : null,
    ianaTz: String(raw.ianaTz || "").slice(0, 64),
    manualOffsetMinutes: typeof raw.manualOffsetMinutes === "number" && Number.isFinite(raw.manualOffsetMinutes)
      ? raw.manualOffsetMinutes
      : null,
    manualTzCode: String(raw.manualTzCode || "").slice(0, 20),
    houseSystem: hs,
    mbti,
    ennCore,
    ennWing,
    instinct
  };
}

export function sanitizeProvenance(raw, inp) {
  const out = createEmptyProvenance();
  const validStates = new Set(["manual", "assessed", "skipped", "unset"]);
  if (raw && typeof raw === "object") {
    for (const key of ["mbti", "enneagram", "wing", "instinct"]) {
      if (validStates.has(raw[key])) out[key] = raw[key];
    }
  }
  if (inp) {
    if (inp.mbti && out.mbti === "unset") out.mbti = "manual";
    if (inp.ennCore && out.enneagram === "unset") out.enneagram = "manual";
    if (inp.ennWing && out.wing === "unset") out.wing = "manual";
    if (inp.instinct && out.instinct === "unset") out.instinct = "manual";
  }
  return out;
}

export function hasValidBirthInput(inp) {
  if (!inp || inp.birthSkipped) return false;
  if (!inp.dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(inp.dateStr)) return false;
  const year = Number(inp.dateStr.slice(0, 4));
  return year >= 1920 && year <= 2035;
}

export function hasAtLeastOneActiveMetric(inp) {
  if (!inp) return false;
  if (hasValidBirthInput(inp)) return true;
  if (inp.mbti && MBTI_TYPES[inp.mbti]) return true;
  if (inp.ennCore && ENNEAGRAM_CORES[inp.ennCore]) return true;
  if (inp.instinct && INSTINCT_STACKS[inp.instinct]) return true;
  return false;
}

export function loadSavedPassport() {
  if (typeof localStorage === "undefined") return null;

  try {
    const rawV1 = localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1);
      if (parsed && parsed.primary && !parsed.primary.isSample && hasAtLeastOneActiveMetric(parsed.primary)) {
        const cleanA = sanitizeInputDraft(parsed.primary);
        const cleanB = parsed.partner && !parsed.partner.isSample && hasAtLeastOneActiveMetric(parsed.partner)
          ? sanitizeInputDraft(parsed.partner)
          : null;
        return {
          schemaVersion: 1,
          mode: parsed.mode === "couple" && cleanB ? "couple" : "solo",
          relationshipContext: normalizeRelationshipContext(parsed.relationshipContext),
          theme: parsed.theme === "parchment" ? "parchment" : "night",
          inputA: cleanA,
          inputB: cleanB,
          provenanceA: sanitizeProvenance(parsed.provenanceA, cleanA),
          provenanceB: sanitizeProvenance(parsed.provenanceB, cleanB)
        };
      }
    }
  } catch (_e) { /* fall through to v2 migration */ }

  try {
    const rawV2 = localStorage.getItem(LEGACY_V2_STORAGE_KEY);
    if (rawV2) {
      const saved = JSON.parse(rawV2);
      if (saved && saved.inputA && !saved.inputA.isSample && hasAtLeastOneActiveMetric(saved.inputA)) {
        const cleanA = sanitizeInputDraft(saved.inputA);
        const cleanB = saved.inputB && !saved.inputB.isSample && hasAtLeastOneActiveMetric(saved.inputB)
          ? sanitizeInputDraft(saved.inputB)
          : null;
        return {
          schemaVersion: 1,
          mode: saved.mode === "couple" && cleanB ? "couple" : "solo",
          relationshipContext: normalizeRelationshipContext(saved.relationshipContext),
          theme: saved.theme === "parchment" ? "parchment" : "night",
          inputA: cleanA,
          inputB: cleanB,
          provenanceA: sanitizeProvenance(saved.provenanceA, cleanA),
          provenanceB: sanitizeProvenance(saved.provenanceB, cleanB)
        };
      }
    }
  } catch (_e) { /* ignore malformed storage */ }

  return null;
}

export function savePassportToStorage({ mode, relationshipContext, theme, inputA, inputB, provenanceA, provenanceB }) {
  if (typeof localStorage === "undefined") return;
  if (!inputA || inputA.isSample) return;

  const cleanB = inputB && !inputB.isSample ? inputB : null;
  const relCtx = normalizeRelationshipContext(relationshipContext);
  const safeTheme = theme === "parchment" ? "parchment" : "night";

  const passportDoc = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    mode: mode === "couple" && cleanB ? "couple" : "solo",
    relationshipContext: relCtx,
    theme: safeTheme,
    primary: inputA,
    partner: cleanB,
    provenanceA: sanitizeProvenance(provenanceA, inputA),
    provenanceB: sanitizeProvenance(provenanceB, cleanB)
  };

  try {
    localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(passportDoc));
    localStorage.setItem(
      LEGACY_V2_STORAGE_KEY,
      JSON.stringify({
        mode: passportDoc.mode,
        relationshipContext: relCtx,
        theme: safeTheme,
        inputA,
        inputB: cleanB
      })
    );
  } catch (_e) {
    // Ignore storage quota / private browsing restrictions
  }
}

export function serializePassportBackup({ mode, relationshipContext, theme, inputA, inputB, provenanceA, provenanceB }) {
  return JSON.stringify(
    {
      meridianPassportVersion: 1,
      exportedAt: new Date().toISOString(),
      mode: mode === "couple" && inputB && !inputB.isSample ? "couple" : "solo",
      relationshipContext: RELATIONSHIP_CONTEXTS[normalizeRelationshipContext(relationshipContext)].id,
      theme: theme === "parchment" ? "parchment" : "night",
      primary: sanitizeInputDraft(inputA),
      partner: inputB && !inputB.isSample ? sanitizeInputDraft(inputB) : null,
      provenanceA: sanitizeProvenance(provenanceA, inputA),
      provenanceB: sanitizeProvenance(provenanceB, inputB)
    },
    null,
    2
  );
}

export function parsePassportBackup(rawText) {
  if (typeof rawText !== "string" || rawText.length > 50000) {
    return { ok: false, error: "Backup file is empty or exceeds the maximum safe size." };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (_e) {
    return { ok: false, error: "Could not read JSON in that backup file." };
  }
  if (!parsed || typeof parsed !== "object" || !parsed.primary || typeof parsed.primary !== "object") {
    return { ok: false, error: "This file does not contain a valid Meridian Profile Passport." };
  }
  const cleanA = sanitizeInputDraft(parsed.primary);
  cleanA.isSample = false;
  if (!hasAtLeastOneActiveMetric(cleanA)) {
    return { ok: false, error: "Passport backup contains no active birth date or personality metric." };
  }
  const cleanB = parsed.partner && typeof parsed.partner === "object" ? sanitizeInputDraft(parsed.partner) : null;
  if (cleanB) cleanB.isSample = false;
  const validB = cleanB && hasAtLeastOneActiveMetric(cleanB) ? cleanB : null;

  return {
    ok: true,
    passport: {
      mode: parsed.mode === "couple" && validB ? "couple" : "solo",
      relationshipContext: normalizeRelationshipContext(parsed.relationshipContext),
      theme: parsed.theme === "parchment" ? "parchment" : "night",
      inputA: cleanA,
      inputB: validB,
      provenanceA: sanitizeProvenance(parsed.provenanceA, cleanA),
      provenanceB: sanitizeProvenance(parsed.provenanceB, validB)
    }
  };
}

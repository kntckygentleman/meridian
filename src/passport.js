// ProfilePassport Schema (v2 Multi-Person Roster + v1/legacy Migration + Safe JSON Backup Codec).

import { ENNEAGRAM_CORES, INSTINCT_STACKS, MBTI_TYPES, RELATIONSHIP_CONTEXTS } from "./typology.js";

export const PASSPORT_STORAGE_KEY = "meridian_passport_v1";
export const LEGACY_V2_STORAGE_KEY = "meridian_almanac_state_v2";
export const MAX_SAVED_PEOPLE = 30;
export const MAX_BACKUP_BYTES = 250000;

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

function generatePersonId() {
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function createSavedPersonRecord({ id = null, input, provenance, relationshipContext, updatedAt = null } = {}) {
  const cleanInput = sanitizeInputDraft(input);
  cleanInput.isSample = false;
  const cleanId = typeof id === "string" && /^[A-Za-z0-9_-]{2,48}$/.test(id.trim())
    ? id.trim()
    : generatePersonId();
  return {
    id: cleanId,
    relationshipContext: normalizeRelationshipContext(relationshipContext),
    input: cleanInput,
    provenance: sanitizeProvenance(provenance, cleanInput),
    updatedAt: typeof updatedAt === "string" && updatedAt ? updatedAt : new Date().toISOString()
  };
}

export function sanitizeSavedPeople(rawList, legacyPartner = null, legacyProvB = null, legacyRelCtx = "romantic") {
  const out = [];
  const seenIds = new Set();

  if (Array.isArray(rawList)) {
    for (const item of rawList) {
      if (!item || typeof item !== "object") continue;
      const rawInp = item.input || item;
      if (rawInp.isSample) continue;
      const cleanInp = sanitizeInputDraft(rawInp);
      cleanInp.isSample = false;
      if (!hasAtLeastOneActiveMetric(cleanInp)) continue;
      let rec = createSavedPersonRecord({
        id: item.id,
        input: cleanInp,
        provenance: item.provenance,
        relationshipContext: item.relationshipContext || legacyRelCtx,
        updatedAt: item.updatedAt
      });
      while (seenIds.has(rec.id)) {
        rec = { ...rec, id: generatePersonId() };
      }
      seenIds.add(rec.id);
      out.push(rec);
      if (out.length >= MAX_SAVED_PEOPLE) break;
    }
  }

  if (out.length === 0 && legacyPartner && typeof legacyPartner === "object" && !legacyPartner.isSample) {
    const cleanB = sanitizeInputDraft(legacyPartner);
    cleanB.isSample = false;
    if (hasAtLeastOneActiveMetric(cleanB)) {
      out.push(
        createSavedPersonRecord({
          id: "p_partner_1",
          input: cleanB,
          provenance: legacyProvB,
          relationshipContext: legacyRelCtx
        })
      );
    }
  }

  return out;
}

export function upsertSavedPerson(list, record) {
  const arr = Array.isArray(list) ? list.map(p => ({ ...p, input: { ...p.input }, provenance: { ...p.provenance } })) : [];
  const cleanRec = createSavedPersonRecord(record);
  const idx = arr.findIndex(p => p.id === cleanRec.id);
  if (idx >= 0) {
    arr[idx] = cleanRec;
    return arr;
  }
  arr.push(cleanRec);
  return arr.slice(-MAX_SAVED_PEOPLE);
}

export function removeSavedPerson(list, personId) {
  if (!Array.isArray(list)) return [];
  return list.filter(p => p.id !== personId);
}

function hydratePassportEnvelope(parsed) {
  if (!parsed || typeof parsed !== "object") return null;
  const rawPrimary = parsed.primary || parsed.inputA;
  if (!rawPrimary || rawPrimary.isSample || !hasAtLeastOneActiveMetric(rawPrimary)) return null;

  const cleanA = sanitizeInputDraft(rawPrimary);
  cleanA.isSample = false;
  const provA = sanitizeProvenance(parsed.provenanceA, cleanA);

  const rawPartner = parsed.partner || parsed.inputB;
  const savedPeople = sanitizeSavedPeople(
    parsed.savedPeople,
    rawPartner,
    parsed.provenanceB,
    parsed.relationshipContext
  );

  let activePersonId = typeof parsed.activePersonId === "string" && savedPeople.some(p => p.id === parsed.activePersonId)
    ? parsed.activePersonId
    : null;
  if (!activePersonId && savedPeople.length > 0 && parsed.mode === "couple") {
    activePersonId = savedPeople[0].id;
  }

  const activePerson = activePersonId ? savedPeople.find(p => p.id === activePersonId) : null;
  const mode = parsed.mode === "couple" && activePerson ? "couple" : "solo";
  const relCtx = activePerson
    ? activePerson.relationshipContext
    : normalizeRelationshipContext(parsed.relationshipContext);

  return {
    schemaVersion: 2,
    mode,
    relationshipContext: relCtx,
    theme: parsed.theme === "parchment" ? "parchment" : "night",
    inputA: cleanA,
    inputB: mode === "couple" && activePerson ? activePerson.input : null,
    provenanceA: provA,
    provenanceB: mode === "couple" && activePerson ? activePerson.provenance : createEmptyProvenance(),
    savedPeople,
    activePersonId
  };
}

export function loadSavedPassport() {
  if (typeof localStorage === "undefined") return null;

  try {
    const rawV1 = localStorage.getItem(PASSPORT_STORAGE_KEY);
    if (rawV1) {
      const hydrated = hydratePassportEnvelope(JSON.parse(rawV1));
      if (hydrated) return hydrated;
    }
  } catch (_e) { /* fall through to v2 migration */ }

  try {
    const rawV2 = localStorage.getItem(LEGACY_V2_STORAGE_KEY);
    if (rawV2) {
      const hydrated = hydratePassportEnvelope(JSON.parse(rawV2));
      if (hydrated) return hydrated;
    }
  } catch (_e) { /* ignore malformed storage */ }

  return null;
}

export function savePassportToStorage({
  mode,
  relationshipContext,
  theme,
  inputA,
  inputB,
  provenanceA,
  provenanceB,
  savedPeople = [],
  activePersonId = null
}) {
  if (typeof localStorage === "undefined") return;
  if (!inputA || inputA.isSample) return;

  let roster = sanitizeSavedPeople(savedPeople, null, null, relationshipContext);
  let resolvedActiveId = activePersonId && roster.some(p => p.id === activePersonId) ? activePersonId : null;

  if (mode === "couple" && inputB && !inputB.isSample && hasAtLeastOneActiveMetric(inputB)) {
    const rec = createSavedPersonRecord({
      id: resolvedActiveId || undefined,
      input: inputB,
      provenance: provenanceB,
      relationshipContext
    });
    roster = upsertSavedPerson(roster, rec);
    resolvedActiveId = rec.id;
  }

  const activePerson = resolvedActiveId ? roster.find(p => p.id === resolvedActiveId) : null;
  const effMode = mode === "couple" && activePerson ? "couple" : "solo";
  const relCtx = activePerson
    ? activePerson.relationshipContext
    : normalizeRelationshipContext(relationshipContext);
  const safeTheme = theme === "parchment" ? "parchment" : "night";

  const passportDoc = {
    schemaVersion: 2,
    updatedAt: new Date().toISOString(),
    mode: effMode,
    relationshipContext: relCtx,
    theme: safeTheme,
    primary: inputA,
    partner: effMode === "couple" && activePerson ? activePerson.input : null,
    provenanceA: sanitizeProvenance(provenanceA, inputA),
    provenanceB: effMode === "couple" && activePerson ? activePerson.provenance : createEmptyProvenance(),
    savedPeople: roster,
    activePersonId: resolvedActiveId
  };

  try {
    localStorage.setItem(PASSPORT_STORAGE_KEY, JSON.stringify(passportDoc));
    localStorage.removeItem(LEGACY_V2_STORAGE_KEY);
  } catch (_e) {
    // Ignore storage quota / private browsing restrictions
  }
}

export function serializePassportBackup({
  mode,
  relationshipContext,
  theme,
  inputA,
  inputB,
  provenanceA,
  provenanceB,
  savedPeople = [],
  activePersonId = null
}) {
  let roster = sanitizeSavedPeople(savedPeople, null, null, relationshipContext);
  let resolvedActiveId = activePersonId && roster.some(p => p.id === activePersonId) ? activePersonId : null;

  if (mode === "couple" && inputB && !inputB.isSample && hasAtLeastOneActiveMetric(inputB)) {
    const rec = createSavedPersonRecord({
      id: resolvedActiveId || undefined,
      input: inputB,
      provenance: provenanceB,
      relationshipContext
    });
    roster = upsertSavedPerson(roster, rec);
    resolvedActiveId = rec.id;
  }

  const activePerson = resolvedActiveId ? roster.find(p => p.id === resolvedActiveId) : null;
  const effMode = mode === "couple" && activePerson ? "couple" : "solo";
  const relCtx = activePerson
    ? activePerson.relationshipContext
    : RELATIONSHIP_CONTEXTS[normalizeRelationshipContext(relationshipContext)].id;

  return JSON.stringify(
    {
      meridianPassportVersion: 2,
      exportedAt: new Date().toISOString(),
      mode: effMode,
      relationshipContext: relCtx,
      theme: theme === "parchment" ? "parchment" : "night",
      primary: sanitizeInputDraft(inputA),
      partner: effMode === "couple" && activePerson ? activePerson.input : null,
      provenanceA: sanitizeProvenance(provenanceA, inputA),
      provenanceB: effMode === "couple" && activePerson ? activePerson.provenance : createEmptyProvenance(),
      savedPeople: roster,
      activePersonId: resolvedActiveId
    },
    null,
    2
  );
}

export function parsePassportBackup(rawText) {
  if (typeof rawText !== "string" || rawText.length > MAX_BACKUP_BYTES) {
    return { ok: false, error: "Backup file is empty or exceeds the maximum safe size." };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (_e) {
    return { ok: false, error: "Could not read JSON in that backup file." };
  }
  const hydrated = hydratePassportEnvelope(parsed);
  if (!hydrated) {
    if (!parsed || typeof parsed !== "object" || !parsed.primary || typeof parsed.primary !== "object") {
      return { ok: false, error: "This file does not contain a valid Meridian Profile Passport." };
    }
    return { ok: false, error: "Passport backup contains no active birth date or personality metric." };
  }

  return {
    ok: true,
    passport: hydrated
  };
}

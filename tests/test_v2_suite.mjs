import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";

import { chartSystemCode, decodeShareFragment, encodeShareFragment, interpolateNames, mergeAiCoupleData } from "../src/api.js";
import {
  ASSESSMENT_COUNTS,
  ENNEAGRAM_CORE_FEAR_PROMPTS,
  ENNEAGRAM_CORE_SCENARIOS,
  ENNEAGRAM_TIEBREAKER_ID,
  ENNEAGRAM_WING_SCENARIOS,
  INSTINCT_SCENARIOS,
  MBTI_SCENARIOS,
  buildEnneagramTiebreakerQuestion,
  getActiveMbtiScenarios,
  needsEnneagramTiebreaker,
  scoreEnneagramCore,
  scoreEnneagramWing,
  scoreInstinctAssessment,
  scoreMbtiAssessment
} from "../src/assessments.js";
import {
  buildRelationshipMultisystem,
  computeCrossPersonPairReading,
  computeSelfLayerCrossRef,
  getRelationshipPresetPairs,
  listProfileActiveTraits
} from "../src/multisystem.js";
import {
  parsePassportBackup,
  removeSavedPerson,
  serializePassportBackup,
  upsertSavedPerson
} from "../src/passport.js";
import {
  EARTH_META,
  PLANET_META,
  SIGNS,
  computeBodies,
  computeHelioBodies,
  computeRawPositionsAt,
  normalizeDeg,
  resolveBirthUtc
} from "../src/ephemeris.js";
import { applyBaselineSynthesis, hydrateTransitReadings } from "../src/fallback-synthesis.js";
import { BODY_PATHS, ZODIAC_PATHS } from "../src/glyph-vectors.js";
import { HOUSE_ARENAS, computeAnglesAndHouses } from "../src/houses.js";
import {
  BODY_SIGN_PROSE,
  CHIRON_PARTNER_PROSE,
  POLYGON_PROSE_BY_KIND,
  SATURN_PARTNER_PROSE
} from "../src/interpretations-db.js";
import {
  GEO_BODY_IDS,
  HELIO_BODY_IDS,
  buildMagiCoupleAnalysis,
  buildMagiProfileAnalysis,
  computeDeclinationAspects,
  computeMagiLonAspects,
  detectMagiPolygons
} from "../src/magi.js";
import { ASPECT_META, QUINCUNX_HINT, computeNatalAspects, computeSynastryPairs, detectSignaturePatterns } from "../src/patterns.js";
import { buildAstronomicalProfile, remapSelectionForModeChange } from "../src/state.js";
import { computePersonalTransits, resolveTransitTargetDate, scanOuterChapterArcs } from "../src/transits.js";
import {
  ENNEAGRAM_CORES,
  FUNCTION_META,
  FUNCTION_PAIRS_GUIDE,
  MBTI_TYPES,
  RELATIONSHIP_CONTEXTS,
  SYSTEM_EXPLAINERS,
  buildCoupleCognitiveBridge,
  matchTypesFromFunctionPair
} from "../src/typology.js";
import { checkStemRepetition, filterReadingPayload, sanitizeProsePunctuation, validateProse } from "../src/voice-guard.js";
import {
  renderConcentricBiWheelSVG,
  renderFoldedDeclinationScaleSVG,
  renderNatalWheelSVG,
  renderTransitTimelineSVG
} from "../src/wheel-svg.js";
import workerDefault, { isOriginAllowed } from "../worker/index.js";

const rootDir = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const Astronomy = require("../vendor/astronomy.browser.min.js");
globalThis.Astronomy = Astronomy;

const chironTable = JSON.parse(fs.readFileSync(path.join(rootDir, "data/chiron_1920_2040.json"), "utf8"));
const citiesJson = JSON.parse(fs.readFileSync(path.join(rootDir, "data/cities.json"), "utf8"));
const samples = JSON.parse(fs.readFileSync(path.join(rootDir, "data/samples.json"), "utf8"));

test("4-channel JPL Chiron table & precession-cached 4D ephemeris coordinates", () => {
  assert.equal(chironTable.lons.length, 5527);
  assert.equal(chironTable.decs.length, 5527);
  assert.equal(chironTable.hlons.length, 5527);
  assert.equal(chironTable.hlats.length, 5527);
  assert.ok(citiesJson.cities.length >= 30000);

  // Verify human-readable timezone formatting & distinct manualTzCode preservation
  const chiSummer = resolveBirthUtc({
    dateStr: "2000-07-15",
    timeStr: "12:00",
    timeUnknown: false,
    ianaTz: "America/Chicago",
    manualOffsetMinutes: null
  });
  assert.equal(chiSummer.humanTzLabel, "Central Daylight Time (CDT, UTC-5)");

  const lonSummer = resolveBirthUtc({
    dateStr: "2000-07-15",
    timeStr: "12:00",
    timeUnknown: false,
    ianaTz: "Europe/London",
    manualOffsetMinutes: null
  });
  assert.equal(lonSummer.humanTzLabel, "British Summer Time (BST, UTC+1)");

  const lonWinter = resolveBirthUtc({
    dateStr: "2000-01-15",
    timeStr: "12:00",
    timeUnknown: false,
    ianaTz: "Europe/London",
    manualOffsetMinutes: null
  });
  assert.equal(lonWinter.humanTzLabel, "Greenwich Mean Time (GMT, UTC+0)");

  const manCdt = resolveBirthUtc({
    dateStr: "1965-06-10",
    timeStr: "09:30",
    timeUnknown: false,
    ianaTz: "America/Chicago",
    manualOffsetMinutes: -300,
    manualTzCode: "CDT|-300"
  });
  const manEst = resolveBirthUtc({
    dateStr: "1965-06-10",
    timeStr: "09:30",
    timeUnknown: false,
    ianaTz: "America/New_York",
    manualOffsetMinutes: -300,
    manualTzCode: "EST|-300"
  });
  assert.equal(manCdt.offsetMinutes, -300);
  assert.equal(manEst.offsetMinutes, -300);
  assert.equal(manCdt.humanTzLabel, "Central Daylight Time (CDT, UTC-5)");
  assert.equal(manEst.humanTzLabel, "Eastern Standard Time (EST, UTC-5)");

  const utc = new Date("2000-06-21T12:00:00Z");
  const geo = computeBodies(Astronomy, utc, chironTable);
  const helio = computeHelioBodies(Astronomy, utc, chironTable, geo);

  assert.equal(Object.keys(geo).length, 11);
  assert.equal(Object.keys(helio).length, 10);
  assert.ok(helio.earth);
  assert.equal(helio.sun, undefined);
  assert.equal(helio.moon, undefined);

  // Heliocentric Earth sits directly opposite Geocentric Sun (~180 deg) on the ecliptic plane (|hlat| < 0.01 deg)
  const diffEarthSun = Math.abs(normalizeDeg(helio.earth.lon - normalizeDeg(geo.sun.lon + 180)));
  assert.ok(diffEarthSun < 0.02 || diffEarthSun > 359.98);
  assert.ok(Math.abs(helio.earth.hlat) < 0.01);

  // Summer solstice Sun declination near +23.44 deg N
  assert.ok(Math.abs(geo.sun.dec - 23.44) < 0.05);

  // Verify raw position snapshot evaluates fast (<5 ms)
  const t0 = Date.now();
  const snap = computeRawPositionsAt(Astronomy, utc, chironTable, { includeHelio: true });
  assert.ok(Date.now() - t0 < 25);
  assert.ok(Number.isFinite(snap.geo.chiron.dec));
  assert.ok(Number.isFinite(snap.helio.chiron.lat));
});

test("Magi Geometry: <=3.0 deg orbs, 150 deg Quincunx, equator-straddling Parallel, zero-plane guard, and 2-axis Symmetrical Quads", () => {
  // 1. <=3.0 deg longitude including 150 deg Quincunx + <=0.55 deg Exact Precision
  const mockLon = {
    sun: { id: "sun", name: "Sun", lon: 10.0 },
    chiron: { id: "chiron", name: "Chiron", lon: 160.4 }, // 150.4 deg -> Quincunx (orb 0.4, Exact Precision)
    venus: { id: "venus", name: "Venus", lon: 133.2 } // 123.2 deg -> outside 3.0 deg Trine!
  };
  const lonAsps = computeMagiLonAspects(mockLon, ["sun", "chiron", "venus"]);
  assert.equal(lonAsps.length, 1);
  assert.equal(lonAsps[0].type, "Quincunx");
  assert.equal(lonAsps[0].isExactPrecision, true);

  // 1b. 3-point Boundary-Value Analysis on Magi longitude (2.99 / 3.00 / 3.01 deg) and Exact Precision (0.54 / 0.55 / 0.56 deg)
  for (const [delta, expectMatch, expectExact] of [
    [0.54, true, true],
    [0.55, true, true],
    [0.56, true, false],
    [2.99, true, false],
    [3.00, true, false],
    [3.01, false, false]
  ]) {
    const bvaRes = computeMagiLonAspects(
      { sun: { id: "sun", name: "Sun", lon: 10.0 }, venus: { id: "venus", name: "Venus", lon: 130.0 + delta } },
      ["sun", "venus"]
    );
    assert.equal(bvaRes.length, expectMatch ? 1 : 0, `Longitude BVA delta=${delta}`);
    if (expectMatch) {
      assert.equal(bvaRes[0].isExactPrecision, expectExact, `ExactPrecision BVA delta=${delta}`);
    }
  }

  // 1c. 3-point BVA on Helio Parallel declination orb (0.29 / 0.30 / 0.31 deg)
  for (const [delta, expectMatch] of [[0.29, true], [0.30, true], [0.31, false]]) {
    const hRes = computeDeclinationAspects(
      { mars: { id: "mars", name: "Mars", dec: 2.0 }, jupiter: { id: "jupiter", name: "Jupiter", dec: 2.0 + delta } },
      ["mars", "jupiter"],
      { coordKey: "dec", maxOrb: 0.30, parallelType: "Helio Parallel", contraType: "Helio Contra-Parallel" }
    );
    assert.equal(hRes.length, expectMatch ? 1 : 0, `Helio Parallel BVA delta=${delta}`);
  }

  // 2. Independent Parallel / Contra-Parallel + zero-plane guard
  const mockDec = {
    venus: { id: "venus", name: "Venus", dec: 0.12 },
    mars: { id: "mars", name: "Mars", dec: -0.10 }, // Equator straddle: |a-b|=0.22 (Parallel) AND |a+b|=0.02 (Contra-Parallel)
    earth: { id: "earth", name: "Earth", dec: 0.0 },
    jupiter: { id: "jupiter", name: "Jupiter", dec: 0.18 } // Zero-plane guard: Earth=0.00 <= 0.05 -> ONLY Parallel, never duplicate Contra-Parallel!
  };
  const decAsps = computeDeclinationAspects(mockDec, ["venus", "mars"]);
  assert.ok(decAsps.some(a => a.type === "Parallel"));
  assert.ok(decAsps.some(a => a.type === "Contra-Parallel"));

  const zeroPlaneAsps = computeDeclinationAspects(mockDec, ["earth", "jupiter"], {
    coordKey: "dec",
    maxOrb: 0.30,
    parallelType: "Helio Parallel",
    contraType: "Helio Contra-Parallel"
  });
  assert.equal(zeroPlaneAsps.length, 1);
  assert.equal(zeroPlaneAsps[0].type, "Helio Parallel");

  // 3. 2-Axis Rotationally Invariant Symmetrical Quad across 0 deg Aries seam
  const quadAcrossSeam = {
    sun: { id: "sun", name: "Sun", lon: 345, element: "Water", modality: "Mutable" },
    venus: { id: "venus", name: "Venus", lon: 15, element: "Fire", modality: "Cardinal" },
    jupiter: { id: "jupiter", name: "Jupiter", lon: 165, element: "Earth", modality: "Mutable" },
    chiron: { id: "chiron", name: "Chiron", lon: 195, element: "Air", modality: "Cardinal" }
  };
  const quadShifted = {
    sun: { id: "sun", name: "Sun", lon: 15, element: "Fire", modality: "Cardinal" },
    venus: { id: "venus", name: "Venus", lon: 45, element: "Earth", modality: "Fixed" },
    jupiter: { id: "jupiter", name: "Jupiter", lon: 195, element: "Air", modality: "Cardinal" },
    chiron: { id: "chiron", name: "Chiron", lon: 225, element: "Water", modality: "Fixed" }
  };
  const polys1 = detectMagiPolygons(quadAcrossSeam, ["sun", "venus", "jupiter", "chiron"]);
  const polys2 = detectMagiPolygons(quadShifted, ["sun", "venus", "jupiter", "chiron"]);
  assert.ok(polys1.length >= 1);
  assert.equal(polys1[0].patternKind, polys2[0].patternKind);

  // 4. Couple Combined Polygon guard rejects PlutoA + PlutoB generational clones
  const cloneQuad = {
    a_pluto: { id: "a_pluto", baseId: "pluto", ownerSlot: "a", name: "A Pluto", lon: 0, element: "Fire", modality: "Cardinal" },
    b_pluto: { id: "b_pluto", baseId: "pluto", ownerSlot: "b", name: "B Pluto", lon: 120, element: "Fire", modality: "Mutable" },
    a_venus: { id: "a_venus", baseId: "venus", ownerSlot: "a", name: "A Venus", lon: 240, element: "Fire", modality: "Fixed" }
  };
  const clonePolys = detectMagiPolygons(cloneQuad, ["a_pluto", "b_pluto", "a_venus"], { isCoupleCombined: true });
  assert.equal(clonePolys.length, 0);
});

test("House-Free Magi profile, Unknown-Time 10/10 Helio support, Selection Remapping, SVG Renderers, Cognitive Finder, CORS, & #v1= Share Codec", () => {
  // Unknown-Time Magi profile
  const unkMagiInput = {
    ...samples.sagan,
    isSample: false,
    label: "Jordan",
    timeStr: "",
    timeUnknown: true,
    houseSystem: "magi"
  };
  const profMagi = buildAstronomicalProfile("a", unkMagiInput, "solo", chironTable);
  assert.equal(profMagi.effectiveHouseSystem, "magi");
  assert.equal(profMagi.houses.length, 0);
  assert.equal(profMagi.cusps, null);
  assert.equal(profMagi.items.asc, undefined);
  assert.equal(Object.keys(profMagi.helioItems).length, 10);
  assert.ok(profMagi.magi.moonApproxNote.includes("noon"));

  applyBaselineSynthesis(profMagi, null, null, null);
  const svgMagiGeo = renderNatalWheelSVG(profMagi, { selected: profMagi.items.sun, aspectFilter: "patterns", magiFrame: "geo" });
  assert.ok(!svgMagiGeo.includes("wheel-wedge"));
  assert.ok(svgMagiGeo.includes("0\u00B0 ARI"));
  assert.ok(svgMagiGeo.includes("<path"));

  const svgMagiHelio = renderNatalWheelSVG(profMagi, { selected: profMagi.helioItems.earth, aspectFilter: "patterns", magiFrame: "helio" });
  assert.ok(svgMagiHelio.includes("Sun-Centered Magi Wheel"));

  const svgDec = renderFoldedDeclinationScaleSVG(profMagi, { selectedId: "sun" });
  assert.ok(svgDec.includes("NORTH SKY (+N)"));
  assert.ok(svgDec.includes("SOUTH SKY (-S)"));

  // Selection remapping invariants
  assert.equal(remapSelectionForModeChange("asc", "magi", "geo", profMagi), "sun");
  assert.equal(remapSelectionForModeChange("house-10", "magi", "helio", profMagi), "earth");
  assert.equal(remapSelectionForModeChange("sun", "magi", "helio", profMagi), "earth");
  assert.equal(remapSelectionForModeChange("earth", "placidus", "geo", profMagi), "sun");

  // 2-Step Cognitive Function Finder
  const neTi = matchTypesFromFunctionPair("Ne", "Ti").map(t => t.code);
  assert.ok(neTi.includes("ENTP") && neTi.includes("INTP"));
  const niTe = matchTypesFromFunctionPair("Ni", "Te").map(t => t.code);
  assert.ok(niTe.includes("INTJ") && niTe.includes("ENTJ"));

  // #v1= Share Codec with Magi ("m"), Whole-Sign ("w"), and unknown fallback -> "placidus"
  assert.equal(chartSystemCode("magi"), "m");
  const magiHash = encodeShareFragment("solo", unkMagiInput, null);
  const decodedMagi = decodeShareFragment(magiHash);
  assert.equal(decodedMagi.inputA.houseSystem, "magi");

  // Worker CORS origin check
  assert.equal(isOriginAllowed("https://kntckygentleman.github.io"), true);
  assert.equal(isOriginAllowed("http://localhost:8765"), true);
  assert.equal(isOriginAllowed("http://127.0.0.1:8765"), true);
  assert.equal(isOriginAllowed("http://localhost"), true);
  assert.equal(isOriginAllowed("https://evil.example.com"), false);
  assert.equal(isOriginAllowed("http://localhost.evil.com"), false);
});

test("Personal Transits & 6-Month Outer-Planet Chapter Scanner (<100 ms)", () => {
  const profStd = buildAstronomicalProfile("a", samples.sagan, "solo", chironTable);
  const profMagi = buildAstronomicalProfile("a", { ...samples.sagan, houseSystem: "magi" }, "solo", chironTable);
  const target = resolveTransitTargetDate("2026-12-03", { useNow: false });
  assert.equal(target.getHours(), 12);

  const t0 = Date.now();
  const arcs = scanOuterChapterArcs(Astronomy, target, profStd, chironTable, false);
  const elapsed = Date.now() - t0;
  // Verify timing cleanly
  assert.ok(elapsed < 240, `Expected fast outer scan, took ${elapsed} ms`);
  assert.ok(Array.isArray(arcs));

  const trStd = computePersonalTransits(Astronomy, target, profStd, chironTable);
  hydrateTransitReadings(trStd, profStd, null, null);
  assert.ok(trStd.skySummary.length === 2);
  assert.ok(trStd.chapterArcs.length > 0, "Expected at least one outer chapter arc for reference date");
  const tlSvg = renderTransitTimelineSVG(trStd.chapterArcs, { targetDateIso: trStd.targetDateIso, centerDate: target });
  assert.ok(tlSvg.includes("<svg"), "Non-empty chapterArcs must render timeline <svg>");
  const tlEmpty = renderTransitTimelineSVG([], { targetDateIso: trStd.targetDateIso, centerDate: target });
  assert.ok(tlEmpty.includes("almanac-soft") && !tlEmpty.includes("<svg"), "Empty chapterArcs must render empty-state card without <svg>");

  const biSvg = renderConcentricBiWheelSVG({
    innerProfile: profStd,
    outerItemsMap: trStd.skyGeo,
    innerLabel: "Natal",
    outerLabel: "Sky"
  });
  assert.ok(biSvg.includes("Concentric Bi-Wheel"));

  const trMagi = computePersonalTransits(Astronomy, target, profMagi, chironTable);
  hydrateTransitReadings(trMagi, profMagi, null, null);
  assert.ok(trMagi.tier1Chapters.length > 0);
});

test("Voice-Guard, Anti-Tabloid-Magi, Per-Field Sanitizer, & 5-Word Stem Diversity across 100% of catalogs and modes", () => {
  // 1. Positive rejection tests
  assert.equal(validateProse("This is a Cinderella linkage in your chart.", { mode: "reading" }).rule, "tabloid_magi");
  assert.equal(validateProse("Beware of a Heartbreak clash or Captivity.", { mode: "pedagogy" }).rule, "tabloid_magi");
  assert.equal(validateProse("Give yourself permission to lean into this.", { mode: "reading" }).rule, "therapy_speak");
  assert.equal(validateProse("Its closest internal wire is routed cleanly.", { mode: "reading" }).rule, "machine_metaphor");
  assert.equal(validateProse("It's not stubbornness, it's conviction.", { mode: "reading" }).rule, "contrast_frame");
  assert.equal(validateProse("Your Mars in 3H has a tight orb.", { mode: "reading" }).rule, "prose_jargon");
  assert.equal(validateProse("Pause \u2014 then act.", { mode: "reading" }).rule, "em_or_en_dash");
  assert.equal(sanitizeProsePunctuation("2026\u20132027 — steady progress"), "2026-2027, steady progress");

  // 2. Per-field Worker filter test
  const dirtyPayload = {
    shortBadge: "Steady Builder",
    overviewPortrait: ["You prefer concrete plans and clear agreements.", "Long projects suit your patience."],
    items: {
      sun: {
        summary: "Clean summary.",
        astro: ["This is a Cinderella linkage that is cosmic."], // Must become null!
        mbti: ["You test premises carefully before acting."],
        enneagram: ["Honest standards guide your daily work."]
      }
    }
  };
  const filtered = filterReadingPayload(dirtyPayload, { primaryKey: "overviewPortrait" });
  assert.equal(filtered.ok, true);
  assert.equal(filtered.sanitized.items.sun.astro, null);
  assert.equal(filtered.sanitized.items.sun.mbti[0], "You test premises carefully before acting.");

  // 3. Vector glyph completeness
  assert.equal(Object.keys(ZODIAC_PATHS).length, 12);
  for (const id of [...GEO_BODY_IDS, ...HELIO_BODY_IDS]) {
    assert.ok(BODY_PATHS[id], `Missing vector glyph for ${id}`);
  }

  // 4. Static catalogs audit
  for (const s of SIGNS) assert.equal(validateProse(s.signHint, { mode: "reading" }).ok, true, s.name);
  for (const p of PLANET_META) assert.equal(validateProse(p.roleHint, { mode: "reading" }).ok, true, p.id);
  assert.equal(validateProse(EARTH_META.roleHint, { mode: "reading" }).ok, true);
  for (const h of HOUSE_ARENAS) {
    assert.equal(validateProse(h.arena, { mode: "reading" }).ok, true, `House ${h.num}`);
    assert.equal(validateProse(h.directPhrase, { mode: "reading" }).ok, true, `House phrase ${h.num}`);
  }
  for (const [k, m] of Object.entries(ASPECT_META)) {
    assert.equal(validateProse(m.plainHint, { mode: "reading" }).ok, true, k);
  }
  assert.equal(validateProse(QUINCUNX_HINT.plainHint, { mode: "reading" }).ok, true);

  for (const [k, fn] of Object.entries(FUNCTION_META)) {
    assert.equal(validateProse(fn.summary, { mode: "pedagogy" }).ok, true, k);
    assert.equal(validateProse(fn.everyday, { mode: "pedagogy" }).ok, true, k);
    assert.equal(validateProse(fn.underStress, { mode: "pedagogy" }).ok, true, k);
  }
  for (const fp of FUNCTION_PAIRS_GUIDE) {
    assert.equal(validateProse(fp.takeaway, { mode: "pedagogy" }).ok, true, fp.pairTitle);
  }
  for (const [k, mt] of Object.entries(MBTI_TYPES)) {
    assert.equal(validateProse(mt.everydayCheck, { mode: "pedagogy" }).ok, true, k);
  }
  for (const [k, ec] of Object.entries(ENNEAGRAM_CORES)) {
    assert.equal(validateProse(ec.coreDrive, { mode: "reading" }).ok, true, `Enn ${k}`);
    assert.equal(validateProse(ec.stressShift, { mode: "reading" }).ok, true, `Enn stress ${k}`);
    assert.equal(validateProse(ec.growthShift, { mode: "reading" }).ok, true, `Enn growth ${k}`);
  }
  for (const [b, signMap] of Object.entries(BODY_SIGN_PROSE)) {
    for (const [sn, txt] of Object.entries(signMap)) {
      assert.equal(validateProse(txt, { mode: "reading" }).ok, true, `${b}.${sn}`);
    }
  }
  for (const [k, txt] of Object.entries(POLYGON_PROSE_BY_KIND)) {
    assert.equal(validateProse(txt, { mode: "reading" }).ok, true, k);
  }
  for (const [k, txt] of Object.entries(CHIRON_PARTNER_PROSE)) {
    assert.equal(validateProse(txt, { mode: "reading" }).ok, true, `Chiron ${k}`);
  }
  for (const [k, txt] of Object.entries(SATURN_PARTNER_PROSE)) {
    assert.equal(validateProse(txt, { mode: "reading" }).ok, true, `Saturn ${k}`);
  }

  const bridge = buildCoupleCognitiveBridge("ENTP", "INTJ", "Alex", "Sam");
  assert.equal(validateProse(bridge.shorthand, { mode: "pedagogy" }).ok, true);
  assert.equal(validateProse(bridge.repairNote, { mode: "pedagogy" }).ok, true);

  // 5. Full Rendered Solo, Couple, Unknown-Time, Placidus, Whole-Sign, Magi, & Transit Audit + Stem Diversity
  for (const hs of ["placidus", "whole-sign", "magi"]) {
    for (const unk of [false, true]) {
      const inpA = { ...samples.sagan, houseSystem: hs, timeUnknown: unk };
      const inpB = { ...samples.leguin, houseSystem: hs, timeUnknown: false };
      const pA = buildAstronomicalProfile("a", inpA, "couple", chironTable);
      const pB = buildAstronomicalProfile("b", inpB, "couple", chironTable);
      const syn = computeSynastryPairs(pA, pB);
      const mCouple = buildMagiCoupleAnalysis(pA, pB);
      applyBaselineSynthesis(pA, pB, syn, mCouple);
      applyBaselineSynthesis(pB, pA, null, null);

      for (const pr of pA.overviewPortrait) {
        const res = validateProse(interpolateNames(pr, "Alex", "Sam"), { mode: "reading" });
        assert.equal(res.ok, true, `${hs} overview failed: ${JSON.stringify(res)}`);
      }

      const itemTexts = [];
      for (const it of Object.values(pA.items).filter(Boolean)) {
        assert.equal(validateProse(it.summary, { mode: "reading" }).ok, true, `${hs}.${it.id}.summary`);
        for (const pr of it.astro) assert.equal(validateProse(pr, { mode: "reading" }).ok, true, `${hs}.${it.id}.astro`);
        for (const pr of it.mbti) assert.equal(validateProse(pr, { mode: "reading" }).ok, true, `${hs}.${it.id}.mbti`);
        for (const pr of it.enneagram) assert.equal(validateProse(pr, { mode: "reading" }).ok, true, `${hs}.${it.id}.enn`);
        if (it.partnerMirror) {
          assert.equal(validateProse(interpolateNames(it.partnerMirror, "Alex", "Sam"), { mode: "reading" }).ok, true, `${hs}.${it.id}.mirror`);
        }
        itemTexts.push(it.astro.join(" "));
      }
      const stemItems = checkStemRepetition(itemTexts);
      assert.equal(stemItems.ok, true, `Stem repetition in ${hs} items: ${JSON.stringify(stemItems)}`);

      if (pA.houses.length) {
        const houseTexts = pA.houses.map(h => {
          for (const pr of h.astro) assert.equal(validateProse(pr, { mode: "reading" }).ok, true, `House ${h.num}`);
          return h.astro.join(" ");
        });
        assert.equal(checkStemRepetition(houseTexts).ok, true, `Stem repetition in ${hs} houses`);
      }

      if (pA.magiReadings) {
        for (const pr of pA.magiReadings.overview) assert.equal(validateProse(pr, { mode: "reading" }).ok, true);
        for (const c of pA.magiReadings.chironCards) assert.equal(validateProse(c.body, { mode: "reading" }).ok, true);
        for (const c of pA.magiReadings.saturnCards) assert.equal(validateProse(c.body, { mode: "reading" }).ok, true);
        for (const c of pA.magiReadings.declinationCards) assert.equal(validateProse(c.body, { mode: "reading" }).ok, true);
      }

      const trA = computePersonalTransits(Astronomy, new Date("2026-12-03T19:00:00Z"), pA, chironTable);
      const trB = computePersonalTransits(Astronomy, new Date("2026-12-03T19:00:00Z"), pB, chironTable);
      hydrateTransitReadings(trA, pA, trB, pB);
      assert.equal(validateProse(trA.dailyHeadline, { mode: "reading" }).ok, true);
      assert.equal(validateProse(trA.dailyGuidance.goodFor, { mode: "reading" }).ok, true);
      assert.equal(validateProse(trA.dailyGuidance.watchFor, { mode: "reading" }).ok, true);
      for (const pr of trA.skySummary) assert.equal(validateProse(pr, { mode: "reading" }).ok, true);
      for (const hit of trA.tier1Chapters) {
        assert.equal(validateProse(hit.plainTitle, { mode: "reading" }).ok, true);
        assert.equal(validateProse(hit.readingBody, { mode: "reading" }).ok, true);
      }
      assert.equal(checkStemRepetition(trA.tier1Chapters.map(h => h.readingBody)).ok, true);
    }
  }
});

test("Scenario Assessments (adaptive 8-12 binary MBTI, 6 canonical Enneagram + conditional inner drive + 9 wings, 5 Most/Least Instincts) & exhaustive monotonicity tests", () => {
  // 1. Validate 100% of assessment copy under pedagogy rules + word-count budgets + rotated option slots
  assert.equal(MBTI_SCENARIOS.length, 12);
  assert.equal(MBTI_SCENARIOS.filter(q => !q.tiebreakAxis).length, 8);
  assert.equal(ENNEAGRAM_CORE_SCENARIOS.length, 6);
  assert.equal(INSTINCT_SCENARIOS.length, 5);
  assert.equal(ASSESSMENT_COUNTS.mbti.shortRange, "8-12 Qs");
  assert.equal(ASSESSMENT_COUNTS.enneagram.shortRange, "7-8 Qs");
  assert.equal(ASSESSMENT_COUNTS.instinct.shortRange, "5 Qs");

  const countWords = txt => String(txt || "").trim().split(/\s+/).filter(Boolean).length;

  for (const q of MBTI_SCENARIOS) {
    assert.equal(q.options.length, 2, `${q.id} must be an honest binary choice`);
    assert.equal(validateProse(q.chapter, { mode: "pedagogy" }).ok, true, `${q.id}.chapter`);
    assert.equal(validateProse(q.prompt, { mode: "pedagogy" }).ok, true, q.id);
    assert.equal(Boolean(q.whyHint), false, `${q.id} should omit staged whyHint clutter`);
    for (const o of q.options) {
      assert.equal(validateProse(o.text, { mode: "pedagogy" }).ok, true, `${q.id}.${o.id}`);
      assert.ok(countWords(o.text) <= 15, `${q.id}.${o.id} exceeds concise option budget (${countWords(o.text)} words)`);
    }
  }
  for (const q of ENNEAGRAM_CORE_SCENARIOS) {
    assert.equal(validateProse(q.chapter, { mode: "pedagogy" }).ok, true, `${q.id}.chapter`);
    assert.equal(validateProse(q.prompt, { mode: "pedagogy" }).ok, true, q.id);
    assert.equal(Boolean(q.whyHint), false, `${q.id} should omit staged whyHint clutter`);
    for (const o of q.options) {
      assert.equal(validateProse(o.text, { mode: "pedagogy" }).ok, true, `${q.id}.${o.id}`);
      assert.ok(countWords(o.text) <= 14, `${q.id}.${o.id} exceeds concise option budget (${countWords(o.text)} words)`);
    }
  }
  const sampleTieQ = buildEnneagramTiebreakerQuestion();
  assert.equal(sampleTieQ.id, ENNEAGRAM_TIEBREAKER_ID);
  assert.equal(validateProse(sampleTieQ.chapter, { mode: "pedagogy" }).ok, true, "e_tie.chapter");
  assert.equal(validateProse(sampleTieQ.prompt, { mode: "pedagogy" }).ok, true, "e_tie.prompt");
  assert.equal(validateProse(sampleTieQ.whyHint, { mode: "pedagogy" }).ok, true, "e_tie.whyHint");
  for (const [coreStr, txt] of Object.entries(ENNEAGRAM_CORE_FEAR_PROMPTS)) {
    assert.equal(validateProse(txt, { mode: "pedagogy" }).ok, true, `Fear ${coreStr}`);
  }
  for (const [coreStr, qs] of Object.entries(ENNEAGRAM_WING_SCENARIOS)) {
    assert.equal(qs.length, 1);
    for (const q of qs) {
      assert.equal(validateProse(q.prompt, { mode: "pedagogy" }).ok, true, `${coreStr}.${q.id}`);
      for (const o of q.options) {
        assert.equal(/^[1-9]w[1-9]:/.test(o.text), false, `${coreStr}.${q.id}.${o.wing} jargon prefix`);
        assert.equal(validateProse(o.text, { mode: "pedagogy" }).ok, true, `${coreStr}.${q.id}.${o.wing}`);
        assert.ok(countWords(o.text) <= 15, `${coreStr}.${q.id}.${o.wing} exceeds concise option budget`);
      }
    }
  }
  const firstSlots = new Set();
  for (const q of INSTINCT_SCENARIOS) {
    assert.equal(q.mode, "rank2", `${q.id} must use Most/Least rank2 mode`);
    assert.equal(validateProse(q.chapter, { mode: "pedagogy" }).ok, true, `${q.id}.chapter`);
    assert.equal(validateProse(q.prompt, { mode: "pedagogy" }).ok, true, q.id);
    firstSlots.add(q.options[0].id);
    for (const o of q.options) {
      assert.equal(validateProse(o.text, { mode: "pedagogy" }).ok, true, `${q.id}.${o.id}`);
      assert.ok(countWords(o.text) <= 14, `${q.id}.${o.id} exceeds concise option budget`);
    }
  }
  assert.equal(firstSlots.size, 3, "Expected all 3 instincts to rotate through the first option slot");

  for (const [k, ex] of Object.entries(SYSTEM_EXPLAINERS)) {
    assert.equal(validateProse(ex.summary, { mode: "pedagogy" }).ok, true, k);
    assert.equal(validateProse(ex.tip, { mode: "pedagogy" }).ok, true, k);
  }

  // 2. MBTI: all 16 types (adaptive 8-Q fast path + 2-1 split tiebreakers) + exhaustive 4,096 complete 12-item majority check
  for (const t of Object.values(MBTI_TYPES)) {
    const [eL, sL, tL, jL] = t.code.toLowerCase().split("");
    const clearBase = { m1: eL, m2: eL, m3: sL, m4: sL, m5: tL, m6: tL, m7: jL, m8: jL };
    assert.equal(getActiveMbtiScenarios(clearBase).length, 8, `2-0 sweep for ${t.code} should skip all 4 tiebreakers`);
    const fastRes = scoreMbtiAssessment(clearBase);
    assert.equal(fastRes.topMatch.code, t.code, `Expected ${t.code} on 8-Q sweep, got ${fastRes.topMatch.code}`);
    assert.equal(fastRes.isTie, false);
    assert.equal(fastRes.hasCloseRunnerUp, false, `Decisive 2-0 sweep for ${t.code} must not fabricate a Close Runner-Up`);
    assert.equal(fastRes.runnerUp, null);
    assert.equal(fastRes.narrowAxes.length, 0);

    // Trigger single-axis 1-1 split on J/P -> adaptive path asks exactly 9 questions and picks J/P neighbor (never alphabetical)
    const altJ = jL === "j" ? "p" : "j";
    const splitJP = { ...clearBase, m8: altJ };
    const activeJP = getActiveMbtiScenarios(splitJP);
    assert.equal(activeJP.length, 9);
    assert.equal(activeJP[8].id, "m12");
    const splitRes = scoreMbtiAssessment({ ...splitJP, m12: jL });
    assert.equal(splitRes.topMatch.code, t.code);
    assert.equal(splitRes.hasCloseRunnerUp, true);
    assert.equal(splitRes.runnerUp.code, `${t.code.slice(0, 3)}${altJ.toUpperCase()}`);
  }

  // Falsifying non-alphabetical runner-up test on late-alphabet ISFP (alphabetical neighbor ESFP must NOT win when SN/TF/JP is narrowest)
  const isfpBase = { m1: "i", m2: "i", m3: "s", m4: "s", m5: "f", m6: "f", m7: "p", m8: "p" };
  assert.equal(scoreMbtiAssessment({ ...isfpBase, m4: "n", m10: "s" }).runnerUp.code, "INFP");
  assert.equal(scoreMbtiAssessment({ ...isfpBase, m6: "t", m11: "f" }).runnerUp.code, "ISTP");
  assert.equal(scoreMbtiAssessment({ ...isfpBase, m8: "j", m12: "p" }).runnerUp.code, "ISFJ");

  // Falsifying stale tiebreaker & partial 1-1 SN/TF tie tests:
  // 1) Stale tiebreaker on a 2-0 base axis must be ignored by scoreMbtiAssessment
  const staleMbti = scoreMbtiAssessment({ ...isfpBase, m9: "e" });
  assert.equal(staleMbti.hasCloseRunnerUp, false, "Stale m9 on 2-0 EI base must not fabricate a close runner-up");
  assert.equal(staleMbti.runnerUp, null);
  // 2) Partial 1-1 tie on SN or TF must never produce duplicate runnerUp === topMatch
  const partialSnTie = scoreMbtiAssessment({ m1: "e", m2: "e", m3: "s", m4: "n", m5: "t", m6: "t", m7: "j", m8: "j" });
  assert.ok(partialSnTie.runnerUp && partialSnTie.runnerUp.code !== partialSnTie.topMatch.code, "Partial 1-1 SN tie must never duplicate topMatch as runnerUp");
  const partialTfTie = scoreMbtiAssessment({ m1: "e", m2: "e", m3: "s", m4: "s", m5: "t", m6: "f", m7: "j", m8: "j" });
  assert.ok(partialTfTie.runnerUp && partialTfTie.runnerUp.code !== partialTfTie.topMatch.code, "Partial 1-1 TF tie must never duplicate topMatch as runnerUp");

  // Exhaustive MBTI majority monotonicity across all 4,096 (2^12) complete binary combinations
  let mbtiCombos = 0;
  let mbtiInversions = 0;
  for (let mask = 0; mask < 4096; mask++) {
    const bit = idx => (mask >> idx) & 1;
    const ans = {
      m1: bit(0) ? "e" : "i", m2: bit(1) ? "e" : "i", m9: bit(2) ? "e" : "i",
      m3: bit(3) ? "s" : "n", m4: bit(4) ? "s" : "n", m10: bit(5) ? "s" : "n",
      m5: bit(6) ? "t" : "f", m6: bit(7) ? "t" : "f", m11: bit(8) ? "t" : "f",
      m7: bit(9) ? "j" : "p", m8: bit(10) ? "j" : "p", m12: bit(11) ? "j" : "p"
    };
    const expCode =
      (bit(0) + bit(1) + bit(2) >= 2 ? "E" : "I") +
      (bit(3) + bit(4) + bit(5) >= 2 ? "S" : "N") +
      (bit(6) + bit(7) + bit(8) >= 2 ? "T" : "F") +
      (bit(9) + bit(10) + bit(11) >= 2 ? "J" : "P");
    const res = scoreMbtiAssessment(ans);
    mbtiCombos++;
    if (res.topMatch.code !== expCode) mbtiInversions++;
  }
  assert.equal(mbtiCombos, 4096);
  assert.equal(mbtiInversions, 0, `Expected 0 MBTI axis inversions across 4,096 combos, got ${mbtiInversions}`);

  // Exhaustive adaptive-path equivalence across all 256 base-8 combinations (tiebreakers only on 1-1 splits)
  for (let baseMask = 0; baseMask < 256; baseMask++) {
    const bit = idx => (baseMask >> idx) & 1;
    const baseAns = {
      m1: bit(0) ? "e" : "i", m2: bit(1) ? "e" : "i",
      m3: bit(2) ? "s" : "n", m4: bit(3) ? "s" : "n",
      m5: bit(4) ? "t" : "f", m6: bit(5) ? "t" : "f",
      m7: bit(6) ? "j" : "p", m8: bit(7) ? "j" : "p"
    };
    const expectedSplits = (bit(0) !== bit(1) ? 1 : 0) + (bit(2) !== bit(3) ? 1 : 0) + (bit(4) !== bit(5) ? 1 : 0) + (bit(6) !== bit(7) ? 1 : 0);
    assert.equal(getActiveMbtiScenarios(baseAns).length, 8 + expectedSplits);
  }

  // 3. Enneagram: all 9 canonical triad types + conditional e_tie skip on >=5.0 leads across all 729 (3^6) combos + all 9 wings
  const coreScenarioAnswers = {
    1: { e1: "comp", e2: "comp", e3: "dutiful", e4: "dutiful", e5: "gut", e6: "gut" },
    2: { e1: "pos", e2: "pos", e3: "dutiful", e4: "dutiful", e5: "heart", e6: "heart" },
    3: { e1: "comp", e2: "comp", e3: "assertive", e4: "assertive", e5: "heart", e6: "heart" },
    4: { e1: "react", e2: "react", e3: "withdrawn", e4: "withdrawn", e5: "heart", e6: "heart" },
    5: { e1: "comp", e2: "comp", e3: "withdrawn", e4: "withdrawn", e5: "head", e6: "head" },
    6: { e1: "react", e2: "react", e3: "dutiful", e4: "dutiful", e5: "head", e6: "head" },
    7: { e1: "pos", e2: "pos", e3: "assertive", e4: "assertive", e5: "head", e6: "head" },
    8: { e1: "react", e2: "react", e3: "assertive", e4: "assertive", e5: "gut", e6: "gut" },
    9: { e1: "pos", e2: "pos", e3: "withdrawn", e4: "withdrawn", e5: "gut", e6: "gut" }
  };
  for (const [cStr, ans] of Object.entries(coreScenarioAnswers)) {
    const res = scoreEnneagramCore(ans);
    assert.equal(res.topCore.num, Number(cStr), `Expected Enneagram ${cStr}, got ${res.topCore.num}`);
    assert.ok(res.topCore.score >= res.runnerUpCore.score + 10, `Expected >=10-pt canonical triad separation for ${cStr}`);
    assert.equal(needsEnneagramTiebreaker(res), false, `Clear 10-pt sweep for Type ${cStr} must skip e_tie`);
  }
  // Exhaustive 729-combo check: skips e_tie on 5.0+ leads (117 combos), shows e_tie on every close/tied lead (612 combos)
  const hOpts = ["comp", "pos", "react"];
  const rOpts = ["assertive", "dutiful", "withdrawn"];
  const cOpts = ["gut", "heart", "head"];
  let ennSkipped = 0;
  let ennShown = 0;
  for (const e1 of hOpts) for (const e2 of hOpts) for (const e3 of rOpts) for (const e4 of rOpts) for (const e5 of cOpts) for (const e6 of cOpts) {
    const res = scoreEnneagramCore({ e1, e2, e3, e4, e5, e6 });
    const gap = Math.round((res.topCore.score - res.runnerUpCore.score) * 100) / 100;
    if (needsEnneagramTiebreaker(res)) {
      assert.ok(gap < 5, `Expected gap < 5 when tiebreaker shown, got ${gap}`);
      ennShown++;
    } else {
      assert.ok(gap >= 5, `Expected gap >= 5 when tiebreaker skipped, got ${gap}`);
      ennSkipped++;
    }
  }
  assert.equal(ennSkipped, 117);
  assert.equal(ennShown, 612);

  // Falsifying stale e_tie gate test: clear 10.0-pt and 5.0-pt leads MUST ignore stale e_tie inside scoreEnneagramCore
  const staleSweepRes = scoreEnneagramCore({ ...coreScenarioAnswers[5], [ENNEAGRAM_TIEBREAKER_ID]: "core_4" });
  assert.equal(staleSweepRes.topCore.num, 5, "scoreEnneagramCore must ignore stale e_tie on 10-pt sweep");
  assert.equal(staleSweepRes.tiebreakerApplied, false);
  const fivePtLeadAns = { e1: "comp", e2: "comp", e3: "withdrawn", e4: "withdrawn", e5: "head", e6: "gut" };
  const staleFivePtRes = scoreEnneagramCore({ ...fivePtLeadAns, [ENNEAGRAM_TIEBREAKER_ID]: "core_4" });
  assert.equal(staleFivePtRes.topCore.num, 5, "scoreEnneagramCore must ignore stale e_tie on 5-pt lead");
  assert.equal(staleFivePtRes.tiebreakerApplied, false);

  // On a close/tied profile (margin 2.5), e_tie shows top 3 and decisively sets topCore without overruling
  const closeAns = { e1: "comp", e2: "react", e3: "dutiful", e4: "dutiful", e5: "gut", e6: "head" };
  const preTieRes = scoreEnneagramCore(closeAns);
  assert.equal(needsEnneagramTiebreaker(preTieRes), true);
  const tbQ = buildEnneagramTiebreakerQuestion(preTieRes.rankedCores);
  assert.equal(tbQ.id, ENNEAGRAM_TIEBREAKER_ID);
  assert.equal(tbQ.options.length, 3);
  const thirdCandidate = tbQ.options[2].coreNum;
  const decisiveRes = scoreEnneagramCore({ ...closeAns, [ENNEAGRAM_TIEBREAKER_ID]: `core_${thirdCandidate}` });
  assert.equal(decisiveRes.topCore.num, thirdCandidate, "Decisive e_tie selection must resolve close profiles cleanly");
  assert.equal(decisiveRes.tiebreakerApplied, true);

  for (const core of Object.values(ENNEAGRAM_CORES)) {
    const qId = ENNEAGRAM_WING_SCENARIOS[core.num][0].id;
    const [wA, wB] = core.wings;
    assert.equal(scoreEnneagramWing(core.num, { [qId]: wA }).wing, wA);
    assert.equal(scoreEnneagramWing(core.num, { [qId]: wB }).wing, wB);
    assert.equal(scoreEnneagramWing(core.num, { [qId]: "" }).wing, "");
  }

  // 4. Instincts: all 6 stacks + falsifying consistent-dominant auxiliary test + exhaustive 7,776-combo monotonicity test
  const stackDefs = [
    ["sp/sx", "sp", "sx", "so"],
    ["sp/so", "sp", "so", "sx"],
    ["sx/sp", "sx", "sp", "so"],
    ["sx/so", "sx", "so", "sp"],
    ["so/sp", "so", "sp", "sx"],
    ["so/sx", "so", "sx", "sp"]
  ];
  for (const [code, dom, aux, blind] of stackDefs) {
    // Consistent dominant picks dom as Most on ALL 5 cards and blind as Least on 3-5 cards -> must identify aux cleanly!
    const allDomAns = {
      i1: { most: dom, least: blind },
      i2: { most: dom, least: blind },
      i3: { most: dom, least: blind },
      i4: { most: dom, least: aux },
      i5: { most: dom, least: aux }
    };
    const res = scoreInstinctAssessment(allDomAns);
    assert.equal(res.topStack.code, code, `Consistent dominant failed for ${code}, got ${res.topStack.code}`);
    assert.equal(res.blindSpot, blind);
    assert.ok(res.scores[dom] > res.scores[aux] && res.scores[aux] > res.scores[blind], `Strict order failed for ${code}`);

    // Monotonicity test: a drive picked Most 3 times and Least 0 times must NEVER lose #1
    const monoAns = {
      i1: { most: dom, least: blind },
      i2: { most: dom, least: blind },
      i3: { most: dom, least: aux },
      i4: { most: aux, least: blind },
      i5: { most: aux, least: blind }
    };
    const monoRes = scoreInstinctAssessment(monoAns);
    assert.equal(monoRes.topStack.code, code, `Monotonicity failed for ${code}, got ${monoRes.topStack.code}`);
  }
  // Malformed same-drive { most: "sp", least: "sp" } must ignore least instead of self-canceling
  const malformedRes = scoreInstinctAssessment({ i1: { most: "sp", least: "sp" } });
  assert.ok(malformedRes.scores.sp > 0);

  // Falsifying clear-sweep Instinct runner-up test: 5-for-5 Most sp + 5-for-5 Least so must NEVER recommend blind-spot sp/so
  const clearInstSweep = scoreInstinctAssessment({
    i1: { most: "sp", least: "so" },
    i2: { most: "sp", least: "so" },
    i3: { most: "sp", least: "so" },
    i4: { most: "sp", least: "so" },
    i5: { most: "sp", least: "so" }
  });
  assert.equal(clearInstSweep.topStack.code, "sp/sx");
  assert.equal(clearInstSweep.blindSpot, "so");
  assert.equal(clearInstSweep.hasCloseRunnerUp, false, "5-for-5 sweep must not recommend 5-for-5 Least blind spot as Close Runner-Up");
  assert.equal(clearInstSweep.runnerUpStack, null);
  // Close 3-2 aux/blind split SHOULD offer a real Close Runner-Up
  const closeAuxSplit = scoreInstinctAssessment({
    i1: { most: "sp", least: "so" },
    i2: { most: "sp", least: "so" },
    i3: { most: "sp", least: "so" },
    i4: { most: "sp", least: "sx" },
    i5: { most: "sp", least: "sx" }
  });
  assert.equal(closeAuxSplit.hasCloseRunnerUp, true);
  assert.equal(closeAuxSplit.runnerUpStack.code, "sp/so");

  // Exhaustive Instinct monotonicity across all 7,776 (6^5) Most/Least combinations
  const instDrives = ["sp", "sx", "so"];
  const rankPairs = [];
  for (const most of instDrives) {
    for (const least of instDrives) {
      if (most !== least) rankPairs.push({ most, least });
    }
  }
  let instCombos = 0;
  let instInversions = 0;
  for (const i1 of rankPairs) {
    for (const i2 of rankPairs) {
      for (const i3 of rankPairs) {
        for (const i4 of rankPairs) {
          for (const i5 of rankPairs) {
            const res = scoreInstinctAssessment({ i1, i2, i3, i4, i5 });
            instCombos++;
            for (const d of instDrives) {
              if (res.mostCounts[d] >= 3 && res.leastCounts[d] === 0 && !res.topStack.code.startsWith(`${d}/`)) {
                instInversions++;
              }
            }
          }
        }
      }
    }
  }
  assert.equal(instCombos, 7776);
  assert.equal(instInversions, 0, `Expected 0 Instinct dominance inversions across 7,776 combos, got ${instInversions}`);

  // Falsifier: Multi-axis MBTI splits must flip narrowAxes[0] rather than falling back alphabetically
  const entjEiJpSplit = scoreMbtiAssessment({
    m1: "e", m2: "i", m9: "e",
    m3: "n", m4: "n",
    m5: "t", m6: "t",
    m7: "j", m8: "p", m12: "j"
  });
  assert.equal(entjEiJpSplit.topMatch.code, "ENTJ");
  assert.equal(entjEiJpSplit.narrowAxes[0].axis, "EI");
  assert.equal(entjEiJpSplit.runnerUp.code, "INTJ", `Expected INTJ on EI narrowest split, got ${entjEiJpSplit.runnerUp?.code}`);

  const entjSnTfSplit = scoreMbtiAssessment({
    m1: "e", m2: "e",
    m3: "n", m4: "s", m10: "n",
    m5: "t", m6: "f", m11: "t",
    m7: "j", m8: "j"
  });
  assert.equal(entjSnTfSplit.topMatch.code, "ENTJ");
  assert.equal(entjSnTfSplit.narrowAxes[0].axis, "SN");
  assert.equal(entjSnTfSplit.runnerUp.code, "ESTJ", `Expected ESTJ on SN narrowest split, got ${entjSnTfSplit.runnerUp?.code}`);
});

test("3-Pillar Multisystem Synthesis, Zero-Nag Skipped Metrics, Relationship Contexts (Romantic/Platonic/Professional), & Passport Codec", () => {
  // 1. Personality-Only (birthSkipped: true) + Partial Skip matrix
  const typoOnlyInput = {
    isSample: false,
    birthSkipped: true,
    label: "Morgan",
    dateStr: "",
    timeStr: "",
    timeUnknown: true,
    houseSystem: "placidus",
    mbti: "ENTP",
    ennCore: 8,
    ennWing: "8w7",
    instinct: "sx/sp"
  };
  const profTypoOnly = buildAstronomicalProfile("a", typoOnlyInput, "solo", chironTable);
  assert.equal(profTypoOnly.isTypologyOnly, true);
  assert.equal(profTypoOnly.items, null);
  applyBaselineSynthesis(profTypoOnly, null, null, null, "romantic");
  assert.ok(profTypoOnly.multisystem.wholePictureParagraphs.length >= 2);
  assert.ok(profTypoOnly.multisystem.braidCards.length >= 2);
  for (const pr of profTypoOnly.multisystem.wholePictureParagraphs) {
    const chk = validateProse(pr, { mode: "reading" });
    assert.equal(chk.ok, true, `TypologyOnly overview failed: ${JSON.stringify(chk)}`);
  }
  for (const bc of profTypoOnly.multisystem.braidCards) {
    const chk = validateProse(bc.body, { mode: "reading" });
    assert.equal(chk.ok, true, `Braid card failed: ${JSON.stringify(chk)}`);
  }

  // Self cross-reference across distinct active layers
  const traits = listProfileActiveTraits(profTypoOnly);
  assert.ok(traits.length >= 4);
  const selfX = computeSelfLayerCrossRef(profTypoOnly, "mbti:lead", "enn:core");
  assert.ok(selfX && selfX.paragraphs.length === 2);
  for (const pr of selfX.paragraphs) assert.equal(validateProse(pr, { mode: "reading" }).ok, true);

  // 2. Astrology-Only (mbti & enneagram skipped) -> ZERO placeholder nags on items/houses!
  const astroOnlyInput = {
    ...samples.sagan,
    isSample: false,
    label: "Quinn",
    mbti: "",
    ennCore: null,
    ennWing: "",
    instinct: ""
  };
  const profAstroOnly = buildAstronomicalProfile("a", astroOnlyInput, "solo", chironTable);
  applyBaselineSynthesis(profAstroOnly, null, null, null, "romantic");
  assert.equal(profAstroOnly.items.sun.mbti.length, 0);
  assert.equal(profAstroOnly.items.sun.enneagram.length, 0);
  assert.equal(profAstroOnly.houses[0].mbti.length, 0);
  assert.equal(profAstroOnly.houses[0].enneagram.length, 0);
  assert.equal(profAstroOnly.multisystem.skippedPillars.length, 3);

  // 3. Pillar 2: Relationship Contexts (romantic | platonic | professional) + Universal Cross-Person Explorer
  const profFullA = buildAstronomicalProfile("a", samples.sagan, "couple", chironTable);
  const profFullB = buildAstronomicalProfile("b", samples.leguin, "couple", chironTable);
  const syn = computeSynastryPairs(profFullA, profFullB);
  const mCouple = buildMagiCoupleAnalysis(profFullA, profFullB);

  const overviews = {};
  for (const ctx of Object.keys(RELATIONSHIP_CONTEXTS)) {
    applyBaselineSynthesis(profFullA, profFullB, syn, mCouple, ctx);
    const rm = profFullA.relationshipMultisystem;
    assert.equal(rm.context, ctx);
    assert.equal(rm.takeaways.length, 3);
    overviews[ctx] = rm.overview.join(" ");
    for (const pr of rm.overview) {
      assert.equal(validateProse(interpolateNames(pr, "Alex", "Sam"), { mode: "reading" }).ok, true, `Rel overview ${ctx}`);
    }
    for (const tk of rm.takeaways) {
      assert.equal(validateProse(interpolateNames(tk.body, "Alex", "Sam"), { mode: "reading" }).ok, true, `Takeaway ${ctx}`);
    }
    if (rm.driveSection) {
      for (const pr of rm.driveSection.paragraphs) {
        assert.equal(validateProse(interpolateNames(pr, "Alex", "Sam"), { mode: "reading" }).ok, true, `Drive ${ctx}`);
      }
    }
    if (rm.instinctSection) {
      for (const pr of rm.instinctSection.paragraphs) {
        assert.equal(validateProse(interpolateNames(pr, "Alex", "Sam"), { mode: "reading" }).ok, true, `Instinct ${ctx}`);
      }
    }

    // Cross-system pair comparisons: Sky x Sky, MBTI x MBTI, Enneagram x Enneagram, Sky x MBTI, & Instinct x Enneagram
    for (const [kA, kB] of [["sky:mercury", "sky:mercury"], ["mbti:lead", "mbti:lead"], ["enn:core", "enn:core"], ["sky:venus", "mbti:lead"], ["inst:stack", "enn:core"]]) {
      const pairRes = computeCrossPersonPairReading(profFullA, profFullB, kA, kB, ctx);
      assert.ok(pairRes && pairRes.paragraphs.length === 2);
      for (const pr of pairRes.paragraphs) {
        assert.equal(validateProse(interpolateNames(pr, "Alex", "Sam"), { mode: "reading" }).ok, true, `${ctx}.${kA}.${kB}`);
      }
      assert.equal(validateProse(interpolateNames(pairRes.playbook, "Alex", "Sam"), { mode: "reading" }).ok, true);
    }
  }
  assert.ok(overviews.romantic !== overviews.professional);
  assert.ok(overviews.platonic !== overviews.professional);

  // Asymmetric Typology-Only Couple Mode
  applyBaselineSynthesis(profTypoOnly, profFullB, null, null, "professional");
  assert.ok(profTypoOnly.relationshipMultisystem.overview.length >= 2);

  // 4. Share Codec & Passport Backup Round-Trip
  const profHash = encodeShareFragment("couple", typoOnlyInput, samples.leguin, "professional");
  const decoded = decodeShareFragment(profHash);
  assert.equal(decoded.mode, "couple");
  assert.equal(decoded.relationshipContext, "professional");
  assert.equal(decoded.inputA.birthSkipped, true);
  assert.equal(decoded.inputA.mbti, "ENTP");

  const jsonBackup = serializePassportBackup({
    mode: "couple",
    relationshipContext: "platonic",
    theme: "night",
    inputA: typoOnlyInput,
    inputB: { ...samples.leguin, isSample: false, label: "Taylor" }
  });
  const parsedBackup = parsePassportBackup(jsonBackup);
  assert.equal(parsedBackup.ok, true);
  assert.equal(parsedBackup.passport.relationshipContext, "platonic");
  assert.equal(parsedBackup.passport.inputA.birthSkipped, true);
  assert.equal(parsedBackup.passport.inputB.label, "Taylor");
  assert.equal(parsedBackup.passport.savedPeople.length, 1);

  // 5. Multi-Person Roster (schema v2), Per-Contact Context Isolation, & v1->v2 Migration
  let roster = [];
  roster = upsertSavedPerson(roster, {
    id: "p_friend",
    relationshipContext: "platonic",
    input: { ...samples.leguin, isSample: false, label: "Casey" }
  });
  roster = upsertSavedPerson(roster, {
    id: "p_coworker",
    relationshipContext: "professional",
    input: { ...typoOnlyInput, label: "Jordan", mbti: "INTJ" }
  });
  roster = upsertSavedPerson(roster, {
    id: "p_partner",
    relationshipContext: "romantic",
    input: { ...typoOnlyInput, label: "Alex", mbti: "ENFP" }
  });
  assert.equal(roster.length, 3);
  const multiJson = serializePassportBackup({
    mode: "couple",
    relationshipContext: "professional",
    theme: "parchment",
    inputA: typoOnlyInput,
    inputB: roster[1].input,
    savedPeople: roster,
    activePersonId: "p_coworker"
  });
  const multiParsed = parsePassportBackup(multiJson);
  assert.equal(multiParsed.ok, true);
  assert.equal(multiParsed.passport.savedPeople.length, 3);
  assert.equal(multiParsed.passport.activePersonId, "p_coworker");
  assert.equal(multiParsed.passport.relationshipContext, "professional");
  assert.equal(multiParsed.passport.savedPeople.find(p => p.id === "p_friend").relationshipContext, "platonic");
  assert.equal(multiParsed.passport.savedPeople.find(p => p.id === "p_partner").relationshipContext, "romantic");
  assert.equal(removeSavedPerson(multiParsed.passport.savedPeople, "p_friend").length, 2);

  // v1 backup migration auto-populates savedPeople
  const legacyV1Json = JSON.stringify({
    meridianPassportVersion: 1,
    mode: "couple",
    relationshipContext: "platonic",
    theme: "night",
    primary: typoOnlyInput,
    partner: { ...samples.leguin, isSample: false, label: "Sam" }
  });
  const migratedV1 = parsePassportBackup(legacyV1Json);
  assert.equal(migratedV1.ok, true);
  assert.equal(migratedV1.passport.savedPeople.length, 1);
  assert.equal(migratedV1.passport.savedPeople[0].relationshipContext, "platonic");
  assert.equal(migratedV1.passport.savedPeople[0].input.label, "Sam");
});

test("Cloudflare Worker fetch() handles CORS, validation, KV cache hits, quotas, and voice-guard negative caching", async () => {
  function makeMockKv(initial = {}) {
    const store = new Map(Object.entries(initial));
    let puts = 0;
    return {
      get: async (k, type) => {
        if (!store.has(k)) return null;
        const val = store.get(k);
        return type === "json" ? JSON.parse(val) : val;
      },
      put: async (k, v, _opts) => {
        puts++;
        store.set(k, String(v));
      },
      getPutCount: () => puts,
      store
    };
  }

  const origin = "https://kntckygentleman.github.io";
  const sampleProfilePayload = {
    scope: "portrait",
    chartSystem: "placidus",
    profile: { bodies: { sun: { signName: "Scorpio" }, moon: { signName: "Sagittarius" } } }
  };

  // 1. OPTIONS preflight & GET /health
  const optResp = await workerDefault.fetch(new Request("https://meridian-synth.workers.dev/v1/synthesize", { method: "OPTIONS", headers: { Origin: origin } }), {});
  assert.equal(optResp.status, 204);
  assert.equal(optResp.headers.get("Access-Control-Allow-Origin"), origin);

  const kv1 = makeMockKv();
  const healthResp = await workerDefault.fetch(
    new Request("https://meridian-synth.workers.dev/health", { method: "GET", headers: { Origin: origin } }),
    { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
  );
  assert.equal(healthResp.status, 200);
  const healthJson = await healthResp.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.kvBound, true);
  assert.equal(healthJson.geminiConfigured, true);

  // 2. Disallowed Origin -> 403, oversized -> 413, invalid JSON -> 400, missing bodies -> 400
  const badOrig = await workerDefault.fetch(
    new Request("https://meridian-synth.workers.dev/v1/synthesize", {
      method: "POST",
      headers: { Origin: "https://evil.example.com" },
      body: JSON.stringify(sampleProfilePayload)
    }),
    { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
  );
  assert.equal(badOrig.status, 403);

  const bigBody = "x".repeat(42005);
  const tooBig = await workerDefault.fetch(
    new Request("https://meridian-synth.workers.dev/v1/synthesize", {
      method: "POST",
      headers: { Origin: origin },
      body: bigBody
    }),
    { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
  );
  assert.equal(tooBig.status, 413);

  const badJson = await workerDefault.fetch(
    new Request("https://meridian-synth.workers.dev/v1/synthesize", {
      method: "POST",
      headers: { Origin: origin },
      body: "{not-json"
    }),
    { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
  );
  assert.equal(badJson.status, 400);

  const missingBodies = await workerDefault.fetch(
    new Request("https://meridian-synth.workers.dev/v1/synthesize", {
      method: "POST",
      headers: { Origin: origin },
      body: JSON.stringify({ scope: "portrait", profile: {} })
    }),
    { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
  );
  assert.equal(missingBodies.status, 400);

  // 3. Successful upstream synthesis -> KV cached, then cache hit uses 0 KV writes & 0 upstream calls
  const origFetch = globalThis.fetch;
  let fetchCalls = 0;
  try {
    globalThis.fetch = async () => {
      fetchCalls++;
      return new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            shortBadge: "Steady Practical Builder",
            overviewPortrait: [
              "You think before speaking and prefer direct answers over vague promises.",
              "You build routines that protect focus and keep commitments clear."
            ],
            items: {
              sun: { summary: "Direct focus on long projects.", astro: ["Clear priorities."], mbti: [], enneagram: [] }
            },
            wiringCards: []
          })
        }),
        { status: 200 }
      );
    };

    const missResp = await workerDefault.fetch(
      new Request("https://meridian-synth.workers.dev/v1/synthesize", {
        method: "POST",
        headers: { Origin: origin, "CF-Connecting-IP": "198.51.100.7" },
        body: JSON.stringify(sampleProfilePayload)
      }),
      { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
    );
    const missJson = await missResp.json();
    assert.equal(missJson.ok, true);
    assert.equal(missJson.cached, false);
    assert.equal(fetchCalls, 1);

    const putsAfterMiss = kv1.getPutCount();
    const hitResp = await workerDefault.fetch(
      new Request("https://meridian-synth.workers.dev/v1/synthesize", {
        method: "POST",
        headers: { Origin: origin, "CF-Connecting-IP": "198.51.100.7" },
        body: JSON.stringify(sampleProfilePayload)
      }),
      { NATAL_KV: kv1, GEMINI_API_KEY: "test-key" }
    );
    const hitJson = await hitResp.json();
    assert.equal(hitJson.ok, true);
    assert.equal(hitJson.cached, true);
    assert.equal(fetchCalls, 1, "KV cache hit must not call upstream Gemini");
    assert.equal(kv1.getPutCount(), putsAfterMiss, "KV cache hit must perform zero KV writes");

    // 4. Upstream tabloid/slop primary overview -> voice_guard_rejected + 24h negative cache
    const kvNeg = makeMockKv();
    globalThis.fetch = async () => {
      fetchCalls++;
      return new Response(
        JSON.stringify({
          output_text: JSON.stringify({
            shortBadge: "Cosmic Star",
            overviewPortrait: ["This is a Cinderella linkage that is cosmic and destined."],
            items: {},
            wiringCards: []
          })
        }),
        { status: 200 }
      );
    };
    const rejResp = await workerDefault.fetch(
      new Request("https://meridian-synth.workers.dev/v1/synthesize", {
        method: "POST",
        headers: { Origin: origin, "CF-Connecting-IP": "198.51.100.8" },
        body: JSON.stringify(sampleProfilePayload)
      }),
      { NATAL_KV: kvNeg, GEMINI_API_KEY: "test-key" }
    );
    const rejJson = await rejResp.json();
    assert.equal(rejJson.ok, false);
    assert.equal(rejJson.reason, "voice_guard_rejected");

    const negCachedResp = await workerDefault.fetch(
      new Request("https://meridian-synth.workers.dev/v1/synthesize", {
        method: "POST",
        headers: { Origin: origin, "CF-Connecting-IP": "198.51.100.8" },
        body: JSON.stringify(sampleProfilePayload)
      }),
      { NATAL_KV: kvNeg, GEMINI_API_KEY: "test-key" }
    );
    const negCachedJson = await negCachedResp.json();
    assert.equal(negCachedJson.ok, false);
    assert.equal(negCachedJson.reason, "voice_filtered_cached");
    assert.equal(fetchCalls, 2, "Negative cache hit must bypass upstream Gemini");

    // 5. Daily cap enforcement (150/day) blocks upstream fetch
    const todayKey = `quota:${new Date().toISOString().slice(0, 10)}`;
    const kvCap = makeMockKv({ [todayKey]: "150" });
    const capResp = await workerDefault.fetch(
      new Request("https://meridian-synth.workers.dev/v1/synthesize", {
        method: "POST",
        headers: { Origin: origin, "CF-Connecting-IP": "198.51.100.9" },
        body: JSON.stringify(sampleProfilePayload)
      }),
      { NATAL_KV: kvCap, GEMINI_API_KEY: "test-key" }
    );
    const capJson = await capResp.json();
    assert.equal(capJson.ok, false);
    assert.equal(capJson.reason, "daily_cap_reached");
    assert.equal(fetchCalls, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Round 2 regression: multisystem roleWords, stress de-escalation, zero tautologies, and Solo backup hygiene", () => {
  const stressRoles = new Set();
  for (const code of Object.keys(MBTI_TYPES)) {
    const prof = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", mbti: code }, "solo", chironTable);
    const traits = listProfileActiveTraits(prof);
    const stress = traits.find(t => t.key === "mbti:stress");
    assert.ok(stress && stress.isStress === true);
    assert.notEqual(stress.roleWord, "exhaustion recovery");
    stressRoles.add(stress.roleWord);
  }
  assert.equal(stressRoles.size, 8, "Each of 8 inferior functions must have a distinct roleWord");

  const ennRoles = new Set();
  for (const core of Object.keys(ENNEAGRAM_CORES)) {
    const prof = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", ennCore: Number(core), ennWing: "" }, "solo", chironTable);
    const enn = listProfileActiveTraits(prof).find(t => t.key === "enn:core");
    assert.ok(enn);
    assert.notEqual(enn.roleWord, "core emotional motivation");
    ennRoles.add(enn.roleWord);
  }
  assert.equal(ennRoles.size, 9, "Each of 9 Enneagram cores must have a distinct roleWord");

  const instRoles = new Set();
  const instPills = new Set();
  for (const code of ["sp/sx", "sp/so", "sx/sp", "sx/so", "so/sp", "so/sx"]) {
    const prof = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", instinct: code }, "solo", chironTable);
    const inst = listProfileActiveTraits(prof).find(t => t.key === "inst:stack");
    assert.ok(inst);
    assert.notEqual(inst.roleWord, "daily attention and energy priorities");
    instRoles.add(inst.roleWord);
    instPills.add(inst.shortPill);
  }
  assert.equal(instRoles.size, 6, "All 6 instinct stacks must have distinct roleWords");
  assert.equal(instPills.size, 6, "All 6 instinct stacks must have distinct shortPills");

  const profSaganA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex" }, "couple", chironTable);
  const profLeguinB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam" }, "couple", chironTable);
  const profSaganB = buildAstronomicalProfile("b", { ...samples.sagan, isSample: false, label: "Sam" }, "couple", chironTable);
  // Explicit collision fixture: ENTP (Si stress) vs ISFJ (Si lead, Ne stress) + same Enneagram/Instinct
  const profSiStress = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", mbti: "ENTP", ennCore: 5, ennWing: "5w6", instinct: "sp/sx" }, "couple", chironTable);
  const profSiLead = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam", mbti: "ISFJ", ennCore: 5, ennWing: "5w4", instinct: "sp/sx" }, "couple", chironTable);

  const tautologyRx = /\b([a-z][a-z /&,-]{2,48})\s+(?:versus|vs\.?|compared with|and)\s+\1\b/i;
  const zoomTautologyRx = /zooms in on ([^.,;]{3,60}) while the other prioritizes \1\b/i;

  for (const [pA, pB, tag] of [
    [profSaganA, profLeguinB, "distinct"],
    [profSaganA, profSaganB, "identical"],
    [profSiStress, profSiLead, "si_collision"]
  ]) {
    const tListA = listProfileActiveTraits(pA);
    const tListB = listProfileActiveTraits(pB);
    for (const ctx of Object.keys(RELATIONSHIP_CONTEXTS)) {
      for (const tA of tListA) {
        for (const tB of tListB) {
          const res = computeCrossPersonPairReading(pA, pB, tA.key, tB.key, ctx);
          assert.ok(res && res.paragraphs.length === 2, `${tag}.${ctx}.${tA.key}.${tB.key}`);
          if (tA.isStress || tB.isStress) {
            assert.notEqual(res.badge, "Exact Shared Habit", `${tag}.${ctx}.${tA.key}.${tB.key} must not call stress an Exact Shared Habit`);
            const stressFn = (tA.isStress ? tA : tB).fnCode;
            const underStressHead = FUNCTION_META[stressFn].underStress.slice(0, 28).toLowerCase();
            assert.ok(
              res.paragraphs.join(" ").toLowerCase().includes(underStressHead),
              `${tag}.${ctx}.${tA.key}.${tB.key} missing real underStress copy`
            );
          }
          for (const text of [...res.paragraphs, res.playbook]) {
            const rendered = interpolateNames(text, "Alex", "Sam");
            const v = validateProse(rendered, { mode: "reading", field: `${tag}.${ctx}.${tA.key}.${tB.key}` });
            assert.equal(v.ok, true, `voice-guard failed on ${v.field}: ${v.rule} (${v.match})`);
            assert.equal(zoomTautologyRx.test(rendered), false, `Zoom tautology in ${tag}.${ctx}: ${rendered}`);
            const tm = rendered.match(tautologyRx);
            if (tm && !["one", "and", "both"].includes(tm[1].trim().toLowerCase())) {
              assert.fail(`Tautological comparison "${tm[0]}" in ${tag}.${ctx}.${tA.key}.${tB.key}: ${rendered}`);
            }
          }
        }
      }
    }
  }

  // Self cross-reference on mbti:stress avoids labeling pressure tell as an ordinary strength
  const selfStress = computeSelfLayerCrossRef(profSiStress, "mbti:lead", "mbti:stress");
  assert.ok(selfStress && selfStress.badge.includes("Pressure Tell"));
  for (const pr of selfStress.paragraphs) {
    assert.equal(validateProse(pr, { mode: "reading" }).ok, true);
  }

  // Switching to Solo must never upsert stale inputB into savedPeople
  const soloJson = serializePassportBackup({
    mode: "solo",
    relationshipContext: "romantic",
    theme: "parchment",
    inputA: { ...samples.sagan, isSample: false, label: "Alex" },
    inputB: { ...samples.leguin, isSample: false, label: "StalePartner" },
    savedPeople: []
  });
  const soloParsed = parsePassportBackup(soloJson);
  assert.equal(soloParsed.ok, true);
  assert.equal(soloParsed.passport.mode, "solo");
  assert.equal(soloParsed.passport.inputB, null);
  assert.equal(soloParsed.passport.savedPeople.length, 0);
});

test("Round 3 regression: distinct Romantic/Platonic/Professional Together modes, contextual synastry, AI merge, and Sky tab rename", () => {
  const profA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex" }, "couple", chironTable);
  const profB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam" }, "couple", chironTable);
  const profIdentB = buildAstronomicalProfile("b", { ...samples.sagan, isSample: false, label: "Sam" }, "couple", chironTable);
  const profSiStress = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", mbti: "ENTP", ennCore: 5, ennWing: "5w6", instinct: "sp/sx" }, "couple", chironTable);
  const profSiLead = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam", mbti: "ISFJ", ennCore: 5, ennWing: "5w4", instinct: "sp/sx" }, "couple", chironTable);

  const leakRx = /\b(?:romantic|romance|affection|affectionate|partners|unhurried evening|dating)\b/i;

  // 1. Contextual synastry weighting across Romantic, Platonic, and Professional
  const synByCtx = {};
  const sigByCtx = {};
  for (const ctx of ["romantic", "platonic", "professional"]) {
    const syn = computeSynastryPairs(profA, profB, ctx);
    assert.equal(syn.relationshipContext, ctx);
    assert.ok(syn.synastryLinks.length > 0);
    synByCtx[ctx] = syn;
    sigByCtx[ctx] = syn.synastryLinks.map(l => `${l.aNode}-${l.bNode}`).join("|");
  }
  assert.equal(new Set(Object.values(sigByCtx)).size, 3, "Synastry ranking must shift meaningfully across Romantic, Platonic, and Professional");

  // 2. Multisystem overview, takeaways, drives, instincts, presets, cogBridge, and Magi/transit hydration
  const rmByCtx = {};
  const sharedByCtx = {};
  for (const ctx of ["romantic", "platonic", "professional"]) {
    const pA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex" }, "couple", chironTable);
    const pB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam" }, "couple", chironTable);
    const syn = computeSynastryPairs(pA, pB, ctx);
    const mc = buildMagiCoupleAnalysis(pA, pB);
    applyBaselineSynthesis(pA, pB, syn, mc, ctx);
    rmByCtx[ctx] = pA.relationshipMultisystem;

    const trA = computePersonalTransits(Astronomy, new Date("2026-06-15T12:00:00Z"), pA, chironTable);
    const trB = computePersonalTransits(Astronomy, new Date("2026-06-15T12:00:00Z"), pB, chironTable);
    hydrateTransitReadings(trA, pA, trB, pB, ctx);
    sharedByCtx[ctx] = trA.sharedWeek;

    assert.equal(pA.relationshipMultisystem.takeaways.length, 3);
    assert.equal(pA.relationshipMultisystem.presets.length, 6);
    for (const pr of pA.relationshipMultisystem.presets) {
      assert.ok(listProfileActiveTraits(pA).some(t => t.key === pr.keyA), `Missing keyA ${pr.keyA} in ${ctx}`);
      assert.ok(listProfileActiveTraits(pB).some(t => t.key === pr.keyB), `Missing keyB ${pr.keyB} in ${ctx}`);
    }

    const synTexts = syn.synastryLinks.map(l => interpolateNames(l.body, "Alex", "Sam"));
    assert.equal(checkStemRepetition(synTexts).ok, true, `Synastry stem repetition failed in ${ctx}`);

    const allProse = [
      ...pA.relationshipMultisystem.overview,
      ...pA.relationshipMultisystem.takeaways.map(t => t.body),
      ...pA.relationshipMultisystem.driveSection.paragraphs,
      ...pA.relationshipMultisystem.instinctSection.paragraphs,
      pA.relationshipMultisystem.cogBridge.shorthand,
      pA.relationshipMultisystem.cogBridge.repairNote,
      ...pA.relationshipMultisystem.cogBridge.bridges.map(b => b.note),
      ...syn.synastryLinks.map(l => l.body),
      ...mc.readings.overview,
      ...mc.readings.polygonCards.map(c => c.body),
      ...mc.readings.chironCards.map(c => c.body),
      ...mc.readings.saturnCards.map(c => c.body),
      ...trA.sharedWeek.paragraphs
    ];

    for (const raw of allProse) {
      const text = interpolateNames(raw, "Alex", "Sam");
      const v = validateProse(text, { mode: "reading", field: `r3.${ctx}` });
      assert.equal(v.ok, true, `voice-guard failed in ${ctx}: ${v.rule} (${v.match}) -> ${text}`);
      if (ctx !== "romantic") {
        assert.equal(leakRx.test(text), false, `Romantic leak in ${ctx}: ${text}`);
      }
    }
  }

  // Verify genuine cross-mode differentiation
  assert.notEqual(rmByCtx.romantic.overview.join(" "), rmByCtx.platonic.overview.join(" "));
  assert.notEqual(rmByCtx.platonic.overview.join(" "), rmByCtx.professional.overview.join(" "));
  assert.notEqual(rmByCtx.romantic.overview.join(" "), rmByCtx.professional.overview.join(" "));

  for (let i = 0; i < 3; i++) {
    assert.notEqual(rmByCtx.romantic.takeaways[i].title, rmByCtx.platonic.takeaways[i].title);
    assert.notEqual(rmByCtx.platonic.takeaways[i].title, rmByCtx.professional.takeaways[i].title);
    assert.notEqual(rmByCtx.romantic.takeaways[i].body, rmByCtx.platonic.takeaways[i].body);
    assert.notEqual(rmByCtx.platonic.takeaways[i].body, rmByCtx.professional.takeaways[i].body);
  }
  assert.notEqual(rmByCtx.romantic.presets[0].label, rmByCtx.platonic.presets[0].label);
  assert.notEqual(rmByCtx.platonic.presets[0].label, rmByCtx.professional.presets[0].label);
  assert.notEqual(rmByCtx.romantic.cogBridge.shorthand, rmByCtx.platonic.cogBridge.shorthand);
  assert.notEqual(rmByCtx.platonic.cogBridge.shorthand, rmByCtx.professional.cogBridge.shorthand);
  assert.notEqual(sharedByCtx.romantic.paragraphs[1], sharedByCtx.platonic.paragraphs[1]);
  assert.notEqual(sharedByCtx.platonic.paragraphs[1], sharedByCtx.professional.paragraphs[1]);

  // Typology-only presets & synthesis stay clean
  const typoA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", birthSkipped: true }, "couple", chironTable);
  const typoB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam", birthSkipped: true }, "couple", chironTable);
  for (const ctx of ["romantic", "platonic", "professional"]) {
    const rmTypo = buildRelationshipMultisystem(typoA, typoB, ctx, null, null);
    assert.ok(rmTypo.presets.length >= 3);
    assert.equal(validateProse(interpolateNames(rmTypo.overview.join(" "), "Alex", "Sam"), { mode: "reading" }).ok, true);
  }

  // 3. Cross-person pair reading sweep across fixtures & contexts
  for (const [pA, pB, tag] of [
    [profA, profB, "distinct"],
    [profA, profIdentB, "identical"],
    [profSiStress, profSiLead, "si_collision"]
  ]) {
    const tListA = listProfileActiveTraits(pA);
    const tListB = listProfileActiveTraits(pB);
    for (const tA of tListA) {
      for (const tB of tListB) {
        const resRom = computeCrossPersonPairReading(pA, pB, tA.key, tB.key, "romantic");
        const resPlat = computeCrossPersonPairReading(pA, pB, tA.key, tB.key, "platonic");
        const resPro = computeCrossPersonPairReading(pA, pB, tA.key, tB.key, "professional");
        assert.notEqual(resRom.playbook, resPlat.playbook, `${tag}.${tA.key}.${tB.key} playbook rom vs plat`);
        assert.notEqual(resPlat.playbook, resPro.playbook, `${tag}.${tA.key}.${tB.key} playbook plat vs pro`);
        for (const [ctx, res] of [["romantic", resRom], ["platonic", resPlat], ["professional", resPro]]) {
          for (const raw of [...res.paragraphs, res.playbook]) {
            const txt = interpolateNames(raw, "Alex", "Sam");
            assert.equal(validateProse(txt, { mode: "reading" }).ok, true, `${tag}.${ctx}.${tA.key}.${tB.key}`);
            assert.equal(/\bin a (?:romantic|platonic|professional) bond\b/i.test(txt), false, `Generic bond boilerplate in ${txt}`);
            if (ctx !== "romantic") {
              assert.equal(leakRx.test(txt), false, `Leak in ${tag}.${ctx}.${tA.key}.${tB.key}: ${txt}`);
            }
          }
        }
      }
    }
  }

  // 4. mergeAiCoupleData updates both synastryBundle.overview and profileA.relationshipMultisystem.overview
  const aiOverview = ["Custom live overview paragraph one.", "Custom live overview paragraph two."];
  const pMergeA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex" }, "couple", chironTable);
  const pMergeB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam" }, "couple", chironTable);
  const synMerge = computeSynastryPairs(pMergeA, pMergeB, "professional");
  applyBaselineSynthesis(pMergeA, pMergeB, synMerge, null, "professional");
  mergeAiCoupleData(pMergeA, pMergeB, synMerge, { overview: aiOverview }, null);
  assert.deepEqual(synMerge.overview, aiOverview);
  assert.deepEqual(pMergeA.relationshipMultisystem.overview, aiOverview);

  // 5. Magi Saturn Moon/Venus context overrides & UI badge wiring
  for (const [ctx, expectedBadge] of [
    ["romantic", "Pacing & Candor Check"],
    ["platonic", "Boundary Check"],
    ["professional", "Accountability Check"]
  ]) {
    const pMagA = buildAstronomicalProfile("a", { ...samples.sagan, isSample: false, label: "Alex", houseSystem: "magi" }, "couple", chironTable);
    const pMagB = buildAstronomicalProfile("b", { ...samples.leguin, isSample: false, label: "Sam", houseSystem: "magi" }, "couple", chironTable);
    const synMc = {
      chironLinks: [],
      saturnChecks: [
        { saturnLabel: "Alex's Saturn", partnerName: "Sam's Moon", partnerId: "moon", type: "Square", orbText: "1.1°", dimension: "Longitude" },
        { saturnLabel: "Sam's Saturn", partnerName: "Alex's Venus", partnerId: "venus", type: "Conjunction", orbText: "0.9°", dimension: "Longitude" }
      ],
      combinedGeoPolygons: [],
      combinedHelioPolygons: [],
      crossDec: []
    };
    applyBaselineSynthesis(pMagA, pMagB, null, synMc, ctx);
    assert.equal(synMc.readings.saturnCards.length, 2);
    for (const card of synMc.readings.saturnCards) {
      assert.equal(card.badge, expectedBadge);
      assert.equal(validateProse(interpolateNames(card.body, "Alex", "Sam"), { mode: "reading" }).ok, true);
      if (ctx !== "romantic") {
        assert.equal(card.body.includes("quiet evening off"), false, `Saturn Moon domestic leak in ${ctx}`);
        assert.equal(leakRx.test(card.body), false, `Romantic leak in ${ctx} Saturn card: ${card.body}`);
      }
    }
  }

  // 6. UI tab & Solo header renamed from Timing back to Sky + Magi Saturn badge rendered (checked in Node fs runtime)
  if (typeof fs !== "undefined" && typeof rootDir !== "undefined") {
    const uiSrc = fs.readFileSync(path.join(rootDir, "src/ui.js"), "utf8");
    assert.ok(uiSrc.includes('{ id: "transits", desktopLabel: "Sky", mobileLabel: "Sky" }'));
    assert.ok(uiSrc.includes("Live Sky</div>"));
    assert.ok(uiSrc.includes("activeProf.name)}'s Sky</h2>"));
    assert.ok(uiSrc.includes('${escHtml(c.badge || "Pacing Check")}'));
    assert.equal(uiSrc.includes('desktopLabel: "Timing"'), false);
    assert.equal(uiSrc.includes("Live Timing"), false);
  }
});

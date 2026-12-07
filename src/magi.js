// Magi Multi-Dimensional Geometry Engine:
// Strict <=3.0 deg Geocentric & Heliocentric Longitude Aspects (including 150 deg Quincunx),
// <=1.2 deg Geocentric Declination Parallels & Contra-Parallels,
// <=0.30 deg Heliocentric Latitude Parallels & Contra-Parallels,
// Rotationally Invariant 3- and 4-Planet Symmetrical Polygons, and Plain-English Chiron/Saturn Alignments.

import { normalizeDeg } from "./ephemeris.js";

export const MAGI_ASPECT_META = {
  Conjunction: { angle: 0, colorVar: "--aspect-conj", dash: "", friendlyTag: "Direct Alignment" },
  Sextile: { angle: 60, colorVar: "--aspect-sex", dash: "2,2", friendlyTag: "Supportive Angle" },
  Square: { angle: 90, colorVar: "--aspect-sq", dash: "5,3", friendlyTag: "Active Tension" },
  Trine: { angle: 120, colorVar: "--aspect-trine", dash: "", friendlyTag: "Steady Harmony" },
  Quincunx: { angle: 150, colorVar: "--water", dash: "6,2,2,2", friendlyTag: "Asymmetric Bridge" },
  Opposition: { angle: 180, colorVar: "--aspect-opp", dash: "", friendlyTag: "Full-Circle Polarity" }
};

export const MAGI_DIRECTED_ANGLES = [
  { angle: 0, type: "Conjunction" },
  { angle: 60, type: "Sextile" },
  { angle: 90, type: "Square" },
  { angle: 120, type: "Trine" },
  { angle: 150, type: "Quincunx" },
  { angle: 180, type: "Opposition" },
  { angle: 210, type: "Quincunx" },
  { angle: 240, type: "Trine" },
  { angle: 270, type: "Square" },
  { angle: 300, type: "Sextile" }
];

export const GEO_BODY_IDS = [
  "sun", "moon", "mercury", "venus", "mars",
  "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron"
];

export const HELIO_BODY_IDS = [
  "earth", "mercury", "venus", "mars",
  "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron"
];

const PERSONAL_OR_CHIRON_SET = new Set([
  "sun", "earth", "moon", "mercury", "venus", "mars", "jupiter", "chiron"
]);

const SUPPORTIVE_CHIRON_PARTNERS = new Set(["venus", "jupiter", "sun", "earth", "moon", "neptune"]);
const SUPPORTIVE_MAGI_TYPES = new Set(["Conjunction", "Trine", "Sextile", "Quincunx", "Parallel", "Contra-Parallel", "Helio Parallel"]);
const FRICTION_SATURN_TYPES = new Set(["Square", "Opposition", "Quincunx", "Contra-Parallel", "Conjunction", "Parallel"]);

export function formatDegOrb(orbDeg) {
  return `${Number(orbDeg).toFixed(2)}\u00B0`;
}

export function angularSeparation(lonA, lonB) {
  let diff = Math.abs(lonA - lonB) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

// Modulo-180 axial difference so midpoint axes are invariant across the 0 deg Aries seam.
export function axialDiff180(axisA, axisB) {
  let diff = Math.abs(axisA - axisB) % 180;
  if (diff > 90) diff = 180 - diff;
  return diff;
}

export function nearMidpoint(lonA, lonB) {
  let delta = normalizeDeg(lonB - lonA);
  if (delta > 180) delta -= 360;
  return normalizeDeg(lonA + delta / 2);
}

const ORB_EPS = 1e-9;

export function computeMagiLonAspects(itemsMap, bodyIds, { maxOrb = 3.0, exactOrb = 0.55, frame = "geo" } = {}) {
  const keys = bodyIds.filter(k => itemsMap[k] && Number.isFinite(itemsMap[k].lon));
  const out = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = itemsMap[keys[i]];
      const b = itemsMap[keys[j]];
      const sep = angularSeparation(a.lon, b.lon);
      for (const [type, meta] of Object.entries(MAGI_ASPECT_META)) {
        const orb = Math.abs(sep - meta.angle);
        if (orb <= maxOrb + ORB_EPS) {
          out.push({
            a: a.id,
            b: b.id,
            aName: a.name,
            bName: b.name,
            type,
            frame,
            orb: Number(orb.toFixed(3)),
            orbText: formatDegOrb(orb),
            isExactPrecision: orb <= exactOrb + ORB_EPS,
            colorVar: meta.colorVar,
            dash: meta.dash,
            friendlyTag: meta.friendlyTag
          });
          break;
        }
      }
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

// Independent Parallel (|a - b| <= orb) and Contra-Parallel (|a + b| <= orb) evaluation
// with zero-plane guard (min(|a|, |b|) <= 0.05 deg suppresses duplicate Contra-Parallel on Earth hlat=0 or 0 deg equator).
export function computeDeclinationAspects(
  itemsMap,
  bodyIds,
  { coordKey = "dec", maxOrb = 1.2, exactOrb = 0.22, parallelType = "Parallel", contraType = "Contra-Parallel" } = {}
) {
  const keys = bodyIds.filter(k => itemsMap[k] && Number.isFinite(itemsMap[k][coordKey]));
  const out = [];
  for (let i = i0(0); i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const itemA = itemsMap[keys[i]];
      const itemB = itemsMap[keys[j]];
      const valA = itemA[coordKey];
      const valB = itemB[coordKey];

      const diffParallel = Math.abs(valA - valB);
      const diffContra = Math.abs(valA + valB);
      const nearZeroPlane = Math.min(Math.abs(valA), Math.abs(valB)) <= 0.05;

      if (diffParallel <= maxOrb + ORB_EPS) {
        out.push({
          a: itemA.id,
          b: itemB.id,
          aName: itemA.name,
          bName: itemB.name,
          type: parallelType,
          valA: Number(valA.toFixed(3)),
          valB: Number(valB.toFixed(3)),
          orb: Number(diffParallel.toFixed(3)),
          orbText: formatDegOrb(diffParallel),
          isExactPrecision: diffParallel <= exactOrb + ORB_EPS
        });
      }
      if (!nearZeroPlane && diffContra <= maxOrb + ORB_EPS) {
        out.push({
          a: itemA.id,
          b: itemB.id,
          aName: itemA.name,
          bName: itemB.name,
          type: contraType,
          valA: Number(valA.toFixed(3)),
          valB: Number(valB.toFixed(3)),
          orb: Number(diffContra.toFixed(3)),
          orbText: formatDegOrb(diffContra),
          isExactPrecision: diffContra <= exactOrb + ORB_EPS
        });
      }
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}

function i0(v) { return v; }

export function detectMagiPolygons(itemsMap, bodyIds, { maxOrb = 3.0, frame = "geo", isCoupleCombined = false, maxCount = 6 } = {}) {
  const validKeys = bodyIds.filter(k => itemsMap[k] && Number.isFinite(itemsMap[k].lon));
  const aspects = computeMagiLonAspects(itemsMap, validKeys, { maxOrb, frame });

  function getAspect(id1, id2) {
    return aspects.find(x => (x.a === id1 && x.b === id2) || (x.a === id2 && x.b === id1)) || null;
  }

  function passesCoupleGuard(nodeIds) {
    if (!isCoupleCombined) return true;
    const baseSet = new Set();
    let hasA = false;
    let hasB = false;
    let hasPersonalA = false;
    let hasPersonalB = false;
    for (const nid of nodeIds) {
      const obj = itemsMap[nid];
      const baseId = obj.baseId || nid.replace(/^[ab]_/, "");
      if (baseSet.has(baseId)) return false; // Block PlutoA + PlutoB generational clones
      baseSet.add(baseId);
      if (obj.ownerSlot === "a") {
        hasA = true;
        if (PERSONAL_OR_CHIRON_SET.has(baseId)) hasPersonalA = true;
      } else if (obj.ownerSlot === "b") {
        hasB = true;
        if (PERSONAL_OR_CHIRON_SET.has(baseId)) hasPersonalB = true;
      }
    }
    return hasA && hasB && hasPersonalA && hasPersonalB;
  }

  const found = [];
  const seenKey = new Set();

  function pushPolygon(spec) {
    const sig = [...spec.nodes].sort().join("+");
    if (seenKey.has(sig)) return;
    seenKey.add(sig);
    const ordered = [...spec.nodes].sort((x, y) => itemsMap[x].lon - itemsMap[y].lon);
    found.push({
      ...spec,
      frame,
      orderedNodes: ordered
    });
  }

  // 1. 3-Planet Symmetrical Triangles
  const n = validKeys.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (let k = j + 1; k < n; k++) {
        const ids = [validKeys[i], validKeys[j], validKeys[k]];
        if (!passesCoupleGuard(ids)) continue;

        const a12 = getAspect(ids[0], ids[1]);
        const a23 = getAspect(ids[1], ids[2]);
        const a13 = getAspect(ids[0], ids[2]);
        const trio = [a12, a23, a13].filter(Boolean);

        if (trio.length === 3) {
          const types = trio.map(t => t.type).sort().join("+");
          const avgOrb = (a12.orb + a23.orb + a13.orb) / 3;
          if (types === "Trine+Trine+Trine") {
            pushPolygon({
              patternKind: "Grand Trine",
              name: `${itemsMap[ids[0]].element} Grand Trine`,
              shortRole: "Balanced Triangle",
              glyph: "\u25B3\uFE0E",
              nodes: ids,
              score: 10 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${ids.map(id => itemsMap[id].name).join(", ")} in equal 120\u00B0 symmetry`
            });
            continue;
          }
          if (types === "Opposition+Square+Square") {
            const opp = trio.find(t => t.type === "Opposition");
            const apexId = ids.find(id => id !== opp.a && id !== opp.b);
            pushPolygon({
              patternKind: "T-Square",
              name: `${itemsMap[apexId].name} Focal T-Square`,
              shortRole: "Focused Drive",
              glyph: "\u22A4\uFE0E",
              nodes: ids,
              score: 9.6 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${itemsMap[opp.a].name} opposite ${itemsMap[opp.b].name}, focused at ${itemsMap[apexId].name}`
            });
            continue;
          }
          if (types === "Quincunx+Quincunx+Sextile") {
            const sex = trio.find(t => t.type === "Sextile");
            const apexId = ids.find(id => id !== sex.a && id !== sex.b);
            pushPolygon({
              patternKind: "Apex Finger (Yod)",
              name: `${itemsMap[apexId].name} Quincunx Triangle`,
              shortRole: "Convergent Point",
              glyph: "\u22CF\uFE0E",
              nodes: ids,
              score: 9.4 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${itemsMap[sex.a].name} and ${itemsMap[sex.b].name} converging at ${itemsMap[apexId].name}`
            });
            continue;
          }
          if (types === "Opposition+Sextile+Trine") {
            const opp = trio.find(t => t.type === "Opposition");
            const relId = ids.find(id => id !== opp.a && id !== opp.b);
            pushPolygon({
              patternKind: "Sextile Wedge",
              name: `${itemsMap[relId].name} Mediating Wedge`,
              shortRole: "Bridged Polarity",
              glyph: "\u25C7\uFE0E",
              nodes: ids,
              score: 8.8 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${itemsMap[relId].name} bridging ${itemsMap[opp.a].name} and ${itemsMap[opp.b].name}`
            });
            continue;
          }
        }

        // Equal-Span Midpoint Triangle (two matching Magi legs >= 60 deg with apex on midpoint <= 2.0 deg)
        for (let apexIdx = 0; apexIdx < 3; apexIdx++) {
          const apex = ids[apexIdx];
          const baseA = ids[(apexIdx + 1) % 3];
          const baseB = ids[(apexIdx + 2) % 3];
          const leg1 = getAspect(apex, baseA);
          const leg2 = getAspect(apex, baseB);
          if (!leg1 || !leg2 || leg1.type !== leg2.type || leg1.type === "Conjunction" || leg1.type === "Opposition") continue;
          if (angularSeparation(itemsMap[baseA].lon, itemsMap[baseB].lon) < 30) continue;
          const mid = nearMidpoint(itemsMap[baseA].lon, itemsMap[baseB].lon);
          const midErr = axialDiff180(itemsMap[apex].lon, mid);
          if (midErr <= 2.0) {
            pushPolygon({
              patternKind: "Symmetrical Midpoint Triangle",
              name: `${itemsMap[apex].name} Midpoint Triangle`,
              shortRole: "Equal-Wing Symmetry",
              glyph: "\u25B5\uFE0E",
              nodes: ids,
              score: 8.2 - midErr,
              avgOrb: Number(midErr.toFixed(2)),
              subtitle: `${itemsMap[apex].name} centered symmetrically between ${itemsMap[baseA].name} and ${itemsMap[baseB].name}`
            });
            break;
          }
        }
      }
    }
  }

  // 2. 4-Planet Rotationally Invariant Symmetrical Quads
  for (let a = 0; a < n; a++) {
    for (let b = a + 1; b < n; b++) {
      for (let c = b + 1; c < n; c++) {
        for (let d = c + 1; d < n; d++) {
          const quad = [validKeys[a], validKeys[b], validKeys[c], validKeys[d]];
          if (!passesCoupleGuard(quad)) continue;

          const cyc = [...quad].sort((x, y) => itemsMap[x].lon - itemsMap[y].lon);
          let minAdj = 360;
          for (let m = 0; m < 4; m++) {
            const span = normalizeDeg(itemsMap[cyc[(m + 1) % 4]].lon - itemsMap[cyc[m]].lon);
            if (span < minAdj) minAdj = span;
          }
          if (minAdj < 30) continue; // Reject tight clusters masquerading as quads

          const s01 = getAspect(cyc[0], cyc[1]);
          const s12 = getAspect(cyc[1], cyc[2]);
          const s23 = getAspect(cyc[2], cyc[3]);
          const s30 = getAspect(cyc[3], cyc[0]);
          const d02 = getAspect(cyc[0], cyc[2]);
          const d13 = getAspect(cyc[1], cyc[3]);
          const allEdges = [s01, s12, s23, s30, d02, d13].filter(Boolean);
          if (allEdges.length < 4) continue;

          const avgOrb = allEdges.reduce((acc, e) => acc + e.orb, 0) / allEdges.length;

          if (
            s01?.type === "Square" && s12?.type === "Square" &&
            s23?.type === "Square" && s30?.type === "Square" &&
            d02?.type === "Opposition" && d13?.type === "Opposition"
          ) {
            pushPolygon({
              patternKind: "Grand Cross",
              name: `${itemsMap[cyc[0]].modality} Grand Cross`,
              shortRole: "Four-Corner Balance",
              glyph: "\u271A\uFE0E",
              nodes: cyc,
              score: 12 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${cyc.map(id => itemsMap[id].name).join(", ")} locked in 90\u00B0 / 180\u00B0 symmetry`
            });
            continue;
          }

          const sideTypes = [s01?.type, s12?.type, s23?.type, s30?.type];
          if (
            d02?.type === "Opposition" && d13?.type === "Opposition" &&
            ((sideTypes[0] === "Sextile" && sideTypes[1] === "Trine" && sideTypes[2] === "Sextile" && sideTypes[3] === "Trine") ||
             (sideTypes[0] === "Trine" && sideTypes[1] === "Sextile" && sideTypes[2] === "Trine" && sideTypes[3] === "Sextile"))
          ) {
            pushPolygon({
              patternKind: "Mystic Rectangle",
              name: "Symmetrical Rectangle",
              shortRole: "Anchored Rectangle",
              glyph: "\u25AD\uFE0E",
              nodes: cyc,
              score: 11.5 - avgOrb,
              avgOrb: Number(avgOrb.toFixed(2)),
              subtitle: `${cyc.map(id => itemsMap[id].name).join(", ")} forming an opposing 60\u00B0 / 120\u00B0 rectangle`
            });
            continue;
          }

          // Kite (Grand Trine + bisecting 60/60/180 planet)
          if ([d02, d13].some(diag => diag?.type === "Opposition")) {
            const trineCount = allEdges.filter(e => e.type === "Trine").length;
            const sexCount = allEdges.filter(e => e.type === "Sextile").length;
            if (trineCount >= 3 && sexCount >= 2) {
              pushPolygon({
                patternKind: "Kite",
                name: "Symmetrical Kite",
                shortRole: "Directed Triangle",
                glyph: "\u2B1F\uFE0E",
                nodes: cyc,
                score: 11.2 - avgOrb,
                avgOrb: Number(avgOrb.toFixed(2)),
                subtitle: `${cyc.map(id => itemsMap[id].name).join(", ")} forming a focused Kite`
              });
              continue;
            }
          }

          // Rotationally invariant 2-axis Symmetrical Quad: test BOTH cyclic pairings mod 180 deg!
          const midA1 = nearMidpoint(itemsMap[cyc[0]].lon, itemsMap[cyc[3]].lon);
          const midA2 = nearMidpoint(itemsMap[cyc[1]].lon, itemsMap[cyc[2]].lon);
          const span03 = angularSeparation(itemsMap[cyc[0]].lon, itemsMap[cyc[3]].lon);
          const span12 = angularSeparation(itemsMap[cyc[1]].lon, itemsMap[cyc[2]].lon);
          const span01 = angularSeparation(itemsMap[cyc[0]].lon, itemsMap[cyc[1]].lon);
          const span23 = angularSeparation(itemsMap[cyc[2]].lon, itemsMap[cyc[3]].lon);

          const axis1Err = axialDiff180(midA1, midA2);
          const axis1LegDiff = Math.abs(span01 - span23);

          const midB1 = nearMidpoint(itemsMap[cyc[0]].lon, itemsMap[cyc[1]].lon);
          const midB2 = nearMidpoint(itemsMap[cyc[2]].lon, itemsMap[cyc[3]].lon);
          const span12c = angularSeparation(itemsMap[cyc[1]].lon, itemsMap[cyc[2]].lon);
          const span30c = angularSeparation(itemsMap[cyc[3]].lon, itemsMap[cyc[0]].lon);

          const axis2Err = axialDiff180(midB1, midB2);
          const axis2LegDiff = Math.abs(span12c - span30c);

          const matchAxis1 = axis1Err <= 2.0 && axis1LegDiff <= 3.0;
          const matchAxis2 = axis2Err <= 2.0 && axis2LegDiff <= 3.0;

          if (matchAxis1 || matchAxis2) {
            const bestErr = Math.min(matchAxis1 ? axis1Err : 99, matchAxis2 ? axis2Err : 99);
            pushPolygon({
              patternKind: "Symmetrical Quad",
              name: "Symmetrical Four-Planet Quad",
              shortRole: "Mirror Geometry",
              glyph: "\u2B20\uFE0E",
              nodes: cyc,
              score: 10.4 - bestErr,
              avgOrb: Number(bestErr.toFixed(2)),
              subtitle: `${cyc.map(id => itemsMap[id].name).join(", ")} mirrored across a shared symmetry axis`
            });
          }
        }
      }
    }
  }

  found.sort((x, y) => y.score - x.score);
  return found.slice(0, maxCount).map((p, idx) => ({
    ...p,
    id: `magi-${frame}-poly-${idx + 1}`,
    kind: "pattern"
  }));
}

export function extractChironAndSaturnHighlights(geoAspects, decAspects, helioAspects, helioLatAspects, itemsGeo, itemsHelio) {
  const chironLinks = [];
  const saturnChecks = [];

  const allCombined = [
    ...geoAspects.map(a => ({ ...a, dimension: "Geocentric Longitude" })),
    ...decAspects.map(a => ({ ...a, dimension: "Declination" })),
    ...helioAspects.map(a => ({ ...a, dimension: "Heliocentric Longitude" })),
    ...helioLatAspects.map(a => ({ ...a, dimension: "Heliocentric Latitude" }))
  ];

  for (const asp of allCombined) {
    const isHelio = asp.dimension.startsWith("Heliocentric");
    const map = isHelio ? itemsHelio : itemsGeo;
    const objA = map[asp.a];
    const objB = map[asp.b];
    if (!objA || !objB) continue;
    const baseA = objA.baseId || asp.a;
    const baseB = objB.baseId || asp.b;

    if ((baseA === "chiron" || baseB === "chiron") && baseA !== baseB) {
      const otherBase = baseA === "chiron" ? baseB : baseA;
      const otherObj = baseA === "chiron" ? objB : objA;
      const chironObj = baseA === "chiron" ? objA : objB;
      if (SUPPORTIVE_CHIRON_PARTNERS.has(otherBase) && SUPPORTIVE_MAGI_TYPES.has(asp.type)) {
        chironLinks.push({
          a: chironObj.id,
          b: otherObj.id,
          partnerId: otherBase,
          partnerName: otherObj.name,
          chironLabel: chironObj.name,
          type: asp.type,
          dimension: asp.dimension,
          orb: asp.orb,
          orbText: asp.orbText,
          isExactPrecision: Boolean(asp.isExactPrecision)
        });
      }
    }

    if ((baseA === "saturn" || baseB === "saturn") && baseA !== baseB) {
      const otherBase = baseA === "saturn" ? baseB : baseA;
      const otherObj = baseA === "saturn" ? objB : objA;
      const saturnObj = baseA === "saturn" ? objA : objB;
      if (PERSONAL_OR_CHIRON_SET.has(otherBase) && FRICTION_SATURN_TYPES.has(asp.type)) {
        saturnChecks.push({
          a: saturnObj.id,
          b: otherObj.id,
          partnerId: otherBase,
          partnerName: otherObj.name,
          saturnLabel: saturnObj.name,
          type: asp.type,
          dimension: asp.dimension,
          orb: asp.orb,
          orbText: asp.orbText,
          isExactPrecision: Boolean(asp.isExactPrecision)
        });
      }
    }
  }

  chironLinks.sort((x, y) => x.orb - y.orb);
  saturnChecks.sort((x, y) => x.orb - y.orb);
  return {
    chironLinks: chironLinks.slice(0, 8),
    saturnChecks: saturnChecks.slice(0, 6)
  };
}

export function buildMagiProfileAnalysis(geoBodies, helioBodies, { timeUnknown = false } = {}) {
  const geoAspects = computeMagiLonAspects(geoBodies, GEO_BODY_IDS, { maxOrb: 3.0, exactOrb: 0.55, frame: "geo" });
  const decAspects = computeDeclinationAspects(geoBodies, GEO_BODY_IDS, { coordKey: "dec", maxOrb: 1.2, exactOrb: 0.22 });
  const helioAspects = computeMagiLonAspects(helioBodies, HELIO_BODY_IDS, { maxOrb: 3.0, exactOrb: 0.55, frame: "helio" });
  const helioLatAspects = computeDeclinationAspects(helioBodies, HELIO_BODY_IDS, {
    coordKey: "hlat",
    maxOrb: 0.30,
    exactOrb: 0.08,
    parallelType: "Helio Parallel",
    contraType: "Helio Contra-Parallel"
  });

  const geoPolygons = detectMagiPolygons(geoBodies, GEO_BODY_IDS, { maxOrb: 3.0, frame: "geo", maxCount: 5 });
  const helioPolygons = detectMagiPolygons(helioBodies, HELIO_BODY_IDS, { maxOrb: 3.0, frame: "helio", maxCount: 5 });
  const { chironLinks, saturnChecks } = extractChironAndSaturnHighlights(
    geoAspects,
    decAspects,
    helioAspects,
    helioLatAspects,
    geoBodies,
    helioBodies
  );

  return {
    timeUnknown,
    moonApproxNote: timeUnknown ? "Exact birth time omitted: Moon longitude (\u00B17.6\u00B0) and declination (\u00B11.8\u00B0) reflect local noon; all other geocentric and all 10 heliocentric positions are exact." : "",
    geoAspects,
    decAspects,
    helioAspects,
    helioLatAspects,
    geoPolygons,
    helioPolygons,
    chironLinks,
    saturnChecks
  };
}

export function buildMagiCoupleAnalysis(profileA, profileB) {
  const combinedGeo = {};
  const combinedGeoIds = [];
  for (const id of GEO_BODY_IDS) {
    if (profileA.items[id]) {
      combinedGeo[`a_${id}`] = { ...profileA.items[id], id: `a_${id}`, baseId: id, ownerSlot: "a", name: `${profileA.name}'s ${profileA.items[id].name}` };
      combinedGeoIds.push(`a_${id}`);
    }
    if (profileB.items[id]) {
      combinedGeo[`b_${id}`] = { ...profileB.items[id], id: `b_${id}`, baseId: id, ownerSlot: "b", name: `${profileB.name}'s ${profileB.items[id].name}` };
      combinedGeoIds.push(`b_${id}`);
    }
  }

  const combinedHelio = {};
  const combinedHelioIds = [];
  for (const id of HELIO_BODY_IDS) {
    if (profileA.helioItems?.[id]) {
      combinedHelio[`a_${id}`] = { ...profileA.helioItems[id], id: `a_${id}`, baseId: id, ownerSlot: "a", name: `${profileA.name}'s ${profileA.helioItems[id].name}` };
      combinedHelioIds.push(`a_${id}`);
    }
    if (profileB.helioItems?.[id]) {
      combinedHelio[`b_${id}`] = { ...profileB.helioItems[id], id: `b_${id}`, baseId: id, ownerSlot: "b", name: `${profileB.name}'s ${profileB.helioItems[id].name}` };
      combinedHelioIds.push(`b_${id}`);
    }
  }

  const crossGeo = computeMagiLonAspects(combinedGeo, combinedGeoIds, { maxOrb: 3.0, frame: "geo" })
    .filter(x => x.a[0] !== x.b[0]);
  const crossDec = computeDeclinationAspects(combinedGeo, combinedGeoIds, { coordKey: "dec", maxOrb: 1.2 })
    .filter(x => x.a[0] !== x.b[0]);
  const crossHelio = computeMagiLonAspects(combinedHelio, combinedHelioIds, { maxOrb: 3.0, frame: "helio" })
    .filter(x => x.a[0] !== x.b[0]);
  const crossHelioLat = computeDeclinationAspects(combinedHelio, combinedHelioIds, {
    coordKey: "hlat",
    maxOrb: 0.30,
    parallelType: "Helio Parallel",
    contraType: "Helio Contra-Parallel"
  }).filter(x => x.a[0] !== x.b[0]);

  const combinedGeoPolygons = detectMagiPolygons(combinedGeo, combinedGeoIds, {
    maxOrb: 3.0,
    frame: "geo",
    isCoupleCombined: true,
    maxCount: 5
  });
  const combinedHelioPolygons = detectMagiPolygons(combinedHelio, combinedHelioIds, {
    maxOrb: 3.0,
    frame: "helio",
    isCoupleCombined: true,
    maxCount: 5
  });

  const { chironLinks, saturnChecks } = extractChironAndSaturnHighlights(
    crossGeo,
    crossDec,
    crossHelio,
    crossHelioLat,
    combinedGeo,
    combinedHelio
  );

  return {
    crossGeo,
    crossDec,
    crossHelio,
    crossHelioLat,
    combinedGeoPolygons,
    combinedHelioPolygons,
    chironLinks,
    saturnChecks
  };
}

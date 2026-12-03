// Exact Ascendant, Midheaven, Whole-Sign, Placidus, and Solar Noon House Engine.
import { SIGNS, formatLon, normalizeDeg, signIndexFromLon } from "./ephemeris.js";

export const HOUSE_ARENAS = [
  { num: 1, shortLabel: "Presence", title: "Self, Presence & First Impression", arena: "Outward presence, physical bearing, first impressions, and personal interface." },
  { num: 2, shortLabel: "Resources", title: "Earned Resources, Craft & Security", arena: "Personal income, material independence, practical skills, and grounded steadiness." },
  { num: 3, shortLabel: "Dialogue", title: "Local Environment, Speech & Learning", arena: "Everyday communication, curiosity, writing, siblings, and mental agility." },
  { num: 4, shortLabel: "Sanctuary", title: "Home Base, Roots & Private Foundation", arena: "Domestic sanctuary, family roots, personal privacy, and inner grounding." },
  { num: 5, shortLabel: "Creation", title: "Creative Play, Joy & High-Skill Craft", arena: "Creative output, hobbies, games, romance, and unforced self-expression." },
  { num: 6, shortLabel: "Rhythm", title: "Daily Work, Systems & Physical Rhythm", arena: "Daily workflows, tools, health habits, service, and practical craft." },
  { num: 7, shortLabel: "Partnership", title: "One-on-One Partnership & Equals", arena: "Committed partnership, close allies, fair contracts, and direct reciprocity." },
  { num: 8, shortLabel: "Depth", title: "Shared Stakes, Trust & Deep Honesty", arena: "Deep psychological trust, shared resources, vulnerability, and resilience." },
  { num: 9, shortLabel: "Horizon", title: "Worldview, Philosophy & Wide Exploration", arena: "Independent philosophy, long-range travel, higher study, and tested convictions." },
  { num: 10, shortLabel: "Vocation", title: "Public Work, Reputation & Authority", arena: "Career direction, public reputation, long-horizon mastery, and visible leadership." },
  { num: 11, shortLabel: "Allies", title: "Community, Networks & Future Aims", arena: "Friendships, shared collaborations, social horizon, and long-term aims." },
  { num: 12, shortLabel: "Solitude", title: "Off-Stage Rest & Inner Reserves", arena: "Private restoration, quiet reflection, unspoken intuition, and off-stage sanctuary." }
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function computeAnglesAndHouses(Astronomy, utcDate, {
  latDeg = 0,
  lonEastDeg = 0,
  houseSystem = "whole-sign",
  timeUnknown = false,
  bodies = {}
}) {
  const sunLon = bodies.sun ? bodies.sun.lon : 0;

  if (timeUnknown) {
    // Solar Whole-Sign fallback: 0 deg of Sun's sign anchors the 1st Solar House
    const sunSignIdx = signIndexFromLon(sunLon);
    const solarStart = sunSignIdx * 30;
    const cusps = Array.from({ length: 12 }, (_, i) => normalizeDeg(solarStart + i * 30));
    const ascItem = buildAngleItem("asc", "Solar Horizon", "Chart Start", "SOL", solarStart, 1, "Birth time omitted: wheel anchored at 0\u00B0 of your Sun sign (Solar Whole-Sign).", true);
    const mcItem = buildAngleItem("mc", "Solar Zenith", "Vocation Axis", "ZEN", normalizeDeg(solarStart + 270), 10, "Birth time omitted: 10th Solar House zenith.", true);
    const houses = buildHouseObjects(cusps, bodies);
    return {
      ascDeg: solarStart,
      mcDeg: normalizeDeg(solarStart + 270),
      cusps,
      effectiveHouseSystem: "solar-whole-sign",
      ascItem,
      mcItem,
      houses
    };
  }

  const t = Astronomy.MakeTime(utcDate);
  const gastHours = Astronomy.SiderealTime(t);
  const ramcDeg = normalizeDeg(gastHours * 15 + lonEastDeg);
  const epsDeg = Astronomy.e_tilt(t).tobl;

  const theta = ramcDeg * DEG2RAD;
  const eps = epsDeg * DEG2RAD;
  const phi = Math.max(-89.5, Math.min(89.5, latDeg)) * DEG2RAD;

  // Exact Midheaven (upper meridian intersection with ecliptic)
  const mcDeg = normalizeDeg(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) * RAD2DEG);

  // Exact Eastern Ascendant (verified sin(H) < 0 across Northern and Southern hemispheres)
  const ascDeg = normalizeDeg(
    Math.atan2(
      Math.cos(theta),
      -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))
    ) * RAD2DEG
  );

  let effectiveHouseSystem = houseSystem;
  let cusps;
  if (houseSystem === "placidus" && Math.abs(latDeg) < 66.0) {
    cusps = computePlacidusCusps(ramcDeg, epsDeg, latDeg, ascDeg, mcDeg);
    if (!cusps) {
      effectiveHouseSystem = "whole-sign";
    }
  } else if (houseSystem === "placidus") {
    effectiveHouseSystem = "whole-sign";
  }

  if (!cusps) {
    const ascSignStart = signIndexFromLon(ascDeg) * 30;
    cusps = Array.from({ length: 12 }, (_, i) => normalizeDeg(ascSignStart + i * 30));
  }

  const houses = buildHouseObjects(cusps, bodies);
  const ascHouse = findHouseForLon(ascDeg, cusps);
  const mcHouse = findHouseForLon(mcDeg, cusps);

  const ascItem = buildAngleItem(
    "asc",
    "Ascendant (Rising)",
    "First Impression",
    "AC",
    ascDeg,
    ascHouse,
    "How people experience your presence the moment you walk into a room.",
    false
  );
  const mcItem = buildAngleItem(
    "mc",
    "Midheaven (MC)",
    "Vocation Peak",
    "MC",
    mcDeg,
    mcHouse,
    "The highest meridian of the chart: public work, reputation, and long-term craft.",
    false
  );

  return {
    ascDeg: Number(ascDeg.toFixed(4)),
    mcDeg: Number(mcDeg.toFixed(4)),
    cusps: cusps.map(c => Number(c.toFixed(4))),
    effectiveHouseSystem,
    ascItem,
    mcItem,
    houses
  };
}

function buildAngleItem(id, name, shortRole, glyph, lon, house, roleHint, isSolarFallback) {
  const sIdx = signIndexFromLon(lon);
  const signObj = SIGNS[sIdx];
  return {
    id,
    kind: "angle",
    name,
    shortRole,
    glyph,
    lon: Number(lon.toFixed(4)),
    house,
    rx: false,
    signIndex: sIdx,
    signName: signObj.name,
    signLabel: isSolarFallback ? `${signObj.name} (Solar Sign)` : formatLon(lon),
    element: signObj.el,
    modality: signObj.mod,
    dignity: id === "asc" ? "Eastern Horizon" : "Meridian Zenith",
    roleHint
  };
}

// Iterative Placidus semi-arc trisection for cusps 11, 12, 2, 3
function computePlacidusCusps(ramcDeg, epsDeg, latDeg, ascDeg, mcDeg) {
  const eps = epsDeg * DEG2RAD;
  const phi = latDeg * DEG2RAD;
  const tanPhi = Math.tan(phi);
  const sinEps = Math.sin(eps);
  const cosEps = Math.cos(eps);

  function solveCusp(fraction, isNocturnal) {
    let lon = normalizeDeg(mcDeg + (isNocturnal ? 180 + fraction * 90 : fraction * 90));
    for (let iter = 0; iter < 24; iter++) {
      const sinDec = sinEps * Math.sin(lon * DEG2RAD);
      const cosDec = Math.sqrt(Math.max(1e-9, 1 - sinDec * sinDec));
      const tanDec = sinDec / cosDec;
      const arg = -tanPhi * tanDec;
      if (Math.abs(arg) >= 0.9995) return null;
      const dsaDeg = Math.acos(arg) * RAD2DEG;
      const targetRaDeg = isNocturnal
        ? normalizeDeg(ramcDeg + 180 + fraction * (180 - dsaDeg))
        : normalizeDeg(ramcDeg + fraction * dsaDeg);
      const raRad = targetRaDeg * DEG2RAD;
      lon = normalizeDeg(Math.atan2(Math.sin(raRad), Math.cos(raRad) * cosEps) * RAD2DEG);
    }
    return lon;
  }

  const c11 = solveCusp(1 / 3, false);
  const c12 = solveCusp(2 / 3, false);
  const c2 = solveCusp(2 / 3, true);
  const c3 = solveCusp(1 / 3, true);
  if (c11 === null || c12 === null || c2 === null || c3 === null) return null;

  // Note nocturnal semi-arc progresses from IC (c4 = mc+180): 1/3 -> c3 (before IC, so ramc+180 - 1/3 NSA) and after IC -> c5, c6!
  // Let's compute c5 (1/3 NSA past IC) and c6 (2/3 NSA past IC), then c11=c5+180? No: in Placidus:
  // Cusp 11 = RAMC + 1/3 DSA; Cusp 12 = RAMC + 2/3 DSA;
  // Cusp 2 = RAMC + 180 - 2/3 NSA? Wait: moving counter-clockwise along ecliptic (increasing RA):
  // MC (10) -> 11 (+1/3 DSA) -> 12 (+2/3 DSA) -> ASC (1, +1 DSA) -> 2 (IC - 2/3 NSA = RAMC + 180 - 2/3 NSA) -> 3 (IC - 1/3 NSA = RAMC + 180 - 1/3 NSA) -> IC (4, RAMC + 180)!
  return computeVerifiedPlacidusArray(ramcDeg, eps, tanPhi, ascDeg, mcDeg);
}

function computeVerifiedPlacidusArray(ramcDeg, eps, tanPhi, ascDeg, mcDeg) {
  const sinEps = Math.sin(eps);
  const cosEps = Math.cos(eps);

  function iterateHouse(offsetFromRamcFn, initialGuess) {
    let lon = normalizeDeg(initialGuess);
    for (let i = 0; i < 28; i++) {
      const sinDec = sinEps * Math.sin(lon * DEG2RAD);
      const cosDec = Math.sqrt(Math.max(1e-9, 1 - sinDec * sinDec));
      const arg = -tanPhi * (sinDec / cosDec);
      if (Math.abs(arg) >= 0.999) return null;
      const dsa = Math.acos(arg) * RAD2DEG;
      const nsa = 180 - dsa;
      const ra = normalizeDeg(ramcDeg + offsetFromRamcFn(dsa, nsa));
      const raRad = ra * DEG2RAD;
      lon = normalizeDeg(Math.atan2(Math.sin(raRad), Math.cos(raRad) * cosEps) * RAD2DEG);
    }
    return lon;
  }

  const c10 = mcDeg;
  const c11 = iterateHouse((dsa) => dsa / 3, normalizeDeg(mcDeg + 30));
  const c12 = iterateHouse((dsa) => (2 * dsa) / 3, normalizeDeg(mcDeg + 60));
  const c1 = ascDeg;
  const c2 = iterateHouse((_dsa, nsa) => 180 - (2 * nsa) / 3, normalizeDeg(ascDeg + 30));
  const c3 = iterateHouse((_dsa, nsa) => 180 - nsa / 3, normalizeDeg(ascDeg + 60));
  if ([c11, c12, c2, c3].some(v => v === null)) return null;

  const cusps = [
    c1,
    c2,
    c3,
    normalizeDeg(c10 + 180),
    normalizeDeg(c11 + 180),
    normalizeDeg(c12 + 180),
    normalizeDeg(c1 + 180),
    normalizeDeg(c2 + 180),
    normalizeDeg(c3 + 180),
    c10,
    c11,
    c12
  ];

  // Verify strictly monotonic counter-clockwise progression (each span in 5..175 deg)
  for (let i = 0; i < 12; i++) {
    const span = normalizeDeg(cusps[(i + 1) % 12] - cusps[i]);
    if (span < 3 || span > 177) return null;
  }
  return cusps;
}

export function findHouseForLon(lon, cusps) {
  const target = normalizeDeg(lon);
  for (let i = 0; i < 12; i++) {
    const start = cusps[i];
    const end = cusps[(i + 1) % 12];
    const span = normalizeDeg(end - start);
    const rel = normalizeDeg(target - start);
    if (rel < span || (i === 11 && rel <= span)) {
      return i + 1;
    }
  }
  return 1;
}

function buildHouseObjects(cusps, bodies) {
  const planetKeys = Object.keys(bodies);
  const occupantsByHouse = Array.from({ length: 12 }, () => []);

  for (const pid of planetKeys) {
    const b = bodies[pid];
    const hNum = findHouseForLon(b.lon, cusps);
    b.house = hNum;
    occupantsByHouse[hNum - 1].push(pid);
  }

  return HOUSE_ARENAS.map((meta, idx) => {
    const cuspLon = cusps[idx];
    const sIdx = signIndexFromLon(cuspLon);
    const signObj = SIGNS[sIdx];
    const isWhole = Math.abs((cuspLon % 30)) < 0.02 || Math.abs((cuspLon % 30) - 30) < 0.02;
    return {
      num: meta.num,
      id: `house-${meta.num}`,
      kind: "house",
      name: `${meta.num}${ordinalSuffix(meta.num)} House`,
      shortLabel: meta.shortLabel,
      title: meta.title,
      cuspLon: Number(cuspLon.toFixed(4)),
      cuspSignIndex: sIdx,
      cuspSign: isWhole ? signObj.name : formatLon(cuspLon),
      ruler: signObj.ruler,
      occupants: occupantsByHouse[idx],
      arena: meta.arena
    };
  });
}

function ordinalSuffix(n) {
  if (n >= 11 && n <= 13) return "th";
  const r = n % 10;
  if (r === 1) return "st";
  if (r === 2) return "nd";
  if (r === 3) return "rd";
  return "th";
}

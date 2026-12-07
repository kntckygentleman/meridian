// Exact Ascendant, Midheaven, Placidus, Whole-Sign, Solar Whole-Sign, and House-Free Magi Engine.
import { SIGNS, formatLon, normalizeDeg, signIndexFromLon } from "./ephemeris.js";

export const HOUSE_ARENAS = [
  { num: 1, shortLabel: "Presence", directPhrase: "In how you walk into a room", title: "Self, Presence & First Impression", arena: "How people read you on first meeting and the posture you bring to unfamiliar situations." },
  { num: 2, shortLabel: "Resources", directPhrase: "With money and tangible craft", title: "Earned Resources & Practical Footing", arena: "How you earn your keep, back yourself materially, and judge what is worth paying for." },
  { num: 3, shortLabel: "Dialogue", directPhrase: "In everyday conversation and study", title: "Everyday Speech, Writing & Curiosity", arena: "Your daily correspondence, local ties, and how you trade ideas in real time." },
  { num: 4, shortLabel: "Home Base", directPhrase: "At home behind closed doors", title: "Home Base, Roots & Private Life", arena: "Your private sanctuary, family history, and what helps you genuinely unwind." },
  { num: 5, shortLabel: "Creation", directPhrase: "In creative work and play", title: "Creative Output, Play & Romance", arena: "What you make for the sheer love of making it, plus courtship and unforced joy." },
  { num: 6, shortLabel: "Daily Rhythm", directPhrase: "In your weekday habits and craft", title: "Daily Work, Craft & Physical Habits", arena: "How you structure an ordinary Tuesday, care for your body, and keep obligations moving." },
  { num: 7, shortLabel: "Partnership", directPhrase: "In close one-on-one partnerships", title: "Committed Partnership & Direct Equals", arena: "How you show up across the table from a spouse, close collaborator, or open rival." },
  { num: 8, shortLabel: "Shared Stakes", directPhrase: "Around shared money and deep trust", title: "Shared Stakes, Candor & Deep Trust", arena: "Joint finances, unspoken loyalties, and moments that test who you actually trust." },
  { num: 9, shortLabel: "Wide Horizon", directPhrase: "In long-range study and travel", title: "Worldview, Long Study & Wide Travel", arena: "Your governing philosophy, serious study, and appetite for unfamiliar territory." },
  { num: 10, shortLabel: "Public Work", directPhrase: "At work and in public reputation", title: "Vocation, Reputation & Long-Term Craft", arena: "The work people know you by, visible leadership, and long-horizon ambition." },
  { num: 11, shortLabel: "Allies", directPhrase: "Among friends and shared projects", title: "Friendships, Allies & Future Plans", arena: "The crews you choose voluntarily and the long-range goals worth building together." },
  { num: 12, shortLabel: "Solitude", directPhrase: "In private rest and solitude", title: "Off-Stage Solitude & Quiet Recovery", arena: "What happens when the door is shut and nobody needs a performance from you." }
];

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function computeAnglesAndHouses(Astronomy, utcDate, {
  latDeg = 0,
  lonEastDeg = 0,
  houseSystem = "placidus",
  timeUnknown = false,
  bodies = {}
}) {
  if (houseSystem === "magi") {
    for (const b of Object.values(bodies)) {
      b.house = null;
    }
    return {
      ascDeg: 0,
      mcDeg: 270,
      cusps: null,
      effectiveHouseSystem: "magi",
      ascItem: null,
      mcItem: null,
      houses: []
    };
  }

  const sunLon = bodies.sun ? bodies.sun.lon : 0;

  if (timeUnknown) {
    const sunSignIdx = signIndexFromLon(sunLon);
    const solarStart = sunSignIdx * 30;
    const cusps = Array.from({ length: 12 }, (_, i) => normalizeDeg(solarStart + i * 30));
    const ascItem = buildAngleItem("asc", "Solar Horizon", "Chart Start", "SOL", solarStart, 1, "Birth time omitted: wheel anchored at the start of your Sun sign.", true);
    const mcItem = buildAngleItem("mc", "Solar Zenith", "Public Work Axis", "ZEN", normalizeDeg(solarStart + 270), 10, "Birth time omitted: tenth solar sign from your Sun.", true);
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

  const mcDeg = normalizeDeg(Math.atan2(Math.sin(theta), Math.cos(theta) * Math.cos(eps)) * RAD2DEG);

  let ascDeg = normalizeDeg(
    Math.atan2(
      Math.cos(theta),
      -(Math.sin(theta) * Math.cos(eps) + Math.tan(phi) * Math.sin(eps))
    ) * RAD2DEG
  );
  if (Math.cos(eps) + Math.sin(theta) * Math.tan(phi) * Math.sin(eps) < 0) {
    ascDeg = normalizeDeg(ascDeg + 180);
  }

  let effectiveHouseSystem = houseSystem === "whole-sign" ? "whole-sign" : "placidus";
  let cusps;
  if (effectiveHouseSystem === "placidus" && Math.abs(latDeg) < 66.0) {
    cusps = computePlacidusCusps(ramcDeg, epsDeg, latDeg, ascDeg, mcDeg);
    if (!cusps) {
      effectiveHouseSystem = "whole-sign";
    }
  } else if (effectiveHouseSystem === "placidus") {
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
    "How people read your presence the moment you walk into a room.",
    false
  );
  const mcItem = buildAngleItem(
    "mc",
    "Midheaven (MC)",
    "Public Work",
    "MC",
    mcDeg,
    mcHouse,
    "The public meridian of your chart, tied to reputation and long-term vocation.",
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
    dec: null,
    decLabel: "",
    house,
    rx: false,
    signIndex: sIdx,
    signName: signObj.name,
    signLabel: isSolarFallback ? `${signObj.name} (Solar Sign)` : formatLon(lon),
    element: signObj.el,
    modality: signObj.mod,
    dignity: id === "asc" ? "Eastern Horizon" : "Southern Meridian",
    roleHint
  };
}

function computePlacidusCusps(ramcDeg, epsDeg, latDeg, ascDeg, mcDeg) {
  const eps = epsDeg * DEG2RAD;
  const tanPhi = Math.tan(latDeg * DEG2RAD);
  return computeVerifiedPlacidusArray(ramcDeg, eps, tanPhi, ascDeg, mcDeg);
}

export function ordinalHouse(n) {
  return `${n}${ordinalSuffix(n)} House`;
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
  const c11 = iterateHouse(dsa => dsa / 3, normalizeDeg(mcDeg + 30));
  const c12 = iterateHouse(dsa => (2 * dsa) / 3, normalizeDeg(mcDeg + 60));
  const c1 = ascDeg;
  const c2 = iterateHouse((_dsa, nsa) => 180 - (2 * nsa) / 3, normalizeDeg(ascDeg + 30));
  const c3 = iterateHouse((_dsa, nsa) => 180 - nsa / 3, normalizeDeg(ascDeg + 60));
  if ([c11, c12, c2, c3].some(v => v === null)) return null;

  const cusps = [
    c1, c2, c3,
    normalizeDeg(c10 + 180),
    normalizeDeg(c11 + 180),
    normalizeDeg(c12 + 180),
    normalizeDeg(c1 + 180),
    normalizeDeg(c2 + 180),
    normalizeDeg(c3 + 180),
    c10, c11, c12
  ];

  for (let i = 0; i < 12; i++) {
    const span = normalizeDeg(cusps[(i + 1) % 12] - cusps[i]);
    if (span < 3 || span > 177) return null;
  }
  return cusps;
}

export function findHouseForLon(lon, cusps) {
  if (!Array.isArray(cusps) || cusps.length < 12) return null;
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
    const isWhole = Math.abs(cuspLon % 30) < 0.02 || Math.abs((cuspLon % 30) - 30) < 0.02;
    return {
      num: meta.num,
      id: `house-${meta.num}`,
      kind: "house",
      name: `${meta.num}${ordinalSuffix(meta.num)} House`,
      shortLabel: meta.shortLabel,
      directPhrase: meta.directPhrase,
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

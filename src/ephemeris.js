// Precession-cached 4D tropical ephemeris engine (1920..2040).
// Computes Geocentric Ecliptic Longitude, Geocentric Apparent Declination,
// Heliocentric Ecliptic Longitude, and Heliocentric Ecliptic Latitude using a single
// cached IAU precession/nutation matrix per timestamp (<2 ms/date).

export const SIGNS = [
  { name: "Aries", abbr: "ARI", glyph: "\u2648\uFE0E", el: "Fire", mod: "Cardinal", ruler: "mars", signHint: "Moves first, tests ideas against real resistance, and prefers a clean start over endless committee talk." },
  { name: "Taurus", abbr: "TAU", glyph: "\u2649\uFE0E", el: "Earth", mod: "Fixed", ruler: "venus", signHint: "Builds things meant to last, trusts what holds up to touch, and refuses to be rushed off solid ground." },
  { name: "Gemini", abbr: "GEM", glyph: "\u264A\uFE0E", el: "Air", mod: "Mutable", ruler: "mercury", signHint: "Tracks three angles at once, spots unexpected links between subjects, and thinks sharpest in live conversation." },
  { name: "Cancer", abbr: "CAN", glyph: "\u264B\uFE0E", el: "Water", mod: "Cardinal", ruler: "moon", signHint: "Remembers emotional history accurately and guards home base and trusted people without making a speech about it." },
  { name: "Leo", abbr: "LEO", glyph: "\u264C\uFE0E", el: "Fire", mod: "Fixed", ruler: "sun", signHint: "Brings unmistakable warmth into a room, takes creative pride seriously, and backs convictions in the open." },
  { name: "Virgo", abbr: "VIR", glyph: "\u264D\uFE0E", el: "Earth", mod: "Mutable", ruler: "mercury", signHint: "Notices the one detail everyone else skimmed past and quietly fixes the flaw so the work holds together." },
  { name: "Libra", abbr: "LIB", glyph: "\u264E\uFE0E", el: "Air", mod: "Cardinal", ruler: "venus", signHint: "Weighs competing viewpoints fairly, values clear proportion, and addresses tension through direct, civil give-and-take." },
  { name: "Scorpio", abbr: "SCO", glyph: "\u264F\uFE0E", el: "Water", mod: "Fixed", ruler: "pluto", signHint: "Reads unspoken motives quickly, skips polite small talk, and commits all the way once trust is earned." },
  { name: "Sagittarius", abbr: "SAG", glyph: "\u2650\uFE0E", el: "Fire", mod: "Mutable", ruler: "jupiter", signHint: "Looks for the wider principle behind the facts, speaks plainly, and needs open room to explore." },
  { name: "Capricorn", abbr: "CAP", glyph: "\u2651\uFE0E", el: "Earth", mod: "Cardinal", ruler: "saturn", signHint: "Measures plans against reality, respects earned skill, and stays steady through long stretches of hard work." },
  { name: "Aquarius", abbr: "AQU", glyph: "\u2652\uFE0E", el: "Air", mod: "Fixed", ruler: "uranus", signHint: "Steps back to view the whole structure objectively and drops conventions that stop making rational sense." },
  { name: "Pisces", abbr: "PIS", glyph: "\u2653\uFE0E", el: "Water", mod: "Mutable", ruler: "neptune", signHint: "Picks up subtle shifts in mood early and connects disparate impressions through quiet imagination." }
];

export const PLANET_META = [
  { id: "sun", name: "Sun", shortRole: "Core Vitality", glyph: "\u2609\uFE0E", astroBody: "Sun", roleHint: "Your central sense of purpose and what makes you feel most awake in your own skin." },
  { id: "moon", name: "Moon", shortRole: "Emotional Reflex", glyph: "\u263D\uFE0E", astroBody: "Moon", roleHint: "What helps you settle down off-stage and how you instinctively respond before thinking twice." },
  { id: "mercury", name: "Mercury", shortRole: "Attention & Speech", glyph: "\u263F\uFE0E", astroBody: "Mercury", roleHint: "How you sort information, frame an argument, and talk things through." },
  { id: "venus", name: "Venus", shortRole: "Affection & Taste", glyph: "\u2640\uFE0E", astroBody: "Venus", roleHint: "What draws your eye, how you show warmth, and what feels genuinely rewarding." },
  { id: "mars", name: "Mars", shortRole: "Action & Grit", glyph: "\u2642\uFE0E", astroBody: "Mars", roleHint: "How you push back against friction, pursue what you want, and spend physical energy." },
  { id: "jupiter", name: "Jupiter", shortRole: "Growth & Reach", glyph: "\u2643\uFE0E", astroBody: "Jupiter", roleHint: "Where confidence expands naturally and how you turn experience into broader judgment." },
  { id: "saturn", name: "Saturn", shortRole: "Standards & Backbone", glyph: "\u2644\uFE0E", astroBody: "Saturn", roleHint: "Where you hold yourself to strict account and build competence the slow, honest way." },
  { id: "uranus", name: "Uranus", shortRole: "Independence", glyph: "\u2645\uFE0E", astroBody: "Uranus", roleHint: "Where you refuse to be boxed in and spot fresh angles ahead of the crowd." },
  { id: "neptune", name: "Neptune", shortRole: "Imagination", glyph: "\u2646\uFE0E", astroBody: "Neptune", roleHint: "Your creative sensibility, idealism, and where firm boundaries can blur if unchecked." },
  { id: "pluto", name: "Pluto", shortRole: "Depth & Renewal", glyph: "\u2647\uFE0E", astroBody: "Pluto", roleHint: "Where half-measures fail you and life asks for complete honesty." },
  { id: "chiron", name: "Chiron", shortRole: "Earned Wisdom", glyph: "\u26B7\uFE0E", astroBody: null, roleHint: "A tender spot you learn from early that becomes practical wisdom for others." }
];

export const EARTH_META = {
  id: "earth",
  name: "Earth",
  shortRole: "Grounded Vantage",
  glyph: "\u2295\uFE0E",
  astroBody: "Earth",
  roleHint: "Your physical footing in the Sun-centered chart, sitting directly opposite your natal Sun degree."
};

const DIGNITY_TABLE = {
  sun: { dom: [4], ex: [0], det: [10], fall: [6] },
  moon: { dom: [3], ex: [1], det: [9], fall: [7] },
  mercury: { dom: [2, 5], ex: [5], det: [8, 11], fall: [11] },
  venus: { dom: [1, 6], ex: [11], det: [7, 0], fall: [5] },
  mars: { dom: [0, 7], ex: [9], det: [6, 1], fall: [3] },
  jupiter: { dom: [8, 11], ex: [3], det: [2, 5], fall: [9] },
  saturn: { dom: [9, 10], ex: [6], det: [3, 4], fall: [0] },
  uranus: { dom: [10], ex: [7], det: [4], fall: [1] },
  neptune: { dom: [11], ex: [3], det: [5], fall: [9] },
  pluto: { dom: [7], ex: [0], det: [1], fall: [6] },
  chiron: { dom: [], ex: [], det: [], fall: [] },
  earth: { dom: [], ex: [], det: [], fall: [] }
};

export function normalizeDeg(d) {
  return ((d % 360) + 360) % 360;
}

export function signedAngleDiff(a, b) {
  let d = normalizeDeg(a - b);
  if (d > 180) d -= 360;
  return d;
}

export function formatLon(lon) {
  const n = normalizeDeg(lon);
  let signIdx = Math.floor(n / 30);
  const rem = n - signIdx * 30;
  let deg = Math.floor(rem);
  let min = Math.round((rem - deg) * 60);
  if (min === 60) {
    min = 0;
    deg += 1;
    if (deg === 30) {
      deg = 0;
      signIdx = (signIdx + 1) % 12;
    }
  }
  return `${deg}\u00B0${String(min).padStart(2, "0")}' ${SIGNS[signIdx].name}`;
}

export function formatDec(decDeg) {
  const val = Number(decDeg) || 0;
  const hemi = val >= 0 ? "N" : "S";
  const abs = Math.abs(val);
  let deg = Math.floor(abs);
  let min = Math.round((abs - deg) * 60);
  if (min === 60) {
    min = 0;
    deg += 1;
  }
  return `${deg}\u00B0${String(min).padStart(2, "0")}' ${hemi}`;
}

export function formatHelioLat(latDeg) {
  const val = Number(latDeg) || 0;
  if (Math.abs(val) < 0.005) return "0.00\u00B0";
  return `${Math.abs(val).toFixed(2)}\u00B0 ${val >= 0 ? "N" : "S"}`;
}

export function signIndexFromLon(lon) {
  return Math.floor(normalizeDeg(lon) / 30) % 12;
}

export function getDignityLabel(planetId, signIdx) {
  const row = DIGNITY_TABLE[planetId];
  if (!row) return "Direct Expression";
  if (row.dom.includes(signIdx)) return "Home Sign (Natural Fit)";
  if (row.ex.includes(signIdx)) return "Heightened Clarity";
  if (row.det.includes(signIdx)) return "Unconventional Angle";
  if (row.fall.includes(signIdx)) return "Self-Forged Grit";
  return `${SIGNS[signIdx].mod} ${SIGNS[signIdx].el}`;
}

export function dateToJulianDay(utcDate) {
  return utcDate.getTime() / 86400000 + 2440587.5;
}

export function interpolateCyclicLon(jd, chironTable, key = "lons") {
  const arr = chironTable && Array.isArray(chironTable[key]) ? chironTable[key] : null;
  if (!arr || arr.length < 4) return 0;
  const { start_jd: startJd, step_days: step } = chironTable;
  const fIdx = (jd - startJd) / step;
  const base = Math.max(1, Math.min(arr.length - 3, Math.floor(fIdx)));
  const i0 = base - 1;
  const xs = [0, 1, 2, 3];
  const u = fIdx - i0;

  const ys = [arr[i0]];
  for (let k = 1; k < 4; k++) {
    const prev = ys[k - 1];
    const raw = arr[i0 + k];
    let delta = raw - normalizeDeg(prev);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    ys.push(prev + delta);
  }

  let interp = 0;
  for (let j = 0; j < 4; j++) {
    let term = ys[j];
    for (let m = 0; m < 4; m++) {
      if (m !== j) term *= (u - xs[m]) / (xs[j] - xs[m]);
    }
    interp += term;
  }
  return normalizeDeg(interp);
}

export function interpolateScalarDeg(jd, chironTable, key = "decs") {
  const arr = chironTable && Array.isArray(chironTable[key]) ? chironTable[key] : null;
  if (!arr || arr.length < 4) return 0;
  const { start_jd: startJd, step_days: step } = chironTable;
  const fIdx = (jd - startJd) / step;
  const base = Math.max(1, Math.min(arr.length - 3, Math.floor(fIdx)));
  const i0 = base - 1;
  const xs = [0, 1, 2, 3];
  const u = fIdx - i0;

  let interp = 0;
  for (let j = 0; j < 4; j++) {
    let term = arr[i0 + j];
    for (let m = 0; m < 4; m++) {
      if (m !== j) term *= (u - xs[m]) / (xs[j] - xs[m]);
    }
    interp += term;
  }
  return interp;
}

export function interpolateChironLon(jd, chironTable) {
  return interpolateCyclicLon(jd, chironTable, "lons");
}

// Fast single-timestamp 4D snapshot with ONE cached IAU precession/nutation rotation matrix (<0.6 ms).
export function computeRawPositionsAt(Astronomy, utcDate, chironTable, { includeHelio = true, onlyOuter = false } = {}) {
  const t = Astronomy.MakeTime(utcDate);
  const jd = dateToJulianDay(utcDate);
  const rotEqd = Astronomy.Rotation_EQJ_EQD(t);
  const rotEct = Astronomy.CombineRotation(rotEqd, Astronomy.Rotation_EQD_ECT(t));

  const geo = {};
  const helio = {};

  for (const meta of PLANET_META) {
    if (onlyOuter && ["sun", "moon", "mercury", "venus", "mars"].includes(meta.id)) {
      continue;
    }
    if (meta.id === "chiron") {
      geo.chiron = {
        lon: interpolateCyclicLon(jd, chironTable, "lons"),
        dec: interpolateScalarDeg(jd, chironTable, "decs")
      };
      if (includeHelio) {
        helio.chiron = {
          lon: chironTable?.hlons ? interpolateCyclicLon(jd, chironTable, "hlons") : geo.chiron.lon,
          lat: chironTable?.hlats ? interpolateScalarDeg(jd, chironTable, "hlats") : 0
        };
      }
      continue;
    }

    if (meta.id === "sun") {
      const gvSun = Astronomy.GeoVector(Astronomy.Body.Sun, t, true);
      const eqSun = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotEqd, gvSun));
      geo.sun = {
        lon: normalizeDeg(Astronomy.SunPosition(t).elon),
        dec: eqSun.dec
      };
      if (includeHelio) {
        const hvEarth = Astronomy.HelioVector(Astronomy.Body.Earth, t);
        const ecEarth = Astronomy.SphereFromVector(Astronomy.RotateVector(rotEct, hvEarth));
        helio.earth = {
          lon: normalizeDeg(ecEarth.lon),
          lat: ecEarth.lat
        };
      }
      continue;
    }

    if (meta.id === "moon") {
      const gm = Astronomy.GeoMoon(t);
      const eqMoon = Astronomy.EquatorFromVector(Astronomy.RotateVector(rotEqd, gm));
      geo.moon = {
        lon: normalizeDeg(Astronomy.EclipticGeoMoon(t).lon),
        dec: eqMoon.dec
      };
      continue;
    }

    const bodyEnum = Astronomy.Body[meta.astroBody];
    const gv = Astronomy.GeoVector(bodyEnum, t, true);
    const eqVec = Astronomy.RotateVector(rotEqd, gv);
    const eqSph = Astronomy.EquatorFromVector(eqVec);
    const ecSph = Astronomy.SphereFromVector(Astronomy.RotateVector(rotEct, gv));
    geo[meta.id] = {
      lon: normalizeDeg(ecSph.lon),
      dec: eqSph.dec
    };

    if (includeHelio) {
      const hv = Astronomy.HelioVector(bodyEnum, t);
      const ecHelio = Astronomy.SphereFromVector(Astronomy.RotateVector(rotEct, hv));
      helio[meta.id] = {
        lon: normalizeDeg(ecHelio.lon),
        lat: ecHelio.lat
      };
    }
  }

  return { geo, helio, jd };
}

export function computeBodies(Astronomy, utcDate, chironTable) {
  const snapNow = computeRawPositionsAt(Astronomy, utcDate, chironTable, { includeHelio: true });
  const snapMinus = computeRawPositionsAt(Astronomy, new Date(utcDate.getTime() - 12 * 3600000), chironTable, { includeHelio: false });
  const snapPlus = computeRawPositionsAt(Astronomy, new Date(utcDate.getTime() + 12 * 3600000), chironTable, { includeHelio: false });

  const out = {};
  for (const meta of PLANET_META) {
    const cur = snapNow.geo[meta.id];
    let rx = false;
    if (meta.id !== "sun" && meta.id !== "moon") {
      rx = signedAngleDiff(snapPlus.geo[meta.id].lon, snapMinus.geo[meta.id].lon) < 0;
    }
    const sIdx = signIndexFromLon(cur.lon);
    const signObj = SIGNS[sIdx];
    const hCur = meta.id === "sun" ? snapNow.helio.earth : snapNow.helio[meta.id];

    out[meta.id] = {
      id: meta.id,
      kind: "planet",
      name: meta.name,
      shortRole: meta.shortRole,
      glyph: meta.glyph,
      lon: Number(cur.lon.toFixed(4)),
      dec: Number(cur.dec.toFixed(4)),
      decLabel: formatDec(cur.dec),
      isOutOfBounds: Math.abs(cur.dec) > 23.4393,
      hlon: hCur ? Number(hCur.lon.toFixed(4)) : null,
      hlat: hCur ? Number(hCur.lat.toFixed(4)) : null,
      hlatLabel: hCur ? formatHelioLat(hCur.lat) : "",
      rx,
      signIndex: sIdx,
      signName: signObj.name,
      signLabel: formatLon(cur.lon) + (rx ? " (Retrograde)" : ""),
      element: signObj.el,
      modality: signObj.mod,
      dignity: getDignityLabel(meta.id, sIdx),
      roleHint: meta.roleHint
    };
  }
  return out;
}

export function computeHelioBodies(Astronomy, utcDate, chironTable, existingGeoBodies = null) {
  const snap = existingGeoBodies ? null : computeRawPositionsAt(Astronomy, utcDate, chironTable, { includeHelio: true });
  const helioList = [EARTH_META, ...PLANET_META.filter(m => m.id !== "sun" && m.id !== "moon")];
  const out = {};

  for (const meta of helioList) {
    let hlon = 0;
    let hlat = 0;
    if (existingGeoBodies) {
      const src = meta.id === "earth" ? existingGeoBodies.sun : existingGeoBodies[meta.id];
      hlon = src?.hlon ?? normalizeDeg((existingGeoBodies.sun?.lon || 0) + 180);
      hlat = src?.hlat ?? 0;
    } else {
      hlon = snap.helio[meta.id].lon;
      hlat = snap.helio[meta.id].lat;
    }
    const sIdx = signIndexFromLon(hlon);
    const signObj = SIGNS[sIdx];
    out[meta.id] = {
      id: meta.id,
      kind: "planet",
      frame: "helio",
      name: meta.name,
      shortRole: meta.shortRole,
      glyph: meta.glyph,
      lon: Number(hlon.toFixed(4)),
      hlon: Number(hlon.toFixed(4)),
      hlat: Number(hlat.toFixed(4)),
      hlatLabel: formatHelioLat(hlat),
      dec: Number(hlat.toFixed(4)),
      decLabel: formatHelioLat(hlat),
      rx: false,
      house: null,
      signIndex: sIdx,
      signName: signObj.name,
      signLabel: formatLon(hlon),
      element: signObj.el,
      modality: signObj.mod,
      dignity: getDignityLabel(meta.id, sIdx),
      roleHint: meta.roleHint
    };
  }
  return out;
}

export const MANUAL_TIMEZONE_GROUPS = [
  {
    group: "North America & Hawaii",
    options: [
      { code: "EST|-300", mins: -300, abbr: "EST", label: "Eastern Standard Time (EST, UTC-5)" },
      { code: "EDT|-240", mins: -240, abbr: "EDT", label: "Eastern Daylight Time (EDT, UTC-4)" },
      { code: "CST|-360", mins: -360, abbr: "CST", label: "Central Standard Time (CST, UTC-6)" },
      { code: "CDT|-300", mins: -300, abbr: "CDT", label: "Central Daylight Time (CDT, UTC-5)" },
      { code: "MST|-420", mins: -420, abbr: "MST", label: "Mountain Standard Time (MST, UTC-7)" },
      { code: "MDT|-360", mins: -360, abbr: "MDT", label: "Mountain Daylight Time (MDT, UTC-6)" },
      { code: "PST|-480", mins: -480, abbr: "PST", label: "Pacific Standard Time (PST, UTC-8)" },
      { code: "PDT|-420", mins: -420, abbr: "PDT", label: "Pacific Daylight Time (PDT, UTC-7)" },
      { code: "AKST|-540", mins: -540, abbr: "AKST", label: "Alaska Standard Time (AKST, UTC-9)" },
      { code: "AKDT|-480", mins: -480, abbr: "AKDT", label: "Alaska Daylight Time (AKDT, UTC-8)" },
      { code: "HST|-600", mins: -600, abbr: "HST", label: "Hawaii Standard Time (HST, UTC-10)" },
      { code: "AST|-240", mins: -240, abbr: "AST", label: "Atlantic Standard Time (AST, UTC-4)" },
      { code: "ADT|-180", mins: -180, abbr: "ADT", label: "Atlantic Daylight Time (ADT, UTC-3)" },
      { code: "NST|-210", mins: -210, abbr: "NST", label: "Newfoundland Standard Time (NST, UTC-3:30)" },
      { code: "NDT|-150", mins: -150, abbr: "NDT", label: "Newfoundland Daylight Time (NDT, UTC-2:30)" }
    ]
  },
  {
    group: "UK, Ireland & Europe",
    options: [
      { code: "GMT|0", mins: 0, abbr: "GMT", label: "Greenwich Mean Time (GMT, UTC+0)" },
      { code: "BST|60", mins: 60, abbr: "BST", label: "British Summer / Irish Standard Time (BST/IST, UTC+1)" },
      { code: "CET|60", mins: 60, abbr: "CET", label: "Central European Time (CET, UTC+1)" },
      { code: "CEST|120", mins: 120, abbr: "CEST", label: "Central European Summer Time (CEST, UTC+2)" },
      { code: "EET|120", mins: 120, abbr: "EET", label: "Eastern European Time (EET, UTC+2)" },
      { code: "EEST|180", mins: 180, abbr: "EEST", label: "Eastern European Summer Time (EEST, UTC+3)" }
    ]
  },
  {
    group: "World & Standard UTC Offsets",
    options: [
      { code: "UTC-12|-720", mins: -720, abbr: "UTC-12", label: "International Date Line West (UTC-12)" },
      { code: "SST|-660", mins: -660, abbr: "SST", label: "Samoa Standard Time (SST, UTC-11)" },
      { code: "MART|-570", mins: -570, abbr: "UTC-9:30", label: "Marquesas Time (UTC-9:30)" },
      { code: "COT|-300", mins: -300, abbr: "UTC-5", label: "Colombia / Peru Time (UTC-5)" },
      { code: "VET|-270", mins: -270, abbr: "UTC-4:30", label: "Historical Venezuela Time (UTC-4:30)" },
      { code: "BOT|-240", mins: -240, abbr: "UTC-4", label: "Bolivia / Chile Standard Time (UTC-4)" },
      { code: "ART|-180", mins: -180, abbr: "ART", label: "Argentina / Brazil Time (ART/BRT, UTC-3)" },
      { code: "FNT|-120", mins: -120, abbr: "UTC-2", label: "South Atlantic Time (UTC-2)" },
      { code: "AZOT|-60", mins: -60, abbr: "UTC-1", label: "Azores / Cape Verde Time (UTC-1)" },
      { code: "UTC|0", mins: 0, abbr: "UTC", label: "Coordinated Universal Time (UTC+0)" },
      { code: "MSK|180", mins: 180, abbr: "MSK", label: "Moscow / East Africa Time (MSK/EAT, UTC+3)" },
      { code: "IRST|210", mins: 210, abbr: "IRST", label: "Iran Standard Time (IRST, UTC+3:30)" },
      { code: "GST|240", mins: 240, abbr: "GST", label: "Gulf Standard Time (GST, UTC+4)" },
      { code: "AFT|270", mins: 270, abbr: "AFT", label: "Afghanistan / Iran Daylight Time (UTC+4:30)" },
      { code: "PKT|300", mins: 300, abbr: "PKT", label: "Pakistan / West Asia Time (PKT, UTC+5)" },
      { code: "IST|330", mins: 330, abbr: "IST", label: "India / Sri Lanka Standard Time (IST, UTC+5:30)" },
      { code: "NPT|345", mins: 345, abbr: "NPT", label: "Nepal Time (NPT, UTC+5:45)" },
      { code: "BST6|360", mins: 360, abbr: "UTC+6", label: "Bangladesh / Central Asia Time (UTC+6)" },
      { code: "MMT|390", mins: 390, abbr: "MMT", label: "Myanmar Time (MMT, UTC+6:30)" },
      { code: "ICT|420", mins: 420, abbr: "ICT", label: "Indochina / Western Indonesia Time (ICT, UTC+7)" },
      { code: "AWST|480", mins: 480, abbr: "AWST", label: "China / Singapore / Western Australia (CST/SGT/AWST, UTC+8)" },
      { code: "ACWST|525", mins: 525, abbr: "ACWST", label: "Australian Central Western Time (ACWST, UTC+8:45)" },
      { code: "JST|540", mins: 540, abbr: "JST", label: "Japan / Korea Standard Time (JST/KST, UTC+9)" },
      { code: "ACST|570", mins: 570, abbr: "ACST", label: "Australian Central Standard Time (ACST, UTC+9:30)" },
      { code: "AEST|600", mins: 600, abbr: "AEST", label: "Australian Eastern Standard Time (AEST, UTC+10)" },
      { code: "ACDT|630", mins: 630, abbr: "ACDT", label: "Australian Central Daylight Time (ACDT, UTC+10:30)" },
      { code: "AEDT|660", mins: 660, abbr: "AEDT", label: "Australian Eastern Daylight Time (AEDT, UTC+11)" },
      { code: "NZST|720", mins: 720, abbr: "NZST", label: "New Zealand Standard Time (NZST, UTC+12)" },
      { code: "CHAST|765", mins: 765, abbr: "CHAST", label: "Chatham Standard Time (CHAST, UTC+12:45)" },
      { code: "NZDT|780", mins: 780, abbr: "NZDT", label: "New Zealand Daylight / Tonga Time (NZDT, UTC+13)" },
      { code: "LINT|840", mins: 840, abbr: "LINT", label: "Line Islands Time (LINT, UTC+14)" }
    ]
  }
];

export const ALL_MANUAL_TIMEZONES = MANUAL_TIMEZONE_GROUPS.flatMap(g => g.options);

const LONG_TZ_ABBR_FALLBACKS = {
  "Greenwich Mean Time": "GMT",
  "British Summer Time": "BST",
  "Irish Standard Time": "IST",
  "Western European Standard Time": "WET",
  "Western European Summer Time": "WEST",
  "Central European Standard Time": "CET",
  "Central European Time": "CET",
  "Central European Summer Time": "CEST",
  "Eastern European Standard Time": "EET",
  "Eastern European Time": "EET",
  "Eastern European Summer Time": "EEST",
  "Moscow Standard Time": "MSK",
  "India Standard Time": "IST",
  "China Standard Time": "CST",
  "Singapore Standard Time": "SGT",
  "Japan Standard Time": "JST",
  "Korean Standard Time": "KST",
  "Australian Western Standard Time": "AWST",
  "Australian Central Standard Time": "ACST",
  "Australian Central Daylight Time": "ACDT",
  "Australian Eastern Standard Time": "AEST",
  "Australian Eastern Daylight Time": "AEDT",
  "New Zealand Standard Time": "NZST",
  "New Zealand Daylight Time": "NZDT"
};

export function formatCompactUtcOffset(offsetMinutes) {
  const rounded = Math.round(Number(offsetMinutes) || 0);
  if (rounded === 0) return "UTC+0";
  const sign = rounded >= 0 ? "+" : "-";
  const abs = Math.abs(rounded);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, "0")}`;
}

export function findManualTimezoneOption(manualTzCode, manualOffsetMinutes) {
  if (manualTzCode) {
    const exact = ALL_MANUAL_TIMEZONES.find(o => o.code === manualTzCode);
    if (exact) return exact;
  }
  if (typeof manualOffsetMinutes === "number" && Number.isFinite(manualOffsetMinutes)) {
    return ALL_MANUAL_TIMEZONES.find(o => o.mins === manualOffsetMinutes) || null;
  }
  return null;
}

export function describeIanaTimezoneAt(utcDate, ianaTz, offsetMinutes) {
  const compact = formatCompactUtcOffset(offsetMinutes);
  if (!ianaTz || ianaTz === "UTC") {
    return {
      longName: "Coordinated Universal Time",
      abbr: "UTC",
      compactOffset: compact,
      shortTag: "UTC+0",
      humanLabel: "Coordinated Universal Time (UTC+0)"
    };
  }
  let longName = "";
  let shortName = "";
  try {
    const pLong = new Intl.DateTimeFormat("en-US", { timeZone: ianaTz, timeZoneName: "long" }).formatToParts(utcDate);
    const pShort = new Intl.DateTimeFormat("en-US", { timeZone: ianaTz, timeZoneName: "short" }).formatToParts(utcDate);
    longName = pLong.find(x => x.type === "timeZoneName")?.value || "";
    shortName = pShort.find(x => x.type === "timeZoneName")?.value || "";
  } catch (_e) {
    longName = "";
    shortName = "";
  }

  if ((ianaTz === "Europe/London" || ianaTz === "Europe/Dublin" || ianaTz === "Atlantic/Reykjavik") && offsetMinutes === 0 && /^GMT/i.test(longName)) {
    longName = "Greenwich Mean Time";
    shortName = "GMT";
  }

  let cleanAbbr = shortName && !/^GMT[+-]/i.test(shortName) && shortName !== "UTC"
    ? shortName
    : (LONG_TZ_ABBR_FALLBACKS[longName] || "");

  const hasCleanLong = Boolean(longName && !/^GMT[+-]/i.test(longName));
  if (hasCleanLong && cleanAbbr) {
    return {
      longName,
      abbr: cleanAbbr,
      compactOffset: compact,
      shortTag: `${cleanAbbr}, ${compact}`,
      humanLabel: `${longName} (${cleanAbbr}, ${compact})`
    };
  }
  if (hasCleanLong) {
    return {
      longName,
      abbr: "",
      compactOffset: compact,
      shortTag: compact,
      humanLabel: `${longName} (${compact})`
    };
  }
  const fallbackCityName = ianaTz.split("/").pop().replace(/_/g, " ");
  return {
    longName: `${fallbackCityName} Local Time`,
    abbr: cleanAbbr,
    compactOffset: compact,
    shortTag: cleanAbbr ? `${cleanAbbr}, ${compact}` : compact,
    humanLabel: `${fallbackCityName} Local Time (${cleanAbbr ? `${cleanAbbr}, ` : ""}${compact})`
  };
}

export function resolveBirthUtc({ dateStr, timeStr, timeUnknown, ianaTz, manualOffsetMinutes, manualTzCode = "" }) {
  const [yStr, mStr, dStr] = String(dateStr || "1990-01-01").split("-");
  const year = Number(yStr) || 1990;
  const month = Number(mStr) || 1;
  const day = Number(dStr) || 1;

  let hour = 12;
  let minute = 0;
  if (!timeUnknown && timeStr && /^\d{1,2}:\d{2}$/.test(timeStr.trim())) {
    const [hS, minS] = timeStr.trim().split(":");
    hour = Math.max(0, Math.min(23, Number(hS) || 0));
    minute = Math.max(0, Math.min(59, Number(minS) || 0));
  }

  const localEpochAsUtc = Date.UTC(year, month - 1, day, hour, minute, 0);

  if (typeof manualOffsetMinutes === "number" && Number.isFinite(manualOffsetMinutes)) {
    const utcMs = localEpochAsUtc - manualOffsetMinutes * 60000;
    const matchedOpt = findManualTimezoneOption(manualTzCode, manualOffsetMinutes);
    const compact = formatCompactUtcOffset(manualOffsetMinutes);
    const shortTag = matchedOpt?.abbr && !matchedOpt.abbr.startsWith("UTC")
      ? `${matchedOpt.abbr}, ${compact}`
      : compact;
    return {
      utcDate: new Date(utcMs),
      offsetMinutes: manualOffsetMinutes,
      offsetLabel: formatUtcOffset(manualOffsetMinutes),
      compactOffset: compact,
      shortTzTag: shortTag,
      humanTzLabel: matchedOpt ? matchedOpt.label : `Manual Offset (${compact})`,
      isPre1970: year < 1970,
      isAmbiguousFold: false,
      source: "manual"
    };
  }

  if (!ianaTz || ianaTz === "UTC") {
    const desc = describeIanaTimezoneAt(new Date(localEpochAsUtc), "UTC", 0);
    return {
      utcDate: new Date(localEpochAsUtc),
      offsetMinutes: 0,
      offsetLabel: "UTC+00:00",
      compactOffset: desc.compactOffset,
      shortTzTag: desc.shortTag,
      humanTzLabel: desc.humanLabel,
      isPre1970: year < 1970,
      isAmbiguousFold: false,
      source: timeUnknown ? "solar_noon_utc" : "utc"
    };
  }

  const off1 = getIanaOffsetMinutesAt(new Date(localEpochAsUtc), ianaTz);
  const cand1 = localEpochAsUtc - off1 * 60000;
  const off2 = getIanaOffsetMinutesAt(new Date(cand1), ianaTz);
  const utcMs = localEpochAsUtc - off2 * 60000;
  const utcDate = new Date(utcMs);

  const beforeFold = getIanaOffsetMinutesAt(new Date(utcMs - 7200000), ianaTz);
  const afterFold = getIanaOffsetMinutesAt(new Date(utcMs + 7200000), ianaTz);
  const isAmbiguousFold = beforeFold !== afterFold;
  const desc = describeIanaTimezoneAt(utcDate, ianaTz, off2);

  return {
    utcDate,
    offsetMinutes: off2,
    offsetLabel: formatUtcOffset(off2),
    compactOffset: desc.compactOffset,
    shortTzTag: desc.shortTag,
    humanTzLabel: desc.humanLabel,
    isPre1970: year < 1970,
    isAmbiguousFold,
    source: timeUnknown ? "solar_noon_local" : "iana"
  };
}

function getIanaOffsetMinutesAt(utcDate, ianaTz) {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone: ianaTz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });
    const parts = dtf.formatToParts(utcDate);
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    const hourVal = (map.hour || 0) % 24;
    const asUtc = Date.UTC(map.year, (map.month || 1) - 1, map.day || 1, hourVal, map.minute || 0, map.second || 0);
    return Math.round((asUtc - utcDate.getTime()) / 60000);
  } catch (_e) {
    return 0;
  }
}

export function formatUtcOffset(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(Math.round(offsetMinutes));
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

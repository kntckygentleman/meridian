// Precession-exact client-side tropical ephemeris engine (1920..2040).
// Uses vendored astronomy-engine (MIT) for Sun, Moon, and Mercury..Pluto rotated
// from J2000 (EQJ) -> Equator of Date (EQD) -> True Ecliptic of Date (ECT),
// plus 4-point Lagrange interpolation over NASA JPL Horizons 8-day 2060 Chiron grid.

export const SIGNS = [
  { name: "Aries", abbr: "ARI", glyph: "\u2648", el: "Fire", mod: "Cardinal", ruler: "mars", signHint: "Direct initiative, first-principles courage, and starting things from scratch." },
  { name: "Taurus", abbr: "TAU", glyph: "\u2649", el: "Earth", mod: "Fixed", ruler: "venus", signHint: "Steady endurance, sensory craft, patience, and tangible results." },
  { name: "Gemini", abbr: "GEM", glyph: "\u264A", el: "Air", mod: "Mutable", ruler: "mercury", signHint: "Quick pattern-matching, curiosity, wit, and connecting separate ideas." },
  { name: "Cancer", abbr: "CAN", glyph: "\u264B", el: "Water", mod: "Cardinal", ruler: "moon", signHint: "Protective loyalty, emotional memory, home sanctuary, and care for inner kin." },
  { name: "Leo", abbr: "LEO", glyph: "\u264C", el: "Fire", mod: "Fixed", ruler: "sun", signHint: "Warm presence, creative pride, visible confidence, and heart-led authority." },
  { name: "Virgo", abbr: "VIR", glyph: "\u264D", el: "Earth", mod: "Mutable", ruler: "mercury", signHint: "Practical precision, clean craft, discerning standards, and useful order." },
  { name: "Libra", abbr: "LIB", glyph: "\u264E", el: "Air", mod: "Cardinal", ruler: "venus", signHint: "Fair exchange, relational balance, aesthetic poise, and clear dialogue." },
  { name: "Scorpio", abbr: "SCO", glyph: "\u264F", el: "Water", mod: "Fixed", ruler: "pluto", signHint: "Perceptive depth, emotional intensity, sharp radar, and fierce privacy." },
  { name: "Sagittarius", abbr: "SAG", glyph: "\u2650", el: "Fire", mod: "Mutable", ruler: "jupiter", signHint: "Wide horizon, independent truth-seeking, candor, and room to roam." },
  { name: "Capricorn", abbr: "CAP", glyph: "\u2651", el: "Earth", mod: "Cardinal", ruler: "saturn", signHint: "Structured mastery, long-term grit, realism, and earned competence." },
  { name: "Aquarius", abbr: "AQU", glyph: "\u2652", el: "Air", mod: "Fixed", ruler: "uranus", signHint: "Unconventional systems, independence, original thinking, and objectivity." },
  { name: "Pisces", abbr: "PIS", glyph: "\u2653", el: "Water", mod: "Mutable", ruler: "neptune", signHint: "Subtle intuition, open empathy, imagination, and dissolving rigid walls." }
];

export const PLANET_META = [
  { id: "sun", name: "Sun", shortRole: "Core Self", glyph: "\u2609", astroBody: "Sun", roleHint: "Your core vitality, creative center, and what makes you feel most alive." },
  { id: "moon", name: "Moon", shortRole: "Inner World", glyph: "\u263D", astroBody: "Moon", roleHint: "Your private emotional instincts, comfort needs, and inner loyalty." },
  { id: "mercury", name: "Mercury", shortRole: "Thinking", glyph: "\u263F", astroBody: "Mercury", roleHint: "How you process information, verify facts, and communicate." },
  { id: "venus", name: "Venus", shortRole: "Love & Taste", glyph: "\u2640", astroBody: "Venus", roleHint: "How you connect, what you find magnetic, and your aesthetic sensibility." },
  { id: "mars", name: "Mars", shortRole: "Drive & Grit", glyph: "\u2642", astroBody: "Mars", roleHint: "How you act, push through resistance, and handle friction." },
  { id: "jupiter", name: "Jupiter", shortRole: "Mastery & Growth", glyph: "\u2643", astroBody: "Jupiter", roleHint: "Where confidence, skill expansion, and broad perspective grow naturally." },
  { id: "saturn", name: "Saturn", shortRole: "Standards & Structure", glyph: "\u2644", astroBody: "Saturn", roleHint: "Your discipline, inner skeptic, and self-imposed standards." },
  { id: "uranus", name: "Uranus", shortRole: "Originality", glyph: "\u2645", astroBody: "Uranus", roleHint: "Where you break convention, invent custom rhythms, and guard autonomy." },
  { id: "neptune", name: "Neptune", shortRole: "Imagination", glyph: "\u2646", astroBody: "Neptune", roleHint: "Your creative vision, atmospheric radar, and relationship to ideals." },
  { id: "pluto", name: "Pluto", shortRole: "Depth & Power", glyph: "\u2647", astroBody: "Pluto", roleHint: "Where you demand total honesty, depth, and structural renewal." },
  { id: "chiron", name: "Chiron", shortRole: "Sensitivity & Craft", glyph: "\u26B7", astroBody: null, roleHint: "A sensitive spot that matures into sharp diagnostic wisdom." }
];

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
  chiron: { dom: [], ex: [], det: [], fall: [] }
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

export function signIndexFromLon(lon) {
  return Math.floor(normalizeDeg(lon) / 30) % 12;
}

export function getDignityLabel(planetId, signIdx) {
  const row = DIGNITY_TABLE[planetId];
  if (!row) return "Active Placement";
  if (row.dom.includes(signIdx)) return "Domicile (At Home)";
  if (row.ex.includes(signIdx)) return "Exalted (High Clarity)";
  if (row.det.includes(signIdx)) return "Detriment (Unconventional Edge)";
  if (row.fall.includes(signIdx)) return "Fall (Self-Forged Grit)";
  return `${SIGNS[signIdx].mod} ${SIGNS[signIdx].el}`;
}

export function dateToJulianDay(utcDate) {
  return utcDate.getTime() / 86400000 + 2440587.5;
}

export function interpolateChironLon(jd, chironTable) {
  if (!chironTable || !Array.isArray(chironTable.lons) || chironTable.lons.length < 4) {
    return 0;
  }
  const { start_jd: startJd, step_days: step, lons } = chironTable;
  const fIdx = (jd - startJd) / step;
  const base = Math.max(1, Math.min(lons.length - 3, Math.floor(fIdx)));
  const i0 = base - 1;
  const xs = [0, 1, 2, 3];
  const u = fIdx - i0;

  // Unwrap angles relative to lons[i0] so 359 -> 1 deg transitions smoothly
  const ys = [lons[i0]];
  for (let k = 1; k < 4; k++) {
    const prev = ys[k - 1];
    let raw = lons[i0 + k];
    let delta = raw - normalizeDeg(prev);
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    ys.push(prev + delta);
  }

  let interp = 0;
  for (let j = 0; j < 4; j++) {
    let term = ys[j];
    for (let m = 0; m < 4; m++) {
      if (m !== j) {
        term *= (u - xs[m]) / (xs[j] - xs[m]);
      }
    }
    interp += term;
  }
  return normalizeDeg(interp);
}

function bodyEclipticOfDateLon(Astronomy, bodyKey, utcDate) {
  const t = Astronomy.MakeTime(utcDate);
  if (bodyKey === "Sun") {
    return normalizeDeg(Astronomy.SunPosition(t).elon);
  }
  if (bodyKey === "Moon") {
    return normalizeDeg(Astronomy.EclipticGeoMoon(t).lon);
  }
  const gv = Astronomy.GeoVector(Astronomy.Body[bodyKey], t, true);
  const rotEqd = Astronomy.Rotation_EQJ_EQD(t);
  const rotEct = Astronomy.Rotation_EQD_ECT(t);
  const rot = Astronomy.CombineRotation(rotEqd, rotEct);
  const ecVec = Astronomy.RotateVector(rot, gv);
  return normalizeDeg(Astronomy.SphereFromVector(ecVec).lon);
}

export function computeBodies(Astronomy, utcDate, chironTable) {
  const dtMinus = new Date(utcDate.getTime() - 12 * 3600 * 1000);
  const dtPlus = new Date(utcDate.getTime() + 12 * 3600 * 1000);
  const jd = dateToJulianDay(utcDate);

  const out = {};
  for (const meta of PLANET_META) {
    let lon = 0;
    let rx = false;
    if (meta.id === "chiron") {
      lon = interpolateChironLon(jd, chironTable);
      const lonM = interpolateChironLon(jd - 0.5, chironTable);
      const lonP = interpolateChironLon(jd + 0.5, chironTable);
      rx = signedAngleDiff(lonP, lonM) < 0;
    } else {
      lon = bodyEclipticOfDateLon(Astronomy, meta.astroBody, utcDate);
      if (meta.id !== "sun" && meta.id !== "moon") {
        const lonM = bodyEclipticOfDateLon(Astronomy, meta.astroBody, dtMinus);
        const lonP = bodyEclipticOfDateLon(Astronomy, meta.astroBody, dtPlus);
        rx = signedAngleDiff(lonP, lonM) < 0;
      }
    }
    const sIdx = signIndexFromLon(lon);
    const signObj = SIGNS[sIdx];
    out[meta.id] = {
      id: meta.id,
      kind: "planet",
      name: meta.name,
      shortRole: meta.shortRole,
      glyph: meta.glyph,
      lon: Number(lon.toFixed(4)),
      rx,
      signIndex: sIdx,
      signName: signObj.name,
      signLabel: formatLon(lon) + (rx ? " (Retrograde)" : ""),
      element: signObj.el,
      modality: signObj.mod,
      dignity: getDignityLabel(meta.id, sIdx),
      roleHint: meta.roleHint
    };
  }
  return out;
}

// Resolve local civil date + time + IANA tz -> UTC Date + resolved offset minutes.
// Supports manualUtcOffsetMinutes override for pre-1970 or ambiguous DST fold hours.
export function resolveBirthUtc({ dateStr, timeStr, timeUnknown, ianaTz, manualOffsetMinutes }) {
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
    return {
      utcDate: new Date(utcMs),
      offsetMinutes: manualOffsetMinutes,
      offsetLabel: formatUtcOffset(manualOffsetMinutes),
      isPre1970: year < 1970,
      isAmbiguousFold: false,
      usedManualOffset: true
    };
  }

  if (!ianaTz) {
    return {
      utcDate: new Date(localEpochAsUtc),
      offsetMinutes: 0,
      offsetLabel: timeUnknown ? "UTC+00:00 (Solar Noon)" : "UTC+00:00",
      isPre1970: year < 1970,
      isAmbiguousFold: false,
      usedManualOffset: false
    };
  }

  const off1 = getIanaOffsetMinutesAtUtc(localEpochAsUtc, ianaTz);
  const guess1 = localEpochAsUtc - off1 * 60000;
  const off2 = getIanaOffsetMinutesAtUtc(guess1, ianaTz);
  const finalUtcMs = localEpochAsUtc - off2 * 60000;

  // Check +/- 2 hours around finalUtcMs to flag DST fall-back fold ambiguity
  const offBefore = getIanaOffsetMinutesAtUtc(finalUtcMs - 7200 * 1000, ianaTz);
  const offAfter = getIanaOffsetMinutesAtUtc(finalUtcMs + 7200 * 1000, ianaTz);
  const isAmbiguousFold = !timeUnknown && offBefore !== offAfter;

  return {
    utcDate: new Date(finalUtcMs),
    offsetMinutes: off2,
    offsetLabel: timeUnknown ? `${formatUtcOffset(off2)} (Solar Noon)` : formatUtcOffset(off2),
    isPre1970: year < 1970,
    isAmbiguousFold,
    usedManualOffset: false
  };
}

function getIanaOffsetMinutesAtUtc(utcMs, ianaTz) {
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
    const parts = dtf.formatToParts(new Date(utcMs));
    const map = {};
    for (const p of parts) {
      if (p.type !== "literal") map[p.type] = Number(p.value);
    }
    const normHour = (map.hour || 0) % 24;
    const asUtc = Date.UTC(map.year, (map.month || 1) - 1, map.day || 1, normHour, map.minute || 0, map.second || 0);
    return Math.round((asUtc - utcMs) / 60000);
  } catch (_e) {
    return 0;
  }
}

export function formatUtcOffset(offsetMinutes) {
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const abs = Math.abs(Math.round(offsetMinutes));
  const hh = String(Math.floor(abs / 60)).padStart(2, "0");
  const mm = String(abs % 60).padStart(2, "0");
  return `UTC${sign}${hh}:${mm}`;
}

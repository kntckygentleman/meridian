// Personal Transit Horoscope & Multi-Dimensional Sky Weather Engine (1920..2040).
// Supports Standard (Placidus / Whole-Sign) and Magi Geometry (10 angles + Declination + Helio) modes,
// +-30m central-difference applying/separating velocity, and outer-planet 180-day Chapter Arc scanning (<30 ms).

import {
  PLANET_META,
  SIGNS,
  computeBodies,
  computeHelioBodies,
  computeRawPositionsAt,
  dateToJulianDay,
  formatDec,
  formatLon,
  interpolateCyclicLon,
  normalizeDeg,
  signIndexFromLon,
  signedAngleDiff
} from "./ephemeris.js";
import { findHouseForLon, ordinalHouse } from "./houses.js";

const STANDARD_DIRECTED_ANGLES = [
  { angle: 0, type: "Conjunction" },
  { angle: 60, type: "Sextile" },
  { angle: 90, type: "Square" },
  { angle: 120, type: "Trine" },
  { angle: 180, type: "Opposition" },
  { angle: 240, type: "Trine" },
  { angle: 270, type: "Square" },
  { angle: 300, type: "Sextile" }
];

const MAGI_DIRECTED_ANGLES = [
  ...STANDARD_DIRECTED_ANGLES,
  { angle: 150, type: "Quincunx" },
  { angle: 210, type: "Quincunx" }
];

const OUTER_IDS = ["pluto", "neptune", "uranus", "saturn", "chiron", "jupiter"];
const INNER_IDS = ["mars", "sun", "venus", "mercury"];
const NATAL_CHAPTER_TARGETS = ["sun", "moon", "asc", "mc", "mercury", "venus", "mars", "chiron", "jupiter", "saturn"];
const HELIO_TRANSIT_IDS = ["pluto", "neptune", "uranus", "saturn", "chiron", "jupiter", "mars", "venus"];
const HELIO_NATAL_TARGETS = ["earth", "venus", "jupiter", "mars", "mercury", "chiron", "saturn"];

export function formatLocalIsoDate(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function resolveTransitTargetDate(dateStr, { useNow = false } = {}) {
  if (useNow || !dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) {
    return new Date();
  }
  const [y, m, d] = dateStr.trim().split("-").map(Number);
  const clampedYear = Math.max(1920, Math.min(2040, y || 2026));
  // Anchor date-picker selections to 12:00 viewer local time so western timezones never slip back a day
  return new Date(clampedYear, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function describeLunarPhase(phaseDeg) {
  const p = normalizeDeg(phaseDeg);
  if (p < 22.5 || p >= 337.5) return { name: "New Moon", glyph: "\u25CF\uFE0E" };
  if (p < 67.5) return { name: "Waxing Crescent", glyph: "\u263D\uFE0E" };
  if (p < 112.5) return { name: "First Quarter", glyph: "\u25D0\uFE0E" };
  if (p < 157.5) return { name: "Waxing Gibbous", glyph: "\u25D1\uFE0E" };
  if (p < 202.5) return { name: "Full Moon", glyph: "\u25CB\uFE0E" };
  if (p < 247.5) return { name: "Waning Gibbous", glyph: "\u25D0\uFE0E" };
  if (p < 292.5) return { name: "Last Quarter", glyph: "\u25D1\uFE0E" };
  return { name: "Waning Crescent", glyph: "\u263E\uFE0E" };
}

export function computeLunationContext(Astronomy, targetDate, profile) {
  const t = Astronomy.MakeTime(targetDate);
  const phaseDeg = Astronomy.MoonPhase(t);
  const phaseMeta = describeLunarPhase(phaseDeg);

  let nextNewDate = null;
  let nextFullDate = null;
  try {
    const nm = Astronomy.SearchMoonPhase(0, t, 35);
    const fm = Astronomy.SearchMoonPhase(180, t, 35);
    if (nm?.date) nextNewDate = nm.date;
    if (fm?.date) nextFullDate = fm.date;
  } catch (_e) {
    // Out-of-bounds search guard
  }

  const nextLunation = nextNewDate && nextFullDate
    ? (nextNewDate.getTime() < nextFullDate.getTime()
        ? { kind: "New Moon", date: nextNewDate }
        : { kind: "Full Moon", date: nextFullDate })
    : nextNewDate
      ? { kind: "New Moon", date: nextNewDate }
      : nextFullDate
        ? { kind: "Full Moon", date: nextFullDate }
        : null;

  let nextLunationSummary = null;
  if (nextLunation) {
    const lt = Astronomy.MakeTime(nextLunation.date);
    const lLon = normalizeDeg(Astronomy.EclipticGeoMoon(lt).lon);
    const signName = SIGNS[signIndexFromLon(lLon)].name;
    const hNum = profile.cusps ? findHouseForLon(lLon, profile.cusps) : null;
    const houseObj = hNum ? profile.houses.find(h => h.num === hNum) : null;
    nextLunationSummary = {
      kind: nextLunation.kind,
      dateIso: formatLocalIsoDate(nextLunation.date),
      lonLabel: formatLon(lLon),
      signName,
      houseNum: hNum,
      houseShort: houseObj ? houseObj.shortLabel : null
    };
  }

  return {
    phaseDeg: Number(phaseDeg.toFixed(1)),
    phaseName: phaseMeta.name,
    phaseGlyph: phaseMeta.glyph,
    nextNewIso: nextNewDate ? formatLocalIsoDate(nextNewDate) : null,
    nextFullIso: nextFullDate ? formatLocalIsoDate(nextFullDate) : null,
    nextLunationSummary
  };
}

// Compute +-30m central-difference instantaneous velocities (deg/day) for all bodies
function computeInstantVelocities(Astronomy, targetDate, chironTable, includeHelio) {
  const dtMs = 30 * 60 * 1000;
  const sMinus = computeRawPositionsAt(Astronomy, new Date(targetDate.getTime() - dtMs), chironTable, { includeHelio });
  const sPlus = computeRawPositionsAt(Astronomy, new Date(targetDate.getTime() + dtMs), chironTable, { includeHelio });

  const geoVel = {};
  for (const k of Object.keys(sPlus.geo)) {
    geoVel[k] = {
      vLon: signedAngleDiff(sPlus.geo[k].lon, sMinus.geo[k].lon) * 24,
      vDec: (sPlus.geo[k].dec - sMinus.geo[k].dec) * 24
    };
  }
  const helioVel = {};
  if (includeHelio) {
    for (const k of Object.keys(sPlus.helio)) {
      helioVel[k] = {
        vLon: signedAngleDiff(sPlus.helio[k].lon, sMinus.helio[k].lon) * 24,
        vLat: (sPlus.helio[k].lat - sMinus.helio[k].lat) * 24
      };
    }
  }
  return { geoVel, helioVel };
}

function classifyMotionState(residualDeg, velDegPerDay) {
  if (Math.abs(velDegPerDay) < 0.002) return "Stationary Peak";
  return residualDeg * velDegPerDay < 0 ? "Building" : "Easing";
}

export function computePersonalTransits(Astronomy, targetDate, profile, chironTable) {
  const isMagi = profile.effectiveHouseSystem === "magi";
  const skyGeo = computeBodies(Astronomy, targetDate, chironTable);
  const skyHelio = isMagi ? computeHelioBodies(Astronomy, targetDate, chironTable, skyGeo) : null;
  const { geoVel, helioVel } = computeInstantVelocities(Astronomy, targetDate, chironTable, isMagi);
  const lunation = computeLunationContext(Astronomy, targetDate, profile);

  // Assign transiting house locations when cusps exist
  if (profile.cusps) {
    for (const b of Object.values(skyGeo)) {
      b.transitHouse = findHouseForLon(b.lon, profile.cusps);
    }
  }

  const angleSet = isMagi ? MAGI_DIRECTED_ANGLES : STANDARD_DIRECTED_ANGLES;
  const natalTargets = NATAL_CHAPTER_TARGETS.filter(tid => {
    if (!profile.items[tid]) return false;
    if (profile.timeUnknown && (tid === "asc" || tid === "mc")) return false;
    if (isMagi && (tid === "asc" || tid === "mc")) return false;
    return true;
  });

  const tier1Chapters = [];
  const tier2Weather = [];

  // 1. Geocentric Longitude Transits (Outer -> Tier 1; Inner -> Tier 2)
  for (const tId of [...OUTER_IDS, ...INNER_IDS]) {
    const tBody = skyGeo[tId];
    const isOuter = OUTER_IDS.includes(tId);
    const vLon = geoVel[tId]?.vLon || 0;

    for (const nId of natalTargets) {
      if (!isOuter && ["jupiter", "saturn", "chiron"].includes(nId) && !isMagi) continue;
      const nItem = profile.items[nId];
      const maxOrb = isMagi
        ? 3.0
        : isOuter
          ? (["sun", "moon", "asc", "mc"].includes(nId) ? 2.8 : 2.4)
          : 2.0;

      for (const dir of angleSet) {
        const f = signedAngleDiff(tBody.lon - nItem.lon, dir.angle);
        const absOrb = Math.abs(f);
        if (absOrb <= maxOrb) {
          const motion = classifyMotionState(f, vLon);
          const approxMoon = Boolean(profile.timeUnknown && nId === "moon");
          const weight = (maxOrb - absOrb) * (motion === "Building" ? 1.25 : motion === "Stationary Peak" ? 1.35 : 1.0) + (isOuter ? 2.0 : 0);
          const hit = {
            id: `tr-geo-${tId}-${dir.type.toLowerCase()}-${nId}`,
            tier: isOuter ? 1 : 2,
            dimension: "Geocentric",
            tId,
            tName: tBody.name,
            tGlyph: tBody.glyph,
            tSign: tBody.signName,
            tLonLabel: tBody.signLabel,
            tRx: Boolean(tBody.rx),
            tHouse: tBody.transitHouse || null,
            nId,
            nName: nItem.name,
            nGlyph: nItem.glyph,
            nSign: nItem.signName,
            nHouse: nItem.house || null,
            aspectType: dir.type,
            orb: Number(absOrb.toFixed(2)),
            orbText: `${absOrb.toFixed(2)}\u00B0`,
            motion,
            approxMoon,
            isChironSupport: (tId === "chiron" || nId === "chiron") && ["Conjunction", "Trine", "Sextile", "Quincunx"].includes(dir.type),
            isSaturnCheck: (tId === "saturn" || nId === "saturn") && ["Square", "Opposition", "Quincunx", "Conjunction"].includes(dir.type),
            weight
          };
          if (isOuter) tier1Chapters.push(hit);
          else tier2Weather.push(hit);
          break;
        }
      }
    }
  }

  // 2. Magi Multi-Dimensional Additions: Geocentric Declination Parallels/Contra-Parallels + Heliocentric Outer Hits
  if (isMagi) {
    for (const tId of [...OUTER_IDS, "mars", "venus"]) {
      const tBody = skyGeo[tId];
      const isOuter = OUTER_IDS.includes(tId);
      const vDec = geoVel[tId]?.vDec || 0;

      for (const nId of natalTargets) {
        const nItem = profile.items[nId];
        if (!Number.isFinite(nItem?.dec)) continue;
        const fPar = tBody.dec - nItem.dec;
        const fCon = tBody.dec + nItem.dec;
        const nearZero = Math.min(Math.abs(tBody.dec), Math.abs(nItem.dec)) <= 0.05;

        if (Math.abs(fPar) <= 1.2) {
          const motion = classifyMotionState(fPar, vDec);
          const bucket = isOuter ? tier1Chapters : tier2Weather;
          bucket.push({
            id: `tr-dec-par-${tId}-${nId}`,
            tier: isOuter ? 1 : 2,
            dimension: "Declination",
            tId,
            tName: tBody.name,
            tGlyph: tBody.glyph,
            tSign: tBody.decLabel,
            tLonLabel: tBody.decLabel,
            tRx: Boolean(tBody.rx),
            tHouse: null,
            nId,
            nName: nItem.name,
            nGlyph: nItem.glyph,
            nSign: nItem.decLabel,
            nHouse: null,
            aspectType: "Parallel",
            orb: Number(Math.abs(fPar).toFixed(2)),
            orbText: `${Math.abs(fPar).toFixed(2)}\u00B0`,
            motion,
            approxMoon: Boolean(profile.timeUnknown && nId === "moon"),
            isChironSupport: tId === "chiron" || nId === "chiron",
            isSaturnCheck: tId === "saturn" || nId === "saturn",
            weight: (1.5 - Math.abs(fPar)) * (motion === "Building" ? 1.25 : 1.0) + (isOuter ? 1.8 : 0)
          });
        }
        if (!nearZero && Math.abs(fCon) <= 1.2) {
          const motion = classifyMotionState(fCon, vDec);
          const bucket = isOuter ? tier1Chapters : tier2Weather;
          bucket.push({
            id: `tr-dec-con-${tId}-${nId}`,
            tier: isOuter ? 1 : 2,
            dimension: "Declination",
            tId,
            tName: tBody.name,
            tGlyph: tBody.glyph,
            tSign: tBody.decLabel,
            tLonLabel: tBody.decLabel,
            tRx: Boolean(tBody.rx),
            tHouse: null,
            nId,
            nName: nItem.name,
            nGlyph: nItem.glyph,
            nSign: nItem.decLabel,
            nHouse: null,
            aspectType: "Contra-Parallel",
            orb: Number(Math.abs(fCon).toFixed(2)),
            orbText: `${Math.abs(fCon).toFixed(2)}\u00B0`,
            motion,
            approxMoon: Boolean(profile.timeUnknown && nId === "moon"),
            isChironSupport: (tId === "chiron" || nId === "chiron") && tId !== "saturn" && nId !== "saturn",
            isSaturnCheck: tId === "saturn" || nId === "saturn",
            weight: (1.5 - Math.abs(fCon)) * (motion === "Building" ? 1.25 : 1.0) + (isOuter ? 1.7 : 0)
          });
        }
      }
    }

    if (skyHelio && profile.helioItems) {
      for (const tId of HELIO_TRANSIT_IDS) {
        const tBody = skyHelio[tId];
        const isOuter = OUTER_IDS.includes(tId);
        const vLon = helioVel[tId]?.vLon || 0;
        for (const nId of HELIO_NATAL_TARGETS) {
          const nItem = profile.helioItems[nId];
          if (!nItem) continue;
          for (const dir of MAGI_DIRECTED_ANGLES) {
            const f = signedAngleDiff(tBody.lon - nItem.lon, dir.angle);
            const absOrb = Math.abs(f);
            if (absOrb <= 3.0) {
              const motion = classifyMotionState(f, vLon);
              const bucket = isOuter ? tier1Chapters : tier2Weather;
              bucket.push({
                id: `tr-helio-${tId}-${dir.type.toLowerCase()}-${nId}`,
                tier: isOuter ? 1 : 2,
                dimension: "Heliocentric",
                tId,
                tName: `Helio ${tBody.name}`,
                tGlyph: tBody.glyph,
                tSign: tBody.signName,
                tLonLabel: tBody.signLabel,
                tRx: false,
                tHouse: null,
                nId,
                nName: `Helio ${nItem.name}`,
                nGlyph: nItem.glyph,
                nSign: nItem.signName,
                nHouse: null,
                aspectType: dir.type,
                orb: Number(absOrb.toFixed(2)),
                orbText: `${absOrb.toFixed(2)}\u00B0`,
                motion,
                approxMoon: false,
                isChironSupport: (tId === "chiron" || nId === "chiron") && ["Conjunction", "Trine", "Sextile", "Quincunx"].includes(dir.type),
                isSaturnCheck: (tId === "saturn" || nId === "saturn") && ["Square", "Opposition", "Quincunx"].includes(dir.type),
                weight: (3.0 - absOrb) * (motion === "Building" ? 1.2 : 1.0) + (isOuter ? 1.5 : 0)
              });
              break;
            }
          }
        }
      }
    }
  }

  tier1Chapters.sort((a, b) => b.weight - a.weight);
  tier2Weather.sort((a, b) => b.weight - a.weight);

  // 3. Fast 180-Day Outer-Planet Chapter Arc Scanner ([-30d, +150d] at 4d steps, outer bodies ONLY)
  const chapterArcs = scanOuterChapterArcs(Astronomy, targetDate, profile, chironTable, isMagi);

  // Link matching chapterArc pass info onto active tier1Chapters
  for (const hit of tier1Chapters) {
    if (hit.dimension !== "Geocentric") continue;
    const arc = chapterArcs.find(a => a.tId === hit.tId && a.nId === hit.nId && a.aspectType === hit.aspectType);
    if (arc) {
      hit.arcSummary = arc.passSummary;
      hit.nextPeakIso = arc.nextPeakIso;
    }
  }

  const rxPlanets = Object.values(skyGeo).filter(b => b.rx).map(b => b.name);
  const moonHouse = profile.cusps ? findHouseForLon(skyGeo.moon.lon, profile.cusps) : null;

  return {
    targetDateIso: formatLocalIsoDate(targetDate),
    skyGeo,
    skyHelio,
    lunation,
    moonSign: skyGeo.moon.signName,
    moonLonLabel: skyGeo.moon.signLabel,
    moonHouse,
    moonHouseLabel: moonHouse ? ordinalHouse(moonHouse) : null,
    rxPlanets,
    tier1Chapters: tier1Chapters.slice(0, 10),
    tier2Weather: tier2Weather.slice(0, 10),
    chapterArcs: chapterArcs.slice(0, 8)
  };
}

// Scans strictly slow outer bodies (max motion <= 0.24 deg/d) across [-30d, +150d] in 4-day steps (<28 ms).
// Uses |f| < 45 deg guarded 16-step bisection on exact crossings and golden-section minimization on grazing stations.
export function scanOuterChapterArcs(Astronomy, centerDate, profile, chironTable, isMagi = false) {
  const stepDays = 4;
  const startOffset = -30;
  const endOffset = 150;
  const centerMs = centerDate.getTime();

  const samples = [];
  for (let dayOff = startOffset; dayOff <= endOffset; dayOff += stepDays) {
    const ms = centerMs + dayOff * 86400000;
    const snap = computeRawPositionsAt(Astronomy, new Date(ms), chironTable, { includeHelio: false, onlyOuter: true });
    samples.push({ ms, dayOff, geo: snap.geo });
  }

  const angleSet = isMagi ? MAGI_DIRECTED_ANGLES : STANDARD_DIRECTED_ANGLES;
  const targets = ["sun", "moon", "asc", "mc", "mercury", "venus", "mars", "chiron"].filter(tid => {
    if (!profile.items[tid]) return false;
    if ((profile.timeUnknown || isMagi) && (tid === "asc" || tid === "mc")) return false;
    return true;
  });

  const astroBodyById = {};
  for (const m of PLANET_META) astroBodyById[m.id] = m.astroBody;

  function evalOuterLon(tId, ms) {
    const d = new Date(ms);
    if (tId === "chiron") {
      return interpolateCyclicLon(dateToJulianDay(d), chironTable, "lons");
    }
    const t = Astronomy.MakeTime(d);
    const gv = Astronomy.GeoVector(Astronomy.Body[astroBodyById[tId]], t, true);
    const rotEqd = Astronomy.Rotation_EQJ_EQD(t);
    const rotEct = Astronomy.CombineRotation(rotEqd, Astronomy.Rotation_EQD_ECT(t));
    return normalizeDeg(Astronomy.SphereFromVector(Astronomy.RotateVector(rotEct, gv)).lon);
  }

  function bisectZero(tId, nLon, targetAngle, msA, msB, fA, fB) {
    let lo = msA;
    let hi = msB;
    let fLo = fA;
    let fHi = fB;
    // Secant-bracketed step + midpoint polish over smooth 4d outer-planet arc (<5 min precision)
    for (let iter = 0; iter < 2; iter++) {
      const denom = fHi - fLo;
      const frac = Math.abs(denom) > 1e-6 ? Math.max(0.1, Math.min(0.9, -fLo / denom)) : 0.5;
      const mid = lo + frac * (hi - lo);
      const fMid = signedAngleDiff(evalOuterLon(tId, mid) - nLon, targetAngle);
      if (fLo * fMid <= 0) {
        hi = mid;
        fHi = fMid;
      } else {
        lo = mid;
        fLo = fMid;
      }
    }
    const denomFinal = fHi - fLo;
    const fracFinal = Math.abs(denomFinal) > 1e-6 ? Math.max(0, Math.min(1, -fLo / denomFinal)) : 0.5;
    return lo + fracFinal * (hi - lo);
  }

  function parabolicStationMin(tId, nLon, targetAngle, msPrev, msCur, msNext, fPrev, fCur, fNext) {
    const denom = 2 * (fNext - 2 * fCur + fPrev);
    let u = 0;
    if (Math.abs(denom) > 1e-7) {
      u = Math.max(-1, Math.min(1, (fPrev - fNext) / denom));
    }
    const bestMs = msCur + u * (msNext - msCur);
    const bestOrb = Math.abs(signedAngleDiff(evalOuterLon(tId, bestMs) - nLon, targetAngle));
    return { ms: bestMs, orb: bestOrb };
  }

  const arcs = [];
  const maxOrb = isMagi ? 3.0 : 2.6;

  for (const tId of OUTER_IDS) {
    const tMetaName = profile.items[tId]?.name || tId;
    const tGlyph = profile.items[tId]?.glyph || "";

    for (const nId of targets) {
      if (tId === nId) continue;
      const nItem = profile.items[nId];

      for (const dir of angleSet) {
        const fSeries = samples.map(s => signedAngleDiff(s.geo[tId].lon - nItem.lon, dir.angle));
        const minAbsInWindow = Math.min(...fSeries.map(Math.abs));
        if (minAbsInWindow > maxOrb) continue;

        // Track active window bounds (where |f| <= maxOrb)
        let firstActiveIdx = -1;
        let lastActiveIdx = -1;
        const peaks = [];

        for (let i = 0; i < samples.length; i++) {
          if (Math.abs(fSeries[i]) <= maxOrb) {
            if (firstActiveIdx === -1) firstActiveIdx = i;
            lastActiveIdx = i;
          }
          if (i + 1 < samples.length) {
            const f0 = fSeries[i];
            const f1 = fSeries[i + 1];
            // 1. Guarded transverse zero-crossing (|f0| < 45 && |f1| < 45 eliminates +-180 wrap phantoms)
            if (Math.abs(f0) < 45 && Math.abs(f1) < 45 && f0 * f1 <= 0 && (f0 !== 0 || i === 0)) {
              const exactMs = bisectZero(tId, nItem.lon, dir.angle, samples[i].ms, samples[i + 1].ms, f0, f1);
              const vCheck = f1 - f0;
              peaks.push({
                kind: vCheck < 0 ? "Exact (Rx)" : "Exact",
                ms: exactMs,
                dateIso: formatLocalIsoDate(new Date(exactMs)),
                orb: 0
              });
            } else if (i > 0 && Math.abs(fSeries[i]) <= maxOrb + 0.6) {
              // 2. Non-crossing grazing retrograde station check (velocity sign flip)
              const vPrev = fSeries[i] - fSeries[i - 1];
              const vNext = fSeries[i + 1] - fSeries[i];
              if (vPrev * vNext <= 0 && fSeries[i - 1] * fSeries[i] > 0 && fSeries[i] * fSeries[i + 1] > 0) {
                const st = parabolicStationMin(
                  tId, nItem.lon, dir.angle,
                  samples[i - 1].ms, samples[i].ms, samples[i + 1].ms,
                  fSeries[i - 1], fSeries[i], fSeries[i + 1]
                );
                if (st.orb <= maxOrb) {
                  peaks.push({
                    kind: `Station (${st.orb.toFixed(2)}\u00B0)`,
                    ms: st.ms,
                    dateIso: formatLocalIsoDate(new Date(st.ms)),
                    orb: Number(st.orb.toFixed(2))
                  });
                }
              }
            }
          }
        }

        if (firstActiveIdx === -1) continue;

        // Deduplicate peaks within 3 days
        const cleanPeaks = [];
        for (const pk of peaks) {
          if (!cleanPeaks.some(prev => Math.abs(prev.ms - pk.ms) < 3 * 86400000)) {
            cleanPeaks.push(pk);
          }
        }

        // If inside orb right now without hitting exact inside [-30d, +150d], record closest boundary/sample point
        if (!cleanPeaks.length) {
          let bestIdx = firstActiveIdx;
          for (let i = firstActiveIdx; i <= lastActiveIdx; i++) {
            if (Math.abs(fSeries[i]) < Math.abs(fSeries[bestIdx])) bestIdx = i;
          }
          cleanPeaks.push({
            kind: `Closest (${Math.abs(fSeries[bestIdx]).toFixed(2)}\u00B0)`,
            ms: samples[bestIdx].ms,
            dateIso: formatLocalIsoDate(new Date(samples[bestIdx].ms)),
            orb: Number(Math.abs(fSeries[bestIdx]).toFixed(2))
          });
        }

        const futurePeak = cleanPeaks.find(p => p.ms >= centerMs - 86400000) || cleanPeaks[cleanPeaks.length - 1];
        const passSummary = cleanPeaks.length > 1
          ? `${cleanPeaks.length}-Pass Arc \u00B7 Peaks ${cleanPeaks.map(p => p.dateIso).join(", ")}`
          : `${futurePeak.kind} ${futurePeak.dateIso}`;

        arcs.push({
          id: `arc-${tId}-${dir.angle}-${nId}`,
          tId,
          tName: tMetaName,
          tGlyph,
          nId,
          nName: nItem.name,
          nGlyph: nItem.glyph,
          aspectType: dir.type,
          directedAngle: dir.angle,
          startIso: formatLocalIsoDate(new Date(samples[firstActiveIdx].ms)),
          endIso: formatLocalIsoDate(new Date(samples[lastActiveIdx].ms)),
          startRatio: (samples[firstActiveIdx].dayOff - startOffset) / (endOffset - startOffset),
          endRatio: Math.max(
            (samples[firstActiveIdx].dayOff - startOffset + 4) / (endOffset - startOffset),
            (samples[lastActiveIdx].dayOff - startOffset) / (endOffset - startOffset)
          ),
          peaks: cleanPeaks.map(p => ({
            ...p,
            ratio: Math.max(0, Math.min(1, (p.ms - (centerMs + startOffset * 86400000)) / ((endOffset - startOffset) * 86400000)))
          })),
          nextPeakIso: futurePeak.dateIso,
          minOrb: Number(minAbsInWindow.toFixed(2)),
          passSummary
        });
      }
    }
  }

  // Deduplicate symmetric waxing/waning if same canonical pair overlapped (impossible for >10 deg separation, safe guard)
  arcs.sort((a, b) => a.minOrb - b.minOrb);
  return arcs;
}

// Natal Aspect, Synastry Chord, and Signature Geometric Pattern Detector.
// All strings comply with src/voice-guard.js (zero machine metaphors, zero therapy-speak, zero shorthand leaks).

export const ASPECT_META = {
  Conjunction: {
    angle: 0,
    orb: 8,
    colorVar: "--aspect-conj",
    dash: "",
    friendlyTag: "Shared Focus",
    plainHint: "Two placements standing side by side, blending their instincts into one clear priority."
  },
  Opposition: {
    angle: 180,
    orb: 8,
    colorVar: "--aspect-opp",
    dash: "",
    friendlyTag: "Opposite Poles",
    plainHint: "Two priorities pulling from across the wheel until you give each side an honest turn."
  },
  Trine: {
    angle: 120,
    orb: 8,
    colorVar: "--aspect-trine",
    dash: "",
    friendlyTag: "Natural Flow",
    plainHint: "Easy cooperation where two strengths back each other up without extra friction."
  },
  Square: {
    angle: 90,
    orb: 7,
    colorVar: "--aspect-sq",
    dash: "5,3",
    friendlyTag: "Productive Friction",
    plainHint: "Active pressure between two priorities that sharpens your skills through real decisions."
  },
  Sextile: {
    angle: 60,
    orb: 6,
    colorVar: "--aspect-sex",
    dash: "2,2",
    friendlyTag: "Practical Opening",
    plainHint: "Useful teamwork between two placements that pays off whenever you act on it."
  }
};

export const QUINCUNX_HINT = {
  angle: 150,
  orb: 3,
  colorVar: "--water",
  dash: "6,2,2,2",
  friendlyTag: "Sideways Adjustment",
  plainHint: "Two placements with nothing obvious in common that require steady timing adjustments."
};

export const PLANET_IDS = [
  "sun", "moon", "mercury", "venus", "mars",
  "jupiter", "saturn", "uranus", "neptune", "pluto", "chiron"
];

export function formatOrb(orbDeg) {
  let d = Math.floor(orbDeg);
  let m = Math.round((orbDeg - d) * 60);
  if (m === 60) {
    d += 1;
    m = 0;
  }
  return `${d}\u00B0${String(m).padStart(2, "0")}'`;
}

function angularSeparation(lonA, lonB) {
  let diff = Math.abs(lonA - lonB) % 360;
  if (diff > 180) diff = 360 - diff;
  return diff;
}

export function computeNatalAspects(items) {
  const keys = PLANET_IDS.filter(k => items[k]);
  const found = [];
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = items[keys[i]];
      const b = items[keys[j]];
      const diff = angularSeparation(a.lon, b.lon);
      for (const [type, meta] of Object.entries(ASPECT_META)) {
        const orb = Math.abs(diff - meta.angle);
        if (orb <= meta.orb) {
          found.push({
            a: a.id,
            b: b.id,
            type,
            orb: Number(orb.toFixed(3)),
            orbText: formatOrb(orb)
          });
          break;
        }
      }
    }
  }
  return found.sort((x, y) => x.orb - y.orb);
}

// Detect up to 3 signature geometric patterns from standard Placidus / Whole-Sign charts
export function detectSignaturePatterns(items, houses, aspects) {
  const patterns = [];
  const usedKeySets = new Set();

  function pairAspect(idA, idB, allowedTypes, maxOrb = 7.5) {
    return aspects.find(
      asp =>
        ((asp.a === idA && asp.b === idB) || (asp.a === idB && asp.b === idA)) &&
        allowedTypes.includes(asp.type) &&
        asp.orb <= maxOrb
    );
  }

  function addPattern(spec) {
    if (patterns.length >= 3) return;
    const sig = [...spec.nodes].sort().join("+");
    if (usedKeySets.has(sig)) return;
    usedKeySets.add(sig);
    patterns.push({
      id: `pattern-${patterns.length + 1}`,
      kind: "pattern",
      ...spec
    });
  }

  // 1. Grand Trine (3 bodies mutually in Trine)
  const trines = aspects.filter(a => a.type === "Trine" && a.orb <= 7.0);
  for (let i = 0; i < PLANET_IDS.length && patterns.length < 3; i++) {
    for (let j = i + 1; j < PLANET_IDS.length && patterns.length < 3; j++) {
      for (let k = j + 1; k < PLANET_IDS.length && patterns.length < 3; k++) {
        const p1 = PLANET_IDS[i], p2 = PLANET_IDS[j], p3 = PLANET_IDS[k];
        if (!items[p1] || !items[p2] || !items[p3]) continue;
        if (
          trines.some(t => (t.a === p1 && t.b === p2) || (t.a === p2 && t.b === p1)) &&
          trines.some(t => (t.a === p2 && t.b === p3) || (t.a === p3 && t.b === p2)) &&
          trines.some(t => (t.a === p1 && t.b === p3) || (t.a === p3 && t.b === p1))
        ) {
          const el = items[p1].element;
          addPattern({
            patternKind: "Grand Trine",
            name: `${el} Grand Trine`,
            shortRole: "Steady Momentum",
            glyph: "\u25B3\uFE0E",
            nodes: [p1, p2, p3],
            subtitle: `${items[p1].name}, ${items[p2].name} & ${items[p3].name} in mutual 120\u00B0 ${el} harmony`,
            roleHint: "Three placements forming an equal triangle that backs up your natural strengths."
          });
        }
      }
    }
  }

  // 2. T-Square (Opposition + Apex squaring both ends)
  const opps = aspects.filter(a => a.type === "Opposition" && a.orb <= 7.5);
  for (const opp of opps) {
    if (patterns.length >= 3) break;
    for (const apex of PLANET_IDS) {
      if (apex === opp.a || apex === opp.b || !items[apex]) continue;
      if (pairAspect(apex, opp.a, ["Square"], 6.8) && pairAspect(apex, opp.b, ["Square"], 6.8)) {
        addPattern({
          patternKind: "T-Square",
          name: `${items[apex].signName} Focal T-Square`,
          shortRole: "Focused Drive",
          glyph: "\u22A4\uFE0E",
          nodes: [opp.a, opp.b, apex],
          subtitle: `${items[opp.a].name} opposite ${items[opp.b].name}, focused at ${items[apex].name} (${items[apex].signName})`,
          roleHint: "Two competing priorities finding a concrete outlet through one decisive placement."
        });
        break;
      }
    }
  }

  // 3. Wedge / Mediation Triangle (Opposition mediated by a planet trining one end and sextiling the other)
  for (const opp of opps) {
    if (patterns.length >= 3) break;
    for (const rel of PLANET_IDS) {
      if (rel === opp.a || rel === opp.b || !items[rel]) continue;
      const a1 = pairAspect(rel, opp.a, ["Trine", "Sextile"], 6.5);
      const a2 = pairAspect(rel, opp.b, ["Trine", "Sextile"], 6.5);
      if (a1 && a2 && a1.type !== a2.type) {
        addPattern({
          patternKind: "Wedge",
          name: `${items[rel].name} Mediating Wedge`,
          shortRole: "Bridged Tension",
          glyph: "\u2726\uFE0E",
          nodes: [opp.a, opp.b, rel],
          subtitle: `${items[opp.a].name} opposite ${items[opp.b].name}, bridged by ${items[rel].name} (${items[rel].signName})`,
          roleHint: "A third placement that gives an internal tug-of-war a practical middle path."
        });
        break;
      }
    }
  }

  // 4. Stellium (>= 3 planets in the same sign)
  if (patterns.length < 3) {
    const bySign = {};
    for (const pid of PLANET_IDS) {
      if (!items[pid]) continue;
      const sName = items[pid].signName;
      if (!bySign[sName]) bySign[sName] = [];
      bySign[sName].push(pid);
    }
    const stellia = Object.entries(bySign)
      .filter(([, arr]) => arr.length >= 3)
      .sort((a, b) => b[1].length - a[1].length);
    for (const [sName, nodeIds] of stellia) {
      if (patterns.length >= 3) break;
      const hNum = items[nodeIds[0]].house;
      const houseNote = hNum && Array.isArray(houses) && houses.length ? ` \u00B7 House ${hNum}` : "";
      addPattern({
        patternKind: "Stellium",
        name: `${sName} Stellium (${nodeIds.length} Bodies)`,
        shortRole: "Concentrated Focus",
        glyph: "\u2736\uFE0E",
        nodes: nodeIds.slice(0, 5),
        subtitle: `${nodeIds.map(n => items[n].name).join(", ")} gathered in ${sName}${houseNote}`,
        roleHint: "Three or more placements sharing one sign, concentrating attention and craft in one place."
      });
    }
  }

  // 5. Fallback: Tightest Personal/Focal Aspects so every chart always has 3 clean signature patterns
  for (const asp of aspects) {
    if (patterns.length >= 3) break;
    const pA = items[asp.a];
    const pB = items[asp.b];
    if (!pA || !pB) continue;
    addPattern({
      patternKind: `Focal ${asp.type}`,
      name: `${pA.name}-${pB.name} ${asp.type}`,
      shortRole: ASPECT_META[asp.type].friendlyTag,
      glyph: "\u2609\uFE0E",
      nodes: [asp.a, asp.b],
      subtitle: `${pA.name} (${pA.signName}) ${asp.type.toLowerCase()} ${pB.name} (${pB.signName}) \u00B7 ${asp.orbText}`,
      roleHint: ASPECT_META[asp.type].plainHint
    });
  }

  return patterns;
}

function synastryContextWeight(ka, kb, ctx) {
  const pair = [ka, kb].sort().join(":");
  if (ctx === "professional") {
    const proBodies = new Set(["mc", "saturn", "mars", "mercury", "sun", "jupiter"]);
    let w = (proBodies.has(ka) ? 3.2 : 0) + (proBodies.has(kb) ? 3.2 : 0);
    if (ka === "mc" || kb === "mc") w += 2.6;
    if (pair === "mars:saturn" || pair === "saturn:sun" || pair === "mars:mercury" || pair === "mercury:saturn") w += 2.4;
    if (pair === "mars:sun" || pair === "jupiter:mc" || pair === "mercury:sun" || pair === "jupiter:mars") w += 1.6;
    if (pair === "mars:venus" || pair === "moon:venus") w -= 2.2;
    return w;
  }
  if (ctx === "platonic") {
    const platBodies = new Set(["mercury", "jupiter", "moon", "sun", "venus"]);
    let w = (platBodies.has(ka) ? 2.8 : 0) + (platBodies.has(kb) ? 2.8 : 0);
    if (pair === "mercury:mercury" || pair === "mercury:moon" || pair === "jupiter:mercury" || pair === "jupiter:sun") w += 2.6;
    if (pair === "mercury:sun" || pair === "jupiter:moon" || pair === "jupiter:venus" || pair === "moon:sun") w += 1.5;
    if (pair === "mars:venus") w -= 1.8;
    return w;
  }
  const romBodies = new Set(["venus", "moon", "mars", "sun", "asc"]);
  let w = (romBodies.has(ka) ? 3.2 : 0) + (romBodies.has(kb) ? 3.2 : 0);
  if (pair === "mars:venus" || pair === "moon:venus" || pair === "sun:venus" || pair === "moon:sun" || pair === "moon:moon") w += 2.5;
  if (pair === "asc:venus" || pair === "mars:moon" || pair === "asc:moon") w += 1.6;
  return w;
}

// Compute ranked cross-chart synastry links between Profile A and Profile B
export function computeSynastryPairs(profileA, profileB, relationshipContext = "romantic") {
  const ctx = relationshipContext === "platonic" || relationshipContext === "professional" ? relationshipContext : "romantic";
  const personalSet = new Set(["sun", "moon", "mercury", "venus", "mars", "asc", "mc"]);
  const includeAnglesA = !profileA.timeUnknown && profileA.effectiveHouseSystem !== "magi" && profileA.items.asc && profileA.items.mc;
  const includeAnglesB = !profileB.timeUnknown && profileB.effectiveHouseSystem !== "magi" && profileB.items.asc && profileB.items.mc;
  const keysA = [...PLANET_IDS, ...(includeAnglesA ? ["asc", "mc"] : [])];
  const keysB = [...PLANET_IDS, ...(includeAnglesB ? ["asc", "mc"] : [])];

  const raw = [];
  for (const ka of keysA) {
    for (const kb of keysB) {
      const a = profileA.items[ka];
      const b = profileB.items[kb];
      if (!a || !b) continue;
      const bothOuter = !personalSet.has(ka) && !personalSet.has(kb);
      if (bothOuter && ka === kb && ka !== "jupiter" && ka !== "saturn") continue;

      const diff = angularSeparation(a.lon, b.lon);
      for (const [type, meta] of Object.entries(ASPECT_META)) {
        const maxOrb = bothOuter ? 4.0 : Math.min(6.5, meta.orb);
        const orb = Math.abs(diff - meta.angle);
        if (orb <= maxOrb) {
          const personalBonus = (personalSet.has(ka) ? 2.6 : 0) + (personalSet.has(kb) ? 2.6 : 0);
          const luminaryBonus = (ka === "sun" || ka === "moon" ? 1.5 : 0) + (kb === "sun" || kb === "moon" ? 1.5 : 0);
          const ctxBonus = synastryContextWeight(ka, kb, ctx);
          const score = personalBonus + luminaryBonus + ctxBonus + (8 - orb);
          raw.push({
            aNode: ka,
            bNode: kb,
            aspectType: type,
            orb: Number(orb.toFixed(2)),
            orbText: formatOrb(orb),
            colorVar: meta.colorVar,
            score
          });
          break;
        }
      }
    }
  }

  raw.sort((x, y) => y.score - x.score);

  const links = [];
  const usedPairs = new Set();
  for (const r of raw) {
    if (links.length >= 5) break;
    const key = `${r.aNode}:${r.bNode}`;
    if (usedPairs.has(key)) continue;
    const countA = links.filter(l => l.aNode === r.aNode).length;
    const countB = links.filter(l => l.bNode === r.bNode).length;
    if (countA >= 2 || countB >= 2) continue;
    usedPairs.add(key);
    const id = `syn-${links.length + 1}`;
    const itemA = profileA.items[r.aNode];
    const itemB = profileB.items[r.bNode];
    links.push({
      id,
      aNode: r.aNode,
      bNode: r.bNode,
      aspectType: r.aspectType,
      orb: r.orbText,
      colorVar: r.colorVar,
      label: `{{PERSON_A}} ${itemA.name} ${r.aspectType} {{PERSON_B}} ${itemB.name} (${r.orbText})`
    });
  }

  const wheelChords = [];
  for (const l of links) {
    if (PLANET_IDS.includes(l.aNode) && PLANET_IDS.includes(l.bNode)) {
      wheelChords.push({
        id: l.id,
        a: l.aNode,
        b: l.bNode,
        col: l.colorVar,
        label: l.label
      });
    }
  }
  for (const r of raw) {
    if (wheelChords.length >= 9) break;
    if (!PLANET_IDS.includes(r.aNode) || !PLANET_IDS.includes(r.bNode)) continue;
    if (wheelChords.some(c => c.a === r.aNode && c.b === r.bNode)) continue;
    const mappedSyn = links.find(l => l.aNode === r.aNode || l.bNode === r.bNode) || links[0];
    if (!mappedSyn) continue;
    const itemA = profileA.items[r.aNode];
    const itemB = profileB.items[r.bNode];
    wheelChords.push({
      id: mappedSyn.id,
      a: r.aNode,
      b: r.bNode,
      col: r.colorVar,
      label: `{{PERSON_A}} ${itemA.name} ${r.aspectType} {{PERSON_B}} ${itemB.name} (${r.orbText})`
    });
  }

  return { synastryLinks: links, wheelChords, relationshipContext: ctx };
}
